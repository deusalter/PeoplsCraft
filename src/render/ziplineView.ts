// 3D Glowing Sky-Cable Zipline Network Renderer.
// Pre-allocated pooled catenary cable meshes + traveling HDR energy pulse beads: zero per-frame allocations.
import * as THREE from 'three';
import {
  ziplineLinks,
  ziplineSag,
  ZIPLINE_POST_TOP_Y,
  type ZiplinePost,
} from '../sim/zipline';

const MAX_CABLES = 24;
const SEGMENTS_PER_CABLE = 12;
const BEAD_SPEED = 14; // blocks/sec visual energy pulse travel speed

const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vMid = new THREE.Vector3();
const vDir = new THREE.Vector3();
const vFwd = new THREE.Vector3(0, 0, 1);
const qSeg = new THREE.Quaternion();

interface CableSlot {
  root: THREE.Group;
  segments: THREE.Mesh[];
  bead: THREE.Mesh;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  len: number;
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

export class ZiplineView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly segGeo: THREE.CylinderGeometry;
  private readonly beadGeo: THREE.BoxGeometry;
  private readonly cableMat: THREE.MeshBasicMaterial;
  private readonly beadMat: THREE.MeshBasicMaterial;
  private readonly slots: CableSlot[] = [];
  private activeCables = 0;
  private lastTime = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'zipline_network';
    this.group.frustumCulled = false;

    // Orient unit cylinder along +Z so quaternion alignment matches forward axis
    this.segGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 6, 1);
    this.segGeo.rotateX(Math.PI * 0.5);

    this.beadGeo = new THREE.BoxGeometry(0.2, 0.2, 0.44);

    // Taut luminous sky-cable + bright HDR traveling spark bead rgb(1.2, 3.8, 4.8)
    this.cableMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.5, 1.7, 2.35),
      toneMapped: false,
    });
    this.beadMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.2, 3.8, 4.8),
      toneMapped: false,
    });

    for (let i = 0; i < MAX_CABLES; i++) {
      const root = new THREE.Group();
      root.name = `zipline_cable_${i}`;
      root.frustumCulled = false;
      root.visible = false;

      const segments: THREE.Mesh[] = [];
      for (let s = 0; s < SEGMENTS_PER_CABLE; s++) {
        const seg = new THREE.Mesh(this.segGeo, this.cableMat);
        seg.frustumCulled = false;
        seg.renderOrder = 5;
        root.add(seg);
        segments.push(seg);
      }

      const bead = new THREE.Mesh(this.beadGeo, this.beadMat);
      bead.name = `zipline_bead_${i}`;
      bead.frustumCulled = false;
      bead.renderOrder = 6;
      root.add(bead);

      this.group.add(root);
      this.slots.push({
        root,
        segments,
        bead,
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

    this.scene.add(this.group);
  }

  /** Recompute linked cables for `dim` and lay out pooled catenary meshes. */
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
        seg.position.copy(vMid);
        if (segLen > 1e-5) {
          vDir.divideScalar(segLen);
          alignAlongDir(qSeg, vDir);
          seg.quaternion.copy(qSeg);
          seg.scale.set(1, 1, segLen * 1.03);
        } else {
          seg.scale.set(1, 1, 0.01);
        }
      }

      slot.root.visible = true;
    }

    for (let i = count; i < MAX_CABLES; i++) {
      this.slots[i].root.visible = false;
    }

    this.update(this.lastTime);
  }

  /** Slide glowing HDR energy beads continuously along every active sky-cable. */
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

      const pulse = 0.88 + 0.24 * Math.sin(time * 8 + i * 1.7);
      slot.bead.scale.set(pulse, pulse, 0.95 + 0.35 * pulse);
    }
  }

  /** Number of currently active rendered sky-cables. */
  cableCount(): number {
    return this.activeCables;
  }

  /** Remove network group from scene and free shared Three.js resources. */
  dispose(): void {
    this.activeCables = 0;
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].root.visible = false;
    }
    this.scene.remove(this.group);
    this.segGeo.dispose();
    this.beadGeo.dispose();
    this.cableMat.dispose();
    this.beadMat.dispose();
  }
}
