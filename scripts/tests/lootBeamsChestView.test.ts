// Unit tests for Sculpted 3D Rarity Loot Beams (`LootBeamView`) & 4-Variant
// Articulated Sculpted Chests (`ChestView`) — Milestone A8:
// verifies strict zero-BoxGeometry, zero-AdditiveBlending (NormalBlending only),
// clamped HDR (<= 1.85 effective, <= 1.805 on HDR uniforms/materials,
// LOOT_BEAM_MAX_HDR <= 1.8, CHEST_MAX_HDR <= 1.8), matching vertexColors attributes,
// rarity tier mapping & strictly ascending scaling (rare < epic < legendary < mythic),
// category pedestals, flight hiding, pooling & disposal, 4-variant chest classification,
// world scanner sorting/capping/open-air facing, distinct 4-variant sculpted silhouettes,
// articulated hinged lid choreography (closed -> proximity unlatch -> full open + treasure
// aura -> smooth close), throttled world scanning, dimension-switch clearing, 120-frame
// zero-hitch budget, and NaN dt resilience.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import {
  LOOT_BEAM_MAX_HDR,
  LOOT_BEAM_SPECS,
  LOOT_BEAM_TIERS,
  LootBeamView,
  classifyLootCategory,
  lootBeamTierForItemKey,
  lootBeamTierForRarity,
  type LootBeamTier,
  type LootCategory,
  type LootDropInput,
} from '../../src/render/lootBeams';
import {
  CHEST_MAX_HDR,
  CHEST_THEMES,
  CHEST_VARIANTS,
  ChestView,
  classifyChestVariant,
  scanNearbyChests,
  type ChestVariant,
} from '../../src/render/chestView';

const LOOT_BEAMS_SRC = path.resolve(process.cwd(), 'src/render/lootBeams.ts');
const CHEST_VIEW_SRC = path.resolve(process.cwd(), 'src/render/chestView.ts');
const MAX_EFFECTIVE_HDR = 1.85;
const MAX_HDR_UNIFORM = 1.805;
const MAX_PALETTE_HDR = 1.8;
const HDR_EPS = 1e-4;

class MockChestWorld {
  private readonly blocks = new Map<string, number>();
  public readCount = 0;

  private key(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  setBlock(x: number, y: number, z: number, id: number): void {
    const k = this.key(x, y, z);
    if (id === 0) this.blocks.delete(k);
    else this.blocks.set(k, id);
  }

  getBlock(x: number, y: number, z: number): number {
    this.readCount++;
    return this.blocks.get(this.key(x, y, z)) ?? 0;
  }

  clear(): void {
    this.blocks.clear();
  }
}

function makeDrop(
  id: number,
  k: string,
  x: number,
  y: number,
  z: number,
  overrides: Partial<LootDropInput> = {},
): LootDropInput {
  return {
    active: true,
    id,
    k,
    x,
    y,
    z,
    px: x,
    py: y,
    pz: z,
    fly: 0,
    ...overrides,
  };
}

function isEffectivelyVisible(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) return true;
    cur = cur.parent;
  }
  return true;
}

interface CraftAuditStats {
  totalMeshes: number;
  visibleMeshes: number;
  totalVertices: number;
  visibleVertices: number;
  shaderMaterials: number;
  hdrMeshes: number;
}

function assertCraftStandards(root: THREE.Object3D, label: string): CraftAuditStats {
  let totalMeshes = 0;
  let visibleMeshes = 0;
  let totalVertices = 0;
  let visibleVertices = 0;
  let shaderMaterials = 0;
  let hdrMeshes = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    totalMeshes++;
    const vis = isEffectivelyVisible(obj, root);
    if (vis) visibleMeshes++;

    assert.equal(
      obj.geometry instanceof THREE.BoxGeometry || obj.geometry.type === 'BoxGeometry',
      false,
      `${label}: BoxGeometry is strictly forbidden`,
    );

    const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const nrm = obj.geometry.attributes.normal as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 12, `${label}: sculpted mesh must have >= 12 vertices (got ${pos?.count ?? 0})`);
    assert.ok(nrm && nrm.count === pos.count, `${label}: sculpted mesh must have matching normal attribute`);
    totalVertices += pos.count;
    if (vis) visibleVertices += pos.count;

    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `${label}: vertex positions must be finite`,
      );
      assert.ok(
        Number.isFinite(nrm.getX(i)) && Number.isFinite(nrm.getY(i)) && Number.isFinite(nrm.getZ(i)),
        `${label}: vertex normals must be finite`,
      );
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      assert.equal(
        mat.blending,
        THREE.NormalBlending,
        `${label}: every material must use THREE.NormalBlending`,
      );
      assert.notEqual(
        mat.blending,
        THREE.AdditiveBlending,
        `${label}: AdditiveBlending is strictly forbidden`,
      );

      let maxVertR = 1;
      let maxVertG = 1;
      let maxVertB = 1;
      if ('vertexColors' in mat && (mat as { vertexColors?: boolean }).vertexColors === true) {
        const colAttr = obj.geometry.attributes.color as THREE.BufferAttribute | undefined;
        assert.ok(
          colAttr && colAttr.count === pos.count,
          `${label}: vertexColors material must pair with matching geometry color attribute`,
        );
        maxVertR = 0;
        maxVertG = 0;
        maxVertB = 0;
        for (let i = 0; i < colAttr.count; i++) {
          const vr = colAttr.getX(i);
          const vg = colAttr.getY(i);
          const vb = colAttr.getZ(i);
          assert.ok(
            Number.isFinite(vr) && Number.isFinite(vg) && Number.isFinite(vb) &&
            vr >= -HDR_EPS && vg >= -HDR_EPS && vb >= -HDR_EPS,
            `${label}: vertex colors must be finite and non-negative`,
          );
          if (vr > maxVertR) maxVertR = vr;
          if (vg > maxVertG) maxVertG = vg;
          if (vb > maxVertB) maxVertB = vb;
        }
      }

      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        assert.ok(
          Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b),
          `${label}: material color must be finite`,
        );
        assert.ok(
          c.r >= -HDR_EPS && c.g >= -HDR_EPS && c.b >= -HDR_EPS &&
          c.r <= MAX_HDR_UNIFORM &&
          c.g <= MAX_HDR_UNIFORM &&
          c.b <= MAX_HDR_UNIFORM,
          `${label}: material color (${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
        );

        const effR = c.r * maxVertR;
        const effG = c.g * maxVertG;
        const effB = c.b * maxVertB;
        assert.ok(
          effR <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          effG <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          effB <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: effective vertexColor*materialColor HDR (${effR.toFixed(3)}, ${effG.toFixed(3)}, ${effB.toFixed(3)}) must stay <= ${MAX_EFFECTIVE_HDR}`,
        );
        if (mat.toneMapped === false || effR > 1.02 || effG > 1.02 || effB > 1.02) {
          hdrMeshes++;
        }
      }

      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const intensity =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        assert.ok(Number.isFinite(intensity), `${label}: emissiveIntensity must be finite`);
        const er = e.r * intensity;
        const eg = e.g * intensity;
        const eb = e.b * intensity;
        assert.ok(
          Number.isFinite(er) && Number.isFinite(eg) && Number.isFinite(eb) &&
          er >= -HDR_EPS && eg >= -HDR_EPS && eb >= -HDR_EPS &&
          er <= MAX_HDR_UNIFORM &&
          eg <= MAX_HDR_UNIFORM &&
          eb <= MAX_HDR_UNIFORM &&
          er <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          eg <= MAX_EFFECTIVE_HDR + HDR_EPS &&
          eb <= MAX_EFFECTIVE_HDR + HDR_EPS,
          `${label}: emissive HDR (${er.toFixed(3)}, ${eg.toFixed(3)}, ${eb.toFixed(3)}) must stay <= ${MAX_HDR_UNIFORM}`,
        );
      }

      if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterials++;
        for (const [uName, uniform] of Object.entries(mat.uniforms)) {
          const val = uniform?.value;
          if (typeof val === 'number') {
            assert.ok(Number.isFinite(val), `${label}: shader uniform ${uName} must be finite`);
          } else if (val instanceof THREE.Color) {
            assert.ok(
              Number.isFinite(val.r) && Number.isFinite(val.g) && Number.isFinite(val.b) &&
              val.r >= -HDR_EPS && val.g >= -HDR_EPS && val.b >= -HDR_EPS &&
              val.r <= MAX_HDR_UNIFORM &&
              val.g <= MAX_HDR_UNIFORM &&
              val.b <= MAX_HDR_UNIFORM,
              `${label}: shader Color uniform ${uName} (${val.r.toFixed(3)}, ${val.g.toFixed(3)}, ${val.b.toFixed(3)}) must stay in [0, ${MAX_HDR_UNIFORM}]`,
            );
            if (val.r > 1.02 || val.g > 1.02 || val.b > 1.02) hdrMeshes++;
          } else if (val instanceof THREE.Vector2) {
            assert.ok(Number.isFinite(val.x) && Number.isFinite(val.y), `${label}: shader vec2 ${uName} must be finite`);
          } else if (val instanceof THREE.Vector3) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z),
              `${label}: shader vec3 ${uName} must be finite`,
            );
          } else if (val instanceof THREE.Vector4) {
            assert.ok(
              Number.isFinite(val.x) && Number.isFinite(val.y) && Number.isFinite(val.z) && Number.isFinite(val.w),
              `${label}: shader vec4 ${uName} must be finite`,
            );
          }
        }
      }
    }
  });

  return { totalMeshes, visibleMeshes, totalVertices, visibleVertices, shaderMaterials, hdrMeshes };
}

function auditPaletteChannels(obj: unknown, maxHdr: number, label: string): number[] {
  const flatChannels: number[] = [];
  const visit = (val: unknown, keyPath: string): void => {
    if (val instanceof THREE.Color) {
      for (const [ch, v] of [['r', val.r], ['g', val.g], ['b', val.b]] as const) {
        assert.ok(
          Number.isFinite(v) && v >= -HDR_EPS && v <= maxHdr + HDR_EPS,
          `${label}.${keyPath}.${ch} (${v}) must stay in [0, ${maxHdr}]`,
        );
        flatChannels.push(v);
      }
      return;
    }
    if (Array.isArray(val) && val.length === 3 && val.every((x) => typeof x === 'number')) {
      for (let c = 0; c < 3; c++) {
        const v = val[c] as number;
        assert.ok(
          Number.isFinite(v) && v >= -HDR_EPS && v <= maxHdr + HDR_EPS,
          `${label}.${keyPath}[${c}] (${v}) must stay in [0, ${maxHdr}]`,
        );
        flatChannels.push(v);
      }
      return;
    }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        visit(v, keyPath ? `${keyPath}.${k}` : k);
      }
    }
  };
  visit(obj, '');
  assert.ok(flatChannels.length >= 3, `${label}: expected at least one RGB palette entry`);
  return flatChannels;
}

function readNumericMetric(
  spec: unknown,
  candidates: readonly string[],
  fallbackRegex: RegExp,
  label: string,
): number {
  assert.ok(spec && typeof spec === 'object', `${label}: spec must be an object`);
  const rec = spec as Record<string, unknown>;
  for (const key of candidates) {
    const val = rec[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
  }
  for (const [key, val] of Object.entries(rec)) {
    if (fallbackRegex.test(key) && typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  assert.fail(`${label}: could not find numeric metric matching [${candidates.join(', ')}]`);
}

interface VisibleSnapshot {
  visibleMeshCount: number;
  transforms: number[];
  colors: number[];
  uniforms: number[];
  colorSum: number;
}

function captureVisibleSnapshot(root: THREE.Object3D): VisibleSnapshot {
  root.updateMatrixWorld(true);
  let visibleMeshCount = 0;
  const transforms: number[] = [];
  const colors: number[] = [];
  const uniforms: number[] = [];
  let colorSum = 0;

  root.traverse((obj) => {
    if (obj === root || !isEffectivelyVisible(obj, root)) return;
    transforms.push(
      obj.position.x, obj.position.y, obj.position.z,
      obj.rotation.x, obj.rotation.y, obj.rotation.z,
      obj.scale.x, obj.scale.y, obj.scale.z,
    );
    if (!(obj instanceof THREE.Mesh)) return;
    visibleMeshCount++;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if ('color' in mat && (mat as { color?: unknown }).color instanceof THREE.Color) {
        const c = (mat as { color: THREE.Color }).color;
        colors.push(c.r, c.g, c.b);
        colorSum += c.r + c.g + c.b;
      }
      if ('emissive' in mat && (mat as { emissive?: unknown }).emissive instanceof THREE.Color) {
        const e = (mat as { emissive: THREE.Color }).emissive;
        const k =
          'emissiveIntensity' in mat && typeof (mat as { emissiveIntensity?: unknown }).emissiveIntensity === 'number'
            ? (mat as { emissiveIntensity: number }).emissiveIntensity
            : 1;
        colors.push(e.r * k, e.g * k, e.b * k);
        colorSum += (e.r + e.g + e.b) * k;
      }
      if (mat instanceof THREE.ShaderMaterial) {
        for (const uKey of Object.keys(mat.uniforms).sort()) {
          const val = mat.uniforms[uKey]?.value;
          if (typeof val === 'number') {
            uniforms.push(val);
          } else if (val instanceof THREE.Color) {
            uniforms.push(val.r, val.g, val.b);
            colorSum += val.r + val.g + val.b;
          } else if (val instanceof THREE.Vector3) {
            uniforms.push(val.x, val.y, val.z);
          }
        }
      }
    }
  });

  return { visibleMeshCount, transforms, colors, uniforms, colorSum };
}

function l1Diff(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum;
}

function assertAllTransformsFinite(root: THREE.Object3D, label: string): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    assert.ok(
      Number.isFinite(obj.position.x) && Number.isFinite(obj.position.y) && Number.isFinite(obj.position.z),
      `${label}: position must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.rotation.x) && Number.isFinite(obj.rotation.y) && Number.isFinite(obj.rotation.z),
      `${label}: rotation must be finite`,
    );
    assert.ok(
      Number.isFinite(obj.scale.x) && Number.isFinite(obj.scale.y) && Number.isFinite(obj.scale.z),
      `${label}: scale must be finite`,
    );
    for (const el of obj.matrixWorld.elements) {
      assert.ok(Number.isFinite(el), `${label}: matrixWorld elements must be finite`);
    }
  });
}

function computeVisibleBounds(root: THREE.Object3D): THREE.Vector3 {
  root.updateMatrixWorld(true);
  const bbox = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, root)) return;
    obj.geometry.computeBoundingBox();
    if (obj.geometry.boundingBox) {
      bbox.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
    }
  });
  const size = new THREE.Vector3();
  bbox.getSize(size);
  return size;
}

function buildVariantChestWorld(variant: ChestVariant, x: number, y: number, z: number): { world: MockChestWorld; dim: number } {
  const world = new MockChestWorld();
  let dim = 0;
  if (variant === 'overworld') {
    dim = 0;
    world.setBlock(x, y - 1, z, B.grass);
    world.setBlock(x - 1, y - 1, z, B.dirt);
    world.setBlock(x + 1, y - 1, z, B.grass);
  } else if (variant === 'dungeon') {
    dim = 0;
    world.setBlock(x, y - 1, z, B.wardstone);
    world.setBlock(x - 1, y, z, B.wardstone);
    world.setBlock(x, y, z - 1, B.wardstone);
  } else if (variant === 'hollow') {
    dim = 1;
    world.setBlock(x, y - 1, z, B.deepstone);
    world.setBlock(x - 1, y, z, B.sporelamp);
  } else {
    dim = 2;
    world.setBlock(x, y - 1, z, B.riftstone);
    world.setBlock(x - 1, y - 1, z, B.skyturf);
  }
  world.setBlock(x, y, z, B.chest);
  return { world, dim };
}

function makeScannedChest(variant: ChestVariant, x: number, y: number, z: number) {
  const { world, dim } = buildVariantChestWorld(variant, x, y, z);
  const found = scanNearbyChests(world, x, y, z, dim, 4, 4, 4);
  assert.equal(found.length, 1, `expected single scanned ${variant} chest at (${x},${y},${z})`);
  assert.equal(found[0].variant, variant, `scanned chest must classify as ${variant}`);
  return found[0];
}

function readOptionalFacingYaw(chest: unknown): number | null {
  if (!chest || typeof chest !== 'object') return null;
  const rec = chest as Record<string, unknown>;
  for (const key of ['facingYaw', 'yaw', 'rotY', 'facing', 'facingAngle']) {
    const val = rec[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
  }
  return null;
}

function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// ----------------------------------------------------------------------------
// 1. Static Source & 3D Craft Audit (`lootBeams.ts` & `chestView.ts`)
// ----------------------------------------------------------------------------

test('LootBeamView & ChestView enforce zero BoxGeometry, NormalBlending only, finite sculpted geometry, and clamped HDR <= 1.8', () => {
  for (const [label, filePath] of [
    ['src/render/lootBeams.ts', LOOT_BEAMS_SRC],
    ['src/render/chestView.ts', CHEST_VIEW_SRC],
  ] as const) {
    const src = fs.readFileSync(filePath, 'utf8');
    assert.equal(/\bBoxGeometry\b/.test(src), false, `${label} must contain ZERO BoxGeometry`);
    assert.equal(/\bBoxBufferGeometry\b/.test(src), false, `${label} must contain ZERO BoxBufferGeometry`);
    assert.equal(/\bAdditiveBlending\b/.test(src), false, `${label} must contain ZERO AdditiveBlending`);
  }

  assert.ok(LOOT_BEAM_MAX_HDR <= MAX_PALETTE_HDR + HDR_EPS, `LOOT_BEAM_MAX_HDR must be <= 1.8 (got ${LOOT_BEAM_MAX_HDR})`);
  assert.ok(CHEST_MAX_HDR <= MAX_PALETTE_HDR + HDR_EPS, `CHEST_MAX_HDR must be <= 1.8 (got ${CHEST_MAX_HDR})`);

  for (const tier of LOOT_BEAM_TIERS) {
    auditPaletteChannels(LOOT_BEAM_SPECS[tier], MAX_PALETTE_HDR, `LOOT_BEAM_SPECS.${tier}`);
  }
  for (const variant of CHEST_VARIANTS) {
    auditPaletteChannels(CHEST_THEMES[variant], MAX_PALETTE_HDR, `CHEST_THEMES.${variant}`);
  }

  // Instantiate LootBeamView with all 4 rarity tiers active
  const scene = new THREE.Scene();
  const lootView = new LootBeamView(scene, { maxDistance: 64 });
  assert.equal(scene.children.includes(lootView.root), true, 'LootBeamView must attach root to scene');

  const tierDrops: LootDropInput[] = [
    makeDrop(1, 'umbrite_bar', 2, 64, 0),  // rarity 3 -> rare
    makeDrop(2, 'aether_bar', 6, 64, 0),   // rarity 4 -> epic
    makeDrop(3, 'prism_heart', 10, 64, 0), // rarity 5 -> legendary
    makeDrop(4, 'cairn_heart', 14, 64, 0), // rarity 6 -> mythic
  ];
  for (let i = 0; i < 6; i++) {
    lootView.update(1 / 60, 0.25 + i / 60, tierDrops, 8, 64, 4, 1);
  }
  assert.equal(lootView.activeCount, 4, 'all 4 rarity tier beams must be active');
  assert.equal(lootView.visibleCount, 4, 'all 4 rarity tier beams must be visible');

  const lootStats = assertCraftStandards(lootView.root, 'lootBeams_all_4_tiers');
  assert.ok(lootStats.visibleMeshes >= 12, `4 active loot beams must have rich multi-part sculpted meshes (got ${lootStats.visibleMeshes})`);
  assert.ok(lootStats.visibleVertices >= 300, `4 active loot beams must have detailed geometry (got ${lootStats.visibleVertices})`);

  // Instantiate ChestView with all 4 chest variants active, including an open chest
  const chestView = new ChestView(scene, { maxChests: 8, maxDistance: 64 });
  assert.equal(scene.children.includes(chestView.root), true, 'ChestView must attach root to scene');

  const allFourChests = [
    makeScannedChest('overworld', 0, 66, 0),
    makeScannedChest('dungeon', 4, 34, 0),
    makeScannedChest('hollow', 8, 40, 0),
    makeScannedChest('rift', 12, 80, 0),
  ];
  chestView.setChests(allFourChests, 0);
  const openCoord: [number, number, number] = [0, 66, 0];
  for (let i = 0; i < 45; i++) {
    chestView.update(1 / 60, 0.2 + i / 60, null, 2, 66, 2, 0, openCoord);
  }

  assert.equal(chestView.activeCount, 4, 'all 4 chest variants must be active');
  assert.equal(chestView.visibleCount, 4, 'all 4 chest variants must be visible');

  const chestStats = assertCraftStandards(chestView.root, 'chestView_all_4_variants_with_open');
  assert.ok(chestStats.visibleMeshes >= 16, `4 sculpted chests must have rich multi-part meshes (got ${chestStats.visibleMeshes})`);
  assert.ok(chestStats.visibleVertices >= 480, `4 sculpted chests must have detailed geometry (got ${chestStats.visibleVertices})`);

  lootView.dispose();
  chestView.dispose();
  assert.equal(scene.children.includes(lootView.root), false, 'LootBeamView.dispose must detach root from scene');
  assert.equal(scene.children.includes(chestView.root), false, 'ChestView.dispose must detach root from scene');
});

// ----------------------------------------------------------------------------
// 2. LootBeamView Rarity Tier Mapping, Scaling, Category Pedestals, Flight Hiding, Pooling & Disposal
// ----------------------------------------------------------------------------

test('LootBeamView maps rarities & categories accurately, scales strictly rare < epic < legendary < mythic, filters flying/common drops, animates, culls & disposes cleanly', () => {
  // Confirm every test item key exists in src/data/items.ts
  const verifiedKeys = [
    'stick', 'gold_bar', 'lumenite',
    'umbrite_bar', 'aether_bar', 'prism_heart', 'cairn_heart',
    'umbrite_sword', 'cairn_edge', 'veil_odachi',
    'umbrite_melee_1', 'skydancer_1', 'crucible_1',
    'sporeveil_wings', 'stormplume_wings', 'solar_cairn_wings',
    'trophy_colossus', 'trophy_luminarch', 'trophy_void',
    'mycelial_crown', 'sovereign_light', 'nightlord_signet',
  ];
  for (const k of verifiedKeys) {
    assert.ok(ITEMS.has(k), `test item key "${k}" must exist in src/data/items.ts`);
  }

  // Exact tier ordering
  const expectedTiers: LootBeamTier[] = ['rare', 'epic', 'legendary', 'mythic'];
  assert.deepEqual([...LOOT_BEAM_TIERS], expectedTiers);

  // lootBeamTierForRarity
  assert.equal(lootBeamTierForRarity(0), null);
  assert.equal(lootBeamTierForRarity(1), null);
  assert.equal(lootBeamTierForRarity(2), null);
  assert.equal(lootBeamTierForRarity(-1), null);
  assert.equal(lootBeamTierForRarity(Number.NaN), null);
  assert.equal(lootBeamTierForRarity(3), 'rare');
  assert.equal(lootBeamTierForRarity(4), 'epic');
  assert.equal(lootBeamTierForRarity(5), 'legendary');
  assert.equal(lootBeamTierForRarity(6), 'mythic');
  assert.equal(lootBeamTierForRarity(7), 'mythic');
  assert.equal(lootBeamTierForRarity(99), 'mythic');

  // lootBeamTierForItemKey
  assert.equal(lootBeamTierForItemKey('stick'), null);
  assert.equal(lootBeamTierForItemKey('gold_bar'), null);
  assert.equal(lootBeamTierForItemKey('lumenite'), null);
  assert.equal(lootBeamTierForItemKey('umbrite_bar'), 'rare');
  assert.equal(lootBeamTierForItemKey('aether_bar'), 'epic');
  assert.equal(lootBeamTierForItemKey('prism_heart'), 'legendary');
  assert.equal(lootBeamTierForItemKey('cairn_heart'), 'mythic');
  assert.equal(lootBeamTierForItemKey('nonexistent_item_key_xyz'), null);

  // classifyLootCategory across all 6 categories
  const expectedCategories: Array<[string, LootCategory]> = [
    ['umbrite_sword', 'weapon'],
    ['cairn_edge', 'weapon'],
    ['veil_odachi', 'weapon'],
    ['umbrite_melee_1', 'armor'],
    ['skydancer_1', 'armor'],
    ['crucible_1', 'armor'],
    ['sporeveil_wings', 'wings'],
    ['stormplume_wings', 'wings'],
    ['solar_cairn_wings', 'wings'],
    ['trophy_colossus', 'trophy'],
    ['trophy_luminarch', 'trophy'],
    ['trophy_void', 'trophy'],
    ['mycelial_crown', 'relic'],
    ['sovereign_light', 'relic'],
    ['nightlord_signet', 'relic'],
    ['umbrite_bar', 'material'],
    ['aether_bar', 'material'],
    ['prism_heart', 'material'],
    ['cairn_heart', 'material'],
  ];
  for (const [key, want] of expectedCategories) {
    assert.equal(classifyLootCategory(key), want, `classifyLootCategory("${key}") must return "${want}"`);
  }

  // Strictly ascending beam heights, radii, and mote counts across rare < epic < legendary < mythic
  const heights = expectedTiers.map((t) =>
    readNumericMetric(LOOT_BEAM_SPECS[t], ['height', 'beamHeight', 'pillarHeight', 'columnHeight'], /height/i, `LOOT_BEAM_SPECS.${t}`),
  );
  const radii = expectedTiers.map((t) =>
    readNumericMetric(LOOT_BEAM_SPECS[t], ['radius', 'beamRadius', 'baseRadius', 'pillarRadius'], /radius/i, `LOOT_BEAM_SPECS.${t}`),
  );
  const motes = expectedTiers.map((t) =>
    readNumericMetric(LOOT_BEAM_SPECS[t], ['moteCount', 'motes', 'motesCount', 'particleCount'], /mote/i, `LOOT_BEAM_SPECS.${t}`),
  );

  for (let i = 1; i < expectedTiers.length; i++) {
    assert.ok(
      heights[i] > heights[i - 1],
      `beam height must strictly ascend: ${expectedTiers[i - 1]}=${heights[i - 1]} < ${expectedTiers[i]}=${heights[i]}`,
    );
    assert.ok(
      radii[i] > radii[i - 1],
      `beam radius must strictly ascend: ${expectedTiers[i - 1]}=${radii[i - 1]} < ${expectedTiers[i]}=${radii[i]}`,
    );
    assert.ok(
      motes[i] > motes[i - 1],
      `mote count must strictly ascend: ${expectedTiers[i - 1]}=${motes[i - 1]} < ${expectedTiers[i]}=${motes[i]}`,
    );
  }

  // Verify actual rendered 3D beam heights also strictly ascend across rare < epic < legendary < mythic
  const tierItemKeys: readonly string[] = ['umbrite_bar', 'aether_bar', 'prism_heart', 'cairn_heart'];
  const renderedHeights: number[] = [];
  for (let i = 0; i < tierItemKeys.length; i++) {
    const v = new LootBeamView(undefined, { maxDistance: 48 });
    v.update(1 / 60, 0.5, [makeDrop(100 + i, tierItemKeys[i], 0, 64, 0)], 0, 64, 4, 1);
    const bounds = computeVisibleBounds(v.root);
    renderedHeights.push(bounds.y);
    v.dispose();
  }
  for (let i = 1; i < renderedHeights.length; i++) {
    assert.ok(
      renderedHeights[i] > renderedHeights[i - 1],
      `rendered 3D beam height must ascend: ${expectedTiers[i - 1]}=${renderedHeights[i - 1].toFixed(2)} < ${expectedTiers[i]}=${renderedHeights[i].toFixed(2)}`,
    );
  }

  // Category pedestals: all 6 categories at mythic tier render cleanly and pass craft audit
  const categoryDrops: LootDropInput[] = [
    makeDrop(201, 'cairn_edge', 0, 64, 0),        // weapon
    makeDrop(202, 'crucible_1', 3, 64, 0),        // armor
    makeDrop(203, 'solar_cairn_wings', 6, 64, 0), // wings
    makeDrop(204, 'sovereign_light', 9, 64, 0),   // relic
    makeDrop(205, 'trophy_void', 12, 64, 0),      // trophy
    makeDrop(206, 'cairn_heart', 15, 64, 0),      // material
  ];
  const catView = new LootBeamView(undefined, { maxDistance: 48 });
  catView.update(1 / 60, 0.4, categoryDrops, 7, 64, 4, 1);
  assert.equal(catView.activeCount, 6, 'all 6 loot categories must activate beams');
  assert.equal(catView.visibleCount, 6, 'all 6 loot categories must be visible');
  assertCraftStandards(catView.root, 'lootBeams_all_6_categories');
  catView.dispose();

  // Filtering (inactive, common/uncommon/deep, flying), animation, distance culling, pooling, clear & idempotent dispose
  const scene = new THREE.Scene();
  const view = new LootBeamView(scene, { maxDistance: 16 });

  const mixedDrops: LootDropInput[] = [
    makeDrop(1, 'cairn_heart', 2, 64, 0, { active: false }),  // ignored: inactive
    makeDrop(2, 'stick', 2, 64, 0),                           // ignored: rarity 0
    makeDrop(3, 'gold_bar', 2, 64, 0),                        // ignored: rarity 1
    makeDrop(4, 'lumenite', 2, 64, 0),                        // ignored: rarity 2
    makeDrop(5, 'cairn_edge', 2, 64, 0, { fly: 0.35 }),       // ignored: flying
    makeDrop(6, 'umbrite_bar', 3, 64, 0, { fly: 0 }),         // active & near (dist ~3)
    makeDrop(7, 'prism_heart', 30, 64, 0, { fly: 0 }),        // far (dist ~30 > maxDistance 16)
  ];

  view.update(1 / 60, 0.2, mixedDrops, 0, 64, 0, 1);
  assert.equal(view.visibleCount, 1, 'only grounded rarity >= 3 drop within maxDistance must be visible');
  assert.ok(view.activeCount >= 1 && view.activeCount <= 2, 'activeCount must exclude inactive, common, and flying drops');

  // Animation of rising motes & rotating sigils over time
  const snapStart = captureVisibleSnapshot(view.root);
  for (let i = 1; i <= 45; i++) {
    view.update(1 / 60, 0.2 + i / 60, mixedDrops, 0, 64, 0, 1);
  }
  const snapLater = captureVisibleSnapshot(view.root);
  const animDelta =
    l1Diff(snapStart.transforms, snapLater.transforms) +
    l1Diff(snapStart.uniforms, snapLater.uniforms);
  assert.ok(animDelta > 0.05, `rising motes and rotating sigils must animate measurably over time (delta=${animDelta.toFixed(4)})`);
  assertCraftStandards(view.root, 'lootBeams_animated');

  // Distance culling: walking near the far drop reveals it and culls the near one
  view.update(1 / 60, 1.1, mixedDrops, 29, 64, 0, 1);
  assert.equal(view.visibleCount, 1, 'walking near far drop must reveal it and cull the old one');

  // Walking far away from all drops culls all
  view.update(1 / 60, 1.2, mixedDrops, 200, 64, 200, 1);
  assert.equal(view.visibleCount, 0, 'walking far from all drops must cull all beams');

  // Pooling reuse: drop 6 lands in flight -> hides; drop 8 spawns at origin -> activates
  const reusedDrops: LootDropInput[] = [
    makeDrop(6, 'umbrite_bar', 3, 64, 0, { fly: 1 }),
    makeDrop(8, 'cairn_edge', 1, 64, 0, { fly: 0 }),
  ];
  view.update(1 / 60, 1.3, reusedDrops, 0, 64, 0, 1);
  assert.equal(view.visibleCount, 1, 'newly grounded drop must reuse pool slot cleanly while flying drop hides');

  // clear() hides every mesh and resets counts
  view.clear();
  assert.equal(view.activeCount, 0);
  assert.equal(view.visibleCount, 0);
  let visibleAfterClear = 0;
  view.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && isEffectivelyVisible(obj, view.root)) visibleAfterClear++;
  });
  assert.equal(visibleAfterClear, 0, 'LootBeamView.clear() must hide every rendered mesh');

  // Idempotent dispose() and post-dispose safety
  assert.doesNotThrow(() => view.dispose());
  assert.equal(scene.children.includes(view.root), false);
  assert.equal(view.activeCount, 0);
  assert.equal(view.visibleCount, 0);
  assert.doesNotThrow(() => view.dispose(), 'second LootBeamView.dispose() must be idempotent');
  assert.doesNotThrow(() => view.clear(), 'clear() after dispose() must not throw');
  assert.doesNotThrow(() => view.update(1 / 60, 2.0, reusedDrops, 0, 64, 0, 1), 'update() after dispose() must not throw');
});

// ----------------------------------------------------------------------------
// 3. ChestView Variant Classification, World Scanner, Distinct 4-Variant Silhouettes & Facing
// ----------------------------------------------------------------------------

test('ChestView classifies all 4 biome/dimension variants, scans & sorts chests with open-air facing, and renders 4 distinct silhouettes & palettes', () => {
  const expectedVariants: ChestVariant[] = ['overworld', 'dungeon', 'hollow', 'rift'];
  assert.deepEqual([...CHEST_VARIANTS], expectedVariants);

  // 3a. classifyChestVariant
  // Overworld surface chest
  {
    const w = new MockChestWorld();
    w.setBlock(10, 65, 10, B.grass);
    w.setBlock(10, 66, 10, B.chest);
    assert.equal(classifyChestVariant(w, 10, 66, 10, 0), 'overworld');
  }
  // Dungeon via nearby B.wardstone
  {
    const w = new MockChestWorld();
    w.setBlock(10, 63, 10, B.wardstone);
    w.setBlock(11, 64, 10, B.wardstone);
    w.setBlock(10, 64, 10, B.chest);
    assert.equal(classifyChestVariant(w, 10, 64, 10, 0), 'dungeon');
  }
  // Dungeon via underground depth (y < 46)
  {
    const w = new MockChestWorld();
    w.setBlock(10, 31, 10, B.stone);
    w.setBlock(10, 32, 10, B.chest);
    assert.equal(classifyChestVariant(w, 10, 32, 10, 0), 'dungeon');
  }
  // Hollow via dim === 1
  {
    const w = new MockChestWorld();
    w.setBlock(10, 64, 10, B.chest);
    assert.equal(classifyChestVariant(w, 10, 64, 10, 1), 'hollow');
  }
  // Hollow via nearby B.deepstone / B.sporelamp in dim 0
  {
    const w = new MockChestWorld();
    w.setBlock(10, 50, 10, B.chest);
    w.setBlock(10, 49, 10, B.deepstone);
    w.setBlock(11, 50, 10, B.sporelamp);
    assert.equal(classifyChestVariant(w, 10, 50, 10, 0), 'hollow');
  }
  // Rift via dim === 2
  {
    const w = new MockChestWorld();
    w.setBlock(10, 64, 10, B.chest);
    assert.equal(classifyChestVariant(w, 10, 64, 10, 2), 'rift');
  }
  // Rift via nearby B.riftstone / B.skyturf in dim 0
  {
    const w = new MockChestWorld();
    w.setBlock(10, 72, 10, B.chest);
    w.setBlock(10, 71, 10, B.riftstone);
    w.setBlock(11, 71, 10, B.skyturf);
    assert.equal(classifyChestVariant(w, 10, 72, 10, 0), 'rift');
  }

  // 3b. scanNearbyChests detection, ignoring non-chests, nearest-first sort, maxChests cap
  const scanWorld = new MockChestWorld();
  const px = 10;
  const py = 64;
  const pz = 10;
  const chestCoords: Array<[number, number, number]> = [
    [12, 64, 10],
    [15, 64, 10],
    [18, 65, 10],
    [22, 64, 10],
    [26, 64, 10],
  ];
  for (const [cx, cy, cz] of chestCoords) {
    scanWorld.setBlock(cx, cy, cz, B.chest);
  }
  // Distractors that must be ignored
  scanWorld.setBlock(11, 64, 10, B.stone);
  scanWorld.setBlock(10, 64, 11, B.altar1);
  scanWorld.setBlock(11, 64, 11, B.workbench);
  scanWorld.setBlock(12, 64, 11, B.crate);
  scanWorld.setBlock(13, 64, 11, B.town_pylon);
  // Out-of-range chest beyond scanR
  scanWorld.setBlock(55, 64, 10, B.chest);

  const detected = scanNearbyChests(scanWorld, px, py, pz, 0, 10, 20, 4);
  assert.equal(detected.length, 5, 'scanNearbyChests must detect all 5 in-range chests and ignore non-chest blocks');
  let prevDistSq = -1;
  for (let i = 0; i < chestCoords.length; i++) {
    const [ex, ey, ez] = chestCoords[i];
    const got = detected[i];
    assert.equal(got.x, ex);
    assert.equal(got.y, ey);
    assert.equal(got.z, ez);
    const dSq = (got.x + 0.5 - px) ** 2 + (got.y + 0.5 - py) ** 2 + (got.z + 0.5 - pz) ** 2;
    assert.ok(dSq >= prevDistSq, 'detected chests must be sorted nearest-first');
    prevDistSq = dSq;
  }

  const capped = scanNearbyChests(scanWorld, px, py, pz, 0, 2, 20, 4);
  assert.equal(capped.length, 2, 'scanNearbyChests must respect maxChests cap');
  assert.equal(capped[0].x, 12);
  assert.equal(capped[1].x, 15);

  // 3c. Open-air facing yaw selection across all 4 cardinal directions
  const cardinalOpenSides: Array<{ label: string; open: [number, number] }> = [
    { label: '+Z', open: [0, 1] },
    { label: '+X', open: [1, 0] },
    { label: '-Z', open: [0, -1] },
    { label: '-X', open: [-1, 0] },
  ];
  const facingYaws: number[] = [];
  for (const side of cardinalOpenSides) {
    const w = new MockChestWorld();
    const cx = 10;
    const cy = 64;
    const cz = 10;
    w.setBlock(cx, cy, cz, B.chest);
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      if (dx === side.open[0] && dz === side.open[1]) continue;
      w.setBlock(cx + dx, cy, cz + dz, B.stone);
    }
    const [c] = scanNearbyChests(w, cx, cy, cz, 0, 4, 4, 2);
    assert.ok(c, `chest with open side ${side.label} must be scanned`);

    let yaw = readOptionalFacingYaw(c);
    if (yaw === null) {
      // Fallback: inspect rendered root child yaw in ChestView
      const v = new ChestView(undefined, { maxChests: 2, maxDistance: 32 });
      v.setChests([c], 0);
      v.update(1 / 60, 0.1, null, cx, cy, cz + 6, 0, null);
      const slot = v.root.children.find((ch) => ch.visible);
      assert.ok(slot, `visible chest slot must exist for open side ${side.label}`);
      yaw = slot.rotation.y;
      v.dispose();
    }
    assert.ok(Number.isFinite(yaw), `facing yaw for open side ${side.label} must be finite`);
    facingYaws.push(yaw);
  }
  for (let i = 0; i < facingYaws.length; i++) {
    for (let j = i + 1; j < facingYaws.length; j++) {
      const diff = angleDiff(facingYaws[i], facingYaws[j]);
      assert.ok(
        diff > 0.5,
        `open-air directions ${cardinalOpenSides[i].label} and ${cardinalOpenSides[j].label} must pick distinct facing yaws (diff=${diff.toFixed(3)})`,
      );
    }
  }

  // 3d. Distinct CHEST_THEMES palettes across all 4 variants
  const paletteVectors = expectedVariants.map((variant) =>
    auditPaletteChannels(CHEST_THEMES[variant], MAX_PALETTE_HDR, `CHEST_THEMES.${variant}`),
  );
  for (let i = 0; i < expectedVariants.length; i++) {
    for (let j = i + 1; j < expectedVariants.length; j++) {
      const a = paletteVectors[i];
      const b = paletteVectors[j];
      const n = Math.min(a.length, b.length);
      let sqSum = 0;
      for (let k = 0; k < n; k++) sqSum += (a[k] - b[k]) ** 2;
      const dist = Math.sqrt(sqSum);
      assert.ok(
        dist > 0.1,
        `CHEST_THEMES.${expectedVariants[i]} and ${expectedVariants[j]} must have distinct palettes (dist=${dist.toFixed(4)})`,
      );
    }
  }

  // 3e. Distinct 4-variant sculpted 3D silhouettes / mesh geometry signatures
  const signatureCounts = new Map<string, ChestVariant[]>();
  for (const variant of expectedVariants) {
    const chest = makeScannedChest(variant, 0, variant === 'dungeon' ? 32 : 66, 0);
    const v = new ChestView(undefined, { maxChests: 2, maxDistance: 32 });
    v.setChests([chest], variant === 'hollow' ? 1 : variant === 'rift' ? 2 : 0);
    v.update(1 / 60, 0.4, null, 0, chest.y, 12, variant === 'hollow' ? 1 : variant === 'rift' ? 2 : 0, null);
    v.root.updateMatrixWorld(true);

    const meshVertCounts: number[] = [];
    const bbox = new THREE.Box3();
    let totalVerts = 0;
    v.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !isEffectivelyVisible(obj, v.root)) return;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
      meshVertCounts.push(pos.count);
      totalVerts += pos.count;
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        bbox.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
      }
    });
    meshVertCounts.sort((a, b) => a - b);
    const size = new THREE.Vector3();
    bbox.getSize(size);

    assert.ok(meshVertCounts.length >= 4, `${variant}: sculpted chest must consist of >= 4 meshes (got ${meshVertCounts.length})`);
    assert.ok(totalVerts >= 120, `${variant}: sculpted chest must have >= 120 vertices (got ${totalVerts})`);
    assert.ok(size.x >= 0.4 && size.y >= 0.4 && size.z >= 0.4, `${variant}: chest must have substantial 3D volume`);

    const sig = `m=${meshVertCounts.length}|v=${totalVerts}|d=${meshVertCounts.join(',')}|b=${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)}`;
    const list = signatureCounts.get(sig) ?? [];
    list.push(variant);
    signatureCounts.set(sig, list);

    v.dispose();
  }

  assert.equal(
    signatureCounts.size,
    expectedVariants.length,
    `all 4 chest variants must have distinct sculpted 3D silhouettes (duplicates: ${
      [...signatureCounts.values()].filter((g) => g.length > 1).map((g) => g.join('+')).join('; ')
    })`,
  );
});

// ----------------------------------------------------------------------------
// 4. ChestView Articulated Hinged Lid Choreography (Closed -> Proximity Unlatch -> Full Open + Treasure Aura)
// ----------------------------------------------------------------------------

test('ChestView articulates hinged lid through closed, proximity unlatch, wide open with animated clamped-HDR treasure aura, and smooth close', () => {
  const chest = makeScannedChest('overworld', 10, 64, 10);
  const view = new ChestView(undefined, { maxChests: 4, maxDistance: 40 });
  view.setChests([chest], 0);

  const captureRotXMap = (root: THREE.Object3D): Map<THREE.Object3D, number> => {
    const map = new Map<THREE.Object3D, number>();
    root.traverse((obj) => {
      if (obj !== root) map.set(obj, obj.rotation.x);
    });
    return map;
  };

  let t = 0;

  // Phase A: Player far (dist = 18) -> lid stays closed
  for (let i = 0; i < 30; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 28.5, 0, null);
  }
  assert.equal(view.visibleCount, 1, 'chest at dist=18 must be visible within maxDistance=40');
  const farRots = captureRotXMap(view.root);
  const farSnap = captureVisibleSnapshot(view.root);

  // Phase B: Player close (dist = 2.5) without opening -> lid subtly cracks/unlatches
  for (let i = 0; i < 50; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 13.0, 0, null);
  }
  const closeRots = captureRotXMap(view.root);

  // Phase C: Open chest (openChestAt = [10, 64, 10]) -> hinged lid swings wide open + treasure aura animates
  const openCoord: [number, number, number] = [10, 64, 10];
  for (let i = 0; i < 60; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 13.0, 0, openCoord);
  }
  const openRots = captureRotXMap(view.root);
  const openSnap1 = captureVisibleSnapshot(view.root);
  assertCraftStandards(view.root, 'chest_open_phase_c_1');

  // Step additional frames while open to verify live interior treasure aura / motes animation
  for (let i = 0; i < 30; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 13.0, 0, openCoord);
  }
  const openSnap2 = captureVisibleSnapshot(view.root);
  assertCraftStandards(view.root, 'chest_open_phase_c_2');

  // Phase D1: Close chest (openChestAt = null) while still close (dist = 2.5)
  for (let i = 0; i < 60; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 13.0, 0, null);
  }
  const reclosedNearRots = captureRotXMap(view.root);

  // Phase D2: Step far away (dist = 18) -> lid smoothly settles all the way closed
  for (let i = 0; i < 60; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 28.5, 0, null);
  }
  const reclosedFarRots = captureRotXMap(view.root);

  // Identify the articulated hinged lid pivot node (prefer nodes named lid/hinge, else max |open - far| rotX)
  const candidates: Array<{ obj: THREE.Object3D; delta: number; named: boolean }> = [];
  for (const [obj, openX] of openRots.entries()) {
    const farX = farRots.get(obj) ?? 0;
    const delta = Math.abs(openX - farX);
    if (delta > 0.01) {
      candidates.push({ obj, delta, named: /lid|hinge/i.test(obj.name) });
    }
  }
  assert.ok(candidates.length > 0, 'opening chest must articulate a hinged lid pivot around X axis');
  const namedCandidates = candidates.filter((c) => c.named);
  const pool = namedCandidates.length > 0 ? namedCandidates : candidates;
  pool.sort((a, b) => b.delta - a.delta);
  const lid = pool[0].obj;

  const farRotX = Math.abs(farRots.get(lid) ?? 0);
  const closeRotX = Math.abs(closeRots.get(lid) ?? 0);
  const openRotX = Math.abs(openRots.get(lid) ?? 0);
  const reclosedNearRotX = Math.abs(reclosedNearRots.get(lid) ?? 0);
  const reclosedFarRotX = Math.abs(reclosedFarRots.get(lid) ?? 0);

  assert.ok(farRotX < 0.03, `lid must stay closed at dist=18 (|lidRotX|=${farRotX.toFixed(4)})`);
  assert.ok(
    closeRotX > 0.05 && closeRotX < 0.45,
    `lid must subtly unlatch at dist=2.5 (expected 0.05 < |lidRotX| < 0.45, got ${closeRotX.toFixed(4)})`,
  );
  assert.ok(
    openRotX > 0.75,
    `lid must swing wide open when openChestAt matches (expected |lidRotX| > 0.75, got ${openRotX.toFixed(4)})`,
  );
  assert.ok(
    reclosedNearRotX < 0.45 && reclosedNearRotX < openRotX * 0.65,
    `lid must smoothly lower back down when closed (got ${reclosedNearRotX.toFixed(4)} vs open ${openRotX.toFixed(4)})`,
  );
  assert.ok(
    reclosedFarRotX < 0.05,
    `lid must smoothly settle fully closed once player moves far away (got ${reclosedFarRotX.toFixed(4)})`,
  );

  // Verify interior treasure aura/motes become visible & animate while open
  const openAnimDelta =
    l1Diff(openSnap1.transforms, openSnap2.transforms) +
    l1Diff(openSnap1.colors, openSnap2.colors) +
    l1Diff(openSnap1.uniforms, openSnap2.uniforms);
  assert.ok(
    openAnimDelta > 0.02,
    `open chest interior treasure aura/motes must animate measurably over time (delta=${openAnimDelta.toFixed(4)})`,
  );
  assert.ok(
    openSnap1.visibleMeshCount > farSnap.visibleMeshCount || openSnap1.colorSum > farSnap.colorSum + 0.05,
    `opening chest must reveal/intensify interior treasure aura (openMeshes=${openSnap1.visibleMeshCount} vs farMeshes=${farSnap.visibleMeshCount}, openColor=${openSnap1.colorSum.toFixed(3)} vs farColor=${farSnap.colorSum.toFixed(3)})`,
  );

  // Verify explicit setOpenChest() helper also drives the lid open and closed cleanly
  view.setOpenChest(openCoord);
  for (let i = 0; i < 60; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 13.0, 0);
  }
  assert.ok(
    Math.abs(lid.rotation.x) > 0.75,
    `setOpenChest([x,y,z]) must open lid cleanly (got |rotX|=${Math.abs(lid.rotation.x).toFixed(4)})`,
  );
  view.setOpenChest(null);
  for (let i = 0; i < 60; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, null, 10.5, 64.5, 28.5, 0);
  }
  assert.ok(
    Math.abs(lid.rotation.x) < 0.05,
    `setOpenChest(null) must close lid smoothly (got |rotX|=${Math.abs(lid.rotation.x).toFixed(4)})`,
  );

  view.dispose();
});

// ----------------------------------------------------------------------------
// 5. ChestView Throttled Scanning, Dimension Switch Clear, Frame Budget & NaN Resilience
// ----------------------------------------------------------------------------

test('ChestView throttles scans, immediately clears/rescans on dimension switch, and both LootBeamView & ChestView meet 120-frame budget with NaN dt resilience', () => {
  const scene = new THREE.Scene();
  const worldDim0 = new MockChestWorld();
  worldDim0.setBlock(12, 64, 10, B.chest);
  worldDim0.setBlock(14, 64, 10, B.chest);
  const emptyWorldDim1 = new MockChestWorld();

  const chestView = new ChestView(scene, {
    maxChests: 8,
    scanRadius: 8,
    scanYRadius: 2,
    scanInterval: 0.5,
    maxDistance: 20,
  });

  // Initial update triggers first scan
  chestView.update(0.05, 0.05, worldDim0, 10, 64, 10, 0, null);
  const readsAfterInitial = worldDim0.readCount;
  assert.ok(readsAfterInitial > 0, 'initial ChestView.update must scan world');
  assert.equal(chestView.activeCount, 2);
  assert.equal(chestView.visibleCount, 2);
  assert.equal(chestView.getActiveChests().length, 2);

  // Stationary updates within scanInterval must throttle world reads
  chestView.update(0.05, 0.10, worldDim0, 10, 64, 10, 0, null);
  chestView.update(0.05, 0.15, worldDim0, 10, 64, 10, 0, null);
  chestView.update(0.05, 0.20, worldDim0, 10, 64, 10, 0, null);
  chestView.update(0.05, 0.25, worldDim0, 10, 64, 10, 0, null);
  assert.equal(
    worldDim0.readCount,
    readsAfterInitial,
    'stationary updates within scanInterval must throttle ChestView world scans',
  );

  // Advancing past scanInterval triggers a fresh scan
  for (let step = 1; step <= 10; step++) {
    chestView.update(0.05, 0.25 + step * 0.05, worldDim0, 10, 64, 10, 0, null);
  }
  assert.ok(
    worldDim0.readCount > readsAfterInitial,
    'crossing scanInterval must trigger a fresh ChestView world scan',
  );

  // Switching dimension immediately clears previous dimension chests and rescans new world
  chestView.update(0.016, 0.80, emptyWorldDim1, 10, 64, 10, 1, null);
  assert.ok(emptyWorldDim1.readCount > 0, 'dimension switch must immediately scan new dimension');
  assert.equal(chestView.activeCount, 0, 'dimension switch to empty world must clear old chests');
  assert.equal(chestView.visibleCount, 0);
  assert.equal(chestView.getActiveChests().length, 0);

  // clear() & idempotent dispose()
  chestView.setChests([makeScannedChest('hollow', 10, 64, 10)], 1);
  chestView.update(0.016, 0.85, null, 10, 64, 12, 1, null);
  assert.equal(chestView.visibleCount, 1);
  chestView.clear();
  assert.equal(chestView.activeCount, 0);
  assert.equal(chestView.visibleCount, 0);
  assert.equal(chestView.getActiveChests().length, 0);

  assert.doesNotThrow(() => chestView.dispose());
  assert.equal(scene.children.includes(chestView.root), false);
  assert.doesNotThrow(() => chestView.dispose(), 'second ChestView.dispose() must be idempotent');
  assert.doesNotThrow(() => chestView.clear(), 'clear() after dispose() must not throw');
  assert.doesNotThrow(() => chestView.update(0.016, 1.0, worldDim0, 10, 64, 10, 0, null), 'update() after dispose() must not throw');

  // 120-frame zero-hitch budget & NaN dt resilience — LootBeamView
  const benchLoot = new LootBeamView(undefined, { maxDistance: 64 });
  const benchDrops: LootDropInput[] = [
    makeDrop(1, 'umbrite_bar', 0, 64, 0),
    makeDrop(2, 'umbrite_sword', 3, 64, 0),
    makeDrop(3, 'aether_bar', 6, 64, 0),
    makeDrop(4, 'skydancer_1', 9, 64, 0),
    makeDrop(5, 'prism_heart', 12, 64, 0),
    makeDrop(6, 'trophy_luminarch', 15, 64, 0),
    makeDrop(7, 'solar_cairn_wings', 18, 64, 0),
    makeDrop(8, 'cairn_edge', 21, 64, 0),
  ];
  for (let i = 0; i < 20; i++) {
    benchLoot.update(1 / 60, i / 60, benchDrops, 10, 64, 4, 1);
  }
  assert.equal(benchLoot.visibleCount, 8);

  const frames = 120;
  const lootT0 = performance.now();
  for (let i = 0; i < frames; i++) {
    benchLoot.update(1 / 60, 1.0 + i / 60, benchDrops, 10 + Math.sin(i * 0.1) * 3, 64, 4, 1);
  }
  const lootAvgMs = (performance.now() - lootT0) / frames;
  assert.ok(
    lootAvgMs < 2.0,
    `8-drop LootBeamView.update must stay within frame budget (got ${lootAvgMs.toFixed(4)}ms/frame)`,
  );
  assertAllTransformsFinite(benchLoot.root, 'lootBeams_after_120_frames');
  assert.doesNotThrow(() => benchLoot.update(Number.NaN, 5.0, benchDrops, 10, 64, 4, 1));
  assert.doesNotThrow(() => benchLoot.update(-0.5, 5.1, benchDrops, 10, 64, 4, 1));
  assertAllTransformsFinite(benchLoot.root, 'lootBeams_after_bad_dt');
  assertCraftStandards(benchLoot.root, 'lootBeams_after_bad_dt');
  benchLoot.dispose();

  // 120-frame zero-hitch budget & NaN dt resilience — ChestView
  const benchChests = new ChestView(undefined, { maxChests: 8, maxDistance: 64 });
  const fourChests = [
    makeScannedChest('overworld', 0, 66, 0),
    makeScannedChest('dungeon', 4, 34, 0),
    makeScannedChest('hollow', 8, 40, 0),
    makeScannedChest('rift', 12, 80, 0),
  ];
  benchChests.setChests(fourChests, 0);
  const openOne: [number, number, number] = [0, 66, 0];

  for (let i = 0; i < 20; i++) {
    benchChests.update(1 / 60, i / 60, null, 2, 66, 2, 0, openOne);
  }
  assert.equal(benchChests.visibleCount, 4);

  const chestT0 = performance.now();
  for (let i = 0; i < frames; i++) {
    benchChests.update(1 / 60, 1.0 + i / 60, null, 2 + Math.sin(i * 0.1) * 2, 66, 2, 0, openOne);
  }
  const chestAvgMs = (performance.now() - chestT0) / frames;
  assert.ok(
    chestAvgMs < 2.0,
    `4-variant ChestView.update must stay within frame budget (got ${chestAvgMs.toFixed(4)}ms/frame)`,
  );
  assertAllTransformsFinite(benchChests.root, 'chestView_after_120_frames');
  assert.doesNotThrow(() => benchChests.update(Number.NaN, 5.0, null, 2, 66, 2, 0, openOne));
  assert.doesNotThrow(() => benchChests.update(-0.5, 5.1, null, 2, 66, 2, 0, openOne));
  assertAllTransformsFinite(benchChests.root, 'chestView_after_bad_dt');
  assertCraftStandards(benchChests.root, 'chestView_after_bad_dt');
  benchChests.dispose();
});
