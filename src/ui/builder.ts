// Making your first boxer: who he is, what he looks like, what he wears and how he boxes.
import type { App } from '../app/app.ts';
import { Shadow, type Beat } from '../app/scenes.ts';
import { newCareer } from '../career/week.ts';
import { BUILDER, CAMP, HABITS } from '../sim/config.ts';
import type { Look, MyFighter } from '../sim/build.ts';
import type { Stat, WeightId } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { chip, face } from '../view/badge.ts';
import { drawCorner } from '../view/portrait.ts';
import { web } from '../view/px.ts';
import { fill, fmt, h } from './dom.ts';
import { gymScreen } from './gym.ts';
import { spread } from './pads.ts';
import { titleScreen } from './title.ts';

const B = T.builder; const O = BUILDER.options;
const TABS = ['who', 'face', 'body', 'kit', 'style', 'train', 'card'] as const;
type Tab = (typeof TABS)[number];
type View = 'move' | 'close' | 'back';
const WEIGHTS: WeightId[] = ['light', 'middle', 'heavy'];
const ramps = look.ramps as Record<string, string[]>;
const word = (o: unknown, k: string): string => (o as Record<string, string>)[k] ?? k;
/** Only what the lettering can draw. */
export const clean = (s: string, max: number): string => s.replace(/[^A-Za-z0-9 '’.\-]/g, '').slice(0, max);

export function builderScreen(app: App): void {
  const stats = BUILDER.stats as Stat[]; const P = BUILDER.preset as unknown as MyFighter;
  const any = <X>(l: readonly X[]): X => l[app.roll(l.length)];
  const flawPick = [0, 1, 2, 3, 4, 5, 6, 7];
  const who = { first: any(BUILDER.names_first), last: any(BUILDER.names_last), nick: '', gym: any(T.gyms), age: P.age!, home: any(BUILDER.homes), job: P.job!, drive: P.drive!, temper: P.temper! };
  const lk: Look = { ...P.look };
  const box = { weight: 'middle' as WeightId, style: P.style!, combo: P.combo!, cheer: P.cheer!, flaw: -1, pts: Object.fromEntries(stats.map((s) => [s, 2])) as Record<Stat, number> };
  const budget = (): number => BUILDER.points + (box.flaw >= 0 ? BUILDER.flawPoints : 0);
  const left = (): number => budget() - stats.reduce((a, s) => a + box.pts[s], 0);
  const name = (): string => `${who.first.trim()} ${who.last.trim()}`.trim() || P.name;
  const me = (): MyFighter => ({
    name: name(), nick: who.nick.trim(), age: who.age, home: who.home, job: who.job, drive: who.drive, temper: who.temper, style: box.style, combo: box.combo, cheer: box.cheer, weight: box.weight, points: { ...box.pts },
    flaw: box.flaw >= 0 ? { trigger: HABITS.table[box.flaw].trigger, behavior: HABITS.table[box.flaw].behavior } : null, look: { ...lk }, chinSeed: app.newSeed(),
  });

  let tab: Tab = 'who'; let view: View = 'move'; let scene: Shadow; let t = 0;
  const head = h('div', { class: 'headrow' }); const tabs = h('div', { class: 'seg steps', role: 'tablist' }); const body = h('div', { class: 'body' }); const foot = h('div', { class: 'row foot' }); const views = h('div', { class: 'seg views', role: 'radiogroup' });

  /** Put what's been chosen into the picture. */
  const dress = (): void => { const m = me(); app.dress(m, m); scene = new Shadow(app.builds); show(); };
  const show = (): void => {
    app.stage.hideOpp = true;
    app.scene = {
      update: (dt) => { t += dt / 1000; scene.update(dt); },
      frame: () => scene.frame(),
      shot: () => (view === 'close' ? { time: t, paint: (p) => drawCorner(p, scene.frame().f[0], lk, t) } : { ...scene.shot(), back: view === 'back' }),
    };
  };
  const look_ = (): void => fill(views, (['move', 'close', 'back'] as View[]).map((v) => h('button', { role: 'radio', 'aria-checked': String(v === view), 'data-view': v, onclick: () => { view = v; look_(); } }, B.views[v])));

  // ---- the parts the tabs are made of
  const field = (label: string, ...kids: (Node | null)[]): HTMLElement => h('div', { class: 'field' }, h('span', { class: 'lab' }, label), ...kids);
  const pager = (label: string, id: string, value: string, by: (d: number) => void): HTMLElement => field(label, h('div', { class: 'turns', 'data-field': id },
    h('button', { class: 'nudge', 'aria-label': `${label} -`, onclick: () => { by(-1); draw(); } }, '‹'), h('b', {}, value), h('button', { class: 'nudge', 'aria-label': `${label} +`, onclick: () => { by(1); draw(); } }, '›')));
  const step = <X>(l: readonly X[], v: X, d: number): X => l[(l.indexOf(v) + d + l.length) % l.length];
  const seg = (label: string, id: string, options: [string, string][], value: string, set: (v: string) => void): HTMLElement => field(label, h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label, 'data-field': id },
    options.map(([v, text]) => h('button', { role: 'radio', 'aria-checked': String(v === value), 'data-v': v, onclick: () => { set(v); draw(); } }, text))));
  const colours = (label: string, id: string, list: string[], value: string, set: (v: string) => void): HTMLElement => field(label, h('div', { class: 'colours', role: 'radiogroup', 'aria-label': label, 'data-field': id },
    list.map((v) => h('button', { role: 'radio', 'aria-checked': String(v === value), 'aria-label': word(B.colors, v), 'data-tip': word(B.colors, v), 'data-v': v, style: `background:${web(ramps[v === 'black' && id === 'hairColor' ? 'jet' : v][2])}`, onclick: () => { set(v); dress(); draw(); } }))));
  const faces = (label: string, id: string, list: string[], value: string, names: unknown, set: (v: string) => void, as: (v: string) => Look): HTMLElement => field(label, h('div', { class: 'faces', role: 'radiogroup', 'aria-label': label, 'data-field': id },
    list.map((v) => h('button', { role: 'radio', 'aria-checked': String(v === value), 'aria-label': word(names, v || 'none'), 'data-tip': word(names, v || 'none'), 'data-v': v, onclick: () => { set(v); dress(); draw(); } }, chip(face(as(v)))))));
  const text = (id: 'first' | 'last' | 'nick' | 'gym', label: string, hint: string): HTMLInputElement => {
    const e = h('input', { class: 'text', id: `in-${id}`, 'aria-label': label, placeholder: hint, maxlength: BUILDER.nameMax[id], autocomplete: 'off', spellcheck: 'false' });
    e.value = who[id];
    e.addEventListener('input', () => { who[id] = clean(e.value, BUILDER.nameMax[id]); if (e.value !== who[id]) e.value = who[id]; });
    e.addEventListener('focus', () => e.select());
    return e;
  };
  const another = (id: string, label: string, roll: () => void): HTMLElement => h('button', { class: 'nudge', id: `more-${id}`, 'aria-label': fmt(B.another, { x: label }), 'data-tip': fmt(B.another, { x: label }), onclick: () => { roll(); draw(); } }, '›');

  const pages: Record<Tab, () => (Node | null)[]> = {
    who: () => [
      field(B.name, h('div', { class: 'two' }, text('first', B.first, B.first), text('last', B.last, B.last))),
      field(B.nick, h('div', { class: 'with' }, text('nick', B.nick, B.nickNone), another('nick', B.nick, () => { who.nick = step(BUILDER.nicks, who.nick, 1); }))),
      field(B.gym, h('div', { class: 'with' }, text('gym', B.gym, T.gyms[0]), another('gym', B.gym, () => { who.gym = step(T.gyms, who.gym, 1); }))),
      pager(B.age, 'age', String(who.age), (d) => { const [a, z] = BUILDER.ages; who.age = who.age + d > z ? a : who.age + d < a ? z : who.age + d; }),
      pager(B.home, 'home', who.home, (d) => { who.home = step(BUILDER.homes, who.home, d); }),
      pager(B.job, 'job', word(B.jobs, who.job), (d) => { who.job = step(Object.keys(BUILDER.jobs), who.job, d); }),
      h('p', { class: 'note' }, word(B.jobNote, who.job)),
      pager(B.drive, 'drive', word(B.drives, who.drive), (d) => { who.drive = step(BUILDER.drives, who.drive, d); }),
      seg(B.temper, 'temper', BUILDER.tempers.map((v) => [v, word(B.tempers, v)]), who.temper, (v) => { who.temper = v; }),
      h('p', { class: 'note' }, word(B.temperNote, who.temper)),
    ],
    face: () => [
      colours(B.skin, 'skin', O.skin, lk.skin, (v) => { lk.skin = v; }),
      faces(B.hair, 'hair', O.hair, lk.hair, B.hairs, (v) => { lk.hair = v; }, (v) => ({ ...lk, hair: v })),
      colours(B.hairColor, 'hairColor', O.hairColor, lk.hairColor, (v) => { lk.hairColor = v; }),
      faces(B.beard, 'beard', O.beard, lk.beard, B.beards, (v) => { lk.beard = v; }, (v) => ({ ...lk, beard: v })),
      seg(B.brows, 'brows', O.brows.map((v) => [v, word(B.browNames, v)]), lk.brows!, (v) => { lk.brows = v; dress(); }),
      seg(B.nose, 'nose', O.nose.map((v) => [v, word(B.noses, v)]), lk.nose!, (v) => { lk.nose = v; dress(); }),
      seg(B.mark, 'mark', O.mark.map((v) => [v, word(B.marks, v)]), lk.mark!, (v) => { lk.mark = v; dress(); }),
    ],
    body: () => [
      seg(B.weight, 'weight', WEIGHTS.map((v) => [v, B.short[v]]), box.weight, (v) => { box.weight = v as WeightId; dress(); }),
      h('p', { class: 'note' }, B.weights[box.weight]),
      seg(B.height, 'height', O.height.map((v) => [v, word(B.heights, v)]), lk.height!, (v) => { lk.height = v; dress(); }),
      seg(B.arms, 'arms', O.arms.map((v) => [v, word(B.armsNames, v)]), lk.arms!, (v) => { lk.arms = v; dress(); }),
      seg(B.build, 'build', O.build.map((v) => [v, word(B.builds, v)]), lk.build, (v) => { lk.build = v; dress(); }),
      h('p', { class: 'win' }, B.bodyNote),
    ],
    kit: () => [
      colours(B.trunks, 'trunks', O.color, lk.trunks, (v) => { lk.trunks = v; }),
      colours(B.trim, 'trim', O.color, lk.trim, (v) => { lk.trim = v; }),
      seg(B.cut, 'cut', O.cut.map((v) => [v, word(B.cuts, v)]), lk.cut!, (v) => { lk.cut = v; dress(); }),
      colours(B.vest, 'vest', O.color, lk.vest!, (v) => { lk.vest = v; }),
      colours(B.vestTrim, 'vestTrim', O.color, lk.vestTrim!, (v) => { lk.vestTrim = v; }),
      colours(B.gloves, 'gloves', O.color, lk.gloves, (v) => { lk.gloves = v; }),
      colours(B.boots, 'boots', O.boots, lk.boots, (v) => { lk.boots = v; }),
      colours(B.guard, 'guard', O.color, lk.guard!, (v) => { lk.guard = v; }),
    ],
    style: () => [
      h('p', { class: 'lab' }, B.style),
      h('div', { class: 'cards', role: 'radiogroup', 'data-field': 'style' }, Object.keys(BUILDER.styles).map((v) => h('button', { class: 'line', role: 'radio', 'aria-checked': String(v === box.style), 'data-v': v, onclick: () => { box.style = v; draw(); } }, h('b', {}, word(B.styles, v)), h('small', {}, word(B.styleNote, v))))),
      h('p', { class: 'lab' }, B.combo),
      h('div', { class: 'cards', role: 'radiogroup', 'data-field': 'combo' }, CAMP.combos.map((k) => h('button', { class: 'line', role: 'radio', 'aria-checked': String(k.id === box.combo), 'data-v': k.id, onclick: () => { box.combo = k.id; view = 'move'; look_(); dress(); scene.routine(spread(k.punches)); draw(); } }, h('b', {}, k.text), h('small', {}, k.name)))),
      h('p', { class: 'lab' }, B.cheer),
      h('div', { class: 'seg', role: 'radiogroup', 'data-field': 'cheer' }, BUILDER.cheers.map((v) => h('button', { role: 'radio', 'aria-checked': String(v === box.cheer), 'data-v': v, onclick: () => { box.cheer = v; view = 'move'; look_(); dress(); scene.pose(cheerPose(v)); draw(); } }, word(B.cheers, v)))),
    ],
    train: () => [
      h('p', { class: 'spend', 'aria-live': 'polite' }, h('b', {}, String(left())), ` ${B.left}`),
      h('div', { class: 'bars' }, stats.map((s) => h('div', { class: 'stat', 'data-stat': s }, h('span', { class: 'lab' }, B.stats[s], h('small', {}, B.statNote[s])),
        h('button', { class: 'nudge', 'aria-label': `${B.stats[s]} -`, disabled: box.pts[s] === 0, onclick: () => { box.pts[s]--; draw(); } }, '−'),
        h('span', { class: 'pips', 'aria-label': String(box.pts[s]) }, Array.from({ length: BUILDER.maxPer }, (_, i) => h('i', { class: i < box.pts[s] ? 'on' : '' }))),
        h('button', { class: 'nudge', 'aria-label': `${B.stats[s]} +`, disabled: left() <= 0 || box.pts[s] >= BUILDER.maxPer, onclick: () => { box.pts[s]++; draw(); } }, '+')))),
      pager(B.flaw, 'flaw', box.flaw < 0 ? B.flawNone : HABITS.behaviors[HABITS.table[box.flaw].behavior].mark, (d) => { box.flaw = step([-1, ...flawPick], box.flaw, d); trim(); }),
      h('p', { class: 'win' }, box.flaw < 0 ? B.flawNoneNote : h('b', {}, `${HABITS.triggers[HABITS.table[box.flaw].trigger].mark} ${HABITS.behaviors[HABITS.table[box.flaw].behavior].mark}. `), box.flaw < 0 ? null : B.flawNote),
    ],
    card: () => {
      const C = B.card; const m = me(); const combo = CAMP.combos.find((k) => k.id === box.combo)!;
      return [h('div', { class: 'win poster' },
        h('p', { class: 'big' }, m.name), m.nick ? h('p', { class: 'nick' }, `“${m.nick}”`) : null,
        h('p', {}, fmt(C.record, { weight: B.short[box.weight].toLowerCase() })),
        h('p', {}, fmt(C.sub, { age: who.age, home: who.home })), h('p', {}, fmt(C.job, { job: word(B.jobs, who.job), drive: word(B.drives, who.drive) })),
        h('p', {}, fmt(C.style, { style: word(B.styles, box.style), combo: combo.text })),
        h('p', {}, box.flaw < 0 ? C.flawNone : fmt(C.flaw, { x: HABITS.behaviors[HABITS.table[box.flaw].behavior].mark })),
        h('p', { class: 'lab' }, fmt(C.gym, { gym: who.gym.trim() || T.gyms[0] })), h('p', { class: 'aside' }, C.chin))];
    },
  };

  const go = (to: Tab): void => { tab = to; view = to === 'face' || to === 'card' ? 'close' : 'move'; dress(); look_(); draw(); body.scrollTop = 0; app.panel.scrollTop = 0; };
  const draw = (): void => {
    app.root.dataset.tab = tab; app.root.dataset.step = tab === 'train' ? '2' : ''; app.fit();
    fill(head, h('h2', {}, B.heads[tab]), h('button', { class: 'plain small', id: 'surprise', onclick: surprise }, B.surprise));
    fill(tabs, TABS.slice(0, -1).map((k) => h('button', { role: 'tab', 'aria-checked': String(k === tab), 'aria-selected': String(k === tab), 'data-tab': k, onclick: () => go(k) }, B.tabs[k as keyof typeof B.tabs])));
    tabs.hidden = tab === 'card';
    fill(body, pages[tab]());
    const i = TABS.indexOf(tab);
    fill(foot, h('button', { class: 'plain', id: 'prev', onclick: () => { if (i === 0) titleScreen(app); else go(TABS[i - 1]); } }, B.back),
      tab === 'card' ? (left() ? h('button', { class: 'go', id: 'spend', onclick: () => go('train') }, `${left()} ${B.left}`) : h('button', { class: 'go', id: 'sign', onclick: sign }, B.done))
        : h('button', { class: 'go', id: 'next', onclick: () => go(TABS[i + 1]) }, tab === 'train' ? B.meet : B.next));
  };
  // Dropping a flaw takes its points back, from whatever he has most of.
  const trim = (): void => { while (left() < 0) { const k = stats.reduce((a, s) => (box.pts[s] > box.pts[a] ? s : a), stats[0]); box.pts[k]--; } };
  const surprise = (): void => {
    Object.assign(who, { first: any(BUILDER.names_first), last: any(BUILDER.names_last), nick: any(BUILDER.nicks), gym: any(T.gyms), age: BUILDER.ages[0] + app.roll(BUILDER.ages[1] - BUILDER.ages[0] - 3), home: any(BUILDER.homes), job: any(Object.keys(BUILDER.jobs)), drive: any(BUILDER.drives), temper: any(BUILDER.tempers) });
    Object.assign(lk, { skin: any(O.skin), hair: any(O.hair), hairColor: any(O.hairColor), beard: app.roll(2) ? '' : any(O.beard), brows: any(O.brows), nose: any(O.nose), mark: app.roll(2) ? 'none' : any(O.mark), height: any(O.height), arms: any(O.arms), build: any(O.build), cut: any(O.cut), boots: any(O.boots) });
    const main = any(O.color); const second = any(O.color.filter((v) => v !== main));
    Object.assign(lk, { trunks: main, trim: second, vest: main, vestTrim: second, gloves: any(O.color), guard: any(O.color) });
    box.weight = any(WEIGHTS); box.style = any(Object.keys(BUILDER.styles)); box.combo = any(CAMP.combos).id; box.cheer = any(BUILDER.cheers); box.flaw = app.roll(3) ? app.roll(8) : -1;
    for (const s of stats) box.pts[s] = 0;
    while (left() > 0) { const s = any(stats); if (box.pts[s] < 4) box.pts[s]++; }
    dress(); draw();
  };
  const sign = (): void => { app.career = newCareer(app.newSeed(), who.gym.trim() || T.gyms[0], me(), true); app.save(); gymScreen(app); };
  app.screen('builder', [views], head, tabs, body, foot);
  go('who');
}
export const cheerPose = (cheer: string): 'win' | 'winOne' | 'winKnee' => (cheer === 'one' ? 'winOne' : cheer === 'knee' ? 'winKnee' : 'win');
export type { Beat };
