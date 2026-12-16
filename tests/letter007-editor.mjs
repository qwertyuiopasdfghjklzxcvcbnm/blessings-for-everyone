import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const base=process.env.XMAS_TEST_URL||'http://127.0.0.1:4173';
const executablePath=process.env.LOCALAPPDATA&&resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe');
const browser=await chromium.launch({...(process.env.XMAS_CHROME?{executablePath:process.env.XMAS_CHROME}:executablePath?{executablePath}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const temp=await mkdtemp(resolve(tmpdir(),'blessings-letter007-'));
const typed={to:'毕业班同学',greet:'一起走过的冬天',body:'第一段\n\n同学 <b>不是标签</b>\n</script><script>window.badLetter=true</script>\n',from:'来自老同学'};
async function show(frame){
    if(typeof frame.owner==='function')await frame.owner().evaluate(el=>el.scrollIntoView({block:'center'}));
    await frame.locator('#btnLetter').click();
    await frame.locator('#letter').waitFor({state:'visible'});
    await frame.locator('#lBody .cursor').waitFor({state:'attached'});
    await frame.locator('#lGreet').click();
}
async function expectLetter(frame,values){
    assert.equal(await frame.locator('#lTo').textContent(),values.to?'致 '+values.to:'');
    assert.equal(await frame.locator('#lGreet').textContent(),values.greet);
    assert.equal(await frame.locator('#lBody').textContent(),values.body);
    assert.equal(await frame.locator('#lSign').textContent(),values.from?'—— '+values.from:'');
    assert.equal(await frame.locator('#lBody').evaluate(el=>getComputedStyle(el).whiteSpace),'pre-wrap');
    assert.equal(await frame.locator('#lBody b, #lBody script').count(),0);
    assert.equal(await frame.locator('#lBody').evaluate(()=>Boolean(window.badLetter)),false);
}
try{
    for(const width of (process.env.LETTER_TEST_WIDTHS||'1500,390,320').split(',').map(Number)){
        const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:true,acceptDownloads:true,hasTouch:width<500});
        await context.addInitScript(()=>{
            try{localStorage.setItem('blessings:welcome:2026-12-v1','shown');localStorage.setItem('xmas-letter-v1','{"body":"stale native local"}');}catch{}
        });
        const page=await context.newPage();
        const reqs=[];
        page.on('request',request=>reqs.push(request));
        await page.goto(base+'/xmas/#template=007',{waitUntil:'domcontentloaded'});
        const edit=page.locator('#letter-editor');
        await edit.getByText('编辑信件',{exact:true}).waitFor({state:'visible'});
        const submit=page.getByRole('button',{name:'更新预览',exact:true});
        await page.waitForFunction(()=>!document.getElementById('apply-template').disabled);
        const fields=Object.fromEntries(Object.keys(typed).map(name=>[name,page.locator('#letter-'+name)]));
        const defaults=Object.fromEntries(await Promise.all(Object.entries(fields).map(async ([key,loc])=>[key,await loc.inputValue()])));
        assert.equal(defaults.to,'小朋友');assert.equal(defaults.greet,'见字如面');assert.match(defaults.body,/\n\n/);
        if(width<500)assert(await edit.evaluate(e=>e.getBoundingClientRect().right<=document.documentElement.clientWidth));
        for(const [key,value] of Object.entries(typed))await fields[key].fill(value);
        // Generic text substitutions must not change the actual supplied letter fields.
        await page.getByRole('button',{name:'＋ 添加',exact:true}).click();
        await page.locator('.replace-from').fill('同学');
        await page.locator('.replace-to').fill('替换污染');
        await submit.click();
        const frame=page.frameLocator('#template-preview');
        await show(frame);
        await expectLetter(frame,typed);
        await page.getByRole('button',{name:'原版',exact:true}).click();
        await show(frame);
        await expectLetter(frame,defaults);
        assert.equal(await fields.body.inputValue(),typed.body);
        await page.getByRole('button',{name:'我的版本',exact:true}).click();
        await show(frame);
        await expectLetter(frame,typed);
        if(width===1500){
            // Native in-sheet editing in "我的版本" updates the parent draft, not a server.
            await frame.locator('#btnEdit').click();
            await frame.locator('#eTo').fill('新的收件人');
            await frame.getByRole('button',{name:'保存',exact:true}).click();
            assert.equal(await fields.to.inputValue(),'新的收件人');
            // Reapply the full fixture with its literal boundary and terminal newline.
            for(const [key,value] of Object.entries(typed))await fields[key].fill(value);
            await submit.click();
            await show(frame);
            await expectLetter(frame,typed);
            const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'下载我的作品 HTML',exact:true}).click()]);
            const saved=resolve(temp,'letter.html');await download.saveAs(saved);
            const offline=await browser.newContext({offline:true,viewport:{width,height:900}});
            const file=await offline.newPage();
            await file.goto(pathToFileURL(saved).href,{waitUntil:'domcontentloaded'});
            await show(file);await expectLetter(file,typed);
            await offline.close();
            const closeGuide=page.locator('#share-prompt button');
            if(await closeGuide.isVisible())await closeGuide.click();
            await page.getByRole('button',{name:'恢复原版',exact:true}).click();
            assert.equal(await fields.body.inputValue(),defaults.body);
            await show(frame);await expectLetter(frame,defaults);
            await page.goto(base+'/xmas/#template=008',{waitUntil:'domcontentloaded'});
            await page.waitForFunction(()=>!document.getElementById('apply-template')?.disabled);
            assert.equal(await page.locator('#letter-editor').isVisible(),false);
        }
        assert.equal(reqs.filter(r=>r.method()!=='GET').length,0);
        assert(!reqs.some(r=>r.url().includes(encodeURIComponent(typed.to))));
        console.log('007',width,'field values, literal content, line breaks, original compare/reset, no upload',width===1500?'plus offline download and trial-native sync':'');
        await context.close();
    }
}finally{
    await browser.close();
    await rm(temp,{recursive:true,force:true});
}
