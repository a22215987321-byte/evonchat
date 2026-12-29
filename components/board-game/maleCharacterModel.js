import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Authored curves, profiles and brush paths. There are no generated image
// fragments or portrait billboards: the same complete model walks on the board.
export function createMaleCharacterModel(resources, { base = false } = {}) {
  const { materials, geometries, textures } = resources;
  const fine = resources.detail !== 'board';
  const family = base ? 'male-base-v1' : 'male-drawn-v3';
  const prefix = `${family}:${fine ? 'studio' : 'board'}:`;
  const radial = fine ? 40 : 24;
  const mesh = (parent, name, geometry, material, position = [0, 0, 0]) => {
    const item = new THREE.Mesh(geometry, material);
    item.name = name; item.position.set(...position);
    item.castShadow = true; item.receiveShadow = true; parent.add(item);
    return item;
  };
  const geometry = (name, build) => {
    const key = prefix + name;
    if (!geometries.has(key)) geometries.set(key, build());
    return geometries.get(key);
  };
  const material = (name, color, extra = {}) => {
    const key = `${family}:material:${name}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra }));
    return materials.get(key);
  };
  function paintedTexture(name, paint, size = 1024) {
    const key = `${family}:paint:${name}:${size}`;
    // Texture ownership stays in the texture Set, not the material Map.
    let texture = [...textures].find(item => item.name === key);
    if (texture) return texture;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Character drawing canvas unavailable');
    context.scale(size / 1024, size / 1024); paint(context);
    texture = new THREE.CanvasTexture(canvas); texture.name = key;
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.add(texture); return texture;
  }
  function path(ctx, d, fill, stroke, width = 2) {
    const shape = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(shape); }
  }
  const faceTexture = paintedTexture('face', ctx => {
    // 01 skin wash; 02 cheek glazes; 03 eye contours; 04 iris and catchlights;
    // 05 brows; 06 nose shadow; 07 mouth. All brush paths are editable.
    ctx.fillStyle = '#efbc99'; ctx.fillRect(0, 0, 1024, 1024);
    const wash = ctx.createRadialGradient(512, 490, 40, 512, 490, 430);
    wash.addColorStop(0, '#ffdbb9'); wash.addColorStop(.65, '#f7c9a5'); wash.addColorStop(1, '#eab18f');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, 1024, 1024);
    for (const x of [391, 633]) {
      const cheek = ctx.createRadialGradient(x, 672, 3, x, 672, 49);
      cheek.addColorStop(0, '#e78e7d55'); cheek.addColorStop(1, '#e78e7d00');
      ctx.fillStyle = cheek; ctx.fillRect(x - 50, 622, 100, 100);
    }
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(512 + side * 67, 545); ctx.scale(side * .94, 1.45);
      // Rounded almond eye; its thick upper lid is a brush stroke, not a box.
      path(ctx, 'M-34,-19 C-29,-69 22,-82 36,-31 C46,4 33,64 7,72 C-22,78 -40,35 -34,-19Z', '#fff9ec', '#513a30', 3);
      const iris = ctx.createLinearGradient(0, -61, 0, 68);
      iris.addColorStop(0, '#24282b'); iris.addColorStop(.6, '#493c34'); iris.addColorStop(1, '#a17a4e');
      path(ctx, 'M-18,-47 C-8,-65 16,-58 22,-37 C30,-6 25,45 12,59 C-2,73 -21,54 -23,25 C-27,-7 -25,-30 -18,-47Z', iris);
      path(ctx, 'M-10,-36 C-2,-47 13,-43 16,-21 L15,28 Q4,50 -7,29Z', '#20262a');
      path(ctx, 'M-33,-19 C-31,-69 16,-82 36,-31', null, '#382d2a', 7);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-9, -32, 9, 16, -.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.ellipse(14, 35, 4, 7, .2, 0, Math.PI * 2); ctx.fill();
      path(ctx, 'M-26,80 Q4,90 25,74', null, '#ca9478', 2);
      ctx.restore();
    }
    path(ctx, 'M407,400 Q440,378 478,399 Q478,409 474,415 Q439,402 409,415Z', '#343035');
    path(ctx, 'M547,397 Q581,377 613,401 L612,414 Q582,402 548,412Z', '#343035');
    path(ctx, 'M503,677 Q514,685 523,675', null, '#c28a70', 2);
    path(ctx, 'M484,747 C501,758 520,759 540,744', null, '#804f42', 4);
    path(ctx, 'M498,767 Q515,773 529,765', null, '#f5dbc0', 3);
  }, fine ? 1024 : 512);
  const skin = material('skin', '#f5c8a6');
  const skinShade = material('ear', '#df9f88');
  const face = material(`face:${fine}`, '#ffffff', { map: faceTexture, roughness: .86 });
  const hair = base ? null : material('hair', '#24272e', { roughness: .66 });
  const hairMid = base ? null : material('hair-mid', '#2c3038', { roughness: .7 });
  const hairStroke = base ? null : material('hair-stroke', '#42464c', { roughness: .85 });
  const ink = material('stitch', '#258c80');
  const mint = material('mint', '#b6e7d6');
  const teal = material('shirt', '#42b9aa');
  const pants = material('pants', '#3b414b');
  const seam = material('trouser-seam', '#555b63');
  const ivory = material('ivory', '#f4efdf');
  const outsole = material('outsole', '#d9d4c5');
  const shoeTeal = material('shoe-teal', '#298c87');

  // Sweep a continuous tailored silhouette through explicitly drawn profiles.
  // UV height is physical height so painted facial strokes retain proportions.
  function loft(name, rows, segments = fine ? 40 : 24, flattenFront = false) {
    return geometry(name, () => {
      const curve = new THREE.CatmullRomCurve3(rows.map(([y, rx, rz]) => new THREE.Vector3(rx, y, rz)), false, 'centripetal');
      const positions = [], uv = [], indices = [];
      const minY = Math.min(...rows.map(row => row[0])), maxY = Math.max(...rows.map(row => row[0]));
      for (let j = 0; j <= segments; j++) {
        const p = curve.getPoint(j / segments);
        for (let i = 0; i <= radial; i++) {
          const angle = (i / radial - .5) * Math.PI * 2, cosine = Math.cos(angle);
          const z = flattenFront && cosine > 0 ? Math.pow(cosine, .52) : cosine;
          positions.push(Math.sin(angle) * Math.max(.001, p.x), p.y, z * Math.max(.001, p.z));
          uv.push(i / radial, (p.y - minY) / (maxY - minY));
          if (i < radial && j < segments) {
            const n = j * (radial + 1) + i;
            indices.push(n, n + 1, n + radial + 1, n + 1, n + radial + 2, n + radial + 1);
          }
        }
      }
      const result = new THREE.BufferGeometry();
      result.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      result.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      result.setIndex(indices); result.computeVertexNormals();
      if (base) {
        // The bald head exposes the UV wrap that was formerly under the hair.
        // Share smooth normals across that seam without merging the UVs.
        const normal = result.attributes.normal;
        for (let j = 0; j <= segments; j++) {
          const a = j * (radial + 1), b = a + radial;
          const average = new THREE.Vector3().fromBufferAttribute(normal, a).add(new THREE.Vector3().fromBufferAttribute(normal, b)).normalize();
          normal.setXYZ(a, average.x, average.y, average.z); normal.setXYZ(b, average.x, average.y, average.z);
        }
      }
      return result;
    });
  }
  function form(parent, name, points, mat, at = [0, 0, 0], flatten = false) {
    return mesh(parent, name, loft(name, points, name === 'face-surface' ? (fine ? 40 : 28) : (fine ? 24 : 16), flatten), mat, at);
  }
  function stroke(parent, name, points, radius, mat) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    const segments = name === 'tank-neck-arm-binding' ? (fine ? 192 : 96) : (fine ? 20 : 10);
    return mesh(parent, name, geometry(name, () => new THREE.TubeGeometry(curve, segments, radius, fine ? 6 : 4, false)), mat);
  }
  function oval(parent, name, center, scale, mat) {
    const shape = geometry(name, () => {
      const result = new THREE.SphereGeometry(1, fine ? 28 : 18, fine ? 20 : 12);
      result.scale(...scale); return result;
    });
    return mesh(parent, name, shape, mat, center);
  }
  const root = new THREE.Group(); root.name = base ? 'EVON_Male_BaldTankShorts_Base_v1' : 'EVON_Male_AuthoredFullFigure_v3';
  const body = new THREE.Group(); body.name = 'torso'; root.add(body);
  // 08 full shirt silhouette, 09 hem, 10 collar and shoulder seams.
  if (base) {
    form(body, 'bare-torso', [[.98,.001,.001],[1.01,.30,.20],[1.25,.31,.208],[1.48,.33,.215],[1.62,.33,.213],[1.69,.27,.18],[1.74,.15,.12],[1.74,.001,.001]], skin);
    // The tank is a continuous fabric shell with real scooped neck and arm
    // openings; separate shoulder straps bridge the front and back panels.
    const tankTop = phi => {
      const strap = Math.pow(Math.abs(Math.sin(2 * phi)), 5);
      return 1.40 + .30 * strap + .08 * Math.max(0, -Math.cos(phi)) * (1 - strap);
    };
    const tankPoint = (phi, t) => {
      const y = 1.005 + (tankTop(phi) - 1.005) * t;
      return [( .367 - .026 * t) * Math.sin(phi), y, (.247 - .019 * t) * Math.cos(phi)];
    };
    mesh(body, 'tank-top', geometry('tank-top', () => {
      const positions = [], uv = [], index = [], columns = fine ? 96 : 64, rows = fine ? 20 : 12;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
        positions.push(...tankPoint((i / columns - .5) * Math.PI * 2, j / rows)); uv.push(i / columns, j / rows);
        if (i < columns && j < rows) { const n = j * (columns + 1) + i; index.push(n,n+1,n+columns+1,n+1,n+columns+2,n+columns+1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(positions,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(index); g.computeVertexNormals(); return g;
    }), teal);
    const binding = Array.from({length:97}, (_, i) => tankPoint((i / 96 - .5) * Math.PI * 2, 1));
    stroke(body, 'tank-neck-arm-binding', binding, .009, mint);
    for (const side of [-1,1]) {
      mesh(body, `tank-strap:${side}`, geometry(`tank-strap:${side}`, () => {
        const positions=[],uv=[],indices=[],rows=fine?24:16;
        for(let j=0;j<=rows;j++) {
          const t=j/rows, z=.172-.344*t, y=1.689+.054*Math.sin(Math.PI*t);
          for(let i=0;i<5;i++) {
            const section=[[-.052,-.009],[.052,-.009],[.052,.009],[-.052,.009],[-.052,-.009]][i];
            positions.push(side*.241+section[0],y+section[1],z); uv.push(i/4,t);
            if(j<rows&&i<4){const n=j*5+i;indices.push(n,n+1,n+5,n+1,n+6,n+5);}
          }
        }
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
      }),teal);
    }
  } else {
    form(body, 'shirt-silhouette', [[.96, .001, .001], [.97, .33, .225], [1.01, .37, .25], [1.16, .36, .24], [1.40, .345, .23], [1.57, .36, .235], [1.66, .32, .22], [1.73, .17, .145], [1.73, .001, .001]], teal);
  }
  form(body, 'neck', [[1.64, .001, .001], [1.67, .13, .12], [1.81, .145, .125], [1.91, .115, .115], [1.92, .001, .001]], skin);
  if (!base) form(body, 'collar', [[1.716, .168, .147], [1.731, .179, .152], [1.76, .166, .145], [1.763, .143, .126], [1.72, .143, .126]], mint, [0, 0, .006]);
  stroke(body, 'shirt-hem', [[-.31, 1.02, .135], [-.22, 1.014, .214], [0, 1.012, .251], [.22, 1.015, .214], [.31, 1.023, .135]], .006, ink);
  stroke(body, 'shirt-fold-left', [[-.255, 1.10, .19], [-.25, 1.14, .198], [-.27, 1.22, .175]], .004, ink);
  stroke(body, 'shirt-fold-right', [[.28, 1.09, .17], [.25, 1.15, .199], [.26, 1.20, .19]], .003, ink);
  form(body, 'trouser-yoke', [[.85, .001, .001], [.87, .27, .177], [.96, .325, .205], [1.04, .315, .20], [1.05, .001, .001]], pants);

  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.name = `arm${side}`;
    arm.position.set(side * .335, 1.60, 0); arm.rotation.z = side * .20; root.add(arm); arms.push(arm);
    // Continuous sleeve and tapered forearm, with the joint hidden inside cuff.
    if (base) {
      form(arm, `bare-upper-arm:${side}`, [[-.33,.001,.001],[-.30,.115,.12],[-.18,.13,.133],[-.04,.142,.144],[.07,.12,.125],[.12,.001,.001]], skin, [side*.025,0,0]);
    } else {
      form(arm, `sleeve:${side}`, [[-.29, .001, .001], [-.28, .14, .15], [-.20, .165, .177], [-.05, .177, .19], [.055, .14, .16], [.09, .001, .001]], teal, [side * .035, 0, 0]);
      form(arm, `cuff:${side}`, [[-.297, .135, .148], [-.29, .147, .159], [-.245, .153, .164], [-.24, .14, .151]], mint, [side * .035, 0, 0]);
    }
    form(arm, `forearm:${side}`, [[-.59, .001, .001], [-.57, .095, .087], [-.45, .108, .102], [-.32, .12, .119], [-.245, .119, .124], [-.23, .001, .001]], skin, [side * .033, 0, .007]);
    const palm = geometry(`palm:${side}`, () => {
      const g = new THREE.SphereGeometry(1, fine ? 32 : 20, fine ? 24 : 16), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        p.setXYZ(i, x * .123, y * .164 + (y < -.35 ? .008 * Math.cos(x * 12) * -y : 0), z * .085);
      }
      g.computeVertexNormals(); return g;
    });
    mesh(arm, `hand:${side}`, palm, skin, [side * .033, -.61, .019]);
    const thumb = form(arm, `thumb:${side}`, [[-.09, .001, .001], [-.085, .039, .036], [-.02, .049, .044], [.04, .04, .038], [.06, .001, .001]], skin, [-side * .065, -.59, .054]);
    thumb.rotation.z = -side * .44;
    for (let finger = 0; finger < 3; finger++) {
      const x = side * .033 + (finger - 1) * .048;
      stroke(arm, `finger-line:${side}:${finger}`, [[x, -.742, .043], [x - side * .004, -.709, .083], [x - side * .006, -.689, .086]], .0026, skinShade);
    }
    const leg = new THREE.Group(); leg.name = `leg${side}`;
    leg.position.set(side * .177, .96, 0); root.add(leg); legs.push(leg);
    if (base) {
      form(leg, `bare-lower-leg:${side}`, [[-.755,.001,.001],[-.73,.09,.10],[-.61,.105,.118],[-.49,.126,.132],[-.37,.13,.139],[-.25,.145,.15],[-.19,.001,.001]], skin);
      form(leg, `shorts-leg:${side}`, [[-.39,.165,.174],[-.38,.176,.185],[-.32,.175,.19],[-.10,.18,.192],[.045,.186,.199],[.07,.001,.001]], pants);
      stroke(leg, `shorts-outseam:${side}`, [[side*.179,-.07,0],[side*.175,-.22,.012],[side*.174,-.355,.015]],.003,seam);
      stroke(leg, `shorts-hem:${side}`, [[-.15,-.37,.09],[0,-.374,.187],[.15,-.37,.09]],.004,seam);
    } else {
      form(leg, `tailored-leg:${side}`, [[-.71, .001, .001], [-.70, .154, .173], [-.63, .17, .182], [-.54, .155, .17], [-.34, .158, .18], [-.10, .18, .192], [.045, .186, .199], [.07, .001, .001]], pants);
      stroke(leg, `trouser-outseam:${side}`, [[side * .177, -.08, -.01], [side * .163, -.30, .01], [side * .16, -.49, .025], [side * .156, -.65, .03]], .003, seam);
      stroke(leg, `trouser-crease:${side}`, [[-.11, -.59, .133], [0, -.61, .175], [.10, -.60, .14]], .003, seam);
    }
    form(leg, `sole:${side}`, [[-.94, .001, .001], [-.935, .173, .275], [-.91, .197, .305], [-.845, .197, .305], [-.835, .18, .285], [-.83, .001, .001]], ivory, [0, 0, .10]);
    form(leg, `sole-edge:${side}`, [[-.943, .175, .277], [-.94, .187, .291], [-.917, .197, .304]], outsole, [0, 0, .10]);
    oval(leg, `sneaker-upper:${side}`, [0, -.789, .075], [.18, .139, .285], shoeTeal);
    oval(leg, `toe-cap:${side}`, [0, -.814, .245], [.181, .102, .156], ivory);
    for (let lace = 0; lace < 3; lace++) {
      const z = .065 + lace * .062, y = -.65 - lace * .024;
      stroke(leg, `lace:${side}:${lace}`, [[-.102, y - .024, z - .005], [0, y, z], [.102, y - .024, z - .005]], .012, ivory);
    }
  }

  const head = new THREE.Group(); head.name = 'head'; head.position.y = 2.44; root.add(head);
  // 11 complete face: a broad temple, softly rounded cheeks and continuous chin.
  form(head, 'face-surface', [[-.62, .001, .001], [-.60, .17, .20], [-.54, .35, .335], [-.40, .52, .412], [-.18, .635, .467], [.03, .668, .485], [.26, .65, .476], [.46, .52, .39], [.60, .29, .23], [.64, .001, .001]], face, [0, 0, 0], true);
  for (const side of [-1, 1]) {
    oval(head, `ear:${side}`, [side * .631, -.18, -.025], [.12, .157, .098], skin);
    oval(head, `inner-ear:${side}`, [side * .689, -.182, .045], [.045, .083, .022], skinShade);
    stroke(head, `ear-fold:${side}`, [[side * .682, -.131, .069], [side * .66, -.16, .075], [side * .674, -.215, .070]], .006, skin);
  }
  oval(head, 'nose', [0, -.176, .474], [.037, .033, .032], skin);
  // 12 a single cap supplies the back/crown; deliberately drawn swept locks
  // continue the silhouette into the forehead, sides and nape.
  if (!base) {
  const cap = geometry('hair-cap', () => {
    const positions = [], uv = [], indices = [], rows = fine ? 28 : 18, cols = fine ? 64 : 40;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const phi = (i / cols - .5) * Math.PI * 2;
      const end = 1.87 - .66 * Math.pow(Math.max(0, Math.cos(phi)), 3) + .28 * Math.max(0, -Math.cos(phi));
      const theta = j / rows * end;
      const sweep = .018 * Math.sin(phi * 5 + theta * 2) * Math.sin(theta);
      positions.push((.704 + sweep) * Math.sin(theta) * Math.sin(phi), .695 * Math.cos(theta) + .025, .52 * Math.sin(theta) * Math.cos(phi) - .025);
      uv.push(i / cols, 1 - j / rows);
      if (i < cols && j < rows) { const n = j * (cols + 1) + i; indices.push(n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(indices); g.computeVertexNormals(); return g;
  });
  mesh(head, 'hair-crown', cap, hair);
  function hairLock(name, points, width, thickness, mat, withStroke = true) {
    const curve = new THREE.CubicBezierCurve3(...points.map(point => new THREE.Vector3(...point)));
    function section(t, angle, extra = 0) {
      const center = curve.getPoint(t), tangent = curve.getTangent(t).normalize();
      const outward = new THREE.Vector3(center.x * .5, center.y * .55, center.z * 1.8).normalize();
      const across = new THREE.Vector3().crossVectors(outward, tangent).normalize();
      const normal = new THREE.Vector3().crossVectors(tangent, across).normalize();
      const taper = .008 + Math.pow(Math.sin(Math.PI * (.13 + .87 * t)), .78) * (1 - .32 * t);
      return center.addScaledVector(across, Math.cos(angle) * width * taper).addScaledVector(normal, Math.sin(angle) * (thickness * taper + extra));
    }
    const g = geometry(name, () => {
      const p = [], uv = [], idx = [], rows = fine ? 28 : 16, sides = fine ? 12 : 8;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
        const v = section(j / rows, i / sides * Math.PI * 2); p.push(v.x, v.y, v.z); uv.push(i / sides, j / rows);
        if (j < rows && i < sides) { const n = j * (sides + 1) + i; idx.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1); }
      }
      const result = new THREE.BufferGeometry(); result.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); result.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); result.setIndex(idx); result.computeVertexNormals(); return result;
    });
    mesh(head, name, g, mat);
    if (withStroke) stroke(head, `${name}-brush`, [.16, .32, .50, .68, .82].map(t => section(t, 1.32, .002).toArray()), fine ? .003 : .0025, hairStroke);
  }
  const locks = [
    ['sweep-01', [[.31,.61,.09],[.08,.81,.27],[-.40,.61,.48],[-.64,.28,.28]], .20, .055],
    ['sweep-02', [[.39,.59,.15],[.14,.68,.49],[-.23,.45,.62],[-.56,.04,.42]], .20, .052],
    ['sweep-03', [[.43,.54,.20],[.33,.54,.51],[.05,.34,.62],[-.27,.06,.50]], .175, .048],
    ['sweep-04', [[.46,.50,.20],[.50,.43,.50],[.31,.28,.57],[.10,.10,.51]], .16, .047],
    ['sweep-05', [[.48,.45,.17],[.66,.39,.32],[.56,.12,.49],[.43,-.02,.42]], .14, .045],
    ['crown-left', [[.22,.61,-.14],[-.04,.80,-.12],[-.35,.70,-.02],[-.58,.57,-.01]], .15, .045],
  ];
  locks.forEach(([name, points, width, thickness], index) => hairLock(name, points, width, thickness, index % 3 === 0 ? hairMid : hair));
  for (const side of [-1, 1]) {
    hairLock(`sideburn:${side}`, [[side*.54,.35,.18],[side*.70,.14,.25],[side*.64,-.15,.32],[side*.58,-.32,.20]], .09, .045, hair);
    hairLock(`temple:${side}`, [[side*.47,.48,-.02],[side*.71,.32,-.05],[side*.72,-.04,.02],[side*.64,-.18,-.07]], .15, .049, hairMid);
    hairLock(`nape:${side}`, [[side*.40,.30,-.39],[side*.64,.07,-.40],[side*.61,-.25,-.28],[side*.45,-.40,-.20]], .16, .048, hair, false);
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .21;
    hairLock(`back:${i}`, [[x*.65,.51,-.36],[x*.95,.25,-.55],[x,-.18,-.50],[x*.9,-.41,-.31]], .14, .036, i % 2 ? hairMid : hair, fine);
  }
  }
  // Merge by material within each animated limb. Draw calls remain bounded
  // while independent instances keep their own pivots and share GPU buffers.
  for (const part of [body, head, ...arms, ...legs]) {
    part.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(part.matrixWorld).invert();
    const buckets = new Map(), originals = [];
    part.traverse(child => {
      if (!child.isMesh) return;
      let copy = child.geometry.clone(); copy.applyMatrix4(inverse.clone().multiply(child.matrixWorld));
      if (copy.index) { const indexed = copy; copy = indexed.toNonIndexed(); indexed.dispose(); }
      const bucket = buckets.get(child.material) || []; bucket.push(copy); buckets.set(child.material, bucket); originals.push(child);
    });
    originals.forEach(child => child.removeFromParent());
    let index = 0;
    buckets.forEach((copies, mat) => {
      const name = `merged:${part.name}:${index++}`;
      const key = prefix + name;
      if (!geometries.has(key)) geometries.set(key, mergeGeometries(copies, false));
      copies.forEach(copy => copy.dispose()); mesh(part, name, geometries.get(key), mat);
    });
  }
  root.userData = { body, head, arms, legs, modelVersion: 3, character: 'male', artwork: 'authored-full-figure' };
  if (base) {
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root, true);
    const metresPerUnit = 1.75 / (bounds.max.y - bounds.min.y);
    root.scale.setScalar(metresPerUnit); root.position.y = -bounds.min.y * metresPerUnit;
    root.userData = { ...root.userData, modelVariant: 'bald-tank-shorts', artwork: 'authored-male-base', heightCm: 175, weightKg: 68, weightSource: 'character-setting', units: 'metres' };
  }
  return root;
}
