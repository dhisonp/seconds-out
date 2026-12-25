// Fight night: what he brings into the ring, and what the night does to him.
import { CAMP } from '../sim/config.ts';
import { create, step, totals } from '../sim/engine.ts';
import { clamp, idiv } from '../sim/math.ts';
import type { Behavior, CallSpec, Ev, Fight, FighterSetup, FightSetup, Input, Pattern, Stats } from '../sim/types.ts';
import { BUILDER } from '../sim/config.ts';
import { PARTNER, parseCombo, toSetup } from '../sim/build.ts';
import { C } from './data.ts';
import { rivalSetup, roll, STATS } from './people.ts';
import { file, has, man, openWeek, place, ranked } from './week.ts';
import type { Boxer, Career, Rival } from './types.ts';

export type Making = 'made' | 'sweat' | 'forfeit';
/** Pounds over on the scale. Heavyweights weigh what they weigh. */
export const poundsOver = (m: Boxer): number => (m.weight === 'heavy' ? 0 : Math.max(0, m.over));

const tens = (s: Stats, add: Partial<Stats> = {}): Stats => { const o = {} as Stats; for (const k of STATS) o[k] = clamp(idiv(s[k], 10) + (add[k] ?? 0), 5, 99); return o; };
const mine = (m: Boxer, stats: Stats, flaws: Pattern[]): FighterSetup => {
  const s = BUILDER.style; return { name: m.name, stats, chin: m.chin, style: { range: s.range, tempo: s.tempo, cue: s.cue, slip: s.slip, counter: s.counter, press: s.press, body: s.body, combos: s.combos.map((c) => ({ w: c.w, seq: parseCombo(c.c) })) }, habits: flaws, noise: [], adapt: { after: 99, toRate: 60, fakeRate: 0 }, exploit: 0 };
};

/** Something he can take in with him: an answer to a thing you wrote down, or a combination he's learned. */
export type Carry = { id: string; call: CallSpec; level: number };
export function carries(c: Career, m: Boxer): Carry[] {
  const notes = m.bout ? file(c, m.bout.rival).notes : [];
  return [
    ...notes.map((n, i): Carry => ({ id: `n${i}`, level: m.knows[n.behavior] ?? 0, call: { id: '', kind: 'answer', trigger: n.trigger, behavior: n.behavior, drilled: (m.knows[n.behavior] ?? 0) > 0, level: m.knows[n.behavior] ?? 0 } })),
    ...m.combos.map((id): Carry => ({ id, level: 1, call: { id: '', kind: 'combo', combo: id } })),
  ];
}

export function nightSetup(c: Career, m: Boxer, take: Carry[], how: Making): FightSetup {
  const r = c.rivals[m.bout!.rival]; const edge = idiv(m.sharp - 50, C.form.sharpDiv);
  const own: Partial<Record<Behavior, number>> = {}; for (const t of take) if (t.call.kind === 'answer') own[t.call.behavior] = C.drill.own[t.level];
  const sweat = how === 'sweat' ? idiv(poundsOver(m) * C.form.sweatPerPound * (has(c, 'scale') ? C.gear.scale.sweatPct! : 100), 100) : 0;
  return {
    seed: (c.seed ^ Math.imul(c.week * 131 + c.men.indexOf(m) * 17 + m.past.length, 0x9e3779b1)) >>> 0, weight: m.weight, rounds: 4,
    me: mine(m, tens(m.stats, { hands: edge, defense: edge }), m.flaws), opp: rivalSetup(r),
    calls: take.slice(0, CAMP.picks).map((t, i) => ({ ...t.call, id: `c${i}` })), conditioning: false, defense: false, tape: false,
    form: { tank: 1000 - idiv((100 - m.fresh) * C.form.tankPer, 10) - sweat, trust: m.trust, swellL: idiv(m.swellL, 2), swellR: idiv(m.swellR, 2), cut: idiv(m.cut, 2), own, treatPct: has(c, 'cuts') ? C.gear.cuts.treatPct! : 100 },
  };
}

/** Your man at work in the gym, on the left where you can see him, with a partner to box. */
export const sparSetup = (m: Boxer, seed: number): FightSetup => ({ seed, weight: m.weight, rounds: 4, me: toSetup(PARTNER), opp: mine(m, tens(m.stats), m.flaws), calls: [], conditioning: false, defense: false, tape: true });
export const reelSetup = (r: Rival, seed: number): FightSetup => ({ seed, weight: r.weight, rounds: 4, me: toSetup(PARTNER), opp: rivalSetup(r), calls: [], conditioning: false, defense: false, tape: true });

/** Walt takes the corner. He's good with a sponge and he says the right thing. He doesn't shout. */
export function waltCorner(s: Fight): Input[] {
  if (s.phase !== 'corner' || !s.corner) return []; const t = s.corner.t; const me = s.f[0]; const at = s.tick;
  if (t === 20) return [{ t: at, k: 'corner', act: 'breathe' }];
  if (t === 40) return [{ t: at, k: 'corner', act: 'treat' }];
  if (t === 60) return [{ t: at, k: 'tone', id: me.wear > 210 || me.kds > 0 || me.stam < 420 || me.cut > 30 ? 'calm' : 'honest' }];
  return t === 80 ? [{ t: at, k: 'bell' }] : [];
}
export function waltFight(setup: FightSetup, onTick?: (s: Fight, ev: Ev[]) => void): { end: Fight; inputs: Input[] } {
  const s = create(setup); const inputs: Input[] = [];
  while (s.phase !== 'over' && s.tick < 60000) { const now = waltCorner(s); inputs.push(...now); const ev = step(s, setup, now); onTick?.(s, ev); }
  return { end: s, inputs };
}

export interface Payday { won: number; purse: number; forfeit: number; cut: number; his: number; from: number; to: number; title: boolean; out: number; belt: boolean; lostBelt: boolean }

/** After the last bell: money, places on the ladder, and what it took out of him. */
export function settle(c: Career, m: Boxer, end: Fight, how: Making): Payday {
  const b = m.bout!; const r = c.rivals[b.rival]; const res = end.result!; const f = end.f[0]; const won = res.winner === 0 ? 1 : res.winner === 1 ? -1 : 0; const stopped = res.method !== 'DEC' && res.method !== 'DRAW';
  const rec = won > 0 ? 'w' : won < 0 ? 'l' : 'd'; m.rec[rec]++; r.rec[won > 0 ? 'l' : won < 0 ? 'w' : 'd']++; if (won > 0 && stopped) m.rec.ko++; if (won < 0 && stopped) r.rec.ko++;
  m.past.unshift({ week: c.week, rival: r.id, name: r.name, won, method: res.method, round: res.round, title: b.title });
  file(c, r.id).met++;
  const forfeit = how === 'forfeit' ? idiv(b.purse * C.form.forfeitPct, 100) : 0; const purse = b.purse - forfeit; const cut = idiv(purse, C.share); c.money += cut;
  // Beat a man above you and his place is yours. Lose to a man below and yours is his.
  const lad = c.ladder[m.weight]; const from = place(c, m.id, m.weight); const his = lad.indexOf(r.id); const over = how === 'forfeit' && b.title;   // no belt if he didn't make the weight
  if (won > 0 && his < from && !over) { const i = lad.indexOf(m.id); if (i >= 0) lad.splice(i, 1); if (ranked(his)) lad.splice(his, 0, m.id); }
  if (won < 0 && from < his) { lad.splice(his, 1); lad.splice(from, 0, r.id); }
  const i = lad.indexOf(m.id); if (i > C.ladder.ranked) lad.splice(i, 1);
  const to = place(c, m.id, m.weight); const belt = to === 0 && from !== 0; if (belt) c.belts++;
  const I = C.injured; let out = won < 0 ? (res.method === 'KO' ? I.ko : res.method === 'TKO' ? I.tko : I.lost) : I.won; if (f.cut >= I.cutFrom) out = Math.max(out, I.cutWeeks);
  m.swellL = Math.min(100, f.swellL); m.swellR = Math.min(100, f.swellR); m.cut = Math.min(100, f.cut);
  m.fresh = clamp(m.fresh - 26 - idiv(f.wear, 14) - f.kds * 8, 4, 100); m.sharp = clamp(m.sharp - 10, 0, 100); m.over = clamp(m.over + (how === 'sweat' ? 5 : 3), 0, 14);
  m.trust = clamp(idiv(m.trust + end.coach.trust, 2) + (won > 0 ? C.trust.win : won < 0 ? C.trust.lose : 0), 0, 1000);
  m.out = out; m.why = out ? 'hurt' : ''; m.bout = null; m.work = 'rest';
  for (const k of STATS) m.stats[k] = Math.min(m.top[k], m.stats[k] + roll(c, C.gain.fight + 1));
  // He forgets the finer points unless you keep at it. The idea stays.
  for (const k of Object.keys(m.knows) as Behavior[]) if (m.knows[k]! > 1) m.knows[k]!--;
  c.nights = c.nights.filter((x) => x !== m.id);
  c.news.push({ k: won > 0 ? 'won' : won < 0 ? 'lost' : 'drew', name: m.name, id: m.id, b: r.name, m: res.method, r: res.round, n: cut });
  if (belt && !c.carry) { c.end = 'belt'; }
  return { won, purse, forfeit, cut, his: purse - cut, from, to, title: b.title, out, belt, lostBelt: from === 0 && to !== 0 };
}
/** Once every night on the list has been fought. */
export function afterNights(c: Career): void { if (!c.nights.length && c.stage === 'night') openWeek(c); }
export { man, totals };
