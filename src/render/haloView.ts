// 3D Dark-Core + Razor-Rimmed HDR Astrolabe Casting Halo (`halo_scepter`):
// Renders a sculpted dark-obsidian astrolabe halo with clamped HDR (<= 2.2) razor rims,
// a counter-rotating inner compass gimbal, and orbiting faceted diamond shards.
import * as THREE from 'three';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

const BLADES = 4;
const MINOR_SHARDS = 4;

const DARK_CORE_BASE: RGB = [0.06, 0.07, 0.12];
const DARK_CORE_RIM: RGB = [0.24, 0.30, 0.44];
const SHARD_EDGE_BASE: RGB = [0.84, 0.90, 0.98];
const SHARD_EDGE_RIM: RGB = [1.0, 1.0, 1.0];

const scratchCol = new THREE.Color();

function buildMajorCoreGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.44, rx: 0.008, rz: 0.008 },
      { y: -0.18, rx: 0.065, rz: 0.042, sideFlare: 0.16 },
      { y: 0.08, rx: 0.088, rz: 0.056, sideFlare: 0.22, frontCrest: 0.02, backCrest: 0.02 },
      { y: 0.28, rx: 0.052, rz: 0.036, sideFlare: 0.12 },
      { y: 0.50, rx: 0.006, rz: 0.006 },
    ],
    6,
    DARK_CORE_BASE,
    DARK_CORE_RIM,
    { aoStrength: 0.24, metallicSpec: 0.36 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function buildMajorRimBladeGeo(): THREE.BufferGeometry {
  // Razor-wide faceted diamond energy edge framing the dark core
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.48, rx: 0.006, rz: 0.006 },
      { y: -0.14, rx: 0.115, rz: 0.024, sideFlare: 0.26 },
      { y: 0.10, rx: 0.155, rz: 0.028, sideFlare: 0.30 },
      { y: 0.32, rx: 0.082, rz: 0.020, sideFlare: 0.18 },
      { y: 0.56, rx: 0.006, rz: 0.006 },
    ],
    6,
    SHARD_EDGE_BASE,
    SHARD_EDGE_RIM,
    { aoStrength: 0.06, metallicSpec: 0.38 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function buildMinorDiamondGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.22, rx: 0.005, rz: 0.005 },
      { y: -0.04, rx: 0.088, rz: 0.088, sideFlare: 0.18 },
      { y: 0.04, rx: 0.088, rz: 0.088, sideFlare: 0.18 },
      { y: 0.24, rx: 0.005, rz: 0.005 },
    ],
    4,
    SHARD_EDGE_BASE,
    SHARD_EDGE_RIM,
    { aoStrength: 0.08, metallicSpec: 0.36 },
  );
}

function buildBezelNodeGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.05, rx: 0.045, rz: 0.045 },
      { y: 0.0, rx: 0.085, rz: 0.085, sideFlare: 0.15 },
      { y: 0.05, rx: 0.045, rz: 0.045 },
    ],
    6,
    DARK_CORE_BASE,
    DARK_CORE_RIM,
    { aoStrength: 0.22, metallicSpec: 0.40 },
  );
}

const GEO_DARK_ASTRO_OUTER = bakeSculptedGeo(
  new THREE.TorusGeometry(2.15, 0.054, 6, 24).toNonIndexed(),
  DARK_CORE_BASE,
  DARK_CORE_RIM,
  { aoStrength: 0.22, metallicSpec: 0.38 },
);
const GEO_HDR_RIM_OUTER = new THREE.TorusGeometry(2.22, 0.017, 5, 32);
const GEO_HDR_RIM_INNER = new THREE.TorusGeometry(2.08, 0.015, 5, 32);
const GEO_DARK_GIMBAL = bakeSculptedGeo(
  new THREE.TorusGeometry(1.66, 0.032, 6, 16).toNonIndexed(),
  DARK_CORE_BASE,
  DARK_CORE_RIM,
  { aoStrength: 0.20, metallicSpec: 0.36 },
);
const GEO_HDR_GIMBAL_RIM = new THREE.TorusGeometry(1.70, 0.012, 5, 24);
const GEO_COMPASS_SPUR = buildCurvedHornGeo(0.28, 0.032, 0.05, -0.03, 0.02, 5, 5, DARK_CORE_BASE, DARK_CORE_RIM);
const GEO_BEZEL_NODE = buildBezelNodeGeo();
const GEO_MAJOR_CORE = buildMajorCoreGeo();
const GEO_MAJOR_RIM = buildMajorRimBladeGeo();
const GEO_MINOR_DIAMOND = buildMinorDiamondGeo();

export class HaloView {
  readonly group = new THREE.Group();
  private astrolabeOuter: THREE.Group;
  private astrolabeInner: THREE.Group;
  private blades: THREE.Group[] = [];
  private minorShards: THREE.Mesh[] = [];

  private darkCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  private rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    toneMapped: false,
  });
  private bladeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
  });
  private shardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    toneMapped: false,
  });

  private left = 0;

  constructor() {
    this.group.visible = false;
    this.group.frustumCulled = false;

    this.applyTint(0x6ce8ff);

    // Outer dark-core + razor-rimmed HDR astrolabe casting halo ring
    this.astrolabeOuter = new THREE.Group();
    const darkRing = new THREE.Mesh(GEO_DARK_ASTRO_OUTER, this.darkCoreMat);
    darkRing.rotation.x = Math.PI * 0.5;
    darkRing.frustumCulled = false;
    darkRing.renderOrder = 5;

    const rimOuter = new THREE.Mesh(GEO_HDR_RIM_OUTER, this.rimMat);
    rimOuter.rotation.x = Math.PI * 0.5;
    rimOuter.frustumCulled = false;
    rimOuter.renderOrder = 6;

    const rimInner = new THREE.Mesh(GEO_HDR_RIM_INNER, this.rimMat);
    rimInner.rotation.x = Math.PI * 0.5;
    rimInner.frustumCulled = false;
    rimInner.renderOrder = 6;

    this.astrolabeOuter.add(darkRing, rimOuter, rimInner);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bezel = new THREE.Mesh(GEO_BEZEL_NODE, this.darkCoreMat);
      bezel.position.set(Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15);
      bezel.rotation.y = -a;
      bezel.frustumCulled = false;
      bezel.renderOrder = 6;
      this.astrolabeOuter.add(bezel);
    }
    this.group.add(this.astrolabeOuter);

    // Counter-rotating tilted inner dark-core + HDR gimbal ring with 4 cardinal compass spurs
    this.astrolabeInner = new THREE.Group();
    const innerDark = new THREE.Mesh(GEO_DARK_GIMBAL, this.darkCoreMat);
    innerDark.rotation.x = Math.PI * 0.5;
    innerDark.frustumCulled = false;
    innerDark.renderOrder = 5;

    const innerRim = new THREE.Mesh(GEO_HDR_GIMBAL_RIM, this.rimMat);
    innerRim.rotation.x = Math.PI * 0.5;
    innerRim.frustumCulled = false;
    innerRim.renderOrder = 6;
    this.astrolabeInner.add(innerDark, innerRim);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spur = new THREE.Mesh(GEO_COMPASS_SPUR, this.darkCoreMat);
      spur.position.set(Math.cos(a) * 1.68, 0, Math.sin(a) * 1.68);
      spur.rotation.set(0, -a + Math.PI * 0.5, -Math.PI * 0.5);
      spur.frustumCulled = false;
      spur.renderOrder = 5;
      this.astrolabeInner.add(spur);
    }
    this.group.add(this.astrolabeInner);

    // 4 major dark-core + razor-rimmed orbiting crystal blades
    for (let i = 0; i < BLADES; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(GEO_MAJOR_CORE, this.darkCoreMat);
      core.frustumCulled = false;
      core.renderOrder = 6;
      const edge = new THREE.Mesh(GEO_MAJOR_RIM, this.bladeMat);
      edge.position.set(0, 0, 0.04);
      edge.frustumCulled = false;
      edge.renderOrder = 6;
      g.add(core, edge);
      this.group.add(g);
      this.blades.push(g);
    }

    // 4 minor orbiting faceted diamond shards
    for (let i = 0; i < MINOR_SHARDS; i++) {
      const shard = new THREE.Mesh(GEO_MINOR_DIAMOND, this.shardMat);
      shard.frustumCulled = false;
      shard.renderOrder = 6;
      this.group.add(shard);
      this.minorShards.push(shard);
    }
  }

  private applyTint(color: number): void {
    scratchCol.setHex(color);
    // Razor HDR rim strictly clamped <= 2.2 (high saturation, zero whiteout)
    setClampedRGB(
      this.rimMat.color,
      scratchCol.r * 1.85 + 0.14,
      scratchCol.g * 1.85 + 0.14,
      scratchCol.b * 1.85 + 0.14,
      2.2,
    );
    // Orbiting diamond blade edge strictly clamped <= 2.05
    setClampedRGB(
      this.bladeMat.color,
      scratchCol.r * 1.65 + 0.16,
      scratchCol.g * 1.65 + 0.16,
      scratchCol.b * 1.65 + 0.16,
      2.05,
    );
    // Minor orbiting diamond shards strictly clamped <= 2.15
    setClampedRGB(
      this.shardMat.color,
      scratchCol.r * 1.75 + 0.20,
      scratchCol.g * 1.75 + 0.20,
      scratchCol.b * 1.75 + 0.20,
      2.15,
    );
  }

  activate(sec: number, color: number): void {
    this.left = Math.max(this.left, sec);
    this.applyTint(color);
    this.group.visible = true;
  }

  update(dt: number, time: number, px: number, py: number, pz: number): void {
    if (this.left <= 0) {
      if (this.group.visible) this.group.visible = false;
      return;
    }
    this.left = Math.max(0, this.left - dt);
    const fade = Math.min(1, this.left / 0.6);

    this.darkCoreMat.opacity = 0.92 * fade;
    this.rimMat.opacity = 0.94 * fade;
    this.bladeMat.opacity = 0.88 * fade;
    this.shardMat.opacity = 0.86 * fade;

    this.group.position.set(px, py + 1.05, pz);

    const breathe = 1.0 + Math.sin(time * 4.5) * 0.055;
    this.astrolabeOuter.rotation.set(
      Math.sin(time * 1.8) * 0.14,
      time * 1.35,
      Math.cos(time * 1.6) * 0.14,
    );
    this.astrolabeOuter.scale.setScalar(breathe * (0.88 + 0.12 * fade));

    this.astrolabeInner.rotation.set(
      0.34 + Math.cos(time * 2.1) * 0.18,
      -time * 2.15,
      Math.sin(time * 1.9) * 0.22,
    );
    this.astrolabeInner.scale.setScalar((1.02 - Math.sin(time * 4.5) * 0.04) * (0.86 + 0.14 * fade));

    const rad = 2.15 + Math.sin(time * 4.5) * 0.14;
    for (let i = 0; i < BLADES; i++) {
      const a = time * 5.2 + (i / BLADES) * Math.PI * 2;
      const g = this.blades[i];
      g.position.set(Math.cos(a) * rad, Math.sin(time * 3.8 + i * 1.5) * 0.22, Math.sin(a) * rad);
      g.rotation.set(0.28, -a, Math.sin(time * 6 + i) * 0.22);
      g.scale.setScalar(0.85 + 0.15 * fade);
    }

    const minorRad = 1.82 + Math.cos(time * 3.6) * 0.12;
    for (let i = 0; i < MINOR_SHARDS; i++) {
      const a = -time * 3.6 + ((i + 0.5) / MINOR_SHARDS) * Math.PI * 2;
      const s = this.minorShards[i];
      s.position.set(
        Math.cos(a) * minorRad,
        0.18 + Math.cos(time * 4.2 + i * 1.7) * 0.26,
        Math.sin(a) * minorRad,
      );
      s.rotation.set(time * 2.8 + i, a * 2.0, time * 2.2 + i);
      s.scale.setScalar((0.78 + 0.22 * fade) * (0.92 + 0.14 * Math.sin(time * 6.5 + i)));
    }
  }

  /** Dispose instance-owned materials cleanly. */
  dispose(): void {
    this.darkCoreMat.dispose();
    this.rimMat.dispose();
    this.bladeMat.dispose();
    this.shardMat.dispose();
  }
}
