// An evening in front of the television.
import type { App } from '../app/app.ts';
import { PARTNERED } from '../app/app.ts';
import { C } from '../career/data.ts';
import { file, reelCost } from '../career/week.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { fmt, h } from './dom.ts';
import { gymScreen } from './gym.ts';
import { padsScreen } from './pads.ts';
import { viewer } from './viewer.ts';

const X = T.tape;

/** Sit down with a rival's reels. `n` is the one to start on. */
export function tapeScreen(app: App, id: string, n = 0): void {
  const c = app.career!; const r = c.rivals[id]; const f = file(c, id); app.dress({ ...PARTNERED, weight: r.weight }, r);
  const his = c.men.find((m) => m.bout?.rival === id);
  const next = (): void => { const got = app.do({ k: 'reel', rival: id }) as number; if (got >= 0) tapeScreen(app, id, got); };
  viewer(app, {
    page: 'tape', vhs: true, count: f.reels.length, start: Math.min(n, f.reels.length - 1), load: (i) => app.reel(r, i), cam: (i) => `${X.cam}  ${X.clip.toUpperCase()} ${i + 1}`,
    head: h('div', { class: 'who' }, chip(face(r.look)), h('h2', {}, r.name, h('small', {}, r.nick))),
    tabs: (at, go) => f.reels.map((_, i) => h('button', { class: 'tab', role: 'tab', 'aria-selected': String(i === at), onclick: () => go(i), 'aria-label': `${X.clip} ${i + 1}` }, String(i + 1))),
    under: () => {
      const left = f.reels.length < C.reels; const cost = reelCost(c, id); const can = c.evenings > 0 && c.money >= cost;
      return [f.notes.length || f.reels.length > 1 || Object.keys(c.files).length > 1 ? h('p', { class: 'win' }, r.tag) : h('p', { class: 'win' }, X.hint),
        left ? h('button', { class: 'opt', id: 'nextreel', disabled: !can, onclick: next }, h('b', {}, fmt(X.next, { n: f.reels.length + 1 })), h('span', {}, c.evenings > 0 ? (cost ? fmt(X.nextCost, { n: cost }) : X.nextNote) : X.noEvening)) : null];
    },
    book: { list: f.notes, at: (i) => i, write: (t, b, at) => { app.do({ k: 'write', of: 'rival', id, trigger: t, behavior: b, at }); }, cross: (i) => { app.do({ k: 'cross', of: 'rival', id, n: i }); } },
    foot: [his && his.out === 0 ? h('button', { class: 'plain', id: 'topads', onclick: () => padsScreen(app, his.id) }, T.gym.pads) : null, h('button', { class: 'go', id: 'togym', onclick: () => gymScreen(app) }, X.gym)].filter((x) => x !== null),
  });
}
