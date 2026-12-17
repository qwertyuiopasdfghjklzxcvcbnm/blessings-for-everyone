import { brandSite } from './site-brand.mjs';
import { stageApprovedDemo, setNativeDemo } from './site-demo.mjs';
import { showStartup } from '../src/christmas/startup.mjs';
import { readFile, writeFile, mkdir, cp, copyFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { build } from 'esbuild';
import { greetings } from '../src/catalog.js';
import { safeJSON } from '../src/shared/download.js';
import { buildLove } from './build-love.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const at = path => resolve(root, path);
const output = at('dist');
await mkdir(output, { recursive: true });
await mkdir(at('dist/christmas/assets'), { recursive: true });
await mkdir(at('dist/popup'), { recursive: true });
await mkdir(at('dist/assets/previews'), { recursive: true });
await mkdir(at('verification'), { recursive: true });
let notices = await readFile(at('LICENSE'), 'utf8') + '\n\n' + await readFile(at('THIRD_PARTY_NOTICES.md'), 'utf8') + '\n\n' + await readFile(at('assets/LICENSE-mediapipe.txt'), 'utf8');
notices += '\n\nAwesome-Love-Code\n' + await readFile(at('vendor/awesome-love-code/LICENSE'),'utf8');
for (const name of ['react', 'react-dom', 'three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing', 'fflate']) {
    const folder = at('node_modules/' + name);
    for (const filename of (await readdir(folder)).filter(name => /^licen[cs]e(?:\.|$)/i.test(name))) notices += `\n\n${name}\n` + await readFile(resolve(folder, filename), 'utf8');
}
await writeFile(at('dist/THIRD_PARTY_LICENSES.txt'), notices);
const generated = {};
const files = {
    model: 'assets/hand_landmarker.task',
    simdLoader: 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js',
    simdWasm: 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm',
    nosimdLoader: 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js',
    nosimdWasm: 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm',
    environment: 'assets/potsdamer_platz_1k.hdr'
};
const manifest = { version: 1, assets: {} };
for (const [key, path] of Object.entries(files)) {
    const data = await readFile(at(path));
    generated[key] = (key === 'environment' ? data : gzipSync(data, { level: 9 })).toString('base64');
    manifest.assets[key] = { path, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
    const name = key === 'environment' ? 'environment.hdr' : key === 'model' ? 'hand_landmarker.task' : path.split('/').pop();
    await copyFile(at(path), at('dist/christmas/assets/' + name));
}
await writeFile(at('src/christmas/embedded-assets.js'), `// Generated; not part of the public source tree.\nexport default ${JSON.stringify(generated)};`);
const baseBuild = { bundle: true, write: false, minify: true, charset: 'utf8', format: 'iife', target: ['es2020'], legalComments: 'eof', define: { 'process.env.NODE_ENV': '"production"' } };
const webRuntime = { name: 'site-local-models', setup(build) {
    build.onResolve({ filter: /offline-runtime\.js$/ }, () => ({ path: at('src/christmas/web-runtime.js') }));
} };
const entryPoints = [at('src/christmas/app.jsx')];
const offline = await build({ ...baseBuild, entryPoints, define: { ...baseBuild.define, __CHRISTMAS_GIFT__: 'true' } });
const online = await build({ ...baseBuild, entryPoints, define: { ...baseBuild.define, __CHRISTMAS_GIFT__: 'false' }, plugins: [webRuntime] });
// Preview uses the downloaded gift's component tree, camera and UI with web assets.
const presentation = await build({ ...baseBuild, entryPoints, define: { ...baseBuild.define, __CHRISTMAS_GIFT__: 'true' }, plugins: [webRuntime] });
let template = await readFile(at('src/christmas/template.html'), 'utf8');
const readStyles = await readFile(at('src/christmas/mobile.css'), 'utf8') + '\n' + await readFile(at('src/christmas/additions.css'), 'utf8');
template = template.replace('/*MOBILE_STYLES*/', () => (''));
// Reinsert in the style block, without interpreting JS/CSS replacement tokens.
template = template.replace('</style>', () => `${readStyles}\n</style>`);

function htmlWith(bundle, gift = false) {
    const config = '<script id="blessing-data" type="application/json">{"version":1,"photos":[]}</script>';
    const bootstrap = `<script>(${showStartup.toString()})();</script>`;
    // A downloaded gift is the original presentation, not another editor.
    // Retain the upload button from the user's original template, but none of
    // the website-only download, clear, count, navigation or privacy toolbar.
    const giftPanel = `    <div id="ui-panel">
        <h1>MERRY CHRISTMAS</h1>
        <div class="instructions">
            • <span class="highlight">✊ 握拳</span> : 聚合圣诞树<br/>
            • <span class="highlight">🖐 张开</span> : 星云散开 (自动旋转)<br/>
            • <span class="highlight">👌 捏合</span> : 暂停并查看照片<br/>
            • <span class="highlight">👋 挥动</span> : 惯性加速<br/>
            • 也可使用下方按钮 / 拖动旋转
        </div>
        <button id="btn-upload" class="upload-btn" type="button">📷 上传照片 (批量)</button>
        <div id="upload-status" role="status"></div>
        <input type="file" id="file-input" multiple accept="image/*">
    </div>

`;
    const markup = gift ? template
        .replace(/<title>.*?<\/title>/, '<title>Merry Christmas - Inertia Engine v8.0</title>')
        .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Merry Christmas">')
        .replace('<body>', '<body data-page="christmas-gift">')
        .replace(/    <div id="ui-panel">[\s\S]*?(?=    <div id="root">)/, () => giftPanel)
        : template;
    return markup.replace('<!--BLESSING_CONFIG-->', () => config).replace('<!--APP_BUNDLE-->', () => bootstrap + bundle + `<script id="third-party-notices" type="application/json">${safeJSON(notices)}</script>`);
}
const offlineCode = offline.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await writeFile(at('dist/christmas/standalone.html'), htmlWith(`<script data-offline-app>${offlineCode}</script>`, true));
await writeFile(at('dist/christmas/app.js'), online.outputFiles[0].text);
await writeFile(at('dist/christmas/preview.js'), presentation.outputFiles[0].text);
const demoFiles = ['tree-preview.jpg','tree-preview-1.png','tree-preview-2.jpg','tree-preview-3.jpg','tree-preview-1.png'];
const available = await readdir(at('dist/christmas/assets'));
const demoPhotos = demoFiles.filter(name=>available.includes(name)).map(name=>'./assets/'+name);
const runtimeTag = (name,build) => {
    const version = createHash('sha256').update(build.outputFiles[0].contents).digest('hex').slice(0,10);
    return `<script data-tree-runtime src="./${name}.js?v=${version}" defer></script>`;
};
const siteDemo=await stageApprovedDemo(root);
const previewHTML = htmlWith(runtimeTag('preview',presentation), true)
    .replace('<body data-page="christmas-gift">', '<body data-page="christmas-gift" data-demo-photos="'+demoPhotos.join(',')+'">');
await writeFile(at('dist/christmas/preview.html'), setNativeDemo(previewHTML,siteDemo));
await writeFile(at('dist/christmas/index.html'), htmlWith(runtimeTag('app',online)));

const textImports = { name: 'standalone-runtime-text', setup(build) {
    build.onResolve({ filter: /\?text$/ }, args => ({ path: resolve(dirname(args.importer), args.path.slice(0, -5)), namespace: 'text-source' }));
    build.onLoad({ filter: /.*/, namespace: 'text-source' }, async args => ({ contents: await readFile(args.path, 'utf8'), loader: 'text' }));
} };
const popup = await build({ ...baseBuild, entryPoints: [at('src/popup/editor.js')], loader: { '.css': 'text' }, plugins: [textImports] });
await writeFile(at('dist/popup/editor.js'), popup.outputFiles[0].text);
await copyFile(at('src/popup/editor.html'), at('dist/popup/index.html'));
await copyFile(at('src/popup/editor.css'), at('dist/popup/editor.css'));
await copyFile(at('src/shared/site.css'), at('dist/assets/site.css'));
await cp(at('src/guide'), at('dist/guide'), {recursive:true});
await copyFile(at('src/home/home.js'), at('dist/assets/home.js'));
await copyFile(at('assets/favicon.svg'), at('dist/assets/favicon.svg'));
await cp(at('assets/previews'), at('dist/assets/previews'), { recursive: true });
await buildLove(root);
const { buildXmas } = await import('./build-xmas.mjs');
await buildXmas(root,siteDemo);
const treeCovers=JSON.parse(await readFile(at('src/xmas/templates.json'),'utf8'));
const coverVersions={};
for (const {id, thumbnail} of [{id:'tree',thumbnail:'../assets/previews/tree.png'}, ...treeCovers]) {
    const data=await readFile(resolve(at('dist/xmas'),thumbnail));
    coverVersions[id]=createHash('sha256').update(data).digest('hex').slice(0,12);
}
const xmasRevisions={};
for(const id of ['002','005','007','011','019','027']){
    const digest=createHash('sha256').update(await readFile(at('dist/xmas/templates/'+id+'/index.html'))).digest('hex').slice(0,12);
    // The 011 URL used by the preceding gallery release could be cached with
    // old 011 bytes. Give this hosted version a fresh namespace once.
    xmasRevisions[id]=id==='011'?createHash('sha256').update(digest+':album-close-20261217').digest('hex').slice(0,12):digest;
}
const love = await build({ ...baseBuild, entryPoints:[at('src/love/editor.js')],
    define:{ ...baseBuild.define, __CHRISTMAS_COVER_VERSIONS__:JSON.stringify(coverVersions), __XMAS_TEMPLATE_REVISIONS__:JSON.stringify(xmasRevisions), __SITE_DEMO_REVISION__:JSON.stringify(siteDemo?.rev||'') } });
const xmasPage=at('dist/xmas/index.html');
const xmasMarkup=await readFile(xmasPage,'utf8');
const xmasScript=/src="\.\.\/love\/love\.js(?:\?[^"]*)?"/;
if (!xmasScript.test(xmasMarkup)) throw Error('Xmas gallery runtime URL missing');
const xmasRevision=createHash('sha256').update(love.outputFiles[0].contents).digest('hex').slice(0,12);
await writeFile(xmasPage,xmasMarkup.replace(xmasScript,'src="../love/love.js?v='+xmasRevision+'"'));
await writeFile(at('dist/love/love.js'),love.outputFiles[0].text);
await copyFile(at('src/love/index.html'),at('dist/love/index.html'));
await copyFile(at('src/love/love.css'),at('dist/love/love.css'));
const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const cards = greetings.map(item => `<a class="greeting-card card" href="${escape(item.path)}"><div class="cover ${item.id==="christmas"?"tree":escape(item.id)}-visual"><img src="./assets/previews/${escape(item.id)}.svg" width="720" height="440" alt=""></div><span class="greeting-number">${escape(item.number)}</span><div><span class="greeting-title">${escape(item.name)}</span><p>${escape(item.description)}${item.note ? `<span class="greeting-card-note">${escape(item.note)}</span>` : ''}</p></div><span class="greeting-arrow" aria-hidden="true">→</span></a>`).join('\n');
const home = (await readFile(at('src/home/index.html'), 'utf8')).replace('<!--GREETING_LINKS-->', () => cards).replaceAll('<!--GREETING_COUNT-->', String(greetings.length));
await writeFile(at('dist/index.html'), home);
await brandSite(root);
await writeFile(at('verification/asset-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`Built ${greetings.length} greeting pages. Website JS ${(online.outputFiles[0].text.length / 1024 / 1024).toFixed(2)} MiB; standalone ${(offlineCode.length / 1024 / 1024).toFixed(2)} MiB.`);
