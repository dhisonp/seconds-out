import test from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../src/view/layout.ts';

/** Points and dots per point: phones, every current iPad shape both ways up and in split view, and Mac windows from small to large. */
const WINDOWS: [string, number, number, number][] = [
  ['phone', 390, 844, 3], ['big phone', 430, 932, 3], ['laptop', 1280, 800, 1],
  ['iPad', 820, 1180, 2], ['iPad on its side', 1180, 820, 2], ['iPad mini', 744, 1133, 2], ['iPad mini on its side', 1133, 744, 2], ['older iPad', 768, 1024, 2], ['older iPad on its side', 1024, 768, 2],
  ['iPad 11', 834, 1210, 2], ['iPad 11 on its side', 1210, 834, 2], ['iPad 13', 1032, 1376, 2], ['iPad 13 on its side', 1376, 1032, 2], ['iPad half', 590, 820, 2], ['iPad third', 375, 1180, 2],
  ['small Mac window', 800, 560, 2], ['Mac', 1440, 900, 2], ['big Mac', 1728, 1117, 2], ['tall Mac window', 700, 1000, 2], ['Mac on a big display', 2560, 1300, 1],
];
const PAGES = ['title', 'builder', 'builder2', 'gym', 'tape', 'spar', 'kids', 'pads', 'night', 'fight', 'corner', 'radio', 'result', 'after', 'end'];

test('every window gets a ring both men fit in and a bench wide enough to read', () => {
  for (const [name, w, h, dots] of WINDOWS) for (const page of PAGES) {
    const f = layout(w, h, dots, page); const say = `${name}, ${page}: ${JSON.stringify(f)}`;
    assert.equal(f.u * dots, Math.round(f.u * dots), `whole dots. ${say}`);
    assert.ok(f.ring[0] >= 180 && f.ring[1] >= 100, `ring. ${say}`); assert.ok(f.bench[0] >= 185, `bench. ${say}`);
    const [pw, ph] = [Math.ceil(w / f.u), Math.ceil(h / f.u)];
    if (f.mode === 'full') assert.deepEqual(f.ring, [pw, ph], `the picture fills it. ${say}`); else assert.equal(f.mode === 'side' ? f.ring[0] + f.bench[0] : f.ring[1] + f.bench[1], f.mode === 'side' ? pw : ph, `nothing left over. ${say}`);
    if (page === 'gym' && f.mode === 'full') assert.ok(pw >= 400 && ph >= 240, `room for the gym and three cards. ${say}`);
  }
});

test('the gym in a small window asks for the tighter bar', () => {
  assert.equal(layout(800, 560, 2, 'gym').roomy, false); assert.equal(layout(1024, 768, 2, 'gym').roomy, true); assert.equal(layout(1440, 900, 2, 'gym').roomy, true);
});
