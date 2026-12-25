// Plays a whole session through the real screens: every press is a mouse click or tap on the real button.
// node tools/playthrough.ts [phone|laptop|ipad|ipad-wide|...] [--seed=11] [--bot=good] [--shots] [--opps=3]
import { mkdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';
import { OPPONENTS } from '../src/sim/build.ts';
import { CORNER } from '../src/sim/config.ts';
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
const size = Object.keys(SIZES).find((k) => args.includes(k)) ?? 'phone'; const Z = SIZES[size]; const laptop = !Z.mobile;
const seed = Number(opt('seed', '11')); const bot = opt('bot', 'good'); const opps = Number(opt('opps', '3'));
const dir = `media/screens/${size}`;
const shots = args.includes('--shots');
if (shots) rmSync(dir, { recursive: true, force: true });
if (shots) mkdirSync(dir, { recursive: true });

const g = await openGame({ dpr: shots ? 2 : 1, ...Z, seed });
const { page, adv, click } = g;
const player = await build({ entryPoints: ['tools/player.ts'], bundle: true, write: false, format: 'iife', globalName: 'Stand', target: 'es2022' });
await page.evaluate(`${player.outputFiles[0].text}; window.Stand = Stand;`);

let n = 0; const seen = new Set<string>(); const problems: string[] = [];
/** Text that spills out of its box, or buttons too small for a thumb. */
const inspect = async (name: string): Promise<void> => {
  const bad: string[] = await page.evaluate(() => {
    const out: string[] = []; const W = innerWidth; const H = innerHeight;
    const sheet = document.querySelector('.sheet:last-child, .ready');
    for (const el of document.querySelectorAll<HTMLElement>('#app button, #app p, #app h1, #app h2, #app td, #app b')) {
      if (sheet && !sheet.contains(el)) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (r.right > W + 1 || r.left < -1) out.push(`off the side: ${el.textContent}`);
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline') out.push(`text wider than its box: ${el.textContent}`);
      if (el.tagName === 'BUTTON' && r.height < 34) out.push(`button ${Math.round(r.height)}px tall: ${el.textContent}`);
    }
    const p = document.querySelector<HTMLElement>('.sheet:last-child') ?? document.querySelector<HTMLElement>('.panel')!;
    if (p.scrollHeight > p.clientHeight + 2) out.push(`panel scrolls by ${p.scrollHeight - p.clientHeight}px (${H})`);
    return out;
  });
  for (const b of bad) problems.push(`${size} ${name}: ${b}`);
};
const shot = async (name: string): Promise<void> => {
  if (seen.has(name)) return; seen.add(name); n++;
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
const mark = async (t: Trigger, b: Behavior): Promise<void> => {
  await click('#mark'); await click(`[data-t="${t}"]`); await click(`[data-b="${b}"]`); await shot('tape-sentence'); await click('#write');
};

/** Turn the window on its side in the middle of a round and back again. The fight must not notice. */
const turnOver = async (): Promise<void> => {
  const at = (): Promise<{ tick: number; screen: string; side: string; fits: boolean }> => page.evaluate(() => { const a = (window as any).SO.app; const c = document.querySelector('canvas')!.getBoundingClientRect(); const r = document.querySelector('.ring')!.getBoundingClientRect(); return { tick: a.live.s.tick, screen: a.root.dataset.screen, side: a.root.dataset.side, fits: Math.abs(c.width - r.width) < 6 && Math.abs(c.height - r.height) < 6 }; });
  const turn = async (width: number, height: number): Promise<void> => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))); };
  const was = await at(); await turn(Z.h, Z.w); const mid = await at(); if (size !== 'phone') await inspect('turned');
  if (shots) await page.screenshot({ path: `${dir}/00-turned.png` });
  await turn(Z.w, Z.h); const now = await at();
  if (mid.tick !== was.tick || now.tick !== was.tick || mid.screen !== 'fight' || now.screen !== 'fight' || !mid.fits || !now.fits || now.side !== was.side) problems.push(`${size}: turning the window upset the fight ${JSON.stringify([was, mid, now])}`);
};

const report: string[] = [];
await adv(2500); await shot('title');
await click('#start'); await adv(1500); await shot('fighter-who');
await click('#next'); await adv(400); await shot('fighter-points');
await click('#next'); await adv(400); await click('.line:nth-child(4)'); await shot('fighter-flaw');
await click('#next'); // the flaw bought two more points: spend them
await click('.stat:nth-of-type(2) .nudge:last-child'); await click('.stat:nth-of-type(4) .nudge:last-child');
await click('#next'); await click('#surprise'); await adv(200); await shot('fighter-surprise');
await click('#sign');

for (let o = 0; o < opps; o++) {
  const him = OPPONENTS[o];
  await adv(2200); await shot('tape');
  await press('#play'); await press('#on'); await press('#on'); await press('#back'); await press('#speed'); await press('#play'); await adv(1500);
  await mark(him.habits[0].trigger, him.habits[0].behavior);
  await click('.tab:nth-child(2)'); await adv(2000); await click('.ink');
  await click('.tab:nth-child(3)'); await adv(1200); await click('.ink');
  await mark(him.habits[1].trigger, him.habits[1].behavior); await adv(800); await shot('tape-marks');
  await click('#camp');
  let won = false;
  for (let attempt = 0; attempt < 6 && !won; attempt++) {
    await adv(1200); await click('[data-id="m0"]'); await click('[data-id="m1"]'); await shot('camp');
    await click('#fight'); await adv(400); await shot('ready');
    await click('#bell');
    await page.evaluate(([b, sd]: [string, number]) => {
      const w = window as any; w.who = new w.Stand.Player(b, sd); w.evs = []; w.lookedAt = -1;
      const live = w.SO.app.live; const was = live.onEvents; live.onEvents = (ev: unknown[], s: unknown) => { w.evs.push(...ev); was(ev, s); };
    }, [bot, seed + o * 97 + attempt * 13]);
    let calls = 0; let pays = 0;
    for (;;) {
      const s = await run();
      if (s.why === 'call') {
        await call(s.id!, calls); calls++;
        if (!seen.has('fight-ready')) { await adv(300); await shot('fight-ready'); }
      } else if (s.why === 'payoff') { pays++; if (!seen.has('fight-landed')) { await adv(260); await shot('fight-landed'); await turnOver(); } }
      else if (s.why === 'kd') { if (!seen.has('fight-down')) { await adv(3600); await shot('fight-down'); } }
      else if (s.why === 'ignored') { if (!seen.has('fight-ignored')) { await adv(300); await shot('fight-ignored'); } }
      else if (s.why === 'corner') {
        await adv(1500); await shot('corner');
        const round: number = await page.evaluate(() => (window as any).SO.app.live.s.round);
        if (round === 2 && o === 1) {
          // Tell him something new: he can only hold two calls, so one has to go. Then put the old one back next time.
          await click('[data-act="habit"]'); await click('[data-t="jab"]'); await click('[data-b="dropRight"]'); await click('#write');
          await shot('corner-swap'); await click('.sheet .opt:nth-child(2)'); await click('[data-act="treat"]');
          const now: string = await page.evaluate(() => (window as any).SO.app.live.queue ? JSON.stringify((window as any).SO.app.live.s.calls.map((c: any) => c.behavior)) : '');
          if (!now.includes('dropRight')) problems.push(`the new call did not take: ${now}`);
        } else if (round === 3 && o === 1) {
          await click('[data-act="habit"]'); const h = him.habits[1]; await click(`[data-t="${h.trigger}"]`); await click(`[data-b="${h.behavior}"]`); await click('#write');
          await click('.sheet .opt:nth-child(2)'); await click('[data-act="breathe"]');
        } else {
          await click('[data-act="breathe"]');
          await click('[data-act="plan"]'); await shot('corner-plan'); await click('.opt:not([disabled])');
        }
        await click(`[data-tone="${['calm', 'honest', 'hard'][round % 3]}"]`); await adv(500); await shot('corner-told');
        await click('#out'); await adv(60);
      } else break;
    }
    await adv(1500); await shot('result');
    const res = await page.evaluate(() => { const l = (window as any).SO.app.session.log.end; return { ...l.result, round: l.round }; });
    won = res.winner === 0;
    // The fight just played on screen must be the fight the engine plays from the same setup and presses.
    const log = await page.evaluate(() => { const l = (window as any).SO.app.session.log; return JSON.parse(JSON.stringify({ setup: l.setup, inputs: l.inputs, end: l.end })); });
    const alone = replay(log.setup, log.inputs); while (alone.tick < log.end.tick) step(alone, log.setup);      // the screen lingers a moment after the last bell
    if (JSON.stringify(alone) !== JSON.stringify(log.end)) problems.push(`${him.name} #${attempt + 1}: the engine alone plays a different fight`);
    report.push(`${him.name} #${attempt + 1}: ${won ? 'won' : res.winner === 1 ? 'lost' : 'drew'} ${res.method} round ${res.round}; ${calls} calls, ${pays} landed`);
    await click('#runtape'); await adv(1400); await shot(won ? 'aftermath' : 'aftermath-lost');
    const w = await page.$('[data-watch]'); if (w) { await w.click(); await adv(900); }
    if (!won) await click('#rematch');
  }
  if (!won) { report.push('gave up after six tries'); break; }
  if (o < 2) await click('#nextopp');
  else { await click('#restart'); await adv(500); }
}

// Last: a fight with an empty notebook, a letting-go that doesn't count, then the towel.
if (await page.$('#quick')) {
  await click('#quick'); await adv(600); await click('#camp'); await adv(300); await shot('camp-no-notes');
  await click('[data-id="conditioning"]'); await click('[data-id="c123"]'); await click('#fight'); await click('#bell'); await adv(1500); await shot('fight-one-call');
  const hold = async (ms: number): Promise<string> => {
    if (laptop) await page.keyboard.down('t'); else { const b = (await (await page.$('#towel'))!.boundingBox())!; await page.mouse.move(b.x + 40, b.y + b.height / 2); await page.mouse.down(); }
    await adv(ms); if (ms > 500 && ms < 1000) await shot('towel-held');
    if (laptop) await page.keyboard.up('t'); else await page.mouse.up();
    await adv(100); return page.evaluate(() => (window as any).SO.app.live.s.phase);
  };
  const short = await hold(700); const long = await hold(1080);
  if (short !== 'fight' || long !== 'over') problems.push(`towel: after 0.7 s ${short}, after 1.08 s ${long}`);
  await adv(500); await shot('towel-in'); await adv(2500); await shot('result-towel');
  await click('#runtape'); await adv(900); await shot('aftermath-no-notes');
  report.push('towel: a short press did nothing, a full second ended it');
}
void CORNER;
console.log(report.join('\n'));
console.log('screens seen:', [...seen].join(', '));
console.log('layout problems:', problems.length ? '\n  ' + [...new Set(problems)].join('\n  ') : 'none');
console.log('console errors:', g.errors.length ? g.errors : 'none', '| network requests:', g.requests.length ? g.requests : 'none');
await g.browser.close();
process.exit(g.errors.length || g.requests.length ? 1 : 0);
