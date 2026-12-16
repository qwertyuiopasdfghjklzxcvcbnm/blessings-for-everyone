// Serialized into 002 after the native controls and adaptive camera are installed.
export function bindPolarPhotoPick(app,state,Three){
    const canvas=app.renderer.domElement, ray=new Three.Raycaster(), point=new Three.Vector2();
    const close=document.createElement('button');
    close.type='button'; close.id='polar-photo-close'; close.textContent='关闭照片 ×'; close.hidden=true;
    close.style.cssText='position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(95px,calc(env(safe-area-inset-bottom) + 86px));z-index:98;padding:10px 15px;min-height:44px;border:1px solid #f6cb80;border-radius:24px;background:#130913;color:white;cursor:pointer';
    document.body.append(close);
    let start=null, back=null, lastPicked=-Infinity;
    const originalSwitch=app.switchMode.bind(app);
    function unlock(){
        back=null; state.pointerPhotoFocus=false; close.hidden=true;
    }
    app.switchMode=(mode)=>{
        const result=originalSwitch(mode);
        if(state.mode!=='FOCUS')unlock();
        return result;
    };
    const leave=()=>{
        if(!back)return;
        const mode=back;
        state.targetPhoto=null;
        state.lastModeChangeTime=-1000;
        app.switchMode(mode);
        state.lastModeChangeTime=performance.now();
        state.justExitedFocus=true;
    };
    close.addEventListener('click',leave);
    document.addEventListener('keydown',e=>{
        if(e.key==='Escape' && back){e.preventDefault();leave();}
    });
    function hit(x,y){
        const r=canvas.getBoundingClientRect();
        if(!r.width||!r.height||x<r.left||x>r.right||y<r.top||y>r.bottom)return null;
        point.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
        app.camera.updateMatrixWorld();
        app.particles.mainGroup.updateWorldMatrix(true,true);
        ray.setFromCamera(point,app.camera);
        for(const entry of ray.intersectObjects(app.particles.photos,true)){
            let obj=entry.object;
            if(!obj.visible)continue;
            while(obj && obj.userData?.type!=='PHOTO')obj=obj.parent;
            if(obj?.visible && app.particles.photos.includes(obj))return obj;
        }
        return null;
    }
    document.addEventListener('pointerdown',e=>{
        if(!e.isPrimary){start=null;return;}
        start=e.target===canvas && e.button===0 && ['TREE','SCATTER'].includes(state.mode) ?
            {id:e.pointerId,x:e.clientX,y:e.clientY,limit:e.pointerType==='touch'?10:6,mode:state.mode}:null;
    },true);
    document.addEventListener('pointermove',e=>{
        if(start?.id===e.pointerId && Math.hypot(e.clientX-start.x,e.clientY-start.y)>start.limit)start=null;
    },true);
    document.addEventListener('pointercancel',()=>{start=null;},true);
    document.addEventListener('wheel',()=>{
        start=null;
        if(back)queueMicrotask(()=>{if(state.mode!=='FOCUS')unlock();});
    },true);
    document.addEventListener('pointerup',e=>{
        const down=start; start=null;
        if(!down||down.id!==e.pointerId||down.mode!==state.mode||e.target!==canvas||
            Math.hypot(e.clientX-down.x,e.clientY-down.y)>down.limit)return;
        const photo=hit(e.clientX,e.clientY);
        if(!photo)return;
        state.lastModeChangeTime=-1000;
        originalSwitch('FOCUS');
        state.targetPhoto=photo;
        state.pointerPhotoFocus=true;
        back=down.mode;
        lastPicked=performance.now();
        close.hidden=false;
    },true);
    document.addEventListener('dblclick',e=>{
        if(e.target===canvas && performance.now()-lastPicked<750){
            e.stopImmediatePropagation();e.preventDefault();
        }else if(back)queueMicrotask(()=>{if(state.mode!=='FOCUS')unlock();});
    },true);
}
