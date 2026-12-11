// Milestone B10 Mastery Tests — Rideable Mounts (`MountView`) & Boss-Spirit Echo Companions (`EchoView`):
// 1. Strict AAA Craft Audit (zero BoxGeometry, zero AdditiveBlending, HDR <= 1.8001 across all mounts, echoes, trails & world FX)
// 2. Mount Multi-Joint Gait, Barding & Articulation Mastery (all 3 mounts)
// 3. Mount Grounding Bounds (minY >= -0.15 on grounded idle & 24 gallop frames; <= 0.35 for grounded Hound & Strider)
// 4. Pooled Hoof-Impact Dust Rings & Elemental Dash Wake Ribbons (all 3 mounts + clean dismount reset)
// 5. Boss-Spirit Echo Strike Choreography (Anticipation -> Explosive Snap -> Recovery) & Live Motion Trails (all 5 echoes + pulse)
// 6. Clean Idempotent dispose() on both MountView and EchoView
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { MountView, type MountKey } from '../../src/render/mountView';
import { EchoView, ECHO_KEYS, type EchoKey } from '../../src/render/echoView';

const ALL_MOUNTS: readonly MountKey[] = [
  'ash_hound_whistle',
  'cloud_strider_bridle',
  'astral_hoverboard',
];

const STRICT_HDR_CAP = 1.8001;

interface TransformSnapshot {
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
}

function snapTransform(obj: THREE.Object3D): TransformSnapshot {
  return {
    px: obj.position.x,
    py: obj.position.y,
    pz: obj.position.z,
    rx: obj.rotation.x,
    ry: obj.rotation.y,
    rz: obj.rotation.z,
    sx: obj.scale.x,
    sy: obj.scale.y,
    sz: obj.scale.z,
  };
}

function transformDelta(a: TransformSnapshot, b: TransformSnapshot): number {
  const dp = Math.hypot(a.px - b.px, a.py - b.py, a.pz - b.pz);
  const dr = Math.hypot(a.rx - b.rx, a.ry - b.ry, a.rz - b.rz);
  const ds = Math.hypot(a.sx - b.sx, a.sy - b.sy, a.sz - b.sz);
  return dp + dr + ds;
}

function rangeOf(values: readonly number[]): number {
  return Math.max(...values) - Math.min(...values);
}

/**
 * Traverses every Mesh under `root` (including `scene`, `worldFxGroup`, and trail ribbons)
 * and enforces:
 * - ZERO `BoxGeometry`
 * - ZERO `AdditiveBlending` (`material.blending === THREE.NormalBlending`)
 * - ALL `MeshBasicMaterial` / `MeshStandardMaterial` color channels and
 *   `ShaderMaterial` `uRimColor` / `uCoreColor` uniform channels finite and <= 1.8001.
 */
function auditSceneCraft(
  root: THREE.Object3D,
  extraMeshes: readonly THREE.Mesh[],
  context: string,
): { meshCount: number; materialCount: number; peakHdr: number } {
  const seenMeshes = new Set<THREE.Mesh>();
  const seenMats = new Set<THREE.Material>();
  let peakHdr = 0;

  const inspectColor = (c: THREE.Color | THREE.Vector3, owner: string, prop: string): void => {
    const r = c instanceof THREE.Color ? c.r : c.x;
    const g = c instanceof THREE.Color ? c.g : c.y;
    const b = c instanceof THREE.Color ? c.b : c.z;
    assert.ok(
      Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b),
      `${context}: non-finite ${prop} on "${owner}"`,
    );
    assert.ok(
      r >= 0 && g >= 0 && b >= 0,
      `${context}: negative ${prop} channel on "${owner}" (${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)})`,
    );
    peakHdr = Math.max(peakHdr, r, g, b);
    assert.ok(
      r <= STRICT_HDR_CAP && g <= STRICT_HDR_CAP && b <= STRICT_HDR_CAP,
      `${context}: ${prop} on "${owner}" exceeds strict 1.8 cap (${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`,
    );
  };

  const inspectMesh = (mesh: THREE.Mesh): void => {
    if (seenMeshes.has(mesh)) return;
    seenMeshes.add(mesh);

    const owner = mesh.name || mesh.type;
    assert.equal(
      mesh.geometry instanceof THREE.BoxGeometry || mesh.geometry.type === 'BoxGeometry',
      false,
      `${context}: mesh "${owner}" uses forbidden BoxGeometry`,
    );

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seenMats.has(mat)) continue;
      seenMats.add(mat);

      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${context}: material on "${owner}" uses forbidden AdditiveBlending`,
      );
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${context}: material on "${owner}" must use NormalBlending (got blending=${mat.blending})`,
      );

      if (mat instanceof THREE.MeshBasicMaterial || mat instanceof THREE.MeshStandardMaterial) {
        inspectColor(mat.color, owner, 'color');
        if (mat instanceof THREE.MeshStandardMaterial) {
          inspectColor(mat.emissive, owner, 'emissive');
        }
      } else if (mat instanceof THREE.ShaderMaterial && mat.uniforms) {
        for (const uniformName of ['uCoreColor', 'uRimColor'] as const) {
          const u = mat.uniforms[uniformName];
          if (u && (u.value instanceof THREE.Color || u.value instanceof THREE.Vector3)) {
            inspectColor(u.value, owner, `uniforms.${uniformName}`);
          }
        }
      } else if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        inspectColor((mat as { color: THREE.Color }).color, owner, 'color');
      }
    }
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) inspectMesh(obj);
  });
  for (const mesh of extraMeshes) {
    inspectMesh(mesh);
  }

  return { meshCount: seenMeshes.size, materialCount: seenMats.size, peakHdr };
}

/**
 * Computes an exact world-space bounding box strictly across visible meshes under `root`,
 * skipping any hidden sub-mount or hidden FX subtree.
 */
function computeVisibleBox3(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const total = new THREE.Box3();
  const meshBox = new THREE.Box3();

  const visit = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh) {
      meshBox.setFromObject(obj);
      if (!meshBox.isEmpty()) {
        total.union(meshBox);
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      visit(obj.children[i]);
    }
  };

  visit(root);
  return total;
}

/** Finds a child by name first, falling back to a structural finder if an internal sub-group is unnamed. */
function findRigNode(
  root: THREE.Object3D,
  name: string,
  fallback?: () => THREE.Object3D | null | undefined,
): THREE.Object3D {
  const byName = root.getObjectByName(name);
  if (byName) return byName;
  const viaFallback = fallback?.() ?? null;
  assert.ok(viaFallback, `expected articulated node "${name}"`);
  return viaFallback;
}

// ============================================================================
// TEST 1: Strict AAA Craft Audit (Mounts + Echoes + Trails + World FX)
// ============================================================================
test('B10 Test 1: Strict AAA Craft Audit across all 3 mounts, 5 echoes, live trail ribbons, and world FX', (ctx) => {
  const mountSrcPath = path.resolve(process.cwd(), 'src/render/mountView.ts');
  const echoSrcPath = path.resolve(process.cwd(), 'src/render/echoView.ts');
  const mountSrc = fs.readFileSync(mountSrcPath, 'utf8');
  const echoSrc = fs.readFileSync(echoSrcPath, 'utf8');

  assert.equal(/BoxGeometry/.test(mountSrc), false, 'src/render/mountView.ts must not contain literal BoxGeometry');
  assert.equal(/AdditiveBlending/.test(mountSrc), false, 'src/render/mountView.ts must not contain literal AdditiveBlending');
  assert.equal(/BoxGeometry/.test(echoSrc), false, 'src/render/echoView.ts must not contain literal BoxGeometry');
  assert.equal(/AdditiveBlending/.test(echoSrc), false, 'src/render/echoView.ts must not contain literal AdditiveBlending');

  const scene = new THREE.Scene();
  const mount = new MountView(scene);
  const echo = new EchoView(scene);

  assert.ok(mount.worldFxGroup instanceof THREE.Group, 'MountView exposes readonly worldFxGroup');
  assert.equal(scene.children.includes(mount.worldFxGroup), true, 'MountView attaches worldFxGroup to scene');

  const mountTrails = mount.getTrailMeshes();
  const echoTrails = echo.getTrailMeshes();
  assert.ok(mountTrails.length > 0, `MountView.getTrailMeshes() must return trail ribbons (got ${mountTrails.length})`);
  assert.ok(echoTrails.length > 0, `EchoView.getTrailMeshes() must return trail ribbons (got ${echoTrails.length})`);

  const allTrails = [...mountTrails, ...echoTrails];
  let globalPeakHdr = 0;

  const audit = (label: string): void => {
    const res = auditSceneCraft(scene, allTrails, label);
    globalPeakHdr = Math.max(globalPeakHdr, res.peakHdr);
    assert.ok(res.meshCount >= 100, `${label}: expected rich scene mesh count (got ${res.meshCount})`);
  };

  audit('constructor');

  // Sweep all 3 mounts across idle, gallop, sprint, leap, and landing
  let t = 0;
  let mz = 0;
  for (const key of ALL_MOUNTS) {
    // Idle
    for (let i = 0; i < 4; i++) {
      t += 0.04;
      mount.update(0.04, t, key, 0, 0, mz, 0, 0, 0, 0, true, false);
    }
    audit(`${key}:idle`);

    // Gallop
    for (let i = 0; i < 10; i++) {
      t += 0.04;
      mz -= 9.0 * 0.04;
      mount.update(0.04, t, key, 0, 0, mz, 0.15 * Math.sin(i * 0.3), 0, 0, -9.0, true, false);
    }
    audit(`${key}:gallop`);

    // Sprint
    for (let i = 0; i < 10; i++) {
      t += 0.04;
      mz -= 14.5 * 0.04;
      mount.update(0.04, t, key, 0, 0, mz, -0.25 * Math.sin(i * 0.3), 0, 0, -14.5, true, false);
    }
    audit(`${key}:sprint`);

    // Leap (rise + fall)
    for (let i = 0; i < 6; i++) {
      t += 0.04;
      mz -= 10.0 * 0.04;
      const vy = 5.5 - i * 2.2;
      mount.update(0.04, t, key, 0, Math.max(0.2, 1.5 - Math.abs(i - 2.5) * 0.4), mz, 0, 0, vy, -10.0, false, false);
    }
    audit(`${key}:leap`);

    // Landing
    for (let i = 0; i < 4; i++) {
      t += 0.04;
      mz -= 6.0 * 0.04;
      mount.update(0.04, t, key, 0, 0, mz, 0, 0, 0, -6.0, true, false);
    }
    audit(`${key}:landing`);
  }

  // Sweep all 5 echoes across idle, strike (anticipation, snap, recovery), and pulse
  for (const echoKey of ECHO_KEYS) {
    for (let i = 0; i < 4; i++) {
      t += 0.02;
      echo.update(0.02, t, echoKey, 0, 2, 0, 0);
    }
    audit(`${echoKey}:idle`);

    echo.strike(0.55);
    // Anticipation (t ~ 0.08s)
    for (let i = 0; i < 4; i++) {
      t += 0.02;
      echo.update(0.02, t, echoKey, 0, 2, 0, 0);
    }
    audit(`${echoKey}:strike_anticipation`);

    // Explosive snap (t ~ 0.22s)
    for (let i = 0; i < 7; i++) {
      t += 0.02;
      echo.update(0.02, t, echoKey, 0, 2, 0, 0);
    }
    audit(`${echoKey}:strike_snap`);

    // Recovery (t ~ 0.46s -> 0.62s)
    for (let i = 0; i < 12; i++) {
      t += 0.02;
      echo.update(0.02, t, echoKey, 0, 2, 0, 0);
    }
    audit(`${echoKey}:strike_recovery`);

    // Pulse surge
    echo.pulse();
    for (let i = 0; i < 10; i++) {
      t += 0.025;
      echo.update(0.025, t, echoKey, i * 0.3, 2, -i * 0.4, i * 0.15);
      audit(`${echoKey}:pulse[${i}]`);
    }
  }

  assert.ok(globalPeakHdr <= STRICT_HDR_CAP, `peak HDR exceeded 1.8001 (got ${globalPeakHdr.toFixed(4)})`);
  ctx.diagnostic(`peakHDR=${globalPeakHdr.toFixed(4)}, mountTrails=${mountTrails.length}, echoTrails=${echoTrails.length}`);

  mount.dispose();
  echo.dispose();
});

// ============================================================================
// TEST 2: Mount Multi-Joint Gait, Barding & Articulation Mastery (All 3 Mounts)
// ============================================================================
test('B10 Test 2: Mount Multi-Joint Gait, Barding & Articulation Mastery across all 3 mounts', () => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  // -------------------------------------------------------------------------
  // 2A. Cinder Hound (`ash_hound_whistle`)
  // -------------------------------------------------------------------------
  const houndRoot = mount.group.getObjectByName('ash_hound_whistle');
  assert.ok(houndRoot, 'ash_hound_whistle sub-group exists');

  for (const legName of ['legFL', 'legFR', 'legBL', 'legBR'] as const) {
    const hip = houndRoot.getObjectByName(legName);
    const thigh = houndRoot.getObjectByName(`${legName}_thigh`);
    const knee = houndRoot.getObjectByName(`${legName}_knee`);
    const shin = houndRoot.getObjectByName(`${legName}_shin`);
    const paw = houndRoot.getObjectByName(`${legName}_paw`);
    assert.ok(hip && thigh && knee && shin && paw, `expected full 4-joint chain for ${legName}`);
    assert.equal(thigh.parent, hip);
    assert.equal(knee.parent, thigh);
    assert.equal(shin.parent, knee);
    assert.equal(paw.parent, shin);
  }

  const houndEarL = houndRoot.getObjectByName('houndEarL');
  const houndEarR = houndRoot.getObjectByName('houndEarR');
  const houndDashWake = houndRoot.getObjectByName('houndDashWake');
  assert.ok(houndEarL, 'ash_hound_whistle must expose articulated houndEarL');
  assert.ok(houndEarR, 'ash_hound_whistle must expose articulated houndEarR');
  assert.ok(houndDashWake, 'ash_hound_whistle must expose houndDashWake');

  const houndHead = findRigNode(houndRoot, 'houndHead', () => houndEarL.parent);
  const houndNeck = findRigNode(houndRoot, 'houndNeck', () => houndHead.parent);
  const houndJaw = findRigNode(houndRoot, 'houndJaw', () =>
    houndHead.children.find(
      (c) => c instanceof THREE.Group && c !== houndEarL && c !== houndEarR && c.position.y < 0,
    ),
  );

  const tail1 = houndRoot.getObjectByName('houndTail');
  const tail2 = houndRoot.getObjectByName('houndTail2');
  const tail3 = houndRoot.getObjectByName('houndTail3');
  const tail4 = houndRoot.getObjectByName('houndTail4');
  assert.ok(tail1 && tail2 && tail3 && tail4, 'expected 4-segment houndTail..houndTail4');
  assert.equal(tail2.parent, tail1);
  assert.equal(tail3.parent, tail2);
  assert.equal(tail4.parent, tail3);

  const flHip = houndRoot.getObjectByName('legFL')!;
  const flThigh = houndRoot.getObjectByName('legFL_thigh')!;
  const flKnee = houndRoot.getObjectByName('legFL_knee')!;
  const flShin = houndRoot.getObjectByName('legFL_shin')!;
  const flPaw = houndRoot.getObjectByName('legFL_paw')!;

  let t = 0;
  let z = 0;
  // Idle baseline
  for (let i = 0; i < 6; i++) {
    t += 0.04;
    mount.update(0.04, t, 'ash_hound_whistle', 0, 0, z, 0, 0, 0, 0, true, false);
  }
  const houndIdleNeck = snapTransform(houndNeck);
  const houndIdleHead = snapTransform(houndHead);
  const houndIdleJaw = snapTransform(houndJaw);
  const houndIdleEarL = snapTransform(houndEarL);
  const houndIdleEarR = snapTransform(houndEarR);
  const houndIdleKnee = flKnee.rotation.x;
  assert.ok(Math.abs(houndIdleKnee) > 0.15, `Hound idle knee must be coiled/athletic (got ${houndIdleKnee.toFixed(3)})`);

  // Gallop articulation across legs, neck, head, jaw, ears
  const hHip: number[] = [];
  const hThigh: number[] = [];
  const hKnee: number[] = [];
  const hShin: number[] = [];
  const hPaw: number[] = [];
  let maxEarLDelta = 0;
  let maxEarRDelta = 0;
  let maxNeckDelta = 0;
  let maxJawDelta = 0;

  for (let i = 0; i < 20; i++) {
    t += 0.04;
    z -= 10.5 * 0.04;
    mount.update(0.04, t, 'ash_hound_whistle', 0, 0, z, 0, 0, 0, -10.5, true, false);
    hHip.push(flHip.rotation.x);
    hThigh.push(flThigh.rotation.x);
    hKnee.push(flKnee.rotation.x);
    hShin.push(flShin.rotation.x);
    hPaw.push(flPaw.rotation.x);
    maxEarLDelta = Math.max(maxEarLDelta, transformDelta(houndIdleEarL, snapTransform(houndEarL)));
    maxEarRDelta = Math.max(maxEarRDelta, transformDelta(houndIdleEarR, snapTransform(houndEarR)));
    maxNeckDelta = Math.max(maxNeckDelta, transformDelta(houndIdleNeck, snapTransform(houndNeck)));
    maxJawDelta = Math.max(maxJawDelta, transformDelta(houndIdleJaw, snapTransform(houndJaw)));
  }

  assert.ok(rangeOf(hHip) > 0.40, `Hound gallop hip range too small (${rangeOf(hHip).toFixed(3)})`);
  assert.ok(rangeOf(hThigh) > 0.14, `Hound gallop thigh range too small (${rangeOf(hThigh).toFixed(3)})`);
  assert.ok(rangeOf(hKnee) > 0.40, `Hound gallop knee range too small (${rangeOf(hKnee).toFixed(3)})`);
  assert.ok(rangeOf(hShin) > 0.18, `Hound gallop shin range too small (${rangeOf(hShin).toFixed(3)})`);
  assert.ok(rangeOf(hPaw) > 0.22, `Hound gallop paw range too small (${rangeOf(hPaw).toFixed(3)})`);
  assert.ok(maxNeckDelta > 0.02, `Hound neck must articulate in gallop (delta=${maxNeckDelta.toFixed(4)})`);
  assert.ok(maxJawDelta > 0.05, `Hound jaw must open/snarl in gallop (delta=${maxJawDelta.toFixed(4)})`);
  assert.ok(maxEarLDelta > 0.02 && maxEarRDelta > 0.02, `Hound ears must articulate distinctly in gallop (L=${maxEarLDelta.toFixed(4)}, R=${maxEarRDelta.toFixed(4)})`);

  // Sharp turn: head turns into yaw + 4-segment tail whips opposite with cascading lag
  let yaw = 0;
  for (let i = 0; i < 12; i++) {
    t += 0.04;
    yaw += 0.22;
    z -= 8.0 * 0.04;
    mount.update(0.04, t, 'ash_hound_whistle', 0, 0, z, yaw, 0, 0, -8.0, true, false);
  }
  const houndTurnHead = snapTransform(houndHead);
  assert.ok(
    transformDelta(houndIdleHead, houndTurnHead) > 0.12,
    `Hound head must track turn clearly (delta=${transformDelta(houndIdleHead, houndTurnHead).toFixed(3)})`,
  );
  assert.ok(
    tail1.rotation.y < -0.05 && tail4.rotation.y < tail1.rotation.y,
    `Hound 4-segment tail must whip opposite turn with cascading amplitude (t1=${tail1.rotation.y.toFixed(3)}, t4=${tail4.rotation.y.toFixed(3)})`,
  );

  // Airborne leap -> landing compression
  for (let i = 0; i < 6; i++) {
    t += 0.04;
    z -= 8.5 * 0.04;
    mount.update(0.04, t, 'ash_hound_whistle', 0, 1.4, z, yaw, 0, 5.2 - i * 2.3, -8.5, false, false);
  }
  const houndAirHip = flHip.rotation.x;
  const houndAirEarL = snapTransform(houndEarL);
  assert.ok(houndAirHip > 0.35, `Hound front leg must reach/tuck dynamically during airborne leap (hip=${houndAirHip.toFixed(3)})`);

  // Touchdown landing compression frame
  t += 0.04;
  mount.update(0.04, t, 'ash_hound_whistle', 0, 0, z - 0.1, yaw, 0, 0, -2.5, true, false);
  const houndLandKnee = flKnee.rotation.x;
  assert.ok(houndLandKnee < -0.50, `Hound landing compression must flex front knee deeply (got ${houndLandKnee.toFixed(3)})`);
  assert.ok(
    transformDelta(houndIdleEarL, houndAirEarL) > 0.02 || transformDelta(houndAirEarL, snapTransform(houndEarL)) > 0.02,
    'Hound ears must respond across airborne leap / landing',
  );

  // -------------------------------------------------------------------------
  // 2B. Sky-Strider (`cloud_strider_bridle`)
  // -------------------------------------------------------------------------
  const striderRoot = mount.group.getObjectByName('cloud_strider_bridle');
  assert.ok(striderRoot, 'cloud_strider_bridle sub-group exists');

  for (const legName of ['striderLegL', 'striderLegR'] as const) {
    const hip = striderRoot.getObjectByName(legName);
    const knee = striderRoot.getObjectByName(`${legName}_knee`);
    const ankle = striderRoot.getObjectByName(`${legName}_ankle`);
    const talon = striderRoot.getObjectByName(`${legName}_talon`);
    assert.ok(hip && knee && ankle && talon, `expected 4-joint digitigrade chain for ${legName}`);
    assert.equal(knee.parent, hip);
    assert.equal(ankle.parent, knee);
    assert.equal(talon.parent, ankle);
  }

  const wingL = striderRoot.getObjectByName('wingL')!;
  const wingR = striderRoot.getObjectByName('wingR')!;
  const wingOuterL = striderRoot.getObjectByName('wingL_outer')!;
  const wingOuterR = striderRoot.getObjectByName('wingR_outer')!;
  assert.ok(wingL && wingR && wingOuterL && wingOuterR, 'expected 2-segment folding wings wingL/R + outer');

  const striderJaw = striderRoot.getObjectByName('striderJaw');
  const striderCrest = striderRoot.getObjectByName('striderCrest');
  const striderDashWake = striderRoot.getObjectByName('striderDashWake');
  assert.ok(striderJaw, 'cloud_strider_bridle must expose articulated striderJaw');
  assert.ok(striderCrest, 'cloud_strider_bridle must expose articulated striderCrest');
  assert.ok(striderDashWake, 'cloud_strider_bridle must expose striderDashWake');

  const striderHead = findRigNode(striderRoot, 'striderHead', () => striderCrest.parent ?? striderJaw.parent);
  const striderNeck = findRigNode(striderRoot, 'striderNeck', () => striderHead.parent);
  const striderTailTip = striderRoot.getObjectByName('striderTailTip')!;
  assert.ok(striderTailTip, 'expected striderTailTip');
  const plumeL = findRigNode(striderRoot, 'striderTailPlumeL', () =>
    striderTailTip.children.find((c) => c instanceof THREE.Group && c.position.x < 0),
  );
  const plumeR = findRigNode(striderRoot, 'striderTailPlumeR', () =>
    striderTailTip.children.find((c) => c instanceof THREE.Group && c.position.x > 0),
  );

  const sHipL = striderRoot.getObjectByName('striderLegL')!;
  const sKneeL = striderRoot.getObjectByName('striderLegL_knee')!;
  const sAnkleL = striderRoot.getObjectByName('striderLegL_ankle')!;
  const sTalonL = striderRoot.getObjectByName('striderLegL_talon')!;

  // Grounded idle
  for (let i = 0; i < 6; i++) {
    t += 0.04;
    mount.update(0.04, t, 'cloud_strider_bridle', 0, 0, 0, 0, 0, 0, 0, true, false);
  }
  const sIdleNeck = snapTransform(striderNeck);
  const sIdleHead = snapTransform(striderHead);
  const sIdleJaw = snapTransform(striderJaw);
  const sIdleCrest = snapTransform(striderCrest);
  const sIdlePlumeL = plumeL.rotation.y;
  const sIdlePlumeR = plumeR.rotation.y;
  const sIdleWingOuterY = wingOuterL.rotation.y;

  // Grounded sprint
  const sHipSamples: number[] = [];
  const sKneeSamples: number[] = [];
  const sAnkleSamples: number[] = [];
  const sTalonSamples: number[] = [];
  let maxStriderNeckDelta = 0;
  let maxStriderHeadDelta = 0;
  let maxStriderJawDelta = 0;
  let maxStriderCrestDelta = 0;

  z = 0;
  for (let i = 0; i < 18; i++) {
    t += 0.04;
    z -= 10.0 * 0.04;
    mount.update(0.04, t, 'cloud_strider_bridle', 0, 0, z, i * 0.04, 0, 0, -10.0, true, false);
    sHipSamples.push(sHipL.rotation.x);
    sKneeSamples.push(sKneeL.rotation.x);
    sAnkleSamples.push(sAnkleL.rotation.x);
    sTalonSamples.push(sTalonL.rotation.x);
    maxStriderNeckDelta = Math.max(maxStriderNeckDelta, transformDelta(sIdleNeck, snapTransform(striderNeck)));
    maxStriderHeadDelta = Math.max(maxStriderHeadDelta, transformDelta(sIdleHead, snapTransform(striderHead)));
    maxStriderJawDelta = Math.max(maxStriderJawDelta, transformDelta(sIdleJaw, snapTransform(striderJaw)));
    maxStriderCrestDelta = Math.max(maxStriderCrestDelta, transformDelta(sIdleCrest, snapTransform(striderCrest)));
  }

  assert.ok(rangeOf(sHipSamples) > 0.45, `Strider sprint hip range too small (${rangeOf(sHipSamples).toFixed(3)})`);
  assert.ok(rangeOf(sKneeSamples) > 0.35, `Strider sprint knee range too small (${rangeOf(sKneeSamples).toFixed(3)})`);
  assert.ok(rangeOf(sAnkleSamples) > 0.25, `Strider sprint ankle range too small (${rangeOf(sAnkleSamples).toFixed(3)})`);
  assert.ok(rangeOf(sTalonSamples) > 0.20, `Strider sprint talon range too small (${rangeOf(sTalonSamples).toFixed(3)})`);
  assert.ok(maxStriderNeckDelta > 0.04, `Strider neck must articulate in sprint (delta=${maxStriderNeckDelta.toFixed(4)})`);
  assert.ok(maxStriderHeadDelta > 0.04, `Strider head must articulate in sprint (delta=${maxStriderHeadDelta.toFixed(4)})`);

  // Midair flight: wings unfold & flap strongly, tail plumes fan out, jaw & crest articulate
  const sWingZSamples: number[] = [];
  const sWingOuterZSamples: number[] = [];
  for (let i = 0; i < 16; i++) {
    t += 0.04;
    z -= 11.5 * 0.04;
    mount.update(0.04, t, 'cloud_strider_bridle', 0, 3.0, z, 0.72, 0, 2.2, -11.5, false, false);
    sWingZSamples.push(wingL.rotation.z);
    sWingOuterZSamples.push(wingOuterL.rotation.z);
    maxStriderJawDelta = Math.max(maxStriderJawDelta, transformDelta(sIdleJaw, snapTransform(striderJaw)));
    maxStriderCrestDelta = Math.max(maxStriderCrestDelta, transformDelta(sIdleCrest, snapTransform(striderCrest)));
  }

  assert.ok(
    wingOuterL.rotation.y < sIdleWingOuterY - 0.35,
    `Strider outer wing pinion must unfold in flight (idle=${sIdleWingOuterY.toFixed(2)}, air=${wingOuterL.rotation.y.toFixed(2)})`,
  );
  assert.ok(rangeOf(sWingZSamples) > 0.45, `Strider inner wing must flap powerfully midair (range=${rangeOf(sWingZSamples).toFixed(2)})`);
  assert.ok(rangeOf(sWingOuterZSamples) > 0.35, `Strider outer wing must flex dynamically midair (range=${rangeOf(sWingOuterZSamples).toFixed(2)})`);
  assert.ok(
    plumeL.rotation.y < sIdlePlumeL - 0.10 && plumeR.rotation.y > sIdlePlumeR + 0.10,
    `Strider tail plumes must fan outward in flight (L: ${sIdlePlumeL.toFixed(2)}->${plumeL.rotation.y.toFixed(2)}, R: ${sIdlePlumeR.toFixed(2)}->${plumeR.rotation.y.toFixed(2)})`,
  );
  assert.ok(maxStriderJawDelta > 0.02, `Strider jaw must articulate across sprint/flight (delta=${maxStriderJawDelta.toFixed(4)})`);
  assert.ok(maxStriderCrestDelta > 0.02, `Strider crest must articulate across sprint/flight (delta=${maxStriderCrestDelta.toFixed(4)})`);

  // -------------------------------------------------------------------------
  // 2C. Astral Hoverboard (`astral_hoverboard`)
  // -------------------------------------------------------------------------
  const boardRoot = mount.group.getObjectByName('astral_hoverboard');
  assert.ok(boardRoot, 'astral_hoverboard sub-group exists');

  const boardHull = boardRoot.children[0] as THREE.Group;
  assert.ok(boardHull, 'boardHull group exists');

  const thrusterL = boardRoot.getObjectByName('thrusterL')!;
  const thrusterR = boardRoot.getObjectByName('thrusterR')!;
  const boardWake = boardRoot.getObjectByName('boardWake')!;
  const boardWakeSeg2 = boardRoot.getObjectByName('boardWakeSeg2')!;
  assert.ok(thrusterL && thrusterR && boardWake && boardWakeSeg2, 'Hoverboard thrusters & 2-segment wake exist');

  const gravRingF = findRigNode(boardRoot, 'antiGravRingF', () =>
    boardHull.children.find((c) => c instanceof THREE.Group && c.position.y < -0.05 && c.position.z < 0),
  );
  const gravRingR = findRigNode(boardRoot, 'antiGravRingR', () =>
    boardHull.children.find((c) => c instanceof THREE.Group && c.position.y < -0.05 && c.position.z > 0),
  );
  const stabL = findRigNode(boardRoot, 'stabL', () =>
    boardHull.children.find((c) => c instanceof THREE.Group && c.position.x < -0.35 && c.position.z > 0.25),
  );
  const stabR = findRigNode(boardRoot, 'stabR', () =>
    boardHull.children.find((c) => c instanceof THREE.Group && c.position.x > 0.35 && c.position.z > 0.25),
  );

  // Idle
  t += 0.04;
  mount.update(0.04, t, 'astral_hoverboard', 0, 0, 0, 0, 0, 0, 0, true, false);
  const ringFStart = gravRingF.rotation.z;
  const ringRStart = gravRingR.rotation.z;
  const idleStabLZ = stabL.rotation.z;
  const idleThrusterZ = thrusterL.scale.z;
  const idleWakeLen = boardWake.scale.z;

  // Sprint (straight)
  z = 0;
  for (let i = 0; i < 10; i++) {
    t += 0.04;
    z -= 14.0 * 0.04;
    mount.update(0.04, t, 'astral_hoverboard', 0, 0, z, 0, 0, 0, -14.0, true, false);
  }
  const ringFSprintDelta = gravRingF.rotation.z - ringFStart;
  const ringRSprintDelta = gravRingR.rotation.z - ringRStart;
  assert.ok(
    ringFSprintDelta * ringRSprintDelta < 0 && Math.abs(ringFSprintDelta) > 0.5 && Math.abs(ringRSprintDelta) > 0.5,
    `Hoverboard grav-rings must counter-rotate (dF=${ringFSprintDelta.toFixed(2)}, dR=${ringRSprintDelta.toFixed(2)})`,
  );
  assert.ok(
    thrusterL.scale.z > idleThrusterZ * 1.8 && thrusterR.scale.z > idleThrusterZ * 1.6,
    `Hoverboard thrusters must elongate sharply in sprint (idle=${idleThrusterZ.toFixed(2)}, L=${thrusterL.scale.z.toFixed(2)}, R=${thrusterR.scale.z.toFixed(2)})`,
  );
  assert.ok(
    boardWake.scale.z > idleWakeLen * 1.5,
    `Hoverboard wake must elongate sharply in sprint (idle=${idleWakeLen.toFixed(2)}, sprint=${boardWake.scale.z.toFixed(2)})`,
  );
  const sprintStabLZ = stabL.rotation.z;
  assert.ok(
    Math.abs(sprintStabLZ - idleStabLZ) > 0.08,
    `Hoverboard stabilizer winglets must flare in sprint (idle=${idleStabLZ.toFixed(3)}, sprint=${sprintStabLZ.toFixed(3)})`,
  );

  // Bank turn
  yaw = 0;
  for (let i = 0; i < 10; i++) {
    t += 0.04;
    yaw += 0.22;
    z -= 13.0 * 0.04;
    mount.update(0.04, t, 'astral_hoverboard', 0, 0, z, yaw, 0, 0, -13.0, true, false);
  }
  const bankStabLZ = stabL.rotation.z;
  assert.ok(
    Math.abs(bankStabLZ - sprintStabLZ) > 0.04,
    `Hoverboard stabilizer winglets must trim into bank turn (sprint=${sprintStabLZ.toFixed(3)}, bank=${bankStabLZ.toFixed(3)})`,
  );
  assert.ok(
    boardWake.rotation.y < -0.05 && boardWakeSeg2.rotation.y < -0.05,
    `Hoverboard 2-segment wake must curve into turn (w1=${boardWake.rotation.y.toFixed(3)}, w2=${boardWakeSeg2.rotation.y.toFixed(3)})`,
  );

  // Airborne leap
  for (let i = 0; i < 6; i++) {
    t += 0.04;
    z -= 12.0 * 0.04;
    mount.update(0.04, t, 'astral_hoverboard', 0, 2.0, z, yaw, 0, 4.5, -12.0, false, false);
  }
  assert.ok(
    Math.abs(stabL.rotation.z - idleStabLZ) > 0.14,
    `Hoverboard winglets must deploy cleanly in airborne leap (idle=${idleStabLZ.toFixed(3)}, air=${stabL.rotation.z.toFixed(3)})`,
  );

  mount.dispose();
});

// ============================================================================
// TEST 3: Mount Grounding Bounds (minY >= -0.15 on Grounded Idle & Gallop)
// ============================================================================
test('B10 Test 3: Mount Grounding Bounds across grounded idle and 24 gallop/sprint frames (all 3 mounts)', (ctx) => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  let t = 0;
  const summary: Record<string, { minY: number; maxMinY: number }> = {};

  for (const key of ALL_MOUNTS) {
    let worstMinY = Infinity;
    let highestMinY = -Infinity;

    // Grounded idle (6 frames)
    for (let i = 0; i < 6; i++) {
      t += 0.04;
      mount.update(0.04, t, key, 0, 0, 0, 0, 0, 0, 0, true, false);
      const box = computeVisibleBox3(mount.group);
      assert.equal(box.isEmpty(), false, `${key}: visible idle bounding box must not be empty`);
      worstMinY = Math.min(worstMinY, box.min.y);
      highestMinY = Math.max(highestMinY, box.min.y);
      assert.ok(
        box.min.y >= -0.15,
        `${key}: grounded idle frame ${i} sank below -0.15 (minY=${box.min.y.toFixed(4)})`,
      );
      if (key !== 'astral_hoverboard') {
        assert.ok(
          box.min.y <= 0.35,
          `${key}: grounded idle frame ${i} floating too high above floor (minY=${box.min.y.toFixed(4)})`,
        );
      }
    }

    // Grounded gallop/sprint (24 frames)
    let z = 0;
    for (let i = 0; i < 24; i++) {
      t += 0.04;
      z -= 9.5 * 0.04;
      mount.update(0.04, t, key, 0, 0, z, 0, 0, 0, -9.5, true, false);
      const box = computeVisibleBox3(mount.group);
      assert.equal(box.isEmpty(), false, `${key}: visible gallop bounding box must not be empty`);
      worstMinY = Math.min(worstMinY, box.min.y);
      highestMinY = Math.max(highestMinY, box.min.y);
      assert.ok(
        box.min.y >= -0.15,
        `${key}: grounded gallop frame ${i} sank below -0.15 (minY=${box.min.y.toFixed(4)})`,
      );
      if (key !== 'astral_hoverboard') {
        assert.ok(
          box.min.y <= 0.35,
          `${key}: grounded gallop frame ${i} floating too high above floor (minY=${box.min.y.toFixed(4)})`,
        );
      }
    }

    summary[key] = {
      minY: Number(worstMinY.toFixed(4)),
      maxMinY: Number(highestMinY.toFixed(4)),
    };
  }

  ctx.diagnostic(`grounding bounds: ${JSON.stringify(summary)}`);
  mount.dispose();
});

// ============================================================================
// TEST 4: Pooled Hoof-Impact Dust Rings & Elemental Dash Wake Ribbons
// ============================================================================
test('B10 Test 4: Pooled hoof-impact dust rings & elemental dash wake ribbons for all 3 mounts + clean dismount', (ctx) => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);

  let t = 0;
  const stats: Record<string, { peakDust: number; peakWake: number; maxDrawCount: number }> = {};

  for (const key of ALL_MOUNTS) {
    let peakDust = 0;
    let peakWake = 0;
    let maxDrawCount = 0;
    let z = 0;

    // Sustained gallop/sprint
    for (let i = 0; i < 28; i++) {
      t += 0.04;
      z -= 9.5 * 0.04;
      mount.update(0.04, t, key, 0, 0, z, 0, 0, 0, -9.5, true, false);
      peakDust = Math.max(peakDust, mount.activeDustRingCount);
      peakWake = Math.max(peakWake, mount.activeWakeTrailCount);
      for (const m of mount.getTrailMeshes()) {
        if (m.visible) {
          maxDrawCount = Math.max(maxDrawCount, m.geometry.drawRange.count);
        }
      }
    }

    // Jump-and-land impact (`onGround = false, vy = -6` -> `onGround = true, vy = 0`)
    for (let i = 0; i < 4; i++) {
      t += 0.04;
      z -= 9.5 * 0.04;
      mount.update(0.04, t, key, 0, 1.2 - i * 0.25, z, 0, 0, -6.0, -9.5, false, false);
    }
    for (let i = 0; i < 4; i++) {
      t += 0.04;
      z -= 9.5 * 0.04;
      mount.update(0.04, t, key, 0, 0, z, 0, 0, 0, -9.5, true, false);
      peakDust = Math.max(peakDust, mount.activeDustRingCount);
      peakWake = Math.max(peakWake, mount.activeWakeTrailCount);
      for (const m of mount.getTrailMeshes()) {
        if (m.visible) {
          maxDrawCount = Math.max(maxDrawCount, m.geometry.drawRange.count);
        }
      }
    }

    assert.ok(
      peakDust > 0,
      `${key}: expected activeDustRingCount > 0 during gallop/landing (got ${peakDust})`,
    );
    assert.ok(
      peakWake > 0,
      `${key}: expected activeWakeTrailCount > 0 during active gallop/dash (got ${peakWake})`,
    );
    assert.ok(
      maxDrawCount > 0,
      `${key}: expected at least one getTrailMeshes() ribbon visible with drawRange.count > 0 (got ${maxDrawCount})`,
    );

    stats[key] = { peakDust, peakWake, maxDrawCount };

    // Dismount clears dust rings and wake trail ribbons cleanly
    t += 0.04;
    mount.update(0.04, t, null, 0, 0, z, 0, 0, 0, 0, true, false);
    assert.equal(mount.activeMount, null, `${key}: dismount sets activeMount to null`);
    assert.equal(mount.activeDustRingCount, 0, `${key}: dismount clears activeDustRingCount to 0`);
    assert.equal(mount.activeWakeTrailCount, 0, `${key}: dismount clears activeWakeTrailCount to 0`);
    for (const m of mount.getTrailMeshes()) {
      assert.equal(
        m.visible && m.geometry.drawRange.count > 0,
        false,
        `${key}: dismount must clear/hide every trail ribbon mesh`,
      );
    }
  }

  ctx.diagnostic(`FX stats: ${JSON.stringify(stats)}`);
  mount.dispose();
});

// ============================================================================
// TEST 5: Boss-Spirit Echo Strike Choreography & Live Motion Trails (All 5)
// ============================================================================
test('B10 Test 5: Boss-Spirit Echo Strike Choreography (Anticipation -> Snap -> Recovery), live trails & pulse() across all 5 echoes', (ctx) => {
  const scene = new THREE.Scene();
  const echo = new EchoView(scene);

  const expectedAppendages: Record<EchoKey, readonly string[]> = {
    wisp_lantern_echo: ['wispArmL', 'wispArmR'],
    spore_sprite_echo: ['sporeArmL', 'sporeArmR'],
    storm_owl_echo: ['owlTalonL', 'owlTalonR', 'wingL', 'wingR'],
    prism_seraph_echo: ['seraphArmL', 'seraphArmR', 'seraphWing0', 'seraphWing1'],
    cleft_moon_echo: ['crescentSword0', 'crescentSword1'],
  };

  const bankPivot = echo.group.getObjectByName('echoBankPivot');
  const pulsePivot = echo.group.getObjectByName('echoPivot');
  assert.ok(bankPivot && pulsePivot, 'echoBankPivot and echoPivot exist');

  let t = 0;
  const diag: Record<string, { antDelta: number; snapDelta: number; peakStrikeDraw: number; peakPulseDraw: number }> = {};

  for (const key of ECHO_KEYS) {
    const sub = echo.group.getObjectByName(key);
    assert.ok(sub, `missing echo sub-group "${key}"`);

    const appendages = expectedAppendages[key].map((nodeName) => {
      const node = sub.getObjectByName(nodeName);
      assert.ok(node, `${key}: expected articulated appendage "${nodeName}"`);
      return node;
    });

    // Reset & settle in idle
    echo.update(0.02, (t += 0.02), null, 0, 2, 0, 0);
    for (let i = 0; i < 8; i++) {
      t += 0.02;
      echo.update(0.02, t, key, 0, 2, 0, 0);
    }
    assert.equal(echo.isStriking, false, `${key}: isStriking starts false at idle`);

    const capturePose = (): TransformSnapshot[] => [
      snapTransform(bankPivot),
      ...appendages.map((n) => snapTransform(n)),
    ];
    const poseDiff = (a: readonly TransformSnapshot[], b: readonly TransformSnapshot[]): number => {
      let sum = 0;
      for (let i = 0; i < a.length; i++) sum += transformDelta(a[i], b[i]);
      return sum;
    };

    const idlePose = capturePose();

    // Trigger strike(0.55)
    echo.strike(0.55);
    assert.equal(echo.isStriking, true, `${key}: isStriking becomes true immediately after strike(0.55)`);

    let antPose: TransformSnapshot[] | null = null;
    let snapPose: TransformSnapshot[] | null = null;
    let sawAntProgress = false;
    let sawSnapProgress = false;
    let peakStrikeDraw = 0;

    // Step 32 frames of dt = 0.02s (0.64s total -> cleanly past 0.55s duration)
    for (let stepIdx = 1; stepIdx <= 32; stepIdx++) {
      t += 0.02;
      echo.update(0.02, t, key, 0, 2, 0, 0);
      const elapsed = stepIdx * 0.02;

      if (stepIdx === 4) {
        // Anticipation (~0.08s)
        assert.equal(echo.isStriking, true, `${key}: must still be striking during anticipation (0.08s)`);
        assert.ok(
          echo.strikeProgress > 0 && echo.strikeProgress < 0.35,
          `${key}: expected anticipation strikeProgress in (0, 0.35), got ${echo.strikeProgress.toFixed(3)}`,
        );
        sawAntProgress = true;
        antPose = capturePose();
      }

      if (stepIdx === 11) {
        // Explosive snap peak (~0.22s)
        assert.equal(echo.isStriking, true, `${key}: must be striking at explosive snap peak (0.22s)`);
        assert.ok(
          echo.strikeProgress >= 0.25 && echo.strikeProgress <= 0.70,
          `${key}: expected snap strikeProgress in [0.25, 0.70], got ${echo.strikeProgress.toFixed(3)}`,
        );
        sawSnapProgress = true;
        snapPose = capturePose();
      }

      // Check active trail emission across the snap window (0.12s..0.44s)
      if (elapsed >= 0.12 && elapsed <= 0.44) {
        for (const m of echo.getTrailMeshes()) {
          if (m.visible) {
            peakStrikeDraw = Math.max(peakStrikeDraw, m.geometry.drawRange.count);
          }
        }
      }
    }

    assert.equal(sawAntProgress && sawSnapProgress, true, `${key}: sampled both anticipation and snap phases`);
    assert.equal(echo.isStriking, false, `${key}: isStriking must return to false after strike completes`);

    const antDelta = poseDiff(idlePose, antPose!);
    const snapDelta = poseDiff(idlePose, snapPose!);
    const antToSnapDelta = poseDiff(antPose!, snapPose!);

    assert.ok(
      antDelta > 0.05,
      `${key}: anticipation phase must articulate clearly from idle (delta=${antDelta.toFixed(3)})`,
    );
    assert.ok(
      snapDelta > 0.12,
      `${key}: explosive snap phase must articulate strongly from idle (delta=${snapDelta.toFixed(3)})`,
    );
    assert.ok(
      antToSnapDelta > 0.12,
      `${key}: explosive snap must transition sharply from anticipation wind-up (delta=${antToSnapDelta.toFixed(3)})`,
    );
    assert.ok(
      peakStrikeDraw > 0,
      `${key}: live motion-trail ribbon must emit (visible && drawRange.count > 0) during strike snap`,
    );

    // Verify pulse() also emits trails during active surge & returns echoPivot cleanly to rest
    let peakPulseDraw = 0;
    echo.pulse();
    for (let i = 0; i < 12; i++) {
      t += 0.025;
      echo.update(0.025, t, key, 0, 2, 0, 0);
      for (const m of echo.getTrailMeshes()) {
        if (m.visible) {
          peakPulseDraw = Math.max(peakPulseDraw, m.geometry.drawRange.count);
        }
      }
    }
    assert.ok(
      peakPulseDraw > 0,
      `${key}: pulse() must emit live motion-trail ribbons during active surge (got drawCount=${peakPulseDraw})`,
    );

    // Step past 0.35s pulse duration (we're at 0.30s -> add 0.15s more)
    for (let i = 0; i < 6; i++) {
      t += 0.025;
      echo.update(0.025, t, key, 0, 2, 0, 0);
    }
    assert.equal(pulsePivot.scale.x, 1, `${key}: echoPivot scale must return to 1.0 after pulse()`);
    assert.equal(pulsePivot.rotation.y, 0, `${key}: echoPivot rotation.y must return to 0 after pulse()`);

    diag[key] = {
      antDelta: Number(antDelta.toFixed(3)),
      snapDelta: Number(snapDelta.toFixed(3)),
      peakStrikeDraw,
      peakPulseDraw,
    };
  }

  ctx.diagnostic(`echo strike/pulse choreography: ${JSON.stringify(diag)}`);
  echo.dispose();
});

// ============================================================================
// TEST 6: Clean Idempotent dispose() on both MountView and EchoView
// ============================================================================
test('B10 Test 6: Clean idempotent dispose() removes all scene objects and prevents reactivation', () => {
  const scene = new THREE.Scene();
  const mount = new MountView(scene);
  const echo = new EchoView(scene);

  let t = 0;
  // Activate & animate both with live FX and trails
  for (let i = 0; i < 12; i++) {
    t += 0.03;
    mount.update(0.03, t, 'ash_hound_whistle', 0, 0, -i * 0.3, 0.05 * i, 0, 0, -9.5, true, false);
    if (i === 2) echo.strike(0.55);
    echo.update(0.03, t, 'cleft_moon_echo', 0, 1.5, -i * 0.3, 0.05 * i);
  }
  assert.ok(scene.children.length > 0, 'scene holds active mount, echo, FX, and trail objects before dispose');

  // Double dispose must be strictly idempotent
  mount.dispose();
  mount.dispose();
  echo.dispose();
  echo.dispose();

  assert.equal(scene.children.length, 0, 'scene.children.length must be 0 after disposing MountView & EchoView');

  // Subsequent updates must remain inactive no-ops and never re-add objects
  t += 0.04;
  mount.update(0.04, t, 'cloud_strider_bridle', 0, 0, 0, 0, 0, 0, -10, true, false);
  echo.strike(0.55);
  echo.pulse();
  echo.update(0.04, t, 'prism_seraph_echo', 0, 2, 0, 0);

  assert.equal(mount.activeMount, null, 'MountView remains inactive after dispose');
  assert.equal(mount.group.visible, false, 'MountView.group remains hidden after dispose');
  assert.equal(echo.activeEcho, null, 'EchoView remains inactive after dispose');
  assert.equal(echo.group.visible, false, 'EchoView.group remains hidden after dispose');
  assert.equal(echo.isStriking, false, 'EchoView.isStriking remains false after dispose');
  assert.equal(scene.children.length, 0, 'scene remains completely empty after post-dispose updates');
});
