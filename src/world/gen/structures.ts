// Structure placement. Each structure type owns a coarse grid of regions; a region hashes to at
// most one origin, kept away from the region's edges, so any chunk can decide which structures
// overlap it (and the guide can locate the nearest one) from the seed alone.
import { SEA } from '../../core/constants';
import { hash01, hashInt, mulberry32 } from '../../core/noise';
import { B, T_SOLID } from '../../data/blocks';
import { BIOME } from '../../data/biomes';
import type { Climate } from './climate';
import { COLUMN, CROSSING, DIRS, FIRE_RING, FOLD, LAMP_ROW, LONE_TREE, PAN, PRINTS, QUARRY, SHAFT, STUMP, TREE_FLOOR, quarryAxes } from './traces';
import { stampTree } from './overworld';
import { skyColumn, skyOf } from './sky';
import { buildStore, planAt, regionOf, sealDungeon, storePlan, storeRoomAt, type StorePlan } from './stores';
import { placeLandmarksInChunk } from './landmarks';
import { placeDungeonsInChunk } from './dungeons';
import { placeCavernsInChunk } from './caverns';
import { placeSkyIslandsInChunk } from './skyIslands';
import { placeMonolithsInChunk } from './monoliths';
import type { ChunkWriter } from './types';

export { crossingLine, fireRing, foldRuns, iceAt, lampRowSeen, loneTree, panClean, printsLine, quarryAxes, shaftTop, spireColumn, summitColumn, treeFloorRise, DIRS, DIRS8 } from './traces';

type Rnd = () => number;
export type Vec3 = [number, number, number];
export interface StructType {
  key: string; dim: number; cell: number; chance: number; radius: number; salt: number;
  y: 'surface' | 'under' | number; biomes?: number[]; dry?: boolean;
  /** The generator version that first builds the row (1 when absent). A world made with an older version has none of it. */
  since?: number;
  /** A site of plan A: no origin within 40 strides of a `village`, a `ruin` or an arena of its realm, nor on the living
   *  ground within 48 of the spawn, nor near another site of the living ground (`apart`). */
  site?: boolean;
  /** A site that keeps clear of the others in its own walk and so takes no part in `apart` (`crossing`). */
  walks?: boolean;
  /** `reach`: the farthest any cell it writes lies from its origin, less than a region's width. Built from the regions of
   *  the chunk and its eight neighbours. */
  long?: boolean; reach?: number;
  /** Once x and z are drawn: false and the region has no origin. `base`: the test as another origin of the row asks
   *  it, without the part that looks at the row's own origins in other regions. */
  fits?(x: number, z: number, cl: Climate | null, seed: number, gen: number, base: boolean): boolean;
  /** Where the crew comes on it: the event of `cx:site:<key>.seen` fires within `dist` strides of `point` (the origin when
   *  absent; null where the build has not set what its sight names), in worlds of generator version `since` or later.
   *  `near`: the farthest `point` lies from the origin in x and in z, so that a region whose drawn place is farther off is
   *  passed over without the rest of its test; a row with a point and no `near` has every region within reach tested. */
  sight?: { dist: number; since?: number; near?: number; point?(o: Vec3, cl: Climate | null, seed: number, gen: number): Vec3 | null };
  build(w: ChunkWriter, x: number, y: number, z: number, r: Rnd, cl: Climate | null, seed: number, gen: number): void;
}

// ---- helpers ------------------------------------------------------------------------
function disc(w: ChunkWriter, x: number, y: number, z: number, R: number, id: number, alt = 0, r?: Rnd, altP = 0): void {
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dz * dz > R * R + R) continue;
    const useAlt = alt && r ? r() < altP : false;
    w.set(x + dx, y, z + dz, useAlt ? alt : id);
  }
}
/** Level a circular site: foundation below, floor at y, open air above. */
function pad(w: ChunkWriter, x: number, y: number, z: number, R: number, floor: number, alt: number, r: Rnd, altP: number, under = B.stone, clear = 16): void {
  for (let dz = -R - 1; dz <= R + 1; dz++) for (let dx = -R - 1; dx <= R + 1; dx++) {
    const d = dx * dx + dz * dz, edge = d > R * R + R;
    if (d > (R + 1) * (R + 1) + R) continue;
    const pick = r() < altP ? alt : floor;
    if (!w.inside(x + dx, y, z + dz)) continue;
    for (let k = 1; k <= 7; k++) w.set(x + dx, y - k, z + dz, under);
    w.set(x + dx, y, z + dz, edge ? under : pick);
    for (let k = 1; k <= clear; k++) w.set(x + dx, y + k, z + dz, 0);
  }
}
function pillar(w: ChunkWriter, x: number, y: number, z: number, h: number, id: number, cap = 0): void {
  for (let k = 1; k <= h; k++) w.set(x, y + k, z, id);
  if (cap) w.set(x, y + h + 1, z, cap);
}
function ringOf(n: number, R: number, fn: (dx: number, dz: number, i: number) => void, phase = 0): void {
  for (let i = 0; i < n; i++) { const a = phase + (i / n) * Math.PI * 2; fn(Math.round(Math.cos(a) * R), Math.round(Math.sin(a) * R), i); }
}
/** The sight point of a killing floor: its stone, `dy` over the origin. */
const stoneOn = (dy: number) => (o: Vec3): Vec3 => [o[0], o[1] + dy, o[2]];
function dais(w: ChunkWriter, x: number, y: number, z: number, block: number, altar: number): void {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.set(x + dx, y + 1, z + dz, block);
  w.set(x, y + 2, z, altar);
}

/** `hearth`: a hearthstone in the floor opposite the door, a `ward_core` under it where `core`, and the bedroll or
 *  workbench moved off the line from the door to it (plan A.5). `burned`: the floor round the hearthstone's cell is
 *  burned black (plan A.3 `burned_hearths`). */
export function house(w: ChunkWriter, x: number, y: number, z: number, hw: number, hd: number, face: number, bed: boolean, wall: number, post: number, roof: number, loot: string, burned = false, hearth = false, core = false): void {
  // foundation + floor
  for (let dz = -hd; dz <= hd; dz++) for (let dx = -hw; dx <= hw; dx++) {
    for (let k = 1; k <= 5; k++) w.set(x + dx, y - k, z + dz, B.cobble);
    w.set(x + dx, y, z + dz, B.oak_planks);
    for (let k = 1; k <= 6; k++) w.set(x + dx, y + k, z + dz, 0);
  }
  for (let k = 1; k <= 3; k++) for (let dz = -hd; dz <= hd; dz++) for (let dx = -hw; dx <= hw; dx++) {
    const ex = Math.abs(dx) === hw, ez = Math.abs(dz) === hd;
    if (!ex && !ez) continue;
    const corner = ex && ez, window = k === 2 && !corner && ((ex && dz % 2 === 0) || (ez && dx % 2 === 0));
    w.set(x + dx, y + k, z + dz, corner ? post : window ? B.glass : wall);
  }
  for (let dz = -hd - 1; dz <= hd + 1; dz++) for (let dx = -hw - 1; dx <= hw + 1; dx++) w.set(x + dx, y + 4, z + dz, roof);
  for (let dz = -hd + 1; dz <= hd - 1; dz++) for (let dx = -hw + 1; dx <= hw - 1; dx++) w.set(x + dx, y + 5, z + dz, roof);
  // door on the side facing the village centre (face: 0 +x, 1 -x, 2 +z, 3 -z)
  const dxo = face === 0 ? hw : face === 1 ? -hw : 0, dzo = face === 2 ? hd : face === 3 ? -hd : 0, door = face < 2 ? B.door_z : B.door_x;
  w.set(x + dxo, y + 1, z + dzo, door); w.set(x + dxo, y + 2, z + dzo, door); w.set(x + dxo, y + 3, z + dzo, wall);
  const sx = face === 0 ? 1 : face === 1 ? -1 : 0, sz = face === 2 ? 1 : face === 3 ? -1 : 0;
  for (let k = 1; k <= 2; k++) { w.set(x + dxo + sx * k, y + 1, z + dzo + sz * k, 0); w.set(x + dxo + sx * k, y + 2, z + dzo + sz * k, 0); }
  // furnishings
  const cx = x - sx * (hw - 1) - (sx === 0 ? hw - 1 : 0), cz = z - sz * (hd - 1) - (sz === 0 ? hd - 1 : 0);
  w.set(cx, y + 1, cz, B.crate); w.ent(cx, y + 1, cz, 'crate', loot);
  w.set(x + (sx === 0 ? hw - 1 : -sx * (hw - 1)), y + 1, z + (sz === 0 ? 0 : -sz * (hd - 1)) + (sx === 0 ? 0 : hd - 1), B.lantern);
  const hx = x - sx * (hw - 1), hz = z - sz * (hd - 1);
  if (hearth) {
    w.set(face < 2 ? x : x + 1, y + 1, face < 2 ? z + 1 : z, bed ? B.bedroll : B.workbench);
    w.set(hx, y, hz, B.wardstone);
    if (core) w.set(hx, y - 1, hz, B.ward_core);
  } else w.set(x - sx, y + 1, z - sz, bed ? B.bedroll : B.workbench);
  if (!burned) return;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && w.get(hx + dx, y, hz + dz) === B.oak_planks) w.set(hx + dx, y, hz + dz, B.charred_planks);
}

// ---- structure table -----------------------------------------------------------------
const LANDS = [BIOME.plains, BIOME.forest, BIOME.palewood, BIOME.bloomvale, BIOME.taiga, BIOME.savanna, BIOME.desert];
export const STRUCTS: StructType[] = [
  // the sites of plan A.3 on the living ground, in the order A.1 fixes, ahead of the village
  CROSSING, PAN, FOLD, LONE_TREE, PRINTS, FIRE_RING, TREE_FLOOR, QUARRY, COLUMN, SHAFT,
  { key: 'village', dim: 0, cell: 20, chance: 0.75, radius: 30, salt: 11, y: 'surface', biomes: LANDS, dry: true, sight: { dist: 12, since: 2 },
    // from step 4 on no ruin or killing floor, stamped after the village, takes part of it
    fits(x, z, cl, seed, gen) { return gen < 2 || !STRUCTS.some((u) => u.dim === 0 && (u.key === 'ruin' || u.key.startsWith('arena')) && regionsNear(u, x, z, 32 + u.radius, (rx, rz) => near(structAt(u, rx, rz, seed, cl, gen), x, z, 32 + u.radius + 1))); },
    build(w, x, y, z, r, cl, seed, gen) {
      const bio = cl!.biomeAt(x, z), desert = bio === BIOME.desert, taiga = bio === BIOME.taiga;
      const wall = desert ? B.sandstone_bricks : taiga ? B.pine_planks : B.oak_planks, post = desert ? B.sandstone : taiga ? B.pine_log : B.oak_log, roof = desert ? B.sandstone : B.thatch;
      // well
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const rim = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        for (let k = 1; k <= 4; k++) w.set(x + dx, y - k, z + dz, B.cobble);
        w.set(x + dx, y, z + dz, rim ? B.cobble : B.water); w.set(x + dx, y + 1, z + dz, rim ? B.cobble : 0);
        for (let k = 2; k <= 5; k++) w.set(x + dx, y + k, z + dz, 0);
      }
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { pillar(w, x + dx, y + 1, z + dz, 2, post); }
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) w.set(x + dx, y + 4, z + dz, roof);
      w.set(x, y + 3, z, B.lantern);
      const v = housesOf(x, y, z, r, seed, cl!, gen);
      // from step 4 on a path stops short of the well and of every house, so it breaks no rim, post, wall or door
      const built = (qx: number, qz: number): boolean => gen >= 2 && ((Math.abs(qx - x) <= 2 && Math.abs(qz - z) <= 2) || v.houses.some((o) => Math.abs(qx - o.hx) <= o.hw + 1 && Math.abs(qz - o.hz) <= o.hd + 1));
      for (const h of v.houses) {
        const { a, R, hx, hz, hw } = h;
        house(w, hx, h.hy, hz, hw, h.hd, h.face, h.bed, wall, post, roof, 'village', v.burned, v.hearths, h.core);
        // path back to the well, laid on the natural surface
        const steps = Math.ceil(R);
        for (let s = 3; s < steps - hw; s++) {
          const px = Math.round(x + Math.cos(a) * s), pz = Math.round(z + Math.sin(a) * s);
          for (let o = 0; o <= 1; o++) { const qx = px + (Math.abs(Math.sin(a)) > 0.7 ? o : 0), qz = pz + (Math.abs(Math.sin(a)) > 0.7 ? 0 : o); if (w.inside(qx, 100, qz) && !built(qx, qz)) { const h = cl!.heightAt(qx, qz); if (h >= SEA) { w.set(qx, h, qz, B.path); w.set(qx, h + 1, qz, 0); } } }
        }
      }
    } },
  { key: 'ruin', dim: 0, cell: 8, chance: 0.5, radius: 6, salt: 23, y: 'surface', dry: true, sight: { dist: 12, since: 2 },
    // from step 4 on no killing floor, stamped after the ruin, takes part of it
    fits(x, z, cl, seed, gen) { return gen < 2 || !STRUCTS.some((u) => u.dim === 0 && u.key.startsWith('arena') && regionsNear(u, x, z, 8 + u.radius, (rx, rz) => near(structAt(u, rx, rz, seed, cl, gen), x, z, 8 + u.radius + 1))); },
    build(w, x, y, z, r, _cl, _seed, gen) {
      for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
        const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4, f = r(), hgt = edge ? ((r() * 5) | 0) : 0;
        for (let k = 1; k <= 3; k++) w.set(x + dx, y - k, z + dz, B.cobble);
        w.set(x + dx, y, z + dz, f < 0.35 ? B.moss_stone : f < 0.6 ? B.cobble : B.stone_bricks);
        for (let k = 1; k <= 5; k++) w.set(x + dx, y + k, z + dz, k <= hgt ? (r() < 0.4 ? B.mossy_bricks : B.stone_bricks) : 0);
      }
      w.set(x + 4, y + 1, z, 0); w.set(x + 4, y + 2, z, 0);
      w.set(x - 2, y + 1, z - 2, B.chest); w.ent(x - 2, y + 1, z - 2, 'chest', 'ruin');
      // from step 4 on the nest lies under the floor, in a pit the floor stone was lifted from
      if (r() < 0.45) { const ny = gen >= 2 ? y - 1 : y + 1; if (gen >= 2) w.set(x + 2, y, z + 2, 0); w.set(x + 2, ny, z + 2, B.brood_nest); w.ent(x + 2, ny, z + 2, 'nest', 'gloomshade'); }
      pillar(w, x, y, z, 2, B.stone_bricks, B.lantern);
    } },
  { key: 'dungeon', dim: 0, cell: 10, chance: 0.8, radius: 34, salt: 37, y: 'under',
    // from step 4 on no two rooms share a cell, and the rock stands over every room
    fits(x, z, cl, seed, gen) {
      if (gen < 2) return true;
      const rx = Math.floor(x / 160), rz = Math.floor(z / 160), y = 26 + Math.floor(hash01(rx, 40, rz, seed) * 22);
      const rooms = dungeonRooms(x, z, mulberry32(hashInt(rx, 37, rz, seed)));
      for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) if (Math.max(Math.abs(rooms[i][0] - rooms[j][0]), Math.abs(rooms[i][1] - rooms[j][1])) < 10) return false;
      return !cl || rooms.every((p) => { for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) if (cl.heightAt(p[0] + dx, p[1] + dz) <= y + 5) return false; return true; });
    },
    build(w, x, y, z, r, _cl, _seed, gen) {
      const rooms = dungeonRooms(x, z, r), sealed = gen >= 2;
      const halls = rooms.slice(1).map((b, i) => { const a = rooms[i]; return [Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1]; });
      // from step 4 on the store is shut: a shell is dressed stone wherever it is not the inside of a room or a passage,
      // and a room has a doorway only where a passage meets it
      const inside = (xx: number, k: number, zz: number): boolean => (k >= 0 && k <= 2 && halls.some((h) => xx >= h[0] && xx <= h[2] && zz >= h[1] && zz <= h[3])) || (k >= 0 && k <= 4 && rooms.some((p) => Math.abs(xx - p[0]) <= 4 && Math.abs(zz - p[1]) <= 4));
      const box = (x0: number, z0: number, x1: number, z1: number, h: number): void => {
        for (let zz = z0 - 1; zz <= z1 + 1; zz++) for (let xx = x0 - 1; xx <= x1 + 1; xx++) for (let k = -1; k <= h; k++) {
          const shell = xx < x0 || xx > x1 || zz < z0 || zz > z1 || k < 0 || k === h;
          if (!shell) w.set(xx, y + k, zz, 0);
          else if (sealed ? !inside(xx, k, zz) : w.get(xx, y + k, zz) !== 0) w.set(xx, y + k, zz, B.wardstone);
        }
      };
      // corridors first so rooms overwrite their ends
      for (let i = 1; i < rooms.length; i++) { const a = rooms[i - 1], b = rooms[i]; box(Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1, 3); }
      rooms.forEach((p, i) => {
        // walls are solid here even where a cave used to be
        for (let zz = p[1] - 5; zz <= p[1] + 5; zz++) for (let xx = p[0] - 5; xx <= p[0] + 5; xx++) for (let k = -1; k <= 5; k++) {
          const shell = Math.abs(xx - p[0]) === 5 || Math.abs(zz - p[1]) === 5 || k < 0 || k === 5;
          const door = sealed ? shell && inside(xx, k, zz) : shell && k >= 0 && k < 3 && (Math.abs(xx - p[0]) <= 1 || Math.abs(zz - p[1]) <= 1) && k !== 5;
          w.set(xx, y + k, zz, shell && !door ? B.wardstone : 0);
        }
        for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) pillar(w, p[0] + dx, y - 1, p[1] + dz, 3, B.stone_bricks, i % 2 ? B.crystal_cyan : B.lantern);
        if (i === rooms.length - 1) { w.set(p[0], y, p[1], B.chest); w.ent(p[0], y, p[1], 'chest', 'dungeon'); w.set(p[0] + 1, y, p[1], B.crate); w.ent(p[0] + 1, y, p[1], 'crate', 'crate'); }
        // from step 4 on the first room of four holds a nest too, so that most rooms hold one
        else if (i > 0 || rooms.length < (sealed ? 5 : 4)) { w.set(p[0], y, p[1], B.brood_nest); w.ent(p[0], y, p[1], 'nest', i % 2 ? 'rustbound' : 'stonegnawer'); }
        if (r() < 0.5) { w.set(p[0] - 3, y, p[1] + 2, B.crate); w.ent(p[0] - 3, y, p[1] + 2, 'crate', 'crate'); }
      });
      // from step 5 on the room before the last is fitted stone, and the chests are store chests (docs/rpg/DESIGN.md 9.3)
      if (gen >= 3) { const plan = storePlan('dungeon', regionOf('dungeon', x), regionOf('dungeon', z), _seed, _cl!, gen); if (plan) sealDungeon(w, plan); }
    } },
  { key: 'arena1', dim: 0, cell: 14, chance: 1, radius: 16, salt: 101, y: 'surface', sight: { dist: 16, since: 2, point: stoneOn(2) },
    // from step 4 on no other floor of the row lies as near the spawn as the first
    fits(x, z, cl, seed, gen) {
      if (gen < 2 || !cl) return true;
      const t = BY_KEY.get('arena1')!, size = t.cell * 16, p = firstStone(cl, seed), sp = cl.spawn, rx = Math.floor(p[0] / size), rz = Math.floor(p[1] / size);
      if (Math.floor(x / size) === rx && Math.floor(z / size) === rz) return true;
      const o = place(t, rx, rz, seed, cl, gen)!;
      return Math.hypot(x - sp[0], z - sp[1]) > Math.hypot(o[0] - sp[0], o[2] - sp[1]);
    },
    build(w, x, y, z, r, _cl, seed, gen) {
      pad(w, x, y, z, 13, B.moss_stone, B.grass, r, 0.35, B.dirt);
      // from step 4 on the six posts are whole oaks, the trunk standing where the pole stood
      if (gen >= 2) ringOf(6, 11, (dx, dz) => stampTree(w, 0, x + dx, y - 1, z + dz, seed, 6));
      else ringOf(6, 11, (dx, dz) => { pillar(w, x + dx, y, z + dz, 5, B.oak_log, B.oak_leaves); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx + a, y + 5, z + dz + b, B.oak_leaves); });
      ringOf(6, 8, (dx, dz) => w.set(x + dx, y + 1, z + dz, B.glowshroom), 0.5);
      dais(w, x, y, z, B.mossy_bricks, B.altar1);
    } },
  { key: 'arena2', dim: 0, cell: 18, chance: 1, radius: 18, salt: 103, y: 'surface', sight: { dist: 16, since: 2, point: stoneOn(-1) },
    fits: floorFits,
    build(w, x, y, z, r, _cl, _seed, gen) {
      pad(w, x, y - 3, z, 14, B.sandstone, B.sand, r, 0.4, B.sandstone, 19);
      // from step 4 on the bowl is sand two deep over sandstone, the rim three wide, and the pillars stand on the rim
      const v2 = gen >= 2, out = v2 ? 17.4 : 16.4;
      if (v2) for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) if (dx * dx + dz * dz <= 210) { w.set(x + dx, y - 3, z + dz, B.sand); w.set(x + dx, y - 4, z + dz, B.sand); }
      for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d <= 14.4 || d >= out) continue;
        for (let k = v2 ? -5 : -2; k <= 0; k++) w.set(x + dx, y + k, z + dz, k < -2 ? B.sandstone : B.gilded_bricks);
        for (let k = 1; k <= 8; k++) w.set(x + dx, y + k, z + dz, 0);
      }
      if (v2) ringOf(4, 15, (dx, dz) => pillar(w, x + dx, y, z + dz, 4, B.sandstone_bricks, B.lantern), 0.78);
      else ringOf(4, 11, (dx, dz) => pillar(w, x + dx, y - 3, z + dz, 4, B.sandstone_bricks, B.lantern), 0.78);
      dais(w, x, y - 3, z, B.gilded_bricks, B.altar2);
    } },
  { key: 'arena3', dim: 0, cell: 22, chance: 1, radius: 17, salt: 107, y: 'surface', sight: { dist: 16, since: 2, point: stoneOn(2) },
    fits: floorFits,
    build(w, x, y, z, r, _cl, _seed, gen) {
      pad(w, x, y, z, 14, B.wardstone, B.stone_bricks, r, 0.3);
      ringOf(8, 12, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 4 + (i % 2) * 2, B.bone_block, B.crystal_cyan));
      // from step 4 on lees that ran off every second stack have set in the paving at its foot, on the side of the stone
      if (gen >= 2) ringOf(8, 12, (dx, dz, i) => { if (i % 2) w.set(x + dx - Math.round(dx / 12), y, z + dz - Math.round(dz / 12), B.crystal_cyan); });
      dais(w, x, y, z, B.wardstone, B.altar3);
    } },
  { key: 'arena5', dim: 0, cell: 24, chance: 1, radius: 17, salt: 109, y: 'surface', sight: { dist: 16, since: 2, point: stoneOn(2) },
    fits: floorFits,
    build(w, x, y, z, r, _cl, _seed, gen) {
      pad(w, x, y, z, 14, B.stone_bricks, B.storm_block, r, 0.12, B.stone, 30);
      ringOf(6, 12, (dx, dz, i) => {
        const h = 8 + (i % 3) * 3;
        if (gen < 2) { pillar(w, x + dx, y, z + dz, h, B.storm_block); return; }
        // from step 4 on a mast is brick at its foot and glassed by height: one cell in three of its lowest third, two
        // in three of the middle, all of the top
        for (let k = 1; k <= h; k++) w.set(x + dx, y + k, z + dz, mastGlassed(k, h) ? B.storm_block : B.stone_bricks);
      });
      dais(w, x, y, z, B.stone_bricks, B.altar5);
    } },
  { key: 'arena7', dim: 0, cell: 26, chance: 1, radius: 17, salt: 113, y: 'surface', sight: { dist: 16, point: (o) => [o[0], o[1] + 2, o[2]] },
    fits: floorFits,
    build(w, x, y, z, r) {
      pad(w, x, y, z, 14, B.nightglass, B.deepstone, r, 0.5, B.deepstone);
      ringOf(10, 12, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 2 + (i % 2) * 3, B.nightglass, B.crystal_violet));
      dais(w, x, y, z, B.nightglass, B.altar7);
    } },
  { key: 'arena8', dim: 0, cell: 30, chance: 1, radius: 20, salt: 127, y: 'surface', sight: { dist: 16, since: 2, point: stoneOn(4) },
    fits: floorFits,
    build(w, x, y, z, r, _cl, seed, gen) {
      pad(w, x, y, z, 17, B.stone_bricks, B.cobble, r, 0.4);
      ringOf(8, 14, (dx, dz) => { for (let k = 0; k < 4; k++) disc(w, x + dx, y + 1 + k, z + dz, Math.max(0, 2 - k), B.cobble); w.set(x + dx, y + 5, z + dz, B.lantern); });
      if (gen < 2) {
        for (let k = 0; k < 2; k++) disc(w, x, y + 1 + k, z, 3 - k, B.wardstone);
        w.set(x, y + 3, z, B.altar8);
        return;
      }
      // from step 4 on the base is three discs of dressed stone with the stone on top, eaten from beneath: under it, six
      // down and three out, about half the cells are clean gaps, shut in by the base and the pad round them
      [4, 4, 3].forEach((R, k) => disc(w, x, y + 1 + k, z, R, B.cairn_base));
      w.set(x, y + 4, z, B.altar8);
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let k = 0; k <= 5; k++) {
        if (dx * dx + dz * dz <= 12 && hash01(x + dx, y - k, z + dz, seed + 127) < 0.5) w.set(x + dx, y - k, z + dz, 0);
      }
    } },
  // Gloomroot Hollows
  { key: 'arena4', dim: 1, cell: 12, chance: 1, radius: 18, salt: 131, y: 70, sight: { dist: 16, since: 2, point: stoneOn(2) },
    build(w, x, y, z, r, _cl, seed, gen) {
      for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d > 17) continue;
        const bare = r() < 0.2;
        if (!w.inside(x + dx, y, z + dz)) continue;
        const dome = domeOf(dx, dz);
        for (let k = 1; k <= 5; k++) w.set(x + dx, y - k, z + dz, B.gloomstone);
        w.set(x + dx, y, z + dz, d > 15.5 || bare ? B.gloomstone : B.mycel);
        for (let k = 1; k <= dome; k++) w.set(x + dx, y + k, z + dz, 0);
      }
      if (gen < 2) {
        ringOf(6, 12, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 4, B.gloom_stem, i % 2 ? B.gloomcap_teal : B.gloomcap_violet));
        ringOf(4, 6, (dx, dz) => w.set(x + dx, y + 1, z + dz, B.sporelamp), 0.4);
        dais(w, x, y, z, B.gloomstone, B.altar4);
        return;
      }
      // from step 4 on the dome is the animal's growth: its inner face is fungus cap, in rock wherever the hollow had
      // none behind it; each post carries a wide cap, the four lamps hang under the roof, and three more hang east
      // only the columns of the chunk being built: the build runs once for every chunk in its reach
      for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) {
        if (!w.inside(x + dx, y, z + dz)) continue;
        for (let k = 1; k <= 15; k++) {
          if (domeAir(dx, k, dz)) continue;
          const face = domeFace(dx, k, dz);
          if (face) w.set(x + dx, y + k, z + dz, hash01(x + dx, y + k, z + dz, seed) < 0.2 ? B.gloomcap_teal : B.gloomcap_violet);
          else if (dx * dx + dz * dz <= 324 && !T_SOLID[w.get(x + dx, y + k, z + dz)] && STEPS.some(([a, b, c]) => domeFace(dx + a, k + b, dz + c))) w.set(x + dx, y + k, z + dz, B.gloomstone);
        }
      }
      ringOf(6, 12, (dx, dz, i) => {
        pillar(w, x + dx, y, z + dz, 4, B.gloom_stem);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) w.set(x + dx + a, y + 5, z + dz + b, i % 2 ? B.gloomcap_teal : B.gloomcap_violet);
      });
      ringOf(4, 6, (dx, dz) => w.set(x + dx, y + domeOf(dx, dz) - 2, z + dz, B.sporelamp), 0.4);
      for (const d of [7, 11, 15]) w.set(x + d, y + domeOf(d, 0), z, B.sporelamp);
      dais(w, x, y, z, B.gloomstone, B.altar4);
    } },
  { key: 'cache1', dim: 1, cell: 6, chance: 0.6, radius: 5, salt: 137, y: 'under', sight: { dist: 8, since: 2 }, fits: vaultFits,
    build(w, x, y, z) {
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let k = -1; k <= 4; k++) {
        const shell = Math.abs(dx) === 3 || Math.abs(dz) === 3 || k < 0 || k === 4, gap = shell && dz === 3 && Math.abs(dx) <= 0 && k >= 0 && k < 2;
        w.set(x + dx, y + k, z + dz, shell && !gap ? B.wardstone : 0);
      }
      w.set(x, y, z, B.chest); w.ent(x, y, z, 'chest', 'hollow'); w.set(x - 2, y, z - 2, B.sporelamp); w.set(x + 2, y, z - 2, B.sporelamp);
      w.set(x + 2, y, z + 1, B.brood_nest); w.ent(x + 2, y, z + 1, 'nest', 'mycelid_knight');
    } },
  LAMP_ROW,
  // The Skyrift
  STUMP,
  // `long` for the line of stones of step 4; a world of version 1 writes nothing past the radius
  { key: 'arena6', dim: 2, cell: 12, chance: 1, radius: 18, salt: 139, y: 150, long: true, reach: 56, sight: { dist: 16, since: 2, point: stoneOn(2) },
    // from step 4 on the disc and its line lie in open air: no island, nor a tree or a spire on one, comes near them
    // and no other floor or its line comes within two cells of it or its line: both give way
    fits(x, z, _cl, seed, gen, base) {
      if (gen < 2) return true;
      for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) if (dx * dx + dz * dz <= 289 && !skyClear(seed, x + dx, z + dz)) return false;
      if (!floorLine(x, z, seed)) return false;
      if (base) return true;
      const size = this.cell * 16, rx = Math.floor(x / size), rz = Math.floor(z / size);
      for (let qz = rz - 1; qz <= rz + 1; qz++) for (let qx = rx - 1; qx <= rx + 1; qx++) {
        if (qx === rx && qz === rz) continue;
        const o = structBase(this, qx, qz, seed, null, gen);
        if (o && floorsNear(x, z, o[0], o[2], seed)) return false;
      }
      return true;
    },
    build(w, x, y, z, r, _cl, seed, gen) {
      for (let k = 0; k < 5; k++) disc(w, x, y - k, z, 15 - k * 2, B.riftstone, B.prism_crystal, r, k === 0 ? 0.06 : 0);
      for (let dz = -15; dz <= 15; dz++) for (let dx = -15; dx <= 15; dx++) if (dx * dx + dz * dz <= 240) for (let k = 1; k <= 18; k++) w.set(x + dx, y + k, z + dz, 0);
      ringOf(8, 13, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 3 + (i % 2) * 4, B.prism_crystal));
      dais(w, x, y, z, B.riftstone, B.altar6);
      if (gen < 2) return;
      // from step 4 on a line of single stones runs off the rim at the disc's height, one to every second cell, and stops
      const [dir, n] = floorLine(x, z, seed)!, [ax, az] = DIRS[dir];
      for (let j = 1; j <= n; j++) w.set(x + ax * (15 + 2 * j), y, z + az * (15 + 2 * j), B.riftstone);
    } },
  { key: 'cache2', dim: 2, cell: 6, chance: 0.6, radius: 5, salt: 149, y: 132, sight: { dist: 8, since: 2 },
    // from step 4 on no island, nor a tree or a spire on one, comes within a piece of the store
    fits(x, z, _cl, seed, gen) {
      if (gen < 2) return true;
      // an island layer fills from its foot to its top, and a tree or a spire on it stands up to ten over the top,
      // its crown three to the side; the store and the air round it take 129 to 137
      const sky = skyOf(seed);
      for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) for (let layer = 0; layer < 2; layer++) {
        const l = sky.layer(x + dx, z + dz, layer);
        if (l && Math.max(2, l[0]) <= 132 + 5 && l[1] + 10 >= 132 - 3) return false;
      }
      return true;
    },
    build(w, x, y, z, r) {
      for (let k = 0; k < 3; k++) disc(w, x, y - k, z, 4 - k, k === 0 ? B.skyturf : B.riftstone);
      w.set(x, y + 1, z, B.chest); w.ent(x, y + 1, z, 'chest', 'rift');
      pillar(w, x + 3, y, z, 3, B.star_log, B.prism_crystal); pillar(w, x - 3, y, z, 2, B.star_log, B.prism_crystal);
      void r;
    } },
  // the stores of step 5 (docs/rpg/DESIGN.md 9.3), each built from its plan
  { key: 'sea_store', dim: 0, cell: 24, chance: 0.5, radius: 34, salt: 257, y: 'under', since: 3, site: true,
    fits(x, z, cl, seed, gen) {
      if (!cl || cl.biomeAt(x, z) !== BIOME.ocean || cl.heightAt(x, z) > SEA - 8) return false;
      const plan = planAt('sea_store', [x, 0, z], regionOf('sea_store', x), regionOf('sea_store', z), seed, cl, gen);
      // the rock stands over every room: none breaks the bed but where it is opened
      return !!plan && plan.rooms[0].y > 6 && plan.rooms.every((q) => { for (let dz = -1; dz <= q.d; dz += 2) for (let dx = -1; dx <= q.w; dx += 2) if (cl.heightAt(q.x + dx, q.z + dz) < q.y + q.h + 2) return false; return true; }) && dungeonClear(plan, 34, seed, cl, gen);
    },
    build(w, x, y, z, _r, cl, seed, gen) { storeBuild(w, 'sea_store', x, y, z, cl, seed, gen); } },
  { key: 'mud_store', dim: 0, cell: 12, chance: 0.5, radius: 30, salt: 263, y: 'under', since: 3, site: true,
    fits(x, z, cl, seed, gen) {
      if (!cl || cl.biomeAt(x, z) !== BIOME.swamp || cl.heightAt(x, z) <= SEA) return false;
      const plan = planAt('mud_store', [x, 0, z], regionOf('mud_store', x), regionOf('mud_store', z), seed, cl, gen);
      return !!plan && plan.rooms[3].y > 6 && plan.rooms.every((q) => cl.heightAt(q.x + 4, q.z + 4) > q.y + q.h + 2) && dungeonClear(plan, 30, seed, cl, gen);
    },
    build(w, x, y, z, _r, cl, seed, gen) { storeBuild(w, 'mud_store', x, y, z, cl, seed, gen); } },
  { key: 'quarry_store', dim: 0, cell: 8, chance: 0.5, radius: 9, salt: 211, y: 'surface', since: 3, long: true, reach: 72,
    // the quarry's own origin, where the quarry stands and its hash says a store lies behind its face; the cut and the
    // rooms keep clear of the round of every village, ruin and floor
    fits(x, z, cl, seed, gen) {
      const rx = regionOf('quarry_store', x), rz = regionOf('quarry_store', z), q = structAt(QUARRY, rx, rz, seed, cl, gen);
      if (!q || q[0] !== x || q[2] !== z || hash01(rx, 271, rz, seed) >= 0.5) return false;
      // two stores' reaches never cross: the one of the later region gives way
      for (let qz = rz - 2; qz <= rz + 2; qz++) for (let qx = rx - 2; qx <= rx + 2; qx++) {
        if (qz > rz || (qz === rz && qx >= rx) || hash01(qx, 271, qz, seed) >= 0.5) continue;
        const o = structAt(QUARRY, qx, qz, seed, cl, gen);
        if (o && near(o, x, z, 2 * 72 + 2)) return false;
      }
      if (!cl) return true;
      // the rock holds the cut and the rooms: a store that would hang out of the ground is not made
      const plan = planAt('quarry_store', q, rx, rz, seed, cl, gen);
      if (!plan || !dungeonClear(plan, 72, seed, cl, gen)) return false;
      const { d } = quarryAxes(x, z, cl), line: [number, number][] = [];
      for (let a = 7; a <= 64; a += 4) line.push([x + a * d[0], z + a * d[1]]);
      for (const u of STRUCTS) {
        if (u.dim !== 0 || !OLD_NEAR(u.key) || !has(u, gen)) continue;
        const r = u.radius + 8;
        if (regionsNear(u, x, z, 72 + r, (ux, uz) => { const o = structAt(u, ux, uz, seed, cl, gen); return !!o && line.some(([px, pz]) => near(o, px, pz, r)); })) return false;
      }
      return true;
    },
    build(w, x, y, z, _r, cl, seed, gen) { storeBuild(w, 'quarry_store', x, y, z, cl, seed, gen); } },
  { key: 'sand_store', dim: 0, cell: 16, chance: 0.6, radius: 28, salt: 277, y: 'under', since: 3, site: true,
    fits(x, z, cl, seed, gen) {
      if (!cl || cl.biomeAt(x, z) !== BIOME.desert) return false;
      // level as a village's ground
      const a = cl.heightAt(x + 14, z), b = cl.heightAt(x - 14, z), c = cl.heightAt(x, z + 14), d = cl.heightAt(x, z - 14);
      if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 9 || Math.min(a, b, c, d) < SEA) return false;
      // at least 64 from a fire's ring, as the ring is drawn without the rule of sites apart
      if (regionsNear(FIRE_RING, x, z, 64, (fx, fz) => near(draw(FIRE_RING, fx, fz, seed, cl, gen, false), x, z, 64))) return false;
      const plan = planAt('sand_store', [x, 0, z], regionOf('sand_store', x), regionOf('sand_store', z), seed, cl, gen);
      return !!plan && plan.rooms[0].y > 6
        && plan.rooms.every((q) => { for (let dz = -1; dz <= q.d; dz++) for (let dx = -1; dx <= q.w; dx++) if (cl.heightAt(q.x + dx, q.z + dz) < q.y + q.h + 2) return false; return true; })
        && plan.halls.every((hl) => { for (let hz = hl.z0 - 1; hz <= hl.z1 + 1; hz++) for (let hx = hl.x0 - 1; hx <= hl.x1 + 1; hx++) if (cl.heightAt(hx, hz) < hl.y1 + 2) return false; return true; })
        && dungeonClear(plan, 28, seed, cl, gen);
    },
    build(w, x, y, z, _r, cl, seed, gen) { storeBuild(w, 'sand_store', x, y, z, cl, seed, gen); } },
  { key: 'air_store', dim: 2, cell: 20, chance: 0.5, radius: 14, salt: 283, y: 150, since: 3, site: true,
    // far from any island: no island top within 16 strides, on a 4-stride grid of 81 samples
    fits(x, z, _cl, seed) {
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (skyColumn(seed, x + 4 * i, z + 4 * j).top >= 0) return false;
      return true;
    },
    build(w, x, y, z, _r, cl, seed, gen) { storeBuild(w, 'air_store', x, y, z, cl, seed, gen); } },
];
/** Whether a store plan's rooms, passages and cuts clear every Sealed Store (`dungeon`) in 3D, including shells. */
function dungeonClear(plan: StorePlan, reach: number, seed: number, cl: Climate, gen: number): boolean {
  const dung = BY_KEY.get('dungeon')!;
  const [x, , z] = plan.origin;
  let boxes: [number, number, number, number, number, number][] | null = null;
  return !regionsNear(dung, x, z, reach + dung.radius + 4, (rx, rz) => {
    const dp = storePlan('dungeon', rx, rz, seed, cl, gen);
    if (!dp) return false;
    if (!boxes) {
      boxes = [];
      for (const r of plan.rooms) boxes.push([r.x - 1, r.y - 1, r.z - 1, r.x + r.w, r.y + r.h, r.z + r.d]);
      for (const h of plan.halls) boxes.push([h.x0 - 1, h.y0 - 1, h.z0 - 1, h.x1 + 1, h.y1 + 1, h.z1 + 1]);
      for (const [cx, cy, cz] of plan.cut) boxes.push([cx - 1, cy - 1, cz - 1, cx + 1, cy + 1, cz + 1]);
    }
    for (const r of dp.rooms)
      for (const b of boxes)
        if (b[0] <= r.x + r.w && b[3] >= r.x - 1 && b[1] <= r.y + r.h && b[4] >= r.y - 1 && b[2] <= r.z + r.d && b[5] >= r.z - 1) return true;
    for (const h of dp.halls)
      for (const b of boxes)
        if (b[0] <= h.x1 + 1 && b[3] >= h.x0 - 1 && b[1] <= h.y1 + 1 && b[4] >= h.y0 - 1 && b[2] <= h.z1 + 1 && b[5] >= h.z0 - 1) return true;
    return false;
  });
}
/** Build a store of step 5 at its origin from its plan. */
function storeBuild(w: ChunkWriter, kind: 'sea_store' | 'mud_store' | 'quarry_store' | 'sand_store' | 'air_store', x: number, y: number, z: number, cl: Climate | null, seed: number, gen: number): void {
  const plan = planAt(kind, [x, y, z], regionOf(kind, x), regionOf(kind, z), seed, cl, gen);
  if (plan) buildStore(w, plan);
}
const BY_KEY = new Map(STRUCTS.map((s) => [s.key, s]));
/** From step 4 on a vault of the hollow lies outside the round of every killing floor near it, so its doorway opens on
 *  the passage its lamp row cuts. `lamp_row` takes the same test, so that it keeps the vault's origins. */
function vaultFits(x: number, z: number, _cl: Climate | null, seed: number, gen: number): boolean {
  if (gen < 2) return true;
  const a4 = BY_KEY.get('arena4')!;
  return !regionsNear(a4, x, z, 25, (rx, rz) => near(structAt(a4, rx, rz, seed, null, gen), x, z, 26));
}
/** The height of the dome of `arena4` over the column (dx, dz) of its origin, and whether a cell of it is air or its inner
 *  face: a cell outside the air beside one in it, or over one. */
const DOME = Array.from({ length: 41 * 41 }, (_, i) => { const dx = (i % 41) - 20, dz = Math.floor(i / 41) - 20, d = Math.sqrt(dx * dx + dz * dz); return d > 17 ? 0 : Math.round(Math.sqrt(Math.max(0, 16 * 16 - d * d)) * 0.8); });
const domeOf = (dx: number, dz: number): number => (Math.abs(dx) > 20 || Math.abs(dz) > 20 ? 0 : DOME[(dz + 20) * 41 + dx + 20]);
const domeAir = (dx: number, k: number, dz: number): boolean => k >= 1 && k <= domeOf(dx, dz);
const STEPS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]];
const domeFace = (dx: number, k: number, dz: number): boolean => k >= 1 && !domeAir(dx, k, dz) && STEPS.some(([a, b, c]) => domeAir(dx + a, k + b, dz + c));
/** Whether cell `k` (1 at the foot) of a mast of `h` of `arena5` is glassed stone. */
export const mastGlassed = (k: number, h: number): boolean => { const third = Math.floor((3 * (k - 1)) / h); return third === 2 || (third === 1 ? k % 3 !== 0 : k % 3 === 0); };
/** Whether a column of the islands is clear of every island, and of a tree or a spire on one, from 6 under the height of
 *  `arena6` to 19 over it: the floor's disc, its pillars, the air it clears and a cell round them. */
function skyClear(seed: number, x: number, z: number): boolean {
  const sky = skyOf(seed);
  for (let layer = 0; layer < 2; layer++) { const l = sky.layer(x, z, layer); if (l && Math.max(2, l[0]) <= 150 + 19 && l[1] + 10 >= 150 - 6) return false; }
  return true;
}
/** The line of stones off the rim of the `arena6` with its origin at (x, z): one of the four directions and the count of
 *  stones, 15 + 2 to 15 + 2 * count strides out, from a hashed 12 to 40 strides. The direction is the hashed one or, where
 *  an island lies by that line, the next of the four in order with none; null where all four have one. */
export function floorLine(x: number, z: number, seed: number): [number, number] | null {
  const size = 12 * 16, h = hash01(Math.floor(x / size), 142, Math.floor(z / size), seed) * 4, first = Math.floor(h), n = Math.floor((12 + Math.floor((h - first) * 29)) / 2);
  for (let i = 0; i < 4; i++) {
    const dir = (first + i) % 4, [ax, az] = DIRS[dir];
    let clear = true;
    for (let s = 16; s <= 16 + 2 * n && clear; s++) for (let o = -1; o <= 1; o++) if (!skyClear(seed, x + ax * s - az * o, z + az * s + ax * o)) { clear = false; break; }
    if (clear) return [dir, n];
  }
  return null;
}
/** The stones of the line of the `arena6` at (x, z), as columns. */
function lineCells(x: number, z: number, seed: number): [number, number][] {
  const [dir, n] = floorLine(x, z, seed)!, [ax, az] = DIRS[dir];
  return Array.from({ length: n }, (_, j) => [x + ax * (17 + 2 * j), z + az * (17 + 2 * j)]);
}
/** Whether two `arena6` floors, each its disc to the rim of the air it clears and its line, come within two cells. */
function floorsNear(x: number, z: number, u: number, v: number, seed: number): boolean {
  if (Math.hypot(x - u, z - v) <= 34) return true;
  const a = lineCells(x, z, seed), b = lineCells(u, v, seed);
  if (a.some(([p, q]) => Math.hypot(p - u, q - v) <= 18) || b.some(([p, q]) => Math.hypot(p - x, q - z) <= 18)) return true;
  return a.some(([p, q]) => b.some(([r, s]) => Math.max(Math.abs(p - r), Math.abs(q - s)) <= 3));
}
/** From step 4 on a killing floor gives way to every floor of a lower number in its realm that lies within the two radii
 *  plus 2, so that no floor is stamped over another. */
function floorFits(this: StructType, x: number, z: number, cl: Climate | null, seed: number, gen: number): boolean {
  if (gen < 2) return true;
  const n = Number(this.key.slice(5));
  return !STRUCTS.some((u) => u.dim === this.dim && u.key.startsWith('arena') && Number(u.key.slice(5)) < n &&
    regionsNear(u, x, z, this.radius + u.radius + 2, (rx, rz) => near(structAt(u, rx, rz, seed, cl, gen), x, z, this.radius + u.radius + 2)));
}
/** The rows a site keeps 40 strides from, in its own realm. */
const OLD_NEAR = (k: string): boolean => k === 'village' || k === 'ruin' || k.startsWith('arena');
const SPAWN_CLEAR = 48, OLD_CLEAR = 40;
export const structRow = (key: string): StructType | undefined => BY_KEY.get(key);
const has = (t: StructType, gen: number): boolean => (t.since ?? 1) <= gen;

// Origins of site rows, which the rules of other rows ask for again and again. Pure in (seed, gen, row, region), so one
// table serves every caller in a thread; it is emptied when it grows large rather than kept in order.
const memo = new Map<string, Vec3 | null>();
const MEMO_MAX = 50000;

/** The regions of a row whose origins can lie within `d` of (x, z) across the ground. */
export function regionsNear(t: StructType, x: number, z: number, d: number, fn: (rx: number, rz: number) => boolean): boolean {
  const size = t.cell * 16;
  for (let rz = Math.floor((z - d) / size); rz <= Math.floor((z + d) / size); rz++)
    for (let rx = Math.floor((x - d) / size); rx <= Math.floor((x + d) / size); rx++) if (fn(rx, rz)) return true;
  return false;
}
const near = (o: Vec3 | null, x: number, z: number, d: number): boolean => !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < d * d;

/** The origin a row draws for a region with every part of its test; `apart` false leaves out the rule of sites apart. */
function draw(t: StructType, rx: number, rz: number, seed: number, cl: Climate | null, gen: number, apart: boolean, base = false): Vec3 | null {
  if (!t.site && !t.fits) return place(t, rx, rz, seed, cl, gen);
  const k = `${t.key},${rx},${rz},${seed},${gen},${cl ? 1 : 0},${apart ? 1 : 0},${base ? 1 : 0}`;
  const hit = memo.get(k);
  if (hit !== undefined) return hit;
  let o = place(t, rx, rz, seed, cl, gen);
  if (o && t.site && t.dim === 0 && cl) { const sp = cl.spawn; if (near(o, sp[0], sp[1], SPAWN_CLEAR)) o = null; }
  if (o && t.fits && !t.fits(o[0], o[2], cl, seed, gen, base)) o = null;
  if (o && t.site) {
    const [x, , z] = o;
    for (const u of STRUCTS) {
      if (u.dim !== t.dim || !OLD_NEAR(u.key) || !has(u, gen)) continue;
      const d = Math.max(OLD_CLEAR, t.radius + u.radius + 2);
      if (regionsNear(u, x, z, d, (ux, uz) => near(structAt(u, ux, uz, seed, cl, gen), x, z, d))) { o = null; break; }
    }
  }
  if (o && apart && t.site && t.dim === 0 && !t.walks) {
    const [x, , z] = o;
    for (const u of STRUCTS) {
      if (u === t || u.dim !== 0 || !u.site || u.walks || !has(u, gen)) continue;
      const d = t.radius + u.radius + 2;
      if (regionsNear(u, x, z, d, (ux, uz) => near(draw(u, ux, uz, seed, cl, gen, false), x, z, d))) { o = null; break; }
    }
  }
  if (memo.size >= MEMO_MAX) memo.clear();
  memo.set(k, o);
  return o;
}
/** The placement fields alone: chance, the drawn x and z, the dry and biome tests, and the height. */
function place(t: StructType, rx: number, rz: number, seed: number, cl: Climate | null, gen: number): Vec3 | null {
  if (hash01(rx, t.salt, rz, seed) >= t.chance) return null;
  const size = t.cell * 16, margin = t.radius + 2;
  let x = rx * size + margin + Math.floor(hash01(rx, t.salt + 1, rz, seed) * (size - margin * 2));
  let z = rz * size + margin + Math.floor(hash01(rx, t.salt + 2, rz, seed) * (size - margin * 2));
  if (t.key === 'arena1' && gen >= 2) {
    // from step 4 on the first stone is taken from the spawn, and the region that holds it is moved to it
    const p = cl && firstStone(cl, seed);
    if (p && Math.floor(p[0] / size) === rx && Math.floor(p[1] / size) === rz) {
      x = Math.max(rx * size + margin, Math.min(rx * size + size - margin - 1, p[0]));
      z = Math.max(rz * size + margin, Math.min(rz * size + size - margin - 1, p[1]));
    }
  } else if (t.key === 'arena1' && rx === 0 && rz === 0) { x = 70 + Math.floor(hash01(1, 2, 3, seed) * 50); z = 60 + Math.floor(hash01(3, 2, 1, seed) * 50); }
  let y: number;
  if (t.y === 'surface') {
    const h = cl ? cl.heightAt(x, z) : 100;
    if (t.dry && h < SEA + 1) return null;
    if (t.biomes && cl && !t.biomes.includes(cl.biomeAt(x, z))) return null;
    if (t.key === 'village' && cl) { const a = cl.heightAt(x + 14, z), b = cl.heightAt(x - 14, z), c = cl.heightAt(x, z + 14), d = cl.heightAt(x, z - 14); if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 9 || Math.min(a, b, c, d) < SEA) return null; }
    y = Math.max(SEA + 1, h);
  } else if (t.y === 'under') y = t.dim === 0 ? 26 + Math.floor(hash01(rx, t.salt + 3, rz, seed) * 22) : 40 + Math.floor(hash01(rx, t.salt + 3, rz, seed) * 80);
  else y = t.y;
  return [x, y, z];
}

/** Where the first `arena1` of a world stands, from the spawn: a hashed 120 to 260 strides off, south-east (between +x
 *  and +z) for three seeds in four and in a hashed direction for the fourth. Each draw is the chance draw of an `arena1`
 *  region, which its chance of 1 never reads, so none moves another origin. */
export function firstStone(cl: Climate, seed: number): [number, number] {
  const sp = cl.spawn, d = 120 + Math.floor(hash01(7, 101, 5, seed) * 141);
  const a = hash01(5, 101, 9, seed) < 0.75 ? hash01(9, 101, 5, seed) * Math.PI / 2 : hash01(5, 101, 7, seed) * Math.PI * 2;
  return [Math.round(sp[0] + Math.cos(a) * d), Math.round(sp[1] + Math.sin(a) * d)];
}

/** The origin as `structAt` draws it, but with the row's test in its `base` form. */
export function structBase(t: StructType, rx: number, rz: number, seed: number, cl: Climate | null, gen: number): Vec3 | null {
  return has(t, gen) ? draw(t, rx, rz, seed, cl, gen, true, true) : null;
}
/** Origin of the structure in a region, or null if the region has none. `gen` is the world's generator version. */
export function structAt(t: StructType, rx: number, rz: number, seed: number, cl: Climate | null, gen: number): Vec3 | null {
  return has(t, gen) ? draw(t, rx, rz, seed, cl, gen, true) : null;
}

/** Whether a biome landmark at (x, z) with `radius` in `dim` would come too close to any existing site, village, ruin, arena, trace, or store. */
export function isLandmarkBlocked(x: number, z: number, radius: number, dim: number, seed: number, cl: Climate | null, gen: number): boolean {
  for (const u of STRUCTS) {
    if (u.dim !== dim || !has(u, gen)) continue;
    const reach = u.long ? u.reach! : u.radius;
    const d = OLD_NEAR(u.key) ? Math.max(OLD_CLEAR, radius + reach + 6) : radius + reach + 6;
    if (regionsNear(u, x, z, d, (ux, uz) => near(structAt(u, ux, uz, seed, cl, gen), x, z, d))) return true;
  }
  return false;
}

/** Whether a sky island at (x, z) with horizontal `radius` would overlap or shadow any Overworld site, trace, or arena. */
export function isSkyIslandBlocked(x: number, z: number, radius: number, seed: number, cl: Climate | null, gen: number): boolean {
  for (const u of STRUCTS) {
    if (u.dim !== 0 || !has(u, gen)) continue;
    const reach = u.long ? u.reach! : u.radius;
    const d = radius + reach + 4;
    if (regionsNear(u, x, z, d, (ux, uz) => near(structAt(u, ux, uz, seed, cl, gen), x, z, d))) return true;
  }
  return false;
}

export function stampStructures(w: ChunkWriter, dim: number, cx: number, cz: number, seed: number, cl: Climate | null, gen: number): void {
  const x0 = cx * 16, z0 = cz * 16;
  for (const t of STRUCTS) {
    if (t.dim !== dim || !has(t, gen)) continue;
    const rx = Math.floor(cx / t.cell), rz = Math.floor(cz / t.cell);
    if (!t.long) {
      const o = structAt(t, rx, rz, seed, cl, gen);
      if (!o) continue;
      if (o[0] + t.radius < x0 || o[0] - t.radius > x0 + 15 || o[2] + t.radius < z0 || o[2] - t.radius > z0 + 15) continue;
      t.build(w, o[0], o[1], o[2], mulberry32(hashInt(rx, t.salt, rz, seed)), cl, seed, gen);
      continue;
    }
    const R = t.reach!;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const o = structAt(t, rx + dx, rz + dz, seed, cl, gen);
      if (!o || o[0] + R < x0 || o[0] - R > x0 + 15 || o[2] + R < z0 || o[2] - R > z0 + 15) continue;
      t.build(w, o[0], o[1], o[2], mulberry32(hashInt(rx + dx, t.salt, rz + dz, seed)), cl, seed, gen);
    }
  }
  placeLandmarksInChunk(w, dim, cx, cz, seed, cl, gen, (x, z, r, d) => isLandmarkBlocked(x, z, r, d, seed, cl, gen));
  placeDungeonsInChunk(w, dim, cx, cz, seed, cl, gen, (x, z, r, d) => isLandmarkBlocked(x, z, r, d, seed, cl, gen));
  placeCavernsInChunk(w, dim, cx, cz, seed, cl, gen, (x, z, r, d) => isLandmarkBlocked(x, z, r, d, seed, cl, gen));
  placeSkyIslandsInChunk(w, dim, cx, cz, seed, gen, (x, z, r) => isSkyIslandBlocked(x, z, r, seed, cl, gen));
  placeMonolithsInChunk(w, dim, cx, cz, seed, gen);
}

/** Nearest structure of a type to (x, z), searching outward ring by ring. */
export function locate(key: string, x: number, z: number, seed: number, cl: Climate | null, gen: number): Vec3 | null {
  const t = BY_KEY.get(key);
  if (!t || !has(t, gen)) return null;
  const size = t.cell * 16, rx0 = Math.floor(x / size), rz0 = Math.floor(z / size);
  let best: Vec3 | null = null, bd = Infinity;
  for (let ring = 0; ring <= 5; ring++) {
    for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
      const o = structAt(t, rx0 + dx, rz0 + dz, seed, cl, gen);
      if (!o) continue;
      const d = (o[0] - x) ** 2 + (o[2] - z) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    if (best && bd < (ring * size) ** 2) break;
  }
  return best;
}
export const structDim = (key: string): number => BY_KEY.get(key)?.dim ?? 0;

// ---- what the builds put where, for the host ----------------------------------------------

export interface House {
  hx: number; hy: number; hz: number; hw: number; hd: number;
  /** 0 door at +x, 1 at -x, 2 at +z, 3 at -z. */
  face: number;
  /** Angle from the well and distance from it, for the path. */
  a: number; R: number;
  /** A bedroll in it; false, a workbench. */
  bed: boolean;
  /** The hearthstone's cell: the middle of the row against the wall opposite the door, at floor height. */
  hearth: Vec3;
  /** A ward core under the hearthstone. */
  core: boolean;
}
/** `hearths`: its houses have the hearthstone, from generator version 2 on. `burned`: its hearth floors are burned, which
 *  only such a village has. */
export interface Village { x: number; y: number; z: number; burned: boolean; hearths: boolean; houses: House[] }

/** The houses of a village with its origin at (x, y, z), from the draws the village build makes of `r`, in its order. */
function housesOf(x: number, y: number, z: number, r: Rnd, seed: number, cl: Climate, gen: number): Village {
  const n = 4 + ((r() * 3) | 0), phase = r() * 6.283, houses: House[] = [];
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * 6.283, R = 13 + r() * 9, hx = Math.round(x + Math.cos(a) * R), hz = Math.round(z + Math.sin(a) * R);
    const hw = 2 + ((r() * 2) | 0), hd = 2 + ((r() * 2) | 0), hy = Math.max(SEA + 1, cl.heightAt(hx, hz));
    const face = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 1 : 0) : Math.sin(a) > 0 ? 3 : 2;
    const bed = r() >= 0.5, sx = face === 0 ? 1 : face === 1 ? -1 : 0, sz = face === 2 ? 1 : face === 3 ? -1 : 0;
    houses.push({ hx, hy, hz, hw, hd, face, a, R, bed, hearth: [hx - sx * (hw - 1), hy, hz - sz * (hd - 1)], core: hash01(hx, 239, hz, seed) < 0.125 });
  }
  const rx = Math.floor(x / (BY_KEY.get('village')!.cell * 16)), rz = Math.floor(z / (BY_KEY.get('village')!.cell * 16));
  const hearths = gen >= 2;
  return { x, y, z, burned: hearths && cl.biomeAt(x, z) === BIOME.savanna && hash01(rx, 18, rz, seed) < 0.4, hearths, houses };
}
/** The village of a region and its houses, as its build puts them; null where the region has none. */
export function villageHouses(rx: number, rz: number, seed: number, cl: Climate, gen: number): Village | null {
  const t = BY_KEY.get('village')!, o = structAt(t, rx, rz, seed, cl, gen);
  return o ? housesOf(o[0], o[1], o[2], mulberry32(hashInt(rx, t.salt, rz, seed)), seed, cl, gen) : null;
}
/** The middle of each room of a dungeon with its origin at (x, z), from the draws that open its build: the first room
 *  at the origin, then for each next one across or along, the length and the sign, clamped 24 from the origin. */
export function dungeonRooms(x: number, z: number, r: Rnd): [number, number][] {
  const rooms: [number, number][] = [[x, z]];
  const n = 3 + ((r() * 3) | 0);
  for (let i = 1; i < n; i++) { const p = rooms[i - 1], horiz = r() < 0.5, d = (12 + ((r() * 5) | 0)) * (r() < 0.5 ? -1 : 1); rooms.push([Math.max(x - 24, Math.min(x + 24, p[0] + (horiz ? d : 0))), Math.max(z - 24, Math.min(z + 24, p[1] + (horiz ? 0 : d)))]); }
  return rooms;
}

// ---- where the crew comes on a site (plan A.1, D.4) -----------------------------------------

/** The rows of a realm that the crew comes on by a distance from a sight point, in a world of version `gen`. A row
 *  changed by a later version, whose lines name what an older build does not set, has a sight there only from then. */
export function sightRows(dim: number, gen: number): StructType[] {
  return STRUCTS.filter((t) => t.dim === dim && t.sight && has(t, gen) && (t.sight.since ?? 1) <= gen);
}
/** The origin of `t` whose sight point lies within the row's distance, plus `slack`, of the feet at (x, y, z), measured
 *  to the middle of the cell; with the region it was drawn for. */
export function sightNear(t: StructType, x: number, y: number, z: number, seed: number, cl: Climate | null, gen: number, slack = 0): { o: Vec3; rx: number; rz: number } | null {
  const s = t.sight!, d = s.dist + slack;
  let hit: { o: Vec3; rx: number; rz: number } | null = null;
  const far = s.point ? s.near : 0;
  regionsNear(t, x, z, (t.long ? t.reach! : t.radius) + d, (rx, rz) => {
    if (far !== undefined) {
      // the full test of a site draws its neighbours and may walk a line: a place out of range needs none of it
      const q = place(t, rx, rz, seed, cl, gen);
      if (!q || Math.abs(q[0] + 0.5 - x) > far + d || Math.abs(q[2] + 0.5 - z) > far + d) return false;
    }
    const o = structAt(t, rx, rz, seed, cl, gen), p = o && (s.point ? s.point(o, cl, seed, gen) : o);
    if (!o || !p || (p[0] + 0.5 - x) ** 2 + (p[1] + 0.5 - y) ** 2 + (p[2] + 0.5 - z) ** 2 > d * d) return false;
    hit = { o, rx, rz };
    return true;
  });
  return hit;
}
/** The region of a dungeon one of whose rooms holds the feet at (x, y, z): within 4 of the room's middle in x and in z,
 *  from the origin's height to 4 above it, the air inside its shell. None in a world of version 1, whose stores are open
 *  to the rock and are not the stores the lines name, as a row's `sight.since` keeps it. */
export function dungeonRoomAt(x: number, y: number, z: number, seed: number, cl: Climate, gen: number): [number, number] | null {
  if (gen < 2) return null;
  const t = BY_KEY.get('dungeon')!, fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
  let hit: [number, number] | null = null;
  regionsNear(t, x, z, 40, (rx, rz) => {
    const o = structAt(t, rx, rz, seed, cl, gen);
    if (!o || fy < o[1] || fy > o[1] + 4) return false;
    for (const m of dungeonRooms(o[0], o[2], mulberry32(hashInt(rx, t.salt, rz, seed)))) if (Math.abs(fx - m[0]) <= 4 && Math.abs(fz - m[1]) <= 4) { hit = [rx, rz]; return true; }
    return false;
  });
  return hit;
}
/** Whether feet at (x, y, z) in realm `dim` stand at a site of `key`, as the host comes on it; `slack` widens a distance.
 *  A row of another realm is never stood at, and a row is drawn with the climate of its own realm. `blockAt` reads the
 *  living ground's cells, for a hearthstone; the burned floor is tested on the village, as the host does. */
export function standsAt(key: string, dim: number, x: number, y: number, z: number, seed: number, cl: Climate, gen: number, slack: number, blockAt: (x: number, y: number, z: number) => number): boolean {
  const t = BY_KEY.get(key);
  if (t?.sight) return t.dim === dim && (t.sight.since ?? 1) <= gen && !!sightNear(t, x, y, z, seed, t.dim === 0 ? cl : null, gen, slack);
  if (key === 'dungeon') return dim === 0 && !!dungeonRoomAt(x, y, z, seed, cl, gen);
  // the stores of step 5 are come on in their rooms (docs/rpg/DESIGN.md 9.11)
  if (t && t.since === 3 && key.endsWith('_store')) return t.dim === dim && storeRoomAt(key, x, y, z, seed, cl, gen);
  if ((key !== 'hearth' && key !== 'burned_hearths') || dim !== 0) return false;
  const at = houseAt(x, y, z, seed, cl, gen);
  return !!at && hasHearthstone(at, blockAt) && (key === 'hearth' || at.v.burned);
}
/** The house was built with its hearthstone and the stone is still in its cell. A stone laid in the cell of a house built
 *  before version 2, which has a plank there and no burned floor, does not count. */
export function hasHearthstone(at: { v: Village; h: House }, blockAt: (x: number, y: number, z: number) => number): boolean {
  const [hx, hy, hz] = at.h.hearth;
  return at.v.hearths && blockAt(hx, hy, hz) === B.wardstone;
}
/** The house of a village whose inside holds the feet at (x, y, z): within its walls, over its floor and under its roof. */
export function houseAt(x: number, y: number, z: number, seed: number, cl: Climate, gen: number): { v: Village; h: House } | null {
  const t = BY_KEY.get('village')!, fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
  let hit: { v: Village; h: House } | null = null;
  regionsNear(t, x, z, 40, (rx, rz) => {
    const v = villageHouses(rx, rz, seed, cl, gen);
    if (!v) return false;
    for (const h of v.houses) if (Math.abs(fx - h.hx) < h.hw && Math.abs(fz - h.hz) < h.hd && fy > h.hy && fy <= h.hy + 3) { hit = { v, h }; return true; }
    return false;
  });
  return hit;
}
