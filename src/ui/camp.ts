import { emptyCamp, type App } from '../app/app.ts';
import { Shadow } from '../app/scenes.ts';
import { CAMP, HABITS } from '../sim/config.ts';
import type { CallSpec } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { fill, h } from './dom.ts';
import { sentence } from './sheet.ts';
import { tapeScreen } from './tape.ts';
import { fightScreen } from './fight.ts';

const X = T.camp;
interface Opt { id: string; name: string; note: string; call?: CallSpec; pen?: boolean }

export function campScreen(app: App): void {
  const S = app.session;
  const opts: Opt[] = [
    ...S.marks.slice(0, 2).map((m, i): Opt => ({ id: `m${i}`, name: HABITS.behaviors[m.behavior].call, note: sentence(m.trigger, m.behavior), pen: true, call: { id: '', kind: 'answer', trigger: m.trigger, behavior: m.behavior, drilled: true } })),
    { id: 'conditioning', name: X.conditioning, note: X.conditioningNote },
    { id: 'defense', name: X.defense, note: X.defenseNote },
    ...(S.me.flaw ? [{ id: 'flaw', name: X.flaw, note: X.flawNote }] : []),
    ...CAMP.combos.map((c): Opt => ({ id: c.id, name: c.text, note: c.name, pen: true, call: { id: '', kind: 'combo', combo: c.id } })),
  ];
  const picks = new Set<string>();
  const list = h('div', { class: 'list' });
  const go = h('button', { class: 'go', id: 'fight', onclick: () => {
    const camp = emptyCamp();
    for (const o of opts) if (picks.has(o.id)) {
      if (o.call) camp.calls.push({ ...o.call, id: `c${camp.calls.length}` });
      else if (o.id === 'conditioning') camp.conditioning = true; else if (o.id === 'defense') camp.defense = true; else camp.flaw = true;
    }
    S.camp = camp;
    fightScreen(app);
  } }, X.go);
  const draw = (): void => {
    fill(list, S.marks.length ? null : h('p', { class: 'note' }, X.noMarks), opts.map((o) => h('button', {
      class: `opt${o.pen ? ' strip' : ''}${o.call?.kind === 'answer' ? '' : ' one'}`, 'data-id': o.id, 'aria-pressed': String(picks.has(o.id)), disabled: !picks.has(o.id) && picks.size >= CAMP.picks,
      onclick: () => { if (picks.has(o.id)) picks.delete(o.id); else picks.add(o.id); draw(); },
    }, h('b', {}, o.name), h('span', {}, o.note))));
    go.toggleAttribute('disabled', picks.size < CAMP.picks);
  };
  app.screen('camp', [], h('div', { class: 'headrow' }, h('h2', {}, X.head, h('small', {}, X.sub))), list,
    h('div', { class: 'row foot' }, h('button', { class: 'plain', onclick: () => tapeScreen(app) }, X.tape), go));
  app.scene = new Shadow(app.dress());
  app.stage.hideOpp = true;
  draw();
}
