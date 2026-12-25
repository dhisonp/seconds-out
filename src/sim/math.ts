// Integer-only helpers. Every value stays inside signed 32-bit range (products inside 53-bit),
// so a Swift port can use Int32/Int64 and get identical results.
export const idiv = (a: number, b: number): number => Math.trunc(a / b);
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Integer square root (floor). */
export function isqrt(n: number): number {
  if (n < 2) return n < 0 ? 0 : n;
  let x = n;
  let y = idiv(x + 1, 2);
  while (y < x) { x = y; y = idiv(x + idiv(n, x), 2); }
  return x;
}

/** mulberry32: 32-bit integer generator. Returns [value, nextState]. */
export function next(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t = (t ^ (t + Math.imul(t ^ (t >>> 7), t | 61))) >>> 0;
  return [(t ^ (t >>> 14)) >>> 0, s];
}

/** FNV-1a over 32-bit integers, for checksums. */
export function hash(h: number, v: number): number {
  let x = h >>> 0;
  for (let i = 0; i < 4; i++) {
    x = Math.imul(x ^ ((v >>> (i * 8)) & 255), 16777619) >>> 0;
  }
  return x;
}
