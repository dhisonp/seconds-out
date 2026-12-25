// One shared skeleton. Pose parameters in, joint positions out. No graphics library.
import look from '../../data/look.json' with { type: 'json' };
import { add, cross, dot, len, mad, mix, mul, norm, perp, rad, sub, type V } from './vec.ts';

export interface Build { h: number; w: number; arm: number; leg: number; muscle: number; belly: number }
export const BUILDS = look.builds as Record<string, Build>;
const D = look.skeleton;

export interface Foot { at: V; turn: number; heel: number }   // world: sole centre, toe direction (radians), heel lift
export interface Placement { x: number; z: number; face: number }  // world position and facing (radians; 0 = +x, turns towards +z)

export interface Joints {
  pelvis: V; pelvisUp: V; pelvisFwd: V; pelvisRight: V;
  neck: V; chestUp: V; chestFwd: V; chestRight: V;
  head: V; headUp: V; headFwd: V; headRight: V;
  shoulder: [V, V]; elbow: [V, V]; wrist: [V, V]; glove: [V, V]; poleArm: [V, V];
  hip: [V, V]; knee: [V, V]; ankle: [V, V]; toe: [V, V]; toeDir: [V, V];
}

function twoBone(a: V, b: V, l1: number, l2: number, pole: V): { mid: V; end: V } {
  let d = sub(b, a);
  let dist = len(d);
  const max = (l1 + l2) * 0.998;
  if (dist > max) { d = mul(d, max / dist); dist = max; }
  const min = Math.abs(l1 - l2) + 0.02;
  if (dist < min) { d = mul(norm(d), min); dist = min; }
  const n = norm(d);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = perp(pole, n);
  return { mid: add(a, add(mul(n, x), mul(p, y))), end: add(a, d) };
}

export type PoseVec = Record<string, number>;

export function solve(p: PoseVec, at: Placement, feet: [Foot, Foot], b: Build, aim: [V | null, V | null]): Joints {
  const cf = Math.cos(at.face);
  const sf = Math.sin(at.face);
  const X: V = [cf, 0, sf];
  const Z: V = [-sf, 0, cf];
  const Y: V = [0, 1, 0];
  const base: V = [at.x, 0, at.z];
  const loc = (x: number, y: number, z: number): V => add(base, add(mul(X, x), add(mul(Y, y), mul(Z, z))));
  const up = (lean: number, side: number): V => {
    const l = rad(lean); const s = rad(side);
    return norm(add(mul(X, Math.sin(l) * Math.cos(s)), add(mul(Y, Math.cos(l) * Math.cos(s)), mul(Z, Math.sin(s)))));
  };
  const facing = (turn: number, u: V): { f: V; r: V } => {
    const t = rad(turn);
    // Turn about the body's own up axis so a bent-over fighter still faces the right way.
    const x0 = perp(X, u);
    const z0 = cross(x0, u);
    const f = norm(add(mul(x0, Math.cos(t)), mul(z0, Math.sin(t))));
    return { f, r: cross(f, u) };
  };
  const hipH = D.hip * b.leg * b.h;
  const pelvis = loc(p.px, hipH + p.py, p.pz);
  const pUp = up(p.pl, p.cs * 0.35);
  const pF = facing(p.pt, pUp);
  const cUp = up(p.cl, p.cs);
  const cF = facing(p.ct, cUp);
  const mid = up((p.pl + p.cl) / 2, p.cs * 0.7);
  const neck = add(pelvis, add(mul(mid, D.spineLow * b.h), mul(cUp, D.spineHigh * b.h)));
  const X1 = perp(X, cUp);
  const Z1 = cross(X1, cUp);

  const hUp0 = norm(add(cUp, mul(Y, 0.8)));
  const head0 = add(neck, add(mul(hUp0, D.head * b.h), add(mul(X1, p.hx + 0.035), mul(Z1, p.hz))));
  const ht = rad(p.ht); const hl = rad(p.hl); const hr = rad(p.hr);
  let hF: V = norm(add(mul(X, Math.cos(ht)), mul(Z, Math.sin(ht))));
  const hR0 = cross(hF, Y);
  hF = norm(add(mul(hF, Math.cos(hl)), mul(Y, -Math.sin(hl))));
  // Lying down or bent over, the head follows the trunk.
  const tilt = Math.max(0, 1 - cUp[1] * 1.15);
  if (tilt > 0) hF = norm(mix(hF, p.cl < 0 ? mul(Y, 1) : norm(add(mul(X, 0.5), mul(Y, -0.8))), Math.min(1, tilt)));
  let hU = cross(hR0, hF);
  if (hU[1] < 0 && p.cl < 0) hU = mul(hU, -1);
  hU = norm(add(mul(hU, Math.cos(hr)), mul(hR0, Math.sin(hr))));
  if (tilt > 0.5) hU = perp(cUp, hF);
  const hR = cross(hF, hU);

  const sw = D.shoulder * b.w;
  const shoulder: [V, V] = [
    add(neck, add(mul(cUp, -D.shoulderDrop + p.lu), add(mul(cF.r, -sw), mul(cF.f, 0.01)))),
    add(neck, add(mul(cUp, -D.shoulderDrop + p.ru), add(mul(cF.r, sw), mul(cF.f, 0.01)))),
  ];
  const l1 = D.upperArm * b.arm * b.h;
  const l2 = (D.foreArm * b.arm) * b.h + D.gloveOut;
  const elbow = [] as unknown as [V, V];
  const wrist = [] as unknown as [V, V];
  const glove = [] as unknown as [V, V];
  const poleArm = [] as unknown as [V, V];
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 'l' : 'r';
    let t: V = add(neck, add(mul(X1, p[s + 'x']), add(mul(cUp, p[s + 'y']), mul(Z1, p[s + 'z']))));
    const a = i === 0 ? p.aL : p.aR;
    const tgt = aim[i];
    if (tgt && a > 0.001) t = mix(t, tgt, Math.min(1, a));
    const e = rad(p[s + 'e']);
    const out = mul(cF.r, i === 0 ? -1 : 1);
    const pole = norm(add(mul(cUp, -Math.cos(e)), add(mul(out, Math.sin(e) + 0.12), mul(X1, -0.18))));
    const r = twoBone(shoulder[i], t, l1, l2, pole);
    elbow[i] = r.mid; glove[i] = r.end; poleArm[i] = pole;
    wrist[i] = mad(r.end, norm(sub(r.end, r.mid)), -D.gloveOut);
  }

  const hw = D.hipWidth * b.w;
  const hip: [V, V] = [mad(mad(pelvis, pF.r, -hw), pUp, -0.03), mad(mad(pelvis, pF.r, hw), pUp, -0.03)];
  const knee = [] as unknown as [V, V];
  const ankle = [] as unknown as [V, V];
  const toe = [] as unknown as [V, V];
  const toeDir = [] as unknown as [V, V];
  for (let i = 0; i < 2; i++) {
    const f = feet[i];
    const dir: V = [Math.cos(f.turn), 0, Math.sin(f.turn)];
    const ank: V = add(mad(f.at, dir, -0.055 + f.heel * 0.35), [0, D.ankle + f.heel, 0]);
    const pole = norm(add(mul(dir, 1), add(mul(pF.f, 0.35), mul(pF.r, i === 0 ? -0.12 : 0.12))));
    const r = twoBone(hip[i], ank, D.thigh * b.leg * b.h, D.shin * b.leg * b.h, pole);
    knee[i] = r.mid; ankle[i] = r.end;
    toe[i] = mad(f.at, dir, 0.11); toe[i][1] += 0.03;
    toeDir[i] = dir;
  }
  void dot;
  return {
    pelvis, pelvisUp: pUp, pelvisFwd: pF.f, pelvisRight: pF.r, neck, chestUp: cUp, chestFwd: cF.f, chestRight: cF.r,
    head: head0, headUp: hU, headFwd: hF, headRight: hR, shoulder, elbow, wrist, glove, poleArm, hip, knee, ankle, toe, toeDir,
  };
}
