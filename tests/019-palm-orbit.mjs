import assert from 'node:assert/strict';
import {mountPhotoTree} from '../src/xmas/album-gesture019.mjs';

const sent=[], ab=new AbortController();
let onResults,start,copy,raf,video,sendCount=0;
globalThis.window={addEventListener(){},Hands:class {
    onResults(fn){onResults=fn}
    setOptions(){}
    async send(){sendCount++;}
    async close(){}
}};
globalThis.Hands=window.Hands;
globalThis.requestAnimationFrame=fn=>{raf=fn;return 1;};
globalThis.cancelAnimationFrame=()=>{raf=null;};
globalThis.document={
    querySelector:()=>({contentWindow:{postMessage:message=>sent.push(message)}}),
    createElement:()=>({currentTime:1,readyState:4})
};
mountPhotoTree((template,v,init,hint)=>{start=init;copy=hint;video=v;},()=>{},()=>{});
assert.match(copy,/左右/);
await start(ab.signal);assert.equal(sendCount,1);
const t=performance.now();
const tick=async(ms)=>{raf(t+ms);await Promise.resolve();await Promise.resolve();};
await tick(70);
assert.equal(sendCount,1,'same input frame cannot rerun inference');
video.currentTime+=.05;
await tick(85);
assert.equal(sendCount,2);
video.currentTime+=.02;
await tick(105);
assert.equal(sendCount,2,'throttle new frame within 50ms');
const at=(x,pose='open',y=0)=>{
    const landmarks=Array.from({length:21},()=>({x,y:.52+y,z:0}));
    landmarks[0].y=.8+y;
    landmarks[12].y=(pose==='fist'?.62:pose==='slanted'?.4:.2)+y;
    landmarks[4].x=pose==='pinch'?x+.01:x+.2;
    onResults({multiHandLandmarks:[landmarks]});
};
const turns=()=>sent.filter(m=>m.type==='treeOrbit'&&m.dx).map(m=>m.dx);
const coast=x=>{for(let i=0;i<20;i++)at(x);};
coast(.5);at(.503);at(.498);coast(.5);
assert.equal(turns().length,0,'steady, jittering hand stays still');
for(let i=1;i<=40;i++)at(.5+i*.002,i%2?'slanted':'open');
assert(turns().length>10,'slow sustained rightward movement remains recognized');
assert(turns().every(dx=>dx>0),'rightward hand gives one direction');
coast(.58);
const settled=turns().length;
coast(.58);assert.equal(turns().length,settled,'steady after turning settles');
for(let i=1;i<=50;i++)at(.58-i*.002);
assert(turns().slice(settled).filter(dx=>dx<0).length>10,'leftward hand gives opposite direction');
at(.48,'pinch');at(.6,'fist');
assert(sent.some(m=>m.pose==='PINCH')&&sent.some(m=>m.pose==='FIST'));
assert(sent.some(m=>m.reset),'switching gesture cancels leftover spin');
const lost=turns().length;
onResults({});assert.equal(sent.at(-1).active,false,'native idle spin resumes when hand is absent');
at(.8);at(.25);coast(.25);assert.equal(turns().length,lost,'no jump after loss or major tracking discontinuity');
onResults({});at(.5);
for(let i=1;i<=30;i++)at(.5,'open',i*.002);
assert(sent.some(m=>m.dy>0 && m.dx===0),'vertical movement alone steers pitch');
for(let i=1;i<=30;i++)at(.5+i*.003,'open',.06-i*.003);
assert(sent.some(m=>m.dy<0 && m.dx>0),'diagonal movement steers both axes');
ab.abort();
assert.deepEqual(sent.at(-1),{type:'treeOrbit',dx:0,dy:0,active:false,reset:false});
console.log('019 palm orbit: 20fps + fresh frames, sustained slow moves both directions, still/jitter, slanted OPEN, no-hand fallback, FIST/PINCH and abort PASS');
