import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $=id=>document.getElementById(id);
const scene=new THREE.Scene();
scene.background=new THREE.Color('#c7dce2');scene.fog=new THREE.Fog('#c7dce2',55,125);
const camera=new THREE.PerspectiveCamera(38,1,.05,180);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
const pixelRatioLimit=()=>matchMedia('(pointer: coarse)').matches||innerWidth<=600?1:1.5;
renderer.setPixelRatio(Math.min(devicePixelRatio,pixelRatioLimit()));renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute('aria-label','3D 棋盤：左鍵選擇劍士或盾牌大雄，再點空棋格移動');renderer.domElement.tabIndex=0;
$('arena').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.075;controls.minDistance=7;controls.maxDistance=90;
controls.maxPolarAngle=Math.PI*.49;controls.minPolarAngle=.045;controls.target.set(0,2.6,0);
controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};controls.enablePan=true;
const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();
scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.32;room.dispose();pmrem.dispose();
scene.add(new THREE.HemisphereLight('#e4f2ff','#657f67',1.5));
const sun=new THREE.DirectionalLight('#fff1d7',2.8);sun.position.set(-9,19,10);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:65});sun.shadow.normalBias=.025;sun.shadow.bias=-.0001;scene.add(sun);
const fill=new THREE.DirectionalLight('#d4e9ff',.8);fill.position.set(8,7,-8);scene.add(fill);

const units=new Map(),nodes=new Map(),neighbors=new Map(),pickers=[];
const definitions={
  swordsman:{role:'劍士',spawn:'R1-C3',file:'assets/nobita-armored-swordsman.glb.gz'},
  shieldbearer:{role:'盾牌',spawn:'R1-C5',file:'assets/nobita-shieldbearer.glb.gz'}
};
const commandLabels={attack:'攻擊',defend:'防禦',charge:'儲能'},commandColors={attack:'#e8a571',defend:'#8dbfe0',charge:'#e3bd67'};
let sceneReady=false,layout,normalNobita=null,selectedUnitId='swordsman',selected=true,hoverId=null,viewTop=false,viewCharacter=false;
let lastTime=performance.now(),frameTimes=[],drawStats={},noticeTimer;
// Hidden EVONCHAT workspaces remain mounted. Pause their simulation and GPU
// loop, while preserving the selected units, route and commands for returning.
let parentActive=window.parent===window,pageHidden=false,animationFrame=null,frameCount=0,viewportWidth=0,viewportHeight=0;
const running=()=>parentActive&&!pageHidden&&!document.hidden&&innerWidth>0&&innerHeight>0;
function syncActivity(){
  const active=running();controls.enabled=active;
  if(!active){if(animationFrame!==null)cancelAnimationFrame(animationFrame);animationFrame=null;down=null;activePointers.clear();return}
  // Ignore elapsed wall time spent away instead of jumping units along a route.
  lastTime=performance.now();
  resize();
  if(animationFrame===null)animationFrame=requestAnimationFrame(tick);
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='evonchat:game-active'||typeof event.data.active!=='boolean')return;
  parentActive=event.data.active;syncActivity();
});
document.addEventListener('visibilitychange',syncActivity);
window.addEventListener('pagehide',()=>{pageHidden=true;syncActivity()});
window.addEventListener('pageshow',()=>{pageHidden=false;syncActivity()});
const activeUnit=()=>units.get(selectedUnitId);
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
const highlight=new THREE.Group(),routeGroup=new THREE.Group();scene.add(highlight,routeGroup);
const selectionRing=new THREE.Mesh(new THREE.RingGeometry(.36,.39,64),new THREE.MeshBasicMaterial({color:'#e3bd67',side:THREE.DoubleSide,transparent:true,opacity:.95}));selectionRing.rotation.x=-Math.PI/2;selectionRing.visible=false;scene.add(selectionRing);
const marker=new THREE.Mesh(new THREE.RingGeometry(.10,.145,32),new THREE.MeshBasicMaterial({color:'#fff0bd',side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);

function notice(text){clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').classList.add('is-visible');noticeTimer=setTimeout(()=>$('notice').classList.remove('is-visible'),2800)}
function label(id){if(id==='SW')return '左下高台';if(id==='NE')return '右上高台';const n=nodes.get(id);return n?`第 ${n.row} 行 · 第 ${n.column} 格`:id}
function setToolsOpen(open,restoreFocus=false){$('tools-drawer').hidden=!open;$('toggle-tools').setAttribute('aria-expanded',String(open));$('toggle-tools').title=open?'收起工具列':'展開工具列';if(restoreFocus)$('toggle-tools').focus()}
$('toggle-tools').onclick=()=>setToolsOpen($('tools-drawer').hidden);$('close-tools').onclick=()=>setToolsOpen(false,true);
$('hide-interface').onclick=()=>{setToolsOpen(false);$('hud').hidden=true;$('show-interface').hidden=false;$('notice').classList.remove('is-visible');$('show-interface').focus()};
$('show-interface').onclick=()=>{$('hud').hidden=false;$('show-interface').hidden=true;$('toggle-tools').focus()};
renderer.domElement.addEventListener('pointerdown',()=>setToolsOpen(false));

function cameraView(top=false){viewCharacter=false;viewTop=top;controls.minDistance=7;controls.target.set(0,top?2.58:2.0,0);const fit=Math.max(1,(top?1.02:.95)/camera.aspect);camera.position.copy(controls.target).add(new THREE.Vector3(top?0:9,top?20.42:15,top?.15:18).multiplyScalar(fit));controls.update();$('camera-default').classList.toggle('active',!top);$('camera-top').classList.toggle('active',top)}
function cameraCharacter(){const u=activeUnit();if(!u)return;viewCharacter=true;controls.minDistance=1.9;controls.target.copy(u.group.position).add(new THREE.Vector3(0,.82,0));const fit=Math.max(1,.7/camera.aspect);camera.position.copy(controls.target).add(new THREE.Vector3(2.4,1.1,3.3).multiplyScalar(fit));controls.update();$('camera-default').classList.remove('active');$('camera-top').classList.remove('active')}
function resize(){
  const width=innerWidth,height=innerHeight;
  if(width<=0||height<=0)return false;
  // Do not reset an orbit/zoom merely because a workspace becomes active again.
  if(width===viewportWidth&&height===viewportHeight)return true;
  viewportWidth=width;viewportHeight=height;
  renderer.setPixelRatio(Math.min(devicePixelRatio,pixelRatioLimit()));
  renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();
  if(viewCharacter)cameraCharacter();else cameraView(viewTop);
  return true;
}
window.addEventListener('resize',syncActivity);resize();cameraView();
$('camera-default').onclick=()=>cameraView();$('camera-top').onclick=()=>cameraView(true);$('camera-character').onclick=()=>{cameraCharacter();setToolsOpen(false)};

function syncHud(){
  const u=activeUnit();$('select-nobita').setAttribute('aria-pressed',String(selected));
  $('selection-status').textContent=selected?'已選取 · 點格移動':'點一下選取';
  for(const key of Object.keys(commandLabels)){const b=$('action-'+key);b.disabled=!sceneReady||!selected||!u;b.setAttribute('aria-pressed',String(u?.command===key))}
  if(!u)return;
  $('position').textContent=label(u.currentId);document.querySelector('.hero-name > span').textContent=u.role;
  $('character-variant').value=u.id;$('hp-value').textContent=`${u.health} / 5`;$('healthbar').setAttribute('aria-valuenow',String(u.health));
  $('healthbar').setAttribute('aria-label',`${u.role}大雄生命值`);
  document.querySelectorAll('.hp-segment').forEach((cell,i)=>cell.classList.toggle('filled',i<u.health));
  selectionRing.material.color.set(u.command?commandColors[u.command]:'#e3bd67');
}
function setSelected(value){selected=value;syncHud();if(!value){hoverId=null;updateHighlight()}notice(value?'左鍵點空棋格，移動目前角色':'左鍵點劍士或盾牌大雄，開始移動')}
function selectUnit(id){if(!units.has(id))return;selectedUnitId=id;selected=true;syncHud();showRoute();if(viewCharacter)cameraCharacter();notice(`已選取${activeUnit().role}大雄 · 點空棋格移動`)}
$('select-nobita').onclick=()=>setSelected(!selected);$('character-variant').onchange=e=>selectUnit(e.target.value);
for(const key of Object.keys(commandLabels))$('action-'+key).onclick=()=>{const u=activeUnit();if(!sceneReady||!selected||!u)return;u.command=u.command===key?null:key;syncHud();const text=u.command?`${u.role}大雄：已選擇${commandLabels[u.command]}指令`:'已取消指令';$('action-status').textContent=text;notice(text)};
syncHud();
window.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('tools-drawer').hidden){setToolsOpen(false,true);return}setSelected(false)});

function buildNodes(data){
  for(const source of [...data.cells,...data.stands]){const n={...source,point:new THREE.Vector3(...source.position),isStand:!source.row};nodes.set(n.id,n);const geo=n.isStand?new THREE.BoxGeometry(1.46,.035,1.38):new THREE.CylinderGeometry(n.radius||.741,n.radius||.741,.035,6);const p=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({visible:false}));p.position.copy(n.point);p.position.y+=.005;p.userData.nodeId=n.id;scene.add(p);pickers.push(p)}
  for(const a of data.cells)neighbors.set(a.id,data.cells.filter(b=>b.id!==a.id&&Math.hypot(a.position[0]-b.position[0],a.position[2]-b.position[2])<1.56).map(b=>b.id));
  scene.updateMatrixWorld(true);
}
function occupiedByOthers(except){const blocked=new Set();for(const u of units.values()){if(u.id===except)continue;blocked.add(u.currentId);if(u.segment)blocked.add(u.segment.id);if(u.destination)blocked.add(u.destination)}return blocked}
function pathBetween(from,to,blocked){if(from===to)return[];if(blocked.has(to))return null;const queue=[from],previous=new Map([[from,null]]);for(let i=0;i<queue.length;i++){for(const next of neighbors.get(queue[i])||[]){if(previous.has(next)||blocked.has(next))continue;previous.set(next,queue[i]);if(next===to){const path=[];let at=to;while(at!==from){path.unshift(at);at=previous.get(at)}return path}queue.push(next)}}return null}
function clearGroup(g){while(g.children.length){const c=g.children[0];g.remove(c);c.geometry?.dispose();c.material?.dispose()}}
function makeOutline(node,color){const pts=[];for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;pts.push(new THREE.Vector3(node.point.x+.707*Math.cos(a),node.point.y+.024,node.point.z+.707*Math.sin(a)))}return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color,transparent:true,opacity:.98}))}
function updateHighlight(){clearGroup(highlight);const node=nodes.get(hoverId);if(node&&!node.isStand&&selected){const occupied=occupiedByOthers(selectedUnitId).has(hoverId);highlight.add(makeOutline(node,occupied?'#c87962':'#f6e2a2'))}}
function showRoute(){clearGroup(routeGroup);marker.visible=false;const u=activeUnit();if(!u)return;const ids=[...(u.segment?[u.segment.id]:[]),...u.route];for(const id of ids){const n=nodes.get(id);const dot=new THREE.Mesh(new THREE.CircleGeometry(.045,16),new THREE.MeshBasicMaterial({color:'#f9dfa4',side:THREE.DoubleSide}));dot.rotation.x=-Math.PI/2;dot.position.copy(n.point);dot.position.y+=.025;routeGroup.add(dot)}const dest=nodes.get(u.destination);if(dest){marker.position.copy(dest.point);marker.position.y+=.027;marker.visible=true;routeGroup.add(makeOutline(dest,'#f2cf73'))}}
function beginNext(u){
  if(!u.destination||u.destination===u.currentId){u.segment=null;u.route=[];u.destination=null;if(u.id===selectedUnitId){syncHud();showRoute();notice(`已到達${label(u.currentId)}`)}return}
  const path=pathBetween(u.currentId,u.destination,occupiedByOthers(u.id));
  if(!path?.length){u.segment=null;u.route=[];u.destination=null;if(u.id===selectedUnitId){showRoute();notice('路徑被另一名角色佔用，請選擇其他棋格')}return}
  const id=path.shift(),from=u.group.position.clone(),to=nodes.get(id).point.clone();u.route=path;u.segment={id,from,to,time:0,duration:Math.max(.33,from.distanceTo(to)/2.4)};if(u.id===selectedUnitId)showRoute();
}
function requestMove(id){const u=activeUnit();if(!sceneReady||!selected||!u||!nodes.has(id))return;if(nodes.get(id).isStand){notice('高台留給普通大雄；戰鬥角色請選棋盤內的格子');return}if(occupiedByOthers(u.id).has(id)){notice('這格已有角色或已被預約，請選空格');return}if(!u.segment&&id===u.currentId){notice(`${u.role}大雄已在${label(id)}`);return}u.destination=id;u.moveCount++;notice(`${u.role}大雄移動至${label(id)}`);if(!u.segment)beginNext(u);else showRoute()}
$('reset-position').onclick=()=>{const u=activeUnit();if(!u)return;if(occupiedByOthers(u.id).has(u.spawn)){notice('起始棋格已有角色，請先移開');return}u.segment=null;u.route=[];u.destination=null;u.currentId=u.spawn;u.group.position.copy(nodes.get(u.spawn).point);u.group.rotation.y=.35;selected=true;syncHud();showRoute();notice(`${u.role}大雄已返回起始棋格`)};

function setRay(e){const r=renderer.domElement.getBoundingClientRect();if(!running()||r.width<=0||r.height<=0)return false;pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);return true}
function hitAt(e){if(!setRay(e))return null;const grid=raycaster.intersectObjects(pickers,false)[0];let best=grid?{id:grid.object.userData.nodeId,distance:grid.distance}:null;const characters=[...units.values()].map(u=>({id:u.id,group:u.group}));if(normalNobita)characters.push({id:'original',group:normalNobita});for(const c of characters){const box=new THREE.Box3(new THREE.Vector3(-.37,0,-.37),new THREE.Vector3(.37,1.65,.37)).translate(c.group.position);const hit=raycaster.ray.intersectBox(box,new THREE.Vector3());if(hit){const distance=hit.distanceTo(raycaster.ray.origin);if(!best||distance<best.distance)best={unit:c.id,distance}}}return best}
let down=null;const activePointers=new Set();
renderer.domElement.addEventListener('pointerdown',e=>{activePointers.add(e.pointerId);if(activePointers.size>1){down=null;return}if(e.button===0)down={x:e.clientX,y:e.clientY,id:e.pointerId}});
renderer.domElement.addEventListener('pointercancel',e=>{activePointers.delete(e.pointerId);down=null});
renderer.domElement.addEventListener('pointerup',e=>{activePointers.delete(e.pointerId);const d=down;down=null;if(!sceneReady||!d||d.dragged||e.button!==0||d.id!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6)return;const hit=hitAt(e);if(hit?.unit==='original'){notice('普通大雄留在高台；點劍士或盾牌大雄選擇戰鬥角色');return}if(hit?.unit){selectUnit(hit.unit);return}if(hit?.id)requestMove(hit.id)});
renderer.domElement.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down.dragged=true;if(!sceneReady||e.buttons)return;const hit=hitAt(e);renderer.domElement.style.cursor=hit?'pointer':'grab';const id=hit?.id||null;if(id!==hoverId){hoverId=id;updateHighlight()}});
renderer.domElement.addEventListener('pointerleave',()=>{hoverId=null;updateHighlight()});

const loader=new GLTFLoader();
function prepareCharacter(gltf,name,point){const group=new THREE.Group();group.name=name;gltf.scene.scale.setScalar(1.55);group.add(gltf.scene);group.position.copy(point);group.rotation.y=.35;gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;for(const mat of(Array.isArray(o.material)?o.material:[o.material]))mat.envMapIntensity=/sword|blade|guard|shield|armor/i.test(o.name)?.75:.28}});scene.add(group);return group}
async function load(){try{
  const response=await fetch('assets/arena-layout.json');if(!response.ok)throw new Error('棋格資料載入失敗');layout=await response.json();buildNodes(layout);
  // Fetch exposes decoded bytes, while Content-Length describes gzip transport.
  // Track the verified GLB sizes so percentages remain accurate under gzip.
  const modelSizes={'浮島':90462956,'普通大雄':12705764,'盔甲劍士':14902152,'盾牌大雄':12807356};
  const downloads=new Map(Object.entries(modelSizes).map(([name,total])=>[name,{loaded:0,total}]));
  const progress=name=>e=>{
    downloads.set(name,{loaded:Math.min(e.loaded,modelSizes[name]),total:modelSizes[name]});
    const parts=[...downloads.values()],loaded=parts.reduce((sum,item)=>sum+item.loaded,0),total=parts.reduce((sum,item)=>sum+item.total,0);
    // One model reaching 100% does not mean the remaining models are ready.
    $('load-detail').textContent=parts.length===4&&parts.every(item=>item.total>0)
      ?`載入模型 ${Math.min(99,Math.floor(loaded/total*100))}%`
      :`載入模型 ${(loaded/1048576).toFixed(1)} MB`;
  };
  const results=await Promise.allSettled([loader.loadAsync('assets/arena-four-row-v2.glb.gz',progress('浮島')),loader.loadAsync('assets/nobita-proportion-v2.glb.gz',progress('普通大雄')),loader.loadAsync(definitions.swordsman.file,progress('盔甲劍士')),loader.loadAsync(definitions.shieldbearer.file,progress('盾牌大雄'))]);
  if(results[0].status!=='fulfilled')throw results[0].reason;
  const arena=results[0].value.scene;arena.name='Arena_Four_Row_V2';scene.add(arena);arena.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;o.castShadow=true;for(const mat of(Array.isArray(o.material)?o.material:[o.material])){mat.envMapIntensity=.35;if(mat.transparent){o.castShadow=false;mat.depthWrite=false}}});
  const issues=[];
  if(results[1].status==='fulfilled')normalNobita=prepareCharacter(results[1].value,'Normal_Nobita_On_Stand',nodes.get('SW').point);else issues.push('普通大雄');
  for(const [index,id] of [[2,'swordsman'],[3,'shieldbearer']]){if(results[index].status==='fulfilled'){const def=definitions[id],group=prepareCharacter(results[index].value,'Battle_'+id,nodes.get(def.spawn).point);units.set(id,{id,...def,group,currentId:def.spawn,segment:null,route:[],destination:null,command:null,health:5,moveCount:0})}else issues.push(definitions[id].role+'大雄')}
  for(const option of $('character-variant').options)option.disabled=!units.has(option.value);
  if(!units.size)throw new Error('戰鬥角色未能載入，地圖已保留；請重新載入');
  if(!units.has(selectedUnitId))selectedUnitId=units.keys().next().value;
  sceneReady=true;syncHud();$('loading').style.display='none';scene.updateMatrixWorld(true);
  notice('普通大雄留在高台；左鍵選劍士或盾牌大雄移動');
  if(issues.length){const warning=document.createElement('p');warning.className='load-warning';warning.setAttribute('role','alert');warning.textContent=`未能載入：${issues.join('、')}。其他角色仍可操作，請重新整理重試。`;$('tools-drawer').append(warning);setToolsOpen(true);notice(warning.textContent)}
}catch(error){console.error(error);$('loading').classList.add('error');$('loading').querySelector('strong').textContent='模型載入未完成';$('load-detail').textContent=error.message;const b=document.createElement('button');b.className='retry';b.textContent='重新載入';b.onclick=()=>location.reload();$('loading').append(b)}}
load();

function tick(now){animationFrame=null;if(!running())return;const dt=Math.min((now-lastTime)/1000,.05);if(sceneReady){frameTimes.push(now-lastTime);if(frameTimes.length>120)frameTimes.shift()}lastTime=now;
  for(const u of units.values()){const s=u.segment;if(!s)continue;s.time+=dt;const t=Math.min(s.time/s.duration,1);u.group.position.lerpVectors(s.from,s.to,t);const delta=s.to.clone().sub(s.from),desired=Math.atan2(delta.x,delta.z);u.group.rotation.y+=Math.atan2(Math.sin(desired-u.group.rotation.y),Math.cos(desired-u.group.rotation.y))*Math.min(1,dt*12);if(t===1){u.currentId=s.id;u.group.position.copy(s.to);u.segment=null;if(u.id===selectedUnitId)syncHud();beginNext(u)}}
  const u=activeUnit();selectionRing.visible=!!u&&selected;if(u){selectionRing.position.copy(u.group.position);selectionRing.position.y+=.026;if(viewCharacter){const follow=u.group.position.clone().add(new THREE.Vector3(0,.82,0));camera.position.add(follow.clone().sub(controls.target));controls.target.copy(follow)}}
  controls.update();renderer.render(scene,camera);frameCount++;if(sceneReady)drawStats={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};animationFrame=requestAnimationFrame(tick);
}syncActivity();

function screenPoint(point){const p=point.clone().project(camera);return{x:(p.x+1)/2*innerWidth,y:(-p.y+1)/2*innerHeight}}
window.arenaQA={
  state:()=>{const u=activeUnit();return{ready:sceneReady,active:running(),frameCount,viewport:{width:viewportWidth,height:viewportHeight,aspect:camera.aspect,pixelRatio:renderer.getPixelRatio()},currentId:u?.currentId,moving:!!u?.segment,selected,selectedUnitId,position:u?.group.position.toArray(),target:u?.destination,moveCount:u?.moveCount,renderer:drawStats,meanFrameMs:frameTimes.reduce((a,b)=>a+b,0)/(frameTimes.length||1),cellCount:layout?.cells.length,standCount:layout?.stands.length,three:THREE.REVISION,combatCommand:u?.command,health:u?.health,maxHealth:5,variant:selectedUnitId,characterView:viewCharacter,normalPosition:normalNobita?.position.toArray(),units:[...units.values()].map(c=>({id:c.id,role:c.role,currentId:c.currentId,moving:!!c.segment,destination:c.destination,position:c.group.position.toArray(),command:c.command}))}},
  project:id=>nodes.has(id)?screenPoint(nodes.get(id).point):null,
  characterPoint:()=>activeUnit()?screenPoint(activeUnit().group.position.clone().add(new THREE.Vector3(0,.85,0))):null,
  unitPoint:id=>{const group=id==='original'?normalNobita:units.get(id)?.group;return group?screenPoint(group.position.clone().add(new THREE.Vector3(0,.85,0))):null},
  nodes:()=>[...nodes.values()].map(n=>({id:n.id,position:n.point.toArray(),neighbors:neighbors.get(n.id)}))
};
