// Puts the picture together: hall, ring, men, sparks. One flat picture, one size of pixel.
import look from '../../data/look.json' with { type: 'json' };
import art from '../../data/sprites.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import type { Body, Frame } from './animator.ts';
import { place } from './hall.ts';
import { apart, drawMan, INK, ramp, type Drawn } from './man.ts';
import { drawCorner } from './portrait.ts';
import { blend, hex, Px, rgb, sprite, type Col } from './px.ts';
import type { Build } from './rig.ts';

/** burst: seconds since a big moment (negative for none). shake in pixels. shift: slide everything this far right, to leave room for a menu. solo: the lone man at work in the gym. paint: a scene that draws itself. */
export interface Shot { time: number; arena?:Px; tape?: boolean; gym?: boolean; burst?: number; burstOn?: 0 | 1; calm?: boolean; shake?: number; dark?: number; solo?: boolean; back?: boolean; stool?: boolean; shift?: number; paint?: (p: Px) => void }

const K = look.stage; const S = look.man.scale; const FX = art.fx;
const F = look.fx;

/** Old video: everything pulled towards a few greenish greys, with the strong colours just hanging on. */
const tapeSeen = new Map<number, Col>(); const tapeRamp = look.tape.ramp.map((h) => hex(h));
function aged(c: Col, dim: boolean): Col {
  const k = dim ? -c - 1 : c; const v = tapeSeen.get(k); if (v !== undefined) return v;
  const r = c & 255; const g = (c >> 8) & 255; const b = (c >> 16) & 255; const l = (r * 0.36 + g * 0.5 + b * 0.14) / 255;
  const t = tapeRamp[Math.min(tapeRamp.length - 1, Math.floor(l * tapeRamp.length))]; const m = look.tape.keep; const d = dim ? look.tape.line : 1;
  const mix = (a: number, q: number): number => Math.round((q + (a - q) * m) * d);
  const o = rgb(mix(r, t & 255), mix(g, (t >> 8) & 255), mix(b, (t >> 16) & 255));
  tapeSeen.set(k, o); return o;
}

/** The same colour with less light on it, in four steps. */
const sinkSeen = [0, 1, 2, 3, 4].map(() => new Map<number, Col>());
function sunk(c: Col, step: number): Col {
  const m = sinkSeen[step]; let v = m.get(c); if (v !== undefined) return v;
  v = blend(c, hex(look.place.night0), step * 3.2); m.set(c, v); return v;
}

export class Stage {
  readonly canvas: HTMLCanvasElement | null;
  private g: CanvasRenderingContext2D | null = null;
  private img: ImageData | null = null;
  px = new Px(8, 8);
  w = 8; h = 8; scale = 2;
  excite = 0;
  hideMe = false; hideOpp = false;
  /** Seconds since the screen changed. The new picture arrives in big blocks and sharpens. */
  since = 9;
  looks: [Look, Look] | null = null; private builds!: [Build, Build];
  private memo = new WeakMap<Body, Drawn>();

  constructor(canvas: HTMLCanvasElement | null) { this.canvas = canvas; }
  get fighters(): boolean { return !!this.looks; }
  setFighters(looks: [Look, Look], builds: [Build, Build]): void { this.looks = looks; this.builds = builds; this.memo = new WeakMap(); }

  /** Size in picture pixels. Each is `scale` CSS pixels across. */
  resize(w: number, h: number, scale: number): void {
    if (w === this.w && h === this.h && scale === this.scale) return;
    this.w = w; this.h = h; this.scale = scale; this.px = new Px(w, h);
    if (!this.canvas) return;
    this.canvas.width = w; this.canvas.height = h; this.canvas.style.width = `${w * scale}px`; this.canvas.style.height = `${h * scale}px`;
    this.g = this.canvas.getContext('2d'); this.img = this.g!.createImageData(w, h);
  }

  /** `who` picks the clothes, `i` which way he faces. */
  private man(b: Body, i: 0 | 1, who = i): Drawn {
    let d = this.memo.get(b); if (!d) { d = drawMan(b, this.looks![who], this.builds[who], i); this.memo.set(b, d); } return d;
  }

  render(fr: Frame | null, shot: Shot): void {
    this.draw(fr, shot);
    if (this.g && this.img) { new Uint32Array(this.img.data.buffer).set(this.px.d); this.g.putImageData(this.img, 0, 0); }
  }

  /** The picture itself, with no browser involved. */
  draw(fr: Frame | null, shot: Shot): void {
    if (shot.paint) shot.paint(this.px); else if (fr) this.paint(fr, shot);
    const n = F.mosaic[Math.floor(this.since / F.mosaicStep)]; if (!n) return;
    const { w, h, d } = this.px; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = d[(y - y % n) * w + x - x % n];
  }

  private paint(fr: Frame, shot: Shot): void {
    const p = this.px; const { w, h } = this;
    if (shot.stool) { drawCorner(p, fr.f[0], this.looks![0], shot.time); return; }
    const gym = !!(shot.tape || shot.gym); const pl = place(gym); const LW = K.layer[0];
    // Where the men's feet go on the picture, and how far the ring has slid.
    const ground = h - Math.max(13, Math.min(32, Math.round((h - 118) * 0.36)));
    const lim = Math.max(0, K.half * S + 58 - w / 2);
    const view = shot.solo ? 0 : Math.round(Math.max(-lim, Math.min(lim, fr.cam.v * S)) - Math.min(shot.shift ?? 0, Math.max(0, (LW - w) / 2 - 8)));
    const jx = shot.shake ? Math.round(Math.sin(shot.time * 71) * shot.shake) : 0; const jy = shot.shake ? Math.round(Math.cos(shot.time * 57) * shot.shake) : 0;
    const top = ground - K.ground + jy; const left = Math.round(w / 2 - LW / 2) + jx;
    const burst = shot.burst ?? -1; const white = burst >= 0 && burst < F.white && !shot.calm; const rays = burst >= F.white && burst < F.rays && !shot.calm;
    if (white || rays) this.rays(burst, white);
    else {
      p.clear(gym ? hex(look.place.wall2) : hex(look.place.night0));
      if(shot.arena) p.blit(shot.arena,Math.round((w-shot.arena.w)/2),ground-K.farEdge-shot.arena.h+1);
      else p.blit(pl.back, left - Math.round(view * K.backSlide), top);
      const beat = Math.floor(shot.time * (this.excite > 0.35 ? 7 : 1.3)); const mood = this.excite > 0.35 && !gym ? (beat % 2 ? 2 : 1) : beat % 2;
      if(!shot.arena) p.blit(pl.mid[mood], left - Math.round(view * K.crowdSlide), top);
      if (this.excite > 0.35 && !gym && !shot.calm) this.bulbs(shot.time, ground, view);
      p.blit(pl.ring, left - view, top);
      if ((burst >= F.rays && burst < F.hush) || shot.dark) this.hush(shot.dark ?? 4 * (1 - (burst - F.rays) / (F.hush - F.rays)), ground);
    }

    if (shot.solo) {
      const i = shot.back ? 0 : 1; const d = this.man(fr.f[i], i, 0); const x = Math.round(w / 2 + (i ? -8 : 8)) + jx; const y = h - Math.max(8, h - ground - 8); this.shadow(x + (d.feet[0][0] + d.feet[1][0]) / 2 - d.ox, y, 1); this.smear(fr, i, x, y, 0); p.blit(d.s, x - d.ox, y - d.oy);
      this.finish(shot); return;
    }
    const [ax, ay] = apart(fr.cam.g); const lift = Math.sin(fr.cam.d) * fr.cam.g / 2 * S * K.turnLift; const cx = w / 2 + fr.cam.x * S - view + jx + Math.max(0, (shot.shift ?? 0) - Math.max(0, (LW - w) / 2 - 8)); const cd = Math.cos(fr.cam.d);
    const at: [number, number][] = [[Math.round(cx + ax / 2 * cd), Math.round(ground + ay / 2 + lift + jy)], [Math.round(cx - ax / 2 * cd), Math.round(ground - ay / 2 - lift + jy)]];
    const show = [!this.hideMe, !this.hideOpp]; const d = [this.man(fr.f[0], 0), this.man(fr.f[1], 1)];
    // Whoever is lower on the picture is nearer, unless a glove has to pass in front of a face.
    const punching = (i: number): boolean => fr.f[i].aim.some((v) => v !== null) && Math.max(fr.f[i].pose.aL, fr.f[i].pose.aR) > 0.35;
    const order = at[0][1] - at[1][1] > 12 ? [1, 0] : at[1][1] - at[0][1] > 12 ? [0, 1] : punching(1) && !punching(0) ? [0, 1] : [1, 0];
    if (!white && !rays) for (const i of order) if (show[i]) this.shadow(at[i][0] + (d[i].feet[0][0] + d[i].feet[1][0]) / 2 - d[i].ox, at[i][1], fr.f[i].pose.py < -0.5 ? 1.5 : 1);
    for (const i of order) if (show[i]) { if (!white && !rays) this.smear(fr, i as 0 | 1, at[i][0], at[i][1]); p.blit(d[i].s, at[i][0] - d[i].ox, at[i][1] - d[i].oy, false, white ? (i === shot.burstOn ? hex(F.hitCol) : INK) : 0); }
    // Sparks where gloves land: small for the ordinary, big only for the moment you called.
    for (const m of fr.marks) {
      const e = d[m.f]; const s = m.f ? 1 : -1; const hx = at[m.f][0] - e.ox + e.head[0] + s * 8; const hy = at[m.f][1] - e.oy + (m.body ? (e.head[1] + e.oy) / 2 - 2 : e.head[1]);
      const list = m.k === 0 ? FX.puff : m.k === 1 ? FX.tap : FX.pop; const n = Math.floor(m.age / 4); if (n >= list.length) continue;
      if (m.k < 2 || burst < 0 || burst > F.hush) { const q = this.fx(`${m.k}${n}`, list[n]); p.blit(q, Math.round(hx - q.w / 2), Math.round(hy - q.h / 2)); }
      if(m.k===2 && !shot.calm && m.age<10) {
        // Fan of speed lines following the glove. Shorten as the shock fades.
        const u=m.age/10;
        for(let j=0;j<12;j++) {
          const a=(j*.52 + (m.body?.21:0));
          const x=Math.cos(a), y=Math.sin(a);
          const inner=6+18*u, outer=inner+(1-u)*(j%3?10:21);
          p.line(Math.round(hx+x*inner),Math.round(hy+y*inner),
            Math.round(hx+x*outer),Math.round(hy+y*outer),hex(j%2?'#ffb822':'#fffbda'));
        }
      }
      if (m.k === 2) for (let i = 0; i < 6; i++) { const a = -0.4 - i * 0.42; const r = 7 + m.age * 2.1; const y = hy + Math.sin(a) * r + m.age * m.age * 0.09; p.rect(Math.round(hx - s * Math.cos(a) * r), Math.round(y), i % 2 ? 1 : 2, 1, hex(F.sweat)); }
    }
    if (burst >= 0 && burst < F.star && shot.burstOn !== undefined) {
      const e = d[shot.burstOn]; const n = Math.min(FX.burst.length - 1, Math.floor((burst / F.star) * FX.burst.length)); const q = this.fx(`b${n}`, FX.burst[n]);
      p.blit(q, Math.round(at[shot.burstOn][0] - e.ox + e.head[0] + (shot.burstOn ? 8 : -8) - q.w / 2), Math.round(at[shot.burstOn][1] - e.oy + e.head[1] - q.h / 2));
    }
    this.finish(shot);
  }

  private sprites = new Map<string, Px>();
  private fx(k: string, rows: string[]): Px { let s = this.sprites.get(k); if (!s) { const g = ramp('gold'); s = sprite(rows, { 0: INK, 1: ramp('red')[2], 2: g[2], 3: g[3], 4: hex('#fffaf0'), 5: hex('#c9c3ae') }); this.sprites.set(k, s); } return s; }

  /** The streak a fast glove leaves between one drawing and the next. Only for punches on their way out. */
  private smear(fr: Frame, i: 0 | 1, x: number, y: number, who: 0 | 1 = i): void {
    const was = fr.last?.[i]; const now = fr.f[i]; if (!was || was === now) return;
    const a = this.man(was, i, who); const b = this.man(now, i, who); const r = ramp(this.looks![who].gloves);
    for (const k of [0, 1] as const) {
      const go = (k ? now.pose.aR - was.pose.aR : now.pose.aL - was.pose.aL); if (go < 0.12) continue;
      const x0 = a.glove[k][0] - a.ox; const y0 = a.glove[k][1] - a.oy; const x1 = b.glove[k][0] - b.ox; const y1 = b.glove[k][1] - b.oy; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); if (n < 7 || n > 60) continue;
      for (let s = 0; s < n; s++) { const t = s / n; const q = 1 + t * 5.5; const cx = x + x0 + (x1 - x0) * t; const cy = y + y0 + (y1 - y0) * t; for (let j = Math.ceil(-q); j <= q; j++) { const px = Math.round(cx); const py = Math.round(cy + j); const was2 = this.px.get(px, py); if (was2) this.px.set(px, py, blend(was2, r[j < -q * 0.3 ? 3 : 2], 4 + t * 10)); } }
    }
  }
  private shadow(x: number, y: number, k: number): void {
    const p = this.px; const rx = 24 * k; const deep = hex(F.shadow);
    for (let j = -5; j <= 5; j++) for (let i = Math.round(-rx); i <= rx; i++) { const q = (i / rx) ** 2 + (j / 5) ** 2; if (q > 1) continue; const px = Math.round(x) + i; const py = y + 1 + j; const c = p.get(px, py); if (c) p.set(px, py, blend(c, deep, F.shade)); }
  }
  /** The hall goes quiet: everything behind the men sinks. */
  private hush(k: number, ground: number): void {
    const p = this.px; const step = Math.max(0, Math.min(4, Math.round(k))); if (!step) return;
    for (let i = 0, n = Math.max(0, ground - K.farEdge) * p.w; i < n; i++) p.d[i] = sunk(p.d[i], step);
  }
  private bulbs(t: number, ground: number, view: number): void {
    const step=Math.floor(t*9);
    const white=hex('#fffbe0'), amber=hex('#ffc966');
    for(let i=0;i<4;i++) {
      const z=Math.imul(step*31+i*977,0x45d9f3b)>>>0;
      if(z%3===0) continue;
      const x=Math.round((z>>>4)%this.px.w-view*K.crowdSlide);
      const y=ground-K.farEdge-6-((z>>>14)%52);
      const size=2+(z%4);
      this.px.rect(x-size-2,y,size*2+5,1,amber);
      this.px.rect(x,y-size,1,size*2+1,amber);
      this.px.rect(x-1,y-1,3,3,white);
    }
  }
  private rays(t: number, white: boolean): void {
    const p = this.px; const a = hex(white ? F.whiteCol : F.rayA); const b = hex(white ? F.whiteCol : F.rayB); const cx = p.w * 0.45; const cy = p.h * 0.48; const spin = Math.floor(t * 20) * 0.09;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const q = Math.atan2(y - cy, x - cx) + spin; p.d[y * p.w + x] = Math.sin(q * 14) > 0.15 ? a : b; }
  }

  private finish(shot: Shot): void {
    if (!shot.tape) return;
    const p = this.px; const { w, h } = p; const n = Math.floor(shot.time * 24); const bar = ((shot.time * 0.11) % 1.4) * h;
    const row = new Uint32Array(w); const hi = tapeRamp[tapeRamp.length - 1];
    for (let y = 0; y < h; y++) {
      const o = y * w; const near = Math.abs(y - bar); const slip = near < 5 ? Math.round(Math.sin(n + y) * (5 - near) * 0.7) : y > h - 5 ? (n + y) % 5 : 0;
      for (let x = 0; x < w; x++) row[x] = aged(p.d[o + ((x + slip + w) % w)], y % 2 === 1);
      p.d.set(row, o);
      if (near < 3) for (let i = 0; i < 9; i++) { const x = (Math.imul(n * 7 + i * 13 + y, 0x9e3779b1) >>> 0) % w; p.rect(x, y, 2 + (i % 5), 1, hi); }
    }
    // Rounded glass of the set.
    [9, 6, 4, 3, 2, 2, 1, 1, 1].forEach((c, y) => { for (const j of [y, h - 1 - y]) { p.rect(0, j, c, 1, INK); p.rect(w - c, j, c, 1, INK); } });
    for (let i = 0; i < 5; i++) { const q = Math.imul(n * 57 + i, 0x9e3779b1) >>> 0; p.set(q % w, (q >> 9) % h, hi); }
  }
}
