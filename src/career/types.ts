// The manager's side: everything between fights. Plain data, whole numbers, one seed. No browser, no clock.
import type { Look } from '../sim/build.ts';
import type { Behavior, Method, Pattern, Stats, Style, Trigger, WeightId } from '../sim/types.ts';

export type WorkId = 'road' | 'bags' | 'spar' | 'slips' | 'rest';
export type Specialist = 'assistant' | 'physio' | 'partner';
export type GearId = 'bags' | 'speed' | 'hats' | 'scale' | 'cuts' | 'tapes' | 'sign' | 'canvas' | 'showers';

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

/** `cup`: 0 an ordinary bout, 1 a tournament semi-final, 2 the final, the same night. */
export interface Bout { rival: string; weeks: number; place: string; title: boolean; cup: number }
export interface Past { week: number; rival: string; name: string; won: number; method: Method; round: number; title: boolean; cup: number }

/** One of yours. Stats and ceilings are kept times ten. */
export interface Boxer {
  id: string; name: string; nick: string; age: number; weight: WeightId; look: Look; from: string;
  home: string; job: string; drive: string; temper: string; style: string; cheer: string;
  stats: Stats; top: Stats; chin: number; flaws: Pattern[];
  notes: Note[]; watched: number;
  knows: Partial<Record<Behavior, number>>;       // answers he has drilled: 1 the idea, 2 sharp, 3 second nature
  combos: string[];
  work: WorkId; fresh: number; sharp: number; over: number; trust: number;
  swellL: number; swellR: number; cut: number; out: number; why: string;
  rec: Record3; past: Past[]; bout: Bout | null; spar: number;   // spar: seed of this week's sparring
}

export interface Offer { id: string; man: string; rival: string; weeks: number; place: string; title: boolean; rematch: boolean; timed: boolean }
/** What you have on a rival. */
export interface File { notes: Note[]; reels: number[]; met: number }

export interface News { k: string; [v: string]: string | number }
export interface Knock { id: string; man: string }
/** One line in the week's books. */
export interface Line { k: 'dues' | 'rent' | 'kit' | 'partner' | 'van' | 'tickets'; n: number }

export type Stage = 'week' | 'night' | 'over';
export interface Career {
  v: 2; seed: number; rng: number; next: number;
  gym: string; week: number; evenings: number; money: number; low: number; members: number;
  men: Boxer[]; rivals: Record<string, Rival>; ladder: Record<WeightId, string[]>;
  files: Record<string, File>; offers: Offer[]; kids: Boxer[]; knock: Knock | null; seen: string[];
  hired?: Specialist;
  gear: GearId[]; guest: number; news: News[]; stage: Stage; nights: string[];
  belts: number; end: '' | 'broke' | 'champ'; carry: boolean;
  /** Your first man. Nobody else turns up at the door until he has won a few. */
  first: string; open: boolean;
  goals: string[]; cups: string[];
  /** The week each gym-wide job was last done. */
  used: { cab?: number; class: number; flyers: number; show: number };
  /** Last Friday's books. */
  books: Line[];
}
