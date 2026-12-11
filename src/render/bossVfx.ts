// Arena-scale procedural 3D VFX for boss encounters: expanding dark-core + HDR-rimmed shockwave
// domes, ground-hugging energy rings, sky-to-ground jagged lightning / judgement pillars, sequential
// erupting sculpted basalt-crystal ground-fissure spikes, sustained 3D arena floor-hazard discs,
// 3D attack telegraphs (charge dash-corridor runways & filling slam landing-zone reticles), and
// bespoke superboss 3D meshes (spinning sandstorm cyclone vortex, gravitational singularity black
// hole, and jagged abyssal dimensional rift slash-planes). Fully pre-pooled with zero per-frame
// allocations and strictly clamped HDR <= 2.2 RGB so effects stay razor-crisp on both bright
// daylight terrain and dark boss domains.
import * as THREE from 'three';
import { bakeSculptedGeo, type RGB } from './bossRig';

const DOME_POOL = 10;
const RING_POOL = 16;
const BOLT_POOL = 18;
const BOLT_SEGS = 4;
const FISSURE_POOL = 32;
const LANE_POOL = 4;
const SLAM_POOL = 4;
const RIFT_POOL = 4;

const MAX_HDR = 2.2;
const WHITE = new THREE.Color(0xffffff);
const TMP_COL = new THREE.Color();

/** Sets `target` from hex * scale with every RGB channel strictly clamped to [0, maxVal] (<= 2.2). */
function setScaledClamped(target: THREE.Color, hex: number, scale: number, maxVal = MAX_HDR): THREE.Color {
  target.setHex(hex);
  target.r = Math.min(maxVal, Math.max(0, target.r * scale));
  target.g = Math.min(maxVal, Math.max(0, target.g * scale));
  target.b = Math.min(maxVal, Math.max(0, target.b * scale));
  return target;
}

/** Clamps an already-computed THREE.Color in-place to [0, maxVal] (<= 2.2) with zero allocations. */
function clampColor(target: THREE.Color, maxVal = MAX_HDR): THREE.Color {
  target.r = Math.min(maxVal, Math.max(0, target.r));
  target.g = Math.min(maxVal, Math.max(0, target.g));
  target.b = Math.min(maxVal, Math.max(0, target.b));
  return target;
}

/** Computes a rich obsidian/ink dark-core frame hue tinted subtly by the ability's primary color. */
function setDarkCore(target: THREE.Color, hex: number, tint = 0.11): THREE.Color {
  target.setHex(hex);
  target.r = 0.022 + target.r * tint;
  target.g = 0.018 + target.g * (tint * 0.85);
  target.b = 0.032 + target.b * (tint * 1.15);
  return target;
}

/**
 * Builds a double-tapered faceted hexagonal crystal-lightning shaft (non-boxy) centered at origin,
 * extending from y = -0.5 to y = +0.5, with smooth normals for Fresnel dark-core framing.
 */
function buildBoltSegmentGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.50, r: 0.06 },
    { y: -0.28, r: 0.42 },
    { y: 0.00, r: 0.56 },
    { y: 0.28, r: 0.40 },
    { y: 0.50, r: 0.05 },
  ];
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    const twist = (r % 2) * (Math.PI / sides) * 0.45;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * Math.PI * 2 + twist;
      const facet = s % 2 === 0 ? 1.12 : 0.84;
      positions.push(Math.cos(a) * ring.r * facet, ring.y, Math.sin(a) * ring.r * facet);
      uvs.push(u, v);
    }
  }

  const stride = sides + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < sides; s++) {
      indices.push(rowA + s, rowB + s, rowA + s + 1);
      indices.push(rowA + s + 1, rowB + s, rowB + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a multi-ring sculpted jagged basalt/crystal fissure spike (y = 0 to height) with sharp
 * beveled facets and baked directional + rim + AO shading (zero raw ConeGeometry).
 */
function buildSculptedSpikeGeo(
  baseR: number,
  height: number,
  sides: number,
  baseCol: RGB,
  rimCol: RGB,
  twistAmt: number,
): THREE.BufferGeometry {
  const rings = [
    { y: 0.0, r: baseR * 1.12, offX: 0.0, offZ: 0.0 },
    { y: height * 0.18, r: baseR * 0.96, offX: 0.03 * baseR, offZ: -0.02 * baseR },
    { y: height * 0.46, r: baseR * 0.72, offX: -0.04 * baseR, offZ: 0.05 * baseR },
    { y: height * 0.74, r: baseR * 0.42, offX: 0.05 * baseR, offZ: 0.03 * baseR },
    { y: height * 0.93, r: baseR * 0.14, offX: 0.02 * baseR, offZ: -0.02 * baseR },
  ];
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const frac = r / rings.length;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + frac * twistAmt;
      const ridge = s % 2 === 0 ? 1.16 : 0.78;
      const notch = 1 + 0.12 * Math.sin(s * 2.7 + r * 1.9);
      const rad = ring.r * ridge * notch;
      positions.push(ring.offX + Math.cos(a) * rad, ring.y, ring.offZ + Math.sin(a) * rad);
    }
  }
  const tipIdx = positions.length / 3;
  positions.push(0.01 * baseR, height, 0.0);

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }
  const topRow = (rings.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    indices.push(topRow + s, tipIdx, topRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, baseCol, rimCol, {
    aoStrength: 0.36,
    rimPower: 1.75,
    rimStrength: 0.48,
    metallicSpec: 0.26,
  });
}

// ============================================================================
// Dark-Core + Clamped HDR-Rim Shaders (NormalBlending, Strictly <= 2.2 RGB)
// ============================================================================

const DOME_VERT = /* glsl */ `
out vec3 vLocal;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const DOME_FRAG = /* glsl */ `
precision highp float;
in vec3 vLocal;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.35);
  float razorRim = pow(1.0 - ndv, 4.8);
  float ang = atan(vLocal.z, vLocal.x);

  // Crisp shockwave contour bands + dark-framed ground collar
  float yAbs = abs(vLocal.y);
  float darkFrame = smoothstep(0.30, 0.14, yAbs) * smoothstep(0.0, 0.08, yAbs) * 0.55;
  float baseRim = smoothstep(0.16, 0.0, yAbs);
  float waveBand = pow(0.5 + 0.5 * sin(vLocal.y * 22.0 - uTime * 11.5 + uProgress * 7.0), 4.0);
  float lattice = pow(0.5 + 0.5 * sin(ang * 12.0 + vLocal.y * 10.0 - uTime * 5.0), 5.0) * 0.35;

  // Dark obsidian refractive dome interior framed by razor-crisp HDR neon rim
  float rimAmt = clamp(fresnel * 0.85 + razorRim * 0.95 + baseRim * 0.92 + waveBand * 0.36 + lattice * fresnel, 0.0, 1.0);
  vec3 neon = mix(uColor, uCore, clamp(razorRim * 0.85 + baseRim * 0.62, 0.0, 1.0));
  vec3 col = mix(uDark, neon, smoothstep(0.20, 0.78, rimAmt));
  col = min(col, vec3(2.2));

  float shellAlpha = clamp(0.18 + darkFrame + fresnel * 0.62 + baseRim * 0.78 + waveBand * 0.18, 0.0, 0.94);
  float a = clamp(shellAlpha * uOpacity, 0.0, 0.95);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const RING_VERT = /* glsl */ `
out vec2 vUv;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RING_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uRim;
uniform float uOpacity;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  // Silhouette outline is dark obsidian; bright neon energy ribbon races along the tube crest
  float darkBorder = pow(1.0 - ndv, 2.2);
  float crest = pow(ndv, 1.15);
  float pulse = 0.76 + 0.24 * sin(vUv.x * 37.6991 - uTime * 11.0);
  float streak = pow(0.5 + 0.5 * sin(vUv.x * 18.8496 + vUv.y * 6.2831 - uTime * 8.5), 3.0);

  float neonMask = smoothstep(0.24, 0.68, crest * (0.78 + 0.35 * streak)) * (1.0 - darkBorder * 0.72);
  vec3 neon = mix(uColor, uRim, clamp(streak * 0.65 + crest * 0.45, 0.0, 1.0)) * pulse;
  vec3 col = mix(uDark, neon, neonMask);
  col = min(col, vec3(2.2));

  float a = clamp((0.68 + 0.30 * neonMask) * uOpacity, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const BOLT_VERT = /* glsl */ `
out vec2 vUv;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BOLT_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uOpacity;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  // Dark high-voltage scorch silhouette edge framing a razor-bright clamped HDR core
  float coreBand = smoothstep(0.22, 0.72, ndv);
  float crackle = 0.74 + 0.26 * sin(vUv.y * 42.0 - uTime * 34.0 + sin(vUv.x * 12.566) * 1.4);
  float arcBand = pow(0.5 + 0.5 * sin(vUv.y * 18.0 - uTime * 22.0 + vUv.x * 6.2831), 3.0);

  vec3 plasma = mix(uColor, uCore, clamp(coreBand * 0.78 + arcBand * 0.35, 0.0, 1.0)) * crackle;
  vec3 col = mix(uDark, plasma, smoothstep(0.14, 0.52, ndv));
  col = min(col, vec3(2.2));

  float vFade = smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
  float a = clamp((0.72 + 0.26 * coreBand) * vFade * uOpacity, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const BOLT_DISC_VERT = /* glsl */ `
out vec2 vPos;
void main() {
  vPos = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BOLT_DISC_FRAG = /* glsl */ `
precision highp float;
in vec2 vPos;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uOpacity;
uniform float uTime;
void main() {
  float r = length(vPos);
  if (r > 1.0) discard;
  float ang = atan(vPos.y, vPos.x);

  // Scorched dark ground crater bed framed by sharp crackling shock ring & radial arcs
  float darkBed = (1.0 - smoothstep(0.76, 1.0, r)) * 0.78;
  float shockRing = smoothstep(0.74, 0.86, r) * (1.0 - smoothstep(0.91, 0.98, r));
  float innerRing = smoothstep(0.32, 0.42, r) * (1.0 - smoothstep(0.47, 0.56, r)) * 0.75;
  float rays = pow(abs(cos(ang * 6.0 + uTime * 9.0 + r * 4.0)), 14.0) * smoothstep(0.15, 0.35, r) * (1.0 - smoothstep(0.75, 0.96, r));
  float centerSpark = smoothstep(0.24, 0.0, r);

  float neon = clamp(shockRing * 1.05 + innerRing + rays * 0.85 + centerSpark * 0.92, 0.0, 1.0);
  vec3 glow = mix(uColor, uCore, clamp(shockRing * 0.75 + centerSpark * 0.85, 0.0, 1.0));
  vec3 col = mix(uDark, glow, smoothstep(0.18, 0.65, neon));
  col = min(col, vec3(2.2));

  float a = clamp(max(darkBed, neon * 0.94) * uOpacity, 0.0, 0.95);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const HAZARD_VERT = /* glsl */ `
out vec2 vPos;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vPos = position.xz;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const HAZARD_FRAG = /* glsl */ `
precision highp float;
in vec2 vPos;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uOpacity;
uniform float uTime;
void main() {
  float r = length(vPos);
  if (r > 1.0) discard;
  float ang = atan(vPos.y, vPos.x);
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 1.85);

  // Dark obsidian danger footprint with crisp outer black margin so hazard pops on bright daylight terrain
  float outerBlackFrame = smoothstep(0.92, 0.97, r) * (1.0 - smoothstep(0.985, 1.0, r));
  float darkBed = (1.0 - smoothstep(0.95, 1.0, r)) * (0.62 + 0.16 * (1.0 - r));

  // Concentric razor-crisp hazard pulse rings + fractured magma/void veins
  float rings = pow(0.5 + 0.5 * sin(r * 28.0 - uTime * 6.8), 4.0);
  float swirl = sin(vPos.x * 10.5 + sin(vPos.y * 8.0 + uTime * 2.2) * 1.4 - uTime * 2.6)
              * cos(vPos.y * 10.5 - sin(vPos.x * 8.0 - uTime * 1.9) * 1.4 + uTime * 2.1);
  float veins = smoothstep(0.32, 0.86, abs(swirl)) * 0.65;
  float runeTicks = pow(abs(cos(ang * 12.0 - uTime * 2.4)), 24.0) * smoothstep(0.76, 0.82, r) * (1.0 - smoothstep(0.88, 0.92, r));

  // Razor-sharp HDR warning rim tucked right inside the dark outer margin
  float neonRim = smoothstep(0.86, 0.915, r) * (1.0 - smoothstep(0.935, 0.968, r)) * (0.82 + 0.18 * sin(ang * 16.0 - uTime * 8.2));
  float centerCore = smoothstep(0.24, 0.0, r) * (0.55 + 0.25 * sin(uTime * 6.0));

  float neonMask = clamp(neonRim * 1.15 + rings * 0.58 + veins * 0.48 + runeTicks * 0.85 + centerCore * 0.65 + fresnel * 0.20, 0.0, 1.0);
  float hot = clamp(neonRim * 0.85 + runeTicks * 0.72 + rings * 0.42 + centerCore * 0.55, 0.0, 1.0);
  vec3 neonCol = mix(uColor, uAccent, hot);
  vec3 col = mix(uDark, neonCol, smoothstep(0.18, 0.74, neonMask));
  // Keep crisp outer dark frame clean right at r ~ 0.98
  col = mix(col, uDark * 0.65, outerBlackFrame * 0.85);
  col = min(col, vec3(2.2));

  float softEdge = 1.0 - smoothstep(0.978, 1.0, r);
  float a = clamp(max(darkBed, neonMask * 0.92) * softEdge * uOpacity, 0.0, 0.94);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const LANE_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = vec2(position.x + 0.5, position.z + 0.5);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LANE_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
uniform float uScroll;
uniform float uAspect;
void main() {
  float ax = abs(vUv.x - 0.5) * 2.0;
  float y = vUv.y;
  float startFade = smoothstep(0.0, 0.045, y);
  float tipFade = 1.0 - smoothstep(0.84, 1.0, y);
  float env = startFade * tipFade;

  // High-contrast dark-obsidian runway bed + outer dark border strips around the lethal rails
  float darkFrame = (1.0 - smoothstep(0.96, 1.0, ax));
  float outerMargin = smoothstep(0.915, 0.96, ax) * darkFrame;

  // Razor-sharp HDR neon side rails marking exact lethal dash corridor width
  float rail = smoothstep(0.82, 0.875, ax) * (1.0 - smoothstep(0.915, 0.95, ax));
  float railCore = smoothstep(0.855, 0.885, ax) * (1.0 - smoothstep(0.905, 0.93, ax));
  float railPulse = 0.82 + 0.18 * sin(y * uAspect * 7.0 - uScroll * 5.2);

  // Crisp forward-marching V-shaped danger chevrons racing toward target
  float cCoord = fract((y * uAspect * 0.62 + ax * 0.52) - uScroll * 0.65);
  float chev = smoothstep(0.64, 0.82, cCoord) * (1.0 - smoothstep(0.86, 0.94, cCoord));
  chev *= (1.0 - smoothstep(0.74, 0.83, ax));

  // Sweeping charge-fill body + razor-bright leading front bar + imminent lock-on pulse
  float fillMask = 1.0 - smoothstep(uProgress - 0.06, uProgress + 0.02, y);
  float front = exp(-pow((y - uProgress) * 18.0, 2.0)) * (1.0 - smoothstep(0.82, 0.90, ax));
  float lockAmt = smoothstep(0.74, 0.98, uProgress);
  float flash = 0.5 + 0.5 * sin(uTime * 36.0);

  float inside = 1.0 - smoothstep(0.82, 0.88, ax);
  float fillGlow = fillMask * inside * (0.20 + 0.24 * uProgress);
  float neon = clamp(fillGlow + chev * (0.78 + 0.30 * uProgress) + rail * (1.05 * railPulse) + front * 0.95, 0.0, 1.0);
  float hot = clamp(railCore * 0.92 + chev * (0.35 + 0.45 * uProgress) + front * 0.85 + lockAmt * (0.35 + 0.42 * flash), 0.0, 1.0);

  vec3 neonCol = mix(uColor, uHot, hot);
  vec3 col = mix(uDark, neonCol, smoothstep(0.14, 0.72, neon));
  col = mix(col, uDark * 0.6, outerMargin * 0.9);
  col = min(col, vec3(2.2));

  float darkAlpha = (0.56 + 0.18 * fillMask + 0.22 * outerMargin) * darkFrame;
  float a = clamp(max(darkAlpha, neon * 0.96) * env * uOpacity * (1.0 + lockAmt * 0.12 * flash), 0.0, 0.95);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const SLAM_VERT = /* glsl */ `
out vec2 vPos;
void main() {
  vPos = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SLAM_FRAG = /* glsl */ `
precision highp float;
in vec2 vPos;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float r = length(vPos);
  if (r > 1.0) discard;
  float ang = atan(vPos.y, vPos.x);
  float rotAng = ang - uTime * 1.15;

  // High-contrast dark obsidian circular mat + crisp exterior black frame
  float softEdge = 1.0 - smoothstep(0.978, 1.0, r);
  float outerDarkMargin = smoothstep(0.942, 0.972, r) * softEdge;

  // Crisp outer danger boundary ring right inside the dark margin
  float outerRing = smoothstep(0.88, 0.915, r) * (1.0 - smoothstep(0.942, 0.965, r));
  float outerCore = smoothstep(0.90, 0.922, r) * (1.0 - smoothstep(0.935, 0.955, r));

  // Expanding inner fill-disc synced to impact uProgress with razor-bright leading shock-edge
  float fillR = clamp(uProgress, 0.05, 1.0);
  float inFill = 1.0 - smoothstep(fillR - 0.022, fillR + 0.006, r);
  float fillGrad = inFill * (0.16 + 0.34 * pow(clamp(r / fillR, 0.0, 1.0), 2.0));
  float leadEdge = exp(-pow((r - fillR) * 32.0, 2.0));

  // Precision rotating crosshair spokes, 8 perimeter target ticks & center bullseye
  float cross4 = pow(abs(cos(rotAng * 2.0)), 44.0);
  float crosshair = cross4 * smoothstep(0.14, 0.22, r) * (1.0 - smoothstep(0.87, 0.91, r)) * 0.45;
  float ticks8 = pow(abs(cos(rotAng * 4.0)), 52.0) * smoothstep(0.75, 0.80, r) * (1.0 - smoothstep(0.89, 0.92, r));
  float centerRing = smoothstep(0.08, 0.105, r) * (1.0 - smoothstep(0.12, 0.145, r)) * 0.85;
  float centerDot = smoothstep(0.055, 0.015, r) * 0.85;

  float warn = smoothstep(0.80, 0.98, uProgress);
  float pulse = 0.5 + 0.5 * sin(uTime * 38.0);

  float neon = clamp(fillGrad + leadEdge * 1.15 + outerRing * 1.05 + crosshair + ticks8 * 0.85 + centerRing + centerDot, 0.0, 1.0);
  float hot = clamp(leadEdge * 0.92 + outerCore * 0.88 + ticks8 * 0.65 + centerDot * 0.72 + warn * (0.38 + 0.44 * pulse), 0.0, 1.0);
  vec3 neonCol = mix(uColor, uHot, hot);
  vec3 col = mix(uDark, neonCol, smoothstep(0.14, 0.70, neon));
  col = mix(col, uDark * 0.55, outerDarkMargin * 0.92);
  col = min(col, vec3(2.2));

  float darkAlpha = (0.52 + 0.20 * inFill + 0.28 * outerDarkMargin) * softEdge;
  float a = clamp(max(darkAlpha, neon * 0.95) * softEdge * uOpacity * (1.0 + warn * 0.14 * pulse), 0.0, 0.95);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const VORTEX_VERT = /* glsl */ `
out vec2 vUv;
out vec3 vLocal;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vUv = uv;
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const VORTEX_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vLocal;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float y = clamp(vUv.y, 0.0, 1.0);
  float ang = atan(vLocal.z, vLocal.x);
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.0);

  // Rapidly spiraling dark dust-wall bands sheared by razor-sharp HDR wind-lightning ribbons
  float speed = 1.0 + uProgress * 0.9;
  float dustSwirl = 0.5 + 0.5 * sin(ang * 4.0 - y * 14.0 - uTime * 9.5 * speed);
  float s1 = pow(0.5 + 0.5 * sin(ang * 5.0 - y * 18.0 - uTime * 11.5 * speed), 3.6);
  float s2 = pow(0.5 + 0.5 * sin(ang * 10.0 - y * 31.0 - uTime * 17.0 * speed + 1.4), 5.0);

  float botFade = smoothstep(0.0, 0.09, y);
  float topFade = 1.0 - smoothstep(0.74, 1.0, y);
  float env = botFade * topFade;
  float baseScour = smoothstep(0.22, 0.0, y) * botFade;

  float neonMask = clamp(s1 * 0.62 + s2 * 0.88 + fresnel * 0.65 + baseScour * 0.85, 0.0, 1.0);
  float hot = clamp(s2 * 0.80 + fresnel * 0.55 + baseScour * 0.65, 0.0, 1.0);
  vec3 neonCol = mix(uColor, uHot, hot);
  vec3 darkBody = uDark * (0.85 + 0.45 * dustSwirl);
  vec3 col = mix(darkBody, neonCol, smoothstep(0.24, 0.78, neonMask));
  col = min(col, vec3(2.2));

  float a = clamp((0.46 + 0.24 * dustSwirl + 0.34 * neonMask) * env * uOpacity, 0.0, 0.92);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const SINGULARITY_VERT = /* glsl */ `
out vec3 vLocal;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SINGULARITY_FRAG = /* glsl */ `
precision highp float;
in vec3 vLocal;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  // Pitch-dark gravitational lensing shadow framing a razor-sharp photon-sphere HDR ring
  float shadowBand = smoothstep(0.18, 0.55, 1.0 - ndv) * (1.0 - smoothstep(0.76, 0.96, 1.0 - ndv));
  float photonRing = pow(1.0 - ndv, 3.2);
  float razorRim = pow(1.0 - ndv, 6.5);

  float ang = atan(vLocal.z, vLocal.x);
  float spinRate = 5.5 + uProgress * 12.0;
  float warp = 0.5 + 0.5 * sin(ang * 5.0 + vLocal.y * 7.5 - uTime * spinRate);
  float shear = 0.5 + 0.5 * cos(ang * 9.0 - vLocal.y * 11.0 + uTime * (spinRate * 1.35));

  float crit = smoothstep(0.76, 1.0, uProgress);
  float strobe = 0.5 + 0.5 * sin(uTime * 46.0);

  float neonMask = clamp(photonRing * (0.65 + 0.40 * warp + 0.25 * shear) + razorRim * (1.15 + 0.35 * crit * strobe), 0.0, 1.0);
  float hot = clamp(razorRim * 0.92 + warp * 0.35 + crit * (0.32 + 0.42 * strobe), 0.0, 1.0);
  vec3 neonCol = mix(uColor, uAccent, hot);
  vec3 col = mix(uDark, neonCol, smoothstep(0.20, 0.72, neonMask));
  col = min(col, vec3(2.2));

  float a = clamp(max(shadowBand * 0.72, neonMask * 0.95) * uOpacity, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const RIFT_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIFT_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
uniform float uSeed;
void main() {
  float x = vUv.x;
  float y = vUv.y;
  float cx = abs(x - 0.5) * 2.0;

  // Dimensional tear splits open rapidly from center outward along uProgress
  float openSpan = clamp(0.16 + uProgress * 0.88, 0.16, 1.0);
  float lenMask = 1.0 - smoothstep(openSpan * 0.74, openSpan, cx);
  if (lenMask < 0.004) discard;

  // Multi-harmonic jagged spatial fracture spine + secondary branch
  float jag = 0.5
    + 0.11 * sin(x * 15.0 + uSeed)
    + 0.065 * sin(x * 33.0 - uSeed * 1.9 + uTime * 3.6)
    + 0.032 * sin(x * 67.0 + uSeed * 3.1 - uTime * 11.0);
  float fork = jag + 0.14 * sin(x * 21.0 + uSeed * 2.3) * (0.4 + 0.6 * cx);

  float dMain = abs(y - jag);
  float dFork = abs(y - fork);

  float taper = pow(max(0.0, 1.0 - cx / max(openSpan, 0.001)), 0.55);
  float crit = smoothstep(0.70, 1.0, uProgress);
  float pulse = 0.5 + 0.5 * sin(uTime * (22.0 + 28.0 * crit) + uSeed);
  float halfW = (0.026 + 0.068 * uProgress + 0.038 * crit * pulse) * (0.35 + 0.65 * taper);

  // Pitch-black abyssal void core tearing open space, framed by razor-crisp HDR neon reality lips
  float voidCore = 1.0 - smoothstep(halfW * 0.42, halfW * 0.86, dMain);
  float rimDist = abs(dMain - halfW * 0.88);
  float neonLips = exp(-pow(rimDist / max(0.007, halfW * 0.36), 2.0));
  float outerHalo = exp(-pow(dMain / max(0.032, halfW * 2.3), 1.8)) * 0.52;
  float branch = exp(-pow(dFork / max(0.008, halfW * 0.35), 2.0)) * 0.78 * smoothstep(0.22, 0.88, uProgress);
  float crackle = 0.80 + 0.20 * sin(x * 52.0 - uTime * 24.0 + uSeed);

  float edgeY = smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.92, 1.0, y));
  float neonAmt = clamp((neonLips * 1.25 + branch + outerHalo) * crackle, 0.0, 1.0);
  float hot = clamp(neonLips * 0.85 + branch * 0.55 + crit * (0.32 + 0.42 * pulse), 0.0, 1.0);
  vec3 neonCol = mix(uColor, uHot, hot);

  // Dark void core dominates the interior slit; blazing neon lips frame both sides of the tear
  vec3 col = mix(neonCol, uDark * 0.45, voidCore * (1.0 - neonLips * 0.45));
  col = min(col, vec3(2.2));

  float shape = clamp(max(voidCore * 0.96, neonAmt * 0.94), 0.0, 0.98);
  float a = clamp(shape * lenMask * edgeY * uOpacity * (1.0 + crit * 0.16 * pulse), 0.0, 0.98);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

function createRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uDark: { value: new THREE.Color(0x09070e) },
      uColor: { value: new THREE.Color(0xffffff) },
      uRim: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
  });
}

function setRingColors(mat: THREE.ShaderMaterial, baseHex: number, rimHex: number, baseScale = 1.65, rimScale = 2.1): void {
  setDarkCore(mat.uniforms.uDark.value as THREE.Color, baseHex, 0.09);
  setScaledClamped(mat.uniforms.uColor.value as THREE.Color, baseHex, baseScale, MAX_HDR);
  setScaledClamped(mat.uniforms.uRim.value as THREE.Color, rimHex, rimScale, MAX_HDR);
}

interface DomeSlot {
  group: THREE.Group;
  shell: THREE.Mesh;
  shellMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  active: boolean;
  t: number;
  dur: number;
  maxRadius: number;
}

interface RingSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  t: number;
  dur: number;
  maxRadius: number;
}

interface BoltSlot {
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.ShaderMaterial;
  segs: THREE.Mesh[];
  sheathMat: THREE.ShaderMaterial;
  disc: THREE.Mesh;
  discMat: THREE.ShaderMaterial;
  active: boolean;
  t: number;
  dur: number;
  height: number;
  width: number;
  seed: number;
  lastStep: number;
}

interface FissureSlot {
  group: THREE.Group;
  outer: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  inner: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  active: boolean;
  delay: number;
  t: number;
  dur: number;
  baseY: number;
  sx: number;
  sy: number;
  sz: number;
  seed: number;
}

interface HazardSlot {
  group: THREE.Group;
  disc: THREE.Mesh;
  discMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  active: boolean;
  sustain: number;
  fade: number;
  alpha: number;
  radius: number;
  curRadius: number;
}

interface DashLaneSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  sustain: number;
  fade: number;
  alpha: number;
  progress: number;
  scroll: number;
  ox: number;
  oy: number;
  oz: number;
}

interface SlamZoneSlot {
  group: THREE.Group;
  disc: THREE.Mesh;
  discMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  active: boolean;
  sustain: number;
  fade: number;
  alpha: number;
  progress: number;
  radius: number;
  curRadius: number;
  tx: number;
  ty: number;
  tz: number;
}

interface VortexSlot {
  group: THREE.Group;
  funnel: THREE.Mesh;
  funnelMat: THREE.ShaderMaterial;
  ringLow: THREE.Mesh;
  ringLowMat: THREE.ShaderMaterial;
  ringHigh: THREE.Mesh;
  ringHighMat: THREE.ShaderMaterial;
  active: boolean;
  sustain: number;
  fade: number;
  alpha: number;
  progress: number;
  radius: number;
  curRadius: number;
}

interface SingularitySlot {
  group: THREE.Group;
  coreGroup: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  halo: THREE.Mesh;
  haloMat: THREE.ShaderMaterial;
  diskPivot1: THREE.Group;
  disk1: THREE.Mesh;
  disk1Mat: THREE.ShaderMaterial;
  diskPivot2: THREE.Group;
  disk2: THREE.Mesh;
  disk2Mat: THREE.ShaderMaterial;
  active: boolean;
  sustain: number;
  fade: number;
  alpha: number;
  progress: number;
  radius: number;
  curRadius: number;
  spin1: number;
  spin2: number;
}

interface RiftSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  sustain: number;
  fade: number;
  alpha: number;
  progress: number;
  yaw: number;
  length: number;
  tx: number;
  ty: number;
  tz: number;
  seed: number;
}

/** Deterministic cheap hash in [-1, 1] for lightning segment jitter without allocations. */
function jitter(seed: number, idx: number, step: number): number {
  const v = Math.sin(seed * 12.9898 + idx * 78.233 + step * 37.719) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

export class BossVfx {
  readonly group = new THREE.Group();

  private domeGeo: THREE.SphereGeometry;
  private domeRingGeo: THREE.TorusGeometry;
  private ringGeo: THREE.TorusGeometry;
  private boltCoreGeo: THREE.CylinderGeometry;
  private boltSegGeo: THREE.BufferGeometry;
  private boltDiscGeo: THREE.CircleGeometry;
  private spikeOuterGeo: THREE.BufferGeometry;
  private spikeInnerGeo: THREE.BufferGeometry;
  private hazardDiscGeo: THREE.CircleGeometry;
  private hazardRingGeo: THREE.TorusGeometry;
  private laneGeo: THREE.PlaneGeometry;
  private slamDiscGeo: THREE.CircleGeometry;
  private slamRingGeo: THREE.TorusGeometry;
  private vortexConeGeo: THREE.CylinderGeometry;
  private vortexRingGeo: THREE.TorusGeometry;
  private singularityCoreGeo: THREE.SphereGeometry;
  private singularityHaloGeo: THREE.SphereGeometry;
  private singularityRingGeo: THREE.TorusGeometry;
  private riftGeo: THREE.PlaneGeometry;

  private domes: DomeSlot[] = [];
  private rings: RingSlot[] = [];
  private bolts: BoltSlot[] = [];
  private fissuresPool: FissureSlot[] = [];
  private hazardSlot: HazardSlot;
  private lanes: DashLaneSlot[] = [];
  private slams: SlamZoneSlot[] = [];
  private vortexSlot: VortexSlot;
  private singularitySlot: SingularitySlot;
  private rifts: RiftSlot[] = [];

  constructor() {
    this.group.renderOrder = 8;

    // Shared pre-allocated geometries
    this.domeGeo = new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.domeRingGeo = new THREE.TorusGeometry(1, 0.088, 10, 32);
    this.ringGeo = new THREE.TorusGeometry(1, 0.115, 10, 32);

    this.boltCoreGeo = new THREE.CylinderGeometry(0.18, 0.30, 1, 8, 1, true);
    this.boltCoreGeo.translate(0, 0.5, 0);
    this.boltSegGeo = buildBoltSegmentGeo();
    this.boltDiscGeo = new THREE.CircleGeometry(1.0, 28);
    this.boltDiscGeo.rotateX(-Math.PI / 2);

    this.spikeOuterGeo = buildSculptedSpikeGeo(0.56, 2.65, 6, [0.16, 0.14, 0.20], [0.48, 0.44, 0.58], 0.42);
    this.spikeInnerGeo = buildSculptedSpikeGeo(0.30, 2.82, 5, [0.85, 0.85, 0.90], [1.15, 1.15, 1.20], -0.58);

    this.hazardDiscGeo = new THREE.CircleGeometry(1, 40);
    this.hazardDiscGeo.rotateX(-Math.PI / 2);
    this.hazardRingGeo = new THREE.TorusGeometry(1, 0.115, 10, 40);

    this.laneGeo = new THREE.PlaneGeometry(1, 1);
    this.laneGeo.rotateX(-Math.PI / 2);
    this.slamDiscGeo = new THREE.CircleGeometry(1, 40);
    this.slamDiscGeo.rotateX(-Math.PI / 2);
    this.slamRingGeo = new THREE.TorusGeometry(1, 0.095, 10, 40);

    this.vortexConeGeo = new THREE.CylinderGeometry(1, 0.22, 1, 28, 1, true);
    this.vortexConeGeo.translate(0, 0.5, 0);
    this.vortexRingGeo = new THREE.TorusGeometry(1, 0.09, 10, 36);

    this.singularityCoreGeo = new THREE.SphereGeometry(1, 22, 16);
    this.singularityHaloGeo = new THREE.SphereGeometry(1.20, 22, 16);
    this.singularityRingGeo = new THREE.TorusGeometry(1.75, 0.095, 10, 36);

    this.riftGeo = new THREE.PlaneGeometry(1, 1);
    this.riftGeo.rotateY(Math.PI / 2);

    // 1. Domes pool (10)
    for (let i = 0; i < DOME_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const shellMat = new THREE.ShaderMaterial({
        vertexShader: DOME_VERT,
        fragmentShader: DOME_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x0a0812) },
          uColor: { value: new THREE.Color(0xffffff) },
          uCore: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const shell = new THREE.Mesh(this.domeGeo, shellMat);
      shell.frustumCulled = false;
      shell.renderOrder = 8;

      const ringMat = createRingMaterial();
      const ring = new THREE.Mesh(this.domeRingGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      ring.frustumCulled = false;
      ring.renderOrder = 8;

      group.add(shell, ring);
      this.group.add(group);
      this.domes.push({ group, shell, shellMat, ring, ringMat, active: false, t: 0, dur: 0.75, maxRadius: 10 });
    }

    // 2. Rings pool (16)
    for (let i = 0; i < RING_POOL; i++) {
      const mat = createRingMaterial();
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.rings.push({ mesh, mat, active: false, t: 0, dur: 0.55, maxRadius: 12 });
    }

    // 3. Bolts pool (18)
    for (let i = 0; i < BOLT_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const coreMat = new THREE.ShaderMaterial({
        vertexShader: BOLT_VERT,
        fragmentShader: BOLT_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x090710) },
          uColor: { value: new THREE.Color(0xffffff) },
          uCore: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const core = new THREE.Mesh(this.boltCoreGeo, coreMat);
      core.frustumCulled = false;
      core.renderOrder = 8;
      group.add(core);

      const sheathMat = new THREE.ShaderMaterial({
        vertexShader: BOLT_VERT,
        fragmentShader: BOLT_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x07050c) },
          uColor: { value: new THREE.Color(0xffffff) },
          uCore: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const segs: THREE.Mesh[] = [];
      for (let s = 0; s < BOLT_SEGS; s++) {
        const seg = new THREE.Mesh(this.boltSegGeo, sheathMat);
        seg.frustumCulled = false;
        seg.renderOrder = 8;
        group.add(seg);
        segs.push(seg);
      }

      const discMat = new THREE.ShaderMaterial({
        vertexShader: BOLT_DISC_VERT,
        fragmentShader: BOLT_DISC_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x08060e) },
          uColor: { value: new THREE.Color(0xffffff) },
          uCore: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const disc = new THREE.Mesh(this.boltDiscGeo, discMat);
      disc.position.y = 0.12;
      disc.frustumCulled = false;
      disc.renderOrder = 8;
      group.add(disc);

      this.group.add(group);
      this.bolts.push({
        group, core, coreMat, segs, sheathMat, disc, discMat,
        active: false, t: 0, dur: 0.48, height: 35, width: 1, seed: 0, lastStep: -1,
      });
    }

    // 4. Fissures pool (32) — sculpted faceted obsidian basalt spikes + clamped HDR crystal core veins
    for (let i = 0; i < FISSURE_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      });
      const outer = new THREE.Mesh(this.spikeOuterGeo, outerMat);
      outer.frustumCulled = false;
      outer.renderOrder = 7;

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      });
      const inner = new THREE.Mesh(this.spikeInnerGeo, innerMat);
      inner.position.y = 0.06;
      inner.frustumCulled = false;
      inner.renderOrder = 8;

      group.add(outer, inner);
      this.group.add(group);
      this.fissuresPool.push({
        group, outer, outerMat, inner, innerMat,
        active: false, delay: 0, t: 0, dur: 0.9, baseY: 0, sx: 1, sy: 1, sz: 1, seed: 0,
      });
    }

    // 5. Sustained 3D arena floor-hazard disc + dark-core perimeter warning ring (single pre-allocated pool slot)
    const hGroup = new THREE.Group();
    hGroup.visible = false;
    const hDiscMat = new THREE.ShaderMaterial({
      vertexShader: HAZARD_VERT,
      fragmentShader: HAZARD_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      uniforms: {
        uDark: { value: new THREE.Color(0x120908) },
        uColor: { value: new THREE.Color(0xff8a1a) },
        uAccent: { value: new THREE.Color(0xfff0a0) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
    });
    const hDisc = new THREE.Mesh(this.hazardDiscGeo, hDiscMat);
    hDisc.frustumCulled = false;
    hDisc.renderOrder = 8;

    const hRingMat = createRingMaterial();
    const hRing = new THREE.Mesh(this.hazardRingGeo, hRingMat);
    hRing.rotation.x = Math.PI / 2;
    hRing.position.y = 0.05;
    hRing.frustumCulled = false;
    hRing.renderOrder = 8;

    hGroup.add(hDisc, hRing);
    this.group.add(hGroup);
    this.hazardSlot = {
      group: hGroup, disc: hDisc, discMat: hDiscMat, ring: hRing, ringMat: hRingMat,
      active: false, sustain: 0, fade: 0, alpha: 0, radius: 22, curRadius: 22,
    };

    // 6. Charge dash-corridor telegraph runways pool (4)
    for (let i = 0; i < LANE_POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: LANE_VERT,
        fragmentShader: LANE_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x14070a) },
          uColor: { value: new THREE.Color(0xff5a3a) },
          uHot: { value: new THREE.Color(0xfff6d8) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uAspect: { value: 6 },
        },
      });
      const mesh = new THREE.Mesh(this.laneGeo, mat);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.lanes.push({
        mesh, mat, active: false, sustain: 0, fade: 0, alpha: 0, progress: 0, scroll: 0, ox: 0, oy: 0, oz: 0,
      });
    }

    // 7. Slam landing-zone reticle pool (4)
    for (let i = 0; i < SLAM_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const discMat = new THREE.ShaderMaterial({
        vertexShader: SLAM_VERT,
        fragmentShader: SLAM_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x140b06) },
          uColor: { value: new THREE.Color(0xffb03a) },
          uHot: { value: new THREE.Color(0xfff4c0) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const disc = new THREE.Mesh(this.slamDiscGeo, discMat);
      disc.frustumCulled = false;
      disc.renderOrder = 8;

      const ringMat = createRingMaterial();
      const ring = new THREE.Mesh(this.slamRingGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.04;
      ring.frustumCulled = false;
      ring.renderOrder = 8;

      group.add(disc, ring);
      this.group.add(group);
      this.slams.push({
        group, disc, discMat, ring, ringMat,
        active: false, sustain: 0, fade: 0, alpha: 0, progress: 0, radius: 8, curRadius: 8, tx: 0, ty: 0, tz: 0,
      });
    }

    // 8. Spinning sandstorm cyclone vortex funnel + 2 stacked dark-core dust-vortex rings
    const vGroup = new THREE.Group();
    vGroup.visible = false;
    const vFunnelMat = new THREE.ShaderMaterial({
      vertexShader: VORTEX_VERT,
      fragmentShader: VORTEX_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      uniforms: {
        uDark: { value: new THREE.Color(0x150e08) },
        uColor: { value: new THREE.Color(0xffb84a) },
        uHot: { value: new THREE.Color(0xfff4c8) },
        uOpacity: { value: 0 },
        uProgress: { value: 0 },
        uTime: { value: 0 },
      },
    });
    const vFunnel = new THREE.Mesh(this.vortexConeGeo, vFunnelMat);
    vFunnel.frustumCulled = false;
    vFunnel.renderOrder = 8;

    const vRingLowMat = createRingMaterial();
    const vRingLow = new THREE.Mesh(this.vortexRingGeo, vRingLowMat);
    vRingLow.rotation.x = Math.PI / 2;
    vRingLow.position.y = 0.45;
    vRingLow.frustumCulled = false;
    vRingLow.renderOrder = 8;

    const vRingHighMat = createRingMaterial();
    const vRingHigh = new THREE.Mesh(this.vortexRingGeo, vRingHighMat);
    vRingHigh.rotation.x = Math.PI / 2;
    vRingHigh.position.y = 7.5;
    vRingHigh.frustumCulled = false;
    vRingHigh.renderOrder = 8;

    vGroup.add(vFunnel, vRingLow, vRingHigh);
    this.group.add(vGroup);
    this.vortexSlot = {
      group: vGroup, funnel: vFunnel, funnelMat: vFunnelMat,
      ringLow: vRingLow, ringLowMat: vRingLowMat, ringHigh: vRingHigh, ringHighMat: vRingHighMat,
      active: false, sustain: 0, fade: 0, alpha: 0, progress: 0, radius: 14, curRadius: 14,
    };

    // 9. Gravitational singularity black hole + dark-shadow photon-sphere halo + 2 accretion disks
    const sGroup = new THREE.Group();
    sGroup.visible = false;
    const sCoreGroup = new THREE.Group();

    const sCoreMat = new THREE.MeshBasicMaterial({
      color: 0x020105,
      transparent: false,
      depthWrite: true,
      blending: THREE.NormalBlending,
      toneMapped: false,
    });
    const sCore = new THREE.Mesh(this.singularityCoreGeo, sCoreMat);
    sCore.frustumCulled = false;
    sCore.renderOrder = 7;

    const sHaloMat = new THREE.ShaderMaterial({
      vertexShader: SINGULARITY_VERT,
      fragmentShader: SINGULARITY_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      uniforms: {
        uDark: { value: new THREE.Color(0x06020d) },
        uColor: { value: new THREE.Color(0xd82a7a) },
        uAccent: { value: new THREE.Color(0x9a3aff) },
        uOpacity: { value: 0 },
        uProgress: { value: 0 },
        uTime: { value: 0 },
      },
    });
    const sHalo = new THREE.Mesh(this.singularityHaloGeo, sHaloMat);
    sHalo.frustumCulled = false;
    sHalo.renderOrder = 9;

    const sDiskPivot1 = new THREE.Group();
    sDiskPivot1.rotation.set(Math.PI * 0.42, 0, 0.28);
    const sDisk1Mat = createRingMaterial();
    const sDisk1 = new THREE.Mesh(this.singularityRingGeo, sDisk1Mat);
    sDisk1.frustumCulled = false;
    sDisk1.renderOrder = 9;
    sDiskPivot1.add(sDisk1);

    const sDiskPivot2 = new THREE.Group();
    sDiskPivot2.rotation.set(Math.PI * 0.58, 0.45, -0.34);
    const sDisk2Mat = createRingMaterial();
    const sDisk2 = new THREE.Mesh(this.singularityRingGeo, sDisk2Mat);
    sDisk2.frustumCulled = false;
    sDisk2.renderOrder = 9;
    sDiskPivot2.add(sDisk2);

    sCoreGroup.add(sCore, sHalo, sDiskPivot1, sDiskPivot2);
    sGroup.add(sCoreGroup);
    this.group.add(sGroup);
    this.singularitySlot = {
      group: sGroup, coreGroup: sCoreGroup, core: sCore, coreMat: sCoreMat, halo: sHalo, haloMat: sHaloMat,
      diskPivot1: sDiskPivot1, disk1: sDisk1, disk1Mat: sDisk1Mat,
      diskPivot2: sDiskPivot2, disk2: sDisk2, disk2Mat: sDisk2Mat,
      active: false, sustain: 0, fade: 0, alpha: 0, progress: 0, radius: 2.6, curRadius: 2.6, spin1: 0, spin2: 0,
    };

    // 10. Jagged 3D abyssal dimensional tear slash-planes pool (4)
    for (let i = 0; i < RIFT_POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: RIFT_VERT,
        fragmentShader: RIFT_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x05020a) },
          uColor: { value: new THREE.Color(0xd82a7a) },
          uHot: { value: new THREE.Color(0xfff0ff) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uSeed: { value: i * 1.73 + 0.5 },
        },
      });
      const mesh = new THREE.Mesh(this.riftGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      this.group.add(mesh);
      this.rifts.push({
        mesh, mat, active: false, sustain: 0, fade: 0, alpha: 0, progress: 0,
        yaw: 0, length: 14, tx: 0, ty: 0, tz: 0, seed: i * 1.73 + 0.5,
      });
    }
  }

  private allocDome(): DomeSlot {
    for (let i = 0; i < this.domes.length; i++) if (!this.domes[i].active) return this.domes[i];
    let best = this.domes[0];
    for (let i = 1; i < this.domes.length; i++) if (this.domes[i].t / this.domes[i].dur > best.t / best.dur) best = this.domes[i];
    return best;
  }

  private allocRing(): RingSlot {
    for (let i = 0; i < this.rings.length; i++) if (!this.rings[i].active) return this.rings[i];
    let best = this.rings[0];
    for (let i = 1; i < this.rings.length; i++) if (this.rings[i].t / this.rings[i].dur > best.t / best.dur) best = this.rings[i];
    return best;
  }

  private allocBolt(): BoltSlot {
    for (let i = 0; i < this.bolts.length; i++) if (!this.bolts[i].active) return this.bolts[i];
    let best = this.bolts[0];
    for (let i = 1; i < this.bolts.length; i++) if (this.bolts[i].t / this.bolts[i].dur > best.t / best.dur) best = this.bolts[i];
    return best;
  }

  private allocFissure(): FissureSlot {
    for (let i = 0; i < this.fissuresPool.length; i++) if (!this.fissuresPool[i].active) return this.fissuresPool[i];
    let best = this.fissuresPool[0];
    for (let i = 1; i < this.fissuresPool.length; i++) {
      const a = this.fissuresPool[i];
      if (a.t / a.dur > best.t / best.dur) best = a;
    }
    return best;
  }

  /** Expanding dark-core 3D shockwave dome + razor-crisp horizontal HDR energy torus ring. */
  dome(x: number, y: number, z: number, maxRadius: number, color: number, dur = 0.72, coreColor = 0xffffff): void {
    const s = this.allocDome();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.maxRadius = Math.max(1.2, maxRadius);
    s.group.position.set(x, y, z);
    s.group.visible = true;

    setDarkCore(s.shellMat.uniforms.uDark.value as THREE.Color, color, 0.12);
    setScaledClamped(s.shellMat.uniforms.uColor.value as THREE.Color, color, 1.75, MAX_HDR);
    setScaledClamped(s.shellMat.uniforms.uCore.value as THREE.Color, coreColor, 2.05, MAX_HDR);
    s.shellMat.uniforms.uOpacity.value = 0.88;
    s.shellMat.uniforms.uProgress.value = 0;

    setRingColors(s.ringMat, color, coreColor, 1.75, 2.12);
    s.ringMat.uniforms.uOpacity.value = 0.95;
    s.shell.scale.setScalar(0.8);
    s.ring.scale.set(0.82, 0.82, 1.2);
  }

  /** Expanding flat 3D dark-framed energy shockwave torus ring hugging the ground. */
  ring(x: number, y: number, z: number, maxRadius: number, color: number, dur = 0.56): void {
    const s = this.allocRing();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.maxRadius = Math.max(1.0, maxRadius);
    s.mesh.position.set(x, y + 0.14, z);
    s.mesh.scale.set(0.6, 0.6, 1.3);
    s.mesh.visible = true;

    setDarkCore(s.mat.uniforms.uDark.value as THREE.Color, color, 0.10);
    setScaledClamped(s.mat.uniforms.uColor.value as THREE.Color, color, 1.80, MAX_HDR);
    TMP_COL.setHex(color).lerp(WHITE, 0.42).multiplyScalar(2.12);
    clampColor(TMP_COL, MAX_HDR);
    (s.mat.uniforms.uRim.value as THREE.Color).copy(TMP_COL);
    s.mat.uniforms.uOpacity.value = 0.94;
  }

  /** Towering jagged 3D sky-to-ground lightning bolt / judgement pillar with dark-scorch frame & clamped HDR core. */
  bolt(x: number, y: number, z: number, color: number, height = 36, width = 1.0, dur = 0.48): void {
    const s = this.allocBolt();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.height = Math.max(4, height);
    s.width = Math.max(0.25, width);
    s.seed = Math.random() * 1000;
    s.lastStep = -1;

    s.group.position.set(x, y, z);
    s.group.visible = true;

    setDarkCore(s.coreMat.uniforms.uDark.value as THREE.Color, color, 0.10);
    setScaledClamped(s.coreMat.uniforms.uColor.value as THREE.Color, color, 1.85, MAX_HDR);
    TMP_COL.setHex(color).lerp(WHITE, 0.78).multiplyScalar(2.18);
    clampColor(TMP_COL, MAX_HDR);
    (s.coreMat.uniforms.uCore.value as THREE.Color).copy(TMP_COL);
    s.coreMat.uniforms.uOpacity.value = 1;

    setDarkCore(s.sheathMat.uniforms.uDark.value as THREE.Color, color, 0.08);
    setScaledClamped(s.sheathMat.uniforms.uColor.value as THREE.Color, color, 1.75, MAX_HDR);
    (s.sheathMat.uniforms.uCore.value as THREE.Color).copy(TMP_COL).multiplyScalar(0.95);
    clampColor(s.sheathMat.uniforms.uCore.value as THREE.Color, MAX_HDR);
    s.sheathMat.uniforms.uOpacity.value = 0.90;

    setDarkCore(s.discMat.uniforms.uDark.value as THREE.Color, color, 0.08);
    setScaledClamped(s.discMat.uniforms.uColor.value as THREE.Color, color, 1.82, MAX_HDR);
    (s.discMat.uniforms.uCore.value as THREE.Color).copy(TMP_COL);
    s.discMat.uniforms.uOpacity.value = 0.96;

    s.core.scale.set(s.width * 1.15, s.height, s.width * 1.15);
    s.disc.scale.setScalar(s.width * 2.0);
    this.layoutBoltSegs(s, s.width * 1.15, 0, 0);
  }

  private layoutBoltSegs(s: BoltSlot, wScale: number, step: number, time: number): void {
    const segH = s.height / BOLT_SEGS;
    const thickness = wScale * 0.68;
    const jitterAmp = Math.min(2.2, 0.38 + wScale * 0.42);
    for (let i = 0; i < BOLT_SEGS; i++) {
      const seg = s.segs[i];
      const frac = (i + 0.5) / BOLT_SEGS;
      // Anchor near ground (i=0) and flare jaggedly upward toward the sky
      const spread = (0.35 + frac * 0.85) * jitterAmp;
      const ox = jitter(s.seed, i * 2 + 1, step) * spread;
      const oz = jitter(s.seed, i * 2 + 2, step) * spread;
      seg.position.set(ox, frac * s.height, oz);
      seg.scale.set(thickness * (1.15 - frac * 0.25), segH * 1.16, thickness * (1.15 - frac * 0.25));
      seg.rotation.set(
        jitter(s.seed, i * 2 + 11, step) * 0.24,
        time * 4.2 + i * 0.9 + s.seed,
        jitter(s.seed, i * 2 + 17, step) * 0.24,
      );
    }
  }

  /** Sequential racing lines of erupting sculpted obsidian-basalt & HDR-vein 3D ground-fissure spikes. */
  fissures(x: number, y: number, z: number, color: number, accent: number, lines = 5, length = 14): void {
    const nLines = Math.max(1, Math.min(8, Math.round(lines)));
    const perLine = Math.max(3, Math.min(6, Math.floor(FISSURE_POOL / nLines)));
    const span = Math.max(4, length);
    const baseAng = Math.random() * Math.PI * 2;

    for (let l = 0; l < nLines; l++) {
      const ang = baseAng + (l / nLines) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      for (let step = 0; step < perLine; step++) {
        const slot = this.allocFissure();
        const frac = (step + 1) / perLine;
        const dist = 1.8 + frac * (span - 1.8) + (Math.random() - 0.5) * 0.55;
        const lat = (Math.random() - 0.5) * 0.85;
        const px = x + dx * dist - dz * lat;
        const pz = z + dz * dist + dx * lat;

        slot.active = true;
        slot.delay = step * 0.055;
        slot.t = 0;
        slot.dur = 0.86 + Math.random() * 0.18;
        slot.baseY = y;
        slot.sx = 0.82 + frac * 0.34 + Math.random() * 0.12;
        slot.sy = 0.78 + frac * 0.66 + Math.random() * 0.22;
        slot.sz = slot.sx;
        slot.seed = Math.random() * 100;

        // Outer basalt crust stays dark & grounded (vertex-shaded); inner crystal vein glows crisply <= 2.15
        setScaledClamped(slot.outerMat.color, color, 1.05, 1.25);
        slot.outerMat.opacity = 1;
        setScaledClamped(slot.innerMat.color, accent, 1.85, 2.12);
        slot.innerMat.opacity = 0.96;

        // Lean spike dramatically outward along the racing crack line
        const tilt = 0.16 + Math.random() * 0.18;
        slot.group.position.set(px, y - 0.5, pz);
        slot.group.rotation.set(dz * tilt, ang + slot.seed, -dx * tilt);
        slot.group.scale.set(slot.sx, 0.01, slot.sz);
        slot.group.visible = slot.delay <= 0;
      }
    }
  }

  /** Sustained 3D dark-core floor-hazard energy disc + perimeter warning ring (0.28s sustain, 0.45s fade). */
  hazard(x: number, y: number, z: number, radius: number, color: number, accent: number): void {
    const h = this.hazardSlot;
    const rad = Math.max(2, radius);
    if (!h.active) {
      h.active = true;
      h.alpha = 0.08;
      h.curRadius = Math.max(2.5, rad * 0.3);
      h.group.visible = true;
    }
    h.sustain = 0.28;
    h.fade = 0.45;
    h.radius = rad;
    h.group.position.set(x, y + 0.14, z);
    setDarkCore(h.discMat.uniforms.uDark.value as THREE.Color, color, 0.12);
    setScaledClamped(h.discMat.uniforms.uColor.value as THREE.Color, color, 1.75, MAX_HDR);
    setScaledClamped(h.discMat.uniforms.uAccent.value as THREE.Color, accent, 2.12, MAX_HDR);
    setRingColors(h.ringMat, color, accent, 1.78, 2.15);
  }

  private matchLane(x: number, y: number, z: number): DashLaneSlot {
    let best: DashLaneSlot | null = null;
    let bestD2 = 64;
    for (let i = 0; i < this.lanes.length; i++) {
      const s = this.lanes[i];
      if (!s.active || s.sustain <= 0) continue;
      const dx = s.ox - x, dy = s.oy - y, dz = s.oz - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    if (best) return best;
    for (let i = 0; i < this.lanes.length; i++) if (!this.lanes[i].active) return this.lanes[i];
    let steal = this.lanes[0];
    for (let i = 1; i < this.lanes.length; i++) if (this.lanes[i].sustain + this.lanes[i].fade < steal.sustain + steal.fade) steal = this.lanes[i];
    return steal;
  }

  private matchSlam(x: number, z: number): SlamZoneSlot {
    let best: SlamZoneSlot | null = null;
    let bestD2 = 64;
    for (let i = 0; i < this.slams.length; i++) {
      const s = this.slams[i];
      if (!s.active || s.sustain <= 0) continue;
      const dx = s.tx - x, dz = s.tz - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    if (best) return best;
    for (let i = 0; i < this.slams.length; i++) if (!this.slams[i].active) return this.slams[i];
    let steal = this.slams[0];
    for (let i = 1; i < this.slams.length; i++) if (this.slams[i].sustain + this.slams[i].fade < steal.sustain + steal.fade) steal = this.slams[i];
    return steal;
  }

  /** Sustained 3D dark-core charge dash-corridor telegraph runway with neon chevrons, side-rails & lock-on flash. */
  dashLane(x: number, y: number, z: number, dx: number, dy: number, dz: number, length: number, width: number, color: number, progress: number): void {
    const s = this.matchLane(x, y, z);
    const len = Math.max(2, length);
    const w = Math.max(0.8, width);
    const dl = Math.hypot(dx, dy, dz);
    const nx = dl > 1e-4 ? dx / dl : 0;
    const ny = dl > 1e-4 ? dy / dl : 0;
    const nz = dl > 1e-4 ? dz / dl : 1;
    const horiz = Math.hypot(nx, nz);
    const yaw = horiz > 1e-4 ? Math.atan2(nx, nz) : 0;
    const pitched = Math.abs(ny) >= 0.04;
    const pitch = pitched ? -Math.atan2(ny, horiz) : 0;
    const baseY = pitched ? y : y + 0.16;
    const p = Math.max(0, Math.min(1, progress));

    if (!s.active) {
      s.active = true;
      s.alpha = 0.18;
      s.scroll = 0;
      s.mesh.visible = true;
    }
    s.sustain = 0.14;
    s.fade = 0.18;
    s.progress = p;
    s.ox = x;
    s.oy = y;
    s.oz = z;

    s.mesh.position.set(x + nx * len * 0.5, baseY + ny * len * 0.5, z + nz * len * 0.5);
    s.mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    s.mesh.scale.set(w, 1, len);

    setDarkCore(s.mat.uniforms.uDark.value as THREE.Color, color, 0.13);
    setScaledClamped(s.mat.uniforms.uColor.value as THREE.Color, color, 1.82, MAX_HDR);
    const uHot = s.mat.uniforms.uHot.value as THREE.Color;
    uHot.copy(WHITE).lerp(TMP_COL.setHex(color), 0.22).multiplyScalar(2.16);
    clampColor(uHot, MAX_HDR);
    s.mat.uniforms.uAspect.value = len / w;
    s.mat.uniforms.uProgress.value = p;
  }

  /** Sustained 3D dark-core slam landing-zone reticle: crisp outer danger ring + expanding inner fill-disc. */
  slamZone(x: number, y: number, z: number, radius: number, color: number, progress: number): void {
    const s = this.matchSlam(x, z);
    const rad = Math.max(1.5, radius);
    const p = Math.max(0, Math.min(1, progress));
    const warn = Math.max(0, Math.min(1, (p - 0.8) / 0.2));

    if (!s.active) {
      s.active = true;
      s.alpha = 0.18;
      s.curRadius = rad;
      s.group.visible = true;
    }
    s.sustain = 0.14;
    s.fade = 0.15;
    s.progress = p;
    s.radius = rad;
    s.tx = x;
    s.ty = y;
    s.tz = z;

    s.group.position.set(x, y + 0.16, z);
    setDarkCore(s.discMat.uniforms.uDark.value as THREE.Color, color, 0.13);
    setScaledClamped(s.discMat.uniforms.uColor.value as THREE.Color, color, 1.80, MAX_HDR);
    const uHot = s.discMat.uniforms.uHot.value as THREE.Color;
    uHot.setHex(0xfff4c0).lerp(TMP_COL.setHex(color), 0.20 * (1 - warn)).multiplyScalar(2.16);
    clampColor(uHot, MAX_HDR);
    s.discMat.uniforms.uProgress.value = p;

    setDarkCore(s.ringMat.uniforms.uDark.value as THREE.Color, color, 0.10);
    setScaledClamped(s.ringMat.uniforms.uColor.value as THREE.Color, color, 1.78, MAX_HDR);
    const rRim = s.ringMat.uniforms.uRim.value as THREE.Color;
    rRim.setHex(color).lerp(TMP_COL.setHex(0xfff4c0), 0.35 + warn * 0.55).multiplyScalar(2.15);
    clampColor(rRim, MAX_HDR);
  }

  /** Sustained 3D spinning sandstorm cyclone funnel + 2 stacked dark-core dust-vortex rings (0.16s sustain, 0.3s fade). */
  vortex(x: number, y: number, z: number, radius: number, color: number, progress: number): void {
    const v = this.vortexSlot;
    const rad = Math.max(4, radius);
    const p = Math.max(0, Math.min(1, progress));
    if (!v.active) {
      v.active = true;
      v.alpha = 0.14;
      v.curRadius = Math.max(4, rad * 0.45);
      v.group.visible = true;
    }
    v.sustain = 0.16;
    v.fade = 0.3;
    v.progress = p;
    v.radius = rad;
    v.group.position.set(x, y + 0.08, z);

    setDarkCore(v.funnelMat.uniforms.uDark.value as THREE.Color, color, 0.14);
    setScaledClamped(v.funnelMat.uniforms.uColor.value as THREE.Color, color, 1.72, MAX_HDR);
    const uHot = v.funnelMat.uniforms.uHot.value as THREE.Color;
    uHot.setHex(0xfff4c8).lerp(TMP_COL.setHex(color), 0.22).multiplyScalar(2.12);
    clampColor(uHot, MAX_HDR);
    v.funnelMat.uniforms.uProgress.value = p;

    setRingColors(v.ringLowMat, color, 0xfff0b8, 1.72, 2.08);
    setRingColors(v.ringHighMat, color, 0xfff4c8, 1.60, 2.02);
  }

  /** Sustained 3D gravitational singularity: pitch-black event horizon, dark-shadow photon-sphere & 2 accretion disks. */
  singularity(x: number, y: number, z: number, radius: number, color: number, progress: number): void {
    const s = this.singularitySlot;
    const rad = Math.max(0.8, radius);
    const p = Math.max(0, Math.min(1, progress));
    if (!s.active) {
      s.active = true;
      s.alpha = 0.2;
      s.curRadius = rad;
      s.spin1 = 0;
      s.spin2 = 0;
      s.group.visible = true;
    }
    s.sustain = 0.16;
    s.fade = 0.15;
    s.progress = p;
    s.radius = rad;
    s.group.position.set(x, y, z);

    const crit = Math.max(0, Math.min(1, (p - 0.78) / 0.22));
    setDarkCore(s.haloMat.uniforms.uDark.value as THREE.Color, color, 0.07);
    setScaledClamped(s.haloMat.uniforms.uColor.value as THREE.Color, color, 1.85, MAX_HDR);
    const uAcc = s.haloMat.uniforms.uAccent.value as THREE.Color;
    uAcc.setHex(0x9a3aff).lerp(WHITE, 0.22 + crit * 0.52).multiplyScalar(2.18);
    clampColor(uAcc, MAX_HDR);
    s.haloMat.uniforms.uProgress.value = p;

    setDarkCore(s.disk1Mat.uniforms.uDark.value as THREE.Color, color, 0.08);
    setScaledClamped(s.disk1Mat.uniforms.uColor.value as THREE.Color, color, 1.80, MAX_HDR);
    const d1Rim = s.disk1Mat.uniforms.uRim.value as THREE.Color;
    d1Rim.setHex(color).lerp(WHITE, 0.20 + crit * 0.45).multiplyScalar(2.15);
    clampColor(d1Rim, MAX_HDR);

    setDarkCore(s.disk2Mat.uniforms.uDark.value as THREE.Color, 0x8e38ff, 0.08);
    setScaledClamped(s.disk2Mat.uniforms.uColor.value as THREE.Color, 0x8e38ff, 1.82, MAX_HDR);
    const d2Rim = s.disk2Mat.uniforms.uRim.value as THREE.Color;
    d2Rim.setHex(0x8e38ff).lerp(WHITE, 0.24 + crit * 0.48).multiplyScalar(2.16);
    clampColor(d2Rim, MAX_HDR);
  }

  private matchRift(x: number, z: number, yaw: number): RiftSlot {
    let best: RiftSlot | null = null;
    let bestD2 = 25;
    for (let i = 0; i < this.rifts.length; i++) {
      const s = this.rifts[i];
      if (!s.active || s.sustain <= 0) continue;
      if (Math.abs(Math.sin(s.yaw - yaw)) > 0.28) continue;
      const dx = s.tx - x, dz = s.tz - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    if (best) return best;
    for (let i = 0; i < this.rifts.length; i++) if (!this.rifts[i].active) return this.rifts[i];
    let steal = this.rifts[0];
    for (let i = 1; i < this.rifts.length; i++) if (this.rifts[i].sustain + this.rifts[i].fade < steal.sustain + steal.fade) steal = this.rifts[i];
    return steal;
  }

  /** Sustained 3D jagged vertical abyssal dimensional tear slash-plane splitting open along progress. */
  rift(x: number, y: number, z: number, yaw: number, length: number, color: number, progress: number): void {
    const s = this.matchRift(x, z, yaw);
    const len = Math.max(3, length);
    const p = Math.max(0, Math.min(1, progress));
    if (!s.active) {
      s.active = true;
      s.alpha = 0.24;
      s.seed = Math.random() * 100;
      s.mat.uniforms.uSeed.value = s.seed;
      s.mesh.visible = true;
    }
    s.sustain = 0.15;
    s.fade = 0.18;
    s.progress = p;
    s.yaw = yaw;
    s.length = len;
    s.tx = x;
    s.ty = y;
    s.tz = z;

    s.mesh.position.set(x, y + 2.2, z);
    s.mesh.rotation.set(0, yaw, 0);
    s.mesh.scale.set(1, 4.4, len);

    const crit = Math.max(0, Math.min(1, (p - 0.72) / 0.28));
    setDarkCore(s.mat.uniforms.uDark.value as THREE.Color, color, 0.05);
    setScaledClamped(s.mat.uniforms.uColor.value as THREE.Color, color, 1.85, MAX_HDR);
    const uHot = s.mat.uniforms.uHot.value as THREE.Color;
    uHot.setHex(0xffd8ff).lerp(WHITE, 0.28 + crit * 0.55).multiplyScalar(2.18);
    clampColor(uHot, MAX_HDR);
    s.mat.uniforms.uProgress.value = p;
  }

  /** Advance all active 3D VFX animations (called once per frame). */
  update(dt: number, time: number): void {
    if (dt <= 0) return;

    // 1. Domes
    for (let i = 0; i < this.domes.length; i++) {
      const s = this.domes[i];
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }
      const inv = 1 - k;
      const ease = 1 - inv * inv * inv;
      const r = 0.8 + (s.maxRadius - 0.8) * ease;
      s.shell.scale.set(r, r * (1 - 0.12 * k), r);
      s.ring.scale.set(r * 1.03, r * 1.03, 0.45 + 0.85 * inv);
      s.shellMat.uniforms.uOpacity.value = 0.88 * inv * (1 - 0.30 * k);
      s.shellMat.uniforms.uProgress.value = k;
      s.shellMat.uniforms.uTime.value = time;
      s.ringMat.uniforms.uOpacity.value = 0.95 * inv * inv;
      s.ringMat.uniforms.uTime.value = time;
    }

    // 2. Rings
    for (let i = 0; i < this.rings.length; i++) {
      const s = this.rings[i];
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const inv = 1 - k;
      const ease = 1 - inv * inv * inv;
      const r = 0.6 + (s.maxRadius - 0.6) * ease;
      const thickness = Math.max(0.18, (1.35 - k * 1.1) * (0.5 + s.maxRadius * 0.035));
      s.mesh.scale.set(r, r, thickness);
      s.mat.uniforms.uOpacity.value = 0.94 * inv * (1 - 0.32 * k);
      s.mat.uniforms.uTime.value = time;
    }

    // 3. Bolts
    const jitterStep = Math.floor(time * 20);
    for (let i = 0; i < this.bolts.length; i++) {
      const s = this.bolts[i];
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }
      let wScale: number;
      let alpha: number;
      if (k < 0.25) {
        const f = k / 0.25;
        wScale = s.width * (1.32 - 0.32 * f);
        alpha = 1.0;
      } else {
        const u = (k - 0.25) / 0.75;
        wScale = s.width * Math.max(0.08, 1 - u * 0.88);
        alpha = (1 - u) * (1 - u);
      }

      s.core.scale.set(wScale * 0.95, s.height, wScale * 0.95);
      s.coreMat.uniforms.uOpacity.value = Math.min(1, alpha * 1.08);
      s.coreMat.uniforms.uTime.value = time;
      s.sheathMat.uniforms.uOpacity.value = alpha * 0.88;
      s.sheathMat.uniforms.uTime.value = time;

      if (jitterStep !== s.lastStep) {
        s.lastStep = jitterStep;
        this.layoutBoltSegs(s, wScale, jitterStep, time);
      } else {
        for (let j = 0; j < BOLT_SEGS; j++) s.segs[j].rotation.y += dt * 4.2;
      }

      const discEase = 1 - (1 - k) * (1 - k);
      s.disc.scale.setScalar(s.width * 1.85 * (0.9 + 2.4 * discEase));
      s.disc.rotation.y = time * 3.2 + s.seed;
      s.discMat.uniforms.uOpacity.value = alpha * 0.96;
      s.discMat.uniforms.uTime.value = time;
    }

    // 4. Fissures
    for (let i = 0; i < this.fissuresPool.length; i++) {
      const s = this.fissuresPool[i];
      if (!s.active) continue;
      if (s.delay > 0) {
        s.delay -= dt;
        if (s.delay > 0) continue;
        s.group.visible = true;
      }
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      let hScale: number;
      let yOff = 0;
      let opacity = 1;
      if (k < 0.16) {
        // Violent upward eruption with slight impact overshoot
        const p = k / 0.16;
        const inv = 1 - p;
        const rise = 1 - inv * inv * inv;
        hScale = rise * (1.0 + 0.14 * Math.sin(p * Math.PI));
        yOff = -0.35 * (1 - rise);
      } else if (k < 0.58) {
        // Fierce hold with subtle seismic tremor
        hScale = 1.0 + 0.04 * Math.sin(time * 38 + s.seed);
      } else {
        // Sink and dissolve back into the earth
        const sink = (k - 0.58) / 0.42;
        hScale = Math.max(0.02, 1 - sink * sink);
        yOff = -0.6 * sink * sink;
        opacity = 1 - sink;
      }

      s.group.position.y = s.baseY + yOff;
      s.group.scale.set(s.sx, s.sy * hScale, s.sz);
      s.outerMat.opacity = opacity;
      s.innerMat.opacity = opacity * 0.96;
    }

    // 5. Floor-hazard energy disc (0.28s sustain, 0.45s smooth cooldown fade)
    const h = this.hazardSlot;
    if (h.active) {
      let effAlpha = h.alpha;
      if (h.sustain > 0) {
        h.sustain = Math.max(0, h.sustain - dt);
        h.fade = 0.45;
        h.alpha = Math.min(1, h.alpha + dt * 4.8);
        h.curRadius += (h.radius - h.curRadius) * Math.min(1, dt * 7.5);
        effAlpha = h.alpha;
      } else {
        h.fade -= dt;
        if (h.fade <= 0) {
          h.active = false;
          h.alpha = 0;
          h.group.visible = false;
        } else {
          const fk = h.fade / 0.45;
          effAlpha = h.alpha * fk * fk;
        }
      }
      if (h.active) {
        const pulse = 0.90 + 0.10 * Math.sin(time * 7.4);
        h.disc.scale.set(h.curRadius, 1, h.curRadius);
        h.discMat.uniforms.uTime.value = time;
        h.discMat.uniforms.uOpacity.value = 0.88 * effAlpha * pulse;
        h.ring.scale.set(h.curRadius, h.curRadius, (1.40 + 0.40 * Math.sin(time * 9.2)) * (0.45 + 0.55 * effAlpha));
        h.ring.rotation.z = time * 0.42;
        h.ringMat.uniforms.uOpacity.value = 0.94 * effAlpha * pulse;
        h.ringMat.uniforms.uTime.value = time;
      }
    }

    // 6. Charge dash-corridor runways (0.14s sustain, 0.18s crisp fade-out)
    for (let i = 0; i < this.lanes.length; i++) {
      const s = this.lanes[i];
      if (!s.active) continue;
      let effAlpha = s.alpha;
      if (s.sustain > 0) {
        s.sustain = Math.max(0, s.sustain - dt);
        s.fade = 0.18;
        s.alpha = Math.min(1, s.alpha + dt * 9.0);
        effAlpha = s.alpha;
      } else {
        s.fade -= dt;
        if (s.fade <= 0) {
          s.active = false;
          s.alpha = 0;
          s.mesh.visible = false;
          continue;
        }
        const fk = s.fade / 0.18;
        effAlpha = s.alpha * fk * fk;
      }
      s.scroll += dt * (3.2 + s.progress * 5.8);
      s.mat.uniforms.uTime.value = time;
      s.mat.uniforms.uScroll.value = s.scroll;
      s.mat.uniforms.uProgress.value = s.progress;
      s.mat.uniforms.uOpacity.value = 0.94 * effAlpha;
    }

    // 7. Slam landing-zone reticles (0.14s sustain, 0.15s crisp fade-out into impact explosion)
    for (let i = 0; i < this.slams.length; i++) {
      const s = this.slams[i];
      if (!s.active) continue;
      let effAlpha = s.alpha;
      if (s.sustain > 0) {
        s.sustain = Math.max(0, s.sustain - dt);
        s.fade = 0.15;
        s.alpha = Math.min(1, s.alpha + dt * 9.0);
        s.curRadius += (s.radius - s.curRadius) * Math.min(1, dt * 14);
        effAlpha = s.alpha;
      } else {
        s.fade -= dt;
        if (s.fade <= 0) {
          s.active = false;
          s.alpha = 0;
          s.group.visible = false;
          continue;
        }
        const fk = s.fade / 0.15;
        effAlpha = s.alpha * fk * fk;
      }
      const warn = Math.max(0, Math.min(1, (s.progress - 0.8) / 0.2));
      const pulse = 0.5 + 0.5 * Math.sin(time * 38);
      s.disc.scale.set(s.curRadius, 1, s.curRadius);
      s.discMat.uniforms.uTime.value = time;
      s.discMat.uniforms.uProgress.value = s.progress;
      s.discMat.uniforms.uOpacity.value = 0.92 * effAlpha;
      s.ring.scale.set(s.curRadius, s.curRadius, (0.75 + 0.45 * s.progress + 0.35 * warn * pulse) * (0.45 + 0.55 * effAlpha));
      s.ring.rotation.z = time * (0.65 + s.progress * 1.1);
      s.ringMat.uniforms.uOpacity.value = Math.min(1, (0.88 + 0.12 * pulse) * effAlpha);
      s.ringMat.uniforms.uTime.value = time;
    }

    // 8. Spinning sandstorm cyclone vortex (0.16s sustain, 0.3s smooth fade)
    const v = this.vortexSlot;
    if (v.active) {
      let effAlpha = v.alpha;
      if (v.sustain > 0) {
        v.sustain = Math.max(0, v.sustain - dt);
        v.fade = 0.3;
        v.alpha = Math.min(1, v.alpha + dt * 7.5);
        v.curRadius += (v.radius - v.curRadius) * Math.min(1, dt * 8.5);
        effAlpha = v.alpha;
      } else {
        v.fade -= dt;
        if (v.fade <= 0) {
          v.active = false;
          v.alpha = 0;
          v.group.visible = false;
        } else {
          const fk = v.fade / 0.3;
          effAlpha = v.alpha * fk * fk;
        }
      }
      if (v.active) {
        const funnelR = v.curRadius * 0.62;
        const funnelH = Math.min(26, Math.max(14, v.curRadius * 1.12));
        const pulse = 0.90 + 0.10 * Math.sin(time * 9.5);
        v.funnel.scale.set(funnelR, funnelH, funnelR);
        v.funnel.rotation.y = time * (3.6 + v.progress * 3.2);
        v.funnelMat.uniforms.uTime.value = time;
        v.funnelMat.uniforms.uProgress.value = v.progress;
        v.funnelMat.uniforms.uOpacity.value = 0.88 * effAlpha * pulse;

        const rLow = v.curRadius * (0.46 + 0.04 * Math.sin(time * 7.5));
        v.ringLow.position.y = 0.45 + 0.22 * Math.sin(time * 5.2);
        v.ringLow.scale.set(rLow, rLow, (1.4 + 0.4 * v.progress) * (0.5 + 0.5 * effAlpha));
        v.ringLow.rotation.set(Math.PI / 2 + Math.sin(time * 3.4) * 0.07, Math.cos(time * 2.9) * 0.07, time * (5.2 + v.progress * 4.5));
        v.ringLowMat.uniforms.uOpacity.value = 0.84 * effAlpha * pulse;
        v.ringLowMat.uniforms.uTime.value = time;

        const rHigh = v.curRadius * (0.72 + 0.05 * Math.cos(time * 6.4));
        v.ringHigh.position.y = funnelH * 0.46 + 0.6 * Math.cos(time * 4.1);
        v.ringHigh.scale.set(rHigh, rHigh, (1.15 + 0.35 * v.progress) * (0.5 + 0.5 * effAlpha));
        v.ringHigh.rotation.set(Math.PI / 2 + Math.cos(time * 2.7) * 0.12, Math.sin(time * 3.1) * 0.12, -time * (6.4 + v.progress * 5.2));
        v.ringHighMat.uniforms.uOpacity.value = 0.76 * effAlpha * pulse;
        v.ringHighMat.uniforms.uTime.value = time;
      }
    }

    // 9. Gravitational singularity black hole (0.16s sustain, rapid 0.15s implosion collapse)
    const sg = this.singularitySlot;
    if (sg.active) {
      let effAlpha = sg.alpha;
      let collapseK = 1;
      if (sg.sustain > 0) {
        sg.sustain = Math.max(0, sg.sustain - dt);
        sg.fade = 0.15;
        sg.alpha = Math.min(1, sg.alpha + dt * 9.5);
        sg.curRadius += (sg.radius - sg.curRadius) * Math.min(1, dt * 11);
        effAlpha = sg.alpha;
      } else {
        sg.fade -= dt;
        if (sg.fade <= 0) {
          sg.active = false;
          sg.alpha = 0;
          sg.group.visible = false;
        } else {
          const fk = sg.fade / 0.15;
          effAlpha = sg.alpha * fk * fk;
          collapseK = fk * fk;
        }
      }
      if (sg.active) {
        const p = sg.progress;
        const scale = Math.max(0.02, sg.curRadius * (0.6 + 0.4 * p) * collapseK);
        const tremble = p > 0.8 ? ((p - 0.8) / 0.2) * 0.24 * scale : 0;
        sg.coreGroup.position.set(
          tremble ? Math.sin(time * 83) * tremble : 0,
          tremble ? Math.cos(time * 97) * tremble : 0,
          tremble ? Math.sin(time * 71 + 1.3) * tremble : 0,
        );
        sg.coreGroup.scale.setScalar(scale);

        sg.halo.rotation.y = time * (2.6 + p * 6.0);
        sg.haloMat.uniforms.uTime.value = time;
        sg.haloMat.uniforms.uProgress.value = p;
        sg.haloMat.uniforms.uOpacity.value = 0.96 * effAlpha;

        // Accretion toruses accelerate wildly as progress nears 1.0
        sg.spin1 += dt * (4.2 + p * p * 22.0);
        sg.spin2 -= dt * (5.4 + p * p * 26.0);
        sg.diskPivot1.rotation.y += dt * (0.9 + p * 2.6);
        sg.diskPivot2.rotation.y -= dt * (1.1 + p * 3.0);
        sg.disk1.rotation.z = sg.spin1;
        sg.disk2.rotation.z = sg.spin2;
        const diskScale = 1.0 + 0.08 * Math.sin(time * (12 + p * 26));
        sg.disk1.scale.set(diskScale, diskScale, 1.0 + p * 0.65);
        sg.disk2.scale.set(diskScale * 0.94, diskScale * 0.94, 1.0 + p * 0.65);
        sg.disk1Mat.uniforms.uOpacity.value = 0.94 * effAlpha;
        sg.disk1Mat.uniforms.uTime.value = time;
        sg.disk2Mat.uniforms.uOpacity.value = 0.90 * effAlpha;
        sg.disk2Mat.uniforms.uTime.value = time;
      }
    }

    // 10. Jagged 3D dimensional rift slash-planes (0.15s sustain, 0.18s crisp fade-out)
    for (let i = 0; i < this.rifts.length; i++) {
      const s = this.rifts[i];
      if (!s.active) continue;
      let effAlpha = s.alpha;
      if (s.sustain > 0) {
        s.sustain = Math.max(0, s.sustain - dt);
        s.fade = 0.18;
        s.alpha = Math.min(1, s.alpha + dt * 9.5);
        effAlpha = s.alpha;
      } else {
        s.fade -= dt;
        if (s.fade <= 0) {
          s.active = false;
          s.alpha = 0;
          s.mesh.visible = false;
          continue;
        }
        const fk = s.fade / 0.18;
        effAlpha = s.alpha * fk * fk;
      }
      s.mat.uniforms.uTime.value = time;
      s.mat.uniforms.uProgress.value = s.progress;
      s.mat.uniforms.uOpacity.value = 0.96 * effAlpha;
    }
  }

  clear(): void {
    for (let i = 0; i < this.domes.length; i++) { this.domes[i].active = false; this.domes[i].group.visible = false; }
    for (let i = 0; i < this.rings.length; i++) { this.rings[i].active = false; this.rings[i].mesh.visible = false; }
    for (let i = 0; i < this.bolts.length; i++) { this.bolts[i].active = false; this.bolts[i].group.visible = false; }
    for (let i = 0; i < this.fissuresPool.length; i++) { this.fissuresPool[i].active = false; this.fissuresPool[i].group.visible = false; }
    this.hazardSlot.active = false;
    this.hazardSlot.sustain = 0;
    this.hazardSlot.fade = 0;
    this.hazardSlot.alpha = 0;
    this.hazardSlot.group.visible = false;
    for (let i = 0; i < this.lanes.length; i++) {
      const s = this.lanes[i];
      s.active = false; s.sustain = 0; s.fade = 0; s.alpha = 0; s.mesh.visible = false;
    }
    for (let i = 0; i < this.slams.length; i++) {
      const s = this.slams[i];
      s.active = false; s.sustain = 0; s.fade = 0; s.alpha = 0; s.group.visible = false;
    }
    this.vortexSlot.active = false;
    this.vortexSlot.sustain = 0;
    this.vortexSlot.fade = 0;
    this.vortexSlot.alpha = 0;
    this.vortexSlot.group.visible = false;
    this.singularitySlot.active = false;
    this.singularitySlot.sustain = 0;
    this.singularitySlot.fade = 0;
    this.singularitySlot.alpha = 0;
    this.singularitySlot.group.visible = false;
    for (let i = 0; i < this.rifts.length; i++) {
      const s = this.rifts[i];
      s.active = false; s.sustain = 0; s.fade = 0; s.alpha = 0; s.mesh.visible = false;
    }
  }

  dispose(): void {
    this.clear();
    this.domeGeo.dispose();
    this.domeRingGeo.dispose();
    this.ringGeo.dispose();
    this.boltCoreGeo.dispose();
    this.boltSegGeo.dispose();
    this.boltDiscGeo.dispose();
    this.spikeOuterGeo.dispose();
    this.spikeInnerGeo.dispose();
    this.hazardDiscGeo.dispose();
    this.hazardRingGeo.dispose();
    this.laneGeo.dispose();
    this.slamDiscGeo.dispose();
    this.slamRingGeo.dispose();
    this.vortexConeGeo.dispose();
    this.vortexRingGeo.dispose();
    this.singularityCoreGeo.dispose();
    this.singularityHaloGeo.dispose();
    this.singularityRingGeo.dispose();
    this.riftGeo.dispose();
    for (const s of this.domes) { s.shellMat.dispose(); s.ringMat.dispose(); }
    for (const s of this.rings) s.mat.dispose();
    for (const s of this.bolts) { s.coreMat.dispose(); s.sheathMat.dispose(); s.discMat.dispose(); }
    for (const s of this.fissuresPool) { s.outerMat.dispose(); s.innerMat.dispose(); }
    this.hazardSlot.discMat.dispose();
    this.hazardSlot.ringMat.dispose();
    for (const s of this.lanes) s.mat.dispose();
    for (const s of this.slams) { s.discMat.dispose(); s.ringMat.dispose(); }
    this.vortexSlot.funnelMat.dispose();
    this.vortexSlot.ringLowMat.dispose();
    this.vortexSlot.ringHighMat.dispose();
    this.singularitySlot.coreMat.dispose();
    this.singularitySlot.haloMat.dispose();
    this.singularitySlot.disk1Mat.dispose();
    this.singularitySlot.disk2Mat.dispose();
    for (const s of this.rifts) s.mat.dispose();
    this.group.clear();
  }
}
