import {buildShiguang} from './build-shiguang.mjs';
import {stageShiguangCredits} from './shiguang-credits.mjs';
import {loadPolarVision} from '../src/xmas/polar-vision.mjs';
import {fitPolarTree} from '../src/xmas/polar-framing.mjs';
import {bindPolarPhotoPick} from '../src/xmas/polar-photo-pick.mjs';
import {setGalaxyDemo,galaxyRuntime} from './site-demo.mjs';
import {cameraPanel} from '../src/xmas/camera-panel.mjs';
import {buildH5} from './build-h5.mjs';
import {adaptLetterEditor} from './letter-editor.mjs';
import * as controls from './xmas-controls.mjs';
const injectPad = adapter => '\n;('+adapter.toString()+')('+controls.mount.toString()+');\n';
import {readFile,writeFile,mkdir,readdir,cp} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {standalone} from './standalone-xmas.mjs';

const read = file=>readFile(file,'utf8');
const noImports=/<script type="importmap">[\s\S]*?<\/script>/g;
const local=s=>s.replace("import { create } from 'zustand'","import create from 'zustand'").replaceAll('https://gh-proxy.org/https://raw.githubusercontent.com/MuQY1818/MerryChristmas/main/','./')
    .replace(/<link[^>]*https:\/\/fonts\.[^>]+>/g,'').replace(/@import url\('https:\/\/fonts[^;]*?[^)]*\);/g,'')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@[\d.]+\/wasm/g,'./vision')
    .replace(/https:\/\/storage\.googleapis\.com\/mediapipe-models\/[^"'`\s]+\.task/g,'./hand_landmarker.task')
    .replace(/https:\/\/fonts\.gstatic\.com\/[^"]+/g,'./font.woff2')
    .replace('<Environment preset="city"','<Environment files="./environment.hdr"')
    .replace(/https:\/\/cdn\.pixabay\.com\/[^"]+\.mp3/,'./bells.mp3');
async function bundle(options) {
    return (await build({bundle:true,format:'iife',jsx:'automatic',minify:true,write:false,
        define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'local',setup(b){
            b.onLoad({filter:/WiseWong6.*\.tsx?$/},async({path})=>({contents:local(await read(path)).replace('photos: [],','photos: window.__loveTemplateConfig?.initialPhotos ?? [],')
                .replace('if (results.landmarks.length > 0) {','if (results.landmarks.length > 0) { window.padView=false;')
                .replace('setIsGestureActive(false);','if(!window.padView)setIsGestureActive(false);')
                .replace('setTargetStrength(1.0);','if(!window.padView)setTargetStrength(1.0);')
                .replace('setCameraParallax(0, 0);','if(!window.padView)setCameraParallax(0, 0);')
                + (path.endsWith('useTreeStore.ts') ? injectPad(controls.gifts) : ''),loader:'tsx'}));
        }}],...options})).outputFiles[0].contents;
}
export async function buildXmas(root,siteDemo=null) {
    const at=p=>resolve(root,p), out=at('dist/xmas'), deps=at('assets/xmas-deps');
    const entries=JSON.parse(await read(at('src/xmas/templates.json')));
    await mkdir(out,{recursive:true});
    const page=(await read(at('src/love/index.html'))).replace('下载我的作品 ZIP','下载我的作品 HTML').replace('class="love-page"','class="love-page xmas-page"')
        .replaceAll('./love.','../love/love.').replaceAll('表白模板','圣诞树模板')
        .replace('love.css?v=mobile-pan1','love.css?v=options1')
        .replace('AWESOME LOVE CODE','CHRISTMAS TREES').replace('换一种方式，说喜欢你。','挑一棵圣诞树。')
        .replace('34 个原版网页模板。选一个心动的，改成你想说的话。','从 '+(entries.length+1)+' 棵圣诞树里挑一棵，写下你的祝福。')
        .replace(/解压后打开 index\.html；.*?纯动画/,'单个 HTML 保存标题、文案和原版素材，下载后用浏览器打开。预览时临时选取的照片不写入文件。纯动画')
        .replace(/模板来自 <a .*?<\/footer>/,'每棵树的作者与原作链接见编辑页。<a href="#preview=tree">用自己的照片制作圣诞树 ↗</a></footer>');
    await writeFile(resolve(out,'index.html'),await stageShiguangCredits(root,out,page));
    await cp(at('src/xmas/previews'),resolve(out,'previews'),{recursive:true});
    for(const entry of entries){
        if(entry.editor==='shiguang'){
            await buildShiguang(root);
            const archive=await readFile(resolve(out,'templates',entry.id,'standalone.html'));
            entry.htmlBytes=archive.length;
            entry.source='https://github.com/'+entry.repo+'/tree/'+entry.commit;
            console.log('Christmas',entry.id,entry.htmlBytes);
            continue;
        }
        if(entry.h5){await buildH5(root,entry);continue;}
        const {id,repo,commit}=entry, dir=at('vendor/xmas/'+repo.split('/')[0]);
        const path=p=>resolve(dir,p), files={};
        let hostedGalaxy,masked005Revision;
        const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim();
        if(git('rev-parse','HEAD')!==commit || git('status','--porcelain'))throw Error('Check source: '+repo);
        entry.source='https://github.com/'+repo+'/tree/'+commit;
        const copy=async(name,source=path(name))=>{files[name]=await readFile(source)};
        const put=(name,text)=>{files[name]=Buffer.from(text)};
        const names=git('ls-files','-z').split('\0').filter(Boolean);
        const include=async pattern=>{for(const n of names)if(pattern.test(n)&&!n.endsWith('.wav')&&!n.includes('.DS_Store'))await copy(n)};
        await include(/^LICENSE/);
        put('UPSTREAM.txt',entry.source+'\n'+(files.LICENSE?'See LICENSE':'No upstream LICENSE file; local preview only.')+'\n');
        let html=await read(path(id==='008'?'christmas.html':id==='007'?'圣诞树.html':'index.html'));
        if(['002','005','008'].includes(id)){
            const css=await read(at('src/xmas/camera-panel.css'));
            html=html.replace('</head>',()=>'<style>'+css+'</style></head>');
        }
        if(id==='001'){
            await copy('favicon.ico');
            // Translate both the static controls and the names used during playback.
            const labels = [
                ['lang="en"','lang="zh-CN"'],
                ['We Wish You a Merry Christmas','祝你圣诞快乐'],
                ['We Wish You','祝你圣诞快乐'],
                ['Merry Christmas!','圣诞快乐！'], ['Merry Christmas','圣诞快乐'],
                ['Toggle Snow','开关飘雪'], ['Toggle Lights','开关彩灯'],
                ['Play Music','播放音乐'], ['Stop Music','停止播放'],
                ['Add Ornament','添加挂饰'], ['Now Playing: ','正在播放：'],
                ['Jingle Bells','铃儿响叮当'], ['O Christmas Tree','哦，圣诞树'],
                ['Silent Night','平安夜'], ['Deck the Halls','装饰大厅'],
                ['May your days be merry and bright!','愿你的每一天都明亮又快乐！']
            ];
            for(const [original,translated] of labels)html=html.replaceAll(original,translated);
        }
        if(id==='002'){
            if(!html.includes('const app = new App();') || !html.includes('this._focusWorldPos.set(0, 2, 35);'))
                throw Error('002 frame integration needs review');
            html=html.replace('const app = new App();',tag=>tag+injectPad(controls.polar)+'\n;('+fitPolarTree.toString()+')(app,CONFIG,STATE);\n;('+bindPolarPhotoPick.toString()+')(app,STATE,THREE);\n')
                .replace('if (this.gestureHoldCounter > requiredFrames &&','if (!STATE.pointerPhotoFocus && this.gestureHoldCounter > requiredFrames &&')
                .replace('this._focusWorldPos.set(0, 2, 35);',`
                            // Keep the selected photo large after fitting the whole tree.
                            const tan=Math.tan(this.camera.fov*Math.PI/360);
                            const depth=9.5/(Math.min(this.camera.aspect,1)*tan);
                            const viewZoom=this.camera.position.z/(this.camera.userData.polarFitZ||this.camera.position.z);
                            this._focusWorldPos.set(0,this.camera.position.y,this.camera.position.z-depth);
                `)
                .replace('开始体验</button>', '手势体验</button><button onclick="window.startMouseOnly()" style="display:block;margin:10px auto;padding:12px 30px;border-radius:26px;cursor:pointer">直接用按钮</button>');
            // The parser can show the tutorial seconds before the ES module is ready.
            html=html.replace(/<button onclick="window.start/g,'<button disabled onclick="window.start')
                .replace('手势体验</button>','加载中…</button>')
                .replace(/if \('serviceWorker' in navigator\) \{[\s\S]*?\n        \}/,'');
            html=html.replace('let photoFiles = [];', 'let photoFiles = window.__loveTemplateConfig?.initialPhotos; if (!photoFiles)');
            await include(/^(photos|libs|hand_models)\//);
            put('photos.json',JSON.stringify(names.filter(n=>/^photos\/.*\.(png|jpe?g|webp)$/i.test(n))));
            html=html.replaceAll("'/api/photos'","'./photos.json'").replaceAll("'/photos.json'","'./photos.json'")
                .replace('vision_bundle.mjs','vision_bundle.js');
            // Keep the original gesture mapping and animation; replace only camera startup.
            const start=html.indexOf('async init()',html.indexOf('class Vision {'));
            const predict=html.indexOf('predict() {',start);
            if(start<0||predict<0)throw Error('002 vision integration needs review');
            html=(html.slice(0,start)+html.slice(predict))
                .replace('if (!this.gestureRecognizer) return;', 'if (app.vision!==this || !this.gestureRecognizer) return;')
                .replace('const results = this.gestureRecognizer.recognizeForVideo(this.video, now);',`
                    let results;
                    try{
                        results=this.gestureRecognizer.recognizeForVideo(this.video,now);
                        this.video.dataset.inference='ok';
                    }catch(error){
                        console.warn('002 gesture inference:',error);
                        this.failed('手势识别中断');
                        return;
                    }`)
                .replace(/window.startWithGesture = function \(\) \{[\s\S]*?(?=window.startMouseOnly = function)/,()=>`
                const polarCamera=(${cameraPanel.toString()})('002',document.getElementById('webcam'),async (signal,report,failed)=>{
                    const vision=app.vision=new Vision();
                    vision.failed=failed;
                    signal.addEventListener('abort',()=>{
                        app.vision=null;
                        vision.cursor.style.display='none';
                        delete vision.video.dataset.inference;
                        vision.gestureRecognizer?.close();
                        vision.statusEl.textContent='按钮模式';
                    },{once:true});
                    const ios=getIOSVersion();
                    const ready=await (${loadPolarVision.toString()})(FilesetResolver,GestureRecognizer,signal,report,ios&&ios<17);
                    if(signal.aborted){ready?.recognizer.close();return}
                    vision.gestureRecognizer=ready.recognizer;
                    STATE.isLowPerformance=vision._isLowPerformance=ready.cpu;
                    vision.statusEl.textContent='手势识别已开启';
                    vision.predict();
                    if(!signal.aborted)showGestureGuideHint();
                },'握拳聚合 · 张开散开 · 食指向上看照片');
                for(const b of document.querySelectorAll('#tutorial-overlay button[disabled]')){
                    if(b.getAttribute('onclick')?.includes('startWithGesture'))b.textContent='手势体验 · 开启摄像头';
                    b.disabled=false;
                }
                window.startWithGesture=()=>{window.startMouseOnly();polarCamera.start()};
                `);
            files['libs/mediapipe/vision_bundle.js']=files['libs/mediapipe/vision_bundle.mjs'];
            delete files['libs/mediapipe/vision_bundle.mjs'];
        }
        if(id==='004'){
            html=html.replace(/<head>/i,'<head><meta name="viewport" content="width=device-width,initial-scale=1">');
            await include(/^(script\.js|style\.css|jingle-bells\.mp3)$/);
            for(const name of await readdir(deps))if(name.endsWith('.min.js'))await copy(name,resolve(deps,name));
            html=html.replaceAll('https://cdn.jsdelivr.net/npm/gsap@3/dist/','./');
        }
        if(id==='005'){
            html=html.replace('<audio id="bgm"', '<audio preload="none" id="bgm"');
            await include(/^(assets\/|libs\/|style.css)/);
            // Never emit the upstream unmasked portraits, including inside offline HTML.
            const maskedNames = Object.keys(files).filter(name=>name.startsWith('assets/photos/'));
            if(maskedNames.length!==18)throw Error('005 default album asset set changed');
            for(let n=1;n<=18;n++){
                const name='assets/photos/'+n+'.jpg';
                if(!files[name])throw Error('005 default photo missing: '+n);
                await copy(name,at('src/xmas/masked-005/'+n+'.jpg'));
            }
            masked005Revision=(await import('node:crypto')).createHash('sha256')
                .update(Buffer.concat(maskedNames.sort().map(name=>files[name]))).digest('hex').slice(0,12);
            put('style.css',files['style.css'].toString()+'\n'+await read(at('src/xmas/album-layout.css')));
            const album=(await read(at('src/xmas/album-camera.js'))).replace('mountCamera(',()=> '('+cameraPanel.toString()+')(').replace('mountAlbumPad(',()=> '('+controls.mount.toString()+')(');
            // The camera may be denied before even the first photo has decoded.
            const original=local(await read(path('script.js')))
                .replace('img.src = src;', "img.fetchPriority='low';img.src = src;")
                .replace("treeParticles.push(new PhotoParticle(rX, y, rZ, img, 'photo'));",
                    "const photo = new PhotoParticle(rX, y, rZ, img, 'photo'); photo.slot=i; treeParticles.push(photo);")
                .replace("if (this.type === 'photo' && this.img) {",
                    "if (this.type === 'photo' && loadedImages.length) this.img=loadedImages[this.slot % loadedImages.length]; if (this.type === 'photo' && this.img) {")
                .replace('gradient.addColorStop(0, this.color);',"gradient.addColorStop(0, this.color || '#FFD700');");
            const start=original.indexOf('const hands = new Hands(');
            const end=original.indexOf('function pad2(',start);
            if(start<0 || end<start)throw Error('005 camera integration needs review');
            put('script.js',original.slice(0,start).replace('photos: Array.from({length: 18}', 'photos: window.__loveTemplateConfig?.initialPhotos ?? Array.from({length: 18}')+album+'\n'+original.slice(end).replace('if (currentState === STATE.GALLERY) {',tag=>
                'if(manualGrowth){currentScale=Math.min(1,currentScale+.02);drawFancyTree(canvasCtx,currentScale);return;} '+tag));
            html=html.replace('正在准备魔法... (请允许摄像头权限)','正在准备手势识别…')
                .replace(/<script src="libs\/mediapipe\/camera_utils.js"><\/script>/,'');
        }
        if(['006','007','008'].includes(id)){
            const wasm=at('node_modules/@mediapipe/tasks-vision/wasm');
            for(const n of await readdir(wasm))await copy('vision/'+n,resolve(wasm,n));
            await copy('hand_landmarker.task',at('assets/hand_landmarker.task'));
            await copy('LICENSE-mediapipe.txt',at('assets/LICENSE-mediapipe.txt'));
        }
        if(id==='006'){
            for(const n of ['tailwind.js','font.woff2'])await copy(n,resolve(deps,n));
            await copy('bells.mp3',at('vendor/xmas/krishnachoudhary1969/jingle-bells.mp3'));
            await copy('LICENSE-bells.txt',at('vendor/xmas/krishnachoudhary1969/LICENSE'));
            await copy('environment.hdr',at('assets/potsdamer_platz_1k.hdr'));
            files['app.js']=await bundle({entryPoints:[path('index.tsx')]});
            html=html.replace(noImports,'').replace('https://cdn.tailwindcss.com','./tailwind.js').replace('type="module" src="/index.tsx"','defer src="./app.js"');
        }
        if(id==='007'){
            html=adaptLetterEditor(html);
            const drag=await read(at('src/xmas/letter-drag.js'));
            html=html.replace("cvs.addEventListener('click', function (e) {",tag=>drag+'\n'+tag)
                .replace('state.rot += dt *', 'if (!dragStart) state.rot += dt *')
                .replace('var unit = Math.min(H * 0.455, W * 0.92)',
                    'var treeSpace = Math.max(1, H - letterHeader - letterFooter);\n' +
                    '    var unit = Math.min(H * .59, treeSpace * .735, W * 1.04)')
                .replace('var tilt = CAM.tilt + state.pitch','var tilt = CAM.tilt + (state.dragTilt||0) + state.pitch')
                .replace('H * (CAM.cy + 0.10 * state.immK)',
                    '(letterHeader + treeSpace * .55) * (1 - state.immK) + H * .5 * state.immK');
            if (!html.includes('var treeSpace =') || !html.includes('function fitLetterControls'))
                throw Error('007 framing or drag integration needs review');
            // Ship the small SDK with the page. Load the large model only on demand;
            // the standalone builder already embeds the same model and both WASM variants.
            const sdk=await bundle({globalName:'MP',charset:'utf8',stdin:{resolveDir:root,
                contents:"export {FilesetResolver,HandLandmarker} from '@mediapipe/tasks-vision'" }});
            const camera=await read(at('src/xmas/letter-camera.js'));
            function section(start,end,replacement=''){
                const i=html.indexOf(start),j=html.indexOf(end,i+start.length);
                if(i<0||j<0)throw Error('007 camera integration needs review: '+start);
                html=html.slice(0,i)+replacement+'\n'+html.slice(j);
            }
            section("window.addEventListener('pagehide'",'/* =========================================================');
            section('var MP_CDN','var qs =',"var MP_WASM = './vision'; var MP_MODEL = './hand_landmarker.task';");
            section('var MP = null;', 'async function listCameras()',Buffer.from(sdk).toString('utf8'));
            section('async function enableGesture()', 'var HAND_CONN =',camera);
            section('function detectLoop(ts)', 'function classify(');
            html=html.replace(/<script id="handModelB64"[^>]*>[\s\S]*?<\/script>/,'')
                .replace('id="btnGesture"', 'id="btnGesture" disabled')
                .replace("$('btnGesture').addEventListener('click', enableGesture);",tag=>tag+" $('btnGesture').disabled=false;")
                .replace('async function acquireCamera()', 'async function acquireCamera(signal)')
                .replaceAll(", 'CAMERA_TIMEOUT');",", 'CAMERA_TIMEOUT',signal);")
                .replace('var cams = await listCameras();',"if(signal.aborted||lastErr?.name==='NotAllowedError')throw lastErr; var cams = await listCameras();")
                .replace("diagLine('getUserMedia #","if(signal.aborted)throw Error('Cancelled'); diagLine('getUserMedia #")
                .replace("diagLine('换设备 #","if(signal.aborted)throw Error('Cancelled'); diagLine('换设备 #")
                .replace('<span class="dot"></span>','<span class="dot"></span><button type="button" id="retryGesture" hidden>重试手势</button>')
                .replace('</style>',`
                    #retryGesture{position:absolute;top:45%;left:50%;transform:translate(-50%,-50%);white-space:nowrap;
                        border-radius:20px;border:1px solid #ffe3ab88;color:#ffe3ab;background:#171410e8;
                        padding:9px 12px;font-size:12px;cursor:pointer;pointer-events:auto}
                    .cam .tag{letter-spacing:0;background:#0008;padding:2px 4px;border-radius:4px}
                    @media(max-width:700px){.cam{bottom:auto;top:calc(60px + env(safe-area-inset-top))}}
                </style>`)
                .replaceAll('✋</i>手势','✋</i>开启摄像头')
                .replace('window.__xmas = {',tag=>injectPad(controls.letter)+tag);
            html=html.replace(/buildParticles\(\);\s+ensurePhotos\(\);/, `buildParticles();
                const initial = window.__loveTemplateConfig?.initialPhotos;
                if (!initial) ensurePhotos();
                else Promise.all(initial.map(loadImage)).then(images => {
                    images.forEach((img,i)=>{ if(img) pushPhoto({img,src:initial[i]}); });
                });`);
        }
        if(id==='008'){
            html=html.replaceAll('\r\n','\n');
            // Keep the live controls and the canvas screenshot labels in sync.
            for(const [label,zh] of Object.entries({'Select Folder':'选择文件夹','Select Files':'选择照片',Screenshot:'截图',Record:'录屏'})){
                html=html.replace('>\n                    '+label+'\n','>\n                    '+zh+'\n')
                    .replace("drawButton('"+label.toUpperCase()+"',","drawButton('"+zh+"',");
            }
            html=html.replace('Screenshot (P)','截图 (P)').replace('Record Video (V)','录屏 (V)');
            await include(/^(images\/|music\/.*\.mp3|config.json|hand_landmarker.task)/);
            const config=JSON.parse(files['config.json']);
            config.loader.maxImages=names.filter(n=>/^images\/\(\d+\)\.jpg$/.test(n)).length;
            put('config.json',JSON.stringify(config));
            await copy('html2canvas.js',resolve(deps,'html2canvas.js'));
            html=html.replace('async function loadPredefinedImages() {', `async function loadPredefinedImages() {
                const initial = window.__loveTemplateConfig?.initialPhotos;
                if (initial) {
                    for(let i=0;i<initial.length;i+=8)
                        await Promise.all(initial.slice(i,i+8).map(loadSingleImage));
                    return;
                }`);
            const player=await read(at('src/xmas/music.js'));
            const section=(start,end,replacement)=>{
                const i=html.indexOf(start), j=html.indexOf(end,i+start.length);
                if(i<0||j<0)throw Error('Missing 008 section: '+start);
                html=html.slice(0,i)+replacement+'\n'+html.slice(j);
            };
            section('function initMusicPlayer()', 'let CONFIG =', player);
            section('const playPauseBtn =', '// ========== 键盘控制', '');
            section('if (STATE.music.audio && STATE.music.isPlaying)', 'PERFORMANCE_STATE.isPausing = false;', 'STATE.music.suspend?.();');
            section('if (STATE.music.audio && STATE.music.isPlaying &&', 'PERFORMANCE_STATE.isResuming = false;', 'STATE.music.restore?.();');
            html=html.replace('<audio id="background-music"', '<audio data-handles-play id="background-music"')
                .replace(/<div class="music-btn"([^>]+)>([\s\S]*?)<\/div>/g,'<button type="button" class="music-btn"$1>$2</button>')
                .replace('Loading...</div>', '加载中…</div>')
                .replace('</head>',`<style>
                    #music-controls .music-btn {width:42px;height:42px;padding:0}
                    #music-controls .music-status {font:12px/1.5 system-ui;color:#ecd68c;letter-spacing:0;white-space:nowrap}
                    #volume-slider {width:100%;height:18px;background:linear-gradient(to right,#dbba54 var(--level,50%),#544720 var(--level,50%)) center/100% 4px no-repeat}
                    #music-controls :focus-visible {outline:2px solid #fff4bc;outline-offset:2px}
                </style></head>`);
            html=html.replace('initMusicPlayer();',tag=>tag+injectPad(controls.galaxy));
            section('if (navigator.mediaDevices?.getUserMedia)', 'let lastVideoTime = -1;', '}');
            html=html.replace('await initMediaPipe();',()=>`
                const camera=(${cameraPanel.toString()})('008',document.getElementById('webcam'),async signal=>{
                    signal.addEventListener('abort',()=>{
                        cancelAnimationFrame(PERFORMANCE_STATE.mediaPipeFrameId);
                        handLandmarker?.close();
                        handLandmarker=null;
                        lastVideoTime=-1;
                    },{once:true});
                    await initMediaPipe();
                    if(signal.aborted){handLandmarker?.close();handLandmarker=null;return}
                    await predictWebcam();
                },'握拳聚合 · 张开散开 · 捏合看照片');
                document.getElementById('webcam-wrapper').hidden=true;
            `).replace('async function predictWebcam() {','async function predictWebcam() { if(!video?.srcObject || !handLandmarker)return;')
               .replace('id="webcam-wrapper"', 'id="webcam-wrapper" style="display:none"');
            const module=/<script type="module">([\s\S]*?)<\/script>/;
            const galaxySource=local(html.match(module)[1]);
            files['app.js']=await bundle({stdin:{contents:galaxySource,resolveDir:dir}});
            if(siteDemo)hostedGalaxy=await bundle({stdin:{contents:galaxyRuntime(galaxySource),resolveDir:dir}});
            html=html.replace(noImports,'').replace(module,'<script defer src="./app.js"></script>').replace(/https:\/\/cdn.jsdelivr.net\/npm\/html2canvas[^"]+/,'./html2canvas.js');
        }
        put('index.html',local(html));
        const dest=resolve(out,'templates',id);
        // Only the public demo gets example pictures. A personal export retains
        // its own images (including intentionally empty albums) and no HTTP paths.
        for(let [name,data] of Object.entries(files)){
            if (id==='007' && name==='index.html') {
                const demo = `if (!initial) {
                    ensurePhotos();
                    photos.forEach((ph,i)=>{
                        loadImage('../002/photos/'+(i+4)+'.jpg').then(img=>{
                            if (!img || !ph.placeholder || !photos.includes(ph)) return;
                            ph.img=img;
                            ph.aspect=clamp(img.width/Math.max(1,img.height),.62,1.72);
                        });
                    });
                }`;
                data = data.toString().replace('if (!initial) ensurePhotos();',()=>demo);
            }
            if(id==='005' && name==='index.html'){
                const original=data.toString();
                data=original.replace(/(src="(?:\.\/)?script\.js)(?=")/,'$1?privacy='+masked005Revision);
                if(data===original)throw Error('005 script version hook changed');
            }
            if(id==='005' && name==='script.js'){
                const original=data.toString();
                data=original.replace('`./assets/photos/${i+1}.jpg`','`./assets/photos/${i+1}.jpg?privacy='+masked005Revision+'`');
                if(data===original)throw Error('005 photo version hook changed');
            }
            if (id==='008' && name==='index.html' && siteDemo) data=setGalaxyDemo(data.toString(),siteDemo);
            if (id==='008' && name==='app.js' && hostedGalaxy) data=hostedGalaxy;
            const file=resolve(dest,name);await mkdir(dirname(file),{recursive:true});await writeFile(file,data);
        }
        const archive=Buffer.from(await standalone(id,files));
        await writeFile(resolve(dest,'standalone.html'),archive);
        Object.assign(entry,{title:html.match(/<title>(.*?)<\/title>/i)?.[1]||entry.name,defaultTexts:[],designWidth:1000,designHeight:750,htmlBytes:archive.length});
        console.log('Christmas',id,archive.length);
    }
    await writeFile(resolve(out,'templates.json'),JSON.stringify(entries,null,2));
}
