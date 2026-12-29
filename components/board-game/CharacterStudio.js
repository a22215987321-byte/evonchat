import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createCharacterModel } from "./characterModel";
import styles from "./TownGame.module.css";

export default function CharacterStudio({ initial = "male" }) {
  const [kind,setKind]=useState(initial),[error,setError]=useState(false);
  const host=useRef(null);
  useEffect(()=>{
    const resources={materials:new Map(),geometries:new Map(),textures:new Set()};
    let renderer,controls,observer,frame=0,disposed=false;
    function cleanup(){disposed=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();resources.geometries.forEach(x=>x.dispose());resources.materials.forEach(x=>x.dispose());resources.textures.forEach(x=>x.dispose());renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove();}
    try {
      setError(false);
      renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;
      renderer.domElement.setAttribute("aria-label",`${kind==="male"?"男":"女"}主角完整 3D 模型，可拖曳旋轉`);renderer.domElement.setAttribute("role","img");host.current.appendChild(renderer.domElement);
      const scene=new THREE.Scene();scene.background=new THREE.Color("#e8e9e3");
      scene.add(new THREE.HemisphereLight("#fff8ed","#b8ada1",2));
      const key=new THREE.DirectionalLight("#fff3e4",1.6);key.position.set(-3,5,6);scene.add(key);
      const front=new THREE.DirectionalLight("#fff3e6",1.3);front.position.set(0,1.7,6);scene.add(front);
      const fill=new THREE.DirectionalLight("#d2e7ff",1.2);fill.position.set(3,2,-3);scene.add(fill);
      scene.add(createCharacterModel(kind,resources));
      const camera=new THREE.PerspectiveCamera(33,1,.1,50);camera.position.set(.18,1.82,6.15);
      controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.55,0);controls.enablePan=false;controls.minDistance=2.1;controls.maxDistance=8;controls.minPolarAngle=.2;controls.maxPolarAngle=2;controls.update();
      const render=()=>{if(disposed||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!disposed){renderer.render(scene,camera);renderer.domElement.dataset.triangles=String(renderer.info.render.triangles);renderer.domElement.dataset.drawCalls=String(renderer.info.render.calls);}});};
      controls.addEventListener("change",render);
      renderer.domElement.addEventListener("webglcontextlost",()=>{if(!disposed)setError(true);});
      observer=new ResizeObserver(()=>{if(!host.current)return;const w=host.current.clientWidth,h=host.current.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();render();});observer.observe(host.current);render();
    }catch{cleanup();setError(true);}
    return cleanup;
  },[kind]);
  return <div><div className={styles.modelTabs}>{["male","female"].map(v=><button key={v} aria-pressed={kind===v} onClick={()=>setKind(v)}>{v==="male"?"男主角":"女主角"}</button>)}</div>
    <div className={styles.modelViewer} ref={host}>{error&&<p role="alert">此裝置無法顯示 3D 模型，請使用支援 WebGL 的瀏覽器。</p>}</div>
    <p className={styles.modelNote}>拖曳查看正面、側面與背面 · 雙指縮放<br/>這裡與棋盤使用同一份模型，不是角色圖片。</p>
  </div>;
}
