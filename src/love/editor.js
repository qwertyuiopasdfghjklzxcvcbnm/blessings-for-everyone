import { installViewport } from '../shared/viewport.js';
import { unzipSync,zipSync,strFromU8,strToU8 } from 'fflate';
import { templates as loveTemplates,upstreamURL } from './templates.js';
import { featureTags, featureFilters, mountOptions } from '../xmas/template-options.js';
import trees from '../xmas/templates.json';
const christmas=document.body.classList.contains('xmas-page');
const templates=christmas ? [
    {id:'原创',name:'照片圣诞树',category:'上传照片',style:'照片圣诞树',features:{maxPhotos:true,camera:true},thumbnail:'../assets/previews/tree.png',href:'../christmas/'},
    ...trees
] : loveTemplates;
import { customizeHTML } from './adapter.js';
import { configTag, saveHTML } from '../shared/download.js';

const nativeTree={...templates[0],id:'tree',title:'Merry Christmas',designWidth:1000,designHeight:750,defaultTexts:['MERRY CHRISTMAS']};
const isTree=()=>christmas && selected===nativeTree;
let treePhotos=[];
const supportsPhotos=entry=>christmas && !!(entry?.features?.maxPhotos || entry?.features?.background);
async function initialPhoto(file){
    if(file.size>20*1024*1024)throw Error('单张照片不能超过 20 MB');
    const src=URL.createObjectURL(file);
    try {
        const image=new Image();
        image.src=src;
        await image.decode();
        const scale=Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        return canvas.toDataURL('image/jpeg',0.88);
    } finally { URL.revokeObjectURL(src); }
}
const withPhotos=(html,photos)=>html.replace(/<script id="blessing-data"[^>]*>[\s\S]*?<\/script>/,()=>configTag({version:1,photos}));

const $ = id => document.getElementById(id);
const make = (tag,className,text) => {const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
let category='全部',selected=null,sourceHTML='',personal=true,loadNumber=0,manifest=[];
const preview=$('template-preview'),largeFrame=$('large-template-frame'),dialog=$('large-preview');
const previewConfigs=window.__loveTemplatePreviews=new WeakMap();
const busy = value => {for(const id of ['apply-template','download-template','reset-template'])$(id).disabled=value;};
// Thumbnail URLs change only when their bytes change, so an older browser
// cache cannot pair a previous card with the current finished page.
function thumbnailURL(template) {
    const version=__CHRISTMAS_COVER_VERSIONS__[template.href ? 'tree' : template.id];
    return christmas && version ? template.thumbnail+'?v='+version : template.thumbnail;
}
const demoVersion=__SITE_DEMO_REVISION__?'?demo='+__SITE_DEMO_REVISION__:'';
const nativePreview='../christmas/preview.html'+demoVersion;
const xmasRevision=id=>christmas && __XMAS_TEMPLATE_REVISIONS__[id] ? '?v='+__XMAS_TEMPLATE_REVISIONS__[id] : '';
function templatePage(id) {
    const revision=christmas && id==='008'?demoVersion:xmasRevision(id);
    return './templates/'+id+'/index.html'+revision;
}
function renderGallery() {
    const query=$('template-search').value.trim().toLowerCase();
    const featured=[],regular=[];
    for(const t of templates){
        const tags=christmas?featureTags(t):[t.category];
        if(category!=='全部'&&!tags.includes(category))continue;
        const searchTag=christmas?t.style:t.category;
        if(![t.id,t.name,searchTag,t.category,...tags].join(' ').toLowerCase().includes(query))continue;
        const photoFirst=christmas && category==='全部' && tags.includes('上传照片');
        (photoFirst?featured:regular).push(t);
    }
    const found=featured.concat(regular);
    const fragment=document.createDocumentFragment();
    for(const t of found){
        const card=make('a','template-card');card.href=christmas ? '#preview='+(t.href?'tree':t.id) : `#template=${t.id}`;card.dataset.template=t.id;card.setAttribute('aria-label',christmas?t.name+'，预览成品':`${t.id} ${t.name}，使用原版模板`);
        const visual=make('div','template-image'),image=make('img');image.src=thumbnailURL(t);image.alt=`${t.name}的原版预览`;image.loading='lazy';image.width=640;image.height=480;visual.append(image,make('span','template-id',t.id));
        const heading=make('div','template-card-heading');heading.append(make('h2','',t.name),make('span','','↗'));card.append(visual,heading,make('span','template-category',christmas?t.style:t.category));fragment.append(card);
    }
    $('template-grid').replaceChildren(fragment);$('template-count').textContent=`${String(found.length).padStart(2,'0')} / ${templates.length} 个模板`;$('no-results').hidden=found.length!==0;
}
for(const name of christmas?featureFilters(templates):['全部',...new Set(templates.map(t=>t.category))]){
    const button=make('button','',name);button.type='button';button.setAttribute('aria-pressed',String(name===category));button.onclick=()=>{category=name;for(const item of $('template-filters').children)item.setAttribute('aria-pressed',String(item===button));renderGallery();};$('template-filters').append(button);
}
$('template-search').addEventListener('input',renderGallery);renderGallery();

function addReplacement(from='',to=from) {
    if($('replacement-list').children.length>=40){$('template-status').textContent='每个作品最多设置 40 条替换。';return;}
    const row=make('div','replacement-row'),top=make('div','replacement-row-top'),left=make('label','','原版文字'),a=make('input'),right=make('label','','替换成'),b=make('input'),remove=make('button','remove-replacement','×');
    a.value=from;a.maxLength=1000;a.className='replace-from';b.value=to;b.maxLength=1000;b.className='replace-to';remove.type='button';remove.setAttribute('aria-label','删除这条文案替换');remove.onclick=()=>row.remove();left.append(a);right.append(b);top.append(left,remove);row.append(top,right);$('replacement-list').append(row);
    return b;
}
$('add-replacement').onclick=()=>addReplacement()?.focus();
const options=make('div','template-options');
options.hidden=true;
const replacementsPanel=make('div','replacement-panel');
const replacementHeading=$('add-replacement').parentElement;
replacementHeading.before(options,replacementsPanel);
replacementsPanel.append(replacementHeading,replacementHeading.nextElementSibling,$('replacement-list'),$('original-texts'));
let readOptions=null;
const hasLetter=entry=>christmas && entry?.id==='007';
const letterGroup=make('fieldset','letter-fields');
letterGroup.id='letter-editor';letterGroup.hidden=true;letterGroup.disabled=true;
letterGroup.append(make('legend','','编辑信件'),make('p','field-hint','这些内容只保存在预览和你下载的 HTML 里，不会上传。'));
const letterInputs={};
for(const [key,name,limit] of [['to','收件人 / 称呼',20],['greet','信件标题',24],['body','正文',6000],['from','落款',24]]){
    const label=make('label','',name),input=make(key==='body'?'textarea':'input');
    input.id='letter-'+key;input.maxLength=limit;input.autocomplete='off';
    if(key==='body')input.rows=5;
    letterInputs[key]=input;label.append(input);letterGroup.append(label);
}
$('add-replacement').parentElement.before(letterGroup);
function fillLetter(values){
    for(const [key,input] of Object.entries(letterInputs))input.value=typeof values?.[key]==='string'?values[key]:'';
}
function readLetter(doc){
    const markup=doc.getElementById('site-letter-defaults');
    if(!markup)throw Error('未能载入信件原文，请刷新页面后重试。');
    const values=JSON.parse(markup.textContent);
    if(Object.keys(letterInputs).some(key=>typeof values?.[key]!=='string'))throw Error('信件原文不完整，请刷新页面后重试。');
    return values;
}
function configuration(validate=true) {
    const title=$('template-title').value.trim();
    if(validate&&!title){$('template-title').reportValidity();throw new Error('请填写网页标题。');}
    const replacements=[...$('replacement-list').children].map(row=>({from:row.querySelector('.replace-from').value,to:row.querySelector('.replace-to').value})).filter(row=>row.from);
    if(new Set(replacements.map(r=>r.from)).size!==replacements.length)throw new Error('原版文字有重复，请合并后再预览或下载。');
    const config={version:1,template:selected.id,title,replacements};
    if(readOptions)config[selected.editor]=readOptions();
    if(hasLetter(selected)){
        config.letterMode='mine';
        config.letter=Object.fromEntries(Object.entries(letterInputs).map(([key,input])=>[key,input.value]));
    }
    if(isTree()){
        config.photoFrame=$('tree-frame').value;
        config.photoLayout=$('tree-layout').value;
        const original='MERRY CHRISTMAS';
        const rule=replacements.find(r=>r.from.trim().toUpperCase()===original && r.to!==r.from);
        config.heading=rule ? rule.to : (title && title!==nativeTree.title ? title : original);
    }
    if(supportsPhotos(selected) && !isTree())config.initialPhotos=treePhotos;
    return config;
}
function syncTreeTitle(){
    if(!isTree() || !personal || !sourceHTML)return;
    try{
        const config=configuration(false);
        preview.contentWindow?.syncTreeHeading?.(config);
    }catch(error){$('template-status').textContent=error.message;}
}
$('template-title').addEventListener('input',syncTreeTitle);
$('replacement-list').addEventListener('input',syncTreeTitle);
$('replacement-list').addEventListener('click',event=>{
    if(event.target.closest('.remove-replacement'))syncTreeTitle();
});
preview.addEventListener('load',syncTreeTitle);
const titleHint=make('p','field-hint','树上标题默认跟随网页标题。单独修改下方 MERRY CHRISTMAS 的替换文字，可让两处标题不同。');
titleHint.hidden=true;
$('template-title').closest('label').after(titleHint);
const phoneViewport=installViewport(false,resizePreviews);
phoneViewport.watch(preview);
phoneViewport.watch(largeFrame);
function fitFrame(frame,stage) {
    if(!selected)return;
    // Render the tree at the same CSS viewport as the downloaded page.
    const full=christmas && stage.id==='large-preview-stage';
    if(full && (!stage.clientWidth||!stage.clientHeight))return;
    const width=full?stage.clientWidth:christmas?window.innerWidth:(selected.designWidth||1100);
    const height=full?stage.clientHeight:christmas?phoneViewport.height():(selected.designHeight||800);
    if(stage.id==='preview-stage')stage.style.aspectRatio=christmas?width+' / '+height:'';
    const scale=Math.min(stage.clientWidth/width,stage.clientHeight/height);
    Object.assign(frame.style,{width:width+'px',height:height+'px',transform:`scale(${scale})`,left:(stage.clientWidth-width*scale)/2+'px',top:(stage.clientHeight-height*scale)/2+'px'});
}
const note=document.querySelector('.download-note'),standardNote=note.textContent;
const downloadButton=$('download-template'),standardDownload=downloadButton.textContent;
const photoTools=make('div','initial-photos');
photoTools.hidden=true;
const count=make('span','field-hint'),clearPhotos=make('button','inline-button','清空照片');
clearPhotos.type='button';
const addPhotos=make('button','btn subtle','＋ 添加初始照片');
addPhotos.type='button';
addPhotos.id='add-initial-photos';
const picker=make('input');
picker.type='file';
picker.multiple=true;
picker.accept='image/jpeg,image/png,image/webp,image/gif';
picker.hidden=true;
const photoRow=make('div','replacement-heading');
photoRow.append(count,clearPhotos);
const treeStyles=make('div','tree-styles');
treeStyles.innerHTML='<label>照片相框<select id="tree-frame"><option value="gold">金色细框</option><option value="instant">拍立得白框</option></select></label>'+
    '<label>照片排列<select id="tree-layout"><option value="random">随机分布</option><option value="spiral">螺旋排列</option></select></label>';
treeStyles.onchange=()=>{personal=true;updatePreview();};
photoTools.append(treeStyles,addPhotos,picker,photoRow);
document.querySelector('.form-actions').before(photoTools);
let pendingFiles=null;
addPhotos.onclick=()=>picker.click();
// Forward to the same image processor as the in-tree upload button.
function deliverFiles(){
    const input=preview.contentDocument?.getElementById('file-input');
    if(!pendingFiles || !input?.onchange || !preview.contentDocument.body.hasAttribute('data-tree-editor'))return;
    input.files=pendingFiles;
    pendingFiles=null;
    input.dispatchEvent(new Event('change'));
}
// Keep both upload entry points in the same draft; the original demo remains independent.
for(const frame of [preview,largeFrame])frame.addEventListener('load',()=>{
    if(!christmas || selected?.editor!=='shiguang' || !previewConfigs.get(frame)?.shiguang)return;
    const doc=frame.contentDocument;
    doc?.addEventListener('change',event=>{
        if(event.target.id!=='photos' || !event.target.files.length)return;
        event.stopImmediatePropagation();
        if(addPhotos.disabled)return;
        picker.files=event.target.files;
        picker.dispatchEvent(new Event('change'));
    },true);
});
picker.onchange=async()=>{
    if(!sourceHTML || !picker.files.length || !supportsPhotos(selected))return;
    if(!isTree()){
        const files=Array.from(picker.files),limit=selected.features.background?1:selected.features.maxPhotos,generation=loadNumber;
        picker.value='';
        const status=$('template-status');
        if((limit===1?0:treePhotos.length)+files.length>limit){status.textContent='这个模板最多添加 '+limit+' 张初始照片。';return;}
        busy(true);addPhotos.disabled=clearPhotos.disabled=true;
        const added=[];
        try{
            for(const file of files){
                status.textContent='正在处理照片 '+(added.length+1)+' / '+files.length;
                added.push(await initialPhoto(file));
                if(generation!==loadNumber)return;
            }
            setPhotos(limit===1?added:[...treePhotos,...added]);
            personal=true;
            updatePreview();
            status.textContent='已添加 '+added.length+' 张初始照片，下载时将一起保存。';
        }catch(error){
            if(generation===loadNumber)status.textContent=error.message||'无法读取照片，请换一张试试。';
        }finally{
            if(generation===loadNumber){busy(false);addPhotos.disabled=false;clearPhotos.disabled=!treePhotos.length;}
        }
        return;
    }
    pendingFiles=picker.files;
    if(!personal){
        personal=true;
        updatePreview();
    }else deliverFiles();
    picker.value='';
};
function setPhotos(photos){
    treePhotos=photos;
    const max=christmas && selected?.editor && selected.features?.maxPhotos;
    count.textContent='已添加 '+photos.length+(typeof max==='number'?' / '+max:'')+' 张照片';
    clearPhotos.disabled=!photos.length;
}
clearPhotos.onclick=()=>{setPhotos([]);personal=true;updatePreview();};
for(const frame of [preview,largeFrame])frame.addEventListener('tree-photos',e=>{
    if(isTree() && previewConfigs.get(frame)?.template==='tree'){
        setPhotos(e.detail);
        if(frame===preview)deliverFiles();
    }
});
for(const frame of [preview,largeFrame])frame.addEventListener('letter-change',e=>{
    if(hasLetter(selected) && previewConfigs.get(frame)?.letterMode==='mine')fillLetter(e.detail);
});
function frameHTML(config){
    const base=new URL(isTree()?'../christmas/':`./templates/${selected.id}/`,location.href).href;
    let html=sourceHTML;
    if(isTree() && config.template==='tree'){
        html=withPhotos(html.replace(/data-demo-photos="[^"]*"/,'data-tree-editor'),treePhotos);
    }
    return customizeHTML(html,config,base);
}
function resizePreviews(){
    if(!sharedPreview)fitFrame(preview,$('preview-stage'));
    if(dialog.open)fitFrame(sharedPreview?preview:largeFrame,$('large-preview-stage'));
}
window.addEventListener('resize',resizePreviews);
const resize=new ResizeObserver(resizePreviews);resize.observe($('preview-stage'));resize.observe($('large-preview-stage'));
function updatePreview() {
    if(!selected||!sourceHTML)return;
    const config=previewConfiguration();

    const frame=suspendedPreview?largeFrame:preview;
    previewConfigs.set(frame,config);
    frame.srcdoc=frameHTML(config);
    resizePreviews();
    $('preview-personal').setAttribute('aria-pressed',String(personal));$('preview-original').setAttribute('aria-pressed',String(!personal));
}
function previewConfiguration(){
    return personal?configuration(false):hasLetter(selected)?{template:'007',letterMode:'original'}:{};
}
function resetForm() {
    $('tree-frame').value='gold';
    $('tree-layout').value='random';
    $('template-title').value=selected.title||selected.name;
    $('replacement-list').replaceChildren();
    readOptions=mountOptions(options,christmas && selected.editor);
    replacementsPanel.hidden=!!readOptions;
    if(readOptions){
        setPhotos([]);
        personal=true;
        updatePreview();
        $('template-status').textContent='修改完成后点击“更新预览”。';
        return;
    }
    for(const text of selected.defaultTexts||[])addReplacement(text);
    const doc=new DOMParser().parseFromString(sourceHTML,'text/html'),walker=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT),texts=new Set();let node;
    if(hasLetter(selected))fillLetter(readLetter(doc));
    while((node=walker.nextNode())){
        const text=node.data.trim();
        if(hasLetter(selected)&&node.parentElement.closest('#lTo,#lGreet,#lBody,#lSign'))continue;
        if(node.parentElement.closest('script,style,noscript')||text.length<2||text.length>500||!/[\p{L}]/u.test(text))continue;
        texts.add(text);if(texts.size>=100)break;
    }
    $('original-text-list').replaceChildren();
    for(const text of texts){const button=make('button','',text);button.type='button';button.onclick=()=>addReplacement(text)?.focus();$('original-text-list').append(button);}
    if(!texts.size)$('original-text-list').append(make('p','field-hint','这套模板主要由动画绘制，可修改网页标题，或手动添加动画里出现的文案。'));
    personal=true;updatePreview();$('template-status').textContent='已载入原版；修改完成后点击“更新预览”。';
}
// Christmas cards open an interactive presentation, not the editor.
function present(item) {
    $('finished-preview')?.remove();
    document.body.classList.toggle('showing-finished',Boolean(item));
    if(!item)return;
    const panel=make('section','finished-preview');
    panel.id='finished-preview';
    const bar=make('nav','finished-toolbar');
    const back=make('a','','← 圣诞祝福');
    back.href='#';
    const use=make('a','btn primary','试用此模板');
    use.id='use-template';
    use.href='#template='+(item.href?'tree':item.id);
    bar.append(back,make('strong','',item.name),use);
    const frame=make('iframe');
    frame.title=item.name+' · 成品预览';
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-modals allow-popups allow-downloads');
    frame.allow='fullscreen; camera; autoplay';
    phoneViewport.watch(frame);
    frame.src=item.href ? nativePreview : templatePage(item.id);
    panel.append(bar,frame);
    document.body.append(panel);
    back.focus({preventScroll:true});
}
async function route() {
    if(christmas && /^#(preview|template)=006$/.test(location.hash)){
        history.replaceState(null,'',location.hash.replace('006','tree'));
    }
    const id=new URLSearchParams(location.hash.slice(1)).get('template'),entry=christmas && id==='tree'?nativeTree:manifest.find(t=>t.id===id);
    phoneViewport.reset();
    const number=++loadNumber;
    // A history change can occur while the fullscreen dialog owns the live frame.
    if(dialog.open){
        suspendedPreview=false;
        dialog.close();
        releasePreview();
    }
    previewConfigs.delete(preview);
    preview.removeAttribute('srcdoc');
    pendingFiles=null;
    readOptions=null;
    setPhotos([]);
    addPhotos.disabled=true;
    for(const frame of [preview,largeFrame]){
        if(christmas && entry?.features?.camera)frame.allow='camera; autoplay; fullscreen';
        else frame.removeAttribute('allow');
    }
    treeStyles.hidden=entry!==nativeTree;
    titleHint.hidden=entry!==nativeTree;
    letterGroup.hidden=!hasLetter(entry);
    letterGroup.disabled=true;
    fillLetter({});
    const background=christmas && !!entry?.features?.background;
    picker.multiple=!background;
    addPhotos.textContent=background?'＋ 更换背景图':'＋ 添加初始照片';
    clearPhotos.textContent=background?'恢复背景':'清空照片';
    photoTools.hidden=!supportsPhotos(entry);
    photoTools.style.display=supportsPhotos(entry)?'block':'none';
    downloadButton.textContent=christmas?'下载我的作品 HTML':standardDownload;
    note.textContent=entry?.h5?'此 H5 模板的部分动画资源需要联网加载，下载后请联网打开。':supportsPhotos(entry)?'初始照片会随 HTML 保存，打开即显示。'+(entry===nativeTree?'':'请从左侧添加，预览内临时选择的文件不会保存。'):standardNote;
    if(entry?.h5 && supportsPhotos(entry)){
        note.textContent=(background?'选择一张图片替换原背景。':('最多添加 '+entry.features.maxPhotos+' 张照片，替换示例照片。'))+'图片随 HTML 保存，部分动画资源需联网加载。';
    }
    if(christmas && entry?.editor==='shiguang')note.textContent='最多 21 张照片，只在本机处理。下载的 HTML 支持触摸和鼠标操作。摄像头手势仅在网站版提供。';
    if(hasLetter(entry))note.textContent='信件和从左侧添加的照片都会随 HTML 保存。';
    if(christmas){
        const key=new URLSearchParams(location.hash.slice(1)).get('preview');
        const item=templates.find(t=>(t.href?'tree':t.id)===key);
        if(item){
            selected=null;sourceHTML='';
            previewConfigs.delete(preview);
            preview.removeAttribute('srcdoc');
            $('gallery').hidden=true;$('workspace').hidden=true;
        }
        present(item);
        if(item)return;
    }
    if(!entry){selected=null;sourceHTML='';previewConfigs.delete(preview);preview.removeAttribute('srcdoc');$('gallery').hidden=false;$('workspace').hidden=true;return;}
    if(christmas){
        $('back-to-gallery').href='#preview='+entry.id;
        $('back-to-gallery').textContent='← 返回成品';
    }
    selected=entry;sourceHTML='';$('gallery').hidden=true;$('workspace').hidden=false;busy(true);
    const credit=$('upstream-template');
    const repo=christmas ? (entry.repo ? 'https://github.com/'+entry.repo : '') : upstreamURL;
    const source=isTree() ? '' : repo || entry.source;
    credit.style.display=source?'':'none';
    if(source){
        credit.href=source;
        credit.title=repo ? '前往 GitHub · '+repo.slice('https://github.com/'.length) : '查看原版网页';
        // Public source does not always come with an open-source license.
        $('credit-label').textContent=!repo ? '此模板借鉴他人网页作品' :
            entry.editor==='shiguang' ? '此模板经原作者授权改编' :
            entry.repo==='kunkun-778/digital-christmas-tree' ? '此模板借鉴他人公开项目' : '此模板借鉴他人开源项目';
    }else{
        credit.removeAttribute('href');
        credit.removeAttribute('title');
        $('credit-label').textContent='';
    }
    $('workspace-title').textContent=entry.name;
    $('template-number').textContent=isTree()?'原创 / 照片相册':[entry.id,entry.category,'原版模板'].join(' / ');
    $('template-status').textContent='正在载入原版模板…';
    try{
        const response=await fetch(isTree()?nativePreview:templatePage(id));if(!response.ok)throw new Error(`模板加载失败（${response.status}），请重试。`);
        const html=await response.text();if(number!==loadNumber)return;
        sourceHTML=html;
        try{resetForm();}catch(error){sourceHTML='';throw error;}
        letterGroup.disabled=!hasLetter(entry);
        addPhotos.disabled=false;$('workspace-title').focus({preventScroll:true});window.scrollTo(0,0);
    }catch(error){if(number===loadNumber)$('template-status').textContent=error.message;}finally{if(number===loadNumber)busy(!sourceHTML);}
}
$('template-form').onsubmit=event=>{event.preventDefault();try{configuration();personal=true;updatePreview();$('template-status').textContent='预览已更新，下载会保存当前设置。';}catch(error){$('template-status').textContent=error.message;}};
$('reset-template').onclick=resetForm;
for(const [id,value] of [['preview-personal',true],['preview-original',false]])$(id).onclick=()=>{try{personal=value;updatePreview();}catch(error){$('template-status').textContent=error.message;}};
let sharedPreview=false, suspendedPreview=false;
$('open-template-preview').onclick=()=>{
    if(!sourceHTML)return;
    try{
        const config=previewConfiguration();
        const stage=$('large-preview-stage');
        const single=christmas;
        sharedPreview=single && typeof stage.moveBefore==='function';
        suspendedPreview=single && !sharedPreview;
        if(sharedPreview){
            // Preserve the live audio, camera and user-selected photos.
            largeFrame.hidden=true;
            stage.moveBefore(preview,null);
        }else{
            if(suspendedPreview)preview.removeAttribute('srcdoc');
            previewConfigs.set(largeFrame,config);
            largeFrame.srcdoc=frameHTML(config);
        }
        $('large-preview-title').textContent=`${selected.name} · ${personal?'我的版本':'原版'}`;
        dialog.classList.toggle('tree-full-preview',christmas);
        dialog.dataset.template=selected.id;
        dialog.showModal();
        phoneViewport.reset();
        fitFrame(sharedPreview?preview:largeFrame,stage);
    }catch(error){$('template-status').textContent=error.message;}
};
$('close-template-preview').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{if(!dialog.open)releasePreview();});
function releasePreview(){
    phoneViewport.reset();
    if(sharedPreview){
        $('preview-stage').moveBefore(preview,null);
        largeFrame.hidden=false;
        sharedPreview=false;
        fitFrame(preview,$('preview-stage'));
    }else{
        previewConfigs.delete(largeFrame);
        largeFrame.removeAttribute('srcdoc');
        if(suspendedPreview)updatePreview();
        suspendedPreview=false;
    }
}
$('download-template').onclick=async()=>{
    if(!selected || !sourceHTML)return;
    const generation=loadNumber;
    let url;
    try{
        const config=configuration(),entry=selected;busy(true);$('template-status').textContent='正在打包作品，首次下载需要读取原版素材…';
        const tree=entry===nativeTree,photos=treePhotos;
        const resource=christmas?'standalone.html':'template.zip';
        const response=await fetch(tree?'../christmas/standalone.html':`./templates/${entry.id}/${resource}`+(christmas?xmasRevision(entry.id):''));if(!response.ok)throw new Error(`素材下载失败（${response.status}），请稍后重试。`);
        if(christmas){
            const source=await response.text();
            if(generation!==loadNumber)return;
            if(!tree){
                if(!source.includes(entry.h5?'data-xmas-h5':'data-xmas-offline'))throw new Error('离线模板不完整，请刷新后重试。');
                saveHTML(customizeHTML(source,config),'圣诞树-'+entry.id+'-'+config.title.slice(0,80)+'.html');
                $('template-status').textContent='已导出单个 HTML 文件。'+(config.initialPhotos?'包含 '+photos.length+' 张初始照片。':'');
                return;
            }
            if(!source.includes('data-offline-app') || !source.includes('id="blessing-data"'))throw new Error('离线模板不完整，请刷新后重试。');
            const html=customizeHTML(withPhotos(source,photos),config);
            saveHTML(html,'圣诞树-'+config.title.slice(0,80)+'.html');
            $('template-status').textContent='已导出 HTML，包含 '+photos.length+' 张照片。';
            return;
        }
        const zip=await response.arrayBuffer();
        if(generation!==loadNumber)return;
        const files=unzipSync(new Uint8Array(zip));
        for(const [name,data] of Object.entries(files))if(/\.html?$/i.test(name))files[name]=strToU8(customizeHTML(strFromU8(data),config));
        files['MY-GREETING.json']=strToU8(JSON.stringify(config,null,2));
        const archive=zipSync(files,{level:6});url=URL.createObjectURL(new Blob([archive],{type:'application/zip'}));
        const a=make('a');a.href=url;a.download=`表白-${entry.id}-${config.title}`.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,100)+'.zip';document.body.append(a);a.click();a.remove();
        $('template-status').textContent='作品已交给浏览器下载。解压后打开 index.html，修改的文案已保存。';
    }catch(error){if(generation===loadNumber)$('template-status').textContent=error.message;}finally{if(generation===loadNumber)busy(false);if(url)setTimeout(()=>URL.revokeObjectURL(url),60000);}
};
window.addEventListener('hashchange',route);
async function initialize() {
    try{const response=await fetch('./templates.json',{cache:'no-cache'});if(!response.ok)throw new Error('模板目录加载失败，请刷新页面。');manifest=await response.json();await route();}catch(error){$('template-count').textContent=error.message;}
}
initialize();

