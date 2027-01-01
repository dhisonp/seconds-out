import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { act, mark, type Action } from '../src/career/act.ts';
import { C, EVENTS, PEOPLE } from '../src/career/data.ts';
import { carries, nightSetup, poundsOver, reelSetup, settle, sparSetup } from '../src/career/night.ts';
import { findReels } from '../src/career/reels.ts';
import { endWeek, enterCup, file, newCareer, nextCup, place, weekBooks, weekNet } from '../src/career/week.ts';
import { makeKid } from '../src/career/people.ts';
import type { Fight } from '../src/sim/types.ts';
import type { Career } from '../src/career/types.ts';
import { preset } from '../src/sim/build.ts';
import { HABITS } from '../src/sim/config.ts';
import { create, step } from '../src/sim/engine.ts';
import { career } from '../tools/manager.ts';
import type { GoldenCareer } from '../tools/goldencareer.ts';

const fresh = (seed = 5): Career => newCareer(seed, 'Test', preset(), false);
/** A night that went his way, on points, without a mark on him. */
const win = { result: { winner: 0, method: 'DEC', round: 3 }, f: [{ cut: 0, swellL: 0, swellR: 0, wear: 0, kds: 0 }], coach: { trust: 600 } } as unknown as Fight;

test('recorded careers play back to the same marks, week by week', () => {
  const list = JSON.parse(readFileSync(new URL('./golden-careers.json', import.meta.url), 'utf8')) as GoldenCareer[]; assert.ok(list.length >= 5);
  for (const g of list) { const c = newCareer(g.seed, g.gym, g.me, g.made); const marks: number[] = []; for (const a of g.actions) { act(c, a); if (a.k === 'end' || a.k === 'monday') marks.push(mark(c)); } assert.deepEqual(marks, g.marks, g.name); assert.deepEqual([c.week, c.money, c.end], g.result, g.name); }
});

test('the manager side is plain whole numbers: no clock, no chance of its own, no browser', () => {
  for (const f of readdirSync('src/career')) { const code = readFileSync(`src/career/${f}`, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(code, /Math\.(random|sin|cos|tan|atan2?|sqrt|hypot|pow|exp|log)|\bDate\b|performance|localStorage|(?<!\.)\bwindow\b|(?<!\.)\bdocument\b|setTimeout/, f); }
  const walk = (v: unknown, at: string): void => { if (typeof v === 'number') assert.ok(Number.isSafeInteger(v), `${at} = ${v}`); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`); };
  career('complete', 77, 14, (_a, c) => walk(c, 'c')); career('sleepwalker', 78, 14, (_a, c) => walk(c, 'c'));
});

test('a career survives being saved in the middle', () => {
  const log: Action[] = []; let c = fresh(9); career('manager', 9, 12, (a) => log.push(a)); const c2 = newCareer(9, 'Test', { ...preset(), weight: 'light' }, false); c = newCareer(9, 'Test', { ...preset(), weight: 'light' }, false);
  for (const a of log) { act(c, a); act(c2, a); c = JSON.parse(JSON.stringify(c)) as Career; } assert.equal(mark(c), mark(c2));
});

test('evenings run out, and nothing free costs one', () => {
  const c = fresh(); assert.equal(c.evenings, 3); const m = c.men[0]; const him = c.offers.find((o) => o.man === m.id)!; act(c, { k: 'accept', offer: him.id }); act(c, { k: 'work', man: m.id, work: 'bags' }); assert.equal(c.evenings, 3); const cash = c.money;
  assert.equal(act(c, { k: 'reel', rival: him.rival }), 0); assert.equal(c.money, cash, 'tape of a man you signed is free'); assert.equal(act(c, { k: 'spar', man: m.id }), true); assert.equal(act(c, { k: 'talk', man: m.id }), true); assert.equal(c.money, cash - C.mealCost);
  assert.equal(act(c, { k: 'reel', rival: him.rival }), -1); assert.equal(act(c, { k: 'spar', man: m.id }), false);
});

test('two men sparring need no hired help', () => {
  const c = fresh(); c.men.push(makeKid(c, 'middle')); c.men.forEach((m) => { m.work = 'road'; }); const base = weekNet(c); c.men[0].work = 'spar'; assert.equal(weekNet(c), base - C.sparCost); c.men[1].work = 'spar'; assert.equal(weekNet(c), base);
});

test('beat a man above you and his place is yours; the ladder never loses or doubles anyone', () => {
  let moved = 0;
  for (const seed of [3, 4, 5]) career('complete', seed, 24, (_a, c) => {
    for (const w of ['light', 'middle', 'heavy'] as const) { const l = c.ladder[w]; assert.equal(new Set(l).size, l.length); assert.equal(l.filter((id) => c.rivals[id]).length, C.ladder.men, `${w} keeps all its rivals`); for (const id of l) if (!c.rivals[id]) { assert.ok(l.indexOf(id) <= C.ladder.ranked); moved++; } }
  });
  assert.ok(moved > 0, 'someone of yours got ranked');
});

test('a tired man starts emptier, a heavy man has to sweat, and drilled answers go in with him', () => {
  const c = fresh(8); const m = c.men[0]; act(c, { k: 'accept', offer: c.offers.find((o) => o.man === m.id)!.id }); m.fresh = 100; m.over = 0; m.combos = []; const him = c.rivals[m.bout!.rival]; const f = file(c, him.id);
  act(c, { k: 'write', of: 'rival', id: him.id, trigger: him.habits[0].trigger, behavior: him.habits[0].behavior, at: 0 }); m.knows[him.habits[0].behavior] = 3; assert.equal(f.notes.length, 1);
  const good = nightSetup(c, m, carries(c, m), 'made'); assert.equal(good.form!.tank, 1000); assert.equal(good.calls.length, 1); assert.equal(good.form!.own[him.habits[0].behavior], C.drill.own[3]);
  m.fresh = 40; m.over = 4; assert.equal(poundsOver(m), 4); const bad = nightSetup(c, m, [], 'sweat'); assert.equal(bad.form!.tank, 1000 - Math.trunc(60 * C.form.tankPer / 10) - 4 * C.form.sweatPerPound); m.weight = 'heavy'; assert.equal(poundsOver(m), 0);
});

test('three reels of any man show both his real habits, about as often as he does them', () => {
  let tot = 0; let n = 0;
  for (const seed of [1, 2]) for (const r of Object.values(newCareer(seed, 'x', preset(), false).rivals)) {
    if (r.level % 3) continue; const reels = findReels((s) => reelSetup(r, s), r.habits, r.noise, seed * 100 + r.level, 3, 30, [660, 840, 1000]); const seen: Record<string, number> = {}; const trig: Record<string, number> = {};
    for (const x of reels) { const su = reelSetup(r, x.seed); const s = create(su); while (s.tick < x.from + x.len - 60) for (const e of step(s, su)) if (e.k === 'trigger' && e.f === 1 && s.tick >= x.from + 15) { seen[`${e.trigger}:${e.behavior}`] = (seen[`${e.trigger}:${e.behavior}`] ?? 0) + 1; trig[e.trigger] = (trig[e.trigger] ?? 0) + 1; } }
    for (const h of r.habits) { const v = seen[`${h.trigger}:${h.behavior}`] ?? 0; assert.ok(v >= 2, `${r.name} ${h.trigger}:${h.behavior} shows ${v}`); tot += v / trig[h.trigger]; n++; }
  }
  assert.ok(Math.abs(tot / n - 0.7) < 0.1, `shown ${tot / n}`);
});

test('people are made from the habit table, and every event has two answers', () => {
  const known = new Set(HABITS.table.map((h) => `${h.trigger}:${h.behavior}`)); const c = newCareer(12, 'x', preset(), false);
  for (const r of Object.values(c.rivals)) { assert.equal(r.habits.length, 2); for (const h of [...r.habits, ...r.noise]) assert.ok(known.has(`${h.trigger}:${h.behavior}`)); }
  for (const k of [makeKid(c, 'light'), makeKid(c, 'heavy')]) { assert.ok(k.flaws.length); create(sparSetup(k, 1)); for (const s of Object.keys(k.stats) as (keyof typeof k.stats)[]) assert.ok(k.top[s] > k.stats[s]); }
  for (const e of EVENTS) assert.ok(e.text && e.a.say && e.a.then && e.b.say && e.b.then); assert.ok(PEOPLE.names.length >= C.ladder.men * 3 - 2); assert.equal(place(c, c.men[0].id, 'middle'), C.ladder.men);
});

test('the books on screen are the books that get paid, and a quiet week is never a loss', () => {
  const c = fresh(3); assert.ok(weekNet(c) > 0, `first week nets ${weekNet(c)}`); const cash = c.money; const books = weekBooks(c); act(c, { k: 'end' });
  assert.equal(c.money, cash + books.reduce((a, l) => a + l.n, 0)); assert.deepEqual(c.books, books);
  const idle = fresh(4); for (let w = 0; w < 30 && !idle.end; w++) { act(idle, { k: 'end' }); while (idle.nights.length) settle(idle, idle.men[0], win, 'made'); } assert.notEqual(idle.end, 'broke'); assert.ok(idle.money >= C.start.money);
});

test('nobody else comes until your first man has won three, and then three do', () => {
  let opened = 0;
  for (const seed of [11, 12, 13]) { let was = false; career('complete', seed, 24, (_a, c) => {
    if (!c.open) { assert.equal(c.men.length, 1); assert.equal(c.kids.length, 0); return; }
    if (!was) { was = true; opened++; assert.ok(c.men[0].rec.w >= C.open.wins); assert.equal(c.kids.length, C.open.kids); }
  }); }
  assert.ok(opened >= 2);
});

test('amateur bouts are three short rounds', () => {
  const c = fresh(); act(c, { k: 'accept', offer: c.offers[0].id }); const su = nightSetup(c, c.men[0], [], 'made'); assert.equal(su.rounds, 3); assert.equal(su.roundTicks, C.bout.roundTicks); assert.equal(su.clockSeconds, 120);
});

test('a tournament is a semi-final and a final on the same night', () => {
  const c = fresh(6); c.week = nextCup(c).week - 1; const m = c.men[0]; assert.ok(enterCup(c, m)); assert.equal(m.bout!.cup, 1); endWeek(c); assert.equal(c.nights.length, 0); endWeek(c); assert.ok(c.nights.includes(m.id));
  const first = m.bout!.rival; settle(c, m, win, 'made'); assert.equal(m.bout!.cup, 2); assert.notEqual(m.bout!.rival, first); assert.ok(c.nights.includes(m.id)); const n = c.members;
  settle(c, m, win, 'made'); assert.equal(m.bout, null); assert.equal(c.cups.length, 1); assert.equal(c.nights.length, 0); assert.ok(c.members > n);
});

test('each goal pays once', () => {
  const c = fresh(); const him = c.offers[0].rival; const h = c.rivals[him].habits; const cash = c.money;
  act(c, { k: 'write', of: 'rival', id: him, trigger: h[0].trigger, behavior: h[0].behavior, at: 0 }); const paid = C.goals.find((g) => g.id === 'note')!.money; assert.equal(c.money, cash + paid);
  act(c, { k: 'write', of: 'rival', id: him, trigger: h[1].trigger, behavior: h[1].behavior, at: 0 }); assert.equal(c.money, cash + paid);
});

test('every look anyone can be given has art and colours for it', () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
  const B = read('builder'); const P = read('people'); const art = read('sprites'); const L = read('look');
  const O = B.options; const every = (k: string, p: string): string[] => [...new Set<string>([...O[k], ...(P[p] ?? [])])];
  for (const h of every('hair', 'hairs')) assert.ok(h === 'bald' || (art.hair[h]?.front && art.hair[h]?.back), `hair ${h}`);
  for (const b of every('beard', 'beards')) assert.ok(!b || (art.beard[b]?.front && art.beard[b]?.back), `beard ${b}`);
  for (const c of [...every('skin', 'skins'), ...every('color', 'colors'), ...O.boots]) assert.ok(L.ramps[c], `colour ${c}`);
  for (const c of every('hairColor', 'hairColors')) assert.ok(L.ramps[c === 'black' ? 'jet' : c], `hair colour ${c}`);
  for (const b of every('build', 'builds')) assert.ok(L.builds[b], `build ${b}`);
  for (const c of [...P.trunks, ...P.trims, ...P.gloveCols]) assert.ok(L.ramps[c], `kit colour ${c}`);
});

test('one specialist a week, paid immediately, with effects that survive a save', () => {
  const c=fresh();
  const m=c.men[0];
  c.money=500;
  assert.equal(act(c,{k:'hire',specialist:'assistant'}),true);
  assert.equal(c.evenings,4);
  assert.equal(c.money,355);
  assert.equal(act(c,{k:'hire',specialist:'partner'}),false);
  const saved=JSON.parse(JSON.stringify(c));
  assert.equal(act(saved,{k:'hire',specialist:'physio'}),false);
  act(c,{k:'end'});
  assert.equal(c.evenings,3);
  m.swellR=32; m.fresh=80;
  assert.equal(act(c,{k:'hire',specialist:'physio'}),true);
  assert.equal(m.swellR,8);
  assert.equal(m.fresh,98);
  act(c,{k:'end'});
  m.work='spar'; m.sharp=51; c.money=159;
  assert.equal(act(c,{k:'hire',specialist:'partner'}),false);
  c.money++;
  assert.equal(act(c,{k:'hire',specialist:'partner'}),true);
  assert.equal(c.money,0);
  assert.equal(m.sharp,69);
  assert.ok(!weekBooks(c).some(l=>l.k==='partner'));
});

test('a night in the cab can pay off debt but costs an evening and cannot be repeated', () => {
  const c = fresh();
  c.money = -20;
  assert.equal(act(c,{k:'cab'}), C.cab.pay);
  assert.equal(c.evenings, 2);
  assert.equal(c.money, C.cab.pay - 20);
  assert.equal(act(JSON.parse(JSON.stringify(c)),{k:'cab'}), 0);
  act(c,{k:'end'});
  assert.equal(act(c,{k:'cab'}), C.cab.pay);
  c.evenings = 0;
  delete c.used.cab;
  assert.equal(act(c,{k:'cab'}), 0);
});
