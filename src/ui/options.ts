import type { App } from '../app/app.ts';
import { h } from './dom.ts';
import { modal } from './windows.ts';
import { titleScreen } from './title.ts';

export function options(app:App, sync:()=>void=()=>{}):void {
  const toggle = (label:string, value:()=>boolean, action:()=>void):HTMLElement=>{
    const state = h('b',{},value()?'On':'Off');
    const btn = h('button',{class:'setting plain','aria-pressed':String(value()),onclick:()=>{
      action(); sync(); state.textContent = value()?'On':'Off'; btn.setAttribute('aria-pressed',String(value()));
    }}, label,state);
    return btn;
  };
  const title = app.root.dataset.screen === 'title';
  modal(app,'Settings',[
    toggle('Sound',()=>app.sound.on,()=>app.sound.toggle()),
    toggle('Music',()=>app.sound.music,()=>app.sound.toggleMusic()),
    toggle('Reduce flashes',()=>app.calm,()=>app.motion()),
    toggle('Coach tips',()=>app.coach.enabled,()=>app.coach.enabled?app.coach.hush():app.coach.again()),
    !title && h('button',{class:'go',onclick:()=>titleScreen(app)},'Main menu')
  ]);
}
