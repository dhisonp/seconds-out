// Choosing footage. A reel is only (seed, first tick, length): the engine runs again to show it.
import { create, step } from '../sim/engine.ts';
import type { FightSetup, Pattern } from '../sim/types.ts';

export interface Reel { seed: number; from: number; len: number }
interface Win extends Reel { hits: { key: string; trigger: string }[] }

/**
 * Picks `count` stretches that show each real habit more than once and each false one about once.
 * Works from a list of patterns so it can judge what's on the film. Same inputs, same reels.
 */
export function findReels(make: (seed: number) => FightSetup, real: Pattern[], noise: Pattern[], seed0: number, count: number, tries: number, lens: number[]): Reel[] {
  const wins: Win[] = [];
  for (let n = 0; n < tries; n++) {
    const seed = (seed0 + n * 7919) >>> 0; const setup = make(seed); const s = create(setup); const hits: { t: number; key: string; trigger: string }[] = []; const calm: number[] = [];
    while (s.tick < 2400) {
      for (const e of step(s, setup)) if (e.k === 'trigger' && e.f === 1) hits.push({ t: s.tick, key: `${e.trigger}:${e.behavior}`, trigger: e.trigger });
      if (s.tick % 60 === 0 && s.f[1].act === 'guard' && s.f[0].act === 'guard' && !s.f[1].flaw) calm.push(s.tick);
    }
    for (const from of calm) if (from > 60 && from < 1300) for (const len of lens) wins.push({ seed, from, len, hits: hits.filter((h) => h.t >= from + 15 && h.t < from + len - 60) });
  }
  const keys = real.map((h) => [`${h.trigger}:${h.behavior}`, h.trigger, h.rate] as const); const odd = noise.map((h) => `${h.trigger}:${h.behavior}`);
  const score = (set: Win[]): number => {
    let v = 0; const all = set.flatMap((w) => w.hits);
    for (const [k, t, rate] of keys) {
      const per = set.map((w) => w.hits.filter((h) => h.key === k).length); const tot = per.reduce((a, b) => a + b, 0); const trig = all.filter((h) => h.trigger === t).length;
      v += per.filter((x) => x > 0).length * 8 + Math.min(tot, count * 3) * 3 - Math.trunc(Math.abs(tot * 100 - trig * rate) * 5 / Math.max(1, trig) / 10); if (trig - tot < 1) v -= 12; if (tot < count) v -= (count - tot) * 16;      // honest about how often, and he has to do it right at least once
    }
    for (const k of odd) { const x = all.filter((h) => h.key === k).length; v += x === 1 ? 8 : x === 0 ? 0 : -12 * x; }
    if (new Set(set.map((w) => w.seed)).size < count) v -= 40;
    return v;
  };
  // Best first pick, then improve one at a time.
  const good = wins.filter((w) => keys.some(([k]) => w.hits.some((h) => h.key === k))); const pool = good.length >= count ? good : wins;
  const rank = (l: Win[], f: (w: Win) => number, n: number): Win[] => l.map((w) => ({ w, v: f(w) })).sort((a, b) => b.v - a.v || a.w.seed - b.w.seed || a.w.from - b.w.from).slice(0, n).map((x) => x.w);
  // The best all round, plus the best for each habit, so a rare one isn't crowded out.
  const one = [...new Set(rank(pool, (w) => score([w]), 36).concat(...keys.map(([k]) => rank(pool, (w) => w.hits.filter((h) => h.key === k).length * 100 + score([w]), 16))))];
  let set = one.slice(0, count); let best = score(set);
  for (let pass = 0; pass < 4; pass++) { let moved = false; for (let i = 0; i < count; i++) for (const w of one) { const nx = set.slice(); nx[i] = w; const v = score(nx); if (v > best) { best = v; set = nx; moved = true; } } if (!moved) break; }
  return set.map(({ seed, from, len }) => ({ seed, from, len }));
}
