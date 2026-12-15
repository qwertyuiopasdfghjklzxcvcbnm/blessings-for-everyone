import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';

// Exercise the generated wrapper, not any external animation scripts.
let checked=0;
for(const group of ['xmas','love']){
    const base=resolve('dist',group);
    const entries=JSON.parse(await readFile(resolve(base,'templates.json'),'utf8'));
    assert.equal(entries.length,new Set(entries.map(t=>t.id)).size);
    for(const entry of entries){
        const folder=resolve(base,'templates',entry.id);
        const download=resolve(folder,group==='xmas'?'standalone.html':'template.zip');
        for(const path of [resolve(base,entry.thumbnail),resolve(folder,'index.html'),download]){
            assert((await stat(path)).size>0,path);
        }
        if(!entry.h5)continue;
        const page=await readFile(download,'utf8');
        const script=page.slice(page.indexOf('<script>')+8,page.lastIndexOf('</script>'));
        const gift=JSON.parse(await readFile('src/xmas/h5/'+entry.id+'.json','utf8'));
        const marker='第一句 [A] $&';
        const config={template:entry.id,replacements:[{from:gift.data.title,to:marker},{from:marker,to:'不应连锁替换'}],initialPhotos:[]};
        const frame={contentWindow:{postMessage({data}){
            assert.equal(data.title,marker,entry.id);
            if(gift.data.customData?.title===gift.data.title)assert.equal(data.customData.title,marker);
            if(entry.id==='011')assert.equal(data.initialAlbum.length,0);
            if(entry.id==='019')assert.equal(data.treeSlots.length,0);
        }}};
        runInNewContext(script,{window:{__loveTemplateConfig:config,addEventListener(){}},document:{querySelector:()=>frame}});
        frame.onload();
        assert(frame.srcdoc.includes('window.templateData'),entry.id);
        checked++;
    }
    console.log(group,entries.length,'asset sets OK');
}
console.log(checked,'H5 wrappers OK');
