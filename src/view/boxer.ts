// The simulation already solves the wrists, elbows, knees and feet in 3D.
// Ink each segment in its own local coordinate system, so that a change in
// perspective foreshortens the muscle without shrinking its width.
import { solve, type Build } from './rig.ts';
import type { Body } from './animator.ts';
import type { Look } from '../sim/build.ts';
import type { V } from './vec.ts';
import { type Ctx, type Point, paint, ink, cloth, shade, paper, oval, line } from './ink.ts';
import { faceInk } from './heads.ts';

function segment(g:Ctx,a:Point,b:Point,span:number,width:number,draw:()=>void):void {
  g.save();g.translate(...a);
  const x=b[0]-a[0],y=b[1]-a[1];
  g.rotate(Math.atan2(-x,y));
  g.scale(width,Math.max(.36,Math.hypot(x,y)/span));
  draw();g.restore();
}
function boot(g:Ctx,ankle:Point,toe:Point,color:string):void {
  const white=color==='white';
  const laces=white?ink:paper;
  g.save();g.translate(...ankle);
  g.rotate(Math.atan2(toe[1]-ankle[1],Math.max(6,toe[0]-ankle[0]))-.42);
  paint(g,'M-8 -14L5 -15L6 -1L13 3Q21 3 22 8L21 10L-8 10L-8 3L-6 0Z',cloth[color],1.9);
  paint(g,'M-7 -12L-4 -6L-4 -1L3 6L-5 3L-7 8Z',shade[color]);
  paint(g,'M-8 -11L5 -12M-7 7Q13 10 21 7','',1.4,laces);
  paint(g,'M-7 9L21 9L22 11L-8 11Z',ink);
  for(let j=0;j<5;j++) line(g,[j*j*.44,-8+3*j],[5+j*j*.5,-9+3*j],1.25,laces);
  g.restore();
}

export function glove(g:Ctx,elbow:Point,at:Point,color:string,far=false):void {
  const a=Math.atan2(at[1]-elbow[1],at[0]-elbow[0]);
  g.save();g.translate(...at);g.rotate(a);g.scale(.87,.87);
  paint(g,'M-23 -8L-9 -8L-8 8L-22 8Z',paper,1.8);
  paint(g,'M-21 5L-10 1L-12 7L-22 7Z','#94abc5');
  paint(g,'M-20 -8L-18 -1L-18 -8M-16 8L-17 0L-15 8Z',ink);
  paint(g,'M-14 -9L-5 -12L-6 12L-15 9Z',shade[color],1.9);
  paint(g,'M-10 -10Q-6 -16 7 -15Q17 -14 17 -3L16 5Q14 12 8 12Q5 16 -2 15L-11 11L-13 3Z',cloth[color],2);
  paint(g,'M-12 5L-6 8L-3 5L-4 9Q9 12 16 1Q15 12 7 12L3 15L-4 14L-10 11Z',shade[color]);
  paint(g,'M-10 10L-11 2L-7 9L-8 3L-4 10L-3 8L0 13Q8 14 9 10L7 5L12 10L7 13L4 15L-4 15Z',ink);
  paint(g,far?'M-9 -6Q-6 -13 6 -12L-1 -10L1 -9Z':'M-7 -9Q7 -17 13 -8L10 -7L5 -11L7 -9Z',paper);
  g.restore();
}

export interface Drawing {
  head:Point; belly:Point; gloves:Point[]; feet:Point[];
  draw:(g:Ctx)=>void;
}
export function figure(b:Body,l:Look,build:Build,side:0|1,back=false):Drawing {
  // The three-quarter camera needs some daylight between chin and glove.
  // Shift the resting wrists, letting IK take over completely at contact.
  const pose={...b.pose};
  const guard=Math.max(0,Math.min(1,(.13-pose.ry)*20,(pose.ry+.11)*20,(pose.py+.25)*12));
  pose.ry-=.084*guard; pose.rx+=.036*guard;
  pose.ly-=.032*guard; pose.lx+=.04*guard;
  const j=solve(pose,b.at,b.feet,build,b.aim);
  const dir=side===1?1:-1;
  const dx=Math.cos(b.at.face), dz=Math.sin(b.at.face);
  const project=(v:V):Point=>{
    const x=(v[0]-b.at.x)*dx+(v[2]-b.at.z)*dz;
    const z=(v[2]-b.at.z)*dx-(v[0]-b.at.x)*dz;
    return [(x*.963-z*.27)*100,(-v[1]+dir*(z*.96+x*.27)*.085)*100];
  };
  const hip=project(j.pelvis), neck=project(j.neck), head=project(j.head);
  const shoulders=j.shoulder.map(project), elbows=j.elbow.map(project), gloves=j.glove.map(project);
  const hips=j.hip.map(project),knees=j.knee.map(project),ankles=j.ankle.map(project),toes=j.toe.map(project);
  // Widen the stance on the canvas. Lying, sitting and getting up keep their
  // authored contact points.
  const stance=Math.min(1,Math.max(0,(-hip[1]-44)/30));
  for(let k=0;k<2;k++) {
    const spread=(ankles[k][0]-hip[0])*.43*stance;
    ankles[k][0]+=spread;toes[k][0]+=spread;
    knees[k][0]+=spread*.48;
    if(stance>.8) {
      toes[k][0]=ankles[k][0]+14;
      toes[k][1]=Math.max(ankles[k][1]+4,toes[k][1]);
    }
  }
  const skin=cloth[l.skin], shadow=shade[l.skin], bulk=build.muscle;
  const world=(p:Point):Point=>[dir*p[0],p[1]];
  const belly:Point=[.58*neck[0]+.42*hip[0],.58*neck[1]+.42*hip[1]];
  const draw=(g:Ctx):void=>{
    g.save();g.scale(dir,1);g.lineJoin='round';g.lineCap='round';
    const p=(d:string,c=ink,w=0)=>paint(g,d,c,w);
    function leg(k:number):void{
      const far=k===0;
      segment(g,knees[k],ankles[k],40,bulk,()=>{
        p('M-7 -4Q1 -10 8 -4L7 4L6 19L5 36L-6 37L-7 24Q-13 13 -7 5Z',skin,2);
        p('M-7 -3L-2 6L-2 2L0 9L4 9L-3 13L-2 24L-6 24Q-11 12 -7 6Z',shadow);
        p('M-7 4L1 8L-3 7L-9 13ZM3 -1L7 -3L5 3Z');
        p('M-6 21L7 20L6 34L-7 34Z',paper,1.65);
        line(g,[-6,24],[6,23],1.4,cloth[l.trim]);
      });
      const end=ankles[k],toe=toes[k];
      boot(g,end,toe,l.boots||'black');
      if(far) oval(g,knees[k][0],knees[k][1],6,6,shadow);
      segment(g,hips[k],knees[k],40,bulk,()=>{
        p('M-14 0L13 0Q17 15 10 36L7 44L1 46L-7 41L-9 32L-15 16Z',skin,2);
        p('M-14 18L12 20L8 28L2 27L-3 37L0 43L-7 40Z',shadow);
        p('M-8 32L-2 39L-6 38L-3 42L-7 40ZM6 34L10 28L7 36Z');
        const color=l.cut==='split'&&far?l.trim:l.trunks;
        p('M-15 -5L13 -7Q19 4 19 16L20 28L4 30L-18 28L-16 20L-18 21Z',cloth[color],2.1);
        p('M-16 -2L6 11L-4 9L6 21L-12 14L-8 28L-17 27Z',shade[color]);
        p('M-8 2L8 12L-3 8L4 18L-11 9L-4 10ZM13 25L19 17L19 22Z');
        if(l.cut==='band') p('M-16 20L18 20L19 27L4 29L-17 27Z',cloth[l.trim]);
        if(l.cut==='stripe'||!l.cut) p(far?'M12 -3L17 8L19 27L14 28L10 12Z':'M-14 -4L-11 5L-9 27L-15 27L-16 14Z',cloth[l.trim]);
      });
    }
    function arm(k:number):void{
      const shoulder=shoulders[k], elbow=elbows[k];
      segment(g,shoulder,elbow,30,bulk,()=>{
        p('M-10 5Q-13 -10 -2 -12Q10 -14 13 -1L11 10Q13 16 9 23L6 32Q1 38 -7 33L-10 21L-9 16Z',skin,2.15);
        p('M-10 -1L-7 6L-3 5L-6 12L-5 19L4 24L8 20L4 32L-6 33L-9 22L-8 14Z',shadow);
        p('M-8 9L-4 6L4 6L-2 8L-7 16ZM11 4L12 11L6 16L9 10ZM-8 18L-4 22L2 23L-7 25Z');
        p('M-8 -6Q-3 -12 5 -8L0 -8L-5 -5Z',cloth['s'+Math.max(0,+l.skin.slice(1)-2)]);
      });
      segment(g,elbow,gloves[k],38,bulk,()=>{
        p('M-7 -2Q-1 -9 6 -5L9 4L9 12L6 26L-7 25L-10 9Z',skin,2);
        p('M-6 -3L-3 3L-2 1L-2 8L5 20L-6 24L-9 8Z',shadow);
        p('M-7 7L-2 16L-6 12ZM5 0L9 7L5 4Z');
      });
      glove(g,elbow,gloves[k],l.gloves,k===0);
    }
    leg(0);leg(1);
    arm(0);
    segment(g,neck,hip,52,build.w,()=>{
      p('M-8 -11L8 -12L12 -4L23 3L20 18L16 28L16 52L-16 52L-17 34L-24 14L-23 2L-12 -2Z',skin,2);
      p('M-19 1L-10 8L-9 2L2 9L-3 2L13 8L16 -1L9 -9L-6 -7Z',shadow);
      p('M-23 6L-12 16L-5 19L10 19L5 25L-6 23L2 36L-5 33L-1 44L-9 47L-16 40L-17 32Z',shadow);
      if(back) p('M-18 4L-5 6L4 17L4 33L0 20L-9 11ZM17 9L9 13L6 26L13 15Z');
      else p('M-13 -4L-3 0L2 6L-7 2ZM-13 12L-8 19L5 20L9 18L7 12L11 18L20 16L14 21L9 20L6 23L-7 21ZM-5 26L0 27L-3 29L6 36L-5 32ZM12 25L14 33L10 36ZM3 38L10 42L6 42Z');
      if(l.vest){
        p('M-19 -2L-12 -4Q1 10 9 10Q17 7 14 -4L20 -2L21 15L15 31L16 51H-16L-17 33L-22 21Z',cloth[l.vest],1.9);
        paint(g,'M-12 -4Q1 10 9 10Q17 7 14 -4','',2,cloth[l.vestTrim||l.trim]);
        p('M-18 14L3 24L-8 25L5 31L-2 32L13 46L-15 44Z',shade[l.vest]);
      }
      p('M-18 44L15 43L18 49L16 62L6 66L-4 64L-18 60Z',cloth[l.trunks]);
      p('M-19 42L17 41L18 51L-18 53Z',cloth[l.trim],1.85);
      p('M-16 43L-10 51L-15 51ZM-5 44L-2 49L-5 47ZM2 42L4 48L5 42ZM-3 56L5 58L11 53L6 61L6 66Z');
    });
    line(g,neck,head,18,ink);line(g,neck,head,14,shadow);
    g.save();g.translate(...head);
    g.rotate(Math.atan2(j.headUp[0]*dx+j.headUp[2]*dz,j.headUp[1])*.68+b.pose.hr*.006);
    g.scale(1.13,1.1);faceInk(g,l,b,back);g.restore();
    // Draw the rear arm in front on the far turn of a cross.
    arm(1);
    if(b.pose.aL>.35) glove(g,elbows[0],gloves[0],l.gloves,true);
    g.restore();
  };
  return {draw,head:world(head),belly:world(belly),gloves:gloves.map(world),feet:ankles.map(world)};
}
