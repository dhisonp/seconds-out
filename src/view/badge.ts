// Small pictures for the menus: the name in lights, a fighter's head, a glove.
import look from '../../data/look.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import { FONTS, glyph, wide } from './letters.ts';
import { headArt, INK, ramp } from './man.ts';
import { bayer, hex, Px } from './px.ts';

/** Scale3x: triples a letter and rounds its corners without leaving the grid. */
function scale3(s: Px): Px {
  const o = new Px(s.w * 3, s.h * 3);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const [A, B, C, D, E, F, G, H, I] = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => s.get(x + i, y + j)));
    const q = Array<number>(9).fill(E);
    if (D === B && D !== H && B !== F) q[0] = D; if ((D === B && D !== H && B !== F && E !== C) || (B === F && B !== D && F !== H && E !== A)) q[1] = B; if (B === F && B !== D && F !== H) q[2] = F;
    if ((H === D && H !== F && D !== B && E !== A) || (D === B && D !== H && B !== F && E !== G)) q[3] = D; if ((B === F && B !== D && F !== H && E !== I) || (F === H && F !== B && H !== D && E !== C)) q[5] = F;
    if (H === D && H !== F && D !== B) q[6] = D; if ((F === H && F !== B && H !== D && E !== G) || (H === D && H !== F && D !== B && E !== I)) q[7] = H; if (F === H && F !== B && H !== D) q[8] = F;
    q.forEach((c, k) => o.set(x * 3 + (k % 3), y * 3 + Math.floor(k / 3), c));
  }
  return o;
}

/** The game's name as a fight-night sign. One line per word. */
export function sign(title: string): Px {
  const words = title.toUpperCase().split(' '); const cols = look.sign as string[];
  const flat = words.map((w) => { const gs = [...w].map((c) => glyph('bill', c)!); const p = new Px(gs.reduce((a, g) => a + wide(g) + 1, 1), FONTS.bill.cap + 2); let x = 1; for (const g of gs) { g.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') p.set(x + i, j + 1, 1); }); x += wide(g) + 1; } return scale3(p); });
  const w = Math.max(...flat.map((f) => f.w)) + 6; const lh = FONTS.bill.cap * 3 + 5; const o = new Px(w, lh * words.length + 8);
  flat.forEach((f, n) => {
    const r = ramp(cols[n % cols.length]); const x0 = n % 2 ? w - f.w - 2 : 2; const y0 = n * lh; const deep = hex('#14101f');
    const on = (x: number, y: number): boolean => f.get(x, y) !== 0;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (on(x, y)) for (let k = 0; k <= 4; k++) o.rect(x0 + x - 1 + (k >> 1), y0 + y - 1 + k, 3, 3, INK);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (on(x, y)) for (let k = 3; k > 0; k--) o.set(x0 + x + (k >> 1), y0 + y + k, k > 1 ? deep : r[0]);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (on(x, y)) {
      const v = (y - 3) / (f.h - 6); const edge = !on(x, y - 1) || !on(x - 1, y); const low = !on(x, y + 1) || !on(x + 1, y);
      const t = edge ? 3 : low ? 1 : v < 0.42 ? 2 + (v * 16 < 3.5 && bayer(x, y) < 6 ? 1 : 0) : v < 0.56 ? (bayer(x, y) < (v - 0.42) * 114 ? 1 : 2) : 1;
      o.set(x0 + x, y0 + y, r[t]);
    }
  });
  return o;
}

export function face(l: Look): Px { const h = headArt(l); const o = new Px(h.w + 2, h.h + 2); for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) o.blit(h, x, y, false, INK); return o.blit(h, 1, 1); }

const GLOVE = ['....1111....', '..12333221..', '.1233322221.', '.1233222221.', '123322222221', '122222222211', '122222221122', '.12222212222', '.11222221111', '..1111111...', '..4444445...', '..4444455...', '..4444455...'];
export function glove(n: string): Px { const r = ramp(n); const t = ramp('white'); const p = new Px(14, 15); const put = (dx: number, dy: number, ink: boolean): void => GLOVE.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') p.set(x + dx, y + dy, ink ? INK : c === '4' ? t[2] : c === '5' ? t[1] : r[Number(c)]); })); for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) put(x, y, true); put(1, 1, false); return p; }

/** Put a picture on the page at the screen's own pixel size. */
export function chip(p: Px, cls = '', label = ''): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.className = `art ${cls}`; c.style.cssText = `width:calc(var(--u)*${p.w});height:calc(var(--u)*${p.h})`;
  if (label) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); } else c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d')!; const im = g.createImageData(p.w, p.h); new Uint32Array(im.data.buffer).set(p.d); g.putImageData(im, 0, 0); return c;
}
