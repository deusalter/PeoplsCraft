// Sculpted, Multi-Joint Articulated 3D Rideable Mount Models rendered directly underneath the riding player:
// 1. `ash_hound_whistle`    — Cinder Hound (lofted volcanic war-hound, obsidian wolf skull, dorsal horns,
//                             molten chest furnace vents, 3-segment bushy ember-tail, 4 multi-joint legs)
// 2. `cloud_strider_bridle` — Sky-Strider Raptor (aerodynamic azure-ivory storm-raptor, curved crest horns,
//                             hooked gilded beak, 2-segment folding feathered wings, articulated talons & tail plumes)
// 3. `astral_hoverboard`    — Sundered Skiff (razor-sculpted crescent obsidian-gold hover-chassis, beveled dorsal
//                             fins, counter-rotating runic grav-rings, clamped HDR thrusters & trailing wake plume)
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  angleDiff,
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
} from './bossRig';

export type MountKey = 'ash_hound_whistle' | 'cloud_strider_bridle' | 'astral_hoverboard';

function isMountKey(key: string | null): key is MountKey {
  return key === 'ash_hound_whistle' || key === 'cloud_strider_bridle' || key === 'astral_hoverboard';
}

interface HorizontalRing {
  /** Local Z coordinate (rings should run from rear +Z to front -Z). */
  z: number;
  rx: number;
  ry: number;
  yOff?: number;
  xOff?: number;
  /** Dorsal ridge protrusion along +Y. */
  topCrest?: number;
  /** Ventral keel protrusion along -Y. */
  botCrest?: number;
  /** Lateral armored facet flare along +-X. */
  sideFlare?: number;
}

/**
 * Lofts a multi-ring faceted horizontal volume along local Z (rear +Z -> front -Z),
 * then bakes Y-up directional + AO + grazing rim shading so dorsal bevels and ventral undercuts pop.
 */
function buildHorizontalLoftGeo(
  rings: readonly HorizontalRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capRear?: boolean;
    capFront?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    bakeColor?: boolean;
  } = {},
): THREE.BufferGeometry {
  // Sort rear (+Z) -> front (-Z) so loft y = -z strictly increases (guarantees outward winding)
  const sorted = [...rings].sort((a, b) => b.z - a.z);
  const loftRings: LoftRing[] = sorted.map((r) => ({
    y: -r.z,
    rx: r.rx,
    rz: r.ry,
    xOff: r.xOff,
    zOff: r.yOff,
    frontCrest: r.topCrest,
    backCrest: r.botCrest,
    sideFlare: r.sideFlare,
  }));

  const geo = buildLoftedArmorGeo(loftRings, sides, base, rim, {
    capBottom: opts.capRear ?? true,
    capTop: opts.capFront ?? true,
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.22,
  });

  // Rigid rotation (-90 deg around X): (x, -z, y) -> (x, y, z)
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  if (opts.bakeColor !== false) {
    bakeSculptedGeo(geo, base, rim, {
      aoStrength: opts.aoStrength ?? 0.26,
      metallicSpec: opts.metallicSpec ?? 0.22,
    });
  } else {
    geo.deleteAttribute('color');
  }
  return geo;
}

/**
 * Sculpted 3D tapered feather blade extending along +Z (from quill at z = 0 to pointed tip at z = length)
 * with cambered airfoil cross-section and gentle lateral curve.
 */
function buildFeatherBladeGeo(
  length: number,
  width: number,
  thickness: number,
  curveX: number,
  droopY: number,
  base: RGB,
  rim: RGB,
  bakeColor = true,
): THREE.BufferGeometry {
  const segs = 6;
  const rings: HorizontalRing[] = [];
  for (let i = segs; i >= 0; i--) {
    const u = i / segs; // 0 = quill base, 1 = feather tip
    const profile = u < 0.2
      ? lerp(0.28, 1.0, u / 0.2)
      : Math.pow(Math.max(0.02, 1 - (u - 0.2) / 0.8), 0.72);
    rings.push({
      z: u * length,
      rx: Math.max(0.004, width * 0.5 * profile),
      ry: Math.max(0.003, thickness * 0.5 * (0.45 + 0.55 * profile)),
      xOff: curveX * u * u,
      yOff: Math.sin(u * Math.PI) * thickness * 0.8 - droopY * u * u,
      topCrest: thickness * 0.35 * profile,
      sideFlare: 0.12,
    });
  }
  return buildHorizontalLoftGeo(rings, 6, base, rim, {
    aoStrength: 0.18,
    metallicSpec: 0.24,
    bakeColor,
  });
}

/**
 * Sharp beveled dorsal/stabilizer fin with diamond airfoil cross-section,
 * rising along +Y and sweeping backward along +Z.
 */
function buildBeveledFinGeo(
  chord: number,
  height: number,
  thickness: number,
  sweepZ: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: thickness * 0.52, rz: chord * 0.5, zOff: 0, frontCrest: chord * 0.08, backCrest: chord * 0.10 },
    { y: height * 0.28, rx: thickness * 0.44, rz: chord * 0.42, zOff: sweepZ * 0.22, frontCrest: chord * 0.07, backCrest: chord * 0.09 },
    { y: height * 0.62, rx: thickness * 0.28, rz: chord * 0.28, zOff: sweepZ * 0.56, frontCrest: chord * 0.05, backCrest: chord * 0.08 },
    { y: height * 0.88, rx: thickness * 0.14, rz: chord * 0.14, zOff: sweepZ * 0.84, frontCrest: chord * 0.02, backCrest: chord * 0.05 },
    { y: height, rx: 0.005, rz: 0.025, zOff: sweepZ },
  ];
  return buildLoftedArmorGeo(rings, 4, base, rim, {
    aoStrength: 0.20,
    metallicSpec: 0.34,
  });
}

/**
 * Razor-sculpted crescent obsidian hover-chassis (length ~2.12 along -Z..+Z, width ~0.88 along X):
 * upturned crescent prow, beveled 8-point faceted gunwales, recessed center rift channel,
 * chamfered under-hull chines, and twin swept crescent stern mandibles.
 */
function buildCrescentDeckGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const segs = 16;
  const ringVerts = 8; // 8-vertex sculpted cross-section around perimeter
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = nose (-Z), 1 = stern (+Z)
    const z = lerp(-1.06, 1.04, u);

    // Sleek crescent silhouette: needle prow -> swept shoulder -> taut waist -> flared crescent stern
    let halfW: number;
    if (u < 0.28) {
      halfW = 0.02 + 0.42 * Math.pow(u / 0.28, 0.58);
    } else if (u < 0.72) {
      halfW = 0.44 * (1 - 0.10 * Math.sin(((u - 0.28) / 0.44) * Math.PI));
    } else {
      halfW = 0.44 * (1 - 0.26 * Math.pow((u - 0.72) / 0.28, 1.35));
    }

    const liftY = u < 0.26 ? Math.pow(1 - u / 0.26, 1.85) * 0.16 : u > 0.82 ? ((u - 0.82) / 0.18) * 0.04 : 0;
    const thick = lerp(0.035, 0.135, Math.sin(u * Math.PI));
    const gunwaleLift = thick * 0.18 * Math.sin(u * Math.PI);
    const channelDepth = thick * 0.16 * smoothstep(0.08, 0.26, u) * (1 - smoothstep(0.84, 1.0, u));
    const keelDrop = thick * 0.34 * Math.sin(u * Math.PI);

    // 8-point ring ordered clockwise looking from +Z so outward normals point cleanly out
    const pts: readonly [number, number][] = [
      [0, liftY + thick * 0.52 - channelDepth],                     // 0: center deck trough
      [halfW * 0.68, liftY + thick * 0.56 + gunwaleLift],           // 1: right upper gunwale
      [halfW, liftY + thick * 0.12],                                // 2: right razor chine
      [halfW * 0.66, liftY - thick * 0.42],                         // 3: right lower hull bevel
      [0, liftY - thick * 0.48 - keelDrop],                         // 4: ventral keel spine
      [-halfW * 0.66, liftY - thick * 0.42],                        // 5: left lower hull bevel
      [-halfW, liftY + thick * 0.12],                               // 6: left razor chine
      [-halfW * 0.68, liftY + thick * 0.56 + gunwaleLift],          // 7: left upper gunwale
    ];

    for (let k = 0; k < ringVerts; k++) {
      pos.push(pts[k][0], pts[k][1], z);
    }

    if (i < segs) {
      const b = i * ringVerts;
      const nb = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }

  // Cap nose and stern
  const noseCenter = pos.length / 3;
  pos.push(0, 0.16, -1.07);
  for (let k = 0; k < ringVerts; k++) {
    const k2 = (k + 1) % ringVerts;
    idx.push(noseCenter, k2, k);
  }

  const last = segs * ringVerts;
  const sternCenter = pos.length / 3;
  pos.push(0, 0.04, 1.05);
  for (let k = 0; k < ringVerts; k++) {
    const k2 = (k + 1) % ringVerts;
    idx.push(sternCenter, last + k, last + k2);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.24, metallicSpec: 0.34 });
}

/** Open-base plasma thruster exhaust cone stretching along +Z from nozzle z = 0 to tip z = length. */
function buildThrusterConeGeo(radius: number, length: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, length, 10, 1, true);
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0, length * 0.5);
  return geo;
}

/**
 * Sleek multi-segment translucent wake plume ribbon trailing along +Z behind the hoverboard,
 * with vertex colors fading cleanly to black at the rear tips for crisp additive blending.
 */
function buildWakePlumeGeo(width: number, length: number): THREE.BufferGeometry {
  const segZ = 8;
  const segX = 4;
  const pos = new Float32Array((segZ + 1) * (segX + 1) * 3);
  const col = new Float32Array((segZ + 1) * (segX + 1) * 3);
  const idx: number[] = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const v = iz / segZ; // 0 = stern nozzle, 1 = trailing wake tip
    const z = v * length;
    const w = width * (0.68 + 0.52 * Math.sin(v * Math.PI * 0.65)) * (1 - v * 0.62);
    const fadeZ = Math.pow(1 - v, 1.55);

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2; // -1..1
      const archY = (1 - Math.abs(sx)) * 0.05 * (1 - v) - v * 0.04;
      const swallowtail = Math.abs(sx) * 0.22 * v;
      const i = iz * (segX + 1) + ix;
      pos[i * 3] = sx * w * 0.5;
      pos[i * 3 + 1] = archY;
      pos[i * 3 + 2] = z + swallowtail;

      const edgeGlow = 0.55 + 0.45 * (1 - Math.abs(sx) * 0.55);
      const energy = fadeZ * edgeGlow;
      // Vertex tint modulated by clamped material color
      col[i * 3] = energy * (0.95 - 0.20 * v);
      col[i * 3 + 1] = energy * (0.48 + 0.35 * (1 - Math.abs(sx)));
      col[i * 3 + 2] = energy * (1.0);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

interface HoundLegRig {
  upper: THREE.Group;
  knee: THREE.Group;
  paw: THREE.Group;
  isFront: boolean;
}

interface StriderLegRig {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
  talon: THREE.Group;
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

  // Cinder Hound articulated skeleton & clamped HDR mats
  private readonly houndBody = new THREE.Group();
  private readonly houndChest = new THREE.Group();
  private readonly houndHaunch = new THREE.Group();
  private readonly houndNeck = new THREE.Group();
  private readonly houndHead = new THREE.Group();
  private readonly houndJaw = new THREE.Group();
  private readonly legFL = new THREE.Group();
  private readonly legFR = new THREE.Group();
  private readonly legBL = new THREE.Group();
  private readonly legBR = new THREE.Group();
  private readonly houndLegRigs: readonly HoundLegRig[];
  private readonly houndTail = new THREE.Group();
  private readonly houndTail2 = new THREE.Group();
  private readonly houndTail3 = new THREE.Group();
  private readonly houndFlameTip: THREE.Mesh;
  private readonly houndEmberMat: THREE.MeshBasicMaterial;
  private readonly houndFlameMat: THREE.MeshBasicMaterial;

  // Sky-Strider articulated skeleton & clamped HDR mats
  private readonly striderBody = new THREE.Group();
  private readonly striderNeck = new THREE.Group();
  private readonly striderHead = new THREE.Group();
  private readonly striderLegL = new THREE.Group();
  private readonly striderLegR = new THREE.Group();
  private readonly striderLegRigs: readonly [StriderLegRig, StriderLegRig];
  private readonly wingL = new THREE.Group();
  private readonly wingOuterL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly wingOuterR = new THREE.Group();
  private readonly striderTail = new THREE.Group();
  private readonly striderTailPlumeL = new THREE.Group();
  private readonly striderTailPlumeR = new THREE.Group();
  private readonly striderCyanMat: THREE.MeshBasicMaterial;
  private readonly striderFeatherGlowMat: THREE.MeshBasicMaterial;

  // Astral Hoverboard articulated parts & clamped HDR mats
  private readonly boardHull = new THREE.Group();
  private readonly antiGravRingF = new THREE.Group();
  private readonly antiGravRingR = new THREE.Group();
  private readonly stabL = new THREE.Group();
  private readonly stabR = new THREE.Group();
  private readonly thrusterL = new THREE.Group();
  private readonly thrusterR = new THREE.Group();
  private readonly boardWake = new THREE.Group();
  private readonly boardRiftMat: THREE.MeshBasicMaterial;
  private readonly boardRingMat: THREE.MeshBasicMaterial;
  private readonly thrusterOuterMat: THREE.MeshBasicMaterial;
  private readonly thrusterCoreMat: THREE.MeshBasicMaterial;
  private readonly wakePlumeMat: THREE.MeshBasicMaterial;

  // State & animation accumulators
  private _activeMount: MountKey | null = null;
  private prevYaw = 0;
  private hasPrevYaw = false;
  private wasOnGround = true;
  private prevVy = 0;
  private landCompress = 0;
  private smoothYawRate = 0;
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
    // 1. CINDER HOUND (`ash_hound_whistle`) — Sculpted Volcanic War-Hound
    // =========================================================================
    this.houndGroup.name = 'ash_hound_whistle';
    this.houndGroup.visible = false;

    const CHARCOAL: RGB = [0.105, 0.095, 0.125];
    const BASALT_DARK: RGB = [0.06, 0.055, 0.08];
    const EMBER_GOLD: RGB = [0.88, 0.55, 0.22];
    const BONE_ASH: RGB = [0.78, 0.72, 0.62];
    const EMBER_RIM: RGB = [0.54, 0.24, 0.09];

    this.houndEmberMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.houndEmberMat.color, 2.05, 0.86, 0.20, 2.2);

    this.houndFlameMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.houndFlameMat.color, 2.15, 0.96, 0.22, 2.2);

    this.houndBody.position.set(0, 0.58, 0);

    // Articulated front ribcage (`houndChest`) & rear hindquarters (`houndHaunch`) for arched-spine bounding
    this.houndChest.position.set(0, 0.02, -0.04);
    this.houndHaunch.position.set(0, 0.01, 0.12);

    // Muscular vaulted volcanic war-hound ribcage (7 rings, 8 sides, dorsal ridge & deep pectoral keel)
    const houndChestGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.22, rx: 0.22, ry: 0.17, yOff: 0.02, topCrest: 0.04, botCrest: 0.02 },
      { z: 0.06, rx: 0.27, ry: 0.21, yOff: 0.03, topCrest: 0.06, botCrest: 0.04, sideFlare: 0.08 },
      { z: -0.14, rx: 0.33, ry: 0.26, yOff: 0.03, topCrest: 0.07, botCrest: 0.07, sideFlare: 0.12 },
      { z: -0.34, rx: 0.35, ry: 0.27, yOff: 0.02, topCrest: 0.08, botCrest: 0.09, sideFlare: 0.14 },
      { z: -0.50, rx: 0.30, ry: 0.24, yOff: 0.04, topCrest: 0.06, botCrest: 0.07, sideFlare: 0.08 },
      { z: -0.60, rx: 0.21, ry: 0.18, yOff: 0.09, topCrest: 0.03, botCrest: 0.03 },
    ], 8, CHARCOAL, EMBER_RIM, { metallicSpec: 0.24 }));
    this.houndChest.add(new THREE.Mesh(houndChestGeo, shadedMat));

    // Tapered athletic waist -> muscular haunches (6 rings, 8 sides)
    const houndHaunchGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.56, rx: 0.16, ry: 0.14, yOff: 0.07, topCrest: 0.03 },
      { z: 0.44, rx: 0.27, ry: 0.22, yOff: 0.05, topCrest: 0.06, sideFlare: 0.10 },
      { z: 0.28, rx: 0.29, ry: 0.22, yOff: 0.04, topCrest: 0.06, sideFlare: 0.12 },
      { z: 0.12, rx: 0.23, ry: 0.17, yOff: 0.03, topCrest: 0.04 },
      { z: -0.06, rx: 0.20, ry: 0.16, yOff: 0.02, topCrest: 0.03 },
    ], 8, BASALT_DARK, EMBER_RIM, { metallicSpec: 0.22 }));
    this.houndHaunch.add(new THREE.Mesh(houndHaunchGeo, shadedMat));

    // Sculpted cantled war-saddle & gorget collar plates
    const saddleShellGeo = trackGeo(buildCurvedPlateGeo(0.56, 0.44, 0.11, 0.045, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.88, flareOut: 0.08, notchBot: 0.04,
    }));
    const saddleMesh = new THREE.Mesh(saddleShellGeo, shadedMat);
    saddleMesh.rotation.x = -Math.PI * 0.5;
    saddleMesh.position.set(0, 0.22, -0.18);
    this.houndChest.add(saddleMesh);

    // Layered forged ember-gold shoulder pauldrons
    const pauldronGeo = trackGeo(buildCurvedPlateGeo(0.36, 0.30, 0.10, 0.04, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.68, flareOut: 0.16, notchBot: 0.06,
    }));
    const hPauldronL = new THREE.Mesh(pauldronGeo, shadedMat);
    hPauldronL.position.set(-0.30, 0.20, -0.34);
    hPauldronL.rotation.set(0.08, -Math.PI * 0.5, -0.26);
    const hPauldronR = new THREE.Mesh(pauldronGeo, shadedMat);
    hPauldronR.position.set(0.30, 0.20, -0.34);
    hPauldronR.rotation.set(0.08, Math.PI * 0.5, 0.26);
    this.houndChest.add(hPauldronL, hPauldronR);

    // Armored haunch flank plates
    const flankPlateGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.24, 0.08, 0.032, CHARCOAL, EMBER_RIM, {
      taperBot: 0.72, flareOut: 0.10, notchBot: 0.04,
    }));
    const flankL = new THREE.Mesh(flankPlateGeo, shadedMat);
    flankL.position.set(-0.25, 0.17, 0.32);
    flankL.rotation.set(0.06, -Math.PI * 0.5, -0.22);
    const flankR = new THREE.Mesh(flankPlateGeo, shadedMat);
    flankR.position.set(0.25, 0.17, 0.32);
    flankR.rotation.set(0.06, Math.PI * 0.5, 0.22);
    this.houndHaunch.add(flankL, flankR);

    // Glowing molten chest furnace vents (angled pectoral furnace slits + dorsal spine furnace vents)
    const furnaceVentGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.085, rx: 0.022, ry: 0.018 },
      { z: 0.0, rx: 0.042, ry: 0.032, topCrest: 0.01 },
      { z: -0.085, rx: 0.018, ry: 0.015 },
    ], 6, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));

    for (let side of [-1, 1] as const) {
      for (let v = 0; v < 3; v++) {
        const chestVent = new THREE.Mesh(furnaceVentGeo, this.houndEmberMat);
        chestVent.position.set(side * (0.29 - v * 0.02), -0.02 - v * 0.025, -0.44 + v * 0.13);
        chestVent.rotation.set(0.24, side * 0.32, side * 0.45);
        this.houndChest.add(chestVent);
      }
    }
    // Pectoral core furnace grille at chest prow
    const chestFurnaceCoreGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.08, rx: 0.10, ry: 0.08 },
      { z: 0.0, rx: 0.14, ry: 0.11, botCrest: 0.03 },
      { z: -0.09, rx: 0.07, ry: 0.06 },
    ], 6, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    const chestCore = new THREE.Mesh(chestFurnaceCoreGeo, this.houndEmberMat);
    chestCore.position.set(0, -0.06, -0.52);
    this.houndChest.add(chestCore);

    // Dorsal magma spine vents along chest & haunch ridge
    for (let v = 0; v < 3; v++) {
      const spineVent = new THREE.Mesh(furnaceVentGeo, this.houndEmberMat);
      spineVent.position.set(0, 0.31 - v * 0.014, -0.44 + v * 0.22);
      spineVent.rotation.x = -0.22;
      spineVent.scale.set(1.25, 1.0, 1.15);
      this.houndChest.add(spineVent);
    }
    const rearVent = new THREE.Mesh(furnaceVentGeo, this.houndEmberMat);
    rearVent.position.set(0, 0.27, 0.34);
    rearVent.rotation.x = 0.16;
    rearVent.scale.set(1.15, 0.9, 1.1);
    this.houndHaunch.add(rearVent);

    // Articulated Neck + Snarling Angular Obsidian Wolf Skull + Dorsal Bone-Horns
    this.houndNeck.position.set(0, 0.16, -0.54);
    const hNeckGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.12, rx: 0.22, ry: 0.20, yOff: -0.02, topCrest: 0.07 },
      { z: -0.04, rx: 0.19, ry: 0.18, yOff: 0.06, topCrest: 0.08 },
      { z: -0.20, rx: 0.16, ry: 0.15, yOff: 0.13, topCrest: 0.05 },
    ], 8, CHARCOAL, EMBER_RIM));
    this.houndNeck.add(new THREE.Mesh(hNeckGeo, shadedMat));

    // Obsidian mane dorsal spikes along neck
    const maneSpikeGeo = trackGeo(buildCurvedHornGeo(0.22, 0.048, 0, -0.02, 0.14, 5, 5, BASALT_DARK, EMBER_RIM));
    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(maneSpikeGeo, shadedMat);
      spike.position.set(0, 0.18 - s * 0.04, -0.10 + s * 0.10);
      spike.rotation.x = 0.45 + s * 0.12;
      this.houndNeck.add(spike);
    }

    this.houndHead.position.set(0, 0.16, -0.18);
    // Angular obsidian wolf cranium
    const hSkullGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.14, rx: 0.17, ry: 0.15, yOff: 0.02, topCrest: 0.05, sideFlare: 0.15 },
      { z: 0.0, rx: 0.21, ry: 0.16, yOff: 0.03, topCrest: 0.07, sideFlare: 0.22 },
      { z: -0.16, rx: 0.16, ry: 0.13, yOff: 0.01, topCrest: 0.05, sideFlare: 0.16 },
      { z: -0.28, rx: 0.11, ry: 0.09, yOff: -0.01, topCrest: 0.03 },
    ], 8, CHARCOAL, EMBER_RIM, { metallicSpec: 0.30 }));
    // Snarling tapered snout / upper muzzle
    const hMuzzleGeo = trackGeo(buildHorizontalLoftGeo([
      { z: -0.14, rx: 0.12, ry: 0.09, yOff: 0.01, topCrest: 0.03, sideFlare: 0.12 },
      { z: -0.30, rx: 0.095, ry: 0.072, yOff: -0.005, topCrest: 0.025 },
      { z: -0.44, rx: 0.068, ry: 0.052, yOff: -0.015, topCrest: 0.018 },
      { z: -0.49, rx: 0.038, ry: 0.032, yOff: -0.022 },
    ], 6, BASALT_DARK, EMBER_RIM, { metallicSpec: 0.28 }));
    this.houndHead.add(new THREE.Mesh(hSkullGeo, shadedMat), new THREE.Mesh(hMuzzleGeo, shadedMat));

    // Articulated lower jaw with forged gold chin-guard & ivory bone fangs
    this.houndJaw.position.set(0, -0.06, -0.14);
    const hJawGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.02, rx: 0.10, ry: 0.048, yOff: 0 },
      { z: -0.16, rx: 0.082, ry: 0.042, yOff: -0.01, botCrest: 0.02 },
      { z: -0.29, rx: 0.052, ry: 0.032, yOff: -0.005 },
    ], 6, EMBER_GOLD, EMBER_RIM, { metallicSpec: 0.34 }));
    const fangGeo = trackGeo(buildCurvedHornGeo(0.085, 0.018, 0, -0.01, -0.02, 4, 5, BONE_ASH, EMBER_RIM));
    const fangL = new THREE.Mesh(fangGeo, shadedMat);
    fangL.position.set(-0.055, 0.015, -0.22);
    const fangR = new THREE.Mesh(fangGeo, shadedMat);
    fangR.position.set(0.055, 0.015, -0.22);
    this.houndJaw.add(new THREE.Mesh(hJawGeo, shadedMat), fangL, fangR);
    this.houndHead.add(this.houndJaw);

    // Curved dorsal bone-horns sweeping back from the obsidian wolf brow
    const hornLGeo = trackGeo(buildCurvedHornGeo(0.46, 0.058, -0.18, 0.04, 0.28, 7, 6, BONE_ASH, EMBER_RIM));
    const hornRGeo = trackGeo(buildCurvedHornGeo(0.46, 0.058, 0.18, 0.04, 0.28, 7, 6, BONE_ASH, EMBER_RIM));
    const hornL = new THREE.Mesh(hornLGeo, shadedMat);
    hornL.position.set(-0.11, 0.14, -0.04);
    hornL.rotation.set(0.46, 0, 0.18);
    const hornR = new THREE.Mesh(hornRGeo, shadedMat);
    hornR.position.set(0.11, 0.14, -0.04);
    hornR.rotation.set(0.46, 0, -0.18);

    // Swept obsidian predator ears
    const earGeo = trackGeo(buildCurvedHornGeo(0.20, 0.052, 0, 0, 0.08, 5, 4, CHARCOAL, EMBER_RIM));
    const earL = new THREE.Mesh(earGeo, shadedMat);
    earL.position.set(-0.15, 0.12, 0.04);
    earL.rotation.set(0.28, 0, 0.36);
    const earR = new THREE.Mesh(earGeo, shadedMat);
    earR.position.set(0.15, 0.12, 0.04);
    earR.rotation.set(0.28, 0, -0.36);

    // Glowing amber-molten visor / fierce eye slits
    const visorEyeGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.06, rx: 0.014, ry: 0.012 },
      { z: 0.0, rx: 0.028, ry: 0.022 },
      { z: -0.07, rx: 0.010, ry: 0.010 },
    ], 5, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    const eyeL = new THREE.Mesh(visorEyeGeo, this.houndEmberMat);
    eyeL.position.set(-0.145, 0.065, -0.16);
    eyeL.rotation.set(-0.14, 0.36, -0.22);
    const eyeR = new THREE.Mesh(visorEyeGeo, this.houndEmberMat);
    eyeR.position.set(0.145, 0.065, -0.16);
    eyeR.rotation.set(-0.14, -0.36, 0.22);

    this.houndHead.add(hornL, hornR, earL, earR, eyeL, eyeR);
    this.houndNeck.add(this.houndHead);
    this.houndChest.add(this.houndNeck);

    // 4 Multi-Joint Articulated Legs: shoulder/hip -> knee/hock -> paw (with curved claws)
    const frontUpperGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.28, rx: 0.062, rz: 0.072, zOff: 0.01 },
      { y: -0.20, rx: 0.078, rz: 0.088, frontCrest: 0.016 },
      { y: -0.10, rx: 0.095, rz: 0.112, frontCrest: 0.022, sideFlare: 0.10 },
      { y: 0.02, rx: 0.108, rz: 0.125, frontCrest: 0.018 },
    ], 6, CHARCOAL, EMBER_RIM));

    const hindUpperGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.28, rx: 0.064, rz: 0.078, zOff: 0.02 },
      { y: -0.18, rx: 0.088, rz: 0.115, frontCrest: 0.024, backCrest: 0.022 },
      { y: -0.06, rx: 0.108, rz: 0.148, frontCrest: 0.022, backCrest: 0.032, sideFlare: 0.12 },
      { y: 0.04, rx: 0.102, rz: 0.132 },
    ], 6, CHARCOAL, EMBER_RIM));

    const lowerShinGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.26, rx: 0.048, rz: 0.056 },
      { y: -0.16, rx: 0.058, rz: 0.068, frontCrest: 0.016 },
      { y: -0.05, rx: 0.072, rz: 0.082, frontCrest: 0.022 },
      { y: 0.02, rx: 0.068, rz: 0.078 },
    ], 6, BASALT_DARK, EMBER_RIM));

    const fetlockCuffGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.23, rx: 0.062, rz: 0.068 },
      { y: -0.18, rx: 0.076, rz: 0.084, frontCrest: 0.018, sideFlare: 0.14 },
      { y: -0.13, rx: 0.060, rz: 0.066 },
    ], 6, EMBER_GOLD, EMBER_RIM, { metallicSpec: 0.36 }));

    const kneeCopGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.12, 0.05, 0.025, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.65, flareOut: 0.10, notchBot: 0.02,
    }));

    const pawGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.08, rx: 0.065, ry: 0.046, yOff: -0.02 },
      { z: -0.03, rx: 0.088, ry: 0.052, yOff: -0.025, topCrest: 0.02, sideFlare: 0.14 },
      { z: -0.14, rx: 0.076, ry: 0.038, yOff: -0.032 },
      { z: -0.18, rx: 0.042, ry: 0.022, yOff: -0.036 },
    ], 6, BASALT_DARK, EMBER_RIM));

    const houndClawGeo = trackGeo(buildCurvedHornGeo(0.085, 0.016, 0, -0.03, -0.05, 4, 4, EMBER_GOLD, EMBER_RIM));

    const buildHoundLeg = (
      parent: THREE.Group,
      upper: THREE.Group,
      name: string,
      lx: number,
      ly: number,
      lz: number,
      isFront: boolean,
    ): HoundLegRig => {
      upper.name = name;
      upper.position.set(lx, ly, lz);
      upper.add(new THREE.Mesh(isFront ? frontUpperGeo : hindUpperGeo, shadedMat));

      const knee = new THREE.Group();
      knee.name = `${name}_knee`;
      knee.position.set(0, -0.27, isFront ? 0.01 : 0.03);
      knee.add(new THREE.Mesh(lowerShinGeo, shadedMat));
      knee.add(new THREE.Mesh(fetlockCuffGeo, shadedMat));

      const cop = new THREE.Mesh(kneeCopGeo, shadedMat);
      cop.position.set(0, 0.05, isFront ? -0.07 : 0.07);
      cop.rotation.y = isFront ? Math.PI : 0;
      knee.add(cop);

      const paw = new THREE.Group();
      paw.name = `${name}_paw`;
      paw.position.set(0, -0.25, 0.0);
      paw.add(new THREE.Mesh(pawGeo, shadedMat));
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(houndClawGeo, shadedMat);
        claw.position.set(c * 0.042, -0.03, -0.14);
        claw.rotation.set(-Math.PI * 0.42, c * 0.12, 0);
        paw.add(claw);
      }

      knee.add(paw);
      upper.add(knee);
      parent.add(upper);
      return { upper, knee, paw, isFront };
    };

    const rigFL = buildHoundLeg(this.houndChest, this.legFL, 'legFL', -0.27, -0.05, -0.34, true);
    const rigFR = buildHoundLeg(this.houndChest, this.legFR, 'legFR', 0.27, -0.05, -0.34, true);
    const rigBL = buildHoundLeg(this.houndHaunch, this.legBL, 'legBL', -0.25, -0.04, 0.34, false);
    const rigBR = buildHoundLeg(this.houndHaunch, this.legBR, 'legBR', 0.25, -0.04, 0.34, false);
    this.houndLegRigs = [rigFL, rigFR, rigBL, rigBR];

    // 3-Segment Articulated Bushy Ember-Tail (`houndTail` -> `houndTail2` -> `houndTail3`)
    this.houndTail.name = 'houndTail';
    this.houndTail.position.set(0, 0.14, 0.54);
    const tailSeg1Geo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.24, rx: 0.078, ry: 0.082, yOff: 0.04, topCrest: 0.03 },
      { z: 0.11, rx: 0.072, ry: 0.074, yOff: 0.02, topCrest: 0.025 },
      { z: 0.0, rx: 0.062, ry: 0.062, yOff: 0 },
    ], 6, CHARCOAL, EMBER_RIM));
    this.houndTail.add(new THREE.Mesh(tailSeg1Geo, shadedMat));

    this.houndTail2.name = 'houndTail2';
    this.houndTail2.position.set(0, 0.04, 0.22);
    const tailSeg2Geo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.26, rx: 0.088, ry: 0.095, yOff: 0.03, topCrest: 0.045, sideFlare: 0.16 },
      { z: 0.13, rx: 0.112, ry: 0.118, yOff: 0.02, topCrest: 0.05, sideFlare: 0.20 },
      { z: 0.0, rx: 0.074, ry: 0.078, yOff: 0 },
    ], 7, BASALT_DARK, EMBER_RIM));
    const tailEmberCoreGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.22, rx: 0.04, ry: 0.045, yOff: 0.05 },
      { z: 0.10, rx: 0.06, ry: 0.065, yOff: 0.04 },
      { z: 0.02, rx: 0.03, ry: 0.032, yOff: 0.02 },
    ], 6, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    this.houndTail2.add(new THREE.Mesh(tailSeg2Geo, shadedMat), new THREE.Mesh(tailEmberCoreGeo, this.houndEmberMat));
    this.houndTail.add(this.houndTail2);

    this.houndTail3.name = 'houndTail3';
    this.houndTail3.position.set(0, 0.03, 0.24);
    const tailBrushGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.34, rx: 0.012, ry: 0.016, yOff: 0.08 },
      { z: 0.22, rx: 0.076, ry: 0.094, yOff: 0.05, topCrest: 0.04, sideFlare: 0.22 },
      { z: 0.08, rx: 0.105, ry: 0.115, yOff: 0.02, topCrest: 0.045, sideFlare: 0.18 },
      { z: 0.0, rx: 0.068, ry: 0.072, yOff: 0 },
    ], 7, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    this.houndFlameTip = new THREE.Mesh(tailBrushGeo, this.houndFlameMat);
    const tailInnerFlameGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 1));
    const tailInnerFlame = new THREE.Mesh(tailInnerFlameGeo, this.houndEmberMat);
    tailInnerFlame.position.set(0, 0.03, 0.10);
    tailInnerFlame.scale.set(0.75, 0.92, 1.45);
    this.houndTail3.add(tailInnerFlame, this.houndFlameTip);
    this.houndTail2.add(this.houndTail3);
    this.houndHaunch.add(this.houndTail);

    this.houndBody.add(this.houndChest, this.houndHaunch);
    this.houndGroup.add(this.houndBody);

    // =========================================================================
    // 2. SKY-STRIDER RAPTOR (`cloud_strider_bridle`) — Sculpted Storm-Raptor
    // =========================================================================
    this.striderGroup.name = 'cloud_strider_bridle';
    this.striderGroup.visible = false;

    const AZURE: RGB = [0.16, 0.44, 0.80];
    const AZURE_DEEP: RGB = [0.085, 0.23, 0.50];
    const IVORY: RGB = [0.92, 0.90, 0.83];
    const GOLD_BEAK: RGB = [0.94, 0.76, 0.30];
    const SKY_RIM: RGB = [0.24, 0.58, 0.86];

    this.striderCyanMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.striderCyanMat.color, 0.48, 1.56, 2.10, 2.2);

    this.striderFeatherGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.striderFeatherGlowMat.color, 0.42, 1.50, 2.08, 2.2);

    this.striderBody.position.set(0, 0.74, 0);

    // Sleek aerodynamic azure-ivory storm-raptor torso (8 rings, 8 sides)
    const strTorsoGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.52, rx: 0.11, ry: 0.08, yOff: 0.07, topCrest: 0.02 },
      { z: 0.36, rx: 0.21, ry: 0.15, yOff: 0.06, topCrest: 0.04, sideFlare: 0.10 },
      { z: 0.16, rx: 0.27, ry: 0.21, yOff: 0.04, topCrest: 0.05, botCrest: 0.06, sideFlare: 0.12 },
      { z: -0.08, rx: 0.28, ry: 0.23, yOff: 0.02, topCrest: 0.06, botCrest: 0.10, sideFlare: 0.14 },
      { z: -0.32, rx: 0.23, ry: 0.21, yOff: 0.02, topCrest: 0.04, botCrest: 0.11, sideFlare: 0.08 },
      { z: -0.46, rx: 0.15, ry: 0.15, yOff: 0.07, topCrest: 0.02, botCrest: 0.04 },
    ], 8, AZURE, SKY_RIM, { metallicSpec: 0.26 }));

    // Sculpted ivory aerodynamic sternum keel breastplate
    const strBreastGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.12, rx: 0.16, ry: 0.09, yOff: -0.10, botCrest: 0.05 },
      { z: -0.12, rx: 0.22, ry: 0.13, yOff: -0.12, botCrest: 0.09 },
      { z: -0.34, rx: 0.19, ry: 0.12, yOff: -0.09, botCrest: 0.08 },
      { z: -0.46, rx: 0.11, ry: 0.08, yOff: -0.02 },
    ], 6, IVORY, SKY_RIM, { metallicSpec: 0.18 }));

    // Gilded curved avian riding saddle & shoulder bridle
    const strSaddleGeo = trackGeo(buildCurvedPlateGeo(0.44, 0.40, 0.09, 0.036, GOLD_BEAK, SKY_RIM, {
      taperBot: 0.82, flareOut: 0.10, notchBot: 0.04,
    }));
    const sSaddle = new THREE.Mesh(strSaddleGeo, shadedMat);
    sSaddle.rotation.x = -Math.PI * 0.5;
    sSaddle.position.set(0, 0.24, -0.10);

    // Flank storm-cyan energy trim vanes
    const flankVaneGeo = trackGeo(buildFeatherBladeGeo(0.46, 0.06, 0.022, 0, 0.01, AZURE, SKY_RIM, false));
    const flankVaneL = new THREE.Mesh(flankVaneGeo, this.striderCyanMat);
    flankVaneL.position.set(-0.26, 0.04, -0.22);
    flankVaneL.rotation.set(0.08, -0.12, 0.25);
    const flankVaneR = new THREE.Mesh(flankVaneGeo, this.striderCyanMat);
    flankVaneR.position.set(0.26, 0.04, -0.22);
    flankVaneR.rotation.set(0.08, 0.12, -0.25);

    this.striderBody.add(
      new THREE.Mesh(strTorsoGeo, shadedMat),
      new THREE.Mesh(strBreastGeo, shadedMat),
      sSaddle,
      flankVaneL,
      flankVaneR,
    );

    // Graceful S-curved Raptor Neck & Head with Curved Feathered Crest Horns & Hooked Gilded Beak
    this.striderNeck.position.set(0, 0.16, -0.40);
    const sNeckGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.145, rz: 0.155, zOff: 0.04, frontCrest: 0.03 },
      { y: 0.08, rx: 0.122, rz: 0.132, zOff: -0.02, frontCrest: 0.03 },
      { y: 0.20, rx: 0.105, rz: 0.115, zOff: -0.06, backCrest: 0.025 },
      { y: 0.32, rx: 0.095, rz: 0.105, zOff: -0.04, backCrest: 0.025 },
      { y: 0.40, rx: 0.092, rz: 0.102, zOff: -0.02 },
    ], 8, IVORY, SKY_RIM));
    // Azure neck hackle collar
    const hackleGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.20, 0.09, 0.025, AZURE, SKY_RIM, {
      taperBot: 1.15, flareOut: 0.18, notchBot: 0.05,
    }));
    const hackle = new THREE.Mesh(hackleGeo, shadedMat);
    hackle.position.set(0, 0.14, 0.08);
    hackle.rotation.set(0.32, 0, 0);
    this.striderNeck.add(new THREE.Mesh(sNeckGeo, shadedMat), hackle);

    this.striderHead.position.set(0, 0.38, -0.04);
    const sSkullGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.12, rx: 0.115, ry: 0.105, yOff: 0.02, topCrest: 0.035 },
      { z: -0.02, rx: 0.135, ry: 0.112, yOff: 0.03, topCrest: 0.045, sideFlare: 0.16 },
      { z: -0.15, rx: 0.102, ry: 0.088, yOff: 0.015, topCrest: 0.03 },
      { z: -0.22, rx: 0.068, ry: 0.062, yOff: 0.0 },
    ], 8, AZURE, SKY_RIM, { metallicSpec: 0.26 }));
    this.striderHead.add(new THREE.Mesh(sSkullGeo, shadedMat));

    // Hooked gilded raptor beak (upper curved raptor hook + crisp lower mandible)
    const upperBeakGeo = trackGeo(buildCurvedHornGeo(0.30, 0.066, 0, -0.10, -0.02, 6, 5, GOLD_BEAK, SKY_RIM));
    const upperBeak = new THREE.Mesh(upperBeakGeo, shadedMat);
    upperBeak.position.set(0, 0.02, -0.18);
    upperBeak.rotation.x = -Math.PI * 0.52;
    const lowerBeakGeo = trackGeo(buildCurvedHornGeo(0.18, 0.040, 0, 0.02, 0, 4, 5, GOLD_BEAK, SKY_RIM));
    const lowerBeak = new THREE.Mesh(lowerBeakGeo, shadedMat);
    lowerBeak.position.set(0, -0.025, -0.17);
    lowerBeak.rotation.x = -Math.PI * 0.44;
    this.striderHead.add(upperBeak, lowerBeak);

    // Curved feathered crest horns sweeping dramatically back from crown
    const crestCenterGeo = trackGeo(buildCurvedHornGeo(0.44, 0.042, 0, -0.04, 0.24, 7, 5, IVORY, SKY_RIM));
    const crestSideLGeo = trackGeo(buildCurvedHornGeo(0.38, 0.038, -0.14, -0.04, 0.22, 6, 5, AZURE, SKY_RIM));
    const crestSideRGeo = trackGeo(buildCurvedHornGeo(0.38, 0.038, 0.14, -0.04, 0.22, 6, 5, AZURE, SKY_RIM));
    const crestGlowGeo = trackGeo(buildCurvedHornGeo(0.34, 0.022, 0, -0.03, 0.20, 5, 4, AZURE, SKY_RIM));
    crestGlowGeo.deleteAttribute('color');

    const crestC = new THREE.Mesh(crestCenterGeo, shadedMat);
    crestC.position.set(0, 0.11, -0.02);
    crestC.rotation.x = 0.72;
    const crestL = new THREE.Mesh(crestSideLGeo, shadedMat);
    crestL.position.set(-0.075, 0.09, -0.02);
    crestL.rotation.set(0.68, 0, 0.24);
    const crestR = new THREE.Mesh(crestSideRGeo, shadedMat);
    crestR.position.set(0.075, 0.09, -0.02);
    crestR.rotation.set(0.68, 0, -0.24);
    const crestGlow = new THREE.Mesh(crestGlowGeo, this.striderCyanMat);
    crestGlow.position.set(0, 0.14, 0.02);
    crestGlow.rotation.x = 0.78;
    this.striderHead.add(crestC, crestL, crestR, crestGlow);

    // Fierce glowing cyan raptor eyes
    const sEyeGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.045, rx: 0.012, ry: 0.012 },
      { z: 0.0, rx: 0.024, ry: 0.020 },
      { z: -0.055, rx: 0.010, ry: 0.008 },
    ], 5, IVORY, SKY_RIM, { bakeColor: false }));
    const sEyeL = new THREE.Mesh(sEyeGeo, this.striderCyanMat);
    sEyeL.position.set(-0.105, 0.045, -0.10);
    sEyeL.rotation.set(-0.08, 0.34, -0.16);
    const sEyeR = new THREE.Mesh(sEyeGeo, this.striderCyanMat);
    sEyeR.position.set(0.105, 0.045, -0.10);
    sEyeR.rotation.set(-0.08, -0.34, 0.16);
    this.striderHead.add(sEyeL, sEyeR);

    this.striderNeck.add(this.striderHead);
    this.striderBody.add(this.striderNeck);

    // Articulated 2-Segment Folding Raptor Wings (`wingL` -> `wingOuterL`, `wingR` -> `wingOuterR`)
    const innerSparGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.0, rx: 0.075, rz: 0.095, frontCrest: 0.02 },
      { y: 0.28, rx: 0.062, rz: 0.082, frontCrest: 0.018 },
      { y: 0.56, rx: 0.046, rz: 0.062, frontCrest: 0.012 },
    ], 6, IVORY, SKY_RIM));
    const outerSparGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.0, rx: 0.046, rz: 0.060, frontCrest: 0.012 },
      { y: 0.32, rx: 0.034, rz: 0.046, frontCrest: 0.010 },
      { y: 0.64, rx: 0.014, rz: 0.022 },
    ], 6, AZURE, SKY_RIM));

    const covertPlateGeo = trackGeo(buildCurvedPlateGeo(0.52, 0.26, 0.07, 0.028, IVORY, SKY_RIM, {
      taperBot: 0.78, flareOut: 0.12, notchBot: 0.04,
    }));
    const secFeatherGeo = trackGeo(buildFeatherBladeGeo(0.54, 0.145, 0.026, 0, 0.025, AZURE, SKY_RIM));
    const priFeatherGeo = trackGeo(buildFeatherBladeGeo(0.76, 0.135, 0.024, 0, 0.035, AZURE_DEEP, SKY_RIM));
    const glowFeatherGeo = trackGeo(buildFeatherBladeGeo(0.84, 0.11, 0.018, 0, 0.025, IVORY, SKY_RIM, false));

    const buildRaptorWing = (
      inner: THREE.Group,
      outer: THREE.Group,
      name: string,
      side: -1 | 1,
    ): void => {
      inner.name = name;
      inner.position.set(side * 0.24, 0.15, -0.10);

      // Inner leading-edge wing spar extending outward along side * +X
      const innerSpar = new THREE.Mesh(innerSparGeo, shadedMat);
      innerSpar.rotation.z = -side * Math.PI * 0.5;
      inner.add(innerSpar);

      // Layered ivory shoulder covert shell
      const covert = new THREE.Mesh(covertPlateGeo, shadedMat);
      covert.position.set(side * 0.26, 0.045, 0.02);
      covert.rotation.set(-Math.PI * 0.5, 0, side * 0.08);
      inner.add(covert);

      // 4 overlapping sculpted secondary feather blades trailing behind inner wing
      for (let f = 0; f < 4; f++) {
        const u = f / 3;
        const blade = new THREE.Mesh(secFeatherGeo, shadedMat);
        blade.position.set(side * (0.10 + u * 0.42), 0.01 - u * 0.01, 0.03 + u * 0.02);
        blade.rotation.set(-0.04, side * (0.10 + u * 0.14), side * -0.05);
        blade.scale.set(0.92 + u * 0.12, 1.0, 0.86 + u * 0.24);
        inner.add(blade);
      }

      // Articulated outer wing wrist joint (`wingOuterL` / `wingOuterR`)
      outer.name = `${name}_outer`;
      outer.position.set(side * 0.55, 0.0, 0.02);

      const outerSpar = new THREE.Mesh(outerSparGeo, shadedMat);
      outerSpar.rotation.z = -side * Math.PI * 0.5;
      outer.add(outerSpar);

      // 5 graduated long sculpted primary flight feathers + luminous cyan edge plumes
      for (let f = 0; f < 5; f++) {
        const u = f / 4;
        const blade = new THREE.Mesh(priFeatherGeo, shadedMat);
        blade.position.set(side * (0.06 + u * 0.54), 0.005 - u * 0.01, 0.02 + u * 0.02);
        blade.rotation.set(-0.03, side * (0.18 + u * 0.46), side * -0.04);
        blade.scale.set(0.95 - u * 0.15, 1.0, 0.88 + Math.sin(u * Math.PI * 0.85) * 0.34);
        outer.add(blade);

        if (f >= 2) {
          const glowEdge = new THREE.Mesh(glowFeatherGeo, this.striderFeatherGlowMat);
          glowEdge.position.set(side * (0.08 + u * 0.56), -0.005, 0.06 + u * 0.02);
          glowEdge.rotation.set(-0.02, side * (0.20 + u * 0.48), side * -0.04);
          glowEdge.scale.set(0.82, 0.9, 0.96 + u * 0.16);
          outer.add(glowEdge);
        }
      }

      inner.add(outer);
      this.striderBody.add(inner);
    };

    buildRaptorWing(this.wingL, this.wingOuterL, 'wingL', -1);
    buildRaptorWing(this.wingR, this.wingOuterR, 'wingR', 1);

    // Articulated Multi-Joint Digitigrade Hind Talons (hip -> knee/hock -> ankle -> 3-clawed talon)
    const sThighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.28, rx: 0.062, rz: 0.075, zOff: -0.02 },
      { y: -0.16, rx: 0.092, rz: 0.125, frontCrest: 0.025, backCrest: 0.02, sideFlare: 0.12 },
      { y: -0.04, rx: 0.105, rz: 0.140, frontCrest: 0.02 },
      { y: 0.04, rx: 0.090, rz: 0.115 },
    ], 6, AZURE_DEEP, SKY_RIM));

    const sTibGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.26, rx: 0.042, rz: 0.046 },
      { y: -0.14, rx: 0.052, rz: 0.058, frontCrest: 0.012 },
      { y: 0.0, rx: 0.060, rz: 0.068 },
    ], 6, IVORY, SKY_RIM));

    const sTarsusGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.22, rx: 0.036, rz: 0.040 },
      { y: -0.10, rx: 0.042, rz: 0.046, frontCrest: 0.010 },
      { y: 0.0, rx: 0.044, rz: 0.048 },
    ], 6, GOLD_BEAK, SKY_RIM, { metallicSpec: 0.34 }));

    const sToeGeo = trackGeo(buildCurvedHornGeo(0.20, 0.026, 0, -0.06, -0.02, 5, 4, GOLD_BEAK, SKY_RIM));
    const sSpurGeo = trackGeo(buildCurvedHornGeo(0.11, 0.020, 0, -0.03, 0.02, 4, 4, GOLD_BEAK, SKY_RIM));

    const buildAvianLeg = (hip: THREE.Group, name: string, lx: number): StriderLegRig => {
      hip.name = name;
      hip.position.set(lx, -0.06, 0.06);
      hip.add(new THREE.Mesh(sThighGeo, shadedMat));

      const knee = new THREE.Group();
      knee.name = `${name}_knee`;
      knee.position.set(0, -0.26, -0.02);
      knee.add(new THREE.Mesh(sTibGeo, shadedMat));

      const ankle = new THREE.Group();
      ankle.name = `${name}_ankle`;
      ankle.position.set(0, -0.25, 0.0);
      ankle.add(new THREE.Mesh(sTarsusGeo, shadedMat));

      const talon = new THREE.Group();
      talon.name = `${name}_talon`;
      talon.position.set(0, -0.21, 0.0);
      for (let t = -1; t <= 1; t++) {
        const toe = new THREE.Mesh(sToeGeo, shadedMat);
        toe.position.set(t * 0.032, 0.0, -0.02);
        toe.rotation.set(-Math.PI * 0.48, t * 0.24, 0);
        toe.scale.setScalar(t === 0 ? 1.15 : 0.92);
        talon.add(toe);
      }
      const rearSpur = new THREE.Mesh(sSpurGeo, shadedMat);
      rearSpur.position.set(0, 0.01, 0.03);
      rearSpur.rotation.x = Math.PI * 0.44;
      talon.add(rearSpur);

      ankle.add(talon);
      knee.add(ankle);
      hip.add(knee);
      this.striderBody.add(hip);
      return { hip, knee, ankle, talon };
    };

    this.striderLegRigs = [
      buildAvianLeg(this.striderLegL, 'striderLegL', -0.22),
      buildAvianLeg(this.striderLegR, 'striderLegR', 0.22),
    ];

    // Sweeping Curved Tail Plumes (fan of sculpted avian tail feathers + glowing cyan streamers)
    this.striderTail.name = 'striderTail';
    this.striderTail.position.set(0, 0.07, 0.48);

    const centerTailGeo = trackGeo(buildFeatherBladeGeo(0.74, 0.18, 0.028, 0, 0.06, AZURE_DEEP, SKY_RIM));
    const sideTailLGeo = trackGeo(buildFeatherBladeGeo(0.68, 0.15, 0.024, -0.10, 0.05, AZURE, SKY_RIM));
    const sideTailRGeo = trackGeo(buildFeatherBladeGeo(0.68, 0.15, 0.024, 0.10, 0.05, AZURE, SKY_RIM));
    const tailGlowPlumeLGeo = trackGeo(buildFeatherBladeGeo(0.82, 0.095, 0.018, -0.14, 0.04, IVORY, SKY_RIM, false));
    const tailGlowPlumeRGeo = trackGeo(buildFeatherBladeGeo(0.82, 0.095, 0.018, 0.14, 0.04, IVORY, SKY_RIM, false));

    const centerPlume = new THREE.Mesh(centerTailGeo, shadedMat);
    this.striderTailPlumeL.position.set(-0.08, 0.01, 0.02);
    this.striderTailPlumeL.add(
      new THREE.Mesh(sideTailLGeo, shadedMat),
      new THREE.Mesh(tailGlowPlumeLGeo, this.striderCyanMat),
    );
    this.striderTailPlumeR.position.set(0.08, 0.01, 0.02);
    this.striderTailPlumeR.add(
      new THREE.Mesh(sideTailRGeo, shadedMat),
      new THREE.Mesh(tailGlowPlumeRGeo, this.striderCyanMat),
    );

    this.striderTail.add(centerPlume, this.striderTailPlumeL, this.striderTailPlumeR);
    this.striderBody.add(this.striderTail);

    this.striderGroup.add(this.striderBody);

    // =========================================================================
    // 3. ASTRAL HOVERBOARD (`astral_hoverboard`) — Sundered Skiff
    // =========================================================================
    this.boardGroup.name = 'astral_hoverboard';
    this.boardGroup.visible = false;

    const SKIFF_OBSIDIAN: RGB = [0.075, 0.06, 0.138];
    const SKIFF_GOLD: RGB = [0.92, 0.74, 0.34];
    const SKIFF_RIM: RGB = [0.42, 0.16, 0.48];

    this.boardRiftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.boardRiftMat.color, 1.92, 0.36, 1.56, 2.2);

    this.boardRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.boardRingMat.color, 1.64, 0.56, 2.02, 2.2);

    this.thrusterOuterMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.thrusterOuterMat.color, 1.95, 0.36, 1.62, 2.2);

    this.thrusterCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.thrusterCoreMat.color, 2.15, 1.24, 2.04, 2.2);

    this.wakePlumeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.wakePlumeMat.color, 1.48, 0.42, 1.92, 2.2);

    this.boardHull.position.set(0, 0.26, 0);

    // Razor-sculpted crescent obsidian hover-chassis
    const deckGeo = trackGeo(buildCrescentDeckGeo(SKIFF_OBSIDIAN, SKIFF_RIM));
    this.boardHull.add(new THREE.Mesh(deckGeo, shadedMat));

    // Sweeping sculpted gilded side rails following the crescent hull silhouette
    const buildRailGeo = (side: -1 | 1): THREE.BufferGeometry => trackGeo(buildHorizontalLoftGeo([
      { z: 0.96, rx: 0.022, ry: 0.026, xOff: side * 0.31, yOff: 0.055 },
      { z: 0.54, rx: 0.036, ry: 0.042, xOff: side * 0.41, yOff: 0.045, topCrest: 0.015 },
      { z: 0.0, rx: 0.040, ry: 0.044, xOff: side * 0.42, yOff: 0.045, topCrest: 0.018 },
      { z: -0.46, rx: 0.036, ry: 0.040, xOff: side * 0.38, yOff: 0.055, topCrest: 0.015 },
      { z: -0.82, rx: 0.024, ry: 0.028, xOff: side * 0.20, yOff: 0.11 },
      { z: -1.04, rx: 0.014, ry: 0.018, xOff: side * 0.04, yOff: 0.175 },
    ], 6, SKIFF_GOLD, SKIFF_RIM, { metallicSpec: 0.38 }));

    this.boardHull.add(
      new THREE.Mesh(buildRailGeo(-1), shadedMat),
      new THREE.Mesh(buildRailGeo(1), shadedMat),
    );

    // Crescent gilded prow horns & central spearhead crest
    const prowHornLGeo = trackGeo(buildCurvedHornGeo(0.38, 0.036, 0.09, 0.08, -0.02, 6, 5, SKIFF_GOLD, SKIFF_RIM));
    const prowHornRGeo = trackGeo(buildCurvedHornGeo(0.38, 0.036, -0.09, 0.08, -0.02, 6, 5, SKIFF_GOLD, SKIFF_RIM));
    const prowHornL = new THREE.Mesh(prowHornLGeo, shadedMat);
    prowHornL.position.set(-0.15, 0.13, -0.88);
    prowHornL.rotation.x = -Math.PI * 0.46;
    const prowHornR = new THREE.Mesh(prowHornRGeo, shadedMat);
    prowHornR.position.set(0.15, 0.13, -0.88);
    prowHornR.rotation.x = -Math.PI * 0.46;

    const prowSpearGeo = trackGeo(buildHorizontalLoftGeo([
      { z: -0.86, rx: 0.062, ry: 0.042, yOff: 0.13, topCrest: 0.02 },
      { z: -1.04, rx: 0.042, ry: 0.032, yOff: 0.175, topCrest: 0.015 },
      { z: -1.24, rx: 0.008, ry: 0.008, yOff: 0.22 },
    ], 6, SKIFF_GOLD, SKIFF_RIM, { metallicSpec: 0.40 }));
    this.boardHull.add(prowHornL, prowHornR, new THREE.Mesh(prowSpearGeo, shadedMat));

    // Glowing carved central magenta-violet rift conduit & side runic channels (zero BoxGeometry!)
    const riftCoreGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.84, rx: 0.026, ry: 0.018, yOff: 0.06 },
      { z: 0.35, rx: 0.056, ry: 0.026, yOff: 0.072, topCrest: 0.014 },
      { z: -0.25, rx: 0.058, ry: 0.026, yOff: 0.074, topCrest: 0.014 },
      { z: -0.78, rx: 0.022, ry: 0.016, yOff: 0.112 },
    ], 6, SKIFF_GOLD, SKIFF_RIM, { bakeColor: false }));
    const runeBladeGeo = trackGeo(buildFeatherBladeGeo(0.76, 0.042, 0.016, 0, 0, SKIFF_GOLD, SKIFF_RIM, false));
    const runeL = new THREE.Mesh(runeBladeGeo, this.boardRiftMat);
    runeL.position.set(-0.22, 0.068, -0.26);
    runeL.rotation.y = -0.05;
    const runeR = new THREE.Mesh(runeBladeGeo, this.boardRiftMat);
    runeR.position.set(0.22, 0.068, -0.26);
    runeR.rotation.y = 0.05;
    this.boardHull.add(new THREE.Mesh(riftCoreGeo, this.boardRiftMat), runeL, runeR);

    // Beveled dorsal fins at stern flanks + canted articulated outer stabilizer winglets
    const dorsalFinGeo = trackGeo(buildBeveledFinGeo(0.62, 0.28, 0.052, 0.26, SKIFF_OBSIDIAN, SKIFF_RIM));
    const dorsalTrimGeo = trackGeo(buildBeveledFinGeo(0.16, 0.26, 0.032, 0.22, SKIFF_GOLD, SKIFF_RIM));
    const wingletGeo = trackGeo(buildBeveledFinGeo(0.66, 0.34, 0.048, 0.24, SKIFF_OBSIDIAN, SKIFF_RIM));
    const wingletTrimGeo = trackGeo(buildBeveledFinGeo(0.14, 0.32, 0.030, 0.22, SKIFF_GOLD, SKIFF_RIM));

    const dorsalL = new THREE.Group();
    dorsalL.position.set(-0.24, 0.06, 0.56);
    dorsalL.rotation.set(0, -0.08, 0.36);
    const dTrimL = new THREE.Mesh(dorsalTrimGeo, shadedMat);
    dTrimL.position.set(0, 0.01, -0.18);
    dorsalL.add(new THREE.Mesh(dorsalFinGeo, shadedMat), dTrimL);

    const dorsalR = new THREE.Group();
    dorsalR.position.set(0.24, 0.06, 0.56);
    dorsalR.rotation.set(0, 0.08, -0.36);
    const dTrimR = new THREE.Mesh(dorsalTrimGeo, shadedMat);
    dTrimR.position.set(0, 0.01, -0.18);
    dorsalR.add(new THREE.Mesh(dorsalFinGeo, shadedMat), dTrimR);
    this.boardHull.add(dorsalL, dorsalR);

    const buildWinglet = (g: THREE.Group, side: -1 | 1): void => {
      g.position.set(side * 0.40, 0.04, 0.44);
      g.rotation.set(0, side * -0.12, -side * 1.12);
      g.add(new THREE.Mesh(wingletGeo, shadedMat));
      const trim = new THREE.Mesh(wingletTrimGeo, shadedMat);
      trim.position.set(0, 0.01, -0.20);
      g.add(trim);
      this.boardHull.add(g);
    };
    buildWinglet(this.stabL, -1);
    buildWinglet(this.stabR, 1);

    // Twin counter-rotating runic grav-rings underneath the hoverboard
    const ringFOuterGeo = trackGeo(new THREE.TorusGeometry(0.27, 0.026, 6, 24));
    const ringROuterGeo = trackGeo(new THREE.TorusGeometry(0.33, 0.028, 6, 24));
    const ringCollarFGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.18, 0.022, 6, 16), SKIFF_GOLD, SKIFF_RIM));
    const ringCollarRGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.22, 0.024, 6, 16), SKIFF_GOLD, SKIFF_RIM));
    const runeNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));

    const buildGravRing = (
      g: THREE.Group,
      outerGeo: THREE.BufferGeometry,
      collarGeo: THREE.BufferGeometry,
      radius: number,
      yPos: number,
      zPos: number,
    ): void => {
      g.position.set(0, yPos, zPos);
      g.rotation.x = Math.PI * 0.5;
      g.add(new THREE.Mesh(outerGeo, this.boardRingMat), new THREE.Mesh(collarGeo, shadedMat));
      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2;
        const node = new THREE.Mesh(runeNodeGeo, this.boardRiftMat);
        node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
        node.scale.set(0.9, 1.4, 0.65);
        node.rotation.z = a;
        g.add(node);
      }
      this.boardHull.add(g);
    };
    buildGravRing(this.antiGravRingF, ringFOuterGeo, ringCollarFGeo, 0.27, -0.12, -0.42);
    buildGravRing(this.antiGravRingR, ringROuterGeo, ringCollarRGeo, 0.33, -0.13, 0.42);

    // Twin sculpted thruster nacelles + glowing magenta-violet thruster cores (clamped <= 2.2)
    const nacelleGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.14, rx: 0.105, ry: 0.095, topCrest: 0.015 },
      { z: 0.04, rx: 0.092, ry: 0.086, topCrest: 0.015 },
      { z: -0.12, rx: 0.112, ry: 0.098, topCrest: 0.02 },
      { z: -0.22, rx: 0.072, ry: 0.068 },
    ], 8, SKIFF_GOLD, SKIFF_RIM, { metallicSpec: 0.38 }));
    const coreOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 1));
    const outerConeGeo = trackGeo(buildThrusterConeGeo(0.112, 0.72));
    const coreConeGeo = trackGeo(buildThrusterConeGeo(0.056, 0.46));

    const buildThruster = (tGroup: THREE.Group, name: string, tx: number): void => {
      tGroup.name = name;
      tGroup.position.set(tx, 0.03, 1.05);
      tGroup.add(new THREE.Mesh(outerConeGeo, this.thrusterOuterMat), new THREE.Mesh(coreConeGeo, this.thrusterCoreMat));

      const nacelle = new THREE.Mesh(nacelleGeo, shadedMat);
      nacelle.position.set(tx, 0.03, 0.94);
      const orb = new THREE.Mesh(coreOrbGeo, this.thrusterCoreMat);
      orb.position.set(tx, 0.03, 1.04);
      this.boardHull.add(nacelle, orb, tGroup);
    };
    buildThruster(this.thrusterL, 'thrusterL', -0.21);
    buildThruster(this.thrusterR, 'thrusterR', 0.21);

    // Sleek trailing astral wake plume behind stern
    this.boardWake.name = 'boardWake';
    this.boardWake.position.set(0, 0.02, 1.02);
    const wakeGeo = trackGeo(buildWakePlumeGeo(0.76, 1.55));
    this.boardWake.add(new THREE.Mesh(wakeGeo, this.wakePlumeMat));
    this.boardHull.add(this.boardWake);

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
      this.wasOnGround = true;
      this.landCompress = 0;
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

    // Landing compression detection for weighty touchdown impact
    if (!switched && !this.wasOnGround && onGround) {
      this.landCompress = clamp(0.45 + Math.abs(Math.min(0, this.prevVy)) * 0.06, 0.45, 1.0);
    } else if (switched) {
      this.landCompress = 0;
    } else {
      this.landCompress *= step > 0 ? Math.exp(-9.5 * step) : 1;
      if (this.landCompress < 0.004) this.landCompress = 0;
    }
    this.wasOnGround = onGround;
    this.prevVy = vy;

    // Smooth yaw-rate turn banking & vertical-velocity pitch tilt
    let yawRate = 0;
    if (!switched && this.hasPrevYaw && step > 1e-4) {
      yawRate = clamp(angleDiff(this.prevYaw, yaw) / step, -10, 10);
    }
    this.prevYaw = yaw;
    this.hasPrevYaw = true;

    const smoothK = switched || step <= 0 ? 1 : 1 - Math.exp(-12 * step);
    this.smoothYawRate = lerp(this.smoothYawRate, yawRate, smoothK);

    const bankMul = mountKey === 'astral_hoverboard' ? 0.24 : mountKey === 'cloud_strider_bridle' ? 0.16 : 0.13;
    const targetBank = clamp(-yawRate * bankMul * (0.35 + speedK * 0.65), -0.48, 0.48);
    const targetPitch = clamp(
      vy * 0.044 + (mountKey === 'astral_hoverboard' ? sprintK * 0.095 - this.landCompress * 0.08 : 0),
      -0.36,
      0.36,
    );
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

    // =========================================================================
    // Per-Mount Articulated Choreography
    // =========================================================================
    if (mountKey === 'ash_hound_whistle') {
      this.gallopPhase += step * (2.6 + hSpeed * 1.48);
      const stride = Math.min(1, speedK);
      const breath = Math.sin(time * 3.1);

      if (onGround) {
        const boundWave = Math.sin(this.gallopPhase);
        const bounce = Math.abs(boundWave) * 0.095 * stride + breath * 0.014;
        const compressDrop = this.landCompress * 0.16;
        this.houndBody.position.y = 0.58 + bounce - compressDrop;
        this.houndBody.rotation.x = Math.cos(this.gallopPhase) * 0.10 * stride - this.landCompress * 0.08;

        // Arched-spine bounding cycle: chest & haunch flex in opposition as the hound gathers & drives
        const spineArch = Math.sin(this.gallopPhase + 0.35) * 0.12 * stride;
        this.houndChest.rotation.x = -spineArch + 0.04 * (1 - stride) - this.landCompress * 0.10;
        this.houndHaunch.rotation.x = spineArch - 0.03 * (1 - stride) + this.landCompress * 0.08;
        this.houndChest.scale.set(1 + breath * 0.025, 1 + breath * 0.02, 1);

        // 4 Multi-Joint Articulated Legs (upper -> knee/hock -> paw)
        const phases = [
          this.gallopPhase,                // FL
          this.gallopPhase + 0.52,         // FR
          this.gallopPhase + Math.PI,      // BL
          this.gallopPhase + Math.PI + 0.52, // BR
        ];

        for (let i = 0; i < 4; i++) {
          const rig = this.houndLegRigs[i];
          const ph = phases[i];
          const s = Math.sin(ph);
          const c = Math.cos(ph);

          if (rig.isFront) {
            // Coiled athletic idle stance + explosive galloping reach & elbow flexion
            const idleUpper = 0.16 + this.landCompress * 0.42;
            const idleKnee = -0.32 - this.landCompress * 0.72;
            const upperAng = lerp(idleUpper, s * 0.82, stride) + this.landCompress * 0.34;
            const liftFlex = Math.max(0, c) * 0.78 * stride;
            const kneeAng = lerp(idleKnee, -0.22 - liftFlex, stride) - this.landCompress * 0.56;
            const pawAng = -(upperAng + kneeAng) * 0.55 - Math.max(0, -s) * 0.25 * stride;
            rig.upper.rotation.x = upperAng;
            rig.knee.rotation.x = kneeAng;
            rig.paw.rotation.x = pawAng;
          } else {
            // Hind legs: forward-angled thigh, spring-loaded backward hock, powerful paw push-off
            const idleUpper = -0.22 - this.landCompress * 0.38;
            const idleKnee = 0.44 + this.landCompress * 0.68;
            const upperAng = lerp(idleUpper, s * 0.88 - 0.10, stride) - this.landCompress * 0.30;
            const driveFlex = Math.max(0, -c) * 0.72 * stride;
            const kneeAng = lerp(idleKnee, 0.34 + driveFlex, stride) + this.landCompress * 0.52;
            const pawAng = -(upperAng + kneeAng) * 0.45 + Math.max(0, s) * 0.28 * stride;
            rig.upper.rotation.x = upperAng;
            rig.knee.rotation.x = kneeAng;
            rig.paw.rotation.x = pawAng;
          }
        }
      } else {
        // Midair pounce stretch: spine arches taut, front paws reach forward, hind legs kick back
        const airPitch = clamp(vy * 0.032, -0.24, 0.24);
        this.houndBody.position.y = 0.62;
        this.houndBody.rotation.x = airPitch;
        this.houndChest.rotation.x = -0.14;
        this.houndHaunch.rotation.x = 0.16;

        this.houndLegRigs[0].upper.rotation.x = 0.74;
        this.houndLegRigs[0].knee.rotation.x = -0.58;
        this.houndLegRigs[0].paw.rotation.x = -0.32;

        this.houndLegRigs[1].upper.rotation.x = 0.62;
        this.houndLegRigs[1].knee.rotation.x = -0.46;
        this.houndLegRigs[1].paw.rotation.x = -0.26;

        this.houndLegRigs[2].upper.rotation.x = -0.84;
        this.houndLegRigs[2].knee.rotation.x = 0.48;
        this.houndLegRigs[2].paw.rotation.x = 0.36;

        this.houndLegRigs[3].upper.rotation.x = -0.74;
        this.houndLegRigs[3].knee.rotation.x = 0.40;
        this.houndLegRigs[3].paw.rotation.x = 0.30;
      }

      // Stabilized predatory head & snarling jaw articulation
      this.houndNeck.rotation.x = -this.houndChest.rotation.x * 0.45 + breath * 0.03;
      this.houndHead.rotation.x = -this.houndBody.rotation.x * 0.50 + Math.sin(time * 2.8) * 0.04;
      this.houndHead.rotation.y = clamp(this.smoothYawRate * 0.09, -0.28, 0.28);
      this.houndJaw.rotation.x = 0.05 + sprintK * 0.16 + (onGround ? 0 : 0.14) + Math.max(0, breath) * 0.05;

      // 3-segment velocity-lagged bushy ember-tail whip
      const tailFreq = 4.6 + stride * 5.4;
      const turnWhip = clamp(-this.smoothYawRate * 0.11, -0.42, 0.42);
      this.houndTail.rotation.x = 0.16 + stride * 0.16 + (onGround ? 0 : -0.14);
      this.houndTail.rotation.y = Math.sin(time * tailFreq) * 0.22 + turnWhip * 0.55;
      this.houndTail2.rotation.x = 0.10 + Math.cos(time * tailFreq - 0.7) * 0.10;
      this.houndTail2.rotation.y = Math.sin(time * tailFreq - 0.85) * 0.28 + turnWhip * 0.75;
      this.houndTail3.rotation.x = 0.08 + Math.cos(time * tailFreq - 1.4) * 0.14;
      this.houndTail3.rotation.y = Math.sin(time * tailFreq - 1.6) * 0.36 + turnWhip * 0.90;

      // Flickering ember brush & clamped molten furnace glow (strictly <= 2.2)
      const flicker = 0.88 + 0.16 * Math.sin(time * 24) + 0.08 * Math.cos(time * 37);
      this.houndFlameTip.scale.set(0.92 * flicker, 1.05 * flicker, (1.05 + sprintK * 0.42) * flicker);
      const emberBoost = 0.92 + sprintK * 0.16 + Math.sin(time * 8.5) * 0.07;
      setClampedRGB(this.houndEmberMat.color, 2.02 * emberBoost, 0.84 * emberBoost, 0.19 * emberBoost, 2.2);
      setClampedRGB(this.houndFlameMat.color, 2.10 * flicker, 0.94 * flicker, 0.22 * flicker, 2.2);
    } else if (mountKey === 'cloud_strider_bridle') {
      this.stridePhase += step * (3.0 + hSpeed * 1.65);
      this.wingPhase += step * (onGround ? 3.5 : 11.5);
      const targetFlare = onGround ? clamp(sprintK * 0.32 + this.landCompress * 0.48, 0, 0.65) : 1.0;
      this.wingFlare = lerp(this.wingFlare, targetFlare, switched || step <= 0 ? 1 : 1 - Math.exp(-10 * step));

      const stride = Math.min(1, speedK);
      const breath = Math.sin(time * 3.0);

      if (onGround) {
        const bob = Math.abs(Math.sin(this.stridePhase)) * 0.085 * stride + breath * 0.018;
        const compressDrop = this.landCompress * 0.18;
        this.striderBody.position.y = 0.74 + bob - compressDrop;
        this.striderBody.rotation.x = 0.05 + stride * 0.15 - this.landCompress * 0.10;

        // Articulated digitigrade sprint cycle (hip -> knee -> ankle -> talon)
        for (let i = 0; i < 2; i++) {
          const rig = this.striderLegRigs[i];
          const ph = this.stridePhase + i * Math.PI;
          const s = Math.sin(ph);
          const c = Math.cos(ph);

          const idleHip = -0.26 - this.landCompress * 0.34;
          const idleKnee = 0.62 + this.landCompress * 0.62;
          const idleAnkle = -0.42 - this.landCompress * 0.34;

          const hipAng = lerp(idleHip, s * 0.84 - 0.10, stride) - this.landCompress * 0.28;
          const liftFold = Math.max(0, c) * 0.72 * stride;
          const kneeAng = lerp(idleKnee, 0.46 + liftFold, stride) + this.landCompress * 0.50;
          const ankleAng = lerp(idleAnkle, -0.34 - liftFold * 0.65, stride) - this.landCompress * 0.28;
          const talonAng = -(hipAng + kneeAng + ankleAng) * 0.55 - Math.max(0, c) * 0.35 * stride;

          rig.hip.rotation.x = hipAng;
          rig.knee.rotation.x = kneeAng;
          rig.ankle.rotation.x = ankleAng;
          rig.talon.rotation.x = talonAng;
        }
      } else {
        // Midair glide/flap lift: digitigrade legs fold sleekly beneath the aerodynamic keel
        this.striderBody.position.y = 0.80 + Math.sin(this.wingPhase) * 0.055;
        this.striderBody.rotation.x = clamp(vy * 0.026, -0.20, 0.24);
        for (let i = 0; i < 2; i++) {
          const rig = this.striderLegRigs[i];
          const asym = i === 0 ? 0 : 0.10;
          rig.hip.rotation.x = -0.72 + asym;
          rig.knee.rotation.x = 1.05 - asym * 0.5;
          rig.ankle.rotation.x = -0.68;
          rig.talon.rotation.x = 0.42;
        }
      }

      // 2-Segment Folding Raptor Wings (`wingL`/`wingR` inner + `wingOuterL`/`wingOuterR` elastic feather lag)
      const flap = Math.sin(this.wingPhase) * (0.08 + this.wingFlare * 0.66);
      const outerLag = Math.sin(this.wingPhase - 0.85) * (0.05 + this.wingFlare * 0.44);
      const sweepY = lerp(0.84, 0.10, this.wingFlare);
      const liftZ = lerp(-0.26, 0.12, this.wingFlare) + flap;
      const bankWingTrim = clamp(this.smoothBank * 0.32, -0.18, 0.18);

      this.wingL.rotation.set(0.10, sweepY, -liftZ + bankWingTrim);
      this.wingR.rotation.set(0.10, -sweepY, liftZ + bankWingTrim);

      // Outer pinion folds neatly along the flanks on ground, snaps wide open & flexes aerodynamically in air
      const outerFoldY = lerp(1.06, -0.06, this.wingFlare);
      this.wingOuterL.rotation.set(0, outerFoldY, -outerLag);
      this.wingOuterR.rotation.set(0, -outerFoldY, outerLag);

      // Alert predatory neck & gaze tracking into turns
      this.striderNeck.rotation.x = -0.08 - stride * 0.10 + Math.sin(this.stridePhase * 2) * 0.035 * stride;
      this.striderNeck.rotation.y = clamp(this.smoothYawRate * 0.06, -0.22, 0.22);
      this.striderHead.rotation.x = 0.06 + stride * 0.08 + Math.sin(this.stridePhase * 2) * 0.03 * stride;
      this.striderHead.rotation.y = clamp(this.smoothYawRate * 0.08, -0.26, 0.26);

      // Sweeping curved tail plumes bank cleanly with turn rate and flare when gliding/leaping
      const tailBankZ = clamp(-this.smoothBank * 0.85, -0.38, 0.38);
      const tailYawY = clamp(-this.smoothYawRate * 0.10, -0.36, 0.36);
      this.striderTail.rotation.set(
        Math.sin(time * 5.0) * 0.05 + (onGround ? 0.04 : -0.18),
        tailYawY,
        tailBankZ,
      );
      const plumeFan = lerp(0.16, 0.44, this.wingFlare);
      this.striderTailPlumeL.rotation.y = -plumeFan;
      this.striderTailPlumeR.rotation.y = plumeFan;

      // Clamped electric cyan storm glow (strictly <= 2.2)
      const cyanPulse = 0.88 + (onGround ? sprintK * 0.10 : 0.16) + Math.sin(time * 9.0) * 0.06;
      setClampedRGB(this.striderCyanMat.color, 0.46 * cyanPulse, 1.54 * cyanPulse, 2.06 * cyanPulse, 2.2);
      setClampedRGB(this.striderFeatherGlowMat.color, 0.42 * cyanPulse, 1.48 * cyanPulse, 2.04 * cyanPulse, 2.2);
    } else {
      // Astral Hoverboard (`astral_hoverboard`): floating bob, banking roll/pitch, counter-rotating grav-rings,
      // strictly clamped HDR magenta-violet thrusters, and sleek trailing wake plume
      const hoverBob = Math.sin(time * 3.4) * 0.072 + Math.cos(time * 6.2) * 0.018;
      const jumpLift = onGround ? 0 : clamp(0.05 + vy * 0.008, 0.02, 0.12);
      this.boardHull.position.y = 0.26 + hoverBob + jumpLift - this.landCompress * 0.10;

      // Carve banking roll & pitch into movement & jumps
      this.boardHull.rotation.z = Math.sin(time * 2.4) * 0.028 + this.smoothBank * 0.28;
      this.boardHull.rotation.x = clamp(vy * 0.018 + sprintK * 0.06 - this.landCompress * 0.10, -0.22, 0.22);

      // Subtle dynamic winglet flare with speed & bank
      const stabFlare = sprintK * 0.14 + (onGround ? 0 : 0.10);
      this.stabL.rotation.z = 1.12 - stabFlare + clamp(this.smoothBank * 0.22, -0.16, 0.16);
      this.stabR.rotation.z = -1.12 + stabFlare + clamp(this.smoothBank * 0.22, -0.16, 0.16);

      // Twin counter-rotating runic grav-rings underneath
      const ringSpin = 4.2 + speedK * 3.8;
      this.antiGravRingF.rotation.z = time * ringSpin;
      this.antiGravRingR.rotation.z = -time * (ringSpin * 0.84);
      const ringPulse = 0.92 + 0.10 * Math.sin(time * 7.5) + sprintK * 0.16 + (onGround ? 0 : 0.08);
      this.antiGravRingF.scale.setScalar(ringPulse);
      this.antiGravRingR.scale.setScalar(ringPulse);

      // Twin pulsing plasma thruster cones elongate sharply when moving fast / sprinting
      const flameFlicker = 0.90 + 0.14 * Math.sin(time * 31) + 0.07 * Math.cos(time * 47);
      const thrustLen = (0.58 + speedK * 0.76 + sprintK * 1.24) * flameFlicker;
      const thrustRad = 0.86 + sprintK * 0.34;
      this.thrusterL.scale.set(thrustRad, thrustRad, thrustLen);
      this.thrusterR.scale.set(thrustRad, thrustRad, thrustLen * (0.94 + 0.10 * Math.sin(time * 27 + 1.1)));

      // Sleek trailing wake plume elongates and curves smoothly into turns
      const wakeLen = 0.42 + speedK * 0.82 + sprintK * 0.78 + (onGround ? 0 : 0.20);
      const wakeWidth = 0.72 + sprintK * 0.28 + Math.sin(time * 14) * 0.04;
      this.boardWake.scale.set(wakeWidth, 1.0, wakeLen);
      this.boardWake.rotation.y = clamp(-this.smoothYawRate * 0.09, -0.34, 0.34);
      this.boardWake.rotation.z = Math.sin(time * 9.5) * 0.04;
      this.wakePlumeMat.opacity = clamp(0.32 + speedK * 0.34 + sprintK * 0.24, 0.28, 0.86);

      // Strictly clamped HDR magenta-violet cores (<= 2.2 via setClampedRGB)
      const riftBoost = 0.86 + sprintK * 0.18 + Math.sin(time * 8.0) * 0.07;
      setClampedRGB(this.boardRiftMat.color, 1.92 * riftBoost, 0.36 * riftBoost, 1.56 * riftBoost, 2.2);
      setClampedRGB(this.boardRingMat.color, 1.62 * riftBoost, 0.56 * riftBoost, 2.02 * riftBoost, 2.2);
      setClampedRGB(this.thrusterOuterMat.color, 1.94 * riftBoost, 0.38 * riftBoost, 1.64 * riftBoost, 2.2);
      setClampedRGB(this.thrusterCoreMat.color, 2.12 * riftBoost, 1.22 * riftBoost, 2.02 * riftBoost, 2.2);
      setClampedRGB(this.wakePlumeMat.color, 1.46 * riftBoost, 0.44 * riftBoost, 1.92 * riftBoost, 2.2);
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
