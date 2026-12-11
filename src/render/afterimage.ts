// Pooled sculpted 3D phantom afterimage silhouettes for active dashes (`grit_sash`, `eclipse_veil`),
// power-slides, and Meteor Dive-Slams.
// Craft invariants: ZERO BoxGeometry, ZERO AdditiveBlending (NormalBlending dark-core + Fresnel HDR rim <= 1.80),
// depth-only prepass silhouette culling (zero internal joint X-ray rings), multi-joint athletic dash pose with
// contralateral arm-leg counter-swing, sculpted pelvis/tassets/boots/gauntlets, pleated billowing cloak,
// spar-anchored feathered wings, DoubleSide slipstream arc, zero per-frame allocations, and clean GPU disposal.
import * as THREE from 'three';
import {
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  type RGB,
} from './bossRig';

const POOL = 12;

const PHANTOM_DEPTH_VERT = /* glsl */ `
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

const PHANTOM_DEPTH_FRAG = /* glsl */ `
precision highp float;
void main() {
  gl_FragColor = vec4(0.0);
}
`;

const PHANTOM_VERT = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vViewPos;
varying float vLocalY;

void main() {
  vLocalY = position.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const PHANTOM_FRAG = /* glsl */ `
precision highp float;

varying vec3 vNormalV;
varying vec3 vViewPos;
varying float vLocalY;

uniform vec3 uRimColor;
uniform vec3 uCoreColor;
uniform float uLife;     // 1.0 at spawn -> 0.0 at expire
uniform float uOpacity;
uniform float uPhase;

void main() {
  vec3 n = normalize(vNormalV);
  vec3 v = normalize(vViewPos);
  float ndv = abs(dot(n, v));

  // Crisp Fresnel silhouette edge framing a deep dark-obsidian phantom core
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.35);
  float razor = smoothstep(0.54, 0.95, fresnel);

  // Rising spectral dissolve bands that erode the phantom cleanly as uLife falls
  float scan = 0.5 + 0.5 * sin(vLocalY * 22.0 - (1.0 - uLife) * 18.0 + uPhase);
  float dissolveMask = smoothstep(1.0 - uLife * 1.28, 1.0 - uLife * 1.28 + 0.24, fresnel * 0.72 + scan * 0.28 + 0.12);

  // Dark translucent core -> vibrant elemental Fresnel rim -> strictly clamped HDR edge (<= 1.80)
  vec3 col = mix(uCoreColor, uRimColor * 1.40, clamp(fresnel * 0.94 + scan * 0.10, 0.0, 1.0));
  col += (uRimColor * 0.42 + vec3(0.14, 0.16, 0.22)) * razor;
  col = min(col, vec3(1.80));

  float alpha = clamp((0.32 + fresnel * 0.68) * uOpacity * dissolveMask, 0.0, 0.92);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SLIPSTREAM_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SLIPSTREAM_FRAG = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform vec3 uRimColor;
uniform vec3 uCoreColor;
uniform float uLife;
uniform float uOpacity;
uniform float uPhase;

void main() {
  float u = vUv.x;
  float v = vUv.y;

  // Smooth aerodynamic taper at both arc ends and across ribbon width
  float endTaper = smoothstep(0.0, 0.18, u) * smoothstep(1.0, 0.78, u);
  float across = 1.0 - abs(v * 2.0 - 1.0);
  float ribbonEnv = smoothstep(0.0, 0.24, across);
  float coreSpine = smoothstep(0.54, 0.96, across);
  float darkBorder = smoothstep(0.06, 0.32, across) * (1.0 - smoothstep(0.46, 0.72, across));
  float flow = 0.78 + 0.22 * sin(u * 26.0 - (1.0 - uLife) * 20.0 + uPhase);

  vec3 inkEdge = uCoreColor * 0.85 + vec3(0.015, 0.018, 0.035);
  vec3 bandCol = uRimColor * 1.38;
  vec3 hotSpine = mix(uRimColor, vec3(1.0, 0.98, 0.94), 0.28) * 1.60;

  vec3 col = mix(bandCol, inkEdge, darkBorder * 0.78);
  col = mix(col, hotSpine, coreSpine * 0.86);
  col = min(col, vec3(1.80));

  float alpha = endTaper * ribbonEnv * flow * uOpacity * (0.68 + coreSpine * 0.32);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
}
`;

const NEUTRAL_BASE: RGB = [0.75, 0.78, 0.85];
const NEUTRAL_RIM: RGB = [1.0, 1.0, 1.0];

// Wing spar geometry parameters shared with exact anchor curve sampler (curveX = 0 for clean L/R symmetry)
const SPAR_LEN = 0.78;
const SPAR_BASE_R = 0.056;
const SPAR_CURVE_Y = 0.04;
const SPAR_CURVE_Z = -0.22;

function sampleWingSparPoint(u: number): THREE.Vector3 {
  const u2 = u * u;
  return new THREE.Vector3(
    0,
    u * SPAR_LEN + SPAR_CURVE_Y * u2,
    SPAR_CURVE_Z * Math.sin(u * Math.PI * 0.72) + SPAR_CURVE_Z * 0.35 * u2,
  );
}

function buildHelmGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.17, rx: 0.14, rz: 0.15 },
      { y: -0.04, rx: 0.19, rz: 0.21, frontCrest: 0.05, backCrest: 0.04 },
      { y: 0.09, rx: 0.20, rz: 0.22, sideFlare: 0.08, frontCrest: 0.06, backCrest: 0.08 },
      { y: 0.20, rx: 0.14, rz: 0.19, backCrest: 0.11 },
      { y: 0.26, rx: 0.03, rz: 0.07, backCrest: 0.06 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capBottom: false },
  );
}

function buildTorsoGeo(): THREE.BufferGeometry {
  // Athletic V-tapered armored cuirass with flared chest & narrow waist seating into pelvis girdle
  return buildLoftedArmorGeo(
    [
      { y: -0.32, rx: 0.17, rz: 0.12 },
      { y: -0.16, rx: 0.16, rz: 0.115, sideFlare: 0.06 },
      { y: 0.04, rx: 0.23, rz: 0.15, sideFlare: 0.12, frontCrest: 0.03 },
      { y: 0.24, rx: 0.28, rz: 0.17, sideFlare: 0.16, frontCrest: 0.04, backCrest: 0.03 },
      { y: 0.34, rx: 0.20, rz: 0.14 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capBottom: false },
  );
}

function buildPelvisGeo(): THREE.BufferGeometry {
  // Sculpted armored waist belt + pelvic cradle bridging torso cleanly down to hip joints (zero waist gap)
  return buildLoftedArmorGeo(
    [
      { y: -0.14, rx: 0.12, rz: 0.11, frontCrest: 0.025, backCrest: 0.015 },
      { y: -0.06, rx: 0.21, rz: 0.14, sideFlare: 0.10, frontCrest: 0.032, backCrest: 0.024 },
      { y: 0.01, rx: 0.22, rz: 0.148, sideFlare: 0.14, frontCrest: 0.036, backCrest: 0.026 },
      { y: 0.07, rx: 0.19, rz: 0.132, sideFlare: 0.08 },
      { y: 0.13, rx: 0.16, rz: 0.118 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capTop: false },
  );
}

function buildTassetGeo(): THREE.BufferGeometry {
  // Flared sculpted hip-tasset fauld armor plate draping over upper thigh/hip socket
  return buildLoftedArmorGeo(
    [
      { y: -0.22, rx: 0.095, rz: 0.115, sideFlare: 0.16, frontCrest: 0.02 },
      { y: -0.11, rx: 0.082, rz: 0.118, sideFlare: 0.12, frontCrest: 0.018 },
      { y: -0.02, rx: 0.066, rz: 0.102, sideFlare: 0.08 },
      { y: 0.04, rx: 0.048, rz: 0.082 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capTop: false },
  );
}

function buildCollarGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.05, rx: 0.24, rz: 0.18, sideFlare: 0.12 },
      { y: 0.03, rx: 0.22, rz: 0.19, backCrest: 0.06 },
      { y: 0.11, rx: 0.17, rz: 0.16, backCrest: 0.09 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capBottom: false },
  );
}

function buildPauldronGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.10, rx: 0.14, rz: 0.14, sideFlare: 0.16 },
      { y: 0.01, rx: 0.16, rz: 0.16, sideFlare: 0.20, frontCrest: 0.02 },
      { y: 0.10, rx: 0.09, rz: 0.11, sideFlare: 0.12 },
      { y: 0.15, rx: 0.02, rz: 0.03 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capBottom: false },
  );
}

function buildUpperLimbGeo(len: number, rTop: number, rBot: number): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -len, rx: rBot, rz: rBot * 1.05 },
      { y: -len * 0.65, rx: rBot * 1.12, rz: rBot * 1.18, frontCrest: 0.015 },
      { y: -len * 0.28, rx: rTop * 1.05, rz: rTop * 1.08, sideFlare: 0.10 },
      { y: 0.0, rx: rTop, rz: rTop },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capTop: false, capBottom: false },
  );
}

function buildLowerLimbGeo(len: number, rTop: number, rBot: number): THREE.BufferGeometry {
  // Flared gauntlet/greave silhouette tapering cleanly toward wrist/ankle
  return buildLoftedArmorGeo(
    [
      { y: -len, rx: rBot, rz: rBot * 1.15, frontCrest: 0.03 },
      { y: -len * 0.55, rx: rTop * 0.96, rz: rTop * 1.06, frontCrest: 0.022 },
      { y: -len * 0.15, rx: rTop * 1.14, rz: rTop * 1.12, sideFlare: 0.12 },
      { y: 0.0, rx: rTop * 0.92, rz: rTop * 0.92 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capTop: false, capBottom: false },
  );
}

function buildBootGeo(): THREE.BufferGeometry {
  // Sculpted armored sabaton/boot cap with instep arch and forward-angled armored toe
  return buildLoftedArmorGeo(
    [
      { y: -0.055, rx: 0.052, rz: 0.088, zOff: 0.038, frontCrest: 0.042 },
      { y: -0.022, rx: 0.056, rz: 0.082, zOff: 0.028, frontCrest: 0.034, sideFlare: 0.08 },
      { y: 0.012, rx: 0.054, rz: 0.066, zOff: 0.008, frontCrest: 0.014 },
      { y: 0.042, rx: 0.050, rz: 0.056 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capTop: false, capBottom: true },
  );
}

function buildHandGeo(): THREE.BufferGeometry {
  // Tapered armored gauntlet/fist cap extending cleanly from wrist
  return buildLoftedArmorGeo(
    [
      { y: -0.088, rx: 0.026, rz: 0.034, frontCrest: 0.012 },
      { y: -0.044, rx: 0.046, rz: 0.052, sideFlare: 0.14, frontCrest: 0.016 },
      { y: 0.002, rx: 0.048, rz: 0.050 },
      { y: 0.032, rx: 0.044, rz: 0.046 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
    { capTop: false, capBottom: true },
  );
}

/**
 * 6-ring curved, pleated, billowing mantle panel with flared swallowtail hem notches.
 * Closed double-sided sculpted shell (zero flat cardboard paddles or BoxGeometry).
 */
function buildCapePanelGeo(
  len: number,
  wTop: number,
  wBot: number,
  curveBack: number,
  waveAmp: number,
  notchDepth: number,
): THREE.BufferGeometry {
  const rings = 6; // 6 longitudinal rings (indices 0..5)
  const cols = 9; // 9 cross-sectional span vertices
  const stride = cols;
  const frontCount = rings * cols;

  const positions: number[] = [];
  const indices: number[] = [];

  const samplePoint = (r: number, c: number, faceSign: 1 | -1): [number, number, number] => {
    const t = r / (rings - 1); // 0 at top -> 1 at hem
    const u = (c / (cols - 1)) * 2 - 1; // -1 left -> +1 right
    const w = wTop + (wBot - wTop) * Math.pow(t, 0.86);
    const x = u * w;

    // Flared swallowtail hem notches (longer outer tips + notched dark-fantasy scallops along bottom)
    const hemT = t * t;
    const outerTip = Math.pow(Math.abs(u), 2.2) * notchDepth * 0.55;
    const scallop = (0.5 - 0.5 * Math.cos(u * Math.PI * 3.0)) * notchDepth;
    const y = -t * len + (scallop - outerTip) * hemT;

    // Wrap-around shoulder cowl + graceful concave backward billow + 3 vertical fabric pleats
    const cowlCurve = -0.045 * (1 - u * u) * (1 - t * 0.45);
    const billow = -curveBack * t * t;
    const pleat = Math.cos(u * Math.PI * 2.5) * waveAmp * (0.30 + 0.70 * t);
    const halfThick = 0.014 * (1 - t * 0.45);
    const z = cowlCurve + billow + pleat + faceSign * halfThick;
    return [x, y, z];
  };

  // Back face (+Z local, facing body) and outer face (-Z local, facing trailing wind)
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, y, z] = samplePoint(r, c, -1);
      positions.push(x, y, z);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, y, z] = samplePoint(r, c, 1);
      positions.push(x, y, z);
    }
  }

  // Outer (-Z) surface winding outward toward -Z
  for (let r = 0; r < rings - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  // Inner (+Z) surface winding outward toward +Z
  for (let r = 0; r < rings - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = frontCount + r * stride + c;
      const b = a + 1;
      const d = frontCount + (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  // Stitch left & right mantle borders
  for (let r = 0; r < rings - 1; r++) {
    const oL0 = r * stride;
    const oL1 = (r + 1) * stride;
    const iL0 = frontCount + oL0;
    const iL1 = frontCount + oL1;
    indices.push(oL0, oL1, iL0, iL0, oL1, iL1);

    const oR0 = r * stride + (cols - 1);
    const oR1 = (r + 1) * stride + (cols - 1);
    const iR0 = frontCount + oR0;
    const iR1 = frontCount + oR1;
    indices.push(oR0, iR0, oR1, iR0, iR1, oR1);
  }

  // Stitch bottom notched hem edge
  const lastRow = (rings - 1) * stride;
  for (let c = 0; c < cols - 1; c++) {
    const o0 = lastRow + c;
    const o1 = o0 + 1;
    const i0 = frontCount + o0;
    const i1 = frontCount + o1;
    indices.push(o0, o1, i0, o1, i1, i0);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

function buildWingPinionGeo(len: number, width: number, curveY: number, curveZ: number, segs = 6): THREE.BufferGeometry {
  return buildCurvedHornGeo(len, width, 0, curveY, curveZ, segs, 5, NEUTRAL_BASE, NEUTRAL_RIM);
}

function buildSlipstreamGeo(): THREE.BufferGeometry {
  // Curved aerodynamic motion arc sweeping around the dashing phantom's waist/hips (UV-mapped for DoubleSide shader)
  const segs = 22;
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = (u - 0.5) * Math.PI * 1.38;
    const r = 0.52 + Math.sin(u * Math.PI) * 0.16;
    const taper = Math.sin(u * Math.PI);
    const halfH = 0.056 * (0.28 + 0.72 * taper);
    const cx = Math.sin(ang) * r;
    const cz = -Math.cos(ang) * r - 0.08;
    const yOff = (u - 0.5) * 0.36;
    const nx = Math.sin(ang);
    const nz = -Math.cos(ang);
    pos.push(cx, yOff - halfH, cz, cx, yOff + halfH, cz);
    norm.push(nx, 0, nz, nx, 0, nz);
    uv.push(u, 0, u, 1);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

interface GhostJoints {
  pelvis: THREE.Group;
  chest: THREE.Group;
  armL: THREE.Group;
  elbowL: THREE.Group;
  armR: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  capeUpper: THREE.Group;
  capeLower: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  slipstream: THREE.Mesh;
}

interface Ghost {
  active: boolean;
  life: number;
  maxLife: number;
  group: THREE.Group;
  joints: GhostJoints;
  mat: THREE.ShaderMaterial;
  slipMat: THREE.ShaderMaterial;
  vx: number;
  vy: number;
  vz: number;
}

const scratchColor = new THREE.Color();

export class AfterimageView {
  readonly group = new THREE.Group();
  private ghosts: Ghost[] = [];
  private cursor = 0;

  private readonly depthPrepassMat: THREE.ShaderMaterial;
  private readonly sharedGeos: THREE.BufferGeometry[];
  private readonly helmGeo: THREE.BufferGeometry;
  private readonly torsoGeo: THREE.BufferGeometry;
  private readonly pelvisGeo: THREE.BufferGeometry;
  private readonly tassetGeo: THREE.BufferGeometry;
  private readonly collarGeo: THREE.BufferGeometry;
  private readonly pauldronGeo: THREE.BufferGeometry;
  private readonly upperArmGeo: THREE.BufferGeometry;
  private readonly forearmGeo: THREE.BufferGeometry;
  private readonly handGeo: THREE.BufferGeometry;
  private readonly thighGeo: THREE.BufferGeometry;
  private readonly shinGeo: THREE.BufferGeometry;
  private readonly bootGeo: THREE.BufferGeometry;
  private readonly capeUpperGeo: THREE.BufferGeometry;
  private readonly capeLowerGeo: THREE.BufferGeometry;
  private readonly wingSparGeo: THREE.BufferGeometry;
  private readonly wingPrimaryGeo: THREE.BufferGeometry;
  private readonly wingSecondaryGeo: THREE.BufferGeometry;
  private readonly slipstreamGeo: THREE.BufferGeometry;

  constructor() {
    this.group.frustumCulled = false;

    // Depth-only prepass material (runs in transparent pass at renderOrder = 1, writing exact exterior
    // depth with colorWrite: false so the Fresnel pass at renderOrder = 2 renders ZERO internal joint X-ray rings)
    this.depthPrepassMat = new THREE.ShaderMaterial({
      vertexShader: PHANTOM_DEPTH_VERT,
      fragmentShader: PHANTOM_DEPTH_FRAG,
      transparent: true,
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
    });

    this.helmGeo = buildHelmGeo();
    this.torsoGeo = buildTorsoGeo();
    this.pelvisGeo = buildPelvisGeo();
    this.tassetGeo = buildTassetGeo();
    this.collarGeo = buildCollarGeo();
    this.pauldronGeo = buildPauldronGeo();
    this.upperArmGeo = buildUpperLimbGeo(0.32, 0.088, 0.072);
    this.forearmGeo = buildLowerLimbGeo(0.29, 0.076, 0.056);
    this.handGeo = buildHandGeo();
    this.thighGeo = buildUpperLimbGeo(0.39, 0.112, 0.086);
    this.shinGeo = buildLowerLimbGeo(0.38, 0.088, 0.062);
    this.bootGeo = buildBootGeo();
    this.capeUpperGeo = buildCapePanelGeo(0.46, 0.25, 0.34, 0.07, 0.022, 0.03);
    this.capeLowerGeo = buildCapePanelGeo(0.48, 0.34, 0.46, 0.11, 0.032, 0.11);
    this.wingSparGeo = buildWingPinionGeo(SPAR_LEN, SPAR_BASE_R, SPAR_CURVE_Y, SPAR_CURVE_Z, 7);
    this.wingPrimaryGeo = buildWingPinionGeo(0.66, 0.068, 0.02, -0.16, 6);
    this.wingSecondaryGeo = buildWingPinionGeo(0.46, 0.058, 0.01, -0.11, 5);
    this.slipstreamGeo = buildSlipstreamGeo();

    this.sharedGeos = [
      this.helmGeo,
      this.torsoGeo,
      this.pelvisGeo,
      this.tassetGeo,
      this.collarGeo,
      this.pauldronGeo,
      this.upperArmGeo,
      this.forearmGeo,
      this.handGeo,
      this.thighGeo,
      this.shinGeo,
      this.bootGeo,
      this.capeUpperGeo,
      this.capeLowerGeo,
      this.wingSparGeo,
      this.wingPrimaryGeo,
      this.wingSecondaryGeo,
      this.slipstreamGeo,
    ];

    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: PHANTOM_VERT,
        fragmentShader: PHANTOM_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
        uniforms: {
          uRimColor: { value: new THREE.Color(0x6ad8ff) },
          uCoreColor: { value: new THREE.Color(0x090c18) },
          uLife: { value: 1 },
          uOpacity: { value: 0 },
          uPhase: { value: i * 1.13 },
        },
      });

      const slipMat = new THREE.ShaderMaterial({
        vertexShader: SLIPSTREAM_VERT,
        fragmentShader: SLIPSTREAM_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uRimColor: { value: new THREE.Color(0x6ad8ff) },
          uCoreColor: { value: new THREE.Color(0x090c18) },
          uLife: { value: 1 },
          uOpacity: { value: 0 },
          uPhase: { value: i * 1.13 },
        },
      });

      const root = new THREE.Group();
      root.visible = false;
      root.frustumCulled = false;

      // Articulated multi-joint hierarchy: pelvis -> chest -> neck/head, shoulders -> elbows -> hands,
      // hips -> knees -> boots, 2-segment pleated cloak, spar-anchored feathered wings
      const pelvis = new THREE.Group();
      pelvis.name = 'pelvis';
      pelvis.position.set(0, 0.82, 0);
      root.add(pelvis);

      // Keep chest as pelvis.children[0] for deterministic hierarchy traversal
      const chest = new THREE.Group();
      chest.name = 'chest';
      chest.position.set(0, 0.30, 0);
      pelvis.add(chest);

      // Sculpted armored pelvis girdle + hip tasset plates bridging torso to thighs cleanly
      this.addPhantomMesh(pelvis, this.pelvisGeo, mat, 0, 0, 0);
      this.addPhantomMesh(pelvis, this.tassetGeo, mat, -0.17, 0.0, 0.01, 0, 0, -0.18);
      this.addPhantomMesh(pelvis, this.tassetGeo, mat, 0.17, 0.0, 0.01, 0, 0, 0.18);

      this.addPhantomMesh(chest, this.torsoGeo, mat, 0, 0, 0);
      this.addPhantomMesh(chest, this.collarGeo, mat, 0, 0.31, 0);
      this.addPhantomMesh(chest, this.helmGeo, mat, 0, 0.52, 0.03);
      this.addPhantomMesh(chest, this.pauldronGeo, mat, -0.31, 0.25, 0.01, 0, 0, 0.26);
      this.addPhantomMesh(chest, this.pauldronGeo, mat, 0.31, 0.25, 0.01, 0, 0, -0.26);

      // Left arm (shoulder -> upperArm -> elbow -> forearm -> gauntlet hand)
      const armL = new THREE.Group();
      armL.name = 'armL';
      armL.position.set(-0.30, 0.24, 0.01);
      this.addPhantomMesh(armL, this.upperArmGeo, mat);
      const elbowL = new THREE.Group();
      elbowL.name = 'elbowL';
      elbowL.position.set(0, -0.31, 0);
      this.addPhantomMesh(elbowL, this.forearmGeo, mat);
      this.addPhantomMesh(elbowL, this.handGeo, mat, 0, -0.28, 0.005);
      armL.add(elbowL);
      chest.add(armL);

      // Right arm (shoulder -> upperArm -> elbow -> forearm -> gauntlet hand)
      const armR = new THREE.Group();
      armR.name = 'armR';
      armR.position.set(0.30, 0.24, 0.01);
      this.addPhantomMesh(armR, this.upperArmGeo, mat);
      const elbowR = new THREE.Group();
      elbowR.name = 'elbowR';
      elbowR.position.set(0, -0.31, 0);
      this.addPhantomMesh(elbowR, this.forearmGeo, mat);
      this.addPhantomMesh(elbowR, this.handGeo, mat, 0, -0.28, 0.005);
      armR.add(elbowR);
      chest.add(armR);

      // 2-segment pleated billowing battle-cloak trailing behind chest
      const capeUpper = new THREE.Group();
      capeUpper.name = 'capeUpper';
      capeUpper.position.set(0, 0.28, -0.15);
      this.addPhantomMesh(capeUpper, this.capeUpperGeo, mat);
      const capeLower = new THREE.Group();
      capeLower.name = 'capeLower';
      capeLower.position.set(0, -0.44, -0.07);
      this.addPhantomMesh(capeLower, this.capeLowerGeo, mat);
      capeUpper.add(capeLower);
      chest.add(capeUpper);

      // Sculpted spar-anchored multi-pinion phantom wings (kept as last two children of chest)
      const wingL = this.buildWingGroup(-1, mat);
      wingL.name = 'wingL';
      wingL.position.set(-0.15, 0.23, -0.11);
      const wingR = this.buildWingGroup(1, mat);
      wingR.name = 'wingR';
      wingR.position.set(0.15, 0.23, -0.11);
      chest.add(wingL, wingR);

      // Left leg (hip -> thigh -> knee -> shin -> armored sabaton boot)
      const hipL = new THREE.Group();
      hipL.name = 'hipL';
      hipL.position.set(-0.13, -0.02, 0);
      this.addPhantomMesh(hipL, this.thighGeo, mat);
      const kneeL = new THREE.Group();
      kneeL.name = 'kneeL';
      kneeL.position.set(0, -0.38, 0);
      this.addPhantomMesh(kneeL, this.shinGeo, mat);
      this.addPhantomMesh(kneeL, this.bootGeo, mat, 0, -0.37, 0.015, -0.14, 0, 0);
      hipL.add(kneeL);
      pelvis.add(hipL);

      // Right leg (hip -> thigh -> knee -> shin -> armored sabaton boot)
      const hipR = new THREE.Group();
      hipR.name = 'hipR';
      hipR.position.set(0.13, -0.02, 0);
      this.addPhantomMesh(hipR, this.thighGeo, mat);
      const kneeR = new THREE.Group();
      kneeR.name = 'kneeR';
      kneeR.position.set(0, -0.38, 0);
      this.addPhantomMesh(kneeR, this.shinGeo, mat);
      this.addPhantomMesh(kneeR, this.bootGeo, mat, 0, -0.37, 0.015, -0.14, 0, 0);
      hipR.add(kneeR);
      pelvis.add(hipR);

      // Swept DoubleSide aerodynamic slipstream ribbon hugging the waist/hips
      const slipstream = new THREE.Mesh(this.slipstreamGeo, slipMat);
      slipstream.name = 'slipstream';
      slipstream.position.set(0, 0.90, -0.04);
      slipstream.rotation.z = 0.20;
      slipstream.renderOrder = 3;
      slipstream.frustumCulled = false;
      root.add(slipstream);

      this.group.add(root);
      this.ghosts.push({
        active: false,
        life: 0,
        maxLife: 0.3,
        group: root,
        joints: {
          pelvis,
          chest,
          armL,
          elbowL,
          armR,
          elbowR,
          hipL,
          kneeL,
          hipR,
          kneeR,
          capeUpper,
          capeLower,
          wingL,
          wingR,
          slipstream,
        },
        mat,
        slipMat,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }
  }

  private addPhantomMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.ShaderMaterial,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh {
    const depthMesh = new THREE.Mesh(geo, this.depthPrepassMat);
    depthMesh.position.set(x, y, z);
    depthMesh.rotation.set(rx, ry, rz);
    depthMesh.renderOrder = 1;
    depthMesh.frustumCulled = false;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;

    parent.add(depthMesh, mesh);
    return mesh;
  }

  private addPhantomMeshQuat(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.ShaderMaterial,
    pos: THREE.Vector3,
    quat: THREE.Quaternion,
    scale = 1,
  ): THREE.Mesh {
    const depthMesh = new THREE.Mesh(geo, this.depthPrepassMat);
    depthMesh.position.copy(pos);
    depthMesh.quaternion.copy(quat);
    depthMesh.scale.setScalar(scale);
    depthMesh.renderOrder = 1;
    depthMesh.frustumCulled = false;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.quaternion.copy(quat);
    mesh.scale.setScalar(scale);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;

    parent.add(depthMesh, mesh);
    return mesh;
  }

  private buildWingGroup(side: -1 | 1, mat: THREE.ShaderMaterial): THREE.Group {
    const wg = new THREE.Group();

    // Swept leading wing spar curving outward (side * +X), upward (+Y), and backward (-Z)
    const sparEuler = new THREE.Euler(-0.18, side * 0.32, side * -0.92, 'XYZ');
    const sparQuat = new THREE.Quaternion().setFromEuler(sparEuler);
    this.addPhantomMeshQuat(wg, this.wingSparGeo, mat, new THREE.Vector3(0, 0, 0), sparQuat, 1);

    // 4 fanned primary pinion feathers anchored directly along the exact curved leading spar (+0.028m embedded inside spar)
    const primaries = [
      { u: 0.86, rx: -0.14, ry: 0.34, rz: -1.24, sc: 1.04 },
      { u: 0.68, rx: -0.10, ry: 0.30, rz: -1.56, sc: 1.00 },
      { u: 0.50, rx: -0.06, ry: 0.26, rz: -1.86, sc: 0.92 },
      { u: 0.34, rx: -0.04, ry: 0.22, rz: -2.14, sc: 0.82 },
    ];
    for (const p of primaries) {
      const anchor = sampleWingSparPoint(p.u).applyQuaternion(sparQuat);
      const fQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(p.rx, side * p.ry, side * p.rz, 'XYZ'),
      );
      const embed = new THREE.Vector3(0, -0.028, 0).applyQuaternion(fQuat);
      this.addPhantomMeshQuat(wg, this.wingPrimaryGeo, mat, anchor.add(embed), fQuat, p.sc);
    }

    // 2 lower secondary covert blades anchored directly inside the lower spar (+0.025m embedded inside spar)
    const coverts = [
      { u: 0.24, rx: -0.04, ry: 0.18, rz: -2.38, sc: 1.00 },
      { u: 0.14, rx: -0.02, ry: 0.14, rz: -2.62, sc: 0.90 },
    ];
    for (const c of coverts) {
      const anchor = sampleWingSparPoint(c.u).applyQuaternion(sparQuat);
      const cQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(c.rx, side * c.ry, side * c.rz, 'XYZ'),
      );
      const embed = new THREE.Vector3(0, -0.025, 0).applyQuaternion(cQuat);
      this.addPhantomMeshQuat(wg, this.wingSecondaryGeo, mat, anchor.add(embed), cQuat, c.sc);
    }

    return wg;
  }

  get activeCount(): number {
    let n = 0;
    for (let i = 0; i < POOL; i++) if (this.ghosts[i].active) n++;
    return n;
  }

  /** Drop one sculpted dark-core + Fresnel-rimmed phantom silhouette at world feet position `(x, y, z)`. */
  spawn(
    x: number,
    y: number,
    z: number,
    yaw: number,
    color: number,
    wings: boolean,
    vx = 0,
    vy = 0,
    vz = 0,
    life = 0.28,
  ): void {
    const idx = this.cursor;
    const gh = this.ghosts[idx];
    this.cursor = (idx + 1) % POOL;

    gh.active = true;
    gh.life = life;
    gh.maxLife = Math.max(0.05, life);
    gh.vx = vx;
    gh.vy = vy;
    gh.vz = vz;

    scratchColor.setHex(color);
    const coreR = 0.025 + scratchColor.r * 0.075;
    const coreG = 0.03 + scratchColor.g * 0.075;
    const coreB = 0.055 + scratchColor.b * 0.095;

    gh.mat.uniforms.uRimColor.value.copy(scratchColor);
    gh.mat.uniforms.uCoreColor.value.setRGB(coreR, coreG, coreB);
    gh.mat.uniforms.uLife.value = 1;
    gh.mat.uniforms.uOpacity.value = 0.86;

    gh.slipMat.uniforms.uRimColor.value.copy(scratchColor);
    gh.slipMat.uniforms.uCoreColor.value.setRGB(coreR, coreG, coreB);
    gh.slipMat.uniforms.uLife.value = 1;
    gh.slipMat.uniforms.uOpacity.value = 0.86;

    gh.group.position.set(x, y, z);
    gh.group.rotation.set(0, yaw + Math.PI, 0);
    gh.group.scale.set(1, 1, 1);

    // Pose the articulated rig dynamically: aerodynamic dive-spear during Meteor Dive-Slam,
    // or alternating left/right athletic sprint-dash lunge with true contralateral arm-leg counter-swing!
    const j = gh.joints;
    const isDive = vy > 0.85;
    const stride = (idx & 1) === 0 ? 1 : -1;

    if (isDive) {
      j.pelvis.position.y = 0.84;
      j.pelvis.rotation.set(0.42, 0, 0);
      j.chest.rotation.set(0.24, 0, 0);
      j.armL.rotation.set(0.62, 0, 0.22);
      j.elbowL.rotation.set(-0.78, 0, 0);
      j.armR.rotation.set(0.62, 0, -0.22);
      j.elbowR.rotation.set(-0.78, 0, 0);
      j.hipL.rotation.set(-0.68, 0, 0.08);
      j.kneeL.rotation.set(1.12, 0, 0);
      j.hipR.rotation.set(-0.42, 0, -0.08);
      j.kneeR.rotation.set(0.86, 0, 0);
      j.capeUpper.rotation.set(0.34, 0, 0);
      j.capeLower.rotation.set(0.24, 0, 0);
      j.wingL.rotation.set(0.16, 0.28, 0.20);
      j.wingR.rotation.set(0.16, -0.28, -0.20);
    } else {
      // Grounded athletic sprint height so boot sole clears y = 0 cleanly (minY >= 0.000, zero floor clip)
      j.pelvis.position.y = 0.82;
      j.pelvis.rotation.set(0.24, stride * 0.22, -stride * 0.06);
      j.chest.rotation.set(0.12, -stride * 0.28, 0);
      // True contralateral sprint arm counter-swing: left leg forward (hipL.x < 0) -> right arm forward (armR.x < 0)
      j.armL.rotation.set(stride * 0.58 + 0.16, 0, 0.16);
      j.elbowL.rotation.set(-0.88, 0, 0);
      j.armR.rotation.set(-stride * 0.58 + 0.16, 0, -0.16);
      j.elbowR.rotation.set(-0.82, 0, 0);
      // Coiled athletic stride with clearly bent knees
      j.hipL.rotation.set(stride > 0 ? -0.62 : 0.48, 0, 0.05);
      j.kneeL.rotation.set(stride > 0 ? 0.76 : 0.64, 0, 0);
      j.hipR.rotation.set(stride > 0 ? 0.48 : -0.62, 0, -0.05);
      j.kneeR.rotation.set(stride > 0 ? 0.64 : 0.76, 0, 0);
      // Flowing draped cloak trailing organically behind sprinter
      j.capeUpper.rotation.set(0.30, stride * 0.08, 0);
      j.capeLower.rotation.set(0.20, -stride * 0.06, 0);
      j.wingL.rotation.set(-0.10, 0.18, 0.10);
      j.wingR.rotation.set(-0.10, -0.18, -0.10);
    }

    j.wingL.visible = wings;
    j.wingR.visible = wings;
    j.slipstream.rotation.set(0.14, stride * 0.45, stride * 0.30);
    j.slipstream.scale.set(1, 1, 1);

    gh.group.visible = true;
  }

  update(dt: number): void {
    for (let i = 0; i < POOL; i++) {
      const gh = this.ghosts[i];
      if (!gh.active) continue;
      gh.life -= dt;
      if (gh.life <= 0) {
        gh.active = false;
        gh.group.visible = false;
        continue;
      }
      const k = gh.life / gh.maxLife;
      const age = 1 - k;
      gh.group.position.x += gh.vx * dt;
      gh.group.position.y += gh.vy * dt;
      gh.group.position.z += gh.vz * dt;

      // Subtle expansion + organic cloak trail & slipstream swirl as the afterimage dissipates
      const sc = 1 + age * 0.13;
      gh.group.scale.set(sc, sc * (0.95 + k * 0.05), sc);
      gh.joints.capeUpper.rotation.x += dt * 0.24;
      gh.joints.capeLower.rotation.x += dt * 0.34;
      gh.joints.slipstream.scale.set(1 + age * 0.42, 1 - age * 0.22, 1 + age * 0.42);
      gh.joints.slipstream.rotation.y += dt * 2.2;

      const opacity = k * k * 0.86;
      gh.mat.uniforms.uLife.value = k;
      gh.mat.uniforms.uOpacity.value = opacity;
      gh.slipMat.uniforms.uLife.value = k;
      gh.slipMat.uniforms.uOpacity.value = opacity;
    }
  }

  clear(): void {
    for (let i = 0; i < POOL; i++) {
      this.ghosts[i].active = false;
      this.ghosts[i].group.visible = false;
    }
  }

  dispose(): void {
    this.clear();
    for (let i = 0; i < POOL; i++) {
      this.ghosts[i].mat.dispose();
      this.ghosts[i].slipMat.dispose();
    }
    this.depthPrepassMat.dispose();
    for (const g of this.sharedGeos) {
      g.dispose();
    }
    this.group.clear();
    this.ghosts.length = 0;
  }
}
