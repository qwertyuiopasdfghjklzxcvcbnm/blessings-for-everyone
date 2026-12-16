import { chromium } from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=(process.env.BASE_URL||'http://127.0.0.1:'+server.address().port).replace(/\/+$/,'');
const browser=await chromium.launch({executablePath:resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'),args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
for(const width of (process.env.WIDTH||'1280,390').split(',').map(Number))for(const mode of (process.env.MODE||'preview,trial').split(',')){
const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',ignoreHTTPSErrors:true});
page.setDefaultTimeout(40000);
await page.addInitScript(()=>{if(window===top)localStorage.setItem('blessings:welcome:2026-12-v1','shown')});
if(process.env.ISOLATED==='1')await page.route(/\/templates\/011\/index\.html(?:\?.*)?$/,r=>r.fulfill({path:resolve('.build/hybrid011/dist/xmas/templates/011/index.html'),contentType:'text/html'}));
await page.goto(base+'/xmas/#'+(mode==='preview'?'preview':'template')+'=011',{waitUntil:'domcontentloaded'});
if(mode==='trial'){ await page.locator('#download-template:enabled').waitFor(); const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('#add-initial-photos')]); await chooser.setFiles(['src/xmas/previews/001.jpg','src/xmas/previews/002.jpg']); }
const inner=page.frameLocator(mode==='preview'?'#finished-preview iframe':'#template-preview').frameLocator('iframe');
await inner.locator('#stage[data-live]').waitFor({state:'attached'});
await inner.locator('#prints .print').nth(1).waitFor({state:'attached'});
const button=inner.locator('#gesture-button'), video=inner.locator('#camera-feed'), shape=inner.locator('#shape-button');
assert.equal(await video.evaluate(v=>v.srcObject),null);
await video.evaluate(()=>{
 window.pose='open';
 window.Hands=class {
  setOptions(){}
  onResults(fn){this.fn=fn}
  initialize(){}
  close(){}
  async send(){
   const p=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
   p[9].y=.4;
   if(window.pose==='fist')p[4].x=.51;
   else{
    p[9].y=.4;p[4].x=.37;
    for(const i of [8,12,16,20])p[i].y=.25;
   }
   this.fn({multiHandLandmarks:window.pose?[p]:[]});
  }
 };
});
if(process.env.PRIVACY==='1'){
 await video.evaluate(()=>{
  const media=navigator.mediaDevices;
  window.originalGetUserMedia=media.getUserMedia;
  media.getUserMedia=()=>Promise.reject(new DOMException('Denied in test','NotAllowedError'));
 });
 await button.click();
 await inner.locator('#gesture-button[data-state=error]').waitFor();
 assert.equal(await video.evaluate(v=>v.srcObject),null);
 await inner.locator('#album-photos-button').click();
 await inner.locator('#prints .print').first().click();
 await inner.locator('#photo-viewer[open][data-mode=manual]').waitFor();
 await inner.locator('#viewer-close').click();
 await inner.locator('#album-photos-button').click();
 await video.evaluate(()=>{navigator.mediaDevices.getUserMedia=window.originalGetUserMedia;});
 console.log(mode,width,'permission denied: mouse viewing passed');
}
await button.click();
await inner.locator('#gesture-button[data-state=active]').waitFor();
await inner.locator('#shape-button[data-shape=nebula]').waitFor({state:'attached'});

if(process.env.CANVAS==='1'){
 const canvas=inner.locator('#canvas-mount canvas');
 await canvas.scrollIntoViewIfNeeded();
 const hit=await canvas.evaluate(async el=>{
  const r=el.getBoundingClientRect();
  for(let y=.24;y<.77;y+=.04)for(let x=.24;x<.77;x+=.04){
   el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:r.x+r.width*x,clientY:r.y+r.height*y}));
   await new Promise(requestAnimationFrame);
   if(el.hasAttribute('data-hover'))return {x:r.width*x,y:r.height*y};
  }
 });
 assert(hit,'A tree photo must be pickable with the camera on');
 await canvas.click({position:hit});
 await inner.locator('#photo-viewer[open][data-mode=manual]').waitFor();
 assert(await video.evaluate(v=>v.srcObject?.active));
 console.log(mode,width,'3D canvas photo click passed');
}else{
 await inner.locator('#album-photos-button').click();
 await inner.locator('#prints .print').first().click();
}
const viewer=inner.locator('#photo-viewer[open][data-mode=manual]');
await viewer.waitFor();
assert(await video.evaluate(v=>v.srcObject?.active));
await video.evaluate(()=>window.pose='fist');
await inner.locator('#shape-button[data-shape=tree]').waitFor({state:'attached'});
await video.evaluate(()=>window.pose=null);
await page.waitForTimeout(350);
assert(await viewer.isVisible());
const next=inner.locator('#viewer-next'),previous=inner.locator('#viewer-previous');
if(await next.isEnabled()){await next.click();await viewer.press('ArrowLeft');}
else {await previous.click();await viewer.press('ArrowRight');}
await inner.locator('#viewer-close').click();
assert(await video.evaluate(v=>v.srcObject?.active));
if(process.env.CANVAS!=='1')await inner.locator('#album-photos-button').click();
await video.evaluate(()=>window.pose='open');
await inner.locator('#shape-button[data-shape=nebula]').waitFor({state:'attached'});
await button.click();
assert.equal(await video.evaluate(v=>v.srcObject),null);
if(process.env.PRIVACY==='1'){
 await button.click();
 await inner.locator('#gesture-button[data-state=active]').waitFor();
 await video.evaluate(v=>{window.top.savedCameraTrack=v.srcObject.getVideoTracks()[0];});
 assert.equal(await page.evaluate(()=>savedCameraTrack.readyState),'live');
 await page.evaluate(()=>{location.hash='';});
 await page.waitForFunction(()=>window.savedCameraTrack?.readyState==='ended');
 console.log(mode,width,'leaving 011: camera track ended');
}
console.log(mode,width,'passed');
await page.close();
}
}finally{await browser.close();server.close()}
