import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import { resolve, join, posix } from 'node:path';
import { createHash } from 'node:crypto';

// Public ordering, not source filenames. Both previews share the same signed-off set.
const chosenSlots=[59,58,1,3,15,20,22,38,52,53,39,40,41,42];

// Only explicitly approved, metadata-free web derivatives are copied. The
// versioned directory is local build data, not the original library or Git.
export async function stageApprovedDemo(root) {
    const source=resolve(root,'.build/private-demo-20261217');
    let list;
    try { list=JSON.parse(await readFile(join(source,'approved-public-manifest.json'),'utf8')); }
    catch(e){ if(e.code==='ENOENT')return null; throw e; }
    if(!Array.isArray(list)||list.length!==59)throw Error('Expected 59 approved demo photos');
    const hash=b=>createHash('sha256').update(b).digest('hex');
    const originalRevision=hash(list.map(a=>a.sha256).join(':')).slice(0,12);
    const rev=hash(chosenSlots.map(n=>list[n-1].sha256).join(':')).slice(0,12);
    // Keep chosen photos at their existing URLs so a browser can reuse its cache.
    const dir='assets/site-demo/jiuzhai-'+originalRevision;
    const output=resolve(root,'dist',dir);
    await mkdir(output,{recursive:true});
    const files=[];
    for(const n of chosenSlots){
        const row=list[n-1],expected=String(n).padStart(3,'0')+'.jpg';
        if(row.name!==expected)throw Error('Demo order mismatch: '+expected);
        const bytes=await readFile(join(source,'photos',expected));
        if(bytes.length!==row.bytes||hash(bytes)!==row.sha256)throw Error('Unexpected demo photo: '+expected);
        await writeFile(join(output,expected),bytes);
        files.push(dir+'/'+expected);
    }
    // A repeat build can start with the previous generated directory. Retire
    // only verified matches from that one immutable old demo, never originals.
    for(const [i,row] of list.entries()){
        if(chosenSlots.includes(i+1))continue;
        const path=join(output,String(i+1).padStart(3,'0')+'.jpg');
        try{
            const bytes=await readFile(path);
            if(bytes.length!==row.bytes||hash(bytes)!==row.sha256)throw Error('Unrecognized demo derivative: '+path);
            await unlink(path);
        }catch(error){if(error.code!=='ENOENT')throw error;}
    }
    // The hosted loader is unchanged across photo picks; it has its own cache key.
    return {rev,files,loaderRevision:originalRevision};
}
const routes=(demo,page)=>demo.files.map(asset=>posix.relative(posix.dirname(page),asset));
export function setNativeDemo(html,demo) {
    if(!demo)return html;
    const attr='data-demo-photos="'+routes(demo,'christmas/preview.html').join(',')+'"';
    const original=/data-demo-photos="[^"]*"/;
    if(!original.test(html))throw Error('Native demo attribute missing');
    return html.replace(original,()=>attr);
}
export function setGalaxyDemo(html,demo) {
    if(!demo)return html;
    const urls=JSON.stringify(routes(demo,'xmas/templates/008/index.html'));
    const token='</head>';
    if(html.split(token).length!==2||html.split('src="./app.js"').length!==2)
        throw Error('008 hosted markup needs review');
    return html.replace(token,()=>'<script type="application/json" id="site-galaxy-demo">'+urls+'</script>'+token)
        .replace('src="./app.js"','src="./app.js?demo='+demo.loaderRevision+'"');
}
export function galaxyRuntime(source) {
    const hook='const { filePattern, folder, maxImages, maxConsecutiveFails, supportedExtensions } = CONFIG.preload;';
    if(source.split(hook).length!==2)throw Error('008 demo preload hook missing');
    return source.replace(hook,()=>`// Hosted demo data exists only on the website. Personal/empty edits exit above.
            const demoFiles = JSON.parse(document.getElementById('site-galaxy-demo')?.textContent || 'null');
            if (Array.isArray(demoFiles) && demoFiles.length) {
                const demoLoader = new THREE.TextureLoader();
                imageLoader.loaded=0;
                imageLoader.failed=0;
                imageLoader.isLoading=true;
                imageLoader.total=demoFiles.length;
                for(let i=0;i<demoFiles.length;i+=6) {
                    const batch=await Promise.allSettled(demoFiles.slice(i,i+6).map(url=>demoLoader.loadAsync(url)));
                    for(const result of batch) {
                        if(result.status==='fulfilled'){
                            result.value.colorSpace=THREE.SRGBColorSpace;
                            addPhotoToScene(result.value);
                            imageLoader.loaded++;
                        } else imageLoader.failed++;
                    }
                }
                imageLoader.isLoading=false;
                if(imageLoader.failed)showToast('部分示例照片未加载，可刷新重试','warning',3000);
                return;
            }
            `+hook);
}
