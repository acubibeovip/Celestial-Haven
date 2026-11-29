import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { preview } from 'vite';
import { buildIdentity } from '../../tools/build-identity';
import { openMenu } from './openMenu';
import { walkOfflineToFarm } from './startWorld';

async function extractPackage(archive: Buffer, destination: string): Promise<void> {
  // The packager uses Deflate with sizes and checksums in each ZIP local header.
  let offset = 0;
  while (archive.readUInt32LE(offset) === 0x04034b50) {
    const method = archive.readUInt16LE(offset + 8);
    const crc = archive.readUInt32LE(offset + 14);
    const compressedSize = archive.readUInt32LE(offset + 18);
    const size = archive.readUInt32LE(offset + 22);
    const nameEnd = offset + 30 + archive.readUInt16LE(offset + 26);
    const start = nameEnd + archive.readUInt16LE(offset + 28);
    const name = archive.toString('utf8', offset + 30, nameEnd);
    if (name.split('/').some((part) => !part || part === '.' || part === '..') || /[\\:]/.test(name)) {
      throw new Error(`Unsafe ZIP entry: ${name}`);
    }
    if (method !== 8) throw new Error(`Unsupported ZIP compression for ${name}`);
    offset = start + compressedSize;
    const contents = inflateRawSync(archive.subarray(start, offset));
    if (contents.length !== size || crc32(contents) !== crc) throw new Error(`Corrupt ZIP entry: ${name}`);
    const target = join(destination, name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, contents, { flag: 'wx' });
  }
  if (archive.readUInt32LE(offset) !== 0x02014b50) throw new Error('Missing ZIP central directory');
}

test('extracted itch ZIP shows the build label and enters Farm offline in a subpath iframe', async ({ page }) => {
  const identity = buildIdentity();
  const archive = await readFile(new URL(`../../release/celestial-haven-${identity}.zip`, import.meta.url));
  const extracted = await mkdtemp(join(tmpdir(), 'celestial-itch-'));
  const base = '/itch-package/';
  let server: Awaited<ReturnType<typeof preview>> | undefined;
  try {
    await extractPackage(archive, extracted);
    server = await preview({
      configFile: false,
      base,
      build: { outDir: extracted },
      preview: { host: '127.0.0.1', port: 0 },
    });
    const address = server.httpServer.address();
    if (!address || typeof address === 'string') throw new Error('ZIP preview has no TCP address');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { frame, errors } = await openMenu(page, `http://127.0.0.1:${address.port}${base}`);
    await expect(frame.getByText(`v${identity}`, { exact: true })).toBeVisible();
    await walkOfflineToFarm(page, frame);
    expect(errors).toEqual([]);
  } finally {
    try {
      await server?.close();
    } finally {
      await rm(extracted, { recursive: true, force: true });
    }
  }
});
