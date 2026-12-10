// Pooled 3D Night-Sky Shooting Stars, Blazing Falling Meteoroids, Ground Impact Shockwave Rings,
// and Ambient Overhead Starfall Shower Streaks with zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';

const STREAK_POOL = 12;
const SHOCKWAVE_POOL = 8;
const AMBIENT_POOL = 6;
const STREAK_DUR = 0.85;
const START_ALTITUDE = 65;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

interface StreakSlot {
  active: boolean;
  big: boolean;
  age: number;
  dur: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  group: THREE.Group;
  head: THREE.Mesh;
  halo: THREE.Mesh;
  tail: THREE.Mesh;
  headMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  tailMat: THREE.MeshBasicMaterial;
}

interface ShockwaveSlot {
  active: boolean;
  big: boolean;
  age: number;
  dur: number;
  maxRadius: number;
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  pillar: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  pillarMat: THREE.MeshBasicMaterial;
}

interface AmbientSlot {
  active: boolean;
  age: number;
  dur: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  group: THREE.Group;
  head: THREE.Mesh;
  tail: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

/**
 * Builds an elongated crossed two-plane tapered light tail extending from y = 0 (head)
 * to y = +length (trailing tip), with vertex colors hot at the head and fading to black at the tip.
 */
function buildTaperedTailGeo(length: number, baseHalfWidth: number, segs = 8): THREE.BufferGeometry {
  const vertsPerPlane = (segs + 1) * 2;
  const pos = new Float32Array(vertsPerPlane * 2 * 3);
  const col = new Float32Array(vertsPerPlane * 2 * 3);
  const idx: number[] = [];

  for (let plane = 0; plane < 2; plane++) {
    const baseVert = plane * vertsPerPlane;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs; // 0 = plasma head, 1 = tapered tail tip
      const y = u * length;
      const hw = baseHalfWidth * Math.pow(1 - u, 1.35);
      const glow = Math.pow(1 - u, 1.55);

      const i0 = baseVert + i * 2;
      const i1 = i0 + 1;
      if (plane === 0) {
        pos[i0 * 3] = -hw; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
        pos[i1 * 3] = hw;  pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = 0;
      } else {
        pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = -hw;
        pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = hw;
      }

      col[i0 * 3] = glow; col[i0 * 3 + 1] = glow; col[i0 * 3 + 2] = glow;
      col[i1 * 3] = glow; col[i1 * 3 + 1] = glow; col[i1 * 3 + 2] = glow;

      if (i < segs) {
        idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

export class StarfallView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly headGeo: THREE.BufferGeometry;
  private readonly haloGeo: THREE.BufferGeometry;
  private readonly tailGeo: THREE.BufferGeometry;
  private readonly shockOuterGeo: THREE.BufferGeometry;
  private readonly shockInnerGeo: THREE.BufferGeometry;
  private readonly pillarGeo: THREE.BufferGeometry;
  private readonly ambientHeadGeo: THREE.BufferGeometry;
  private readonly ambientTailGeo: THREE.BufferGeometry;

  private readonly streaks: StreakSlot[] = [];
  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly ambient: AmbientSlot[] = [];

  private _showerActive = false;
  private spawnSeq = 0;
  private ambientCd = 0;
  private ambientSeq = 0;
  private disposed = false;

  // Scratch vectors to avoid per-frame allocations
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    this.headGeo = new THREE.OctahedronGeometry(0.55, 1);
    this.haloGeo = new THREE.IcosahedronGeometry(0.95, 0);
    this.tailGeo = buildTaperedTailGeo(15.5, 0.72, 8);
    this.shockOuterGeo = new THREE.RingGeometry(0.72, 1.0, 36);
    this.shockInnerGeo = new THREE.TorusGeometry(0.84, 0.055, 6, 28);
    this.pillarGeo = new THREE.CylinderGeometry(0.18, 0.75, 6.5, 8, 1, true);
    this.ambientHeadGeo = new THREE.OctahedronGeometry(0.32, 0);
    this.ambientTailGeo = buildTaperedTailGeo(11.5, 0.32, 6);

    for (let i = 0; i < STREAK_POOL; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const headMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tailMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const head = new THREE.Mesh(this.headGeo, headMat);
      const halo = new THREE.Mesh(this.haloGeo, haloMat);
      const tail = new THREE.Mesh(this.tailGeo, tailMat);
      head.frustumCulled = false;
      halo.frustumCulled = false;
      tail.frustumCulled = false;

      g.add(head, halo, tail);
      this.group.add(g);
      this.streaks.push({
        active: false,
        big: false,
        age: 0,
        dur: STREAK_DUR,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        group: g,
        head,
        halo,
        tail,
        headMat,
        haloMat,
        tailMat,
      });
    }

    for (let i = 0; i < SHOCKWAVE_POOL; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const outerMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pillarMat = new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const ringOuter = new THREE.Mesh(this.shockOuterGeo, outerMat);
      ringOuter.rotation.x = -Math.PI * 0.5;
      ringOuter.frustumCulled = false;

      const ringInner = new THREE.Mesh(this.shockInnerGeo, innerMat);
      ringInner.rotation.x = Math.PI * 0.5;
      ringInner.frustumCulled = false;

      const pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
      pillar.position.y = 3.25;
      pillar.frustumCulled = false;

      g.add(ringOuter, ringInner, pillar);
      this.group.add(g);
      this.shockwaves.push({
        active: false,
        big: false,
        age: 0,
        dur: 0.6,
        maxRadius: 4.5,
        group: g,
        ringOuter,
        ringInner,
        pillar,
        outerMat,
        innerMat,
        pillarMat,
      });
    }

    for (let i = 0; i < AMBIENT_POOL; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const mat = new THREE.MeshBasicMaterial({
        vertexColors: false,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const head = new THREE.Mesh(this.ambientHeadGeo, mat);
      const tail = new THREE.Mesh(this.ambientTailGeo, mat);
      head.frustumCulled = false;
      tail.frustumCulled = false;

      g.add(head, tail);
      this.group.add(g);
      this.ambient.push({
        active: false,
        age: 0,
        dur: 1.25,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        group: g,
        head,
        tail,
        mat,
      });
    }

    this.scene.add(this.group);
  }

  get showerActive(): boolean {
    return this._showerActive;
  }

  /** Number of currently active falling shooting-star / meteoroid impact streaks. */
  activeStreaks(): number {
    let n = 0;
    for (let i = 0; i < this.streaks.length; i++) {
      if (this.streaks[i].active) n++;
    }
    return n;
  }

  private acquireStreak(): StreakSlot {
    let oldest = this.streaks[0];
    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireShockwave(): ShockwaveSlot {
    let oldest = this.shockwaves[0];
    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireAmbient(): AmbientSlot {
    let oldest = this.ambient[0];
    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (!a.active) return a;
      if (a.age > oldest.age) oldest = a;
    }
    return oldest;
  }

  private spawnStreak(tx: number, ty: number, tz: number, big: boolean): void {
    const slot = this.acquireStreak();
    this.spawnSeq++;

    // Steep slanted descent from y + 65 down to the impact coordinates
    const angle = this.spawnSeq * 2.3999632; // golden angle spread
    const slant = big ? 24 : 18;
    const ox = Math.cos(angle) * slant;
    const oz = Math.sin(angle) * slant;

    slot.active = true;
    slot.big = big;
    slot.age = 0;
    slot.dur = STREAK_DUR;
    slot.startPos.set(tx + ox, ty + START_ALTITUDE, tz + oz);
    slot.endPos.set(tx, ty, tz);

    // Orient +Y along the vector from impact back toward sky start so the tail trails cleanly behind
    this.tmpDir.subVectors(slot.startPos, slot.endPos).normalize();
    this.tmpQuat.setFromUnitVectors(UP_AXIS, this.tmpDir);
    slot.group.quaternion.copy(this.tmpQuat);
    slot.group.position.copy(slot.startPos);

    if (big) {
      // Blazing crimson-violet HDR colossal meteoroid
      slot.headMat.color.setRGB(5.4, 1.9, 2.8);
      slot.haloMat.color.setRGB(4.3, 0.52, 2.5);
      slot.tailMat.color.setRGB(3.6, 0.42, 2.9);
      slot.head.scale.setScalar(2.35);
      slot.halo.scale.setScalar(2.65);
      slot.tail.scale.set(2.2, 1.75, 2.2);
    } else {
      // Turquoise-gold HDR shooting star
      slot.headMat.color.setRGB(4.0, 3.35, 1.55);
      slot.haloMat.color.setRGB(0.85, 3.5, 3.9);
      slot.tailMat.color.setRGB(0.65, 2.85, 3.55);
      slot.head.scale.setScalar(1.0);
      slot.halo.scale.setScalar(1.05);
      slot.tail.scale.set(1.0, 1.0, 1.0);
    }

    slot.headMat.opacity = 1;
    slot.haloMat.opacity = 0.85;
    slot.tailMat.opacity = 0.95;
    slot.group.visible = true;
  }

  private spawnShockwave(x: number, y: number, z: number, big: boolean): void {
    const slot = this.acquireShockwave();
    slot.active = true;
    slot.big = big;
    slot.age = 0;
    slot.dur = big ? 0.9 : 0.55;
    slot.maxRadius = big ? 11.5 : 4.6;

    slot.group.position.set(x, y + 0.14, z);
    slot.ringOuter.scale.setScalar(0.3);
    slot.ringInner.scale.setScalar(0.25);
    slot.pillar.scale.set(big ? 1.8 : 0.85, big ? 2.4 : 1.0, big ? 1.8 : 0.85);

    if (big) {
      slot.outerMat.color.setRGB(4.4, 0.65, 2.6);
      slot.innerMat.color.setRGB(5.2, 2.1, 2.9);
      slot.pillarMat.color.setRGB(3.4, 0.5, 2.6);
    } else {
      slot.outerMat.color.setRGB(0.8, 3.4, 3.8);
      slot.innerMat.color.setRGB(3.8, 3.1, 1.4);
      slot.pillarMat.color.setRGB(0.7, 2.9, 3.4);
    }

    slot.outerMat.opacity = 1;
    slot.innerMat.opacity = 0.95;
    slot.pillarMat.opacity = 0.75;
    slot.group.visible = true;
  }

  private spawnAmbientStreak(camPos: { x: number; y: number; z: number }): void {
    const slot = this.acquireAmbient();
    this.ambientSeq++;
    const a = this.ambientSeq * 1.913;
    const r = 52 + ((this.ambientSeq * 29) % 76);
    const alt = 76 + ((this.ambientSeq * 17) % 36);
    const sx = camPos.x + Math.cos(a) * r;
    const sy = camPos.y + alt;
    const sz = camPos.z + Math.sin(a) * r;

    const travelA = a + 1.35;
    const travelDist = 42 + ((this.ambientSeq * 13) % 24);
    slot.active = true;
    slot.age = 0;
    slot.dur = 1.15 + ((this.ambientSeq * 7) % 5) * 0.1;
    slot.startPos.set(sx, sy, sz);
    slot.endPos.set(sx + Math.cos(travelA) * travelDist, sy - 16, sz + Math.sin(travelA) * travelDist);

    this.tmpDir.subVectors(slot.startPos, slot.endPos).normalize();
    this.tmpQuat.setFromUnitVectors(UP_AXIS, this.tmpDir);
    slot.group.quaternion.copy(this.tmpQuat);
    slot.group.position.copy(slot.startPos);

    if (this.ambientSeq % 3 === 0) {
      slot.mat.color.setRGB(2.6, 1.2, 3.6);
    } else if (this.ambientSeq % 2 === 0) {
      slot.mat.color.setRGB(3.2, 2.7, 1.2);
    } else {
      slot.mat.color.setRGB(0.75, 2.9, 3.4);
    }
    slot.mat.opacity = 0;
    slot.group.visible = true;
  }

  /**
   * Handle a Starfall simulation FX event:
   * - `0`: end shower
   * - `1`: start shower
   * - `2`: fallen star streak to `(tx, ty, tz)`
   * - `3`: colossal meteorite crash to `(tx, ty, tz)`
   */
  onEvent(kind: number, tx: number, ty: number, tz: number, big: boolean): void {
    if (this.disposed) return;
    if (kind === 0) {
      this._showerActive = false;
      return;
    }
    if (kind === 1) {
      this._showerActive = true;
      this.ambientCd = 0;
      return;
    }
    if (kind === 2) {
      this.spawnStreak(tx, ty, tz, big);
      return;
    }
    if (kind === 3) {
      this.spawnStreak(tx, ty, tz, true);
    }
  }

  update(dt: number, time: number, camPos: { x: number; y: number; z: number }): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    // Update falling star & colossal meteoroid streaks
    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        s.headMat.opacity = 0;
        s.haloMat.opacity = 0;
        s.tailMat.opacity = 0;
        this.spawnShockwave(s.endPos.x, s.endPos.y, s.endPos.z, s.big);
        continue;
      }

      const u = clamp(s.age / s.dur, 0, 1);
      // Accelerating gravity curve for punchy impact feel
      const fall = u * u * 0.4 + u * 0.6;
      s.group.position.lerpVectors(s.startPos, s.endPos, fall);

      const spin = time * (s.big ? 9.5 : 6.2) + i * 1.3;
      s.head.rotation.set(spin, spin * 0.7, 0);
      s.halo.rotation.set(-spin * 0.6, spin * 0.9, spin * 0.4);
      const pulse = 0.9 + 0.16 * Math.sin(time * 24 + i * 2.1);
      s.halo.scale.setScalar((s.big ? 2.65 : 1.05) * pulse);

      const entryFade = u < 0.08 ? u / 0.08 : 1;
      s.headMat.opacity = entryFade;
      s.haloMat.opacity = entryFade * 0.85;
      s.tailMat.opacity = entryFade * (0.95 - u * 0.18);
    }

    // Update ground impact shockwave rings
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.age += step;
      if (sw.age >= sw.dur) {
        sw.active = false;
        sw.group.visible = false;
        sw.outerMat.opacity = 0;
        sw.innerMat.opacity = 0;
        sw.pillarMat.opacity = 0;
        continue;
      }
      const u = clamp(sw.age / sw.dur, 0, 1);
      const ease = 1 - Math.exp(-u * 6.2);
      const rOuter = lerp(0.35, sw.maxRadius, ease);
      const rInner = lerp(0.25, sw.maxRadius * 0.72, ease);
      sw.ringOuter.scale.setScalar(rOuter);
      sw.ringInner.scale.setScalar(rInner);
      sw.ringInner.rotation.z = u * 2.8;

      const pillarFade = Math.pow(1 - u, 2.2);
      const ringFade = Math.pow(1 - u, 1.45);
      sw.outerMat.opacity = ringFade * 0.95;
      sw.innerMat.opacity = ringFade * 0.85;
      sw.pillarMat.opacity = pillarFade * 0.72;
      const pWid = (sw.big ? 1.8 : 0.85) * (1 + u * 0.8);
      const pHt = (sw.big ? 2.4 : 1.0) * (1 - u * 0.45);
      sw.pillar.scale.set(pWid, Math.max(0.1, pHt), pWid);
    }

    // Ambient overhead shimmering sky-streaks while shower is active
    if (this._showerActive) {
      this.ambientCd -= step;
      if (this.ambientCd <= 0) {
        this.ambientCd = 0.72;
        this.spawnAmbientStreak(camPos);
      }
    }

    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (!a.active) continue;
      a.age += step;
      if (a.age >= a.dur) {
        a.active = false;
        a.group.visible = false;
        a.mat.opacity = 0;
        continue;
      }
      const u = clamp(a.age / a.dur, 0, 1);
      a.group.position.lerpVectors(a.startPos, a.endPos, u);
      const fade = Math.sin(u * Math.PI);
      a.mat.opacity = fade * (this._showerActive ? 0.75 : 0.35);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._showerActive = false;
    this.group.visible = false;
    this.scene.remove(this.group);

    this.headGeo.dispose();
    this.haloGeo.dispose();
    this.tailGeo.dispose();
    this.shockOuterGeo.dispose();
    this.shockInnerGeo.dispose();
    this.pillarGeo.dispose();
    this.ambientHeadGeo.dispose();
    this.ambientTailGeo.dispose();

    for (let i = 0; i < this.streaks.length; i++) {
      this.streaks[i].active = false;
      this.streaks[i].headMat.dispose();
      this.streaks[i].haloMat.dispose();
      this.streaks[i].tailMat.dispose();
    }
    for (let i = 0; i < this.shockwaves.length; i++) {
      this.shockwaves[i].active = false;
      this.shockwaves[i].outerMat.dispose();
      this.shockwaves[i].innerMat.dispose();
      this.shockwaves[i].pillarMat.dispose();
    }
    for (let i = 0; i < this.ambient.length; i++) {
      this.ambient[i].active = false;
      this.ambient[i].mat.dispose();
    }
  }
}
