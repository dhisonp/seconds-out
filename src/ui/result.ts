import type { App } from '../app/app.ts';
import type { Live } from '../app/live.ts';
import { OPPONENTS } from '../sim/build.ts';
import { totals } from '../sim/engine.ts';
import { Animator, mixFrames } from '../view/animator.ts';
import T from '../../data/text.json' with { type: 'json' };
import { h } from './dom.ts';
import { clock } from './fight.ts';
import { afterScreen } from './after.ts';

const X = T.result;

export function resultScreen(app: App, live: Live): void {
  const S = app.session; const s = live.s; const r = s.result!;
  const won = r.winner === 0;
  if (won) S.wins++;
  const head = r.winner < 0 ? X.draw : won ? X.win : X.lose;
  const how = X[r.method];
  const tot = totals(s);
  const early = r.method !== 'DEC' && r.method !== 'DRAW';
  const cards = s.cards[0].length ? h('table', { class: 'cards' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), s.cards[0].map((_, i) => h('th', {}, String(i + 1))), h('th', {}, X.total))),
    h('tbody', {}, s.cards.map((c, j) => h('tr', {}, h('th', {}, `${X.judge} ${j + 1}`), c.map(([a, b]) => h('td', { class: a > b ? 'w' : a < b ? 'l' : '' }, `${a}–${b}`)), h('td', { class: 'tot' }, `${tot[j][0]}–${tot[j][1]}`))))) : h('p', { class: 'note' }, X.noCards);
  app.screen('result', [],
    h('h1', { class: `verdict ${won ? 'won' : r.winner < 0 ? '' : 'lost'}` }, head),
    h('p', { class: 'lead' }, `${how}${early ? `, ${X.round.toLowerCase()} ${r.round}, ${clock(live.setup.rounds ? r.clock : 0)}` : ''}`),
    h('p', { class: 'note' }, `${S.me.name} – ${OPPONENTS[S.opp].name}`), cards,
    h('div', { class: 'row foot' }, h('button', { class: 'go', id: 'runtape', onclick: () => afterScreen(app) }, X.tape)));
  const a = new Animator(app.builds);
  // A man who was counted out stays down. Everyone else stands and hears it.
  const pose = (i: number): 'win' | 'stand' | null => (r.winner === i ? 'win' : s.f[i as 0 | 1].act === 'out' ? null : 'stand');
  a.special = [pose(0), pose(1)];
  const st = structuredClone(s);
  st.f.forEach((f, i) => { if (a.special[i]) { f.act = 'guard'; f.hurt = 0; } f.arms = [null, null]; f.flaw = ''; });
  if (Math.hypot(st.f[0].x - st.f[1].x, st.f[0].z - st.f[1].z) < 1250) { st.f[0].x = 640; st.f[0].z = 0; st.f[1].x = -640; st.f[1].z = 0; }
  if (r.winner >= 0 && s.f[(1 - r.winner) as 0 | 1].act === 'out') {
    // Bring the winner back beside him for the picture.
    const l = st.f[(1 - r.winner) as 0 | 1]; const w = st.f[r.winner as 0 | 1]; const g = Math.hypot(w.x - l.x, w.z - l.z) || 1;
    w.x = l.x + (w.x - l.x) / g * 1300; w.z = l.z + (w.z - l.z) / g * 1300;
  }
  a.snap(st);
  let prev = a.frame(st); let cur = prev; let acc = 0; let t = 0;
  app.scene = {
    update: (dt) => { t += dt / 1000; acc += Math.min(dt, 100); while (acc >= 1000 / 60) { acc -= 1000 / 60; st.f[0].t++; st.f[1].t++; prev = cur; a.tick(st); cur = a.frame(st); } },
    frame: () => mixFrames(prev, cur, acc / (1000 / 60)),
    shot: () => ({ zoom: 1.0 + 0.04 * Math.min(1, t / 4), shake: 0, flash: 0, tape: false, time: t }),
  };
  app.stage.excite = won ? 0.7 : 0.1;
}
