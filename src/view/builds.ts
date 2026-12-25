import look from '../../data/look.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import { BUILDS, type Build } from './rig.ts';

export function buildFor(l: Look, weight: 'light' | 'middle' | 'heavy'): Build {
  const b = BUILDS[l.build] ?? BUILDS.medium; const k = look.weightBulk[weight];
  const tall = l.height === 'tall' ? 1.04 : l.height === 'short' ? 0.95 : 1; const long = l.arms === 'long' ? 1.06 : l.arms === 'short' ? 0.95 : 1;
  return { ...b, h: b.h * tall, leg: b.leg * tall, arm: b.arm * long * tall, w: b.w * (0.5 + k * 0.5), muscle: b.muscle * k, belly: b.belly * (k > 1 ? 1.06 : 1) };
}
