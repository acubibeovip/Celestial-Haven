import { randomBytes } from 'node:crypto';
import { expect, test } from 'vitest';
import { checkItchPackage, cssLimit, initialLimit, zipLimit } from '../../tools/check-itch-package';
import { createZip } from '../../tools/itch-zip';

const index = { name: 'index.html', data: Buffer.from('<title>Celestial Haven</title>') };

test.each([
  ['index.html', '<script src=/bundle/game.js></script>'],
  ['index.html', '<img srcset="./one.png 1x, /two.png 2x">'],
  ['index.html', '<script src="&#47;bundle/game.js"></script>'],
  ['index.html', '<link href="https://example.test/file.css">'],
  ['index.html', '<style>body{background:url(/assets/bg.png)}</style>'],
  ['bundle/game.css', '@import "//example.test/theme.css";'],
  ['bundle/game.css', '.card { background: url(\\2f assets/bg.png); }'],
  ['bundle/game.css', '@import "http://example.test/theme.css";'],
])('rejects an absolute or remote asset reference in %s (%s)', (name, source) => {
  const entry = { name, data: Buffer.from(source) };
  expect(() => checkItchPackage(name === index.name ? [entry] : [index, entry])).toThrow(/asset reference|HTTP\(S\) URL/);
});

test('allows relative references in HTML and CSS', () => {
  const html = { name: 'index.html', data: Buffer.from('<script src="./bundle/game.js"></script>') };
  const css = { name: 'bundle/game.css', data: Buffer.from('.card { background: url(../assets/bg.png); }') };
  expect(checkItchPackage([html, css]).initial).toBe(html.data.length + css.data.length);
});

test('requires index.html at the archive root', () => {
  expect(() => checkItchPackage([{ ...index, name: 'dist/index.html' }])).toThrow('Root index.html is missing');
});

test.each(['assets/.gitkeep', 'bundle/game.js.map', 'dev/prototype.js', 'assets/private-art/hero.png'])(
  'rejects excluded archive entry %s', (name) => {
    expect(() => checkItchPackage([index, { name, data: Buffer.alloc(0) }])).toThrow('Excluded file in archive');
  },
);

test('rejects an initial payload one byte over the limit', () => {
  const script = { name: 'bundle/game.js', data: Buffer.alloc(initialLimit - index.data.length + 1) };
  expect(() => checkItchPackage([index, script])).toThrow('Initial payload exceeds 10000000 bytes');
});

test('enforces the CSS budget across stylesheets and accepts exactly 40 KB', () => {
  const first = { name: 'bundle/game.css', data: Buffer.alloc(25_000, ' ') };
  const second = { name: 'bundle/menu.css', data: Buffer.alloc(cssLimit - first.data.length, ' ') };
  expect(checkItchPackage([index, first, second]).css).toBe(40_000);
  second.data = Buffer.concat([second.data, Buffer.from(' ')]);
  expect(() => checkItchPackage([index, first, second])).toThrow('CSS bundle exceeds 40000 bytes: 40001 bytes');
});

test('rejects a compressed ZIP over the limit', () => {
  const asset = { name: 'assets/noise.bin', data: randomBytes(zipLimit + 1) };
  expect(() => checkItchPackage([index, asset])).toThrow('ZIP exceeds 25000000 bytes');
});

test('writes byte-identical ZIPs independent of input order', () => {
  const script = { name: 'bundle/game.js', data: Buffer.from('document.body.focus()') };
  expect(createZip([index, script])).toEqual(createZip([script, index]));
});
