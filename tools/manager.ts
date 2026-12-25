// Stand-in managers. They play whole careers through the same rules the screens use, to see which kinds of care pay.
// node tools/manager.ts [careers] [weeks] [profile,profile]
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { preset } from '../src/sim/build.ts';
import { create, step } from '../src/sim/engine.ts';
import { next } from '../src/sim/math.ts';
import type { FightSetup, Input } from '../src/sim/types.ts';
import { C } from '../src/career/data.ts';
import { act, type Action } from '../src/career/act.ts';
import { carries, nightSetup, poundsOver, waltCorner, type Payday } from '../src/career/night.ts';
import { canEnter, file, man, newCareer, place, showReady } from '../src/career/week.ts';
import type { Boxer, Career } from '../src/career/types.ts';
import { Player } from './player.ts';

/** What each stand-in bothers with. */
interface Profile { weeks: boolean; tape: boolean; drill: boolean; corner: boolean; note: string }
export const PROFILES: Record<string, Profile> = {
  sleepwalker: { weeks: false, tape: false, drill: false, corner: false, note: 'Signs whoever rings, same roadwork every week, stays home on fight night' },
  ringside:    { weeks: false, tape: true,  drill: false, corner: true,  note: 'Watches the tape and calls the fight well, but ignores the gym' },
  trainer:     { weeks: true,  tape: false, drill: false, corner: false, note: 'Runs good weeks. Never watches tape. Walt takes the corner' },
  manager:     { weeks: true,  tape: true,  drill: true,  corner: false, note: 'Good weeks, tape, pads and his man\'s own faults. Walt takes the corner' },
  complete:    { weeks: true,  tape: true,  drill: true,  corner: true,  note: 'All of that, and calls the fight well himself' },
};

function plan(m: Boxer): Boxer['work'] {
  const w = m.bout?.weeks ?? 9;
  if (m.fresh < 40) return 'rest';
  if (w === 1) return m.over > 1 && m.weight !== 'heavy' ? 'road' : 'rest';                 // last week: let him come back up
  if (m.over > w * 2 && m.weight !== 'heavy') return 'road';
  if (m.sharp < 60 && w <= 4) return 'spar';
  const l = (['bags', 'slips', 'spar', 'road'] as const).map((k) => ({ k, room: m.top[C.work[k].main as 'hands'] - m.stats[C.work[k].main as 'hands'] })).sort((a, b) => b.room - a.room); return l[0].k;
}

function run(setup: FightSetup, corner: boolean, seed: number): Input[] {
  const all: Input[] = []; const s = create(setup); const who = corner ? new Player('good', seed) : null;
  while (s.phase !== 'over' && s.tick < 60000) { const now: Input[] = waltCorner(s); const id = who?.look(s); if (id && setup.calls.some((c) => c.id === id)) now.push({ t: s.tick, k: 'call', id }); all.push(...now); const ev = step(s, setup, now); who?.saw(ev); }
  return all;
}

export interface Outcome { champ: number; broke: number; fights: number; won: number; money: number; best: number; weeks: number; avg: number; early: number; earlyWon: number; least: number; at12: number; open: number; members: number; cups: number }
export function career(name: string, seed: number, weeks: number, log?: (a: Action, c: Career) => void): Outcome {
  const P = PROFILES[name]; const c: Career = newCareer(seed, 'Test', { ...preset(), weight: (['light', 'middle', 'heavy'] as const)[seed % 3] }, false); let r = seed ^ 0x2545f491;
  const go = (a: Action): unknown => { const v = act(c, a); log?.(a, c); return v; };
  const rnd = (n: number): number => { const [v, st] = next(r); r = st; return v % n; };
  const o: Outcome = { champ: 0, broke: 0, fights: 0, won: 0, money: 0, best: 13, weeks: 0, avg: 0, early: 0, earlyWon: 0, least: 9999, at12: 0, open: 99, members: 0, cups: 0 };
  // He spots a real habit more often the more reels he's seen. Otherwise he writes down something plausible.
  const study = (m: Boxer): void => {
    const him = c.rivals[m.bout!.rival]; const f = file(c, him.id); while (f.notes.length) go({ k: 'cross', of: 'rival', id: him.id, n: 0 }); const odds = f.met ? 100 : [0, 50, 72, 86][f.reels.length];
    him.habits.forEach((h, i) => { const x = rnd(100) < odds ? h : him.noise[i % him.noise.length]; go({ k: 'write', of: 'rival', id: him.id, trigger: x.trigger, behavior: x.behavior, at: 0 }); });
  };
  while (!c.end && c.week <= weeks) {
    while (c.kids.length && c.men.length < C.start.stable) { if (P.weeks) { const best = c.kids.map((k, i) => ({ i, v: Object.values(k.stats).reduce((a, b) => a + b, 0) + rnd(160) })).sort((a, b) => b.v - a.v)[0].i; go({ k: 'kid', n: best }); } else go({ k: 'kid', n: 0 }); }
    if (c.knock) go({ k: 'door', pick: P.weeks ? 'a' : rnd(2) ? 'a' : 'b' });
    const strength = (m: Boxer): number => Object.values(m.stats).reduce((a, b) => a + b, 0) / 60 + (P.tape ? 8 : 0) + (P.corner ? 4 : 0);
    if (P.weeks) for (const m of c.men) if (canEnter(c, m) && m.fresh > 50 && c.money > 80) go({ k: 'cup', man: m.id });
    for (const m of c.men) if (!m.bout && m.out === 0) {
      let l = c.offers.filter((x) => x.man === m.id); if (!l.length) continue;
      if (P.weeks) {
        // Take the best-placed man he can handle.
        const me = strength(m);
        l = l.filter((x) => { const rv = c.rivals[x.rival]; const him = Object.values(rv.stats).reduce((a, b) => a + b, 0) / 6; return him < me + 5; }).sort((a, b) => place(c, a.rival, m.weight) - place(c, b.rival, m.weight)); if (!l.length) continue;
      }
      go({ k: 'accept', offer: l[0].id });
    }
    if (P.weeks) for (const g of ['bags', 'hats', 'cuts', 'sign', 'canvas', 'speed', 'showers', 'scale'] as const) if (!c.gear.includes(g) && c.money > C.gear[g].cost + 150) { go({ k: 'buy', gear: g }); break; }
    for (const m of c.men) go({ k: 'work', man: m.id, work: P.weeks ? plan(m) : 'road' });
    const byDate = c.men.filter((m) => m.bout).sort((a, b) => a.bout!.weeks - b.bout!.weeks);
    if (P.tape) for (const m of byDate) while (c.evenings > 0 && file(c, m.bout!.rival).reels.length < (P.drill ? 3 : 2)) { if ((go({ k: 'reel', rival: m.bout!.rival }) as number) < 0) break; study(m); }
    if (P.drill) {
      for (const m of byDate) for (const n of file(c, m.bout!.rival).notes) while (c.evenings > 0 && (m.knows[n.behavior] ?? 0) < 3 && go({ k: 'pads', man: m.id, lesson: { k: 'answer', behavior: n.behavior } })) { /* another evening */ }
      for (const m of c.men) { if (c.evenings > 0 && m.watched < 2 && go({ k: 'spar', man: m.id }) && !m.notes.length) for (const f of m.flaws) if (rnd(100) < 60) go({ k: 'write', of: 'man', id: m.id, trigger: f.trigger, behavior: f.behavior, at: m.watched }); if (m.notes.length && c.evenings > 0 && m.flaws.some((f) => f.rate > 20)) go({ k: 'pads', man: m.id, lesson: { k: 'clean', note: m.notes[rnd(m.notes.length)] } }); }
    }
    if (P.weeks) {
      for (const m of c.men) if (m.trust < 450 && c.evenings > 0) go({ k: 'talk', man: m.id });
      if (c.evenings > 0 && showReady(c) && c.money > 150 && c.members > 20) go({ k: 'show' });
      if (c.evenings > 0 && c.members < 30 && c.money > 60) go({ k: 'flyers' });
      if (c.evenings > 0) go({ k: 'class' });
      for (const m of c.men) if (c.evenings > 0 && !m.out) go({ k: 'pads', man: m.id, lesson: { k: 'move' } });
    }
    go({ k: 'end' });
    while (c.nights.length) {
      const m = man(c, c.nights[0]); const how = poundsOver(m) > 0 ? 'sweat' : 'made'; const take = P.tape ? carries(c, m).slice(0, 2) : [];
      const inputs = run(nightSetup(c, m, take, how), P.corner, seed + c.week + o.fights); const pd = (go({ k: 'night', man: m.id, take: take.map((t) => t.id), how, inputs }) as { pay: Payday }).pay; o.fights++; if (pd.won > 0) o.won++; if (o.fights <= 3) { o.early++; if (pd.won > 0) o.earlyWon++; }
    }
    if (c.open) o.open = Math.min(o.open, c.week);
    go({ k: 'monday' });
    o.least = Math.min(o.least, c.money); if (c.week === 12) o.at12 = c.money;
    for (const m of c.men) o.best = Math.min(o.best, place(c, m.id, m.weight));
  }
  o.champ = c.end === 'champ' ? 1 : 0; o.broke = c.end === 'broke' ? 1 : 0; o.money = c.money; o.weeks = c.week; o.members = c.members; o.cups = c.cups.length; const m = c.men[0]; o.avg = m ? Object.values(m.stats).reduce((a, b) => a + b, 0) / 60 : 0;
  return o;
}

if (isMainThread && import.meta.main) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--')); const N = Number(args[0] ?? 200); const W = Number(args[1] ?? 60); const names = args[2]?.split(',') ?? Object.keys(PROFILES); const out: Record<string, unknown> = {};
  const cores = Math.max(1, availableParallelism() - 1); const jobs = names.flatMap((n) => Array.from({ length: cores }, (_, k) => ({ n, k }))); const got: Record<string, Outcome[]> = {};
  await Promise.all(Array.from({ length: cores }, async () => { for (;;) { const j = jobs.shift(); if (!j) return; const l = await new Promise<Outcome[]>((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { ...j, N, W, cores } }); w.on('message', ok); w.on('error', no); }); (got[j.n] ??= []).push(...l); } }));
  for (const n of names) {
    const l = got[n]; const pct = (f: (o: Outcome) => number): number => Math.round(l.reduce((a, o) => a + f(o), 0) / l.length * 1000) / 10; const champs = l.filter((o) => o.champ).map((o) => o.weeks).sort((a, b) => a - b); const opens = l.filter((o) => o.open < 99).map((o) => o.open).sort((a, b) => a - b); const fights = l.reduce((a, o) => a + o.fights, 0);
    const row = { careers: l.length, champ: pct((o) => o.champ), broke: pct((o) => o.broke), champWeek: champs[champs.length >> 1] ?? null, opened: Math.round(opens.length / l.length * 100), openWeek: opens[opens.length >> 1] ?? null, members: Math.round(l.reduce((a, o) => a + o.members, 0) / l.length), cups: Math.round(l.reduce((a, o) => a + o.cups, 0) / l.length * 10) / 10, won: Math.round(l.reduce((a, o) => a + o.won, 0) / fights * 1000) / 10, firstThree: Math.round(l.reduce((a, o) => a + o.earlyWon, 0) / Math.max(1, l.reduce((a, o) => a + o.early, 0)) * 1000) / 10, fights: Math.round(fights / l.length * 10) / 10, money: Math.round(l.reduce((a, o) => a + o.money, 0) / l.length), least: pct((o) => o.least < 0 ? 1 : 0), week12: Math.round(l.reduce((a, o) => a + o.at12, 0) / l.length), best: l.map((o) => o.best).sort((a, b) => a - b)[l.length >> 1], stats: Math.round(l.reduce((a, o) => a + o.avg, 0) / l.length) };
    out[n] = row; console.log(n.padEnd(12), JSON.stringify(row));
  }
  if (process.argv.includes('--save')) writeFileSync('data/manager-results.json', JSON.stringify({ careers: N, weeks: W, results: out }, null, 1) + '\n');
} else if (!isMainThread) {
  const { n, k, N, W, cores } = workerData as { n: string; k: number; N: number; W: number; cores: number }; const l: Outcome[] = [];
  for (let i = k; i < N; i += cores) l.push(career(n, 1000 + i * 37, W));
  parentPort!.postMessage(l);
}
