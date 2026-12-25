// A stretch of fight you can scrub: tape, or a replay of the fight just gone.
import { create, step } from '../sim/engine.ts';
import type { FightSetup, Input } from '../sim/types.ts';
import { Animator, mixFrames, type Frame } from '../view/animator.ts';
import look from '../../data/look.json' with { type: 'json' };
import type { Build } from '../view/rig.ts';

export class Clip {
  readonly frames: Frame[] = [];
  readonly when: [number, number][] = [];   // round and clock for each frame
  readonly length: number;
  at = 0; playing = true; speed = 1;
  constructor(setup: FightSetup, inputs: Input[], from: number, len: number, builds: [Build, Build], gym: boolean) {
    const s = create(setup);
    let n = 0;
    const tick = (): void => {
      const now: Input[] = [];
      while (n < inputs.length && inputs[n].t <= s.tick) now.push(inputs[n++]);
      step(s, setup, now);
    };
    while (s.tick < from - 90) tick();
    const a = new Animator(builds);
    if (gym) a.camera = look.tapeCamera;
    a.snap(s);
    while (s.tick < from) { tick(); a.tick(s); }
    for (let i = 0; i < len; i++) { this.frames.push(a.frame(s)); this.when.push([s.round, s.clock]); tick(); a.tick(s); }
    this.length = this.frames.length;
  }
  update(dt: number): void {
    if (!this.playing) return;
    this.at += (dt / 1000) * 60 * this.speed;
    if (this.at >= this.length - 1) { this.at = this.length - 1; this.playing = false; }
  }
  frame(): Frame {
    const i = Math.min(this.length - 1, Math.floor(this.at));
    const j = Math.min(this.length - 1, i + 1);
    return mixFrames(this.frames[i], this.frames[j], this.at - i);
  }
  seek(v: number): void { this.at = Math.max(0, Math.min(this.length - 1, v)); }
}
