export type Trigger = 'jab' | 'cross' | 'slip' | 'pressure' | 'flurry' | 'reset';
export type Behavior = 'dropRight' | 'lowJab' | 'pullRight' | 'bendWaist' | 'straightBack' | 'elbowsWide' | 'handsDrop' | 'circleLeft';
export type Stat = 'hands' | 'power' | 'feet' | 'engine' | 'defense' | 'heart';
export type Stats = Record<Stat, number>;
export type WeightId = 'light' | 'middle' | 'heavy';
export type PlanId = 'box' | 'pressure' | 'body';
export type ToneId = 'calm' | 'honest' | 'hard';

export interface Pattern { trigger: Trigger; behavior: Behavior; rate: number }
export interface PunchSpec { p: number; body?: boolean }
export interface Combo { w: number; seq: PunchSpec[] }
export interface Style { range: number; tempo: number; cue: number; slip: number; counter: number; press: number; body: number; combos: Combo[] }

export interface FighterSetup {
  name: string; stats: Stats; chin: number; style: Style;
  habits: Pattern[]; noise: Pattern[];
  adapt: { after: number; toRate: number; fakeRate: number };
  exploit: number;
}

export type CallSpec =
  | { id: string; kind: 'general' }
  | { id: string; kind: 'answer'; trigger: Trigger; behavior: Behavior; drilled: boolean; level?: number }   // level: how well he knows it, 0 to 3; without one, 'drilled' decides
  | { id: string; kind: 'combo'; combo: string };

export interface FightSetup {
  seed: number; weight: WeightId; rounds: number;
  me: FighterSetup; opp: FighterSetup;
  calls: CallSpec[];                       // camp calls; general calls are always available
  conditioning: boolean; defense: boolean;
  tape: boolean;                           // tape footage: no coach, no knockdowns, no bell
  /** How long a round runs, and what its clock reads. Left out, the engine's own. */
  roundTicks?: number; clockSeconds?: number;
  /** What a judge gives a called answer. Left out, the engine's own. Short bouts need it lower, or one shout decides them. */
  answerPoints?: number;
  /** How much harder a called answer lands, in percent. Left out, the engine's own. */
  answerPct?: number;
  /** How your man arrives on the night, and what the gym has taught him. Left out, he's fresh and knows nothing extra. */
  form?: Form;
}
export interface Form {
  tank: number; trust: number; swellL: number; swellR: number; cut: number;
  own: Partial<Record<Behavior, number>>;  // percent chance he answers a habit without being told
  treatPct: number;                        // how well the corner deals with swelling and cuts
}

/** A player input. `t` is the engine tick at which it is applied. */
export type Input =
  | { t: number; k: 'call'; id: string }
  | { t: number; k: 'towel' }
  | { t: number; k: 'corner'; act: 'treat' }
  | { t: number; k: 'corner'; act: 'breathe' }
  | { t: number; k: 'corner'; act: 'plan'; plan: PlanId }
  | { t: number; k: 'corner'; act: 'habit'; trigger: Trigger; behavior: Behavior; replace: number }
  | { t: number; k: 'tone'; id: ToneId }
  | { t: number; k: 'bell' };

export type Act =
  | 'guard' | 'set' | 'punch' | 'slip' | 'bend' | 'cover' | 'wide' | 'breathe'
  | 'hit' | 'stun' | 'down' | 'up' | 'out';

export interface Move { k: 'punch' | 'slip' | 'wait'; p: number; body: boolean; dir: number; dur: number; ans: number; pay: boolean; sharp: number }

/** One arm's punch. Runs on its own clock so a combination can overlap. */
export interface Arm { p: number; t: number; hit: number; dur: number; wind: number; body: boolean; ans: number; pay: boolean; sharp: number; res: number }

export interface Slide { t: number; dur: number; dx: number; dz: number }

export interface Fighter {
  x: number; z: number;
  act: Act; t: number; dur: number; dir: number;
  arms: [Arm | null, Arm | null];
  q: Move[]; nextAt: number;
  mv: Slide | null;
  flaw: Behavior | ''; flawT: number; flawDur: number; fake: boolean; flawUsed: boolean;
  combo: number;                // punches thrown in the current attack
  think: number; stepIn: number; resetCd: number; pressCd: number; backSteps: number; wantReset: boolean; sideDir: number; sideSteps: number;
  stam: number; tank: number; wear: number; bodyWear: number; hurt: number;
  swellL: number; swellR: number; cut: number;
  rest: number; guardUp: number; bodyBias: number; goTime: number; angleTime: number;
  kds: number; kdRound: number; unanswered: number; unansweredT: number;
  hitDir: number; hitBody: boolean; hitForce: number;
  landed: number; clean: number; thrown: number;
}

export interface Coach {
  trust: number; heat: number;
  pend: { id: string; at: number } | null;
  primed: { id: string; trigger: Trigger; behavior: Behavior; quality: number; until: number; from: number; drawAt: number } | null;
  mood: 'none' | 'nod' | 'glance' | 'ignore'; moodT: number;
  verdict: { good: boolean; at: number; id: string } | null;
  lastCall: number;
}

export type Phase = 'fight' | 'count' | 'corner' | 'over';
export type Method = 'KO' | 'TKO' | 'CUT' | 'DEC' | 'DRAW' | 'TOWEL';

export interface Fight {
  tick: number; rng: number; phase: Phase;
  round: number; clock: number;            // ticks elapsed in this round
  f: [Fighter, Fighter];
  coach: Coach; calls: CallSpec[]; plan: PlanId; tone: { power: number; defense: number };
  answers: Partial<Record<Behavior, number>>; rate: Partial<Record<Behavior, number>>;
  count: { who: number; n: number; t: number; upAt: number } | null;
  corner: { t: number; left: number; toneDone: boolean } | null;
  pts: [number, number]; roundKd: [number, number];
  cards: [number, number][][];             // cards[judge][round] = [me, opp]
  result: { winner: number; method: Method; round: number; clock: number } | null;
}

export type Ev =
  | { k: 'bell' } | { k: 'roundEnd' } | { k: 'cornerEnd' }
  | { k: 'throw'; f: number; p: number; body: boolean }
  | { k: 'land'; f: number; p: number; body: boolean; clean: boolean; dmg: number; ans: boolean }
  | { k: 'block'; f: number; p: number; body: boolean }
  | { k: 'miss'; f: number; p: number }
  | { k: 'step'; f: number }
  | { k: 'trigger'; f: number; trigger: Trigger; behavior: Behavior | ''; fake: boolean }
  | { k: 'answer'; f: number; behavior: Behavior; quality: number }
  | { k: 'payoff'; f: number; behavior: Behavior; p: number }
  | { k: 'answerFail'; f: number; behavior: Behavior; baited: boolean }
  | { k: 'call'; id: string } | { k: 'heard'; id: string; ok: boolean } | { k: 'primeEnd'; id: string; reached: boolean }
  | { k: 'verdict'; good: boolean }
  | { k: 'hurt'; f: number }
  | { k: 'kd'; f: number } | { k: 'count'; n: number } | { k: 'up'; f: number }
  | { k: 'end'; winner: number; method: Method };
