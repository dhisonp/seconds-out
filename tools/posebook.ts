// Every pose worth looking at on its own, set up by hand rather than fished out of a fight.
import { create } from '../src/sim/engine.ts';
import { fightSetup, preset, type Look } from '../src/sim/build.ts';
import { HABITS, PUNCH } from '../src/sim/config.ts';
import type { Act, Behavior, Fight, Fighter } from '../src/sim/types.ts';
import { Animator, type Body, type Special } from '../src/view/animator.ts';
import { buildFor } from '../src/view/builds.ts';
import type { Build } from '../src/view/rig.ts';

export const HABIT_ORDER = Object.keys(HABITS.behaviors) as Behavior[];
const still = (): Fight => { const s = create(fightSetup(5, preset(), 0, { calls: [], conditioning: false, defense: false, flaw: false })); s.f[0].x = 640; s.f[1].x = -640; s.f[0].z = s.f[1].z = 0; for (const f of s.f) { f.act = 'guard'; f.mv = null; f.q = []; } return s; };
const arm = (f: Fighter, p: number, wind: number, body = false): void => { const d = PUNCH[p]; f.act = 'punch'; f.t = 0; f.dur = d.dur; f.arms[d.arm as 0 | 1] = { p, t: 0, hit: d.hit + wind, dur: d.dur + wind, wind, body, ans: 0, pay: false, sharp: 0, res: 3 }; };

/** Run a pose to its telling moment. `side` 1 faces right with his chest to us, 0 faces left with his back to us. */
function shoot(builds: [Build, Build], side: 0 | 1, set: (f: Fighter) => void, ticks: number, each: (f: Fighter) => void = () => {}, special: Special = null): { body: Body; s: Fight; a: Animator } {
  const s = still(); const a = new Animator(builds); a.special[side] = special; a.snap(s); const f = s.f[side]; set(f);
  for (let i = 0; i < ticks; i++) { f.t++; for (const q of f.arms) if (q) q.t++; if (f.flaw) f.flawT++; each(f); a.tick(s); }
  return { body: a.frame(s).f[side], s, a };
}

/** A habit at its clearest, or the clean way of doing the same thing at the same instant. */
export function habit(b: Behavior, flawed: boolean, builds: [Build, Build], side: 0 | 1 = 1): ReturnType<typeof shoot> {
  const flaw = (f: Fighter, d: number): void => { if (flawed) { f.flaw = b; f.flawT = 0; f.flawDur = d; } };
  const act = (f: Fighter, a: Act, dur: number): void => { f.act = a; f.t = 0; f.dur = dur; };
  const w = side ? 1 : -1;
  switch (b) {
    case 'dropRight': return shoot(builds, side, (f) => { arm(f, 1, 0); flaw(f, 46); }, 14);
    case 'lowJab': return shoot(builds, side, (f) => { arm(f, 1, 0); flaw(f, 44); }, 25);
    case 'pullRight': return shoot(builds, side, (f) => { arm(f, 2, flawed ? 18 : 0); flaw(f, 38); }, flawed ? 15 : 5);
    case 'bendWaist': return shoot(builds, side, (f) => { act(f, flawed ? 'bend' : 'slip', flawed ? 42 : 25); f.dir = 1; flaw(f, 42); }, flawed ? 18 : 11);
    case 'straightBack': return shoot(builds, side, (f) => { if (flawed) flaw(f, 62); else act(f, 'cover', 34); }, 20, (f) => { if (flawed) f.x -= 12 * w; });
    case 'elbowsWide': return shoot(builds, side, (f) => { act(f, flawed ? 'wide' : 'cover', flawed ? 58 : 34); flaw(f, 58); }, 18);
    case 'handsDrop': return shoot(builds, side, (f) => { if (flawed) act(f, 'breathe', 60); flaw(f, 60); }, 26);
    case 'circleLeft': return shoot(builds, side, (f) => flaw(f, 58), 30, (f) => { f.z += (flawed ? -17 : 9) * w; });
  }
}

export interface Pose { name: string; body: Body }
export function posebook(l: Look, side: 0 | 1): Pose[] {
  const B: [Build, Build] = [buildFor(l, 'middle'), buildFor(l, 'middle')]; const out: Pose[] = [];
  const add = (name: string, set: (f: Fighter) => void, ticks: number, special: Special = null): void => { out.push({ name, body: shoot(B, side, set, ticks, undefined, special).body }); };
  const act = (a: Act, dur: number, more: Partial<Fighter> = {}) => (f: Fighter): void => { f.act = a; f.t = 0; f.dur = dur; f.hitDir = 0; Object.assign(f, more); };
  for (let i = 0; i < 4; i++) add(`guard-${i + 1}`, () => {}, 12 + i * 12);
  add('set', act('set', 40), 20);
  for (const p of [1, 2, 3, 4, 5, 6]) { const d = PUNCH[p]; add(`punch-${p}-start`, (f) => arm(f, p, 0), Math.max(3, Math.round(d.hit * 0.45))); add(`punch-${p}-land`, (f) => arm(f, p, 0), d.hit); add(`punch-${p}-back`, (f) => arm(f, p, 0), d.hit + Math.round((d.dur - d.hit) * 0.45)); }
  add('punch-3-body', (f) => arm(f, 3, 0, true), PUNCH[3].hit);
  add('slip-in', act('slip', 25, { dir: 1 }), 11); add('slip-out', act('slip', 25, { dir: -1 }), 11); add('cover', act('cover', 34), 16);
  add('hit-head', act('hit', 20, { hitForce: 26 }), 5); add('hit-turned', act('hit', 20, { hitForce: 26, hitDir: 1 }), 5); add('hit-body', act('hit', 22, { hitForce: 26, hitBody: true }), 6); add('stunned', act('stun', 50), 20);
  add('fall-1', act('down', 99), 8); add('fall-2', act('down', 99), 16); add('down', act('down', 99), 60); add('up-1', act('up', 46), 14); add('up-2', act('up', 46), 26);
  add('tired', (f) => { f.stam = 120; f.tank = 300; }, 40); add('marked', (f) => { f.stam = 120; f.tank = 300; f.swellL = 90; f.swellR = 80; f.cut = 80; }, 40);
  add('win', () => {}, 20, 'win'); for (let i = 0; i < 4; i++) add(`skip-${i + 1}`, () => {}, 24 + i * 6, 'skip'); add('stand', () => {}, 20, 'stand'); add('sit', () => {}, 20, 'sit');
  for (const b of HABIT_ORDER) out.push({ name: `habit-${b}`, body: habit(b, true, B, side).body });
  return out;
}
