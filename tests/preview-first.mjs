import {chromium} from 'playwright';
import {readFile, mkdir,copyFile} from 'node:fs/promises';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:390,height:844}});

 await p.addLocatorHandler(p.locator('#site-welcome[open]'),d=>d.locator('.site-welcome-close').click());
 await p.goto(origin+'/xmas/');
 const cards=p.locator('.template-card');
 await cards.first().click();
 const f=p.frameLocator('#finished-preview iframe');
 await f.locator('h1').waitFor();
 assert(await f.locator('#btn-upload').isVisible());
 assert.equal(await f.locator('body').getAttribute('data-page'),'christmas-gift');
 assert.equal(await f.locator('.instructions').evaluate(el=>el.tagName),'DIV');
 assert(await f.locator('#btn-download').isHidden());
 console.log('preview',p.url(),await p.locator('#finished-preview iframe').boundingBox());
 await p.click('#use-template');
 await p.waitForURL('**/xmas/#template=tree');
 await p.locator('#apply-template:enabled').waitFor();
 await p.frameLocator('#template-preview').locator('#btn-upload').waitFor();
 assert(await p.locator('#download-template').isVisible());
 await p.getByRole('link',{name:'← 返回成品'}).click();
 await p.waitForURL('**/xmas/#preview=tree');
 await p.locator('.finished-toolbar a').first().click();
 await p.locator('[data-template="001"]').click();
 await f.locator('body').waitFor();
 await p.click('#use-template');
 await p.locator('#apply-template:enabled').waitFor();
 console.log('editor',p.url());
 await p.getByRole('link',{name:'← 返回成品'}).click();
 await p.waitForURL('**/xmas/#preview=001');
 await p.locator('.finished-toolbar a').first().click();
 await cards.first().waitFor();
 assert.equal(await cards.count(),JSON.parse(await readFile('dist/xmas/templates.json','utf8')).length+1);
 console.log('PASS');
}finally{await browser.close();server.close()}

