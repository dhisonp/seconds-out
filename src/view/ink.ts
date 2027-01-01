// Drawing units for figures are centimetres. All parts share an ink weight
// regardless of the resolution of the backing store.
export type Ctx = CanvasRenderingContext2D;
export type Point = [number, number];
export const ink = '#060911';
export const yellow = '#ffed00';
export const paper = '#fffefa';
export const red = '#fc122e';
export const cyan = '#18e6ff';
export const cloth: Record<string,string> = {
  white:'#fffdf1', red, blue:'#245bff', green:'#09ce76', teal:'#00c3b5', gold:'#ffbd12', black:'#171c31',
  grey:'#8594ac', brown:'#703017', ginger:'#ff6608', cream:'#ffe69a',
  s0:'#ffcc9c',s1:'#ffb370',s2:'#f49345',s3:'#d6771e',s4:'#ae511a',s5:'#7e3219',
};
export const shade: Record<string,string> = {
  white:'#a4b4ce', red:'#a20128', blue:'#1033a5', green:'#006456', teal:'#006379', gold:'#e36909', black:ink,
  grey:'#42495e',brown:'#411818',ginger:'#b42d0d',cream:'#bb703b',
  s0:'#c66d47',s1:'#cb6434',s2:'#b34d20',s3:'#943616',s4:'#6e220e',s5:'#471626',
};
const paths=new Map<string,Path2D>();
export function paint(g:Ctx,d:string,fill:string,weight=0,stroke=ink):void {
  let p=paths.get(d);
  if(!p){p=new Path2D(d);paths.set(d,p);}
  if(fill){g.fillStyle=fill; g.fill(p);}
  if(weight){g.strokeStyle=stroke; g.lineWidth=weight; g.stroke(p);}
}
export function shape(g:Ctx,color:string,...points:Point[]):void {
  g.beginPath(); for(const [x,y] of points) g.lineTo(x,y);
  g.closePath(); g.fillStyle=color; g.fill();
}
export function line(g:Ctx,a:Point,b:Point,width:number,col=ink):void {
  g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=width;g.strokeStyle=col;g.stroke();
}
export function oval(g:Ctx,x:number,y:number,w:number,h:number,col:string):void {
  g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
}
export function burst(g:Ctx,x:number,y:number,size:number,age:number,blocked=false):void {
  const f=age/13;
  if(f>=1) return;
  g.save();g.translate(x,y);
  for(let i=0;i<13;i++){
    const outer=size*(i%3===0?1.45:i%2?.85:1.1)*(.8+f);
    const inner=outer*f;
    const c=blocked?cyan:yellow;
    shape(g,c,[inner,-size*.17*(1-f)],[outer,0],[inner,size*.17*(1-f)]);
    shape(g,paper,[inner,-size*.1*(1-f)],[outer*.8+inner*.2,0],[inner,size*.1*(1-f)]);
    if(i%3===1) oval(g,outer+f*size*.9,2,2.6*(1-f),1.1,paper);
    g.rotate(Math.PI*2/13);
  }
  g.restore();
}
