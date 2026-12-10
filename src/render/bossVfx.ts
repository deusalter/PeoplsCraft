// Arena-scale procedural 3D VFX for boss encounters: expanding translucent shockwave domes,
// ground-hugging energy rings, sky-to-ground jagged lightning / judgement pillars, sequential
// erupting ground-fissure spikes, sustained 3D arena floor-hazard discs, 3D attack telegraphs
// (charge dash-corridor runways & filling slam landing-zone reticles), and bespoke superboss
// 3D meshes (spinning sandstorm cyclone vortex, gravitational singularity black hole, and
// jagged dimensional rift slash-planes). Fully pre-pooled with zero per-frame allocations.
import * as THREE from 'three';

const DOME_POOL = 10;
const RING_POOL = 16;
const BOLT_POOL = 18;
const BOLT_SEGS = 4;
const FISSURE_POOL = 32;
const LANE_POOL = 4;
const SLAM_POOL = 4;
const RIFT_POOL = 4;

const WHITE = new THREE.Color(0xffffff);
const TMP_COL = new THREE.Color();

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
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.1);
  float baseRim = smoothstep(0.32, 0.0, abs(vLocal.y)) * 0.85;
  float ripple = 0.84 + 0.16 * sin(vLocal.y * 20.0 - uTime * 11.0 + uProgress * 6.0);
  float shell = (0.16 + 0.84 * fresnel + baseRim) * ripple;
  vec3 col = mix(uColor, uCore, clamp(fresnel * 0.72 + baseRim * 0.5, 0.0, 1.0));
  float a = clamp(shell * uOpacity, 0.0, 1.0);
  if (a < 0.005) discard;
  gl_FragColor = vec4(col * a, a);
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
uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uOpacity;
uniform float uTime;
void main() {
  float r = length(vPos);
  if (r > 1.0) discard;
  float ang = atan(vPos.y, vPos.x);
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 1.75);
  // Concentric burning shock-rings racing outward + secondary harmonic ripples
  float rings = pow(0.5 + 0.5 * sin(r * 28.0 - uTime * 6.8), 2.4);
  float wave2 = 0.5 + 0.5 * sin(r * 13.0 - uTime * 3.8 + sin(ang * 5.0 + uTime * 1.6) * 0.85);
  // Procedural fiery magma / void-eclipse energy turbulence
  float swirl = sin(vPos.x * 9.5 + sin(vPos.y * 7.5 + uTime * 2.2) * 1.4 - uTime * 2.6)
              * cos(vPos.y * 9.5 - sin(vPos.x * 7.5 - uTime * 1.9) * 1.4 + uTime * 2.1);
  float cells = clamp(smoothstep(-0.25, 0.85, swirl) * 0.65 + 0.35 * (0.5 + 0.5 * sin(ang * 8.0 + r * 14.0 - uTime * 4.4)), 0.0, 1.0);
  float outerRim = smoothstep(0.80, 0.99, r) * (0.76 + 0.24 * sin(ang * 16.0 - uTime * 8.2));
  float centerCore = smoothstep(0.32, 0.0, r) * (0.45 + 0.25 * sin(uTime * 6.0));
  float softEdge = 1.0 - smoothstep(0.955, 1.0, r);
  float energy = (0.20 + 0.42 * rings + 0.20 * wave2 + 0.28 * cells + 0.95 * outerRim + centerCore + 0.34 * fresnel) * softEdge;
  float hot = clamp(rings * 0.55 + outerRim * 0.85 + cells * 0.32 + centerCore * 0.5 + fresnel * 0.25, 0.0, 1.0);
  vec3 col = mix(uColor, uAccent, hot);
  float a = clamp(energy * uOpacity, 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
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
  // Soft feathered fade at origin and sleek taper at far tip
  float startFade = smoothstep(0.0, 0.055, y);
  float tipFade = 1.0 - smoothstep(0.78, 1.0, y);
  float env = startFade * tipFade;

  // Blazing outer side-rails marking the exact lethal width of the dash
  float rail = smoothstep(0.83, 0.93, ax) * (1.0 - smoothstep(0.975, 1.0, ax));
  float railCore = smoothstep(0.89, 0.94, ax) * (1.0 - smoothstep(0.96, 0.995, ax));
  float railPulse = 0.78 + 0.22 * sin(y * uAspect * 7.0 - uScroll * 5.2);

  // Forward-marching V-shaped danger chevrons racing from origin toward tip
  float cCoord = fract((y * uAspect * 0.62 + ax * 0.50) - uScroll * 0.62);
  float chev = smoothstep(0.56, 0.83, cCoord) * (1.0 - smoothstep(0.85, 0.96, cCoord));
  chev *= (1.0 - smoothstep(0.75, 0.89, ax));

  // Filling core energy wave + leading charge-front bar + lock-on flash (> 0.75)
  float fillMask = 1.0 - smoothstep(uProgress - 0.10, uProgress + 0.04, y);
  float front = exp(-pow((y - uProgress) * 14.0, 2.0)) * (1.0 - smoothstep(0.84, 0.94, ax));
  float lockAmt = smoothstep(0.74, 0.98, uProgress);
  float flash = 0.5 + 0.5 * sin(uTime * 36.0);

  float inside = 1.0 - smoothstep(0.84, 0.96, ax);
  float baseGlow = (0.14 + 0.18 * uProgress + 0.24 * fillMask * uProgress) * inside;
  float energy = (baseGlow + chev * (0.72 + 0.46 * uProgress) + rail * (0.98 + 0.36 * uProgress) * railPulse + front * 0.52) * env;
  float hot = clamp(railCore * 0.94 + chev * (0.38 + 0.48 * uProgress) + front * 0.65 + lockAmt * (0.38 + 0.48 * flash), 0.0, 1.0);
  vec3 col = mix(uColor, uHot, hot);
  float a = clamp(energy * uOpacity * (1.0 + lockAmt * 0.34 * flash), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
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

  // Crisp outer danger boundary ring at r = 1.0
  float outerRing = smoothstep(0.88, 0.96, r) * (1.0 - smoothstep(0.985, 1.0, r));
  float outerCore = smoothstep(0.92, 0.965, r) * (1.0 - smoothstep(0.98, 1.0, r));

  // Expanding inner fill-disc whose radius matches clamp(uProgress, 0.05, 1.0) with razor-bright leading shock-edge
  float fillR = clamp(uProgress, 0.05, 1.0);
  float inFill = 1.0 - smoothstep(fillR - 0.025, fillR + 0.008, r);
  float fillGrad = inFill * (0.18 + 0.36 * pow(clamp(r / fillR, 0.0, 1.0), 1.8));
  float leadEdge = exp(-pow((r - fillR) * 26.0, 2.0));

  // Subtle rotating crosshair spokes, 8 perimeter target ticks & center bullseye
  float cross4 = pow(abs(cos(rotAng * 2.0)), 32.0);
  float crosshair = cross4 * smoothstep(0.14, 0.24, r) * (1.0 - smoothstep(0.91, 0.97, r)) * 0.34;
  float ticks8 = pow(abs(cos(rotAng * 4.0)), 44.0) * smoothstep(0.76, 0.82, r) * (1.0 - smoothstep(0.93, 0.97, r));
  float centerDot = smoothstep(0.085, 0.02, r) * 0.48;

  // Bright white-gold warning pulse when impact is imminent (uProgress > 0.80)
  float warn = smoothstep(0.80, 0.98, uProgress);
  float pulse = 0.5 + 0.5 * sin(uTime * 38.0);

  float softEdge = 1.0 - smoothstep(0.975, 1.0, r);
  float energy = (0.09 + fillGrad + leadEdge * 1.18 + outerRing * 0.95 + crosshair + ticks8 * 0.65 + centerDot) * softEdge;
  float hot = clamp(leadEdge * 0.95 + outerCore * 0.84 + ticks8 * 0.50 + centerDot * 0.52 + warn * (0.42 + 0.50 * pulse), 0.0, 1.0);
  vec3 col = mix(uColor, uHot, hot);
  float a = clamp(energy * uOpacity * (1.0 + warn * 0.36 * pulse), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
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
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float y = clamp(vUv.y, 0.0, 1.0);
  float ang = atan(vLocal.z, vLocal.x);
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 1.9);

  // Rapidly spiraling diagonal sand/wind bands racing upward along the funnel wall
  float speed = 1.0 + uProgress * 0.9;
  float s1 = pow(0.5 + 0.5 * sin(ang * 5.0 - y * 18.0 - uTime * 11.5 * speed), 2.4);
  float s2 = pow(0.5 + 0.5 * sin(ang * 10.0 - y * 31.0 - uTime * 17.0 * speed + 1.4), 3.0);
  float grit = 0.5 + 0.5 * sin(ang * 19.0 - y * 44.0 - uTime * 23.0 * speed);

  // Feathered vertical envelope + bright ground-scour contact rim
  float botFade = smoothstep(0.0, 0.10, y);
  float topFade = 1.0 - smoothstep(0.72, 1.0, y);
  float env = botFade * topFade;
  float baseScour = smoothstep(0.24, 0.0, y) * botFade * 0.9;

  float bands = 0.16 + 0.54 * s1 + 0.42 * s2 + 0.14 * grit;
  float shell = (bands * (0.45 + 0.95 * fresnel) + baseScour + fresnel * 0.68) * env;
  float hot = clamp(s2 * 0.72 + fresnel * 0.58 + baseScour * 0.65, 0.0, 1.0);
  vec3 col = mix(uColor, uHot, hot);
  float a = clamp(shell * uOpacity, 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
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
uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  // Blazing photon-sphere gravitational lensing Fresnel rim
  float rim = pow(1.0 - ndv, 2.35);
  float razorRim = pow(1.0 - ndv, 5.2);
  float ang = atan(vLocal.z, vLocal.x);
  float spinRate = 5.5 + uProgress * 12.0;
  float warp = 0.5 + 0.5 * sin(ang * 5.0 + vLocal.y * 7.5 - uTime * spinRate);
  float shear = 0.5 + 0.5 * cos(ang * 9.0 - vLocal.y * 11.0 + uTime * (spinRate * 1.35));

  // Violent critical surge right before gravity-reversal detonation
  float crit = smoothstep(0.76, 1.0, uProgress);
  float strobe = 0.5 + 0.5 * sin(uTime * 46.0);

  float energy = rim * (0.62 + 0.52 * warp + 0.34 * shear) + razorRim * (1.25 + 0.65 * crit * strobe);
  float hot = clamp(razorRim * 0.95 + warp * 0.35 + crit * (0.35 + 0.45 * strobe), 0.0, 1.0);
  vec3 col = mix(uColor, uAccent, hot);
  float a = clamp(energy * uOpacity, 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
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
  float lenMask = 1.0 - smoothstep(openSpan * 0.72, openSpan, cx);
  if (lenMask < 0.002) discard;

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
  float halfW = (0.022 + 0.065 * uProgress + 0.045 * crit * pulse) * (0.35 + 0.65 * taper);

  float core = exp(-pow(dMain / max(0.006, halfW * 0.34), 2.0));
  float body = exp(-pow(dMain / max(0.014, halfW * 1.15), 2.0));
  float aura = exp(-pow(dMain / max(0.045, halfW * 3.1), 1.6)) * 0.62;
  float branch = exp(-pow(dFork / max(0.009, halfW * 0.42), 2.0)) * 0.48 * smoothstep(0.25, 0.9, uProgress);
  float crackle = 0.78 + 0.22 * sin(x * 52.0 - uTime * 24.0 + uSeed);

  float edgeY = smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.92, 1.0, y));
  float energy = (core * 1.45 + body * 0.95 + aura + branch) * crackle * lenMask * edgeY;
  float hot = clamp(core * 0.95 + branch * 0.45 + crit * (0.35 + 0.45 * pulse), 0.0, 1.0);
  vec3 col = mix(uColor, uHot, hot);
  float a = clamp(energy * uOpacity * (1.0 + crit * 0.42 * pulse), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
}
`;

interface DomeSlot {
  group: THREE.Group;
  shell: THREE.Mesh;
  shellMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
  dur: number;
  maxRadius: number;
}

interface RingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
  dur: number;
  maxRadius: number;
}

interface BoltSlot {
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  segs: THREE.Mesh[];
  sheathMat: THREE.MeshBasicMaterial;
  disc: THREE.Mesh;
  discMat: THREE.MeshBasicMaterial;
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
  ringMat: THREE.MeshBasicMaterial;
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
  ringMat: THREE.MeshBasicMaterial;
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
  ringLowMat: THREE.MeshBasicMaterial;
  ringHigh: THREE.Mesh;
  ringHighMat: THREE.MeshBasicMaterial;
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
  disk1Mat: THREE.MeshBasicMaterial;
  diskPivot2: THREE.Group;
  disk2: THREE.Mesh;
  disk2Mat: THREE.MeshBasicMaterial;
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
  private boltSegGeo: THREE.BoxGeometry;
  private boltDiscGeo: THREE.RingGeometry;
  private spikeOuterGeo: THREE.ConeGeometry;
  private spikeInnerGeo: THREE.ConeGeometry;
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
    this.domeGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.domeRingGeo = new THREE.TorusGeometry(1, 0.085, 8, 28);
    this.ringGeo = new THREE.TorusGeometry(1, 0.11, 8, 28);

    this.boltCoreGeo = new THREE.CylinderGeometry(0.18, 0.28, 1, 6);
    this.boltCoreGeo.translate(0, 0.5, 0);
    this.boltSegGeo = new THREE.BoxGeometry(1, 1, 1);
    this.boltDiscGeo = new THREE.RingGeometry(0.3, 1.8, 16);
    this.boltDiscGeo.rotateX(-Math.PI / 2);

    this.spikeOuterGeo = new THREE.ConeGeometry(0.55, 2.6, 5);
    this.spikeOuterGeo.translate(0, 1.3, 0);
    this.spikeInnerGeo = new THREE.ConeGeometry(0.32, 2.1, 5);
    this.spikeInnerGeo.translate(0, 1.05, 0);

    this.hazardDiscGeo = new THREE.CircleGeometry(1, 36);
    this.hazardDiscGeo.rotateX(-Math.PI / 2);
    this.hazardRingGeo = new THREE.TorusGeometry(1, 0.12, 8, 36);

    this.laneGeo = new THREE.PlaneGeometry(1, 1);
    this.laneGeo.rotateX(-Math.PI / 2);
    this.slamDiscGeo = new THREE.CircleGeometry(1, 36);
    this.slamDiscGeo.rotateX(-Math.PI / 2);
    this.slamRingGeo = new THREE.TorusGeometry(1, 0.10, 8, 36);

    this.vortexConeGeo = new THREE.CylinderGeometry(1, 0.22, 1, 24, 1, true);
    this.vortexConeGeo.translate(0, 0.5, 0);
    this.vortexRingGeo = new THREE.TorusGeometry(1, 0.085, 8, 32);

    this.singularityCoreGeo = new THREE.SphereGeometry(1, 20, 16);
    this.singularityHaloGeo = new THREE.SphereGeometry(1.18, 20, 16);
    this.singularityRingGeo = new THREE.TorusGeometry(1.75, 0.09, 8, 32);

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
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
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

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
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
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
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

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const core = new THREE.Mesh(this.boltCoreGeo, coreMat);
      core.frustumCulled = false;
      core.renderOrder = 8;
      group.add(core);

      const sheathMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const segs: THREE.Mesh[] = [];
      for (let s = 0; s < BOLT_SEGS; s++) {
        const seg = new THREE.Mesh(this.boltSegGeo, sheathMat);
        seg.frustumCulled = false;
        seg.renderOrder = 8;
        group.add(seg);
        segs.push(seg);
      }

      const discMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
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

    // 4. Fissures pool (32)
    for (let i = 0; i < FISSURE_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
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
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const inner = new THREE.Mesh(this.spikeInnerGeo, innerMat);
      inner.position.y = 0.12;
      inner.frustumCulled = false;
      inner.renderOrder = 8;

      group.add(outer, inner);
      this.group.add(group);
      this.fissuresPool.push({
        group, outer, outerMat, inner, innerMat,
        active: false, delay: 0, t: 0, dur: 0.9, baseY: 0, sx: 1, sy: 1, sz: 1, seed: 0,
      });
    }

    // 5. Sustained 3D arena floor-hazard disc + perimeter warning ring (single pre-allocated pool slot)
    const hGroup = new THREE.Group();
    hGroup.visible = false;
    const hDiscMat = new THREE.ShaderMaterial({
      vertexShader: HAZARD_VERT,
      fragmentShader: HAZARD_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(0xff8a1a) },
        uAccent: { value: new THREE.Color(0xfff0a0) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
    });
    const hDisc = new THREE.Mesh(this.hazardDiscGeo, hDiscMat);
    hDisc.frustumCulled = false;
    hDisc.renderOrder = 8;

    const hRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const hRing = new THREE.Mesh(this.hazardRingGeo, hRingMat);
    hRing.rotation.x = Math.PI / 2;
    hRing.position.y = 0.04;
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
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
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
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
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

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(this.slamRingGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      ring.frustumCulled = false;
      ring.renderOrder = 8;

      group.add(disc, ring);
      this.group.add(group);
      this.slams.push({
        group, disc, discMat, ring, ringMat,
        active: false, sustain: 0, fade: 0, alpha: 0, progress: 0, radius: 8, curRadius: 8, tx: 0, ty: 0, tz: 0,
      });
    }

    // 8. Spinning sandstorm cyclone vortex funnel + 2 stacked spinning dust-vortex rings (single pooled slot)
    const vGroup = new THREE.Group();
    vGroup.visible = false;
    const vFunnelMat = new THREE.ShaderMaterial({
      vertexShader: VORTEX_VERT,
      fragmentShader: VORTEX_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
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

    const vRingLowMat = new THREE.MeshBasicMaterial({
      color: 0xffc84a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const vRingLow = new THREE.Mesh(this.vortexRingGeo, vRingLowMat);
    vRingLow.rotation.x = Math.PI / 2;
    vRingLow.position.y = 0.45;
    vRingLow.frustumCulled = false;
    vRingLow.renderOrder = 8;

    const vRingHighMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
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

    // 9. Gravitational singularity black hole + Fresnel halo + 2 counter-tilted accretion disks (single pooled slot)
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
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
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
    const sDisk1Mat = new THREE.MeshBasicMaterial({
      color: 0xd82a7a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const sDisk1 = new THREE.Mesh(this.singularityRingGeo, sDisk1Mat);
    sDisk1.frustumCulled = false;
    sDisk1.renderOrder = 9;
    sDiskPivot1.add(sDisk1);

    const sDiskPivot2 = new THREE.Group();
    sDiskPivot2.rotation.set(Math.PI * 0.58, 0.45, -0.34);
    const sDisk2Mat = new THREE.MeshBasicMaterial({
      color: 0x9a3aff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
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

    // 10. Jagged 3D dimensional tear slash-planes pool (4)
    for (let i = 0; i < RIFT_POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: RIFT_VERT,
        fragmentShader: RIFT_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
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

  /** Expanding translucent 3D shockwave dome + bright horizontal energy torus ring. */
  dome(x: number, y: number, z: number, maxRadius: number, color: number, dur = 0.72, coreColor = 0xffffff): void {
    const s = this.allocDome();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.maxRadius = Math.max(1.2, maxRadius);
    s.group.position.set(x, y, z);
    s.group.visible = true;

    (s.shellMat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.4);
    (s.shellMat.uniforms.uCore.value as THREE.Color).setHex(coreColor).multiplyScalar(3.0);
    s.shellMat.uniforms.uOpacity.value = 0.82;
    s.shellMat.uniforms.uProgress.value = 0;

    s.ringMat.color.setHex(coreColor).lerp(TMP_COL.setHex(color), 0.35).multiplyScalar(3.0);
    s.ringMat.opacity = 0.95;
    s.shell.scale.setScalar(0.8);
    s.ring.scale.set(0.82, 0.82, 1.2);
  }

  /** Expanding flat 3D energy shockwave torus ring hugging the ground. */
  ring(x: number, y: number, z: number, maxRadius: number, color: number, dur = 0.56): void {
    const s = this.allocRing();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.maxRadius = Math.max(1.0, maxRadius);
    s.mesh.position.set(x, y + 0.14, z);
    s.mesh.scale.set(0.6, 0.6, 1.3);
    s.mesh.visible = true;

    s.mat.color.setHex(color).multiplyScalar(2.8);
    s.mat.opacity = 0.92;
  }

  /** Towering jagged 3D sky-to-ground lightning bolt / judgement pillar. */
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

    s.coreMat.color.copy(WHITE).lerp(TMP_COL.setHex(color), 0.16).multiplyScalar(3.6);
    s.coreMat.opacity = 1;
    s.sheathMat.color.setHex(color).multiplyScalar(2.8);
    s.sheathMat.opacity = 0.85;
    s.discMat.color.setHex(color).lerp(WHITE, 0.35).multiplyScalar(3.2);
    s.discMat.opacity = 0.95;

    s.core.scale.set(s.width * 1.15, s.height, s.width * 1.15);
    s.disc.scale.setScalar(s.width * 1.1);
    this.layoutBoltSegs(s, s.width * 1.15, 0, 0);
  }

  private layoutBoltSegs(s: BoltSlot, wScale: number, step: number, time: number): void {
    const segH = s.height / BOLT_SEGS;
    const thickness = wScale * 0.62;
    const jitterAmp = Math.min(2.2, 0.38 + wScale * 0.42);
    for (let i = 0; i < BOLT_SEGS; i++) {
      const seg = s.segs[i];
      const frac = (i + 0.5) / BOLT_SEGS;
      // Anchor near ground (i=0) and flare jaggedly upward toward the sky
      const spread = (0.35 + frac * 0.85) * jitterAmp;
      const ox = jitter(s.seed, i * 2 + 1, step) * spread;
      const oz = jitter(s.seed, i * 2 + 2, step) * spread;
      seg.position.set(ox, frac * s.height, oz);
      seg.scale.set(thickness * (1.15 - frac * 0.25), segH * 1.12, thickness * (1.15 - frac * 0.25));
      seg.rotation.set(
        jitter(s.seed, i * 2 + 11, step) * 0.24,
        time * 4.2 + i * 0.9 + s.seed,
        jitter(s.seed, i * 2 + 17, step) * 0.24,
      );
    }
  }

  /** Sequential racing lines of erupting 3D ground-fissure spikes. */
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

        slot.outerMat.color.setHex(color).multiplyScalar(1.35);
        slot.outerMat.opacity = 1;
        slot.innerMat.color.setHex(accent).multiplyScalar(2.8);
        slot.innerMat.opacity = 0.95;

        // Lean spike dramatically outward along the racing crack line
        const tilt = 0.16 + Math.random() * 0.18;
        slot.group.position.set(px, y - 0.5, pz);
        slot.group.rotation.set(dz * tilt, ang + slot.seed, -dx * tilt);
        slot.group.scale.set(slot.sx, 0.01, slot.sz);
        slot.group.visible = slot.delay <= 0;
      }
    }
  }

  /** Sustained 3D glowing arena floor-hazard energy disc + perimeter warning ring (refreshes a 0.28s sustain timer, fades out over 0.45s). */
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
    (h.discMat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.15);
    (h.discMat.uniforms.uAccent.value as THREE.Color).setHex(accent).multiplyScalar(3.0);
    h.ringMat.color.setHex(accent).lerp(TMP_COL.setHex(color), 0.3).multiplyScalar(2.85);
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

  /** Sustained 3D charge dash-corridor telegraph runway with forward-marching chevrons, outer side-rails & lock-on flash. */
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

    (s.mat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.4);
    (s.mat.uniforms.uHot.value as THREE.Color).copy(WHITE).lerp(TMP_COL.setHex(color), 0.16).multiplyScalar(3.4);
    s.mat.uniforms.uAspect.value = len / w;
    s.mat.uniforms.uProgress.value = p;
  }

  /** Sustained 3D slam landing-zone reticle: outer danger boundary ring + expanding inner fill-disc synced to impact. */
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
    (s.discMat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.35);
    (s.discMat.uniforms.uHot.value as THREE.Color).setHex(0xfff4c0).lerp(TMP_COL.setHex(color), 0.15 * (1 - warn)).multiplyScalar(3.3);
    s.discMat.uniforms.uProgress.value = p;
    s.ringMat.color.setHex(color).lerp(TMP_COL.setHex(0xfff4c0), 0.32 + warn * 0.58).multiplyScalar(2.9);
  }

  /** Sustained 3D spinning sandstorm cyclone funnel + 2 stacked spinning dust-vortex rings (0.16s sustain, 0.3s fade). */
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

    (v.funnelMat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.25);
    (v.funnelMat.uniforms.uHot.value as THREE.Color).setHex(0xfff4c8).lerp(TMP_COL.setHex(color), 0.18).multiplyScalar(3.2);
    v.funnelMat.uniforms.uProgress.value = p;
    v.ringLowMat.color.setHex(color).lerp(WHITE, 0.22).multiplyScalar(2.7);
    v.ringHighMat.color.setHex(0xfff0b8).lerp(TMP_COL.setHex(color), 0.42).multiplyScalar(2.5);
  }

  /** Sustained 3D gravitational singularity: pitch-black event horizon, Fresnel accretion halo & 2 counter-tilted disks. */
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
    (s.haloMat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.8);
    (s.haloMat.uniforms.uAccent.value as THREE.Color).setHex(0x9a3aff).lerp(WHITE, 0.25 + crit * 0.65).multiplyScalar(3.6);
    s.haloMat.uniforms.uProgress.value = p;
    s.disk1Mat.color.setHex(color).lerp(WHITE, 0.18 + crit * 0.48).multiplyScalar(3.1);
    s.disk2Mat.color.setHex(0x8e38ff).lerp(WHITE, 0.22 + crit * 0.52).multiplyScalar(3.2);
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

  /** Sustained 3D jagged vertical dimensional tear slash-plane splitting open along progress. */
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
    (s.mat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.75);
    (s.mat.uniforms.uHot.value as THREE.Color).setHex(0xffd8ff).lerp(WHITE, 0.35 + crit * 0.65).multiplyScalar(3.8);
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
      s.shellMat.uniforms.uOpacity.value = 0.82 * inv * (1 - 0.35 * k);
      s.shellMat.uniforms.uProgress.value = k;
      s.shellMat.uniforms.uTime.value = time;
      s.ringMat.opacity = 0.95 * inv * inv;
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
      s.mat.opacity = 0.92 * inv * (1 - 0.35 * k);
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
      s.coreMat.opacity = Math.min(1, alpha * 1.15);
      s.sheathMat.opacity = alpha * 0.78;

      if (jitterStep !== s.lastStep) {
        s.lastStep = jitterStep;
        this.layoutBoltSegs(s, wScale, jitterStep, time);
      } else {
        for (let j = 0; j < BOLT_SEGS; j++) s.segs[j].rotation.y += dt * 4.2;
      }

      const discEase = 1 - (1 - k) * (1 - k);
      s.disc.scale.setScalar(s.width * (0.9 + 2.4 * discEase));
      s.disc.rotation.y = time * 3.2 + s.seed;
      s.discMat.opacity = alpha * 0.95;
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
      s.innerMat.opacity = opacity * 0.95;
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
        const pulse = 0.88 + 0.12 * Math.sin(time * 7.4);
        h.disc.scale.set(h.curRadius, 1, h.curRadius);
        h.discMat.uniforms.uTime.value = time;
        h.discMat.uniforms.uOpacity.value = 0.78 * effAlpha * pulse;
        h.ring.scale.set(h.curRadius, h.curRadius, (1.45 + 0.45 * Math.sin(time * 9.2)) * (0.45 + 0.55 * effAlpha));
        h.ring.rotation.z = time * 0.42;
        h.ringMat.opacity = 0.92 * effAlpha * pulse;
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
      s.mat.uniforms.uOpacity.value = 0.90 * effAlpha;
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
      s.discMat.uniforms.uOpacity.value = 0.88 * effAlpha;
      s.ring.scale.set(s.curRadius, s.curRadius, (0.75 + 0.45 * s.progress + 0.35 * warn * pulse) * (0.45 + 0.55 * effAlpha));
      s.ring.rotation.z = time * (0.65 + s.progress * 1.1);
      s.ringMat.opacity = Math.min(1, (0.86 + 0.14 * pulse) * effAlpha);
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
        v.funnelMat.uniforms.uOpacity.value = 0.84 * effAlpha * pulse;

        const rLow = v.curRadius * (0.46 + 0.04 * Math.sin(time * 7.5));
        v.ringLow.position.y = 0.45 + 0.22 * Math.sin(time * 5.2);
        v.ringLow.scale.set(rLow, rLow, (1.4 + 0.4 * v.progress) * (0.5 + 0.5 * effAlpha));
        v.ringLow.rotation.set(Math.PI / 2 + Math.sin(time * 3.4) * 0.07, Math.cos(time * 2.9) * 0.07, time * (5.2 + v.progress * 4.5));
        v.ringLowMat.opacity = 0.78 * effAlpha * pulse;

        const rHigh = v.curRadius * (0.72 + 0.05 * Math.cos(time * 6.4));
        v.ringHigh.position.y = funnelH * 0.46 + 0.6 * Math.cos(time * 4.1);
        v.ringHigh.scale.set(rHigh, rHigh, (1.15 + 0.35 * v.progress) * (0.5 + 0.5 * effAlpha));
        v.ringHigh.rotation.set(Math.PI / 2 + Math.cos(time * 2.7) * 0.12, Math.sin(time * 3.1) * 0.12, -time * (6.4 + v.progress * 5.2));
        v.ringHighMat.opacity = 0.68 * effAlpha * pulse;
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
        sg.haloMat.uniforms.uOpacity.value = 0.94 * effAlpha;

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
        sg.disk1Mat.opacity = 0.92 * effAlpha;
        sg.disk2Mat.opacity = 0.88 * effAlpha;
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
