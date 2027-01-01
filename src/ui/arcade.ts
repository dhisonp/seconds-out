import type { App } from '../app/app.ts';
import { circuit, hero, perks, choices, newRun, type Run } from '../arcade/circuit.ts';
import { Duel, lessons, type Move } from '../arcade/duel.ts';
import { ArcadeScene } from '../arcade/scene.ts';
import { readLedger, saveLedger, settle } from '../arcade/ledger.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { titleScreen } from './title.ts';
import { stops } from '../arcade/new-york.ts';


const portrait = (i:number):HTMLElement=>h('span',{class:'mug',style:
  `background-position:${i%3*50}% ${i>=3?100:0}%`});
const ticket = (i:number):HTMLElement=>{
  const stop=stops[i];
  return h('div',{class:'ticket'},h('b',{},stop.place),h('span',{},stop.borough+'  /  '+stop.date));
};

const moves: [Move,string,string][] = [
  ['duck','A','Duck'],['block','S','Block'],['jab','J','Jab'],['body','K','Body'],['smash','L','Smash'],
];
const fmt = (n:number):string=>String(n).padStart(6,'0');
const button = (label:string, action:()=>void, id='', primary=false):HTMLButtonElement=>
  h('button',{class:primary?'belt-btn primary':'belt-btn',id,onclick:action},label);
const meter = (name:string):HTMLElement=>h('div',{class:name},h('i',{}));
const set = (el:HTMLElement,n:number):void=>{ (el.firstChild as HTMLElement).style.width=(100*n)+'%'; };
const write = (el:HTMLElement,text:string):void=>{ if(el.textContent!==text) el.textContent=text; };
const stars = (n:number):HTMLElement=>h('div',{class:'stars','aria-label':n+' stars'},[1,2,3].map(i=>h('i',{class:i<=n?'lit':''},icon('star'))));

/** Arrow keys move through a complete set of choices. Pointer and keyboard
 * both dispatch the same actions, including between fights. */
function navigate(app:App,parent:HTMLElement,back:()=>void):void {
  const buttons=Array.from(parent.querySelectorAll('button:not([disabled])')) as HTMLButtonElement[];
  const first=buttons.find(b=>b.classList.contains('primary'))??buttons[0];
  first?.focus({preventScroll:true});
  app.onKey=(k,down,e)=>{
    if(!down) return;
    const delta=k==='ArrowUp'||k==='ArrowLeft'?-1:k==='ArrowDown'||k==='ArrowRight'?1:0;
    if(delta) {
      e.preventDefault();
      const i=buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i+delta+buttons.length)%buttons.length].focus();
      app.sound.play('tick',.55);
    } else if(k==='Escape') back();
    else if(k==='Enter' && !(document.activeElement instanceof HTMLButtonElement)) { e.preventDefault(); first?.click(); }
  };
}

export function arcadeScreen(app:App,training=false,exhibition?:number):void {
  const book=readLedger();
  const single=exhibition!==undefined;
  const run:Run=single?{...newRun(),at:exhibition}:training?newRun():book.run??newRun();
  const stop=stops[run.at];
  const d=new Duel(run,app.newSeed(),training);
  const home=():void=>titleScreen(app);
  const rival=d.foe;
  const last=run.at===circuit.length-1;
  app.scene=null;
  app.dress(hero,{weight:'middle',look:rival.look});
  const scene=new ArcadeScene(app,d);
  const health=meter('life'), enemy=meter('life'), gas=meter('gas');
  const power=stars(d.stars);
  const timer=h('b',{}), score=h('b',{}), signal=h('span',{}), message=h('div',{class:'signal','aria-live':'polite'},signal);
  const countdown=h('i',{class:'windup'});
  message.append(countdown);
  const corner=(mine:boolean):HTMLElement=>h('div',{class:'arc-side'+(mine?' mine':'')},
    mine?h('span',{class:'player-mug'}):portrait(run.at),h('div',{class:'arc-name'},
      h('span',{},mine?hero.name:rival.name),mine?health:enemy,
      mine?h('div',{class:'my-line'},power,gas):h('div',{class:'foe-line'},training?'Sparring':stop.place+'  /  '+stop.borough)));
  const hud=h('div',{class:'arc-hud'},corner(false),h('div',{class:'timebox'},timer, score),corner(true));
  const caption=h('p',{class:'arc-instruction'});
  const pauseBtn=h('button',{class:'square',id:'pause','aria-label':'Pause',onclick:()=>pause()},icon('pause'));
  const controls=h('div',{class:'punch-controls'});
  const keys = new Map<string,HTMLButtonElement>();
  const buttons = moves.map(([code,key,label])=>{
    const press=():void=>{
      if(scene.paused||d.over||!scene.running) return;
      d.input(code);
      b.classList.remove('pressed');
      void b.offsetWidth;
      b.classList.add('pressed');
    };
    const b=h('button',{'data-move':code, onpointerdown:(e:PointerEvent)=>{
      if(e.button===0) { e.preventDefault(); press(); }
    }, onclick:(e:MouseEvent)=>{ if(!e.detail) press(); }}, h('kbd',{},key),label);
    keys.set(key,b);
    return b;
  });
  fill(controls,buttons);
  const deck=h('div',{class:'arc-deck'},h('div',{class:'play-line'},caption,pauseBtn),controls);
  const impact=h('div',{class:'hit-note','aria-hidden':'true'});
  let landed=0;
  const banner=h('div',{class:'arc-banner'});
  const sheet=h('div',{class:'arc-overlay'});
  app.screen('arcade',[hud,message,impact,banner],deck,sheet);
  app.scene=scene;
  app.stage.excite=0;
  app.root.dataset.bout=String(run.at);
  const show=(title:string,sub:string,content:HTMLElement[],back=home):void=>{
    sheet.hidden=false;
    sheet.scrollTop=0;
    fill(sheet,h('div',{class:'arc-box'},h('div',{class:'eyebrow'},sub),h('h1',{},title),content));
    deck.inert=true;
    navigate(app,sheet,back);
  };
  const guide=():string=>{
    if(d.over) return d.won?'Well fought!':'Take a breath and try again.';
    if(training) return (d.lesson+1)+' / 6   '+lessons[d.lesson];
    if(run.hard) return 'Hard mode. Read the gloves. Watch for the counter.';
    if(d.covered) return d.remaining>1?'Hold steady. Read the next punch.':'Wait for the counter!';
    if(d.incoming) return (d.incoming==='duck'?'High punch! Tap Duck.':'Body shot! Tap Block.')+(d.remaining>1?' More coming!':'');
    if(d.counter>0) return d.stars===3?'Counter with Smash!':'Counter with Jab or Body!';
    if(d.stars===3) return 'Smash is ready. A counter hits even harder!';
    if(d.me.stam<(d.target==='body'?220:155)) return 'Rest your hands to refill stamina.';
    if(d.target==='body') return 'High guard. Go to the body.';
    if(d.target==='jab') return 'Low guard. Jab to the head.';
    return 'Open guard. Mix jabs and body shots!';
  };
  const draw=():void=>{
    set(health,d.hp/d.maxHP); set(enemy,d.enemyHP/rival.life); set(gas,d.me.stam/1000);
    write(timer,training?'Gym':String(d.left).padStart(2,'0'));
    write(score,fmt(run.score+d.points));
    for(let i=0;i<3;i++) power.children[i].classList.toggle('lit',i<d.stars);
    power.setAttribute('aria-label',d.stars+' stars');
    enemy.classList.toggle('rage',d.furious);
    write(caption,guide());
    const special=d.feedback==='Smash!'||d.feedback==='Counter!';
    // Only the impact lettering calls a clean counter. Keep the central slot
    // free for the very next defensive cue, including in a fast combination.
    message.hidden=!scene.running || d.over ||
      (!app.calm && special && d.showFor>0 && !d.incoming && !d.counter && !d.covered);
    countdown.style.transform='scaleX('+d.progress+')';
    const prompt=d.covered?'Ready':d.incoming==='duck'?'Duck!':d.incoming==='block'?'Block!':d.counter?'Counter!':
      training && d.lesson===5?'Smash!':d.showFor?d.feedback:d.target==='body'?'Body':d.target==='jab'?'Jab':'Open!';
    if(!app.calm && d.me.landed!==landed) {
      landed=d.me.landed;
      if(special || d.streak>=3) {
        impact.textContent=special ? d.feedback : '×'+d.streak;
        impact.classList.remove('pop-hit');
        void impact.offsetWidth;
        impact.classList.add('pop-hit');
      }
    }
    write(signal,run.hard && !d.covered && !d.counter && !d.showFor && !d.incoming ? (d.guard==='high'?'High guard':d.guard==='low'?'Low guard':'Open!') : prompt);
    buttons[4].classList.toggle('charged',d.stars===3 && (!training||d.lesson===5));
    message.dataset.warn=d.covered?'ready':d.incoming??(d.counter?'reply':'');
    let hint=d.target;
    if(d.covered) hint=null;
    if(!d.incoming && d.stars===3 && (!training||d.lesson===5)) hint='smash';
    if(training&&d.lesson>=2&&d.lesson<=4&&!d.incoming) hint=d.counter?'jab':null;
    if(!training && !d.incoming && d.counter && !hint) hint='body';
    if(run.hard) hint=null;
    for(const b of buttons) {
      b.classList.toggle('hint',b.dataset.move===hint);
      b.disabled=b.dataset.move==='smash' && (d.stars<3 || (training && d.lesson<5));
    }
  };
  const play=():void=>{
    sheet.hidden=true;
    deck.inert=false;
    scene.paused=false;
    if(!scene.running) {
      if(!training&&!single) { book.run=run; saveLedger(book); }
      scene.running=true;
      app.sound.play('bell');
      app.sound.crowd(.2,.4);
    }
    app.onKey=(key,down,e)=>{
      if(!down||d.over) return;
      const b=keys.get(key.toUpperCase());
      if(b) { e.preventDefault(); b.click(); }
      if(key==='Escape'||key==='p'||key==='P') { e.preventDefault(); pause(); }
    };
    draw();
  };
  const pause=():void=>{
    if(!scene.running||d.over||scene.paused) return;
    scene.paused=true;
    app.sound.crowd(.06,.2);
    const sound=button(app.sound.on?'Mute':'Sound on',()=>{sound.textContent=app.sound.toggle()?'Mute':'Sound on';});
    show('Paused',training?'Training':rival.name,[
      h('p',{},'Duck high punches. Block body shots. A good read earns a star. Save three for a Smash.'),
      h('div',{class:'dialog-buttons'},button('Resume',play,'resume',true),sound,button('Main menu',home,'quit'))
    ],play);
  };
  const choose=():void=>{
    const pending=book.run!;
    const options=choices(pending);
    show('Pick a perk','Next up  /  '+circuit[pending.at].name,[
      h('div',{class:'perk-list'},options.map(key=>h('button',{class:'perk','data-perk':key,onclick:()=>{
        pending.perks.push(key); pending.pick=false;
        saveLedger(book); app.sound.play('bell',.6); arcadeScreen(app);
      }},h('b',{},icon('star'),perks[key][0]),h('span',{},perks[key][1])))),
      button('Main menu',home)
    ]);
  };
  let reviewing=false;
  const watch=():void=>{
    reviewing=true;
    scene.replay();
    app.sound.play('tick');
    hud.hidden=banner.hidden=true;
    deck.hidden=true;
    const stop=():void=>{
      reviewing=scene.replaying=false;
      hud.hidden=banner.hidden=deck.hidden=false;
      done();
    };
    const close=button('Back to result',stop,'close-replay',true);
    fill(sheet,h('div',{class:'ringside'},h('span',{},icon('play'),'Replay  /  ½ speed'),close));
    sheet.classList.add('review');
    sheet.scrollTop=0;
    navigate(app,sheet,stop);
  };
  const done=():void=>{
    sheet.classList.remove('review');
    scene.paused=true;
    app.sound.crowd(.09,.65);
    const clear=!training&&!single&&last&&d.won;
    const headline=training?'Ready to fight':clear?'City champion':d.won?'Victory':'Defeat';
    const verdict=d.hp===0||d.enemyHP===0?'Knockout':'On points';
    const result=training?'Training complete':single?'Exhibition  /  '+verdict:(clear&&run.hard?'Hard mode  /  ':verdict+'  /  ')+fmt(run.score+d.points+d.bonus)+' pts';
    show(headline,result,[
      ...(training?[h('p',{},'You’ve got the basics. Now take Eddie to the city title.')]:[
        stars(d.rating),
        h('div',{class:'match-numbers'},h('span',{},h('b',{},String(d.me.landed)),'Landed'),h('span',{},h('b',{},String(d.counters)),'Counters'),h('span',{},h('b',{},String(d.best)),'Best combo')),
        h('p',{},single?'Practice bout. Your title run and records are safe.':clear?(run.hard?'Six wins on hard. They’ll remember this night.':'Hard mode unlocked. Faster hands, heavier hits, no button hints.'):d.won?'Your next opponent is '+circuit[run.at+1].name+'.':rival.tip),
      ]),
      ...(clear?[h('div',{class:'parade','aria-hidden':'true'},Array.from({length:48},(_,i)=>h('i',{style:
        `left:${i*29%100}%;animation-delay:${(i*17%12)/10}s;animation-duration:${2.3+(i*13%22)/10}s`})))]:[]),
      h('div',{class:'dialog-buttons'},
        single?button('Rematch',()=>arcadeScreen(app,false,run.at),'rematch',true):clear?button('Records',()=>recordScreen(app),'scores',true):
          button(training?'Arcade mode':d.won?'Next bout':'Rematch',()=>arcadeScreen(app),'rematch',true),
        !training && scene.canReplay ? button('Replay',watch,'replay') : null,
        single?button('Gym tour',()=>tour(app,run.at)):button('Main menu',home))
    ]);
  };
  const confirmReset=():void=>show('Start over?','Arcade mode',[
    h('p',{},'This retires your current run. Your records stay.'),
    h('div',{class:'dialog-buttons'},button('Go back',ready,'cancel',true),button('Start over',()=>{book.run=null;saveLedger(book);arcadeScreen(app);},'reset'))
  ],ready);
  const ready=():void=>{
    const back=button('Main menu',home,'return');
    const harder=book.clears>0 && !run.at && !book.run && !single;
    const difficulty=button(run.hard?'Hard':'Normal',()=>{
      run.hard=!run.hard;
      difficulty.textContent=run.hard?'Hard':'Normal';
      sheet.querySelector('.eyebrow')!.textContent=(run.hard?'Hard':'Arcade')+'  /  Bout 1 of '+circuit.length;
      draw();
    },'difficulty');
    const start=button('Fight!',play,'box',true);
    const row=h('div',{class:'dialog-buttons'},start,harder?difficulty:null,book.run&&!single?button('Restart',confirmReset,'restart'):null,single?button('Gym tour',()=>tour(app,run.at)):back);
    show(rival.name,single?'Exhibition':(run.hard?'Hard':'Arcade')+'  /  '+(last?'Title bout':'Bout '+(run.at+1)+' of '+circuit.length),[
      portrait(run.at), h('p',{class:'taunt'},'“'+rival.nick+'”'),
      h('div',{class:'lineup'},circuit.map((c,i)=>h('span',{class:i===run.at?'active':i<run.at&&!single?'beaten':'',title:c.name},portrait(i)))),
      h('p',{class:'scout'},rival.tip),
      h('p',{class:'fine'},'Eddie is on the right. Win by KO or lead on health at the bell.'),
      ...(run.perks.length ? [h('p',{class:'loadout'},run.perks.map(k=>perks[k][0]).join('  ·  '))] : []),
      h('button',{class:'stub',id:'story',onclick:()=>story()},ticket(run.at),h('span',{},'Read story  +')),
      row,
    ]);
    sheet.firstElementChild!.classList.add('faceoff');
    sheet.scrollTop=0;
  };
  const story=():void=>{
    show(stop.title,stop.place+'  /  '+stop.date,[
      h('p',{},stop.copy),h('p',{class:'fine'},stop.source),
      button('Back to fight',ready,'back-to-fight',true),
    ],ready);
    sheet.scrollTop=0;
  };
  draw();
  let ended=false;
  app.onFrame=()=>{
    if(reviewing && !scene.replaying) { sheet.querySelector<HTMLButtonElement>('#close-replay')?.click(); return; }
    if(!scene.running || scene.paused) return;
    draw();
    if(d.over && !ended) {
      ended=true;
      if(!single) { settle(book,d); saveLedger(book); }
      banner.textContent=training?'Nice work!':(!d.hp||!d.enemyHP)?'K.O.!':'Time!';
      banner.classList.add('slam');
    }
    if(scene.ending>91) done();
  };
  app.onBlur=pause;
  if(training) play();
  else if(run.pick) choose();
  else ready();
}

export function recordScreen(app:App):void {
  const book=readLedger();
  const old=app.saved();
  const home=():void=>titleScreen(app);
  const stats=[['Wins',book.wins],['Losses',book.losses],['Knockouts',book.kos],['Best combo',book.combo],['Fastest KO',book.fastest?book.fastest+'s':'–'],['City titles',book.clears]];
  const panel=h('section',{class:'arc-box records'},
    h('div',{class:'eyebrow'},'Arcade   /   High score '+fmt(book.best)),
    h('h1',{},'Records'),
    h('div',{class:'match-numbers'},stats.map(([key,v])=>h('span',{},h('b',{},String(v)),String(key)))),
    h('div',{class:'honours'},circuit.map((c,i)=>h('button',{onclick:()=>tour(app,i)},portrait(i),h('span',{},c.name),stars(book.medals[i]??0)))),
    h('p',{class:'fine'},'One star for points, two for a KO, three for a flawless KO.'),
    h('p',{},book.hardClears?'Hard titles  '+book.hardClears:book.clears?'Hard mode unlocked':'Win all six bouts to unlock hard mode.'),
    old?h('p',{class:'fine'},old.gym+'  /  Week '+old.week+'  /  '+old.belts+' titles  /  '+old.cups.length+' cups'):null,
    h('div',{class:'dialog-buttons'},button('Main menu',home,'home',true),button('NYC Gym tour',()=>tour(app,0),'tour')));
  app.scene=null;
  app.screen('records',[],h('div',{class:'paper-back'}),panel);
  navigate(app,panel,home);
}

// An exhibition starts without perks. The ledger is never settled here.
function tour(app:App,i:number):void {
  const stop=stops[i];
  const book=readLedger();
  const c=circuit[i];
  const back=():void=>recordScreen(app);
  const panel=h('section',{class:'arc-box tour'},
    h('div',{class:'eyebrow'},'NYC Gym tour  /  0'+(i+1)+' of 06'),
    h('h1',{},stop.place),
    h('div',{class:'archive'},
      h('div',{},portrait(i),h('b',{},c.name),stars(book.medals[i]??0)),
      h('article',{},h('small',{},stop.borough+'  /  '+stop.date),h('h2',{},stop.title),h('p',{},stop.copy),h('small',{},stop.source))),
    h('p',{class:'fine'},'Exhibitions let you face any rival without perks. Your title run stays saved.'),
    h('div',{class:'dialog-buttons'},
      button('Prev',()=>tour(app,(i+stops.length-1)%stops.length),'prev'),
      button('Exhibition',()=>arcadeScreen(app,false,i),'exhibition',true),
      button('Next',()=>tour(app,(i+1)%stops.length),'next')),
    button('Records',back,'back-to-records'));
  app.scene=null;
  app.screen('records',[],h('div',{class:'paper-back'}),panel);
  navigate(app,panel,back);
}
