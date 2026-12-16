// Build-time adaptation of template 007. Never modify/evaluate the vendor file.
export function adaptLetterEditor(html) {
    html=html.replaceAll('\r\n','\n');
    const config=/\bvar CONFIG = \{([\s\S]*?)\n\s*\};/.exec(html)?.[1];
    if(!config)throw Error('007 letter defaults not found');
    const fields=['to','greet','body','from'],defaults={};
    const unescape={n:'\n',r:'\r',t:'\t',"'":"'",'"':'"','\\':'\\'};
    for(const key of fields){
        const value=new RegExp(String.raw`\b${key}:\s*'((?:\\.|[^'\\])*)'`).exec(config)?.[1];
        if(value===undefined)throw Error('007 letter default missing: '+key);
        defaults[key]=value.replace(/\\(.)/g,(_,c)=>{
            if(!Object.hasOwn(unescape,c))throw Error('007 letter default has unsupported escape: '+c);
            return unescape[c];
        });
    }
    const edit=(from,to)=>{
        if(html.split(from).length!==2)throw Error('007 letter integration changed: '+from);
        html=html.replace(from,()=>to);
    };
    const json=JSON.stringify(defaults).replaceAll('<','\\u003c');
    edit('</head>','<script type="application/json" id="site-letter-defaults">'+json+'</script></head>');
    edit('    loadLocalConfig();',`    var snapshot = window.__loveTemplateConfig;
    if (snapshot?.template === '007' && snapshot.letterMode) {
      if (snapshot.letterMode === 'original') {
        $('btnEdit').hidden = true;
        $('btnEdit').style.display = 'none';
      } else if (snapshot.letter) {
        for (var field of ['to','greet','body','from']) {
          if (typeof snapshot.letter[field] === 'string') CONFIG[field] = snapshot.letter[field];
        }
      }
    } else loadLocalConfig();`);
    edit("    $('lTo').textContent = '致 ' + CONFIG.to;", "    $('lTo').textContent = CONFIG.to ? '致 ' + CONFIG.to : '';" );
    edit("    $('lSign').textContent = '—— ' + CONFIG.from;", "    $('lSign').textContent = CONFIG.from ? '—— ' + CONFIG.from : '';" );
    edit("    saveLocalConfig();\n    exitEdit();\n    toast('信已保存到本机', 1800);",`    var snapshot = window.__loveTemplateConfig;
    if (snapshot?.template === '007' && snapshot.letterMode === 'mine') {
      if (window.frameElement) {
        window.frameElement.dispatchEvent(new CustomEvent('letter-change', {detail:{...CONFIG}}));
        toast('已同步左侧编辑信件', 1800);
      } else toast('本次修改已显示，不会改写已下载的文件', 1800);
    } else {
      saveLocalConfig();
      toast('信已保存到本机', 1800);
    }
    exitEdit();`);
    return html;
}
