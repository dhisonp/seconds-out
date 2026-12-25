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
type Step = { slip?: number; p?: number; body?: boolean };
interface Row { id: string; name: string; note: string; lesson: Lesson; level: number; done: boolean; beats: Beat[]; steps: Step[] }
export const spread = (steps: Step[], gap = 20, rest = 90): Beat[] => { const o: Beat[] = []; let t = 40; for (let i = 0; i < 3; i++) { for (const s of steps) { o.push({ at: t, p: s.p ?? 0, slip: s.slip ?? 0, body: !!s.body }); t += s.slip ? gap - 4 : gap; } t += rest; } return o; };
/** The buttons on your mitts. */
const KEYS = ['slipL', 'slipR', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6'] as const; type Key = (typeof KEYS)[number];
const keyOf = (b: { p?: number; slip?: number }): Key => (b.p ? (`p${b.p}` as Key) : (b.slip ?? 0) < 0 ? 'slipL' : 'slipR');
const HOLD = { gap: 44, rest: 70, early: 10, late: 40 };

export function padsScreen(app: App, id: string): void {
  const c = app.career!; const m = man(c, id); const r = m.bout ? c.rivals[m.bout.rival] : null; app.dress(m, m);
  const shown = (steps: Step[]): { steps: Step[]; beats: Beat[] } => ({ steps, beats: spread(steps) });
  const rows = (): Row[] => [
    ...(r ? file(c, r.id).notes.map((n, i): Row => { const b = HABITS.behaviors[n.behavior]; const l = m.knows[n.behavior] ?? 0; return { id: `n${i}`, name: b.call, note: `${sentence(n.trigger, n.behavior)} (${T.file.levels[l]})`, lesson: { k: 'answer', behavior: n.behavior }, level: l, done: l >= C.drill.levels, ...shown(b.answer.map((a) => (a.k === 'slip' ? { slip: a.dir ?? -1 } : { p: a.p, body: a.body }))) }; }) : []),
    ...m.notes.map((n, i): Row => ({ id: `f${i}`, name: X.faults, note: sentence(n.trigger, n.behavior), lesson: { k: 'clean', note: { ...n, seen: [] } }, level: 0, done: false, ...shown([{ p: 1 }, { p: 2 }]) })),
    ...CAMP.combos.map((k): Row => ({ id: k.id, name: k.text, note: k.name, lesson: { k: 'combo', id: k.id }, level: 0, done: m.combos.includes(k.id), ...shown(k.punches) })),
  ];
  let pick = ''; const list = h('div', { class: 'list' }); const said = h('p', { class: 'win said', 'aria-live': 'polite' }); const left = h('small', {}); const scene = new Shadow([app.builds[0], app.builds[1]]);
  const lesson = (x: Row): string => (x.lesson.k === 'answer' ? X.done[Math.min(2, x.level)] : x.lesson.k === 'combo' ? X.combo : X.clean);
  const walt = h('button', { class: 'plain', id: 'work', onclick: () => {
    const x = rows().find((q) => q.id === pick); if (!x || !app.do({ k: 'pads', man: id, lesson: x.lesson })) return;
    app.sound.play('glove'); app.type(said, lesson(x)); draw();
  } }, X.walt);
  const go = h('button', { class: 'go', id: 'hold', onclick: () => { const x = rows().find((q) => q.id === pick); if (x) hold(x); } }, X.hold);
  // Hold them yourself: he throws, you meet it. The evening is his either way; a clean one does him more good.
  const hold = (x: Row): void => {
    const beats = spread(x.steps, HOLD.gap, HOLD.rest); const per = x.steps.length; const marks = beats.map(() => 0); let wrong = 0; let live = false; let next = 0;
    const name = (b: { p?: number; slip?: number; body?: boolean }): string => `${X.keys[keyOf(b)]}${b.body ? ` ${X.low}` : ''}`;
    const chips = h('p', { class: 'combo' }, x.steps.map((s) => h('span', { 'data-k': keyOf(s) }, name(s))));
    const tally = h('p', { class: 'reps', 'aria-live': 'polite' });
    const pad = h('div', { class: 'mitts' }, KEYS.map((k) => h('button', { class: 'plain', 'data-key': k, disabled: true, onpointerdown: (e: Event) => { e.preventDefault(); press(k); }, onclick: (e: MouseEvent) => { if (!e.detail) press(k); } }, X.keys[k])));
    const flash = (k: Key, how: 'good' | 'bad'): void => { const e = pad.querySelector<HTMLElement>(`[data-key="${k}"]`)!; e.dataset.hit = ''; void e.offsetWidth; e.dataset.hit = how; };
    const light = (i: number): void => { chips.dataset.n = String(i); [...chips.children].forEach((e, j) => (e as HTMLElement).toggleAttribute('data-on', i >= 0 && j === i % per)); };
    const press = (k: Key): void => {
      if (!live) return; const t = scene.at; const open = beats.map((b, i) => ({ b, i })).filter(({ b, i }) => !marks[i] && t >= b.at - HOLD.early && t <= b.at + HOLD.late);
      const hit = open.find(({ b }) => keyOf(b) === k);
      if (hit) { marks[hit.i] = 1; app.sound.play('glove'); flash(k, 'good'); } else { wrong++; if (open.length) marks[open[0].i] = -1; flash(k, 'bad'); }
      tally.textContent = fmt(X.clean_n, { n: marks.filter((v) => v > 0).length, of: beats.length });
    };
    const finish = (): void => {
      live = false; app.onFrame = () => {}; app.onKey = () => {}; scene.routine(x.beats); light(-1);
      const score = Math.max(0, Math.round((100 * (marks.filter((v) => v > 0).length - wrong)) / beats.length));
      if (!app.do({ k: 'pads', man: id, lesson: x.lesson, score })) return draw();
      if (score >= C.pads.good) app.sound.play('bell');
      fill(tally, h('b', { class: 'score' }, fmt(X.score, { n: score }))); app.type(said, `${score >= C.pads.good ? X.great : score >= C.pads.ok ? X.ok : X.poor} ${lesson(x)}`);
      for (const e of pad.querySelectorAll('button')) e.toggleAttribute('disabled', true);
      ready.textContent = X.done2; ready.id = 'holddone'; ready.removeAttribute('disabled'); ready.onclick = () => { padsScreen(app, id); };
    };
    const ready = h('button', { class: 'go', id: 'ready', onclick: () => {
      live = true; ready.toggleAttribute('disabled', true); for (const e of pad.querySelectorAll('button')) e.removeAttribute('disabled');
      scene.routine(beats); tally.textContent = fmt(X.clean_n, { n: 0, of: beats.length }); app.sound.play('glove');
      app.onFrame = () => {
        while (next < beats.length && scene.at >= beats[next].at - HOLD.early) { light(next); next++; }
        if (scene.at >= beats[beats.length - 1].at + HOLD.late + 8) finish();
      };
      app.onKey = (k, down) => { if (!down) return; const i = '123456'.indexOf(k); if (i >= 0) press(KEYS[i + 2]); else if (k === 'ArrowLeft' || k === 'q' || k === 'Q') press('slipL'); else if (k === 'ArrowRight' || k === 'e' || k === 'E') press('slipR'); };
    } }, X.ready);
    scene.routine([{ at: 1 << 20, p: 0, slip: 0, body: false }]); said.textContent = '';
    app.screen('pads', [], h('div', { class: 'headrow' }, h('div', { class: 'who' }, chip(face(m.look)), h('h2', {}, m.name, h('small', {}, X.hold)))), h('p', { class: 'win' }, X.how), chips, tally, pad, said, h('div', { class: 'row foot' }, ready));
    app.scene = scene; app.stage.hideOpp = true;
  };
  const draw = (): void => {
    const all = rows(); left.textContent = c.evenings ? `${T.gym.evenings}: ${c.evenings}` : T.tape.noEvening;
    const cur = all.find((q) => q.id === pick); if (cur?.done) pick = '';
    fill(list, r && file(c, r.id).notes.length ? null : h('p', { class: 'note' }, X.none), all.map((x) => h('button', { class: `opt${x.lesson.k === 'answer' ? '' : ' one'}`, 'data-id': x.id, 'aria-pressed': String(pick === x.id), disabled: x.done || c.evenings <= 0, onclick: () => { pick = x.id; scene.routine(x.beats); draw(); } }, h('b', {}, x.name), h('span', {}, x.done ? (x.lesson.k === 'combo' ? X.known : x.note) : x.note))));
    go.toggleAttribute('disabled', !pick || c.evenings <= 0); walt.toggleAttribute('disabled', !pick || c.evenings <= 0);
  };
  app.screen('pads', [], h('div', { class: 'headrow' }, h('div', { class: 'who' }, chip(face(m.look)), h('h2', {}, m.name, h('small', {}, r ? fmt(X.for, { b: r.name }) : X.head))), left), list, said, walt, h('div', { class: 'row foot' }, h('button', { class: 'plain', id: 'togym', onclick: () => gymScreen(app) }, X.back), go));
  app.scene = scene; app.stage.hideOpp = true; draw();
}
