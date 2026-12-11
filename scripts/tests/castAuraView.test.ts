// Unit tests for Sculpted 3D Elemental Skill-Casting & Resonance Charge Aura (`CastAuraView`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  CAST_AURA_ELEMENTS,
  CAST_AURA_MAX_HDR,
  CAST_AURA_PIP_COUNT,
  CAST_AURA_RELEASE_DURATION,
  CastAuraView,
  type CastAuraElement,
} from '../../src/render/castAuraView';

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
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

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    for (const v of [
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    ]) {
      assert.ok(Number.isFinite(v), `${label}: ${obj.name || obj.type} has finite transform (${v})`);
    }
  });
}

function assertMaterialsClampedHDR(meshes: THREE.Mesh[], context: string): void {
  for (const mesh of meshes) {
    const vMax = maxVertexColorChannel(mesh.geometry);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      assert.equal(mat.blending, THREE.NormalBlending, `${context} ${mesh.name} uses NormalBlending`);
      assert.notEqual(mat.blending, THREE.AdditiveBlending, `${context} ${mesh.name} never uses AdditiveBlending`);
      assert.equal(mat.toneMapped, false, `${context} ${mesh.name} disables toneMapped`);

      if (mat instanceof THREE.MeshBasicMaterial) {
        for (const [ch, val] of [['r', mat.color.r], ['g', mat.color.g], ['b', mat.color.b]] as const) {
          assert.ok(Number.isFinite(val) && val >= 0, `${context} ${mesh.name} mat.color.${ch} finite >= 0`);
          assert.ok(val <= CAST_AURA_MAX_HDR + 1e-6, `${context} ${mesh.name} mat.color.${ch} (${val}) <= 1.8`);
          assert.ok(val * vMax <= CAST_AURA_MAX_HDR + 1e-6, `${context} ${mesh.name} emitted ${ch} (${val * vMax}) <= 1.8`);
        }
      } else if (mat instanceof THREE.ShaderMaterial) {
        for (const key of ['uRimColor', 'uAccentColor', 'uCoreColor']) {
          const c = mat.uniforms[key]?.value as THREE.Color | undefined;
          assert.ok(c instanceof THREE.Color, `${context} ${mesh.name} uniform ${key} is THREE.Color`);
          for (const [ch, val] of [['r', c.r], ['g', c.g], ['b', c.b]] as const) {
            assert.ok(Number.isFinite(val) && val >= 0, `${context} ${mesh.name} ${key}.${ch} finite >= 0`);
            assert.ok(val <= CAST_AURA_MAX_HDR + 1e-6, `${context} ${mesh.name} ${key}.${ch} (${val}) <= 1.8`);
          }
        }
      }
    }
  }
}

test('CastAuraView enforces zero BoxGeometry, zero AdditiveBlending, sculpted hierarchy & GLSL rune disc', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/castAuraView.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  const codeOnly = srcText.replace(/\/\/.*$/gm, '');
  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'castAuraView.ts must never reference BoxGeometry in code');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'castAuraView.ts must never reference AdditiveBlending in code');

  const aura = new CastAuraView();
  assert.equal(aura.active, false, 'starts hidden');
  assert.equal(aura.group.frustumCulled, false, 'root disables frustum culling');

  const meshes = collectMeshes(aura.group);
  // 1 rune disc + 2 sigil rims + 6 clasps + 6*(collar+shard) + 2*(core+rim) arcs + 2 release rings = 27 meshes
  assert.equal(meshes.length, 27, `expected 27 sculpted meshes (got ${meshes.length})`);

  let runeDiscMesh: THREE.Mesh | null = null;
  let totalTris = 0;
  for (const mesh of meshes) {
    assert.equal(mesh.frustumCulled, false, `${mesh.name} disables frustum culling`);
    assert.notEqual(mesh.geometry.type, 'BoxGeometry', `${mesh.name} must not be BoxGeometry`);
    assert.equal(mesh.geometry instanceof THREE.BoxGeometry, false, `${mesh.name} not instanceof BoxGeometry`);

    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = mesh.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    const col = mesh.geometry.attributes.color as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 3, `${mesh.name} has position vertices`);
    assert.ok(nrm && nrm.count === pos.count, `${mesh.name} has matching normals`);
    assert.ok(col && col.count === pos.count, `${mesh.name} has vertex colors`);
    assert.ok(maxVertexColorChannel(mesh.geometry) <= 1.0 + 1e-6, `${mesh.name} vertex colors clamped <= 1.0`);

    const idx = mesh.geometry.index;
    totalTris += idx ? idx.count / 3 : pos.count / 3;
    if (mesh.name === 'sigil_rune_disc') runeDiscMesh = mesh;
  }

  assert.ok(totalTris > 800, `expected rich sculpted geometry tri count > 800 (got ${totalTris})`);
  assert.ok(runeDiscMesh && runeDiscMesh.material instanceof THREE.ShaderMaterial, 'rune disc uses custom GLSL ShaderMaterial');
  assert.match(
    (runeDiscMesh.material as THREE.ShaderMaterial).fragmentShader,
    /vec3\(1\.8\)/,
    'GLSL rune shader clamps final RGB output to <= 1.8',
  );

  // Verify all 6 orbiting faceted crystal pips & twin resonance arcs exist
  for (let i = 0; i < CAST_AURA_PIP_COUNT; i++) {
    assert.ok(aura.group.getObjectByName(`sigil_pip_${i}`), `sigil_pip_${i} exists`);
    assert.ok(aura.group.getObjectByName(`sigil_clasp_${i}`), `sigil_clasp_${i} exists`);
  }
  assert.ok(aura.group.getObjectByName('resonance_arc_a'), 'resonance_arc_a exists');
  assert.ok(aura.group.getObjectByName('resonance_arc_b'), 'resonance_arc_b exists');
  assert.ok(aura.group.getObjectByName('cast_release_group'), 'cast_release_group exists');

  aura.dispose();
});

test('CastAuraView clamps HDR <= 1.8 across all 6 elements, charge levels 0..1, and release peaks', () => {
  const aura = new CastAuraView();
  const meshes = collectMeshes(aura.group);
  const runeDisc = aura.group.getObjectByName('sigil_rune_disc') as THREE.Mesh;
  const runeMat = runeDisc.material as THREE.ShaderMaterial;

  const seenStyles = new Set<number>();
  const seenRimHexes = new Set<string>();
  const anchor = { x: 4, y: 12, z: -6 };
  let t = 0;

  for (const el of CAST_AURA_ELEMENTS) {
    for (const c of [0.05, 0.35, 0.7, 1.0]) {
      aura.setCharge(anchor, c, el);
      for (let step = 0; step < 3; step++) {
        t += 0.03;
        aura.update(0.03, t);
        assertMaterialsClampedHDR(meshes, `${el}@c=${c}`);
      }
    }
    assert.equal(aura.element, el);
    seenStyles.add(runeMat.uniforms.uStyle.value as number);
    const rc = runeMat.uniforms.uRimColor.value as THREE.Color;
    seenRimHexes.add(`${rc.r.toFixed(2)},${rc.g.toFixed(2)},${rc.b.toFixed(2)}`);

    // Also verify HDR clamp throughout release burst flash peak
    aura.triggerRelease(anchor, el);
    for (let step = 0; step < 5; step++) {
      t += 0.04;
      aura.update(0.04, t);
      assertMaterialsClampedHDR(meshes, `${el}@release[${step}]`);
    }
    aura.clear();
  }

  assert.equal(seenStyles.size, 6, 'all 6 elements select distinct carved rune styles');
  assert.equal(seenRimHexes.size, 6, 'all 6 elements render distinct HDR rim palettes');
  aura.dispose();
});

test('CastAuraView expands sigil, tightens & accelerates counter-rotating resonance arcs as charge rises 0 -> 1', () => {
  const aura = new CastAuraView();
  const sigil = aura.group.getObjectByName('cast_sigil_group')!;
  const arcA = aura.group.getObjectByName('resonance_arc_a')!;
  const arcB = aura.group.getObjectByName('resonance_arc_b')!;
  const pos = { x: 10, y: 64, z: -3 };

  let t = 0;
  // Settle at low charge (0.15)
  for (let i = 0; i < 20; i++) {
    t += 0.03;
    aura.setCharge(pos, 0.15, 'solar');
    aura.update(0.03, t);
  }
  assert.equal(aura.active, true);
  assert.deepEqual([aura.group.position.x, aura.group.position.y, aura.group.position.z], [10, 64, -3]);

  const lowSigilScale = sigil.scale.x;
  const lowArcAScale = arcA.scale.x;
  const lowArcBScale = arcB.scale.x;

  // Measure angular velocity at low charge
  const a0Low = arcA.rotation.y;
  const b0Low = arcB.rotation.y;
  t += 0.05;
  aura.setCharge(pos, 0.15, 'solar');
  aura.update(0.05, t);
  const lowSpeedA = arcA.rotation.y - a0Low;
  const lowSpeedB = arcB.rotation.y - b0Low;
  assert.ok(lowSpeedA > 0, `arcA rotates positively (got ${lowSpeedA})`);
  assert.ok(lowSpeedB < 0, `arcB counter-rotates negatively (got ${lowSpeedB})`);

  // Settle at full charge (1.0)
  for (let i = 0; i < 25; i++) {
    t += 0.03;
    aura.setCharge(pos, 1.0, 'solar');
    aura.update(0.03, t);
  }
  const highSigilScale = sigil.scale.x;
  const highArcAScale = arcA.scale.x;
  const highArcBScale = arcB.scale.x;

  // Measure angular velocity at full charge
  const a0High = arcA.rotation.y;
  const b0High = arcB.rotation.y;
  t += 0.05;
  aura.setCharge(pos, 1.0, 'solar');
  aura.update(0.05, t);
  const highSpeedA = arcA.rotation.y - a0High;
  const highSpeedB = arcB.rotation.y - b0High;

  assert.ok(highSigilScale > lowSigilScale + 0.30, `sigil expands with charge (${lowSigilScale.toFixed(3)} -> ${highSigilScale.toFixed(3)})`);
  assert.ok(highArcAScale < lowArcAScale - 0.30, `arcA tightens inward with charge (${lowArcAScale.toFixed(3)} -> ${highArcAScale.toFixed(3)})`);
  assert.ok(highArcBScale < lowArcBScale - 0.25, `arcB tightens inward with charge (${lowArcBScale.toFixed(3)} -> ${highArcBScale.toFixed(3)})`);
  assert.ok(highSpeedA > lowSpeedA * 2.2, `arcA accelerates sharply at full charge (${lowSpeedA.toFixed(3)} -> ${highSpeedA.toFixed(3)})`);
  assert.ok(Math.abs(highSpeedB) > Math.abs(lowSpeedB) * 2.2, `arcB accelerates sharply at full charge (${lowSpeedB.toFixed(3)} -> ${highSpeedB.toFixed(3)})`);

  // Release charge smoothly to 0 -> decays and hides cleanly
  for (let i = 0; i < 40; i++) {
    t += 0.03;
    aura.setCharge(pos, 0, 'solar');
    aura.update(0.03, t);
  }
  assert.equal(aura.active, false, 'aura hides cleanly once charge decays to 0');
  assert.equal(aura.charge, 0);

  aura.dispose();
});

test('CastAuraView triggerRelease snaps rings outward with overshoot and fades cleanly over 0.35s', () => {
  const aura = new CastAuraView();
  const sigil = aura.group.getObjectByName('cast_sigil_group')!;
  const arcA = aura.group.getObjectByName('resonance_arc_a')!;
  const releaseGroup = aura.group.getObjectByName('cast_release_group')!;
  const runeDisc = aura.group.getObjectByName('sigil_rune_disc') as THREE.Mesh;
  const runeMat = runeDisc.material as THREE.ShaderMaterial;
  const pos = { x: -2, y: 20, z: 8 };

  let t = 0;
  // Build full charge first
  for (let i = 0; i < 20; i++) {
    t += 0.025;
    aura.setCharge(pos, 1.0, 'lightning');
    aura.update(0.025, t);
  }
  const preSigilScale = sigil.scale.x;
  const preArcScale = arcA.scale.x;

  // Trigger release burst
  aura.triggerRelease(pos, 'lightning');
  assert.equal(aura.releasing, true);
  assert.equal(aura.active, true);
  assert.equal(releaseGroup.visible, true);

  // Calling setCharge(..., 0) during an active release must NOT cancel the burst
  aura.setCharge(pos, 0, 'lightning');
  assert.equal(aura.releasing, true);

  const sigilSamples: number[] = [];
  const arcSamples: number[] = [];
  const opacitySamples: number[] = [];
  let peakReleaseScale = 0;

  // Step through 0.00 -> 0.32s in 0.02s increments (16 steps = 0.32s < 0.35s)
  for (let i = 0; i < 16; i++) {
    t += 0.02;
    aura.update(0.02, t);
    sigilSamples.push(sigil.scale.x);
    arcSamples.push(arcA.scale.x);
    opacitySamples.push(runeMat.uniforms.uOpacity.value as number);
    peakReleaseScale = Math.max(peakReleaseScale, releaseGroup.scale.x);
  }

  const peakSigil = Math.max(...sigilSamples);
  const lateSigil = sigilSamples[sigilSamples.length - 1];
  const peakArc = Math.max(...arcSamples);
  const lateArc = arcSamples[arcSamples.length - 1];

  assert.ok(peakSigil > preSigilScale + 0.45, `sigil snaps outward on release (${preSigilScale.toFixed(2)} -> ${peakSigil.toFixed(2)})`);
  assert.ok(peakSigil > lateSigil + 0.04, `sigil exhibits crisp overshoot before settling (peak=${peakSigil.toFixed(3)}, late=${lateSigil.toFixed(3)})`);
  assert.ok(peakArc > preArcScale + 0.65, `resonance arc snaps outward from tightened orbit (${preArcScale.toFixed(2)} -> ${peakArc.toFixed(2)})`);
  assert.ok(peakArc > lateArc + 0.05, `resonance arc exhibits crisp overshoot (peak=${peakArc.toFixed(3)}, late=${lateArc.toFixed(3)})`);
  assert.ok(peakReleaseScale > 1.8, `release shock-crest ring expands sharply (peak=${peakReleaseScale.toFixed(2)})`);
  assert.ok(opacitySamples[0] > 0.9, 'release begins opaque');
  assert.ok(opacitySamples[opacitySamples.length - 1] < 0.25, 'release fades smoothly near 0.35s');

  // Advance past 0.35s -> burst completes and hides cleanly
  t += 0.05;
  aura.update(0.05, t);
  assert.equal(aura.releasing, false, 'release completes by 0.35s');
  assert.equal(aura.active, false, 'aura hides after release completes');
  assert.equal(releaseGroup.visible, false);
  assert.equal(runeMat.uniforms.uOpacity.value, 0);

  // Standalone triggerRelease from idle also runs & completes cleanly in 0.35s
  aura.triggerRelease({ x: 5, y: 5, z: 5 }, 'verdant');
  assert.equal(aura.releasing, true);
  assert.equal(aura.element, 'verdant');
  aura.update(CAST_AURA_RELEASE_DURATION + 0.01, t + 0.4);
  assert.equal(aura.releasing, false);
  assert.equal(aura.active, false);

  aura.dispose();
});

test('CastAuraView is NaN/Infinity-safe, supports clear(), and has clean idempotent dispose()', () => {
  const scene = new THREE.Scene();
  const aura = new CastAuraView(scene);
  assert.equal(scene.children.includes(aura.group), true, 'constructor attaches group to provided scene');

  // Feed NaN / Infinity / invalid element inputs
  aura.setCharge({ x: Number.NaN, y: Number.POSITIVE_INFINITY, z: -Number.POSITIVE_INFINITY }, Number.NaN, 'invalid' as unknown as CastAuraElement);
  aura.update(Number.NaN, Number.POSITIVE_INFINITY);
  assertAllTransformsFinite(aura.group, 'after NaN setCharge');

  aura.setCharge({ x: 1, y: 2, z: 3 }, 0.85, 'void');
  aura.update(0.05, 0.5);
  // Non-finite charge is safely treated as 0 without corrupting state
  aura.setCharge({ x: Number.NaN, y: 0, z: 0 }, Number.POSITIVE_INFINITY, 'frost');
  aura.update(-1.0, Number.NaN);
  assert.equal(aura.group.position.x, 1, 'invalid pos preserves last valid anchor');
  assert.equal(aura.element, 'void', 'non-finite charge does not corrupt active element');
  // Valid charge with NaN position updates element while preserving last valid anchor
  aura.setCharge({ x: Number.NaN, y: 0, z: 0 }, 0.7, 'frost');
  aura.update(0.05, Number.NaN);
  assert.equal(aura.group.position.x, 1, 'NaN pos still preserves last valid anchor');
  assert.equal(aura.element, 'frost');
  assertAllTransformsFinite(aura.group, 'after mixed valid/NaN update');

  aura.triggerRelease({ x: Number.NaN, y: Number.NaN, z: Number.NaN }, 'unknown' as unknown as CastAuraElement);
  aura.update(0.05, Number.NaN);
  assertAllTransformsFinite(aura.group, 'after NaN triggerRelease');

  // clear() immediately hides & resets without disposing resources
  aura.clear();
  assert.equal(aura.active, false);
  assert.equal(aura.releasing, false);
  assert.equal(aura.charge, 0);

  // Track dispose calls on every unique geometry & material
  const meshes = collectMeshes(aura.group);
  const uniqueGeos = new Set<THREE.BufferGeometry>();
  const uniqueMats = new Set<THREE.Material>();
  for (const m of meshes) {
    uniqueGeos.add(m.geometry);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) uniqueMats.add(mat);
  }

  let geoDisposes = 0;
  let matDisposes = 0;
  for (const g of uniqueGeos) {
    const orig = g.dispose.bind(g);
    g.dispose = () => { geoDisposes++; orig(); };
  }
  for (const m of uniqueMats) {
    const orig = m.dispose.bind(m);
    m.dispose = () => { matDisposes++; orig(); };
  }

  aura.dispose();
  aura.dispose(); // idempotent second call

  assert.equal(aura.isDisposed, true);
  assert.equal(scene.children.includes(aura.group), false, 'dispose removes group from scene');
  assert.equal(geoDisposes, uniqueGeos.size, 'every owned geometry disposed exactly once');
  assert.equal(matDisposes, uniqueMats.size, 'every owned material disposed exactly once');

  // Post-dispose calls are safe no-ops
  aura.setCharge({ x: 0, y: 0, z: 0 }, 1.0, 'aether');
  aura.triggerRelease({ x: 0, y: 0, z: 0 }, 'solar');
  aura.update(0.05, 1.0);
  assert.equal(aura.active, false);
});
