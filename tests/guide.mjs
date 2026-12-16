import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=process.env.GUIDE_ORIGIN || 'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const label='查看html转公网网址教程（微信可以直接点开）';
const repo='https://github.com/qwertyuiopasdfghjklzxcvcbnm/blessings-for-everyone';
const faults=[];
const check=p=>{
 p.setDefaultTimeout(75000);
 p.on('pageerror',e=>faults.push(e.message.slice(0,110)));
 p.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url().slice(0,100))});
};
await mkdir('verification',{recursive:true});
try{
 for(const width of (process.env.GUIDE_ORIGIN?[390]:[320,390,412,768,1280])){
  const p=await browser.newPage({viewport:{width,height:844},isMobile:width<760,hasTouch:width<760});
  check(p);await p.goto(origin+'/');
  const link=p.locator('.guide-link');
  assert.equal(await link.textContent(),label);
  assert.equal(await p.locator('.source-link').getAttribute('href'),repo);
  assert.match(await p.locator('.source-link').innerText(),/github链接/);
  const a=await p.locator('#copy-group').boundingBox(),b=await link.boundingBox();
  assert(b.x>=a.x+a.width-1&&b.x+b.width<=width&&a.x>0,JSON.stringify({a,b}));
  if(width===320||width===1280)await p.locator('.home-contact').screenshot({path:'verification/contact-'+width+'.png'});
  await link.click();
  await p.waitForURL(origin+'/guide/');
  await p.locator('#progress').waitFor();
  assert.equal(await p.locator('details').count(),7);
  for(let i=0;i<7;i++){
    const step=p.locator('details').nth(i);
    if(i)await p.locator('#next').click();
    assert.equal(await p.locator('details[open]').count(),1);
    assert(await step.locator('figure').isVisible());
    if(i<3)await step.locator('img').evaluate(img=>img.decode());
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width '+width);
    if(i===0&&[390,1280].includes(width))await p.screenshot({path:'verification/guide-'+width+'.png',fullPage:true});
  }
  await p.locator('#prev').click();
  assert.equal(await p.locator('details[open] summary').innerText(),'预览并发布');
  await p.close();console.log('PASS home + guide',width);
 }
 for(const [path,button] of [['/popup/','button[type=submit]'],['/xmas/#template=tree','#download-template:enabled'],['/christmas/','#btn-download:enabled']]){
  if(process.env.GUIDE_ORIGIN&&path!=='/popup/')continue;
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  check(p);await p.goto(origin+path,{waitUntil:'domcontentloaded'});
  if(path==='/christmas/')await p.waitForFunction(()=>window.christmasDiagnostics?.().frames>1);
  const [dl]=await Promise.all([p.waitForEvent('download'),p.locator(button).first().click()]);
  assert(dl.suggestedFilename().endsWith('.html'));
  const d=p.locator('#share-prompt');
  await d.waitFor();
  assert.equal(await d.locator('.tutorial').textContent(),label);
  assert.equal(await d.locator('.star').getAttribute('href'),repo);
  assert.equal(await d.locator('.star').getAttribute('target'),'_blank');
  const file=await dl.path();
  assert(!(await readFile(file,'utf8')).includes('share-prompt'));
  if(path==='/popup/'){
    await p.screenshot({path:'verification/prompt.png'});
    const [guide]=await Promise.all([p.waitForEvent('popup'),d.locator('.tutorial').click()]);
    await guide.waitForURL(origin+'/guide/');await guide.close();
    await p.context().route(repo,r=>r.fulfill({body:'repository link test'}));
    const [star]=await Promise.all([p.waitForEvent('popup'),d.locator('.star').click()]);
    await star.waitForURL(repo);await star.close();
  }
  await d.locator('button').click();await d.waitFor({state:'detached'});
  console.log('PASS export + prompt',path);
  await p.close();
 }
 assert.deepEqual(faults,[]);
}finally{await browser.close();server.close()}