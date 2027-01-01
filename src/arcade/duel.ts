// A separate, deterministic ruleset for direct control. The animator sees the
// same bodies, contact ticks and punch trajectories as a coached fight.
import { create } from '../sim/engine.ts';
import { fightSetup, preset } from '../sim/build.ts';
import { PUNCH } from '../sim/config.ts';
import { next } from '../sim/math.ts';
import type { Act, Arm, Fighter } from '../sim/types.ts';
import { circuit, type Challenger, type Run } from './circuit.ts';

export type Move = 'duck'|'block'|'jab'|'body'|'smash';
export type Impact = 'hit'|'counter'|'smash'|'miss'|'block'|'caught'|'guard'|'gas'|'throw';
export const lessons = [
  'Tap Jab when his body is covered.',
  'Tap Body to get under his high guard.',
  'Duck the high punch. Watch for red.',
  'Block the body shot. Watch for blue.',
  'Duck, then hit back on Counter!',
  'Three stars! Throw your Smash.',
];

const pose = (f:Fighter,act:Act,dur:number):void=>{ f.act=act; f.t=0; f.dur=dur; };
const swing = (f:Fighter,p:number,body:boolean):void=>{
  const d=PUNCH[p];
  f.arms[d.arm as 0|1]={p,t:0,hit:d.hit,dur:d.dur,wind:0,body,ans:0,pay:false,sharp:0,res:0};
  pose(f,'punch',d.dur);
  f.thrown++;
};

export class Duel {
  readonly s = create(fightSetup(9,preset(),0,{calls:[],conditioning:false,defense:false,flaw:false}));
  readonly me = this.s.f[0];
  readonly rival = this.s.f[1];
  readonly foe:Challenger;
  readonly run:Run;
  readonly training:boolean;
  readonly maxHP:number;
  hp:number;
  enemyHP:number;
  stars:number;
  lesson=0;
  streak=0;
  best=0;
  counters=0;
  points=0;
  counter=0;
  guard:'high'|'low'|'open'='low';
  over=false;
  won=false;
  freeze=0;
  feedback='';
  showFor=0;
  impact:(kind:Impact)=>void=()=>{};
  private rng:number;
  private exchange=0;
  private pattern='';
  private countdown=0;
  private cooldown=0;
  private breathing=0;
  private defend:Move|null=null;
  private defenceTime=0;
  private buffered:{move:Move;until:number}|null=null;
  private powered=false;
  private reply=false;
  private lastShot:Move|null=null;
  private repeat=0;
  private gap=1670;
  private center=0;

  constructor(run:Run,seed:number,training=false) {
    this.run=run;
    this.training=training;
    this.rng=seed;
    this.foe=circuit[run.at];
    this.maxHP=this.hp=run.perks.includes('chin')?125:100;
    this.enemyHP=this.foe.life;
    this.stars=run.perks.includes('spark')?2:0;
    this.countdown=training?Infinity:120;
    this.me.x=835; this.rival.x=-835;
  }
  get left():number { return Math.max(0,60-Math.floor(this.s.tick/60)); }
  get bonus():number { return this.won ? this.left*20+this.hp*10+(this.enemyHP===0?500:0) : 0; }
  get rating():number { return !this.won ? 0 : this.enemyHP>0 ? 1 : this.hp===this.maxHP ? 3 : 2; }
  get incoming():Move|null { return this.pattern ? this.pattern[0]==='H'?'duck':'block' : null; }
  get progress():number { return this.incoming?Math.max(0,this.countdown/this.windup):0; }
  get covered():boolean { return !!this.incoming && this.defend===this.incoming; }
  get remaining():number { return this.pattern.length; }
  get furious():boolean { return this.run.at>=3 && this.enemyHP*2<=this.foe.life; }
  get windup():number { return this.training?78:this.foe.warning-(this.run.hard?7:0)-(this.furious?5:0); }
  get target():Move|null {
    if(this.incoming) return this.incoming;
    if(this.training && this.lesson===5) return 'smash';
    if(this.guard==='open') return null;
    return this.guard==='high'?'body':'jab';
  }
  private say(text:string,kind:Impact):void {
    this.feedback=text;
    this.showFor=36;
    this.impact(kind);
  }
  input(move:Move):void {
    if(this.over) return;
    this.buffered={move,until:this.s.tick+10};
  }
  private use(move:Move):void {
    const f=this.me;
    if(move==='duck'||move==='block') {
      f.arms=[null,null];
      this.defend=move;
      // A press during the tell covers this shot. The next shot needs its own read.
      this.defenceTime=this.incoming ? this.countdown+6 : 23;
      pose(f,move==='duck'?'bend':'cover',this.defenceTime+9);
      this.cooldown=5;
      return;
    }
    if(this.training && this.lesson===5 && move!=='smash') { this.say('Use Smash!','guard'); return; }
    if(this.training && this.lesson<5 && move==='smash') return;
    if(move==='smash' && this.stars<3) { this.say('Earn 3 stars','gas'); return; }
    if(this.training && this.lesson<2 && move!==this.target) { this.say('Try '+this.target+'!','guard'); return; }
    const cost=move==='smash'?0:move==='jab'?155:220;
    if(f.stam<cost) { this.say('Catch your breath','gas'); return; }
    f.stam-=cost;
    this.breathing=22;
    this.defend=null;
    this.defenceTime=0;
    this.powered=move==='smash';
    if(this.powered) this.stars=0;
    this.reply=this.counter>0 && !this.incoming;
    this.counter=0;
    this.repeat=this.lastShot===move?this.repeat+1:1;
    this.lastShot=move;
    const p=this.powered?6:move==='jab'?1:4;
    swing(f,p,move==='body');
    this.cooldown=PUNCH[p].hit+(this.powered?22:move==='jab'?8:12);
    this.impact('throw');
  }

  private teach(n:number):void {
    this.lesson=n;
    this.counter=0;
    this.buffered=null;
    this.showFor=0;
    this.me.stam=1000;
    if(n===1) this.guard='high';
    if(n>=2 && n<=4) { this.guard='open'; this.countdown=50; }
    if(n===5) { this.stars=3; this.countdown=Infinity; }
    if(n===lessons.length) this.finish(true);
  }
  private myHit(a:Arm):void {
    const blocked = !this.reply && !this.powered && (this.incoming || (a.body ? this.guard==='low':this.guard==='high'));
    if(blocked || (this.training && (this.lesson===2||this.lesson===3||(this.lesson===4 && !this.reply)))) {
      a.res=2;
      this.streak=0;
      this.say('Guarded','guard');
      return;
    }
    a.res=1;
    this.streak++;
    this.best=Math.max(this.best,this.streak);
    const base=(a.body?8:5)+(this.run.perks.includes('power')?2:0);
    const damage=this.powered?(this.reply?38:26):this.reply?base+11:base;
    if(this.reply) {
      this.counters++;
      this.stars=Math.min(3,this.stars+(this.run.perks.includes('timing')?2:1));
    }
    if(!this.training) this.enemyHP=Math.max(0,this.enemyHP-damage);
    this.points+=damage*10+Math.min(this.streak,10)*15;
    this.me.landed++;
    this.react(1,a,damage);
    this.say(this.powered?'Smash!':this.reply?'Counter!':this.streak>1?this.streak+' hits!':'Clean!',this.powered?'smash':this.reply?'counter':'hit');
    this.freeze=this.powered?10:this.reply?6:3;
    // The opponent learns repetitions and covers the level just hit.
    if(!this.incoming) this.guard=a.body?'low':'high';
    if(this.repeat>1 && !this.training && !this.incoming) this.countdown=Math.min(this.countdown,10);
    if(this.training) this.teach(this.lesson+1);
    else if(this.enemyHP===0) this.finish(true);
  }
  private react(side:0|1,a:Arm,damage:number):void {
    const f=this.s.f[side];
    f.hitBody=a.body; f.hitForce=damage+6; f.hitDir=a.p===1?0:1;
    pose(f,damage>=18?'stun':'hit',damage>=18?22:12);
    this.center+=(side===1?-1:1)*Math.min(140,damage*7);
  }
  private theirHit(a:Arm):void {
    const safe=this.defend===this.incoming;
    this.pattern=this.pattern.slice(1);
    this.defend=null;
    this.defenceTime=0;
    this.lastShot=null;
    if(safe) {
      a.res=a.body?2:3;
      this.stars=Math.min(3,this.stars+1);
      this.points+=100;
      this.me.stam=Math.min(1000,this.me.stam+130);
      if(!this.pattern) this.counter=this.training?120:40;
      this.say(a.body?'Blocked!':'Slipped!',a.body?'block':'miss');
      this.freeze=3;
    } else {
      a.res=1;
      this.streak=0;
      const damage=this.foe.power+(this.run.hard?4:0)-(this.run.perks.includes('shell')?3:0);
      if(!this.training) this.hp=Math.max(0,this.hp-damage);
      this.me.arms=[null,null];
      this.rival.landed++;
      this.react(0,a,damage);
      this.cooldown=12;
      this.say(a.body?'Body blow!':'Caught!', 'caught');
      this.freeze=5;
      if(!this.hp) { this.finish(false); return; }
    }
    if(this.training && safe && this.lesson<4) { this.teach(this.lesson+1); return; }
    if(this.pattern) this.countdown=this.windup;
    else {
      this.guard='open';
      this.countdown=this.training ? (safe?125:45) : this.foe.rest-(this.run.hard?8:0)-(this.furious?17:0);
    }
  }
  private plan():void {
    if(!this.pattern) {
      const [v,state]=next(this.rng); this.rng=state;
      const list=this.foe.patterns;
      this.pattern=this.training ? this.lesson===3?'B':'H' : list[this.exchange++ ? v%list.length : 0];
      if(this.furious && this.pattern.length<3) this.pattern+=v%2?'B':'H';
      this.countdown=this.windup;
      this.counter=0;
    }
    if(this.countdown===this.windup) {
      this.impact('gas');
      if(this.incoming==='block') pose(this.rival,'bend',this.windup+3);
      else pose(this.rival,'set',this.windup);
    }
    const p=this.incoming==='block'?3:2;
    if(this.countdown===PUNCH[p].hit) swing(this.rival,p,p===3);
  }
  private finish(win:boolean):void {
    this.over=true;
    this.won=win;
    if(!this.hp||!this.enemyHP) {
      const loser=this.s.f[win?1:0];
      loser.arms=[null,null]; pose(loser,'down',999);
    }
  }
  private advancePoses():void {
    for(const f of this.s.f) {
      if(++f.t>=f.dur && f.act!=='down') {
        pose(f,'guard',60);
      }
      for(const i of [0,1] as const) {
        const a=f.arms[i];
        if(!a) continue;
        if(++a.t===a.hit && !this.over) {
          if(f===this.me) this.myHit(a);
          else this.theirHit(a);
        }
        if(a.t>=a.dur) f.arms[i]=null;
      }
    }
    const attacking=[this.me,this.rival].some(f=>f.arms.some(a=>a && a.t<=a.hit+3));
    const goal=this.over ? 1650 : attacking?1130:this.incoming?1560:1650+Math.sin(this.s.tick/19)*100;
    this.gap+=(goal-this.gap)*.22;
    this.center*=.974;
    this.me.x=Math.round(this.center+this.gap/2);
    this.rival.x=Math.round(this.center-this.gap/2);
  }
  tick():void {
    if(this.freeze>0) { this.freeze--; return; }
    if(this.over) { this.advancePoses(); return; }
    this.s.tick++;
    if(this.showFor>0) this.showFor--;
    if(this.counter>0) this.counter--;
    if(this.defenceTime>0 && --this.defenceTime===0) this.defend=null;
    if(this.cooldown>0) this.cooldown--;
    if(this.breathing>0) this.breathing--;
    else this.me.stam=Math.min(1000,this.me.stam+(this.run.perks.includes('engine')?13:9));
    // Cancel punch recovery into a defensive read once the glove has landed.
    if(this.incoming && this.buffered?.move===this.incoming && this.me.act==='punch' && !this.me.arms.some(a=>a&&a.t<a.hit)) this.cooldown=0;
    if(this.buffered && this.cooldown===0) {
      if(this.buffered.until>=this.s.tick) this.use(this.buffered.move);
      this.buffered=null;
    }
    // Contact resolves on the final countdown tick, before planning the next punch.
    this.advancePoses();
    if(this.over) return;
    if(!this.training && this.left===0) { this.finish(this.hp*this.foe.life>this.enemyHP*this.maxHP); return; }
    if(this.guard==='open' && this.counter===0 && !this.training && !this.incoming && this.countdown<45) this.guard=this.exchange%2?'low':'high';
    if(this.pattern || this.countdown<=1) this.plan();
    this.countdown--;
  }
}
