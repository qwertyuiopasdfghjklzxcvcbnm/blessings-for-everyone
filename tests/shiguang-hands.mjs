// node tests/shiguang-hands.mjs | node tests/shiguang-hands.mjs --main
// Only replace the camera feed and model results. Exercise the actual adapter,
// worker transport, gesture classifier, hold timer and rendered shape controls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {browser,server,origin} from './finished-preview.mjs';

function landmarks(count) {
    const points=[[0,0],[-24,20],[-32,38],[-21,55],[-5,62]];
    for (let i=0;i<4;i++){
        const x=i*20-30, y=[72,78,74,66][i];
        points.push([x,y],...[1,2,3].map(n=>i<count
            ? [x+n*(i-1),y+n*23]
            : [x,y+[12,-4,-22][n-1],[-21,-31,-18][n-1]]));
    }
    return points.map(([x,y,z=0])=>({x:x/1000,y:-y/1000,z:z/1000}));
}
// Thumb and index touch in front of the palm, with the other fingers curled.
// Vary the depth error independently of the projected fingertip distance.
function leftHand(pose) {
    const pts=landmarks(0);
    const p=(x,y,z)=>({x:x/1000,y:-y/1000,z:z/1000});
    if(pose==='fist') pts[4]=p(-25,51,-19);
    else {
        pts[6]=p(-30,96,-12);
        pts[7]=p(-30,90,-30);
        pts[8]=p(-30,74,-30);
        pts[4]=pose==='apart'?p(-72,54,-31)
            :pose==='depth'?p(-37,74,-55):p(-37,74,-31);
    }
    return pts;
}
const main=process.argv.includes('--main');
const fake=`
let count=1;
const landmarks=${landmarks},leftHand=${leftHand};
new BroadcastChannel('test-027').onmessage=e=>{count=e.data};
const FilesetResolver={forVisionTasks:async path=>({wasmBinaryPath:path+'/vision_wasm_internal.wasm'})};
const Detector={createFromOptions:async()=>({
    detectForVideo(){
        const left=typeof count==='string';
        const pts=left?leftHand(count):landmarks(count);
        return {worldLandmarks:[pts],landmarks:[pts.map(p=>({x:.5+p.x*3,y:.8+p.y*3,z:p.z}))],
            handednesses:[[{categoryName:left?'Right':'Left',score:.99,index:0}]]};
    },close(){}
})};`;
try {
    const adapter=await readFile('src/xmas/shiguang/vision.js','utf8');
    const p=await browser.newPage({viewport:{width:640,height:480}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/027/vision.js*',route=>route.fulfill({contentType:'text/javascript',
        body:adapter.replace(/import .* from '@mediapipe\/tasks-vision';/,()=>fake)}));
    await p.addInitScript(main=>{
        if(main) window.Worker=undefined;
        localStorage.setItem('blessings:welcome:2026-12-v1','shown');
        window.channel=new BroadcastChannel('test-027');
        window.steps=[];
        window.edges=[];
        addEventListener('hand-frame',({detail})=>{if(detail.photoEdge) edges.push(detail.photoEdge)});
        new MutationObserver(()=>{
            const progress=document.querySelector('#sg-progress:not([hidden]) progress[value]');
            if(progress) steps.push(progress.value);
        }).observe(document,{subtree:true,childList:true});
        navigator.mediaDevices.getUserMedia=async()=>{
            const camera=document.createElement('canvas');
            camera.width=320;camera.height=240;
            const ctx=camera.getContext('2d');
            setInterval(()=>ctx.fillRect(0,0,320,240),66);
            return camera.captureStream(15);
        };
    },main);
    await p.goto(origin+'/xmas/templates/027/');
    await p.locator('#loading').waitFor({state:'hidden'});
    await p.click('[data-shape=cloud]');
    await p.click('#start');
    for(const [i,shape] of ['tree','cloud','ring','heart'].entries()){
        await p.evaluate(n=>channel.postMessage(n),i+1);
        try{await p.locator('[data-shape='+shape+'].selected').waitFor({timeout:22000})}
        finally{console.log(i+1,shape,await p.locator('#connection').textContent(),errors)}
    }
    assert(await p.evaluate(()=>steps.some(n=>n>0&&n<100)&&steps.includes(100)));
    assert(await p.locator('#sg-progress').isHidden());
    assert.equal(await p.inputValue('#threshold'),'0.36');
    await p.locator('body[data-photo-count="7"]').waitFor({state:'attached'});
    const pose=name=>p.evaluate(n=>channel.postMessage(n),name);
    const photo=p.locator('#photo-dialog');
    await pose('fist');
    await p.waitForTimeout(900);
    assert(!await photo.evaluate(el=>el.open),'a closed fist is not a pinch');
    await p.evaluate(()=>edges.length=0);
    for(const [i,gesture] of ['pinch','depth','pinch'].entries()){
        await pose(gesture);
        try {await photo.waitFor({state:'visible',timeout:4500})}
        finally {console.log(gesture,(await p.locator('#device').textContent()).split(' · ').pop(),await p.locator('#ratio').textContent(),await p.evaluate(()=>edges))}
        await p.waitForTimeout(600);
        assert.equal((await p.locator('#photo-index').textContent()).trim(),(i+1)+' / 7');
        await pose('apart');
        await photo.waitFor({state:'hidden',timeout:4500});
    }
    assert.deepEqual(await p.evaluate(()=>edges),Array(3).fill(['press','release']).flat());
    console.log('PASS left-hand pinch, hold, release, next photo');
    await p.click('#stop');
    assert.deepEqual(errors,[]);
    console.log('PASS',main?'main':'worker','1-4 and model progress');
} finally {await browser.close();server.close()}
