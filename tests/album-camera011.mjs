import {chromium} from 'playwright';
import {readFile, mkdir,copyFile} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
for(const path of ['/xmas/#preview=011','/xmas/#template=011','file']){
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 p.on('pageerror',e=>console.log('error',e.message.slice(0,110)));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,100))});
 try{
 await p.goto(path==='file'?pathToFileURL(resolve('dist/xmas/templates/011/standalone.html')).href:origin+path,{waitUntil:'domcontentloaded'});
 const target=path==='file'?p:p.frameLocator(path.includes('preview')?'#finished-preview iframe':'#template-preview');
 const inner=target.frameLocator('iframe[title="圣诞祝福"]'),btn=inner.locator('#gesture-button');
 await btn.waitFor({timeout:45000});
 console.log(path,await btn.boundingBox());
 await btn.tap();
 await inner.locator('#gesture-button[data-state="active"],#gesture-button[data-state="error"]').waitFor({timeout:35000});
 const v=inner.locator('#camera-feed');
 console.log(await btn.getAttribute('data-state'),await v.evaluate(v=>[v.videoWidth,v.videoHeight,v.srcObject?.active]),await inner.locator('#gesture-message').textContent());
 assert.equal(await btn.getAttribute('data-state'),'active');
 assert(await v.evaluate(v=>v.videoWidth>0&&v.srcObject?.active));
 await btn.tap();
 assert(await v.evaluate(v=>!v.srcObject?.active));
 console.log('stopped');
 }catch(e){console.log(e.message.slice(0,240));process.exitCode=1}
 finally{await p.close()}
}
}finally{await browser.close();server.close()}
