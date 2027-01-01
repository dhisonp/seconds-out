// Smoke-test the built game using only visible cues and input controls.
import { openGame } from './dev/game.mjs';
import assert from 'node:assert/strict';

const touch = process.argv.includes('--touch');
const {browser,page,adv,errors,requests}=await openGame({w:touch?390:1280,h:touch?844:800,mobile:touch,served:true});
const tap=async selector=>{if(touch) await page.tap(selector);else await page.click(selector);await adv(50);};
const keys = {duck:'a',block:'s',jab:'j',body:'k',smash:'l'};
async function play() {
  const state=await page.evaluate(({touch,keys})=>{
    const step=(n)=>{for(let j=0;j<n;j++) window.SO.app.advance(1000/60,false);};
    for(let i=0;i<380;i++){
      if(document.querySelector('.arc-overlay:not([hidden])')) break;
      const b=document.querySelector('.punch-controls .hint:not(:disabled)');
      if(b) {
        if(touch) b.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true}));
        else window.dispatchEvent(new KeyboardEvent('keydown',{key:keys[b.dataset.move],bubbles:true}));
      }
      step(16);
    }
    return document.querySelector('.arc-box h1')?.textContent;
  },{keys,touch});
  await adv(40);
  console.log(state);
  return state;
}
try {
  await tap('#training');
  await tap('[data-move=jab]');
  await adv(400);
  assert.equal(await play(),'Ready to fight');
  await tap('#rematch');
  for(let i=0;i<6;i++){
    if(i===2) await page.setViewportSize({width:touch?844:1440,height:touch?390:900});
    await tap('#box');
    if(!i){
      await adv(330);
      await tap('#pause');
      const before=await page.textContent('.timebox');
      await adv(1800);
      assert.equal(await page.textContent('.timebox'),before);
      await tap('#resume');
      await adv(60000);
      assert.equal(await page.textContent('.arc-box h1'),'Defeat');
      await tap('#rematch');await tap('#box');
    }
    const state=await play();
    assert.equal(state,i<5?'Victory':'City champion');
    if(i===0) {
      const before=await page.evaluate(()=>localStorage.getItem('seconds-out-arcade'));
      await tap('#replay');
      await adv(1800);
      assert.equal(await page.locator('#close-replay').count(),1);
      await adv(7200);
      assert.equal(await page.textContent('.arc-box h1'),'Victory');
      assert.equal(await page.evaluate(()=>localStorage.getItem('seconds-out-arcade')),before);
    }
    if(i===5)break;
    if(!i){
      await page.reload();await page.evaluate(()=>{window.SO.app.manual=true;});
      const checkpoint=()=>page.evaluate(()=>localStorage.getItem('seconds-out-arcade'));
      const before=await checkpoint();
      await tap('#records'); await tap('#tour'); await tap('#prev');
      await tap('#exhibition');
      await tap('#story'); await tap('#back-to-fight');
      await tap('#box'); await adv(64000);
      assert.equal(await page.textContent('.arc-box h1'),'Defeat');
      assert.equal(await checkpoint(),before);
      await tap('.dialog-buttons button:last-child'); await tap('#back-to-records');
      await tap('#home'); await tap('#arcade');
    } else await tap('#rematch');
    await tap('[data-perk]:first-child');
  }
  await tap('#scores');
  assert.match(await page.innerText('.records'),/Hard mode unlocked/i);
  await tap('#home');await tap('#arcade');
  await tap('#difficulty');
  assert.equal(await page.textContent('#difficulty'),'Hard');
  await tap('#box');
  assert.equal(await page.locator('.punch-controls .hint').count(),0);
  await tap('#pause'); await tap('#quit');
  await tap('#options'); await tap('.setting:nth-child(3)');
  assert.equal(await page.locator('#app.calm').count(),1);
  await tap('.shut');
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
} finally { await browser.close(); }
