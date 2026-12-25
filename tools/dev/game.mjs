// Opens the built game and drives it by hand, one frame at a time.
import { chromium } from './lab.mjs';
export async function openGame({ w = 390, h = 844, dpr = 1, seed = 11, manual = true, reduced = false, mobile = false } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: mobile });
  const page = await ctx.newPage();
  const errors = []; const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()); });
  await page.goto('file://' + new URL('../../dist/seconds-out.html', import.meta.url).pathname + '?seed=' + seed);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((m) => { window.SO.app.manual = m; }, manual);
  /** Advance game time without waiting for it. Draws only the last frame. */
  const adv = (ms) => page.evaluate((n) => { const s = 1000 / 60; const k = Math.round(n / s); for (let i = 0; i < k; i++) window.SO.app.advance(s, i === k - 1); }, ms);
  const click = async (sel) => { await page.click(sel); await adv(34); };
  return { browser, page, adv, click, errors, requests };
}
