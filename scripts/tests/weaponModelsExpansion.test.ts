// Unit tests for Wave N2 Sculpted 3D Endgame & Signature Weapon Models Expansion
// (`src/render/weaponModels.ts`) and their zero-BoxGeometry / clamped-HDR craft invariants.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { ITEMS } from '../../src/data/items';
import type { Atlas } from '../../src/render/atlas';
import type { Icons } from '../../src/render/icons';
import { ItemModels } from '../../src/render/itemModel';
import {
  SCULPTED_WEAPON_KEYS,
  buildSculptedWeapon,
  hasSculptedWeapon,
  weaponGlow,
} from '../../src/render/weaponModels';

const WAVE_N2_WEAPONS = [
  'cairn_edge',
  'cairn_bow',
  'cairn_staff',
  'cairn_totem',
  'starfall_blade',
  'lunar_longbow',
  'prism_crossbow',
  'prism_star_focus',
  'sovereign_lash',
  'seam_breaker',
  'long_pike',
  'ember_flail',
] as const;

interface InspectedWeapon {
  geo: THREE.BufferGeometry;
  triCount: number;
  vertCount: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  spanX: number;
  spanY: number;
  spanZ: number;
  maxChannel: number;
  matteVerts: number;
  hdrGlowVerts: number;
}

function inspectWeapon(key: string): InspectedWeapon {
  const geo = buildSculptedWeapon(key);
  assert.ok(geo instanceof THREE.BufferGeometry, `${key} must build a THREE.BufferGeometry`);

  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  const idx = geo.getIndex();

  assert.ok(pos && pos.itemSize === 3, `${key}: missing position attribute`);
  assert.ok(nor && nor.itemSize === 3, `${key}: missing normal attribute`);
  assert.ok(col && col.itemSize === 3, `${key}: missing color attribute`);
  assert.ok(idx && idx.count % 3 === 0, `${key}: geometry must be indexed triangles`);
  assert.equal(pos.count, nor.count, `${key}: position/normal count mismatch`);
  assert.equal(pos.count, col.count, `${key}: position/color count mismatch`);

  for (let i = 0; i < idx.count; i++) {
    const v = idx.getX(i);
    assert.ok(Number.isInteger(v) && v >= 0 && v < pos.count, `${key}: index ${v} out of bounds`);
  }

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let maxChannel = 0;
  let matteVerts = 0;
  let hdrGlowVerts = 0;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${key}: non-finite vertex`);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;

    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Number.isFinite(nLen) && Math.abs(nLen - 1) < 1e-4, `${key}: non-unit normal len=${nLen}`);

    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    assert.ok(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b), `${key}: non-finite color`);
    assert.ok(r >= 0 && g >= 0 && b >= 0, `${key}: negative vertex color`);
    const peak = Math.max(r, g, b);
    if (peak > maxChannel) maxChannel = peak;
    if (peak > 1.3) hdrGlowVerts++;
    else matteVerts++;
  }

  assert.ok(geo.boundingBox && !geo.boundingBox.isEmpty(), `${key}: boundingBox must be computed`);
  assert.ok(geo.boundingSphere && geo.boundingSphere.radius > 0.2, `${key}: boundingSphere must be computed`);

  return {
    geo,
    triCount: idx.count / 3,
    vertCount: pos.count,
    minX, maxX, minY, maxY, minZ, maxZ,
    spanX: maxX - minX,
    spanY: maxY - minY,
    spanZ: maxZ - minZ,
    maxChannel,
    matteVerts,
    hdrGlowVerts,
  };
}

test('all 12 Wave N2 sculpted weapons exist in ITEMS and resolve cleanly through weaponModels & ItemModels', () => {
  assert.ok(WAVE_N2_WEAPONS.length >= 8, 'Wave N2 must expand sculpted models by at least 8 weapons');
  assert.ok(SCULPTED_WEAPON_KEYS.length >= 40, `expected >= 40 sculpted weapons, got ${SCULPTED_WEAPON_KEYS.length}`);

  const stubAtlas = { tiles: [] } as unknown as Atlas;
  const stubIcons = { pixels: new Map() } as unknown as Icons;
  const models = new ItemModels(stubAtlas, stubIcons);

  for (const key of WAVE_N2_WEAPONS) {
    const def = ITEMS.get(key);
    assert.ok(def && def.weapon, `${key} must exist in ITEMS with a weapon definition`);
    assert.ok(def.rarity >= 4, `${key} must be a high-tier endgame/signature weapon (rarity ${def.rarity})`);

    assert.equal(hasSculptedWeapon(key), true, `hasSculptedWeapon(${key}) must be true`);
    assert.ok(SCULPTED_WEAPON_KEYS.includes(key), `${key} must be registered in SCULPTED_WEAPON_KEYS`);

    const glow = weaponGlow(key);
    assert.ok(glow !== null, `weaponGlow(${key}) must be non-null`);
    assert.ok(glow.color > 0 && glow.color <= 0xffffff, `${key}: valid hex glow color`);
    assert.ok(glow.strength >= 0.5 && glow.strength <= 1.5, `${key}: valid glow strength`);

    assert.equal(models.isSculpted(key), true, `ItemModels.isSculpted(${key}) must be true`);
    assert.deepEqual(models.glowColor(key), glow);

    const g1 = models.get(key);
    const g2 = models.get(key);
    assert.ok(g1 instanceof THREE.BufferGeometry, `ItemModels.get(${key}) must return BufferGeometry`);
    assert.equal(g1, g2, `ItemModels.get(${key}) must cache sculpted geometry`);
    g1.dispose();
  }
});

test('src/render/weaponModels.ts contains ZERO BoxGeometry, addBox, addRotatedBox, or AdditiveBlending across the entire file', () => {
  const src = fs.readFileSync(path.resolve('src/render/weaponModels.ts'), 'utf8');
  const codeOnly = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

  assert.equal(/\bBoxGeometry\b/.test(codeOnly), false, 'weaponModels.ts must have ZERO BoxGeometry');
  assert.equal(/\baddBox\s*\(/.test(codeOnly), false, 'weaponModels.ts must have ZERO addBox calls/definitions');
  assert.equal(/\baddRotatedBox\s*\(/.test(codeOnly), false, 'weaponModels.ts must have ZERO addRotatedBox calls/definitions');
  assert.equal(/\bAdditiveBlending\b/.test(codeOnly), false, 'weaponModels.ts must have ZERO AdditiveBlending');
});

test('all 12 Wave N2 weapons have rich sculpted geometry (>= 200 tris), strict <= 1.8 HDR clamping, and true 3D depth', () => {
  const seenSignatures = new Set<string>();

  for (const key of SCULPTED_WEAPON_KEYS) {
    const m = inspectWeapon(key);
    const sig = `${m.vertCount}:${m.spanX.toFixed(3)}:${m.spanY.toFixed(3)}:${m.spanZ.toFixed(3)}`;
    assert.ok(!seenSignatures.has(sig), `${key}: duplicate geometry signature ${sig}`);
    seenSignatures.add(sig);
    m.geo.dispose();
  }

  for (const key of WAVE_N2_WEAPONS) {
    const m = inspectWeapon(key);
    try {
      assert.ok(m.triCount >= 200, `${key}: expected >= 200 sculpted tris, got ${m.triCount}`);
      assert.ok(m.spanX > 0.35 && m.spanX < 1.85, `${key}: spanX out of held-item range (${m.spanX.toFixed(3)})`);
      assert.ok(m.spanY > 0.35 && m.spanY < 1.85, `${key}: spanY out of held-item range (${m.spanY.toFixed(3)})`);
      assert.ok(m.spanZ > 0.14 && m.spanZ < 0.95, `${key}: spanZ expected rich 3D depth > 0.14 (got ${m.spanZ.toFixed(3)})`);
      assert.ok(m.maxChannel <= 1.8001, `${key}: Wave N2 HDR must be strictly clamped <= 1.8 (got ${m.maxChannel.toFixed(3)})`);
      assert.ok(m.matteVerts >= 200, `${key}: expected substantial matte/metal sculpted body verts (got ${m.matteVerts})`);
      assert.ok(m.hdrGlowVerts >= 40, `${key}: expected glowing HDR inlay/edge accent verts (got ${m.hdrGlowVerts})`);
    } finally {
      m.geo.dispose();
    }
  }
});

test('Wave N2 weapon grip alignments match first-person & third-person conventions per archetype', () => {
  // Diagonal melee/magic/pike weapons extend from grip (-0.22, -0.22, 0) out along (+1, +1, 0)
  for (const key of ['cairn_edge', 'cairn_staff', 'starfall_blade', 'prism_star_focus', 'sovereign_lash', 'seam_breaker', 'long_pike'] as const) {
    const m = inspectWeapon(key);
    try {
      assert.ok(m.minX < -0.15 && m.maxX > 0.35, `${key}: melee/magic grip should span from pommel (< -0.15) to tip (> 0.35), got [${m.minX.toFixed(2)}, ${m.maxX.toFixed(2)}]`);
      assert.ok(m.minY < -0.15 && m.maxY > 0.35, `${key}: melee/magic grip should extend upward along +Y, got [${m.minY.toFixed(2)}, ${m.maxY.toFixed(2)}]`);
    } finally {
      m.geo.dispose();
    }
  }

  // Ranged weapons (bows, crossbow, meteor flail) center grip around (+0.16, +0.14, 0)
  for (const key of ['cairn_bow', 'lunar_longbow', 'prism_crossbow', 'ember_flail'] as const) {
    const m = inspectWeapon(key);
    try {
      assert.ok(m.minX < 0.16 && m.maxX > 0.25, `${key}: ranged grip should bracket (+0.16) and aim forward, got [${m.minX.toFixed(2)}, ${m.maxX.toFixed(2)}]`);
      assert.ok(m.minY < 0.14 && m.maxY > 0.25, `${key}: ranged grip should bracket (+0.14) vertically, got [${m.minY.toFixed(2)}, ${m.maxY.toFixed(2)}]`);
    } finally {
      m.geo.dispose();
    }
  }

  // Upright summon totem (`cairn_totem`) anchors at (0, -0.26, 0) and rises vertically along +Y
  const totem = inspectWeapon('cairn_totem');
  try {
    assert.ok(Math.abs((totem.minX + totem.maxX) * 0.5) < 0.05, `cairn_totem should be centered on X around 0 (got [${totem.minX.toFixed(2)}, ${totem.maxX.toFixed(2)}])`);
    assert.ok(totem.minY < -0.20 && totem.maxY > 0.50, `cairn_totem should rise upright from grip (-0.26) to finial (> 0.50), got [${totem.minY.toFixed(2)}, ${totem.maxY.toFixed(2)}]`);
  } finally {
    totem.geo.dispose();
  }
});
