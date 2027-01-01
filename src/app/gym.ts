// The gym with everybody in it: each man doing the work you set him, looking the way he feels.
import { create, step } from '../sim/engine.ts';
import { PARTNER, type Look } from '../sim/build.ts';
import { PUNCH } from '../sim/config.ts';
import type { Fight, FightSetup } from '../sim/types.ts';
import { idiv } from '../sim/math.ts';
import { sparSetup } from '../career/night.ts';
import type { Boxer, Career, WorkId } from '../career/types.ts';
import { Animator, type Frame } from '../view/animator.ts';
import { buildFor } from '../view/builds.ts';
import type { Build } from '../view/rig.ts';
import type { Shot } from '../view/stage.ts';
import { picture } from './venue.ts';
import { shadow } from '../view/stage.ts';
import { figure, type Drawing } from '../view/boxer.ts';
import { type Ctx, yellow, red, ink, paper, paint, burst, line, oval, shape } from '../view/ink.ts';
import club from '../../assets/boiler.webp';
import look from '../../data/look.json' with { type: 'json' };

const TICK = 1000 / 60; const HOLD = look.stage.hold;
type Beat = [at: number, p: number];
const ROUND: Record<'bags' | 'slips', { len: number; beats: Beat[] }> = {
  bags: { len: 560, beats: [[30, 1], [48, 2], [150, 3], [174, 2], [260, 1], [276, 2], [298, 3], [410, 6], [434, 3], [520, 2]] },
  slips: { len: 520, beats: [[40, 1], [90, -1], [126, 2], [190, 1], [206, -2], [240, 3], [330, -1], [366, -2], [410, 1], [426, 2]] },
};

/** Someone working on his own, facing right so you can see his chest. */
class Worker {
  readonly look: Look; readonly build: Build; readonly work: WorkId; private s: Fight; private a: Animator; private n: number; private d: Drawing | null = null; private turns = 0; sway = 0; private push = 0; private hit = 20; private hand = 0;
  constructor(m: Boxer, work: WorkId, at: number) {
    this.look = m.look; this.build = buildFor(m.look, m.weight); this.work = work; this.n = at * 173; this.turns = at * 0.37;
    this.s = create(sparSetup(m, 1)); const f = this.s.f[1]; f.stam = Math.max(120, m.fresh * 10); f.tank = f.stam; f.swellL = m.swellL; f.swellR = m.swellR; f.cut = m.cut; this.s.f[0].x = f.x + (work === 'bags' ? 1010 : 1500);
    this.a = new Animator([this.build, this.build]); if (work === 'rest') this.a.special = ['sit', 'sit']; if (work === 'road') this.a.special = ['skip', 'skip']; this.a.snap(this.s);
  }
  tick(): void {
    const f = this.s.f[1]; const r = this.work === 'bags' ? ROUND.bags : this.work === 'slips' ? ROUND.slips : null; this.n++; this.hit++; this.turns += 1 / 34;
    if (r) for (const [at, p] of r.beats) if (at === this.n % r.len) { if (p < 0) { f.act = 'slip'; f.t = 0; f.dur = 30; f.dir = p === -1 ? 1 : -1; } else { const q = PUNCH[p]; f.arms[q.arm as 0 | 1] = { p, t: 0, hit: q.hit, dur: q.dur, wind: 0, body: false, ans: 0, pay: false, sharp: 0, res: this.work === 'bags' ? 0 : 3 }; } }
    if (f.act === 'slip' && ++f.t >= f.dur) f.act = 'guard';
    for (let i = 0; i < 2; i++) { const a = f.arms[i as 0 | 1]; if (!a) continue; if (++a.t === a.hit && this.work === 'bags') { this.push += a.p > 1 ? 1.5 : 0.7; this.hit=0; this.hand=i; } if (a.t >= a.dur) f.arms[i as 0 | 1] = null; }
    this.push -= this.sway * 0.012; this.push *= 0.972; this.sway += this.push;
    this.a.tick(this.s); if (this.n % HOLD === 0 || this.hit===0) this.d = null;
  }
  paint(g:Ctx,fresh:boolean):void{
    if(!this.d){
      const body=this.a.frame(this.s).f[1];
      // Aim at the moving surface of the bag. A live opponent's head
      // position would pull the jab back before it met the leather.
      if(this.work==='bags') {
        const {x,z,face}=body.at;
        const reach=.88+this.sway*.008;
        body.aim=body.aim.map(aim=>aim ? [x+reach*Math.cos(face),1.42,z+reach*Math.sin(face)] : null) as typeof body.aim;
      }
      this.d=figure(body,this.look,this.build,1);
    }
    const d=this.d;
    shadow(g,0,0,52);
    if(this.work==='bags') {
      shadow(g,116+this.sway,0,29);
      g.save();
      g.translate(115,-218);
      line(g,[0,-410],[0,0],4);
      g.rotate(-this.sway/100);
      for(const dir of [-1,1]){
        line(g,[0,0],[dir*21,42],4);
        line(g,[0,0],[dir*21,42],1.5,paper);
        for(let y=0;y<41;y+=6)line(g,[dir*y/2-1,y],[dir*y/2+1,y+1],1.6);
      }
      paint(g,'M-24 47Q-24 36 1 37Q23 37 24 47L24 151Q21 163 -22 155Q-25 150 -24 47Z',fresh?'#065bfa':red,3);
      paint(g,'M-22 46Q-19 40 15 41L-10 44L-5 51L-17 45L-10 58Z M-23 150L-20 136L-16 150L-9 144L0 154L16 148L20 139L23 150Q21 163 -22 155Z',ink);
      paint(g,'M20 53L21 138L12 142L17 128L8 116L14 118Z','#04031066');
      paint(g,'M-20 62L-17 51L-16 63L-20 80Z',paper);
      if(!fresh)paint(g,'M-12 114L-2 118L3 127L6 122L15 126L3 120L2 123Z',ink);
      g.restore();
    }
    if(this.work==='rest'){
      line(g,[-16,-52],[-22,0],6);
      line(g,[16,-52],[22,0],6);
      oval(g,0,-48,28,9,ink);oval(g,0,-50,26,6,'#ff8424');
    }
    const rope=()=>{
      const t=this.turns*4.3;
      const [a,b]=d.gloves;
      g.beginPath();g.moveTo(...a);
      g.bezierCurveTo(210*Math.cos(t),-97+142*Math.sin(t),186*Math.cos(t),-97+142*Math.sin(t),...b);
      g.strokeStyle=ink;g.lineWidth=2;g.stroke();
    };
    const front=Math.sin(this.turns*4.3)>0;
    if(this.work==='road'&&!front)rope();
    d.draw(g);
    if(this.work==='road'&&front)rope();
    if(this.hit<12)burst(g,92+this.sway,d.gloves[this.hand][1],23,this.hit);
  }
}

/** Two men in the ring, boxing for real: this is the engine, not a loop. */
class Pair {
  private setup: FightSetup; private s: Fight; private a: Animator; private looks: [Look, Look]; private builds: [Build, Build]; private n = 0; private d: [Drawing, Drawing] | null = null; private f: Frame | null = null;
  constructor(m: Boxer, other: Boxer | null) {
    this.setup = sparSetup(m, m.spar); this.looks = [other ? other.look : PARTNER.look, m.look]; this.builds = [buildFor(this.looks[0], other ? other.weight : m.weight), buildFor(m.look, m.weight)];
    if (other) { const o = sparSetup(other, 1).opp; this.setup.me = { ...o, style: this.setup.me.style }; }
    this.s = create(this.setup); this.s.f[1].stam = this.s.f[1].tank = Math.max(160, m.fresh * 10); if (other) this.s.f[0].stam = this.s.f[0].tank = Math.max(160, other.fresh * 10); this.a = new Animator(this.builds); this.a.snap(this.s);
  }
  tick(): void { step(this.s, this.setup); const cap = this.s.f; for (const f of cap) f.stam = Math.min(f.stam, f.tank); this.a.tick(this.s); if (++this.n % HOLD === 0 || this.a.key) this.d = null; }
  paint(g:Ctx):void {
    if (!this.d || !this.f) {
      this.f=this.a.frame(this.s);
      this.d=[figure(this.f.f[0],this.looks[0],this.builds[0],0),figure(this.f.f[1],this.looks[1],this.builds[1],1)];
    }
    const dx=Math.min(this.f.cam.g,1.38)*49;
    for(const i of [1,0]){
      g.save();g.translate(i?-dx:dx,i?-4:3);
      shadow(g,0,0,48);this.d[i].draw(g);g.restore();
    }
  }
}

const room=picture(club);
const width=1881, height=836;

export class GymScene {
  private men: { w: Worker; at: number }[] = []; private pair: Pair | null = null; private acc = 0; private t = 0; private c: Career; private night: boolean; private sig = '';
  constructor(c: Career, night: boolean) { this.c = c; this.night = night; this.sync(); }
  /** Call when someone's work changes: he puts down what he's doing and starts the new thing. */
  sync(): void {
    const sig = this.night ? 'night' : JSON.stringify(this.c.men.map((m) => [m.id, m.out > 0 ? '' : m.work, idiv(m.fresh, 10), m.swellL, m.swellR, m.cut])); if (sig === this.sig) return; this.sig = sig; this.men = []; this.pair = null; if (this.night) return;
    const spar: Boxer[] = []; this.c.men.forEach((m, i) => { if (m.out > 0) return; if (m.work === 'spar') spar.push(m); else this.men.push({ w: new Worker(m, m.work, i + 1), at: i }); });
    if (spar.length) this.pair = new Pair(spar[0], spar[1] ?? null);
    if (spar.length>2) this.men.push({w:new Worker(spar[2],'slips',3),at:2});
  }
  update(dt: number): void { this.t += dt / 1000; this.acc += Math.min(dt, 100); while (this.acc >= TICK) { this.acc -= TICK; for (const m of this.men) m.w.tick(); this.pair?.tick(); } }
  private paint=(g:Ctx,w:number,h:number):void=>{
    const c=this.c;
    g.fillStyle='#007f9f';g.fillRect(0,0,w,h);
    const wide=Math.max(w,h*1.82);
    const offset=this.night?0:this.pair&&!this.men.length?1:.54;
    g.save();g.translate((w-wide)*offset,0);g.scale(wide/width,h/height);
    if(room.naturalWidth)g.drawImage(room,0,0,width,height);
    // Letter the club sign in the player's own name. It follows the perspective
    // of the wall, including for saves made before the new art.
    if(c.gym.toUpperCase()!=='BOILER ROOM'||c.gear.includes('sign')){
      g.save();
      const sign=c.gear.includes('sign')?yellow:'#f0dab0';
      paint(g,'M1425 102L1768 21L1768 241L1425 287Z',sign,6);
      g.translate(1596,156);g.transform(1,-.19,0,1,0,0);
      g.fillStyle='#a31e1b';g.textAlign='center';g.textBaseline='middle';
      const parts=c.gym.toUpperCase().split(' ');
      g.font='65px Anton';
      if(parts.length>1){
        g.fillText(parts[0],-6,-43,293);
        g.fillText(parts.slice(1).join(' '),-6,20,293);
      } else g.fillText(parts[0],-6,-10,298);
      g.font='27px Anton';g.fillStyle=ink;g.fillText('★   NEW YORK CITY   ★',-6,70);
      g.restore();
    }
    if(c.gear.includes('speed')){
      line(g,[735,60],[735,206],10);line(g,[685,206],[785,206],20);
      paint(g,'M735 208Q681 288 736 290Q789 284 735 208',red,7);
    }
    if(c.gear.includes('tapes'))for(let j=0;j<4;j++){
      g.fillStyle=ink;g.fillRect(524+j%2*5,471-j*21,108,20);
      g.fillStyle=j%2?yellow:paper;g.fillRect(539,475-j*21,64,8);
    }
    if(c.gear.includes('canvas')) {
      shape(g,'#e71942',[1474,542],[1881,531],[1881,577],[1462,559]);
    }
    if(c.gear.includes('showers')){
      g.fillStyle=ink;g.fillRect(364,158,98,67);
      g.font='25px Anton';g.fillStyle=paper;g.fillText('SHOWERS',370,190);
      paint(g,'M405 196L380 205L405 218V211H440V201H405Z',yellow);
    }
    if(this.night){g.fillStyle='#040a37a6';g.fillRect(0,0,width,height);g.restore();return;}
    if(this.pair){
      g.save();g.translate(1688,548);g.scale(1.17*width/wide*h/height,1.17);this.pair.paint(g);g.restore();
      for(let y=0;y<3;y++){
        line(g,[1632,443+y*40],[1881,450+y*40],12);
        line(g,[1632,443+y*40],[1881,450+y*40],6,y?paper:red);
      }
    }
    const n=this.men.length;
    for(const [i,m] of this.men.entries()){
      const z=n===1?2.56:n===2?1.77:1.35;
      const x=n===1?(m.w.work==='bags'?974:1030):n===2?836+i*333:790+i*227;
      g.save();g.translate(x,785-i%2*48);g.scale(z*width/wide*h/height,z);
      m.w.paint(g,c.gear.includes('bags'));g.restore();
    }
    g.restore();
  };
  frame(): null { return null; }
  shot(): Shot { return { time: this.t, paint: this.paint }; }
}
