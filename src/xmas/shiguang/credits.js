(() => {
    const trigger=document.getElementById('shiguang-credit-button');
    const dialog=document.getElementById('shiguang-credit-dialog');
    const proofButton=document.getElementById('shiguang-proof-button');
    const figure=document.getElementById('shiguang-proof');
    if(!trigger||!dialog||!proofButton||!figure)return;
    const proof=figure.querySelector('img');
    const close=dialog.querySelector('.shiguang-credit-close');
    const showProof=show=>{
        if(show&&!proof.hasAttribute('src'))proof.src=proof.dataset.src;
        proofButton.setAttribute('aria-expanded',String(show));figure.hidden=!show;
    };
    const sync=()=>{
        const active=new URLSearchParams(location.hash.slice(1)).get('template')==='027';
        document.body.toggleAttribute('data-shiguang-credit-active',active);
        trigger.hidden=!active;
        if(!active&&dialog.open)dialog.close();
    };
    trigger.addEventListener('click',()=>{
        showProof(false);
        if(!dialog.open)dialog.showModal();
        close.focus();
    });
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{
        showProof(false);
        if(!trigger.hidden)trigger.focus({preventScroll:true});
    });
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
    proofButton.addEventListener('click',()=>showProof(figure.hidden));
    window.addEventListener('hashchange',sync);
    sync();
})();
