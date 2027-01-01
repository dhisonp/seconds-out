import { hero } from '../arcade/circuit.ts';
import type { App } from '../app/app.ts';
import { newCareer } from '../career/week.ts';
import { preset } from '../sim/build.ts';
import T from '../../data/text.json' with { type: 'json' };
import { wordmark } from './wordmark.ts';
import { fill, fmt, h } from './dom.ts';
import { icon, type Icon } from './icons.ts';
import { builderScreen } from './builder.ts';
import { gymScreen } from './gym.ts';
import { Demo } from '../app/demo.ts';
import { arcadeScreen, recordScreen } from './arcade.ts';
import { options } from './options.ts';

type Entry = [id:string, label:string, symbol:Icon, action:()=>void];

export function titleScreen(app: App, route = 'main'): void {
  app.unsaved = false;
  app.career = null;
  app.scene = null;
  app.stage.excite = 0;
  app.sound.crowd(0,.3);
  const X = T.titleScreen;
  const old = app.saved();
  const logo = wordmark(T.title);
  const menu = h('nav', { class: 'choices', 'aria-label': 'Main menu' });
  const note = h('p',{class:'menu-note'});
  let selected = 0;
  let page = route;
  const select = (n:number, beep=true):void => {
    const list = Array.from(menu.children);
    const next = (list.length+n)%list.length;
    if (selected !== next && beep) app.sound.play('tick',.65);
    selected = next;
    list.forEach((b,i)=>b.classList.toggle('picked', i===next));
  };
  const show = (name:string, entries:Entry[], detail=''):void => {
    page = name;
    note.textContent = detail;
    fill(menu,entries.map(([id, label, symbol, action], i) => h('button',{
      id, class:'choice', onpointerenter:(e:PointerEvent)=>{if(e.pointerType==='mouse') select(i);},
      onfocus:()=>select(i), onclick:()=>{app.sound.play('glove',.55); action();}
    },icon(symbol),h('span',{},label),h('i',{'aria-hidden':'true'}))));
    select(0,false);
  };
  const main = ():void => show('main', [
    ['arcade','Arcade Mode','glove',()=>arcadeScreen(app)],
    ['career','Gym Career','ring',career],
    ['training','Training','gym',()=>arcadeScreen(app,true)],
    ['records','Records','trophy',()=>recordScreen(app)],
  ]);
  const back: Entry = ['home','Main menu','back',main];
  const fresh = (start:()=>void):void => {
    if (old && !app.demo) show('confirm', [['cancel','Go back','back',career],['replace','New career','play',start]], 'Replace your saved gym?');
    else start();
  };
  function career():void {
    const entries:Entry[] = [];
    if (old) entries.push(['carryon','Continue','play',()=>{ app.career = old; gymScreen(app); }]);
    entries.push(['start','New gym','ring',()=>fresh(()=>builderScreen(app))],
      ['quick','Quick start','glove',()=>fresh(()=>{
        app.career = newCareer(app.newSeed(), 'Boiler Room', {...preset(),look:{...hero.look}}, false);
        app.save(); gymScreen(app);
      })],
      ['demo',X.demo,'play',()=>new Demo(app)], back);
    show('career',entries,old ? fmt(X.carryNote,{gym:old.gym,n:old.week}) : 'Run a gym. Coach a champion.');
  }
  const sound = h('button',{id:'sound',class:'square',onclick:()=>{app.sound.toggle();sync();}});
  const sync = ():void => {
    fill(sound,icon(app.sound.on?'sound':'mute'));
    sound.setAttribute('aria-label',app.sound.on?'Mute sound':'Enable sound');
  };
  sync();
  const tools = h('div',{class:'title-tools'},sound,
    h('button',{class:'square',id:'options','aria-label':'Settings',onclick:()=>options(app,sync)},icon('gear')),
    document.fullscreenEnabled ? h('button',{class:'square','aria-label':'Toggle fullscreen', onclick:()=> {
      void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(()=>{});
    }},icon('expand')):null);
  const nav = h('div',{class:'key-guide'},h('kbd',{},icon('up')),h('kbd',{},icon('up')), 'Navigate', h('kbd',{},'Enter'),'Select');
  const dust = h('div',{class:'dust','aria-hidden':'true'},Array.from({length:33},(_,i)=>h('i',{style:
    `left:${(i*31)%97}%;top:${(i*53)%97}%;animation-delay:-${i*.63}s;animation-duration:${5+i%7}s`})));
  const art = h('div',{class:'poster-art'});
  app.screen('title',[], art, dust, tools,
    h('div',{class:'start-menu'}, h('h1',{},h('span',{class:'imprint'},icon('star'),'New York City',icon('star')),logo),note,menu),nav);
  if (route==='career') career(); else main();
  app.onKey = (k,down,e)=>{
    if(!down || app.demo) return;
    if(app.panel.querySelector('.modal')) {
      if(k==='Escape') app.panel.querySelector<HTMLElement>('.shut')?.click();
      return;
    }
    if(k==='Escape') { if(page==='confirm') career(); else main(); }
    if(k==='ArrowUp'||k==='ArrowDown') {
      e.preventDefault(); select(selected+(k==='ArrowUp'?-1:1));
      (menu.children[selected] as HTMLElement).focus();
    }
    if((k==='Enter'||k===' ') && !tools.contains(document.activeElement)){
      e.preventDefault(); (menu.children[selected] as HTMLElement).click();
    }
  };
}
