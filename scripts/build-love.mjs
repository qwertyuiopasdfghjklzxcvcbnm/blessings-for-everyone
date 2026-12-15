import {readFile,writeFile,mkdir,readdir,cp} from 'node:fs/promises';
import {resolve,dirname,relative,posix} from 'node:path';
import {createHash} from 'node:crypto';
import {zipSync,strToU8} from 'fflate';
import {templates} from '../src/love/templates.js';
import {customizeHTML} from '../src/love/adapter.js';

const slash = path=>path.replaceAll('\\','/');
async function walk(dir) {const list=[];for(const entry of await readdir(dir,{withFileTypes:true})){const path=resolve(dir,entry.name);if(entry.isDirectory())list.push(...await walk(path));else list.push(path);}return list;}
const CSP = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'self' 'unsafe-inline' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; object-src 'none'; form-action 'self'; base-uri 'self';";
const notes = `Awesome-Love-Code 本地模板集\n上游：https://github.com/sun0225SUN/Awesome-Love-Code\n固定提交：1de3abc7aac35bcfaceadc0ee8cac3d194846be0\n\n原版视觉、文案和动画作为模板保留。vendor 目录保存逐字节原始副本；本文件夹为可运行兼容版本。\n兼容层：本地化脚本、3D 模型与可取得的图片；移除统计、百度推广、远程字体和失效在线音乐；修复原版遗留的空节点、缺少插件和错误脚本。\n015 的远程火花贴图已 404，使用本地生成的同类光点，失效音效停用；017 的失效封面采用该模板已有风景图；025 原版远程头像补取后迁到本地；原始素材不被覆盖。缺失装饰背景与字体回退到已有底色和系统字体。\n\n修改文案通过独立运行时处理 DOM 和 Canvas 文字，不重做动画，不修改压缩依赖的 JavaScript 字符串。图片里的文字不在替换范围。\nZIP 中每个 HTML 都携带定制配置，保留子页面跳转及全部本地素材；解压后打开 index.html。浏览器音乐需用户点击，真实手机及 Safari 尚未逐模板验收。\n上游总项目为 MIT；第三方代码和素材保留各自的版权注释、来源和许可，不将音乐、照片或 GSAP 的许可改称本项目 MIT。\n`;

export async function buildLove(root) {
    const vendor=resolve(root,'vendor/awesome-love-code'),out=resolve(root,'dist/love'),deps=resolve(root,'assets/love-deps');
    const upstream=JSON.parse(await readFile(resolve(vendor,'UPSTREAM.json'),'utf8'));
    // Detect accidental edits to original templates instead of silently turning
    // our compatibility copies into a different upstream baseline.
    for(const [name,hash] of Object.entries(upstream.files)) {
        const actual=createHash('sha256').update(await readFile(resolve(vendor,name))).digest('hex');
        if(actual!==hash)throw new Error('Original template was modified: '+name);
    }
    await mkdir(out,{recursive:true});await cp(resolve(vendor,'previews'),resolve(out,'previews'),{recursive:true});
    const license=await readFile(resolve(vendor,'LICENSE'),'utf8'),sources=await readFile(resolve(deps,'SOURCES.json'),'utf8');
    const manifest=[];
    const remoteScripts = new Map([
        ['http://libs.baidu.com/jquery/1.8.3/jquery.min.js','jquery-1.8.3.min.js'],
        ['https://cdn.bootcdn.net/ajax/libs/jquery/3.5.1/jquery.js','jquery-3.5.1.min.js'],
        ['https://cdn.bootcdn.net/ajax/libs/jquery/3.5.0/jquery.js','jquery-3.5.0.min.js'],
        ['https://cdn.bootcss.com/wow/1.1.2/wow.js','wow-1.1.2.min.js'],
        ['//cdn.bootcss.com/zepto/1.2.0/zepto.min.js','zepto-1.2.0.min.js'],
        ['//cdn.bootcss.com/vue/2.2.6/vue.min.js','vue-2.2.6.min.js'],
        ['https://cdn.jsdelivr.net/gh/zyoushuo/Blog/hexo/js/mouse_slide.js','mouse_slide.js'],
        ['https://cdn.jsdelivr.net/gh/zyoushuo/Blog/hexo/js/clicklove.js','clicklove.js']
    ]);
    const icon=await readFile(resolve(root,'assets/favicon.svg'));
    const model='data:text/plain;base64,'+(await readFile(resolve(deps,'heart_2.obj'))).toString('base64');
    for(const entry of templates) {
        const dir=resolve(vendor,'Web',entry.id),dest=resolve(out,'templates',entry.id),files={},paths=await walk(dir);
        const pathSet=new Set(paths.map(p=>slash(relative(dir,p))));
        const repairs=[];
        const put=(name,data)=>{files[name]=typeof data==='string'?strToU8(data):new Uint8Array(data);};
        put('_integration/favicon.svg',icon);put('_integration/heart.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="#f2e7e3"/><path fill="#ad5965" d="M80 120C18 82 30 35 58 45c10 3 18 12 22 17 4-5 12-14 22-17 28-10 40 37-22 75Z"/></svg>');
        const dependency=async name=>{put('_integration/'+name,await readFile(resolve(deps,name)));return '_integration/'+name;};
        const htmlBase = name=>posix.dirname(name)==='.'?'':posix.dirname(name)+'/';
        for(const path of paths) {
            const name=slash(relative(dir,path));let data=await readFile(path);
            if(!/\.(?:html?|js|css)$/i.test(name)){put(name,data);continue;}
            let text=data.toString('utf8');const isHTML=/\.html?$/i.test(name),isCSS=/\.css$/i.test(name);
            for(const [url,file] of remoteScripts)if(text.includes(url)){
                const local=await dependency(file);
                text=text.replaceAll(url,isCSS?posix.relative(posix.dirname(name),local):isHTML?posix.relative(posix.dirname(name),local):'./'+local);
                repairs.push('local dependency: '+file);
            }
            if(text.includes('https://assets.codepen.io/127738/heart_2.obj')){text=text.replaceAll('https://assets.codepen.io/127738/heart_2.obj',model);repairs.push('embedded original heart model for offline XHR');}
            if(entry.id==='017') {
                if(text.includes('https://i.loli.net/2021/06/08/CfvzqNFHag8G3bi.jpg'))text=text.replaceAll('https://i.loli.net/2021/06/08/CfvzqNFHag8G3bi.jpg',await dependency('17-avatar.jpg'));
                text=text.replaceAll('https://cdn.jsdelivr.net/gh/sun0225SUN/photos/img/20210628215046.jpg','./images/fj1.jpg');
                text=text.replace(/document\.getElementById\("(lovetime[12])"\)\.innerHTML/g,';(document.getElementById("$1") || {}).innerHTML');
            }
            if(entry.id==='025') {
                for(const [number,file] of [['304915556','25-avatar-a.jpg'],['1656071287','25-avatar-b.jpg']]) {
                    const url=`https://q1.qlogo.cn/g?b=qq&nk=${number}&s=640`;
                    if(text.includes(url))text=text.replaceAll(url,await dependency(file));
                }
            }
            if(entry.id==='015'&&isHTML){
                text=text.replace('https://cantelope.org/NYE/','./_integration/NYE/').replace('"spark" + i + ".png"','"spark" + i + ".svg"').replace(/new Audio\(s \+ "pow[1-4]\.ogg"\)/g,'new Audio()');
                for(let i=1;i<=10;i++)put(`_integration/NYE/spark${i}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g"><stop stop-color="#fff"/><stop offset=".22" stop-color="${['#f84','#84f','#8ff','#fff','#4f8','#f44'][i%6]}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#g)"/></svg>`);
                repairs.push('404 NYE sprites: local glow sprites; missing sound disabled');
            }
            if(entry.id==='013'&&name==='js/functions.js')text=text.replace('gardenCanvas=$garden[0];gardenCanvas.width','gardenCanvas=$garden[0];if(!gardenCanvas)return;gardenCanvas.width');
            if(entry.id==='014'&&name==='js/demo.js') {
                const clearFunction=text.match(/    function auto\(\)\{[\s\S]*?\r?\n    \}/)?.[0];
                if(!clearFunction)throw new Error('014 clear handler no longer matches the pinned original');
                text=text.replace(clearFunction,'').replace(/^emp\(\);\r?\n/m,'')
                    .replace(/\$\('\.but'\)\.click\(function\s*\(\)\s*\{\s*auto\(\);\s*\}\)/,'')
                    .replace('timer = setInterval','clearInterval(timer); timer = setTimeout')
                    .replace('$(this).text() + "</span>"',"$('<div>').text($(this).text()).html() + \"</span>\"");
                text=clearFunction.trim()+'\n'+text+'\n$(".but").on("click", auto);';
                repairs.push('014: clear handler scope, one-shot blur timer, literal editable text');
            }
            if(entry.id==='028'&&name==='js/index.js')text=text.replace(/audio\.src\s*=\s*trackUrl\[currIndex\];?/g,'/* Upstream mp3 files are absent. */');
            if(isHTML) {
                // This template is an archived search-page UI. Preserve its
                // markup/CSS and native show.html form, not its tracking SDKs.
                if(entry.id==='018'&&name==='index.html') {
                    text=text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/\s+on\w+\s*=\s*(["'])[\s\S]*?\1/gi,'');
                    // Keep the search interaction, but never send its typed
                    // message as a query string to static-server access logs.
                    const localForm=`<script>document.addEventListener('DOMContentLoaded',function(){var f=document.getElementById('form');if(f)f.addEventListener('submit',function(e){e.preventDefault();var u=new URL(f.getAttribute('action'),document.baseURI);u.search='';u.hash='message='+encodeURIComponent(document.getElementById('kw').value);location.assign(u.href);});});</script>`;
                    text=text.replace(/<\/body>/i,()=>localForm+'</body>');
                    repairs.push('search appearance retained; typed input stays in URL fragment; archived Baidu scripts removed');
                }
                text=text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,tag=>{
                    if(/(?:hm\.baidu\.com|cnzz\.com|zhanzhang\.baidu\.com|push\.js|share\.baidu\.com|idm-su\.baidu\.com)/i.test(tag))return '';
                    if(entry.id==='001'&&tag.includes('var c = document.getElementsByTagName'))return '';
                    if(entry.id==='013'&&tag.includes('var offsetX ='))return '';
                    if(entry.id==='028'&&/^<script[^>]*>\s*hitokoto\(\)\s*<\/script>$/i.test(tag))return '';
                    if(entry.id==='020'&&name==='404.html'&&/src=["'](?:js\/index\.js|http:\/\/zhangwenli\.com)/i.test(tag))return '';
                    return tag;
                });
                if(entry.id==='020'&&name==='404.html')text=text.replace('href="/"','href="./index.html"');
                text=text.replace(/<link\b[^>]*>/gi,tag=>{
                    const href=tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
                    if(/\brel\s*=\s*["'](?:shortcut )?icon/i.test(tag)||/(?:fonts\.googleapis|dns-prefetch|opensearchdescription)/i.test(tag))return '';
                    if(href&&!/^(?:https?:|\/\/|data:|#)/.test(href)&&!pathSet.has(posix.normalize(htmlBase(name)+href.split(/[?#]/)[0])))return '';
                    return tag;
                });
                text=text.replace(/<meta\b[^>]*http-equiv\s*=\s*["']refresh["'][^>]*>/gi,'');
                if(entry.id==='009')text=text.replace(/src=["']blank\.mp3["']/gi,'src="about:blank"');
                text=text.replace(/(<(?:audio|source)\b[^>]*?)\s+src\s*=\s*(["'])(?:https?:\/\/[^"']*|index_1\.html)\2/gi,'$1');
                if(entry.id==='017')text=text.replace('<script src="./js//lovetime.js">','<script src="./js/lovetime.js">');
                if(entry.id==='024')text=text.replace('<script src="js/script.js"',`<script src="${await dependency('jquery.countdown-2.2.0.min.js')}"></script><script src="js/script.js"`);
                text=text.replace(/<img\b[^>]*>/gi,tag=>{
                    const src=tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
                    if(src&&/^(https?:)?\/\//.test(src))return tag.replace(src,posix.relative(posix.dirname(name),'_integration/heart.svg'));
                    return tag;
                });
                const prefix=posix.relative(posix.dirname(name),'_integration/favicon.svg');
                if(!/<head\b/i.test(text))text='<!doctype html><html><head></head><body>'+text+'</body></html>';
                text=text.replace(/<head\b[^>]*>/i,tag=>tag+`<meta http-equiv="Content-Security-Policy" content="${CSP}"><link rel="icon" href="${prefix}">`);
                text=customizeHTML(text,{});
            }
            if(isCSS||isHTML) {
                text=text.replace(/@import\s+(?:url\()?['"]?(?:https?:)?\/\/fonts\.googleapis[^;]+;/gi,'');
                text=text.replace(/@font-face\s*\{[^}]*\}/gi,block=>{
                    const urls=[...block.matchAll(/url\(\s*['"]?([^\s'"()]+)['"]?\s*\)/g)].map(m=>m[1]);
                    return urls.some(url=>/^https?:/.test(url)||(!/^data:/.test(url)&&!pathSet.has(posix.normalize(posix.dirname(name)+'/'+url.split(/[?#]/)[0]))))?'':block;
                });
                text=text.replace(/url\(\s*(['"]?)([^'"()\s]+)\1\s*\)/gi,(all,quote,url)=>{
                    if(/^(?:data:|#)/.test(url))return all;
                    if(/^(?:https?:)?\/\//.test(url))return 'none';
                    const resolved=posix.normalize(posix.dirname(name)+'/'+url.split(/[?#]/)[0]);
                    return pathSet.has(resolved)||resolved.includes('_integration/')?all:'none';
                });
            }
            put(name,text);
        }
        put('LICENSE',license);put('INTEGRATION.txt',notes);put('DEPENDENCY-SOURCES.json',sources);
        put('UPSTREAM.json',JSON.stringify({repository:upstream.repository,commit:upstream.commit,template:entry.id,compatibilityRepairs:[...new Set(repairs)]},null,2));
        await mkdir(dest,{recursive:true});
        for(const [name,data] of Object.entries(files)){const path=resolve(dest,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,data);}
        const archive=zipSync(files,{level:6});await writeFile(resolve(dest,'template.zip'),archive);
        const original=await readFile(resolve(dir,'index.html'),'utf8');
        const originalTitle=original.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/&#\d+;/g,'')||entry.name;
        let corpus=original.replace(/^[\s\S]*?<body\b[^>]*>/i,'');
        for(const path of paths)if(/\.js$/i.test(path)&&!/(?:jquery|three|vue|gsap|swiper|vendor|\.min\.)/i.test(relative(dir,path))&&(await readFile(path)).length<200000)corpus+='\n'+await readFile(path,'utf8');
        const defaultTexts=['小孙同学','小爱同学','刘嘉欣','某某某','Qian'].filter(text=>corpus.includes(text));
        if(['013','027'].includes(entry.id))defaultTexts.push('xx');
        if(entry.id==='016')defaultTexts.push('XX');
        manifest.push({...entry,title:originalTitle,commit:upstream.commit,defaultTexts,designWidth:['004','025'].includes(entry.id)?500:1100,designHeight:['004','025'].includes(entry.id)?900:800,archiveBytes:archive.length,repairs:[...new Set(repairs)]});
    }
    await writeFile(resolve(out,'templates.json'),JSON.stringify(manifest,null,2));
    await writeFile(resolve(out,'INTEGRATION.txt'),notes);await writeFile(resolve(out,'LICENSE'),license);
    return manifest;
}
