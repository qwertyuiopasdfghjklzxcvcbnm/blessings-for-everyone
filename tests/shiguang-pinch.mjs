// Deterministic samples at 5-20 detections/s; no camera or rendering required.
import assert from 'node:assert/strict';
import {PhotoPinch} from '../src/xmas/shiguang/pinch.js';

const firm={gesture:'pinch',firm:true,ratio:.14,screenRatio:.12};
const soft={...firm,firm:false,ratio:.32,screenRatio:.29};
const jitter={gesture:'unknown',ratio:.39,screenRatio:.35};
const apart={gesture:'open',ratio:.63,screenRatio:.55};
const fist={gesture:'fist',ratio:.16,screenRatio:.15};
for (const step of [50,100,200]) {
    const tracker=new PhotoPinch();
    let time=0;
    const sample=(hand,action)=>tracker.update(hand,time+=step,.36,action);
    assert.equal(sample(fist),null);
    assert.equal(sample(firm),'press');
    for(const hand of [firm,jitter,apart,firm,null,soft,firm]) assert.equal(sample(hand),null);
    assert.equal(sample(apart),null);
    assert.equal(sample(apart),'release');
    assert.equal(sample(soft),null);
    assert.equal(sample(soft),'press');
    assert.equal(sample(null),null);
    assert.equal(sample(soft),null);
    const releases=Array.from({length:12},()=>sample(null)).filter(Boolean);
    assert.deepEqual(releases,['release']);
    assert.equal(sample(firm,'joined'),null);
    assert.equal(sample(firm,'edgeHold'),null);
    assert.equal(sample(firm),'press');
    assert.deepEqual(Array.from({length:6},()=>sample(fist)).filter(Boolean),['release']);
    console.log('PASS pinch, jitter, dropout, release, fist at',1000/step,'fps');
}
