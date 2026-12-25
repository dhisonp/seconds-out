import type { App } from '../app/app.ts';
import { Live } from '../app/live.ts';
import { preset, tapeSetup } from '../sim/build.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, sign } from '../view/badge.ts';
import { h } from './dom.ts';
import { builderScreen } from './builder.ts';
import { tapeScreen } from './tape.ts';

export function titleScreen(app: App): void {
  app.session = app.fresh(preset());
  const setup = { ...tapeSetup(40119, 0), opp: tapeSetup(1, 1).opp };
  app.session.opp = 1;
  const live = new Live(setup, app.dress(false), null, true);
  app.session.opp = 0;
  const snd = h('button', { class: 'quiet', onclick: () => { snd.textContent = `${T.titleScreen.sound} ${app.sound.toggle() ? T.titleScreen.on : T.titleScreen.off}`; } }, `${T.titleScreen.sound} ${app.sound.on ? T.titleScreen.on : T.titleScreen.off}`);
  app.screen('title', [h('h1', { class: 'sign' }, chip(sign(T.title), '', T.title))],
    h('div', { class: 'win' }, h('p', { class: 'lead' }, T.titleScreen.line), h('p', {}, T.titleScreen.sub)),
    h('div', { class: 'stack' },
      h('button', { class: 'go', id: 'start', onclick: () => builderScreen(app) }, T.titleScreen.start),
      h('button', { class: 'plain', id: 'quick', onclick: () => { app.session = app.fresh({ ...preset(), chinSeed: app.newSeed() }); tapeScreen(app); } }, T.titleScreen.quick)),
    snd);
  app.scene = { update: (dt) => live.update(dt), frame: () => live.frame(), shot: () => ({ ...live.shot(), tape: false }) };
}
