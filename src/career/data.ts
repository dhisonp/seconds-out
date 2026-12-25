import career from '../../data/career.json' with { type: 'json' };
import people from '../../data/people.json' with { type: 'json' };
import events from '../../data/events.json' with { type: 'json' };
import type { Trigger } from '../sim/types.ts';
import type { GearId, WorkId } from './types.ts';

export interface Do { money?: number; trust?: number; fresh?: number; sharp?: number; over?: number; out?: number; weeks?: number; members?: number; evenings?: number; guest?: number; leave?: number; all?: number }
export interface Choice { say: string; do: Do; then: string; risk?: { pct: number; do: Do; then: string } }
export interface EventData { id: string; when: string; text: string; a: Choice; b: Choice }
interface Work { main: string; side: string; fresh: number; sharp: number; over: number; nick: number }
interface Gear { cost: number; gainPct?: number; sweatPct?: number; treatPct?: number; walkInPct?: number; members?: number }

export const C = career as unknown as Omit<typeof career, 'work' | 'gear'> & { work: Record<WorkId, Work>; gear: Record<GearId, Gear> };
export const PEOPLE = people as unknown as Omit<typeof people, 'styles'> & {
  styles: Record<string, { tag: string[]; can: Trigger[]; range: number; tempo: number; cue: number; slip: number; counter: number; press: number; body: number; combos: { w: number; c: string }[] }>;
};
export const EVENTS = events.list as unknown as EventData[];
export const WORKS = Object.keys(career.work) as WorkId[];
export const GEAR = Object.keys(career.gear) as GearId[];
