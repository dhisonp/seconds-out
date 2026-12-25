// Records whole careers as a seed, a first man and a list of actions, with a mark for every week. A port must match them.
import { writeFileSync } from 'node:fs';
import { act, mark, type Action } from '../src/career/act.ts';
import { newCareer } from '../src/career/week.ts';
import { preset, type MyFighter } from '../src/sim/build.ts';
import { career } from './manager.ts';

export interface GoldenCareer { name: string; seed: number; gym: string; me: MyFighter; made: boolean; actions: Action[]; marks: number[]; result: [number, number, string] }
if (import.meta.main) {
  const list: GoldenCareer[] = [];
  for (const [who, seed, weeks] of [['sleepwalker', 301, 12], ['ringside', 302, 12], ['trainer', 303, 16], ['manager', 304, 20], ['complete', 305, 20], ['complete', 306, 16]] as [string, number, number][]) {
    const actions: Action[] = []; career(who, seed, weeks, (a) => actions.push(a)); const me = { ...preset(), weight: (['light', 'middle', 'heavy'] as const)[seed % 3] };
    const c = newCareer(seed, 'Test', me, false); const marks: number[] = []; for (const a of actions) { act(c, a); if (a.k === 'end' || a.k === 'monday') marks.push(mark(c)); }
    list.push({ name: `${who} ${seed}`, seed, gym: 'Test', me, made: false, actions, marks, result: [c.week, c.money, c.end] }); console.log(who, seed, c.week, c.money, c.men.map((m) => `${m.name} ${m.rec.w}-${m.rec.l}-${m.rec.d}`).join(', '));
  }
  writeFileSync('tests/golden-careers.json', `[\n${list.map((g) => JSON.stringify(g)).join(',\n')}\n]\n`);
}
