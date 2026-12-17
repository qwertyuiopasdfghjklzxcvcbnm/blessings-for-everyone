// Runs inside the app bundle. Don't persist one visitor's lighting over the next gift.
const localStorage = { getItem:()=>null, setItem:()=>{} };
const scriptTag = document.currentScript;
const editorConfig = window.__loveTemplateConfig || {};
const {shape,theme='classic',greenery,bellSound,treeBrightness,cloudBrightness,glow,twinkle,
    headline,subtitle,brandTitle,brandSubtitle,edition,footerTagline} = editorConfig.shiguang || {};
const giftImages = Array.isArray(editorConfig.initialPhotos)
    ? editorConfig.initialPhotos.filter(url=>typeof url==='string' && /^data:image\/(jpeg|png|webp);base64,/i.test(url)).slice(0,21)
    : scriptTag.dataset.demo?.split(',') || [];
const giftConfig = {
    theme,defaultShape:shape || 'tree',headline,subtitle,brandTitle,brandSubtitle,edition,footerTagline,
    lighting:{photoCount:Math.max(1,giftImages.length),greenery,bellSound,treeBrightness,cloudBrightness,glow,twinkle},
    photos:giftImages.map((src,i)=>({src,title:'回忆 '+(i+1)}))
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
