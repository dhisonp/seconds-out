// Builds one fighter as a single low-poly mesh of lofted tubes, rebuilt from joints every frame.
import * as THREE from 'three';
import type { Look } from '../sim/build.ts';
import type { Body } from './animator.ts';
import { solve, type Build, type Joints } from './rig.ts';
import { add, cross, mad, mix, mul, norm, perp, sub, type V } from './vec.ts';
import { rampRow, toonMaterial } from './toon.ts';

interface Ring { c: V; u: V; v: V; a: number; b: number }
type RampFn = string | ((ring: number, seg: number, ang: number) => string);

export class FighterMesh {
  readonly mesh: THREE.Mesh;
  private pos: number[] = [];
  private ramp: number[] = [];
  private idx: number[] = [];
  private first = true;
  private geo = new THREE.BufferGeometry();
  readonly look: Look;
  readonly build: Build;

  constructor(look: Look, build: Build) {
    this.look = look; this.build = build;
    this.mesh = new THREE.Mesh(this.geo, toonMaterial(true));
    this.mesh.frustumCulled = false;
  }

  private tube(rings: Ring[], segs: number, ramp: RampFn): void {
    const base = this.pos.length / 3;
    rings.forEach((r, i) => {
      for (let s = 0; s < segs; s++) {
        const t = (s / segs) * Math.PI * 2;
        const x = Math.cos(t) * r.a; const y = Math.sin(t) * r.b;
        this.pos.push(r.c[0] + r.u[0] * x + r.v[0] * y, r.c[1] + r.u[1] * x + r.v[1] * y, r.c[2] + r.u[2] * x + r.v[2] * y);
        if (this.first) this.ramp.push(rampRow(typeof ramp === 'string' ? ramp : ramp(i, s, t)));
      }
    });
    const caps = [rings[0], rings[rings.length - 1]];
    const capAt = this.pos.length / 3;
    caps.forEach((r, i) => {
      this.pos.push(...r.c);
      if (this.first) this.ramp.push(rampRow(typeof ramp === 'string' ? ramp : ramp(i ? rings.length - 1 : 0, 0, 0)));
    });
    if (!this.first) return;
    for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < segs; s++) {
      const a = base + i * segs + s; const b = base + i * segs + ((s + 1) % segs); const c = a + segs; const d = b + segs;
      this.idx.push(c, d, a, d, b, a);   // both halves take their colour from corner a
    }
    const last = base + (rings.length - 1) * segs;
    for (let s = 0; s < segs; s++) {
      this.idx.push(capAt, base + s, base + ((s + 1) % segs));
      this.idx.push(capAt + 1, last + ((s + 1) % segs), last + s);
    }
  }

  /** Tube along a bent limb. `stops`: [segment 0/1, position along it, radius, radius]. */
  private limb(a: V, m: V, b: V, hint: V, stops: [number, number, number, number][], segs: number, ramp: RampFn): void {
    const d0 = norm(sub(m, a)); const d1 = norm(sub(b, m));
    this.tube(stops.map(([s, t, ra, rb]): Ring => {
      const c = s === 0 ? mix(a, m, t) : mix(m, b, t);
      const k = s === 0 ? Math.max(0, (t - 0.75) * 2) : Math.min(1, 0.5 + t * 2);
      const d = norm(mix(d0, d1, k));
      const u = perp(hint, d);
      return { c, u, v: cross(d, u), a: ra, b: rb };
    }), segs, ramp);
  }

  private box(c: V, f: V, u: V, r: V, sf: number, su: number, sr: number, ramp: string): void {
    this.tube([
      { c: mad(c, f, -sf), u: r, v: u, a: sr, b: su }, { c, u: r, v: u, a: sr * 1.05, b: su * 1.05 }, { c: mad(c, f, sf), u: r, v: u, a: sr * 0.7, b: su * 0.7 },
    ], 4, ramp);
  }

  update(body: Body): Joints {
    const L = this.look; const B = this.build;
    const j = solve(body.pose, body.at, body.feet, B, body.aim);
    this.pos.length = 0;
    const m = B.muscle; const w = B.w; const h = B.h;

    // ---- trunk
    const ring = (k: number, fwd: number, a: number, b: number): Ring => {
      const c = k < 0.4 ? mix(j.pelvis, mix(j.pelvis, j.neck, 0.4), k / 0.4) : mix(j.pelvis, j.neck, k);
      const u = norm(mix(j.pelvisUp, j.chestUp, Math.min(1, k * 1.3)));
      const f = perp(mix(j.pelvisFwd, j.chestFwd, Math.min(1, Math.max(0, k * 1.5 - 0.25))), u);
      return { c: mad(c, f, fwd), u: cross(f, u), v: mul(f, -1), a: a * w, b };
    };
    const belly = B.belly;
    const br = 1 + body.breathe * 0.035;
    this.tube([
      ring(-0.16, 0, 0.085, 0.085), ring(-0.08, 0, 0.158, 0.125), ring(0.06, 0, 0.160, 0.122), ring(0.17, 0.004, 0.148 * belly, 0.112 * belly),
      ring(0.20, 0.004, 0.142 * belly, 0.108 * belly), ring(0.36, 0.008, 0.140, 0.104 * belly), ring(0.54, 0.016, 0.158 * br, 0.118 * br), ring(0.70, 0.02, 0.180 * br, 0.128 * br),
      ring(0.83, 0.012, 0.176 * br, 0.112 * br), ring(0.94, 0, 0.128, 0.082), ring(1.0, 0.004, 0.066, 0.064), ring(1.13, 0.022, 0.056 * m, 0.056),
    ], 12, (i, s) => (i <= 2 ? (s === 0 || s === 6 ? L.trim : L.trunks) : i <= 4 ? L.trim : (i === 5 && (s === 9)) ? L.skin : L.skin));

    // ---- legs, trunks, boots
    for (let n = 0; n < 2; n++) {
      const side = n ? 1 : -1;
      const hip = j.hip[n]; const kn = j.knee[n]; const an = j.ankle[n]; const dir = j.toeDir[n];
      const boot = L.socks ? 'white' : 'black';
      const lm = 0.55 + 0.45 * m;
      this.limb(hip, kn, an, dir, [
        [0, 0.0, 0.092 * lm, 0.092 * lm], [0, 0.35, 0.090 * lm, 0.090 * lm], [0, 0.72, 0.068 * lm, 0.068 * lm], [0, 0.93, 0.056, 0.056],
        [1, 0.05, 0.057, 0.054], [1, 0.28, 0.054 * lm, 0.063 * lm], [1, 0.50, 0.050 * lm, 0.056 * lm], [1, 0.54, 0.056, 0.060], [1, 0.8, 0.045, 0.048], [1, 1.0, 0.048, 0.052],
      ], 9, (i) => (i <= 6 ? L.skin : boot));
      // Loose trunk leg, flared at the hem, stripe down the outside.
      const outN = side > 0 ? 6 : 6;
      const d0 = norm(sub(kn, hip));
      const outV = perp(mul(j.pelvisRight, side), d0);
      const fw = cross(d0, outV);
      this.tube([[-0.10, 0.098], [0.12, 0.116], [0.42, 0.126], [0.66, 0.134], [0.67, 0.10]].map(([t, r]): Ring => ({ c: mix(hip, kn, t), u: outV, v: fw, a: r * w, b: r * 1.02 })), 10,
        (i, s) => (s === 0 || (s === 9 && i > 0) ? L.trim : i >= 3 ? L.trim : L.trunks));
      void outN;
      // Boot foot
      const heel = mad(an, dir, -0.045); const at = body.feet[n].at; const lift = body.feet[n].heel;
      const right = cross(dir, [0, 1, 0]);
      const y0 = at[1];
      this.tube([
        { c: [heel[0], y0 + 0.045 + lift, heel[2]], u: right, v: [0, 1, 0], a: 0.036, b: 0.040 },
        { c: [an[0], y0 + 0.048 + lift * 0.9, an[2]], u: right, v: [0, 1, 0], a: 0.045, b: 0.046 },
        { c: [at[0] + dir[0] * 0.06, y0 + 0.036 + lift * 0.25, at[2] + dir[2] * 0.06], u: right, v: [0, 1, 0], a: 0.049, b: 0.034 },
        { c: [at[0] + dir[0] * 0.135, y0 + 0.026, at[2] + dir[2] * 0.135], u: right, v: [0, 1, 0], a: 0.040, b: 0.024 },
      ], 8, (_i, s) => (s >= 5 && s <= 7 ? 'sole' : boot));
    }

    // ---- arms and gloves
    for (let n = 0; n < 2; n++) {
      const sh = j.shoulder[n]; const el = j.elbow[n]; const wr = j.wrist[n]; const gl = j.glove[n];
      const out = mul(j.chestRight, n ? 1 : -1);
      const inner = mad(sh, out, -0.055);
      this.limb(inner, el, wr, out, [
        [0, -0.02, 0.050 * m, 0.056 * m], [0, 0.10, 0.074 * m, 0.076 * m], [0, 0.26, 0.072 * m, 0.072 * m], [0, 0.55, 0.054 * m, 0.060 * m], [0, 0.88, 0.043, 0.044],
        [1, 0.05, 0.045, 0.046], [1, 0.28, 0.050 * m, 0.050 * m], [1, 0.70, 0.038, 0.038], [1, 1.0, 0.034, 0.034],
      ], 8, L.skin);
      const d = norm(sub(gl, el));
      const u = perp(add(mul(j.chestUp, 0.8), mul(out, 0.3)), d);
      const v = cross(d, u);
      const G = 1.13;
      this.tube([[-0.13, 0.046, 0.046], [-0.10, 0.053, 0.053], [-0.065, 0.052, 0.052], [-0.03, 0.074, 0.070], [0.02, 0.090, 0.080], [0.065, 0.086, 0.076], [0.095, 0.058, 0.052]].map(([t, a, b]): Ring =>
        ({ c: mad(gl, d, t * G), u, v, a: a * G, b: b * G })), 9, (i) => (i <= 1 ? (L.gloves === 'white' ? 'grey' : 'white') : L.gloves));
      const tb = add(gl, add(mul(u, 0.052), mul(out, -0.045)));
      this.tube([[-0.05, 0.022], [0.0, 0.034], [0.05, 0.026]].map(([t, r]): Ring => ({ c: mad(tb, d, t), u, v, a: r, b: r })), 6, L.gloves);
    }
    this.head(j, body, h);

    if (this.first) {
      this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
      this.geo.setAttribute('ramp', new THREE.BufferAttribute(new Float32Array(this.ramp), 1));
      this.geo.setIndex(this.idx);
      this.first = false;
    } else {
      (this.geo.attributes.position.array as Float32Array).set(this.pos);
      this.geo.attributes.position.needsUpdate = true;
    }
    this.geo.computeVertexNormals();
    return j;
  }

  private head(j: Joints, body: Body, h: number): void {
    const L = this.look;
    const S = 1.14 * (0.5 + h * 0.5);
    const { headUp: U, headFwd: F, headRight: R } = j;
    const at = (f: number, u: number, r: number): V => add(j.head, add(mul(F, f * S), add(mul(U, u * S), mul(R, r * S))));
    const curly = L.hair === 'curly'; const flat = L.hair === 'flat'; const gear = L.hair === 'headgear'; const bald = L.hair === 'bald';
    const hx = curly ? 0.018 : flat ? 0.006 : gear ? 0.02 : 0.004;
    const rows: [number, number, number, number][] = [
      [-0.140, 0.030, 0.036, 0.046], [-0.122, 0.052, 0.062, 0.030], [-0.080, 0.072, 0.086, 0.012], [-0.020, 0.083, 0.097, 0.0],
      [0.030, 0.085 + (gear ? 0.012 : 0), 0.101 + (gear ? 0.01 : 0), 0.0], [0.058, 0.086 + hx, 0.102 + hx, -0.002], [0.102, 0.078 + hx, 0.094 + hx, -0.006], [flat ? 0.150 : 0.138, (flat ? 0.066 : 0.050) + hx, (flat ? 0.082 : 0.066) + hx, -0.010], [flat ? 0.156 : 0.154 + hx, 0.018, 0.024, -0.012],
    ];
    const hair = gear ? 'brown' : L.hairColor === 'brown' ? 'brown' : L.hairColor === 'ginger' ? 'ginger' : L.hairColor === 'grey' ? 'grey' : 'black';
    // Segment 3 of 12 points forward, 9 backward.
    this.tube(rows.map(([y, a, b, o]): Ring => ({ c: at(o, y, 0), u: R, v: F, a: a * S, b: b * S })), 12, (i, s) => {
      const front = s >= 1 && s <= 5; const back = s >= 7 && s <= 11;
      if (gear) return i >= 5 || (i >= 2 && !front) || (i === 2 && (s === 1 || s === 5)) ? 'brown' : L.skin;
      if (!bald && (i >= 6 || (i === 5 && !front) || (i >= 4 && back) || (i === 3 && back && s > 7 && s < 11))) return hair;
      if (L.beard && ((i <= 1 && s <= 7) || (i === 2 && (s <= 1 || s === 5 || s === 6)))) return bald ? 'grey' : hair;
      return L.skin;
    });
    // Nose, brow, ears
    this.tube([{ c: at(0.090, 0.028, 0), u: R, v: U, a: 0.010, b: 0.012 }, { c: at(0.112, -0.016, 0), u: R, v: U, a: 0.017, b: 0.014 }, { c: at(0.096, -0.034, 0), u: R, v: U, a: 0.013, b: 0.008 }], 5, L.skin);
    for (const s of [-1, 1]) {
      const sw = s < 0 ? body.swellL : body.swellR;
      if (true) this.box(at(-0.008, -0.012, s * 0.088), F, U, R, 0.016, 0.026, 0.010, gear ? 'brown' : L.skin);
      // The eye closes as the swelling comes up.
      const open = Math.max(0.12, 1 - sw * 1.15);
      this.box(at(0.090, 0.012 - sw * 0.004, s * 0.036), F, U, R, 0.010, 0.0125 * open, 0.017, 'eye');
      this.box(at(0.090, 0.036, s * 0.037), F, U, R, 0.009, 0.006, 0.023, bald ? 'grey' : hair);
      const r = 0.004 + sw * 0.034;
      this.tube([{ c: at(0.072, -0.012, s * 0.050), u: R, v: U, a: r * 0.7, b: r * 0.7 }, { c: at(0.082, -0.012, s * 0.050), u: R, v: U, a: r * 1.1, b: r }, { c: at(0.086 + r * 0.7, -0.010, s * 0.050), u: R, v: U, a: r * 0.6, b: r * 0.5 }], 6, 'bruise');
    }
    const mo = Math.min(1, body.mouth);
    this.box(at(0.089 - mo * 0.004, -0.075 - mo * 0.006, 0), F, U, R, 0.010, 0.005 + mo * 0.016, 0.022, 'mouth');
    const c = Math.min(1, body.cut);
    this.box(at(0.090, 0.045, 0.040), F, U, R, 0.004 + c * 0.012, 0.002 + c * 0.012, 0.002 + c * 0.020, 'blood');
    this.box(at(0.080, 0.0 - c * 0.02, 0.066), F, U, R, 0.004 + c * 0.012, 0.002 + c * 0.055, 0.001 + c * 0.007, 'blood');
  }
}
