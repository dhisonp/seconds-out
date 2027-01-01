import { circuit, emptyLedger, type Ledger } from './circuit.ts';
import type { Duel } from './duel.ts';

const KEY = 'seconds-out-arcade';
let memory:Ledger|null=null;

export function readLedger():Ledger {
  if(memory) return memory;
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if(data && Array.isArray(data.medals) && (!data.run || circuit[data.run.at])) return memory=data;
  } catch { /* play in memory */ }
  return memory=emptyLedger();
}
export function saveLedger(book:Ledger):void {
  memory=book;
  try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* session only */ }
}

// The post-fight choice belongs to the saved run. Reloading never awards a
// second win, loses the choice, or lets a loss reset a championship run.
export function settle(book:Ledger, duel:Duel):void {
  if(!duel.over) return;
  if(duel.training) { book.trained=true; return; }
  const run = duel.run;
  book.combo=Math.max(book.combo,duel.best);
  if(!duel.won) { book.losses++; return; }
  book.wins++;
  if(!duel.enemyHP) {
    book.kos++;
    const time=60-duel.left;
    book.fastest=book.fastest ? Math.min(time,book.fastest) : time;
  }
  book.medals[run.at]=Math.max(book.medals[run.at]||0,duel.rating);
  const score=run.score+duel.points+duel.bonus;
  book.best=Math.max(book.best,score);
  if(run.at+1===circuit.length) {
    book.clears++;
    if(run.hard) book.hardClears++;
    book.run=null;
  } else book.run={...run,score,at:run.at+1,pick:true};
}
