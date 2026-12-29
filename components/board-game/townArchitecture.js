import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BOARD, tilePosition } from "../../lib/board-game/engine";

export const TOWN_PALETTE = { grass:"#70A96A", water:"#55B9D2", road:"#EAD8B6", roofs:["#D76C54","#368E98","#E5B34D","#586AAF"], prison:"#778491" };
export const TILE_SPACING = 1.3;

export function buildTown({ scene, box, ball, mesh, cylinder, text, geometries }) {
  const town=new THREE.Group(); town.name="EVON_ColouredTown";scene.add(town);
  const {grass,water,road,roofs,prison}=TOWN_PALETTE;
  box(town,"#28664e",0,-.3,0,12.15,.48,12.15);
  box(town,"#fcf6e7",0,-.035,0,12.12,.11,12.12);
  box(town,grass,0,.055,0,9.13,.13,9.13);
  box(town,road,0,.13,0,1.05,.025,8.5); box(town,road,0,.135,0,8.5,.025,.84);
  // Pavements separate the already-built shops from the player walking track.
  for(const s of [-1,1]) {box(town,road,s*4.1,.145,0,.75,.03,8.6);box(town,road,0,.145,s*4.1,8.6,.03,.75);}
  function roof(parent,color,y,w=.78,d=.65) {
    for(const side of [-1,1]) {const p=box(parent,color,side*w*.245,y,0,w*.58,.075,d+.10);p.rotation.z=-side*.43;}
    box(parent,"#a55543",0,y+.06,0,.06,.06,d+.11);
  }
  function house(parent,tile) {
    const home=new THREE.Group();home.name=`Shop_${tile.id}_${tile.name}`;parent.add(home);
    const p=tilePosition(tile.id),inside=.77;home.position.set(p.x*TILE_SPACING*inside,.16,p.z*TILE_SPACING*inside);
    home.rotation.y=p.z===4?0:p.x===-4?-Math.PI/2:p.z===-4?Math.PI:Math.PI/2;
    const h=.48+(tile.id%3)*.13,color=roofs[tile.district];
    box(home,"#ead8bb",0,.025,0,.92,.05,.86);
    box(home,tile.district%2?"#fff3cb":"#fff5e4",0,h/2,0,.75,h,.64);
    roof(home,color,h+.12);
    box(home,"#f2d9b0",0,.16,.345,.20,.32,.035);box(home,"#2c6878",0,.18,.365,.12,.24,.015);
    for(const s of [-1,1]) {box(home,"#fff9ed",s*.23,h*.53,.331,.22,.23,.035);box(home,"#3a8797",s*.23,h*.53,.355,.17,.18,.02);
      box(home,"#f2dfbd",s*.23,h*.53,.37,.014,.19,.012);box(home,"#f2dfbd",s*.23,h*.53,.37,.17,.014,.012);}
    if(tile.id%2) {for(let i=0;i<7;i++){const awn=box(home,i%2?"#fff4d8":color,-.30+i*.1,.33,.46,.10,.04,.24);awn.rotation.x=.18;box(home,i%2?"#fff4d8":color,-.30+i*.1,.275,.58,.10,.10,.025);}}
    else {box(home,"#b56c4f",.22,h+.23,-.12,.11,.30,.12);box(home,"#e6cfab",.22,h+.39,-.12,.15,.035,.15);}
    if(tile.id%3===0){box(home,"#3d7448",-.28,.12,.44,.16,.11,.15);ball(home,"#e7a34a",-.28,.21,.44,.08,.07,.08);}
    const sign=text(home,String(tile.id+1),0,h+.005,.36,.24,.11,"#ffffff",40);sign.rotation.x=0;
    box(home,color,0,h+.005,.343,.29,.14,.04);
  }
  BOARD.filter(t=>t.type==="property").forEach(t=>house(town,t));

  // Civic buildings occupy dedicated central plots; never obstruct pawn tiles.
  const jail=new THREE.Group();jail.name="Prison_With_Bars_And_Watchtowers";jail.position.set(-2.05,.16,1.70);town.add(jail);
  box(jail,"#d4d5c9",0,.035,0,2.13,.07,1.53);
  box(jail,prison,0,.40,0,1.82,.80,1.10);box(jail,"#536477",0,.84,0,1.98,.10,1.25);
  for(const side of [-1,1]) {
    box(jail,"#a5b1b1",side*.78,.70,0,.37,1.4,.48);box(jail,"#415467",side*.78,1.41,0,.47,.10,.57);
    box(jail,"#315363",side*.78,1.16,.255,.24,.25,.02);
    box(jail,"#ffce63",side*.78,1.23,.269,.19,.018,.015);
  }
  box(jail,"#273c49",0,.35,.57,.36,.67,.028);
  for(let i=-2;i<=2;i++)box(jail,"#c3ccd0",i*.062,.35,.60,.019,.64,.025);
  box(jail,"#dbe0d7",0,.52,.616,.31,.025,.024);
  for(const side of [-1,1]) {box(jail,"#263d48",side*.46,.49,.561,.30,.29,.018);
    for(let i=-1;i<=1;i++)box(jail,"#c5ceca",side*.46+i*.083,.49,.59,.018,.28,.025);}
  box(jail,"#253b4c",0,.99,.13,.86,.22,.16);
  const jailSign=text(jail,"監獄 JAIL",0,.99,.22,.80,.17,"#fff3cb",29);jailSign.rotation.x=0;
  for(let i=-4;i<=4;i++){box(jail,"#344d4d",i*.22,.27,.89,.025,.52,.025);}
  box(jail,"#344d4d",0,.40,.89,1.8,.025,.025);

  const bank=new THREE.Group();bank.name="Town_Bank";bank.position.set(2.03,.16,-1.96);bank.rotation.y=Math.PI*.08;town.add(bank);
  box(bank,"#f0e4ce",0,.42,0,1.74,.84,1.07);box(bank,"#c9aa74",0,.09,.61,1.96,.12,.49);
  box(bank,"#cfb77d",0,.92,0,1.93,.12,1.20);roof(bank,"#586AAF",1.12,1.94,1.14);
  for(const x of [-.64,-.24,.24,.64]){mesh(bank,cylinder(.063,.085,.71,12),"#fff2cf",x,.51,.60);box(bank,"#ddcbae",x,.12,.60,.19,.06,.20);}
  box(bank,"#31526a",0,.38,.544,.36,.65,.024);
  const bankSign=text(bank,"EVON BANK",0,.95,.63,1.15,.16,"#263d56",27);bankSign.rotation.x=0;

  const station=new THREE.Group();station.name="Police_Station";station.position.set(-2.12,.16,-1.85);town.add(station);
  box(station,"#f1e5c9",0,.39,0,1.53,.78,.99);box(station,"#3c7d8c",0,.85,0,1.65,.14,1.1);
  box(station,"#30556b",0,.38,.51,.30,.68,.03);
  for(const s of [-1,1])box(station,"#64bdd0",s*.45,.46,.51,.34,.33,.03);
  box(station,"#284957",0,1.05,.1,.95,.24,.13);
  const stationSign=text(station,"POLICE",0,1.05,.18,.84,.17,"#ffffff",35);stationSign.rotation.x=0;
  const siren=mesh(station,cylinder(.08,.10,.11,12),"#dc594a",.46,1.0,0);siren.castShadow=false;

  box(town,water,1.98,.16,1.94,2.28,.075,1.93);
  box(town,"#e0cb91",1.98,.23,1.94,2.44,.16,.49);
  for(const s of [-1,1]){box(town,"#aa7048",1.98,.50,1.94+s*.23,2.48,.065,.06);for(let i=0;i<5;i++)box(town,"#aa7048",.80+i*.59,.37,1.94+s*.23,.05,.33,.05);}
  for(let i=0;i<7;i++)box(town,"#a1dce1",1.21+(i%3)*.62,.204,1.31+Math.floor(i/3)*.52,.35,.009,.025);
  function tree(x,z,scale=1){mesh(town,cylinder(.055,.082,.50,8),"#906242",x,.39,z);ball(town,"#387749",x,.91,z,.30*scale,.43*scale,.30*scale);ball(town,"#85bc59",x-.08,1.03,z+.04,.22*scale,.29*scale,.21*scale);}
  [[-3.1,-2.8],[-.81,-2.8],[.85,-2.9],[3.1,-.90],[-3.12,-.25],[.83,.83],[3.1,2.9],[-.86,2.99],[-3.0,3.0],[.78,3.05]].forEach(p=>tree(...p));
  // Central fountain and a pair of park benches.
  mesh(town,cylinder(.58,.64,.10,24),"#cfba8c",0,.20,0);
  mesh(town,cylinder(.48,.50,.16,24),"#e8debf",0,.30,0);
  mesh(town,cylinder(.42,.42,.03,24),water,0,.40,0);
  mesh(town,cylinder(.07,.16,.45,16),"#eedfc0",0,.63,0);ball(town,water,0,.87,0,.085,.11,.085);
  for(const side of [-1,1]) {box(town,"#9e6540",side*1.01,.33,-.60,.65,.07,.24);box(town,"#9e6540",side*1.01,.52,-.71,.65,.32,.045);for(const dx of [-.23,.23])box(town,"#334d46",side*1.01+dx,.21,-.60,.05,.23,.17);}
  text(town,"EVON TOWN",0,.17,3.02,2.32,.48,"#2c674d",36);

  // Merge every static mesh by material, retaining the text/UV channels.
  // This keeps shops, window bars and bridge rails inexpensive on phones.
  town.updateMatrixWorld(true);const buckets=new Map(),originals=[];
  town.traverse(object=>{if(object.isMesh){const g=object.geometry.clone();g.applyMatrix4(object.matrixWorld);const flat=g.index?g.toNonIndexed():g;if(g.index)g.dispose();const bucket=buckets.get(object.material)||[];bucket.push(flat);buckets.set(object.material,bucket);originals.push(object);}});
  originals.forEach(o=>o.removeFromParent());let index=0;
  buckets.forEach((parts,material)=>{const geometry=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());geometries.set(`town-merged-${index++}`,geometry);const m=new THREE.Mesh(geometry,material);m.castShadow=true;m.receiveShadow=true;town.add(m);});
  return town;
}
