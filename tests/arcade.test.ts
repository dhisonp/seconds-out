import test from 'node:test';
import assert from 'node:assert/strict';
import { circuit, choices, emptyLedger, newRun, type Run } from '../src/arcade/circuit.ts';
import { Duel, lessons } from '../src/arcade/duel.ts';
import { settle } from '../src/arcade/ledger.ts';

function fight(run:Run,train=false):Duel {
  const d=new Duel(run,8123,train);
  for(let j=0;j<5000 && !d.over;j++){
    if(!(j%17) && !d.covered) d.input(d.incoming ?? ((d.stars===3&&(!train||d.lesson===5))?'smash':d.target??'body'));
    d.tick();
  }
  assert.equal(d.won,true,'bout '+run.at);
  return d;
}

test('complete all lessons, even after waiting a minute, with no effect on the run',()=>{
  const d=new Duel(newRun(),12,true);
  for(let i=0;i<4000;i++) d.tick();
  assert.equal(d.over,false);
  const book=emptyLedger();
  const finished=fight(newRun(),true);
  assert.equal(finished.lesson,lessons.length);
  settle(book,finished);
  assert.deepEqual(book,{...emptyLedger(),trained:true});
});
test('play both circuits without losing a perk or offering duplicate perks',()=>{
  const book=emptyLedger();
  for(const hard of [false,true]) {
    let run=newRun(hard);
    for(let i=0;i<circuit.length;i++){
      const bout=fight(run);
      assert.equal(bout.enemyHP,0);
      assert.equal(bout.rating,3);
      assert.ok(bout.counters>0);
      settle(book,bout);
      if(i<circuit.length-1) {
        run=JSON.parse(JSON.stringify(book.run));
        assert.ok(run.pick);
        const pair=choices(run);
        assert.equal(new Set([...run.perks,...pair]).size,run.perks.length+2);
        run.perks.push(pair[0]);run.pick=false;
      }
    }
    assert.equal(book.run,null);
  }
  assert.equal(book.clears,2); assert.equal(book.hardClears,1);
  assert.equal(book.wins,12); assert.equal(book.kos,12);
  assert.deepEqual(book.medals,[3,3,3,3,3,3]);
});
test('failure preserves a checkpoint, repeating jab is no substitute for defence',()=>{
  const book=emptyLedger();
  book.run={...newRun(),at:3,perks:['engine','power','chin'],score:12525};
  const old=structuredClone(book.run);
  const d=new Duel(book.run,4);
  for(let k=0;k<4200&&!d.over;k++){if(k%20===0)d.input('jab');d.tick();}
  assert.ok(d.over);assert.equal(d.hp,0);
  settle(book,d);
  assert.equal(book.losses,1); assert.deepEqual(book.run,old);
});
test('a high shot needs duck, a body shot needs block, one read per shot',()=>{
  for(const i of [0,1]){
    const d=new Duel({...newRun(),at:i},42);
    while(!d.incoming) d.tick();
    assert.equal(d.incoming,i?'block':'duck');
    d.input(d.incoming);
    while(d.incoming) d.tick();
    assert.equal(d.stars,1); assert.equal(d.hp,100);
    assert.ok(d.counter>0);
    while(d.hp===100&&!d.over) d.tick();
    assert.ok(d.hp<100);
  }
});
