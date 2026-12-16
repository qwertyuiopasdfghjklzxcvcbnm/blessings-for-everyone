import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 await mkdir('verification',{recursive:true});
 for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:800}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message.slice(0,120)));
    page.setDefaultTimeout(60000);
    await page.goto(origin+'/xmas/#preview=011',{waitUntil:'domcontentloaded'});
    const preview=page.frameLocator('#finished-preview iframe').frameLocator('iframe[title="圣诞祝福"]');
    await preview.locator('#stage[data-live]').waitFor({state:'attached'});
    const photos=preview.locator('#prints .print[data-photo-id] img');
    assert.equal(await photos.count(),12);
    const decoded=await photos.evaluateAll(images=>Promise.all(images.map(async img=>{
        await img.decode();
        return img.naturalWidth>0&&img.naturalHeight>0;
    })));
    assert(decoded.every(Boolean));
    await page.waitForTimeout(3600);
    await page.screenshot({path:'verification/album011-'+width+'.png'});
    await preview.locator('#album-photos-button').click();
    await photos.first().click();
    await preview.locator('#photo-viewer[open]').waitFor();
    assert.equal(await preview.locator('#viewer-image').getAttribute('alt'),'雪夜小屋');
    await preview.locator('#viewer-next').click();
    assert.equal(await preview.locator('#viewer-image').getAttribute('alt'),'烛光与松枝');
    await preview.locator('#viewer-close').click();
    console.log(width,'preview: 12 photos decoded; viewer + next OK');
    await page.locator('#use-template').click();
    const editor=page.frameLocator('#template-preview').frameLocator('iframe[title="圣诞祝福"]');
    await editor.locator('#stage[data-live]').waitFor({state:'attached'});
    assert.equal(await editor.locator('#prints [data-photo-id]').count(),0);
    console.log(width,'editor: 0 photos',errors);
    assert.deepEqual(errors,[]);
    await page.close();
 }
}finally{await browser.close();server.close()}
