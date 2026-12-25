// You stayed home. The fight comes to you a round at a time, the way it did for most people.
import type { App, FightLog } from '../app/app.ts';
import { GymScene } from '../app/gym.ts';
import { replay } from '../sim/engine.ts';
import type { Ev, Fight } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { fmt, h } from './dom.ts';
import { last } from './gym.ts';

const X = T.radio;
/** What the man at the microphone would say, from what happened. He never explains a habit. */
export function broadcast(log: FightLog, where: string, me: string, him: string, about: string[] = []): string[] {
  const [hello, ...rest] = X.open.map((t) => fmt(t, { place: where.replace(/^(A|An|The) /, (a) => a.toLowerCase()), me, him })); const o: string[] = [hello, ...about, ...rest]; const v = { me, him }; let pts = [0, 0]; let kd = [0, 0]; let found = 0; let round = 1; let pick = 0; const down: { who: number; at: number }[] = []; let swell = 0;
  const say = (l: string[]): string => fmt(l[pick++ % l.length], v); pick = log.setup.seed % 3;
  const bell = (): string => { const a = pts[0] + kd[0] * 60; const b = pts[1] + kd[1] * 60; return a > b * 1.18 ? say(X.mine) : b > a * 1.18 ? say(X.his) : say(X.even); };
  const close = (s: Fight): void => { o.push(`${fmt(X.round, { n: round })} ${bell()}`); if (found > 1) o.push(fmt(X.found, v)); found = 0; for (const [i, t] of [[0, X.swell], [1, X.swellHim]] as const) if (Math.max(s.f[i].swellL, s.f[i].swellR) > 62 && !(swell & (1 << i))) { swell |= 1 << i; o.push(fmt(t, v)); } pts = [0, 0]; kd = [0, 0]; round++; };
  replay(log.setup, log.inputs, 60000, (s, ev: Ev[]) => {
    for (const e of ev) {
      if (e.k === 'land') { pts[e.f] += e.clean ? 24 : 10; if (e.f === 0 && e.ans && e.clean) found++; }
      if (e.k === 'kd') { kd[1 - e.f]++; down.push({ who: e.f, at: 0 }); }
      if (e.k === 'up') o.push(fmt(X.down, { x: e.f ? him : me, n: s.count?.n ?? 8 }));
      if (e.k === 'roundEnd') close(s);
      if (e.k === 'end') { if (e.method === 'KO') o.push(fmt(X.downOut, { x: e.winner ? me : him })); if (e.method === 'TKO') o.push(fmt(X.stopped, { n: s.round })); if (e.method === 'CUT') o.push(X.cut); if (e.method === 'DEC' || e.method === 'DRAW') o.push(X.cards); o.push(fmt(e.winner < 0 ? X.drew : e.winner ? X.lost : X.won, v)); }
    }
  });
  return o;
}

export function radioScreen(app: App, log: FightLog, where: string): void {
  const S = app.session; const about = [S.me.home && app.career ? fmt(X.from, { me: last(S.me.name), gym: app.career.gym, home: S.me.home }) : '', S.me.nick ? fmt(X.nick, { nick: S.me.nick }) : ''].filter(Boolean);
  const lines = broadcast(log, where, last(S.me.name), last(S.foe.name), about); const list = h('div', { class: 'lines', 'aria-live': 'polite' }); let n = 0; let wait = 300;
  const done = h('button', { class: 'go', id: 'off', onclick: () => S.over(log) }, X.next); const skip = h('button', { class: 'plain', id: 'skip', onclick: () => { while (n < lines.length) add(true); [...list.children].forEach((p, i) => { p.textContent = lines[i]; }); } }, X.skip);
  const add = (all = false): void => { const p = h('p', {}); list.append(p); if (all) p.textContent = lines[n]; else app.type(p, lines[n]); wait = 1300 + lines[n].length * 1000 / look.fx.letters; n++; list.scrollTop = 1e6; if (n === lines.length) { skip.replaceWith(done); app.sound.play('bell'); } };
  app.screen('radio', [], h('div', { class: 'sheetwin onair' }, h('div', { class: 'headrow' }, h('h2', {}, X.head)), list, h('div', { class: 'row' }, skip))); app.scene = new GymScene(app.career!, true, () => false);
  app.onFrame = (dt) => { if (n < lines.length && (wait -= dt) <= 0) add(); }; app.onKey = (k, down) => { if (down && k === 'Enter') (n < lines.length ? skip : done).click(); };
}
