import {chromium} from 'playwright';
import {createSiteServer} from '../scripts/serve.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const server=createSiteServer(resolve('dist'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?resolve(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe'):undefined),args:['--use-fake-device-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const mode of ['preview','file']){
    const page=await browser.newPage({permissions:['camera'],viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message.slice(0,120)));
    const offline=mode==='file';
    if(offline)await page.context().setOffline(true);
    const url=offline?pathToFileURL(resolve('dist/xmas/templates/005/standalone.html')).href:origin+'/xmas/#preview=005';
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const f=offline?page:page.frameLocator('#finished-preview iframe');
    const status=f.locator('#gesture-camera [role=status]');
    const video=f.locator('#gesture-camera video');
    const modal=f.locator('#photo-modal');
    const toggle=f.locator('#gesture-camera button[aria-pressed]');
    await toggle.waitFor();
    // Drive deterministic landmarks through the real onResults, canvas and modal.
    await video.evaluate(()=>{
        window.testPose=null;
        window.Hands=class {
            setOptions(){}
            onResults(fn){this.submit=fn}
            async close(){}
            async send(){
                const points=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
                points[0].y=.75;
                points[9].x=window.testPose==='right'?.3:.5;
                points[4].x=window.testPose==='pinch'?.51:.86;
                this.submit({multiHandLandmarks:window.testPose?[points]:[]});
            }
        };
    });
    const pose=name=>video.evaluate((v,value)=>{window.testPose=value},name);
    await toggle.click();
    await f.locator('#gesture-camera[data-state=active]').waitFor();
    assert.match(await status.innerText(),/生长/);
    await pose('open');
    await status.filter({hasText:'正在绽放'}).waitFor();
    await status.filter({hasText:'捏合看照片'}).waitFor();
    const before=await video.evaluate(()=>treeRotation);
    await pose('right');
    await page.waitForTimeout(250);
    assert((await video.evaluate(()=>treeRotation))-before>.35);
    await pose('pinch');
    await f.locator('#photo-modal.visible[data-gesture]').waitFor();
    assert(await f.locator('#modal-image').evaluate(img=>!!img.src));
    await pose('open');
    await f.locator('#photo-modal.visible').waitFor({state:'detached'});
    await f.locator('#tree-pad button').filter({hasText:'照片'}).click();
    await page.waitForTimeout(250);
    assert(await modal.evaluate(el=>el.classList.contains('visible')));
    await f.locator('#close-modal').click();
    await pose(null);
    await f.locator('#tree-pad button').filter({hasText:'生长'}).click();
    await status.filter({hasText:'生长'}).waitFor();
    await f.locator('#tree-pad button').filter({hasText:'相册'}).click();
    await status.filter({hasText:'左右挥手'}).waitFor();
    assert(await video.evaluate(v=>v.srcObject.active));
    await toggle.click();
    assert(await video.evaluate(v=>!v.srcObject));
    assert.deepEqual(errors,[]);
    console.log(mode,'PASS growth -> burst -> gallery; rotate/pinch/release, manual photo, camera preserved');
    await page.close();
 }
}finally{await browser.close();server.close()}
