// Canvas clicks are meaningful only when the pointer stayed still.
let dragStart = null, dragged = false;
cvs.style.touchAction = 'none';
cvs.style.cursor = 'grab';
cvs.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || state.reading) return;
    dragged = false;
    dragStart = {id:e.pointerId,x:e.clientX,y:e.clientY,angle:state.rot,tilt:state.dragTilt||0};
    cvs.setPointerCapture(e.pointerId);
    cvs.style.cursor = 'grabbing';
});
function moveLetterTree(e) {
    if (!dragStart || e.pointerId !== dragStart.id) return;
    const dx=e.clientX-dragStart.x;
    if (!dragged && Math.hypot(dx,e.clientY-dragStart.y)<6) return;
    dragged=true;
    state.rot=dragStart.angle+dx*5/W;
    state.dragTilt=clamp(dragStart.tilt+(e.clientY-dragStart.y)*.7/H,-.18,.18);
}
cvs.addEventListener('pointermove', moveLetterTree);
for(const event of ['pointerup','pointercancel','lostpointercapture']){
    cvs.addEventListener(event,e=>{
        if(dragStart?.id!==e.pointerId)return;
        // A fast flick may land on a control before the browser emits a move.
        if(event==='pointerup') moveLetterTree(e);
        else dragged = true;
        dragStart=null;
        cvs.style.cursor = 'grab';
    });
}
cvs.addEventListener('click',e=>{
    if(!dragged)return;
    dragged=false;
    e.preventDefault();
    e.stopImmediatePropagation();
},true);

// Project the star (~.67 units above center) and base (~.55 below) between
// the title and the actual controls. Don't read layout inside the animation.
let letterHeader = 36, letterFooter = 132;
function fitLetterControls(row, pad) {
    const header = document.querySelector('.topbar');
    const measure = () => {
        if (!row.offsetHeight || !pad.offsetHeight) return;
        pad.style.bottom = (row.offsetHeight + 40) + 'px';
        letterHeader = header.offsetHeight;
        letterFooter = innerHeight - pad.getBoundingClientRect().top;
    };
    const observer = new ResizeObserver(measure);
    for (const el of [header, row, pad]) observer.observe(el);
    window.addEventListener('resize', measure);
    measure();
}
