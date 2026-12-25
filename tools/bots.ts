// Stand-in players. They see only what's on the screen, a human beat late, and press the same buttons.
import { create, step } from '../src/sim/engine.ts';
import { fightSetup, OPPONENTS, preset, type Camp } from '../src/sim/build.ts';
import type { Behavior, CallSpec, Ev, Fight, FightSetup, Input, Trigger } from '../src/sim/types.ts';
import { Player, type BotId } from './player.ts';

export type { BotId } from './player.ts';

export interface Play { setup: FightSetup; inputs: Input[]; end: Fight; calls: number; payoffs: number }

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
  const who = new Player(bot, seed);
  let calls = 0; let payoffs = 0;
  while (s.phase !== 'over' && s.tick < 60000) {
    const now: Input[] = [];
    if (s.phase === 'corner') {
      const c = s.corner!;
      // Everyone does the same sensible corner work, so only the calls differ.
      if (c.t === 60) now.push({ t: s.tick, k: 'corner', act: 'breathe' });
      if (c.t === 90) now.push({ t: s.tick, k: 'corner', act: 'treat' });
      if (c.t === 120) now.push({ t: s.tick, k: 'bell' });
    }
    const id = who.look(s);
    if (id) { now.push({ t: s.tick, k: 'call', id }); calls++; }
    inputs.push(...now);
    const ev = step(s, setup, now);
    who.saw(ev);
    for (const e of ev) if (e.k === 'payoff') payoffs++;
    onTick?.(s, ev);
  }
  return { setup, inputs, end: s, calls, payoffs };
}
