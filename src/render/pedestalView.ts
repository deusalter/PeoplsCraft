// Ornate stepped octagonal rune-carved obsidian & bronze Relic Pedestal renderer (`relic_pedestal`)
// with floating filigree halo rings, subtle glowing clamped-HDR rune trim, and rotating 3D showcase items.
import * as THREE from 'three';
import { ITEMS, item } from '../data/items';
import { makeItemMaterial } from './batches';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';
import type { ItemModels } from './itemModel';

const RARITY_HEX = [0xe9e4d6, 0x7fd66b, 0x5aa9ff, 0xc07bff, 0xffa13c, 0xff5f8a, 0xffe27a] as const;

const OBSIDIAN_BASE: RGB = [0.08, 0.08, 0.12];
const OBSIDIAN_RIM: RGB = [0.34, 0.30, 0.36];
const BRONZE_BASE: RGB = [0.56, 0.38, 0.17];
const BRONZE_RIM: RGB = [0.96, 0.78, 0.42];
const FILIGREE_BASE: RGB = [0.68, 0.48, 0.20];
const FILIGREE_RIM: RGB = [1.0, 0.86, 0.50];

const scratchCol = new THREE.Color();

function makeClampedRarityColor(hex: number, boost: number, floor = 0.08): THREE.Color {
  scratchCol.setHex(hex);
  const out = new THREE.Color();
  setClampedRGB(
    out,
    scratchCol.r * boost + floor,
    scratchCol.g * boost + floor,
    scratchCol.b * boost + floor,
    2.2,
  );
  return out;
}

function buildPedestalBodyGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.0, rx: 0.48, rz: 0.48, sideFlare: 0.08 },
      { y: 0.11, rx: 0.46, rz: 0.46, sideFlare: 0.06 },
      { y: 0.16, rx: 0.38, rz: 0.38 },
      { y: 0.24, rx: 0.30, rz: 0.30 },
      { y: 0.46, rx: 0.26, rz: 0.26, frontCrest: 0.03, backCrest: 0.03 },
      { y: 0.62, rx: 0.34, rz: 0.34, sideFlare: 0.08 },
      { y: 0.72, rx: 0.46, rz: 0.46, sideFlare: 0.10 },
      { y: 0.79, rx: 0.42, rz: 0.42 },
    ],
    8,
    OBSIDIAN_BASE,
    OBSIDIAN_RIM,
    { aoStrength: 0.30, metallicSpec: 0.26 },
  );
}

function buildBronzeMoldLowerGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.10, rx: 0.47, rz: 0.47, sideFlare: 0.10 },
      { y: 0.18, rx: 0.42, rz: 0.42, sideFlare: 0.10 },
      { y: 0.23, rx: 0.34, rz: 0.34 },
    ],
    8,
    BRONZE_BASE,
    BRONZE_RIM,
    { aoStrength: 0.22, metallicSpec: 0.40 },
  );
}

function buildBronzeCrownGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.64, rx: 0.39, rz: 0.39, sideFlare: 0.10 },
      { y: 0.71, rx: 0.48, rz: 0.48, sideFlare: 0.12, frontCrest: 0.05, backCrest: 0.05 },
      { y: 0.78, rx: 0.46, rz: 0.46, sideFlare: 0.10 },
      { y: 0.81, rx: 0.39, rz: 0.39 },
    ],
    8,
    BRONZE_BASE,
    BRONZE_RIM,
    { aoStrength: 0.18, metallicSpec: 0.42 },
  );
}

function buildRuneTrimGeo(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.455, 0.475, 0.055, 8, 1, true);
}

function buildFiligreeHaloGeo(): THREE.BufferGeometry {
  return bakeSculptedGeo(
    new THREE.TorusGeometry(0.36, 0.022, 6, 8).toNonIndexed(),
    FILIGREE_BASE,
    FILIGREE_RIM,
    { aoStrength: 0.15, metallicSpec: 0.44 },
  );
}

function buildHaloGemGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.055, rx: 0.005, rz: 0.005 },
      { y: 0.0, rx: 0.036, rz: 0.036, sideFlare: 0.15 },
      { y: 0.055, rx: 0.005, rz: 0.005 },
    ],
    4,
    [0.86, 0.9, 0.96],
    [1.0, 1.0, 1.0],
    { aoStrength: 0.08, metallicSpec: 0.35 },
  );
}

const PEDESTAL_BODY_GEO = buildPedestalBodyGeo();
const BRONZE_LOWER_GEO = buildBronzeMoldLowerGeo();
const BRONZE_CROWN_GEO = buildBronzeCrownGeo();
const CORNER_CLAW_GEO = buildCurvedHornGeo(0.24, 0.034, 0.06, -0.04, 0.02, 6, 5, BRONZE_BASE, BRONZE_RIM);
const RUNE_TRIM_GEO = buildRuneTrimGeo();
const FILIGREE_HALO_GEO = buildFiligreeHaloGeo();
const RUNE_RING_GEO = new THREE.TorusGeometry(0.31, 0.012, 5, 16);
const INNER_ORBIT_GEO = new THREE.TorusGeometry(0.28, 0.011, 5, 16);
const HALO_GEM_GEO = buildHaloGemGeo();
const AURA_SPIRE_GEO = new THREE.CylinderGeometry(0.05, 0.24, 1.38, 8, 1, true);

interface PedestalSlot {
  dim: number;
  x: number;
  y: number;
  z: number;
  itemKey: string;
  root: THREE.Group;
  mesh: THREE.Mesh;
  ring: THREE.Group;
  innerRing: THREE.Mesh;
  pillar: THREE.Mesh;
  light: THREE.Vector4;
}

export class PedestalView {
  readonly group = new THREE.Group();
  private mat = makeItemMaterial(false);
  private sculptedMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
  private runeMats = RARITY_HEX.map(
    (c) =>
      new THREE.MeshBasicMaterial({
        color: makeClampedRarityColor(c, 1.55, 0.06),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
  );
  private ringMats = RARITY_HEX.map(
    (c) =>
      new THREE.MeshBasicMaterial({
        color: makeClampedRarityColor(c, 1.65, 0.08),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        toneMapped: false,
      }),
  );
  private gemMats = RARITY_HEX.map(
    (c) =>
      new THREE.MeshBasicMaterial({
        color: makeClampedRarityColor(c, 1.85, 0.12),
        vertexColors: true,
        toneMapped: false,
      }),
  );
  private pillarMats = RARITY_HEX.map(
    (c) =>
      new THREE.MeshBasicMaterial({
        color: makeClampedRarityColor(c, 1.4, 0.04),
        transparent: true,
        opacity: 0.17,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
  );
  private slots = new Map<string, PedestalSlot>();
  private dim = 0;

  constructor(private models: ItemModels) {
    this.group.frustumCulled = false;
    this.mat.side = THREE.DoubleSide;
  }

  private keyOf(dim: number, x: number, y: number, z: number): string {
    return `${dim}:${x},${y},${z}`;
  }

  /** Replace the full pedestal showcase list on join (`welcome`). */
  setAll(list: readonly [number, number, number, number, string][], dim: number): void {
    this.clear();
    this.dim = dim;
    for (const [d, x, y, z, k] of list) this.set(d, x, y, z, k);
  }

  /** Update active realm visibility on dimension travel. */
  setDim(dim: number): void {
    this.dim = dim;
    for (const s of this.slots.values()) s.root.visible = s.dim === dim;
  }

  /** Mount or clear a single pedestal's floating 3D trophy item and sculpted obsidian/bronze plinth. */
  set(dim: number, x: number, y: number, z: number, itemKey: string): void {
    const id = this.keyOf(dim, x, y, z);
    const prev = this.slots.get(id);
    if (prev) {
      this.group.remove(prev.root);
      this.slots.delete(id);
    }
    if (!itemKey || !ITEMS.has(itemKey)) return;
    const rar = Math.max(0, Math.min(6, item(itemKey).rarity));
    const cube = this.models.isCube(itemKey);
    const light = new THREE.Vector4(1, 0.9, 0.85, 0.7);

    // Sculpted stepped octagonal obsidian & bronze pedestal
    const plinth = new THREE.Group();
    const body = new THREE.Mesh(PEDESTAL_BODY_GEO, this.sculptedMat);
    const lowerMold = new THREE.Mesh(BRONZE_LOWER_GEO, this.sculptedMat);
    const crownMold = new THREE.Mesh(BRONZE_CROWN_GEO, this.sculptedMat);
    const runeTrim = new THREE.Mesh(RUNE_TRIM_GEO, this.runeMats[rar]);
    runeTrim.position.set(0, 0.72, 0);
    runeTrim.renderOrder = 4;
    plinth.add(body, lowerMold, crownMold, runeTrim);

    // 4 curved bronze corner prongs cradling the showcase altar
    for (let c = 0; c < 4; c++) {
      const ang = (c * Math.PI) * 0.5 + Math.PI * 0.25;
      const claw = new THREE.Mesh(CORNER_CLAW_GEO, this.sculptedMat);
      claw.position.set(Math.cos(ang) * 0.36, 0.73, Math.sin(ang) * 0.36);
      claw.rotation.y = -ang + Math.PI * 0.5;
      claw.rotation.z = -0.18;
      plinth.add(claw);
    }

    // Floating 3D trophy item
    const mesh = new THREE.Mesh(this.models.get(itemKey), this.mat);
    mesh.scale.setScalar(cube ? 0.42 : 0.72);
    mesh.position.set(0, 1.34, 0);
    mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
      (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light);
      (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
    };

    // Floating bronze filigree halo ring + inset rarity rune band & cardinal diamond gems
    const ring = new THREE.Group();
    ring.position.set(0, 0.88, 0);
    const filigree = new THREE.Mesh(FILIGREE_HALO_GEO, this.sculptedMat);
    filigree.rotation.x = Math.PI * 0.5;
    const glowRing = new THREE.Mesh(RUNE_RING_GEO, this.ringMats[rar]);
    glowRing.rotation.x = Math.PI * 0.5;
    glowRing.renderOrder = 5;
    ring.add(filigree, glowRing);
    for (let g = 0; g < 4; g++) {
      const a = (g * Math.PI) * 0.5;
      const gem = new THREE.Mesh(HALO_GEM_GEO, this.gemMats[rar]);
      gem.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
      gem.renderOrder = 5;
      ring.add(gem);
    }

    // Secondary tilted orbiting filigree ring around the relic (rarity >= 1)
    const innerRing = new THREE.Mesh(INNER_ORBIT_GEO, this.ringMats[rar]);
    innerRing.position.set(0, 1.34, 0);
    innerRing.rotation.set(0.95, 0, 0.35);
    innerRing.visible = rar >= 1;
    innerRing.renderOrder = 5;

    // Tapered octagonal crystalline aura spire (replaces flat box pillar for rarity >= 2)
    const pillar = new THREE.Mesh(AURA_SPIRE_GEO, this.pillarMats[rar]);
    pillar.position.set(0, 1.48, 0);
    pillar.visible = rar >= 2;
    pillar.renderOrder = 4;

    const root = new THREE.Group();
    root.position.set(x + 0.5, y, z + 0.5);
    root.visible = dim === this.dim;
    root.add(plinth, mesh, ring, innerRing, pillar);
    this.group.add(root);
    this.slots.set(id, { dim, x, y, z, itemKey, root, mesh, ring, innerRing, pillar, light });
  }

  clear(): void {
    for (const s of this.slots.values()) this.group.remove(s.root);
    this.slots.clear();
  }

  /** Gently hover, spin, and pulse mounted 3D relics and floating filigree halos. */
  update(time: number): void {
    let idx = 0;
    for (const s of this.slots.values()) {
      if (!s.root.visible) continue;
      const ph = time * 1.9 + idx * 0.9;
      const bob = Math.sin(ph) * 0.1;
      s.mesh.position.y = 1.36 + bob;
      s.mesh.rotation.y = time * 1.15 + idx * 0.5;

      s.ring.rotation.y = -time * 0.85 + idx * 0.4;
      s.ring.position.y = 0.88 + Math.sin(ph + 0.7) * 0.035;
      const pulse = 0.94 + 0.1 * Math.sin(time * 2.8 + idx);
      s.ring.scale.setScalar(pulse);

      if (s.innerRing.visible) {
        s.innerRing.position.y = 1.36 + bob * 0.6;
        s.innerRing.rotation.y = time * 1.35 + idx;
        s.innerRing.rotation.x = 0.95 + Math.sin(time * 1.4 + idx) * 0.22;
      }

      if (s.pillar.visible) {
        s.pillar.rotation.y = time * 0.75;
        s.pillar.scale.set(pulse, 1, pulse);
      }
      idx++;
    }
  }

  /** Dispose instance-owned materials. */
  dispose(): void {
    this.clear();
    this.mat.dispose();
    this.sculptedMat.dispose();
    for (const m of this.runeMats) m.dispose();
    for (const m of this.ringMats) m.dispose();
    for (const m of this.gemMats) m.dispose();
    for (const m of this.pillarMats) m.dispose();
  }
}
