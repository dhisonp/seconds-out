// The fight engine. No browser, no graphics, no clock, no Math.random, no floats in state.
// A fight is (setup, inputs). step() advances exactly one tick and returns what happened.
import { BUILDER, CALLS, CAMP, CORNER, E, HABITS, PUNCH } from './config.ts';
import { clamp, hash, idiv, isqrt, next } from './math.ts';
import type {
  Act, Arm, Behavior, CallSpec, Coach, Ev, Fight, Fighter, FighterSetup, FightSetup, Input, Method, Move, Pattern, PunchSpec, Trigger,
} from './types.ts';

// ---------------------------------------------------------------- setup

function newFighter(x: number, first: number): Fighter {
  return {
    x, z: 0, act: 'guard', t: 0, dur: 0, dir: 1, arms: [null, null], q: [], nextAt: 0, mv: null,
    flaw: '', flawT: 0, flawDur: 0, fake: false, flawUsed: false,
    combo: 0, think: first, stepIn: 0, resetCd: 0, pressCd: 0, backSteps: 0, wantReset: false, sideDir: 0, sideSteps: 0,
    stam: E.stamina.max, tank: E.stamina.max, wear: 0, bodyWear: 0, hurt: 0,
    swellL: 0, swellR: 0, cut: 0,
    rest: 0, guardUp: 0, bodyBias: 0, goTime: 0, angleTime: 0,
    kds: 0, kdRound: 0, unanswered: 0, unansweredT: 0, hitDir: 0, hitBody: false, hitForce: 0,
    landed: 0, clean: 0, thrown: 0,
  };
}

const newCoach = (): Coach => ({
  trust: CALLS.trust.start, heat: 0, pend: null, primed: null, mood: 'none', moodT: 0, verdict: null, lastCall: -9999,
});

export function create(setup: FightSetup): Fight {
  const s: Fight = {
    tick: 0, rng: setup.seed >>> 0, phase: 'fight', round: 1, clock: 0,
    f: [newFighter(E.start, 0), newFighter(-E.start, 0)],
    coach: newCoach(), calls: setup.calls.map((c) => ({ ...c })), plan: 'box', tone: { power: 0, defense: 0 },
    answers: {}, rate: {}, count: null, corner: null,
    pts: [0, 0], roundKd: [0, 0], cards: [[], [], []], result: null,
  };
  if (setup.conditioning) s.f[0].tank += CAMP.conditioning.tank;
  if (setup.form) { const m = s.f[0]; const q = setup.form; m.tank = clamp(q.tank, E.stamina.tankMin, E.stamina.max); m.stam = m.tank; m.swellL = q.swellL; m.swellR = q.swellR; m.cut = q.cut; s.coach.trust = q.trust; }
  for (const f of s.f) f.think = E.think.firstWait + rnd(s, E.think.spread);
  for (const h of setup.opp.habits) s.rate[h.behavior] = h.rate;
  return s;
}

function rnd(s: Fight, n: number): number {
  const [v, st] = next(s.rng);
  s.rng = st;
  return v % n;
}
const pct = (s: Fight, p: number): boolean => rnd(s, 100) < p;

// ---------------------------------------------------------------- geometry

export function gap(s: Fight): number {
  const dx = s.f[0].x - s.f[1].x;
  const dz = s.f[0].z - s.f[1].z;
  return isqrt(dx * dx + dz * dz);
}
/** Unit vector (per thousand) from fighter i to the other. */
function toward(s: Fight, i: number): [number, number] {
  const a = s.f[i as 0 | 1];
  const b = s.f[(1 - i) as 0 | 1];
  const g = Math.max(1, gap(s));
  return [idiv((b.x - a.x) * 1000, g), idiv((b.z - a.z) * 1000, g)];
}
/** Start a slide: fwd towards the opponent, lat to his own right. */
function slide(s: Fight, i: number, fwd: number, lat: number, dur: number): void {
  const [ux, uz] = toward(s, i);
  s.f[i as 0 | 1].mv = { t: 0, dur, dx: idiv(ux * fwd - uz * lat, 1000), dz: idiv(uz * fwd + ux * lat, 1000) };
}
const cornered = (f: Fighter): boolean => Math.max(Math.abs(f.x), Math.abs(f.z)) > E.ring - 260;

// ---------------------------------------------------------------- helpers

const tired = (f: Fighter): number => clamp(idiv(E.stamina.max - f.stam, 10), 0, 100);
const setupOf = (setup: FightSetup, i: number): FighterSetup => (i === 0 ? setup.me : setup.opp);
const free = (f: Fighter): boolean => f.act === 'guard' || f.act === 'set' || f.act === 'cover';
const downish = (f: Fighter): boolean => f.act === 'down' || f.act === 'up' || f.act === 'out';
const striking = (f: Fighter): boolean => f.arms.some((a) => a !== null && a.t < a.hit);

function setAct(f: Fighter, act: Act, dur: number, dir = 0): void {
  f.act = act; f.t = 0; f.dur = dur; if (dir) f.dir = dir;
}
function dropPlans(f: Fighter): void {
  f.q = []; f.combo = 0; f.stepIn = 0; f.backSteps = 0; f.sideSteps = 0; f.wantReset = false;
  for (let i = 0; i < 2; i++) { const a = f.arms[i as 0 | 1]; if (a && a.t < a.hit) f.arms[i as 0 | 1] = null; }
}
function newThink(s: Fight, setup: FightSetup, i: number): number {
  const st = setupOf(setup, i);
  const w = BUILDER.weights[setup.weight];
  let base = idiv(E.think.base * (130 - idiv(st.stats.hands * 6, 10)), 100);
  base = idiv(base * 10000, st.style.tempo * w.ratePct);
  if (i === 0) base = idiv(base * 100, CORNER.plans[s.plan].ratePct);
  base = idiv(base * (100 + idiv(tired(s.f[i as 0 | 1]) * 7, 10)), 100);
  return base + rnd(s, E.think.spread);
}

const punchMove = (p: PunchSpec, ans = 0, pay = false, sharp = 0): Move =>
  ({ k: 'punch', p: p.p, body: !!p.body, dir: 0, dur: 0, ans, pay, sharp });

// ---------------------------------------------------------------- habits

/** A trigger happened to fighter i. Decide whether one of his patterns shows. Returns the behavior shown, or ''. */
function trigger(s: Fight, setup: FightSetup, i: number, tr: Trigger, ev: Ev[]): Behavior | '' {
  const f = s.f[i as 0 | 1];
  const st = setupOf(setup, i);
  const r = rnd(s, 100);
  const fakeRoll = rnd(s, 100);
  let acc = 0;
  let shown: Behavior | '' = '';
  let fake = false;
  const list: Pattern[] = st.habits.concat(st.noise);
  for (let n = 0; n < list.length; n++) {
    const h = list[n];
    if (h.trigger !== tr) continue;
    const isReal = n < st.habits.length;
    let rate = h.rate;
    if (i === 1 && isReal && !setup.tape) {
      rate = s.rate[h.behavior] ?? h.rate;
      // Once he knows you've seen it, some of what he shows is bait.
      if ((s.answers[h.behavior] ?? 0) >= st.adapt.after && fakeRoll < st.adapt.fakeRate) { shown = h.behavior; fake = true; break; }
    }
    acc += rate;
    if (r < acc) { shown = h.behavior; break; }
  }
  if (shown) {
    f.flaw = shown; f.flawT = 0; f.flawDur = HABITS.behaviors[shown].ticks; f.fake = fake; f.flawUsed = false;
  }
  ev.push({ k: 'trigger', f: i, trigger: tr, behavior: shown, fake });
  if (shown) offer(s, setup, i, ev);
  return shown;
}

/** Fighter i is showing a flaw right now: can the other man use it? */
function offer(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const o = s.f[(1 - i) as 0 | 1];
  if (setup.tape || f.flaw === '' || f.flawUsed || downish(o) || o.act === 'stun') return;
  if (i === 1) {
    const pr = s.coach.primed;
    if (pr && pr.behavior === f.flaw) {
      f.flawUsed = true;
      s.coach.primed = null;
      s.coach.verdict = null;
      answer(s, setup, 0, f.flaw, pr.quality, true, f.fake, ev);
    } else if (!pr && !f.fake && free(o) && !striking(o) && o.guardUp === 0 && pct(s, setup.form?.own[f.flaw] ?? E.selfAnswer)) {
      f.flawUsed = true;
      answer(s, setup, 0, f.flaw, 60, false, false, ev);
    }
  } else if (free(o) && !striking(o) && pct(s, setup.opp.exploit)) {
    f.flawUsed = true;
    answer(s, setup, 1, f.flaw, 72, false, false, ev);
  }
}

function answer(s: Fight, setup: FightSetup, i: number, b: Behavior, quality: number, called: boolean, baited: boolean, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  dropPlans(f);
  const q = baited ? 1 : quality - idiv(tired(f), 10);
  f.q = HABITS.behaviors[b].answer.map((a) => a.k === 'slip'
    ? { k: 'slip', p: 0, body: false, dir: a.dir ?? -1, dur: 10, ans: q, pay: false, sharp: 0 }
    : punchMove({ p: a.p!, body: a.body }, q, !!a.pay && called));
  f.nextAt = s.tick;
  if (free(f) || f.act === 'punch') setAct(f, 'guard', 0);
  ev.push({ k: 'answer', f: i, behavior: b, quality: q });
}

function flawOpen(f: Fighter, body: boolean): boolean {
  if (!f.flaw || f.fake) return false;
  const h = HABITS.behaviors[f.flaw];
  return f.flawT >= h.onset && (h.open === 'body') === body;
}

// ---------------------------------------------------------------- moves

function startMove(s: Fight, setup: FightSetup, i: number, m: Move, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const o = s.f[(1 - i) as 0 | 1];
  if (m.k === 'slip') {
    setAct(f, 'slip', m.dur + 8, m.dir);
    f.nextAt = s.tick + m.dur;
    return;
  }
  if (m.k === 'wait') { f.nextAt = s.tick + m.dur; return; }
  const p = PUNCH[m.p];
  const st = setupOf(setup, i);
  const slow = 112 - idiv(st.stats.hands * 24, 100) + idiv(tired(f) * 16, 100);
  let wind = 0;
  f.combo++;
  f.thrown++;
  f.flaw = f.flaw === 'handsDrop' || f.flaw === 'circleLeft' ? '' : f.flaw;
  if (m.p === 1 && !m.ans) trigger(s, setup, i, 'jab', ev);
  if (m.p === 2 && !m.ans) { if (trigger(s, setup, i, 'cross', ev) === 'pullRight') wind = 18; }
  const hit = Math.max(6, idiv(p.hit * slow, 100)) + wind;
  const arm: Arm = { p: m.p, t: 0, hit, dur: idiv(p.dur * slow, 100) + wind, wind, body: m.body, ans: m.ans, pay: m.pay, sharp: m.sharp, res: 0 };
  f.arms[p.arm as 0 | 1] = arm;
  const more = f.q.length > 0;
  setAct(f, 'punch', more ? hit + p.chain : arm.dur - 6);
  f.nextAt = s.tick + hit + p.chain;
  // Close to the punch's proper range while it's on the way.
  const need = gap(s) - p.ideal;
  const reach = m.ans ? E.step.lungeMax + 160 : f.combo === 1 ? E.step.lungeMax - 160 : 230;
  if (need > 0) slide(s, i, Math.min(need, reach), 0, hit);
  const cond = i === 0 && setup.conditioning ? CAMP.conditioning.costPct : 100;
  const cost = idiv(idiv(p.cost * E.stamina.punchMul * (130 - idiv(st.stats.engine * 6, 10)), 100) * cond * BUILDER.weights[setup.weight].stamPct, 10000);
  f.stam = Math.max(0, f.stam - cost);
  f.tank = Math.max(E.stamina.tankMin, f.tank - idiv(p.cost * cond, 100 * E.stamina.tankDrainDiv));
  ev.push({ k: 'throw', f: i, p: m.p, body: m.body });
  react(s, setup, 1 - i, arm, ev, m.dir === 1);
  void o;
}

/** Fighter i sees a punch coming. */
function react(s: Fight, setup: FightSetup, i: number, arm: Arm, ev: Ev[], drawn: boolean): void {
  const f = s.f[i as 0 | 1];
  if ((f.act !== 'guard' && f.act !== 'set') || striking(f) || f.q.length > 0 || f.hurt > 0 || f.sideSteps > 0 || f.backSteps > 0) return;
  if (arm.ans && !arm.pay && i === 1) return;
  const st = setupOf(setup, i);
  const see = E.react.base + idiv(st.stats.defense * E.react.perDefense, 100) - idiv(tired(f) * E.react.tiredLoss, 100);
  if (arm.ans || !(drawn || pct(s, clamp(see, 5, 90)))) return;
  const p = PUNCH[arm.p];
  if (p.straight && !arm.body && pct(s, st.style.slip + (drawn && f.rest === 0 ? E.drawSlip : 0)) && (i === 1 || f.guardUp === 0)) {
    const shown = trigger(s, setup, i, 'slip', ev);
    if (f.q.length > 0) return;
    f.stepIn = 0;
    if (shown === 'bendWaist') {
      setAct(f, 'bend', HABITS.behaviors.bendWaist.ticks, 1);
    } else {
      setAct(f, 'slip', E.slip.ticks, pct(s, 50) ? 1 : -1);
      if (pct(s, st.style.counter)) {
        f.q = [punchMove({ p: f.dir < 0 ? 3 : 2 })];
        f.nextAt = s.tick + arm.hit + 3;
      }
    }
  }
}

/** Fighter i is being walked down. */
function pressured(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  if (f.pressCd > 0 || (f.act !== 'guard' && f.act !== 'set') || striking(f) || f.q.length > 0) return;
  f.pressCd = E.pressure.cooldown;
  const shown = trigger(s, setup, i, 'pressure', ev);
  f.stepIn = 0;
  if (shown === 'straightBack') { f.backSteps = 3; setAct(f, 'guard', 0); f.mv = null; }
  else if (shown === 'elbowsWide') setAct(f, 'wide', HABITS.behaviors.elbowsWide.ticks);
  else if (pct(s, E.pressure.backOff)) { f.sideDir = 1; f.sideSteps = 1; setAct(f, 'guard', 0); slide(s, i, -110, 0, 10); }
  else setAct(f, 'cover', E.cover.ticks);
}

function startAttack(s: Fight, setup: FightSetup, i: number, seq: PunchSpec[], sharp: number): void {
  const f = s.f[i as 0 | 1];
  const st = setupOf(setup, i);
  let bias = i === 0 ? CORNER.plans[s.plan].body : st.style.body;
  if (f.bodyBias > 0) bias = 78;
  f.q = seq.map((p) => punchMove(p.p !== 1 && !p.body && p.p < 5 && pct(s, bias) ? { p: p.p === 2 && bias < 70 ? 2 : p.p, body: true } : p, 0, false, sharp));
  const cue = i === 0 && f.goTime > 0 ? 9 : st.style.cue;
  setAct(f, 'set', cue + rnd(s, 8));
  f.stepIn = 14;
  f.nextAt = s.tick + f.dur;
}

function pickCombo(s: Fight, st: FighterSetup): PunchSpec[] {
  let tot = 0;
  for (const c of st.style.combos) tot += c.w;
  let r = rnd(s, tot);
  for (const c of st.style.combos) { if (r < c.w) return c.seq; r -= c.w; }
  return st.style.combos[0].seq;
}

// ---------------------------------------------------------------- one fighter, one tick

function advance(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const o = s.f[(1 - i) as 0 | 1];
  const st = setupOf(setup, i);
  for (let n = 0; n < 2; n++) {
    const a = f.arms[n as 0 | 1];
    if (a && ++a.t >= a.dur) f.arms[n as 0 | 1] = null;
  }
  if (f.flaw) {
    f.flawT++;
    if (f.flawT >= f.flawDur) { f.flaw = ''; f.fake = false; }
    else if (i === 1 && s.coach.primed && !f.flawUsed && f.flawDur - f.flawT > 26) offer(s, setup, 1, ev);
  }
  if (f.mv) {
    const m = f.mv;
    f.x += idiv(m.dx * (m.t + 1), m.dur) - idiv(m.dx * m.t, m.dur);
    f.z += idiv(m.dz * (m.t + 1), m.dur) - idiv(m.dz * m.t, m.dur);
    if (++m.t >= m.dur) f.mv = null;
    f.x = clamp(f.x, -E.ring, E.ring);
    f.z = clamp(f.z, -E.ring, E.ring);
  }
  for (const k of ['rest', 'resetCd', 'pressCd', 'guardUp', 'bodyBias', 'goTime', 'angleTime', 'hurt'] as const) if (f[k] > 0) f[k]--;
  if (f.unansweredT > 0 && --f.unansweredT === 0) f.unanswered = 0;
  f.stam = Math.min(f.tank, f.stam + idiv(E.stamina.recover * (70 + idiv(st.stats.engine * 6, 10)) * (s.tick % 10 + 1), 1000) - idiv(E.stamina.recover * (70 + idiv(st.stats.engine * 6, 10)) * (s.tick % 10), 1000));
  f.t++;
  if (downish(f)) return;

  if (f.act !== 'guard' && f.t >= f.dur) {
    const was = f.act;
    setAct(f, 'guard', 0);
    if (was === 'punch' && f.q.length === 0) endAttack(s, setup, i, ev);
    if (was === 'breathe') f.wantReset = true;
  }
  if (f.act === 'stun') return;

  // Step in on the back half of the set-up.
  if (f.act === 'set' && f.stepIn > 0 && f.dur - f.t <= f.stepIn) {
    f.stepIn = 0;
    const need = gap(s) - E.near.attackFrom;
    if (need > 40) {
      const before = gap(s);
      slide(s, i, Math.min(need, E.step.dist + 60), 0, Math.max(6, f.dur - f.t));
      ev.push({ k: 'step', f: i });
      const press = i === 0 ? CORNER.plans[s.plan].press + (f.goTime > 0 ? 30 : 0) : st.style.press;
      if (before < E.pressure.gap + 320 && pct(s, press)) pressured(s, setup, 1 - i, ev);
    }
  }
  if (f.q.length > 0 && s.tick >= f.nextAt && (f.act === 'guard' || f.act === 'set' || f.act === 'punch' || (f.act === 'slip'))) {
    startMove(s, setup, i, f.q.shift()!, ev);
    return;
  }
  if (f.act !== 'guard' || f.q.length > 0) return;
  neutral(s, setup, i, ev);
  void o;
}

function endAttack(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const n = f.combo;
  f.combo = 0;
  if (n === 0) return;
  f.think = newThink(s, setup, i);
  f.rest = E.restAfter;
  if (n >= E.flurryMin) {
    if (trigger(s, setup, i, 'flurry', ev) === 'handsDrop') { setAct(f, 'breathe', HABITS.behaviors.handsDrop.ticks); return; }
  }
  if (pct(s, E.reset.chance)) f.wantReset = true;
}

function neutral(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const o = s.f[(1 - i) as 0 | 1];
  const st = setupOf(setup, i);
  const g = gap(s);
  const primed = i === 0 ? s.coach.primed : null;

  if (f.mv === null && f.backSteps > 0) {
    f.backSteps--;
    slide(s, i, -E.step.backDist, 0, E.step.backTicks);
    ev.push({ k: 'step', f: i });
    return;
  }
  if (f.mv === null && f.sideSteps > 0) {
    f.sideSteps--;
    slide(s, i, 0, f.sideDir * E.step.latDist, E.step.latTicks);
    ev.push({ k: 'step', f: i });
    return;
  }
  if (f.mv === null && f.wantReset) {
    f.wantReset = false;
    if (g < E.outside - 100 && !cornered(f)) { slide(s, i, -Math.min(E.outside - g, E.step.backDist + 60), 0, E.step.backTicks); ev.push({ k: 'step', f: i }); }
    if (f.resetCd === 0) {
      f.resetCd = E.reset.cooldown;
      const shown = trigger(s, setup, i, 'reset', ev);
      if (shown === 'circleLeft') { f.sideDir = -1; f.sideSteps = 3; }
      else if (pct(s, E.reset.right)) { f.sideDir = 1; f.sideSteps = 2; }
    }
    return;
  }

  // Attack when he's ready. A primed fighter waits for his moment instead.
  if (f.think > 0) f.think -= f.goTime > 0 ? 3 : 1;
  if (primed) {
    const draw = HABITS.triggers[primed.trigger].draw;
    if (draw !== 'wait' && s.tick >= primed.drawAt && f.mv === null && o.act === 'guard' && !striking(o) && (draw !== 'press' || (o.pressCd === 0 && o.rest > 0))) {   // walk him down while he's getting his breath, not when he's set
      primed.drawAt = s.tick + E.drawEvery;
      if (draw === 'press') {
        // Walk him down and make him show it.
        slide(s, i, clamp(g - E.near.press, 60, 330), 0, 16);
        ev.push({ k: 'step', f: i });
        if (g < E.near.hold + 160) pressured(s, setup, 1, ev);
        return;
      }
      // Show him a jab and see what he does with his head.
      if (g > E.near.hold) slide(s, i, g - E.near.holdTo, 0, 10);
      f.q = [{ ...punchMove({ p: 1 }), dir: 1 }]; f.nextAt = s.tick + (g > E.near.hold ? 8 : 0);
      return;
    }
    if (f.mv === null && g > E.near.hold) { slide(s, i, Math.min(g - E.near.holdTo, E.step.dist), 0, E.step.ticks); ev.push({ k: 'step', f: i }); }
    return;
  }
  if (f.think <= 0 && f.guardUp === 0 && f.hurt === 0) {
    startAttack(s, setup, i, pickCombo(s, st), 0);
    f.think = 9999;
    return;
  }

  // Footwork.
  if (f.mv || (s.tick + i * 7) % E.think.moveBase !== 0) return;
  const range = (i === 0 ? CORNER.plans[s.plan].range : st.style.range) + (f.hurt > 0 || f.guardUp > 0 ? 130 : 0) - (f.goTime > 0 ? 120 : 0);
  const feet = 78 + idiv(st.stats.feet * 44, 100) - idiv(tired(f) * 22, 100);
  const stepTicks = (n: number) => Math.max(9, idiv(n * 100, feet));
  if (g > range + 110) { slide(s, i, Math.min(g - range, E.step.dist), 0, stepTicks(E.step.ticks)); ev.push({ k: 'step', f: i }); }
  else if (g < range - 130 && !cornered(f)) { slide(s, i, -Math.min(range - g, E.step.backDist), 0, stepTicks(E.step.backTicks)); ev.push({ k: 'step', f: i }); }
  else if (cornered(f) && !cornered(o) && pct(s, 40)) {
    // Slide along the ropes towards the open side.
    const [ux, uz] = toward(s, i);
    const side = -f.x * -uz + -f.z * ux > 0 ? 1 : -1;
    slide(s, i, 0, side * E.step.latDist, stepTicks(E.step.latTicks));
    ev.push({ k: 'step', f: i });
  }
}

// ---------------------------------------------------------------- contact

function resolve(s: Fight, setup: FightSetup, i: number, arm: Arm, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const o = s.f[(1 - i) as 0 | 1];
  const st = setupOf(setup, i);
  const os = setupOf(setup, 1 - i);
  const p = PUNCH[arm.p];
  const miss = (): void => { arm.res = 3; ev.push({ k: 'miss', f: i, p: arm.p }); if (arm.pay) fail(); };
  const fail = (): void => {
    if (!o.flaw && !o.fake) { /* he's already closed up */ }
    ev.push({ k: 'answerFail', f: i, behavior: (o.flaw || 'dropRight') as Behavior, baited: o.fake });
    bumpTrust(s, o.fake ? CALLS.trust.baited : CALLS.trust.answerMissed);
  };
  if (downish(o)) { arm.res = 3; return; }
  if (gap(s) > p.max + (arm.ans ? 120 : 0)) return miss();

  let land = false;
  let clean = false;
  const open = flawOpen(o, arm.body);
  if (arm.ans) {
    if (o.fake) {
      miss();
      if (o.act === 'guard' || o.act === 'punch' || o.act === 'wide') {
        dropPlans(o); setAct(o, 'guard', 0);
        o.q = [punchMove({ p: 2 }, 82, false)]; o.nextAt = s.tick + 1;
      }
      return;
    }
    land = pct(s, clamp(arm.ans, 1, 97));
    clean = land;
  } else {
    if (o.arms.some((a) => a !== null && a.ans > 1 && a.t < a.hit) && pct(s, 80)) return miss();   // he's already off the line
    if (o.act === 'slip' && o.t >= E.slip.from && o.t <= E.slip.to && !arm.body && (p.straight || pct(s, 45))) return miss();
    if (o.act === 'bend' && !arm.body && arm.p < 5) return miss();
    if (o.angleTime > 0 && pct(s, 38)) return miss();
    const covering = o.act === 'cover' || o.act === 'wide';
    let block: number;
    if (covering && !open) block = arm.body ? (o.act === 'wide' ? E.react.wideCoverBody : 62) : E.react.coverBlock;
    else if (o.act === 'stun') block = 22;
    else {
      block = E.react.guardBlock + idiv(os.stats.defense * E.react.guardPerDefense, 100) - idiv(tired(o) * E.react.tiredLoss, 100);
      if (striking(o)) block -= E.react.busy;
      if (arm.body) block -= 8;
      if (open) block -= E.react.openLoss;      // on his own he rarely spots it; that's what you're for
    }
    if (o.guardUp > 0) block += E.react.handsUp;
    if (o.goTime > 0) block -= E.react.goingLoss;
    // Too much shouting and he's listening instead of boxing.
    if (i === 1) block -= clamp(idiv(s.coach.heat - CALLS.heat.slowFrom, CALLS.heat.muddleDiv), 0, CALLS.heat.muddleMax);
    if (i === 1) block += (setup.defense ? CAMP.defense.bonus : 0) + s.tone.defense + CORNER.plans[s.plan].defense;
    block -= idiv(Math.max(o.swellL, o.swellR), 8);
    block -= arm.sharp;
    land = !pct(s, clamp(block, 6, 93));
    clean = land && pct(s, open ? E.react.openClean : o.act === 'stun' ? 34 : striking(o) ? 14 : 5);
  }

  // Damage.
  const w = BUILDER.weights[setup.weight];
  const D = E.damage;
  let dmg = idiv(p.dmg * (D.powerBase + idiv((st.stats.power + (i === 0 ? s.tone.power : 0)) * D.powerPer, 100)), 100);
  dmg = idiv(dmg * w.powerPct * (100 - idiv(tired(f) * D.fatigueLoss, 100)), 10000);
  if (!land) {
    arm.res = 2;
    s.pts[i as 0 | 1] += E.judge.blocked;
    o.stam = Math.max(0, o.stam - idiv(dmg, 2));
    o.wear += idiv(dmg * D.blockPct, 100);
    ev.push({ k: 'block', f: i, p: arm.p, body: arm.body });
    if (arm.pay) fail();
    else if (arm.ans === 0 && i === 0 && s.coach.primed === null) counter(s, setup, 1, ev);
    return;
  }
  arm.res = 1;
  if (clean) dmg = idiv(dmg * (arm.pay ? setup.answerPct ?? D.answerPct : arm.ans && i === 0 ? 110 : D.cleanPct), 100);
  f.landed++;
  if (clean) f.clean++;
  s.pts[i as 0 | 1] += arm.body && !arm.pay ? E.judge.body + (clean ? 8 : 0) : arm.pay ? setup.answerPoints ?? E.judge.answer : clean ? E.judge.clean : E.judge.land;
  o.unanswered++; o.unansweredT = E.ref.window; f.unanswered = 0;
  o.hitDir = p.straight ? 0 : p.arm === 0 ? 1 : -1;
  o.hitBody = arm.body; o.hitForce = dmg;
  if (arm.body) {
    o.bodyWear += idiv(dmg * D.bodyWear, 100);
    o.stam = Math.max(0, o.stam - idiv(dmg * D.bodyStam, 100));
    o.tank = Math.max(E.stamina.tankMin, o.tank - idiv(dmg * 3, 2));
  } else {
    o.wear += dmg;
    o.stam = Math.max(0, o.stam - dmg * E.stamina.hitMul);
    const sw = idiv(dmg * E.swell.per, 20);
    if (p.arm === 0) o.swellR = Math.min(100, o.swellR + sw); else o.swellL = Math.min(100, o.swellL + sw);
    if (dmg > 14 && !setup.tape && pct(s, E.swell.cutChance)) o.cut = Math.min(120, o.cut + E.swell.cutPer + rnd(s, 10));
    else if (o.cut > 0) o.cut = Math.min(120, o.cut + 1);
  }
  ev.push({ k: 'land', f: i, p: arm.p, body: arm.body, clean, dmg, ans: arm.ans > 0 });

  if (arm.pay) {
    const b = (o.flaw || lastBehavior(s, setup, arm)) as Behavior;
    s.answers[b] = (s.answers[b] ?? 0) + 1;
    if (s.answers[b]! >= setup.opp.adapt.after && s.rate[b] !== undefined) s.rate[b] = Math.min(s.rate[b]!, setup.opp.adapt.toRate);
    bumpTrust(s, CALLS.trust.answerLanded);
    ev.push({ k: 'payoff', f: i, behavior: b, p: arm.p });
  }
  if (i === 1 && clean && s.tick - s.coach.lastCall < 100) { bumpTrust(s, CALLS.trust.caught); s.coach.verdict = null; }
  if (setup.tape) { if (clean || dmg > 12) flinch(o, 12); return; }

  const kdChance = arm.body ? (clean && o.bodyWear > 90 ? idiv((dmg - E.kd.need) * E.kd.perDmg, 2) + idiv(o.bodyWear, 6) : 0)
    : dmg >= E.kd.need || (o.hurt > 0 && dmg >= 12)
      ? E.kd.base + (dmg - E.kd.need) * E.kd.perDmg + idiv(o.wear, E.kd.wearDiv) + (o.hurt > 0 ? E.kd.hurt : 0) - (os.chin - 50) * E.kd.chin + w.kdBias
      : 0;
  if (kdChance > 0 && rnd(s, 1000) < Math.min(kdChance, E.kd.max)) return knockdown(s, setup, 1 - i, ev);
  if (o.unanswered >= E.ref.unanswered && o.hurt > 0 && dmg >= 10) return finish(s, i, 'TKO', ev);
  if (dmg >= E.hurt.need && !arm.body) {
    o.hurt = Math.min(E.hurt.max, Math.max(o.hurt, 30 + (dmg - E.hurt.need) * E.hurt.perDmg));
    if (o.hurt > 70) { dropPlans(o); setAct(o, 'stun', Math.min(48, idiv(o.hurt, 2)), o.hitDir || 1); ev.push({ k: 'hurt', f: 1 - i }); return; }
  }
  if (clean || (arm.ans && i === 0)) { dropPlans(o); flinch(o, arm.pay ? 30 : 20); }
  else if (dmg > 12 && free(o)) flinch(o, 11);
}

const lastBehavior = (s: Fight, setup: FightSetup, arm: Arm): Behavior => {
  void setup;
  const c = s.calls.find((x) => x.kind === 'answer' && HABITS.behaviors[x.behavior].answer.some((a) => a.pay && a.p === arm.p && !!a.body === arm.body));
  return c && c.kind === 'answer' ? c.behavior : 'dropRight';
};

function flinch(f: Fighter, dur: number): void { f.stepIn = 0; setAct(f, 'hit', dur); f.think = Math.max(f.think, 16) % 400; }

/** The other man missed or got blocked: sometimes fire straight back. */
function counter(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  if (f.act !== 'guard' || f.q.length || striking(f)) return;
  if (pct(s, idiv(setupOf(setup, i).style.counter, 2))) { f.q = [punchMove({ p: pct(s, 50) ? 2 : 3 })]; f.nextAt = s.tick + 4; }
  void ev;
}

function knockdown(s: Fight, setup: FightSetup, i: number, ev: Ev[]): void {
  const f = s.f[i as 0 | 1];
  const st = setupOf(setup, i);
  dropPlans(f); f.arms = [null, null]; f.mv = null; f.flaw = ''; f.fake = false;
  f.kds++; f.kdRound++; s.roundKd[(1 - i) as 0 | 1]++;
  setAct(f, 'down', 99999);
  const o = s.f[(1 - i) as 0 | 1];
  dropPlans(o); o.flaw = ''; o.mv = null;
  s.coach.primed = null; s.coach.pend = null; s.coach.verdict = null;
  ev.push({ k: 'kd', f: i });
  if (f.kdRound >= E.ref.kdRound) return finish(s, 1 - i, 'TKO', ev);
  const out = E.count.chanceOut + idiv(f.wear, 14) + (f.kds - 1) * 16 - idiv((st.stats.heart - 50) * 6, 10);
  const upAt = pct(s, clamp(out, 3, 90)) ? 11 : clamp(E.count.min + idiv(f.wear, E.count.wearDiv) + rnd(s, 3), E.count.min, E.count.max);
  s.phase = 'count';
  s.count = { who: i, n: 0, t: 0, upAt };
}

function finish(s: Fight, winner: number, method: Method, ev: Ev[]): void {
  s.phase = 'over';
  s.result = { winner, method, round: s.round, clock: s.clock };
  if (method === 'KO' || method === 'TKO') { const l = s.f[(1 - winner) as 0 | 1]; if (method === 'KO') setAct(l, 'out', 99999); }
  ev.push({ k: 'end', winner, method });
}

// ---------------------------------------------------------------- the coach

function bumpTrust(s: Fight, d: number): void {
  const c = s.coach;
  const before = c.trust;
  c.trust = clamp(c.trust + d, 0, 1000);
  if (d < -20 && c.trust < CALLS.trust.listenBelow + 60 && before > c.trust && c.moodT === 0) { c.mood = 'glance'; c.moodT = 50; }
}

function coachTick(s: Fight, setup: FightSetup, inputs: Input[], ev: Ev[]): void {
  const c = s.coach;
  const T = CALLS.trust;
  c.heat = Math.max(0, c.heat - CALLS.heat.decay);
  if (c.moodT > 0 && --c.moodT === 0) c.mood = 'none';
  for (const inp of inputs) {
    if (inp.k === 'towel') return finish(s, 1, 'TOWEL', ev);
    if (inp.k !== 'call' || downish(s.f[0])) continue;
    c.heat += CALLS.heat.perCall;
    const over = Math.max(0, c.heat - CALLS.heat.slowFrom);
    if (over > 0) bumpTrust(s, -CALLS.heat.trustLoss);
    c.pend = { id: inp.id, at: s.tick + CALLS.register + Math.min(CALLS.heat.extraMax, idiv(over, 20)) };
    c.lastCall = s.tick;
    ev.push({ k: 'call', id: inp.id });
  }
  const me = s.f[0];
  const op = s.f[1];
  if (c.pend && s.tick >= c.pend.at) {
    const id = c.pend.id;
    c.pend = null;
    const ok = c.trust >= T.listenBelow || !pct(s, idiv((T.listenBelow - c.trust) * T.ignoreMax, T.listenBelow));
    ev.push({ k: 'heard', id, ok });
    if (!ok) { c.mood = 'ignore'; c.moodT = 44; }
    else {
      if (c.trust >= T.nodAbove) { c.mood = 'nod'; c.moodT = 36; }
      if (c.primed) { ev.push({ k: 'primeEnd', id: c.primed.id, reached: false }); c.primed = null; }
      c.lastCall = s.tick;
      register(s, setup, id, ev);
    }
  }
  if (c.primed && s.tick >= c.primed.until) {
    const pr = c.primed;
    c.primed = null;
    // Nothing came. Sometimes he goes looking for it.
    const reached = free(me) && !striking(me) && gap(s) < E.near.reach && pct(s, CALLS.reach);
    bumpTrust(s, T.nothing);
    ev.push({ k: 'primeEnd', id: pr.id, reached });
    if (reached) {
      const steps = HABITS.behaviors[pr.behavior].answer;
      const last = steps[steps.length - 1];
      dropPlans(me); setAct(me, 'guard', 0);
      me.q = [punchMove({ p: last.p!, body: last.body }, 0, false, -30)];
      me.nextAt = s.tick;
      if (free(op) && !striking(op) && pct(s, CALLS.reachCaught)) {
        dropPlans(op); setAct(op, 'guard', 0);
        op.q = [punchMove({ p: pct(s, 50) ? 2 : 3 }, 78, false)];
        op.nextAt = s.tick + 12;
      }
    }
  }
  if (c.verdict && s.tick >= c.verdict.at) {
    const v = c.verdict;
    c.verdict = null;
    bumpTrust(s, v.good ? T.goodGeneral : T.badGeneral);
    ev.push({ k: 'verdict', good: v.good });
  }
}

function register(s: Fight, setup: FightSetup, id: string, ev: Ev[]): void {
  const c = s.coach;
  const me = s.f[0];
  const op = s.f[1];
  const g = CALLS.general.find((x) => x.id === id);
  if (g) {
    const underFire = op.act === 'punch' || op.act === 'set' || me.hurt > 0;
    const opening = op.hurt > 0 || op.act === 'breathe' || op.act === 'stun' || op.act === 'hit' || tired(op) > 58;
    let good = false;
    if (id === 'body') { me.bodyBias = g.ticks; good = op.act === 'wide' || op.act === 'cover' || tired(op) > 40; }
    if (id === 'guard') { me.guardUp = g.ticks; if (!striking(me)) { dropPlans(me); if (free(me)) setAct(me, 'guard', 0); } good = underFire; }
    if (id === 'go') { me.goTime = g.ticks; me.think = Math.min(me.think, 4); good = opening; }
    if (id === 'angle') {
      me.angleTime = underFire ? g.ticks : idiv(g.ticks, 3);
      if (free(me) && !striking(me)) { dropPlans(me); setAct(me, 'guard', 0); slide(s, 0, -60, E.step.latDist + 90, 15); ev.push({ k: 'step', f: 0 }); }
      good = underFire || cornered(me);
    }
    c.verdict = { good, at: s.tick + 80, id };
    return;
  }
  const spec = s.calls.find((x) => x.id === id);
  if (!spec) return;
  if (spec.kind === 'combo') {
    const combo = CAMP.combos.find((x) => x.id === spec.combo)!;
    if (free(me) && !striking(me)) {
      dropPlans(me);
      me.think = 9999;
      startAttack(s, setup, 0, combo.punches, CAMP.comboSharp);
      me.dur = 8; me.nextAt = s.tick + 8;
      c.verdict = { good: op.hurt > 0 || op.act === 'breathe' || op.act === 'hit', at: s.tick + 80, id };
    }
    return;
  }
  if (spec.kind !== 'answer') return;
  const real = HABITS.table.some((h) => h.trigger === spec.trigger && h.behavior === spec.behavior);
  c.primed = {
    id, trigger: spec.trigger, behavior: spec.behavior,
    quality: !real ? CALLS.quality.wrongTrigger : spec.level !== undefined ? CALLS.quality.level[clamp(spec.level, 0, 3)] : spec.drilled ? CALLS.quality.drilled : CALLS.quality.told,
    until: s.tick + CALLS.primed, from: s.tick, drawAt: s.tick + 3,
  };
  if (me.act === 'set') { me.q = []; me.stepIn = 0; me.combo = 0; setAct(me, 'guard', 0); me.think = 30; }
}

// ---------------------------------------------------------------- rounds and the corner

function endRound(s: Fight, setup: FightSetup, ev: Ev[]): void {
  ev.push({ k: 'roundEnd' });
  for (let j = 0; j < 3; j++) {
    const a = s.pts[0] + rnd(s, E.judge.noise);
    const b = s.pts[1] + rnd(s, E.judge.noise);
    const meWins = s.roundKd[0] !== s.roundKd[1] ? s.roundKd[0] > s.roundKd[1] || (s.roundKd[1] - s.roundKd[0] === 1 && a > b * 2) : a === b ? pct(s, 50) : a > b;
    const lose = 9 - Math.min(2, meWins ? s.roundKd[0] : s.roundKd[1]);
    s.cards[j].push(meWins ? [10, lose] : [lose, 10]);
  }
  for (const f of s.f) {
    dropPlans(f); f.arms = [null, null]; f.mv = null; f.flaw = ''; f.fake = false; f.hurt = 0; f.unanswered = 0;
    f.guardUp = 0; f.bodyBias = 0; f.goTime = 0; f.angleTime = 0; setAct(f, 'guard', 0);
  }
  s.coach.primed = null; s.coach.pend = null; s.coach.verdict = null; s.coach.mood = 'none'; s.coach.moodT = 0;
  if (s.round >= setup.rounds) return decide(s, ev);
  s.phase = 'corner';
  s.corner = { t: 0, left: CORNER.actions, toneDone: false };
}

export function totals(s: Fight): [number, number][] {
  return s.cards.map((c) => c.reduce<[number, number]>((a, r) => [a[0] + r[0], a[1] + r[1]], [0, 0]));
}

function decide(s: Fight, ev: Ev[]): void {
  let a = 0;
  let b = 0;
  for (const [x, y] of totals(s)) { if (x > y) a++; if (y > x) b++; }
  if (a > b) finish(s, 0, 'DEC', ev);
  else if (b > a) finish(s, 1, 'DEC', ev);
  else finish(s, -1, 'DRAW', ev);
}

/** Which tone fits right now. The screen never says. */
function toneFits(s: Fight, when: string): boolean {
  const me = s.f[0];
  let lead = 0;
  for (const c of s.cards) { const r = c[c.length - 1]; lead += r[0] - r[1]; }
  const bad = me.wear > 210 || me.kds > 0 || me.stam < 420 || me.cut > 30;
  if (when === 'hurtOrTired') return bad;
  if (when === 'losing') return !bad && lead < 0;
  return !bad && lead >= 0;
}

function cornerTick(s: Fight, setup: FightSetup, inputs: Input[], ev: Ev[]): void {
  const c = s.corner!;
  const me = s.f[0];
  c.t++;
  let bell = c.t >= CORNER.ticks;
  for (const inp of inputs) {
    if (inp.k === 'towel') { s.corner = null; return finish(s, 1, 'TOWEL', ev); }
    if (inp.k === 'bell') bell = true;
    if (inp.k === 'corner' && c.left > 0) {
      c.left--;
      if (inp.act === 'treat') {
        const k = setup.form?.treatPct ?? 100; const sw = idiv(CORNER.treat.swell * k, 100);
        me.swellL = Math.max(0, me.swellL - sw); me.swellR = Math.max(0, me.swellR - sw); me.cut = Math.max(0, me.cut - idiv(CORNER.treat.cut * k, 100));
      } else if (inp.act === 'breathe') { me.tank = Math.min(E.stamina.max, me.tank + CORNER.breathe.tank); me.stam = Math.min(me.tank, me.stam + CORNER.breathe.stam); }
      else if (inp.act === 'plan') s.plan = inp.plan;
      else {
        const spec: CallSpec = { id: 'x', kind: 'answer', trigger: inp.trigger, behavior: inp.behavior, drilled: false };
        if (s.calls.length < 2) { spec.id = s.calls.some((k) => k.id === 'c0') ? 'c1' : 'c0'; s.calls.push(spec); }
        else { const n = clamp(inp.replace, 0, 1); spec.id = s.calls[n].id; s.calls[n] = spec; }
      }
    }
    if (inp.k === 'tone' && !c.toneDone) {
      c.toneDone = true;
      const t = CORNER.tones[inp.id];
      const fit = toneFits(s, t.when);
      s.coach.trust = clamp(s.coach.trust + (fit ? t.fit : t.miss), 0, 1000);
      s.tone = fit ? { power: t.power, defense: t.defense } : { power: 0, defense: 0 };
      if (fit) me.stam = Math.min(me.tank, me.stam + t.stam);
    }
  }
  if (!bell) return;
  if (!c.toneDone) s.tone = { power: 0, defense: 0 };
  s.corner = null; s.phase = 'fight'; s.round++; s.clock = 0; s.pts = [0, 0]; s.roundKd = [0, 0];
  s.f.forEach((f, i) => {
    f.tank = Math.min(E.stamina.max + (i === 0 && setup.conditioning ? CAMP.conditioning.tank : 0), f.tank + CORNER.rest.tank);
    f.stam = Math.min(f.tank, f.stam + CORNER.rest.stam);
    f.wear = idiv(f.wear * CORNER.rest.wearPct, 100);
    f.swellL = idiv(f.swellL * CORNER.rest.swellPct, 100); f.swellR = idiv(f.swellR * CORNER.rest.swellPct, 100);
    f.kdRound = 0; f.x = i === 0 ? E.start : -E.start; f.z = 0; f.think = E.think.firstWait + rnd(s, E.think.spread); f.resetCd = 0; f.pressCd = 0;
    setAct(f, 'guard', 0);
  });
  s.coach.heat = 0;
  ev.push({ k: 'cornerEnd' }, { k: 'bell' });
}

/** Let any punch already thrown finish its way home without landing again. */
function lowerArms(f: Fighter): void {
  for (let n = 0; n < 2; n++) { const a = f.arms[n as 0 | 1]; if (a && ++a.t >= a.dur) f.arms[n as 0 | 1] = null; }
}

function countTick(s: Fight, ev: Ev[]): void {
  const c = s.count!;
  const f = s.f[c.who as 0 | 1];
  f.t++;
  c.t++;
  // The other man lets his hands down and walks to the farther neutral corner, then comes back out once the man is up.
  const o = s.f[(1 - c.who) as 0 | 1];
  lowerArms(o);
  if (c.t === E.count.turnAway) setAct(o, 'guard', 0); else o.t++;
  if (c.t > E.count.turnAway) {
    const side = f.x + f.z > 0 ? -1 : 1;
    const back = f.act === 'guard';
    const tx = back ? f.x : side * E.count.corner; const tz = back ? f.z : side * E.count.corner;
    const d = isqrt((tx - o.x) * (tx - o.x) + (tz - o.z) * (tz - o.z));
    if (d > (back ? E.near.neutralCorner : E.count.walk)) { o.x += idiv((tx - o.x) * E.count.walk, d); o.z += idiv((tz - o.z) * E.count.walk, d); }
  }
  if (f.act === 'up' && f.t >= 46) { setAct(f, 'guard', 0); }
  if (c.t % 60 === 0 && c.n < 10) {
    c.n++;
    ev.push({ k: 'count', n: c.n });
    if (c.n === c.upAt) { setAct(f, 'up', 46); ev.push({ k: 'up', f: c.who }); }
    if (c.n >= 10 && c.upAt > 10) { s.count = null; return finish(s, 1 - c.who, 'KO', ev); }
  }
  if (c.upAt <= 9 && c.n >= Math.max(8, c.upAt + 1) && f.act === 'guard') {
    s.count = null; s.phase = 'fight';
    f.hurt = 150; f.stam = Math.min(f.tank, f.stam + 200); f.think = 120; o.think = 20 + rnd(s, 30); o.mv = null;
  }
}

// ---------------------------------------------------------------- the tick

export function step(s: Fight, setup: FightSetup, inputs: Input[] = []): Ev[] {
  const ev: Ev[] = [];
  if (s.tick === 0 && !setup.tape) ev.push({ k: 'bell' });
  if (s.phase === 'over') { s.tick++; for (const f of s.f) { f.t++; lowerArms(f); } return ev; }
  if (s.phase === 'corner') { cornerTick(s, setup, inputs, ev); s.tick++; return ev; }
  if (s.phase === 'count') {
    if (inputs.some((x) => x.k === 'towel')) finish(s, 1, 'TOWEL', ev);
    else countTick(s, ev);
    s.tick++;
    return ev;
  }
  if (!setup.tape) coachTick(s, setup, inputs, ev);
  if ((s.phase as string) !== 'fight') { s.tick++; return ev; }
  const first = s.tick % 2;
  advance(s, setup, first, ev);
  advance(s, setup, 1 - first, ev);
  for (const i of [first, 1 - first]) {
    for (const a of s.f[i as 0 | 1].arms) if (a && a.t === a.hit && a.res === 0 && (s.phase as string) === 'fight') resolve(s, setup, i, a, ev);
  }
  // Keep them out of each other's laps.
  const g = gap(s);
  if (g < E.minGap && s.phase === 'fight') {
    const [ux, uz] = toward(s, 0);
    const push = idiv(E.minGap - g, 2) + 1;
    s.f[0].x -= idiv(ux * push, 1000); s.f[0].z -= idiv(uz * push, 1000);
    s.f[1].x += idiv(ux * push, 1000); s.f[1].z += idiv(uz * push, 1000);
  }
  if ((s.phase as string) === 'fight') {
    if (!setup.tape && s.f[0].cut >= E.ref.cut) finish(s, 1, 'CUT', ev);
    else if (!setup.tape && s.f[1].cut >= E.ref.cut) finish(s, 0, 'CUT', ev);
    else if (++s.clock >= (setup.roundTicks ?? E.roundTicks) && !setup.tape) endRound(s, setup, ev);
  }
  s.tick++;
  return ev;
}

export const clone = (s: Fight): Fight => structuredClone(s);

/** Run from the start, applying recorded inputs, up to (not including) tick `to`. */
export function replay(setup: FightSetup, inputs: Input[], to = 60000, onTick?: (s: Fight, ev: Ev[]) => void): Fight {
  const s = create(setup);
  let n = 0;
  while (s.tick < to && s.phase !== 'over') {
    const now: Input[] = [];
    while (n < inputs.length && inputs[n].t <= s.tick) now.push(inputs[n++]);
    const ev = step(s, setup, now);
    onTick?.(s, ev);
  }
  return s;
}

/** Fold the parts of the state that matter into a running 32-bit checksum. */
export function checksum(h: number, s: Fight): number {
  let x = hash(h, s.rng);
  for (const f of s.f) for (const v of [f.x, f.z, f.stam, f.tank, f.wear, f.bodyWear, f.t, f.landed, f.thrown, f.cut]) x = hash(x, v);
  return hash(hash(hash(x, s.coach.trust), s.pts[0]), s.pts[1]);
}
