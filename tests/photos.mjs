import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createSiteServer } from '../scripts/serve.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'verification');
await mkdir(out, { recursive:true });
const server = createSiteServer(resolve(root, 'dist'));
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
let executablePath = process.env.CHROME_PATH;
if (!executablePath && process.platform === 'win32') {
    const candidate = resolve(process.env.LOCALAPPDATA, 'ms-playwright/chromium-1248/chrome-win64/chrome.exe');
    try { await access(candidate); executablePath = candidate; } catch {}
}
const browser = await chromium.launch({executablePath,...(executablePath?{}:{channel:'chromium'}),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
const contexts=[];
async function open(options={}) {
    const context=await browser.newContext({acceptDownloads:true,...options}); contexts.push(context);
    const page=await context.newPage(); const errors=[],external=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
        const url=route.request().url();
        if(/^https?:/.test(url)&&!url.startsWith(origin+'/')) {external.push(url);return route.abort();}
        return route.continue();
    });
    return {context,page,errors,external};
}
async function ready(page,count) {
    await page.waitForFunction(count=>window.christmasDiagnostics?.().frames>=3&&christmasDiagnostics().photoCount===count,count,{timeout:90000});
    await page.waitForFunction(()=>getComputedStyle(document.getElementById('loader')).display==='none');
}
async function deletePosition(page) {
    const image=await page.locator('#viewed-photo').boundingBox();
    const cross=await page.locator('#photo-delete').boundingBox();
    const viewport=page.viewportSize();
    assert(cross.x>=image.x+image.width+6,'Delete cross must be just outside the image right edge');
    assert(cross.y+cross.height<=image.y-6,'Delete cross must be above the image top edge');
    assert(cross.x>=0&&cross.y>=0&&cross.x+cross.width<=viewport.width+1&&cross.y+cross.height<=viewport.height+1,'Delete cross must stay on-screen');
    return {image,cross};
}
async function doubleTap(page, x, y) {
    // Software WebGL can stall a command round trip by >500ms. Dispatch native
    // touch events with physical input timestamps rather than two slow taps.
    const session = await page.context().newCDPSession(page);
    const time = Date.now() / 1000;
    try {
        for (const [type, offset] of [['touchStart',0],['touchEnd',.03],['touchStart',.15],['touchEnd',.18]]) {
            await session.send('Input.dispatchTouchEvent', {type, timestamp:time+offset, touchPoints:type==='touchStart'?[{x,y,id:1}]:[]});
        }
    } finally {await session.detach();}
}
try {
    const desktop=await open({viewport:{width:1280,height:900}}); const page=desktop.page;
    await page.goto(origin+'/christmas/'); await ready(page,0);
    await page.locator('#btn-photos').click(); assert.equal(await page.locator('#photo-viewer').count(),0);
    const images=await page.evaluate(()=>[[240,140,'#d26655'],[130,220,'#5c9dad'],[160,160,'#c7a64e']].map(([width,height,color],i)=>{
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,width,height);ctx.fillStyle='#fff';ctx.font='20px sans-serif';ctx.fillText('Photo '+(i+1),12,38);
        return canvas.toDataURL('image/png').split(',')[1];
    }));
    await page.locator('#file-input').setInputFiles(images.map((image,i)=>({name:`photo-${i}.png`,mimeType:'image/png',buffer:Buffer.from(image,'base64')})));
    await ready(page,3); await page.locator('#btn-photos').click(); await page.locator('#viewed-photo').waitFor();
    const initial=await page.evaluate(()=>christmasDiagnostics().zoomedIndex);
    const initialSource=await page.locator('#viewed-photo').getAttribute('src');
    assert.equal(await page.locator('#photo-delete').count(),0);
    const left=await page.locator('#photo-prev').boundingBox(),right=await page.locator('#photo-next').boundingBox();
    assert(left.x<64&&right.x>1180,'Navigation arrows must be at the page sides');
    await page.locator('#photo-next').click(); assert.equal(await page.evaluate(()=>christmasDiagnostics().zoomedIndex),(initial+1)%3);
    await page.locator('#photo-prev').click(); assert.equal(await page.locator('#viewed-photo').getAttribute('src'),initialSource);
    for(let i=0;i<3;i++)await page.locator('#photo-next').click();
    assert.equal(await page.evaluate(()=>christmasDiagnostics().zoomedIndex),initial);
    await page.keyboard.press('ArrowLeft'); assert.equal(await page.evaluate(()=>christmasDiagnostics().zoomedIndex),(initial+2)%3);
    await page.keyboard.press('ArrowRight'); assert.equal(await page.evaluate(()=>christmasDiagnostics().zoomedIndex),initial);
    const normal=await page.locator('#viewed-photo').boundingBox();
    await page.locator('#viewed-photo').dblclick(); await page.locator('#photo-viewer[data-enlarged="true"]').waitFor();
    const large=await page.locator('#viewed-photo').boundingBox(); assert(large.width>normal.width*1.35&&large.height>normal.height*1.35);
    await page.locator('#viewed-photo').dblclick();await page.locator('#photo-viewer[data-enlarged="false"]').waitFor();
    assert.equal(await page.locator('#photo-delete').count(),0,'Delete cross only appears when enlarged');
    await page.locator('#viewed-photo').dblclick();await page.locator('#photo-viewer[data-enlarged="true"]').waitFor();
    const layout=await deletePosition(page); await page.screenshot({path:resolve(out,'photo-view-enlarged-desktop.png')});
    const deletedSource=await page.locator('#viewed-photo').getAttribute('src');
    await page.locator('#photo-delete').click(); await page.waitForFunction(()=>christmasDiagnostics().photoCount===2);
    assert.notEqual(await page.locator('#viewed-photo').getAttribute('src'),deletedSource);
    assert.equal(await page.evaluate(()=>christmasDiagnostics().photoEnlarged),true);
    await page.locator('#photo-exit').click(); await page.waitForFunction(()=>christmasDiagnostics().mode==='TREE');
    const pending=page.waitForEvent('download');await page.locator('#btn-download').click();const download=await pending;
    const saved=resolve(out,'photo-deleted-tree.html');await download.saveAs(saved);
    const html=await readFile(saved,'utf8');const config=JSON.parse(/<script id="blessing-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1]);
    assert.equal(config.photos.length,2);assert(config.photos.every(source=>source!==deletedSource),'Deleted photo must not be exported');
    assert.deepEqual(desktop.errors,[]);assert.deepEqual(desktop.external,[]);await desktop.context.close();
    results.push({test:'Desktop: empty state, page-side cyclic arrows, keyboard navigation, double-click enlargement, cross above/right, actual deletion and export exclusion',pass:true,layout});

    const mobile=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const phone=mobile.page;
    await phone.goto(pathToFileURL(saved).href);await ready(phone,2);
    assert.equal(await phone.locator('#btn-download').count(),0);
    await phone.locator('#btn-photos').tap();await phone.locator('#viewed-photo').waitFor();
    const photo=await phone.locator('#viewed-photo').boundingBox();
    await doubleTap(phone,photo.x+photo.width/2,photo.y+photo.height/2);
    await phone.locator('#photo-viewer[data-enlarged="true"]').waitFor();await phone.waitForTimeout(500);
    assert.equal(await phone.evaluate(()=>christmasDiagnostics().photoEnlarged),true,'Synthetic double click must not undo the touch enlargement');
    await deletePosition(phone);await phone.screenshot({path:resolve(out,'photo-view-enlarged-mobile.png')});
    const selected=await phone.evaluate(()=>christmasDiagnostics().zoomedIndex);await phone.locator('#photo-next').tap();assert.equal(await phone.evaluate(()=>christmasDiagnostics().zoomedIndex),(selected+1)%2);
    await phone.setViewportSize({width:844,height:390});await phone.waitForTimeout(400);await deletePosition(phone);
    await phone.locator('#photo-delete').tap();await phone.waitForFunction(()=>christmasDiagnostics().photoCount===1);
    assert.equal(await phone.locator('#photo-prev').isDisabled(),true);assert.equal(await phone.locator('#photo-next').isDisabled(),true);
    await phone.locator('#photo-delete').tap();await phone.waitForFunction(()=>christmasDiagnostics().photoCount===0&&christmasDiagnostics().mode==='TREE');
    assert.equal(await phone.locator('#photo-viewer').count(),0);assert.equal(await phone.evaluate(()=>christmasDiagnostics().photoEnlarged),false);
    assert.deepEqual(mobile.errors,[]);assert.deepEqual(mobile.external,[]);await mobile.context.close();
    results.push({test:'Offline mobile gift: double-tap enlargement, navigation, portrait/landscape cross placement, one-photo disabled arrows, last-photo deletion exits viewer, no nested editor',pass:true});
    console.log(JSON.stringify(results,null,2));
} catch(error) {
    results.push({pass:false,error:error.stack});console.error(error);process.exitCode=1;
    for(const context of contexts)for(const page of context.pages()){try{await page.screenshot({path:resolve(out,'photos-failure.png')});}catch{}}
} finally {await writeFile(resolve(out,'photo-test-results.json'),JSON.stringify(results,null,2));await browser.close();await new Promise(done=>server.close(done));}
