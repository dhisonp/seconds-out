import type { App, Scene } from '../app/app.ts';
import { Animator, type Frame } from '../view/animator.ts';
import { Venue } from '../app/venue.ts';
import type { Shot } from '../view/stage.ts';
import type { Duel, Impact } from './duel.ts';
export class ArcadeScene implements Scene {
  private app:App;
  private duel:Duel;
  private anim:Animator;
  private current:Frame;
  private time=0;
  private acc=0;
  private shake=0;
  private burst=-1;
  private on:0|1=1;
  private venue = new Venue();
  // Four seconds at 30 frames per second, captured before the HUD is drawn.
  // Frames are immutable snapshots. No live simulation or sound events are
  // advanced by the replay, and a resize still re-renders the whole stage.
  private film:{frame:Frame; time:number; burst:number; on:0|1}[]=[];
  private reelTick=0;
  private replayMs=0;
  replaying=false;
  get canReplay():boolean { return this.film.length>1; }
  replay():void { this.replayMs=0; this.replaying=this.canReplay; }
  private get sample() {
    return this.replaying?this.film[Math.min(this.film.length-1,Math.floor(this.replayMs*.015))]:undefined;
  }
  running=false;
  paused=false;
  ending=0;
  constructor(app:App,duel:Duel) {
    this.app=app;
    this.duel=duel;
    this.anim=new Animator(app.builds);
    this.anim.pair=true;
    this.anim.snap(duel.s);
    this.current=this.anim.frame(duel.s);
    duel.impact=kind=>this.effects(kind);
  }
  private effects(k:Impact):void {
    const {sound,stage}=this.app;
    const cues = { hit:'glove', counter:'clean',smash:'payoff',miss:'whiff',block:'block',caught:'body',guard:'block',gas:'tick',throw:'breath'} as const;
    sound.play(cues[k],k==='throw'?.45:1);
    if(k==='hit'||k==='caught'||k==='counter'||k==='smash') {
      this.shake=k==='smash'?4:k==='hit'?1:2.5;
      stage.excite=k==='hit'?.45:1;
      if(k==='smash') { this.burst=0; this.on=1; }
      sound.crowd(stage.excite,.06);
    }
  }
  update(dt:number):void {
    if(this.replaying) {
      this.replayMs+=dt;
      if(this.replayMs*.015>=this.film.length) this.replaying=false;
      return;
    }
    if(this.paused) return;
    const d=this.duel;
    this.time+=dt/1000;
    this.shake*=Math.exp(-dt/95);
    if(this.burst>=0) this.burst+=dt/1000;
    const stage=this.app.stage;
    if(stage.excite>0 && (stage.excite-=dt/1400)<=0) this.app.sound.crowd(.15,.4);
    this.acc+=dt;
    while(this.acc>=1000/60) {
      this.acc-=1000/60;
      if(this.running) {
        const done=d.over;
        const frozen=d.freeze>0;
        d.tick();
        if(frozen) continue;
        if(!done && d.over) {
          this.app.sound.play('bell');
          if(!d.hp||!d.enemyHP) {
            this.burst=0; this.shake=5; this.on=d.won?1:0;
            this.app.sound.play('fall');
          }
          this.app.sound.crowd(.95,.2);
          stage.excite=1.3;
        }
        if(d.over && ++this.ending===28) this.anim.special[d.won?0:1]='win';
      }
      // Let players read the opening in the gloves as well as the HUD.
      this.anim.arcadeGuard=!d.over && !d.incoming && d.rival.act==='guard' ? d.guard : null;
      this.anim.tick(d.s);
      this.current={...this.anim.frame(d.s),last:this.current.f};
      if(this.running && !d.training && this.ending<48 && (this.reelTick++%2===0||this.current.key)) {
        this.film.push({frame:this.current,time:this.time,burst:this.burst,on:this.on});
        if(this.film.length>120) this.film.shift();
      }
    }
  }
  frame():Frame { return this.sample?.frame??this.current; }
  shot():Shot {
    const {w,h}=this.app.stage;
    const arena=this.venue.stands(w,h,this.duel.run.at);
    const reel=this.sample;
    if(reel) return {time:reel.time,arena,calm:this.app.calm,burst:reel.burst,burstOn:reel.on};
    return {time:this.time,gym:this.duel.training,arena,calm:this.app.calm,shake:this.app.calm?0:this.shake,burst:this.burst,burstOn:this.on};
  }
}
