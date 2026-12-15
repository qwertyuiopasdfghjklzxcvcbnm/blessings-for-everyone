import {build} from 'esbuild';
import {posix} from 'node:path';

const mime={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',ico:'image/x-icon',mp3:'audio/mpeg',woff2:'font/woff2',wasm:'application/wasm',js:'text/javascript',json:'application/json'};
const type=name=>mime[name.split('.').pop().toLowerCase()]||'application/octet-stream';

// Lazy blob URLs for the models, WASM and photo collections. No file:// fetches.
export function install(data) {
    const urls=new Map();
    window.treeAsset=name=>{
        name=name.replace(/^\.\//,'');
        if(!urls.has(name)){
            const [type,encoded]=data[name];
            const raw=atob(encoded), bytes=new Uint8Array(raw.length);
            for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
            urls.set(name,URL.createObjectURL(new Blob([bytes],{type})));
            delete data[name];
        }
        return urls.get(name);
    };
    window.treeVision=async resolver=>{
        const simd=await resolver.isSimdSupported();
        const base=(data['vision/vision_wasm_internal.js']||urls.has('vision/vision_wasm_internal.js')?'vision/':'libs/mediapipe/wasm/')+'vision_wasm_'+(simd?'':'nosimd_')+'internal';
        return {wasmLoaderPath:treeAsset(base+'.js'),wasmBinaryPath:treeAsset(base+'.wasm')};
    };
}

// Bundle the original import map from 002, including its own Three.js version.
async function bundleModules(code,files){
    const imports={'three':'libs/three/three.module.js','@mediapipe/tasks-vision':'libs/mediapipe/vision_bundle.js'};
    const result=await build({stdin:{contents:code},format:'esm',bundle:true,write:false,minify:true,
        plugins:[{name:'original-modules',setup(b){
            b.onResolve({filter:/.*/},({path,importer})=>({
                path:imports[path]||posix.join(posix.dirname(importer),path.replace(/^three\/addons\//,'libs/three/addons/')),namespace:'local'
            }));
            b.onLoad({filter:/.*/,namespace:'local'},({path})=>({contents:files[path],loader:'js'}));
        }}]});
    return result.outputFiles[0].text;
}

export async function standalone(id,files){
    const text=name=>Buffer.from(files[name]).toString('utf8');
    const dataURL=(name,bytes=files[name])=>'data:'+type(name)+';base64,'+Buffer.from(bytes).toString('base64');
    const assets={},credits={};
    for(const [name,bytes] of Object.entries(files)){
        if(/^(LICENSE|UPSTREAM)/.test(name))credits[name]=text(name);
        if(/^(vision\/|libs\/mediapipe\/wasm\/|hand_models\/|images\/|photos\/|assets\/photos\/|hand_landmarker.task|vision.js|environment.hdr|font.woff2)/.test(name)
            || (id==='005' && name.startsWith('libs/mediapipe/')&&!/(hands|control_utils|drawing_utils)\.js$/.test(name))){
            assets[name]=[type(name),Buffer.from(bytes).toString('base64')];
        }
    }
    const vision=code=>code.replace(/([\w$]+(?:\.FilesetResolver)?)\.forVisionTasks\((?:"\.\/(?:libs\/mediapipe\/wasm|vision)"|'wasm'|MP_WASM)\)/g,'treeVision($1)')
        .replace(/modelAssetPath:\s*["`](\.\/hand_landmarker\.task|hand_models\/gesture_recognizer.task)["`]/g,'modelAssetPath:treeAsset("$1")');
    let html=text('index.html');
    if(id==='002'){
        const mod=/<script type="module">([\s\S]*?)<\/script>/;
        const code=vision(html.match(mod)[1]).replaceAll("fetch('./photos.json')","fetch('"+dataURL('photos.json')+"')")
            .replace('img.src = url;', "img.src = url.startsWith('photos/') ? treeAsset(url) : url;");
        const bundled=await bundleModules(code,files);
        html=html.replace(/<script src="\.\/libs\/es-module-shims.js"><\/script>/,'')
            .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
            .replace(mod,()=>'<script type="module" src="'+dataURL('bundle.js',bundled)+'"></script>');
    }
    if(id==='007'){
        html=vision(html).replace("'./vision.js'","treeAsset('vision.js')").replaceAll("'./hand_landmarker.task'","treeAsset('hand_landmarker.task')");
    }
    html=html.replace(/<link rel="stylesheet" href="(?:\.\/)?([^"]+)">/g,(_,name)=>'<style>'+text(name)+'</style>')
        .replace(/<script( defer)? src="(?:\.\/)?([^"]+)"><\/script>/g,(_,defer,name)=>{
            let code=text(name);
            if(id==='005'&&name==='script.js'){
                code=code.replace("new URL('libs/mediapipe/'+file,document.baseURI).href","treeAsset('libs/mediapipe/'+file)")
                    .replace('`./assets/photos/${i+1}.jpg`','treeAsset("assets/photos/"+(i+1)+".jpg")');
            }
            if(name==='app.js'){
                code=vision(code).replaceAll('"./environment.hdr"','(treeAsset("environment.hdr")+"#.hdr")')
                    .replaceAll('"./font.woff2"','treeAsset("font.woff2")')
                    .replaceAll('"./bells.mp3"',()=>'"'+dataURL('bells.mp3')+'"');
                if(id==='008')code=code.replace('fetch("./config.json")',()=> 'fetch("'+dataURL('config.json')+'")')
                    .replace(/(\w+)\.src=(\w+);else if\(\2 instanceof Blob\)/g,'$1.src=$2.startsWith("./images/")?treeAsset($2):$2;else if($2 instanceof Blob)');
            }
            return '<script'+(defer||'')+' src="'+dataURL(name,code)+'"></script>';
        })
        .replace(/<source src="\.\/music\/christmas.ogg"[^>]*>/,'')
        .replace(/(src="|url\(')(?:\.\/)?(assets\/music\/Cover.png|assets\/music\/special_frequency.mp3|jingle-bells.mp3|music\/christmas.mp3)/g,(_,prefix,name)=>prefix+dataURL(name));
    const boot='<script data-xmas-offline>('+install.toString()+')('+JSON.stringify(assets)+');</script>';
    const licenses='<script type="application/json" id="template-credits">'+JSON.stringify(credits).replaceAll('<','\\u003c')+'</script>';
    return html.replace(/<head\b[^>]*>/i,tag=>tag+'<meta charset="utf-8">'+boot+licenses);
}
