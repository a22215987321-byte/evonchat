// Native Three.js regression checks. This intentionally does not claim to test
// Canvas2D drawing pixels or browser/GPU rendering; those need the real preview.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMaleCharacterModel } from '../components/board-game/maleCharacterModel.js';

let canvasCount = 0;
const context = () => ({
  scale() {}, save() {}, translate() {}, restore() {}, fillRect() {},
  fill() {}, stroke() {}, beginPath() {}, ellipse() {},
  createRadialGradient() { return { addColorStop() {} }; },
  createLinearGradient() { return { addColorStop() {} }; },
});
globalThis.Path2D = class { constructor(path) { assert.equal(typeof path, 'string'); this.path = path; } };
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');
    canvasCount++;
    const ctx = context();
    return { width: 0, height: 0, getContext(kind) { assert.equal(kind, '2d'); return ctx; } };
  },
};

const resources = { materials: new Map(), geometries: new Map(), textures: new Set(), detail: 'board' };
const counts = () => ({ geometries: resources.geometries.size, materials: resources.materials.size, textures: resources.textures.size, canvases: canvasCount });
const snapshots = [];
let checkedAttributeValues = 0;

function inspect(model, detail) {
  assert.equal(model.isGroup, true);
  assert.equal(model.userData.character, 'male');
  assert.equal(model.userData.modelVersion, 3);
  assert.equal(model.userData.arms.length, 2);
  assert.equal(model.userData.legs.length, 2);
  const parts = [model.userData.body, model.userData.head, ...model.userData.arms, ...model.userData.legs];
  assert.equal(new Set(parts).size, 6);
  parts.forEach(part => { assert.equal(part.isGroup, true); assert.equal(part.parent, model); });
  const ownedGeometry = new Set(resources.geometries.values());
  const ownedMaterials = new Set(resources.materials.values());
  let triangles = 0, meshCount = 0;
  model.traverse(child => {
    if (!child.isMesh) return;
    meshCount++;
    assert.ok(ownedGeometry.has(child.geometry), `Unowned geometry ${child.name}`);
    assert.ok(ownedMaterials.has(child.material), `Unowned material ${child.name}`);
    assert.ok(child.material.isMaterial && typeof child.material.dispose === 'function');
    assert.equal(child.castShadow, true);
    assert.equal(child.receiveShadow, true);
    for (const [name, attribute] of Object.entries(child.geometry.attributes)) {
      for (const value of attribute.array) {
        assert.ok(Number.isFinite(value), `${detail}/${child.name}/${name} has a nonfinite value`);
        checkedAttributeValues++;
      }
    }
    assert.equal(child.geometry.attributes.position.count, child.geometry.attributes.normal.count);
    const normals = child.geometry.attributes.normal;
    for (let index = 0; index < normals.count; index++) {
      const length = Math.hypot(normals.getX(index), normals.getY(index), normals.getZ(index));
      assert.ok(length < 1e-7 || Math.abs(length - 1) < 1e-5, `${detail}/${child.name} has a nonunit normal`);
    }
    triangles += (child.geometry.index?.count || child.geometry.attributes.position.count) / 3;
  });
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model, true);
  assert.ok(bounds.min.y >= -.03 && bounds.min.y <= .06, `Feet no longer meet board base: ${bounds.min.y}`);
  assert.ok(bounds.max.y >= 3.0 && bounds.max.y <= 3.5, `Studio framing height changed: ${bounds.max.y}`);
  assert.ok(bounds.max.x - bounds.min.x <= 1.65, 'Model exceeds board pawn spacing');
  assert.ok(bounds.max.z - bounds.min.z <= 1.4, 'Model exceeds board pawn depth');
  assert.ok(meshCount <= 40, `Unexpected draw-call growth: ${meshCount}`);
  snapshots.push({ detail, meshCount, triangles, bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() }, resources: counts() });
  return { parts, meshCount, triangles };
}

function firstWorldPoint(part) {
  const mesh = part.children.find(child => child.isMesh);
  return new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, 0).applyMatrix4(mesh.matrixWorld);
}

function animationIsolation(first, second) {
  const firstParts = [...first.userData.arms, ...first.userData.legs];
  const secondParts = [...second.userData.arms, ...second.userData.legs];
  assert.equal(new Set([...firstParts, ...secondParts]).size, 8, 'Instances share an animation pivot');
  first.updateMatrixWorld(true); second.updateMatrixWorld(true);
  for (let index = 0; index < firstParts.length; index++) {
    const part = firstParts[index], next = firstParts[(index + 1) % firstParts.length];
    const original = firstWorldPoint(part), sibling = firstWorldPoint(next), other = firstWorldPoint(secondParts[index]);
    part.rotation.x = .32; first.updateMatrixWorld(true); second.updateMatrixWorld(true);
    assert.ok(firstWorldPoint(part).distanceTo(original) > .01, 'Walking pivot does not move its mesh');
    assert.ok(firstWorldPoint(next).distanceTo(sibling) < 1e-9, 'One limb rotates a sibling');
    assert.ok(firstWorldPoint(secondParts[index]).distanceTo(other) < 1e-9, 'One pawn rotates another pawn');
    part.rotation.x = 0; first.updateMatrixWorld(true);
    assert.ok(firstWorldPoint(part).distanceTo(original) < 1e-9, 'Limb does not return to its resting pose');
  }
}

const board = createMaleCharacterModel(resources);
const boardInfo = inspect(board, 'board');
const firstCounts = counts();
const boardRepeat = createMaleCharacterModel(resources);
assert.deepEqual(counts(), firstCounts, 'Repeated board character creates new GPU-owned resources');
inspect(boardRepeat, 'board-repeat');
animationIsolation(board, boardRepeat);
const boardGeometries = new Set(resources.geometries.values());
resources.detail = 'studio';
const studio = createMaleCharacterModel(resources);
const studioInfo = inspect(studio, 'studio');
assert.ok(studioInfo.triangles > boardInfo.triangles, 'Board LOD does not reduce triangle count');
studio.traverse(child => { if (child.isMesh) assert.ok(!boardGeometries.has(child.geometry), 'Board and studio share a merged geometry cache key'); });
const bothCounts = counts();
const studioRepeat = createMaleCharacterModel(resources);
assert.deepEqual(counts(), bothCounts, 'Repeated studio character creates new GPU-owned resources');
inspect(studioRepeat, 'studio-repeat');
animationIsolation(studio, studioRepeat);
resources.detail = 'board';
const boardAfterStudio = createMaleCharacterModel(resources);
assert.deepEqual(counts(), bothCounts, 'Board cache was overwritten by studio');
inspect(boardAfterStudio, 'board-after-studio');
for (const key of resources.geometries.keys()) assert.match(key, /^male-drawn-v3:(board|studio):/);
for (const value of resources.materials.values()) assert.ok(value.isMaterial && !value.isTexture && typeof value.dispose === 'function', 'Material ownership contains a texture or another value');
for (const value of resources.textures) assert.ok(value.isTexture && typeof value.dispose === 'function', 'Texture ownership contains a nontexture');
for (const mat of resources.materials.values()) if (mat.map) assert.ok(resources.textures.has(mat.map), 'Material map lacks scene ownership');
assert.equal(resources.textures.size, 2, 'Expected exactly one face texture per detail level');
const textures = [...resources.textures];
assert.deepEqual(textures.map(value => value.image.width).sort((a, b) => a - b), [512, 1024]);
assert.equal(new Set(textures.map(value => value.name)).size, textures.length);

let disposedGeometry = 0, disposedMaterial = 0, disposedTexture = 0;
resources.geometries.forEach(value => value.addEventListener('dispose', () => disposedGeometry++));
resources.materials.forEach(value => value.addEventListener('dispose', () => disposedMaterial++));
resources.textures.forEach(value => value.addEventListener('dispose', () => disposedTexture++));
resources.geometries.forEach(value => value.dispose());
resources.materials.forEach(value => value.dispose());
resources.textures.forEach(value => value.dispose());
assert.equal(disposedGeometry, resources.geometries.size);
assert.equal(disposedMaterial, resources.materials.size);
assert.equal(disposedTexture, resources.textures.size);
console.log(JSON.stringify({ passed: true, scope: 'Native Three.js geometry, ownership and pivot motion; canvas pixel drawing is stubbed, not visually tested.', checkedAttributeValues, snapshots }, null, 2));
