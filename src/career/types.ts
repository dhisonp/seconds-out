// The manager's side: everything between fights. Plain data, whole numbers, one seed. No browser, no clock.
import type { Look } from '../sim/build.ts';
import type { Behavior, Method, Pattern, Stats, Style, Trigger, WeightId } from '../sim/types.ts';

export type WorkId = 'road' | 'bags' | 'spar' | 'slips' | 'rest';
export type GearId = 'bags' | 'hats' | 'scale' | 'cuts' | 'tapes' | 'sign';

/** Something you wrote down about a man. `seen` lists the reels or sparring sessions you saw it in. It may be wrong. */
export interface Note { trigger: Trigger; behavior: Behavior; seen: number[] }

export interface Record3 { w: number; l: number; d: number; ko: number }

/** A man on the other side of town. */
export interface Rival {
  id: string; name: string; nick: string; tag: string; weight: WeightId; look: Look; age: number;
  level: number; stats: Stats; chin: number; style: Style;
  habits: Pattern[]; noise: Pattern[]; adapt: { after: number; toRate: number; fakeRate: number }; exploit: number;
  rec: Record3;
}

export interface Bout { rival: string; weeks: number; purse: number; place: string; title: boolean }
export interface Past { week: number; rival: string; name: string; won: number; method: Method; round: number; title: boolean }

/** One of yours. Stats and ceilings are kept times ten. */
export interface Boxer {
  id: string; name: string; age: number; weight: WeightId; look: Look; from: string;
  stats: Stats; top: Stats; chin: number; flaws: Pattern[];
  notes: Note[]; watched: number;
  knows: Partial<Record<Behavior, number>>;       // answers he has drilled: 1 the idea, 2 sharp, 3 second nature
  combos: string[];
  work: WorkId; fresh: number; sharp: number; over: number; trust: number;
  swellL: number; swellR: number; cut: number; out: number; why: string;
  rec: Record3; past: Past[]; bout: Bout | null; spar: number;   // spar: seed of this week's sparring
}

export interface Offer { id: string; man: string; rival: string; weeks: number; purse: number; place: string; title: boolean; rematch: boolean; asked: boolean; timed: boolean }
/** What you have on a rival. */
export interface File { notes: Note[]; reels: number[]; met: number }

export interface News { k: string; [v: string]: string | number }
export interface Knock { id: string; man: string }

export type Stage = 'week' | 'night' | 'over';
export interface Career {
  v: 1; seed: number; rng: number; next: number;
  gym: string; week: number; evenings: number; money: number; low: number;
  men: Boxer[]; rivals: Record<string, Rival>; ladder: Record<WeightId, string[]>;
  files: Record<string, File>; offers: Offer[]; kids: Boxer[]; knock: Knock | null; seen: string[];
  gear: GearId[]; guest: number; news: News[]; stage: Stage; nights: string[];
  belts: number; end: '' | 'broke' | 'belt'; carry: boolean;
}
