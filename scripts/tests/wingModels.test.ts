// Unit & integration tests for Bespoke Sculpted 3D Wing Models (`src/render/wingModels.ts`)
// and their articulated flight integration in `PlayerRender` (`src/render/playerView.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { WING_LIST } from '../../src/data/mobility';
import { PF_FLY, PF_GLIDE, PF_GROUND, type PlayerInfo } from '../../src/net/protocol';
import type { World } from '../../src/world/world';
import type { BoxBatch } from '../../src/render/batches';
import type { ItemModels } from '../../src/render/itemModel';
import { PlayerRender, PlayerView } from '../../src/render/playerView';
import {
  WING_KEYS,
  createWingRig,
  isWingKey,
  type WingFlightMode,
  type WingRig,
} from '../../src/render/wingModels';

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

function measureRigStats(rig: WingRig): {
  meshes: number;
  vertices: number;
  maxHalfSpanX: number;
  transparentCount: number;
  hdrCount: number;
} {
  rig.root.updateMatrixWorld(true);
  const meshes = collectMeshes(rig.root);
  let vertices = 0;
  let maxHalfSpanX = 0;
  let transparentCount = 0;
  let hdrCount = 0;
  const v = new THREE.Vector3();

  for (const m of meshes) {
    assert.equal(m.geometry instanceof THREE.BoxGeometry, false, `${rig.key} must contain zero BoxGeometry meshes`);
    const pos = m.geometry.attributes.position as THREE.BufferAttribute;
    const nrm = m.geometry.attributes.normal as THREE.BufferAttribute;
    assert.ok(pos && pos.count >= 12, `${rig.key} mesh has valid position attribute`);
    assert.ok(nrm && nrm.count === pos.count, `${rig.key} mesh has matching vertex normals`);
    vertices += pos.count;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z), `${rig.key} finite world vertex`);
      if (Math.abs(v.x) > maxHalfSpanX) maxHalfSpanX = Math.abs(v.x);
    }

    const mat = m.material as THREE.MeshBasicMaterial;
    assert.notEqual(mat.blending, THREE.AdditiveBlending, `${rig.key} must not use AdditiveBlending whiteout`);
    if (mat.transparent) transparentCount++;
    if (mat.toneMapped === false) {
      hdrCount++;
      assert.ok(
        mat.color.r <= 2.2001 && mat.color.g <= 2.2001 && mat.color.b <= 2.2001,
        `${rig.key} HDR color must stay clamped <= 2.2 (got ${mat.color.r.toFixed(2)}, ${mat.color.g.toFixed(2)}, ${mat.color.b.toFixed(2)})`,
      );
    }
  }

  return { meshes: meshes.length, vertices, maxHalfSpanX, transparentCount, hdrCount };
}

test('src/render/wingModels.ts contains zero BoxGeometry references and covers all 6 mobility wing tiers', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/wingModels.ts');
  const source = fs.readFileSync(srcPath, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(source), false, 'src/render/wingModels.ts must not reference BoxGeometry');

  assert.equal(WING_KEYS.length, 6);
  assert.deepEqual(
    [...WING_KEYS],
    WING_LIST.map((w) => w.key),
    'WING_KEYS must match exact keys in src/data/mobility.ts',
  );
  assert.equal(isWingKey(''), false);
  assert.equal(isWingKey('nonexistent_wings'), false);
  assert.equal(createWingRig(''), null);
  assert.equal(createWingRig('nonexistent_wings'), null);
});

test('all 6 sculpted wing tiers build distinct multi-joint rigs with clamped HDR and escalating wingspans', () => {
  const statsByTier: { key: string; tier: number; meshes: number; vertices: number; span: number; transparent: number; hdr: number }[] = [];

  for (const spec of WING_LIST) {
    assert.equal(isWingKey(spec.key), true);
    const rig = createWingRig(spec.key);
    assert.ok(rig !== null, `createWingRig('${spec.key}') returns WingRig`);
    assert.equal(rig.key, spec.key);
    assert.equal(rig.tier, spec.tier);
    assert.ok(rig.harness && rig.wingL && rig.wingR && rig.shoulderL && rig.shoulderR && rig.elbowL && rig.elbowR && rig.tipL && rig.tipR);
    assert.ok(rig.lowerL && rig.lowerR, `${spec.key} has lower articulated wing tier`);

    // Unfurl in wide glide spread so bounding span measures true full wingspan
    rig.update(0, 1.0, { mode: 'glide', speed: 8, bank: 0 });
    const st = measureRigStats(rig);
    assert.ok(st.meshes >= 16, `${spec.key} uses rich multi-part sculpted geometry (got ${st.meshes} meshes)`);
    assert.ok(st.vertices >= 1200, `${spec.key} uses high-detail sculpted vertex geometry (got ${st.vertices} verts)`);

    // Verify all 4 modes clamp HDR <= 2.2 and never produce NaN
    for (const mode of ['idle', 'flap', 'glide', 'dive'] as WingFlightMode[]) {
      for (let step = 0; step < 8; step++) {
        rig.update(1 / 60, 1.0 + step * 0.08, {
          mode,
          speed: mode === 'dive' ? 16 : 9,
          vy: mode === 'flap' ? 10 : mode === 'dive' ? -14 : -1.5,
          bank: mode === 'glide' ? 0.85 : 0,
        });
      }
      measureRigStats(rig);
    }

    statsByTier.push({
      key: spec.key,
      tier: spec.tier,
      meshes: st.meshes,
      vertices: st.vertices,
      span: st.maxHalfSpanX,
      transparent: st.transparentCount,
      hdr: st.hdrCount,
    });

    // Tier-specific architectural signatures
    if (spec.key === 'leaf_glider') {
      assert.equal(st.hdrCount, 0, 'Tier 1 leaf_glider is organic matte with zero HDR glow');
      assert.equal(rig.halo, null);
    } else if (spec.key === 'sporeveil_wings') {
      assert.ok(st.hdrCount >= 8, `Tier 3 sporeveil_wings has bioluminescent eyespots & veins (got ${st.hdrCount} HDR meshes)`);
    } else if (spec.key === 'prismglass_wings') {
      assert.ok(st.transparentCount >= 24, `Tier 5 prismglass_wings has translucent stained-glass crystal vanes (got ${st.transparentCount})`);
      assert.ok(st.hdrCount >= 6, 'Tier 5 prismglass_wings has prismatic HDR accents');
    } else if (spec.key === 'solar_cairn_wings') {
      assert.ok(rig.halo !== null, 'Tier 6 solar_cairn_wings includes floating sculpted haloed scapular crest');
      assert.ok(collectMeshes(rig.halo).length >= 10, 'Tier 6 solar halo contains ring + 8 solar rays');
      const z0 = rig.halo.rotation.z;
      rig.update(0.1, 2.5, { mode: 'glide', speed: 10 });
      assert.notEqual(rig.halo.rotation.z, z0, 'Tier 6 solar halo rotates dynamically');
      assert.ok(st.meshes >= 60, `Tier 6 solar_cairn_wings has monumental triple-tier pinions (got ${st.meshes} meshes)`);
    }

    rig.dispose();
    assert.equal(rig.root.children.length, 0, `${spec.key} dispose clears root children cleanly`);
    // Second dispose & update after dispose are safe no-ops
    rig.dispose();
    rig.update(1 / 60, 3.0, { mode: 'flap' });
  }

  // Tier 6 Solar Cairn Wings spans wider than Tier 1 Leaf Glider
  const leaf = statsByTier[0];
  const solar = statsByTier[5];
  assert.ok(
    solar.span > leaf.span * 1.4,
    `Tier 6 solar wingspan (${solar.span.toFixed(2)}) should grandly exceed Tier 1 leaf glider (${leaf.span.toFixed(2)})`,
  );
});

test('articulated flight animation covers folded idle, explosive flap + tip flex, banked glide, and dive-slam tuck', () => {
  const rig = createWingRig('stormplume_wings')!;
  assert.ok(rig);

  // 1. Folded idle back-poise with subtle breathing sway
  rig.update(0, 0.0, { mode: 'idle', speed: 0 });
  const idleShY0 = rig.shoulderL.rotation.y;
  const idleElY0 = rig.elbowL.rotation.y;
  assert.ok(idleShY0 > 0.8, `idle folds shoulder back into heroic poise (got ${idleShY0.toFixed(2)} rad)`);
  assert.ok(idleElY0 > 0.3, `idle folds elbow inward (got ${idleElY0.toFixed(2)} rad)`);
  assert.ok(Math.abs(rig.shoulderL.rotation.y + rig.shoulderR.rotation.y) < 1e-5, 'idle mirrors L/R yaw symmetrically');

  let idleMinZ = Infinity, idleMaxZ = -Infinity;
  for (let i = 1; i <= 40; i++) {
    rig.update(0.05, i * 0.08, { mode: 'idle', speed: 0 });
    idleMinZ = Math.min(idleMinZ, rig.shoulderL.rotation.z);
    idleMaxZ = Math.max(idleMaxZ, rig.shoulderL.rotation.z);
  }
  assert.ok(idleMaxZ - idleMinZ > 0.04, `idle shows subtle breathing sway (${(idleMaxZ - idleMinZ).toFixed(3)} rad)`);

  // 2. Explosive wing-flap downstroke + secondary feather-tip flex
  let flapMinShZ = Infinity, flapMaxShZ = -Infinity;
  let flapMinTipZ = Infinity, flapMaxTipZ = -Infinity;
  for (let i = 0; i < 60; i++) {
    rig.update(1 / 60, 4.0 + i / 60, { mode: 'flap', vy: 8.5, speed: 5, bank: 0 });
    flapMinShZ = Math.min(flapMinShZ, rig.shoulderL.rotation.z);
    flapMaxShZ = Math.max(flapMaxShZ, rig.shoulderL.rotation.z);
    flapMinTipZ = Math.min(flapMinTipZ, rig.tipL.rotation.z);
    flapMaxTipZ = Math.max(flapMaxTipZ, rig.tipL.rotation.z);
  }
  assert.ok(
    flapMaxShZ - flapMinShZ > 0.9,
    `flap drives wide explosive downstroke sweep (range ${(flapMaxShZ - flapMinShZ).toFixed(2)} rad)`,
  );
  assert.ok(
    flapMaxTipZ - flapMinTipZ > 0.45,
    `flap drives secondary feather-tip flex & whip (range ${(flapMaxTipZ - flapMinTipZ).toFixed(2)} rad)`,
  );

  // 3. Wide sweeping glide-spread with responsive bank tilt
  for (let i = 0; i < 45; i++) {
    rig.update(1 / 60, 6.0 + i / 60, { mode: 'glide', speed: 10, vy: -1.5, bank: 0 });
  }
  const glideShY = rig.shoulderL.rotation.y;
  const glideElY = rig.elbowL.rotation.y;
  assert.ok(
    glideShY < idleShY0 - 0.55,
    `glide spreads shoulders wide (glide=${glideShY.toFixed(2)}, idle=${idleShY0.toFixed(2)})`,
  );
  assert.ok(
    glideElY < idleElY0 - 0.3,
    `glide unfurls elbows cleanly (glide=${glideElY.toFixed(2)}, idle=${idleElY0.toFixed(2)})`,
  );

  for (let i = 0; i < 45; i++) {
    rig.update(1 / 60, 7.0 + i / 60, { mode: 'glide', speed: 10, vy: -1.5, bank: 0.9 });
  }
  const rightBankRootZ = rig.root.rotation.z;
  const rightBankDiff = rig.shoulderL.rotation.z + rig.shoulderR.rotation.z;
  for (let i = 0; i < 60; i++) {
    rig.update(1 / 60, 8.0 + i / 60, { mode: 'glide', speed: 10, vy: -1.5, bank: -0.9 });
  }
  const leftBankRootZ = rig.root.rotation.z;
  const leftBankDiff = rig.shoulderL.rotation.z + rig.shoulderR.rotation.z;
  assert.ok(rightBankRootZ < -0.2 && leftBankRootZ > 0.2, `glide banks rig roll (${rightBankRootZ.toFixed(2)} vs ${leftBankRootZ.toFixed(2)})`);
  assert.ok(rightBankDiff > 0.25 && leftBankDiff < -0.25, `glide applies differential left/right wing bank lift (${rightBankDiff.toFixed(2)} vs ${leftBankDiff.toFixed(2)})`);

  // 4. Swept-back streamlined dive-slam tuck
  for (let i = 0; i < 45; i++) {
    rig.update(1 / 60, 10.0 + i / 60, { mode: 'dive', speed: 14, vy: -14, bank: 0 });
  }
  assert.ok(
    rig.shoulderL.rotation.y > idleShY0 + 0.15,
    `dive-slam rakes shoulders tightly aft (dive=${rig.shoulderL.rotation.y.toFixed(2)}, idle=${idleShY0.toFixed(2)})`,
  );
  assert.ok(
    rig.elbowL.rotation.y > idleElY0 + 0.08,
    `dive-slam tucks elbows sharply (dive=${rig.elbowL.rotation.y.toFixed(2)}, idle=${idleElY0.toFixed(2)})`,
  );
  assert.ok(rig.root.rotation.x < -0.15, `dive-slam pitches wing rig streamlined (${rig.root.rotation.x.toFixed(2)} rad)`);

  rig.dispose();
});

test('PlayerRender integrates sculpted WingRig cleanly, hides legacy box wings, swaps tiers, and animates flight modes', () => {
  const dummyItems = { isCube: () => false, get: () => new THREE.BufferGeometry() } as unknown as ItemModels;
  const dummyWorld = { getBlock: () => 0, getLight: () => 0xf0 } as unknown as World;
  const renderer = new PlayerRender(dummyItems);

  let currentWings = 'solar_cairn_wings';
  const makeInfo = (): PlayerInfo => ({
    slot: 1,
    name: 'Skyrunner',
    dim: 0,
    held: 'iron_sword',
    armor: ['skydancer_0', 'skydancer_1', 'skydancer_2'],
    level: 12,
    sk: '',
    bed: null,
    wings: currentWings,
    trinket: '',
    cape: '',
  });

  const renderFrame = (patch: Partial<PlayerView>, time: number): { rig: THREE.Group; wingAnchor: THREE.Group; hiddenWingBoxes: number } => {
    const v = Object.assign(new PlayerView(), {
      active: true,
      slot: 1,
      x: 2,
      y: 20,
      z: 3,
      px: 2,
      py: 20,
      pz: 3,
      flags: PF_GROUND,
      ...patch,
    });
    const scales: number[] = [];
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const batch = {
      add(m: THREE.Matrix4) {
        m.decompose(p, q, s);
        scales.push(Math.max(s.x, s.y, s.z));
      },
    } as unknown as BoxBatch;

    renderer.render(batch, [v], 1, time, makeInfo, dummyWorld, null, 1);
    const rig = renderer.group.children.find((c) => c.name === 'player_rig') as THREE.Group;
    assert.ok(rig, 'player_rig created');
    const wingAnchor = rig.children.find((c) => c.name === 'wing_anchor') as THREE.Group;
    assert.ok(wingAnchor, 'wing_anchor mounted on player_rig');
    const hiddenWingBoxes = scales.filter((sc) => sc <= 1e-3).length;
    return { rig, wingAnchor, hiddenWingBoxes };
  };

  // 1. Grounded idle with Solar Cairn Wings -> sculpted wing_rig visible & halo present; legacy wing boxes hidden
  const idleFrame = renderFrame({ flags: PF_GROUND }, 1.0);
  assert.equal(idleFrame.wingAnchor.visible, true);
  const solarRoot = idleFrame.wingAnchor.getObjectByName('wing_rig');
  assert.ok(solarRoot, 'sculpted wing_rig mounted inside wing_anchor');
  assert.ok(solarRoot.getObjectByName('wing_halo'), 'solar_cairn_wings halo present inside PlayerRender');
  const solarMeshes = collectMeshes(solarRoot);
  assert.ok(solarMeshes.length >= 60 && solarMeshes.every((m) => !(m.geometry instanceof THREE.BoxGeometry)));
  // 17 base PLAYER_PARTS + 10 legacy wingParts = 27 micro-scaled placeholders
  assert.ok(idleFrame.hiddenWingBoxes >= 27, `legacy wing boxes shrunk to hidden micro-scale (got ${idleFrame.hiddenWingBoxes})`);

  const shL = solarRoot.getObjectByName('wingShoulderL')!;
  const idleShY = shL.rotation.y;

  // 2. Soaring glide via PF_GLIDE -> spreads wings wide compared to idle
  for (let i = 1; i <= 30; i++) {
    renderFrame({ flags: PF_GLIDE, moving: 9, y: 20, py: 20.02 }, 1.0 + i / 60);
  }
  assert.ok(shL.rotation.y < idleShY - 0.5, `PlayerRender glide spreads WingRig (glide=${shL.rotation.y.toFixed(2)}, idle=${idleShY.toFixed(2)})`);

  // 3. Steep dive-slam plunge -> tucks WingRig sharply aft
  for (let i = 1; i <= 30; i++) {
    renderFrame({ flags: 0, moving: 10, fallV: 12, y: 18, py: 18.25 }, 2.0 + i / 60);
  }
  assert.ok(shL.rotation.y > idleShY + 0.1, `PlayerRender plunge tucks WingRig into dive-slam (dive=${shL.rotation.y.toFixed(2)})`);

  // 4. Climbing powered flight via PF_FLY -> flaps actively across frames
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 1; i <= 40; i++) {
    renderFrame({ flags: PF_FLY, moving: 4, y: 21, py: 20.85 }, 3.0 + i / 60);
    minZ = Math.min(minZ, shL.rotation.z);
    maxZ = Math.max(maxZ, shL.rotation.z);
  }
  assert.ok(maxZ - minZ > 0.6, `PlayerRender PF_FLY flaps WingRig actively (range ${(maxZ - minZ).toFixed(2)} rad)`);

  // 5. Swapping wings to Tier 1 leaf_glider replaces the rig cleanly (no halo, fewer meshes)
  currentWings = 'leaf_glider';
  const leafFrame = renderFrame({ flags: PF_GROUND }, 4.0);
  assert.equal(leafFrame.wingAnchor.visible, true);
  const leafRoot = leafFrame.wingAnchor.getObjectByName('wing_rig')!;
  assert.ok(leafRoot && leafRoot !== solarRoot, 'swapping wing key builds new sculpted WingRig');
  assert.equal(leafRoot.getObjectByName('wing_halo'), undefined, 'leaf_glider has no halo');

  // 6. Unequipping wings hides wing_anchor cleanly
  currentWings = '';
  const bareFrame = renderFrame({ flags: PF_GROUND }, 4.1);
  assert.equal(bareFrame.wingAnchor.visible, false, 'unequipping wings hides wing_anchor');

  renderer.dispose();
});
