import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const root = fileURLToPath(new URL('../../src', import.meta.url));
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));

function hasRawAppearance(css: string): boolean {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = [...source.matchAll(/(?:^|[;{])\s*([-\w]+)\s*:\s*([^;{}]+)/g)];
  return declarations.some(([, name, value]) =>
    /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i.test(value!)
    || (name!.toLowerCase() === 'z-index'
      && /^\s*[+-]?\d+(?:\s*!important)?\s*$/i.test(value!)),
  );
}

function createsOwnDialog(source: string): boolean {
  return /\bshowModal\b|\bcreateElement\s*\(\s*['"`]dialog['"`]|<dialog(?:\s|>)/i.test(source);
}

test('UI and scene CSS use tokenized colors and stacking levels', () => {
  const paths = files.filter((path) => path.endsWith('.css') && path !== join(root, 'ui', 'tokens.css'));
  const violations = paths.filter((path) => hasRawAppearance(readFileSync(path, 'utf8')));
  expect(violations.map((path) => relative(root, path))).toEqual([]);
});

test('only the shared Dialog component can create a native dialog', () => {
  const paths = files.filter((path) => /\.[cm]?[jt]sx?$/.test(path) && path !== join(root, 'ui', 'components', 'Dialog.ts'));
  const violations = paths.filter((path) => createsOwnDialog(readFileSync(path, 'utf8')));
  expect(violations.map((path) => relative(root, path))).toEqual([]);
});

test.each(['color: #abc', 'color: rgb(1 2 3)', 'color: hsl(0 10% 50%)', 'z-index: -3 !important'])(
  'appearance guard rejects fixture %s', (declaration) => {
    expect(hasRawAppearance(`.fixture { ${declaration}; }`)).toBe(true);
  },
);

test.each([
  'document.createElement("dialog");',
  'overlay.showModal();',
  '<dialog open>',
])('dialog guard rejects fixture %s', (source) => {
  expect(createsOwnDialog(source)).toBe(true);
});
