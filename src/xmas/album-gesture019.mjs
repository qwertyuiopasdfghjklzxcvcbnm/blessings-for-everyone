// Serialized into the outer document. The opaque gift frame receives poses only.
export function mountPhotoTree(panel,mount,asset){
    const view=document.querySelector('iframe');
    let lastPose='UNKNOWN', orbitActive=false, cameraRunning=false;
    const send=pose=>{
        if(pose!=='PHOTO')lastPose=pose;
        view.contentWindow.postMessage({type:'treeGesture',pose},'*');
    };
    const turn=(active,dx=0,reset=false,dy=0)=>{
        orbitActive=active;
        view.contentWindow.postMessage({type:'treeOrbit',active,dx,dy,reset},'*');
    };
    const quality=running=>{
        cameraRunning=running;
        view.contentWindow.postMessage({type:'treeCameraQuality',running},'*');
    };
    window.addEventListener('message',({source,data})=>{
        if(source===view.contentWindow && data?.type==='treeOrbitReady'){
            turn(orbitActive);send(lastPose);quality(cameraRunning);
        }
    });
    const video=document.createElement('video');
    let library;
    const camera=panel('019',video,async signal=>{
        quality(true);
        signal.addEventListener('abort',()=>quality(false),{once:true});
        if(!window.Hands){
            library??=new Promise((resolve,reject)=>{
                const script=document.createElement('script');
                script.onload=resolve;
                script.onerror=()=>{library=null;reject(Error('hands.js'))};
                script.src=asset('hands.js');
                document.head.append(script);
            });
            await library;
        }
        if(signal.aborted)return;
        const hands=new Hands({locateFile:asset});
        const input=document.createElement('canvas');
        const pixels=input.getContext?.('2d',{alpha:false});
        let previous='UNKNOWN';
        let anchor=null,smooth=null,unknownSince=null,raf=0,lastFrame=-Infinity,lastResult=-Infinity,lastVideoTime=-1;
        signal.addEventListener('abort',()=>{
            cancelAnimationFrame(raf);
            send('UNKNOWN');
            turn(false);
            hands.close().catch(()=>{});
        },{once:true});
        hands.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:.5,minTrackingConfidence:.5});
        hands.onResults(results=>{
            if(signal.aborted)return;
            const p=results.multiHandLandmarks?.[0];
            let pose='UNKNOWN';
            if(p){
                const dist=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y);
                const palm=dist(9,0);
                if(palm>=.02){
                    const reach=dist(12,0)/palm;
                    const extended=[8,12,16,20].filter(i=>dist(i,0)>1.45*palm).length;
                    pose=reach<1&&extended===0?'FIST':dist(4,8)<.3*palm?'PINCH':extended>=2||reach>1.6?'OPEN':'UNKNOWN';
                }
            }
            const now=performance.now();
            // A slightly tilted open hand should not reset rotation every other
            // frame. Loss stops deliberate movement immediately.
            if(p && pose==='UNKNOWN' && previous==='OPEN'){
                unknownSince??=now;
                if(now-unknownSince<180)pose='OPEN';
            }else unknownSince=null;
            if(previous!==pose){
                previous=pose;send(pose);
                if(pose!=='OPEN' && p)turn(true,0,true);
            }
            if(Boolean(p)!==orbitActive)turn(Boolean(p));
            if(pose!=='OPEN'||!p){anchor=smooth=null;return;}
            const x=1-(p[0].x+p[5].x+p[9].x+p[13].x+p[17].x)/5;
            const y=(p[0].y+p[5].y+p[9].y+p[13].y+p[17].y)/5;
            if(anchor===null || Math.hypot(x-smooth.x,y-smooth.y)>.31){
                anchor={x,y};smooth={x,y};return;
            }
            smooth.x+=(x-smooth.x)*.42;smooth.y+=(y-smooth.y)*.42;
            let dx=smooth.x-anchor.x,dy=smooth.y-anchor.y;
            if(Math.abs(dx)>.004)anchor.x=smooth.x;else dx=0;
            if(Math.abs(dy)>.004)anchor.y=smooth.y;else dy=0;
            if(!dx&&!dy)return;
            // Camera orbits opposite the mirrored hand so the visible photos
            // follow it, using the same polar bounds as a regular mouse drag.
            turn(true,Math.max(-.28,Math.min(.28,-dx*8)),false,Math.max(-.2,Math.min(.2,dy*5)));
        });
        function schedule(){
            raf=requestAnimationFrame(now=>frame(now).catch(()=>{
                if(!signal.aborted)camera.stop('识别中断，请重试');
            }));
        }
        async function frame(now=performance.now()){
            if(signal.aborted)return;
            const staleVideo=video.readyState<2 || video.currentTime===lastVideoTime;
            if(staleVideo && orbitActive && now-lastResult>700){
                previous='UNKNOWN';anchor=smooth=unknownSince=null;
                send(previous);turn(false);
            }
            // Match the native tree: max 20 inferences/sec, only new video
            // frames, and never overlap async recognizer calls.
            if(staleVideo || now-lastFrame<50){schedule();return;}
            lastFrame=now;lastVideoTime=video.currentTime;
            if(pixels && video.videoWidth && video.videoHeight){
                // Match the native tree's capture budget, on portrait cameras
                // as well: retain aspect ratio, cap the largest dimension.
                const scale=Math.min(1,320/Math.max(video.videoWidth,video.videoHeight));
                const w=Math.max(1,Math.round(video.videoWidth*scale)), h=Math.max(1,Math.round(video.videoHeight*scale));
                if(input.width!==w||input.height!==h){input.width=w;input.height=h;}
                pixels.drawImage(video,0,0,w,h);
            }
            await hands.send({image:pixels&&video.videoWidth&&video.videoHeight?input:video});
            lastResult=performance.now();
            if(!signal.aborted)schedule();
        }
        await frame();
    },'握拳聚合 · 张开散开 · 张开手掌上下左右拖动 · 捏合看照片');
    mount('019',{
        tree:['🎄 聚合',()=>send('FIST')],
        open:['✨ 散开',()=>send('OPEN')],
        photo:['🔎 照片',()=>{
            const config=window.__loveTemplateConfig;
            if(config?.template==='019'&&!config.initialPhotos?.length)return '请先添加照片';
            send('PHOTO');
        }]
    },()=>'');
}
