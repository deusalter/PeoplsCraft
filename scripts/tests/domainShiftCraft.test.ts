// Targeted AAA Craft Audit for DomainShift (Domains 1..5) and ArtVfxView:
// Enforces zero BoxGeometry, zero AdditiveBlending (NormalBlending only),
// strict <= 1.80 HDR ceiling across materials, vertex colors, and instanced colors,
// and sculpted replacements for Domain 1 moon craters, fracture fangs, astrolabe pips,
// moon-cleaver fuller rune, and crescent crossguard wings.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { DomainShift, type DomainId } from '../../src/render/domainShift';
import { ArtVfxView, makeBeamPlasmaMat } from '../../src/render/artView';

const MAX_HDR = 1.80;

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

test('Source static audit: domainShift.ts & artView.ts have ZERO BoxGeometry and ZERO AdditiveBlending', () => {
  const dsPath = path.resolve(process.cwd(), 'src/render/domainShift.ts');
  const avPath = path.resolve(process.cwd(), 'src/render/artView.ts');
  const dsCode = stripComments(fs.readFileSync(dsPath, 'utf8'));
  const avCode = stripComments(fs.readFileSync(avPath, 'utf8'));

  assert.equal(/\bnew\s+THREE\.Box(?:Buffer)?Geometry\b/.test(dsCode), false, 'domainShift.ts must contain ZERO BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(dsCode), false, 'domainShift.ts must contain ZERO AdditiveBlending');

  assert.equal(/\bnew\s+THREE\.Box(?:Buffer)?Geometry\b/.test(avCode), false, 'artView.ts must contain ZERO BoxGeometry');
  assert.equal(/\bAdditiveBlending\b/.test(avCode), false, 'artView.ts must contain ZERO AdditiveBlending');
});

test('DomainShift runtime scene-graph audit across all 5 domains (cutscene peak + active): zero BoxGeometry, zero AdditiveBlending, HDR <= 1.80', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const camPos = { x: 0, y: 64, z: 0 };

  const domainIds: readonly DomainId[] = [1, 2, 3, 4, 5];

  const auditGraph = (label: string): void => {
    let meshCount = 0;
    let maxMatHdr = 0;
    let maxInstHdr = 0;
    let maxVertHdr = 0;

    domain.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount++;
      assert.equal(
        obj.geometry instanceof THREE.BoxGeometry,
        false,
        `${label}: mesh "${obj.name || obj.type}" must not use BoxGeometry`,
      );

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        assert.notEqual(
          mat.blending,
          THREE.AdditiveBlending,
          `${label}: mesh "${obj.name || obj.type}" must not use AdditiveBlending`,
        );
        if (mat instanceof THREE.MeshBasicMaterial) {
          const { r, g, b } = mat.color;
          assert.ok(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b), `${label}: finite material color`);
          maxMatHdr = Math.max(maxMatHdr, r, g, b);
          assert.ok(
            r <= MAX_HDR + 1e-3 && g <= MAX_HDR + 1e-3 && b <= MAX_HDR + 1e-3,
            `${label}: mesh "${obj.name || obj.type}" material color (${r.toFixed(2)}, ${g.toFixed(2)}, ${b.toFixed(2)}) exceeds ${MAX_HDR}`,
          );
        }
      }

      if (obj instanceof THREE.InstancedMesh && obj.instanceColor) {
        const arr = obj.instanceColor.array;
        for (let i = 0; i < arr.length; i++) {
          const v = arr[i];
          assert.ok(Number.isFinite(v), `${label}: finite instanceColor`);
          maxInstHdr = Math.max(maxInstHdr, v);
          assert.ok(v <= MAX_HDR + 1e-3, `${label}: instanceColor ${v.toFixed(2)} exceeds ${MAX_HDR}`);
        }
      }

      const colAttr = obj.geometry.getAttribute('color');
      if (colAttr) {
        const arr = colAttr.array;
        for (let i = 0; i < arr.length; i++) {
          const v = arr[i];
          assert.ok(Number.isFinite(v), `${label}: finite vertex color`);
          maxVertHdr = Math.max(maxVertHdr, v);
          assert.ok(v <= MAX_HDR + 1e-3, `${label}: mesh "${obj.name || obj.type}" vertex color ${v.toFixed(2)} exceeds ${MAX_HDR}`);
        }
      }
    });

    assert.ok(meshCount >= 100, `${label}: expected rich sculpted scene graph (got ${meshCount} meshes)`);
    assert.ok(maxMatHdr <= MAX_HDR + 1e-3 && maxInstHdr <= MAX_HDR + 1e-3 && maxVertHdr <= MAX_HDR + 1e-3);
  };

  // Verify sculpted Domain 1 named meshes exist
  for (const name of [
    'moonCrater_L_0',
    'moonSeamTooth_L_0',
    'astrolabePipA_0',
    'astrolabePipB_0',
    'moonSwordFullerRune',
    'moonSwordGuardL',
    'moonSwordGuardR',
  ]) {
    const obj = domain.root.getObjectByName(name);
    assert.ok(obj instanceof THREE.Mesh, `Sculpted Domain 1 mesh "${name}" must exist`);
    assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, `"${name}" must not be BoxGeometry`);
  }

  let clock = 0;
  for (const id of domainIds) {
    assert.equal(domain.trigger({ x: 0, y: 64, z: -30 }, 0, `craft_${id}`, undefined, undefined, id), true);

    // Pre-impact glint/windup window (~2.0s)
    for (let i = 0; i < 20; i++) {
      clock += 0.1;
      domain.update(0.1, clock, camPos, null);
    }
    auditGraph(`Domain ${id} pre-impact`);

    // Impact cleave/smash peak (~2.4s)
    for (let i = 0; i < 4; i++) {
      clock += 0.1;
      domain.update(0.1, clock, camPos, null);
    }
    auditGraph(`Domain ${id} impact`);

    // Active persistent skybox (~6.0s)
    for (let i = 0; i < 36; i++) {
      clock += 0.1;
      domain.update(0.1, clock, camPos, null);
    }
    assert.equal(domain.phase, 'active', `Domain ${id} must reach active phase`);
    auditGraph(`Domain ${id} active`);

    // Clean dissolve
    domain.endDomain();
    for (let i = 0; i < 16; i++) {
      clock += 0.1;
      domain.update(0.1, clock, camPos, null);
    }
    assert.equal(domain.phase, 'idle', `Domain ${id} must dissolve back to idle`);
  }

  domain.dispose();
  assert.equal(scene.children.includes(domain.root), false);
});

test('ArtVfxView makeBeamPlasmaMat & beam combat arts enforce NormalBlending, depthWrite: false, and HDR <= 1.80', () => {
  const matFilament = makeBeamPlasmaMat(0xffffff, 0x44eeff, { additive: true });
  assert.equal(matFilament.blending, THREE.NormalBlending);
  assert.equal(matFilament.transparent, true);
  assert.equal(matFilament.depthWrite, false);
  assert.ok((matFilament.uniforms.uPeakCap.value as number) <= 1.15);
  matFilament.dispose();

  const view = new ArtVfxView();
  const beamArts = ['prism_rail', 'tempest_spear', 'constellation', 'solar_pillar', 'glacial_lance', 'thunder_step'];
  for (const key of beamArts) {
    view.clear();
    view.spawnSkill(key, 0, 10, 0, 0, 0, -1, 0x55eeff);
    view.update(0.15);
    view.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, `${key}: no BoxGeometry`);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        assert.notEqual(m.blending, THREE.AdditiveBlending, `${key}: no AdditiveBlending`);
      }
    });
  }
  view.dispose();
});
