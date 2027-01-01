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
/** The flat stage. x: middle of the two men along the ring, in metres from its centre. v: where we're looking. g: distance between them. d: how far round they've turned lately, which lifts one man up the picture and drops the other. */
export interface Cam { x: number; v: number; g: number; d: number }
/** A glove arriving: on whom, how (0 blocked, 1 landed, 2 clean), head or body, and how many ticks ago. */
export interface Mark { f: 0 | 1; k: 0 | 1 | 2; body: boolean; age: number }
/** `key` frames are never skipped when the drawing is held for a few ticks. */
export interface Frame { f: [Body, Body]; cam: Cam; marks: Mark[]; key: boolean; last?: [Body, Body] }
/** A loose spring: knocked, it swings back past where it was and settles. */
interface Spring { q: number; v: number; dir: number }
type Kick = 'head' | 'body' | 'guard' | 'floor';
const KICK = poses.kick; const LIFE = poses.life;
interface Anim { pose: PoseVec; shown: PoseVec; at: Placement; feet: [FootState, FootState]; aim: [V | null, V | null]; phase: number; breath: number; joints: Joints | null; kick: Record<Kick, Spring>; idle: number }
const still = (): Record<Kick, Spring> => ({ head: { q: 0, v: 0, dir: 0 }, body: { q: 0, v: 0, dir: 0 }, guard: { q: 0, v: 0, dir: 0 }, floor: { q: 0, v: 0, dir: 0 } });

export type Special = 'sit' | 'stand' | 'win' | 'winOne' | 'winKnee' | 'skip' | null;

const env = (t: number, dur: number, i: number, o: number): number => smooth(Math.min(t / i, (dur - t) / o));
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export class Animator {
  arcadeGuard:'low'|'high'|'open'|null=null;
  a: [Anim, Anim];
  cam: Cam | null = null;
  builds: [Build, Build];
  special: [Special, Special] = [null, null];
  /** Keep both men in view when one is on the floor (the picture at the end). */
  pair = false;
  private th: number | null = null;
  private marks: Mark[] = [];
  key = false;

  constructor(builds: [Build, Build]) {
    this.builds = builds;
    const mk = (): Anim => ({
      pose: { ...G }, shown: { ...G }, at: { x: 0, z: 0, face: 0 }, aim: [null, null], phase: 0, breath: 0, joints: null, kick: still(), idle: 0,
      feet: [0, 1].map(() => ({ x: 0, z: 0, turn: 0, heel: 0, lift: 0, sw: -1, fx: 0, fz: 0, ft: 0 })) as [FootState, FootState],
    });
    this.a = [mk(), mk()];
    this.a[1].phase = 0.4; this.a[1].breath = 0.3;
  }

  /** Put feet and pose straight onto the current state, with no blending. */
  snap(s: Fight): void {
    this.cam = null; this.th = null; this.marks = [];
    for (let n = 0; n < 40; n++) this.tick(s, n === 0);
    for (const an of this.a) an.kick = still();
  }

  tick(s: Fight, hard = false): void {
    for (let i = 0; i < 2; i++) this.body(s, i, hard);
    this.key = false;
    this.marks = this.marks.filter((m) => ++m.age < 14);
    for (const i of [0, 1] as const) for (const a of s.f[i].arms) if (a && a.t === a.hit && a.res > 0) {
      this.key = true;
      if (a.res < 3) {
        const o = s.f[1 - i as 0 | 1]; const k = a.res === 2 ? 0 : o.act === 'stun' || o.hitForce >= look.stage.cleanForce ? 2 : 1;
        this.marks.push({ f: (1 - i) as 0 | 1, k, body: a.body, age: 0 });
        const an = this.a[1 - i as 0 | 1]; const s2 = an.kick[k === 0 ? 'guard' : a.body ? 'body' : 'head'];
        s2.v += KICK.power[k === 0 ? 'block' : k === 2 ? 'clean' : 'land']; s2.dir = a.p === 3 || a.p === 4 ? o.hitDir : 0;
      }
    }
    const o = s.f[1]; const m = s.f[0];
    const th = Math.atan2(m.z - o.z, m.x - o.x); const ux = Math.cos(th); const uz = Math.sin(th);
    const g = Math.hypot(m.x - o.x, m.z - o.z) / 1000;
    // How far along the ring they are, measured rope to rope on the line between them.
    const K = look.stage; const cx = (m.x + o.x) / 2000; const cz = (m.z + o.z) / 2000;
    const reach = (dx: number, dz: number): number => Math.min(dx ? (Math.sign(dx) * K.half - cx) / dx : 99, dz ? (Math.sign(dz) * K.half - cz) / dz : 99);
    const a = Math.max(0.2, reach(-ux, -uz)); const b = Math.max(0.2, reach(ux, uz));
    const x = ((a - b) / (a + b)) * K.half;
    const low = this.special.includes('sit') ? -1 : s.f.findIndex((f) => f.act === 'down' || f.act === 'out' || (f.act === 'up' && s.phase === 'count'));
    if (!this.cam || this.th === null) { this.th = th; this.cam = { x, v: x, g, d: 0 }; }
    const c = this.cam;
    let d = wrap(th - this.th) * (1 - K.settle); const lim = rad(K.maxTurn);
    if (Math.abs(d) > lim) d = Math.sign(d) * (lim + (Math.abs(d) - lim) * 0.9);
    this.th = wrap(th - d);
    if (low >= 0) {
      // A man on the floor stays where he fell; the other walks away from him. Look at the man on the floor.
      const side = low ? -1 : 1; const at = c.x + (side * c.g) / 2;
      c.x = at - (side * g) / 2; c.g = g; c.d += (0 - c.d) * 0.1;
      c.v = lerp(c.v, at + side * (this.pair ? K.pairLook : K.downLook), this.pair ? 1 : K.downPan);
    } else { c.x = lerp(c.x, x, K.slide); c.g = g; c.d = d; c.v = lerp(c.v, c.x, K.pan); }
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
    if (i===1 && !special && this.arcadeGuard && !f.arms.some(Boolean)) {
      if(this.arcadeGuard==='high') ap(A.wide,1);
      else if(this.arcadeGuard==='low') ap({lx:.23,ly:-.18,rx:.17,ry:-.2,le:6,re:6,cl:16},1);
      else ap({lx:.28,ly:-.26,rx:.18,ry:-.32,le:43,re:57,cl:6},1);
    }
    if (f.act === 'down' && f.t === 24) an.kick.floor.v += 0.45;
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
    const cheer = special === 'win' || special === 'winOne' || special === 'winKnee';
    const k = special === 'sit' ? 0 : special === 'skip' ? 2.6 : special === 'winKnee' ? 0.5 : cheer ? LIFE.cheer : special ? 0.15 : live;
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
    // Up on the toes while the legs are still there; the head never stays on one line.
    const fresh = k * (1 - tired);
    if (!cheer && special !== 'skip') { p.frh += Math.abs(Math.sin(ph / 2)) * LIFE.toes * fresh; p.flh += Math.abs(Math.sin(ph / 2 + 1.2)) * LIFE.toes * 0.5 * fresh; p.hz += Math.sin(ph / 3.1) * LIFE.sway * k; p.ht += Math.sin(ph / 4.3) * LIFE.turn * k; }
    // A paw with the lead hand, finding the distance.
    const beat = (++an.idle + i * 61) % LIFE.pawEvery;
    if (!special && f.act === 'guard' && !f.arms[0] && !f.arms[1] && !f.flaw && beat < LIFE.pawTicks) p.lx += Math.sin(Math.PI * beat / LIFE.pawTicks) * LIFE.paw * (1 - tired);
    if (cheer) { const up = Math.sin(ph) * LIFE.pump; p.ry += up; if (special !== 'winOne') p.ly += up; }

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
    // What a glove did to him, on top of whatever he meant to be doing.
    an.shown = { ...an.pose };
    for (const name of ['head', 'body', 'guard', 'floor'] as const) {
      const sp = an.kick[name]; sp.v += -KICK.stiff * sp.q - KICK.damp * sp.v; sp.q += sp.v;
      const over = KICK[name] as Over; for (const key in over) an.shown[key] += over[key] * sp.q;
      if (name === 'head' && sp.dir) { const side = KICK.side as Over; for (const key in side) an.shown[key] += side[key] * sp.q * sp.dir; }
    }
    this.feet(an, hard);
    an.joints = solve(an.shown, an.at, this.footOut(an), this.builds[i as 0 | 1], an.aim);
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
        pose: { ...an.shown }, at: { ...an.at }, feet: this.footOut(an), aim: [an.aim[0], an.aim[1]],
        swellL: f.swellL / 100, swellR: f.swellR / 100, cut: f.cut / 100, tired,
        mouth: clamp01((tired - 0.35) * 2.2) + (f.act === 'breathe' || f.act === 'stun' || down ? 1 : 0),
        breathe: Math.sin(an.breath * Math.PI * 2) * lerp(0.15, 1, tired),
      };
    };
    return { f: [body(0), body(1)], cam: { ...this.cam! }, marks: this.marks.map((m) => ({ ...m })), key: this.key };
  }
}

/** Which tick to show at tick i: the drawing is held for a few ticks, the way sprite animation is, but never misses a glove landing. */
export const held = (key: (i: number) => boolean, i: number, hold: number): number => {
  for (let j = i; j > 0; j--) if (j % hold === 0 || key(j)) return j;
  return 0;
};
void PUNCH;
