// Draws every pose of every fighter to one PNG each, with a JSON index saying where each sprite is and where it stands.
// node tools/sprites.ts [folder]
import { mkdirSync, writeFileSync } from 'node:fs';
import { BUILDER } from '../src/sim/config.ts';
import { OPPONENTS, PARTNER, type Look } from '../src/sim/build.ts';
import { buildFor } from '../src/view/builds.ts';
import { drawMan } from '../src/view/man.ts';
import { Px } from '../src/view/px.ts';
import { posebook } from './posebook.ts';
import { savePng } from './png.ts';

const dir = process.argv[2] ?? 'sprites'; mkdirSync(dir, { recursive: true });
const cast: [string, Look][] = [...OPPONENTS.map((o): [string, Look] => [o.id, o.look]), ['partner', PARTNER.look], ...(BUILDER.looks as Look[]).map((l, i): [string, Look] => [`yours-${i + 1}`, l])];
interface Cut { x: number; y: number; w: number; h: number; footX: number; footY: number; head: number[]; gloves: number[][] }
const index: Record<string, { file: string; size: number[]; right: Record<string, Cut>; left: Record<string, Cut> }> = {};
const WIDE = 1024;
for (const [id, l] of cast) {
  const cuts: { side: 'left' | 'right'; name: string; px: Px; c: Cut }[] = []; const b = buildFor(l, 'middle');
  for (const side of [1, 0] as const) for (const p of posebook(l, side)) {
    const d = drawMan(p.body, l, b, side); let x0 = d.s.w; let y0 = d.s.h; let x1 = 0; let y1 = 0;
    for (let y = 0; y < d.s.h; y++) for (let x = 0; x < d.s.w; x++) if (d.s.d[y * d.s.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const px = new Px(x1 - x0, y1 - y0); px.blit(d.s, -x0, -y0); const at = (q: number[]): number[] => [Math.round(q[0]) - x0, Math.round(q[1]) - y0];
    cuts.push({ side: side ? 'right' : 'left', name: p.name, px, c: { x: 0, y: 0, w: px.w, h: px.h, footX: d.ox - x0, footY: d.oy - y0, head: at(d.head), gloves: d.glove.map(at) } });
  }
  // Pack in rows, in order, two clear pixels apart.
  let x = 0; let y = 0; let row = 0;
  for (const q of cuts) { if (x + q.px.w > WIDE) { x = 0; y += row + 2; row = 0; } q.c.x = x; q.c.y = y; x += q.px.w + 2; row = Math.max(row, q.px.h); }
  const sheet = new Px(WIDE, y + row); const e = { file: `${id}.png`, size: [sheet.w, sheet.h], right: {} as Record<string, Cut>, left: {} as Record<string, Cut> };
  for (const q of cuts) { sheet.blit(q.px, q.c.x, q.c.y); e[q.side][q.name] = q.c; }
  savePng(sheet, `${dir}/${id}.png`, 1); index[id] = e; console.log(id, cuts.length, 'sprites', sheet.w, 'x', sheet.h);
}
writeFileSync(`${dir}/index.json`, JSON.stringify({ about: 'x y w h: where the sprite is on its sheet. footX footY: the point it stands on. head, gloves: joints, for effects. right/left: the way he faces.', fighters: index }, null, 1) + '\n');
