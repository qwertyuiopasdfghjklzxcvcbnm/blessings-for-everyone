// Iris-change/shiguang-christmas-tree @ 971f7b0112e8d4a0bf1e6cf2d9a35cb3014bbf72.
// Keep the published browser app unchanged in upstream/. Only adapt the local
// server endpoints, storage and example-card policy at the bundle boundary.
import { readFile, writeFile, mkdir, cp, copyFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { build, transform } from 'esbuild';

function patch(text, pattern, replacement) {
    if (!pattern.test(text)) throw Error('拾光圣诞：上游资源不匹配 ' + pattern);
    return text.replace(pattern, () => replacement);
}

export async function buildShiguang(root) {
    const source = resolve(root, 'src/xmas/shiguang');
    const upstream = join(source, 'upstream');
    const dest = resolve(root, 'dist/xmas/templates/027');
    const read = name => readFile(join(upstream, name), 'utf8');
    const save = (name, text) => writeFile(join(dest, name), text);
    await mkdir(dest, {recursive:true});

    // A worker resolves imports relative to its own URL, not the embedding iframe.
    let worker = (await transform(await read('hand-worker.bundle.js'))).code;
    worker = patch(worker, /await import\(.+\);/, 'await import("./vision.js");');
    worker = patch(worker, /_0x4ff8e4 = await _0x543858.+;/,
        '_0x4ff8e4 = await _0x543858.forVisionTasks(new URL("./wasm", self.location).href);');
    worker = patch(worker, /_0x3faa23\[.+? = .+?;/,
        '_0x3faa23.modelAssetPath = new URL("./hand_landmarker.task", self.location).href;');
    await save('hand-worker.bundle.js', worker);
    const vision = resolve(root, 'node_modules/@mediapipe/tasks-vision');
    await build({stdin:{contents:'export {FilesetResolver,HandLandmarker} from "@mediapipe/tasks-vision"',resolveDir:root},
        bundle:true,format:'esm',minify:true,outfile:join(dest,'vision.js')});
    await cp(join(vision,'wasm'),join(dest,'wasm'),{recursive:true});
    for (const file of ['hand_landmarker.task','LICENSE-mediapipe.txt'])
        await copyFile(join(root,'assets',file),join(dest,file));

    let app = (await transform(await read('app.bundle.js'))).code;
    app = patch(app, /new Worker\(new URL\(.+?, import\.meta\.url\)\)/,
        'new Worker(new URL("./hand-worker.bundle.js", document.baseURI))');
    app = patch(app, /let _0x444eda = await fetch\(.+;/, 'let _0x444eda = {ok:true, json:()=>giftConfig};');
    // Fallback for WebViews without worker-side VideoFrame / OffscreenCanvas.
    app = patch(app, /_0x48ec05 = await import\(.+;/,
        '_0x48ec05 = await import(new URL("./vision.js",document.baseURI).href);');
    app = patch(app, /_0x32e9ea = await _0x73c75e.+;/,
        '_0x32e9ea = await _0x73c75e.forVisionTasks(new URL("./wasm",document.baseURI).href);');
    app = patch(app, /_0xd2198a\[.+? = .+?, _0xd2198a\[.+?;/,
        '_0xd2198a.modelAssetPath = new URL("./hand_landmarker.task",document.baseURI).href; _0xd2198a.delegate = "GPU";');
    // The project's pinned Tasks Vision 0.10.0 needs width/height. Transfer a
    // bitmap instead of VideoFrame (displayWidth/displayHeight); the worker
    // already disposes its input in finally.
    app = patch(app, /new VideoFrame\(_0x44eb6a,.+?\}\)/,'await createImageBitmap(_0x44eb6a)');
    app = patch(app, /typeof VideoFrame/,'typeof createImageBitmap');
    // Keep the particle silhouette within portrait viewports while morphing.
    const frameHook = /this\[_0x2af84e\("7Yov", 1917\).+?\]\(_0x13daa9, _0x4fa599\);/;
    app = patch(app, frameHook, 'fitPortrait(this,_0x13daa9);this.updateTreeDetails(_0x13daa9,_0x4fa599);');
    // Le() normally fills missing slots with example cards. Only use real pictures.
    app = patch(app, /let _0x30f85d = w\[.+?;/,
        'let _0x30f85d = Math.min(w.photos.length,w.lighting.photoCount);');
    // The in-page uploader replaces all pictures; show the new set without padding.
    app = patch(app, /_0x40f597\[[^\]]+\]\(\(_0x321270\) => .+?\), Le\(\)/,
        '_0x40f597.forEach(photo=>w.addPhoto(photo)), setPhotoCount(_0x40f597.length), Le()');
    const bridge = await read('../bridge.js');
    const three = join(upstream,'vendor/three');
    const result = await build({stdin:{contents:bridge+'\n'+app,resolveDir:upstream},bundle:true,format:'iife',
        alias:{'three/addons':join(three,'examples/jsm'),three:join(three,'build/three.module.js')},
        minify:true,write:false,charset:'utf8'});
    const js = result.outputFiles[0].text;
    const revision = createHash('sha256').update(js).digest('hex').slice(0,12);
    await save('shiguang.js',js);
    const photos = [];
    for(let i=1;i<=7;i++){
        const name='demo-'+i+'.jpg';
        await copyFile(join(source,'../masked-005',i+'.jpg'),join(dest,name));
        photos.push(name);
    }
    const css = await read('christmas.css')+'\n'+await read('../layout.css');
    let html = (await read('index.html'))
        .replace(/<link rel="stylesheet".+?<\/script>/,()=>'<style>'+css+'</style>')
        .replace('href="/"','href="#scene"')
        .replace('initial-scale=1','initial-scale=1,viewport-fit=cover')
        .replace('点击下方缩略图，先看一张示例照片','放入照片，轻点照片球查看')
        .replace('</nav>','<button id="view-photo" disabled><span>▧</span>照片</button></nav>')
        .replace('<body>','<body>\n<!-- 拾光圣诞 · Iris-change · https://github.com/Iris-change/shiguang-christmas-tree -->');
    const script = /<script type="module" src="\/app\.bundle\.js"><\/script>/;
    await save('index.html',patch(html,script,
        '<script data-demo="'+photos.join(',')+'" src="./shiguang.js?v='+revision+'"></script>'));
    await save('standalone.html',patch(html,script,
        '<script data-xmas-offline>'+js.replace(/<\/script/gi,'<\\/script')+'</script>'));
}
