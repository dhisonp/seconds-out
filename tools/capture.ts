// Films the real game, one frame at a time, so the video plays at true speed however slowly the frames were made.
// node tools/capture.ts gameplay|tour      -> media/gameplay.mp4 or media/tour.mp4
// The whole script runs once without filming to learn its length, then several copies each film their own stretch of it.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import type { Career } from '../src/career/types.ts';
import T from '../data/text.json' with { type: 'json' };
// @ts-expect-error plain JavaScript helper
import { openGame } from './dev/game.mjs';

const FPS = 30; const W = 960; const H = 600;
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

/** Close whatever opened by itself. */
async function shut(c: Camera): Promise<void> {
  for (let i = 0; i < 6; i++) { if (await c.has('.modal [data-door]')) await c.click('[data-door="a"]'); else if (await c.has('.modal .shut')) await c.click('.modal .shut'); else if ((await c.at()).screen === 'kids') await c.click('#nokid'); else return; }
}
const card = (id: string): string => `.card[data-man="${id}"]`;
/** Sign him for the easiest fight going. */
const easiest = (g: Career, man: string): string => g.offers.filter((o) => o.man === man).sort((a, b) => g.rivals[a.rival].level - g.rivals[b.rival].level)[0].id;

/** One whole round, bell to bell, then a look at him on the stool. */
async function gameplay(c: Camera, seed: number): Promise<void> {
  await c.open(seed); const p = c.page; await c.click('#career'); await c.click('#quick'); await shut(c); let g = await c.career(); const me = g.men[0].id;
  await c.click('#phone'); await c.click(`[data-offer="${easiest(g, me)}"] [data-act="accept"]`); await c.click('.modal .shut'); g = await c.career(); const him = g.rivals[g.men[0].bout!.rival];
  for (let i = 0; i < 2; i++) { await c.click(i ? '#nextreel' : `${card(me)} [data-do="reel"]`); await c.click('#mark'); await c.click(`[data-t="${him.habits[i].trigger}"]`); await c.click(`[data-b="${him.habits[i].behavior}"]`); await c.click('#write'); }
  await c.click('#togym');
  while ((await c.at()).screen === 'gym') {
    await c.click('#end'); if (await c.has('#endyes')) await c.click('#endyes'); await shut(c); g = await c.career();
    if ((await c.at()).screen === 'gym' && !g.men[0].out) {
      for (let i = 0; i < 6 && (await c.career()).men[0].work !== 'rest'; i++) await c.click(`${card(me)} [data-work="next"]`);
      if (g.evenings && !g.men[0].knows[him.habits[0].behavior]) { await c.click(`${card(me)} [data-do="pads"]`); await c.click('[data-id="n0"]'); await c.click('#work'); await c.click('[data-id="n1"]'); await c.click('#work'); await c.click('#togym'); }
    }
  }
  if (await c.has('[data-how="sweat"]')) await c.click('[data-how="sweat"]'); await c.click('#corner'); await c.player(seed); await p.evaluate(() => { const w = window as any; w.film.length = 0; });
  await c.roll(1.2); await c.tap('#bell', 0.5, 0); await c.hide();
  while ((await c.at()).screen === 'fight') await c.frame();
  await c.roll(3.5);
}

/** The tour is the game's own demo mode, filmed from the title until it has said its piece. */
async function tour(c: Camera): Promise<void> {
  await c.open(11); await c.roll(2.5); await c.click('#career'); await c.click('#demo');
  while (!(await c.page.evaluate((t: string) => document.querySelector('.demo p:last-of-type')?.textContent === t, T.demo.say.done))) { await c.frame(); if (c.frames > FPS * 600) throw new Error('the demo never finished'); }
  await c.roll(4);
}

// --scout only reports what happens with a seed, to choose one.
const what = process.argv[2] === 'tour' ? 'tour' : 'gameplay'; const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const film = async (range: Range | null, seed: number, seen: Seen[]): Promise<Out> => { const c = new Camera(range); try { if (what === 'tour') await tour(c); else await gameplay(c, seed); } catch (e) { if (!(e instanceof Cut)) throw e; } return c.close(); };

if (arg('job')) { const j = JSON.parse(readFileSync(arg('job')!, 'utf8')); const o = await film(j.range, j.seed, j.seen); if (o.frames < j.range.to) console.log(`short: ${o.frames} of ${j.range.to}`); process.exit(o.errors.length || o.requests.length ? 1 : 0); }

const dir = join(tmpdir(), `film-${what}-${process.pid}`); mkdirSync(dir, { recursive: true }); mkdirSync('media', { recursive: true });
let seed = Number(arg('seed') ?? 0); let plan: Out | null = null; let seen: Seen[] = [];
if (what === 'gameplay') {
  // A round worth watching: calls that land, calls that don't, and both men still there at the bell.
  for (let s = seed || 1; !plan; s++) { const o = await film(null, s, []); const n = (k: string, note?: string): number => o.seen.filter((e) => e.round === 1 && e.k === k && (note === undefined || e.note === note)).length; const ok = n('payoff') >= 3 && n('primeEnd', 'false') + n('answerFail') >= 2 && !n('kd') && !n('end'); console.log(`seed ${s}: landed ${n('payoff')}, nothing there ${n('primeEnd', 'false')}, missed ${n('answerFail')}, down ${n('kd')}`); if (process.argv.includes('--scout')) process.exit(0); if (ok || seed) { plan = o; seed = s; } }
} else { seed = 0; plan = await film(null, seed, []); }
if (plan.errors.length || plan.requests.length) { console.log('errors', plan.errors, 'requests', plan.requests); process.exit(1); }
console.log(`${what}: seed ${seed}, ${plan.frames} frames, ${(plan.frames / FPS).toFixed(1)} s, ${plan.cues.length} sounds`);

const N = Math.max(2, Math.min(cpus().length, 6)); const parts: string[] = [];
await Promise.all(Array.from({ length: N }, async (_, i) => { const range = { from: Math.floor(plan!.frames * i / N), to: Math.floor(plan!.frames * (i + 1) / N), file: `${dir}/p${i}.mkv` }; parts[i] = range.file; const f = `${dir}/j${i}.json`; writeFileSync(f, JSON.stringify({ range, seed, seen })); const p = spawn('node', ['tools/capture.ts', what, `--job=${f}`], { stdio: 'inherit' }); const code = await new Promise((r) => p.on('close', r)); if (code) throw new Error(`part ${i} failed`); }));

writeFileSync(`${dir}/list.txt`, parts.map((p) => `file '${p}'`).join('\n')); writeFileSync(`${dir}/s.raw`, Buffer.from(plan.pcm, 'base64'));
const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', `${dir}/s.raw`]; let chain = `[0:v]scale=iw*2:ih*2:flags=neighbor`; let tag = 'v';
args.push('-filter_complex', `${chain},format=yuv420p[out]`, '-map', '[out]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-tune', 'animation', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', `media/${what}.mp4`);
const code = await new Promise((r) => spawn('ffmpeg', args, { stdio: 'inherit' }).on('close', r)); rmSync(dir, { recursive: true, force: true });
writeFileSync(`media/${what}.json`, JSON.stringify({ seed, seconds: +(plan.frames / FPS).toFixed(1), captions: plan.caps.map((c) => ({ at: +(c.f / FPS).toFixed(1), text: c.text })), events: plan.seen }, null, 1)); console.log(code ? 'ffmpeg failed' : `media/${what}.mp4`); process.exit(Number(code));
