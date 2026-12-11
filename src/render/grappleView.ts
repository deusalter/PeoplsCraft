// Renders a live 3D sculpted 3-clawed curved grappling-hook anchor and beveled glowing energy chain
// between the player and the latched terrain point. Preallocated pooled meshes: zero per-frame allocations.
import * as THREE from 'three';
import type { GrappleSpec } from '../data/mobility';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

const LINKS = 18;

const METAL_BASE: RGB = [0.78, 0.80, 0.86];
const METAL_RIM: RGB = [1.0, 1.02, 1.08];
const CLASP_BASE: RGB = [0.14, 0.15, 0.20];
const CLASP_RIM: RGB = [0.46, 0.54, 0.66];
const LINK_BASE: RGB = [0.84, 0.90, 0.96];
const LINK_RIM: RGB = [1.0, 1.0, 1.0];

const vStart = new THREE.Vector3();
const vEnd = new THREE.Vector3();
const vDir = new THREE.Vector3();
const vPerp = new THREE.Vector3();
const vPos = new THREE.Vector3();
const vUp = new THREE.Vector3(0, 1, 0);
const vFwd = new THREE.Vector3(0, 0, 1);
const qLink = new THREE.Quaternion();
const qRoll = new THREE.Quaternion();
const qCombined = new THREE.Quaternion();
const scratchCol = new THREE.Color();

interface ChainLinkSlot {
  root: THREE.Group;
  spindle: THREE.Mesh;
  clasp: THREE.Mesh;
}

function alignAlongDir(target: THREE.Quaternion, dir: THREE.Vector3): void {
  if (dir.z < -0.99999) {
    target.set(0, 1, 0, 0);
  } else {
    target.setFromUnitVectors(vFwd, dir);
  }
}

function buildEnergyLinkGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.5, rx: 0.022, rz: 0.022 },
      { y: -0.34, rx: 0.056, rz: 0.036, sideFlare: 0.16 },
      { y: 0.0, rx: 0.068, rz: 0.044, sideFlare: 0.22, frontCrest: 0.012, backCrest: 0.012 },
      { y: 0.34, rx: 0.056, rz: 0.036, sideFlare: 0.16 },
      { y: 0.5, rx: 0.022, rz: 0.022 },
    ],
    6,
    LINK_BASE,
    LINK_RIM,
    { aoStrength: 0.12, metallicSpec: 0.34 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function buildClaspCollarGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.075, rx: 0.046, rz: 0.046 },
      { y: -0.03, rx: 0.082, rz: 0.068, sideFlare: 0.14 },
      { y: 0.03, rx: 0.082, rz: 0.068, sideFlare: 0.14 },
      { y: 0.075, rx: 0.046, rz: 0.046 },
    ],
    6,
    CLASP_BASE,
    CLASP_RIM,
    { aoStrength: 0.24, metallicSpec: 0.36 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function buildAnchorHubGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.26, rx: 0.055, rz: 0.055 },
      { y: -0.14, rx: 0.115, rz: 0.115, sideFlare: 0.12 },
      { y: 0.0, rx: 0.155, rz: 0.155, sideFlare: 0.16 },
      { y: 0.11, rx: 0.12, rz: 0.12, sideFlare: 0.10 },
      { y: 0.25, rx: 0.012, rz: 0.012 },
    ],
    6,
    METAL_BASE,
    METAL_RIM,
    { aoStrength: 0.24, metallicSpec: 0.38 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function buildAnchorClawGeo(): THREE.BufferGeometry {
  // Sweeps radially outward along +Y and hooks cleanly backward toward -Z like a forged grappling fluke
  return buildCurvedHornGeo(0.42, 0.062, 0.0, -0.08, -0.28, 8, 5, METAL_BASE, METAL_RIM);
}

export class GrappleView {
  readonly group = new THREE.Group();
  private links: ChainLinkSlot[] = [];
  private linkGeo: THREE.BufferGeometry;
  private claspGeo: THREE.BufferGeometry;
  private hubGeo: THREE.BufferGeometry;
  private clawGeo: THREE.BufferGeometry;
  private coreRingGeo: THREE.BufferGeometry;
  private coreGemGeo: THREE.BufferGeometry;

  private linkMat: THREE.MeshBasicMaterial;
  private claspMat: THREE.MeshBasicMaterial;
  private clawMat: THREE.MeshBasicMaterial;
  private coreGlowMat: THREE.MeshBasicMaterial;

  private claw: THREE.Group;
  private coreRing: THREE.Mesh;
  private latchAge = 0;
  private wasHooked = false;

  constructor() {
    this.linkGeo = buildEnergyLinkGeo();
    this.claspGeo = buildClaspCollarGeo();
    this.hubGeo = buildAnchorHubGeo();
    this.clawGeo = buildAnchorClawGeo();
    this.coreRingGeo = bakeSculptedGeo(
      new THREE.TorusGeometry(0.145, 0.022, 5, 12).toNonIndexed(),
      LINK_BASE,
      LINK_RIM,
      { aoStrength: 0.1, metallicSpec: 0.35 },
    );
    this.coreGemGeo = buildLoftedArmorGeo(
      [
        { y: -0.09, rx: 0.008, rz: 0.008 },
        { y: 0.0, rx: 0.075, rz: 0.075, sideFlare: 0.14 },
        { y: 0.09, rx: 0.008, rz: 0.008 },
      ],
      6,
      LINK_BASE,
      LINK_RIM,
      { aoStrength: 0.08, metallicSpec: 0.36 },
    );
    this.coreGemGeo.rotateX(Math.PI * 0.5);

    const initLinkCol = new THREE.Color();
    setClampedRGB(initLinkCol, 0.65, 1.55, 0.58, 2.2);
    this.linkMat = new THREE.MeshBasicMaterial({
      color: initLinkCol,
      vertexColors: true,
      toneMapped: false,
    });

    this.claspMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
    });

    const initClawCol = new THREE.Color();
    setClampedRGB(initClawCol, 0.72, 0.52, 0.36, 2.2);
    this.clawMat = new THREE.MeshBasicMaterial({
      color: initClawCol,
      vertexColors: true,
    });

    const initCoreCol = new THREE.Color();
    setClampedRGB(initCoreCol, 0.82, 1.85, 0.72, 2.2);
    this.coreGlowMat = new THREE.MeshBasicMaterial({
      color: initCoreCol,
      vertexColors: true,
      toneMapped: false,
    });

    // Pre-allocated pooled beveled glowing energy chain links with alternating forged clasps
    for (let i = 0; i < LINKS; i++) {
      const root = new THREE.Group();
      root.frustumCulled = false;

      const spindle = new THREE.Mesh(this.linkGeo, this.linkMat);
      spindle.frustumCulled = false;
      spindle.renderOrder = 6;

      const clasp = new THREE.Mesh(this.claspGeo, this.claspMat);
      clasp.frustumCulled = false;
      clasp.renderOrder = 6;

      root.add(spindle, clasp);
      this.group.add(root);
      this.links.push({ root, spindle, clasp });
    }

    // Sculpted 3-clawed curved grappling anchor hook
    this.claw = new THREE.Group();
    const hub = new THREE.Mesh(this.hubGeo, this.clawMat);
    hub.frustumCulled = false;
    hub.renderOrder = 6;
    this.claw.add(hub);

    this.coreRing = new THREE.Mesh(this.coreRingGeo, this.coreGlowMat);
    this.coreRing.position.set(0, 0, -0.05);
    this.coreRing.frustumCulled = false;
    this.coreRing.renderOrder = 6;
    this.claw.add(this.coreRing);

    const coreGem = new THREE.Mesh(this.coreGemGeo, this.coreGlowMat);
    coreGem.position.set(0, 0, -0.18);
    coreGem.frustumCulled = false;
    coreGem.renderOrder = 6;
    this.claw.add(coreGem);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.rotation.z = ang;
      const prong = new THREE.Mesh(this.clawGeo, this.clawMat);
      prong.position.set(0, 0.1, 0.02);
      prong.frustumCulled = false;
      prong.renderOrder = 6;
      pivot.add(prong);
      this.claw.add(pivot);
    }

    this.claw.frustumCulled = false;
    this.group.add(this.claw);
    this.group.visible = false;
  }

  update(
    dt: number,
    px: number,
    py: number,
    pz: number,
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

      scratchCol.setHex(spec.color);
      setClampedRGB(
        this.linkMat.color,
        scratchCol.r * 1.55 + 0.1,
        scratchCol.g * 1.55 + 0.1,
        scratchCol.b * 1.55 + 0.1,
        2.2,
      );
      setClampedRGB(
        this.coreGlowMat.color,
        scratchCol.r * 1.85 + 0.18,
        scratchCol.g * 1.85 + 0.18,
        scratchCol.b * 1.85 + 0.18,
        2.2,
      );

      scratchCol.setHex(spec.hookColor);
      setClampedRGB(
        this.clawMat.color,
        scratchCol.r * 1.15 + 0.12,
        scratchCol.g * 1.15 + 0.12,
        scratchCol.b * 1.15 + 0.12,
        1.5,
      );
    }
    this.latchAge += dt;
    this.group.visible = true;

    // Anchor cable from slightly left-and-below eye so it reads cleanly in first person
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    vStart.set(px - cy * 0.38 - sy * 0.3, py + 1.15, pz + sy * 0.38 - cy * 0.3);
    vEnd.set(hook[0], hook[1], hook[2]);
    vDir.subVectors(vEnd, vStart);
    const len = vDir.length();
    if (len < 0.1) {
      this.group.visible = false;
      return;
    }
    vDir.divideScalar(len);
    vPerp.crossVectors(vDir, vUp);
    if (vPerp.lengthSq() < 1e-4) vPerp.set(1, 0, 0);
    else vPerp.normalize();

    const segLen = len / LINKS;
    // Brief whip-ripple on latch that snaps taut in 0.22s
    const whip = Math.max(0, 1 - this.latchAge / 0.22);
    alignAlongDir(qLink, vDir);

    const chainSpin = this.latchAge * 3.5;
    for (let i = 0; i < LINKS; i++) {
      const f = (i + 0.5) / LINKS;
      const env = Math.sin(f * Math.PI);
      const wave = whip * Math.sin(f * Math.PI * 3 - this.latchAge * 38) * 0.28 * env;
      const sag = (1 - Math.min(1, this.latchAge * 6)) * -0.18 * env;
      vPos.lerpVectors(vStart, vEnd, f).addScaledVector(vPerp, wave);
      vPos.y += sag;

      const slot = this.links[i];
      slot.root.position.copy(vPos);
      // Alternating 90° axial roll so consecutive beveled chain links interlock cleanly
      qRoll.setFromAxisAngle(vFwd, (i % 2) * Math.PI * 0.5 + chainSpin);
      qCombined.copy(qLink).multiply(qRoll);
      slot.root.quaternion.copy(qCombined);

      const pulse = 0.92 + 0.16 * Math.sin(this.latchAge * 14 - i * 0.65);
      slot.spindle.scale.set(pulse, pulse, segLen * 1.06);
      slot.clasp.scale.setScalar(1.0);
    }

    // Brief latch-impact snap on anchor claw
    const latchSnap = 1 + Math.max(0, 1 - this.latchAge / 0.14) * 0.24;
    this.claw.position.copy(vEnd);
    this.claw.quaternion.copy(qLink);
    this.claw.scale.setScalar(latchSnap);
    this.coreRing.rotation.z = this.latchAge * 5.2;
  }

  /** Free shared geometries and materials cleanly. */
  dispose(): void {
    this.linkGeo.dispose();
    this.claspGeo.dispose();
    this.hubGeo.dispose();
    this.clawGeo.dispose();
    this.coreRingGeo.dispose();
    this.coreGemGeo.dispose();
    this.linkMat.dispose();
    this.claspMat.dispose();
    this.clawMat.dispose();
    this.coreGlowMat.dispose();
  }
}
