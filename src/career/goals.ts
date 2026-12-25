// What there is to aim at, in the order a new gym usually gets there. Each pays once.
import { C } from './data.ts';
import { place } from './week.ts';
import type { Career } from './types.ts';

const DONE: Record<string, (c: Career) => boolean> = {
  bout: (c) => c.men.some((m) => m.bout || m.past.length),
  note: (c) => Object.values(c.files).some((f) => f.notes.length > 0),
  win: (c) => c.men.some((m) => m.past.some((p) => p.won > 0)),
  three: (c) => c.open,
  second: (c) => c.men.length > 1,
  ranked: (c) => c.men.some((m) => m.past.length > 0 && place(c, m.id, m.weight) <= C.ladder.ranked),
  cup: (c) => c.cups.length > 0,
  champ: (c) => c.belts > 0,
};
export const GOALS = C.goals;
/** The first thing not done yet. */
export const nextGoal = (c: Career): string => GOALS.find((g) => !c.goals.includes(g.id))?.id ?? '';
export function checkGoals(c: Career): void {
  for (const g of GOALS) if (!c.goals.includes(g.id) && DONE[g.id](c)) { c.goals.push(g.id); c.money += g.money; c.news.push({ k: 'goal', id: g.id, n: g.money }); }
}
