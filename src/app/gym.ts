// The gym with everybody in it: each man doing the work you set him, looking the way he feels.
import { create, step } from '../sim/engine.ts';
import { PARTNER, type Look } from '../sim/build.ts';
import { PUNCH } from '../sim/config.ts';
import type { Fight, FightSetup } from '../sim/types.ts';
import { idiv } from '../sim/math.ts';
import { sparSetup } from '../career/night.ts';
import type { Boxer, Career, WorkId } from '../career/types.ts';
import { Animator, type Frame } from '../view/animator.ts';
import { buildFor } from '../view/builds.ts';
import { apart, drawMan, type Drawn } from '../view/man.ts';
import type { Build } from '../view/rig.ts';
import type { Shot } from '../view/stage.ts';
import { gymReady, wall } from './venue.ts';
import { drawBag, drawRope, paintRoom, roomPlan, type RoomPlan } from '../view/room.ts';
import { blend, hex, Px } from '../view/px.ts';
import look from '../../data/look.json' with { type: 'json' };

const TICK = 1000 / 60; const HOLD = look.stage.hold;
type Beat = [at: number, p: number];
const ROUND: Record<'bags' | 'slips', { len: number; beats: Beat[] }> = {
  bags: { len: 560, beats: [[30, 1], [48, 2], [150, 3], [174, 2], [260, 1], [276, 2], [298, 3], [410, 6], [434, 3], [520, 2]] },
  slips: { len: 520, beats: [[40, 1], [90, -1], [126, 2], [190, 1], [206, -2], [240, 3], [330, -1], [366, -2], [410, 1], [426, 2]] },
};

/** Someone working on his own, facing right so you can see his chest. */
class Worker {
  readonly look: Look; readonly build: Build; readonly work: WorkId; private s: Fight; private a: Animator; private n: number; private d: Drawn | null = null; private turns = 0; sway = 0; private push = 0;
  constructor(m: Boxer, work: WorkId, at: number) {
    this.look = m.look; this.build = buildFor(m.look, m.weight); this.work = work; this.n = at * 173; this.turns = at * 0.37;
    this.s = create(sparSetup(m, 1)); const f = this.s.f[1]; f.stam = Math.max(120, m.fresh * 10); f.tank = f.stam; f.swellL = m.swellL; f.swellR = m.swellR; f.cut = m.cut; this.s.f[0].x = f.x + (work === 'bags' ? 1010 : 1500);
    this.a = new Animator([this.build, this.build]); if (work === 'rest') this.a.special = ['sit', 'sit']; if (work === 'road') this.a.special = ['skip', 'skip']; this.a.snap(this.s);
  }
  tick(): void {
    const f = this.s.f[1]; const r = this.work === 'bags' ? ROUND.bags : this.work === 'slips' ? ROUND.slips : null; this.n++; this.turns += 1 / 34;
    if (r) for (const [at, p] of r.beats) if (at === this.n % r.len) { if (p < 0) { f.act = 'slip'; f.t = 0; f.dur = 30; f.dir = p === -1 ? 1 : -1; } else { const q = PUNCH[p]; f.arms[q.arm as 0 | 1] = { p, t: 0, hit: q.hit, dur: q.dur, wind: 0, body: false, ans: 0, pay: false, sharp: 0, res: this.work === 'bags' ? 0 : 3 }; } }
    if (f.act === 'slip' && ++f.t >= f.dur) f.act = 'guard';
    for (let i = 0; i < 2; i++) { const a = f.arms[i as 0 | 1]; if (!a) continue; if (++a.t === a.hit && this.work === 'bags') this.push += a.p > 1 ? 1.5 : 0.7; if (a.t >= a.dur) f.arms[i as 0 | 1] = null; }
    this.push -= this.sway * 0.012; this.push *= 0.972; this.sway += this.push;
    this.a.tick(this.s); if (this.n % HOLD === 0) this.d = null;
  }
  paint(p: Px, x: number, y: number, fresh: boolean): void {
    this.d ??= drawMan(this.a.frame(this.s).f[1], this.look, this.build, 1); const d = this.d;
    shade(p, x, y, this.work === 'rest' ? 1.1 : 0.9); if (this.work === 'bags') { shade(p, x + 40, y, 0.5); drawBag(p, x + 40, y - 6, this.sway, fresh); }
    const gl = (k: 0 | 1): [number, number] => [x + d.glove[k][0] - d.ox, y + d.glove[k][1] - d.oy]; const hop = this.work === 'road';
    if (hop) drawRope(p, gl(0), gl(1), this.turns, false); p.blit(d.s, x - d.ox, y - d.oy); if (hop) drawRope(p, gl(0), gl(1), this.turns, true);
  }
}
function shade(p: Px, x: number, y: number, k: number): void { const deep = hex(look.fx.shadow); const rx = 22 * k; for (let j = -4; j <= 4; j++) for (let i = Math.round(-rx); i <= rx; i++) { if ((i / rx) ** 2 + (j / 4) ** 2 > 1) continue; const c0 = p.get(Math.round(x) + i, y + 1 + j); if (c0) p.set(Math.round(x) + i, y + 1 + j, blend(c0, deep, 7)); } }

/** Two men in the ring, boxing for real: this is the engine, not a loop. */
class Pair {
  private setup: FightSetup; private s: Fight; private a: Animator; private looks: [Look, Look]; private builds: [Build, Build]; private n = 0; private d: [Drawn, Drawn] | null = null; private f: Frame | null = null;
  constructor(m: Boxer, other: Boxer | null) {
    this.setup = sparSetup(m, m.spar); this.looks = [other ? other.look : PARTNER.look, m.look]; this.builds = [buildFor(this.looks[0], other ? other.weight : m.weight), buildFor(m.look, m.weight)];
    if (other) { const o = sparSetup(other, 1).opp; this.setup.me = { ...o, style: this.setup.me.style }; }
    this.s = create(this.setup); this.s.f[1].stam = this.s.f[1].tank = Math.max(160, m.fresh * 10); if (other) this.s.f[0].stam = this.s.f[0].tank = Math.max(160, other.fresh * 10); this.a = new Animator(this.builds); this.a.snap(this.s);
  }
  tick(): void { step(this.s, this.setup); const cap = this.s.f; for (const f of cap) f.stam = Math.min(f.stam, f.tank); this.a.tick(this.s); if (++this.n % HOLD === 0 || this.a.key) this.d = null; }
  paint(p: Px, x: number, y: number): void {
    if (!this.d || !this.f) { this.f = this.a.frame(this.s); this.d = [drawMan(this.f.f[0], this.looks[0], this.builds[0], 0), drawMan(this.f.f[1], this.looks[1], this.builds[1], 1)]; }
    const g = Math.min(this.f.cam.g, look.room.gap); const [ax] = apart(g); const at = [Math.round(x + ax / 2), Math.round(x - ax / 2)];
    for (const i of [1, 0]) shade(p, at[i], y, 0.9); for (const i of [1, 0]) p.blit(this.d[i].s, at[i] - this.d[i].ox, y + (i ? 0 : 1) - this.d[i].oy);
  }
}

export class GymScene {
  plan: RoomPlan | null = null; private back: Px | null = null; private key = ''; private men: { w: Worker; at: number }[] = []; private pair: Pair | null = null; private acc = 0; private t = 0; private c: Career; private night: boolean; private sig = ''; private over: () => boolean; private wide: Px | null = null;
  /** `over`: do the controls lie on top of the picture? If not, the room has it to itself, and a narrow window pans across it. */
  constructor(c: Career, night: boolean, over: () => boolean) { this.c = c; this.night = night; this.over = over; this.sync(); }
  /** Call when someone's work changes: he puts down what he's doing and starts the new thing. */
  sync(): void {
    const sig = this.night ? 'night' : JSON.stringify(this.c.men.map((m) => [m.id, m.out > 0 ? '' : m.work, idiv(m.fresh, 10), m.swellL, m.swellR, m.cut])); if (sig === this.sig) return; this.sig = sig; this.key = ''; this.men = []; this.pair = null; if (this.night) return;
    const spar: Boxer[] = []; this.c.men.forEach((m, i) => { if (m.out > 0) return; if (m.work === 'spar') spar.push(m); else this.men.push({ w: new Worker(m, m.work, i + 1), at: i }); });
    if (spar.length) this.pair = new Pair(spar[0], spar[1] ?? null);
  }
  update(dt: number): void { this.t += dt / 1000; this.acc += Math.min(dt, 100); while (this.acc >= TICK) { this.acc -= TICK; for (const m of this.men) m.w.tick(); this.pair?.tick(); } }
  private paint = (out: Px): void => {
    const R = look.room; const over = this.over(); let p = out;
    if (!over && out.w < R.pan.least) { if (!this.wide || this.wide.h !== out.h) this.wide = new Px(R.pan.least, out.h); p = this.wide; }
    this.room(p, over); if (p === out) return;
    // Across, a look round, and back again.
    const far = p.w - out.w; const run = far / R.pan.speed; const lap = (run + R.pan.stop) * 2; const t = this.night || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : this.t % lap; const x = Math.round(this.night ? 0 : Math.max(0, Math.min(far, t < lap / 2 ? (t - R.pan.stop) * R.pan.speed : far - (t - lap / 2 - R.pan.stop) * R.pan.speed)));
    for (let y = 0; y < out.h; y++) out.d.set(p.d.subarray(y * p.w + x, y * p.w + x + out.w), y * out.w);
  };
  private room(p: Px, over: boolean): void {
    const c = this.c; const k = `${gymReady()},${p.w},${p.h},${over},${c.gear.join()},${this.night}`;
    if (k !== this.key || !this.back) { this.key = k; this.plan = roomPlan(p.w, p.h, over ? undefined : 0); this.back = paintRoom(this.plan, { wall: wall(p.w,this.plan.base), sign: c.gym, gear: c.gear, night: this.night, works: c.men.map((m) => (this.night || m.out > 0 ? null : m.work)) }); }
    const q = this.plan!; p.d.set(this.back.d); this.pair?.paint(p, q.ring.x + Math.round(q.ring.w / 2) + 6, q.ring.feet - 2);
    for (const m of this.men) m.w.paint(p, q.slots[m.at], q.feet, c.gear.includes('bags'));
  }
  frame(): null { return null; }
  shot(): Shot { return { time: this.t, paint: this.paint }; }
}
