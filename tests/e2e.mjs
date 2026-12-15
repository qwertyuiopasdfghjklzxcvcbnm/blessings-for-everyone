import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, copyFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createSiteServer } from '../scripts/serve.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'verification');
await mkdir(out, { recursive: true });
await mkdir(resolve(out, 'downloads'), { recursive: true });
const server = createSiteServer(resolve(root, 'dist'));
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let executablePath = process.env.CHROME_PATH;
if (!executablePath && process.platform === 'win32') {
    const local = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright/chromium-1248/chrome-win64/chrome.exe');
    try { await access(local); executablePath = local; } catch {}
}
// Match the full Chromium used locally, not the separate headless-shell build.
// MediaPipe's video/WebGL path needs the complete browser graphics stack.
const browser = await chromium.launch({ executablePath, ...(executablePath ? {} : { channel: 'chromium' }), headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream'] });
const results = [];
const contexts = [];
const observations = [];
async function newPage(options = {}) {
    const context = await browser.newContext({ acceptDownloads: true, ...options });
    contexts.push(context);
    const page = await context.newPage();
    const external = [], errors = [], failed = [], consoleMessages = [];
    observations.push({ page, external, errors, failed, consoleMessages });
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) consoleMessages.push(message.text().slice(0, 3000)); });
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => failed.push({ url: request.url().slice(0, 200), error: request.failure()?.errorText }));
    await page.route('**/*', route => {
        const url = route.request().url();
        if (/^https?:/i.test(url) && !url.startsWith(origin + '/')) { external.push(url); return route.abort(); }
        return route.continue();
    });
    return { page, context, external, errors, failed };
}
async function treeReady(page, photos) {
    await page.waitForFunction(count => window.christmasDiagnostics?.().frames >= 3 && christmasDiagnostics().photoCount === count, photos, { timeout: 90000 });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('loader')).display === 'none');
}
function verified(t) { assert.deepEqual(t.errors, []); assert.deepEqual(t.external, []); }
try {
    // Generate the catalogue image from the real, empty-photo Christmas scene.
    const tree = await newPage({ viewport: { width: 720, height: 720 }, permissions: ['camera'] });
    await tree.page.goto(origin + '/christmas/'); await treeReady(tree.page, 0);
    const clean = await tree.page.addStyleTag({ content: '#ui-panel,#camera-container,#touch-controls{visibility:hidden!important}' });
    await tree.page.screenshot({ path: resolve(root, 'assets/previews/tree.png') });
    await copyFile(resolve(root, 'assets/previews/tree.png'), resolve(root, 'dist/assets/previews/tree.png'));
    await clean.evaluate(element => element.remove());
    assert.match(await tree.page.locator('#photo-count').innerText(), /0/);
    const samples = await tree.page.evaluate(() => ['#e17b68', '#79a7b3'].map((color, i) => {
        const canvas = document.createElement('canvas'); canvas.width = 120; canvas.height = 90;
        const ctx = canvas.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0, 0, 120, 90); ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif'; ctx.fillText('Photo ' + (i + 1), 18, 50);
        return canvas.toDataURL('image/png').split(',')[1];
    }));
    await tree.page.locator('#file-input').setInputFiles(samples.map((data, i) => ({ name: `synthetic-${i}.png`, mimeType:'image/png', buffer: Buffer.from(data, 'base64') })));
    await tree.page.waitForFunction(() => christmasDiagnostics().photoCount === 2);
    await tree.page.getByRole('button', { name: '🔎 照片', exact: true }).click();
    assert([0, 1].includes(await tree.page.evaluate(() => christmasDiagnostics().zoomedIndex)));
    await tree.page.getByRole('button', { name: '🎄 聚合', exact: true }).click();
    const downloadWait = tree.page.waitForEvent('download');
    await tree.page.locator('#btn-download').click();
    const treeDownload = await downloadWait;
    const savedTree = resolve(out, 'downloads/personal-tree.html');
    await treeDownload.saveAs(savedTree);
    const treeHTML = await readFile(savedTree, 'utf8');
    const configMatch = /<script id="blessing-data" type="application\/json">([\s\S]*?)<\/script>/.exec(treeHTML);
    const data = JSON.parse(configMatch[1]);
    assert.equal(data.photos.length, 2);
    assert(data.photos.every(url => url.startsWith('data:image/jpeg;base64,')));
    const fresh = await newPage(); await fresh.page.goto(origin + '/christmas/'); await treeReady(fresh.page, 0);
    verified(fresh); await fresh.context.close();
    const offline = await newPage(); await offline.page.goto(pathToFileURL(savedTree).href); await treeReady(offline.page, 2);
    assert.equal(await offline.page.title(), 'Merry Christmas - Inertia Engine v8.0');
    assert.equal(await offline.page.locator('h1').innerText(), 'MERRY CHRISTMAS');
    assert.equal(await offline.page.locator('.instructions').evaluate(element => element.tagName), 'DIV');
    assert.match(await offline.page.locator('.instructions').innerText(), /握拳.*聚合圣诞树/);
    for (const selector of ['#btn-download', '#btn-clear', '#photo-count', '.back-link', '.tree-actions', '.local-note']) {
        assert.equal(await offline.page.locator(selector).count(), 0, 'Gift must not contain editor UI: ' + selector);
    }
    assert.equal((await offline.page.locator('body').innerText()).includes('专属'), false);
    assert.equal(await offline.page.locator('#touch-controls').isVisible(), true);
    assert.match(await offline.page.locator('#btn-upload').innerText(), /上传照片.*批量/);
    await offline.page.screenshot({ path: resolve(out, 'christmas-gift-desktop.png') });
    // Keep the original template's upload interaction, without reintroducing an editor.
    await offline.page.locator('#file-input').setInputFiles({ name:'gift-additional.png', mimeType:'image/png', buffer:Buffer.from(samples[0], 'base64') });
    await offline.page.waitForFunction(() => christmasDiagnostics().photoCount === 3);
    verified(offline); await offline.context.close();
    const phoneGift = await newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
    await phoneGift.page.goto(pathToFileURL(savedTree).href); await treeReady(phoneGift.page, 2);
    assert.equal(await phoneGift.page.locator('#btn-download').count(), 0);
    await phoneGift.page.getByRole('button', { name:'✨ 散开', exact:true }).tap();
    assert.equal(await phoneGift.page.evaluate(() => christmasDiagnostics().mode), 'SCATTER');
    await phoneGift.page.screenshot({ path: resolve(out, 'christmas-gift-mobile.png') });
    verified(phoneGift); await phoneGift.context.close();
    await tree.page.locator('#btn-clear').click(); await tree.page.waitForFunction(() => christmasDiagnostics().photoCount === 0);
    assert.equal(await tree.page.locator('#btn-download').count(), 1);
    await tree.page.locator('#file-input').setInputFiles({ name: 'broken.jpg', mimeType:'image/jpeg', buffer: Buffer.from('not an image') });
    await tree.page.waitForFunction(() => !document.getElementById('btn-upload').disabled && document.getElementById('upload-status').textContent.includes('无效'));
    await tree.page.getByRole('button', { name:'开启摄像头', exact: true }).click();
    await tree.page.waitForFunction(() => christmasDiagnostics().inferenceCount >= 2 || document.getElementById('camera-container').dataset.phase === 'error', null, { timeout: 120000 });
    assert.equal(await tree.page.locator('#camera-container').getAttribute('data-phase'), 'running', (await tree.page.locator('#status-pill').innerText()) + '\n' + JSON.stringify(observations[0].consoleMessages));
    assert.equal(await tree.page.locator('video').evaluate(video => getComputedStyle(video).opacity), '1');
    await tree.page.getByRole('button', { name:'关闭摄像头', exact: true }).click();
    await tree.page.waitForFunction(() => !document.querySelector('video').srcObject);
    verified(tree);
    results.push({ test:'Christmas: editor has zero initial photos and export/clear; saved gift matches original panel with no nested editor; photos persist offline; original upload works; mobile gift controls; visitor isolation; corrupt image; local camera AI', pass:true, downloadedBytes:Buffer.byteLength(treeHTML), externalRequests:tree.external });
    await tree.context.close();

    const popup = await newPage({ viewport: { width:1440, height:1000 } });
    await popup.page.goto(origin + '/popup/');
    assert.equal((await popup.page.locator('#gift-authors').inputValue()).split('\n').length, 49);
    assert.equal((await popup.page.locator('#gift-messages').inputValue()).split('\n').length, 404);
    await popup.page.locator('#preview-fullscreen').click();
    await popup.page.locator('#full-preview[open]').waitFor();
    await popup.page.frameLocator('#full-gift-preview').locator('.popup-recipient').first().waitFor();
    await popup.page.locator('#close-full-preview').click();
    await popup.page.waitForFunction(() => !document.getElementById('full-preview').open);
    await popup.page.locator('#gift-title').fill('给星星的小惊喜');
    await popup.page.locator('#gift-recipient').fill('星星');
    await popup.page.locator('#gift-authors').fill('小耳\n晴天');
    await popup.page.locator('#gift-messages').fill('愿你平安喜乐\n愿好事如期而至');
    await popup.page.waitForTimeout(500);
    const frame = popup.page.frameLocator('#gift-preview');
    await frame.locator('.popup-recipient').first().filter({ hasText:'To: 星星' }).waitFor();
    await popup.page.waitForTimeout(1400);
    assert((await frame.locator('.message-author').allTextContents()).some(text => text.includes('小耳')));
    assert((await frame.locator('.message-author').allTextContents()).some(text => text.includes('晴天')));
    assert.equal(await popup.page.title(), '给星星的小惊喜');
    await popup.page.screenshot({ path: resolve(out, 'popup-editor.png'), fullPage:true });
    const popupWait = popup.page.waitForEvent('download'); await popup.page.getByRole('button', { name:'下载专属祝福', exact: true }).click();
    const popupDownload = await popupWait; const savedPopup = resolve(out, 'downloads/personal-popup.html'); await popupDownload.saveAs(savedPopup);
    const gift = await newPage({ viewport: { width:390, height:844 }, isMobile:true, hasTouch:true });
    await gift.page.goto(pathToFileURL(savedPopup).href); assert.equal(await gift.page.title(), '给星星的小惊喜');
    assert.equal(await gift.page.locator('.popup-recipient').first().innerText(), 'To: 星星');
    await gift.page.getByRole('button', { name:'暂停祝福', exact:true }).tap();
    const count = await gift.page.locator('.system-popup').count(); await gift.page.waitForTimeout(800);
    assert.equal(await gift.page.locator('.system-popup').count(), count);
    await gift.page.getByRole('button', { name:'清空弹窗', exact:true }).tap(); assert.equal(await gift.page.locator('.system-popup').count(), 0);
    verified(gift); await gift.context.close();
    const malicious = '</script><img src=x onerror=window.__xss=1>';
    await popup.page.locator('#gift-recipient').fill(malicious); await popup.page.waitForTimeout(500);
    await frame.locator('.popup-recipient').first().filter({ hasText: malicious }).waitFor();
    assert.equal(await frame.locator('img').count(), 0);
    assert.equal(await popup.page.evaluate(() => window.__xss), undefined);
    await popup.page.locator('#gift-title').fill(''); await popup.page.getByRole('button', { name:'下载专属祝福', exact:true }).click();
    assert.match(await popup.page.locator('#form-status').innerText(), /填写网页标题/);
    verified(popup); await popup.context.close();
    results.push({ test:'Popup: original 404 messages and 49 editable authors; normal-click full preview; To in popup top-left; editable title/signatures/messages; offline download; mobile pause/clear; HTML injection escaping; required fields', pass:true });

    for (const width of [1440,1024,768,390,320]) {
        const t = await newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
        await t.page.goto(origin + '/');
        await t.page.waitForTimeout(900);
        assert.equal((await t.page.locator('h1').innerText()).replace(/\s/g,''), '愿天下有情人终成眷属');
        assert.equal(await t.page.locator('.greeting-card').count(), 3);
        assert.equal(await t.page.locator('.tree-visual img').evaluate(image => image.complete && image.naturalWidth > 0), true);
        assert(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await t.page.screenshot({ path: resolve(out, `home-${width}.png`), fullPage:true });
        await t.page.getByRole('link', { name:/02.*弹窗式祝福/ }).click(); await t.page.locator('#popup-form').waitFor();
        assert(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (width === 390) await t.page.screenshot({ path: resolve(out, 'popup-mobile.png'), fullPage:true });
        verified(t); await t.context.close();
    }
    results.push({ test:'Homepage: exact requested title; three navigation entries; real tree preview; no overflow at 1440/1024/768/390/320; mobile popup editor', pass:true });
    await copyFile(resolve(out, 'home-1440.png'), resolve(root, 'docs/home.png'));
    console.log(JSON.stringify(results, null, 2));
} catch (error) {
    results.push({ test:'FAILED', pass:false, error:error.stack });
    for (const item of observations) {
        if (!item.page.isClosed()) results.push({ test:'browser-diagnostics', url:item.page.url(), errors:item.errors, failed:item.failed, console:item.consoleMessages });
    }
    for (const context of contexts) for (const page of context.pages()) {
        try { await page.screenshot({ path: resolve(out, 'failure.png'), fullPage:true, timeout:5000 }); } catch {}
    }
    console.error(error); process.exitCode = 1;
} finally {
    await writeFile(resolve(out, 'test-results.json'), JSON.stringify(results, null, 2));
    await browser.close(); await new Promise(resolve => server.close(resolve));
}
