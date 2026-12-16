import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const s=createSiteServer(resolve('dist'));await new Promise(r=>s.listen(0,'127.0.0.1',r));
const origin=process.env.SHOT_ORIGIN||'http://127.0.0.1:'+s.address().port;
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const id of process.argv.slice(2)){
const p=await b.newPage({viewport:{width:800,height:662}});
p.setDefaultTimeout(90000);
p.on('pageerror',e=>console.log(id,e.message.slice(0,90)));
try{
await p.goto(origin+'/xmas/#preview='+id,{waitUntil:'domcontentloaded'});
const el=p.locator('#finished-preview iframe');const f=await (await el.elementHandle()).contentFrame();
await f.waitForLoadState('domcontentloaded');
if(id==='002')await f.getByText('直接用按钮',{exact:true}).click();
if(id==='008')await f.locator('#loader').waitFor({state:'hidden'});
let inner=f;
if(['019','011'].includes(id))inner=await (await f.locator('iframe').elementHandle()).contentFrame();
await inner.locator('canvas').first().waitFor({state:'attached'});
await p.waitForTimeout(id==='005'?12000:5500);
if(id==='007'){
const get=()=>f.evaluate(()=>[window.__xmas.state.rot,window.__xmas.project().m,window.__xmas.project().unit]);
const a=await get();await p.mouse.move(400,300);await p.mouse.down();await p.mouse.move(588,320,{steps:8});await p.mouse.up();await p.waitForTimeout(650);const z=await get();console.log('drag',a,z);assert(Math.abs(z[0]-a[0])>.75&&z[1]<.1);
}
console.log(id,await inner.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>[c.clientWidth,c.clientHeight]).slice(0,5)),(await inner.locator('body').innerText()).slice(0,80));
await el.screenshot({path:'verification/demo-'+id+'.jpg',quality:89,timeout:25000});
if(id==='019'||id==='007'){
 await p.setViewportSize(id==='019'?{width:1910,height:944}:{width:731,height:933});await p.waitForTimeout(3000);
 console.log('actual',id,await inner.evaluate(()=>[innerHeight,document.querySelector('canvas').clientHeight]));
 await el.screenshot({path:'verification/real-'+id+'.jpg',quality:78});
}
}catch(e){console.log('FAIL',id,e.message.slice(0,220));process.exitCode=1}finally{await p.close()}
}}finally{await b.close();s.close()}