// The pixel canvas everything is drawn on: a flat array of colours, hard edges, no blending.
// No browser needed, so the same code draws the game, the sprite sheets and the tests.

export type Col = number;                       // 0xAABBGGRR, ready for ImageData; 0 is clear
/** A handheld screen has 32 steps of red, green and blue. Every colour in the game sits on one of them. */
const five = (v: number): number => { const q = Math.round(Math.max(0, Math.min(255, v)) * 31 / 255); return (q << 3) | (q >> 2); };
export const rgb = (r: number, g: number, b: number): Col => ((255 << 24) | (five(b) << 16) | (five(g) << 8) | five(r)) >>> 0;
export const hex = (s: string): Col => { const n = parseInt(s.slice(1), 16); return rgb(n >> 16, (n >> 8) & 255, n & 255); };
/** The same colour, written for the page. */
export const web = (s: string): string => { const c = hex(s); return `#${[c & 255, (c >> 8) & 255, (c >> 16) & 255].map((v) => v.toString(16).padStart(2, '0')).join('')}`; };
/** See-through colour, in sixteenths. */
export const blend = (a: Col, b: Col, k: number): Col => { const t = Math.max(0, Math.min(16, Math.round(k))) / 16; const m = (n: number): number => { const v = (a >> n) & 255; return v + (((b >> n) & 255) - v) * t; }; return rgb(m(0), m(8), m(16)); };
export type P2 = [number, number];

/** 4x4 ordered dither, 0..15. The only way two colours are ever mixed. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)];

export class Px {
  readonly w: number; readonly h: number; readonly d: Uint32Array;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  clear(c: Col = 0): this { this.d.fill(c); return this; }
  get(x: number, y: number): Col { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  set(x: number, y: number, c: Col): void { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  rect(x: number, y: number, w: number, h: number, c: Col): this {
    const x1 = Math.min(this.w, x + w); const y1 = Math.min(this.h, y + h);
    for (let j = Math.max(0, y); j < y1; j++) this.d.fill(c, j * this.w + Math.max(0, x), j * this.w + Math.max(0, x1));
    return this;
  }
  /** Copy another picture on top; clear pixels stay see-through. */
  blit(s: Px, x: number, y: number, flip = false, only: Col = 0): this {
    for (let j = Math.max(0, -y); j < s.h && j + y < this.h; j++) for (let i = Math.max(0, -x); i < s.w && i + x < this.w; i++) {
      const c = s.d[j * s.w + (flip ? s.w - 1 - i : i)];
      if (c) this.d[(j + y) * this.w + i + x] = only || c;
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Col, thick = 1): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0); const dy = -Math.abs(y1 - y0); const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      if (thick === 1) this.set(x0, y0, c); else this.rect(x0 - (thick >> 1), y0 - (thick >> 1), thick, thick, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /** Fill a polygon. `c` may be a colour or a function of the pixel. */
  poly(p: P2[], c: Col | ((x: number, y: number) => Col)): void {
    let lo = Infinity; let hi = -Infinity;
    for (const q of p) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }
    for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(this.h - 1, Math.ceil(hi)); y++) {
      const xs: number[] = []; const yc = y + 0.5;
      for (let i = 0; i < p.length; i++) {
        const a = p[i]; const b = p[(i + 1) % p.length];
        if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((m, n) => m - n);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < Math.min(this.w, xs[k + 1] - 0.5 + 1e-6 + (xs[k + 1] % 1 === 0.5 ? 0 : 0)); x++) {
        const v = typeof c === 'number' ? c : c(x, y);
        if (v) this.d[y * this.w + x] = v;
      }
    }
  }
}

/** A sprite written as text: one letter per pixel, looked up in a key. '.' and ' ' are clear. */
export function sprite(rows: readonly string[], key: Record<string, Col>): Px {
  const w = Math.max(...rows.map((r) => r.length));
  const s = new Px(w, rows.length);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = r[x]; if (c !== '.' && c !== ' ') s.d[y * w + x] = key[c] ?? 0; } });
  return s;
}

/** Scale2x: doubles a sprite without inventing colours. */
function scale2(s: Px): Px {
  const o = new Px(s.w * 2, s.h * 2);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const p = s.get(x, y); const a = s.get(x, y - 1); const b = s.get(x + 1, y); const c = s.get(x - 1, y); const d = s.get(x, y + 1);
    o.set(x * 2, y * 2, c === a && c !== d && a !== b ? a : p);
    o.set(x * 2 + 1, y * 2, a === b && a !== c && b !== d ? b : p);
    o.set(x * 2, y * 2 + 1, d === c && d !== b && c !== a ? c : p);
    o.set(x * 2 + 1, y * 2 + 1, b === d && b !== a && d !== c ? d : p);
  }
  return o;
}

/** Turn a sprite about a point and keep its edges hard (enlarge, turn, take every fourth pixel). Returns the new picture and where the point went. */
export function turn(s: Px, ang: number, cx: number, cy: number): { s: Px; cx: number; cy: number } {
  const big = scale2(scale2(s));
  const r = Math.ceil(Math.hypot(Math.max(cx, s.w - cx), Math.max(cy, s.h - cy))) + 1;
  const o = new Px(r * 2, r * 2);
  const c = Math.cos(-ang); const n = Math.sin(-ang);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const dx = x + 0.5 - r; const dy = y + 0.5 - r;
    const sx = Math.floor((cx + dx * c - dy * n) * 4); const sy = Math.floor((cy + dx * n + dy * c) * 4);
    const v = big.get(sx, sy); if (v) o.d[y * o.w + x] = v;
  }
  return { s: o, cx: r, cy: r };
}
