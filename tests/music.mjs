import {chromium} from 'playwright';
import {readFile, mkdir,copyFile} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1600,height:1200}});
 page.on('pageerror',e=>console.log(e.message));
 await page.goto(origin+'/xmas/#template=008');
 const audio=page.frameLocator('#template-preview').locator('#background-music');
 await audio.evaluate(a=>a.play());
 await page.click('#open-template-preview');
 const frame=page.frameLocator('#large-preview-stage iframe:not([hidden])');
 const before=await frame.locator('#volume-slider').inputValue();
 await frame.locator('#mute-btn').evaluate(el=>{
    window.sceneEvents=[];
    for(const type of ['mousedown','mouseup'])window.addEventListener(type,()=>window.sceneEvents.push(type));
 });
 await frame.locator('#mute-btn').click();
 assert.equal(await frame.locator('#volume-slider').inputValue(),before);
 assert.deepEqual(await frame.locator('#mute-btn').evaluate(()=>window.sceneEvents),[]);
 const events=await frame.locator('#volume-slider').evaluate(el=>{
    for(const button of [0,2]){
        for(const [type,x] of [['mousedown',20],['mousemove',50],['mouseup',50]]){
            el.dispatchEvent(new MouseEvent(type,{bubbles:true,button,clientX:x,clientY:x}));
        }
    }
    return window.sceneEvents;
 });
 assert.deepEqual(events,['mousedown','mouseup','mousedown','mouseup']);
 await page.waitForTimeout(3000);
 const state=()=>page.evaluate(()=>Array.from(document.querySelectorAll('iframe')).flatMap(f=>Array.from(f.contentDocument.querySelectorAll('audio'),a=>[a.muted,a.paused])).flat());
 console.log(await state());
 assert.deepEqual(await state(),[true,false]);
 await frame.locator('#play-pause-btn').click();
 assert.deepEqual(await state(),[true,true]);
 await page.click('#close-template-preview');
 await page.waitForTimeout(500);
 assert.deepEqual(await state(),[true,true]);
 await page.frameLocator('#template-preview').locator('#mute-btn').evaluate(el=>el.click());
 assert.deepEqual(await state(),[false,true]);
 const result=await audio.evaluate(a=>{
    const d=a.ownerDocument,slider=d.querySelector('#volume-slider');
    const snapshot=()=>[a.paused,a.muted,slider.value,d.querySelector('#music-status').textContent];
    function change(v){slider.value=v;slider.dispatchEvent(new a.ownerDocument.defaultView.Event('input'))}
    const states=[];
    change(0);states.push(snapshot());change(37);
    d.querySelector('#mute-btn').click();states.push(snapshot());
    change(62);states.push(snapshot());d.querySelector('#mute-btn').click();
    a.dispatchEvent(new a.ownerDocument.defaultView.Event('canplaythrough'));states.push(snapshot());
    return states;
 });
 console.log(result);
 assert.deepEqual(result,[[true,false,'0','已暂停 · 0%'],[true,true,'37','已暂停 · 静音'],[true,true,'62','已暂停 · 静音'],[true,false,'62','已暂停 · 62%']]);
 console.log('PASS');
}finally{await browser.close();server.close()}


