// Pooled 3D Night-Sky Shooting Stars, Sculpted Faceted Obsidian-Basalt Falling Meteoroids with
// Fractured Molten/Celestial Cores, Crisp Rune-Ring Impact Craters & Shockwave Pillars, and
// Ambient Overhead Starfall Shower Shards. Zero per-frame heap allocations; all HDR colors
// strictly clamped <= 2.2 RGB with dark-core contrast framing (no blown-out white additive wash).
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';
import { bakeSculptedGeo, setClampedRGB, type RGB } from './bossRig';

const STREAK_POOL = 12;
const SHOCKWAVE_POOL = 8;
const AMBIENT_POOL = 6;
const STREAK_DUR = 0.85;
const START_ALTITUDE = 65;
const MAX_HDR = 2.2;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

// ============================================================================
// Sculpted Faceted Meteor Crystal & Tapered Tail Geometry Builders
// ============================================================================

/**
 * Builds an asymmetrically faceted, charred obsidian-basalt meteoroid crust (pointed impact nose
 * toward -Y, armored craggy equatorial facets, tapered trailing rear toward +Y) with recessed
 * fissure channels where the glowing fractured crystal core erupts through.
 */
function buildMeteorCrustGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.78, r: 0.14, offX: 0.02, offZ: -0.01 },
    { y: -0.44, r: 0.56, offX: -0.04, offZ: 0.03 },
    { y: -0.08, r: 0.72, offX: 0.03, offZ: 0.04 },
    { y: 0.30, r: 0.62, offX: -0.02, offZ: -0.04 },
    { y: 0.64, r: 0.34, offX: 0.03, offZ: 0.02 },
  ];
  const sides = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const twist = r * 0.28;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + twist;
      // Alternating protruding basalt plates and recessed fracture valleys
      const plate = s % 2 === 0 ? 1.14 : 0.76;
      const crag = 1.0 + 0.14 * Math.sin(s * 3.1 + r * 2.3) + 0.08 * Math.cos(s * 5.0 - r * 1.7);
      const rad = ring.r * plate * crag;
      positions.push(ring.offX + Math.cos(a) * rad, ring.y, ring.offZ + Math.sin(a) * rad);
    }
  }

  const noseIdx = positions.length / 3;
  positions.push(0.01, -0.98, -0.01);
  const rearIdx = positions.length / 3;
  positions.push(-0.02, 0.88, 0.02);

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }
  // Cap pointed nose (-Y)
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    indices.push(noseIdx, s, sn);
  }
  // Cap tapered rear (+Y)
  const topRow = (rings.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    indices.push(rearIdx, topRow + sn, topRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, [0.065, 0.058, 0.088] as RGB, [0.30, 0.25, 0.40] as RGB, {
    aoStrength: 0.36,
    rimPower: 1.7,
    rimStrength: 0.52,
    metallicSpec: 0.32,
  });
}

/**
 * Builds the jagged glowing fractured molten/celestial crystal core protruding cleanly through
 * the recessed fissure channels of the obsidian basalt meteoroid crust.
 */
function buildMeteorCoreGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.90, r: 0.16 },
    { y: -0.46, r: 0.60 },
    { y: -0.02, r: 0.78 },
    { y: 0.42, r: 0.54 },
    { y: 0.82, r: 0.18 },
  ];
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    const twist = 0.36 + r * 0.48;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * Math.PI * 2 + twist;
      // Sharp faceted crystal blades poking through basalt seams
      const spire = s % 2 === 0 ? 1.24 : 0.62;
      positions.push(Math.cos(a) * ring.r * spire, ring.y, Math.sin(a) * ring.r * spire);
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

  // Cap pointed glowing crystal nose & trailing crown
  const noseIdx = positions.length / 3;
  positions.push(0, -1.14, 0);
  uvs.push(0.5, 0.0);
  for (let s = 0; s < sides; s++) {
    indices.push(noseIdx, s, s + 1);
  }
  const rearIdx = positions.length / 3;
  positions.push(0, 1.05, 0);
  uvs.push(0.5, 1.0);
  const topRow = (rings.length - 1) * stride;
  for (let s = 0; s < sides; s++) {
    indices.push(rearIdx, topRow + s + 1, topRow + s);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek 6-sided faceted celestial crystal shard for ambient overhead shooting stars.
 */
function buildAmbientShardGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.45, r: 0.04 },
    { y: -0.14, r: 0.24 },
    { y: 0.14, r: 0.20 },
    { y: 0.52, r: 0.03 },
  ];
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * Math.PI * 2 + r * 0.2;
      const facet = s % 2 === 0 ? 1.15 : 0.82;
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
 * Builds an elongated crossed two-plane tapered comet-wake ribbon extending from y = 0 (meteor nose)
 * to y = +length (trailing tip), with UV coordinates (u = across [0..1], v = along [0..1]) so our
 * dark-core + HDR-rim shader carves a crisp smoky inner wake framed by razor-bright plasma edges.
 */
function buildTaperedTailGeo(length: number, baseHalfWidth: number, segs = 10): THREE.BufferGeometry {
  const vertsPerPlane = (segs + 1) * 2;
  const pos = new Float32Array(vertsPerPlane * 2 * 3);
  const uv = new Float32Array(vertsPerPlane * 2 * 2);
  const idx: number[] = [];

  for (let plane = 0; plane < 2; plane++) {
    const baseVert = plane * vertsPerPlane;
    for (let i = 0; i <= segs; i++) {
      const v = i / segs; // 0 = meteor head, 1 = tapered tail tip
      const y = v * length;
      const hw = baseHalfWidth * Math.pow(1 - v, 1.32);

      const i0 = baseVert + i * 2;
      const i1 = i0 + 1;
      if (plane === 0) {
        pos[i0 * 3] = -hw; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
        pos[i1 * 3] = hw;  pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = 0;
      } else {
        pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = -hw;
        pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = hw;
      }

      uv[i0 * 2] = 0; uv[i0 * 2 + 1] = v;
      uv[i1 * 2] = 1; uv[i1 * 2 + 1] = v;

      if (i < segs) {
        idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

// ============================================================================
// Dark-Core + Clamped HDR-Rim Shaders (NormalBlending, Strictly <= 2.2 RGB)
// ============================================================================

const METEOR_CORE_VERT = /* glsl */ `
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

const METEOR_CORE_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uCore;
uniform vec3 uRim;
uniform float uOpacity;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.0);
  // Fractured volcanic/celestial magma bands coursing from hot nose (vUv.y ~ 0) to trailing crystal ridges
  float noseHeat = smoothstep(0.65, 0.0, vUv.y);
  float vein = pow(0.5 + 0.5 * sin(vUv.y * 18.0 - uTime * 14.0 + vUv.x * 12.566), 3.0);
  float crack = smoothstep(0.22, 0.78, vein * 0.65 + fresnel * 0.75 + noseHeat * 0.55);

  vec3 glow = mix(uCore, uRim, clamp(fresnel * 0.72 + noseHeat * 0.52, 0.0, 1.0));
  vec3 col = mix(uDark, glow, crack);
  col = min(col, vec3(2.2));

  float a = clamp((0.64 + 0.34 * crack) * uOpacity, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const TAIL_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TAIL_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uTime;
void main() {
  float ax = abs(vUv.x - 0.5) * 2.0; // 0 = centerline, 1 = outer edge
  float v = clamp(vUv.y, 0.0, 1.0);  // 0 = head, 1 = tail tip

  float lengthFade = pow(max(0.0, 1.0 - v), 1.45);
  float crossEnv = 1.0 - smoothstep(0.84, 1.0, ax);
  if (lengthFade * crossEnv < 0.006) discard;

  // Razor-sharp glowing plasma slipstream rims framing a smoky charred ember-core wake
  float rimBand = smoothstep(0.46, 0.84, ax) * crossEnv;
  float spineArc = exp(-pow(ax * 5.2, 2.0)) * smoothstep(0.58, 0.0, v);
  float stream = 0.74 + 0.26 * sin(v * 26.0 - uTime * 28.0 + ax * 4.0);
  float headHot = smoothstep(0.24, 0.0, v);

  float neonMask = clamp((rimBand * 0.92 + spineArc * 0.85 + headHot * 0.65) * stream, 0.0, 1.0);
  vec3 neonCol = mix(uColor, uHot, clamp(headHot * 0.72 + spineArc * 0.55 + rimBand * 0.35, 0.0, 1.0));
  vec3 col = mix(uDark, neonCol, smoothstep(0.18, 0.74, neonMask));
  col = min(col, vec3(2.2));

  float a = clamp((0.52 + 0.44 * neonMask) * lengthFade * crossEnv * uOpacity, 0.0, 0.94);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const CRATER_VERT = /* glsl */ `
out vec2 vPos;
void main() {
  vPos = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CRATER_FRAG = /* glsl */ `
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
  float rotA = ang + uTime * 0.9;
  float rotB = ang - uTime * 1.45;

  // Charred dark obsidian impact crater bed with outer dark ink outline
  float softEdge = 1.0 - smoothstep(0.975, 1.0, r);
  float outerDarkFrame = smoothstep(0.935, 0.975, r) * softEdge;
  float craterBed = (1.0 - smoothstep(0.86, 0.985, r)) * (0.64 + 0.24 * (1.0 - r));

  // Crisp expanding shockwave outer rim right inside the dark boundary
  float outerRing = smoothstep(0.84, 0.90, r) * (1.0 - smoothstep(0.935, 0.965, r));

  // Arcane segmented rune-ring band (r = 0.62 .. 0.78) + 12 crisp radial star-ticks
  float runeSegs = step(0.18, fract((rotA / 6.2831853) * 12.0));
  float runeBand = smoothstep(0.66, 0.69, r) * (1.0 - smoothstep(0.75, 0.78, r)) * runeSegs;
  float starTicks = pow(abs(cos(rotB * 6.0)), 40.0) * smoothstep(0.50, 0.56, r) * (1.0 - smoothstep(0.84, 0.88, r));

  // Hexagonal inner star-seal + radial scorched magma cracks radiating from crater core
  float hexR = r * (0.90 + 0.10 * cos(rotB * 6.0));
  float hexSeal = smoothstep(0.38, 0.415, hexR) * (1.0 - smoothstep(0.435, 0.47, hexR));
  float cracks = pow(abs(sin(ang * 7.0 + sin(r * 14.0) * 0.6)), 26.0) * smoothstep(0.08, 0.20, r) * (1.0 - smoothstep(0.62, 0.85, r));
  float centerEmber = smoothstep(0.22, 0.0, r) * (1.0 - uProgress * 0.55);

  float neonMask = clamp(outerRing * 1.12 + runeBand * 0.88 + starTicks * 0.82 + hexSeal * 0.90 + cracks * 0.78 + centerEmber * 0.95, 0.0, 1.0);
  float hot = clamp(outerRing * 0.82 + hexSeal * 0.70 + centerEmber * 0.88 + starTicks * 0.55, 0.0, 1.0);
  vec3 neonCol = mix(uColor, uHot, hot);

  vec3 col = mix(uDark, neonCol, smoothstep(0.16, 0.72, neonMask));
  col = mix(col, uDark * 0.55, outerDarkFrame * 0.9);
  col = min(col, vec3(2.2));

  float a = clamp(max(craterBed, neonMask * 0.95) * softEdge * uOpacity, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const STAR_RING_VERT = /* glsl */ `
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

const STAR_RING_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float pulse = 0.78 + 0.22 * sin(vUv.x * 37.6991 - uTime * 12.0);
  float crest = smoothstep(0.22, 0.68, ndv);
  vec3 neon = mix(uColor, uHot, crest * 0.72) * pulse;
  vec3 col = mix(uDark, neon, crest);
  col = min(col, vec3(2.2));
  float a = clamp((0.68 + 0.28 * crest) * uOpacity, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

const PILLAR_VERT = /* glsl */ `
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

const PILLAR_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uDark;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float v = clamp(vUv.y, 0.0, 1.0);
  float vEnv = smoothstep(0.0, 0.08, v) * (1.0 - smoothstep(0.55, 1.0, v));
  if (vEnv < 0.006) discard;

  // Dark scorched outer boundary framing a razor-sharp rising celestial plasma core
  float coreBand = smoothstep(0.22, 0.72, ndv);
  float riseRings = pow(0.5 + 0.5 * sin(v * 24.0 - uTime * 16.0), 4.0);
  float baseFlare = smoothstep(0.32, 0.0, v);

  float neonMask = clamp(coreBand * 0.88 + riseRings * 0.45 + baseFlare * 0.55, 0.0, 1.0);
  vec3 neon = mix(uColor, uHot, clamp(coreBand * 0.65 + baseFlare * 0.55, 0.0, 1.0));
  vec3 col = mix(uDark, neon, smoothstep(0.16, 0.60, neonMask));
  col = min(col, vec3(2.2));

  float a = clamp((0.55 + 0.40 * neonMask) * vEnv * uOpacity, 0.0, 0.92);
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
}
`;

interface StreakSlot {
  active: boolean;
  big: boolean;
  age: number;
  dur: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  group: THREE.Group;
  head: THREE.Mesh;
  halo: THREE.Mesh;
  tail: THREE.Mesh;
  headMat: THREE.MeshBasicMaterial;
  haloMat: THREE.ShaderMaterial;
  tailMat: THREE.ShaderMaterial;
}

interface ShockwaveSlot {
  active: boolean;
  big: boolean;
  age: number;
  dur: number;
  maxRadius: number;
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  pillar: THREE.Mesh;
  outerMat: THREE.ShaderMaterial;
  innerMat: THREE.ShaderMaterial;
  pillarMat: THREE.ShaderMaterial;
}

interface AmbientSlot {
  active: boolean;
  age: number;
  dur: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  group: THREE.Group;
  head: THREE.Mesh;
  tail: THREE.Mesh;
  headMat: THREE.ShaderMaterial;
  tailMat: THREE.ShaderMaterial;
}

export class StarfallView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly headGeo: THREE.BufferGeometry;
  private readonly haloGeo: THREE.BufferGeometry;
  private readonly tailGeo: THREE.BufferGeometry;
  private readonly shockOuterGeo: THREE.BufferGeometry;
  private readonly shockInnerGeo: THREE.BufferGeometry;
  private readonly pillarGeo: THREE.BufferGeometry;
  private readonly ambientHeadGeo: THREE.BufferGeometry;
  private readonly ambientTailGeo: THREE.BufferGeometry;

  private readonly streaks: StreakSlot[] = [];
  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly ambient: AmbientSlot[] = [];

  private _showerActive = false;
  private spawnSeq = 0;
  private ambientCd = 0;
  private ambientSeq = 0;
  private disposed = false;

  // Scratch vectors to avoid per-frame allocations
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    this.headGeo = buildMeteorCrustGeo();
    this.haloGeo = buildMeteorCoreGeo();
    this.tailGeo = buildTaperedTailGeo(15.5, 0.78, 10);
    this.shockOuterGeo = new THREE.CircleGeometry(1.0, 44);
    this.shockOuterGeo.rotateX(-Math.PI * 0.5);
    this.shockInnerGeo = new THREE.TorusGeometry(0.84, 0.062, 10, 32);
    this.pillarGeo = new THREE.CylinderGeometry(0.18, 0.72, 6.5, 10, 1, true);
    this.ambientHeadGeo = buildAmbientShardGeo();
    this.ambientTailGeo = buildTaperedTailGeo(11.5, 0.34, 8);

    for (let i = 0; i < STREAK_POOL; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      // Charred obsidian basalt outer crust (vertex-shaded, opaque/normal blended)
      const headMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: true,
      });
      // Glowing fractured molten/celestial crystal core protruding through obsidian seams
      const haloMat = new THREE.ShaderMaterial({
        vertexShader: METEOR_CORE_VERT,
        fragmentShader: METEOR_CORE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x0b050d) },
          uCore: { value: new THREE.Color(0xffffff) },
          uRim: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      // Dark-core + HDR-rimmed comet wake tail
      const tailMat = new THREE.ShaderMaterial({
        vertexShader: TAIL_VERT,
        fragmentShader: TAIL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x09060e) },
          uColor: { value: new THREE.Color(0xffffff) },
          uHot: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });

      const head = new THREE.Mesh(this.headGeo, headMat);
      const halo = new THREE.Mesh(this.haloGeo, haloMat);
      const tail = new THREE.Mesh(this.tailGeo, tailMat);
      head.frustumCulled = false;
      halo.frustumCulled = false;
      tail.frustumCulled = false;
      head.renderOrder = 7;
      halo.renderOrder = 8;
      tail.renderOrder = 8;

      g.add(head, halo, tail);
      this.group.add(g);
      this.streaks.push({
        active: false,
        big: false,
        age: 0,
        dur: STREAK_DUR,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        group: g,
        head,
        halo,
        tail,
        headMat,
        haloMat,
        tailMat,
      });
    }

    for (let i = 0; i < SHOCKWAVE_POOL; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      // Crisp rune-ring scorched obsidian crater disc
      const outerMat = new THREE.ShaderMaterial({
        vertexShader: CRATER_VERT,
        fragmentShader: CRATER_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x09060d) },
          uColor: { value: new THREE.Color(0xffffff) },
          uHot: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
      });
      // Dark-rimmed inner 3D shockwave torus
      const innerMat = new THREE.ShaderMaterial({
        vertexShader: STAR_RING_VERT,
        fragmentShader: STAR_RING_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x09060d) },
          uColor: { value: new THREE.Color(0xffffff) },
          uHot: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      // Dark-sheathed celestial impact sky-pillar
      const pillarMat = new THREE.ShaderMaterial({
        vertexShader: PILLAR_VERT,
        fragmentShader: PILLAR_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x09060d) },
          uColor: { value: new THREE.Color(0xffffff) },
          uHot: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });

      const ringOuter = new THREE.Mesh(this.shockOuterGeo, outerMat);
      ringOuter.frustumCulled = false;
      ringOuter.renderOrder = 8;

      const ringInner = new THREE.Mesh(this.shockInnerGeo, innerMat);
      ringInner.rotation.x = Math.PI * 0.5;
      ringInner.position.y = 0.06;
      ringInner.frustumCulled = false;
      ringInner.renderOrder = 8;

      const pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
      pillar.position.y = 3.25;
      pillar.frustumCulled = false;
      pillar.renderOrder = 8;

      g.add(ringOuter, ringInner, pillar);
      this.group.add(g);
      this.shockwaves.push({
        active: false,
        big: false,
        age: 0,
        dur: 0.6,
        maxRadius: 4.5,
        group: g,
        ringOuter,
        ringInner,
        pillar,
        outerMat,
        innerMat,
        pillarMat,
      });
    }

    for (let i = 0; i < AMBIENT_POOL; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const headMat = new THREE.ShaderMaterial({
        vertexShader: METEOR_CORE_VERT,
        fragmentShader: METEOR_CORE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x090710) },
          uCore: { value: new THREE.Color(0xffffff) },
          uRim: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const tailMat = new THREE.ShaderMaterial({
        vertexShader: TAIL_VERT,
        fragmentShader: TAIL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uDark: { value: new THREE.Color(0x090710) },
          uColor: { value: new THREE.Color(0xffffff) },
          uHot: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const head = new THREE.Mesh(this.ambientHeadGeo, headMat);
      const tail = new THREE.Mesh(this.ambientTailGeo, tailMat);
      head.frustumCulled = false;
      tail.frustumCulled = false;

      g.add(head, tail);
      this.group.add(g);
      this.ambient.push({
        active: false,
        age: 0,
        dur: 1.25,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        group: g,
        head,
        tail,
        headMat,
        tailMat,
      });
    }

    this.scene.add(this.group);
  }

  get showerActive(): boolean {
    return this._showerActive;
  }

  /** Number of currently active falling shooting-star / meteoroid impact streaks. */
  activeStreaks(): number {
    let n = 0;
    for (let i = 0; i < this.streaks.length; i++) {
      if (this.streaks[i].active) n++;
    }
    return n;
  }

  private acquireStreak(): StreakSlot {
    let oldest = this.streaks[0];
    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireShockwave(): ShockwaveSlot {
    let oldest = this.shockwaves[0];
    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireAmbient(): AmbientSlot {
    let oldest = this.ambient[0];
    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (!a.active) return a;
      if (a.age > oldest.age) oldest = a;
    }
    return oldest;
  }

  private spawnStreak(tx: number, ty: number, tz: number, big: boolean): void {
    const slot = this.acquireStreak();
    this.spawnSeq++;

    // Steep slanted descent from y + 65 down to the impact coordinates
    const angle = this.spawnSeq * 2.3999632; // golden angle spread
    const slant = big ? 24 : 18;
    const ox = Math.cos(angle) * slant;
    const oz = Math.sin(angle) * slant;

    slot.active = true;
    slot.big = big;
    slot.age = 0;
    slot.dur = STREAK_DUR;
    slot.startPos.set(tx + ox, ty + START_ALTITUDE, tz + oz);
    slot.endPos.set(tx, ty, tz);

    // Orient +Y along the vector from impact back toward sky start so the tail trails cleanly behind
    this.tmpDir.subVectors(slot.startPos, slot.endPos).normalize();
    this.tmpQuat.setFromUnitVectors(UP_AXIS, this.tmpDir);
    slot.group.quaternion.copy(this.tmpQuat);
    slot.group.position.copy(slot.startPos);

    if (big) {
      // Charred crimson-obsidian colossal meteoroid + fractured molten-violet HDR core (<= 2.2)
      setClampedRGB(slot.headMat.color, 1.05, 0.86, 0.98, 1.25);
      setClampedRGB(slot.haloMat.uniforms.uDark.value as THREE.Color, 0.09, 0.02, 0.06, 0.5);
      setClampedRGB(slot.haloMat.uniforms.uCore.value as THREE.Color, 2.05, 0.42, 1.25, MAX_HDR);
      setClampedRGB(slot.haloMat.uniforms.uRim.value as THREE.Color, 2.18, 1.18, 1.55, MAX_HDR);

      setClampedRGB(slot.tailMat.uniforms.uDark.value as THREE.Color, 0.08, 0.02, 0.08, 0.5);
      setClampedRGB(slot.tailMat.uniforms.uColor.value as THREE.Color, 1.92, 0.34, 1.48, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uHot.value as THREE.Color, 2.18, 1.25, 1.65, MAX_HDR);

      slot.head.scale.setScalar(2.35);
      slot.halo.scale.setScalar(2.42);
      slot.tail.scale.set(2.2, 1.75, 2.2);
    } else {
      // Dark star-basalt shard + fractured turquoise-gold celestial core (<= 2.2)
      setClampedRGB(slot.headMat.color, 0.88, 1.02, 1.12, 1.25);
      setClampedRGB(slot.haloMat.uniforms.uDark.value as THREE.Color, 0.02, 0.06, 0.09, 0.5);
      setClampedRGB(slot.haloMat.uniforms.uCore.value as THREE.Color, 0.52, 1.92, 2.10, MAX_HDR);
      setClampedRGB(slot.haloMat.uniforms.uRim.value as THREE.Color, 2.15, 1.82, 0.92, MAX_HDR);

      setClampedRGB(slot.tailMat.uniforms.uDark.value as THREE.Color, 0.02, 0.05, 0.09, 0.5);
      setClampedRGB(slot.tailMat.uniforms.uColor.value as THREE.Color, 0.42, 1.72, 2.08, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uHot.value as THREE.Color, 2.12, 1.85, 1.05, MAX_HDR);

      slot.head.scale.setScalar(1.0);
      slot.halo.scale.setScalar(1.04);
      slot.tail.scale.set(1.0, 1.0, 1.0);
    }

    slot.headMat.opacity = 1;
    slot.haloMat.uniforms.uOpacity.value = 0.94;
    slot.tailMat.uniforms.uOpacity.value = 0.94;
    slot.group.visible = true;
  }

  private spawnShockwave(x: number, y: number, z: number, big: boolean): void {
    const slot = this.acquireShockwave();
    slot.active = true;
    slot.big = big;
    slot.age = 0;
    slot.dur = big ? 0.9 : 0.55;
    slot.maxRadius = big ? 11.5 : 4.6;

    slot.group.position.set(x, y + 0.14, z);
    slot.ringOuter.scale.set(0.35, 1, 0.35);
    slot.ringInner.scale.setScalar(0.25);
    slot.pillar.scale.set(big ? 1.8 : 0.85, big ? 2.4 : 1.0, big ? 1.8 : 0.85);

    if (big) {
      setClampedRGB(slot.outerMat.uniforms.uDark.value as THREE.Color, 0.07, 0.02, 0.06, 0.5);
      setClampedRGB(slot.outerMat.uniforms.uColor.value as THREE.Color, 2.02, 0.36, 1.38, MAX_HDR);
      setClampedRGB(slot.outerMat.uniforms.uHot.value as THREE.Color, 2.18, 1.26, 1.62, MAX_HDR);

      setClampedRGB(slot.innerMat.uniforms.uDark.value as THREE.Color, 0.08, 0.02, 0.07, 0.5);
      setClampedRGB(slot.innerMat.uniforms.uColor.value as THREE.Color, 2.05, 0.48, 1.42, MAX_HDR);
      setClampedRGB(slot.innerMat.uniforms.uHot.value as THREE.Color, 2.18, 1.32, 1.68, MAX_HDR);

      setClampedRGB(slot.pillarMat.uniforms.uDark.value as THREE.Color, 0.06, 0.02, 0.07, 0.5);
      setClampedRGB(slot.pillarMat.uniforms.uColor.value as THREE.Color, 1.88, 0.34, 1.46, MAX_HDR);
      setClampedRGB(slot.pillarMat.uniforms.uHot.value as THREE.Color, 2.16, 1.20, 1.64, MAX_HDR);
    } else {
      setClampedRGB(slot.outerMat.uniforms.uDark.value as THREE.Color, 0.02, 0.05, 0.08, 0.5);
      setClampedRGB(slot.outerMat.uniforms.uColor.value as THREE.Color, 0.45, 1.82, 2.08, MAX_HDR);
      setClampedRGB(slot.outerMat.uniforms.uHot.value as THREE.Color, 2.15, 1.82, 0.94, MAX_HDR);

      setClampedRGB(slot.innerMat.uniforms.uDark.value as THREE.Color, 0.02, 0.05, 0.08, 0.5);
      setClampedRGB(slot.innerMat.uniforms.uColor.value as THREE.Color, 0.52, 1.86, 2.12, MAX_HDR);
      setClampedRGB(slot.innerMat.uniforms.uHot.value as THREE.Color, 2.15, 1.86, 0.98, MAX_HDR);

      setClampedRGB(slot.pillarMat.uniforms.uDark.value as THREE.Color, 0.02, 0.05, 0.09, 0.5);
      setClampedRGB(slot.pillarMat.uniforms.uColor.value as THREE.Color, 0.44, 1.75, 2.05, MAX_HDR);
      setClampedRGB(slot.pillarMat.uniforms.uHot.value as THREE.Color, 2.10, 1.82, 1.05, MAX_HDR);
    }

    slot.outerMat.uniforms.uOpacity.value = 0.96;
    slot.outerMat.uniforms.uProgress.value = 0;
    slot.innerMat.uniforms.uOpacity.value = 0.94;
    slot.pillarMat.uniforms.uOpacity.value = 0.85;
    slot.group.visible = true;
  }

  private spawnAmbientStreak(camPos: { x: number; y: number; z: number }): void {
    const slot = this.acquireAmbient();
    this.ambientSeq++;
    const a = this.ambientSeq * 1.913;
    const r = 52 + ((this.ambientSeq * 29) % 76);
    const alt = 76 + ((this.ambientSeq * 17) % 36);
    const sx = camPos.x + Math.cos(a) * r;
    const sy = camPos.y + alt;
    const sz = camPos.z + Math.sin(a) * r;

    const travelA = a + 1.35;
    const travelDist = 42 + ((this.ambientSeq * 13) % 24);
    slot.active = true;
    slot.age = 0;
    slot.dur = 1.15 + ((this.ambientSeq * 7) % 5) * 0.1;
    slot.startPos.set(sx, sy, sz);
    slot.endPos.set(sx + Math.cos(travelA) * travelDist, sy - 16, sz + Math.sin(travelA) * travelDist);

    this.tmpDir.subVectors(slot.startPos, slot.endPos).normalize();
    this.tmpQuat.setFromUnitVectors(UP_AXIS, this.tmpDir);
    slot.group.quaternion.copy(this.tmpQuat);
    slot.group.position.copy(slot.startPos);

    if (this.ambientSeq % 3 === 0) {
      setClampedRGB(slot.headMat.uniforms.uDark.value as THREE.Color, 0.05, 0.02, 0.09, 0.5);
      setClampedRGB(slot.headMat.uniforms.uCore.value as THREE.Color, 1.55, 0.72, 2.08, MAX_HDR);
      setClampedRGB(slot.headMat.uniforms.uRim.value as THREE.Color, 2.05, 1.35, 2.15, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uDark.value as THREE.Color, 0.05, 0.02, 0.09, 0.5);
      setClampedRGB(slot.tailMat.uniforms.uColor.value as THREE.Color, 1.48, 0.68, 2.05, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uHot.value as THREE.Color, 2.02, 1.40, 2.15, MAX_HDR);
    } else if (this.ambientSeq % 2 === 0) {
      setClampedRGB(slot.headMat.uniforms.uDark.value as THREE.Color, 0.08, 0.05, 0.02, 0.5);
      setClampedRGB(slot.headMat.uniforms.uCore.value as THREE.Color, 2.02, 1.68, 0.72, MAX_HDR);
      setClampedRGB(slot.headMat.uniforms.uRim.value as THREE.Color, 2.15, 1.92, 1.18, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uDark.value as THREE.Color, 0.08, 0.05, 0.02, 0.5);
      setClampedRGB(slot.tailMat.uniforms.uColor.value as THREE.Color, 1.95, 1.62, 0.68, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uHot.value as THREE.Color, 2.14, 1.92, 1.15, MAX_HDR);
    } else {
      setClampedRGB(slot.headMat.uniforms.uDark.value as THREE.Color, 0.02, 0.06, 0.09, 0.5);
      setClampedRGB(slot.headMat.uniforms.uCore.value as THREE.Color, 0.48, 1.82, 2.08, MAX_HDR);
      setClampedRGB(slot.headMat.uniforms.uRim.value as THREE.Color, 1.32, 2.05, 2.16, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uDark.value as THREE.Color, 0.02, 0.06, 0.09, 0.5);
      setClampedRGB(slot.tailMat.uniforms.uColor.value as THREE.Color, 0.45, 1.76, 2.05, MAX_HDR);
      setClampedRGB(slot.tailMat.uniforms.uHot.value as THREE.Color, 1.35, 2.05, 2.16, MAX_HDR);
    }
    slot.headMat.uniforms.uOpacity.value = 0;
    slot.tailMat.uniforms.uOpacity.value = 0;
    slot.group.visible = true;
  }

  /**
   * Handle a Starfall simulation FX event:
   * - `0`: end shower
   * - `1`: start shower
   * - `2`: fallen star streak to `(tx, ty, tz)`
   * - `3`: colossal meteorite crash to `(tx, ty, tz)`
   */
  onEvent(kind: number, tx: number, ty: number, tz: number, big: boolean): void {
    if (this.disposed) return;
    if (kind === 0) {
      this._showerActive = false;
      return;
    }
    if (kind === 1) {
      this._showerActive = true;
      this.ambientCd = 0;
      return;
    }
    if (kind === 2) {
      this.spawnStreak(tx, ty, tz, big);
      return;
    }
    if (kind === 3) {
      this.spawnStreak(tx, ty, tz, true);
    }
  }

  update(dt: number, time: number, camPos: { x: number; y: number; z: number }): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    // Update falling star & colossal meteoroid streaks
    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        s.headMat.opacity = 0;
        s.haloMat.uniforms.uOpacity.value = 0;
        s.tailMat.uniforms.uOpacity.value = 0;
        this.spawnShockwave(s.endPos.x, s.endPos.y, s.endPos.z, s.big);
        continue;
      }

      const u = clamp(s.age / s.dur, 0, 1);
      // Accelerating gravity curve for punchy impact feel
      const fall = u * u * 0.4 + u * 0.6;
      s.group.position.lerpVectors(s.startPos, s.endPos, fall);

      // Spin obsidian basalt crust & locked fractured crystal core smoothly along the flight axis
      const spin = time * (s.big ? 6.8 : 5.4) + i * 1.3;
      s.head.rotation.set(0.18 * Math.sin(spin * 0.5), spin, 0.14 * Math.cos(spin * 0.4));
      s.halo.rotation.copy(s.head.rotation);
      const pulse = 0.96 + 0.08 * Math.sin(time * 24 + i * 2.1);
      s.halo.scale.setScalar((s.big ? 2.42 : 1.04) * pulse);

      const entryFade = u < 0.08 ? u / 0.08 : 1;
      s.headMat.opacity = entryFade;
      s.haloMat.uniforms.uOpacity.value = entryFade * 0.94;
      s.haloMat.uniforms.uTime.value = time;
      s.tailMat.uniforms.uOpacity.value = entryFade * (0.94 - u * 0.16);
      s.tailMat.uniforms.uTime.value = time;
    }

    // Update ground rune-ring impact craters & shockwave pillars
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.age += step;
      if (sw.age >= sw.dur) {
        sw.active = false;
        sw.group.visible = false;
        sw.outerMat.uniforms.uOpacity.value = 0;
        sw.innerMat.uniforms.uOpacity.value = 0;
        sw.pillarMat.uniforms.uOpacity.value = 0;
        continue;
      }
      const u = clamp(sw.age / sw.dur, 0, 1);
      const ease = 1 - Math.exp(-u * 6.2);
      const rOuter = lerp(0.35, sw.maxRadius, ease);
      const rInner = lerp(0.25, sw.maxRadius * 0.72, ease);
      sw.ringOuter.scale.set(rOuter, 1, rOuter);
      sw.ringInner.scale.setScalar(rInner);
      sw.ringInner.rotation.z = u * 2.8;

      const pillarFade = Math.pow(1 - u, 2.2);
      const ringFade = Math.pow(1 - u, 1.40);
      sw.outerMat.uniforms.uOpacity.value = ringFade * 0.96;
      sw.outerMat.uniforms.uProgress.value = u;
      sw.outerMat.uniforms.uTime.value = time;
      sw.innerMat.uniforms.uOpacity.value = ringFade * 0.92;
      sw.innerMat.uniforms.uTime.value = time;
      sw.pillarMat.uniforms.uOpacity.value = pillarFade * 0.84;
      sw.pillarMat.uniforms.uTime.value = time;

      const pWid = (sw.big ? 1.8 : 0.85) * (1 + u * 0.8);
      const pHt = (sw.big ? 2.4 : 1.0) * (1 - u * 0.45);
      sw.pillar.scale.set(pWid, Math.max(0.1, pHt), pWid);
    }

    // Ambient overhead shimmering sky-streaks while shower is active
    if (this._showerActive) {
      this.ambientCd -= step;
      if (this.ambientCd <= 0) {
        this.ambientCd = 0.72;
        this.spawnAmbientStreak(camPos);
      }
    }

    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (!a.active) continue;
      a.age += step;
      if (a.age >= a.dur) {
        a.active = false;
        a.group.visible = false;
        a.headMat.uniforms.uOpacity.value = 0;
        a.tailMat.uniforms.uOpacity.value = 0;
        continue;
      }
      const u = clamp(a.age / a.dur, 0, 1);
      a.group.position.lerpVectors(a.startPos, a.endPos, u);
      const fade = Math.sin(u * Math.PI);
      const op = fade * (this._showerActive ? 0.84 : 0.40);
      a.headMat.uniforms.uOpacity.value = op;
      a.headMat.uniforms.uTime.value = time;
      a.tailMat.uniforms.uOpacity.value = op;
      a.tailMat.uniforms.uTime.value = time;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._showerActive = false;
    this.group.visible = false;
    this.scene.remove(this.group);

    this.headGeo.dispose();
    this.haloGeo.dispose();
    this.tailGeo.dispose();
    this.shockOuterGeo.dispose();
    this.shockInnerGeo.dispose();
    this.pillarGeo.dispose();
    this.ambientHeadGeo.dispose();
    this.ambientTailGeo.dispose();

    for (let i = 0; i < this.streaks.length; i++) {
      this.streaks[i].active = false;
      this.streaks[i].headMat.dispose();
      this.streaks[i].haloMat.dispose();
      this.streaks[i].tailMat.dispose();
    }
    for (let i = 0; i < this.shockwaves.length; i++) {
      this.shockwaves[i].active = false;
      this.shockwaves[i].outerMat.dispose();
      this.shockwaves[i].innerMat.dispose();
      this.shockwaves[i].pillarMat.dispose();
    }
    for (let i = 0; i < this.ambient.length; i++) {
      this.ambient[i].active = false;
      this.ambient[i].headMat.dispose();
      this.ambient[i].tailMat.dispose();
    }
  }
}
