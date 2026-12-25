// The sentence: one trigger, one thing he does. It never reacts to whether you're right.
import { HABITS } from '../sim/config.ts';
import type { Behavior, Trigger } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { fill, h } from './dom.ts';

export const sentence = (t: Trigger | null, b: Behavior | null): string =>
  `${t ? HABITS.triggers[t].mark : '…'} ${b ? HABITS.behaviors[b].mark : '…'}${t && b ? '.' : ''}`;

export function habitSheet(host: HTMLElement, done: (t: Trigger, b: Behavior) => void, cancel: () => void): HTMLElement {
  let t: Trigger | null = null; let b: Behavior | null = null;
  const line = h('p', { class: 'pen big', 'aria-live': 'polite' });
  const write = h('button', { class: 'go', id: 'write', onclick: () => { if (t && b) { box.remove(); done(t, b); } } }, T.tape.write);
  const left = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': T.tape.when });
  const right = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': T.tape.what });
  const draw = (): void => {
    line.textContent = sentence(t, b);
    write.toggleAttribute('disabled', !(t && b));
    fill(left, (Object.keys(HABITS.triggers) as Trigger[]).map((k) => h('button', { class: 'chip', role: 'radio', 'aria-checked': String(k === t), 'data-t': k, onclick: () => { t = k; draw(); } }, HABITS.triggers[k].mark.replace(',', ''))));
    fill(right, (Object.keys(HABITS.behaviors) as Behavior[]).map((k) => h('button', { class: 'chip', role: 'radio', 'aria-checked': String(k === b), 'data-b': k, onclick: () => { b = k; draw(); } }, HABITS.behaviors[k].mark.replace(/^he /, ''))));
  };
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-label': T.tape.sheet },
    h('div', { class: 'paper' }, line),
    h('div', { class: 'cols' }, left, right),
    h('div', { class: 'row' }, h('button', { class: 'plain', onclick: () => { box.remove(); cancel(); } }, T.tape.cancel), write));
  draw();
  host.append(box);
  return box;
}
