// Unit tests for the Weapon Tempering Visual Evolution Aura (`TemperAuraView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { TEMPER_TIERS } from '../../src/data/mastery';
import { MAX_TEMPER_HDR, TemperAuraView } from '../../src/render/temperAura';

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

function countVisibleDirectChildren(group: THREE.Object3D): number {
  let n = 0;
  for (const child of group.children) {
    if (child.visible) n++;
  }
  return n;
}

function maxVertexColorChannel(geo: THREE.BufferGeometry): number {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return 1.0;
  let maxVal = 0;
  for (let i = 0; i < col.count; i++) {
    maxVal = Math.max(maxVal, col.getX(i), col.getY(i), col.getZ(i));
  }
  return maxVal;
}

test('TemperAuraView enforces zero BoxGeometry, zero AdditiveBlending, and strictly clamped HDR <= 2.0', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/temperAura.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  assert.equal(/\bnew\s+THREE\.BoxGeometry\b/.test(srcText), false, 'temperAura.ts must never instantiate BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(srcText.replace(/\/\/.*$/gm, '')), false, 'temperAura.ts code must never use AdditiveBlending');

  const aura = new TemperAuraView();
  const meshes = collectMeshes(aura.group);
  assert.ok(meshes.length >= 16, `expected sculpted aura meshes across all tiers (got ${meshes.length})`);

  for (const mesh of meshes) {
    assert.equal(mesh.frustumCulled, false, `${mesh.name} disables frustum culling`);
    assert.notEqual(mesh.geometry.type, 'BoxGeometry', `${mesh.name} must not use BoxGeometry`);
    assert.equal(mesh.geometry instanceof THREE.BoxGeometry, false, `${mesh.name} must not be instanceof BoxGeometry`);

    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = mesh.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    const col = mesh.geometry.attributes.color as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count > 0, `${mesh.name} has position attribute`);
    assert.ok(nrm && nrm.count === pos.count, `${mesh.name} has vertex normals`);
    assert.ok(col && col.count === pos.count, `${mesh.name} has baked vertex colors`);

    for (let i = 0; i < col.count; i++) {
      const r = col.getX(i);
      const g = col.getY(i);
      const b = col.getZ(i);
      assert.ok(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b), `${mesh.name} vertex color is finite`);
      assert.ok(r >= 0 && g >= 0 && b >= 0, `${mesh.name} vertex color non-negative`);
      assert.ok(r <= MAX_TEMPER_HDR && g <= MAX_TEMPER_HDR && b <= MAX_TEMPER_HDR, `${mesh.name} vertex color <= 2.0`);
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      assert.equal(mat.blending, THREE.NormalBlending, `${mesh.name} uses NormalBlending (never AdditiveBlending)`);
      assert.notEqual(mat.blending, THREE.AdditiveBlending, `${mesh.name} must never use AdditiveBlending`);
      assert.equal(mat.toneMapped, false, `${mesh.name} disables toneMapped for controlled HDR`);
    }
  }

  // Test across all levels 1..5 with both default tier colors and worst-case 0xffffff override
  const colorOverrides: Array<number | undefined> = [undefined, 0xffffff, 0xff00ff, 0x00ffff];
  for (let lv = 1; lv <= 5; lv++) {
    for (const overrideHex of colorOverrides) {
      aura.setLevel(lv, overrideHex);
      for (let step = 0; step < 6; step++) {
        aura.update(0.05, step * 0.37);
        for (const mesh of meshes) {
          const vMax = maxVertexColorChannel(mesh.geometry);
          const mat = mesh.material as THREE.MeshBasicMaterial;
          assert.ok(mat.color.r <= MAX_TEMPER_HDR + 1e-6, `lv ${lv} ${mesh.name} mat.color.r <= 2.0`);
          assert.ok(mat.color.g <= MAX_TEMPER_HDR + 1e-6, `lv ${lv} ${mesh.name} mat.color.g <= 2.0`);
          assert.ok(mat.color.b <= MAX_TEMPER_HDR + 1e-6, `lv ${lv} ${mesh.name} mat.color.b <= 2.0`);
          // Effective emitted RGB (mat.color * vertexColor) must also remain strictly <= 2.0
          assert.ok(mat.color.r * vMax <= MAX_TEMPER_HDR + 1e-6, `lv ${lv} ${mesh.name} emitted R <= 2.0`);
          assert.ok(mat.color.g * vMax <= MAX_TEMPER_HDR + 1e-6, `lv ${lv} ${mesh.name} emitted G <= 2.0`);
          assert.ok(mat.color.b * vMax <= MAX_TEMPER_HDR + 1e-6, `lv ${lv} ${mesh.name} emitted B <= 2.0`);
        }
      }
    }
  }

  aura.dispose();
});

test('TemperAuraView visual evolution matches levels 0..5 and resolves canonical TEMPER_TIERS colors', () => {
  const aura = new TemperAuraView();
  const handGroup = new THREE.Group();
  handGroup.add(aura.group);

  const glintGroup = aura.group.getObjectByName('temper_glint_sparks')!;
  const collarGroup = aura.group.getObjectByName('temper_resonance_collar')!;
  const diamondGroup = aura.group.getObjectByName('temper_diamond_sparks')!;
  const starRingsGroup = aura.group.getObjectByName('temper_star_rings')!;
  const starMotesGroup = aura.group.getObjectByName('temper_star_motes')!;
  assert.ok(glintGroup && collarGroup && diamondGroup && starRingsGroup && starMotesGroup, 'all tier sub-groups exist');

  // Default state: level 0, completely hidden
  assert.equal(aura.level, 0);
  assert.equal(aura.group.visible, false);

  // Level 1 (+1 Honed): faint metallic glints only (5 active)
  aura.setLevel(1);
  assert.equal(aura.level, 1);
  assert.equal(aura.colorHex, TEMPER_TIERS[0].color);
  assert.equal(aura.group.visible, true);
  assert.equal(glintGroup.visible, true);
  assert.equal(countVisibleDirectChildren(glintGroup), 5);
  assert.equal(collarGroup.visible, false);
  assert.equal(diamondGroup.visible, false);
  assert.equal(starRingsGroup.visible, false);
  assert.equal(starMotesGroup.visible, false);

  // Level 2 (+2 Tempered): richer metallic glints (all 8 active), no collar yet
  aura.setLevel(2);
  assert.equal(aura.level, 2);
  assert.equal(aura.colorHex, TEMPER_TIERS[1].color);
  assert.equal(aura.group.visible, true);
  assert.equal(glintGroup.visible, true);
  assert.equal(countVisibleDirectChildren(glintGroup), 8);
  assert.equal(collarGroup.visible, false);
  assert.equal(diamondGroup.visible, false);
  assert.equal(starRingsGroup.visible, false);
  assert.equal(starMotesGroup.visible, false);

  // Level 3 (+3 Resonant): adds tilted faceted runic collar + rising diamond sparks (5 active)
  aura.setLevel(3);
  assert.equal(aura.level, 3);
  assert.equal(aura.colorHex, TEMPER_TIERS[2].color);
  assert.equal(aura.group.visible, true);
  assert.equal(glintGroup.visible, true);
  assert.equal(collarGroup.visible, true);
  assert.equal(diamondGroup.visible, true);
  assert.equal(countVisibleDirectChildren(diamondGroup), 5);
  assert.equal(starRingsGroup.visible, false);
  assert.equal(starMotesGroup.visible, false);

  // Level 4 (+4 Ascended): collar + full 8 rising diamond sparks, no star rings yet
  aura.setLevel(4);
  assert.equal(aura.level, 4);
  assert.equal(aura.colorHex, TEMPER_TIERS[3].color);
  assert.equal(collarGroup.visible, true);
  assert.equal(diamondGroup.visible, true);
  assert.equal(countVisibleDirectChildren(diamondGroup), 8);
  assert.equal(starRingsGroup.visible, false);
  assert.equal(starMotesGroup.visible, false);

  // Level 5 (+5 Star-Forged): adds dual counter-rotating micro-rings + orbiting diamond star-motes
  aura.setLevel(5);
  assert.equal(aura.level, 5);
  assert.equal(aura.colorHex, TEMPER_TIERS[4].color);
  assert.equal(collarGroup.visible, true);
  assert.equal(diamondGroup.visible, true);
  assert.equal(starRingsGroup.visible, true);
  assert.equal(starMotesGroup.visible, true);
  assert.equal(countVisibleDirectChildren(starMotesGroup), 6);

  // Custom color override and out-of-range clamping
  aura.setLevel(99, 0x33ddff);
  assert.equal(aura.level, 5);
  assert.equal(aura.colorHex, 0x33ddff);

  // Dropping back to level 0 (or negative / NaN) hides completely
  aura.setLevel(0);
  assert.equal(aura.level, 0);
  assert.equal(aura.group.visible, false);
  assert.equal(glintGroup.visible, false);
  assert.equal(collarGroup.visible, false);
  assert.equal(starRingsGroup.visible, false);

  aura.setLevel(-3);
  assert.equal(aura.level, 0);
  assert.equal(aura.group.visible, false);

  aura.setLevel(Number.NaN);
  assert.equal(aura.level, 0);
  assert.equal(aura.group.visible, false);

  aura.dispose();
});

test('TemperAuraView animates sparks, counter-rotating +5 star rings, orbiting motes, and stays clear of crosshair', () => {
  const aura = new TemperAuraView();
  const handScene = new THREE.Scene();
  const handGroup = new THREE.Group();
  // Typical first-person idle hand pose from HandAnimator (`src/render/handAnim.ts` + `src/game.ts`)
  handGroup.position.set(0.45, -0.31, -0.54);
  handGroup.rotation.set(0.16, 0.16, -0.18);
  handGroup.add(aura.group);
  handScene.add(handGroup);

  const handCamera = new THREE.PerspectiveCamera(62, 16 / 9, 0.02, 10);
  handCamera.position.set(0, 0, 0);
  handCamera.updateMatrixWorld();
  handCamera.updateProjectionMatrix();

  aura.setLevel(5);
  aura.update(0.016, 0.016);

  const glint0 = aura.group.getObjectByName('temper_glint_0')!;
  const collarSpin = aura.group.getObjectByName('temper_collar_spin')!;
  const diamond0 = aura.group.getObjectByName('temper_diamond_0')!;
  const lowerSpin = aura.group.getObjectByName('temper_star_ring_lower_spin')!;
  const upperSpin = aura.group.getObjectByName('temper_star_ring_upper_spin')!;
  const mote0 = aura.group.getObjectByName('temper_star_mote_0')!;

  const g0YStart = glint0.position.y;
  const d0YStart = diamond0.position.y;
  const collarStart = collarSpin.rotation.y;
  const lowerStart = lowerSpin.rotation.y;
  const upperStart = upperSpin.rotation.y;
  const moteStart = mote0.position.clone();

  // Advance simulation by 0.6s
  let t = 0.016;
  for (let i = 0; i < 30; i++) {
    t += 0.02;
    aura.update(0.02, t);
  }

  assert.notEqual(glint0.position.y, g0YStart, 'glint spark drifts along blade');
  assert.notEqual(diamond0.position.y, d0YStart, 'rising diamond spark animates');
  assert.ok(collarSpin.rotation.y > collarStart + 0.3, 'resonance collar rotates smoothly');

  // Verify true counter-rotation on +5 Star-Forged micro-rings
  const dLower = lowerSpin.rotation.y - lowerStart;
  const dUpper = upperSpin.rotation.y - upperStart;
  assert.ok(dLower > 0.4, `lower star micro-ring rotates positively (delta=${dLower.toFixed(3)})`);
  assert.ok(dUpper < -0.4, `upper star micro-ring counter-rotates negatively (delta=${dUpper.toFixed(3)})`);
  assert.ok(dLower * dUpper < 0, 'dual star-forged micro-rings strictly counter-rotate');

  // Verify orbiting star-motes move in 3D space
  assert.ok(mote0.position.distanceTo(moteStart) > 0.02, 'star-mote orbits around the blade');

  // Crosshair safety check: project every visible aura mesh bounding-box corner into NDC
  handScene.updateMatrixWorld(true);
  const meshes = collectMeshes(aura.group);
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  let minNdcX = Infinity;

  for (const mesh of meshes) {
    if (!mesh.visible) continue;
    mesh.geometry.computeBoundingBox();
    const localBox = mesh.geometry.boundingBox;
    assert.ok(localBox, `${mesh.name} has valid bounding box`);
    box.copy(localBox).applyMatrix4(mesh.matrixWorld);

    const xs = [box.min.x, box.max.x];
    const ys = [box.min.y, box.max.y];
    const zs = [box.min.z, box.max.z];
    for (const x of xs) {
      for (const y of ys) {
        for (const z of zs) {
          corner.set(x, y, z).project(handCamera);
          assert.ok(Number.isFinite(corner.x) && Number.isFinite(corner.y), 'projected NDC finite');
          if (corner.x < minNdcX) minNdcX = corner.x;
        }
      }
    }
  }

  assert.ok(
    minNdcX > 0.15,
    `+5 Star-Forged aura must stay clear of center crosshair (min projected NDC x=${minNdcX.toFixed(3)})`,
  );

  aura.dispose();
});

test('TemperAuraView dispose() frees every owned geometry and material cleanly and is idempotent', () => {
  const parent = new THREE.Group();
  const aura = new TemperAuraView();
  parent.add(aura.group);
  aura.setLevel(5);
  aura.update(0.03, 1.2);

  const meshes = collectMeshes(aura.group);
  const uniqueGeos = new Set<THREE.BufferGeometry>();
  const uniqueMats = new Set<THREE.Material>();
  for (const m of meshes) {
    uniqueGeos.add(m.geometry);
    if (Array.isArray(m.material)) {
      for (const mat of m.material) uniqueMats.add(mat);
    } else {
      uniqueMats.add(m.material);
    }
  }

  assert.ok(uniqueGeos.size >= 6, `expected >= 6 unique sculpted geometries (got ${uniqueGeos.size})`);
  assert.ok(uniqueMats.size >= 6, `expected >= 6 unique materials (got ${uniqueMats.size})`);

  let geoDisposed = 0;
  let matDisposed = 0;

  for (const g of uniqueGeos) {
    const orig = g.dispose.bind(g);
    g.dispose = () => {
      geoDisposed++;
      orig();
    };
  }
  for (const mat of uniqueMats) {
    const orig = mat.dispose.bind(mat);
    mat.dispose = () => {
      matDisposed++;
      orig();
    };
  }

  aura.dispose();
  assert.equal(aura.disposed, true);
  assert.equal(aura.group.visible, false);
  assert.equal(aura.group.parent, null, 'detached from parent on dispose');
  assert.equal(parent.children.includes(aura.group), false);
  assert.equal(aura.group.children.length, 0, 'child hierarchy cleared on dispose');
  assert.equal(geoDisposed, uniqueGeos.size, 'every owned geometry disposed once');
  assert.equal(matDisposed, uniqueMats.size, 'every owned material disposed once');

  // Idempotent second dispose + safe post-dispose calls
  assert.doesNotThrow(() => {
    aura.dispose();
    aura.setLevel(5);
    aura.update(0.016, 2.0);
  });
  assert.equal(geoDisposed, uniqueGeos.size, 'second dispose does not double-dispose geometries');
  assert.equal(matDisposed, uniqueMats.size, 'second dispose does not double-dispose materials');
});
