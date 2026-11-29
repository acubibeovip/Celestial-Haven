import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

test('browser tests never read pixels directly from a canvas', () => {
  const directory = fileURLToPath(new URL('..', import.meta.url));
  const forbidden = 'getImage' + 'Data';
  const matches = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => readFileSync(path, 'utf8').includes(forbidden))
    .map((path) => relative(directory, path));
  expect(matches).toEqual([]);
});
