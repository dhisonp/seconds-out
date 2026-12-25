// Stand-in players. They see only what's on the screen, a human beat late, and press the same buttons.
import { create, gap, step } from '../src/sim/engine.ts';
import { fightSetup, OPPONENTS, preset, type Camp } from '../src/sim/build.ts';
import { next } from '../src/sim/math.ts';
import type { Behavior, CallSpec, Ev, Fight, FightSetup, Input, Trigger } from '../src/sim/types.ts';

export type BotId = 'silent' | 'random' | 'late' | 'good' | 'wrong';
/** What a person can see: his posture and his hands. Never the engine's plans, odds or trust. */
interface Seen { act: string; punches: number; gap: number; mine: string; hurt: boolean; phase: string; quiet: number }
export interface Play { setup: FightSetup; inputs: Input[]; end: Fight; calls: number; payoffs: number }

const REACT = 15;        // ticks between seeing and pressing: a quarter of a second
const drilled = (list: { trigger: Trigger; behavior: Behavior }[]): Camp => ({
  calls: list.slice(0, 2).map((h, i): CallSpec => ({ id: `c${i}`, kind: 'answer', trigger: h.trigger, behavior: h.behavior, drilled: true })),
  conditioning: false, defense: false, flaw: false,
});

export function campFor(bot: BotId, opp: number): Camp {
  const o = OPPONENTS[opp];
  if (bot !== 'wrong') return drilled(o.habits);
  // The two false patterns he'd most likely have written down. With only one, the second is a plausible guess.
  const noise = o.noise.slice(0, 2);
  if (noise.length < 2) noise.push({ trigger: 'cross', behavior: 'pullRight', rate: 0 });
  return drilled(noise);
}

export function play(bot: BotId, opp: number, seed: number, onTick?: (s: Fight, ev: Ev[]) => void, setup = fightSetup(seed, { ...preset(), chinSeed: seed * 31 + 7 }, opp, campFor(bot, opp))): Play {
  const s = create(setup);
  const inputs: Input[] = [];
  let r = (seed ^ 0x5bd1e995) >>> 0;
  const rnd = (n: number): number => { const [v, st] = next(r); r = st; return v % n; };
  const past: Seen[] = [];
  let wait = 60 + rnd(120); let due = -1; let dueId = ''; let calls = 0; let payoffs = 0; let turn = 0; let cold = 0;
  let punches = 0; let quiet = 0;
  const fails: Record<string, number> = {};
  let lastId = '';

  const look = (): void => {
    const o = s.f[1];
    if (o.act === 'guard' || o.act === 'set') punches = 0;
    quiet = o.act === 'punch' ? 0 : quiet + 1;
    past.push({ act: o.act, punches, gap: gap(s), mine: s.f[0].act, hurt: o.hurt > 0, phase: s.phase, quiet });
  };
  /** Is the moment before this trigger on the screen? */
  const cue = (t: Trigger, a: Seen, b: Seen): boolean => {
    if (t === 'jab' || t === 'cross') return a.act === 'set' && b.act !== 'set';                  // he sinks and feels for range
    if (t === 'flurry') return a.punches >= 3 && b.punches < 3;                                    // he's letting them go
    if (t === 'reset') return a.act === 'punch' && a.punches >= 1 && b.punches < 1;                // he's in; he'll come out
    if (t === 'pressure') return a.act !== 'punch' && b.act === 'punch' && a.gap < 1700;             // he's just finished; walk him down
    return a.act === 'guard' && a.quiet >= 50 && b.quiet < 50 && a.gap < 1700;           // slip: he's settled again; show him a jab
  };

  while (s.phase !== 'over' && s.tick < 60000) {
    const now: Input[] = [];
    if (s.phase === 'corner') {
      const c = s.corner!;
      // Everyone does the same sensible corner work, so only the calls differ.
      if (c.t === 60) now.push({ t: s.tick, k: 'corner', act: 'breathe' });
      if (c.t === 90) now.push({ t: s.tick, k: 'corner', act: 'treat' });
      if (c.t === 120) now.push({ t: s.tick, k: 'bell' });
      past.length = 0; due = -1; wait = 60;
    } else if (s.phase === 'fight' && bot !== 'silent') {
      look();
      if (wait > 0) wait--;
      if (bot === 'random') {
        if (wait === 0) { const all = ['body', 'guard', 'angle', 'go', 'c0', 'c1']; now.push({ t: s.tick, k: 'call', id: all[rnd(6)] }); wait = 130 + rnd(260); }
      } else {
        const n = past.length - 1 - REACT - rnd(5);
        if (due < 0 && wait === 0 && n > 0) {
          for (let k = 0; k < 2 && due < 0; k++) {
            const c = s.calls[(turn + k) % 2];
            if (c.kind !== 'answer' || !cue(c.trigger, past[n], past[n - 1])) continue;
            if ((fails[c.id] ?? 0) >= 3 && rnd(100) < 60) { wait = 40; continue; }                   // he's wise to it: call it less
            due = s.tick + (bot === 'late' ? 14 + rnd(52) : 0); dueId = c.id; turn += k + 1;
          }
        }
        if (due >= 0 && s.tick >= due) { now.push({ t: s.tick, k: 'call', id: dueId }); lastId = dueId; due = -1; wait = 170 + rnd(110) + cold; }
      }
    }
    calls += now.filter((x) => x.k === 'call').length;
    inputs.push(...now);
    const ev = step(s, setup, now);
    for (const e of ev) {
      if (e.k === 'throw' && e.f === 1) punches++;
      if (e.k === 'payoff') { payoffs++; fails[lastId] = 0; cold = 0; }
      if (e.k === 'primeEnd' || e.k === 'answerFail') { fails[lastId] = (fails[lastId] ?? 0) + 1; }
    }
    onTick?.(s, ev);
  }
  return { setup, inputs, end: s, calls, payoffs };
}
