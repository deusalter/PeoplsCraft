// The store builder (docs/rpg/DESIGN.md 9.3): one plan of rooms, passages, shells and contents for each kind, worked out
// from the seed and the climate alone, which the build stamps chunk by chunk and the host, the client's map and the
// Mud Store's elder site read back. `storePlan` is read by part 7's Mud Store site.
import { hash01, hashInt, mulberry32 } from '../../core/noise';
import { B } from '../../data/blocks';
import { STORE_SPECS, type StoreKind } from '../../data/stores';
import type { Climate } from './climate';
import { dungeonRooms, regionsNear, structAt, structRow } from './structures';
import { quarryAxes } from './traces';
import type { ChunkWriter } from './types';

/** A room's inside: its least corner and its size (9 x 5 x 9). */
export interface StoreRoom { x: number; y: number; z: number; w: number; h: number; d: number; fitted: boolean }
/** A passage's inside: a box, with a floor that may step (the Mud Store's stairs) and a fill of sand. */
export interface StoreHall { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; floor?: (x: number, z: number) => number }
export type Cell = [number, number, number];
export interface StorePlan {
  kind: string; rooms: StoreRoom[];
  rx: number; rz: number; origin: Cell;
  halls: StoreHall[];
  /** Store chests: the cell and the table as the build writes it (with its variant). */
  chests: [number, number, number, string][];
  nests: [number, number, number, string][];
  /** The cell over which an older animal of the store rises (the Mud Store's Mahakaddam). */
  elder?: Cell;
  /** Blocks laid besides the rooms and halls, last: caps, rings, housings, a stone on the sea bed. */
  extra: [number, number, number, number][];
  /** Air cut besides the rooms and halls (the Mud Store's shaft, the Sand Store's hole), with a shell round it. */
  cut: Cell[];
  /** The Sunk Store's roof cells of room 0, which open it to the sea. */
  roof?: Cell[];
}

const ROOM = 9, HIGH = 5;
const room = (cx: number, y: number, cz: number, fitted = false): StoreRoom => ({ x: cx - 4, y, z: cz - 4, w: ROOM, h: HIGH, d: ROOM, fitted });
const mid = (q: StoreRoom): [number, number] => [q.x + 4, q.z + 4];
/** A passage 3 wide from the middle of one room to the middle of the next, along the one axis they differ in. */
function hall(a: StoreRoom, b: StoreRoom, y0: number, y1: number, floor?: (x: number, z: number) => number): StoreHall {
  const [ax, az] = mid(a), [bx, bz] = mid(b);
  return { x0: Math.min(ax, bx) - 1, z0: Math.min(az, bz) - 1, x1: Math.max(ax, bx) + 1, z1: Math.max(az, bz) + 1, y0, y1, floor };
}

/** The middle of each room of a store with its origin at (x, z): the `dungeonRooms` walk, each next room 12 to 16 strides
 *  across or along from the last and kept within `keep` of the origin. Where the drawn step would share a cell with an
 *  earlier room, the step turns: the other sign, then the other axis; null where every way is taken. */
export function storeRooms(n: number, x: number, z: number, r: () => number, keep: number): [number, number][] | null {
  const rooms: [number, number][] = [[x, z]];
  const clamp = (v: number, o: number): number => Math.max(o - keep, Math.min(o + keep, v));
  for (let i = 1; i < n; i++) {
    const p = rooms[i - 1], horiz = r() < 0.5, len = 12 + ((r() * 5) | 0), sign = r() < 0.5 ? -1 : 1;
    let next: [number, number] | null = null;
    for (const [h, sg] of [[horiz, sign], [horiz, -sign], [!horiz, sign], [!horiz, -sign]] as const) {
      const q: [number, number] = [clamp(p[0] + (h ? len * sg : 0), x), clamp(p[1] + (h ? 0 : len * sg), z)];
      if (rooms.some((o) => Math.max(Math.abs(o[0] - q[0]), Math.abs(o[1] - q[1])) < ROOM + 3)) continue;
      next = q;
      break;
    }
    if (!next) return null;
    rooms.push(next);
  }
  return rooms;
}

/** Cell size of each store row's regions, for the hashes of its own choices (salt per row, 9.3). */
const CELL: Record<string, number> = { sea_store: 24, mud_store: 12, quarry_store: 8, sand_store: 16, air_store: 20, dungeon: 10 };
const SALT: Record<string, number> = { sea_store: 257, mud_store: 263, quarry_store: 211, sand_store: 277, air_store: 283, dungeon: 37 };
export const regionOf = (kind: string, x: number): number => Math.floor(x / (CELL[kind] * 16));

/** The plan of a store of `kind` with its origin at `o` in region (rx, rz), or null where its rooms cannot be laid. */
export function planAt(kind: StoreKind, o: Cell, rx: number, rz: number, seed: number, cl: Climate | null, gen: number): StorePlan | null {
  const r = mulberry32(hashInt(rx, SALT[kind], rz, seed)), [x, , z] = o;
  const plan: StorePlan = { kind, rooms: [], rx, rz, origin: o, halls: [], chests: [], nests: [], extra: [], cut: [] };
  const spec = STORE_SPECS[kind];
  const put = (list: [number, number, number, string][], i: number, dx: number, dy: number, dz: number, what: string): void => {
    const q = plan.rooms[i < 0 ? plan.rooms.length + i : i], [cx, cz] = mid(q);
    list.push([cx + dx, q.y + dy, cz + dz, what]);
  };
  if (kind === 'sea_store') {
    if (!cl) return null;
    const bed = cl.heightAt(x, z), y = bed - 4 - HIGH;
    // two rows of three, walked as one chain: along the first row, then back along the second
    const at = [[-14, -7], [0, -7], [14, -7], [14, 7], [0, 7], [-14, 7]];
    at.forEach(([dx, dz], i) => plan.rooms.push(room(x + dx, y, z + dz, i === spec.fittedRoom)));
    // a passage's floor is one higher than a room's, so water fills a room before it runs on
    for (let i = 1; i < 6; i++) plan.halls.push(hall(plan.rooms[i - 1], plan.rooms[i], y + 1, y + 3));
    plan.extra.push([x, bed + 1, z, B.wardstone]);
    const q = plan.rooms[0];
    plan.roof = [];
    for (let dz = 0; dz < ROOM; dz++) for (let dx = 0; dx < ROOM; dx++) plan.roof.push([q.x + dx, y + HIGH, q.z + dz]);
    put(plan.nests, 1, 2, 0, 2, 'stonegnawer'); put(plan.nests, 3, 2, 0, 2, 'rustbound');
    put(plan.chests, 5, 0, 0, 0, hash01(rx, 317, rz, seed) < 0.5 ? 'sea_inner_jar' : 'sea_inner');
    put(plan.chests, 4, 0, 0, 0, 'sea');
  } else if (kind === 'mud_store') {
    if (!cl) return null;
    const g = cl.heightAt(x, z), walk = storeRooms(4, x, z, r, 24);
    if (!walk) return null;
    const top = g - 10 - HIGH;
    walk.forEach(([cx, cz], i) => plan.rooms.push(room(cx, top - 3 * i, cz)));
    for (let i = 1; i < 4; i++) {
      const a = plan.rooms[i - 1], b = plan.rooms[i], [ax, az] = mid(a), [bx, bz] = mid(b);
      // a stair of three steps down from a's floor to b's, beginning at a's wall
      const along = ax !== bx, s0 = along ? ax : az, dir = Math.sign((along ? bx : bz) - s0);
      const floor = (cx: number, cz: number): number => { const k = ((along ? cx : cz) - s0) * dir - 5; return a.y - Math.max(0, Math.min(3, k)); };
      plan.halls.push(hall(a, b, b.y, a.y + 2, floor));
    }
    // the way in: a one-wide shaft under a ring of four dressed stones sunk in the mud, capped with a fitted stone
    for (let y = g - 2; y >= top + HIGH; y--) plan.cut.push([x, y, z]);
    plan.extra.push([x, g - 1, z, B.fitted_stone]);
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) plan.extra.push([x + dx, g, z + dz, B.wardstone]);
    for (let i = 0; i < 4; i++) put(plan.nests, i, 2, i === 3 ? 3 : 2, 2, 'bog_lurker');
    put(plan.chests, 3, -2, 3, -2, 'mud');
    const q = plan.rooms[3], [ex, ez] = mid(q);
    plan.elder = [ex, q.y + 3, ez];
  } else if (kind === 'quarry_store') {
    if (!cl) return null;
    const { d, p } = quarryAxes(x, z, cl), top = o[1];
    const at = (a: number, b: number): [number, number] => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
    const ground = (a: number, b: number): number => { const [cx, cz] = at(a, b); return cl.heightAt(cx, cz); };
    const box = (a0: number, a1: number, b0: number, b1: number): [number, number, number, number] => {
      const [ux, uz] = at(a0, b0), [vx, vz] = at(a1, b1);
      return [Math.min(ux, vx), Math.min(uz, vz), Math.max(ux, vx), Math.max(uz, vz)];
    };
    // the rooms lie low enough that the rock stands to their roofs' shell; the cut steps down to them a stride at a time
    let under = Infinity;
    for (let a = 40; a <= 64; a++) for (let b = -5; b <= 5; b++) under = Math.min(under, ground(a, b));
    const y = Math.min(top, under - 6);
    if (top - y > QUARRY_DROP) return null;
    const floor = (a: number): number => Math.max(y + 1, top + 1 - Math.max(0, a - 7));
    // the cut runs from the back face's middle cell into the rock, then the two rooms lie beyond it; a stride that steps
    // down is a stride taller, so the step above leaves the head room it had
    for (let a = 7; a <= 40; a++) {
      const [c0, c1, c2, c3] = box(a, a, -1, 1), y0 = floor(a), y1 = floor(a - 1) + 2;
      for (let b = -2; b <= 2; b++) if (ground(a, b) < y1 + 1) return null;
      plan.halls.push({ x0: c0, z0: c1, x1: c2, z1: c3, y0, y1 });
    }
    for (const [a, fit] of [[45, false], [59, true]] as const) { const [cx, cz] = at(a, 0); plan.rooms.push(room(cx, y + 1, cz, fit)); }
    plan.halls.push(hall(plan.rooms[0], plan.rooms[1], y + 1, y + 3));
    // three housings left unfinished in room 0, each a 3 x 3 x 2 of half-dressed stone with one dressed face
    for (const a of [41, 44, 47]) for (let da = 0; da < 3; da++) for (let b = -4; b <= -2; b++) for (let k = 0; k < 2; k++) {
      const [cx, cz] = at(a + da, b);
      plan.extra.push([cx, y + 1 + k, cz, b === -2 ? B.wardstone : B.rough_block]);
    }
    const [n0x, n0z] = at(45, 2), [n1x, n1z] = at(57, 2), [chx, chz] = at(59, -2);
    plan.nests.push([n0x, y + 1, n0z, 'stonegnawer'], [n1x, y + 1, n1z, 'stonegnawer']);
    plan.chests.push([chx, y + 1, chz, hash01(rx, 272, rz, seed) < 0.34 ? 'quarry_inner_jar' : 'quarry_inner']);
  } else if (kind === 'sand_store') {
    if (!cl) return null;
    const g = cl.heightAt(x, z), walk = storeRooms(4, x, z, r, 22);
    if (!walk) return null;
    const y = g - 8 - HIGH;
    walk.forEach(([cx, cz]) => plan.rooms.push(room(cx, y, cz)));
    for (let i = 1; i < 4; i++) plan.halls.push(hall(plan.rooms[i - 1], plan.rooms[i], y, y + 2));
    // where the burrowing kind came up into it: a 2 x 2 hole down 4 into deep rock
    const [hx, hz] = mid(plan.rooms[0]);
    for (let k = 1; k <= 4; k++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) plan.cut.push([hx + dx, y - k, hz + dz]);
    put(plan.chests, 3, -2, 0, 0, 'sand');
    put(plan.nests, 3, 2, 0, 0, 'cinder_wisp');
  } else if (kind === 'air_store') {
    const y = o[1];
    plan.rooms.push(room(x - 6, y + 1, z), room(x + 6, y + 1, z, true));
    plan.halls.push(hall(plan.rooms[0], plan.rooms[1], y + 1, y + 3));
    // the way in, on the side away from the inner room
    plan.halls.push({ x0: x - 13, z0: z - 1, x1: x - 6, z1: z + 1, y0: y + 1, y1: y + 3 });
    put(plan.chests, 0, 0, 0, 0, 'air');
    const jar = hash01(rx, 331, rz, seed) < 0.5, net = hash01(rx, 337, rz, seed) < 0.34;
    put(plan.chests, 1, 0, 0, 0, 'air_inner' + (jar ? '_jar' : '') + (net ? '_net' : ''));
  } else return null;
  return plan;
}

/** How far below the quarry's floor a Quarry Store's rooms may lie: the 32 strides of its cut step down one each. */
export const QUARRY_DROP = 32;

/** Inside a room or a passage of the plan: air in the build. */
function inside(plan: StorePlan, x: number, y: number, z: number): boolean {
  for (const q of plan.rooms) if (x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d && y >= q.y && y < q.y + q.h) return true;
  for (const h of plan.halls) if (x >= h.x0 && x <= h.x1 && z >= h.z0 && z <= h.z1 && y <= h.y1 && y >= (h.floor ? h.floor(x, z) : h.y0)) return true;
  return false;
}
/** In the shell of a fitted room: the room's box with its walls, floor and roof. */
export function inFitted(plan: StorePlan, x: number, y: number, z: number): boolean {
  for (const q of plan.rooms) if (q.fitted && x >= q.x - 1 && x <= q.x + q.w && z >= q.z - 1 && z <= q.z + q.d && y >= q.y - 1 && y <= q.y + q.h) return true;
  return false;
}
/** The room of the plan whose inside holds the cell, or -1. */
export function roomAt(plan: StorePlan, x: number, y: number, z: number): number {
  return plan.rooms.findIndex((q) => x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d && y >= q.y && y < q.y + q.h);
}

/** Stamp a store's plan into the chunk the writer covers. */
export function buildStore(w: ChunkWriter, plan: StorePlan): void {
  const kind = plan.kind as StoreKind, spec = STORE_SPECS[kind], shell = B[spec.shell];
  const cutShell = kind === 'sand_store' ? B.deepstone : kind === 'mud_store' ? B.fitted_stone : shell;
  const x0 = w.ox, z0 = w.oz, x1 = w.ox + 15, z1 = w.oz + 15;
  const each = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, fn: (x: number, y: number, z: number) => void): void => {
    for (let z = Math.max(az, z0); z <= Math.min(bz, z1); z++) for (let x = Math.max(ax, x0); x <= Math.min(bx, x1); x++) for (let y = ay; y <= by; y++) fn(x, y, z);
  };
  const wall = (x: number, y: number, z: number): void => { if (!inside(plan, x, y, z)) w.set(x, y, z, shell); };
  for (const q of plan.rooms) each(q.x - 1, q.y - 1, q.z - 1, q.x + q.w, q.y + q.h, q.z + q.d, wall);
  for (const h of plan.halls) each(h.x0 - 1, (h.floor ? h.y0 : h.y0) - 1, h.z0 - 1, h.x1 + 1, h.y1 + 1, h.z1 + 1, wall);
  for (const [cx, cy, cz] of plan.cut) each(cx - 1, cy - 1, cz - 1, cx + 1, cy + 1, cz + 1, (x, y, z) => { if (!inside(plan, x, y, z) && !plan.cut.some((c) => c[0] === x && c[1] === y && c[2] === z)) w.set(x, y, z, cutShell); });
  // a passage stops at a fitted room's shell; the room's own inside is cleared like any other
  const air = (x: number, y: number, z: number): void => { if (inside(plan, x, y, z) && (roomAt(plan, x, y, z) >= 0 || !inFitted(plan, x, y, z))) w.set(x, y, z, 0); };
  for (const q of plan.rooms) each(q.x, q.y, q.z, q.x + q.w - 1, q.y + q.h - 1, q.z + q.d - 1, air);
  for (const h of plan.halls) each(h.x0, h.y0, h.z0, h.x1, h.y1, h.z1, air);
  for (const [cx, cy, cz] of plan.cut) each(cx, cy, cz, cx, cy, cz, (x, y, z) => w.set(x, y, z, 0));
  // a fitted room's whole shell is fitted stone, so a passage that meets it stops at its wall
  for (const q of plan.rooms) if (q.fitted) each(q.x - 1, q.y - 1, q.z - 1, q.x + q.w, q.y + q.h, q.z + q.d, (x, y, z) => {
    if (x === q.x - 1 || x === q.x + q.w || z === q.z - 1 || z === q.z + q.d || y === q.y - 1 || y === q.y + q.h) w.set(x, y, z, B.fitted_stone);
  });
  for (const [i, block, height] of spec.fill) {
    const q = plan.rooms[i];
    each(q.x, q.y, q.z, q.x + q.w - 1, q.y + height - 1, q.z + q.d - 1, (x, y, z) => w.set(x, y, z, B[block]));
  }
  if (kind === 'sand_store') for (const h of plan.halls) each(h.x0, h.y0, h.z0, h.x1, h.y0 + 1, h.z1, (x, y, z) => { if (roomAt(plan, x, y, z) < 0) w.set(x, y, z, B.sand); });
  for (const [x, y, z, id] of plan.extra) w.set(x, y, z, id);
  if (kind === 'air_store') {
    // the disc the rooms stand on, island rock under island turf, and two posts capped with crystal
    const [ox, oy, oz] = plan.origin;
    for (let k = 0; k < 3; k++) {
      const R = 13 - k * 3;
      each(ox - R, oy - k, oz - R, ox + R, oy - k, oz + R, (x, y, z) => { if ((x - ox) ** 2 + (z - oz) ** 2 <= R * R + R && !inFitted(plan, x, y, z) && roomAt(plan, x, y + 1, z) < 0) w.set(x, y, z, k === 0 ? B.skyturf : B.riftstone); });
    }
    for (const [dx, dz, hgt] of [[-3, 9, 3], [3, -9, 2]]) { for (let k = 1; k <= hgt; k++) w.set(ox + dx, oy + k, oz + dz, B.star_log); w.set(ox + dx, oy + hgt + 1, oz + dz, B.prism_crystal); }
  }
  for (const [x, y, z, mob] of plan.nests) { w.set(x, y, z, B.brood_nest); w.ent(x, y, z, 'nest', mob); }
  for (const [x, y, z, table] of plan.chests) { w.set(x, y, z, B.chest); w.ent(x, y, z, 'chest', STORE_MARK + table); }
}
/** A chest's loot as a version 3 store build writes it: the table behind this mark is rolled for each opener (9.5). */
export const STORE_MARK = '+';

/** The plan of a Sealed Store (`dungeon`) as its build lays it: from version 3 on, the room before the last is fitted,
 *  holding the Sealed Bench or a chest, and the last room's chest is a store chest. */
function dungeonPlan(o: Cell, rx: number, rz: number, seed: number, gen: number): StorePlan | null {
  if (gen < 2) return null;
  const [x, y, z] = o, mids = dungeonRooms(x, z, mulberry32(hashInt(rx, 37, rz, seed))), n = mids.length, v3 = gen >= 3;
  const plan: StorePlan = { kind: 'dungeon', rooms: [], rx, rz, origin: o, halls: [], chests: [], nests: [], extra: [], cut: [] };
  mids.forEach(([cx, cz], i) => plan.rooms.push(room(cx, y, cz, v3 && i === n - 2)));
  for (let i = 1; i < n; i++) plan.halls.push(hall(plan.rooms[i - 1], plan.rooms[i], y, y + 2));
  mids.forEach(([cx, cz], i) => {
    if (i === n - 1) { if (v3) plan.chests.push([cx, y, cz, 'store']); }
    else if (v3 && i === n - 2) {
      if (hash01(rx, 311, rz, seed) < 0.25) plan.extra.push([cx, y, cz, B.sealed_bench]);
      else plan.chests.push([cx, y, cz, hash01(rx, 313, rz, seed) < 0.34 ? 'sealed_jar' : 'sealed']);
    } else if (i > 0 || n < 5) plan.nests.push([cx, y, cz, i % 2 ? 'rustbound' : 'stonegnawer']);
  });
  return plan;
}
/** What a version 3 build does to a Sealed Store after the rooms of step 4 are laid: the fitted room's shell, what lies
 *  in it, and the store chest of the last room in place of the old one. */
export function sealDungeon(w: ChunkWriter, plan: StorePlan): void {
  const q = plan.rooms.find((r) => r.fitted);
  if (!q) return;
  for (let z = q.z - 1; z <= q.z + q.d; z++) for (let x = q.x - 1; x <= q.x + q.w; x++) for (let y = q.y - 1; y <= q.y + q.h; y++) {
    if (x === q.x - 1 || x === q.x + q.w || z === q.z - 1 || z === q.z + q.d || y === q.y - 1 || y === q.y + q.h) w.set(x, y, z, B.fitted_stone);
  }
  const mine = new Set([...plan.chests, ...plan.extra].map(([x, y, z]) => `${x},${y},${z}`));
  w.ents = w.ents.filter((e) => !mine.has(`${e.x},${e.y},${e.z}`));
  for (const [x, y, z, id] of plan.extra) w.set(x, y, z, id);
  for (const [x, y, z, table] of plan.chests) { w.set(x, y, z, B.chest); w.ent(x, y, z, 'chest', STORE_MARK + table); }
}

/** The rooms of the store of `kind` whose region is (rx, rz), or null where there is none. */
export function storePlan(kind: string, rx: number, rz: number, seed: number, cl: Climate, gen: number): StorePlan | null {
  const t = structRow(kind);
  if (!t || !(kind in STORE_SPECS)) return null;
  const o = structAt(t, rx, rz, seed, t.dim === 0 ? cl : null, gen);
  if (!o) return null;
  return kind === 'dungeon' ? dungeonPlan(o, rx, rz, seed, gen) : planAt(kind as StoreKind, o, rx, rz, seed, cl, gen);
}
/** The kinds of store, each a row of `STRUCTS`. */
export const STORE_KINDS = Object.keys(STORE_SPECS) as StoreKind[];
/** Whether feet at (x, y, z) stand in a room of a store of `kind`, in the realm of its row. */
export function storeRoomAt(kind: string, x: number, y: number, z: number, seed: number, cl: Climate, gen: number): boolean {
  const t = structRow(kind);
  if (!t) return false;
  return regionsNear(t, x, z, (t.long ? t.reach! : t.radius) + 2, (rx, rz) => {
    const plan = storePlan(kind, rx, rz, seed, cl, gen);
    return !!plan && roomAt(plan, Math.floor(x), Math.floor(y), Math.floor(z)) >= 0;
  });
}
