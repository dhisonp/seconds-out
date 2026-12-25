// Fight night: the scale, what he takes in with him, and whether you're there.
import { Recorder, type App, type FightLog } from '../app/app.ts';
import { Posed } from '../app/scenes.ts';
import { C } from '../career/data.ts';
import { carries, nightSetup, poundsOver, waltFight, type Carry, type Making, type Payday } from '../career/night.ts';
import { file, man } from '../career/week.ts';
import { CAMP, HABITS } from '../sim/config.ts';
import type { Fight } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { fill, fmt, h } from './dom.ts';
import { fightScreen } from './fight.ts';
import { last } from './gym.ts';
import { radioScreen } from './radio.ts';
import { resultScreen } from './result.ts';
import { sentence } from './sheet.ts';

export function nightScreen(app: App, id: string): void {
  const X = T.night; const c = app.career!; const m = man(c, id); const b = m.bout!; const r = c.rivals[b.rival]; const over = poundsOver(m); const lim = C.limits[m.weight];
  let how: Making = over ? 'sweat' : 'made'; const all = carries(c, m); const pick = new Set(all.slice().sort((x, y) => y.level - x.level).slice(0, CAMP.picks).map((x) => x.id));
  const scale = h('div', { class: 'twice' }); const list = h('div', { class: 'list' });
  const text = (x: Carry): string => (x.call.kind === 'answer' ? HABITS.behaviors[x.call.behavior].call : x.call.kind === 'combo' ? CAMP.combos.find((k) => k.id === x.id)!.text : '');
  const draw = (): void => {
    const pay = Math.trunc(b.purse * C.form.forfeitPct / 100);
    fill(scale, over ? ([['sweat', X.sweat, X.sweatNote], ['forfeit', X.pay, fmt(b.title ? X.payBelt : X.payNote, { n: pay })]] as [Making, string, string][]).map(([k, t, n]) => h('button', { class: 'opt', 'data-how': k, 'aria-pressed': String(how === k), onclick: () => { how = k; draw(); } }, h('b', {}, t), h('span', {}, n))) : null);
    fill(list, all.length ? all.map((x) => h('button', { class: 'opt', 'data-take': x.id, 'aria-pressed': String(pick.has(x.id)), disabled: !pick.has(x.id) && pick.size >= CAMP.picks, onclick: () => { if (pick.has(x.id)) pick.delete(x.id); else pick.add(x.id); draw(); } }, h('b', {}, text(x)), h('span', {}, x.call.kind === 'answer' ? `${sentence(x.call.trigger, x.call.behavior)} ${X.levels[x.level]}.` : `${X.combo}.`))) : h('p', { class: 'note' }, X.takeNone));
  };
  const go = (radio: boolean): void => {
    const take = all.filter((x) => pick.has(x.id)); const setup = nightSetup(c, m, take, how);
    app.session = { me: m, foe: r, marks: [...file(c, r.id).notes], flaws: m.flaws, setup, log: null, over: (log) => {
      app.session.log = log; const got = app.do({ k: 'night', man: id, take: take.map((x) => x.id), how, inputs: log.inputs }) as { pay: Payday; end: Fight }; resultScreen(app, log.end, got.pay);
    } };
    app.dress(m, r);
    if (!radio) return fightScreen(app);
    const rec = new Recorder(); const { end, inputs } = waltFight(setup, (s, ev) => rec.take(ev, s, s.calls)); const log: FightLog = { setup, inputs, end, shown: rec.shown, triggers: rec.triggers }; radioScreen(app, log, b.place);
  };
  app.dress(m, r);
  app.screen('night', [h('div', { class: 'hud vhs' }, h('span', { class: 'stamp' }, b.place))], h('div', { class: 'headrow' }, h('h2', {}, `${last(m.name)} ${X.vs} ${last(r.name)}`, h('small', {}, b.title ? X.roundsBelt : X.rounds))),
    h('p', { class: 'win' }, lim ? fmt(over ? X.scaleOver : X.scaleOk, { n: lim + m.over, o: over }) : fmt(X.scaleHeavy, { n: 212 + m.over * 2 })), over ? scale : null,
    h('p', { class: 'lab' }, X.take), list,
    h('div', { class: 'stack foot' }, h('button', { class: 'go', id: 'corner', onclick: () => go(false) }, X.corner), h('button', { class: 'plain', id: 'radio', onclick: () => go(true) }, X.radio)));
  app.scene = new Posed(app.builds, m, 0); app.stage.excite = 0; draw();
}
