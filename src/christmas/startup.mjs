// Runs before the external bundle, even on a slow or interrupted connection.
export function showStartup(){
    const loader=document.getElementById('loader');
    const status=document.getElementById('loading-message');
    const retry=document.createElement('button');
    retry.type='button';
    retry.className='upload-btn';
    retry.style.marginTop='16px';
    retry.textContent='重新加载';
    retry.onclick=()=>{
        // The editor uses srcdoc. Reload that frame, not the surrounding editor.
        location.reload();
    };
    let failed=false;
    function report(message,terminal=false){
        if(failed||!loader||loader.style.opacity==='0'||loader.style.display==='none')return;
        failed=terminal;
        status.textContent=message;
        if(terminal)loader.querySelector('.spinner').style.display='none';
        loader.append(retry);
    }
    window.addEventListener('error',event=>{
        const script=event.target;
        if(!script?.hasAttribute?.('data-tree-runtime'))return;
        if(!script.dataset.retried){
            status.textContent='连接中断，正在重新加载圣诞树…';
            const next=document.createElement('script');
            next.dataset.treeRuntime='';
            next.dataset.retried='1';
            next.src=script.src;
            document.body.append(next);
        }else report('圣诞树程序下载失败，请检查网络后重试。',true);
    },true);
    setTimeout(()=>report(window.christmasDiagnostics?'正在初始化 3D 场景…':'正在加载圣诞树，网络较慢时请稍候…'),12000);
}
