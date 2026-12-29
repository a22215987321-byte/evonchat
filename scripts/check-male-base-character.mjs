// Native geometry regression, not a pixel/rendering or body-mass measurement.
// The previous complete v3 snapshot provides the default-model comparison.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as THREE from 'three';
import { createMaleCharacterModel } from '../components/board-game/maleCharacterModel.js';
import { createMaleCharacterModel as createOriginalMale } from '../.tmp/male-character-release-20261101/components/board-game/maleCharacterModel.js';

let canvasCount = 0;
globalThis.Path2D = class { constructor(path) { assert.equal(typeof path, 'string'); this.path = path; } };
const clean = value => value instanceof Path2D ? { path: value.path } : value;
function context(trace) {
  const record = (name, args) => trace.push([name, ...args.map(clean)]);
  const ctx = {};
  for (const name of ['scale', 'save', 'translate', 'restore', 'fillRect', 'fill', 'stroke', 'beginPath', 'ellipse']) ctx[name] = (...args) => record(name, args);
  for (const name of ['createRadialGradient', 'createLinearGradient']) ctx[name] = (...args) => {
    const gradient = { kind: name, args, stops: [] };
    gradient.addColorStop = (offset, color) => gradient.stops.push([offset, color]);
    return gradient;
  };
  return new Proxy(ctx, { set(target, property, value) { record(`set:${String(property)}`, [value]); target[property] = value; return true; } });
}
globalThis.document = { createElement(tag) {
  assert.equal(tag, 'canvas'); canvasCount++;
  const trace = [], ctx = context(trace);
  return { width: 0, height: 0, trace, getContext(kind) { assert.equal(kind, '2d'); return ctx; } };
} };
const resources = detail => ({ detail, materials: new Map(), geometries: new Map(), textures: new Set() });
const counts = pool => ({ geometry: pool.geometries.size, material: pool.materials.size, texture: pool.textures.size, canvases: canvasCount });
const snapshots = [];
let finiteValues = 0;

function modelFingerprint(model) {
  const digest = crypto.createHash('sha256');
  model.updateMatrixWorld(true);
  model.traverse(node => {
    digest.update(JSON.stringify({ name: node.name, type: node.type, matrix: node.matrix.elements, world: node.matrixWorld.elements }));
    if (!node.isMesh) return;
    digest.update(JSON.stringify({ castShadow: node.castShadow, receiveShadow: node.receiveShadow,
      color: node.material.color.toArray(), roughness: node.material.roughness, metalness: node.material.metalness,
      side: node.material.side, transparent: node.material.transparent, opacity: node.material.opacity,
      texture: node.material.map ? { name: node.material.map.name, width: node.material.map.image.width, height: node.material.map.image.height,
        colorSpace: node.material.map.colorSpace, trace: node.material.map.image.trace } : null }));
    for (const name of Object.keys(node.geometry.attributes).sort()) {
      const attribute = node.geometry.attributes[name];
      digest.update(`${name}:${attribute.itemSize}:${attribute.normalized}:${attribute.count}`);
      digest.update(Buffer.from(attribute.array.buffer, attribute.array.byteOffset, attribute.array.byteLength));
    }
    if (node.geometry.index) digest.update(Buffer.from(node.geometry.index.array.buffer));
  });
  return digest.digest('hex');
}

function inspectBase(model, pool, label) {
  assert.equal(model.userData.character, 'male');
  assert.equal(model.userData.modelVariant, 'bald-tank-shorts');
  assert.equal(model.userData.units, 'metres');
  assert.equal(model.userData.heightCm, 175);
  assert.equal(model.userData.weightKg, 68);
  assert.equal(model.userData.weightSource, 'character-setting', 'Weight must remain a role preset, never a measured mesh mass');
  assert.equal(model.userData.arms.length, 2);
  assert.equal(model.userData.legs.length, 2);
  const joints = [model.userData.body, model.userData.head, ...model.userData.arms, ...model.userData.legs];
  assert.equal(new Set(joints).size, 6);
  joints.forEach(joint => { assert.equal(joint.isGroup, true); assert.equal(joint.parent, model); });
  const geometryNames = new Map([...pool.geometries].map(([name, value]) => [value, name]));
  const materialNames = new Map([...pool.materials].map(([name, value]) => [value, name]));
  let meshes = 0, triangles = 0;
  model.traverse(child => {
    if (!child.isMesh) return;
    meshes++;
    const geometryKey = geometryNames.get(child.geometry), materialKey = materialNames.get(child.material);
    assert.match(geometryKey || '', /^male-base-v1:/, 'Base uses unowned/default geometry');
    assert.match(materialKey || '', /^male-base-v1:/, 'Base uses unowned/default material');
    assert.ok(!/hair|sweep|sideburn|temple|nape|crown/i.test(`${child.name} ${geometryKey} ${materialKey}`), 'A hair mesh remains in the bald model');
    for (const attribute of Object.values(child.geometry.attributes)) for (const value of attribute.array) {
      assert.ok(Number.isFinite(value), `${label}/${child.name} has a nonfinite attribute`); finiteValues++;
    }
    const positions = child.geometry.attributes.position, normals = child.geometry.attributes.normal;
    assert.equal(positions.count, normals.count);
    for (let i = 0; i < normals.count; i++) {
      const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
      assert.ok(length < 1e-7 || Math.abs(length - 1) < 1e-5, `${label}/${child.name} has a nonunit normal`);
    }
    triangles += (child.geometry.index?.count || positions.count) / 3;
  });
  // Merging hides original mesh names, so also inspect which materials actually
  // render the head and which garment geometries were authored for this variant.
  model.userData.head.traverse(child => {
    if (child.isMesh) assert.match(materialNames.get(child.material), /^male-base-v1:material:(face:(true|false)|skin|ear)$/);
  });
  const prefix = `male-base-v1:${pool.detail === 'board' ? 'board' : 'studio'}:`;
  for (const name of ['bare-torso', 'tank-top', 'tank-neck-arm-binding', 'tank-strap:-1', 'tank-strap:1', 'bare-upper-arm:-1', 'bare-upper-arm:1', 'bare-lower-leg:-1', 'bare-lower-leg:1', 'shorts-leg:-1', 'shorts-leg:1']) {
    assert.ok(pool.geometries.has(prefix + name), `Missing base geometry ${name}`);
  }
  for (const key of pool.geometries.keys()) if (key.startsWith(prefix)) assert.ok(!/hair|crown|sweep|sideburn|nape|temple|tailored-leg|sleeve:|cuff:/.test(key), `Wrong base garment/hair source ${key}`);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model, true);
  assert.ok(Math.abs(bounds.min.y) < 1e-6, `Foot height is ${bounds.min.y}`);
  assert.ok(Math.abs(bounds.max.y - 1.75) < 1e-6, `Head height is ${bounds.max.y}`);
  assert.ok(Math.abs(model.scale.x - model.scale.y) < 1e-12 && Math.abs(model.scale.x - model.scale.z) < 1e-12, 'Scale distorts body proportions');
  snapshots.push({ label, meshes, triangles, bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() }, roleHeightCm: 175, roleWeightKg: 68, weightSource: model.userData.weightSource });
}

function point(part) {
  const mesh = part.children.find(child => child.isMesh);
  return new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, 0).applyMatrix4(mesh.matrixWorld);
}
function inspectJoints(first, second) {
  const a = [...first.userData.arms, ...first.userData.legs], b = [...second.userData.arms, ...second.userData.legs];
  assert.equal(new Set([...a, ...b]).size, 8);
  first.updateMatrixWorld(true); second.updateMatrixWorld(true);
  a.forEach((part, index) => {
    const sibling = a[(index + 1) % a.length];
    const before = point(part), siblingBefore = point(sibling), otherBefore = point(b[index]);
    part.rotation.x = .32; first.updateMatrixWorld(true); second.updateMatrixWorld(true);
    assert.ok(point(part).distanceTo(before) > .005, 'Pivot does not move its limb');
    assert.ok(point(sibling).distanceTo(siblingBefore) < 1e-9, 'Pivot moves another limb');
    assert.ok(point(b[index]).distanceTo(otherBefore) < 1e-9, 'Pivot moves another instance');
    part.rotation.x = 0; first.updateMatrixWorld(true);
    assert.ok(point(part).distanceTo(before) < 1e-9, 'Limb rest position changed');
  });
}

function disposeOwned(pool) {
  let geometry = 0, material = 0, texture = 0;
  pool.geometries.forEach(value => { assert.ok(value.isBufferGeometry); value.addEventListener('dispose', () => geometry++); });
  pool.materials.forEach(value => { assert.ok(value.isMaterial && !value.isTexture); value.addEventListener('dispose', () => material++); if (value.map) assert.ok(pool.textures.has(value.map)); });
  pool.textures.forEach(value => { assert.ok(value.isTexture); value.addEventListener('dispose', () => texture++); });
  pool.geometries.forEach(value => value.dispose()); pool.materials.forEach(value => value.dispose()); pool.textures.forEach(value => value.dispose());
  assert.deepEqual({ geometry, material, texture }, { geometry: pool.geometries.size, material: pool.materials.size, texture: pool.textures.size });
}

const unchangedDefaults = [];
for (const detail of ['board', 'studio']) {
  const originalPool = resources(detail), mixedPool = resources(detail);
  const expected = modelFingerprint(createOriginalMale(originalPool));
  const before = createMaleCharacterModel(mixedPool);
  assert.equal(modelFingerprint(before), expected, `${detail}: default v3 differs from the original snapshot`);
  const base = createMaleCharacterModel(mixedPool, { base: true });
  inspectBase(base, mixedPool, detail);
  const existingCounts = counts(mixedPool);
  const repeated = createMaleCharacterModel(mixedPool, { base: true });
  assert.deepEqual(counts(mixedPool), existingCounts, `${detail}: repeated base creates resources`);
  inspectBase(repeated, mixedPool, `${detail}-repeat`); inspectJoints(base, repeated);
  const after = createMaleCharacterModel(mixedPool);
  assert.deepEqual(counts(mixedPool), existingCounts, `${detail}: base overwrites default caches`);
  assert.equal(modelFingerprint(after), expected, `${detail}: base altered a later default model`);
  unchangedDefaults.push({ detail, fingerprint: expected, scope: 'Geometry arrays, transforms, material properties and recorded face drawing commands match original v3' });
  disposeOwned(originalPool); disposeOwned(mixedPool);
}

// Both LODs may coexist in one owner; switching detail may not overwrite meshes.
const combinedPool = resources('board');
const boardBase = createMaleCharacterModel(combinedPool, { base: true });
const boardFingerprint = modelFingerprint(boardBase);
combinedPool.detail = 'studio';
createMaleCharacterModel(combinedPool, { base: true });
const bothCounts = counts(combinedPool);
combinedPool.detail = 'board';
assert.equal(modelFingerprint(createMaleCharacterModel(combinedPool, { base: true })), boardFingerprint);
assert.deepEqual(counts(combinedPool), bothCounts);
assert.equal(combinedPool.textures.size, 2);
disposeOwned(combinedPool);
console.log(JSON.stringify({ passed: true, scope: 'Real Three.js geometry and ownership; Canvas2D paths are recorded, not rasterized. Weight is a role preset, not measured or inferred from geometry.', finiteValues, unchangedDefaults, snapshots }, null, 2));
