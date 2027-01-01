import arenaUrl from '../../assets/arena.webp';
import clubUrl from '../../assets/club.webp';
import gymUrl from '../../assets/gym.webp';
import { Px } from '../view/px.ts';

const picture = (url:string):HTMLImageElement=>{
  const img=new Image();
  img.src=url;
  return img;
};
const arena=picture(arenaUrl), hall=picture(clubUrl), gym=picture(gymUrl);
const rooms=[gym,hall,hall,gym,gym,arena];

// Paint the scenery only once per venue and resolution. Never read back the
// moving ring or the fighters. They keep their own lighting and camera.
function sample(img:HTMLImageElement,w:number,h:number,filter:string):Px {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  const g=c.getContext('2d')!;
  g.filter=filter;
  g.imageSmoothingQuality='high';
  g.drawImage(img,0,0,w,h);
  const p=new Px(w,h);
  p.d.set(new Uint32Array(g.getImageData(0,0,w,h).data.buffer));
  return p;
}

export const gymReady=():boolean=>!!gym.naturalWidth;
export function wall(w:number,h:number):Px|undefined {
  if(!gymReady()||h<1) return;
  return sample(gym,w,h,'none');
}

export class Venue {
  private back?:Px;
  private at=-1;
  stands(w:number,h:number,level:number):Px|undefined {
    const img=rooms[level];
    if(!img.naturalWidth) return;
    const width=Math.max(w,Math.round(h*1.8));
    const height=Math.max(1,h-54);
    if(this.back?.w!==width||this.back.h!==height||this.at!==level) {
      const filter=['none','none','hue-rotate(-36deg) saturate(150%)','saturate(.45) hue-rotate(-24deg)','hue-rotate(185deg)','none'][level];
      this.back=sample(img,width,height,filter);
      this.at=level;
    }
    return this.back;
  }
}
