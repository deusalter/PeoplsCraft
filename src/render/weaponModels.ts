// Multi-part 3D sculpted voxel-craft weapon models with HDR-bright glowing edges & cores.
// Each weapon builds a single cached THREE.BufferGeometry compatible with `makeItemMaterial`:
//   - position (Float32, 3)
//   - normal   (Float32, 3, unit outward normals)
//   - color    (Float32, 3, unclamped HDR floats: 0..1 for matte/metal, >1.4 for HDR glow)
// Coordinate conventions match `itemModel.ts` & `game.ts`:
//   - Melee / magic / polearms / grimoires: grip at (-0.22, -0.22, 0), axis along (+1, +1, 0) (+45 deg).
//   - Bows & ranged weapons: grip at (+0.16, +0.14, 0), aiming along (+1, +1, 0), limbs along (-1, +1, 0).
import * as THREE from 'three';

type Vec3 = [number, number, number];

export interface WeaponGlow {
  color: number;
  strength: number;
}

/** Rotates a local vector by XYZ Euler angles (rx, ry, rz). */
function rotXYZ(x: number, y: number, z: number, rx: number, ry: number, rz: number): Vec3 {
  let x1 = x, y1 = y, z1 = z;
  if (rx !== 0) {
    const c = Math.cos(rx), s = Math.sin(rx);
    const ny = y1 * c - z1 * s;
    const nz = y1 * s + z1 * c;
    y1 = ny; z1 = nz;
  }
  if (ry !== 0) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const nx = x1 * c + z1 * s;
    const nz = -x1 * s + z1 * c;
    x1 = nx; z1 = nz;
  }
  if (rz !== 0) {
    const c = Math.cos(rz), s = Math.sin(rz);
    const nx = x1 * c - y1 * s;
    const ny = x1 * s + y1 * c;
    x1 = nx; y1 = ny;
  }
  return [x1, y1, z1];
}

/**
 * Clean voxel-craft 3D geometry builder supporting boxes, oriented boxes, faceted tapered blades,
 * polygonal 3D rings, crystal octahedra, and point-to-point rods inside a local weapon grip frame.
 */
class WeaponBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private readonly cosA: number;
  private readonly sinA: number;

  constructor(
    private readonly ox = -0.22,
    private readonly oy = -0.22,
    private readonly oz = 0,
    angleZ = Math.PI / 4,
  ) {
    this.cosA = Math.cos(angleZ);
    this.sinA = Math.sin(angleZ);
  }

  private toWorld(p: Vec3): Vec3 {
    return [
      this.ox + p[0] * this.cosA - p[1] * this.sinA,
      this.oy + p[0] * this.sinA + p[1] * this.cosA,
      this.oz + p[2],
    ];
  }

  private pushTri(a: Vec3, b: Vec3, c: Vec3, color: number, glow: number, shade: number): void {
    const wa = this.toWorld(a), wb = this.toWorld(b), wc = this.toWorld(c);
    const ux = wb[0] - wa[0], uy = wb[1] - wa[1], uz = wb[2] - wa[2];
    const vx = wc[0] - wa[0], vy = wc[1] - wa[1], vz = wc[2] - wa[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    const inv = 1 / len;
    const fnx = nx * inv, fny = ny * inv, fnz = nz * inv;
    const mul = glow > 1 ? glow : shade;
    const r = (((color >> 16) & 255) / 255) * mul;
    const g = (((color >> 8) & 255) / 255) * mul;
    const bl = ((color & 255) / 255) * mul;
    const base = this.pos.length / 3;
    this.pos.push(wa[0], wa[1], wa[2], wb[0], wb[1], wb[2], wc[0], wc[1], wc[2]);
    for (let k = 0; k < 3; k++) {
      this.nor.push(fnx, fny, fnz);
      this.col.push(r, g, bl);
    }
    this.idx.push(base, base + 1, base + 2);
  }

  private pushQuad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: number, glow: number, shade: number): void {
    const wa = this.toWorld(a), wb = this.toWorld(b), wc = this.toWorld(c), wd = this.toWorld(d);
    const ux = wb[0] - wa[0], uy = wb[1] - wa[1], uz = wb[2] - wa[2];
    const vx = wc[0] - wa[0], vy = wc[1] - wa[1], vz = wc[2] - wa[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    const inv = 1 / len;
    const fnx = nx * inv, fny = ny * inv, fnz = nz * inv;
    const mul = glow > 1 ? glow : shade;
    const r = (((color >> 16) & 255) / 255) * mul;
    const g = (((color >> 8) & 255) / 255) * mul;
    const bl = ((color & 255) / 255) * mul;
    const base = this.pos.length / 3;
    this.pos.push(
      wa[0], wa[1], wa[2],
      wb[0], wb[1], wb[2],
      wc[0], wc[1], wc[2],
      wd[0], wd[1], wd[2],
    );
    for (let k = 0; k < 4; k++) {
      this.nor.push(fnx, fny, fnz);
      this.col.push(r, g, bl);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Axis-aligned 3D box in the local weapon frame. */
  addBox(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color: number, glow = 1): void {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
    // +Z front, -Z back, +X right, -X left, +Y top, -Y bottom (all outward CCW)
    this.pushQuad([x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], color, glow, 1.0);
    this.pushQuad([x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], color, glow, 0.94);
    this.pushQuad([x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], color, glow, 1.02);
    this.pushQuad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], color, glow, 0.90);
    this.pushQuad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], color, glow, 1.05);
    this.pushQuad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], color, glow, 0.86);
  }

  /** Oriented 3D box rotated by XYZ Euler (rx, ry, rz) around (cx, cy, cz). */
  addRotatedBox(
    cx: number, cy: number, cz: number,
    sx: number, sy: number, sz: number,
    rx: number, ry: number, rz: number,
    color: number, glow = 1,
  ): void {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const pt = (lx: number, ly: number, lz: number): Vec3 => {
      const r = rotXYZ(lx, ly, lz, rx, ry, rz);
      return [cx + r[0], cy + r[1], cz + r[2]];
    };
    const p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz);
    const p010 = pt(-hx, hy, -hz), p110 = pt(hx, hy, -hz);
    const p001 = pt(-hx, -hy, hz), p101 = pt(hx, -hy, hz);
    const p011 = pt(-hx, hy, hz), p111 = pt(hx, hy, hz);
    this.pushQuad(p011, p001, p101, p111, color, glow, 1.0);
    this.pushQuad(p110, p100, p000, p010, color, glow, 0.94);
    this.pushQuad(p111, p101, p100, p110, color, glow, 1.02);
    this.pushQuad(p010, p000, p001, p011, color, glow, 0.90);
    this.pushQuad(p010, p011, p111, p110, color, glow, 1.05);
    this.pushQuad(p001, p000, p100, p101, color, glow, 0.86);
  }

  /**
   * Faceted diamond-beveled 3D tapered blade segment from (x0,y0,z0) to (x1,y1,z1),
   * tapering width w0 -> w1 and thickness t0 -> t1. When w1===0 && t1===0 it forms a sharp 3D point.
   * Optional `edgeColor` adds a glowing beveled razor edge strip along the +up cutting edge.
   */
  addTaperedBlade(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    w0: number, w1: number,
    t0: number, t1: number,
    color: number, glow = 1,
    edgeColor?: number, edgeGlow = 2.1,
  ): void {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return;
    const ax = dx / len, ay = dy / len, az = dz / len;
    // Perpendicular "up" (cutting-edge width direction) in the XY blade plane
    let ux = -ay, uy = ax, uz = 0;
    const ulen = Math.hypot(ux, uy, uz);
    if (ulen < 1e-5) { ux = 0; uy = 1; uz = 0; } else { ux /= ulen; uy /= ulen; }
    // Perpendicular "side" (thickness ridge direction) = axis x up
    let sx = ay * uz - az * uy, sy = az * ux - ax * uz, sz = ax * uy - ay * ux;
    const slen = Math.hypot(sx, sy, sz);
    if (slen < 1e-5) { sx = 0; sy = 0; sz = 1; } else { sx /= slen; sy /= slen; sz /= slen; }
    // Re-orthogonalize up = side x axis
    ux = sy * az - sz * ay; uy = sz * ax - sx * az; uz = sx * ay - sy * ax;

    const hw0 = w0 * 0.5, ht0 = t0 * 0.5;
    const hw1 = w1 * 0.5, ht1 = t1 * 0.5;
    const top0: Vec3 = [x0 + ux * hw0, y0 + uy * hw0, z0 + uz * hw0];
    const bot0: Vec3 = [x0 - ux * hw0, y0 - uy * hw0, z0 - uz * hw0];
    const frt0: Vec3 = [x0 + sx * ht0, y0 + sy * ht0, z0 + sz * ht0];
    const bck0: Vec3 = [x0 - sx * ht0, y0 - sy * ht0, z0 - sz * ht0];

    const pointed = hw1 < 1e-5 && ht1 < 1e-5;
    if (pointed) {
      const tip: Vec3 = [x1, y1, z1];
      this.pushTri(top0, frt0, tip, color, glow, 1.05);
      this.pushTri(frt0, bot0, tip, color, glow, 0.94);
      this.pushTri(bot0, bck0, tip, color, glow, 0.88);
      this.pushTri(bck0, top0, tip, color, glow, 0.99);
    } else {
      const top1: Vec3 = [x1 + ux * hw1, y1 + uy * hw1, z1 + uz * hw1];
      const bot1: Vec3 = [x1 - ux * hw1, y1 - uy * hw1, z1 - uz * hw1];
      const frt1: Vec3 = [x1 + sx * ht1, y1 + sy * ht1, z1 + sz * ht1];
      const bck1: Vec3 = [x1 - sx * ht1, y1 - sy * ht1, z1 - sz * ht1];
      this.pushQuad(top0, frt0, frt1, top1, color, glow, 1.05);
      this.pushQuad(frt0, bot0, bot1, frt1, color, glow, 0.94);
      this.pushQuad(bot0, bck0, bck1, bot1, color, glow, 0.88);
      this.pushQuad(bck0, top0, top1, bck1, color, glow, 0.99);
      if (hw1 > 1e-5 && ht1 > 1e-5) {
        this.pushQuad(top1, frt1, bot1, bck1, color, glow, 1.02);
      }
    }
    if (hw0 > 1e-5 && ht0 > 1e-5) {
      this.pushQuad(top0, bck0, bot0, frt0, color, glow, 0.88);
    }

    // Optional HDR-glowing razor cutting-edge fin riding the +up ridge
    if (edgeColor !== undefined) {
      const eh0 = Math.max(0.014, hw0 * 0.24);
      const eh1 = pointed ? 0 : Math.max(0.012, hw1 * 0.24);
      const et0 = Math.max(0.008, ht0 * 0.36);
      const et1 = pointed ? 0 : Math.max(0.006, ht1 * 0.36);
      const eTop0: Vec3 = [top0[0] + ux * eh0, top0[1] + uy * eh0, top0[2] + uz * eh0];
      const eFrt0: Vec3 = [top0[0] + sx * et0, top0[1] + sy * et0, top0[2] + sz * et0];
      const eBck0: Vec3 = [top0[0] - sx * et0, top0[1] - sy * et0, top0[2] - sz * et0];
      if (pointed) {
        const eTip: Vec3 = [x1 + ax * 0.014, y1 + ay * 0.014, z1 + az * 0.014];
        this.pushTri(eTop0, eFrt0, eTip, edgeColor, edgeGlow, 1.0);
        this.pushTri(eBck0, eTop0, eTip, edgeColor, edgeGlow, 1.0);
        this.pushTri(eFrt0, eBck0, eTip, edgeColor, edgeGlow, 1.0);
      } else {
        const top1: Vec3 = [x1 + ux * hw1, y1 + uy * hw1, z1 + uz * hw1];
        const eTop1: Vec3 = [top1[0] + ux * eh1, top1[1] + uy * eh1, top1[2] + uz * eh1];
        const eFrt1: Vec3 = [top1[0] + sx * et1, top1[1] + sy * et1, top1[2] + sz * et1];
        const eBck1: Vec3 = [top1[0] - sx * et1, top1[1] - sy * et1, top1[2] - sz * et1];
        this.pushQuad(eTop0, eFrt0, eFrt1, eTop1, edgeColor, edgeGlow, 1.0);
        this.pushQuad(eBck0, eTop0, eTop1, eBck1, edgeColor, edgeGlow, 1.0);
        this.pushQuad(eFrt0, eBck0, eBck1, eFrt1, edgeColor, edgeGlow, 1.0);
      }
    }
  }

  /**
   * 3D polygonal ring built from oriented boxy segments lying in the ring's local XY plane,
   * then rotated by (rx, ry, rz) around (cx, cy, cz).
   */
  addRing(
    cx: number, cy: number, cz: number,
    radius: number, tubeRadius: number, segments: number,
    rx: number, ry: number, rz: number,
    color: number, glow = 1,
    altColor?: number, altGlow?: number,
  ): void {
    const n = Math.max(4, Math.round(segments));
    const chord = 2 * radius * Math.sin(Math.PI / n) * 1.14;
    const thick = tubeRadius * 2;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      const lx = Math.cos(a) * radius;
      const ly = Math.sin(a) * radius;
      const tx = -Math.sin(a), ty = Math.cos(a);
      const rxv = Math.cos(a), ryv = Math.sin(a);
      const hc = chord * 0.5, hr = tubeRadius, hz = thick * 0.5;
      const pt = (dt: number, dr: number, dz: number): Vec3 => {
        const px = lx + tx * dt + rxv * dr;
        const py = ly + ty * dt + ryv * dr;
        const r = rotXYZ(px, py, dz, rx, ry, rz);
        return [cx + r[0], cy + r[1], cz + r[2]];
      };
      const c = altColor !== undefined && (i & 1) === 1 ? altColor : color;
      const g = altGlow !== undefined && (i & 1) === 1 ? altGlow : glow;
      const p000 = pt(-hc, -hr, -hz), p100 = pt(hc, -hr, -hz);
      const p010 = pt(-hc, hr, -hz), p110 = pt(hc, hr, -hz);
      const p001 = pt(-hc, -hr, hz), p101 = pt(hc, -hr, hz);
      const p011 = pt(-hc, hr, hz), p111 = pt(hc, hr, hz);
      // Local frame (t, r, z): t x r = (-sin a)(sin a) - (cos a)(cos a) = -1 along z,
      // so winding order flipped relative to right-handed (x,y,z) ensures outward normals:
      this.pushQuad(p001, p011, p111, p101, c, g, 1.0);
      this.pushQuad(p100, p110, p010, p000, c, g, 0.94);
      this.pushQuad(p010, p110, p111, p011, c, g, 1.05);
      this.pushQuad(p001, p101, p100, p000, c, g, 0.88);
    }
  }

  /** Oriented 8-face faceted 3D octahedron crystal. */
  addCrystal(
    cx: number, cy: number, cz: number,
    rx: number, ry: number, rz: number,
    sx: number, sy: number, sz: number,
    color: number, glow = 2.0,
  ): void {
    const pt = (lx: number, ly: number, lz: number): Vec3 => {
      const r = rotXYZ(lx, ly, lz, rx, ry, rz);
      return [cx + r[0], cy + r[1], cz + r[2]];
    };
    const px = pt(sx, 0, 0), nx = pt(-sx, 0, 0);
    const py = pt(0, sy, 0), ny = pt(0, -sy, 0);
    const pz = pt(0, 0, sz), nz = pt(0, 0, -sz);
    this.pushTri(py, pz, px, color, glow, 1.05);
    this.pushTri(py, px, nz, color, glow, 1.0);
    this.pushTri(py, nz, nx, color, glow, 0.96);
    this.pushTri(py, nx, pz, color, glow, 1.02);
    this.pushTri(ny, px, pz, color, glow, 0.92);
    this.pushTri(ny, nz, px, color, glow, 0.88);
    this.pushTri(ny, nx, nz, color, glow, 0.86);
    this.pushTri(ny, pz, nx, color, glow, 0.90);
  }

  /** Point-to-point oriented 3D rectangular beam (for bowstrings, limbs, chains, shafts). */
  addRod(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    ry: number, rz: number,
    color: number, glow = 1,
  ): void {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return;
    const ax = dx / len, ay = dy / len, az = dz / len;
    let ux = -ay, uy = ax, uz = 0;
    const ul = Math.hypot(ux, uy, uz);
    if (ul < 1e-5) { ux = 0; uy = 1; uz = 0; } else { ux /= ul; uy /= ul; }
    let sx = ay * uz - az * uy, sy = az * ux - ax * uz, sz = ax * uy - ay * ux;
    const sl = Math.hypot(sx, sy, sz);
    if (sl < 1e-5) { sx = 0; sy = 0; sz = 1; } else { sx /= sl; sy /= sl; sz /= sl; }
    ux = sy * az - sz * ay; uy = sz * ax - sx * az; uz = sx * ay - sy * ax;

    const c0 = (su: number, ss: number): Vec3 => [x0 + ux * su + sx * ss, y0 + uy * su + sy * ss, z0 + uz * su + sz * ss];
    const c1 = (su: number, ss: number): Vec3 => [x1 + ux * su + sx * ss, y1 + uy * su + sy * ss, z1 + uz * su + sz * ss];
    const a0 = c0(ry, rz), b0 = c0(-ry, rz), d0 = c0(-ry, -rz), e0 = c0(ry, -rz);
    const a1 = c1(ry, rz), b1 = c1(-ry, rz), d1 = c1(-ry, -rz), e1 = c1(ry, -rz);
    this.pushQuad(a0, b0, b1, a1, color, glow, 1.0);
    this.pushQuad(b0, d0, d1, b1, color, glow, 0.88);
    this.pushQuad(d0, e0, e1, d1, color, glow, 0.94);
    this.pushQuad(e0, a0, a1, e1, color, glow, 1.04);
    this.pushQuad(a0, e0, d0, b0, color, glow, 0.90);
    this.pushQuad(a1, b1, d1, e1, color, glow, 1.02);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ---- Individual Hero Weapon Sculptors --------------------------------------------------------

/** 1. eclipse_cleaver: Massive twin-crescent obsidian greatsword with blazing magenta-violet fracture channel,
 *     wide 4-point star crossguard, wrapped hilt & crescent pommel. */
function buildEclipseCleaver(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const OBS = 0x181324, STEEL = 0x312446, GOLD = 0xebd298, WRAP = 0x261a36;
  const MAG = 0xff5ce0, CORE = 0xffe0ff;

  // Crescent pommel cradling a magenta gem
  b.addBox(-0.22, 0, 0, 0.055, 0.09, 0.08, OBS);
  b.addRotatedBox(-0.265, 0.07, 0, 0.09, 0.036, 0.055, 0, 0, -0.58, OBS);
  b.addRotatedBox(-0.265, -0.07, 0, 0.09, 0.036, 0.055, 0, 0, 0.58, OBS);
  b.addRotatedBox(-0.305, 0.095, 0, 0.045, 0.024, 0.04, 0, 0, -0.85, GOLD);
  b.addRotatedBox(-0.305, -0.095, 0, 0.045, 0.024, 0.04, 0, 0, 0.85, GOLD);
  b.addCrystal(-0.25, 0, 0, 0, 0, 0, 0.035, 0.038, 0.038, MAG, 2.15);

  // Wrapped hilt
  b.addBox(-0.04, 0, 0, 0.30, 0.056, 0.064, WRAP);
  for (let i = 0; i < 5; i++) {
    b.addRotatedBox(-0.15 + i * 0.055, 0, 0, 0.026, 0.066, 0.072, 0, 0, 0.28, i % 2 === 0 ? GOLD : STEEL);
  }

  // Wide 4-point star crossguard (Y wings + Z star spikes)
  b.addBox(0.14, 0, 0, 0.08, 0.14, 0.12, OBS);
  b.addTaperedBlade(0.14, 0.06, 0, 0.19, 0.30, 0, 0.075, 0, 0.075, 0, OBS, 1, GOLD, 1.35);
  b.addTaperedBlade(0.14, -0.06, 0, 0.19, -0.30, 0, 0.075, 0, 0.075, 0, OBS, 1, GOLD, 1.35);
  b.addTaperedBlade(0.14, 0, 0.05, 0.17, 0, 0.16, 0.065, 0, 0.055, 0, STEEL);
  b.addTaperedBlade(0.14, 0, -0.05, 0.17, 0, -0.16, 0.065, 0, 0.055, 0, STEEL);
  b.addCrystal(0.145, 0, 0, 0, 0, 0, 0.045, 0.052, 0.078, MAG, 2.25);

  // Massive twin-crescent obsidian greatsword blades flanking an open fracture channel
  const upperPts: [number, number, number, number][] = [
    [0.18, 0.055, 0.105, 0.085],
    [0.42, 0.115, 0.125, 0.082],
    [0.68, 0.135, 0.115, 0.074],
    [0.92, 0.095, 0.085, 0.055],
    [1.10, 0.032, 0, 0],
  ];
  const lowerPts: [number, number, number, number][] = [
    [0.18, -0.055, 0.105, 0.085],
    [0.42, -0.115, 0.125, 0.082],
    [0.68, -0.135, 0.115, 0.074],
    [0.92, -0.095, 0.085, 0.055],
    [1.10, -0.032, 0, 0],
  ];
  for (let i = 0; i < upperPts.length - 1; i++) {
    const a = upperPts[i], c = upperPts[i + 1];
    b.addTaperedBlade(a[0], a[1], 0, c[0], c[1], 0, a[2], c[2], a[3], c[3], i % 2 === 0 ? OBS : STEEL, 1, MAG, 1.9);
    const la = lowerPts[i], lc = lowerPts[i + 1];
    b.addTaperedBlade(la[0], la[1], 0, lc[0], lc[1], 0, la[2], lc[2], la[3], lc[3], i % 2 === 0 ? OBS : STEEL, 1);
    // Glowing inner crescent lip on lower half
    b.addRod(la[0], la[1] + la[2] * 0.42, 0, lc[0], lc[1] + lc[2] * 0.42, 0, 0.011, 0.012, MAG, 2.05);
  }

  // Blazing magenta-violet glowing fracture channel down the center cleft
  b.addTaperedBlade(0.18, 0, 0, 0.96, 0, 0, 0.048, 0.022, 0.042, 0.018, MAG, 2.15);
  b.addTaperedBlade(0.22, 0, 0, 0.88, 0, 0, 0.022, 0.008, 0.052, 0.024, CORE, 2.35);
  // Jagged energy arcs bridging the twin crescents
  b.addRotatedBox(0.38, 0.02, 0, 0.09, 0.022, 0.028, 0, 0, 0.62, CORE, 2.25);
  b.addRotatedBox(0.58, -0.02, 0, 0.11, 0.022, 0.028, 0, 0, -0.55, MAG, 2.2);
  b.addRotatedBox(0.78, 0.015, 0, 0.08, 0.02, 0.026, 0, 0, 0.48, CORE, 2.25);
  // Gold fuller inlays on blade shoulders
  b.addRotatedBox(0.32, 0.09, 0.04, 0.16, 0.018, 0.016, 0, 0, 0.2, GOLD);
  b.addRotatedBox(0.32, 0.09, -0.04, 0.16, 0.018, 0.016, 0, 0, 0.2, GOLD);
  b.addRotatedBox(0.32, -0.09, 0.04, 0.16, 0.018, 0.016, 0, 0, -0.2, GOLD);
  b.addRotatedBox(0.32, -0.09, -0.04, 0.16, 0.018, 0.016, 0, 0, -0.2, GOLD);

  return b.build();
}

/** 2. ashen_katana: Sleek curved katana with diamond-wrapped tsuka, circular gold tsuba guard,
 *     dark folded-steel spine & blazing ember-orange razor edge. */
function buildAshenKatana(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const TSUKA = 0x201c24, ITO = 0x7a2620, GOLD = 0xebb948, STEEL = 0x2c303a, SPINE = 0x1b1e26;
  const EMBER = 0xff6a1a, HOT = 0xffd264;

  // Kashira end cap + diamond-wrapped tsuka hilt
  b.addBox(-0.24, 0, 0, 0.036, 0.052, 0.06, GOLD);
  b.addBox(-0.05, 0, 0, 0.34, 0.044, 0.052, TSUKA);
  for (let i = 0; i < 6; i++) {
    const x = -0.19 + i * 0.052;
    b.addRotatedBox(x, 0, 0.026, 0.032, 0.032, 0.012, 0, 0, Math.PI / 4, ITO);
    b.addRotatedBox(x, 0, -0.026, 0.032, 0.032, 0.012, 0, 0, Math.PI / 4, ITO);
    b.addBox(x + 0.026, 0, 0, 0.016, 0.05, 0.056, TSUKA);
  }
  // Fuchi collar + circular gold tsuba guard (perpendicular to X blade axis)
  b.addBox(0.115, 0, 0, 0.028, 0.052, 0.06, GOLD);
  b.addRing(0.14, 0, 0, 0.088, 0.016, 12, 0, Math.PI / 2, 0, GOLD);
  b.addBox(0.14, 0, 0, 0.022, 0.135, 0.135, 0x3b2a14);
  b.addBox(0.165, 0, 0, 0.042, 0.054, 0.046, GOLD); // habaki blade collar

  // Gracefully curved folded-steel katana blade with blazing ember-orange razor edge
  const segs = 6;
  const len = 0.88;
  const curve = (t: number): number => t * t * 0.115;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const x0 = 0.18 + t0 * len, y0 = curve(t0);
    const x1 = 0.18 + t1 * len, y1 = curve(t1);
    const isTip = i === segs - 1;
    const w0 = 0.068 - t0 * 0.016;
    const w1 = isTip ? 0 : 0.068 - t1 * 0.016;
    const th0 = 0.036 - t0 * 0.012;
    const th1 = isTip ? 0 : 0.036 - t1 * 0.012;
    b.addTaperedBlade(x0, y0, 0, x1, y1, 0, w0, w1, th0, th1, STEEL, 1, EMBER, 2.15);
    // Dark folded-steel spine ridge along -Y edge
    b.addRod(x0, y0 - w0 * 0.42, 0, x1, y1 - (isTip ? 0 : w1 * 0.42), 0, 0.012, 0.016, SPINE);
    // Hot molten highlight line right inside the ember edge
    if (!isTip) {
      b.addRod(x0, y0 + w0 * 0.46, 0, x1, y1 + w1 * 0.46, 0, 0.007, 0.008, HOT, 2.3);
    }
  }

  return b.build();
}

/** 3. veil_odachi: Extra-long curved odachi with obsidian fuller, violet-white glowing edge,
 *     twin-ring crossguard & trailing dark tassel blocks. */
function buildVeilOdachi(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const OBS = 0x151124, INDIGO = 0x2d224c, STEEL = 0x4b406e, SILVER = 0x8f82b8;
  const VIO = 0xc884ff, WHITE = 0xf5e8ff;

  // Extra-long two-handed tsuka
  b.addBox(-0.11, 0, 0, 0.46, 0.044, 0.052, INDIGO);
  for (let i = 0; i < 8; i++) {
    b.addBox(-0.30 + i * 0.054, 0, 0, 0.022, 0.052, 0.06, i % 2 === 0 ? OBS : SILVER);
  }
  b.addBox(-0.35, 0, 0, 0.04, 0.054, 0.06, SILVER);

  // Trailing dark tassel blocks draping off the pommel
  b.addCrystal(-0.38, -0.02, 0, 0, 0, 0, 0.022, 0.022, 0.022, VIO, 2.0);
  b.addRotatedBox(-0.42, -0.07, 0.015, 0.065, 0.026, 0.026, 0, 0.15, 0.72, OBS);
  b.addRotatedBox(-0.46, -0.14, 0.025, 0.07, 0.032, 0.03, 0.1, 0.2, 0.95, INDIGO);
  b.addRotatedBox(-0.49, -0.22, 0.03, 0.075, 0.036, 0.032, 0.15, 0.25, 1.12, OBS);
  b.addRotatedBox(-0.44, -0.11, -0.025, 0.06, 0.024, 0.024, -0.1, -0.2, 0.85, INDIGO);
  b.addRotatedBox(-0.48, -0.18, -0.035, 0.068, 0.028, 0.026, -0.15, -0.2, 1.05, VIO, 1.75);

  // Twin interlocking ring crossguard
  b.addRing(0.14, 0.02, 0.01, 0.095, 0.015, 10, 0.35, Math.PI / 2 - 0.35, 0, SILVER);
  b.addRing(0.14, -0.02, -0.01, 0.095, 0.015, 10, -0.35, Math.PI / 2 + 0.35, 0, OBS);
  b.addCrystal(0.14, 0, 0, 0, 0, 0, 0.034, 0.034, 0.042, VIO, 2.2);
  b.addBox(0.17, 0, 0, 0.042, 0.058, 0.044, SILVER);

  // Extra-long curved odachi blade with recessed obsidian fuller & violet-white glowing edge
  const segs = 7;
  const len = 1.06;
  const curve = (t: number): number => t * t * 0.16;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const x0 = 0.18 + t0 * len, y0 = curve(t0);
    const x1 = 0.18 + t1 * len, y1 = curve(t1);
    const isTip = i === segs - 1;
    const w0 = 0.074 - t0 * 0.018;
    const w1 = isTip ? 0 : 0.074 - t1 * 0.018;
    const th0 = 0.038 - t0 * 0.012;
    const th1 = isTip ? 0 : 0.038 - t1 * 0.012;
    b.addTaperedBlade(x0, y0, 0, x1, y1, 0, w0, w1, th0, th1, STEEL, 1, VIO, 2.05);
    // Obsidian fuller groove inlay along the center flats
    if (i < segs - 2) {
      b.addRod(x0, y0 - 0.008, th0 * 0.45, x1, y1 - 0.008, th1 * 0.45, 0.009, 0.007, OBS);
      b.addRod(x0, y0 - 0.008, -th0 * 0.45, x1, y1 - 0.008, -th1 * 0.45, 0.009, 0.007, OBS);
    }
    // Blazing violet-white outer edge
    if (!isTip) {
      b.addRod(x0, y0 + w0 * 0.56, 0, x1, y1 + w1 * 0.56, 0, 0.007, 0.007, WHITE, 2.3);
    }
  }

  return b.build();
}

/** 4. hollow_scythe: Crooked bone-and-slate polearm shaft, wide swept crescent scythe blade
 *     with glowing cyan bioluminescent edge & hanging glowing spore-lantern at the crook. */
function buildHollowScythe(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const BONE = 0xdcd4be, BONE_DK = 0xa89f88, SLATE = 0x333c48, TEAL = 0x1b4d56;
  const CYAN = 0x3ef2e0, MINT = 0xc2fff8;

  // Crooked bone-and-slate polearm shaft (organic articulated segments)
  const shaft: Vec3[] = [
    [-0.36, -0.02, 0],
    [-0.14, 0.0, 0.005],
    [0.14, 0.015, -0.006],
    [0.42, -0.02, 0.008],
    [0.68, 0.02, 0],
    [0.86, 0.06, 0],
  ];
  for (let i = 0; i < shaft.length - 1; i++) {
    const p0 = shaft[i], p1 = shaft[i + 1];
    b.addRod(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.025, 0.027, i % 2 === 0 ? SLATE : BONE);
    // Bone knuckle joint rings
    b.addBox(p1[0], p1[1], p1[2], 0.042, 0.068, 0.068, i % 2 === 0 ? BONE : BONE_DK);
  }
  // Pointed bone butt-spike
  b.addTaperedBlade(-0.36, -0.02, 0, -0.47, -0.04, 0, 0.048, 0, 0.048, 0, BONE);

  // Ribbed bone-and-slate mounting crook, lateral bone ribs & dorsal horn
  b.addRotatedBox(0.84, 0.08, 0, 0.12, 0.095, 0.105, 0, 0, 0.25, SLATE);
  b.addTaperedBlade(0.84, 0.08, 0.04, 0.88, 0.12, 0.115, 0.042, 0, 0.036, 0, BONE);
  b.addTaperedBlade(0.84, 0.08, -0.04, 0.88, 0.12, -0.115, 0.042, 0, 0.036, 0, BONE);
  b.addTaperedBlade(0.86, 0.04, 0, 0.99, -0.06, 0, 0.055, 0, 0.052, 0, BONE);

  // Wide swept crescent scythe blade arcing outward and curving back
  const arc: [number, number, number, number][] = [
    [0.85, 0.09, 0.105, 0.058],
    [0.83, 0.26, 0.115, 0.052],
    [0.73, 0.42, 0.105, 0.044],
    [0.57, 0.50, 0.082, 0.036],
    [0.40, 0.46, 0, 0],
  ];
  for (let i = 0; i < arc.length - 1; i++) {
    const a = arc[i], c = arc[i + 1];
    b.addTaperedBlade(a[0], a[1], 0, c[0], c[1], 0, a[2], c[2], a[3], c[3], i === 0 ? TEAL : SLATE);
    // Bioluminescent cyan cutting edge along inner concave arc (-up of the arc tangent)
    const mx = (a[0] + c[0]) * 0.5, my = (a[1] + c[1]) * 0.5;
    const dx = c[0] - a[0], dy = c[1] - a[1], dl = Math.hypot(dx, dy) || 1;
    // Inner concave normal points toward (+dy, -dx)
    const inx = dy / dl, iny = -dx / dl;
    const off0 = a[2] * 0.52, off1 = c[2] * 0.52;
    b.addRod(a[0] + inx * off0, a[1] + iny * off0, 0, c[0] + inx * off1, c[1] + iny * off1, 0, 0.015, 0.012, CYAN, 2.15);
    if (i < arc.length - 2) {
      b.addBox(mx + inx * (off0 * 0.55), my + iny * (off0 * 0.55), 0, 0.022, 0.022, 0.046, MINT, 2.3);
    }
  }

  // Hanging glowing spore-lantern dangling beneath the crook
  b.addRod(0.75, 0.01, 0, 0.72, -0.09, 0, 0.01, 0.01, SLATE);
  b.addBox(0.71, -0.10, 0, 0.082, 0.024, 0.092, SLATE);
  b.addBox(0.71, -0.22, 0, 0.072, 0.022, 0.082, SLATE);
  // 4 lantern cage bars
  for (const sx of [-0.032, 0.032]) for (const sz of [-0.036, 0.036]) {
    b.addBox(0.71 + sx, -0.16, sz, 0.014, 0.105, 0.014, BONE_DK);
  }
  b.addCrystal(0.71, -0.16, 0, 0.3, 0.4, 0, 0.042, 0.05, 0.046, CYAN, 2.25);
  b.addBox(0.71, -0.16, 0, 0.026, 0.03, 0.028, MINT, 2.35);

  return b.build();
}

/** 5. seam_reaper: Massive executioner's crescent war-scythe with jagged twin-spine obsidian blade,
 *     blazing crimson-magenta inner arc & floating dark-moon finial ring. */
function buildSeamReaper(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const OBS = 0x14101d, CRIM_IRON = 0x4a1a2e, SILVER = 0x8d869e;
  const MAG = 0xff2e7a, HOT = 0xffbfd9;

  // Heavy reinforced war-shaft & executioner pommel
  b.addBox(0.24, 0, 0, 1.24, 0.056, 0.062, OBS);
  for (let i = 0; i < 6; i++) {
    b.addBox(-0.26 + i * 0.20, 0, 0, 0.036, 0.07, 0.074, i % 2 === 0 ? CRIM_IRON : SILVER);
  }
  b.addTaperedBlade(-0.38, 0, 0, -0.50, 0, 0, 0.07, 0, 0.068, 0, CRIM_IRON, 1, MAG, 1.9);

  // Horned crown socket & rear executioner counter-cleaver spike
  b.addBox(0.84, 0.02, 0, 0.13, 0.12, 0.095, CRIM_IRON);
  b.addTaperedBlade(0.82, -0.05, 0, 0.72, -0.24, 0, 0.075, 0, 0.05, 0, OBS, 1, MAG, 2.0);

  // Massive jagged twin-spine obsidian crescent blade
  const spineA: [number, number, number, number][] = [
    [0.88, 0.08, 0.115, 0.064],
    [0.86, 0.28, 0.125, 0.056],
    [0.74, 0.48, 0.11, 0.048],
    [0.54, 0.58, 0.088, 0.038],
    [0.32, 0.52, 0, 0],
  ];
  const spineB: [number, number][] = [
    [0.95, 0.14],
    [0.94, 0.34],
    [0.81, 0.54],
    [0.59, 0.64],
    [0.42, 0.58],
  ];
  for (let i = 0; i < spineA.length - 1; i++) {
    const a = spineA[i], c = spineA[i + 1];
    b.addTaperedBlade(a[0], a[1], 0, c[0], c[1], 0, a[2], c[2], a[3], c[3], OBS);
    // Secondary raised jagged outer spine with saw-tooth serrations
    const sa = spineB[i], sc = spineB[i + 1];
    b.addRod(sa[0], sa[1], 0, sc[0], sc[1], 0, 0.02, 0.024, CRIM_IRON);
    b.addTaperedBlade(sa[0], sa[1], 0, sa[0] + 0.06, sa[1] + 0.05, 0, 0.042, 0, 0.032, 0, OBS);
    // Blazing crimson-magenta inner cutting arc
    const dx = c[0] - a[0], dy = c[1] - a[1], dl = Math.hypot(dx, dy) || 1;
    const inx = dy / dl, iny = -dx / dl;
    b.addRod(
      a[0] + inx * (a[2] * 0.55), a[1] + iny * (a[2] * 0.55), 0,
      c[0] + inx * (c[2] * 0.55), c[1] + iny * (c[2] * 0.55), 0,
      0.017, 0.014, MAG, 2.2,
    );
    if (i < spineA.length - 2) {
      b.addRod(
        a[0] + inx * (a[2] * 0.36), a[1] + iny * (a[2] * 0.36), 0,
        c[0] + inx * (c[2] * 0.36), c[1] + iny * (c[2] * 0.36), 0,
        0.008, 0.016, HOT, 2.35,
      );
    }
  }

  // Floating dark-moon finial ring hovering above the shaft crown
  b.addRing(1.03, -0.05, 0, 0.105, 0.018, 12, 0.45, 0.35, 0.2, OBS, 1, MAG, 2.1);
  b.addCrystal(1.03, -0.05, 0, 0.4, 0.5, 0, 0.038, 0.048, 0.038, HOT, 2.3);

  return b.build();
}

/** 6. thorn_fangs: Pair of offset dual-wield jagged curved fang-daggers (two angled 3D blades
 *     side-by-side) with briar-wrapped hilts & toxic emerald glowing edges. */
function buildThornFangs(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const BRIAR = 0x3f2a1d, MOSS = 0x3b6e2d, IRON = 0x2b3138, EMERALD = 0x3dff72, ACID = 0xc8ff6a;

  const buildDagger = (oz: number, oy: number, ox: number, flipY: number): void => {
    // Briar-wrapped hilt with thorny vine ribs
    b.addBox(ox - 0.04, oy, oz, 0.26, 0.046, 0.048, BRIAR);
    for (let i = 0; i < 4; i++) {
      b.addRotatedBox(ox - 0.13 + i * 0.06, oy, oz, 0.022, 0.058, 0.058, 0, 0, 0.35 * flipY, MOSS);
    }
    b.addBox(ox - 0.18, oy, oz, 0.044, 0.056, 0.056, MOSS);
    // Swept thorn-spur guard
    b.addTaperedBlade(ox + 0.10, oy, oz, ox + 0.17, oy + 0.13 * flipY, oz, 0.044, 0, 0.042, 0, MOSS);
    b.addTaperedBlade(ox + 0.10, oy, oz, ox + 0.05, oy - 0.09 * flipY, oz, 0.038, 0, 0.038, 0, BRIAR);
    // Curved jagged fang blade with serrated notches & toxic emerald glowing edge
    const pts: [number, number, number, number][] = [
      [ox + 0.11, oy, 0.095, 0.046],
      [ox + 0.32, oy + 0.035 * flipY, 0.088, 0.042],
      [ox + 0.54, oy + 0.10 * flipY, 0.068, 0.034],
      [ox + 0.72, oy + 0.19 * flipY, 0, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      b.addTaperedBlade(p0[0], p0[1], oz, p1[0], p1[1], oz, p0[2], p1[2], p0[3], p1[3], IRON);
      // Toxic emerald cutting edge on outer curve
      const sy = flipY > 0 ? 1 : -1;
      b.addRod(
        p0[0], p0[1] + sy * p0[2] * 0.5, oz,
        p1[0], p1[1] + sy * p1[2] * 0.5, oz,
        0.013, 0.011, EMERALD, 2.15,
      );
      if (i < 2) {
        // Jagged thorn serration tooth
        const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5;
        b.addTaperedBlade(mx, my - sy * 0.02, oz, mx - 0.03, my - sy * 0.085, oz, 0.038, 0, 0.028, 0, ACID, 2.2);
      }
    }
  };

  // Two distinct offset curved fang-daggers side-by-side in 3D!
  buildDagger(0.105, 0.03, 0.02, 1);
  buildDagger(-0.105, -0.04, -0.05, -1);

  return b.build();
}

/** 7. eclipse_fangs: Pair of sleek twin reverse-grip void karambit/fang blades with
 *     violet-crimson glowing core channels & ring pommels. */
function buildEclipseFangs(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const OBS = 0x161124, PLUM = 0x3b224f, LILAC = 0x9b82bd, VIO = 0xd938ff, CRIM = 0xff3b88;

  const buildKarambit = (oz: number, oy: number, ox: number, sgn: number): void => {
    // True 3D finger-ring pommel
    b.addRing(ox - 0.16, oy, oz, 0.068, 0.016, 10, 0, 0, 0, LILAC);
    b.addBox(ox - 0.01, oy, oz, 0.22, 0.048, 0.046, OBS);
    b.addBox(ox + 0.02, oy, oz, 0.04, 0.056, 0.054, PLUM);
    b.addBox(ox - 0.06, oy, oz, 0.04, 0.056, 0.054, PLUM);
    // Sleek tight sickle-curved karambit talon sweeping dramatically
    const pts: [number, number, number, number][] = [
      [ox + 0.10, oy, 0.084, 0.044],
      [ox + 0.28, oy + 0.04 * sgn, 0.09, 0.04],
      [ox + 0.45, oy + 0.14 * sgn, 0.074, 0.034],
      [ox + 0.56, oy + 0.29 * sgn, 0.048, 0.026],
      [ox + 0.50, oy + 0.41 * sgn, 0, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      b.addTaperedBlade(p0[0], p0[1], oz, p1[0], p1[1], oz, p0[2], p1[2], p0[3], p1[3], i % 2 === 0 ? OBS : PLUM);
      // Violet-crimson glowing core channel inset down the curved spine
      if (i < pts.length - 2) {
        b.addRod(p0[0], p0[1], oz + 0.02, p1[0], p1[1], oz + 0.02, 0.012, 0.008, i % 2 === 0 ? VIO : CRIM, 2.2);
        b.addRod(p0[0], p0[1], oz - 0.02, p1[0], p1[1], oz - 0.02, 0.012, 0.008, i % 2 === 0 ? VIO : CRIM, 2.2);
      }
      // Inner sickle glow edge
      b.addRod(
        p0[0] - 0.02, p0[1] + sgn * 0.036, oz,
        p1[0] - 0.02, p1[1] + sgn * 0.03, oz,
        0.009, 0.009, CRIM, 2.15,
      );
    }
  };

  buildKarambit(0.115, 0.02, 0.04, 1);
  buildKarambit(-0.115, -0.03, -0.04, -1);

  return b.build();
}

/** 8. spore_grimoire: Sculpted open 3D hardcover tome with thick leather spine, glowing turquoise
 *     fanned pages & a floating tilted glowing rune crystal hovering above the open spine. */
function buildSporeGrimoire(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.20, -0.20, 0, Math.PI / 4);
  const LEATHER = 0x4b2f21, LEATHER_DK = 0x2f1c13, BRASS = 0xc99c44, PAGE = 0xe8e1ca;
  const TURQ = 0x3cf0d0, AQUA = 0xc8fff6;

  // Thick sculpted leather spine centered near grip-forward (L=0.18)
  b.addBox(0.18, 0.0, 0, 0.42, 0.068, 0.095, LEATHER_DK);
  for (let i = -2; i <= 2; i++) {
    b.addBox(0.18 + i * 0.085, -0.024, 0, 0.028, 0.042, 0.106, BRASS);
  }

  // Two angled 3D open hardcover boards fanned out at +/- 52 deg around X axis
  const openA = 0.56;
  b.addRotatedBox(0.18, 0.075, 0.155, 0.44, 0.034, 0.28, openA, 0, 0, LEATHER);
  b.addRotatedBox(0.18, 0.075, -0.155, 0.44, 0.034, 0.28, -openA, 0, 0, LEATHER);
  // Brass corner clasps on covers
  for (const sx of [-0.19, 0.19]) {
    b.addRotatedBox(0.18 + sx, 0.145, 0.26, 0.06, 0.042, 0.06, openA, 0, 0, BRASS);
    b.addRotatedBox(0.18 + sx, 0.145, -0.26, 0.06, 0.042, 0.06, -openA, 0, 0, BRASS);
  }

  // Glowing turquoise fanned 3D pages (3 stepped tiers per side)
  for (let tier = 0; tier < 3; tier++) {
    const a = openA - 0.12 - tier * 0.11;
    const zOff = 0.135 - tier * 0.012;
    const yOff = 0.095 + tier * 0.026;
    const c = tier === 2 ? TURQ : PAGE;
    const g = tier === 2 ? 1.85 : 1;
    b.addRotatedBox(0.18, yOff, zOff, 0.38 - tier * 0.02, 0.018, 0.24 - tier * 0.015, a, 0, 0, c, g);
    b.addRotatedBox(0.18, yOff, -zOff, 0.38 - tier * 0.02, 0.018, 0.24 - tier * 0.015, -a, 0, 0, c, g);
  }
  // Glowing turquoise rune script bars across the top open pages
  for (let i = -1; i <= 1; i++) {
    b.addRotatedBox(0.18 + i * 0.10, 0.16, 0.10, 0.03, 0.012, 0.12, openA - 0.34, 0, 0, AQUA, 2.2);
    b.addRotatedBox(0.18 + i * 0.10, 0.16, -0.10, 0.03, 0.012, 0.12, -(openA - 0.34), 0, 0, AQUA, 2.2);
  }

  // Floating tilted glowing rune crystal hovering above the open spine
  b.addCrystal(0.20, 0.38, 0, 0.35, 0.45, 0.28, 0.085, 0.135, 0.085, TURQ, 2.15);
  b.addCrystal(0.20, 0.38, 0, 0.35, 0.45, 0.28, 0.048, 0.075, 0.048, AQUA, 2.35);
  // Two tiny floating spore-mote cubes flanking the crystal
  b.addRotatedBox(0.32, 0.33, 0.09, 0.032, 0.032, 0.032, 0.4, 0.6, 0.2, AQUA, 2.2);
  b.addRotatedBox(0.08, 0.42, -0.09, 0.028, 0.028, 0.028, -0.3, 0.5, 0.4, TURQ, 2.1);

  return b.build();
}

/** 9. astral_codex: Ornate gold-and-indigo celestial grimoire with open illuminated pages
 *     & a floating golden 3D octagonal constellation ring hovering above it! */
function buildAstralCodex(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.20, -0.20, 0, Math.PI / 4);
  const INDIGO = 0x1d2356, ROYAL = 0x2e3b88, GOLD = 0xf2c44c, PAGE = 0xf4ecd8;
  const STAR_GOLD = 0xffe066, STAR_CYAN = 0xb8ecff;

  // Ornate indigo & gilded gold spine
  b.addBox(0.18, 0.0, 0, 0.44, 0.068, 0.10, INDIGO);
  for (let i = -2; i <= 2; i++) {
    b.addBox(0.18 + i * 0.09, -0.022, 0, 0.026, 0.044, 0.112, GOLD);
  }

  // Open ornate indigo hardcover boards with golden trim edges
  const openA = 0.54;
  b.addRotatedBox(0.18, 0.075, 0.16, 0.46, 0.034, 0.29, openA, 0, 0, INDIGO);
  b.addRotatedBox(0.18, 0.075, -0.16, 0.46, 0.034, 0.29, -openA, 0, 0, INDIGO);
  // Gilded outer trim rails
  b.addRotatedBox(0.18, 0.155, 0.29, 0.47, 0.042, 0.03, openA, 0, 0, GOLD);
  b.addRotatedBox(0.18, 0.155, -0.29, 0.47, 0.042, 0.03, -openA, 0, 0, GOLD);
  b.addRotatedBox(0.40, 0.08, 0.16, 0.032, 0.042, 0.29, openA, 0, 0, GOLD);
  b.addRotatedBox(0.40, 0.08, -0.16, 0.032, 0.042, 0.29, -openA, 0, 0, GOLD);

  // Open illuminated parchment pages
  for (let tier = 0; tier < 3; tier++) {
    const a = openA - 0.11 - tier * 0.11;
    const zOff = 0.14 - tier * 0.014;
    const yOff = 0.098 + tier * 0.025;
    b.addRotatedBox(0.18, yOff, zOff, 0.40 - tier * 0.02, 0.018, 0.24 - tier * 0.015, a, 0, 0, tier === 2 ? STAR_GOLD : PAGE, tier === 2 ? 1.75 : 1);
    b.addRotatedBox(0.18, yOff, -zOff, 0.40 - tier * 0.02, 0.018, 0.24 - tier * 0.015, -a, 0, 0, tier === 2 ? STAR_GOLD : PAGE, tier === 2 ? 1.75 : 1);
  }
  // Royal sapphire center bookmark ribbon
  b.addBox(0.42, 0.06, 0, 0.09, 0.024, 0.032, ROYAL);

  // Floating golden 3D octagonal constellation ring hovering above the open codex!
  const cx = 0.20, cy = 0.40, cz = 0;
  b.addRing(cx, cy, cz, 0.185, 0.016, 8, Math.PI / 2 - 0.36, 0.22, 0.18, STAR_GOLD, 2.1, GOLD, 1.6);
  // Central hovering celestial star crystal
  b.addCrystal(cx, cy, cz, 0.2, 0.4, 0.3, 0.052, 0.065, 0.052, STAR_CYAN, 2.35);
  // 4 blazing constellation star nodes around the octagonal ring
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.35;
    const r = rotXYZ(Math.cos(ang) * 0.185, Math.sin(ang) * 0.185, 0, Math.PI / 2 - 0.36, 0.22, 0.18);
    b.addCrystal(cx + r[0], cy + r[1], cz + r[2], 0, 0, 0, 0.028, 0.028, 0.028, STAR_CYAN, 2.3);
  }

  return b.build();
}

/** 10. prism_raillance: Heavy split twin-rail crystal jousting lance with wide handguard,
 *      twin parallel dark-steel rails & levitating cyan-prism energy cores floating down the center channel! */
function buildPrismRaillance(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const STEEL = 0x283040, SLATE = 0x62708a, LILAC = 0xe098ff, CYAN = 0x44f0ff, CORE = 0xdffcff;

  // Heavy counterweight pommel & armored grip
  b.addTaperedBlade(-0.22, 0, 0, -0.34, 0, 0, 0.088, 0, 0.088, 0, STEEL);
  b.addBox(-0.07, 0, 0, 0.30, 0.056, 0.058, STEEL);
  b.addBox(-0.14, 0, 0, 0.04, 0.072, 0.072, SLATE);

  // Wide flared armored jousting vamplate handguard
  b.addBox(0.11, 0, 0, 0.07, 0.26, 0.22, STEEL);
  b.addBox(0.18, 0, 0, 0.085, 0.22, 0.18, SLATE);
  b.addTaperedBlade(0.13, 0.12, 0, 0.24, 0.26, 0, 0.07, 0, 0.055, 0, LILAC, 1.6);
  b.addTaperedBlade(0.13, -0.12, 0, 0.24, -0.26, 0, 0.07, 0, 0.055, 0, LILAC, 1.6);
  b.addBox(0.14, 0, 0.11, 0.11, 0.06, 0.03, LILAC, 1.5);
  b.addBox(0.14, 0, -0.11, 0.11, 0.06, 0.03, LILAC, 1.5);

  // Twin parallel dark-steel accelerator rails with glowing magnetic coil bands
  b.addTaperedBlade(0.22, 0.095, 0, 1.14, 0.058, 0, 0.072, 0.022, 0.072, 0.024, STEEL);
  b.addTaperedBlade(0.22, -0.095, 0, 1.14, -0.058, 0, 0.072, 0.022, 0.072, 0.024, STEEL);
  // Sharp forward tips on both split rails
  b.addTaperedBlade(1.14, 0.058, 0, 1.26, 0.036, 0, 0.032, 0, 0.03, 0, SLATE, 1, CYAN, 2.1);
  b.addTaperedBlade(1.14, -0.058, 0, 1.26, -0.036, 0, 0.032, 0, 0.03, 0, SLATE);

  // Magnetic coil collars spaced along both rails
  for (let i = 0; i < 4; i++) {
    const x = 0.34 + i * 0.21;
    const y = 0.092 - i * 0.008;
    b.addBox(x, y, 0, 0.042, 0.078 - i * 0.008, 0.082 - i * 0.008, CYAN, 1.95);
    b.addBox(x, -y, 0, 0.042, 0.078 - i * 0.008, 0.082 - i * 0.008, CYAN, 1.95);
  }

  // 4 levitating cyan-prism energy cores floating down the open center channel!
  for (let i = 0; i < 4; i++) {
    const x = 0.36 + i * 0.20;
    const s = 0.056 - i * 0.006;
    b.addCrystal(x, 0, 0, 0.3 * i, 0.5 * i, Math.PI / 4, s * 1.15, s * 0.72, s * 0.72, i % 2 === 0 ? CYAN : CORE, 2.25);
  }
  // Blazing prism lance-tip focus crystal suspended between the twin tips
  b.addTaperedBlade(1.06, 0, 0, 1.32, 0, 0, 0.036, 0, 0.036, 0, CORE, 2.35);

  return b.build();
}

/** 11. solstice_lance: Massive gilded solar siege lance with flared winged guard,
 *      blazing white-gold central spear core & 3 floating orbiting heat-fins! */
function buildSolsticeLance(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const GOLD = 0xf2be44, BRONZE = 0x9b6820, PLUM = 0x572258, SUN = 0xffe478, WHITE = 0xfffbe6;

  // Counterweight pommel & royal wrapped grip
  b.addCrystal(-0.30, 0, 0, 0, 0, 0, 0.06, 0.052, 0.052, GOLD);
  b.addBox(-0.08, 0, 0, 0.34, 0.054, 0.056, PLUM);
  for (let i = 0; i < 4; i++) b.addBox(-0.20 + i * 0.08, 0, 0, 0.022, 0.064, 0.066, GOLD);

  // Flared winged solar guard (layered golden wings in V and W)
  b.addBox(0.14, 0, 0, 0.11, 0.16, 0.16, GOLD);
  b.addTaperedBlade(0.12, 0.06, 0, 0.28, 0.31, 0.04, 0.10, 0, 0.05, 0, GOLD, 1, SUN, 2.0);
  b.addTaperedBlade(0.12, -0.06, 0, 0.28, -0.31, -0.04, 0.10, 0, 0.05, 0, GOLD, 1, SUN, 2.0);
  b.addTaperedBlade(0.14, 0.05, -0.04, 0.24, 0.24, -0.14, 0.07, 0, 0.04, 0, BRONZE);
  b.addTaperedBlade(0.14, -0.05, 0.04, 0.24, -0.24, 0.14, 0.07, 0, 0.04, 0, BRONZE);

  // Blazing white-gold central spear core
  b.addTaperedBlade(0.18, 0, 0, 1.24, 0, 0, 0.092, 0, 0.092, 0, WHITE, 2.3);
  // 4 gilded solar armor ribs encasing the blazing core
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cy = Math.cos(a), cz = Math.sin(a);
    b.addRod(0.20, cy * 0.075, cz * 0.075, 1.02, cy * 0.024, cz * 0.024, 0.02, 0.02, k % 2 === 0 ? GOLD : BRONZE);
  }
  // Ornate gilded collar rings
  b.addRing(0.30, 0, 0, 0.105, 0.016, 8, 0, Math.PI / 2, 0, GOLD);
  b.addRing(0.76, 0, 0, 0.068, 0.013, 8, 0, Math.PI / 2, 0, SUN, 2.0);

  // 3 floating orbiting solar heat-fins at 120-degree intervals around mid-lance!
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const rad = 0.155;
    const fy = Math.cos(a) * rad, fz = Math.sin(a) * rad;
    b.addTaperedBlade(0.42, fy, fz, 0.72, fy * 0.82, fz * 0.82, 0.052, 0, 0.026, 0, GOLD, 1, SUN, 2.2);
    b.addBox(0.46, fy, fz, 0.08, 0.024, 0.024, WHITE, 2.3);
  }

  return b.build();
}

/** 12. world_breaker: Colossal twin-headed obsidian & gold warhammer with cracked glowing
 *      magma-violet core visible inside the hammerhead & heavy reinforced haft. */
function buildWorldBreaker(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const OBS = 0x181524, OBS_HI = 0x2f2842, GOLD = 0xeab940, BRONZE = 0x624a24;
  const MAGMA_VIO = 0xc844ff, MAGMA_HOT = 0xff7c38;

  // Heavy reinforced haft with banded gold grip collars & heavy octagonal pommel
  b.addBox(0.22, 0, 0, 1.12, 0.068, 0.072, OBS);
  b.addBox(-0.36, 0, 0, 0.085, 0.105, 0.105, GOLD);
  b.addCrystal(-0.42, 0, 0, 0, 0, 0, 0.036, 0.048, 0.048, MAGMA_VIO, 2.1);
  for (let i = 0; i < 5; i++) {
    b.addBox(-0.22 + i * 0.17, 0, 0, 0.04, 0.084, 0.088, i % 2 === 0 ? GOLD : BRONZE);
  }

  // Cracked glowing magma-violet core visible INSIDE the twin-headed hammerhead!
  b.addBox(0.76, 0, 0, 0.25, 0.44, 0.22, MAGMA_VIO, 2.15);
  b.addBox(0.76, 0, 0, 0.14, 0.48, 0.24, MAGMA_HOT, 2.3);

  // Split obsidian & gold armored outer cheek plates framing glowing fissures
  for (const sx of [-0.09, 0.09]) {
    for (const sy of [-0.14, 0.14]) {
      b.addBox(0.76 + sx, sy, 0.125, 0.125, 0.20, 0.065, OBS);
      b.addBox(0.76 + sx, sy, -0.125, 0.125, 0.20, 0.065, OBS);
    }
    // Gold vertical corner strapping
    b.addBox(0.76 + sx * 1.45, 0, 0, 0.042, 0.50, 0.28, GOLD);
  }
  // Colossal beveled twin impact faces (+Y and -Y)
  for (const dir of [-1, 1]) {
    b.addBox(0.76, dir * 0.275, 0, 0.34, 0.11, 0.32, OBS_HI);
    b.addBox(0.76, dir * 0.34, 0, 0.28, 0.045, 0.26, GOLD);
    // Gold impact rivets
    for (const rx of [-0.11, 0.11]) for (const rz of [-0.10, 0.10]) {
      b.addBox(0.76 + rx, dir * 0.365, rz, 0.032, 0.025, 0.032, OBS);
    }
  }
  // Crown finial spike atop the hammerhead
  b.addTaperedBlade(0.92, 0, 0, 1.12, 0, 0, 0.12, 0, 0.10, 0, GOLD, 1, MAGMA_VIO, 2.15);

  return b.build();
}

/** 13. solstice_halberd: Long golden polearm with curved solar axe-blade, top spear-tip,
 *      counter-spike & glowing sun-disc collar. */
function buildSolsticeHalberd(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const GOLD = 0xebb942, PURPLE = 0x452268, IVORY = 0xfef0be, SUN = 0xffe066, WHITE = 0xfffce0;

  // Long royal purple & gold polearm shaft
  b.addBox(0.22, 0, 0, 1.16, 0.048, 0.052, PURPLE);
  for (let i = 0; i < 6; i++) {
    b.addBox(-0.28 + i * 0.19, 0, 0, 0.032, 0.062, 0.064, GOLD);
  }
  b.addTaperedBlade(-0.36, 0, 0, -0.46, 0, 0, 0.056, 0, 0.056, 0, GOLD);

  // Glowing sun-disc collar at the junction
  b.addRing(0.74, 0, 0, 0.105, 0.016, 12, 0, 0, 0, SUN, 2.1, GOLD, 1.5);
  b.addCrystal(0.74, 0, 0, 0, 0, 0, 0.052, 0.052, 0.064, WHITE, 2.3);

  // Top faceted golden solar spear-tip
  b.addTaperedBlade(0.80, 0, 0, 1.24, 0, 0, 0.092, 0, 0.056, 0, GOLD, 1, WHITE, 2.25);
  b.addTaperedBlade(0.84, 0, 0, 1.14, 0, 0, 0.034, 0, 0.068, 0, SUN, 2.1);

  // Curved solar axe-blade sweeping generously along +Y
  b.addRotatedBox(0.72, 0.14, 0, 0.22, 0.16, 0.044, 0, 0, 0.06, GOLD);
  b.addRotatedBox(0.78, 0.26, 0, 0.28, 0.12, 0.036, 0, 0, -0.22, IVORY);
  b.addRotatedBox(0.64, 0.24, 0, 0.22, 0.10, 0.036, 0, 0, 0.34, GOLD);
  // Blazing white-gold crescent axe cutting edge
  const edgePts: Vec3[] = [
    [0.52, 0.22, 0],
    [0.62, 0.33, 0],
    [0.76, 0.37, 0],
    [0.91, 0.32, 0],
    [0.97, 0.21, 0],
  ];
  for (let i = 0; i < edgePts.length - 1; i++) {
    const p0 = edgePts[i], p1 = edgePts[i + 1];
    b.addRod(p0[0], p0[1], 0, p1[0], p1[1], 0, 0.02, 0.014, SUN, 2.15);
    b.addRod(p0[0], p0[1] + 0.014, 0, p1[0], p1[1] + 0.014, 0, 0.008, 0.008, WHITE, 2.35);
  }

  // Rear curved counter-spike (-Y)
  b.addTaperedBlade(0.74, -0.05, 0, 0.64, -0.28, 0, 0.072, 0, 0.044, 0, GOLD, 1, SUN, 2.0);

  return b.build();
}

/** 14. sky_weaver_bow: Sculpted 3D recurve greatbow with layered winged limbs,
 *      glowing cyan energy bowstring & a nocked glowing crystal arrow ready to fire! */
function buildSkyWeaverBow(): THREE.BufferGeometry {
  // Ranged grip at (+0.16, +0.14, 0); +X = aim forward, +/-Y = upper/lower bow limbs
  const b = new WeaponBuilder(0.16, 0.14, 0, Math.PI / 4);
  const IVORY = 0xdce8f6, AZURE = 0x488ee8, GOLD = 0xf0c858, CYAN = 0x48f0ff, WHITE = 0xe6ffff;

  // Sculpted 3D riser grip & forward arrow-rest wings
  b.addBox(0, 0, 0, 0.068, 0.18, 0.068, GOLD);
  b.addBox(0.03, 0, 0, 0.05, 0.12, 0.088, IVORY);
  b.addTaperedBlade(0.02, 0.06, 0.04, 0.13, 0.11, 0.08, 0.042, 0, 0.022, 0, AZURE);
  b.addTaperedBlade(0.02, -0.06, -0.04, 0.13, -0.11, -0.08, 0.042, 0, 0.022, 0, AZURE);

  // Symmetrical recurve winged limbs (+Y upper, -Y lower)
  for (const sgn of [1, -1]) {
    const pts: Vec3[] = [
      [0.01, sgn * 0.08, 0],
      [0.05, sgn * 0.24, 0],
      [-0.04, sgn * 0.42, 0],
      [-0.17, sgn * 0.56, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      b.addRod(p0[0], p0[1], 0, p1[0], p1[1], 0, 0.026 - i * 0.004, 0.028 - i * 0.004, i === 1 ? AZURE : IVORY);
    }
    // Layered 3D feather-wing blades flaring off each limb
    b.addTaperedBlade(0.05, sgn * 0.20, 0.025, 0.16, sgn * 0.34, 0.075, 0.052, 0, 0.022, 0, IVORY, 1, CYAN, 2.0);
    b.addTaperedBlade(0.05, sgn * 0.20, -0.025, 0.16, sgn * 0.34, -0.075, 0.052, 0, 0.022, 0, IVORY, 1, CYAN, 2.0);
    b.addTaperedBlade(0.0, sgn * 0.36, 0, 0.10, sgn * 0.50, 0, 0.046, 0, 0.03, 0, AZURE, 1, WHITE, 2.1);
    // Golden nock horn tips
    b.addTaperedBlade(-0.15, sgn * 0.54, 0, -0.22, sgn * 0.62, 0, 0.032, 0, 0.032, 0, GOLD);
  }

  // Glowing cyan energy bowstring drawn cleanly to the nock point
  b.addRod(-0.17, 0.56, 0, -0.27, 0, 0, 0.01, 0.01, CYAN, 2.25);
  b.addRod(-0.27, 0, 0, -0.17, -0.56, 0, 0.01, 0.01, CYAN, 2.25);

  // Nocked glowing crystal arrow ready to fire!
  b.addRod(-0.27, 0, 0, 0.34, 0, 0, 0.012, 0.012, WHITE, 2.15);
  // 3-vane cyan energy fletching
  b.addTaperedBlade(-0.26, 0.01, 0, -0.16, 0.06, 0, 0.024, 0, 0.01, 0, CYAN, 2.1);
  b.addTaperedBlade(-0.26, -0.01, 0, -0.16, -0.06, 0, 0.024, 0, 0.01, 0, CYAN, 2.1);
  b.addTaperedBlade(-0.26, 0, 0.01, -0.16, 0, 0.055, 0.024, 0, 0.01, 0, WHITE, 2.2);
  // Faceted glowing crystal arrowhead
  b.addTaperedBlade(0.30, 0, 0, 0.48, 0, 0, 0.068, 0, 0.044, 0, CYAN, 2.25);
  b.addCrystal(0.34, 0, 0, 0, 0, 0, 0.052, 0.032, 0.032, WHITE, 2.35);

  return b.build();
}

/** 15. comet_bow: Celestial star-forged greatbow with twin crescent limbs,
 *      glowing gold-indigo star-string & blazing comet-tipped arrow! */
function buildCometBow(): THREE.BufferGeometry {
  const b = new WeaponBuilder(0.16, 0.14, 0, Math.PI / 4);
  const INDIGO = 0x1d2458, GOLD = 0xf4c84c, CYAN = 0x58dcff, COMET = 0xffe066, WHITE = 0xdff8ff;

  // Ornate celestial riser & miniature astrolabe arrow-ring
  b.addBox(0, 0, 0, 0.066, 0.17, 0.066, INDIGO);
  b.addBox(0.025, 0, 0, 0.046, 0.13, 0.08, GOLD);
  b.addRing(0.06, 0, 0, 0.075, 0.012, 8, 0, Math.PI / 2, 0, GOLD, 1.5);

  // Twin crescent star-forged limbs
  for (const sgn of [1, -1]) {
    const pts: Vec3[] = [
      [0.02, sgn * 0.08, 0],
      [0.10, sgn * 0.25, 0],
      [0.02, sgn * 0.44, 0],
      [-0.16, sgn * 0.58, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      b.addRod(p0[0], p0[1], 0, p1[0], p1[1], 0, 0.028 - i * 0.004, 0.026 - i * 0.004, INDIGO);
      // Gilded outer crescent filigree edge
      b.addRod(p0[0] + 0.024, p0[1], 0, p1[0] + 0.024, p1[1], 0, 0.012, 0.016, GOLD, 1.5);
    }
    // Forked celestial crescent tip horns
    b.addTaperedBlade(-0.14, sgn * 0.56, 0, -0.25, sgn * 0.64, 0, 0.036, 0, 0.028, 0, COMET, 2.05);
    b.addTaperedBlade(0.04, sgn * 0.42, 0, 0.14, sgn * 0.52, 0, 0.038, 0, 0.026, 0, GOLD);
  }

  // Glowing gold-indigo star-string with shimmering star-beads
  b.addRod(-0.16, 0.58, 0, -0.28, 0, 0, 0.01, 0.01, COMET, 2.2);
  b.addRod(-0.28, 0, 0, -0.16, -0.58, 0, 0.01, 0.01, COMET, 2.2);
  b.addCrystal(-0.22, 0.29, 0, 0, 0, 0, 0.02, 0.02, 0.02, CYAN, 2.2);
  b.addCrystal(-0.22, -0.29, 0, 0, 0, 0, 0.02, 0.02, 0.02, CYAN, 2.2);

  // Blazing comet-tipped arrow with trailing cyan-gold comet tail
  b.addRod(-0.28, 0, 0, 0.34, 0, 0, 0.013, 0.013, CYAN, 2.2);
  b.addTaperedBlade(-0.28, 0, 0, -0.13, 0.055, 0.02, 0.026, 0, 0.012, 0, COMET, 2.2);
  b.addTaperedBlade(-0.28, 0, 0, -0.13, -0.055, -0.02, 0.026, 0, 0.012, 0, CYAN, 2.2);
  b.addTaperedBlade(0.28, 0, 0, 0.50, 0, 0, 0.082, 0, 0.054, 0, COMET, 2.25);
  b.addCrystal(0.35, 0, 0, 0.3, 0.4, 0, 0.058, 0.044, 0.044, WHITE, 2.35);

  return b.build();
}

/** 16. nova_conduit: Sculpted arcane war-staff topped by a golden cradle holding a levitating
 *      rotated 3D octahedron crystal & orbiting mini-ring. */
function buildNovaConduit(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const SLATE = 0x26344a, GOLD = 0xf0c448, EMERALD = 0x44f0c8, CORE = 0xfff6c8;

  // Sculpted arcane war-staff shaft
  b.addBox(0.14, 0, 0, 0.96, 0.05, 0.052, SLATE);
  for (let i = 0; i < 5; i++) {
    b.addBox(-0.26 + i * 0.20, 0, 0, 0.032, 0.064, 0.066, GOLD);
  }
  b.addCrystal(-0.36, 0, 0, 0, 0, 0, 0.042, 0.032, 0.032, EMERALD, 2.0);

  // Golden 4-prong arcane cradle flaring around an open crystal sanctuary
  b.addBox(0.64, 0, 0, 0.075, 0.11, 0.11, GOLD);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cy = Math.cos(a), cz = Math.sin(a);
    b.addRod(0.65, cy * 0.045, cz * 0.045, 0.80, cy * 0.145, cz * 0.145, 0.018, 0.018, GOLD);
    b.addTaperedBlade(0.80, cy * 0.145, cz * 0.145, 0.98, cy * 0.095, cz * 0.095, 0.034, 0, 0.026, 0, GOLD);
  }

  // Levitating rotated 3D octahedron crystal inside the golden cradle
  b.addCrystal(0.86, 0, 0, 0.42, 0.55, 0.32, 0.095, 0.115, 0.095, EMERALD, 2.2);
  b.addCrystal(0.86, 0, 0, 0.42, 0.55, 0.32, 0.052, 0.064, 0.052, CORE, 2.35);

  // Orbiting mini-ring tilted around the floating octahedron with 2 star-shards
  b.addRing(0.86, 0, 0, 0.155, 0.013, 10, 0.55, 0.72, 0.25, GOLD, 1.9, CORE, 2.25);
  const s1 = rotXYZ(0.155, 0, 0, 0.55, 0.72, 0.25);
  const s2 = rotXYZ(-0.155, 0, 0, 0.55, 0.72, 0.25);
  b.addCrystal(0.86 + s1[0], s1[1], s1[2], 0, 0, 0, 0.028, 0.028, 0.028, CORE, 2.3);
  b.addCrystal(0.86 + s2[0], s2[1], s2[2], 0, 0, 0, 0.028, 0.028, 0.028, EMERALD, 2.2);

  return b.build();
}

/** 17. halo_scepter: Tall royal scepter crowned by a tilted glowing golden-cyan 3D halo ring
 *      with 4 floating shard tips. */
function buildHaloScepter(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const GOLD = 0xebc65c, COBALT = 0x2c4678, CYAN = 0x6ce8ff, HALO_GOLD = 0xffe87a, WHITE = 0xf4feff;

  // Tall fluted royal scepter shaft
  b.addBox(0.18, 0, 0, 1.02, 0.044, 0.046, COBALT);
  for (let i = 0; i < 6; i++) {
    b.addBox(-0.28 + i * 0.185, 0, 0, 0.03, 0.058, 0.06, GOLD);
  }
  b.addCrystal(-0.35, 0, 0, 0, 0, 0, 0.038, 0.034, 0.034, CYAN, 2.05);

  // Flared royal calyx collar supporting a central star-core
  b.addTaperedBlade(0.64, 0, 0, 0.75, 0, 0, 0.056, 0.12, 0.056, 0.12, GOLD);
  b.addCrystal(0.88, 0, 0, 0.25, 0.35, 0, 0.058, 0.058, 0.058, WHITE, 2.35);

  // Tilted glowing golden-cyan 3D halo ring
  const hx = 0.89;
  const rx = 0.42, ry = 0.58, rz = 0.18;
  b.addRing(hx, 0, 0, 0.175, 0.017, 12, rx, ry, rz, HALO_GOLD, 2.15, CYAN, 2.2);

  // 4 floating diamond shard tips hovering radially outside the halo ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pIn = rotXYZ(ca * 0.21, sa * 0.21, 0, rx, ry, rz);
    const pOut = rotXYZ(ca * 0.31, sa * 0.31, 0, rx, ry, rz);
    b.addTaperedBlade(
      hx + pIn[0], pIn[1], pIn[2],
      hx + pOut[0], pOut[1], pOut[2],
      0.042, 0, 0.032, 0,
      i % 2 === 0 ? CYAN : HALO_GOLD, 2.25,
    );
  }

  return b.build();
}

/** 18. void_harpoon: Barbed 3-prong void tether harpoon with glowing violet core. */
function buildVoidHarpoon(): THREE.BufferGeometry {
  // `void_harpoon` has style: 'ranged', mounted at (+0.16, +0.14, 0) aiming along +X
  const b = new WeaponBuilder(0.16, 0.14, 0, Math.PI / 4);
  const SLATE = 0x243148, IRON = 0x3d526e, OBS = 0x19142c, VIO = 0xb85cff, CYAN = 0x44e8e0;

  // Rear tether-reel stock & anchor butt-ring
  b.addBox(-0.18, 0, 0, 0.42, 0.062, 0.068, SLATE);
  b.addRing(-0.41, 0, 0, 0.062, 0.015, 8, 0, 0, 0, IRON);
  // Coiled glowing violet tether spool under the stock with flared 3D side-reels
  b.addBox(-0.14, -0.055, 0, 0.14, 0.062, 0.13, OBS);
  b.addBox(-0.14, -0.055, 0.072, 0.15, 0.074, 0.018, IRON);
  b.addBox(-0.14, -0.055, -0.072, 0.15, 0.074, 0.018, IRON);
  b.addBox(-0.14, -0.055, 0, 0.095, 0.05, 0.118, VIO, 2.05);

  // Twin armored launcher yoke framing the glowing violet energy core
  b.addBox(0.14, 0.065, 0, 0.30, 0.046, 0.088, IRON);
  b.addBox(0.14, -0.065, 0, 0.30, 0.046, 0.088, IRON);
  b.addCrystal(0.14, 0, 0, 0.3, 0.4, 0, 0.098, 0.052, 0.062, VIO, 2.25);
  b.addRod(0.02, 0, 0, 0.34, 0, 0, 0.018, 0.018, CYAN, 2.15);

  // Heavy trident collar + side stabilizer fins + barbed 3-prong void harpoon head
  b.addBox(0.32, 0, 0, 0.072, 0.22, 0.11, OBS);
  b.addTaperedBlade(0.32, 0, 0.05, 0.26, 0, 0.12, 0.052, 0, 0.036, 0, SLATE);
  b.addTaperedBlade(0.32, 0, -0.05, 0.26, 0, -0.12, 0.052, 0, 0.036, 0, SLATE);
  // Central massive barbed spear prong
  b.addTaperedBlade(0.32, 0, 0, 0.78, 0, 0, 0.082, 0, 0.058, 0, IRON, 1, VIO, 2.15);
  b.addTaperedBlade(0.56, 0.03, 0, 0.46, 0.11, 0, 0.038, 0, 0.028, 0, CYAN, 2.1);
  b.addTaperedBlade(0.56, -0.03, 0, 0.46, -0.11, 0, 0.038, 0, 0.028, 0, CYAN, 2.1);
  // Two angled outer barbed harpoon prongs (+Y and -Y)
  for (const sgn of [1, -1]) {
    b.addRod(0.33, sgn * 0.08, 0, 0.45, sgn * 0.17, 0, 0.022, 0.022, SLATE);
    b.addTaperedBlade(0.44, sgn * 0.165, 0, 0.69, sgn * 0.125, 0, 0.054, 0, 0.038, 0, OBS, 1, CYAN, 2.1);
    // Backward-hooked outer barb
    b.addTaperedBlade(0.56, sgn * 0.15, 0, 0.46, sgn * 0.23, 0, 0.032, 0, 0.026, 0, VIO, 2.1);
  }

  return b.build();
}

/** 19. splitter_glaive: Twin-ended curved war-glaive with cyan-gold blades. */
function buildSplitterGlaive(): THREE.BufferGeometry {
  // `splitter_glaive` has style: 'ranged', mounted at (+0.16, +0.14, 0)
  // Grip centered at (0, 0, 0) with twin opposing curved cyan-gold blades sweeping symmetrically along +/-Y!
  const b = new WeaponBuilder(0.16, 0.14, 0, Math.PI / 4);
  const INDIGO = 0x1e2238, GOLD = 0xf0c448, CYAN = 0x4cf0ff, MOON = 0xc884ff, WHITE = 0xe6ffff;

  // Central wrapped grip & golden moon-ring knuckle guard
  b.addBox(0, 0, 0, 0.054, 0.26, 0.054, INDIGO);
  b.addBox(0, 0.09, 0, 0.068, 0.036, 0.068, GOLD);
  b.addBox(0, -0.09, 0, 0.068, 0.036, 0.068, GOLD);
  b.addRing(0.03, 0, 0, 0.115, 0.015, 10, 0, 0.35, 0, GOLD, 1.5, MOON, 2.0);
  b.addCrystal(0.03, 0, 0, 0, 0, 0, 0.038, 0.044, 0.044, CYAN, 2.25);

  // Symmetrical twin-ended curved war-glaive blades (S-curve opposing sweep!)
  for (const sgn of [1, -1]) {
    const pts: [number, number, number, number][] = [
      [0.01 * sgn, 0.12 * sgn, 0.092, 0.048],
      [0.09 * sgn, 0.28 * sgn, 0.112, 0.044],
      [0.04 * sgn, 0.46 * sgn, 0.094, 0.038],
      [-0.12 * sgn, 0.59 * sgn, 0, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      b.addTaperedBlade(p0[0], p0[1], 0, p1[0], p1[1], 0, p0[2], p1[2], p0[3], p1[3], i === 0 ? GOLD : INDIGO);
      // Blazing cyan-gold outer curved cutting edge
      const ox = 0.052 * sgn;
      b.addRod(p0[0] + ox, p0[1], 0, p1[0] + ox * (i === 2 ? 0.2 : 1), p1[1], 0, 0.016, 0.013, CYAN, 2.2);
      if (i < 2) {
        b.addRod(p0[0] + ox * 1.15, p0[1], 0, p1[0] + ox * 1.15, p1[1], 0, 0.007, 0.007, WHITE, 2.35);
      }
      // Gold spine inlay on inner curve
      b.addRod(p0[0] - 0.03 * sgn, p0[1], 0, p1[0] - 0.02 * sgn, p1[1], 0, 0.012, 0.018, GOLD);
    }
    // Inner crescent spur
    b.addTaperedBlade(-0.02 * sgn, 0.24 * sgn, 0, -0.11 * sgn, 0.18 * sgn, 0, 0.044, 0, 0.03, 0, MOON, 2.05);
  }

  return b.build();
}

function buildTempestHalberd(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4);
  const INDIGO = 0x111a30, SILVER = 0x8fa6c8, CYAN = 0x38d8ff, GOLD = 0xf0c248, ICE_CYAN = 0x9aefff;
  // Storm-obsidian polearm shaft with metallic collars & controlled cyan lightning bands (<= 1.65 HDR)
  b.addBox(0.24, 0, 0, 1.24, 0.048, 0.052, INDIGO);
  for (let i = 0; i < 5; i++) b.addBox(-0.26 + i * 0.22, 0, 0, 0.036, 0.066, 0.066, i % 2 === 0 ? SILVER : CYAN, i % 2 === 0 ? 1 : 1.45);
  b.addTaperedBlade(-0.38, 0, 0, -0.5, 0, 0, 0.058, 0, 0.058, 0, SILVER);
  // Floating twin-axis Vajra storm-coil ring + central levitating storm crystal
  b.addRing(0.76, 0, 0, 0.135, 0.018, 10, 0.35, 0.25, 0, CYAN, 1.52, GOLD, 1.42);
  b.addCrystal(0.76, 0, 0, 0, 0, 0, 0.062, 0.062, 0.072, ICE_CYAN, 1.60);
  // Twin forked lightning halberd prongs sweeping forward & outward with crisp dark metal & cyan runes
  for (const sgn of [-1, 1] as const) {
    b.addRotatedBox(0.84, 0.11 * sgn, 0, 0.24, 0.07, 0.038, 0, 0, -0.32 * sgn, SILVER);
    b.addTaperedBlade(0.88, 0.14 * sgn, 0, 1.32, 0.065 * sgn, 0, 0.068, 0, 0.044, 0, INDIGO, 1, CYAN, 1.58);
    b.addRod(0.82, 0.08 * sgn, 0, 1.24, 0.055 * sgn, 0, 0.015, 0.012, GOLD, 1.48);
    b.addTaperedBlade(0.72, 0.18 * sgn, 0, 0.56, 0.28 * sgn, 0, 0.052, 0, 0.036, 0, CYAN, 1.45);
  }
  // Central crackling plasma spear needle between the twin prongs (capped <= 1.65)
  b.addTaperedBlade(0.82, 0, 0, 1.42, 0, 0, 0.042, 0, 0.042, 0, ICE_CYAN, 1.62);
  return b.build();
}

// ---- Registry & Public API -------------------------------------------------------------------

interface SculptedWeaponEntry {
  glow: WeaponGlow;
  build: () => THREE.BufferGeometry;
}

const REGISTRY: Record<string, SculptedWeaponEntry> = {
  eclipse_cleaver:  { glow: { color: 0xff5ce0, strength: 1.0  }, build: buildEclipseCleaver },
  ashen_katana:     { glow: { color: 0xff6a1a, strength: 0.9  }, build: buildAshenKatana },
  veil_odachi:      { glow: { color: 0xc884ff, strength: 0.95 }, build: buildVeilOdachi },
  hollow_scythe:    { glow: { color: 0x3ef2e0, strength: 0.95 }, build: buildHollowScythe },
  seam_reaper:      { glow: { color: 0xff2e7a, strength: 1.0  }, build: buildSeamReaper },
  thorn_fangs:      { glow: { color: 0x3dff72, strength: 0.9  }, build: buildThornFangs },
  eclipse_fangs:    { glow: { color: 0xd938ff, strength: 0.95 }, build: buildEclipseFangs },
  spore_grimoire:   { glow: { color: 0x3cf0d0, strength: 0.95 }, build: buildSporeGrimoire },
  astral_codex:     { glow: { color: 0xffe066, strength: 1.0  }, build: buildAstralCodex },
  prism_raillance:  { glow: { color: 0x44f0ff, strength: 1.0  }, build: buildPrismRaillance },
  solstice_lance:   { glow: { color: 0xffdf70, strength: 1.0  }, build: buildSolsticeLance },
  world_breaker:    { glow: { color: 0xc844ff, strength: 1.0  }, build: buildWorldBreaker },
  solstice_halberd: { glow: { color: 0xffe066, strength: 0.95 }, build: buildSolsticeHalberd },
  sky_weaver_bow:   { glow: { color: 0x48f0ff, strength: 1.0  }, build: buildSkyWeaverBow },
  comet_bow:        { glow: { color: 0xffd25a, strength: 1.0  }, build: buildCometBow },
  nova_conduit:     { glow: { color: 0x4ae6b8, strength: 1.0  }, build: buildNovaConduit },
  halo_scepter:     { glow: { color: 0x6ce8ff, strength: 1.0  }, build: buildHaloScepter },
  void_harpoon:     { glow: { color: 0xb85cff, strength: 0.95 }, build: buildVoidHarpoon },
  splitter_glaive:  { glow: { color: 0x4cf0ff, strength: 0.95 }, build: buildSplitterGlaive },
  tempest_halberd:  { glow: { color: 0x38d8ff, strength: 0.85 }, build: buildTempestHalberd },
};

export const SCULPTED_WEAPON_KEYS: readonly string[] = Object.freeze(Object.keys(REGISTRY));

export function hasSculptedWeapon(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(REGISTRY, key);
}

export function weaponGlow(key: string): { color: number; strength: number } | null {
  const entry = Object.prototype.hasOwnProperty.call(REGISTRY, key) ? REGISTRY[key] : undefined;
  return entry ? { color: entry.glow.color, strength: entry.glow.strength } : null;
}

export function buildSculptedWeapon(key: string): THREE.BufferGeometry | null {
  const entry = Object.prototype.hasOwnProperty.call(REGISTRY, key) ? REGISTRY[key] : undefined;
  return entry ? entry.build() : null;
}
