// Injected into 007's IIFE. The preview owns the camera; recognition can restart independently.
const cameraBox=$('camWrap'),cameraButton=$('btnGesture'),retryGesture=$('retryGesture');
let cameraSession=null,recognition=null;
function withTimeout(promise,ms,message,signal){
    return new Promise((resolve,reject)=>{
        let expired=false;
        const timer=setTimeout(()=>{expired=true;reject(Error(message))},ms);
        promise.then(value=>{
            clearTimeout(timer);
            if(expired||signal?.aborted){
                value?.getTracks?.().forEach(t=>t.stop());
                reject(Error('Cancelled'));
            }else resolve(value);
        },error=>{clearTimeout(timer);reject(error)});
    });
}
function releaseModel(){
    recognition?.abort();
    recognition=null;
    G.ready=G.enabled=false;
    G.landmarker?.close();
    G.landmarker=null;
    G.pinching=false;
    G.stable=0;
    G.lastGesture='';
    G.palmPrev=null;
    focusIndex=-1;
    openT=openV=0;
}
function disableGesture(silent){
    cameraSession?.abort();
    cameraSession=null;
    releaseModel();
    G.loading=false;
    G.stream?.getTracks().forEach(track=>track.stop());
    G.stream=G.video.srcObject=null;
    retryGesture.hidden=true;
    cameraBox.classList.remove('on');
    cameraBox.dataset.state='off';
    cameraButton.classList.remove('on','busy');
    cameraButton.innerHTML='<i class="i">✋</i>开启摄像头';
    if(!silent)toast('摄像头已关闭',1600);
}
function recognitionFailed(error){
    releaseModel();
    G.loading=false;
    G.lastError=String(error.message||error);
    diagLine('手势识别：'+G.lastError);
    cameraBox.dataset.state='preview';
    setCamTag('仅预览');
    retryGesture.hidden=false;
    toast('摄像头已开启，手势暂不可用，可点击重试',4000);
}
async function startRecognition(){
    if(!G.stream?.active||recognition)return;
    const task=recognition=new AbortController();
    const signal=task.signal;
    G.loading=true;
    G.lastError='';
    cameraBox.dataset.state='loading';
    retryGesture.hidden=true;
    setCamTag('手势加载中…');
    const timeout=setTimeout(()=>recognitionFailed(Error('加载超时')),180000);
    signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
    const progress=[0,0];
    async function readAsset(path,slot){
        for(let attempt=0;attempt<2;attempt++){
            if(signal.aborted)return;
            try{
                const response=await fetch(path,{signal,cache:attempt?'reload':'default'});
                if(!response.ok)throw Error('HTTP '+response.status);
                const size=Number(response.headers.get('content-length'));
                if(!response.body?.getReader||!size)return await response.arrayBuffer();
                const reader=response.body.getReader(),chunks=[];
                let received=0;
                for(;;){
                    const {value,done}=await reader.read();
                    if(done)break;
                    received+=value.length;
                    chunks.push(value);
                    progress[slot]=Math.min(1,received/size);
                    if(!signal.aborted)setCamTag('手势加载 '+Math.floor((progress[0]+progress[1])*50)+'%');
                }
                return await new Blob(chunks).arrayBuffer();
            }catch(error){
                if(signal.aborted||attempt)throw error;
                setCamTag('正在重新连接…');
                await new Promise(resolve=>setTimeout(resolve,750));
            }
        }
    }
    let wasmURL;
    try{
        const files=await MP.FilesetResolver.forVisionTasks(MP_WASM);
        const [model,wasm]=await Promise.all([readAsset(MP_MODEL,0),readAsset(files.wasmBinaryPath,1)]);
        if(signal.aborted)return;
        wasmURL=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
        files.wasmBinaryPath=wasmURL;
        setCamTag('正在启动手势…');
        const detector=await MP.HandLandmarker.createFromOptions(files,{
            baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate:'CPU'},
            runningMode:'VIDEO',numHands:2,
            minHandDetectionConfidence:.6,minHandPresenceConfidence:.6,minTrackingConfidence:.5
        });
        if(signal.aborted){detector.close();return}
        G.landmarker=detector;
        G.ready=true;
        setCamTag('等待手势');
    }catch(error){
        if(!signal.aborted)recognitionFailed(error);
    }finally{
        if(wasmURL)URL.revokeObjectURL(wasmURL);
        clearTimeout(timeout);
    }
}
function previewFrame(ts){
    const v=G.video;
    if(v.readyState<2||v.currentTime===G.lastVideoTime)return;
    G.lastVideoTime=v.currentTime;
    let result;
    if(G.ready){
        try{
            result=G.landmarker.detectForVideo(v,ts);
            if(!G.enabled){
                G.enabled=true;
                G.loading=false;
                cameraBox.dataset.state='active';
                diagLine('手势识别已启动');
                toast('张手散开 · 前推放大 · 握拳聚拢 · 捏合聚焦 · 比心开信',4600);
            }
            handleHands(result,ts);
        }catch(error){recognitionFailed(error)}
    }
    drawCam(result?.landmarks?.[0]||null);
}
async function enableGesture(){
    if(cameraSession){disableGesture();return}
    if(!navigator.mediaDevices?.getUserMedia){toast('请在系统浏览器通过 HTTPS 打开',4000);return}
    const session=cameraSession=new AbortController();
    const signal=session.signal;
    G.loading=true;
    G.lastError='';
    cameraButton.textContent='取消开启';
    let stream;
    try{
        stream=await acquireCamera(signal);
        if(signal.aborted){stream.getTracks().forEach(track=>track.stop());return}
        G.stream=G.video.srcObject=stream;
        stream.getVideoTracks()[0].addEventListener('ended',()=>{
            disableGesture(true);
            toast('摄像头已断开，请重新开启',3500);
        },{signal});
        await withTimeout(G.video.play(),15000,'PLAY_TIMEOUT');
        if(signal.aborted)return;
        diagLine('摄像头就绪 '+G.video.videoWidth+'×'+G.video.videoHeight);
        G.lastVideoTime=-1;
        cameraButton.classList.add('on');
        cameraButton.innerHTML='<i class="i">✋</i>关闭摄像头';
        cameraBox.classList.add('on');
        requestAnimationFrame(function frame(ts){
            if(signal.aborted)return;
            previewFrame(ts);
            requestAnimationFrame(frame);
        });
        startRecognition();
    }catch(error){
        if(signal.aborted)return;
        G.lastError=String(error.message||error);
        diagLine('摄像头：'+G.lastError);
        disableGesture(true);
        toast(/NotAllowed|Permission/.test(G.lastError)?'请在浏览器允许摄像头权限':
            /NotFound/.test(G.lastError)?'未找到摄像头':'相机未启动，请关闭占用相机的页面再试',5000);
        showDiag();
    }
}
retryGesture.addEventListener('click',startRecognition);
window.addEventListener('pagehide',()=>disableGesture(true));
