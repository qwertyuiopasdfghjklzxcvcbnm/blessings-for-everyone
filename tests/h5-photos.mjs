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
try{
await mkdir('.build',{recursive:true});
for(const id of (process.env.ONLY||'011,019,012,013,015,016,017,018,021,022,023,024,025,026').split(',')){
 const p=await browser.newPage({viewport:{width:960,height:720}});
 p.on('pageerror',e=>console.log(id,e.message.slice(0,100)));
 try{
 await p.goto(origin+'/xmas/#template='+id,{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#download-template:enabled');
 const files=['src/xmas/previews/001.jpg','src/xmas/previews/002.jpg'].slice(0,['011','019'].includes(id)?2:1);
 const [dlg]=await Promise.all([p.waitForEvent('filechooser'),p.click('#add-initial-photos')]);
 await dlg.setFiles(files);
 await p.waitForFunction(n=>document.querySelector('#template-preview').contentWindow.__loveTemplateConfig?.initialPhotos?.length===n,files.length);
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#download-template')]);
 const file=resolve('.build/photo-'+id+'.html');
 await dl.saveAs(file);
 await p.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(5300);
 const f=p.frames()[1];
 const photos=await p.evaluate(()=>window.__loveTemplateConfig.initialPhotos);
 const result=await f.evaluate(({id,photos})=>{
 const d=window.templateData;
 const images=id==='011'?[...document.querySelectorAll('[data-photo-id] img')].map(i=>i.src):id==='019'?d.treeSlots:[d.backgroundImg];
 return [images?.length,photos.every(pic=>images?.includes(pic)),document.querySelectorAll('canvas').length,document.body.innerText.slice(0,24)];
 },{id,photos});
 console.log(id,result);assert.equal(result[1],true);
 }catch(e){process.exitCode=1;console.log(id,e.message.slice(0,180))}finally{await p.close()}
}
}finally{await browser.close();server.close()}
