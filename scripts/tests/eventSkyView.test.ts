// Unit tests for Sculpted 3D World Event Skybox Architecture (`EventSkyView`):
// verifies strict zero-BoxGeometry / zero-AdditiveBlending / NormalBlending / clamped-HDR craft rules
// across all 3 world events (`blood_eclipse`, `solar_flare`, `astral_convergence`),
// runtime mesh richness, transform & shader uTime animation, camera tracking, clean event switching,
// safe atmosphere override bounds, dimension visibility, smooth dissolve, clear(), and dispose().
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  EventSkyView,
  type EventSkyAtmosphere,
  type EventSkyId,
} from '../../src/render/eventSkyView';

const EVENT_SKY_VIEW_SRC = path.resolve(process.cwd(), 'src/render/eventSkyView.ts');

const WORLD_EVENTS: ReadonlyArray<{ id: EventSkyId; progress: number; colorHex: number }> = [
  { id: 'blood_eclipse', progress: 0.35, colorHex: 0xff3b5c },
  { id: 'solar_flare', progress: 0.55, colorHex: 0xffae33 },
  { id: 'astral_convergence', progress: 0.8, colorHex: 0x7b6cff },
];

const DEFAULT_CAM = { x: 10, y: 70, z: -12 };

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

function auditSkyGraph(
  root: THREE.Object3D,
  label: string,
  minVisibleMeshes: number,
): { totalMeshes: number; visibleMeshes: number; visibleMeshIds: Set<string> } {
  let totalMeshes = 0;
  let visibleMeshes = 0;
  const visibleMeshIds = new Set<string>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;

    const visible = isEffectivelyVisible(obj, root);
    if (visible) {
      visibleMeshes++;
      visibleMeshIds.add(obj.uuid);
    }

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is forbidden on EventSkyView meshes`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count > 0, `${label}: every sculpted mesh must have a non-empty position attribute`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: every vertex coordinate must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every EventSkyView mesh material must use THREE.NormalBlending (never AdditiveBlending)`,
      );

      if (mat instanceof THREE.MeshBasicMaterial) {
        const c = mat.color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: MeshBasicMaterial color must be finite`,
        );
        assert.ok(
          c.r >= 0 && c.g >= 0 && c.b >= 0 && c.r <= 2.2001 && c.g <= 2.2001 && c.b <= 2.2001,
          `${label}: MeshBasicMaterial color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must be clamped <= 2.2`,
        );
      } else if (mat instanceof THREE.ShaderMaterial) {
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          if (uniform?.value instanceof THREE.Color) {
            const c = uniform.value;
            assert.ok(
              Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
              `${label}: ShaderMaterial uniform ${uName} must be finite`,
            );
            assert.ok(
              c.r >= 0 && c.g >= 0 && c.b >= 0 && c.r <= 2.2001 && c.g <= 2.2001 && c.b <= 2.2001,
              `${label}: ShaderMaterial uniform ${uName} (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must be clamped <= 2.2`,
            );
          }
        }
      }
    }
  });

  assert.ok(
    visibleMeshes >= minVisibleMeshes,
    `${label}: expected at least ${minVisibleMeshes} visible sculpted meshes in active sky architecture (got ${visibleMeshes})`,
  );

  return { totalMeshes, visibleMeshes, visibleMeshIds };
}

function rampToFullIntensity(
  view: EventSkyView,
  camPos: { x: number; y: number; z: number },
  startTime: number,
  dim = 0,
  maxSteps = 120,
): number {
  let t = startTime;
  for (let i = 0; i < maxSteps; i++) {
    t += 0.05;
    view.update(0.05, t, camPos, dim);
    if (view.intensity > 0.9) break;
  }
  assert.ok(
    view.intensity > 0.9,
    `expected EventSkyView intensity to ramp > 0.9 within ${maxSteps} steps (got ${view.intensity.toFixed(3)})`,
  );
  return t;
}

function collectVisibleUTimes(root: THREE.Object3D): Map<string, number> {
  const times = new Map<string, number>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!isEffectivelyVisible(obj, root)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uTime) {
        const val = mat.uniforms.uTime.value;
        if (typeof val === 'number') {
          times.set(mat.uuid, val);
        }
      }
    }
  });
  return times;
}

function snapshotVisibleTransforms(root: THREE.Object3D): Map<string, number[]> {
  const snap = new Map<string, number[]>();
  root.traverse((obj) => {
    if (obj === root) return;
    if (!isEffectivelyVisible(obj, root)) return;
    const values = [
      obj.position.x,
      obj.position.y,
      obj.position.z,
      obj.rotation.x,
      obj.rotation.y,
      obj.rotation.z,
      obj.scale.x,
      obj.scale.y,
      obj.scale.z,
    ];
    for (const v of values) {
      assert.ok(Number.isFinite(v), `visible sky object transform must stay finite (got ${v})`);
    }
    snap.set(obj.uuid, values);
  });
  return snap;
}

function assertRgbBounds(rgb: [number, number, number], label: string): void {
  assert.ok(Array.isArray(rgb) && rgb.length === 3, `${label}: expected 3-channel RGB tuple`);
  for (let i = 0; i < 3; i++) {
    const ch = rgb[i];
    assert.ok(
      typeof ch === 'number' && Number.isFinite(ch),
      `${label}[${i}]: RGB channel must be finite (got ${String(ch)})`,
    );
    assert.ok(
      ch >= 0 && ch <= 2.2,
      `${label}[${i}]: RGB channel ${ch.toFixed(3)} must stay within [0, 2.2]`,
    );
  }
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

// ----------------------------------------------------------------------------
// 1. Static Source Craft Audit
// ----------------------------------------------------------------------------

test('EventSkyView source enforces zero BoxGeometry and zero AdditiveBlending', () => {
  const src = fs.readFileSync(EVENT_SKY_VIEW_SRC, 'utf8');
  assert.equal(/\bBoxGeometry\b/.test(src), false, 'src/render/eventSkyView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bBoxBufferGeometry\b/.test(src), false, 'src/render/eventSkyView.ts must contain ZERO BoxBufferGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(src), false, 'src/render/eventSkyView.ts must contain ZERO AdditiveBlending');
});

// ----------------------------------------------------------------------------
// 2. Runtime Mesh, Material & Clamped HDR Audit across all 3 World Events
// ----------------------------------------------------------------------------

test('EventSkyView builds rich sculpted meshes with NormalBlending, zero BoxGeometry, and <= 2.2 HDR across all 3 events', () => {
  const scene = new THREE.Scene();
  const view = new EventSkyView(scene);

  assert.equal(scene.children.includes(view.root), true, 'EventSkyView must attach view.root to scene');
  auditSkyGraph(view.root, 'initial', 0);

  let t = 0;
  for (const ev of WORLD_EVENTS) {
    view.sync(ev.id, 0.35, DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z, ev.colorHex);
    t = rampToFullIntensity(view, DEFAULT_CAM, t, 0);

    assert.equal(view.active, true, `${ev.id}: view must be active`);
    assert.equal(view.root.visible, true, `${ev.id}: view.root must be visible in Overworld`);
    auditSkyGraph(view.root, ev.id, 12);
  }

  view.dispose();
  assert.equal(scene.children.includes(view.root), false);
});

// ----------------------------------------------------------------------------
// 3. Animation, Shader uTime Advancement, Camera Tracking & Event Switching
// ----------------------------------------------------------------------------

test('EventSkyView animates transforms & shader uTime, tracks camPos, and switches cleanly between all 3 events', () => {
  const scene = new THREE.Scene();
  const view = new EventSkyView(scene);

  let t = 0;
  const visibleSetsByEvent = new Map<EventSkyId, Set<string>>();

  for (const ev of WORLD_EVENTS) {
    view.sync(ev.id, ev.progress, DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z, ev.colorHex);
    t = rampToFullIntensity(view, DEFAULT_CAM, t, 0);

    assert.equal(view.eventId, ev.id, `eventId must update to ${ev.id}`);
    assert.ok(
      Math.abs(view.progress - ev.progress) < 1e-6,
      `${ev.id}: progress must match synced value (expected ${ev.progress}, got ${view.progress})`,
    );
    assert.equal(view.root.visible, true);

    const { visibleMeshIds } = auditSkyGraph(view.root, `switch_${ev.id}`, 12);
    visibleSetsByEvent.set(ev.id, visibleMeshIds);

    const transformsBefore = snapshotVisibleTransforms(view.root);
    const uTimesBefore = collectVisibleUTimes(view.root);

    for (let step = 0; step < 10; step++) {
      t += 0.05;
      view.update(0.05, t, DEFAULT_CAM, 0);
    }

    const transformsAfter = snapshotVisibleTransforms(view.root);
    const uTimesAfter = collectVisibleUTimes(view.root);

    let changedTransforms = 0;
    for (const [uuid, before] of transformsBefore) {
      const after = transformsAfter.get(uuid);
      if (!after) continue;
      for (let k = 0; k < before.length; k++) {
        if (Math.abs(after[k] - before[k]) > 1e-5) {
          changedTransforms++;
          break;
        }
      }
    }
    assert.ok(
      changedTransforms > 0,
      `${ev.id}: visible sky architecture transforms must animate across update() calls`,
    );

    for (const [matUuid, beforeVal] of uTimesBefore) {
      const afterVal = uTimesAfter.get(matUuid);
      assert.ok(afterVal !== undefined && Number.isFinite(afterVal), `${ev.id}: uTime must remain finite`);
      assert.ok(
        afterVal > beforeVal,
        `${ev.id}: shader uTime uniform must advance across update() calls (${beforeVal} -> ${afterVal})`,
      );
    }
  }

  // Verify switching toggled between distinct event sky groups
  const bloodSet = visibleSetsByEvent.get('blood_eclipse')!;
  const solarSet = visibleSetsByEvent.get('solar_flare')!;
  const astralSet = visibleSetsByEvent.get('astral_convergence')!;
  assert.equal(setsEqual(bloodSet, solarSet), false, 'blood_eclipse and solar_flare must display distinct sky groups');
  assert.equal(setsEqual(solarSet, astralSet), false, 'solar_flare and astral_convergence must display distinct sky groups');
  assert.equal(setsEqual(bloodSet, astralSet), false, 'blood_eclipse and astral_convergence must display distinct sky groups');

  // Verify sky root tracks camera position updates
  const movedCam = { x: 164, y: 92, z: -78 };
  t += 0.05;
  view.update(0.05, t, movedCam, 0);
  assert.ok(
    Math.abs(view.root.position.x - movedCam.x) < 1e-4 &&
      Math.abs(view.root.position.y - movedCam.y) < 1e-4 &&
      Math.abs(view.root.position.z - movedCam.z) < 1e-4,
    `view.root must follow camPos (${movedCam.x}, ${movedCam.y}, ${movedCam.z}), got (${view.root.position.x}, ${view.root.position.y}, ${view.root.position.z})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 4. Atmosphere Override Bounds
// ----------------------------------------------------------------------------

test('EventSkyView getAtmosphere() returns bounded bloom/RGB overrides per event and 0 intensity when inactive', () => {
  const scene = new THREE.Scene();
  const view = new EventSkyView(scene);

  const inactiveAtm: EventSkyAtmosphere = view.getAtmosphere();
  assert.equal(inactiveAtm.intensity, 0, 'inactive getAtmosphere().intensity must be 0');
  assert.equal(inactiveAtm.letterbox, 0, 'inactive getAtmosphere().letterbox must be 0');
  assert.ok(
    Number.isFinite(inactiveAtm.bloomBoost) && inactiveAtm.bloomBoost >= 0 && inactiveAtm.bloomBoost <= 0.16,
    `inactive bloomBoost must stay within [0, 0.16] (got ${inactiveAtm.bloomBoost})`,
  );

  let t = 0;
  const paletteSignatures = new Set<string>();
  const rgbKeys = ['zenith', 'horizon', 'skyLight', 'lightColor', 'aurora', 'tint'] as const;

  for (const ev of WORLD_EVENTS) {
    view.sync(ev.id, 0.4, DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z, ev.colorHex);
    t = rampToFullIntensity(view, DEFAULT_CAM, t, 0);

    const atm: EventSkyAtmosphere = view.getAtmosphere();
    assert.ok(
      Number.isFinite(atm.intensity) && atm.intensity > 0.8 && atm.intensity <= 1.0001,
      `${ev.id}: atmosphere intensity must be > 0.8 at full strength (got ${atm.intensity})`,
    );
    assert.ok(
      Number.isFinite(atm.bloomBoost) && atm.bloomBoost >= 0 && atm.bloomBoost <= 0.16,
      `${ev.id}: bloomBoost must stay within [0, 0.16] to prevent white-out (got ${atm.bloomBoost})`,
    );
    assert.equal(atm.letterbox, 0, `${ev.id}: world event sky must keep letterbox === 0`);

    const sigParts: string[] = [];
    for (const key of rgbKeys) {
      assertRgbBounds(atm[key], `${ev.id}.${key}`);
      sigParts.push(atm[key].map((v) => v.toFixed(3)).join(','));
    }
    paletteSignatures.add(sigParts.join('|'));
  }

  assert.equal(
    paletteSignatures.size,
    WORLD_EVENTS.length,
    'all 3 world events must produce distinct atmospheric color palettes',
  );

  view.clear();
  assert.equal(view.getAtmosphere().intensity, 0, 'cleared getAtmosphere().intensity must be 0');

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. Dimension Visibility, Smooth Dissolve, clear(), and dispose()
// ----------------------------------------------------------------------------

test('EventSkyView hides in non-Overworld dims, smoothly dissolves on empty sync, and resets via clear()/dispose()', () => {
  const scene = new THREE.Scene();
  const view = new EventSkyView(scene);

  let t = 0;
  view.sync('solar_flare', 0.45, DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z, 0xffae33);
  t = rampToFullIntensity(view, DEFAULT_CAM, t, 0);
  assert.equal(view.root.visible, true, 'view.root must be visible in Overworld (dim = 0)');

  // Hollows (dim = 1) and Islands (dim = 2) hide the Overworld sky architecture
  t += 0.05;
  view.update(0.05, t, DEFAULT_CAM, 1);
  assert.equal(view.root.visible, false, 'view.root must hide in Hollows (dim = 1)');

  t += 0.05;
  view.update(0.05, t, DEFAULT_CAM, 2);
  assert.equal(view.root.visible, false, 'view.root must hide in Islands (dim = 2)');

  // Returning to Overworld restores visibility
  t += 0.05;
  view.update(0.05, t, DEFAULT_CAM, 0);
  assert.equal(view.root.visible, true, 'view.root must re-show upon returning to Overworld (dim = 0)');

  // Smooth dissolve when synced with empty event id
  const preDissolveIntensity = view.intensity;
  assert.ok(preDissolveIntensity > 0.9);
  view.sync('', 0, 0, 0, 0, 0);

  let sawIntermediateDissolve = false;
  let prevIntensity = preDissolveIntensity;
  for (let step = 0; step < 200; step++) {
    t += 0.05;
    view.update(0.05, t, DEFAULT_CAM, 0);
    assert.ok(
      view.intensity <= prevIntensity + 1e-6,
      `dissolve intensity must not increase (${prevIntensity} -> ${view.intensity})`,
    );
    if (view.intensity > 0.05 && view.intensity < preDissolveIntensity - 0.05) {
      sawIntermediateDissolve = true;
    }
    prevIntensity = view.intensity;
    if (view.intensity === 0) break;
  }

  assert.equal(sawIntermediateDissolve, true, 'sync("") must smoothly dissolve intensity across frames');
  assert.equal(view.intensity, 0, 'dissolve must reach intensity === 0');
  assert.equal(view.root.visible, false, 'dissolved EventSkyView must hide view.root');
  assert.equal(view.getAtmosphere().intensity, 0, 'dissolved getAtmosphere().intensity must be 0');

  // Re-activate, then verify clear() resets all active state immediately
  view.sync('astral_convergence', 0.6, DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z, 0x7b6cff);
  t = rampToFullIntensity(view, DEFAULT_CAM, t, 0);
  assert.equal(view.active, true);
  assert.equal(view.eventId, 'astral_convergence');
  assert.equal(view.root.visible, true);

  view.clear();
  assert.equal(view.active, false, 'clear() must reset active to false');
  assert.equal(view.intensity, 0, 'clear() must reset intensity to 0');
  assert.equal(view.eventId, '', 'clear() must reset eventId to ""');
  assert.equal(view.root.visible, false, 'clear() must hide view.root');
  assert.equal(view.getAtmosphere().intensity, 0, 'clear() must reset getAtmosphere().intensity to 0');

  // dispose() cleanly removes view.root from scene without throwing
  assert.equal(scene.children.includes(view.root), true);
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.root), false, 'dispose() must remove view.root from scene');
  assert.equal(scene.children.length, 0);
});
