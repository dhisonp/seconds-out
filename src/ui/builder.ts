import type { App } from '../app/app.ts';
import { Shadow } from '../app/scenes.ts';
import { BUILDER, HABITS } from '../sim/config.ts';
import type { Look, MyFighter } from '../sim/build.ts';
import type { Stat, WeightId } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { web } from '../view/px.ts';
import { fill, h } from './dom.ts';
import { newCareer } from '../career/week.ts';
import { gymScreen } from './gym.ts';
import { titleScreen } from './title.ts';

const B = T.builder;
const NAMES = BUILDER.names_first.flatMap((a) => BUILDER.names_last.slice(0, 3).map((b) => `${a} ${b}`));
const ramps = look.ramps as Record<string, string[]>;

export function builderScreen(app: App): void {
  const stats = BUILDER.stats as Stat[];
  const looks = BUILDER.looks as Look[];
  const flawPick = [0, 1, 2, 3, 4, 5, 6, 7];
  let step = 0; let gymAt = app.roll(T.gyms.length); let nameAt = 0; let lookAt = 0; let flaw = -1;
  const pts = Object.fromEntries(stats.map((s) => [s, 2])) as Record<Stat, number>;
  let weight: WeightId = 'middle';
  const budget = (): number => BUILDER.points + (flaw >= 0 ? BUILDER.flawPoints : 0);
  const left = (): number => budget() - stats.reduce((a, s) => a + pts[s], 0);
  const me = (): MyFighter => ({ name: NAMES[nameAt], weight, points: { ...pts }, flaw: flaw >= 0 ? { trigger: HABITS.table[flaw].trigger, behavior: HABITS.table[flaw].behavior } : null, look: looks[lookAt], chinSeed: app.newSeed() });
  const rnd = (n: number): number => app.roll(n);
  const body = h('div', { class: 'body' });
  const foot = h('div', { class: 'row foot' });
  const head = h('div', { class: 'headrow' });

  const dress = (): void => { const m = me(); app.scene = new Shadow(app.dress(m, m)); app.stage.hideOpp = true; };

  const pager = (label: string, value: string, by: (d: number) => void): HTMLElement => h('div', { class: 'pager' },
    h('span', { class: 'lab' }, label), h('button', { class: 'nudge', 'aria-label': `${label} -`, onclick: () => by(-1) }, '‹'), h('b', {}, value), h('button', { class: 'nudge', 'aria-label': `${label} +`, onclick: () => by(1) }, '›'));

  const draw = (): void => {
    app.root.dataset.step = String(step); app.fit();
    fill(head, h('h2', {}, [B.who, B.make, B.flaw][step]), h('button', { class: 'plain small', id: 'surprise', onclick: surprise }, B.surprise));
    if (step === 0) {
      fill(body,
        pager(B.gym, T.gyms[gymAt], (d) => { gymAt = (gymAt + d + T.gyms.length) % T.gyms.length; draw(); }),
        pager(B.name, NAMES[nameAt], (d) => { nameAt = (nameAt + d + NAMES.length) % NAMES.length; draw(); }),
        h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': B.look }, looks.map((l, i) => h('button', { class: 'swatch', role: 'radio', 'aria-checked': String(i === lookAt), 'aria-label': `${B.look} ${i + 1}`, onclick: () => { lookAt = i; dress(); draw(); } },
          chip(face(l)), h('i', { style: `background:${web(ramps[l.trunks][2])};border-color:${web(ramps[l.trim][2])}` })))),
        h('div', { class: 'seg', role: 'radiogroup', 'aria-label': B.weight }, (['light', 'middle', 'heavy'] as WeightId[]).map((w) => h('button', { role: 'radio', 'aria-checked': String(w === weight), onclick: () => { weight = w; dress(); draw(); } }, B.short[w]))),
        h('p', { class: 'win' }, B.weights[weight]));
    } else if (step === 1) {
      fill(body, h('p', { class: 'spend', 'aria-live': 'polite' }, h('b', {}, String(left())), ` ${B.left}`),
        stats.map((s) => h('div', { class: 'stat' }, h('span', { class: 'lab' }, B.stats[s], h('small', {}, B.statNote[s])),
          h('button', { class: 'nudge', 'aria-label': `${B.stats[s]} -`, disabled: pts[s] === 0, onclick: () => { pts[s]--; draw(); } }, '−'),
          h('span', { class: 'pips', 'aria-label': String(pts[s]) }, Array.from({ length: BUILDER.maxPer }, (_, i) => h('i', { class: i < pts[s] ? 'on' : '' }))),
          h('button', { class: 'nudge', 'aria-label': `${B.stats[s]} +`, disabled: left() <= 0 || pts[s] >= BUILDER.maxPer, onclick: () => { pts[s]++; draw(); } }, '+'))));
    } else {
      fill(body, h('p', { class: 'win' }, B.flawNote),
        h('div', { class: 'list', role: 'radiogroup' }, h('button', { class: 'line', role: 'radio', 'aria-checked': String(flaw < 0), onclick: () => { flaw = -1; trim(); draw(); } }, B.flawNone),
          flawPick.map((i) => { const x = HABITS.table[i]; return h('button', { class: 'line', role: 'radio', 'aria-checked': String(flaw === i), onclick: () => { flaw = i; draw(); } }, `${HABITS.triggers[x.trigger].mark} ${HABITS.behaviors[x.behavior].mark}`); })));
    }
    fill(foot, h('button', { class: 'plain', onclick: () => { if (step === 0) titleScreen(app); else { step--; draw(); } } }, B.back),
      step < 2 ? h('button', { class: 'go', id: 'next', onclick: () => { step++; draw(); } }, B.next)
        : left() > 0 ? h('button', { class: 'go', id: 'next', onclick: () => { step = 1; draw(); } }, `${left()} ${B.left}`)
          : h('button', { class: 'go', id: 'sign', onclick: sign }, B.done));
  };
  // Dropping a flaw takes its points back, from whatever he has most of.
  const trim = (): void => { while (left() < 0) { const k = stats.reduce((a, s) => (pts[s] > pts[a] ? s : a), stats[0]); pts[k]--; } };
  const surprise = (): void => {
    nameAt = rnd(NAMES.length); lookAt = rnd(looks.length); weight = (['light', 'middle', 'heavy'] as WeightId[])[rnd(3)]; flaw = rnd(3) ? rnd(8) : -1;
    for (const s of stats) pts[s] = 0;
    while (left() > 0) { const s = stats[rnd(6)]; if (pts[s] < 4) pts[s]++; }
    step = 2; dress(); draw();
  };
  const sign = (): void => { app.career = newCareer(app.newSeed(), T.gyms[gymAt], me(), true); app.save(); gymScreen(app); };
  app.screen('builder', [], head, body, foot);
  dress(); draw();
}
