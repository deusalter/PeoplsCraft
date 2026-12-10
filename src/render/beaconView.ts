// Pooled 3D sky-beams and rotating crystal halos for placed Waystone Pylons (`town_pylon`),
// Ward Sentinels (`ward_turret`), Resonance Pylons (`resonance_pylon`), and Hearth Braziers (`hearth_brazier`).
import * as THREE from 'three';
import { B } from '../data/blocks';
import type { World } from '../world/world';

const MAX_BEACONS = 16;
const SCAN_R = 20;
const SCAN_Y = 8;

const GEO_BEAM_CORE = new THREE.BoxGeometry(0.24, 56, 0.24);
const GEO_BEAM_HALO = new THREE.BoxGeometry(0.52, 56, 0.52);
const GEO_CRYSTAL = new THREE.BoxGeometry(0.28, 0.42, 0.28);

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
  coreMat: THREE.MeshBasicMaterial;
  sheathMat: THREE.MeshBasicMaterial;
  crysMat: THREE.MeshBasicMaterial;
}

const COLORS: readonly [number, number, number][] = [
  [0x6ce8ff, 0xf4cb3a, 0xffffff], // town_pylon
  [0x6ab8f6, 0xf4cb3a, 0xdcf4ff], // ward_turret
  [0x4fe6e0, 0xc8a0ff, 0x9af6ff], // resonance_pylon
  [0xff7a2a, 0xffe06a, 0xffa84a], // hearth_brazier
  [0xff4aa8, 0xa864ff, 0xffe6f8], // seam_beacon
];

export class BeaconView {
  readonly group = new THREE.Group();
  private slots: BeaconSlot[] = [];
  private scanT = 0;

  constructor() {
    this.group.frustumCulled = false;
    for (let i = 0; i < MAX_BEACONS; i++) {
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x6ce8ff, transparent: true, opacity: 0.42, depthWrite: false });
      const sheathMat = new THREE.MeshBasicMaterial({ color: 0xf4cb3a, transparent: true, opacity: 0.16, depthWrite: false });
      const crysMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
      const core = new THREE.Mesh(GEO_BEAM_CORE, coreMat);
      core.position.set(0, 29, 0);
      const sheath = new THREE.Mesh(GEO_BEAM_HALO, sheathMat);
      sheath.position.set(0, 29, 0);
      const crystal = new THREE.Mesh(GEO_CRYSTAL, crysMat);
      crystal.position.set(0, 1.45, 0);
      const g = new THREE.Group();
      g.visible = false; g.frustumCulled = false;
      g.add(core, sheath, crystal);
      this.group.add(g);
      this.slots.push({ active: false, kind: 0, x: 0, y: 0, z: 0, group: g, core, sheath, crystal, coreMat, sheathMat, crysMat });
    }
  }

  /** Periodically scan nearby loaded voxels for arena/pylon beacons and animate active halos & sky-beams. */
  update(dt: number, time: number, px: number, py: number, pz: number, w: World): void {
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.65;
      const pylonId = B.town_pylon, turretId = B.ward_turret, resId = B.resonance_pylon, hearthId = B.hearth_brazier, seamId = B.seam_beacon;
      const bx = Math.floor(px), by = Math.floor(py), bz = Math.floor(pz);
      let n = 0;
      const y0 = Math.max(1, by - SCAN_Y), y1 = by + SCAN_Y;
      for (let y = y0; y <= y1 && n < MAX_BEACONS; y++) {
        for (let dz = -SCAN_R; dz <= SCAN_R && n < MAX_BEACONS; dz++) {
          for (let dx = -SCAN_R; dx <= SCAN_R && n < MAX_BEACONS; dx++) {
            const id = w.getBlock(bx + dx, y, bz + dz);
            const kind: -1 | 0 | 1 | 2 | 3 | 4 = id === pylonId ? 0 : id === turretId ? 1 : id === resId ? 2 : id === hearthId ? 3 : id === seamId ? 4 : -1;
            if (kind === -1) continue;
            const s = this.slots[n++];
            s.active = true; s.kind = kind;
            s.x = bx + dx + 0.5; s.y = y; s.z = bz + dz + 0.5;
            const [c0, c1, c2] = COLORS[kind];
            s.coreMat.color.setHex(c0); s.sheathMat.color.setHex(c1); s.crysMat.color.setHex(c2);
            const tall = kind === 0 || kind === 4;
            s.core.visible = tall;
            s.sheath.visible = tall;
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
      const ph = time * 2.4 + i * 1.1;
      s.crystal.position.y = (s.kind === 3 ? 1.18 : 1.48) + Math.sin(ph) * 0.14;
      s.crystal.rotation.set(0.55, ph * 1.15, 0.55);
      if (s.kind === 0 || s.kind === 4) {
        s.core.rotation.y = time * 0.9;
        s.sheath.rotation.y = -time * 0.55;
        const pulse = 0.88 + 0.16 * Math.sin(time * 3.2 + i);
        s.core.scale.set(pulse, 1, pulse);
        s.sheath.scale.set(1.15 - pulse * 0.15, 1, 1.15 - pulse * 0.15);
      }
    }
  }
}
