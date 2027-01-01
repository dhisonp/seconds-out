// One-colour cutouts sized to sit beside the condensed menu type.
const paths = {
  glove: 'M3 12Q.8 10 .8 6V4Q1 .6 6 .6H8Q12 .6 12 4V6Q10 6 9 8L9 10L11 8Q13.5 5.5 15 7.5Q16 9 13 11L11 12ZM3 13H11V16H3ZM3 6Q3.3 3.1 7.4 2.4Q2.5 1.8 3 6Z',
  gym: 'M0 6H1V10H0ZM1.7 4H3V12H1.7ZM3.7 2H5.5V14H3.7ZM6 7H10V9H6ZM10.5 2H12.3V14H10.5ZM13 4H14.3V12H13ZM15 6H16V10H15Z',
  trophy: 'M3 1H13V2H16Q16 8 11.8 8Q11 10 9 10.5V12L12.5 13V15H3.5V13L7 12V10.5Q5 10 4.2 8Q0 8 0 2H3ZM1.5 3.3Q1.7 6 3.6 6.6L3 3.3ZM13 3.3L12.4 6.6Q14.3 6 14.5 3.3ZM5 2.5Q5 6 6.5 7.5L6 2.5Z',
  ring: 'M1 2H3.5V4H12.5V2H15V12H16V14H0V12H1ZM3.5 5.3V7H12.5V5.3ZM3.5 8.3V10H12.5V8.3Z',
  sound: 'M0 5H3L8 1V15L3 11H0ZM10 4Q14 8 10 12L9 10.5Q11 8 9 5.5ZM12.5 1Q19 8 12.5 15L11.2 13.6Q16.5 8 11.2 2.4Z',
  mute: 'M0 5H3L8 1V15L3 11H0ZM9 6L10 4.6L12.4 6.8L14.6 4.6L16 6L13.7 8L16 10.2L14.6 11.5L12.4 9.3L10 11.5L9 10.2L11 8Z',
  expand: 'M1 1H6V3H3V6H1ZM10 1H15V6H13V3H10ZM1 10H3V13H6V15H1ZM13 10H15V15H10V13H13Z',
  gear: 'M6.5 0H9.5L10 2L11 2.5L13 1.6L14.4 3L13.6 5L14 6L16 6.5V9.5L14 10L13.6 11L14.4 13L13 14.4L11 13.6L10 14L9.5 16H6.5L6 14L5 13.6L3 14.4L1.6 13L2.4 11L2 10L0 9.5V6.5L2 6L2.4 5L1.6 3L3 1.6L5 2.4L6 2ZM5 8A3 3 0 1 0 11 8A3 3 0 1 0 5 8Z',
  back: 'M0 8L7 1L9 3L5.5 6.5H16V9.5H5.5L9 13L7 15Z',
  play: 'M3 1L15 8L3 15Z',
  up: 'M1 11L8 4L15 11Z',
  pause: 'M3 2H7V14H3ZM9 2H13V14H9Z',
  star: 'M8 1L10.15 5.4L15 6.1L11.5 9.55L12.3 14.5L8 12.2L3.7 14.5L4.5 9.55L1 6.1L5.85 5.4Z',
};
export type Icon = keyof typeof paths;
export function icon(id:Icon): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 16 16');
  svg.setAttribute('class','pixel-icon');
  svg.setAttribute('aria-hidden','true');
  const p = document.createElementNS(ns,'path');
  p.setAttribute('d',paths[id]);
  p.setAttribute('fill','currentColor');
  p.setAttribute('fill-rule','evenodd');
  svg.append(p);
  return svg;
}
