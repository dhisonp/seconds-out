import { cheerPose } from './builder.ts';
import type { Special } from '../view/animator.ts';
import type { App } from '../app/app.ts';
import type { Payday } from '../career/night.ts';
import type { Fight } from '../sim/types.ts';
import { totals } from '../sim/engine.ts';
import { Animator } from '../view/animator.ts';
import T from '../../data/text.json' with { type: 'json' };
import { HOLD } from '../app/clip.ts';
import { fmt, h } from './dom.ts';
import { gymScreen, rank } from './gym.ts';
import { clock } from './fight.ts';
import { afterScreen } from './after.ts';

const X = T.result;

export function resultScreen(app: App, s: Fight, pay: Payday): void {
  const S = app.session; const r = s.result!;
  const won = r.winner === 0;
  const head = r.winner < 0 ? X.draw : won ? X.win : X.lose;
  const how = X[r.method];
  const tot = totals(s);
  const early = r.method !== 'DEC' && r.method !== 'DRAW';
  const cards = s.cards[0].length ? h('table', { class: 'cards' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), s.cards[0].map((_, i) => h('th', {}, String(i + 1))), h('th', {}, X.total))),
    h('tbody', {}, s.cards.map((c, j) => h('tr', {}, h('th', {}, `${X.judge} ${j + 1}`), c.map(([a, b]) => h('td', { class: a > b ? 'w' : a < b ? 'l' : '' }, `${a}–${b}`)), h('td', { class: 'tot' }, `${tot[j][0]}–${tot[j][1]}`))))) : h('p', { class: 'note' }, X.noCards);
  const counted = (one: string, many: string, n: number): string => (n === 1 ? one : fmt(many, { n }));
  const ladder = pay.champ ? X.champ : pay.lostTitle ? X.lostChamp : pay.to < pay.from ? fmt(X.up, { place: rank(pay.to) }) : pay.to > pay.from ? (rank(pay.to) === T.gym.unranked ? X.off : fmt(X.down, { place: rank(pay.to) })) : '';
  const cup = !pay.cup ? '' : pay.cup === 1 && !pay.out && won ? X.cupOn : won && pay.cup === 2 ? fmt(X.cupWon, { cup: pay.cupName }) : fmt(X.cupOut, { cup: pay.cupName });
  const lines = [cup, ladder, pay.members > 0 ? counted(X.member1, X.members, pay.members) : pay.members < 0 ? counted(X.quit1, X.quit, -pay.members) : '', pay.out ? (pay.out === 1 ? X.rest1 : fmt(X.rest, { n: pay.out })) : ''].filter(Boolean);
  const final = cup === X.cupOn;
  app.screen('result', [],
    h('h1', { class: `verdict ${won ? 'won' : r.winner < 0 ? '' : 'lost'}` }, head),
    h('p', { class: 'lead' }, `${how}${early ? `, ${X.round.toLowerCase()} ${r.round}, ${clock(r.clock, S.setup)}` : ''}`),
    h('p', { class: 'note' }, `${S.me.name} – ${S.foe.name}`), cards,
    lines.length ? h('div', { class: 'win' }, lines.map((l) => h('p', {}, l))) : null,
    h('div', { class: 'row foot' }, h('button', { class: 'plain', id: 'togym', onclick: () => gymScreen(app) }, final ? X.toFinal : T.after.gym), h('button', { class: 'go', id: 'runtape', onclick: () => afterScreen(app) }, X.tape)));
  const a = new Animator(app.builds);
  // A man who was counted out stays down. Everyone else stands and hears it.
  const pose = (i: number): Special => (r.winner === i ? (i === 0 ? cheerPose(S.me.cheer ?? '') : 'win') : s.f[i as 0 | 1].act === 'out' ? null : 'stand');
  a.special = [pose(0), pose(1)]; a.pair = true;
  const st = structuredClone(s);
  st.f.forEach((f, i) => { if (a.special[i]) { f.act = 'guard'; f.hurt = 0; } f.arms = [null, null]; f.flaw = ''; });
  if (Math.hypot(st.f[0].x - st.f[1].x, st.f[0].z - st.f[1].z) < 1250) { st.f[0].x = 640; st.f[0].z = 0; st.f[1].x = -640; st.f[1].z = 0; }
  if (r.winner >= 0 && s.f[(1 - r.winner) as 0 | 1].act === 'out') {
    // Bring the winner back beside him for the picture.
    const l = st.f[(1 - r.winner) as 0 | 1]; const w = st.f[r.winner as 0 | 1]; const g = Math.hypot(w.x - l.x, w.z - l.z) || 1;
    w.x = l.x + (w.x - l.x) / g * 1300; w.z = l.z + (w.z - l.z) / g * 1300;
  }
  a.snap(st);
  let cur = a.frame(st); let acc = 0; let t = 0; let n = 0;
  app.scene = {
    update: (dt) => { t += dt / 1000; acc += Math.min(dt, 100); while (acc >= 1000 / 60) { acc -= 1000 / 60; st.f[0].t++; st.f[1].t++; a.tick(st); if (++n % HOLD === 0) cur = a.frame(st); } },
    frame: () => cur, shot: () => ({ time: t, level:pay.champ||pay.lostTitle?5:pay.cup?2:1, result:true }),
  };
  app.stage.excite = won ? 0.7 : 0.1;
}
