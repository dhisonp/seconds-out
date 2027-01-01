// Everything a manager can do, as one list of plain actions. A career is its seed, its first man and these, in order.
import { replay, step } from '../sim/engine.ts';
import type { Behavior, Fight, Input, Trigger } from '../sim/types.ts';
import { hash } from '../sim/math.ts';
import { carries, nightSetup, scratch, settle, afterNights, type Making, type Payday } from './night.ts';
import { checkGoals } from './goals.ts';
import { accept, answerKnock, askTime, bookShow, buy, cab, endWeek, enterCup, file, flyers, hire, letGo, man, note, openReel, pads, rematch, runClass, setWork, takeKid, talk, watchSpar, type Lesson } from './week.ts';
import type { Career, GearId, Specialist, WorkId } from './types.ts';

export type Action =
  | { k: 'kid'; n: number }                                   // take one of the kids at the door; -1 sends them home
  | { k: 'door'; pick: 'a' | 'b' }                            // answer whoever knocked
  | { k: 'accept' | 'pass' | 'time'; offer: string }
  | { k: 'class' | 'cab' | 'flyers' | 'show' }                        // an evening on the gym itself
  | { k: 'cup'; man: string }                                 // enter him in the next tournament
  | { k: 'scratch'; man: string }                             // pull him out on the night
  | { k: 'reel'; rival: string }
  | { k: 'write'; of: 'rival' | 'man'; id: string; trigger: Trigger; behavior: Behavior; at: number }
  | { k: 'cross'; of: 'rival' | 'man'; id: string; n: number }
  | { k: 'spar' | 'talk' | 'release'; man: string }
  | { k: 'pads'; man: string; lesson: Lesson; score?: number }
  | { k: 'hire'; specialist: Specialist }
  | { k: 'buy'; gear: GearId }
  | { k: 'work'; man: string; work: WorkId }
  | { k: 'end' }
  | { k: 'night'; man: string; take: string[]; how: Making; inputs: Input[] }
  | { k: 'rematch'; man: string; rival: string }
  | { k: 'monday' }                                           // all the week's fights are done
  | { k: 'carry' };                                           // keep going after the belt

export function act(c: Career, a: Action): unknown {
  const v = run(c, a); checkGoals(c); return v;
}
function run(c: Career, a: Action): unknown {
  const offer = (): Career['offers'][number] | undefined => ('offer' in a ? c.offers.find((o) => o.id === a.offer) : undefined);
  switch (a.k) {
    case 'kid': if (a.n < 0) c.kids = []; else takeKid(c, a.n); return;
    case 'door': return c.knock ? answerKnock(c, a.pick) : '';
    case 'accept': { const o = offer(); if (o) accept(c, o); return; }
    case 'pass': c.offers = c.offers.filter((o) => o.id !== a.offer); return;
    case 'cab': return cab(c);
    case 'class': return runClass(c);
    case 'flyers': return flyers(c);
    case 'show': return bookShow(c);
    case 'cup': return enterCup(c, man(c, a.man));
    case 'scratch': scratch(c, man(c, a.man)); return;
    case 'time': { const o = offer(); return o ? askTime(c, o) : false; }
    case 'reel': return openReel(c, a.rival);
    case 'write': note(a.of === 'man' ? man(c, a.id).notes : file(c, a.id).notes, a.trigger, a.behavior, a.at); return;
    case 'cross': (a.of === 'man' ? man(c, a.id).notes : file(c, a.id).notes).splice(a.n, 1); return;
    case 'spar': return watchSpar(c, man(c, a.man));
    case 'talk': return talk(c, man(c, a.man));
    case 'release': if (a.man !== c.first) letGo(c, a.man); return;
    case 'pads': return pads(c, man(c, a.man), a.lesson, a.score);
    case 'hire': return hire(c, a.specialist);
    case 'buy': return buy(c, a.gear);
    case 'work': setWork(man(c, a.man), a.work); return;
    case 'end': endWeek(c); return;
    case 'night': return night(c, a);
    case 'rematch': rematch(c, man(c, a.man), a.rival); return;
    case 'monday': afterNights(c); return;
    case 'carry': c.carry = true; c.end = ''; return;
  }
}
/** Runs the fight again from what was pressed, so the money and the ladder come from the engine and not from the screen. */
function night(c: Career, a: Extract<Action, { k: 'night' }>): { pay: Payday; end: Fight } {
  const m = man(c, a.man); const all = carries(c, m); const setup = nightSetup(c, m, a.take.map((id) => all.find((x) => x.id === id)!).filter(Boolean), a.how);
  const end = replay(setup, a.inputs); while (end.phase !== 'over') step(end, setup);
  return { pay: settle(c, m, end, a.how), end };
}

/** One number for the whole state of a career, for checking a port. Keys in the order they were made don't matter. */
export function mark(c: Career): number {
  let h = 0x811c9dc5; const put = (v: unknown): void => {
    if (typeof v === 'number') h = hash(h, v); else if (typeof v === 'boolean') h = hash(h, v ? 1 : 0); else if (typeof v === 'string') for (let i = 0; i < v.length; i++) h = hash(h, v.charCodeAt(i));
    else if (Array.isArray(v)) { h = hash(h, v.length); v.forEach(put); } else if (v && typeof v === 'object') for (const k of Object.keys(v).sort()) { put(k); put((v as Record<string, unknown>)[k]); }
  };
  put(c); return h;
}
