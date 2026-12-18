import {photoPose, PhotoPinch} from '../pinch.js';
// Runs inside the app bundle. Don't persist one visitor's lighting over the next gift.
const localStorage = { getItem:()=>null, setItem:()=>{} };
const scriptTag = document.currentScript;
const editorConfig = window.__loveTemplateConfig || {};
const {shape,theme='classic',greenery,bellSound,treeBrightness,cloudBrightness,glow,twinkle,
    headline,subtitle,brandTitle,brandSubtitle,edition,footerTagline} = editorConfig.shiguang || {};
const demo = !Array.isArray(editorConfig.initialPhotos) && !!scriptTag.dataset.demo;
const giftImages = Array.isArray(editorConfig.initialPhotos)
    ? editorConfig.initialPhotos.filter(url=>typeof url==='string' && /^data:image\/(jpeg|png|webp);base64,/i.test(url)).slice(0,21)
    : scriptTag.dataset.demo?.split(',') || [];
const giftConfig = {
    theme,defaultShape:shape || 'tree',headline,subtitle,brandTitle,brandSubtitle,edition,footerTagline,
    lighting:{photoCount:Math.max(1,giftImages.length),greenery,bellSound,treeBrightness,cloudBrightness,glow,twinkle},
    photos:demo ? [] : giftImages.map((src,i)=>({src,title:'回忆 '+(i+1)}))
};
document.body.dataset.theme=theme;

const viewer = document.getElementById('view-photo');
let giftSlide=0;
viewer.addEventListener('click',()=>{
    const buttons = document.querySelectorAll('#photo-shortcuts button');
    if (buttons.length) buttons[giftSlide++ % buttons.length].click();
});
function setPhotoCount(value) {
    const limit=document.getElementById('fx-photo-count');
    limit.max=String(value);
    limit.value=String(value);
    limit.dispatchEvent(new Event('input',{bubbles:true}));
}
function updateViewer() {
    const count=document.querySelectorAll('#photo-shortcuts button').length;
    const introStatus=document.getElementById('photo-status');
    if (editorConfig.shiguang && !scriptTag.hasAttribute('data-xmas-offline') && introStatus.textContent.includes('临时替换')) {
        introStatus.textContent='已添加 '+giftImages.length+' 张照片，照片会随作品一起下载。';
    }
    viewer.disabled=count===0;
    giftSlide=0;
    document.body.dataset.photoCount=String(count);
}
new MutationObserver(updateViewer).observe(document.querySelector('.intro'),{childList:true,subtree:true});
updateViewer();
if(scriptTag.hasAttribute('data-xmas-offline')){
    const start=document.getElementById('start');
    start.textContent='离线操作';
    start.addEventListener('click',event=>{
        event.stopImmediatePropagation();
        document.getElementById('photo-status').textContent='离线版支持拖动旋转、双指缩放、点照片和切换形态。摄像头手势请使用网站在线版。';
    },true);
}
window.addEventListener('pagehide',()=>document.getElementById('stop').click());

// Tree and heart have quite different widths. Adapt the camera projection, not
// OrbitControls' distance, so a user can still pinch to zoom in deliberately.
function fitPortrait(scene,delta) {
    const camera=scene.camera;
    const requiredAspect={tree:0.51,heart:0.79,ring:0.83,cloud:0.71}[scene.shape] || 0.51;
    const target=Math.min(1,camera.aspect/requiredAspect);
    if (target===camera.zoom) return;
    camera.zoom=Math.abs(target-camera.zoom)<0.001 ? target :
        target + (camera.zoom-target)*Math.exp(-9*delta);
    camera.updateProjectionMatrix();
}

const sgMeter = document.getElementById('sg-progress');
const sgBar = sgMeter.querySelector('progress');
const sgLabel = sgMeter.querySelector('span');
function showHandProgress({percent,bytes=0}={}) {
    if (sgMeter.hidden) return;
    if (percent == null) sgBar.removeAttribute('value');
    else sgBar.value=percent;
    const amount=percent==null ? (bytes ? ' '+(bytes/1048576).toFixed(1)+' MB' : '…') : ' '+percent+'%';
    sgLabel.textContent=percent===100 ? '下载完成，正在启动识别…' : '正在加载手势模型'+amount;
}
window.addEventListener('sg-progress',event=>showHandProgress(event.detail));
async function loadHandModel(initialize) {
    sgMeter.hidden=false;
    showHandProgress();
    try { await initialize(); }
    finally { sgMeter.hidden=true; }
}

// A stalled demo request must never delay the first frame or overwrite a local upload.
async function loadDemoPhotos(scene,decode,attach) {
    if (!demo || !scene) return;
    const status=document.getElementById('photo-status');
    const dialog=document.getElementById('photo-dialog');
    const input=document.getElementById('photos');
    const controller=new AbortController();
    const waiting=[];
    let received=0, finished=false;
    const cancel=()=>{
        controller.abort();
        waiting.splice(0).forEach(photo=>photo.texture.dispose());
        cleanup();
    };
    const onUpload=()=>{if(input.files.length) cancel();};
    function cleanup() {
        input.removeEventListener('change',onUpload,true);
        window.removeEventListener('pagehide',cancel);
        dialog.removeEventListener('close',flush);
    }
    function flush() {
        if(controller.signal.aborted) return;
        // Refreshing the upstream photo list closes its viewer. Don't interrupt a photo.
        if(dialog.open && waiting.length)return;
        if(waiting.length)attach(waiting.splice(0));
        if(!finished)status.textContent='示例照片加载中 '+received+' / '+giftImages.length;
        else {
            if(!received)status.textContent='示例照片暂时不可用，仍可放入自己的照片。';
            else if(received<giftImages.length)status.textContent='已载入 '+received+' 张示例照片，其余照片暂时不可用。';
            else status.textContent='已载入 '+received+' 张示例照片，可随时放入自己的照片。';
            cleanup();
        }
    }
    input.addEventListener('change',onUpload,true);
    window.addEventListener('pagehide',cancel,{once:true});
    dialog.addEventListener('close',flush);
    flush();
    // Allow slow connections without holding up the scene. Never retry a local upload.
    await Promise.all(giftImages.map(async(src,i)=>{
        for(let attempt=0;attempt<2&&!controller.signal.aborted;attempt++) {
            const request=new AbortController();
            const stop=()=>request.abort();
            controller.signal.addEventListener('abort',stop,{once:true});
            const timeout=setTimeout(stop,attempt===0?30000:120000);
            let photo;
            try {
                const response=await fetch(src,{signal:request.signal});
                if(!response.ok) {
                    if(response.status<500)return;
                    continue;
                }
                photo=await decode(await response.blob(),'回忆 '+(i+1));
            } catch {continue;}
            finally {
                clearTimeout(timeout);
                controller.signal.removeEventListener('abort',stop);
            }
            if(controller.signal.aborted)photo.texture.dispose();
            else {
                waiting.push(photo);
                received++;
                flush();
            }
            return;
        }
    }));
    finished=true;
    flush();
}
