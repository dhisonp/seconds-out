// Making people: the men on the ladder, and the kids who walk in off the street.
import { OPPONENTS, parseCombo, toSetup, type Look, type MyFighter } from '../sim/build.ts';
import { BUILDER, HABITS } from '../sim/config.ts';
import { clamp, idiv, next } from '../sim/math.ts';
import type { Behavior, FighterSetup, Pattern, Stat, Stats, Style, Trigger, WeightId } from '../sim/types.ts';
import { C, PEOPLE } from './data.ts';
import type { Boxer, Career, Record3, Rival } from './types.ts';

export const STATS = BUILDER.stats as Stat[];
export const WEIGHTS: WeightId[] = ['light', 'middle', 'heavy'];

/** The one source of chance out here. */
export function roll(c: { rng: number }, n: number): number { const [v, st] = next(c.rng); c.rng = st; return v % n; }
const pick = <T>(c: { rng: number }, l: readonly T[]): T => l[roll(c, l.length)];
export const between = (c: { rng: number }, [a, b]: number[]): number => a + roll(c, b - a + 1);

const styleOf = (id: string): Style => { const { combos, range, tempo, cue, slip, counter, press, body } = PEOPLE.styles[id]; return { range, tempo, cue, slip, counter, press, body, combos: combos.map((c) => ({ w: c.w, seq: parseCombo(c.c) })) }; };
const TABLE = HABITS.table;

function lookOf(c: Career, not?: string): Look {
  let trunks = pick(c, PEOPLE.trunks); if (trunks === not) trunks = pick(c, PEOPLE.trunks.filter((t) => t !== not));
  let trim = pick(c, PEOPLE.trims); if (trim === trunks) trim = trunks === 'white' ? 'red' : 'white';
  return {
    trunks, trim, gloves: pick(c, PEOPLE.gloveCols), skin: pick(c, PEOPLE.skins), hair: pick(c, PEOPLE.hairs), hairColor: pick(c, PEOPLE.hairColors), build: pick(c, PEOPLE.builds),
    beard: roll(c, 100) < 35 ? pick(c, PEOPLE.beards) : '', boots: roll(c, 100) < 60 ? 'white' : 'black', vest: trunks, vestTrim: trim, cut: pick(c, PEOPLE.cuts),
    height: pick(c, PEOPLE.heights), arms: pick(c, PEOPLE.arms), nose: pick(c, PEOPLE.noses), brows: pick(c, PEOPLE.browsets), mark: roll(c, 100) < 20 ? pick(c, PEOPLE.faceMarks) : 'none', guard: trunks,
  };
}
/** Nobody at the door looks like anyone already in the gym. */
function freshLook(c: Career, not?: string): Look {
  let l = lookOf(c, not); for (let i = 0; i < 6 && [...c.men, ...c.kids].some((m) => m.look.skin === l.skin && (m.look.hair === l.hair || m.look.beard === l.beard)); i++) l = lookOf(c, not); return l;
}
/** Stats around a middle, some up, some down, adding up to the same man overall. */
function around(c: Career, mid: number, spread: number): Stats {
  const s = {} as Stats; let sum = 0;
  for (const k of STATS) { s[k] = mid + roll(c, spread * 2 + 1) - spread; sum += s[k]; }
  const off = idiv(sum - mid * STATS.length, STATS.length); for (const k of STATS) s[k] -= off;
  return s;
}
const mean = (s: Stats): number => idiv(STATS.reduce((a, k) => a + s[k], 0), STATS.length);
const recordFor = (c: Career, level: number): Record3 => { const n = 6 + level * 2 + roll(c, 6); const w = idiv(n * (38 + level * 4), 100); const d = roll(c, 3); return { w, l: Math.max(0, n - w - d), d, ko: idiv(w * (20 + roll(c, 35)), 100) }; };
const adaptFor = (level: number): Rival['adapt'] => { const a = C.ladder.adapt.find((x) => level <= x.upTo)!; return { after: a.after, toRate: a.toRate, fakeRate: a.fakeRate }; };

/** Level 0 is the worst man for hire; the top level is the champion. */
export function makeRival(c: Career, weight: WeightId, level: number, taken: Set<string>): Rival {
  const L = C.ladder;
  const fresh = (list: string[]): string => { const left = list.filter((n) => !taken.has(n)); const n = pick(c, left.length ? left : list); taken.add(n); return n; };
  const kind = pick(c, Object.keys(PEOPLE.styles)); const st = PEOPLE.styles[kind];
  // Two real habits with different triggers, both ones his style shows often. Then a few things he does once in a while.
  const can = TABLE.filter((h) => st.can.includes(h.trigger)); const a = pick(c, can); const b = pick(c, can.filter((h) => h.trigger !== a.trigger));
  const rest = TABLE.filter((h) => h !== a && h !== b && h.behavior !== a.behavior && h.behavior !== b.behavior);
  const noise: Pattern[] = []; const n = L.noise[Math.min(level, L.noise.length - 1)];
  while (noise.length < n && rest.length) { const h = rest.splice(roll(c, rest.length), 1)[0]; noise.push({ trigger: h.trigger, behavior: h.behavior, rate: L.false }); }
  return {
    id: `r${c.next++}`, name: fresh(PEOPLE.names), nick: fresh(PEOPLE.nicks), tag: pick(c, st.tag), weight, look: lookOf(c), age: 21 + roll(c, 13), level,
    stats: around(c, L.level.base + level * L.level.per, L.level.spread), chin: L.chin.base + level * L.chin.per + roll(c, 7) - 3, style: styleOf(kind),
    habits: [a, b].map((h) => ({ trigger: h.trigger, behavior: h.behavior, rate: L.real })), noise, adapt: adaptFor(level), exploit: L.exploit.base + level * L.exploit.per, rec: recordFor(c, level),
  };
}
/** The three men drawn by hand, moved up or down to fit their place. */
export function namedRival(c: Career, id: string, weight: WeightId, level: number): Rival {
  const o = OPPONENTS.find((x) => x.id === id)!; const s = toSetup(o); const off = C.ladder.level.base + level * C.ladder.level.per - mean(s.stats);
  const stats = {} as Stats; for (const k of STATS) stats[k] = s.stats[k] + off;
  return { id, name: o.name, nick: o.nick, tag: o.tag, weight, look: o.look, age: 27 + roll(c, 6), level, stats, chin: s.chin, style: s.style, habits: s.habits, noise: s.noise, adapt: adaptFor(level), exploit: C.ladder.exploit.base + level * C.ladder.exploit.per, rec: recordFor(c, level) };
}
export const rivalSetup = (r: Rival): FighterSetup => ({ name: r.name, stats: r.stats, chin: r.chin, style: r.style, habits: r.habits, noise: r.noise, adapt: r.adapt, exploit: r.exploit });

/** A man's own bad habit. Only ones his style shows, so there is something to spot. */
export function flawFor(c: Career, not: Behavior[] = [], triggers: Trigger[] = []): Pattern {
  const mine: Trigger[] = ['jab', 'reset', 'pressure', 'cross'];
  const l = TABLE.filter((h) => mine.includes(h.trigger) && !not.includes(h.behavior) && !triggers.includes(h.trigger)); const h = pick(c, l);
  return { trigger: h.trigger, behavior: h.behavior, rate: between(c, C.kid.flawRate) };
}

const blank = (c: Career): Omit<Boxer, 'name' | 'age' | 'weight' | 'look' | 'from' | 'stats' | 'top' | 'chin' | 'flaws'> => ({
  id: `m${c.next++}`, nick: '', home: '', job: '', drive: '', temper: '', style: 'boxer', cheer: 'both', notes: [], watched: 0, knows: {}, combos: [], work: 'road', fresh: 78, sharp: 45, over: 1 + roll(c, 2), trust: C.trust.start,
  swellL: 0, swellR: 0, cut: 0, out: 0, why: '', rec: { w: 0, l: 0, d: 0, ko: 0 }, past: [], bout: null, spar: roll(c, 1 << 30),
});
export function makeKid(c: Career, weight: WeightId, not?: string): Boxer {
  const K = C.kid; const age = between(c, K.age); const young = age <= K.young; const s = around(c, young ? 36 : 41, 7); const top = {} as Stats; const stats = {} as Stats;
  for (const k of STATS) { stats[k] = clamp(s[k], K.stat[0], K.stat[1] + 6) * 10; top[k] = stats[k] + (between(c, K.room) + (young ? 8 : 0)) * 10; }
  const flaws = [flawFor(c)]; if (roll(c, 100) < K.flaw2Pct) flaws.push(flawFor(c, [flaws[0].behavior], [flaws[0].trigger]));
  const used = new Set(c.men.map((m) => m.name).concat(c.kids.map((m) => m.name))); const free = PEOPLE.kids.filter((n) => !used.has(n));
  const w = roll(c, 3); const l = roll(c, 2);
  return { ...blank(c), name: pick(c, free.length ? free : PEOPLE.kids), age, weight, look: freshLook(c, not), from: pick(c, young ? PEOPLE.from.young : PEOPLE.from.older), stats, top, chin: 34 + roll(c, 34), flaws,
    home: pick(c, BUILDER.homes), drive: pick(c, BUILDER.drives), temper: pick(c, BUILDER.tempers), style: pick(c, Object.keys(BUILDER.styles)), cheer: pick(c, BUILDER.cheers), rec: { w: young ? 0 : w, l: young ? 0 : l, d: 0, ko: young ? 0 : roll(c, w + 1) } };
}
/** The man you made yourself. You know his flaw, because you gave it to him; a man off the shelf has one you'll have to find. */
export function firstMan(c: Career, m: MyFighter, made: boolean): Boxer {
  const stats = {} as Stats; const top = {} as Stats; const job = (BUILDER.jobs as Record<string, string>)[m.job ?? ''];
  for (const k of STATS) { stats[k] = (BUILDER.base + m.points[k] * BUILDER.perPoint + (job === k ? BUILDER.jobBonus : 0)) * 10; top[k] = stats[k] + (between(c, C.kid.room) + 4) * 10; }
  const flaws: Pattern[] = made ? (m.flaw ? [{ ...m.flaw, rate: BUILDER.flawRate + 10 }] : []) : [flawFor(c)];
  const b = { ...blank(c), name: m.name, nick: m.nick ?? '', age: m.age ?? 19, weight: m.weight, look: m.look, from: '', home: m.home ?? '', job: m.job ?? '', drive: m.drive ?? '', temper: m.temper ?? '', style: m.style ?? 'boxer', cheer: m.cheer ?? 'both', stats, top, chin: BUILDER.chinMin + roll(c, BUILDER.chinSpan), flaws, notes: made && m.flaw ? [{ trigger: m.flaw.trigger, behavior: m.flaw.behavior, seen: [] }] : [] };
  if (m.combo) b.combos = [m.combo];
  if (b.temper === 'calm') b.trust += C.trust.calm;
  return b;
}
