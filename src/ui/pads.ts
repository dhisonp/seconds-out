// An evening on the pads: teach him an answer, teach him a combination, or put something right.
import type { App } from '../app/app.ts';
import { Shadow, type Beat } from '../app/scenes.ts';
import { C } from '../career/data.ts';
import { file, man, type Lesson } from '../career/week.ts';
import { CAMP, HABITS } from '../sim/config.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { fill, fmt, h } from './dom.ts';
import { gymScreen } from './gym.ts';
import { sentence } from './sheet.ts';

const X = T.pads;
interface Row { id: string; name: string; note: string; lesson: Lesson; level: number; done: boolean; beats: Beat[] }
export const spread = (steps: { slip?: number; p?: number; body?: boolean }[]): Beat[] => { const o: Beat[] = []; let t = 40; for (let i = 0; i < 3; i++) { for (const s of steps) { o.push({ at: t, p: s.p ?? 0, slip: s.slip ?? 0, body: !!s.body }); t += s.slip ? 16 : 20; } t += 90; } return o; };

export function padsScreen(app: App, id: string): void {
  const c = app.career!; const m = man(c, id); const r = m.bout ? c.rivals[m.bout.rival] : null; app.dress(m, m);
  const rows = (): Row[] => [
    ...(r ? file(c, r.id).notes.map((n, i): Row => { const b = HABITS.behaviors[n.behavior]; const l = m.knows[n.behavior] ?? 0; return { id: `n${i}`, name: b.call, note: `${sentence(n.trigger, n.behavior)} (${T.file.levels[l]})`, lesson: { k: 'answer', behavior: n.behavior }, level: l, done: l >= C.drill.levels, beats: spread(b.answer.map((a) => (a.k === 'slip' ? { slip: a.dir ?? -1 } : { p: a.p, body: a.body }))) }; }) : []),
    ...m.notes.map((n, i): Row => ({ id: `f${i}`, name: X.faults, note: sentence(n.trigger, n.behavior), lesson: { k: 'clean', note: { ...n, seen: [] } }, level: 0, done: false, beats: spread([{ p: 1 }, { p: 2 }]) })),
    ...CAMP.combos.map((k): Row => ({ id: k.id, name: k.text, note: k.name, lesson: { k: 'combo', id: k.id }, level: 0, done: m.combos.includes(k.id), beats: spread(k.punches) })),
  ];
  let pick = ''; const list = h('div', { class: 'list' }); const said = h('p', { class: 'win said', 'aria-live': 'polite' }); const left = h('small', {}); const scene = new Shadow([app.builds[0], app.builds[1]]);
  const go = h('button', { class: 'go', id: 'work', onclick: () => {
    const x = rows().find((q) => q.id === pick); if (!x || !app.do({ k: 'pads', man: id, lesson: x.lesson })) return;
    app.sound.play('glove'); app.type(said, x.lesson.k === 'answer' ? X.done[Math.min(2, x.level)] : x.lesson.k === 'combo' ? X.combo : X.clean); draw();
  } });
  const draw = (): void => {
    const all = rows(); left.textContent = c.evenings ? `${T.gym.evenings}: ${c.evenings}` : T.tape.noEvening;
    const cur = all.find((q) => q.id === pick); if (cur?.done) pick = '';
    fill(list, r && file(c, r.id).notes.length ? null : h('p', { class: 'note' }, X.none), all.map((x) => h('button', { class: `opt${x.lesson.k === 'answer' ? '' : ' one'}`, 'data-id': x.id, 'aria-pressed': String(pick === x.id), disabled: x.done || c.evenings <= 0, onclick: () => { pick = x.id; scene.routine(x.beats); draw(); } }, h('b', {}, x.name), h('span', {}, x.done ? (x.lesson.k === 'combo' ? X.known : x.note) : x.note))));
    go.toggleAttribute('disabled', !pick || c.evenings <= 0); go.textContent = X.go;
  };
  app.screen('pads', [], h('div', { class: 'headrow' }, h('div', { class: 'who' }, chip(face(m.look)), h('h2', {}, m.name, h('small', {}, r ? fmt(X.for, { b: r.name }) : X.head))), left), list, said, h('div', { class: 'row foot' }, h('button', { class: 'plain', id: 'togym', onclick: () => gymScreen(app) }, X.back), go));
  app.scene = scene; app.stage.hideOpp = true; draw();
}
