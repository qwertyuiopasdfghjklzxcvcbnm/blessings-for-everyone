import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {unzipSync,strFromU8} from 'fflate';
import {createSiteServer} from '../scripts/serve.mjs';
import {customizeHTML} from '../src/love/adapter.js';
import {strToU8} from 'fflate';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=resolve(root,'verification/love');await mkdir(out,{recursive:true});
const server=createSiteServer(resolve(root,'dist'));await new Promise(done=>server.listen(0,'127.0.0.1',done));const origin=`http://127.0.0.1:${server.address().port}`;
let executablePath=process.env.CHROME_PATH;if(!executablePath&&process.platform==='win32'){const p=resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe');try{await access(p);executablePath=p;}catch{}}
const browser=await chromium.launch({executablePath,...(executablePath?{}:{channel:'chromium'}),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const manifest=JSON.parse(await readFile(resolve(root,'dist/love/templates.json'),'utf8')),results=[];
const originals=process.argv.includes('--ui')?[]:manifest;
async function open(viewport={width:1100,height:800}){
    const context=await browser.newContext({viewport,acceptDownloads:true}),page=await context.newPage(),external=[],missing=[],errors=[];
    await page.route('**/*',route=>{const url=route.request().url();if(/^https?:/.test(url)&&!url.startsWith(origin+'/')){external.push(url);return route.abort();}return route.continue();});
    page.on('pageerror',error=>errors.push(error.stack||error.message));page.on('response',response=>{if(response.status()>=400)missing.push(response.url());});
    return {context,page,external,missing,errors};
}
function verified(t){assert.deepEqual(t.external,[],'No external runtime requests');assert.deepEqual(t.missing,[],'No missing local resources');assert.deepEqual(t.errors,[],'No uncaught browser errors');}
async function extract(files,folder,config) {
    for(const [name,data] of Object.entries(files)){
        const path=resolve(folder,name);assert(path.startsWith(folder+'/')||path.startsWith(folder+'\\'));
        await mkdir(dirname(path),{recursive:true});await writeFile(path,config&&/\.html?$/i.test(name)?strToU8(customizeHTML(strFromU8(data),config)):data);
    }
}
try{
    assert.equal(manifest.length,34);
    for(const entry of originals){
        const t=await open();await t.page.goto(origin+`/love/templates/${entry.id}/`,{waitUntil:'domcontentloaded'});
        await t.page.waitForFunction(()=>document.documentElement.dataset.loveReady==='true');
        await t.page.waitForTimeout(['013','015','024','031','034'].includes(entry.id)?3500:1200);
        if(entry.id==='014') {
            // The original opener continuously rotates, so use a real pointer
            // click at its center instead of waiting for animation stability.
            const box=await t.page.locator('img.gb').boundingBox();await t.page.mouse.click(box.x+box.width/2,box.y+box.height/2);
            await t.page.locator('p.txt').fill('好喜欢你');await t.page.locator('p.txt').press('End');await t.page.keyboard.type('!');
            await t.page.locator('.but').click();await t.page.waitForFunction(()=>document.querySelector('p.txt').textContent==='');
        }
        if(entry.id==='018') {
            const requests=[];t.page.on('request',request=>requests.push(request.url()));
            await t.page.locator('#kw').fill('只留在本机的心意');await t.page.locator('#su').click();await t.page.waitForURL(/show\.html/);
            assert.equal(new URL(t.page.url()).search,'');assert(requests.every(url=>!url.includes(encodeURIComponent('只留在本机的心意'))),'Typed message must not be sent to a server');
        }
        if(['001','020','027','031','034'].includes(entry.id))await t.page.screenshot({path:resolve(out,`original-${entry.id}.png`)});
        results.push({test:'Original template '+entry.id,pass:!t.errors.length&&!t.external.length&&!t.missing.length,errors:t.errors,external:t.external,missing:t.missing});
        console.log(JSON.stringify(results.at(-1)));await t.context.close();
    }
    assert(results.every(result=>result.pass),'Some original templates failed; inspect verification/love/results.json');
    if(originals.length) {
        const upstream=JSON.parse(await readFile(resolve(root,'vendor/awesome-love-code/UPSTREAM.json'),'utf8'));
        const pages=Object.keys(upstream.files).filter(name=>/^Web\/\d{3}\/.+\.html$/i.test(name)&&(!/^Web\/\d{3}\/index\.html$/i.test(name)));
        for(const name of pages){
            const t=await open();await t.page.goto(origin+'/love/templates/'+name.slice(4),{waitUntil:'domcontentloaded'});await t.page.waitForFunction(()=>document.documentElement.dataset.loveReady==='true');await t.page.waitForTimeout(1200);verified(t);await t.context.close();results.push({test:'Original subpage '+name,pass:true});
        }
    }
    for(const width of [1440,1024,768,390,320]){
        const t=await open({width,height:width<600?844:900});await t.page.goto(origin+'/love/');await t.page.locator('.template-card').nth(33).waitFor();
        assert(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await t.page.locator('.template-card').count(),34);
        await t.page.locator('.template-image img').evaluateAll(images=>images.forEach(image=>image.loading='eager'));
        await t.page.waitForFunction(()=>[...document.querySelectorAll('.template-image img')].every(image=>image.complete&&image.naturalWidth>0));
        await t.page.screenshot({path:resolve(out,`gallery-${width}.png`),fullPage:true});
        await t.page.locator('#template-search').fill('3D');assert.equal(await t.page.locator('.template-card').count(),2);
        await t.page.locator('#template-search').fill('zzzz没有');assert.equal(await t.page.locator('.template-card').count(),0);assert(await t.page.locator('#no-results').isVisible());
        verified(t);await t.context.close();results.push({test:'Gallery, filtering and mobile layout '+width,pass:true});
    }
    const t=await open({width:1440,height:1000}),p=t.page;await p.goto(origin+'/love/#template=027');await p.locator('#apply-template:not([disabled])').waitFor();
    await p.locator('#template-title').fill('给星星的小纸条');
    for(const row of await p.locator('.replacement-row').all()){const from=await row.locator('.replace-from').inputValue();if(from==='xx')await row.locator('.replace-to').fill('星星');if(from==='小孙同学')await row.locator('.replace-to').fill('晴天');}
    await p.locator('#apply-template').click();const frame=p.frameLocator('#template-preview');await frame.locator('body').filter({hasText:'致星星'}).waitFor();assert((await frame.locator('body').innerText()).includes('晴天'));
    await p.locator('#preview-original').click();await frame.locator('body').filter({hasText:'致xx'}).waitFor();await p.locator('#preview-personal').click();await frame.locator('body').filter({hasText:'致星星'}).waitFor();
    await p.locator('#open-template-preview').click();await p.locator('#large-preview[open]').waitFor();await p.frameLocator('#large-template-frame').locator('body').filter({hasText:'致星星'}).waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#large-preview').evaluate(d=>d.open),false);
    const pending=p.waitForEvent('download');await p.locator('#download-template').click();const download=await pending;const saved=resolve(out,'personal-027.zip');await download.saveAs(saved);
    const files=unzipSync(new Uint8Array(await readFile(saved)));assert(files['LICENSE']&&files['UPSTREAM.json']&&files['MY-GREETING.json']);
    const savedHTML=strFromU8(files['index.html']);assert(savedHTML.indexOf('<meta charset="utf-8">')<1024,'Offline charset must precede the large adapter script');
    const config=JSON.parse(strFromU8(files['MY-GREETING.json']));assert.equal(config.title,'给星星的小纸条');
    const folder=resolve(out,'unpacked-027');await extract(files,folder);
    const offline=await open({width:390,height:844});await offline.page.goto(pathToFileURL(resolve(folder,'index.html')).href);await offline.page.waitForFunction(()=>document.documentElement.dataset.loveReady==='true');assert.equal(await offline.page.title(),config.title);assert((await offline.page.locator('body').innerText()).includes('致星星'));assert.equal(await offline.page.locator('#template-form').count(),0);verified(offline);await offline.context.close();
    await p.screenshot({path:resolve(out,'editor-desktop.png'),fullPage:true});
    const malicious='</script><img src=x onerror=window.__xss=1>';
    for(const row of await p.locator('.replacement-row').all())if(await row.locator('.replace-from').inputValue()==='xx')await row.locator('.replace-to').fill(malicious);
    await p.locator('#apply-template').click();await frame.locator('body').filter({hasText:malicious}).waitFor();assert.equal(await frame.locator('img').count(),0);assert.equal(await frame.locator('body').evaluate(()=>window.__xss),undefined);
    for(const row of await p.locator('.replacement-row').all())if(await row.locator('.replace-from').inputValue()==='xx')await row.locator('.replace-to').fill('星星');
    await p.locator('#apply-template').click();await frame.locator('body').filter({hasText:'致星星'}).waitFor();
    await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:resolve(out,'editor-mobile.png'),fullPage:true});
    await p.locator('#reset-template').click();await frame.locator('body').filter({hasText:'致xx'}).waitFor();
    verified(t);await t.context.close();results.push({test:'Customization, original/personal toggle, modal preview, ZIP content, offline file, literal HTML escaping, reset and mobile editor',pass:true});
    const multi=await open({width:1440,height:1000});await multi.page.goto(origin+'/love/#template=012');await multi.page.locator('#apply-template:not([disabled])').waitFor();await multi.page.locator('#template-title').fill('多页预览仍是我的作品');await multi.page.locator('#apply-template').click();
    await multi.page.frameLocator('#template-preview').getByRole('link',{name:'下一页',exact:true}).click();await multi.page.frameLocator('#template-preview').getByRole('link',{name:'上一页',exact:true}).waitFor();
    await multi.page.waitForFunction(()=>document.getElementById('template-preview').contentDocument.title==='多页预览仍是我的作品');verified(multi);await multi.context.close();results.push({test:'Native multi-page preview keeps personalization without persisting user data',pass:true});
    for(const id of ['012','018','031']){
        const folder=resolve(out,'unpacked-'+id),files=unzipSync(new Uint8Array(await readFile(resolve(root,`dist/love/templates/${id}/template.zip`))));
        await extract(files,folder,{version:1,title:'我的离线作品 '+id,replacements:[]});
        const t=await open(),p=t.page;await p.goto(pathToFileURL(resolve(folder,'index.html')).href);await p.waitForFunction(()=>document.documentElement.dataset.loveReady==='true');
        if(id==='012'){await p.getByRole('link',{name:'下一页',exact:true}).click();await p.waitForURL(/page\.html/);await p.waitForFunction(()=>document.documentElement.dataset.loveReady==='true');}
        if(id==='018'){await p.locator('#kw').fill('我喜欢你');await p.locator('#su').click();await p.waitForURL(/show\.html/);await p.waitForFunction(()=>document.documentElement.dataset.loveReady==='true');}
        if(id==='031')await p.waitForFunction(()=>typeof heart!=='undefined'&&heart?.geometry?.attributes?.position?.count>100,null,{timeout:20000});
        assert.equal(await p.title(),'我的离线作品 '+id);await p.screenshot({path:resolve(out,`offline-${id}.png`)});verified(t);await t.context.close();results.push({test:'Offline package '+id+(id==='012'?' preserves next-page navigation':id==='018'?' preserves local search form navigation':' loads original 3D heart model without CORS'),pass:true});
    }
    console.log(JSON.stringify(results.slice(originals.length),null,2));
}catch(error){results.push({pass:false,error:error.stack});console.error(error);process.exitCode=1;for(const context of browser.contexts())for(const page of context.pages())try{await page.screenshot({path:resolve(out,'failure.png'),fullPage:true,timeout:5000});}catch{}}
finally{await writeFile(resolve(out,originals.length?'results.json':'ui-results.json'),JSON.stringify(results,null,2));await browser.close();await new Promise(done=>server.close(done));}
