import { Recorder, type App } from '../app/app.ts';
import { Live } from '../app/live.ts';
import { Stool } from '../app/scenes.ts';
import { CALLS, CAMP, CORNER, E, HABITS } from '../sim/config.ts';
import type { CallSpec, Ev, Fight, FightSetup, PlanId, ToneId } from '../sim/types.ts';
import T from '../../data/text.json' with { type: 'json' };
import look from '../../data/look.json' with { type: 'json' };
import { measure } from '../view/letters.ts';
import { chip, glove } from '../view/badge.ts';
import { fill, h } from './dom.ts';
import { habitSheet } from './sheet.ts';
import { last, own } from './gym.ts';
import { icon } from './icons.ts';
import { waltCorner } from '../career/night.ts';

const X = T.fight;
const callText = (c: CallSpec): string => c.kind === 'answer' ? HABITS.behaviors[c.behavior].call : c.kind === 'combo' ? CAMP.combos.find((k) => k.id === c.combo)!.text : '';
export const clock = (ticks: number, setup?: FightSetup): string => {
  const len = setup?.roundTicks ?? E.roundTicks; const left = Math.max(0, Math.ceil((len - ticks) * (setup?.clockSeconds ?? E.clockSeconds) / len));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};
/** A long name needs the room more than the glove does. */
const mitt = (name: string, gloves: string, cls = ''): Node | null => (measure('bill', last(name).toUpperCase()) > look.layout.name ? null : chip(glove(gloves), cls));

export function fightScreen(app: App): void {
  const S = app.session;
  const live = new Live(S.setup, app.dress(S.me, S.foe), app.sound, app.calm);
  const rec = new Recorder();
  live.running = false; live.speed = app.pace;
  (app as unknown as { live: Live }).live = live;
  const time = h('b', {}); const rnd = h('span', {});
  const shout = h('div', { class: 'shout', 'aria-live': 'assertive' });
  const big = h('div', { class: 'count', 'aria-live': 'assertive' });
  const hud = h('div', { class: 'hud bout' }, h('span', { class: 'nm', style: own(S.foe.look.trunks) }, mitt(S.foe.name, S.foe.look.gloves), last(S.foe.name)), h('span', { class: 'ck' }, rnd, time), h('span', { class: 'nm r', style: own(S.me.look.trunks) }, last(S.me.name), mitt(S.me.name, S.me.look.gloves, 'flip')));
  const keys: Record<string, () => void> = {};
  const loud = (t: string): void => { big.textContent = t; big.dataset.long = t.length > 7 ? '1' : ''; };
  let shoutT = 0; let towel = 0; let ending = -1; let stool: Stool | null = null; let lastSync = '';
  const grid = h('div', { class: 'calls' });
  const btns = new Map<string, HTMLElement>();
  const say = (t: string): void => { shout.textContent = t; shout.classList.remove('on'); void shout.offsetWidth; shout.classList.add('on'); shoutT = 950; };

  const press = (id: string, text: string): void => {
    if (!live.running || live.s.phase !== 'fight') return;
    live.send({ k: 'call', id });
    say(text);
  };
  const drawCalls = (): void => {
    btns.clear();
    const mk = (id: string, text: string, key: string, cls: string): HTMLElement => {
      keys[key] = () => press(id, text);
      const b = h('button', { class: `call ${cls}`, 'data-call': id, onpointerdown: (e: Event) => { e.preventDefault(); press(id, text); }, onkeydown: (e: Event) => { const k = (e as KeyboardEvent).key; if (k === 'Enter' || k === ' ') { e.preventDefault(); press(id, text); } } }, h('span', {}, text), h('kbd', {}, key), h('i', {}));
      btns.set(id, b); return b;
    };
    fill(grid, CALLS.general.map((c) => mk(c.id, c.text, c.key, '')),
      [0, 1].map((n) => { const c = live.s.calls[n]; return c ? mk(c.id, callText(c), CALLS.campKeys[n], 'drill') : h('div', { class: 'call none' }, h('span', {}, X.empty)); }));
  };

  // The towel needs a full second's hold.
  const bar = h('i', {});
  const towelBtn = h('button', { class: 'towel', id: 'towel', onpointerdown: () => { towel = 1; }, onpointerup: () => { towel = 0; }, onpointerleave: () => { towel = 0; }, onpointercancel: () => { towel = 0; }, oncontextmenu: (e: Event) => e.preventDefault() }, h('span', {}, X.towel), bar);
  let held = 0;

  // How fast to watch, and how much of it.
  const speeds = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': X.speed });
  const drawPace = (): void => fill(speeds, [1, 2, 4].map((n) => h('button', { role: 'radio', 'aria-checked': String(n === app.pace), 'data-speed': String(n), onclick: () => { app.pace = live.speed = n; drawPace(); } }, `${n}×`)));
  const toBell = (): void => { if (!live.running || live.s.phase !== 'fight') return; live.skip((s) => s.phase !== 'fight'); big.classList.remove('on'); };
  let sure = 0;
  const theEnd = (): void => {
    if (!sure) { sure = 2500; ends.forEach((b) => { b.textContent = X.sure; }); return; }
    live.running = true; live.skip(() => false, waltCorner); ending = -1; finish();
  };
  const ends: HTMLElement[] = [];
  const endBtn = (cls: string): HTMLElement => { const b = h('button', { class: cls, 'data-skip': 'end', onclick: theEnd }, X.toEnd); ends.push(b); return b; };
  const stop = h('button',{class:'plain small stop',id:'stop-fight','aria-label':'Pause',onclick:()=>pause()},icon('pause'));
  const pace = h('div', { class: 'pace' }, stop, speeds, h('button', { class: 'plain small', 'data-skip': 'bell', onclick: toBell }, X.toBell), endBtn('plain small'));
  drawPace();

  const finish = (): void => {
    S.over({ setup: live.setup, inputs: live.inputs, end: structuredClone(live.s), shown: rec.shown, triggers: rec.triggers });
  };

  const onEvents = (ev: Ev[], s: Fight): void => {
    rec.take(ev, s, s.calls);
    for (const e of ev) {
      if (e.k === 'kd') { loud(X.down); big.classList.add('on'); }
      if (e.k === 'count') loud(X.count[e.n - 1]);
      if (e.k === 'end') { ending = 0; const word = (X.over as Record<string, string>)[e.method]; if (word) loud(word); big.classList.toggle('on', !!word || e.method === 'KO'); }
      if (e.k === 'roundEnd' && s.phase === 'corner') corner();
      if (e.k === 'cornerEnd') { stool = null; ring(); }
    }
    if (s.phase === 'fight') big.classList.remove('on');
  };
  live.onEvents = onEvents;

  const ring = (): void => {
    for (const k of Object.keys(keys)) delete keys[k];
    app.screen('fight', [hud, shout, big, pace], grid, towelBtn);
    drawCalls();
    app.scene = live; app.onFrame = frame; app.onKey = key;
    app.onBlur = pause;
    stop.disabled=!live.running;
  };

  const pause = ():void => {
    if (!live.running || live.s.phase==='over' || app.demo) return;
    towel=0;
    live.running=false;
    const resume = ():void => {
      curtain.remove();
      pace.inert=false; app.panel.inert=false;
      app.onKey=key;
      live.running=true;
    };
    const go=h('button',{class:'go',id:'resume-fight',onclick:resume},'Resume');
    const sound=h('button',{class:'plain',onclick:()=>{sound.textContent=app.sound.toggle()?'Mute':'Sound on';}},app.sound.on?'Mute':'Sound on');
    const curtain=h('div',{class:'modal',role:'dialog','aria-label':'Fight paused'},
      h('div',{class:'sheetwin'},h('h2',{},'Paused'),h('p',{},S.me.name+'  vs.  '+S.foe.name),h('div',{class:'row'},go,sound)));
    app.root.append(curtain);
    pace.inert=true; app.panel.inert=true;
    go.focus();
    app.onKey=(k,down)=>{ if(down && (k==='Escape'||k.toLowerCase()==='p')) resume(); };
  };

  const frame = (dt: number): void => {
    const s = live.s;
    app.stage.excite = live.excite;
    const sig = `${s.round}|${clock(s.clock, live.setup)}`;
    if (sig !== lastSync) { lastSync = sig; rnd.textContent = `${X.round} ${s.round}`; time.textContent = clock(s.clock, live.setup); }
    if (shoutT > 0 && (shoutT -= dt) <= 0) shout.classList.remove('on');
    if (sure > 0 && (sure -= dt) <= 0) { sure = 0; ends.forEach((b) => { b.textContent = X.toEnd; }); }
    const c = s.coach;
    for (const [id, b] of btns) {
      const pend = c.pend?.id === id; const pr = c.primed?.id === id ? c.primed : null;
      const cl = pend ? 'pend' : pr ? 'primed' : '';
      if (b.dataset.s !== cl) b.dataset.s = cl;
      (b.lastChild as HTMLElement).style.transform = `scaleX(${pr ? Math.max(0, (pr.until - s.tick) / CALLS.primed).toFixed(3) : 0})`;
    }
    held = towel ? held + dt : 0;
    bar.style.transform = `scaleX(${Math.min(1, held / 1000).toFixed(3)})`;
    if (held >= 1000 && live.running && s.phase !== 'over') { towel = 0; held = 0; live.send({ k: 'towel' }); }
    if (ending >= 0 && (ending += dt) > (s.result?.method === 'KO' || s.result?.method === 'TKO' ? 3000 : 1300)) { ending = -1; finish(); }
  };
  const key = (k: string, down: boolean): void => {
    if (down && (k==='Escape'||k.toLowerCase()==='p')) pause();
    else if (k === 't' || k === 'T') towel = down ? 1 : 0;
    else if (down && (k === 'f' || k === 'F')) { app.pace = live.speed = app.pace === 4 ? 1 : app.pace * 2; drawPace(); }
    else if (down && (k === 'b' || k === 'B')) toBell();
    else if (down && keys[k]) keys[k]();
    else if (down && k === 'Enter' && !live.running) app.panel.querySelector<HTMLElement>('#bell')?.click();
  };

  // ---------------------------------------------------------------- one minute in the corner
  const corner = (): void => {
    const s = live.s;
    stool = new Stool(s, app.builds);
    const X2 = T.corner;
    const count = h('b', { class: 'sixty' }); const leftNote = h('small', {});
    const acts = h('div', { class: 'acts' }); const tones = h('div', { class: 'seg' }); const said = h('p', { class: 'win said', 'aria-live': 'polite' });
    let picking = false;
    const act = (f: () => void): void => { f(); app.sound.play('breath', 1.4); };
    const spent = (n: number): string => (n ? ' spent' : '');
    let used = 0; const done = new Set<string>();
    const draw = (): void => {
      const n = CORNER.actions - used;
      leftNote.textContent = X2.left[n];
      const me = live.s.f[0];
      const btn = (id: string, text: string, f: () => void): HTMLElement => h('button', { class: `opt${spent(done.has(id) ? 1 : 0)}`, 'data-act': id, disabled: n <= 0 || done.has(id), onclick: () => act(f) }, h('b', {}, text));
      if (picking) {
        fill(acts, (['pressure', 'box', 'body'] as PlanId[]).map((p) => h('button', { class: 'opt', disabled: live.s.plan === p, onclick: () => { picking = false; used++; done.add('plan'); live.send({ k: 'corner', act: 'plan', plan: p }); draw(); } }, h('b', {}, X2.plans[p]), live.s.plan === p ? h('span', {}, X2.planNow) : null)));
        return;
      }
      fill(acts,
        btn('treat', me.cut > 25 ? X2.treatCut : X2.treat, () => { used++; done.add('treat'); live.send({ k: 'corner', act: 'treat' }); draw(); }),
        btn('breathe', X2.breathe, () => { used++; done.add('breathe'); live.send({ k: 'corner', act: 'breathe' }); draw(); }),
        btn('habit', X2.habit, () => {
          habitSheet(app.panel, (t, b) => {
            const send = (replace: number): void => {
              used++; done.add('habit');
              live.send({ k: 'corner', act: 'habit', trigger: t, behavior: b, replace });
              if (!S.marks.some((q) => q.trigger === t && q.behavior === b)) S.marks.push({ trigger: t, behavior: b, seen: [] });
              if (app.career) app.do({ k: 'write', of: 'rival', id: S.foe.id, trigger: t, behavior: b, at: -1 });
              draw();
            };
            if (live.s.calls.length < 2) return send(0);
            const box = h('div', { class: 'sheet', role: 'dialog' }, h('h2', {}, X2.replace), h('div', { class: 'acts' }, live.s.calls.map((c, i) => h('button', { class: 'opt strip', onclick: () => { box.remove(); send(i); } }, h('b', {}, callText(c))))));
            app.panel.append(box);
          }, () => {});
        }),
        btn('plan', X2.plan, () => { picking = true; draw(); }));
    };
    const tone = (id: ToneId): void => { live.send({ k: 'tone', id }); app.type(said, `“${X2.lines[id]}”`); tones.querySelectorAll('button').forEach((b) => { b.disabled = true; b.setAttribute('aria-checked', String(b.dataset.tone === id)); }); };
    fill(tones, (['calm', 'honest', 'hard'] as ToneId[]).map((id) => h('button', { role: 'radio', 'aria-checked': 'false', 'data-tone': id, onclick: () => tone(id) }, X2.tones[id])));
    app.screen('corner', [], h('div', { class: 'headrow' }, h('h2', {}, X2.head, leftNote), count), acts,
      h('p', { class: 'lab tonehead' }, X2.toneHead), tones, said,
      h('div', { class: 'row foot' }, endBtn('plain'), h('button', { class: 'go', id: 'out', onclick: () => live.send({ k: 'bell' }) }, X2.out)));
    const st = stool;
    app.scene = {
      update: (dt) => { live.update(dt); if (stool === st) { st.sync(live.s); st.update(dt); } },
      frame: () => (stool === st ? st.frame() : live.frame()), shot: () => (stool === st ? st.shot() : live.shot()),
    };
    app.stage.hideOpp = true;
    app.onFrame = (dt) => { if (sure > 0 && (sure -= dt) <= 0) { sure = 0; ends.forEach((b) => { b.textContent = X.toEnd; }); }
      const c = live.s.corner; if (c) { const v = String(Math.ceil((CORNER.ticks - c.t) / 60)); if (count.textContent !== v) { count.textContent = v; count.classList.toggle('late', Number(v) <= 10); if (Number(v) === 10) app.sound.play('tick', 2); } } };
    app.onKey = (k, down) => { if (down && k === 'Enter' && !app.panel.querySelector('.sheet')) live.send({ k: 'bell' }); };
    draw();
  };

  // ---------------------------------------------------------------- before the first bell
  ring();
  const card = h('div', { class: 'ready' }, h('div', { class: 'win' }, h('p', { class: 'lead' }, X.intro), h('p', {}, X.beat)), h('button', { class: 'go', id: 'bell', onclick: () => { card.remove(); live.running = true; stop.disabled=false; } }, X.readyBtn));
  app.panel.append(card);
}
