// The original app expects the newer Tasks Vision contract. Both the worker
// and the main-thread fallback import this same adapter.
import { HandLandmarker as Detector, FilesetResolver } from '@mediapipe/tasks-vision';
export { FilesetResolver };

function report(value) {
    if (typeof document === 'undefined') self.postMessage({sgProgress:value});
    else window.dispatchEvent(new CustomEvent('sg-progress',{detail:value}));
}

// Track the two large binary responses actually consumed by the detector.
// Avoid a preliminary download that might not be reused by the HTTP cache.
async function loadBinaries(paths) {
    const sizes = [0,0], loaded = [0,0];
    let last = -1;
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(), 150000);
    try {
        return await Promise.all(paths.map(async(path,index)=>{
            const response = await fetch(path,{signal:controller.signal});
            if (!response.ok) throw new Error('Hand model HTTP ' + response.status);
            if (!response.body?.getReader) return response.arrayBuffer();
            if (!response.headers.get('Content-Encoding')) sizes[index] = Number(response.headers.get('Content-Length'));
            const reader = response.body.getReader();
            const parts = [];
            while (true) {
                const {value,done} = await reader.read();
                if (done) break;
                parts.push(value);
                loaded[index] += value.byteLength;
                const bytes = loaded[0]+loaded[1];
                const percent = sizes.every(n=>n>0) ? Math.min(99,Math.floor(bytes*100/(sizes[0]+sizes[1]))) : null;
                const mark = percent ?? -Math.ceil(bytes/262144);
                if (mark !== last) {
                    last = mark;
                    report({bytes,percent});
                }
            }
            return new Blob(parts).arrayBuffer();
        }));
    } finally {
        clearTimeout(timeout);
        controller.abort();
    }
}

export const HandLandmarker = {
    async createFromOptions(files,options) {
        const {modelAssetPath,...baseOptions} = options.baseOptions;
        const [wasm,model] = await loadBinaries([files.wasmBinaryPath,modelAssetPath]);
        report({percent:100});
        const url = URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
        try {
            const detector = await Detector.createFromOptions({...files,wasmBinaryPath:url},{
                ...options,baseOptions:{...baseOptions,modelAssetBuffer:new Uint8Array(model)}
            });
            return {
                detectForVideo(...args) {
                    const frame = detector.detectForVideo(...args);
                    // 0.10.0 exposes handednesses; never guess from screen position.
                    return {...frame,handedness:frame.handedness ?? frame.handednesses ?? []};
                },
                close:()=>detector.close()
            };
        } finally {
            URL.revokeObjectURL(url);
        }
    }
};
