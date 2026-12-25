// Turns engine state into poses, one tick at a time. Pure: no graphics, no clock.
// Runs in tick time so tape, replays and live fights animate identically.
import poses from '../../data/poses.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { PUNCH } from '../sim/config.ts';
import type { Arm, Fight, Fighter } from '../sim/types.ts';
import { solve, type Build, type Foot, type Joints, type Placement, type PoseVec } from './rig.ts';
import { clamp01, rad, smooth, type V } from './vec.ts';

type Over = Record<string, number>;
const G = poses.guard as Over;
const KEYS = Object.keys(G);
const FAST = new Set(poses.fast);
const A = poses.act as Record<string, Over>;
const FL = poses.flaw as Record<string, Over>;
const P = poses.punch as Record<string, { wind: Over; hit: Over }>;

interface FootState { x: number; z: number; turn: number; heel: number; lift: number; sw: number; fx: number; fz: number; ft: number }
export interface Body {
  pose: PoseVec; at: Placement; feet: [Foot, Foot]; aim: [V | null, V | null];
  swellL: number; swellR: number; cut: number; tired: number; mouth: number; breathe: number;
}
export interface Cam { th: number; x: number; z: number; w: number; swing: number }
export interface Frame { f: [Body, Body]; cam: Cam }
interface Anim { pose: PoseVec; at: Placement; feet: [FootState, FootState]; aim: [V | null, V | null]; phase: number; breath: number; joints: Joints | null }

export type Special = 'sit' | 'stand' | 'win' | null;

const env = (t: number, dur: number, i: number, o: number): number => smooth(Math.min(t / i, (dur - t) / o));
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export class Animator {
  a: [Anim, Anim];
  cam: Cam | null = null;
  builds: [Build, Build];
  special: [Special, Special] = [null, null];
  camera: { height: number; swing: number; follow: number; maxLag: number; minWidth: number; perGap: number } = look.camera;

  constructor(builds: [Build, Build]) {
    this.builds = builds;
    const mk = (): Anim => ({
      pose: { ...G }, at: { x: 0, z: 0, face: 0 }, aim: [null, null], phase: 0, breath: 0, joints: null,
      feet: [0, 1].map(() => ({ x: 0, z: 0, turn: 0, heel: 0, lift: 0, sw: -1, fx: 0, fz: 0, ft: 0 })) as [FootState, FootState],
    });
    this.a = [mk(), mk()];
    this.a[1].phase = 0.4; this.a[1].breath = 0.3;
  }

  /** Put feet and pose straight onto the current state, with no blending. */
  snap(s: Fight): void {
    this.cam = null;
    for (let n = 0; n < 40; n++) this.tick(s, n === 0);
  }

  tick(s: Fight, hard = false): void {
    for (let i = 0; i < 2; i++) this.body(s, i, hard);
    const o = s.f[1]; const m = s.f[0];
    const th = Math.atan2(m.z - o.z, m.x - o.x);
    const g = Math.hypot(m.x - o.x, m.z - o.z) / 1000;
    const C = this.camera;
    const w = C.minWidth + C.perGap * Math.max(0, g - 0.95);
    let cx = (m.x + o.x) / 2000; let cz = (m.z + o.z) / 2000; let wide = w; let hold = false;
    // A man on the floor is the picture. Keep the angle and frame all of him, and the other man only while he's near.
    const low = s.f.findIndex((f) => f.act === 'down' || f.act === 'out' || (f.act === 'up' && s.phase === 'count'));
    if (low >= 0 && !this.special.includes('sit')) {
      const D = look.downCamera; const f = s.f[low as 0 | 1]; const far = this.a[low as 0 | 1].at.face + Math.PI;
      const hx = f.x / 1000 + Math.cos(far) * D.body; const hz = f.z / 1000 + Math.sin(far) * D.body;
      const near = s.f[(1 - low) as 0 | 1];
      const k = 0.5 + 0.5 * clamp01((g - D.near) / (D.far - D.near));
      const ax = f.x / 1000 + (near.x - f.x) / 1000 * Math.min(1, D.near / Math.max(g, 0.1)); const az = f.z / 1000 + (near.z - f.z) / 1000 * Math.min(1, D.near / Math.max(g, 0.1));
      const bx = lerp(ax, f.x / 1000, (k - 0.5) * 2); const bz = lerp(az, f.z / 1000, (k - 0.5) * 2);
      cx = (hx + bx) / 2; cz = (hz + bz) / 2;
      wide = Math.hypot(hx - bx, hz - bz) + D.pad; hold = this.cam !== null;
    }
    if (!this.cam) this.cam = { th, x: cx, z: cz, w: wide, swing: C.swing };
    else {
      const c = this.cam;
      let d = wrap(th - c.th) * (1 - C.follow);
      const lim = rad(C.maxLag);
      if (Math.abs(d) > lim) d = Math.sign(d) * (lim + (Math.abs(d) - lim) * 0.9);
      if (!hold) c.th = wrap(th - d);
      c.x = lerp(c.x, cx, 0.09); c.z = lerp(c.z, cz, 0.09); c.w = lerp(c.w, wide, 0.05); c.swing = C.swing;
    }
  }

  private body(s: Fight, i: number, hard: boolean): void {
    const f = s.f[i as 0 | 1]; const o = s.f[(1 - i) as 0 | 1];
    const an = this.a[i as 0 | 1]; const op = this.a[(1 - i) as 0 | 1];
    const special = this.special[i as 0 | 1];
    const tired = clamp01((1000 - f.stam) / 1000 * 1.15 - 0.1);
    const face = Math.atan2(o.z - f.z, o.x - f.x);
    an.at = { x: f.x / 1000, z: f.z / 1000, face };

    const p: PoseVec = { ...G };
    const ap = (over: Over, w: number): void => { if (w <= 0) return; for (const k in over) p[k] += (over[k] - p[k]) * w; };
    ap(A.tired, tired * 0.95);
    if (special) ap(A[special], 1);
    else this.act(f, p, ap, tired);
    // Walking to the neutral corner, hands down.
    if (!special && s.phase === 'count' && f.act === 'guard' && (o.act === 'down' || o.act === 'up')) ap(A.stand, smooth(f.t / 20) * 0.75);

    // How he takes the coaching shows only here.
    if (i === 0 && s.coach.moodT > 0 && s.phase === 'fight' && (f.act === 'guard' || f.act === 'set')) {
      const mt = s.coach.moodT;
      if (s.coach.mood === 'nod') { const q = Math.max(0, Math.sin((36 - mt) / 36 * Math.PI * 2 * 1.5)); p.hl += q * 42; p.cl += q * 9; p.ly -= q * 0.07; p.ry -= q * 0.07; }
      if (s.coach.mood === 'glance') p.ht -= 84 * env(50 - mt, 50, 9, 9);
      if (s.coach.mood === 'ignore') p.ht += Math.sin((44 - mt) / 5.2) * 88 * env(44 - mt, 44, 5, 8);
    }
    if (i === 0 && s.coach.primed) { p.py -= 0.03; p.cl += 4; p.px += 0.02; }

    // Bounce, weight shift and breathing. Nobody stands still.
    const B = poses.bounce;
    const live = f.act === 'guard' || f.act === 'slip' ? 1 : f.act === 'set' || f.act === 'punch' ? 0.45 : f.act === 'down' || f.act === 'out' ? 0 : 0.2;
    const k = special === 'sit' ? 0 : special ? 0.15 : live;
    an.phase += 1 / (B.ticks * (1 + tired * 0.5));
    an.breath += 1 / lerp(B.breatheTicks, B.tiredBreatheTicks, tired);
    const ph = an.phase * Math.PI * 2;
    const br = Math.sin(an.breath * Math.PI * 2);
    p.py += Math.abs(Math.sin(ph / 2)) * lerp(B.amp, B.tiredAmp, tired) * 2 * k - 0.01 * k;
    p.px += Math.sin(ph / 2) * B.rock * k;
    p.lx += Math.sin(ph / 2 + 0.8) * 0.018 * k; p.ly += Math.sin(ph) * 0.010 * k;
    p.rx += Math.sin(ph / 2 + 2.2) * 0.008 * k; p.ry += Math.sin(ph + 1) * 0.007 * k;
    const ba = lerp(B.breathe, B.tiredBreathe, tired) * (special === 'sit' ? 1.5 : 1);
    p.lu += br * ba; p.ru += br * ba; p.cl += br * ba * 95;

    for (const key of KEYS) {
      const sm = hard ? 1 : FAST.has(key) ? poses.smooth.fast : poses.smooth.body;
      an.pose[key] += (p[key] - an.pose[key]) * (f.act === 'down' || f.act === 'up' ? Math.min(sm, 0.16) : sm);
    }

    // Where each fist is aimed.
    for (let n = 0; n < 2; n++) {
      const arm = f.arms[n as 0 | 1];
      if (arm && op.joints) an.aim[n as 0 | 1] = this.target(arm, o, op, an.at);
      else if (an.pose[n ? 'aR' : 'aL'] < 0.02) an.aim[n as 0 | 1] = null;
    }
    this.feet(an, hard);
    an.joints = solve(an.pose, an.at, this.footOut(an), this.builds[i as 0 | 1], an.aim);
  }

  private act(f: Fighter, p: PoseVec, ap: (o: Over, w: number) => void, tired: number): void {
    const t = f.t;
    if (f.guardUp > 0) ap(A.high, 0.9);
    const flawW = f.flaw ? env(f.flawT, f.flawDur, 7, 12) : 0;
    switch (f.act) {
      case 'set': {
        const go = clamp01((t - (f.dur - 15)) / 8);
        ap(A.set, smooth(t / 10)); ap(A.setGo, smooth(go));
        // A small pump of the lead hand while he finds his range: the tell before he goes.
        const pump = Math.max(0, Math.sin((t - 6) / 7)) * (t < f.dur - 12 ? 1 : 0);
        p.lx += 0.05 * pump; p.ly -= 0.045 * pump;
        break;
      }
      case 'slip': ap(f.dir < 0 ? A.slipL : A.slipR, env(t, f.dur, 7, 11)); break;
      case 'bend': ap(A.bend, env(t, f.dur, 8, 13)); break;
      case 'cover': ap(A.cover, env(t, f.dur, 6, 9)); break;
      case 'wide': ap(A.wide, env(t, f.dur, 7, 12)); break;
      case 'breathe': {
        ap(A.breathe, env(t, f.dur, 8, 13));
        const h = Math.sin(t / 5.5) * 0.045 * env(t, f.dur, 8, 13);
        p.lu += h; p.ru += h; p.cl += h * 120;
        break;
      }
      case 'hit': {
        const e = env(t, f.dur, 3, f.dur - 4) * Math.min(1.1, 0.35 + f.hitForce / 26);
        if (f.hitBody) ap(A.hitBody, e);
        else if (f.hitDir === 0) ap(A.hitHead, e);
        else { ap(A.hitSide, e); p.ht += f.hitDir * 62 * e; p.hr += f.hitDir * 22 * e; p.cs += f.hitDir * 13 * e; p.hz += f.hitDir * 0.05 * e; }
        break;
      }
      case 'stun': {
        ap(A.stun, env(t, f.dur, 5, 12));
        p.cs += Math.sin(t / 7) * 13; p.pz += Math.sin(t / 7) * 0.05; p.ht += Math.sin(t / 9) * 22;
        break;
      }
      case 'down': case 'out':
        ap(A.downFall, smooth(t / 12)); ap(A.down, smooth((t - 9) / 20)); break;
      case 'up':
        ap(A.down, 1 - smooth(t / 16)); ap(A.kneel, smooth(t / 14) * (1 - smooth((t - 26) / 18))); break;
      default: break;
    }
    if (f.hurt > 40 && f.act === 'guard') { p.cs += Math.sin(f.hurt / 9) * 7; p.py -= 0.05; p.ly -= 0.09; p.ry -= 0.08; }
    if (f.flaw === 'straightBack') ap(A.back, flawW);
    if (f.flaw === 'circleLeft') ap(A.circle, flawW);

    const order = f.arms[0] && f.arms[1] && f.arms[0].t < f.arms[1].t ? [1, 0] : [0, 1];
    for (const n of order) {
      const arm = f.arms[n as 0 | 1];
      if (arm) this.punch(arm, n, p, ap);
    }
    const hush = f.act === 'hit' || f.act === 'stun' ? 0.5 : 1;
    if (f.flaw === 'dropRight' && !(f.arms[1] && f.arms[1].t < f.arms[1].dur * 0.7)) ap(FL.dropRight, flawW * hush);
    if (f.flaw === 'lowJab') ap(FL.lowJab, env(f.flawT - 11, f.flawDur - 11, 6, 12) * hush);
    void tired;
  }

  private punch(arm: Arm, n: number, p: PoseVec, ap: (o: Over, w: number) => void): void {
    const D = P[arm.p];
    const t = arm.t - arm.wind;
    const hit = arm.hit - arm.wind;
    if (arm.wind > 0) ap(FL.pullRight, smooth(arm.t / 9) * (1 - smooth((arm.t - arm.wind + 3) / (hit * 0.7))));
    const w = t < 0 ? 0 : smooth(t / (hit * 0.42)) * (1 - smooth((t - hit * 0.42) / (hit * 0.45)));
    const back = (t - hit - 2) / Math.max(1, arm.dur - arm.hit - 6);
    const h = t < hit * 0.4 ? 0 : t <= hit + 2 ? smooth((t - hit * 0.38) / (hit * 0.52)) : 1 - smooth(back);
    ap(D.wind, w);
    ap(D.hit, h);
    // The hand leaves for the target a touch after the hips.
    p[n ? 'aR' : 'aL'] = h;
    if (arm.body) {
      const e = Math.max(w, h);
      const B = poses.bodyShot;
      p.py += (B.py - p.py) * e; p.cl += (B.cl - p.cl) * e; p.hl += (B.hl - p.hl) * e;
      const k = n ? 're' : 'le'; if (arm.p === 3 || arm.p === 4) p[k] += (B.le - p[k]) * h;
    }
  }

  private target(arm: Arm, o: Fighter, op: Anim, at: Placement): V {
    const j = op.joints!;
    const evading = arm.res === 3 || (arm.t <= arm.hit && (o.act === 'slip' || o.act === 'bend') && !arm.ans);
    const M = poses.aim as Record<string, number[]>;
    const hook = arm.p === 3 || arm.p === 4;
    let c: V;
    if (arm.body) c = [j.pelvis[0] * 0.45 + j.neck[0] * 0.55, j.pelvis[1] * 0.45 + j.neck[1] * 0.55, j.pelvis[2] * 0.45 + j.neck[2] * 0.55];
    else if (evading) {
      const f = Math.atan2(at.z - op.at.z, at.x - op.at.x);
      c = [op.at.x + Math.cos(f) * 0.13, 1.56 * 0.97, op.at.z + Math.sin(f) * 0.13];
    } else c = j.head;
    const off = arm.body ? (hook ? (arm.p === 3 ? M.bodyHookLead : M.bodyHookRear) : M.body)
      : hook ? (arm.p === 3 ? M.hookLead : M.hookRear) : arm.p > 4 ? M.upper : M.straight;
    const cf = Math.cos(at.face); const sf = Math.sin(at.face);
    return [c[0] + cf * off[0] - sf * off[2], c[1] + off[1], c[2] + sf * off[0] + cf * off[2]];
  }

  private feet(an: Anim, hard: boolean): void {
    const F = poses.feet;
    const { x, z, face } = an.at;
    const c = Math.cos(face); const sn = Math.sin(face);
    const want = [0, 1].map((n) => {
      const s = n ? 'fr' : 'fl';
      const ox = an.pose[s + 'x']; const oz = an.pose[s + 'z'];
      return { x: x + c * ox - sn * oz, z: z + sn * ox + c * oz, turn: face + rad(an.pose[s + 't']), heel: an.pose[s + 'h'], ox: c * ox - sn * oz, oz: sn * ox + c * oz };
    });
    const err = an.feet.map((f, n) => Math.hypot(want[n].x - f.x, want[n].z - f.z) + Math.abs(wrap(want[n].turn - f.turn)) * 0.09);
    if (hard) {
      an.feet.forEach((f, n) => { f.x = want[n].x; f.z = want[n].z; f.turn = want[n].turn; f.heel = want[n].heel; f.sw = -1; f.lift = 0; });
      return;
    }
    const busy = an.feet.some((f) => f.sw >= 0 && f.sw < F.swing * F.lead);
    if (!busy) {
      const mx = want[0].x - an.feet[0].x + want[1].x - an.feet[1].x;
      const mz = want[0].z - an.feet[0].z + want[1].z - an.feet[1].z;
      // The foot on the side he's moving towards goes first: step, then slide.
      const first = want[0].ox * mx + want[0].oz * mz >= want[1].ox * mx + want[1].oz * mz ? 0 : 1;
      for (const n of [first, 1 - first]) {
        const f = an.feet[n];
        if (f.sw < 0 && err[n] > F.slack) { f.sw = 0; f.fx = f.x; f.fz = f.z; f.ft = f.turn; break; }
      }
    }
    an.feet.forEach((f, n) => {
      const w = want[n];
      f.heel += (w.heel - f.heel) * 0.35;
      if (f.sw < 0) { f.lift = 0; f.turn += wrap(w.turn - f.turn) * 0.10; return; }
      f.sw++;
      const k = smooth(f.sw / F.swing);
      f.x = lerp(f.fx, w.x, k); f.z = lerp(f.fz, w.z, k); f.turn = f.ft + wrap(w.turn - f.ft) * k;
      f.lift = Math.sin(Math.PI * Math.min(1, f.sw / F.swing)) * F.lift;
      if (f.sw >= F.swing) { f.sw = -1; f.lift = 0; }
    });
  }

  private footOut(an: Anim): [Foot, Foot] {
    return an.feet.map((f): Foot => ({ at: [f.x, f.lift, f.z], turn: f.turn, heel: f.heel })) as [Foot, Foot];
  }

  frame(s: Fight): Frame {
    const body = (i: 0 | 1): Body => {
      const an = this.a[i]; const f = s.f[i];
      const tired = clamp01((1000 - f.stam) / 1000 * 1.15 - 0.1);
      const down = f.act === 'down' || f.act === 'out';
      return {
        pose: { ...an.pose }, at: { ...an.at }, feet: this.footOut(an), aim: [an.aim[0], an.aim[1]],
        swellL: f.swellL / 100, swellR: f.swellR / 100, cut: f.cut / 100, tired,
        mouth: clamp01((tired - 0.35) * 2.2) + (f.act === 'breathe' || f.act === 'stun' || down ? 1 : 0),
        breathe: Math.sin(an.breath * Math.PI * 2) * lerp(0.15, 1, tired),
      };
    };
    return { f: [body(0), body(1)], cam: { ...this.cam! } };
  }
}

export function mixFrames(a: Frame, b: Frame, k: number): Frame {
  const ang = (x: number, y: number): number => x + wrap(y - x) * k;
  const body = (x: Body, y: Body): Body => {
    const pose: PoseVec = {};
    for (const key of KEYS) pose[key] = lerp(x.pose[key], y.pose[key], k);
    return {
      ...y, pose,
      at: { x: lerp(x.at.x, y.at.x, k), z: lerp(x.at.z, y.at.z, k), face: ang(x.at.face, y.at.face) },
      feet: x.feet.map((f, n) => ({ at: [0, 1, 2].map((q) => lerp(f.at[q], y.feet[n].at[q], k)) as V, turn: ang(f.turn, y.feet[n].turn), heel: lerp(f.heel, y.feet[n].heel, k) })) as [Foot, Foot],
      aim: x.aim.map((v, n) => { const w = y.aim[n]; return v && w ? [0, 1, 2].map((q) => lerp(v[q], w[q], k)) as V : w ?? v; }) as [V | null, V | null],
    };
  };
  return {
    f: [body(a.f[0], b.f[0]), body(a.f[1], b.f[1])],
    cam: { th: ang(a.cam.th, b.cam.th), x: lerp(a.cam.x, b.cam.x, k), z: lerp(a.cam.z, b.cam.z, k), w: lerp(a.cam.w, b.cam.w, k), swing: b.cam.swing },
  };
}
void PUNCH;
