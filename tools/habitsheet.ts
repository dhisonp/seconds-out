// Each habit beside its clean version, frozen at the same moment, at the size a phone shows. Writes media/habits.png.
// node tools/habitsheet.ts [opponent 1-3] [out.png] [scale]
import { mkdirSync } from 'node:fs';
import { create } from '../src/sim/engine.ts';
import { fightSetup, OPPONENTS, preset } from '../src/sim/build.ts';
import type { Behavior } from '../src/sim/types.ts';
import { Animator } from '../src/view/animator.ts';
import { buildFor } from '../src/view/builds.ts';
import { apart, drawMan } from '../src/view/man.ts';
import { hex, Px } from '../src/view/px.ts';
import { savePng } from './png.ts';

const opp = Number(process.argv[2] ?? 1) - 1; const out = process.argv[3] ?? 'media/habits.png'; const scale = Number(process.argv[4] ?? 2);
const order: Behavior[] = ['dropRight', 'lowJab', 'pullRight', 'bendWaist', 'straightBack', 'elbowsWide', 'handsDrop', 'circleLeft'];
const me = preset(); const o = OPPONENTS[opp];
const CW = 180; const CH = 132;
const sheet = new Px(CW * 4 + 6, CH * 4).clear(hex('#4a5268'));

order.forEach((b, n) => [false, true].forEach((flawed, k) => {
  const s = create(fightSetup(5, me, opp, { calls: [], conditioning: false, defense: false, flaw: false }));
  const B = [buildFor(me.look, 'middle'), buildFor(o.look, 'middle')] as [ReturnType<typeof buildFor>, ReturnType<typeof buildFor>];
  const a = new Animator(B);
  s.f[0].x = 640; s.f[1].x = -640; s.f[0].z = 0; s.f[1].z = 0;
  for (const f of s.f) { f.act = 'guard'; f.mv = null; f.q = []; }
  a.snap(s);
  const f = s.f[1];
  const arm = (p: number, hit: number, dur: number, wind: number): void => { f.act = 'punch'; f.dur = dur; f.t = 0; f.arms[p === 2 ? 1 : 0] = { p, t: 0, hit: hit + wind, dur: dur + wind, wind, body: false, ans: 0, pay: false, sharp: 0, res: 0 }; };
  const flaw = (d: number): void => { if (flawed) { f.flaw = b; f.flawT = 0; f.flawDur = d; } };
  let at = 20;
  if (b === 'dropRight') { arm(1, 10, 27, 0); flaw(46); at = 14; }
  if (b === 'lowJab') { arm(1, 10, 27, 0); flaw(44); at = 25; }
  if (b === 'pullRight') { arm(2, 13, 34, flawed ? 18 : 0); flaw(38); at = flawed ? 15 : 5; }
  if (b === 'bendWaist') { f.act = flawed ? 'bend' : 'slip'; f.t = 0; f.dur = flawed ? 42 : 25; f.dir = 1; flaw(42); at = flawed ? 18 : 11; }
  if (b === 'straightBack') { if (flawed) flaw(62); else { f.act = 'cover'; f.t = 0; f.dur = 34; } }
  if (b === 'elbowsWide') { f.act = flawed ? 'wide' : 'cover'; f.t = 0; f.dur = flawed ? 58 : 34; flaw(58); at = 18; }
  if (b === 'handsDrop') { if (flawed) { f.act = 'breathe'; f.t = 0; f.dur = 60; } flaw(60); at = 26; }
  if (b === 'circleLeft') { flaw(58); at = 30; }
  for (let i = 0; i < at; i++) {
    f.t++; for (const q of f.arms) if (q) q.t++; if (f.flaw) f.flawT++;
    if (b === 'straightBack' && flawed) f.x -= 12;
    if (b === 'circleLeft') f.z += flawed ? -17 : 9;
    a.tick(s);
  }
  const fr = a.frame(s); const g = Math.hypot(s.f[0].x - f.x, s.f[0].z - f.z) / 1000; const [ax, ay] = apart(g);
  const x0 = ((n % 2) * 2 + k) * CW + (n % 2 ? 6 : 0) + CW / 2; const y0 = Math.floor(n / 2) * CH + 120;
  if (flawed) sheet.rect(x0 - CW / 2, y0 - 120, CW, CH, hex('#6a4a58'));
  const d1 = drawMan(fr.f[1], o.look, B[1], 1); const d0 = drawMan(fr.f[0], me.look, B[0], 0);
  sheet.blit(d1.s, Math.round(x0 - ax / 2) - d1.ox, Math.round(y0 - ay / 2) - d1.oy);
  sheet.blit(d0.s, Math.round(x0 + ax / 2) - d0.ox, Math.round(y0 + ay / 2) - d0.oy);
}));
mkdirSync('media', { recursive: true });
savePng(sheet, out, scale);
