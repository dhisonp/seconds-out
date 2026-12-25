import type { App, Mark } from '../app/app.ts';
import type { Clip } from '../app/clip.ts';
import { OPPONENTS } from '../sim/build.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { fill, h } from './dom.ts';
import { habitSheet, sentence } from './sheet.ts';
import { campScreen } from './camp.ts';

const X = T.tape;
const SPEEDS = [1, 0.5, 0.25];
const stamp = (f: number): string => `00:${String(Math.floor(f / 60)).padStart(2, '0')}.${String(Math.floor((f % 60) / 6))}`;

export function tapeScreen(app: App): void {
  const S = app.session; const o = OPPONENTS[S.opp];
  app.dress(true);
  const cache: (Clip | null)[] = [null, null, null];
  let n = 0;
  const clip = (): Clip => (cache[n] ??= app.tapeClip(n));
  const time = h('span', { class: 'stamp' });
  const label = h('span', { class: 'stamp' });
  const scrub = h('input', { type: 'range', min: '0', step: '1', class: 'scrub', 'aria-label': X.scrub, oninput: () => { clip().playing = false; clip().seek(Number(scrub.value)); sync(); } });
  const play = h('button', { class: 'tbtn wide', id: 'play', onclick: () => toggle() });
  const speed = h('button', { class: 'tbtn', id: 'speed', onclick: () => { const c = clip(); c.speed = SPEEDS[(SPEEDS.indexOf(c.speed) + 1) % 3]; sync(); } });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const book = h('div', { class: 'book' });
  const toggle = (): void => { const c = clip(); if (!c.playing && c.at >= c.length - 1) c.seek(0); c.playing = !c.playing; sync(); };
  const nudge = (d: number): void => { const c = clip(); c.playing = false; c.nudge(d); sync(); };

  const sync = (): void => {
    const c = clip();
    scrub.max = String(c.length - 1); if (document.activeElement !== scrub || c.playing) scrub.value = String(Math.round(c.at));
    play.textContent = c.playing ? '❚❚' : '▶'; play.setAttribute('aria-label', c.playing ? X.pause : X.play);
    speed.textContent = c.speed === 1 ? '1×' : c.speed === 0.5 ? '½×' : '¼×';
    time.textContent = stamp(c.at); label.textContent = `${X.cam}  ${X.clip.toUpperCase()} ${n + 1}`;
  };
  const go = (i: number): void => { const sp = clip().speed; clip().playing = false; n = i; clip().speed = sp; clip().seek(0); clip().playing = true; drawTabs(); drawBook(); sync(); };
  const drawTabs = (): void => fill(tabs, [0, 1, 2].map((i) => h('button', { class: 'tab', role: 'tab', 'aria-selected': String(i === n), onclick: () => go(i), 'aria-label': `${X.clip} ${i + 1}` }, String(i + 1))));

  const open = (): void => {
    clip().playing = false; sync();
    habitSheet(app.panel, (t, b) => {
      const old = S.marks.find((m) => m.trigger === t && m.behavior === b);
      if (old) { if (!old.clips.includes(n)) old.clips.push(n); } else if (S.marks.length < 2) S.marks.push({ trigger: t, behavior: b, clips: [n] });
      drawBook();
    }, () => {});
  };
  const row = (m: Mark): HTMLElement => h('div', { class: 'mark' },
    h('p', { class: 'pen' }, sentence(m.trigger, m.behavior)),
    h('button', { class: 'cross', 'aria-label': `${X.remove}: ${sentence(m.trigger, m.behavior)}`, onclick: () => { S.marks.splice(S.marks.indexOf(m), 1); drawBook(); } }, '✕'),
    h('p', { class: 'aside' }, X.sure[Math.min(3, Math.max(1, m.clips.length)) - 1]),
    m.clips.includes(n) ? null : h('button', { class: 'ink', onclick: () => { m.clips.push(n); drawBook(); } }, X.again));
  const drawBook = (): void => {
    fill(book, S.marks.map(row), S.marks.length < 2 ? h('button', { class: 'markit', id: 'mark', onclick: open }, `+ ${X.mark}`) : null);
    hint.hidden = S.marks.length > 1;
  };
  const hint = h('p', { class: 'note' }, S.marks.length || S.attempt || S.opp ? o.tag : X.hint);

  app.screen('tape', [h('div', { class: 'hud vhs' }, label, time)],
    h('div', { class: 'headrow' }, h('div', { class: 'who' }, chip(face(o.look)), h('h2', {}, o.name, h('small', {}, o.nick))), tabs),
    hint,
    h('div', { class: 'transport' }, scrub,
      h('div', { class: 'tr' }, h('button', { class: 'tbtn', id: 'back', 'aria-label': X.stepBack, onclick: () => nudge(-1) }, '◂❘'), play, h('button', { class: 'tbtn', id: 'on', 'aria-label': X.stepOn, onclick: () => nudge(1) }, '❘▸'), speed)),
    book,
    h('div', { class: 'row foot' }, h('button', { class: 'go', id: 'camp', onclick: () => campScreen(app) }, X.camp)));
  app.scene = {
    update: (dt) => clip().update(dt), frame: () => clip().frame(),
    shot: () => ({ tape: true, time: app.time }),
  };
  app.onFrame = () => sync();
  app.onKey = (k, down, e) => {
    if (!down || app.panel.querySelector('.sheet')) return;
    if (k === ' ') { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); toggle(); }
    if (k === 'ArrowLeft' || k === ',') nudge(-1);
    if (k === 'ArrowRight' || k === '.') nudge(1);
    if (k === '1' || k === '2' || k === '3') go(Number(k) - 1);
    if (k === 's') speed.click();
    if (k === 'm') book.querySelector<HTMLElement>('#mark')?.click();
  };
  drawTabs(); drawBook(); sync();
}
