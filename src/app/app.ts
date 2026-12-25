// Connects the engine, the view and the screens.
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import clips from '../../data/clips.json' with { type: 'json' };
import { fightSetup, isRealHabit, OPPONENTS, PARTNER, preset, tapeSetup, type Camp, type MyFighter } from '../sim/build.ts';
import type { Behavior, CallSpec, Ev, Fight, FightSetup, Input, Trigger } from '../sim/types.ts';
import { fill, h } from '../ui/dom.ts';
import { buildFor } from '../view/builds.ts';
import type { Frame } from '../view/animator.ts';
import type { Build } from '../view/rig.ts';
import { Sound } from '../view/sound.ts';
import { layout } from '../view/layout.ts';
import { Stage, type Shot } from '../view/stage.ts';
import { Clip } from './clip.ts';
import { titleScreen } from '../ui/title.ts';

export interface Mark { trigger: Trigger; behavior: Behavior; clips: number[] }
/** What the opponent (and your man) showed, tick by tick, for the aftermath. */
export interface Shown { t: number; f: number; trigger: Trigger; behavior: Behavior; fake: boolean; went: boolean; landed: boolean; called: boolean; clock: number }
export interface FightLog { setup: FightSetup; inputs: Input[]; end: Fight; shown: Shown[]; triggers: Partial<Record<Trigger, number>> }

export interface Session {
  me: MyFighter; opp: number; marks: Mark[]; camp: Camp; picks: string[]; attempt: number; seed: number; log: FightLog | null; wins: number;
}

/** Whatever is on in the ring area right now. */
export interface Scene { update(dt: number): void; frame(): Frame; shot(): Shot }

export const emptyCamp = (): Camp => ({ calls: [], conditioning: false, defense: false, flaw: false });

export class App {
  readonly root: HTMLElement;
  readonly ring = h('div', { class: 'ring' });
  readonly over = h('div', { class: 'over' });
  readonly panel = h('div', { class: 'panel' });
  readonly stage: Stage;
  readonly sound = new Sound();
  readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene: Scene | null = null;
  onFrame: (dt: number) => void = () => {};
  onKey: (key: string, down: boolean, e: KeyboardEvent) => void = () => {};
  session: Session;
  /** Set by tests and the video tool: seconds-by-hand instead of the browser's clock. */
  manual = false;
  time = 0;
  builds!: [Build, Build];

  constructor(root: HTMLElement) {
    this.root = root;
    const canvas = h('canvas', { 'aria-hidden': 'true' });
    this.ring.append(canvas, this.over);
    root.append(this.ring, this.panel);
    this.stage = new Stage(canvas);
    this.session = this.fresh(preset());
    addEventListener('resize', () => this.fit());
    const unlock = (): void => this.sound.unlock();
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    addEventListener('keydown', (e) => { if (!e.repeat) this.onKey(e.key, true, e); });
    addEventListener('keyup', (e) => this.onKey(e.key, false, e));
    this.sound.clock = () => this.time;
  }

  fresh(me: MyFighter): Session {
    return { me, opp: 0, marks: [], camp: emptyCamp(), picks: [], attempt: 0, seed: this.newSeed(), log: null, wins: 0 };
  }
  newSeed(): number {
    const u = new URLSearchParams(location.search).get('seed');
    return u ? Number(u) : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  }
  private draws = 0;
  /** A number below n. Repeatable when the page was opened with ?seed=. */
  roll(n: number): number { return (Math.imul(this.newSeed() + ++this.draws * 40503, 0x9e3779b1) >>> 8) % n; }

  start(): void {
    this.fit();
    titleScreen(this);
    let last = performance.now();
    const loop = (now: number): void => {
      const dt = Math.max(0, Math.min(100, now - last)); last = now;   // the first frame can be stamped before we started
      if (!this.manual) this.advance(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  advance(dt: number, draw = true): void {
    this.time += dt / 1000; this.stage.since += dt / 1000; this.typing?.(dt);
    this.scene?.update(dt);
    this.onFrame(dt);
    if (this.scene && draw) this.stage.render(this.scene.frame(), this.scene.shot());
  }

  /** Fit the screen to the window. Runs on every resize, so a window can change shape in the middle of a round. */
  fit(): void {
    const page = this.root.dataset.screen ?? ''; const f = layout(innerWidth, innerHeight, devicePixelRatio, page === 'builder' && this.root.dataset.step === '2' ? 'builder2' : page);
    this.root.dataset.side = f.side ? '1' : ''; this.root.dataset.roomy = f.roomy ? '1' : ''; document.documentElement.style.setProperty('--u', `${f.u}px`);
    this.root.style.gridTemplate = f.side ? `100% / ${f.ring[0] * f.u}px minmax(0, 1fr)` : `${f.ring[1] * f.u}px minmax(0, 1fr) / 100%`;
    this.stage.resize(f.ring[0], f.ring[1], f.u);
    if (this.scene && this.stage.fighters) this.stage.render(this.scene.frame(), this.scene.shot());
  }

  private typing: ((dt: number) => void) | null = null;
  /** Print a line letter by letter. The rest is there but unseen, so nothing moves and a screen reader gets it whole. */
  type(e: HTMLElement, text: string): void {
    if (this.calm) { e.textContent = text; return; }
    const on = h('span', {}); const off = h('span', { class: 'unsaid' }, text); fill(e, on, off); let n = 0;
    this.typing = (dt) => { n += dt * look.fx.letters / 1000; const k = Math.min(text.length, Math.floor(n)); on.textContent = text.slice(0, k); off.textContent = text.slice(k); if (k === text.length) this.typing = null; };
  }

  /** Swap screens. `name` drives layout in the stylesheet. */
  screen(name: string, over: Node[], ...panel: (Node | null)[]): void {
    this.root.dataset.screen = name;
    this.onFrame = () => {}; this.onKey = () => {}; this.typing = null; if (!this.calm) this.stage.since = 0;
    this.stage.hideMe = false; this.stage.hideOpp = false;
    fill(this.over, ...over); fill(this.panel, ...panel);
    this.panel.scrollTop = 0;
    this.fit();
    const first = this.panel.querySelector<HTMLElement>('h1,h2');
    if (first) { first.tabIndex = -1; first.focus({ preventScroll: true }); }
  }

  dress(tape = false): [Build, Build] {
    const S = this.session; const o = OPPONENTS[S.opp];
    const looks = [tape ? PARTNER.look : S.me.look, o.look] as const;
    this.builds = [buildFor(looks[0], tape ? 'middle' : S.me.weight), buildFor(looks[1], tape ? 'middle' : S.me.weight)];
    this.stage.setFighters([looks[0], looks[1]], this.builds);
    return this.builds;
  }

  tapeClip(n: number): Clip {
    const S = this.session; const c = (clips as Record<string, { seed: number; from: number; len: number }[]>)[OPPONENTS[S.opp].id][n];
    return new Clip(tapeSetup(c.seed, S.opp), [], c.from, c.len, this.builds);
  }

  buildFight(): FightSetup {
    const S = this.session;
    S.attempt++;
    return fightSetup((S.seed + S.attempt * 7919) >>> 0, S.me, S.opp, S.camp);
  }

  /** Did the player write this one down? 2 = exactly, 1 = the move but not the trigger. */
  markScore(t: Trigger, b: Behavior): number {
    let v = 0;
    for (const m of this.session.marks) if (m.behavior === b) v = Math.max(v, m.trigger === t ? 2 : 1);
    return v;
  }
  isReal(m: { trigger: Trigger; behavior: Behavior }): boolean { return isRealHabit(this.session.opp, m.trigger, m.behavior); }
}

export class Recorder {
  readonly shown: Shown[] = [];
  readonly triggers: Partial<Record<Trigger, number>> = {};
  private open: Shown | null = null;
  take(ev: Ev[], s: Fight, calls: CallSpec[]): void {
    void calls;
    for (const e of ev) {
      if (e.k === 'trigger') {
        if (e.f === 1) this.triggers[e.trigger] = (this.triggers[e.trigger] ?? 0) + 1;
        if (e.behavior) this.shown.push({ t: s.tick, f: e.f, trigger: e.trigger, behavior: e.behavior, fake: e.fake, went: false, landed: false, called: false, clock: s.clock });
      }
      if (e.k === 'answer') {
        const x = [...this.shown].reverse().find((q) => q.f !== e.f && q.behavior === e.behavior);
        if (x) { x.went = true; this.open = x; }
      }
      if (e.k === 'payoff' && this.open) { this.open.landed = true; this.open.called = true; }
      if (e.k === 'land' && e.ans && e.clean && this.open && e.f !== this.open.f) this.open.landed = true;
    }
  }
}
export const TEXT = T;
