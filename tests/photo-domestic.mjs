import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
await mkdir('.build',{recursive:true});
try {
 for(const id of (process.env.ONLY||'011,019,002,005,007,008,tree').split(',')){
  const faults=new Set();
  async function open(url,offline){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(90000);
    await page.route(/^https?:/,route=>{
      const {origin:host,pathname}=new URL(route.request().url());
      if(!offline&&host===origin)return route.continue();
      faults.add(host+pathname);return route.abort();
    });
    page.on('response',r=>{if(r.status()>=400)faults.add(r.status()+' '+r.url().slice(0,120))});
    page.on('pageerror',e=>faults.add(e.message.slice(0,130)));
    await page.addInitScript(()=>{
      const loaded=window.decodedPhotos=new Set();
      document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)loaded.add(e.target.src)},true);
      const prop=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
      Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(src){
        this.addEventListener('load',()=>loaded.add(src),{once:true});
        prop.set.call(this,src);
      }});
    });
    if(offline)await page.context().setOffline(true);
    await page.goto(url,{waitUntil:'domcontentloaded'});
    return page;
  }
  async function verify(page,n,offline){
    const root=offline?page.mainFrame():await page.locator('#template-preview').elementHandle().then(e=>e.contentFrame());
    if(id==='tree'){
      await root.waitForFunction(n=>window.christmasDiagnostics?.().frames>1&&christmasDiagnostics().photoCount===n,n);
      return;
    }
    await root.waitForFunction(n=>window.__loveTemplateConfig?.initialPhotos?.length===n,n);
    const nested=id==='011'||id==='019';
    if(nested)await root.frameLocator('iframe[title="圣诞祝福"]').locator('canvas').first().waitFor({state:'attached'});
    const f=nested?await root.locator('iframe[title="圣诞祝福"]').elementHandle().then(e=>e.contentFrame()):root;
    await f.waitForFunction(({id,n})=>{
      const photos=id==='011'?window.templateData?.initialAlbum:id==='019'?window.templateData?.treeSlots:window.__loveTemplateConfig?.initialPhotos;
      return photos?.length===n&&photos.every(src=>window.decodedPhotos.has(src))&&[...document.querySelectorAll('canvas')].some(c=>c.width>0&&c.height>0);
    },{id,n});
  }
  let page,stage='empty';
  try {
    page=await open(origin+'/xmas/#template='+id,false);
    await page.locator('#download-template:enabled').waitFor();
    await verify(page,0,false);
    stage='upload';
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('#add-initial-photos')]);
    await chooser.setFiles(['src/xmas/previews/001.jpg','src/xmas/previews/002.jpg']);
    await page.waitForFunction(id=>{const w=document.querySelector('#template-preview').contentWindow;return (id==='tree'?w.christmasDiagnostics?.().photoCount:w.__loveTemplateConfig?.initialPhotos?.length)===2},id);
    await verify(page,2,false);
    stage='download';
    const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#download-template')]);
    assert(dl.suggestedFilename().endsWith('.html'));
    const file=resolve('.build/cn-photo-'+id+'.html');
    await dl.saveAs(file);
    await page.close();
    stage='offline';
    page=await open(pathToFileURL(file).href,true);
    await verify(page,2,true);
    await page.waitForTimeout(1200);
    assert.deepEqual([...faults],[]);
    console.log('PASS',id,'0 -> 2 -> offline HTML 2');
  } catch(e) {
    process.exitCode=1; console.log('FAIL',id,stage,e.message.slice(0,180),[...faults].slice(0,4));
    for(const f of page?.frames()||[])console.log(await f.evaluate(()=>[document.querySelectorAll('canvas').length,window.decodedPhotos?.size,window.templateData?.treeSlots?.length,window.templateData?.initialAlbum?.length,document.body.innerText.slice(0,48)]).catch(()=>null));
  } finally {await page?.close()}
 }
}finally{await browser.close();server.close()}
