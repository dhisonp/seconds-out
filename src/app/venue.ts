import arenaUrl from '../../assets/arena.webp';
import clubUrl from '../../assets/club.webp';
import gymUrl from '../../assets/gym.webp';
import { type Ctx, ink, paper, red, line, shape } from '../view/ink.ts';

export function picture(url:string):HTMLImageElement {
  const img=new Image();
  img.src=url;
  return img;
}
const arena=picture(arenaUrl), hall=picture(clubUrl), gym=picture(gymUrl);
const rooms=[gym,hall,hall,gym,gym,arena];

// Keep the backdrop separate from the ring. A slow pan across the room
// follows the camera without moving the ropes out from under the boxers.
export class Venue {
  private back=document.createElement('canvas');
  private level=-1;
  draw(g:Ctx,w:number,h:number,level:number,pan:number):void {
    const img=rooms[level];
    const wallH=Math.ceil(h*.72);
    const wallW=Math.ceil(Math.max(w*1.04,wallH*1.6));
    const c=this.back;
    g.fillStyle='#007b94';g.fillRect(0,0,w,h);
    if(img.naturalWidth) {
      if(c.width!==wallW||c.height!==wallH||level!==this.level){
        c.width=wallW;c.height=wallH;this.level=level;
        const bg=c.getContext('2d')!;
        bg.filter=['none','none','hue-rotate(-78deg)','hue-rotate(-48deg) saturate(.78)','hue-rotate(60deg)','none'][level];
        bg.drawImage(img,0,0,wallW,wallH);
        bg.filter='none';
        if(img===gym){
          const sign=['GLEASON’S GYM','','','GRAMACY','GLEASON’S',''][level];
          bg.translate(wallW*.5,wallH*.328);bg.rotate(-.048);
          bg.scale(wallW/1000,wallH/440);
          bg.strokeStyle=ink;bg.lineWidth=4;bg.fillStyle='#faeacd';
          bg.fillRect(-127,-30,254,60);bg.strokeRect(-127,-30,254,60);
          bg.fillStyle='#b01921';bg.textAlign='center';bg.textBaseline='middle';bg.font='42px Anton';
          bg.transform(1,0,-.14,1,0,0);bg.fillText(sign,0,1,224);
        }
      }
      g.drawImage(c,(w-wallW)*.5-pan*.2,0);
    }
    const mat=['#3665ef','#6150d8','#2574ce','#0797ab','#b54aab','#2446cf'][level];
    const edge=wallH-2;
    g.fillStyle=mat;g.fillRect(0,edge,w,h-edge);
    line(g,[0,edge],[w,edge],h*.01);
    line(g,[0,edge+5],[w,edge+5],h*.005,'#a7dffe');
    g.save();g.translate(w/2-pan,0);
    for(let side of [-1,1]){
      g.save();g.scale(side,1);
      shape(g,'#08083c52',[w*.29,edge],[w*.52,edge],[w*.9,h],[w*.57,h],[w*.33,h*.8],[w*.5,h*.87]);
      shape(g,'#e2ffff44',[0,h*.97],[w*.43,h*.88],[w*.25,h*.94],[w*.36,h*.935]);
      g.restore();
    }
    const x=Math.max(.47*w,h*1.04);
    const wire=(y:number,col:string)=>{
      for(const [a,b] of [[-x,x],[-x,-w*2],[x,w*2]]){
        const end=Math.abs(b)===x?y:y+h*1.3;
        line(g,[a,y],[b,end],h*.029);
        line(g,[a,y],[b,end],h*.015,col);
        line(g,[a,y-h*.004],[b,end-h*.004],h*.004,'#ffffffac');
      }
    };
    [red,paper,paper,'#2365ed'].forEach((col,j)=>wire(edge-h*(.32-.091*j),col));
    for(const dir of [-1,1]){
      g.save();g.scale(dir,1);g.translate(x,edge);g.scale(h/100,h/100);
      line(g,[0,0],[0,-40],5.3);line(g,[0,-1],[0,-39],3.6,paper);
      g.fillStyle=dir===-1?red:'#1460ff';g.strokeStyle=ink;g.lineWidth=.8;
      g.fillRect(-4,-36,7,34);g.strokeRect(-4,-36,7,34);
      line(g,[-3,-34],[-3,-4],.68,'#ffffffa0');
      line(g,[-x/h*50,-32],[-x/h*50,-4.7],.84,ink);
      line(g,[-x/h*50,-32],[-x/h*50,-4.7],.49,'#dfe5ed');
      g.restore();
    }
    g.restore();
  }
}
