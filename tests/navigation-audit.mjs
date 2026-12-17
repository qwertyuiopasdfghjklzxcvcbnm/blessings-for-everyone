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
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});

 await p.addLocatorHandler(p.locator('#site-welcome[open]'),d=>d.locator('.site-welcome-close').click());
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
 const hash=key=>p.evaluate(k=>location.hash=k,key);
 const open=async id=>{
    await hash('template='+id);
    await p.waitForFunction(id=>document.querySelector('#template-number').textContent.startsWith(id)&&!document.querySelector('#download-template').disabled,id,{timeout:60000});
 };
 const byId=id=>p.locator('#'+id);
 await p.goto(origin+'/xmas/');
 await p.waitForSelector('[data-template="001"]');
 assert.equal(await p.locator('.template-card').count(),26);
 assert.equal(await p.locator('footer a').last().getAttribute('href'),'#preview=tree');
 const ids=()=>p.locator('.template-card').evaluateAll(cards=>cards.map(card=>card.dataset.template));
 const all=await ids();
 assert.equal(all[0],'原创');
 for(const [name,n] of [['上传照片',8],['更换背景图',12],['可用手势',8],['可换配色',1],['可切换形态',2],['全部',26]]){
    await p.getByRole('button',{name,exact:true}).tap();
    assert.equal(await p.locator('.template-card').count(),n);
    if(name==='上传照片')assert.deepEqual(await ids(),all.slice(0,n));
    if(name==='全部')assert.deepEqual(await ids(),all);
 }
 for(const width of [320,390,768,1440]){
    await p.setViewportSize({width,height:844});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
 }
 console.log('gallery PASS');
 await open('001');
 await byId('open-template-preview').click();
 await p.waitForSelector('#large-preview[open]');
 await hash('');
 await p.waitForSelector('#gallery:visible');
 assert.equal(await p.locator('dialog[open]').count(),0);
 assert.equal(await p.locator('#preview-stage #template-preview').count(),1);
 assert.equal(await byId('template-preview').getAttribute('srcdoc'),null);
 console.log('fullscreen navigation PASS');
 await open('013');
 await byId('template-title').fill('冬日来信');
 await p.locator('.replace-to').first().fill('礼物测试');
 await byId('apply-template').click();
 await p.waitForFunction(()=>document.querySelector('#template-preview').contentDocument.title==='冬日来信');
 await hash('preview=006');
 await p.waitForURL('**/xmas/#preview=tree');
 await hash('');
 await p.waitForSelector('#gallery:visible');
 assert.equal(await p.locator('#finished-preview').count(),0);
 console.log('redirect PASS');
 await open('011');
 const nested=()=>p.frames().find(f=>f.parentFrame()?.parentFrame());
 await p.frameLocator('#template-preview').frameLocator('iframe[title="圣诞祝福"]').locator('#gesture-button').waitFor({timeout:60000});
 const album=nested();assert(album);
 await album.waitForFunction(()=>window.templateData?.initialAlbum?.length===0);
 await album.waitForSelector('#gesture-button',{timeout:60000});
 assert.equal(await album.locator('[data-photo-id]').count(),0);
 console.log('empty album PASS');
 await hash('');
 await p.waitForSelector('#gallery:visible');
 console.log('errors',errors);assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
