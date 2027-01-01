// How the window is shared out: how big a picture pixel is, and what goes to the picture and what to the bench.
// Nothing but numbers in and numbers out, so another platform can use the same rules with its own window size.
import look from '../../data/look.json' with { type: 'json' };

/** full: the picture fills the window and the controls lie on top. deck: picture above, a strip of controls below.
 *  side: picture left, bench right. stack: the tall-window version, picture above and a bench that scrolls. */
export type Mode = 'full' | 'deck' | 'side' | 'stack';
/** u: points per picture pixel. roomy: wide enough for more across. ring and bench in picture pixels. */
export interface Layout { mode: Mode; roomy: boolean; u: number; ring: [w: number, h: number]; bench: [w: number, h: number] }

/** `w` and `h` in points, `density` in screen dots per point. `page` is the screen's name. */
export function layout(w: number, h: number, density: number, page: string): Layout {
  if (page === 'arcade') {
    const bottom = Math.round(Math.min(h*.36, w<h ? Math.max(195,h*.30) : Math.max(86,h*.175)));
    const scale = Math.min((h-bottom)/192, w/176);
    return { mode:'deck',roomy:w>=h,u:scale,ring:[Math.ceil(w/scale),Math.ceil((h-bottom)/scale)],bench:[Math.ceil(w/scale),Math.ceil(bottom/scale)] };
  }
  const P = look.pixel; const L = look.layout;
  const wide = w > h * P.turn && w >= P.sideMin; const mode: Mode = wide ? ((L.wide as Record<string, Mode>)[page] ?? 'side') : 'stack';
  // A picture pixel is always a whole number of screen dots, so a two-dot display can use half points. The office pages use a finer grain than the fights.
  const part = density === 2 ? 2 : 1; const grain = ([gw, gh]: number[]): number => Math.max(P.min, Math.min(P.max, Math.floor(Math.min(w / gw, h / gh) * part) / part)); let u = grain(!wide ? [P.wide, P.tall] : P.fine);
  // A fight is drawn bigger if that still leaves a ring worth looking at.
  const D = L.deck; const strip = (k: number): number => (Math.ceil(w / k) >= D.across && Math.ceil(h / k) - D.one < D.most + 40 ? D.one : D.two);
  if (mode === 'deck') { const b = grain(P.bold); if (Math.ceil(h / b) - strip(b) >= D.bold) u = b; }
  const pw = Math.ceil(w / u); const ph = Math.ceil(h / u);
  if (mode === 'full') return { mode, roomy: pw >= L.fullRoomy, u, ring: [pw, ph], bench: [pw, ph] };
  if (mode === 'deck') { const k = strip(u); const rh = Math.min(ph - k, D.most); return { mode, roomy: k === D.two, u, ring: [pw, rh], bench: [pw, ph - rh] }; }
  if (mode === 'side') { const [least, share, most] = L.side; const bench = Math.round(Math.max(least, Math.min(most, pw * share))); return { mode, roomy: false, u, ring: [pw - bench, ph], bench: [bench, ph] }; }
  if (page==='gym') {
    const rh=Math.round(Math.min(ph*.36,pw*.59));
    return {mode,roomy:pw>=P.roomy,u,ring:[pw,rh],bench:[pw,ph-rh]};
  }
  const s = (L as unknown as Record<string, unknown>)[page]; const rh = Math.round((typeof s === 'number' ? s : 0.5) * (h / u < P.squat ? 0.86 : 1) * ph);
  return { mode, roomy: pw >= P.roomy, u, ring: [pw, rh], bench: [pw, ph - rh] };
}
