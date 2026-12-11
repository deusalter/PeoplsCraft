// Unit tests & AAA craft audit for Sculpted 3D Tiered Offhand Shields,
// Parry Bucklers, Arcane Focuses & Back-Gear Props (`src/render/offhandModels.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  OFFHAND_ARCHETYPES,
  OFFHAND_KEYS,
  OFFHAND_MAX_HDR,
  buildOffhandModel,
  disposeOffhandModel,
  resolveOffhandArchetype,
  updateOffhandAnim,
  type OffhandKey,
  type OffhandRigData,
} from '../../src/render/offhandModels';

const REQUIRED_OFFHAND_KEYS: readonly OffhandKey[] = [
  'iron_kite_shield',
  'gold_aegis_buckler',
  'lumenite_bulwark',
  'aetherium_star_buckler',
  'hollow_obsidian_bastion',
  'eclipse_rift_ward',
  'ember_grimoire',
  'frost_astrolabe',
  'storm_conduit_orb',
  'void_reliquary_lantern',
  'ranger_quiver',
  'sovereign_scabbard',
];

const HDR_LIMIT = 1.8001;

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });
  return meshes;
}

function countTriangles(geo: THREE.BufferGeometry): number {
  if (geo.index) return Math.floor(geo.index.count / 3);
  const pos = geo.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function assertMaterialsClamped(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.ok(mat, `${label}: mesh material must exist`);
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: mesh "${obj.name}" must use THREE.NormalBlending (got blending=${mat.blending})`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: mesh "${obj.name}" must never use AdditiveBlending`,
      );

      const color = (mat as THREE.MeshBasicMaterial).color;
      if (color instanceof THREE.Color) {
        assert.ok(
          Number.isFinite(color.r) && Number.isFinite(color.g) && Number.isFinite(color.b),
          `${label}: material color must be finite`,
        );
        assert.ok(
          color.r >= 0 && color.g >= 0 && color.b >= 0 &&
          color.r <= HDR_LIMIT && color.g <= HDR_LIMIT && color.b <= HDR_LIMIT,
          `${label}: material color exceeded HDR clamp <= 1.80 (got ${color.r.toFixed(4)}, ${color.g.toFixed(4)}, ${color.b.toFixed(4)})`,
        );
      }

      const emissive = (mat as THREE.MeshStandardMaterial).emissive;
      if (emissive instanceof THREE.Color) {
        assert.ok(
          emissive.r >= 0 && emissive.g >= 0 && emissive.b >= 0 &&
          emissive.r <= HDR_LIMIT && emissive.g <= HDR_LIMIT && emissive.b <= HDR_LIMIT,
          `${label}: emissive color exceeded HDR clamp <= 1.80 (got ${emissive.r.toFixed(4)}, ${emissive.g.toFixed(4)}, ${emissive.b.toFixed(4)})`,
        );
      }
    }
  });
}

function assertFiniteTree(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const coords = [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ];
    for (const v of coords) {
      assert.ok(Number.isFinite(v), `${label}: non-finite local transform on "${obj.name || obj.type}"`);
    }
    const elems = obj.matrixWorld.elements;
    for (let i = 0; i < elems.length; i++) {
      assert.ok(Number.isFinite(elems[i]), `${label}: non-finite matrixWorld[${i}] on "${obj.name || obj.type}"`);
    }
  });
}

function snapshotRigPose(group: THREE.Group): number[] {
  const rig = group.userData.offhandRig as OffhandRigData;
  const targets: THREE.Object3D[] = [
    rig.core,
    rig.ringOuter,
    rig.ringInner,
    rig.sigil,
    rig.grip,
    ...Object.values(rig.extras),
  ];
  const out: number[] = [];
  for (const obj of targets) {
    out.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
  }
  return out;
}

function maxPoseDelta(a: readonly number[], b: readonly number[]): number {
  assert.equal(a.length, b.length, 'pose snapshots must have matching length');
  let maxD = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d > maxD) maxD = d;
  }
  return maxD;
}

// ============================================================================
// Test 1 — Static & Runtime AAA Craft Audit (All 12 Models)
// ============================================================================
test('static & runtime AAA craft audit passes for all 12 sculpted offhand models', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/offhandModels.ts');
  const source = fs.readFileSync(srcPath, 'utf8');

  assert.equal(/\bBoxGeometry\b/.test(source), false, 'src/render/offhandModels.ts must contain ZERO literal BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(source), false, 'src/render/offhandModels.ts must contain ZERO literal AdditiveBlending');
  assert.equal(
    /Math\.pow\s*\([^)]*,\s*2\.2\s*\)/.test(source),
    true,
    'src/render/offhandModels.ts must perform sRGB-to-linear Math.pow(..., 2.2) decoding',
  );

  assert.equal(OFFHAND_MAX_HDR, 1.8, 'OFFHAND_MAX_HDR must be strictly 1.8');
  assert.equal(OFFHAND_ARCHETYPES.length, 12, 'OFFHAND_ARCHETYPES must define all 12 models');
  assert.equal(OFFHAND_KEYS.length, 12, 'OFFHAND_KEYS must define all 12 keys');
  assert.deepEqual([...OFFHAND_KEYS], [...REQUIRED_OFFHAND_KEYS], 'OFFHAND_KEYS must match all 12 required keys');
  assert.deepEqual(
    OFFHAND_ARCHETYPES.map((a) => a.key),
    [...REQUIRED_OFFHAND_KEYS],
    'OFFHAND_ARCHETYPES must contain all 12 required keys',
  );

  for (const spec of OFFHAND_ARCHETYPES) {
    for (const c of spec.hdrBase) {
      assert.ok(c >= 0 && c <= 1.7801, `${spec.key}: hdrBase channel ${c} must stay <= 1.78`);
    }
    for (const c of spec.hdrPeak) {
      assert.ok(c >= 0 && c <= HDR_LIMIT, `${spec.key}: hdrPeak channel ${c} must stay <= 1.80`);
    }
  }

  const requiredParts = ['core', 'ringOuter', 'ringInner', 'sigil', 'grip'] as const;

  for (const key of REQUIRED_OFFHAND_KEYS) {
    const group = buildOffhandModel(key);
    assert.equal(group.name, key, `${key}: root group name must match key`);

    const rig = group.userData.offhandRig as OffhandRigData | undefined;
    assert.ok(rig, `${key}: userData.offhandRig must be populated`);
    assert.equal(rig.key, key);

    for (const partName of requiredParts) {
      const part = group.getObjectByName(partName);
      assert.ok(part, `${key}: named articulated child "${partName}" must exist`);
      assert.equal(part, rig[partName], `${key}: rig.${partName} must match named child "${partName}"`);
    }

    const meshes = collectMeshes(group);
    assert.ok(meshes.length >= 6, `${key}: expected >= 6 sculpted meshes (got ${meshes.length})`);

    let totalTriangles = 0;
    for (const mesh of meshes) {
      assert.equal(mesh.geometry instanceof THREE.BoxGeometry, false, `${key}: mesh "${mesh.name}" must not use BoxGeometry`);
      assert.notEqual(mesh.geometry.type, 'BoxGeometry', `${key}: geometry.type must not be BoxGeometry`);

      const pos = mesh.geometry.getAttribute('position');
      const nrm = mesh.geometry.getAttribute('normal');
      assert.ok(pos && pos.count >= 3, `${key}: mesh "${mesh.name}" must have valid position attribute`);
      assert.ok(nrm && nrm.count === pos.count, `${key}: mesh "${mesh.name}" must have matching vertex normals`);

      const colorAttr = mesh.geometry.getAttribute('color');
      if (colorAttr) {
        for (let i = 0; i < colorAttr.count; i++) {
          const r = colorAttr.getX(i);
          const g = colorAttr.getY(i);
          const b = colorAttr.getZ(i);
          assert.ok(
            Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) &&
            r >= 0 && g >= 0 && b >= 0 &&
            r <= HDR_LIMIT && g <= HDR_LIMIT && b <= HDR_LIMIT,
            `${key}: vertex color out of bounds (${r}, ${g}, ${b})`,
          );
        }
      }

      totalTriangles += countTriangles(mesh.geometry);
    }

    assert.ok(totalTriangles >= 250, `${key}: expected >= 250 sculpted triangles (got ${totalTriangles})`);

    assertMaterialsClamped(group, `${key}@rest`);
    assertFiniteTree(group, `${key}@rest`);

    const box = new THREE.Box3().setFromObject(group);
    assert.equal(box.isEmpty(), false, `${key}: bounding box must be non-empty`);
    const size = new THREE.Vector3();
    box.getSize(size);
    assert.ok(
      Number.isFinite(size.x) && Number.isFinite(size.y) && Number.isFinite(size.z),
      `${key}: bounding box size must be finite`,
    );
    assert.ok(
      size.x > 0.04 && size.y > 0.04 && size.z > 0.02 && Math.max(size.x, size.y, size.z) >= 0.18,
      `${key}: bounding box must be non-degenerate sculpted 3D volume (got ${size.x.toFixed(3)} x ${size.y.toFixed(3)} x ${size.z.toFixed(3)})`,
    );

    disposeOffhandModel(group);
    assert.equal(group.userData.offhandDisposed, true, `${key}: disposeOffhandModel must mark offhandDisposed`);
  }
});

// ============================================================================
// Test 2 — updateOffhandAnim Articulation, Finite Transforms & HDR Clamp
// ============================================================================
test('updateOffhandAnim articulates smoothly with finite transforms and strictly clamped HDR <= 1.80 across all states', () => {
  const states: readonly { name: string; t: number; guardK: number; deflectK: number; channelK: number }[] = [
    { name: 'idle_0', t: 0.0, guardK: 0, deflectK: 0, channelK: 0 },
    { name: 'idle_1', t: 1.2, guardK: 0, deflectK: 0, channelK: 0 },
    { name: 'guard', t: 1.6, guardK: 1, deflectK: 0, channelK: 0 },
    { name: 'deflect', t: 1.8, guardK: 0.6, deflectK: 1, channelK: 0 },
    { name: 'channel', t: 2.4, guardK: 0, deflectK: 0, channelK: 1 },
    { name: 'peak', t: 3.0, guardK: 1, deflectK: 1, channelK: 1 },
  ];

  for (const key of REQUIRED_OFFHAND_KEYS) {
    const group = buildOffhandModel(key);
    const rig = group.userData.offhandRig as OffhandRigData;
    const snapshots: Record<string, number[]> = {};

    for (const st of states) {
      updateOffhandAnim(group, st.t, st.guardK, st.deflectK, st.channelK);
      assertFiniteTree(group, `${key}@${st.name}`);
      assertMaterialsClamped(group, `${key}@${st.name}`);

      for (const m of [...rig.hdrMats, ...rig.secondaryHdrMats]) {
        assert.ok(
          m.color.r >= 0 && m.color.g >= 0 && m.color.b >= 0 &&
          m.color.r <= HDR_LIMIT && m.color.g <= HDR_LIMIT && m.color.b <= HDR_LIMIT,
          `${key}@${st.name}: HDR material exceeded 1.80 (${m.color.r.toFixed(4)}, ${m.color.g.toFixed(4)}, ${m.color.b.toFixed(4)})`,
        );
      }
      snapshots[st.name] = snapshotRigPose(group);
    }

    // Continuous time-driven idle motion (idle_0 -> idle_1)
    const idleMotion = maxPoseDelta(snapshots.idle_0, snapshots.idle_1);
    assert.ok(
      idleMotion > 1e-4,
      `${key}: expected measurable idle articulation between t=0.0 and t=1.2 (got delta=${idleMotion.toFixed(6)})`,
    );

    // Distinct combat articulation across guard / deflect / channel / peak vs idle
    const guardDelta = maxPoseDelta(snapshots.idle_1, snapshots.guard);
    const deflectDelta = maxPoseDelta(snapshots.idle_1, snapshots.deflect);
    const channelDelta = maxPoseDelta(snapshots.idle_1, snapshots.channel);
    const peakDelta = maxPoseDelta(snapshots.idle_1, snapshots.peak);
    const bestCombatDelta = Math.max(guardDelta, deflectDelta, channelDelta, peakDelta);
    assert.ok(
      bestCombatDelta > 0.015,
      `${key}: expected distinct combat articulation across guard/deflect/channel/peak (max delta=${bestCombatDelta.toFixed(5)})`,
    );

    // Fixed-timestamp check: combat weights (1,1,1) vs (0,0,0) at the same t=1.6 must drive real response
    updateOffhandAnim(group, 1.6, 0, 0, 0);
    const sameTIdle = snapshotRigPose(group);
    updateOffhandAnim(group, 1.6, 1, 1, 1);
    const sameTPeak = snapshotRigPose(group);
    assertFiniteTree(group, `${key}@sameT_peak`);
    assertMaterialsClamped(group, `${key}@sameT_peak`);
    const weightDelta = maxPoseDelta(sameTIdle, sameTPeak);
    assert.ok(
      weightDelta > 1e-3,
      `${key}: combat weights (guardK/deflectK/channelK) must articulate rig at fixed t=1.6 (got delta=${weightDelta.toFixed(6)})`,
    );

    disposeOffhandModel(group);
  }
});

// ============================================================================
// Test 3 — resolveOffhandArchetype Comprehensive Coverage (All 12 Archetypes)
// ============================================================================
test('resolveOffhandArchetype resolves all 12 archetypes across weapons, tiers, relics, and direct keys', () => {
  const seen = new Set<OffhandKey>();
  const check = (
    expected: OffhandKey,
    weapon: string | null | undefined,
    tier: number | string | null | undefined,
    relic?: string | null,
    note?: string,
  ): void => {
    const got = resolveOffhandArchetype(weapon, tier, relic);
    assert.equal(got, expected, `${note ?? `${weapon}/${tier}/${relic ?? ''}`}: expected ${expected}, got ${got}`);
    seen.add(got);
  };

  // 1. Direct OffhandKey pass-through on relicId and heldWeaponId (including case/whitespace)
  for (const key of REQUIRED_OFFHAND_KEYS) {
    check(key, 'iron_sword', 2, key, `direct relic override ${key}`);
    check(key, key, 10, null, `direct weapon override ${key}`);
    check(key, null, 0, `  ${key.toUpperCase()}  `, `case-insensitive relic override ${key}`);
  }

  // 2. Bows & crossbows -> ranger_quiver regardless of tier
  for (const bow of ['oak_bow', 'iron_longbow', 'shortbow_t3', 'eclipse_crossbow', 'recurve_bow', 'ranged_sling']) {
    check('ranger_quiver', bow, 10, null, `ranged weapon ${bow}`);
  }

  // 3. Greatswords, odachi & halberds -> sovereign_scabbard regardless of tier
  for (const heavy of ['iron_greatsword', 'eclipse_odachi', 'frost_halberd', 'obsidian_claymore', 'solar_glaive', 'void_scythe']) {
    check('sovereign_scabbard', heavy, 2, null, `heavy two-hander ${heavy}`);
  }

  // 4. Staves, wands & tomes across elemental keywords -> all 4 arcane focuses
  check('ember_grimoire', 'ember_staff', 2, null, 'ember staff');
  check('ember_grimoire', 'solar_wand', 8, null, 'solar wand');
  check('ember_grimoire', 'cinder_tome', 1, null, 'cinder tome');
  check('frost_astrolabe', 'frost_staff', 2, null, 'frost staff');
  check('frost_astrolabe', 'glacier_wand', 9, null, 'glacier wand');
  check('frost_astrolabe', 'lumenite_scepter', 3, null, 'lumenite scepter');
  check('storm_conduit_orb', 'storm_staff', 2, null, 'storm staff');
  check('storm_conduit_orb', 'tempest_wand', 3, null, 'tempest wand');
  check('storm_conduit_orb', 'aether_catalyst', 1, null, 'aether catalyst');
  check('void_reliquary_lantern', 'void_staff', 1, null, 'void staff');
  check('void_reliquary_lantern', 'eclipse_tome', 2, null, 'eclipse tome');
  check('void_reliquary_lantern', 'shadow_wand', 4, null, 'shadow wand');

  // Neutral arcane weapon tier progression across tiers 0..10
  const expectedFocusByTier: Record<number, OffhandKey> = {
    0: 'ember_grimoire',
    1: 'ember_grimoire',
    2: 'ember_grimoire',
    3: 'ember_grimoire',
    4: 'ember_grimoire',
    5: 'frost_astrolabe',
    6: 'storm_conduit_orb',
    7: 'storm_conduit_orb',
    8: 'void_reliquary_lantern',
    9: 'void_reliquary_lantern',
    10: 'void_reliquary_lantern',
  };
  for (let tier = 0; tier <= 10; tier++) {
    check(expectedFocusByTier[tier], 'oak_staff', tier, null, `neutral staff tier ${tier}`);
  }

  // 5. Melee weapons across numeric tiers 0..10 -> all 6 tiered shields & bucklers
  const expectedShieldByTier: Record<number, OffhandKey> = {
    0: 'iron_kite_shield',
    1: 'iron_kite_shield',
    2: 'iron_kite_shield',
    3: 'gold_aegis_buckler',
    4: 'gold_aegis_buckler',
    5: 'lumenite_bulwark',
    6: 'aetherium_star_buckler',
    7: 'aetherium_star_buckler',
    8: 'hollow_obsidian_bastion',
    9: 'eclipse_rift_ward',
    10: 'eclipse_rift_ward',
  };
  for (let tier = 0; tier <= 10; tier++) {
    check(expectedShieldByTier[tier], 'steel_sword', tier, null, `melee sword tier ${tier}`);
  }

  // String tier names -> all 6 shields
  check('iron_kite_shield', 'sword', 'iron', null, 'string tier iron');
  check('gold_aegis_buckler', 'sword', 'gold', null, 'string tier gold');
  check('gold_aegis_buckler', 'sword', 'cinder', null, 'string tier cinder');
  check('lumenite_bulwark', 'sword', 'lumenite', null, 'string tier lumenite');
  check('aetherium_star_buckler', 'sword', 'aetherium', null, 'string tier aetherium');
  check('aetherium_star_buckler', 'sword', 'skydancer', null, 'string tier skydancer');
  check('hollow_obsidian_bastion', 'sword', 'hollow_obsidian', null, 'string tier hollow_obsidian');
  check('hollow_obsidian_bastion', 'sword', 'umbrite', null, 'string tier umbrite');
  check('eclipse_rift_ward', 'sword', 'eclipse', null, 'string tier eclipse');
  check('eclipse_rift_ward', 'sword', 'prism', null, 'string tier prism');

  // 6. Explicit relic keyword overrides take precedence over weapon & tier
  check('ember_grimoire', 'iron_sword', 10, 'cinder_pyre_charm', 'relic ember override');
  check('frost_astrolabe', 'iron_sword', 10, 'frost_lens', 'relic frost override');
  check('storm_conduit_orb', 'iron_sword', 1, 'storm_capacitor', 'relic storm override');
  check('void_reliquary_lantern', 'iron_sword', 1, 'rift_lantern_charm', 'relic void lantern override');
  check('ranger_quiver', 'iron_sword', 10, 'ranger_arrow_seal', 'relic quiver override');
  check('sovereign_scabbard', 'oak_bow', 1, 'sovereign_sheath_pin', 'relic scabbard override');
  check('eclipse_rift_ward', 'oak_bow', 1, 'eclipse_ward_crest', 'relic eclipse ward override');
  check('hollow_obsidian_bastion', 'oak_bow', 1, 'obsidian_bastion_seal', 'relic obsidian bastion override');
  check('aetherium_star_buckler', 'oak_bow', 1, 'aether_crest', 'relic aether buckler override');
  check('lumenite_bulwark', 'oak_bow', 1, 'lumenite_seal', 'relic lumenite bulwark override');
  check('gold_aegis_buckler', 'oak_bow', 1, 'aegis_pin', 'relic gold aegis override');
  check('iron_kite_shield', 'oak_bow', 10, 'iron_kite_pin', 'relic iron kite override');

  // Default fallback when omitted
  check('iron_kite_shield', undefined, undefined, undefined, 'empty default fallback');

  assert.equal(seen.size, 12, 'resolver test must exercise all 12 OffhandKey archetypes');
});

// ============================================================================
// Test 4 — Clean Idempotent disposeOffhandModel
// ============================================================================
test('disposeOffhandModel cleanly detaches all 12 models, frees GPU resources once, and makes post-dispose updates safe no-ops', () => {
  const scene = new THREE.Scene();
  const built: {
    key: OffhandKey;
    group: THREE.Group;
    uniqueGeos: Set<THREE.BufferGeometry>;
    uniqueMats: Set<THREE.Material>;
    geoDisposeCounts: Map<THREE.BufferGeometry, number>;
    matDisposeCounts: Map<THREE.Material, number>;
  }[] = [];

  for (const key of REQUIRED_OFFHAND_KEYS) {
    const group = buildOffhandModel(key);
    updateOffhandAnim(group, 1.1, 0.5, 0.25, 0.75);
    scene.add(group);

    const uniqueGeos = new Set<THREE.BufferGeometry>();
    const uniqueMats = new Set<THREE.Material>();
    const geoDisposeCounts = new Map<THREE.BufferGeometry, number>();
    const matDisposeCounts = new Map<THREE.Material, number>();

    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.geometry && !uniqueGeos.has(obj.geometry)) {
        const g = obj.geometry;
        uniqueGeos.add(g);
        const orig = g.dispose.bind(g);
        g.dispose = () => {
          geoDisposeCounts.set(g, (geoDisposeCounts.get(g) ?? 0) + 1);
          orig();
        };
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !uniqueMats.has(m)) {
          uniqueMats.add(m);
          const orig = m.dispose.bind(m);
          m.dispose = () => {
            matDisposeCounts.set(m, (matDisposeCounts.get(m) ?? 0) + 1);
            orig();
          };
        }
      }
    });

    built.push({ key, group, uniqueGeos, uniqueMats, geoDisposeCounts, matDisposeCounts });
  }

  assert.equal(scene.children.length, 12, 'all 12 offhand models must be attached to scene');

  for (const entry of built) {
    const poseBeforeDispose = snapshotRigPose(entry.group);

    // Call dispose twice to verify idempotence
    assert.doesNotThrow(() => {
      disposeOffhandModel(entry.group);
      disposeOffhandModel(entry.group);
    }, `${entry.key}: double disposeOffhandModel must not throw`);

    assert.equal(entry.group.userData.offhandDisposed, true, `${entry.key}: userData.offhandDisposed must be true`);
    assert.equal(entry.group.parent, null, `${entry.key}: disposed model must be detached from parent scene`);

    for (const g of entry.uniqueGeos) {
      assert.equal(entry.geoDisposeCounts.get(g), 1, `${entry.key}: every unique geometry must be disposed exactly once`);
    }
    for (const m of entry.uniqueMats) {
      assert.equal(entry.matDisposeCounts.get(m), 1, `${entry.key}: every unique material must be disposed exactly once`);
    }

    // Subsequent updateOffhandAnim must not throw or mutate disposed model transforms
    assert.doesNotThrow(() => {
      updateOffhandAnim(entry.group, 4.75, 1, 1, 1);
    }, `${entry.key}: updateOffhandAnim after dispose must not throw`);

    const poseAfterDispose = snapshotRigPose(entry.group);
    assert.equal(
      maxPoseDelta(poseBeforeDispose, poseAfterDispose),
      0,
      `${entry.key}: updateOffhandAnim must not mutate transforms of a disposed model`,
    );
  }

  assert.equal(scene.children.length, 0, 'scene must be completely empty after disposing all 12 models');
});

// ============================================================================
// Test 5 — Regression Guards: Open Eclipse Rift & Unified Shield Outer Bezels
// ============================================================================
test('eclipse_rift_ward keeps central singularity rift open and shields keep solid bezels in core', () => {
  // 1. Verify eclipse_rift_ward lunar wing plates have zero vertices/triangles crossing x = 0
  const eclipse = buildOffhandModel('eclipse_rift_ward');
  const wingsMesh = eclipse.getObjectByName('eclipse_ward_lunar_wings');
  assert.ok(wingsMesh instanceof THREE.Mesh, 'eclipse_ward_lunar_wings mesh must exist');
  const pos = wingsMesh.geometry.getAttribute('position');
  assert.ok(pos && pos.count >= 9, 'eclipse_ward_lunar_wings must have non-empty positions');

  const triCount = Math.floor(pos.count / 3);
  for (let t = 0; t < triCount; t++) {
    const x0 = pos.getX(t * 3);
    const x1 = pos.getX(t * 3 + 1);
    const x2 = pos.getX(t * 3 + 2);
    const minX = Math.min(x0, x1, x2);
    const maxX = Math.max(x0, x1, x2);
    assert.ok(
      maxX <= -0.075 || minX >= 0.075,
      `eclipse_ward_lunar_wings triangle ${t} must stay strictly outside central rift x=0 (got x in [${minX.toFixed(4)}, ${maxX.toFixed(4)}])`,
    );
  }
  disposeOffhandModel(eclipse);

  // 2. Verify all 6 shields attach solid metallic outer bezels to rig.core and keep HDR ward rings in rig.ringOuter
  const shieldBezelChecks: readonly { key: OffhandKey; bezelName: string }[] = [
    { key: 'iron_kite_shield', bezelName: 'iron_kite_outer_bezel' },
    { key: 'gold_aegis_buckler', bezelName: 'gold_aegis_outer_bezel' },
    { key: 'lumenite_bulwark', bezelName: 'lumenite_bulwark_outer_bezel' },
    { key: 'aetherium_star_buckler', bezelName: 'aetherium_star_outer_bezel' },
    { key: 'hollow_obsidian_bastion', bezelName: 'obsidian_bastion_outer_bezel' },
    { key: 'eclipse_rift_ward', bezelName: 'eclipse_ward_outer_bezel' },
  ];

  for (const { key, bezelName } of shieldBezelChecks) {
    const group = buildOffhandModel(key);
    const rig = group.userData.offhandRig as OffhandRigData;
    const bezel = rig.core.getObjectByName(bezelName);
    assert.ok(bezel instanceof THREE.Mesh, `${key}: solid bezel "${bezelName}" must be attached to rig.core`);
    assert.equal(
      rig.ringOuter.getObjectByName(bezelName),
      undefined,
      `${key}: solid bezel "${bezelName}" must not detach inside rig.ringOuter`,
    );

    const outerMeshes = collectMeshes(rig.ringOuter);
    assert.ok(outerMeshes.length >= 1, `${key}: rig.ringOuter must still contain HDR ward ring mesh(es)`);
    for (const m of outerMeshes) {
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      assert.equal(
        (mat as THREE.MeshBasicMaterial).toneMapped,
        false,
        `${key}: rig.ringOuter mesh "${m.name}" should be an HDR energy ward (toneMapped: false)`,
      );
    }
    disposeOffhandModel(group);
  }
});
