import { extname } from 'node:path';
import { checkReferences } from './itch-references.ts';
import { createZip, type ZipEntry } from './itch-zip.ts';

export const zipLimit = 25_000_000;
export const initialLimit = 10_000_000;
export const cssLimit = 40_000;
const initialExtensions = new Set(['.js', '.mjs', '.css']);

export function isExcluded(name: string): boolean {
  return /(?:^|\/)(?:\.|(?:private-art|dev|tests?|fixtures|node_modules)(?:\/|$))|\.map$/i.test(name);
}

export function checkItchPackage(entries: readonly ZipEntry[]) {
  if (!entries.some(({ name }) => name === 'index.html')) throw new Error('Root index.html is missing');
  let initial = 0;
  let css = 0;
  let uncompressed = 0;
  for (const entry of entries) {
    if (isExcluded(entry.name)) throw new Error(`Excluded file in archive: ${entry.name}`);
    checkReferences(entry);
    uncompressed += entry.data.length;
    const extension = extname(entry.name).toLowerCase();
    if (extension === '.css') css += entry.data.length;
    if (entry.name === 'index.html' || initialExtensions.has(extension)) initial += entry.data.length;
  }
  if (initial > initialLimit) throw new Error(`Initial payload exceeds ${initialLimit} bytes: ${initial} bytes`);
  if (css > cssLimit) throw new Error(`CSS bundle exceeds ${cssLimit} bytes: ${css} bytes`);
  const archive = createZip(entries);
  if (archive.length > zipLimit) throw new Error(`ZIP exceeds ${zipLimit} bytes: ${archive.length} bytes`);
  return { archive, initial, css, uncompressed };
}
