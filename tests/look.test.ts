import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { OPPONENTS, preset } from '../src/sim/build.ts';
import { HABITS } from '../src/sim/config.ts';
import { buildFor } from '../src/view/builds.ts';
import type { Build } from '../src/view/rig.ts';
import { FONTS, glyph, type FontId } from '../src/view/letters.ts';
import { drawMan } from '../src/view/man.ts';
import { bundle } from '../tools/build.ts';
import { habit, HABIT_ORDER } from '../tools/posebook.ts';

const json = (f: string): Record<string, unknown> => JSON.parse(readFileSync(`data/${f}.json`, 'utf8'));
const strings = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.entries(v).filter(([k]) => k !== '_note').flatMap(([, x]) => strings(x)) : []);

test('each habit changes the outline of the man, not just the colours inside it', () => {
  for (const o of OPPONENTS) { const B = [buildFor(preset().look, 'middle'), buildFor(o.look, 'middle')] as [Build, Build];
    for (const b of HABIT_ORDER) {
      const [clean, bad] = [false, true].map((k) => { const d = drawMan(habit(b, k, B).body, o.look, B[1], 1); return new Set([...d.s.d].flatMap((c, i) => (c ? [`${(i % d.s.w) - d.ox},${Math.floor(i / d.s.w) - d.oy}`] : []))); });
      const moved = [...bad].filter((p) => !clean.has(p)).length + [...clean].filter((p) => !bad.has(p)).length;
      if (b !== 'circleLeft') assert.ok(moved / clean.size > 0.07, `${o.name} ${b}: ${(moved / clean.size * 100).toFixed(0)}% of the outline moves`);   // circling shows in where he goes, not in how he stands
    } }
});

test('every character the game can show has been drawn', () => {
  const lines = [...['text', 'calls', 'camp', 'corner', 'opponents', 'builder', 'people', 'events'].flatMap((f) => strings(json(f))), ...Object.values(HABITS.behaviors).flatMap((b) => [b.mark, b.call]), ...Object.values(HABITS.triggers).map((t) => t.mark)];
  for (const f of ['text', 'bill', 'pen'] as FontId[]) for (const c of new Set(f === 'text' ? lines.join('') : [...Object.values(HABITS.behaviors).flatMap((b) => [b.call, ...(f === 'pen' ? [b.mark] : [])]), ...OPPONENTS.map((o) => o.name), ...(json('people').names as string[]), ...(json('people').kids as string[]), ...(json('text').gyms as string[]).map((g) => g.toUpperCase()), ...(f === 'bill' ? ['$0123456789'] : [])].join(''))) if (c !== ' ' && !'{}'.includes(c)) assert.ok(glyph(f, c), `${f} has no "${c}" (${Object.keys(FONTS[f].glyphs).length} drawn)`);
});

test('the name of the game is written once', () => {
  const title = json('text').title as string; const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of walk('src')) assert.ok(!readFileSync(f, 'utf8').includes(title), f);
});

test('the build is one page that asks the network for nothing', async () => {
  const html = await bundle(); assert.match(html, /default-src 'none'/); assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)=/i); assert.doesNotMatch(html, /url\(["']?https?:|@import|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
  // Keep the original code budget and allow the embedded art, headline font and 64s theme.
  assert.ok(html.replace(/data:(image|audio|font)\/[^;]+;base64,[A-Za-z0-9+/=]+/g, '').length < 1_000_000);
  assert.ok(html.length < 5_500_000);
});
