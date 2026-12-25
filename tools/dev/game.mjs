// Opens the built game and drives it by hand, one frame at a time.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
export async function openGame({ w = 390, h = 844, dpr = 1, seed = 11, manual = true, reduced = false, mobile = false, tips = false } = {}) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: mobile });
  const page = await ctx.newPage(); page.setDefaultTimeout(4000);
  // The tour of the gym would stand in front of the things a script wants to press.
  if (!tips) await page.addInitScript(() => { try { if (!localStorage.getItem('seconds-out-tips')) localStorage.setItem('seconds-out-tips', JSON.stringify({ off: true, seen: [] })); } catch { /* not this page */ } });
  const errors = []; const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 5).join(' < ')));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()); });
  await page.goto('file://' + new URL('../../dist/seconds-out.html', import.meta.url).pathname + '?seed=' + seed);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((m) => { window.SO.app.manual = m; }, manual);
  /** Advance game time without waiting for it. Draws only the last frame. */
  const adv = (ms) => page.evaluate((n) => { const s = 1000 / 60; const k = Math.round(n / s); for (let i = 0; i < k; i++) window.SO.app.advance(s, i === k - 1); }, ms);
  const click = async (sel) => { await page.click(sel); await adv(34); };
  return { browser, page, adv, click, errors, requests };
}
