// Watching a man box: tape of a rival, a round of sparring, a kid off the street. Same buttons for all of them.
import type { App } from '../app/app.ts';
import type { Clip } from '../app/clip.ts';
import type { Note } from '../career/types.ts';
import type { Behavior, Trigger } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { fill, h } from './dom.ts';
import { habitSheet, sentence } from './sheet.ts';

const X = T.tape; const SPEEDS = [1, 0.5, 0.25];
const stamp = (f: number): string => `00:${String(Math.floor(f / 60)).padStart(2, '0')}.${String(Math.floor((f % 60) / 6))}`;

export interface View {
  page: string; vhs: boolean; count: number; start: number;
  load: (n: number) => Clip; cam: (n: number) => string; head: Node; tabs?: (n: number, go: (i: number) => void) => Node[]; under?: (n: number) => (Node | null)[];
  /** The notebook. `at` is which footage you're looking at. */
  book?: { list: Note[]; at: (n: number) => number; write: (t: Trigger, b: Behavior, at: number) => void; cross: (i: number) => void };
  foot: Node[]; keys?: (k: string) => void;
}

export function viewer(app: App, v: View): { go: (n: number) => void } {
  const cache: Clip[] = []; let n = v.start;
  const clip = (): Clip => (cache[n] ??= v.load(n));
  const time = h('span', { class: 'stamp' }); const label = h('span', { class: 'stamp' });
  const scrub = h('input', { type: 'range', min: '0', step: '1', class: 'scrub', 'aria-label': X.scrub, oninput: () => { clip().playing = false; clip().seek(Number(scrub.value)); sync(); } });
  const play = h('button', { class: 'tbtn wide', id: 'play', onclick: () => toggle() });
  const speed = h('button', { class: 'tbtn', id: 'speed', onclick: () => { const c = clip(); c.speed = SPEEDS[(SPEEDS.indexOf(c.speed) + 1) % 3]; sync(); } });
  let cueIndex=-1;
  const cue=h('button',{class:'cue plain small',id:'cue',onclick:()=>{
    const c=clip();
    if(!c.cues.length) return;
    cueIndex=(cueIndex+1)%c.cues.length;
    c.seek(c.cues[cueIndex]-28);
    c.speed=.25; c.playing=true;
    cue.textContent='Replay clue '+(cueIndex+1)+' / '+c.cues.length;
    sync();
  }},'Find a clue');
  const tabs = h('div', { class: 'tabs', role: 'tablist' }); const book = h('div', { class: 'book' }); const under = h('div', { class: 'under' });
  const toggle = (): void => { const c = clip(); if (!c.playing && c.at >= c.length - 1) c.seek(0); c.playing = !c.playing; sync(); };
  const nudge = (d: number): void => { const c = clip(); c.playing = false; c.nudge(d); sync(); };
  const sync = (): void => {
    const c = clip(); scrub.max = String(c.length - 1); if (document.activeElement !== scrub || c.playing) scrub.value = String(Math.round(c.at));
    play.textContent = c.playing ? '❚❚' : '▶'; play.setAttribute('aria-label', c.playing ? X.pause : X.play);
    speed.textContent = c.speed === 1 ? '1×' : c.speed === 0.5 ? '½×' : '¼×'; time.textContent = stamp(c.at); label.textContent = v.cam(n);
  };
  const go = (i: number): void => { const sp = cache[n]?.speed ?? 1; if (cache[n]) cache[n].playing = false; n = i; if (!cache[n]) cache[n] = v.load(n); const c = clip(); c.speed = sp; c.seek(0); c.playing = true; draw(); sync(); };
  const open = (): void => { clip().playing = false; sync(); habitSheet(app.panel, (t, b) => { v.book!.write(t, b, v.book!.at(n)); draw(); }, () => {}); };
  const row = (m: Note, i: number): HTMLElement => {
    const at = v.book!.at(n);
    return h('div', { class: 'mark' }, h('p', { class: 'pen' }, sentence(m.trigger, m.behavior)),
      h('button', { class: 'cross', 'aria-label': `${X.remove}: ${sentence(m.trigger, m.behavior)}`, onclick: () => { v.book!.cross(i); draw(); } }, '✕'),
      h('p', { class: 'aside' }, X.sure[Math.min(3, Math.max(1, m.seen.length)) - 1]),
      m.seen.includes(at) ? null : h('button', { class: 'ink', onclick: () => { v.book!.write(m.trigger, m.behavior, at); draw(); } }, X.again));
  };
  const draw = (): void => {
    cue.hidden=v.page!=='tape'||!clip().cues.length;
    cueIndex=-1; cue.textContent='Find a clue';
    fill(tabs, v.tabs?.(n, go) ?? []); fill(under, v.under?.(n) ?? []);
    if (v.book) fill(book, v.book.list.map(row), v.book.list.length < 2 ? h('button', { class: 'markit', id: 'mark', onclick: open }, `+ ${X.mark}`) : null);
  };
  app.screen(v.page, [h('div', { class: 'hud vhs' }, label, time),cue], h('div', { class: 'headrow' }, v.head, tabs),
    h('div', { class: 'transport' }, scrub, h('div', { class: 'tr' }, h('button', { class: 'tbtn', id: 'back', 'aria-label': X.stepBack, onclick: () => nudge(-1) }, '◂❘'), play, h('button', { class: 'tbtn', id: 'on', 'aria-label': X.stepOn, onclick: () => nudge(1) }, '❘▸'), speed)),
    under, v.book ? book : null, h('div', { class: 'row foot' }, v.foot));
  app.scene = { update: (dt) => clip().update(dt), frame: () => clip().frame(), shot: () => (v.vhs ? { tape: true, time: app.time } : { gym: true, time: app.time }) };
  app.onFrame = () => sync();
  app.onKey = (k, down, e) => {
    if (!down || app.panel.querySelector('.sheet')) return;
    if (k === ' ') { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); toggle(); }
    if (k === 'ArrowLeft' || k === ',') nudge(-1); if (k === 'ArrowRight' || k === '.') nudge(1);
    if (k >= '1' && k <= '9' && Number(k) <= v.count) go(Number(k) - 1);
    if (k === 's') speed.click(); if (k === 'm') book.querySelector<HTMLElement>('#mark')?.click();
    v.keys?.(k);
  };
  draw(); sync();
  return { go };
}
