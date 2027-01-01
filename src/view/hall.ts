// The places: the fight hall, the gym, the ring. Painted once on to long strips that slide past at different speeds.
import look from '../../data/look.json' with { type: 'json' };
import { blend, hex, Px, sprite, type Col } from './px.ts';
import { INK, ramp } from './man.ts';

const K = look.stage; const W = K.layer[0]; const H = K.layer[1]; const G = K.ground; const MID = W / 2;
const C = look.place as Record<string, string>;
export const c = (n: string): Col => hex(C[n]);

/** Small repeatable random numbers, so the hall is the same every time. */
export const dice = (seed: number): ((n: number) => number) => { let h = seed | 0; return (n) => { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; return ((h ^ (h >>> 13)) >>> 0) % n; }; };

/** Vertical fade, one colour to a line, the way a handheld changes its backdrop as the screen is drawn. */
function fade(p: Px, y0: number, y1: number, cols: Col[], x0 = 0, x1 = p.w): void {
  const n = cols.length - 1;
  for (let y = Math.max(0, y0); y < Math.min(p.h, y1); y++) {
    const v = ((y - y0) / (y1 - y0)) * n; const i = Math.min(n - 1, Math.floor(v)); p.rect(x0, y, x1 - x0, 1, blend(cols[i], cols[i + 1], (v - i) * 16));
  }
}
/** Light you can see through, 0 to 16. */
export const mist = (p: Px, x: number, y: number, k: number, col: Col): void => { const c0 = p.get(x, y); if (c0 && k >= 0.5) p.set(x, y, blend(c0, col, k)); };

export interface Place { back: Px; mid: Px[]; ring: Px }

// ------------------------------------------------------------------ the hall

function hallBack(): Px {
  const p = new Px(W, H); const d = dice(7);
  fade(p, 0, G - 60, [c('night0'), c('night1'), c('night2'), c('night3')]);
  p.rect(0, G - 60, W, H, c('night3'));
  // Far wall: tall windows gone black, and a balcony rail.
  for (let x = 18; x < W; x += 74) {
    p.rect(x, 70, 30, 74, c('night0')); p.rect(x + 1, 71, 28, 72, c('night1'));
    p.rect(x + 14, 71, 2, 72, c('night0')); for (let y = 88; y < 142; y += 18) p.rect(x + 1, y, 28, 1, c('night0'));
    p.rect(x + 3, 73, 9, 13, c('night2'));
  }
  p.rect(0, 156, W, 3, c('crowd1')); p.rect(0, 156, W, 1, c('crowd3'));
  for (let x = 0; x < W; x += 7) p.rect(x, 159, 1, 12, c('crowd1'));
  for (let x = 30; x < W; x += 13 + d(17)) { p.rect(x, 150, 5, 6, c('crowd0')); p.rect(x - 2, 153, 9, 4, c('crowd0')); }
  // The lamp rig over the ring.
  const y = 112; const x0 = MID - 128; const w = 256;
  for (const x of [x0 + 20, x0 + w - 22]) p.rect(x, 0, 2, y, c('steel1'));
  p.rect(x0, y, w, 12, c('steel0')); p.rect(x0, y, w, 1, c('steel2')); p.rect(x0, y + 11, w, 1, INK);
  for (let x = x0 + 4; x < x0 + w - 4; x += 12) { p.line(x, y + 2, x + 6, y + 9, c('steel1')); p.line(x + 6, y + 9, x + 12, y + 2, c('steel1')); }
  // Beams through the smoke. Where two cross, the brighter one wins, so they lie flat.
  const lamps = Array.from({ length: 6 }, (_, i) => x0 + 28 + i * 40);
  for (let yy = y + 18; yy < G - 30; yy++) {
    const t = (yy - y - 18) / (G - 48 - y); const half = 21 + t * 26;
    for (let x = x0 - 40; x < x0 + w + 40; x++) { const d2 = Math.min(...lamps.map((l) => Math.abs(x - l))); mist(p, x, yy, d2 < half * 0.62 ? 5 * (1 - t) + 1 : d2 < half ? 3 * (1 - t) : 0, c('smoke')); }
  }
  for (let i = 0; i < 6; i++) {
    const lx = x0 + 14 + i * 40;
    p.rect(lx, y + 10, 28, 5, INK); p.rect(lx + 1, y + 10, 26, 3, c('steel1')); p.rect(lx + 2, y + 13, 24, 3, c('lamp1')); p.rect(lx + 4, y + 14, 20, 2, c('lamp0'));
    for (let yy = 0; yy < 7; yy++) for (let x = lx - 5 + yy; x < lx + 33 - yy; x++) mist(p, x, y + 16 + yy, 10 - yy * 1.4, c('lamp2'));
  }
  return p;
}

/** Rows of people. mood 0 and 1 are the same crowd shifting in its seats; 2 is everyone up. */
function crowd(mood: 0 | 1 | 2): Px {
  const p = new Px(W, H); const rows = 6;
  const T = look.crowd as { coat: string[]; face: string[]; hair: string[]; line: string; rim: string; shirt: string }[];
  for (let r = 0; r < rows; r++) {
    const d = dice(100 + r * 31); const y = G - K.farEdge - 72 + r * 13; const t0 = T[Math.min(T.length - 1, r >> 1)];
    const line = hex(t0.line); const rim = hex(t0.rim); const front = r >= 4;
    for (let x = -6 + (r % 2) * 8; x < W; x += 16 + d(3)) {
      const t = d(12); const bob = d(2); const up = mood === 2 && d(10) < 6; const j = (mood === 1 && bob ? 1 : 0) - (mood === 2 ? 1 + d(3) : 0);
      const yy = y + j + d(2); const coat = hex(t0.coat[d(t0.coat.length)]); const hc = hex(t0.hair[d(t0.hair.length)]); const f = hex(t0.face[d(t0.face.length)]);
      p.rect(x - 1, yy + 10, 17, 30, line); p.rect(x + 1, yy + 9, 13, 1, line);
      p.rect(x, yy + 11, 15, 30, coat); p.rect(x + 1, yy + 10, 13, 1, rim);
      if (front) { p.rect(x + 6, yy + 10, 3, 6, hex(t0.shirt)); if (t & 1) p.rect(x + 7, yy + 11, 1, 5, hex('#8f1c25')); }
      p.rect(x + 3, yy - 1, 9, 11, line); p.rect(x + 4, yy, 7, 9, f); p.rect(x + 6, yy + 9, 3, 2, f); p.rect(x + 10, yy + 3, 1, 6, coat);
      p.rect(x + 4, yy - 1, 7, 3, hc); p.rect(x + 4, yy + 1, 1, 4, hc);
      if (t === 0) { p.rect(x + 1, yy + 1, 13, 1, hc); p.rect(x + 4, yy - 4, 7, 5, coat); p.rect(x + 4, yy, 7, 1, line); }
      if (t === 1) { p.rect(x + 4, yy - 2, 7, 3, rim); p.rect(x + 10, yy + 1, 3, 1, rim); }
      p.set(x + 6, yy + 4, line); p.set(x + 9, yy + 4, line);
      if (front) { if (mood === 2) p.rect(x + 6, yy + 6, 4, 2, line); else p.rect(x + 7, yy + 7, 2, 1, line); }
      if (up) for (const q of d(3) === 0 ? [-1, 1] : [d(2) ? 1 : -1]) { const ax = x + 6 + q * 8; p.rect(ax - 1, yy - 11, 5, 24, line); p.rect(ax, yy - 6, 3, 19, coat); p.rect(ax, yy - 10, 3, 4, f); }
    }
  }
  // Ringside: the press table and its lamps, just over the edge of the canvas.
  const y = G - K.farEdge - 2; p.rect(0, y - 5, W, 8, INK); p.rect(0, y - 5, W, 1, c('crowd3'));
  return p;
}

// ------------------------------------------------------------------- the gym

export const POSTER = ['3333333333333', '3000000000003', '3011111111103', '3222222222223', '3222002200223', '3220022002223', '3222000022223', '3220222202223', '3200222200223', '3222222222223', '3011111111103', '3000000000003', '3333333333333'];

function gymBack(): Px {
  const p = new Px(W, H); const d = dice(21); const floor = G - K.farEdge - 2;
  p.rect(0, 0, W, floor, c('wall2'));
  // Painted brick: cream above, green to head height.
  for (let y = 0; y < floor; y += 5) for (let x = -((y / 5) % 2) * 6; x < W; x += 12) {
    const low = y > floor - 78; const k = d(9); p.rect(x, y, 11, 4, low ? (k === 0 ? c('wallG0') : k === 1 ? c('wallG2') : c('wallG1')) : k === 0 ? c('wall1') : k === 1 ? c('wall3') : c('wall2'));
    p.rect(x, y + 4, 12, 1, low ? c('wallG0') : c('wall1')); p.rect(x + 11, y, 1, 4, low ? c('wallG0') : c('wall1'));
  }
  p.rect(0, floor - 81, W, 3, c('wallG0'));
  // High windows with daylight falling through the dust.
  for (let x = 40; x < W; x += 176) {
    p.rect(x - 3, 78, 78, 60, c('steel0')); p.rect(x, 81, 72, 54, c('day1'));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { p.rect(x + 1 + i * 18, 82 + j * 18, 16, 16, c('day0')); for (let k = 0; k < 7; k++) p.line(x + 3 + i * 18 + k, 95 + j * 18, x + 9 + i * 18 + k, 84 + j * 18, d(3) ? c('day2') : c('day0')); }
    for (let i = 1; i < 4; i++) p.rect(x - 1 + i * 18, 81, 2, 54, c('steel1')); for (let j = 1; j < 3; j++) p.rect(x, 80 + j * 18, 72, 2, c('steel1'));
    for (let y = 138; y < floor; y++) { const s = (y - 138) * 0.55; for (let k = 0; k < 72; k++) mist(p, Math.round(x + k - s), y, 5 * (1 - (y - 138) / (floor - 110)), c('day2')); }
  }
  // Fight bills on the wall.
  const bill = (x: number, y: number, r: string): void => { const q = ramp(r); p.rect(x - 1, y - 1, 24, 32, INK); p.rect(x, y, 22, 30, q[3]); p.blit(sprite(POSTER, { 0: q[0], 1: q[1], 2: q[2], 3: q[3] }), x + 4, y + 2); for (let i = 0; i < 4; i++) p.rect(x + 3 + (i % 2) * 2, y + 18 + i * 3, 16 - (i % 2) * 4, i ? 1 : 2, q[1]); };
  bill(140, floor - 72, 'red'); bill(168, floor - 68, 'cream'); bill(326, floor - 74, 'gold'); bill(500, floor - 70, 'teal'); bill(528, floor - 73, 'red');
  // Heavy bags on their chains.
  const bag = (x: number, r: string): void => { const q = ramp(r); for (let y = 0; y < floor - 98; y += 3) p.rect(x + 9 + (y / 3) % 2, y, 2, 2, c('steel2')); p.poly([[x + 10, floor - 104], [x + 1, floor - 92], [x + 20, floor - 92]], c('steel1')); p.rect(x - 1, floor - 93, 23, 66, INK); p.rect(x, floor - 92, 21, 64, q[1]); p.rect(x + 3, floor - 92, 11, 64, q[2]); p.rect(x + 5, floor - 90, 3, 58, q[3]); p.rect(x, floor - 74, 21, 3, q[0]); p.rect(x, floor - 48, 21, 3, q[0]); p.rect(x + 5, floor - 62, 12, 9, c('tape')); p.rect(x + 7, floor - 60, 8, 1, q[0]); };
  bag(98, 'brown'); bag(268, 'red'); bag(438, 'brown'); bag(590, 'grey');
  // Lockers and a bench.
  for (let i = 0; i < 5; i++) { const x = 376 + i * 13; p.rect(x, floor - 58, 13, 58, INK); p.rect(x + 1, floor - 57, 11, 57, c('locker1')); p.rect(x + 1, floor - 57, 2, 57, c('locker2')); for (let k = 0; k < 3; k++) p.rect(x + 4, floor - 52 + k * 3, 6, 1, c('locker0')); p.rect(x + 9, floor - 32, 1, 4, c('steel2')); }
  p.rect(206, floor - 16, 52, 3, c('wood2')); p.rect(206, floor - 13, 52, 1, INK); p.rect(210, floor - 12, 3, 12, c('wood1')); p.rect(251, floor - 12, 3, 12, c('wood1'));
  p.rect(222, floor - 24, 9, 8, ramp('blue')[2]); p.rect(229, floor - 24, 2, 8, ramp('blue')[1]); p.rect(236, floor - 19, 12, 3, c('tape'));
  p.rect(0, floor - 1, W, 3, INK);
  return p;
}
/** Two old boys watching the sparring. */
function gymWatchers(mood: number): Px {
  const p = new Px(W, H); const y = G - K.farEdge;
  for (const [x, coat, hat] of [[170, 'coatB', true], [196, 'coatA', false], [470, 'coatC', true]] as [number, string, boolean][]) {
    const b = mood === 1 ? 1 : 0; const s = c(coat);
    p.rect(x - 1, y - 33 + b, 22, 34, INK); p.rect(x, y - 32 + b, 20, 34, s); p.rect(x + 2, y - 32 + b, 7, 1, c('rim')); p.rect(x + 8, y - 30 + b, 5, 9, c('shirt')); p.rect(x + 5, y - 47 + b, 11, 15, INK); p.rect(x + 6, y - 46 + b, 9, 13, c('faceA')); p.rect(x + 6, y - 46 + b, 3, 13, c('faceB'));
    p.rect(x + 11, y - 41 + b, 1, 2, INK); p.rect(x + 14, y - 41 + b, 1, 2, INK); p.rect(x + 11, y - 36 + b, 4, 1, c('faceC'));
    if (hat) { p.rect(x + 2, y - 47 + b, 17, 2, c('hat')); p.rect(x + 5, y - 53 + b, 11, 7, c('hat')); p.rect(x + 5, y - 48 + b, 11, 1, INK); } else { p.rect(x + 5, y - 48 + b, 11, 4, c('steel2')); p.rect(x + 5, y - 45 + b, 2, 5, c('steel2')); }
    p.rect(x - 4, y - 12, 12, 5, s); p.rect(x + 12, y - 12, 12, 5, s); p.rect(x - 4, y - 13, 28, 1, INK); p.rect(x + 7, y - 12, 6, 4, c('faceA'));
  }
  return p;
}

// ------------------------------------------------------------------ the ring

function ring(gym: boolean): Px {
  const p = new Px(W, H); const far = G - K.farEdge; const E = K.edge; const cv = gym ? ['gcanvas0', 'gcanvas1', 'gcanvas2', 'gcanvas3'].map(c) : ['#5e626d','#9a9994','#d4ccba','#fff2d7'].map(hex);
  const wear = dice(57);
  // Canvas: brightest under the lamps, falling away in clean bands.
  for (let y = far; y < H; y++) {
    const out = E + (y - far) * 1.15;
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - MID); if (dx > out) { p.set(x, y, dx > out + 5 ? INK : gym ? c('wood1') : ramp('apron')[2]); continue; }
      const v = 3.35 - (dx / 230) ** 2 * 1.9 - ((y - G - 6) / 52) ** 2 * 1.1; const q = Math.max(0, Math.min(3, Math.floor(v * 2) / 2)); const i = Math.floor(q);
      const col = q > i ? blend(cv[i], cv[i + 1], 8) : cv[i];
      p.set(x, y, wear(9) < 3 ? blend(col,cv[0],wear(3)+1) : col);
    }
  }
  // Ring at the middle, squashed flat by the angle we see it from.
  const rr = ramp(gym ? 'blue' : 'red');
  for (let y = far; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot((x - MID) / 78, (y - G - 2) / 21); if (q > 0.9 && q < 1.0) p.set(x, y, q > 0.97 ? rr[1] : rr[2]); }
  // Seams and old stains.
  const d = dice(5); for (const x of [-96, 96]) p.line(MID + x, far, MID + x * 1.3, H, cv[1]);
  for (let i = 0; i < 86; i++) { const x = MID - 150 + d(300); const y = far + 6 + d(60); const w = 2 + d(6); if (i % 2) p.rect(x, y, w, 1, blend(p.get(x, y) || cv[2], cv[1], 9)); }
  if (gym) for (const [x, y] of [[-60, 12], [70, 20]]) { p.line(MID + x - 9, far + y - 2, MID + x + 9, far + y + 2, c('tape'), 2); p.line(MID + x - 9, far + y + 2, MID + x + 9, far + y - 2, c('tape'), 2); }
  p.rect(MID - E, far, E * 2, 1, cv[0]);
  // Ropes: three tones each, sagging a touch between the posts.
  const cols = gym ? ['white', 'red', 'white', 'blue'] : ['ropeRed', 'rope', 'rope', 'ropeRed'];
  K.ropes.forEach((h, i) => {
    const q = ramp(cols[i]);
    for (let x = -E; x <= E; x++) { const sag = Math.round(2 * (1 - (x / E) ** 2)); const y = far - h + sag; p.rect(MID + x, y - 1, 1, 1, q[3]); p.rect(MID + x, y, 1, 1, q[2]); p.rect(MID + x, y + 1, 1, 1, q[1]); p.rect(MID + x, y + 2, 1, 1, INK); }
    for (const s of [-1, 1]) for (let k = 0; k < 160; k++) { const y = Math.round(far - h + k * (0.30 + (60 - h) * 0.012)); const x = MID + s * (E + k); p.rect(x, y - 1, 1, 1, q[3]); p.rect(x, y, 1, 1 + (k >> 5), q[2]); p.rect(x, y + 1 + (k >> 5), 1, 1, q[1]); p.rect(x, y + 2 + (k >> 5), 1, 1, INK); }
  });
  // Spreaders that hold the ropes together.
  for (const x of [-60, 60]) for (let y = far - 63; y < far - 15; y++) p.rect(MID + x, y, 2, 1, y % 5 ? c('tape') : c('steel1'));
  // Corner posts and their pads.
  for (const s of [-1, 1]) {
    const x = MID + s * E - 5; const q = ramp(gym ? 'blue' : s < 0 ? 'red' : 'white');
    p.rect(x + 2, far - 74, 7, 78, INK); p.rect(x + 3, far - 73, 5, 76, c('steel1')); p.rect(x + 4, far - 73, 1, 76, c('steel2')); p.rect(x + 1, far - 76, 9, 4, INK); p.rect(x + 2, far - 75, 7, 2, c('steel2'));
    p.rect(x - 2, far - 68, 15, 56, INK); p.rect(x - 1, far - 67, 13, 54, q[2]); p.rect(x, far - 67, 3, 54, q[3]); p.rect(x + 8, far - 67, 4, 54, q[1]);
    for (const h of K.ropes) { p.rect(x - 1, far - h - 3 + 1, 13, 1, q[0]); p.rect(x + 4, far - h + 1, 3, 2, q[0]); }
  }
  return p;
}

const made = new Map<string, Place>();
export function place(gym: boolean): Place {
  const k = gym ? 'gym' : 'hall'; let v = made.get(k);
  if (!v) { v = gym ? { back: gymBack(), mid: [gymWatchers(0), gymWatchers(1), gymWatchers(1)], ring: ring(true) } : { back: hallBack(), mid: [crowd(0), crowd(1), crowd(2)], ring: ring(false) }; made.set(k, v); }
  return v;
}
