// A stretch of fight you can scrub: tape, or a replay of the fight just gone.
import { create, step } from '../sim/engine.ts';
import type { FightSetup, Input } from '../sim/types.ts';
import { Animator, held, type Frame } from '../view/animator.ts';
import look from '../../data/look.json' with { type: 'json' };

export const HOLD = look.stage.hold;
import type { Build } from '../view/rig.ts';

export class Clip {
  // Include false leads. Reviewing a cue helps the player see it, without
  // telling them whether it's a habit or what to put in the notebook.
  readonly cues: number[] = [];
  readonly frames: Frame[] = [];
  readonly when: [number, number][] = [];   // round and clock for each frame
  readonly length: number;
  at = 0; playing = true; speed = 1;
  constructor(setup: FightSetup, inputs: Input[], from: number, len: number, builds: [Build, Build]) {
    const s = create(setup);
    let n = 0;
    const tick = (): void => {
      const now: Input[] = [];
      while (n < inputs.length && inputs[n].t <= s.tick) now.push(inputs[n++]);
      const events = step(s, setup, now);
      const offset = s.tick - from;
      if (offset > 0 && offset < len - 24 && events.some(e=>e.k==='trigger' && e.f===1 && e.behavior)) this.cues.push(offset);
    };
    while (s.tick < from - 90) tick();
    const a = new Animator(builds);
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
  private pick(i: number): number { return held((j) => this.frames[j].key, i, HOLD); }
  frame(): Frame { const i = this.pick(Math.min(this.length - 1, Math.floor(this.at))); return { ...this.frames[i], last: this.frames[i ? this.pick(i - 1) : 0].f }; }
  /** On or back by one drawing. */
  nudge(d: number): void {
    const i = this.pick(Math.min(this.length - 1, Math.floor(this.at)));
    if (d < 0) this.seek(i ? this.pick(i - 1) : 0); else { let j = i + 1; while (j < this.length - 1 && this.pick(j) === i) j++; this.seek(j); }
  }
  seek(v: number): void { this.at = Math.max(0, Math.min(this.length - 1, v)); }
}
