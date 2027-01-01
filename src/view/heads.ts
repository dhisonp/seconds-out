import type { Look } from '../sim/build.ts';
import type { Body } from './animator.ts';
import { type Ctx, ink, cloth, shade, paint, oval, paper, shape } from './ink.ts';

// Three-quarter face. Hairlines, expressions and injuries travel with the head,
// including in the portrait editor and between rounds.
const styles:Record<string,string> = {
  buzz:'M-11 2Q-17 -16 3 -14L10 -10L-5 -8L-8 2Z',
  flat:'M-12 1L-14 -17L11 -19L11 -10L-6 -8L-8 2Z',
  short:'M-12 2Q-16 -1 -13 -7L-16 -5Q-16 -13 -9 -14L-11 -17L-6 -16Q-2 -21 0 -17Q5 -21 9 -16L14 -16L12 -13Q17 -12 12 -7L9 -9L8 -6L5 -10L-4 -9L-7 -3L-8 3Z',
  curly:'M-12 3L-16 -1L-14 -5Q-20 -8 -14 -12Q-15 -18 -9 -16Q-7 -22 -2 -18Q3 -23 6 -18Q14 -20 13 -15Q20 -14 14 -9L11 -8L6 -11L5 -8L-1 -10L-6 -8L-8 3Z',
  afro:'M-11 5Q-22 4 -19 -4Q-26 -12 -17 -15Q-16 -24 -7 -22Q1 -29 6 -22Q18 -25 18 -16Q23 -11 13 -6L5 -10L-5 -9L-9 4Z',
  mohawk:'M-14 -4L-20 -14L-13 -12L-16 -21L-7 -17L-8 -26L-1 -21L3 -27L6 -21L15 -24L12 -17L18 -16L9 -9L2 -12L-8 -9Z',
  braids:'M-12 0Q-17 -14 0 -15Q11 -15 13 -8L6 -10L4 -8L1 -10L-7 -6L-9 1Z',
  long:'M-10 2L-15 16L-23 12L-18 5L-22 7Q-17 2 -17 -7Q-13 -20 4 -16Q13 -15 13 -7L8 -8L9 0L3 -10L-6 -6L-8 3Z',
  slick:'M-14 4Q-13 -5 -20 -11L-15 -11L-21 -16Q-14 -13 -3 -16Q14 -22 13 -8L7 -10L-6 -7L-8 3Z',
};
const beard:Record<string,string>={
  full:'M-9 0L-6 1L-6 5L-3 4L-2 8L3 6L7 7L12 6L14 9L12 10L15 13L11 14L12 17L5 18L3 20L-5 16L-9 9Z',
  moustache:'M0 10Q3 5 9 6L14 9L7 8Z',
  goatee:'M0 9L6 6L13 8L7 8ZM3 12L7 13L12 12L11 17L6 18Z',
  chinstrap:'M-10 0L-7 0L-6 7L5 13L11 12L11 15L5 16L-8 9Z'
};
export function faceInk(g:Ctx,l:Look,b?:Body,back=false):void{
  const skin=cloth[l.skin],dark=shade[l.skin],hair=l.hairColor==='black'?ink:cloth[l.hairColor];
  const p=(d:string,c=ink,w=0)=>paint(g,d,c,w);
  p('M-12 0Q-15 -14 0 -14Q11 -15 12 -6L11 -2L13 0L11 4L12 8L11 10L12 13L9 15L3 15L-8 9Z',skin,1.7);
  p('M-12 -4L-3 -9L-5 1L0 4L-2 7L4 13L8 14L2 14L-9 8Z',dark);
  if(!back){
    if(l.beard==='stubble'){
      for(let i=0;i<18;i++) oval(g,-5+i%9*1.85,7+Math.floor(i/9)*2+(i%9)*.61,.24,.5,ink);
    }
    if(beard[l.beard]) p(beard[l.beard],hair,1);
    if(l.beard==='full') p('M-4 11L-1 13L0 11L5 16L10 14L7 17L1 17Z',l.hairColor==='grey'?paper:'#343448');
    p('M-3 -1L1 -4L10 -1L6 3L2 3Z',dark);
    if(l.mark==='freckles') for(let i=0;i<5;i++) oval(g,i*1.6,4-.7*(i%2),.4,.4,ink);
    const swelling=Math.max(b?.swellL??0,b?.swellR??0);
    if(swelling>.12)oval(g,6,2,4,1+4*swelling,'#711e3d');
    p('M0 -1L9 0Q8 5 3 2Z',swelling>.6?dark:paper,.8);
    oval(g,6.8,1.25,1.2,1.5,ink);
    p(l.brows==='arched'?'M-3 -3L1 -6L9 -1L13 -4L10 1L4 0L0 -4Z':'M-3 -4L1 -5L9 -1L13 -3L10 1L6 1Z',ink,l.brows==='thick'?1:0);
    p('M-2 0L1 3L-1 6L-1 3ZM1 5L4 4L2 4Z');
    if(l.mark==='scar'||(b?.cut??0)>.15)p('M2 -9L4 -6L3 -6L7 3L2 -4L3 -4Z','#ad0028',.3);
    const nose=l.nose==='broad'?'M9 1L14 5L13 6L6 5L4 6':l.nose==='small'?'M10 1L12 4L7 4':l.nose==='broken'?'M9 1L12 2L11 3L14 5L7 5':'M10 1L14 5L13 6L7 5L6 6';
    p(nose,skin,1.05);
    if((b?.mouth??0)>.38||l.beard==='full') {
      p('M1 11L4 8L11 8L12 11L6 10L4 12Z',b?.mouth&&b.mouth>.6?'#9f0a24':paper,1);
    } else p('M2 10L4 8L11 8L12 10L6 9ZM6 11L10 11L11 12Z');
  }
  if(styles[l.hair])p(styles[l.hair],hair,1.3);
  if(l.hair==='braids') for(let j=0;j<4;j++){
    for(let i=0;i<10;i++) oval(g,9-i*2.7-j*1.2,-12+j*1.9+Math.pow(i-3,2)*.43,2.5,2,hair);
    p('M-14 -8Q-6 -15 5 -13L0 -14Q-8 -15 -14 -8','#5c5367');
  }
  if(back) p('M-12 -8L9 -8L8 7L-5 11L-11 6Z',l.hair==='bald'?dark:hair);
  if(l.hair!=='bald'&&l.hair!=='buzz'&&l.hair!=='headgear') p('M-12 -10L-9 -14L-8 -13L-4 -16L0 -14L-4 -14L-7 -11L-9 -12Z',l.hairColor==='black'?'#39405d':paper);
  p('M-7 1Q-10 -5 -13 0Q-14 4 -9 6L-7 5',skin,1.25);
  p('M-11 3L-11 0L-9 1L-10 2L-9 4Z');
  if(l.hair==='headgear'){
    p('M-12 9L-16 3L-16 -9Q-13 -20 8 -16L14 -12L14 -6L-3 -6L-5 3L-1 10L-6 13Z',cloth[l.guard??'red'],1.8);
    oval(g,-10,0,3,4,ink);
  }
}
export function avatar(l:Look,cls=''):HTMLCanvasElement{
  const c=document.createElement('canvas');
  c.className='art avatar '+cls;c.width=c.height=180;
  c.setAttribute('aria-hidden','true');
  const g=c.getContext('2d')!;
  g.scale(4.5,4.5);g.lineJoin='round';
  g.fillStyle='#00c9df';g.fillRect(0,0,40,40);
  shape(g,'#007baf',[0,20],[40,2],[0,35]);
  g.translate(22,21);g.rotate(.06);
  paint(g,'M-12 3L-15 10L-25 14L-26 22L8 21L3 8Z',cloth[l.skin],2);
  paint(g,'M-9 8L2 10L5 18L-7 12L-12 15Z',ink);
  faceInk(g,l);
  return c;
}
