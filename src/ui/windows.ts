// The windows that open over the gym: the phone, the tape cabinet, the ladder, the shop, a man's file.
import type { App } from '../app/app.ts';
import { C, GEAR } from '../career/data.ts';
import { canEnter, file, man, nextCup, place, ranked, reelCost, showReady, showTake, weekBooks } from '../career/week.ts';
import { STATS, WEIGHTS } from '../career/people.ts';
import type { Line, Note, Offer, Specialist, Boxer } from '../career/types.ts';
import { CAMP, HABITS } from '../sim/config.ts';
import type { Behavior, Stat, WeightId } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { fill, fmt, h } from './dom.ts';
import { last, own, rank, record, signed } from './gym.ts';
import { sentence } from './sheet.ts';
import { tapeScreen } from './tape.ts';

type Kid = Node | null | false | Kid[];
/** A window in the middle. Closes with its cross, its button or Escape. `then` runs once it's gone. */
export function modal(app: App, title: string, body: Kid[], then: (() => void) | null = null, close = true, label = ''): HTMLElement {
  app.panel.querySelector('.modal')?.remove();
  const shut = (): void => { box.remove(); then?.(); };
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-label': title, onclick: (e: Event) => { if (e.target === box && close) shut(); } },
    h('div', { class: 'sheetwin' }, title ? h('div', { class: 'headrow' }, h('h2', { tabindex: '-1' }, title), close && !label ? h('button', { class: 'plain shut small', onclick: shut }, T.gym.close) : null) : null, h('div', { class: 'inner' }, body), close && (label || !title) ? h('div', { class: 'row' }, h('button', { class: 'go shut', onclick: shut }, label || T.gym.ok)) : null));
  app.panel.append(box); (box.querySelector<HTMLElement>('h2') ?? box.querySelector<HTMLElement>('.shut'))?.focus({ preventScroll: true });
  // No scroll bar in this world, so say when there's more underneath.
  const inner = box.querySelector<HTMLElement>('.inner')!; const under = h('p', { class: 'below', 'aria-hidden': 'true' }, T.gym.below); inner.after(under);
  const look = (): void => { under.hidden = inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 2; };
  inner.addEventListener('scroll', look); inner.addEventListener('click', () => queueMicrotask(look)); queueMicrotask(look);
  return box;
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
    const r = c.rivals[o.rival]; const m = man(c, o.man); const at = place(c, r.id, r.weight); const up = at < place(c, m.id, m.weight);
    return h('section', { class: 'offer', style: own(r.look.trunks), 'data-offer': o.id }, h('div', { class: 'who' }, chip(face(r.look)), h('div', {}, h('b', {}, r.name), h('small', {}, `${record(r.rec)}  ${rank(at)}`), h('small', { class: 'for' }, fmt(X.for, { name: m.name })))),
      h('p', { class: 'deal' }, o.title ? h('b', {}, `${X.belt}. `) : null, fmt(o.weeks === 1 ? X.week1 : X.weeksAt, { n: o.weeks, place: o.place }), h('br'), h('b', {}, at === 0 ? X.stakeChamp : up && ranked(at) ? fmt(X.stake, { n: at }) : X.stakeNone)),
      said[o.id] || o.rematch ? h('p', { class: 'reply' }, `“${said[o.id] ?? X.rematch}”`) : null,
      h('div', { class: 'acts4' }, h('button', { class: 'go', 'data-act': 'accept', onclick: () => { app.do({ k: 'accept', offer: o.id }); app.sound.play('glove'); said = { _: fmt(X.signed, { name: last(m.name), b: r.name, n: o.weeks }) }; draw(); } }, X.take),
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

/** Evenings spent on the gym itself, the tournament, and things to buy. */
export function jobsWindow(app: App, done: () => void, start: 'week' | 'shop' | 'staff' | 'goals' = 'week'): void {
  const X = T.jobs; const c = app.career!; const body = h('div', { class: 'jobs' });
  const job = (id: 'class' | 'cab' | 'flyers' | 'show', name: string, note: string, off: string, cost: number): HTMLElement => {
    const can = !off && c.evenings > 0 && (id === 'cab' || c.money >= cost);
    return h('button', { class: 'opt', id: `job-${id}`, disabled: !can, onclick: () => { const v = app.do({ k: id }) as number | boolean; if (v !== false && v !== 0) { app.sound.play('glove'); draw(); done(); } } }, h('b', {}, name, h('em', {}, off || X.evening)), h('span', {}, note));
  };
  const cup = (): HTMLElement[] => {
    const k = nextCup(c); const away = k.week - c.week;
    return [h('p', {}, fmt(away ? X.cupIn : X.cupNow, { cup: k.name, n: away })), ...c.men.map((m) => m.bout?.cup ? h('p', { class: 'reply' }, fmt(X.cupIn2, { name: m.name })) : canEnter(c, m) ? h('button', { class: 'opt', 'data-cup': m.id, onclick: () => { if (app.do({ k: 'cup', man: m.id })) { app.sound.play('glove'); draw(); done(); } } }, h('b', {}, fmt(X.enter, { name: m.name }), h('em', {}, fmt(X.fee, { n: C.cup.fee })))) : h('p', { class: 'aside' }, m.bout ? fmt(X.cupBooked, { name: m.name }) : m.out ? fmt(X.cupHurt, { name: m.name }) : fmt(X.cupLater, { n: C.cup.notice })))];
  };
  let tab = start; const tabs = h('div', { class: 'seg', role: 'tablist' });
  const draw = (): void => {
    const S = T.shop; const wait = C.show.every - (c.week - c.used.show);
    fill(tabs, (['week', 'shop', 'staff', 'goals'] as const).map((k) => h('button', { role: 'tab', 'aria-checked': String(k === tab), 'aria-selected': String(k === tab), 'data-tab': k, onclick: () => { tab = k; draw(); } }, ({week: X.tabWeek, shop: X.tabShop, staff:'Staff', goals:'Goals'})[k])));
    if (tab === 'goals') {
      fill(body, h('p', {class:'lab'}, c.goals.length+' / '+C.goals.length+' complete'),
        h('div', {class:'milestones'}, C.goals.map(g => h('div', {class:c.goals.includes(g.id)?'achieved':''},
          (T.gym.goals as Record<string,string>)[g.id],
          h('b',{},c.goals.includes(g.id)?'Done':g.money?'$'+g.money:'–')))),
        h('p', {class:'aside'}, 'Four wins and a top-three ranking put you in line for a title shot.'));
    } else if (tab === 'staff') {
      fill(body,h('p',{class:'lab'}, c.hired?C.staff[c.hired].name+' booked this week.':'Book one specialist this week.'),
        h('p',{},'In the tin  $'+c.money),
        h('div',{class:'list'}, (Object.keys(C.staff) as Specialist[]).map(id=>{
          const job=C.staff[id];
          return h('button',{class:'opt','data-hire':id, disabled:!!c.hired || c.money<job.cost, onclick:()=>{
            if(app.do({k:'hire',specialist:id})) { app.sound.play('glove'); draw(); done(); }
          }}, h('b',{},job.name,h('em',{},c.hired===id?'Hired':'$'+job.cost)),h('span',{},job.note));
        })));
    } else if (tab === 'shop') fill(body, h('div', { class: 'shop' }, GEAR.map((g) => { const [name, what] = S.items[g]; const got = c.gear.includes(g); return h('button', { class: `opt${got ? ' got' : ''}`, 'data-buy': g, disabled: got || c.money < C.gear[g].cost, onclick: () => { if (app.do({ k: 'buy', gear: g })) { app.sound.play('glove'); draw(); done(); } } }, h('b', {}, name, h('em', {}, got ? S.have : fmt(S.buy, { n: C.gear[g].cost }))), h('span', {}, what)); })));
    else fill(body, h('div', { class: 'split even' }, h('div', { class: 'info' },
      h('p', { class: 'lab' }, c.evenings === 1 ? X.left1 : c.evenings ? fmt(X.left, { n: c.evenings }) : X.none),
      job('cab', 'Night cab  +$' + C.cab.pay, 'Bobby Gleason drove nights to pay the rent at his Bronx gym. Take a shift, even in debt.', c.used.cab === c.week ? X.done : '', 0),
      job('class', X.class, fmt(X.classNote, { a: C.class.pay[0], b: C.class.pay[1] }), c.used.class === c.week ? X.done : '', 0),
      job('flyers', X.flyers, fmt(X.flyersNote, { n: C.flyers.cost, a: C.flyers.members[0], b: C.flyers.members[1] }), c.used.flyers === c.week ? X.done : '', C.flyers.cost),
      job('show', X.show, fmt(X.showNote, { n: C.show.cost, t: showTake(c) }), c.used.show === c.week ? X.booked : showReady(c) ? '' : fmt(X.showWait, { n: wait }), C.show.cost)),
    h('div', { class: 'info' }, h('p', { class: 'lab' }, X.cups), cup(), c.cups.length ? h('p', { class: 'aside' }, fmt(X.won, { n: c.cups.length })) : null)));
  };
  modal(app, `${X.head}. ${fmt(T.books.members, { n: c.members })}`, [tabs, body]); draw();
}

/** Where the money comes from and where it goes. */
export function booksWindow(app: App): void {
  const X = T.books; const c = app.career!; const L = X.lines as Record<string, string>;
  const table = (lines: Line[]): HTMLElement => h('table', { class: 'books' }, h('tbody', {}, lines.map((l) => h('tr', {}, h('th', {}, fmt(L[l.k], { m: c.members, d: C.dues })), h('td', { class: l.n < 0 ? 'down' : '' }, signed(l.n)))), h('tr', { class: 'net' }, h('th', {}, X.net), h('td', {}, signed(lines.reduce((a, l) => a + l.n, 0))))));
  modal(app, X.head, [h('p', { class: 'lead' }, `${X.tin}: $${c.money}. ${fmt(X.members, { n: c.members })}.`), h('div', { class: c.books.length ? 'split even' : '' }, h('div', { class: 'info' }, h('p', { class: 'lab' }, X.next), table(weekBooks(c))), c.books.length ? h('div', { class: 'info' }, h('p', { class: 'lab' }, X.last), table(c.books)) : null), h('p', {}, X.note), h('p', { class: 'aside' }, X.rule)]);
}

/** Where he's from, what he does all day and why he's here. */
function story(m: Boxer): HTMLElement | null {
  const J = T.builder.jobs as Record<string, string>; const D = T.builder.drives as Record<string, string>;
  const lines = [m.home && fmt(T.file.from, { home: m.home }), J[m.job] && `${J[m.job]}.`, D[m.drive] && fmt(T.file.why, { x: D[m.drive].charAt(0).toLowerCase() + D[m.drive].slice(1) })].filter(Boolean);
  return lines.length ? h('p', { class: 'aside' }, lines.join(' ')) : null;
}
export function fileWindow(app: App, id: string, done: () => void): void {
  const X = T.file; const c = app.career!; const m = man(c, id); const lim = C.limits[m.weight]; const over = m.over;
  const best = [...STATS].sort((a, b) => m.stats[b] - m.stats[a]); const room = STATS.reduce((a, k) => a + m.top[k] - m.stats[k], 0) / 60; const S = X.stats as Record<Stat, string>; const L = X.lacks as Record<Stat, string>;
  const seen = m.watched + m.past.length;       // rounds of him you've sat through
  const think = [seen > 0 && fmt(X.best, { x: S[best[0]] }), seen > 1 && fmt(X.worst, { x: L[best[5]] }), seen > 2 && (room > 14 ? X.more : room > 6 ? X.some : X.little)].filter((x) => x !== false);
  const known = Object.entries(m.knows) as [Behavior, number][];
  let sure = false; const go = h('button', { class: 'plain small', id: 'release', onclick: () => { if (!sure) { sure = true; go.textContent = X.sure; return; } app.do({ k: 'release', man: id }); box.remove(); done(); } }, X.go);
  const box = modal(app, m.name, [h('div', { class: 'split even' }, h('div', { class: 'info' },
    h('div', { class: 'who' }, chip(face(m.look), 'big'), h('div', {}, m.nick ? h('p', { class: 'ring-name' }, `“${m.nick}”`) : null, h('p', {}, fmt(X.age, { n: m.age })), h('p', {}, `${record(m.rec)}  ${rank(place(c, id, m.weight))}`), h('p', {}, lim ? fmt(over > 0 ? X.scaleOver : X.scale, { n: lim + over, m: lim, o: over }) : X.scaleNone))), m.from ? h('p', { class: 'aside' }, m.from) : null, story(m),
    h('p', { class: 'lab' }, X.think), think.length ? think.map((t) => h('p', {}, t)) : h('p', { class: 'aside' }, X.look), h('p', {}, X.trust[m.trust < 330 ? 0 : m.trust < 540 ? 1 : m.trust < 800 ? 2 : 3])),
  h('div', { class: 'info' }, h('p', { class: 'lab' }, X.faults), m.notes.length ? pen(m.notes) : h('p', { class: 'aside' }, X.noFaults), h('p', { class: 'lab' }, X.knows),
    known.length || m.combos.length ? h('ul', { class: 'known' }, known.map(([b, l]) => h('li', {}, h('b', {}, HABITS.behaviors[b].call), ` ${X.levels[l]}`)), m.combos.map((k) => h('li', {}, h('b', {}, CAMP.combos.find((q) => q.id === k)!.text)))) : h('p', { class: 'aside' }, X.noKnows),
    h('p', { class: 'lab' }, X.past), m.past.length ? h('ul', { class: 'known' }, m.past.slice(0, 4).map((p) => h('li', {}, fmt(p.won > 0 ? X.won : p.won < 0 ? X.lost : X.drew, { b: last(p.name) }), `, ${(T.result as unknown as Record<string, string>)[p.method]}`))) : h('p', { class: 'aside' }, X.noPast), c.men.length > 1 && !m.bout && id !== c.first ? go : null))]);
}
