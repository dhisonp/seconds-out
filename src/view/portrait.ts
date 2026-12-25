// Your man on his stool, close up. How he breathes, how far his eyes open and how low his head hangs are the only report you get.
import look from '../../data/look.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import type { Body } from './animator.ts';
import { hairRamp, INK, ramp, type Ramp } from './man.ts';
import { blend, hex, Px, type Col, type P2 } from './px.ts';

/** A lump of flesh: centre, half-widths, how far it stands out, how far forward it starts, tilt in degrees. */
type Lump = [x: number, y: number, rx: number, ry: number, out: number, from?: number, tilt?: number];
const C = look.corner; const K = look.stage;
const both = (l: Lump[]): Lump[] => l.flatMap((a) => [a, [-a[0], a[1], a[2], a[3], a[4], a[5] ?? 0, -(a[6] ?? 0)] as Lump]);

interface Solid { w: number; h: number; ox: number; oy: number; z: Float32Array; tone: Int8Array }
/** Light a pile of lumps from the upper left and cut the result down to four tones, with a dark line where one part stands in front of another. */
function carve(w: number, h: number, ox: number, oy: number, lumps: Lump[], soft: number, cuts = C.cuts): Solid {
  const z = new Float32Array(w * h).fill(-1); const tone = new Int8Array(w * h).fill(-1);
  for (const [cx, cy, rx, ry, out, from = 0, tilt = 0] of lumps) {
    const c = Math.cos(tilt * Math.PI / 180); const s = Math.sin(tilt * Math.PI / 180); const r = Math.max(rx, ry);
    for (let y = Math.max(0, Math.floor(cy + oy - r)); y < Math.min(h, cy + oy + r + 1); y++) for (let x = Math.max(0, Math.floor(cx + ox - r)); x < Math.min(w, cx + ox + r + 1); x++) {
      const dx = x + 0.5 - ox - cx; const dy = y + 0.5 - oy - cy; const u = (dx * c + dy * s) / rx; const v = (dy * c - dx * s) / ry; const q = u * u + v * v; if (q >= 1) continue;
      const i = y * w + x; const a = from + out * Math.sqrt(1 - q); const b = z[i];
      // Neighbouring lumps run into each other instead of meeting at a crease.
      const k = b < 0 ? 0 : Math.max(0, soft - Math.abs(a - b)) / soft; z[i] = Math.max(a, b) + (k * k * soft) / 4;
    }
  }
  const [lx, ly, lz] = C.light;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (z[i] < 0) continue;
    const at = (a: number, b: number): number => { const v = a < 0 || b < 0 || a >= w || b >= h ? -1 : z[b * w + a]; return v < 0 ? z[i] - 3 : v; };
    const gx = (at(x + 1, y) - at(x - 1, y)) / 2; const gy = (at(x, y + 1) - at(x, y - 1)) / 2; const n = Math.hypot(gx, gy, 1);
    const l = (-gx * lx - gy * ly + lz) / n;
    tone[i] = l < cuts[0] ? 0 : l < cuts[1] ? 1 : l < cuts[2] ? 2 : 3;
    if (at(x, y - 1) - z[i] > C.crease || at(x - 1, y) - z[i] > C.crease || at(x + 1, y) - z[i] > C.crease) tone[i] = 0;
  }
  return { w, h, ox, oy, z, tone };
}
/** Paint a solid; `skip` can leave pixels out or recolour them. */
function paint(p: Px, s: Solid, x0: number, y0: number, r: Ramp, how?: (x: number, y: number, tone: number) => Col | null): void {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const t = s.tone[y * s.w + x];
    if (t < 0) { const n = (a: number, b: number): boolean => a >= 0 && b >= 0 && a < s.w && b < s.h && s.tone[b * s.w + a] >= 0; if (!how && (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1))) p.set(x0 + x - s.ox, y0 + y - s.oy, INK); continue; }
    const c = how ? how(x - s.ox, y - s.oy, t) : r[t]; if (c !== null) p.set(x0 + x - s.ox, y0 + y - s.oy, c);
  }
}
const solids = new Map<string, Solid>();
const solid = (key: string, make: () => Solid): Solid => { let s = solids.get(key); if (!s) { if (solids.size > 60) solids.clear(); s = make(); solids.set(key, s); } return s; };

const WIDE: Record<string, number> = { stocky: 1.1, tall: 0.96, lean: 0.92, medium: 1, solid: 1.06 };

export function drawCorner(p: Px, b: Body, l: Look, time: number): void {
  const { w, h } = p; const skin = ramp(l.skin); const tr = ramp(l.trunks); const tm = ramp(l.trim); const gl = ramp(l.gloves);
  const hair = ramp(hairRamp(l)); const g = WIDE[l.build] ?? 1; const cx = Math.round(w / 2) + 4; const tired = Math.max(0, Math.min(1, b.tired));
  backdrop(p, time);
  const top = h - C.sitting; // where his neck meets his chest
  // Breathing: quick and high when he's blown, slow and small when he isn't.
  const beat = Math.floor(time * C.fps) / C.fps; const breath = (Math.sin(beat * (C.breathSlow + (C.breathFast - C.breathSlow) * tired)) + 1) / 2; const rise = Math.round(breath * (1 + 3.4 * tired));
  const slump = Math.round(tired * 5);

  // Trunks and thighs, coming towards us.
  const legs = solid(`legs${g}`, () => carve(190, 70, 95, 0, both([[27 * g, 34, 30 * g, 34, 26, 0, -14], [14 * g, 16, 24 * g, 22, 14]]), 5));
  paint(p, legs, cx, top + 68, tr); paint(p, legs, cx, top + 68, tr, (x, y, t) => (Math.abs(Math.abs(x) - 49 * g - y * 0.12) < 3.4 ? tm[t] : null));
  // Chest, shoulders, arms.
  const body = solid(`body${g}${rise}${slump}`, () => {
    const up = -rise; const s = slump;
    return carve(190, 130, 95, 24, [
      [0, -4 + s, 13, 22, 16, 2], ...both([[17, 1 + up * 0.7 + s, 22, 10, 13, 2, 22]]),
      [0, 42, 37 * g, 48, 17], [0, 72, 31 * g, 26, 16],
      ...both([[17 * g, 25 + up * 0.8, 20 * g, 14, 13, 11, 8], [47 * g, 17 + up + s, 15, 17, 19, 6], [31 * g, 48, 9, 24, 8, 8, -10], [53 * g, 40 + up * 0.5, 11, 22, 17, 5, -7], [51 * g, 71, 11, 22, 19, 8, 13],
        [7, 53, 8, 7, 5, 15], [7, 66, 8, 7, 5, 15], [7, 79, 8, 8, 5, 14]]),
    ], 3.2);
  });
  paint(p, body, cx, top, skin);
  // His vest: two straps and a scooped neck.
  if (l.vest) {
    const vest = ramp(l.vest); const pipe = ramp(l.vestTrim ?? l.trim); const neck = top + 30 - rise;
    const inside = (x: number, y: number): number => { const a = Math.abs(x - cx); if (y >= top + 83) return 0; const strap = a > 14 * g && a < 30 * g; if (strap && y < neck) return y < top + 2 ? 0 : a < 14 * g + 2.5 || a > 30 * g - 2.5 ? 2 : 1; const half = (y < top + 38 ? 30 : 36) * g; if (a > half) return 0; const dip = neck + (a < 14 * g ? Math.round(6 * (1 - (a / (14 * g)) ** 2)) : 0); return y < dip ? 0 : y < dip + 3 ? 2 : 1; };
    for (let y = top - 6; y < top + 84; y++) for (let x = cx - Math.round(38 * g); x <= cx + Math.round(38 * g); x++) { const t = body.tone[(y - top + body.oy) * body.w + (x - cx + body.ox)]; if (t === undefined || t < 0) continue; const k = inside(x, y); const d = (x - cx) / g; const under = Math.abs(y - top - 46 + Math.round(((Math.abs(d) - 13) / 6) ** 2)) < 2 && Math.abs(d) > 2 && Math.abs(d) < 26; const lit = y < top + 40 ? t : under || d > 27 || (d > 21 && (x + y) % 2) ? 1 : d < -27 || (d < -21 && (x + y) % 2) ? 3 : 2; if (k) p.set(x, y, (k === 2 ? pipe : vest)[lit]); }
  }
  // Collarbones and breastbone.
  for (const s of [-1, 1]) p.line(cx + s * 5, top + 9 - rise + slump, cx + s * 13, top + 6 - rise + slump, skin[1]);
  p.rect(cx, top + 16 - rise, 1, 18, skin[1]);
  if (!l.vest) { p.rect(cx, top + 46, 1, 38, skin[1]); for (const s of [-1, 1]) p.rect(cx + s * Math.round(22 * g) - 1, top + 30 - rise, 3, 2, skin[0]); }
  // Waistband.
  const bw = Math.round(33 * g); p.rect(cx - bw - 1, top + 83, bw * 2 + 2, 12, INK); p.rect(cx - bw, top + 84, bw * 2, 10, tm[2]); p.rect(cx - bw, top + 84, bw * 2, 2, tm[3]); p.rect(cx - bw, top + 92, bw * 2, 2, tm[1]); for (let i = 0; i < 9; i++) p.rect(cx - 16 + i * 4, top + 87, i % 3 ? 2 : 3, 4, tr[1]);
  // Gloves resting on his thighs, laces taped.
  for (const s of [-1, 1]) {
    const gx = cx + s * Math.round(42 * g); const gy = top + 99;
    const cuff = solid('cuff', () => carve(40, 24, 20, 12, [[0, 0, 13, 10, 12]], 2)); paint(p, cuff, gx + s * 3, gy - 14, ramp('white'));
    const q = solid(`glove${s}`, () => carve(56, 46, 28, 22, [[0, 0, 19, 16, 17], [-s * 12, -3, 8, 11, 10, 12, s * 24], [s * 3, 5, 15, 10, 12, 7]], 2.5)); paint(p, q, gx, gy, gl);
    p.rect(gx - 9, gy - 10, 5, 2, gl[3]); p.rect(gx - 11, gy - 8, 2, 3, gl[3]); p.set(gx - 7, gy - 9, hex('#ffffff'));
  }
  // Towel round his neck.
  const tw = ramp('white');
  for (const s of [-1, 1]) { const x = cx + s * 18; p.poly([[x - 7, top - 7 - rise + slump], [x + 7, top - 5 - rise + slump], [x + 8 + s, top + 46], [x - 7 + s, top + 47]] as P2[], INK); p.poly([[x - 6, top - 7 - rise + slump], [x + 6, top - 5 - rise + slump], [x + 7 + s, top + 45], [x - 6 + s, top + 46]] as P2[], (px, py) => (py > top + 40 && py < top + 43 ? ramp(l.trunks)[2] : (px - x) * s > 3 ? tw[1] : (px - x) * s < -3 ? tw[3] : tw[2])); }

  head(p, cx, top - C.neck - Math.round(rise * 0.6) + slump + Math.round(tired * 4), b, l, skin, hair, tired, beat);
}

function head(p: Px, cx: number, cy: number, b: Body, l: Look, skin: Ramp, hair: Ramp, tired: number, t: number): void {
  // His left is on our right.
  const sw = [Math.min(1, b.swellR), Math.min(1, b.swellL)]; const step = (v: number): number => Math.round(v * 5) / 5; const q = sw.map(step);
  const br = ramp('bruise'); const blood = ramp('blood');
  const s = solid(`head${q}${l.build}`, () => {
    const lump = [-1, 1].flatMap((d, i): Lump[] => (q[i] ? [[d * 10, 1, 8 + q[i] * 2, 5 + q[i] * 3, 6 + q[i] * 6, 15], [d * 14, 10, 8, 7 + q[i] * 2, 5 + q[i] * 4, 12]] : []));
    return carve(72, 76, 36, 38, [
      ...both([[23, 1, 4, 8, 6, 0, 8]]), [0, -9, 22, 21, 20], [0, 8, 17.5, 22, 18, 1], [0, 24, 9, 7, 13, 6],
      ...both([[12, 9, 9, 6, 9, 11, -14], [9, -4, 11, 4, 8, 14, 6], [12, 18, 6, 10, 9, 7, 16]]),
      [0, 4, 3.6, 12, 9, 17], [0, 9, 5.5, 4, 10, 18], ...both([[5, 10, 3, 3, 7, 17]]), [0, 18, 9, 5, 7, 14], ...lump,
    ], 3.4, C.faceCuts);
  });
  // Ears first shape the outline, so draw the whole solid once, then recolour hair, beard and bruises over it.
  paint(p, s, cx, cy, skin);
  const line = (x: number): number => -13 + Math.abs(x) * 0.02 - (Math.abs(x) > 14 ? -(Math.abs(x) - 14) * 1.6 : 0);
  const onScalp = (x: number, y: number): boolean => y < line(x) || (Math.abs(x) > 19 && y < -2 && Math.abs(x) < 23);
  const style = l.hair;
  const grain = (x: number, y: number, k: number): Col | null => {
    if (!onScalp(x, y)) return null;
    const X = x + 60; const Y = y + 60;
    if (style === 'curly' || style === 'afro') return hair[k < 3 && (X + ((Y >> 2) & 1) * 3) % 6 < 2 && Y % 4 < 1 ? k + 1 : k];
    if (style === 'buzz') return (X + Y) % 2 ? hair[Math.max(0, k - 1)] : blend(skin[k], hair[1], 8);
    if (style === 'mohawk') return Math.abs(x) < 6 ? hair[k] : (X + Y) % 2 ? blend(skin[k], hair[1], 6) : skin[k];
    if (style === 'braids') return hair[(X + (Y >> 1)) % 5 < 2 ? 0 : Math.max(1, k)];
    if (style === 'slick') return hair[(X * 2 + Y) % 11 < 3 && k >= 2 ? 3 : k];
    return hair[k];
  };
  // Long hair falls behind the neck, down to the shoulders.
  if (style === 'long') for (const d of [-1, 1]) { const pts: P2[] = [[cx + d * 14, cy - 22], [cx + d * 25, cy - 8], [cx + d * 26, cy + 30], [cx + d * 19, cy + 36], [cx + d * 17, cy + 4]]; p.poly(pts.map(([x, y]) => [x + d, y] as P2), INK); p.poly(pts, (x, y) => hair[(x * 3 + y) % 9 < 2 ? 3 : d * (x - cx) > 22 ? 1 : 2]); }
  if (style !== 'bald') paint(p, s, cx, cy, skin, grain);
  if (style === 'curly') for (let i = 0; i < 15; i++) { const a = Math.PI * (1 + i / 14); const x = Math.round(cx + Math.cos(a) * 22); const y = Math.round(cy - 10 + Math.sin(a) * 21); p.rect(x - 2, y - 1, 5, 4, INK); p.rect(x - 1, y - 2, 3, 6, INK); p.rect(x - 1, y - 1, 3, 4, hair[i < 7 ? 2 : 1]); p.set(x, y - 1, hair[i < 7 ? 3 : 2]); }
  if (style === 'afro') { const ball = (x: number, y: number, r: number, c: Col): void => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1) p.set(x + i, y + j, c); }; const ring = Array.from({ length: 19 }, (_, i): P2 => { const a = Math.PI * (0.93 + i / 16.8); return [Math.round(cx + Math.cos(a) * 24), Math.round(cy - 12 + Math.sin(a) * 23)]; }); for (const [x, y] of ring) ball(x, y, 7, INK); for (const [x, y] of ring) ball(x, y, 6, hair[1]); for (let y = -38; y < -12; y++) for (let x = -24; x <= 24; x++) if ((x / 24) ** 2 + ((y + 12) / 24) ** 2 < 1) p.set(cx + x, cy + y, hair[((x + 90) * 5 + (y + 90) * 3) % 13 < 3 ? 3 : x > 10 ? 1 : 2]); }
  if (style === 'mohawk') { const shape = (o: number): P2[] => [[cx - 5 - o, cy - 30], [cx - 4 - o, cy - 40 - o], [cx + 4 + o, cy - 40 - o], [cx + 5 + o, cy - 30], [cx + 4, cy - 14], [cx - 4, cy - 14]]; p.poly(shape(1), INK); p.poly(shape(0), (x, y) => hair[x < cx - 1 ? 3 : (x + y) % 5 === 0 ? 1 : 2]); }
  if (style === 'slick') { const shape = (o: number): P2[] => [[cx - 17 - o, cy - 27], [cx - 6, cy - 34 - o], [cx + 14 + o, cy - 33 - o], [cx + 20 + o, cy - 24], [cx + 6, cy - 22], [cx - 14, cy - 17]]; p.poly(shape(1), INK); p.poly(shape(0), (x, y) => hair[(x - y * 2 + 300) % 9 < 2 ? 3 : y > cy - 22 ? 1 : 2]); }
  if (style === 'flat') {
    const shape = (o: number): P2[] => [[cx - 18 - o, cy - 33 - o], [cx + 18 + o, cy - 33 - o], [cx + 21 + o, cy - 29], [cx + 21 + o, cy - 13], [cx + 13, cy - 12], [cx - 13, cy - 12], [cx - 21 - o, cy - 13], [cx - 21 - o, cy - 29]];
    p.poly(shape(1), INK); p.poly(shape(0), (x, y) => (y < cy - 30 ? hair[3] : x > cx + 14 + (y & 1) ? hair[1] : y < cy - 27 && x < cx + 6 ? hair[3] : y > cy - 17 ? hair[1] : hair[2]));
  }
  const jaw = (x: number): number => { const a = Math.abs(x); return a > 17 ? 1 : a > 12 ? 12 + (17 - a) : a > 8 ? 15 : 14; };
  const lips = (x: number, y: number): boolean => Math.abs(x) < 7 && y > 16 && y < 21;
  if (l.beard) paint(p, s, cx, cy, skin, (x, y, k) => {
    const a = Math.abs(x);
    const on = l.beard === 'full' ? y > jaw(x) && !(a < 2 && y < 16) && !lips(x, y)
      : l.beard === 'moustache' ? a < 9 && y >= 14 && y <= 16 + (a > 6 ? 2 : 0)
      : l.beard === 'goatee' ? (a < 8 && y >= 14 && y <= 16) || (a >= 6 && a < 9 && y > 14 && y < 23) || (a < 9 && y >= 22)
      : l.beard === 'chinstrap' ? (a > 16 && y > -4 && y < 16) || (y > jaw(x) + 9 - (a > 12 ? 4 : 0))
      : y > jaw(x) - 2 && !lips(x, y) && (x + y + 120) % 2 === 0;
    return on && !lips(x, y) ? hair[l.beard === 'stubble' ? 1 : k] : null;
  });
  // Bruising spreads out from the eye.
  [-1, 1].forEach((d, i) => { const v = q[i]; if (!v) return; paint(p, s, cx, cy, skin, (x, y, k) => { const r = Math.hypot((x - d * 10) / (7 + v * 6), (y - 3) / (5 + v * 6)); const c = br[Math.min(3, k + (v < 0.5 ? 1 : 0))]; return r < 0.62 ? c : r < 0.95 ? blend(skin[k], c, 7) : null; }); });

  // Eyes.
  const blink = (t * 1000 % 3700) < 130 || (tired > 0.55 && (t * 1000 % 2300) < 420);
  [-1, 1].forEach((d, i) => {
    const x = cx + d * 10; const y = cy + 1; const open = blink ? 0 : Math.max(0, Math.round(5 - q[i] * 5.4 - tired * 1.6));
    const lid = q[i] > 0.3 ? br : skin;
    if (open < 1) { p.rect(x - 5, y + 1, 10, 1, INK); p.rect(x - 6 + (d > 0 ? 0 : 1), y, 2, 1, INK); p.rect(x - 4, y + 2, 8, 1, lid[1]); } else {
      p.rect(x - 5, y - 1, 11, open + 2, lid[1]); p.rect(x - 4, y, 9, open, hex('#efe9dc')); p.rect(x - 4, y, 9, 1, hex('#b9aea6'));
      p.rect(x - 1, y, 4, open, hex('#4a2c1c')); p.rect(x, y, 2, Math.min(open, 3), INK); if (open > 2) p.set(x + 1, y, hex('#ffffff'));
      p.rect(x - 5, y - 1, 11, 1, INK); p.set(x + (d > 0 ? 6 : -6), y, INK); if (open > 2) p.rect(x - 3, y + open, 8, 1, lid[1]);
      if (tired > 0.45) p.rect(x - 3, y + open + 2, 7, 1, lid[1]);
    }
    // Brow: pinched when he's hurting.
    const pinch = Math.round(tired * 2 + q[i]); const bc = hair[1]; const thick = l.brows === 'thick' ? 4 : 3;
    for (let k = 0; k < 12; k++) { const arch = l.brows === 'arched' ? -Math.round(Math.sin((k / 11) * Math.PI) * 2) : 0; p.rect(x - 6 + k, y - 6 - Math.round(q[i] * 2) + arch + Math.round(((d > 0 ? 12 - k : k) / 12) * (1 + pinch)) - 1, 1, k === 0 || k === 11 ? 1 : thick, bc); }
  });
  // Nose and mouth.
  if (l.nose === 'broad') { p.rect(cx - 7, cy + 12, 3, 2, skin[0]); p.rect(cx + 5, cy + 12, 3, 2, skin[0]); p.rect(cx - 4, cy + 13, 8, 1, skin[1]); p.rect(cx - 2, cy + 6, 4, 4, skin[3]); }
  else if (l.nose === 'small') { p.rect(cx - 3, cy + 11, 2, 1, skin[0]); p.rect(cx + 2, cy + 11, 2, 1, skin[0]); p.rect(cx - 1, cy + 6, 2, 3, skin[3]); }
  else { p.rect(cx - 5, cy + 12, 2, 2, skin[0]); p.rect(cx + 4, cy + 12, 2, 2, skin[0]); p.rect(cx - 2, cy + 13, 4, 1, skin[1]); p.rect(cx - 1, cy + 5, 2, 5, skin[3]); }
  if (l.nose === 'broken') { p.rect(cx - 2, cy + 2, 3, 3, skin[3]); p.rect(cx + 1, cy + 5, 2, 3, skin[1]); p.rect(cx - 3, cy + 1, 6, 1, skin[1]); }
  if (l.mark === 'scar') for (let i = 0; i < 9; i++) p.rect(cx + 8 + i, cy - 9 + i, 2, 1, i % 3 ? skin[3] : skin[1]);
  if (l.mark === 'freckles') for (const [x, y] of [[-15, 9], [-12, 11], [-9, 9], [-14, 13], [15, 9], [12, 11], [9, 9], [14, 13], [-4, 7], [5, 7]]) p.set(cx + x, cy + y, skin[0]);
  const gape = Math.round(tired * 6 * (0.75 + 0.25 * Math.sin(t * 6)));
  if (gape > 1) { p.rect(cx - 6, cy + 17, 13, gape + 2, INK); p.rect(cx - 5, cy + 18, 11, gape, ramp('mouth')[3]); if (gape > 2) p.rect(cx - 4, cy + 18, 9, 1, hex('#e6e0d2')); p.rect(cx - 5, cy + 19 + gape, 11, 2, skin[1]); p.rect(cx - 3, cy + 19 + gape, 7, 1, skin[3]); } else { p.rect(cx - 7, cy + 18, 15, 1, INK); p.rect(cx - 5, cy + 16, 11, 2, skin[1]); p.rect(cx - 4, cy + 19, 9, 2, skin[1]); p.rect(cx - 3, cy + 19, 6, 1, skin[2]); }
  // The cut, over the eye that's worse.
  if (b.cut > 0.08) {
    const d = b.swellL > b.swellR ? 1 : -1; const x = cx + d * 12; const run = Math.round(6 + b.cut * 34);
    p.rect(x - 4, cy - 8, 7, 1, blood[0]); p.rect(x - 3, cy - 7, 6, 1 + Math.round(b.cut), blood[2]);
    for (let k = 0; k < run; k++) { const px = x + d * Math.round(2 + Math.min(6, k * 0.32) + Math.sin(k * 0.5) * 0.7); p.set(px, cy - 6 + k, blood[k % 5 === 0 ? 3 : 2]); if (b.cut > 0.35 && k < run - 4) p.set(px - d, cy - 6 + k, blood[1]); if (b.cut > 0.6 && k > 3 && k < run - 9) p.set(px + d, cy - 6 + k, blood[2]); }
  }
  // Sweat running off him.
  const drops = Math.round(2 + tired * 7);
  for (let i = 0; i < drops; i++) { const a = (i * 47) % 40 - 20; const y = Math.floor(((t * (9 + (i % 3) * 4) + i * 17) % 52)) - 18; if (Math.abs(a) < 19 - Math.max(0, y - 10) * 0.35) { p.rect(cx + a, cy + y, 1, 2, hex('#e9f4f2')); p.set(cx + a, cy + y - 1, skin[3]); } }
}

/** The corner itself: pad, ropes running away on both sides, and the dark hall behind. */
const backs = new Map<string, Uint32Array>();
function backdrop(p: Px, time: number): void {
  // The crowd only has two ways of sitting, so each is painted once per window size.
  const beat = Math.floor(time * 1.3) % 2; const key = `${p.w},${p.h},${beat}`; let v = backs.get(key);
  if (!v) { paintBack(p, beat); if (backs.size > 7) backs.clear(); v = p.d.slice(); backs.set(key, v); }
  p.d.set(v);
}
function paintBack(p: Px, beat: number): void {
  const { w, h } = p; const c = look.place as Record<string, string>; const cx = Math.round(w / 2) + 4; const n = [c.night0, c.night1, c.night2, c.night3].map(hex);
  for (let y = 0; y < h; y++) { const v = Math.min(2.99, (y / h) * 3.2); const i = Math.floor(v); for (let x = 0; x < w; x++) p.d[y * w + x] = blend(n[i], n[i + 1], (v - i) * 16); }
  // Faces out in the dark, big and soft-edged.
  const T = look.crowd;
  for (let r = 0; r < 3; r++) for (let i = -1; i < w / 26 + 1; i++) { const k = (i * 7 + r * 5) & 7; const x = i * 27 + (r % 2) * 13 + (k & 3); const y = h - 128 + r * 26 + (k & 1 ? beat : 0); const t = T[Math.min(1, r)]; const coat = hex(t.coat[k % t.coat.length]); p.rect(x - 2, y + 17, 26, 70, hex(t.line)); p.rect(x - 1, y + 18, 24, 70, coat); const f = hex(t.face[k % t.face.length]); p.rect(x + 6, y, 10, 18, f); p.rect(x + 5, y + 3, 12, 11, f); p.rect(x + 6, y - 1, 10, 6, hex(t.hair[0])); p.rect(x + 5, y + 1, 2, 9, hex(t.hair[0])); p.rect(x + 8, y + 9, 2, 1, hex(t.line)); p.rect(x + 13, y + 9, 2, 1, hex(t.line)); p.rect(x + 9, y + 14, 5, 1, hex(t.line)); }
  // Smoky light falling from the top left.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.abs(x - 30 - y * 0.55); const k = d < 26 ? 5 - y * 0.018 : d < 44 ? 3 - y * 0.012 : 0; if (k >= 0.5) p.set(x, y, blend(p.get(x, y), hex(c.smoke), k)); }
  K.ropes.forEach((_, i) => {
    const q = ramp(i % 3 === 0 ? 'ropeRed' : 'rope'); const y0 = h - 148 + i * 29;
    for (let x = 0; x < w; x++) { const d = Math.abs(x - cx); const y = Math.round(y0 + d * (0.05 + i * 0.09)); const th = 4 + Math.round(d / 40); p.rect(x, y - 1, 1, th + 2, INK); p.rect(x, y, 1, th, q[2]); p.rect(x, y, 1, 1, q[3]); p.rect(x, y + th - 1, 1, 1, q[1]); }
  });
  const q = ramp('blue'); const y = h - 166; p.rect(cx - 25, y, 50, 180, INK); p.rect(cx - 24, y + 1, 48, 180, q[1]); p.rect(cx - 24, y + 1, 30, 180, q[2]); p.rect(cx - 22, y + 1, 7, 180, q[3]); p.rect(cx + 18, y + 1, 6, 180, q[0]); p.rect(cx - 24, y + 1, 48, 2, q[3]);
  p.rect(cx - 7, y - 10, 14, 10, INK); p.rect(cx - 6, y - 9, 12, 9, hex(c.steel2)); p.rect(cx + 2, y - 9, 4, 9, hex(c.steel1));
}
