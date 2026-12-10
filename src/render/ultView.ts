// Pooled 3D HDR Weapon Resonance Ultimate VFX & WuWa Liberation Camera Whip:
// Renders all 4 Weapon Ultimates (Judgment Moon-Cross, Starfall Arrow Rain,
// Singularity Collapse, Sovereign Pack Stampede) in linear HDR bloom (`toneMapped: false`)
// with pre-allocated pools and a punchy 0.85s WuWa-style Liberation camera whip.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

export type UltKind = 0 | 1 | 2 | 3;

export interface UltCameraFx {
  letterbox: number;
  flash: number;
  bloomBoost: number;
}

const POOL_PER_KIND = 3;
const STARFALL_LANCES = 18;
const STAMPEDE_BLADES = 4;

const JUDGMENT_DUR = 1.05;
const JUDGMENT_DETONATE = 0.42;
const STARFALL_DUR = 1.35;
const SINGULARITY_DUR = 1.35;
const SINGULARITY_INVERT = 0.72;
const STAMPEDE_DUR = 1.30;
const CAM_WHIP_DUR = 0.85;

interface JudgmentSlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  ribbonsGroup: THREE.Group;
  ribbons: THREE.Group[];
  detonateSphere: THREE.Mesh;
  detonateCore: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  ribbonMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  sphereMat: THREE.MeshBasicMaterial;
  sphereCoreMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  tintR: number;
  tintG: number;
  tintB: number;
}

interface StarfallLance {
  mesh: THREE.Group;
  impactRing: THREE.Mesh;
  impactMat: THREE.MeshBasicMaterial;
  ox: number;
  oz: number;
  delay: number;
  fallDur: number;
  impactDur: number;
}

interface StarfallSlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  runeOuter: THREE.Mesh;
  runeInner: THREE.Mesh;
  runeStar: THREE.Mesh;
  runeOuterMat: THREE.MeshBasicMaterial;
  runeInnerMat: THREE.MeshBasicMaterial;
  lanceOuterMat: THREE.MeshBasicMaterial;
  lanceCoreMat: THREE.MeshBasicMaterial;
  lances: StarfallLance[];
}

interface SingularitySlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  voidSphere: THREE.Mesh;
  accretionGroup: THREE.Group;
  accretionDisc: THREE.Mesh;
  accretionRim: THREE.Mesh;
  collapseRings: THREE.Mesh[];
  supernovaSphere: THREE.Mesh;
  supernovaCorona: THREE.Mesh;
  shockwaveTorus: THREE.Mesh;
  voidMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshBasicMaterial;
  collapseMat: THREE.MeshBasicMaterial;
  supernovaMat: THREE.MeshBasicMaterial;
  coronaMat: THREE.MeshBasicMaterial;
  shockMat: THREE.MeshBasicMaterial;
}

interface StampedeSlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  sigilGroup: THREE.Group;
  sigilOuterMat: THREE.MeshBasicMaterial;
  sigilInnerMat: THREE.MeshBasicMaterial;
  blades: THREE.Group[];
  bladeAuraMat: THREE.MeshBasicMaterial;
  bladeCoreMat: THREE.MeshBasicMaterial;
  baseYaw: number;
}

/** Tapered diamond-ribbon geometry spanning `length` along local X with vertex brightness falloff at tips. */
function buildSlashRibbonGeo(length: number, width: number, archZ: number): THREE.BufferGeometry {
  const segs = 16;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2; // -1..1
    const env = Math.pow(Math.max(0, 1 - s * s), 0.72);
    const x = s * (length * 0.5);
    const hw = width * 0.5 * env;
    const z = Math.cos(s * Math.PI * 0.5) * archZ;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = x;
    pos[i0 * 3 + 1] = -hw;
    pos[i0 * 3 + 2] = z;

    pos[i1 * 3] = x;
    pos[i1 * 3 + 1] = hw;
    pos[i1 * 3 + 2] = z;

    const bright = 0.25 + 0.75 * env;
    col[i0 * 3] = bright;
    col[i0 * 3 + 1] = bright;
    col[i0 * 3 + 2] = bright;
    col[i1 * 3] = bright;
    col[i1 * 3 + 1] = bright;
    col[i1 * 3 + 2] = bright;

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

/** Hexagram star rune geometry lying flat in the XZ plane for Starfall's celestial ground ring. */
function buildHexagramGeo(radius: number, thickness: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let baseVert = 0;

  const addBar = (x0: number, z0: number, x1: number, z1: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (thickness * 0.5);
    const nz = (dx / len) * (thickness * 0.5);
    positions.push(
      x0 + nx, 0, z0 + nz,
      x0 - nx, 0, z0 - nz,
      x1 + nx, 0, z1 + nz,
      x1 - nx, 0, z1 - nz,
    );
    indices.push(baseVert, baseVert + 1, baseVert + 2, baseVert + 1, baseVert + 3, baseVert + 2);
    baseVert += 4;
  };

  for (let tri = 0; tri < 2; tri++) {
    const offset = tri * (Math.PI / 3);
    for (let k = 0; k < 3; k++) {
      const a0 = offset + (k * Math.PI * 2) / 3;
      const a1 = offset + ((k + 1) * Math.PI * 2) / 3;
      addBar(Math.cos(a0) * radius, Math.sin(a0) * radius, Math.cos(a1) * radius, Math.sin(a1) * radius);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

/** Vertical tapered lance streak geometry (`length` along +Y from tip y = 0 up to tail y = length). */
function buildLanceStreakGeo(length: number, radius: number): THREE.BufferGeometry {
  const segs = 6;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = sharp impact tip, 1 = fading upper wake
    const y = u * length;
    const r = u < 0.14
      ? radius * (0.15 + (u / 0.14) * 1.15)
      : radius * 1.3 * Math.pow(1 - (u - 0.14) / 0.86, 0.85);
    const bright = u < 0.2 ? 1.0 : Math.pow(1 - (u - 0.2) / 0.8, 1.25);

    const b = i * ringVerts;
    for (let k = 0; k < ringVerts; k++) {
      const a = (k / ringVerts) * Math.PI * 2;
      const vi = (b + k) * 3;
      pos[vi] = Math.cos(a) * r;
      pos[vi + 1] = y;
      pos[vi + 2] = Math.sin(a) * r;
      col[vi] = bright;
      col[vi + 1] = bright;
      col[vi + 2] = bright;
    }

    if (i < segs) {
      const nb = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Swept crescent astral spirit blade geometry pointing forward along local -Z with tapered wake. */
function buildAstralBladeGeo(length: number, width: number): THREE.BufferGeometry {
  const segs = 12;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = trailing tail (+Z), 1 = razor nose (-Z)
    const z = lerp(length * 0.55, -length * 0.45, u);
    const curveX = Math.sin(u * Math.PI) * 0.34;
    const w = width * Math.pow(Math.sin(u * Math.PI), 0.58) * (0.45 + 0.55 * u);
    const bright = 0.22 + 0.78 * Math.pow(u, 0.75);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = curveX - w * 0.35;
    pos[i0 * 3 + 1] = -w * 0.45;
    pos[i0 * 3 + 2] = z;

    pos[i1 * 3] = curveX + w * 0.65;
    pos[i1 * 3 + 1] = w * 0.55;
    pos[i1 * 3 + 2] = z;

    col[i0 * 3] = 0.48 * bright;
    col[i0 * 3 + 1] = 0.75 * bright;
    col[i0 * 3 + 2] = 0.52 * bright;
    col[i1 * 3] = 1.0 * bright;
    col[i1 * 3 + 1] = 1.0 * bright;
    col[i1 * 3 + 2] = 0.92 * bright;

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

/** Radial crown-spire geometry for Sovereign Pack Stampede's ground sigil. */
function buildCrownProngsGeo(innerR: number, outerR: number, count: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const da = 0.14;
    const b = i * 3;
    pos.push(
      Math.cos(a - da) * innerR, 0, Math.sin(a - da) * innerR,
      Math.cos(a + da) * innerR, 0, Math.sin(a + da) * innerR,
      Math.cos(a) * outerR, 0.08, Math.sin(a) * outerR,
    );
    idx.push(b, b + 1, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

export class UltView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly judgments: JudgmentSlot[] = [];
  private readonly starfalls: StarfallSlot[] = [];
  private readonly singularities: SingularitySlot[] = [];
  private readonly stampedes: StampedeSlot[] = [];

  private readonly tmpColor = new THREE.Color();

  // 0.85s WuWa Liberation Camera Whip state
  private camT = 0;
  private camApplying = false;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // Shared geometries across pools
    const slashOuterGeo = trackGeo(buildSlashRibbonGeo(11.0, 0.92, 0.36));
    const slashCoreGeo = trackGeo(buildSlashRibbonGeo(10.6, 0.30, 0.38));
    const unitSphereGeo = trackGeo(new THREE.SphereGeometry(1.0, 20, 16));
    const unitTorusGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.085, 8, 40));

    const runeOuterGeo = trackGeo(new THREE.TorusGeometry(6.5, 0.14, 8, 48));
    const runeInnerGeo = trackGeo(new THREE.TorusGeometry(4.6, 0.095, 8, 40));
    const runeStarGeo = trackGeo(buildHexagramGeo(6.35, 0.18));
    const lanceOuterGeo = trackGeo(buildLanceStreakGeo(9.0, 0.24));
    const lanceCoreGeo = trackGeo(buildLanceStreakGeo(8.6, 0.095));
    const impactRingGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.09, 6, 24));

    const voidSphereGeo = trackGeo(new THREE.SphereGeometry(1.6, 20, 16));
    const accretionDiscGeo = trackGeo(new THREE.RingGeometry(1.72, 4.35, 44));
    const accretionRimGeo = trackGeo(new THREE.TorusGeometry(1.75, 0.13, 8, 40));
    const collapseRingGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.075, 8, 36));
    const shockTorusGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.11, 10, 44));

    const sigilOuterGeo = trackGeo(new THREE.TorusGeometry(4.8, 0.13, 8, 44));
    const sigilInnerGeo = trackGeo(new THREE.TorusGeometry(3.0, 0.095, 8, 36));
    const crownProngsGeo = trackGeo(buildCrownProngsGeo(3.05, 5.25, 8));
    const astralAuraGeo = trackGeo(buildAstralBladeGeo(3.4, 0.92));
    const astralCoreGeo = trackGeo(buildAstralBladeGeo(3.15, 0.34));

    // ---- Pool 0: Judgment (Horizon Sever / Judgment Moon-Cross) ----
    const ribbonAngles: ReadonlyArray<readonly [number, number, number]> = [
      [0.14, -0.34, 0.64],
      [-0.12, 0.34, -0.64],
      [0.22, 0.0, 0.06],
    ];
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const ribbonsGroup = new THREE.Group();

      const ribbonMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const coreMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const sphereMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const sphereCoreMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const ringMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));

      const ribbons: THREE.Group[] = [];
      for (let k = 0; k < 3; k++) {
        const r = new THREE.Group();
        const [rx, ry, rz] = ribbonAngles[k];
        r.rotation.set(rx, ry, rz);
        const outer = new THREE.Mesh(slashOuterGeo, ribbonMat);
        const core = new THREE.Mesh(slashCoreGeo, coreMat);
        core.position.z = 0.02;
        r.add(outer, core);
        ribbonsGroup.add(r);
        ribbons.push(r);
      }

      const detonateSphere = new THREE.Mesh(unitSphereGeo, sphereMat);
      const detonateCore = new THREE.Mesh(unitSphereGeo, sphereCoreMat);
      const ringA = new THREE.Mesh(unitTorusGeo, ringMat);
      const ringB = new THREE.Mesh(unitTorusGeo, ringMat);
      ringA.rotation.set(Math.PI * 0.5 + 0.58, 0.3, 0);
      ringB.rotation.set(Math.PI * 0.5 - 0.58, -0.3, 0);

      detonateSphere.visible = false;
      detonateCore.visible = false;
      ringA.visible = false;
      ringB.visible = false;

      group.add(ribbonsGroup, detonateSphere, detonateCore, ringA, ringB);
      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.judgments.push({
        active: false,
        age: 0,
        dur: JUDGMENT_DUR,
        group,
        ribbonsGroup,
        ribbons,
        detonateSphere,
        detonateCore,
        ringA,
        ringB,
        ribbonMat,
        coreMat,
        sphereMat,
        sphereCoreMat,
        ringMat,
        tintR: 1,
        tintG: 0.4,
        tintB: 0.5,
      });
    }

    // ---- Pool 1: Starfall (Starfall Arrow Rain) ----
    const GOLDEN_ANGLE = 2.399963229728653;
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const runeOuterMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const runeInnerMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const lanceOuterMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const lanceCoreMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));

      const runeOuter = new THREE.Mesh(runeOuterGeo, runeOuterMat);
      runeOuter.rotation.x = Math.PI * 0.5;
      runeOuter.position.y = 0.14;

      const runeInner = new THREE.Mesh(runeInnerGeo, runeInnerMat);
      runeInner.rotation.x = Math.PI * 0.5;
      runeInner.position.y = 0.18;

      const runeStar = new THREE.Mesh(runeStarGeo, runeInnerMat);
      runeStar.position.y = 0.16;

      group.add(runeOuter, runeInner, runeStar);

      const lances: StarfallLance[] = [];
      for (let k = 0; k < STARFALL_LANCES; k++) {
        const frac = (k + 0.5) / STARFALL_LANCES;
        const r = Math.sqrt(frac) * 5.85;
        const ang = k * GOLDEN_ANGLE + i * 0.7;
        const ox = Math.cos(ang) * r;
        const oz = Math.sin(ang) * r;

        const lanceGroup = new THREE.Group();
        lanceGroup.visible = false;
        lanceGroup.add(new THREE.Mesh(lanceOuterGeo, lanceOuterMat));
        lanceGroup.add(new THREE.Mesh(lanceCoreGeo, lanceCoreMat));
        group.add(lanceGroup);

        const impactMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        const impactRing = new THREE.Mesh(impactRingGeo, impactMat);
        impactRing.rotation.x = Math.PI * 0.5;
        impactRing.position.set(ox, 0.12, oz);
        impactRing.visible = false;
        group.add(impactRing);

        lances.push({
          mesh: lanceGroup,
          impactRing,
          impactMat,
          ox,
          oz,
          delay: 0.05 + (k / (STARFALL_LANCES - 1)) * 0.62,
          fallDur: 0.24,
          impactDur: 0.42,
        });
      }

      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.starfalls.push({
        active: false,
        age: 0,
        dur: STARFALL_DUR,
        group,
        runeOuter,
        runeInner,
        runeStar,
        runeOuterMat,
        runeInnerMat,
        lanceOuterMat,
        lanceCoreMat,
        lances,
      });
    }

    // ---- Pool 2: Singularity (Singularity Collapse) ----
    const ringTilts: ReadonlyArray<readonly [number, number, number]> = [
      [Math.PI * 0.5, 0, 0],
      [Math.PI * 0.28, 0.52, 0.35],
      [-Math.PI * 0.28, -0.45, 0.42],
    ];
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const voidMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0x000000,
        toneMapped: false,
      }));
      const discMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const rimMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const collapseMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const supernovaMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const coronaMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const shockMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));

      const voidSphere = new THREE.Mesh(voidSphereGeo, voidMat);

      const accretionGroup = new THREE.Group();
      accretionGroup.rotation.set(0.26, 0, 0.14);
      const accretionDisc = new THREE.Mesh(accretionDiscGeo, discMat);
      accretionDisc.rotation.x = Math.PI * 0.5;
      const accretionRim = new THREE.Mesh(accretionRimGeo, rimMat);
      accretionRim.rotation.x = Math.PI * 0.5;
      accretionGroup.add(accretionDisc, accretionRim);

      const collapseRings: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const cr = new THREE.Mesh(collapseRingGeo, collapseMat);
        const [rx, ry, rz] = ringTilts[k];
        cr.rotation.set(rx, ry, rz);
        group.add(cr);
        collapseRings.push(cr);
      }

      const supernovaSphere = new THREE.Mesh(unitSphereGeo, supernovaMat);
      const supernovaCorona = new THREE.Mesh(unitSphereGeo, coronaMat);
      const shockwaveTorus = new THREE.Mesh(shockTorusGeo, shockMat);
      shockwaveTorus.rotation.x = Math.PI * 0.5;
      supernovaSphere.visible = false;
      supernovaCorona.visible = false;
      shockwaveTorus.visible = false;

      group.add(voidSphere, accretionGroup, supernovaSphere, supernovaCorona, shockwaveTorus);
      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.singularities.push({
        active: false,
        age: 0,
        dur: SINGULARITY_DUR,
        group,
        voidSphere,
        accretionGroup,
        accretionDisc,
        accretionRim,
        collapseRings,
        supernovaSphere,
        supernovaCorona,
        shockwaveTorus,
        voidMat,
        discMat,
        rimMat,
        collapseMat,
        supernovaMat,
        coronaMat,
        shockMat,
      });
    }

    // ---- Pool 3: Stampede (Sovereign Pack Stampede) ----
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const sigilOuterMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const sigilInnerMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const bladeAuraMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const bladeCoreMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));

      const sigilGroup = new THREE.Group();
      sigilGroup.position.y = 0.14;
      const sigilOuter = new THREE.Mesh(sigilOuterGeo, sigilOuterMat);
      sigilOuter.rotation.x = Math.PI * 0.5;
      const sigilInner = new THREE.Mesh(sigilInnerGeo, sigilInnerMat);
      sigilInner.rotation.x = Math.PI * 0.5;
      const crownProngs = new THREE.Mesh(crownProngsGeo, sigilInnerMat);
      sigilGroup.add(sigilOuter, sigilInner, crownProngs);
      group.add(sigilGroup);

      const blades: THREE.Group[] = [];
      for (let k = 0; k < STAMPEDE_BLADES; k++) {
        const bg = new THREE.Group();
        const aura = new THREE.Mesh(astralAuraGeo, bladeAuraMat);
        const core = new THREE.Mesh(astralCoreGeo, bladeCoreMat);
        core.position.y = 0.03;
        bg.add(aura, core);
        group.add(bg);
        blades.push(bg);
      }

      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.stampedes.push({
        active: false,
        age: 0,
        dur: STAMPEDE_DUR,
        group,
        sigilGroup,
        sigilOuterMat,
        sigilInnerMat,
        blades,
        bladeAuraMat,
        bladeCoreMat,
        baseYaw: 0,
      });
    }

    this.scene.add(this.group);
  }

  private acquireSlot<T extends { active: boolean; age: number }>(pool: T[]): T {
    let oldest = pool[0];
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  trigger(
    kind: UltKind,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    colorHex: number,
    isLocal: boolean,
  ): void {
    if (this.disposed) return;

    const hasDir = Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4;
    const castYaw = hasDir ? Math.atan2(-dx, -dz) : 0;
    this.tmpColor.setHex(colorHex);

    switch (kind) {
      case 0: {
        const s = this.acquireSlot(this.judgments);
        s.active = true;
        s.age = 0;
        s.dur = JUDGMENT_DUR;
        s.tintR = lerp(5.5, this.tmpColor.r * 5.2, 0.25);
        s.tintG = lerp(1.3, this.tmpColor.g * 3.2, 0.25);
        s.tintB = lerp(2.2, this.tmpColor.b * 4.4, 0.25);
        s.group.position.set(x, y + 1.5, z);
        s.group.rotation.set(0, castYaw, 0);
        s.group.visible = true;
        s.ribbonsGroup.visible = true;
        s.detonateSphere.visible = false;
        s.detonateCore.visible = false;
        s.ringA.visible = false;
        s.ringB.visible = false;
        s.ribbonMat.color.setRGB(s.tintR, s.tintG, s.tintB);
        s.coreMat.color.setRGB(5.8, 4.3, 1.5);
        s.ribbonMat.opacity = 1;
        s.coreMat.opacity = 1;
        break;
      }
      case 1: {
        const s = this.acquireSlot(this.starfalls);
        s.active = true;
        s.age = 0;
        s.dur = STARFALL_DUR;
        s.group.position.set(x, y, z);
        s.group.rotation.set(0, 0, 0);
        s.group.visible = true;
        s.runeOuterMat.color.setRGB(1.5, 3.8, 5.4);
        s.runeInnerMat.color.setRGB(4.4, 3.3, 1.15);
        s.lanceOuterMat.color.setRGB(1.4, 3.8, 5.5);
        s.lanceCoreMat.color.setRGB(4.2, 4.8, 6.0);
        s.runeOuterMat.opacity = 0;
        s.runeInnerMat.opacity = 0;
        s.lanceOuterMat.opacity = 1;
        s.lanceCoreMat.opacity = 1;
        for (let k = 0; k < s.lances.length; k++) {
          const l = s.lances[k];
          l.mesh.visible = false;
          l.impactRing.visible = false;
          l.impactMat.color.setRGB(1.8, 4.1, 5.6);
          l.impactMat.opacity = 0;
        }
        break;
      }
      case 2: {
        const s = this.acquireSlot(this.singularities);
        s.active = true;
        s.age = 0;
        s.dur = SINGULARITY_DUR;
        s.group.position.set(x, y + 2.2, z);
        s.group.rotation.set(0, 0, 0);
        s.group.visible = true;
        s.voidSphere.visible = true;
        s.voidSphere.scale.setScalar(0.15);
        s.accretionGroup.visible = true;
        s.accretionGroup.scale.setScalar(0.25);
        s.discMat.color.setRGB(3.6, 1.15, 5.5);
        s.rimMat.color.setRGB(5.4, 3.5, 1.2);
        s.collapseMat.color.setRGB(3.8, 1.8, 5.6);
        s.supernovaMat.color.setRGB(5.8, 3.4, 5.6);
        s.coronaMat.color.setRGB(3.4, 1.1, 5.4);
        s.shockMat.color.setRGB(5.4, 3.6, 1.6);
        s.supernovaSphere.visible = false;
        s.supernovaCorona.visible = false;
        s.shockwaveTorus.visible = false;
        for (let k = 0; k < s.collapseRings.length; k++) {
          s.collapseRings[k].visible = true;
          s.collapseRings[k].scale.setScalar(6.5);
        }
        break;
      }
      case 3: {
        const s = this.acquireSlot(this.stampedes);
        s.active = true;
        s.age = 0;
        s.dur = STAMPEDE_DUR;
        s.baseYaw = castYaw;
        s.group.position.set(x, y, z);
        s.group.rotation.set(0, 0, 0);
        s.group.visible = true;
        s.sigilOuterMat.color.setRGB(1.3, 4.5, 2.2);
        s.sigilInnerMat.color.setRGB(4.9, 3.9, 0.95);
        s.bladeAuraMat.color.setRGB(1.5, 4.8, 2.4);
        s.bladeCoreMat.color.setRGB(5.5, 4.6, 1.55);
        s.sigilOuterMat.opacity = 0;
        s.sigilInnerMat.opacity = 0;
        s.bladeAuraMat.opacity = 1;
        s.bladeCoreMat.opacity = 1;
        break;
      }
    }

    if (isLocal) {
      this.camT = CAM_WHIP_DUR;
    }
  }

  update(dt: number, time: number): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    if (this.camT > 0) {
      this.camT = Math.max(0, this.camT - step);
    }

    // ---- 0: Judgment (Horizon Sever / Judgment Moon-Cross) ----
    for (let i = 0; i < this.judgments.length; i++) {
      const s = this.judgments[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      if (s.age < JUDGMENT_DETONATE) {
        // 0.00 -> 0.42s: 3 massive intersecting diagonal HDR slash ribbons hover menacingly
        const u = s.age / JUDGMENT_DETONATE;
        const snap = 1 - Math.exp(-u * 14);
        const pulse = 1.0 + Math.sin(time * 28 + i) * 0.14 + u * 0.35;
        s.ribbonMat.color.setRGB(s.tintR * pulse, s.tintG * pulse, s.tintB * pulse);
        s.coreMat.color.setRGB(5.8 * pulse, 4.3 * pulse, 1.5 * pulse);
        s.ribbonMat.opacity = 0.92;
        s.coreMat.opacity = 1.0;

        for (let k = 0; k < s.ribbons.length; k++) {
          const r = s.ribbons[k];
          const jitter = Math.sin(time * 42 + k * 2.1) * 0.025 * u;
          r.scale.set(lerp(0.12, 1.0, snap), 0.85 + u * 0.25, 1.0);
          r.position.set(0, jitter, 0);
        }
        s.detonateSphere.visible = false;
        s.detonateCore.visible = false;
        s.ringA.visible = false;
        s.ringB.visible = false;
      } else {
        // 0.42 -> 1.05s: Judgment-Cut Detonation Sphere + twin cross shockwave rings
        const u = clamp((s.age - JUDGMENT_DETONATE) / (s.dur - JUDGMENT_DETONATE), 0, 1);
        const ease = 1 - Math.exp(-u * 6.4);
        const fade = Math.pow(1 - u, 1.65);
        const flashBoost = 1.0 + Math.exp(-u * 9.0) * 1.15;

        // Slash ribbons flash blindingly & slice thin as they vanish
        s.ribbonMat.color.setRGB(s.tintR * flashBoost, s.tintG * flashBoost, s.tintB * flashBoost);
        s.ribbonMat.opacity = Math.pow(1 - u, 2.2) * 0.95;
        s.coreMat.opacity = Math.pow(1 - u, 2.6);
        for (let k = 0; k < s.ribbons.length; k++) {
          const r = s.ribbons[k];
          r.scale.set(1.0 + ease * 0.38, Math.max(0.06, 1.15 * (1 - u)), 1.0);
        }

        s.detonateSphere.visible = true;
        s.detonateCore.visible = true;
        s.ringA.visible = true;
        s.ringB.visible = true;

        s.detonateSphere.scale.setScalar(lerp(0.65, 6.2, ease));
        s.detonateCore.scale.setScalar(lerp(0.45, 3.7, ease));
        s.sphereMat.color.setRGB(s.tintR * 0.88 * flashBoost, s.tintG * 1.15 * flashBoost, s.tintB * 0.95 * flashBoost);
        s.sphereCoreMat.color.setRGB(6.2 * flashBoost, 4.6 * flashBoost, 2.0 * flashBoost);
        s.sphereMat.opacity = fade * 0.62;
        s.sphereCoreMat.opacity = Math.pow(1 - u, 2.1) * 0.92;

        const ringScale = lerp(0.55, 7.6, ease);
        s.ringA.scale.setScalar(ringScale);
        s.ringB.scale.setScalar(ringScale * 0.94);
        s.ringA.rotation.z = u * 2.6;
        s.ringB.rotation.z = -u * 2.6;
        s.ringMat.color.setRGB(5.8 * flashBoost, 2.8 * flashBoost, 2.1 * flashBoost);
        s.ringMat.opacity = fade * 0.96;
      }
    }

    // ---- 1: Starfall (Starfall Arrow Rain) ----
    for (let i = 0; i < this.starfalls.length; i++) {
      const s = this.starfalls[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      const uTotal = s.age / s.dur;
      const ringIn = smoothstep(0, 0.12, uTotal);
      const ringOut = 1 - smoothstep(0.76, 1.0, uTotal);
      const ringAlpha = ringIn * ringOut;
      const ringScale = lerp(0.55, 1.0, 1 - Math.exp(-s.age * 11));

      s.runeOuter.scale.setScalar(ringScale);
      s.runeInner.scale.setScalar(ringScale);
      s.runeStar.scale.setScalar(ringScale);
      s.runeOuter.rotation.z = time * 0.95;
      s.runeInner.rotation.z = -time * 1.45;
      s.runeStar.rotation.y = time * 0.85;
      s.runeOuterMat.opacity = ringAlpha * 0.92;
      s.runeInnerMat.opacity = ringAlpha * 0.88;

      for (let k = 0; k < s.lances.length; k++) {
        const l = s.lances[k];
        const lt = s.age - l.delay;
        if (lt < 0) {
          l.mesh.visible = false;
          l.impactRing.visible = false;
          continue;
        }
        if (lt <= l.fallDur) {
          const fu = lt / l.fallDur;
          // Crisp accelerating fall from y + 18 down to y = 0
          const dropY = lerp(18.0, 0.0, fu * fu);
          l.mesh.visible = true;
          l.mesh.position.set(l.ox, dropY, l.oz);
          l.mesh.scale.set(1.0, 0.85 + fu * 0.25, 1.0);
        } else if (lt <= l.fallDur + 0.08) {
          // Brief impact flash embed
          const fade = 1 - (lt - l.fallDur) / 0.08;
          l.mesh.visible = true;
          l.mesh.position.set(l.ox, 0, l.oz);
          l.mesh.scale.set(1.0 + (1 - fade) * 0.6, Math.max(0.12, fade), 1.0 + (1 - fade) * 0.6);
        } else {
          l.mesh.visible = false;
        }

        const it = lt - l.fallDur;
        if (it >= 0 && it < l.impactDur) {
          const iu = it / l.impactDur;
          const iease = 1 - Math.exp(-iu * 6.5);
          l.impactRing.visible = true;
          l.impactRing.scale.setScalar(lerp(0.28, 2.45, iease));
          l.impactMat.opacity = Math.pow(1 - iu, 1.55) * 0.92;
        } else {
          l.impactRing.visible = false;
          l.impactMat.opacity = 0;
        }
      }
    }

    // ---- 2: Singularity (Singularity Collapse) ----
    for (let i = 0; i < this.singularities.length; i++) {
      const s = this.singularities[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      if (s.age < SINGULARITY_INVERT) {
        // 0 -> 0.72s: Pitch-black Void Sphere + spinning violet-gold Accretion Disc + 3 inward-collapsing rings
        const u = s.age / SINGULARITY_INVERT;
        const grow = 1 - Math.exp(-u * 11);
        const crush = smoothstep(0.76, 1.0, u);
        const voidScale = lerp(grow * (1.0 + Math.sin(time * 16) * 0.04), 0.28, crush);

        s.voidSphere.visible = true;
        s.voidSphere.scale.setScalar(Math.max(0.15, voidScale));

        s.accretionGroup.visible = true;
        s.accretionGroup.rotation.y += step * (5.2 + u * 7.5);
        const discScale = lerp(grow * 1.12, 0.35, crush);
        s.accretionGroup.scale.setScalar(Math.max(0.2, discScale));
        s.discMat.opacity = 0.88 * grow;
        s.rimMat.opacity = 0.96 * grow;

        s.collapseMat.opacity = 0.9 * (1 - crush * 0.5);
        for (let k = 0; k < s.collapseRings.length; k++) {
          const cr = s.collapseRings[k];
          cr.visible = true;
          // Staggered inward gravitational collapse from radius 6.5 -> 0.4
          const phase = clamp(u * 1.25 - k * 0.12, 0, 1);
          const rad = lerp(6.6, 0.42, Math.pow(phase, 1.45));
          cr.scale.setScalar(rad);
          cr.rotation.z += step * (3.2 + k * 1.4);
        }

        s.supernovaSphere.visible = false;
        s.supernovaCorona.visible = false;
        s.shockwaveTorus.visible = false;
      } else {
        // 0.72 -> 1.35s: Violent inversion into 10-block Supernova Explosion Sphere + shockwave torus
        const u = clamp((s.age - SINGULARITY_INVERT) / (s.dur - SINGULARITY_INVERT), 0, 1);
        const ease = 1 - Math.exp(-u * 6.8);
        const fade = Math.pow(1 - u, 1.6);
        const burst = 1.0 + Math.exp(-u * 8.5) * 1.25;

        s.voidSphere.visible = false;
        s.accretionGroup.visible = false;
        for (let k = 0; k < s.collapseRings.length; k++) s.collapseRings[k].visible = false;

        s.supernovaSphere.visible = true;
        s.supernovaCorona.visible = true;
        s.shockwaveTorus.visible = true;

        // 10-block blinding Supernova Explosion Sphere (diameter 10+ core, corona reaching radius 8.5)
        s.supernovaSphere.scale.setScalar(lerp(0.65, 5.4, ease));
        s.supernovaCorona.scale.setScalar(lerp(0.95, 8.8, ease));
        s.supernovaMat.color.setRGB(5.8 * burst, 3.9 * burst, 5.6 * burst);
        s.coronaMat.color.setRGB(3.5 * burst, 1.15 * burst, 5.5 * burst);
        s.supernovaMat.opacity = Math.pow(1 - u, 1.85) * 0.92;
        s.coronaMat.opacity = fade * 0.56;

        s.shockwaveTorus.scale.setScalar(lerp(1.1, 10.2, ease));
        s.shockwaveTorus.rotation.z = u * 3.1;
        s.shockMat.color.setRGB(5.4 * burst, 3.6 * burst, 1.8 * burst);
        s.shockMat.opacity = fade * 0.96;
      }
    }

    // ---- 3: Stampede (Sovereign Pack Stampede) ----
    for (let i = 0; i < this.stampedes.length; i++) {
      const s = this.stampedes[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      const u = s.age / s.dur;
      const inAmt = smoothstep(0, 0.12, u);
      const outAmt = 1 - smoothstep(0.74, 1.0, u);
      const alpha = inAmt * outAmt;

      // Ground golden-emerald Sovereign Crown Sigil
      s.sigilGroup.rotation.y = s.baseYaw + s.age * 1.8;
      s.sigilGroup.scale.setScalar(lerp(0.45, 1.08, 1 - Math.exp(-s.age * 9)));
      s.sigilOuterMat.opacity = alpha * 0.92;
      s.sigilInnerMat.opacity = alpha * 0.95;

      // 4 orbiting giant HDR Astral Spirit Blades spiraling rapidly outward around (x, y + 1.4, z)
      const spiralR = lerp(1.25, 7.9, 1 - Math.exp(-u * 3.1));
      const orbitSpin = s.baseYaw + s.age * 7.6;
      const bladeAlpha = smoothstep(0, 0.08, u) * (1 - smoothstep(0.72, 1.0, u));
      s.bladeAuraMat.opacity = bladeAlpha * 0.92;
      s.bladeCoreMat.opacity = bladeAlpha;

      for (let k = 0; k < s.blades.length; k++) {
        const bg = s.blades[k];
        const ang = orbitSpin + (k * Math.PI * 2) / STAMPEDE_BLADES;
        const bx = Math.cos(ang) * spiralR;
        const bz = Math.sin(ang) * spiralR;
        const by = 1.4 + Math.sin(s.age * 6.5 + k * 1.57) * 0.42;
        bg.position.set(bx, by, bz);
        // Orient blade tangent along its outward spiral direction (local -Z points along velocity)
        bg.rotation.set(0.18 * Math.sin(s.age * 5 + k), -ang, 0.34, 'YXZ');
        const sc = 0.85 + 0.55 * Math.sin(u * Math.PI);
        bg.scale.setScalar(sc);
      }
    }
  }

  /**
   * Drives the 0.85s WuWa-style Liberation Camera Whip on `cam`:
   * - 0.00-0.28s: Tight FOV zoom-in (-10 deg) + dutch-tilt roll (+0.085 rad) + cinema letterbox (0.065)
   * - 0.28-0.46s: Impact FOV punch (+11 deg) + flash pulse (0.22) + roll snap
   * - 0.46-0.85s: Smooth exponential ease back to normal FOV/roll/letterbox
   */
  applyCamera(cam: THREE.PerspectiveCamera, baseFov: number): UltCameraFx {
    if (this.disposed || this.camT <= 0) {
      if (this.camApplying) {
        this.camApplying = false;
        if (Math.abs(cam.fov - baseFov) > 0.001) {
          cam.fov = baseFov;
          cam.updateProjectionMatrix();
        }
        cam.rotation.z = 0;
      }
      return { letterbox: 0, flash: 0, bloomBoost: 0 };
    }

    this.camApplying = true;
    const elapsed = clamp(CAM_WHIP_DUR - this.camT, 0, CAM_WHIP_DUR);

    let fovOffset = 0;
    let roll = 0;
    let letterbox = 0;
    let flash = 0;
    let bloomBoost = 0;

    if (elapsed < 0.28) {
      const u = elapsed / 0.28;
      const k = 1 - Math.pow(1 - u, 3);
      fovOffset = -10.0 * k;
      roll = 0.085 * k;
      letterbox = 0.065 * smoothstep(0, 0.65, u);
      flash = 0.02 * u;
      bloomBoost = 0.24 * k;
    } else if (elapsed < 0.46) {
      const u = (elapsed - 0.28) / 0.18;
      const snap = 1 - Math.exp(-u * 11.0);
      fovOffset = lerp(-10.0, 11.0, snap);
      roll = lerp(0.085, -0.052, snap);
      letterbox = lerp(0.065, 0.045, u);
      flash = 0.22 * Math.exp(-u * 3.0);
      bloomBoost = lerp(0.56, 0.34, u);
    } else {
      const u = clamp((elapsed - 0.46) / (CAM_WHIP_DUR - 0.46), 0, 1);
      const decay = Math.pow(1 - u, 1.8) * Math.exp(-u * 1.8);
      fovOffset = 11.0 * decay;
      roll = -0.052 * decay;
      letterbox = 0.045 * decay;
      flash = 0;
      bloomBoost = 0.34 * decay;
    }

    const nextFov = clamp(baseFov + fovOffset, 30, 125);
    if (Math.abs(cam.fov - nextFov) > 0.001) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }
    cam.rotation.z = roll;

    return { letterbox, flash, bloomBoost };
  }

  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.judgments.length; i++) if (this.judgments[i].active) n++;
    for (let i = 0; i < this.starfalls.length; i++) if (this.starfalls[i].active) n++;
    for (let i = 0; i < this.singularities.length; i++) if (this.singularities[i].active) n++;
    for (let i = 0; i < this.stampedes.length; i++) if (this.stampedes[i].active) n++;
    return n;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.camT = 0;
    this.camApplying = false;
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.judgments.length; i++) this.judgments[i].active = false;
    for (let i = 0; i < this.starfalls.length; i++) this.starfalls[i].active = false;
    for (let i = 0; i < this.singularities.length; i++) this.singularities[i].active = false;
    for (let i = 0; i < this.stampedes.length; i++) this.stampedes[i].active = false;
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
