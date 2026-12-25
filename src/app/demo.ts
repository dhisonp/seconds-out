// The game playing itself, through the same buttons you would press. Nothing it does is saved.
import type { App } from './app.ts';
import type { Live } from './live.ts';
import { Player } from './player.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip } from '../view/badge.ts';
import { hex, sprite } from '../view/px.ts';
import { h } from '../ui/dom.ts';
import { titleScreen } from '../ui/title.ts';

const X = T.demo;
/** The gym it always shows, so it goes the same way each time. */
export const DEMO_SEED = 7;
const ARROW = ['1.........', '11........', '121.......', '1221......', '12221.....', '122221....', '1222221...', '12222221..', '122221111.', '1221221...', '121.1221..', '11..1221..', '.....11...'];
/** Milliseconds to wait, or something to wait for. */
type Wait = number | (() => boolean);
type Step = Generator<Wait, void, void>;

export class Demo {
  private app: App;
  private script: Step; private wait: Wait = 400; private waited = 0;
  private from: [number, number]; private to: [number, number]; private moved = 1; private moveFor = 1;
  private had: boolean; private pace: number;
  private shield = h('div', { class: 'shield' });
  private cursor = chip(sprite(ARROW, { 1: hex('#101030'), 2: hex('#ffffff') }), 'hand');
  private line = h('p', {});
  private box: HTMLElement;
  private target: Element | null = null; private shown = '';
  /** A corner that's out of the way on this kind of screen, and never over the thing being pressed. */
  private place(): void {
    const mode = this.app.root.dataset.mode ?? 'full'; const spots = ({ side: ['bl', 'tl'], deck: ['tl', 'tr'], full: ['br', 'bl', 'tr'], stack: ['tl', 'bl'] } as Record<string, string[]>)[mode];
    const t = this.target?.isConnected ? this.target.getBoundingClientRect() : null;
    for (const at of spots) { this.box.dataset.at = at; const b = this.box.getBoundingClientRect(); if (!t || b.right < t.left || b.left > t.right || b.bottom < t.top || b.top > t.bottom) return; }
  }
  private keys = (e: KeyboardEvent): void => {
    if (e.type === 'keydown' && e.key === 'Escape') { this.stop(); return; }
    if (e.key === 'Tab' || this.box.contains(e.target as Node)) return;
    e.stopPropagation(); e.preventDefault();
  };

  constructor(app: App) {
    this.app = app; this.had = !!app.saved(); this.pace = app.pace;
    this.from = this.to = [innerWidth * 0.6, innerHeight * 0.6];
    this.box = h('div', { class: 'win demo', role: 'status' }, h('p', { class: 'lab' }, X.head), this.line,
      h('div', { class: 'row' }, h('button', { class: 'plain small', id: 'takeover', onclick: () => this.takeOver() }, X.take), h('button', { class: 'plain small', id: 'stopdemo', onclick: () => this.stop() }, X.stop)));
    addEventListener('keydown', this.keys, true); addEventListener('keyup', this.keys, true);
    document.body.append(this.shield, this.box, this.cursor);
    app.demo = this; app.unsaved = true; app.seed = DEMO_SEED; app.draws = 0; app.coach.hide(); app.pace = 1;
    this.script = this.run();
    this.put();
  }

  tick(dt: number): void {
    const where = `${this.app.root.dataset.screen} ${this.app.root.dataset.mode}`;
    if (where !== this.shown) { this.shown = where; this.target = null; this.place(); }
    if (this.moved < 1) { this.moved = Math.min(1, this.moved + dt / this.moveFor); this.put(); }
    this.waited += dt;
    if (typeof this.wait === 'number' ? this.waited < this.wait : !this.wait() && this.waited < 120000) return;
    this.waited = 0;
    const n = this.script.next();
    this.wait = n.done ? () => false : n.value;
  }

  private put(): void {
    const k = this.moved * this.moved * (3 - 2 * this.moved);
    this.cursor.style.transform = `translate(${Math.round(this.from[0] + (this.to[0] - this.from[0]) * k)}px, ${Math.round(this.from[1] + (this.to[1] - this.from[1]) * k)}px)`;
  }

  private leave(): void {
    removeEventListener('keydown', this.keys, true); removeEventListener('keyup', this.keys, true);
    this.shield.remove(); this.box.remove(); this.cursor.remove();
    this.app.demo = null; this.app.seed = null; this.app.pace = this.pace;
  }
  /** Back to the title, as if it never happened. */
  stop(): void { this.leave(); this.app.career = null; titleScreen(this.app); }
  /** Carry on from here by hand. It's only kept if there was nothing of yours to write over. */
  takeOver(): void {
    this.leave();
    const building = this.app.root.dataset.screen === 'builder';
    this.app.unsaved = this.had && !building;
    if (this.app.career && !this.app.unsaved) this.app.save();
    const note = h('div', { class: 'win demo toast', role: 'status', onclick: () => note.remove() }, h('p', {}, this.app.unsaved ? X.unsaved : X.yours));
    document.body.append(note); this.app.after(5000, () => note.remove());
  }

  // ---------------------------------------------------------------- what it can do
  private find(sel: string): HTMLElement | null {
    for (const e of this.app.root.querySelectorAll<HTMLElement>(sel)) if (e.getClientRects().length && !(e as HTMLButtonElement).disabled) return e;
    return null;
  }
  private at(): string { return this.app.root.dataset.screen ?? ''; }
  private *say(text: string, hold = 0): Step { this.line.textContent = text; this.place(); yield hold || Math.max(1600, text.length * 42); }
  private *point(e: HTMLElement, ms: number): Step {
    e.scrollIntoView({ block: 'nearest' });
    const r = e.getBoundingClientRect(); const now = this.cursor.getBoundingClientRect();
    this.from = [now.left, now.top]; this.to = [r.left + r.width / 2, r.top + r.height / 2]; this.moved = 0; this.moveFor = ms;
    this.target = e; this.place();
    yield ms + 120;
  }
  /** Move to it and press it. Gives up on the whole demo if it never turns up. */
  private *click(sel: string, ms = 500): Step {
    yield () => !!this.find(sel) || this.waited > 6000;
    let e = this.find(sel); if (!e) { yield* this.say(X.lost); this.stop(); return; }
    yield* this.point(e, ms);
    e = this.find(sel); if (!e) return;
    this.cursor.classList.remove('tap'); void this.cursor.offsetWidth; this.cursor.classList.add('tap');
    e.click(); yield 250;
  }
  private *maybe(sel: string): Step { if (this.find(sel)) yield* this.click(sel); }

  /** Whatever opened by itself: the week's news, someone at the door. */
  private *answer(): Step {
    for (let i = 0; i < 6; i++) {
      yield 500;
      if (this.find('.modal [data-door]')) { yield 1400; yield* this.click('.modal [data-door="a"]'); }
      else if (this.find('.modal .shut')) { yield 1500; yield* this.click('.modal .shut'); }
      else if (this.at() === 'kids') { yield 2500; yield* this.click('#nokid'); }
      else return;
    }
  }
  private *endWeek(): Step { yield* this.click('#end'); yield 300; yield* this.maybe('#endyes'); yield* this.answer(); }

  /** Press the mitts as his punches come. */
  private *mitts(): Step {
    let seen = '';
    for (;;) {
      yield () => !!this.find('#holddone') || (this.app.root.querySelector<HTMLElement>('.combo')?.dataset.n ?? '') !== seen;
      if (this.find('#holddone')) return;
      const c = this.app.root.querySelector<HTMLElement>('.combo'); if (!c) return; seen = c.dataset.n ?? '';
      const k = c.querySelector<HTMLElement>('[data-on]')?.dataset.k; const b = k ? this.find(`.mitts [data-key="${k}"]`) : null;
      if (b) { yield* this.point(b, 150); b.click(); }
    }
  }

  /** Watch for `ms`, calling what a person would see coming. Stops early if the round does. */
  private *call(live: Live, who: Player, ms: number): Step {
    let left = ms; let tick = -1; let id: string | null = null; let was = this.app.time;
    for (;;) {
      yield () => { left -= (this.app.time - was) * 1000; was = this.app.time; if (live.s.tick !== tick) { tick = live.s.tick; id = who.look(live.s) ?? id; } return !!id || left <= 0 || live.s.phase !== 'fight'; };
      if (live.s.phase !== 'fight' || left <= 0) return;
      const b = id ? this.find(`[data-call="${id}"]`) : null; id = null;
      if (b) { yield* this.point(b, 140); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }
    }
  }

  private *run(): Step {
    const app = this.app; const S = X.say;
    yield* this.say(S.hello);
    yield* this.click('#start', 800);
    yield* this.say(S.build);
    yield* this.click('#surprise'); yield 1200; yield* this.click('#surprise'); yield 1200;
    yield* this.click('[data-tab="face"]'); yield* this.say(S.face, 1400);
    yield* this.click('[data-field="hair"] [data-v="flat"]'); yield 900; yield* this.click('[data-field="beard"] [data-v="goatee"]'); yield 900;
    yield* this.click('[data-tab="kit"]'); yield* this.click('[data-field="trunks"] [data-v="red"]'); yield* this.click('[data-field="vest"] [data-v="red"]'); yield 900;
    yield* this.click('[data-tab="style"]'); yield* this.say(S.style, 900); yield* this.click('[data-field="combo"] [data-v="c12b3"]'); yield 2600;
    yield* this.click('[data-tab="train"]'); yield* this.say(S.train);
    yield* this.click('#next'); yield 2400; yield* this.click('#sign');
    yield* this.answer();

    yield* this.say(S.gym);
    yield* this.click('#phone'); yield* this.say(S.phone, 1600);
    yield* this.click('.modal [data-act="accept"]'); yield 900; yield* this.maybe('.modal .shut');
    yield* this.click('[data-do="reel"]'); yield* this.say(S.tape, 5200);
    // It writes down what's really there, to show you what being right looks like.
    const c = app.career!; const him = c.rivals[c.men[0].bout!.rival]; const habit = him.habits[0];
    yield* this.click('#mark'); yield* this.click(`[data-t="${habit.trigger}"]`); yield* this.click(`[data-b="${habit.behavior}"]`); yield 900; yield* this.click('#write');
    yield* this.say(S.wrote);
    yield* this.click('#togym');
    yield* this.click('[data-do="pads"]'); yield* this.say(S.pads, 1500);
    yield* this.click('[data-id="n0"]'); yield 1400; yield* this.click('#hold'); yield 900; yield* this.click('#ready');
    yield* this.mitts(); yield 2200; yield* this.click('#holddone'); yield* this.click('#togym');

    yield* this.say(S.week);
    for (let i = 0; i < 5 && this.at() !== 'night'; i++) yield* this.endWeek();
    if (this.at() !== 'night') { yield* this.say(X.lost); return; }

    yield* this.say(S.night);
    yield* this.click('#corner'); yield 800; yield* this.click('#bell');
    this.line.textContent = S.call;
    const live = (app as unknown as { live: Live }).live; const who = new Player('good', DEMO_SEED);
    const was = live.onEvents; live.onEvents = (ev, s) => { who.saw(ev); was(ev, s); };
    yield* this.call(live, who, 9000);
    for (const id of ['body', 'guard']) { if (live.s.phase === 'fight') yield* this.click(`[data-call="${id}"]`, 250); yield* this.call(live, who, 6000); }
    if (live.s.phase === 'fight') { this.line.textContent = S.fast; yield* this.click('[data-speed="2"]'); yield* this.call(live, who, 12000); }
    if (live.s.phase === 'fight') yield* this.click('[data-skip="bell"]');
    yield 900;
    if (this.at() === 'corner') {
      yield* this.say(S.corner);
      yield* this.click('[data-act="breathe"]'); yield 600; yield* this.click('[data-act="treat"]'); yield 600; yield* this.click('[data-tone="calm"]'); yield 2200;
      yield* this.click('#out'); yield* this.call(live, who, 6000);
      if (this.at() !== 'result') { this.line.textContent = S.walt; yield 1800; yield* this.maybe('[data-skip="end"]'); yield* this.maybe('[data-skip="end"]'); }
    }
    yield () => this.at() === 'result';
    yield* this.say(S.result, 4200);
    yield* this.click('#togym'); yield* this.answer();
    yield* this.say(S.done);
  }
}
