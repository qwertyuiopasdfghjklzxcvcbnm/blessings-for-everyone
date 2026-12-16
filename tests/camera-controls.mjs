import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const publicURL=process.env.CAMERA_ORIGIN;
const modes=process.env.CAMERA_MODES?.split(',')||['preview','template'];
await mkdir('verification',{recursive:true});
let failed=0;
try{
for(const id of (process.env.ONLY||'tree,002,005,007,008,011,019').split(',')){
 for(const mode of modes){
 const desktop=process.env.CAMERA_DESKTOP==='1';
 const p=await browser.newPage({viewport:desktop?{width:1280,height:720}:{width:390,height:844},isMobile:!desktop,hasTouch:!desktop,permissions:['camera']});
 p.setDefaultTimeout(publicURL?200000:90000);
 const errors=[],external=new Set();
 // Refuse all third-party runtime dependencies, even if the browser has cached them.
 await p.route(/^https?:/,route=>{
    const url=new URL(route.request().url());
    if(mode!=='file'&&url.origin===(publicURL||origin))return route.continue();
    external.add(url.origin+url.pathname.slice(0,100));
    return route.abort();
 });
 if(mode==='file')await p.context().setOffline(true);
 if(process.env.TRACE_CAMERA)p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(id,m.text().slice(0,135))});
 p.on('requestfailed',r=>{if(!r.url().startsWith('data:'))errors.push(r.url().slice(-65)+' '+r.failure()?.errorText)});
 p.on('console',m=>{if(m.text().includes('gesture camera:'))errors.push(m.text().slice(0,125))});
 p.on('pageerror',e=>errors.push(e.message.slice(0,105)));
 p.on('response',r=>{if(r.status()>=400 && !r.url().includes('favicon'))errors.push(r.status()+':'+r.url().slice(0,100))});
 try{
 const url=mode==='file'?pathToFileURL(resolve(id==='tree'?'dist/christmas/standalone.html':'dist/xmas/templates/'+id+'/standalone.html')).href:(publicURL||origin)+'/xmas/#'+mode+'='+id;
 const recover=['002','007'].includes(id)&&mode!=='file'&&process.env.CAMERA_RECOVERY==='1';
 let blocked=0;
 if(recover)await p.route(id==='007'?'**/hand_landmarker.task':'**/gesture_recognizer.task',route=>{
    if(blocked<2){blocked++;return route.abort()}
    return route.continue();
 });
 await p.goto(url,{waitUntil:'domcontentloaded'});
 if(mode==='template')await p.locator('#template-preview').evaluate(el=>el.scrollIntoView({block:'center'}));
 let f=mode==='file'?p:p.frameLocator(mode==='preview'?'#finished-preview iframe':'#template-preview');
 if(id==='011')f=f.frameLocator('iframe[title="圣诞祝福"]');
 if(id==='008'){const start=f.locator('#start-music-btn');await start.waitFor({state:'attached'});if(await start.isVisible())await start.click({timeout:8000}).catch(()=>{});}
 const b=f.locator(({tree:'#btn-camera','007':'#btnGesture','011':'#gesture-button'})[id]||'#gesture-camera button[aria-pressed]');
 if(id==='002')await f.locator('button[onclick*="startWithGesture"]').click();
 else await b.click();
 const v=f.locator(({tree:'#camera-container video','007':'#cam','011':'#camera-feed'})[id]||'#gesture-camera video');
 const active=({tree:'#camera-container[data-phase="active"]','007':'#camWrap.on','011':'#gesture-button[data-state=active]'})[id]||'#gesture-camera[data-state=active]';
 if(id==='002'){
    await f.locator('#gesture-camera video:not([hidden])').waitFor({state:'visible',timeout:15000});
    await v.evaluate(video=>video.play());
    const stream=await v.evaluate(v=>[v.videoWidth,v.videoHeight,v.srcObject?.id]);
    assert(stream[0]>0&&stream[1]>0&&stream[2]);
    console.log('CAMERA',id,mode,stream.slice(0,2));
    if(recover){
        await f.locator('#gesture-camera[data-state="preview"]').waitFor({state:'attached'});
        assert.equal(blocked,2);
        assert(await v.evaluate(v=>v.srcObject.active&&!v.paused));
        await f.locator('#retry-gesture').click();
    }
    await f.locator('#gesture-camera[data-state="active"],#gesture-camera[data-state="preview"],#gesture-camera[data-state="off"]').waitFor({state:'attached'});
    assert.equal(await f.locator('#gesture-camera').getAttribute('data-state'),'active',await f.locator('#gesture-camera div').textContent());
    await f.locator('#webcam[data-inference="ok"]').waitFor({state:'attached',timeout:15000});
    assert.equal(await v.evaluate(v=>v.srcObject.id),stream[2]);
    console.log('INFERENCE',id,mode,recover?'same stream after retry':'');
 }else if(id==='007'){
    await f.locator('#camWrap.on').waitFor({timeout:15000});
    const first=await v.evaluate(v=>[v.videoWidth,v.videoHeight,v.srcObject?.id]);
    assert(first[0]>0&&first[1]>0&&first[2]);
    console.log('LIVE 007',mode,first.slice(0,2));
    if(recover){
        await f.locator('#retryGesture').waitFor();
        assert.equal(blocked,2);
        assert(await v.evaluate(v=>v.srcObject.active&&!v.paused));
        await f.locator('#retryGesture').click();
    }
    await f.locator('#camWrap[data-state="active"],#camWrap[data-state="preview"]').waitFor({state:'attached'});
    const state=await v.evaluate(()=>window.__xmas.gesture());
    assert(state.enabled&&!state.loading&&!state.error,JSON.stringify(state));
    assert.equal(await v.evaluate(v=>v.srcObject.id),first[2]);
    console.log('INFERENCE 007',mode,recover?'same stream after retry':'');
 }else if(id==='tree'){
    await v.evaluate(()=>new Promise((ok,fail)=>{
        const start=performance.now();
        const t=setInterval(()=>{
            if(window.christmasDiagnostics?.().inferenceCount>0){clearInterval(t);ok()}
            else if(performance.now()-start>90000){clearInterval(t);fail(Error('no recognition'))}
        },150);
    }));
 }else await f.locator(active).waitFor({state:'attached'});
 await v.evaluate(v=>new Promise((done,fail)=>{let n=0;const t=setInterval(()=>{if(v.srcObject?.active&&v.videoWidth&&v.currentTime>0){clearInterval(t);done()}else if(++n>180){clearInterval(t);fail(Error('no live video'))}},100)}));
 const live=await v.evaluate(v=>[v.videoWidth,v.videoHeight,v.currentTime]);
 const box=await (id==='007'?f.locator('#camCanvas'):v).boundingBox();
 assert(box&&box.width>0&&box.height>0);
 await b.click();
 await p.waitForTimeout(500);
 assert(await v.evaluate(v=>!v.srcObject?.active));
 assert.deepEqual([...external],[]);
 console.log('PASS',id,mode,live,'stopped',errors.slice(0,3));
 }catch(e){failed++; console.log('FAIL',id,mode,e.message.slice(0,1050),errors.slice(0,5)); await p.screenshot({path:'verification/camera-'+id+'-'+mode+'.png',timeout:3000}).catch(()=>{});}
 finally{await p.close()}
 }
}
}finally{await browser.close();server.close()}
if(failed)process.exitCode=1;
