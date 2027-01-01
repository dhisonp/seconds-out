// Bundles everything into one HTML file that opens with a double-click and asks the network for nothing.
import { build, transform } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fontCss } from './font.ts';
import { web } from '../src/view/px.ts';

/** data/theme.json as CSS variables. */
function colours(): string {
  const T = JSON.parse(readFileSync('data/theme.json', 'utf8')) as { all: Record<string, string>; backdrop: Record<string, Record<string, string>> };
  const vars = (o: Record<string, string>): string => Object.entries(o).map(([k, v]) => `--${k}:${web(v.slice(0, 7))}${v.slice(7)}`).join(';');
  return `:root{${vars({ ...T.all, ...T.backdrop.base })}}` + Object.entries(T.backdrop).filter(([k]) => k !== 'base').map(([k, v]) => `[data-screen="${k}"]{${vars(v)}}`).join('');
}

export async function bundle(): Promise<string> {
  const anton = readFileSync('assets/Anton.ttf').toString('base64');
  const headline = `@font-face{font-family:Anton;src:url(data:font/ttf;base64,${anton}) format("truetype");font-display:swap}`;
  const out = await build({
    entryPoints: ['src/app/main.ts'], bundle: true, minify: true, write: false, outdir: '.tmp', format: 'iife', target: 'es2021', legalComments: 'none', logLevel: 'error',
    loader: { '.json': 'json', '.webp': 'dataurl', '.mp3': 'dataurl' },
    plugins: [{
      name: 'css-text',
      setup(b) {
        b.onLoad({ filter: /\.css$/ }, async (a) => {
          // 12u -> twelve picture pixels.
          const css = readFileSync(a.path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<![\w#.-])(-?\d*\.?\d+)u\b/g, 'calc(var(--u)*$1)');
          const r = await transform(css, { loader: 'css', minify: true });
          return { contents: (a.path.endsWith('style.css') ? fontCss() + headline + colours() : '') + r.code, loader: 'text' };
        });
      },
    }],
  });
  const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const title = JSON.parse(readFileSync('data/text.json', 'utf8')).title as string;
  return `<!doctype html>
<html lang="en">
<!-- ${readFileSync('assets/Anton-OFL.txt','utf8')} -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0912">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src data:">
<title>${title}</title>
</head>
<body>
<div id="app"></div>
<script>${js}</script>
</body>
</html>
`;
}

if (import.meta.main) {
  mkdirSync('dist', { recursive: true });
  const html = await bundle();
  writeFileSync('dist/seconds-out.html', html);
  // The same page under the name web hosts look for. Not tracked: a host builds it for itself.
  mkdirSync('site', { recursive: true });
  writeFileSync('site/index.html', html);
  console.log('dist/seconds-out.html', (html.length / 1024).toFixed(0), 'KB');
}
