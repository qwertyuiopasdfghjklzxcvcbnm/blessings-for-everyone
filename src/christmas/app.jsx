import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { getEnvironmentURL } from './offline-runtime.js';
import { GestureController, ManualControls, ResponsiveCamera, SceneReady, ErrorBoundary } from './controls.jsx';
import { globalState } from './state.js';
import { readConfig, downloadTree } from './personalize.js';
import { compressImage, createTextureFromBase64, CameraSync, SceneContent } from './scene.jsx';
import { PhotoViewer } from './photo-viewer.jsx';
import { applyMode } from './photo-state.js';
import { installViewport } from '../shared/viewport.js';
if (!__CHRISTMAS_GIFT__) installViewport(true);
// HDR is an enhancement, not a prerequisite for the first frame.
function BasicLighting(){
    return <><directionalLight position={[5,8,4]} intensity={3} />
        <directionalLight position={[-4,2,3]} intensity={2} /></>;
}
class OptionalEnvironment extends React.Component {
    state = {failed:false};
    static getDerivedStateFromError(){return {failed:true};}
    render(){
        if(this.state.failed)return <BasicLighting />;
        return <React.Suspense fallback={<BasicLighting />}>
            <Environment files={getEnvironmentURL()} />
        </React.Suspense>;
    }
}
const App = () => {
    const [photos, setPhotos] = useState([]);
    const latestPhotos = useRef([]);
    const [ready,setReady] = useState(false);
    const busy = useRef(false);
    useEffect(() => {
        let disposed = false;
        const config = readConfig();
        const demo = document.body.dataset.demoPhotos;
        const sources = demo ? demo.split(',') : config.photos;
        Promise.allSettled(sources.map(createTextureFromBase64)).then(results => {
            const textures=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
            if (disposed) { textures.forEach(texture=>texture.dispose()); return; }
            // User uploads may already have completed while demo photos were in flight.
            setPhotos(current=>[...textures,...current]);
            setReady(true);
            if(textures.length!==sources.length){
                document.getElementById('upload-status').textContent='有照片未能加载，其余照片仍可查看';
            }
        });
        return () => { disposed = true; };
    }, []);
    useEffect(() => {
        latestPhotos.current = photos;
        if (ready && document.body.hasAttribute('data-tree-editor')) {
            window.frameElement?.dispatchEvent(new CustomEvent('tree-photos', {
                detail: photos.map(texture => texture.userData.dataURL)
            }));
        }
        const count = document.getElementById('photo-count');
        if (count) count.textContent = `已添加 ${photos.length} 张照片`;
        const clear = document.getElementById('btn-clear');
        if (clear) clear.disabled = photos.length === 0;
    }, [photos,ready]);
    useEffect(() => {
        const input = document.getElementById('file-input');
        const upload = document.getElementById('btn-upload');
        const download = document.getElementById('btn-download');
        const clear = document.getElementById('btn-clear');
        const status = document.getElementById('upload-status');
        const setBusy = value => {
            busy.current = value;
            for (const button of [upload, download, clear]) if (button) button.disabled = value;
            if (!value && clear) clear.disabled = latestPhotos.current.length === 0;
        };
        upload.onclick = () => input.click();
        input.onchange = async () => {
            const files = Array.from(input.files || []);
            if (!files.length || busy.current) return;
            if (latestPhotos.current.length + files.length > 100) { status.textContent = '每棵树最多添加 100 张照片，请减少数量后重试。'; input.value = ''; return; }
            setBusy(true);
            const textures = []; let failed = 0;
            for (let i = 0; i < files.length; i++) {
                try {
                    if (files[i].size > 20 * 1024 * 1024) throw new Error('单张照片请小于 20 MB');
                    textures.push(await compressImage(files[i]));
                } catch (error) { failed++; console.error(files[i].name, error); }
                status.textContent = `正在处理 ${i + 1} / ${files.length}`;
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            setPhotos(previous => [...previous, ...textures]);
            status.textContent = `已添加 ${textures.length} 张照片${failed ? `，${failed} 张无效或过大` : ''}`;
            setBusy(false);
            if (clear) clear.disabled = latestPhotos.current.length + textures.length === 0;
            input.value = '';
        };
        if (!__CHRISTMAS_GIFT__) {
        clear.onclick = () => {
            if (busy.current) return;
            const old = latestPhotos.current;
            latestPhotos.current = [];
            applyMode('TREE');
            setPhotos([]);
            // Wait for React to detach meshes before releasing their textures.
            setTimeout(() => old.forEach(texture => texture.dispose()), 100);
            status.textContent = '照片已清空';
        };
        download.onclick = async () => {
            if (busy.current) return;
            setBusy(true);
            status.textContent = '正在准备离线页面，首次下载需要读取内置 AI 模板…';
            try {
                await downloadTree(latestPhotos.current);
                status.textContent = '下载已交给浏览器。保存 HTML 后可离线打开。';
            } catch (error) { console.error(error); status.textContent = error.message; }
            finally { setBusy(false); }
        };
        }
        return () => {
            upload.onclick = input.onchange = null;
            if (download) download.onclick = null;
            if (clear) clear.onclick = null;
        };
    }, []);
    const deletePhoto = texture => {
        if (busy.current) return false;
        const current = latestPhotos.current;
        const index = current.indexOf(texture);
        if (index < 0) return false;
        const next = current.filter(item => item !== texture);
        latestPhotos.current = next;
        setPhotos(next);
        if (next.length) applyMode('ZOOM', Math.min(index, next.length - 1), { enlarged: globalState.photoEnlarged });
        else applyMode('TREE');
        document.getElementById('upload-status').textContent = next.length ? '照片已删除' : '照片已全部删除';
        setTimeout(() => texture.dispose(), 100);
        return true;
    };
    return <>
        <Canvas camera={{ position: [0, 0, __CHRISTMAS_GIFT__ ? 150 : 170], fov: 50 }} gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }} dpr={[1, 1.5]} fallback={<p className="webgl-error">浏览器未启用 3D，请用系统浏览器打开并开启硬件加速。</p>}>
            <color attach="background" args={['#050505']} />
            <ambientLight intensity={0.2} />
            <OptionalEnvironment />
            <ResponsiveCamera /><SceneReady /><CameraSync />
            <SceneContent photos={photos} />
            <EffectComposer disableNormalPass><Bloom luminanceThreshold={0.5} mipmapBlur intensity={1.5} /></EffectComposer>
        </Canvas>
        <ManualControls /><GestureController /><PhotoViewer photos={photos} onDelete={deletePhoto} />
    </>;
};
createRoot(document.getElementById('root')).render(<ErrorBoundary><App /></ErrorBoundary>);
window.christmasDiagnostics = () => ({ mode: globalState.mode, photoCount: globalState.photoMeshesRef.length, zoomedIndex: globalState.zoomedIndex, photoEnlarged: globalState.photoEnlarged, frames: globalState.frames || 0, cameraActive: globalState.cameraActive || false, inferenceCount: globalState.inferenceCount || 0, cameraZ: globalState.camera?.position.z });
