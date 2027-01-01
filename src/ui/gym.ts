// The gym on a weekday. Your week is run from here.
import type { App } from '../app/app.ts';
import { GymScene } from '../app/gym.ts';
import { canEnter, looks, nextCup, place, ranked, showReady, wageBill, weekNet } from '../career/week.ts';
import { nextGoal } from '../career/goals.ts';
import { C, EVENTS, WORKS } from '../career/data.ts';
import { poundsOver } from '../career/night.ts';
import type { Boxer, Career, News } from '../career/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { ramp, INK } from '../view/man.ts';
import { sprite, web } from '../view/px.ts';
import { fill, fmt, h } from './dom.ts';
import { booksWindow, fileWindow, jobsWindow, ladderWindow, phoneWindow, tapesWindow, modal } from './windows.ts';
import { padsScreen } from './pads.ts';
import { helpWindow } from './coach.ts';
import { kidsScreen, sparScreen } from './spar.ts';
import { tapeScreen } from './tape.ts';
import { nightScreen } from './night.ts';
import { endScreen } from './end.ts';

import { icon } from './icons.ts';
import { options } from './options.ts';

const X = T.gym;
export const own = (trunks: string): string => `--own:${web((look.ramps as Record<string, string[]>)[trunks][2])}`;
export const last = (n: string): string => n.split(' ').pop()!;
export const first = (n: string): string => n.split(' ')[0];
export const record = (r: { w: number; l: number; d: number }): string => `${r.w}‑${r.l}‑${r.d}`;
export const rank = (n: number): string => (n === 0 ? X.champ : ranked(n) ? fmt(X.no, { n }) : X.unranked);
/** A change in money, with its sign. */
export const signed = (n: number): string => `${n < 0 ? '-' : '+'}$${Math.abs(n)}`;
const MOON = ['..1111..', '.122221.', '12233221', '12333321', '12333321', '12233221', '.122221.', '..1111..'];
const moon = (on: boolean): HTMLCanvasElement => { const g = ramp('gold'); const d = ramp('blue'); return chip(sprite(MOON, on ? { 1: INK, 2: g[2], 3: g[3] } : { 1: INK, 2: d[0], 3: d[0] })); };

/** What Walt thinks you should be doing. He never says what he sees in a fighter. */
function walt(c: Career): string {
  const W = X.walt; const say = (k: keyof typeof W, v: Record<string, string | number> = {}): string => fmt(W[k], v);
  if (c.low) return say('broke');
  for (const m of c.men) if (m.bout?.weeks === 1) { if (poundsOver(m) > 1 && m.work !== 'road') return say('weight', { name: last(m.name), n: poundsOver(m) }); if (poundsOver(m) <= 1 && m.work !== 'rest') return say('friday', { name: last(m.name) }); }
  for (const m of c.men) if (!m.out && m.fresh < 34 && m.work !== 'rest' && !(m.bout?.weeks === 1 && poundsOver(m) > 1)) return say('tired', { name: last(m.name) });
  for (const m of c.men) if (!m.bout && !m.out && c.offers.some((o) => o.man === m.id)) return say('sign', { name: last(m.name) });
  if (c.money + weekNet(c) < 0) return say('poor');
  if (c.evenings > 0) {
    for (const m of c.men) if (m.bout && (c.files[m.bout.rival]?.reels.length ?? 0) < 1) return say('tape', { b: last(c.rivals[m.bout.rival].name) });
    for (const m of c.men) if (m.bout && !m.out && c.files[m.bout.rival]?.notes.some((n) => !m.knows[n.behavior])) return say('pads', { b: last(c.rivals[m.bout.rival].name) });
    for (const m of c.men) if (canEnter(c, m)) return say('cup', { name: last(m.name), cup: nextCup(c).name });
    for (const m of c.men) if (!m.watched && !m.out) return say('watch', { name: last(m.name) });
    if (c.used.class !== c.week) return say('jobs');
  } else return say('spent');
  for (const m of c.men) if (m.bout && m.sharp < 32 && m.work !== 'spar') return say('rusty', { name: last(m.name) });
  return say('idle');
}

const counted = (one: string, many: string, n: number): string => (n === 1 ? one : fmt(many, { n }));
export const newsLine = (n: News): string => {
  const N = X.news as Record<string, string>; const pl = (v: number): string => (v === 0 ? X.champ.toLowerCase() : fmt(X.no, { n: v }).replace(' ', '\u00a0'));
  if (n.k === 'upset' || n.k === 'held') return fmt(N[n.k + (n.ko ? 'Ko' : '')], { a: n.a, b: n.b, place: pl(Number(n.n)) });
  if (n.k === 'won' || n.k === 'lost' || n.k === 'drew') { const d = Number(n.n); return fmt(N[n.k], { name: n.name, b: n.b, how: (T.result as unknown as Record<string, string>)[String(n.m)].toLowerCase() }) + (d > 0 ? ` ${counted(N.joined1, N.joined, d)}` : d < 0 ? ` ${counted(N.gone1, N.gone, -d)}` : ''); }
  if (n.k === 'goal') return fmt(Number(n.n) ? N.goal : N.goalFree, { what: (X.goals as Record<string, string>)[String(n.id)], n: n.n });
  if (n.k === 'books') return fmt(N.books, { n: signed(Number(n.n)) });
  if (n.k === 'strain' && n.n === 1) return fmt(N.strain1, n);
  return fmt(N[n.k] ?? '', n);
};

/** `report`: it's Monday; say what happened, then deal with whoever is at the door. */
export function gymScreen(app: App, report = false): void {
  const c = app.career!;
  if (c.nights.length) return nightScreen(app, c.nights[0]);
  if (c.stage === 'night') { app.do({ k: 'monday' }); report = true; }
  if (c.end) return endScreen(app);
  const scene = new GymScene(c, false, () => app.root.dataset.mode === 'full'); const cards = h('div', { class: 'men' }); const pips = h('span', { class: 'pips', role: 'img' }); const bubble = h('div', { class: 'win walt' });
  const menu = (id: string, text: string, key: string, open: () => void, count = 0): HTMLElement => h('button', { class: 'plain tool', id, onclick: open }, text, count ? h('i', { class: 'dot' }, String(count)) : null, h('kbd', {}, key));
  const bar = h('div', { class: 'bar' });
  const wins: Record<string, () => void> = { p: () => phoneWindow(app, () => draw()), t: () => tapesWindow(app, () => draw()), l: () => ladderWindow(app, () => draw()), c: () => jobsWindow(app, () => draw()), b: () => booksWindow(app), h: () => helpWindow(app), Escape: () => options(app) };
  const reallyEnd = (): void => { app.do({ k: 'end' }); app.sound.play('bell'); gymScreen(app, true); };
  // Ask first, if there's something he'd be sorry to leave behind.
  const end = (): void => {
    const E = X.confirm; const why: string[] = []; const short = c.money + weekNet(c);
    if (short < 0) why.push(fmt(E.short, { n: -short }));
    for (const m of c.men) if (!m.bout && !m.out && c.offers.some((o) => o.man === m.id)) why.push(fmt(E.sign, { name: m.name }));
    if (c.evenings > 0 && c.men.some((m) => !m.out)) why.push(c.evenings === 1 ? E.evening : fmt(E.evenings, { n: c.evenings }));
    if (!why.length) return reallyEnd();
    const box = modal(app, E.head, [why.map((w) => h('p', {}, w)), h('div', { class: 'row' }, h('button', { class: 'plain', onclick: () => box.remove() }, E.keep), h('button', { class: 'go', id: 'endyes', onclick: reallyEnd }, E.end))], null, false);
  };

  // Point at something, or change it, and Walt says what it does.
  let tip = ''; const speak = (): void => { const g = nextGoal(c); fill(bubble, h('button', { class: 'plain small', id: 'help', 'aria-label': T.coach.help.button, onclick: wins.h }, '?'), h('p', {}, h('b', {}, `${X.assistant} `), tip || walt(c)), g ? h('p', { class: 'goal' }, h('b', {}, `${X.goal}: `), (X.goals as Record<string, string>)[g]) : null); };
  const point = (e: Event): void => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')?.dataset.tip; if (t && t !== tip) { tip = t; speak(); } };
  cards.addEventListener('pointerover', point); cards.addEventListener('focusin', point); cards.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { tip = ''; speak(); } });
  const draw = (keep = ''): void => {
    tip = keep; scene.sync();
    pips.setAttribute('aria-label', `${X.evenings}: ${c.evenings}`); fill(pips, Array.from({ length: Math.max(C.start.evenings, c.evenings) }, (_, i) => moon(i < c.evenings)));
    const net = weekNet(c); const money = h('button', { class: `plain tool till${c.money + net < 0 ? ' low' : ''}`, id: 'books', 'aria-label': `${X.books}: $${c.money}, ${signed(net)}`, onclick: wins.b }, h('b', { class: 'cash' }, `$${c.money}`), h('small', { class: net < 0 ? 'down' : '' }, signed(net)));
    const open = (showReady(c) ? 1 : 0) + c.men.filter((m) => canEnter(c, m)).length;
    fill(bar, h('button',{class:'gym-menu', id:'gym-menu','aria-label':'Settings and main menu',onclick:wins.Escape},icon('gear')),h('h2', { class: 'wk' }, fmt(X.week, { n: c.week })), menu('phone', X.phone, 'P', wins.p, c.offers.length), menu('tapes', X.tapes, 'T', wins.t), menu('ladder', X.ladder, 'L', wins.l), menu('jobs', X.jobs, 'C', wins.c, open),
      h('span', { class: 'eves' }, h('span', { class: 'lab' }, X.evenings), pips), money, h('button', { class: 'go', id: 'end', onclick: end }, X.end));
    speak();
    const first=c.men[0];
    const winsNeeded=Math.max(0,C.open.wins-first.rec.w);
    const cup=nextCup(c);
    const team=h('section',{class:'notice'},
      h('h2',{},icon('trophy'),'Road to the title'),
      h('p',{}, c.open ? 'New boxers can join your gym.' : 'Win three bouts to recruit more boxers.'),
      h('div',{class:'win-stars'},[0,1,2].map(i=>h('span',{class:i<first.rec.w?'full':''},icon('star'))),
        h('small',{},winsNeeded?first.rec.w+' / '+C.open.wins+' wins':'Unlocked')),
      h('button',{class:'plain small',onclick:()=>jobsWindow(app,draw,'goals')},'Goals  '+c.goals.length+' / '+C.goals.length));
    const club=h('section',{class:'notice club'},
      h('h2',{},icon('ring'),'Club news'),
      h('p',{},cup.name+'  ·  '+(cup.week===c.week?'Friday':'Week '+cup.week)),
      h('p',{},c.members+' members  ·  '+c.gear.length+' upgrades'),
      h('div',{class:'two'},
        h('button',{class:'plain small',onclick:()=>jobsWindow(app,draw,'shop')},'Shop'),
        h('button',{class:'plain small',onclick:()=>jobsWindow(app,draw,'staff')},'Staff')));
    fill(cards, c.men.map(m=>card(m)), c.men.length===1?team:null, c.men.length<3?club:null);
  };
  const workNote = (m: Boxer): string => (m.work === 'spar' && !wageBill(c, m) ? X.workNote.sparFree : fmt(X.workNote[m.work], { n: C.sparCost }));
  const card = (m: Boxer): HTMLElement => {
    const r = m.bout ? c.rivals[m.bout.rival] : null; const eve = c.evenings > 0 && m.out === 0; const at = place(c, m.id, m.weight);
    const lim = C.limits[m.weight]; const over = poundsOver(m); const note = workNote(m);
    const move = (d: number): void => { app.do({ k: 'work', man: m.id, work: WORKS[(WORKS.indexOf(m.work) + d + WORKS.length) % WORKS.length] }); draw(workNote(m)); };
    return h('section', { class: 'card', style: own(m.look.trunks), 'data-man': m.id, 'aria-label': m.name },
      h('button', { class: 'id', 'data-file': m.id, onclick: () => fileWindow(app, m.id, () => draw()) }, chip(face(m.look)), h('span', {}, h('b', {}, m.name), h('small', {}, `${record(m.rec)}  ${rank(at)}`)), lim && over && !m.out ? h('em', {}, fmt(X.overBy, { n: over })) : null),
      h('p', { class: `date${m.bout?.weeks === 1 ? ' hot' : ''}` }, m.out ? (m.out === 1 ? X.out1 : fmt(X.out, { n: m.out })) : r ? `${fmt(m.bout!.weeks === 1 ? X.thisWeek : X.inWeeks, { name: last(r.name), n: m.bout!.weeks })}${m.bout!.title ? ` ${X.title}` : ''}` : X.noFight),
      canEnter(c, m) ? h('button', { class: 'plain small cup', 'data-do': 'cup', onclick: () => { if (app.do({ k: 'cup', man: m.id })) { app.sound.play('glove'); draw(); } } }, `${fmt(X.cupBtn, { cup: nextCup(c).name })} $${C.cup.fee}`) : null,
      h('p', { class: 'state' }, m.out ? '' : looks(m).map((k) => (X.looks as Record<string, string>)[k]).join(' ')),
      m.out ? null : h('div', { class: 'pager', 'data-tip': note }, h('button', { class: 'nudge', 'data-work': 'prev', 'aria-label': `${X.work} -`, onclick: () => move(-1) }, '‹'), h('b', {}, X.works[m.work]), h('button', { class: 'nudge', 'data-work': 'next', 'aria-label': `${X.work} +`, onclick: () => move(1) }, '›')),
      h('p', { class: 'evelab' }, X.eveningUse),
      h('div', { class: 'eve' },
        r ? h('button', { class: 'plain', 'data-do': 'reel', 'data-tip': X.reelTip, onclick: () => { const f = c.files[r.id]; if (f?.reels.length) tapeScreen(app, r.id, f.reels.length - 1); else if (c.evenings > 0 && (app.do({ k: 'reel', rival: r.id }) as number) >= 0) tapeScreen(app, r.id); } , disabled: c.evenings <= 0 && !c.files[r.id]?.reels.length }, X.reel) : null,
        h('button', { class: 'plain', 'data-do': 'pads', 'data-tip': X.padsTip, disabled: !eve, onclick: () => padsScreen(app, m.id) }, X.pads),
        h('button', { class: 'plain', 'data-do': 'spar', 'data-tip': X.watchTip, disabled: !eve, onclick: () => { if (app.do({ k: 'spar', man: m.id })) sparScreen(app, m.id); } }, X.watch),
        h('button', { class: 'plain', 'data-do': 'talk', 'data-tip': fmt(X.talkTip, { n: C.mealCost }), disabled: !eve || c.money < C.mealCost, onclick: () => { if (app.do({ k: 'talk', man: m.id })) { draw(); modal(app, m.name, [h('div', { class: 'row' }, chip(face(m.look)), h('p', {}, ((X.drives as Record<string, string[]>)[m.drive] && c.week % 2 ? (X.drives as Record<string, string[]>)[m.drive][(c.week >> 1) % 2] : X.talked[(m.trust + c.week) % X.talked.length])))]); } } }, X.talk)));
  };

  app.screen('gym', [], bar, bubble, cards); app.scene = scene; draw();
  app.onKey = (k, down) => {
    if (!down) return; const w = app.panel.querySelector('.modal'); if (w) { if (k === 'Escape' || (k === 'Enter' && !(document.activeElement instanceof HTMLButtonElement))) w.querySelector<HTMLElement>('.shut')?.click(); return; }
    if(k==='Escape') { wins.Escape(); return; }
    if (wins[k.toLowerCase()]) wins[k.toLowerCase()](); else if (k === 'e' || k === 'E') end(); if (k >= '1' && k <= '3' && c.men[Number(k) - 1]) fileWindow(app, c.men[Number(k) - 1].id, () => draw());
  };

  // Whoever is waiting: last week's news first, then the door.
  const door = (): void => {
    if (c.kids.length) { modal(app, '', [h('p', {}, fmt(X.walt.kids, { n: X.numbers[c.kids.length - 1] }))], () => kidsScreen(app), true, X.look); return; } if (!c.knock) return;
    const e = EVENTS.find((x) => x.id === c.knock!.id)!; const m = c.men.find((x) => x.id === c.knock!.man); if (!m) return; const say = (t: string): string => t.replace(/\{name\}/g, m.name); const text = h('p', {});
    const box = modal(app, '', [h('div', { class: 'row' }, e.when === 'gym' ? null : chip(face(m.look)), text), h('div', { class: 'two' }, (['a', 'b'] as const).map((w) => h('button', { class: 'opt', 'data-door': w, onclick: () => { const then = app.do({ k: 'door', pick: w }) as string; box.remove(); draw(); modal(app, '', [h('p', {}, then)]); } }, h('b', {}, e[w].say))))], null, false); app.type(text, say(e.text));
  };
  if (report && c.news.length) modal(app, X.report, [h('ul', { class: 'news' }, c.news.map((n) => h('li', { 'data-k': n.k }, newsLine(n))))], door, true, X.ok); else door();
}
