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
try{
 const p=await browser.newPage({viewport:{width:960,height:720}});
 await p.goto(origin+'/xmas/templates/001/');
 await p.waitForTimeout(2200);
 const path='src/xmas/previews/001.jpg';
 await p.screenshot({path,quality:88});
 await copyFile(path,'dist/xmas/previews/001.jpg');
 await p.goto(origin+'/xmas/#template=001');
 await p.waitForSelector('#download-template:enabled');
 assert.equal(await p.inputValue('#template-title'),'🎄 圣诞快乐 🎄');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#download-template')]);
 const dest=resolve('verification/snow-zh.html');
 await dl.saveAs(dest);
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(dest).href);
 console.log(await p.locator('body').innerText());
 assert(!/[a-z]/i.test(await p.locator('body').innerText()));
 for(const button of await p.locator('.song-btn').all()){
    await button.click();
    await p.click('#musicBtn');
    const track=await p.innerText('#nowPlaying');
    console.log(track);
    assert(track.includes('正在播放：') && !/[a-z]/i.test(track));
    assert.match(await p.innerText('#musicBtn'),/停止播放/);
    await p.click('#musicBtn');
    assert.match(await p.innerText('#musicBtn'),/播放音乐/);
 }
 console.log('PASS');
}finally{await browser.close();server.close()}
