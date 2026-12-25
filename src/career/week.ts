// The turn of the week: work, wages, rent, wear and tear, the phone, the door.
import { clamp, idiv } from '../sim/math.ts';
import type { Stat, WeightId } from '../sim/types.ts';
import type { MyFighter } from '../sim/build.ts';
import { C, EVENTS, PEOPLE, WORKS, type Do, type EventData } from './data.ts';
import { between, firstMan, makeKid, makeRival, namedRival, roll, STATS, WEIGHTS } from './people.ts';
import type { Bout, Boxer, Career, File, GearId, News, Note, Offer, Rival, WorkId } from './types.ts';

// ---------------------------------------------------------------- starting out

export function newCareer(seed: number, gym: string, me: MyFighter, made: boolean): Career {
  const c: Career = {
    v: 1, seed: seed >>> 0, rng: seed >>> 0, next: 1, gym, week: 1, evenings: C.start.evenings, money: C.start.money, low: 0,
    men: [], rivals: {}, ladder: { light: [], middle: [], heavy: [] }, files: {}, offers: [], kids: [], knock: null, seen: [],
    gear: [], guest: 0, news: [], stage: 'week', nights: [], belts: 0, end: '', carry: false,
  };
  const taken = new Set<string>([me.name]); const N = C.ladder.men;
  for (const w of WEIGHTS) for (let at = 0; at < N; at++) {
    // Place 0 is the champion, a step above everyone.
    const level = N - 1 - at + (at === 0 ? C.ladder.level.champ : 0); const who = w === me.weight ? C.ladder.named.find((n) => n.at === at) : undefined;
    const r: Rival = who ? namedRival(c, who.id, w, level) : makeRival(c, w, level, taken);
    c.rivals[r.id] = r; c.ladder[w].push(r.id);
  }
  c.men.push(firstMan(c, me, made)); c.men[0].work = 'bags';
  for (let i = 0; i < C.start.kids; i++) c.kids.push(makeKid(c, WEIGHTS[(WEIGHTS.indexOf(me.weight) + i) % 3], me.look.trunks));
  phone(c);
  return c;
}

// ---------------------------------------------------------------- looking things up

export const man = (c: Career, id: string): Boxer => c.men.find((m) => m.id === id)!;
export const has = (c: Career, g: GearId): boolean => c.gear.includes(g);
/** 0 champion, 1 to 8 ranked, 9 and up nobody yet. */
export const place = (c: Career, id: string, w: WeightId): number => { const n = c.ladder[w].indexOf(id); return n < 0 ? C.ladder.men : n; };
export const ranked = (n: number): boolean => n <= C.ladder.ranked;
export const file = (c: Career, rival: string): File => (c.files[rival] ??= { notes: [], reels: [], met: 0 });
export const wageBill = (c: Career, m: Boxer): number => (m.work !== 'spar' || c.guest > 0 || m.out > 0 || c.men.some((o) => o !== m && o.work === 'spar' && o.out === 0) ? 0 : C.sparCost);
export const weekBill = (c: Career): number => C.rent + c.men.reduce((a, m) => a + C.keep + wageBill(c, m), 0);

// ---------------------------------------------------------------- your evenings

function spend(c: Career, money = 0): boolean { if (c.evenings <= 0 || c.money < money) return false; c.evenings--; c.money -= money; return true; }
export const booked = (c: Career, rival: string): boolean => c.men.some((m) => m.bout?.rival === rival);
/** What a reel of him costs. A man you've signed to fight comes with his tape. */
export const reelCost = (c: Career, rival: string): number => (booked(c, rival) || has(c, 'tapes') ? 0 : C.tapeCost);
/** Sit down with the next reel of a rival you haven't seen. Returns its number, or -1. */
export function openReel(c: Career, rival: string): number {
  const f = file(c, rival); if (f.reels.length >= C.reels || !spend(c, reelCost(c, rival))) return -1;
  const n = f.reels.length; f.reels.push(n);
  return n;
}
/** Write something down about a man, or say you saw it again. */
export function note(list: Note[], t: Note['trigger'], b: Note['behavior'], at: number): void {
  const old = list.find((n) => n.trigger === t && n.behavior === b);
  if (old) { if (at >= 0 && !old.seen.includes(at)) old.seen.push(at); } else if (list.length < 2) list.push({ trigger: t, behavior: b, seen: at >= 0 ? [at] : [] });
}
export function watchSpar(c: Career, m: Boxer): boolean { if (m.out > 0 || !spend(c)) return false; m.watched++; return true; }
export function talk(c: Career, m: Boxer): boolean { if (!spend(c, C.mealCost)) return false; m.trust = clamp(m.trust + C.trust.talk, 0, 1000); return true; }

/** An evening on the pads. */
export type Lesson = { k: 'answer'; behavior: Note['behavior'] } | { k: 'combo'; id: string } | { k: 'clean'; note: Note };
export function pads(c: Career, m: Boxer, l: Lesson): boolean {
  if (m.out > 0) return false;
  if (l.k === 'answer' && (m.knows[l.behavior] ?? 0) >= C.drill.levels) return false;
  if (l.k === 'combo' && m.combos.includes(l.id)) return false;
  if (!spend(c)) return false;
  if (l.k === 'answer') m.knows[l.behavior] = (m.knows[l.behavior] ?? 0) + 1;
  else if (l.k === 'combo') m.combos.push(l.id);
  // Working on a fault he hasn't got costs you the evening. Nobody will tell you.
  else for (const f of m.flaws) if (f.behavior === l.note.behavior) f.rate = Math.max(C.drill.cleanMin, f.rate - (f.trigger === l.note.trigger ? C.drill.clean : idiv(C.drill.clean, 2)));
  m.sharp = Math.min(100, m.sharp + 3);
  return true;
}
export function buy(c: Career, g: GearId): boolean { if (has(c, g) || c.money < C.gear[g].cost) return false; c.money -= C.gear[g].cost; c.gear.push(g); return true; }

// ---------------------------------------------------------------- the phone

const jitter = (c: Career, v: number, pct: number): number => idiv(idiv(v * (100 - pct + roll(c, pct * 2 + 1)), 100) + 5, 10) * 10;
const hall = (c: Career, at: number): string => { const p = PEOPLE.places; return p[at === 0 ? 0 : at <= 3 ? 1 : at <= 8 ? 2 : 3][roll(c, p[at === 0 ? 0 : at <= 3 ? 1 : at <= 8 ? 2 : 3].length)]; };

function offerFor(c: Career, m: Boxer, rival: string, rematch = false): Offer {
  const lad = c.ladder[m.weight]; const at = lad.indexOf(rival); const mine = place(c, m.id, m.weight); const title = at === 0 || mine === 0;
  const base = title ? C.purse[0] : C.purse[Math.min(at, C.purse.length - 1)];
  return { id: `o${c.next++}`, man: m.id, rival, weeks: rematch ? C.offers.rematchWeeks : between(c, C.offers.weeks) + (title ? 1 : 0), purse: idiv(jitter(c, base, C.purseSpread) * (rematch ? C.offers.rematchPct : 100), 100), place: title ? PEOPLE.places[0][0] : hall(c, at), title, rematch, asked: false, timed: false };
}
/** New offers for every man without a fight. */
export function phone(c: Career): void {
  c.offers = [];
  for (const m of c.men) {
    if (m.bout || m.out > 1) continue;
    const lad = c.ladder[m.weight]; const O = C.offers; const mine = Math.min(place(c, m.id, m.weight), C.ladder.ranked + 1);
    const ok = (i: number): boolean => i >= 0 && i < lad.length && !!c.rivals[lad[i]] && !booked(c, lad[i]) && !c.offers.some((o) => o.rival === lad[i]);
    const up: number[] = []; const down: number[] = [];
    for (let i = Math.max(mine === 0 || (mine <= O.titleFrom && m.rec.w >= O.titleWins) ? 0 : 1, mine - O.up); i < mine; i++) if (ok(i)) up.push(i);
    for (let i = mine; i <= mine + O.down; i++) if (ok(i)) down.push(i);
    const take = (l: number[]): void => { if (l.length) c.offers.push(offerFor(c, m, lad[l.splice(roll(c, l.length), 1)[0]])); };
    // One step up and one at his own level. The champion rings when he feels like it.
    if (up[0] === 0) { up.shift(); if (roll(c, 100) < O.titlePct) c.offers.push(offerFor(c, m, lad[0])); }
    while (c.offers.filter((o) => o.man === m.id).length < O.each && (up.length || down.length)) take(up.length && (!down.length || !c.offers.some((o) => o.man === m.id)) ? up : down);
  }
}
export function accept(c: Career, o: Offer): void {
  const m = man(c, o.man); m.bout = { rival: o.rival, weeks: o.weeks, purse: o.purse, place: o.place, title: o.title };
  c.offers = c.offers.filter((x) => x.man !== o.man && x.rival !== o.rival); file(c, o.rival);
}
/** Haggle. 'yes' he pays, 'no' that's the number, 'gone' he hung up. */
export function askMore(c: Career, o: Offer): 'yes' | 'no' | 'gone' {
  if (o.asked) return 'no'; o.asked = true; const r = roll(c, 100); const M = C.offers.more;
  if (r < M.yes) { o.purse = idiv(o.purse * (100 + M.pct), 1000) * 10; return 'yes'; }
  if (r < M.yes + M.no) return 'no';
  c.offers = c.offers.filter((x) => x !== o); return 'gone';
}
export function askTime(c: Career, o: Offer): boolean { if (o.timed) return false; o.timed = true; if (roll(c, 100) >= C.offers.time.yes) return false; o.weeks += C.offers.time.weeks; return true; }
/** He'll always give you another go. */
export function rematch(c: Career, m: Boxer, rival: string): Bout { const o = offerFor(c, m, rival, true); accept(c, o); return m.bout!; }

// ---------------------------------------------------------------- the week itself

const learn = (c: Career, m: Boxer, k: Stat, amount: number): void => {
  const room = m.top[k] - m.stats[k]; if (room <= 0) return;
  let g = idiv(amount * room, 200); if (m.fresh < C.gain.tiredFrom) g = idiv(g * C.gain.tiredPct, 100); if (m.age >= C.gain.oldFrom) g = idiv(g * C.gain.oldPct, 100);
  m.stats[k] = Math.min(m.top[k], m.stats[k] + Math.max(1, g) + roll(c, 3) - 1);
};
/** How he looks this week, in a word the notebook can print. Worst thing first. */
export function looks(m: Boxer): string[] {
  const o: string[] = [];
  if (m.out > 0) o.push('out');
  o.push(m.fresh < 26 ? 'dead' : m.fresh < 48 ? 'heavy' : m.fresh < 74 ? 'fine' : 'bouncing');
  o.push(m.sharp < 30 ? 'rusty' : m.sharp < 62 ? 'timing' : m.sharp < 84 ? 'sharp' : 'razor');
  if (m.trust < 330) o.push('quiet');
  return o;
}

function train(c: Career, m: Boxer): void {
  const news = (k: string, v: Record<string, string | number> = {}): void => { c.news.push({ k, name: m.name, id: m.id, ...v } as News); };
  const H = C.heal; const rest = m.out > 0 || m.work === 'rest'; const heal = (v: number, n: number): number => Math.max(0, v - n - (rest ? H.restBonus : 0));
  m.swellL = heal(m.swellL, H.swell); m.swellR = heal(m.swellR, H.swell); m.cut = heal(m.cut, H.cut);
  if (m.out > 0) { m.out--; m.fresh = Math.min(100, m.fresh + 20); m.sharp = Math.max(0, m.sharp - 14); m.over = Math.min(14, m.over + 1); if (!m.out) { m.why = ''; news('back'); } return; }
  const W = C.work[m.work]; const boost = m.work === 'bags' && c.gear.includes('bags') ? C.gear.bags.gainPct! : 100;
  if (W.main) { learn(c, m, W.main as Stat, idiv(C.gain.main * boost, 10)); learn(c, m, W.side as Stat, idiv(C.gain.side * boost, 10)); }
  m.fresh = clamp(m.fresh + W.fresh, 0, 100); m.sharp = clamp(m.sharp + W.sharp, 0, 100);
  m.over = clamp(m.over + (m.over + W.over < -2 ? 0 : W.over), -3, 14);
  if (m.fresh < C.strain.from) { m.trust = clamp(m.trust + C.trust.burnt, 0, 1000); if (roll(c, 100) < C.strain.pct) { m.out = between(c, C.strain.weeks); m.why = 'strain'; news('strain', { n: m.out }); return; } }
  if (W.nick && !c.gear.includes('hats') && roll(c, 100) < W.nick) { if (roll(c, 2)) m.cut = Math.min(100, m.cut + 34); else m.swellR = Math.min(100, m.swellR + 44); news('nick'); }
  news(`did_${m.work}`);
}

/** The men on the ladder fight each other whether you're looking or not. */
function drift(c: Career): void {
  for (const w of WEIGHTS) {
    if (roll(c, 100) >= C.ladder.drift) continue;
    const lad = c.ladder[w]; const at = 1 + roll(c, lad.length - 2); const a = c.rivals[lad[at]]; const b = c.rivals[lad[at - 1]]; if (!a || !b || booked(c, a.id) || booked(c, b.id)) continue;
    const ko = roll(c, 100) < 35 ? 1 : 0; const up = roll(c, 100) < 42 + (a.level - b.level) * 4; const [win, lose] = up ? [a, b] : [b, a];
    win.rec.w++; win.rec.ko += ko; lose.rec.l++;
    if (up) { lad[at - 1] = a.id; lad[at] = b.id; }
    if (c.men.some((m) => m.weight === w) && ranked(at - 1)) c.news.push({ k: up ? 'upset' : 'held', a: win.name, b: lose.name, ko, n: lad.indexOf(win.id) });
  }
}

/** End the week. Anyone whose night has come goes into `nights`; settle those before openWeek. */
export function endWeek(c: Career): void {
  c.news = [];
  const bill = weekBill(c);
  for (const m of c.men) train(c, m);
  c.money -= bill; c.news.push({ k: 'rent', n: bill });
  if (c.guest > 0) c.guest--;
  for (const m of c.men) if (m.bout) { m.bout.weeks--; if (m.bout.weeks <= 0) c.nights.push(m.id); }
  drift(c);
  c.week++; c.evenings = C.start.evenings;
  c.stage = 'night';
  if (!c.nights.length) openWeek(c);
}

/** Monday morning: who rang, who knocked, and whether the landlord is still smiling. */
export function openWeek(c: Career): void {
  c.stage = 'week'; c.kids = []; c.knock = null;
  for (const m of [...c.men]) if (m.trust < C.trust.leave && !m.bout) { c.men = c.men.filter((x) => x !== m); c.news.push({ k: 'left', name: m.name }); }
  if (c.money < 0) { c.low++; if (c.low > C.grace) { c.end = 'broke'; c.stage = 'over'; return; } c.news.push({ k: 'landlord', n: C.grace - c.low }); } else c.low = 0;
  phone(c);
  if (c.men.length < C.start.stable && (!c.men.length || roll(c, 100) < (c.gear.includes('sign') ? C.gear.sign.walkInPct! : C.kid.walkInPct))) {
    c.kids.push(makeKid(c, roll(c, 100) < C.kid.sameWeightPct && c.men.length ? c.men[0].weight : WEIGHTS[roll(c, 3)]));
    if (!c.men.length) for (const w of WEIGHTS) if (c.kids[0].weight !== w) c.kids.push(makeKid(c, w));
  } else if (roll(c, 100) < C.event.pct) knock(c);
}
export function takeKid(c: Career, n: number): void { const k = c.kids[n]; if (k && c.men.length < C.start.stable) { k.work = (['bags', 'road', 'slips'] as const).find((w) => !c.men.some((m) => m.work === w)) ?? 'road'; c.men.push(k); c.kids = []; const mine = c.offers; phone(c); c.offers = mine.concat(c.offers.filter((o) => o.man === k.id && !mine.some((x) => x.rival === o.rival))); } }
export function letGo(c: Career, id: string): void { c.men = c.men.filter((m) => m.id !== id); c.offers = c.offers.filter((o) => o.man !== id); for (const w of WEIGHTS) c.ladder[w] = c.ladder[w].filter((x) => x !== id); }

// ---------------------------------------------------------------- things that happen

const fits = (e: EventData, c: Career, m: Boxer): boolean => {
  if (m.out > 0) return false; const b = m.bout;
  if (e.when === 'booked') return !!b && b.weeks >= 3 && !b.title;
  if (e.when === 'free') return !b;
  if (e.when === 'won') return m.past.length > 0 && m.past[0].week >= c.week - 1 && m.past[0].won === 1;
  if (e.when === 'heavybelly') return m.weight !== 'heavy' && m.over >= 2 && !!b;
  if (e.when === 'wander') return m.trust < 470 && m.rec.w > 0;
  return true;
};
function knock(c: Career): void {
  const can: { e: EventData; m: Boxer }[] = [];
  for (const e of EVENTS) if (!c.seen.includes(e.id)) { if (e.when === 'gym') can.push({ e, m: c.men[0] }); else for (const m of c.men) if (fits(e, c, m)) can.push({ e, m }); }
  if (!can.length) { c.seen = c.seen.slice(-3); return; }
  const x = can[roll(c, can.length)]; c.knock = { id: x.e.id, man: x.m.id }; c.seen.push(x.e.id);
}
function apply(c: Career, m: Boxer, d: Do): void {
  c.money += d.money ?? 0; c.evenings = Math.max(0, c.evenings + (d.evenings ?? 0)); c.guest += d.guest ?? 0;
  for (const x of d.all ? c.men : [m]) { x.trust = clamp(x.trust + (d.trust ?? 0), 0, 1000); x.fresh = clamp(x.fresh + (d.fresh ?? 0), 0, 100); x.sharp = clamp(x.sharp + (d.sharp ?? 0), 0, 100); x.over = clamp(x.over + (d.over ?? 0), -3, 14); }
  if (d.out) { m.out += d.out; m.why = 'away'; if (m.bout && m.bout.weeks <= m.out) m.bout.weeks = m.out + 1; }     // the promoter waits for him
  if (m.bout) { m.bout.weeks = Math.max(1, m.bout.weeks + (d.weeks ?? 0)); m.bout.purse = idiv(m.bout.purse * (100 + (d.purse ?? 0)), 1000) * 10; }
  if (d.leave) letGo(c, m.id);
}
/** Answer whoever's at the door. Returns what you're told afterwards. */
export function answerKnock(c: Career, which: 'a' | 'b'): string {
  const k = c.knock!; const e = EVENTS.find((x) => x.id === k.id)!; const ch = e[which]; c.knock = null; const m = c.men.find((x) => x.id === k.man) ?? c.men[0];
  const bad = ch.risk && roll(c, 100) < ch.risk.pct ? ch.risk : null; apply(c, m, bad ? bad.do : ch.do);
  return (bad ? bad.then : ch.then).replace(/\{name\}/g, m.name.split(' ')[0]);
}
export function setWork(m: Boxer, w: WorkId): void { if (WORKS.includes(w)) m.work = w; }
