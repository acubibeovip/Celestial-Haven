import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';
import { buildIdentity } from '../../tools/build-identity';

test('build identity marks tracked and untracked changes but ignores generated files', () => {
  const directory = mkdtempSync(join(tmpdir(), 'celestial-identity-'));
  const root = pathToFileURL(directory + sep);
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const write = (file: string, contents: string) => writeFileSync(new URL(file, root), contents);

  try {
    git('init', '--quiet');
    write('package.json', '{"version":"1.2.3"}');
    write('.gitignore', 'generated.zip\n');
    git('add', 'package.json', '.gitignore');
    git('-c', 'user.name=Build Test', '-c', 'user.email=build@example.test',
      '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'Initialize');
    const clean = `1.2.3-${git('rev-parse', 'HEAD').slice(0, 7)}`;

    expect(buildIdentity(root)).toBe(clean);
    write('generated.zip', '');
    expect(buildIdentity(root)).toBe(clean);
    write('package.json', '{"version":"1.2.3"}\n');
    expect(buildIdentity(root)).toBe(`${clean}-dirty`);
    git('restore', 'package.json');
    write('new.txt', '');
    expect(buildIdentity(root)).toBe(`${clean}-dirty`);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
