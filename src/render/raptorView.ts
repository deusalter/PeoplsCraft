import * as THREE from 'three';
import type { Part } from '../data/mobs';
import { WeaponTrailRibbon } from './bossRig';

type Point = [number, number, number];
type Ring = [x: number, y: number, z: number, width: number, depth: number];
const X: Point = [1, 0, 0], Y: Point = [0, 1, 0], Z: Point = [0, 0, 1];
const storm = {
  ink: 0x101632, shadow: 0x1d305c, mid: 0x395398, light: 0x799fde,
  ivory: 0xf2f3ff, pearl: 0xb9cdec, metal: 0xe19a38, bevel: 0xffdf85, fire: 0x64dbff,
};
const desert = {
  ink: 0x211929, shadow: 0x503140, mid: 0xaf4c26, light: 0xeb9145,
  ivory: 0xffe4ae, pearl: 0xdca36c, metal: 0xc36a32, bevel: 0xffbe65, fire: 0xff631c,
};
type Palette = typeof storm;

// Build one draw per pivot. Sections follow the tangent of the centreline, even around
// the returning hooks of the beak and toes. Split faces retain the cut-stone facets.
class Sculpt {
  private positions: number[] = [];
  private colors: number[] = [];
  private energy: number[] = [];
  constructor(readonly p: Palette) {}

  sweep(rings: Ring[], color: number, axis = X, glow = 0, bands?: number[], sides = 8) {
    const centers = rings.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const rows = centers.map((center, i) => {
      const tangent = centers[Math.min(i + 1, centers.length - 1)].clone()
        .sub(centers[Math.max(0, i - 1)]).normalize();
      const u = new THREE.Vector3(...axis);
      if (Math.abs(u.dot(tangent)) > 0.98) u.set(...(axis === Y ? X : Y));
      u.addScaledVector(tangent, -u.dot(tangent)).normalize();
      const v = new THREE.Vector3().crossVectors(tangent, u);
      return Array.from({ length: sides }, (_, j) => {
        const a = j * Math.PI * 2 / sides;
        return center.clone().addScaledVector(u, rings[i][3] * Math.cos(a))
          .addScaledVector(v, rings[i][4] * Math.sin(a));
      });
    });
    const base = new THREE.Color(color), n = new THREE.Vector3(), edge = new THREE.Vector3();
    const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ao: number) => {
      n.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
      const light = Math.max(0, n.y * 0.78 + n.z * 0.53 - n.x * 0.33);
      const rim = (1 - Math.abs(n.z)) ** 3 * 0.15;
      const spec = Math.max(0, n.y * 0.52 + n.z * 0.84 - n.x * 0.16) ** 20;
      const k = (0.43 + 0.64 * light + 0.12 * n.y + rim) * ao;
      const shine = spec * (color === this.p.metal ? 0.38 : 0.095);
      const r = base.r * k + shine + rim * 0.065;
      const g = base.g * k + shine + rim * 0.085;
      const bl = base.b * k + shine + rim * 0.16;
      for (const point of [a, b, c]) {
        this.positions.push(point.x, point.y, point.z);
        this.colors.push(r, g, bl);
        this.energy.push(glow);
      }
    };
    for (let i = 0; i < rows.length - 1; i++) {
      base.setHex(bands?.[i] ?? color);
      const ao = 0.76 + 0.24 * i / (rows.length - 2 || 1);
      const a = rows[i], b = rows[i + 1];
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        face(a[j], a[k], b[j], ao);
        face(b[j], a[k], b[k], ao);
        if (!i) face(centers[i], a[k], a[j], ao);
        if (i === rows.length - 2) face(centers[i + 1], b[j], b[k], 1);
      }
    }
  }

  // Asymmetric vanes with a high ridge, bent tip and counter-coloured subterminal bar.
  plume(a: Point, b: Point, width: number, depth: number, color: number, axis = X,
        bow: Point = [0, 0, 0], bar = color, glow = 0) {
    const row = (t: number, w: number, h: number): Ring => {
      const k = 4 * t * (1 - t);
      return [
        a[0] + (b[0] - a[0]) * t + k * bow[0],
        a[1] + (b[1] - a[1]) * t + k * bow[1],
        a[2] + (b[2] - a[2]) * t + k * bow[2],
        width * w, depth * h,
      ];
    };
    this.sweep([row(0, 0.36, 0.6), row(0.25, 0.94, 1), row(0.56, 1, 0.82),
      row(0.72, 0.86, 0.62), row(0.82, 0.66, 0.48), row(1, 0.012, 0.02)],
      color, axis, glow, [color, color, color, bar, color], 6);
  }

  finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('energy', new THREE.Float32BufferAttribute(this.energy, 1));
    return geo;
  }
}

function mantle(m: Sculpt, kite: boolean) {
  const p = m.p;
  m.sweep([[0, 0.1, -2.13, 0.18, 0.13], [0, 0.09, -1.54, 0.4, 0.3],
    [0, 0.03, -0.85, 0.58, 0.48], [0, 0, -0.24, 0.74, 0.66],
    [0, 0, 0.4, 0.84, 0.79], [0, 0.04, 0.88, 0.73, 0.76],
    [0, 0.13, 1.23, 0.56, 0.6], [0, 0.2, 1.49, 0.31, 0.35]], p.shadow);
  // Scapular coverts, fluted belly and layered gorget. The two species have
  // opposite value patterns — ivory breast under blue, dark belly under ochre.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = 1.05 - i * 0.39, x = 0.61 - 0.03 * i;
      m.plume([s * x, 0.32, z], [s * (x + 0.13), 0.12, z - 1.14],
        0.36, 0.18, i % 2 ? p.mid : p.light, Y, [s * 0.16, 0.16, 0], p.shadow);
      m.plume([s * x, -0.08, z], [s * (x - 0.12), -0.54, z - 0.95],
        0.31, 0.15, kite ? p.mid : p.pearl, Y, [s * 0.17, -0.1, 0]);
    }
    for (let i = 0; i < 3; i++) {
      m.plume([s * 0.08, -0.17 - i * 0.18, 1.51 - i * 0.09],
        [s * (1.03 - i * 0.08), 0.45 - i * 0.33, 0.32 - i * 0.15],
        0.2, 0.12, i === 1 ? p.ink : p.metal, Y, [s * 0.13, -0.07, 0.15], p.bevel);
    }
    for (let i = 0; i < 4; i++) {
      m.plume([s * 0.24, 0.48 - i * 0.08, 0.48 - i * 0.43],
        [s * 0.38, 0.84 - i * 0.1, -0.63 - i * 0.45],
        0.25, 0.14, kite ? p.ink : p.mid, X, [0, 0.07, 0], p.metal);
    }
  }
  m.plume([0, -0.28, 1.16], [0, -0.41, -1.32], 0.59, 0.34,
    kite ? p.ink : p.ivory, X, [0, -0.23, 0]);
  for (const [z, w, c, glow] of [[1.37, 0.46, p.metal, 0], [1.48, 0.34, p.ink, 0],
    [1.56, 0.19, p.fire, 1]]) {
    m.plume([0, 0.27, z], [0, -0.58 - w * 0.66, z - 0.44], w, 0.13, c, X, [0, 0, 0.14], c, glow);
  }
}

function collar(m: Sculpt, kite: boolean, upper: boolean) {
  const p = m.p, y = upper ? 0.54 : kite ? 0.46 : 0.52, z = upper ? (kite ? 0.26 : 0.16) : (kite ? 0.52 : 0.44);
  m.sweep([[0, -0.14, -0.1, 0.43, 0.39], [0, 0, 0, 0.52, 0.48],
    [0, y * 0.3, z * 0.45, 0.49, 0.46], [0, y * 0.59, z * 0.8, 0.43, 0.42],
    [0, y, z, 0.34, 0.36], [0, y + 0.12, z, 0.27, 0.29]], kite ? p.pearl : p.ivory);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.55, x = Math.sin(a), f = Math.cos(a);
    const r = (upper ? 0.69 : 0.89) + (i % 2 ? 0.1 : 0);
    m.plume([x * 0.28, y * 0.81, z * 0.86 + f * 0.27],
      [x * r, -0.25 - 0.31 * f, f * r - 0.18], 0.21, 0.105,
      upper ? p.ivory : kite ? p.light : p.pearl, [f, 0, -x],
      [x * 0.12, 0, f * 0.15], upper ? p.pearl : p.metal);
  }
}

function skull(m: Sculpt, kite: boolean) {
  const p = m.p;
  m.sweep([[0, 0.07, -0.47, 0.18, 0.18], [0, 0.12, -0.25, 0.41, 0.38],
    [0, 0.08, 0.03, 0.48, 0.43], [0, 0.06, 0.29, 0.44, 0.39],
    [0, 0.04, 0.48, 0.33, 0.3], [0, 0.02, 0.63, 0.23, 0.2]], kite ? p.mid : p.ivory);
  for (const s of [-1, 1]) {
    // Dark malar stripe, inset luminous eyes and pronounced overhanging orbital ridge.
    m.plume([s * 0.25, 0.15, 0.49], [s * 0.53, -0.43, -0.23],
      0.22, 0.1, p.shadow, Z, [s * 0.11, -0.04, 0]);
    m.plume([s * 0.18, 0.055, 0.62], [s * 0.54, 0.19, -0.02],
      0.18, 0.108, p.ink, Y, [s * 0.07, 0.01, 0]);
    m.plume([s * 0.23, 0.045, 0.64], [s * 0.525, 0.18, 0.18],
      0.082, 0.064, p.fire, Y, [s * 0.081, 0.006, 0], p.fire, 1);
    m.plume([s * 0.396, 0.044, 0.515], [s * 0.407, 0.174, 0.51], 0.022, 0.021, p.ink, X);
    m.plume([s * 0.09, 0.13, 0.65], [s * 0.66, 0.4, -0.32],
      0.125, 0.14, kite ? p.bevel : p.metal, Y, [s * 0.105, 0, 0], p.bevel);
    for (let i = 0; i < 3; i++) {
      m.plume([s * 0.32, 0.07 - i * 0.1, 0.32], [s * (0.78 - i * 0.07), 0.18 - i * 0.27, -0.65 + i * 0.08],
        0.145, 0.074, i === 1 ? p.light : p.ivory, Y, [s * 0.08, -0.02, 0]);
    }
    if (kite) {
      m.sweep([[s * 0.26, 0.21, 0.12, 0.13, 0.14], [s * 0.39, 0.37, -0.09, 0.2, 0.18],
        [s * 0.55, 0.49, -0.33, 0.18, 0.15], [s * 0.67, 0.59, -0.66, 0.14, 0.11],
        [s * 0.72, 0.76, -1.01, 0.08, 0.07], [s * 0.65, 1.09, -1.36, 0.004, 0.004]],
        p.ink, X, 0, [p.metal, p.ink, p.bevel, p.ink, p.shadow]);
    }
  }
  if (!kite) {
    for (let i = -3; i <= 3; i++) {
      const h = 1.24 - Math.abs(i) * 0.21;
      m.plume([i * 0.094, 0.32, 0.16], [i * 0.31, h, -0.91],
        0.164, 0.086, i % 2 ? p.mid : p.metal, X, [i * 0.02, -0.08, -0.04], p.bevel);
    }
  }
  m.plume([0, 0.46, -0.29], [0, 0.095, 0.72], 0.21, 0.13, p.metal, X, [0, 0.09, 0], p.bevel);
  m.plume([0, 0.56, 0.11], [0, 0.21, 0.68], 0.084, 0.046, p.fire, X, [0, 0, 0.04], p.fire, 1);
}

function beak(m: Sculpt, kite: boolean) {
  const p = m.p;
  m.sweep([[0, 0, -0.14, 0.23, 0.16], [0, 0.015, 0.06, 0.29, 0.19],
    [0, 0.025, 0.24, 0.24, 0.164], [0, -0.014, 0.44, 0.18, 0.127],
    [0, -0.106, 0.58, 0.11, 0.084], [0, -0.24, 0.625, 0.057, 0.052],
    [0, -0.375, 0.574, 0.005, 0.005]], p.bevel, X, 0,
    [p.metal, p.bevel, kite ? p.ink : p.metal, p.ink, p.ink, p.shadow]);
  for (const s of [-1, 1]) {
    m.plume([s * 0.27, 0.065, 0.083], [s * 0.227, 0.084, 0.264], 0.044, 0.022, p.ink, Y);
  }
}

function mandible(m: Sculpt) {
  const p = m.p;
  m.sweep([[0, 0, -0.22, 0.18, 0.1], [0, 0, 0, 0.25, 0.12],
    [0, -0.03, 0.25, 0.21, 0.095], [0, -0.042, 0.43, 0.14, 0.075],
    [0, 0.015, 0.6, 0.053, 0.04]], p.metal, X, 0, [p.shadow, p.metal, p.metal, p.ink]);
  m.plume([0, 0.082, -0.05], [0, 0.048, 0.44], 0.15, 0.044, p.fire, X, [0, 0, 0], p.fire, 0.62);
}

function turbine(m: Sculpt) {
  const p = m.p;
  m.sweep([[0, 0, -0.21, 0.21, 0.21], [0, 0, -0.1, 0.31, 0.31],
    [0, 0, 0, 0.32, 0.32], [0, 0, 0.06, 0.29, 0.29],
    [0, 0, 0.075, 0.245, 0.245], [0, 0, 0.084, 0.21, 0.21]],
    p.ink, X, 0, [p.shadow, p.metal, p.bevel, p.metal, p.ink], 12);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, x = Math.cos(a), y = Math.sin(a);
    m.plume([0.04 * y, -0.04 * x, 0.11], [0.236 * x, 0.236 * y, 0.105],
      0.044, 0.03, p.fire, [-y, x, 0], [0.02 * y, -0.02 * x, 0], p.bevel, 0.92);
  }
  m.sweep([[0, 0, 0.08, 0.08, 0.08], [0, 0, 0.14, 0.09, 0.09],
    [0, 0, 0.2, 0.025, 0.025]], p.bevel);
}

// Each articulated wing section carries its own overlapping coverts and flight feathers.
// Cant the leading edge upwards so the underwing markings also read from the ground.
function wing(m: Sculpt, s: number, kite: boolean, stage: number, rear: boolean): Point {
  const p = m.p, outer = stage === 2 || (rear && stage === 1);
  const length = rear ? (outer ? 1.85 : 1.62) : outer ? 2.52 : kite ? 2.18 : 2.02;
  const z = rear ? 0.1 : kite ? 0.45 : 0.62;
  const sweep = rear ? -0.42 : outer ? -0.62 : stage === 0 && kite ? 0.21 : 0.04;
  const span = (u: number, h: number, d: number): Point =>
    [s * u * length, h + 0.086 * Math.sin(Math.PI * u), d + z + sweep * u];
  const section = (u: number, w: number, h: number): Ring => [...span(u, 0, -w * 0.6), w, h];
  m.sweep([section(-0.07, 0.3, 0.11), section(0, 0.47, 0.19),
    section(0.24, 0.59, 0.16), section(0.57, 0.55, 0.13), section(0.91, 0.4, 0.11),
    section(1.06, outer ? 0.045 : 0.29, outer ? 0.025 : 0.085)], p.shadow, Z);
  m.plume(span(-0.065, 0, -0.01), span(1.13, 0.04, 0), 0.184, 0.132,
    p.metal, Z, [0, 0.13, 0.115], p.bevel);
  m.plume(span(0, 0, 0.08), span(1.05, 0.06, 0.1), 0.068, 0.073,
    p.ink, Z, [0, 0.115, 0.15]);
  m.plume(span(0.04, 0, 0.136), span(0.99, 0.065, 0.16), 0.032, 0.032,
    p.fire, Z, [0, 0.117, 0.15], p.fire, 0.75);
  // Raised wrist spur.
  if (stage > 0) {
    m.plume(span(-0.08, 0.02, -0.31), span(0.33, 0.46, 0.44), 0.15, 0.11,
      kite ? p.ink : p.ivory, Y, [s * -0.09, 0, 0.11], p.metal);
  }
  const count = outer ? (kite ? 6 : 8) : rear ? 5 : 7;
  let tip: Point = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const a = span(0.06 + t * (outer ? 0.69 : 0.91), -0.01, -0.32);
    const b = outer
      ? span(0.27 + t * 0.87, -0.2 + 0.52 * t ** 3, -0.2 - (rear ? 1.86 : 2.52) * (1 - t ** 1.6))
      : span(t + 0.11 + t * 0.09, -0.31 + t * 0.08, -(rear ? 1.62 : kite ? 1.71 : 2.26) - 0.2 * Math.sin(t * 3.14));
    const width = outer ? 0.31 : 0.25;
    const bow: Point = [s * (outer ? 0.23 : 0.075), -0.105, outer ? 0.14 : 0];
    const c = outer ? (i % 2 ? p.ink : p.shadow) : (i % 2 ? p.shadow : p.mid);
    m.plume(a, b, width, 0.073, c, outer && t > 0.72 ? Z : X, bow, kite ? p.light : p.ivory);
    if (i === count - 1) tip = b;
    for (const side of [-1, 1]) {
      const root = span(t * 0.91, side * 0.1, -0.03);
      const end = span(t * 0.94 + 0.15, side * 0.13 - 0.1, -1.39 + (outer ? t * 0.94 : 0));
      m.plume(root, end, 0.237, 0.079, i % 2 ? p.light : p.mid, X,
        [s * 0.08, side * 0.073, 0], p.pearl);
      m.plume(span(t * 0.88 - 0.03, side * 0.13, 0.07),
        span(t * 0.95 + 0.12, side * 0.186, -0.72 + (outer ? t * 0.46 : 0)),
        0.192, 0.076, kite ? p.bevel : p.pearl, X, [0, side * 0.056, 0], p.metal);
    }
  }
  return tip;
}

function train(m: Sculpt, kite: boolean, distal: boolean) {
  const p = m.p;
  if (!distal || kite) {
    m.sweep([[0, 0, 0.22, 0.26, 0.16], [0, 0, -0.1, 0.31, 0.18],
      [0, 0, -0.61, 0.21, 0.14], [0, 0, -1.43, 0.15, 0.115],
      [0, 0, -1.93, 0.11, 0.09], [0, 0, -2.31, 0.022, 0.025]], p.shadow);
  }
  if (kite) {
    for (const s of [-1, 1]) {
      m.plume([s * 0.1, 0.052, 0], [s * 0.058, 0.045, -1.96], 0.07, 0.065,
        p.fire, X, [s * 0.07, 0.02, 0], p.bevel, 0.7);
      for (let i = 0; i < 4; i++) {
        const z = -0.39 * i;
        m.plume([0, 0, z], [s * (distal ? 1 - i * 0.15 : 0.44), 0.06, z - 1.12],
          0.22, 0.1, i % 2 ? p.metal : p.ink, X, [0, 0.04, 0], p.ivory);
      }
    }
  } else {
    const count = distal ? 1 : 4;
    for (let i = -count; i <= count; i++) {
      m.plume([i * 0.07, 0, 0.13], [i * 0.41, 0.08 * Math.abs(i), (distal ? -1.66 : -2.95) + Math.abs(i) * 0.23],
        distal ? 0.16 : 0.36, 0.076, distal ? p.ivory : i % 2 ? p.mid : p.shadow,
        X, [0, -0.09, 0], p.bevel);
    }
  }
}

function foot(m: Sculpt) {
  const p = m.p;
  for (let i = -1; i <= 2; i++) {
    const f = i === 2 ? -0.75 : i === 0 ? 1.22 : 0.94, x = i === 2 ? 0 : i * 0.21;
    m.sweep([[0, 0, 0, 0.094, 0.09], [x * 0.48, -0.019, f * 0.14, 0.084, 0.092],
      [x * 0.86, 0, f * 0.26, 0.072, 0.082], [x, -0.04, f * 0.35, 0.059, 0.072],
      [x, -0.15, f * 0.39, 0.044, 0.05], [x * 0.95, -0.26, f * 0.36, 0.028, 0.036],
      [x * 0.86, -0.32, f * 0.28, 0.003, 0.003]], p.ink, X, 0,
      [p.metal, p.bevel, p.metal, p.ink, p.ink, p.shadow]);
  }
}

interface FlightPose {
  time: number; dt: number; phase: number; wind: number; strike: number; dive: number;
  stagger: number; flash: number; light: number; live: boolean; swinging: boolean;
}

export class RaptorView {
  readonly root = new THREE.Group();
  private readonly bindings: { mesh: THREE.Mesh; index: number }[] = [];
  private readonly legs: { knee: THREE.Mesh; ankle: THREE.Mesh; side: number }[] = [];
  private readonly tips: { base: THREE.Object3D; tip: THREE.Object3D; trail: WeaponTrailRibbon }[] = [];
  private readonly flares: THREE.Mesh[] = [];
  private readonly rotors: THREE.Mesh[] = [];
  private readonly material: THREE.ShaderMaterial;
  private previousHeight = 0;
  private previousPitch = 0;
  private readonly flex = new THREE.Matrix4();
  private lag = 0;
  private initialized = false;

  constructor(private readonly scene: THREE.Scene, readonly key: string, parts: Part[]) {
    const kite = key === 'b_harrier', p = kite ? desert : storm;
    this.root.name = key;
    this.material = new THREE.ShaderMaterial({
      vertexColors: true, toneMapped: false,
      uniforms: { light: { value: 1 }, flash: { value: 0 }, surge: { value: 1 },
        tint: { value: new THREE.Color(p.fire) } },
      vertexShader: `
        attribute float energy;
        varying vec3 lit;
        uniform float light, flash, surge;
        uniform vec3 tint;
        void main() {
          vec3 c = color * light + energy * tint * surge;
          lit = min(vec3(2.2), mix(c, vec3(1.7, 1.23, 1.06), flash * 0.86));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 lit;
        void main() {
          gl_FragColor = vec4(lit, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const add = (name: string, sculpt: (m: Sculpt) => void, parent?: THREE.Mesh) => {
      const m = new Sculpt(p);
      sculpt(m);
      const mesh = new THREE.Mesh(m.finish(), this.material);
      mesh.name = name;
      if (parent) parent.add(mesh);
      else {
        const index = parts.findIndex(part => part.n === name);
        if (index < 0) throw new Error(`Missing ${key} joint ${name}`);
        mesh.matrixAutoUpdate = false;
        this.bindings.push({ mesh, index });
        this.root.add(mesh);
      }
      return mesh;
    };
    add('body', m => mantle(m, kite));
    add('neck', m => collar(m, kite, false));
    add('neck2', m => collar(m, kite, true));
    const head = add('head', m => skull(m, kite));
    if (kite) add('upperJaw', m => beak(m, true));
    else add('beak', m => beak(m, false), head).position.set(0, 0, 0.49);
    add(kite ? 'lowerJaw' : 'jaw', mandible);
    add('tail', m => train(m, kite, false));
    add('tail2', m => train(m, kite, true));
    this.flares.push(add('corona', m => {
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.34;
        m.plume([0, 0.21, -0.26], [1.42 * Math.sin(a), 1.53 * Math.cos(a), -1.13],
          0.071, 0.044, p.fire, [Math.cos(a), -Math.sin(a), 0], [0, 0, -0.13], p.ivory, 1);
      }
    }, head));
    for (const s of [-1, 1]) {
      const suffix = s < 0 ? '' : "'";
      const thigh = add('leg' + suffix, m => m.sweep([[0, 0.13, 0, 0.18, 0.17],
        [0, 0, 0, 0.27, 0.28], [0, -0.18, 0, 0.26, 0.24], [0, -0.32, 0, 0.21, 0.22],
        [0, -0.46, 0, 0.14, 0.14], [0, -0.54, 0, 0.1, 0.12]], p.pearl));
      const knee = add('knee' + suffix, m => m.sweep([[0, 0.08, 0, 0.09, 0.1],
        [0, 0, 0, 0.16, 0.16], [0, -0.11, 0, 0.13, 0.14], [0, -0.23, 0, 0.11, 0.1],
        [0, -0.36, 0, 0.088, 0.09], [0, -0.44, 0, 0.12, 0.12],
        [0, -0.5, 0, 0.08, 0.08]], p.metal, X, 0, [p.bevel, p.metal, p.ink, p.metal, p.bevel, p.metal]), thigh);
      knee.position.y = -0.46;
      const ankle = add('ankle' + suffix, foot, knee);
      ankle.position.y = -0.46;
      this.legs.push({ knee, ankle, side: s });

      const names = kite ? ['fw1', 'fw2', 'fw3', 'rw1', 'rw2'] : ['wing', 'mid', 'tip'];
      names.forEach((name, i) => {
        let end: Point = [0, 0, 0];
        const bone = add(name + suffix, m => { end = wing(m, s, kite, i % 3, i >= 3); });
        if (kite && (i === 0 || i === 3)) {
          const rotor = add('turbine', turbine, bone);
          rotor.position.set(s * (i === 0 ? 1.4 : 0.92), 0.1, i === 0 ? 0.8 : 0.04);
          if (i === 3) rotor.scale.setScalar(0.77);
          this.rotors.push(rotor);
        }
        if (i !== 2) return;
        const base = new THREE.Object3D(), tip = new THREE.Object3D();
        tip.position.set(...end);
        base.position.copy(tip.position).multiplyScalar(0.66);
        bone.add(base, tip);
        const trail = new WeaponTrailRibbon(scene, [0.016, 0.012, 0.04],
          kite ? [1.6, 0.47, 0.07] : [0.22, 1.07, 1.6], 22, 0.24, true);
        this.tips.push({ base, tip, trail });
        this.flares.push(add('streamers' + suffix, m => {
          for (let j = 0; j < 4; j++) {
            m.plume([s * (0.46 + 0.27 * j), 0, -0.18],
              [s * (1.25 + 0.63 * j), -0.21 + j * 0.095, -3.34 + j * 0.85],
              0.078, 0.04, p.fire, X, [s * 0.16, -0.23, 0], p.ivory, 1);
          }
        }, bone));
      });
    }
    scene.add(this.root);
  }

  update(joints: THREE.Matrix4[], pose: FlightPose) {
    const { dt, time, wind, strike, dive, stagger, phase } = pose;
    this.root.visible = true;
    const u = this.material.uniforms;
    u.light.value = pose.light;
    u.flash.value = pose.flash;
    u.surge.value = 0.76 + phase * 0.22 + wind * 0.7 + strike * 0.43 + Math.sin(time * 7) * 0.08;
    for (const { mesh, index } of this.bindings) {
      mesh.matrix.copy(joints[index]);
      mesh.matrixWorldNeedsUpdate = true;
    }
    // Counter-flex the outer primaries as the body heaves or pitches.
    const body = this.bindings[0].mesh.matrix;
    const height = body.elements[13];
    const pitch = Math.atan2(body.elements[9], Math.hypot(body.elements[8], body.elements[10]));
    if (this.initialized && dt > 0) {
      const target = ((this.previousHeight - height) * 0.021 + (this.previousPitch - pitch) * 0.04) / dt;
      this.lag += (THREE.MathUtils.clamp(target, -0.23, 0.23) - this.lag) * (1 - Math.exp(-12 * dt));
    }
    this.previousHeight = height;
    this.previousPitch = pitch;
    this.initialized = true;
    for (const rotor of this.rotors) {
      if (pose.live) rotor.rotation.z += Math.sign(rotor.position.x) * dt * (2 + wind * 5 + phase * 1.5);
    }
    for (const { knee, ankle, side } of this.legs) {
      const reach = Math.max(dive, strike * 0.72) * (1 - stagger);
      knee.rotation.x = 0.42 + side * 0.11 + wind * 0.34 - reach * 0.29 + 0.07 * Math.sin(time * 4 + side);
      ankle.rotation.x = -0.81 - wind * 0.18 + reach * 0.44 - side * 0.08;
      ankle.rotation.y = side * (0.17 + reach * 0.25);
    }
    for (const flare of this.flares) {
      flare.visible = phase >= (flare === this.flares[0] ? 2 : 1);
      flare.rotation.x = this.lag + wind * 0.2 - strike * 0.18;
    }
    for (const { base, tip, trail } of this.tips) {
      tip.parent!.matrix.multiply(this.flex.makeRotationZ(Math.sign(tip.position.x) * this.lag));
      if (!pose.live || stagger >= 0.25) trail.clear();
      else trail.update(dt, time, base, tip, pose.swinging);
    }
  }

  get activeTrailSegments(): number {
    let count = 0;
    for (const { trail } of this.tips) {
      if (trail.mesh.visible) count += trail.mesh.geometry.drawRange.count / 6;
    }
    return count;
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
    this.material.dispose();
    for (const { trail } of this.tips) trail.dispose(this.scene);
  }
}
