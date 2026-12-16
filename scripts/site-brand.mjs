import { readFile, writeFile, readdir, copyFile } from 'node:fs/promises';
import { join, resolve, posix } from 'node:path';
import { createHash } from 'node:crypto';

export const tabAvatar='assets/previews/site-tab-avatar-2b27bc68a514.png';
const chromeAvatar='assets/previews/site-avatar-0401f72b7f8e.svg';
export const siteShells=['index.html','xmas/index.html','love/index.html','popup/index.html','guide/index.html','christmas/index.html','christmas/preview.html'];
export function isHostedPage(rel){
    return siteShells.includes(rel) || (
        /^(?:xmas|love)\/templates\/[0-9]{3}\/(?:[^/]+\/)*[^/]+\.html?$/i.test(rel) &&
        posix.basename(rel).toLowerCase()!=='standalone.html'
    );
}
export function applySiteBrand(html,rel,noticeAsset=null){
    if(!isHostedPage(rel))throw Error('Not a hosted page: '+rel);
    const rootLink=name=>posix.relative(posix.dirname(rel),name);
    // Only touch the document head; embedded HTML, scripts, and offline downloads
    // retain their original markup and assets.
    const head=/<head(?:\s[^>]*)?>[\s\S]*?<\/head\s*>/i;
    if(!head.test(html))throw Error('Hosted page has no head: '+rel);
    const link='<link rel="icon" href="'+rootLink(tabAvatar)+'" type="image/png" sizes="64x64">';
    const notice=noticeAsset?'<script defer data-site-welcome src="'+rootLink(noticeAsset)+'"></script>':'';
    html=html.replace(head,block=>block
        .replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<link\b[^>]*>/gi,tag=>{
            if (noticeAsset && /^<script\b[^>]*\bdata-site-welcome(?:\s|>)/i.test(tag))return '';
            if(!/^<link\b/i.test(tag))return tag;
            const relValue=tag.match(/\srel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
            const tokens=(relValue?.[1]??relValue?.[2]??relValue?.[3]??'').toLowerCase().split(/\s+/);
            return tokens.includes('icon')?'':tag;
        })
        // Put the favicon before large inline scene payloads.
        .replace(/<head(?:\s[^>]*)?>/i,start=>start+link+notice)
    );
    // Cache-bust cross-page navigation, not the template's hash routes. A
    // browser with a prior HTML response cached can still enter the new shell.
    const entryVersion='?v='+ (noticeAsset?posix.basename(noticeAsset,'.js'):posix.basename(tabAvatar,'.png'));
    if(rel==='index.html'){
        html=html.replace(/href="\.\/(xmas|love|popup|guide)\/(?:\?v=(?:site-tab-avatar|site-notice)-[a-f0-9]{12})?"/g,(_m,to)=>
            'href="./'+to+'/'+entryVersion+'"');
    }else if(siteShells.includes(rel)){
        html=html.replace(/href="\.\.\/(?:\?v=(?:site-tab-avatar|site-notice)-[a-f0-9]{12})?"/g,
            'href="../'+entryVersion+'"');
        html=html.replace(/href="\.\.\/xmas\/(?:\?v=(?:site-tab-avatar|site-notice)-[a-f0-9]{12})?#preview=tree"/g,
            'href="../xmas/'+entryVersion+'#preview=tree"');
    }
    if(siteShells.includes(rel)){
        html=html.replace('<span class="brand-mark" aria-hidden="true"></span>',()=>
            '<img class="brand-mark" src="'+rootLink(chromeAvatar)+'" width="33" height="33" alt="" aria-hidden="true" style="background:none">');
    }
    if (noticeAsset && rel==='index.html' && !html.includes('data-site-notice')){
        const actions='<div class="home-header-actions"><button type="button" class="source-link" data-site-notice aria-haspopup="dialog">公告</button>';
        html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/i,block=>block.replace(/<a class="source-link"[^>]*>[\s\S]*?<\/a>/i,link=>actions+link+'</div>'));
        if(!html.includes('data-site-notice'))throw Error('Website announcement trigger missing');
        html=html.replace(/<\/head\s*>/i,end=>'<style data-site-notice-toolbar>.home-header-actions{display:flex;align-items:center;gap:8px;flex:none}.home .home-header-actions .source-link{white-space:nowrap;justify-content:center}.home .home-header-actions button{cursor:pointer}@media(max-width:380px){.home-header-actions{gap:4px}.home .home-header-actions .source-link{padding-inline:8px;font-size:11px}}</style>'+end);
    }
    return html;
}
async function walk(dir,base=''){
    const names=[];
    for(const e of await readdir(dir,{withFileTypes:true})){
        const rel=base?base+'/'+e.name:e.name;
        if(e.isDirectory()) names.push(...await walk(join(dir,e.name),rel));
        else if(e.isFile() && isHostedPage(rel)) names.push(rel);
    }
    return names;
}
export async function brandSite(root){
    // Run after export packages are built. The standalone HTML and ZIPs were
    // already produced and are intentionally not altered by this step.
    const dist=resolve(root,'dist');
    let names=[...siteShells];
    for(const section of ['xmas','love']){
        const dir=section+'/templates';
        names.push(...await walk(join(dist,dir),dir));
    }
    await copyFile(resolve(root,'assets/site-favicon.ico'),join(dist,'favicon.ico'));
    const notice=await readFile(resolve(root,'src/shared/site-notice.js'));
    const noticeAsset=noticeAssetName(notice);
    await writeFile(join(dist,noticeAsset),notice);
    for(const rel of names){
        const path=join(dist,rel);
        const html=await readFile(path,'utf8');
        await writeFile(path,applySiteBrand(html,rel,noticeAsset));
    }
    return names.length;
}

export function noticeAssetName(bytes){
    return 'assets/site-notice-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.js';
}
