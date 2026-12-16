// Keep 019's native R3F ray hit, chosen photo ID, and focus animation.
export function applyPhotoClick019(js) {
    const anchor='onClick:y=>{y.stopPropagation(),e===$n.SPLASH&&p(u===b.id?null:b.id)}';
    const transition='const M=s.current;s.current=i,i==="FIST"';
    if (js.split(transition).length!==2 || js.split(anchor).length!==2 || !js.includes('setActivePolaroid:') || !js.includes('vt=Fz()'))
        throw Error('019 native photo click integration changed');
    js=js.replace(anchor,()=>`onClick:y=>{
        if((e===$n.FORMED||e===$n.SPLASH)&&sitePhotoPicker.accept(y.nativeEvent||y,y.delta)){
            y.stopPropagation();
            const id=u===b.id?null:b.id;
            sitePhotoPicker.lock(e===$n.FORMED&&id!==null);
            p(id);
        }
    }`);
    // Keep gesture pose accounting, but do not let a stray opening palm
    // change the tree underneath a photo that the visitor clicked in Formed.
    js=js.replace(transition,()=>`const M=s.current;s.current=i;if(sitePhotoPicker.holdFormed())return;i==="FIST"`);
    return js+`\n;const sitePhotoPicker=(${guard.toString()})(vt);\n`;
}

function guard(store){
    let pending=null, released=null, heldFormed=false;
    const validCanvas=t=>t instanceof HTMLCanvasElement;
    const moveAway=(e,p)=>Math.hypot(e.clientX-p.x,e.clientY-p.y)>p.limit;
    window.addEventListener('pointerdown',e=>{
        released=null;
        pending=e.isPrimary&&e.button===0&&validCanvas(e.target)?
            {id:e.pointerId,x:e.clientX,y:e.clientY,limit:e.pointerType==='touch'?9:5,mode:store.getState().appState}:null;
    },true);
    window.addEventListener('pointermove',e=>{
        if(pending?.id===e.pointerId&&moveAway(e,pending))pending=null;
    },true);
    window.addEventListener('pointercancel',()=>{pending=released=null},true);
    window.addEventListener('pointerup',e=>{
        const candidate=pending;pending=null;
        if(candidate?.id===e.pointerId&&validCanvas(e.target)&&!moveAway(e,candidate))
            released={...candidate,until:performance.now()+700};
    },true);
    const close=document.createElement('button');
    close.id='album019-photo-close';close.type='button';close.hidden=true;close.textContent='关闭照片';
    close.style.cssText='position:fixed;z-index:95;top:max(56px,calc(env(safe-area-inset-top) + 50px));right:max(12px,env(safe-area-inset-right));min-height:44px;padding:0 13px;border:1px solid #c9d7f2;border-radius:24px;color:#fff;background:#15223bea;cursor:pointer';
    document.body.append(close);
    const clear=()=>store.getState().setActivePolaroid(null);
    close.addEventListener('click',clear);
    window.addEventListener('keydown',e=>{
        if(e.key==='Escape'&&store.getState().activePolaroidId!=null){e.preventDefault();clear();}
    });
    const sync=state=>{
        close.hidden=state.activePolaroidId==null;
        if (close.hidden)heldFormed=false;
    };
    sync(store.getState());
    store.subscribe(sync);
    return {
        lock(value){ heldFormed=value; },
        holdFormed(){ return heldFormed&&store.getState().activePolaroidId!=null; },
        accept(e,delta){
            const candidate=released;released=null;
            return Boolean(candidate&&performance.now()<=candidate.until&&candidate.mode===store.getState().appState&&
                validCanvas(e.target) && (!Number.isFinite(delta)||delta<=candidate.limit));
        }
    };
}

