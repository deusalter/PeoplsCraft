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

interface RimShadingConfig {
  rimColor: number;
  rimStrength?: number;
  maxHdr?: number;
}

// Normalized directional key light for baked sculpted metallic/obsidian vertex shading
const KEY_LX = 0.415227;
const KEY_LY = 0.711818;
const KEY_LZ = 0.563523;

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
    private readonly rimShading?: RimShadingConfig,
  ) {
    this.cosA = Math.cos(angleZ);
    this.sinA = Math.sin(angleZ);
  }

  private shadeVertexColor(
    fnx: number, fny: number, fnz: number,
    color: number, glow: number, shade: number,
  ): [number, number, number] {
    const br = ((color >> 16) & 255) / 255;
    const bg = ((color >> 8) & 255) / 255;
    const bb = (color & 255) / 255;
    if (!this.rimShading) {
      const mul = glow > 1 ? glow : shade;
      return [br * mul, bg * mul, bb * mul];
    }
    const maxHdr = this.rimShading.maxHdr ?? 2.2;
    if (glow > 1) {
      const mul = Math.min(maxHdr, glow);
      return [
        Math.min(maxHdr, br * mul),
        Math.min(maxHdr, bg * mul),
        Math.min(maxHdr, bb * mul),
      ];
    }
    // Baked directional key + hemisphere fill + grazing Fresnel rim highlight
    const key = Math.max(0, fnx * KEY_LX + fny * KEY_LY + fnz * KEY_LZ);
    const hemi = 0.5 + 0.5 * fny;
    const lit = shade * (0.56 + 0.36 * key + 0.14 * hemi);
    const rimStr = this.rimShading.rimStrength ?? 0.18;
    const grazing = Math.pow(Math.max(0, 1 - Math.abs(fnz)), 1.85) * rimStr;
    const rc = this.rimShading.rimColor;
    const rr = ((rc >> 16) & 255) / 255;
    const rg = ((rc >> 8) & 255) / 255;
    const rb = (rc & 255) / 255;
    return [
      Math.min(1.24, br * lit + rr * grazing),
      Math.min(1.24, bg * lit + rg * grazing),
      Math.min(1.24, bb * lit + rb * grazing),
    ];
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
    const [r, g, bl] = this.shadeVertexColor(fnx, fny, fnz, color, glow, shade);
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
    const [r, g, bl] = this.shadeVertexColor(fnx, fny, fnz, color, glow, shade);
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

  /**
   * Multi-ring faceted lofted polygonal tube (6-sided / 8-sided fluted shafts, beveled octagonal
   * anvil heads, sculpted recurve bow limbs, tapered pommels & collars).
   */
  addLoftedTube(
    rings: { x: number; y: number; z: number; ru: number; rv: number; color?: number; glow?: number; twist?: number }[],
    sides: number,
    defaultColor: number,
    defaultGlow = 1,
    capStart = true,
    capEnd = true,
  ): void {
    const n = rings.length;
    if (n < 2) return;
    const s = Math.max(4, Math.round(sides));
    const ringVerts: Vec3[][] = [];

    for (let i = 0; i < n; i++) {
      const r = rings[i];
      let tx: number, ty: number, tz: number;
      if (i === 0) {
        tx = rings[1].x - r.x; ty = rings[1].y - r.y; tz = rings[1].z - r.z;
      } else if (i === n - 1) {
        tx = r.x - rings[n - 2].x; ty = r.y - rings[n - 2].y; tz = r.z - rings[n - 2].z;
      } else {
        const ax = r.x - rings[i - 1].x, ay = r.y - rings[i - 1].y, az = r.z - rings[i - 1].z;
        const al = Math.hypot(ax, ay, az) || 1;
        const bx = rings[i + 1].x - r.x, by = rings[i + 1].y - r.y, bz = rings[i + 1].z - r.z;
        const bl = Math.hypot(bx, by, bz) || 1;
        tx = ax / al + bx / bl; ty = ay / al + by / bl; tz = az / al + bz / bl;
        if (Math.hypot(tx, ty, tz) < 1e-5) { tx = bx; ty = by; tz = bz; }
      }
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;

      // Orthogonal basis (T, U, V) with T x U = V
      let ux = -ty, uy = tx, uz = 0;
      const ul = Math.hypot(ux, uy, uz);
      if (ul < 1e-5) { ux = 0; uy = 1; uz = 0; } else { ux /= ul; uy /= ul; }
      let vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
      const vl = Math.hypot(vx, vy, vz);
      if (vl < 1e-5) { vx = 0; vy = 0; vz = 1; } else { vx /= vl; vy /= vl; vz /= vl; }
      ux = vy * tz - vz * ty; uy = vz * tx - vx * tz; uz = vx * ty - vy * tx;

      const verts: Vec3[] = [];
      const twist = r.twist ?? Math.PI / s;
      for (let k = 0; k < s; k++) {
        const a = (k / s) * Math.PI * 2 + twist;
        const ca = Math.cos(a) * r.ru;
        const sa = Math.sin(a) * r.rv;
        verts.push([
          r.x + ux * ca + vx * sa,
          r.y + uy * ca + vy * sa,
          r.z + uz * ca + vz * sa,
        ]);
      }
      ringVerts.push(verts);
    }

    for (let i = 0; i < n - 1; i++) {
      const r0 = rings[i], r1 = rings[i + 1];
      const v0 = ringVerts[i], v1 = ringVerts[i + 1];
      const c = r0.color ?? defaultColor;
      const g = r0.glow ?? defaultGlow;
      const p0Zero = r0.ru < 1e-5 && r0.rv < 1e-5;
      const p1Zero = r1.ru < 1e-5 && r1.rv < 1e-5;
      for (let k = 0; k < s; k++) {
        const kn = (k + 1) % s;
        const shade = 0.90 + 0.14 * (0.5 + 0.5 * Math.cos((k / s) * Math.PI * 2));
        if (p0Zero && !p1Zero) {
          this.pushTri([r0.x, r0.y, r0.z], v1[kn], v1[k], c, g, shade);
        } else if (p1Zero && !p0Zero) {
          this.pushTri(v0[k], v0[kn], [r1.x, r1.y, r1.z], c, g, shade);
        } else if (!p0Zero && !p1Zero) {
          this.pushQuad(v0[k], v0[kn], v1[kn], v1[k], c, g, shade);
        }
      }
    }

    if (capStart && (rings[0].ru > 1e-5 || rings[0].rv > 1e-5)) {
      const c0: Vec3 = [rings[0].x, rings[0].y, rings[0].z];
      const v0 = ringVerts[0];
      const c = rings[0].color ?? defaultColor;
      const g = rings[0].glow ?? defaultGlow;
      for (let k = 0; k < s; k++) {
        this.pushTri(c0, v0[(k + 1) % s], v0[k], c, g, 0.88);
      }
    }
    if (capEnd && (rings[n - 1].ru > 1e-5 || rings[n - 1].rv > 1e-5)) {
      const last = rings[n - 1];
      const c1: Vec3 = [last.x, last.y, last.z];
      const v1 = ringVerts[n - 1];
      const c = last.color ?? defaultColor;
      const g = last.glow ?? defaultGlow;
      for (let k = 0; k < s; k++) {
        this.pushTri(c1, v1[k], v1[(k + 1) % s], c, g, 1.03);
      }
    }
  }

  /**
   * Continuous diamond-beveled curved 3D blade lofted along a spline of [x, y, z, width, thickness].
   * Eliminates inter-segment seams and optionally adds a crisp HDR razor edge on the +up or -up side.
   */
  addSweptBlade(
    pts: [number, number, number, number, number][],
    color: number,
    glow = 1,
    edge?: { color: number; glow: number; side?: 1 | -1; widthScale?: number },
  ): void {
    const n = pts.length;
    if (n < 2) return;
    const frames: {
      p: Vec3; u: Vec3; s: Vec3; w: number; t: number;
      top: Vec3; bot: Vec3; frt: Vec3; bck: Vec3;
    }[] = [];

    for (let i = 0; i < n; i++) {
      const [x, y, z, w, t] = pts[i];
      let tx: number, ty: number, tz: number;
      if (i === 0) {
        tx = pts[1][0] - x; ty = pts[1][1] - y; tz = pts[1][2] - z;
      } else if (i === n - 1) {
        tx = x - pts[n - 2][0]; ty = y - pts[n - 2][1]; tz = z - pts[n - 2][2];
      } else {
        const ax = x - pts[i - 1][0], ay = y - pts[i - 1][1], az = z - pts[i - 1][2];
        const al = Math.hypot(ax, ay, az) || 1;
        const bx = pts[i + 1][0] - x, by = pts[i + 1][1] - y, bz = pts[i + 1][2] - z;
        const bl = Math.hypot(bx, by, bz) || 1;
        tx = ax / al + bx / bl; ty = ay / al + by / bl; tz = az / al + bz / bl;
        if (Math.hypot(tx, ty, tz) < 1e-5) { tx = bx; ty = by; tz = bz; }
      }
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;

      let ux = -ty, uy = tx, uz = 0;
      const ul = Math.hypot(ux, uy, uz);
      if (ul < 1e-5) { ux = 0; uy = 1; uz = 0; } else { ux /= ul; uy /= ul; }
      let sx = ty * uz - tz * uy, sy = tz * ux - tx * uz, sz = tx * uy - ty * ux;
      const sl = Math.hypot(sx, sy, sz);
      if (sl < 1e-5) { sx = 0; sy = 0; sz = 1; } else { sx /= sl; sy /= sl; sz /= sl; }
      ux = sy * tz - sz * ty; uy = sz * tx - sx * tz; uz = sx * ty - sy * tx;

      const hw = w * 0.5, ht = t * 0.5;
      frames.push({
        p: [x, y, z], u: [ux, uy, uz], s: [sx, sy, sz], w, t,
        top: [x + ux * hw, y + uy * hw, z + uz * hw],
        bot: [x - ux * hw, y - uy * hw, z - uz * hw],
        frt: [x + sx * ht, y + sy * ht, z + sz * ht],
        bck: [x - sx * ht, y - sy * ht, z - sz * ht],
      });
    }

    for (let i = 0; i < n - 1; i++) {
      const a = frames[i], b = frames[i + 1];
      const aPt = a.w < 1e-5 && a.t < 1e-5;
      const bPt = b.w < 1e-5 && b.t < 1e-5;
      if (bPt && !aPt) {
        this.pushTri(a.top, a.frt, b.p, color, glow, 1.05);
        this.pushTri(a.frt, a.bot, b.p, color, glow, 0.94);
        this.pushTri(a.bot, a.bck, b.p, color, glow, 0.88);
        this.pushTri(a.bck, a.top, b.p, color, glow, 0.99);
      } else if (aPt && !bPt) {
        this.pushTri(a.p, b.frt, b.top, color, glow, 1.05);
        this.pushTri(a.p, b.bot, b.frt, color, glow, 0.94);
        this.pushTri(a.p, b.bck, b.bot, color, glow, 0.88);
        this.pushTri(a.p, b.top, b.bck, color, glow, 0.99);
      } else if (!aPt && !bPt) {
        this.pushQuad(a.top, a.frt, b.frt, b.top, color, glow, 1.05);
        this.pushQuad(a.frt, a.bot, b.bot, b.frt, color, glow, 0.94);
        this.pushQuad(a.bot, a.bck, b.bck, b.bot, color, glow, 0.88);
        this.pushQuad(a.bck, a.top, b.top, b.bck, color, glow, 0.99);
      }
    }

    const f0 = frames[0], fN = frames[n - 1];
    if (f0.w > 1e-5 && f0.t > 1e-5) this.pushQuad(f0.top, f0.bck, f0.bot, f0.frt, color, glow, 0.88);
    if (fN.w > 1e-5 && fN.t > 1e-5) this.pushQuad(fN.top, fN.frt, fN.bot, fN.bck, color, glow, 1.02);

    if (edge) {
      const side = edge.side ?? 1;
      const ws = edge.widthScale ?? 0.24;
      const edgeNodes = frames.map((f) => {
        const pt = f.w < 1e-5 && f.t < 1e-5;
        if (pt) return { pt: true, crest: f.p, frt: f.p, bck: f.p };
        const base = side > 0 ? f.top : f.bot;
        const eh = Math.max(0.013, f.w * 0.5 * ws);
        const et = Math.max(0.007, f.t * 0.5 * 0.36);
        const crest: Vec3 = [base[0] + f.u[0] * side * eh, base[1] + f.u[1] * side * eh, base[2] + f.u[2] * side * eh];
        const frt: Vec3 = [base[0] + f.s[0] * et, base[1] + f.s[1] * et, base[2] + f.s[2] * et];
        const bck: Vec3 = [base[0] - f.s[0] * et, base[1] - f.s[1] * et, base[2] - f.s[2] * et];
        return { pt: false, crest, frt, bck };
      });
      for (let i = 0; i < n - 1; i++) {
        const e0 = edgeNodes[i], e1 = edgeNodes[i + 1];
        if (e1.pt && !e0.pt) {
          if (side > 0) {
            this.pushTri(e0.crest, e0.frt, e1.crest, edge.color, edge.glow, 1.0);
            this.pushTri(e0.bck, e0.crest, e1.crest, edge.color, edge.glow, 1.0);
            this.pushTri(e0.frt, e0.bck, e1.crest, edge.color, edge.glow, 1.0);
          } else {
            this.pushTri(e0.frt, e0.crest, e1.crest, edge.color, edge.glow, 1.0);
            this.pushTri(e0.crest, e0.bck, e1.crest, edge.color, edge.glow, 1.0);
            this.pushTri(e0.bck, e0.frt, e1.crest, edge.color, edge.glow, 1.0);
          }
        } else if (!e0.pt && !e1.pt) {
          if (side > 0) {
            this.pushQuad(e0.crest, e0.frt, e1.frt, e1.crest, edge.color, edge.glow, 1.0);
            this.pushQuad(e0.bck, e0.crest, e1.crest, e1.bck, edge.color, edge.glow, 1.0);
            this.pushQuad(e0.frt, e0.bck, e1.bck, e1.frt, edge.color, edge.glow, 1.0);
          } else {
            this.pushQuad(e0.frt, e0.crest, e1.crest, e1.frt, edge.color, edge.glow, 1.0);
            this.pushQuad(e0.crest, e0.bck, e1.bck, e1.crest, edge.color, edge.glow, 1.0);
            this.pushQuad(e0.bck, e0.frt, e1.frt, e1.bck, edge.color, edge.glow, 1.0);
          }
        }
      }
    }
  }

  /**
   * Sculpted multi-sided beveled torus ring (e.g., 6-sided polygonal tube) lying in its local XY plane,
   * then rotated by (rx, ry, rz) around (cx, cy, cz). Zero blocky quads — true faceted gothic/astral rings.
   */
  addBeveledRing(
    cx: number, cy: number, cz: number,
    radius: number, tubeR: number, tubeZ: number,
    ringSegs: number, tubeSides: number,
    rx: number, ry: number, rz: number,
    color: number, glow = 1,
    altColor?: number, altGlow?: number,
  ): void {
    const n = Math.max(6, Math.round(ringSegs));
    const s = Math.max(4, Math.round(tubeSides));
    const rings: Vec3[][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const pts: Vec3[] = [];
      for (let k = 0; k < s; k++) {
        const phi = (k / s) * Math.PI * 2;
        const dr = Math.cos(phi) * tubeR;
        const dz = Math.sin(phi) * tubeZ;
        const lx = ca * (radius + dr);
        const ly = sa * (radius + dr);
        const r = rotXYZ(lx, ly, dz, rx, ry, rz);
        pts.push([cx + r[0], cy + r[1], cz + r[2]]);
      }
      rings.push(pts);
    }
    for (let i = 0; i < n; i++) {
      const inx = (i + 1) % n;
      const c = altColor !== undefined && (i & 1) === 1 ? altColor : color;
      const g = altGlow !== undefined && (i & 1) === 1 ? altGlow : glow;
      for (let k = 0; k < s; k++) {
        const kn = (k + 1) % s;
        const shade = 0.88 + 0.16 * (0.5 + 0.5 * Math.sin((k / s) * Math.PI * 2));
        this.pushQuad(rings[i][k], rings[inx][k], rings[inx][kn], rings[i][kn], c, g, shade);
      }
    }
  }

  /**
   * Sculpted faceted 3D sphere centered at (cx, cy, cz) with exact outward normals (ideal for dark-core
   * black-hole singularity orbs and reliquary cores).
   */
  addFacetedSphere(
    cx: number, cy: number, cz: number,
    radius: number, lonSegs: number, latSegs: number,
    color: number, glow = 1,
  ): void {
    const lon = Math.max(6, Math.round(lonSegs));
    const lat = Math.max(4, Math.round(latSegs));
    const north: Vec3 = [cx, cy + radius, cz];
    const south: Vec3 = [cx, cy - radius, cz];
    const grid: Vec3[][] = [];
    for (let j = 1; j < lat; j++) {
      const theta = (j / lat) * Math.PI;
      const st = Math.sin(theta), ct = Math.cos(theta);
      const row: Vec3[] = [];
      for (let i = 0; i < lon; i++) {
        const phi = (i / lon) * Math.PI * 2;
        row.push([cx + radius * st * Math.cos(phi), cy + radius * ct, cz + radius * st * Math.sin(phi)]);
      }
      grid.push(row);
    }
    // North pole cap
    for (let i = 0; i < lon; i++) {
      const inx = (i + 1) % lon;
      this.pushTri(north, grid[0][inx], grid[0][i], color, glow, 1.04);
    }
    // Middle bands
    for (let j = 0; j < grid.length - 1; j++) {
      const shade = 0.88 + 0.14 * (1 - j / Math.max(1, grid.length - 1));
      for (let i = 0; i < lon; i++) {
        const inx = (i + 1) % lon;
        this.pushQuad(grid[j][i], grid[j][inx], grid[j + 1][inx], grid[j + 1][i], color, glow, shade);
      }
    }
    // South pole cap
    const last = grid[grid.length - 1];
    for (let i = 0; i < lon; i++) {
      const inx = (i + 1) % lon;
      this.pushTri(last[i], last[inx], south, color, glow, 0.86);
    }
  }

  /**
   * Sculpted 8-point concave-fuller battle-chipped Gothic greatsword blade along +X from x0 to x1,
   * featuring asymmetrical edge notches, pale-silver cutting bevels, and a recessed obsidian central fuller.
   */
  addChippedGothicBlade(
    x0: number, x1: number,
    baseWidth: number, baseThick: number,
    segs: number,
    edgeColor: number, bevelColor: number, fullerColor: number,
  ): void {
    const n = Math.max(10, Math.round(segs));
    const rings: Vec3[][] = [];
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const x = x0 + (x1 - x0) * u;
      const prof = u < 0.14
        ? 0.86 + (u / 0.14) * 0.18
        : u < 0.76
          ? 1.04 - ((u - 0.14) / 0.62) * 0.30
          : Math.pow(Math.max(0, 1 - (u - 0.76) / 0.24), 0.72) * 0.74;

      // Authentic battle-chipped asymmetrical edge notches carved into upper (+Y) and lower (-Y) cutting flanks
      const chipU = (Math.abs(u - 0.27) < 0.036 ? 0.30 : 0)
        + (Math.abs(u - 0.55) < 0.029 ? 0.25 : 0)
        + (Math.abs(u - 0.72) < 0.022 ? 0.19 : 0);
      const chipL = (Math.abs(u - 0.40) < 0.034 ? 0.28 : 0)
        + (Math.abs(u - 0.64) < 0.026 ? 0.22 : 0);

      const hwU = Math.max(0.008, baseWidth * 0.5 * prof * (1 - chipU));
      const hwL = Math.max(0.008, baseWidth * 0.5 * prof * (1 - chipL));
      const rY = Math.max(0.005, baseWidth * 0.23 * prof);
      const th = Math.max(0.006, baseThick * 0.5 * Math.pow(1 - u * 0.80, 0.62));
      const fuller = th * 0.64; // Recessed concave obsidian fuller groove

      rings.push([
        [x, hwU, 0],         // 0: +Y chipped pale-silver edge
        [x, rY, th],         // 1: +Y/+Z beveled fuller ridge
        [x, 0, fuller],      // 2: +Z recessed central obsidian fuller
        [x, -rY, th],        // 3: -Y/+Z beveled fuller ridge
        [x, -hwL, 0],        // 4: -Y chipped pale-silver edge
        [x, -rY, -th],       // 5: -Y/-Z dark beveled ridge
        [x, 0, -fuller],     // 6: -Z recessed central obsidian fuller
        [x, rY, -th],        // 7: +Y/-Z beveled fuller ridge
      ]);
    }
    const stripColors = [
      edgeColor, bevelColor, fullerColor, edgeColor,
      edgeColor, fullerColor, fullerColor, bevelColor,
    ];
    const stripShades = [1.06, 0.96, 0.86, 0.94, 0.92, 0.84, 0.82, 0.98];

    for (let i = 0; i < n - 1; i++) {
      const a = rings[i], b = rings[i + 1];
      for (let k = 0; k < 8; k++) {
        const kn = (k + 1) % 8;
        this.pushQuad(a[k], a[kn], b[kn], b[k], stripColors[k], 1, stripShades[k]);
      }
    }
    // Executioner pointed tip
    const last = rings[n - 1];
    const tip: Vec3 = [x1, 0, 0];
    for (let k = 0; k < 8; k++) {
      const kn = (k + 1) % 8;
      this.pushTri(last[k], last[kn], tip, stripColors[k], 1, stripShades[k]);
    }
    // Base cap at ricasso
    const first = rings[0];
    const c0: Vec3 = [x0, 0, 0];
    for (let k = 0; k < 8; k++) {
      const kn = (k + 1) % 8;
      this.pushTri(c0, first[kn], first[k], fullerColor, 1, 0.86);
    }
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

// ---- 6 Mythic Endgame Boss Signature Weapons (21-26) ----------------------------------------

/** 21. glacial_halberd (Naga-Sita's Glacial Halberd-Scythe):
 *      Fluted frost-silver polearm shaft, sweeping curved crystalline scythe-halberd crescent blade,
 *      apex ice spearhead, reverse glacial war-pick spike, spinning snowflake guard ring,
 *      and diamond-cyan HDR edge (<= 2.2). */
function buildGlacialHalberd(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4, { rimColor: 0x70e8ff, rimStrength: 0.20, maxHdr: 2.2 });
  const SLATE = 0x1a2a3e, STEEL = 0x456688, SILVER = 0xa8c6e0, ICE = 0xcceeff;
  const CYAN = 0x52f2ff, CORE = 0xdcfcff;

  // Fluted 6-sided frost-silver & glacier-slate polearm shaft with flared collar rings
  b.addLoftedTube([
    { x: -0.50, y: 0, z: 0, ru: 0, rv: 0, color: ICE },
    { x: -0.36, y: 0, z: 0, ru: 0.036, rv: 0.036, color: SILVER },
    { x: -0.32, y: 0, z: 0, ru: 0.025, rv: 0.026, color: SLATE },
    { x: -0.10, y: 0, z: 0, ru: 0.026, rv: 0.028, color: STEEL },
    { x: 0.16, y: 0, z: 0, ru: 0.025, rv: 0.027, color: SILVER },
    { x: 0.44, y: 0, z: 0, ru: 0.027, rv: 0.029, color: STEEL },
    { x: 0.68, y: 0, z: 0, ru: 0.034, rv: 0.036, color: SILVER },
    { x: 0.84, y: 0, z: 0, ru: 0.044, rv: 0.046, color: SLATE },
  ], 6, STEEL, 1, false, true);

  // Fluted frost-silver grip collar bands along the shaft
  for (let i = 0; i < 5; i++) {
    const cx = -0.26 + i * 0.22;
    b.addLoftedTube([
      { x: cx - 0.018, y: 0, z: 0, ru: 0.033, rv: 0.035, color: SILVER },
      { x: cx, y: 0, z: 0, ru: 0.040, rv: 0.042, color: i === 2 ? CYAN : ICE, glow: i === 2 ? 1.85 : 1 },
      { x: cx + 0.018, y: 0, z: 0, ru: 0.033, rv: 0.035, color: SILVER },
    ], 6, SILVER);
  }

  // Spinning 6-spoke crystalline snowflake guard ring tilted around the neck socket
  const sx = 0.74;
  const sRx = 0.42, sRy = Math.PI / 2 - 0.36, sRz = 0.22;
  b.addRing(sx, 0, 0, 0.125, 0.014, 12, sRx, sRy, sRz, SILVER, 1, CYAN, 2.05);
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const p0 = rotXYZ(ca * 0.045, sa * 0.045, 0, sRx, sRy, sRz);
    const p1 = rotXYZ(ca * 0.175, sa * 0.175, 0, sRx, sRy, sRz);
    b.addTaperedBlade(
      sx + p0[0], p0[1], p0[2],
      sx + p1[0], p1[1], p1[2],
      0.026, 0, 0.020, 0,
      k % 2 === 0 ? ICE : CYAN, k % 2 === 0 ? 1 : 2.05,
    );
  }
  b.addCrystal(sx, 0, 0, 0.25, 0.35, 0, 0.048, 0.056, 0.068, CORE, 2.16);

  // Apex faceted crystalline ice spearhead projecting forward along +X
  b.addSweptBlade([
    [0.80, 0, 0, 0.095, 0.064],
    [0.98, 0, 0, 0.082, 0.054],
    [1.14, 0, 0, 0.048, 0.034],
    [1.30, 0, 0, 0, 0],
  ], ICE, 1, { color: CYAN, glow: 2.12, side: 1, widthScale: 0.26 });
  b.addTaperedBlade(0.84, 0, 0, 1.24, 0, 0, 0.032, 0, 0.072, 0, CORE, 2.15);
  // Frosted silver side-flanges framing the spearhead base
  b.addTaperedBlade(0.82, 0, 0.035, 0.96, 0, 0.105, 0.042, 0, 0.026, 0, STEEL);
  b.addTaperedBlade(0.82, 0, -0.035, 0.96, 0, -0.105, 0.042, 0, 0.026, 0, STEEL);

  // Sweeping curved crystalline scythe-halberd crescent blade (+Y arc sweeping back)
  b.addSweptBlade([
    [0.84, 0.05, 0, 0.105, 0.058],
    [0.87, 0.20, 0, 0.125, 0.054],
    [0.79, 0.37, 0, 0.115, 0.046],
    [0.62, 0.49, 0, 0.090, 0.038],
    [0.44, 0.48, 0, 0.055, 0.026],
    [0.31, 0.40, 0, 0, 0],
  ], STEEL, 1, { color: CYAN, glow: 2.14, side: 1, widthScale: 0.30 });
  // Pure diamond-cyan inner filament & crystalline dorsal glacier spurs along the crescent
  const innerArc: Vec3[] = [
    [0.79, 0.14, 0], [0.77, 0.28, 0], [0.66, 0.40, 0], [0.50, 0.44, 0], [0.37, 0.40, 0],
  ];
  for (let i = 0; i < innerArc.length - 1; i++) {
    const a = innerArc[i], c = innerArc[i + 1];
    b.addRod(a[0], a[1], 0, c[0], c[1], 0, 0.008, 0.011, CORE, 2.18);
  }
  b.addTaperedBlade(0.89, 0.22, 0, 1.00, 0.29, 0, 0.046, 0, 0.032, 0, ICE, 1, CYAN, 2.05);
  b.addTaperedBlade(0.80, 0.40, 0, 0.89, 0.50, 0, 0.042, 0, 0.028, 0, SILVER, 1, CYAN, 2.05);
  b.addTaperedBlade(0.62, 0.51, 0, 0.65, 0.60, 0, 0.036, 0, 0.024, 0, ICE, 1, CORE, 2.12);

  // Reverse glacial war-pick beak (-Y)
  b.addSweptBlade([
    [0.78, -0.04, 0, 0.088, 0.052],
    [0.72, -0.17, 0, 0.068, 0.042],
    [0.62, -0.27, 0, 0.038, 0.028],
    [0.50, -0.32, 0, 0, 0],
  ], SLATE, 1, { color: CYAN, glow: 2.08, side: -1, widthScale: 0.28 });

  return b.build();
}

/** 22. crucible_maul (Surya-Kund's Shattered-Sun Warhammer):
 *      Obsidian-and-bronze war-haft, colossal twin-beveled octagonal anvil head with recessed
 *      glowing molten magma furnace core, forged gold collar rings, and dorsal sun-crest spike. */
function buildCrucibleMaul(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4, { rimColor: 0xff8c36, rimStrength: 0.22, maxHdr: 2.2 });
  const OBS = 0x16121a, BASALT = 0x2c232e, BRONZE = 0x8e5c2c, GOLD = 0xebb644;
  const MAGMA = 0xff6218, SOLAR = 0xffd258;

  // Heavy 8-sided obsidian-and-bronze war-haft with forged gold collar rings
  b.addLoftedTube([
    { x: -0.44, y: 0, z: 0, ru: 0.042, rv: 0.042, color: BRONZE },
    { x: -0.36, y: 0, z: 0, ru: 0.058, rv: 0.058, color: GOLD },
    { x: -0.30, y: 0, z: 0, ru: 0.036, rv: 0.038, color: OBS },
    { x: 0.02, y: 0, z: 0, ru: 0.034, rv: 0.036, color: BASALT },
    { x: 0.36, y: 0, z: 0, ru: 0.038, rv: 0.040, color: OBS },
    { x: 0.62, y: 0, z: 0, ru: 0.050, rv: 0.052, color: BRONZE },
    { x: 0.82, y: 0, z: 0, ru: 0.056, rv: 0.058, color: OBS },
  ], 8, OBS, 1, true, true);
  b.addCrystal(-0.46, 0, 0, 0, 0, 0, 0.036, 0.042, 0.042, MAGMA, 2.08);

  // Forged gold collar rings spaced along the war-haft
  for (let i = 0; i < 4; i++) {
    const cx = -0.20 + i * 0.24;
    b.addLoftedTube([
      { x: cx - 0.022, y: 0, z: 0, ru: 0.044, rv: 0.046, color: BRONZE },
      { x: cx, y: 0, z: 0, ru: 0.054, rv: 0.056, color: GOLD },
      { x: cx + 0.022, y: 0, z: 0, ru: 0.044, rv: 0.046, color: BRONZE },
    ], 8, GOLD);
  }

  // Recessed glowing molten magma furnace core inside the center of the anvil head
  const hx = 0.76;
  b.addLoftedTube([
    { x: hx, y: -0.14, z: 0, ru: 0.115, rv: 0.105, color: MAGMA, glow: 2.12 },
    { x: hx, y: 0, z: 0, ru: 0.132, rv: 0.122, color: SOLAR, glow: 2.18 },
    { x: hx, y: 0.14, z: 0, ru: 0.115, rv: 0.105, color: MAGMA, glow: 2.12 },
  ], 8, MAGMA, 2.12, true, true);

  // 4 heavy dark-obsidian & gold furnace cage ribs strapping across the recessed magma core
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const rx = Math.cos(a) * 0.142, rz = Math.sin(a) * 0.132;
    b.addRod(hx + rx, -0.15, rz, hx + rx, 0.15, rz, 0.022, 0.022, k % 2 === 0 ? OBS : GOLD);
  }
  // Lateral glowing magma vents peeking through the bronze furnace collar
  b.addCrystal(hx, 0, 0.138, 0, 0, Math.PI / 4, 0.046, 0.068, 0.026, SOLAR, 2.16);
  b.addCrystal(hx, 0, -0.138, 0, 0, Math.PI / 4, 0.046, 0.068, 0.026, SOLAR, 2.16);

  // Colossal twin-beveled octagonal anvil heads (+Y and -Y)
  for (const dir of [-1, 1] as const) {
    b.addLoftedTube([
      { x: hx, y: dir * 0.11, z: 0, ru: 0.145, rv: 0.135, color: GOLD },
      { x: hx, y: dir * 0.15, z: 0, ru: 0.175, rv: 0.165, color: OBS },
      { x: hx, y: dir * 0.29, z: 0, ru: 0.195, rv: 0.185, color: BASALT },
      { x: hx, y: dir * 0.34, z: 0, ru: 0.170, rv: 0.160, color: BRONZE },
      { x: hx, y: dir * 0.38, z: 0, ru: 0.132, rv: 0.122, color: GOLD },
    ], 8, OBS, 1, true, true);
    // Glowing magma fissure seam ringing the beveled anvil shoulder
    b.addRing(hx, dir * 0.22, 0, 0.188, 0.011, 8, Math.PI / 2, 0, Math.PI / 8, MAGMA, 2.08, SOLAR, 2.15);
    // Forged gold corner bosses on the strike face
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
      b.addCrystal(
        hx + Math.cos(ang) * 0.095, dir * 0.388, Math.sin(ang) * 0.09,
        0, 0, 0, 0.024, 0.022, 0.024, OBS,
      );
    }
  }

  // Dorsal sun-crest spike & twin curved sun-horns crowning the anvil head (+X)
  b.addSweptBlade([
    [0.91, 0, 0, 0.15, 0.10],
    [1.03, 0, 0, 0.11, 0.072],
    [1.14, 0, 0, 0.056, 0.038],
    [1.24, 0, 0, 0, 0],
  ], OBS, 1, { color: SOLAR, glow: 2.15, side: 1, widthScale: 0.24 });
  b.addTaperedBlade(0.93, 0, 0, 1.18, 0, 0, 0.032, 0, 0.088, 0, GOLD);
  b.addTaperedBlade(0.92, 0.08, 0, 1.07, 0.19, 0, 0.052, 0, 0.036, 0, GOLD, 1, MAGMA, 2.10);
  b.addTaperedBlade(0.92, -0.08, 0, 1.07, -0.19, 0, 0.052, 0, 0.036, 0, GOLD, 1, MAGMA, 2.10);

  return b.build();
}

/** 23. vajra_stormspear (Vajra-Jimut's Twin-Pronged Lightning Halberd):
 *      Deep-indigo & silver storm-haft, twin swept curved crescent Vajra prongs framing a
 *      crackling electric-cyan inductor crystal core + golden tail-counterweight. */
function buildVajraStormspear(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4, { rimColor: 0x58cfff, rimStrength: 0.22, maxHdr: 2.2 });
  const INDIGO = 0x131a38, SLATE = 0x2c3b68, SILVER = 0x9cb4d6, GOLD = 0xeec24c;
  const CYAN = 0x42e8ff, BOLT = 0xdafcff;

  // Golden lotus-Vajra tail counterweight at rear (-0.54 .. -0.32)
  b.addLoftedTube([
    { x: -0.54, y: 0, z: 0, ru: 0, rv: 0, color: CYAN, glow: 2.05 },
    { x: -0.45, y: 0, z: 0, ru: 0.044, rv: 0.044, color: GOLD },
    { x: -0.39, y: 0, z: 0, ru: 0.056, rv: 0.056, color: GOLD },
    { x: -0.33, y: 0, z: 0, ru: 0.034, rv: 0.034, color: SILVER },
  ], 6, GOLD, 1, false, true);
  // 4 miniature golden tail-petals flaring from the counterweight
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cy = Math.cos(a), cz = Math.sin(a);
    b.addTaperedBlade(-0.36, cy * 0.03, cz * 0.03, -0.44, cy * 0.082, cz * 0.082, 0.032, 0, 0.022, 0, GOLD);
  }

  // Deep-indigo & storm-silver 6-sided fluted storm-haft
  b.addLoftedTube([
    { x: -0.34, y: 0, z: 0, ru: 0.028, rv: 0.028, color: INDIGO },
    { x: -0.04, y: 0, z: 0, ru: 0.027, rv: 0.029, color: SLATE },
    { x: 0.28, y: 0, z: 0, ru: 0.028, rv: 0.030, color: INDIGO },
    { x: 0.58, y: 0, z: 0, ru: 0.032, rv: 0.034, color: SILVER },
    { x: 0.72, y: 0, z: 0, ru: 0.054, rv: 0.054, color: GOLD },
    { x: 0.78, y: 0, z: 0, ru: 0.068, rv: 0.068, color: GOLD },
  ], 6, INDIGO, 1, true, true);

  // Storm-silver & gold inductor sleeves along the haft
  for (let i = 0; i < 4; i++) {
    const cx = -0.18 + i * 0.24;
    b.addLoftedTube([
      { x: cx - 0.020, y: 0, z: 0, ru: 0.036, rv: 0.038, color: SILVER },
      { x: cx, y: 0, z: 0, ru: 0.042, rv: 0.044, color: i % 2 === 0 ? GOLD : CYAN, glow: i % 2 === 0 ? 1 : 1.92 },
      { x: cx + 0.020, y: 0, z: 0, ru: 0.036, rv: 0.038, color: SILVER },
    ], 6, SILVER);
  }

  // Crackling electric-cyan inductor crystal core hovering in the gilded lotus-calyx
  b.addCrystal(0.88, 0, 0, 0.35, 0.45, 0, 0.105, 0.064, 0.064, CYAN, 2.12);
  b.addCrystal(0.88, 0, 0, 0.35, 0.45, 0, 0.062, 0.038, 0.038, BOLT, 2.18);
  // Tilted gilded inductor halo ring cradling the storm core (rich 3D Z depth)
  b.addRing(0.86, 0, 0, 0.135, 0.015, 10, 0.45, Math.PI / 2 - 0.42, 0.18, GOLD, 1, CYAN, 2.05);
  // Crackling lightning arc filaments bridging core to prongs
  b.addRod(0.86, 0.05, 0.02, 0.94, 0.13, 0.01, 0.008, 0.008, BOLT, 2.16);
  b.addRod(0.94, 0.13, 0.01, 1.03, 0.17, 0, 0.007, 0.007, CYAN, 2.12);
  b.addRod(0.86, -0.05, -0.02, 0.94, -0.13, -0.01, 0.008, 0.008, BOLT, 2.16);
  b.addRod(0.94, -0.13, -0.01, 1.03, -0.17, 0, 0.007, 0.007, CYAN, 2.12);

  // Twin swept curved crescent Vajra prongs (+Y and -Y) flaring out and converging like a ritual Vajra!
  for (const sgn of [1, -1] as const) {
    b.addSweptBlade([
      [0.75, 0.055 * sgn, 0, 0.072, 0.048],
      [0.88, 0.175 * sgn, 0, 0.088, 0.046],
      [1.04, 0.215 * sgn, 0, 0.078, 0.040],
      [1.19, 0.165 * sgn, 0, 0.054, 0.032],
      [1.31, 0.068 * sgn, 0, 0, 0],
    ], INDIGO, 1, { color: CYAN, glow: 2.14, side: sgn > 0 ? -1 : 1, widthScale: 0.28 });
    // Sculpted silver & gold outer filigree spine hugging each Vajra prong
    b.addRod(0.76, 0.078 * sgn, 0, 0.90, 0.205 * sgn, 0, 0.014, 0.018, GOLD);
    b.addRod(0.90, 0.205 * sgn, 0, 1.06, 0.242 * sgn, 0, 0.013, 0.016, SILVER);
    b.addRod(1.06, 0.242 * sgn, 0, 1.22, 0.178 * sgn, 0, 0.010, 0.013, GOLD);
    // Swept storm-barb flaring backward off the prong elbow
    b.addTaperedBlade(0.84, 0.16 * sgn, 0, 0.68, 0.26 * sgn, 0, 0.048, 0, 0.032, 0, SILVER, 1, CYAN, 2.05);
  }
  // Slender central lightning-conductor spear needle suspended between the Vajra prongs
  b.addTaperedBlade(0.96, 0, 0, 1.35, 0, 0, 0.034, 0, 0.034, 0, BOLT, 2.16);

  return b.build();
}

/** 24. seraph_prismbow (Marici's Stained-Glass Prism Greatbow):
 *      Ornate double-recurved gilded cathedral crystal limbs with multi-hue stained-glass prism
 *      inlays (cyan/rose/gold), floating central diamond arrow-rest, and luminous energy bowstring. */
function buildSeraphPrismbow(): THREE.BufferGeometry {
  // Ranged bow grip convention: (+0.16, +0.14, 0), +X aim forward, +/-Y limbs
  const b = new WeaponBuilder(0.16, 0.14, 0, Math.PI / 4, { rimColor: 0xffe28a, rimStrength: 0.20, maxHdr: 2.2 });
  const GOLD = 0xf0c652, BRONZE = 0x9b7226, IVORY = 0xe8eef8, SAPPHIRE = 0x243466;
  const PRISM_CYAN = 0x4cf2ff, PRISM_ROSE = 0xff62b6, PRISM_GOLD = 0xffe062, PRISM_WHITE = 0xf4feff;

  // Sculpted 8-sided gilded cathedral riser grip with Gothic side-buttresses
  b.addLoftedTube([
    { x: 0, y: -0.10, z: 0, ru: 0.036, rv: 0.036, color: GOLD },
    { x: 0.01, y: -0.04, z: 0, ru: 0.032, rv: 0.038, color: SAPPHIRE },
    { x: 0.01, y: 0.04, z: 0, ru: 0.032, rv: 0.038, color: SAPPHIRE },
    { x: 0, y: 0.10, z: 0, ru: 0.036, rv: 0.036, color: GOLD },
  ], 8, GOLD, 1, true, true);
  // Gilded Gothic arch cradle + floating central diamond crystal arrow-rest!
  b.addRing(0.085, 0, 0, 0.088, 0.012, 8, 0, Math.PI / 2, Math.PI / 8, GOLD, 1, PRISM_GOLD, 2.02);
  b.addCrystal(0.085, 0, 0, 0, 0, Math.PI / 4, 0.044, 0.044, 0.044, PRISM_WHITE, 2.16);
  // Lateral cathedral buttress wings framing the riser in 3D (+/-Z)
  b.addTaperedBlade(0.02, 0.04, 0.035, 0.14, 0.11, 0.115, 0.046, 0, 0.024, 0, GOLD, 1, PRISM_ROSE, 2.04);
  b.addTaperedBlade(0.02, -0.04, -0.035, 0.14, -0.11, -0.115, 0.046, 0, 0.024, 0, GOLD, 1, PRISM_CYAN, 2.04);

  // Double-recurved gilded cathedral crystal limbs (+Y upper, -Y lower) with multi-hue stained-glass inlays
  for (const sgn of [1, -1] as const) {
    // Double-recurved S-profile: forward arch -> swept belly -> recurved seraph tip
    b.addLoftedTube([
      { x: 0.01, y: sgn * 0.09, z: 0, ru: 0.030, rv: 0.032, color: GOLD },
      { x: 0.09, y: sgn * 0.21, z: 0, ru: 0.028, rv: 0.030, color: IVORY },
      { x: 0.05, y: sgn * 0.34, z: 0, ru: 0.025, rv: 0.028, color: GOLD },
      { x: -0.06, y: sgn * 0.46, z: 0, ru: 0.022, rv: 0.024, color: BRONZE },
      { x: -0.17, y: sgn * 0.56, z: 0, ru: 0.016, rv: 0.018, color: GOLD },
      { x: -0.14, y: sgn * 0.62, z: 0, ru: 0, rv: 0, color: PRISM_GOLD, glow: 2.08 },
    ], 6, GOLD, 1, true, false);

    // Multi-hue stained-glass prism inlays (cyan / rose / gold) set into dark cathedral mullions
    b.addCrystal(0.115, sgn * 0.21, 0, 0, 0, sgn * 0.25, 0.032, 0.058, 0.026, PRISM_CYAN, 2.08);
    b.addCrystal(0.075, sgn * 0.34, 0, 0, 0, -sgn * 0.30, 0.030, 0.055, 0.024, PRISM_ROSE, 2.08);
    b.addCrystal(-0.035, sgn * 0.46, 0, 0, 0, -sgn * 0.42, 0.026, 0.048, 0.022, PRISM_GOLD, 2.10);

    // Layered cathedral stained-glass wing pinions flaring in +/-Z
    b.addTaperedBlade(0.08, sgn * 0.19, 0.022, 0.19, sgn * 0.31, 0.088, 0.048, 0, 0.020, 0, IVORY, 1, PRISM_CYAN, 2.05);
    b.addTaperedBlade(0.08, sgn * 0.19, -0.022, 0.19, sgn * 0.31, -0.088, 0.048, 0, 0.020, 0, IVORY, 1, PRISM_ROSE, 2.05);
    b.addTaperedBlade(0.03, sgn * 0.35, 0, 0.13, sgn * 0.49, 0, 0.046, 0, 0.026, 0, SAPPHIRE, 1, PRISM_GOLD, 2.10);
  }

  // Luminous prismatic energy bowstring drawn to the nock point
  b.addRod(-0.17, 0.56, 0, -0.27, 0, 0, 0.009, 0.009, PRISM_CYAN, 2.14);
  b.addRod(-0.27, 0, 0, -0.17, -0.56, 0, 0.009, 0.009, PRISM_ROSE, 2.14);
  b.addCrystal(-0.27, 0, 0, 0, 0, 0, 0.022, 0.022, 0.022, PRISM_WHITE, 2.18);

  // Nocked stained-glass prism arrow with tri-hue fletching & faceted diamond broadhead
  b.addRod(-0.27, 0, 0, 0.34, 0, 0, 0.011, 0.011, PRISM_WHITE, 2.12);
  b.addTaperedBlade(-0.26, 0.01, 0, -0.14, 0.062, 0, 0.024, 0, 0.010, 0, PRISM_CYAN, 2.08);
  b.addTaperedBlade(-0.26, -0.01, 0, -0.14, -0.062, 0, 0.024, 0, 0.010, 0, PRISM_ROSE, 2.08);
  b.addTaperedBlade(-0.26, 0, 0.01, -0.14, 0, 0.058, 0.024, 0, 0.010, 0, PRISM_GOLD, 2.10);
  b.addTaperedBlade(0.28, 0, 0, 0.48, 0, 0, 0.072, 0, 0.046, 0, PRISM_WHITE, 2.16);
  b.addCrystal(0.34, 0, 0, 0.2, 0.3, 0, 0.052, 0.034, 0.034, PRISM_GOLD, 2.14);

  return b.build();
}

/** 25. abyssal_twinblades (Kalaratri's Crescent Void-Scythe Twinblades):
 *      Twin-ended asymmetric obsidian crescent war-glaive / eclipse twinblade with a dark-void
 *      singularity jewel core and razor crimson-violet HDR inner cutting arcs. */
function buildAbyssalTwinblades(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4, { rimColor: 0xc24eff, rimStrength: 0.24, maxHdr: 2.2 });
  const VOID = 0x0b0714, OBS = 0x161024, PLUM = 0x331d4a, SILVER = 0x8678a6;
  const CRIM = 0xf02e84, VIO = 0xa83cff, HOT = 0xffb2da;

  // Sculpted central dual-grip hilt (local x = -0.22 .. +0.22)
  b.addLoftedTube([
    { x: -0.24, y: -0.01, z: 0, ru: 0.036, rv: 0.038, color: SILVER },
    { x: -0.14, y: 0, z: 0, ru: 0.027, rv: 0.030, color: OBS },
    { x: 0.02, y: 0, z: 0, ru: 0.034, rv: 0.038, color: PLUM },
    { x: 0.16, y: 0, z: 0, ru: 0.028, rv: 0.030, color: OBS },
    { x: 0.26, y: 0.01, z: 0, ru: 0.038, rv: 0.040, color: SILVER },
  ], 6, OBS, 1, true, true);
  // Diagonal eclipse hilt bindings
  for (const gx of [-0.16, -0.08, 0.10, 0.18]) {
    b.addRotatedBox(gx, 0, 0, 0.022, 0.064, 0.068, 0, 0, 0.34, PLUM);
  }

  // Dark-void singularity jewel core at center knuckle-guard with tilted event-horizon ring
  b.addRing(0.02, 0, 0, 0.115, 0.015, 12, 0.42, 0.58, 0.15, CRIM, 2.12, VIO, 2.08);
  b.addRing(0.02, 0, 0, 0.082, 0.011, 10, -0.35, -0.45, 0.25, OBS, 1, SILVER, 1);
  // Pitch-dark singularity octahedron core framed by glowing crimson event-horizon facets
  b.addCrystal(0.02, 0, 0, 0.3, 0.4, 0.2, 0.056, 0.056, 0.056, VOID, 1);
  b.addCrystal(0.02, 0, 0.052, 0, 0, Math.PI / 4, 0.022, 0.022, 0.018, HOT, 2.16);
  b.addCrystal(0.02, 0, -0.052, 0, 0, Math.PI / 4, 0.022, 0.022, 0.018, HOT, 2.16);

  // Primary forward asymmetric obsidian void-scythe crescent (+X sweeping high then hooking down)
  b.addSweptBlade([
    [0.24, 0.02, 0, 0.092, 0.054],
    [0.44, 0.11, 0, 0.118, 0.050],
    [0.66, 0.22, 0, 0.122, 0.046],
    [0.86, 0.22, 0, 0.098, 0.038],
    [0.98, 0.10, 0, 0.062, 0.028],
    [0.94, -0.06, 0, 0, 0],
  ], OBS, 1, { color: CRIM, glow: 2.15, side: -1, widthScale: 0.30 });
  // Silver dorsal fuller spine + hot crimson-violet inner arc on primary blade
  b.addRod(0.26, 0.058, 0, 0.46, 0.162, 0, 0.013, 0.016, SILVER);
  b.addRod(0.46, 0.162, 0, 0.68, 0.274, 0, 0.012, 0.015, PLUM);
  b.addRod(0.68, 0.274, 0, 0.88, 0.265, 0, 0.010, 0.012, SILVER);
  b.addRod(0.44, 0.04, 0, 0.66, 0.145, 0, 0.008, 0.011, HOT, 2.18);
  b.addRod(0.66, 0.145, 0, 0.83, 0.155, 0, 0.008, 0.010, VIO, 2.12);
  // Swept eclipse dorsal spur off primary blade shoulder
  b.addTaperedBlade(0.48, 0.16, 0, 0.38, 0.28, 0, 0.046, 0, 0.030, 0, PLUM, 1, VIO, 2.08);

  // Asymmetric reverse eclipse crescent blade (-X sweeping low and curving back in an S-glaive)
  b.addSweptBlade([
    [-0.22, -0.02, 0, 0.086, 0.050],
    [-0.40, -0.11, 0, 0.105, 0.046],
    [-0.59, -0.20, 0, 0.098, 0.040],
    [-0.75, -0.17, 0, 0.072, 0.032],
    [-0.82, -0.02, 0, 0, 0],
  ], OBS, 1, { color: VIO, glow: 2.14, side: -1, widthScale: 0.30 });
  // Crimson hot inner edge & silver spine on reverse crescent
  b.addRod(-0.24, -0.055, 0, -0.42, -0.158, 0, 0.012, 0.014, SILVER);
  b.addRod(-0.42, -0.158, 0, -0.61, -0.246, 0, 0.011, 0.013, PLUM);
  b.addRod(-0.39, -0.055, 0, -0.58, -0.135, 0, 0.008, 0.010, CRIM, 2.16);
  b.addTaperedBlade(-0.44, -0.15, 0, -0.35, -0.25, 0, 0.040, 0, 0.026, 0, PLUM, 1, CRIM, 2.10);

  return b.build();
}

/** 26. arbiter_greatsword (Suryant's Solar Judgement Greatsword):
 *      Massive broad cathedral greatsword with layered obsidian-and-gold winged crossguard,
 *      split fuller housing a blazing solar-gold rune channel, and beveled diamond broad-tip. */
function buildArbiterGreatsword(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4, { rimColor: 0xffd058, rimStrength: 0.22, maxHdr: 2.2 });
  const OBS = 0x15121e, GUNMETAL = 0x2f2b3f, GOLD = 0xf0c248, BRONZE = 0xa87c24;
  const SOLAR = 0xffd84a, CORE = 0xfff6c8;

  // Faceted sunburst-diamond golden pommel & two-handed 8-sided obsidian hilt
  b.addCrystal(-0.34, 0, 0, 0, 0, Math.PI / 4, 0.068, 0.072, 0.062, GOLD);
  b.addCrystal(-0.34, 0, 0, 0, 0, 0, 0.036, 0.036, 0.072, SOLAR, 2.14);
  b.addLoftedTube([
    { x: -0.28, y: 0, z: 0, ru: 0.036, rv: 0.038, color: BRONZE },
    { x: -0.18, y: 0, z: 0, ru: 0.030, rv: 0.034, color: OBS },
    { x: 0.04, y: 0, z: 0, ru: 0.032, rv: 0.036, color: OBS },
    { x: 0.12, y: 0, z: 0, ru: 0.044, rv: 0.048, color: GOLD },
  ], 8, OBS, 1, true, true);
  // Crossed golden hilt chevron collars
  for (let i = 0; i < 4; i++) {
    b.addRotatedBox(-0.20 + i * 0.075, 0, 0, 0.024, 0.072, 0.078, 0, 0, i % 2 === 0 ? 0.28 : -0.28, GOLD);
  }

  // Layered obsidian-and-gold winged cathedral crossguard (3 stepped pinions per side + Z flanges)
  b.addLoftedTube([
    { x: 0.11, y: 0, z: 0, ru: 0.082, rv: 0.072, color: OBS },
    { x: 0.16, y: 0, z: 0, ru: 0.095, rv: 0.082, color: GOLD },
    { x: 0.21, y: 0, z: 0, ru: 0.084, rv: 0.064, color: OBS },
  ], 8, OBS, 1, true, true);
  b.addCrystal(0.16, 0, 0, 0, 0, Math.PI / 4, 0.052, 0.058, 0.094, SOLAR, 2.16);
  b.addTaperedBlade(0.16, 0, 0.06, 0.20, 0, 0.145, 0.058, 0, 0.042, 0, GOLD);
  b.addTaperedBlade(0.16, 0, -0.06, 0.20, 0, -0.145, 0.058, 0, 0.042, 0, GOLD);
  for (const sgn of [1, -1] as const) {
    // Primary long gilded wing pinion
    b.addTaperedBlade(0.15, 0.07 * sgn, 0, 0.28, 0.34 * sgn, 0.025 * sgn, 0.088, 0, 0.052, 0, GOLD, 1, SOLAR, 2.10);
    // Mid layered obsidian wing feather
    b.addTaperedBlade(0.14, 0.06 * sgn, -0.02 * sgn, 0.20, 0.27 * sgn, -0.055 * sgn, 0.072, 0, 0.042, 0, OBS);
    // Lower bronze guard feather
    b.addTaperedBlade(0.12, 0.05 * sgn, 0.02 * sgn, 0.12, 0.20 * sgn, 0.045 * sgn, 0.054, 0, 0.032, 0, BRONZE);
  }

  // Massive broad cathedral greatsword twin blade walls flanking a split solar fuller channel
  for (const sgn of [1, -1] as const) {
    b.addSweptBlade([
      [0.20, 0.082 * sgn, 0, 0.098, 0.076],
      [0.48, 0.078 * sgn, 0, 0.094, 0.070],
      [0.76, 0.072 * sgn, 0, 0.088, 0.062],
      [0.98, 0.060 * sgn, 0, 0.076, 0.052],
    ], OBS, 1, { color: SOLAR, glow: 2.08, side: sgn, widthScale: 0.18 });
    // Burnished gold cathedral fuller trim bars & ricasso notches
    b.addRod(0.22, 0.052 * sgn, 0.032, 0.94, 0.042 * sgn, 0.024, 0.012, 0.010, GOLD);
    b.addRod(0.22, 0.052 * sgn, -0.032, 0.94, 0.042 * sgn, -0.024, 0.012, 0.010, GOLD);
    b.addTaperedBlade(0.32, 0.125 * sgn, 0, 0.39, 0.175 * sgn, 0, 0.044, 0, 0.034, 0, GUNMETAL, 1, GOLD, 1.55);
  }

  // Split fuller housing a blazing solar-gold rune channel & judgement chevron runes
  b.addTaperedBlade(0.20, 0, 0, 1.00, 0, 0, 0.058, 0.036, 0.044, 0.030, SOLAR, 2.14);
  b.addTaperedBlade(0.24, 0, 0, 0.96, 0, 0, 0.024, 0.014, 0.054, 0.036, CORE, 2.18);
  for (let i = 0; i < 4; i++) {
    const rx = 0.32 + i * 0.18;
    b.addRotatedBox(rx, 0.016, 0, 0.055, 0.016, 0.058, 0, 0, 0.58, GOLD);
    b.addRotatedBox(rx, -0.016, 0, 0.055, 0.016, 0.058, 0, 0, -0.58, GOLD);
  }

  // Monumental beveled diamond broad-tip fusing both cathedral blade walls
  b.addSweptBlade([
    [0.94, 0, 0, 0.225, 0.074],
    [1.06, 0, 0, 0.185, 0.062],
    [1.16, 0, 0, 0.105, 0.042],
    [1.27, 0, 0, 0, 0],
  ], GUNMETAL, 1, { color: SOLAR, glow: 2.14, side: 1, widthScale: 0.18 });
  // Lower beveled solar edge on the diamond broad-tip + raised golden center ridge
  b.addRod(0.95, -0.105, 0, 1.16, -0.050, 0, 0.012, 0.011, SOLAR, 2.12);
  b.addRod(1.16, -0.050, 0, 1.27, 0, 0, 0.009, 0.009, CORE, 2.16);
  b.addTaperedBlade(0.94, 0, 0, 1.23, 0, 0, 0.044, 0, 0.086, 0, GOLD);

  return b.build();
}

/** 27. nightlord_greatsword (Kāla-Nāsa's Night-Tear Greatsword):
 *      Sculpted lofted/beveled battle-chipped pale-silver & charcoal-obsidian gothic greatsword
 *      with glowing astral-indigo fracture veins, dark-iron gothic crossguard ring, crooked swept
 *      quillons, and a helically wrapped two-handed pommel & hilt. Zero BoxGeometry, HDR <= 2.2. */
function buildNightlordGreatsword(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.22, -0.22, 0, Math.PI / 4, { rimColor: 0x809eff, rimStrength: 0.24, maxHdr: 2.2 });
  const VOID_CORE = 0x090712, DARK_IRON = 0x1b1d28, OBSIDIAN = 0x26293a;
  const TARNISHED = 0x5c6478, PALE_SILVER = 0x9aa6c0, MOON_STEEL = 0xc4d0e8;
  const INDIGO_VEIN = 0x7a5cff, STAR_CYAN = 0x8ad8ff, RIFT_VIO = 0xb44cff;

  // 1. Crowned gothic pommel spike & faceted obsidian-silver counterweight (-0.43 .. -0.26)
  b.addLoftedTube([
    { x: -0.43, y: 0, z: 0, ru: 0, rv: 0, color: PALE_SILVER },
    { x: -0.35, y: 0, z: 0, ru: 0.044, rv: 0.040, color: TARNISHED },
    { x: -0.31, y: 0, z: 0, ru: 0.062, rv: 0.056, color: DARK_IRON },
    { x: -0.26, y: 0, z: 0, ru: 0.036, rv: 0.034, color: TARNISHED },
  ], 8, DARK_IRON, 1, false, true);
  b.addCrystal(-0.33, 0, 0, 0, 0, Math.PI / 4, 0.036, 0.042, 0.064, INDIGO_VEIN, 2.08);

  // 2. Sculpted two-handed fluted gothic grip (-0.27 .. +0.12) with helical beveled iron wrap rings
  b.addLoftedTube([
    { x: -0.27, y: 0, z: 0, ru: 0.036, rv: 0.034, color: TARNISHED },
    { x: -0.18, y: 0, z: 0, ru: 0.029, rv: 0.031, color: DARK_IRON },
    { x: -0.06, y: 0, z: 0, ru: 0.032, rv: 0.034, color: OBSIDIAN },
    { x: 0.05, y: 0, z: 0, ru: 0.030, rv: 0.032, color: DARK_IRON },
    { x: 0.12, y: 0, z: 0, ru: 0.046, rv: 0.044, color: TARNISHED },
  ], 8, DARK_IRON, 1, true, true);
  for (let i = 0; i < 5; i++) {
    const gx = -0.22 + i * 0.072;
    const tilt = (i % 2 === 0 ? 1 : -1) * 0.28;
    b.addBeveledRing(gx, 0, 0, 0.034, 0.008, 0.010, 10, 5, 0, Math.PI / 2, tilt, i % 2 === 0 ? TARNISHED : DARK_IRON);
  }

  // 3. Dark-iron gothic crossguard collar, swept crooked quillons & signature crossguard ring
  b.addLoftedTube([
    { x: 0.10, y: 0, z: 0, ru: 0.064, rv: 0.054, color: DARK_IRON },
    { x: 0.15, y: 0, z: 0, ru: 0.088, rv: 0.072, color: OBSIDIAN },
    { x: 0.21, y: 0, z: 0, ru: 0.078, rv: 0.056, color: DARK_IRON },
  ], 8, DARK_IRON, 1, true, true);
  // Recessed dark-void singularity jewel set into the crossguard heart
  b.addCrystal(0.155, 0, 0, 0.2, 0.3, Math.PI / 4, 0.042, 0.048, 0.068, VOID_CORE, 1);
  b.addCrystal(0.155, 0, 0.058, 0, 0, Math.PI / 4, 0.020, 0.024, 0.014, STAR_CYAN, 2.12);
  b.addCrystal(0.155, 0, -0.058, 0, 0, Math.PI / 4, 0.020, 0.024, 0.014, STAR_CYAN, 2.12);

  // Dark-iron gothic crossguard ring encircling the ricasso + inner astral-indigo halo filament
  b.addBeveledRing(0.165, 0, 0, 0.152, 0.016, 0.018, 14, 6, 0.18, Math.PI / 2 - 0.14, 0.10, DARK_IRON, 1, TARNISHED, 1);
  b.addBeveledRing(0.165, 0, 0, 0.122, 0.007, 0.008, 14, 5, 0.18, Math.PI / 2 - 0.14, 0.10, INDIGO_VEIN, 2.04, STAR_CYAN, 2.10);

  // Swept asymmetrical crooked gothic horn-quillons (+Y / -Y) + lateral 3D iron guard spurs (+/-Z)
  for (const sgn of [1, -1] as const) {
    b.addSweptBlade([
      [0.14, 0.06 * sgn, 0, 0.062, 0.044],
      [0.17, 0.16 * sgn, 0.014 * sgn, 0.054, 0.036],
      [0.24, 0.25 * sgn, 0.022 * sgn, 0.038, 0.026],
      [0.31, 0.31 * sgn, 0.018 * sgn, 0, 0],
    ], TARNISHED, 1, { color: INDIGO_VEIN, glow: 2.02, side: sgn, widthScale: 0.20 });
    // Secondary reverse gothic barb curving back toward the wrist
    b.addTaperedBlade(0.13, 0.10 * sgn, 0, 0.05, 0.20 * sgn, -0.024 * sgn, 0.036, 0, 0.024, 0, DARK_IRON);
    // Lateral Z gothic guard spikes for commanding 3D depth
    b.addTaperedBlade(0.15, 0, 0.055 * sgn, 0.21, 0, 0.145 * sgn, 0.048, 0, 0.032, 0, TARNISHED);
  }

  // 4. Sculpted lofted/beveled battle-chipped pale-silver & obsidian gothic blade (x = 0.19 .. 1.30)
  b.addChippedGothicBlade(0.19, 1.30, 0.225, 0.072, 24, PALE_SILVER, TARNISHED, OBSIDIAN);

  // 5. Jagged glowing astral-indigo fracture veins carving down BOTH recessed fuller faces (+Z & -Z)
  const veinSegs = 18;
  for (const sideZ of [1, -1] as const) {
    const zBase = sideZ * 0.029;
    let prevX = 0.22;
    let prevY = 0;
    for (let i = 1; i <= veinSegs; i++) {
      const u = i / veinSegs;
      const nx = 0.22 + u * 0.96;
      const amp = (1 - u * 0.72) * 0.028;
      const ny = (Math.sin(u * Math.PI * 9.0) * amp + Math.cos(u * Math.PI * 15.0 + 0.5) * amp * 0.42) * sideZ;
      const zNow = zBase * Math.pow(1 - u * 0.76, 0.62);
      const zPrev = zBase * Math.pow(1 - ((i - 1) / veinSegs) * 0.76, 0.62);
      const col = i % 3 === 0 ? STAR_CYAN : i % 2 === 0 ? RIFT_VIO : INDIGO_VEIN;
      const glw = i % 3 === 0 ? 2.14 : 2.08;
      b.addRod(prevX, prevY, zPrev, nx, ny, zNow, 0.0085 * (1 - u * 0.45), 0.007, col, glw);
      prevX = nx;
      prevY = ny;
    }
    // Branching astral-indigo fracture cracks shooting into the chipped blade notches!
    b.addRod(0.47, 0.015 * sideZ, zBase * 0.82, 0.49, 0.074, sideZ * 0.014, 0.006, 0.006, STAR_CYAN, 2.12);
    b.addRod(0.62, -0.012 * sideZ, zBase * 0.72, 0.64, -0.068, sideZ * 0.012, 0.006, 0.006, RIFT_VIO, 2.08);
    b.addRod(0.79, 0.010 * sideZ, zBase * 0.58, 0.81, 0.062, sideZ * 0.010, 0.0055, 0.0055, INDIGO_VEIN, 2.10);
  }

  // Subtle moonlight-silver & astral-indigo razor edge glints flanking the chipped executioner tip
  b.addRod(0.88, 0.086, 0, 1.12, 0.056, 0, 0.0065, 0.0065, STAR_CYAN, 2.10);
  b.addRod(1.12, 0.056, 0, 1.30, 0, 0, 0.0055, 0.0055, MOON_STEEL, 1.95);
  b.addRod(0.88, -0.084, 0, 1.12, -0.054, 0, 0.0065, 0.0065, INDIGO_VEIN, 2.08);
  b.addRod(1.12, -0.054, 0, 1.30, 0, 0, 0.0055, 0.0055, STAR_CYAN, 2.12);

  // Floating micro-chip shard hovering beside the primary upper battle-notch (supernatural Night-Tear accent)
  b.addTaperedBlade(0.46, 0.135, 0.012, 0.55, 0.155, 0.018, 0.026, 0, 0.016, 0, PALE_SILVER, 1, STAR_CYAN, 2.12);

  return b.build();
}

/** 28. night_tear_orb (Fractured Night-Tear Reliquary):
 *      Sculpted gothic dark-iron claw-chalice cradling an orbiting pitch-black singularity orb
 *      split by glowing astral-indigo & crimson-violet fracture fissures, dual counter-tilted
 *      beveled reliquary astrolabe rings, and hovering pale-silver shards. Zero BoxGeometry, HDR <= 2.2. */
function buildNightTearOrb(): THREE.BufferGeometry {
  const b = new WeaponBuilder(-0.20, -0.20, 0, Math.PI / 4, { rimColor: 0xa264ff, rimStrength: 0.24, maxHdr: 2.2 });
  const VOID_BLACK = 0x05030a, DARK_IRON = 0x181a26, OBSIDIAN = 0x262238;
  const TARNISHED = 0x5c6278, PALE_SILVER = 0xa2aec8;
  const INDIGO = 0x7e5cff, CRIMSON_VIO = 0xd83294, STAR_CYAN = 0x9ce2ff;

  // 1. Sculpted gothic hand-cradle scepter stem & pommel finial (-0.30 .. +0.20)
  b.addLoftedTube([
    { x: -0.30, y: 0, z: 0, ru: 0, rv: 0, color: PALE_SILVER },
    { x: -0.22, y: 0, z: 0, ru: 0.042, rv: 0.042, color: TARNISHED },
    { x: -0.16, y: 0, z: 0, ru: 0.028, rv: 0.030, color: DARK_IRON },
    { x: -0.02, y: 0, z: 0, ru: 0.031, rv: 0.033, color: OBSIDIAN },
    { x: 0.11, y: 0, z: 0, ru: 0.048, rv: 0.048, color: TARNISHED },
    { x: 0.18, y: 0, z: 0, ru: 0.076, rv: 0.076, color: DARK_IRON },
    { x: 0.22, y: 0, z: 0, ru: 0.052, rv: 0.052, color: OBSIDIAN },
  ], 8, DARK_IRON, 1, false, true);
  // Helical gothic collar rings on the hand-cradle stem
  b.addBeveledRing(-0.10, 0, 0, 0.034, 0.008, 0.009, 10, 5, 0, Math.PI / 2, 0.24, TARNISHED);
  b.addBeveledRing(0.04, 0, 0, 0.038, 0.009, 0.010, 10, 5, 0, Math.PI / 2, -0.24, INDIGO, 1.92);
  b.addBeveledRing(0.17, 0, 0, 0.082, 0.012, 0.013, 12, 6, 0, Math.PI / 2, 0, DARK_IRON, 1, TARNISHED, 1);

  // 2. Four curved skeletal-gothic claw prongs reaching forward around the hovering singularity orb
  const ox = 0.44;
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cy = Math.cos(ang), cz = Math.sin(ang);
    b.addLoftedTube([
      { x: 0.17, y: cy * 0.068, z: cz * 0.068, ru: 0.020, rv: 0.018, color: DARK_IRON },
      { x: 0.28, y: cy * 0.165, z: cz * 0.165, ru: 0.017, rv: 0.015, color: TARNISHED },
      { x: 0.42, y: cy * 0.210, z: cz * 0.210, ru: 0.013, rv: 0.012, color: PALE_SILVER },
      { x: 0.54, y: cy * 0.168, z: cz * 0.168, ru: 0, rv: 0, color: INDIGO, glow: 2.04 },
    ], 5, TARNISHED, 1, true, false);
  }

  // 3. Dark-core black-hole singularity orb suspended inside the claw cradle (x = 0.44)
  b.addFacetedSphere(ox, 0, 0, 0.152, 14, 10, VOID_BLACK, 1);
  // Fractured astral-indigo & crimson-violet equatorial/meridian crack seams hugging the black-hole sphere
  b.addBeveledRing(ox, 0, 0, 0.157, 0.010, 0.010, 18, 5, 0.34, -0.28, 0.12, CRIMSON_VIO, 2.10, INDIGO, 2.06);
  b.addBeveledRing(ox, 0, 0, 0.157, 0.008, 0.008, 16, 5, -0.92, 0.58, 0.24, INDIGO, 2.06, STAR_CYAN, 2.12);
  // Glowing pale-starlight fracture diamond slivers at the orb's fracture intersections
  b.addCrystal(ox + 0.152, 0.02, 0.02, 0.3, 0.4, 0.2, 0.026, 0.022, 0.022, STAR_CYAN, 2.14);
  b.addCrystal(ox - 0.02, 0.150, 0.03, 0.2, 0.5, 0.1, 0.022, 0.026, 0.022, CRIMSON_VIO, 2.12);
  b.addCrystal(ox + 0.02, -0.150, -0.03, -0.2, -0.4, 0.3, 0.022, 0.026, 0.022, INDIGO, 2.10);

  // 4. Dual counter-tilted orbiting gothic reliquary rings & floating pale-silver crown shards
  const rx1 = 0.44, ry1 = 0.58, rz1 = 0.18;
  b.addBeveledRing(ox, 0, 0, 0.242, 0.015, 0.017, 18, 6, rx1, ry1, rz1, DARK_IRON, 1, CRIMSON_VIO, 2.08);
  const rx2 = -0.52, ry2 = 0.38, rz2 = -0.32;
  b.addBeveledRing(ox, 0, 0, 0.322, 0.014, 0.016, 20, 6, rx2, ry2, rz2, TARNISHED, 1, INDIGO, 2.06);

  // 4 orbiting pale-silver gothic shards & 4 pale-starlight astrolabe motes anchored to the outer rings
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pIn = rotXYZ(ca * 0.295, sa * 0.295, 0, rx2, ry2, rz2);
    const pOut = rotXYZ(ca * 0.395, sa * 0.395, 0, rx2, ry2, rz2);
    b.addTaperedBlade(
      ox + pIn[0], pIn[1], pIn[2],
      ox + pOut[0], pOut[1], pOut[2],
      0.036, 0, 0.024, 0,
      i % 2 === 0 ? PALE_SILVER : DARK_IRON, 1,
      i % 2 === 0 ? STAR_CYAN : CRIMSON_VIO, 2.10,
    );
    const m = rotXYZ(Math.cos(a + Math.PI / 4) * 0.245, Math.sin(a + Math.PI / 4) * 0.245, 0, rx1, ry1, rz1);
    b.addCrystal(ox + m[0], m[1], m[2], 0.3, 0.4, 0.2, 0.024, 0.024, 0.024, i % 2 === 0 ? STAR_CYAN : INDIGO, 2.14);
  }

  // 5. Apex gothic crescent spire crowning the reliquary forward (+X)
  b.addTaperedBlade(0.69, 0, 0, 0.83, 0, 0, 0.052, 0, 0.034, 0, PALE_SILVER, 1, STAR_CYAN, 2.12);
  b.addTaperedBlade(0.67, 0.03, 0, 0.76, 0.11, 0, 0.030, 0, 0.020, 0, DARK_IRON, 1, INDIGO, 2.04);
  b.addTaperedBlade(0.67, -0.03, 0, 0.76, -0.11, 0, 0.030, 0, 0.020, 0, DARK_IRON, 1, CRIMSON_VIO, 2.06);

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
  // 6 Mythic Boss Signature Weapons
  glacial_halberd:      { glow: { color: 0x52f2ff, strength: 0.95 }, build: buildGlacialHalberd },
  crucible_maul:        { glow: { color: 0xff7824, strength: 1.0  }, build: buildCrucibleMaul },
  vajra_stormspear:     { glow: { color: 0x42e8ff, strength: 1.0  }, build: buildVajraStormspear },
  seraph_prismbow:      { glow: { color: 0xff62b6, strength: 0.95 }, build: buildSeraphPrismbow },
  abyssal_twinblades:   { glow: { color: 0xf02e84, strength: 1.0  }, build: buildAbyssalTwinblades },
  arbiter_greatsword:   { glow: { color: 0xffd84a, strength: 1.0  }, build: buildArbiterGreatsword },
  // 2 Mythic Nightlord / Void-Rift Sovereign Relics (Kāla-Nāsa)
  nightlord_greatsword: { glow: { color: 0x7e5cff, strength: 1.0  }, build: buildNightlordGreatsword },
  night_tear_orb:       { glow: { color: 0x9858ff, strength: 1.0  }, build: buildNightTearOrb },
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
