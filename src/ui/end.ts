// The belt, or the padlock.
import { cheerPose } from './builder.ts';
import type { App } from '../app/app.ts';
import { GymScene } from '../app/gym.ts';
import { Posed } from '../app/scenes.ts';
import { place } from '../career/week.ts';
import look from '../../data/look.json' with { type: 'json' };
import T from '../../data/text.json' with { type: 'json' };
import { fmt, h } from './dom.ts';
import { gymScreen } from './gym.ts';
import { titleScreen } from './title.ts';

export function endScreen(app: App): void {
  const X = T.end; const c = app.career!; const belt = c.end === 'champ'; const fights = c.men.reduce((a, m) => a + m.past.length, 0); const m = c.men.find((x) => place(c, x.id, x.weight) === 0) ?? c.men[0];
  const again = (cls: string): HTMLElement => h('button', { class: cls, id: 'again', onclick: () => { if (!belt) app.forget(); titleScreen(app); } }, X.again);
  app.screen('end', [], h('div', { class: 'sheetwin' }, h('h1', { class: `verdict ${belt ? 'won' : 'lost'}` }, belt ? X.belt : X.broke),
    h('p', { class: 'lead' }, belt ? fmt(X.beltLine, { name: m.name, w: T.weights[m.weight] }) : X.brokeLine), h('p', {}, fmt(belt ? X.beltSub : X.brokeSub, { n: c.week, m: c.men.length, f: fights, k: c.members })),
    h('div', { class: 'row' }, belt ? again('plain') : null, belt ? h('button', { class: 'go', id: 'carry', onclick: () => { app.do({ k: 'carry' }); gymScreen(app, true); } }, X.carry) : again('go'))));
  if (belt && m) { const r = c.rivals[m.past[0]?.rival] ?? Object.values(c.rivals)[0]; app.dress(m, r); const s = new Posed(app.builds, m, 0, true, cheerPose(m.cheer)); app.scene = { update: (dt) => s.update(dt), frame: () => s.frame(), shot: () => { s.shift = app.root.dataset.mode === 'full' ? look.title.shift : 0; return { ...s.shot(), level:5 }; } }; app.stage.excite = 0.7; app.sound.crowd(0.8, 0.3); } else app.scene = new GymScene(c, true);
}
