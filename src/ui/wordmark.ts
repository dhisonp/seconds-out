// Two lines of hand-lettered block capitals, with a shared cut on each corner.
const letters:Record<string,string>={
  S:'M2 12L14 0H44L54 10V24H35V16H21V29L41 32L54 39V66L42 78H12L1 67V53H20V62H35V48L13 45L2 37Z',
  E:'M2 0H53V17H22V30H47V46H22V61H53V78H2Z',
  C:'M2 12L14 0H44L54 10V30H34V17H22V61H34V48H54V67L43 78H14L2 66Z',
  O:'M2 12L14 0H42L54 12V66L42 78H14L2 66ZM22 17V61H34V17Z',
  N:'M2 0H22L36 37V0H54V78H35L20 40V78H2Z',
  D:'M2 0H41L54 13V65L41 78H2ZM22 17V61H30L34 57V21L30 17Z',
  U:'M2 0H22V61H34V0H54V66L42 78H14L2 66Z',
  T:'M0 0H56V18H38V78H18V18H0Z'
};
export function wordmark(name:string): SVGSVGElement {
  const ns='http://www.w3.org/2000/svg';
  const logo=document.createElementNS(ns,'svg');
  logo.setAttribute('viewBox','0 0 432 204');
  logo.setAttribute('class','marquee');
  logo.setAttribute('role','img');
  logo.setAttribute('aria-label',name);
  const type=document.createElementNS(ns,'g');
  type.setAttribute('transform','translate(38,6) skewX(-12)');
  function path(d:string,at:string,fill:string):void {
    const p=document.createElementNS(ns,'path');
    p.setAttribute('d',d);p.setAttribute('fill',fill);
    p.setAttribute('fill-rule','evenodd');p.setAttribute('transform',at);
    type.append(p);
  }
  const wing='M0 0H92V14H18ZM29 23H92V37H46ZM57 46H92V60H75Z';
  path(wing,'translate(0 96)','white');
  path(wing,'translate(398 96) scale(-1 1)','white');
  for(const [i,l] of [...'SECONDS'].entries())path(letters[l],'translate('+57*i+' 0)','white');
  for(const [i,l] of [...'OUT'].entries())path(letters[l],'translate('+(99+68*i)+' 84) scale(1.2 1.29)','#ffed00');
  const outline=type.cloneNode(true) as SVGGElement;
  outline.setAttribute('stroke','#020511');outline.setAttribute('stroke-width','8');
  outline.setAttribute('stroke-linejoin','round');
  const shadow=outline.cloneNode(true) as SVGGElement;
  shadow.setAttribute('stroke','#00c8ef');
  shadow.setAttribute('transform','translate(36,13) skewX(-12)');
  logo.append(shadow,outline,type);
  return logo;
}
