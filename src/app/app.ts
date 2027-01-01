// Connects the engine, the view and the screens.
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { act, type Action } from '../career/act.ts';
import { reelSetup, sparSetup } from '../career/night.ts';
import { findReels, type Reel } from '../career/reels.ts';
import type { Boxer, Career, Note, Rival } from '../career/types.ts';
import { PARTNER, type Look } from '../sim/build.ts';
import type { Behavior, CallSpec, Ev, Fight, FightSetup, Input, Pattern, Trigger, WeightId } from '../sim/types.ts';
import { fill, h } from '../ui/dom.ts';
import { buildFor } from '../view/builds.ts';
import type { Frame } from '../view/animator.ts';
import type { Build } from '../view/rig.ts';
import { Sound } from '../view/sound.ts';
import { layout } from '../view/layout.ts';
import { Stage, type Shot } from '../view/stage.ts';
import { Clip } from './clip.ts';
import { titleScreen } from '../ui/title.ts';
import { Coach } from '../ui/coach.ts';
import type { Demo } from './demo.ts';

/** What the opponent (and your man) showed, tick by tick, for the aftermath. */
export interface Shown { t: number; f: number; trigger: Trigger; behavior: Behavior; fake: boolean; went: boolean; landed: boolean; called: boolean; clock: number }
export interface FightLog { setup: FightSetup; inputs: Input[]; end: Fight; shown: Shown[]; triggers: Partial<Record<Trigger, number>> }

/** The fight at hand: who, with what, and what you had written down about him. */
export interface Session {
  me: { name: string; look: Look; weight: WeightId; nick?: string; home?: string; cheer?: string }; foe: { id: string; name: string; nick: string; look: Look; habits: Pattern[]; weight: WeightId };
  marks: Note[]; flaws: Pattern[]; setup: FightSetup; log: FightLog | null;
  /** The last bell has gone. Settles up and shows what follows. */
  over: (log: FightLog) => void;
}

/** Whatever is on in the ring area right now. */
export interface Scene { update(dt: number): void; frame(): Frame | null; shot(): Shot }

const SLOT = 'seconds-out';

export class App {
  readonly root: HTMLElement;
  readonly ring = h('div', { class: 'ring' });
  readonly over = h('div', { class: 'over' });
  readonly panel = h('div', { class: 'panel' });
  readonly stage: Stage;
  readonly sound = new Sound();
  coach!: Coach;
  /** The game playing itself, if it is. */
  demo: Demo | null = null;
  /** Set while what's on screen isn't yours to keep: the demo's gym. */
  unsaved = false;
  /** Fixed for the demo, so it goes the same way. */
  seed: number | null = null;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene: Scene | null = null;
  onBlur: () => void = () => {};
  onFrame: (dt: number) => void = () => {};
  onKey: (key: string, down: boolean, e: KeyboardEvent) => void = () => {};
  session!: Session;
  career: Career | null = null;
  /** Set by tests and the video tool: seconds-by-hand instead of the browser's clock. */
  manual = false;
  /** How fast you like to watch a fight. */
  pace = 1;
  time = 0;
  builds!: [Build, Build];

  constructor(root: HTMLElement) {
    this.root = root;
    const canvas = h('canvas', { 'aria-hidden': 'true' });
    this.ring.append(canvas, this.over);
    root.append(this.ring, this.panel);
    try {
      if(localStorage.getItem('seconds-out-calm')==='on') this.calm=true;
    } catch { /* storage is optional */ }
    root.classList.toggle('calm',this.calm);
    this.stage = new Stage(canvas);
    this.coach = new Coach(this);
    addEventListener('resize', () => this.fit());
    addEventListener('blur', () => this.onBlur());
    document.addEventListener('visibilitychange', () => { if(document.hidden) this.onBlur(); });
    const unlock = (): void => this.sound.unlock();
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    addEventListener('keydown', (e) => { if (!e.repeat) this.onKey(e.key, true, e); });
    addEventListener('keyup', (e) => this.onKey(e.key, false, e));
    this.sound.clock = () => this.time;
  }

  motion(): void {
    this.calm=!this.calm;
    this.root.classList.toggle('calm',this.calm);
    try { localStorage.setItem('seconds-out-calm',this.calm?'on':'off'); } catch { /* session only */ }
  }

  /** Do something in the career, and put it in the book straight away. */
  do(a: Action): unknown { const v = act(this.career!, a); this.save(); return v; }
  private sessionSave?: string | null;
  save(): void {
    if (this.unsaved) return;
    const data = JSON.stringify(this.career);
    try { localStorage.setItem(SLOT, data); this.sessionSave = undefined; }
    catch { this.sessionSave = data; }
  }
  saved(): Career | null { try { const c = JSON.parse((this.sessionSave === undefined ? localStorage.getItem(SLOT) : this.sessionSave) ?? 'null') as Career | null; return c && c.v === 2 && c.end !== 'broke' ? c : null; } catch { return null; } }
  forget(): void { if (this.unsaved) return; try { localStorage.removeItem(SLOT); this.sessionSave = undefined; } catch { this.sessionSave = null; } }

  newSeed(): number {
    if (this.seed !== null) return this.seed;
    const u = new URLSearchParams(location.search).get('seed');
    return u ? Number(u) : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  }
  draws = 0;
  /** A number below n. Repeatable when the page was opened with ?seed=. */
  roll(n: number): number { return (Math.imul(this.newSeed() + ++this.draws * 40503, 0x9e3779b1) >>> 8) % n; }

  private paint(scene:Scene):void {
    const shot=scene.shot();
    if(this.calm) { shot.calm=true; shot.shake=0; }
    if (this.root.dataset.screen==='fight' && !shot.tape) {
      const bout=this.career?.men.find(m=>m.bout?.rival===this.session.foe.id)?.bout;
      shot.level=bout?.title ? 5 : bout?.cup ? 2 : 1;
    }
    this.stage.render(scene.frame(),shot);
  }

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
    this.time += dt / 1000; this.typing?.(dt);
    this.scene?.update(dt);
    this.onFrame(dt);
    if (this.demo) this.demo.tick(dt); else this.coach.tick(dt);
    if (this.later && this.time >= this.later[0]) { this.later[1](); this.later = null; }
    if (this.scene && draw) this.paint(this.scene);
  }

  /** Fit the screen to the window. Runs on every resize, so a window can change shape in the middle of a round. */
  fit(): void {
    const page = this.root.dataset.screen ?? ''; const f = layout(innerWidth, innerHeight, devicePixelRatio, page === 'builder' && this.root.dataset.step === '2' ? 'builder2' : page);
    this.root.dataset.mode = f.mode; this.root.dataset.side = f.mode === 'side' ? '1' : ''; this.root.dataset.roomy = f.roomy ? '1' : ''; document.documentElement.style.setProperty('--u', `${f.u}px`);
    this.root.style.gridTemplate = f.mode === 'full' ? '100% / 100%' : f.mode === 'side' ? `100% / ${f.ring[0] * f.u}px minmax(0, 1fr)` : `${f.ring[1] * f.u}px minmax(0, 1fr) / 100%`;
    // In the gym the two management strips reserve part of the playfield.
    // Read the remaining space once per resize to keep circles round.
    if (page==='gym' && f.mode==='full') {
      const room=this.ring.getBoundingClientRect();
      this.stage.resize(room.width,room.height,1);
    } else this.stage.resize(f.ring[0], f.ring[1], f.u);
    if (this.scene) this.paint(this.scene);
  }

  private typing: ((dt: number) => void) | null = null;
  private later: [number, () => void] | null = null;
  /** Once, in a while, by the game's own clock. */
  after(ms: number, f: () => void): void { this.later = [this.time + ms / 1000, f]; }
  /** Print a line letter by letter. The rest is there but unseen, so nothing moves and a screen reader gets it whole. */
  type(e: HTMLElement, text: string): void {
    if (this.calm) { e.textContent = text; return; }
    const on = h('span', {}); const off = h('span', { class: 'unsaid' }, text); fill(e, on, off); let n = 0;
    this.typing = (dt) => { n += dt * look.fx.letters / 1000; const k = Math.min(text.length, Math.floor(n)); on.textContent = text.slice(0, k); off.textContent = text.slice(k); if (k === text.length) this.typing = null; };
  }

  /** Swap screens. `name` drives layout in the stylesheet. */
  screen(name: string, over: Node[], ...panel: (Node | null)[]): void {
    this.coach?.hide();
    this.root.dataset.screen = name; this.sound.mix(name);
    this.onBlur = () => {}; this.onFrame = () => {}; this.onKey = () => {}; this.typing = null;
    this.stage.hideMe = false; this.stage.hideOpp = false;
    fill(this.over, ...over); fill(this.panel, ...panel);
    this.panel.scrollTop = 0;
    this.fit();
    const first = this.panel.querySelector<HTMLElement>('h1,h2');
    if (first) { first.tabIndex = -1; first.focus({ preventScroll: true }); }
  }

  /** Who's in the picture: the man on the right, then the man on the left. */
  dress(right: { look: Look; weight: WeightId }, left: { look: Look; weight: WeightId }): [Build, Build] {
    this.builds = [buildFor(right.look, right.weight), buildFor(left.look, left.weight)];
    this.stage.setFighters([right.look, left.look], this.builds);
    return this.builds;
  }

  private film = new Map<string, Reel[]>();
  private cut(key: string, make: () => Reel[]): Reel[] { let v = this.film.get(key); if (!v) { v = make(); this.film.set(key, v); } return v; }
  /** Reel n of a rival. The same three every time you ask. */
  reel(r: Rival, n: number): Clip {
    const seed = this.career!.seed ^ (r.level * 7717 + r.name.length * 131 + WEIGHT[r.weight]); const l = this.cut(`${this.career!.seed}${r.id}`, () => findReels((q) => reelSetup(r, q), r.habits, r.noise, seed >>> 0, 3, 30, look.tape.reels));
    return new Clip(reelSetup(r, l[n].seed), [], l[n].from, l[n].len, this.builds);
  }
  /** A round of sparring with one of your own. A different one each evening. */
  round(m: Boxer, n: number): Clip {
    const [x] = this.cut(`${this.career!.seed}${m.id}/${n}`, () => findReels((q) => sparSetup(m, q), m.flaws, [], (m.spar + n * 9973) >>> 0, 1, 20, look.tape.spars));
    return new Clip(sparSetup(m, x.seed), [], x.from, x.len, this.builds);
  }

  /** Did the player write this one down? 2 = exactly, 1 = the move but not the trigger. */
  markScore(t: Trigger, b: Behavior): number {
    let v = 0;
    for (const m of this.session.marks) if (m.behavior === b) v = Math.max(v, m.trigger === t ? 2 : 1);
    return v;
  }
  isReal(m: { trigger: Trigger; behavior: Behavior }): boolean { return this.session.foe.habits.some((h) => h.trigger === m.trigger && h.behavior === m.behavior); }
}
export const PARTNERED = { look: PARTNER.look, weight: 'middle' as WeightId };
const WEIGHT: Record<WeightId, number> = { light: 1, middle: 2, heavy: 3 };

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
