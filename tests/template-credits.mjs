import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=process.env.CREDITS_ORIGIN||'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined)});
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const repo=(await read('vendor/awesome-love-code/UPSTREAM.json')).repository;
const readme=await readFile('README.md','utf8');
const errors=[];
try{
    for(const section of ['xmas','love']){
        const page=await browser.newPage({viewport:{width:375,height:730},hasTouch:true,isMobile:true});
        page.on('pageerror',e=>errors.push(e.message.slice(0,100)));
        // Exercise the real gallery and routes, not the unrelated animations.
        await page.route('**/templates/*/index.html',r=>r.fulfill({contentType:'text/html',body:'<html><head></head><body></body></html>'}));
        await page.route('**/christmas/preview.html',r=>r.fulfill({contentType:'text/html',body:'<html><head></head><body></body></html>'}));
        await page.route('**/previews/*',r=>r.fulfill({status:204}));
        const items=await read('dist/'+section+'/templates.json');
        const link=page.locator('#upstream-template');
        await page.goto(origin+'/'+section+'/',{waitUntil:'domcontentloaded'});
        const notice=page.locator('[data-action="dismiss"]');
        if(await notice.isVisible())await notice.click();
        for(const item of items){
            const url=section==='love'?repo:item.repo?'https://github.com/'+item.repo:item.source;
            await page.evaluate(id=>location.hash='template='+id,item.id);
            await page.waitForFunction(name=>document.querySelector('#workspace-title').textContent===name,item.name,{timeout:15000});
            assert.equal(await link.getAttribute('href'),url,item.id);
            assert.equal(await link.getAttribute('target'),'_blank');
            const label=item.editor==='shiguang'?'原作者同意非商用转载':item.h5?'此模板借鉴他人网页作品':item.repo==='kunkun-778/digital-christmas-tree'?'此模板借鉴他人公开项目':'此模板借鉴他人开源项目';
            assert.equal(await link.locator('#credit-label').textContent(),label);
            if(item.editor==='shiguang'){
                const trigger=page.getByRole('button',{name:'原作者同意非商用转载'});
                const dialog=page.getByRole('dialog',{name:'原作者与授权说明'});
                await trigger.waitFor();
                assert.equal(await link.isVisible(),false);
                const box=await trigger.boundingBox();
                assert(box.x>=0&&box.x+box.width<=376);
                await trigger.click();
                await dialog.waitFor();
                assert.equal(await dialog.getByRole('link',{name:/查看 GitHub 链接/}).getAttribute('href'),url);
                assert.equal(await dialog.getByRole('link',{name:/查看 GitHub 链接/}).getAttribute('rel'),'noopener noreferrer');
                const proof=dialog.getByRole('button',{name:'查看授权证明'});
                assert.equal(await proof.getAttribute('aria-expanded'),'false');
                await proof.click();
                await page.waitForFunction(()=>document.querySelector('#shiguang-proof img').naturalWidth===285);
                assert.equal(await proof.getAttribute('aria-expanded'),'true');
                const size=await dialog.boundingBox();
                assert(size.x>=0&&size.x+size.width<=376);
                await page.keyboard.press('Escape');
                await dialog.waitFor({state:'hidden'});
                assert(await trigger.evaluate(e=>document.activeElement===e));
                await trigger.click();
                await dialog.getByRole('button',{name:'关闭授权说明'}).click();
                await dialog.waitFor({state:'hidden'});
            }else{
                assert(await link.isVisible());
                const box=await link.boundingBox();
                assert(box.x>=0&&box.x+box.width<=376);
                if(section==='xmas')assert.equal(await page.locator('#shiguang-credit-button').isVisible(),false);
            }
            if(!item.h5)assert(readme.includes(']('+url+')'),url);
        }
        if(section==='xmas'){
            await page.evaluate(()=>location.hash='template=tree');
            await link.waitFor({state:'hidden'});
            assert.equal(await link.getAttribute('href'),null);
        }
        console.log('PASS',section,items.length,'links and labels');
        await page.close();
    }
    assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
