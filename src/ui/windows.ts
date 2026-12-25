// The windows that open over the gym: the phone, the tape cabinet, the ladder, the shop, a man's file.
import type { App } from '../app/app.ts';
import { C, GEAR } from '../career/data.ts';
import { file, man, place, ranked, reelCost } from '../career/week.ts';
import { STATS, WEIGHTS } from '../career/people.ts';
import type { Note, Offer } from '../career/types.ts';
import { CAMP, HABITS } from '../sim/config.ts';
import type { Behavior, Stat, WeightId } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { fill, fmt, h } from './dom.ts';
import { last, own, rank, record } from './gym.ts';
import { sentence } from './sheet.ts';
import { tapeScreen } from './tape.ts';

type Kid = Node | null | false | Kid[];
/** A window in the middle. Closes with its cross, its button or Escape. `then` runs once it's gone. */
export function modal(app: App, title: string, body: Kid[], then: (() => void) | null = null, close = true, label = ''): HTMLElement {
  app.panel.querySelector('.modal')?.remove();
  const shut = (): void => { box.remove(); then?.(); };
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-label': title, onclick: (e: Event) => { if (e.target === box && close) shut(); } },
    h('div', { class: 'sheetwin' }, title ? h('div', { class: 'headrow' }, h('h2', { tabindex: '-1' }, title), close && !label ? h('button', { class: 'plain shut small', onclick: shut }, T.gym.close) : null) : null, h('div', { class: 'inner' }, body), close && (label || !title) ? h('div', { class: 'row' }, h('button', { class: 'go shut', onclick: shut }, label || T.gym.ok)) : null));
  app.panel.append(box); (box.querySelector<HTMLElement>('h2') ?? box.querySelector<HTMLElement>('.shut'))?.focus({ preventScroll: true }); return box;
}
const reelBtn = (app: App, id: string, cls = 'plain'): HTMLElement | null => {
  const c = app.career!; const f = c.files[id]; const cost = reelCost(c, id); if (f?.reels.length) return h('button', { class: cls, 'data-reel': id, onclick: () => tapeScreen(app, id) }, T.reels.again);
  return h('button', { class: cls, 'data-reel': id, disabled: c.evenings <= 0 || c.money < cost, onclick: () => { if ((app.do({ k: 'reel', rival: id }) as number) >= 0) tapeScreen(app, id); } }, cost ? fmt(T.ladder.sendCost, { n: cost }) : T.ladder.send);
};
const pen = (l: Note[]): HTMLElement[] => l.map((n) => h('p', { class: 'pen' }, sentence(n.trigger, n.behavior)));

export function phoneWindow(app: App, done: () => void): void {
  const X = T.phone; const c = app.career!; const body = h('div', { class: 'offers' }); let said: Record<string, string> = {};
  const draw = (): void => {
    fill(body, c.offers.length ? c.offers.map(offer) : h('p', {}, said._ ?? X.none)); done();
  };
  const offer = (o: Offer): HTMLElement => {
    const r = c.rivals[o.rival]; const m = man(c, o.man); const at = place(c, r.id, r.weight);
    return h('section', { class: 'offer', style: own(r.look.trunks), 'data-offer': o.id }, h('div', { class: 'who' }, chip(face(r.look)), h('div', {}, h('b', {}, r.name), h('small', {}, `${record(r.rec)}  ${rank(at)}`), h('small', { class: 'for' }, fmt(X.for, { name: m.name })))),
      h('p', { class: 'deal' }, h('b', {}, o.title ? `${X.belt}. ` : ''), `${fmt(X.weeks, { n: o.weeks })}. ${o.place}.`, h('br'), h('b', {}, fmt(X.purse, { n: o.purse })), `, ${fmt(X.third, { n: Math.trunc(o.purse / C.share) })}`),
      said[o.id] || o.rematch ? h('p', { class: 'reply' }, `“${said[o.id] ?? X.rematch}”`) : null,
      h('div', { class: 'acts4' }, h('button', { class: 'go', 'data-act': 'accept', onclick: () => { app.do({ k: 'accept', offer: o.id }); app.sound.play('glove'); said = { _: fmt(X.signed, { name: last(m.name), b: r.name, n: o.weeks }) }; draw(); } }, X.take),
        h('button', { class: 'plain', 'data-act': 'more', disabled: o.asked, onclick: () => { const v = app.do({ k: 'more', offer: o.id }) as 'yes' | 'no' | 'gone'; if (v === 'gone') said._ = X.said.gone; said[o.id] = fmt(X.said[v], { n: `$${o.purse}` }); draw(); if (v === 'gone') body.prepend(h('p', { class: 'reply' }, X.said.gone)); } }, X.more),
        h('button', { class: 'plain', 'data-act': 'time', disabled: o.timed, onclick: () => { const v = app.do({ k: 'time', offer: o.id }); said[o.id] = fmt(v ? X.said.timeYes : X.said.timeNo, { n: o.weeks }); draw(); } }, X.time), reelBtn(app, r.id)));
  };
  modal(app, X.head, [body]); draw();
}

export function tapesWindow(app: App, done: () => void): void {
  const X = T.reels; const c = app.career!; void done; const ids = [...new Set([...c.men.filter((m) => m.bout).map((m) => m.bout!.rival), ...Object.keys(c.files).filter((k) => c.files[k].reels.length)])];
  const row = (id: string): HTMLElement => { const r = c.rivals[id]; const f = file(c, id); const m = c.men.find((x) => x.bout?.rival === id); return h('section', { class: 'offer', style: own(r.look.trunks) }, h('div', { class: 'who' }, chip(face(r.look)), h('div', {}, h('b', {}, r.name), h('small', {}, X.seen[f.reels.length]), m ? h('small', { class: 'for' }, fmt(m.bout!.weeks === 1 ? X.fights1 : X.fights, { name: last(m.name), n: m.bout!.weeks })) : null)), f.notes.length ? h('div', {}, pen(f.notes)) : null, h('div', { class: 'acts4' }, reelBtn(app, id))); };
  modal(app, X.head, [ids.length ? h('div', { class: 'offers' }, ids.map(row)) : h('p', {}, X.none)]);
}

export function ladderWindow(app: App, done: () => void): void {
  const X = T.ladder; const c = app.career!; void done; let w: WeightId = c.men[0]?.weight ?? 'middle'; let sel = '';
  const tabs = h('div', { class: 'seg' }); const list = h('div', { class: 'rungs' }); const side = h('div', { class: 'info' });
  const draw = (): void => {
    const lad = c.ladder[w]; if (!lad.includes(sel)) sel = c.men.find((m) => m.weight === w && m.bout)?.bout?.rival ?? lad.find((id) => c.rivals[id])!;
    fill(tabs, WEIGHTS.map((k) => h('button', { role: 'radio', 'aria-checked': String(k === w), onclick: () => { w = k; sel = ''; draw(); } }, T.builder.short[k])));
    const rung = (id: string, i: number): HTMLElement => { const r = c.rivals[id]; const m = c.men.find((x) => x.id === id); const who = r ?? m!; return h('button', { class: `rung${m ? ' yours' : ''}`, 'aria-pressed': String(sel === id), 'data-rung': id, onclick: () => { if (r) { sel = id; draw(); } else fileWindow(app, id, done); } }, h('i', {}, i === 0 ? X.champ : ranked(i) ? String(i) : '–'), h('b', {}, who.name), h('span', {}, record(who.rec))); };
    fill(list, lad.slice(0, C.ladder.ranked + 1).map(rung), h('p', { class: 'lab' }, X.others), lad.slice(C.ladder.ranked + 1).map((id, i) => rung(id, i + C.ladder.ranked + 1)));
    const r = c.rivals[sel]; const f = c.files[sel]; const met = f?.met ?? 0;
    fill(side, h('div', { class: 'who' }, chip(face(r.look), 'big'), h('div', {}, h('h2', {}, r.name), h('p', {}, r.nick), h('p', {}, `${fmt(X.age, { n: r.age })}. ${record(r.rec)}.`))), h('p', {}, r.tag, met ? ` ${met < 3 ? X.met[met] : fmt(X.metN, { n: met })}.` : ''),
      h('p', { class: 'lab' }, met ? X.truth : X.notes), met ? r.habits.map((n) => h('p', { class: 'pen' }, sentence(n.trigger, n.behavior))) : f?.notes.length ? pen(f.notes) : h('p', { class: 'aside' }, X.noNotes), h('div', { class: 'acts4' }, reelBtn(app, sel)));
  };
  modal(app, X.head, [h('div', { class: 'split' }, h('div', {}, tabs, list), side)]); draw();
}

export function shopWindow(app: App, done: () => void): void {
  const X = T.shop; const c = app.career!; const list = h('div', { class: 'shop' });
  const draw = (): void => { fill(list, GEAR.map((g) => { const [name, what] = X.items[g]; const own2 = c.gear.includes(g); return h('button', { class: `opt${own2 ? ' got' : ''}`, 'data-buy': g, disabled: own2 || c.money < C.gear[g].cost, onclick: () => { if (app.do({ k: 'buy', gear: g })) { app.sound.play('glove'); draw(); done(); } } }, h('b', {}, name, h('em', {}, own2 ? X.have : fmt(X.buy, { n: C.gear[g].cost }))), h('span', {}, what)); })); };
  modal(app, X.head, [list]); draw();
}

export function fileWindow(app: App, id: string, done: () => void): void {
  const X = T.file; const c = app.career!; const m = man(c, id); const lim = C.limits[m.weight]; const over = m.over;
  const best = [...STATS].sort((a, b) => m.stats[b] - m.stats[a]); const room = STATS.reduce((a, k) => a + m.top[k] - m.stats[k], 0) / 60; const S = X.stats as Record<Stat, string>; const L = X.lacks as Record<Stat, string>;
  const seen = m.watched + m.past.length;       // rounds of him you've sat through
  const think = [seen > 0 && fmt(X.best, { x: S[best[0]] }), seen > 1 && fmt(X.worst, { x: L[best[5]] }), seen > 2 && (room > 14 ? X.more : room > 6 ? X.some : X.little)].filter((x) => x !== false);
  const known = Object.entries(m.knows) as [Behavior, number][];
  let sure = false; const go = h('button', { class: 'plain small', id: 'release', onclick: () => { if (!sure) { sure = true; go.textContent = X.sure; return; } app.do({ k: 'release', man: id }); box.remove(); done(); } }, X.go);
  const box = modal(app, m.name, [h('div', { class: 'split even' }, h('div', { class: 'info' },
    h('div', { class: 'who' }, chip(face(m.look), 'big'), h('div', {}, h('p', {}, fmt(X.age, { n: m.age })), h('p', {}, `${record(m.rec)}  ${rank(place(c, id, m.weight))}`), h('p', {}, lim ? fmt(over > 0 ? X.scaleOver : X.scale, { n: lim + over, m: lim, o: over }) : X.scaleNone))), m.from ? h('p', { class: 'aside' }, m.from) : null,
    h('p', { class: 'lab' }, X.think), think.length ? think.map((t) => h('p', {}, t)) : h('p', { class: 'aside' }, X.look), h('p', {}, X.trust[m.trust < 330 ? 0 : m.trust < 540 ? 1 : m.trust < 800 ? 2 : 3])),
  h('div', { class: 'info' }, h('p', { class: 'lab' }, X.faults), m.notes.length ? pen(m.notes) : h('p', { class: 'aside' }, X.noFaults), h('p', { class: 'lab' }, X.knows),
    known.length || m.combos.length ? h('ul', { class: 'known' }, known.map(([b, l]) => h('li', {}, h('b', {}, HABITS.behaviors[b].call), ` ${X.levels[l]}`)), m.combos.map((k) => h('li', {}, h('b', {}, CAMP.combos.find((q) => q.id === k)!.text)))) : h('p', { class: 'aside' }, X.noKnows),
    h('p', { class: 'lab' }, X.past), m.past.length ? h('ul', { class: 'known' }, m.past.slice(0, 4).map((p) => h('li', {}, fmt(p.won > 0 ? X.won : p.won < 0 ? X.lost : X.drew, { b: last(p.name) }), `, ${(T.result as unknown as Record<string, string>)[p.method]}`))) : h('p', { class: 'aside' }, X.noPast), c.men.length > 1 && !m.bout ? go : null))]);
}
