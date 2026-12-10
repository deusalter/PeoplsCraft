// Live In-Combat 3D Tempest-Spear Sovereign (`Vajra-Jīmūt`):
// Tall 3.6-block deep-indigo & brushed-silver storm-plated sovereign with horned thunder-crown,
// blazing cyan-white HDR visor slit, flared twin-coil shoulder pauldrons, flowing tattered
// storm-cloak, rotating 8-segment HDR electric back-halo, and a colossal 5.2-block twin-pronged
// Vajra Lightning Halberd with 6 distinct combat & cutscene choreographies.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function lerpAngle(a: number, b: number, k: number): number {
  return a + angleDiff(a, b) * k;
}

function setClampedRGB(c: THREE.Color, r: number, g: number, b: number, maxVal = 2.1): void {
  c.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

/** Bakes directional + cool storm-rim vertex shading onto a geometry (scene uses custom shaders without Three.js lights). */
function bakeStormShadedGeo(
  geo: THREE.BufferGeometry,
  base: readonly [number, number, number],
  rim: readonly [number, number, number] = [0.07, 0.22, 0.40],
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = nrm.count;
  const col = new Float32Array(count * 3);
  const lx = 0.34, ly = 0.80, lz = 0.49;
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const lit = 0.52 + 0.58 * smoothstep(-0.55, 0.85, ndl);
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.9) * 0.30 + Math.max(0, ny) * 0.12;
    col[i * 3] = base[0] * lit + rim[0] * rimAmt;
    col[i * 3 + 1] = base[1] * lit + rim[1] * rimAmt;
    col[i * 3 + 2] = base[2] * lit + rim[2] * rimAmt;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Sculpted curved Vajra halberd prong blade extending along +Y and flaring outward along sideZ (-1 | 1). */
function buildVajraProngGeo(sideZ: -1 | 1, length: number, spread: number, width: number, thickness: number): THREE.BufferGeometry {
  const segs = 14;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    // Sweeps outward into a storm-halberd crescent belly, then hooks slightly inward to a razor tip
    const zCurve = sideZ * (Math.sin(u * Math.PI * 0.86) * spread + u * 0.14 - Math.pow(u, 3.0) * spread * 0.28);
    const wProfile = u < 0.58
      ? lerp(0.52, 1.18, Math.sin((u / 0.58) * Math.PI * 0.62))
      : Math.pow(Math.max(0, 1 - (u - 0.58) / 0.42), 0.78) * 1.18;
    const w = width * wProfile;
    const th = thickness * Math.pow(1 - u * 0.84, 0.62);

    const innerZ = zCurve - sideZ * w * 0.36;
    const midZ = zCurve + sideZ * w * 0.06;
    const outerZ = zCurve + sideZ * w * 0.64;

    const base = i * ringVerts;
    // 0: inner lightning channel face
    pos[base * 3] = 0; pos[base * 3 + 1] = y; pos[base * 3 + 2] = innerZ;
    col[base * 3] = 0.10; col[base * 3 + 1] = 0.36; col[base * 3 + 2] = 0.64;
    // 1: right brushed-gunmetal bevel (+X)
    pos[(base + 1) * 3] = th; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = midZ;
    col[(base + 1) * 3] = 0.26 + u * 0.14; col[(base + 1) * 3 + 1] = 0.34 + u * 0.14; col[(base + 1) * 3 + 2] = 0.48 + u * 0.12;
    // 2: outer storm-obsidian/cyan cutting edge
    pos[(base + 2) * 3] = 0; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = outerZ;
    col[(base + 2) * 3] = 0.08 + u * 0.18; col[(base + 2) * 3 + 1] = 0.34 + u * 0.24; col[(base + 2) * 3 + 2] = 0.62 + u * 0.20;
    // 3: left shadowed obsidian bevel (-X)
    pos[(base + 3) * 3] = -th; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = midZ;
    col[(base + 3) * 3] = 0.10 + u * 0.08; col[(base + 3) * 3 + 1] = 0.15 + u * 0.10; col[(base + 3) * 3 + 2] = 0.28 + u * 0.12;

    if (i < segs) {
      const next = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(base + k, base + k2, next + k, base + k2, next + k2, next + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Glowing HDR outer razor edge strip hugging a Vajra halberd prong. */
function buildVajraProngEdgeGeo(sideZ: -1 | 1, length: number, spread: number, width: number): THREE.BufferGeometry {
  const segs = 14;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const zCurve = sideZ * (Math.sin(u * Math.PI * 0.86) * spread + u * 0.14 - Math.pow(u, 3.0) * spread * 0.28);
    const wProfile = u < 0.58
      ? lerp(0.52, 1.18, Math.sin((u / 0.58) * Math.PI * 0.62))
      : Math.pow(Math.max(0, 1 - (u - 0.58) / 0.42), 0.78) * 1.18;
    const w = width * wProfile;
    const zIn = zCurve + sideZ * w * 0.42;
    const zOut = zCurve + sideZ * (w * 0.84 + (1 - u) * 0.04);
    const bright = 0.58 + 0.42 * Math.sin(u * Math.PI);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = zIn;
    pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y + (u > 0.9 ? 0.06 : 0); pos[i1 * 3 + 2] = zOut;
    col[i0 * 3] = 0.35 * bright; col[i0 * 3 + 1] = 0.82 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.96 * bright; col[i1 * 3 + 1] = 1.0 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Crackling jagged lightning ribbon running vertically with deterministic zigzags. */
function buildCrackleArcGeo(length: number, width: number, ampZ: number, phase: number): THREE.BufferGeometry {
  const segs = 10;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const env = Math.sin(u * Math.PI);
    const y = u * length;
    const jagZ = Math.sin(u * Math.PI * 5 + phase) * ampZ * env;
    const jagX = Math.cos(u * Math.PI * 4 + phase * 1.3) * ampZ * 0.45 * env;
    const hw = width * 0.5 * (0.45 + 0.55 * env);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = jagX - hw; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = jagZ;
    pos[i1 * 3] = jagX + hw; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = jagZ;
    const b = 0.6 + 0.4 * env;
    col[i0 * 3] = 0.85 * b; col[i0 * 3 + 1] = 0.96 * b; col[i0 * 3 + 2] = 1.0 * b;
    col[i1 * 3] = 1.0 * b; col[i1 * 3 + 1] = 0.94 * b; col[i1 * 3 + 2] = 0.72 * b;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Tattered storm-cloak segment hanging from y = 0 to y = -height with jagged lightning-hem trim. */
function buildStormCloakGeo(topW: number, botW: number, height: number, tattered: boolean): THREE.BufferGeometry {
  const segsX = 8;
  const segsY = 4;
  const pos = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const col = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const w = lerp(topW, botW, v);
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const sx = (u - 0.5) * 2;
      const tatter = tattered && v > 0.62
        ? Math.abs(Math.sin(u * Math.PI * 5.0)) * 0.28 * ((v - 0.62) / 0.38)
        : 0;
      const x = sx * w * 0.5;
      const y = -v * height + tatter;
      const z = -Math.cos(sx * Math.PI * 0.5) * 0.09 - v * 0.10 + Math.sin(u * Math.PI * 4) * 0.04 * v;
      const i = iy * (segsX + 1) + ix;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;

      const edgeTrim = Math.pow(Math.abs(sx), 3.0) * 0.45 + (tattered ? Math.pow(v, 2.6) * 0.62 : 0);
      col[i * 3] = 0.014 + edgeTrim * 0.08;
      col[i * 3 + 1] = 0.024 + edgeTrim * 0.34;
      col[i * 3 + 2] = 0.058 + edgeTrim * 0.54;
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * (segsX + 1) + ix;
      const b = a + 1;
      const c = a + segsX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** 4-point diamond flare beam for the halberd lightning glint. */
function buildStormGlintGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5, hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([1, 1, 1, 0.12, 0.42, 0.65, 0.55, 0.92, 1.0, 0.12, 0.42, 0.65, 0.55, 0.92, 1.0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

export class TempestView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Articulated rig hierarchy (standing on y = 0, facing +Z, total height ~3.6 blocks)
  private readonly rig = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly capeA = new THREE.Group();
  private readonly capeB = new THREE.Group();
  private readonly backHalo = new THREE.Group();
  private readonly backHaloInner = new THREE.Group();
  private readonly halberdGroup = new THREE.Group();
  private readonly inductorRing: THREE.Mesh;
  private readonly halberdArcs: THREE.Mesh[] = [];
  private readonly halberdGlint = new THREE.Group();

  // Animated HDR materials
  private readonly visorMat: THREE.MeshBasicMaterial;
  private readonly chestCoreMat: THREE.MeshBasicMaterial;
  private readonly coilGlowMat: THREE.MeshBasicMaterial;
  private readonly haloSegMat: THREE.MeshBasicMaterial;
  private readonly haloGoldMat: THREE.MeshBasicMaterial;
  private readonly prongEdgeMat: THREE.MeshBasicMaterial;
  private readonly spearCoreMat: THREE.MeshBasicMaterial;
  private readonly crackleMat: THREE.MeshBasicMaterial;
  private readonly glintMat: THREE.MeshBasicMaterial;

  // Synced boss state
  private _active = false;
  private _mobId = -1;
  private _phase = 1;
  private _atkState = 0;
  private _hp = 1;
  private _maxHp = 1;
  private syncedX = 0;
  private syncedY = 0;
  private syncedZ = 0;
  private syncedYaw = 0;

  // Interpolated transform & animation accumulators
  private curX = 0;
  private curY = 0;
  private curZ = 0;
  private curYaw = 0;
  private moveSpeed = 0;
  private hoverPhase = 0;
  private atkTimer = 0;
  private spinAngle = 0;
  private phase2Blend = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // Deep obsidian-navy & storm-slate armor plates (0x0c1324 - 0x17243b visual tone) for razor contrast vs electric cyan
    const STORM_INDIGO: readonly [number, number, number] = [0.032, 0.052, 0.112];
    const STORM_DARK: readonly [number, number, number] = [0.014, 0.024, 0.058];
    const SILVER: readonly [number, number, number] = [0.36, 0.44, 0.56];
    const SILVER_RIM: readonly [number, number, number] = [0.14, 0.34, 0.54];
    const VAJRA_GOLD: readonly [number, number, number] = [0.68, 0.50, 0.16];
    const GOLD_RIM: readonly [number, number, number] = [0.28, 0.19, 0.06];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const prongCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const cloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Controlled HDR emissive materials (`toneMapped: false`, strictly clamped <= 2.1 to prevent white-out bloom)
    this.visorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.visorMat.color, 0.45, 1.55, 1.98, 2.1);

    this.chestCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.chestCoreMat.color, 0.24, 1.38, 1.88, 2.05);

    this.coilGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    setClampedRGB(this.coilGlowMat.color, 0.26, 1.32, 1.82, 2.0);

    this.haloSegMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloSegMat.color, 0.22, 1.28, 1.84, 2.0);

    this.haloGoldMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloGoldMat.color, 1.65, 1.20, 0.32, 2.1);

    this.prongEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.prongEdgeMat.color, 0.30, 1.40, 1.88, 2.0);

    this.spearCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    setClampedRGB(this.spearCoreMat.color, 1.68, 1.28, 0.40, 2.1);

    this.crackleMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.crackleMat.color, 0.42, 1.44, 1.88, 2.0);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 0.62, 1.72, 2.05, 2.1);

    // ---- 1. Storm-Plated Legs with Brushed-Silver Greaves & Ankle Spurs (y = 0..1.30) ----
    const thighGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.30, 0.66, 0.34), STORM_INDIGO));
    const kneeGeo = trackGeo(bakeStormShadedGeo(new THREE.OctahedronGeometry(0.16, 0), SILVER, SILVER_RIM));
    const shinGeo = trackGeo(bakeStormShadedGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.64, 6), STORM_DARK));
    const greaveTrimGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.12, 0.56, 0.10), SILVER, SILVER_RIM));
    const spurGeo = trackGeo(bakeStormShadedGeo(new THREE.ConeGeometry(0.06, 0.30, 4), VAJRA_GOLD, GOLD_RIM));
    const bootGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.28, 0.18, 0.48), STORM_DARK));

    const buildLeg = (leg: THREE.Group, xPos: number): void => {
      leg.position.set(xPos, 1.30, 0);
      const thigh = new THREE.Mesh(thighGeo, shadedMat);
      thigh.position.set(0, -0.33, 0);
      const knee = new THREE.Mesh(kneeGeo, shadedMat);
      knee.position.set(0, -0.64, 0.17);
      knee.scale.set(0.92, 1.25, 0.72);
      const shin = new THREE.Mesh(shinGeo, shadedMat);
      shin.position.set(0, -0.94, -0.02);
      const trim = new THREE.Mesh(greaveTrimGeo, shadedMat);
      trim.position.set(0, -0.92, 0.15);
      const spur = new THREE.Mesh(spurGeo, shadedMat);
      spur.position.set(Math.sign(xPos) * 0.16, -1.06, -0.16);
      spur.rotation.set(-0.85, 0, -Math.sign(xPos) * 0.25);
      const boot = new THREE.Mesh(bootGeo, shadedMat);
      boot.position.set(0, -1.21, 0.08);
      leg.add(thigh, knee, shin, trim, spur, boot);
    };
    buildLeg(this.legL, 0.25);
    buildLeg(this.legR, -0.25);
    this.rig.add(this.legL, this.legR);

    // ---- 2. Storm-Plated Torso + Flared Twin-Coil Shoulder Pauldrons (y = 1.30..2.70) ----
    this.torso.position.set(0, 1.30, 0);

    const waistGeo = trackGeo(bakeStormShadedGeo(new THREE.CylinderGeometry(0.37, 0.33, 0.38, 6), STORM_DARK));
    const beltGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.82, 0.14, 0.50), SILVER, SILVER_RIM));
    const buckleGeo = trackGeo(bakeStormShadedGeo(new THREE.OctahedronGeometry(0.13, 0), VAJRA_GOLD, GOLD_RIM));
    const tassetGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.26, 0.62, 0.42), STORM_INDIGO));
    const tassetTrimGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.08, 0.58, 0.44), SILVER, SILVER_RIM));
    const chestGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(1.02, 0.94, 0.56), STORM_INDIGO));
    const cuirassGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.86, 0.50, 0.18), SILVER, SILVER_RIM));
    const gorgetGeo = trackGeo(bakeStormShadedGeo(new THREE.CylinderGeometry(0.36, 0.46, 0.24, 6), SILVER, SILVER_RIM));
    const coreDiamondGeo = trackGeo(new THREE.OctahedronGeometry(0.19, 0));
    const coreRingGeo = trackGeo(new THREE.TorusGeometry(0.25, 0.032, 6, 20));

    const waist = new THREE.Mesh(waistGeo, shadedMat);
    waist.position.set(0, 0.19, 0);
    const belt = new THREE.Mesh(beltGeo, shadedMat);
    belt.position.set(0, 0.22, 0.02);
    const buckle = new THREE.Mesh(buckleGeo, shadedMat);
    buckle.position.set(0, 0.22, 0.28);

    const buildTasset = (side: -1 | 1): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(side * 0.43, -0.06, 0);
      g.rotation.z = side * 0.26;
      g.add(new THREE.Mesh(tassetGeo, shadedMat));
      const tr = new THREE.Mesh(tassetTrimGeo, shadedMat);
      tr.position.set(side * 0.11, 0, 0);
      g.add(tr);
      return g;
    };

    const chest = new THREE.Mesh(chestGeo, shadedMat);
    chest.position.set(0, 0.84, 0);
    const cuirass = new THREE.Mesh(cuirassGeo, shadedMat);
    cuirass.position.set(0, 0.95, 0.26);
    const gorget = new THREE.Mesh(gorgetGeo, shadedMat);
    gorget.position.set(0, 1.32, 0);

    // Blazing chest storm-core conduit
    const coreDiamond = new THREE.Mesh(coreDiamondGeo, this.chestCoreMat);
    coreDiamond.position.set(0, 0.94, 0.37);
    coreDiamond.scale.set(0.78, 1.4, 0.45);
    const coreRing = new THREE.Mesh(coreRingGeo, this.coilGlowMat);
    coreRing.position.set(0, 0.94, 0.36);

    // Flared twin-coil shoulder pauldrons
    const pauldronBaseGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.50, 0.36, 0.58), STORM_INDIGO));
    const pauldronFlareGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.64, 0.13, 0.66), SILVER, SILVER_RIM));
    const coilRingGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.032, 6, 16));
    const coilSpireGeo = trackGeo(bakeStormShadedGeo(new THREE.ConeGeometry(0.055, 0.46, 5), VAJRA_GOLD, GOLD_RIM));

    const buildPauldron = (side: -1 | 1): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(side * 0.68, 1.15, 0);
      p.rotation.z = -side * 0.24;
      p.add(new THREE.Mesh(pauldronBaseGeo, shadedMat));

      const flareLow = new THREE.Mesh(pauldronFlareGeo, shadedMat);
      flareLow.position.set(side * 0.08, 0.14, 0);
      flareLow.rotation.z = side * 0.24;
      const flareHigh = new THREE.Mesh(pauldronFlareGeo, shadedMat);
      flareHigh.scale.set(0.84, 0.9, 0.88);
      flareHigh.position.set(side * 0.16, 0.30, 0);
      flareHigh.rotation.z = side * 0.40;
      p.add(flareLow, flareHigh);

      // Twin electric conductor coils + lightning rod spire
      const coilA = new THREE.Mesh(coilRingGeo, this.coilGlowMat);
      coilA.position.set(side * 0.24, 0.24, 0);
      coilA.rotation.set(Math.PI * 0.5, side * 0.35, 0);
      const coilB = new THREE.Mesh(coilRingGeo, this.coilGlowMat);
      coilB.scale.setScalar(0.76);
      coilB.position.set(side * 0.30, 0.38, 0);
      coilB.rotation.set(Math.PI * 0.5, side * 0.35, 0);
      const spire = new THREE.Mesh(coilSpireGeo, shadedMat);
      spire.position.set(side * 0.30, 0.42, 0);
      spire.rotation.z = -side * 0.35;
      p.add(coilA, coilB, spire);
      return p;
    };

    this.torso.add(
      waist, belt, buckle, buildTasset(1), buildTasset(-1),
      chest, cuirass, gorget, coreDiamond, coreRing,
      buildPauldron(1), buildPauldron(-1),
    );

    // ---- 3. Horned Thunder-Crown Helmet + Blazing Cyan-White HDR Visor Slit (y ~2.70..3.62) ----
    this.head.position.set(0, 1.40, 0.02);
    const helmGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.48, 0.52, 0.52), STORM_INDIGO));
    const facePlateGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.42, 0.34, 0.14), STORM_DARK));
    const browCrestGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.52, 0.11, 0.56), SILVER, SILVER_RIM));
    const visorSlitGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.065, 0.07));
    const visorFlareGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.028, 0.05));
    const hornBaseGeo = trackGeo(bakeStormShadedGeo(new THREE.ConeGeometry(0.085, 0.62, 5), SILVER, SILVER_RIM));
    const hornTipGeo = trackGeo(bakeStormShadedGeo(new THREE.ConeGeometry(0.055, 0.44, 5), VAJRA_GOLD, GOLD_RIM));
    const crownSpireGeo = trackGeo(bakeStormShadedGeo(new THREE.ConeGeometry(0.065, 0.48, 4), VAJRA_GOLD, GOLD_RIM));
    const crownOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));

    const helm = new THREE.Mesh(helmGeo, shadedMat);
    helm.position.set(0, 0.26, 0);
    const facePlate = new THREE.Mesh(facePlateGeo, shadedMat);
    facePlate.position.set(0, 0.22, 0.24);
    const brow = new THREE.Mesh(browCrestGeo, shadedMat);
    brow.position.set(0, 0.46, 0.02);

    // Blazing cyan-white HDR visor slit (+Z forward)
    const visorSlit = new THREE.Mesh(visorSlitGeo, this.visorMat);
    visorSlit.position.set(0, 0.28, 0.31);
    const visorFlare = new THREE.Mesh(visorFlareGeo, this.visorMat);
    visorFlare.position.set(0, 0.28, 0.32);

    // Twin sweeping horned thunder-crown reaching ~3.62 blocks total height
    const hornL = new THREE.Mesh(hornBaseGeo, shadedMat);
    hornL.position.set(0.26, 0.66, 0.02);
    hornL.rotation.z = -0.44;
    const hornLTip = new THREE.Mesh(hornTipGeo, shadedMat);
    hornLTip.position.set(0.38, 0.90, 0.04);
    hornLTip.rotation.z = 0.14;

    const hornR = new THREE.Mesh(hornBaseGeo, shadedMat);
    hornR.position.set(-0.26, 0.66, 0.02);
    hornR.rotation.z = 0.44;
    const hornRTip = new THREE.Mesh(hornTipGeo, shadedMat);
    hornRTip.position.set(-0.38, 0.90, 0.04);
    hornRTip.rotation.z = -0.14;

    const crownSpire = new THREE.Mesh(crownSpireGeo, shadedMat);
    crownSpire.position.set(0, 0.74, 0.14);
    crownSpire.rotation.x = 0.18;
    const crownOrb = new THREE.Mesh(crownOrbGeo, this.visorMat);
    crownOrb.position.set(0, 0.68, 0.24);

    this.head.add(helm, facePlate, brow, visorSlit, visorFlare, hornL, hornLTip, hornR, hornRTip, crownSpire, crownOrb);
    this.torso.add(this.head);

    // ---- 4. 2-Segment Articulated Flowing Tattered Storm-Cloak (`capeA`, `capeB`) ----
    this.capeA.position.set(0, 1.18, -0.32);
    const capeAGeo = trackGeo(buildStormCloakGeo(0.98, 1.32, 1.08, false));
    this.capeA.add(new THREE.Mesh(capeAGeo, cloakMat));

    this.capeB.position.set(0, -1.04, -0.06);
    const capeBGeo = trackGeo(buildStormCloakGeo(1.32, 1.66, 1.24, true));
    this.capeB.add(new THREE.Mesh(capeBGeo, cloakMat));
    this.capeA.add(this.capeB);
    this.torso.add(this.capeA);

    // ---- 5. Rotating 8-Segment HDR Electric Halo Ring behind Shoulders (`backHalo`) ----
    this.backHalo.position.set(0, 1.04, -0.66);
    const haloArcGeo = trackGeo(new THREE.TorusGeometry(1.30, 0.058, 6, 12, (Math.PI * 2) / 8 - 0.16));
    const haloNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    const haloSpokeGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.34, 0.055));
    const innerCoilGeo = trackGeo(new THREE.TorusGeometry(0.90, 0.036, 6, 32));

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const seg = new THREE.Mesh(haloArcGeo, i % 2 === 0 ? this.haloSegMat : this.haloGoldMat);
      seg.rotation.z = a + 0.08;
      this.backHalo.add(seg);

      const node = new THREE.Mesh(haloNodeGeo, i % 2 === 0 ? this.haloGoldMat : this.haloSegMat);
      node.position.set(Math.cos(a) * 1.30, Math.sin(a) * 1.30, 0);
      node.rotation.z = a;
      node.scale.set(0.75, 1.35, 0.75);
      this.backHalo.add(node);

      const spoke = new THREE.Mesh(haloSpokeGeo, this.haloSegMat);
      spoke.position.set(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0);
      spoke.rotation.z = a + Math.PI * 0.5;
      this.backHalo.add(spoke);
    }

    this.backHaloInner.add(new THREE.Mesh(innerCoilGeo, this.haloGoldMat));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pip = new THREE.Mesh(haloNodeGeo, this.haloSegMat);
      pip.scale.setScalar(0.72);
      pip.position.set(Math.cos(a) * 0.90, Math.sin(a) * 0.90, 0);
      this.backHaloInner.add(pip);
    }
    this.backHalo.add(this.backHaloInner);
    this.torso.add(this.backHalo);

    // ---- 6. Articulated Arms (`armL` at +X, `armR` at -X wielding 5.2-block Vajra Lightning Halberd) ----
    const upperArmGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.25, 0.52, 0.27), STORM_INDIGO));
    const forearmGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.27, 0.50, 0.29), STORM_DARK));
    const vambraceGeo = trackGeo(bakeStormShadedGeo(new THREE.BoxGeometry(0.31, 0.16, 0.33), SILVER, SILVER_RIM));

    const populateArm = (arm: THREE.Group, xPos: number): void => {
      arm.position.set(xPos, 1.04, 0);
      const upper = new THREE.Mesh(upperArmGeo, shadedMat);
      upper.position.set(0, -0.26, 0);
      const fore = new THREE.Mesh(forearmGeo, shadedMat);
      fore.position.set(0, -0.74, 0.04);
      const cuff = new THREE.Mesh(vambraceGeo, shadedMat);
      cuff.position.set(0, -0.64, 0.04);
      arm.add(upper, fore, cuff);
    };
    populateArm(this.armL, 0.66);
    populateArm(this.armR, -0.66);
    this.torso.add(this.armL, this.armR);

    // ---- 7. Colossal 5.2-Block Twin-Pronged Vajra Lightning Halberd (`halberdGroup`) ----
    // Lower butt-spike (-1.60..-1.10) + storm shaft (-1.10..+1.95) + inductor (1.95) + twin-pronged head (+1.95..+3.60) = 5.20 blocks!
    this.halberdGroup.position.set(0, -0.96, 0.08);

    const shaftGeo = trackGeo(bakeStormShadedGeo(new THREE.CylinderGeometry(0.062, 0.072, 3.05, 8), STORM_DARK));
    const gripRingGeo = trackGeo(bakeStormShadedGeo(new THREE.TorusGeometry(0.088, 0.022, 6, 12), SILVER, SILVER_RIM));
    const buttCapGeo = trackGeo(bakeStormShadedGeo(new THREE.ConeGeometry(0.11, 0.50, 5), VAJRA_GOLD, GOLD_RIM));
    const collarGeo = trackGeo(bakeStormShadedGeo(new THREE.OctahedronGeometry(0.22, 0), VAJRA_GOLD, GOLD_RIM));
    const inductorRingGeo = trackGeo(new THREE.TorusGeometry(0.36, 0.036, 6, 24));
    const spearSpireGeo = trackGeo(new THREE.ConeGeometry(0.11, 1.65, 6));
    const prongFwdGeo = trackGeo(buildVajraProngGeo(1, 1.62, 0.42, 0.32, 0.075));
    const prongBackGeo = trackGeo(buildVajraProngGeo(-1, 1.62, 0.42, 0.32, 0.075));
    const prongEdgeFwdGeo = trackGeo(buildVajraProngEdgeGeo(1, 1.62, 0.42, 0.32));
    const prongEdgeBackGeo = trackGeo(buildVajraProngEdgeGeo(-1, 1.62, 0.42, 0.32));

    const shaft = new THREE.Mesh(shaftGeo, shadedMat);
    shaft.position.set(0, 0.425, 0);
    this.halberdGroup.add(shaft);

    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(gripRingGeo, shadedMat);
      ring.position.set(0, -0.85 + i * 0.85, 0);
      ring.rotation.x = Math.PI * 0.5;
      this.halberdGroup.add(ring);
    }

    const buttSpike = new THREE.Mesh(buttCapGeo, shadedMat);
    buttSpike.position.set(0, -1.35, 0);
    buttSpike.rotation.x = Math.PI;

    const collar = new THREE.Mesh(collarGeo, shadedMat);
    collar.position.set(0, 1.95, 0);

    this.inductorRing = new THREE.Mesh(inductorRingGeo, this.coilGlowMat);
    this.inductorRing.position.set(0, 1.95, 0);
    this.inductorRing.rotation.y = Math.PI * 0.5;

    // Central blazing cyan-gold spear core spire (+1.95..+3.60)
    const spearCore = new THREE.Mesh(spearSpireGeo, this.spearCoreMat);
    spearCore.position.set(0, 2.775, 0);

    // Twin curved Vajra lightning prongs flanking the core (+1.95..+3.57)
    const prongFwd = new THREE.Mesh(prongFwdGeo, prongCoreMat);
    prongFwd.position.set(0, 1.95, 0);
    const prongBack = new THREE.Mesh(prongBackGeo, prongCoreMat);
    prongBack.position.set(0, 1.95, 0);
    const prongEdgeFwd = new THREE.Mesh(prongEdgeFwdGeo, this.prongEdgeMat);
    prongEdgeFwd.position.set(0, 1.95, 0);
    const prongEdgeBack = new THREE.Mesh(prongEdgeBackGeo, this.prongEdgeMat);
    prongEdgeBack.position.set(0, 1.95, 0);

    // Crackling lightning arcs bridging the twin prongs and central spire
    for (let i = 0; i < 3; i++) {
      const arcGeo = trackGeo(buildCrackleArcGeo(1.50, 0.085, 0.24, i * 2.1));
      const arc = new THREE.Mesh(arcGeo, this.crackleMat);
      arc.position.set(0, 2.02, 0);
      arc.rotation.y = (i / 3) * Math.PI;
      this.halberdGroup.add(arc);
      this.halberdArcs.push(arc);
    }

    // 4-point HDR storm glint flare at the inductor collar
    const gH = new THREE.Mesh(trackGeo(buildStormGlintGeo(2.8, 0.26)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildStormGlintGeo(2.3, 0.22)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.halberdGlint.add(gH, gV);
    this.halberdGlint.position.set(0, 2.05, 0.16);
    this.halberdGlint.visible = false;

    this.halberdGroup.add(
      buttSpike, collar, this.inductorRing, spearCore,
      prongFwd, prongBack, prongEdgeFwd, prongEdgeBack, this.halberdGlint,
    );
    this.armR.add(this.halberdGroup);

    this.rig.add(this.torso);
    this.group.add(this.rig);
    this.group.traverse((obj) => { obj.frustumCulled = false; });
    this.scene.add(this.group);
  }

  get mobId(): number {
    return this._mobId;
  }

  get active(): boolean {
    return this._active;
  }

  get phase(): number {
    return this._phase;
  }

  get atkState(): number {
    return this._atkState;
  }

  hide(): void {
    this._active = false;
    this._mobId = -1;
    this._atkState = 0;
    this.atkTimer = 0;
    this.moveSpeed = 0;
    this.spinAngle = 0;
    this.group.visible = false;
  }

  sync(
    active: boolean,
    mobId: number,
    phase: number,
    atkState: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    hp: number,
    maxHp: number,
  ): void {
    if (this.disposed) return;

    const wasActive = this._active;
    this._active = active;
    this._mobId = active ? mobId : -1;
    this._phase = phase;
    this._hp = hp;
    this._maxHp = Math.max(1, maxHp);
    this.syncedX = x;
    this.syncedY = y;
    this.syncedZ = z;
    this.syncedYaw = yaw;

    if (!active) {
      this.hide();
      return;
    }

    if (atkState !== this._atkState) {
      this._atkState = atkState;
      this.atkTimer = 0;
      if (atkState !== 2) this.spinAngle = 0;
    }

    if (!wasActive) {
      this.curX = x;
      this.curY = y;
      this.curZ = z;
      this.curYaw = yaw;
      this.group.position.set(x, y, z);
      this.group.rotation.y = yaw;
      this.phase2Blend = phase >= 2 ? 1 : 0;
    }

    this.group.visible = true;
  }

  update(
    dt: number,
    time: number,
    follow?: { x: number; y: number; z: number; yaw: number } | null,
  ): void {
    if (this.disposed || !this._active) {
      if (this.group.visible) this.group.visible = false;
      return;
    }

    const step = Math.max(0, Math.min(0.1, dt));
    this.atkTimer += step;

    const tx = follow ? follow.x : this.syncedX;
    const ty = follow ? follow.y : this.syncedY;
    const tz = follow ? follow.z : this.syncedZ;
    const tyaw = follow ? follow.yaw : this.syncedYaw;

    const posAlpha = step > 0 ? 1 - Math.exp(-16 * step) : 1;
    const yawAlpha = step > 0 ? 1 - Math.exp(-14 * step) : 1;
    const prevX = this.curX;
    const prevZ = this.curZ;
    this.curX = lerp(this.curX, tx, posAlpha);
    this.curY = lerp(this.curY, ty, posAlpha);
    this.curZ = lerp(this.curZ, tz, posAlpha);
    this.curYaw = lerpAngle(this.curYaw, tyaw, yawAlpha);

    const instSpeed = step > 1e-4 ? Math.hypot(this.curX - prevX, this.curZ - prevZ) / step : 0;
    this.moveSpeed = lerp(this.moveSpeed, instSpeed, step > 0 ? 1 - Math.exp(-10 * step) : 1);
    const speedK = clamp(this.moveSpeed / 6.0, 0, 1);
    this.hoverPhase += step * (2.8 + speedK * 4.5);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 storm overdrive blend (0 = Phase 1 cyan-silver, 1 = Phase 2 Tempest Eye cyan-gold overdrive)
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    // Default stance (`atkState = 0`): regal floating hover-stance
    let rigY = 0.24 + Math.sin(time * 2.6) * 0.08 + p2 * 0.18;
    let rigRx = 0.04 + speedK * 0.14;
    let rigRy = 0;
    let rigRz = 0;

    let torsoRx = 0.05 + speedK * 0.10;
    let torsoRy = -0.18;
    let headRx = -0.05;

    let armRRx = 0.24 + Math.sin(time * 2.6) * 0.05;
    let armRRy = -0.14;
    let armRRz = 0.30;

    let armLRx = -0.18 + Math.sin(this.hoverPhase) * 0.14;
    let armLRz = -0.28;

    let halberdRx = 0.52;
    let halberdRy = 0;
    let halberdRz = -0.16;

    // Hovering tucked-leg poise
    let legLRx = 0.14 + Math.sin(this.hoverPhase) * 0.14 + speedK * 0.24;
    let legRRx = 0.26 - Math.sin(this.hoverPhase) * 0.12 + speedK * 0.18;

    let capeARx = 0.34 + speedK * 0.56 + Math.sin(time * 4.2) * 0.08 + p2 * 0.16;
    let capeBRx = 0.24 + speedK * 0.44 + Math.sin(time * 4.9 - 0.8) * 0.12 + p2 * 0.15;

    let energyBoost = 1.0 + p2 * 0.30 + lowHpRage * 0.14;
    let haloSpeed = 1.45 + p2 * 1.85;
    let haloScale = 1.0 + p2 * 0.20 + Math.sin(time * (2.8 + p2 * 2.6)) * (0.04 + p2 * 0.05);
    let showGlint = false;
    let glintScale = 1.0;

    switch (this._atkState) {
      case 1: {
        // 1 = Horizontal lightning-joust thrust: streamlined forward lance charge
        const u = clamp(this.atkTimer / 0.30, 0, 1);
        const thrust = 1 - Math.pow(1 - u, 3);
        rigY = 0.32 + p2 * 0.14;
        rigRx = lerp(0.14, 0.38, thrust);
        torsoRx = lerp(0.08, 0.28, thrust);
        torsoRy = lerp(-0.34, 0.24, thrust);
        headRx = -0.22;
        armRRx = lerp(-0.55, -1.42, thrust);
        armRRy = lerp(-0.18, 0.08, thrust);
        armRRz = lerp(0.42, 0.08, thrust);
        halberdRx = lerp(1.18, 1.54, thrust);
        halberdRz = 0;
        armLRx = lerp(-0.45, 0.78, thrust);
        armLRz = -0.52;
        legLRx = 0.54;
        legRRx = 0.36;
        capeARx = 1.12 + Math.sin(time * 14) * 0.08;
        capeBRx = 0.76 + Math.cos(time * 16) * 0.12;
        energyBoost = 1.65 + (1 - u) * 0.35;
        haloSpeed = 3.6 + p2 * 2.2;
        showGlint = u < 0.75;
        glintScale = 0.95 + Math.sin(u * Math.PI) * 0.55;
        break;
      }
      case 2: {
        // 2 = Wide spinning halberd sweep: blistering 360-deg storm whirlwind
        this.spinAngle += step * (14.5 + p2 * 4.5);
        rigY = 0.38 + p2 * 0.16;
        rigRx = 0.16;
        rigRy = this.spinAngle;
        rigRz = 0.14;
        torsoRx = 0.18;
        torsoRy = 0.30;
        armRRx = -1.24;
        armRRy = 0.32;
        armRRz = 1.28;
        halberdRx = 1.15;
        halberdRz = 0.42;
        armLRx = -0.82;
        armLRz = -1.04;
        legLRx = 0.32;
        legRRx = -0.24;
        capeARx = 1.04 + Math.sin(time * 16) * 0.09;
        capeBRx = 0.68 + Math.cos(time * 16) * 0.12;
        energyBoost = 1.60 + p2 * 0.35;
        haloSpeed = 4.6 + p2 * 2.5;
        break;
      }
      case 3: {
        // 3 = Leaping skyward spear-throw windup: vaults high, arches back, halberd cocked like a thunderbolt
        const charge = clamp(this.atkTimer / 0.42, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(time * 20);
        rigY = lerp(0.55, 1.32, smoothstep(0, 1, charge)) + p2 * 0.16;
        rigRx = lerp(0.0, -0.14, charge);
        torsoRx = -0.28 * charge;
        torsoRy = -0.58 * charge;
        headRx = -0.16;
        armRRx = lerp(-0.6, -2.55, charge);
        armRRy = -0.26;
        armRRz = 0.42;
        halberdRx = lerp(0.55, 0.36, charge);
        halberdRz = 0.12;
        armLRx = lerp(-0.4, -1.28, charge);
        armLRz = -0.36;
        legLRx = -0.28 * charge;
        legRRx = 0.48 * charge;
        capeARx = 0.72 + charge * 0.34;
        capeBRx = 0.54 + Math.sin(time * 11) * 0.14;
        energyBoost = 1.55 + charge * 0.50;
        haloSpeed = 3.2 + charge * 2.4;
        showGlint = true;
        glintScale = 0.85 + charge * 0.75 + pulse * 0.25;
        break;
      }
      case 4: {
        // 4 = Dramatic Phase-2 cutscene skyward spear raise: ascends with blazing halberd aimed straight into the clouds
        rigY = 1.46 + Math.sin(time * 3.4) * 0.14;
        rigRx = -0.08;
        torsoRx = -0.22;
        torsoRy = 0;
        headRx = -0.30;
        armRRx = -3.02;
        armRRy = 0;
        armRRz = 0.14;
        halberdRx = 0.02;
        halberdRz = -0.12;
        armLRx = -2.68;
        armLRz = -0.38;
        legLRx = 0.22 + Math.sin(time * 2.8) * 0.06;
        legRRx = 0.34 - Math.sin(time * 2.8) * 0.06;
        capeARx = 0.86 + Math.sin(time * 9.5) * 0.14;
        capeBRx = 0.64 + Math.cos(time * 10.5) * 0.18;
        energyBoost = 2.05;
        haloSpeed = 5.8;
        haloScale = 1.44 + Math.sin(time * 7.2) * 0.11;
        showGlint = true;
        glintScale = 1.35 + Math.sin(time * 14) * 0.26;
        break;
      }
      case 5: {
        // 5 = Storm-eye channeling: levitates with arms flung wide open, summoning tempest judgment
        const surge = 0.5 + 0.5 * Math.sin(time * 12);
        rigY = 0.94 + Math.sin(time * 4.2) * 0.10 + p2 * 0.18;
        rigRx = -0.06;
        torsoRx = -0.18;
        torsoRy = 0;
        headRx = -0.22;
        armRRx = -0.46;
        armRRy = -0.22;
        armRRz = 1.32;
        halberdRx = 0.24;
        halberdRz = -0.28;
        armLRx = -0.46;
        armLRz = -1.32;
        legLRx = 0.20 + Math.sin(time * 3.2) * 0.06;
        legRRx = 0.28 - Math.sin(time * 3.2) * 0.06;
        capeARx = 0.96 + Math.sin(time * 11) * 0.14;
        capeBRx = 0.72 + Math.cos(time * 12) * 0.16;
        energyBoost = 1.88 + surge * 0.28;
        haloSpeed = 5.2 + p2 * 2.0;
        haloScale = 1.32 + surge * 0.12;
        showGlint = true;
        glintScale = 1.15 + surge * 0.32;
        break;
      }
      default:
        break;
    }

    // Crisp joint articulation
    const poseK = step > 0 ? 1 - Math.exp(-18 * step) : 1;
    this.rig.position.y = lerp(this.rig.position.y, rigY, poseK);
    this.rig.rotation.x = lerp(this.rig.rotation.x, rigRx, poseK);
    this.rig.rotation.y = this._atkState === 2 ? rigRy : lerpAngle(this.rig.rotation.y, rigRy, poseK);
    this.rig.rotation.z = lerp(this.rig.rotation.z, rigRz, poseK);

    this.torso.rotation.x = lerp(this.torso.rotation.x, torsoRx, poseK);
    this.torso.rotation.y = lerp(this.torso.rotation.y, torsoRy, poseK);
    this.head.rotation.x = lerp(this.head.rotation.x, headRx, poseK);

    this.armR.rotation.x = lerp(this.armR.rotation.x, armRRx, poseK);
    this.armR.rotation.y = lerp(this.armR.rotation.y, armRRy, poseK);
    this.armR.rotation.z = lerp(this.armR.rotation.z, armRRz, poseK);

    this.armL.rotation.x = lerp(this.armL.rotation.x, armLRx, poseK);
    this.armL.rotation.z = lerp(this.armL.rotation.z, armLRz, poseK);

    this.halberdGroup.rotation.x = lerp(this.halberdGroup.rotation.x, halberdRx, poseK);
    this.halberdGroup.rotation.y = lerp(this.halberdGroup.rotation.y, halberdRy, poseK);
    this.halberdGroup.rotation.z = lerp(this.halberdGroup.rotation.z, halberdRz, poseK);

    this.legL.rotation.x = lerp(this.legL.rotation.x, legLRx, poseK);
    this.legR.rotation.x = lerp(this.legR.rotation.x, legRRx, poseK);

    this.capeA.rotation.x = lerp(this.capeA.rotation.x, capeARx, poseK);
    this.capeB.rotation.x = lerp(this.capeB.rotation.x, capeBRx, poseK);

    // Rotating 8-segment HDR electric back-halo & counter-rotating inner gold coil
    this.backHalo.rotation.z += step * haloSpeed;
    this.backHalo.rotation.y = Math.sin(time * 1.6) * 0.16;
    this.backHalo.scale.setScalar(haloScale);
    this.backHaloInner.rotation.z -= step * (haloSpeed * 1.45);

    // Halberd inductor ring spin & crackling prong arcs
    this.inductorRing.rotation.x += step * (3.4 + p2 * 3.8);
    for (let i = 0; i < this.halberdArcs.length; i++) {
      const arc = this.halberdArcs[i];
      arc.rotation.y = time * (5.2 + i * 1.7) + i * 2.1;
      const flicker = 0.72 + 0.42 * Math.sin(time * (19 + i * 7) + i * 1.9);
      arc.scale.set(flicker, 1.0, flicker);
    }

    // Phase-1 electric cyan-silver -> Phase-2 Tempest Eye crisp cyan-gold HDR (strictly clamped <= 2.1, cyan trim <= 2.0)
    const boostK = 0.88 + clamp(energyBoost - 1.0, 0, 1.2) * 0.22;
    setClampedRGB(
      this.prongEdgeMat.color,
      lerp(0.28, 0.56, p2) * boostK,
      lerp(1.36, 1.70, p2) * boostK,
      lerp(1.78, 1.98, p2) * boostK,
      2.0,
    );
    setClampedRGB(
      this.spearCoreMat.color,
      lerp(1.60, 1.98, p2) * boostK,
      lerp(1.22, 1.56, p2) * boostK,
      lerp(0.38, 0.56, p2) * boostK,
      2.1,
    );
    setClampedRGB(
      this.crackleMat.color,
      lerp(0.38, 0.64, p2) * boostK,
      lerp(1.40, 1.72, p2) * boostK,
      lerp(1.78, 1.98, p2) * boostK,
      2.0,
    );

    setClampedRGB(this.haloSegMat.color, lerp(0.22, 0.48, p2), lerp(1.28, 1.62, p2), lerp(1.78, 1.98, p2), 2.0);
    setClampedRGB(this.haloGoldMat.color, lerp(1.58, 2.02, p2), lerp(1.16, 1.50, p2), lerp(0.30, 0.44, p2), 2.1);
    setClampedRGB(this.coilGlowMat.color, lerp(0.26, 0.52, p2), lerp(1.32, 1.62, p2), lerp(1.76, 1.96, p2), 2.0);

    const corePulse = 0.92 + Math.sin(time * (4.2 + p2 * 3.6)) * 0.10 + p2 * 0.14;
    setClampedRGB(
      this.chestCoreMat.color,
      lerp(0.24, 0.50, p2) * corePulse,
      lerp(1.36, 1.66, p2) * corePulse,
      lerp(1.78, 1.98, p2) * corePulse,
      2.05,
    );

    const visorPulse = 0.94 + p2 * 0.12 + (showGlint ? 0.08 : 0);
    setClampedRGB(
      this.visorMat.color,
      lerp(0.45, 0.72, p2) * visorPulse,
      lerp(1.52, 1.78, p2) * visorPulse,
      1.92 * visorPulse,
      2.1,
    );

    // 4-point HDR storm glint flare
    this.halberdGlint.visible = showGlint;
    if (showGlint) {
      this.halberdGlint.scale.setScalar(glintScale);
      this.halberdGlint.rotation.z = time * 2.8;
      this.glintMat.opacity = 0.96;
    } else {
      this.glintMat.opacity = 0;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hide();
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
