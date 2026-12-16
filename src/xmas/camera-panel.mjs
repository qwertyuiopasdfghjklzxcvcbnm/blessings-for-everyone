// This function is serialized into the original scripts, including offline HTML.
export function cameraPanel(id,video,prepare,hint){
    const box=document.createElement('aside');
    box.id='gesture-camera';
    box.dataset.tree=id;
    const status=document.createElement('div');
    status.setAttribute('role','status');
    const toggle=document.createElement('button');
    toggle.type='button';
    toggle.id='camera-toggle';
    toggle.textContent='开启摄像头';
    toggle.setAttribute('aria-pressed','false');
    video.muted=true;
    video.playsInline=true;
    video.hidden=true;
    box.append(video,status,toggle);
    document.body.append(box);
    for(const ev of ['pointerdown','touchstart','mousedown','click','dblclick'])
        box.addEventListener(ev,e=>e.stopPropagation());
    let session;
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent='重试手势';
    retry.id='retry-gesture';
    // A model failure must not discard an already authorized camera stream.
    async function recognize(cameraSignal){
        retry.remove();
        box.dataset.state='loading';
        const task=new AbortController();
        const abort=()=>task.abort();
        cameraSignal.addEventListener('abort',abort,{once:true});
        const report=message=>{if(!task.signal.aborted&&status.textContent!==message)status.textContent=message};
        const timer=setTimeout(()=>failed('手势加载超时'),180000);
        function failed(message){
            if(task.signal.aborted)return;
            clearTimeout(timer);
            cameraSignal.removeEventListener('abort',abort);
            abort();
            box.dataset.state='preview';
            status.textContent='相机已开启 · '+message;
            retry.onclick=()=>recognize(cameraSignal);
            box.append(retry);
        }
        task.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
        report('相机已开启 · 正在加载手势…');
        try{
            await prepare(task.signal,report,failed);
            if(task.signal.aborted)return;
            clearTimeout(timer);
            box.dataset.state='active';
            report(hint);
        }catch(error){
            if(task.signal.aborted)return;
            console.warn('gesture init:',error);
            failed(error.userMessage||'手势识别未启动');
        }
    }
    function stop(message=''){
        const prev=session;
        session=null;
        prev?.abort();
        retry.remove();
        retry.onclick=null;
        video.srcObject?.getTracks().forEach(t=>t.stop());
        video.srcObject=null;
        video.hidden=true;
        toggle.id='camera-toggle';
        toggle.textContent='开启摄像头';
        toggle.setAttribute('aria-pressed','false');
        status.textContent=message;
        box.dataset.state='off';
    }
    async function start(){
        if(session)return;
        if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia){
            stop('请用系统浏览器通过 HTTPS 打开');
            return;
        }
        const task=session=new AbortController();
        const signal=task.signal;
        toggle.textContent='取消开启';
        toggle.id=id==='005'?'skip-camera':'camera-toggle';
        status.textContent='请允许摄像头权限';
        box.dataset.state='pending';
        let timer=setTimeout(()=>stop('等待授权超时，可重试'),30000);
        signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
        try{
            const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
            if(signal.aborted){stream.getTracks().forEach(t=>t.stop());return}
            clearTimeout(timer);
            timer=setTimeout(()=>stop('相机没有画面，请关闭其他拍摄页面后重试'),20000);
            stream.getVideoTracks()[0].addEventListener('ended',()=>stop('相机已断开'),{signal});
            video.srcObject=stream;
            status.textContent='等待摄像头画面…';
            toggle.textContent='关闭摄像头';
            toggle.setAttribute('aria-pressed','true');
            video.hidden=false;
            await video.play();
            if(signal.aborted)return;
            clearTimeout(timer);
            await recognize(signal);
        }catch(e){
            if(signal.aborted)return;
            const reason={NotAllowedError:'未获授权，请在浏览器允许摄像头',NotFoundError:'未发现摄像头',NotReadableError:'相机被占用，请关闭其他应用'};
            stop(reason[e.name]||'摄像头未启动，请关闭其他拍摄页面后重试');
            console.warn('gesture camera:',e.message);
        }
    }
    toggle.onclick=()=>session?stop():start();
    window.addEventListener('pagehide',()=>stop());
    return {start,stop,box};
}
