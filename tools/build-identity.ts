import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export function buildIdentity(): string {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  }).trim();
  return `${version}-${sha.slice(0, 7)}`;
}
