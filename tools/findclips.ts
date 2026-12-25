// Picks three tape clips per opponent from real engine footage and writes data/clips.json.
// Every clip is only (seed, first tick, length): the game re-runs the engine to show it.
import { writeFileSync } from 'node:fs';
import { create, step } from '../src/sim/engine.ts';
import { OPPONENTS, tapeSetup } from '../src/sim/build.ts';

interface Hit { t: number; key: string; trigger: string; shown: string }
interface Win { seed: number; from: number; len: number; hits: Hit[] }
const SEEDS = 260;
const out: Record<string, { seed: number; from: number; len: number }[]> = {};

OPPONENTS.forEach((o, oi) => {
  const wins: Win[] = [];
  for (let n = 0; n < SEEDS; n++) {
    const seed = 40000 + oi * 1000 + n;
    const setup = tapeSetup(seed, oi);
    const s = create(setup);
    const hits: Hit[] = [];
    const calm: number[] = [];
    while (s.tick < 2600) {
      for (const e of step(s, setup)) if (e.k === 'trigger' && e.f === 1) hits.push({ t: s.tick, key: `${e.trigger}:${e.behavior}`, trigger: e.trigger, shown: e.behavior });
      if (s.tick % 40 === 0 && s.f[1].act === 'guard' && s.f[0].act === 'guard' && !s.f[1].flaw) calm.push(s.tick);
    }
    for (const from of calm) if (from > 60 && from < 1500) for (const len of [780, 960, 1140]) {
      wins.push({ seed, from, len, hits: hits.filter((h) => h.t >= from + 15 && h.t < from + len - 60) });
    }
  }
  const real = o.habits.map((h) => `${h.trigger}:${h.behavior}`);
  const noise = o.noise.map((h) => `${h.trigger}:${h.behavior}`);
  const want = [3, 2];           // showings of each real habit we'd like per clip
  const score = (three: Win[]): number => {
    let v = 0;
    const all = three.flatMap((w) => w.hits);
    real.forEach((k) => {
      const per = three.map((w) => w.hits.filter((h) => h.key === k).length);
      const tot = per.reduce((a, b) => a + b, 0);
      const trig = all.filter((h) => h.trigger === k.split(':')[0]).length;
      const rate = tot / Math.max(1, trig);
      v += per.filter((x) => x >= 1).length * 8 + Math.min(tot, 8) * 3;
      v -= Math.abs(rate - 0.7) * 50;                     // honest about how often it shows
      if (trig - tot < 1) v -= 12;                       // he has to do it right at least once
    });
    // Noise shows up, but only once each.
    const seen = noise.map((k) => all.filter((h) => h.key === k).length);
    seen.forEach((x) => { v += x === 1 ? 14 : x === 0 ? 0 : -16 * x; });
    if (new Set(three.map((w) => w.seed)).size < 3) v -= 40;
    v -= three.reduce((a, w) => a + w.len, 0) / 300;
    return v;
  };
  // Seeded shuffle search. Good enough, and repeatable.
  let r = 12345 + oi;
  const rnd = (n: number): number => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return (r >>> 8) % n; };
  const good = wins.filter((w) => w.hits.some((h) => h.key === real[0]) || w.hits.some((h) => h.key === real[1]));
  let best: Win[] = []; let bs = -1e9;
  for (let k = 0; k < 60; k++) {
    let cur = [good[rnd(good.length)], good[rnd(good.length)], good[rnd(good.length)]];
    let cs = score(cur);
    for (let i = 0; i < 1500; i++) {
      const nx = cur.slice(); nx[rnd(3)] = good[rnd(good.length)];
      const ns = score(nx);
      if (ns > cs) { cur = nx; cs = ns; }
    }
    if (cs > bs) { bs = cs; best = cur; }
  }
  void want;
  out[o.id] = best.map((w) => ({ seed: w.seed, from: w.from, len: w.len }));
  const all = best.flatMap((w) => w.hits);
  const tally: Record<string, number> = {};
  for (const h of all) { const k = `${h.trigger} -> ${h.shown || '(clean)'}`; tally[k] = (tally[k] ?? 0) + 1; }
  console.log(o.name, 'score', bs.toFixed(1), best.map((w) => `${w.seed}@${w.from}+${(w.len / 60).toFixed(0)}s`).join('  '));
  best.forEach((w, i) => console.log('  clip', i + 1, w.hits.map((h) => h.trigger + (h.shown ? '=' + h.shown : '')).join(' ')));
  console.log('  total', tally);
});
writeFileSync('data/clips.json', JSON.stringify(out, null, 2) + '\n');
