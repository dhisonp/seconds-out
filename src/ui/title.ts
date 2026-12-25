import type { App } from '../app/app.ts';
import { Live } from '../app/live.ts';
import { newCareer } from '../career/week.ts';
import { OPPONENTS, preset, tapeSetup } from '../sim/build.ts';
import look from '../../data/look.json' with { type: 'json' };
import T from '../../data/text.json' with { type: 'json' };
import { chip, sign } from '../view/badge.ts';
import { fmt, h } from './dom.ts';
import { builderScreen } from './builder.ts';
import { gymScreen } from './gym.ts';
import { Demo } from '../app/demo.ts';

export function titleScreen(app: App): void {
  app.unsaved = false;
  const X = T.titleScreen; const setup = { ...tapeSetup(40119, 0), opp: tapeSetup(1, 1).opp }; const live = new Live(setup, app.dress(preset(), { look: OPPONENTS[1].look, weight: 'middle' }), null, true); const old = app.saved();
  const snd = h('button', { class: 'quiet', onclick: () => { snd.textContent = `${X.sound} ${app.sound.toggle() ? X.on : X.off}`; } }, `${X.sound} ${app.sound.on ? X.on : X.off}`);
  app.screen('title', [h('div', { class: 'sign up', 'aria-hidden': 'true' }, chip(sign(T.title)))], h('h1', { class: 'sign' }, chip(sign(T.title), '', T.title)),
    h('div', { class: 'desk' }, h('div', { class: 'win' }, h('p', { class: 'lead' }, X.line), h('p', {}, old ? fmt(X.carryNote, { gym: old.gym, n: old.week }) : X.sub)),
      h('div', { class: 'stack' }, old ? h('button', { class: 'go', id: 'carryon', onclick: () => { app.career = old; gymScreen(app); } }, X.carry) : null,
        h('button', { class: old ? 'plain' : 'go', id: 'start', onclick: () => builderScreen(app) }, X.start),
        h('button', { class: 'plain', id: 'quick', onclick: () => { app.career = newCareer(app.newSeed(), T.gyms[app.roll(T.gyms.length)], preset(), false); app.save(); gymScreen(app); } }, X.quick),
        h('button', { class: 'plain', id: 'demo', onclick: () => { new Demo(app); } }, X.demo)),
      h('div', { class: 'row' }, snd, app.coach.told ? h('button', { class: 'quiet', id: 'tips', onclick: (e: Event) => { app.coach.again(); (e.target as HTMLElement).remove(); } }, T.coach.again) : null)));
  app.scene = { update: (dt) => live.update(dt), frame: () => live.frame(), shot: () => ({ ...live.shot(), tape: false, shift: app.root.dataset.mode === 'full' ? look.title.shift : 0 }) };
}
