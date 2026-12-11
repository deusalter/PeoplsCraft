// Pooled 3D faceted crystalline sky-beacon obelisk spires with orbiting rune rings for placed
// Waystone Pylons (`town_pylon`), Ward Sentinels (`ward_turret`), Resonance Pylons (`resonance_pylon`),
// Hearth Braziers (`hearth_brazier`), and Seam Beacons (`seam_beacon`).
import * as THREE from 'three';
import { B } from '../data/blocks';
import type { World } from '../world/world';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

const MAX_BEACONS = 16;
const SCAN_R = 20;
const SCAN_Y = 8;

const CRADLE_BASE: RGB = [0.09, 0.10, 0.15];
const CRADLE_RIM: RGB = [0.34, 0.44, 0.58];
const RING_FRAME_BASE: RGB = [0.11, 0.12, 0.18];
const RING_FRAME_RIM: RGB = [0.48, 0.54, 0.68];
const CRYSTAL_BASE: RGB = [0.80, 0.86, 0.94];
const CRYSTAL_RIM: RGB = [1.0, 1.0, 1.0];

const scratchCol = new THREE.Color();

function setClampedHex(target: THREE.Color, hex: number, boost: number, floor = 0.06): void {
  scratchCol.setHex(hex);
  setClampedRGB(
    target,
    scratchCol.r * boost + floor,
    scratchCol.g * boost + floor,
    scratchCol.b * boost + floor,
    2.2,
  );
}

function buildCradleCollarGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.72, rx: 0.36, rz: 0.36, sideFlare: 0.08 },
      { y: 0.86, rx: 0.42, rz: 0.42, sideFlare: 0.10, frontCrest: 0.04, backCrest: 0.04 },
      { y: 0.98, rx: 0.38, rz: 0.38, sideFlare: 0.08 },
      { y: 1.04, rx: 0.28, rz: 0.28 },
    ],
    8,
    CRADLE_BASE,
    CRADLE_RIM,
    { aoStrength: 0.28, metallicSpec: 0.32 },
  );
}

function buildCrystalObeliskGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.34, rx: 0.008, rz: 0.008 },
      { y: -0.14, rx: 0.14, rz: 0.14, sideFlare: 0.14 },
      { y: 0.08, rx: 0.19, rz: 0.19, sideFlare: 0.18, frontCrest: 0.03, backCrest: 0.03 },
      { y: 0.32, rx: 0.13, rz: 0.13, sideFlare: 0.12 },
      { y: 0.58, rx: 0.008, rz: 0.008 },
    ],
    6,
    CRYSTAL_BASE,
    CRYSTAL_RIM,
    { aoStrength: 0.10, metallicSpec: 0.38 },
  );
}

function buildRuneNodeGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.065, rx: 0.006, rz: 0.006 },
      { y: 0.0, rx: 0.042, rz: 0.042, sideFlare: 0.16 },
      { y: 0.065, rx: 0.006, rz: 0.006 },
    ],
    4,
    CRYSTAL_BASE,
    CRYSTAL_RIM,
    { aoStrength: 0.08, metallicSpec: 0.36 },
  );
}

const GEO_BEAM_CORE = new THREE.CylinderGeometry(0.08, 0.22, 56, 6, 1, true);
const GEO_BEAM_HALO = new THREE.CylinderGeometry(0.26, 0.46, 56, 6, 1, true);
const GEO_CRADLE = buildCradleCollarGeo();
const GEO_PRONG = buildCurvedHornGeo(0.40, 0.048, 0.09, -0.05, 0.02, 6, 5, CRADLE_BASE, CRADLE_RIM);
const GEO_CRYSTAL = buildCrystalObeliskGeo();
const GEO_OUTER_RING = bakeSculptedGeo(
  new THREE.TorusGeometry(0.52, 0.026, 6, 8).toNonIndexed(),
  RING_FRAME_BASE,
  RING_FRAME_RIM,
  { aoStrength: 0.18, metallicSpec: 0.38 },
);
const GEO_INNER_RING = new THREE.TorusGeometry(0.38, 0.016, 5, 12);
const GEO_SKY_RING_LOW = new THREE.TorusGeometry(0.68, 0.024, 5, 8);
const GEO_SKY_RING_HIGH = new THREE.TorusGeometry(0.54, 0.020, 5, 8);
const GEO_RUNE_NODE = buildRuneNodeGeo();

interface BeaconSlot {
  active: boolean;
  kind: 0 | 1 | 2 | 3 | 4; // 0 = pylon (full sky-beam), 1 = turret, 2 = resonance, 3 = hearth, 4 = seam_beacon (crimson sky-beam)
  x: number;
  y: number;
  z: number;
  group: THREE.Group;
  core: THREE.Mesh;
  sheath: THREE.Mesh;
  crystal: THREE.Mesh;
  ringOuter: THREE.Group;
  ringInner: THREE.Mesh;
  skyRingLow: THREE.Mesh;
  skyRingHigh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  sheathMat: THREE.MeshBasicMaterial;
  crysMat: THREE.MeshBasicMaterial;
  ringGlowMat: THREE.MeshBasicMaterial;
}

const COLORS: readonly [number, number, number][] = [
  [0x6ce8ff, 0xf4cb3a, 0xdff8ff], // town_pylon
  [0x6ab8f6, 0xf4cb3a, 0xdcf4ff], // ward_turret
  [0x4fe6e0, 0xc8a0ff, 0x9af6ff], // resonance_pylon
  [0xff7a2a, 0xffe06a, 0xffa84a], // hearth_brazier
  [0xff4aa8, 0xa864ff, 0xffe6f8], // seam_beacon
];

export class BeaconView {
  readonly group = new THREE.Group();
  private sculptedMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
  private slots: BeaconSlot[] = [];
  private scanT = 0;

  constructor() {
    this.group.frustumCulled = false;
    for (let i = 0; i < MAX_BEACONS; i++) {
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x6ce8ff,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const sheathMat = new THREE.MeshBasicMaterial({
        color: 0xf4cb3a,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const crysMat = new THREE.MeshBasicMaterial({
        color: 0xdff8ff,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      });
      const ringGlowMat = new THREE.MeshBasicMaterial({
        color: 0xf4cb3a,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
      });

      // Sculpted obsidian cradle collar & 4 curved upward focus prongs
      const cradle = new THREE.Group();
      const collar = new THREE.Mesh(GEO_CRADLE, this.sculptedMat);
      collar.frustumCulled = false;
      cradle.add(collar);
      for (let p = 0; p < 4; p++) {
        const ang = (p * Math.PI) * 0.5 + Math.PI * 0.25;
        const prong = new THREE.Mesh(GEO_PRONG, this.sculptedMat);
        prong.position.set(Math.cos(ang) * 0.30, 0.92, Math.sin(ang) * 0.30);
        prong.rotation.y = -ang + Math.PI * 0.5;
        prong.rotation.z = -0.14;
        prong.frustumCulled = false;
        cradle.add(prong);
      }

      // Faceted crystalline sky-beam core + prismatic outer veil
      const core = new THREE.Mesh(GEO_BEAM_CORE, coreMat);
      core.position.set(0, 29, 0);
      core.frustumCulled = false;
      core.renderOrder = 4;

      const sheath = new THREE.Mesh(GEO_BEAM_HALO, sheathMat);
      sheath.position.set(0, 29, 0);
      sheath.frustumCulled = false;
      sheath.renderOrder = 4;

      // Faceted double-terminated crystalline obelisk spire
      const crystal = new THREE.Mesh(GEO_CRYSTAL, crysMat);
      crystal.position.set(0, 1.52, 0);
      crystal.frustumCulled = false;
      crystal.renderOrder = 5;

      // Outer sculpted dark-metal octagonal rune ring with 4 glowing diamond nodes
      const ringOuter = new THREE.Group();
      ringOuter.position.set(0, 1.52, 0);
      const outerFrame = new THREE.Mesh(GEO_OUTER_RING, this.sculptedMat);
      outerFrame.rotation.x = Math.PI * 0.5;
      outerFrame.frustumCulled = false;
      ringOuter.add(outerFrame);
      for (let n = 0; n < 4; n++) {
        const a = (n * Math.PI) * 0.5;
        const node = new THREE.Mesh(GEO_RUNE_NODE, ringGlowMat);
        node.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
        node.frustumCulled = false;
        node.renderOrder = 5;
        ringOuter.add(node);
      }

      // Inner tilted glowing rune ring orbiting closely around the spire
      const ringInner = new THREE.Mesh(GEO_INNER_RING, ringGlowMat);
      ringInner.position.set(0, 1.52, 0);
      ringInner.rotation.set(1.05, 0, 0.32);
      ringInner.frustumCulled = false;
      ringInner.renderOrder = 5;

      // Ascending sky-beacon rune rings (visible for tall sky-beams)
      const skyRingLow = new THREE.Mesh(GEO_SKY_RING_LOW, ringGlowMat);
      skyRingLow.position.set(0, 3.1, 0);
      skyRingLow.rotation.x = Math.PI * 0.5;
      skyRingLow.frustumCulled = false;
      skyRingLow.renderOrder = 5;

      const skyRingHigh = new THREE.Mesh(GEO_SKY_RING_HIGH, coreMat);
      skyRingHigh.position.set(0, 6.2, 0);
      skyRingHigh.rotation.x = Math.PI * 0.5;
      skyRingHigh.frustumCulled = false;
      skyRingHigh.renderOrder = 5;

      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;
      g.add(cradle, core, sheath, crystal, ringOuter, ringInner, skyRingLow, skyRingHigh);
      this.group.add(g);
      this.slots.push({
        active: false,
        kind: 0,
        x: 0,
        y: 0,
        z: 0,
        group: g,
        core,
        sheath,
        crystal,
        ringOuter,
        ringInner,
        skyRingLow,
        skyRingHigh,
        coreMat,
        sheathMat,
        crysMat,
        ringGlowMat,
      });
    }
  }

  /** Periodically scan nearby loaded voxels for arena/pylon beacons and animate obelisk spires & orbiting rune rings. */
  update(dt: number, time: number, px: number, py: number, pz: number, w: World): void {
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.65;
      const pylonId = B.town_pylon;
      const turretId = B.ward_turret;
      const resId = B.resonance_pylon;
      const hearthId = B.hearth_brazier;
      const seamId = B.seam_beacon;
      const bx = Math.floor(px);
      const by = Math.floor(py);
      const bz = Math.floor(pz);
      let n = 0;
      const y0 = Math.max(1, by - SCAN_Y);
      const y1 = by + SCAN_Y;
      for (let y = y0; y <= y1 && n < MAX_BEACONS; y++) {
        for (let dz = -SCAN_R; dz <= SCAN_R && n < MAX_BEACONS; dz++) {
          for (let dx = -SCAN_R; dx <= SCAN_R && n < MAX_BEACONS; dx++) {
            const id = w.getBlock(bx + dx, y, bz + dz);
            const kind: -1 | 0 | 1 | 2 | 3 | 4 =
              id === pylonId ? 0
                : id === turretId ? 1
                  : id === resId ? 2
                    : id === hearthId ? 3
                      : id === seamId ? 4 : -1;
            if (kind === -1) continue;
            const s = this.slots[n++];
            s.active = true;
            s.kind = kind;
            s.x = bx + dx + 0.5;
            s.y = y;
            s.z = bz + dz + 0.5;
            const [c0, c1, c2] = COLORS[kind];
            setClampedHex(s.coreMat.color, c0, 1.55, 0.08);
            setClampedHex(s.sheathMat.color, c1, 1.35, 0.05);
            setClampedHex(s.crysMat.color, c2, 1.75, 0.10);
            setClampedHex(s.ringGlowMat.color, c1, 1.65, 0.08);

            const tall = kind === 0 || kind === 4;
            s.core.visible = tall;
            s.sheath.visible = tall;
            s.skyRingLow.visible = tall;
            s.skyRingHigh.visible = tall;
            s.group.position.set(s.x, s.y, s.z);
            s.group.visible = true;
          }
        }
      }
      for (let i = n; i < MAX_BEACONS; i++) {
        this.slots[i].active = false;
        this.slots[i].group.visible = false;
      }
    }

    for (let i = 0; i < MAX_BEACONS; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      const ph = time * 2.2 + i * 1.1;
      const baseH = s.kind === 3 ? 1.24 : 1.52;
      const bob = Math.sin(ph) * 0.12;

      s.crystal.position.y = baseH + bob;
      s.crystal.rotation.set(Math.sin(ph * 0.5) * 0.08, time * 1.35 + i, Math.cos(ph * 0.5) * 0.08);

      s.ringOuter.position.y = baseH + bob * 0.55;
      s.ringOuter.rotation.set(0.24 * Math.sin(time * 0.9 + i), -time * 1.1 + i, 0.24 * Math.cos(time * 0.8 + i));

      s.ringInner.position.y = baseH + bob * 0.75;
      s.ringInner.rotation.set(1.05 + 0.25 * Math.sin(time * 1.4 + i), time * 1.85 + i, 0.32);

      if (s.kind === 0 || s.kind === 4) {
        s.core.rotation.y = time * 0.95;
        s.sheath.rotation.y = -time * 0.55;
        const pulse = 0.9 + 0.14 * Math.sin(time * 3.2 + i);
        s.core.scale.set(pulse, 1, pulse);
        s.sheath.scale.set(1.14 - pulse * 0.14, 1, 1.14 - pulse * 0.14);

        s.skyRingLow.position.y = 3.1 + Math.sin(time * 1.8 + i) * 0.22;
        s.skyRingLow.rotation.z = time * 1.15 + i;
        s.skyRingLow.scale.setScalar(0.95 + 0.08 * Math.sin(time * 2.4 + i));

        s.skyRingHigh.position.y = 6.2 + Math.cos(time * 1.5 + i) * 0.28;
        s.skyRingHigh.rotation.z = -time * 1.45 - i;
        s.skyRingHigh.scale.setScalar(0.95 + 0.08 * Math.cos(time * 2.1 + i));
      }
    }
  }

  /** Dispose instance-owned materials cleanly. */
  dispose(): void {
    this.sculptedMat.dispose();
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].coreMat.dispose();
      this.slots[i].sheathMat.dispose();
      this.slots[i].crysMat.dispose();
      this.slots[i].ringGlowMat.dispose();
    }
  }
}
