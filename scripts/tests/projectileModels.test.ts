// Unit & integration tests for Wave Q2: Sculpted 3D Combat Projectile Models
// (`src/render/projectileModels.ts`) and Pooled Velocity-Aligned Renderer (`src/render/projView.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { PROJECTILES, type ProjDef } from '../../src/data/mobs';
import type { World } from '../../src/world/world';
import type { BoxBatch } from '../../src/render/batches';
import {
  MAX_PROJECTILE_HDR,
  PROJECTILE_ARCHETYPES,
  alignQuaternionToVelocity,
  createProjectileModel,
  keyOfProjDef,
  resolveProjectileArchetype,
  type ProjectileModel,
} from '../../src/render/projectileModels';
import { ProjRender, ProjView, renderProjs } from '../../src/render/projView';

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) out.push(obj as THREE.Mesh);
  });
  return out;
}

function collectResources(root: THREE.Object3D): {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
} {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  for (const m of collectMeshes(root)) {
    geometries.add(m.geometry);
    if (Array.isArray(m.material)) {
      for (const mat of m.material) materials.add(mat);
    } else {
      materials.add(m.material);
    }
  }
  return { geometries, materials };
}

function verifyModelInvariants(model: ProjectileModel, label: string): {
  meshes: number;
  triangles: number;
  hdrMats: number;
  opaqueMats: number;
  maxHdrChannel: number;
} {
  model.root.updateMatrixWorld(true);
  const meshes = collectMeshes(model.root);
  assert.ok(meshes.length >= 4, `${label}: expected multi-part sculpted geometry (>= 4 meshes, got ${meshes.length})`);
  assert.equal(meshes.length, model.meshCount, `${label}: meshCount matches actual scene-graph meshes`);
  assert.ok(model.triangleCount >= 60, `${label}: expected rich sculpted triangle budget (>= 60 tris, got ${model.triangleCount})`);

  let countedTris = 0;
  let hdrMats = 0;
  let opaqueMats = 0;
  let maxHdrChannel = 0;
  const v = new THREE.Vector3();

  for (const m of meshes) {
    assert.equal(
      m.geometry instanceof THREE.BoxGeometry,
      false,
      `${label}: must contain ZERO BoxGeometry meshes`,
    );
    assert.notEqual(
      m.geometry.type,
      'BoxGeometry',
      `${label}: geometry.type must never be BoxGeometry`,
    );

    const pos = m.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = m.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 9, `${label}: valid position attribute`);
    assert.ok(nrm && nrm.count === pos.count, `${label}: matching vertex normals`);

    countedTris += m.geometry.index
      ? Math.floor(m.geometry.index.count / 3)
      : Math.floor(pos.count / 3);

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      assert.ok(
        Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z),
        `${label}: all world vertices must be finite`,
      );
    }

    const mat = m.material as THREE.MeshBasicMaterial;
    assert.notEqual(
      mat.blending,
      THREE.AdditiveBlending,
      `${label}: must NEVER use AdditiveBlending`,
    );
    assert.equal(
      mat.blending,
      THREE.NormalBlending,
      `${label}: material must use NormalBlending`,
    );

    if (mat.toneMapped === false) {
      hdrMats++;
      const peak = Math.max(mat.color.r, mat.color.g, mat.color.b);
      if (peak > maxHdrChannel) maxHdrChannel = peak;
      assert.ok(
        mat.color.r <= MAX_PROJECTILE_HDR + 1e-5
          && mat.color.g <= MAX_PROJECTILE_HDR + 1e-5
          && mat.color.b <= MAX_PROJECTILE_HDR + 1e-5,
        `${label}: HDR emissive color exceeds ${MAX_PROJECTILE_HDR} (got ${mat.color.r.toFixed(3)}, ${mat.color.g.toFixed(3)}, ${mat.color.b.toFixed(3)})`,
      );
    } else {
      opaqueMats++;
      assert.ok(
        mat.color.r <= MAX_PROJECTILE_HDR + 1e-5
          && mat.color.g <= MAX_PROJECTILE_HDR + 1e-5
          && mat.color.b <= MAX_PROJECTILE_HDR + 1e-5,
        `${label}: non-HDR material color must stay bounded <= ${MAX_PROJECTILE_HDR}`,
      );
    }
  }

  assert.equal(countedTris, model.triangleCount, `${label}: triangleCount matches geometry triangles`);
  return { meshes: meshes.length, triangles: countedTris, hdrMats, opaqueMats, maxHdrChannel };
}

function makeMockWorld(lightByte = 0xf4): World {
  return {
    getLight() {
      return lightByte;
    },
  } as unknown as World;
}

function makeProjView(
  id: number,
  def: ProjDef,
  pos: [number, number, number],
  prevPos: [number, number, number],
  vel: [number, number, number],
): ProjView {
  const pv = new ProjView();
  pv.active = true;
  pv.id = id;
  pv.def = def;
  pv.x = pos[0];
  pv.y = pos[1];
  pv.z = pos[2];
  pv.px = prevPos[0];
  pv.py = prevPos[1];
  pv.pz = prevPos[2];
  pv.vx = vel[0];
  pv.vy = vel[1];
  pv.vz = vel[2];
  pv.life = def.life;
  return pv;
}

test('source files contain zero BoxGeometry and zero AdditiveBlending usages', () => {
  for (const rel of ['src/render/projectileModels.ts', 'src/render/projView.ts']) {
    const raw = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, `${rel} must never use BoxGeometry`);
    assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, `${rel} must never use AdditiveBlending`);
  }
  assert.equal(MAX_PROJECTILE_HDR, 1.8);
  assert.equal(PROJECTILE_ARCHETYPES.length, 16);
});

test('every projectile archetype builds sculpted non-empty geometry with HDR <= 1.8 and clean disposal', () => {
  for (const arch of PROJECTILE_ARCHETYPES) {
    const model = createProjectileModel(arch);
    assert.equal(model.archetype, arch);
    assert.ok(model.root && model.spinPivot && model.ringPivot && model.secondaryPivot && model.wakePivot);

    const { geometries, materials } = collectResources(model.root);
    let disposedGeos = 0;
    let disposedMats = 0;
    for (const g of geometries) {
      const orig = g.dispose.bind(g);
      g.dispose = () => { disposedGeos++; orig(); };
    }
    for (const m of materials) {
      const orig = m.dispose.bind(m);
      m.dispose = () => { disposedMats++; orig(); };
    }

    // Verify initial state + animated states across multiple phases and light levels
    verifyModelInvariants(model, `${arch}@t=0`);
    for (let step = 0; step < 12; step++) {
      const t = step * 0.137;
      model.update(t, Math.cos(t) * 14, Math.sin(t * 0.7) * 6, Math.sin(t) * 14, 1.0, step + 1, 1.15);
      verifyModelInvariants(model, `${arch}@t=${t.toFixed(2)}`);
    }

    // Dispose frees 100% of geometries and materials with zero leaks
    model.dispose();
    assert.equal(disposedGeos, geometries.size, `${arch}: every BufferGeometry disposed`);
    assert.equal(disposedMats, materials.size, `${arch}: every Material disposed`);
    assert.equal(model.root.children.length, 0, `${arch}: root cleared on dispose`);

    // Second dispose and post-dispose update/align are safe no-ops
    model.dispose();
    model.alignVelocity(1, 2, 3);
    model.update(1.5, 5, 0, 0, 1, 0, 1);
    assert.equal(disposedGeos, geometries.size, `${arch}: double dispose is idempotent`);
  }
});

test('every canonical PROJECTILES entry in src/data/mobs.ts (including bolt2..bolt10) resolves & builds cleanly', () => {
  const keys = Object.keys(PROJECTILES);
  assert.ok(keys.length >= 24, `expected >= 24 projectile defs in mobs.ts (got ${keys.length})`);

  for (const key of keys) {
    const def = PROJECTILES[key];
    assert.equal(keyOfProjDef(def), key, `keyOfProjDef resolves '${key}'`);
    const arch = resolveProjectileArchetype(key);
    assert.ok(PROJECTILE_ARCHETYPES.includes(arch), `'${key}' resolves to valid archetype '${arch}'`);

    const model = createProjectileModel(key, {
      color: def.color,
      trailColor: def.trail,
      pierce: def.pierce,
    });
    const stats = verifyModelInvariants(model, `PROJECTILES.${key}`);
    assert.ok(stats.meshes >= 5 && stats.triangles >= 80, `PROJECTILES.${key} is richly sculpted`);
    assert.ok(stats.maxHdrChannel <= MAX_PROJECTILE_HDR + 1e-5, `PROJECTILES.${key} HDR <= 1.8`);
    model.dispose();
  }
});

test('velocity alignment maps local +Z cleanly along any 3D velocity vector including edge cases', () => {
  const forward = new THREE.Vector3(0, 0, 1);
  const actual = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  const cases: readonly (readonly [number, number, number])[] = [
    [0, 0, 10],
    [0, 0, -10], // antiparallel -Z edge case
    [12, 0, 0],
    [-8, 5, -3],
    [0, 15, 0],
    [0, -15, 0],
    [3.5, -7.2, 11.4],
  ];

  for (const [vx, vy, vz] of cases) {
    alignQuaternionToVelocity(quat, vx, vy, vz);
    actual.copy(forward).applyQuaternion(quat);
    const expected = new THREE.Vector3(vx, vy, vz).normalize();
    assert.ok(
      actual.distanceTo(expected) < 1e-5,
      `velocity (${vx},${vy},${vz}) misaligned: got (${actual.x.toFixed(4)},${actual.y.toFixed(4)},${actual.z.toFixed(4)})`,
    );
  }

  // Zero-velocity fallback resets cleanly to identity (+Z)
  alignQuaternionToVelocity(quat, 0, 0, 0);
  actual.copy(forward).applyQuaternion(quat);
  assert.ok(actual.distanceTo(forward) < 1e-6, 'zero velocity aligns to +Z identity');
});

test('ProjRender spawns, interpolates, orients along velocity, animates spin/wake, pools without growth, and disposes cleanly', () => {
  const renderer = new ProjRender(16);
  const world = makeMockWorld(0xf8);

  const projs: ProjView[] = [
    makeProjView(1, PROJECTILES.arrow, [10, 4, 2], [8, 3, 2], [20, 10, 0]),
    makeProjView(2, PROJECTILES.ember, [0, 5, -6], [0, 5, -4], [0, 0, -14]),
    makeProjView(3, PROJECTILES.wardenorb, [-4, 6, 8], [-4, 4, 6], [0, 8, 8]),
    makeProjView(4, PROJECTILES.moonblade, [3, 2, -5], [1, 2, -5], [18, 0, 0]),
    makeProjView(5, PROJECTILES.bolt10, [6, 7, 6], [4, 7, 4], [12, 0, 12]),
    makeProjView(6, PROJECTILES.mothdust, [-2, 3, 1], [-2, 3, 0], [0, 0, 10]),
  ];

  // Frame 1: spawn & interpolate at alpha = 0.5
  renderer.render(projs, world, 0.5, 0.25);
  assert.equal(renderer.activeCount, 6);
  assert.equal(renderer.pooledCount, 6);
  assert.equal(renderer.group.children.length, 6);

  // Check interpolation & velocity alignment on each spawned root
  const fwd = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const spinSnap: number[] = [];
  const wakeSnap: number[] = [];

  for (let i = 0; i < projs.length; i++) {
    const pv = projs[i];
    const root = renderer.group.children[i] as THREE.Group;
    assert.equal(root.visible, true);

    // Interpolated position check (alpha = 0.5)
    assert.ok(Math.abs(root.position.x - (pv.px + (pv.x - pv.px) * 0.5)) < 1e-5);
    assert.ok(Math.abs(root.position.y - (pv.py + (pv.y - pv.py) * 0.5)) < 1e-5);
    assert.ok(Math.abs(root.position.z - (pv.pz + (pv.z - pv.pz) * 0.5)) < 1e-5);

    // Velocity alignment check (+Z points along normalized velocity)
    dir.copy(fwd).applyQuaternion(root.quaternion);
    const exp = new THREE.Vector3(pv.vx, pv.vy, pv.vz).normalize();
    assert.ok(dir.distanceTo(exp) < 1e-5, `proj #${pv.id} aligns +Z along velocity`);

    const spinPivot = root.getObjectByName('spinPivot') as THREE.Group;
    const wakePivot = root.getObjectByName('wakePivot') as THREE.Group;
    assert.ok(spinPivot && wakePivot);
    spinSnap.push(spinPivot.rotation.z + spinPivot.rotation.y);
    wakeSnap.push(wakePivot.scale.z);
  }

  // Track every GPU resource across all pooled models
  const { geometries, materials } = collectResources(renderer.group);
  assert.ok(geometries.size >= 30 && materials.size >= 12);
  let disposedGeos = 0;
  let disposedMats = 0;
  for (const g of geometries) {
    const orig = g.dispose.bind(g);
    g.dispose = () => { disposedGeos++; orig(); };
  }
  for (const m of materials) {
    const orig = m.dispose.bind(m);
    m.dispose = () => { disposedMats++; orig(); };
  }

  // Frame 2: advance time -> verify spin/wake animate & pool does NOT grow
  renderer.render(projs, world, 1.0, 0.72);
  assert.equal(renderer.activeCount, 6);
  assert.equal(renderer.pooledCount, 6, 'warm pool must reuse models without allocating new ones');

  let spinChanged = 0;
  let wakeChanged = 0;
  for (let i = 0; i < projs.length; i++) {
    const root = renderer.group.children[i] as THREE.Group;
    const spinPivot = root.getObjectByName('spinPivot') as THREE.Group;
    const wakePivot = root.getObjectByName('wakePivot') as THREE.Group;
    if (Math.abs((spinPivot.rotation.z + spinPivot.rotation.y) - spinSnap[i]) > 1e-4) spinChanged++;
    if (Math.abs(wakePivot.scale.z - wakeSnap[i]) > 1e-4) wakeChanged++;
  }
  assert.ok(spinChanged >= 5, `expected spin animation updates across projectiles (got ${spinChanged})`);
  assert.ok(wakeChanged >= 5, `expected wake/trail pulse updates across projectiles (got ${wakeChanged})`);

  // Deactivate half the projectiles -> unused pool slots become hidden
  projs[0].active = false;
  projs[2].active = false;
  projs[4].active = false;
  renderer.render(projs, world, 1.0, 1.0);
  assert.equal(renderer.activeCount, 3);
  assert.equal(renderer.pooledCount, 6);
  const visibleCount = renderer.group.children.filter((c) => c.visible).length;
  assert.equal(visibleCount, 3, 'inactive pooled projectile slots must be hidden');

  // hideAll hides every pooled slot
  renderer.hideAll();
  assert.equal(renderer.activeCount, 0);
  assert.equal(renderer.group.children.filter((c) => c.visible).length, 0);

  // dispose frees 100% of geometries & materials with zero leaks
  renderer.dispose();
  assert.equal(disposedGeos, geometries.size, 'ProjRender.dispose() frees every BufferGeometry');
  assert.equal(disposedMats, materials.size, 'ProjRender.dispose() frees every Material');
  assert.equal(renderer.pooledCount, 0);
  assert.equal(renderer.group.children.length, 0);

  // Subsequent render/dispose calls after dispose are safe no-ops
  projs[0].active = true;
  renderer.render(projs, world, 1.0, 2.0);
  renderer.dispose();
  assert.equal(renderer.pooledCount, 0);
  assert.equal(renderer.group.children.length, 0);
});

test('legacy renderProjs bridge attaches sculpted ProjRender cleanly without BoxBatch cubes', () => {
  const scene = new THREE.Scene();
  const dummyMesh = new THREE.Object3D();
  scene.add(dummyMesh);
  let batchAddCalls = 0;
  const fakeBatch = {
    mesh: dummyMesh,
    add() {
      batchAddCalls++;
    },
  } as unknown as BoxBatch;

  const list = [
    makeProjView(42, PROJECTILES.cairnstar, [1, 2, 3], [0, 2, 3], [15, 0, 0]),
  ];
  renderProjs(fakeBatch, list, makeMockWorld(), 0.5, 0.5);

  assert.equal(batchAddCalls, 0, 'renderProjs must never emit BoxBatch cube instances');
  const projGroup = scene.getObjectByName('sculpted_projectiles');
  assert.ok(projGroup && projGroup.children.length === 1, 'mounts sculpted_projectiles onto scene');
});
