// Draws one boxer as a pixel sprite. Bones come in as points; every shape, line and shade is placed on the pixel grid.
import look from '../../data/look.json' with { type: 'json' };
import art from '../../data/sprites.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import type { Body } from './animator.ts';
import { solve, type Build, type Joints } from './rig.ts';
import { hex, Px, rgb, sprite, turn, type Col, type P2 } from './px.ts';
import type { V } from './vec.ts';

export type Ramp = [Col, Col, Col, Col];
const cache = new Map<string, Ramp>();
export const ramp = (n: string): Ramp => { let r = cache.get(n); if (!r) { r = (look.ramps as unknown as Record<string, string[]>)[n].map(hex) as Ramp; cache.set(n, r); } return r; };
export const INK = hex(look.outline);
/** Black hair is darker than black cloth. */
export const hairRamp = (l: Look): string => (l.hairColor === 'black' ? 'jet' : l.hairColor);
const M = look.man;
const edges = new Map<Col, Col>();
const edge = (c: Col): Col => { let v = edges.get(c); if (!v) { v = rgb((c & 255) * 0.2 + 14, ((c >> 8) & 255) * 0.12 + 10, ((c >> 16) & 255) * 0.2 + 34); edges.set(c, v); } return v; };
const VA = Math.cos(M.view * Math.PI / 180); const VS = Math.sin(M.view * Math.PI / 180);
/** Where the second man stands relative to the first, in pixels, for a given distance in metres. The one nearer us is lower. */
export const apart = (gap: number): P2 => [gap * VA * M.scale, gap * VS * M.scale * M.ground];

/** A finished sprite. (ox, oy) is where the man's own ground point sits inside it. */
export interface Drawn { s: Px; ox: number; oy: number; glove: [P2, P2]; head: P2; feet: [P2, P2] }

const L3 = ((): V => { const [a, b, c] = M.light; const l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; })();
const tone = (v: number): number => (v > M.tones[0] ? 3 : v > M.tones[1] ? 2 : 1);

/** Collects one man, part by part, back to front. Each part draws its own dark line only where it lies over an earlier part. */
class Sheet {
  readonly px: Px; private mask: Uint8Array; private lo = 0; private hi = 0;
  constructor(w: number, h: number) { this.px = new Px(w, h); this.mask = new Uint8Array(w * h); }
  part(line: Col, draw: (put: (x: number, y: number, c: Col) => void) => void, open: [number, number, number][] = []): void {
    const { w, h, d } = this.px; const m = this.mask; m.fill(0);
    const hit: number[] = [];
    draw((x, y, c) => { if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || !c) return; const i = y * w + x; if (!m[i]) { m[i] = 1; hit.push(i); } d[i] = c; });
    for (const i of hit) for (const j of [i - 1, i + 1, i - w, i + w]) if (!m[j] && d[j]) {
      const x = j % w; const y = (j - x) / w;
      if (open.some((o) => (x - o[0]) ** 2 + (y - o[1]) ** 2 < o[2] * o[2])) continue;
      d[j] = line; m[j] = 2;
    }
  }
  /** The edge round the whole man, each stretch in a dark cousin of the colour beside it. */
  ink(): void {
    const { w, h, d } = this.px; const out: [number, Col][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) continue; const c = (x < w - 1 && d[i + 1]) || (y < h - 1 && d[i + w]) || (x > 0 && d[i - 1]) || (y > 0 && d[i - w]); if (c) out.push([i, edge(c)]); }
    for (const [i, c] of out) d[i] = c;
  }
}

type Prof = [number, number, number][];   // t along, half width on the left, half width on the right
const at = (p: Prof, t: number, k: 1 | 2): number => {
  if (t <= p[0][0]) return p[0][k];
  for (let i = 1; i < p.length; i++) if (t <= p[i][0]) { const a = p[i - 1]; const b = p[i]; const u = (t - a[0]) / (b[0] - a[0]); const s = u * u * (3 - 2 * u); return a[k] + (b[k] - a[k]) * s; }
  return p[p.length - 1][k];
};

function limb(put: (x: number, y: number, c: Col) => void, a: P2, b: P2, prof: Prof, r: Ramp, dark = 0, round = true, over?: (t: number, s: number, tn: number) => Col | 0): void {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; const ux = dx / l; const uy = dy / l; const nx = uy; const ny = -ux;
  let wm = 0; for (const p of prof) wm = Math.max(wm, p[1], p[2]);
  const x0 = Math.floor(Math.min(a[0], b[0]) - wm - 1); const x1 = Math.ceil(Math.max(a[0], b[0]) + wm + 1);
  const y0 = Math.floor(Math.min(a[1], b[1]) - wm - 1); const y1 = Math.ceil(Math.max(a[1], b[1]) + wm + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5 - a[0]; const py = y + 0.5 - a[1];
    const al = px * ux + py * uy; const ac = px * nx + py * ny; const t = al / l;
    let k = 1;
    if (t < 0 || t > 1) { if (!round) continue; const e = t < 0 ? -al : al - l; const w = at(prof, t < 0 ? 0 : 1, ac > 0 ? 1 : 2); if (e > w) continue; k = Math.sqrt(1 - (e / w) ** 2); }
    const w = at(prof, t, ac > 0 ? 1 : 2) * k; if (Math.abs(ac) > w) continue;
    const s = ac / w; const z = Math.sqrt(Math.max(0, 1 - s * s));
    const v = s * nx * L3[0] - s * ny * L3[1] + z * L3[2];
    let q = tone(v) - dark; if (q < 1) q = 1;
    const o = over?.(t, s, q); put(x, y, o || r[q]);
  }
}

function ball(put: (x: number, y: number, c: Col) => void, cx: number, cy: number, ra: number, rb: number, ang: number, r: Ramp, dark = 0): void {
  const c = Math.cos(ang); const n = Math.sin(ang); const m = Math.ceil(Math.max(ra, rb)) + 1;
  for (let y = Math.floor(cy - m); y <= cy + m; y++) for (let x = Math.floor(cx - m); x <= cx + m; x++) {
    const px = x + 0.5 - cx; const py = y + 0.5 - cy; const u = (px * c + py * n) / ra; const w = (-px * n + py * c) / rb; const d = u * u + w * w;
    if (d > 1) continue;
    const z = Math.sqrt(1 - d); const nx = u * c - w * n; const ny = u * n + w * c;
    let q = tone(nx * L3[0] - ny * L3[1] + z * L3[2]) - dark; if (q < 1) q = 1;
    put(x, y, r[q]);
  }
}

type Overlay = { at?: number[]; front: string[]; back: string[] };
/** Room round the head for hair that stands up or hangs down. */
const PAD: [number, number] = [2, 3];
const heads = new Map<string, { s: Px; cx: number; cy: number }>();
function head(l: Look, view: 'front' | 'back', ang: number, flip: boolean, b: Body, mouth: boolean, eyes: boolean): { s: Px; cx: number; cy: number } {
  const step = Math.round(ang / M.headStep); const sw = [b.swellL, b.swellR, b.cut].map((v) => Math.round(Math.min(1, v) * 3));
  const key = [l.skin, l.hair, l.hairColor, l.beard, l.brows, l.nose, l.mark, l.guard, view, step, flip, sw, mouth, eyes].join();
  const old = heads.get(key); if (old) return old;
  const sk = ramp(l.skin); const H = art.head; const gear = l.hair === 'headgear';
  const [px, py] = PAD;
  const s = new Px(H.size[0] + px * 2, H.size[1] + py);
  const eye = eyes ? INK : sk[1];
  s.blit(sprite(H[view], { 0: sk[0], 1: sk[1], 2: sk[2], 3: sk[3], e: eye, w: eyes ? hex('#f3ead8') : sk[2], m: mouth ? hex('#3a0f18') : sk[0] }), px, py);
  const dot = (x: number, y: number, c: Col): void => { s.set(x + px, y + py, c); };
  if (mouth && view === 'front') s.rect(10 + px, 16 + py, 5, 1, hex('#3a0f18')).rect(10 + px, 15 + py, 4, 1, hex('#f3ead8'));
  const hr = ramp(gear ? l.guard ?? 'red' : hairRamp(l)); const hk = { 0: hr[0], 1: hr[1], 2: hr[2], 3: hr[3] };
  if (view === 'front') {
    // The small things that tell one face from another.
    const bc = ramp(hairRamp(l))[0];
    if (l.brows === 'thick') for (let x = 0; x < 18; x++) if (H.front[7][x] === '0') dot(x, 6, bc);
    if (l.brows === 'arched') { dot(9, 6, bc); dot(10, 6, bc); dot(15, 6, bc); }
    if (l.nose === 'broad') { dot(17, 11, sk[1]); dot(16, 11, sk[2]); }
    if (l.nose === 'broken') { dot(17, 9, sk[2]); dot(17, 10, sk[1]); }
    if (l.nose === 'small') { dot(17, 10, 0); dot(17, 8, 0); }
    if (l.mark === 'scar') { dot(14, 6, sk[3]); dot(13, 7, sk[3]); dot(12, 8, sk[3]); }
    if (l.mark === 'freckles') for (const [x, y] of [[10, 11], [12, 12], [9, 13], [15, 12]]) dot(x, y, sk[0]);
  }
  const beard = l.beard ? (art.beard as unknown as Record<string, Overlay>)[l.beard] : undefined;
  if (beard) s.blit(sprite(beard[view], hk), px, py);
  const hair = l.hair === 'bald' ? undefined : (art.hair as unknown as Record<string, Overlay>)[l.hair];
  if (hair) s.blit(sprite(hair[view], hk), px + (hair.at?.[0] ?? 0), py + (hair.at?.[1] ?? 0));
  const br = ramp('bruise'); const bl = ramp('blood');
  const paint = (list: number[][], n: number, c: Col): void => { list.slice(0, Math.ceil(list.length * n / 3)).forEach(([x, y]) => dot(x, y, c)); };
  const near = flip ? sw[0] : sw[1]; const far = flip ? sw[1] : sw[0];
  if (view === 'front') { paint(art.marks.swellFront, near, br[near > 2 ? 1 : 2]); paint(art.marks.swellFar, far, br[2]); if (near > 2) s.rect(8 + px, 9 + py, 3, 1, br[0]); paint(art.marks.cutFront, sw[2], bl[2]); }
  else { paint(art.marks.swellBack, near, br[2]); paint(art.marks.cutBack, sw[2], bl[2]); }
  let f = s; if (flip) { f = new Px(s.w, s.h); f.blit(s, 0, 0, true); }
  const cx = flip ? s.w - H.neck[0] - px : H.neck[0] + px; const cy = H.neck[1] + py;
  const out = step === 0 ? { s: f, cx, cy } : turn(f, step * M.headStep, cx, cy);
  heads.set(key, out); return out;
}

/** side: 0 for the man on the right (we see his back), 1 for the man on the left (we see his chest). */
export function drawMan(b: Body, l: Look, bd: Build, side: 0 | 1, jt?: Joints): Drawn {
  const J = jt ?? solve(b.pose, b.at, b.feet, bd, b.aim);
  const S = M.scale; const dir = side ? 1 : -1;
  const ax: P2 = [Math.cos(b.at.face) * dir, Math.sin(b.at.face) * dir]; const pe: P2 = [-ax[1], ax[0]];
  const ca = VA; const sa = VS;
  const R: P2 = [ax[0] * ca - pe[0] * sa, ax[1] * ca - pe[1] * sa]; const C: P2 = [pe[0] * ca + ax[0] * sa, pe[1] * ca + ax[1] * sa];
  const W = M.sheet[0]; const Hh = M.sheet[1]; const ox = W >> 1; const oy = Hh - M.floor;
  const near = (v: V): number => (v[0] - b.at.x) * C[0] + (v[2] - b.at.z) * C[1];
  const P = (v: V): P2 => [ox + ((v[0] - b.at.x) * R[0] + (v[2] - b.at.z) * R[1]) * S, oy - v[1] * S + near(v) * S * M.ground];
  const dv = (v: V): V => [v[0] * R[0] + v[2] * R[1], v[1], v[0] * C[0] + v[2] * C[1]];   // direction in screen terms: right, up, towards us
  const sheet = new Sheet(W, Hh);
  const skin = ramp(l.skin); const tr = ramp(l.trunks); const tm = ramp(l.trim); const gl = ramp(l.gloves); const pale = l.boots === 'white'; const boot = ramp(l.boots || 'black'); const lace = ramp(pale ? 'grey' : 'white');
  const mus = bd.muscle; const wide = bd.w;
  const farLeg = near(J.hip[0]) < near(J.hip[1]) ? 0 : 1;

  // ---- legs
  const leg = (i: number, dark: number): void => {
    const h = P(J.hip[i]); const k = P(J.knee[i]); const a = P(J.ankle[i]);
    const back = dir > 0 ? 1 : 2;         // which side of the shin the calf hangs on
    const calf: Prof = [[0, 4.6, 4.6], [0.28, back === 1 ? 6.2 : 4.2, back === 2 ? 6.2 : 4.2], [0.62, 4, 4], [1, 3.4, 3.4]];
    const th: Prof = [[0, 8, 8], [0.55, 7.2, 7.2], [0.88, 5.2, 5.2], [1, 5, 5]];
    const m = (p: Prof): Prof => p.map(([t, x, y]) => [t, x * (0.75 + 0.25 * mus), y * (0.75 + 0.25 * mus)]);
    sheet.part(skin[0], (put) => { limb(put, h, k, m(th), skin, dark); });
    sheet.part(skin[0], (put) => { limb(put, k, a, m(calf), skin, dark, true, (t, s) => (t > -0.12 && t < 0.02 && Math.abs(s) < 0.5 ? skin[Math.max(1, 3 - dark)] : 0)); }, [[k[0], k[1], 5]]);
    // Boot: a tall shaft, then the foot.
    const top: P2 = [k[0] + (a[0] - k[0]) * 0.52, k[1] + (a[1] - k[1]) * 0.52];
    const td = dv(J.toeDir[i]); const toe = P(J.toe[i]); const sole = P(b.feet[i].at);
    const lift = b.feet[i].heel * S;
    sheet.part(boot[0], (put) => {
      limb(put, top, a, [[0, 5.2, 5.2], [0.12, 5, 5], [0.7, 4.4, 4.4], [1, 4.6, 4.6]], boot, dark, false, (t, s) => (t < 0.14 ? lace[Math.max(1, 2 - dark)] : Math.abs(s - td[0] * 0.55) < 0.16 && Math.round(t * 9) % 2 ? lace[1] : 0));
      const f = Math.abs(td[0]); const len = 6 + 9 * f; const sx = td[0] < 0 ? -1 : 1; const gy = Math.round(sole[1] + 2);
      const hx = a[0] - sx * (3.5 + 1.2 * f); const tx = hx + sx * len + sx * 2;
      const hy = gy - lift;
      // Side of the shoe, tipped on to its toe when the heel is up.
      const pts: P2[] = [[hx, hy - 1], [hx + sx * 0.6, a[1] - 1], [a[0] + sx * 4.4, a[1] - 1], [tx - sx * 4, gy - 5], [tx - sx * 0.6, gy - 3.4], [tx, gy - 1], [tx, gy], [hx + sx * 1, hy]];
      const lo = Math.floor(Math.min(...pts.map((p) => p[1]))); const hi = Math.ceil(Math.max(...pts.map((p) => p[1]))); const xl = Math.floor(Math.min(hx, tx) - 1); const xr = Math.ceil(Math.max(hx, tx) + 1);
      const inside = (x: number, y: number): boolean => { let c = false; for (let n = 0, m2 = pts.length - 1; n < pts.length; m2 = n++) { const [xi, yi] = pts[n]; const [xj, yj] = pts[m2]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
      for (let y = lo; y <= hi; y++) for (let x = xl; x <= xr; x++) if (inside(x + 0.5, y + 0.5)) {
        const bottom = !inside(x + 0.5, y + 1.5); const topp = !inside(x + 0.5, y - 0.5);
        put(x, y, bottom ? lace[pale ? 1 : 2] : topp && !dark ? boot[3] : boot[Math.max(1, 2 - dark)]);
      }
    }, [[a[0], a[1], 5]]);
    void toe;
  };
  leg(farLeg, 1); leg(1 - farLeg, 0);

  // ---- trunks
  const waist3: V = [J.pelvis[0] + J.pelvisUp[0] * 0.07, J.pelvis[1] + J.pelvisUp[1] * 0.07, J.pelvis[2] + J.pelvisUp[2] * 0.07];
  const wp = P(waist3); const pv = P(J.pelvis); const pr = dv(J.pelvisRight); const pf = dv(J.pelvisFwd);
  const hw = Math.hypot(M.waist[0] * pr[0], M.waist[1] * pf[0]) * S * wide * bd.belly;
  const crotch: P2 = [pv[0] - pf[0] * 1.5, pv[1] + 8];
  const shorts = (i: number, dark: number): void => {
    const h = P(J.hip[i]); const k = P(J.knee[i]);
    const e: P2 = [h[0] + (k[0] - h[0]) * M.shorts, h[1] + (k[1] - h[1]) * M.shorts];
    const out = dv(J.pelvisRight)[0] * (i ? 1 : -1);        // the outside of this leg, on screen
    const flare = 1 + 0.05 * Math.min(1, Math.abs(k[0] - h[0]) / 12);
    sheet.part(tr[0], (put) => {
      limb(put, [h[0], h[1] - 4], e, [[0, 8.6, 8.6], [0.5, 9.4 * flare, 9.4 * flare], [1, 10.4 * flare, 10.4 * flare]], tr, dark, false, (t, s, q) => {
        const nx = (e[1] - h[1]) > 0 ? 1 : -1; const side2 = -s * nx * out;      // 1 on the outer seam
        const cut = l.cut ?? 'stripe';
        if (cut === 'band' && t > 0.74) return tm[Math.max(1, q)];
        if (cut === 'split' && side2 > 0.05) return tm[Math.max(1, q)];
        if (cut === 'stripe' && (t > 0.9 || (side2 > 0.34 && side2 < 0.8))) return tm[Math.max(1, q)];
        // Satin folds running down from the hip.
        const fold = Math.sin(s * 7 + t * 3.1 + i * 2);
        return fold > 0.86 && t > 0.25 ? tr[Math.max(1, q - 1)] : fold < -0.93 && q < 3 && !dark ? tr[3] : 0;
      });
    }, i === farLeg ? [] : [[h[0], h[1] - 5, 7]]);
  };
  shorts(farLeg, 1);
  sheet.part(tr[0], (put) => {
    const p: P2[] = [[wp[0] - hw, wp[1]], [wp[0] + hw, wp[1]], [pv[0] + hw + 1.5, pv[1] + 5], [crotch[0] + 3, crotch[1]], [crotch[0] - 3, crotch[1]], [pv[0] - hw - 1.5, pv[1] + 5]];
    limb(put, wp, [pv[0], pv[1] + 6], [[0, hw, hw], [1, hw + 1.4, hw + 1.4]], tr, 0, false); void p;
  }, [[pv[0], pv[1] + 6, hw + 2]]);
  shorts(1 - farLeg, 0);

  // ---- arms, split so a glove can pass in front while the shoulder stays behind
  const nk = near(J.neck);
  const upper = (i: number, dark: number): void => {
    const s = P(J.shoulder[i]); const e = P(J.elbow[i]);
    const m = 0.62 + 0.38 * mus; const bulge = J.elbow[i][1] < J.shoulder[i][1] ? 1 : 0.9;
    sheet.part(skin[0], (put) => { limb(put, s, e, [[0, 6.6 * m, 6.6 * m], [0.2, 6.9 * m, 6.9 * m], [0.42, 5.2 * m, 5.2 * m], [0.62, 5.9 * m * bulge, 5.4 * m], [1, 4.1, 4.1]], skin, dark, true, (t, sd, q) => (Math.abs(t - 0.4) < 0.045 && Math.abs(sd) < 0.72 && q > 1 ? skin[q - 1] : 0)); }, [[s[0] - dir * 1, s[1] + 1, 7.5 * m]]);
  };
  const fore = (i: number, dark: number): void => {
    const e = P(J.elbow[i]); const w = P(J.wrist[i]); const g = P(J.glove[i]);
    let gx = g[0] - w[0]; let gy = g[1] - w[1]; const gd = Math.hypot(gx, gy);
    // A glove pointing at us or away has no direction on screen; keep it upright.
    if (gd < 2) { gx = 0; gy = -1; } else { gx /= gd; gy /= gd; }
    const m = 0.7 + 0.3 * mus;
    sheet.part(skin[0], (put) => { limb(put, e, w, [[0, 4.3 * m, 4.3 * m], [0.28, 5 * m, 5 * m], [1, 3.2, 3.2]], skin, dark); }, [[e[0], e[1], 4.6]]);
    const G = M.glove; const c: P2 = [w[0] + gx * G.out, w[1] + gy * G.out]; const an = Math.atan2(gy, gx);
    const cuffC = ramp(l.gloves === 'white' || l.gloves === 'grey' ? 'red' : 'white');
    sheet.part(cuffC[0], (put) => { limb(put, [w[0] - gx * 3, w[1] - gy * 3], [w[0] + gx * 2.5, w[1] + gy * 2.5], [[0, 4.2, 4.2], [1, 5, 5]], cuffC, dark, false); });
    sheet.part(gl[0], (put) => {
      ball(put, c[0], c[1], G.long, G.wide, an, gl, dark);
      // Thumb, on the inside of the fist.
      const up = gy < -0.5 ? dir : 0; const tx = c[0] + (up ? up * G.wide * 0.55 : gx * 1.5); const ty = c[1] + (up ? 1.5 : -G.wide * 0.55);
      ball(put, tx, ty, 4.2, 2.9, up ? -Math.PI / 2 : an, gl, dark);
    });
    if (!dark) { const hx = Math.round(c[0] + L3[0] * G.wide * 0.62); const hy = Math.round(c[1] - L3[1] * G.wide * 0.62); sheet.px.rect(hx - 1, hy, 2, 2, hex('#fff7ea')); sheet.px.set(hx + 1, hy, hex('#fff7ea')); }
    tips[i] = c;
  };
  const tips: [P2, P2] = [[0, 0], [0, 0]];
  const farArm = near(J.shoulder[0]) < near(J.shoulder[1]) ? 0 : 1; const nearArm = 1 - farArm;
  const front = (i: number): boolean => near(J.glove[i]) > nk + 0.03;
  const lying = J.chestUp[1] < 0.35;

  const fd = 1;
  upper(farArm, fd);
  if (!front(farArm)) fore(farArm, fd);
  if (!front(nearArm) && near(J.elbow[nearArm]) < nk) { upper(nearArm, 0); fore(nearArm, 0); }

  // ---- torso: a rounded barrel; the muscles are lines laid on its surface
  const n0 = P(J.neck);
  {
    const dx = n0[0] - wp[0]; const dy = n0[1] - wp[1]; const len = Math.hypot(dx, dy) || 1; const ux = dx / len; const uy = dy / len; const nx = uy; const ny = -ux;   // across, on screen
    const T = M.torso as number[][];
    const get = (t: number, k: number): number => { for (let i = 1; i < T.length; i++) if (t <= T[i][0]) { const u = (t - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][k] + (T[i][k] - T[i - 1][k]) * u * u * (3 - 2 * u); } return T[T.length - 1][k]; };
    const frame = (t: number): { r: V; f: V } => { const k = Math.min(1, Math.max(0, (t - 0.1) / 0.6)); const mx = (a: V, c: V): V => dv([a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]); return { r: mx(J.pelvisRight, J.chestRight), f: mx(J.pelvisFwd, J.chestFwd) }; };
    // Curve of the spine: the middle bows towards where he's folding.
    const bow = ((): number => { const c = dv(J.chestUp); const p = dv(J.pelvisUp); return Math.max(-6, Math.min(6, (p[0] - c[0]) * 6)); })();
    const spot = (phi: number, t: number): { p: P2; z: number } => {
      const { r, f } = frame(t); const a = phi * Math.PI / 180; const wd = get(t, 1) * wide * (t < 0.5 ? bd.belly : 0.85 + 0.15 * mus); const dp = get(t, 2) * (t < 0.5 ? bd.belly : 1);
      const o: V = [f[0] * Math.cos(a) * dp + r[0] * Math.sin(a) * wd, f[1] * Math.cos(a) * dp + r[1] * Math.sin(a) * wd, f[2] * Math.cos(a) * dp + r[2] * Math.sin(a) * wd];
      const acr = (o[0] * nx - o[1] * ny) * S; const b2 = bow * Math.sin(Math.PI * t);
      return { p: [wp[0] + dx * t + nx * (acr + b2), wp[1] + dy * t + ny * (acr + b2)], z: o[2] };
    };
    // An amateur boxes in a vest: straps over the shoulders, scooped at the neck, cut deeper at the back.
    const vest = l.vest ? ramp(l.vest) : null; const piping = ramp(l.vestTrim ?? l.trim);
    const worn = (t: number, ap: number): number => { if (!vest || t > 0.94) return 0; const neck = ap < 90 ? 0.68 : 0.76; if (t <= neck) return t > neck - 0.035 && (ap < 26 || ap > 154) ? 2 : 1; const lo = ap < 90 ? 24 : 116; const hi = ap < 90 ? 62 : 154; return ap >= lo && ap <= hi ? (ap < lo + 7 || ap > hi - 7 ? 2 : 1) : 0; };
    sheet.part(skin[0], (put) => {
      const m = 20;
      for (let y = Math.floor(Math.min(wp[1], n0[1]) - m); y <= Math.max(wp[1], n0[1]) + m; y++) for (let x = Math.floor(Math.min(wp[0], n0[0]) - m); x <= Math.max(wp[0], n0[0]) + m; x++) {
        const px = x + 0.5 - wp[0]; const py = y + 0.5 - wp[1]; const t = (px * ux + py * uy) / len; if (t < -0.06 || t > 1.02) continue;
        const { r, f } = frame(t); const wd = get(Math.max(0, t), 1) * wide * (t < 0.5 ? bd.belly : 0.85 + 0.15 * mus) * S; const dp = get(Math.max(0, t), 2) * (t < 0.5 ? bd.belly : 1) * S;
        const A = (f[0] * nx - f[1] * ny) * dp; const B = (r[0] * nx - r[1] * ny) * wd; const R2 = Math.hypot(A, B) || 1;
        const s = (px * nx + py * ny - bow * Math.sin(Math.PI * Math.max(0, t))) / R2; if (Math.abs(s) > 1) continue;
        const f0 = Math.atan2(B, A); const q = Math.acos(s); const z1 = f[2] * Math.cos(f0 + q) + r[2] * Math.sin(f0 + q); const z2 = f[2] * Math.cos(f0 - q) + r[2] * Math.sin(f0 - q);
        let phi = (z1 > z2 ? f0 + q : f0 - q) * 180 / Math.PI; phi = ((phi + 540) % 360) - 180;
        const z = Math.sqrt(1 - s * s); const ap = Math.abs(phi);
        let v = s * nx * L3[0] - s * ny * L3[1] + z * L3[2];
        const cloth = worn(t, ap);
        if (cloth) { v += Math.sin(s * 6 + t * 9) > 0.9 ? -0.22 : 0; put(x, y, (cloth === 2 ? piping : vest!)[tone(v)]); continue; }
        if (ap < 80) { const low = 0.60 + 0.05 * ((ap - 36) / 40) ** 2; if (t > low && t < 0.86) v += 0.16; else if (t > low - 0.09 && t <= low) v -= 0.30; else if (t > 0.08 && t < low && ap < 34) v += 0.10; }
        else if (ap > 100) { if (t > 0.58 && t < 0.86 && ap < 168) v += 0.13; if (ap > 172) v -= 0.25; if (t < 0.5 && ap < 150) v -= 0.06; }
        put(x, y, skin[tone(v)]);
      }
    });
    const lay = (pts: [number, number][], c: Col): void => {
      let last: P2 | null = null;
      for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k <= 6; k++) {
        const u = k / 6; const phi = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u; const t = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u; const q = spot(phi, t);
        if (q.z < 0.03 || worn(t, Math.abs(((phi + 540) % 360) - 180))) { last = null; continue; }
        if (last) sheet.px.line(last[0], last[1], q.p[0], q.p[1], c); last = q.p;
      }
    };
    for (const m of M.muscles as { c: number; both: boolean; p: [number, number][] }[]) { lay(m.p, skin[m.c]); if (m.both) lay(m.p.map(([a, t]) => [-a, t]), skin[m.c]); }
    // Waistband: square to the hips, whatever the back is doing.
    const pu = dv(J.pelvisUp); const pl = Math.hypot(pu[0], pu[1]) || 1; const bx = pu[0] / pl; const by = -pu[1] / pl;
    sheet.part(tm[0], (put) => { limb(put, [wp[0] + bx * M.band, wp[1] + by * M.band], [wp[0] - bx * 2, wp[1] - by * 2], [[0, hw + 0.4, hw + 0.4], [1, hw + 0.9, hw + 0.9]], tm, 0, false, (t, s) => (Math.abs(t - 0.5) < 0.2 && Math.abs(s) < 0.62 && Math.round((s + 1) * 9) % 2 ? tr[1] : 0)); });
  }

  // ---- neck and head
  {
    const hp = P(J.head); const hu = dv(J.headUp); const hf = dv(J.headFwd); const flip = hf[0] < 0;
    const view = hf[2] > 0 ? 'front' : 'back';
    let ang = Math.atan2(hu[0], hu[1]);
    // Chin down or up turns the profile in the plane of the screen.
    if (!lying) { const nod = Math.asin(Math.max(-1, Math.min(1, -hf[1]))); ang = ang * 0.7 + (flip ? -1 : 1) * (nod - M.chin) * 0.9; }
    const base: P2 = [n0[0], n0[1]]; const nb: P2 = [hp[0] - Math.sin(ang) * 6 - (flip ? -1 : 1) * 1.5, hp[1] + Math.cos(ang) * 6];
    sheet.part(skin[0], (put) => { limb(put, [base[0], base[1] + 3], nb, [[0, 7, 7], [0.5, 5, 5], [1, 4.6, 4.6]], skin, 1, false); }, [[base[0], base[1] + 2, 8]]);
    const closed = b.mouth > 0.9 && (lying || b.tired > 0.92);
    const H = head(l, view, ang, flip, b, b.mouth > 0.45, !closed);
    const hx = Math.round(hp[0] - H.cx - Math.sin(ang) * M.headDrop - (flip ? -2.5 : 2.5)); const hy = Math.round(hp[1] - H.cy + Math.cos(ang) * M.headDrop);
    sheet.part(skin[0], (put) => { for (let y = 0; y < H.s.h; y++) for (let x = 0; x < H.s.w; x++) { const c = H.s.d[y * H.s.w + x]; if (c) put(x + hx, y + hy, c); } });
  }

  if (front(farArm)) fore(farArm, 0);
  if (front(nearArm) || near(J.elbow[nearArm]) >= nk) { upper(nearArm, 0); fore(nearArm, 0); }
  sheet.ink();
  return { s: sheet.px, ox, oy, glove: tips, head: P(J.head), feet: [P(b.feet[0].at), P(b.feet[1].at)] };
}

/** Just the head, facing right, for the menus: always the same size, whatever's on it. */
export function headArt(l: Look): Px { const b = { swellL: 0, swellR: 0, cut: 0, tired: 0, mouth: 0, breathe: 0 } as unknown as Body; const h = head(l, 'front', 0, false, b, false, true).s; const o = new Px(20, 22); return o.blit(h, 1 - PAD[0], 2 - PAD[1]); }
