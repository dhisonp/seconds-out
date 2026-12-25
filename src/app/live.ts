// Runs a fight in real time: engine ticks in, frames and effects out. Also records the inputs.
import { create, step } from '../sim/engine.ts';
import type { Ev, Fight, FightSetup, Input } from '../sim/types.ts';
import { Animator, type Frame } from '../view/animator.ts';
import type { Shot } from '../view/stage.ts';
import type { Build } from '../view/rig.ts';
import type { Sound } from '../view/sound.ts';
import look from '../../data/look.json' with { type: 'json' };

const TICK = 1000 / 60; const HOLD = look.stage.hold; const FX = look.fx;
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
  /** 1, 2 or 4. The corner keeps its own time, and so do the big moments. */
  speed = 1;
  calm: boolean;
  private queue: LiveInput[] = [];
  private cur: Frame; private n = 0;
  private acc = 0; private freeze = 0; private slow = 0; private slowRate = 1;
  private shake = 0; private time = 0; private burst = -1; private burstOn: 0 | 1 = 1;
  excite = 0;
  private sound: Sound | null;

  constructor(setup: FightSetup, builds: [Build, Build], sound: Sound | null, calm: boolean) {
    this.setup = setup; this.sound = sound; this.calm = calm;
    this.s = create(setup);
    this.anim = new Animator(builds);
    this.anim.snap(this.s);
    this.cur = this.anim.frame(this.s);
  }

  /** Move the animation on, but only redraw every few ticks, the way a sprite is animated. Landed gloves, and slow motion, always get their drawing. */
  private pose(force = false): void {
    this.anim.tick(this.s); this.n++;
    const hold = this.slow > 0 ? look.stage.holdSlow : HOLD;
    if (force || this.n % hold === 0 || this.anim.key) { const last = this.cur.f; this.cur = { ...this.anim.frame(this.s), last }; }
  }

  send(i: LiveInput): void { this.queue.push(i); }

  update(dt: number): void {
    this.time += dt / 1000;
    if (this.burst >= 0) this.burst += dt / 1000;
    this.shake *= Math.pow(0.99, dt); if (this.shake < 0.4) this.shake = 0;
    this.excite = Math.max(0, this.excite - dt / 2600);
    if (!this.running) { this.idle(dt); return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    let rate = 1;
    if (this.slow > 0) { this.slow -= dt; rate = this.slow > 260 ? this.slowRate : 1 + (this.slowRate - 1) * Math.max(0, this.slow / 260); }
    this.acc += Math.min(dt, 120) * rate * (this.slow > 0 || this.s.phase === 'corner' ? 1 : this.speed);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      const now = this.queue.map((q) => ({ ...q, t: this.s.tick }) as Input);
      this.queue = [];
      this.inputs.push(...now);
      const phase = this.s.phase;
      const ev = step(this.s, this.setup, now);
      if (this.s.phase !== 'corner') this.pose();
      if (ev.length) { this.effects(ev); this.onEvents(ev, this.s); }
      if (phase === 'corner' && (this.s.phase as string) === 'fight') { this.anim.snap(this.s); this.cur = this.anim.frame(this.s); }
      if (this.freeze > 0) break;
    }
  }

  /** Fight on without drawing it, until `done`. Every input is still written down, so the fight plays back the same. */
  skip(done: (s: Fight) => boolean, corner?: (s: Fight) => Input[]): void {
    while (this.s.phase !== 'over' && !done(this.s) && this.s.tick < 60000) {
      const now = [...this.queue.map((q) => ({ ...q, t: this.s.tick }) as Input), ...(corner?.(this.s) ?? [])];
      this.queue = []; this.inputs.push(...now);
      const ev = step(this.s, this.setup, now);
      if (ev.length) this.onEvents(ev, this.s);
    }
    this.acc = 0; this.freeze = 0; this.slow = 0; this.shake = 0; this.burst = -1; this.excite = 0;
    this.anim.snap(this.s); this.cur = this.anim.frame(this.s);
  }

  /** Before the bell: they bounce on the spot. */
  private idle(dt: number): void {
    this.acc += Math.min(dt, 120);
    while (this.acc >= TICK) { this.acc -= TICK; this.pose(); }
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
        case 'land':
          if (!big) S?.play(e.body ? 'body' : e.clean ? 'clean' : 'glove', e.clean ? 1 : 0.8);
          // A clean one stops the picture for a blink.
          if (e.clean && !this.calm) this.freeze = Math.max(this.freeze, FX.hitStop / this.speed);
          break;
        case 'block': S?.play('block', 0.7); break;
        case 'miss': S?.play('whiff'); break;
        case 'step': S?.play('step', 0.8); break;
        case 'throw': S?.play('breath', 0.5); break;
        case 'payoff':
          S?.play('payoff'); S?.crowd(1, 0.05); this.settle(1.2);
          this.freeze = FX.freeze; this.slow = 900; this.slowRate = 0.22; this.excite = 1; this.burst = 0; this.burstOn = 1;
          if (!this.calm) this.shake = FX.shake;
          break;
        case 'kd':
          S?.play('payoff', 1.1); S?.play('fall', 1); S?.crowd(1, 0.05); this.settle(4);
          this.freeze = FX.freeze * 1.3; this.slow = 1500; this.slowRate = 0.3; this.excite = 1.4; this.burst = 0; this.burstOn = e.f as 0 | 1;
          if (!this.calm) this.shake = FX.shake * 1.4;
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

  frame(): Frame { return this.cur; }
  shot(): Shot {
    if (this.settleAt > 0 && this.time > this.settleAt) { this.settleAt = -1; this.sound?.crowd(0.05, 1.6); }
    return { shake: this.shake, tape: this.setup.tape, time: this.time, burst: this.burst, burstOn: this.burstOn, calm: this.calm };
  }
  get slowed(): boolean { return this.freeze > 0 || this.slow > 0; }
}
