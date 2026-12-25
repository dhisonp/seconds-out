// Quiet scenes that aren't fights: shadow boxing in the gym, the stool.
import { create } from '../sim/engine.ts';
import { fightSetup, preset } from '../sim/build.ts';
import { PUNCH } from '../sim/config.ts';
import type { Fight } from '../sim/types.ts';
import { Animator, type Frame, type Special } from '../view/animator.ts';
import type { Build } from '../view/rig.ts';
import type { Shot } from '../view/stage.ts';
import look from '../../data/look.json' with { type: 'json' };

const TICK = 1000 / 60; const HOLD = look.stage.hold;
/** One thing in a routine: a punch, or a slip to one side. */
export interface Beat { at: number; p: number; slip: number; body: boolean }
const ROUTINE: Beat[] = [[40, 1], [130, 1], [148, 2], [250, 1], [268, 2], [288, 3], [400, 6], [420, 3], [540, 1], [556, 1], [574, 2]].map(([at, p]) => ({ at, p, slip: 0, body: false }));

/** One man working on his own, turned so we see his face. */
export class Shadow {
  private s: Fight; private a: Animator; private cur: Frame; private acc = 0; private t = 0; private n = 0; private beats = ROUTINE; private len = 660;
  /** Give him something to repeat. */
  routine(b: Beat[]): void { this.beats = b; this.len = b[b.length - 1].at + 110; this.n = 0; }
  /** Where he is in it. */
  get at(): number { return this.n; }
  /** Stop working and stand like this. */
  pose(s: Special): void { this.a.special = [s, s]; this.beats = []; this.len = 660; }
  constructor(builds: [Build, Build]) {
    this.s = create(fightSetup(1, preset(), 0, { calls: [], conditioning: false, defense: false, flaw: false }));
    this.a = new Animator([builds[0], builds[0]]); this.a.snap(this.s);
    this.cur = this.a.frame(this.s);
  }
  update(dt: number): void {
    this.t += dt / 1000; this.acc += Math.min(dt, 100);
    const f = this.s.f[1];
    while (this.acc >= TICK) {
      this.acc -= TICK; this.n = (this.n + 1) % this.len;
      for (const { at, p, slip, body } of this.beats) if (at === this.n) { if (!p) { f.act = 'slip'; f.t = 0; f.dur = 28; f.dir = slip; continue; } const d = PUNCH[p]; f.arms[d.arm as 0 | 1] = { p, t: 0, hit: d.hit, dur: d.dur, wind: 0, body, ans: 0, pay: false, sharp: 0, res: 3 }; }
      if (f.act === 'slip' && ++f.t >= f.dur) f.act = 'guard';
      for (let i = 0; i < 2; i++) { const a = f.arms[i as 0 | 1]; if (a && ++a.t >= a.dur) f.arms[i as 0 | 1] = null; }
      this.a.tick(this.s); if (this.n % HOLD === 0) { const last = this.cur.f; this.cur = { ...this.a.frame(this.s), last }; }
    }
  }
  frame(): Frame { return this.cur; }
  shot(): Shot { return { time: this.t, gym: true, solo: true }; }
}

/** Your man on his stool. Everything you need to know is in how he's sitting. */
export class Stool {
  private s: Fight; private a: Animator; private cur: Frame; private acc = 0; private t = 0;
  constructor(s: Fight, builds: [Build, Build]) {
    this.s = structuredClone(s);
    this.sync(s);
    this.a = new Animator(builds); this.a.special = ['sit', 'sit']; this.a.snap(this.s);
    this.cur = this.a.frame(this.s);
  }
  /** Follow the engine as treatment brings the swelling and breathing down. */
  sync(s: Fight): void {
    for (const i of [0, 1] as const) { this.s.f[i] = { ...structuredClone(s.f[i]), x: i ? -2340 : 2340, z: i ? 2340 : -2340, act: 'guard', hurt: 0, arms: [null, null] }; }
    this.s.phase = 'corner';
  }
  update(dt: number): void {
    this.t += dt / 1000; this.acc += Math.min(dt, 100);
    while (this.acc >= TICK) { this.acc -= TICK; this.a.tick(this.s); this.cur = this.a.frame(this.s); }
  }
  frame(): Frame { return this.cur; }
  shot(): Shot { return { time: this.t, stool: true }; }
}

/** The two of them in the middle of the ring, waiting. Or one of them with his arms up. */
export class Posed {
  private s: Fight; private a: Animator; private cur: Frame; private acc = 0; private t = 0; private n = 0; shift = 0;
  constructor(builds: [Build, Build], me: { swellL: number; swellR: number; cut: number }, winner: 0 | 1, won = false, cheer: Special = 'win') {
    this.s = create(fightSetup(1, preset(), 0, { calls: [], conditioning: false, defense: false, flaw: false })); const [f, o] = this.s.f; f.x = 660; o.x = -660; f.swellL = me.swellL; f.swellR = me.swellR; f.cut = me.cut;
    this.a = new Animator(builds); this.a.special = won ? (winner ? ['stand', 'win'] : [cheer, 'stand']) : [null, null]; this.a.snap(this.s); this.cur = this.a.frame(this.s);
  }
  update(dt: number): void { this.t += dt / 1000; this.acc += Math.min(dt, 100); while (this.acc >= TICK) { this.acc -= TICK; this.a.tick(this.s); if (++this.n % HOLD === 0) this.cur = this.a.frame(this.s); } }
  frame(): Frame { return this.cur; }
  shot(): Shot { return { time: this.t, shift: this.shift }; }
}
