import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { create, replay, step, totals } from '../src/sim/engine.ts';
import { fightSetup, OPPONENTS, preset, tapeSetup } from '../src/sim/build.ts';
import { CALLS, HABITS } from '../src/sim/config.ts';
import type { Ev, Fight, Input, Trigger } from '../src/sim/types.ts';
import { play } from '../tools/bots.ts';
import { sums, type Golden } from '../tools/golden.ts';

const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8')) as Golden[];
const none = { calls: [], conditioning: false, defense: false, flaw: false };
const first = OPPONENTS[0].habits[0];
const drilled = { ...none, calls: [{ id: 'c0', kind: 'answer' as const, trigger: first.trigger, behavior: first.behavior, drilled: true }] };

test('twenty recorded fights replay to the same checksums', () => {
  assert.equal(golden.length, 20);
  for (const g of golden) assert.deepEqual(sums(g.setup, g.inputs), { sums: g.sums, ticks: g.ticks, result: g.result }, g.name);
});

test('the engine is plain integers: no clock, no chance, no browser, no fractions', () => {
  for (const f of readdirSync('src/sim')) { const code = readFileSync(`src/sim/${f}`, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(code, /Math\.(random|sin|cos|tan|atan2?|sqrt|hypot|pow|exp|log)|\bDate\b|performance|(?<!\.)\bwindow\b|(?<!\.)\bdocument\b|setTimeout/, f); }
  const walk = (v: unknown, at: string): void => { if (typeof v === 'number') assert.ok(Number.isSafeInteger(v), `${at} = ${v}`); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`); };
  play('good', 1, 42, (s) => { if (s.tick % 97 === 0) walk(s, 's'); });
});

test('stepping never touches the setup or anything shared', () => {
  const setup = fightSetup(9, preset(), 1, none); const before = JSON.stringify(setup);
  const a = replay(setup, [], 4000); const b = create(setup); const c = create(fightSetup(10, preset(), 2, none));
  while (b.tick < 4000) { step(b, setup); step(c, fightSetup(10, preset(), 2, none)); }
  assert.deepEqual(a, b); assert.equal(JSON.stringify(setup), before);
});

test('a call is heard a beat later and he is ready for about a second', () => {
  const setup = fightSetup(3, preset(), 0, drilled); const s = create(setup); while (s.tick < 200) step(s, setup);
  let heard = -1; let end = -1; step(s, setup, [{ t: s.tick, k: 'call', id: 'c0' }]); const from = s.tick;
  for (let i = 0; i < 200 && end < 0; i++) for (const e of step(s, setup)) { if (e.k === 'heard' && heard < 0) { heard = s.tick - from; assert.ok(e.ok); } if (e.k === 'primeEnd' || e.k === 'answer') end = s.tick - from; }
  const reg = heard * 1000 / 60; assert.ok(reg >= 180 && reg <= 260, `heard after ${reg} ms`);
  assert.ok(CALLS.primed * 1000 / 60 > 1000 && CALLS.primed * 1000 / 60 < 1200); assert.ok(end > heard && end <= heard + CALLS.primed + CALLS.lateGrace + 60);
});

test('on tape a real habit shows about 70% of the time and a false one about 15%', () => {
  for (let o = 0; o < 3; o++) {
    const seen: Record<string, number> = {}; const trig: Partial<Record<Trigger, number>> = {};
    for (let n = 0; n < 60; n++) { const setup = tapeSetup(900 + n, o); const s = create(setup); while (s.tick < 2600) for (const e of step(s, setup)) if (e.k === 'trigger' && e.f === 1) { trig[e.trigger] = (trig[e.trigger] ?? 0) + 1; if (e.behavior) seen[`${e.trigger}:${e.behavior}`] = (seen[`${e.trigger}:${e.behavior}`] ?? 0) + 1; } }
    const rate = (h: { trigger: Trigger; behavior: string }): number => (seen[`${h.trigger}:${h.behavior}`] ?? 0) / (trig[h.trigger] ?? 1);
    for (const h of OPPONENTS[o].habits) assert.ok(Math.abs(rate(h) - 0.7) < 0.08, `${OPPONENTS[o].name} ${h.trigger}:${h.behavior} ${rate(h).toFixed(2)}`);
    for (const h of OPPONENTS[o].noise) assert.ok(rate(h) > 0.06 && rate(h) < 0.24, `${OPPONENTS[o].name} false ${h.trigger}:${h.behavior} ${rate(h).toFixed(2)}`);
  }
});

test('the corner allows two jobs and one way of saying it', () => {
  const setup = fightSetup(21, preset(), 0, none); let s: Fight | null = null; const t = create(setup);
  while (t.phase !== 'over' && t.tick < 9000) { step(t, setup); if (t.phase === 'corner') { s = t; break; } }
  assert.ok(s, 'reached the corner'); const go = (i: Record<string, unknown>): Ev[] => step(s!, setup, [{ t: s!.tick, ...i } as unknown as Input]);
  assert.equal(s!.corner!.left, 2); go({ k: 'corner', act: 'breathe' }); go({ k: 'corner', act: 'treat' }); assert.equal(s!.corner!.left, 0);
  const plan = s!.plan; go({ k: 'corner', act: 'plan', plan: plan === 'body' ? 'box' : 'body' }); assert.equal(s!.plan, plan, 'a third job is refused');
  go({ k: 'tone', id: 'calm' }); const tone = { ...s!.tone }; go({ k: 'tone', id: 'hard' }); assert.deepEqual(s!.tone, tone, 'he only listens to one tone');
});

test('the towel ends it, and rounds are scored on the ten-point must', () => {
  const setup = fightSetup(5, preset(), 1, none); const s = replay(setup, [{ t: 900, k: 'towel' }]); assert.deepEqual([s.result!.method, s.result!.winner], ['TOWEL', 1]);
  for (let n = 0; n < 12; n++) { const e = play('late', 1, 300 + n).end; for (const [a, b] of e.cards.flat()) { assert.ok(Math.max(a, b) === 10 && Math.min(a, b) >= 6, `${a}-${b}`); } if (e.result!.method === 'DEC') { const w = totals(e).filter(([a, b]) => (e.result!.winner ? b > a : a > b)).length; assert.ok(w >= 2, 'at least two judges agree with a decision'); } }
});

test('the big moment is only ever a called answer that landed clean', () => {
  for (let n = 0; n < 15; n++) { let called = false; const p = play(n % 2 ? 'good' : 'silent', n % 3, 500 + n, (_s, ev) => { for (const e of ev) { if (e.k === 'heard' && e.ok) called = true; if (e.k === 'payoff') { assert.equal(e.f, 0); assert.ok(called); assert.ok(ev.some((x) => x.k === 'land' && x.clean && x.f === 0)); } } }); if (n % 2 === 0) assert.equal(p.payoffs, 0); }
});

test('every habit in the table has a sentence, a call and an answer', () => {
  assert.equal(HABITS.table.length, 8);
  for (const h of HABITS.table) { assert.ok(HABITS.triggers[h.trigger].mark); const b = HABITS.behaviors[h.behavior]; assert.ok(b.mark && b.call && b.answer.some((a) => a.pay)); }
});
