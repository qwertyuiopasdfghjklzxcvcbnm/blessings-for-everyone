
        import React, { useState, useMemo, useRef, useEffect } from 'react';
        import { createRoot } from 'react-dom/client';
        import * as THREE from 'three';
        import { Canvas, useFrame, useThree } from '@react-three/fiber';
        import { Environment } from '@react-three/drei';
        import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { getEnvironmentURL } from './offline-runtime.js';
import { GestureController, ManualControls, ResponsiveCamera, SceneReady, ErrorBoundary } from './controls.jsx';
import { globalState } from './state.js';
import { readConfig, downloadTree } from './personalize.js';
import { applyMode } from './photo-state.js';

        // --- 全局状态 ---


        const randomSpherePoint = (r) => {
            const u = Math.random(), v = Math.random();
            const theta = 2 * Math.PI * u, phi = Math.acos(2 * v - 1);
            return new THREE.Vector3(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi));
        };

        export const compressImage = (file) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('照片读取失败'));
            reader.onload = () => createTextureFromBase64(reader.result).then(resolve, reject);
            reader.readAsDataURL(file);
        });
        export const createTextureFromBase64 = (data) => new Promise((resolve, reject) => {
            const img = new Image();
            img.onerror = () => reject(new Error('照片不是有效图片'));
            img.onload = () => {
                try {
                    const factor = Math.min(1, 512 / Math.max(img.width, img.height));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(img.width * factor));
                    canvas.height = Math.max(1, Math.round(img.height * factor));
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const texture = new THREE.CanvasTexture(canvas);
                    texture.colorSpace = THREE.SRGBColorSpace;
                    texture.userData.dataURL = canvas.toDataURL('image/jpeg', 0.9);
                    resolve(texture);
                } catch (error) { reject(error); }
            };
            img.src = data;
        });
        export const CameraSync = () => {
            const camera = useThree(state => state.camera);
            useFrame(() => { globalState.camera = camera; });
            return null;
        };

        // Crop the thumbnail UVs, never the texture shared with the full-size viewer.
        function SquarePrint({photo}) {
            const geometry=useMemo(()=>{
                const plane=new THREE.PlaneGeometry(6,6);
                const uv=plane.attributes.uv;
                for(let i=0;i<uv.count;i++){
                    uv.setXY(i,.5+(uv.getX(i)-.5)*photo.height/6,.5+(uv.getY(i)-.5)*photo.width/6);
                }
                return plane;
            },[photo.width,photo.height]);
            return <mesh geometry={geometry}><meshBasicMaterial map={photo.texture} side={THREE.DoubleSide} toneMapped={false}/></mesh>;
        }

        const PhotoParticles = ({ photos, groupParent }) => {
            const groupRef = useRef();
            const camera = useThree(state => state.camera);
            const instant=window.__loveTemplateConfig?.photoFrame==='instant';
            const spiral=window.__loveTemplateConfig?.photoLayout==='spiral';
            const particles = useMemo(() => {
                const treeHeight = 110, maxRadius = 45, orbitRadius = 80;
                return photos.map((texture, i) => {
                    const progress=(i+.5)/photos.length;
                    const h = (spiral ? .42-.84*progress : Math.random()-.5)*treeHeight;
                    const normH = (h + treeHeight/2) / treeHeight;
                    const r = maxRadius * (1 - normH) + 2;
                    const thetaTree = spiral ? (i-(photos.length-1)/2)*Math.PI*2/Math.max(4,photos.length/3.5) : Math.random()*Math.PI*2;
                    const treePos = new THREE.Vector3(r * Math.cos(thetaTree), h, r * Math.sin(thetaTree));
                    const thetaOrbit = (i / photos.length) * Math.PI * 2;
                    const scatterPos = new THREE.Vector3(orbitRadius * Math.cos(thetaOrbit), 0, orbitRadius * Math.sin(thetaOrbit));
                    const aspect = texture.image ? (texture.image.width / texture.image.height) : 1;
                    const maxDim = 6;
                    let width = aspect >= 1 ? maxDim : maxDim * aspect, height = aspect >= 1 ? maxDim / aspect : maxDim;
                    return { id: i, texture, width, height, treePos, scatterPos, orbitRotation: new THREE.Euler(0, -thetaOrbit + Math.PI/2, 0), currentPos: treePos.clone() };
                });
            }, [photos,spiral]);
            useEffect(() => { globalState.photoMeshesRef = groupRef.current ? groupRef.current.children : []; }, [photos]);
            useFrame(() => {
                if (!groupRef.current || !groupParent.current) return;
                groupRef.current.children.forEach((mesh, i) => {
                    if (!particles[i]) return;
                    const p = particles[i];
                    let targetPos, targetRot, targetScale = 1;
                    if (globalState.mode === 'ZOOM' && i === globalState.zoomedIndex) {
                        // The selected photo uses a crisp DOM viewer, so its
                        // arrows, double-tap and delete control share exact bounds.
                        mesh.visible = false;
                        return;
                    }
                    mesh.visible = true;
                    if (globalState.mode === 'ZOOM') { targetPos = p.scatterPos.clone().multiplyScalar(1.4); targetRot = p.orbitRotation; targetScale = 0.5; }
                    else if (globalState.mode === 'SCATTER') { targetPos = p.scatterPos; targetRot = p.orbitRotation; targetScale = 1.5; p.currentPos.y = Math.sin(globalState.time + i) * 2; }
                    else { targetPos = p.treePos; mesh.lookAt(0, p.currentPos.y, 0); mesh.rotateY(Math.PI); targetRot = mesh.rotation.clone(); targetScale = 0.8; }
                    p.currentPos.lerp(targetPos, 0.08); mesh.position.copy(p.currentPos);
                    if (globalState.mode !== 'TREE') {
                        mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, targetRot.x, 0.08);
                        mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, targetRot.y, 0.08);
                        mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, targetRot.z, 0.08);
                    }
                    mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, targetScale, 0.08));
                });
            });
            return (
                <group ref={groupRef}>
                    {particles.map((p, i) => (
                        <group key={p.texture.uuid} onClick={event => { event.stopPropagation(); applyMode('ZOOM', i); }} onDoubleClick={event => { event.stopPropagation(); applyMode('ZOOM', i, { enlarged: true }); }}>
                            {instant ? <>
                                <mesh position={[0,-.48,-.18]}>
                                    <boxGeometry args={[6.8,7.76,.2]} />
                                    <meshBasicMaterial color="#fffaf0" toneMapped={false} />
                                </mesh>
                                <SquarePrint photo={p} />
                            </> : <>
                            <mesh position={[0, 0, -0.3]}>
                                <boxGeometry args={[p.width + 0.5, p.height + 0.5, 0.2]} />
                                <meshPhysicalMaterial color="#ffd700" metalness={1} roughness={0.3} />
                            </mesh>
                            <mesh>
                                <planeGeometry args={[p.width, p.height]} />
                                <meshBasicMaterial map={p.texture} side={THREE.DoubleSide} toneMapped={false} />
                            </mesh>
                            </>}
                        </group>
                    ))}
                </group>
            );
        };

        const JewelParticles = ({ config }) => {
            const meshRef = useRef();
            const dummy = useMemo(() => new THREE.Object3D(), []);
            const data = useMemo(() => {
                const items = [], treeH = 110, maxR = 45;
                for (let i = 0; i < config.count; i++) {
                    const h = Math.random() * treeH - treeH/2, normH = (h + treeH/2) / treeH, rMax = maxR * (1 - normH);
                    const r = config.geo === 'dust' ? Math.random() * rMax + 2 : Math.sqrt(Math.random()) * rMax;
                    const theta = Math.random() * Math.PI * 2;
                    const treePos = new THREE.Vector3(r * Math.cos(theta), h, r * Math.sin(theta));
                    items.push({ treePos, scatterPos: randomSpherePoint(90 + Math.random() * 60), currentPos: treePos.clone(), rotSpeed: { x: Math.random()*0.03, y: Math.random()*0.03 }, rotation: { x: Math.random()*Math.PI, y: Math.random()*Math.PI }, scale: config.scaleBase + Math.random() * 0.5 });
                }
                return items;
            }, [config]);
            const geometry = useMemo(() => {
                switch(config.geo) {
                    case 'sphere': return new THREE.SphereGeometry(0.7, 16, 16);
                    case 'box': return new THREE.BoxGeometry(0.9, 0.9, 0.9);
                    case 'octa': return new THREE.OctahedronGeometry(0.8, 0);
                    case 'cone': return new THREE.ConeGeometry(0.5, 1.2, 8);
                    default: return new THREE.PlaneGeometry(0.5,0.5);
                }
            }, [config.geo]);
            const material = useMemo(() => {
                if (config.geo === 'dust') return new THREE.PointsMaterial({ color: config.color, size: 0.6, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending });
                return new THREE.MeshPhysicalMaterial({ color: config.color, metalness: config.geo.includes('gem') ? 0.1 : 1.0, roughness: 0.2, transmission: config.geo.includes('gem') ? 0.6 : 0, emissive: config.color, emissiveIntensity: 0.2 });
            }, [config]);
            useFrame(() => {
                if (!meshRef.current) return;
                globalState.time += 0.01;
                data.forEach((item, i) => {
                    const target = globalState.mode === 'TREE' ? item.treePos : item.scatterPos;
                    if (globalState.mode !== 'TREE') item.currentPos.y += Math.sin(globalState.time + i) * 0.01;
                    item.currentPos.lerp(target, 0.05);
                    item.rotation.x += item.rotSpeed.x; item.rotation.y += item.rotSpeed.y;
                    dummy.position.copy(item.currentPos); dummy.rotation.set(item.rotation.x, item.rotation.y, 0); dummy.scale.setScalar(item.scale);
                    dummy.updateMatrix(); meshRef.current.setMatrixAt(i, dummy.matrix);
                });
                meshRef.current.instanceMatrix.needsUpdate = true;
            });
            return <instancedMesh ref={meshRef} args={[geometry, material, config.count]} />;
        };

        export const SceneContent = ({ photos }) => {
            const groupRef = useRef();
            const config = useMemo(() => ({
                gold: { count: 1000, color: '#ffaa00', geo: 'sphere', scaleBase: 0.6 },
                silver: { count: 1000, color: '#eeeeee', geo: 'box', scaleBase: 0.5 },
                gem: { count: 700, color: '#ff0044', geo: 'octa', scaleBase: 0.7 },
                emerald: { count: 700, color: '#00aa55', geo: 'cone', scaleBase: 0.6 },
                dust: { count: 2000, color: '#ffffee', geo: 'dust', scaleBase: 0.2 }
            }), []);
            useFrame(() => {
                if (!groupRef.current) return;
                if (globalState.mode === 'ZOOM') {
                    globalState.rotationVelocity.x *= 0.8; globalState.rotationVelocity.y *= 0.8;
                } else {
                    globalState.rotationVelocity.x = THREE.MathUtils.lerp(globalState.rotationVelocity.x, 0, 0.05);
                    globalState.rotationVelocity.y = THREE.MathUtils.lerp(globalState.rotationVelocity.y, 0.002, 0.02);
                }
                if(globalState.resetView){
                    groupRef.current.rotation.set(0,0,0);
                    globalState.resetView=false;
                }
                groupRef.current.rotation.x += globalState.rotationVelocity.x;
                groupRef.current.rotation.y += globalState.rotationVelocity.y;
            });
            return (
                <group ref={groupRef}>
                    <JewelParticles config={config.gold} /><JewelParticles config={config.silver} />
                    <JewelParticles config={config.gem} /><JewelParticles config={config.emerald} />
                    <JewelParticles config={config.dust} />
                    <PhotoParticles photos={photos} groupParent={groupRef} />
                    <mesh position={[0, 60, 0]}><octahedronGeometry args={[2.5, 0]} /><meshPhysicalMaterial color="white" emissive="white" emissiveIntensity={2} toneMapped={false} /></mesh>
                </group>
            );
        };
