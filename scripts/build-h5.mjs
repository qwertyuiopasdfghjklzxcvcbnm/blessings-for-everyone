import {panBridge} from '../src/shared/viewport.js';
import {cameraPanel} from '../src/xmas/camera-panel.mjs';
import {mountPhotoTree} from '../src/xmas/album-gesture019.mjs';
import {applyPhotoClick019} from './album019-photo-click.mjs';
import {mount} from './xmas-controls.mjs';
import {build} from 'esbuild';
import {install} from './standalone-xmas.mjs';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';

function showGift({data,frame,demoAlbum}){
    // The sandbox has an opaque origin. Keep the legacy template store private to this gift.
    function setup(data){
        window.templateData=data;
        const values=new Map([['templateDate',JSON.stringify(data)]]);
        Object.defineProperty(window,'localStorage',{value:{
            getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),
            removeItem:k=>values.delete(k),clear:()=>values.clear()
        }});
    }
    const config=window.__loveTemplateConfig || {};
    // Templates read either top-level fields or customData. Match once against
    // the original text so a replacement cannot trigger a second rule.
    const rules=new Map((config.replacements||[]).filter(r=>r.from && r.from!==r.to).map(r=>[r.from,r.to]));
    if(rules.size){
        const keys=[...rules.keys()].sort((a,b)=>b.length-a.length);
        const pattern=new RegExp(keys.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
        for(const fields of [data,data.customData]){
            for(const key of ['title','ftitle','ftitle2','ctitle','content','nextContent','blessingText','gateTitle','mtitle']){
                if(typeof fields?.[key]==='string')fields[key]=fields[key].replace(pattern,match=>rules.get(match));
            }
        }
    }
    const pics=config.initialPhotos || [];
    // An empty personal album is intentional; only the original uses demo images.
    if(config.template==='019')data.treeSlots=pics;
    else if(config.template==='011'){
        data.photos=data.customData.photos=pics.map((image,i)=>({image,caption:'照片 '+(i+1)}));
        data.initialAlbum=pics;
    }else if(demoAlbum){
        data.initialAlbum=demoAlbum.map(photo=>photo.image);
        data.albumCaptions=demoAlbum.map(photo=>photo.caption);
    }else if(pics.length){
            data.background=data.backgroundImg=pics[0];
            if(data.customData)data.customData.background=pics[0];
            if(config.template==='012')frame=frame.replace("url('./3.gif')",()=> 'url('+pics[0]+')');
    }
    const view=document.querySelector('iframe');
    const send=()=>view.contentWindow.postMessage({type:'templateData',data},'*');
    view.onload=send;
    window.addEventListener('message',e=>{
        if(e.source===view.contentWindow && /^(ready|requestTemplateData|templateReady)$/i.test(e.data?.type||''))send();
    });
    const payload=JSON.stringify(data).replaceAll('<','\\u003c');
    view.srcdoc=frame.replace(/<head[^>]*>/i,h=>h+'<script>('+setup.toString()+')('+payload+');</script>');
}
export async function buildH5(root,entry){
    const folder=resolve(root,'dist/xmas/templates',entry.id);
    await mkdir(folder,{recursive:true});
    const gift=JSON.parse(await readFile(resolve(root,'src/xmas/h5',entry.id+'.json'),'utf8'));
    gift.frame=gift.frame.replace(/import\s*\{\s*loadAndApplyTemplateData\s*\}\s*from\s*['"][^'"]+['"];?/g,
        'const loadAndApplyTemplateData=async ({defaults})=>({...defaults,...window.templateData});');
    if(entry.id==='009'){
        const result=await build({entryPoints:[resolve(root,'src/xmas/h5/tree.js')],bundle:true,format:'esm',minify:true,write:false});
        gift.frame=gift.frame.replace(/<script type="module" src="[^"]+tree.js"><\/script>/,()=>
            '<script type="module">'+result.outputFiles[0].text+'</script>');
    }
    if(entry.id==='015'||entry.id==='017'){
        const module=/<script type="module">([\s\S]+?)<\/script>/;
        const js=gift.frame.match(module)[1];
        const result=await build({stdin:{contents:js,resolveDir:root},bundle:true,format:'esm',minify:true,write:false});
        gift.frame=gift.frame.replace(module,()=>'<script type="module">'+result.outputFiles[0].text+'</script>');
    }
    // The nested sandbox keeps its opaque origin; pass only blank-area swipe distances.
    gift.frame=gift.frame.replace(/<\/head>/i,()=>panBridge()+'</head>');
    let installHands;
    if(['011','019'].includes(entry.id)){
        // Resolve srcdoc assets against this installation, not the upstream site.
        gift.frame=gift.frame.replace(/<base\b[^>]*>/i,'');
        const models=resolve(root,'vendor/xmas/MuQY1818/libs/mediapipe');
        const assets={};
        for(const name of await readdir(models)){
            if(!/^hand/.test(name))continue;
            const mime=name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream';
            assets[name]=[mime,(await readFile(resolve(models,name))).toString('base64')];
        }
        installHands='('+install.toString()+')('+JSON.stringify(assets)+');';
    }
    let demoAlbum;
    if(entry.id==='011'){
        // The original bridge only accepts HTTP(S). Route bundled photos through
        // the same local album as uploads, without embedding demos in personal exports.
        demoAlbum=gift.data.photos;
        gift.data.photos=gift.data.customData.photos=[];
        gift.frame=gift.frame.replace(/<!-- PHOTOS:START -->[\s\S]*?<!-- PHOTOS:END -->/,'');
        const dir=resolve(root,'src/xmas/h5/album');
        const boot='<script>/*ALBUM_HANDS*/</script>';
        if(gift.data.customData.music===gift.data.music)delete gift.data.customData.music;
        gift.data.coverImg=gift.data.coverImg.replace('data:audio/mp4','data:image/webp');
        gift.frame=gift.frame.replace(/<link rel="icon"[^>]*>/,'')
            .replace('./assets/tree-poster.webp',()=>gift.data.coverImg)
            .replace('src="./music.mp3"','');
        const bridge=await readFile(resolve(dir,'ze-template-bridge.824b9facdc17a660.js'),'utf8');
        gift.frame=gift.frame.replace(/<script src="[^"]+ze-template-bridge[^"]+"><\/script>/,()=>boot+'<script>'+bridge+'</script>')
            .replace('data-mode="holo"','data-mode="live"')
            .replace('切换到实景摄像头','切换到全息手势').replace('>全息</button>','>实景</button>');
        for(const name of ['site.css','ze-album.css']){
            const css=await readFile(resolve(dir,name),'utf8');
            gift.frame=gift.frame.replace('<link rel="stylesheet" href="./assets/'+name+'">',()=>'<style>'+css+'</style>');
        }
        const js=await readFile(resolve(dir,'../album-main.js'),'utf8');
        const result=await build({stdin:{contents:js.replaceAll('location.href','document.baseURI'),resolveDir:dir},
            define:{'import.meta.url':JSON.stringify(entry.source.replace('index.html','src/camera.js'))},
            bundle:true,format:'esm',minify:true,write:false});
        gift.frame=gift.frame.replace(/<link rel="modulepreload"[^>]+>/g,'').replace('<script type="module" src="./src/main.js"></script>',()=>
            '<script type="module">'+result.outputFiles[0].text+'</script>');
    }
    if(entry.id==='019'){
        gift.data.backgroundImg=gift.data.coverImg;
        gift.frame=gift.frame.replace(/const allowKeys\s*=[\s\S]*?document\.head\.appendChild\(s\);\s*\}/,'')
            .replace(/<link rel="stylesheet" crossorigin href="\.\/assets\/index-[^"]+">/,
                '<style data-photo-tree-layout>'+await readFile(resolve(root,'src/xmas/h5/album/photo-tree.css'),'utf8')+'</style>');
        if(gift.frame.includes('commons.js'))throw Error('019 still loads external scripts');
        if(!gift.frame.includes('data-photo-tree-layout'))
            throw Error('019 stylesheet not embedded: the scene would collapse to the default canvas height');
        let js=await readFile(resolve(root,'src/xmas/h5/album/index-ClfpmFAJ.js'),'utf8');
        const sampleFiles='[dH,pH,mH,gH,vH,yH,bH,xH,_H,SH]';
        if(!js.includes('photos:{files:'+sampleFiles))throw Error('019 photo list changed');
        js=js.replace(sampleFiles,'(window.templateData.treeSlots ?? '+sampleFiles+')');
        for(const [token,file] of js.matchAll(/assetsPath\s*\+\s*"([\w-]+\.(?:webp|mp3))"/g)){
            const src=file.endsWith('.mp3') ? gift.data.music : 'data:image/webp;base64,'+
                (await readFile(resolve(root,'src/xmas/h5/album',file))).toString('base64');
            js=js.replaceAll(token,()=>JSON.stringify(src));
        }
        // Camera stays in the outer frame; only poses and numeric orbit deltas cross.
        if(!js.includes('vt=Fz()')||!js.includes('setGesture:e=>'))throw Error('019 gesture store changed');
        const qualityHook='tX=()=>{const r=vt(M=>M.appState),';
        const renderHook='const{scene:I,gl:D}=pi();return Ie.useEffect(()=>{const M=new Ux(D)';
        const bloomHook='Be.jsxs(Nk,{enableNormalPass:!1,children:[Be.jsx(Lk,{luminanceThreshold:.9';
        const floorHook='KH=()=>{var u,p,d;const r=vt(h=>h.config.floor),';
        const floorBuffer='blur:[r.blur,r.blur],resolution:512,mixBlur:';
        const bloomBuffer='intensity:w,radius:.4,kernelSize:4,resolutionX:512,resolutionY:512';
        if([qualityHook,renderHook,bloomHook,floorHook,floorBuffer,bloomBuffer].some(token=>js.split(token).length!==2))throw Error('019 quality hook changed');
        js=js.replace(qualityHook,'tX=()=>{const siteCameraRunning=vt(M=>M.siteCameraRunning===true),r=vt(M=>M.appState),')
            .replace(renderHook,`const{scene:I,gl:D,setDpr:siteSetDpr}=pi();
                Ie.useEffect(()=>{
                    if(!siteCameraRunning)return;
                    const previousDpr=D.getPixelRatio();
                    if(previousDpr>.9)siteSetDpr(.9);
                    return ()=>siteSetDpr(previousDpr);
                },[siteCameraRunning,D,siteSetDpr]);
                return Ie.useEffect(()=>{const M=new Ux(D)`)
            .replace(bloomHook,bloomHook.replace('enableNormalPass:!1,','enableNormalPass:!1,multisampling:siteCameraRunning?0:8,'))
            .replace(bloomBuffer,bloomBuffer.replaceAll(':512',':siteCameraRunning?256:512'))
            .replace(floorHook,floorHook.replace('const r=', 'const siteCameraRunning=vt(M=>M.siteCameraRunning===true),r='))
            .replace(floorBuffer,'blur:[r.blur,r.blur],resolution:siteCameraRunning?192:512,mixBlur:');
        const orbitHook='M.camera.updateMatrixWorld()},-1);';
        if(js.split(orbitHook).length!==2)throw Error('019 camera orbit hook changed');
        js=js.replace(orbitHook, `if(o.current){
            o.current.autoRotate=!siteOrbitActive;
            if(r!==$n.SPLASH || vt.getState().activePolaroidId!=null)siteOrbitDelta=siteOrbitLift=0;
            const weight=1-Math.exp(-Math.min(R,.05)*20);
            const dx=Math.abs(siteOrbitDelta)<.0002?0:siteOrbitDelta*weight;
            const dy=Math.abs(siteOrbitLift)<.0002?0:siteOrbitLift*weight;
            siteOrbitDelta=dx?siteOrbitDelta-dx:0;
            siteOrbitLift=dy?siteOrbitLift-dy:0;
            if(dx||dy){
                const W=Oa.target,X=M.camera.position.x-W.x,Y=M.camera.position.y-W.y,Z=M.camera.position.z-W.z;
                const radius=Math.hypot(X,Y,Z), oldPolar=Math.atan2(Math.hypot(X,Z),Y);
                const polar=Math.min(Oa.maxPolarAngle,Math.max(Oa.minPolarAngle,oldPolar-dy));
                const yaw=Math.atan2(X,Z)+dx;
                M.camera.position.set(W.x+radius*Math.sin(polar)*Math.sin(yaw),W.y+radius*Math.cos(polar),W.z+radius*Math.sin(polar)*Math.cos(yaw));
                M.camera.lookAt(W);
            }
        }M.camera.updateMatrixWorld()},-1);`);
        js+=`
        ;let siteOrbitActive=false,siteOrbitDelta=0,siteOrbitLift=0;
        ;window.addEventListener('message',({source,data})=>{
            if(source!==parent)return;
            if(data?.type==='treeCameraQuality'){
                vt.setState({siteCameraRunning:data.running===true});
                return;
            }
            if(data?.type==='treeOrbit'){
                siteOrbitActive=data.active===true;
                const dx=Number.isFinite(data.dx)?Math.max(-.38,Math.min(.38,data.dx)):0;
                const dy=Number.isFinite(data.dy)?Math.max(-.2,Math.min(.2,data.dy)):0;
                siteOrbitDelta=siteOrbitActive&&!data.reset?Math.max(-.45,Math.min(.45,siteOrbitDelta+dx)):0;
                siteOrbitLift=siteOrbitActive&&!data.reset?Math.max(-.28,Math.min(.28,siteOrbitLift+dy)):0;
                return;
            }
            if(data?.type!=='treeGesture')return;
            const tree=vt.getState();
            if(data.pose==='PHOTO'){
                tree.setActivePolaroid(null);
                tree.setAppState($n.SPLASH);
                tree.setGesture('OPEN');
                requestAnimationFrame(()=>requestAnimationFrame(()=>tree.setGesture('PINCH')));
            }else if(['OPEN','FIST','PINCH','UNKNOWN'].includes(data.pose))tree.setGesture(data.pose);
        });
        parent.postMessage({type:'treeOrbitReady'},'*');`;
        js=applyPhotoClick019(js);
        gift.frame=gift.frame.replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,()=>
            '<script type="module">'+js.replaceAll('</script>','<\\/script>')+'</script>');
    }
    if(gift.data.music?.startsWith('data:')){
        gift.frame=gift.frame.replace('src="music.mp3"','').replace(/https:\/\/cdn-img2\.pp5\.top\/[^'"\s]+\/1\.mp3/g,()=>gift.data.music);
        gift.frame=gift.frame.replace('</body>','<script>const bgTrack=document.getElementById("bg-music");if(bgTrack)bgTrack.src=window.templateData.music;</script></body>');
    }
    const renderPage=gift=>'<!doctype html><html lang="zh-CN" data-xmas-h5><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
        entry.title.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</title><style>body{margin:0;background:#07090e}iframe{display:block;border:0;width:100%;'+(entry.id==='019'?'height:100vh;':'')+'height:100dvh}</style></head><body>'+
        '<iframe title="圣诞祝福" sandbox="allow-scripts'+(entry.id==='011'?' allow-same-origin':'')+'" allow="autoplay; fullscreen'+(entry.id==='011'?'; camera *':'')+'" ></iframe><script>('+
        showGift.toString().replaceAll('</script>', '<\\/script>')+')('+JSON.stringify(gift).replaceAll('<','\\u003c')+');</script></body></html>';
    const page=renderPage(gift);
    if(demoAlbum){
        // The online preview loads models only on camera start. Downloads remain self-contained.
        const withHands=setup=>gift.frame.replace('/*ALBUM_HANDS*/',()=>setup);
        const frame=withHands("window.treeAsset=name=>new URL('../005/libs/mediapipe/'+name,document.baseURI).href;");
        const page=renderPage({...gift,frame:withHands(installHands)});
        await writeFile(resolve(folder,'index.html'),renderPage({...gift,frame,demoAlbum}));
        await writeFile(resolve(folder,'standalone.html'),page);
        entry.htmlBytes=Buffer.byteLength(page);
        return;
    }
    if(entry.id==='019'){
        const css=await readFile(resolve(root,'src/xmas/camera-panel.css'),'utf8');
        const layout=page.replace('</head>',()=>'<style>'+css+'</style></head>');
        const panelSource=cameraPanel.toString().replace('width:{ideal:640},height:{ideal:480}','width:{ideal:320},height:{ideal:240}');
        if(!panelSource.includes('width:{ideal:320},height:{ideal:240}'))throw Error('019 camera input size hook changed');
        const end='</script></body></html>';
        for(const file of ['index.html','standalone.html']){
            const setup=file==='standalone.html'?installHands:
                "window.treeAsset=name=>new URL('../005/libs/mediapipe/'+name,document.baseURI).href;";
            const code=`window.addEventListener('DOMContentLoaded',()=>{
                ${setup}
                (${mountPhotoTree.toString()})(${panelSource},${mount.toString()},window.treeAsset);
            });`;
            const built=layout.replace(end,()=>code+end);
            await writeFile(resolve(folder,file),built);
            if(file==='standalone.html')entry.htmlBytes=Buffer.byteLength(built);
        }
        return;
    }
    for(const file of ['index.html','standalone.html'])await writeFile(resolve(folder,file),page);
    entry.htmlBytes=Buffer.byteLength(page);
}


