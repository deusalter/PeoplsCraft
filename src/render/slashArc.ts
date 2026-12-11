// Pooled 3D Kinetic Weapon Slash Arcs & Timed Parry Shockwave Rings:
// Renders WuWa-grade dark-core obsidian + razor-sharp HDR neon-rim GLSL melee sweeps
// (3-hit combo choreography with scrolling noise-erosion ink dissipation) and
// geometric rune-circle parry shockwaves with zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';

const SLASH_POOL = 12;
const PARRY_POOL = 6;
const DIAG_ROLL = (28 * Math.PI) / 180;
const HDR_MAX = 2.2;

function setClampedRGB(c: THREE.Color, r: number, g: number, b: number, maxVal = HDR_MAX): void {
  c.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

// ============================================================================
// 1. WuWa Dark-Core + Razor HDR Rim Slash Arc GLSL Shader
// ============================================================================

const SLASH_ARC_VERT = /* glsl */ `
attribute float aU;
attribute float aV;
varying float vU;
varying float vV;

void main() {
  vU = aU;
  vV = aV;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SLASH_ARC_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;
uniform float uFinisher;
uniform float uLayer;

varying float vU;
varying float vV;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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
    p = p * 2.09 + vec2(11.3, 6.7);
    a *= 0.48;
  }
  return v;
}

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);

  // Scrolling directional ink turbulence flowing from leading tip (vU=1) back to tail (vU=0)
  vec2 flowUv = vec2(vU * 7.2 - uTime * 10.5, vV * 4.4 + uTime * 1.4);
  float n = fbm(flowUv);
  float fine = vnoise(vec2(vU * 19.0 - uTime * 18.0, vV * 9.5));

  // Crisp arc tip tapering
  float headMask = 1.0 - smoothstep(0.93, 1.0, vU);
  float tailMask = smoothstep(0.0, 0.14, vU);

  // Scrolling noise-erosion ink dissipation sweeping from trailing tail toward leading edge
  float erodeFront = prog * 1.18 - 0.16;
  float wakeCoord = vU * 0.76 + vV * 0.30;
  float inkErode = smoothstep(erodeFront - 0.18, erodeFront + 0.22, wakeCoord + (n - 0.42) * 0.44);

  // Inner ink-brush edge warped by turbulence so the trailing wake feels painterly, never geometric plastic
  float innerFeather = smoothstep(0.05, 0.28, vV + (n - 0.48) * 0.24);
  float outerCap = 1.0 - smoothstep(0.975, 1.0, vV);

  // High-speed calligraphy ink streaks along the blade sweep
  float streak = sin(vU * 28.0 - uTime * 24.0 + n * 5.2) * 0.5 + 0.5;
  float streakSharp = pow(max(streak, 0.0001), 5.0);

  vec3 col;
  float alpha;

  if (uLayer > 0.5) {
    // Secondary razor-edge filament crest (narrower outer bevel highlight + crackling sparks)
    float crestBand = smoothstep(0.18, 0.78, vV + (fine - 0.5) * 0.14);
    float razor = smoothstep(0.70, 0.96, vV) * smoothstep(0.12, 0.78, vU);
    float spark = streakSharp * smoothstep(0.28, 0.85, vV) * fine;

    col = mix(uCoreColor * 1.15, uRimColor, pow(crestBand, 1.2));
    col = mix(col, uHotColor, razor * (0.78 - 0.25 * prog));
    col += uRimColor * (spark * (0.42 + 0.30 * uFinisher));
    col = min(col, vec3(2.2));

    alpha = headMask * tailMask * innerFeather * outerCap * inkErode * (0.55 + 0.45 * crestBand) * uOpacity;
  } else {
    // Primary WuWa dark-core obsidian blade body + razor-sharp HDR neon outer cutting edge
    float warpedV = vV + (n - 0.5) * 0.11;
    float rimBand = smoothstep(0.64, 0.88, warpedV);
    float razorEdge = smoothstep(0.84, 0.965, vV) * smoothstep(0.16, 0.84, vU);

    // Subtle glowing fissure veins flickering inside the dark obsidian blade body
    float innerVein = streakSharp * smoothstep(0.22, 0.72, vV) * (1.0 - rimBand * 0.65)
                    * smoothstep(0.18, 0.88, vU) * (0.34 + 0.46 * uFinisher);
    float darkSpine = (1.0 - rimBand) * (0.78 + 0.22 * fine);

    col = mix(uCoreColor * darkSpine, uRimColor, pow(rimBand, 1.35));
    col += uRimColor * (innerVein * 0.82);
    col = mix(col, uHotColor, razorEdge * (0.70 + 0.24 * (1.0 - prog)));
    col = min(col, vec3(2.2));

    float bodyDensity = mix(0.86, 0.98, rimBand);
    alpha = headMask * tailMask * innerFeather * outerCap * inkErode * bodyDensity * uOpacity;
  }

  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

// ============================================================================
// 2. Geometric Rune-Circle Parry Shockwave GLSL Shaders
// ============================================================================

const PARRY_RUNE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PARRY_RUNE_FRAG = /* glsl */ `
uniform vec3 uRingColor;
uniform vec3 uCoreColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;

float octDist(vec2 p) {
  p = abs(p);
  float m = max(p.x, p.y);
  return max(m, (p.x + p.y) * 0.70710678);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float prog = clamp(uProgress, 0.0, 1.0);
  float a = atan(p.y, p.x);

  // Expanding dark-core gold shockwave ring (dark obsidian halo framing razor gold edges)
  float ringR = mix(0.32, 0.88, smoothstep(0.0, 0.85, prog));
  float dMain = abs(r - ringR);
  float darkInkBand = 1.0 - smoothstep(0.028, 0.095, dMain);
  float goldOuterEdge = 1.0 - smoothstep(0.004, 0.018, abs(r - (ringR + 0.042)));
  float goldInnerEdge = 1.0 - smoothstep(0.004, 0.015, abs(r - (ringR - 0.036)));
  float goldCoreLine = 1.0 - smoothstep(0.003, 0.012, dMain);

  // Secondary geometric compass / astrolabe circles
  float rOuter = 1.0 - smoothstep(0.004, 0.013, abs(r - 0.94));
  float rInner = 1.0 - smoothstep(0.004, 0.012, abs(r - 0.52));

  // Crisp counter-rotating concentric geometric ticks
  float ticksOuter = smoothstep(0.84, 0.96, cos((a + uTime * 2.6 + prog * 1.4) * 24.0))
                   * step(0.84, r) * step(r, 0.93);
  float ticksMid = smoothstep(0.86, 0.97, cos((a - uTime * 3.8 - prog * 2.2) * 12.0))
                 * step(0.535, r) * step(r, 0.625);

  // Crisp counter-rotating octagonal parry seal + 4-point cross-spark spokes
  vec2 pr1 = rot2(prog * 1.55 + uTime * 1.2) * p;
  vec2 pr2 = rot2(-prog * 1.15 - uTime * 0.9) * p;
  float oct1 = (1.0 - smoothstep(0.004, 0.015, abs(octDist(pr1) - 0.70))) * step(r, 0.84);
  float oct2 = (1.0 - smoothstep(0.004, 0.014, abs(octDist(rot2(0.392699) * pr2) - 0.70))) * step(r, 0.84);
  float crossSpokes = pow(max(0.0001, abs(cos((a + prog * 0.8) * 2.0))), 36.0)
                    * smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.76, 0.92, r));

  // Subtle dark negative-space backing behind filigree so gold ticks pop cleanly on bright ground
  float runeMask = clamp(
    goldOuterEdge * 1.1 + goldInnerEdge * 0.85 + goldCoreLine * 0.75 +
    rOuter * 0.82 + rInner * 0.7 +
    ticksOuter * 0.95 + ticksMid * 0.88 +
    max(oct1, oct2) * 0.85 + crossSpokes * 0.78,
    0.0, 1.0
  );
  float sharpRune = smoothstep(0.16, 0.74, runeMask);
  float darkBacking = clamp(darkInkBand * 0.76 + (1.0 - smoothstep(0.62, 0.96, r)) * 0.16, 0.0, 0.82);

  // Dark obsidian interior contrasted against crisp gold HDR runes (strictly <= 2.2, zero white blowout)
  vec3 col = mix(uCoreColor, uRingColor, sharpRune);
  col = mix(col, uHotColor, clamp(goldOuterEdge * 0.65 + crossSpokes * 0.45, 0.0, 1.0) * (1.0 - prog * 0.45));
  col = min(col, vec3(2.2));

  float alpha = clamp(darkBacking + sharpRune * 0.92, 0.0, 0.95) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const PARRY_BAND_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PARRY_BAND_FRAG = /* glsl */ `
uniform vec3 uRingColor;
uniform vec3 uCoreColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;

void main() {
  // vUv.x wraps 0..1 around torus circumference, vUv.y wraps 0..1 around tube cross-section
  float cross = abs(fract(vUv.y + 0.25) * 2.0 - 1.0); // 0 center dark core, 1 outer rim
  float seg = smoothstep(0.18, 0.42, sin(vUv.x * 6.2831853 * 12.0 + uTime * 9.0) * 0.5 + 0.5);
  float rim = smoothstep(0.45, 0.88, cross);
  float razor = smoothstep(0.82, 0.98, cross);

  vec3 col = mix(uCoreColor, uRingColor, pow(rim, 1.25));
  col = mix(col, uHotColor, razor * (0.65 + 0.35 * seg) * (1.0 - uProgress * 0.4));
  col = min(col, vec3(2.2));

  float alpha = (0.48 + 0.46 * rim + 0.06 * seg) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
}
`;

interface SlashSlot {
  active: boolean;
  age: number;
  dur: number;
  baseScale: number;
  startAngle: number;
  endAngle: number;
  pivot: THREE.Group;
  sweep: THREE.Group;
  blade: THREE.Mesh;
  core: THREE.Mesh;
  bladeMat: THREE.ShaderMaterial;
  coreMat: THREE.ShaderMaterial;
}

interface ParrySlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  ringDisc: THREE.Mesh;
  ringOuter: THREE.Mesh;
  discMat: THREE.ShaderMaterial;
  outerMat: THREE.ShaderMaterial;
}

/**
 * Curved 3D crescent ribbon centered around local -Z (forward) in the XZ plane.
 * Tapers sharply at both tips with a cupped outer edge and crisp baked UV attributes:
 * - `aU`: 0..1 along the arc (0 = trailing tail, 1 = leading tip)
 * - `aV`: 0..1 across the blade width (0 = inner wake, 1 = outer razor cutting edge)
 */
function buildCrescentGeo(arcSpan: number, innerR: number, outerR: number, cupY: number, segs: number): THREE.BufferGeometry {
  const vertCount = (segs + 1) * 2;
  const pos = new Float32Array(vertCount * 3);
  const aU = new Float32Array(vertCount);
  const aV = new Float32Array(vertCount);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    // Asymmetric blade profile: sharper tail, bold leading crescent belly
    const taper = Math.pow(Math.sin(u * Math.PI), 0.62) * (0.55 + 0.45 * u);
    const rOut = outerR;
    const rIn = lerp(outerR, innerR, taper);
    const sa = Math.sin(a), ca = Math.cos(a);
    const yCup = Math.sin(u * Math.PI) * cupY;

    const i0 = i * 2;
    const i1 = i0 + 1;
    // Inner trailing edge (around -Z forward: x = sin(a)*r, z = -cos(a)*r)
    pos[i0 * 3] = sa * rIn;
    pos[i0 * 3 + 1] = -yCup * 0.4;
    pos[i0 * 3 + 2] = -ca * rIn;
    // Outer razor leading edge
    pos[i1 * 3] = sa * rOut;
    pos[i1 * 3 + 1] = yCup;
    pos[i1 * 3 + 2] = -ca * rOut;

    aU[i0] = u;
    aV[i0] = 0.0;
    aU[i1] = u;
    aV[i1] = 1.0;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
  geo.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
  geo.setIndex(idx);
  return geo;
}

function makeSlashShaderMat(layer: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SLASH_ARC_VERT,
    fragmentShader: SLASH_ARC_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.03, 0.02, 0.06) },
      uRimColor: { value: new THREE.Color(1.4, 1.8, 2.1) },
      uHotColor: { value: new THREE.Color(2.15, 2.05, 1.9) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uFinisher: { value: 0 },
      uLayer: { value: layer },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeParryRuneMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PARRY_RUNE_VERT,
    fragmentShader: PARRY_RUNE_FRAG,
    uniforms: {
      uRingColor: { value: new THREE.Color(1.95, 1.55, 0.42) },
      uCoreColor: { value: new THREE.Color(0.05, 0.03, 0.02) },
      uHotColor: { value: new THREE.Color(2.18, 1.92, 1.15) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeParryBandMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PARRY_BAND_VERT,
    fragmentShader: PARRY_BAND_FRAG,
    uniforms: {
      uRingColor: { value: new THREE.Color(1.95, 1.55, 0.42) },
      uCoreColor: { value: new THREE.Color(0.05, 0.03, 0.02) },
      uHotColor: { value: new THREE.Color(2.18, 1.95, 1.25) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export class SlashArcs {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly slashGeo: THREE.BufferGeometry;
  private readonly slashCoreGeo: THREE.BufferGeometry;
  private readonly finisherGeo: THREE.BufferGeometry;
  private readonly finisherCoreGeo: THREE.BufferGeometry;
  private readonly parryDiscGeo: THREE.BufferGeometry;
  private readonly parryOuterGeo: THREE.BufferGeometry;
  private readonly slashes: SlashSlot[] = [];
  private readonly parries: ParrySlot[] = [];
  private readonly tmpColor = new THREE.Color();
  private readonly finisherTint = new THREE.Color(1.0, 0.34, 0.14);
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    // 145-degree crisp combo slash crescent + 300-degree massive finisher crescent
    this.slashGeo = buildCrescentGeo((145 * Math.PI) / 180, 1.02, 2.06, 0.15, 28);
    this.slashCoreGeo = buildCrescentGeo((138 * Math.PI) / 180, 1.72, 2.10, 0.17, 24);
    this.finisherGeo = buildCrescentGeo((300 * Math.PI) / 180, 1.02, 2.28, 0.22, 46);
    this.finisherCoreGeo = buildCrescentGeo((288 * Math.PI) / 180, 1.84, 2.33, 0.24, 40);

    // Geometric rune-circle parry disc + tilted 3D dark-core ring band
    this.parryDiscGeo = new THREE.PlaneGeometry(2.35, 2.35);
    this.parryOuterGeo = new THREE.TorusGeometry(0.92, 0.052, 8, 36);

    for (let i = 0; i < SLASH_POOL; i++) {
      const pivot = new THREE.Group();
      const sweep = new THREE.Group();
      pivot.visible = false;
      pivot.frustumCulled = false;
      sweep.frustumCulled = false;

      const bladeMat = makeSlashShaderMat(0);
      const coreMat = makeSlashShaderMat(1);

      const blade = new THREE.Mesh(this.slashGeo, bladeMat);
      const core = new THREE.Mesh(this.slashCoreGeo, coreMat);
      blade.frustumCulled = false;
      core.frustumCulled = false;
      blade.renderOrder = 9;
      core.renderOrder = 10;
      core.position.y = 0.018;

      sweep.add(blade, core);
      pivot.add(sweep);
      this.group.add(pivot);
      this.slashes.push({
        active: false,
        age: 0,
        dur: 0.24,
        baseScale: 1,
        startAngle: 0,
        endAngle: 0,
        pivot,
        sweep,
        blade,
        core,
        bladeMat,
        coreMat,
      });
    }

    for (let i = 0; i < PARRY_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      group.frustumCulled = false;

      const discMat = makeParryRuneMat();
      const outerMat = makeParryBandMat();

      const ringDisc = new THREE.Mesh(this.parryDiscGeo, discMat);
      const ringOuter = new THREE.Mesh(this.parryOuterGeo, outerMat);
      ringDisc.frustumCulled = false;
      ringOuter.frustumCulled = false;
      ringDisc.renderOrder = 9;
      ringOuter.renderOrder = 10;
      ringDisc.rotation.x = -Math.PI * 0.5;
      ringOuter.rotation.set(Math.PI * 0.34, 0.42, 0);

      group.add(ringDisc, ringOuter);
      this.group.add(group);
      this.parries.push({
        active: false,
        age: 0,
        dur: 0.32,
        group,
        ringDisc,
        ringOuter,
        discMat,
        outerMat,
      });
    }

    this.scene.add(this.group);
  }

  private acquireSlash(): SlashSlot {
    let oldest = this.slashes[0];
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private acquireParry(): ParrySlot {
    let oldest = this.parries[0];
    for (let i = 0; i < this.parries.length; i++) {
      const p = this.parries[i];
      if (!p.active) return p;
      if (p.age > oldest.age) oldest = p;
    }
    return oldest;
  }

  /**
   * Spawns a curved 3D crescent melee slash arc in front of the attacker.
   * - comboStep 1: diagonal right-to-left slash (+28 deg roll)
   * - comboStep 2: reverse diagonal left-to-right slash (-28 deg roll)
   * - comboStep >= 3: massive dark-obsidian & molten crimson-gold 300-deg finisher (scale * 1.55, HDR <= 2.2)
   */
  spawnSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    comboStep: number,
    colorHex: number,
    scale = 1,
  ): void {
    if (this.disposed) return;
    const slot = this.acquireSlash();
    const isFinisher = comboStep >= 3;
    const isReverse = comboStep === 2;

    slot.active = true;
    slot.age = 0;
    slot.dur = isFinisher ? 0.34 : 0.24;
    slot.baseScale = isFinisher ? scale * 1.55 : scale;

    slot.blade.geometry = isFinisher ? this.finisherGeo : this.slashGeo;
    slot.core.geometry = isFinisher ? this.finisherCoreGeo : this.slashCoreGeo;

    // Position slightly forward in the strike direction so the crescent wraps cleanly in view
    const cp = Math.cos(pitch);
    const fx = -Math.sin(yaw) * cp;
    const fy = Math.sin(pitch);
    const fz = -Math.cos(yaw) * cp;
    slot.pivot.position.set(x + fx * 0.28, y + fy * 0.28, z + fz * 0.28);

    const roll = isFinisher ? 0 : isReverse ? -DIAG_ROLL : DIAG_ROLL;
    slot.pivot.rotation.set(pitch, yaw, roll, 'YXZ');

    if (isFinisher) {
      slot.startAngle = -0.95;
      slot.endAngle = 1.25;
      slot.sweep.scale.set(1, 1, 1);
    } else if (isReverse) {
      // Left-to-right sweep: mirror crescent horizontally so leading edge drives left -> right
      slot.startAngle = 0.72;
      slot.endAngle = -0.68;
      slot.sweep.scale.set(-1, 1, 1);
    } else {
      // Right-to-left sweep
      slot.startAngle = -0.72;
      slot.endAngle = 0.68;
      slot.sweep.scale.set(1, 1, 1);
    }

    this.tmpColor.setHex(colorHex);
    const bU = slot.bladeMat.uniforms;
    const cU = slot.coreMat.uniforms;

    if (isFinisher) {
      this.tmpColor.lerp(this.finisherTint, 0.55);
      // Deep charred obsidian-crimson void inner body
      const coreR = 0.055 + this.tmpColor.r * 0.06;
      const coreG = 0.015 + this.tmpColor.g * 0.025;
      const coreB = 0.035 + this.tmpColor.b * 0.04;
      setClampedRGB(bU.uCoreColor.value as THREE.Color, coreR, coreG, coreB, 0.25);
      setClampedRGB(cU.uCoreColor.value as THREE.Color, coreR * 1.4, coreG * 1.4, coreB * 1.4, 0.35);

      // Blazing crimson-amber HDR rim strictly clamped <= 2.2
      setClampedRGB(bU.uRimColor.value as THREE.Color, this.tmpColor.r * 2.1, this.tmpColor.g * 1.85, this.tmpColor.b * 1.75);
      setClampedRGB(cU.uRimColor.value as THREE.Color, this.tmpColor.r * 2.15, this.tmpColor.g * 1.95, this.tmpColor.b * 1.8);
      setClampedRGB(bU.uHotColor.value as THREE.Color, 2.2, 1.78, 0.92);
      setClampedRGB(cU.uHotColor.value as THREE.Color, 2.2, 1.9, 1.15);
    } else {
      const hdr = isReverse ? 1.95 : 1.82;
      // Deep obsidian-void inner blade body subtly tinted by weapon element
      const coreR = 0.025 + this.tmpColor.r * 0.055;
      const coreG = 0.020 + this.tmpColor.g * 0.042;
      const coreB = 0.052 + this.tmpColor.b * 0.068;
      setClampedRGB(bU.uCoreColor.value as THREE.Color, coreR, coreG, coreB, 0.22);
      setClampedRGB(cU.uCoreColor.value as THREE.Color, coreR * 1.35, coreG * 1.35, coreB * 1.35, 0.3);

      // Razor-sharp saturated neon HDR cutting rim strictly clamped <= 2.2
      setClampedRGB(bU.uRimColor.value as THREE.Color, this.tmpColor.r * hdr, this.tmpColor.g * hdr, this.tmpColor.b * hdr);
      setClampedRGB(cU.uRimColor.value as THREE.Color, this.tmpColor.r * 2.05, this.tmpColor.g * 2.05, this.tmpColor.b * 2.05);
      setClampedRGB(
        bU.uHotColor.value as THREE.Color,
        1.15 + this.tmpColor.r * 0.95,
        1.15 + this.tmpColor.g * 0.95,
        1.15 + this.tmpColor.b * 0.95,
      );
      setClampedRGB(
        cU.uHotColor.value as THREE.Color,
        1.25 + this.tmpColor.r * 0.92,
        1.25 + this.tmpColor.g * 0.92,
        1.25 + this.tmpColor.b * 0.92,
      );
    }

    bU.uFinisher.value = isFinisher ? 1 : 0;
    cU.uFinisher.value = isFinisher ? 1 : 0;
    bU.uProgress.value = 0;
    cU.uProgress.value = 0;
    bU.uOpacity.value = 1;
    cU.uOpacity.value = 1;
    bU.uTime.value = this.elapsed;
    cU.uTime.value = this.elapsed;

    slot.sweep.rotation.y = slot.startAngle;
    slot.pivot.scale.setScalar(slot.baseScale * 0.85);
    slot.pivot.visible = true;
  }

  /** Spawns an expanding dark-core geometric rune-circle parry shockwave with clamped HDR gold rim. */
  spawnParryRing(x: number, y: number, z: number, colorHex = 0xffd252): void {
    if (this.disposed) return;
    const slot = this.acquireParry();
    slot.active = true;
    slot.age = 0;
    slot.dur = 0.32;

    slot.group.position.set(x, y, z);
    slot.group.scale.setScalar(0.38);
    slot.ringOuter.rotation.set(Math.PI * 0.34, 0.42, 0);

    this.tmpColor.setHex(colorHex);
    const dU = slot.discMat.uniforms;
    const oU = slot.outerMat.uniforms;

    const coreR = 0.045 + this.tmpColor.r * 0.04;
    const coreG = 0.030 + this.tmpColor.g * 0.03;
    const coreB = 0.025 + this.tmpColor.b * 0.03;
    setClampedRGB(dU.uCoreColor.value as THREE.Color, coreR, coreG, coreB, 0.2);
    setClampedRGB(oU.uCoreColor.value as THREE.Color, coreR, coreG, coreB, 0.2);

    setClampedRGB(dU.uRingColor.value as THREE.Color, this.tmpColor.r * 2.05, this.tmpColor.g * 1.95, this.tmpColor.b * 1.75);
    setClampedRGB(oU.uRingColor.value as THREE.Color, this.tmpColor.r * 2.1, this.tmpColor.g * 1.95, this.tmpColor.b * 1.75);
    setClampedRGB(dU.uHotColor.value as THREE.Color, 2.2, 1.96, 1.28);
    setClampedRGB(oU.uHotColor.value as THREE.Color, 2.2, 2.0, 1.38);

    dU.uProgress.value = 0;
    oU.uProgress.value = 0;
    dU.uOpacity.value = 1;
    oU.uOpacity.value = 1;
    dU.uTime.value = this.elapsed;
    oU.uTime.value = this.elapsed;
    slot.group.visible = true;
  }

  update(dt: number): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);
    this.elapsed += step;

    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.pivot.visible = false;
        s.bladeMat.uniforms.uOpacity.value = 0;
        s.coreMat.uniforms.uOpacity.value = 0;
        continue;
      }
      const u = clamp(s.age / s.dur, 0, 1);
      // Crisp exponential ease-out sweep
      const ease = 1 - Math.exp(-u * 7.8);
      s.sweep.rotation.y = lerp(s.startAngle, s.endAngle, ease);
      s.pivot.scale.setScalar(s.baseScale * (0.86 + 0.28 * ease));

      const fade = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.45);
      s.bladeMat.uniforms.uProgress.value = u;
      s.bladeMat.uniforms.uOpacity.value = fade * 0.96;
      s.bladeMat.uniforms.uTime.value = this.elapsed;

      s.coreMat.uniforms.uProgress.value = u;
      s.coreMat.uniforms.uOpacity.value = Math.pow(fade, 1.2) * 0.92;
      s.coreMat.uniforms.uTime.value = this.elapsed;
    }

    for (let i = 0; i < this.parries.length; i++) {
      const p = this.parries[i];
      if (!p.active) continue;
      p.age += step;
      if (p.age >= p.dur) {
        p.active = false;
        p.group.visible = false;
        p.discMat.uniforms.uOpacity.value = 0;
        p.outerMat.uniforms.uOpacity.value = 0;
        continue;
      }
      const u = clamp(p.age / p.dur, 0, 1);
      const ease = 1 - Math.exp(-u * 6.8);
      p.group.scale.setScalar(lerp(0.38, 3.25, ease));
      p.ringOuter.rotation.z = u * 2.5;
      const fade = Math.pow(1 - u, 1.45);

      p.discMat.uniforms.uProgress.value = u;
      p.discMat.uniforms.uOpacity.value = fade * 0.95;
      p.discMat.uniforms.uTime.value = this.elapsed;

      p.outerMat.uniforms.uProgress.value = u;
      p.outerMat.uniforms.uOpacity.value = fade * 0.88;
      p.outerMat.uniforms.uTime.value = this.elapsed;
    }
  }

  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slashes.length; i++) if (this.slashes[i].active) n++;
    for (let i = 0; i < this.parries.length; i++) if (this.parries[i].active) n++;
    return n;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.visible = false;
    this.scene.remove(this.group);
    this.slashGeo.dispose();
    this.slashCoreGeo.dispose();
    this.finisherGeo.dispose();
    this.finisherCoreGeo.dispose();
    this.parryDiscGeo.dispose();
    this.parryOuterGeo.dispose();
    for (let i = 0; i < this.slashes.length; i++) {
      this.slashes[i].active = false;
      this.slashes[i].bladeMat.dispose();
      this.slashes[i].coreMat.dispose();
    }
    for (let i = 0; i < this.parries.length; i++) {
      this.parries[i].active = false;
      this.parries[i].discMat.dispose();
      this.parries[i].outerMat.dispose();
    }
  }
}
