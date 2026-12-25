// Quiet scenes that aren't fights: shadow boxing in the gym, the stool.
import { create } from '../sim/engine.ts';
import { fightSetup, preset } from '../sim/build.ts';
import { PUNCH } from '../sim/config.ts';
import type { Fight } from '../sim/types.ts';
import { Animator, type Frame } from '../view/animator.ts';
import type { Build } from '../view/rig.ts';
import type { Shot } from '../view/stage.ts';
import look from '../../data/look.json' with { type: 'json' };

const TICK = 1000 / 60; const HOLD = look.stage.hold;
const ROUTINE: [number, number][] = [[40, 1], [130, 1], [148, 2], [250, 1], [268, 2], [288, 3], [400, 6], [420, 3], [540, 1], [556, 1], [574, 2]];

/** One man working on his own, turned so we see his face. */
export class Shadow {
  private s: Fight; private a: Animator; private cur: Frame; private acc = 0; private t = 0; private n = 0;
  constructor(builds: [Build, Build]) {
    this.s = create(fightSetup(1, preset(), 0, { calls: [], conditioning: false, defense: false, flaw: false }));
    this.a = new Animator([builds[0], builds[0]]); this.a.snap(this.s);
    this.cur = this.a.frame(this.s);
  }
  update(dt: number): void {
    this.t += dt / 1000; this.acc += Math.min(dt, 100);
    const f = this.s.f[1];
    while (this.acc >= TICK) {
      this.acc -= TICK; this.n = (this.n + 1) % 660;
      for (const [at, p] of ROUTINE) if (at === this.n) { const d = PUNCH[p]; f.arms[d.arm as 0 | 1] = { p, t: 0, hit: d.hit, dur: d.dur, wind: 0, body: false, ans: 0, pay: false, sharp: 0, res: 3 }; }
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
