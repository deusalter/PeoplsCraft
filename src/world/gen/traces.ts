// The sites of plan A.3 (docs/world/play/plan.md): one row of STRUCTS each, placed and built from the seed and the
// climate alone. structures.ts puts the rows into STRUCTS in the order A.1 fixes. The helpers this file takes from
// structures.ts are called only once a build or a test runs, after both modules are loaded.
import { BUILD_MAX, SEA } from '../../core/constants';
import { hash01, hashInt, mulberry32 } from '../../core/noise';
import { B, BLOCKS, T_OPAQUE, T_SOLID } from '../../data/blocks';
import { BIOME } from '../../data/biomes';
import { type Climate, newCol } from './climate';
import { STRUCTS, type StructType, type Vec3, regionsNear, structAt, structBase, structRow } from './structures';
import { stampTree } from './overworld';
import { skyColumn, skyOf } from './sky';
import type { ChunkWriter } from './types';

/** +x, +z, -x, -z: the four directions in the order the rows name them. */
export const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const GEN_TRACES = 2;
const BLOCK_KEYS = BLOCKS.map((b) => b.key);
const region = (t: StructType, v: number): number => Math.floor(v / (t.cell * 16));

const col = newCol();
/** The cell at `SEA` of a column under water is ice (overworld.ts, the solid columns). */
export function iceAt(cl: Climate, x: number, z: number, seed: number): boolean {
  cl.sample(x, z, col);
  return col.temp < -0.52 + (hash01(x, 3, z, seed) - 0.5) * 0.06;
}

// ---- crossing ------------------------------------------------------------------------------

/** A crossing's line: the column of its first stone, its direction, and the index of its last stone along it (the
 *  stones stand on the even indices 0 to `last`, the gaps on the odd ones); `shore`, the shore end it runs from. */
export interface Line { x: number; z: number; dx: number; dz: number; last: number; shore: [number, number] }
const lines = new Map<string, Line | null>();
const STONES_MAX = 120;

/** What a line keeps clear of: the origins of the rows A.3 names, each with its radius plus 2, and of the dungeons, whose
 *  dressed stone under the sea floor would stand in a column of the line at another height than the waterline. */
function obstacles(fx: number, fz: number, dx: number, dz: number, seed: number, cl: Climate, gen: number): [number, number, number][] {
  const l: [number, number, number][] = [];
  // only origins near the columns the walk can reach, i = 0 to 2 * STONES_MAX, are drawn: the drawing is most of the
  // walk's cost, and an origin farther off stops no column
  const ex = fx + dx * 2 * STONES_MAX, ez = fz + dz * 2 * STONES_MAX;
  const x0 = Math.min(fx, ex), x1 = Math.max(fx, ex), z0 = Math.min(fz, ez), z1 = Math.max(fz, ez);
  for (const u of STRUCTS) {
    if (u.dim !== 0 || u.walks || (u.since ?? 1) > gen) continue;
    if (!(u.key === 'village' || u.key === 'ruin' || u.key === 'dungeon' || u.key.startsWith('arena') || u.site)) continue;
    const d = u.radius + 2, size = u.cell * 16;
    for (let rz = Math.floor((z0 - d) / size); rz <= Math.floor((z1 + d) / size); rz++)
      for (let rx = Math.floor((x0 - d) / size); rx <= Math.floor((x1 + d) / size); rx++) {
        const o = structAt(u, rx, rz, seed, cl, gen);
        if (o) l.push([o[0], o[2], d]);
      }
  }
  return l;
}

/** The line of the crossing of region (rx, rz) with origin (x, z), or null where the row's test fails. `raw`: the line
 *  as another crossing sees it, without the rule that it gives way to the lines of the crossings before it. */
function walkLine(t: StructType, rx: number, rz: number, x: number, z: number, seed: number, cl: Climate, gen: number, raw: boolean): Line | null {
  if (cl.biomeAt(x, z) !== BIOME.ocean || cl.heightAt(x, z) >= SEA - 2) return null;
  const [dx, dz] = DIRS[Math.floor(hash01(rx, t.salt + 3, rz, seed) * 4)];
  let back = 0;
  for (let k = 1; k <= 48 && !back; k++) if (cl.heightAt(x - k * dx, z - k * dz) >= SEA) back = k;
  if (!back) return null;
  const sx = x - back * dx, sz = z - back * dz;
  // below the shore end the sea floor is shore country for some strides before it is open sea: the line starts at the
  // first column of open sea, which the origin is
  let k0 = 1;
  while (cl.biomeAt(sx + k0 * dx, sz + k0 * dz) !== BIOME.ocean) k0++;
  const fx = sx + k0 * dx, fz = sz + k0 * dz;
  const r = mulberry32(hashInt(rx, t.salt, rz, seed)), count = 16 + Math.floor(r() * 57), runOn = r() < 1 / 6;
  const obs = obstacles(fx, fz, dx, dz, seed, cl, gen);
  const before: Line[] = [];
  if (!raw) for (let qz = rz - 2; qz <= rz + 2; qz++) for (let qx = rx - 2; qx <= rx + 2; qx++) {
    if (!(qz < rz || (qz === rz && qx < rx))) continue;
    const l = crossingLine(qx, qz, seed, cl, gen, true);
    if (l) before.push(l);
  }
  /** The walk stops at column `i` (index 0 is the first stone's). */
  const stops = (i: number): boolean => {
    const cx = fx + i * dx, cz = fz + i * dz;
    // the line keeps to the sea: a river bed or a shore below the waterline is no part of it
    if (cl.heightAt(cx, cz) >= SEA || cl.biomeAt(cx, cz) !== BIOME.ocean || iceAt(cl, cx, cz, seed)) return true;
    // measured square, as stampStructures measures a radius: a dungeon's rooms reach into the corners of its square
    for (const [ox, oz, d] of obs) if (Math.abs(cx - ox) <= d && Math.abs(cz - oz) <= d) return true;
    for (const l of before) {
      const ex = l.x + l.dx * l.last, ez = l.z + l.dz * l.last;
      const nx = Math.max(Math.min(l.x, ex), Math.min(Math.max(l.x, ex), cx)), nz = Math.max(Math.min(l.z, ez), Math.min(Math.max(l.z, ez), cz));
      if (Math.abs(nx - cx) <= 1 && Math.abs(nz - cz) <= 1) return true;
    }
    return false;
  };
  for (let i = 0; i < 5; i++) if (stops(i)) return null;
  let stones = 0, last = 0;
  for (let i = 0; !stops(i); i++) {
    if (i % 2) continue;
    stones++; last = i;
    if ((!runOn && stones === count) || stones === STONES_MAX) break;
  }
  return { x: fx, z: fz, dx, dz, last, shore: [sx, sz] };
}

/** The line of the crossing of a region, or null where it has none. */
export function crossingLine(rx: number, rz: number, seed: number, cl: Climate, gen: number, raw = false): Line | null {
  const t = CROSSING, k = `${rx},${rz},${seed},${gen},${raw ? 1 : 0}`;
  const hit = lines.get(k);
  if (hit !== undefined) return hit;
  const o = raw ? structBase(t, rx, rz, seed, cl, gen) : structAt(t, rx, rz, seed, cl, gen);
  const l = o ? walkLine(t, rx, rz, o[0], o[2], seed, cl, gen, raw) : null;
  if (lines.size > 20000) lines.clear();
  lines.set(k, l);
  return l;
}

export const CROSSING: StructType = {
  key: 'crossing', dim: 0, cell: 16, chance: 0.5, radius: 2, salt: 157, y: SEA, since: GEN_TRACES, site: true, walks: true, long: true, reach: 240,
  fits(x, z, cl, seed, gen, base) { return !!cl && !!walkLine(this, region(this, x), region(this, z), x, z, seed, cl, gen, base); },
  sight: { dist: 12, near: 48, point(o, cl, seed, gen) { const l = cl && crossingLine(region(CROSSING, o[0]), region(CROSSING, o[2]), seed, cl, gen); return l ? [l.x, SEA, l.z] : null; } },
  build(w, x, _y, z, _r, cl, seed, gen) {
    const l = crossingLine(region(this, x), region(this, z), seed, cl!, gen);
    if (!l) return;
    for (let i = 0; i <= l.last; i += 2) w.set(l.x + l.dx * i, SEA, l.z + l.dz * i, B.wardstone);
    w.set(l.x + l.dx * l.last, SEA + 1, l.z + l.dz * l.last, B.wardstone);
  },
};

// ---- pan -----------------------------------------------------------------------------------

const VILLAGE_NEAR = 160;
/** A pan is clean where the origin of a village lies within 160 strides. */
export function panClean(x: number, z: number, seed: number, cl: Climate, gen: number): boolean {
  const v = structRow('village')!;
  return regionsNear(v, x, z, VILLAGE_NEAR, (rx, rz) => { const o = structAt(v, rx, rz, seed, cl, gen); return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 <= VILLAGE_NEAR * VILLAGE_NEAR; });
}
/** Every cell from `y0` up to BUILD_MAX of a column is air. */
function clearUp(w: ChunkWriter, x: number, y0: number, z: number): void {
  if (!w.inside(x, 0, z)) return;
  for (let y = y0; y <= BUILD_MAX; y++) w.set(x, y, z, 0);
}

export const PAN: StructType = {
  key: 'pan', dim: 0, cell: 5, chance: 0.6, radius: 5, salt: 163, y: 'surface', since: GEN_TRACES, site: true, sight: { dist: 12 },
  fits(x, z, cl) {
    if (!cl || cl.biomeAt(x, z) !== BIOME.beach) return false;
    const h = cl.heightAt(x, z);
    if (h < SEA || h > SEA + 2) return false;
    let lo = h, hi = h;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const v = cl.heightAt(x + dx, z + dz); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (hi - lo > 1) return false;
    // the ring a stride outside the rim is shore sand: dry shore or sand country, where the top of the ground is sand
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== 4) continue;
      const b = cl.biomeAt(x + dx, z + dz);
      if ((b !== BIOME.beach && b !== BIOME.desert) || cl.heightAt(x + dx, z + dz) < SEA) return false;
    }
    return true;
  },
  build(w, x, y, z, _r, cl, seed, gen) {
    const clean = panClean(x, z, seed, cl!, gen);
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const rim = Math.max(Math.abs(dx), Math.abs(dz)) === 3, cx = x + dx, cz = z + dz;
      for (let k = rim ? 1 : 2; k <= 3; k++) w.set(cx, y - k, cz, B.sandstone);
      if (rim) w.set(cx, y, cz, B.sandstone);
      else { w.set(cx, y - 1, cz, clean ? B.salt_crust : B.sandstone); w.set(cx, y, cz, clean ? 0 : B.sand); }
      clearUp(w, cx, y + 1, cz);
    }
  },
};

// ---- fold ----------------------------------------------------------------------------------

/** A fold's two runs: the turn (the first run's direction; the second goes along the next of the four) and the length
 *  of each, as the build draws them. */
export function foldRuns(x: number, z: number, seed: number): { turn: number; n: [number, number] } {
  const rx = region(FOLD, x), rz = region(FOLD, z), r = mulberry32(hashInt(rx, FOLD.salt, rz, seed));
  const n1 = 5 + Math.floor(r() * 5), n2 = 5 + Math.floor(r() * 5);
  return { turn: Math.floor(hash01(rx, FOLD.salt + 3, rz, seed) * 4), n: [n1, n2] };
}

export const FOLD: StructType = {
  key: 'fold', dim: 0, cell: 6, chance: 0.5, radius: 10, salt: 167, y: 'surface', since: GEN_TRACES, site: true, sight: { dist: 12 },
  fits(x, z, cl, seed) {
    if (!cl || cl.biomeAt(x, z) !== BIOME.plains) return false;
    const h = cl.heightAt(x, z), { turn } = foldRuns(x, z, seed), a = DIRS[turn], b = DIRS[(turn + 1) % 4];
    const cols: [number, number][] = [[x + a[0] + b[0], z + a[1] + b[1]]];
    for (let i = 0; i <= 8; i++) cols.push([x + a[0] * i, z + a[1] * i], [x + b[0] * i, z + b[1] * i]);
    return cols.every(([cx, cz]) => { const v = cl.heightAt(cx, cz); return v > SEA && Math.abs(v - h) <= 2; });
  },
  build(w, x, _y, z, _r, cl, seed) {
    const { turn, n } = foldRuns(x, z, seed);
    for (let k = 0; k < 2; k++) {
      const [dx, dz] = DIRS[(turn + k) % 4];
      for (let i = 0; i < n[k]; i++) {
        const cx = x + dx * i, cz = z + dz * i;
        if (!w.inside(cx, 0, cz)) continue;
        const h = cl!.heightAt(cx, cz);
        w.set(cx, h + 1, cz, B.cobble); w.set(cx, h + 2, cz, B.cobble);
      }
    }
    const a = DIRS[turn], b = DIRS[(turn + 1) % 4], ox = x + a[0] + b[0], oz = z + a[1] + b[1];
    stampTree(w, 0, ox, cl!.heightAt(ox, oz), oz, seed);
  },
};

// ---- lone_tree -----------------------------------------------------------------------------

const TREE_KEYS = ['oak', 'pine', 'pale', 'kapok', 'rose', 'star'];
let woody: Uint8Array | null = null;
/** The leaves and logs of every kind of tree, which the round of a lone tree is cleared of. */
function isWoody(id: number): boolean {
  if (!woody) { woody = new Uint8Array(256); for (const k of TREE_KEYS) { woody[B[k + '_leaves']] = 1; woody[B[k + '_log']] = 1; } }
  return woody[id] === 1;
}
/** The island tree a lone tree is, as the island generator stamps one (dims.ts), drawn from the row's own `r`: the
 *  trunk's height and the cells of the crown over the trunk's top, as offsets from the cell over the top. */
export function loneTree(x: number, z: number, seed: number): { th: number; crown: Vec3[] } {
  const r = mulberry32(hashInt(region(LONE_TREE, x), LONE_TREE.salt, region(LONE_TREE, z), seed)), th = 4 + ((r() * 4) | 0), crown: Vec3[] = [];
  for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const d = (dx * dx + dz * dz) / 8.5 + (dy * dy) / 4.6;
    if (d <= 1 && !(d > 0.6 && r() < 0.3)) crown.push([dx, th + 1 + dy, dz]);
  }
  return { th, crown };
}
/** Every column the crown hangs over has, in the cell over its top, the light of a leaf within four steps: the light
 *  the spawn test (src/sim/spawn.ts) refuses a feeder in, as the simulation reckons light (src/sim/light.ts). A leaf
 *  counts only where it stands clear over its own column's ground and plants, and only the crown's own light counts. */
function lightUnder(x: number, z: number, cl: Climate, seed: number): boolean {
  const { th, crown } = loneTree(x, z, seed), h0 = cl.heightAt(x, z), hs = new Map<number, number>();
  const ht = (dx: number, dz: number): number => { const k = dx * 16 + dz; let v = hs.get(k); if (v === undefined) { v = cl.heightAt(x + dx, z + dz); hs.set(k, v); } return v; };
  const leaves = crown.map(([dx, dy, dz]) => [dx, h0 + dy, dz]).filter(([dx, y, dz]) => y > ht(dx, dz) + 1 && !(dx === 0 && dz === 0 && y <= h0 + th));
  const under = new Set(leaves.map(([dx, , dz]) => dx * 16 + dz));
  for (const k of under) {
    const dx = Math.round(k / 16), dz = k - dx * 16, y = ht(dx, dz) + 1;
    if (!leaves.some(([lx, ly, lz]) => Math.abs(lx - dx) + Math.abs(ly - y) + Math.abs(lz - dz) <= 4)) return false;
  }
  return true;
}

export const LONE_TREE: StructType = {
  key: 'lone_tree', dim: 0, cell: 10, chance: 0.5, radius: 8, salt: 173, y: 'surface', dry: true, since: GEN_TRACES, site: true, sight: { dist: 12 },
  fits(x, z, cl, seed) { return !!cl && cl.biomeAt(x, z) === BIOME.bloomvale && lightUnder(x, z, cl, seed); },
  build(w, x, _y, z, _r, cl, seed) {
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      const d = dx * dx + dz * dz, cx = x + dx, cz = z + dz;
      if (d > 36 || !w.inside(cx, 0, cz)) continue;
      const h = cl!.heightAt(cx, cz);
      for (let y = h + 1; y <= BUILD_MAX; y++) if (isWoody(w.get(cx, y, cz))) w.set(cx, y, cz, 0);
      if (d > 9 && w.get(cx, h, cz) === B.grass) w.set(cx, h + 1, cz, (dx + dz) % 2 === 0 ? B.flower_white : B.flower_blue);
    }
    for (const [dx, dz, f] of [[4, 0, B.flower_white], [-4, 1, B.flower_blue]]) {
      const h = cl!.heightAt(x + dx, z + dz);
      w.set(x + dx, h, z + dz, B.grass); w.set(x + dx, h + 1, z + dz, f);
    }
    const { th, crown } = loneTree(x, z, seed), h0 = cl!.heightAt(x, z);
    for (const [dx, dy, dz] of crown) w.soft(x + dx, h0 + dy, z + dz, B.star_leaves);
    for (let k = 1; k <= th; k++) w.set(x, h0 + k, z, B.star_log);
  },
};

// ---- prints --------------------------------------------------------------------------------

/** The four directions and the four between them. */
export const DIRS8: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
/** The direction and the count of a line of prints, as the build draws them. */
export function printsLine(x: number, z: number, seed: number): { d: [number, number]; count: number } {
  const r = mulberry32(hashInt(region(PRINTS, x), PRINTS.salt, region(PRINTS, z), seed));
  const d = DIRS8[Math.floor(r() * 8)];
  return { d, count: 7 + Math.floor(r() * 7) };
}

export const PRINTS: StructType = {
  key: 'prints', dim: 0, cell: 4, chance: 0.5, radius: 19, salt: 179, y: 'surface', since: GEN_TRACES, site: true, sight: { dist: 12 },
  fits(x, z, cl, seed, gen, base) {
    if (!cl) return false;
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      if (dx * dx + dz * dz > 36) continue;
      if (cl.biomeAt(x + dx, z + dz) !== BIOME.tundra || cl.heightAt(x + dx, z + dz) <= SEA) return false;
    }
    // the draw that stands a pine on a column of tundra (overworld.ts, the trees)
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (hash01(x + dx, 20, z + dz, seed) < 0.003) return false;
    if (base) return true;
    const rx = region(this, x), rz = region(this, z);
    for (let qz = rz - 1; qz <= rz + 1; qz++) for (let qx = rx - 1; qx <= rx + 1; qx++) {
      if (qx === rx && qz === rz) continue;
      const o = structBase(this, qx, qz, seed, cl, gen);
      if (o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < 32 * 32) return false;
    }
    return true;
  },
  build(w, x, _y, z, _r, cl, seed) {
    const { d, count } = printsLine(x, z, seed);
    for (let i = 0; i < count; i++) {
      const cx = x + d[0] * i, cz = z + d[1] * i;
      if (i >= 3 && cl!.biomeAt(cx, cz) !== BIOME.tundra) break;
      if (!w.inside(cx, 0, cz)) continue;
      const h = cl!.heightAt(cx, cz);
      if (i < 3) { w.set(cx, h, cz, B.snowy_grass); w.set(cx, h + 1, cz, B.snow_prints); continue; }
      const top = w.get(cx, h, cz);
      if (top === B.snowy_grass || top === B.snow) w.set(cx, h + 1, cz, B.snow_prints);
    }
  },
};

// ---- fire_ring -----------------------------------------------------------------------------

export interface FireHouse { hx: number; hz: number; face: number }
/** The houses and the three stacks of fuel of a fire ring, as the build draws them: each stack as the column of its
 *  corner nearest the fire and the signs of the steps outward. */
export function fireRing(x: number, z: number, seed: number): { houses: FireHouse[]; stacks: { cx: number; cz: number; sx: number; sz: number; log: number }[] } {
  const r = mulberry32(hashInt(region(FIRE_RING, x), FIRE_RING.salt, region(FIRE_RING, z), seed));
  const n = 6 + Math.floor(r() * 5), a0 = r() * Math.PI * 2, part = (Math.PI * 2) / n, houses: FireHouse[] = [];
  for (let i = 0; i < n; i++) {
    const b = a0 + i * part, c = Math.cos(b), s = Math.sin(b);
    // the door faces the fire, by the larger part of the way to it, as a village's houses face the well
    houses.push({ hx: x + Math.round(c * 11), hz: z + Math.round(s * 11), face: Math.abs(c) > Math.abs(s) ? (c > 0 ? 1 : 0) : s > 0 ? 3 : 2 });
  }
  const stacks = [0, Math.floor(n / 3), Math.floor((2 * n) / 3)].map((i, k) => {
    const a = a0 + (i + 0.5) * part, c = Math.cos(a), s = Math.sin(a);
    return { cx: x + Math.round(c * 6), cz: z + Math.round(s * 6), sx: c < 0 ? -1 : 1, sz: s < 0 ? -1 : 1, log: k < 2 ? B.kapok_log : B.oak_log };
  });
  return { houses, stacks };
}
const FIRE_CLEAR = 64, DUNGEON_SQUARE = 44;

export const FIRE_RING: StructType = {
  key: 'fire_ring', dim: 0, cell: 20, chance: 0.6, radius: 16, salt: 191, y: 'surface', dry: true, since: GEN_TRACES, site: true,
  sight: { dist: 16, point: (o) => [o[0], o[1] + 1, o[2]] },
  fits(x, z, cl, seed, gen) {
    if (!cl || cl.biomeAt(x, z) !== BIOME.desert) return false;
    const a = cl.heightAt(x + 14, z), b = cl.heightAt(x - 14, z), c = cl.heightAt(x, z + 14), d = cl.heightAt(x, z - 14);
    if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 9 || Math.min(a, b, c, d) < SEA) return false;
    for (const u of STRUCTS) {
      if (u.dim !== 0 || (u.since ?? 1) > gen) continue;
      // a dungeon's chest and crates lie within 27 of its origin in x and in z, so none lies under the ring
      if (u.key === 'dungeon') { if (regionsNear(u, x, z, DUNGEON_SQUARE * 1.5, (rx, rz) => { const o = structAt(u, rx, rz, seed, cl, gen); return !!o && Math.abs(o[0] - x) <= DUNGEON_SQUARE && Math.abs(o[2] - z) <= DUNGEON_SQUARE; })) return false; continue; }
      if (!(u.key === 'village' || u.key === 'ruin' || u.key.startsWith('arena'))) continue;
      if (regionsNear(u, x, z, FIRE_CLEAR, (rx, rz) => { const o = structAt(u, rx, rz, seed, cl, gen); return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < FIRE_CLEAR * FIRE_CLEAR; })) return false;
    }
    return true;
  },
  build(w, x, y, z, _r, cl, seed) {
    for (let dz = -15; dz <= 15; dz++) for (let dx = -15; dx <= 15; dx++) {
      const d = dx * dx + dz * dz, cx = x + dx, cz = z + dz;
      if (d > 225 || !w.inside(cx, 0, cz)) continue;
      const h = cl!.heightAt(cx, cz);
      for (let k = Math.min(y - 4, h + 1); k <= y - 1; k++) w.set(cx, k, cz, B.sandstone);
      w.set(cx, y, cz, d <= 25 ? B.ash_glass : B.sand);
      clearUp(w, cx, y + 1, cz);
    }
    w.set(x, y + 1, z, B.great_fire); w.ent(x, y + 1, z, 'fire');
    const { houses, stacks } = fireRing(x, z, seed);
    for (const { hx, hz, face } of houses) {
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        w.set(hx + dx, y, hz + dz, B.sandstone); w.set(hx + dx, y + 3, hz + dz, B.sandstone);
        for (let k = 1; k <= 2; k++) w.set(hx + dx, y + k, hz + dz, edge ? B.sandstone_bricks : 0);
      }
      const ox = face === 0 ? 2 : face === 1 ? -2 : 0, oz = face === 2 ? 2 : face === 3 ? -2 : 0, door = face < 2 ? B.door_z : B.door_x;
      w.set(hx + ox, y + 1, hz + oz, door); w.set(hx + ox, y + 2, hz + oz, door);
    }
    for (const s of stacks) for (const [a, b] of [[0, 0], [s.sx, 0], [0, s.sz], [s.sx, s.sz]]) for (let k = 1; k <= 2; k++) w.set(s.cx + a, y + k, s.cz + b, s.log);
  },
};

// ---- tree_floor ----------------------------------------------------------------------------

let logs: Uint8Array | null = null;
const isLog = (id: number): boolean => {
  if (!logs) { logs = new Uint8Array(256); for (const k of TREE_KEYS) logs[B[k + '_log']] = 1; }
  return logs[id] === 1;
};
/** The height of a tree floor over the ground at its origin, as the build draws it. */
export function treeFloorRise(x: number, z: number, seed: number): number {
  return 7 + Math.floor(mulberry32(hashInt(region(TREE_FLOOR, x), TREE_FLOOR.salt, region(TREE_FLOOR, z), seed))() * 4);
}

export const TREE_FLOOR: StructType = {
  key: 'tree_floor', dim: 0, cell: 6, chance: 0.5, radius: 4, salt: 197, y: 'surface', dry: true, since: GEN_TRACES, site: true, sight: { dist: 12 },
  fits(x, z, cl) {
    if (!cl || cl.biomeAt(x, z) !== BIOME.jungle) return false;
    const h = cl.heightAt(x, z);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(cl.heightAt(x + dx, z + dz) - h) > 2) return false;
    return true;
  },
  build(w, x, _y, z, _r, cl, seed) {
    const F = cl!.heightAt(x, z) + treeFloorRise(x, z, seed);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const cx = x + dx, cz = z + dz;
      if (!w.inside(cx, 0, cz)) continue;
      if (!isLog(w.get(cx, F, cz))) w.set(cx, F, cz, B.kapok_planks);
      for (let k = 1; k <= 3; k++) if (BLOCK_KEYS[w.get(cx, F + k, cz)]?.endsWith('_leaves')) w.set(cx, F + k, cz, 0);
    }
    for (const [dx, dz, id] of [[-2, -2, B.lantern], [1, 0, B.crate], [1, 1, B.bedroll]]) { w.set(x + dx, F, z + dz, B.kapok_planks); w.set(x + dx, F + 1, z + dz, id); }
    w.ent(x + 1, F + 1, z, 'crate', 'crate');
  },
};

// ---- quarry --------------------------------------------------------------------------------

/** The cut of a quarry: `d`, the direction of the most rise to 8 strides out (the first on a tie), and `p`, that
 *  direction turned a quarter to the left. A cell of the cut is `origin + a d + b p`. */
export function quarryAxes(x: number, z: number, cl: Climate): { d: [number, number]; p: [number, number]; rise: number } {
  const y = cl.heightAt(x, z);
  let best = 0, rise = -Infinity;
  for (let i = 0; i < 4; i++) { const v = cl.heightAt(x + DIRS[i][0] * 8, z + DIRS[i][1] * 8) - y; if (v > rise) { rise = v; best = i; } }
  return { d: DIRS[best], p: DIRS[(best + 3) % 4], rise };
}

export const QUARRY: StructType = {
  key: 'quarry', dim: 0, cell: 8, chance: 0.5, radius: 9, salt: 211, y: 'surface', since: GEN_TRACES, site: true, sight: { dist: 12 },
  fits(x, z, cl) {
    if (!cl || cl.biomeAt(x, z) !== BIOME.crags) return false;
    const y = cl.heightAt(x, z);
    if (y < SEA + 20) return false;
    const { d, p, rise } = quarryAxes(x, z, cl);
    if (rise < 5) return false;
    for (let b = -3; b <= 3; b++) if (cl.heightAt(x + 7 * d[0] + b * p[0], z + 7 * d[1] + b * p[1]) < y + 3) return false;
    return true;
  },
  build(w, x, y, z, _r, cl) {
    const { d, p } = quarryAxes(x, z, cl!), at = (a: number, b: number): [number, number] => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
    for (let a = 1; a <= 6; a++) for (let b = -3; b <= 3; b++) {
      const [cx, cz] = at(a, b);
      if (!w.inside(cx, 0, cz)) continue;
      const h = cl!.heightAt(cx, cz);
      for (let k = h + 1; k <= y; k++) w.set(cx, k, cz, B.stone);
      w.set(cx, y, cz, B.stone);
      clearUp(w, cx, y + 1, cz);
    }
    const face = (a: number, b: number): void => {
      const [cx, cz] = at(a, b);
      if (!w.inside(cx, 0, cz)) return;
      const h = cl!.heightAt(cx, cz);
      for (let k = y + 1; k <= h; k++) w.set(cx, k, cz, B.stone);
    };
    for (let b = -4; b <= 4; b++) face(7, b);
    for (let a = 1; a <= 6; a++) { face(a, -4); face(a, 4); }
    const [rx, rz] = at(1, 0);
    w.set(rx, y + 1, rz, B.rough_block);
  },
};

// ---- column --------------------------------------------------------------------------------

const COLUMN_TOP = BUILD_MAX - 8;
/** The column of a summit: the moved origin (the highest column within 6 strides, the first in a scan from -6 to 6, z
 *  then x, on a tie), its ground `h`, and the height of the column, cut short at COLUMN_TOP. */
export function summitColumn(x: number, z: number, cl: Climate, seed: number): { x: number; z: number; h: number; n: number } {
  let mx = x, mz = z, h = -1;
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { const v = cl.heightAt(x + dx, z + dz); if (v > h) { h = v; mx = x + dx; mz = z + dz; } }
  const n = 30 + Math.floor(mulberry32(hashInt(region(COLUMN, x), COLUMN.salt, region(COLUMN, z), seed))() * 41);
  return { x: mx, z: mz, h, n: Math.min(n, COLUMN_TOP - h) };
}

export const COLUMN: StructType = {
  key: 'column', dim: 0, cell: 8, chance: 0.4, radius: 8, salt: 223, y: 'surface', since: GEN_TRACES, site: true,
  sight: { dist: 12, point: (o, cl, seed) => { const c = summitColumn(o[0], o[2], cl!, seed); return [c.x, c.h + 1, c.z]; } },
  fits(x, z, cl, seed) {
    if (!cl || cl.biomeAt(x, z) !== BIOME.peaks) return false;
    // the column stands ten high at the least, and the bedroll and the torch beside its foot lie no more than two
    // below its lowest piece
    const c = summitColumn(x, z, cl, seed);
    if (c.n < 10 || cl.heightAt(c.x + 1, c.z) < c.h - 2 || cl.heightAt(c.x - 1, c.z) < c.h - 2) return false;
    // and it is a summit: no ground within six strides of the moved origin stands higher
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) if (cl.heightAt(c.x + dx, c.z + dz) > c.h) return false;
    return true;
  },
  build(w, x, _y, z, _r, cl, seed) {
    const c = summitColumn(x, z, cl!, seed);
    for (let k = 1; k <= c.n; k++) w.set(c.x, c.h + k, c.z, B.cobble);
    w.set(c.x + 1, cl!.heightAt(c.x + 1, c.z) + 1, c.z, B.bedroll);
    w.set(c.x - 1, cl!.heightAt(c.x - 1, c.z) + 1, c.z, B.torch);
  },
};

// ---- shaft ---------------------------------------------------------------------------------

const SHAFT_SPAWN = 96, SHAFT_DUNGEON = 50;
const SOLID_OPAQUE = (id: number): boolean => T_SOLID[id] === 1 && T_OPAQUE[id] === 1;
/** `T`, one over the highest ground of the sixteen columns of a shaft and its ring. */
export function shaftTop(x: number, z: number, cl: Climate): number {
  let h = -1;
  for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) h = Math.max(h, cl.heightAt(x + dx, z + dz));
  return h + 1;
}

export const SHAFT: StructType = {
  key: 'shaft', dim: 0, cell: 16, chance: 0.4, radius: 3, salt: 233, y: 'surface', dry: true, since: GEN_TRACES, site: true,
  sight: { dist: 12, point: (o, cl) => [o[0], cl!.heightAt(o[0], o[2]) + 1, o[2]] },
  fits(x, z, cl, seed, gen) {
    if (!cl) return false;
    const bio = cl.biomeAt(x, z);
    if (bio === BIOME.ocean || bio === BIOME.beach || bio === BIOME.swamp) return false;
    let lo = Infinity, hi = -Infinity;
    for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) { const h = cl.heightAt(x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (hi - lo > 1) return false;
    const sp = cl.spawn;
    if ((sp[0] - x) ** 2 + (sp[1] - z) ** 2 < SHAFT_SPAWN * SHAFT_SPAWN) return false;
    const du = structRow('dungeon')!;
    return !regionsNear(du, x, z, SHAFT_DUNGEON, (rx, rz) => { const o = structAt(du, rx, rz, seed, cl, gen); return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < SHAFT_DUNGEON * SHAFT_DUNGEON; });
  },
  build(w, x, _y, z, _r, cl) {
    const T = shaftTop(x, z, cl!);
    for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) {
      const cx = x + dx, cz = z + dz;
      if (!w.inside(cx, 0, cz)) continue;
      const h = cl!.heightAt(cx, cz), shaft = dx >= 0 && dx <= 1 && dz >= 0 && dz <= 1;
      for (let y = h + 1; y <= BUILD_MAX; y++) if (isWoody(w.get(cx, y, cz))) w.set(cx, y, cz, 0);
      if (shaft) {
        for (let y = h + 1; y <= T; y++) w.set(cx, y, cz, 0);
        let y = h;
        for (; y > 0 && w.get(cx, y, cz) !== B.bedrock; y--) w.set(cx, y, cz, 0);
        if (dx === 0 && dz === 0) { w.set(cx, y + 1, cz, B.chest); w.ent(cx, y + 1, cz, 'chest', 'shaft'); }
        continue;
      }
      for (let y = 1; y < T; y++) if (!SOLID_OPAQUE(w.get(cx, y, cz))) w.set(cx, y, cz, B.wardstone);
      w.set(cx, T, cz, B.wardstone);
    }
  },
};

// ---- stump ---------------------------------------------------------------------------------

/** A column of the islands where the generator raises a spire of crystal (dims.ts): shard country, island turf on top
 *  over the highest cloud, and the spire's draw. */
export function spireColumn(seed: number, wx: number, wz: number): { top: number } | null {
  const c = skyColumn(seed, wx, wz);
  return c.shards && c.turf && c.top > 108 && hash01(wx, 5, wz, seed) < 0.03 ? c : null;
}

export const STUMP: StructType = {
  key: 'stump', dim: 2, cell: 3, chance: 0.8, radius: 4, salt: 229, y: 150, since: GEN_TRACES, site: true,
  sight: {
    dist: 12,
    point(o, _cl, seed) {
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dz * dz > 9) continue;
        const c = spireColumn(seed, o[0] + dx, o[2] + dz);
        if (c) return [o[0] + dx, c.top + 1, o[2] + dz];
      }
      return null;
    },
  },
  fits(x, z, _cl, seed, gen) {
    let near = 0, ring = 0;
    for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
      const d = dx * dx + dz * dz;
      if (d > 81) continue;
      if (!skyOf(seed).shards(x + dx, z + dz)) return false;
      if (d <= 36 && spireColumn(seed, x + dx, z + dz)) { if (d <= 9) near++; else ring++; }
    }
    if (near < 2 || ring < 1) return false;
    const c2 = structRow('cache2')!;
    return !regionsNear(c2, x, z, 12, (rx, rz) => { const o = structAt(c2, rx, rz, seed, null, gen); return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 <= 144; });
  },
  build(w, x, _y, z) {
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const cx = x + dx, cz = z + dz;
      if (dx * dx + dz * dz > 9 || !w.inside(cx, 0, cz)) continue;
      let inRun = false;
      for (let y = 90; y <= 200; y++) {
        if (w.get(cx, y, cz) !== B.prism_crystal) { inRun = false; continue; }
        if (inRun) w.set(cx, y, cz, 0);
        else inRun = true;
      }
    }
  },
};

// ---- lamp_row ------------------------------------------------------------------------------

const ROUND = 18, LAMPS = [10, 14, 18];
/** What a vault's row keeps clear of: the rounds of the killing floors of the hollow near it, and the cells of the
 *  vault of the next region along z. */
function lampBounds(x: number, z: number, seed: number, gen: number): { round(cx: number, cz: number): boolean; vault(cx: number, cy: number, cz: number): boolean } {
  const a4 = structRow('arena4')!, c1 = structRow('cache1')!, floors: Vec3[] = [];
  regionsNear(a4, x, z, LAMP_ROW.reach! + ROUND, (rx, rz) => { const o = structAt(a4, rx, rz, seed, null, gen); if (o) floors.push(o); return false; });
  const n = structAt(c1, region(c1, x), region(c1, z) + 1, seed, null, gen);
  return {
    round: (cx, cz) => floors.some((o) => (cx - o[0]) ** 2 + (cz - o[2]) ** 2 <= ROUND * ROUND),
    vault: (cx, cy, cz) => !!n && Math.abs(cx - n[0]) <= 3 && Math.abs(cz - n[2]) <= 3 && cy >= n[1] - 1 && cy <= n[1] + 4,
  };
}
const KEEP = (id: number): boolean => id === B.wardstone || id === B.chest || id === B.brood_nest;
/** The vault at (x, y, z) has its row to see: the whole passage, its three lamps and the rock over them lie outside
 *  every round and every cell of the next vault, so all of it is built as the row gives it. */
export function lampRowSeen(x: number, y: number, z: number, seed: number, gen: number): boolean {
  const b = lampBounds(x, z, seed, gen);
  for (let dz = 4; dz <= 23; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (b.round(x + dx, z + dz)) return false;
    for (let k = 0; k <= 3; k++) if ((k < 3 || dx === 0) && b.vault(x + dx, y + k, z + dz)) return false;
  }
  return true;
}

export const LAMP_ROW: StructType = {
  key: 'lamp_row', dim: 1, cell: 6, chance: 0.6, radius: 5, salt: 137, y: 'under', since: GEN_TRACES, long: true, reach: 24,
  fits(x, z, cl, seed, gen, base) { return structRow('cache1')!.fits!(x, z, cl, seed, gen, base); },
  sight: { dist: 12, near: 10, point: (o, _cl, seed, gen) => (lampRowSeen(o[0], o[1], o[2], seed, gen) ? [o[0], o[1] + 2, o[2] + 10] : null) },
  build(w, x, y, z, _r, _cl, seed, gen) {
    const b = lampBounds(x, z, seed, gen);
    for (let dz = 4; dz <= 23; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cx = x + dx, cz = z + dz;
      if (!w.inside(cx, 0, cz) || b.round(cx, cz)) continue;
      // the passage takes the growth it crosses, lamp fungus with it, so that no lamp in it was not hung there
      for (let k = 0; k <= 2; k++) if (!b.vault(cx, y + k, cz) && !KEEP(w.get(cx, y + k, cz))) w.set(cx, y + k, cz, 0);
    }
    for (const dz of LAMPS) {
      const cz = z + dz;
      if (!w.inside(x, 0, cz) || b.round(x, cz)) continue;
      if (!b.vault(x, y + 2, cz)) w.set(x, y + 2, cz, B.sporelamp);
      if (!b.vault(x, y + 3, cz) && !KEEP(w.get(x, y + 3, cz))) w.set(x, y + 3, cz, B.gloomstone);
    }
  },
};
