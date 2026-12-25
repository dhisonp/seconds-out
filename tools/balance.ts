// Does the player's eye matter? node tools/balance.ts [fights] [--opp=2] [--bot=good] [--from=50000] [--amateur] [--write]
// --amateur measures the three-round bouts the career plays; without it, the longer ones the fight was tuned on.
// Runs every (opponent, player) case on all cores.
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { fightSetup, OPPONENTS, preset } from '../src/sim/build.ts';
import { C } from '../src/career/data.ts';
import { campFor, play, type BotId } from './bots.ts';

interface Job { opp: number; bot: BotId; from: number; n: number; amateur: boolean }
export interface Row { opp: number; bot: BotId; n: number; w: number; l: number; d: number; ko: number; kod: number; calls: number; pay: number; kds: number; kdme: number; thrown: number; heard: number; deaf: number; went: number; dry: number; bait: number; fail: number; land0: number; land1: number }
const zero = (opp: number, bot: BotId): Row => ({ opp, bot, n: 0, w: 0, l: 0, d: 0, ko: 0, kod: 0, calls: 0, pay: 0, kds: 0, kdme: 0, thrown: 0, heard: 0, deaf: 0, went: 0, dry: 0, bait: 0, fail: 0, land0: 0, land1: 0 });

function work(j: Job): Row {
  const r = zero(j.opp, j.bot);
  for (let n = j.from; n < j.from + j.n; n++) {
    const seed = 100000 + n * 101; const long = fightSetup(seed, { ...preset(), chinSeed: seed * 31 + 7 }, j.opp, campFor(j.bot, j.opp));
    const setup = j.amateur ? { ...long, ...C.bout } : long;
    const p = play(j.bot, j.opp, seed, (_s, ev) => {
      for (const e of ev) {
        if (e.k === 'heard') { if (e.ok) r.heard++; else r.deaf++; }
        if (e.k === 'answer' && e.f === 0) r.went++;
        if (e.k === 'primeEnd') r.dry++;
        if (e.k === 'answerFail' && e.f === 0) { if (e.baited) r.bait++; else r.fail++; }
      }
    }, setup);
    const res = p.end.result!;
    r.n++;
    if (res.winner === 0) r.w++; else if (res.winner === 1) r.l++; else r.d++;
    if (res.winner === 0 && res.method !== 'DEC') r.ko++;
    if (res.winner === 1 && res.method !== 'DEC') r.kod++;
    r.calls += p.calls; r.pay += p.payoffs; r.kds += p.end.f[1].kds; r.kdme += p.end.f[0].kds;
    r.thrown += p.end.f[0].thrown + p.end.f[1].thrown; r.land0 += p.end.f[0].landed; r.land1 += p.end.f[1].landed;
  }
  return r;
}

if (!isMainThread) parentPort!.on('message', (j: Job) => parentPort!.postMessage(work(j)));
else {
  void workerData;
  const N = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 200);
  const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
  const START = Number(arg('from') ?? 0);          // which fights: --from=50000 gives ones nobody tuned against
  const names: Record<BotId, string> = { silent: 'Says nothing', random: 'Calls at random', late: 'Right habit, poor timing', good: 'Right habit, good timing', wrong: 'Wrong habit, good timing' };
  const jobs: Job[] = [];
  const rows = new Map<string, Row>();
  for (let o = 0; o < 3; o++) if (!arg('opp') || Number(arg('opp')) === o + 1) for (const b of Object.keys(names) as BotId[]) if (!arg('bot') || arg('bot') === b) {
    rows.set(`${o}${b}`, zero(o, b));
    for (let f = 0; f < N; f += 50) jobs.push({ opp: o, bot: b, from: START + f, n: Math.min(50, N - f), amateur: process.argv.includes('--amateur') });
  }
  let left = jobs.length;
  const done = (): void => {
    for (const r of rows.values()) {
      const q = (v: number): string => (v * 100 / r.n).toFixed(0).padStart(3); const a = (v: number): string => (v / r.n).toFixed(1).padStart(5);
      console.log(`${OPPONENTS[r.opp].name.padEnd(13)}${names[r.bot].padEnd(25)} W${q(r.w)} L${q(r.l)} D${q(r.d)} | stops${q(r.ko)} stopped${q(r.kod)} | calls${a(r.calls)} deaf${a(r.deaf)} went${a(r.went)} dry${a(r.dry)} pay${a(r.pay)} fail${a(r.fail)} bait${a(r.bait)} | kd${a(r.kds)}${a(r.kdme)} land${a(r.land0)}${a(r.land1)} thr${a(r.thrown)}`);
    }
    if (process.argv.includes('--write')) writeFileSync('data/balance-results.json', JSON.stringify([...rows.values()], null, 1) + '\n');
    process.exit(0);
  };
  for (let i = 0; i < Math.min(cpus().length, jobs.length); i++) {
    const w = new Worker(new URL(import.meta.url));
    w.on('message', (m: Row) => { const r = rows.get(`${m.opp}${m.bot}`)!; for (const k of Object.keys(m) as (keyof Row)[]) if (k !== 'opp' && k !== 'bot') r[k] += m[k]; if (--left === 0) done(); else feed(); });
    const feed = (): void => { const j = jobs.shift(); if (j) w.postMessage(j); };
    feed();
  }
}
