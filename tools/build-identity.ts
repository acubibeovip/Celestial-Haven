import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export function buildIdentity(root = new URL('..', import.meta.url)): string {
  const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as { version: string };
  const options = { cwd: root, encoding: 'utf8' } as const;
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], options).trim();
  const status = execFileSync('git', ['status', '--porcelain'], options);
  return `${version}-${sha.slice(0, 7)}${status ? '-dirty' : ''}`;
}
