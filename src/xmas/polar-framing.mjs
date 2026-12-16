// 002's original cones, camera controls and gesture logic are left intact.
export function fitPolarTree(app,config,state) {
    const title=document.querySelector('#ui-container h1');
    const tools=document.getElementById('tree-pad');
    const camera=app.camera;
    let baseZ=0;
    let signature='';
    const nativeResize=app._boundResize;
    const rangeControl=document.createElement('input');
    rangeControl.type='range';rangeControl.id='polar-tree-size';
    const minSize=75,maxSize=150;
    rangeControl.min=String(minSize);rangeControl.max=String(maxSize);rangeControl.value='100';
    const label=document.createElement('label');
    label.htmlFor=rangeControl.id;label.className='polar-size';
    const titleText=document.createElement('span');titleText.textContent='树大小';
    const percent=document.createElement('span');percent.setAttribute('aria-hidden','true');
    label.append(titleText,rangeControl,percent);
    const style=document.createElement('style');
    style.textContent=`
        #tree-pad[data-tree="002"]{display:grid;grid-template-columns:repeat(4,max-content)}
        #tree-pad .polar-size{grid-column:1/-1;display:grid;grid-template-columns:max-content minmax(0,1fr) 4ch;
            align-items:center;gap:8px;width:100%;padding:0 9px;box-sizing:border-box;min-height:38px}
        #tree-pad .polar-size input{margin:0;min-width:0;width:100%;height:36px;
            accent-color:#e6bf75;cursor:pointer;touch-action:none}
        #tree-pad .polar-size input:focus-visible{outline:2px solid #ffdf94;outline-offset:2px;border-radius:5px}
        #tree-pad .polar-size input:disabled{cursor:default}
        #tree-pad .polar-size span:last-child{font-variant-numeric:tabular-nums;text-align:right}
    `;
    document.head.append(style);
    tools.prepend(label);
    rangeControl.addEventListener('input',()=>{
        if(!baseZ||state.mode==='FOCUS')return;
        camera.position.z=baseZ*100/Number(rangeControl.value);
        camera.updateMatrixWorld();
        updateControl();
    });
    // Read the effective size, including the original zoom buttons and pinch.
    // There is no extra render loop and the update does not touch the camera.
    function updateControl(){
        const actual=Math.round(baseZ?baseZ/camera.position.z*100:100);
        const size=String(actual);
        if(document.activeElement!==rangeControl||rangeControl.value!==size)rangeControl.value=size;
        if(percent.textContent!==size+'%'){
            percent.textContent=size+'%';
            rangeControl.setAttribute('aria-valuetext',size+'%');
        }
        rangeControl.disabled=state.mode==='FOCUS';
        const close=document.querySelector('#polar-photo-close');
        if(close && !close.hidden)close.style.bottom=(innerHeight-tools.getBoundingClientRect().top+7)+'px';
    }
    setInterval(updateControl,125);

    function measure(zoom=1) {
        const w=innerWidth,h=innerHeight;
        if(w<=0||h<=0)return;
        const titleEnd=title?.getBoundingClientRect().bottom||0;
        const toolbarTop=tools?.getBoundingClientRect().top||h;
        const key=[w,h,titleEnd.toFixed(2),toolbarTop.toFixed(2)].join(':');
        if(key===signature)return;
        signature=key;

        // Reserve UI and a little breathing room for the halo.
        const safeTop=Math.min(h*.31,titleEnd+Math.max(12,h*.018));
        const safeBottom=Math.max(safeTop+h*.20,Math.min(h,toolbarTop)-Math.max(10,h*.016));
        const usable=safeBottom-safeTop;
        const center=(safeTop+safeBottom)*.5;
        const fraction=w/h<.68?.84:.80;
        const top=1-2*(center-usable*fraction/2)/h;
        const bottom=1-2*(center+usable*fraction/2)/h;
        const tan=Math.tan(camera.fov*Math.PI/360);

        // The particle cone is wider at its base. Including depth prevents the
        // near edge and the photo frames from clipping under perspective.
        const bands=[
            [-config.treeHeight*.5-2,config.maxRadius+2],
            [0,config.maxRadius*.5+2],
            [config.treeHeight*.5+5,3.25],
        ];
        const points=[];
        for(const [y,r] of bands){
            for(let i=0;i<16;i++){
                const a=i*Math.PI/8;
                points.push([Math.cos(a)*r,y,Math.sin(a)*r]);
            }
        }
        const horizontal=.92*(w/h)*tan;
        function range(z){
            let low=-Infinity,high=Infinity;
            for(const [x,y,depth] of points){
                const d=(z-depth)*tan;
                if(d<=0 || Math.abs(x)>(z-depth)*horizontal)return null;
                low=Math.max(low,y-top*d);
                high=Math.min(high,y-bottom*d);
            }
            return low<=high?[low,high]:null;
        }
        let lower=config.maxRadius+3,upper=128;
        while(!range(upper)&&upper<360)upper*=1.4;
        if(!range(upper))return;
        for(let step=0;step<20;step++){
            const mid=(lower+upper)*.5;
            if(range(mid))upper=mid;
            else lower=mid;
        }
        const limits=range(upper);
        baseZ=upper;
        camera.userData.polarFitZ=baseZ;
        camera.position.y=(limits[0]+limits[1])*.5;
        app._zoom.minZ=baseZ*100/maxSize;
        app._zoom.maxZ=Math.min(baseZ*100/minSize,camera.far*.94);
        camera.position.z=Math.max(app._zoom.minZ,Math.min(app._zoom.maxZ,baseZ*zoom));
        camera.updateMatrixWorld();
    }
    // The upstream resize routine resets the distance. Preserve the user's
    // selected zoom relative to the newly fitted default.
    function resize() {
        const zoom=baseZ?camera.position.z/baseZ:1;
        nativeResize();
        signature='';
        measure(zoom);
    }
    window.removeEventListener('resize',nativeResize);
    window.addEventListener('resize',resize);
    const observer=new ResizeObserver(()=>measure(baseZ?camera.position.z/baseZ:1));
    if(title)observer.observe(title);
    if(tools)observer.observe(tools);
    measure();
    updateControl();
}
