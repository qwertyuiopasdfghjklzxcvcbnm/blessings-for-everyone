import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import {mkdir,access} from 'node:fs/promises';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let executablePath=process.env.CHROME_PATH;
if(!executablePath && process.platform==='win32'){
    const exe=resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe');
    try {await access(exe); executablePath=exe;} catch {}
}
const browser=await chromium.launch({executablePath,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const out=resolve('verification/finished-trees');
await mkdir(out,{recursive:true});
async function open(id,viewport,mobile=false,observe=null){
    const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
    p.setDefaultTimeout(45000);
    const faults=[];
    p.on('pageerror',e=>faults.push(e.message.slice(0,140)));
    p.on('response',r=>{if(r.status()>=400) faults.push(r.status()+' '+r.url().slice(0,150))});
    await p.route(/^https?:/,route=>{
        if(new URL(route.request().url()).origin===origin)return route.continue();
        faults.push('external '+route.request().url().slice(0,100));return route.abort();
    });
    if(observe)await p.addInitScript(observe);
    await p.goto(origin+'/xmas/#preview='+id,{waitUntil:'domcontentloaded'});
    await p.locator('#finished-preview').waitFor();
    if(await p.locator('#site-welcome[open]').count())await p.locator('.site-welcome-close').click();
    const el=p.locator('#finished-preview iframe');
    const f=await (await el.elementHandle()).contentFrame();
    await f.waitForLoadState('domcontentloaded');
    if(id==='002')await f.getByText('直接用按钮',{exact:true}).click();
    if(id==='008')await f.locator('#loader').waitFor({state:'hidden'});
    const inner=['019','011'].includes(id)?await (await f.locator('iframe').elementHandle()).contentFrame():f;
    await inner.locator('canvas').first().waitFor({state:'attached'});
    return {p,f,el,inner,faults};
}
export {open,browser,server,origin,out};
