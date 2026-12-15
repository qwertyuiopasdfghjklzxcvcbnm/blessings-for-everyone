import {chromium} from 'playwright';
import {readFile, mkdir,copyFile} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
for(const id of (process.env.ONLY||'002,005,007,008').split(',')){
 for(const file of [false,true]){
    const p=await browser.newPage({viewport:file?{width:390,height:844}:{width:960,height:600}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
    p.setDefaultTimeout(20000);
    try{
        await p.goto(file?pathToFileURL(resolve('dist/xmas/templates/'+id+'/standalone.html')).href:origin+'/xmas/templates/'+id+'/',{waitUntil:'domcontentloaded',timeout:60000});
        if(id==='002')await p.getByText('直接用按钮',{exact:true}).click();
        const bar=p.locator('#tree-pad');
        await bar.waitFor();
        if(id==='008')await p.locator('#loader').waitFor({state:'hidden',timeout:60000});
        const buttons=bar.locator(':scope > button');
        for(const i of id==='005'?[0,1,2]:[1,0]){
            await buttons.nth(i).click();
            assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true');
        }
        if(id!=='005'){
            await buttons.nth(3).click();
            await bar.getByText('左转',{exact:true}).click();
            await buttons.nth(3).click();
        }
        await buttons.nth(id==='005'?3:2).click();
        await p.waitForTimeout(300);
        console.log(id,file?'html':'preview',await bar.innerText(),errors);
        assert.deepEqual(errors,[]);
    }catch(e){console.log('FAIL',id,file,e.message.slice(-450),errors);process.exitCode=1}
    finally{await p.close()}
 }
}
}finally{await browser.close();server.close()}
