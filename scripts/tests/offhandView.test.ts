// Unit tests for Sculpted 3D First-Person Off-Hand Elemental Ward & Parry Sigil (`OffhandView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  OFFHAND_MAX_HDR,
  OffhandView,
  PARRY_WARD_DURATION,
  type OffhandElement,
} from '../../src/render/offhandView';

function assertAllColorsClamped(view: OffhandView, label: string): void {
  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material as THREE.Material;
    if (mat instanceof THREE.ShaderMaterial) {
      for (const key of ['uCoreColor', 'uRimColor', 'uHotColor']) {
        const u = mat.uniforms[key];
        if (u && u.value instanceof THREE.Color) {
          const c = u.value as THREE.Color;
          assert.ok(
            Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
            `${label}: ${obj.name}.${key} must be finite`,
          );
          assert.ok(
            c.r >= 0 && c.g >= 0 && c.b >= 0 &&
            c.r <= OFFHAND_MAX_HDR + 1e-6 &&
            c.g <= OFFHAND_MAX_HDR + 1e-6 &&
            c.b <= OFFHAND_MAX_HDR + 1e-6,
            `${label}: ${obj.name}.${key} exceeded HDR ${OFFHAND_MAX_HDR} (${c.r}, ${c.g}, ${c.b})`,
          );
        }
      }
      const core = mat.uniforms.uCoreColor?.value as THREE.Color | undefined;
      if (core) {
        assert.ok(
          core.r <= 0.25 && core.g <= 0.25 && core.b <= 0.25,
          `${label}: ${obj.name} dark core must stay dark obsidian (${core.r}, ${core.g}, ${core.b})`,
        );
      }
    }
    const colorAttr = obj.geometry.getAttribute('color');
    if (colorAttr) {
      for (let i = 0; i < colorAttr.count; i++) {
        const r = colorAttr.getX(i);
        const g = colorAttr.getY(i);
        const b = colorAttr.getZ(i);
        assert.ok(
          r >= 0 && g >= 0 && b >= 0 &&
          r <= OFFHAND_MAX_HDR + 1e-6 &&
          g <= OFFHAND_MAX_HDR + 1e-6 &&
          b <= OFFHAND_MAX_HDR + 1e-6,
          `${label}: ${obj.name} vertex color exceeded HDR ${OFFHAND_MAX_HDR} (${r}, ${g}, ${b})`,
        );
      }
    }
  });
}

test('OffhandView craft invariants: zero BoxGeometry, zero AdditiveBlending, strictly clamped HDR <= 2.0', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/offhandView.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'offhandView.ts must never reference BoxGeometry in code');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'offhandView.ts must never reference AdditiveBlending in code');

  const view = new OffhandView();
  let meshCount = 0;
  let boxGeoCount = 0;
  let additiveCount = 0;

  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount++;
    if (obj.geometry instanceof THREE.BoxGeometry) boxGeoCount++;
    assert.ok(obj.geometry.getAttribute('position').count > 0, `${obj.name} must have sculpted vertices`);
    assert.equal(obj.frustumCulled, false, `${obj.name} must disable frustumCulled for handScene`);

    const mat = obj.material as THREE.Material;
    if (mat.blending === THREE.AdditiveBlending) additiveCount++;
    assert.equal(mat.blending, THREE.NormalBlending, `${obj.name} must use NormalBlending`);
    assert.equal(mat.toneMapped, false, `${obj.name} must set toneMapped: false`);

    if (mat instanceof THREE.ShaderMaterial) {
      assert.ok(
        mat.fragmentShader.includes('vec3(2.0)'),
        `${obj.name} fragment shader must strictly clamp HDR <= 2.0`,
      );
    }
  });

  assert.equal(boxGeoCount, 0, 'OffhandView must contain zero BoxGeometry');
  assert.equal(additiveCount, 0, 'OffhandView must contain zero AdditiveBlending');
  assert.equal(meshCount, 7, 'expected 7 sculpted off-hand meshes (ring, pips, hex frame/core/shock, twin crescents)');
  assertAllColorsClamped(view, 'initial');

  // Verify idle state starts completely hidden and non-obstructive
  assert.equal(view.element, '');
  assert.equal(view.concertoReady, false);
  assert.equal(view.parryActive, false);
  assert.equal(view.passivePivot.visible, false);
  assert.equal(view.parryPivot.visible, false);
  assert.equal(view.concertoPivot.visible, false);

  view.dispose();
});

test('OffhandView Passive Elemental Ring: distinct element palettes, smooth orbital motion, and clean hide on empty element', () => {
  const view = new OffhandView();
  const ringMesh = view.passivePivot.getObjectByName('offhandPassiveRing') as THREE.Mesh;
  const pipsMesh = view.passivePivot.getObjectByName('offhandPassivePips') as THREE.Mesh;
  const ringMat = ringMesh.material as THREE.ShaderMaterial;

  const elements: Exclude<OffhandElement, ''>[] = ['ember', 'storm', 'rift', 'frost'];
  const sampledRims: Record<string, [number, number, number]> = {};

  for (const el of elements) {
    view.setElement('');
    for (let i = 0; i < 30; i++) view.update(0.05, i * 0.05);
    assert.equal(view.passivePivot.visible, false, 'empty element must cleanly hide passive ring');

    view.setElement(el);
    assert.equal(view.element, el);
    view.update(0.05, 0.2);
    view.update(0.05, 0.25);

    assert.equal(view.passivePivot.visible, true, `${el} element must display passive rune ring`);
    assert.ok((ringMat.uniforms.uOpacity.value as number) > 0.25, `${el} passive ring must become visible`);

    const rim = ringMat.uniforms.uRimColor.value as THREE.Color;
    sampledRims[el] = [rim.r, rim.g, rim.b];
    assertAllColorsClamped(view, `element:${el}`);
  }

  // Verify elemental chromatic identity matches specification
  assert.ok(sampledRims.ember[0] > sampledRims.ember[2] * 3, 'ember must be warm gold-orange dominant');
  assert.ok(sampledRims.storm[2] > sampledRims.storm[0] * 3 && sampledRims.storm[1] > 1.0, 'storm must be electric cyan');
  assert.ok(sampledRims.rift[2] > sampledRims.rift[1] * 2 && sampledRims.rift[0] > 1.0, 'rift must be astral violet');
  assert.ok(sampledRims.frost[2] > sampledRims.frost[0] * 2 && sampledRims.frost[1] > 1.2, 'frost must be glacial ice-blue');

  // Verify counter-orbiting gentle animation over time
  const rz0 = ringMesh.rotation.z;
  const pz0 = pipsMesh.rotation.z;
  view.update(0.25, 1.0);
  view.update(0.25, 1.25);
  assert.ok(ringMesh.rotation.z > rz0, 'passive rune-ring must orbit forward smoothly');
  assert.ok(pipsMesh.rotation.z < pz0, 'faceted rune-pips must counter-orbit smoothly');

  view.dispose();
});

test('OffhandView Parry Ward Flare: snaps forward into hexagonal buckler for ~0.42s with elastic overshoot and perfect parry boost', () => {
  const view = new OffhandView();
  const coreMesh = view.parryPivot.getObjectByName('offhandParryHexCore') as THREE.Mesh;
  const frameMesh = view.parryPivot.getObjectByName('offhandParryHexFrame') as THREE.Mesh;
  const shockMesh = view.parryPivot.getObjectByName('offhandParryShockHalo') as THREE.Mesh;
  const coreMat = coreMesh.material as THREE.ShaderMaterial;

  // Normal parry flare
  view.triggerParryWard(false);
  assert.equal(view.parryActive, true);
  assert.equal(view.parryPerfect, false);
  assert.ok(Math.abs(view.parryRemaining - PARRY_WARD_DURATION) < 1e-6);

  // Advance to snap peak (~0.075s into 0.42s flare)
  view.update(0.075, 0.075);
  assert.equal(view.parryPivot.visible, true);
  assert.ok(view.parryPivot.position.z < -0.25, `parry ward must snap forward along -Z (got z=${view.parryPivot.position.z})`);
  assert.ok(coreMesh.scale.x > 1.0, `parry ward must overshoot > 1.0 on snap (got scale=${coreMesh.scale.x})`);
  assert.equal(coreMesh.scale.x, frameMesh.scale.x, 'hex core and forged hex frame must scale in lockstep');
  assert.ok((coreMat.uniforms.uOpacity.value as number) > 0.7, 'parry core must be crisp at snap peak');
  assert.equal(shockMesh.visible, true, 'expanding parry shock-halo must be visible during snap');
  const normalScale = coreMesh.scale.x;
  const normalRimR = (coreMat.uniforms.uRimColor.value as THREE.Color).r;
  assertAllColorsClamped(view, 'parry:normal');

  // Advance past 0.42s -> cleanly hides
  view.update(0.2, 0.275);
  assert.equal(view.parryActive, true, 'parry ward should still be active at 0.275s');
  view.update(0.16, 0.435);
  assert.equal(view.parryActive, false, 'parry ward must finish cleanly after 0.42s');
  assert.equal(view.parryPivot.visible, false, 'parry pivot must hide after flare finishes');

  // Perfect parry flare: intensified golden rim & wider buckler snap (still <= 2.0 HDR)
  view.triggerParryWard(true);
  assert.equal(view.parryPerfect, true);
  view.update(0.075, 0.51);
  assert.equal(coreMat.uniforms.uPerfect.value, 1.0);
  assert.ok(coreMesh.scale.x > normalScale, 'perfect parry flare must deploy larger than normal parry');
  assert.ok(
    (coreMat.uniforms.uRimColor.value as THREE.Color).r >= normalRimR,
    'perfect parry flare must brighten golden rim',
  );
  assertAllColorsClamped(view, 'parry:perfect');

  // Retract cleanly after full duration
  view.update(0.4, 0.91);
  assert.equal(view.parryActive, false);
  assert.equal(view.parryPivot.visible, false);

  view.dispose();
});

test('OffhandView Concerto Ready Pulse: twin-crescent shimmer orbit activates smoothly at 100% and retracts cleanly', () => {
  const view = new OffhandView();
  const crescentA = view.concertoPivot.getObjectByName('offhandConcertoCrescentA') as THREE.Mesh;
  const crescentB = view.concertoPivot.getObjectByName('offhandConcertoCrescentB') as THREE.Mesh;
  const matA = crescentA.material as THREE.ShaderMaterial;

  view.setElement('storm');
  view.setConcertoReady(true);
  assert.equal(view.concertoReady, true);

  for (let i = 1; i <= 12; i++) {
    view.update(0.04, i * 0.04);
  }
  assert.equal(view.concertoPivot.visible, true);
  assert.ok((matA.uniforms.uOpacity.value as number) > 0.75, 'concerto twin-crescent must fade in crisply');
  assert.ok(
    Math.abs((crescentB.rotation.z - crescentA.rotation.z) - Math.PI) < 1e-5,
    'twin crescents must orbit 180 degrees apart in opposite phase',
  );

  const zBefore = crescentA.rotation.z;
  view.update(0.15, 0.63);
  assert.ok(crescentA.rotation.z > zBefore, 'concerto twin crescents must orbit smoothly');
  assertAllColorsClamped(view, 'concerto:ready');

  // Clearing concerto retracts and hides cleanly
  view.setConcertoReady(false);
  for (let i = 0; i < 30; i++) view.update(0.05, 0.7 + i * 0.05);
  assert.equal(view.concertoReady, false);
  assert.equal(view.concertoPivot.visible, false, 'concerto twin-crescent must hide once cleared');

  view.dispose();
});

test('OffhandView attaches cleanly to leftHandGroup, sanitizes non-finite inputs, and disposes all GPU resources idempotently', () => {
  const leftHandGroup = new THREE.Group();
  const view = new OffhandView();
  leftHandGroup.add(view.group);
  assert.equal(leftHandGroup.children.includes(view.group), true);

  // Sanitize invalid dt/time without corrupting transforms
  view.setElement('rift');
  view.setConcertoReady(true);
  view.triggerParryWard(true);
  view.update(NaN, Infinity);
  view.update(-0.5, -Infinity);
  assert.ok(Number.isFinite(view.parryPivot.position.z));
  assert.ok(Number.isFinite(view.passivePivot.rotation.x));

  // Spy on every unique geometry and material dispose()
  const uniqueGeos = new Set<THREE.BufferGeometry>();
  const uniqueMats = new Set<THREE.Material>();
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  view.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const g = obj.geometry;
    const m = obj.material as THREE.Material;
    if (!uniqueGeos.has(g)) {
      uniqueGeos.add(g);
      const orig = g.dispose.bind(g);
      g.dispose = () => {
        disposedGeos.add(g);
        orig();
      };
    }
    if (!uniqueMats.has(m)) {
      uniqueMats.add(m);
      const orig = m.dispose.bind(m);
      m.dispose = () => {
        disposedMats.add(m);
        orig();
      };
    }
  });

  view.dispose();
  assert.equal(leftHandGroup.children.includes(view.group), false, 'dispose() must detach group from leftHandGroup');
  assert.equal(disposedGeos.size, uniqueGeos.size, 'every unique geometry must be disposed');
  assert.equal(disposedMats.size, uniqueMats.size, 'every unique material must be disposed');

  // Idempotent double-dispose and post-dispose calls must not throw
  assert.doesNotThrow(() => {
    view.dispose();
    view.setElement('ember');
    view.setConcertoReady(true);
    view.triggerParryWard(true);
    view.update(0.016, 1.0);
  });
});
