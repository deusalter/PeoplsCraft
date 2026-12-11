// Sculpted 3D Sky-Shrine Updraft Rings & Celestial Astrolabe Beacon Renderer (`SkyShrineView`):
// Renders floating sky-island landmarks with layered dark-fantasy / celestial sculpted geometry:
// 1. Celestial Astrolabe Armillary Beacons (`aether_observatory` & `celestial_citadel`):
//    - Floating faceted obsidian-gold heart crystal cradled by curved talon claws & gilded finials
//    - 3 counter-rotating beveled obsidian-gold armillary rings with cardinal crescent spires,
//      gilded degree notches, and recessed inner HDR energy seams
//    - 4th grand citadel crown halo with 4 gilded crescent spires & 4 orbiting astral satellites
//    - Vertical tapered celestial beacon veil (custom GLSL, NormalBlending, strictly clamped <= 1.8)
// 2. Wind-Updraft Slipstream Rings & Rising Spiral Columns (`wind_shrine` & island updrafts):
//    - Sculpted lathe aerodynamic launch-ring collar with beveled gold trim & 4 swept wind-vane fins
//    - 5 continuously rising, expanding, undulating slipstream rings with smooth cubic fade
//    - Twin helical aerodynamic slipstream ribbons (custom GLSL, NormalBlending, clamped <= 1.8)
//    - 10 sculpted faceted rising wind-chevron motes spiraling up the column
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import {
  SKY_ISLAND_SINCE_GEN,
  skyIslandsInRegion,
  type AstrolabeBeaconAnchor,
  type SkyIslandPlacement,
  type WindUpdraftZone,
} from '../world/gen/skyIslands';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

export const SKY_SHRINE_MAX_HDR = 1.8;
export const SKY_SHRINE_RENDER_DIST = 148;

const MAX_HDR = SKY_SHRINE_MAX_HDR;
const MAX_ASTROLABES = 6;
const MAX_UPDRAFTS = 8;
const SLIP_RINGS_PER_UPDRAFT = 5;
const WIND_MOTES_PER_UPDRAFT = 10;
const SATELLITES_PER_CITADEL = 4;
const QUERY_MOVE_SQ = 20 * 20;
const QUERY_MARGIN = SKY_SHRINE_RENDER_DIST + 24;
const RENDER_DIST_SQ = SKY_SHRINE_RENDER_DIST * SKY_SHRINE_RENDER_DIST;

// Golden-ratio angular speeds for hypnotic non-repeating armillary motion
const RING_SPEEDS: readonly [number, number, number] = [0.68, -0.42026, 0.25974];
const RING_RADII: readonly [number, number, number] = [2.16, 1.62, 1.14];

// ============================================================================
// 1. Celestial & Wind-Shrine Palettes (Strictly NormalBlending, HDR <= 1.8)
// ============================================================================

type AstrolabeTier = AstrolabeBeaconAnchor['tier'];

interface AstrolabePalette {
  obsidianBase: RGB;
  obsidianRim: RGB;
  trimBase: RGB;
  trimRim: RGB;
  coreDeep: RGB;
  primaryGlow: RGB;
  secondaryGlow: RGB;
}

const OBSERVATORY_PALETTE: AstrolabePalette = {
  // Midnight-obsidian + prism-azure + amethyst-violet accents
  obsidianBase: [0.068, 0.082, 0.148],
  obsidianRim: [0.42, 0.72, 1.15],
  trimBase: [0.44, 0.36, 0.24],
  trimRim: [0.76, 0.90, 1.18],
  coreDeep: [0.026, 0.044, 0.118],
  primaryGlow: [0.56, 1.46, 1.68],
  secondaryGlow: [1.18, 0.54, 1.64],
};

const CITADEL_PALETTE: AstrolabePalette = {
  // Deep royal-obsidian + radiant gilded-gold + pale solar-cyan core
  obsidianBase: [0.074, 0.062, 0.118],
  obsidianRim: [1.04, 0.78, 0.34],
  trimBase: [0.66, 0.46, 0.14],
  trimRim: [1.22, 1.02, 0.52],
  coreDeep: [0.032, 0.040, 0.094],
  primaryGlow: [1.68, 1.28, 0.42],
  secondaryGlow: [0.64, 1.54, 1.68],
};

const UPDRAFT_STONE_BASE: RGB = [0.15, 0.18, 0.23];
const UPDRAFT_STONE_RIM: RGB = [0.52, 0.86, 0.96];
const UPDRAFT_GOLD_BASE: RGB = [0.58, 0.44, 0.19];
const UPDRAFT_GOLD_RIM: RGB = [1.08, 0.94, 0.56];
const UPDRAFT_DARK_CORE: RGB = [0.035, 0.14, 0.19];
const UPDRAFT_MIST_CYAN: RGB = [0.52, 1.44, 1.54];
const UPDRAFT_MIST_JADE: RGB = [0.42, 1.52, 1.26];

function paletteForTier(tier: AstrolabeTier): AstrolabePalette {
  return tier === 'citadel' ? CITADEL_PALETTE : OBSERVATORY_PALETTE;
}

function makeClampedColor(rgb: RGB, scale = 1, cap = MAX_HDR): THREE.Color {
  const c = new THREE.Color();
  const limit = Math.min(cap, MAX_HDR);
  setClampedRGB(c, rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, limit);
  return c;
}

function setScaledRGB(target: THREE.Color, rgb: RGB, scale: number, cap = MAX_HDR): void {
  const limit = Math.min(cap, MAX_HDR);
  setClampedRGB(target, rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, limit);
}

// ============================================================================
// 2. Custom GLSL Shaders (NormalBlending, Strictly Clamped <= 1.8)
// ============================================================================

const BEACON_VEIL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BEACON_VEIL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uProximity;
uniform float uTier;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float h = clamp(vUv.y, 0.0, 1.0);
  float u = vUv.x;

  // Smooth fade at bottom pedestal entry and upper sky tip
  float botFade = smoothstep(0.0, 0.14, h);
  float topFade = 1.0 - smoothstep(0.64, 1.0, h);
  float heartGlow = exp(-abs(h - 0.25) * 9.5);
  // Attenuate veil opacity across the heart crystal & claw cradle (h = 0.20..0.55) so sculpted core reads razor-sharp
  float heartWindow = smoothstep(0.14, 0.22, h) * (1.0 - smoothstep(0.50, 0.64, h));

  // Grazing Fresnel rim so the beacon silhouette stays crisp without blowing out the interior
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.65);

  // Delicate meridian filigree flutes & counter-scrolling celestial astrolabe bands
  float flutes = pow(max(0.0, cos((u * 8.0 + uTime * 0.045) * 6.283185) * 0.5 + 0.5), 4.0);
  float spiralA = pow(max(0.0, sin((u * 3.0 + h * 2.6 - uTime * 0.38) * 6.283185) * 0.5 + 0.5), 5.0);
  float spiralB = pow(max(0.0, sin((u * 5.0 - h * 3.4 - uTime * 0.28) * 6.283185) * 0.5 + 0.5), 6.0);
  float runeBand = exp(-abs(fract(h * 5.0 - uTime * 0.16) - 0.5) * 24.0) * (0.45 + 0.55 * flutes);

  float filigree = clamp(
    flutes * 0.42 + spiralA * 0.58 + spiralB * 0.44 + runeBand * 0.72 + heartGlow * 0.30,
    0.0,
    1.0
  );

  float prox = clamp(uProximity, 0.0, 1.0);
  float hueBlend = clamp(spiralB * 0.65 + heartGlow * 0.40 + (1.0 - fresnel) * 0.25, 0.0, 1.0);
  vec3 accent = mix(uPrimaryColor, uSecondaryColor, hueBlend) * (0.86 + 0.14 * prox + 0.06 * uTier);
  vec3 darkCore = uCoreColor * (0.48 + 0.32 * flutes);

  float energyMask = clamp(filigree * 0.74 + fresnel * 0.62, 0.0, 1.0);
  vec3 col = mix(darkCore, accent, smoothstep(0.18, 0.88, energyMask));
  col = clamp(col, vec3(0.0), vec3(1.6));

  float alpha = botFade * topFade * (0.08 + 0.32 * fresnel + 0.26 * filigree + 0.06 * heartGlow);
  float windowAtten = mix(1.0, 0.44 + 0.30 * fresnel, heartWindow);
  float peakAlpha = mix(0.66, 0.44, heartWindow);
  alpha = clamp(alpha * windowAtten * (0.86 + 0.14 * prox), 0.0, peakAlpha);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const UPDRAFT_HELIX_VERT = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const UPDRAFT_HELIX_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uEdgeColor;
uniform vec3 uAccentColor;
uniform float uTime;
uniform float uSpeed;
uniform float uProximity;
varying vec2 vUv;

void main() {
  float across = vUv.x; // 0..1 across ribbon width
  float along = vUv.y;  // 0..1 from base launch collar to column apex

  // Soft edge feathering across ribbon width with crisp slipstream edge highlight
  float edgeDist = abs(across - 0.5) * 2.0; // 0 at center, 1 at edge
  float widthEnv = 1.0 - smoothstep(0.68, 1.0, edgeDist);
  float rimLine = smoothstep(0.42, 0.84, edgeDist) * widthEnv;

  // Smooth cubic vertical fade-in at launch collar and fade-out at top
  float vIn = smoothstep(0.0, 0.12, along);
  float vOut = 1.0 - smoothstep(0.76, 1.0, along);
  float vEnv = vIn * vOut;

  // Scrolling aerodynamic wind-streak dashes racing upward
  float flow = along * 7.5 - uTime * uSpeed;
  float streakMain = smoothstep(0.18, 0.78, sin(flow * 6.283185) * 0.5 + 0.5);
  float streakFine = pow(max(0.0, sin((along * 15.0 - uTime * uSpeed * 1.45 + across * 1.4) * 6.283185) * 0.5 + 0.5), 3.0);
  float dash = clamp(0.32 + 0.68 * streakMain + 0.35 * streakFine, 0.0, 1.0);

  float prox = clamp(uProximity, 0.0, 1.0);
  vec3 hiCol = mix(uEdgeColor, uAccentColor, smoothstep(0.25, 0.85, streakFine + along * 0.35));
  vec3 col = mix(uCoreColor, hiCol, clamp(rimLine * 1.15 + streakFine * 0.48 + 0.22 * streakMain, 0.0, 1.0));
  col *= (0.88 + 0.14 * prox);
  col = clamp(col, vec3(0.0), vec3(1.65));

  float alpha = vEnv * widthEnv * dash * (0.44 + 0.32 * rimLine + 0.12 * prox);
  alpha = clamp(alpha, 0.0, 0.82);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 3. Sculpted Procedural Geometry Builders (Zero Raw Cubes)
// ============================================================================

/**
 * Bakes crisp faceted bevel shading capped at <= 1.0 into vertex colors for glowing crystals
 * so `material.color * vertexColor` stays strictly within SKY_SHRINE_MAX_HDR.
 */
function bakeCrystalGeo(geo: THREE.BufferGeometry, darkTint: RGB, brightTint: RGB): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;
  const col = new Float32Array(count * 3);

  const lx = 0.34;
  const ly = 0.80;
  const lz = 0.49;

  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const facet = smoothstep(-0.55, 0.88, ndl);
    const rim = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.8) * 0.25;
    const t = clamp(0.18 + 0.72 * facet + rim, 0, 1);
    col[i * 3] = clamp(lerp(darkTint[0], brightTint[0], t), 0, 1.0);
    col[i * 3 + 1] = clamp(lerp(darkTint[1], brightTint[1], t), 0, 1.0);
    col[i * 3 + 2] = clamp(lerp(darkTint[2], brightTint[2], t), 0, 1.0);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Ensures sharp faceted normals by converting indexed geometries to non-indexed safely. */
function toFacetedNonIndexed(src: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!src.index) {
    src.computeVertexNormals();
    return src;
  }
  const geo = src.toNonIndexed();
  src.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted faceted crystal bipyramid for astrolabe heart & citadel orbital satellites. */
function buildFacetedCrystalGeo(radius: number, scaleY: number): THREE.BufferGeometry {
  const src = new THREE.OctahedronGeometry(radius, 0);
  src.scale(0.84, scaleY, 0.84);
  return bakeCrystalGeo(toFacetedNonIndexed(src), [0.34, 0.40, 0.56], [1.0, 1.0, 1.0]);
}

/** Inner counter-spinning faceted nucleus prism inside the astrolabe heart. */
function buildInnerNucleusGeo(radius: number): THREE.BufferGeometry {
  const src = new THREE.IcosahedronGeometry(radius, 0);
  return bakeCrystalGeo(toFacetedNonIndexed(src), [0.22, 0.26, 0.42], [0.95, 0.96, 1.0]);
}

/** Beveled annular armillary ring built via ExtrudeGeometry with sharp chamfered rims. */
function buildBeveledArmillaryRingGeo(
  radius: number,
  bandWidth: number,
  depth: number,
  bevel: number,
  curveSegs: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const outerR = radius + bandWidth * 0.5;
  const innerR = Math.max(0.08, radius - bandWidth * 0.5);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const src = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: curveSegs,
  });
  src.translate(0, 0, -depth * 0.5);
  return bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.20,
    rimPower: 1.65,
    rimStrength: 0.52,
    metallicSpec: 0.42,
  });
}

/** Closed circular TubeGeometry for recessed inner HDR energy seams & orbital collars. */
function buildCircleTubeGeo(
  radius: number,
  tubeRadius: number,
  tubularSegs: number,
  radialSegs: number,
  inXZPlane = false,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const sampleCount = Math.max(16, tubularSegs);
  for (let i = 0; i < sampleCount; i++) {
    const a = (i / sampleCount) * Math.PI * 2;
    const c = Math.cos(a) * radius;
    const s = Math.sin(a) * radius;
    pts.push(inXZPlane ? new THREE.Vector3(c, 0, s) : new THREE.Vector3(c, s, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, tubularSegs, tubeRadius, radialSegs, true);
}

/** Sculpted undulating wavy slipstream TubeGeometry ring for rising wind updrafts. */
function buildUndulatingSlipRingGeo(
  tubeRadius: number,
  waveRadial: number,
  waveVertical: number,
  radialFreq: number,
  verticalFreq: number,
  phase: number,
  tubularSegs = 64,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const sampleCount = Math.max(48, tubularSegs);
  for (let i = 0; i < sampleCount; i++) {
    const a = (i / sampleCount) * Math.PI * 2;
    const r = 1.0 + waveRadial * Math.cos(a * radialFreq + phase);
    const y = waveVertical * Math.sin(a * verticalFreq + phase);
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, tubularSegs, tubeRadius, 6, true);
}

/** Sculpted gilded degree notch lug seated along armillary rings. */
function buildDegreeNotchGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const src = new THREE.OctahedronGeometry(0.09, 0);
  src.scale(0.62, 1.35, 0.72);
  return bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, { aoStrength: 0.14, metallicSpec: 0.50 });
}

/** Sculpted equatorial reliquary collar hugging the astrolabe heart crystal. */
function buildHeartCollarGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.14, rx: 0.56, rz: 0.56, sideFlare: 0.14 },
    { y: -0.05, rx: 0.68, rz: 0.68, sideFlare: 0.24, frontCrest: 0.05, backCrest: 0.05 },
    { y: 0.05, rx: 0.68, rz: 0.68, sideFlare: 0.24, frontCrest: 0.05, backCrest: 0.05 },
    { y: 0.14, rx: 0.56, rz: 0.56, sideFlare: 0.14 },
  ];
  return buildLoftedArmorGeo(rings, 8, base, rim, { aoStrength: 0.18, metallicSpec: 0.44 });
}

/** Ornate turned spire finial capping the zenith & nadir of the astrolabe heart. */
function buildAxisFinialGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.004, 0.0),
    new THREE.Vector2(0.16, 0.05),
    new THREE.Vector2(0.22, 0.14),
    new THREE.Vector2(0.11, 0.26),
    new THREE.Vector2(0.14, 0.38),
    new THREE.Vector2(0.06, 0.56),
    new THREE.Vector2(0.004, 0.84),
  ];
  const src = new THREE.LatheGeometry(pts, 8);
  return bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, { aoStrength: 0.18, metallicSpec: 0.46 });
}

/** Attenuates upward-facing horizontal rim washout on lathe stone/obsidian collars. */
function attenuateTopFaceRim(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  baseScale = 0.85,
  rimKeep = 0.035,
  strength = 0.90,
): THREE.BufferGeometry {
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const col = geo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < nrm.count; i++) {
    const ny = nrm.getY(i);
    const flatTop = smoothstep(0.36, 0.86, ny);
    if (flatTop > 0.001) {
      const targetR = clamp(base[0] * baseScale + rim[0] * rimKeep, 0, 1.35);
      const targetG = clamp(base[1] * baseScale + rim[1] * rimKeep, 0, 1.35);
      const targetB = clamp(base[2] * baseScale + rim[2] * rimKeep, 0, 1.35);
      const blend = flatTop * strength;
      col.setXYZ(
        i,
        lerp(col.getX(i), targetR, blend),
        lerp(col.getY(i), targetG, blend),
        lerp(col.getZ(i), targetB, blend),
      );
    }
  }
  col.needsUpdate = true;
  return geo;
}

/** Sculpted floating pedestal chalice ring anchoring the astrolabe beacon veil. */
function buildPedestalChaliceGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.76, -0.16),
    new THREE.Vector2(1.24, -0.16),
    new THREE.Vector2(1.42, 0.02),
    new THREE.Vector2(1.30, 0.18),
    new THREE.Vector2(0.96, 0.20),
    new THREE.Vector2(0.84, 0.04),
    new THREE.Vector2(0.76, -0.16),
  ];
  const src = new THREE.LatheGeometry(pts, 12);
  const geo = bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.30,
    rimPower: 2.0,
    rimStrength: 0.16,
    metallicSpec: 0.16,
  });
  return attenuateTopFaceRim(geo, base, rim, 0.84, 0.032, 0.90);
}

/** Sculpted aerodynamic stone launch-ring collar built via LatheGeometry. */
function buildLaunchCollarGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.76, -0.22),
    new THREE.Vector2(1.16, -0.22),
    new THREE.Vector2(1.26, -0.05),
    new THREE.Vector2(1.14, 0.18),
    new THREE.Vector2(0.96, 0.26),
    new THREE.Vector2(0.82, 0.16),
    new THREE.Vector2(0.74, -0.04),
    new THREE.Vector2(0.76, -0.22),
  ];
  const src = new THREE.LatheGeometry(pts, 16);
  const geo = bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.30,
    rimPower: 2.0,
    rimStrength: 0.16,
    metallicSpec: 0.16,
  });
  return attenuateTopFaceRim(geo, base, rim, 0.68, 0.035, 0.90);
}

/** Sculpted 4-sided aerodynamic wind-chevron mote dart. */
function buildWindChevronGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.22, rx: 0.008, rz: 0.008 },
    { y: -0.04, rx: 0.095, rz: 0.062, sideFlare: 0.36, frontCrest: 0.025, backCrest: 0.015 },
    { y: 0.07, rx: 0.068, rz: 0.046, sideFlare: 0.18 },
    { y: 0.24, rx: 0.006, rz: 0.006 },
  ];
  const geo = buildLoftedArmorGeo(rings, 4, [0.42, 0.56, 0.62], [0.95, 1.0, 1.0], {
    aoStrength: 0.10,
    metallicSpec: 0.42,
  });
  return bakeCrystalGeo(geo, [0.44, 0.68, 0.74], [1.0, 1.0, 1.0]);
}

/** Tapered fluted celestial beacon veil cylinder spanning pedestal -> heart -> upper spire. */
function buildBeaconVeilGeo(): THREE.BufferGeometry {
  const radialSegs = 24;
  const heightSegs = 16;
  const yMin = -2.8;
  const yMax = 8.4;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = lerp(yMin, yMax, v);
    // Hourglass taper: wide at pedestal base, pinches around astrolabe heart (v=0.25), flares then tapers
    let baseR: number;
    if (v < 0.25) {
      baseR = lerp(1.36, 0.66, smoothstep(0, 0.25, v));
    } else if (v < 0.62) {
      baseR = lerp(0.66, 1.12, smoothstep(0.25, 0.62, v));
    } else {
      baseR = lerp(1.12, 0.42, smoothstep(0.62, 1.0, v));
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const flute = 1 + 0.045 * Math.cos(theta * 8);
      const r = baseR * flute;
      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Custom BufferGeometry double-helix aerodynamic ribbon strips spiraling from y = 0..1. */
function buildDoubleHelixRibbonGeo(): THREE.BufferGeometry {
  const segs = 48;
  const turns = 2.25;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let h = 0; h < 2; h++) {
    const baseVertex = h * (segs + 1) * 2;
    const angleOffset = h * Math.PI;
    for (let i = 0; i <= segs; i++) {
      const v = i / segs;
      const theta = angleOffset + v * Math.PI * 2 * turns;
      const rad = lerp(0.76, 1.14, v) + 0.045 * Math.sin(v * Math.PI * 4);
      const y = 0.04 + v * 0.96;

      // Taper ribbon width gently at entry and apex
      const taper = 0.35 + 0.65 * Math.sin(v * Math.PI);
      const halfH = 0.042 * taper;
      const halfRadial = 0.085 * taper;

      const cx = Math.cos(theta);
      const cz = Math.sin(theta);

      // Lower-inner edge (u = 0) & upper-outer edge (u = 1) for aerodynamic twist
      positions.push(
        cx * (rad - halfRadial * 0.55),
        y - halfH,
        cz * (rad - halfRadial * 0.55),
      );
      uvs.push(0, v);

      positions.push(
        cx * (rad + halfRadial * 0.65),
        y + halfH,
        cz * (rad + halfRadial * 0.65),
      );
      uvs.push(1, v);
    }

    for (let i = 0; i < segs; i++) {
      const a = baseVertex + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 4. Shared Geometry Catalog (Pre-Baked Once in Constructor)
// ============================================================================

interface TierGeos {
  heartClawLower: THREE.BufferGeometry;
  heartClawUpper: THREE.BufferGeometry;
  heartCollar: THREE.BufferGeometry;
  heartFinial: THREE.BufferGeometry;
  pedestalChalice: THREE.BufferGeometry;
  ringBodies: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  ringCrescentPlate: THREE.BufferGeometry;
  ringCardinalSpike: THREE.BufferGeometry;
  ringDegreeNotch: THREE.BufferGeometry;
  citadelHaloBody: THREE.BufferGeometry;
  citadelSpirePlate: THREE.BufferGeometry;
  citadelSpireHorn: THREE.BufferGeometry;
  satelliteCap: THREE.BufferGeometry;
}

interface SharedGeos {
  heartCrystal: THREE.BufferGeometry;
  heartNucleus: THREE.BufferGeometry;
  ringSeams: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  citadelHaloSeam: THREE.BufferGeometry;
  citadelSpireGem: THREE.BufferGeometry;
  satelliteCrystal: THREE.BufferGeometry;
  satelliteCollar: THREE.BufferGeometry;
  beaconVeil: THREE.BufferGeometry;
  observatory: TierGeos;
  citadel: TierGeos;

  // Updraft geometries
  launchCollarStone: THREE.BufferGeometry;
  launchCollarTrim: THREE.BufferGeometry;
  launchThroatGlow: THREE.BufferGeometry;
  windVanePlate: THREE.BufferGeometry;
  windVaneHorn: THREE.BufferGeometry;
  slipRings: THREE.BufferGeometry[];
  helixRibbon: THREE.BufferGeometry;
  windChevron: THREE.BufferGeometry;
}

// ============================================================================
// 5. Pooled Slot Types & Zero-Allocation Selection Candidates
// ============================================================================

interface ArmillaryRingSlot {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  seamMesh: THREE.Mesh;
  plates: THREE.Mesh[];
  spikes: THREE.Mesh[];
  notches: THREE.Mesh[];
  baseTiltX: number;
  baseTiltZ: number;
  speed: number;
}

interface SatelliteSlot {
  group: THREE.Group;
  crystal: THREE.Mesh;
  collar: THREE.Mesh;
  cap: THREE.Mesh;
  orbitR: number;
  tiltX: number;
  tiltZ: number;
  phase: number;
  speed: number;
}

interface AstrolabeSlot {
  active: boolean;
  tier: AstrolabeTier;
  ax: number;
  ay: number;
  az: number;
  scale: number;
  phaseSeed: number;
  root: THREE.Group;

  // Materials owned by this slot (strictly NormalBlending, HDR <= 1.8)
  coreCrystalMat: THREE.MeshBasicMaterial;
  coreNucleusMat: THREE.MeshBasicMaterial;
  primarySeamMat: THREE.MeshBasicMaterial;
  secondarySeamMat: THREE.MeshBasicMaterial;
  veilMat: THREE.ShaderMaterial;

  // Sub-assemblies
  coreGroup: THREE.Group;
  heartCrystal: THREE.Mesh;
  heartNucleus: THREE.Mesh;
  heartCollar: THREE.Mesh;
  heartFinialTop: THREE.Mesh;
  heartFinialBot: THREE.Mesh;
  heartClawsLower: THREE.Mesh[];
  heartClawsUpper: THREE.Mesh[];
  pedestalChalice: THREE.Mesh;
  veilMesh: THREE.Mesh;

  rings: [ArmillaryRingSlot, ArmillaryRingSlot, ArmillaryRingSlot];

  // 4th Grand Crown Halo (celestial_citadel only)
  citadelHaloGroup: THREE.Group;
  citadelHaloBody: THREE.Mesh;
  citadelHaloSeam: THREE.Mesh;
  citadelSpirePlates: THREE.Mesh[];
  citadelSpireHorns: THREE.Mesh[];
  citadelSpireGems: THREE.Mesh[];
  satellites: SatelliteSlot[];
}

interface SlipRingItem {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phaseOffset: number;
  dir: number;
  tiltBias: number;
}

interface WindMoteItem {
  mesh: THREE.Mesh;
  phaseOffset: number;
  radialFrac: number;
  speedMul: number;
  helixTurns: number;
  baseScale: number;
  dir: number;
}

interface UpdraftSlot {
  active: boolean;
  ux: number;
  uy: number;
  uz: number;
  radius: number;
  height: number;
  boost: number;
  phaseSeed: number;
  root: THREE.Group;

  // Materials owned by this slot (strictly NormalBlending, HDR <= 1.8)
  throatMat: THREE.MeshBasicMaterial;
  moteMat: THREE.MeshBasicMaterial;
  helixMat: THREE.ShaderMaterial;

  collarGroup: THREE.Group;
  helixMesh: THREE.Mesh;
  slipRings: SlipRingItem[];
  motes: WindMoteItem[];
}

interface AstroCandidate {
  x: number;
  y: number;
  z: number;
  scale: number;
  tier: AstrolabeTier;
  distSq: number;
}

interface UpdraftCandidate {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  boost: number;
  distSq: number;
}

// ============================================================================
// 6. SkyShrineView
// ============================================================================

export class SkyShrineView {
  readonly root: THREE.Group;

  private scene: THREE.Scene;
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];
  private sculptedMat: THREE.MeshBasicMaterial;
  private geos: SharedGeos;

  private astrolabeSlots: AstrolabeSlot[] = [];
  private updraftSlots: UpdraftSlot[] = [];
  private activeAstroTotal = 0;
  private activeUpdraftTotal = 0;

  // Region query cache (re-queries only when player moves > 20 blocks or seed/gen/dim changes)
  private cachedIslands: SkyIslandPlacement[] = [];
  private hasCachedRegion = false;
  private lastSeed = NaN;
  private lastGen = NaN;
  private lastQueryX = NaN;
  private lastQueryZ = NaN;
  private lastDim = -999;

  // Pre-allocated scratch selection buffers (zero per-frame allocations)
  private astroPicked: AstroCandidate[] = [];
  private updraftPicked: UpdraftCandidate[] = [];
  private astroSlotMatched: Uint8Array = new Uint8Array(MAX_ASTROLABES);
  private astroCandMatched: Uint8Array = new Uint8Array(MAX_ASTROLABES);
  private updraftSlotMatched: Uint8Array = new Uint8Array(MAX_UPDRAFTS);
  private updraftCandMatched: Uint8Array = new Uint8Array(MAX_UPDRAFTS);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.frustumCulled = false;

    this.sculptedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.geos = this.buildSharedGeos();

    for (let i = 0; i < MAX_ASTROLABES; i++) {
      this.astroPicked.push({ x: 0, y: 0, z: 0, scale: 1, tier: 'observatory', distSq: Infinity });
      const slot = this.createAstrolabeSlot(i);
      this.root.add(slot.root);
      this.astrolabeSlots.push(slot);
    }

    for (let i = 0; i < MAX_UPDRAFTS; i++) {
      this.updraftPicked.push({ x: 0, y: 0, z: 0, radius: 2.5, height: 18, boost: 1, distSq: Infinity });
      const slot = this.createUpdraftSlot(i);
      this.root.add(slot.root);
      this.updraftSlots.push(slot);
    }

    this.scene.add(this.root);
  }

  activeAstrolabeCount(): number {
    return this.activeAstroTotal;
  }

  activeUpdraftCount(): number {
    return this.activeUpdraftTotal;
  }

  update(
    _dt: number,
    time: number,
    seed: number,
    px: number,
    py: number,
    pz: number,
    dim: number,
    gen?: number,
  ): void {
    const t = Number.isFinite(time) ? time : 0;
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;
    const effectiveGen = gen ?? SKY_ISLAND_SINCE_GEN;

    if (dim !== 0 || effectiveGen < SKY_ISLAND_SINCE_GEN) {
      if (this.activeAstroTotal > 0 || this.activeUpdraftTotal > 0 || this.lastDim === 0) {
        this.deactivateAllSlots();
      }
      this.lastDim = dim;
      return;
    }

    const dx = safePx - this.lastQueryX;
    const dz = safePz - this.lastQueryZ;
    const movedSq = dx * dx + dz * dz;

    const shouldRequery =
      !this.hasCachedRegion ||
      this.lastDim !== 0 ||
      seed !== this.lastSeed ||
      effectiveGen !== this.lastGen ||
      Number.isNaN(this.lastQueryX) ||
      movedSq > QUERY_MOVE_SQ;

    if (shouldRequery) {
      this.hasCachedRegion = true;
      this.lastDim = 0;
      this.lastSeed = seed;
      this.lastGen = effectiveGen;
      this.lastQueryX = safePx;
      this.lastQueryZ = safePz;
      this.cachedIslands = skyIslandsInRegion(
        seed,
        safePx - QUERY_MARGIN,
        safePz - QUERY_MARGIN,
        safePx + QUERY_MARGIN,
        safePz + QUERY_MARGIN,
        undefined,
        effectiveGen,
      );
    }

    this.syncIslands(this.cachedIslands, safePx, safePy, safePz, t);
  }

  /** Direct sync helper for deterministic tests / showcase without needing a full world scan. */
  syncIslands(
    islands: readonly SkyIslandPlacement[],
    px: number,
    py: number,
    pz: number,
    time: number,
  ): void {
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;
    const t = Number.isFinite(time) ? time : 0;

    // 1. Allocation-free top-K selection for nearby beacons & updrafts (XZ distance culling)
    let astroCount = 0;
    let updraftCount = 0;

    for (let i = 0; i < islands.length; i++) {
      const isl = islands[i];
      const beacon = isl.beacon;
      if (beacon) {
        const dx = beacon.x - safePx;
        const dz = beacon.z - safePz;
        const dSq = dx * dx + dz * dz;
        if (dSq <= RENDER_DIST_SQ) {
          astroCount = this.insertAstroCandidate(astroCount, beacon, dSq);
        }
      }

      const updrafts = isl.updrafts;
      for (let u = 0; u < updrafts.length; u++) {
        const zone = updrafts[u];
        const dx = zone.x - safePx;
        const dz = zone.z - safePz;
        const dSq = dx * dx + dz * dz;
        if (dSq <= RENDER_DIST_SQ) {
          updraftCount = this.insertUpdraftCandidate(updraftCount, zone, dSq);
        }
      }
    }

    // 2. Reconcile pooled slots in-place without allocating Maps/Sets
    this.reconcileAstrolabes(astroCount);
    this.reconcileUpdrafts(updraftCount);

    // 3. Animate active astrolabes and updrafts
    for (let i = 0; i < MAX_ASTROLABES; i++) {
      const slot = this.astrolabeSlots[i];
      if (!slot.active) continue;
      this.animateAstrolabeSlot(slot, t, safePx, safePy, safePz);
    }

    for (let i = 0; i < MAX_UPDRAFTS; i++) {
      const slot = this.updraftSlots[i];
      if (!slot.active) continue;
      this.animateUpdraftSlot(slot, t, safePx, safePy, safePz);
    }
  }

  clear(): void {
    this.deactivateAllSlots();
    this.cachedIslands = [];
    this.hasCachedRegion = false;
    this.lastSeed = NaN;
    this.lastGen = NaN;
    this.lastQueryX = NaN;
    this.lastQueryZ = NaN;
    this.lastDim = -999;
  }

  dispose(): void {
    this.clear();
    this.scene.remove(this.root);
    for (let i = 0; i < this.ownedGeos.length; i++) {
      this.ownedGeos[i].dispose();
    }
    for (let i = 0; i < this.ownedMats.length; i++) {
      this.ownedMats[i].dispose();
    }
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
  }

  // ==========================================================================
  // Internal Resource Tracking & Shared Geometry Construction
  // ==========================================================================

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMats.push(mat);
    return mat;
  }

  private buildTierGeos(pal: AstrolabePalette): TierGeos {
    return {
      heartClawLower: this.trackGeo(
        buildCurvedHornGeo(0.92, 0.088, -0.24, 0.08, 0.04, 8, 6, pal.obsidianBase, pal.obsidianRim),
      ),
      heartClawUpper: this.trackGeo(
        buildCurvedHornGeo(0.72, 0.068, -0.18, 0.06, 0.03, 7, 5, pal.trimBase, pal.trimRim),
      ),
      heartCollar: this.trackGeo(buildHeartCollarGeo(pal.trimBase, pal.trimRim)),
      heartFinial: this.trackGeo(buildAxisFinialGeo(pal.trimBase, pal.trimRim)),
      pedestalChalice: this.trackGeo(buildPedestalChaliceGeo(pal.obsidianBase, pal.obsidianRim)),
      ringBodies: [
        this.trackGeo(
          buildBeveledArmillaryRingGeo(RING_RADII[0], 0.24, 0.09, 0.038, 36, pal.obsidianBase, pal.obsidianRim),
        ),
        this.trackGeo(
          buildBeveledArmillaryRingGeo(RING_RADII[1], 0.21, 0.082, 0.034, 32, pal.obsidianBase, pal.obsidianRim),
        ),
        this.trackGeo(
          buildBeveledArmillaryRingGeo(RING_RADII[2], 0.18, 0.074, 0.030, 28, pal.obsidianBase, pal.obsidianRim),
        ),
      ],
      ringCrescentPlate: this.trackGeo(
        buildCurvedPlateGeo(0.36, 0.28, 0.085, 0.042, pal.trimBase, pal.trimRim, {
          taperBot: 0.54,
          flareOut: 0.18,
          notchBot: 0.06,
        }),
      ),
      ringCardinalSpike: this.trackGeo(
        buildCurvedHornGeo(0.46, 0.056, 0.06, 0.02, 0.04, 6, 5, pal.trimBase, pal.trimRim),
      ),
      ringDegreeNotch: this.trackGeo(buildDegreeNotchGeo(pal.trimBase, pal.trimRim)),
      citadelHaloBody: this.trackGeo(
        buildBeveledArmillaryRingGeo(3.04, 0.28, 0.10, 0.045, 44, pal.obsidianBase, pal.obsidianRim),
      ),
      citadelSpirePlate: this.trackGeo(
        buildCurvedPlateGeo(0.56, 0.42, 0.12, 0.052, pal.trimBase, pal.trimRim, {
          taperBot: 0.50,
          flareOut: 0.22,
          notchBot: 0.08,
        }),
      ),
      citadelSpireHorn: this.trackGeo(
        buildCurvedHornGeo(1.08, 0.095, 0.16, 0.06, 0.06, 8, 6, pal.trimBase, pal.trimRim),
      ),
      satelliteCap: this.trackGeo(buildHeartCollarGeo(pal.obsidianBase, pal.obsidianRim)),
    };
  }

  private buildSharedGeos(): SharedGeos {
    const slipRings: THREE.BufferGeometry[] = [];
    for (let i = 0; i < SLIP_RINGS_PER_UPDRAFT; i++) {
      slipRings.push(
        this.trackGeo(
          buildUndulatingSlipRingGeo(
            0.052 + (i % 2) * 0.012,
            0.052,
            0.058,
            6,
            3,
            i * 1.2566,
          ),
        ),
      );
    }

    return {
      heartCrystal: this.trackGeo(buildFacetedCrystalGeo(0.46, 1.48)),
      heartNucleus: this.trackGeo(buildInnerNucleusGeo(0.24)),
      ringSeams: [
        this.trackGeo(buildCircleTubeGeo(RING_RADII[0] - 0.125, 0.024, 40, 6, false)),
        this.trackGeo(buildCircleTubeGeo(RING_RADII[1] - 0.110, 0.022, 36, 6, false)),
        this.trackGeo(buildCircleTubeGeo(RING_RADII[2] - 0.094, 0.020, 32, 6, false)),
      ],
      citadelHaloSeam: this.trackGeo(buildCircleTubeGeo(2.88, 0.026, 48, 6, false)),
      citadelSpireGem: this.trackGeo(buildFacetedCrystalGeo(0.14, 1.55)),
      satelliteCrystal: this.trackGeo(buildFacetedCrystalGeo(0.18, 1.42)),
      satelliteCollar: this.trackGeo(buildCircleTubeGeo(0.32, 0.018, 22, 5, true)),
      beaconVeil: this.trackGeo(buildBeaconVeilGeo()),
      observatory: this.buildTierGeos(OBSERVATORY_PALETTE),
      citadel: this.buildTierGeos(CITADEL_PALETTE),

      launchCollarStone: this.trackGeo(buildLaunchCollarGeo(UPDRAFT_STONE_BASE, UPDRAFT_STONE_RIM)),
      launchCollarTrim: this.trackGeo(
        buildBeveledArmillaryRingGeo(1.18, 0.14, 0.075, 0.028, 28, UPDRAFT_GOLD_BASE, UPDRAFT_GOLD_RIM),
      ),
      launchThroatGlow: this.trackGeo(buildCircleTubeGeo(0.84, 0.032, 48, 6, true)),
      windVanePlate: this.trackGeo(
        buildCurvedPlateGeo(0.46, 0.44, 0.11, 0.048, UPDRAFT_STONE_BASE, UPDRAFT_STONE_RIM, {
          taperBot: 0.62,
          flareOut: 0.18,
          notchBot: 0.06,
        }),
      ),
      windVaneHorn: this.trackGeo(
        buildCurvedHornGeo(0.96, 0.078, 0.14, 0.08, 0.10, 7, 5, UPDRAFT_GOLD_BASE, UPDRAFT_GOLD_RIM),
      ),
      slipRings,
      helixRibbon: this.trackGeo(buildDoubleHelixRibbonGeo()),
      windChevron: this.trackGeo(buildWindChevronGeo()),
    };
  }

  // ==========================================================================
  // Pooled Astrolabe Beacon Slot Construction
  // ==========================================================================

  private createAstrolabeSlot(slotIdx: number): AstrolabeSlot {
    const root = new THREE.Group();
    root.visible = false;
    root.frustumCulled = false;

    const pal = OBSERVATORY_PALETTE;
    const tg = this.geos.observatory;

    const coreCrystalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.primaryGlow, 0.94, 1.65),
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const coreNucleusMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.secondaryGlow, 0.92, 1.65),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const primarySeamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.primaryGlow, 0.98, 1.75),
        transparent: true,
        opacity: 0.94,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const secondarySeamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.secondaryGlow, 0.96, 1.72),
        transparent: true,
        opacity: 0.90,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const veilMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: BEACON_VEIL_VERT,
        fragmentShader: BEACON_VEIL_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(pal.coreDeep, 1.0, 1.6) },
          uPrimaryColor: { value: makeClampedColor(pal.primaryGlow, 0.92, 1.6) },
          uSecondaryColor: { value: makeClampedColor(pal.secondaryGlow, 0.92, 1.6) },
          uTime: { value: 0 },
          uProximity: { value: 0 },
          uTier: { value: 0 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    // (a) Subtle Vertical Celestial Beacon Veil
    const veilMesh = new THREE.Mesh(this.geos.beaconVeil, veilMat);
    veilMesh.frustumCulled = false;
    veilMesh.renderOrder = 10;
    root.add(veilMesh);

    // Sculpted floating pedestal chalice anchoring the lower veil mouth
    const pedestalChalice = new THREE.Mesh(tg.pedestalChalice, this.sculptedMat);
    pedestalChalice.position.y = -2.45;
    pedestalChalice.frustumCulled = false;
    root.add(pedestalChalice);

    // (b) Floating Sculpted Obsidian-Gold Heart Crystal & Claw Cradle
    const coreGroup = new THREE.Group();
    coreGroup.frustumCulled = false;
    root.add(coreGroup);

    const heartCrystal = new THREE.Mesh(this.geos.heartCrystal, coreCrystalMat);
    heartCrystal.frustumCulled = false;
    heartCrystal.renderOrder = 6;

    const heartNucleus = new THREE.Mesh(this.geos.heartNucleus, coreNucleusMat);
    heartNucleus.frustumCulled = false;
    heartNucleus.renderOrder = 5;

    const heartCollar = new THREE.Mesh(tg.heartCollar, this.sculptedMat);
    heartCollar.frustumCulled = false;

    const heartFinialTop = new THREE.Mesh(tg.heartFinial, this.sculptedMat);
    heartFinialTop.position.y = 0.72;
    heartFinialTop.frustumCulled = false;

    const heartFinialBot = new THREE.Mesh(tg.heartFinial, this.sculptedMat);
    heartFinialBot.position.y = -0.72;
    heartFinialBot.rotation.x = Math.PI;
    heartFinialBot.frustumCulled = false;

    const heartClawsLower: THREE.Mesh[] = [];
    const heartClawsUpper: THREE.Mesh[] = [];
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const clawL = new THREE.Mesh(tg.heartClawLower, this.sculptedMat);
      clawL.position.set(ca * 0.56, -0.58, sa * 0.56);
      clawL.rotation.order = 'YXZ';
      clawL.rotation.set(0, -a, -0.16);
      clawL.frustumCulled = false;
      heartClawsLower.push(clawL);
      coreGroup.add(clawL);

      const clawU = new THREE.Mesh(tg.heartClawUpper, this.sculptedMat);
      clawU.position.set(ca * 0.48, 0.62, sa * 0.48);
      clawU.rotation.order = 'YXZ';
      clawU.rotation.set(Math.PI, -a + Math.PI * 0.25, -0.16);
      clawU.frustumCulled = false;
      heartClawsUpper.push(clawU);
      coreGroup.add(clawU);
    }

    coreGroup.add(heartCrystal, heartNucleus, heartCollar, heartFinialTop, heartFinialBot);

    // (c) 3 Counter-Rotating Gilded-Obsidian Armillary Rings
    const ringTilts: readonly [number, number][] = [
      [0.32, 0.24],
      [1.18, -0.44],
      [0.74, 0.92],
    ];
    const rings: ArmillaryRingSlot[] = [];

    for (let r = 0; r < 3; r++) {
      const rg = new THREE.Group();
      rg.frustumCulled = false;
      const radius = RING_RADII[r];

      const bodyMesh = new THREE.Mesh(tg.ringBodies[r], this.sculptedMat);
      bodyMesh.frustumCulled = false;

      const seamMat = r === 1 ? secondarySeamMat : primarySeamMat;
      const seamMesh = new THREE.Mesh(this.geos.ringSeams[r], seamMat);
      seamMesh.frustumCulled = false;
      seamMesh.renderOrder = 7;
      rg.add(bodyMesh, seamMesh);

      const plates: THREE.Mesh[] = [];
      const spikes: THREE.Mesh[] = [];
      const notches: THREE.Mesh[] = [];

      // 4 cardinal crescent plates + outward degree spikes
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);

        const plate = new THREE.Mesh(tg.ringCrescentPlate, this.sculptedMat);
        plate.position.set(ca * (radius + 0.14), sa * (radius + 0.14), 0);
        plate.rotation.z = a - Math.PI * 0.5;
        plate.scale.setScalar(0.82 - r * 0.12);
        plate.frustumCulled = false;
        plates.push(plate);
        rg.add(plate);

        const spike = new THREE.Mesh(tg.ringCardinalSpike, this.sculptedMat);
        spike.position.set(ca * (radius + 0.08), sa * (radius + 0.08), 0);
        spike.rotation.z = a - Math.PI * 0.5;
        spike.scale.setScalar(0.88 - r * 0.14);
        spike.frustumCulled = false;
        spikes.push(spike);
        rg.add(spike);
      }

      // 8 intermediate gilded degree ticks around the perimeter
      for (let n = 0; n < 8; n++) {
        const a = ((n + 0.5) / 8) * Math.PI * 2;
        const notch = new THREE.Mesh(tg.ringDegreeNotch, this.sculptedMat);
        notch.position.set(Math.cos(a) * (radius + 0.13), Math.sin(a) * (radius + 0.13), 0);
        notch.rotation.z = a - Math.PI * 0.5;
        notch.scale.setScalar(0.95 - r * 0.12);
        notch.frustumCulled = false;
        notches.push(notch);
        rg.add(notch);
      }

      root.add(rg);
      rings.push({
        group: rg,
        bodyMesh,
        seamMesh,
        plates,
        spikes,
        notches,
        baseTiltX: ringTilts[r][0],
        baseTiltZ: ringTilts[r][1],
        speed: RING_SPEEDS[r],
      });
    }

    // (d) 4th Grand Crown Halo & 4 Orbiting Astral Satellites (visible on `celestial_citadel`)
    const citadelHaloGroup = new THREE.Group();
    citadelHaloGroup.visible = false;
    citadelHaloGroup.frustumCulled = false;
    root.add(citadelHaloGroup);

    const citadelHaloBody = new THREE.Mesh(tg.citadelHaloBody, this.sculptedMat);
    citadelHaloBody.rotation.x = Math.PI * 0.5;
    citadelHaloBody.frustumCulled = false;

    const citadelHaloSeam = new THREE.Mesh(this.geos.citadelHaloSeam, secondarySeamMat);
    citadelHaloSeam.rotation.x = Math.PI * 0.5;
    citadelHaloSeam.frustumCulled = false;
    citadelHaloSeam.renderOrder = 7;

    citadelHaloGroup.add(citadelHaloBody, citadelHaloSeam);

    const citadelSpirePlates: THREE.Mesh[] = [];
    const citadelSpireHorns: THREE.Mesh[] = [];
    const citadelSpireGems: THREE.Mesh[] = [];

    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const spPlate = new THREE.Mesh(tg.citadelSpirePlate, this.sculptedMat);
      spPlate.position.set(ca * 3.16, 0.24, sa * 3.16);
      spPlate.rotation.set(0, -a + Math.PI * 0.5, 0);
      spPlate.frustumCulled = false;
      citadelSpirePlates.push(spPlate);

      const spHorn = new THREE.Mesh(tg.citadelSpireHorn, this.sculptedMat);
      spHorn.position.set(ca * 3.08, 0.08, sa * 3.08);
      spHorn.rotation.set(0, -a, -0.26);
      spHorn.frustumCulled = false;
      citadelSpireHorns.push(spHorn);

      const spGem = new THREE.Mesh(
        this.geos.citadelSpireGem,
        s % 2 === 0 ? coreCrystalMat : coreNucleusMat,
      );
      spGem.position.set(ca * 3.24, 0.56, sa * 3.24);
      spGem.frustumCulled = false;
      spGem.renderOrder = 7;
      citadelSpireGems.push(spGem);

      citadelHaloGroup.add(spPlate, spHorn, spGem);
    }

    const satellites: SatelliteSlot[] = [];
    for (let sat = 0; sat < SATELLITES_PER_CITADEL; sat++) {
      const sg = new THREE.Group();
      sg.frustumCulled = false;

      const crystal = new THREE.Mesh(
        this.geos.satelliteCrystal,
        sat % 2 === 0 ? coreNucleusMat : coreCrystalMat,
      );
      crystal.frustumCulled = false;
      crystal.renderOrder = 7;

      const collar = new THREE.Mesh(this.geos.satelliteCollar, primarySeamMat);
      collar.rotation.x = 0.48;
      collar.frustumCulled = false;
      collar.renderOrder = 7;

      const cap = new THREE.Mesh(tg.satelliteCap, this.sculptedMat);
      cap.scale.setScalar(0.28);
      cap.frustumCulled = false;

      sg.add(crystal, collar, cap);
      citadelHaloGroup.add(sg);

      satellites.push({
        group: sg,
        crystal,
        collar,
        cap,
        orbitR: 3.32 + (sat % 2) * 0.44,
        tiltX: (sat % 2 === 0 ? 1 : -1) * 0.36,
        tiltZ: (sat < 2 ? 1 : -1) * 0.28,
        phase: (sat / SATELLITES_PER_CITADEL) * Math.PI * 2 + slotIdx * 0.53,
        speed: (sat % 2 === 0 ? 1 : -1) * (0.58 + sat * 0.08),
      });
    }

    return {
      active: false,
      tier: 'observatory',
      ax: 0,
      ay: 0,
      az: 0,
      scale: 1,
      phaseSeed: slotIdx * 1.31,
      root,
      coreCrystalMat,
      coreNucleusMat,
      primarySeamMat,
      secondarySeamMat,
      veilMat,
      coreGroup,
      heartCrystal,
      heartNucleus,
      heartCollar,
      heartFinialTop,
      heartFinialBot,
      heartClawsLower,
      heartClawsUpper,
      pedestalChalice,
      veilMesh,
      rings: rings as [ArmillaryRingSlot, ArmillaryRingSlot, ArmillaryRingSlot],
      citadelHaloGroup,
      citadelHaloBody,
      citadelHaloSeam,
      citadelSpirePlates,
      citadelSpireHorns,
      citadelSpireGems,
      satellites,
    };
  }

  // ==========================================================================
  // Pooled Wind-Updraft Slot Construction
  // ==========================================================================

  private createUpdraftSlot(slotIdx: number): UpdraftSlot {
    const root = new THREE.Group();
    root.visible = false;
    root.frustumCulled = false;

    const throatMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(UPDRAFT_MIST_CYAN, 0.92, 1.55),
        transparent: true,
        opacity: 0.88,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(UPDRAFT_MIST_JADE, 0.96, 1.55),
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const helixMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: UPDRAFT_HELIX_VERT,
        fragmentShader: UPDRAFT_HELIX_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(UPDRAFT_DARK_CORE, 1.0, 1.65) },
          uEdgeColor: { value: makeClampedColor(UPDRAFT_MIST_CYAN, 0.96, 1.65) },
          uAccentColor: { value: makeClampedColor(UPDRAFT_MIST_JADE, 0.96, 1.65) },
          uTime: { value: 0 },
          uSpeed: { value: 1.4 },
          uProximity: { value: 0 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    // (a) Sculpted Launch-Ring Collar seated at y = 0.35
    const collarGroup = new THREE.Group();
    collarGroup.position.y = 0.35;
    collarGroup.frustumCulled = false;

    const collarStone = new THREE.Mesh(this.geos.launchCollarStone, this.sculptedMat);
    collarStone.frustumCulled = false;

    const collarTrim = new THREE.Mesh(this.geos.launchCollarTrim, this.sculptedMat);
    collarTrim.rotation.x = Math.PI * 0.5;
    collarTrim.position.y = 0.04;
    collarTrim.frustumCulled = false;

    const throatGlow = new THREE.Mesh(this.geos.launchThroatGlow, throatMat);
    throatGlow.position.y = 0.19;
    throatGlow.frustumCulled = false;
    throatGlow.renderOrder = 8;

    collarGroup.add(collarStone, collarTrim, throatGlow);

    // 4 Swept Aerodynamic Wind-Vane Fins around the collar
    for (let v = 0; v < 4; v++) {
      const a = (v / 4) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const vanePlate = new THREE.Mesh(this.geos.windVanePlate, this.sculptedMat);
      vanePlate.position.set(ca * 1.18, 0.38, sa * 1.18);
      vanePlate.rotation.set(0, -a + Math.PI * 0.5, 0.22);
      vanePlate.frustumCulled = false;

      const vaneHorn = new THREE.Mesh(this.geos.windVaneHorn, this.sculptedMat);
      vaneHorn.position.set(ca * 1.10, 0.06, sa * 1.10);
      vaneHorn.rotation.set(0, -a + 0.18, -0.28);
      vaneHorn.frustumCulled = false;

      collarGroup.add(vanePlate, vaneHorn);
    }

    root.add(collarGroup);

    // (b) Twin Helical Slipstream Ribbons
    const helixMesh = new THREE.Mesh(this.geos.helixRibbon, helixMat);
    helixMesh.frustumCulled = false;
    helixMesh.renderOrder = 11;
    root.add(helixMesh);

    // (c) 5 Rising Concentric Undulating Slipstream Rings
    const slipRings: SlipRingItem[] = [];
    for (let r = 0; r < SLIP_RINGS_PER_UPDRAFT; r++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: makeClampedColor(r % 2 === 0 ? UPDRAFT_MIST_CYAN : UPDRAFT_MIST_JADE, 0.94, 1.55),
          transparent: true,
          opacity: 0.0,
          blending: THREE.NormalBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const mesh = new THREE.Mesh(this.geos.slipRings[r], mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      root.add(mesh);

      slipRings.push({
        mesh,
        mat,
        phaseOffset: r / SLIP_RINGS_PER_UPDRAFT,
        dir: r % 2 === 0 ? 1 : -1,
        tiltBias: (r % 2 === 0 ? 1 : -1) * 0.09,
      });
    }

    // (d) 10 Sculpted Rising Wind-Chevron Motes
    const motes: WindMoteItem[] = [];
    for (let m = 0; m < WIND_MOTES_PER_UPDRAFT; m++) {
      const mesh = new THREE.Mesh(this.geos.windChevron, moteMat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      root.add(mesh);

      const h0 = hash01(m * 17 + slotIdx * 13, 29, 43, 6151);
      const h1 = hash01(m * 31 + slotIdx * 19, 61, 79, 12289);
      motes.push({
        mesh,
        phaseOffset: (m / WIND_MOTES_PER_UPDRAFT + h0 * 0.09) % 1,
        radialFrac: 0.34 + h1 * 0.56,
        speedMul: 0.78 + h0 * 0.44,
        helixTurns: 1.6 + h1 * 1.4,
        baseScale: 0.78 + h0 * 0.62,
        dir: m % 2 === 0 ? 1 : -1,
      });
    }

    return {
      active: false,
      ux: 0,
      uy: 0,
      uz: 0,
      radius: 2.5,
      height: 18,
      boost: 1,
      phaseSeed: slotIdx * 1.73,
      root,
      throatMat,
      moteMat,
      helixMat,
      collarGroup,
      helixMesh,
      slipRings,
      motes,
    };
  }

  // ==========================================================================
  // Allocation-Free Candidate Selection & Slot Reconciliation
  // ==========================================================================

  private insertAstroCandidate(count: number, beacon: AstrolabeBeaconAnchor, distSq: number): number {
    if (count === MAX_ASTROLABES && distSq >= this.astroPicked[MAX_ASTROLABES - 1].distSq) {
      return count;
    }
    const nextCount = count < MAX_ASTROLABES ? count + 1 : MAX_ASTROLABES;
    let pos = nextCount - 1;
    while (pos > 0 && distSq < this.astroPicked[pos - 1].distSq) {
      const dst = this.astroPicked[pos];
      const src = this.astroPicked[pos - 1];
      dst.x = src.x;
      dst.y = src.y;
      dst.z = src.z;
      dst.scale = src.scale;
      dst.tier = src.tier;
      dst.distSq = src.distSq;
      pos--;
    }
    const slot = this.astroPicked[pos];
    slot.x = beacon.x;
    slot.y = beacon.y;
    slot.z = beacon.z;
    slot.scale = beacon.scale;
    slot.tier = beacon.tier;
    slot.distSq = distSq;
    return nextCount;
  }

  private insertUpdraftCandidate(count: number, zone: WindUpdraftZone, distSq: number): number {
    if (count === MAX_UPDRAFTS && distSq >= this.updraftPicked[MAX_UPDRAFTS - 1].distSq) {
      return count;
    }
    const nextCount = count < MAX_UPDRAFTS ? count + 1 : MAX_UPDRAFTS;
    let pos = nextCount - 1;
    while (pos > 0 && distSq < this.updraftPicked[pos - 1].distSq) {
      const dst = this.updraftPicked[pos];
      const src = this.updraftPicked[pos - 1];
      dst.x = src.x;
      dst.y = src.y;
      dst.z = src.z;
      dst.radius = src.radius;
      dst.height = src.height;
      dst.boost = src.boost;
      dst.distSq = src.distSq;
      pos--;
    }
    const slot = this.updraftPicked[pos];
    slot.x = zone.x;
    slot.y = zone.y;
    slot.z = zone.z;
    slot.radius = zone.radius;
    slot.height = zone.height;
    slot.boost = zone.boost;
    slot.distSq = distSq;
    return nextCount;
  }

  private reconcileAstrolabes(candCount: number): void {
    this.astroSlotMatched.fill(0);
    this.astroCandMatched.fill(0);

    // 1. Preserve already-bound slots matching the exact beacon position & tier
    for (let s = 0; s < MAX_ASTROLABES; s++) {
      const slot = this.astrolabeSlots[s];
      if (!slot.active) continue;
      for (let c = 0; c < candCount; c++) {
        if (this.astroCandMatched[c]) continue;
        const cand = this.astroPicked[c];
        if (
          slot.ax === cand.x &&
          slot.ay === cand.y &&
          slot.az === cand.z &&
          slot.tier === cand.tier &&
          slot.scale === cand.scale
        ) {
          this.astroSlotMatched[s] = 1;
          this.astroCandMatched[c] = 1;
          break;
        }
      }
    }

    // 2. Release unmatched slots
    for (let s = 0; s < MAX_ASTROLABES; s++) {
      if (this.astroSlotMatched[s]) continue;
      const slot = this.astrolabeSlots[s];
      if (slot.active) {
        slot.active = false;
        slot.root.visible = false;
      }
    }

    // 3. Bind newly entered beacons into free slots
    let searchSlot = 0;
    for (let c = 0; c < candCount; c++) {
      if (this.astroCandMatched[c]) continue;
      while (searchSlot < MAX_ASTROLABES && this.astrolabeSlots[searchSlot].active) {
        searchSlot++;
      }
      if (searchSlot >= MAX_ASTROLABES) break;
      this.bindAstrolabeSlot(this.astrolabeSlots[searchSlot], this.astroPicked[c]);
      searchSlot++;
    }

    this.activeAstroTotal = candCount;
  }

  private reconcileUpdrafts(candCount: number): void {
    this.updraftSlotMatched.fill(0);
    this.updraftCandMatched.fill(0);

    // 1. Preserve already-bound slots matching exact updraft coordinates
    for (let s = 0; s < MAX_UPDRAFTS; s++) {
      const slot = this.updraftSlots[s];
      if (!slot.active) continue;
      for (let c = 0; c < candCount; c++) {
        if (this.updraftCandMatched[c]) continue;
        const cand = this.updraftPicked[c];
        if (
          slot.ux === cand.x &&
          slot.uy === cand.y &&
          slot.uz === cand.z &&
          slot.radius === cand.radius &&
          slot.height === cand.height
        ) {
          this.updraftSlotMatched[s] = 1;
          this.updraftCandMatched[c] = 1;
          break;
        }
      }
    }

    // 2. Release unmatched slots
    for (let s = 0; s < MAX_UPDRAFTS; s++) {
      if (this.updraftSlotMatched[s]) continue;
      const slot = this.updraftSlots[s];
      if (slot.active) {
        slot.active = false;
        slot.root.visible = false;
      }
    }

    // 3. Bind newly entered updraft zones into free slots
    let searchSlot = 0;
    for (let c = 0; c < candCount; c++) {
      if (this.updraftCandMatched[c]) continue;
      while (searchSlot < MAX_UPDRAFTS && this.updraftSlots[searchSlot].active) {
        searchSlot++;
      }
      if (searchSlot >= MAX_UPDRAFTS) break;
      this.bindUpdraftSlot(this.updraftSlots[searchSlot], this.updraftPicked[c]);
      searchSlot++;
    }

    this.activeUpdraftTotal = candCount;
  }

  private deactivateAllSlots(): void {
    for (let i = 0; i < MAX_ASTROLABES; i++) {
      const slot = this.astrolabeSlots[i];
      slot.active = false;
      slot.root.visible = false;
    }
    for (let i = 0; i < MAX_UPDRAFTS; i++) {
      const slot = this.updraftSlots[i];
      slot.active = false;
      slot.root.visible = false;
    }
    this.activeAstroTotal = 0;
    this.activeUpdraftTotal = 0;
  }

  private bindAstrolabeSlot(slot: AstrolabeSlot, cand: AstroCandidate): void {
    slot.active = true;
    slot.ax = cand.x;
    slot.ay = cand.y;
    slot.az = cand.z;
    slot.scale = Math.max(0.25, cand.scale);
    slot.phaseSeed = (cand.x * 0.13 + cand.z * 0.19) % 6.283185;
    slot.root.visible = true;
    slot.root.position.set(cand.x, cand.y, cand.z);
    slot.root.scale.setScalar(slot.scale);

    // Swap pre-baked sculpted geometries when tier changes
    if (slot.tier !== cand.tier) {
      slot.tier = cand.tier;
      const tg = cand.tier === 'citadel' ? this.geos.citadel : this.geos.observatory;
      slot.heartCollar.geometry = tg.heartCollar;
      slot.heartFinialTop.geometry = tg.heartFinial;
      slot.heartFinialBot.geometry = tg.heartFinial;
      slot.pedestalChalice.geometry = tg.pedestalChalice;
      for (let c = 0; c < slot.heartClawsLower.length; c++) {
        slot.heartClawsLower[c].geometry = tg.heartClawLower;
        slot.heartClawsUpper[c].geometry = tg.heartClawUpper;
      }
      for (let r = 0; r < slot.rings.length; r++) {
        const ring = slot.rings[r];
        ring.bodyMesh.geometry = tg.ringBodies[r];
        for (let k = 0; k < ring.plates.length; k++) {
          ring.plates[k].geometry = tg.ringCrescentPlate;
          ring.spikes[k].geometry = tg.ringCardinalSpike;
        }
        for (let n = 0; n < ring.notches.length; n++) {
          ring.notches[n].geometry = tg.ringDegreeNotch;
        }
      }
      slot.citadelHaloBody.geometry = tg.citadelHaloBody;
      for (let s = 0; s < slot.citadelSpirePlates.length; s++) {
        slot.citadelSpirePlates[s].geometry = tg.citadelSpirePlate;
        slot.citadelSpireHorns[s].geometry = tg.citadelSpireHorn;
      }
      for (let sat = 0; sat < slot.satellites.length; sat++) {
        slot.satellites[sat].cap.geometry = tg.satelliteCap;
      }
    }

    const isCitadel = cand.tier === 'citadel';
    slot.citadelHaloGroup.visible = isCitadel;

    const pal = paletteForTier(cand.tier);
    setScaledRGB(slot.coreCrystalMat.color, pal.primaryGlow, 0.94, 1.65);
    setScaledRGB(slot.coreNucleusMat.color, pal.secondaryGlow, 0.92, 1.65);
    setScaledRGB(slot.primarySeamMat.color, pal.primaryGlow, 0.96, 1.75);
    setScaledRGB(slot.secondarySeamMat.color, pal.secondaryGlow, 0.94, 1.72);
    setScaledRGB(slot.veilMat.uniforms.uCoreColor.value as THREE.Color, pal.coreDeep, 1.0, 1.6);
    setScaledRGB(slot.veilMat.uniforms.uPrimaryColor.value as THREE.Color, pal.primaryGlow, 0.92, 1.6);
    setScaledRGB(slot.veilMat.uniforms.uSecondaryColor.value as THREE.Color, pal.secondaryGlow, 0.92, 1.6);
    slot.veilMat.uniforms.uTier.value = isCitadel ? 1.0 : 0.0;
  }

  private bindUpdraftSlot(slot: UpdraftSlot, cand: UpdraftCandidate): void {
    slot.active = true;
    slot.ux = cand.x;
    slot.uy = cand.y;
    slot.uz = cand.z;
    slot.radius = Math.max(0.8, cand.radius);
    slot.height = Math.max(3.0, cand.height);
    slot.boost = Math.max(0.4, cand.boost);
    slot.phaseSeed = (cand.x * 0.17 + cand.z * 0.23) % 6.283185;

    slot.root.visible = true;
    slot.root.position.set(cand.x, cand.y, cand.z);

    // Fit sculpted launch-ring collar proportionally to the updraft radius
    const collarScale = slot.radius * 0.88;
    slot.collarGroup.scale.set(collarScale, clamp(collarScale * 0.55, 0.72, 1.55), collarScale);

    // Scale helical slipstream ribbons cleanly to the updraft cylinder
    slot.helixMesh.scale.set(slot.radius, slot.height, slot.radius);
    slot.helixMat.uniforms.uSpeed.value = clamp(1.15 + slot.boost * 0.28, 1.0, 2.8);
  }

  // ==========================================================================
  // Per-Frame Animation (Zero Allocations, Clamped HDR <= 1.8)
  // ==========================================================================

  private animateAstrolabeSlot(
    slot: AstrolabeSlot,
    time: number,
    px: number,
    py: number,
    pz: number,
  ): void {
    const pal = paletteForTier(slot.tier);
    const dist = Math.hypot(slot.ax - px, slot.ay - py, slot.az - pz);
    const prox = 1 - smoothstep(4.0, 28.0, dist);
    const phase = slot.phaseSeed;
    const breath = 0.5 + 0.5 * Math.sin(time * 1.9 + phase);
    const speedScale = 1.0 + prox * 0.42;

    // Clamped HDR shimmer (strictly <= 1.75 <= SKY_SHRINE_MAX_HDR)
    setScaledRGB(slot.coreCrystalMat.color, pal.primaryGlow, 0.88 + 0.10 * breath + 0.08 * prox, 1.65);
    setScaledRGB(slot.coreNucleusMat.color, pal.secondaryGlow, 0.86 + 0.10 * (1 - breath) + 0.08 * prox, 1.65);
    setScaledRGB(slot.primarySeamMat.color, pal.primaryGlow, 0.90 + 0.08 * breath + 0.08 * prox, 1.75);
    setScaledRGB(slot.secondarySeamMat.color, pal.secondaryGlow, 0.88 + 0.08 * (1 - breath) + 0.08 * prox, 1.72);

    // Vertical beacon veil uniforms
    slot.veilMat.uniforms.uTime.value = time;
    slot.veilMat.uniforms.uProximity.value = prox;

    // Floating heart crystal hover, spin & counter-spinning inner nucleus
    slot.coreGroup.position.y = Math.sin(time * 1.65 + phase) * 0.18;
    slot.coreGroup.rotation.y = time * 0.46 * speedScale + phase;
    slot.heartCrystal.rotation.y = time * 0.95 * speedScale;
    slot.heartNucleus.rotation.y = -time * 1.62 * speedScale;
    slot.heartNucleus.rotation.x = Math.sin(time * 1.2 + phase) * 0.45;
    slot.pedestalChalice.rotation.y = -time * 0.22 + phase;

    // 3 counter-rotating tilted gilded-obsidian armillary rings (golden-ratio precession)
    for (let r = 0; r < slot.rings.length; r++) {
      const ring = slot.rings[r];
      const w = time * ring.speed * speedScale + phase * (r + 1);
      ring.group.rotation.set(
        ring.baseTiltX + Math.sin(time * (0.48 + r * 0.14) + phase + r) * 0.26,
        w * 0.85,
        ring.baseTiltZ + w,
      );
    }

    // 4th Grand Crown Halo & 4 orbiting astral satellites (celestial_citadel tier)
    if (slot.tier === 'citadel') {
      slot.citadelHaloGroup.position.y = Math.sin(time * 1.15 + phase + 0.8) * 0.14;
      slot.citadelHaloGroup.rotation.y = -time * 0.24 * speedScale + phase;
      slot.citadelHaloGroup.rotation.x = Math.sin(time * 0.55 + phase) * 0.08;
      slot.citadelHaloGroup.rotation.z = Math.cos(time * 0.47 + phase) * 0.07;

      for (let s = 0; s < slot.citadelSpireGems.length; s++) {
        const gem = slot.citadelSpireGems[s];
        gem.rotation.y = time * 1.6 + s * 1.57;
        gem.position.y = 0.56 + Math.sin(time * 2.4 + s * 1.57 + phase) * 0.08;
      }

      for (let sat = 0; sat < slot.satellites.length; sat++) {
        const item = slot.satellites[sat];
        const a = time * item.speed * speedScale + item.phase;
        const ex = Math.cos(a) * item.orbitR;
        const ez = Math.sin(a) * item.orbitR * 0.86;
        const ey = Math.sin(a + item.tiltX) * 0.92 + Math.cos(a * 0.5 + item.tiltZ) * 0.34;
        item.group.position.set(ex, ey, ez);
        item.crystal.rotation.y = time * 1.9 + item.phase;
        item.collar.rotation.z = -time * 2.4 * (sat % 2 === 0 ? 1 : -1);
        item.collar.rotation.x = 0.48 + Math.sin(time * 1.3 + item.phase) * 0.32;
      }
    }
  }

  private animateUpdraftSlot(
    slot: UpdraftSlot,
    time: number,
    px: number,
    py: number,
    pz: number,
  ): void {
    const dist = Math.hypot(slot.ux - px, slot.uy + slot.height * 0.35 - py, slot.uz - pz);
    const prox = 1 - smoothstep(2.5, 22.0, dist);
    const phase = slot.phaseSeed;

    const flowRate = clamp(0.24 + slot.boost * 0.045, 0.24, 0.55);
    const minY = 0.6;
    const spanY = Math.max(1.5, slot.height - minY);

    // Subtle breathing glow on collar throat & chevron motes (strictly <= 1.55)
    const pulse = 0.88 + 0.12 * Math.sin(time * 2.6 + phase) + 0.10 * prox;
    setScaledRGB(slot.throatMat.color, UPDRAFT_MIST_CYAN, pulse, 1.55);
    setScaledRGB(slot.moteMat.color, UPDRAFT_MIST_JADE, 0.90 + 0.10 * prox, 1.55);

    // Twin helical ribbon shader & gentle counter-spin
    slot.helixMat.uniforms.uTime.value = time + phase;
    slot.helixMat.uniforms.uProximity.value = prox;
    slot.helixMesh.rotation.y = time * (0.92 + prox * 0.35) + phase;

    // Subtle aerodynamic shimmer on launch collar
    slot.collarGroup.rotation.y = Math.sin(time * 0.45 + phase) * 0.06;

    // 5 Rising Concentric Undulating Slipstream Rings
    for (let r = 0; r < slot.slipRings.length; r++) {
      const ring = slot.slipRings[r];
      const u = ((time * flowRate + ring.phaseOffset + phase * 0.15) % 1 + 1) % 1;
      const y = minY + u * spanY;
      const rad = slot.radius * lerp(0.76, 1.18, u);

      // Smooth cubic fade-in at bottom and fade-out at top
      const fadeIn = smoothstep(0.0, 0.18, u);
      const fadeOut = 1.0 - smoothstep(0.72, 1.0, u);
      const env = fadeIn * fadeOut;
      const alpha = env * env * (0.64 + 0.20 * prox);

      ring.mesh.position.y = y;
      ring.mesh.scale.set(rad, 0.85 + 0.35 * u, rad);
      ring.mesh.rotation.set(
        ring.tiltBias * Math.sin(time * 1.4 + r * 1.7),
        time * (1.35 + prox * 0.55) * ring.dir + r * 1.1,
        ring.tiltBias * Math.cos(time * 1.2 + r * 1.3),
      );
      ring.mat.opacity = clamp(alpha, 0, 0.84);
      setScaledRGB(
        ring.mat.color,
        r % 2 === 0 ? UPDRAFT_MIST_CYAN : UPDRAFT_MIST_JADE,
        0.84 + 0.18 * env + 0.10 * prox,
        1.55,
      );
    }

    // 10 Sculpted Rising Wind-Chevron Motes spiraling upward inside the column
    for (let m = 0; m < slot.motes.length; m++) {
      const mote = slot.motes[m];
      const u = ((time * flowRate * mote.speedMul * 1.35 + mote.phaseOffset) % 1 + 1) % 1;
      const y = 0.5 + u * (slot.height - 0.5);
      const ang = u * Math.PI * 2 * mote.helixTurns * mote.dir + mote.phaseOffset * 6.283185 + phase;
      const rad = slot.radius * mote.radialFrac * lerp(0.72, 1.14, u);

      const fadeIn = smoothstep(0.0, 0.15, u);
      const fadeOut = 1.0 - smoothstep(0.76, 1.0, u);
      const env = fadeIn * fadeOut;
      const s = mote.baseScale * env * (0.95 + 0.22 * prox);

      mote.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      mote.mesh.scale.set(s, s * 1.45, s);
      // Bank wind-chevron along its rising helical trajectory
      mote.mesh.rotation.set(0.24, -ang + (mote.dir > 0 ? 0 : Math.PI), -0.32 * mote.dir);
    }
  }
}
