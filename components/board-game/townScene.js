import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { BOARD, tilePosition } from "../../lib/board-game/engine";
import { createCharacterModel } from "./characterModel";
import { buildTown, TILE_SPACING } from "./townArchitecture";

// Small, actual 3D meshes, not camera-facing character images. Kept outside the
// chat bundle and built from shared geometries/materials; no remote assets.
export function createTownScene(host, { onSelect, onReady, onError, reducedMotion = false }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#c9ddd0");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  const materials = new Map(), geometries = new Map(), textures = new Set(), listeners = [];
  let controls, observer, disposed = false, frame = 0;
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect(); controls?.dispose();
    listeners.forEach(([type, handler]) => renderer.domElement.removeEventListener(type, handler));
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); scene.clear();
  }
  try {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-label", "EVON 小鎮 3D 棋盤，可拖曳旋轉，點擊土地查看資訊");
  renderer.domElement.setAttribute("role", "img");
  host.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = false;
  controls.minPolarAngle = .15; controls.maxPolarAngle = 1.12;
  controls.minDistance = 5; controls.maxDistance = 34;
  controls.target.set(0, 0, 0);
  let dirty = true, current = null, movement = null, prevMovementRevision = null;
  let lastTime = 0;
  const pawns = [], hitTiles = [], deeds = [], buildings = [];
  const baseGeometry = new RoundedBoxGeometry(1, 1, 1, 1, .07);
  geometries.set("box", baseGeometry);
  const sphere = new THREE.SphereGeometry(1, 16, 12); geometries.set("sphere", sphere);
  function mat(color, roughness = .85) {
    const key = `${color}:${roughness}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
    return materials.get(key);
  }
  function mesh(parent, geo, color, x, y, z, sx = 1, sy = 1, sz = 1) {
    const item = new THREE.Mesh(geo, mat(color));
    item.position.set(x, y, z); item.scale.set(sx, sy, sz);
    item.castShadow = true; item.receiveShadow = true;
    parent.add(item); return item;
  }
  const box = (p, c, x, y, z, sx, sy, sz) => mesh(p, baseGeometry, c, x, y, z, sx, sy, sz);
  const ball = (p, c, x, y, z, sx, sy, sz) => mesh(p, sphere, c, x, y, z, sx, sy, sz);
  function cylinder(radiusTop, radiusBottom, height, sides = 16) {
    const key = [radiusTop, radiusBottom, height, sides].join(":");
    if (!geometries.has(key)) geometries.set(key, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides));
    return geometries.get(key);
  }
  function text(parent, words, x, y, z, width, depth, color = "#43514d", size = 24) {
    const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 128;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, 256, 128); context.fillStyle = color;
    context.textAlign = "center"; context.textBaseline = "middle";
    context.font = `600 ${size}px system-ui, sans-serif`;
    String(words).split("\n").forEach((line, i, lines) => context.fillText(line, 128, 64 + (i - (lines.length - 1) / 2) * 34, 245));
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; textures.add(texture);
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
    materials.set(`label-${materials.size}`, material);
    const geo = new THREE.PlaneGeometry(width, depth); geometries.set(`label-${geometries.size}`, geo);
    const label = new THREE.Mesh(geo, material); label.rotation.x = -Math.PI / 2; label.position.set(x, y, z); parent.add(label);
    return label;
  }
  scene.add(new THREE.HemisphereLight("#fff7e8", "#547061", 1.6));
  const sun = new THREE.DirectionalLight("#fff4e8", 2.3); sun.position.set(-5, 12, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -.0006;
  scene.add(sun);
  buildTown({ scene, box, ball, mesh, cylinder, text, geometries });

  BOARD.forEach(tile => {
    const p = tilePosition(tile.id), x = p.x * TILE_SPACING, z = p.z * TILE_SPACING;
    const group = new THREE.Group(); scene.add(group);
    const tileMesh = box(group, tile.type === "property" ? "#fff8e4" : tile.type === "go-to-jail" ? "#eeb798" : tile.type === "jail" ? "#a5c0ca" : tile.type === "park" ? "#9bc780" : "#fff1bc", x,.17,z,1.23,.23,1.23);
    tileMesh.userData.tile = tile.id; hitTiles.push(tileMesh);
    const stripe = box(group, tile.color, x,.294,z-.42,1.13,.024,.24);
    deeds.push(stripe);
    text(group, `${String(tile.id + 1).padStart(2,"0")} ${tile.name}\n${tile.price ? `$${tile.price}` : tile.type === "start" ? "+ $200" : tile.type === "jail" ? "JAIL · 探訪" : tile.type === "go-to-jail" ? "GO TO JAIL" : tile.type === "chance" ? "?" : "休息一下"}`, x,.303,z+.12,1.08,.76,"#283b42",26);
    const tower = box(group,"#8eb8a4",x+.34,.41,z-.31,.19,.25,.22); tower.visible = false; buildings.push(tower);
  });

  function character(kind, color) {
    const root = createCharacterModel(kind, { materials, geometries, textures, detail: "board" });
    mesh(root, cylinder(.67,.72,.07,24), color, 0,-.03,0);
    root.scale.setScalar(.36);
    scene.add(root); return root;
  }
  const turnRing = mesh(scene,cylinder(.45,.45,.02,32),"#8d82eb",0,.31,0); turnRing.visible = false;
  function positionPawn(pawn, index, position, hop = 0) {
    const p = tilePosition(position), offsets = [[-.32,.32],[.32,.32],[-.32,-.32],[.32,-.32]][index];
    pawn.position.set(p.x*TILE_SPACING+offsets[0],.3+hop,p.z*TILE_SPACING+offsets[1]);
  }
  function invalidate() { if (!disposed) { dirty = true; if (!frame) frame = requestAnimationFrame(tick); } }
  function tick(time) {
    frame = 0;
    if (disposed) return;
    // Animation is cosmetic only; the engine has already committed the result.
    if (movement && current) {
      const elapsed = time - movement.start, progress = Math.min(1, elapsed / movement.duration);
      const step = progress * movement.steps, floor = Math.floor(step), fraction = step - floor;
      const a = tilePosition(movement.from + floor), b = tilePosition(movement.from + floor + 1);
      const pawn = pawns[movement.index], offset = [[-.32,.32],[.32,.32],[-.32,-.32],[.32,-.32]][movement.index];
      pawn.position.set((a.x+(b.x-a.x)*fraction)*TILE_SPACING+offset[0],.3+Math.sin(fraction*Math.PI)*.18,(a.z+(b.z-a.z)*fraction)*TILE_SPACING+offset[1]);
      pawn.rotation.y = Math.atan2(b.x-a.x,b.z-a.z);
      pawn.userData.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(step*Math.PI*2+i*Math.PI)*.32;});
      pawn.userData.arms.forEach((arm,i)=>{arm.rotation.x=Math.sin(step*Math.PI*2+i*Math.PI)*-.22;});
      dirty = true;
      if (progress >= 1) {
        positionPawn(pawn,movement.index,movement.to); pawn.rotation.y = 0;
        [...pawn.userData.legs,...pawn.userData.arms].forEach(l=>{l.rotation.x=0;}); movement=null;
      }
    }
    if (dirty && (time-lastTime > 30 || !movement)) {
      renderer.render(scene,camera); dirty=false; lastTime=time;
      renderer.domElement.dataset.renderCount = String(Number(renderer.domElement.dataset.renderCount || 0) + 1);
      renderer.domElement.dataset.drawCalls = String(renderer.info.render.calls);
      renderer.domElement.dataset.triangles = String(renderer.info.render.triangles);
    }
    if (movement) frame=requestAnimationFrame(tick);
  }
  function resetCamera() {
    const narrow = host.clientWidth < 580;
    camera.position.set(narrow ? 12.2 : 11.5, narrow ? 17 : 16, narrow ? 15.1 : 14);
    controls.target.set(0,0,0); controls.update(); invalidate();
  }
  observer = new ResizeObserver(() => {
    const width=host.clientWidth,height=host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height); camera.aspect=width/height;
    // A vertical field of view fits the entire board on narrow panes too.
    camera.fov = width / height < 1 ? 42 : 35; camera.updateProjectionMatrix(); invalidate();
  });
  observer.observe(host);
  controls.addEventListener("change",invalidate);
  let pointerStart=null;
  const down=e=>{pointerStart={x:e.clientX,y:e.clientY};};
  const up=e=>{
    if(!pointerStart || Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>7)return;
    const rect=renderer.domElement.getBoundingClientRect(), ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);
    const hit=ray.intersectObjects(hitTiles)[0]; if(hit)onSelect(hit.object.userData.tile);
  };
  const contextLost=e=>{e.preventDefault();onError("3D 顯示已暫停。可切換 2D 棋盤繼續同一局，存檔不受影響。");};
  listeners.push(["pointerdown", down], ["pointerup", up], ["webglcontextlost", contextLost]);
  listeners.forEach(([type, handler]) => renderer.domElement.addEventListener(type, handler));
  resetCamera(); invalidate(); onReady();
  return {
    update(game,{animate=true,speed=1}={}) {
      if(disposed)return;
      if (!current || current.players.length !== game.players.length || current.players.some((p,i)=>p.character!==game.players[i].character)) {
        pawns.forEach(p=>scene.remove(p)); pawns.length=0;
        game.players.forEach(p=>pawns.push(character(p.character,p.color)));
      }
      current=game;
      game.players.forEach((p,i)=>{pawns[i].visible=!p.bankrupt; if(!movement || movement.index!==i)positionPawn(pawns[i],i,p.position);});
      BOARD.forEach(t=>{
        const deed=game.properties[t.id], owner=game.players.find(p=>p.id===deed?.owner);
        deeds[t.id].material=mat(owner?.color||t.color);
        buildings[t.id].visible=Boolean(deed?.level);
        buildings[t.id].scale.y=.25*(deed?.level||1);
        if(owner)buildings[t.id].material=mat(owner.color);
      });
      const m=game.movement;
      if(m && prevMovementRevision!==m.revision && animate && !reducedMotion && !game.players.find(p=>p.id===m.playerId)?.bankrupt) {
        movement={...m,index:game.players.findIndex(p=>p.id===m.playerId),start:performance.now(),duration:Math.max(350,m.steps*130)/speed};
      }
      prevMovementRevision=m?.revision;
      const p=tilePosition(game.players[game.turn].position);turnRing.position.set(p.x*TILE_SPACING,.309,p.z*TILE_SPACING);turnRing.visible=game.phase!=="finished";
      invalidate();
    },
    resetCamera,
    zoom(factor){camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();invalidate();},
    dispose,
  };
  } catch (error) {
    // A partially constructed scene must also release its GPU context.
    dispose();
    throw error;
  }
}
