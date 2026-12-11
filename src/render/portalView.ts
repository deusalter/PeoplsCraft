// Sculpted 3D Dimensional Portal Gate Vortex Renderer (`PortalView`):
// Detects contiguous Hollow (`B.hollow_portal`) and Sky Islands / Rift (`B.rift_portal`) gates
// around the player and renders each active gate with layered sculpted dark-fantasy geometry:
// 1. Lenticular swirling dimensional event-horizon veil + twin depth-shifted echo veils
//    (custom GLSL dark singularity core, multi-arm logarithmic vortex, counter-rotating rune
//    filigree, crisp aperture border rim, and proximity resonance — all NormalBlending, <= 2.0).
// 2. Sculpted archway crown & threshold frame accents (hovering faceted apex keystone, swept
//    crest horns, curved brow mantle plates, 4 corner bracket claws, and elliptical portal ring).
// 3. 4 orbiting multi-part sculpted stone/rune corner talismans (faceted lofted obelisk, metallic
//    collar band, counter-rotating HDR rune torus, and pulsing inset core gem).
// 4. 2 counter-rotating tilted 3D astrolabe rune arcs with curved crest vanes.
// 5. 14 gentle rising sculpted crystal-shard portal motes weaving along helical paths.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

export type PortalKind = 'hollow' | 'rift';

export interface PortalWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedPortal {
  key: string;
  kind: PortalKind;
  cx: number;
  cy: number;
  cz: number;
  width: number;
  height: number;
  alongX: boolean;
  blockCount: number;
}

const MAX_PORTALS = 12;
const DEFAULT_SCAN_R = 26;
const DEFAULT_SCAN_Y = 12;
const MIN_WORLD_Y = 1;
const MAX_WORLD_Y = 250;
const SCAN_INTERVAL = 0.45;
const SCAN_MOVE_SQ = 3.5 * 3.5;
const MOTES_PER_PORTAL = 14;
const TALISMAN_COUNT = 4;
const MAX_HDR = 2.0;

// ============================================================================
// Distinct Sculpted Palettes (Dark-Core + Clamped HDR <= 2.0, NormalBlending)
// ============================================================================

interface PortalPalette {
  core: RGB;
  primary: RGB;
  secondary: RGB;
  stoneBase: RGB;
  stoneRim: RGB;
  trimBase: RGB;
  trimRim: RGB;
}

const HOLLOW_PALETTE: PortalPalette = {
  // Deep abyssal void-indigo (#070412) + bioluminescent violet (#b658ff) & ghostly teal-cyan (#3ce0d4)
  core: [0.027, 0.016, 0.071],
  primary: [1.38, 0.62, 1.92],
  secondary: [0.42, 1.72, 1.62],
  stoneBase: [0.065, 0.055, 0.105],
  stoneRim: [0.44, 0.28, 0.72],
  trimBase: [0.16, 0.11, 0.26],
  trimRim: [0.56, 0.78, 0.92],
};

const RIFT_PALETTE: PortalPalette = {
  // Deep midnight-celestial (#060b18) + radiant solar-gold (#ffc84c) & pale prism-azure (#74e4ff)
  core: [0.024, 0.043, 0.094],
  primary: [1.92, 1.48, 0.56],
  secondary: [0.78, 1.68, 1.94],
  stoneBase: [0.24, 0.25, 0.30],
  stoneRim: [0.86, 0.76, 0.52],
  trimBase: [0.62, 0.44, 0.16],
  trimRim: [1.0, 0.88, 0.50],
};

const SHARD_CRYSTAL_BASE: RGB = [0.84, 0.88, 0.96];
const SHARD_CRYSTAL_RIM: RGB = [1.0, 1.0, 1.0];

function paletteOf(kind: PortalKind): PortalPalette {
  return kind === 'rift' ? RIFT_PALETTE : HOLLOW_PALETTE;
}

function makeClampedColor(rgb: RGB, scale = 1): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, MAX_HDR);
  return c;
}

function setScaledRGB(target: THREE.Color, rgb: RGB, scale: number): void {
  setClampedRGB(target, rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, MAX_HDR);
}

// ============================================================================
// 1. Contiguous Portal Scanner (6-Connected BFS Flood Fill)
// ============================================================================

const NEIGHBORS_6: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function isPortalFrame(id: number): boolean {
  return id === B.hollow_frame || id === B.rift_frame;
}

export function scanNearbyPortals(
  world: PortalWorldReader,
  px: number,
  py: number,
  pz: number,
  maxPortals = MAX_PORTALS,
  scanR = DEFAULT_SCAN_R,
  scanY = DEFAULT_SCAN_Y,
): DetectedPortal[] {
  const limit = Math.max(0, Math.floor(maxPortals));
  if (limit === 0) return [];

  const r = Math.max(0, Math.floor(scanR));
  const ry = Math.max(0, Math.floor(scanY));
  const ox = Math.floor(px);
  const oy = Math.floor(py);
  const oz = Math.floor(pz);

  const minXBound = ox - r;
  const maxXBound = ox + r;
  const minZBound = oz - r;
  const maxZBound = oz + r;
  const minYBound = Math.max(MIN_WORLD_Y, oy - ry);
  const maxYBound = Math.min(MAX_WORLD_Y, oy + ry);
  if (minYBound > maxYBound) return [];

  const sizeY = maxYBound - minYBound + 1;
  const sizeZ = maxZBound - minZBound + 1;
  const pack = (x: number, y: number, z: number): number =>
    ((x - minXBound) * sizeY + (y - minYBound)) * sizeZ + (z - minZBound);

  const hollowId = B.hollow_portal;
  const riftId = B.rift_portal;
  const visited = new Set<number>();
  const results: DetectedPortal[] = [];
  const queueX: number[] = [];
  const queueY: number[] = [];
  const queueZ: number[] = [];

  for (let x = minXBound; x <= maxXBound; x++) {
    for (let z = minZBound; z <= maxZBound; z++) {
      for (let y = minYBound; y <= maxYBound; y++) {
        const id = world.getBlock(x, y, z);
        if (id !== hollowId && id !== riftId) continue;

        const startKey = pack(x, y, z);
        if (visited.has(startKey)) continue;

        const kind: PortalKind = id === hollowId ? 'hollow' : 'rift';
        visited.add(startKey);
        queueX.length = 0;
        queueY.length = 0;
        queueZ.length = 0;
        queueX.push(x);
        queueY.push(y);
        queueZ.push(z);

        let head = 0;
        let minX = x;
        let maxX = x;
        let minY = y;
        let maxY = y;
        let minZ = z;
        let maxZ = z;
        let blockCount = 0;

        while (head < queueX.length) {
          const bx = queueX[head];
          const by = queueY[head];
          const bz = queueZ[head];
          head++;
          blockCount++;

          if (bx < minX) minX = bx;
          if (bx > maxX) maxX = bx;
          if (by < minY) minY = by;
          if (by > maxY) maxY = by;
          if (bz < minZ) minZ = bz;
          if (bz > maxZ) maxZ = bz;

          for (let n = 0; n < 6; n++) {
            const nx = bx + NEIGHBORS_6[n][0];
            const ny = by + NEIGHBORS_6[n][1];
            const nz = bz + NEIGHBORS_6[n][2];
            if (
              nx < minXBound ||
              nx > maxXBound ||
              ny < minYBound ||
              ny > maxYBound ||
              nz < minZBound ||
              nz > maxZBound
            ) {
              continue;
            }
            const nk = pack(nx, ny, nz);
            if (visited.has(nk)) continue;
            if (world.getBlock(nx, ny, nz) !== id) continue;
            visited.add(nk);
            queueX.push(nx);
            queueY.push(ny);
            queueZ.push(nz);
          }
        }

        const spanX = maxX - minX + 1;
        const spanZ = maxZ - minZ + 1;
        let alongX = true;
        if (spanX > spanZ) {
          alongX = true;
        } else if (spanZ > spanX) {
          alongX = false;
        } else {
          let xFrames = 0;
          let zFrames = 0;
          if (isPortalFrame(world.getBlock(minX - 1, minY, minZ))) xFrames++;
          if (isPortalFrame(world.getBlock(maxX + 1, minY, minZ))) xFrames++;
          if (isPortalFrame(world.getBlock(minX, minY, minZ - 1))) zFrames++;
          if (isPortalFrame(world.getBlock(minX, minY, maxZ + 1))) zFrames++;
          alongX = zFrames > xFrames ? false : true;
        }

        const cx = (minX + maxX + 1) * 0.5;
        const cy = (minY + maxY + 1) * 0.5;
        const cz = (minZ + maxZ + 1) * 0.5;
        const width = alongX ? spanX : spanZ;
        const height = maxY - minY + 1;
        const key = `${kind}:${minX},${minY},${minZ}:${maxX},${maxY},${maxZ}`;

        results.push({
          key,
          kind,
          cx,
          cy,
          cz,
          width,
          height,
          alongX,
          blockCount,
        });
      }
    }
  }

  results.sort((a, b) => {
    const da = (a.cx - px) * (a.cx - px) + (a.cy - py) * (a.cy - py) + (a.cz - pz) * (a.cz - pz);
    const db = (b.cx - px) * (b.cx - px) + (b.cy - py) * (b.cy - py) + (b.cz - pz) * (b.cz - pz);
    return da !== db ? da - db : a.key.localeCompare(b.key);
  });

  return results.length > limit ? results.slice(0, limit) : results;
}

// ============================================================================
// 2. Custom GLSL Dimensional Event-Horizon Veil Shader (NormalBlending, <= 2.0)
// ============================================================================

const PORTAL_VEIL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PORTAL_VEIL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uProximity;
uniform float uAspect;
uniform float uLayer;
uniform float uKind;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.06 + vec2(9.7, 13.1);
    a *= 0.5;
  }
  return v;
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0; // -1..1 across aperture
  float aspect = clamp(uAspect, 0.45, 2.2);
  vec2 cp = vec2(p.x * aspect, p.y);
  float rad = length(cp);
  float ang = atan(cp.y, cp.x);

  // Distance to stone frame aperture edge
  float edgeX = 1.0 - abs(p.x);
  float edgeY = 1.0 - abs(p.y);
  float inEdge = min(edgeX, edgeY);
  if (inEdge < 0.0) discard;

  float prox = clamp(uProximity, 0.0, 1.0);
  float speed = 1.0 + prox * 0.85;
  float t = uTime * speed;

  // Logarithmic multi-arm dimensional spiral ribbons warped by FBM plasma ripples
  float logR = log(rad + 0.09);
  float spinDir = mix(1.0, -1.0, uKind);
  float spiralPhase = logR * 4.4 - ang * 5.0 * spinDir + t * 1.65 + uLayer * 1.4;
  vec2 warpUv = vec2(
    cos(ang + logR * 1.8 - t * 0.45) * (1.8 + rad * 2.2),
    sin(ang + logR * 1.8 - t * 0.45) * (1.8 + rad * 2.2)
  );
  float plasma = fbm(warpUv + vec2(t * 0.35, -t * 0.42));
  float fineRipple = fbm(cp * 4.8 + vec2(-t * 0.55, t * 0.72));

  float spiralArms = pow(max(0.0, sin(spiralPhase + plasma * 3.4) * 0.5 + 0.5), 5.4);
  float counterSpiral = pow(max(0.0, sin(logR * 6.2 + ang * 3.0 * spinDir - t * 1.35 + fineRipple * 2.6) * 0.5 + 0.5), 6.0);

  // Deep dark singularity void core (gravitational horizon pinch)
  float voidCore = 1.0 - smoothstep(0.06, 0.44, rad);
  float horizonRing = exp(-abs(rad - (0.24 + 0.025 * sin(t * 2.4))) * 30.0);

  // Concentric counter-rotating geometric rune circles & radial tick filigree
  float rCircle1 = 1.0 - smoothstep(0.004, 0.017, abs(rad - 0.36));
  float rCircle2 = 1.0 - smoothstep(0.004, 0.015, abs(rad - 0.58));
  float rTicks1 = smoothstep(0.84, 0.96, cos((ang + t * 0.62 * spinDir) * 16.0)) *
                  step(0.37, rad) * step(rad, 0.43);
  float rTicks2 = smoothstep(0.86, 0.97, cos((ang - t * 0.85 * spinDir) * 24.0)) *
                  step(0.59, rad) * step(rad, 0.65);

  // Rotating sacred rune polygon (octagram for Rift, jagged twin-diamond for Hollow)
  vec2 rp1 = rot2(t * 0.38 * spinDir) * cp;
  vec2 rp2 = rot2(-t * 0.52 * spinDir + 0.785398) * cp;
  float poly1 = max(abs(rp1.x), abs(rp1.y));
  float poly2 = (abs(rp2.x) + abs(rp2.y)) * 0.7071;
  float polyD = mix(min(poly1, poly2), max(poly1, poly2), uKind);
  float runePoly = (1.0 - smoothstep(0.005, 0.016, abs(polyD - 0.44))) * step(rad, 0.68);

  // Proximity resonance wave pulsing outward from singularity
  float resWave = pow(max(0.0, sin(rad * 16.0 - t * 5.2) * 0.5 + 0.5), 6.0) *
                  prox * smoothstep(0.10, 0.45, rad) * (1.0 - smoothstep(0.65, 1.05, rad));

  // Crisp HDR aperture border rim hugging the stone frame cleanly
  float borderRim = (1.0 - smoothstep(0.0, 0.055, inEdge)) * (0.82 + 0.28 * fineRipple);
  float insetTrim = 1.0 - smoothstep(0.004, 0.015, abs(inEdge - 0.092));

  // Subtle dimensional starlight / spore motes suspended inside the dark core
  float starSpark = pow(max(0.0, vnoise(cp * 18.0 + vec2(t * 0.25, -t * 0.65))), 10.0) *
                    (0.55 + 0.45 * smoothstep(0.0, 0.6, rad));

  float runeMask = clamp(
    rCircle1 * 0.88 + rCircle2 * 0.72 + rTicks1 * 0.82 + rTicks2 * 0.72 + runePoly * 0.85,
    0.0,
    1.0
  );
  float spiralMask = clamp(
    spiralArms * 0.92 + counterSpiral * 0.62 + horizonRing * 0.95 + resWave * 0.85,
    0.0,
    1.0
  );

  // Layer 1 (echo veils at localZ = +-0.14) emphasizes ethereal floating runes & spiral tendrils
  // while leaving the center clear so the main dark singularity reads with stereoscopic depth.
  float layerEcho = clamp(uLayer, 0.0, 1.0);
  float primaryWeight = mix(
    clamp(borderRim * 1.15 + insetTrim * 0.65 + runeMask * 0.88 + spiralMask * 0.76, 0.0, 1.0),
    clamp(borderRim * 0.65 + runeMask * 0.95 + spiralMask * 0.82, 0.0, 1.0),
    layerEcho
  );

  // Blend primary and secondary HDR hues cleanly across tendrils, runes, and aperture border
  float hueMix = clamp(
    counterSpiral * 0.65 + rTicks1 * 0.6 + rCircle1 * 0.45 + horizonRing * 0.55 + (1.0 - borderRim) * 0.22 * fineRipple,
    0.0,
    1.0
  );
  vec3 darkCore = uCoreColor * (0.28 + 0.34 * plasma) * (1.0 - voidCore * 0.68) + uSecondaryColor * starSpark * 0.55;
  vec3 rimHue = mix(uPrimaryColor, uSecondaryColor, hueMix) * (0.84 + 0.14 * prox + 0.06 * sin(t * 2.8));

  vec3 col = mix(darkCore, rimHue, smoothstep(0.24, 0.88, primaryWeight));
  col = min(col, vec3(2.0));

  float mainAlpha = mix(0.93, 0.99, primaryWeight);
  float echoAlpha = clamp(primaryWeight * 0.56 + borderRim * 0.24, 0.0, 0.68) * smoothstep(0.14, 0.44, rad);
  float alpha = mix(mainAlpha, echoAlpha, layerEcho) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 3. Sculpted Procedural Geometry Builders (100% Lofted / Curved / Baked)
// ============================================================================

/** Slightly lenticular subdivided event-horizon veil (bows gently at center, flush at border). */
function buildLenticularVeilGeo(
  width: number,
  height: number,
  segsX: number,
  segsY: number,
  bowDepth: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segsX, segsY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const sx = Math.sin(u * Math.PI);
    const sy = Math.sin(v * Math.PI);
    const dome = sx * sy;
    pos.setZ(i, dome * dome * bowDepth);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 6-sided faceted diamond keystone / obelisk using multi-ring lofted cross-sections. */
function buildApexKeystoneGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.34, rx: 0.01, rz: 0.01 },
    { y: -0.14, rx: 0.15, rz: 0.13, sideFlare: 0.18, frontCrest: 0.03, backCrest: 0.03 },
    { y: 0.04, rx: 0.21, rz: 0.17, sideFlare: 0.24, frontCrest: 0.055, backCrest: 0.055 },
    { y: 0.22, rx: 0.13, rz: 0.11, sideFlare: 0.14 },
    { y: 0.40, rx: 0.01, rz: 0.01 },
  ];
  return buildLoftedArmorGeo(rings, 6, base, rim, { aoStrength: 0.22, metallicSpec: 0.36 });
}

/** Sculpted equatorial metallic band hugging the apex keystone or talisman obelisk. */
function buildWaistBandGeo(radius: number, halfH: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfH, rx: radius * 0.88, rz: radius * 0.84, sideFlare: 0.14 },
    { y: 0.0, rx: radius, rz: radius * 0.94, sideFlare: 0.22, frontCrest: 0.028, backCrest: 0.028 },
    { y: halfH, rx: radius * 0.88, rz: radius * 0.84, sideFlare: 0.14 },
  ];
  return buildLoftedArmorGeo(rings, 6, base, rim, { aoStrength: 0.16, metallicSpec: 0.44 });
}

/** 6-sided tapered rune obelisk for the 4 orbiting corner talismans. */
function buildTalismanObeliskGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.36, rx: 0.012, rz: 0.012 },
    { y: -0.22, rx: 0.105, rz: 0.095, sideFlare: 0.16, frontCrest: 0.022, backCrest: 0.022 },
    { y: -0.05, rx: 0.088, rz: 0.082, sideFlare: 0.10 },
    { y: 0.08, rx: 0.125, rz: 0.112, sideFlare: 0.22, frontCrest: 0.032, backCrest: 0.032 },
    { y: 0.23, rx: 0.075, rz: 0.068, sideFlare: 0.12 },
    { y: 0.38, rx: 0.01, rz: 0.01 },
  ];
  return buildLoftedArmorGeo(rings, 6, base, rim, { aoStrength: 0.26, metallicSpec: 0.34 });
}

/** 4-sided faceted diamond crystal shard for inner cores, corner gems, and rising portal motes. */
function buildCrystalShardGeo(radius: number, halfH: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfH, rx: radius * 0.06, rz: radius * 0.06 },
    { y: -halfH * 0.2, rx: radius * 0.88, rz: radius * 0.88, sideFlare: 0.18 },
    { y: halfH * 0.22, rx: radius, rz: radius, sideFlare: 0.22 },
    { y: halfH, rx: radius * 0.05, rz: radius * 0.05 },
  ];
  return buildLoftedArmorGeo(rings, 4, SHARD_CRYSTAL_BASE, SHARD_CRYSTAL_RIM, {
    aoStrength: 0.08,
    metallicSpec: 0.52,
  });
}

/** Sculpted dark-core beveled ring or partial crescent arc. */
function buildSculptedTorusGeo(
  radius: number,
  tube: number,
  radialSegs: number,
  tubularSegs: number,
  arc: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const indexed = new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs, arc);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: 0.22,
    rimPower: 1.65,
    rimStrength: 0.52,
    metallicSpec: 0.38,
  });
}

// ============================================================================
// 4. Shared Geometry Catalog (Pre-Baked Per Portal Palette)
// ============================================================================

interface KindGeos {
  apexKeystone: THREE.BufferGeometry;
  apexBand: THREE.BufferGeometry;
  apexHorn: THREE.BufferGeometry;
  apexSubHorn: THREE.BufferGeometry;
  apexMantle: THREE.BufferGeometry;
  cornerClasp: THREE.BufferGeometry;
  cornerTalon: THREE.BufferGeometry;
  ellipticalOuter: THREE.BufferGeometry;
  talismanObelisk: THREE.BufferGeometry;
  talismanBand: THREE.BufferGeometry;
  astrolabeArc: THREE.BufferGeometry;
  astrolabeVane: THREE.BufferGeometry;
}

interface SharedGeos {
  veilMain: THREE.BufferGeometry;
  veilEcho: THREE.BufferGeometry;
  apexCore: THREE.BufferGeometry;
  apexHalo: THREE.BufferGeometry;
  cornerGem: THREE.BufferGeometry;
  ellipticalRim: THREE.BufferGeometry;
  talismanCollar: THREE.BufferGeometry;
  talismanGem: THREE.BufferGeometry;
  astrolabeRim: THREE.BufferGeometry;
  moteShard: THREE.BufferGeometry;
  hollow: KindGeos;
  rift: KindGeos;
}

// ============================================================================
// 5. Per-Portal Pooled Assembly Types
// ============================================================================

interface CornerBracketSlot {
  group: THREE.Group;
  claspFront: THREE.Mesh;
  claspBack: THREE.Mesh;
  talon: THREE.Mesh;
  gemFront: THREE.Mesh;
  gemBack: THREE.Mesh;
  sx: number;
  sy: number;
}

interface TalismanSlot {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  obelisk: THREE.Mesh;
  band: THREE.Mesh;
  collar: THREE.Mesh;
  gem: THREE.Mesh;
  sx: number;
  sy: number;
  phase: number;
}

interface AstrolabeArcSlot {
  group: THREE.Group;
  arcA: THREE.Mesh;
  arcB: THREE.Mesh;
  vaneA: THREE.Mesh;
  vaneB: THREE.Mesh;
  dir: number;
  tiltX: number;
  tiltZ: number;
}

interface MoteSlot {
  mesh: THREE.Mesh;
  phaseOffset: number;
  speed: number;
  orbitR: number;
  orbitFreq: number;
  zBias: number;
  baseScale: number;
  spinSpeed: number;
}

interface PortalSlot {
  active: boolean;
  key: string;
  kind: PortalKind;
  portal: DetectedPortal | null;
  root: THREE.Group;

  // Swirling event-horizon veil layers
  veilMain: THREE.Mesh;
  veilEchoFront: THREE.Mesh;
  veilEchoBack: THREE.Mesh;
  veilMainMat: THREE.ShaderMaterial;
  veilEchoMat: THREE.ShaderMaterial;

  // Per-slot emissive materials (strictly NormalBlending, clamped <= 2.0)
  primaryGlowMat: THREE.MeshBasicMaterial;
  secondaryGlowMat: THREE.MeshBasicMaterial;
  rimRingMat: THREE.MeshBasicMaterial;

  // Archway crown & threshold accents
  crownGroup: THREE.Group;
  apexKeystoneGroup: THREE.Group;
  apexKeystoneMesh: THREE.Mesh;
  apexBandMesh: THREE.Mesh;
  apexHaloMesh: THREE.Mesh;
  apexHornL: THREE.Mesh;
  apexHornR: THREE.Mesh;
  apexSubHornL: THREE.Mesh;
  apexSubHornR: THREE.Mesh;
  apexMantleFront: THREE.Mesh;
  apexMantleBack: THREE.Mesh;
  cornerBrackets: CornerBracketSlot[];
  ellipticalOuter: THREE.Mesh;
  ellipticalRim: THREE.Mesh;

  // 4 orbiting sculpted corner talismans
  talismans: TalismanSlot[];

  // 2 counter-rotating tilted astrolabe rune arcs
  astrolabes: AstrolabeArcSlot[];

  // 14 gentle rising sculpted crystal-shard motes
  motes: MoteSlot[];
}

// ============================================================================
// 6. PortalView
// ============================================================================

export class PortalView {
  readonly root: THREE.Group;

  private scene: THREE.Scene;
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];
  private sculptedMat: THREE.MeshBasicMaterial;
  private geos: SharedGeos;
  private slots: PortalSlot[] = [];

  private activePortals: DetectedPortal[] = [];
  private hasScanned = false;
  private scanTimer = 0;
  private lastDim = -999;
  private lastScanX = NaN;
  private lastScanY = NaN;
  private lastScanZ = NaN;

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

    for (let i = 0; i < MAX_PORTALS; i++) {
      const slot = this.createPortalSlot(i);
      this.root.add(slot.root);
      this.slots.push(slot);
    }

    this.scene.add(this.root);
  }

  get activeCount(): number {
    return this.activePortals.length;
  }

  getActivePortals(): readonly DetectedPortal[] {
    return this.activePortals;
  }

  update(
    dt: number,
    time: number,
    world: PortalWorldReader,
    px: number,
    py: number,
    pz: number,
    dim = 0,
  ): void {
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const t = Number.isFinite(time) ? time : 0;
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;

    this.scanTimer += safeDt;
    const dxScan = safePx - this.lastScanX;
    const dyScan = safePy - this.lastScanY;
    const dzScan = safePz - this.lastScanZ;
    const movedSq = dxScan * dxScan + dyScan * dyScan + dzScan * dzScan;

    const shouldScan =
      !this.hasScanned ||
      dim !== this.lastDim ||
      Number.isNaN(this.lastScanX) ||
      movedSq > SCAN_MOVE_SQ ||
      this.scanTimer >= SCAN_INTERVAL;

    if (shouldScan) {
      this.hasScanned = true;
      this.scanTimer = 0;
      this.lastDim = dim;
      this.lastScanX = safePx;
      this.lastScanY = safePy;
      this.lastScanZ = safePz;
      this.reconcileDetected(scanNearbyPortals(world, safePx, safePy, safePz, MAX_PORTALS));
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active || !slot.portal) continue;
      this.animateSlot(slot, t, safePx, safePy, safePz);
    }
  }

  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.key = '';
      slot.portal = null;
      slot.root.visible = false;
    }
    this.activePortals = [];
    this.hasScanned = false;
    this.scanTimer = 0;
    this.lastDim = -999;
    this.lastScanX = NaN;
    this.lastScanY = NaN;
    this.lastScanZ = NaN;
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
  // Internal Construction Helpers
  // ==========================================================================

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMats.push(mat);
    return mat;
  }

  private buildKindGeos(pal: PortalPalette): KindGeos {
    return {
      apexKeystone: this.trackGeo(buildApexKeystoneGeo(pal.stoneBase, pal.stoneRim)),
      apexBand: this.trackGeo(buildWaistBandGeo(0.225, 0.055, pal.trimBase, pal.trimRim)),
      apexHorn: this.trackGeo(
        buildCurvedHornGeo(0.86, 0.095, 0.34, -0.06, 0.08, 8, 6, pal.stoneBase, pal.stoneRim),
      ),
      apexSubHorn: this.trackGeo(
        buildCurvedHornGeo(0.52, 0.055, 0.20, 0.04, 0.05, 6, 5, pal.trimBase, pal.trimRim),
      ),
      apexMantle: this.trackGeo(
        buildCurvedPlateGeo(0.82, 0.34, 0.14, 0.065, pal.stoneBase, pal.stoneRim, {
          taperBot: 0.62,
          flareOut: 0.10,
          notchBot: 0.08,
        }),
      ),
      cornerClasp: this.trackGeo(
        buildCurvedPlateGeo(0.42, 0.42, 0.12, 0.06, pal.stoneBase, pal.stoneRim, {
          taperBot: 0.68,
          flareOut: 0.12,
          notchBot: 0.06,
        }),
      ),
      cornerTalon: this.trackGeo(
        buildCurvedHornGeo(0.46, 0.052, 0.14, -0.04, 0.04, 6, 5, pal.trimBase, pal.trimRim),
      ),
      ellipticalOuter: this.trackGeo(
        buildSculptedTorusGeo(1.0, 0.042, 6, 36, Math.PI * 2, pal.stoneBase, pal.stoneRim),
      ),
      talismanObelisk: this.trackGeo(buildTalismanObeliskGeo(pal.stoneBase, pal.stoneRim)),
      talismanBand: this.trackGeo(buildWaistBandGeo(0.132, 0.038, pal.trimBase, pal.trimRim)),
      astrolabeArc: this.trackGeo(
        buildSculptedTorusGeo(1.0, 0.030, 6, 24, Math.PI * 0.64, pal.stoneBase, pal.stoneRim),
      ),
      astrolabeVane: this.trackGeo(
        buildCurvedPlateGeo(0.28, 0.24, 0.075, 0.036, pal.trimBase, pal.trimRim, {
          taperBot: 0.52,
          flareOut: 0.16,
          notchBot: 0.05,
        }),
      ),
    };
  }

  private buildSharedGeos(): SharedGeos {
    return {
      veilMain: this.trackGeo(buildLenticularVeilGeo(1, 1, 14, 18, 0.055)),
      veilEcho: this.trackGeo(buildLenticularVeilGeo(1, 1, 10, 14, 0.032)),
      apexCore: this.trackGeo(buildCrystalShardGeo(0.11, 0.24)),
      apexHalo: this.trackGeo(new THREE.TorusGeometry(0.36, 0.015, 6, 24)),
      cornerGem: this.trackGeo(buildCrystalShardGeo(0.065, 0.11)),
      ellipticalRim: this.trackGeo(new THREE.TorusGeometry(0.955, 0.017, 6, 36)),
      talismanCollar: this.trackGeo(new THREE.TorusGeometry(0.23, 0.015, 6, 20)),
      talismanGem: this.trackGeo(buildCrystalShardGeo(0.062, 0.105)),
      astrolabeRim: this.trackGeo(new THREE.TorusGeometry(0.962, 0.012, 5, 24, Math.PI * 0.68)),
      moteShard: this.trackGeo(buildCrystalShardGeo(0.048, 0.115)),
      hollow: this.buildKindGeos(HOLLOW_PALETTE),
      rift: this.buildKindGeos(RIFT_PALETTE),
    };
  }

  private makeVeilShaderMat(layer: number): THREE.ShaderMaterial {
    const pal = HOLLOW_PALETTE;
    return this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_VEIL_VERT,
        fragmentShader: PORTAL_VEIL_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(pal.core) },
          uPrimaryColor: { value: makeClampedColor(pal.primary) },
          uSecondaryColor: { value: makeClampedColor(pal.secondary) },
          uTime: { value: 0 },
          uProximity: { value: 0 },
          uAspect: { value: 2 / 3 },
          uLayer: { value: layer },
          uKind: { value: 0 },
          uOpacity: { value: layer > 0.5 ? 0.52 : 0.98 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
  }

  private createPortalSlot(slotIdx: number): PortalSlot {
    const root = new THREE.Group();
    root.visible = false;
    root.frustumCulled = false;

    const pal = HOLLOW_PALETTE;
    const kg = this.geos.hollow;

    const veilMainMat = this.makeVeilShaderMat(0.0);
    const veilEchoMat = this.makeVeilShaderMat(1.0);

    const primaryGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.primary, 0.94),
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    const secondaryGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.secondary, 0.94),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    const rimRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.primary, 0.90),
        transparent: true,
        opacity: 0.90,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    // (a) Swirling Dimensional Event-Horizon Veils proudly framing front & back faces (z = +-0.525)
    //     so they sit cleanly proud of the voxel portal faces (+-0.5) with zero occlusion or z-fighting,
    //     plus a subtle depth-shifted parallax rune echo veil at +0.60.
    const veilMain = new THREE.Mesh(this.geos.veilMain, veilMainMat);
    veilMain.position.z = 0.525;
    veilMain.frustumCulled = false;
    veilMain.renderOrder = 12;
    root.add(veilMain);

    const veilEchoBack = new THREE.Mesh(this.geos.veilMain, veilMainMat);
    veilEchoBack.position.z = -0.525;
    veilEchoBack.rotation.y = Math.PI;
    veilEchoBack.frustumCulled = false;
    veilEchoBack.renderOrder = 12;
    root.add(veilEchoBack);

    const veilEchoFront = new THREE.Mesh(this.geos.veilEcho, veilEchoMat);
    veilEchoFront.position.z = 0.60;
    veilEchoFront.frustumCulled = false;
    veilEchoFront.renderOrder = 13;
    root.add(veilEchoFront);

    // (b) Sculpted Archway Crown & Threshold Frame Accents
    const crownGroup = new THREE.Group();
    crownGroup.frustumCulled = false;
    root.add(crownGroup);

    const apexKeystoneGroup = new THREE.Group();
    apexKeystoneGroup.frustumCulled = false;
    const apexKeystoneMesh = new THREE.Mesh(kg.apexKeystone, this.sculptedMat);
    const apexBandMesh = new THREE.Mesh(kg.apexBand, this.sculptedMat);
    const apexCoreMesh = new THREE.Mesh(this.geos.apexCore, primaryGlowMat);
    apexCoreMesh.scale.set(1.18, 0.85, 1.18);
    apexCoreMesh.renderOrder = 6;
    const apexHaloMesh = new THREE.Mesh(this.geos.apexHalo, rimRingMat);
    apexHaloMesh.rotation.x = Math.PI * 0.5;
    apexHaloMesh.renderOrder = 6;
    apexKeystoneMesh.frustumCulled = false;
    apexBandMesh.frustumCulled = false;
    apexCoreMesh.frustumCulled = false;
    apexHaloMesh.frustumCulled = false;
    apexKeystoneGroup.add(apexKeystoneMesh, apexBandMesh, apexCoreMesh, apexHaloMesh);
    crownGroup.add(apexKeystoneGroup);

    // Twin swept curved apex crest horns + gilded inner sub-horns springing cleanly above top lintel
    const apexHornL = new THREE.Mesh(kg.apexHorn, this.sculptedMat);
    apexHornL.position.set(-0.34, 0.06, 0);
    apexHornL.rotation.set(0, Math.PI, 0.46);
    apexHornL.frustumCulled = false;

    const apexHornR = new THREE.Mesh(kg.apexHorn, this.sculptedMat);
    apexHornR.position.set(0.34, 0.06, 0);
    apexHornR.rotation.set(0, 0, -0.46);
    apexHornR.frustumCulled = false;

    const apexSubHornL = new THREE.Mesh(kg.apexSubHorn, this.sculptedMat);
    apexSubHornL.position.set(-0.68, 0.04, 0);
    apexSubHornL.rotation.set(0, Math.PI, 0.86);
    apexSubHornL.frustumCulled = false;

    const apexSubHornR = new THREE.Mesh(kg.apexSubHorn, this.sculptedMat);
    apexSubHornR.position.set(0.68, 0.04, 0);
    apexSubHornR.rotation.set(0, 0, -0.86);
    apexSubHornR.frustumCulled = false;

    // Front & back curved mantle brow plates clasped cleanly onto front/back faces of top lintel
    const apexMantleFront = new THREE.Mesh(kg.apexMantle, this.sculptedMat);
    apexMantleFront.position.set(0, -0.34, 0.54);
    apexMantleFront.rotation.x = -0.08;
    apexMantleFront.frustumCulled = false;

    const apexMantleBack = new THREE.Mesh(kg.apexMantle, this.sculptedMat);
    apexMantleBack.position.set(0, -0.34, -0.54);
    apexMantleBack.rotation.set(0.08, Math.PI, 0);
    apexMantleBack.frustumCulled = false;

    crownGroup.add(
      apexHornL,
      apexHornR,
      apexSubHornL,
      apexSubHornR,
      apexMantleFront,
      apexMantleBack,
    );

    // 4 sculpted corner stone/gold bracket claws framing the aperture corners
    const cornerCoords: readonly [number, number][] = [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ];
    const cornerBrackets: CornerBracketSlot[] = [];
    for (let c = 0; c < cornerCoords.length; c++) {
      const [sx, sy] = cornerCoords[c];
      const cg = new THREE.Group();
      cg.frustumCulled = false;

      const claspFront = new THREE.Mesh(kg.cornerClasp, this.sculptedMat);
      claspFront.position.set(0, sy > 0 ? 0.16 : -0.16, 0.53);
      claspFront.rotation.z = sx * sy * 0.42;
      claspFront.scale.set(1, sy > 0 ? 1 : -1, 1);
      claspFront.frustumCulled = false;

      const claspBack = new THREE.Mesh(kg.cornerClasp, this.sculptedMat);
      claspBack.position.set(0, sy > 0 ? 0.16 : -0.16, -0.53);
      claspBack.rotation.set(0, Math.PI, -sx * sy * 0.42);
      claspBack.scale.set(1, sy > 0 ? 1 : -1, 1);
      claspBack.frustumCulled = false;

      const talon = new THREE.Mesh(kg.cornerTalon, this.sculptedMat);
      talon.position.set(sx * 0.50, sy > 0 ? 0.44 : 0.10, 0);
      talon.rotation.y = sx > 0 ? 0 : Math.PI;
      talon.rotation.z = sy > 0 ? -sx * 0.62 : -sx * 1.18;
      talon.frustumCulled = false;

      const gemMat = c % 2 === 0 ? primaryGlowMat : secondaryGlowMat;
      const gemFront = new THREE.Mesh(this.geos.cornerGem, gemMat);
      gemFront.position.set(-sx * 0.04, -sy * 0.04, 0.59);
      gemFront.rotation.z = sx * sy * 0.55;
      gemFront.frustumCulled = false;
      gemFront.renderOrder = 6;

      const gemBack = new THREE.Mesh(this.geos.cornerGem, gemMat);
      gemBack.position.set(-sx * 0.04, -sy * 0.04, -0.59);
      gemBack.rotation.z = sx * sy * 0.55;
      gemBack.frustumCulled = false;
      gemBack.renderOrder = 6;

      cg.add(claspFront, claspBack, talon, gemFront, gemBack);
      root.add(cg);
      cornerBrackets.push({ group: cg, claspFront, claspBack, talon, gemFront, gemBack, sx, sy });
    }

    // Thin dark-core + HDR-rim elliptical portal ring hugging the front aperture face cleanly
    const ellipticalOuter = new THREE.Mesh(kg.ellipticalOuter, this.sculptedMat);
    ellipticalOuter.position.z = 0.515;
    ellipticalOuter.frustumCulled = false;
    const ellipticalRim = new THREE.Mesh(this.geos.ellipticalRim, rimRingMat);
    ellipticalRim.position.z = 0.535;
    ellipticalRim.frustumCulled = false;
    ellipticalRim.renderOrder = 14;
    root.add(ellipticalOuter, ellipticalRim);

    // (c) 4 Orbiting Sculpted Stone/Rune Corner Talismans
    const talismans: TalismanSlot[] = [];
    for (let tIdx = 0; tIdx < TALISMAN_COUNT; tIdx++) {
      const [sx, sy] = cornerCoords[tIdx];
      const tg = new THREE.Group();
      tg.frustumCulled = false;

      const bodyGroup = new THREE.Group();
      bodyGroup.frustumCulled = false;
      const obelisk = new THREE.Mesh(kg.talismanObelisk, this.sculptedMat);
      const band = new THREE.Mesh(kg.talismanBand, this.sculptedMat);
      const gem = new THREE.Mesh(
        this.geos.talismanGem,
        tIdx % 2 === 0 ? secondaryGlowMat : primaryGlowMat,
      );
      gem.scale.set(1.22, 0.92, 1.22);
      gem.renderOrder = 6;
      obelisk.frustumCulled = false;
      band.frustumCulled = false;
      gem.frustumCulled = false;
      bodyGroup.add(obelisk, band, gem);

      const collar = new THREE.Mesh(this.geos.talismanCollar, rimRingMat);
      collar.rotation.x = Math.PI * 0.42;
      collar.frustumCulled = false;
      collar.renderOrder = 6;

      tg.add(bodyGroup, collar);
      root.add(tg);
      talismans.push({
        group: tg,
        bodyGroup,
        obelisk,
        band,
        collar,
        gem,
        sx,
        sy,
        phase: tIdx * (Math.PI * 0.5) + slotIdx * 0.71,
      });
    }

    // (d) 2 Counter-Rotating Tilted Astrolabe Rune Arcs forming an elevated gyroscopic halo crown
    //     hovering cleanly above the top lintel around the apex keystone (zero stone/floor clipping)
    const astrolabes: AstrolabeArcSlot[] = [];
    const astroConfigs: readonly [number, number, number][] = [
      [1, Math.PI * 0.5 + 0.24, 0.14],
      [-1, Math.PI * 0.5 - 0.22, -0.16],
    ];
    for (let aIdx = 0; aIdx < astroConfigs.length; aIdx++) {
      const [dir, tiltX, tiltZ] = astroConfigs[aIdx];
      const ag = new THREE.Group();
      ag.frustumCulled = false;

      const arcA = new THREE.Mesh(kg.astrolabeArc, this.sculptedMat);
      arcA.frustumCulled = false;

      const arcB = new THREE.Mesh(kg.astrolabeArc, this.sculptedMat);
      arcB.rotation.z = Math.PI;
      arcB.frustumCulled = false;

      const rimA = new THREE.Mesh(this.geos.astrolabeRim, rimRingMat);
      rimA.rotation.z = -0.06;
      rimA.frustumCulled = false;
      rimA.renderOrder = 6;

      const rimB = new THREE.Mesh(this.geos.astrolabeRim, rimRingMat);
      rimB.rotation.z = Math.PI - 0.06;
      rimB.frustumCulled = false;
      rimB.renderOrder = 6;

      const midAngle = Math.PI * 0.32;
      const vaneA = new THREE.Mesh(kg.astrolabeVane, this.sculptedMat);
      vaneA.position.set(Math.cos(midAngle) * 1.03, Math.sin(midAngle) * 1.03, 0);
      vaneA.rotation.z = midAngle - Math.PI * 0.5;
      vaneA.frustumCulled = false;

      const vaneB = new THREE.Mesh(kg.astrolabeVane, this.sculptedMat);
      vaneB.position.set(-Math.cos(midAngle) * 1.03, -Math.sin(midAngle) * 1.03, 0);
      vaneB.rotation.z = midAngle + Math.PI * 0.5;
      vaneB.frustumCulled = false;

      ag.add(arcA, arcB, rimA, rimB, vaneA, vaneB);
      root.add(ag);
      astrolabes.push({ group: ag, arcA, arcB, vaneA, vaneB, dir, tiltX, tiltZ });
    }

    // (e) 14 Gentle Rising Sculpted Crystal-Shard Portal Motes
    const motes: MoteSlot[] = [];
    for (let m = 0; m < MOTES_PER_PORTAL; m++) {
      const mat = m % 2 === 0 ? primaryGlowMat : secondaryGlowMat;
      const mesh = new THREE.Mesh(this.geos.moteShard, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      root.add(mesh);

      const h0 = hash01(m * 13 + slotIdx * 7, 19, 31, 4099);
      const h1 = hash01(m * 29 + slotIdx * 11, 47, 53, 8191);
      const h2 = hash01(m * 41 + slotIdx * 17, 73, 89, 12289);
      motes.push({
        mesh,
        phaseOffset: (m / MOTES_PER_PORTAL + h0 * 0.14) % 1,
        speed: 0.22 + h1 * 0.16,
        orbitR: 0.28 + h2 * 0.62,
        orbitFreq: (m % 2 === 0 ? 1 : -1) * (1.2 + h0 * 1.4),
        zBias: (h1 - 0.5) * 0.72,
        baseScale: 0.62 + h2 * 0.68,
        spinSpeed: (m % 2 === 0 ? 1 : -1) * (1.8 + h0 * 2.1),
      });
    }

    return {
      active: false,
      key: '',
      kind: 'hollow',
      portal: null,
      root,
      veilMain,
      veilEchoFront,
      veilEchoBack,
      veilMainMat,
      veilEchoMat,
      primaryGlowMat,
      secondaryGlowMat,
      rimRingMat,
      crownGroup,
      apexKeystoneGroup,
      apexKeystoneMesh,
      apexBandMesh,
      apexHaloMesh,
      apexHornL,
      apexHornR,
      apexSubHornL,
      apexSubHornR,
      apexMantleFront,
      apexMantleBack,
      cornerBrackets,
      ellipticalOuter,
      ellipticalRim,
      talismans,
      astrolabes,
      motes,
    };
  }

  // ==========================================================================
  // Slot Reconciliation & Palette / Layout Configuration
  // ==========================================================================

  private reconcileDetected(detected: DetectedPortal[]): void {
    this.activePortals = detected;

    const neededByKey = new Map<string, DetectedPortal>();
    for (let i = 0; i < detected.length; i++) {
      neededByKey.set(detected[i].key, detected[i]);
    }

    // 1. Keep existing slots whose portal key is still active; release departed slots
    const assignedKeys = new Set<string>();
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      const next = neededByKey.get(slot.key);
      if (next) {
        slot.portal = next;
        assignedKeys.add(slot.key);
      } else {
        slot.active = false;
        slot.key = '';
        slot.portal = null;
        slot.root.visible = false;
      }
    }

    // 2. Assign newly detected portals into available free slots
    let searchIdx = 0;
    for (let i = 0; i < detected.length; i++) {
      const portal = detected[i];
      if (assignedKeys.has(portal.key)) continue;
      while (searchIdx < this.slots.length && this.slots[searchIdx].active) {
        searchIdx++;
      }
      if (searchIdx >= this.slots.length) break;
      this.bindSlot(this.slots[searchIdx], portal);
      searchIdx++;
    }
  }

  private bindSlot(slot: PortalSlot, portal: DetectedPortal): void {
    slot.active = true;
    slot.key = portal.key;
    slot.portal = portal;
    slot.root.visible = true;
    slot.root.scale.setScalar(1);
    slot.root.position.set(portal.cx, portal.cy, portal.cz);
    slot.root.rotation.set(0, portal.alongX ? 0 : Math.PI * 0.5, 0);

    // Swap pre-baked sculpted geometries when kind changes (Hollow obsidian vs Rift alabaster-gold)
    if (slot.kind !== portal.kind) {
      slot.kind = portal.kind;
      const kg = portal.kind === 'rift' ? this.geos.rift : this.geos.hollow;
      slot.apexKeystoneMesh.geometry = kg.apexKeystone;
      slot.apexBandMesh.geometry = kg.apexBand;
      slot.apexHornL.geometry = kg.apexHorn;
      slot.apexHornR.geometry = kg.apexHorn;
      slot.apexSubHornL.geometry = kg.apexSubHorn;
      slot.apexSubHornR.geometry = kg.apexSubHorn;
      slot.apexMantleFront.geometry = kg.apexMantle;
      slot.apexMantleBack.geometry = kg.apexMantle;
      slot.ellipticalOuter.geometry = kg.ellipticalOuter;
      for (let c = 0; c < slot.cornerBrackets.length; c++) {
        slot.cornerBrackets[c].claspFront.geometry = kg.cornerClasp;
        slot.cornerBrackets[c].claspBack.geometry = kg.cornerClasp;
        slot.cornerBrackets[c].talon.geometry = kg.cornerTalon;
      }
      for (let t = 0; t < slot.talismans.length; t++) {
        slot.talismans[t].obelisk.geometry = kg.talismanObelisk;
        slot.talismans[t].band.geometry = kg.talismanBand;
      }
      for (let a = 0; a < slot.astrolabes.length; a++) {
        slot.astrolabes[a].arcA.geometry = kg.astrolabeArc;
        slot.astrolabes[a].arcB.geometry = kg.astrolabeArc;
        slot.astrolabes[a].vaneA.geometry = kg.astrolabeVane;
        slot.astrolabes[a].vaneB.geometry = kg.astrolabeVane;
      }
    }

    // Apply palette colors (clamped <= 2.0)
    const pal = paletteOf(portal.kind);
    const kindFloat = portal.kind === 'rift' ? 1.0 : 0.0;
    const aspect = clamp(portal.width / Math.max(0.5, portal.height), 0.45, 2.2);

    const setVeilUniforms = (mat: THREE.ShaderMaterial): void => {
      setScaledRGB(mat.uniforms.uCoreColor.value as THREE.Color, pal.core, 1.0);
      setScaledRGB(mat.uniforms.uPrimaryColor.value as THREE.Color, pal.primary, 1.0);
      setScaledRGB(mat.uniforms.uSecondaryColor.value as THREE.Color, pal.secondary, 1.0);
      mat.uniforms.uAspect.value = aspect;
      mat.uniforms.uKind.value = kindFloat;
    };
    setVeilUniforms(slot.veilMainMat);
    setVeilUniforms(slot.veilEchoMat);
    setScaledRGB(slot.primaryGlowMat.color, pal.primary, 0.94);
    setScaledRGB(slot.secondaryGlowMat.color, pal.secondary, 0.94);
    setScaledRGB(slot.rimRingMat.color, pal.primary, 0.90);

    // Fit sculpted layers precisely around the portal opening dimensions
    const w = portal.width;
    const h = portal.height;
    const halfW = w * 0.5;
    const halfH = h * 0.5;

    slot.veilMain.scale.set(w + 0.02, h + 0.02, 1);
    slot.veilEchoFront.scale.set(w - 0.04, h - 0.04, 1);
    slot.veilEchoBack.scale.set(w + 0.02, h + 0.02, 1);

    // Archway crown seated flush on top of the stone lintel (y = halfH + 1.0) so horns & keystone rise cleanly above
    slot.crownGroup.position.set(0, halfH + 1.0, 0);
    const crownScale = clamp(w * 0.5, 0.85, 1.35);
    slot.crownGroup.scale.setScalar(crownScale);

    // 4 sculpted corner brackets clasping the stone frame corners above ground level
    for (let c = 0; c < slot.cornerBrackets.length; c++) {
      const cb = slot.cornerBrackets[c];
      cb.group.position.set(
        cb.sx * (halfW + 0.52),
        cb.sy > 0 ? halfH + 0.52 : -halfH - 0.38,
        0,
      );
    }

    // Elliptical framing ring hugging the 2x3 aperture border cleanly inside the stone frame
    slot.ellipticalOuter.scale.set(halfW * 0.96, halfH * 0.96, 1);
    slot.ellipticalRim.scale.set(halfW * 0.94, halfH * 0.94, 1);

    // Elevated gyroscopic astrolabe rune halos orbiting around the floating apex keystone above the lintel
    const astroR = clamp(halfW + 0.35, 1.15, 2.2);
    for (let a = 0; a < slot.astrolabes.length; a++) {
      const r = astroR * (a === 0 ? 1.0 : 1.18);
      slot.astrolabes[a].group.position.set(0, halfH + 1.62, 0);
      slot.astrolabes[a].group.scale.set(r, r, 1);
    }
  }

  // ==========================================================================
  // Per-Frame Portal Animation & Proximity Resonance
  // ==========================================================================

  private animateSlot(
    slot: PortalSlot,
    time: number,
    px: number,
    py: number,
    pz: number,
  ): void {
    const portal = slot.portal!;
    const pal = paletteOf(portal.kind);
    const w = portal.width;
    const h = portal.height;
    const halfW = w * 0.5;
    const halfH = h * 0.5;

    const dist = Math.hypot(portal.cx - px, portal.cy - py, portal.cz - pz);
    const prox = 1 - smoothstep(0.8, 7.0, dist);
    const breath = 0.5 + 0.5 * Math.sin(time * 2.2 + portal.cx * 0.37);

    // Update veil shader uniforms (strictly finite & clamped)
    slot.veilMainMat.uniforms.uTime.value = time;
    slot.veilMainMat.uniforms.uProximity.value = prox;
    slot.veilEchoMat.uniforms.uTime.value = time * 1.18 + 0.9;
    slot.veilEchoMat.uniforms.uProximity.value = prox;

    // Clamped HDR shimmer (always strictly <= 2.0)
    const glowBoost = 0.86 + 0.12 * breath + 0.12 * prox;
    setScaledRGB(slot.primaryGlowMat.color, pal.primary, glowBoost);
    setScaledRGB(slot.secondaryGlowMat.color, pal.secondary, 0.88 + 0.10 * (1 - breath) + 0.10 * prox);
    setScaledRGB(slot.rimRingMat.color, pal.primary, 0.82 + 0.14 * breath + 0.10 * prox);

    // Hovering apex keystone bob, rotation, and halo precession cleanly above top lintel
    const keySpin = time * (0.95 + prox * 0.85);
    slot.apexKeystoneGroup.position.y = 0.68 + Math.sin(time * 2.4) * 0.085;
    slot.apexKeystoneGroup.rotation.y = keySpin;
    slot.apexHaloMesh.rotation.z = -time * (1.4 + prox * 1.1);
    slot.apexHaloMesh.rotation.x = Math.PI * 0.5 + Math.sin(time * 1.7) * 0.24;

    // Subtle breathing flex on corner gems
    for (let c = 0; c < slot.cornerBrackets.length; c++) {
      const cb = slot.cornerBrackets[c];
      const pulse = 0.92 + 0.16 * Math.sin(time * 3.1 + c * 1.57) + prox * 0.14;
      const rotY = time * (1.2 + prox * 0.8) + c;
      cb.gemFront.scale.setScalar(pulse);
      cb.gemFront.rotation.y = rotY;
      cb.gemBack.scale.setScalar(pulse);
      cb.gemBack.rotation.y = -rotY;
    }

    // 4 Orbiting Sculpted Stone/Rune Corner Talismans floating cleanly outside frame & well above floor
    const orbitTighten = lerp(1.0, 0.78, prox);
    const orbitSpeed = 0.85 + prox * 1.05;
    for (let i = 0; i < slot.talismans.length; i++) {
      const tal = slot.talismans[i];
      const ang = time * orbitSpeed * (i % 2 === 0 ? 1 : -1) + tal.phase;
      const baseX = tal.sx * (halfW + 1.54);
      const baseY = tal.sy > 0 ? halfH + 0.82 : -halfH + 0.44;

      tal.group.position.set(
        baseX + Math.cos(ang) * 0.16 * orbitTighten,
        baseY + Math.sin(ang * 1.35) * 0.14 + Math.sin(time * 1.9 + tal.phase) * 0.06,
        Math.sin(ang) * 0.42 * orbitTighten,
      );

      tal.bodyGroup.rotation.y = time * (1.15 + prox * 1.25) * (i % 2 === 0 ? 1 : -1) + tal.phase;
      tal.bodyGroup.rotation.x = Math.sin(time * 1.4 + tal.phase) * 0.16;
      tal.bodyGroup.rotation.z = Math.cos(time * 1.1 + tal.phase) * 0.14;

      // Counter-rotating glowing rune collar orbiting the obelisk
      tal.collar.rotation.z = -time * (2.1 + prox * 1.6) * (i % 2 === 0 ? 1 : -1);
      tal.collar.rotation.x = Math.PI * 0.42 + Math.sin(time * 1.8 + tal.phase) * 0.28;
      tal.collar.rotation.y = Math.cos(time * 1.3 + tal.phase) * 0.34;
    }

    // 2 Counter-Rotating Tilted Gyroscopic Astrolabe Halo Arcs orbiting above the crown
    for (let a = 0; a < slot.astrolabes.length; a++) {
      const astro = slot.astrolabes[a];
      const spin = time * (0.48 + prox * 0.55) * astro.dir + a * 1.2;
      astro.group.rotation.set(
        astro.tiltX + Math.sin(time * 0.7 + a * 2.1) * 0.08,
        Math.sin(time * 0.55 + a * 1.6) * 0.16,
        astro.tiltZ + spin,
      );
    }

    // 14 Gentle Rising Sculpted Crystal-Shard Portal Motes drifting cleanly proud of both portal faces
    const minY = -halfH * 0.92;
    const maxY = halfH * 1.32;
    const spanY = maxY - minY;
    for (let m = 0; m < slot.motes.length; m++) {
      const mote = slot.motes[m];
      const life = ((time * mote.speed * (1 + prox * 0.45) + mote.phaseOffset) % 1 + 1) % 1;
      const y = minY + life * spanY;
      const helixA = life * Math.PI * 2.0 * mote.orbitFreq + mote.phaseOffset * 6.28318;
      const x = Math.cos(helixA) * (halfW * (0.28 + 0.68 * mote.orbitR));
      const side = m % 2 === 0 ? 1 : -1;
      const z = side * (0.64 + (0.5 + 0.5 * Math.sin(helixA)) * 0.32);

      // Smooth fade-in from sill & fade-out above lintel via scale envelope
      const env = Math.pow(Math.max(0, Math.sin(life * Math.PI)), 0.72);
      const s = mote.baseScale * env * (0.95 + 0.25 * prox);
      mote.mesh.position.set(x, y, z);
      mote.mesh.scale.set(s, s * 1.32, s);
      mote.mesh.rotation.set(
        time * mote.spinSpeed * 0.5,
        time * mote.spinSpeed + mote.phaseOffset * 6.28318,
        Math.sin(helixA) * 0.35,
      );
    }
  }
}
