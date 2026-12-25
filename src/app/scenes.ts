// Quiet scenes that aren't fights: shadow boxing, the stool, the result.
import { create } from '../sim/engine.ts';
import { fightSetup, preset } from '../sim/build.ts';
import { PUNCH } from '../sim/config.ts';
import type { Fight } from '../sim/types.ts';
import { Animator, mixFrames, type Frame } from '../view/animator.ts';
import type { Build } from '../view/rig.ts';
import type { Close, Shot } from '../view/stage.ts';

const TICK = 1000 / 60;
const ROUTINE: [number, number][] = [[40, 1], [130, 1], [148, 2], [250, 1], [268, 2], [288, 3], [400, 6], [420, 3], [540, 1], [556, 1], [574, 2]];

export class Shadow {
  private s: Fight; private a: Animator; private prev: Frame; private cur: Frame; private acc = 0; private t = 0; private n = 0;
  constructor(builds: [Build, Build]) {
    this.s = create(fightSetup(1, preset(), 0, { calls: [], conditioning: false, defense: false, flaw: false }));
    this.a = new Animator(builds); this.a.snap(this.s);
    this.prev = this.cur = this.a.frame(this.s);
  }
  update(dt: number): void {
    this.t += dt / 1000; this.acc += Math.min(dt, 100);
    const f = this.s.f[0];
    while (this.acc >= TICK) {
      this.acc -= TICK; this.n = (this.n + 1) % 660;
      for (const [at, p] of ROUTINE) if (at === this.n) { const d = PUNCH[p]; f.arms[d.arm as 0 | 1] = { p, t: 0, hit: d.hit, dur: d.dur, wind: 0, body: false, ans: 0, pay: false, sharp: 0, res: 3 }; }
      for (let i = 0; i < 2; i++) { const a = f.arms[i as 0 | 1]; if (a && ++a.t >= a.dur) f.arms[i as 0 | 1] = null; }
      this.prev = this.cur; this.a.tick(this.s); this.cur = this.a.frame(this.s);
    }
  }
  frame(): Frame { return mixFrames(this.prev, this.cur, this.acc / TICK); }
  shot(): Shot {
    const w = Math.sin(this.t * 0.35) * 0.5;
    const close: Close = { pos: [-2.7 + w * 0.5, 1.55, 2.5 + w], look: [0.80, 0.98, 0], fov: 27 };
    return { zoom: 1, shake: 0, flash: 0, tape: false, time: this.t, close };
  }
}

/** Your man on his stool. Everything the player needs to know is in how he's sitting. */
export class Stool {
  private s: Fight; private a: Animator; private prev: Frame; private cur: Frame; private acc = 0; private t = 0;
  readonly at: [number, number] = [2.34, -2.34];
  constructor(s: Fight, builds: [Build, Build]) {
    this.s = structuredClone(s);
    this.sync(s);
    this.a = new Animator(builds); this.a.special = ['sit', 'sit']; this.a.snap(this.s);
    this.prev = this.cur = this.a.frame(this.s);
  }
  /** Follow the engine as treatment brings the swelling and breathing down. */
  sync(s: Fight): void {
    for (const i of [0, 1] as const) { this.s.f[i] = { ...structuredClone(s.f[i]), x: i ? -2340 : 2340, z: i ? 2340 : -2340, act: 'guard', hurt: 0, arms: [null, null] }; }
    this.s.phase = 'corner';
  }
  update(dt: number): void {
    this.t += dt / 1000; this.acc += Math.min(dt, 100);
    while (this.acc >= TICK) { this.acc -= TICK; this.prev = this.cur; this.a.tick(this.s); this.cur = this.a.frame(this.s); }
  }
  frame(): Frame { return mixFrames(this.prev, this.cur, this.acc / TICK); }
  shot(): Shot {
    const k = 1 - Math.exp(-this.t * 0.5);
    const d = 1.62 - k * 0.22;
    return { zoom: 1, shake: 0, flash: 0, tape: false, time: this.t, close: { pos: [2.34 - d * 1.02, 1.28, -2.34 + d * 0.72], look: [2.34, 0.98, -2.34], fov: 34 } };
  }
}
