// The same camera and poses drive real time fights, practice and saved replays.
import type { Look } from '../sim/build.ts';
import type { Frame } from './animator.ts';
import type { Build } from './rig.ts';
import { figure, type Drawing } from './boxer.ts';
import { burst, cloth, ink, yellow, cyan, paper, shape, paint, shade, type Ctx, type Point } from './ink.ts';
import { Venue } from '../app/venue.ts';
import { faceInk } from './heads.ts';

export interface Shot {
  time:number; level?:number; tape?:boolean; gym?:boolean; result?:boolean; burst?:number; burstOn?:0|1;
  calm?:boolean; shake?:number; solo?:boolean; back?:boolean; stool?:boolean; shift?:number;
  paint?:(g:Ctx,w:number,h:number)=>void;
}
export function shadow(g:Ctx,x:number,y:number,rx:number):void {
  g.save();g.translate(x,y);g.scale(rx,rx);
  shape(g,'#020926bb',[-1,.04],[-.47,-.09],[.8,-.12],[1.5,-.23],[1.27,-.08],[1.9,-.09],[.88,.04],[.42,.055],[.52,.09]);
  g.restore();
}
export class Stage {
  private g:Ctx;
  private venue=new Venue();
  excite=0;
  hideMe=false;hideOpp=false;
  private looks!: [Look,Look];
  private builds!: [Build,Build];
  constructor(canvas:HTMLCanvasElement){this.g=canvas.getContext('2d',{alpha:false})!;}
  setFighters(looks:[Look,Look],builds:[Build,Build]):void {this.looks=looks;this.builds=builds;}
  resize(w:number,h:number,scale:number):void {
    const c=this.g.canvas;
    // Cap raster work on high-DPI phones and 4K screens.
    const ratio=Math.min(devicePixelRatio,2,2200/(w*scale),1400/(h*scale));
    c.width=Math.round(w*scale*ratio);c.height=Math.round(h*scale*ratio);
    c.style.width='100%'; c.style.height='100%';
  }
  render(fr:Frame|null,shot:Shot):void {
    const g=this.g,{width:w,height:h}=g.canvas;
    g.save();g.lineJoin='round';g.lineCap='round';
    if(shot.paint) shot.paint(g,w,h);
    else if(fr&&this.looks) this.paint(g,w,h,fr,shot);
    g.restore();
  }
  private paint(g:Ctx,w:number,h:number,fr:Frame,s:Shot):void {
    const {cam,f}=fr;
    const arc=s.level!==undefined&&!s.tape;
    const level=s.level??0;
    // Give a horizontal knockout room for the full reach of the fallen fighter.
    const down=f.some(b=>b.pose.py<-.53);
    const frameWidth=cam.g*98+(down?236:144);
    const scale=Math.min(h/(arc?246:230),w/(s.solo?193:Math.max(277,frameWidth)));
    const ground=Math.min(h*.914,h*.57+scale*86);
    const pan=Math.min(w*.084,Math.max(-w*.084,cam.v*scale*49));
    const shock=s.calm?-1:s.burst??-1;
    const shake=(s.shake??0)*h*.0045;
    if(shake>.1){
      g.translate(w/2+Math.sin(s.time*71)*shake,h/2+Math.cos(s.time*57)*shake);
      g.scale(1+shake*3/w,1+shake*3/h);g.translate(-w/2,-h/2);
    }
    this.venue.draw(g,w,h,level,pan);
    if(s.stool) {
      g.fillStyle='#00162c99';g.fillRect(0,0,w,h);
      const size=Math.min(w/56,h/49);
      g.translate(w*.48,h*.48+Math.sin(s.time*3)*size*.4);g.scale(size,size);
      const l=this.looks[0];
      // Frame his neck and shoulders, retaining the vest and its edging.
      paint(g,'M-39 37L-29 16L-14 9L-10 1L5 3L8 10L24 16L36 37Z',cloth[l.skin],1.8);
      paint(g,'M-14 9L-10 3L8 7L7 14L2 20L-5 15L-4 18Z M-25 16L-14 12L-10 19L-15 16L-13 22Z',shade[l.skin]);
      paint(g,'M-18 15L-7 18L0 24L-9 20ZM17 15L10 20L6 20L3 24L9 21Z',ink);
      if(l.vest) {
        const straps='M-25 14L-18 11Q4 36 14 12L22 15L28 36H-27Z';
        paint(g,straps,cloth[l.vest],1.8);
        paint(g,'M-18 12Q4 36 14 13','',1.5,cloth[l.vestTrim||l.trim]);
      }
      faceInk(g,l,f[0]);return;
    }
    if(this.excite>.35 && !s.calm && (level===1||level===2||level===5)){
      for(let k=0;k<4;k++){
        const n=(Math.floor(s.time*6)+17*k)*117;
        const x=(.5+.48*Math.cos(n))*w,y=h*(.49+.18*Math.sin(n*3));
        burst(g,x,y,h*.013,4,true);
      }
    }
    if(shock>=0 && shock<.23){
      g.fillStyle=shock<.055?paper:yellow;g.fillRect(0,0,w,h);
      g.save();g.translate(w*(s.burstOn===1?.4:.6),h*.55);
      for(let j=0;j<35;j++){
        g.rotate(2*Math.PI/35);
        shape(g,j%2?ink:cyan,[h*(.16+.08*Math.sin(j*15)),0],[w+h,-h*.21],[w+h,h*.1]);
      }
      g.restore();
    } else if(shock>=.23 && shock<1.2){
      g.fillStyle='rgba(0,5,25,'+(.6*(1.2-shock))+')';g.fillRect(0,0,w,h);
    }
    if(s.solo){
      const side=s.back?0:1;
      const d=figure(f[side],this.looks[0],this.builds[0],side,!!s.back);
      const x=w*.5+(side?-12:12)*scale;
      shadow(g,x,ground,scale*49);
      g.translate(x,ground);g.scale(scale,scale);d.draw(g);return;
    }
    const middle=w*.5+(s.result?0:Math.max(-.1*w,Math.min(.1*w,scale*75*(cam.x-cam.v))))+(s.shift?w*.18:0);
    const dx=cam.g*48*Math.cos(cam.d),dy=Math.max(-9,Math.min(9,(4+22*Math.sin(cam.d))*cam.g));
    const at:Point[]=[[middle+dx*scale,ground+dy*scale],[middle-dx*scale,ground-dy*scale]];
    const art:Drawing[]=[figure(f[0],this.looks[0],this.builds[0],0),figure(f[1],this.looks[1],this.builds[1],1)];
    if(down||s.result){
      const limits=art.flatMap((d,i)=>[d.head,...d.feet,...d.gloves].map(p=>at[i][0]+p[0]*scale));
      const left=Math.min(...limits)-scale*21, right=Math.max(...limits)+scale*21;
      const offset=left<0?-left:right>w?w-right:0;
      for(const p of at)p[0]+=offset;
    }
    const show=[!this.hideMe,!this.hideOpp];
    const lunging=f.map(b=>Math.max(b.pose.aL,b.pose.aR)>.38);
    const order=lunging[1]&&!lunging[0]||dy<0?[0,1]:[1,0];
    for(const i of order) if(show[i]){
      const [x,y]=at[i];
      const feet=art[i].feet;
      shadow(g,x+(feet[0][0]+feet[1][0])*.5*scale,y,scale*53);
    }
    for(const i of order) if(show[i]){
      g.save();g.translate(...at[i]);g.scale(scale,scale);
      if(lunging[i]&&!s.calm){
        const [x,y]=art[i].gloves[f[i].pose.aL>f[i].pose.aR?0:1];
        const dir=i?-1:1;
        for(let j=-1;j<=1;j+=2) shape(g,yellow,[x,y+j*12],[x+dir*13,y+j*9],[x+dir*59,y+j*18]);
      }
      art[i].draw(g);g.restore();
    }
    for(const m of fr.marks){
      if(!show[m.f])continue;
      const target=m.body?art[m.f].belly:art[m.f].head;
      const x=at[m.f][0]+scale*(target[0]+(m.f?1:-1)*(m.k?12:30));
      const y=at[m.f][1]+scale*target[1];
      g.save();g.translate(x,y);g.scale(scale,scale);
      burst(g,0,0,s.calm?9:[10,15,25][m.k],m.age,!m.k);
      g.restore();
    }
    if(s.tape){
      g.fillStyle='#03252140';g.fillRect(0,0,w,h);
      g.fillStyle='#00000040';for(let j=0;j<h;j+=4)g.fillRect(0,j,w,1);
    }
  }
}
