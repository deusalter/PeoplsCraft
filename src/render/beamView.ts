// Pooled 3D Refractor Prism-Beam & Sculpted Crystalline Sentry Totem Renderer.
// Uses dark-core + clamped HDR (<= 2.2) custom GLSL shaders, animated directional energy chevrons,
// faceted crystalline bounce-vertex starburst flares, and sculpted hovering octahedron + spinning
// rune-halo Sentry Totem constructs (zero BoxGeometry, full GPU resource disposal).
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import {
  buildLoftedArmorGeo,
  easeOutExpo,
  setClampedRGB,
  type RGB,
} from './bossRig';

/** Strict HDR channel ceiling so bloom produces crisp neon rims instead of white washout. */
export const BEAM_HDR_CAP = 2.2;

const DEFAULT_BEAM_DUR = 0.42;
const UP_Y = new THREE.Vector3(0, 1, 0);

// ============================================================================
// 1. Custom GLSL Shaders (Dark-Core + Clamped HDR <= 2.2)
// ============================================================================

const PRISM_BEAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const PRISM_BEAM_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uAccentColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uBounce;
uniform float uLength;
uniform float uPeakCap;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);

  // Dark obsidian inner core spine framed by blazing prismatic Fresnel rim
  float coreSpine = pow(max(ndv, 0.0001), 2.0);
  float fresnelRim = pow(max(1.0 - ndv, 0.0001), 1.65);

  // Animated pulsing directional energy chevrons scrolling rapidly along the laser axis
  float wrapX = abs(fract(vUv.x * 2.0) - 0.5) * 2.0;
  float chevFreq = max(4.0, uLength * 1.15);
  float chevSpeed = 14.0 + uBounce * 3.5;
  float chevWave = sin(vUv.y * chevFreq - uTime * chevSpeed + wrapX * 3.4);
  float chevron = pow(max(0.0001, chevWave * 0.5 + 0.5), 5.0);

  // Secondary counter-spiral prismatic energy filament
  float ang = vUv.x * 6.2831853;
  float helix = pow(max(0.0001, sin(ang * 3.0 - vUv.y * (chevFreq * 0.75) - uTime * (chevSpeed * 0.85)) * 0.5 + 0.5), 7.0);

  // Sharp prismatic edge shimmer that intensifies with each pylon bounce
  float bounceBoost = 1.0 + clamp(uBounce, 0.0, 4.0) * 0.14;
  float pulse = 0.88 + 0.12 * sin(uTime * 28.0 + uBounce * 1.7);

  // Smooth end-cap taper & progressive lifetime dissolve
  float endFade = smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
  float prog = clamp(uProgress, 0.0, 1.0);
  float erode = 1.0 - smoothstep(0.62, 1.0, prog);

  vec3 darkCore = uCoreColor * (0.28 + 0.35 * (1.0 - coreSpine));
  vec3 rimGlow = mix(uRimColor, uAccentColor, clamp(chevron * 0.65 + uBounce * 0.14, 0.0, 1.0));
  vec3 col = mix(darkCore, rimGlow * bounceBoost * pulse, clamp(fresnelRim * 0.92 + chevron * 0.72 + helix * 0.48, 0.0, 1.0));
  col += uAccentColor * (chevron * 0.45 + helix * 0.3) * bounceBoost;
  col = min(col, vec3(min(uPeakCap, 2.2)));

  float alpha = clamp((0.55 + fresnelRim * 0.38 + chevron * 0.32) * endFade * erode * uOpacity, 0.0, 0.96);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const PRISM_FLARE_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;

void main() {
  vLocalPos = position;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const PRISM_FLARE_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uPeakCap;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndv, 0.0001), 1.8);

  vec3 keyDir = normalize(vec3(0.42, 0.80, 0.42));
  float facetLit = mix(0.32, 0.96, smoothstep(-0.3, 0.72, dot(N, keyDir)));

  float distFromCenter = length(vLocalPos);
  float tipGlow = smoothstep(0.18, 0.92, distFromCenter);
  float twinkle = 0.85 + 0.15 * sin(uTime * 22.0 + distFromCenter * 9.0);
  float fade = 1.0 - smoothstep(0.55, 1.0, clamp(uProgress, 0.0, 1.0));

  vec3 col = mix(uCoreColor * facetLit, uRimColor * (1.28 * twinkle), clamp(fresnel * 0.88 + tipGlow * 0.55, 0.0, 1.0));
  col = min(col, vec3(min(uPeakCap, 2.2)));

  float alpha = clamp((0.68 + fresnel * 0.3) * fade * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SENTRY_CRYSTAL_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;

void main() {
  vLocalPos = position;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SENTRY_CRYSTAL_FRAG = /* glsl */ `
uniform vec3 uBaseColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uPeakCap;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndv, 0.0001), 2.1);

  vec3 keyDir = normalize(vec3(0.38, 0.82, 0.43));
  float ndl = dot(N, keyDir);
  float facetLit = mix(0.28, 0.94, smoothstep(-0.3, 0.72, ndl));
  float spec = pow(max(dot(reflect(-keyDir, N), V), 0.0001), 16.0) * 0.36;

  // Etched glowing crystal fracture seams pulsing subtly over time
  float sA = sin(vLocalPos.x * 8.4 + vLocalPos.y * 6.8 - vLocalPos.z * 7.2 + uTime * 2.1);
  float sB = sin(vLocalPos.y * 10.2 - vLocalPos.x * 5.6 + vLocalPos.z * 6.4 - uTime * 1.5);
  float seam = clamp(
    pow(max(1.0 - abs(sA), 0.0001), 14.0) + pow(max(1.0 - abs(sB), 0.0001), 16.0) * 0.65,
    0.0,
    1.0
  );

  float pulse = 0.90 + 0.10 * sin(uTime * 3.6);
  vec3 body = uBaseColor * facetLit + uRimColor * spec;
  vec3 glow = uRimColor * (fresnel * 1.32 + seam * 1.05) * pulse;
  vec3 col = min(body + glow, vec3(min(uPeakCap, 2.2)));

  gl_FragColor = vec4(col, 0.96);
}
`;

const SENTRY_HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SENTRY_HALO_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uPeakCap;
varying vec2 vUv;

float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0 || r < 0.24) discard;
  float a = atan(p.y, p.x);

  float outerRing = 1.0 - smoothstep(0.008, 0.028, abs(r - 0.92));
  float innerRing = 1.0 - smoothstep(0.008, 0.026, abs(r - 0.62));
  float ticks = smoothstep(0.84, 0.96, cos((a + uTime * 0.9) * 18.0)) * step(0.66, r) * step(r, 0.88);
  vec2 pr = rot2(-uTime * 0.75) * p;
  float hexLine = (1.0 - smoothstep(0.008, 0.024, abs(hexDist(pr) - 0.76))) * step(r, 0.90);

  float inkBand = (1.0 - smoothstep(0.02, 0.08, abs(r - 0.92))) * 0.32
                + (1.0 - smoothstep(0.02, 0.07, abs(r - 0.62))) * 0.25;
  float lineMask = clamp(outerRing + innerRing * 0.9 + ticks * 0.85 + hexLine * 0.9, 0.0, 1.0);
  float sharp = smoothstep(0.22, 0.78, lineMask);

  vec3 col = mix(uCoreColor * 0.38, uRimColor * 1.45, sharp);
  col = min(col, vec3(min(uPeakCap, 2.2)));
  float alpha = clamp(inkBand + sharp * 0.92, 0.0, 0.94);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 2. Procedural Sculpted Geometry Builders (Zero BoxGeometry!)
// ============================================================================

/** Build twin crossed ribbon fins along +Y in [-0.5, 0.5] so beams read crisply from every angle. */
function buildCrossedBeamRibbonGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const planes = [
    { ax: 1, az: 0, nx: 0, nz: 1 },
    { ax: 0, az: 1, nx: 1, nz: 0 },
  ];

  for (let p = 0; p < planes.length; p++) {
    const { ax, az, nx, nz } = planes[p];
    const base = p * 4;
    positions.push(
      -ax, -0.5, -az,
      ax, -0.5, az,
      -ax, 0.5, -az,
      ax, 0.5, az,
    );
    for (let k = 0; k < 4; k++) normals.push(nx, 0, nz);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Build a multi-spike faceted crystalline starburst geometry (3 orthogonal stretched bipyramids). */
function buildCrystalStarburstGeo(): THREE.BufferGeometry {
  const positions: number[] = [];

  function pushSpike(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    len: number,
    w: number,
  ): void {
    const tips: [number, number, number][] = [
      [ax * len, ay * len, az * len],
      [-ax * len, -ay * len, -az * len],
    ];
    const ring: [number, number, number][] = [
      [bx * w, by * w, bz * w],
      [cx * w, cy * w, cz * w],
      [-bx * w, -by * w, -bz * w],
      [-cx * w, -cy * w, -cz * w],
    ];
    for (let i = 0; i < 4; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 4];
      // Upper pyramid face
      positions.push(tips[0][0], tips[0][1], tips[0][2], a[0], a[1], a[2], b[0], b[1], b[2]);
      // Lower pyramid face
      positions.push(tips[1][0], tips[1][1], tips[1][2], b[0], b[1], b[2], a[0], a[1], a[2]);
    }
  }

  // Primary 3-axis crystal star spikes + 2 diagonal prism spikes
  pushSpike(1, 0, 0, 0, 1, 0, 0, 0, 1, 0.95, 0.16);
  pushSpike(0, 1, 0, 0, 0, 1, 1, 0, 0, 0.95, 0.16);
  pushSpike(0, 0, 1, 1, 0, 0, 0, 1, 0, 0.95, 0.16);
  const invSqrt2 = Math.SQRT1_2;
  pushSpike(invSqrt2, invSqrt2, 0, -invSqrt2, invSqrt2, 0, 0, 0, 1, 0.68, 0.11);
  pushSpike(0, invSqrt2, invSqrt2, 1, 0, 0, 0, -invSqrt2, invSqrt2, 0.68, 0.11);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Build the hovering sculpted crystalline octahedron core for a Sentry Totem. */
function buildSentryOctahedronGeo(): THREE.BufferGeometry {
  const base: RGB = [0.06, 0.08, 0.16];
  const rim: RGB = [0.42, 0.88, 1.0];
  return buildLoftedArmorGeo(
    [
      { y: -0.62, rx: 0.02, rz: 0.02 },
      { y: -0.40, rx: 0.19, rz: 0.19, frontCrest: 0.04, backCrest: 0.04 },
      { y: -0.14, rx: 0.34, rz: 0.34, sideFlare: 0.16, frontCrest: 0.07, backCrest: 0.07 },
      { y: 0.0, rx: 0.42, rz: 0.42, sideFlare: 0.22, frontCrest: 0.09, backCrest: 0.09 },
      { y: 0.16, rx: 0.34, rz: 0.34, sideFlare: 0.16, frontCrest: 0.07, backCrest: 0.07 },
      { y: 0.44, rx: 0.18, rz: 0.18, frontCrest: 0.04, backCrest: 0.04 },
      { y: 0.68, rx: 0.02, rz: 0.02 },
    ],
    8,
    base,
    rim,
    { metallicSpec: 0.34 },
  );
}

/** Build an orbiting faceted crystal blade fin for a Sentry Totem. */
function buildSentryOrbitalShardGeo(): THREE.BufferGeometry {
  const base: RGB = [0.08, 0.10, 0.20];
  const rim: RGB = [0.55, 0.92, 1.0];
  return buildLoftedArmorGeo(
    [
      { y: -0.26, rx: 0.015, rz: 0.015 },
      { y: -0.06, rx: 0.09, rz: 0.06, frontCrest: 0.03 },
      { y: 0.06, rx: 0.11, rz: 0.07, sideFlare: 0.18, frontCrest: 0.04 },
      { y: 0.20, rx: 0.06, rz: 0.045 },
      { y: 0.34, rx: 0.012, rz: 0.012 },
    ],
    6,
    base,
    rim,
    { metallicSpec: 0.28 },
  );
}

/** Build the sculpted floating anchor spire beneath a Sentry Totem. */
function buildSentryPlinthGeo(): THREE.BufferGeometry {
  const base: RGB = [0.05, 0.06, 0.12];
  const rim: RGB = [0.35, 0.72, 0.95];
  return buildLoftedArmorGeo(
    [
      { y: -0.45, rx: 0.02, rz: 0.02 },
      { y: -0.22, rx: 0.14, rz: 0.14, sideFlare: 0.12 },
      { y: -0.05, rx: 0.24, rz: 0.24, sideFlare: 0.18, frontCrest: 0.04, backCrest: 0.04 },
      { y: 0.04, rx: 0.18, rz: 0.18 },
      { y: 0.08, rx: 0.04, rz: 0.04 },
    ],
    6,
    base,
    rim,
    { metallicSpec: 0.24 },
  );
}

// ============================================================================
// 3. Color Palette & Material Factories (Dark-Core + Clamped HDR <= 2.2)
// ============================================================================

const BOUNCE_ACCENT_HEX: readonly number[] = [
  0x7ef2ff,
  0x9a8cff,
  0xf27dff,
  0xff9a62,
  0xffe87a,
];

function computeClampedColors(hex: number, bounceIdx: number): {
  core: THREE.Color;
  rim: THREE.Color;
  accent: THREE.Color;
} {
  const base = new THREE.Color(hex);
  const core = new THREE.Color();
  setClampedRGB(core, 0.03 + base.r * 0.10, 0.02 + base.g * 0.09, 0.07 + base.b * 0.14, 0.55);

  const boost = 1.45 + clamp(bounceIdx, 0, 4) * 0.16;
  const rim = new THREE.Color();
  setClampedRGB(rim, base.r * boost, base.g * boost, base.b * boost, BEAM_HDR_CAP);

  const accSrc = new THREE.Color(BOUNCE_ACCENT_HEX[clamp(Math.floor(bounceIdx), 0, BOUNCE_ACCENT_HEX.length - 1)]);
  const accent = new THREE.Color();
  setClampedRGB(accent, accSrc.r * 1.85, accSrc.g * 1.85, accSrc.b * 1.85, BEAM_HDR_CAP);

  return { core, rim, accent };
}

function makePrismBeamMat(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: PRISM_BEAM_VERT,
    fragmentShader: PRISM_BEAM_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.04, 0.05, 0.12) },
      uRimColor: { value: new THREE.Color(0.65, 1.55, 1.85) },
      uAccentColor: { value: new THREE.Color(1.0, 1.85, 2.1) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0.96 },
      uBounce: { value: 0 },
      uLength: { value: 12 },
      uPeakCap: { value: BEAM_HDR_CAP },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'prism_beam';
  return mat;
}

function makePrismFlareMat(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: PRISM_FLARE_VERT,
    fragmentShader: PRISM_FLARE_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.06, 0.06, 0.14) },
      uRimColor: { value: new THREE.Color(1.0, 1.75, 2.15) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0.95 },
      uPeakCap: { value: BEAM_HDR_CAP },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'prism_flare';
  return mat;
}

function makeSentryCrystalMat(hex: number): THREE.ShaderMaterial {
  const { core, rim } = computeClampedColors(hex, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: SENTRY_CRYSTAL_VERT,
    fragmentShader: SENTRY_CRYSTAL_FRAG,
    uniforms: {
      uBaseColor: { value: core },
      uRimColor: { value: rim },
      uTime: { value: 0 },
      uPeakCap: { value: BEAM_HDR_CAP },
    },
    transparent: true,
    depthWrite: true,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'sentry_crystal';
  return mat;
}

function makeSentryHaloMat(hex: number): THREE.ShaderMaterial {
  const { core, accent } = computeClampedColors(hex, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: SENTRY_HALO_VERT,
    fragmentShader: SENTRY_HALO_FRAG,
    uniforms: {
      uCoreColor: { value: core },
      uRimColor: { value: accent },
      uTime: { value: 0 },
      uPeakCap: { value: BEAM_HDR_CAP },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'sentry_halo';
  return mat;
}

// ============================================================================
// 4. Pooled BeamView Class
// ============================================================================

interface BeamSlot {
  active: boolean;
  age: number;
  dur: number;
  bounceIdx: number;
  baseRadius: number;
  length: number;
  group: THREE.Group;
  beamPivot: THREE.Group;
  cylMesh: THREE.Mesh;
  ribbonMesh: THREE.Mesh;
  bounceFlareMesh: THREE.Mesh;
  endFlareMesh: THREE.Mesh;
  beamMat: THREE.ShaderMaterial;
  flareMat: THREE.ShaderMaterial;
}

interface SentryEntry {
  id: number;
  x: number;
  y: number;
  z: number;
  phase: number;
  group: THREE.Group;
  hoverGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  orbitGroup: THREE.Group;
  haloMesh: THREE.Mesh;
  plinthMesh: THREE.Mesh;
  crystalMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
}

export class BeamView {
  readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly maxSentries: number;
  private readonly beamPool: BeamSlot[] = [];
  private readonly sentries = new Map<number, SentryEntry>();

  // Shared pre-allocated geometries (zero BoxGeometry, zero per-spawn allocation)
  private readonly cylGeo: THREE.CylinderGeometry;
  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly starburstGeo: THREE.BufferGeometry;
  private readonly sentryOctaGeo: THREE.BufferGeometry;
  private readonly sentryShardGeo: THREE.BufferGeometry;
  private readonly sentryPlinthGeo: THREE.BufferGeometry;
  private readonly sentryHaloGeo: THREE.CircleGeometry;

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private disposed = false;

  constructor(scene: THREE.Scene, maxBeams = 24, maxSentries = 16) {
    this.scene = scene;
    this.maxSentries = Math.max(1, maxSentries);
    this.root.name = 'BeamViewRoot';

    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    this.ribbonGeo = buildCrossedBeamRibbonGeo();
    this.starburstGeo = buildCrystalStarburstGeo();
    this.sentryOctaGeo = buildSentryOctahedronGeo();
    this.sentryShardGeo = buildSentryOrbitalShardGeo();
    this.sentryPlinthGeo = buildSentryPlinthGeo();
    this.sentryHaloGeo = new THREE.CircleGeometry(0.92, 24);

    const beamCap = Math.max(1, maxBeams);
    for (let i = 0; i < beamCap; i++) {
      const slot = this.createBeamSlot();
      this.beamPool.push(slot);
      this.root.add(slot.group);
    }

    this.scene.add(this.root);
  }

  get activeBeamCount(): number {
    let n = 0;
    for (const s of this.beamPool) if (s.active) n++;
    return n;
  }

  get activeSentryCount(): number {
    return this.sentries.size;
  }

  hasSentry(id: number): boolean {
    return this.sentries.has(id);
  }

  getSentryGroup(id: number): THREE.Group | null {
    return this.sentries.get(id)?.group ?? null;
  }

  private createBeamSlot(): BeamSlot {
    const group = new THREE.Group();
    group.visible = false;

    const beamMat = makePrismBeamMat();
    const flareMat = makePrismFlareMat();

    const beamPivot = new THREE.Group();
    const cylMesh = new THREE.Mesh(this.cylGeo, beamMat);
    cylMesh.frustumCulled = false;
    cylMesh.renderOrder = 9;

    const ribbonMesh = new THREE.Mesh(this.ribbonGeo, beamMat);
    ribbonMesh.frustumCulled = false;
    ribbonMesh.renderOrder = 10;

    beamPivot.add(cylMesh, ribbonMesh);

    const bounceFlareMesh = new THREE.Mesh(this.starburstGeo, flareMat);
    bounceFlareMesh.frustumCulled = false;
    bounceFlareMesh.renderOrder = 11;
    bounceFlareMesh.visible = false;

    const endFlareMesh = new THREE.Mesh(this.starburstGeo, flareMat);
    endFlareMesh.frustumCulled = false;
    endFlareMesh.renderOrder = 11;

    group.add(beamPivot, bounceFlareMesh, endFlareMesh);

    return {
      active: false,
      age: 0,
      dur: DEFAULT_BEAM_DUR,
      bounceIdx: 0,
      baseRadius: 0.12,
      length: 1,
      group,
      beamPivot,
      cylMesh,
      ribbonMesh,
      bounceFlareMesh,
      endFlareMesh,
      beamMat,
      flareMat,
    };
  }

  private acquireBeamSlot(): BeamSlot {
    for (const s of this.beamPool) {
      if (!s.active) return s;
    }
    // Pool full: recycle the oldest active beam
    let oldest = this.beamPool[0];
    for (let i = 1; i < this.beamPool.length; i++) {
      if (this.beamPool[i].age > oldest.age) oldest = this.beamPool[i];
    }
    return oldest;
  }

  /**
   * Spawn a dark-core + prismatic HDR laser beam between `A` and `B`.
   * Higher `bounceIdx` (0..4) widens the beam, shifts the chevron accent toward high-energy
   * prismatic tones, and ignites a faceted crystalline starburst flare at the bounce vertex `A`.
   */
  spawnBeam(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color: number,
    bounceIdx = 0,
  ): void {
    if (this.disposed) return;

    this.tmpA.set(ax, ay, az);
    this.tmpB.set(bx, by, bz);
    this.tmpDir.subVectors(this.tmpB, this.tmpA);
    const len = this.tmpDir.length();
    if (len < 1e-3) return;

    const slot = this.acquireBeamSlot();
    const clampedBounce = clamp(bounceIdx, 0, 4);
    const { core, rim, accent } = computeClampedColors(color, clampedBounce);

    slot.active = true;
    slot.age = 0;
    slot.dur = DEFAULT_BEAM_DUR + clampedBounce * 0.05;
    slot.bounceIdx = clampedBounce;
    slot.baseRadius = 0.11 + clampedBounce * 0.026;
    slot.length = len;

    this.tmpMid.addVectors(this.tmpA, this.tmpB).multiplyScalar(0.5);
    this.tmpDir.divideScalar(len);
    this.tmpQuat.setFromUnitVectors(UP_Y, this.tmpDir);

    slot.beamPivot.position.copy(this.tmpMid);
    slot.beamPivot.quaternion.copy(this.tmpQuat);
    slot.cylMesh.scale.set(slot.baseRadius, len, slot.baseRadius);
    slot.ribbonMesh.scale.set(slot.baseRadius * 1.45, len, slot.baseRadius * 1.45);

    // Pylon refraction starburst at bounce vertex A when bounceIdx > 0
    slot.bounceFlareMesh.visible = clampedBounce > 0;
    slot.bounceFlareMesh.position.copy(this.tmpA);
    const bounceScale = 0.48 + clampedBounce * 0.13;
    slot.bounceFlareMesh.scale.setScalar(bounceScale);

    // Endpoint focus starburst at B
    slot.endFlareMesh.visible = true;
    slot.endFlareMesh.position.copy(this.tmpB);
    slot.endFlareMesh.scale.setScalar(0.34 + clampedBounce * 0.08);

    const bu = slot.beamMat.uniforms;
    (bu.uCoreColor.value as THREE.Color).copy(core);
    (bu.uRimColor.value as THREE.Color).copy(rim);
    (bu.uAccentColor.value as THREE.Color).copy(accent);
    bu.uProgress.value = 0;
    bu.uOpacity.value = 0.96;
    bu.uBounce.value = clampedBounce;
    bu.uLength.value = len;
    bu.uPeakCap.value = BEAM_HDR_CAP;

    const fu = slot.flareMat.uniforms;
    (fu.uCoreColor.value as THREE.Color).copy(core);
    (fu.uRimColor.value as THREE.Color).copy(accent);
    fu.uProgress.value = 0;
    fu.uOpacity.value = 0.96;
    fu.uPeakCap.value = BEAM_HDR_CAP;

    slot.group.visible = true;
  }

  /**
   * Spawn or update a floating sculpted crystalline Sentry Totem construct at `(x, y, z)`.
   * Features a faceted hovering octahedron core, 3 orbiting crystal shards, an inverted plinth
   * spire, and a spinning horizontal etched rune halo (zero BoxGeometry, clamped HDR <= 2.2).
   */
  spawnSentry(id: number, x: number, y: number, z: number, color: number): void {
    if (this.disposed) return;

    const existing = this.sentries.get(id);
    if (existing) {
      existing.x = x;
      existing.y = y;
      existing.z = z;
      existing.group.position.set(x, y, z);
      const { core, rim, accent } = computeClampedColors(color, 1);
      (existing.crystalMat.uniforms.uBaseColor.value as THREE.Color).copy(core);
      (existing.crystalMat.uniforms.uRimColor.value as THREE.Color).copy(rim);
      (existing.haloMat.uniforms.uCoreColor.value as THREE.Color).copy(core);
      (existing.haloMat.uniforms.uRimColor.value as THREE.Color).copy(accent);
      return;
    }

    // Evict oldest sentry if visual pool cap is reached
    if (this.sentries.size >= this.maxSentries) {
      const oldestKey = this.sentries.keys().next().value;
      if (oldestKey !== undefined) this.removeSentry(oldestKey);
    }

    const group = new THREE.Group();
    group.name = `SentryTotem_${id}`;
    group.position.set(x, y, z);

    const hoverGroup = new THREE.Group();
    hoverGroup.position.y = 1.05;
    group.add(hoverGroup);

    const crystalMat = makeSentryCrystalMat(color);
    const haloMat = makeSentryHaloMat(color);

    const coreMesh = new THREE.Mesh(this.sentryOctaGeo, crystalMat);
    coreMesh.frustumCulled = false;
    hoverGroup.add(coreMesh);

    // 3 orbiting sculpted faceted crystal shards
    const orbitGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(this.sentryShardGeo, crystalMat);
      shard.position.set(Math.cos(ang) * 0.62, 0.04, Math.sin(ang) * 0.62);
      shard.rotation.y = -ang;
      shard.rotation.z = 0.24;
      shard.frustumCulled = false;
      orbitGroup.add(shard);
    }
    hoverGroup.add(orbitGroup);

    // Spinning horizontal etched rune halo ring
    const haloMesh = new THREE.Mesh(this.sentryHaloGeo, haloMat);
    haloMesh.rotation.x = -Math.PI * 0.5;
    haloMesh.position.y = -0.18;
    haloMesh.frustumCulled = false;
    haloMesh.renderOrder = 7;
    hoverGroup.add(haloMesh);

    // Sculpted floating anchor spire below the octahedron
    const plinthMesh = new THREE.Mesh(this.sentryPlinthGeo, crystalMat);
    plinthMesh.position.y = 0.42;
    plinthMesh.frustumCulled = false;
    group.add(plinthMesh);

    this.root.add(group);
    this.sentries.set(id, {
      id,
      x,
      y,
      z,
      phase: (id * 1.6180339) % (Math.PI * 2),
      group,
      hoverGroup,
      coreMesh,
      orbitGroup,
      haloMesh,
      plinthMesh,
      crystalMat,
      haloMat,
    });
  }

  /** Remove and dispose materials for a deployed Sentry Totem visual by id. */
  removeSentry(id: number): void {
    const entry = this.sentries.get(id);
    if (!entry) return;
    this.root.remove(entry.group);
    entry.crystalMat.dispose();
    entry.haloMat.dispose();
    this.sentries.delete(id);
  }

  /** Advance active beams and animate floating Sentry Totems. */
  update(dt: number, time: number): void {
    if (this.disposed) return;

    // 1. Update pooled Refractor Prism-Beams
    for (const slot of this.beamPool) {
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.dur) {
        slot.active = false;
        slot.group.visible = false;
        continue;
      }

      const u = clamp(slot.age / slot.dur, 0, 1);
      const pop = easeOutExpo(Math.min(1, u * 5.0));
      const fade = 1 - smoothstep(0.42, 1.0, u);
      const rad = slot.baseRadius * (0.45 + 0.65 * pop) * (0.35 + 0.65 * fade);

      slot.cylMesh.scale.set(rad, slot.length, rad);
      slot.ribbonMesh.scale.set(rad * 1.48, slot.length, rad * 1.48);

      const bu = slot.beamMat.uniforms;
      bu.uTime.value = time;
      bu.uProgress.value = u;
      bu.uOpacity.value = 0.96 * fade;

      const fu = slot.flareMat.uniforms;
      fu.uTime.value = time;
      fu.uProgress.value = u;
      fu.uOpacity.value = 0.96 * fade;

      const flarePulse = (0.65 + 0.45 * pop) * (0.4 + 0.6 * fade);
      if (slot.bounceFlareMesh.visible) {
        const bs = (0.48 + slot.bounceIdx * 0.13) * flarePulse;
        slot.bounceFlareMesh.scale.setScalar(bs);
        slot.bounceFlareMesh.rotation.y = time * 4.2 + slot.bounceIdx;
        slot.bounceFlareMesh.rotation.z = time * 2.6;
      }
      const es = (0.34 + slot.bounceIdx * 0.08) * flarePulse;
      slot.endFlareMesh.scale.setScalar(es);
      slot.endFlareMesh.rotation.y = -time * 5.0;
      slot.endFlareMesh.rotation.x = time * 3.1;
    }

    // 2. Animate sculpted floating Sentry Totems
    for (const entry of this.sentries.values()) {
      const bob = Math.sin(time * 2.8 + entry.phase) * 0.13;
      entry.hoverGroup.position.y = 1.05 + bob;
      entry.coreMesh.rotation.y = time * 1.15 + entry.phase;
      entry.coreMesh.rotation.z = Math.sin(time * 1.9 + entry.phase) * 0.08;
      entry.orbitGroup.rotation.y = -time * 2.1 + entry.phase;
      entry.haloMesh.rotation.z = time * 1.45 + entry.phase;
      entry.plinthMesh.position.y = 0.42 - bob * 0.35;
      entry.plinthMesh.rotation.y = -time * 0.55 + entry.phase;

      entry.crystalMat.uniforms.uTime.value = time;
      entry.haloMat.uniforms.uTime.value = time;
    }
  }

  /** Clear all active beam slots and remove all floating Sentry Totems (e.g. on dim change or welcome). */
  clear(): void {
    if (this.disposed) return;
    for (const slot of this.beamPool) {
      slot.active = false;
      slot.age = 0;
      slot.group.visible = false;
    }
    for (const entry of this.sentries.values()) {
      this.root.remove(entry.group);
      entry.crystalMat.dispose();
      entry.haloMat.dispose();
    }
    this.sentries.clear();
  }

  /** Dispose all GPU geometries, materials, and scene graph nodes. Safe to call multiple times. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const slot of this.beamPool) {
      slot.active = false;
      slot.group.visible = false;
      slot.beamMat.dispose();
      slot.flareMat.dispose();
    }
    this.beamPool.length = 0;

    for (const entry of this.sentries.values()) {
      entry.crystalMat.dispose();
      entry.haloMat.dispose();
    }
    this.sentries.clear();

    this.scene.remove(this.root);
    this.root.clear();

    this.cylGeo.dispose();
    this.ribbonGeo.dispose();
    this.starburstGeo.dispose();
    this.sentryOctaGeo.dispose();
    this.sentryShardGeo.dispose();
    this.sentryPlinthGeo.dispose();
    this.sentryHaloGeo.dispose();
  }
}
