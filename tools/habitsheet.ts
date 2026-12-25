// Each habit beside its clean version, frozen at the same moment, at the size a phone shows. Writes media/habits.png.
// node tools/habitsheet.ts [opponent 1-3] [out.png] [scale]
import { mkdirSync } from 'node:fs';
import { OPPONENTS, preset } from '../src/sim/build.ts';
import { buildFor } from '../src/view/builds.ts';
import type { Build } from '../src/view/rig.ts';
import { write } from '../src/view/letters.ts';
import { apart, drawMan } from '../src/view/man.ts';
import { hex, Px } from '../src/view/px.ts';
import { HABITS } from '../src/sim/config.ts';
import { habit, HABIT_ORDER } from './posebook.ts';
import { savePng } from './png.ts';

const opp = Number(process.argv[2] ?? 1) - 1; const out = process.argv[3] ?? 'media/habits.png'; const scale = Number(process.argv[4] ?? 2);
const me = preset(); const o = OPPONENTS[opp]; const CW = 180; const CH = 146; const B = [buildFor(me.look, 'middle'), buildFor(o.look, 'middle')] as [Build, Build];
const sheet = new Px(CW * 4 + 6, CH * 4).clear(hex('#4a5268'));
HABIT_ORDER.forEach((b, n) => [false, true].forEach((flawed, k) => {
  const { s, a } = habit(b, flawed, B); const f = s.f[1]; const fr = a.frame(s); const [ax, ay] = apart(Math.hypot(s.f[0].x - f.x, s.f[0].z - f.z) / 1000);
  const left = ((n % 2) * 2 + k) * CW + (n % 2 ? 6 : 0); const x = left + CW / 2; const y = Math.floor(n / 2) * CH + 134;
  if (flawed) sheet.rect(left, y - 134, CW, CH, hex('#6a4a58'));
  write(sheet, 'text', flawed ? HABITS.behaviors[b].mark.replace(/^he /, '') : 'clean', left + 5, y - 130, hex('#efe6d2'));
  const d1 = drawMan(fr.f[1], o.look, B[1], 1); const d0 = drawMan(fr.f[0], me.look, B[0], 0);
  sheet.blit(d1.s, Math.round(x - ax / 2) - d1.ox, Math.round(y - ay / 2) - d1.oy); sheet.blit(d0.s, Math.round(x + ax / 2) - d0.ox, Math.round(y + ay / 2) - d0.oy);
}));
mkdirSync('media', { recursive: true }); savePng(sheet, out, scale);
