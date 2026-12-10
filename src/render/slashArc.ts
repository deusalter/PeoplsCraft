// Pooled 3D Kinetic Weapon Slash Arcs & Timed Parry Shockwave Rings:
// Renders WuWa/Terraria-grade HDR glowing crescent melee sweeps (3-hit combo choreography)
// and expanding golden parry shockwaves with zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';

const SLASH_POOL = 12;
const PARRY_POOL = 6;
const DIAG_ROLL = (28 * Math.PI) / 180;

interface SlashSlot {
  active: boolean;
  age: number;
  dur: number;
  baseScale: number;
  startAngle: number;
  endAngle: number;
  pivot: THREE.Group;
  sweep: THREE.Group;
  blade: THREE.Mesh;
  core: THREE.Mesh;
  bladeMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
}

interface ParrySlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
}

/**
 * Curved 3D crescent ribbon centered around local -Z (forward) in the XZ plane.
 * Tapers sharply at both tips with a cupped outer edge and baked leading-to-trailing vertex fade.
 */
function buildCrescentGeo(arcSpan: number, innerR: number, outerR: number, cupY: number, segs: number): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    // Asymmetric blade profile: sharper tail, bold leading crescent belly
    const taper = Math.pow(Math.sin(u * Math.PI), 0.62) * (0.55 + 0.45 * u);
    const rOut = outerR;
    const rIn = lerp(outerR, innerR, taper);
    const sa = Math.sin(a), ca = Math.cos(a);
    const yCup = Math.sin(u * Math.PI) * cupY;

    const i0 = i * 2;
    const i1 = i0 + 1;
    // Inner trailing edge (around -Z forward: x = sin(a)*r, z = -cos(a)*r)
    pos[i0 * 3] = sa * rIn;
    pos[i0 * 3 + 1] = -yCup * 0.4;
    pos[i0 * 3 + 2] = -ca * rIn;
    // Outer razor leading edge
    pos[i1 * 3] = sa * rOut;
    pos[i1 * 3 + 1] = yCup;
    pos[i1 * 3 + 2] = -ca * rOut;

    const wake = 0.22 + 0.78 * Math.pow(u, 0.8);
    // Soft trailing wake
    col[i0 * 3] = 0.45 * wake;
    col[i0 * 3 + 1] = 0.25 * wake;
    col[i0 * 3 + 2] = 0.42 * wake;
    // Blazing leading edge
    col[i1 * 3] = 1.0 * wake;
    col[i1 * 3 + 1] = 1.0 * wake;
    col[i1 * 3 + 2] = 1.0 * wake;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

export class SlashArcs {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly slashGeo: THREE.BufferGeometry;
  private readonly slashCoreGeo: THREE.BufferGeometry;
  private readonly finisherGeo: THREE.BufferGeometry;
  private readonly finisherCoreGeo: THREE.BufferGeometry;
  private readonly parryOuterGeo: THREE.BufferGeometry;
  private readonly parryInnerGeo: THREE.BufferGeometry;
  private readonly slashes: SlashSlot[] = [];
  private readonly parries: ParrySlot[] = [];
  private readonly tmpColor = new THREE.Color();
  private readonly finisherTint = new THREE.Color(1.0, 0.34, 0.14);
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    // 145-degree crisp combo slash crescent + 300-degree massive finisher crescent
    this.slashGeo = buildCrescentGeo((145 * Math.PI) / 180, 1.05, 2.05, 0.14, 24);
    this.slashCoreGeo = buildCrescentGeo((138 * Math.PI) / 180, 1.72, 2.08, 0.16, 22);
    this.finisherGeo = buildCrescentGeo((300 * Math.PI) / 180, 1.05, 2.25, 0.2, 42);
    this.finisherCoreGeo = buildCrescentGeo((288 * Math.PI) / 180, 1.84, 2.3, 0.22, 38);

    this.parryOuterGeo = new THREE.TorusGeometry(1.0, 0.068, 8, 36);
    this.parryInnerGeo = new THREE.TorusGeometry(0.76, 0.045, 8, 28);

    for (let i = 0; i < SLASH_POOL; i++) {
      const pivot = new THREE.Group();
      const sweep = new THREE.Group();
      pivot.visible = false;
      pivot.frustumCulled = false;
      sweep.frustumCulled = false;

      const bladeMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const blade = new THREE.Mesh(this.slashGeo, bladeMat);
      const core = new THREE.Mesh(this.slashCoreGeo, coreMat);
      blade.frustumCulled = false;
      core.frustumCulled = false;
      core.position.y = 0.015;

      sweep.add(blade, core);
      pivot.add(sweep);
      this.group.add(pivot);
      this.slashes.push({
        active: false,
        age: 0,
        dur: 0.24,
        baseScale: 1,
        startAngle: 0,
        endAngle: 0,
        pivot,
        sweep,
        blade,
        core,
        bladeMat,
        coreMat,
      });
    }

    for (let i = 0; i < PARRY_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      group.frustumCulled = false;

      const outerMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const ringOuter = new THREE.Mesh(this.parryOuterGeo, outerMat);
      const ringInner = new THREE.Mesh(this.parryInnerGeo, innerMat);
      ringOuter.frustumCulled = false;
      ringInner.frustumCulled = false;
      ringOuter.rotation.x = Math.PI * 0.5;
      ringInner.rotation.set(Math.PI * 0.32, 0.45, 0);

      group.add(ringOuter, ringInner);
      this.group.add(group);
      this.parries.push({
        active: false,
        age: 0,
        dur: 0.32,
        group,
        ringOuter,
        ringInner,
        outerMat,
        innerMat,
      });
    }

    this.scene.add(this.group);
  }

  private acquireSlash(): SlashSlot {
    let oldest = this.slashes[0];
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireParry(): ParrySlot {
    let oldest = this.parries[0];
    for (let i = 0; i < this.parries.length; i++) {
      const p = this.parries[i];
      if (!p.active) return p;
      if (p.age > oldest.age) oldest = p;
    }
    return oldest;
  }

  /**
   * Spawns a curved 3D crescent melee slash arc in front of the attacker.
   * - comboStep 1: diagonal right-to-left slash (+28 deg roll)
   * - comboStep 2: reverse diagonal left-to-right slash (-28 deg roll)
   * - comboStep >= 3: massive golden-crimson 300-deg horizontal finisher (scale * 1.55, 2.4x HDR bloom)
   */
  spawnSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    comboStep: number,
    colorHex: number,
    scale = 1,
  ): void {
    if (this.disposed) return;
    const slot = this.acquireSlash();
    const isFinisher = comboStep >= 3;
    const isReverse = comboStep === 2;

    slot.active = true;
    slot.age = 0;
    slot.dur = isFinisher ? 0.34 : 0.24;
    slot.baseScale = isFinisher ? scale * 1.55 : scale;

    slot.blade.geometry = isFinisher ? this.finisherGeo : this.slashGeo;
    slot.core.geometry = isFinisher ? this.finisherCoreGeo : this.slashCoreGeo;

    // Position slightly forward in the strike direction so the crescent wraps cleanly in view
    const cp = Math.cos(pitch);
    const fx = -Math.sin(yaw) * cp;
    const fy = Math.sin(pitch);
    const fz = -Math.cos(yaw) * cp;
    slot.pivot.position.set(x + fx * 0.28, y + fy * 0.28, z + fz * 0.28);

    const roll = isFinisher ? 0 : isReverse ? -DIAG_ROLL : DIAG_ROLL;
    slot.pivot.rotation.set(pitch, yaw, roll, 'YXZ');

    if (isFinisher) {
      slot.startAngle = -0.95;
      slot.endAngle = 1.25;
      slot.sweep.scale.set(1, 1, 1);
    } else if (isReverse) {
      // Left-to-right sweep: mirror crescent horizontally so leading edge drives left -> right
      slot.startAngle = 0.72;
      slot.endAngle = -0.68;
      slot.sweep.scale.set(-1, 1, 1);
    } else {
      // Right-to-left sweep
      slot.startAngle = -0.72;
      slot.endAngle = 0.68;
      slot.sweep.scale.set(1, 1, 1);
    }

    this.tmpColor.setHex(colorHex);
    if (isFinisher) {
      this.tmpColor.lerp(this.finisherTint, 0.55);
      slot.bladeMat.color.setRGB(this.tmpColor.r * 2.4, this.tmpColor.g * 2.4, this.tmpColor.b * 2.4);
      slot.coreMat.color.setRGB(3.8, 2.55, 1.35);
    } else {
      const hdr = isReverse ? 1.85 : 1.65;
      slot.bladeMat.color.setRGB(this.tmpColor.r * hdr, this.tmpColor.g * hdr, this.tmpColor.b * hdr);
      slot.coreMat.color.setRGB(
        Math.min(3.2, 1.55 + this.tmpColor.r * 1.3),
        Math.min(3.2, 1.55 + this.tmpColor.g * 1.3),
        Math.min(3.2, 1.55 + this.tmpColor.b * 1.3),
      );
    }

    slot.sweep.rotation.y = slot.startAngle;
    slot.pivot.scale.setScalar(slot.baseScale * 0.85);
    slot.bladeMat.opacity = 1;
    slot.coreMat.opacity = 1;
    slot.pivot.visible = true;
  }

  /** Spawns an expanding HDR golden shockwave ring for a timed parry or counter-shock. */
  spawnParryRing(x: number, y: number, z: number, colorHex = 0xffd252): void {
    if (this.disposed) return;
    const slot = this.acquireParry();
    slot.active = true;
    slot.age = 0;
    slot.dur = 0.32;

    slot.group.position.set(x, y, z);
    slot.group.scale.setScalar(0.35);
    slot.ringInner.rotation.set(Math.PI * 0.32, 0.45, 0);

    this.tmpColor.setHex(colorHex);
    slot.outerMat.color.setRGB(this.tmpColor.r * 2.7, this.tmpColor.g * 2.7, this.tmpColor.b * 2.7);
    slot.innerMat.color.setRGB(3.6, 2.9, 1.9);
    slot.outerMat.opacity = 1;
    slot.innerMat.opacity = 1;
    slot.group.visible = true;
  }

  update(dt: number): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.pivot.visible = false;
        s.bladeMat.opacity = 0;
        s.coreMat.opacity = 0;
        continue;
      }
      const u = clamp(s.age / s.dur, 0, 1);
      // Crisp exponential ease-out sweep
      const ease = 1 - Math.exp(-u * 7.8);
      s.sweep.rotation.y = lerp(s.startAngle, s.endAngle, ease);
      s.pivot.scale.setScalar(s.baseScale * (0.86 + 0.28 * ease));

      const fade = u < 0.1 ? u / 0.1 : Math.pow(1 - (u - 0.1) / 0.9, 1.75);
      s.bladeMat.opacity = fade * 0.92;
      s.coreMat.opacity = Math.pow(fade, 1.25);
    }

    for (let i = 0; i < this.parries.length; i++) {
      const p = this.parries[i];
      if (!p.active) continue;
      p.age += step;
      if (p.age >= p.dur) {
        p.active = false;
        p.group.visible = false;
        p.outerMat.opacity = 0;
        p.innerMat.opacity = 0;
        continue;
      }
      const u = clamp(p.age / p.dur, 0, 1);
      const ease = 1 - Math.exp(-u * 6.8);
      p.group.scale.setScalar(lerp(0.35, 3.35, ease));
      p.ringInner.rotation.z = u * 2.4;
      const fade = Math.pow(1 - u, 1.6);
      p.outerMat.opacity = fade * 0.95;
      p.innerMat.opacity = fade * 0.85;
    }
  }

  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slashes.length; i++) if (this.slashes[i].active) n++;
    for (let i = 0; i < this.parries.length; i++) if (this.parries[i].active) n++;
    return n;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.visible = false;
    this.scene.remove(this.group);
    this.slashGeo.dispose();
    this.slashCoreGeo.dispose();
    this.finisherGeo.dispose();
    this.finisherCoreGeo.dispose();
    this.parryOuterGeo.dispose();
    this.parryInnerGeo.dispose();
    for (let i = 0; i < this.slashes.length; i++) {
      this.slashes[i].active = false;
      this.slashes[i].bladeMat.dispose();
      this.slashes[i].coreMat.dispose();
    }
    for (let i = 0; i < this.parries.length; i++) {
      this.parries[i].active = false;
      this.parries[i].outerMat.dispose();
      this.parries[i].innerMat.dispose();
    }
  }
}
