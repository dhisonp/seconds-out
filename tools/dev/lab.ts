// Dev page: puts fighters into any engine state and draws it. Used by the screenshot tools.
import { create, step } from '../../src/sim/engine.ts';
import { fightSetup, OPPONENTS, PARTNER, preset, tapeSetup } from '../../src/sim/build.ts';
import type { Fight, FightSetup, Input } from '../../src/sim/types.ts';
import { Animator } from '../../src/view/animator.ts';
import { buildFor } from '../../src/view/builds.ts';
import { Stage } from '../../src/view/stage.ts';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'image-rendering:pixelated;display:block';
document.body.style.margin = '0';
document.body.append(canvas);
const stage = new Stage(canvas, true);
let anim: Animator; let s: Fight; let setup: FightSetup; let tape = false;

const lab = {
  size(w: number, h: number) { stage.resize(w, h); },
  start(opp: number, seed: number, isTape: boolean) {
    tape = isTape;
    setup = isTape ? tapeSetup(seed, opp) : fightSetup(seed, preset(), opp, { calls: [], conditioning: false, defense: false, flaw: false });
    const looks = [isTape ? PARTNER.look : preset().look, OPPONENTS[opp].look] as const;
    const builds = [buildFor(looks[0], 'middle'), buildFor(looks[1], 'middle')] as [ReturnType<typeof buildFor>, ReturnType<typeof buildFor>];
    stage.setFighters([looks[0], looks[1]], builds);
    anim = new Animator(builds);
    s = create(setup);
    anim.snap(s);
  },
  run(n: number, inputs: Input[] = []) {
    for (let i = 0; i < n; i++) { step(s, setup, inputs.filter((x) => x.t === s.tick)); anim.tick(s); }
  },
  /** Advance the pose only, after hand-editing the state. */
  hold(n: number, fn: string) { const f = new Function('s', 'i', fn); for (let i = 0; i < n; i++) { f(s, i); anim.tick(s); } },
  draw(zoom = 1) { stage.render(anim.frame(s), { zoom, shake: 0, flash: 0, tape, time: s.tick / 60 }); return s.tick; },
  state: () => s,
  gl: () => stage,
};
(window as unknown as { lab: typeof lab }).lab = lab;
