// Sculpted 3D Floating Obsidian Monolith Obelisk & Rift-Rune Renderer (`MonolithView`):
// Renders monumental levitating dark-fantasy obelisks for Hollow Brimstone Sanctuaries (`dim === 1`)
// and Rift Astral Monolith Arenas (`dim === 2`) using strictly sculpted lofted/beveled/lathe geometry,
// NormalBlending custom GLSL shaders, baked directional + rim + AO vertex shading, and clamped HDR <= 1.8:
//  1. Multi-Segment Fractured Floating Obsidian Obelisk (~14.8 units tall scaled by `obelisk.scale`):
//     - Lower 8-sided fluted obsidian base spire with inverted pointed lower keel hovering above the dais,
//       4 sculpted angular bevel rib plates, and turned bronze/astral-silver girdle collars.
//     - Glowing levitation fracture gap cradling a faceted dark-core energy crystal, counter-spinning
//       inner prism nucleus, 8 inward-curving talon claws, and an equatorial rift-seam ring.
//     - Suspended mid-section faceted obelisk prism framed by 4 splayed curved obsidian crown buttresses
//       and recessed custom-GLSL energy fissure sleeves.
//     - Fractured upper pyramidion capstone & razor apex needle crowned with 4 swept cathedral spires
//       and a hovering star-crystal finial.
//  2. Three Counter-Rotating Beveled Runic Halo Bands:
//     - Outer grand chamfered 16-segment obsidian runic ring tilted ~18 deg (clockwise) with 8 angular
//       rune-vane fins, 8 metallic sigil spikes, and recessed inner HDR energy trim.
//     - Mid counter-rotating chamfered metallic-obsidian halo tilted ~-24 deg (counter-clockwise)
//       with 6 sculpted floating sigil teeth.
//     - Upper oblique crown halo orbiting the fractured capstone with 4 swept cardinal crescent horns.
//  3. Six Orbiting Fractured Obsidian Shards with golden-ratio staggered orbits & axial tumble.
//  4. Tapered Vertical Fracture Pillar Veil & Rotating Horizontal Dais Rune Projection (GLSL, NormalBlending).
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import {
  MONOLITH_SINCE_GEN,
  monolithsInRegion,
  type MonolithObeliskAnchor,
  type MonolithPlacement,
} from '../world/gen/monoliths';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

export const MONOLITH_MAX_HDR = 1.8;
export const MONOLITH_RENDER_DIST = 160;

const MAX_HDR = MONOLITH_MAX_HDR;
const MAX_MONOLITHS = 6;
const SHARDS_PER_MONOLITH = 6;
const QUERY_MOVE_SQ = 20 * 20;
const QUERY_MARGIN = MONOLITH_RENDER_DIST + 28;
const RENDER_DIST_SQ = MONOLITH_RENDER_DIST * MONOLITH_RENDER_DIST;

// Golden-ratio non-repeating angular velocities for the 3 nested runic halos
const HALO_SPEED_OUTER = 0.34;
const HALO_SPEED_MID = -0.55013;
const HALO_SPEED_CROWN = 0.89012;

const HALO_RAD_OUTER = 3.45;
const HALO_RAD_MID = 2.58;
const HALO_RAD_CROWN = 1.68;

// ============================================================================
// 1. Variant Palettes (Strictly NormalBlending, Clamped HDR <= 1.8)
// ============================================================================

type MonolithVariant = MonolithObeliskAnchor['variant'];

interface MonolithPalette {
  obsidianBase: RGB;
  obsidianRim: RGB;
  metalBase: RGB;
  metalRim: RGB;
  coreDeep: RGB;
  veilDeep: RGB;
  primaryGlow: RGB;
  secondaryGlow: RGB;
}

const HOLLOW_BRIMSTONE_PALETTE: MonolithPalette = {
  // Scorched basalt-obsidian, hammered ember-bronze trim, molten crimson-amber fissures
  obsidianBase: [0.075, 0.052, 0.056],
  obsidianRim: [1.15, 0.52, 0.20],
  metalBase: [0.48, 0.28, 0.14],
  metalRim: [1.28, 0.78, 0.34],
  coreDeep: [0.11, 0.022, 0.014],
  veilDeep: [0.09, 0.018, 0.012],
  primaryGlow: [1.68, 0.72, 0.18],
  secondaryGlow: [1.48, 0.28, 0.10],
};

const RIFT_ASTRAL_PALETTE: MonolithPalette = {
  // Deep midnight-obsidian, astral-silver trim, violet-indigo & starlight-cyan rift seams
  obsidianBase: [0.052, 0.058, 0.118],
  obsidianRim: [0.64, 0.56, 1.24],
  metalBase: [0.38, 0.44, 0.58],
  metalRim: [0.88, 1.06, 1.32],
  coreDeep: [0.024, 0.020, 0.096],
  veilDeep: [0.018, 0.024, 0.088],
  primaryGlow: [1.12, 0.42, 1.72],
  secondaryGlow: [0.46, 1.48, 1.72],
};

function paletteForVariant(variant: MonolithVariant): MonolithPalette {
  return variant === 'rift_astral' ? RIFT_ASTRAL_PALETTE : HOLLOW_BRIMSTONE_PALETTE;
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

const FRACTURE_SEAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vLocalPos;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vLocalPos = position;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const FRACTURE_SEAM_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uProximity;
varying vec2 vUv;
varying vec3 vLocalPos;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.55);

  float ang = atan(vLocalPos.z, vLocalPos.x);
  float y = vLocalPos.y;

  // Jagged fractured rift veins crawling upward with counter-phased harmonic shimmer
  float veinWave = sin(ang * 4.0 + y * 2.8 - uTime * 2.15) * 0.5
                 + sin(ang * 8.0 - y * 4.4 + uTime * 1.45) * 0.35
                 + cos(y * 6.2 - uTime * 3.1) * 0.15;
  float crackLine = smoothstep(0.28, 0.88, veinWave * 0.5 + 0.5);
  float fineFilament = pow(max(0.0, 1.0 - abs(sin(ang * 6.0 + y * 5.2 - uTime * 2.6))), 6.0);
  float pulse = 0.78 + 0.22 * sin(uTime * 2.4 + y * 1.4);

  float prox = clamp(uProximity, 0.0, 1.0);
  float energy = clamp(crackLine * 0.58 + fineFilament * 0.72 + fresnel * 0.56, 0.0, 1.0);
  vec3 seamGlow = mix(uPrimaryColor, uSecondaryColor, clamp(fineFilament * 0.75 + fresnel * 0.45, 0.0, 1.0));
  vec3 darkHeart = uCoreColor * (0.55 + 0.35 * (1.0 - fresnel));

  vec3 col = mix(darkHeart, seamGlow * pulse * (0.90 + 0.14 * prox), smoothstep(0.14, 0.92, energy));
  col = min(max(col, vec3(0.0)), vec3(1.8));
  gl_FragColor = vec4(col, 0.96);
}
`;

const PILLAR_VEIL_VERT = /* glsl */ `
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

const PILLAR_VEIL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uProximity;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float h = clamp(vUv.y, 0.0, 1.0);
  float u = vUv.x;

  // Smooth fade at altar dais base and apex, with luminous accent across the levitation gap (h ~ 0.52)
  float botFade = smoothstep(0.0, 0.11, h);
  float topFade = 1.0 - smoothstep(0.74, 1.0, h);
  float gapAccent = exp(-abs(h - 0.52) * 8.5);
  float keelAccent = exp(-abs(h - 0.14) * 10.0);

  // Grazing Fresnel rim fade so edges dissolve smoothly without washing out the obelisk
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.75);
  float edgeEnvelope = smoothstep(0.02, 0.34, ndv);

  // Rising runic flutes & counter-twisting energy ribbons
  float flutes = pow(max(0.0, cos((u * 8.0 + uTime * 0.04) * 6.283185) * 0.5 + 0.5), 4.0);
  float streamA = pow(max(0.0, sin((u * 3.0 + h * 3.2 - uTime * 0.36) * 6.283185) * 0.5 + 0.5), 5.0);
  float streamB = pow(max(0.0, sin((u * 5.0 - h * 4.0 - uTime * 0.24) * 6.283185) * 0.5 + 0.5), 6.0);
  float runeWave = exp(-abs(fract(h * 6.0 - uTime * 0.18) - 0.5) * 26.0) * (0.4 + 0.6 * flutes);

  float pattern = clamp(
    flutes * 0.34 + streamA * 0.52 + streamB * 0.42 + runeWave * 0.68 + gapAccent * 0.48 + keelAccent * 0.32,
    0.0,
    1.0
  );

  float prox = clamp(uProximity, 0.0, 1.0);
  vec3 hiCol = mix(uPrimaryColor, uSecondaryColor, clamp(streamB * 0.68 + gapAccent * 0.42, 0.0, 1.0));
  vec3 darkCore = uCoreColor * (0.45 + 0.35 * flutes);

  float mask = clamp(pattern * 0.70 + fresnel * 0.58, 0.0, 1.0);
  vec3 col = mix(darkCore, hiCol * (0.86 + 0.14 * prox), smoothstep(0.18, 0.88, mask));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = botFade * topFade * edgeEnvelope * (0.10 + 0.30 * fresnel + 0.26 * pattern + 0.16 * gapAccent);
  alpha = clamp(alpha * (0.84 + 0.16 * prox), 0.0, 0.68);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const DAIS_RUNE_VERT = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const DAIS_RUNE_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uProximity;
varying vec2 vUv;

void main() {
  // vUv.x = normalized angle 0..1 around ring, vUv.y = radial 0 (inner) .. 1 (outer)
  float r = clamp(vUv.y, 0.0, 1.0);
  float u = vUv.x;

  // Soft feather at inner and outer disc boundaries
  float rEnv = smoothstep(0.0, 0.12, r) * (1.0 - smoothstep(0.86, 1.0, r));

  // Crisp concentric double ritual circles
  float outerCircle = exp(-abs(r - 0.82) * 34.0);
  float midCircle = exp(-abs(r - 0.56) * 36.0);
  float innerCircle = exp(-abs(r - 0.24) * 30.0);

  // 12 rotating segmented angular glyph notches between inner and outer bands
  float segPhase = fract(u * 12.0 + uTime * 0.05);
  float glyphGate = smoothstep(0.14, 0.26, segPhase) * (1.0 - smoothstep(0.74, 0.86, segPhase));
  float glyphBar = smoothstep(0.32, 0.42, r) * (1.0 - smoothstep(0.70, 0.78, r)) * glyphGate;

  // 4 cardinal diamond pointers pulsing smoothly
  float cardWave = pow(max(0.0, cos((u * 4.0 - uTime * 0.03) * 6.283185)), 12.0);
  float cardinalSpoke = cardWave * smoothstep(0.14, 0.30, r) * (1.0 - smoothstep(0.80, 0.94, r));

  float breathe = 0.80 + 0.20 * sin(uTime * 2.1 + u * 6.283185 * 2.0);
  float prox = clamp(uProximity, 0.0, 1.0);

  float runeLines = clamp(
    outerCircle * 0.95 + midCircle * 0.70 + innerCircle * 0.85 + glyphBar * 0.65 + cardinalSpoke * 0.85,
    0.0,
    1.0
  );

  vec3 accent = mix(uPrimaryColor, uSecondaryColor, clamp(midCircle * 0.65 + cardinalSpoke * 0.55, 0.0, 1.0));
  vec3 col = mix(uCoreColor * 0.65, accent * breathe * (0.88 + 0.14 * prox), smoothstep(0.10, 0.85, runeLines));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = rEnv * (0.08 + 0.74 * runeLines) * (0.82 + 0.18 * prox);
  alpha = clamp(alpha, 0.0, 0.82);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 3. Sculpted Procedural Geometry Builders (Zero Cubic Primitives)
// ============================================================================

/** Converts indexed geometry to non-indexed for razor-sharp faceted normals. */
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

/**
 * Bakes crisp faceted bevel shading strictly capped at <= 1.0 into vertex colors
 * so `material.color * vertexColor` stays strictly within MONOLITH_MAX_HDR.
 */
function bakeCrystalGeo(geo: THREE.BufferGeometry, darkTint: RGB, brightTint: RGB): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;
  const col = new Float32Array(count * 3);

  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.51;

  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const facet = smoothstep(-0.55, 0.88, ndl);
    const rim = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.8) * 0.28;
    const t = clamp(0.16 + 0.72 * facet + rim, 0, 1);
    col[i * 3] = clamp(lerp(darkTint[0], brightTint[0], t), 0, 1.0);
    col[i * 3 + 1] = clamp(lerp(darkTint[1], brightTint[1], t), 0, 1.0);
    col[i * 3 + 2] = clamp(lerp(darkTint[2], brightTint[2], t), 0, 1.0);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Lower sculpted fluted 8-sided obsidian spire with inverted pointed keel & fractured crown shelf. */
function buildLowerObeliskGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.03, rz: 0.03 },
    { y: 0.42, rx: 0.58, rz: 0.58, sideFlare: 0.16, frontCrest: 0.08, backCrest: 0.08 },
    { y: 0.92, rx: 1.18, rz: 1.18, sideFlare: 0.24, frontCrest: 0.15, backCrest: 0.15 },
    { y: 1.55, rx: 1.04, rz: 1.04, sideFlare: 0.18, frontCrest: 0.12, backCrest: 0.12 },
    { y: 2.45, rx: 0.96, rz: 0.96, sideFlare: 0.20, frontCrest: 0.13, backCrest: 0.13 },
    { y: 3.35, rx: 1.14, rz: 1.14, sideFlare: 0.24, frontCrest: 0.16, backCrest: 0.16 },
    { y: 3.92, rx: 1.24, rz: 1.24, sideFlare: 0.28, frontCrest: 0.18, backCrest: 0.18 },
    { y: 4.30, rx: 1.02, rz: 1.02, sideFlare: 0.16, frontCrest: 0.10, backCrest: 0.10 },
    { y: 4.55, rx: 0.72, rz: 0.72, sideFlare: 0.10 },
  ];
  return buildLoftedArmorGeo(rings, 8, base, rim, { aoStrength: 0.28, metallicSpec: 0.32 });
}

/** Suspended mid-section 8-sided faceted obsidian prism hovering above the levitation fracture gap. */
function buildMidObeliskGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.56, rz: 0.56, sideFlare: 0.12 },
    { y: 0.34, rx: 1.08, rz: 1.08, sideFlare: 0.26, frontCrest: 0.16, backCrest: 0.16 },
    { y: 0.95, rx: 1.00, rz: 1.00, sideFlare: 0.22, frontCrest: 0.14, backCrest: 0.14 },
    { y: 1.72, rx: 0.88, rz: 0.88, sideFlare: 0.20, frontCrest: 0.12, backCrest: 0.12 },
    { y: 2.42, rx: 0.96, rz: 0.96, sideFlare: 0.24, frontCrest: 0.14, backCrest: 0.14 },
    { y: 2.86, rx: 0.78, rz: 0.78, sideFlare: 0.16, frontCrest: 0.09, backCrest: 0.09 },
    { y: 3.08, rx: 0.54, rz: 0.54, sideFlare: 0.08 },
  ];
  return buildLoftedArmorGeo(rings, 8, base, rim, { aoStrength: 0.24, metallicSpec: 0.34 });
}

/** Fractured upper capstone pyramidion tapering sharply into a cathedral apex needle. */
function buildCapstoneObeliskGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.32, rz: 0.32, sideFlare: 0.10 },
    { y: 0.32, rx: 0.76, rz: 0.76, sideFlare: 0.26, frontCrest: 0.14, backCrest: 0.14 },
    { y: 0.88, rx: 0.64, rz: 0.64, sideFlare: 0.22, frontCrest: 0.11, backCrest: 0.11 },
    { y: 1.62, rx: 0.42, rz: 0.42, sideFlare: 0.18, frontCrest: 0.08, backCrest: 0.08 },
    { y: 2.34, rx: 0.19, rz: 0.19, sideFlare: 0.12 },
    { y: 2.92, rx: 0.022, rz: 0.022 },
  ];
  return buildLoftedArmorGeo(rings, 6, base, rim, { aoStrength: 0.20, metallicSpec: 0.38 });
}

/** Turned gilded-bronze / astral-silver beveled girdle collar encircling the obelisk shafts. */
function buildGirdleCollarGeo(radius: number, height: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  const h = height * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.88, -h),
    new THREE.Vector2(radius * 1.06, -h * 0.78),
    new THREE.Vector2(radius * 1.15, -h * 0.28),
    new THREE.Vector2(radius * 1.09, 0.0),
    new THREE.Vector2(radius * 1.15, h * 0.28),
    new THREE.Vector2(radius * 1.06, h * 0.78),
    new THREE.Vector2(radius * 0.88, h),
  ];
  const src = new THREE.LatheGeometry(pts, 8);
  return bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.20,
    rimPower: 1.6,
    rimStrength: 0.55,
    metallicSpec: 0.52,
  });
}

/** Sculpted obsidian-and-metal anchor collar grounding the vertical veil at the altar dais. */
function buildDaisAnchorCollarGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(1.02, -0.14),
    new THREE.Vector2(1.56, -0.14),
    new THREE.Vector2(1.74, 0.02),
    new THREE.Vector2(1.58, 0.18),
    new THREE.Vector2(1.22, 0.22),
    new THREE.Vector2(1.08, 0.05),
    new THREE.Vector2(1.02, -0.14),
  ];
  const src = new THREE.LatheGeometry(pts, 12);
  const geo = bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.28,
    rimPower: 1.85,
    rimStrength: 0.24,
    metallicSpec: 0.26,
  });
  // Attenuate horizontal top-face rim washout so the dark obsidian dais collar frames the runes crisply
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const col = geo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < nrm.count; i++) {
    const ny = nrm.getY(i);
    const flatTop = smoothstep(0.60, 0.94, ny);
    if (flatTop > 0.001) {
      const targetR = clamp(base[0] * 1.12 + rim[0] * 0.075, 0, 1.35);
      const targetG = clamp(base[1] * 1.12 + rim[1] * 0.075, 0, 1.35);
      const targetB = clamp(base[2] * 1.12 + rim[2] * 0.075, 0, 1.35);
      const blend = flatTop * 0.82;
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

/** Sculpted faceted obsidian splinter shard for orbiting monolith debris. */
function buildShardGeo(height: number, radX: number, radZ: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -height * 0.52, rx: 0.018, rz: 0.018 },
    { y: -height * 0.20, rx: radX * 0.85, rz: radZ * 0.78, sideFlare: 0.28, frontCrest: radZ * 0.18 },
    { y: height * 0.06, rx: radX, rz: radZ, sideFlare: 0.32, backCrest: radZ * 0.16 },
    { y: height * 0.30, rx: radX * 0.62, rz: radZ * 0.58, sideFlare: 0.22 },
    { y: height * 0.54, rx: 0.015, rz: 0.015 },
  ];
  return buildLoftedArmorGeo(rings, 5, base, rim, { aoStrength: 0.22, metallicSpec: 0.36 });
}

/** Chamfered beveled annular runic halo ring built via ExtrudeGeometry with sharp faceted rims. */
function buildBeveledHaloRingGeo(
  radius: number,
  bandWidth: number,
  depth: number,
  bevel: number,
  curveSegs: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const outerR = radius + bandWidth * 0.5;
  const innerR = Math.max(0.12, radius - bandWidth * 0.5);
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
  // Orient into XZ horizontal plane so halo rings naturally encircle the vertical obelisk
  src.rotateX(Math.PI * 0.5);
  const geo = bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.26,
    rimPower: 2.0,
    rimStrength: 0.14,
    metallicSpec: 0.18,
  });
  // Attenuate horizontal top/bottom-face rim washout (nz === 0 on XZ-rotated flat faces)
  // while keeping crisp beveled-edge and outer-wall rim contrast against glowing inner seams
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const col = geo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < nrm.count; i++) {
    const ny = nrm.getY(i);
    const flatHoriz = smoothstep(0.50, 0.90, Math.abs(ny));
    if (flatHoriz > 0.001) {
      const faceShade = ny >= 0 ? 0.88 : 0.40;
      const targetR = clamp(base[0] * faceShade + rim[0] * 0.032, 0, 1.35);
      const targetG = clamp(base[1] * faceShade + rim[1] * 0.032, 0, 1.35);
      const targetB = clamp(base[2] * faceShade + rim[2] * 0.032, 0, 1.35);
      const blend = flatHoriz * 0.90;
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

/** Closed circular TubeGeometry in the XZ plane for recessed inner HDR halo energy seams. */
function buildHaloSeamTubeGeo(
  radius: number,
  tubeRadius: number,
  tubularSegs: number,
  radialSegs: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const count = Math.max(16, tubularSegs);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, tubularSegs, tubeRadius, radialSegs, true);
}

/** Sculpted floating diamond sigil tooth mounted along the mid counter-rotating runic halo. */
function buildSigilToothGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const src = new THREE.OctahedronGeometry(0.19, 0);
  src.scale(0.62, 1.55, 0.52);
  return bakeSculptedGeo(toFacetedNonIndexed(src), base, rim, {
    aoStrength: 0.16,
    rimStrength: 0.56,
    metallicSpec: 0.54,
  });
}

/** Faceted elongated bipyramid crystal for the levitation fracture core & apex gem. */
function buildFacetedCrystalGeo(radius: number, scaleY: number): THREE.BufferGeometry {
  const src = new THREE.OctahedronGeometry(radius, 0);
  src.scale(0.80, scaleY, 0.80);
  return bakeCrystalGeo(toFacetedNonIndexed(src), [0.30, 0.34, 0.48], [1.0, 1.0, 1.0]);
}

/** Counter-spinning faceted icosahedron inner nucleus inside the fracture core crystal. */
function buildInnerNucleusGeo(radius: number): THREE.BufferGeometry {
  const src = new THREE.IcosahedronGeometry(radius, 0);
  return bakeCrystalGeo(toFacetedNonIndexed(src), [0.22, 0.24, 0.38], [0.96, 0.96, 1.0]);
}

/**
 * Recessed fluted energy seam sleeve seated just proud of the obelisk's chamfer channels,
 * rendered with FRACTURE_SEAM_FRAG so glowing cracks breathe along the obsidian body.
 */
function buildFissureSleeveGeo(
  yMin: number,
  yMax: number,
  rBot: number,
  rMid: number,
  rTop: number,
  flutes: number,
): THREE.BufferGeometry {
  const radialSegs = flutes * 2;
  const heightSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = lerp(yMin, yMax, v);
    const baseR = v < 0.5
      ? lerp(rBot, rMid, v * 2)
      : lerp(rMid, rTop, (v - 0.5) * 2);

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      // Alternating ridge & recess creates crisp inlaid fissure stripes along the 8-sided shaft
      const notch = 1 + 0.08 * Math.cos(theta * flutes);
      const r = baseR * notch;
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

/** Tapered fluted vertical fracture pillar veil linking the altar dais up into the obelisk. */
function buildPillarVeilGeo(): THREE.BufferGeometry {
  const radialSegs = 24;
  const heightSegs = 16;
  const yMin = -6.32;
  const yMax = 7.42;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = lerp(yMin, yMax, v);
    // Graceful architectural taper: wide at dais base, pinches under lower keel, flares at fracture gap, tapers to apex
    let baseR: number;
    if (v < 0.14) {
      baseR = lerp(1.62, 0.72, smoothstep(0, 0.14, v));
    } else if (v < 0.50) {
      baseR = lerp(0.72, 1.38, smoothstep(0.14, 0.50, v));
    } else {
      baseR = lerp(1.38, 0.42, smoothstep(0.50, 1.0, v));
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const flute = 1 + 0.05 * Math.cos(theta * 8);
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

/** Custom horizontal annular disc in XZ plane for the rotating runic dais ground projection. */
function buildDaisRuneDiscGeo(innerR: number, outerR: number, radialSegs = 32): THREE.BufferGeometry {
  const ringSegs = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ir = 0; ir <= ringSegs; ir++) {
    const v = ir / ringSegs;
    const r = lerp(innerR, outerR, v);
    for (let ia = 0; ia <= radialSegs; ia++) {
      const u = ia / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(Math.cos(theta) * r, 0, Math.sin(theta) * r);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let ir = 0; ir < ringSegs; ir++) {
    for (let ia = 0; ia < radialSegs; ia++) {
      const a = ir * stride + ia;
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

// ============================================================================
// 4. Shared Geometry Catalog (Pre-Baked Once in Constructor)
// ============================================================================

interface VariantGeos {
  lowerSpire: THREE.BufferGeometry;
  lowerRibPlate: THREE.BufferGeometry;
  lowerCollarTop: THREE.BufferGeometry;
  lowerCollarKeel: THREE.BufferGeometry;
  midSpire: THREE.BufferGeometry;
  midCollar: THREE.BufferGeometry;
  midButtressHorn: THREE.BufferGeometry;
  midButtressPlate: THREE.BufferGeometry;
  capSpire: THREE.BufferGeometry;
  capFinialHorn: THREE.BufferGeometry;
  coreClawLower: THREE.BufferGeometry;
  coreClawUpper: THREE.BufferGeometry;
  haloOuterBody: THREE.BufferGeometry;
  haloOuterFin: THREE.BufferGeometry;
  haloOuterSpike: THREE.BufferGeometry;
  haloMidBody: THREE.BufferGeometry;
  haloMidTooth: THREE.BufferGeometry;
  haloCrownBody: THREE.BufferGeometry;
  haloCrownHorn: THREE.BufferGeometry;
  shardA: THREE.BufferGeometry;
  shardB: THREE.BufferGeometry;
  daisAnchorCollar: THREE.BufferGeometry;
}

interface SharedGeos {
  lowerSeamSleeve: THREE.BufferGeometry;
  midSeamSleeve: THREE.BufferGeometry;
  coreCrystal: THREE.BufferGeometry;
  coreNucleus: THREE.BufferGeometry;
  coreFissureRing: THREE.BufferGeometry;
  capApexGem: THREE.BufferGeometry;
  haloOuterSeam: THREE.BufferGeometry;
  haloMidSeam: THREE.BufferGeometry;
  haloCrownSeam: THREE.BufferGeometry;
  shardTipGem: THREE.BufferGeometry;
  pillarVeil: THREE.BufferGeometry;
  daisRuneDisc: THREE.BufferGeometry;
  hollow: VariantGeos;
  rift: VariantGeos;
}

// ============================================================================
// 5. Pooled Monolith Slot Types & Zero-Allocation Selection Candidates
// ============================================================================

interface OrbitShardItem {
  group: THREE.Group;
  body: THREE.Mesh;
  tipGem: THREE.Mesh;
  useGeoB: boolean;
  orbitR: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
  incline: number;
  orbitSpeed: number;
  tumbleX: number;
  tumbleY: number;
  phase: number;
}

interface MonolithSlot {
  active: boolean;
  variant: MonolithVariant;
  ax: number;
  ay: number;
  az: number;
  scale: number;
  phaseSeed: number;
  root: THREE.Group;

  // Slot-owned animated materials (strictly NormalBlending, HDR <= 1.8)
  seamShaderMat: THREE.ShaderMaterial;
  veilMat: THREE.ShaderMaterial;
  daisRuneMat: THREE.ShaderMaterial;
  coreNucleusMat: THREE.MeshBasicMaterial;
  primaryTrimMat: THREE.MeshBasicMaterial;
  secondaryTrimMat: THREE.MeshBasicMaterial;

  // Dais & veil anchor assembly
  veilMesh: THREE.Mesh;
  daisRuneMesh: THREE.Mesh;
  daisAnchorCollar: THREE.Mesh;

  // Multi-segment fractured floating obelisk
  lowerGroup: THREE.Group;
  lowerSpire: THREE.Mesh;
  lowerRibs: THREE.Mesh[];
  lowerCollarTop: THREE.Mesh;
  lowerCollarKeel: THREE.Mesh;
  lowerSeamSleeve: THREE.Mesh;

  coreGroup: THREE.Group;
  coreCrystal: THREE.Mesh;
  coreNucleus: THREE.Mesh;
  coreFissureRing: THREE.Mesh;
  coreClawsLower: THREE.Mesh[];
  coreClawsUpper: THREE.Mesh[];

  midGroup: THREE.Group;
  midSpire: THREE.Mesh;
  midCollar: THREE.Mesh;
  midSeamSleeve: THREE.Mesh;
  midButtressHorns: THREE.Mesh[];
  midButtressPlates: THREE.Mesh[];

  capGroup: THREE.Group;
  capSpire: THREE.Mesh;
  capFinialHorns: THREE.Mesh[];
  capApexGem: THREE.Mesh;

  // 3 Counter-rotating beveled runic halo bands
  haloOuterGroup: THREE.Group;
  haloOuterBody: THREE.Mesh;
  haloOuterSeam: THREE.Mesh;
  haloOuterFins: THREE.Mesh[];
  haloOuterSpikes: THREE.Mesh[];

  haloMidGroup: THREE.Group;
  haloMidBody: THREE.Mesh;
  haloMidSeam: THREE.Mesh;
  haloMidTeeth: THREE.Mesh[];

  haloCrownGroup: THREE.Group;
  haloCrownBody: THREE.Mesh;
  haloCrownSeam: THREE.Mesh;
  haloCrownHorns: THREE.Mesh[];

  // 6 Orbiting fractured obsidian shards
  shards: OrbitShardItem[];
}

interface MonolithCandidate {
  x: number;
  y: number;
  z: number;
  scale: number;
  variant: MonolithVariant;
  distSq: number;
}

// ============================================================================
// 6. MonolithView
// ============================================================================

export class MonolithView {
  readonly group: THREE.Group;

  private scene: THREE.Scene;
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];
  private sculptedMat: THREE.MeshBasicMaterial;
  private geos: SharedGeos;

  private slots: MonolithSlot[] = [];
  private activeTotal = 0;
  private animTime = 0;

  // Region query cache (re-queries only when player moves > 20 blocks or seed/gen/dim changes)
  private cachedPlacements: MonolithPlacement[] = [];
  private hasCachedRegion = false;
  private lastSeed = NaN;
  private lastGen = NaN;
  private lastQueryX = NaN;
  private lastQueryZ = NaN;
  private lastDim = -999;

  // Pre-allocated scratch selection buffers (zero per-frame allocations)
  private picked: MonolithCandidate[] = [];
  private slotMatched: Uint8Array = new Uint8Array(MAX_MONOLITHS);
  private candMatched: Uint8Array = new Uint8Array(MAX_MONOLITHS);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.group.frustumCulled = false;

    this.sculptedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.geos = this.buildSharedGeos();

    for (let i = 0; i < MAX_MONOLITHS; i++) {
      this.picked.push({
        x: 0,
        y: 0,
        z: 0,
        scale: 1,
        variant: 'hollow_brimstone',
        distSq: Infinity,
      });
      const slot = this.createMonolithSlot(i);
      this.group.add(slot.root);
      this.slots.push(slot);
    }

    this.scene.add(this.group);
  }

  get activeCount(): number {
    return this.activeTotal;
  }

  update(
    dt: number,
    time: number,
    seed: number,
    px: number,
    py: number,
    pz: number,
    dim: number,
    gen?: number,
  ): void {
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const t = Number.isFinite(time) ? time : this.animTime + safeDt;
    this.animTime = t;

    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;
    const effectiveGen = gen ?? MONOLITH_SINCE_GEN;

    if ((dim !== 1 && dim !== 2) || effectiveGen < MONOLITH_SINCE_GEN) {
      if (this.activeTotal > 0 || this.group.visible || this.lastDim === 1 || this.lastDim === 2) {
        this.deactivateAllSlots();
      }
      this.group.visible = false;
      this.lastDim = dim;
      return;
    }

    const dx = safePx - this.lastQueryX;
    const dz = safePz - this.lastQueryZ;
    const movedSq = dx * dx + dz * dz;

    const shouldRequery =
      !this.hasCachedRegion ||
      this.lastDim !== dim ||
      seed !== this.lastSeed ||
      effectiveGen !== this.lastGen ||
      Number.isNaN(this.lastQueryX) ||
      movedSq > QUERY_MOVE_SQ;

    if (shouldRequery) {
      this.hasCachedRegion = true;
      this.lastDim = dim;
      this.lastSeed = seed;
      this.lastGen = effectiveGen;
      this.lastQueryX = safePx;
      this.lastQueryZ = safePz;

      const cx0 = Math.floor((safePx - QUERY_MARGIN) / 16);
      const cz0 = Math.floor((safePz - QUERY_MARGIN) / 16);
      const cx1 = Math.floor((safePx + QUERY_MARGIN) / 16);
      const cz1 = Math.floor((safePz + QUERY_MARGIN) / 16);
      this.cachedPlacements = monolithsInRegion(seed, dim, cx0, cz0, cx1, cz1, effectiveGen);
    }

    this.syncPlacements(this.cachedPlacements, safePx, safePy, safePz, dim);
  }

  /** Direct placement sync for isolated tests & visual inspection. */
  syncPlacements(
    placements: readonly MonolithPlacement[],
    px: number,
    py: number,
    pz: number,
    dim: number,
  ): void {
    if (dim !== 1 && dim !== 2) {
      this.deactivateAllSlots();
      this.group.visible = false;
      return;
    }

    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;

    // 1. Allocation-free top-K nearest monolith selection within MONOLITH_RENDER_DIST
    let candCount = 0;
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      if (p.dim !== dim) continue;
      const ob = p.obelisk;
      if (!ob) continue;
      const dx = ob.x - safePx;
      const dz = ob.z - safePz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= RENDER_DIST_SQ) {
        candCount = this.insertCandidate(candCount, ob, dSq);
      }
    }

    // 2. Reconcile pooled slots in-place without heap allocations
    this.reconcileSlots(candCount);
    this.group.visible = this.activeTotal > 0;

    // 3. Animate active monoliths smoothly
    const t = this.animTime;
    for (let i = 0; i < MAX_MONOLITHS; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      this.animateMonolithSlot(slot, t, safePx, safePy, safePz);
    }
  }

  clear(): void {
    this.deactivateAllSlots();
    this.group.visible = false;
    this.cachedPlacements = [];
    this.hasCachedRegion = false;
    this.lastSeed = NaN;
    this.lastGen = NaN;
    this.lastQueryX = NaN;
    this.lastQueryZ = NaN;
    this.lastDim = -999;
  }

  dispose(): void {
    this.clear();
    this.scene.remove(this.group);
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
  // Internal Resource Tracking & Shared Sculpted Geometry Construction
  // ==========================================================================

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMats.push(mat);
    return mat;
  }

  private buildVariantGeos(pal: MonolithPalette): VariantGeos {
    return {
      lowerSpire: this.trackGeo(buildLowerObeliskGeo(pal.obsidianBase, pal.obsidianRim)),
      lowerRibPlate: this.trackGeo(
        buildCurvedPlateGeo(0.76, 3.10, 0.24, 0.14, pal.obsidianBase, pal.obsidianRim, {
          taperBot: 0.58,
          flareOut: 0.16,
          notchBot: 0.22,
        }),
      ),
      lowerCollarTop: this.trackGeo(buildGirdleCollarGeo(1.18, 0.44, pal.metalBase, pal.metalRim)),
      lowerCollarKeel: this.trackGeo(buildGirdleCollarGeo(0.94, 0.30, pal.metalBase, pal.metalRim)),
      midSpire: this.trackGeo(buildMidObeliskGeo(pal.obsidianBase, pal.obsidianRim)),
      midCollar: this.trackGeo(buildGirdleCollarGeo(0.98, 0.36, pal.metalBase, pal.metalRim)),
      midButtressHorn: this.trackGeo(
        buildCurvedHornGeo(2.55, 0.24, 0.58, 0.16, 0.18, 8, 6, pal.obsidianBase, pal.obsidianRim),
      ),
      midButtressPlate: this.trackGeo(
        buildCurvedPlateGeo(0.72, 1.85, 0.22, 0.11, pal.metalBase, pal.metalRim, {
          taperBot: 0.52,
          flareOut: 0.24,
          notchBot: 0.18,
        }),
      ),
      capSpire: this.trackGeo(buildCapstoneObeliskGeo(pal.obsidianBase, pal.obsidianRim)),
      capFinialHorn: this.trackGeo(
        buildCurvedHornGeo(1.65, 0.14, 0.34, 0.10, 0.10, 7, 5, pal.metalBase, pal.metalRim),
      ),
      coreClawLower: this.trackGeo(
        buildCurvedHornGeo(1.22, 0.125, -0.30, 0.08, 0.05, 7, 6, pal.obsidianBase, pal.obsidianRim),
      ),
      coreClawUpper: this.trackGeo(
        buildCurvedHornGeo(1.06, 0.105, -0.26, 0.06, 0.04, 7, 5, pal.metalBase, pal.metalRim),
      ),
      haloOuterBody: this.trackGeo(
        buildBeveledHaloRingGeo(HALO_RAD_OUTER, 0.42, 0.14, 0.055, 16, pal.obsidianBase, pal.obsidianRim),
      ),
      haloOuterFin: this.trackGeo(
        buildCurvedPlateGeo(0.56, 0.46, 0.12, 0.056, pal.metalBase, pal.metalRim, {
          taperBot: 0.46,
          flareOut: 0.24,
          notchBot: 0.08,
        }),
      ),
      haloOuterSpike: this.trackGeo(
        buildCurvedHornGeo(0.86, 0.085, 0.14, 0.04, 0.05, 6, 5, pal.metalBase, pal.metalRim),
      ),
      haloMidBody: this.trackGeo(
        buildBeveledHaloRingGeo(HALO_RAD_MID, 0.30, 0.11, 0.044, 12, pal.metalBase, pal.metalRim),
      ),
      haloMidTooth: this.trackGeo(buildSigilToothGeo(pal.metalBase, pal.metalRim)),
      haloCrownBody: this.trackGeo(
        buildBeveledHaloRingGeo(HALO_RAD_CROWN, 0.24, 0.095, 0.036, 12, pal.obsidianBase, pal.obsidianRim),
      ),
      haloCrownHorn: this.trackGeo(
        buildCurvedHornGeo(1.08, 0.095, 0.24, 0.08, 0.06, 7, 5, pal.metalBase, pal.metalRim),
      ),
      shardA: this.trackGeo(buildShardGeo(1.55, 0.26, 0.20, pal.obsidianBase, pal.obsidianRim)),
      shardB: this.trackGeo(buildShardGeo(1.18, 0.22, 0.17, pal.obsidianBase, pal.obsidianRim)),
      daisAnchorCollar: this.trackGeo(buildDaisAnchorCollarGeo(pal.obsidianBase, pal.obsidianRim)),
    };
  }

  private buildSharedGeos(): SharedGeos {
    return {
      lowerSeamSleeve: this.trackGeo(buildFissureSleeveGeo(0.65, 4.35, 1.05, 1.01, 1.18, 8)),
      midSeamSleeve: this.trackGeo(buildFissureSleeveGeo(0.24, 2.86, 1.02, 0.90, 0.88, 8)),
      coreCrystal: this.trackGeo(buildFacetedCrystalGeo(0.58, 1.56)),
      coreNucleus: this.trackGeo(buildInnerNucleusGeo(0.30)),
      coreFissureRing: this.trackGeo(buildHaloSeamTubeGeo(1.06, 0.036, 32, 6)),
      capApexGem: this.trackGeo(buildFacetedCrystalGeo(0.22, 1.65)),
      haloOuterSeam: this.trackGeo(buildHaloSeamTubeGeo(HALO_RAD_OUTER - 0.22, 0.036, 40, 6)),
      haloMidSeam: this.trackGeo(buildHaloSeamTubeGeo(HALO_RAD_MID - 0.16, 0.030, 32, 6)),
      haloCrownSeam: this.trackGeo(buildHaloSeamTubeGeo(HALO_RAD_CROWN - 0.13, 0.025, 28, 6)),
      shardTipGem: this.trackGeo(buildFacetedCrystalGeo(0.11, 1.45)),
      pillarVeil: this.trackGeo(buildPillarVeilGeo()),
      daisRuneDisc: this.trackGeo(buildDaisRuneDiscGeo(0.85, 3.75, 32)),
      hollow: this.buildVariantGeos(HOLLOW_BRIMSTONE_PALETTE),
      rift: this.buildVariantGeos(RIFT_ASTRAL_PALETTE),
    };
  }

  // ==========================================================================
  // Pooled Monolith Slot Construction
  // ==========================================================================

  private createMonolithSlot(slotIdx: number): MonolithSlot {
    const root = new THREE.Group();
    root.visible = false;
    root.frustumCulled = false;

    const pal = HOLLOW_BRIMSTONE_PALETTE;
    const vg = this.geos.hollow;

    // 1. Slot-owned materials (strictly NormalBlending, clamped HDR <= 1.8)
    const seamShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: FRACTURE_SEAM_VERT,
        fragmentShader: FRACTURE_SEAM_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(pal.coreDeep, 1.0, 1.72) },
          uPrimaryColor: { value: makeClampedColor(pal.primaryGlow, 0.96, 1.75) },
          uSecondaryColor: { value: makeClampedColor(pal.secondaryGlow, 0.96, 1.75) },
          uTime: { value: 0 },
          uProximity: { value: 0 },
        },
        transparent: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const veilMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PILLAR_VEIL_VERT,
        fragmentShader: PILLAR_VEIL_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(pal.veilDeep, 1.0, 1.70) },
          uPrimaryColor: { value: makeClampedColor(pal.primaryGlow, 0.92, 1.70) },
          uSecondaryColor: { value: makeClampedColor(pal.secondaryGlow, 0.92, 1.70) },
          uTime: { value: 0 },
          uProximity: { value: 0 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const daisRuneMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: DAIS_RUNE_VERT,
        fragmentShader: DAIS_RUNE_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(pal.veilDeep, 1.0, 1.70) },
          uPrimaryColor: { value: makeClampedColor(pal.primaryGlow, 0.95, 1.74) },
          uSecondaryColor: { value: makeClampedColor(pal.secondaryGlow, 0.95, 1.74) },
          uTime: { value: 0 },
          uProximity: { value: 0 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const coreNucleusMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.secondaryGlow, 0.96, 1.74),
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const primaryTrimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.primaryGlow, 0.96, 1.76),
        transparent: true,
        opacity: 0.94,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const secondaryTrimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(pal.secondaryGlow, 0.95, 1.74),
        transparent: true,
        opacity: 0.92,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    // 2. Subtle Vertical Fracture Pillar Veil & Dais Rune Projection
    const veilMesh = new THREE.Mesh(this.geos.pillarVeil, veilMat);
    veilMesh.frustumCulled = false;
    veilMesh.renderOrder = 10;
    root.add(veilMesh);

    const daisRuneMesh = new THREE.Mesh(this.geos.daisRuneDisc, daisRuneMat);
    daisRuneMesh.position.y = -7.38;
    daisRuneMesh.frustumCulled = false;
    daisRuneMesh.renderOrder = 8;
    root.add(daisRuneMesh);

    const daisAnchorCollar = new THREE.Mesh(vg.daisAnchorCollar, this.sculptedMat);
    daisAnchorCollar.position.y = -7.24;
    daisAnchorCollar.frustumCulled = false;
    root.add(daisAnchorCollar);

    // 3. Lower Sculpted Base Spire (hovers cleanly above the altar dais: local y = -5.15 .. -0.60)
    const lowerGroup = new THREE.Group();
    lowerGroup.position.y = -5.15;
    lowerGroup.frustumCulled = false;
    root.add(lowerGroup);

    const lowerSpire = new THREE.Mesh(vg.lowerSpire, this.sculptedMat);
    lowerSpire.frustumCulled = false;

    const lowerCollarTop = new THREE.Mesh(vg.lowerCollarTop, this.sculptedMat);
    lowerCollarTop.position.y = 3.74;
    lowerCollarTop.frustumCulled = false;

    const lowerCollarKeel = new THREE.Mesh(vg.lowerCollarKeel, this.sculptedMat);
    lowerCollarKeel.position.y = 0.92;
    lowerCollarKeel.frustumCulled = false;

    const lowerSeamSleeve = new THREE.Mesh(this.geos.lowerSeamSleeve, seamShaderMat);
    lowerSeamSleeve.frustumCulled = false;
    lowerSeamSleeve.renderOrder = 5;

    lowerGroup.add(lowerSpire, lowerCollarTop, lowerCollarKeel, lowerSeamSleeve);

    const lowerRibs: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rib = new THREE.Mesh(vg.lowerRibPlate, this.sculptedMat);
      rib.position.set(ca * 0.98, 3.85, sa * 0.98);
      rib.rotation.set(0, -a + Math.PI * 0.5, 0);
      rib.frustumCulled = false;
      lowerRibs.push(rib);
      lowerGroup.add(rib);
    }

    // 4. Levitation Fracture Gap & Dark-Core Energy Crystal (centered at local y = 0.35 around obelisk.y)
    const coreGroup = new THREE.Group();
    coreGroup.position.y = 0.35;
    coreGroup.frustumCulled = false;
    root.add(coreGroup);

    const coreCrystal = new THREE.Mesh(this.geos.coreCrystal, seamShaderMat);
    coreCrystal.frustumCulled = false;
    coreCrystal.renderOrder = 7;

    const coreNucleus = new THREE.Mesh(this.geos.coreNucleus, coreNucleusMat);
    coreNucleus.frustumCulled = false;
    coreNucleus.renderOrder = 6;

    const coreFissureRing = new THREE.Mesh(this.geos.coreFissureRing, primaryTrimMat);
    coreFissureRing.frustumCulled = false;
    coreFissureRing.renderOrder = 7;

    coreGroup.add(coreCrystal, coreNucleus, coreFissureRing);

    const coreClawsLower: THREE.Mesh[] = [];
    const coreClawsUpper: THREE.Mesh[] = [];
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const clawL = new THREE.Mesh(vg.coreClawLower, this.sculptedMat);
      clawL.position.set(ca * 0.78, -0.82, sa * 0.78);
      clawL.rotation.order = 'YXZ';
      clawL.rotation.set(0, -a, -0.18);
      clawL.frustumCulled = false;
      coreClawsLower.push(clawL);
      coreGroup.add(clawL);

      const clawU = new THREE.Mesh(vg.coreClawUpper, this.sculptedMat);
      clawU.position.set(ca * 0.72, 0.84, sa * 0.72);
      clawU.rotation.order = 'YXZ';
      clawU.rotation.set(Math.PI, -a + Math.PI * 0.25, -0.18);
      clawU.frustumCulled = false;
      coreClawsUpper.push(clawU);
      coreGroup.add(clawU);
    }

    // 5. Suspended Mid-Section Obelisk Prism & 4 Splayed Crown Buttresses (local y = 1.35 .. 4.43)
    const midGroup = new THREE.Group();
    midGroup.position.y = 1.35;
    midGroup.frustumCulled = false;
    root.add(midGroup);

    const midSpire = new THREE.Mesh(vg.midSpire, this.sculptedMat);
    midSpire.frustumCulled = false;

    const midCollar = new THREE.Mesh(vg.midCollar, this.sculptedMat);
    midCollar.position.y = 1.65;
    midCollar.frustumCulled = false;

    const midSeamSleeve = new THREE.Mesh(this.geos.midSeamSleeve, seamShaderMat);
    midSeamSleeve.frustumCulled = false;
    midSeamSleeve.renderOrder = 5;

    midGroup.add(midSpire, midCollar, midSeamSleeve);

    const midButtressHorns: THREE.Mesh[] = [];
    const midButtressPlates: THREE.Mesh[] = [];
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      // Splayed obsidian buttress horn arcing dramatically around the floating fracture gap
      const horn = new THREE.Mesh(vg.midButtressHorn, this.sculptedMat);
      horn.position.set(ca * 1.02, 0.52, sa * 1.02);
      horn.rotation.order = 'YXZ';
      horn.rotation.set(0, -a, -0.34);
      horn.frustumCulled = false;
      midButtressHorns.push(horn);
      midGroup.add(horn);

      const plate = new THREE.Mesh(vg.midButtressPlate, this.sculptedMat);
      plate.position.set(ca * 0.96, 2.28, sa * 0.96);
      plate.rotation.set(0, -a + Math.PI * 0.5, 0);
      plate.frustumCulled = false;
      midButtressPlates.push(plate);
      midGroup.add(plate);
    }

    // 6. Fractured Upper Capstone & Apex Needle (local y = 4.90 .. 7.82)
    const capGroup = new THREE.Group();
    capGroup.position.y = 4.90;
    capGroup.frustumCulled = false;
    root.add(capGroup);

    const capSpire = new THREE.Mesh(vg.capSpire, this.sculptedMat);
    capSpire.frustumCulled = false;

    const capApexGem = new THREE.Mesh(this.geos.capApexGem, coreNucleusMat);
    capApexGem.position.y = -0.22;
    capApexGem.frustumCulled = false;
    capApexGem.renderOrder = 7;

    capGroup.add(capSpire, capApexGem);

    const capFinialHorns: THREE.Mesh[] = [];
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + Math.PI * 0.25;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const horn = new THREE.Mesh(vg.capFinialHorn, this.sculptedMat);
      horn.position.set(ca * 0.62, 0.36, sa * 0.62);
      horn.rotation.order = 'YXZ';
      horn.rotation.set(0, -a, -0.26);
      horn.frustumCulled = false;
      capFinialHorns.push(horn);
      capGroup.add(horn);
    }

    // 7. Three Counter-Rotating Beveled Runic Halo Bands
    // (a) Outer grand beveled obsidian runic ring (tilted ~18 deg, clockwise)
    const haloOuterGroup = new THREE.Group();
    haloOuterGroup.position.y = 0.35;
    haloOuterGroup.frustumCulled = false;
    root.add(haloOuterGroup);

    const haloOuterBody = new THREE.Mesh(vg.haloOuterBody, this.sculptedMat);
    haloOuterBody.frustumCulled = false;

    const haloOuterSeam = new THREE.Mesh(this.geos.haloOuterSeam, primaryTrimMat);
    haloOuterSeam.frustumCulled = false;
    haloOuterSeam.renderOrder = 7;
    haloOuterGroup.add(haloOuterBody, haloOuterSeam);

    const haloOuterFins: THREE.Mesh[] = [];
    const haloOuterSpikes: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const fin = new THREE.Mesh(vg.haloOuterFin, this.sculptedMat);
      fin.position.set(ca * (HALO_RAD_OUTER + 0.16), 0.20, sa * (HALO_RAD_OUTER + 0.16));
      fin.rotation.set(0, -a + Math.PI * 0.5, 0);
      fin.frustumCulled = false;
      haloOuterFins.push(fin);
      haloOuterGroup.add(fin);

      const spike = new THREE.Mesh(vg.haloOuterSpike, this.sculptedMat);
      spike.position.set(ca * (HALO_RAD_OUTER + 0.10), 0.04, sa * (HALO_RAD_OUTER + 0.10));
      spike.rotation.order = 'YXZ';
      spike.rotation.set(0, -a, -0.95);
      spike.frustumCulled = false;
      haloOuterSpikes.push(spike);
      haloOuterGroup.add(spike);
    }

    // (b) Mid counter-rotating beveled runic halo band (tilted ~-24 deg, counter-clockwise)
    const haloMidGroup = new THREE.Group();
    haloMidGroup.position.y = 0.35;
    haloMidGroup.frustumCulled = false;
    root.add(haloMidGroup);

    const haloMidBody = new THREE.Mesh(vg.haloMidBody, this.sculptedMat);
    haloMidBody.frustumCulled = false;

    const haloMidSeam = new THREE.Mesh(this.geos.haloMidSeam, secondaryTrimMat);
    haloMidSeam.frustumCulled = false;
    haloMidSeam.renderOrder = 7;
    haloMidGroup.add(haloMidBody, haloMidSeam);

    const haloMidTeeth: THREE.Mesh[] = [];
    for (let tIdx = 0; tIdx < 6; tIdx++) {
      const a = (tIdx / 6) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tooth = new THREE.Mesh(vg.haloMidTooth, this.sculptedMat);
      tooth.position.set(ca * (HALO_RAD_MID + 0.18), 0.04, sa * (HALO_RAD_MID + 0.18));
      tooth.rotation.set(0, -a, 0.32);
      tooth.frustumCulled = false;
      haloMidTeeth.push(tooth);
      haloMidGroup.add(tooth);
    }

    // (c) Upper crown halo orbiting the fractured capstone at an oblique angle
    const haloCrownGroup = new THREE.Group();
    haloCrownGroup.position.y = 4.82;
    haloCrownGroup.frustumCulled = false;
    root.add(haloCrownGroup);

    const haloCrownBody = new THREE.Mesh(vg.haloCrownBody, this.sculptedMat);
    haloCrownBody.frustumCulled = false;

    const haloCrownSeam = new THREE.Mesh(this.geos.haloCrownSeam, primaryTrimMat);
    haloCrownSeam.frustumCulled = false;
    haloCrownSeam.renderOrder = 7;
    haloCrownGroup.add(haloCrownBody, haloCrownSeam);

    const haloCrownHorns: THREE.Mesh[] = [];
    for (let ch = 0; ch < 4; ch++) {
      const a = (ch / 4) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const horn = new THREE.Mesh(vg.haloCrownHorn, this.sculptedMat);
      horn.position.set(ca * (HALO_RAD_CROWN + 0.08), 0.04, sa * (HALO_RAD_CROWN + 0.08));
      horn.rotation.order = 'YXZ';
      horn.rotation.set(0, -a, -0.32);
      horn.frustumCulled = false;
      haloCrownHorns.push(horn);
      haloCrownGroup.add(horn);
    }

    // 8. Six Orbiting Fractured Obsidian Shards (staggered radii, heights, inclinations & phase)
    const shards: OrbitShardItem[] = [];
    for (let s = 0; s < SHARDS_PER_MONOLITH; s++) {
      const sg = new THREE.Group();
      sg.frustumCulled = false;
      const useGeoB = s % 2 === 1;

      const body = new THREE.Mesh(useGeoB ? vg.shardB : vg.shardA, this.sculptedMat);
      body.frustumCulled = false;

      const tipGem = new THREE.Mesh(
        this.geos.shardTipGem,
        s % 2 === 0 ? primaryTrimMat : secondaryTrimMat,
      );
      tipGem.position.y = useGeoB ? -0.44 : -0.60;
      tipGem.frustumCulled = false;
      tipGem.renderOrder = 7;

      sg.add(body, tipGem);
      root.add(sg);

      const h0 = hash01(s * 19 + slotIdx * 11, 37, 53, 7919);
      const h1 = hash01(s * 29 + slotIdx * 17, 71, 97, 15485);
      const dir = s % 2 === 0 ? 1 : -1;

      shards.push({
        group: sg,
        body,
        tipGem,
        useGeoB,
        orbitR: 2.35 + (s % 3) * 0.88 + h0 * 0.32,
        baseY: -3.2 + (s / (SHARDS_PER_MONOLITH - 1)) * 7.6 + (h1 - 0.5) * 0.65,
        bobAmp: 0.24 + h0 * 0.20,
        bobFreq: 1.05 + h1 * 0.65,
        incline: (s % 2 === 0 ? 1 : -1) * (0.28 + h0 * 0.32),
        orbitSpeed: dir * (0.26 + h1 * 0.22),
        tumbleX: (h0 - 0.5) * 0.55,
        tumbleY: dir * (0.65 + h1 * 0.55),
        phase: (s / SHARDS_PER_MONOLITH) * Math.PI * 2 + slotIdx * 0.618,
      });
    }

    return {
      active: false,
      variant: 'hollow_brimstone',
      ax: 0,
      ay: 0,
      az: 0,
      scale: 1,
      phaseSeed: slotIdx * 1.618034,
      root,
      seamShaderMat,
      veilMat,
      daisRuneMat,
      coreNucleusMat,
      primaryTrimMat,
      secondaryTrimMat,
      veilMesh,
      daisRuneMesh,
      daisAnchorCollar,
      lowerGroup,
      lowerSpire,
      lowerRibs,
      lowerCollarTop,
      lowerCollarKeel,
      lowerSeamSleeve,
      coreGroup,
      coreCrystal,
      coreNucleus,
      coreFissureRing,
      coreClawsLower,
      coreClawsUpper,
      midGroup,
      midSpire,
      midCollar,
      midSeamSleeve,
      midButtressHorns,
      midButtressPlates,
      capGroup,
      capSpire,
      capFinialHorns,
      capApexGem,
      haloOuterGroup,
      haloOuterBody,
      haloOuterSeam,
      haloOuterFins,
      haloOuterSpikes,
      haloMidGroup,
      haloMidBody,
      haloMidSeam,
      haloMidTeeth,
      haloCrownGroup,
      haloCrownBody,
      haloCrownSeam,
      haloCrownHorns,
      shards,
    };
  }

  // ==========================================================================
  // Allocation-Free Candidate Selection & Slot Reconciliation
  // ==========================================================================

  private insertCandidate(count: number, ob: MonolithObeliskAnchor, distSq: number): number {
    if (count === MAX_MONOLITHS && distSq >= this.picked[MAX_MONOLITHS - 1].distSq) {
      return count;
    }
    const nextCount = count < MAX_MONOLITHS ? count + 1 : MAX_MONOLITHS;
    let pos = nextCount - 1;
    while (pos > 0 && distSq < this.picked[pos - 1].distSq) {
      const dst = this.picked[pos];
      const src = this.picked[pos - 1];
      dst.x = src.x;
      dst.y = src.y;
      dst.z = src.z;
      dst.scale = src.scale;
      dst.variant = src.variant;
      dst.distSq = src.distSq;
      pos--;
    }
    const slot = this.picked[pos];
    slot.x = ob.x;
    slot.y = ob.y;
    slot.z = ob.z;
    slot.scale = ob.scale;
    slot.variant = ob.variant;
    slot.distSq = distSq;
    return nextCount;
  }

  private reconcileSlots(candCount: number): void {
    this.slotMatched.fill(0);
    this.candMatched.fill(0);

    // 1. Keep already-bound slots whose anchor matches exactly
    for (let s = 0; s < MAX_MONOLITHS; s++) {
      const slot = this.slots[s];
      if (!slot.active) continue;
      for (let c = 0; c < candCount; c++) {
        if (this.candMatched[c]) continue;
        const cand = this.picked[c];
        if (
          slot.ax === cand.x &&
          slot.ay === cand.y &&
          slot.az === cand.z &&
          slot.variant === cand.variant &&
          slot.scale === cand.scale
        ) {
          this.slotMatched[s] = 1;
          this.candMatched[c] = 1;
          break;
        }
      }
    }

    // 2. Release unmatched slots
    for (let s = 0; s < MAX_MONOLITHS; s++) {
      if (this.slotMatched[s]) continue;
      const slot = this.slots[s];
      if (slot.active) {
        slot.active = false;
        slot.root.visible = false;
      }
    }

    // 3. Bind newly entered monoliths into free slots
    let searchSlot = 0;
    for (let c = 0; c < candCount; c++) {
      if (this.candMatched[c]) continue;
      while (searchSlot < MAX_MONOLITHS && this.slots[searchSlot].active) {
        searchSlot++;
      }
      if (searchSlot >= MAX_MONOLITHS) break;
      this.bindMonolithSlot(this.slots[searchSlot], this.picked[c]);
      searchSlot++;
    }

    this.activeTotal = candCount;
  }

  private deactivateAllSlots(): void {
    for (let i = 0; i < MAX_MONOLITHS; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.root.visible = false;
    }
    this.activeTotal = 0;
  }

  private bindMonolithSlot(slot: MonolithSlot, cand: MonolithCandidate): void {
    slot.active = true;
    slot.ax = cand.x;
    slot.ay = cand.y;
    slot.az = cand.z;
    slot.scale = Math.max(0.25, cand.scale);
    slot.phaseSeed = ((cand.x * 0.13 + cand.z * 0.19) % 6.283185 + 6.283185) % 6.283185;
    slot.root.visible = true;
    slot.root.position.set(cand.x, cand.y, cand.z);
    slot.root.scale.setScalar(slot.scale);

    // Seat dais rune ring, anchor collar, and vertical veil base cleanly onto each variant's stepped dais
    // (hollow_brimstone: obelisk.y = dais+10.5 at scale 1.0 -> +0.12 above step 2 y=3.0;
    //  rift_astral: obelisk.y = dais+11.5 at scale 1.32 -> preserves crisp +0.12 grounding at y=3.12)
    if (cand.variant === 'hollow_brimstone') {
      slot.daisRuneMesh.position.y = -7.38;
      slot.daisAnchorCollar.position.y = -7.24;
      slot.veilMesh.position.y = -0.55;
      slot.veilMesh.scale.set(1, 1.074, 1);
    } else {
      slot.daisRuneMesh.position.y = -6.35;
      slot.daisAnchorCollar.position.y = -6.22;
      slot.veilMesh.position.y = 0;
      slot.veilMesh.scale.set(1, 1, 1);
    }

    // Swap pre-baked sculpted geometries when switching between Hollow & Rift variants
    if (slot.variant !== cand.variant) {
      slot.variant = cand.variant;
      const vg = cand.variant === 'rift_astral' ? this.geos.rift : this.geos.hollow;

      slot.daisAnchorCollar.geometry = vg.daisAnchorCollar;
      slot.lowerSpire.geometry = vg.lowerSpire;
      slot.lowerCollarTop.geometry = vg.lowerCollarTop;
      slot.lowerCollarKeel.geometry = vg.lowerCollarKeel;
      for (let k = 0; k < slot.lowerRibs.length; k++) {
        slot.lowerRibs[k].geometry = vg.lowerRibPlate;
      }

      for (let c = 0; c < slot.coreClawsLower.length; c++) {
        slot.coreClawsLower[c].geometry = vg.coreClawLower;
        slot.coreClawsUpper[c].geometry = vg.coreClawUpper;
      }

      slot.midSpire.geometry = vg.midSpire;
      slot.midCollar.geometry = vg.midCollar;
      for (let b = 0; b < slot.midButtressHorns.length; b++) {
        slot.midButtressHorns[b].geometry = vg.midButtressHorn;
        slot.midButtressPlates[b].geometry = vg.midButtressPlate;
      }

      slot.capSpire.geometry = vg.capSpire;
      for (let f = 0; f < slot.capFinialHorns.length; f++) {
        slot.capFinialHorns[f].geometry = vg.capFinialHorn;
      }

      slot.haloOuterBody.geometry = vg.haloOuterBody;
      for (let k = 0; k < slot.haloOuterFins.length; k++) {
        slot.haloOuterFins[k].geometry = vg.haloOuterFin;
        slot.haloOuterSpikes[k].geometry = vg.haloOuterSpike;
      }

      slot.haloMidBody.geometry = vg.haloMidBody;
      for (let tIdx = 0; tIdx < slot.haloMidTeeth.length; tIdx++) {
        slot.haloMidTeeth[tIdx].geometry = vg.haloMidTooth;
      }

      slot.haloCrownBody.geometry = vg.haloCrownBody;
      for (let ch = 0; ch < slot.haloCrownHorns.length; ch++) {
        slot.haloCrownHorns[ch].geometry = vg.haloCrownHorn;
      }

      for (let s = 0; s < slot.shards.length; s++) {
        const sh = slot.shards[s];
        sh.body.geometry = sh.useGeoB ? vg.shardB : vg.shardA;
      }
    }

    const pal = paletteForVariant(cand.variant);
    setScaledRGB(slot.seamShaderMat.uniforms.uCoreColor.value as THREE.Color, pal.coreDeep, 1.0, 1.72);
    setScaledRGB(slot.seamShaderMat.uniforms.uPrimaryColor.value as THREE.Color, pal.primaryGlow, 0.96, 1.76);
    setScaledRGB(slot.seamShaderMat.uniforms.uSecondaryColor.value as THREE.Color, pal.secondaryGlow, 0.96, 1.76);

    setScaledRGB(slot.veilMat.uniforms.uCoreColor.value as THREE.Color, pal.veilDeep, 1.0, 1.70);
    setScaledRGB(slot.veilMat.uniforms.uPrimaryColor.value as THREE.Color, pal.primaryGlow, 0.92, 1.70);
    setScaledRGB(slot.veilMat.uniforms.uSecondaryColor.value as THREE.Color, pal.secondaryGlow, 0.92, 1.70);

    setScaledRGB(slot.daisRuneMat.uniforms.uCoreColor.value as THREE.Color, pal.veilDeep, 1.0, 1.70);
    setScaledRGB(slot.daisRuneMat.uniforms.uPrimaryColor.value as THREE.Color, pal.primaryGlow, 0.95, 1.74);
    setScaledRGB(slot.daisRuneMat.uniforms.uSecondaryColor.value as THREE.Color, pal.secondaryGlow, 0.95, 1.74);

    setScaledRGB(slot.coreNucleusMat.color, pal.secondaryGlow, 0.96, 1.74);
    setScaledRGB(slot.primaryTrimMat.color, pal.primaryGlow, 0.96, 1.76);
    setScaledRGB(slot.secondaryTrimMat.color, pal.secondaryGlow, 0.94, 1.74);
  }

  // ==========================================================================
  // Per-Frame Animation (Zero Allocations, Clamped HDR <= 1.8)
  // ==========================================================================

  private animateMonolithSlot(
    slot: MonolithSlot,
    time: number,
    px: number,
    py: number,
    pz: number,
  ): void {
    const pal = paletteForVariant(slot.variant);
    const dist = Math.hypot(slot.ax - px, slot.ay - py, slot.az - pz);
    const prox = 1 - smoothstep(6.0, 36.0, dist);
    const phase = slot.phaseSeed;
    const speedScale = 1.0 + prox * 0.35;
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.85 + phase);

    // 1. Update shader uniforms & clamped HDR accents (strictly <= 1.76 <= MONOLITH_MAX_HDR)
    slot.seamShaderMat.uniforms.uTime.value = time;
    slot.seamShaderMat.uniforms.uProximity.value = prox;
    slot.veilMat.uniforms.uTime.value = time;
    slot.veilMat.uniforms.uProximity.value = prox;
    slot.daisRuneMat.uniforms.uTime.value = time;
    slot.daisRuneMat.uniforms.uProximity.value = prox;

    setScaledRGB(slot.coreNucleusMat.color, pal.secondaryGlow, 0.88 + 0.10 * pulse + 0.08 * prox, 1.74);
    setScaledRGB(slot.primaryTrimMat.color, pal.primaryGlow, 0.90 + 0.08 * pulse + 0.08 * prox, 1.76);
    setScaledRGB(slot.secondaryTrimMat.color, pal.secondaryGlow, 0.88 + 0.08 * (1 - pulse) + 0.08 * prox, 1.74);

    // 2. Rotating horizontal dais rune projection & subtle counter-drifting anchor collar
    slot.daisRuneMesh.rotation.y = time * 0.18 * speedScale + phase;
    slot.daisAnchorCollar.rotation.y = -time * 0.11 + phase;

    // 3. Out-of-phase harmonic breathing levitation so the fracture gaps visibly breathe!
    const bobLower = Math.sin(time * 1.12 + phase) * 0.16;
    const bobCore = Math.sin(time * 1.54 + phase + 0.95) * 0.22;
    const bobMid = Math.sin(time * 1.12 + phase + 1.85) * 0.24;
    const bobCap = Math.sin(time * 1.38 + phase + 2.95) * 0.30;

    slot.lowerGroup.position.y = -5.15 + bobLower;
    slot.lowerGroup.rotation.y = time * 0.085 + phase;

    slot.coreGroup.position.y = 0.35 + bobCore;
    slot.coreGroup.rotation.y = -time * 0.38 * speedScale + phase;
    slot.coreCrystal.rotation.y = time * 0.82 * speedScale;
    slot.coreNucleus.rotation.y = -time * 1.58 * speedScale;
    slot.coreNucleus.rotation.x = Math.sin(time * 1.25 + phase) * 0.42;
    slot.coreFissureRing.rotation.x = 0.22 * Math.sin(time * 1.1 + phase);
    slot.coreFissureRing.rotation.z = 0.22 * Math.cos(time * 0.95 + phase);

    slot.midGroup.position.y = 1.35 + bobMid;
    slot.midGroup.rotation.y = -time * 0.095 + phase * 0.5;

    slot.capGroup.position.y = 4.90 + bobCap;
    slot.capGroup.rotation.y = time * 0.16 * speedScale + phase;
    slot.capApexGem.rotation.y = -time * 1.45 * speedScale;
    slot.capApexGem.position.y = -0.22 + Math.sin(time * 2.2 + phase) * 0.07;

    // 4. Three counter-rotating beveled runic halo bands (golden-ratio speeds & oblique precession)
    // Outer grand ring: tilted ~18 deg (0.314 rad), clockwise
    slot.haloOuterGroup.position.y = 0.35 + bobCore * 0.55;
    slot.haloOuterGroup.rotation.set(
      0.314 + Math.sin(time * 0.38 + phase) * 0.06,
      time * HALO_SPEED_OUTER * speedScale + phase,
      Math.cos(time * 0.32 + phase) * 0.05,
    );

    // Mid counter-rotating ring: tilted ~-24 deg (-0.419 rad), counter-clockwise
    slot.haloMidGroup.position.y = 0.35 + bobCore * 0.80;
    slot.haloMidGroup.rotation.set(
      -0.419 + Math.cos(time * 0.46 + phase) * 0.08,
      time * HALO_SPEED_MID * speedScale + phase * 1.3,
      0.16 + Math.sin(time * 0.41 + phase) * 0.07,
    );

    // Upper crown halo orbiting the fractured capstone obliquely
    slot.haloCrownGroup.position.y = 4.82 + bobCap * 0.72;
    slot.haloCrownGroup.rotation.set(
      0.48 + Math.sin(time * 0.62 + phase) * 0.09,
      time * HALO_SPEED_CROWN * speedScale + phase * 0.7,
      -0.24 + Math.cos(time * 0.54 + phase) * 0.08,
    );

    // 5. Six orbiting fractured obsidian shards with staggered radii, heights & axial tumble
    for (let s = 0; s < slot.shards.length; s++) {
      const sh = slot.shards[s];
      const ang = time * sh.orbitSpeed * speedScale + sh.phase;
      const sx = Math.cos(ang) * sh.orbitR;
      const sz = Math.sin(ang) * sh.orbitR;
      const sy =
        sh.baseY +
        Math.sin(ang + sh.phase) * sh.incline * 1.45 +
        Math.sin(time * sh.bobFreq + sh.phase) * sh.bobAmp;

      sh.group.position.set(sx, sy, sz);
      sh.group.rotation.set(
        0.18 + Math.sin(time * 0.85 + sh.phase) * 0.24 + time * sh.tumbleX * 0.25,
        time * sh.tumbleY + sh.phase,
        Math.cos(time * 0.72 + sh.phase) * 0.22,
      );
    }
  }
}
