// Renders a live 3D voxel grappling-hook cable and anchor claw between the player and the latched terrain point.
// Preallocated pooled meshes: zero per-frame allocations.
import * as THREE from 'three';
import type { GrappleSpec } from '../data/mobility';

const LINKS = 18;
const vStart = new THREE.Vector3(), vEnd = new THREE.Vector3(), vDir = new THREE.Vector3(), vPerp = new THREE.Vector3(), vPos = new THREE.Vector3(), vUp = new THREE.Vector3(0, 1, 0);
const qLink = new THREE.Quaternion();

export class GrappleView {
  readonly group = new THREE.Group();
  private links: THREE.Mesh[] = [];
  private linkMat: THREE.MeshBasicMaterial;
  private claw: THREE.Group;
  private clawMat: THREE.MeshBasicMaterial;
  private latchAge = 0;
  private wasHooked = false;

  constructor() {
    const linkGeo = new THREE.BoxGeometry(0.08, 0.08, 1);
    this.linkMat = new THREE.MeshBasicMaterial({ color: 0x6ae05a, toneMapped: false });
    for (let i = 0; i < LINKS; i++) {
      const m = new THREE.Mesh(linkGeo, this.linkMat);
      m.frustumCulled = false;
      m.renderOrder = 6;
      this.group.add(m);
      this.links.push(m);
    }

    this.claw = new THREE.Group();
    this.clawMat = new THREE.MeshBasicMaterial({ color: 0x8a5f3c, toneMapped: false });
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), this.clawMat);
    this.claw.add(hub);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.34), this.clawMat);
      prong.position.set(Math.cos(ang) * 0.14, Math.sin(ang) * 0.14, -0.1);
      prong.rotation.set(Math.sin(ang) * 0.45, -Math.cos(ang) * 0.45, 0);
      this.claw.add(prong);
    }
    this.claw.frustumCulled = false;
    this.group.add(this.claw);
    this.group.visible = false;
  }

  update(
    dt: number,
    px: number, py: number, pz: number,
    yaw: number,
    hook: readonly [number, number, number] | null,
    spec: GrappleSpec | null,
  ): void {
    if (!hook || !spec) {
      this.group.visible = false;
      this.wasHooked = false;
      return;
    }
    if (!this.wasHooked) {
      this.wasHooked = true;
      this.latchAge = 0;
      this.linkMat.color.setHex(spec.color).multiplyScalar(1.35);
      this.clawMat.color.setHex(spec.hookColor).multiplyScalar(1.4);
    }
    this.latchAge += dt;
    this.group.visible = true;

    // Anchor cable from slightly left-and-below eye so it reads cleanly in first person
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    vStart.set(px - cy * 0.38 - sy * 0.3, py + 1.15, pz + sy * 0.38 - cy * 0.3);
    vEnd.set(hook[0], hook[1], hook[2]);
    vDir.subVectors(vEnd, vStart);
    const len = vDir.length();
    if (len < 0.1) { this.group.visible = false; return; }
    vDir.divideScalar(len);
    vPerp.crossVectors(vDir, vUp);
    if (vPerp.lengthSq() < 1e-4) vPerp.set(1, 0, 0); else vPerp.normalize();

    const segLen = len / LINKS;
    // Brief whip-ripple on latch that snaps taut in 0.2s
    const whip = Math.max(0, 1 - this.latchAge / 0.22);
    qLink.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vDir);

    for (let i = 0; i < LINKS; i++) {
      const f = (i + 0.5) / LINKS;
      const env = Math.sin(f * Math.PI);
      const wave = whip * Math.sin(f * Math.PI * 3 - this.latchAge * 38) * 0.28 * env;
      const sag = (1 - Math.min(1, this.latchAge * 6)) * -0.18 * env;
      vPos.lerpVectors(vStart, vEnd, f).addScaledVector(vPerp, wave);
      vPos.y += sag;
      const m = this.links[i];
      m.position.copy(vPos);
      m.quaternion.copy(qLink);
      m.scale.set(1, 1, segLen * 1.06);
    }

    this.claw.position.copy(vEnd);
    this.claw.quaternion.copy(qLink);
  }
}
