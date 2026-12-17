// Browser-level acceptance: test the actual gallery, not a sheet of filenames.
import {browser,server,origin,out} from './finished-preview.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
const targets=['tree','002','005','007','008','011','019','027'];
try{
  for (const width of [1500,390]){
    const page=await browser.newPage({viewport:{width,height:width===390?844:1000},isMobile:width===390,hasTouch:width===390});
    await page.addLocatorHandler(page.locator('#site-welcome[open]'),d=>d.locator('.site-welcome-close').click());
    const faults=[];
    await page.route(/^https?:/,route=>{
        const request=new URL(route.request().url());
        if(request.origin===origin)return route.continue();
        faults.push(request.origin);return route.abort();
    });
    page.on('pageerror',e=>faults.push(e.message.slice(0,140)));
    try{
        await page.goto(origin+'/xmas/');
        await page.locator('#template-filters').getByText('上传照片',{exact:true}).click();
        const grid=page.locator('#template-grid');
        const cards=grid.locator('.template-card');
        await page.waitForFunction(n=>document.querySelectorAll('#template-grid .template-card').length===n,targets.length);
        const ids=await cards.evaluateAll(list=>list.map(link=>link.hash.split('=')[1]));
        assert.deepEqual(ids.toSorted(),targets.toSorted());
        for(const id of ids){
            const image=grid.locator('a[href="#preview='+id+'"] img');
            await image.scrollIntoViewIfNeeded();
            const meta=await image.evaluate(async el=>{
                await el.decode();
                const {x,width,height}=el.getBoundingClientRect();
                return {src:new URL(el.src).pathname,w:el.naturalWidth,h:el.naturalHeight,x,width,height};
            });
            assert.equal(meta.src,id==='tree'?'/assets/previews/tree.png':'/xmas/previews/'+id+'.jpg');
            assert.deepEqual([meta.w,meta.h],id==='005'?[800,600]:[1024,768],id);
            assert(meta.x>=0 && meta.width>100 && meta.x+meta.width<=width+1);
            assert(Math.abs(meta.width/meta.height-4/3)<.025,'cropped thumbnail '+id);
            const served=await page.request.get(origin+meta.src);
            assert(served.ok());
            const expected=await readFile(resolve((id==='tree'?'.':'src')+meta.src));
            assert(expected.equals(await served.body()),'stale thumbnail '+id);
        }
        await grid.screenshot({path:resolve(out,'gallery-'+width+'.jpg'),quality:94});
        assert.deepEqual(faults,[]);
        console.log('PASS',width,ids.join(','),'uncropped gallery thumbnails match the built files');
    }finally{await page.close()}
  }
}finally{await browser.close();server.close()}
