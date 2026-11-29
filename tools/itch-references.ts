import { extname } from 'node:path';
import type { ZipEntry } from './itch-zip.ts';

export function checkReferences({ name, data }: ZipEntry): void {
  const extension = extname(name).toLowerCase();
  if (extension !== '.html' && extension !== '.css') return;
  const source = data.toString('utf8')
    .replace(/&#(?:x([\da-f]+)|(\d+));?/gi, (entity: string, hex?: string, decimal?: string) => {
      const value = hex ? Number.parseInt(hex, 16) : Number(decimal);
      return value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : entity;
    })
    .replace(/&(?:sol|colon);/gi, (entity) => entity.toLowerCase() === '&sol;' ? '/' : ':');
  const styles = (extension === '.css' ? source : [
    ...[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map((match) => match[1]),
    ...[...source.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((match) => match[1] ?? match[2]),
  ].join('\n')).replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\\(?:([\da-f]{1,6})[\t\n\f\r ]?|([^\r\n\f]))/gi, (escape: string, hex?: string, literal?: string) => {
      const code = Number.parseInt(hex ?? '', 16);
      return literal ?? (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : escape);
    });
  if (/https?:/i.test(source) || /https?:/i.test(styles)) throw new Error(`${name} contains an HTTP(S) URL`);

  const html = /\b(?:src|href|poster|srcset|imagesrcset|data|action|formaction|background|cite)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  const css = /(?:\burl\(\s*["']?|@import\s*["']|\b(?:-webkit-)?image-set\(\s*["'])\s*[\\/]/i;
  const absolute = /^\s*[\\/]/;
  const absoluteHtml = extension === '.html' && [...source.matchAll(html)].some(([attribute, double, single, bare]) => {
    const value = double ?? single ?? bare ?? '';
    return /^(?:image)?srcset\b/i.test(attribute)
      ? value.split(',').some((candidate) => absolute.test(candidate))
      : absolute.test(value);
  });
  if (absoluteHtml || css.test(styles)) throw new Error(`${name} contains an absolute asset reference`);
}
