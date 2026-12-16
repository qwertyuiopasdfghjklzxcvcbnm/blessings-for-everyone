// Keep the upstream particle and gesture rendering in both input modes.
let appStarted=false,manualGrowth=false;
function init(){
    startWishNoLoop();
    lyricsManager=new LyricsManager(bgm);
    musicPlayer=new MusicPlayer(bgm);
    interactiveSystem=new InteractiveSystem();
    let photoIndex=0, tracking=false;
    const growHint='张开拇指和食指让树生长，保持 2 秒绽放';
    let lastX=null,pinchSince=0,pinched=false;
    function releasePhoto(){
        if(modal.hasAttribute('data-gesture')){
            modal.classList.remove('visible');
            modal.removeAttribute('data-gesture');
        }
    }
    function resetHand(){
        lastX=null;
        pinchSince=0;
        pinched=false;
        releasePhoto();
    }
    function grow(){
        resetHand();
        manualGrowth=!tracking;
        currentState=STATE.IDLE;
        currentScale=holdStartTime=0;
        galleryContainer.style.opacity=0;
        promptElement.textContent='伸出一只手，慢慢张开拇指和食指';
        promptElement.style.opacity=tracking?1:0;
    }
    function nearestPhoto(point){
        // Use the same entrance transform and depth order as the rendered photos.
        const ease=1-Math.pow(1-Math.min(1,(Date.now()-galleryStartTime)/4000),4);
        const scale=.5+.5*ease;
        const cx=canvasElement.width/2,cy=canvasElement.height/2+50+(1-ease)*150;
        const x=(point.x*canvasElement.width-cx)/scale+cx;
        const y=(point.y*canvasElement.height-cy)/scale+cy;
        let best,score=Infinity;
        for(let i=treeParticles.length-1;i>=0;i--){
            const p=treeParticles[i];
            if(p.type!=='photo'||!p.img||!p.projected)continue;
            if(p.isHit(x,y))return p.img;
            const d=Math.hypot(p.projected.x-x,p.projected.y-y);
            if(d<score){score=d;best=p.img}
        }
        return best;
    }
    function albumGesture(hand){
        if(!hand){
            lastX=null;
            pinchSince=0;
            return;
        }
        // Relative to palm size so moving closer to the camera won't trigger a pinch.
        const dist=(a,b)=>Math.hypot((hand[a].x-hand[b].x)*videoElement.videoWidth,
                                     (hand[a].y-hand[b].y)*videoElement.videoHeight);
        const gap=dist(4,8)/Math.max(1,dist(0,9));
        if(gap>.55){
            pinchSince=0;
            pinched=false;
            releasePhoto();
        }
        if(pinched||modal.classList.contains('visible')){lastX=null;return}
        if(gap<.32){
            lastX=null;
            pinchSince ||= performance.now();
            if(performance.now()-pinchSince>=120&&loadedImages.length){
                const image=nearestPhoto(hand[8]);
                if(image){
                    pinched=true;
                    modal.setAttribute('data-gesture','');
                    openModal(image.src);
                }
            }
            return;
        }
        pinchSince=0;
        const x=hand[9].x;
        if(lastX===null)lastX=x;
        const dx=x-lastX;
        if(Math.abs(dx)>.012){
            treeRotation+=Math.max(-.12,Math.min(.12,dx))*4;
            lastX=x;
        }
    }
    function gallery(){
        manualGrowth=false;
        if(currentState!==STATE.GALLERY)enterGalleryState();
    }
    requestAnimationFrame(function draw(){
        if(!tracking){
            if(!isLoaded)gallery();
            onResults({multiHandLandmarks:[]});
            promptElement.style.opacity=0;
        }
        requestAnimationFrame(draw);
    });
    mountCamera('005',videoElement,async (signal,report,failed)=>{
        const hands=new Hands({locateFile:file=>new URL('libs/mediapipe/'+file,document.baseURI).href});
        signal.addEventListener('abort',()=>{
            tracking=false;
            resetHand();
            gallery();
            hands.close().catch(()=>{});
        },{once:true});
        hands.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:0.5,minTrackingConfidence:0.5});
        hands.onResults(results=>{
            if(signal.aborted)return;
            if(!tracking){
                tracking=true;
                grow();
            }
            // Match the mirrored preview so the trails follow the user's fingers.
            const hand=results.multiHandLandmarks?.[0]?.map(p=>({...p,x:1-p.x}));
            if(!hand)holdStartTime=0;
            if(currentState===STATE.GALLERY)albumGesture(hand);
            onResults({multiHandLandmarks:hand?[hand]:[]});
            if(currentState===STATE.GALLERY){
                const photoHint=loadedImages.length?'捏合看照片，松开返回':CONFIG.photos.length?'照片加载中…':'添加照片后可捏合查看';
                report('左右挥手旋转 · '+photoHint);
            }else if(currentState===STATE.EXPLOSION){
                report('正在绽放，稍后左右挥手旋转相册');
            }else report(growHint);
        });
        async function frame(){
            if(signal.aborted)return;
            await hands.send({image:videoElement});
            if(!signal.aborted)requestAnimationFrame(()=>frame().catch(()=>{
                if(!signal.aborted)failed('识别中断，请重试');
            }));
        }
        await frame();
    },growHint);
    mountAlbumPad('005',{
        grow:['🎄 生长',grow],
        burst:['✨ 绽放',()=>{
            resetHand();
            if(!manualGrowth && currentState===STATE.EXPLOSION)return;
            manualGrowth=false;
            galleryContainer.style.opacity=0;
            triggerExplosion();
        }],
        gallery:['相册',()=>{
            resetHand();
            promptElement.style.opacity=0;
            manualGrowth=false;
            enterGalleryState();
        }],
        photo:['🔎 照片',()=>{
            if(!loadedImages.length)return CONFIG.photos.length?'照片加载中，请稍候':'请先添加照片';
            openModal(loadedImages[photoIndex++ % loadedImages.length].src);
        }]
    },()=>manualGrowth?'grow':currentState===STATE.EXPLOSION?'burst':currentState===STATE.GALLERY?'gallery':'');
}
