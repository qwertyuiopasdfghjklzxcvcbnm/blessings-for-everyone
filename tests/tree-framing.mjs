import {open,browser,server,out} from './finished-preview.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
try {
  for(const id of ['007','019']) for(const [width,height] of id==='007'?[[731,933],[390,844],[320,630],[844,390]]:[[1910,944],[390,844]]){
    const {p,f,el,inner,faults}=await open(id,{width,height},width<=390);
    try {
      if(id==='007'){
        await f.waitForFunction(()=>window.__xmas?.photos?.length===6 && __xmas.photos.every(x=>x.img.naturalWidth>0 && x.sw>0));
        await f.evaluate(()=>{window.events=[];document.addEventListener('click',e=>{if(e.target.closest('button'))events.push(e.target.textContent)},true)});
        const measure=()=>f.evaluate(()=>({
            w:innerWidth,h:innerHeight,unit:__xmas.project().unit,tilt:__xmas.project().tilt,
            rot:__xmas.state.rot,m:__xmas.state.mTarget,reading:__xmas.state.reading,
            padTop:document.querySelector('#tree-pad').getBoundingClientRect().top,
            state:document.querySelector('#tree-pad [aria-pressed=true]')?.textContent,
            clicks:window.events
        }));
        const begin=await measure();
        const box=await el.boundingBox();
        assert.equal(begin.h,Math.round(box.height));
        const start=[box.x+box.width*.43,box.y+begin.padTop*.48];
        assert.equal(await f.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[start[0]-box.x,start[1]-box.y]),'scene');
        await el.screenshot({path:resolve(out,'007-'+width+'.jpg'),quality:90});
        await p.mouse.move(...start);await p.mouse.down();await p.mouse.move(box.width*.72,start[1]+3,{steps:6});await p.mouse.up();
        const moved=await measure();
        assert(moved.rot-begin.rot>1.15,'drag must rotate the scene');
        const button=await f.locator('#tree-pad button').nth(1).boundingBox();
        await p.mouse.move(...start);await p.mouse.down();await p.mouse.move(button.x+button.width/2,button.y+button.height/2,{steps:6});await p.mouse.up();
        await p.waitForTimeout(320);
        const released=await measure();
        assert(!released.reading && released.m===0 && released.clicks.length===0,'release over Scatter must not change modes');
        assert(released.tilt>begin.tilt+.04,'vertical drag must tilt the tree');
        if(width===731)assert(begin.unit>begin.h*.52,'letter tree still too small');
        await f.locator('#tree-pad button').nth(1).click();
        await f.waitForFunction(()=>__xmas.state.mTarget===1);
        await f.locator('#tree-pad button').first().click();
        await f.waitForFunction(()=>__xmas.state.mTarget===0);
        console.log('007',width,begin.h,'unit',begin.unit,'rotated',moved.rot-begin.rot,'tilt',released.tilt,'clicks on drop',released.clicks.length);
      }else{
        await inner.waitForFunction(()=>document.querySelector('.margic-btn')&& !document.querySelector('.loading2-mask'));
        await p.waitForTimeout(2500);
        const layout=await inner.evaluate(()=>{
          const canvas=document.querySelector('canvas'),btn=document.querySelector('.margic-btn');
          const rect=el=>{const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height]};
          return {w:innerWidth,h:innerHeight,canvas:rect(canvas),css:!!document.querySelector('[data-photo-tree-layout]'),btn:rect(btn)};
        });
        const pad=await f.locator('#tree-pad').boundingBox();
        const outer=await el.boundingBox();
        const scene=await inner.locator('canvas').first().boundingBox();
        const button=await inner.locator('.margic-btn').boundingBox();
        console.log('019',width,JSON.stringify(layout),'outerH',outer.height,'sceneH',scene.height);
        assert(layout.css && Math.abs(scene.height-outer.height)<=1 && Math.abs(scene.width-outer.width)<=1);
        assert(button.y+button.height<=pad.y+1,'scene toggle is obstructed by the panel');
        await el.screenshot({path:resolve(out,'019-'+width+'.jpg'),quality:91});
        await inner.locator('.margic-btn').click();
        await inner.getByText('还原圣诞树',{exact:true}).waitFor({timeout:10000});
        await inner.locator('.margic-btn').click();
        await inner.getByText('点开圣诞树',{exact:true}).waitFor({timeout:10000});
      }
      assert.deepEqual(faults,[]);
      console.log('PASS',id,width,height);
    }catch(e){console.error('FAIL',id,width,e.message.slice(0,400),faults);process.exitCode=1}
    finally{await p.close()}
  }
}finally{await browser.close();server.close()}
