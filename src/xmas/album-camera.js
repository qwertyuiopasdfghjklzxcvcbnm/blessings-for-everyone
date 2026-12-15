// Replaces the upstream camera bootstrap only. Keep the original renderer and gestures.
let appStarted = false, manualGrowth = false;
function init() {
    startWishNoLoop();
    lyricsManager = new LyricsManager(bgm);
    musicPlayer = new MusicPlayer(bgm);
    interactiveSystem = new InteractiveSystem();

    const skip = document.createElement('button');
    skip.textContent = '直接看相册';
    skip.id = 'skip-camera';
    skip.style.cssText = 'position:fixed;top:66%;left:50%;transform:translateX(-50%);z-index:9999;pointer-events:auto;cursor:pointer;background:#102534dd;border:1px solid #74dfcd;border-radius:32px;color:#dcfff8;font:22px sans-serif;padding:13px 26px;white-space:nowrap';
    document.body.append(skip);
    let stream, hands, watchdog, stopped = false;
    function stop() {
        stopped = true;
        clearTimeout(watchdog);
        skip.remove();
        stream?.getTracks().forEach(track=>track.stop());
        videoElement.srcObject = null;
    }
    window.addEventListener('pagehide',stop,{once:true});
    function showAlbum() {
        if (stopped) return;
        stop();
        if (currentState !== STATE.GALLERY) enterGalleryState();
        function draw() {
            onResults({multiHandLandmarks:[]});
            promptElement.style.opacity = 0;
            requestAnimationFrame(draw);
        }
        draw();
    }
    skip.onclick = showAlbum;
    let photoIndex = 0;
    mountAlbumPad('005',{
        grow:['🎄 生长',()=>{
            showAlbum();
            manualGrowth=true;
            currentScale=0;
            galleryContainer.style.opacity=0;
        }],
        burst:['✨ 绽放',()=>{
            showAlbum();
            if(!manualGrowth && currentState===STATE.EXPLOSION)return;
            manualGrowth=false;
            galleryContainer.style.opacity=0;
            triggerExplosion();
        }],
        gallery:['相册',()=>{
            showAlbum();
            manualGrowth=false;
            enterGalleryState();
        }],
        photo:['🔎 照片',()=>{
            if(!loadedImages.length)return '请先添加照片';
            openModal(loadedImages[photoIndex++ % loadedImages.length].src);
        }]
    },()=>manualGrowth?'grow':currentState===STATE.EXPLOSION?'burst':currentState===STATE.GALLERY?'gallery':'');

    async function start() {
        stream = await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});
        if (stopped) return stop();
        videoElement.muted = true;
        videoElement.playsInline = true;
        videoElement.srcObject = stream;
        await videoElement.play();
        if (stopped) return;
        hands = new Hands({locateFile:file=>new URL('libs/mediapipe/'+file,document.baseURI).href});
        hands.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:0.5,minTrackingConfidence:0.5});
        hands.onResults(results=>{
            if (stopped) return;
            clearTimeout(watchdog);
            onResults(results);
            if (currentState === STATE.GALLERY) skip.remove();
            else skip.style.top = '6%';
        });
        async function frame() {
            if (stopped) return;
            try {
                await hands.send({image:videoElement});
                requestAnimationFrame(frame);
            } catch { showAlbum(); }
        }
        frame();
    }
    // Defer until the upstream script has initialized treeRotation.
    watchdog = setTimeout(()=>{if(!isLoaded)showAlbum()},8000);
    start().catch(showAlbum);
}
