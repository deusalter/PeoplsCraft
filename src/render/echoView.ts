// Articulated 3D Floating Echo Companions rendered in HDR voxel-sculpture style
// hovering smoothly beside the player's shoulder with spring-damped follow physics:
// 1. `wisp_lantern_echo` — Hearth-Wisp Echo (gilded mini-lantern cage, HDR amber wisp flame & 3 orbiting embers)
// 2. `spore_sprite_echo` — Hollow Spore-Sprite (bioluminescent teal-violet mushroom sprite with fluttering crystal wings)
// 3. `storm_owl_echo`    — Tempest Owl Echo (sapphire-ivory storm-owl with flapping wings & crackling lightning crown)
// 4. `prism_seraph_echo` — Prism Seraph Echo (prismatic diamond core, counter-rotating astrolabe rings & 4 crystal wings)
// 5. `cleft_moon_echo`   — Sundered-Moon Echo (3D split silver moon with molten crimson-violet rift & 2 orbiting crescent swords)
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';

export type EchoKey =
  | 'wisp_lantern_echo'
  | 'spore_sprite_echo'
  | 'storm_owl_echo'
  | 'prism_seraph_echo'
  | 'cleft_moon_echo';

export const ECHO_KEYS: readonly EchoKey[] = [
  'wisp_lantern_echo',
  'spore_sprite_echo',
  'storm_owl_echo',
  'prism_seraph_echo',
  'cleft_moon_echo',
];

const PULSE_DURATION = 0.35;
const FOLLOW_SPEED = 8;
const SHOULDER_OFFSET_X = -0.92;
const SHOULDER_OFFSET_Z = 0.28;
const HOVER_HEIGHT = 1.65;
const BOB_AMP = 0.14;
const BOB_FREQ = 2.8;
const TELEPORT_SNAP_SQ = 100 * 100;

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function isEchoKey(key: string | null): key is EchoKey {
  return (
    key === 'wisp_lantern_echo'
    || key === 'spore_sprite_echo'
    || key === 'storm_owl_echo'
    || key === 'prism_seraph_echo'
    || key === 'cleft_moon_echo'
  );
}

/** Bakes directional + rim vertex shading onto a geometry (scene uses custom shaders without Three.js lights). */
function bakeShadedGeo(
  geo: THREE.BufferGeometry,
  base: readonly [number, number, number],
  rim: readonly [number, number, number] = [0.24, 0.18, 0.32],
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

export class EchoView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Local pivot for pulse() scale/spin flare and subtle flight tilt
  private readonly pulsePivot = new THREE.Group();

  // 5 distinct pre-allocated companion sub-groups (all face local -Z forward)
  private readonly wispGroup = new THREE.Group();
  private readonly sporeGroup = new THREE.Group();
  private readonly owlGroup = new THREE.Group();
  private readonly seraphGroup = new THREE.Group();
  private readonly moonGroup = new THREE.Group();

  // 1. Hearth-Wisp Echo (`wisp_lantern_echo`)
  private readonly wispCage = new THREE.Group();
  private readonly wispCore: THREE.Mesh;
  private readonly wispHeart: THREE.Mesh;
  private readonly wispEmbers: THREE.Mesh[] = [];
  private readonly wispCoreMat: THREE.MeshBasicMaterial;
  private readonly wispHeartMat: THREE.MeshBasicMaterial;
  private readonly wispEmberMat: THREE.MeshBasicMaterial;

  // 2. Hollow Spore-Sprite (`spore_sprite_echo`)
  private readonly sporeBody = new THREE.Group();
  private readonly sporeWingL = new THREE.Group();
  private readonly sporeWingR = new THREE.Group();
  private readonly sporeMotes: THREE.Mesh[] = [];
  private readonly sporeEyeMat: THREE.MeshBasicMaterial;
  private readonly sporeWingTealMat: THREE.MeshBasicMaterial;
  private readonly sporeWingVioletMat: THREE.MeshBasicMaterial;

  // 3. Tempest Owl Echo (`storm_owl_echo`)
  private readonly owlBody = new THREE.Group();
  private readonly owlWingL = new THREE.Group();
  private readonly owlWingR = new THREE.Group();
  private readonly stormCrown = new THREE.Group();
  private readonly stormSparks: THREE.Mesh[] = [];
  private readonly owlEyeMat: THREE.MeshBasicMaterial;
  private readonly owlFeatherGlowMat: THREE.MeshBasicMaterial;
  private readonly owlCrownMat: THREE.MeshBasicMaterial;

  // 4. Prism Seraph Echo (`prism_seraph_echo`)
  private readonly prismCore = new THREE.Group();
  private readonly astrolabeRingA = new THREE.Group();
  private readonly astrolabeRingB = new THREE.Group();
  private readonly seraphWings: THREE.Group[] = [];
  private readonly prismCoreMat: THREE.MeshBasicMaterial;
  private readonly prismHeartMat: THREE.MeshBasicMaterial;
  private readonly prismNodeMat: THREE.MeshBasicMaterial;
  private readonly seraphWingMatA: THREE.MeshBasicMaterial;
  private readonly seraphWingMatB: THREE.MeshBasicMaterial;

  // 5. Sundered-Moon Echo (`cleft_moon_echo`)
  private readonly moonBody = new THREE.Group();
  private readonly moonHalfL = new THREE.Group();
  private readonly moonHalfR = new THREE.Group();
  private readonly moonCleftCore = new THREE.Group();
  private readonly crescentSwords: THREE.Group[] = [];
  private readonly moonRiftMat: THREE.MeshBasicMaterial;
  private readonly moonAuraMat: THREE.MeshBasicMaterial;
  private readonly swordBladeMat: THREE.MeshBasicMaterial;
  private readonly swordEdgeMat: THREE.MeshBasicMaterial;

  // Spring-follow & pulse state
  private _activeEcho: EchoKey | null = null;
  private curX = 0;
  private curY = 0;
  private curZ = 0;
  private curYaw = 0;
  private hasPos = false;
  private pulseTime = 0;
  private swordOrbitPhase = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;
    this.pulsePivot.name = 'echoPivot';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // =========================================================================
    // 1. HEARTH-WISP ECHO (`wisp_lantern_echo`)
    // =========================================================================
    this.wispGroup.name = 'wisp_lantern_echo';
    this.wispGroup.visible = false;

    const GILDED_GOLD: readonly [number, number, number] = [0.92, 0.72, 0.28];
    const BRONZE_DARK: readonly [number, number, number] = [0.36, 0.24, 0.14];
    const WARM_RIM: readonly [number, number, number] = [0.56, 0.34, 0.10];

    this.wispCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.wispCoreMat.color.setRGB(3.6, 2.1, 0.55);

    this.wispHeartMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.wispHeartMat.color.setRGB(5.2, 3.8, 1.4);

    this.wispEmberMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.wispEmberMat.color.setRGB(4.0, 1.85, 0.42);

    const wispGlassMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.20,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    wispGlassMat.color.setRGB(2.8, 1.6, 0.45);

    // Ornate gilded lantern crown, cap, base plinth, finial & 4 corner struts
    const lanternCapGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.06, 0.16, 0.08, 6), GILDED_GOLD, WARM_RIM));
    const lanternTopRingGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.24, 0.035, 0.24), GILDED_GOLD, WARM_RIM));
    const lanternBaseGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.22, 0.045, 0.22), BRONZE_DARK, WARM_RIM));
    const lanternSpireGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.045, 0.11, 5), GILDED_GOLD, WARM_RIM));
    const lanternDropGeo = trackGeo(bakeShadedGeo(new THREE.OctahedronGeometry(0.055, 0), GILDED_GOLD, WARM_RIM));
    const lanternStrutGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.028, 0.28, 0.028), GILDED_GOLD, WARM_RIM));
    const lanternHandleGeo = trackGeo(bakeShadedGeo(new THREE.TorusGeometry(0.065, 0.014, 5, 14), GILDED_GOLD, WARM_RIM));
    const lanternGlassGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.24, 0.165));

    const capMesh = new THREE.Mesh(lanternCapGeo, shadedMat);
    capMesh.position.set(0, 0.19, 0);
    const topRing = new THREE.Mesh(lanternTopRingGeo, shadedMat);
    topRing.position.set(0, 0.145, 0);
    const baseMesh = new THREE.Mesh(lanternBaseGeo, shadedMat);
    baseMesh.position.set(0, -0.155, 0);
    const spire = new THREE.Mesh(lanternSpireGeo, shadedMat);
    spire.position.set(0, 0.27, 0);
    const handle = new THREE.Mesh(lanternHandleGeo, shadedMat);
    handle.position.set(0, 0.30, 0);
    const drop = new THREE.Mesh(lanternDropGeo, shadedMat);
    drop.position.set(0, -0.22, 0);
    drop.scale.set(0.85, 1.35, 0.85);
    const glass = new THREE.Mesh(lanternGlassGeo, wispGlassMat);

    this.wispCage.add(capMesh, topRing, baseMesh, spire, handle, drop, glass);

    const strutOff = 0.095;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const strut = new THREE.Mesh(lanternStrutGeo, shadedMat);
        strut.position.set(sx * strutOff, -0.005, sz * strutOff);
        this.wispCage.add(strut);
      }
    }

    // Pulsing HDR golden-amber wisp flame core (`rgb(3.6, 2.1, 0.55)`)
    const wispCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.088, 0));
    const wispHeartGeo = trackGeo(new THREE.OctahedronGeometry(0.052, 0));
    this.wispCore = new THREE.Mesh(wispCoreGeo, this.wispCoreMat);
    this.wispCore.name = 'wispCore';
    this.wispCore.scale.set(0.88, 1.35, 0.88);
    this.wispHeart = new THREE.Mesh(wispHeartGeo, this.wispHeartMat);
    this.wispHeart.scale.set(0.75, 1.25, 0.75);
    this.wispCage.add(this.wispCore, this.wispHeart);

    this.wispGroup.add(this.wispCage);

    // 3 tiny orbiting ember motes
    const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
    for (let i = 0; i < 3; i++) {
      const mote = new THREE.Mesh(emberGeo, this.wispEmberMat);
      mote.name = `emberMote${i}`;
      this.wispEmbers.push(mote);
      this.wispGroup.add(mote);
    }

    // =========================================================================
    // 2. HOLLOW SPORE-SPRITE (`spore_sprite_echo`)
    // =========================================================================
    this.sporeGroup.name = 'spore_sprite_echo';
    this.sporeGroup.visible = false;

    const SPORE_TEAL: readonly [number, number, number] = [0.10, 0.62, 0.54];
    const SPORE_VIOLET: readonly [number, number, number] = [0.46, 0.24, 0.72];
    const SPORE_STEM: readonly [number, number, number] = [0.84, 0.82, 0.90];
    const SPORE_RIM: readonly [number, number, number] = [0.22, 0.64, 0.58];

    this.sporeEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.sporeEyeMat.color.setRGB(2.6, 4.6, 3.8);

    this.sporeWingTealMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.sporeWingTealMat.color.setRGB(1.1, 3.8, 3.2);

    this.sporeWingVioletMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.sporeWingVioletMat.color.setRGB(2.9, 1.35, 4.4);

    // Tiered bioluminescent teal-and-violet mushroom cap
    const capWideGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.18, 0.26, 0.09, 8), SPORE_TEAL, SPORE_RIM));
    const capMidGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.12, 0.19, 0.08, 8), SPORE_VIOLET, SPORE_RIM));
    const capTopGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.12, 0.08, 8), SPORE_TEAL, SPORE_RIM));
    const gillGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.21, 0.14, 0.03, 8), SPORE_VIOLET, SPORE_RIM));
    const stemGeo = trackGeo(bakeShadedGeo(new THREE.CylinderGeometry(0.085, 0.105, 0.18, 7), SPORE_STEM, SPORE_RIM));
    const footGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.045, 0.06, 0.055), SPORE_STEM, SPORE_RIM));
    const spotGeo = trackGeo(new THREE.BoxGeometry(0.046, 0.022, 0.046));
    const sporeEyeGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.044, 0.025));

    const capWide = new THREE.Mesh(capWideGeo, shadedMat);
    capWide.position.set(0, 0.10, 0);
    const capMid = new THREE.Mesh(capMidGeo, shadedMat);
    capMid.position.set(0, 0.17, 0);
    const capTop = new THREE.Mesh(capTopGeo, shadedMat);
    capTop.position.set(0, 0.24, 0);
    const gill = new THREE.Mesh(gillGeo, shadedMat);
    gill.position.set(0, 0.048, 0);
    const stem = new THREE.Mesh(stemGeo, shadedMat);
    stem.position.set(0, -0.055, 0);
    const footL = new THREE.Mesh(footGeo, shadedMat);
    footL.position.set(-0.048, -0.155, -0.01);
    const footR = new THREE.Mesh(footGeo, shadedMat);
    footR.position.set(0.048, -0.155, -0.01);

    // Glowing sprite eyes on front (-Z)
    const spEyeL = new THREE.Mesh(sporeEyeGeo, this.sporeEyeMat);
    spEyeL.position.set(-0.042, -0.032, -0.095);
    const spEyeR = new THREE.Mesh(sporeEyeGeo, this.sporeEyeMat);
    spEyeR.position.set(0.042, -0.032, -0.095);

    this.sporeBody.add(capWide, capMid, capTop, gill, stem, footL, footR, spEyeL, spEyeR);

    // 5 glowing bioluminescent spots around the mushroom cap
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.35;
      const spot = new THREE.Mesh(spotGeo, s % 2 === 0 ? this.sporeWingTealMat : this.sporeWingVioletMat);
      spot.position.set(Math.cos(a) * 0.17, 0.135 + (s % 2) * 0.035, Math.sin(a) * 0.17);
      spot.rotation.set(Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.35);
      this.sporeBody.add(spot);
    }

    // 2 articulated fluttering translucent crystal wings (`wingL`, `wingR`)
    const upperCrystalGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.018));
    const lowerCrystalGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.085, 0.016));
    const crystalTipGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));

    const buildSporeWing = (wing: THREE.Group, name: string, side: -1 | 1): void => {
      wing.name = name;
      wing.position.set(side * 0.09, -0.01, 0.065);
      const upper = new THREE.Mesh(upperCrystalGeo, this.sporeWingTealMat);
      upper.position.set(side * 0.13, 0.05, 0.03);
      upper.rotation.set(0.12, side * -0.18, side * 0.28);
      const lower = new THREE.Mesh(lowerCrystalGeo, this.sporeWingVioletMat);
      lower.position.set(side * 0.10, -0.045, 0.02);
      lower.rotation.set(-0.08, side * -0.14, side * -0.24);
      const tip = new THREE.Mesh(crystalTipGeo, this.sporeWingTealMat);
      tip.position.set(side * 0.25, 0.09, 0.04);
      tip.scale.set(1.4, 0.65, 0.35);
      wing.add(upper, lower, tip);
      this.sporeBody.add(wing);
    };
    buildSporeWing(this.sporeWingL, 'wingL', -1);
    buildSporeWing(this.sporeWingR, 'wingR', 1);

    // 2 gentle floating spore motes
    const sporeMoteGeo = trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(sporeMoteGeo, i === 0 ? this.sporeWingTealMat : this.sporeWingVioletMat);
      this.sporeMotes.push(m);
      this.sporeGroup.add(m);
    }

    this.sporeGroup.add(this.sporeBody);

    // =========================================================================
    // 3. TEMPEST OWL ECHO (`storm_owl_echo`)
    // =========================================================================
    this.owlGroup.name = 'storm_owl_echo';
    this.owlGroup.visible = false;

    const OWL_SAPPHIRE: readonly [number, number, number] = [0.13, 0.35, 0.72];
    const OWL_DEEP: readonly [number, number, number] = [0.08, 0.20, 0.46];
    const OWL_IVORY: readonly [number, number, number] = [0.92, 0.91, 0.84];
    const OWL_GOLD: readonly [number, number, number] = [0.95, 0.78, 0.28];
    const OWL_RIM: readonly [number, number, number] = [0.22, 0.56, 0.84];

    this.owlEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.owlEyeMat.color.setRGB(4.4, 3.4, 0.65);

    this.owlFeatherGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.owlFeatherGlowMat.color.setRGB(0.95, 2.9, 4.4);

    this.owlCrownMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.owlCrownMat.color.setRGB(1.8, 3.8, 5.2);

    // Sculpted sapphire-and-ivory mini storm-owl body & horned head
    const owlTorsoGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.20, 0.24, 0.19), OWL_SAPPHIRE, OWL_RIM));
    const owlChestGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.15, 0.18, 0.08), OWL_IVORY, OWL_RIM));
    const owlHeadGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.20, 0.16, 0.18), OWL_SAPPHIRE, OWL_RIM));
    const owlFaceGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.17, 0.10, 0.04), OWL_IVORY, OWL_RIM));
    const owlTuftGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.032, 0.10, 4), OWL_DEEP, OWL_RIM));
    const owlBeakGeo = trackGeo(bakeShadedGeo(new THREE.ConeGeometry(0.03, 0.075, 4), OWL_GOLD, OWL_RIM));
    const owlTailGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.13, 0.04, 0.18), OWL_DEEP, OWL_RIM));
    const owlTalonGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.045, 0.04, 0.06), OWL_GOLD, OWL_RIM));
    const owlEyeGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.042, 0.028));

    const oTorso = new THREE.Mesh(owlTorsoGeo, shadedMat);
    oTorso.position.set(0, -0.02, 0.01);
    oTorso.rotation.x = 0.16;
    const oChest = new THREE.Mesh(owlChestGeo, shadedMat);
    oChest.position.set(0, -0.03, -0.065);
    const oHead = new THREE.Mesh(owlHeadGeo, shadedMat);
    oHead.position.set(0, 0.145, -0.02);
    const oFace = new THREE.Mesh(owlFaceGeo, shadedMat);
    oFace.position.set(0, 0.14, -0.102);

    const oTuftL = new THREE.Mesh(owlTuftGeo, shadedMat);
    oTuftL.position.set(-0.085, 0.245, -0.01);
    oTuftL.rotation.set(-0.22, 0, 0.38);
    const oTuftR = new THREE.Mesh(owlTuftGeo, shadedMat);
    oTuftR.position.set(0.085, 0.245, -0.01);
    oTuftR.rotation.set(-0.22, 0, -0.38);

    const oBeak = new THREE.Mesh(owlBeakGeo, shadedMat);
    oBeak.rotation.x = -Math.PI * 0.5;
    oBeak.position.set(0, 0.12, -0.145);

    const oEyeL = new THREE.Mesh(owlEyeGeo, this.owlEyeMat);
    oEyeL.position.set(-0.048, 0.155, -0.118);
    const oEyeR = new THREE.Mesh(owlEyeGeo, this.owlEyeMat);
    oEyeR.position.set(0.048, 0.155, -0.118);

    const oTail = new THREE.Mesh(owlTailGeo, shadedMat);
    oTail.position.set(0, -0.12, 0.14);
    oTail.rotation.x = -0.38;

    const oTalonL = new THREE.Mesh(owlTalonGeo, shadedMat);
    oTalonL.position.set(-0.055, -0.155, -0.02);
    const oTalonR = new THREE.Mesh(owlTalonGeo, shadedMat);
    oTalonR.position.set(0.055, -0.155, -0.02);

    this.owlBody.add(
      oTorso,
      oChest,
      oHead,
      oFace,
      oTuftL,
      oTuftR,
      oBeak,
      oEyeL,
      oEyeR,
      oTail,
      oTalonL,
      oTalonR,
    );

    // 2 flapping articulated feathered wings (`wingL`, `wingR`)
    const owlWingMainGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.28, 0.036, 0.16), OWL_SAPPHIRE, OWL_RIM));
    const owlWingCovertGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.20, 0.042, 0.085), OWL_IVORY, OWL_RIM));
    const owlWingGlowGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.024, 0.065));

    const buildOwlWing = (wing: THREE.Group, name: string, side: -1 | 1): void => {
      wing.name = name;
      wing.position.set(side * 0.105, 0.03, 0.01);
      const main = new THREE.Mesh(owlWingMainGeo, shadedMat);
      main.position.set(side * 0.14, 0, 0.02);
      const covert = new THREE.Mesh(owlWingCovertGeo, shadedMat);
      covert.position.set(side * 0.10, 0.012, -0.03);
      const glowTip = new THREE.Mesh(owlWingGlowGeo, this.owlFeatherGlowMat);
      glowTip.position.set(side * 0.17, -0.005, 0.095);
      wing.add(main, covert, glowTip);
      this.owlBody.add(wing);
    };
    buildOwlWing(this.owlWingL, 'wingL', -1);
    buildOwlWing(this.owlWingR, 'wingR', 1);

    // Tiny crackling lightning halo crown above head
    this.stormCrown.name = 'stormCrown';
    this.stormCrown.position.set(0, 0.31, -0.01);
    const crownRingGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.014, 5, 18));
    const crownRing = new THREE.Mesh(crownRingGeo, this.owlCrownMat);
    crownRing.rotation.x = Math.PI * 0.5;
    this.stormCrown.add(crownRing);

    const sparkGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.075, 0.018));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spark = new THREE.Mesh(sparkGeo, i % 2 === 0 ? this.owlCrownMat : this.owlEyeMat);
      spark.position.set(Math.cos(a) * 0.125, 0.015, Math.sin(a) * 0.125);
      spark.rotation.set(0.32, a, 0.42);
      this.stormSparks.push(spark);
      this.stormCrown.add(spark);
    }
    this.owlBody.add(this.stormCrown);
    this.owlGroup.add(this.owlBody);

    // =========================================================================
    // 4. PRISM SERAPH ECHO (`prism_seraph_echo`)
    // =========================================================================
    this.seraphGroup.name = 'prism_seraph_echo';
    this.seraphGroup.visible = false;

    const ASTRO_GOLD: readonly [number, number, number] = [0.95, 0.78, 0.34];
    const PRISM_RIM: readonly [number, number, number] = [0.46, 0.32, 0.68];

    // Geometric floating prismatic diamond core (`rgb(2.6, 1.9, 4.2)`)
    this.prismCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.prismCoreMat.color.setRGB(2.6, 1.9, 4.2);

    this.prismHeartMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.prismHeartMat.color.setRGB(4.6, 3.8, 5.6);

    this.prismNodeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.prismNodeMat.color.setRGB(1.6, 4.0, 5.0);

    this.seraphWingMatA = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.80,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.seraphWingMatA.color.setRGB(3.2, 1.8, 4.4);

    this.seraphWingMatB = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.seraphWingMatB.color.setRGB(1.4, 3.6, 4.8);

    this.prismCore.name = 'prismCore';
    const diamondOuterGeo = trackGeo(new THREE.OctahedronGeometry(0.115, 0));
    const diamondInnerGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 0));
    const diamondOuter = new THREE.Mesh(diamondOuterGeo, this.prismCoreMat);
    diamondOuter.scale.set(0.88, 1.48, 0.88);
    const diamondInner = new THREE.Mesh(diamondInnerGeo, this.prismHeartMat);
    diamondInner.scale.set(0.75, 1.35, 0.75);
    this.prismCore.add(diamondOuter, diamondInner);

    // 2 counter-rotating interlocking golden astrolabe rings
    const ringAGeo = trackGeo(bakeShadedGeo(new THREE.TorusGeometry(0.21, 0.018, 6, 24), ASTRO_GOLD, PRISM_RIM));
    const ringBGeo = trackGeo(bakeShadedGeo(new THREE.TorusGeometry(0.17, 0.016, 6, 22), ASTRO_GOLD, PRISM_RIM));
    const ringNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.028, 0));

    this.astrolabeRingA.name = 'astrolabeRingA';
    this.astrolabeRingA.add(new THREE.Mesh(ringAGeo, shadedMat));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const node = new THREE.Mesh(ringNodeGeo, this.prismNodeMat);
      node.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0);
      this.astrolabeRingA.add(node);
    }

    this.astrolabeRingB.name = 'astrolabeRingB';
    this.astrolabeRingB.add(new THREE.Mesh(ringBGeo, shadedMat));
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI;
      const node = new THREE.Mesh(ringNodeGeo, this.prismCoreMat);
      node.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0);
      this.astrolabeRingB.add(node);
    }

    // 4 fanned miniature crystal seraph wings (upper-L, upper-R, lower-L, lower-R)
    const seraphFeatherLongGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.052, 0.018));
    const seraphFeatherMidGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.044, 0.016));
    const seraphFeatherShortGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.036, 0.014));

    const wingSpecs: readonly { side: -1 | 1; y: number; tiltZ: number; upper: boolean }[] = [
      { side: -1, y: 0.075, tiltZ: 0.42, upper: true },
      { side: 1, y: 0.075, tiltZ: -0.42, upper: true },
      { side: -1, y: -0.055, tiltZ: -0.34, upper: false },
      { side: 1, y: -0.055, tiltZ: 0.34, upper: false },
    ];
    for (let i = 0; i < wingSpecs.length; i++) {
      const spec = wingSpecs[i];
      const wg = new THREE.Group();
      wg.name = `seraphWing${i}`;
      wg.position.set(spec.side * 0.12, spec.y, 0.06);
      const matPrimary = spec.upper ? this.seraphWingMatA : this.seraphWingMatB;
      const matSecondary = spec.upper ? this.seraphWingMatB : this.seraphWingMatA;

      const f1 = new THREE.Mesh(seraphFeatherLongGeo, matPrimary);
      f1.position.set(spec.side * 0.14, 0.03, 0);
      f1.rotation.z = spec.tiltZ * 0.55;
      const f2 = new THREE.Mesh(seraphFeatherMidGeo, matSecondary);
      f2.position.set(spec.side * 0.11, -0.025, 0.01);
      f2.rotation.z = spec.tiltZ * 0.25;
      const f3 = new THREE.Mesh(seraphFeatherShortGeo, matPrimary);
      f3.position.set(spec.side * 0.08, -0.07, 0.02);
      wg.add(f1, f2, f3);

      this.seraphWings.push(wg);
      this.seraphGroup.add(wg);
    }

    this.seraphGroup.add(this.prismCore, this.astrolabeRingA, this.astrolabeRingB);

    // =========================================================================
    // 5. SUNDERED-MOON ECHO (`cleft_moon_echo`)
    // =========================================================================
    this.moonGroup.name = 'cleft_moon_echo';
    this.moonGroup.visible = false;

    const MOON_SILVER: readonly [number, number, number] = [0.82, 0.85, 0.92];
    const MOON_CRATER: readonly [number, number, number] = [0.54, 0.56, 0.68];
    const MOON_OBSIDIAN: readonly [number, number, number] = [0.10, 0.08, 0.16];
    const MOON_GOLD: readonly [number, number, number] = [0.94, 0.78, 0.36];
    const MOON_RIM: readonly [number, number, number] = [0.58, 0.16, 0.36];

    // Blazing HDR molten crimson-violet fracture inner glow (`rgb(4.5, 0.5, 1.4)`)
    this.moonRiftMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    this.moonRiftMat.color.setRGB(4.5, 0.5, 1.4);

    this.moonAuraMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.moonAuraMat.color.setRGB(5.0, 0.75, 2.0);

    this.swordBladeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    this.swordBladeMat.color.setRGB(4.5, 0.95, 2.6);

    this.swordEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.swordEdgeMat.color.setRGB(5.8, 3.8, 4.8);

    // Two separated sculpted 3D lunar silver hemispheres
    const moonRad = 0.175;
    const hemiLGeo = trackGeo(bakeShadedGeo(
      new THREE.SphereGeometry(moonRad, 14, 10, -Math.PI * 0.5, Math.PI),
      MOON_SILVER,
      MOON_RIM,
    ));
    const hemiRGeo = trackGeo(bakeShadedGeo(
      new THREE.SphereGeometry(moonRad, 14, 10, Math.PI * 0.5, Math.PI),
      MOON_SILVER,
      MOON_RIM,
    ));
    const fractureCapGeo = trackGeo(new THREE.CircleGeometry(moonRad * 0.98, 12));
    const craterGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.045, 0.045, 0.025), MOON_CRATER, MOON_RIM));

    this.moonHalfL.name = 'moonHalfL';
    const meshHalfL = new THREE.Mesh(hemiLGeo, shadedMat);
    const capL = new THREE.Mesh(fractureCapGeo, this.moonRiftMat);
    capL.rotation.y = Math.PI * 0.5;
    const craterL1 = new THREE.Mesh(craterGeo, shadedMat);
    craterL1.position.set(-0.145, 0.055, -0.075);
    const craterL2 = new THREE.Mesh(craterGeo, shadedMat);
    craterL2.position.set(-0.135, -0.065, 0.065);
    this.moonHalfL.add(meshHalfL, capL, craterL1, craterL2);
    this.moonHalfL.position.set(-0.042, 0, 0);

    this.moonHalfR.name = 'moonHalfR';
    const meshHalfR = new THREE.Mesh(hemiRGeo, shadedMat);
    const capR = new THREE.Mesh(fractureCapGeo, this.moonRiftMat);
    capR.rotation.y = -Math.PI * 0.5;
    const craterR1 = new THREE.Mesh(craterGeo, shadedMat);
    craterR1.position.set(0.145, -0.045, -0.07);
    const craterR2 = new THREE.Mesh(craterGeo, shadedMat);
    craterR2.position.set(0.125, 0.075, 0.065);
    this.moonHalfR.add(meshHalfR, capR, craterR1, craterR2);
    this.moonHalfR.position.set(0.042, 0, 0);

    // Molten crimson-violet fracture inner core & glowing seam shards bridging the split
    this.moonCleftCore.name = 'moonCleftCore';
    const riftDiscGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.28, 0.28));
    const riftCoreOctGeo = trackGeo(new THREE.OctahedronGeometry(0.078, 0));
    const riftShardGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.026, 0.028));

    const riftDisc = new THREE.Mesh(riftDiscGeo, this.moonAuraMat);
    const riftCoreOct = new THREE.Mesh(riftCoreOctGeo, this.moonRiftMat);
    riftCoreOct.scale.set(0.65, 1.45, 1.2);
    const shardTop = new THREE.Mesh(riftShardGeo, this.moonRiftMat);
    shardTop.position.set(0, 0.09, -0.05);
    shardTop.rotation.z = 0.25;
    const shardBot = new THREE.Mesh(riftShardGeo, this.moonRiftMat);
    shardBot.position.set(0, -0.08, 0.05);
    shardBot.rotation.z = -0.28;
    this.moonCleftCore.add(riftDisc, riftCoreOct, shardTop, shardBot);

    this.moonBody.rotation.z = 0.28;
    this.moonBody.add(this.moonHalfL, this.moonHalfR, this.moonCleftCore);
    this.moonGroup.add(this.moonBody);

    // 2 spinning miniature glowing crescent swords orbiting the split moon
    const hiltGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.024, 0.095, 0.024), MOON_OBSIDIAN, MOON_RIM));
    const guardGeo = trackGeo(bakeShadedGeo(new THREE.BoxGeometry(0.09, 0.024, 0.032), MOON_GOLD, MOON_RIM));
    const bladeLowerGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.14, 0.016));
    const bladeUpperGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.13, 0.014));
    const bladeEdgeGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.22, 0.010));

    for (let i = 0; i < 2; i++) {
      const sword = new THREE.Group();
      sword.name = `crescentSword${i}`;
      const hilt = new THREE.Mesh(hiltGeo, shadedMat);
      hilt.position.set(0, -0.10, 0);
      const guard = new THREE.Mesh(guardGeo, shadedMat);
      guard.position.set(0, -0.045, 0);
      const lower = new THREE.Mesh(bladeLowerGeo, this.swordBladeMat);
      lower.position.set(-0.008, 0.03, 0);
      lower.rotation.z = 0.12;
      const upper = new THREE.Mesh(bladeUpperGeo, this.swordBladeMat);
      upper.position.set(0.022, 0.14, 0);
      upper.rotation.z = -0.32;
      const edge = new THREE.Mesh(bladeEdgeGeo, this.swordEdgeMat);
      edge.position.set(0.016, 0.08, 0);
      edge.rotation.z = -0.10;
      sword.add(hilt, guard, lower, upper, edge);
      this.crescentSwords.push(sword);
      this.moonGroup.add(sword);
    }

    // Assemble hierarchy
    this.pulsePivot.add(
      this.wispGroup,
      this.sporeGroup,
      this.owlGroup,
      this.seraphGroup,
      this.moonGroup,
    );
    this.group.add(this.pulsePivot);
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(this.group);
  }

  get activeEcho(): string | null {
    return this._activeEcho;
  }

  /** Triggers a brief 0.35s bright scale/spin flare when the Echo fires a bolt or heals. */
  pulse(): void {
    if (this.disposed) return;
    this.pulseTime = PULSE_DURATION;
  }

  update(
    dt: number,
    time: number,
    echoKey: string | null,
    px: number,
    py: number,
    pz: number,
    yaw: number,
  ): void {
    if (this.disposed || !isEchoKey(echoKey)) {
      this._activeEcho = null;
      this.hasPos = false;
      this.pulseTime = 0;
      this.group.visible = false;
      this.wispGroup.visible = false;
      this.sporeGroup.visible = false;
      this.owlGroup.visible = false;
      this.seraphGroup.visible = false;
      this.moonGroup.visible = false;
      return;
    }

    this._activeEcho = echoKey;
    this.group.visible = true;
    this.wispGroup.visible = echoKey === 'wisp_lantern_echo';
    this.sporeGroup.visible = echoKey === 'spore_sprite_echo';
    this.owlGroup.visible = echoKey === 'storm_owl_echo';
    this.seraphGroup.visible = echoKey === 'prism_seraph_echo';
    this.moonGroup.visible = echoKey === 'cleft_moon_echo';

    const step = clamp(dt, 0, 0.25);

    // Shoulder hover target offset to player's left-rear/side rotated by yaw, gently bobbing
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const targetX = px + SHOULDER_OFFSET_X * cy + SHOULDER_OFFSET_Z * sy;
    const targetY = py + HOVER_HEIGHT + Math.sin(time * BOB_FREQ) * BOB_AMP;
    const targetZ = pz - SHOULDER_OFFSET_X * sy + SHOULDER_OFFSET_Z * cy;

    // Smooth exponential spring-damped follow (`1 - Math.exp(-dt * 8)`)
    if (!this.hasPos || step <= 0) {
      this.curX = targetX;
      this.curY = targetY;
      this.curZ = targetZ;
      this.curYaw = yaw;
      this.hasPos = true;
    } else {
      const dx = targetX - this.curX;
      const dy = targetY - this.curY;
      const dz = targetZ - this.curZ;
      if (dx * dx + dy * dy + dz * dz > TELEPORT_SNAP_SQ) {
        this.curX = targetX;
        this.curY = targetY;
        this.curZ = targetZ;
        this.curYaw = yaw;
      } else {
        const followK = 1 - Math.exp(-step * FOLLOW_SPEED);
        this.curX += dx * followK;
        this.curY += dy * followK;
        this.curZ += dz * followK;
        this.curYaw += angleDiff(this.curYaw, yaw) * followK;
      }
    }

    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.set(0, this.curYaw, 0);

    // Pulse flare timer (0.35s bright scale + full spin burst)
    if (this.pulseTime > 0) {
      this.pulseTime = Math.max(0, this.pulseTime - step);
    }
    const pulseNorm = this.pulseTime > 0 ? this.pulseTime / PULSE_DURATION : 0;
    const flare = pulseNorm > 0 ? Math.sin(pulseNorm * Math.PI * 0.5) : 0;
    const pulseScale = 1.0 + flare * 0.38;
    const pulseSpinY = pulseNorm > 0 ? (1 - pulseNorm * pulseNorm) * Math.PI * 2 : 0;
    this.pulsePivot.scale.setScalar(pulseScale);
    this.pulsePivot.rotation.set(0, pulseSpinY, 0);

    const glowBoost = 1.0 + flare * 0.72;

    // Per-companion bespoke animation
    if (echoKey === 'wisp_lantern_echo') {
      this.wispCage.rotation.set(
        Math.sin(time * 2.1) * 0.08,
        time * 0.65,
        Math.cos(time * 1.9) * 0.09,
      );
      const flicker = 0.90 + 0.18 * Math.sin(time * 16.0) + 0.10 * Math.cos(time * 27.0);
      this.wispCore.scale.set(0.84 * flicker, (1.28 + flare * 0.30) * flicker, 0.84 * flicker);
      this.wispCore.rotation.y = time * 2.6;
      this.wispHeart.scale.set(0.72 * flicker, 1.20 * flicker, 0.72 * flicker);
      this.wispHeart.rotation.y = -time * 3.8;

      const coreK = flicker * glowBoost;
      this.wispCoreMat.color.setRGB(3.6 * coreK, 2.1 * coreK, 0.55 * coreK);
      this.wispHeartMat.color.setRGB(5.2 * coreK, 3.8 * coreK, 1.4 * coreK);
      this.wispEmberMat.color.setRGB(4.0 * glowBoost, 1.85 * glowBoost, 0.42 * glowBoost);

      for (let i = 0; i < this.wispEmbers.length; i++) {
        const a = time * (2.6 + i * 0.45) + (i * Math.PI * 2) / 3;
        const rad = 0.25 + 0.04 * Math.sin(time * 3.5 + i * 2.0) + flare * 0.07;
        const mote = this.wispEmbers[i];
        mote.position.set(
          Math.cos(a) * rad,
          Math.sin(time * 4.2 + i * 2.1) * 0.12,
          Math.sin(a) * rad,
        );
        mote.rotation.set(time * 3.0 + i, time * 4.0, 0);
        mote.scale.setScalar(0.82 + 0.28 * Math.sin(time * 12.0 + i * 2.3));
      }
    } else if (echoKey === 'spore_sprite_echo') {
      this.sporeBody.rotation.set(
        Math.sin(time * 2.6) * 0.08,
        Math.sin(time * 1.7) * 0.16,
        Math.cos(time * 2.2) * 0.07,
      );
      const flutter = Math.sin(time * (18.5 + flare * 14.0));
      const flapY = 0.34 + flutter * 0.54;
      const flapZ = 0.14 + flutter * 0.28;
      this.sporeWingL.rotation.set(0.08, flapY, -flapZ);
      this.sporeWingR.rotation.set(0.08, -flapY, flapZ);

      const bioPulse = (0.92 + 0.14 * Math.sin(time * 5.2)) * glowBoost;
      this.sporeEyeMat.color.setRGB(2.6 * bioPulse, 4.6 * bioPulse, 3.8 * bioPulse);
      this.sporeWingTealMat.color.setRGB(1.1 * bioPulse, 3.8 * bioPulse, 3.2 * bioPulse);
      this.sporeWingVioletMat.color.setRGB(2.9 * bioPulse, 1.35 * bioPulse, 4.4 * bioPulse);

      for (let i = 0; i < this.sporeMotes.length; i++) {
        const a = time * 2.1 + i * Math.PI;
        const m = this.sporeMotes[i];
        m.position.set(Math.cos(a) * 0.18, -0.14 + Math.sin(time * 3.8 + i * 2.5) * 0.06, Math.sin(a) * 0.18);
        m.rotation.y = time * 3.0;
      }
    } else if (echoKey === 'storm_owl_echo') {
      const wingCycle = Math.sin(time * 8.4);
      this.owlBody.position.y = -wingCycle * 0.035;
      this.owlBody.rotation.set(0.06 + Math.cos(time * 8.4) * 0.05, Math.sin(time * 1.6) * 0.12, 0);

      const flapZ = 0.08 + wingCycle * (0.58 + flare * 0.24);
      const sweepY = 0.16 - wingCycle * 0.12;
      this.owlWingL.rotation.set(0.06, sweepY, -flapZ);
      this.owlWingR.rotation.set(0.06, -sweepY, flapZ);

      // Crackling lightning halo crown
      this.stormCrown.rotation.y = time * (3.6 + flare * 6.0);
      this.stormCrown.rotation.z = Math.sin(time * 5.0) * 0.08;
      const crackle = 0.85 + 0.30 * Math.abs(Math.sin(time * 29.0)) + 0.15 * Math.cos(time * 43.0);
      for (let i = 0; i < this.stormSparks.length; i++) {
        const s = this.stormSparks[i];
        const jolt = 0.65 + 0.60 * Math.abs(Math.sin(time * 24.0 + i * 1.9));
        s.scale.set(1, jolt, 1);
      }

      const eyeK = (0.94 + 0.12 * Math.sin(time * 7.0)) * glowBoost;
      const stormK = crackle * glowBoost;
      this.owlEyeMat.color.setRGB(4.4 * eyeK, 3.4 * eyeK, 0.65 * eyeK);
      this.owlFeatherGlowMat.color.setRGB(0.95 * stormK, 2.9 * stormK, 4.4 * stormK);
      this.owlCrownMat.color.setRGB(1.8 * stormK, 3.8 * stormK, 5.2 * stormK);
    } else if (echoKey === 'prism_seraph_echo') {
      this.prismCore.rotation.set(Math.sin(time * 1.8) * 0.18, time * 2.2, Math.cos(time * 1.5) * 0.14);
      const corePulse = 0.94 + 0.12 * Math.sin(time * 6.0);
      this.prismCore.scale.setScalar(corePulse);

      // Counter-rotating interlocking golden astrolabe rings
      this.astrolabeRingA.rotation.set(0.55 + Math.sin(time * 1.1) * 0.15, time * 2.1, time * 0.9);
      this.astrolabeRingB.rotation.set(-0.72, -time * 2.8, -time * 1.35);

      // 4 fanned miniature crystal seraph wings breathing & flaring on pulse
      const fanBeat = Math.sin(time * 4.6) * 0.16;
      for (let i = 0; i < this.seraphWings.length; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const upper = i < 2;
        const w = this.seraphWings[i];
        const spreadY = (upper ? 0.24 : 0.36) - flare * 0.20 + fanBeat * 0.45;
        const liftZ = (upper ? 0.16 : -0.14) + fanBeat * (upper ? 1.0 : -0.8) + flare * (upper ? 0.24 : -0.18);
        w.rotation.set(0, side * -spreadY, side * liftZ);
      }

      const prismK = (0.92 + 0.16 * Math.sin(time * 7.2)) * glowBoost;
      this.prismCoreMat.color.setRGB(2.6 * prismK, 1.9 * prismK, 4.2 * prismK);
      this.prismHeartMat.color.setRGB(4.6 * prismK, 3.8 * prismK, 5.6 * prismK);
      this.prismNodeMat.color.setRGB(1.6 * prismK, 4.0 * prismK, 5.0 * prismK);
      this.seraphWingMatA.color.setRGB(3.2 * prismK, 1.8 * prismK, 4.4 * prismK);
      this.seraphWingMatB.color.setRGB(1.4 * prismK, 3.6 * prismK, 4.8 * prismK);
    } else {
      // Sundered-Moon Echo (`cleft_moon_echo`)
      this.moonBody.rotation.set(
        Math.sin(time * 1.4) * 0.12,
        time * 0.85,
        0.28 + Math.cos(time * 1.7) * 0.06,
      );
      // Split gap breathes gently and widens dramatically on pulse()
      const splitGap = 0.044 + Math.sin(time * 3.6) * 0.012 + flare * 0.036;
      this.moonHalfL.position.x = -splitGap;
      this.moonHalfR.position.x = splitGap;
      this.moonCleftCore.rotation.x = time * 1.8;
      this.moonCleftCore.scale.set(1 + flare * 0.65, 1 + Math.sin(time * 7.0) * 0.08, 1 + Math.cos(time * 6.0) * 0.08);

      const riftK = (0.92 + 0.18 * Math.sin(time * 9.5)) * glowBoost;
      this.moonRiftMat.color.setRGB(4.5 * riftK, 0.5 * riftK, 1.4 * riftK);
      this.moonAuraMat.color.setRGB(5.0 * riftK, 0.75 * riftK, 2.0 * riftK);
      this.swordBladeMat.color.setRGB(4.5 * glowBoost, 0.95 * glowBoost, 2.6 * glowBoost);
      this.swordEdgeMat.color.setRGB(5.8 * glowBoost, 3.8 * glowBoost, 4.8 * glowBoost);

      // 2 spinning miniature glowing crescent swords orbiting the sundered moon
      this.swordOrbitPhase += step * (3.2 + flare * 7.5);
      for (let i = 0; i < this.crescentSwords.length; i++) {
        const a = this.swordOrbitPhase + i * Math.PI;
        const rad = 0.34 + flare * 0.08;
        const tilt = i === 0 ? 0.36 : -0.36;
        const sw = this.crescentSwords[i];
        sw.position.set(
          Math.cos(a) * rad,
          Math.sin(a) * rad * tilt,
          Math.sin(a) * rad,
        );
        sw.rotation.set(
          time * 3.8 + i * Math.PI,
          -a + Math.PI * 0.5,
          tilt * 1.2 + Math.sin(time * 5.0 + i) * 0.25,
        );
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._activeEcho = null;
    this.hasPos = false;
    this.pulseTime = 0;
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
