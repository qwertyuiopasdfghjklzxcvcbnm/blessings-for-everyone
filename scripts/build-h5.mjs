import {build} from 'esbuild';
import {install} from './standalone-xmas.mjs';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';

function showGift({data,frame}){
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
        frame=frame.replace(/<!-- PHOTOS:START -->[\s\S]*?<!-- PHOTOS:END -->/,'');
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
    if(entry.id==='011'){
        const dir=resolve(root,'src/xmas/h5/album');
        // Only the locally bundled gesture album needs camera access.
        const models=resolve(root,'vendor/xmas/MuQY1818/libs/mediapipe');
        const assets={};
        for(const name of await readdir(models)){
            if(!/^hand/.test(name))continue;
            const mime=name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream';
            assets[name]=[mime,(await readFile(resolve(models,name))).toString('base64')];
        }
        const boot='<script>('+install.toString()+')('+JSON.stringify(assets)+');</script>';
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
        let js=await readFile(resolve(root,'src/xmas/h5/album/index-ClfpmFAJ.js'),'utf8');
        const sampleFiles='[dH,pH,mH,gH,vH,yH,bH,xH,_H,SH]';
        if(!js.includes('photos:{files:'+sampleFiles))throw Error('019 photo list changed');
        js=js.replace(sampleFiles,'(window.templateData.treeSlots ?? '+sampleFiles+')');
        for(const [token,file] of js.matchAll(/assetsPath\s*\+\s*"([\w-]+\.(?:webp|mp3))"/g)){
            const src=file.endsWith('.mp3') ? gift.data.music : 'data:image/webp;base64,'+
                (await readFile(resolve(root,'src/xmas/h5/album',file))).toString('base64');
            js=js.replaceAll(token,()=>JSON.stringify(src));
        }
        gift.frame=gift.frame.replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,()=>
            '<script type="module">'+js.replaceAll('</script>','<\\/script>')+'</script>');
    }
    if(gift.data.music?.startsWith('data:')){
        gift.frame=gift.frame.replace('src="music.mp3"','').replace(/https:\/\/cdn-img2\.pp5\.top\/[^'"\s]+\/1\.mp3/g,()=>gift.data.music);
        gift.frame=gift.frame.replace('</body>','<script>const bgTrack=document.getElementById("bg-music");if(bgTrack)bgTrack.src=window.templateData.music;</script></body>');
    }
    const page='<!doctype html><html lang="zh-CN" data-xmas-h5><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
        entry.title.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</title><style>body{margin:0;background:#07090e}iframe{display:block;border:0;width:100%;height:100dvh}</style></head><body>'+
        '<iframe title="圣诞祝福" sandbox="allow-scripts'+(entry.id==='011'?' allow-same-origin':'')+'" allow="autoplay; fullscreen'+(entry.id==='011'?'; camera *':'')+'" ></iframe><script>('+
        showGift.toString().replaceAll('</script>', '<\\/script>')+')('+JSON.stringify(gift).replaceAll('<','\\u003c')+');</script></body></html>';
    for(const file of ['index.html','standalone.html'])await writeFile(resolve(folder,file),page);
    entry.htmlBytes=Buffer.byteLength(page);
}


