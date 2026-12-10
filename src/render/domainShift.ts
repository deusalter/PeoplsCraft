// Sundered Moon Dimension Cutscene & Persistent Domain Skybox:
// Splits a colossal 3D moon across the sky with a WuWa-inspired horizon cleave,
// shifting the world into a crimson-violet eclipse domain with orbiting astrolabe rings,
// an astral rift tear, 18 rising obsidian monoliths, and 72 rising astral embers.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';

export type DomainPhase = 'idle' | 'cutscene' | 'active' | 'dissolving';

export interface DomainAudio {
  play(name: string, vol?: number, pitch?: number): void;
}

export interface DomainBoss {
  id: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
}

export interface DomainAtmosphere {
  intensity: number;
  letterbox: number;
  flash: number;
  bloomBoost: number;
  zenith: [number, number, number];
  horizon: [number, number, number];
  skyLight: [number, number, number];
  lightColor: [number, number, number];
  aurora: [number, number, number];
  tint: [number, number, number];
  vignetteBoost: number;
}

const CUTSCENE_DUR = 5.4;
const CLEAVE_START = 2.20;
const CLEAVE_IMPACT = 2.25;
const CLEAVE_END = 2.80;
const DISSOLVE_DUR = 1.4;
const AUTO_BOSS_MAX_HP = 180;
const AUTO_BOSS_HP_RATIO = 0.55;

const MOON_DIST = 210;
const MOON_R = 42;
const MOON_ELEV = (34 * Math.PI) / 180;
const CLEAVE_TILT = 0.34;
const MONOLITH_COUNT = 18;
const EMBER_COUNT = 72;
const DEBRIS_COUNT = 10;

interface MonolithSpec {
  group: THREE.Group;
  cap: THREE.Mesh;
  angle: number;
  radius: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
  riseDelay: number;
  orbitSpeed: number;
}

interface EmberSpec {
  angle: number;
  radius: number;
  yOff: number;
  riseSpeed: number;
  orbitSpeed: number;
  scale: number;
  spinSpeed: number;
  phase: number;
}

interface DebrisSpec {
  mesh: THREE.Mesh;
  side: -1 | 1;
  baseY: number;
  baseZ: number;
  driftX: number;
  driftY: number;
  spinX: number;
  spinY: number;
  phase: number;
}

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function lerpAngle(a: number, b: number, k: number): number {
  return a + angleDiff(a, b) * k;
}

/** Curved tapered crescent ribbon geometry used for the colossal horizon cleave blade. */
function buildCleaveBladeGeo(innerR: number, outerR: number, arcSpan: number, segs: number): THREE.BufferGeometry {
  const verts = (segs + 1) * 2;
  const pos = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.58);
    const width = (outerR - innerR) * taper;
    const midR = (innerR + outerR) * 0.5;
    const rIn = midR - width * 0.45;
    const rOut = midR + width * 0.55;
    const ca = Math.cos(a), sa = Math.sin(a);
    const zBow = Math.sin(u * Math.PI) * 8.5;

    const i0 = i * 2;
    const i1 = i0 + 1;
    // Inner trailing edge
    pos[i0 * 3] = sa * rIn;
    pos[i0 * 3 + 1] = ca * rIn - midR;
    pos[i0 * 3 + 2] = zBow * 0.5;
    // Outer leading razor edge
    pos[i1 * 3] = sa * rOut;
    pos[i1 * 3 + 1] = ca * rOut - midR;
    pos[i1 * 3 + 2] = zBow;

    const edgeGlow = 0.55 + 0.45 * taper;
    col[i0 * 3] = 0.65 * edgeGlow;
    col[i0 * 3 + 1] = 0.18 * edgeGlow;
    col[i0 * 3 + 2] = 0.48 * edgeGlow;

    col[i1 * 3] = 1.0 * edgeGlow;
    col[i1 * 3 + 1] = 0.92 * edgeGlow;
    col[i1 * 3 + 2] = 1.0 * edgeGlow;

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

/** Tapered diamond spindle geometry for the blazing vertical astral rift tear between the moon halves. */
function buildRiftSpindleGeo(width: number, height: number): THREE.BufferGeometry {
  const segs = 14;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = (u - 0.5) * height;
    const env = Math.pow(Math.sin(u * Math.PI), 0.72);
    const jag = 1 + 0.16 * Math.sin(u * Math.PI * 9);
    const w = width * 0.5 * env * jag;
    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = -w; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
    pos[i1 * 3] = w; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = 0;
    const bright = 0.35 + 0.65 * env;
    col[i0 * 3] = bright; col[i0 * 3 + 1] = bright; col[i0 * 3 + 2] = bright;
    col[i1 * 3] = bright; col[i1 * 3 + 1] = bright; col[i1 * 3 + 2] = bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Builds one sculpted hemisphere of the moon with baked directional lunar shading, mare craters, and seam glow. */
function buildLunarShellGeo(side: -1 | 1, radius: number): THREE.BufferGeometry {
  const phiStart = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
  const geo = new THREE.SphereGeometry(radius, 22, 16, phiStart, Math.PI);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const col = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;

    // Deterministic jagged fracture modulation + faceted lunar relief
    const ridge = Math.sin(ny * 7.2 + nz * 4.8) * 0.45 + Math.cos(nx * 6.5 - ny * 5.1) * 0.35;
    const crater = Math.sin(nx * 3.1 + 1.2) * Math.cos(ny * 3.4 - 0.7) * Math.sin(nz * 2.9 + 0.4);
    const rMul = 1 + ridge * 0.025 - Math.max(0, crater) * 0.04;

    x *= rMul; y *= rMul; z *= rMul;
    // Keep the split plane crisp with slight deterministic tectonic jag
    if (Math.abs(nx) < 0.06) {
      x = side * (0.4 + Math.abs(Math.sin(ny * 11.0 + nz * 6.5)) * 1.4);
    }
    pos.setXYZ(i, x, y, z);

    // Baked lunar shading: silver-lavender sunlit face, bruised obsidian craters, molten seam rim
    const sunDot = clamp(nz * 0.65 + ny * 0.42 - nx * 0.25 * side, -1, 1);
    const lit = 0.45 + 0.55 * smoothstep(-0.35, 0.85, sunDot);
    const mare = 1 - smoothstep(0.15, 0.65, crater) * 0.42;
    const seamGlow = smoothstep(0.24, 0.0, Math.abs(nx));

    const r = (0.34 * lit * mare + 0.92 * seamGlow * 1.35) * 1.2;
    const g = (0.33 * lit * mare + 0.16 * seamGlow) * 1.15;
    const b = (0.46 * lit * mare + 0.48 * seamGlow * 1.2) * 1.25;
    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pos.needsUpdate = true;
  return geo;
}

export class DomainShift {
  readonly root = new THREE.Group();
  phase: DomainPhase = 'idle';
  cutsceneT = 0;
  intensity = 0;
  splitAmt = 0;
  letterbox = 0;
  flash = 0;
  sourceId: string | number | null = null;
  readonly triggeredIds = new Set<string | number>();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly moonPivot = new THREE.Group();
  private readonly moonGroup = new THREE.Group();
  private readonly leftHalf = new THREE.Group();
  private readonly rightHalf = new THREE.Group();
  private readonly ringA = new THREE.Group();
  private readonly ringB = new THREE.Group();
  private readonly cleaveGroup = new THREE.Group();
  private readonly cleaveBlade: THREE.Mesh;
  private readonly cleaveTrail: THREE.Mesh;
  private readonly shockA: THREE.Mesh;
  private readonly shockB: THREE.Mesh;
  private readonly riftBeam: THREE.Mesh;
  private readonly riftCore: THREE.Mesh;
  private readonly auraHalo: THREE.Mesh;
  private readonly monolithRoot = new THREE.Group();
  private readonly monoliths: MonolithSpec[] = [];
  private readonly emberMesh: THREE.InstancedMesh;
  private readonly embers: EmberSpec[] = [];
  private readonly debris: DebrisSpec[] = [];

  // Materials whose opacity/HDR brightness animate per frame
  private readonly moonShellMat: THREE.MeshBasicMaterial;
  private readonly craterMat: THREE.MeshBasicMaterial;
  private readonly fractureMat: THREE.MeshBasicMaterial;
  private readonly fractureCoreMat: THREE.MeshBasicMaterial;
  private readonly ringAMat: THREE.MeshBasicMaterial;
  private readonly ringBMat: THREE.MeshBasicMaterial;
  private readonly cleaveBladeMat: THREE.MeshBasicMaterial;
  private readonly cleaveTrailMat: THREE.MeshBasicMaterial;
  private readonly shockAMat: THREE.MeshBasicMaterial;
  private readonly shockBMat: THREE.MeshBasicMaterial;
  private readonly riftBeamMat: THREE.MeshBasicMaterial;
  private readonly riftCoreMat: THREE.MeshBasicMaterial;
  private readonly auraHaloMat: THREE.MeshBasicMaterial;
  private readonly monolithMat: THREE.MeshBasicMaterial;
  private readonly runeMat: THREE.MeshBasicMaterial;
  private readonly emberMat: THREE.MeshBasicMaterial;
  private readonly debrisMat: THREE.MeshBasicMaterial;

  private origin = { x: 0, y: 0, z: 0 };
  private facingYaw = 0;
  private cleavePlayed = false;
  private dissolveT = 0;
  private dissolveStartIntensity = 1;
  private dissolveStartSplit = 1;
  private activeT = 0;
  private maxActiveSec: number | null = null;
  private disposed = false;

  // Scratch math objects for zero per-frame allocations
  private readonly tmpM = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.frustumCulled = false;
    this.root.visible = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // ---- Shared HDR materials ----
    this.moonShellMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1 }));
    this.craterMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.craterMat.color.setRGB(0.16, 0.14, 0.24);

    // Blazing HDR molten crimson-violet fracture inner face
    this.fractureMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    this.fractureMat.color.setRGB(3.6, 0.35, 0.85);

    this.fractureCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    this.fractureCoreMat.color.setRGB(5.4, 1.45, 2.25);

    this.ringAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ringAMat.color.setRGB(2.4, 1.85, 3.6);

    this.ringBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ringBMat.color.setRGB(3.2, 0.55, 1.95);

    this.cleaveBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.cleaveBladeMat.color.setRGB(6.0, 1.4, 2.2);

    this.cleaveTrailMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.cleaveTrailMat.color.setRGB(3.8, 0.32, 1.45);

    this.shockAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.shockAMat.color.setRGB(5.6, 1.3, 2.1);

    this.shockBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.shockBMat.color.setRGB(3.2, 0.45, 2.5);

    this.riftBeamMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.riftBeamMat.color.setRGB(2.8, 0.28, 1.35);

    this.riftCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.riftCoreMat.color.setRGB(5.5, 1.65, 2.85);

    this.auraHaloMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.auraHaloMat.color.setRGB(1.85, 0.22, 0.92);

    this.monolithMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.monolithMat.color.setRGB(0.06, 0.04, 0.11);

    this.runeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.runeMat.color.setRGB(3.4, 0.36, 1.35);

    this.emberMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.emberMat.color.setRGB(1, 1, 1);

    this.debrisMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.debrisMat.color.setRGB(2.4, 0.38, 0.92);

    // ---- 1. Colossal 3D Sculpted Split Moon ----
    this.moonGroup.position.set(0, Math.sin(MOON_ELEV) * MOON_DIST, -Math.cos(MOON_ELEV) * MOON_DIST);
    this.moonGroup.rotation.set(MOON_ELEV, 0, CLEAVE_TILT, 'XYZ');

    const leftShellGeo = trackGeo(buildLunarShellGeo(-1, MOON_R));
    const rightShellGeo = trackGeo(buildLunarShellGeo(1, MOON_R));
    const fractureCapGeo = trackGeo(new THREE.CircleGeometry(MOON_R * 0.985, 20));
    const fractureCoreGeo = trackGeo(new THREE.CircleGeometry(MOON_R * 0.58, 16));
    const craterBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const seamToothGeo = trackGeo(new THREE.BoxGeometry(2.6, 5.8, 3.2));

    const populateHalf = (half: THREE.Group, shellGeo: THREE.BufferGeometry, side: -1 | 1): void => {
      half.add(new THREE.Mesh(shellGeo, this.moonShellMat));

      const cap = new THREE.Mesh(fractureCapGeo, this.fractureMat);
      cap.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      cap.position.x = side * 0.35;
      half.add(cap);

      const core = new THREE.Mesh(fractureCoreGeo, this.fractureCoreMat);
      core.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      core.position.x = side * 0.05;
      half.add(core);

      // Sculpted dark lunar crater ridges & plates
      for (let i = 0; i < 6; i++) {
        const seed = side < 0 ? 11 + i * 7 : 53 + i * 7;
        const lat = (hash01(i, 1, seed, 3) - 0.5) * 1.9;
        const lon = (0.25 + hash01(i, 2, seed, 5) * 0.65) * Math.PI * 0.5;
        const clat = Math.cos(lat);
        const cx = side * Math.sin(lon) * clat * (MOON_R - 0.8);
        const cy = Math.sin(lat) * (MOON_R - 0.8);
        const cz = Math.cos(lon) * clat * (MOON_R - 0.8);
        const crater = new THREE.Mesh(craterBoxGeo, this.craterMat);
        const w = 4.2 + hash01(i, 3, seed, 9) * 6.5;
        crater.scale.set(w, w * 0.72, 2.4);
        crater.position.set(cx, cy, cz);
        crater.lookAt(cx * 2, cy * 2, cz * 2);
        half.add(crater);
      }

      // Glowing jagged fracture teeth along the cleaved edge
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6 - 0.5) * Math.PI * 0.82;
        const tooth = new THREE.Mesh(seamToothGeo, this.fractureCoreMat);
        tooth.position.set(side * 0.8, Math.sin(a) * (MOON_R * 0.93), Math.cos(a) * (MOON_R * 0.93));
        tooth.rotation.set(a * 0.4, 0, side * 0.25);
        half.add(tooth);
      }
    };

    populateHalf(this.leftHalf, leftShellGeo, -1);
    populateHalf(this.rightHalf, rightShellGeo, 1);
    this.moonGroup.add(this.leftHalf, this.rightHalf);

    // Fractured lunar debris drifting in the split seam
    const debrisGeo = trackGeo(new THREE.IcosahedronGeometry(2.6, 0));
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const mesh = new THREE.Mesh(debrisGeo, this.debrisMat);
      const sc = 0.55 + hash01(i, 4, 17, 13) * 1.15;
      mesh.scale.set(sc * 0.7, sc * 1.35, sc * 0.85);
      mesh.visible = false;
      this.moonGroup.add(mesh);
      this.debris.push({
        mesh,
        side,
        baseY: (hash01(i, 1, 19, 7) - 0.5) * MOON_R * 1.65,
        baseZ: (hash01(i, 2, 23, 11) - 0.5) * MOON_R * 0.7,
        driftX: 3.5 + hash01(i, 3, 29, 17) * 13,
        driftY: (hash01(i, 5, 31, 19) - 0.5) * 14,
        spinX: (hash01(i, 6, 37, 23) - 0.5) * 1.8,
        spinY: (hash01(i, 7, 41, 29) - 0.5) * 1.8,
        phase: hash01(i, 8, 43, 31) * Math.PI * 2,
      });
    }

    // Concentric Rotating Celestial Astrolabe Rings
    const ringAGeo = trackGeo(new THREE.TorusGeometry(MOON_R * 1.46, 0.95, 8, 64));
    const ringBGeo = trackGeo(new THREE.TorusGeometry(MOON_R * 1.82, 0.72, 8, 72));
    const pipGeo = trackGeo(new THREE.BoxGeometry(2.4, 5.2, 1.4));

    this.ringA.add(new THREE.Mesh(ringAGeo, this.ringAMat));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, this.ringAMat);
      pip.position.set(Math.cos(a) * MOON_R * 1.46, Math.sin(a) * MOON_R * 1.46, 0);
      pip.rotation.z = a + Math.PI * 0.5;
      this.ringA.add(pip);
    }

    this.ringB.add(new THREE.Mesh(ringBGeo, this.ringBMat));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, this.ringBMat);
      pip.scale.set(0.85, 0.75, 0.85);
      pip.position.set(Math.cos(a) * MOON_R * 1.82, Math.sin(a) * MOON_R * 1.82, 0);
      pip.rotation.z = a + Math.PI * 0.5;
      this.ringB.add(pip);
    }
    this.moonGroup.add(this.ringA, this.ringB);

    // Distant eclipse aura ring behind the moon
    const auraGeo = trackGeo(new THREE.RingGeometry(MOON_R * 1.05, MOON_R * 2.55, 48));
    this.auraHalo = new THREE.Mesh(auraGeo, this.auraHaloMat);
    this.auraHalo.position.set(0, 0, -28);
    this.moonGroup.add(this.auraHalo);

    // ---- 3a. Persistent Astral Rift Tear between the split moon halves ----
    const riftBeamGeo = trackGeo(buildRiftSpindleGeo(24, MOON_R * 4.4));
    const riftCoreGeo = trackGeo(buildRiftSpindleGeo(7.5, MOON_R * 4.1));
    this.riftBeam = new THREE.Mesh(riftBeamGeo, this.riftBeamMat);
    this.riftCore = new THREE.Mesh(riftCoreGeo, this.riftCoreMat);
    this.riftCore.position.z = 1.5;
    this.riftBeam.visible = false;
    this.riftCore.visible = false;
    this.moonGroup.add(this.riftBeam, this.riftCore);

    // ---- 2. Colossal 3D Horizon Cleave Slash Blade & Shockwave Rings ----
    this.cleaveGroup.position.copy(this.moonGroup.position);
    this.cleaveGroup.rotation.copy(this.moonGroup.rotation);

    const bladeGeo = trackGeo(buildCleaveBladeGeo(145, 168, Math.PI * 0.88, 36));
    const trailGeo = trackGeo(buildCleaveBladeGeo(128, 162, Math.PI * 0.96, 36));
    this.cleaveBlade = new THREE.Mesh(bladeGeo, this.cleaveBladeMat);
    this.cleaveTrail = new THREE.Mesh(trailGeo, this.cleaveTrailMat);
    // Align crescent sweep along the moon's local vertical cleave line (X = 0)
    this.cleaveBlade.rotation.z = Math.PI * 0.5;
    this.cleaveTrail.rotation.z = Math.PI * 0.5;
    this.cleaveBlade.position.z = 26;
    this.cleaveTrail.position.z = 22;

    const shockGeoA = trackGeo(new THREE.RingGeometry(0.84, 1.0, 56));
    const shockGeoB = trackGeo(new THREE.RingGeometry(0.88, 1.0, 56));
    this.shockA = new THREE.Mesh(shockGeoA, this.shockAMat);
    this.shockB = new THREE.Mesh(shockGeoB, this.shockBMat);
    this.shockA.position.z = 16;
    this.shockB.position.z = 12;
    this.shockB.rotation.set(0.32, -0.24, 0);

    this.cleaveGroup.add(this.cleaveTrail, this.cleaveBlade, this.shockA, this.shockB);
    this.cleaveGroup.visible = false;

    this.moonPivot.add(this.moonGroup, this.cleaveGroup);
    this.root.add(this.moonPivot);

    // ---- 3b. 18 Floating Obsidian Domain Monoliths circling the horizon ----
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(2.3, 4.1, 1, 6));
    const capGeo = trackGeo(new THREE.OctahedronGeometry(3.0, 0));
    const bandGeo = trackGeo(new THREE.CylinderGeometry(3.45, 3.65, 1.5, 6));

    for (let i = 0; i < MONOLITH_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / MONOLITH_COUNT) * Math.PI * 2 + (hash01(i, 1, 71, 3) - 0.5) * 0.16;
      const radius = 115 + hash01(i, 2, 73, 5) * 45;
      const height = 24 + hash01(i, 3, 79, 7) * 26;

      const spire = new THREE.Mesh(pillarGeo, this.monolithMat);
      spire.scale.set(1, height, 1);
      g.add(spire);

      const bandLow = new THREE.Mesh(bandGeo, this.runeMat);
      bandLow.position.y = -height * 0.14;
      const bandHigh = new THREE.Mesh(bandGeo, this.runeMat);
      bandHigh.scale.set(0.82, 0.9, 0.82);
      bandHigh.position.y = height * 0.24;
      g.add(bandLow, bandHigh);

      const cap = new THREE.Mesh(capGeo, this.runeMat);
      cap.position.y = height * 0.5 + 4.4;
      g.add(cap);

      g.rotation.z = (hash01(i, 4, 83, 11) - 0.5) * 0.14;
      this.monolithRoot.add(g);
      this.monoliths.push({
        group: g,
        cap,
        angle,
        radius,
        baseY: -12 + hash01(i, 5, 89, 13) * 20,
        bobAmp: 1.6 + hash01(i, 6, 97, 17) * 2.4,
        bobFreq: 0.45 + hash01(i, 7, 101, 19) * 0.45,
        phase: hash01(i, 8, 103, 23) * Math.PI * 2,
        riseDelay: hash01(i, 9, 107, 29) * 0.65,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.012 + hash01(i, 10, 109, 31) * 0.014),
      });
    }
    this.root.add(this.monolithRoot);

    // ---- 3c. 72 Rising Glowing Astral Embers ----
    const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    this.emberMesh = new THREE.InstancedMesh(emberGeo, this.emberMat, EMBER_COUNT);
    this.emberMesh.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < EMBER_COUNT; i++) {
      const warm = hash01(i, 1, 131, 7) > 0.45;
      if (warm) c.setRGB(3.6, 0.55, 1.55);
      else c.setRGB(2.4, 1.45, 3.8);
      this.emberMesh.setColorAt(i, c);
      this.embers.push({
        angle: hash01(i, 2, 137, 11) * Math.PI * 2,
        radius: 18 + hash01(i, 3, 139, 13) * 76,
        yOff: hash01(i, 4, 149, 17) * 92,
        riseSpeed: 3.8 + hash01(i, 5, 151, 19) * 7.2,
        orbitSpeed: (hash01(i, 6, 157, 23) - 0.5) * 0.24,
        scale: 0.55 + hash01(i, 7, 163, 29) * 0.95,
        spinSpeed: 1.2 + hash01(i, 8, 167, 31) * 2.4,
        phase: hash01(i, 9, 173, 37) * Math.PI * 2,
      });
    }
    if (this.emberMesh.instanceColor) this.emberMesh.instanceColor.needsUpdate = true;
    this.root.add(this.emberMesh);

    this.root.traverse((obj) => { obj.frustumCulled = false; });
    this.scene.add(this.root);
  }

  trigger(
    origin: { x: number; y: number; z: number },
    facingYaw: number,
    sourceId: string | number,
    audio?: DomainAudio,
    maxActiveSec?: number,
  ): boolean {
    if (this.disposed) return false;
    if (this.phase === 'cutscene' || this.phase === 'active') return false;
    if (typeof sourceId === 'number' && this.triggeredIds.has(sourceId)) return false;

    this.phase = 'cutscene';
    this.cutsceneT = 0;
    this.dissolveT = 0;
    this.activeT = 0;
    this.cleavePlayed = false;
    this.intensity = 0;
    this.splitAmt = 0;
    this.letterbox = 0;
    this.flash = 0;
    this.origin.x = origin.x;
    this.origin.y = origin.y;
    this.origin.z = origin.z;
    this.facingYaw = facingYaw;
    this.sourceId = sourceId;
    this.maxActiveSec = maxActiveSec ?? null;
    if (typeof sourceId === 'number') this.triggeredIds.add(sourceId);

    this.root.visible = true;
    audio?.play('moon_charge', 0.95, 1);
    return true;
  }

  endDomain(audio?: DomainAudio): void {
    if (this.phase !== 'active' && this.phase !== 'cutscene') return;
    this.phase = 'dissolving';
    this.dissolveT = 0;
    this.dissolveStartIntensity = this.intensity;
    this.dissolveStartSplit = this.splitAmt;
    this.letterbox = 0;
    this.flash = 0;
    audio?.play('domain_shatter', 0.9, 1);
  }

  update(
    dt: number,
    time: number,
    camPos: { x: number; y: number; z: number },
    activeBoss: DomainBoss | null,
    audio?: DomainAudio,
  ): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    // Auto-trigger when a live boss drops to <= 55% HP
    if (
      this.phase === 'idle' &&
      activeBoss &&
      activeBoss.hp > 0 &&
      activeBoss.maxHp >= AUTO_BOSS_MAX_HP &&
      activeBoss.hp / activeBoss.maxHp <= AUTO_BOSS_HP_RATIO &&
      !this.triggeredIds.has(activeBoss.id)
    ) {
      const yaw = Math.atan2(-(activeBoss.x - camPos.x), -(activeBoss.z - camPos.z));
      this.trigger({ x: activeBoss.x, y: activeBoss.y, z: activeBoss.z }, yaw, activeBoss.id, audio);
    }

    if (this.phase === 'idle') {
      if (this.root.visible) this.root.visible = false;
      this.intensity = 0;
      this.splitAmt = 0;
      this.letterbox = 0;
      this.flash = 0;
      return;
    }

    if (this.phase === 'cutscene') {
      this.cutsceneT += step;
      const t = this.cutsceneT;

      if (!this.cleavePlayed && t >= CLEAVE_IMPACT) {
        this.cleavePlayed = true;
        audio?.play('moon_cleave', 1.0, 1);
      }

      // Smooth atmosphere ramp + dramatic snap at cleave impact
      const preDark = smoothstep(0, 1.6, t) * 0.54 + smoothstep(1.6, CLEAVE_IMPACT, t) * 0.18;
      const postDark = smoothstep(CLEAVE_IMPACT, 3.35, t) * 0.28;
      this.intensity = clamp(preDark + postDark, 0, 1);

      // Moon split separation after cleave impact
      if (t >= CLEAVE_IMPACT) {
        const u = clamp((t - CLEAVE_IMPACT) / 2.25, 0, 1);
        this.splitAmt = 1 - Math.pow(1 - u, 3);
      } else {
        this.splitAmt = 0;
      }

      // Hit-stop flash spike at cleave impact
      if (t >= CLEAVE_START && t < CLEAVE_IMPACT) {
        this.flash = smoothstep(CLEAVE_START, CLEAVE_IMPACT, t) * 0.35;
      } else if (t >= CLEAVE_IMPACT && t < 3.05) {
        this.flash = Math.exp(-(t - CLEAVE_IMPACT) * 6.0);
      } else {
        this.flash = 0;
      }

      // Smooth cinema letterbox bars (0..0.115)
      if (t < 0.55) this.letterbox = 0.115 * smoothstep(0, 0.55, t);
      else if (t <= 4.55) this.letterbox = 0.115;
      else this.letterbox = 0.115 * (1 - smoothstep(4.55, CUTSCENE_DUR, t));

      if (t >= CUTSCENE_DUR) {
        this.phase = 'active';
        this.cutsceneT = CUTSCENE_DUR;
        this.intensity = 1;
        this.splitAmt = 1;
        this.letterbox = 0;
        this.flash = 0;
        this.activeT = 0;
      }
    } else if (this.phase === 'active') {
      this.activeT += step;
      this.intensity = 1;
      this.splitAmt = 1;
      this.letterbox = 0;
      this.flash = 0;

      if (typeof this.sourceId === 'number') {
        if (!activeBoss || activeBoss.id !== this.sourceId || activeBoss.hp <= 0) {
          this.endDomain(audio);
        }
      } else if (this.maxActiveSec !== null && this.activeT >= this.maxActiveSec) {
        this.endDomain(audio);
      }
    } else if (this.phase === 'dissolving') {
      this.dissolveT += step;
      const p = clamp(this.dissolveT / DISSOLVE_DUR, 0, 1);
      const remain = 1 - smoothstep(0, 1, p);
      this.intensity = this.dissolveStartIntensity * remain;
      this.splitAmt = this.dissolveStartSplit * remain;
      this.letterbox = 0;
      this.flash = 0;
      if (p >= 1) {
        this.phase = 'idle';
        this.intensity = 0;
        this.splitAmt = 0;
        this.sourceId = null;
        this.root.visible = false;
        return;
      }
    }

    this.updateVisuals(time, camPos);
  }

  private updateVisuals(time: number, camPos: { x: number; y: number; z: number }): void {
    this.root.visible = true;
    this.root.position.set(camPos.x, camPos.y, camPos.z);
    this.moonPivot.rotation.y = this.facingYaw;

    const visAlpha = this.phase === 'cutscene'
      ? smoothstep(0, 0.95, this.cutsceneT)
      : this.phase === 'dissolving'
        ? this.intensity
        : 1;

    const dissolveP = this.phase === 'dissolving' ? clamp(this.dissolveT / DISSOLVE_DUR, 0, 1) : 0;

    // Moon scale-in during cutscene arrival, gentle scale-down during dissolve
    const moonScale = this.phase === 'cutscene'
      ? lerp(0.58, 1.0, smoothstep(0, 1.45, this.cutsceneT)) + this.flash * 0.04
      : lerp(1.0, 0.72, dissolveP);
    this.moonGroup.scale.setScalar(moonScale);

    // Split halves drift apart along local X + subtle eternal orbital bobbing
    const split = this.splitAmt;
    const bobL = Math.sin(time * 0.65) * 1.45 * split;
    const bobR = Math.sin(time * 0.65 + Math.PI) * 1.45 * split;
    const sep = split * 18.5 + dissolveP * 24;
    this.leftHalf.position.set(-sep, bobL, Math.sin(time * 0.42) * 1.1 * split);
    this.rightHalf.position.set(sep, bobR, -Math.sin(time * 0.42) * 1.1 * split);
    this.leftHalf.rotation.set(0, -split * 0.14, split * 0.11);
    this.rightHalf.rotation.set(0, split * 0.14, -split * 0.11);

    this.moonShellMat.opacity = visAlpha;
    this.craterMat.opacity = visAlpha;
    this.fractureMat.opacity = visAlpha * (0.25 + 0.75 * smoothstep(0.0, 0.25, split + (this.phase === 'cutscene' && this.cutsceneT > 1.8 ? 0.5 : 0)));
    this.fractureCoreMat.opacity = visAlpha * (0.35 + 0.65 * Math.min(1, split * 1.3 + this.flash));

    // Fractured lunar debris peeling out along the split seam
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      if (split > 0.02) {
        d.mesh.visible = true;
        const spread = split * (1 + dissolveP * 1.5);
        d.mesh.position.set(
          d.side * d.driftX * spread + Math.sin(time * 0.9 + d.phase) * 1.2,
          d.baseY + d.driftY * spread + Math.cos(time * 0.75 + d.phase) * 1.6,
          d.baseZ + Math.sin(time * 0.5 + d.phase) * 2.2,
        );
        d.mesh.rotation.set(time * d.spinX + d.phase, time * d.spinY, d.phase);
      } else {
        d.mesh.visible = false;
      }
    }
    this.debrisMat.opacity = visAlpha * smoothstep(0.02, 0.35, split);

    // Concentric rotating Celestial Astrolabe Rings: accelerate during charge-up, fracture/tilt after cleave
    const chargeBoost = this.phase === 'cutscene' && this.cutsceneT < CLEAVE_IMPACT
      ? 1 + smoothstep(0.4, CLEAVE_IMPACT, this.cutsceneT) * 5.2
      : 1;
    const ringSpin = time * (0.45 * chargeBoost);
    const fractureTilt = split * 0.42;
    this.ringA.rotation.set(0.32 + fractureTilt, -0.22 + split * 0.28, ringSpin);
    this.ringB.rotation.set(-0.48 - fractureTilt * 0.9, 0.36 - split * 0.34, -ringSpin * 0.72);
    const ringTight = this.phase === 'cutscene' && this.cutsceneT < CLEAVE_IMPACT
      ? lerp(1.18, 0.92, smoothstep(0.8, CLEAVE_IMPACT, this.cutsceneT))
      : 1 + split * 0.12 + dissolveP * 0.35;
    this.ringA.scale.setScalar(ringTight);
    this.ringB.scale.setScalar(ringTight * 1.02);
    this.ringAMat.opacity = visAlpha * 0.85;
    this.ringBMat.opacity = visAlpha * 0.78;

    // Eclipse aura halo behind the moon
    this.auraHalo.rotation.z = time * 0.08;
    const haloPulse = 1 + Math.sin(time * 1.8) * 0.04 + this.flash * 0.22;
    this.auraHalo.scale.setScalar(haloPulse);
    this.auraHaloMat.opacity = visAlpha * (0.28 + 0.36 * this.intensity + this.flash * 0.4);

    // Persistent Astral Rift Tear between the halves
    const riftVis = split > 0.01 && visAlpha > 0.01;
    this.riftBeam.visible = riftVis;
    this.riftCore.visible = riftVis;
    if (riftVis) {
      const shimmer = 0.88 + Math.sin(time * 5.2) * 0.12;
      const beamW = (0.35 + 0.85 * split) * shimmer;
      const coreW = (0.4 + 0.7 * split) * (0.9 + Math.cos(time * 7.4) * 0.1);
      this.riftBeam.scale.set(beamW, 0.55 + 0.45 * split, 1);
      this.riftCore.scale.set(coreW, 0.5 + 0.5 * split, 1);
      this.riftBeamMat.opacity = visAlpha * smoothstep(0, 0.25, split) * 0.72;
      this.riftCoreMat.opacity = visAlpha * smoothstep(0, 0.2, split) * 0.95;
    }

    // Colossal 3D Horizon Cleave Slash Blade (2.20s -> 2.80s) & Dual Shockwave Rings (2.25s -> 3.85s)
    const showCleave = this.phase === 'cutscene' && this.cutsceneT >= CLEAVE_START && this.cutsceneT <= 3.95;
    this.cleaveGroup.visible = showCleave;
    if (showCleave) {
      const t = this.cutsceneT;
      if (t <= CLEAVE_END) {
        const u = clamp((t - CLEAVE_START) / (CLEAVE_END - CLEAVE_START), 0, 1);
        const sweep = 1 - Math.pow(1 - u, 3);
        const fade = u < 0.15 ? smoothstep(0, 0.15, u) : Math.pow(1 - (u - 0.15) / 0.85, 1.6);
        this.cleaveBlade.visible = true;
        this.cleaveTrail.visible = true;
        // Sweep vertically/diagonally down across the moon face
        this.cleaveBlade.position.y = lerp(115, -105, sweep);
        this.cleaveTrail.position.y = lerp(130, -88, Math.max(0, sweep - 0.06));
        this.cleaveBlade.scale.set(1.0 + sweep * 0.25, 0.85 + Math.sin(u * Math.PI) * 0.35, 1);
        this.cleaveTrail.scale.set(1.05 + sweep * 0.3, 0.9 + Math.sin(u * Math.PI) * 0.4, 1);
        this.cleaveBladeMat.opacity = fade;
        this.cleaveTrailMat.opacity = fade * 0.72;
      } else {
        this.cleaveBlade.visible = false;
        this.cleaveTrail.visible = false;
      }

      if (t >= CLEAVE_IMPACT) {
        const uA = clamp((t - CLEAVE_IMPACT) / 1.25, 0, 1);
        const eA = 1 - Math.pow(1 - uA, 3);
        this.shockA.visible = uA < 1;
        this.shockA.scale.setScalar(lerp(12, 265, eA));
        this.shockAMat.opacity = Math.pow(1 - uA, 1.7) * 0.95;

        const uB = clamp((t - CLEAVE_IMPACT) / 1.65, 0, 1);
        const eB = 1 - Math.pow(1 - uB, 2.6);
        this.shockB.visible = uB < 1;
        this.shockB.scale.setScalar(lerp(8, 310, eB));
        this.shockB.rotation.z = time * 0.8;
        this.shockBMat.opacity = Math.pow(1 - uB, 1.6) * 0.72;
      } else {
        this.shockA.visible = false;
        this.shockB.visible = false;
      }
    }

    // 18 Floating Obsidian Domain Monoliths rising around the arena horizon
    this.monolithMat.opacity = visAlpha;
    this.runeMat.opacity = visAlpha * (0.72 + 0.28 * Math.sin(time * 2.6));
    for (let i = 0; i < this.monoliths.length; i++) {
      const m = this.monoliths[i];
      let rise = 1;
      if (this.phase === 'cutscene') {
        rise = smoothstep(1.35 + m.riseDelay, 3.85 + m.riseDelay, this.cutsceneT);
      } else if (this.phase === 'dissolving') {
        rise = 1 - smoothstep(0, 1, dissolveP);
      }
      const a = m.angle + time * m.orbitSpeed;
      const bob = Math.sin(time * m.bobFreq + m.phase) * m.bobAmp * rise;
      const y = lerp(-86, m.baseY, rise) + bob;
      m.group.position.set(Math.cos(a) * m.radius, y, Math.sin(a) * m.radius);
      m.group.rotation.y = -a + Math.PI * 0.5;
      m.cap.rotation.y = time * 1.4 + m.phase;
    }

    // 72 Rising Glowing Astral Embers
    const emberAlpha = visAlpha * smoothstep(0.15, 0.85, this.intensity);
    this.emberMesh.visible = emberAlpha > 0.01;
    this.emberMat.opacity = emberAlpha * 0.92;
    if (this.emberMesh.visible) {
      for (let i = 0; i < EMBER_COUNT; i++) {
        const e = this.embers[i];
        const a = e.angle + time * e.orbitSpeed;
        const y = ((e.yOff + time * e.riseSpeed) % 92) - 24;
        const flicker = 0.75 + 0.25 * Math.sin(time * 4.5 + e.phase);
        const s = e.scale * flicker * (0.5 + 0.5 * emberAlpha);
        this.tmpPos.set(Math.cos(a) * e.radius, y, Math.sin(a) * e.radius);
        this.tmpEuler.set(time * e.spinSpeed + e.phase, time * e.spinSpeed * 0.7, e.phase);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.set(s * 0.75, s * 1.55, s * 0.75);
        this.tmpM.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.emberMesh.setMatrixAt(i, this.tmpM);
      }
      this.emberMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Overrides the camera during the 5.4s Sundered Moon cutscene. Returns true while overriding. */
  applyCamera(
    cam: THREE.PerspectiveCamera,
    basePos: { x: number; y: number; z: number },
    baseYaw: number,
    basePitch: number,
    baseFov: number,
  ): boolean {
    if (this.phase !== 'cutscene' || this.cutsceneT >= CUTSCENE_DUR) return false;
    const t = this.cutsceneT;

    // Master blend in (0..1.35s) and smooth return to player view (3.35..5.35s)
    const inBlend = smoothstep(0, 1.35, t);
    const outBlend = smoothstep(3.35, 5.35, t);
    const weight = inBlend * (1 - outBlend);

    // Dramatic low-angle sweeping orbit around basePos facing the moon
    const fx = -Math.sin(this.facingYaw);
    const fz = -Math.cos(this.facingYaw);
    const rx = Math.cos(this.facingYaw);
    const rz = -Math.sin(this.facingYaw);

    const pullback = 4.4 + smoothstep(CLEAVE_IMPACT, 2.85, t) * 3.4;
    const sweepSide = Math.sin(t * 0.85) * 2.1;
    const lowDip = -0.35 + smoothstep(CLEAVE_IMPACT, 3.3, t) * 0.55;

    const cineX = basePos.x - fx * pullback + rx * sweepSide;
    const cineY = basePos.y + lowDip;
    const cineZ = basePos.z - fz * pullback + rz * sweepSide;

    // Target orientation: look skyward toward the 34°-elevated moon
    const orbitYaw = this.facingYaw + Math.sin(t * 0.85) * 0.08;
    const targetPitch = lerp(0.46, 0.53, smoothstep(1.2, CLEAVE_IMPACT, t));

    // Dynamic FOV choreography:
    // 1.6..2.25s tight zoom-in (baseFov - 12),
    // 2.25..2.85s cleave impact punch (baseFov + 14),
    // 2.85..5.4s settles cleanly back to baseFov.
    let cineFov = baseFov;
    if (t < CLEAVE_IMPACT) {
      cineFov = baseFov - 12 * smoothstep(1.55, 2.22, t);
    } else if (t < 2.85) {
      const punch = smoothstep(CLEAVE_IMPACT, 2.33, t);
      const settle = smoothstep(2.38, 2.85, t);
      cineFov = lerp(baseFov - 12, baseFov + 14, punch) - settle * 6;
    } else {
      cineFov = lerp(baseFov + 8, baseFov, smoothstep(2.85, 5.15, t));
    }

    // Crisp damped camera shake on cleave impact (2.25..2.95s)
    let shakePitch = 0;
    let shakeYaw = 0;
    let shakeRoll = 0;
    if (t >= CLEAVE_IMPACT && t < 3.1) {
      const dtImpact = t - CLEAVE_IMPACT;
      const env = Math.exp(-dtImpact * 6.5);
      shakePitch = env * 0.052 * Math.sin(dtImpact * 58);
      shakeYaw = env * 0.046 * Math.cos(dtImpact * 49);
      shakeRoll = env * 0.068 * Math.sin(dtImpact * 43 + 0.7);
    }

    const px = lerp(basePos.x, cineX, weight);
    const py = lerp(basePos.y, cineY, weight);
    const pz = lerp(basePos.z, cineZ, weight);
    const yaw = lerpAngle(baseYaw, orbitYaw, weight) + shakeYaw;
    const pitch = lerp(basePitch, targetPitch, weight) + shakePitch;
    const roll = (-0.045 * Math.sin(t * 0.85) * weight) + shakeRoll;
    const fov = lerp(baseFov, cineFov, Math.max(weight, smoothstep(1.55, 2.35, t) * (1 - outBlend)));

    cam.position.set(px, py, pz);
    cam.rotation.set(pitch, yaw, roll, 'YXZ');
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    return true;
  }

  getAtmosphere(): DomainAtmosphere {
    return {
      intensity: this.intensity,
      letterbox: this.letterbox,
      flash: this.flash,
      bloomBoost: this.intensity * 0.28 + this.flash * 0.35,
      zenith: [0.025, 0.008, 0.065],
      horizon: [0.22, 0.045, 0.14],
      skyLight: [0.18, 0.09, 0.24],
      lightColor: [0.55, 0.24, 0.42],
      aurora: [0.65, 0.14, 0.48],
      tint: [1.06, 0.90, 1.04],
      vignetteBoost: this.intensity * 0.22 + (this.phase === 'cutscene' ? 0.14 : 0),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.visible = false;
    this.scene.remove(this.root);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
