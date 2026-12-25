// Films the real game, one frame at a time, so the video plays at true speed however slowly the frames were made.
// node tools/capture.ts gameplay|tour      -> media/gameplay.mp4 or media/tour.mp4
// The whole script runs once without filming to learn its length, then several copies each film their own stretch of it.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import type { Career } from '../src/career/types.ts';
import { measure, write } from '../src/view/letters.ts';
import { hex, Px } from '../src/view/px.ts';
import { savePng } from './png.ts';
// @ts-expect-error plain JavaScript helper
import { openGame } from './dev/game.mjs';

const FPS = 30; const W = 960; const H = 600; const BAND = 24;      // caption band, in picture pixels
interface Cap { f: number; text: string }
interface Seen { k: string; tick: number; round: number; note: string }
interface Range { from: number; to: number; file: string }
interface Out { frames: number; caps: Cap[]; cues: unknown[]; seen: Seen[]; pcm: string; errors: string[]; requests: string[]; marks: Record<string, number> }

/** Thrown when a copy has filmed its stretch, so it stops there instead of clicking on through the rest. */
class Cut extends Error {}

const KEY: Record<string, string> = { body: '1', guard: '2', angle: '3', go: '4', c0: '5', c1: '6' };
class Camera {
  frames = 0; caps: Cap[] = []; seen: Seen[] = []; marks: Record<string, number> = {}; g: any; page: any; private cdp: any; private enc: ReturnType<typeof spawn> | null = null; private range: Range | null;
  constructor(range: Range | null) { this.range = range; }
  async open(seed: number): Promise<void> {
    this.g = await openGame({ w: W, h: H, dpr: 1, seed }); this.page = this.g.page; this.cdp = await this.page.context().newCDPSession(this.page);
    const p = await build({ entryPoints: ['tools/player.ts'], bundle: true, write: false, format: 'iife', globalName: 'Stand', target: 'es2022' });
    await this.page.evaluate(`${p.outputFiles[0].text}; window.Stand = Stand;`);
    await this.page.evaluate(() => {
      const w = window as any; const a = w.SO.app; w.film = []; w.vt = 0; a.time = 0; a.sound.log = w.film; a.sound.clock = () => w.vt; w.evs = []; w.who = null; w.seen = [];
      // The browser's own pointer isn't in the pictures, so draw one.
      const m = document.createElement('canvas'); m.id = 'finger'; m.width = 9; m.height = 13; m.style.cssText = 'position:fixed;z-index:99;left:0;top:0;width:calc(var(--u)*9);height:calc(var(--u)*13);pointer-events:none;image-rendering:pixelated;visibility:hidden'; const g = m.getContext('2d')!;
      ['X', 'XX', 'XoX', 'XooX', 'XoooX', 'XooooX', 'XoooooX', 'XooooooX', 'XoooooXXX', 'XooXooX', 'XoX XooX', 'XX  XooX', '     XX'].forEach((row, y) => [...row].forEach((c, x) => { if (c !== ' ') { g.fillStyle = c === 'X' ? '#181430' : '#ffffff'; g.fillRect(x, y, 1, 1); } })); document.body.append(m);
    });
    if (this.range) this.enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264rgb', '-crf', '0', '-preset', 'ultrafast', this.range.file], { stdio: ['pipe', 'inherit', 'inherit'] });
  }
  say(text: string): void { this.caps.push({ f: this.frames, text }); }
  get done(): boolean { return !!this.range && this.frames >= this.range.to; }
  /** One frame of film: two engine ticks, with the stand-in player's presses made on the real buttons in between. */
  async frame(): Promise<void> {
    const n = this.frames; const film = !!this.range && n >= this.range.from; const draw = film || n % 6 === 0 || (!!this.range && n >= this.range.from - 12);
    // Runs the ticks of this frame in the page, and stops early if the stand-in wants to press something.
    const ticks = (half: number, skip: boolean): Promise<{ id: string; half: number } | null> => this.page.evaluate(([f, from, fps, dr, sk]: [number, number, number, boolean, boolean]) => {
      const w = window as any; const a = w.SO.app;
      for (let i = from; i < 2; i++) {
        w.vt = (f + i / 2) / fps;
        if (!(sk && i === from) && w.who && a.root.dataset.screen === 'fight' && a.live.running) { const id = w.who.look(a.live.s); if (id) return { id, half: i }; }
        w.evs.length = 0; a.advance(1000 / 60, dr && i === 1); w.who?.saw(w.evs);
      }
      // The stylesheet's own movement runs on film time too.
      if (dr) for (const m of document.getAnimations() as any[]) { m.born ??= w.vt; m.pause(); m.currentTime = (w.vt - m.born) * 1000; }
      return null;
    }, [n, half, FPS, draw, skip]);
    for (let hit = await ticks(0, false); hit; hit = await ticks(hit.half, true)) await this.page.keyboard.press(KEY[hit.id]);
    if (film) { const s = await this.cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true }); if (!this.enc!.stdin!.write(Buffer.from(s.data, 'base64'))) await new Promise((r) => this.enc!.stdin!.once('drain', r)); }
    this.frames++; if (this.done) throw new Cut(); }
  private spot: [number, number] = [W / 2, H / 2];
  async roll(sec: number): Promise<void> { const n = Math.round(sec * FPS); for (let i = 0; i < n; i++) await this.frame(); }
  /** Let time pass without filming it. */
  async cut(sec: number): Promise<void> { await this.page.evaluate((n: number) => { const w = window as any; const a = w.SO.app; const keep = a.sound.log; a.sound.log = []; const on = a.root.dataset.screen; for (let i = 0; i < n && a.root.dataset.screen === on; i++) { if (w.who && a.root.dataset.screen === 'fight') { const id = w.who.look(a.live.s); if (id) { a.live.send({ k: 'call', id }); } } w.evs.length = 0; a.advance(1000 / 60, i === n - 1); w.who?.saw(w.evs); } a.sound.log = keep; }, Math.round(sec * 60)); }
  /** Move the pointer there in full view, then click. */
  async tap(sel: string, before = 0.5, after = 0.3): Promise<void> {
    const walk = Math.min(before, 0.4); await this.roll(before - walk);
    const [x, y] = await this.page.evaluate((q: string) => { const e = document.querySelector(q)!; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')); return [Math.round((r.left + r.width * (r.width > 160 ? 0.7 : 0.55)) / u) * u, Math.round((r.top + r.height * 0.55) / u) * u]; }, sel); const [x0, y0] = this.spot; const n = Math.max(1, Math.round(walk * FPS));
    for (let i = 1; i <= n; i++) { const k = i / n; const e = k * k * (3 - 2 * k); await this.point(x0 + (x - x0) * e, y0 + (y - y0) * e); await this.frame(); }
    this.spot = [x, y]; await this.page.mouse.click(x, y); await this.roll(after);
  }
  private async point(x: number, y: number): Promise<void> { await this.page.evaluate(([a, b]: [number, number]) => { const m = document.getElementById('finger')!; const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')); m.style.visibility = 'visible'; m.style.transform = `translate(${Math.round(a / u) * u}px,${Math.round(b / u) * u}px)`; }, [x, y]); }
  async hide(): Promise<void> { await this.page.evaluate(() => { document.getElementById('finger')!.style.visibility = 'hidden'; }); }
  async click(sel: string): Promise<void> { await this.page.click(sel); await this.page.evaluate(() => (window as any).SO.app.advance(1000 / 60, false)); }
  async has(sel: string): Promise<boolean> { return !!(await this.page.$(sel)); }
  career(): Promise<Career> { return this.page.evaluate(() => JSON.parse(JSON.stringify((window as any).SO.app.career))); }
  async player(seed: number, bot = 'good'): Promise<void> {
    await this.page.evaluate(([b, sd]: [string, number]) => { const w = window as any; w.who = new w.Stand.Player(b, sd); const live = w.SO.app.live; const was = live.onEvents; live.onEvents = (ev: any[], s: any) => { w.evs.push(...ev); for (const e of ev) if (['payoff', 'answerFail', 'primeEnd', 'kd', 'roundEnd', 'end', 'heard', 'bell'].includes(e.k)) w.seen.push({ k: e.k, tick: s.tick, round: s.round, note: e.k === 'kd' ? String(e.f) : e.k === 'primeEnd' ? String(e.reached) : e.k === 'heard' ? String(e.ok) : e.method ?? '' }); was(ev, s); }; }, [bot, seed]);
  }
  async at(): Promise<{ tick: number; screen: string; phase: string; round: number }> { return this.page.evaluate(() => { const a = (window as any).SO.app; return { tick: a.live?.s.tick ?? 0, screen: a.root.dataset.screen, phase: a.live?.s.phase ?? '', round: a.live?.s.round ?? 0 }; }); }
  /** Film the fight only inside these stretches of ticks; run through the rest. Stops at `to` or when the screen changes. */
  async fight(shows: { from: number; to: number; text: string }[], stop: string[]): Promise<void> {
    let on = -1;
    for (let guard = 0; guard < 20000; guard++) {
      const s = await this.at(); if (stop.includes(s.screen)) return; const i = shows.findIndex((q) => s.tick >= q.from && s.tick < q.to);
      if (i >= 0) { if (i !== on) { on = i; if (shows[i].text) this.say(shows[i].text); } await this.frame(); } else { const next = shows.find((q) => q.from > s.tick); if (!next && !stop.length) return; await this.cut(next ? Math.min(2, Math.max(1 / 60, (next.from - s.tick) / 60)) : 1); }
    }
  }
  async close(): Promise<Out> {
    this.seen = await this.page.evaluate(() => (window as any).seen); const cues = await this.page.evaluate(() => (window as any).film); let pcm = '';
    if (!this.range) pcm = await this.page.evaluate(async ([c, sec]: [unknown[], number]) => { const d: Int16Array = await (window as any).SO.renderCues(c, sec); const b = new Uint8Array(d.buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, [cues, this.frames / FPS + 0.2]);
    if (this.enc) { this.enc.stdin!.end(); await new Promise((r) => this.enc!.on('close', r)); }
    const out = { frames: this.frames, caps: this.caps, cues, seen: this.seen, pcm, errors: this.g.errors, requests: this.g.requests, marks: this.marks }; await this.g.browser.close(); return out;
  }
}

/** Whatever is waiting on a Monday, answered without fuss. */
async function monday(c: Camera, sec: number): Promise<void> {
  for (let i = 0; i < 6; i++) { if (await c.has('.modal [data-door]')) await c.tap('[data-door="a"]', sec + 1.4, 0.2); else if (await c.has('.modal .shut')) await c.tap('.modal .shut', sec, 0.2); else if ((await c.at()).screen === 'kids') { await c.cut(0.2); await c.click('#nokid'); } else return; }
}
const card = (id: string): string => `.card[data-man="${id}"]`;
/** Sign him for the easiest fight going. */
const easiest = (g: Career, man: string): string => g.offers.filter((o) => o.man === man).sort((a, b) => g.rivals[a.rival].level - g.rivals[b.rival].level)[0].id;

/** One whole round, bell to bell, then a look at him on the stool. */
async function gameplay(c: Camera, seed: number): Promise<void> {
  await c.open(seed); const p = c.page; await c.click('#quick'); await c.click('.modal .shut'); await c.click('#nokid'); let g = await c.career(); const me = g.men[0].id;
  await c.click('#phone'); await c.click(`[data-offer="${easiest(g, me)}"] [data-act="accept"]`); await c.click('.modal .shut'); g = await c.career(); const him = g.rivals[g.men[0].bout!.rival];
  for (let i = 0; i < 2; i++) { await c.click(i ? '#nextreel' : `${card(me)} [data-do="reel"]`); await c.click('#mark'); await c.click(`[data-t="${him.habits[i].trigger}"]`); await c.click(`[data-b="${him.habits[i].behavior}"]`); await c.click('#write'); }
  await c.click('#togym'); while ((await c.at()).screen === 'gym') { await c.click('#end'); for (let i = 0; i < 6; i++) { if (await c.has('.modal [data-door]')) await c.click('[data-door="a"]'); else if (await c.has('.modal .shut')) await c.click('.modal .shut'); else if ((await c.at()).screen === 'kids') await c.click('#nokid'); } g = await c.career(); if ((await c.at()).screen === 'gym' && !g.men[0].out) { while ((await c.career()).men[0].work !== 'rest') await c.click(`${card(me)} [data-work="next"]`); if (g.evenings && !g.men[0].knows[him.habits[0].behavior]) { await c.click(`${card(me)} [data-do="pads"]`); await c.click('[data-id="n0"]'); await c.click('#work'); await c.click('[data-id="n1"]'); await c.click('#work'); await c.click('#togym'); } } }
  if (await c.has('[data-how="sweat"]')) await c.click('[data-how="sweat"]'); await c.click('#corner'); await c.player(seed); await p.evaluate(() => { const w = window as any; w.film.length = 0; });
  await c.roll(1.2); await c.tap('#bell', 0.5, 0); await c.hide();
  while ((await c.at()).screen === 'fight') await c.frame();
  await c.roll(3.5);
}

/** A gym's first weeks. */
async function tour(c: Camera, seed: number, seen: Seen[]): Promise<void> {
  await c.open(seed); c.say('You run a boxing gym. You never throw a punch.'); await c.roll(3.2);
  await c.tap('#start', 0.6, 0.4); c.say('Your first boxer: name him, build him, dress him, teach him.'); await c.tap('#surprise', 0.9, 0.8); await c.tap('#next', 0.5, 0.8); await c.tap('[data-field="hair"] [data-v="afro"]', 0.6, 0.8); await c.tap('[data-field="beard"] [data-v="goatee"]', 0.5, 0.9); await c.tap('#next', 0.4, 0.5); await c.tap('#next', 0.4, 0.5); await c.tap('[data-field="trunks"] [data-v="red"]', 0.5, 0.9); await c.tap('#next', 0.4, 0.5); await c.tap('[data-field="combo"] [data-v="c652"]', 0.5, 2.0); await c.tap('#next', 0.4, 0.9); await c.tap('#next', 0.5, 1.6); await c.tap('#sign', 0.6, 0.6);
  c.say('Three kids at the door. Watch them go a round. Sign one.'); await c.tap('.modal .shut', 2.6, 3); await c.tap('.kid[data-kid="1"]', 0.5, 2.8); await c.tap('#takekid', 0.5, 0.6);
  let g = await c.career(); const [a, b] = g.men.map((m) => m.id);
  c.say('This is your week. Set each man his work and watch him do it.'); await c.roll(2.6); for (let i = 0; i < 5 && (await c.career()).men[0].work !== 'spar'; i++) await c.tap(`${card(a)} [data-work="next"]`, 0.5, 0.5); for (let i = 0; i < 5 && (await c.career()).men[1].work !== 'bags'; i++) await c.tap(`${card(b)} [data-work="next"]`, 0.4, 0.4); await c.roll(3);
  await c.tap('#phone', 0.4, 0.5); c.say('The phone: who, when, and for how much. Push your luck.'); const o = `[data-offer="${easiest(g, a)}"]`; await c.tap(`${o} [data-act="more"]`, 2.4, 1.5); g = await c.career(); await c.tap(`[data-offer="${easiest(g, a)}"] [data-act="accept"]`, 0.5, 1.4); await c.tap('.modal .shut', 0.4, 0.5);
  g = await c.career(); const him = g.rivals[g.men[0].bout!.rival]; const spot = async (i: number, slow: number): Promise<void> => { await c.tap('#mark', 0.5, 0.3); await c.tap(`[data-t="${him.habits[i].trigger}"]`, 0.5 * slow, 0.2); await c.tap(`[data-b="${him.habits[i].behavior}"]`, 0.5 * slow, 0.4 * slow); await c.tap('#write', 0.4, 0.4); };
  c.say('Three evenings a week. Spend one on his tape.'); await c.tap(`${card(a)} [data-do="reel"]`, 1.2, 5.5); c.say('What does he do, and when? Write down what you think you saw.'); await spot(0, 1.8);
  c.say('Nobody tells you if you are right.'); await c.roll(1.4); await c.tap('#nextreel', 0.4, 3); await spot(1, 0.8); await c.tap('#togym', 0.5, 0.4);
  c.say('An evening on the pads teaches him the answer.'); await c.tap(`${card(a)} [data-do="pads"]`, 0.6, 0.8); await c.tap('[data-id="n0"]', 0.4, 2.8); await c.tap('#work', 0.3, 1.8); await c.tap('#togym', 0.3, 0.4);
  c.say('Friday: rent is due, and the week happens.'); await c.tap('#end', 0.9, 0.4); await monday(c, 2.8);
  c.say('Everyone else is climbing too.'); await c.tap('#ladder', 0.5, 2.6); await c.tap('.modal .shut', 0.3, 0.3);
  // The weeks up to the fight, quickly.
  c.say('Get him sharp, get him rested, get him down to the weight.'); let watched = false;
  for (let i = 0; i < 9 && (await c.at()).screen === 'gym'; i++) {
    g = await c.career(); const m = g.men[0]; const want = m.bout!.weeks === 1 ? (m.over > 1 ? 'road' : 'rest') : m.fresh < 45 ? 'rest' : 'road'; for (let k = 0; k < 5 && !m.out && (await c.career()).men[0].work !== want; k++) await c.tap(`${card(a)} [data-work="next"]`, 0.25, 0.15);
    if (!watched && !m.out) { watched = true; c.say('Watch your own man too. He has habits of his own.'); await c.tap(`${card(a)} [data-do="spar"]`, 0.5, 4.5); await c.tap('#togym', 0.3, 0.3); c.say('Get him sharp, get him rested, get him down to the weight.'); }
    if ((await c.career()).evenings && !m.out && (m.knows[him.habits[1].behavior] ?? 0) < 1) { await c.click(`${card(a)} [data-do="pads"]`); await c.click('[data-id="n1"]'); await c.click('#work'); await c.click('#togym'); }
    await c.roll(1); await c.tap('#end', 0.4, 0.3); await monday(c, 1.3);
  }
  c.say('Fight night. He steps on the scale. You choose what he takes in.'); if (await c.has('[data-how="sweat"]')) await c.tap('[data-how="sweat"]', 1.6, 0.6); await c.roll(2.6); c.say('Work the corner yourself, or send Walt and put the radio on.'); await c.tap('#corner', 2.6, 0.4); await c.player(seed); await c.tap('#bell', 1.4, 0); await c.hide();
  // Which stretches of the fight to show comes from the run without a camera.
  const r1 = seen.filter((e) => e.round === 1 && e.tick > 60); const pay = (r1.find((e) => e.k === 'payoff' && e.tick > 760) ?? r1.find((e) => e.k === 'payoff'))?.tick ?? 600;
  await c.fight([{ from: 0, to: 330, text: 'Your man is on the right.' }, { from: Math.max(331, pay - 260), to: pay + 190, text: 'Shout it before it happens, and he is ready for it.' }], ['corner', 'result']);
  if ((await c.at()).screen === 'corner') { c.say('One minute. No health bars: read it off his face.'); await c.tap('[data-act="breathe"]', 2.4, 0.5); await c.tap('[data-act="treat"]', 0.4, 0.6); await c.tap('[data-tone="calm"]', 0.5, 2); await c.tap('#out', 0.3, 0); await c.hide(); }
  // The first run knows nothing yet: it goes straight to the end and reports what happened when.
  const end = seen.find((e) => e.k === 'end')?.tick ?? 1e9; const down = seen.filter((e) => e.k === 'kd' && e.round > 1).at(-1)?.tick; const late = down && end - down < 900 ? [{ from: down - 200, to: 2e9, text: 'Then it happens.' }] : [...(down ? [{ from: down - 200, to: down + 400, text: 'Then it happens.' }] : []), { from: end - 200, to: 2e9, text: 'The last bell.' }];
  for (;;) { await c.fight(late, ['corner', 'result']); if ((await c.at()).screen !== 'corner') break; await c.page.evaluate(() => document.querySelector<HTMLElement>('#out')!.click()); await c.cut(0.1); }
  c.say('The cards, the purse, and where it leaves him.'); await c.roll(4.6); await c.tap('#runtape', 0.4, 0.3); c.say('Then the truth: what was there, and what you did about it.'); await c.roll(5);
  await c.tap('#togym', 0.5, 0.4); c.say('And it is Monday again.'); await monday(c, 2.6); await c.roll(2.4);
}

// --scout only reports what happens with a seed, to choose one.
const what = process.argv[2] === 'tour' ? 'tour' : 'gameplay'; const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const film = async (range: Range | null, seed: number, seen: Seen[]): Promise<Out> => { const c = new Camera(range); try { if (what === 'tour') await tour(c, seed, seen); else await gameplay(c, seed); } catch (e) { if (!(e instanceof Cut)) throw e; } return c.close(); };

if (arg('job')) { const j = JSON.parse(readFileSync(arg('job')!, 'utf8')); const o = await film(j.range, j.seed, j.seen); if (o.frames < j.range.to) console.log(`short: ${o.frames} of ${j.range.to}`); process.exit(o.errors.length || o.requests.length ? 1 : 0); }

const dir = join(tmpdir(), `film-${what}-${process.pid}`); mkdirSync(dir, { recursive: true }); mkdirSync('media', { recursive: true });
let seed = Number(arg('seed') ?? 0); let plan: Out | null = null; let seen: Seen[] = [];
if (what === 'gameplay') {
  // A round worth watching: calls that land, calls that don't, and both men still there at the bell.
  for (let s = seed || 1; !plan; s++) { const o = await film(null, s, []); const n = (k: string, note?: string): number => o.seen.filter((e) => e.round === 1 && e.k === k && (note === undefined || e.note === note)).length; const ok = n('payoff') >= 3 && n('primeEnd', 'false') + n('answerFail') >= 2 && !n('kd') && !n('end'); console.log(`seed ${s}: landed ${n('payoff')}, nothing there ${n('primeEnd', 'false')}, missed ${n('answerFail')}, down ${n('kd')}`); if (process.argv.includes('--scout')) process.exit(0); if (ok || seed) { plan = o; seed = s; } }
} else {
  // A fight worth showing: a call that lands and one that doesn't in the first round, a knockdown later, and a win.
  for (let s = seed || 1; !seen.length; s++) { const o = await film(null, s, []); const n = (k: string, note?: string): number => o.seen.filter((e) => (k === 'kd' ? e.round > 1 : e.round === 1) && e.k === k && (note === undefined || e.note === note)).length; console.log(`seed ${s}: landed ${n('payoff')}, nothing there ${n('primeEnd', 'false')}, down later ${n('kd', '1')}, ended ${o.seen.at(-1)?.note}, errors ${o.errors.length}`); if (seed || (n('payoff') && n('primeEnd', 'false') && n('kd', '1') && !n('kd', '0'))) { seen = o.seen; seed = s; } if (process.argv.includes('--scout')) process.exit(0); }
  plan = await film(null, seed, seen);
  if (JSON.stringify(plan.seen) !== JSON.stringify(seen)) { console.log('the two runs of the fight differ'); process.exit(1); }
}
if (plan.errors.length || plan.requests.length) { console.log('errors', plan.errors, 'requests', plan.requests); process.exit(1); }
console.log(`${what}: seed ${seed}, ${plan.frames} frames, ${(plan.frames / FPS).toFixed(1)} s, ${plan.cues.length} sounds`);

const N = Math.max(2, Math.min(cpus().length, 6)); const parts: string[] = [];
await Promise.all(Array.from({ length: N }, async (_, i) => { const range = { from: Math.floor(plan!.frames * i / N), to: Math.floor(plan!.frames * (i + 1) / N), file: `${dir}/p${i}.mkv` }; parts[i] = range.file; const f = `${dir}/j${i}.json`; writeFileSync(f, JSON.stringify({ range, seed, seen })); const p = spawn('node', ['tools/capture.ts', what, `--job=${f}`], { stdio: 'inherit' }); const code = await new Promise((r) => p.on('close', r)); if (code) throw new Error(`part ${i} failed`); }));

writeFileSync(`${dir}/list.txt`, parts.map((p) => `file '${p}'`).join('\n')); writeFileSync(`${dir}/s.raw`, Buffer.from(plan.pcm, 'base64'));
const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', `${dir}/s.raw`]; let chain = `[0:v]scale=iw*2:ih*2:flags=neighbor`; let tag = 'v';
if (what === 'tour') {
  chain += `,pad=iw:ih+${BAND * 4}:0:0:color=0x14101f`;
  plan.caps.forEach((c, i) => {
    if (!c.text) return; const p = new Px(W / 2, BAND).clear(hex('#14101f')); p.rect(0, 0, W / 2, 2, hex('#f0b63a')); const lines: string[] = ['']; for (const w of c.text.split(' ')) { const t = `${lines.at(-1)} ${w}`.trim(); if (measure('text', t) > W / 2 - 16) lines.push(w); else lines[lines.length - 1] = t; }
    lines.forEach((l, k) => write(p, 'text', l, 8, (lines.length > 1 ? 2 : 8) + k * 12, hex('#efe6d2'))); savePng(p, `${dir}/c${i}.png`, 4); args.push('-i', `${dir}/c${i}.png`); const n = args.filter((a) => a === '-i').length - 1; const to = plan!.caps[i + 1]?.f ?? plan!.frames; chain += `[${tag}${i}];[${tag}${i}][${n}:v]overlay=0:H-h:enable='between(n,${c.f},${to - 1})'`;
  });
}
args.push('-filter_complex', `${chain},format=yuv420p[out]`, '-map', '[out]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-tune', 'animation', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', `media/${what}.mp4`);
const code = await new Promise((r) => spawn('ffmpeg', args, { stdio: 'inherit' }).on('close', r)); rmSync(dir, { recursive: true, force: true });
writeFileSync(`media/${what}.json`, JSON.stringify({ seed, seconds: +(plan.frames / FPS).toFixed(1), captions: plan.caps.map((c) => ({ at: +(c.f / FPS).toFixed(1), text: c.text })), events: plan.seen }, null, 1)); console.log(code ? 'ffmpeg failed' : `media/${what}.mp4`); process.exit(Number(code));
