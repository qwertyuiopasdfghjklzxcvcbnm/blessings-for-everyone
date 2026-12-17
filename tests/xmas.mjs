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
const pics=process.argv.includes('--previews');
try{
const entries=JSON.parse(await readFile('dist/xmas/templates.json','utf8'));
await mkdir('dist/xmas/previews',{recursive:true});
for(const {id,h5} of entries){
 if(process.env.ONLY&&!process.env.ONLY.split(',').includes(id))continue;
 const p=await browser.newPage({viewport:{width:960,height:720}});

 await p.addLocatorHandler(p.locator('#site-welcome[open]'),d=>d.locator('.site-welcome-close').click());
 const errors=new Set();
 p.on('pageerror',e=>errors.add(e.message.slice(0,125)));
 p.on('response',r=>{if(r.status()>=400)errors.add(r.url().slice(0,140))});
 await p.route('**/*',r=>{const url=r.request().url();if(!h5 && /^https?:/.test(url)&&!url.startsWith(origin+'/')){errors.add(url.slice(0,100));return r.abort()}return r.continue()});
 if(pics){
  if(['002','008'].includes(id))await p.addInitScript(()=>{window.__loveTemplateConfig={initialPhotos:[]};});
  await p.goto(origin+'/xmas/templates/'+id+'/',{waitUntil:'domcontentloaded'});
  if(id==='002')await p.getByText('直接用按钮',{exact:true}).click({timeout:60000});
  if(id==='008')await p.locator('#loader').waitFor({state:'hidden',timeout:60000});
  if(id==='008')await p.addStyleTag({content:'body>:not(#canvas-container):not(#background-title){display:none!important}'});
  if(id==='002')await p.addStyleTag({content:'#ui-container,#hint-panel,#tree-pad,#music-toggle-btn,#hand-cursor,video{display:none!important}'});
  await p.waitForTimeout(id==='005'?7000:4500);
  console.log(id,(await p.locator('body').innerText()).slice(0,90),[...errors].slice(0,4));
  const path='src/xmas/previews/'+id+'.jpg';
  await p.screenshot({path,quality:82});await copyFile(path,'dist/xmas/previews/'+id+'.jpg');
 }else{
  await p.goto(origin+'/xmas/');
  await p.locator('[data-template="'+id+'"]').click();
  await p.locator('#finished-preview iframe').waitFor();
  assert(await p.locator('#workspace').isHidden());
  await p.locator('#use-template').click();
  await p.locator('#apply-template:enabled').waitFor();
  if(h5){
    // H5 pages run in nested sandboxed frames and require online assets.
    const enabled=!['009','010','014','020'].includes(id);
    assert.equal(await p.locator('#add-initial-photos').isVisible(),enabled);
    await p.frameLocator('#template-preview').locator('iframe').waitFor();
    await p.close();
    continue;
  }
  const supports=['002','005','007','008','027'].includes(id);
  assert.equal(await p.locator('#add-initial-photos').isVisible(),supports);
  if(supports){
    const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.click('#add-initial-photos')]);
    await picker.setFiles(['assets/previews/tree.png','src/xmas/previews/001.jpg']);
    await p.getByText(id==='027'?'已添加 2 / 21 张照片':'已添加 2 张照片',{exact:true}).waitFor();
    await p.waitForFunction(()=>document.querySelector('#template-preview').contentWindow.__loveTemplateConfig?.initialPhotos?.length===2);
    await p.click('#preview-original');
    await p.waitForFunction(()=>document.querySelector('#template-preview').contentWindow.__loveTemplateConfig?.initialPhotos===undefined);
  }
  await p.locator('#template-title').fill('冬日祝福'+id);
  await p.locator('#apply-template').click();
  await p.waitForTimeout(2300);
  const title=await p.frameLocator('#template-preview').locator('title').first().textContent();
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.locator('#download-template').click()]);
  assert(dl.suggestedFilename().endsWith('.html'));
  const dest=resolve('verification','xmas-'+id+'.html');
  await dl.saveAs(dest);
  await p.context().setOffline(true);
  await p.addInitScript(()=>{
    window.decodedPhotos=new Set();
    document.addEventListener('load',event=>{
        if(event.target instanceof HTMLImageElement)window.decodedPhotos.add(event.target.src);
    },true);
    const prop=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
    Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(src){
        this.addEventListener('load',()=>window.decodedPhotos.add(src),{once:true});
        prop.set.call(this,src);
    }});
  });
  await p.goto(pathToFileURL(dest).href,{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForTimeout(id==='005'?6500:3500);
  assert.equal(await p.title(),'冬日祝福'+id);
  if(supports){
    assert.equal(await p.evaluate(()=>window.__loveTemplateConfig.initialPhotos.length),2);
    await p.waitForFunction(()=>window.__loveTemplateConfig.initialPhotos.every(src=>window.decodedPhotos.has(src)),null,{timeout:30000});
  }
  const info=await p.evaluate(()=>({
    graphics:document.querySelectorAll('canvas,svg').length,
    audio:[...document.querySelectorAll('audio')].map(a=>a.readyState),
    text:document.body.innerText.trim().slice(0,54)
  }));
  assert(info.graphics>0,JSON.stringify(info));
  console.log(id,title,info,[...errors].slice(0,6));
  if(errors.size||title!=='冬日祝福'+id)process.exitCode=1;
 }
 await p.close();
}
}finally{await browser.close();server.close()}

