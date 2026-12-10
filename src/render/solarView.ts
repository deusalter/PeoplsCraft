// Live In-Combat 3D Solar Crucible Juggernaut (`Sūrya-Kund`):
// Articulated 4.0-block obsidian-and-gold armored Crucible Juggernaut with crowned molten greathelm,
// blazing white-gold vertical T-visor, colossal spiked furnace pauldrons, glowing magma chest furnace core,
// 2 hovering molten chain-rings behind shoulders, and a colossal 5.0-block Twin-Headed Obsidian & Magma
// Crucible Warhammer with 6 distinct combat & cutscene choreographies + Phase-2 blazing solar overdrive.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function lerpAngle(a: number, b: number, k: number): number {
  return a + angleDiff(a, b) * k;
}

function setClampedRGB(c: THREE.Color, r: number, g: number, b: number, maxVal = 2.2): void {
  c.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

/** Bakes directional + warm volcanic-ember rim vertex shading onto a geometry (scene uses custom unlit shaders). */
function bakeSolarShadedGeo(
  geo: THREE.BufferGeometry,
  base: readonly [number, number, number],
  rim: readonly [number, number, number] = [0.44, 0.14, 0.03],
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = nrm.count;
  const col = new Float32Array(count * 3);
  const lx = 0.36, ly = 0.78, lz = 0.51;
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const lit = 0.48 + 0.62 * smoothstep(-0.55, 0.85, ndl);
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.85) * 0.34 + Math.max(0, -ny) * 0.16;
    col[i * 3] = base[0] * lit + rim[0] * rimAmt;
    col[i * 3 + 1] = base[1] * lit + rim[1] * rimAmt;
    col[i * 3 + 2] = base[2] * lit + rim[2] * rimAmt;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** 4-point diamond solar flare glint for the crucible warhammer overdrive. */
function buildSolarGlintGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5, hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([1, 1, 1, 0.68, 0.22, 0.04, 1.0, 0.78, 0.34, 0.68, 0.22, 0.04, 1.0, 0.78, 0.34]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

/** Sculpted heavy obsidian warhammer face block with beveled anvil facets. */
function buildHammerAnvilHeadGeo(lengthZ: number, widthX: number, heightY: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(widthX, heightY, lengthZ, 2, 2, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const az = Math.abs(z) / (lengthZ * 0.5);
    // Flared twin anvil faces at the ends, pinched obsidian waist in the middle
    const flare = lerp(0.82, 1.18, smoothstep(0.15, 0.92, az));
    const bevel = az > 0.92 ? 0.92 : 1.0;
    x *= flare * bevel;
    y *= flare * bevel;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return bakeSolarShadedGeo(geo, [0.034, 0.024, 0.028], [0.50, 0.16, 0.03]);
}

export class SolarView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Articulated rig hierarchy (standing on y = 0, facing +Z, total height ~4.0 blocks)
  private readonly rig = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly chainRingL = new THREE.Group();
  private readonly chainRingR = new THREE.Group();
  private readonly hammerGroup = new THREE.Group();
  private readonly hammerCoreRing: THREE.Mesh;
  private readonly hammerGlint = new THREE.Group();

  // Animated HDR emissive materials
  private readonly visorMat: THREE.MeshBasicMaterial;
  private readonly furnaceCoreMat: THREE.MeshBasicMaterial;
  private readonly magmaSeamMat: THREE.MeshBasicMaterial;
  private readonly chainGlowMat: THREE.MeshBasicMaterial;
  private readonly hammerMagmaMat: THREE.MeshBasicMaterial;
  private readonly hammerCoreMat: THREE.MeshBasicMaterial;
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
  private stridePhase = 0;
  private atkTimer = 0;
  private coronaSpin = 0;
  private phase2Blend = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // Deep dark volcanic iron & obsidian plates contrasting against burnished solar gold
    const OBSIDIAN: readonly [number, number, number] = [0.036, 0.026, 0.030];
    const BASALT_DARK: readonly [number, number, number] = [0.022, 0.016, 0.019];
    const SOLAR_GOLD: readonly [number, number, number] = [0.78, 0.54, 0.14];
    const GOLD_RIM: readonly [number, number, number] = [0.42, 0.20, 0.04];
    const BRONZE: readonly [number, number, number] = [0.30, 0.17, 0.08];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Controlled HDR emissive materials (`toneMapped: false`, strictly clamped <= 2.2 to preserve rich gold/magma contrast)
    this.visorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.visorMat.color, 1.85, 1.38, 0.45, 2.2);

    this.furnaceCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.furnaceCoreMat.color, 1.78, 0.68, 0.11, 2.2);

    this.magmaSeamMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    setClampedRGB(this.magmaSeamMat.color, 1.58, 0.48, 0.07, 2.1);

    this.chainGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.chainGlowMat.color, 1.62, 0.58, 0.10, 2.1);

    this.hammerMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    setClampedRGB(this.hammerMagmaMat.color, 1.76, 0.58, 0.09, 2.2);

    this.hammerCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    setClampedRGB(this.hammerCoreMat.color, 1.88, 1.18, 0.28, 2.2);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 2.12, 1.42, 0.40, 2.2);

    // ---- 1. Armored Obsidian & Gold Juggernaut Legs (y = 0..1.44) ----
    const thighGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.40, 0.72, 0.44), OBSIDIAN));
    const kneeGeo = trackGeo(bakeSolarShadedGeo(new THREE.OctahedronGeometry(0.22, 0), SOLAR_GOLD, GOLD_RIM));
    const shinGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.36, 0.68, 0.40), BASALT_DARK));
    const greaveTrimGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.16, 0.60, 0.12), SOLAR_GOLD, GOLD_RIM));
    const kneeSpikeGeo = trackGeo(bakeSolarShadedGeo(new THREE.ConeGeometry(0.07, 0.26, 4), SOLAR_GOLD, GOLD_RIM));
    const bootGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.42, 0.22, 0.60), OBSIDIAN));
    const bootTrimGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.44, 0.08, 0.16), SOLAR_GOLD, GOLD_RIM));

    const buildLeg = (leg: THREE.Group, xPos: number): void => {
      leg.position.set(xPos, 1.44, 0);
      const thigh = new THREE.Mesh(thighGeo, shadedMat);
      thigh.position.set(0, -0.36, 0);
      const knee = new THREE.Mesh(kneeGeo, shadedMat);
      knee.position.set(0, -0.70, 0.23);
      knee.scale.set(1.0, 1.25, 0.72);
      const kneeSpike = new THREE.Mesh(kneeSpikeGeo, shadedMat);
      kneeSpike.position.set(0, -0.70, 0.36);
      kneeSpike.rotation.x = Math.PI * 0.45;
      const shin = new THREE.Mesh(shinGeo, shadedMat);
      shin.position.set(0, -1.04, -0.02);
      const trim = new THREE.Mesh(greaveTrimGeo, shadedMat);
      trim.position.set(0, -1.02, 0.19);
      const boot = new THREE.Mesh(bootGeo, shadedMat);
      boot.position.set(0, -1.33, 0.08);
      const bootToe = new THREE.Mesh(bootTrimGeo, shadedMat);
      bootToe.position.set(0, -1.32, 0.34);
      leg.add(thigh, knee, kneeSpike, shin, trim, boot, bootToe);
    };
    buildLeg(this.legL, 0.36);
    buildLeg(this.legR, -0.36);
    this.rig.add(this.legL, this.legR);

    // ---- 2. Heavy Crucible Torso + Magma Chest Furnace Core + Colossal Spiked Furnace Pauldrons (y = 1.44..3.04) ----
    this.torso.position.set(0, 1.44, 0);

    const waistGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.96, 0.40, 0.62), BASALT_DARK));
    const beltGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(1.14, 0.18, 0.70), SOLAR_GOLD, GOLD_RIM));
    const buckleGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
    const tassetGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.36, 0.68, 0.54), OBSIDIAN));
    const tassetTrimGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.10, 0.64, 0.56), SOLAR_GOLD, GOLD_RIM));
    const chestGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(1.36, 1.12, 0.78), OBSIDIAN));
    const breastplateGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(1.18, 0.76, 0.24), BRONZE, GOLD_RIM));
    const collarGeo = trackGeo(bakeSolarShadedGeo(new THREE.CylinderGeometry(0.46, 0.62, 0.30, 6), SOLAR_GOLD, GOLD_RIM));
    const furnaceCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.28, 1));
    const furnaceRingGeo = trackGeo(new THREE.TorusGeometry(0.34, 0.052, 6, 20));
    const grilleBarGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.05, 0.48, 0.06), OBSIDIAN));

    const waist = new THREE.Mesh(waistGeo, shadedMat);
    waist.position.set(0, 0.20, 0);
    const belt = new THREE.Mesh(beltGeo, shadedMat);
    belt.position.set(0, 0.26, 0.02);
    const buckle = new THREE.Mesh(buckleGeo, this.furnaceCoreMat);
    buckle.position.set(0, 0.26, 0.38);

    const buildTasset = (side: -1 | 1): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(side * 0.56, -0.06, 0);
      g.rotation.z = side * 0.22;
      g.add(new THREE.Mesh(tassetGeo, shadedMat));
      const tr = new THREE.Mesh(tassetTrimGeo, shadedMat);
      tr.position.set(side * 0.14, 0, 0);
      g.add(tr);
      return g;
    };

    const chest = new THREE.Mesh(chestGeo, shadedMat);
    chest.position.set(0, 0.94, 0);
    const breastplate = new THREE.Mesh(breastplateGeo, shadedMat);
    breastplate.position.set(0, 1.00, 0.36);
    const gorget = new THREE.Mesh(collarGeo, shadedMat);
    gorget.position.set(0, 1.54, 0);

    // Glowing magma chest furnace core with forged obsidian grate bars
    const furnaceCore = new THREE.Mesh(furnaceCoreGeo, this.furnaceCoreMat);
    furnaceCore.position.set(0, 1.02, 0.46);
    furnaceCore.scale.set(0.95, 1.15, 0.48);
    const furnaceRing = new THREE.Mesh(furnaceRingGeo, this.magmaSeamMat);
    furnaceRing.position.set(0, 1.02, 0.48);
    for (let i = -1; i <= 1; i++) {
      const bar = new THREE.Mesh(grilleBarGeo, shadedMat);
      bar.position.set(i * 0.12, 1.02, 0.54);
      this.torso.add(bar);
    }

    // Colossal spiked furnace pauldrons
    const pauldronMainGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.76, 0.56, 0.84), OBSIDIAN));
    const pauldronRimGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.84, 0.14, 0.90), SOLAR_GOLD, GOLD_RIM));
    const pauldronStackGeo = trackGeo(bakeSolarShadedGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 6), BASALT_DARK));
    const stackGlowGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.10, 6));
    const pauldronSpikeGeo = trackGeo(bakeSolarShadedGeo(new THREE.ConeGeometry(0.10, 0.58, 5), SOLAR_GOLD, GOLD_RIM));

    const buildPauldron = (side: -1 | 1): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(side * 0.94, 1.28, 0);
      p.rotation.z = -side * 0.22;
      p.add(new THREE.Mesh(pauldronMainGeo, shadedMat));

      const rimTop = new THREE.Mesh(pauldronRimGeo, shadedMat);
      rimTop.position.set(side * 0.05, 0.24, 0);
      const rimBot = new THREE.Mesh(pauldronRimGeo, shadedMat);
      rimBot.scale.set(1.04, 0.85, 1.04);
      rimBot.position.set(side * 0.06, -0.24, 0);
      p.add(rimTop, rimBot);

      // Glowing magma furnace seam beneath pauldron edge
      const seam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.07, 0.86)), this.magmaSeamMat);
      seam.position.set(side * 0.08, 0.04, 0);
      p.add(seam);

      // Twin furnace vent stacks + outward solar spikes
      for (const zOff of [-0.18, 0.18]) {
        const stack = new THREE.Mesh(pauldronStackGeo, shadedMat);
        stack.position.set(side * 0.12, 0.42, zOff);
        stack.rotation.z = -side * 0.18;
        const glow = new THREE.Mesh(stackGlowGeo, this.furnaceCoreMat);
        glow.position.set(side * 0.16, 0.62, zOff);
        glow.rotation.z = -side * 0.18;
        p.add(stack, glow);
      }

      const spikeOuter = new THREE.Mesh(pauldronSpikeGeo, shadedMat);
      spikeOuter.position.set(side * 0.54, 0.22, 0);
      spikeOuter.rotation.z = -side * 1.05;
      const spikeHigh = new THREE.Mesh(pauldronSpikeGeo, shadedMat);
      spikeHigh.scale.setScalar(0.85);
      spikeHigh.position.set(side * 0.44, 0.46, 0);
      spikeHigh.rotation.z = -side * 0.52;
      p.add(spikeOuter, spikeHigh);
      return p;
    };

    this.torso.add(
      waist, belt, buckle, buildTasset(1), buildTasset(-1),
      chest, breastplate, gorget, furnaceCore, furnaceRing,
      buildPauldron(1), buildPauldron(-1),
    );

    // ---- 3. Crowned Molten Greathelm + Blazing White-Gold Vertical T-Visor (y ~3.04..4.02) ----
    this.head.position.set(0, 1.62, 0.04);
    const helmGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.56, 0.62, 0.60), OBSIDIAN));
    const faceGuardGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.48, 0.48, 0.16), BASALT_DARK));
    const crownBandGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.62, 0.12, 0.64), SOLAR_GOLD, GOLD_RIM));
    const visorHorizGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.068, 0.08));
    const visorVertGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.34, 0.08));
    const crownSpikeTallGeo = trackGeo(bakeSolarShadedGeo(new THREE.ConeGeometry(0.075, 0.46, 4), SOLAR_GOLD, GOLD_RIM));
    const crownSpikeSideGeo = trackGeo(bakeSolarShadedGeo(new THREE.ConeGeometry(0.06, 0.34, 4), SOLAR_GOLD, GOLD_RIM));

    const helm = new THREE.Mesh(helmGeo, shadedMat);
    helm.position.set(0, 0.31, 0);
    const faceGuard = new THREE.Mesh(faceGuardGeo, shadedMat);
    faceGuard.position.set(0, 0.28, 0.28);
    const crownBand = new THREE.Mesh(crownBandGeo, shadedMat);
    crownBand.position.set(0, 0.58, 0.02);

    // Blazing white-gold vertical T-visor (+Z forward)
    const visorH = new THREE.Mesh(visorHorizGeo, this.visorMat);
    visorH.position.set(0, 0.38, 0.36);
    const visorV = new THREE.Mesh(visorVertGeo, this.visorMat);
    visorV.position.set(0, 0.24, 0.36);

    // Radiant solar crown spires reaching ~4.02 blocks total height
    const crownCenter = new THREE.Mesh(crownSpikeTallGeo, shadedMat);
    crownCenter.position.set(0, 0.84, 0.22);
    crownCenter.rotation.x = 0.14;
    const crownL = new THREE.Mesh(crownSpikeSideGeo, shadedMat);
    crownL.position.set(0.24, 0.78, 0.16);
    crownL.rotation.set(0.10, 0, -0.26);
    const crownR = new THREE.Mesh(crownSpikeSideGeo, shadedMat);
    crownR.position.set(-0.24, 0.78, 0.16);
    crownR.rotation.set(0.10, 0, 0.26);
    const crownBackL = new THREE.Mesh(crownSpikeSideGeo, shadedMat);
    crownBackL.position.set(0.26, 0.74, -0.14);
    crownBackL.rotation.set(-0.18, 0, -0.36);
    const crownBackR = new THREE.Mesh(crownSpikeSideGeo, shadedMat);
    crownBackR.position.set(-0.26, 0.74, -0.14);
    crownBackR.rotation.set(-0.18, 0, 0.36);

    this.head.add(
      helm, faceGuard, crownBand, visorH, visorV,
      crownCenter, crownL, crownR, crownBackL, crownBackR,
    );
    this.torso.add(this.head);

    // ---- 4. 2 Hovering Molten Chain-Rings Behind Shoulders (`chainRingL`, `chainRingR`) ----
    const chainMainRingGeo = trackGeo(new THREE.TorusGeometry(0.96, 0.062, 6, 28));
    const chainLinkGeo = trackGeo(bakeSolarShadedGeo(new THREE.TorusGeometry(0.16, 0.045, 5, 10), OBSIDIAN));
    const chainEmberGeo = trackGeo(new THREE.OctahedronGeometry(0.09, 0));

    const populateChainRing = (ringGrp: THREE.Group, xOff: number, yOff: number, zOff: number, tiltZ: number): void => {
      ringGrp.position.set(xOff, yOff, zOff);
      ringGrp.rotation.set(0.24, xOff > 0 ? -0.32 : 0.32, tiltZ);
      ringGrp.add(new THREE.Mesh(chainMainRingGeo, this.chainGlowMat));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const link = new THREE.Mesh(chainLinkGeo, shadedMat);
        link.position.set(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0);
        link.rotation.set(i % 2 === 0 ? 0 : Math.PI * 0.5, 0, a);
        ringGrp.add(link);
        if (i % 2 === 0) {
          const gem = new THREE.Mesh(chainEmberGeo, this.furnaceCoreMat);
          gem.position.set(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0.04);
          ringGrp.add(gem);
        }
      }
    };
    populateChainRing(this.chainRingL, 0.88, 1.38, -0.78, 0.24);
    populateChainRing(this.chainRingR, -0.88, 1.38, -0.78, -0.24);
    this.torso.add(this.chainRingL, this.chainRingR);

    // ---- 5. Articulated Heavy Gauntleted Arms (`armL` at +X, `armR` at -X wielding 5.0-block Warhammer) ----
    const upperArmGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.36, 0.62, 0.38), OBSIDIAN));
    const forearmGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.40, 0.60, 0.42), BASALT_DARK));
    const gauntletBandGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.44, 0.16, 0.46), SOLAR_GOLD, GOLD_RIM));

    const populateArm = (arm: THREE.Group, xPos: number): void => {
      arm.position.set(xPos, 1.16, 0);
      const upper = new THREE.Mesh(upperArmGeo, shadedMat);
      upper.position.set(0, -0.31, 0);
      const fore = new THREE.Mesh(forearmGeo, shadedMat);
      fore.position.set(0, -0.86, 0.05);
      const band = new THREE.Mesh(gauntletBandGeo, shadedMat);
      band.position.set(0, -0.74, 0.05);
      arm.add(upper, fore, band);
    };
    populateArm(this.armL, 0.88);
    populateArm(this.armR, -0.88);
    this.torso.add(this.armL, this.armR);

    // ---- 6. Colossal 5.0-Block Twin-Headed Obsidian & Magma Crucible Warhammer (`hammerGroup`) ----
    // Pommel spike (-1.50..-1.10) + forged shaft (-1.10..+2.20) + twin anvil head (+2.20..+3.08) + crown spike (+3.08..+3.50) = 5.00 blocks!
    this.hammerGroup.position.set(0, -1.06, 0.10);

    const shaftGeo = trackGeo(bakeSolarShadedGeo(new THREE.CylinderGeometry(0.088, 0.10, 3.30, 8), BASALT_DARK));
    const gripCollarGeo = trackGeo(bakeSolarShadedGeo(new THREE.TorusGeometry(0.125, 0.030, 6, 12), SOLAR_GOLD, GOLD_RIM));
    const pommelGeo = trackGeo(bakeSolarShadedGeo(new THREE.ConeGeometry(0.15, 0.42, 5), SOLAR_GOLD, GOLD_RIM));
    const hammerHeadGeo = trackGeo(buildHammerAnvilHeadGeo(1.76, 0.76, 0.88));
    const forgeBandGeo = trackGeo(bakeSolarShadedGeo(new THREE.BoxGeometry(0.84, 0.94, 0.16), SOLAR_GOLD, GOLD_RIM));
    const magmaFaceGeo = trackGeo(new THREE.BoxGeometry(0.64, 0.72, 0.06));
    const magmaVeinGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.14, 1.48));
    const headCoreRingGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.052, 6, 22));
    const crownPikeGeo = trackGeo(bakeSolarShadedGeo(new THREE.ConeGeometry(0.18, 0.46, 4), SOLAR_GOLD, GOLD_RIM));

    const shaft = new THREE.Mesh(shaftGeo, shadedMat);
    shaft.position.set(0, 0.55, 0);
    this.hammerGroup.add(shaft);

    for (let i = 0; i < 4; i++) {
      const collar = new THREE.Mesh(gripCollarGeo, shadedMat);
      collar.position.set(0, -0.82 + i * 0.92, 0);
      collar.rotation.x = Math.PI * 0.5;
      this.hammerGroup.add(collar);
    }

    const pommel = new THREE.Mesh(pommelGeo, shadedMat);
    pommel.position.set(0, -1.29, 0);
    pommel.rotation.x = Math.PI;

    // Massive Twin-Headed Obsidian Anvil Block (+2.20..+3.08)
    const headBlock = new THREE.Mesh(hammerHeadGeo, shadedMat);
    headBlock.position.set(0, 2.64, 0);

    // Gilded forge-bands clamping both hammer ends
    const bandFwd = new THREE.Mesh(forgeBandGeo, shadedMat);
    bandFwd.position.set(0, 2.64, 0.52);
    const bandBack = new THREE.Mesh(forgeBandGeo, shadedMat);
    bandBack.position.set(0, 2.64, -0.52);

    // Blazing molten magma impact faces (+Z and -Z) + horizontal magma veins
    const magmaFaceFwd = new THREE.Mesh(magmaFaceGeo, this.hammerMagmaMat);
    magmaFaceFwd.position.set(0, 2.64, 0.90);
    const magmaFaceBack = new THREE.Mesh(magmaFaceGeo, this.hammerMagmaMat);
    magmaFaceBack.position.set(0, 2.64, -0.90);
    const magmaVein = new THREE.Mesh(magmaVeinGeo, this.hammerMagmaMat);
    magmaVein.position.set(0, 2.64, 0);

    // Spinning molten crucible containment ring around the warhammer center
    this.hammerCoreRing = new THREE.Mesh(headCoreRingGeo, this.hammerCoreMat);
    this.hammerCoreRing.position.set(0, 2.64, 0);
    this.hammerCoreRing.rotation.y = Math.PI * 0.5;

    // Top solar pike spire (+3.08..+3.50)
    const crownPike = new THREE.Mesh(crownPikeGeo, shadedMat);
    crownPike.position.set(0, 3.29, 0);

    // 4-point HDR solar flare glint at the crucible core
    const gH = new THREE.Mesh(trackGeo(buildSolarGlintGeo(3.0, 0.30)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildSolarGlintGeo(2.5, 0.24)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.hammerGlint.add(gH, gV);
    this.hammerGlint.position.set(0, 2.64, 0.45);
    this.hammerGlint.visible = false;

    this.hammerGroup.add(
      pommel, headBlock, bandFwd, bandBack, magmaFaceFwd, magmaFaceBack,
      magmaVein, this.hammerCoreRing, crownPike, this.hammerGlint,
    );
    this.armR.add(this.hammerGroup);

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
    this.coronaSpin = 0;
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
      if (atkState !== 5) this.coronaSpin = 0;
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

    const posAlpha = step > 0 ? 1 - Math.exp(-15 * step) : 1;
    const yawAlpha = step > 0 ? 1 - Math.exp(-13 * step) : 1;
    const prevX = this.curX;
    const prevZ = this.curZ;
    this.curX = lerp(this.curX, tx, posAlpha);
    this.curY = lerp(this.curY, ty, posAlpha);
    this.curZ = lerp(this.curZ, tz, posAlpha);
    this.curYaw = lerpAngle(this.curYaw, tyaw, yawAlpha);

    const instSpeed = step > 1e-4 ? Math.hypot(this.curX - prevX, this.curZ - prevZ) / step : 0;
    this.moveSpeed = lerp(this.moveSpeed, instSpeed, step > 0 ? 1 - Math.exp(-10 * step) : 1);
    const speedK = clamp(this.moveSpeed / 5.5, 0, 1);
    this.stridePhase += step * (2.2 + speedK * 4.2);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 blazing solar overdrive blend
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    // Default stance (`atkState = 0`): heavy juggernaut furnace-ready march/idle
    let rigY = 0.04 + Math.abs(Math.sin(this.stridePhase)) * 0.07 * speedK + p2 * 0.08;
    let rigRx = 0.04 + speedK * 0.12;
    let rigRy = 0;
    let rigRz = 0;

    let torsoRx = 0.06 + Math.sin(time * 2.1) * 0.03;
    let torsoRy = -0.14;
    let headRx = -0.04;

    let armRRx = 0.18 + Math.sin(time * 2.1) * 0.04;
    let armRRy = -0.12;
    let armRRz = 0.24;

    let armLRx = -0.14 - Math.sin(this.stridePhase) * 0.28 * speedK;
    let armLRz = -0.22;

    let hammerRx = 0.56;
    let hammerRy = 0;
    let hammerRz = -0.18;

    let legLRx = Math.sin(this.stridePhase) * 0.38 * speedK;
    let legRRx = -Math.sin(this.stridePhase) * 0.38 * speedK;

    let energyBoost = 1.0 + p2 * 0.38 + lowHpRage * 0.15;
    let chainSpeed = 1.25 + p2 * 2.1;
    let chainScale = 1.0 + p2 * 0.22 + Math.sin(time * (2.6 + p2 * 2.4)) * 0.05;
    let showGlint = false;
    let glintScale = 1.0;

    switch (this._atkState) {
      case 1: {
        // 1 = Molten Hammer Sweep & Fissure Line: 0.5s blazing windup -> massive horizontal cleave
        if (this.atkTimer < 0.5) {
          const w = smoothstep(0, 0.5, this.atkTimer);
          rigY = 0.06;
          torsoRx = lerp(0.06, -0.16, w);
          torsoRy = lerp(-0.14, -0.95, w);
          armRRx = lerp(0.18, -0.95, w);
          armRRy = lerp(-0.12, -0.45, w);
          armRRz = lerp(0.24, 1.12, w);
          hammerRx = lerp(0.56, 1.25, w);
          hammerRz = -0.35;
          armLRx = lerp(-0.14, -0.62, w);
          armLRz = -0.45;
          energyBoost = 1.45 + w * 0.55;
          chainSpeed = 2.8 + w * 2.0;
          showGlint = w > 0.45;
          glintScale = 0.8 + w * 0.65;
        } else {
          const s = clamp((this.atkTimer - 0.5) / 0.26, 0, 1);
          const sw = 1 - Math.pow(1 - s, 3);
          rigY = 0.02;
          torsoRx = lerp(-0.16, 0.24, sw);
          torsoRy = lerp(-0.95, 0.88, sw);
          armRRx = lerp(-0.95, -1.25, sw);
          armRRy = lerp(-0.45, 0.72, sw);
          armRRz = lerp(1.12, 0.42, sw);
          hammerRx = 1.42;
          hammerRz = lerp(-0.35, 0.55, sw);
          armLRx = lerp(-0.62, 0.45, sw);
          armLRz = -0.68;
          energyBoost = 1.85 + (1 - s) * 0.45;
          chainSpeed = 4.5 + p2 * 2.0;
          showGlint = s < 0.4;
          glintScale = 1.35 * (1 - s * 0.5);
        }
        break;
      }
      case 2: {
        // 2 = Crucible Chain Leap-Slam: vaults high, hoists hammer overhead, drives down into earth-shattering slam
        if (this.atkTimer < 0.75) {
          const charge = smoothstep(0, 0.55, this.atkTimer);
          rigY = lerp(0.25, 0.95, charge) + p2 * 0.14;
          rigRx = lerp(-0.08, -0.22, charge);
          torsoRx = -0.30 * charge;
          torsoRy = 0;
          headRx = -0.20;
          armRRx = lerp(-0.6, -2.85, charge);
          armRRz = 0.18;
          armLRx = lerp(-0.6, -2.65, charge);
          armLRz = -0.24;
          hammerRx = lerp(0.4, -0.15, charge);
          hammerRz = 0;
          legLRx = 0.42 * charge;
          legRRx = -0.28 * charge;
          energyBoost = 1.55 + charge * 0.6;
          chainSpeed = 3.8 + charge * 2.5;
          showGlint = true;
          glintScale = 0.9 + charge * 0.7;
        } else {
          const slam = clamp((this.atkTimer - 0.75) / 0.18, 0, 1);
          const e = 1 - Math.pow(1 - slam, 3);
          rigY = lerp(0.85, -0.12, e);
          rigRx = lerp(-0.18, 0.28, e);
          torsoRx = lerp(-0.28, 0.46, e);
          armRRx = lerp(-2.85, -0.58, e);
          armLRx = lerp(-2.65, -0.52, e);
          armRRz = 0.12;
          armLRz = -0.12;
          hammerRx = lerp(-0.15, 1.52, e);
          legLRx = -0.32;
          legRRx = 0.44;
          energyBoost = 2.0 + (1 - slam) * 0.4;
          chainSpeed = 5.2;
          showGlint = slam < 0.5;
          glintScale = 1.4;
        }
        break;
      }
      case 3: {
        // 3 = Forge Anvil Barrage: braced heavy hammer-strike stance firing boulders & radial flame
        const strike = clamp(this.atkTimer / 0.42, 0, 1);
        const post = this.atkTimer >= 0.42 ? clamp((this.atkTimer - 0.42) / 0.22, 0, 1) : 0;
        rigY = this.atkTimer < 0.42 ? 0.08 * strike : lerp(0.08, -0.06, post);
        torsoRx = this.atkTimer < 0.42 ? lerp(0.06, -0.24, strike) : lerp(-0.24, 0.32, post);
        torsoRy = this.atkTimer < 0.42 ? -0.22 : 0.12;
        armRRx = this.atkTimer < 0.42 ? lerp(-0.4, -2.35, strike) : lerp(-2.35, -0.72, post);
        armRRz = 0.26;
        armLRx = this.atkTimer < 0.42 ? lerp(-0.3, -1.65, strike) : lerp(-1.65, -0.35, post);
        armLRz = -0.45;
        hammerRx = this.atkTimer < 0.42 ? 0.15 : lerp(0.15, 1.48, post);
        legLRx = -0.24;
        legRRx = 0.26;
        energyBoost = 1.55 + (1 - Math.abs(strike - 1)) * 0.45;
        chainSpeed = 3.6 + p2 * 1.8;
        showGlint = this.atkTimer >= 0.22 && this.atkTimer <= 0.56;
        glintScale = 1.1 + Math.sin(time * 16) * 0.2;
        break;
      }
      case 4: {
        // 4 = Phase 2 Shattered Sun Transition: ascends dramatically raising warhammer straight skyward
        rigY = 1.28 + Math.sin(time * 3.2) * 0.14;
        rigRx = -0.08;
        torsoRx = -0.22;
        torsoRy = 0;
        headRx = -0.32;
        armRRx = -3.02;
        armRRy = 0;
        armRRz = 0.12;
        armLRx = -2.86;
        armLRz = -0.24;
        hammerRx = 0.04;
        hammerRz = -0.08;
        legLRx = 0.20 + Math.sin(time * 2.6) * 0.06;
        legRRx = 0.30 - Math.sin(time * 2.6) * 0.06;
        energyBoost = 2.2;
        chainSpeed = 6.2;
        chainScale = 1.48 + Math.sin(time * 7.0) * 0.12;
        showGlint = true;
        glintScale = 1.45 + Math.sin(time * 14) * 0.28;
        break;
      }
      case 5: {
        // 5 = Shattered Corona Judgement (Phase 2): channels warhammer skyward -> rotating solar fury
        const ch = clamp(this.atkTimer / 0.65, 0, 1);
        const surge = 0.5 + 0.5 * Math.sin(time * 14);
        if (this.atkTimer >= 0.65) {
          this.coronaSpin += step * 8.5;
        }
        rigY = lerp(0.25, 0.86, ch) + Math.sin(time * 4.5) * 0.10;
        rigRx = -0.06;
        rigRy = this.atkTimer >= 0.65 ? Math.sin(this.coronaSpin) * 0.35 : 0;
        torsoRx = -0.20;
        headRx = -0.24;
        armRRx = lerp(-1.2, -2.92, ch);
        armRRz = lerp(0.42, 0.22, ch);
        armLRx = lerp(-0.5, -1.12, ch);
        armLRz = -1.24;
        hammerRx = 0.08;
        hammerRz = -0.14;
        legLRx = 0.18;
        legRRx = 0.26;
        energyBoost = 1.95 + surge * 0.38;
        chainSpeed = 5.6 + p2 * 2.2;
        chainScale = 1.38 + surge * 0.14;
        showGlint = true;
        glintScale = 1.25 + surge * 0.36;
        break;
      }
      default:
        break;
    }

    // Smooth joint articulation
    const poseK = step > 0 ? 1 - Math.exp(-17 * step) : 1;
    this.rig.position.y = lerp(this.rig.position.y, rigY, poseK);
    this.rig.rotation.x = lerp(this.rig.rotation.x, rigRx, poseK);
    this.rig.rotation.y = lerpAngle(this.rig.rotation.y, rigRy, poseK);
    this.rig.rotation.z = lerp(this.rig.rotation.z, rigRz, poseK);

    this.torso.rotation.x = lerp(this.torso.rotation.x, torsoRx, poseK);
    this.torso.rotation.y = lerp(this.torso.rotation.y, torsoRy, poseK);
    this.head.rotation.x = lerp(this.head.rotation.x, headRx, poseK);

    this.armR.rotation.x = lerp(this.armR.rotation.x, armRRx, poseK);
    this.armR.rotation.y = lerp(this.armR.rotation.y, armRRy, poseK);
    this.armR.rotation.z = lerp(this.armR.rotation.z, armRRz, poseK);

    this.armL.rotation.x = lerp(this.armL.rotation.x, armLRx, poseK);
    this.armL.rotation.z = lerp(this.armL.rotation.z, armLRz, poseK);

    this.hammerGroup.rotation.x = lerp(this.hammerGroup.rotation.x, hammerRx, poseK);
    this.hammerGroup.rotation.y = lerp(this.hammerGroup.rotation.y, hammerRy, poseK);
    this.hammerGroup.rotation.z = lerp(this.hammerGroup.rotation.z, hammerRz, poseK);

    this.legL.rotation.x = lerp(this.legL.rotation.x, legLRx, poseK);
    this.legR.rotation.x = lerp(this.legR.rotation.x, legRRx, poseK);

    // Counter-rotating hovering molten chain-rings behind shoulders
    this.chainRingL.rotation.z += step * chainSpeed;
    this.chainRingR.rotation.z -= step * chainSpeed * 1.12;
    this.chainRingL.scale.setScalar(chainScale);
    this.chainRingR.scale.setScalar(chainScale);

    // Warhammer crucible core ring spin
    this.hammerCoreRing.rotation.x += step * (3.2 + p2 * 3.8);

    // Phase-1 forge amber -> Phase-2 rich molten solar gold (strictly clamped <= 2.2, zero white-out)
    const boostK = 0.88 + clamp(energyBoost - 1.0, 0, 1.4) * 0.18;
    const furnacePulse = 0.92 + Math.sin(time * (4.0 + p2 * 3.6)) * 0.10 + p2 * 0.14;
    setClampedRGB(
      this.furnaceCoreMat.color,
      lerp(1.70, 2.02, p2) * furnacePulse,
      lerp(0.64, 0.96, p2) * furnacePulse,
      lerp(0.10, 0.18, p2) * furnacePulse,
      2.2,
    );
    setClampedRGB(
      this.magmaSeamMat.color,
      lerp(1.52, 1.92, p2) * boostK,
      lerp(0.46, 0.72, p2) * boostK,
      lerp(0.07, 0.13, p2) * boostK,
      2.1,
    );
    setClampedRGB(
      this.chainGlowMat.color,
      lerp(1.58, 1.96, p2) * boostK,
      lerp(0.56, 0.84, p2) * boostK,
      lerp(0.09, 0.16, p2) * boostK,
      2.1,
    );
    setClampedRGB(
      this.hammerMagmaMat.color,
      lerp(1.70, 2.06, p2) * boostK,
      lerp(0.56, 0.88, p2) * boostK,
      lerp(0.08, 0.17, p2) * boostK,
      2.2,
    );
    setClampedRGB(
      this.hammerCoreMat.color,
      lerp(1.80, 2.12, p2) * boostK,
      lerp(1.12, 1.46, p2) * boostK,
      lerp(0.26, 0.42, p2) * boostK,
      2.2,
    );

    const visorPulse = 0.94 + p2 * 0.12 + (showGlint ? 0.08 : 0);
    setClampedRGB(
      this.visorMat.color,
      lerp(1.82, 2.08, p2) * visorPulse,
      lerp(1.36, 1.62, p2) * visorPulse,
      lerp(0.42, 0.58, p2) * visorPulse,
      2.2,
    );

    // 4-point HDR solar flare glint
    this.hammerGlint.visible = showGlint;
    if (showGlint) {
      this.hammerGlint.scale.setScalar(glintScale);
      this.hammerGlint.rotation.z = time * 2.6;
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
