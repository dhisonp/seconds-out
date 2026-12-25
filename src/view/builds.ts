import look from '../../data/look.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import { BUILDS, type Build } from './rig.ts';

export function buildFor(l: Look, weight: 'light' | 'middle' | 'heavy'): Build {
  const b = BUILDS[l.build]; const k = look.weightBulk[weight];
  return { ...b, w: b.w * (0.5 + k * 0.5), muscle: b.muscle * k, belly: b.belly * (k > 1 ? 1.06 : 1) };
}
