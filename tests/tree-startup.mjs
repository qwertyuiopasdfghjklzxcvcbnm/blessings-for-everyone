import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
await mkdir('verification',{recursive:true});
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try{
 const publicURL=process.env.CAMERA_ORIGIN;
 let attempts=0;
 const p=await browser.newPage({viewport:{width:1440,height:860},permissions:['clipboard-write','clipboard-read']});
 p.setDefaultTimeout(60000);
 p.on('pageerror',e=>console.error(e.message.slice(0,110)));
 p.on('requestfailed',r=>console.log('network',r.url().slice(-74),r.failure()?.errorText));
 if(!publicURL){
    await p.route('**/assets/environment.hdr',r=>r.abort());
    await p.route('**/assets/tree-preview-2.jpg',r=>r.abort());
    await p.route('**/preview.js*',r=>attempts++===0?r.abort():r.continue());
 }
 const start=Date.now();
 await p.goto((publicURL||origin)+'/xmas/#preview=tree',{waitUntil:'domcontentloaded'});
 const f=p.frameLocator('#finished-preview iframe');
 await f.locator('#loader').waitFor({state:'attached'});
 await f.locator('#loader').waitFor({state:'hidden'});
 const frame=p.frames().find(f=>f.url().includes('/christmas/preview.html'));
 const state=await frame.evaluate(()=>window.christmasDiagnostics());
 console.log('FIRST FRAME',Date.now()-start, state.frames,frame.url(), await frame.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('preview.js')).map(r=>[r.nextHopProtocol,r.transferSize])));
 assert(state.frames>=2);
 if(!publicURL)assert.equal(attempts,2,'first request must be retried');
 // A clean checkout has no personal demo images.
 const photos=await frame.evaluate(()=>document.body.dataset.demoPhotos?.split(',').filter(Boolean)||[]);
 const expected=photos.filter(src=>publicURL||!src.endsWith('/tree-preview-2.jpg')).length;
 await frame.waitForFunction(n=>window.christmasDiagnostics().photoCount===n,expected);
 console.log('PHOTOS',await frame.evaluate(()=>window.christmasDiagnostics().photoCount));
 await p.screenshot({path:'verification/first-tree-'+(publicURL?'online':'fallback')+'.png',timeout:10000});
 await p.goto(publicURL||origin,{waitUntil:'domcontentloaded'});
 await p.locator('#copy-group').click();
 await p.waitForFunction(()=>document.querySelector('#copy-result').textContent.includes('已复制'));
 assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'1081660907');
 console.log('COPY QQ PASS');
}finally{await browser.close();server.close()}
