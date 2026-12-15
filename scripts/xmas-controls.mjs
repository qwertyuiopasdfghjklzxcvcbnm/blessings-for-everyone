/** Serialized into each template's own scope. No network or camera dependency. */
export function mount(id, actions, mode, extra = {}) {
    const bar = document.createElement('div');
    bar.id = 'tree-pad';
    bar.dataset.tree = id;
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','圣诞树操作');
    const style = document.createElement('style');
    style.textContent = `
    #tree-pad,#tree-pad .choices,#tree-pad output{
      box-sizing:border-box;position:fixed;left:50%;transform:translateX(-50%);
      display:flex;gap:3px;padding:5px;border:1px solid #d5b66d99;border-radius:32px;
      background:#191811ed;color:#ffeab9;pointer-events:auto;font:14px/1.35 system-ui;
      white-space:nowrap;z-index:65;bottom:calc(22px + env(safe-area-inset-bottom))}
    #tree-pad button{all:unset;box-sizing:border-box;text-align:center;min-height:40px;
      min-width:44px;padding:0 12px;border-radius:28px;cursor:pointer;touch-action:manipulation}
    #tree-pad button:is(:hover,:focus-visible,[aria-pressed=true],[aria-expanded=true]){
      background:#765c26;box-shadow:inset 0 0 0 1px #e6c46f}
    #tree-pad .choices,#tree-pad output{position:absolute;bottom:calc(100% + 8px);border-radius:18px}
    #tree-pad output{padding:10px 16px}
    #tree-pad .choices{display:grid;grid-template-columns:repeat(3,1fr);max-height:45vh;overflow:auto}
    #tree-pad [hidden],body:is(.reading,.immersive) #tree-pad[data-tree="007"]{display:none}
    #tree-pad[data-tree="007"]{bottom:calc(84px + env(safe-area-inset-bottom))}
    #tree-pad[data-tree="005"]{z-index:40}
    @media(max-width:1300px){#tree-pad[data-tree="005"]{bottom:calc(185px + env(safe-area-inset-bottom))}}
    @media(max-width:870px){
      #tree-pad button{padding:0 8px;font-size:13px}
      #tree-pad:is([data-tree="002"],[data-tree="006"]){bottom:calc(96px + env(safe-area-inset-bottom))}
      #tree-pad[data-tree="008"]{bottom:calc(176px + env(safe-area-inset-bottom))}
    }`;
    document.head.append(style);
    const menu = document.createElement('div'), note = document.createElement('output');
    menu.className = 'choices';
    menu.hidden = note.hidden = true;
    const keys = new Map();
    let timeout;
    function sync(){
        const current = mode();
        for(const [key,btn] of keys) btn.setAttribute('aria-pressed',String(key===current));
    }
    function add(parent,label,run){
        const btn = document.createElement('button');
        btn.type='button';
        btn.textContent=label;
        btn.onclick=()=>{
            note.hidden=true;
            const result=run();
            if(typeof result==='string'){
                note.textContent=result;
                note.hidden=false;
                clearTimeout(timeout);
                timeout=setTimeout(()=>note.hidden=true,1800);
            }
            sync();
        };
        parent.append(btn);
        return btn;
    }
    for(const [key,[label,run]] of Object.entries(actions)){
        keys.set(key,add(bar,label,()=>{toggle(false);return run()}));
    }
    let more;
    function toggle(open){
        menu.hidden=!open;
        more?.setAttribute('aria-expanded',String(open));
    }
    if(Object.keys(extra).length){
        more=add(bar,'更多',()=>toggle(menu.hidden));
        toggle(false);
        for(const [label,run] of Object.entries(extra)) add(menu,label,run);
    }
    bar.append(menu,note);
    for(const event of 'click dblclick pointerdown pointermove pointerup mousedown mousemove mouseup touchstart touchmove touchend wheel keydown keyup'.split(' '))
        bar.addEventListener(event,e=>{e.stopPropagation();if(e.key==='Escape')toggle(false)});
    document.addEventListener('pointerdown',()=>toggle(false));
    document.body.append(bar);
    sync();
    setInterval(sync,350);
}

export function polar(mount){
    function change(next){
        STATE.lastModeChangeTime=-1000;
        app.switchMode(next);
    }
    function zoom(factor){
        app.camera.position.z=Math.max(app._zoom.minZ,Math.min(app._zoom.maxZ,app.camera.position.z*factor));
    }
    mount('002',{
        TREE:['🎄 聚合',()=>change('TREE')],
        SCATTER:['✨ 散开',()=>change('SCATTER')],
        FOCUS:['🔎 照片',()=>{
            const list=app.particles.photos;
            if(!list.length)return '请先添加照片';
            const next=(list.indexOf(STATE.targetPhoto)+1)%list.length;
            change('FOCUS');
            STATE.targetPhoto=list[next];
        }]
    },()=>STATE.mode,{
        左转:()=>app.particles.mainGroup.rotation.y-=0.45,右转:()=>app.particles.mainGroup.rotation.y+=0.45,
        放大:()=>zoom(.85),缩小:()=>zoom(1.18),
        爱心:()=>app.gestureEffects.triggerILoveYou(STATE.mode),
        彩虹:()=>app.gestureEffects.triggerThumbUp(STATE.mode),
        光束:()=>app.gestureEffects.triggerVictory(STATE.mode),
        飘雪:()=>app.gestureEffects.triggerThumbDown(STATE.mode),
        圣诞老人:()=>app.gestureEffects.triggerSantaFlyby(),
        礼物雨:()=>app.gestureEffects.triggerGiftRain()
    });
}

export function gifts(mount){
    const get=useTreeStore.getState;
    function change(value){
        get().setFocusedPhotoIndex(null);
        get().setIsGestureActive(false);
        window.padView=true;
        get().setTargetStrength(value);
    }
    function move(x,y){
        window.padView=true;
        get().setTargetStrength(0);
        get().setIsGestureActive(true);
        get().setCameraParallax(x,y);
    }
    mount('006',{
        TREE:['🎄 聚合',()=>change(1)],
        SCATTER:['✨ 散开',()=>change(0)],
        FOCUS:['🔎 照片',()=>{
            if(!get().photos.length)return '请先添加照片';
            get().setFocusedPhotoIndex(0);
        }]
    },()=>get().focusedPhotoIndex!=null?'FOCUS':get().targetStrength?'TREE':'SCATTER',{
        左转:()=>move(-.5,0),回正:()=>move(0,0),右转:()=>move(.5,0),
        仰视:()=>move(0,.35),俯视:()=>move(0,-.35)
    });
}

export function letter(mount){
    mount('007',{
        TREE:['🎄 聚合',()=>setMode('TREE')],
        SCATTER:['✨ 散开',()=>setMode('SCATTER')],
        FOCUS:['🔎 照片',()=>{
            if(!photos.length)return '请先添加照片';
            if(mode==='FOCUS')focusStep(1);else openFocus(0);
        }]
    },()=>mode,{
        左转:()=>state.rot-=.45,右转:()=>state.rot+=.45,读情书:()=>openLetter(),
        放大:()=>G.zoomTarget=Math.min(4.2,G.zoomTarget*1.2),
        缩小:()=>G.zoomTarget=Math.max(.35,G.zoomTarget/1.2),
        复位:()=>{G.zoomTarget=1;state.pitch=state.rot=0},
        仰视:()=>state.pitch=Math.min(.55,state.pitch+.15),
        俯视:()=>state.pitch=Math.max(-.55,state.pitch-.15)
    });
    const row=document.querySelector('.ctl');
    const pad=document.getElementById('tree-pad');
    new ResizeObserver(()=>{pad.style.bottom=(row.offsetHeight+40)+'px'}).observe(row);
}

export function galaxy(mount){
    function change(mode,photo=null){
        STATE.focusTarget=photo;
        STATE.mode=mode;
    }
    mount('008',{
        TREE:['🎄 聚合',()=>change('TREE')],
        SCATTER:['✨ 散开',()=>change('SCATTER')],
        FOCUS:['🔎 照片',()=>{
            const list=particleSystem.filter(p=>p.type==='PHOTO');
            if(!list.length)return '请先添加照片';
            const index=list.findIndex(p=>p.mesh===STATE.focusTarget);
            change('FOCUS',list[(index+1)%list.length].mesh);
        }]
    },()=>STATE.mode,{
        左转:()=>STATE.rotation.y-=.45,右转:()=>STATE.rotation.y+=.45,
        复位:()=>{STATE.targetZoom=1;STATE.rotation.x=STATE.rotation.y=0},
        放大:()=>STATE.targetZoom=Math.min(2,STATE.targetZoom*1.2),
        缩小:()=>STATE.targetZoom=Math.max(.5,STATE.targetZoom/1.2)
    });
}
