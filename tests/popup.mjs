import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createSiteServer } from '../scripts/serve.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'verification');
await mkdir(out, { recursive:true });
const library = JSON.parse(await readFile(resolve(root, 'src/popup/library.json'), 'utf8'));
assert.equal(library.messages.length, 404); assert.equal(library.authors.length, 49); assert.equal(library.popupTypes.length, 20);
const server = createSiteServer(resolve(root, 'dist'));
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
let executablePath = process.env.CHROME_PATH;
if (!executablePath && process.platform === 'win32') {
    const candidate = resolve(process.env.LOCALAPPDATA, 'ms-playwright/chromium-1248/chrome-win64/chrome.exe');
    try { await access(candidate); executablePath = candidate; } catch {}
}
const browser = await chromium.launch({ executablePath, ...(executablePath ? {} : {channel:'chromium'}), headless:true });
const results = [];
async function assertCleanBackdrop(frame) {
    assert.equal(await frame.locator('#codeBackground, .code-background, .line-number').count(), 0);
    assert.equal((await frame.locator('body').innerText()).includes('const wish ='), false);
    assert.equal(await frame.locator('body').evaluate(body => getComputedStyle(body).backgroundColor), 'rgb(30, 30, 30)');
}
try {
    for (const width of [1440, 1024, 768, 390, 320]) {
        const context = await browser.newContext({ viewport:{width,height:900}, hasTouch:width<600, isMobile:width<600, acceptDownloads:true });
        const page = await context.newPage(); const errors=[], external=[];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route => {
            const url = route.request().url();
            if (/^https?:/.test(url) && !url.startsWith(origin+'/')) { external.push(url); return route.abort(); }
            return route.continue();
        });
        await page.goto(origin+'/popup/');
        await page.frameLocator('#gift-preview').locator('.popup-recipient').first().waitFor();
        await assertCleanBackdrop(page.frameLocator('#gift-preview'));
        assert.equal((await page.locator('#gift-authors').inputValue()).split('\n').length, 49);
        assert.equal((await page.locator('#gift-messages').inputValue()).split('\n').length, 404);
        await page.locator('#preview-fullscreen').scrollIntoViewIfNeeded();
        assert(await page.locator('#preview-fullscreen').evaluate(button => { const r=button.getBoundingClientRect(); return Boolean(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#preview-fullscreen')); }), 'Preview button must not be covered by the header');
        const tabs = context.pages().length;
        const open = () => width<600 ? page.locator('#preview-fullscreen').tap() : page.locator('#preview-fullscreen').click();
        await open(); await page.locator('#full-preview[open]').waitFor();
        assert.equal(context.pages().length, tabs, 'Full preview must not open a blocked new window');
        const full = page.frameLocator('#full-gift-preview');
        await full.locator('.popup-recipient').first().waitFor();
        await assertCleanBackdrop(full);
        assert.equal(await full.locator('.popup-recipient').first().innerText(), 'To: 你');
        const position = await full.locator('.popup-recipient').first().evaluate(element => {
            const r=element.getBoundingClientRect(), p=element.closest('.system-popup').getBoundingClientRect();
            return {left:r.left-p.left,top:r.top-p.top};
        });
        assert(position.left>=0 && position.left<=35 && position.top>=0 && position.top<=32, 'To must be in the top-left corner of its popup');
        assert.equal(await full.locator('.recipient-line').count(), 0);
        if(width===1440 || width===390) {
            await page.waitForTimeout(700);
            await page.screenshot({path:resolve(out,`popup-full-${width}.png`)});
        }
        await page.locator('#close-full-preview').click();
        await page.waitForFunction(()=>!document.getElementById('full-preview').open && document.getElementById('full-gift-preview').srcdoc==='');
        await open(); await page.locator('#full-preview[open]').waitFor(); await page.keyboard.press('Escape');
        await page.waitForFunction(()=>!document.getElementById('full-preview').open);

        if(width===1440) {
            const pending=page.waitForEvent('download'); await page.getByRole('button',{name:'下载专属祝福',exact:true}).click();
            const download=await pending; const file=resolve(out,'popup-complete-template.html'); await download.saveAs(file);
            const html=await readFile(file,'utf8'); const config=JSON.parse(/<script id="blessing-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1]);
            assert.equal(html.includes('codeBackground'), false);
            assert.equal(html.includes('const wish ='), false);
            assert.deepEqual(config.messages, library.messages); assert.deepEqual(config.authors, library.authors); assert.equal(config.popupTypes.length,20);
            const saved=await context.newPage(); await saved.goto(pathToFileURL(file).href); await saved.locator('.popup-recipient').first().waitFor();
            await assertCleanBackdrop(saved);
            assert.equal(await saved.locator('.popup-recipient').first().innerText(),'To: 你'); await saved.close();
            await page.locator('#gift-authors').fill('甲\n乙');
            await page.locator('[data-action="add-author"]').click(); await page.keyboard.type('新增署名');
            assert.equal(await page.locator('#gift-authors').inputValue(),'甲\n乙\n新增署名');
            await page.locator('#gift-authors').fill('修改后的署名\n新增署名');
            await page.waitForFunction(()=>document.getElementById('author-count').textContent.includes('2'));
            await page.locator('[data-action="restore-authors"]').click(); assert.equal((await page.locator('#gift-authors').inputValue()).split('\n').length,49);
            await page.locator('[data-action="clear-authors"]').click(); assert.equal(await page.locator('#gift-authors').inputValue(),'');
            assert.match(await page.locator('#form-status').innerText(),/署名/);
            await page.locator('#gift-authors').fill('署名甲\n署名乙');
            await page.locator('#gift-title').fill('给星星的小惊喜'); await page.locator('#gift-recipient').fill('星星');
            await page.locator('#gift-messages').fill('{recipient}要天天开心');
            await page.waitForTimeout(500);
            const inline=page.frameLocator('#gift-preview'); await inline.locator('.message-text').first().filter({hasText:'星星要天天开心'}).waitFor();
            await page.locator('[data-action="restore-messages"]').click(); assert.equal((await page.locator('#gift-messages').inputValue()).split('\n').length,404);
            await page.screenshot({path:resolve(out,'popup-editor-restored.png'),fullPage:true});
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        assert.deepEqual(errors,[]); assert.deepEqual(external,[]);
        results.push({width,pass:true,cleanBackdrop:true,templateMessages:404,editableAuthors:49,popupStyles:20,normalClick:true,modalPreview:true,toTopLeft:position});
        await context.close();
    }
    console.log(JSON.stringify(results,null,2));
} catch(error) { results.push({pass:false,error:error.stack}); console.error(error); process.exitCode=1; }
finally { await writeFile(resolve(out,'popup-test-results.json'),JSON.stringify(results,null,2)); await browser.close(); await new Promise(done=>server.close(done)); }
