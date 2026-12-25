// The truth, after the fact: what he really does, and what you did about it.
import type { App, Shown } from '../app/app.ts';
import { Clip } from '../app/clip.ts';
import { E as ENGINE } from '../sim/config.ts';
import type { Behavior, Trigger } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import { fill, fmt, h } from './dom.ts';
import { sentence } from './sheet.ts';
import { gymScreen } from './gym.ts';
import { clock } from './fight.ts';

const X = T.after;
const times = (n: number): string => (n < 3 ? X.times[n] : fmt(X.timesN, { n }));

const tally = (list: Shown[]): string => {
  if (!list.length) return X.showedNone;
  const c = list.filter((x) => x.went).length; const l = list.filter((x) => x.landed).length;
  return `${fmt(X.showed, { n: times(list.length) })} ${!c ? X.wentNone : l ? fmt(X.went, { c: times(c), l: times(l) }) : fmt(X.wentMissed, { c: times(c) })}`;
};

export function afterScreen(app: App): void {
  const S = app.session; const log = S.log!; const o = S.foe;
  app.stage.excite = 0;
  app.dress(S.me, S.foe);
  const won = log.end.result!.winner === 0;
  let clip: Clip | null = null;
  const cap = h('span', { class: 'cap' }); const when = h('span', { class: 'stamp' });

  const label = (x: Shown): string => x.f === 0 ? X.paid : x.fake && x.went ? X.baited : x.landed ? X.caught : X.missed;
  // Watching cycles through the moments worth seeing: the ones he got away with first, then the ones you caught.
  const queue = (list: Shown[]): Shown[] => {
    const cut = (x: Shown): number => (x.clock > (log.setup.roundTicks ?? ENGINE.roundTicks) - 100 ? 1 : 0);     // the bell went before you could see it
    const late = [...list].reverse().sort((a, b) => cut(a) - cut(b));
    const miss = late.filter((x) => !x.landed && !x.fake); const hit = late.filter((x) => x.landed); const bait = late.filter((x) => x.fake && x.went);
    const out: Shown[] = [];
    for (let i = 0; i < Math.max(miss.length, hit.length); i++) { if (miss[i]) out.push(miss[i]); if (hit[i]) out.push(hit[i]); if (bait[i]) out.push(bait[i]); }
    return out.slice(0, 12);
  };
  const show = (x: Shown): void => {
    clip = new Clip(log.setup, log.inputs, Math.max(100, x.t - 50), 132, app.builds);
    clip.speed = 0.5; clip.playing = true;
    cap.textContent = label(x); cap.dataset.k = x.landed && x.f === 1 ? 'hit' : 'miss';
  };

  const rows: HTMLElement[] = []; let firstQ: Shown[] | null = null;
  const row = (t: Trigger, b: Behavior, verdict: string, stat: string, list: Shown[], cls: string): void => {
    const q = queue(list); let i = q.length > 1 && !firstQ ? 1 : 0;      // the first one is already playing
    if (q.length && !firstQ) firstQ = q;
    rows.push(h('div', { class: `truth ${cls}` }, h('p', { class: 'pen' }, sentence(t, b)), h('div', {}, h('p', { class: 'verd' }, verdict), stat ? h('p', { class: 'aside' }, stat) : null),
      q.length ? h('button', { class: 'plain small', 'data-watch': b, onclick: () => { show(q[i % q.length]); i++; } }, X.watch) : null));
  };
  const his = log.shown.filter((x) => x.f === 1);
  for (const r of o.habits) {
    const list = his.filter((x) => x.trigger === r.trigger && x.behavior === r.behavior);
    const sc = app.markScore(r.trigger, r.behavior);
    const bait = list.filter((x) => x.fake).length;
    row(r.trigger, r.behavior, sc === 2 ? X.habitYes : sc === 1 ? X.habitHalf : X.habitNo,
      tally(list) + (bait ? ` ${fmt(X.bait, { b: times(bait) })}` : ''), list, sc === 2 ? 'yes' : 'no');
  }
  for (const m of S.marks) if (!app.isReal(m)) {
    const list = his.filter((x) => x.trigger === m.trigger && x.behavior === m.behavior);
    row(m.trigger, m.behavior, list.length ? fmt(X.wrong, { n: times(list.length) }) : X.wrongNever, '', list, 'wrong');
  }
  for (const w of S.flaws) {
    const list = log.shown.filter((x) => x.f === 0 && x.behavior === w.behavior); const paid = list.filter((x) => x.landed).length; if (!paid) continue;      // only what it cost him; the rest is for you to spot
    row(w.trigger, w.behavior, X.yours, `${fmt(X.yoursShowed, { n: times(list.length) })} ${fmt(X.yoursPaid, { l: times(paid) })}`, list.filter((x) => x.landed), 'mine');
  }

  const c = app.career!; const m = c.men.find((x) => x.name === S.me.name); const free = !!m && !m.bout && !c.men.some((x) => x.bout?.rival === o.id) && !c.end;
  const foot = h('div', { class: 'row foot' });
  fill(foot, !won && free ? h('button', { class: 'plain', id: 'rematch', onclick: () => { app.do({ k: 'rematch', man: m!.id, rival: o.id }); gymScreen(app); } }, X.rematch) : null, h('button', { class: 'go', id: 'togym', onclick: () => gymScreen(app) }, X.gym));

  app.screen('after', [h('div', { class: 'hud vhs' }, when), cap], h('div', { class: 'headrow' }, h('h2', {}, X.head)), h('div', { class: 'truths' }, rows), foot);
  if (firstQ) show(firstQ[0]);
  else show({ t: Math.max(120, log.end.tick - 200), f: 1, trigger: 'jab', behavior: 'dropRight', fake: false, went: false, landed: false, called: false, clock: 0 });
  // Replays pause at the end for a moment, then run again.
  let wait = 0;
  app.scene = {
    update: (dt) => { if (!clip) return; clip.update(dt); if (!clip.playing && (wait += dt) > 900) { wait = 0; clip.seek(0); clip.playing = true; } },
    frame: () => clip!.frame(), shot: () => ({ time: app.time }),
  };
  app.onFrame = () => { const w = clip?.when[Math.floor(clip.at)]; if (w) when.textContent = `${T.fight.round.toUpperCase()} ${w[0]}  ${clock(w[1], log.setup)}`; };
}
