// How the screen is shared out: how big a picture pixel is, and what goes to the ring and what to the bench.
// Nothing but numbers in and numbers out, so another platform can use the same rules with its own window size.
import look from '../../data/look.json' with { type: 'json' };

/** u: points per picture pixel. side: bench on the right instead of below. roomy: a bench below, wide enough for more across. ring and bench in picture pixels. */
export interface Layout { side: boolean; roomy: boolean; u: number; ring: [w: number, h: number]; bench: [w: number, h: number] }
type Page = keyof typeof look.layout;

/** `w` and `h` in points, `density` in screen dots per point. `page` is the screen's name. */
export function layout(w: number, h: number, density: number, page: string): Layout {
  const P = look.pixel; const L = look.layout;
  const side = w > h * P.turn && w >= P.sideMin;
  // A picture pixel is always a whole number of screen dots, so a two-dot display can use half points.
  const part = density === 2 ? 2 : 1; const fit = Math.min(w / (side ? P.sideWide : P.wide), h / (side ? P.sideTall : P.tall));
  const u = Math.max(P.min, Math.min(P.max, Math.floor(fit * part) / part));
  const pw = Math.ceil(w / u); const ph = Math.ceil(h / u);
  if (side) { const [least, share, most] = L.side; const bench = Math.round(Math.max(least, Math.min(most, pw * share))); return { side, roomy: false, u, ring: [pw - bench, ph], bench: [bench, ph] }; }
  const s = L[page as Page]; const rh = Math.round((typeof s === 'number' ? s : 0.5) * (h / u < P.squat ? 0.86 : 1) * ph);
  return { side, roomy: pw >= P.roomy, u, ring: [pw, rh], bench: [pw, ph - rh] };
}
