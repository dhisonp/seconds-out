// The gym, seen from the door: a desk, your fighters at work on the floor, and the ring at the far end.
// Painted to whatever width the window gives it. Where things stand is worked out first, so the buttons can use it too.
import look from '../../data/look.json' with { type: 'json' };
import type { GearId, WorkId } from '../career/types.ts';
import { c, dice, mist, POSTER } from './hall.ts';
import { measure, write } from './letters.ts';
import { INK, ramp } from './man.ts';
import { blend, hex, Px, sprite, type Col } from './px.ts';

const R = look.room;
/** Where everything is, in picture pixels. */
export interface RoomPlan { w: number; h: number; feet: number; base: number; slots: number[]; ring: { x: number; w: number; feet: number }; desk: number }

/** foot: how much of the bottom of the picture is under the controls. */
export function roomPlan(w: number, h: number, foot = R.foot): RoomPlan {
  const feet = h - foot - R.front; const rw = Math.round(Math.max(R.ring[1], Math.min(R.ring[2], w * R.ring[0]))); const left = R.desk; const right = w - rw - 10; const step = (right - left) / 3;
  return { w, h, feet, base: feet - R.wall, slots: [0, 1, 2].map((i) => Math.round(left + step * (i + 0.42))), ring: { x: w - rw, w: rw, feet: feet - R.ringUp }, desk: 4 };
}

export interface RoomLook { wall?:Px; sign: string; gear: GearId[]; works: (WorkId | null)[]; night: boolean }

export function paintRoom(q: RoomPlan, r: RoomLook): Px {
  const { w, h, base, feet } = q; const p = new Px(w, h); const d = dice(77);
  // Painted brick: cream above, green to head height.
  const dado = base - 58; p.rect(0, 0, w, base, c('wall2'));
  for (let y = base - 5; y > -5; y -= 5) for (let x = -(((base - y) / 5) % 2) * 6; x < w; x += 12) {
    const low = y >= dado; const k = d(9); p.rect(x, y, 11, 4, low ? (k === 0 ? c('wallG0') : k === 1 ? c('wallG2') : c('wallG1')) : k === 0 ? c('wall1') : k === 1 ? c('wall3') : c('wall2'));
    p.rect(x, y + 4, 12, 1, low ? c('wallG0') : c('wall1')); p.rect(x + 11, y, 1, 4, low ? c('wallG0') : c('wall1'));
  }
  p.rect(0, dado - 3, w, 3, c('wallG0'));
  // Floorboards running towards us, wider as they come.
  const wd = ramp('wood');
  for (let y = base; y < h; y++) { const t = (y - base) / (h - base); p.rect(0, y, w, 1, blend(wd[2], wd[1], t * 9)); }
  for (let i = 0, y = base; y < h; i++) { p.rect(0, y, w, 1, wd[1]); p.rect(0, y + 1, w, 1, blend(wd[2], wd[3], 5)); const gap = 7 + i * 3; for (let x = d(60); x < w; x += 70 + d(50)) p.rect(x, y + 1, 1, gap - 1, wd[1]); y += gap; }
  p.rect(0, base - 4, w, 4, c('wood1')); p.rect(0, base - 4, w, 1, c('wood2')); p.rect(0, base, w, 1, INK);
  // Tall windows over the floor, with the light coming in.
  const win = (x: number, top: number, high: number): void => {
    p.rect(x - 3, top - 3, 54, high + 6, c('steel0')); p.rect(x, top, 48, high, c('day1')); const nh = Math.max(2, Math.round(high / 17)); const ch = (high - 1) / nh;
    for (let i = 0; i < 3; i++) for (let j = 0; j < nh; j++) { const cx = x + 1 + i * 16; const cy = Math.round(top + 1 + j * ch); p.rect(cx, cy, 14, Math.round(ch) - 2, r.night ? c('night1') : c('day0')); if (!r.night) for (let k = 0; k < 5; k++) p.line(cx + 2 + k, cy + 9, cx + 7 + k, cy + 2, c('day2')); else if (d(4) === 0) p.set(cx + 3 + d(8), cy + 3 + d(5), c('lamp1')); }
    for (let i = 1; i < 3; i++) p.rect(x - 1 + i * 16, top, 2, high, c('steel1')); for (let j = 1; j < nh; j++) p.rect(x, Math.round(top - 1 + j * ch), 48, 2, c('steel1'));
    if (!r.night) for (let y = top + high; y < h; y++) { const s = (y - top - high) * 0.62; for (let k = 0; k < 50; k++) mist(p, Math.round(x + k - s), y, 4.6 * (1 - (y - top - high) / (h - top - high)), c('day2')); }
  };
  const top = Math.max(R.head + 6, base - 128); const high = dado - 14 - top; const t = r.sign.toUpperCase(); const tw = measure('bill', t);
  // The sign hangs over the ring if there's room above their heads, or else where the second window would be.
  const over = q.ring.feet - 116 - 22 > R.head + 2;
  if (r.wall) p.blit(r.wall,0,0);
  else if (high > 22) { win(q.slots[0] - 12, top, high); if (over) win(q.slots[2] - 22, top, high); }
  // Fight bills.
  const bill = (x: number, y: number, n: string): void => { const k = ramp(n); p.rect(x - 1, y - 1, 24, 32, INK); p.rect(x, y, 22, 30, k[3]); p.blit(sprite(POSTER, { 0: k[0], 1: k[1], 2: k[2], 3: k[3] }), x + 4, y + 2); for (let i = 0; i < 4; i++) p.rect(x + 3 + (i % 2) * 2, y + 18 + i * 3, 16 - (i % 2) * 4, i ? 1 : 2, k[1]); };
  if (!r.wall) { bill(q.slots[1] - 40, dado + 8, 'red'); bill(q.slots[2] - 14, dado + 12, 'gold'); bill(q.slots[1] - 4, dado + 14, 'cream'); }
  // The gym's name over the ring, painted by hand. New paint if you paid for it.
  { const x = Math.round((over ? q.ring.x + q.ring.w / 2 : Math.min(q.slots[2] + 6, q.ring.x - tw / 2 - 12)) - tw / 2); const y = over ? q.ring.feet - 116 - 20 : top + 4; const fresh = r.gear.includes('sign'); const k = ramp(fresh ? 'red' : 'brown');
    p.rect(x - 8, y - 6, tw + 16, 26, INK); p.rect(x - 7, y - 5, tw + 14, 24, fresh ? ramp('gold')[2] : c('wall1')); p.rect(x - 7, y - 5, tw + 14, 1, fresh ? ramp('gold')[3] : c('wall3')); p.rect(x - 5, y - 3, tw + 10, 20, fresh ? ramp('cream')[2] : c('wall2')); write(p, 'bill', t, x + 1, y + 2, k[0]); write(p, 'bill', t, x, y + 1, k[1]); }
  if (r.gear.includes('showers')) showers(p, Math.round((q.slots[1] + q.slots[2]) / 2) - 22, base);
  if (r.gear.includes('speed')) speed(p, q.slots[0] + 34, base);
  desk(p, q, r); ring(p, q, r.gear.includes('canvas'));
  // What each man is using.
  r.works.forEach((wk, i) => { const x = q.slots[i]; if (wk === 'rest') bench(p, x, feet); if (wk === 'slips') mirror(p, x + 26, base); });
  if (r.night) night(p, q);
  return p;
}

/** Old lamp still on over the desk; the rest of the place has gone home. */
function night(p: Px, q: RoomPlan): void {
  const deep = hex(R.night); const lx = 52; const ly = q.feet - 34; const seen = new Map<number, Col>();
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const far = Math.hypot((x - lx) / 1.35, y - ly); const k = far < 34 ? 1 : far < 52 ? 4 : far < 76 ? 7 : R.nightDeep; const c0 = p.d[y * p.w + x]; const key = c0 * 16 + k; let v = seen.get(key); if (v === undefined) { v = blend(c0, deep, k); seen.set(key, v); } p.d[y * p.w + x] = v;
  }
}

function desk(p: Px, q: RoomPlan, r: RoomLook): void {
  const { base, feet } = q; const wd = ramp('wood'); const st = ramp('grey');
  // Cork board: the ladder, with string between the names.
  const by = base - 86; p.rect(8, by, 66, 42, INK); p.rect(9, by + 1, 64, 40, c('wood1')); p.rect(11, by + 3, 60, 36, ramp('gold')[1]); const d = dice(3);
  for (let i = 0; i < 40; i++) p.set(12 + d(58), by + 4 + d(34), c('wood2'));
  for (let i = 0; i < 7; i++) { const x = 14 + (i % 4) * 14; const y = by + 6 + Math.floor(i / 4) * 17; p.rect(x, y, 11, 12, INK); p.rect(x, y, 10, 11, c('tape')); p.rect(x + 3, y + 2, 4, 4, ramp(['s1', 's3', 's4', 's2'][i % 4])[2]); p.rect(x + 2, y + 7, 6, 1, c('steel1')); p.rect(x + 4, y - 1, 2, 2, ramp('red')[2]); if (i % 4 < 3 && i < 6) p.line(x + 5, y, x + 19, y + (i % 2 ? -1 : 1), ramp('red')[1]); }
  // Television on a filing cabinet.
  const tx = 62; const ty = feet - 62; p.rect(tx, ty + 24, 26, 40, INK); p.rect(tx + 1, ty + 25, 24, 38, st[1]); p.rect(tx + 1, ty + 25, 24, 1, st[2]); for (const y of [30, 42, 54]) { p.rect(tx + 3, ty + y, 20, 9, st[2]); p.rect(tx + 3, ty + y + 8, 20, 1, st[0]); p.rect(tx + 10, ty + y + 3, 6, 2, st[0]); }
  if (r.gear.includes('tapes')) { p.rect(tx - 2, ty + 18, 30, 6, INK); p.rect(tx - 1, ty + 19, 28, 4, ramp('black')[1]); p.rect(tx + 20, ty + 20, 4, 1, ramp('red')[2]); for (let i = 0; i < 4; i++) { p.rect(tx + 27, ty + 6 + i * 4, 14, 4, INK); p.rect(tx + 28, ty + 6 + i * 4, 12, 3, i % 2 ? ramp('black')[1] : c('tape')); } }
  p.rect(tx - 1, ty - 2, 28, 22, INK); p.rect(tx, ty - 1, 26, 20, wd[1]); p.rect(tx, ty - 1, 26, 1, wd[2]); p.rect(tx + 2, ty + 1, 18, 15, INK); p.rect(tx + 3, ty + 2, 16, 13, hex('#7c9c84')); for (let y = 0; y < 13; y += 2) p.rect(tx + 3, ty + 2 + y, 16, 1, hex('#94b49c')); p.rect(tx + 22, ty + 3, 2, 2, st[3]); p.rect(tx + 22, ty + 7, 2, 2, st[3]); p.line(tx + 12, ty - 3, tx + 5, ty - 12, st[2]); p.line(tx + 13, ty - 3, tx + 21, ty - 11, st[2]);
  // Walt, his paper, the telephone and the tin.
  if (!r.night) walt(p, 30, feet - 22);
  const y = feet - 26; p.rect(2, y - 1, 58, 6, INK); p.rect(3, y, 56, 4, wd[3]); p.rect(3, y + 2, 56, 2, wd[2]); p.rect(5, y + 5, 52, 26, INK); p.rect(6, y + 5, 50, 25, wd[1]); p.rect(9, y + 8, 19, 9, wd[2]); p.rect(9, y + 19, 19, 9, wd[2]); p.rect(33, y + 8, 20, 20, wd[0]); p.rect(17, y + 12, 4, 1, c('steel2')); p.rect(17, y + 23, 4, 1, c('steel2'));
  const k = ramp('red'); p.rect(6, y - 9, 14, 8, INK); p.rect(7, y - 8, 12, 7, k[1]); p.rect(7, y - 8, 12, 1, k[2]); p.rect(10, y - 6, 6, 4, c('tape')); p.rect(11, y - 5, 4, 2, k[0]); p.rect(4, y - 13, 18, 5, INK); p.rect(5, y - 12, 16, 3, k[2]); p.rect(5, y - 12, 16, 1, k[3]);
  if (r.night) { const b = ramp('brown'); p.rect(24, y - 17, 17, 17, INK); p.rect(25, y - 16, 15, 15, b[1]); p.rect(25, y - 16, 15, 2, b[2]); p.rect(27, y - 13, 11, 5, ramp('gold')[2]); p.rect(33, y - 13, 1, 5, ramp('red')[1]); for (let i = 0; i < 4; i++) p.rect(27 + i * 3, y - 6, 2, 4, b[0]); p.line(38, y - 17, 46, y - 34, c('steel2')); }
  p.rect(43, y - 8, 14, 8, INK); p.rect(44, y - 7, 12, 6, ramp('green')[1]); p.rect(44, y - 7, 12, 2, ramp('green')[2]); p.rect(48, y - 9, 4, 1, c('steel2'));
}
function walt(p: Px, x: number, y: number): void {
  const s = c('coatB'); p.rect(x - 11, y - 33, 22, 36, INK); p.rect(x - 10, y - 32, 20, 34, s); p.rect(x - 8, y - 32, 7, 1, c('rim')); p.rect(x - 2, y - 30, 5, 9, c('shirt')); p.rect(x - 5, y - 47, 11, 15, INK); p.rect(x - 4, y - 46, 9, 13, c('faceA')); p.rect(x - 4, y - 46, 3, 13, c('faceB'));
  p.rect(x + 1, y - 41, 1, 2, INK); p.rect(x + 4, y - 41, 1, 2, INK); p.rect(x, y - 37, 6, 2, c('steel2')); p.rect(x - 8, y - 47, 17, 2, c('hat')); p.rect(x - 5, y - 53, 11, 7, c('hat')); p.rect(x - 5, y - 48, 11, 1, INK);
  p.rect(x - 14, y - 20, 30, 17, INK); p.rect(x - 13, y - 19, 28, 15, c('tape')); p.rect(x + 1, y - 19, 1, 15, c('steel2')); for (let i = 0; i < 4; i++) { p.rect(x - 11, y - 17 + i * 3, 10, 1, c('steel1')); p.rect(x + 4, y - 17 + i * 3, 9, 1, c('steel1')); } p.rect(x - 15, y - 13, 4, 5, c('faceA')); p.rect(x + 13, y - 13, 4, 5, c('faceA'));
}

function bench(p: Px, x: number, y: number): void { p.rect(x - 24, y - 27, 44, 5, INK); p.rect(x - 23, y - 26, 42, 3, c('wood2')); p.rect(x - 23, y - 26, 42, 1, ramp('wood')[3]); for (const k of [-20, 13]) { p.rect(x + k - 1, y - 22, 5, 24, INK); p.rect(x + k, y - 22, 3, 23, c('wood1')); } }
function mirror(p: Px, x: number, y: number): void { p.rect(x, y - 88, 30, 82, INK); p.rect(x + 1, y - 87, 28, 80, c('wood2')); p.rect(x + 3, y - 85, 24, 76, c('day1')); for (let i = 0; i < 9; i++) { p.line(x + 5 + i, y - 40, x + 16 + i, y - 72, c('day0')); } p.line(x + 6, y - 20, x + 20, y - 54, c('day2')); }

/** A heavy bag on its chain. `sway` in pixels at the bottom. */
export function drawBag(p: Px, x: number, feet: number, sway: number, fresh: boolean): void {
  const k = ramp(fresh ? 'red' : 'brown'); const top = feet - 104; for (let y = 0; y < top; y += 3) p.rect(x + ((y / 3) & 1), y, 2, 2, c('steel2'));
  for (let y = 0; y < 76; y++) {
    const s = Math.round(sway * y / 76); const half = y < 4 ? 7 + y : y > 72 ? 11 - (y - 72) : 11; const yy = top + y; p.rect(x - half - 1 + s, yy, half * 2 + 2, 1, INK); if (y === 0 || y === 75) continue;
    const band = y === 18 || y === 19 || y === 52 || y === 53; p.rect(x - half + s, yy, half * 2, 1, band ? k[0] : k[1]); if (!band) { p.rect(x - half + 3 + s, yy, half + 2, 1, k[2]); if (y > 5 && y < 70) p.rect(x - half + 5 + s, yy, 3, 1, k[3]); }
    if (!fresh && y > 28 && y < 40) p.rect(x - 2 + s, yy, 10, 1, y % 4 ? c('tape') : k[0]);
  }
}
/** The skipping rope, at `a` turns of the wrist. */
export function drawRope(p: Px, l: [number, number], r: [number, number], a: number, front: boolean): void {
  const t = (a % 1) * Math.PI * 2; const near = Math.sin(t) > 0; if (near !== front) return;
  const mx = (l[0] + r[0]) / 2 + Math.sin(t) * 30; const up = -Math.cos(t); const my = (l[1] + r[1]) / 2 + (up < 0 ? up * 74 : up * 42); let px = l[0]; let py = l[1];
  for (let i = 1; i <= 14; i++) { const s = i / 14; const x = (1 - s) * (1 - s) * l[0] + 2 * s * (1 - s) * (mx * 2 - (l[0] + r[0]) / 2) + s * s * r[0]; const y = (1 - s) * (1 - s) * l[1] + 2 * s * (1 - s) * (my * 2 - (l[1] + r[1]) / 2) + s * s * r[1]; p.line(px, py, x, y, ramp('white')[2]); px = x; py = y; }
}

/** A speed ball on its board. */
function speed(p: Px, x: number, base: number): void {
  const y = base - 86; const w = ramp('wood'); const k = ramp('red');
  p.rect(x - 13, y, 27, 6, INK); p.rect(x - 12, y + 1, 25, 4, w[2]); p.rect(x - 12, y + 1, 25, 1, w[3]); p.rect(x - 1, y + 6, 2, 4, c('steel2'));
  const half = [2, 3, 5, 6, 7, 7, 7, 6, 5, 3];
  half.forEach((h2, j) => { p.rect(x - h2 - 1, y + 10 + j, h2 * 2 + 2, 1, INK); p.rect(x - h2, y + 10 + j, h2 * 2, 1, k[1]); p.rect(x - h2 + 1, y + 10 + j, Math.max(1, h2 - 1), 1, k[2]); });
  p.rect(x - 3, y + 13, 2, 2, k[3]); p.rect(x - 3, y + 20, 6, 1, INK);
}
/** The door to the hot water, tiled. */
function showers(p: Px, x: number, base: number): void {
  p.rect(x - 2, base - 66, 40, 66, INK); p.rect(x - 1, base - 65, 38, 65, c('wood1')); p.rect(x + 3, base - 61, 30, 61, ramp('white')[1]);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) p.rect(x + 4 + i * 7 + (j % 2) * 3, base - 59 + j * 7, 5, 5, ramp('white')[(i + j) % 3 ? 2 : 3]);
  p.rect(x + 14, base - 52, 8, 2, c('steel1')); p.rect(x + 16, base - 50, 4, 3, c('steel0')); for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) p.set(x + 13 + i * 5 - j % 2, base - 43 + j * 6 + i, ramp('blue')[3]);
}

function ring(p: Px, q: RoomPlan, fresh: boolean): void {
  const { x, w, feet } = q.ring; const back = feet - 22; const front = feet + 10; const bl = ramp('blue'); const cv = fresh ? [ramp('cream')[1], ramp('cream')[2], ramp('cream')[2], ramp('cream')[3]] : ['gcanvas0', 'gcanvas1', 'gcanvas2', 'gcanvas3'].map(c);
  const skew = (y: number): number => Math.round((front - y) * 0.5);        // the near corner is further left
  // Apron and steps.
  const down = q.feet + 8 - front; p.rect(x, front, w, down, INK); p.rect(x + 1, front + 1, w, down - 2, bl[1]); p.rect(x + 1, front + 1, w, 2, bl[2]); for (let i = 14; i < w; i += 26) p.rect(x + i, front + 3, 1, down - 4, bl[0]); p.rect(x + 1, front + down - 3, w, 2, bl[0]);
  for (let y = back; y < front; y++) { const l = x + skew(y); p.rect(l - 1, y, w, 1, INK); p.rect(l, y, w, 1, y < back + 6 ? cv[1] : y > front - 5 ? cv[2] : blend(cv[2], cv[3], 8)); }
  for (let i = 0; i < 9; i++) p.rect(x + 40 + ((i * 53) % Math.max(20, w - 60)), back + 6 + ((i * 7) % 18), 4 + (i % 4), 1, cv[1]);
  // Far ropes, then the posts.
  const cols = ['white', 'red', 'white', 'blue']; const bx = x + skew(back);
  look.stage.ropes.forEach((rh, i) => { const k = ramp(cols[i]); const y = back - rh; p.rect(bx, y - 1, w, 1, k[3]); p.rect(bx, y, w, 1, k[2]); p.rect(bx, y + 1, w, 1, k[1]); p.rect(bx, y + 2, w, 1, INK);
    for (let j = 0; j <= front - back; j++) { const yy = Math.round(back + j - rh * (1 + j * 0.006)); const xx = bx - Math.round(j * 0.5); p.rect(xx, yy - 1, 1, 1, k[3]); p.rect(xx, yy, 1, 1, k[2]); p.rect(xx, yy + 1, 1, 1, k[1]); } });
  const post = (px: number, y: number, col: string, high: number): void => { const k = ramp(col); p.rect(px - 3, y - high, 7, high, INK); p.rect(px - 2, y - high + 1, 5, high - 1, c('steel1')); p.rect(px - 1, y - high + 1, 1, high - 1, c('steel2')); p.rect(px - 5, y - high + 5, 11, high - 20, INK); p.rect(px - 4, y - high + 6, 9, high - 22, k[2]); p.rect(px - 3, y - high + 6, 2, high - 22, k[3]); p.rect(px + 2, y - high + 6, 3, high - 22, k[1]); };
  post(bx, back + 2, 'white', 74); post(x + 1, front, 'red', 88);
}
