// Bundles everything into one HTML file that opens with a double-click and asks the network for nothing.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export async function bundle(): Promise<string> {
  const out = await build({
    entryPoints: ['src/app/main.ts'], bundle: true, minify: true, write: false, outdir: '.tmp', format: 'iife', target: 'es2021', legalComments: 'none', logLevel: 'error',
    loader: { '.json': 'json', '.woff2': 'dataurl' },
    plugins: [{
      name: 'css-text',
      setup(b) {
        b.onLoad({ filter: /\.css$/ }, async (a) => {
          const r = await build({ entryPoints: [a.path], bundle: true, minify: true, write: false, loader: { '.woff2': 'dataurl' } });
          return { contents: r.outputFiles[0].text, loader: 'text' };
        });
      },
    }],
  });
  const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const title = JSON.parse(readFileSync('data/text.json', 'utf8')).title as string;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0912">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:">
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
  console.log('dist/seconds-out.html', (html.length / 1024).toFixed(0), 'KB');
}
