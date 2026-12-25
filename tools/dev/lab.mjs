// Shared helpers: bundle the lab page and open it in the installed browser.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
export const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
export async function openLab(w = 390, h = 430, dpr = 1) {
  const out = await build({ entryPoints: [new URL('./lab.ts', import.meta.url).pathname], bundle: true, write: false, format: 'iife', loader: { '.json': 'json' }, logLevel: 'error' });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('PAGE', m.text().slice(0, 600)); });
  page.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 600)));
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({ content: out.outputFiles[0].text });
  await page.evaluate(([a, b]) => window.lab.size(a, b), [w, h]);
  return { browser, page };
}
