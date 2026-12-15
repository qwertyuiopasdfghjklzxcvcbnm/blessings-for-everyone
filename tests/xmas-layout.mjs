import {chromium} from 'playwright';
import {readFile, mkdir,copyFile} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const sizes=[{width:1917,height:940},{width:390,height:844}];
function geometry(){
 const visible=[...document.querySelectorAll('canvas,svg')].map(e=>e.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
 return [innerWidth,innerHeight,document.documentElement.scrollWidth,...(visible?[visible.x,visible.y,visible.width,visible.height].map(Math.round):[])];
}
try{
for(const {id} of JSON.parse(await readFile('dist/xmas/templates.json','utf8'))){
 if(process.env.ONLY&&!process.env.ONLY.split(',').includes(id))continue;
 const p=await browser.newPage({viewport:sizes[0]});
 // Keep CSS dimensions intact but limit software WebGL load on the test host.
 if(['008'].includes(id))await p.addInitScript(()=>{
    Object.defineProperty(window,'devicePixelRatio',{value:0.5});
    if(window!==window.top || location.protocol==='file:'){
        window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),200);
        window.cancelAnimationFrame=clearTimeout;
    }
 });
 const errors=[];p.setDefaultTimeout(90000);
 p.on('pageerror',e=>errors.push(e.message.slice(0,100)));
 await p.goto(origin+'/xmas/#template='+id);
 await p.locator('#apply-template:enabled').waitFor();
 const [dl]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.click('#download-template')]);
 const file=resolve('verification','layout-'+id+'.html');
 await dl.saveAs(file);
 const checks=[];
 for(const size of sizes){
   await p.setViewportSize(size);
   await p.locator('#open-template-preview').evaluate(el=>el.click());
   const frame=p.locator('#large-preview-stage iframe:not([hidden])');
   const f=await (await frame.elementHandle()).contentFrame();
   await f.waitForSelector('canvas,svg',{state:'attached',timeout:60000});
   if(['008'].includes(id))await f.waitForFunction(()=>[...document.querySelectorAll('canvas')].some(c=>c.clientWidth===innerWidth && c.clientHeight===innerHeight),null,{timeout:60000});
   if(id==='005')assert(await f.evaluate(()=>document.querySelector('#music-player').getBoundingClientRect().right<=innerWidth));
   await p.waitForTimeout(700);
   const b=await frame.boundingBox();
   const g=await f.evaluate(geometry);
   checks.push(g);
   assert.deepEqual([b.x,b.y,b.width,b.height],[0,0,size.width,size.height]);
   assert.deepEqual(g.slice(0,2),[size.width,size.height]);
   await p.locator('#close-template-preview').evaluate(el=>el.click());
   await p.locator('#preview-stage iframe').waitFor({state:'attached',timeout:90000});
 }
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(file).href,{timeout:90000,waitUntil:'domcontentloaded'});
 await p.waitForSelector('canvas,svg',{state:'attached',timeout:60000});
 for(const size of sizes.slice().reverse()){
   await p.setViewportSize(size);
   if(['008'].includes(id))await p.waitForFunction(()=>[...document.querySelectorAll('canvas')].some(c=>c.clientWidth===innerWidth && c.clientHeight===innerHeight),null,{timeout:60000});
   if(id==='005')assert(await p.evaluate(()=>document.querySelector('#music-player').getBoundingClientRect().right<=innerWidth));
   await p.waitForTimeout(950);
   const actual=await p.evaluate(geometry),preview=checks.pop();
   console.log(id,JSON.stringify(preview),JSON.stringify(actual),errors);
   if(errors.length||actual.join()!=preview.join())process.exitCode=1;
 }
 await p.close();
}
}finally{await browser.close();server.close()}

