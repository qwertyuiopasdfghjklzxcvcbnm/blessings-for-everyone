import {chromium} from 'playwright';
import {readFile, mkdir,copyFile} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-fake-device-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const mode of ['granted','pending','denied']){
  const page=await browser.newPage({permissions:['camera']});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  if(mode!=='granted')await page.addInitScript(mode=>{
    navigator.mediaDevices.getUserMedia=()=>mode==='pending'?new Promise(()=>{}):Promise.reject(Error('denied'));
  },mode);
  await page.goto(origin+'/xmas/#template=005');
  if(mode==='granted')await page.click('#preview-original');
  const f=page.frameLocator('#template-preview');
  await f.locator('#output_canvas').waitFor();
  await f.locator('#camera-toggle').click();
  await f.locator('#loading').waitFor({state:'hidden',timeout:15000});
  const state=()=>f.locator('#output_canvas').evaluate(()=>[isLoaded,currentState===STATE.GALLERY,frameTick,!!videoElement.srcObject]);
  if(mode==='granted')await f.locator('#gesture-camera[data-state=active]').waitFor({timeout:30000});
  if(mode==='pending')await f.locator('#skip-camera').click();
  console.log(mode,await state(),errors);
  if(mode==='granted'){
    assert((await state())[3]);
    await f.locator('#skip-camera').click({timeout:30000});
  }
  const before=await state();
  await page.waitForTimeout(1300);
  const after=await state();
  assert(after[0]&&after[1]&&!after[3]&&after[2]>before[2]);
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close();server.close()}

