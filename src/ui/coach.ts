// Walt shows you round, once: one thing at a time, pointing at it. He says what the controls do, never what to look for in a man.
import type { App } from '../app/app.ts';
import T from '../../data/text.json' with { type: 'json' };
import { h } from './dom.ts';
import { modal } from './windows.ts';

const X = T.coach; const SLOT = 'seconds-out-tips';
/** In the order they're given. `screen` is where, `at` is what he points at. */
const TIPS: { id: keyof typeof X.tips; screen: string; at: string; up?: true; when?: (app: App) => boolean }[] = [
  { id: 'build', screen: 'builder', at: '.steps' },
  { id: 'hello', screen: 'gym', at: '.card[data-man]' },
  { id: 'phone', screen: 'gym', at: '#phone', when: (app) => !!app.career?.offers.length && !app.career.men.some((m) => m.bout) },
  { id: 'offer', screen: 'gym', at: '.modal .offer .acts4' },
  { id: 'work', screen: 'gym', at: '.card .pager' },
  { id: 'evenings', screen: 'gym', at: '.card .eve' },
  { id: 'money', screen: 'gym', at: '#books' },
  { id: 'end', screen: 'gym', at: '#end' },
  { id: 'tape', screen: 'tape', at: '#mark', up: true },
  { id: 'pads', screen: 'pads', at: '#hold', up: true },
  { id: 'night', screen: 'night', at: '.stack.foot' },
  { id: 'calls', screen: 'fight', at: '.ready', up: true },
  { id: 'corner', screen: 'corner', at: '.panel .foot', up: true },
  { id: 'result', screen: 'result', at: '#runtape' },
  { id: 'goals', screen: 'gym', at: '.walt', when: (app) => (app.career?.week ?? 0) > 1 },
];

interface Seen { off: boolean; seen: string[] }
export class Coach {
  private state: Seen = { off: false, seen: [] };
  private wait = 0; private tip: (typeof TIPS)[number] | null = null; private target: Element | null = null;
  private box: HTMLElement | null = null; private ring: HTMLElement | null = null;
  private app: App;
  constructor(app: App) {
    this.app = app;
    try { const s = JSON.parse(localStorage.getItem(SLOT) ?? 'null') as Seen | null; if (s?.seen) this.state = s; } catch { /* no memory: he'll say it again */ }
    // Doing the thing he's pointing at is as good as saying "got it".
    addEventListener('click', (e) => { if (this.tip && this.target?.contains(e.target as Node)) this.done(); }, true);
  }
  private keep(): void { try { localStorage.setItem(SLOT, JSON.stringify(this.state)); } catch { /* fine */ } }
  get enabled(): boolean { return !this.state.off; }
  get told(): boolean { return this.state.off || this.state.seen.length > 0; }
  again(): void { this.state = { off: false, seen: [] }; this.keep(); }
  hush(): void { this.state.off = true; this.keep(); this.hide(); }
  private done(): void { if (this.tip) this.state.seen.push(this.tip.id); this.keep(); this.hide(); }
  hide(): void { this.box?.remove(); this.ring?.remove(); this.box = this.ring = null; this.tip = null; this.target = null; this.wait = 250; }

  private find(): [(typeof TIPS)[number], Element] | null {
    const page = this.app.root.dataset.screen; const over = this.app.panel.querySelector('.modal');
    for (const t of TIPS) {
      if (t.screen !== page || this.state.seen.includes(t.id) || (t.when && !t.when(this.app))) continue;
      const e = this.app.root.querySelector(t.at);
      // A window in front of it means it isn't his turn yet.
      if (e && (!over || over.contains(e)) && e.getBoundingClientRect().height > 0) return [t, e];
    }
    return null;
  }

  tick(dt: number): void {
    if (this.state.off) return;
    if ((this.wait -= dt) > 0) return;
    this.wait = 200;
    const hit = this.find();
    if (!hit) { if (this.tip) this.hide(); return; }
    const [t, e] = hit;
    if (this.tip !== t) { this.hide(); this.wait = 200; this.tip = t; this.make(X.tips[t.id]); }
    this.target = e; this.place(e, !!t.up);
  }

  private make(text: string): void {
    this.ring = h('div', { class: 'point', 'aria-hidden': 'true' });
    this.box = h('div', { class: 'win coach', role: 'status' }, h('p', {}, h('b', {}, `${T.gym.assistant} `), text),
      h('div', { class: 'row' }, h('button', { class: 'plain small', id: 'hush', onclick: () => this.hush() }, X.off), h('button', { class: 'go', id: 'gotit', onclick: () => this.done() }, X.ok)));
    document.body.append(this.ring, this.box);
  }

  /** Beside the thing, never on top of it. */
  private place(e: Element, up: boolean): void {
    const box = this.box!; const ring = this.ring!; const r = e.getBoundingClientRect(); const gap = 8;
    Object.assign(ring.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const w = box.offsetWidth; const hh = box.offsetHeight; const mid = Math.max(gap, Math.min(innerWidth - w - gap, r.left + r.width / 2 - w / 2));
    const under = r.bottom + gap + hh <= innerHeight; const over = r.top - gap - hh >= 0;
    const [left, top] = under && !(up && over) ? [mid, r.bottom + gap] : over ? [mid, r.top - gap - hh]
      : r.left - gap - w >= 0 ? [r.left - gap - w, Math.max(gap, r.bottom - hh)] : [Math.min(innerWidth - w - gap, r.right + gap), Math.max(gap, r.bottom - hh)];
    Object.assign(box.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` });
  }
}

/** How things work, for when you've forgotten. */
export function helpWindow(app: App): void {
  const H = X.help;
  modal(app, H.head, [h('div', { class: 'help' }, H.parts.map(([title, ...lines]) => h('div', { class: 'info' }, h('p', { class: 'lab' }, title), lines.map((l) => h('p', {}, l)))))]);
}
