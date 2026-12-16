// Only a one-time entrance. Navigation and content work without JavaScript.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('has-motion');
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('entered')));
}
const groupButton=document.querySelector('#copy-group');
let copyTimer;
groupButton?.addEventListener('click',async()=>{
    const group=groupButton.querySelector('strong');
    const result=document.querySelector('#copy-result');
    try{
        await navigator.clipboard.writeText(group.textContent);
        result.textContent='群号已复制';
    }catch{
        const range=document.createRange();
        range.selectNodeContents(group);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        result.textContent='请手动复制群号';
    }
    clearTimeout(copyTimer);
    copyTimer=setTimeout(()=>result.textContent='',2000);
});
