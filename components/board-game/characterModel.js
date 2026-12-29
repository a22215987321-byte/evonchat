import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createMaleCharacterModel } from "./maleCharacterModel";

// Geometry is shared by the board and the close-up viewer. No portrait planes.
// Each animated limb is merged by material so the extra detail does not turn
// into hundreds of mobile draw calls. All resources belong to the scene owner.
export function createCharacterModel(kind, resources) {
  if (kind === "male") return createMaleCharacterModel(resources);
  const { materials, geometries, textures } = resources;
  const detailed = resources.detail !== "board";
  const female = kind === "female", prefix = `character:${kind}:${detailed ? "studio" : "board"}:`;
  let serial = 0;
  function geometry(key, build) {
    key = prefix + key;
    if (!geometries.has(key)) geometries.set(key, build());
    return geometries.get(key);
  }
  function material(color, fabric = false, gloss = false) {
    const key = `character-material:${color}:${fabric}:${gloss}`;
    if (!materials.has(key)) {
      const m = new THREE.MeshStandardMaterial({ color, roughness: gloss ? .22 : fabric ? .93 : .66 });
      if (fabric) {
        let texture = materials.get("character-knit-map");
        if (!texture) {
          const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128;
          const ctx = canvas.getContext("2d"); ctx.fillStyle = "#909090"; ctx.fillRect(0, 0, 128, 128);
          ctx.lineWidth = 1.8;
          for (let y = -8; y < 136; y += 8) for (let x = 0; x < 128; x += 8) {
            ctx.strokeStyle = "#b8b8b8"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y + 6); ctx.lineTo(x + 8, y); ctx.stroke();
            ctx.strokeStyle = "#656565"; ctx.beginPath(); ctx.moveTo(x + 4, y + 2); ctx.lineTo(x + 4, y + 7); ctx.stroke();
          }
          texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(3, 3);
          textures.add(texture); materials.set("character-knit-map", texture);
        }
        m.bumpMap = texture; m.bumpScale = .008;
      }
      materials.set(key, m);
    }
    return materials.get(key);
  }
  const skin = material("#f5c5a1"), innerEar = material("#d99e80");
  const hair = material(female ? "#d87529" : "#232124");
  const hairLight = material(female ? "#e68a37" : "#302e31");
  const shirt = material(female ? "#243454" : "#42b9aa", true);
  const rib = material(female ? "#1c2947" : "#a4e1d1", female);
  const charcoal = material("#393b42", true), boot = material("#27292e"), sole = material("#212328");
  function add(parent, geo, mat, pos = [0,0,0], scale = [1,1,1]) {
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(...pos); mesh.scale.set(...scale);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  const sphere = geometry("sphere", () => new THREE.SphereGeometry(1, detailed ? 24 : 16, detailed ? 18 : 12));
  const rounded = geometry("rounded", () => new RoundedBoxGeometry(1, 1, 1, detailed ? 3 : 2, .16));
  const ball = (p,m,x,y,z,a,b,c) => add(p,sphere,m,[x,y,z],[a,b,c]);
  const box = (p,m,x,y,z,a,b,c) => add(p,rounded,m,[x,y,z],[a,b,c]);
  function tube(parent, points, radius, mat, segments = 18) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return add(parent, geometry(`tube${serial++}`, () => new THREE.TubeGeometry(curve, segments, radius, 6, false)), mat);
  }
  function ring(parent, y, rx, rz, thickness, mat, count = 0) {
    const torus = geometry(`torus:${rx}:${rz}:${thickness}`, () => {
      const g = new THREE.TorusGeometry(rx, thickness, 8, 40); g.rotateX(Math.PI / 2); g.scale(1, 1, rz / rx); return g;
    });
    add(parent, torus, mat, [0,y,0]);
    for (let i=0;i<count;i++) { const a=i/count*Math.PI*2; box(parent,mat,Math.cos(a)*rx,y,Math.sin(a)*rz,.017,thickness*2.1,.021); }
  }
  function lathe(parent, profile, mat, depth = 1) {
    const g = geometry(`lathe${serial++}`, () => new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),40));
    return add(parent,g,mat,[0,0,0],[1,1,depth]);
  }
  // Tapered swept hair locks, rather than stretched spheres: a shaped strand
  // narrows to a pointed tip, with a central ridge and two subtle sculpt lines.
  function lock(parent, points, width, depth, mat, groove = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const g = geometry(`lock${serial++}`, () => {
      const vertices=[],uv=[],indices=[],rings=detailed?20:14,sides=detailed?10:8;
      for(let i=0;i<=rings;i++) {
        const t=i/rings,center=curve.getPoint(t),tangent=curve.getTangent(t);
        const across=new THREE.Vector3(0,0,1).cross(tangent).normalize();
        if(across.length()<.1) across.set(1,0,0);
        const normal=new THREE.Vector3().crossVectors(tangent,across).normalize();
        const taper=Math.pow(Math.sin(Math.PI*(.12+.88*t)),.62)*(.95-.28*t)+.009;
        for(let j=0;j<=sides;j++) {
          const a=j/sides*Math.PI*2;
          const v=center.clone().addScaledVector(across,Math.cos(a)*width*taper).addScaledVector(normal,Math.sin(a)*depth*taper);
          vertices.push(v.x,v.y,v.z);uv.push(j/sides,t);
          if(i<rings&&j<sides){const n=i*(sides+1)+j;indices.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);}
        }
      }
      const mesh=new THREE.BufferGeometry();mesh.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));mesh.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));mesh.setIndex(indices);mesh.computeVertexNormals();return mesh;
    });
    add(parent,g,mat);
    if(groove) tube(parent,[.2,.4,.65,.83].map(t=>{const p=curve.getPoint(t);return [p.x+.025,p.y,p.z+depth*.85];}),.0045,hairLight,12);
  }
  function mergePart(part) {
    part.updateMatrixWorld(true);
    const buckets=new Map(), originals=[];
    part.traverse(child=>{if(child.isMesh){const array=buckets.get(child.material)||[];const g=child.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().copy(part.matrixWorld).invert().multiply(child.matrixWorld));array.push(g.index?g.toNonIndexed():g);if(g.index)g.dispose();buckets.set(child.material,array);originals.push(child);}});
    originals.forEach(mesh=>mesh.removeFromParent());
    let i=0;
    buckets.forEach((geos,mat)=>{const combined=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());
      const key=`${prefix}merged:${part.name}:${i++}`; if(geometries.has(key)){combined.dispose();add(part,geometries.get(key),mat);}else{geometries.set(key,combined);add(part,combined,mat);}});
  }
  const root=new THREE.Group();root.name=female?"EVON_Female_OrangeHair_NoHat":"EVON_Male_TealTee_NoBackpack";
  const torso=new THREE.Group();torso.name="torso";root.add(torso);
  // Both designs have the large reference head and compact full-length body.
  lathe(torso,[[0,1.08],[.33,1.08],[.41,1.12],[.43,1.22],[.40,1.45],[.36,1.65],[.28,1.78],[.16,1.80],[0,1.80]],shirt,.68);
  ring(torso,1.12,.38,.265,.046,female?rib:shirt,female?36:0);
  ball(torso,skin,0,1.87,0,.14,.20,.13);
  ring(torso,1.80,.17,.15,.043,rib,female?24:0);
  if(female) {
    const skirt=geometry("pleated-skirt",()=>{
      const v=[],uv=[],idx=[],sides=96;
      for(let y=0;y<4;y++)for(let i=0;i<=sides;i++){
        const a=i/sides*Math.PI*2,r=(.43-y*.042)+(Math.cos(a*12)*.038)*(1-y*.21);
        v.push(Math.cos(a)*r,.76+y*.105,Math.sin(a)*r*.69);uv.push(i/sides,y/3);
        if(y<3&&i<sides){const n=y*(sides+1)+i;idx.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);}
      }
      const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(v,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
    });add(torso,skirt,charcoal);
  } else {
    box(torso,charcoal,0,.99,0,.69,.25,.36);
  }
  const legs=[],arms=[];
  [-1,1].forEach(side=>{
    const leg=new THREE.Group();leg.name=`leg${side}`;leg.position.set(side*.19,.92,0);root.add(leg);legs.push(leg);
    ball(leg,female?skin:charcoal,0,-.19,0,.158,.29,.17);
    ball(leg,female?charcoal:charcoal,0,-.45,.005,.148,.27,.162);
    if(female) {
      box(leg,sole,0,-.81,.085,.34,.14,.51);
      ball(leg,boot,0,-.68,.10,.17,.16,.235);
      box(leg,boot,0,-.57,-.005,.32,.28,.32);
      ring(leg,-.45,.153,.157,.025,boot);
      tube(leg,[[-.14,-.66,.16],[0,-.61,.24],[.14,-.66,.16]],.007,material("#44454a"));
      for(let k=0;k<4;k++)box(leg,sole,0,-.895,-.09+k*.11,.31,.045,.049);
    } else {
      box(leg,material("#eee7d8"),0,-.80,.08,.34,.12,.51);
      ball(leg,material("#238f8e"),0,-.70,.03,.17,.15,.23);
      ball(leg,material("#f5eee0"),0,-.71,.18,.16,.105,.15);
      for(let j=0;j<3;j++)box(leg,material("#e6decb"),0,-.615+j*.024,.06-j*.052,.24,.035,.058);
      box(leg,material("#cfc9bd"),0,-.856,.105,.31,.02,.46);
      // The trousers sit over the sneaker collar, rather than exposed shins.
      ball(leg,charcoal,0,-.50,-.01,.16,.15,.17);
    }
    const arm=new THREE.Group();arm.name=`arm${side}`;arm.position.set(side*.35,1.66,0);arm.rotation.z=side*.22;root.add(arm);arms.push(arm);
    ball(arm,shirt,side*.05,female?-.18:-.135,0,female?.205:.185,female?.34:.19,.20);
    if(female){ball(arm,shirt,side*.055,-.39,.005,.18,.16,.18);box(arm,rib,side*.055,-.48,.005,.28,.105,.29);
      for(let i=0;i<9;i++){const a=i/9*Math.PI*2;box(arm,rib,side*.055+Math.cos(a)*.134,-.48,Math.sin(a)*.138,.022,.11,.025);}}
    else {box(arm,rib,side*.04,-.295,0,.32,.067,.31);ball(arm,skin,side*.055,-.40,.006,.124,.19,.13);}
    const handY=female?-.66:-.62;
    ball(arm,skin,side*.055,handY,0,.14,.17,.09);
    for(let f=0;f<4;f++)ball(arm,skin,side*.055+(f-1.5)*.053,handY-.105,.015,.039,.081-(f===3?.015:0),.064);
    const thumb=ball(arm,skin,side*-.071,handY-.013,.045,.054,.105,.065);thumb.rotation.z=-side*.38;
  });
  const head=new THREE.Group();head.name="head";head.position.y=2.33;root.add(head);
  // A broad rounded face with a flatter front, cheek volume and a tapered chin.
  const face=geometry("face",()=>{
    const g=new THREE.SphereGeometry(1,40,30),a=g.attributes.position;
    for(let i=0;i<a.count;i++){let x=a.getX(i),y=a.getY(i),z=a.getZ(i);const lower=y<-.2?1+(y+.2)*.19:1;
      a.setXYZ(i,x*.57*lower,y*.55,z>=0?Math.pow(z,.60)*.435:z*.43);}
    g.computeVertexNormals();return g;
  });add(head,face,skin);
  [-1,1].forEach(side=>{
    ball(head,skin,side*.555,-.12,-.025,.108,.145,.105);ball(head,innerEar,side*.598,-.12,.03,.042,.078,.025);
    const eyes=new THREE.Group();eyes.position.set(side*.235,-.06,.414);eyes.rotation.y=side*.105;head.add(eyes);
    box(eyes,material("#30241e"),0,.019,-.012,.275,.303,.045);
    box(eyes,material("#fffaf3"),0,-.012,.016,.249,.268,.025);
    box(eyes,material(female?"#344d5e":"#292627",false,true),-side*.014,.007,.037,.151,.235,.027);
    ball(eyes,material("#131b22",false,true),-side*.014,.045,.054,.055,.093,.012);
    ball(eyes,material(female?"#607e90":"#403b38"),-side*.014,-.073,.054,.052,.036,.009);
    ball(eyes,material("#ffffff",false,true),-side*.042,.081,.066,.034,.038,.01);
    tube(eyes,[[-.118,.148,.027],[0,.161,.043],[.115,.143,.027]],.015,material("#30241e"));
    if(female)tube(eyes,[[side*.11,.11,.024],[side*.137,.147,.024]],.009,material("#30241e"),6);
    tube(head,[[side*.11,.24,.367],[side*.23,.256,.397],[side*.34,.24,.36]],female?.021:.028,material(female?"#854720":"#292321"));
  });
  ball(head,skin,0,-.193,.443,.039,.037,.036);
  tube(head,[[-.074,-.313,.370],[0,-.315,.39],[.074,-.313,.370]],.012,material("#53301f"));
  // Hair cap only at the back/crown, leaving the complete face visible.
  const cap=geometry("hair-cap",()=>{
    const g=new THREE.SphereGeometry(1,36,24,0,Math.PI*2,0,Math.PI*.71),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const phi=Math.atan2(p.getZ(i),p.getX(i)),theta=Math.acos(Math.max(-1,Math.min(1,p.getY(i))));
      const end=2.25-.99*Math.pow(Math.max(0,Math.sin(phi)),3),t=theta/(Math.PI*.71)*end;
      p.setXYZ(i,.598*Math.sin(t)*Math.cos(phi),.591*Math.cos(t)+.045,.464*Math.sin(t)*Math.sin(phi)-.035);}
    g.computeVertexNormals();return g;
  }); add(head,cap,hair);
  const fringe=female?[
    [[.12,.59,.06],[-.23,.48,.39],[-.49,.05,.30]],
    [[.15,.59,.08],[-.05,.47,.50],[-.36,.08,.43]],
    [[.18,.58,.10],[.12,.40,.55],[-.08,.13,.47]],
    [[.22,.56,.08],[.37,.36,.48],[.48,.12,.34]],
    [[.30,.49,.0],[.53,.21,.32],[.57,-.18,.19]],
  ]:[
    [[.32,.54,-.01],[.0,.55,.34],[-.55,.13,.20]],
    [[.37,.53,.04],[.1,.45,.51],[-.46,-.01,.40]],
    [[.39,.46,.12],[.24,.36,.54],[-.18,.08,.49]],
    [[.39,.43,.14],[.40,.29,.49],[.21,.12,.47]],
    [[.41,.42,.03],[.55,.20,.29],[.53,-.18,.20]],
  ];
  fringe.forEach((points,i)=>lock(head,points,female?.148:.17,.073,i%2?hairLight:hair,true));
  [-1,1].forEach(side=>{
    if(female) {
      for(let i=0;i<4;i++)lock(head,[[side*(.44-i*.065),.38,-.20-i*.05],[side*(.55-i*.025),-.30,-.15-i*.07],[side*(.50-i*.03),-.92-i*.065,.08-i*.065],[side*(.65-i*.12),-1.19-i*.035,.10-i*.07]],.105,.08,i%2?hairLight:hair,i<2);
      lock(head,[[side*.48,.23,.24],[side*.52,-.24,.27],[side*.46,-.66,.25],[side*.32,-.83,.31]],.083,.048,hairLight,true);
    } else {
      lock(head,[[side*.45,.30,.06],[side*.54,.01,.16],[side*.48,-.31,.17]],.10,.07,hair,true);
      for(let i=0;i<3;i++)lock(head,[[side*.26,.53,-.20],[side*(.50-i*.04),.25,-.35],[side*(.47-i*.06),-.34-i*.045,-.18]],.13,.08,i%2?hairLight:hair);
    }
  });
  if(female)for(let i=0;i<5;i++)lock(head,[[.32-i*.16,.35,-.36],[.34-i*.17,-.25,-.47],[.36-i*.18,-1.17,-.30]],.105,.07,hair);
  else lock(head,[[.20,.53,-.21],[-.09,.65,-.10],[-.35,.67,-.17]],.12,.07,hairLight);
  [torso,head,...arms,...legs].forEach(mergePart);
  // Reference proportions: oversized head, compact body; no detached pelvis.
  [torso,...arms,...legs].forEach(part=>{part.position.y*=.9;part.scale.y=.9;});
  head.scale.setScalar(1.20);head.position.y=2.39;
  root.userData={body:torso,head,arms,legs,modelVersion:2,character:kind};
  return root;
}
