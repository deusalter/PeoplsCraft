// 3D Sculpted Obsidian & Gilded Sky-Cable Zipline Network Renderer.
// Pre-allocated pooled sculpted octagonal pylons (with curved twin prong-horns and rotating runic pulley cores),
// taut luminescent catenary energy cables, and faceted HDR traveling pulse spindles: zero per-frame allocations.
import * as THREE from 'three';
import {
  ziplineLinks,
  ziplineSag,
  ZIPLINE_POST_TOP_Y,
  type ZiplinePost,
} from '../sim/zipline';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

const MAX_CABLES = 24;
const MAX_PYLONS = 32;
const SEGMENTS_PER_CABLE = 12;
const BEAD_SPEED = 14; // blocks/sec visual energy pulse travel speed

const OBSIDIAN_BASE: RGB = [0.08, 0.09, 0.14];
const OBSIDIAN_RIM: RGB = [0.24, 0.46, 0.62];
const GILT_BASE: RGB = [0.64, 0.46, 0.17];
const GILT_RIM: RGB = [1.0, 0.84, 0.44];
const HORN_BASE: RGB = [0.11, 0.12, 0.18];
const HORN_RIM: RGB = [0.46, 0.72, 0.86];

const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vMid = new THREE.Vector3();
const vDir = new THREE.Vector3();
const vFwd = new THREE.Vector3(0, 0, 1);
const qSeg = new THREE.Quaternion();

interface CableSlot {
  root: THREE.Group;
  segments: THREE.Mesh[];
  sheaths: THREE.Mesh[];
  bead: THREE.Mesh;
  beadRing: THREE.Mesh;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  len: number;
  phase: number;
}

interface PylonSlot {
  root: THREE.Group;
  pulleyRotor: THREE.Group;
  coreCrystal: THREE.Mesh;
  phase: number;
}

function alignAlongDir(target: THREE.Quaternion, dir: THREE.Vector3): void {
  if (dir.z < -0.99999) {
    target.set(0, 1, 0, 0);
  } else {
    target.setFromUnitVectors(vFwd, dir);
  }
}

function sampleCable(slot: CableSlot, t: number, out: THREE.Vector3): THREE.Vector3 {
  const sag = ziplineSag(t, slot.len);
  return out.set(
    slot.ax + (slot.bx - slot.ax) * t,
    slot.ay + (slot.by - slot.ay) * t + sag,
    slot.az + (slot.bz - slot.az) * t,
  );
}

function buildPylonShaftGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.0, rx: 0.42, rz: 0.42, sideFlare: 0.08 },
      { y: 0.14, rx: 0.38, rz: 0.38, sideFlare: 0.06 },
      { y: 0.24, rx: 0.28, rz: 0.28 },
      { y: 0.56, rx: 0.22, rz: 0.24, frontCrest: 0.04, backCrest: 0.04 },
      { y: 0.92, rx: 0.27, rz: 0.29, frontCrest: 0.05, backCrest: 0.05 },
      { y: 1.08, rx: 0.34, rz: 0.34, sideFlare: 0.1 },
      { y: 1.2, rx: 0.24, rz: 0.26 },
    ],
    8,
    OBSIDIAN_BASE,
    OBSIDIAN_RIM,
    { aoStrength: 0.3, metallicSpec: 0.28 },
  );
}

function buildPylonGiltCollarGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.94, rx: 0.30, rz: 0.32, sideFlare: 0.12, frontCrest: 0.06, backCrest: 0.06 },
      { y: 1.03, rx: 0.37, rz: 0.37, sideFlare: 0.14, frontCrest: 0.07, backCrest: 0.07 },
      { y: 1.13, rx: 0.35, rz: 0.35, sideFlare: 0.10 },
      { y: 1.18, rx: 0.27, rz: 0.28 },
    ],
    8,
    GILT_BASE,
    GILT_RIM,
    { aoStrength: 0.18, metallicSpec: 0.42 },
  );
}

function buildPylonBaseBandGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.11, rx: 0.41, rz: 0.41, sideFlare: 0.10 },
      { y: 0.19, rx: 0.39, rz: 0.39, sideFlare: 0.12 },
      { y: 0.26, rx: 0.31, rz: 0.31 },
    ],
    8,
    GILT_BASE,
    GILT_RIM,
    { aoStrength: 0.22, metallicSpec: 0.38 },
  );
}

function buildBeadSpindleGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.25, rx: 0.012, rz: 0.012 },
      { y: -0.11, rx: 0.085, rz: 0.085, sideFlare: 0.12 },
      { y: 0.0, rx: 0.115, rz: 0.115, sideFlare: 0.16 },
      { y: 0.11, rx: 0.085, rz: 0.085, sideFlare: 0.12 },
      { y: 0.25, rx: 0.012, rz: 0.012 },
    ],
    6,
    [0.86, 0.96, 1.0],
    [1.0, 1.0, 1.0],
    { aoStrength: 0.08, metallicSpec: 0.32 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function buildPulleyCrystalGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.15, rx: 0.008, rz: 0.008 },
      { y: -0.04, rx: 0.095, rz: 0.095, sideFlare: 0.14 },
      { y: 0.04, rx: 0.095, rz: 0.095, sideFlare: 0.14 },
      { y: 0.15, rx: 0.008, rz: 0.008 },
    ],
    6,
    [0.84, 0.96, 1.0],
    [1.0, 1.0, 1.0],
    { aoStrength: 0.1, metallicSpec: 0.35 },
  );
}

export class ZiplineView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;

  // Shared cable geometries & materials
  private readonly segGeo: THREE.CylinderGeometry;
  private readonly sheathGeo: THREE.CylinderGeometry;
  private readonly beadGeo: THREE.BufferGeometry;
  private readonly beadRingGeo: THREE.BufferGeometry;
  private readonly cableMat: THREE.MeshBasicMaterial;
  private readonly sheathMat: THREE.MeshBasicMaterial;
  private readonly beadMat: THREE.MeshBasicMaterial;
  private readonly beadRingMat: THREE.MeshBasicMaterial;

  // Shared sculpted pylon geometries & materials
  private readonly shaftGeo: THREE.BufferGeometry;
  private readonly giltCollarGeo: THREE.BufferGeometry;
  private readonly baseBandGeo: THREE.BufferGeometry;
  private readonly hornRightGeo: THREE.BufferGeometry;
  private readonly hornLeftGeo: THREE.BufferGeometry;
  private readonly spurRightGeo: THREE.BufferGeometry;
  private readonly spurLeftGeo: THREE.BufferGeometry;
  private readonly pulleyRimGeo: THREE.BufferGeometry;
  private readonly pulleyHaloGeo: THREE.BufferGeometry;
  private readonly pulleyCoreGeo: THREE.BufferGeometry;

  private readonly sculptedMat: THREE.MeshBasicMaterial;
  private readonly runeGlowMat: THREE.MeshBasicMaterial;
  private readonly pulleyCoreMat: THREE.MeshBasicMaterial;

  private readonly slots: CableSlot[] = [];
  private readonly pylons: PylonSlot[] = [];
  private activeCables = 0;
  private activePylons = 0;
  private lastTime = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'zipline_network';
    this.group.frustumCulled = false;

    // Orient unit cylinders along +Z so quaternion alignment matches forward axis
    this.segGeo = new THREE.CylinderGeometry(0.026, 0.026, 1, 6, 1);
    this.segGeo.rotateX(Math.PI * 0.5);

    this.sheathGeo = new THREE.CylinderGeometry(0.056, 0.056, 1, 6, 1, true);
    this.sheathGeo.rotateX(Math.PI * 0.5);

    this.beadGeo = buildBeadSpindleGeo();
    this.beadRingGeo = bakeSculptedGeo(
      new THREE.TorusGeometry(0.145, 0.018, 5, 8).toNonIndexed(),
      GILT_BASE,
      GILT_RIM,
      { aoStrength: 0.16, metallicSpec: 0.4 },
    );

    // Clamped HDR (<= 2.2) luminescent sky-cable + crisp traveling pulse spindle
    const cableCol = new THREE.Color();
    setClampedRGB(cableCol, 0.42, 1.58, 2.15, 2.2);
    this.cableMat = new THREE.MeshBasicMaterial({
      color: cableCol,
      toneMapped: false,
    });

    const sheathCol = new THREE.Color();
    setClampedRGB(sheathCol, 0.36, 1.35, 1.98, 2.2);
    this.sheathMat = new THREE.MeshBasicMaterial({
      color: sheathCol,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const beadCol = new THREE.Color();
    setClampedRGB(beadCol, 0.78, 1.92, 2.2, 2.2);
    this.beadMat = new THREE.MeshBasicMaterial({
      color: beadCol,
      vertexColors: true,
      toneMapped: false,
    });

    this.beadRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
    });

    // Sculpted pylon shared geometries
    this.shaftGeo = buildPylonShaftGeo();
    this.giltCollarGeo = buildPylonGiltCollarGeo();
    this.baseBandGeo = buildPylonBaseBandGeo();
    this.hornRightGeo = buildCurvedHornGeo(0.56, 0.088, 0.24, -0.05, 0.06, 8, 6, HORN_BASE, HORN_RIM);
    this.hornLeftGeo = buildCurvedHornGeo(0.56, 0.088, -0.24, -0.05, 0.06, 8, 6, HORN_BASE, HORN_RIM);
    this.spurRightGeo = buildCurvedHornGeo(0.28, 0.045, 0.14, -0.04, -0.04, 6, 5, GILT_BASE, GILT_RIM);
    this.spurLeftGeo = buildCurvedHornGeo(0.28, 0.045, -0.14, -0.04, -0.04, 6, 5, GILT_BASE, GILT_RIM);

    this.pulleyRimGeo = bakeSculptedGeo(
      new THREE.TorusGeometry(0.19, 0.032, 6, 8).toNonIndexed(),
      OBSIDIAN_BASE,
      OBSIDIAN_RIM,
      { aoStrength: 0.2, metallicSpec: 0.34 },
    );
    this.pulleyHaloGeo = new THREE.TorusGeometry(0.225, 0.015, 5, 16);
    this.pulleyCoreGeo = buildPulleyCrystalGeo();

    this.sculptedMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
    });

    const runeCol = new THREE.Color();
    setClampedRGB(runeCol, 0.48, 1.72, 2.2, 2.2);
    this.runeGlowMat = new THREE.MeshBasicMaterial({
      color: runeCol,
      toneMapped: false,
    });

    const coreCol = new THREE.Color();
    setClampedRGB(coreCol, 0.85, 1.98, 2.2, 2.2);
    this.pulleyCoreMat = new THREE.MeshBasicMaterial({
      color: coreCol,
      vertexColors: true,
      toneMapped: false,
    });

    // Pre-allocate pooled cable slots
    for (let i = 0; i < MAX_CABLES; i++) {
      const root = new THREE.Group();
      root.name = `zipline_cable_${i}`;
      root.frustumCulled = false;
      root.visible = false;

      const segments: THREE.Mesh[] = [];
      const sheaths: THREE.Mesh[] = [];
      for (let s = 0; s < SEGMENTS_PER_CABLE; s++) {
        const seg = new THREE.Mesh(this.segGeo, this.cableMat);
        seg.frustumCulled = false;
        seg.renderOrder = 5;
        root.add(seg);
        segments.push(seg);

        const sheath = new THREE.Mesh(this.sheathGeo, this.sheathMat);
        sheath.frustumCulled = false;
        sheath.renderOrder = 5;
        root.add(sheath);
        sheaths.push(sheath);
      }

      const bead = new THREE.Mesh(this.beadGeo, this.beadMat);
      bead.name = `zipline_bead_${i}`;
      bead.frustumCulled = false;
      bead.renderOrder = 6;
      const beadRing = new THREE.Mesh(this.beadRingGeo, this.beadRingMat);
      beadRing.frustumCulled = false;
      beadRing.renderOrder = 6;
      bead.add(beadRing);
      root.add(bead);

      this.group.add(root);
      this.slots.push({
        root,
        segments,
        sheaths,
        bead,
        beadRing,
        ax: 0,
        ay: 0,
        az: 0,
        bx: 0,
        by: 0,
        bz: 0,
        len: 1,
        phase: (i * 0.37) % 1,
      });
    }

    // Pre-allocate pooled sculpted octagonal zipline pylons
    for (let i = 0; i < MAX_PYLONS; i++) {
      const root = new THREE.Group();
      root.name = `zipline_pylon_${i}`;
      root.frustumCulled = false;
      root.visible = false;

      const shaft = new THREE.Mesh(this.shaftGeo, this.sculptedMat);
      const collar = new THREE.Mesh(this.giltCollarGeo, this.sculptedMat);
      const baseBand = new THREE.Mesh(this.baseBandGeo, this.sculptedMat);

      const hornR = new THREE.Mesh(this.hornRightGeo, this.sculptedMat);
      hornR.position.set(0.15, 1.08, 0);
      hornR.rotation.z = -0.14;

      const hornL = new THREE.Mesh(this.hornLeftGeo, this.sculptedMat);
      hornL.position.set(-0.15, 1.08, 0);
      hornL.rotation.z = 0.14;

      const spurR = new THREE.Mesh(this.spurRightGeo, this.sculptedMat);
      spurR.position.set(0.18, 1.02, 0);
      spurR.rotation.z = -0.45;

      const spurL = new THREE.Mesh(this.spurLeftGeo, this.sculptedMat);
      spurL.position.set(-0.18, 1.02, 0);
      spurL.rotation.z = 0.45;

      const pulleyRotor = new THREE.Group();
      pulleyRotor.position.set(0, ZIPLINE_POST_TOP_Y, 0);
      const pulleyRim = new THREE.Mesh(this.pulleyRimGeo, this.sculptedMat);
      pulleyRim.rotation.y = Math.PI * 0.5;
      const pulleyHalo = new THREE.Mesh(this.pulleyHaloGeo, this.runeGlowMat);
      pulleyHalo.rotation.y = Math.PI * 0.5;
      pulleyHalo.renderOrder = 5;
      const coreCrystal = new THREE.Mesh(this.pulleyCoreGeo, this.pulleyCoreMat);
      coreCrystal.renderOrder = 6;
      pulleyRotor.add(pulleyRim, pulleyHalo, coreCrystal);

      shaft.frustumCulled = false;
      collar.frustumCulled = false;
      baseBand.frustumCulled = false;
      hornR.frustumCulled = false;
      hornL.frustumCulled = false;
      spurR.frustumCulled = false;
      spurL.frustumCulled = false;
      pulleyRim.frustumCulled = false;
      pulleyHalo.frustumCulled = false;
      coreCrystal.frustumCulled = false;

      root.add(shaft, collar, baseBand, hornR, hornL, spurR, spurL, pulleyRotor);
      this.group.add(root);
      this.pylons.push({ root, pulleyRotor, coreCrystal, phase: i * 0.9 });
    }

    this.scene.add(this.group);
  }

  /** Recompute linked cables and sculpted pylons for `dim` and lay out pooled catenary meshes. */
  setPosts(posts: readonly ZiplinePost[], dim: number): void {
    const links = ziplineLinks(posts, dim);
    const count = Math.min(links.length, MAX_CABLES);
    this.activeCables = count;

    for (let i = 0; i < count; i++) {
      const [a, b] = links[i];
      const slot = this.slots[i];

      slot.ax = a[1] + 0.5;
      slot.ay = a[2] + ZIPLINE_POST_TOP_Y;
      slot.az = a[3] + 0.5;
      slot.bx = b[1] + 0.5;
      slot.by = b[2] + ZIPLINE_POST_TOP_Y;
      slot.bz = b[3] + 0.5;
      slot.len = Math.max(0.1, Math.hypot(slot.bx - slot.ax, slot.by - slot.ay, slot.bz - slot.az));

      for (let s = 0; s < SEGMENTS_PER_CABLE; s++) {
        const t0 = s / SEGMENTS_PER_CABLE;
        const t1 = (s + 1) / SEGMENTS_PER_CABLE;
        sampleCable(slot, t0, vA);
        sampleCable(slot, t1, vB);

        vMid.addVectors(vA, vB).multiplyScalar(0.5);
        vDir.subVectors(vB, vA);
        const segLen = vDir.length();

        const seg = slot.segments[s];
        const sheath = slot.sheaths[s];
        seg.position.copy(vMid);
        sheath.position.copy(vMid);
        if (segLen > 1e-5) {
          vDir.divideScalar(segLen);
          alignAlongDir(qSeg, vDir);
          seg.quaternion.copy(qSeg);
          sheath.quaternion.copy(qSeg);
          const zScale = segLen * 1.03;
          seg.scale.set(1, 1, zScale);
          sheath.scale.set(1, 1, zScale);
        } else {
          seg.scale.set(1, 1, 0.01);
          sheath.scale.set(1, 1, 0.01);
        }
      }

      slot.root.visible = true;
    }

    for (let i = count; i < MAX_CABLES; i++) {
      this.slots[i].root.visible = false;
    }

    // Place pooled sculpted pylons on every active post in `dim`
    let pCount = 0;
    for (let i = 0; i < posts.length && pCount < MAX_PYLONS; i++) {
      const p = posts[i];
      if (p[0] !== dim) continue;
      const py = this.pylons[pCount++];
      py.root.position.set(p[1] + 0.5, p[2], p[3] + 0.5);

      // Align prong-horns along the first linked cable direction if present
      let yaw = 0;
      for (let l = 0; l < links.length; l++) {
        const [a, b] = links[l];
        if (a[1] === p[1] && a[2] === p[2] && a[3] === p[3]) {
          yaw = Math.atan2(b[1] - a[1], b[3] - a[3]);
          break;
        }
        if (b[1] === p[1] && b[2] === p[2] && b[3] === p[3]) {
          yaw = Math.atan2(a[1] - b[1], a[3] - b[3]);
          break;
        }
      }
      py.root.rotation.set(0, yaw, 0);
      py.root.visible = true;
    }
    this.activePylons = pCount;
    for (let i = pCount; i < MAX_PYLONS; i++) {
      this.pylons[i].root.visible = false;
    }

    this.update(this.lastTime);
  }

  /** Slide glowing HDR energy spindles along active cables and spin runic pulley cores. */
  update(time: number): void {
    this.lastTime = time;
    for (let i = 0; i < this.activeCables; i++) {
      const slot = this.slots[i];
      const span = Math.max(4, slot.len);
      const raw = (time * BEAD_SPEED) / span + slot.phase;
      const u = ((raw % 1) + 1) % 1;

      sampleCable(slot, u, vA);
      slot.bead.position.copy(vA);

      // Analytical tangent along catenary curve
      const maxSag = Math.min(1.6, slot.len * 0.04);
      const dySag = -Math.cos(u * Math.PI) * Math.PI * maxSag;
      vDir.set(slot.bx - slot.ax, slot.by - slot.ay + dySag, slot.bz - slot.az);
      const dLen = vDir.length();
      if (dLen > 1e-5) {
        vDir.divideScalar(dLen);
        alignAlongDir(qSeg, vDir);
        slot.bead.quaternion.copy(qSeg);
      }

      const pulse = 0.9 + 0.22 * Math.sin(time * 8 + i * 1.7);
      slot.bead.scale.set(pulse, pulse, 0.96 + 0.3 * pulse);
      slot.beadRing.rotation.z = time * 4.2 + i;
    }

    for (let i = 0; i < this.activePylons; i++) {
      const py = this.pylons[i];
      py.pulleyRotor.rotation.x = time * 2.6 + py.phase;
      py.coreCrystal.rotation.y = -time * 3.4 + py.phase;
      const s = 0.92 + 0.12 * Math.sin(time * 4.0 + py.phase);
      py.coreCrystal.scale.setScalar(s);
    }
  }

  /** Number of currently active rendered sky-cables. */
  cableCount(): number {
    return this.activeCables;
  }

  /** Remove network group from scene and free shared Three.js resources. */
  dispose(): void {
    this.activeCables = 0;
    this.activePylons = 0;
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].root.visible = false;
    }
    for (let i = 0; i < this.pylons.length; i++) {
      this.pylons[i].root.visible = false;
    }
    this.scene.remove(this.group);
    this.segGeo.dispose();
    this.sheathGeo.dispose();
    this.beadGeo.dispose();
    this.beadRingGeo.dispose();
    this.shaftGeo.dispose();
    this.giltCollarGeo.dispose();
    this.baseBandGeo.dispose();
    this.hornRightGeo.dispose();
    this.hornLeftGeo.dispose();
    this.spurRightGeo.dispose();
    this.spurLeftGeo.dispose();
    this.pulleyRimGeo.dispose();
    this.pulleyHaloGeo.dispose();
    this.pulleyCoreGeo.dispose();
    this.cableMat.dispose();
    this.sheathMat.dispose();
    this.beadMat.dispose();
    this.beadRingMat.dispose();
    this.sculptedMat.dispose();
    this.runeGlowMat.dispose();
    this.pulleyCoreMat.dispose();
  }
}
