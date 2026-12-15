import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { getVisionAssets } from './offline-runtime.js';
import { globalState } from './state.js';
import { applyMode } from './photo-state.js';

function focusPhoto(next = false) {
    const meshes = globalState.photoMeshesRef;
    if (!meshes.length || !globalState.camera) return false;
    let closest = -1, distance = Infinity;
    const position = new THREE.Vector3();
    if (next && globalState.zoomedIndex >= 0) closest = (globalState.zoomedIndex + 1) % meshes.length;
    else meshes.forEach((mesh, index) => {
        if (!mesh) return;
        mesh.getWorldPosition(position);
        const d = position.distanceToSquared(globalState.camera.position);
        if (d < distance) { distance = d; closest = index; }
    });
    if (closest < 0) return false;
    applyMode('ZOOM', closest);
    return true;
}

export function ManualControls() {
    const [more,setMore]=useState(false);
    const menu=useRef(null);
    useEffect(()=>{
        if(!more)return;
        const outside=e=>{if(!menu.current?.contains(e.target))setMore(false)};
        const escape=e=>{if(e.key==='Escape')setMore(false)};
        document.addEventListener('pointerdown',outside);
        document.addEventListener('keydown',escape);
        return ()=>{
            document.removeEventListener('pointerdown',outside);
            document.removeEventListener('keydown',escape);
        };
    },[more]);
    function turn(x,y){
        if(globalState.mode==='ZOOM')applyMode('TREE');
        globalState.rotationVelocity.x=x;
        globalState.rotationVelocity.y=y;
        globalState.resetView=!x&&!y;
    }
    const [mode, setMode] = useState(globalState.mode);
    const [notice, setNotice] = useState('拖动旋转 · 聚合 / 散开 · 查看照片');
    useEffect(() => {
        const listener = event => {
            setMode(event.detail);
            setMore(false);
            if (event.detail !== 'ZOOM') setNotice('拖动旋转 · 聚合 / 散开 · 查看照片');
        };
        const key = event => {
            if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === '1') applyMode('TREE');
            if (event.key === '2') applyMode('SCATTER');
            if (event.key === '3') focusPhoto(true);
        };
        window.addEventListener('christmas:mode', listener);
        window.addEventListener('keydown', key);
        return () => { window.removeEventListener('christmas:mode', listener); window.removeEventListener('keydown', key); };
    }, []);
    return <nav id="touch-controls" aria-label="圣诞树控制">
        <div className="control-buttons">
            <button type="button" aria-pressed={mode === 'TREE'} onClick={() => applyMode('TREE')}>🎄 聚合</button>
            <button type="button" aria-pressed={mode === 'SCATTER'} onClick={() => applyMode('SCATTER')}>✨ 散开</button>
            <button type="button" id="btn-photos" aria-pressed={mode === 'ZOOM'} onClick={() => {
                setNotice(focusPhoto(true) ? '左右箭头切换 · 双击照片放大' : '先上传照片，就能放大查看啦');
            }}>🔎 照片</button>
            <div ref={menu}>
                <button type="button" aria-expanded={more} aria-controls="view-options" onClick={()=>setMore(!more)}>更多</button>
                <div id="view-options" role="group" aria-label="调整视角" hidden={!more}>
                    <button type="button" onClick={()=>turn(0,-.032)}>左转</button>
                    <button type="button" onClick={()=>turn(0,0)}>回正</button>
                    <button type="button" onClick={()=>turn(0,.036)}>右转</button>
                    <button type="button" onClick={()=>turn(-.017,.002)}>仰视</button>
                    <button type="button" onClick={()=>turn(.017,.002)}>俯视</button>
                </div>
            </div>
        </div>
        <div className="control-notice" role="status">{notice}</div>
    </nav>;
}

export function ResponsiveCamera() {
    const { camera, size, gl } = useThree();
    useEffect(() => {
        const aspect = size.width / size.height;
        // Preserve the full tree on a narrow portrait screen.
        camera.position.z = Math.max(__CHRISTMAS_GIFT__ ? 150 : 170, 100 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect));
        camera.updateProjectionMatrix();
    }, [size.width, size.height, camera]);
    useEffect(() => {
        const canvas = gl.domElement;
        let last = null, pointer = null;
        const down = event => {
            if (event.button !== 0 || !event.isPrimary) return;
            pointer = event.pointerId;
            last = { x: event.clientX, y: event.clientY };
            canvas.setPointerCapture(pointer);
        };
        const move = event => {
            if (!last || event.pointerId !== pointer) return;
            globalState.rotationVelocity.y = THREE.MathUtils.clamp((event.clientX - last.x) * 0.002, -0.15, 0.15);
            globalState.rotationVelocity.x = THREE.MathUtils.clamp((event.clientY - last.y) * 0.001, -0.1, 0.1);
            last = { x: event.clientX, y: event.clientY };
        };
        const up = () => { last = null; pointer = null; };
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        canvas.addEventListener('lostpointercapture', up);
        return () => {
            canvas.removeEventListener('pointerdown', down);
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', up);
            canvas.removeEventListener('pointercancel', up);
            canvas.removeEventListener('lostpointercapture', up);
        };
    }, [gl]);
    return null;
}

export function SceneReady() {
    useFrame(() => {
        globalState.frames = (globalState.frames || 0) + 1;
        if (globalState.frames !== 2) return;
        // Scene readiness must not depend on AI/camera permission.
        const loader = document.getElementById('loader');
        if (loader) {
            loader.style.opacity = '0';
            setTimeout(() => { loader.style.display = 'none'; }, 800);
        }
    });
    return null;
}

export class ErrorBoundary extends React.Component {
    state = { error: null };
    static getDerivedStateFromError(error) { return { error }; }
    componentDidCatch(error) {
        console.error('圣诞树渲染失败', error);
        const loader = document.getElementById('loader');
        if (loader) loader.style.display = 'none';
    }
    render() {
        return this.state.error ? <div className="webgl-error" role="alert">页面初始化失败：{this.state.error.message}。请用更新的系统浏览器打开，并检查硬件加速。</div> : this.props.children;
    }
}

const connections = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

export function GestureController() {
    const videoRef = useRef(null), canvasRef = useRef(null);
    const [enabled, setEnabled] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [phase, setPhase] = useState('idle');
    const [status, setStatus] = useState('触屏 / 鼠标操作可直接使用');
    const [preview, setPreview] = useState(false);

    useEffect(() => {
        if (!enabled) return;
        let disposed = false, landmarker = null, stream = null, assets = null, frame = null;
        let previousTime = -1, lastPredict = 0;
        const update = text => { if (!disposed) setStatus(text); };
        const stopStream = () => { stream?.getTracks().forEach(track => track.stop()); globalState.cameraActive = false; };
        const fail = error => {
            if (disposed) return;
            console.error('摄像头 / 手势识别失败', error.name, error.message, error.stack);
            stopStream();
            landmarker?.close(); landmarker = null;
            cancelAnimationFrame(frame);
            assets?.release(); assets = null;
            setPreview(false); setPhase('error');
            if (error.name === 'NotAllowedError') update('摄像头权限被拒绝，请在浏览器设置中允许后重试');
            else if (error.name === 'NotFoundError') update('未检测到摄像头，可继续触屏操作');
            else if (error.name === 'NotReadableError') update('摄像头被其他程序占用，请关闭后重试');
            else update(error.message || '初始化失败，请重试');
        };
        const draw = landmarks => {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (!landmarks) return;
            ctx.lineWidth = 2; ctx.strokeStyle = '#00ff88'; ctx.fillStyle = '#ff5577';
            ctx.beginPath();
            connections.forEach(([a, b]) => {
                ctx.moveTo(landmarks[a].x * canvas.width, landmarks[a].y * canvas.height);
                ctx.lineTo(landmarks[b].x * canvas.width, landmarks[b].y * canvas.height);
            });
            ctx.stroke();
            landmarks.forEach(point => { ctx.beginPath(); ctx.arc(point.x * canvas.width, point.y * canvas.height, 3, 0, Math.PI * 2); ctx.fill(); });
        };
        const processGesture = landmarks => {
            const palmX = 1 - (landmarks[0].x + landmarks[9].x) / 2;
            const palmY = (landmarks[0].y + landmarks[9].y) / 2;
            if (!globalState.isHandPresent) {
                globalState.handPos = { x: palmX, y: palmY };
                globalState.lastHandPos = { x: palmX, y: palmY };
            }
            globalState.handPos.x = globalState.handPos.x * 0.8 + palmX * 0.2;
            globalState.handPos.y = globalState.handPos.y * 0.8 + palmY * 0.2;
            const folded = [8, 12, 16, 20].filter(i => Math.hypot(landmarks[i].x - landmarks[0].x, landmarks[i].y - landmarks[0].y) < 0.35).length;
            const pinching = Math.hypot(landmarks[4].x - landmarks[8].x, landmarks[4].y - landmarks[8].y) < 0.1;
            if (folded >= 4) { if (globalState.mode !== 'TREE') applyMode('TREE'); update('握拳：聚合圣诞树'); }
            else if (pinching && (globalState.mode === 'SCATTER' || globalState.mode === 'ZOOM')) {
                if (globalState.mode !== 'ZOOM') focusPhoto();
                update('捏合：暂停查看照片');
            } else { if (globalState.mode !== 'SCATTER') applyMode('SCATTER'); update('张开：星云散开'); }
            if (globalState.mode === 'SCATTER') {
                const dx = globalState.handPos.x - globalState.lastHandPos.x;
                const dy = globalState.handPos.y - globalState.lastHandPos.y;
                if (Math.abs(dx) > 0.002) globalState.rotationVelocity.y += dx * 0.2;
                if (Math.abs(dy) > 0.002) globalState.rotationVelocity.x += dy * 0.1;
            }
            globalState.lastHandPos = { ...globalState.handPos };
        };
        const predict = now => {
            if (disposed) return;
            frame = requestAnimationFrame(predict);
            const video = videoRef.current;
            if (!video || !landmarker || !canvasRef.current || video.readyState < 2 || now - lastPredict < 50 || video.currentTime === previousTime) return;
            previousTime = video.currentTime; lastPredict = now;
            try {
                const results = landmarker.detectForVideo(video, now);
                globalState.inferenceCount = (globalState.inferenceCount || 0) + 1;
                const landmarks = results.landmarks?.[0];
                draw(landmarks);
                if (landmarks) processGesture(landmarks);
                else {
                    if (globalState.isHandPresent && globalState.mode === 'ZOOM') applyMode('SCATTER');
                    update('AI 运行中 · 请将手放入画面');
                }
                globalState.isHandPresent = Boolean(landmarks);
            } catch (error) { fail(error); }
        };
        const setup = async () => {
            setPhase('starting');
            try {
                if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('手机摄像头需要 HTTPS 网页，请使用安全链接；触屏功能不受影响');
                update('等待摄像头授权…');
                stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } } });
                if (disposed) { stopStream(); return; }
                const video = videoRef.current;
                video.srcObject = stream;
                await video.play();
                if (disposed) return;
                setPreview(true); globalState.cameraActive = true;
                update('画面已开启 · 正在加载内置 AI…');
                const simd = await FilesetResolver.isSimdSupported();
                assets = await getVisionAssets(simd);
                if (disposed) { assets.release(); return; }
                // VisionTaskOptions requires an explicit GPU canvas. Keep it
                // separate from the 2D preview overlay and avoid depending on
                // browser-specific implicit OffscreenCanvas initialization.
                const options = { canvas: document.createElement('canvas'), baseOptions: { modelAssetBuffer: assets.model, delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 };
                try { landmarker = await HandLandmarker.createFromOptions(assets.fileset, options); }
                catch (gpuError) {
                    if (disposed) return;
                    console.warn('GPU 初始化失败，明确切换至 CPU', gpuError);
                    update('GPU 初始化失败 · 正在启用 CPU 识别…');
                    options.baseOptions.delegate = 'CPU';
                    options.canvas = document.createElement('canvas');
                    landmarker = await HandLandmarker.createFromOptions(assets.fileset, options);
                }
                if (disposed) { landmarker.close(); return; }
                assets.release(); assets = null;
                setPhase('running'); update('AI 运行中 · 请将手放入画面');
                frame = requestAnimationFrame(predict);
            } catch (error) { fail(error); }
        };
        setup();
        return () => {
            disposed = true; cancelAnimationFrame(frame);
            stopStream(); landmarker?.close(); assets?.release();
            if (videoRef.current) videoRef.current.srcObject = null;
            globalState.isHandPresent = false;
            canvasRef.current?.getContext('2d').clearRect(0, 0, 320, 240);
        };
    }, [enabled, attempt]);

    const toggle = () => {
        if (phase === 'error') { setPhase('starting'); setAttempt(value => value + 1); return; }
        if (enabled) { setEnabled(false); setPhase('idle'); setPreview(false); setStatus('摄像头已关闭 · 可继续触屏操作'); }
        else setEnabled(true);
    };
    return <section id="camera-container" aria-label="摄像头预览" data-phase={phase}>
        <video ref={videoRef} className="input_video" autoPlay playsInline muted aria-label="实时摄像头画面" />
        <canvas ref={canvasRef} className="output_canvas" width="320" height="240" />
        {!preview && <div className="camera-placeholder"><span aria-hidden="true">📷</span><span>{phase === 'starting' ? '正在开启画面…' : '开启后显示实时画面'}</span></div>}
        <div className="camera-footer">
            <div id="status-pill" role="status">{status}</div>
            <button type="button" id="btn-camera" onClick={toggle}>{phase === 'error' ? '重试摄像头' : enabled ? '关闭摄像头' : '开启摄像头'}</button>
        </div>
    </section>;
}
