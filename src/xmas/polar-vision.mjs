// Serialized into 002. The offline bundler replaces forVisionTasks with its Blob resolver.
export async function loadPolarVision(FilesetResolver,GestureRecognizer,signal,report,lowPower){
    const files=await FilesetResolver.forVisionTasks("./libs/mediapipe/wasm");
    const model='hand_models/gesture_recognizer.task';
    const offline=typeof window.treeAsset==='function';
    const sizes=[0,0],loaded=[0,0];
    async function read(path,index){
        for(let attempt=0;attempt<2;attempt++){
            try{
                const response=await fetch(path,{signal,cache:attempt?'reload':'default'});
                if(!response.ok)throw Error('HTTP '+response.status);
                if(!response.body?.getReader)return new Uint8Array(await response.arrayBuffer());
                const reader=response.body.getReader(),chunks=[];
                sizes[index]=Number(response.headers.get('content-length'));
                loaded[index]=0;
                for(;;){
                    const {value,done}=await reader.read();
                    if(done)break;
                    chunks.push(value);
                    loaded[index]+=value.byteLength;
                    const total=sizes[0]+sizes[1],bytes=loaded[0]+loaded[1];
                    const progress=sizes.every(Boolean)?Math.min(100,Math.floor(100*bytes/total))+'%':(bytes/1048576).toFixed(1)+' MB';
                    report('相机已开启 · 手势加载 '+progress);
                }
                return new Uint8Array(await new Blob(chunks).arrayBuffer());
            }catch(error){
                if(signal.aborted||attempt||offline)throw error;
                report('连接中断，正在重试…');
                await new Promise(resolve=>setTimeout(resolve,750));
            }
        }
    }
    let bytes,wasm;
    try{
        [bytes,wasm]=await Promise.all([
            read(offline?window.treeAsset(model):model,0),
            offline?null:read(files.wasmBinaryPath,1)
        ]);
    }catch(error){
        throw Object.assign(error,{userMessage:'手势资源下载失败'});
    }
    if(signal.aborted)return;
    const binary=wasm&&URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
    if(binary)files.wasmBinaryPath=binary;
    try{
        for(const delegate of lowPower?['CPU']:['GPU','CPU']){
            if(signal.aborted)return;
            report(delegate==='CPU'?'正在启动兼容模式…':'正在启动手势识别…');
            try{
                const recognizer=await GestureRecognizer.createFromOptions(files,{
                    baseOptions:{modelAssetBuffer:bytes.slice(),delegate},
                    runningMode:'VIDEO',numHands:1
                });
                if(signal.aborted){recognizer.close();return}
                return {recognizer,cpu:delegate==='CPU'};
            }catch(error){
                if(delegate==='CPU')throw error;
                console.warn('GPU 手势初始化失败，切换 CPU',error);
            }
        }
    }finally{if(binary)URL.revokeObjectURL(binary)}
}
