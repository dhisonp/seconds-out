// Opens the built game and drives it by hand, one frame at a time.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require.resolve('playwright'); }
catch { playwright = execSync('npm root -g').toString().trim() + '/playwright'; }
const { chromium } = require(playwright);
export async function openGame({ w = 390, h = 844, dpr = 1, seed = 11, manual = true, reduced = false, mobile = false, tips = false, served = false } = {}) {
  const browser = await chromium.launch({ channel: 'chromium', executablePath: process.env.CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] }) /* the full browser: the cut-down headless build sometimes hands a reloaded file:// page an empty store */;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: mobile });
  const page = await ctx.newPage(); page.setDefaultTimeout(12000);
  // The tour of the gym would stand in front of the things a script wants to press.
  if (!tips) await page.addInitScript(() => { try { if (!localStorage.getItem('seconds-out-tips')) localStorage.setItem('seconds-out-tips', JSON.stringify({ off: true, seen: [] })); } catch { /* not this page */ } });
  const errors = []; const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 5).join(' < ')));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url()) && !(served && /^http:\/\/127\.0\.0\.1:\d+\/\?seed=\d+$/.test(r.url()))) requests.push(r.url()); });
  // Headless Chromium now and then hands a reloaded file:// page an empty store, so a script that reloads asks to be served the same file over http.
  let url = 'file://' + new URL('../../dist/seconds-out.html', import.meta.url).pathname + '?seed=' + seed;
  if (served) { const html = readFileSync(new URL('../../dist/seconds-out.html', import.meta.url)); const server = createServer((_, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(html); }); await new Promise((r) => server.listen(0, '127.0.0.1', r)); server.unref(); url = `http://127.0.0.1:${server.address().port}/?seed=${seed}`; }
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((m) => { window.SO.app.manual = m; }, manual);
  /** Advance game time without waiting for it. Draws only the last frame. */
  const adv = (ms) => page.evaluate((n) => { const s = 1000 / 60; const k = Math.round(n / s); for (let i = 0; i < k; i++) window.SO.app.advance(s, i === k - 1); }, ms);
  const click = async (sel) => { await page.click(sel); await adv(34); };
  return { browser, page, adv, click, errors, requests };
}
