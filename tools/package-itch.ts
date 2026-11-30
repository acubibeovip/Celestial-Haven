import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIdentity } from './build-identity.ts';
import type { ZipEntry } from './itch-zip.ts';
import { checkItchPackage, cssLimit, initialLimit, isExcluded, zipLimit } from './check-itch-package.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

async function readBuild(directory: string, prefix = ''): Promise<ZipEntry[]> {
  const files: ZipEntry[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (isExcluded(name)) continue;
    if (/[\\\u0000-\u001f]/u.test(name)) throw new Error(`Invalid ZIP entry path: ${JSON.stringify(name)}`);
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await readBuild(path, name + '/'));
    else if (entry.isFile()) files.push({ name, data: await readFile(path) });
    else throw new Error(`Expected a regular file or directory in dist: ${name}`);
  }
  return files;
}

async function packageItch(): Promise<void> {
  const identity = buildIdentity();
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Run the packager with npm run package:itch');
  execFileSync(process.execPath, [npm, 'run', 'build'], { cwd: root, stdio: 'inherit' });

  const entries = await readBuild(join(root, 'dist'));
  const { archive, initial, css, uncompressed } = checkItchPackage(entries);

  const directory = join(root, 'release');
  const filename = `celestial-haven-${identity}.zip`;
  await mkdir(directory, { recursive: true });
  const temporary = join(directory, `.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, archive, { flag: 'wx' });
    await rename(temporary, join(directory, filename));
  } finally {
    await rm(temporary, { force: true });
  }
  for (const { name, data } of entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    console.log(`${name}\t${data.length} bytes`);
  }
  console.log(`Total: ${entries.length} files, ${uncompressed} uncompressed bytes`);
  console.log(`Initial payload: ${initial} / ${initialLimit} bytes`);
  console.log(`CSS bundle: ${css} / ${cssLimit} bytes`);
  console.log(`ZIP: ${archive.length} / ${zipLimit} bytes (release/${filename})`);
  console.log(`SHA-256: ${createHash('sha256').update(archive).digest('hex')}`);
}

try {
  await packageItch();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
