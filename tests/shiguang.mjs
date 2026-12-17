// node tests/shiguang.mjs [--camera]   (serve the current dist, never rebuild it)
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';

const out=resolve('verification/shiguang');
await mkdir(out,{recursive:true});
const winChrome=process.env.LOCALAPPDATA && resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe');
const browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH || (winChrome && existsSync(winChrome)?winChrome:undefined),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']
});
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const headline='雪夜 <拾光> & 星辰';
const title='送给你的一棵树';
const cardSelector='a[href="#preview=027"]';

// In-memory test images: exercise the site's actual upload and decode path.
async function pictures(page){
    const encoded=await page.evaluate(()=>{
        const c=document.createElement('canvas');
        c.width=160;c.height=120;
        const ctx=c.getContext('2d');
        return ['red','blue'].map(color=>{
            ctx.fillStyle=color;
            ctx.fillRect(0,0,160,120);
            return c.toDataURL().split(',')[1];
        });
    });
    return encoded.map((s,i)=>({name:'winter-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(s,'base64')}));
}

async function ready(frame){
    await frame.locator('#scene canvas').first().waitFor();
    await frame.locator('#loading').waitFor({state:'hidden'});
    assert(!await frame.locator('#video').evaluate(v=>!!v.srcObject?.active),'Camera must be opt-in');
}
async function verifyGift(frame){
    await frame.locator('body[data-theme="ice"][data-photo-count="2"]').waitFor({state:'attached'});
    await ready(frame);
    await frame.locator('[data-shape="heart"].selected').waitFor();
    const result=await frame.locator('h1').evaluate(h=>({
        label:h.textContent.trim(), title:document.title, count:window.__loveTemplateConfig.initialPhotos.length
    }));
    assert.deepEqual(result,{label:headline,title,count:2});
    assert.equal(await frame.locator('#fx-tree').inputValue(),'101');
    assert.equal(await frame.locator('#fx-greenery').inputValue(),'lush');
}

async function verifyDock(frame,touch){
    for(const shape of ['cloud','ring','heart','tree']){
        const button=frame.locator('[data-shape="'+shape+'"]');
        const accessible=await button.evaluate(el=>{
            const r=el.getBoundingClientRect();
            return r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 &&
                el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });
        assert(accessible,shape+' button is clipped or covered');
        if(touch)await button.tap();else await button.click();
        await frame.locator('[data-shape="'+shape+'"].selected').waitFor();
    }
}

async function verifyPhotos(frame){
    await frame.locator('#view-photo').click();
    await frame.locator('#photo-dialog[open]').waitFor();
    for(const channel of [0,2]){
        // Read back the opened photo, not just the count stored in the form.
        await frame.locator('#large-photo').evaluate(async (el,channel)=>{
            const end=performance.now()+8000;
            while(performance.now()<end){
                if(el.complete && el.naturalWidth){
                    const ctx=document.createElement('canvas').getContext('2d');
                    ctx.drawImage(el,0,0,1,1);
                    const pixel=ctx.getImageData(0,0,1,1).data;
                    if(pixel[channel]>200 && pixel[2-channel]<60)return;
                }
                await new Promise(r=>setTimeout(r,100));
            }
            throw Error('Unexpected uploaded photo for color channel '+channel);
        },channel);
        if(channel===0)await frame.locator('#next-photo').click();
    }
    await frame.locator('#close-photo').click();
    await frame.locator('#photo-dialog').waitFor({state:'hidden'});
}

async function check(viewport){
    const {width}=viewport,touch=width<600;
    const ctx=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,acceptDownloads:true,serviceWorkers:'block'});
    const page=await ctx.newPage();
    const faults=[];
    const file=resolve(out,'gift-'+width+'.html');
    page.setDefaultTimeout(45000);
    page.on('pageerror',e=>faults.push(e.message.slice(0,180)));
    page.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url().slice(0,120));});
    let offline=false;
    await ctx.route(/^https?:/,route=>{
        const request=route.request();
        if(!offline && request.method()==='GET' && new URL(request.url()).origin===origin)return route.continue();
        faults.push(request.method()+' '+request.url().slice(0,130));
        return route.abort();
    });
    await page.addInitScript(()=>{
        if(self===top && location.protocol==='http:')localStorage.setItem('blessings:welcome:2026-12-v1','shown');
    });
    try{
        await page.goto(origin+'/xmas/');
        const card=page.locator(cardSelector);
        for(const name of ['上传照片','可用手势','可换配色','可切换形态']){
            await page.locator('#template-filters').getByText(name,{exact:true}).click();
            assert.equal(await card.count(),1,'027 missing or duplicated under '+name);
        }
        await card.locator('img').scrollIntoViewIfNeeded();
        await card.locator('img').evaluate(i=>i.decode());
        await card.click();
        const finished=page.frameLocator('#finished-preview iframe');
        await ready(finished);
        assert(Number(await finished.locator('body').getAttribute('data-photo-count'))>0,'Missing demo photos');
        await page.screenshot({path:resolve(out,'finished-'+width+'.png')});
        await verifyDock(finished,touch);
        if(touch){
            await page.setViewportSize({width:744,height:390});
            await finished.locator('body').evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
            await verifyDock(finished,true);
            await page.setViewportSize(viewport);
        }
        if(!touch && process.argv.includes('--camera')){
            await finished.locator('#start').click();
            await finished.locator('#video').evaluate(async v=>{
                if(!v.videoWidth)await new Promise((resolve,reject)=>{
                    v.addEventListener('playing',resolve,{once:true});
                    setTimeout(()=>reject(Error('Fake camera failed to start')),30000);
                });
            });
            await finished.locator('#fps').filter({hasText:/[0-9]/}).waitFor({state:'attached',timeout:90000});
            await finished.locator('#stop').click();
            assert(!await finished.locator('#video').evaluate(v=>!!v.srcObject?.active));
        }
        console.log(width,'027 filters, finished preview and shape controls OK');

        await page.locator('#use-template').click();
        await page.locator('#apply-template:enabled').waitFor();
        assert.equal(await page.locator('#back-to-gallery').getAttribute('href'),'#preview=027');
        assert.equal(await page.locator('#upstream-template').getAttribute('href'),'https://github.com/Iris-change/shiguang-christmas-tree');
        assert.match(await page.locator('#template-preview').getAttribute('allow'),/camera/);
        const frame=page.frameLocator('#template-preview');
        await frame.locator('body[data-photo-count="0"]').waitFor({state:'attached'});
        await ready(frame);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Editor overflows horizontally');
        await page.locator('#template-title').fill(title);
        await page.locator('#shiguang-headline').fill(headline);
        await page.locator('#shiguang-theme').selectOption('ice');
        await page.locator('#shiguang-shape').selectOption('heart');
        await page.getByText('高级设置 · 光效、声音与文案',{exact:true}).click();
        await page.locator('#shiguang-treeBrightness').press('ArrowRight');
        await page.locator('#shiguang-greenery').selectOption('lush');
        await page.locator('#apply-template').click();
        await frame.locator('body[data-theme="ice"][data-photo-count="0"]').waitFor({state:'attached'});
        await ready(frame);
        const files=await pictures(page);
        const picker=page.locator('.initial-photos input[type=file]');
        await picker.setInputFiles(Array.from({length:22},(_,i)=>({...files[0],name:i+'.png'})));
        assert.match(await page.locator('#template-status').textContent(),/21/);
        const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('#add-initial-photos').click()]);
        await chooser.setFiles([files[0]]);
        await frame.locator('body[data-photo-count="1"]').waitFor({state:'attached'});
        await ready(frame);
        // A photo added inside the live preview must survive the next render and download.
        await frame.locator('#photos').setInputFiles([files[1]]);
        await verifyGift(frame);
        await page.locator('#open-template-preview').click();
        const large=page.frameLocator('#large-preview-stage iframe:not([hidden])');
        await verifyGift(large);
        await page.screenshot({path:resolve(out,'custom-'+width+'.png')});
        await verifyPhotos(large);
        await page.locator('#close-template-preview').click();
        await page.locator('#preview-original').click();
        await frame.locator('body[data-theme="classic"]').waitFor({state:'attached'});
        await page.locator('#preview-personal').click();
        await verifyGift(frame);
        console.log(width,'027 zero-state, photo limit, uploads, custom fields, photo viewer and original switch OK');

        const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-template').click()]);
        assert.match(download.suggestedFilename(),/\.html$/);
        await download.saveAs(file);
        await page.locator('#share-prompt button').click();
        await page.getByRole('button',{name:'清空照片'}).click();
        await frame.locator('body[data-photo-count="0"]').waitFor({state:'attached'});
        await page.locator('#reset-template').click();
        await frame.locator('body[data-theme="classic"][data-photo-count="0"]').waitFor({state:'attached'});
        assert.equal(await page.locator('#shiguang-shape').inputValue(),'tree');
        offline=true;
        await ctx.setOffline(true);
        await page.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded'});
        await verifyGift(page);
        await page.screenshot({path:resolve(out,'offline-'+width+'.png')});
        await verifyPhotos(page);
        await verifyDock(page,touch);
        assert.deepEqual(faults,[]);
        console.log(width,'027 standalone HTML offline, photos, controls, no external requests or page errors OK');
    }catch(err){
        console.error('027',width,page.url(),faults);
        await page.screenshot({path:resolve(out,'failure-'+width+'.png'),timeout:5000}).catch(()=>{});
        throw err;
    }finally{
        await ctx.close();
        await rm(file,{force:true});
    }
}
try{
    await check({width:1366,height:840});
    await check({width:390,height:744});
}finally{
    await browser.close();
    server.close();
}
