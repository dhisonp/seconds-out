// Turns the letters in data/fonts.json into real fonts: every pixel becomes a square, so at the right size each one lands exactly on the screen's grid.
import opentype from 'opentype.js';
import { FONTS, glyph, rows, wide, type FontId } from '../src/view/letters.ts';

const U = 100;
export function fontFile(id: FontId, bold = false): Buffer {
  const F = FONTS[id]; const em = F.cap + F.down; const chars = new Set(Object.keys(F.glyphs));
  if (F.caps) for (const c of [...chars]) if (c !== c.toLowerCase()) chars.add(c.toLowerCase());
  const box = new opentype.Path(); box.moveTo(0, 0); box.lineTo(U * 4, 0); box.lineTo(U * 4, U * F.cap); box.lineTo(0, U * F.cap); box.close();
  const list = [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: U * 5, path: box }), new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: U * F.space, path: new opentype.Path() }), new opentype.Glyph({ name: 'nbsp', unicode: 160, advanceWidth: U * F.space, path: new opentype.Path() })];
  for (const ch of chars) {
    const own = bold ? F.bold?.[ch] : undefined; const g = own ? rows(own) : glyph(id, ch)!; const fat = bold && !own; const w = wide(g) + (fat ? 1 : 0); const path = new opentype.Path();
    const on = g.map((r) => Array.from({ length: w }, (_, i) => r[i] === '#' || (fat && r[i - 1] === '#')));
    // Whole blocks, so no seams show between pixels.
    for (let y = 0; y < on.length; y++) for (let x = 0; x < w; x++) {
      if (!on[y][x]) continue;
      let x1 = x; while (x1 < w && on[y][x1]) x1++;
      let y1 = y + 1; while (y1 < on.length && on[y1].slice(x, x1).every(Boolean) && !on[y1][x - 1] && !on[y1][x1]) y1++;
      for (let j = y; j < y1; j++) on[j].fill(false, x, x1);
      const a = x * U; const b = x1 * U; const t = (F.cap - y) * U; const u = (F.cap - y1) * U;
      path.moveTo(a, u); path.lineTo(a, t); path.lineTo(b, t); path.lineTo(b, u); path.close();
    }
    list.push(new opentype.Glyph({ name: `u${ch.codePointAt(0)!.toString(16)}`, unicode: ch.codePointAt(0)!, advanceWidth: (w + 1) * U, path }));
  }
  const f = new opentype.Font({ familyName: `SO ${id}`, styleName: bold ? 'Bold' : 'Regular', unitsPerEm: em * U, ascender: F.cap * U, descender: -F.down * U, glyphs: list });
  // The library stamps the time of day into the file. Stop the clock so the same source always builds the same page.
  const clock = Date.prototype.getTime; Date.prototype.getTime = () => 0;
  try { return Buffer.from(f.toArrayBuffer()); } finally { Date.prototype.getTime = clock; }
}
export const FACES: { family: string; id: FontId; bold: boolean }[] = [{ family: 'SO Text', id: 'text', bold: false }, { family: 'SO Text', id: 'text', bold: true }, { family: 'SO Bill', id: 'bill', bold: false }, { family: 'SO Pen', id: 'pen', bold: false }];
export const fontCss = (): string => FACES.map((f) => `@font-face{font-family:"${f.family}";font-weight:${f.bold ? 700 : 400};src:url(data:font/otf;base64,${fontFile(f.id, f.bold).toString('base64')}) format("opentype")}`).join('');
