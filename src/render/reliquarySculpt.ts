import * as THREE from 'three';

export interface BossPose {
  time: number; dt: number; wind: number; strikeLeft: number; phase: number;
  kind: string; open: number; stagger: number; flash: number; live: boolean;
  aim: number; turn: number; spin: number; light: number; stride: number; walk: number;
  air: boolean; scale: number; ground: number; yaw: number; vy: number; focus?: number;
}

export function pivot(parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

export type Point = [number, number, number];
// Height, half width, half depth, optional forward shift, lateral shift and crest.
export type Section = [number, number, number, number?, number?, number?];
export const tau = 2 * Math.PI;
export const sides = [-1, 1] as const;
export const up: Point = [0, 1, 0];
export const front: Point = [0, 0, 1];
const v = (p: Point) => new THREE.Vector3(...p);

// All ornament on one rigid piece is baked into the same vertex stream.
// Work in local coordinates so carving, mineral grain and patina follow the rig.
export class Carving {
  private readonly xyz: number[] = [];
  private readonly rgb: number[] = [];
  private readonly finish: number[] = [];
  private readonly frame = new THREE.Matrix4();
  private readonly paint = new THREE.Color();
  private readonly n = new THREE.Vector3();
  private readonly edge = new THREE.Vector3();
  private seed = 173;
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  at(pos: Point, rot: Point, fn: () => void) {
    const old = this.frame.clone();
    const transform = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ'));
    this.frame.multiply(transform.setPosition(...pos));
    fn();
    this.frame.copy(old);
  }

  // Positive finish is luminous, negative is polished. Key, fill, AO and a
  // cool edge light are baked per facet, with a moving specular pass in GLSL.
  private face(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ao: number, finish: number) {
    const n = this.n.subVectors(b, a).cross(this.edge.subVectors(c, a)).normalize();
    const key = Math.max(0, -0.42 * n.x + 0.76 * n.y + 0.49 * n.z);
    const rim = (1 - Math.abs(n.z)) ** 3;
    const k = ao * (0.55 + 0.59 * key + 0.19 * n.y + 0.13 * rim);
    const { r, g, b: blue } = this.paint;
    for (const p of [a, b, c]) {
      this.xyz.push(p.x, p.y, p.z);
      this.rgb.push(r * k + rim * 0.009, g * k + rim * 0.016, blue * k + rim * 0.027);
      this.finish.push(finish);
    }
  }

  private shell(rows: THREE.Vector3[][], color: number, finish: number, closed = false) {
    this.paint.setHex(color);
    const last = rows.length - 1, count = rows[0].length;
    for (const row of rows) for (const p of row) p.applyMatrix4(this.frame);
    for (let i = 0; i < (closed ? rows.length : last); i++) {
      const a = rows[i], b = rows[(i + 1) % rows.length];
      const ao = closed ? 1 : 0.76 + 0.24 * i / last;
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count;
        this.face(a[j], a[k], b[j], ao, finish);
        this.face(a[k], b[k], b[j], ao, finish);
        if (!closed && j > 0 && k !== 0) {
          if (i === 0) this.face(a[0], a[k], a[j], 0.68, finish);
          if (i === last - 1) this.face(b[0], b[j], b[k], 1, finish);
        }
      }
    }
  }

  loft(color: number, profile: Section[], count = 8, finish = 0, flute = 0,
       deform?: (p: THREE.Vector3, angle: number) => void) {
    this.shell(profile.map(([y, w, d, z = 0, x = 0, crest = 0]) =>
      Array.from({ length: count }, (_, i) => {
        const a = tau * i / count, f = i % 2 ? 1 - flute : 1;
        const p = new THREE.Vector3(x + w * f * Math.sin(a), y, z + d * f * Math.cos(a) + (i ? 0 : crest));
        deform?.(p, a);
        return p;
      })), color, finish);
  }

  // Revolve a closed cross-section without filling in the opening at its centre.
  moulding(color: number, profile: [number, number][], count: number, finish: number) {
    this.shell(profile.map(([y, radius]) => Array.from({ length: count }, (_, i) => {
      const a = (i + 0.5) * tau / count, r = radius / Math.cos(Math.PI / count);
      return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    })), color, finish, true);
  }

  // Sweep a tapered polygon along a polyline. Transport the frame at each
  // corner so that twisting roots and narrow mouldings don't turn inside out.
  cord(color: number, path: Point[], radii: number | number[], finish = 0, count = 6, closed = false) {
    const pts = path.map(v), last = pts.length - 1;
    const u = new THREE.Vector3(0, 0, 1);
    const rows = pts.map((p, i) => {
      const t = pts[i < last ? i + 1 : closed ? 0 : last].clone()
        .sub(pts[i > 0 ? i - 1 : closed ? last : 0]).normalize();
      if (Math.abs(u.dot(t)) > 0.96) u.set(...(Math.abs(t.y) < 0.9 ? up : front));
      u.addScaledVector(t, -u.dot(t)).normalize();
      const w = new THREE.Vector3().crossVectors(t, u);
      const r = typeof radii === 'number' ? radii : radii[i];
      return Array.from({ length: count }, (_, j) => {
        const a = j * tau / count;
        return p.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(w, r * Math.sin(a));
      });
    });
    this.shell(rows, color, finish, closed);
  }

  ring(color: number, center: Point, w: number, h: number, r: number, finish = 0, count = 16, flat = false) {
    this.cord(color, Array.from({ length: count }, (_, i): Point => {
      const a = tau * i / count, b = h * Math.cos(a);
      return [center[0] + w * Math.sin(a), center[1] + (flat ? 0 : b), center[2] + (flat ? b : 0)];
    }), r, finish, 6, true);
  }

  gem(color: number, [x, y, z]: Point, w: number, h: number, d: number, finish = 0, count = 6) {
    this.loft(color, [[y - h, w * 0.03, d * 0.03, z, x], [y - h * 0.12, w, d, z, x],
      [y + h * 0.19, w * 0.94, d * 0.94, z, x], [y + h, w * 0.04, d * 0.04, z, x]], count, finish);
  }

  mesh(parent: THREE.Object3D, material: THREE.ShaderMaterial) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    geo.setAttribute('surface', new THREE.Float32BufferAttribute(this.finish, 1));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    parent.add(mesh);
    return mesh;
  }
}

// A null tint lets individual luminous deposits retain their own hue.
export function carvedMaterial(tint: number | null, grain: number) {
  return new THREE.ShaderMaterial({
    vertexColors: true, toneMapped: false,
    uniforms: {
      tint: { value: new THREE.Color(tint ?? 0) },
      grain: { value: grain },
      surge: { value: 1 }, flash: { value: 0 }, light: { value: 1 },
    },
    vertexShader: `
      attribute float surface;
      varying vec3 base, local, norm, viewDir;
      varying float finish;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        base = color;
        norm = normalMatrix * normal;
        local = position;
        finish = surface;
        viewDir = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 base, local, norm, viewDir;
      varying float finish;
      uniform vec3 tint;
      uniform float surge, light, flash, grain;
      float fleck(vec3 p) {
        vec3 q = fract(floor(p) * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main() {
        vec3 n = normalize(norm), eye = normalize(viewDir);
        float rim = pow(1. - max(0., dot(n, eye)), 3.);
        float metal = max(-finish, 0.);
        float catchLight = pow(max(0., dot(n, normalize(eye + vec3(-.55, .72, .4)))), 32.);
        float detail = 1. - smoothstep(.016, .07, length(fwidth(local)));
        float grainMask = (fleck(local * 26.) + .55 * fleck(local * 9.) - .78) * detail;
        vec3 c = base * (1. + grainMask * grain) * light;
        c += (vec3(.035,.066,.10) + .14 * base) * rim;
        c += (metal * .72 + .045) * catchLight * vec3(1., .89, .71);
        vec3 emission = dot(tint, tint) > 0. ? tint : base / max(.08, max(base.r, max(base.g, base.b)));
        c += max(0., finish) * emission * surge;
        gl_FragColor = vec4(min(vec3(2.2), mix(c, vec3(1.7, 1.23, 1.06), flash * .85)), 1.);
        #include <colorspace_fragment>
      }`,
  });
}
