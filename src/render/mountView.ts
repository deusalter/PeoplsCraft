// Articulated 3D Rideable Mount Models rendered in rich voxel-sculpture style
// directly underneath the riding player:
// 1. `ash_hound_whistle`   — Cinder Hound (obsidian-charcoal war-hound with molten vents & 4-leg gallop)
// 2. `cloud_strider_bridle` — Sky-Strider (azure-ivory storm-raptor with flaring wings & cyan plumes)
// 3. `astral_hoverboard`   — Sundered Skiff (floating crescent obsidian-gold hoverboard with plasma thrusters)
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

export type MountKey = 'ash_hound_whistle' | 'cloud_strider_bridle' | 'astral_hoverboard';

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function isMountKey(key: string | null): key is MountKey {
  return key === 'ash_hound_whistle' || key === 'cloud_strider_bridle' || key === 'astral_hoverboard';
}

/** Bakes directional + rim vertex shading onto a geometry (scene uses custom shaders without Three.js lights). */
function bakeShadedGeo(
  geo: THREE.BufferGeometry,
  base: readonly [number, number, number],
  rim: readonly [number, number, number] = [0.22, 0.16, 0.28],
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = nrm.count;
  const col = new Float32Array(count * 3);
  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.51;
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const lit = 0.56 + 0.54 * smoothstep(-0.55, 0.85, ndl);
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 2.0) * 0.24 + Math.max(0, ny) * 0.10;
    col[i * 3] = base[0] * lit + rim[0] * rimAmt;
    col[i * 3 + 1] = base[1] * lit + rim[1] * rimAmt;
    col[i * 3 + 2] = base[2] * lit + rim[2] * rimAmt;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Sculpted crescent hoverboard deck centered in XZ (length 2.1 along -Z..+Z, width 0.85 along X). */
function buildCrescentDeckGeo(): THREE.BufferGeometry {
  const segs = 12;
  const ringVerts = 4; // top-L, top-R, bot-R, bot-L
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = nose (-Z), 1 = stern (+Z)
    const z = lerp(-1.05, 1.05, u);
    // Sleek crescent silhouette: pointed nose prow, full waist, notched twin-prong stern
    const halfW = u < 0.32
      ? 0.425 * Math.pow(u / 0.32, 0.62)
      : u < 0.78
        ? 0.425 * (1 - 0.12 * ((u - 0.32) / 0.46))
        : 0.374 * (1 - 0.34 * ((u - 0.78) / 0.22));
    const liftY = u < 0.22 ? Math.pow(1 - u / 0.22, 1.8) * 0.14 : 0;
    const thick = lerp(0.05, 0.13, Math.sin(u * Math.PI));

    const b = i * ringVerts;
    // 0: top-left
    pos[(b + 0) * 3] = -halfW; pos[(b + 0) * 3 + 1] = liftY + thick * 0.55; pos[(b + 0) * 3 + 2] = z;
    // 1: top-right
    pos[(b + 1) * 3] = halfW; pos[(b + 1) * 3 + 1] = liftY + thick * 0.55; pos[(b + 1) * 3 + 2] = z;
    // 2: bottom-right
    pos[(b + 2) * 3] = halfW * 0.78; pos[(b + 2) * 3 + 1] = liftY - thick * 0.45; pos[(b + 2) * 3 + 2] = z;
    // 3: bottom-left
    pos[(b + 3) * 3] = -halfW * 0.78; pos[(b + 3) * 3 + 1] = liftY - thick * 0.45; pos[(b + 3) * 3 + 2] = z;

    if (i < segs) {
      const nb = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }
  // Stern end-cap
  const last = segs * ringVerts;
  idx.push(last, last + 2, last + 1, last, last + 3, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Open-base plasma thruster exhaust cone stretching along +Z from nozzle z = 0 to tip z = length. */
function buildThrusterConeGeo(radius: number, length: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, length, 10, 1, true);
  // Default ConeGeometry apex is at +Y, base at -Y; rotate +X by +90 deg so base is at z = 0 and apex at +Z
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0, length * 0.5);
  return geo;
}

export class MountView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Local rig pivot for smooth turn banking, vy pitch tilt, and first-person offset
  private readonly rigPivot = new THREE.Group();

  // 3 distinct pre-allocated mount sub-groups (all face local -Z forward)
  private readonly houndGroup = new THREE.Group();
  private readonly striderGroup = new THREE.Group();
  private readonly boardGroup = new THREE.Group();

  // Cinder Hound articulated limbs & HDR mats
  private readonly houndBody = new THREE.Group();
  private readonly houndHead = new THREE.Group();
  private readonly legFL = new THREE.Group();
  private readonly legFR = new THREE.Group();
  private readonly legBL = new THREE.Group();
  private readonly legBR = new THREE.Group();
  private readonly houndTail = new THREE.Group();
  private readonly houndFlameTip: THREE.Mesh;
  private readonly houndEmberMat: THREE.MeshBasicMaterial;
  private readonly houndFlameMat: THREE.MeshBasicMaterial;

  // Sky-Strider articulated limbs & HDR mats
  private readonly striderBody = new THREE.Group();
  private readonly striderHead = new THREE.Group();
  private readonly striderLegL = new THREE.Group();
  private readonly striderLegR = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly striderTail = new THREE.Group();
  private readonly striderCyanMat: THREE.MeshBasicMaterial;
  private readonly striderFeatherGlowMat: THREE.MeshBasicMaterial;

  // Astral Hoverboard articulated parts & HDR mats
  private readonly boardHull = new THREE.Group();
  private readonly antiGravRingF: THREE.Mesh;
  private readonly antiGravRingR: THREE.Mesh;
  private readonly thrusterL = new THREE.Group();
  private readonly thrusterR = new THREE.Group();
  private readonly boardRiftMat: THREE.MeshBasicMaterial;
  private readonly boardRingMat: THREE.MeshBasicMaterial;
  private readonly thrusterOuterMat: THREE.MeshBasicMaterial;
  private readonly thrusterCoreMat: THREE.MeshBasicMaterial;

  // State & animation accumulators
  private _activeMount: MountKey | null = null;
  private prevYaw = 0;
  private hasPrevYaw = false;
  private smoothBank = 0;
  private smoothPitch = 0;
  private gallopPhase = 0;
  private stridePhase = 0;
  private wingPhase = 0;
  private wingFlare = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // =========================================================================
    // 1. CINDER HOUND (`ash_hound_whistle`) — length 1.9, height 0.95
    // =========================================================================
    this.houndGroup.name = 'ash_hound_whistle';
    this.houndGroup.visible = false;

    const CHARCOAL: readonly [number, number, number] = [0.11, 0.10, 0.13];
    const OBSIDIAN_DARK: readonly [number, number, number] = [0.065, 0.06, 0.085];
    const EMBER_GOLD: readonly [number, number, number] = [0.88, 0.56, 0.22];
    const EMBER_RIM: readonly [number, number, number] = [0.46, 0.22, 0.08];

    this.houndEmberMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.houndEmberMat.color.setRGB(3.2, 1.1, 0.25);

    this.houndFlameMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.houndFlameMat.color.setRGB(3.6, 1.35, 0.30);

    this.houndBody.position.set(0, 0.56, 0);

    // Main sculpted war-hound torso (~1.25 torso + muzzle + tail = 1.9 total length, shoulder height ~0.95)
    const houndChestGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.62, 0.44, 0.68), CHARCOAL, EMBER_RIM));
    const houndWaistGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.48, 0.34, 0.56), OBSIDIAN_DARK, EMBER_RIM));
    const houndHaunchGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.54, 0.38, 0.38), CHARCOAL, EMBER_RIM));
    const saddleGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.56, 0.09, 0.48), EMBER_GOLD, EMBER_RIM));
    const pauldronGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.18, 0.28, 0.46), EMBER_GOLD, EMBER_RIM));
    const spineVentGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.07, 0.16));

    const hChest = new THREE.Mesh(houndChestGeo, shadedMat);
    hChest.position.set(0, 0.06, -0.28);
    const hWaist = new THREE.Mesh(houndWaistGeo, shadedMat);
    hWaist.position.set(0, 0.03, 0.22);
    const hHaunch = new THREE.Mesh(houndHaunchGeo, shadedMat);
    hHaunch.position.set(0, 0.04, 0.48);
    const hSaddle = new THREE.Mesh(saddleGeo, shadedMat);
    hSaddle.position.set(0, 0.29, 0.05);

    // Armored ember-gold shoulder plates
    const hPauldronL = new THREE.Mesh(pauldronGeo, shadedMat);
    hPauldronL.position.set(-0.34, 0.12, -0.34);
    hPauldronL.rotation.z = 0.22;
    const hPauldronR = new THREE.Mesh(pauldronGeo, shadedMat);
    hPauldronR.position.set(0.34, 0.12, -0.34);
    hPauldronR.rotation.z = -0.22;

    this.houndBody.add(hChest, hWaist, hHaunch, hSaddle, hPauldronL, hPauldronR);

    // Blazing HDR molten-orange spine vents along back
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(spineVentGeo, this.houndEmberMat);
      vent.position.set(0, 0.27 - v * 0.012, -0.44 + v * 0.28);
      vent.rotation.x = -0.25;
      this.houndBody.add(vent);
    }

    // Sculpted War-Hound Head & Muzzle (reaching local -Z ~ -0.98)
    this.houndHead.position.set(0, 0.24, -0.62);
    const hNeckGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.38, 0.30, 0.34), CHARCOAL, EMBER_RIM));
    const hSkullGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.40, 0.28, 0.36), CHARCOAL, EMBER_RIM));
    const hMuzzleGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.24, 0.18, 0.32), OBSIDIAN_DARK, EMBER_RIM));
    const hJawGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.20, 0.07, 0.26), EMBER_GOLD, EMBER_RIM));
    const hEarGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.07, 0.22, 4), CHARCOAL, EMBER_RIM));
    const hEyeGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.05, 0.10));

    const hNeck = new THREE.Mesh(hNeckGeo, shadedMat);
    hNeck.position.set(0, -0.02, 0.04);
    hNeck.rotation.x = 0.38;
    const hSkull = new THREE.Mesh(hSkullGeo, shadedMat);
    hSkull.position.set(0, 0.12, -0.14);
    const hMuzzle = new THREE.Mesh(hMuzzleGeo, shadedMat);
    hMuzzle.position.set(0, 0.08, -0.38);
    const hJaw = new THREE.Mesh(hJawGeo, shadedMat);
    hJaw.position.set(0, -0.02, -0.35);

    const hEarL = new THREE.Mesh(hEarGeo, shadedMat);
    hEarL.position.set(-0.14, 0.32, -0.08);
    hEarL.rotation.set(-0.28, 0, 0.22);
    const hEarR = new THREE.Mesh(hEarGeo, shadedMat);
    hEarR.position.set(0.14, 0.32, -0.08);
    hEarR.rotation.set(-0.28, 0, -0.22);

    const hEyeL = new THREE.Mesh(hEyeGeo, this.houndEmberMat);
    hEyeL.position.set(-0.17, 0.16, -0.26);
    const hEyeR = new THREE.Mesh(hEyeGeo, this.houndEmberMat);
    hEyeR.position.set(0.17, 0.16, -0.26);

    this.houndHead.add(hNeck, hSkull, hMuzzle, hJaw, hEarL, hEarR, hEyeL, hEyeR);
    this.houndBody.add(this.houndHead);

    // Articulated 4 Running Legs (`legFL`, `legFR`, `legBL`, `legBR`)
    const legUpperGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.15, 0.32, 0.18), CHARCOAL, EMBER_RIM));
    const legLowerGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.12, 0.30, 0.14), OBSIDIAN_DARK, EMBER_RIM));
    const legCuffGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.16, 0.10, 0.18), EMBER_GOLD, EMBER_RIM));
    const pawGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.15, 0.08, 0.22), OBSIDIAN_DARK, EMBER_RIM));

    const buildHoundLeg = (leg: THREE.Group, name: string, lx: number, lz: number): void => {
      leg.name = name;
      leg.position.set(lx, -0.04, lz);
      const upper = new THREE.Mesh(legUpperGeo, shadedMat);
      upper.position.set(0, -0.14, 0);
      const lower = new THREE.Mesh(legLowerGeo, shadedMat);
      lower.position.set(0, -0.38, 0.03);
      const cuff = new THREE.Mesh(legCuffGeo, shadedMat);
      cuff.position.set(0, -0.32, 0.02);
      const paw = new THREE.Mesh(pawGeo, shadedMat);
      paw.position.set(0, -0.50, -0.02);
      leg.add(upper, lower, cuff, paw);
      this.houndBody.add(leg);
    };
    buildHoundLeg(this.legFL, 'legFL', -0.26, -0.38);
    buildHoundLeg(this.legFR, 'legFR', 0.26, -0.38);
    buildHoundLeg(this.legBL, 'legBL', -0.24, 0.44);
    buildHoundLeg(this.legBR, 'legBR', 0.24, 0.44);

    // Flickering Flame-Tipped Tail
    this.houndTail.name = 'houndTail';
    this.houndTail.position.set(0, 0.16, 0.66);
    const tailSegGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.10, 0.10, 0.36), CHARCOAL, EMBER_RIM));
    const tailFlameGeo = trackGeo(new THREE.OctahedronGeometry(0.14, 0));
    const tailSeg = new THREE.Mesh(tailSegGeo, shadedMat);
    tailSeg.position.set(0, 0.04, 0.16);
    tailSeg.rotation.x = 0.26;
    this.houndFlameTip = new THREE.Mesh(tailFlameGeo, this.houndFlameMat);
    this.houndFlameTip.position.set(0, 0.14, 0.38);
    this.houndFlameTip.scale.set(0.85, 1.35, 1.45);
    this.houndTail.add(tailSeg, this.houndFlameTip);
    this.houndBody.add(this.houndTail);

    this.houndGroup.add(this.houndBody);

    // =========================================================================
    // 2. SKY-STRIDER (`cloud_strider_bridle`) — height 1.15 storm-raptor
    // =========================================================================
    this.striderGroup.name = 'cloud_strider_bridle';
    this.striderGroup.visible = false;

    const AZURE: readonly [number, number, number] = [0.16, 0.44, 0.78];
    const AZURE_DEEP: readonly [number, number, number] = [0.09, 0.24, 0.50];
    const IVORY: readonly [number, number, number] = [0.92, 0.90, 0.82];
    const GOLD_BEAK: readonly [number, number, number] = [0.94, 0.76, 0.30];
    const SKY_RIM: readonly [number, number, number] = [0.22, 0.48, 0.68];

    this.striderCyanMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.striderCyanMat.color.setRGB(0.9, 2.8, 4.2);

    this.striderFeatherGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.striderFeatherGlowMat.color.setRGB(0.9, 2.8, 4.2);

    this.striderBody.position.set(0, 0.72, 0);

    const strTorsoGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.50, 0.38, 0.86), AZURE, SKY_RIM));
    const strBreastGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.42, 0.28, 0.54), IVORY, SKY_RIM));
    const strSaddleGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.46, 0.08, 0.44), GOLD_BEAK, SKY_RIM));

    const sTorso = new THREE.Mesh(strTorsoGeo, shadedMat);
    sTorso.position.set(0, 0.04, 0.02);
    sTorso.rotation.x = 0.14;
    const sBreast = new THREE.Mesh(strBreastGeo, shadedMat);
    sBreast.position.set(0, -0.06, -0.14);
    const sSaddle = new THREE.Mesh(strSaddleGeo, shadedMat);
    sSaddle.position.set(0, 0.24, 0.06);
    this.striderBody.add(sTorso, sBreast, sSaddle);

    // Crested Beak Head + Electric Cyan Crest Plumes (`rgb(0.9, 2.8, 4.2)`)
    this.striderHead.position.set(0, 0.26, -0.44);
    const sNeckGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.22, 0.36, 0.24), IVORY, SKY_RIM));
    const sSkullGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.26, 0.22, 0.30), AZURE, SKY_RIM));
    const sBeakGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.09, 0.28, 4), GOLD_BEAK, SKY_RIM));
    const sEyeGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.05, 0.08));
    const sPlumeGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.07, 0.38));

    const sNeck = new THREE.Mesh(sNeckGeo, shadedMat);
    sNeck.position.set(0, 0.04, 0.04);
    sNeck.rotation.x = 0.32;
    const sSkull = new THREE.Mesh(sSkullGeo, shadedMat);
    sSkull.position.set(0, 0.22, -0.10);
    const sBeak = new THREE.Mesh(sBeakGeo, shadedMat);
    sBeak.rotation.x = -Math.PI * 0.5;
    sBeak.position.set(0, 0.18, -0.34);

    const sEyeL = new THREE.Mesh(sEyeGeo, this.striderCyanMat);
    sEyeL.position.set(-0.12, 0.25, -0.16);
    const sEyeR = new THREE.Mesh(sEyeGeo, this.striderCyanMat);
    sEyeR.position.set(0.12, 0.25, -0.16);

    // 3 swept electric cyan crest plumes
    for (let p = -1; p <= 1; p++) {
      const plume = new THREE.Mesh(sPlumeGeo, this.striderCyanMat);
      plume.position.set(p * 0.065, 0.33 - Math.abs(p) * 0.03, 0.08);
      plume.rotation.set(0.36 - Math.abs(p) * 0.1, p * 0.16, 0);
      this.striderHead.add(plume);
    }
    this.striderHead.add(sNeck, sSkull, sBeak, sEyeL, sEyeR);
    this.striderBody.add(this.striderHead);

    // Articulated 2 Sprinting Avian Legs
    const sThighGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.14, 0.32, 0.18), AZURE_DEEP, SKY_RIM));
    const sTarsusGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.10, 0.36, 0.10), GOLD_BEAK, SKY_RIM));
    const sTalonGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.18, 0.07, 0.28), GOLD_BEAK, SKY_RIM));

    const buildAvianLeg = (leg: THREE.Group, name: string, lx: number): void => {
      leg.name = name;
      leg.position.set(lx, -0.08, 0.08);
      const thigh = new THREE.Mesh(sThighGeo, shadedMat);
      thigh.position.set(0, -0.14, 0.02);
      thigh.rotation.x = -0.25;
      const tarsus = new THREE.Mesh(sTarsusGeo, shadedMat);
      tarsus.position.set(0, -0.44, 0.04);
      tarsus.rotation.x = 0.22;
      const talon = new THREE.Mesh(sTalonGeo, shadedMat);
      talon.position.set(0, -0.61, -0.04);
      leg.add(thigh, tarsus, talon);
      this.striderBody.add(leg);
    };
    buildAvianLeg(this.striderLegL, 'striderLegL', -0.22);
    buildAvianLeg(this.striderLegR, 'striderLegR', 0.22);

    // Swept-Back Glowing Storm-Feather Wings (`wingL`, `wingR`)
    const wingBaseGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.76, 0.07, 0.42), AZURE, SKY_RIM));
    const wingCovertGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.58, 0.08, 0.24), IVORY, SKY_RIM));
    const wingGlowEdgeGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.04, 0.16));

    const buildWing = (wing: THREE.Group, name: string, side: -1 | 1): void => {
      wing.name = name;
      wing.position.set(side * 0.26, 0.14, -0.06);
      const base = new THREE.Mesh(wingBaseGeo, shadedMat);
      base.position.set(side * 0.38, 0, 0.12);
      const covert = new THREE.Mesh(wingCovertGeo, shadedMat);
      covert.position.set(side * 0.28, 0.03, -0.02);
      const glow = new THREE.Mesh(wingGlowEdgeGeo, this.striderFeatherGlowMat);
      glow.position.set(side * 0.46, -0.01, 0.30);
      wing.add(base, covert, glow);
      this.striderBody.add(wing);
    };
    buildWing(this.wingL, 'wingL', -1);
    buildWing(this.wingR, 'wingR', 1);

    // Feathered Tailfan with Cyan Plumes
    this.striderTail.position.set(0, 0.06, 0.48);
    const tailFanGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.42, 0.06, 0.48), AZURE_DEEP, SKY_RIM));
    const tailStripGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.56));
    const tailFan = new THREE.Mesh(tailFanGeo, shadedMat);
    tailFan.position.set(0, 0, 0.20);
    const tailGlowL = new THREE.Mesh(tailStripGeo, this.striderCyanMat);
    tailGlowL.position.set(-0.14, 0.02, 0.26);
    tailGlowL.rotation.y = -0.16;
    const tailGlowR = new THREE.Mesh(tailStripGeo, this.striderCyanMat);
    tailGlowR.position.set(0.14, 0.02, 0.26);
    tailGlowR.rotation.y = 0.16;
    this.striderTail.add(tailFan, tailGlowL, tailGlowR);
    this.striderBody.add(this.striderTail);

    this.striderGroup.add(this.striderBody);

    // =========================================================================
    // 3. ASTRAL HOVERBOARD (`astral_hoverboard`) — Sundered Skiff (2.1 x 0.85)
    // =========================================================================
    this.boardGroup.name = 'astral_hoverboard';
    this.boardGroup.visible = false;

    const SKIFF_OBSIDIAN: readonly [number, number, number] = [0.08, 0.065, 0.14];
    const SKIFF_GOLD: readonly [number, number, number] = [0.92, 0.74, 0.34];
    const SKIFF_RIM: readonly [number, number, number] = [0.38, 0.14, 0.42];

    this.boardRiftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.boardRiftMat.color.setRGB(3.8, 0.65, 2.6);

    this.boardRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.boardRingMat.color.setRGB(3.6, 1.35, 3.2);

    this.thrusterOuterMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.thrusterOuterMat.color.setRGB(3.8, 0.65, 2.6);

    this.thrusterCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.thrusterCoreMat.color.setRGB(5.6, 3.2, 4.8);

    this.boardHull.position.set(0, 0.24, 0);

    // Sculpted obsidian-gold crescent deck (length 2.1, width 0.85)
    const deckGeo = trackGeo(bakeShadedGeo(buildCrescentDeckGeo(), SKIFF_OBSIDIAN, SKIFF_RIM));
    const deckMesh = new THREE.Mesh(deckGeo, shadedMat);

    // Gilded side rail trims & prow crest
    const railGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.07, 0.09, 1.56), SKIFF_GOLD, SKIFF_RIM));
    const railL = new THREE.Mesh(railGeo, shadedMat);
    railL.position.set(-0.37, 0.03, 0.06);
    railL.rotation.y = 0.05;
    const railR = new THREE.Mesh(railGeo, shadedMat);
    railR.position.set(0.37, 0.03, 0.06);
    railR.rotation.y = -0.05;

    const prowGoldGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.14, 0.36, 4), SKIFF_GOLD, SKIFF_RIM));
    const prowGold = new THREE.Mesh(prowGoldGeo, shadedMat);
    prowGold.rotation.x = -Math.PI * 0.5;
    prowGold.position.set(0, 0.14, -1.04);

    // Carved glowing crimson-violet rift core strip (`rgb(3.8, 0.65, 2.6)`)
    const riftCoreGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.04, 1.58));
    const riftCore = new THREE.Mesh(riftCoreGeo, this.boardRiftMat);
    riftCore.position.set(0, 0.075, -0.02);

    const runeBarGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.03, 0.72));
    const runeL = new THREE.Mesh(runeBarGeo, this.boardRiftMat);
    runeL.position.set(-0.22, 0.065, 0.10);
    const runeR = new THREE.Mesh(runeBarGeo, this.boardRiftMat);
    runeR.position.set(0.22, 0.065, 0.10);

    // Twin canted side stabilizers
    const stabGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.26, 0.05, 0.68), SKIFF_OBSIDIAN, SKIFF_RIM));
    const stabTrimGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.05, 0.06, 0.66), SKIFF_GOLD, SKIFF_RIM));

    const buildStab = (side: -1 | 1): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(side * 0.42, 0.06, 0.46);
      g.rotation.set(0, side * -0.14, side * 0.42);
      g.add(new THREE.Mesh(stabGeo, shadedMat));
      const trim = new THREE.Mesh(stabTrimGeo, shadedMat);
      trim.position.set(side * 0.12, 0.01, 0);
      g.add(trim);
      return g;
    };
    const stabL = buildStab(-1);
    const stabR = buildStab(1);

    // Floating under-deck anti-grav rings
    const ringFGeo = trackGeo(new THREE.TorusGeometry(0.26, 0.032, 6, 24));
    const ringRGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.036, 6, 24));
    this.antiGravRingF = new THREE.Mesh(ringFGeo, this.boardRingMat);
    this.antiGravRingF.rotation.x = Math.PI * 0.5;
    this.antiGravRingF.position.set(0, -0.12, -0.44);
    this.antiGravRingR = new THREE.Mesh(ringRGeo, this.boardRingMat);
    this.antiGravRingR.rotation.x = Math.PI * 0.5;
    this.antiGravRingR.position.set(0, -0.13, 0.42);

    // Twin pulsing HDR plasma thruster exhaust cones at stern (+Z)
    const nozzleGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 8), SKIFF_GOLD, SKIFF_RIM));
    nozzleGeo.rotateX(Math.PI * 0.5);
    const outerConeGeo = trackGeo(buildThrusterConeGeo(0.115, 0.72));
    const coreConeGeo = trackGeo(buildThrusterConeGeo(0.06, 0.48));

    const buildThruster = (tGroup: THREE.Group, name: string, tx: number): void => {
      tGroup.name = name;
      tGroup.position.set(tx, 0.03, 1.06);
      const outer = new THREE.Mesh(outerConeGeo, this.thrusterOuterMat);
      const core = new THREE.Mesh(coreConeGeo, this.thrusterCoreMat);
      tGroup.add(outer, core);
      const nozzle = new THREE.Mesh(nozzleGeo, shadedMat);
      nozzle.position.set(tx, 0.03, 1.00);
      this.boardHull.add(nozzle, tGroup);
    };
    buildThruster(this.thrusterL, 'thrusterL', -0.20);
    buildThruster(this.thrusterR, 'thrusterR', 0.20);

    this.boardHull.add(
      deckMesh,
      railL,
      railR,
      prowGold,
      riftCore,
      runeL,
      runeR,
      stabL,
      stabR,
      this.antiGravRingF,
      this.antiGravRingR,
    );
    this.boardGroup.add(this.boardHull);

    // Assemble hierarchy
    this.rigPivot.add(this.houndGroup, this.striderGroup, this.boardGroup);
    this.group.add(this.rigPivot);
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(this.group);
  }

  get activeMount(): string | null {
    return this._activeMount;
  }

  update(
    dt: number,
    time: number,
    mountKey: string | null,
    x: number,
    y: number,
    z: number,
    yaw: number,
    vx: number,
    vy: number,
    vz: number,
    onGround: boolean,
    firstPerson: boolean,
  ): void {
    if (this.disposed || !isMountKey(mountKey)) {
      this._activeMount = null;
      this.hasPrevYaw = false;
      this.group.visible = false;
      this.houndGroup.visible = false;
      this.striderGroup.visible = false;
      this.boardGroup.visible = false;
      return;
    }

    const switched = this._activeMount !== mountKey;
    this._activeMount = mountKey;
    this.group.visible = true;
    this.houndGroup.visible = mountKey === 'ash_hound_whistle';
    this.striderGroup.visible = mountKey === 'cloud_strider_bridle';
    this.boardGroup.visible = mountKey === 'astral_hoverboard';

    const step = clamp(dt, 0, 0.1);
    const hSpeed = Math.hypot(vx, vz);
    const speedK = clamp(hSpeed / 8.5, 0, 1.4);
    const sprintK = clamp((hSpeed - 4.0) / 7.5, 0, 1);

    // Compute smooth yaw-rate turn banking & vertical-velocity pitch tilt
    let yawRate = 0;
    if (!switched && this.hasPrevYaw && step > 1e-4) {
      yawRate = angleDiff(this.prevYaw, yaw) / step;
    }
    this.prevYaw = yaw;
    this.hasPrevYaw = true;

    const bankMul = mountKey === 'astral_hoverboard' ? 0.22 : 0.13;
    const targetBank = clamp(-yawRate * bankMul * (0.35 + speedK * 0.65), -0.44, 0.44);
    const targetPitch = clamp(vy * 0.042 + (mountKey === 'astral_hoverboard' ? sprintK * 0.08 : 0), -0.34, 0.34);
    const smoothK = switched || step <= 0 ? 1 : 1 - Math.exp(-12 * step);
    this.smoothBank = lerp(this.smoothBank, targetBank, smoothK);
    this.smoothPitch = lerp(this.smoothPitch, targetPitch, smoothK);

    // Position root directly under riding player rotated to `yaw`
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, yaw, 0);

    // First-person shift: push slightly forward (-Z) & downward (-Y) so mount stays clear of camera eye
    const fpZ = firstPerson ? (mountKey === 'astral_hoverboard' ? -0.34 : -0.42) : 0;
    const fpY = firstPerson ? -0.22 : 0;
    this.rigPivot.position.set(0, fpY, fpZ);
    this.rigPivot.rotation.set(this.smoothPitch, 0, this.smoothBank, 'YXZ');

    // Per-mount articulated choreography
    if (mountKey === 'ash_hound_whistle') {
      this.gallopPhase += step * (2.6 + hSpeed * 1.45);
      const stride = Math.min(1, speedK);

      if (onGround) {
        const bounce = Math.abs(Math.sin(this.gallopPhase)) * 0.09 * stride + Math.sin(time * 3.2) * 0.015;
        this.houndBody.position.y = 0.56 + bounce;
        this.houndBody.rotation.x = Math.cos(this.gallopPhase) * 0.11 * stride;
        // Paired bounding war-hound gallop
        const fl = Math.sin(this.gallopPhase) * 0.78 * stride;
        const fr = Math.sin(this.gallopPhase + 0.55) * 0.78 * stride;
        const bl = Math.sin(this.gallopPhase + Math.PI) * 0.84 * stride;
        const br = Math.sin(this.gallopPhase + Math.PI + 0.55) * 0.84 * stride;
        this.legFL.rotation.x = fl;
        this.legFR.rotation.x = fr;
        this.legBL.rotation.x = bl;
        this.legBR.rotation.x = br;
      } else {
        // Midair pounce leap stretch
        this.houndBody.position.y = 0.60;
        this.houndBody.rotation.x = clamp(vy * 0.03, -0.22, 0.22);
        this.legFL.rotation.x = 0.72;
        this.legFR.rotation.x = 0.62;
        this.legBL.rotation.x = -0.82;
        this.legBR.rotation.x = -0.72;
      }

      this.houndHead.rotation.x = -this.houndBody.rotation.x * 0.55 + Math.sin(time * 2.8) * 0.04;
      this.houndTail.rotation.y = Math.sin(time * (4.5 + stride * 5.0)) * 0.28;
      this.houndTail.rotation.x = 0.14 + stride * 0.18;

      // Flickering flame tip & pulsing molten vents
      const flicker = 0.88 + 0.24 * Math.sin(time * 24) + 0.12 * Math.cos(time * 37);
      this.houndFlameTip.scale.set(0.82 * flicker, 1.25 * flicker, (1.35 + sprintK * 0.55) * flicker);
      const emberBoost = 1.0 + sprintK * 0.42 + Math.sin(time * 8.5) * 0.12;
      this.houndEmberMat.color.setRGB(3.2 * emberBoost, 1.1 * emberBoost, 0.25 * emberBoost);
      this.houndFlameMat.color.setRGB(3.6 * flicker, 1.35 * flicker, 0.30 * flicker);
    } else if (mountKey === 'cloud_strider_bridle') {
      this.stridePhase += step * (3.0 + hSpeed * 1.65);
      this.wingPhase += step * (onGround ? 3.5 : 11.5);
      const targetFlare = onGround ? sprintK * 0.30 : 1.0;
      this.wingFlare = lerp(this.wingFlare, targetFlare, switched || step <= 0 ? 1 : 1 - Math.exp(-10 * step));

      const stride = Math.min(1, speedK);
      if (onGround) {
        const bob = Math.abs(Math.sin(this.stridePhase)) * 0.08 * stride + Math.sin(time * 3.0) * 0.02;
        this.striderBody.position.y = 0.72 + bob;
        this.striderBody.rotation.x = 0.06 + stride * 0.14;
        const swing = Math.sin(this.stridePhase) * 0.82 * stride;
        this.striderLegL.rotation.x = swing;
        this.striderLegR.rotation.x = -swing;
      } else {
        // Midair glide/flap lift: legs tuck back underneath
        this.striderBody.position.y = 0.78 + Math.sin(this.wingPhase) * 0.05;
        this.striderBody.rotation.x = clamp(vy * 0.025, -0.18, 0.24);
        this.striderLegL.rotation.x = -0.68;
        this.striderLegR.rotation.x = -0.58;
      }

      // Swept-back wings flare wide & flap dynamically in midair
      const flap = Math.sin(this.wingPhase) * (0.08 + this.wingFlare * 0.62);
      const sweepY = lerp(0.82, 0.12, this.wingFlare);
      const liftZ = lerp(-0.28, 0.12, this.wingFlare) + flap;
      this.wingL.rotation.set(0.10, sweepY, -liftZ);
      this.wingR.rotation.set(0.10, -sweepY, liftZ);

      this.striderHead.rotation.x = -0.06 + Math.sin(this.stridePhase * 2) * 0.04 * stride;
      this.striderTail.rotation.x = Math.sin(time * 5.0) * 0.06 + (onGround ? 0 : -0.16);

      const cyanPulse = 1.0 + (onGround ? sprintK * 0.28 : 0.45) + Math.sin(time * 9.0) * 0.12;
      this.striderCyanMat.color.setRGB(0.9 * cyanPulse, 2.8 * cyanPulse, 4.2 * cyanPulse);
      this.striderFeatherGlowMat.color.setRGB(0.9 * cyanPulse, 2.8 * cyanPulse, 4.2 * cyanPulse);
    } else {
      // Astral Hoverboard (`astral_hoverboard`): floating levitation bob + spinning anti-grav rings + thruster flare
      const hoverBob = Math.sin(time * 3.4) * 0.075 + Math.cos(time * 6.2) * 0.018;
      this.boardHull.position.y = 0.26 + hoverBob + (onGround ? 0 : 0.06);
      this.boardHull.rotation.z = Math.sin(time * 2.4) * 0.03;

      this.antiGravRingF.rotation.z = time * 4.2;
      this.antiGravRingR.rotation.z = -time * 3.4;
      const ringPulse = 0.92 + 0.12 * Math.sin(time * 7.5) + sprintK * 0.18;
      this.antiGravRingF.scale.setScalar(ringPulse);
      this.antiGravRingR.scale.setScalar(ringPulse);

      // Twin plasma thruster exhaust cones elongate sharply when moving fast / sprinting
      const flameFlicker = 0.90 + 0.16 * Math.sin(time * 31) + 0.08 * Math.cos(time * 47);
      const thrustLen = (0.62 + speedK * 0.72 + sprintK * 1.15) * flameFlicker;
      const thrustRad = 0.85 + sprintK * 0.35;
      this.thrusterL.scale.set(thrustRad, thrustRad, thrustLen);
      this.thrusterR.scale.set(thrustRad, thrustRad, thrustLen * (0.94 + 0.12 * Math.sin(time * 27 + 1.1)));

      const riftBoost = 1.0 + sprintK * 0.55 + Math.sin(time * 8.0) * 0.12;
      this.boardRiftMat.color.setRGB(3.8 * riftBoost, 0.65 * riftBoost, 2.6 * riftBoost);
      this.thrusterOuterMat.color.setRGB(3.8 * riftBoost, 0.65 * riftBoost, 2.6 * riftBoost);
      this.thrusterCoreMat.color.setRGB(5.6 * riftBoost, 3.2 * riftBoost, 4.8 * riftBoost);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._activeMount = null;
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
