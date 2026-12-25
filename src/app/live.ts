// Runs a fight in real time: engine ticks in, frames and effects out. Also records the inputs.
import { create, step } from '../sim/engine.ts';
import type { Ev, Fight, FightSetup, Input } from '../sim/types.ts';
import { Animator, mixFrames, type Frame } from '../view/animator.ts';
import type { Shot } from '../view/stage.ts';
import type { Build } from '../view/rig.ts';
import type { Sound } from '../view/sound.ts';

const TICK = 1000 / 60;
/** Distributes over a union, so each kind of input keeps its own fields. */
type NoT<T> = T extends unknown ? Omit<T, 't'> : never;
export type LiveInput = NoT<Input>;

export class Live {
  readonly setup: FightSetup;
  readonly s: Fight;
  readonly inputs: Input[] = [];
  readonly anim: Animator;
  onEvents: (ev: Ev[], s: Fight) => void = () => {};
  running = true;
  calm: boolean;
  private queue: LiveInput[] = [];
  private prev: Frame; private cur: Frame;
  private acc = 0; private freeze = 0; private slow = 0; private slowRate = 1;
  private flash = 0; private zoom = 0; private shake = 0; private time = 0; private focus = 0;
  excite = 0;
  private sound: Sound | null;

  constructor(setup: FightSetup, builds: [Build, Build], sound: Sound | null, calm: boolean) {
    this.setup = setup; this.sound = sound; this.calm = calm;
    this.s = create(setup);
    this.anim = new Animator(builds);
    this.anim.snap(this.s);
    this.prev = this.cur = this.anim.frame(this.s);
  }

  send(i: LiveInput): void { this.queue.push(i); }

  update(dt: number): void {
    this.time += dt / 1000;
    this.flash = Math.max(0, this.flash - dt / 170);
    this.zoom *= Math.pow(0.9975, dt); this.shake *= Math.pow(0.992, dt);
    this.excite = Math.max(0, this.excite - dt / 2600);
    if (!this.running) { this.idle(dt); return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    let rate = 1;
    if (this.slow > 0) { this.slow -= dt; rate = this.slow > 260 ? this.slowRate : 1 + (this.slowRate - 1) * Math.max(0, this.slow / 260); }
    this.acc += Math.min(dt, 120) * rate;
    while (this.acc >= TICK) {
      this.acc -= TICK;
      const now = this.queue.map((q) => ({ ...q, t: this.s.tick }) as Input);
      this.queue = [];
      this.inputs.push(...now);
      const phase = this.s.phase;
      const ev = step(this.s, this.setup, now);
      if (this.s.phase !== 'corner') { this.prev = this.cur; this.anim.tick(this.s); this.cur = this.anim.frame(this.s); }
      if (ev.length) { this.effects(ev); this.onEvents(ev, this.s); }
      if (phase === 'corner' && (this.s.phase as string) === 'fight') { this.anim.snap(this.s); this.prev = this.cur = this.anim.frame(this.s); }
      if (this.freeze > 0) break;
    }
  }

  /** Before the bell: they bounce on the spot. */
  private idle(dt: number): void {
    this.acc += Math.min(dt, 120);
    while (this.acc >= TICK) { this.acc -= TICK; this.prev = this.cur; this.anim.tick(this.s); this.cur = this.anim.frame(this.s); }
  }

  /** The big effects are reserved for a called answer landing clean, and for knockdowns. Everything else only makes a sound. */
  private effects(ev: Ev[]): void {
    const S = this.sound;
    let big = false;
    for (const e of ev) if (e.k === 'payoff') big = true;
    for (const e of ev) {
      switch (e.k) {
        case 'bell': S?.play('bell'); S?.crowd(0.35, 0.4); this.settle(1.2); break;
        case 'roundEnd': S?.play('bell'); S?.crowd(0.25, 0.4); this.settle(2); break;
        case 'land': if (!big) S?.play(e.body ? 'body' : e.clean ? 'clean' : 'glove', e.clean ? 1 : 0.8); break;
        case 'block': S?.play('block', 0.7); break;
        case 'miss': S?.play('whiff'); break;
        case 'step': S?.play('step', 0.8); break;
        case 'throw': S?.play('breath', 0.5); break;
        case 'payoff':
          S?.play('payoff'); S?.crowd(1, 0.05); this.settle(1.2);
          this.freeze = 115; this.slow = 900; this.slowRate = 0.22; this.excite = 1;
          if (!this.calm) { this.flash = 1; this.zoom = 0.17; this.shake = 0.030; this.focus = -0.16; }
          break;
        case 'kd':
          S?.play('payoff', 1.1); S?.play('fall', 1); S?.crowd(1, 0.05); this.settle(4);
          this.freeze = 170; this.slow = 1500; this.slowRate = 0.3; this.excite = 1.4;
          if (!this.calm) { this.flash = 0.8; this.zoom = 0.10; this.shake = 0.04; this.focus = e.f === 1 ? -0.2 : 0.2; }
          break;
        case 'hurt': S?.crowd(0.5, 0.1); this.settle(1.5); break;
        case 'count': S?.play('tick', 1); break;
        case 'end': S?.play('bell'); S?.crowd(0.9, 0.2); this.settle(3); this.excite = 1.2; break;
        default: break;
      }
    }
  }
  private settleAt = -1;
  private settle(sec: number): void { this.settleAt = this.time + sec; }

  frame(): Frame { return mixFrames(this.prev, this.cur, this.acc / TICK); }
  shot(): Shot {
    if (this.settleAt > 0 && this.time > this.settleAt) { this.settleAt = -1; this.sound?.crowd(0.05, 1.6); }
    return { zoom: 1 + this.zoom, shake: this.shake, flash: this.flash > 0.55 ? this.flash : 0, tape: this.setup.tape, time: this.time, focus: this.focus * Math.min(1, this.zoom * 8) };
  }
  get slowed(): boolean { return this.freeze > 0 || this.slow > 0; }
}
