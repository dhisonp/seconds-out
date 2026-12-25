// Records twenty whole fights with a running checksum every 500 ticks. A port of the engine is right when it reproduces every one.
// node tools/golden.ts   rewrites tests/golden.json. Only do that when the engine or its numbers were meant to change.
import { writeFileSync } from 'node:fs';
import { checksum, replay } from '../src/sim/engine.ts';
import type { FightSetup, Input } from '../src/sim/types.ts';
import { play, type BotId } from './bots.ts';

export interface Golden { name: string; setup: FightSetup; inputs: Input[]; sums: number[]; ticks: number; result: unknown }
export function sums(setup: FightSetup, inputs: Input[]): { sums: number[]; ticks: number; result: unknown } {
  let h = 0x811c9dc5; const out: number[] = [];
  const end = replay(setup, inputs, 60000, (s) => { h = checksum(h, s); if (s.tick % 500 === 0) out.push(h); });
  return { sums: [...out, h], ticks: end.tick, result: end.result };
}
if (import.meta.main) {
  const bots: BotId[] = ['silent', 'random', 'late', 'good', 'wrong', 'good', 'random'];
  const list: Golden[] = [];
  for (let i = 0; i < 20; i++) {
    const bot = bots[i % bots.length]; const opp = i % 3; const p = play(bot, opp, 7000 + i * 131);
    // One of them ends with the towel, so that path is covered too.
    const inputs = i === 19 ? [...p.inputs.filter((x) => x.t < 5000), { t: 5000, k: 'towel' } as Input] : p.inputs;
    list.push({ name: `${String(i + 1).padStart(2, '0')} opponent ${opp + 1}, ${i === 19 ? 'towel' : bot}`, setup: p.setup, inputs, ...sums(p.setup, inputs) });
  }
  writeFileSync('tests/golden.json', `[\n${list.map((g) => JSON.stringify(g)).join(',\n')}\n]\n`);
  for (const g of list) console.log(g.name.padEnd(28), g.ticks, JSON.stringify(g.result), g.sums.at(-1));
}
