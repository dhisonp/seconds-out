// The turn of the week: work, wages, rent, wear and tear, the phone, the door.
import { clamp, idiv } from '../sim/math.ts';
import type { Stat, WeightId } from '../sim/types.ts';
import type { MyFighter } from '../sim/build.ts';
import { C, EVENTS, PEOPLE, WORKS, type Do, type EventData } from './data.ts';
import { between, firstMan, makeKid, makeRival, namedRival, roll, STATS, WEIGHTS } from './people.ts';
import type { Bout, Boxer, Career, File, GearId, Line, News, Note, Offer, Rival, Specialist, WorkId } from './types.ts';

// ---------------------------------------------------------------- starting out

export function newCareer(seed: number, gym: string, me: MyFighter, made: boolean): Career {
  const c: Career = {
    v: 2, seed: seed >>> 0, rng: seed >>> 0, next: 1, gym, week: 1, evenings: C.start.evenings, money: C.start.money, low: 0, members: C.start.members,
    men: [], rivals: {}, ladder: { light: [], middle: [], heavy: [] }, files: {}, offers: [], kids: [], knock: null, seen: [],
    gear: [], guest: 0, news: [], stage: 'week', nights: [], belts: 0, end: '', carry: false,
    first: '', open: false, goals: [], cups: [], used: { class: 0, flyers: 0, show: 0 }, books: [],
  };
  const taken = new Set<string>([me.name]); const N = C.ladder.men;
  for (const w of WEIGHTS) for (let at = 0; at < N; at++) {
    // Place 0 is the champion, a step above everyone.
    const level = N - 1 - at + (at === 0 ? C.ladder.level.champ : 0); const who = w === me.weight ? C.ladder.named.find((n) => n.at === at) : undefined;
    const r: Rival = who ? namedRival(c, who.id, w, level) : makeRival(c, w, level, taken);
    c.rivals[r.id] = r; c.ladder[w].push(r.id);
  }
  c.men.push(firstMan(c, me, made)); c.first = c.men[0].id; c.men[0].work = 'bags';
  phone(c);
  // His first bout comes up quickly: nobody wants to wait a month to find out if he can box.
  for (const o of c.offers) o.weeks = C.offers.weeks[0];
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
/** What a club night would take at the door. */
export const showTake = (c: Career): number => c.members * C.show.perMember + c.men.filter((m) => !m.out).length * C.show.perBoxer + c.men.reduce((a, m) => a + m.rec.w, 0) * C.show.perWin;
/** This Friday, line by line. The screen shows it and the week's end pays it, so they can't disagree. */
export function weekBooks(c: Career): Line[] {
  const o: Line[] = [{ k: 'dues', n: c.members * C.dues }, { k: 'rent', n: -C.rent }];
  if (c.men.length) o.push({ k: 'kit', n: -C.keep * c.men.length });
  const spar = c.men.reduce((a, m) => a + wageBill(c, m), 0); if (spar) o.push({ k: 'partner', n: -spar });
  const vans = c.men.filter((m) => m.bout && m.bout.weeks === 1).length; if (vans) o.push({ k: 'van', n: -C.boutCost * vans });
  if (c.used.show === c.week) o.push({ k: 'tickets', n: showTake(c) });
  return o;
}
export const weekNet = (c: Career): number => weekBooks(c).reduce((a, l) => a + l.n, 0);
const members = (c: Career, d: number): void => { c.members = clamp(c.members + d, C.members.min, C.members.max); };
export { members as addMembers };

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
/** Bobby Gleason drove nights for rent. The driver can be in the red. */
export function cab(c: Career): number {
  if (c.stage !== 'week' || c.used.cab === c.week || c.evenings <= 0) return 0;
  c.evenings--;
  c.used.cab = c.week;
  c.money += C.cab.pay;
  return C.cab.pay;
}
/** An evening teaching anyone who pays. */
export function runClass(c: Career): number { if (c.used.class === c.week || !spend(c)) return 0; c.used.class = c.week; const pay = between(c, C.class.pay); c.money += pay; return pay; }
/** An evening putting bills up round the neighbourhood. */
export function flyers(c: Career): number { if (c.used.flyers === c.week || !spend(c, C.flyers.cost)) return 0; c.used.flyers = c.week; const n = between(c, C.flyers.members); members(c, n); return n; }
export const showReady = (c: Career): boolean => !c.used.show || c.week - c.used.show >= C.show.every;
/** Put on a club night this Friday. The tickets are in the week's books. */
export function bookShow(c: Career): boolean { if (!showReady(c) || !spend(c, C.show.cost)) return false; c.used.show = c.week; return true; }
export function talk(c: Career, m: Boxer): boolean { if (!spend(c, C.mealCost)) return false; m.trust = clamp(m.trust + C.trust.talk, 0, 1000); return true; }

/** An evening on the pads. `score` is how well you held them yourself, 0 to 100; left out, Walt did. */
export type Lesson = { k: 'answer'; behavior: Note['behavior'] } | { k: 'combo'; id: string } | { k: 'clean'; note: Note } | { k: 'move' };
export function pads(c: Career, m: Boxer, l: Lesson, score?: number): boolean {
  if (m.out > 0) return false;
  if (l.k === 'answer' && (m.knows[l.behavior] ?? 0) >= C.drill.levels) return false;
  if (l.k === 'combo' && m.combos.includes(l.id)) return false;
  if (!spend(c)) return false;
  if (l.k === 'answer') m.knows[l.behavior] = (m.knows[l.behavior] ?? 0) + 1;
  else if (l.k === 'combo') m.combos.push(l.id);
  // Working on a fault he hasn't got costs you the evening. Nobody will tell you.
  else if (l.k === 'clean') { for (const f of m.flaws) if (f.behavior === l.note.behavior) f.rate = Math.max(C.drill.cleanMin, f.rate - (f.trigger === l.note.trigger ? C.drill.clean : idiv(C.drill.clean, 2))); }
  else for (const k of ['hands', 'power'] as const) learn(c, m, k, C.pads.move);
  const good = score !== undefined && score >= C.pads.good;
  m.sharp = Math.min(100, m.sharp + C.pads.sharp + (good ? C.pads.bonusSharp : 0)); if (good) m.trust = clamp(m.trust + C.pads.bonusTrust, 0, 1000);
  return true;
}
export function buy(c: Career, g: GearId): boolean { if (has(c, g) || c.money < C.gear[g].cost) return false; c.money -= C.gear[g].cost; c.gear.push(g); members(c, C.gear[g].members ?? 0); return true; }

/** A single visiting specialist for this camp week, paid up front. */
export function hire(c: Career, id: Specialist): boolean {
  const job = C.staff[id];
  if (!job || c.stage !== 'week' || c.hired || c.money < job.cost) return false;
  c.hired = id;
  c.money -= job.cost;
  if (id === 'assistant') c.evenings++;
  if (id === 'physio') for (const m of c.men) {
    m.fresh = Math.min(100, m.fresh + 18);
    m.swellL = Math.max(0, m.swellL - 24);
    m.swellR = Math.max(0, m.swellR - 24);
  }
  if (id === 'partner') {
    c.guest = Math.max(1, c.guest);
    for (const m of c.men) if (!m.out) m.sharp = Math.min(100, m.sharp + 18);
  }
  return true;
}

// ---------------------------------------------------------------- tournaments

/** The next one: the week it is held and what it's called. */
export function nextCup(c: Career): { week: number; name: string } {
  const Q = C.cup; const n = c.week <= Q.first ? 0 : idiv(c.week - Q.first + Q.every - 1, Q.every);
  return { week: Q.first + n * Q.every, name: Q.names[n % Q.names.length] };
}
export const canEnter = (c: Career, m: Boxer): boolean => !m.bout && !m.out && nextCup(c).week - c.week <= C.cup.notice && c.money >= C.cup.fee;
/** Someone round his own standing; `up` steps higher for the final. */
export function cupRival(c: Career, m: Boxer, up: number): string {
  const lad = c.ladder[m.weight]; const mine = Math.min(place(c, m.id, m.weight), C.ladder.men - 1); const free = (i: number): boolean => i > 0 && i < lad.length && !!c.rivals[lad[i]] && !booked(c, lad[i]) && !m.past.slice(0, 1).some((p) => p.rival === lad[i]);
  const want = Math.max(1, mine - 1 - up * 2 + roll(c, 3));
  for (let d = 0; d < lad.length; d++) for (const i of [want + d, want - d]) if (free(i)) return lad[i];
  return lad[lad.length - 1];
}
export function enterCup(c: Career, m: Boxer): boolean {
  if (!canEnter(c, m)) return false;
  const cup = nextCup(c); const rival = cupRival(c, m, 0); c.money -= C.cup.fee;
  m.bout = { rival, weeks: cup.week - c.week + 1, place: cup.name, title: false, cup: 1 }; c.offers = c.offers.filter((o) => o.man !== m.id && o.rival !== rival); file(c, rival);
  return true;
}

// ---------------------------------------------------------------- the phone

const hall = (c: Career, at: number): string => { const p = PEOPLE.places; const l = p[at === 0 ? 0 : at <= 3 ? 1 : at <= 8 ? 2 : 3]; return l[roll(c, l.length)]; };

function offerFor(c: Career, m: Boxer, rival: string, rematch = false): Offer {
  const lad = c.ladder[m.weight]; const at = lad.indexOf(rival); const mine = place(c, m.id, m.weight); const title = at === 0 || mine === 0;
  return { id: `o${c.next++}`, man: m.id, rival, weeks: rematch ? C.offers.rematchWeeks : between(c, C.offers.weeks) + (title ? 1 : 0), place: title ? PEOPLE.places[0][0] : hall(c, at), title, rematch, timed: false };
}
/** New offers for every man without a fight. */
export function phone(c: Career): void {
  c.offers = [];
  for (const m of c.men) {
    if (m.bout || m.out > 1) continue;
    const lad = c.ladder[m.weight]; const O = C.offers;
    // A man with a few bouts behind him is matched with others at the bottom, until he's shown something.
    const mine = m.past.length < O.novice && !ranked(place(c, m.id, m.weight)) ? lad.length : Math.min(place(c, m.id, m.weight), C.ladder.ranked + 1);
    const lately = m.past.slice(0, C.offers.again).map((p) => p.rival);     // nobody wants the same man twice running
    const ok = (i: number): boolean => i >= 0 && i < lad.length && !!c.rivals[lad[i]] && !booked(c, lad[i]) && !c.offers.some((o) => o.rival === lad[i]) && !lately.includes(lad[i]);
    const up: number[] = []; const down: number[] = [];
    for (let i = Math.max(mine === 0 || (mine <= O.titleFrom && m.rec.w >= O.titleWins) ? 0 : 1, mine - O.up); i < mine; i++) if (ok(i)) up.push(i);
    for (let i = mine; i <= mine + O.down; i++) if (ok(i)) down.push(i);
    const take = (l: number[]): void => { if (l.length) c.offers.push(offerFor(c, m, lad[l.splice(roll(c, l.length), 1)[0]])); };
    // One step up and one at his own level. The champion says yes when it suits him.
    if (up[0] === 0) { up.shift(); if (roll(c, 100) < O.titlePct) c.offers.push(offerFor(c, m, lad[0])); }
    while (c.offers.filter((o) => o.man === m.id).length < O.each && (up.length || down.length)) take(up.length && (!down.length || !c.offers.some((o) => o.man === m.id)) ? up : down);
  }
}
export function accept(c: Career, o: Offer): void {
  const m = man(c, o.man); m.bout = { rival: o.rival, weeks: o.weeks, place: o.place, title: o.title, cup: 0 };
  c.offers = c.offers.filter((x) => x.man !== o.man && x.rival !== o.rival); file(c, o.rival);
}
export function askTime(c: Career, o: Offer): boolean { if (o.timed) return false; o.timed = true; if (roll(c, 100) >= C.offers.time.yes) return false; o.weeks += C.offers.time.weeks; return true; }
/** The other club will always give you another go. */
export function rematch(c: Career, m: Boxer, rival: string): Bout { const o = offerFor(c, m, rival, true); accept(c, o); return m.bout!; }

// ---------------------------------------------------------------- the week itself

const learn = (c: Career, m: Boxer, k: Stat, amount: number): void => {
  const room = m.top[k] - m.stats[k]; if (room <= 0) return;
  let g = idiv(amount * room, 200); if (m.fresh < C.gain.tiredFrom) g = idiv(g * C.gain.tiredPct, 100); if (m.age >= C.gain.oldFrom) g = idiv(g * C.gain.oldPct, 100); if (m.temper === 'hungry') g = idiv(g * C.gain.hungryPct, 100);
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
  const H = C.heal; const rest = m.out > 0 || m.work === 'rest'; const heal = (v: number, n: number): number => Math.max(0, v - n - (rest ? H.restBonus : 0) - (m.temper === 'tough' ? H.tough : 0));
  m.swellL = heal(m.swellL, H.swell); m.swellR = heal(m.swellR, H.swell); m.cut = heal(m.cut, H.cut);
  if (m.out > 0) { m.out--; m.fresh = Math.min(100, m.fresh + 20); m.sharp = Math.max(0, m.sharp - 14); m.over = Math.min(C.form.most, m.over + 1); if (!m.out) { m.why = ''; news('back'); } return; }
  const W = C.work[m.work]; const gear = m.work === 'bags' ? { main: 'bags', side: 'speed' } as const : m.work === 'spar' ? { main: 'canvas', side: 'canvas' } as const : null;
  const boost = (g: GearId | undefined): number => (g && c.gear.includes(g) ? C.gear[g].gainPct ?? 100 : 100);
  if (W.main) { learn(c, m, W.main as Stat, idiv(C.gain.main * boost(gear?.main), 10)); learn(c, m, W.side as Stat, idiv(C.gain.side * boost(gear?.side), 10)); }
  m.fresh = clamp(m.fresh + W.fresh, 0, 100); m.sharp = clamp(m.sharp + W.sharp, 0, 100);
  m.over = clamp(m.over + (m.over + W.over < -2 ? 0 : W.over), -3, C.form.most);
  if (m.fresh < C.strain.from) { m.trust = clamp(m.trust + C.trust.burnt, 0, 1000); if (roll(c, 100) < C.strain.pct) { m.out = between(c, C.strain.weeks); m.why = 'strain'; news('strain', { n: m.out }); if (m.bout && m.bout.weeks <= m.out) { if (m.bout.cup) m.bout = null; else m.bout.weeks = m.out + 1; } return; } }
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
  const books = weekBooks(c); const net = books.reduce((a, l) => a + l.n, 0);
  for (const m of c.men) train(c, m);
  c.money += net; c.books = books; c.news.push({ k: 'books', n: net });
  if (c.used.show === c.week) { members(c, C.members.show); c.news.push({ k: 'show', n: showTake(c) }); }
  if (c.guest > 0) c.guest--;
  for (const m of c.men) if (m.bout) { m.bout.weeks--; if (m.bout.weeks <= 0) c.nights.push(m.id); }
  drift(c);
  delete c.hired;
  c.week++; c.evenings = C.start.evenings;
  c.stage = 'night';
  if (!c.nights.length) openWeek(c);
}

/** Monday morning: who rang, who knocked, and whether the landlord is still smiling. */
export function openWeek(c: Career): void {
  c.stage = 'week'; c.kids = []; c.knock = null;
  for (const m of [...c.men]) if (m.trust < C.trust.leave && !m.bout && m.id !== c.first) { letGo(c,m.id); c.news.push({ k: 'left', name: m.name }); }
  if (c.money < 0) { c.low++; if (c.low > C.grace) { c.end = 'broke'; c.stage = 'over'; return; } c.news.push({ k: 'landlord', n: C.grace - c.low }); } else c.low = 0;
  phone(c);
  if (nextCup(c).week - c.week === C.cup.notice) c.news.push({ k: 'cup', name: nextCup(c).name, n: C.cup.notice });
  // Word gets round once your first man has won a few, and not before.
  if (!c.open && c.men.some((m) => m.id === c.first && m.rec.w >= C.open.wins)) {
    c.open = true; for (let i = 0; i < C.open.kids; i++) c.kids.push(makeKid(c, WEIGHTS[(WEIGHTS.indexOf(c.men[0].weight) + i) % 3], c.men[0].look.trunks));
    c.news.push({ k: 'word', name: c.men[0].name });
  } else if (c.open && c.men.length < C.start.stable && roll(c, 100) < (c.gear.includes('sign') ? C.gear.sign.walkInPct! : C.kid.walkInPct)) c.kids.push(makeKid(c, roll(c, 100) < C.kid.sameWeightPct && c.men.length ? c.men[0].weight : WEIGHTS[roll(c, 3)]));
  else if (roll(c, 100) < C.event.pct) knock(c);
}
/** Sign one of the kids at the door. The others stay while there's a locker for them. */
export function takeKid(c: Career, n: number): void {
  const k = c.kids[n]; if (!k || c.men.length >= C.start.stable) return;
  k.work = (['bags', 'road', 'slips'] as const).find((w) => !c.men.some((m) => m.work === w)) ?? 'road'; c.men.push(k); c.kids.splice(n, 1); if (c.men.length >= C.start.stable) c.kids = [];
  const mine = c.offers; phone(c); c.offers = mine.concat(c.offers.filter((o) => o.man === k.id && !mine.some((x) => x.rival === o.rival)));
}
export function letGo(c: Career, id: string): void { c.men = c.men.filter((m) => m.id !== id); c.offers = c.offers.filter((o) => o.man !== id); for (const w of WEIGHTS) c.ladder[w] = c.ladder[w].filter((x) => x !== id); }

// ---------------------------------------------------------------- things that happen

// Your first man doesn't walk out on you, whatever you say to him.
const losesHim = (e: EventData): boolean => [e.a, e.b].some((x) => x.do.leave || x.risk?.do.leave);
const fits = (e: EventData, c: Career, m: Boxer): boolean => {
  if (m.out > 0 || (m.id === c.first && losesHim(e))) return false; const b = m.bout;
  if (e.when === 'booked') return !!b && b.weeks >= 2 && !b.title && !b.cup;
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
  c.money += d.money ?? 0; members(c, d.members ?? 0); c.evenings = Math.max(0, c.evenings + (d.evenings ?? 0)); c.guest += d.guest ?? 0;
  for (const x of d.all ? c.men : [m]) { x.trust = clamp(x.trust + (d.trust ?? 0), 0, 1000); x.fresh = clamp(x.fresh + (d.fresh ?? 0), 0, 100); x.sharp = clamp(x.sharp + (d.sharp ?? 0), 0, 100); x.over = clamp(x.over + (d.over ?? 0), -3, C.form.most); }
  // The other club waits for him. A tournament doesn't: miss the week and the place is gone.
  if (d.out) { m.out += d.out; m.why = 'away'; if (m.bout && m.bout.weeks <= m.out) { if (m.bout.cup) m.bout = null; else m.bout.weeks = m.out + 1; } }
  if (m.bout && !m.bout.cup) m.bout.weeks = Math.max(1, m.bout.weeks + (d.weeks ?? 0));
  if (d.leave) letGo(c, m.id);
}
/** Answer whoever's at the door. Returns what you're told afterwards. */
export function answerKnock(c: Career, which: 'a' | 'b'): string {
  const k = c.knock!; const e = EVENTS.find((x) => x.id === k.id)!; const ch = e[which]; c.knock = null; const m = c.men.find((x) => x.id === k.man) ?? c.men[0];
  const bad = ch.risk && roll(c, 100) < ch.risk.pct ? ch.risk : null; apply(c, m, bad ? bad.do : ch.do);
  return (bad ? bad.then : ch.then).replace(/\{name\}/g, m.name.split(' ')[0]);
}
export function setWork(m: Boxer, w: WorkId): void { if (WORKS.includes(w)) m.work = w; }
