// Sculpted 3D First-Person Off-Hand Elemental Ward & Parry Sigil (`OffhandView`).
// Designed to attach directly to `leftHandGroup` in `src/game.ts` (first-person `handScene`).
// Craft invariants: ZERO BoxGeometry, ZERO AdditiveBlending (strictly NormalBlending),
// dark-core + strictly clamped HDR <= 2.0, zero per-frame allocations, and clean disposal.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { bakeSculptedGeo, easeOutBack, easeOutExpo, type RGB } from './bossRig';

export type OffhandElement = 'ember' | 'storm' | 'rift' | 'frost' | '';

export const OFFHAND_MAX_HDR = 2.0;
export const PARRY_WARD_DURATION = 0.42;

interface ElementPalette {
  readonly core: RGB;
  readonly rim: RGB;
  readonly hot: RGB;
}

const ELEMENT_PALETTES: Record<Exclude<OffhandElement, ''>, ElementPalette> = {
  // Warm molten gold-orange
  ember: {
    core: [0.062, 0.024, 0.014],
    rim: [1.92, 0.94, 0.22],
    hot: [2.0, 1.54, 0.58],
  },
  // Electric arc cyan
  storm: {
    core: [0.018, 0.038, 0.068],
    rim: [0.22, 1.56, 1.96],
    hot: [0.95, 1.88, 2.0],
  },
  // Astral void violet
  rift: {
    core: [0.048, 0.016, 0.074],
    rim: [1.42, 0.38, 1.96],
    hot: [1.86, 1.08, 2.0],
  },
  // Glacial crystalline ice-blue
  frost: {
    core: [0.02, 0.048, 0.08],
    rim: [0.54, 1.54, 1.98],
    hot: [1.36, 1.88, 2.0],
  },
};

const PARRY_PALETTE_NORMAL: ElementPalette = {
  core: [0.042, 0.032, 0.062],
  rim: [1.9, 1.46, 0.38],
  hot: [2.0, 1.82, 0.96],
};

const PARRY_PALETTE_PERFECT: ElementPalette = {
  core: [0.055, 0.038, 0.072],
  rim: [1.98, 1.62, 0.48],
  hot: [2.0, 1.94, 1.28],
};

const CONCERTO_PALETTE: ElementPalette = {
  core: [0.048, 0.04, 0.064],
  rim: [1.82, 1.56, 0.78],
  hot: [1.98, 1.92, 1.42],
};

function setClampedRGB(target: THREE.Color, r: number, g: number, b: number, maxVal = OFFHAND_MAX_HDR): void {
  target.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

function setClampedColorFromRGB(target: THREE.Color, src: RGB, maxVal = OFFHAND_MAX_HDR): void {
  setClampedRGB(target, src[0], src[1], src[2], maxVal);
}

function lerpClampedRGB(
  target: THREE.Color,
  goal: RGB,
  alpha: number,
  maxVal = OFFHAND_MAX_HDR,
): void {
  target.setRGB(
    clamp(lerp(target.r, goal[0], alpha), 0, maxVal),
    clamp(lerp(target.g, goal[1], alpha), 0, maxVal),
    clamp(lerp(target.b, goal[2], alpha), 0, maxVal),
  );
}

// ============================================================================
// 1. Sculpted Zero-BoxGeometry Procedural Mesh Builders
// ============================================================================

/**
 * Builds a beveled 3D faceted elemental rune-ring in the XY plane with a subtle
 * 6-fold hexagonal astrolabe crest modulation and chamfered 6-vertex cross-section.
 * Attributes: `aAngle` (0..1), `aRad` (0 inner -> 1 outer), `aEdge` (0 core bevel -> 1 razor edge).
 */
function buildFacetedRuneRingGeo(
  innerR = 0.064,
  outerR = 0.088,
  halfDepth = 0.0095,
  segs = 24,
): THREE.BufferGeometry {
  const profile: readonly { rad: number; z: number; edge: number }[] = [
    { rad: 0.0, z: 0.0, edge: 1.0 },
    { rad: 0.26, z: halfDepth, edge: 0.22 },
    { rad: 0.74, z: halfDepth, edge: 0.34 },
    { rad: 1.0, z: 0.0, edge: 1.0 },
    { rad: 0.74, z: -halfDepth, edge: 0.34 },
    { rad: 0.26, z: -halfDepth, edge: 0.22 },
  ];

  const pLen = profile.length;
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Subtle 6-fold hex facet crest so the band reads as forged arcane metalwork
    const hexFlare = 1 + 0.048 * Math.cos(ang * 6);
    for (let p = 0; p < pLen; p++) {
      const pr = profile[p];
      const r = lerp(innerR, outerR, pr.rad) * (1 + (hexFlare - 1) * pr.rad);
      positions.push(ca * r, sa * r, pr.z);
      aAngle.push(u);
      aRad.push(pr.rad);
      aEdge.push(pr.edge);
    }
  }

  for (let i = 0; i < segs; i++) {
    const colA = i * pLen;
    const colB = (i + 1) * pLen;
    for (let p = 0; p < pLen; p++) {
      const pn = (p + 1) % pLen;
      indices.push(colA + p, colB + p, colA + pn);
      indices.push(colA + pn, colB + p, colB + pn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds 6 orbiting faceted octahedral diamond rune-nodes arranged radially around the ring.
 * Zero BoxGeometry; carries `aRad` (0 belly -> 1 razor tip) and `aEdge` (bevel highlight).
 */
function buildRunePipsGeo(orbitR = 0.098, count = 6): THREE.BufferGeometry {
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, angU: number, rad: number, edge: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    aAngle.push(angU);
    aRad.push(rad);
    aEdge.push(edge);
    return idx;
  };

  for (let i = 0; i < count; i++) {
    const u = i / count;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tx = -sa;
    const ty = ca;

    const cx = ca * orbitR;
    const cy = sa * orbitR;
    const lenOut = 0.015;
    const lenIn = 0.011;
    const halfW = 0.0068;
    const halfZ = 0.0056;

    const tipOut = pushVert(cx + ca * lenOut, cy + sa * lenOut, 0, u, 1.0, 1.0);
    const tipIn = pushVert(cx - ca * lenIn, cy - sa * lenIn, 0, u, 0.85, 0.9);
    const left = pushVert(cx + tx * halfW, cy + ty * halfW, 0, u, 0.45, 0.85);
    const right = pushVert(cx - tx * halfW, cy - ty * halfW, 0, u, 0.45, 0.85);
    const front = pushVert(cx, cy, halfZ, u, 0.22, 0.18);
    const back = pushVert(cx, cy, -halfZ, u, 0.22, 0.18);

    indices.push(
      tipOut, front, left,
      tipOut, left, back,
      tipOut, back, right,
      tipOut, right, front,
      tipIn, left, front,
      tipIn, back, left,
      tipIn, right, back,
      tipIn, front, right,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the sculpted hexagonal dark-core + golden-rimmed aegis buckler plate in the XY plane.
 * Uses 3 concentric hexagonal dome rings (front + recessed back) so the ward reads as a tactile
 * beveled arcane buckler rather than a flat billboard.
 */
function buildHexAegisCoreGeo(radius = 0.138, domeZ = 0.022): THREE.BufferGeometry {
  const sides = 6;
  const rings: readonly { scale: number; z: number; rad: number; edge: number }[] = [
    { scale: 0.42, z: domeZ * 0.86, rad: 0.36, edge: 0.32 },
    { scale: 0.82, z: domeZ * 0.42, rad: 0.78, edge: 0.62 },
    { scale: 1.0, z: 0.0, rad: 1.0, edge: 1.0 },
  ];

  const positions: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const aAngle: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, rad: number, edge: number, angU: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    aRad.push(rad);
    aEdge.push(edge);
    aAngle.push(angU);
    return idx;
  };

  // Front face apex + 3 concentric hex rings
  const frontApex = pushVert(0, 0, domeZ, 0.0, 0.18, 0.0);
  const frontRows: number[][] = [];
  for (let r = 0; r < rings.length; r++) {
    const rg = rings[r];
    const row: number[] = [];
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2 + Math.PI / 6;
      row.push(
        pushVert(
          Math.cos(ang) * radius * rg.scale,
          Math.sin(ang) * radius * rg.scale,
          rg.z,
          rg.rad,
          rg.edge,
          s / sides,
        ),
      );
    }
    frontRows.push(row);
  }

  // Front apex fan
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    indices.push(frontApex, frontRows[0][s], frontRows[0][sn]);
  }
  // Front concentric hex bands
  for (let r = 0; r < rings.length - 1; r++) {
    const a = frontRows[r];
    const b = frontRows[r + 1];
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(a[s], b[s], a[sn]);
      indices.push(a[sn], b[s], b[sn]);
    }
  }

  // Recessed back face (so oblique/camera-side views never see through a hollow back)
  const backApex = pushVert(0, 0, -domeZ * 0.48, 0.0, 0.12, 0.0);
  const outerRow = frontRows[rings.length - 1];
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    indices.push(backApex, outerRow[sn], outerRow[s]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a forged 3D sculpted hexagonal metallic bezel frame + 6 tapered corner spear-prongs
 * with baked directional + rim + AO vertex shading (`bakeSculptedGeo`, strictly <= 1.35 RGB).
 */
function buildHexAegisFrameGeo(innerR = 0.128, outerR = 0.152, halfDepth = 0.013): THREE.BufferGeometry {
  const sides = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  const profile: readonly [number, number][] = [
    [innerR, 0],
    [lerp(innerR, outerR, 0.35), halfDepth],
    [outerR, 0],
    [lerp(innerR, outerR, 0.35), -halfDepth],
  ];
  const pLen = profile.length;

  // 1. Chamfered hexagonal bezel ring
  for (let s = 0; s < sides; s++) {
    const ang = (s / sides) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (let p = 0; p < pLen; p++) {
      const [r, z] = profile[p];
      positions.push(ca * r, sa * r, z);
    }
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const colA = s * pLen;
    const colB = sn * pLen;
    for (let p = 0; p < pLen; p++) {
      const pn = (p + 1) % pLen;
      indices.push(colA + p, colB + p, colA + pn);
      indices.push(colA + pn, colB + p, colB + pn);
    }
  }

  // 2. Six sculpted corner spear-chevrons jutting cleanly from the 6 hex vertices
  const pushV = (x: number, y: number, z: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  for (let s = 0; s < sides; s++) {
    const ang = (s / sides) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tx = -sa;
    const ty = ca;

    const baseR = outerR * 0.92;
    const midR = outerR * 1.08;
    const tipR = outerR * 1.24;
    const w = 0.016;
    const dz = halfDepth * 0.95;

    const base = pushV(ca * baseR, sa * baseR, 0);
    const tip = pushV(ca * tipR, sa * tipR, 0.004);
    const left = pushV(ca * midR + tx * w, sa * midR + ty * w, 0);
    const right = pushV(ca * midR - tx * w, sa * midR - ty * w, 0);
    const front = pushV(ca * midR, sa * midR, dz);
    const back = pushV(ca * midR, sa * midR, -dz);

    indices.push(
      base, front, left,
      base, left, back,
      base, back, right,
      base, right, front,
      front, tip, left,
      left, tip, back,
      back, tip, right,
      right, tip, front,
    );
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();

  // Dark obsidian-gunmetal base with warm burnished antique-gold rim highlight
  return bakeSculptedGeo(geo, [0.14, 0.12, 0.17], [0.88, 0.66, 0.24], {
    keyDir: [-0.38, 0.78, 0.49],
    aoStrength: 0.26,
    rimPower: 1.65,
    rimStrength: 0.56,
    metallicSpec: 0.34,
  });
}

/**
 * Builds an expanding 6-pointed faceted parry shock-halo ring in the XY plane.
 */
function buildParryShockHaloGeo(innerR = 0.12, outerR = 0.185, segs = 36): THREE.BufferGeometry {
  const profile: readonly { rad: number; z: number; edge: number }[] = [
    { rad: 0.0, z: -0.004, edge: 0.72 },
    { rad: 0.36, z: 0.008, edge: 0.18 },
    { rad: 0.74, z: 0.005, edge: 0.46 },
    { rad: 1.0, z: -0.003, edge: 1.0 },
  ];
  const stride = profile.length;
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const starFlare = 1 + 0.085 * Math.cos((u * Math.PI * 2) * 6);
    for (let p = 0; p < stride; p++) {
      const pr = profile[p];
      const r = lerp(innerR, outerR, pr.rad) * (1 + (starFlare - 1) * pr.rad);
      positions.push(ca * r, sa * r, pr.z);
      aAngle.push(u);
      aRad.push(pr.rad);
      aEdge.push(pr.edge);
    }
  }

  for (let i = 0; i < segs; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let p = 0; p < stride - 1; p++) {
      indices.push(colA + p, colB + p, colA + p + 1);
      indices.push(colA + p + 1, colB + p, colB + p + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single sculpted 3D swept crescent blade (beveled diamond cross-section tapering cleanly
 * to razor needle tips at both horns) for the Concerto Ready twin-crescent shimmer orbit.
 */
function buildCrescentBladeGeo(
  radius = 0.112,
  arcSpan = Math.PI * 0.72,
  maxHalfW = 0.014,
  halfThick = 0.0065,
  segs = 22,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const aArc: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = (u - 0.5) * arcSpan;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    // Taper smoothly to razor horns at u = 0 and u = 1
    const envelope = Math.pow(Math.sin(u * Math.PI), 0.82);
    const w = Math.max(0.0008, maxHalfW * envelope);
    const t = Math.max(0.0005, halfThick * envelope);
    // Subtle outward sickle sweep at the belly
    const rMid = radius + w * 0.35;

    // 4-point beveled diamond cross-section: inner horn edge, front spine, outer cutting edge, back spine
    const rIn = rMid - w * 0.65;
    const rOut = rMid + w * 1.15;

    // 0: inner concave edge
    positions.push(ca * rIn, sa * rIn, 0);
    aArc.push(u);
    aEdge.push(0.75);

    // 1: front spine ridge
    positions.push(ca * rMid, sa * rMid, t);
    aArc.push(u);
    aEdge.push(0.14);

    // 2: outer convex razor cutting edge
    positions.push(ca * rOut, sa * rOut, 0);
    aArc.push(u);
    aEdge.push(1.0);

    // 3: back spine ridge
    positions.push(ca * rMid, sa * rMid, -t);
    aArc.push(u);
    aEdge.push(0.14);
  }

  const stride = 4;
  for (let i = 0; i < segs; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let p = 0; p < stride; p++) {
      const pn = (p + 1) % stride;
      indices.push(colA + p, colB + p, colA + pn);
      indices.push(colA + pn, colB + p, colB + pn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aArc', new THREE.Float32BufferAttribute(aArc, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 2. Dark-Core + Clamped HDR <= 2.0 GLSL Shaders (Strictly NormalBlending)
// ============================================================================

const RUNE_RING_VERT = /* glsl */ `
attribute float aAngle;
attribute float aRad;
attribute float aEdge;
varying float vAngle;
varying float vRad;
varying float vEdge;

void main() {
  vAngle = aAngle;
  vRad = aRad;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RUNE_RING_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPulse;

varying float vAngle;
varying float vRad;
varying float vEdge;

void main() {
  if (uOpacity <= 0.01) discard;

  float edgeRim = smoothstep(0.32, 0.96, vEdge);
  float runeWave = sin(vAngle * 6.2831853 * 12.0 - uTime * 3.4);
  float glyph = smoothstep(0.42, 0.88, runeWave) * smoothstep(0.14, 0.50, vRad) * (1.0 - smoothstep(0.62, 0.94, vRad));
  float glint = pow(0.5 + 0.5 * cos(vAngle * 6.2831853 * 2.0 + uTime * 2.6), 4.0);

  float rimMask = clamp(edgeRim * 0.94 + glyph * 0.62, 0.0, 1.0);
  vec3 col = mix(uCoreColor, uRimColor, pow(rimMask, 1.15));
  col = mix(col, uHotColor, clamp((glint * edgeRim * 0.65 + uPulse * 0.42), 0.0, 1.0));
  col = min(col, vec3(2.0));

  float alpha = clamp((0.68 + 0.28 * rimMask) * uOpacity, 0.0, 0.94);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const HEX_AEGIS_VERT = /* glsl */ `
attribute float aRad;
attribute float aEdge;
attribute float aAngle;
varying float vRad;
varying float vEdge;
varying float vAngle;

void main() {
  vRad = aRad;
  vEdge = aEdge;
  vAngle = aAngle;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HEX_AEGIS_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uPerfect;

varying float vRad;
varying float vEdge;
varying float vAngle;

void main() {
  if (uOpacity <= 0.01) discard;

  float prog = clamp(uProgress, 0.0, 1.0);
  // Crisp outer golden rim + inner sacred hexagonal ring seam
  float outerRim = smoothstep(0.74, 0.98, vRad);
  float innerRing = exp(-pow((vRad - 0.42) * 14.0, 2.0));
  float spoke = pow(abs(cos(vAngle * 6.2831853 * 3.0)), 10.0) * smoothstep(0.18, 0.92, vRad);
  float wave = exp(-pow((vRad - fract(prog * 1.65 + uTime * 0.4)) * 9.0, 2.0)) * (1.0 - prog * 0.65);

  float energyMask = clamp(
    outerRim * 1.08 +
    innerRing * (0.68 + 0.25 * uPerfect) +
    spoke * 0.34 +
    wave * (0.48 + 0.32 * uPerfect) +
    vEdge * 0.22,
    0.0,
    1.0
  );

  // Dark obsidian core keeps center legible and high-contrast while edges flare golden HDR
  float coreDepth = 1.0 - smoothstep(0.05, 0.68, vRad);
  vec3 col = mix(uCoreColor, uRimColor, energyMask * (1.0 - coreDepth * 0.58));
  float hotBand = clamp(outerRim * (0.62 + 0.30 * uPerfect) + wave * 0.42, 0.0, 1.0);
  col = mix(col, uHotColor, hotBand * (1.0 - prog * 0.35));
  col = min(col, vec3(2.0));

  float alpha = clamp((0.62 + 0.34 * energyMask) * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const PARRY_SHOCK_VERT = /* glsl */ `
attribute float aAngle;
attribute float aRad;
attribute float aEdge;
varying float vAngle;
varying float vRad;
varying float vEdge;

void main() {
  vAngle = aAngle;
  vRad = aRad;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PARRY_SHOCK_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;

varying float vAngle;
varying float vRad;
varying float vEdge;

void main() {
  if (uOpacity <= 0.01) discard;

  float prog = clamp(uProgress, 0.0, 1.0);
  float outerRim = smoothstep(0.68, 0.98, vRad);
  float innerRim = 1.0 - smoothstep(0.04, 0.24, vRad);
  float hexTick = smoothstep(0.65, 0.96, cos(vAngle * 6.2831853 * 6.0 + uTime * 5.0));
  float rimMask = clamp(outerRim * 1.05 + innerRim * 0.65 + hexTick * 0.38 + vEdge * 0.28, 0.0, 1.0);

  vec3 col = mix(uCoreColor, uRimColor, pow(rimMask, 1.12));
  col = mix(col, uHotColor, smoothstep(0.82, 1.0, vRad) * (0.78 - 0.32 * prog));
  col = min(col, vec3(2.0));

  float edgeFade = smoothstep(0.0, 0.08, vRad) * (1.0 - smoothstep(0.96, 1.0, vRad));
  float alpha = clamp((0.46 + 0.50 * rimMask) * edgeFade * uOpacity, 0.0, 0.94);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const CRESCENT_VERT = /* glsl */ `
attribute float aArc;
attribute float aEdge;
varying float vArc;
varying float vEdge;

void main() {
  vArc = aArc;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CRESCENT_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;

varying float vArc;
varying float vEdge;

void main() {
  if (uOpacity <= 0.01) discard;

  float hornFade = smoothstep(0.0, 0.14, vArc) * (1.0 - smoothstep(0.86, 1.0, vArc));
  float rimBand = smoothstep(0.28, 0.94, vEdge);
  // Traveling refined shimmer pulse gliding from horn to horn
  float sweepPos = fract(uTime * 0.85 + uPhase);
  float shimmer = exp(-pow((vArc - sweepPos) * 5.5, 2.0));
  float tipHighlight = 1.0 - smoothstep(0.08, 0.28, min(vArc, 1.0 - vArc));

  vec3 col = mix(uCoreColor, uRimColor, clamp(rimBand * 0.92 + shimmer * 0.55, 0.0, 1.0));
  col = mix(col, uHotColor, clamp(shimmer * 0.78 + tipHighlight * rimBand * 0.45, 0.0, 1.0));
  col = min(col, vec3(2.0));

  float alpha = clamp((0.52 + 0.44 * rimBand + 0.18 * shimmer) * hornFade * uOpacity, 0.0, 0.92);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function isValidElement(el: string): el is Exclude<OffhandElement, ''> {
  return el === 'ember' || el === 'storm' || el === 'rift' || el === 'frost';
}

// ============================================================================
// 3. OffhandView — First-Person Elemental Ward & Parry Sigil Rig
// ============================================================================

export class OffhandView {
  readonly group = new THREE.Group();

  // Sub-hierarchy pivots (attached to `leftHandGroup` in `src/game.ts`)
  readonly passivePivot = new THREE.Group();
  readonly parryPivot = new THREE.Group();
  readonly concertoPivot = new THREE.Group();

  private readonly passiveRingGeo: THREE.BufferGeometry;
  private readonly passivePipsGeo: THREE.BufferGeometry;
  private readonly parryCoreGeo: THREE.BufferGeometry;
  private readonly parryFrameGeo: THREE.BufferGeometry;
  private readonly parryShockGeo: THREE.BufferGeometry;
  private readonly crescentGeo: THREE.BufferGeometry;

  private readonly passiveRingMat: THREE.ShaderMaterial;
  private readonly passivePipsMat: THREE.ShaderMaterial;
  private readonly parryCoreMat: THREE.ShaderMaterial;
  private readonly parryFrameMat: THREE.MeshBasicMaterial;
  private readonly parryShockMat: THREE.ShaderMaterial;
  private readonly crescentMatA: THREE.ShaderMaterial;
  private readonly crescentMatB: THREE.ShaderMaterial;

  private readonly passiveRingMesh: THREE.Mesh;
  private readonly passivePipsMesh: THREE.Mesh;
  private readonly parryCoreMesh: THREE.Mesh;
  private readonly parryFrameMesh: THREE.Mesh;
  private readonly parryShockMesh: THREE.Mesh;
  private readonly crescentMeshA: THREE.Mesh;
  private readonly crescentMeshB: THREE.Mesh;

  private currentElement: OffhandElement = '';
  private passiveBlend = 0;
  private concertoReadyState = false;
  private concertoBlend = 0;

  private parryRemainingSec = 0;
  private parryPerfectState = false;
  private disposed = false;

  // Pre-allocated color blend buffer (zero per-frame allocations)
  private readonly tmpConcertoRim: [number, number, number] = [0, 0, 0];

  constructor() {
    this.group.name = 'offhandWardRoot';
    this.group.frustumCulled = false;

    // 1. Passive Elemental Ring (floats gracefully around left wrist/palm, non-obstructive)
    this.passivePivot.name = 'offhandPassivePivot';
    this.passivePivot.position.set(0.018, 0.042, -0.145);
    this.passivePivot.rotation.set(-0.22, 0.34, 0.08);
    this.passivePivot.visible = false;
    this.group.add(this.passivePivot);

    this.passiveRingGeo = buildFacetedRuneRingGeo(0.064, 0.086, 0.009, 24);
    this.passivePipsGeo = buildRunePipsGeo(0.097, 6);

    const initEl = ELEMENT_PALETTES.ember;
    this.passiveRingMat = new THREE.ShaderMaterial({
      vertexShader: RUNE_RING_VERT,
      fragmentShader: RUNE_RING_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(initEl.core[0], initEl.core[1], initEl.core[2]) },
        uRimColor: { value: new THREE.Color(initEl.rim[0], initEl.rim[1], initEl.rim[2]) },
        uHotColor: { value: new THREE.Color(initEl.hot[0], initEl.hot[1], initEl.hot[2]) },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPulse: { value: 0 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.passivePipsMat = new THREE.ShaderMaterial({
      vertexShader: RUNE_RING_VERT,
      fragmentShader: RUNE_RING_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(initEl.core[0], initEl.core[1], initEl.core[2]) },
        uRimColor: { value: new THREE.Color(initEl.rim[0], initEl.rim[1], initEl.rim[2]) },
        uHotColor: { value: new THREE.Color(initEl.hot[0], initEl.hot[1], initEl.hot[2]) },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPulse: { value: 0.25 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.passiveRingMesh = new THREE.Mesh(this.passiveRingGeo, this.passiveRingMat);
    this.passiveRingMesh.name = 'offhandPassiveRing';
    this.passiveRingMesh.frustumCulled = false;
    this.passiveRingMesh.renderOrder = 3;

    this.passivePipsMesh = new THREE.Mesh(this.passivePipsGeo, this.passivePipsMat);
    this.passivePipsMesh.name = 'offhandPassivePips';
    this.passivePipsMesh.frustumCulled = false;
    this.passivePipsMesh.renderOrder = 3;

    this.passivePivot.add(this.passiveRingMesh, this.passivePipsMesh);

    // 2. Sculpted Hexagonal Dark-Core + Golden-Rimmed Parry Ward Buckler
    this.parryPivot.name = 'offhandParryPivot';
    this.parryPivot.position.set(0.055, 0.048, -0.185);
    this.parryPivot.rotation.set(-0.14, 0.26, 0);
    this.parryPivot.visible = false;
    this.group.add(this.parryPivot);

    this.parryCoreGeo = buildHexAegisCoreGeo(0.136, 0.022);
    this.parryFrameGeo = buildHexAegisFrameGeo(0.126, 0.148, 0.012);
    this.parryShockGeo = buildParryShockHaloGeo(0.125, 0.185, 36);

    this.parryCoreMat = new THREE.ShaderMaterial({
      vertexShader: HEX_AEGIS_VERT,
      fragmentShader: HEX_AEGIS_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(...PARRY_PALETTE_NORMAL.core) },
        uRimColor: { value: new THREE.Color(...PARRY_PALETTE_NORMAL.rim) },
        uHotColor: { value: new THREE.Color(...PARRY_PALETTE_NORMAL.hot) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
        uPerfect: { value: 0 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.parryFrameMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      blending: THREE.NormalBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });

    this.parryShockMat = new THREE.ShaderMaterial({
      vertexShader: PARRY_SHOCK_VERT,
      fragmentShader: PARRY_SHOCK_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(...PARRY_PALETTE_NORMAL.core) },
        uRimColor: { value: new THREE.Color(...PARRY_PALETTE_NORMAL.rim) },
        uHotColor: { value: new THREE.Color(...PARRY_PALETTE_NORMAL.hot) },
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

    this.parryFrameMesh = new THREE.Mesh(this.parryFrameGeo, this.parryFrameMat);
    this.parryFrameMesh.name = 'offhandParryHexFrame';
    this.parryFrameMesh.frustumCulled = false;
    this.parryFrameMesh.renderOrder = 4;

    this.parryCoreMesh = new THREE.Mesh(this.parryCoreGeo, this.parryCoreMat);
    this.parryCoreMesh.name = 'offhandParryHexCore';
    this.parryCoreMesh.frustumCulled = false;
    this.parryCoreMesh.renderOrder = 5;

    this.parryShockMesh = new THREE.Mesh(this.parryShockGeo, this.parryShockMat);
    this.parryShockMesh.name = 'offhandParryShockHalo';
    this.parryShockMesh.frustumCulled = false;
    this.parryShockMesh.renderOrder = 6;

    this.parryPivot.add(this.parryFrameMesh, this.parryCoreMesh, this.parryShockMesh);

    // 3. Concerto Ready Twin-Crescent Shimmer Orbit (100% Quick-Swap Gauge)
    this.concertoPivot.name = 'offhandConcertoPivot';
    this.concertoPivot.position.set(0.018, 0.042, -0.145);
    this.concertoPivot.rotation.set(-0.22, 0.34, 0.08);
    this.concertoPivot.visible = false;
    this.group.add(this.concertoPivot);

    this.crescentGeo = buildCrescentBladeGeo(0.112, Math.PI * 0.72, 0.0135, 0.006, 22);

    this.crescentMatA = new THREE.ShaderMaterial({
      vertexShader: CRESCENT_VERT,
      fragmentShader: CRESCENT_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(...CONCERTO_PALETTE.core) },
        uRimColor: { value: new THREE.Color(...CONCERTO_PALETTE.rim) },
        uHotColor: { value: new THREE.Color(...CONCERTO_PALETTE.hot) },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPhase: { value: 0.0 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.crescentMatB = new THREE.ShaderMaterial({
      vertexShader: CRESCENT_VERT,
      fragmentShader: CRESCENT_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(...CONCERTO_PALETTE.core) },
        uRimColor: { value: new THREE.Color(...CONCERTO_PALETTE.rim) },
        uHotColor: { value: new THREE.Color(...CONCERTO_PALETTE.hot) },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPhase: { value: 0.5 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.crescentMeshA = new THREE.Mesh(this.crescentGeo, this.crescentMatA);
    this.crescentMeshA.name = 'offhandConcertoCrescentA';
    this.crescentMeshA.frustumCulled = false;
    this.crescentMeshA.renderOrder = 4;

    this.crescentMeshB = new THREE.Mesh(this.crescentGeo, this.crescentMatB);
    this.crescentMeshB.name = 'offhandConcertoCrescentB';
    this.crescentMeshB.frustumCulled = false;
    this.crescentMeshB.renderOrder = 4;

    this.concertoPivot.add(this.crescentMeshA, this.crescentMeshB);
  }

  get element(): OffhandElement {
    return this.currentElement;
  }

  get concertoReady(): boolean {
    return this.concertoReadyState;
  }

  get parryActive(): boolean {
    return this.parryRemainingSec > 0;
  }

  get parryPerfect(): boolean {
    return this.parryPerfectState && this.parryRemainingSec > 0;
  }

  get parryRemaining(): number {
    return this.parryRemainingSec;
  }

  /** True whenever at least one off-hand sigil layer is active or visibly animating. */
  get isActive(): boolean {
    return (
      this.currentElement !== '' ||
      this.concertoReadyState ||
      this.parryRemainingSec > 0 ||
      this.passiveBlend > 0.01 ||
      this.concertoBlend > 0.01
    );
  }

  /** Set the equipped Active Skill element to tint the orbiting passive rune-ring ('' hides it). */
  setElement(el: OffhandElement): void {
    if (this.disposed) return;
    const normalized: OffhandElement = isValidElement(el) ? el : '';
    const wasHidden = this.currentElement === '' && this.passiveBlend < 0.05;
    this.currentElement = normalized;

    if (normalized !== '' && wasHidden) {
      const pal = ELEMENT_PALETTES[normalized];
      setClampedColorFromRGB(this.passiveRingMat.uniforms.uCoreColor.value as THREE.Color, pal.core);
      setClampedColorFromRGB(this.passiveRingMat.uniforms.uRimColor.value as THREE.Color, pal.rim);
      setClampedColorFromRGB(this.passiveRingMat.uniforms.uHotColor.value as THREE.Color, pal.hot);
      setClampedColorFromRGB(this.passivePipsMat.uniforms.uCoreColor.value as THREE.Color, pal.core);
      setClampedColorFromRGB(this.passivePipsMat.uniforms.uRimColor.value as THREE.Color, pal.rim);
      setClampedColorFromRGB(this.passivePipsMat.uniforms.uHotColor.value as THREE.Color, pal.hot);
    }
  }

  /** Toggle the refined twin-crescent shimmer orbit when the Concerto Gauge reaches 100%. */
  setConcertoReady(ready: boolean): void {
    if (this.disposed) return;
    this.concertoReadyState = Boolean(ready);
  }

  /**
   * Snap the sculpted hexagonal dark-core + golden-rimmed aegis buckler forward for ~0.42s.
   * Pass `perfect = true` on a landed perfect parry for an intensified sovereign-gold flare.
   */
  triggerParryWard(perfect = false): void {
    if (this.disposed) return;
    this.parryRemainingSec = PARRY_WARD_DURATION;
    this.parryPerfectState = Boolean(perfect);

    const pal = this.parryPerfectState ? PARRY_PALETTE_PERFECT : PARRY_PALETTE_NORMAL;
    setClampedColorFromRGB(this.parryCoreMat.uniforms.uCoreColor.value as THREE.Color, pal.core);
    setClampedColorFromRGB(this.parryCoreMat.uniforms.uRimColor.value as THREE.Color, pal.rim);
    setClampedColorFromRGB(this.parryCoreMat.uniforms.uHotColor.value as THREE.Color, pal.hot);
    this.parryCoreMat.uniforms.uPerfect.value = this.parryPerfectState ? 1.0 : 0.0;

    setClampedColorFromRGB(this.parryShockMat.uniforms.uCoreColor.value as THREE.Color, pal.core);
    setClampedColorFromRGB(this.parryShockMat.uniforms.uRimColor.value as THREE.Color, pal.rim);
    setClampedColorFromRGB(this.parryShockMat.uniforms.uHotColor.value as THREE.Color, pal.hot);

    this.parryPivot.visible = true;
  }

  /** Advance orbital motion, element transitions, concerto shimmer, and parry ward flare curves. */
  update(dt: number, time: number): void {
    if (this.disposed) return;
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const safeTime = Number.isFinite(time) ? time : 0;

    // ------------------------------------------------------------------------
    // A. Parry Ward Flare (Anticipation -> Explosive Snap Overshoot -> Hold -> Retract)
    // ------------------------------------------------------------------------
    let parrySympathetic = 0;
    if (this.parryRemainingSec > 0) {
      this.parryRemainingSec = Math.max(0, this.parryRemainingSec - safeDt);
      const elapsed = PARRY_WARD_DURATION - this.parryRemainingSec;
      const u = clamp(elapsed / PARRY_WARD_DURATION, 0, 1);

      if (this.parryRemainingSec <= 0) {
        this.parryPivot.visible = false;
        this.parryCoreMat.uniforms.uOpacity.value = 0;
        this.parryFrameMat.opacity = 0;
        this.parryShockMat.uniforms.uOpacity.value = 0;
        this.parryPerfectState = false;
      } else {
        this.parryPivot.visible = true;

        // 3-phase sculpted buckler envelope:
        // [0.00..0.22]: Explosive snap forward with elastic easeOutBack overshoot
        // [0.22..0.68]: Weighted aegis guard hold with subtle resonance settle
        // [0.68..1.00]: Crisp curved retraction back into the wrist ward
        let deploy: number;
        let alpha: number;
        let spinZ: number;
        const perfectBoost = this.parryPerfectState ? 1.12 : 1.0;

        if (u < 0.22) {
          const s = u / 0.22;
          deploy = easeOutBack(s, this.parryPerfectState ? 2.15 : 1.75);
          alpha = smoothstep(0.0, 0.24, s);
          spinZ = lerp(-0.52, 0.08, easeOutExpo(s));
        } else if (u < 0.68) {
          const h = (u - 0.22) / 0.46;
          // Settle from slight overshoot to crisp 1.0 hold with harmonic shimmer on perfect parry
          const wobble = this.parryPerfectState ? Math.sin(h * Math.PI * 5.0) * (1 - h) * 0.035 : 0;
          deploy = lerp(1.06, 1.0, smoothstep(0.0, 0.35, h)) + wobble;
          alpha = 1.0;
          spinZ = lerp(0.08, 0.0, smoothstep(0.0, 0.4, h)) + Math.sin(safeTime * 11.0) * 0.015;
        } else {
          const r = (u - 0.68) / 0.32;
          const easeIn = r * r * r;
          deploy = lerp(1.0, 0.22, easeIn);
          alpha = 1.0 - smoothstep(0.0, 1.0, r);
          spinZ = easeIn * 0.42;
        }

        const clampedDeploy = Math.max(0.05, deploy);
        const thrust = clamp(deploy, 0, 1.18);
        parrySympathetic = clamp(alpha * thrust, 0, 1);

        // Snap forward (-Z) and slightly inward (+X, +Y) while staying clear of the center crosshair
        this.parryPivot.position.set(
          lerp(0.045, 0.132, thrust),
          lerp(0.044, 0.086, thrust),
          lerp(-0.165, -0.295, thrust),
        );
        this.parryPivot.rotation.set(
          -0.14 + (1 - Math.min(1, thrust)) * 0.28,
          0.26 - Math.min(1, thrust) * 0.08,
          spinZ,
        );

        const bucklerScale = clampedDeploy * perfectBoost;
        this.parryCoreMesh.scale.setScalar(bucklerScale);
        this.parryFrameMesh.scale.setScalar(bucklerScale);

        this.parryCoreMat.uniforms.uTime.value = safeTime;
        this.parryCoreMat.uniforms.uProgress.value = u;
        this.parryCoreMat.uniforms.uOpacity.value = clamp(alpha * 0.94, 0, 0.95);
        this.parryFrameMat.opacity = clamp(alpha * 0.96, 0, 0.96);

        // Expanding 6-pointed parry shock-halo pops during the first 62% of the flare
        const shockU = clamp(u / 0.62, 0, 1);
        const shockAlpha = shockU < 1 ? (1 - shockU) * (1 - shockU * 0.4) * (this.parryPerfectState ? 0.95 : 0.78) : 0;
        const shockScale = lerp(0.72, this.parryPerfectState ? 1.88 : 1.52, easeOutExpo(shockU));
        this.parryShockMesh.visible = shockAlpha > 0.015;
        this.parryShockMesh.scale.setScalar(shockScale);
        this.parryShockMesh.rotation.z = -spinZ * 0.8 + shockU * 0.65;
        this.parryShockMat.uniforms.uTime.value = safeTime;
        this.parryShockMat.uniforms.uProgress.value = shockU;
        this.parryShockMat.uniforms.uOpacity.value = clamp(shockAlpha, 0, 0.95);
      }
    } else {
      this.parryPivot.visible = false;
    }

    // ------------------------------------------------------------------------
    // B. Passive Elemental Rune-Ring (subtle orbit tinted by equipped Active Skill)
    // ------------------------------------------------------------------------
    const targetPassive = this.currentElement !== '' ? 1 : 0;
    const kFade = safeDt > 0 ? 1 - Math.exp(-10.5 * safeDt) : 1;
    this.passiveBlend = lerp(this.passiveBlend, targetPassive, kFade);

    if (this.passiveBlend <= 0.01 && targetPassive === 0) {
      this.passiveBlend = 0;
      this.passivePivot.visible = false;
      this.passiveRingMat.uniforms.uOpacity.value = 0;
      this.passivePipsMat.uniforms.uOpacity.value = 0;
    } else {
      this.passivePivot.visible = true;

      if (this.currentElement !== '') {
        const pal = ELEMENT_PALETTES[this.currentElement];
        const kCol = safeDt > 0 ? 1 - Math.exp(-12.0 * safeDt) : 1;
        lerpClampedRGB(this.passiveRingMat.uniforms.uCoreColor.value as THREE.Color, pal.core, kCol);
        lerpClampedRGB(this.passiveRingMat.uniforms.uRimColor.value as THREE.Color, pal.rim, kCol);
        lerpClampedRGB(this.passiveRingMat.uniforms.uHotColor.value as THREE.Color, pal.hot, kCol);
        lerpClampedRGB(this.passivePipsMat.uniforms.uCoreColor.value as THREE.Color, pal.core, kCol);
        lerpClampedRGB(this.passivePipsMat.uniforms.uRimColor.value as THREE.Color, pal.rim, kCol);
        lerpClampedRGB(this.passivePipsMat.uniforms.uHotColor.value as THREE.Color, pal.hot, kCol);
      }

      const breath = Math.sin(safeTime * 2.4) * 0.0045;
      const swayX = Math.cos(safeTime * 1.7) * 0.003;
      this.passivePivot.position.set(0.018 + swayX, 0.042 + breath, -0.145 - parrySympathetic * 0.025);
      this.passivePivot.rotation.set(
        -0.22 + Math.sin(safeTime * 1.45) * 0.09,
        0.34 + Math.cos(safeTime * 1.2) * 0.08,
        0.08,
      );

      const ringScale = lerp(0.58, 1.0, smoothstep(0, 1, this.passiveBlend)) * (1 + parrySympathetic * 0.16);
      this.passiveRingMesh.scale.setScalar(ringScale);
      this.passiveRingMesh.rotation.z = safeTime * 0.85 + parrySympathetic * 0.65;

      // Counter-orbiting faceted rune-nodes give refined layered motion
      this.passivePipsMesh.scale.setScalar(ringScale * (1 + Math.sin(safeTime * 3.1) * 0.035));
      this.passivePipsMesh.rotation.z = -safeTime * 1.22;

      const passiveAlpha = clamp(this.passiveBlend * (0.86 + parrySympathetic * 0.1), 0, 0.94);
      this.passiveRingMat.uniforms.uTime.value = safeTime;
      this.passiveRingMat.uniforms.uOpacity.value = passiveAlpha;
      this.passiveRingMat.uniforms.uPulse.value = clamp(
        0.2 + 0.18 * Math.sin(safeTime * 3.2) + parrySympathetic * 0.55,
        0,
        1,
      );
      this.passivePipsMat.uniforms.uTime.value = safeTime;
      this.passivePipsMat.uniforms.uOpacity.value = clamp(passiveAlpha * 0.95, 0, 0.94);
      this.passivePipsMat.uniforms.uPulse.value = clamp(
        0.35 + 0.25 * Math.cos(safeTime * 4.0) + parrySympathetic * 0.45,
        0,
        1,
      );
    }

    // ------------------------------------------------------------------------
    // C. Concerto Ready Twin-Crescent Shimmer Orbit (100% Quick-Swap Gauge)
    // ------------------------------------------------------------------------
    const targetConcerto = this.concertoReadyState ? 1 : 0;
    const kCon = safeDt > 0 ? 1 - Math.exp(-9.0 * safeDt) : 1;
    this.concertoBlend = lerp(this.concertoBlend, targetConcerto, kCon);

    if (this.concertoBlend <= 0.01 && targetConcerto === 0) {
      this.concertoBlend = 0;
      this.concertoPivot.visible = false;
      this.crescentMatA.uniforms.uOpacity.value = 0;
      this.crescentMatB.uniforms.uOpacity.value = 0;
    } else {
      this.concertoPivot.visible = true;

      // Harmonize the champagne-gold crescents subtly with active skill element (22% tint)
      const kCol = safeDt > 0 ? 1 - Math.exp(-10.0 * safeDt) : 1;
      if (this.currentElement !== '') {
        const elPal = ELEMENT_PALETTES[this.currentElement];
        this.tmpConcertoRim[0] = clamp(lerp(CONCERTO_PALETTE.rim[0], elPal.rim[0], 0.22), 0, OFFHAND_MAX_HDR);
        this.tmpConcertoRim[1] = clamp(lerp(CONCERTO_PALETTE.rim[1], elPal.rim[1], 0.22), 0, OFFHAND_MAX_HDR);
        this.tmpConcertoRim[2] = clamp(lerp(CONCERTO_PALETTE.rim[2], elPal.rim[2], 0.22), 0, OFFHAND_MAX_HDR);
      } else {
        this.tmpConcertoRim[0] = CONCERTO_PALETTE.rim[0];
        this.tmpConcertoRim[1] = CONCERTO_PALETTE.rim[1];
        this.tmpConcertoRim[2] = CONCERTO_PALETTE.rim[2];
      }
      lerpClampedRGB(this.crescentMatA.uniforms.uRimColor.value as THREE.Color, this.tmpConcertoRim, kCol);
      lerpClampedRGB(this.crescentMatB.uniforms.uRimColor.value as THREE.Color, this.tmpConcertoRim, kCol);

      const cEase = smoothstep(0, 1, this.concertoBlend);
      const pulseScale = (0.96 + Math.sin(safeTime * 4.4) * 0.045) * lerp(0.55, 1.0, cEase);

      this.concertoPivot.position.set(
        0.018,
        0.042 + Math.sin(safeTime * 2.4 + 0.6) * 0.005,
        -0.145 - parrySympathetic * 0.02,
      );
      this.concertoPivot.rotation.set(
        -0.22 + Math.sin(safeTime * 1.9) * 0.14,
        0.34 + Math.cos(safeTime * 1.55) * 0.14,
        0.08,
      );

      // Opposing sculpted crescents orbiting in graceful complementary gimbal planes
      const orbitAng = safeTime * 2.15;
      this.crescentMeshA.scale.setScalar(pulseScale);
      this.crescentMeshA.rotation.set(0.24, -0.18, orbitAng);

      this.crescentMeshB.scale.setScalar(pulseScale);
      this.crescentMeshB.rotation.set(-0.24, 0.18, orbitAng + Math.PI);

      const cOpacity = clamp(cEase * (0.88 + 0.06 * Math.sin(safeTime * 5.2)), 0, 0.92);
      this.crescentMatA.uniforms.uTime.value = safeTime;
      this.crescentMatA.uniforms.uOpacity.value = cOpacity;
      this.crescentMatB.uniforms.uTime.value = safeTime;
      this.crescentMatB.uniforms.uOpacity.value = cOpacity;
    }
  }

  /** Dispose all sculpted geometries and materials cleanly (idempotent). */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.group.parent?.remove(this.group);

    this.passiveRingGeo.dispose();
    this.passivePipsGeo.dispose();
    this.parryCoreGeo.dispose();
    this.parryFrameGeo.dispose();
    this.parryShockGeo.dispose();
    this.crescentGeo.dispose();

    this.passiveRingMat.dispose();
    this.passivePipsMat.dispose();
    this.parryCoreMat.dispose();
    this.parryFrameMat.dispose();
    this.parryShockMat.dispose();
    this.crescentMatA.dispose();
    this.crescentMatB.dispose();
  }
}
