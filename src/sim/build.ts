// Turns choices and data files into engine setups. Still pure data.
import opponents from '../../data/opponents.json' with { type: 'json' };
import { BUILDER, HABITS } from './config.ts';
import { next } from './math.ts';
import type { Behavior, CallSpec, Combo, FighterSetup, FightSetup, Pattern, PunchSpec, Stat, Style, Trigger, WeightId } from './types.ts';

/** Everything about how a boxer looks. The optional parts are the finer points the builder offers. */
export interface Look {
  trunks: string; trim: string; gloves: string; skin: string; hair: string; hairColor: string; build: string; beard: string; boots: string;
  vest?: string; vestTrim?: string; cut?: string; height?: string; arms?: string; nose?: string; brows?: string; mark?: string; guard?: string;
}
interface RawStyle extends Omit<Style, 'combos'> { combos: { w: number; c: string }[] }
export interface OpponentData extends Omit<FighterSetup, 'style'> { id: string; nick: string; tag: string; style: RawStyle; look: Look }

/** "1 2 3b" -> punches; b = to the body. */
export const parseCombo = (c: string): PunchSpec[] => c.split(' ').map((x) => ({ p: Number(x[0]), body: x.endsWith('b') }));
const style = (r: RawStyle): Style => ({ ...r, combos: r.combos.map((c): Combo => ({ w: c.w, seq: parseCombo(c.c) })) });

export const OPPONENTS = opponents.list as unknown as OpponentData[];
export const PARTNER = opponents.partner as unknown as OpponentData;

export const toSetup = (o: OpponentData): FighterSetup => ({
  name: o.name, stats: o.stats, chin: o.chin, style: style(o.style), habits: o.habits, noise: o.noise, adapt: o.adapt, exploit: o.exploit,
});

export interface MyFighter {
  name: string; weight: WeightId; points: Record<Stat, number>; flaw: { trigger: Trigger; behavior: Behavior } | null; look: Look; chinSeed: number;
  /** Who he is outside the ring. Left out, he's nobody in particular. */
  nick?: string; age?: number; home?: string; job?: string; drive?: string; temper?: string; style?: string; combo?: string; cheer?: string;
}

export const preset = (): MyFighter => ({ ...(BUILDER.preset as unknown as Omit<MyFighter, 'chinSeed'>), chinSeed: 7 });

/** One of your own boxing styles, by name. */
export const myStyle = (id = 'boxer'): Style => style(((BUILDER.styles as unknown as Record<string, RawStyle>)[id] ?? BUILDER.style) as RawStyle);

export function mySetup(m: MyFighter, flawWork = false, flawWorkRate = 25): FighterSetup {
  const stats = {} as Record<Stat, number>;
  for (const k of BUILDER.stats as Stat[]) stats[k] = BUILDER.base + m.points[k] * BUILDER.perPoint;
  const [v] = next(m.chinSeed);
  const flaw: Pattern[] = m.flaw ? [{ ...m.flaw, rate: flawWork ? flawWorkRate : BUILDER.flawRate }] : [];
  return {
    name: m.name, stats, chin: BUILDER.chinMin + (v % BUILDER.chinSpan), style: myStyle(m.style),
    habits: flaw, noise: [], adapt: { after: 99, toRate: 60, fakeRate: 0 }, exploit: 0,
  };
}

export interface Camp { calls: CallSpec[]; conditioning: boolean; defense: boolean; flaw: boolean }

export const fightSetup = (seed: number, me: MyFighter, oppIndex: number, camp: Camp): FightSetup => ({
  seed, weight: me.weight, rounds: 4, me: mySetup(me, camp.flaw), opp: toSetup(OPPONENTS[oppIndex]),
  calls: camp.calls, conditioning: camp.conditioning, defense: camp.defense, tape: false,
});

export const tapeSetup = (seed: number, oppIndex: number): FightSetup => ({
  seed, weight: 'middle', rounds: 4, me: toSetup(PARTNER), opp: toSetup(OPPONENTS[oppIndex]),
  calls: [], conditioning: false, defense: false, tape: true,
});

export const isRealHabit = (oppIndex: number, t: Trigger, b: Behavior): boolean =>
  OPPONENTS[oppIndex].habits.some((h) => h.trigger === t && h.behavior === b);
export const isTableHabit = (t: Trigger, b: Behavior): boolean => HABITS.table.some((h) => h.trigger === t && h.behavior === b);
