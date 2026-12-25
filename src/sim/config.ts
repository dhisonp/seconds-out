// The engine's only outside input: plain data.
import habits from '../../data/habits.json' with { type: 'json' };
import punches from '../../data/punches.json' with { type: 'json' };
import calls from '../../data/calls.json' with { type: 'json' };
import camp from '../../data/camp.json' with { type: 'json' };
import corner from '../../data/corner.json' with { type: 'json' };
import builder from '../../data/builder.json' with { type: 'json' };
import engine from '../../data/engine.json' with { type: 'json' };
import type { Behavior, Trigger } from './types.ts';

export interface PunchData { name: string; arm: number; straight: boolean; hit: number; dur: number; chain: number; ideal: number; max: number; dmg: number; cost: number }
export interface AnswerStep { k: 'slip' | 'punch'; dir?: number; p?: number; body?: boolean; pay?: number }
export interface BehaviorData { mark: string; open: "head" | "body"; ticks: number; onset: number; call: string; answer: AnswerStep[] }

export const HABITS = habits as unknown as {
  triggers: Record<Trigger, { mark: string; draw: 'wait' | 'jab' | 'press'; short: string }>;
  behaviors: Record<Behavior, BehaviorData>;
  table: { id: string; trigger: Trigger; behavior: Behavior }[];
  rates: { real: number; false: number };
};
export const PUNCH = punches as unknown as Record<number, PunchData>;
export const CALLS = calls;
export const CAMP = camp as unknown as Omit<typeof camp, 'combos'> & { combos: { id: string; text: string; name: string; punches: { p: number; body?: boolean }[] }[] };
export const CORNER = corner;
export const BUILDER = builder;
export const E = engine;
