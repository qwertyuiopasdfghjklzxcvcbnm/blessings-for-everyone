// node tests/finished-covers.mjs [tree 002 ...] after building the site.
// Never overwrite the gallery on failure; inspect the screenshots before promoting.
import {open,browser,server,out} from './finished-preview.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const ids=['tree','002','005','007','008','011','019','027'];
function observePhotos(){
    const photos=window.loadedPhotos=new Map();
    function record(img){
        if(img.naturalWidth>=80&&img.naturalHeight>=80)
            photos.set(img.src,[img.naturalWidth,img.naturalHeight]);
    }
    document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)record(e.target)},true);
    const prop=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
    Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(src){
        this.addEventListener('load',()=>record(this),{once:true});prop.set.call(this,src);
    }});
}
try{
  for(const id of process.argv.length>2?process.argv.slice(2):ids){
    assert(ids.includes(id));
    const width=1024;
    const {p,el,inner,faults}=await open(id,{width,height:width*.75+62},false,observePhotos);
    try{
        if(id==='tree')await inner.waitForFunction(()=>window.christmasDiagnostics?.().frames>2&&christmasDiagnostics().photoCount>=1);
        if(id==='007')await inner.waitForFunction(()=>window.__xmas?.photos?.length===6 && __xmas.photos.every(x=>x.img.naturalWidth>0 && x.sw>0));
        if(id==='019')await inner.waitForFunction(()=>document.querySelector('.margic-btn')&& !document.querySelector('.loading2-mask'));
        if(id==='002'){
            // The default framing is too tight in a 4:3 card. Use the real zoom
            // control, without restyling or compositing any of the finished pages.
            const pad=inner.locator('#tree-pad');
            await pad.getByText('更多',{exact:true}).click();
            await pad.getByText('缩小',{exact:true}).click();
            await pad.getByText('更多',{exact:true}).click();
            await p.mouse.move(0,0);
        }
        const minPhotos={tree:4,'002':15,'005':18,'007':6,'008':120,'011':12,'019':5,'027':7};
        await inner.waitForFunction(n=>window.loadedPhotos.size>=n,minPhotos[id]);
        if(id==='011')await inner.waitForFunction(()=>window.templateData?.initialAlbum?.every(src=>loadedPhotos.has(src)));
        await p.waitForTimeout(['005','008'].includes(id)?12000:4500);
        const summary=await inner.evaluate(()=>({
            imgs:loadedPhotos.size,
            canvas:[...document.querySelectorAll('canvas')].some(c=>c.width>0&&c.height>0),
            sample:window.templateData?.initialAlbum?.length
        }));
        console.log(id,JSON.stringify(summary));
        assert(summary.canvas && summary.imgs>=minPhotos[id]);
        const box=await el.boundingBox();
        assert.equal(box.width*3,box.height*4);
        await el.screenshot(id==='tree'?{path:resolve(out,'cover-tree.png')}:{path:resolve(out,'cover-'+id+'.jpg'),quality:91});
        assert.deepEqual(faults,[]);
        console.log('PASS',id);
    } catch(e){console.error('FAIL',id,e.message.slice(0,180),faults.slice(0,4));process.exitCode=1}
    finally{await p.close()}
  }
}finally{await browser.close();server.close()}
