import { OPPONENTS, preset, type Look } from '../sim/build.ts';

export const hero = {name:'Eddie Marsh', look:{...preset().look,vest:undefined,gloves:'red',trunks:'white',trim:'red',skin:'s4'}, weight:'middle' as const};
export interface Challenger {
  name:string; nick:string; tip:string; look:Look;
  life:number; power:number; warning:number; rest:number;
  // One or more head and body punches per exchange.
  patterns:string[];
}
export const circuit: Challenger[] = [
  { ...OPPONENTS[0], life:231,power:9,warning:60,rest:107,patterns:['H'],
    tip:'He only swings high. Duck, then hit back while his hands are down.' },
  { name:'Leon Pike',nick:'Switchblade',life:178,power:11,warning:53,rest:90,patterns:['B','H','B'],
    look:{...OPPONENTS[0].look,hair:'mohawk',hairColor:'ginger',skin:'s0',gloves:'green',trunks:'green',beard:'',build:'lean'},
    tip:'He digs for the ribs. Block his body shots. Keep an eye on your gas tank.' },
  { ...OPPONENTS[1],look:{...OPPONENTS[1].look,hair:'bald',gloves:'blue'},life:205,power:11,warning:49,rest:82,patterns:['HH','B','HB'],
    tip:'He doubles up. Watch for a second swing before you counter.' },
  { name:'Rico Santos',nick:'The Ghost',life:231,power:12,warning:42,rest:77,patterns:['BH','HB','HH'],
    look:{...OPPONENTS[1].look,skin:'s2',hair:'slick',trunks:'blue',gloves:'blue',trim:'white',beard:'goatee',build:'medium'},
    tip:'Two at a time. Switch your defence as soon as you see his next move.' },
  { name:'Cole Watts',nick:'Dynamite',life:268,power:17,warning:48,rest:75,patterns:['B','HHB','BB','BH'],
    look:{...OPPONENTS[1].look,skin:'s5',hair:'braids',trunks:'cream',gloves:'gold',trim:'red',build:'solid'},
    tip:'One big shot and you’ll feel it. Save a full row of stars for a counter.' },
  { ...OPPONENTS[2],life:310,power:14,warning:38,rest:70,patterns:['HBH','BBH','HH','BHB','HBB'],
    tip:'He changes levels mid-combination. Stay patient. Make the last shot yours.' },
];

export const perks = {
  power:['Heavy hands','Your jab and body shot deal 2 more damage.'],
  engine:['Second wind','Recover stamina faster between punches.'],
  chin:['Granite chin','Start each bout with 25 more health.'],
  spark:['Fast start','Start each bout with two stars.'],
  timing:['Quick draw','Gain an extra star on a counter.'],
  shell:['Tight guard','Take 3 less damage from every punch.'],
} as const;
export type Perk = keyof typeof perks;
export interface Run { at:number; perks:Perk[]; score:number; hard:boolean; pick?:boolean }
export const newRun = (hard=false):Run=>({at:0,perks:[],score:0,hard});
export function choices(run:Run):Perk[] {
  const pool = (Object.keys(perks) as Perk[]).filter(k=>!run.perks.includes(k));
  const i = (run.at*3)%pool.length;
  return [pool[i],pool[(i+1)%pool.length]];
}
export interface Ledger {
  run: Run | null;
  wins:number; losses:number; kos:number; best:number; clears:number; hardClears:number;
  medals:number[]; fastest:number; combo:number; trained:boolean;
}
export const emptyLedger = ():Ledger=>({run:null,wins:0,losses:0,kos:0,best:0,clears:0,hardClears:0,medals:[],fastest:0,combo:0,trained:false});
