// Each habit beside its clean version, frozen at the same moment. Writes media/habits.png.
import { openLab } from './lab.mjs';
import fs from 'node:fs';
const { browser, page } = await openLab(390, 430, 1);
const opp = Number(process.argv[2] ?? 0);
const out = process.argv[3] ?? 'media/habits.png';
const url = await page.evaluate((opp) => {
  const c = document.querySelector('canvas');
  const rows = ['dropRight', 'lowJab', 'pullRight', 'bendWaist', 'straightBack', 'elbowsWide', 'handsDrop', 'circleLeft'];
  const title = { dropRight: 'right hand drops on the jab', lowJab: 'jab comes back low', pullRight: 'pulls the right back first', bendWaist: 'bends at the waist slipping', straightBack: 'backs straight up', elbowsWide: 'covers with elbows wide', handsDrop: 'hands drop after a flurry', circleLeft: 'circles to his own left' };
  const S = 1, W = 195 * S, H = 215 * S, PAD = 14;
  const sheet = document.createElement('canvas'); sheet.width = W * 4; sheet.height = (H + PAD) * 4; const g = sheet.getContext('2d');
  g.imageSmoothingEnabled = false; g.fillStyle = '#111'; g.fillRect(0, 0, sheet.width, sheet.height); g.font = '10px monospace'; g.fillStyle = '#fff';
  rows.forEach((b, n) => {
    [false, true].forEach((flawed, k) => {
      lab.start(opp, 5, false); lab.run(1);
      const s = lab.state(); s.f[0].x = 690; s.f[1].x = -690;
      for (const f of s.f) { f.act = 'guard'; f.think = 9999; f.mv = null; f.q = []; }
      lab.hold(30, '');
      const o = s.f[1];
      const arm = (p, hit, dur, wind) => { o.act = 'punch'; o.dur = dur; o.t = 0; o.arms[p === 2 ? 1 : 0] = { p, t: 0, hit: hit + wind, dur: dur + wind, wind, body: false, ans: 0, pay: false, sharp: 0, res: 0 }; };
      const flaw = (d) => { if (flawed) { o.flaw = b; o.flawT = 0; o.flawDur = d; } };
      let at = 20;
      if (b === 'dropRight') { arm(1, 10, 27, 0); flaw(46); at = 14; }
      if (b === 'lowJab') { arm(1, 10, 27, 0); flaw(44); at = 25; }
      if (b === 'pullRight') { arm(2, 13, 34, flawed ? 18 : 0); flaw(38); at = flawed ? 15 : 5; }
      if (b === 'bendWaist') { o.act = flawed ? 'bend' : 'slip'; o.t = 0; o.dur = flawed ? 42 : 25; o.dir = 1; flaw(42); at = flawed ? 18 : 11; }
      if (b === 'straightBack') { if (flawed) flaw(62); else { o.act = 'cover'; o.t = 0; o.dur = 34; } at = 20; }
      if (b === 'elbowsWide') { o.act = flawed ? 'wide' : 'cover'; o.t = 0; o.dur = flawed ? 58 : 34; flaw(58); at = 18; }
      if (b === 'handsDrop') { if (flawed) { o.act = 'breathe'; o.t = 0; o.dur = 60; } flaw(60); at = 26; }
      if (b === 'circleLeft') { flaw(58); at = 30; }
      lab.hold(at, `const o=s.f[1]; o.t++; for(const a of o.arms) if(a) a.t++; if(o.flaw) o.flawT++; ${b === 'straightBack' && flawed ? 'o.x-=12;' : ''} ${b === 'circleLeft' ? (flawed ? 'o.z-=17;' : 'o.z+=9;') : ''}`);
      lab.draw();
      const col = (n % 2) * 2 + k, row = Math.floor(n / 2);
      g.drawImage(c, col * W, row * (H + PAD) + PAD, W, H);
      g.fillText((flawed ? 'HABIT: ' : 'clean: ') + title[b], col * W + 3, row * (H + PAD) + 10);
    });
  });
  return sheet.toDataURL();
}, opp);
fs.mkdirSync('media', { recursive: true });
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
