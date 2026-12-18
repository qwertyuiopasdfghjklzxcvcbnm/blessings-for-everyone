// The left hand controls photos. Keep the upstream right-hand shape classifier.
export function photoPose(base, points, threshold) {
    const {ratio, screenRatio:screen} = base;
    if (!Number.isFinite(ratio) || !Number.isFinite(screen)) return base;
    const dist=(a,b)=>Math.hypot(points[a].x-points[b].x,
        points[a].y-points[b].y,points[a].z-points[b].z);
    // A curled index can meet the thumb in front of the palm without any
    // straight fingers. In a fist the tip is tucked down towards the wrist.
    const exposed=dist(8,0) >= .96*dist(5,0) && dist(8,5) >= .30*dist(5,17);
    const plausible=exposed || base.gesture==='pinch';
    // Depth is noisy when fingertips overlap. Screen overlap alone is not
    // sufficient: a thumb passing far behind the index is not a pinch.
    const close=(ratio<=threshold && screen<=threshold+.12) ||
        (screen<=threshold*.75 && ratio<=threshold+.19);
    if (plausible && close) {
        return {...base,gesture:'pinch',firm:exposed && ratio<threshold*.70 && screen<threshold*.70};
    }
    return base.gesture==='pinch' ? {...base,gesture:'unknown'} : base;
}

export class PhotoPinch {
    constructor() { this.reset(); }
    reset() {
        this.held=false;
        this.candidate=null;
        this.apart=null;
        this.lastSeen=null;
    }
    release() {
        this.reset();
        return 'release';
    }
    update(hand, now, threshold, action) {
        const visible=i=>hand?.points?.[i] && hand.points[i].x>.01 && hand.points[i].x<.99
            && hand.points[i].y>.01 && hand.points[i].y<.99;
        if(action==='joined' || (action==='edgeHold' && (!visible(4)||!visible(8)))) hand=null;
        if(!Number.isFinite(hand?.ratio)) {
            if(this.held && now-this.lastSeen>=450) return this.release();
            return null;
        }
        this.lastSeen=now;
        if(hand.gesture==='pinch') {
            this.apart=null;
            if(this.held) return null;
            // Clear contact responds on the first frame, softer contact needs
            // two matching samples. Allow one short dropout at low frame rates.
            if(!hand.firm && (this.candidate===null || now-this.candidate>350)) {
                this.candidate=now;
                return null;
            }
            this.held=true;
            this.candidate=null;
            return 'press';
        }
        const separated=(hand.ratio>threshold+.05 && hand.screenRatio>threshold+.04)
            || hand.ratio>threshold+.30;
        // A closed fist can also have nearby fingertips, but it must return
        // the image rather than leaving the viewer stuck until the hand exits.
        const fist=hand.gesture==='fist';
        if(separated) this.candidate=null;
        if(!this.held) return null;
        if(!separated && !fist) {
            this.apart=null;
            return null;
        }
        // Do not turn a single bad frame into a release and a page turn.
        this.apart??=now;
        return now-this.apart>=(fist && !separated ? 180 : 40) ? this.release() : null;
    }
}
