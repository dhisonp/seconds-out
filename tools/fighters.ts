// Does the eye still matter whoever you bring? Random fighters of every weight, half with a flaw, silent against well called.
// node tools/fighters.ts [fights per cell] [--amateur] [--write]
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { fightSetup, OPPONENTS, preset, type MyFighter } from '../src/sim/build.ts';
import { BUILDER, HABITS } from '../src/sim/config.ts';
import { C } from '../src/career/data.ts';
import type { Stat, WeightId } from '../src/sim/types.ts';
import { campFor, play, type BotId } from './bots.ts';

interface Job { k: number; opp: number; weight: WeightId; flaw: boolean; bot: BotId; from: number; n: number; amateur: boolean }
/** Points thrown at skills at random, as "Surprise me" does. */
function someone(seed: number, weight: WeightId, flaw: boolean): MyFighter {
  let r = seed >>> 0; const roll = (n: number): number => { r = (Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return (r >>> 8) % n; };
  const p = preset(); const points = Object.fromEntries((BUILDER.stats as Stat[]).map((s) => [s, 0])) as Record<Stat, number>;
  for (let left = BUILDER.points + (flaw ? BUILDER.flawPoints : 0); left > 0;) { const s = BUILDER.stats[roll(6)] as Stat; if (points[s] < BUILDER.maxPer) { points[s]++; left--; } }
  const t = HABITS.table[roll(HABITS.table.length)];
  return { ...p, weight, points, flaw: flaw ? { trigger: t.trigger, behavior: t.behavior } : null, chinSeed: seed };
}
if (!isMainThread) parentPort!.on('message', (j: Job) => {
  let w = 0; let stopped = 0;
  for (let n = j.from; n < j.from + j.n; n++) { const seed = 3000000 + n * 101; const long = fightSetup(seed, someone(seed * 31 + 7, j.weight, j.flaw), j.opp, campFor(j.bot, j.opp)); const r = play(j.bot, j.opp, seed, undefined, j.amateur ? { ...long, ...C.bout } : long).end.result!; if (r.winner === 0) w++; if (r.winner === 1 && r.method !== 'DEC') stopped++; }
  parentPort!.postMessage({ k: j.k, w, stopped });
});
else {
  const N = Math.ceil(Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 200) / 50) * 50; const cells: { opp: number; weight: WeightId; flaw: boolean; bot: BotId; n: number; w: number; stopped: number }[] = [];
  for (let opp = 0; opp < 3; opp++) for (const weight of ['light', 'middle', 'heavy'] as WeightId[]) for (const flaw of [false, true]) for (const bot of ['silent', 'good'] as BotId[]) cells.push({ opp, weight, flaw, bot, n: N, w: 0, stopped: 0 });
  const jobs: Job[] = cells.flatMap((c, k) => Array.from({ length: N / 50 }, (_, i) => ({ ...c, k, from: i * 50, n: 50, amateur: process.argv.includes('--amateur') }))); let left = jobs.length;
  for (let i = 0; i < cpus().length; i++) {
    const w = new Worker(new URL(import.meta.url)); const feed = (): void => { const j = jobs.shift(); if (j) w.postMessage(j); };
    w.on('message', (m: { k: number; w: number; stopped: number }) => {
      cells[m.k].w += m.w; cells[m.k].stopped += m.stopped; if (--left) return feed();
      const pc = (v: number): string => `${(v * 100 / N).toFixed(0)}%`.padStart(4);
      for (let c = 0; c < cells.length; c += 2) { const [a, b] = [cells[c], cells[c + 1]]; console.log(`${OPPONENTS[a.opp].name.padEnd(13)} ${a.weight.padEnd(7)} ${a.flaw ? 'flaw   ' : 'no flaw'} | silent wins ${pc(a.w)} stopped ${pc(a.stopped)} | well called wins ${pc(b.w)} stopped ${pc(b.stopped)}`); }
      if (process.argv.includes('--write')) writeFileSync('data/fighter-results.json', JSON.stringify(cells, null, 1) + '\n'); process.exit(0);
    }); feed();
  }
}
