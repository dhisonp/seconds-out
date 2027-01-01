// Runs a gym through the real screens: every press is a mouse click, a key or a tap on the real button.
// node tools/playthrough.ts [mac|ipad-wide|laptop|phone|...] [--seed=11] [--bot=good] [--shots] [--weeks=40]
import { mkdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';
import { C, WORKS } from '../src/career/data.ts';
import type { Boxer, Career } from '../src/career/types.ts';
import { poundsOver } from '../src/career/night.ts';
import { career as runCareer } from './manager.ts';
import { replay, step } from '../src/sim/engine.ts';
import type { Behavior, Trigger } from '../src/sim/types.ts';
// @ts-expect-error plain JavaScript helper
import { openGame } from './dev/game.mjs';

const args = process.argv.slice(2);
const opt = (k: string, d: string): string => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
/** Windows it has to work in. Points, then dots per point, then whether a finger or a mouse presses. */
const SIZES: Record<string, { w: number; h: number; dpr?: number; mobile?: boolean }> = {
  phone: { w: 390, h: 844, mobile: true }, laptop: { w: 1280, h: 800 },
  ipad: { w: 820, h: 1180, dpr: 2, mobile: true }, 'ipad-wide': { w: 1180, h: 820, dpr: 2, mobile: true },
  'ipad-mini-wide': { w: 1133, h: 744, dpr: 2, mobile: true }, 'ipad-old-wide': { w: 1024, h: 768, dpr: 2, mobile: true }, 'ipad-13': { w: 1032, h: 1376, dpr: 2, mobile: true }, 'ipad-13-wide': { w: 1376, h: 1032, dpr: 2, mobile: true },
  'ipad-half': { w: 590, h: 820, dpr: 2, mobile: true }, 'ipad-third': { w: 375, h: 1180, dpr: 2, mobile: true },
  'mac-small': { w: 800, h: 560, dpr: 2 }, mac: { w: 1440, h: 900, dpr: 2 }, 'mac-tall': { w: 700, h: 1000, dpr: 2 }, 'mac-big': { w: 2560, h: 1300 },
};
const size = Object.keys(SIZES).find((k) => args.includes(k)) ?? 'mac'; const Z = SIZES[size]; const laptop = !Z.mobile;
const seed = Number(opt('seed', '11')); const bot = opt('bot', 'good'); const weeks = Number(opt('weeks', '40'));
const dir = `media/screens/${size}`;
const shots = args.includes('--shots');
if (shots) rmSync(dir, { recursive: true, force: true });
if (shots) mkdirSync(dir, { recursive: true });

const g = await openGame({ dpr: shots ? 2 : 1, ...Z, seed, served: true });
const { page, adv, click } = g;
const player = await build({ entryPoints: ['tools/player.ts'], bundle: true, write: false, format: 'iife', globalName: 'Stand', target: 'es2022' });
await page.evaluate(`${player.outputFiles[0].text}; window.Stand = Stand;`);

let n = 0; const seen = new Set<string>(); const problems: string[] = [];
/** Text that spills out of its box, or buttons too small for a thumb. */
const inspect = async (name: string): Promise<void> => {
  const bad: string[] = await page.evaluate(() => {
    const out: string[] = []; const W = innerWidth; const H = innerHeight;
    const sheet = document.querySelector('.sheet:last-child, .ready, .modal');
    for (const el of document.querySelectorAll<HTMLElement>('#app button, #app p, #app h1, #app h2, #app td, #app b')) {
      if (sheet && !sheet.contains(el)) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (r.right > W + 1 || r.left < -1) out.push(`off the side: ${el.textContent}`);
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline' && !el.querySelector('.dot')) out.push(`text wider than its box: ${el.textContent}`);
      if (el.tagName === 'BUTTON' && r.height < (matchMedia('(hover: hover)').matches ? 20 : 34) && !el.classList.contains('rung')) out.push(`button ${Math.round(r.height)}px tall: ${el.textContent}`);
    }
    const p = document.querySelector<HTMLElement>('.modal .inner') ?? document.querySelector<HTMLElement>('.sheet:last-child') ?? document.querySelector<HTMLElement>('.panel')!;
    if (p.scrollHeight > p.clientHeight + 2 && !(p.matches('.inner') && p.querySelector('.offers'))) out.push(`panel scrolls by ${p.scrollHeight - p.clientHeight}px (${H})`);
    return out;
  });
  for (const b of bad) problems.push(`${size} ${name}: ${b}`);
};
const shot = async (name: string): Promise<void> => {
  if (seen.has(name)) return; seen.add(name); n++;
  // The little pop-and-slam entrances run on the clock on the wall, not the game's: jump them to where they end.
  await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish(); });
  await inspect(name);
  if (shots) await page.screenshot({ path: `${dir}/${String(n).padStart(2, '0')}-${name}.png` });
};

/** Runs game time until something needs the player: a call to press, the corner, or the end. */
interface Stop { why: 'call' | 'corner' | 'over' | 'payoff' | 'kd' | 'ignored'; id?: string }
const run = (): Promise<Stop> => page.evaluate(() => {
  const w = window as any; const app = w.SO.app; const live = app.live; const who = w.who;
  for (let i = 0; i < 4000; i++) {
    if (app.root.dataset.screen === 'corner') return { why: 'corner' };
    if (app.root.dataset.screen === 'result') return { why: 'over' };
    const tick = live.s.tick;
    if (w.lookedAt !== tick) { w.lookedAt = tick; const id = who.look(live.s); if (id) return { why: 'call', id }; }
    w.evs.length = 0;
    app.advance(1000 / 60, false);
    who.saw(w.evs);
    for (const e of w.evs) if (e.k === 'payoff' || e.k === 'kd') return { why: e.k }; else if (e.k === 'heard' && !e.ok) return { why: 'ignored' };
  }
  return { why: 'over' };
}) as Promise<Stop>;

const press = async (sel: string): Promise<void> => { if (laptop) await page.click(sel); else await page.tap(sel); };
const KEY: Record<string, string> = { body: '1', guard: '2', angle: '3', go: '4', c0: '5', c1: '6' };
/** On the laptop half the calls go through the keyboard. */
const call = async (id: string, nth: number): Promise<void> => { if (laptop && nth % 2) await page.keyboard.press(KEY[id]); else await press(`[data-call="${id}"]`); };
const mark = async (t: Trigger, b: Behavior): Promise<void> => { await click('#mark'); await click(`[data-t="${t}"]`); await click(`[data-b="${b}"]`); await shot('sentence'); await click('#write'); };
/** The career as it stands, read from the page. The stand-in only uses what a person would know by now, apart from the habits: those he's taken to have spotted. */
const career = (): Promise<Career> => page.evaluate(() => JSON.parse(JSON.stringify((window as any).SO.app.career)));
const at = (): Promise<string> => page.evaluate(() => (window as any).SO.app.root.dataset.screen);
const has = async (q: string): Promise<boolean> => !!(await page.$(q));
const card = (m: Boxer): string => `.card[data-man="${m.id}"]`;

/** Turn the window on its side in the middle of a round and back again. The fight must not notice. */
const turnOver = async (): Promise<void> => {
  const look = (): Promise<{ tick: number; screen: string; mode: string; fits: boolean }> => page.evaluate(() => { const a = (window as any).SO.app; const c = document.querySelector('canvas')!.getBoundingClientRect(); const r = document.querySelector('.ring')!.getBoundingClientRect(); return { tick: a.live.s.tick, screen: a.root.dataset.screen, mode: a.root.dataset.mode, fits: Math.abs(c.width - r.width) < 6 && Math.abs(c.height - r.height) < 6 }; });
  const turn = async (width: number, height: number): Promise<void> => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))); };
  const was = await look(); await turn(Z.h, Z.w); const mid = await look(); if (size !== 'phone') await inspect('turned'); if (shots) await page.screenshot({ path: `${dir}/00-turned.png` });
  await turn(Z.w, Z.h); const now = await look();
  if (mid.tick !== was.tick || now.tick !== was.tick || mid.screen !== 'fight' || now.screen !== 'fight' || !mid.fits || !now.fits || now.mode !== was.mode) problems.push(`${size}: turning the window upset the fight ${JSON.stringify([was, mid, now])}`);
};

/** Start from a gym a stand-in manager ran to the edge of something: the night he wins the belt, or the Friday he can't pay. */
const from = opt('from', '');
const edge = (): string => {
  if (from === 'belt') {
    for (let sd = 1000; sd < 1200; sd++) {
      let was = ''; let last = '';
      const o = runCareer('manager', sd, 60, (a, c) => {
        if (a.k !== 'night' && a.k !== 'monday' && !c.end) last = JSON.stringify(c);
        if (a.k === 'night' && c.end === 'champ') was = last;
      });
      if (o.champ && was) return was;
    }
    throw new Error('No championship fixture found');
  }
  if (from !== 'broke') return '';
  // Nobody running the gym sensibly goes under any more, so make the bad Friday by hand: no members to speak of, nothing in the tin, out of grace.
  let last = ''; runCareer('sleepwalker', 1000, 10, (a, c) => { if (a.k !== 'night' && a.k !== 'monday' && !c.end) last = JSON.stringify(c); });
  return JSON.stringify({ ...JSON.parse(last), members: C.members.min, money: -500, low: C.grace });
};

const report: string[] = []; const count: Record<string, number> = {}; const tick = (k: string): void => { count[k] = (count[k] ?? 0) + 1; };

/** Close whatever has opened by itself: Walt, last week's news, someone at the door. */
async function answer(): Promise<void> {
  for (let i = 0; i < 6; i++) {
    if (await has('.modal [data-door]')) { await adv(1800); await shot('knock'); await click(`[data-door="${i % 2 ? 'b' : 'a'}"]`); await shot('knock-after'); tick('knocks'); }
    else if (await has('.modal .shut')) { if (await has('.news')) await shot('monday'); else await shot('walt'); await click('.modal .shut'); }
    else if (await at() === 'kids') {
      await adv(1500); await shot('kids'); const c = await career(); const n = c.kids.length; if (n > 1) { await click(`.kid[data-kid="${n - 1}"]`); await adv(900); }
      if (c.men.length < C.start.stable) { await click('#takekid'); tick('signed kids'); } else await click('#nokid');
    } else return;
  }
}
/** What a sensible trainer sets each man, by the same rule the stand-in managers use. */
const work = (m: Boxer): Boxer['work'] => { const w = m.bout?.weeks ?? 9; const light = m.weight !== 'heavy'; if (m.fresh < 40) return 'rest'; if (w === 1) return m.over > 1 && light ? 'road' : 'rest'; if (m.over > w * 2 && light) return 'road'; if (m.sharp < 60 && w <= 4) return 'spar'; return (['bags', 'slips', 'spar', 'road'] as const).map((k) => ({ k, room: m.top[C.work[k].main as 'hands'] - m.stats[C.work[k].main as 'hands'] })).sort((a, b) => b.room - a.room)[0].k; };

async function phone(): Promise<void> {
  await click('#phone'); await adv(100); await shot('phone');
  for (let guard = 0; guard < 6; guard++) {
    const c = await career(); const o = c.offers.filter((x) => { const m = c.men.find((q) => q.id === x.man)!; const r = c.rivals[x.rival]; return Object.values(r.stats).reduce((a, b) => a + b, 0) / 6 < Object.values(m.stats).reduce((a, b) => a + b, 0) / 60 + 17; }).sort((a, b) => c.ladder[c.rivals[a.rival].weight].indexOf(a.rival) - c.ladder[c.rivals[b.rival].weight].indexOf(b.rival))[0]; if (!o) break;
    const q = `[data-offer="${o.id}"]`; if (!o.timed && !seen.has('asked-time')) { await click(`${q} [data-act="time"]`); await shot('asked-time'); tick('asked for time'); }
    await click(`${q} [data-act="accept"]`); tick('signed fights'); await shot('signed');
  }
  await click('.modal .shut');
}
/** The gym window and the books: evenings on the gym itself, entries, things to buy. */
async function around(): Promise<void> {
  let c = await career(); await click('#jobs'); await adv(60); await shot(c.week > 9 ? 'jobs-later' : 'jobs');
  await click('[data-tab="shop"]'); await shot('shop');
  for (const g of ['bags', 'speed', 'sign', 'cuts', 'canvas', 'showers'] as const) { c = await career(); if (!c.gear.includes(g) && c.money > C.gear[g].cost + 150) { await click(`[data-buy="${g}"]`); tick('gear'); break; } }
  await click('[data-tab="week"]');
  for (const m of (await career()).men) { const q = `.jobs [data-cup="${m.id}"]`; if (m.fresh > 50 && (await career()).money > 100 && await has(q)) { await click(q); tick('tournaments'); await shot('jobs-entered'); } }
  c = await career(); if (c.evenings > 0 && c.money > 200 && c.members > 16 && await has('#job-show:not([disabled])')) { await click('#job-show'); tick('club nights'); }
  c = await career(); if (c.evenings > 0 && c.members < 30 && c.money > 100 && await has('#job-flyers:not([disabled])')) { await click('#job-flyers'); tick('flyers'); }
  c = await career(); if (c.evenings > 1 && await has('#job-class:not([disabled])')) { await click('#job-class'); tick('classes'); }
  await click('.modal .shut');
}
async function week(): Promise<void> {
  let c = await career(); await adv(700); await shot('gym'); if (c.week > 9 && c.men.length > 2) await shot('gym-later'); if (c.men.some((m) => m.out)) await shot('gym-injured');
  if (c.men.some((m) => !m.bout && !m.out && c.offers.some((o) => o.man === m.id))) await phone();
  c = await career(); if (c.week === 2 || c.week === 12) { for (const w of ['books', 'ladder', 'jobs', 'tapes']) { await click(`#${w}`); await adv(60); await shot(`${w}${c.week > 9 ? '-later' : ''}`); await click('.modal .shut'); } await click(`${card(c.men[0])} .id`); await shot(`file${c.week > 9 ? '-later' : ''}`); await click('.modal .shut'); }
  for (const m of c.men) if (!m.out) for (let i = 0; i < 5 && (await career()).men.find((x) => x.id === m.id)!.work !== work(m); i++) await click(`${card(m)} [data-work="next"]`);
  void WORKS;
  for (const id of c.men.filter((m) => m.bout).sort((a, b) => a.bout!.weeks - b.bout!.weeks).map((m) => m.id)) {
    c = await career(); let m = c.men.find((x) => x.id === id)!; const r = c.rivals[m.bout!.rival]; const seenReels = c.files[r.id]?.reels.length ?? 0;
    if (seenReels < 2 && c.evenings > 0) {
      await click(seenReels ? `${card(m)} [data-do="reel"]` : `${card(m)} [data-do="reel"]`); if (seenReels) await click('#nextreel'); await adv(2200); await shot('tape'); tick('reels');
      if (!seen.has('buttons')) { seen.add('buttons'); await press('#play'); await press('#on'); await press('#on'); await press('#back'); await press('#speed'); await press('#play'); await adv(900); }
      const h = r.habits[seenReels]; if ((c.files[r.id]?.notes.length ?? 0) < 2) await mark(h.trigger, h.behavior); await adv(900); await shot('tape-notes');
      if ((await career()).evenings > 0 && seenReels === 0) { await click('#nextreel'); await adv(1500); tick('reels'); await mark(r.habits[1].trigger, r.habits[1].behavior); await shot('tape-two'); }
      await click('#togym');
    }
    c = await career(); m = c.men.find((x) => x.id === id)!;
    if (c.evenings > 0 && !m.out) {
      const n = (c.files[r.id]?.notes ?? []).findIndex((q) => (m.knows[q.behavior] ?? 0) < C.drill.levels);
      if (n >= 0) { await click(`${card(m)} [data-do="pads"]`); await click(`[data-id="n${n}"]`); await adv(1100); await shot('pads'); await click('#work'); await adv(700); await shot('pads-done'); tick('pads'); await click('#togym'); }
    }
  }
  c = await career(); const own = c.men.find((m) => !m.out && m.watched < 3);
  if (c.evenings > 0 && own) { await click(`${card(own)} [data-do="spar"]`); await adv(2400); await shot('spar'); if (own.watched && !own.notes.length && own.flaws[0]) await mark(own.flaws[0].trigger, own.flaws[0].behavior); await click('#togym'); tick('sparring watched'); }
  c = await career(); if (c.evenings > 0 && c.men[0] && !c.men[0].out && c.money > 200 && c.week % 3 === 0) { await click(`${card(c.men[0])} [data-do="talk"]`); await shot('talk'); await click('.modal .shut'); tick('meals'); }
  await around();
  if (laptop && c.week % 2) { await page.keyboard.press('e'); await adv(34); } else await click('#end');
  if (await has('#endyes')) { await shot('end-confirm'); await click('#endyes'); tick('asked before ending'); }
}

/** The bell, the calls, the corners, all the way to the result. */
async function corner(n: number): Promise<void> {
  await click('#corner'); await adv(400); await shot('ready'); await click('#bell');
  await page.evaluate(([b, sd]: [string, number]) => { const w = window as any; w.who = new w.Stand.Player(b, sd); w.evs = []; w.lookedAt = -1; const live = w.SO.app.live; const was = live.onEvents; live.onEvents = (ev: unknown[], s: unknown) => { w.evs.push(...ev); was(ev, s); }; }, [bot, seed + n * 97]);
  if (n === 1) {
    await click('#stop-fight');
    const tickNow=()=>page.evaluate(()=>(window as any).SO.app.live.s.tick);
    const stopped=await tickNow();
    await adv(1200);
    if (stopped!==await tickNow()) problems.push('the fight continued on pause');
    await click('#resume-fight'); tick('resumed');
  }
  let calls = 0; let pays = 0;
  if (n === 3) { // the towel: a short press must not count, a full second must
    const hold = async (ms: number): Promise<string> => { if (laptop) await page.keyboard.down('t'); else { const b = (await (await page.$('#towel'))!.boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); } await adv(ms); if (ms > 500 && ms < 1000) await shot('towel-held'); if (laptop) await page.keyboard.up('t'); else await page.mouse.up(); await adv(100); return page.evaluate(() => (window as any).SO.app.live.s.phase); };
    await adv(900); const short = await hold(700); if (short !== 'fight') problems.push(`towel: ended after 0.7 s (${short})`); count.towelTried = 1;
  }
  if (n === 4) { await adv(900); await click('[data-speed="2"]'); await adv(900); await click('[data-skip="bell"]'); tick('skipped to the bell'); }
  if (n === 7) { // hand it to Walt half way through
    await adv(2500); await click('[data-speed="4"]'); await adv(900); await click('[data-skip="end"]'); await click('[data-skip="end"]'); tick('skipped to the result');
  }
  for (;;) {
    if (n === 7) break;
    const s = await run();
    if (s.why === 'call') { await call(s.id!, calls); calls++; if (!seen.has('fight-ready')) { await adv(300); await shot('fight-ready'); } }
    else if (s.why === 'payoff') { pays++; if (!seen.has('fight-landed')) { await adv(260); await shot('fight-landed'); await turnOver(); } }
    else if (s.why === 'kd') { if (!seen.has('fight-down')) { await adv(3600); await shot('fight-down'); } }
    else if (s.why === 'ignored') { if (!seen.has('fight-ignored')) { await adv(300); await shot('fight-ignored'); } }
    else if (s.why === 'corner') {
      await adv(1500); await shot('corner'); const round: number = await page.evaluate(() => (window as any).SO.app.live.s.round);
      if (round === 2 && !count.swaps && await page.evaluate(() => (window as any).SO.app.live.s.calls.length > 1)) { await click('[data-act="habit"]'); await click('[data-t="flurry"]'); await click('[data-b="breather"]').catch(() => click('[data-b]')); await click('#write'); if (await has('.sheet .opt')) { await shot('corner-swap'); await click('.sheet .opt:nth-child(2)'); } await click('[data-act="treat"]'); tick('swaps'); }
      else { await click('[data-act="breathe"]'); await click('[data-act="plan"]'); await shot('corner-plan'); await click('.opt:not([disabled])'); }
      await click(`[data-tone="${['calm', 'honest', 'hard'][round % 3]}"]`); await adv(500); await shot('corner-told'); await click('#out'); await adv(60);
    } else break;
  }
  await adv(1500); count.calls = (count.calls ?? 0) + calls; count['answers landed'] = (count['answers landed'] ?? 0) + pays; tick('fights worked');
  // The fight on the screen must be the fight the engine plays from the same setup and presses, and the career must agree who won.
  const log = await page.evaluate(() => { const l = (window as any).SO.app.session.log; return JSON.parse(JSON.stringify({ setup: l.setup, inputs: l.inputs, end: l.end })); });
  const alone = replay(log.setup, log.inputs); while (alone.tick < log.end.tick) step(alone, log.setup); if (JSON.stringify(alone) !== JSON.stringify(log.end)) problems.push(`fight ${n}: the engine alone plays a different fight`);
}

const save = from ? edge() : '';
if (save) { await page.evaluate((s: string) => localStorage.setItem('seconds-out', s), save); await page.reload(); await page.evaluate(() => document.fonts.ready); await page.evaluate(() => { (window as any).SO.app.manual = true; }); await page.evaluate(`${player.outputFiles[0].text}; window.Stand = Stand;`); await adv(1500); await shot('title-saved'); await click('#career'); await click('#carryon'); }
else {
  // Make a boxer the long way, touching every page of the builder.
  await adv(2500); await shot('title'); await click('#career'); await click('#start'); await adv(900); await shot('builder-who');
  await page.fill('#in-first', 'Robin'); await page.fill('#in-last', 'Okafor-Hale'); await click('#more-nick'); await click('[data-field="temper"] [data-v="hungry"]'); await shot('builder-who-typed');
  await click('#next'); await click('[data-field="hair"] [data-v="braids"]'); await click('[data-field="beard"] [data-v="goatee"]'); await click('[data-field="mark"] [data-v="scar"]'); await adv(400); await shot('builder-face');
  await click('#next'); await click('[data-field="height"] [data-v="tall"]'); await click('[data-view="back"]'); await adv(400); await shot('builder-body');
  await click('#next'); await click('[data-field="trunks"] [data-v="black"]'); await click('[data-field="trim"] [data-v="gold"]'); await adv(400); await shot('builder-kit');
  await click('#next'); await click('[data-field="combo"] [data-v="c12b3"]'); await click('[data-field="cheer"] [data-v="one"]'); await adv(700); await shot('builder-style');
  await click('#next'); await click('[data-field="flaw"] .nudge:last-child'); await shot('builder-stats');
  await click('#next'); await shot('builder-card-short'); await click('#spend'); await click('[data-stat="hands"] .nudge:last-child'); await click('[data-stat="feet"] .nudge:last-child'); await click('#next'); await adv(400); await shot('builder-card'); await click('#sign'); await adv(600);
  const me = (await career()).men[0]; if (me.name !== 'Robin Okafor-Hale' || me.temper !== 'hungry' || me.look.hair !== 'braids' || me.look.trunks !== 'black' || me.cheer !== 'one' || !me.combos.includes('c12b3')) problems.push(`the man made is not the man chosen: ${JSON.stringify([me.name, me.temper, me.look.hair, me.look.trunks, me.cheer, me.combos])}`);
}
let fights = 0; let reloaded = false;
for (let guard = 0; guard < weeks * 4; guard++) {
  await answer(); const s = await at(); const c = await career();
  if (s === 'gym') {
    if (c.week > weeks) break;
    if (c.week === 4 && !reloaded && !from) { // close the window and come back: the gym must be exactly as it was
      reloaded = true; const was = JSON.stringify(c); const kept = await page.evaluate(() => localStorage.getItem('seconds-out')); await page.reload(); await page.evaluate(() => document.fonts.ready); const after = await page.evaluate(() => localStorage.getItem('seconds-out')); if (after !== kept) problems.push(`reload: save was ${kept?.length ?? 'missing'} characters, is ${after?.length ?? 'missing'}`); await page.evaluate(() => { (window as any).SO.app.manual = true; }); await page.evaluate(`${player.outputFiles[0].text}; window.Stand = Stand;`); await adv(1500); await shot('title-saved'); await click('#career'); await click('#carryon'); if (JSON.stringify(await career()) !== was) problems.push('the saved gym came back different');
    }
    if (from === 'broke') { await click('#end'); if (await has('#endyes')) await click('#endyes'); } else await week();
  } else if (s === 'night') {
    fights++; await adv(700); await shot('night'); const m = c.men.find((x) => x.id === c.nights[0])!; if (poundsOver(m)) { await shot('night-over'); await click('[data-how="sweat"]'); }
    const radio = !!from || fights % 3 === 2 || fights > 7; const just = !from && fights % 5 === 0;
    if (just) { await click('#justresult'); await adv(600); tick('results only'); }
    else if (radio) { await click('#radio'); await adv(6000); await shot('radio'); await click('#skip'); await adv(200); await shot('radio-end'); await click('#off'); tick('fights on the radio'); await adv(1200); } else await corner(fights);
    await shot(radio ? 'result-radio' : 'result'); const now = await career(); const me = now.men.find((x) => x.id === m.id); if (me?.past[0]) report.push(`week ${c.week}: ${me.name} ${me.past[0].won > 0 ? 'beat' : me.past[0].won < 0 ? 'lost to' : 'drew with'} ${me.past[0].name} (${me.past[0].method})${radio ? ', radio' : ''}, $${now.money}`);
    if (fights % 2) { await click('#runtape'); await adv(1400); await shot('aftermath'); if (await has('[data-watch]')) { await click('[data-watch]'); await adv(900); } if (await has('#rematch') && fights < 5) { await click('#rematch'); tick('rematches'); } else await click('#togym'); } else await click('#togym');
  } else if (s === 'end') { await adv(1200); await shot(`end-${c.end}`); report.push(`week ${c.week}: ${c.end}`); if (c.end === 'broke') break; await click('#carry'); await answer(); await shot('gym-champion'); break; }
  else { problems.push(`lost on "${s}"`); break; }
}
console.log(report.join('\n')); console.log('did:', JSON.stringify(count));
console.log('screens seen:', [...seen].join(', '));
console.log('layout problems:', problems.length ? '\n  ' + [...new Set(problems)].join('\n  ') : 'none');
console.log('console errors:', g.errors.length ? g.errors : 'none', '| network requests:', g.requests.length ? g.requests : 'none');
await g.browser.close();
process.exit(g.errors.length || g.requests.length ? 1 : 0);
