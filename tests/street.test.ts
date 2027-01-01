import test from 'node:test';
import assert from 'node:assert/strict';
import { circuit, hero } from '../src/arcade/circuit.ts';
import { figure } from '../src/view/boxer.ts';
import { cloth, shade } from '../src/view/ink.ts';
import { buildFor } from '../src/view/builds.ts';
import { posebook } from '../tools/posebook.ts';
import { BUILDER } from '../src/sim/config.ts';

test('every selectable colour and every arcade kit has a base and shadow', () => {
  const o=BUILDER.options;
  const keys=[...o.color,...o.skin,...o.boots,...o.hairColor];
  for(const {look} of [hero,...circuit]) {
    keys.push(look.trunks,look.trim,look.gloves,look.boots,look.hairColor,look.skin);
  }
  for(const key of new Set(keys)){
    assert.ok(cloth[key],key);
    assert.ok(shade[key],key);
  }
});

test('projecting every pose for either corner leaves the replay frame unchanged', () => {
  for(const {look,name} of [hero,...circuit]) {
    const build=buildFor(look,'middle');
    for(const side of [0,1] as const){
      const poses=posebook(look,side);
      const snapshot=structuredClone(poses);
      for(const pose of poses) {
        const art=figure(pose.body,look,build,side);
        const points=[art.head,art.belly,...art.gloves,...art.feet];
        const label=name+' '+pose.name;
        assert.ok(points.flat().every(Number.isFinite),label);
        if(pose.name==='guard-1'){
          assert.ok(art.head[1]<art.belly[1] && art.feet.every(p=>p[1]>art.belly[1]),label);
          const dir=side===1?1:-1;
          assert.ok(art.gloves.every(p=>dir*p[0]>dir*art.head[0]),label);
        }
      }
      assert.deepEqual(poses,snapshot,name);
    }
  }
});
