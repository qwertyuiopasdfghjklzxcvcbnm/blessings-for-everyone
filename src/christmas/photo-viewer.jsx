import React, { useEffect, useRef, useState } from 'react';
import { globalState } from './state.js';
import { applyMode } from './photo-state.js';

const snapshot = () => ({ mode: globalState.mode, index: globalState.zoomedIndex, enlarged: globalState.photoEnlarged });

export function PhotoViewer({ photos, onDelete }) {
    const [view, setView] = useState(snapshot);
    const [area, setArea] = useState({ width: Math.max(1, innerWidth - 144), height: Math.max(1, innerHeight - 244) });
    const [notice, setNotice] = useState('');
    const areaRef = useRef(null);
    const touchRef = useRef({ down: null, last: null, zoomAt: -Infinity });
    const texture = photos[view.index];
    const visible = view.mode === 'ZOOM' && Boolean(texture);

    useEffect(() => {
        const sync = () => { setView(snapshot()); setNotice(''); };
        window.addEventListener('christmas:mode', sync);
        return () => window.removeEventListener('christmas:mode', sync);
    }, []);
    useEffect(() => {
        touchRef.current.down = null;
        touchRef.current.last = null;
    }, [view.mode, view.index]);
    useEffect(() => {
        if (globalState.mode !== 'ZOOM') return;
        if (!photos.length) applyMode('TREE');
        else if (globalState.zoomedIndex >= photos.length) applyMode('ZOOM', photos.length - 1, { enlarged: globalState.photoEnlarged });
    }, [photos]);
    useEffect(() => {
        if (!visible || !areaRef.current) return;
        const element = areaRef.current;
        const measure = () => setArea({ width: Math.max(1, element.clientWidth), height: Math.max(1, element.clientHeight) });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [visible]);
    useEffect(() => {
        if (!visible) return;
        const frame = requestAnimationFrame(() => document.getElementById('viewed-photo')?.focus({ preventScroll: true }));
        return () => cancelAnimationFrame(frame);
    }, [visible]);

    const step = direction => {
        if (photos.length < 2) return;
        applyMode('ZOOM', (globalState.zoomedIndex + direction + photos.length) % photos.length, { enlarged: globalState.photoEnlarged });
    };
    const toggleZoom = () => applyMode('ZOOM', globalState.zoomedIndex, { enlarged: !globalState.photoEnlarged });
    useEffect(() => {
        if (!visible) return;
        const key = event => {
            if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
            if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
            if (event.key === 'Escape') { event.preventDefault(); applyMode('TREE'); }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [visible, photos]);

    if (!visible) return null;
    const naturalWidth = texture.image.width || 1, naturalHeight = texture.image.height || 1;
    const factor = view.enlarged ? 1 : .64;
    const scale = Math.min(area.width * factor / naturalWidth, area.height * factor / naturalHeight);
    const pointerDown = event => {
        if (event.isPrimary && (event.pointerType === 'touch' || event.pointerType === 'pen')) touchRef.current.down = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
    };
    const pointerUp = event => {
        if (!event.isPrimary || !['touch', 'pen'].includes(event.pointerType)) return;
        const current = touchRef.current;
        const down = current.down;
        current.down = null;
        if (!down || down.id !== event.pointerId || event.timeStamp - down.time > 500 || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12) { current.last = null; return; }
        // Use input timestamps: rendering a 3D frame must not turn a quick
        // double tap into two slow taps when the main thread is busy.
        const now = event.timeStamp;
        if (current.last && now - current.last.time < 500 && Math.hypot(event.clientX - current.last.x, event.clientY - current.last.y) < 24) {
            current.zoomAt = performance.now(); current.last = null; toggleZoom();
        } else current.last = { time: now, x: event.clientX, y: event.clientY };
    };
    return <section id="photo-viewer" className={view.enlarged ? 'is-enlarged' : ''} aria-label="照片查看" data-enlarged={String(view.enlarged)}>
        <button id="photo-prev" className="photo-arrow photo-arrow-left" type="button" aria-label="上一张照片" disabled={photos.length < 2} onClick={() => step(-1)}>‹</button>
        <div className="photo-view-area" ref={areaRef}>
            <figure className="photo-stage" style={{ width: naturalWidth * scale, height: naturalHeight * scale }}>
                <img id="viewed-photo" src={texture.userData.dataURL} alt={`照片 ${view.index + 1} / ${photos.length}`} draggable="false" tabIndex="0" role="button" aria-pressed={view.enlarged} aria-label={`照片 ${view.index + 1} / ${photos.length}，双击${view.enlarged ? '还原' : '放大'}`}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleZoom(); } }}
                    onDoubleClick={event => {
                        if (!event.nativeEvent.sourceCapabilities?.firesTouchEvents && performance.now() - touchRef.current.zoomAt > 700) toggleZoom();
                    }}
                    onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={() => { touchRef.current.down = null; touchRef.current.last = null; }} />
                {view.enlarged && <button id="photo-delete" type="button" aria-label="删除当前照片" title="删除当前照片" onClick={() => {
                    if (!onDelete(texture)) setNotice('正在处理照片，请稍后再删除。');
                }}>×</button>}
            </figure>
        </div>
        <button id="photo-next" className="photo-arrow photo-arrow-right" type="button" aria-label="下一张照片" disabled={photos.length < 2} onClick={() => step(1)}>›</button>
        <div className="photo-view-footer">
            <span className="photo-view-hint" role="status">{notice || `${view.index + 1} / ${photos.length} · ${view.enlarged ? '双击还原 · × 删除当前照片' : '双击照片放大'}`}</span>
            <button type="button" id="photo-exit" onClick={() => applyMode('TREE')}>退出查看</button>
        </div>
    </section>;
}
