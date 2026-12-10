// Live In-Combat 3D Armored Eclipse Duelist (`b_moonsword` — Cleft-Moon Duelist):
// Sculpted 3.4-block obsidian-indigo & gilded boss rig wielding a 4.8-block crescent greatsword,
// articulated 2-segment billowing eclipse cape, rotating HDR back-halo, and 6 attack choreographies
// with Phase-2 molten crimson-white overdrive.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function lerpAngle(a: number, b: number, k: number): number {
  return a + angleDiff(a, b) * k;
}

/** Bakes directional + rim vertex shading onto a geometry (scene uses custom shaders without Three.js lights). */
function bakeShadedGeo(
  geo: THREE.BufferGeometry,
  base: readonly [number, number, number],
  rim: readonly [number, number, number] = [0.24, 0.14, 0.42],
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = nrm.count;
  const col = new Float32Array(count * 3);
  const lx = 0.36, ly = 0.78, lz = 0.51;
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const lit = 0.54 + 0.56 * smoothstep(-0.55, 0.85, ndl);
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 2.0) * 0.28 + Math.max(0, ny) * 0.1;
    col[i * 3] = base[0] * lit + rim[0] * rimAmt;
    col[i * 3 + 1] = base[1] * lit + rim[1] * rimAmt;
    col[i * 3 + 2] = base[2] * lit + rim[2] * rimAmt;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Sculpted 3.98-block curved crescent greatsword blade core with fuller bevel shading. */
function buildDuelistBladeGeo(length: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 16;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const curveZ = Math.sin(u * Math.PI * 0.9) * 0.32 - u * u * 0.18;
    const widthProfile = u < 0.72
      ? lerp(0.74, 1.16, Math.sin((u / 0.72) * Math.PI * 0.65))
      : Math.pow(Math.max(0, 1 - (u - 0.72) / 0.28), 0.75) * 1.16;
    const w = maxWidth * widthProfile;
    const th = thickness * Math.pow(1 - u * 0.85, 0.65);

    const spineZ = curveZ - w * 0.36;
    const midZ = curveZ + w * 0.04;
    const edgeZ = curveZ + w * 0.64;

    const base = i * ringVerts;
    // 0: dark obsidian spine (-Z)
    pos[base * 3] = 0; pos[base * 3 + 1] = y; pos[base * 3 + 2] = spineZ;
    col[base * 3] = 0.05; col[base * 3 + 1] = 0.04; col[base * 3 + 2] = 0.12;
    // 1: right fuller ridge (+X)
    pos[(base + 1) * 3] = th; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = midZ;
    col[(base + 1) * 3] = 0.25 + u * 0.12; col[(base + 1) * 3 + 1] = 0.20 + u * 0.09; col[(base + 1) * 3 + 2] = 0.46 + u * 0.16;
    // 2: cutting belly edge (+Z forward)
    pos[(base + 2) * 3] = 0; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = edgeZ;
    col[(base + 2) * 3] = 0.72; col[(base + 2) * 3 + 1] = 0.34; col[(base + 2) * 3 + 2] = 0.68;
    // 3: left fuller ridge (-X)
    pos[(base + 3) * 3] = -th; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = midZ;
    col[(base + 3) * 3] = 0.16 + u * 0.08; col[(base + 3) * 3 + 1] = 0.13 + u * 0.06; col[(base + 3) * 3 + 2] = 0.34 + u * 0.1;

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

/** Blazing HDR razor-edge strip hugging the curved forward belly of the duelist's 4.8-block greatsword. */
function buildDuelistEdgeGeo(length: number, maxWidth: number): THREE.BufferGeometry {
  const segs = 16;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const curveZ = Math.sin(u * Math.PI * 0.9) * 0.32 - u * u * 0.18;
    const widthProfile = u < 0.72
      ? lerp(0.74, 1.16, Math.sin((u / 0.72) * Math.PI * 0.65))
      : Math.pow(Math.max(0, 1 - (u - 0.72) / 0.28), 0.75) * 1.16;
    const w = maxWidth * widthProfile;
    const edgeIn = curveZ + w * 0.44;
    const edgeOut = curveZ + w * 0.80 + (1 - u) * 0.05;
    const bright = 0.62 + 0.38 * Math.sin(u * Math.PI);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = edgeIn;
    pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y + (u > 0.92 ? 0.06 : 0); pos[i1 * 3 + 2] = edgeOut;
    col[i0 * 3] = 0.6 * bright; col[i0 * 3 + 1] = 0.45 * bright; col[i0 * 3 + 2] = 0.72 * bright;
    col[i1 * 3] = 1.0 * bright; col[i1 * 3 + 1] = 0.96 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Tapered fluted cape cloth segment hanging down from y = 0 to y = -height. */
function buildCapeSegmentGeo(topW: number, botW: number, height: number, notched: boolean): THREE.BufferGeometry {
  const segsX = 6;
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
      const notch = notched && v > 0.72
        ? (1 - Math.abs(sx) * 0.72) * 0.22 * ((v - 0.72) / 0.28)
        : 0;
      const x = sx * w * 0.5;
      const y = -v * height + notch;
      const z = -Math.cos(sx * Math.PI * 0.5) * 0.08 - v * 0.08 + Math.sin(u * Math.PI * 4) * 0.03 * v;
      const i = iy * (segsX + 1) + ix;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;

      const edgeTrim = Math.pow(Math.abs(sx), 2.4) * 0.65 + (notched ? Math.pow(v, 2.2) * 0.55 : 0);
      col[i * 3] = 0.08 + edgeTrim * 0.42;
      col[i * 3 + 1] = 0.05 + edgeTrim * 0.12;
      col[i * 3 + 2] = 0.18 + edgeTrim * 0.38;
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

/** Elongated diamond flare beam for the sword crossguard glint. */
function buildGlintDiamondGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5, hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([1, 1, 1, 0.15, 0.06, 0.14, 0.65, 0.45, 0.62, 0.15, 0.06, 0.14, 0.65, 0.45, 0.62]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

export class MoonswordView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Articulated rig hierarchy (standing on y = 0, facing +Z, total height ~3.4 blocks)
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
  private readonly bladeGroup = new THREE.Group();
  private readonly guardMoonRing: THREE.Mesh;
  private readonly swordGlint = new THREE.Group();

  // Animated HDR materials
  private readonly coreSigilMat: THREE.MeshBasicMaterial;
  private readonly visorEyeMat: THREE.MeshBasicMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly haloInnerMat: THREE.MeshBasicMaterial;
  private readonly bladeEdgeMat: THREE.MeshBasicMaterial;
  private readonly guardRingMat: THREE.MeshBasicMaterial;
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
  private walkPhase = 0;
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

    const OBSIDIAN: readonly [number, number, number] = [0.11, 0.09, 0.22];
    const OBSIDIAN_DARK: readonly [number, number, number] = [0.065, 0.055, 0.14];
    const GILDED: readonly [number, number, number] = [0.92, 0.72, 0.34];
    const GOLD_RIM: readonly [number, number, number] = [0.45, 0.34, 0.18];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const bladeCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const capeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // HDR emissive materials (`toneMapped: false` so bloom catches them cleanly)
    this.coreSigilMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.coreSigilMat.color.setRGB(2.6, 0.4, 0.85);

    this.visorEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.visorEyeMat.color.setRGB(4.6, 0.55, 1.15);

    this.haloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.haloMat.color.setRGB(2.2, 1.45, 3.4);

    this.haloInnerMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.haloInnerMat.color.setRGB(3.2, 0.72, 2.25);

    this.bladeEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.bladeEdgeMat.color.setRGB(2.7, 2.15, 3.9);

    this.guardRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.guardRingMat.color.setRGB(3.4, 1.65, 3.2);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.glintMat.color.setRGB(6.2, 1.95, 2.85);

    // ---- 1. Armored Obsidian-Indigo Legs with Gilded Greaves (y = 0..1.20) ----
    const thighGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.30, 0.62, 0.34), OBSIDIAN));
    const kneeGeo = trackGeo(bakeShadedGeo(new THREE.OctahedronGeometry(0.16, 0), GILDED, GOLD_RIM));
    const shinGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.60, 6), OBSIDIAN_DARK));
    const greaveTrimGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.12, 0.52, 0.10), GILDED, GOLD_RIM));
    const bootGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.28, 0.18, 0.46), OBSIDIAN_DARK));

    const buildLeg = (leg: THREE.Group, xPos: number): void => {
      leg.position.set(xPos, 1.20, 0);
      const thigh = new THREE.Mesh(thighGeo, shadedMat);
      thigh.position.set(0, -0.31, 0);
      const knee = new THREE.Mesh(kneeGeo, shadedMat);
      knee.position.set(0, -0.60, 0.16);
      knee.scale.set(0.9, 1.2, 0.75);
      const shin = new THREE.Mesh(shinGeo, shadedMat);
      shin.position.set(0, -0.88, -0.02);
      const trim = new THREE.Mesh(greaveTrimGeo, shadedMat);
      trim.position.set(0, -0.86, 0.14);
      const boot = new THREE.Mesh(bootGeo, shadedMat);
      boot.position.set(0, -1.11, 0.08);
      leg.add(thigh, knee, shin, trim, boot);
    };
    buildLeg(this.legL, 0.24);
    buildLeg(this.legR, -0.24);
    this.rig.add(this.legL, this.legR);

    // ---- 2. Sculpted Armored Torso + Gilded Pauldrons + Glowing Crimson Chest Core Sigil ----
    this.torso.position.set(0, 1.20, 0);

    const waistGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.36, 0.32, 0.34, 6), OBSIDIAN_DARK));
    const beltGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.78, 0.13, 0.48), GILDED, GOLD_RIM));
    const tassetGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.24, 0.56, 0.40), OBSIDIAN));
    const chestGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.96, 0.88, 0.54), OBSIDIAN));
    const pectoralGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.84, 0.44, 0.16), OBSIDIAN_DARK));
    const gorgetGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.34, 0.42, 0.20, 6), GILDED, GOLD_RIM));
    const sigilOuterGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
    const sigilRingGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.032, 6, 20));
    const pauldronGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.46, 0.34, 0.56), OBSIDIAN));
    const pauldronBladeGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.56, 0.12, 0.62), GILDED, GOLD_RIM));

    const waist = new THREE.Mesh(waistGeo, shadedMat);
    waist.position.set(0, 0.18, 0);
    const belt = new THREE.Mesh(beltGeo, shadedMat);
    belt.position.set(0, 0.20, 0.02);
    const tassetL = new THREE.Mesh(tassetGeo, shadedMat);
    tassetL.position.set(0.40, -0.06, 0);
    tassetL.rotation.z = 0.24;
    const tassetR = new THREE.Mesh(tassetGeo, shadedMat);
    tassetR.position.set(-0.40, -0.06, 0);
    tassetR.rotation.z = -0.24;

    const chest = new THREE.Mesh(chestGeo, shadedMat);
    chest.position.set(0, 0.78, 0);
    const pec = new THREE.Mesh(pectoralGeo, shadedMat);
    pec.position.set(0, 0.90, 0.26);
    const gorget = new THREE.Mesh(gorgetGeo, shadedMat);
    gorget.position.set(0, 1.24, 0);

    // Glowing crimson chest core sigil (`rgb(2.6, 0.4, 0.85)`)
    const sigilCore = new THREE.Mesh(sigilOuterGeo, this.coreSigilMat);
    sigilCore.position.set(0, 0.88, 0.35);
    sigilCore.scale.set(0.85, 1.35, 0.45);
    const sigilRing = new THREE.Mesh(sigilRingGeo, this.coreSigilMat);
    sigilRing.position.set(0, 0.88, 0.34);

    // Gilded Pauldrons
    const pauldronL = new THREE.Group();
    pauldronL.position.set(0.64, 1.08, 0);
    pauldronL.rotation.z = -0.26;
    pauldronL.add(new THREE.Mesh(pauldronGeo, shadedMat));
    const pBladeL = new THREE.Mesh(pauldronBladeGeo, shadedMat);
    pBladeL.position.set(0.06, 0.16, 0);
    pBladeL.rotation.z = 0.22;
    pauldronL.add(pBladeL);

    const pauldronR = new THREE.Group();
    pauldronR.position.set(-0.64, 1.08, 0);
    pauldronR.rotation.z = 0.26;
    pauldronR.add(new THREE.Mesh(pauldronGeo, shadedMat));
    const pBladeR = new THREE.Mesh(pauldronBladeGeo, shadedMat);
    pBladeR.position.set(-0.06, 0.16, 0);
    pBladeR.rotation.z = -0.22;
    pauldronR.add(pBladeR);

    this.torso.add(waist, belt, tassetL, tassetR, chest, pec, gorget, sigilCore, sigilRing, pauldronL, pauldronR);

    // ---- 3. Crescent-Horned Eclipse Crown Helmet with Twin Crimson Visor Eyes (y ~2.50..3.42) ----
    this.head.position.set(0, 1.32, 0.02);
    const helmGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.46, 0.50, 0.50), OBSIDIAN));
    const visorGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.40, 0.28, 0.14), OBSIDIAN_DARK));
    const browGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.50, 0.10, 0.54), GILDED, GOLD_RIM));
    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.06));
    const hornBaseGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.08, 0.56, 5), GILDED, GOLD_RIM));
    const hornTipGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.055, 0.36, 5), OBSIDIAN));
    const crownGemGeo = trackGeo(new THREE.OctahedronGeometry(0.09, 0));

    const helm = new THREE.Mesh(helmGeo, shadedMat);
    helm.position.set(0, 0.24, 0);
    const visor = new THREE.Mesh(visorGeo, shadedMat);
    visor.position.set(0, 0.20, 0.24);
    const brow = new THREE.Mesh(browGeo, shadedMat);
    brow.position.set(0, 0.44, 0.02);

    // Twin blazing crimson visor eyes (+Z forward)
    const eyeL = new THREE.Mesh(eyeGeo, this.visorEyeMat);
    eyeL.position.set(0.11, 0.25, 0.31);
    eyeL.rotation.z = 0.2;
    const eyeR = new THREE.Mesh(eyeGeo, this.visorEyeMat);
    eyeR.position.set(-0.11, 0.25, 0.31);
    eyeR.rotation.z = -0.2;

    // Crescent-horned eclipse crown reaching ~3.42 blocks total height
    const hornL = new THREE.Mesh(hornBaseGeo, shadedMat);
    hornL.position.set(0.24, 0.66, 0.04);
    hornL.rotation.z = -0.34;
    const hornLTip = new THREE.Mesh(hornTipGeo, shadedMat);
    hornLTip.position.set(0.26, 0.86, 0.04);
    hornLTip.rotation.z = 0.22;

    const hornR = new THREE.Mesh(hornBaseGeo, shadedMat);
    hornR.position.set(-0.24, 0.66, 0.04);
    hornR.rotation.z = 0.34;
    const hornRTip = new THREE.Mesh(hornTipGeo, shadedMat);
    hornRTip.position.set(-0.26, 0.86, 0.04);
    hornRTip.rotation.z = -0.22;

    const crownGem = new THREE.Mesh(crownGemGeo, this.coreSigilMat);
    crownGem.position.set(0, 0.72, 0.14);

    this.head.add(helm, visor, brow, eyeL, eyeR, hornL, hornLTip, hornR, hornRTip, crownGem);
    this.torso.add(this.head);

    // ---- 4. 2-Segment Articulated Flowing Eclipse Cape (`capeA`, `capeB`) ----
    this.capeA.position.set(0, 1.12, -0.30);
    const capeAGeo = trackGeo(buildCapeSegmentGeo(0.92, 1.24, 1.04, false));
    this.capeA.add(new THREE.Mesh(capeAGeo, capeMat));

    this.capeB.position.set(0, -1.00, -0.06);
    const capeBGeo = trackGeo(buildCapeSegmentGeo(1.24, 1.52, 1.16, true));
    this.capeB.add(new THREE.Mesh(capeBGeo, capeMat));
    this.capeA.add(this.capeB);
    this.torso.add(this.capeA);

    // ---- 5. Rotating Glowing Crescent Back-Halo (`backHalo`) ----
    this.backHalo.position.set(0, 0.94, -0.62);
    const outerCrescentGeo = trackGeo(new THREE.TorusGeometry(1.18, 0.065, 8, 40, Math.PI * 1.55));
    const innerRingGeo = trackGeo(new THREE.TorusGeometry(0.84, 0.036, 6, 32));
    const haloPipGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));

    const outerCrescent = new THREE.Mesh(outerCrescentGeo, this.haloMat);
    outerCrescent.rotation.z = -Math.PI * 0.275;
    const innerRing = new THREE.Mesh(innerRingGeo, this.haloInnerMat);
    this.backHalo.add(outerCrescent, innerRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pip = new THREE.Mesh(haloPipGeo, this.haloMat);
      pip.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
      pip.rotation.z = a;
      pip.scale.set(0.65, 1.45, 0.65);
      this.backHalo.add(pip);
    }
    this.torso.add(this.backHalo);

    // ---- 6. Articulated Arms (`armL` at +X, `armR` at -X wielding 4.8-block Crescent Greatsword) ----
    const upperArmGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.24, 0.50, 0.26), OBSIDIAN));
    const forearmGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.26, 0.48, 0.28), OBSIDIAN_DARK));
    const vambraceGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.29, 0.14, 0.31), GILDED, GOLD_RIM));

    const populateArm = (arm: THREE.Group, xPos: number): void => {
      arm.position.set(xPos, 0.98, 0);
      const upper = new THREE.Mesh(upperArmGeo, shadedMat);
      upper.position.set(0, -0.25, 0);
      const fore = new THREE.Mesh(forearmGeo, shadedMat);
      fore.position.set(0, -0.72, 0.04);
      const cuff = new THREE.Mesh(vambraceGeo, shadedMat);
      cuff.position.set(0, -0.62, 0.04);
      arm.add(upper, fore, cuff);
    };
    populateArm(this.armL, 0.62);
    populateArm(this.armR, -0.62);
    this.torso.add(this.armL, this.armR);

    // ---- 7. 4.8-Block Colossal 3D Crescent Greatsword (`bladeGroup`) in Right Hand ----
    // Pommel (-0.82) + wrapped hilt (-0.74..0) + crossguard (0) + blade (0..3.98) = 4.80 blocks total!
    this.bladeGroup.position.set(0, -0.94, 0.08);

    const bladeGeo = trackGeo(buildDuelistBladeGeo(3.98, 0.56, 0.11));
    const edgeGeo = trackGeo(buildDuelistEdgeGeo(3.98, 0.56));
    const hiltGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.068, 0.078, 0.74, 8), OBSIDIAN_DARK));
    const pommelGeo = trackGeo(bakeShadedGeo(new THREE.OctahedronGeometry(0.14, 0), GILDED, GOLD_RIM));
    const guardWingGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.16, 0.16, 0.54), GILDED, GOLD_RIM));
    const guardCoreGeo = trackGeo(bakeShadedGeo(new THREE.OctahedronGeometry(0.18, 0), GILDED, GOLD_RIM));
    const guardRingGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.032, 6, 24));

    this.bladeGroup.add(new THREE.Mesh(bladeGeo, bladeCoreMat));
    this.bladeGroup.add(new THREE.Mesh(edgeGeo, this.bladeEdgeMat));

    const hilt = new THREE.Mesh(hiltGeo, shadedMat);
    hilt.position.set(0, -0.37, 0);
    const pommel = new THREE.Mesh(pommelGeo, shadedMat);
    pommel.position.set(0, -0.78, 0);

    // Gilded crescent crossguard + floating rotating moon-ring
    const guardFwd = new THREE.Mesh(guardWingGeo, shadedMat);
    guardFwd.position.set(0, 0.05, 0.30);
    guardFwd.rotation.x = -0.34;
    const guardBack = new THREE.Mesh(guardWingGeo, shadedMat);
    guardBack.position.set(0, 0.05, -0.30);
    guardBack.rotation.x = 0.34;
    const guardCore = new THREE.Mesh(guardCoreGeo, shadedMat);
    this.guardMoonRing = new THREE.Mesh(guardRingGeo, this.guardRingMat);
    this.guardMoonRing.position.set(0, 0.04, 0.02);
    this.guardMoonRing.rotation.y = Math.PI * 0.5;

    // Crossguard 4-point HDR glint flare (flashes during windup & domain-shift levitation)
    const gH = new THREE.Mesh(trackGeo(buildGlintDiamondGeo(2.4, 0.24)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildGlintDiamondGeo(2.0, 0.20)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.swordGlint.add(gH, gV);
    this.swordGlint.position.set(0, 0.12, 0.22);
    this.swordGlint.visible = false;

    this.bladeGroup.add(hilt, pommel, guardFwd, guardBack, guardCore, this.guardMoonRing, this.swordGlint);
    this.armR.add(this.bladeGroup);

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
      this.group.visible = false;
      this._atkState = 0;
      this.atkTimer = 0;
      this.moveSpeed = 0;
      return;
    }

    if (atkState !== this._atkState) {
      this._atkState = atkState;
      this.atkTimer = 0;
      if (atkState !== 3) this.spinAngle = 0;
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
    trackedPos?: { x: number; y: number; z: number; yaw: number } | null,
  ): void {
    if (this.disposed || !this._active) {
      if (this.group.visible) this.group.visible = false;
      return;
    }

    const step = Math.max(0, Math.min(0.1, dt));
    this.atkTimer += step;

    // Target transform: prefer live interpolated mob position if client supplied it
    const tx = trackedPos ? trackedPos.x : this.syncedX;
    const ty = trackedPos ? trackedPos.y : this.syncedY;
    const tz = trackedPos ? trackedPos.z : this.syncedZ;
    const tyaw = trackedPos ? trackedPos.yaw : this.syncedYaw;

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
    const speedK = clamp(this.moveSpeed / 5.5, 0, 1);
    this.walkPhase += step * (3.2 + speedK * 6.5);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 overdrive blend (0 = Phase 1 silver-violet, 1 = Phase 2 crimson-white overdrive)
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    // Target pose variables driven by `atkState` (0..5)
    let rigY = 0.04 + Math.sin(time * 2.5) * 0.04 + p2 * 0.16;
    let rigRx = 0;
    let rigRy = 0;
    let rigRz = 0;

    let torsoRx = 0.06 + speedK * 0.12;
    let torsoRy = -0.14;
    let headRx = -0.04;

    let armRRx = 0.34 + Math.sin(time * 2.5) * 0.05;
    let armRRy = -0.16;
    let armRRz = 0.26;

    let armLRx = -0.22 + Math.sin(this.walkPhase) * 0.32 * speedK;
    let armLRz = -0.22;

    let bladeRx = 0.62;
    let bladeRy = 0;
    let bladeRz = -0.14;

    const stride = Math.sin(this.walkPhase) * 0.52 * speedK;
    let legLRx = stride;
    let legRRx = -stride;

    let capeARx = 0.24 + speedK * 0.58 + Math.sin(time * 3.8) * 0.06 + p2 * 0.16;
    let capeBRx = 0.18 + speedK * 0.42 + Math.sin(time * 4.4 - 0.9) * 0.10 + p2 * 0.14;

    let edgeBoost = 1.0 + p2 * 0.28 + lowHpRage * 0.12;
    let haloSpeed = 1.25 + p2 * 1.65;
    let haloScale = 1.0 + p2 * 0.18 + Math.sin(time * (2.6 + p2 * 2.4)) * (0.04 + p2 * 0.05);
    let showGlint = false;
    let glintScale = 1.0;

    switch (this._atkState) {
      case 1: {
        // 1 = Windup raise: colossal sword raised high overhead + crossguard glint flare
        const charge = clamp(this.atkTimer / 0.45, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(time * 18);
        rigY = 0.18 + charge * 0.16 + p2 * 0.16;
        torsoRx = -0.22 * charge;
        torsoRy = -0.46 * charge;
        headRx = -0.12;
        armRRx = lerp(0.1, -2.68, charge);
        armRRy = -0.25;
        armRRz = -0.34;
        bladeRx = -0.24;
        bladeRz = 0.18;
        armLRx = -1.18 * charge;
        armLRz = -0.42;
        legLRx = -0.18;
        legRRx = 0.24;
        capeARx = 0.56 + charge * 0.25;
        capeBRx = 0.44 + Math.sin(time * 9) * 0.12;
        edgeBoost = 1.45 + charge * 0.45;
        showGlint = true;
        glintScale = 0.75 + charge * 0.75 + pulse * 0.25;
        break;
      }
      case 2: {
        // 2 = Diagonal cleave dash: explosive lunge & wide diagonal whip
        const u = clamp(this.atkTimer / 0.34, 0, 1);
        const sw = 1 - Math.pow(1 - u, 3);
        rigY = 0.16 + p2 * 0.12;
        rigRx = 0.34;
        torsoRx = 0.24;
        torsoRy = lerp(-0.56, 0.74, sw);
        armRRx = lerp(-2.45, 0.92, sw);
        armRRy = lerp(-0.2, 0.55, sw);
        armRRz = lerp(-0.38, 0.88, sw);
        bladeRx = lerp(-0.12, 0.92, sw);
        bladeRz = lerp(0.15, -0.45, sw);
        armLRx = 0.65;
        armLRz = -0.48;
        legLRx = 0.46;
        legRRx = 0.24;
        capeARx = 1.02 + Math.sin(time * 12) * 0.08;
        capeBRx = 0.68 + Math.sin(time * 14 - 0.8) * 0.12;
        edgeBoost = 1.65 + (1 - u) * 0.35;
        haloSpeed = 2.8 + p2 * 2.0;
        break;
      }
      case 3: {
        // 3 = Horizontal cross-slash spin: blistering whirlwind arc
        this.spinAngle += step * (14.0 + p2 * 4.0);
        rigY = 0.24 + p2 * 0.14;
        rigRx = 0.16;
        rigRy = this.spinAngle;
        rigRz = 0.12;
        torsoRx = 0.18;
        torsoRy = 0.25;
        armRRx = -1.35;
        armRRy = 0.28;
        armRRz = 1.18;
        bladeRx = 0.96;
        bladeRz = 0.38;
        armLRx = -0.92;
        armLRz = -0.95;
        legLRx = 0.28;
        legRRx = -0.22;
        capeARx = 0.94 + Math.sin(time * 15) * 0.08;
        capeBRx = 0.62 + Math.cos(time * 15) * 0.12;
        edgeBoost = 1.6 + p2 * 0.35;
        haloSpeed = 4.2 + p2 * 2.4;
        break;
      }
      case 4: {
        // 4 = Phase-2 domain-shift levitation: floating skyward with vertical blazing blade
        rigY = 1.18 + Math.sin(time * 3.2) * 0.14;
        rigRx = -0.06;
        torsoRx = -0.20;
        torsoRy = 0;
        headRx = -0.26;
        armRRx = -2.96;
        armRRy = 0;
        armRRz = 0.16;
        bladeRx = 0.04;
        bladeRz = -0.14;
        armLRx = -2.74;
        armLRz = -0.34;
        legLRx = 0.18 + Math.sin(time * 2.6) * 0.06;
        legRRx = 0.28 - Math.sin(time * 2.6) * 0.06;
        capeARx = 0.78 + Math.sin(time * 8.5) * 0.14;
        capeBRx = 0.56 + Math.cos(time * 9.5) * 0.18;
        edgeBoost = 1.95;
        haloSpeed = 5.4;
        haloScale = 1.38 + Math.sin(time * 6.5) * 0.10;
        showGlint = true;
        glintScale = 1.25 + Math.sin(time * 12) * 0.22;
        break;
      }
      case 5: {
        // 5 = Plunge slam: brief apex hover then ferocious overhead drive into the ground
        const u = clamp(this.atkTimer / 0.38, 0, 1);
        const dive = smoothstep(0.22, 0.78, u);
        rigY = u < 0.28 ? lerp(0.75, 1.05, u / 0.28) : lerp(1.05, 0.02, (u - 0.28) / 0.72);
        rigRx = lerp(-0.14, 0.36, dive);
        torsoRx = lerp(-0.24, 0.56, dive);
        torsoRy = 0;
        headRx = lerp(-0.22, 0.24, dive);
        armRRx = lerp(-2.85, 0.58, dive);
        armRRy = 0;
        armRRz = lerp(0.12, -0.18, dive);
        bladeRx = lerp(-0.14, 1.08, dive);
        bladeRz = 0;
        armLRx = lerp(-2.45, 0.42, dive);
        armLRz = lerp(-0.28, 0.18, dive);
        legLRx = lerp(0.24, -0.34, dive);
        legRRx = lerp(0.32, 0.42, dive);
        capeARx = lerp(1.18, 0.86, dive);
        capeBRx = lerp(0.84, 0.58, dive);
        edgeBoost = 1.75;
        haloSpeed = 3.2 + p2 * 2.0;
        break;
      }
      default:
        break;
    }

    // Smooth joint articulation (crisp & responsive)
    const poseK = step > 0 ? 1 - Math.exp(-18 * step) : 1;
    this.rig.position.y = lerp(this.rig.position.y, rigY, poseK);
    this.rig.rotation.x = lerp(this.rig.rotation.x, rigRx, poseK);
    this.rig.rotation.y = this._atkState === 3 ? rigRy : lerpAngle(this.rig.rotation.y, rigRy, poseK);
    this.rig.rotation.z = lerp(this.rig.rotation.z, rigRz, poseK);

    this.torso.rotation.x = lerp(this.torso.rotation.x, torsoRx, poseK);
    this.torso.rotation.y = lerp(this.torso.rotation.y, torsoRy, poseK);
    this.head.rotation.x = lerp(this.head.rotation.x, headRx, poseK);

    this.armR.rotation.x = lerp(this.armR.rotation.x, armRRx, poseK);
    this.armR.rotation.y = lerp(this.armR.rotation.y, armRRy, poseK);
    this.armR.rotation.z = lerp(this.armR.rotation.z, armRRz, poseK);

    this.armL.rotation.x = lerp(this.armL.rotation.x, armLRx, poseK);
    this.armL.rotation.z = lerp(this.armL.rotation.z, armLRz, poseK);

    this.bladeGroup.rotation.x = lerp(this.bladeGroup.rotation.x, bladeRx, poseK);
    this.bladeGroup.rotation.y = lerp(this.bladeGroup.rotation.y, bladeRy, poseK);
    this.bladeGroup.rotation.z = lerp(this.bladeGroup.rotation.z, bladeRz, poseK);

    this.legL.rotation.x = lerp(this.legL.rotation.x, legLRx, poseK);
    this.legR.rotation.x = lerp(this.legR.rotation.x, legRRx, poseK);

    this.capeA.rotation.x = lerp(this.capeA.rotation.x, capeARx, poseK);
    this.capeB.rotation.x = lerp(this.capeB.rotation.x, capeBRx, poseK);

    // Rotating crescent back-halo & sword crossguard moon-ring
    this.backHalo.rotation.z += step * haloSpeed;
    this.backHalo.rotation.y = Math.sin(time * 1.4) * 0.16;
    this.backHalo.scale.setScalar(haloScale);

    this.guardMoonRing.rotation.x += step * (2.8 + p2 * 3.2);

    // Phase-1 silver-violet -> Phase-2 blinding molten crimson-white HDR overdrive
    const edgeR = lerp(2.7, 6.2, p2) * edgeBoost;
    const edgeG = lerp(2.15, 1.25, p2) * edgeBoost;
    const edgeB = lerp(3.9, 2.05, p2) * edgeBoost;
    this.bladeEdgeMat.color.setRGB(edgeR, edgeG, edgeB);

    this.haloMat.color.setRGB(lerp(2.2, 5.4, p2), lerp(1.45, 0.65, p2), lerp(3.4, 1.95, p2));
    this.haloInnerMat.color.setRGB(lerp(3.2, 6.0, p2), lerp(0.72, 1.1, p2), lerp(2.25, 2.35, p2));
    this.guardRingMat.color.setRGB(lerp(3.4, 5.8, p2), lerp(1.65, 0.95, p2), lerp(3.2, 2.1, p2));

    const sigilPulse = 1 + Math.sin(time * (3.6 + p2 * 3.4)) * 0.18 + p2 * 0.55;
    this.coreSigilMat.color.setRGB(2.6 * sigilPulse, 0.4 * sigilPulse, 0.85 * sigilPulse);
    const eyePulse = 1 + p2 * 0.55 + (showGlint ? 0.35 : 0);
    this.visorEyeMat.color.setRGB(4.6 * eyePulse, 0.55 * eyePulse, 1.15 * eyePulse);

    // Crossguard 4-point star-glint visibility & shimmer
    this.swordGlint.visible = showGlint;
    if (showGlint) {
      this.swordGlint.scale.setScalar(glintScale);
      this.swordGlint.rotation.z = time * 2.2;
      this.glintMat.opacity = 0.95;
    } else {
      this.glintMat.opacity = 0;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._active = false;
    this._mobId = -1;
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
