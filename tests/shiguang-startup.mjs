// Slow or missing demo pictures must not hold the scene or overwrite user pictures.
import assert from 'node:assert/strict';
import {browser,server,origin} from './finished-preview.mjs';
try {
    for (const mode of ['slow','upload','normal']) {
        const p=await browser.newPage({viewport:{width:780,height:630}});
        const errors=[];
        p.on('pageerror',e=>errors.push(e.message));
        await p.addInitScript(()=>localStorage.setItem('blessings:welcome:2026-12-v1','shown'));
        let release;
        const gate=new Promise(resolve=>{release=resolve});
        let pending=0;
        await p.route('**/demo-*.jpg',async route=>{
            pending++;
            if(mode==='upload'||(mode==='slow'&&route.request().url().endsWith('demo-3.jpg')))await gate;

            return route.continue().catch(()=>{});
        });
        await p.goto(origin+'/xmas/templates/027/',{waitUntil:'domcontentloaded'});
        await p.locator('#loading').waitFor({state:'hidden',timeout:16000});
        await p.click('[data-shape=cloud]');
        await p.locator('[data-shape=cloud].selected').waitFor();
        assert.equal(pending,7);
        if(mode==='upload')await p.locator('#photos').setInputFiles('src/xmas/previews/027.jpg');
        if(mode==='slow')await p.locator('body[data-photo-count="6"]').waitFor({state:'attached',timeout:18000});
        release();
        const expected=mode==='upload'?1:7;
        try {
            await p.waitForFunction(n=>Number(document.body.dataset.photoCount)===n,expected,{timeout:20000});
            await p.waitForTimeout(600);
            assert.equal(await p.locator('#photo-shortcuts button').count(),expected);
            await p.click('#view-photo');
            await p.locator('#photo-dialog[open]').waitFor({timeout:7000});
        }finally{
            console.log(mode,await p.locator('#photo-status').textContent(),errors);
        }
        assert.deepEqual(errors,[]);
        await p.close();
    }
}finally{await browser.close();server.close()}
