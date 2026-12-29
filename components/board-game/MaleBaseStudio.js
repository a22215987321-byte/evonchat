import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMaleCharacterModel } from './maleCharacterModel';

const VIEWS = [
  { id: 'front', label: '正面', direction: [0, 0, 1] },
  { id: 'side', label: '側面', direction: [1, 0, 0] },
  { id: 'back', label: '背面', direction: [0, 0, -1] },
  { id: 'top', label: '頂部', direction: [0, 1, 0.001] },
];

export default function MaleBaseStudio() {
  const host = useRef(null), api = useRef(null);
  const [view, setView] = useState('front'), [error, setError] = useState(false);

  useEffect(() => {
    const mount = host.current;
    const resources = { materials: new Map(), geometries: new Map(), textures: new Set(), detail: 'studio' };
    let renderer, controls, observer, frame = 0, disposed = false;
    let floorGeometry, floorMaterial;
    const cleanup = () => {
      if (disposed) return;
      disposed = true; api.current = null;
      cancelAnimationFrame(frame); observer?.disconnect(); controls?.dispose();
      resources.geometries.forEach(item => item.dispose());
      resources.materials.forEach(item => item.dispose());
      resources.textures.forEach(item => item.dispose());
      floorGeometry?.dispose(); floorMaterial?.dispose();
      renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove();
    };
    try {
      setError(false);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const canvas = renderer.domElement;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', '男主角基礎模型，可拖曳旋轉');
      canvas.dataset.view = 'front';
      mount.appendChild(canvas);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#f4f5f3');
      scene.add(new THREE.HemisphereLight('#fff8ed', '#bdc5bf', 2));
      const key = new THREE.DirectionalLight('#fff3e4', 2);
      key.position.set(-2.5, 4, 4); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -2; key.shadow.camera.right = 2;
      key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -2;
      key.shadow.camera.near = 0.1; key.shadow.camera.far = 12;
      key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015;
      scene.add(key);
      const front = new THREE.DirectionalLight('#fff3e6', 1.2);
      front.position.set(0, 1.6, 4); scene.add(front);
      const fill = new THREE.DirectionalLight('#d2e7ff', 1.2);
      fill.position.set(3, 2.5, -3); scene.add(fill);
      const model = createMaleCharacterModel(resources, { base: true });
      scene.add(model); model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      canvas.dataset.heightCm = String(model.userData.heightCm ?? 175);
      canvas.dataset.weightKg = String(model.userData.weightKg ?? 68);
      canvas.dataset.weightSource = model.userData.weightSource || 'character-setting';
      canvas.dataset.artwork = model.userData.artwork || '';
      canvas.dataset.modelHeight = String(size.y);
      canvas.dataset.modelBottom = String(bounds.min.y);

      floorGeometry = new THREE.PlaneGeometry(12, 12);
      floorMaterial = new THREE.ShadowMaterial({ color: '#53645c', opacity: 0.14 });
      const floor = new THREE.Mesh(floorGeometry, floorMaterial);
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.005; floor.receiveShadow = true;
      scene.add(floor);

      const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 40);
      controls = new OrbitControls(camera, canvas);
      controls.target.copy(center); controls.enablePan = false;
      controls.enableDamping = false; controls.minPolarAngle = 0.0001; controls.maxPolarAngle = Math.PI * 0.8;
      controls.minDistance = 1.1; controls.maxDistance = 8;
      let activeView = 'front', distance = 4;
      const render = () => {
        if (disposed || frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (disposed) return;
          renderer.render(scene, camera);
          canvas.dataset.triangles = String(renderer.info.render.triangles);
          canvas.dataset.drawCalls = String(renderer.info.render.calls);
          canvas.dataset.geometries = String(renderer.info.memory.geometries);
          canvas.dataset.textures = String(renderer.info.memory.textures);
          canvas.dataset.ready = 'true';
        });
      };
      const selectView = id => {
        const selected = VIEWS.find(item => item.id === id);
        if (!selected || disposed) return;
        activeView = id; canvas.dataset.view = id;
        controls.target.copy(center);
        camera.position.copy(center).add(new THREE.Vector3(...selected.direction).normalize().multiplyScalar(distance));
        camera.lookAt(center); controls.update(); render();
      };
      controls.addEventListener('start', () => { activeView = null; canvas.dataset.view = 'orbit'; setView(null); });
      controls.addEventListener('change', render);
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault(); if (!disposed) setError(true);
      });
      const resize = () => {
        if (disposed || !mount.clientWidth || !mount.clientHeight) return;
        const width = mount.clientWidth, height = mount.clientHeight;
        renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix();
        const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        distance = Math.max(size.y / (2 * tangent), Math.max(size.x, size.z) / (2 * tangent * camera.aspect)) * 1.18;
        controls.maxDistance = Math.max(8, distance * 2);
        if (activeView) selectView(activeView); else render();
      };
      api.current = { selectView };
      observer = new ResizeObserver(resize); observer.observe(mount); resize();
    } catch {
      cleanup(); setError(true);
    }
    return cleanup;
  }, []);

  return <section className="male-base-studio" aria-label="男主角基礎模型">
    <div className="male-base-stage" ref={host}>
      {error && <p role="alert">無法顯示 3D 模型</p>}
    </div>
    <div className="male-base-views" role="group" aria-label="模型角度">
      {VIEWS.map(item => <button key={item.id} type="button" aria-pressed={view === item.id}
        onClick={() => { setView(item.id); api.current?.selectView(item.id); }}>{item.label}</button>)}
    </div>
    <style jsx>{`
      .male-base-studio { width:100%; min-width:0; border:1px solid #e2e6e1; border-radius:28px; overflow:hidden; background:#fff; box-shadow:0 14px 44px #28463808; }
      .male-base-stage { position:relative; width:100%; height:clamp(420px,68dvh,720px); background:#f4f5f3; }
      .male-base-stage :global(canvas) { display:block; width:100%; height:100%; touch-action:none; outline:none; }
      .male-base-stage p { position:absolute; inset:0; margin:0; display:grid; place-items:center; color:#5e6c63; font-size:15px; background:#f4f5f3; }
      .male-base-views { display:flex; justify-content:center; gap:6px; padding:14px 18px; border-top:1px solid #e7eae5; }
      .male-base-views button { min-width:72px; min-height:44px; padding:9px 18px; border:1px solid transparent; border-radius:12px; background:transparent; color:#6a776e; font:inherit; font-size:14px; cursor:pointer; }
      .male-base-views button[aria-pressed=true] { color:#244d45; background:#eef3ef; border-color:#d5e2d8; font-weight:700; }
      .male-base-views button:hover { background:#f1f4ef; }
      .male-base-views button:focus-visible { outline:3px solid #42b9aa; outline-offset:2px; }
      @media(max-width:600px) {
        .male-base-studio { border-radius:22px; }
        .male-base-stage { height:clamp(380px,65dvh,600px); }
        .male-base-views { padding:10px; gap:4px; }
        .male-base-views button { min-width:0; flex:1; padding:9px 8px; }
      }
    `}</style>
  </section>;
}
