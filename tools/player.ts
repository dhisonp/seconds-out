// A stand-in for the person playing. It sees only what's on the screen, a human beat late, and names the button it would press.
import { gap } from '../src/sim/engine.ts';
import { next } from '../src/sim/math.ts';
import type { Ev, Fight, Trigger } from '../src/sim/types.ts';

export type BotId = 'silent' | 'random' | 'late' | 'good' | 'wrong';
/** What a person can see: his posture and his hands. Never the engine's plans, odds or trust. */
interface Seen { act: string; punches: number; gap: number; quiet: number }

const REACT = 15;        // ticks between seeing and pressing: a quarter of a second

export class Player {
  private bot: BotId;
  private r: number;
  private past: Seen[] = [];
  private wait: number; private due = -1; private dueId = ''; private turn = 0;
  private punches = 0; private quiet = 0;
  private fails: Record<string, number> = {};
  private lastId = '';

  constructor(bot: BotId, seed: number) {
    this.bot = bot; this.r = (seed ^ 0x5bd1e995) >>> 0;
    this.wait = 60 + this.rnd(120);
  }
  private rnd(n: number): number { const [v, st] = next(this.r); this.r = st; return v % n; }

  /** Is the moment before this trigger on the screen? */
  private cue(t: Trigger, a: Seen, b: Seen): boolean {
    if (t === 'jab' || t === 'cross') return a.act === 'set' && b.act !== 'set';                  // he sinks and feels for range
    if (t === 'flurry') return a.punches >= 3 && b.punches < 3;                                    // he's letting them go
    if (t === 'reset') return a.act === 'punch' && a.punches >= 1 && b.punches < 1;                // he's in; he'll come out
    if (t === 'pressure') return a.act !== 'punch' && b.act === 'punch' && a.gap < 1700;             // he's just finished; walk him down
    return a.act === 'guard' && a.quiet >= 50 && b.quiet < 50 && a.gap < 1700;                      // slip: he's settled again; show him a jab
  }

  /** Once per tick, before the engine steps. Returns the button to press, if any. */
  look(s: Fight): string | null {
    if (s.phase === 'corner') { this.past.length = 0; this.due = -1; this.wait = 60; return null; }
    if (s.phase !== 'fight' || this.bot === 'silent') return null;
    const o = s.f[1]; const past = this.past;
    if (o.act === 'guard' || o.act === 'set') this.punches = 0;
    this.quiet = o.act === 'punch' ? 0 : this.quiet + 1;
    past.push({ act: o.act, punches: this.punches, gap: gap(s), quiet: this.quiet });
    if (this.wait > 0) this.wait--;
    if (this.bot === 'random') {
      if (this.wait > 0) return null;
      const id = ['body', 'guard', 'angle', 'go', 'c0', 'c1'][this.rnd(6)];
      this.wait = 130 + this.rnd(260);
      return id;
    }
    const n = past.length - 1 - REACT - this.rnd(5);
    if (this.due < 0 && this.wait === 0 && n > 0) {
      for (let k = 0; k < 2 && this.due < 0; k++) {
        const c = s.calls[(this.turn + k) % 2];
        if (!c || c.kind !== 'answer' || !this.cue(c.trigger, past[n], past[n - 1])) continue;
        if ((this.fails[c.id] ?? 0) >= 3 && this.rnd(100) < 60) { this.wait = 40; continue; }          // he's wise to it: call it less
        this.due = s.tick + (this.bot === 'late' ? 14 + this.rnd(52) : 0); this.dueId = c.id; this.turn += k + 1;
      }
    }
    if (this.due < 0 || s.tick < this.due) return null;
    this.lastId = this.dueId; this.due = -1; this.wait = 170 + this.rnd(110);
    return this.lastId;
  }

  /** What came of it. */
  saw(ev: Ev[]): void {
    for (const e of ev) {
      if (e.k === 'throw' && e.f === 1) this.punches++;
      if (e.k === 'payoff') this.fails[this.lastId] = 0;
      if (e.k === 'primeEnd' || e.k === 'answerFail') this.fails[this.lastId] = (this.fails[this.lastId] ?? 0) + 1;
    }
  }
}
