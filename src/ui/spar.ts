// An evening at ringside in your own gym, and an afternoon at the door.
import type { App } from '../app/app.ts';
import { PARTNERED } from '../app/app.ts';
import { C } from '../career/data.ts';
import { man } from '../career/week.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { fmt, h } from './dom.ts';
import { gymScreen } from './gym.ts';
import { viewer } from './viewer.ts';

/** Watch your own man. He's the one on the left, chest towards you. */
export function sparScreen(app: App, id: string): void {
  const X = T.spar; const c = app.career!; const m = man(c, id); app.dress(PARTNERED, m); const at = m.watched;
  viewer(app, {
    page: 'spar', vhs: false, count: 1, start: 0, load: () => app.round(m, at), cam: () => fmt(X.cam, { n: c.gym.toUpperCase() }),
    head: h('div', { class: 'who' }, chip(face(m.look)), h('h2', {}, m.name, h('small', {}, X.head))),
    under: () => [m.notes.length ? null : h('p', { class: 'win' }, T.tape.hintGym)],
    book: { list: m.notes, at: () => at, write: (t, b, q) => { app.do({ k: 'write', of: 'man', id, trigger: t, behavior: b, at: q }); }, cross: (i) => { app.do({ k: 'cross', of: 'man', id, n: i }); } },
    foot: [h('button', { class: 'plain', id: 'again', disabled: c.evenings <= 0, onclick: () => { if (app.do({ k: 'spar', man: id })) sparScreen(app, id); } }, X.again), h('button', { class: 'go', id: 'togym', onclick: () => gymScreen(app) }, X.gym)],
  });
}

export function kidsScreen(app: App): void {
  const X = T.kids; const c = app.career!; const kids = c.kids; let at = 0; const full = c.men.length >= C.start.stable;
  const take = h('button', { class: 'go', id: 'takekid', disabled: full, onclick: () => { app.do({ k: 'kid', n: at }); gymScreen(app); } }, full ? X.full : X.take);
  const view = viewer(app, {
    page: 'kids', vhs: false, count: kids.length, start: 0, load: (i) => { app.dress(PARTNERED, kids[i]); return app.round(kids[i], 0); }, cam: () => fmt(T.spar.cam, { n: c.gym.toUpperCase() }),
    head: h('h2', {}, X.head, h('small', {}, kids.length > 1 ? X.hint : X.one)),
    under: (i) => { at = i; app.dress(PARTNERED, kids[i]); return kids.map((k, j) => h('button', { class: 'opt kid', 'data-kid': j, 'aria-pressed': String(j === i), onclick: () => view.go(j) }, chip(face(k.look)), h('span', {}, h('b', {}, k.name), ` ${fmt(X.age, { n: k.age, w: T.weights[k.weight] })}. ${k.rec.w + k.rec.l ? fmt(X.rec, { w: k.rec.w, l: k.rec.l }) : X.green}. ${k.from}`))); },
    foot: [h('button', { class: 'plain', id: 'nokid', onclick: () => { app.do({ k: 'kid', n: -1 }); gymScreen(app); } }, X.none), take],
  });
}
