// Our lettering as pixels: for drawing on the picture, and for tools/font.ts to turn into fonts the page can use.
import fonts from '../../data/fonts.json' with { type: 'json' };
import { Px, type Col } from './px.ts';

export type FontId = 'text' | 'bill' | 'pen';
interface Raw { cap: number; down: number; space: number; line: number; caps?: boolean; glyphs: Record<string, string>; bold?: Record<string, string> }
export const FONTS = { text: fonts.text, bill: fonts.bill, pen: fonts.pen } as unknown as Record<FontId, Raw>;

export const rows = (s: string): string[] => s.split('|').flatMap((r) => { const [a, n] = r.split('*'); return Array<string>(Number(n ?? 1)).fill(a === '-' ? '' : a); });
const seen = new Map<string, string[]>();
export function glyph(f: FontId, ch: string): string[] | null {
  const k = f + ch; let g = seen.get(k); if (g) return g;
  const F = FONTS[f]; const s = F.glyphs[ch] ?? (F.caps ? F.glyphs[ch.toUpperCase()] : undefined); if (!s) return null;
  g = rows(s); seen.set(k, g); return g;
}
export const wide = (g: string[]): number => Math.max(...g.map((r) => r.length));
export function measure(f: FontId, t: string, gap = 1): number { let w = 0; for (const c of t) { const g = glyph(f, c); w += g ? wide(g) + gap : FONTS[f].space; } return Math.max(0, w - gap); }
export function write(p: Px, f: FontId, t: string, x: number, y: number, c: Col, gap = 1): number {
  for (const ch of t) { const g = glyph(f, ch); if (!g) { x += FONTS[f].space; continue; } g.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') p.set(x + i, y + j, c); }); x += wide(g) + gap; }
  return x;
}
