// Serialized into sandboxed gift frames too. No template data crosses this bridge.
export function bindBlankPan(doc, report, hostOnly = false) {
    const w = doc.defaultView;
    let start = null;
    let pointer = null;
    const blank = (target, x, y) => {
        if (!target.closest || (hostOnly && !target.closest('#finished-preview, #large-preview[open], #full-preview[open]'))) return false;
        if (target.closest('a,button,input,textarea,select,label,video,summary,[role="button"],[contenteditable],.system-popup,#photo-viewer,#camera-container,#gesture-camera,[data-photo-id]')) return false;
        if (target.closest('img') && target.getBoundingClientRect().width < w.innerWidth * .9) return false;
        // Leave native scrolling alone inside text, lists, and scrollable panels.
        for (let el = target; el && el !== doc.body && el !== doc.documentElement; el = el.parentElement) {
            if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(w.getComputedStyle(el).overflowY)) return false;
        }
        if (target.closest('canvas,svg')) {
            const distance = Math.abs(x - w.innerWidth / 2);
            if (doc.querySelector('#touch-controls')) {
                // A transparent WebGL canvas spans the screen. Reserve the projected
                // tree cone for rotation, not the empty sky on either side.
                const ratio = Math.max(.12, Math.min(1, (y / w.innerHeight - .12) / .76));
                return distance > 12 + Math.min(w.innerWidth * .45, w.innerHeight * .36) * ratio;
            }
            return distance > w.innerWidth * .28;
        }
        return true;
    };
    const direction = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)) < 8 ? null :
        Math.abs(dy) > Math.abs(dx) * 1.25 ? 'vertical' : 'scene';
    // Touch handlers own scrolling. Suppress only vertical pointer motion so the
    // same swipe cannot also rotate the tree; pointerup still clears capture.
    w.addEventListener('pointerdown', e => {
        pointer = e.pointerType === 'touch' && e.isPrimary && blank(e.target,e.clientX,e.clientY)
            ? {id:e.pointerId,x:e.clientX,y:e.clientY} : null;
    }, true);
    w.addEventListener('pointermove', e => {
        if (pointer?.id !== e.pointerId) return;
        pointer.axis ||= direction(e.clientX-pointer.x, e.clientY-pointer.y);
        if (pointer.axis !== 'scene') e.stopPropagation();
    }, true);
    w.addEventListener('touchstart', e => {
        const t = e.touches[0];
        start = e.touches.length === 1 && blank(e.target,t.clientX,t.clientY)
            ? {x:t.screenX,y:t.screenY,last:t.screenY} : null;
    }, {capture:true,passive:true});
    w.addEventListener('touchmove', e => {
        if (!start || e.touches.length !== 1) return;
        const t=e.touches[0];
        start.axis ||= direction(t.screenX-start.x,t.screenY-start.y);
        if (start.axis !== 'vertical') return;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        report(start.last-t.screenY);
        start.last=t.screenY;
    }, {capture:true,passive:false});
    for (const type of ['touchend','touchcancel']) {
        w.addEventListener(type, () => {start=null;pointer=null;}, {capture:true,passive:true});
    }
}

// Only the immediate parent receives a signed pixel delta, never a photo or URL.
export function panBridge() {
    return '<script>(' + bindBlankPan.toString() +
        ')(document,dy=>parent.postMessage({giftPan:dy},"*"));</script>';
}

// Bundled into the website and embedded in downloaded HTML; no external runtime.
export function installViewport(standalone = false, onResize, bind = bindBlankPan) {
    const root = document.documentElement;
    const view = window.visualViewport;
    const mobile = matchMedia('(pointer: coarse), (max-width: 760px)');
    if (standalone) {
        const css = document.createElement('style');
        css.textContent = `
          html[data-gift-fit=tree] #root{height:var(--gift-usable);height:calc(min(100dvh,var(--gift-height)) - var(--gift-gap))}
          html[data-gift-fit=tree] #touch-controls,html[data-gift-fit=popup] .gift-tools{
            bottom:calc(max(12px,env(safe-area-inset-bottom,0px)) + var(--gift-covered))!important}
          html[data-gift-fit=h5] body>iframe{height:var(--gift-usable);height:calc(min(100dvh,var(--gift-height)) - var(--gift-gap))}
          /* Legacy full-screen scenes own their fixed layers. Move them as one,
             only while lifted; do not recreate the scene or request a second camera. */
          html[data-gift-fit=legacy][data-gift-shift]{
            height:var(--gift-layout)!important;transform:translateY(calc(-1 * var(--gift-covered)))!important}
        `;
        document.head.append(css);
        root.dataset.giftFit = document.querySelector('#ui-panel') && document.querySelector('#root') ? 'tree' :
            document.querySelector('.gift-tools') ? 'popup' : root.hasAttribute('data-xmas-h5') ? 'h5' : 'legacy';
    }

    let lift = 0, height = 0, request = 0;
    const limit = () => Math.min(160, Math.floor(height * .26));
    function sync() {
        request = 0;
        if (view && Math.abs(view.scale - 1) > .02 && height) return;
        const visible = Math.floor(Math.min(innerHeight, view?.height || innerHeight));
        if (!visible) return;
        const changed = visible !== height;
        height = visible;
        lift = mobile.matches ? Math.max(0, Math.min(lift, limit())) : 0;
        const covered = innerHeight - height + lift;
        root.style.setProperty('--gift-height', height + 'px');
        root.style.setProperty('--gift-layout', innerHeight + 'px');
        root.style.setProperty('--gift-gap', lift + 'px');
        root.style.setProperty('--gift-usable', (height - lift) + 'px');
        root.style.setProperty('--gift-covered', covered + 'px');
        root.toggleAttribute('data-gift-shift', standalone && covered > 0);
        if (changed && onResize) requestAnimationFrame(onResize);
    }
    function schedule() {
        if (!request) request = requestAnimationFrame(sync);
    }
    function move(dy, frame) {
        if (!Number.isFinite(dy) || !mobile.matches || Math.abs((view?.scale || 1)-1)>.02) return;
        if (frame && !frame.closest('#finished-preview,dialog[open]')) {
            window.scrollBy(0,dy);
            return;
        }
        lift = Math.min(limit(),Math.max(0,lift+dy));
        schedule();
    }
    function listen(doc, frame) {
        const report = dy => move(dy,frame);
        bind(doc,report);
        if (doc.documentElement.hasAttribute('data-xmas-h5')) {
            const nested = doc.querySelector('iframe');
            doc.defaultView.addEventListener('message',e=>{
                if(nested && e.source===nested.contentWindow) report(e.data?.giftPan);
            });
        }
    }
    function watch(frame) {
        frame.addEventListener('load', () => {
            if (frame.contentDocument) listen(frame.contentDocument,frame);
        });
    }
    if (standalone) listen(document,null);
    else {
        // Users may drag back down from the newly exposed bottom margin.
        bind(document,dy=>move(dy),true);
        // Popup previews are deliberately sandboxed without allow-same-origin.
        window.addEventListener('message', e => {
            if (!Number.isFinite(e.data?.giftPan)) return;
            const frame = [...document.querySelectorAll('#gift-preview,#full-gift-preview')].find(f=>f.contentWindow===e.source);
            if (frame) move(e.data.giftPan, frame);
        });
    }
    function reset() { lift=0; sync(); }
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('orientationchange', () => { reset(); setTimeout(schedule,350); });
    view?.addEventListener('resize',schedule);
    sync();
    return {watch,reset,height:()=>height || innerHeight};
}
