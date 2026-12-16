import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=process.env.MOBILE_ORIGIN||'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
const page=await browser.newPage({viewport:{width:402,height:764},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0'});
page.on('pageerror',e=>errors.push(e.message.slice(0,140)));
page.setDefaultTimeout(85000);
await page.addInitScript(()=>{
 if(self!==top)return;
 window.hiddenBars=76;
 Object.defineProperty(visualViewport,'height',{get:()=>innerHeight-window.hiddenBars});
});
const pause=()=>page.waitForTimeout(350);
const lift=()=>page.evaluate(()=>parseFloat(document.documentElement.style.getPropertyValue('--gift-gap')));
async function check(selector,threshold=0){
 const node=typeof selector==='string'?page.locator(selector):selector;
 await node.first().waitFor();
 let box=await node.first().boundingBox();
 const h=await page.evaluate(()=>visualViewport.height);
 // WebGL in a separate renderer can commit a resized frame after the parent.
 for(let i=0;i<30 && box.y+box.height>h-threshold+1;i++){await page.waitForTimeout(150);box=await node.first().boundingBox()}
 assert(box.y>=-1&&box.height>0&&box.y+box.height<=h-threshold+1,JSON.stringify({selector:String(node),box,h,threshold}));
}
async function resizeBars(h){
 await page.evaluate(n=>{window.hiddenBars=n;visualViewport.dispatchEvent(new Event('resize'))},h);
 await page.waitForFunction(()=>parseFloat(document.documentElement.style.getPropertyValue('--gift-height'))===Math.floor(visualViewport.height));
 await pause();
}
async function drag(by,x=25,y=405){
 const client=await page.context().newCDPSession(page);
 const point=d=>({x,y:y-d});
 const send=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 await send('touchStart',[point(0)]);
 await send('touchMove',[point(by/2)]);
 await send('touchMove',[point(by)]);
 await send('touchEnd',[]);
 await client.detach();await pause();
}
async function exportGift(button,id){
 const [dl]=await Promise.all([page.waitForEvent('download'),page.locator(button).click()]);
 const dest=resolve('.build/fit-'+id+'.html');
 await dl.saveAs(dest);
 await page.context().setOffline(true);
 await page.goto(pathToFileURL(dest).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!document.documentElement.dataset.giftFit);
 console.log('saved',id,await page.evaluate(()=>document.documentElement.dataset.giftFit));
}
try{
 await page.goto(origin+'/xmas/#preview=tree',{waitUntil:'domcontentloaded'});
 const frame=page.locator('#finished-preview iframe');
 const controls=page.frameLocator('#finished-preview iframe').locator('#touch-controls');
 await check(controls);await check(frame);
 await page.waitForTimeout(1100);
 await page.screenshot({path:'verification/phone-tree.png'});
 assert.equal(await page.locator('#gift-height-grip').count(),0);
 await drag(68,201,443);assert.equal(await lift(),0,'center still rotates scene');
 await drag(74);await check(frame,72);await check(controls,72);
 await drag(-74,100,648);await check(frame);
 assert.equal(await lift(),0);
 await resizeBars(112);await check(controls);
 await resizeBars(0);await check(controls);
 await page.setViewportSize({width:844,height:390});await resizeBars(40);await check(controls);
 console.log('PASS finished tree, blank swipe + center rotation isolation, visual-only resize, landscape');
 if(!process.env.MOBILE_ORIGIN){
 await page.setViewportSize({width:390,height:754});await resizeBars(76);
 await page.locator('#use-template').click();
 await page.locator('#download-template:enabled').waitFor();
 await page.locator('#open-template-preview').click();
 await check('#large-preview-stage iframe:not([hidden])');
 await page.frameLocator('#large-preview-stage iframe:not([hidden])').locator('#touch-controls').waitFor();await drag(88);await check('#large-preview-stage iframe:not([hidden])',86);
 await page.locator('#close-template-preview').click();
 await page.locator('#preview-stage iframe').waitFor();
 await exportGift('#download-template','tree');
 await check('#touch-controls');
 await drag(88);await check('#touch-controls',86);
 await page.context().setOffline(false);
 console.log('PASS editor + full + offline tree');
 await page.goto(origin+'/popup/');
 await page.locator('#preview-fullscreen').click();await check('#full-gift-preview');
 const popup=page.frameLocator('#full-gift-preview');await popup.locator('#toggle').click(); await popup.locator('#clear').click();await drag(88);await check('#full-gift-preview',87);
 await page.locator('#close-full-preview').click();
 await exportGift('button[type=submit]','popup');await check('.gift-tools');
 await page.locator('#toggle').click();await page.locator('#clear').click();await drag(88);await check('.gift-tools',87);
 await page.context().setOffline(false);
 console.log('PASS popup preview + export');
 for(const id of ['001','019']){
    await page.goto(origin+'/xmas/#template='+id,{waitUntil:'domcontentloaded'});
    await exportGift('#download-template:enabled',id);
    await page.waitForTimeout(1700);await drag(88);
    assert((await lift())>82,'expected raised '+id+' got '+await lift());
    if(id==='019')await check('body>iframe',87);
    else assert.notEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).transform),'none');
    await drag(-110);assert.equal(await lift(),0);
    await page.context().setOffline(false);
 }
 // Geometry sweep isolates the shared viewer from the cost of starting 25 GPU scenes.
 await page.route('**/xmas/templates/*/index.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>frame size</body>'}));
 const list=JSON.parse(await readFile('dist/xmas/templates.json','utf8'));
 for(const {id} of list){
   await page.goto(origin+'/xmas/#preview='+id,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(id=>document.querySelector('#use-template')?.hash==='#template='+id,id);
   await check(frame);
   await frame.evaluate(el=>el.contentDocument?.readyState);await page.waitForTimeout(180);await drag(88);
   await check(frame,87);
 }
 console.log('PASS',list.length,'additional finished frame layouts');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}