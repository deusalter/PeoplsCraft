// Underground Crystal Cavern Sub-Biomes for Overworld deep exploration (dim 0, gen >= 3).
// Three distinct handcrafted organic subterranean sub-biomes:
//  1. quartz — Luminous Quartz Grotto: recessed glowing crystal pool, stalactites/stalagmites,
//              prism_crystal & lumenite_ore veins, and 2 hidden chest alcoves behind crystal pillars.
//  2. magma  — Obsidian Magma Vault: dark deepstone/scoria/nightglass ribbed cavern arches,
//              warm lava rim basins & moat, glowing ore seams, guardian nests, and obsidian dais.
//  3. fungal — Fungal Spore Hollow: multi-elevation mossy stone terraces, mist pools,
//              giant bioluminescent subterranean mushroom pillars, and rare potion/scroll caches.
import { hash01 } from '../../core/noise';
import { B } from '../../data/blocks';
import type { Climate } from './climate';
import { DUNGEON_KINDS, DUNGEON_SPECS, dungeonAt } from './dungeons';
import { isLandmarkNear } from './landmarks';
import type { ChunkWriter } from './types';

export type CavernKind = 'quartz' | 'magma' | 'fungal';
export const CAVERN_KINDS: readonly CavernKind[] = ['quartz', 'magma', 'fungal'] as const;
export const CAVERN_SINCE_GEN = 3;
export const CAVERN_SPAWN_CLEAR = 80;

export interface CavernSpec {
  kind: CavernKind;
  dim: 0;
  cell: number;
  chance: number;
  radius: number;
  height: number;
  reach: number;
  salt: number;
  lootTable: string;
}

export const CAVERN_SPECS: Record<CavernKind, CavernSpec> = {
  quartz: {
    kind: 'quartz',
    dim: 0,
    cell: 18,
    chance: 0.78,
    radius: 15,
    height: 14,
    reach: 19,
    salt: 811,
    lootTable: 'cavern_quartz',
  },
  magma: {
    kind: 'magma',
    dim: 0,
    cell: 18,
    chance: 0.78,
    radius: 16,
    height: 15,
    reach: 20,
    salt: 823,
    lootTable: 'cavern_magma',
  },
  fungal: {
    kind: 'fungal',
    dim: 0,
    cell: 18,
    chance: 0.78,
    radius: 15,
    height: 14,
    reach: 19,
    salt: 839,
    lootTable: 'cavern_fungal',
  },
};

export interface CavernPlacement {
  kind: CavernKind;
  x: number;
  y: number;
  z: number;
  surfaceY: number;
  minSurfaceY: number;
  radius: number;
  height: number;
  reach: number;
  lootTable: string;
  standX: number;
  standY: number;
  standZ: number;
  chests: [number, number, number, string][];
  nests: [number, number, number, string][];
}

export type CavernBlockCheck = (x: number, z: number, radius: number, dim: number) => boolean;

// ---- Organic dome & deterministic noise helpers -------------------------------------

interface DomeShape {
  p1: number;
  p2: number;
  p3: number;
}

function domeShapeOf(p: CavernPlacement, seed: number): DomeShape {
  return {
    p1: hash01(p.x, 17, p.z, seed) * Math.PI * 2,
    p2: hash01(p.x, 31, p.z, seed) * Math.PI * 2,
    p3: hash01(p.x, 47, p.z, seed) * Math.PI * 2,
  };
}

/** Organic sculpted horizontal radius at angle (dx, dz), staying strictly <= radius + 1. */
function effRadius(radius: number, dx: number, dz: number, s: DomeShape): number {
  const ang = Math.atan2(dz, dx);
  const wobble = 0.9 + 0.075 * Math.sin(ang * 3 + s.p1) + 0.045 * Math.cos(ang * 5 + s.p2);
  return radius * wobble;
}

/** Organic vaulted ceiling height at local (dx, dz); returns <= 0 outside cavern interior. */
function domeCeiling(radius: number, height: number, dx: number, dz: number, s: DomeShape): number {
  const dist = Math.hypot(dx, dz);
  const er = effRadius(radius, dx, dz, s);
  if (dist >= er) return 0;
  const u = dist / er;
  const arch = Math.pow(Math.max(0, 1 - u * u), 0.56);
  const ribble = 0.9 * Math.sin(dx * 0.42 + s.p2) * Math.cos(dz * 0.42 + s.p3) * (1 - u);
  return Math.max(2, Math.min(height, Math.round(height * arch + ribble)));
}

function setLocal(w: ChunkWriter, p: CavernPlacement, dx: number, dy: number, dz: number, id: number): void {
  w.set(p.x + dx, p.y + dy, p.z + dz, id);
}

function stampStalactite(
  w: ChunkWriter,
  p: CavernPlacement,
  dx: number,
  topDy: number,
  dz: number,
  len: number,
  bodyId: number,
  altId: number,
  tipId: number,
): void {
  if (topDy < 4 || len < 2) return;
  // Wide organic root collar at ceiling
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    setLocal(w, p, dx + ox, topDy, dz + oz, bodyId);
    if (len >= 4) setLocal(w, p, dx + ox, topDy - 1, dz + oz, altId);
  }
  for (let i = 0; i < len; i++) {
    const ly = topDy - i;
    if (ly <= 2) break;
    const id = i === len - 1 ? tipId : (i === len - 2 && len >= 4) ? altId : bodyId;
    setLocal(w, p, dx, ly, dz, id);
  }
}

function stampStalagmite(
  w: ChunkWriter,
  p: CavernPlacement,
  dx: number,
  baseDy: number,
  dz: number,
  len: number,
  bodyId: number,
  midId: number,
  tipId: number,
): void {
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    setLocal(w, p, dx + ox, baseDy, dz + oz, bodyId);
    if (len >= 4) setLocal(w, p, dx + ox, baseDy + 1, dz + oz, midId);
  }
  for (let i = 0; i < len; i++) {
    const id = i === len - 1 ? tipId : i >= len - 2 ? midId : bodyId;
    setLocal(w, p, dx, baseDy + i, dz, id);
  }
}

function stampEntities(w: ChunkWriter, p: CavernPlacement, crates: readonly [number, number, number, string][]): void {
  for (const [cx, cy, cz, table] of crates) {
    w.set(cx, cy, cz, B.crate);
    w.ent(cx, cy, cz, 'crate', table);
  }
  for (const [cx, cy, cz, table] of p.chests) {
    w.set(cx, cy, cz, B.chest);
    w.ent(cx, cy, cz, 'chest', table);
  }
  for (const [nx, ny, nz, mob] of p.nests) {
    w.set(nx, ny, nz, B.brood_nest);
    w.ent(nx, ny, nz, 'nest', mob);
  }
}

function ensureSafeStandSpot(w: ChunkWriter, p: CavernPlacement, floorId: number): void {
  const sx = p.standX - p.x;
  const sy = p.standY - p.y;
  const sz = p.standZ - p.z;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      setLocal(w, p, sx + dx, sy - 2, sz + dz, B.deepstone);
      setLocal(w, p, sx + dx, sy - 1, sz + dz, floorId);
      for (let dy = 0; dy <= 4; dy++) {
        setLocal(w, p, sx + dx, sy + dy, sz + dz, 0);
      }
    }
  }
}

// ---- 1. Luminous Quartz Grotto ------------------------------------------------------

function buildQuartzGrotto(w: ChunkWriter, p: CavernPlacement, seed: number): void {
  const s = domeShapeOf(p, seed);
  const r = p.radius;
  const h = p.height;
  const reach = p.reach;

  const minDx = Math.max(-reach, w.ox - p.x);
  const maxDx = Math.min(reach, w.ox + 15 - p.x);
  const minDz = Math.max(-reach, w.oz - p.z);
  const maxDz = Math.min(reach, w.oz + 15 - p.z);

  // Pass 1: Sculpted organic dome shell, terraced stone rim, recessed crystal pool, and wall ore veins
  for (let dz = minDz; dz <= maxDz; dz++) {
    for (let dx = minDx; dx <= maxDx; dx++) {
      const dist = Math.hypot(dx, dz);
      const er = effRadius(r, dx, dz, s);
      if (dist > er + 2.6) continue;

      const ceilY = domeCeiling(r, h, dx, dz, s);
      const ang = Math.atan2(dz, dx);
      const poolR = 6.6 + 0.85 * Math.sin(ang * 3 + s.p3) + 0.45 * Math.cos(ang * 4 + s.p1);
      const rimR = 11.2 + 0.6 * Math.sin(ang * 2 + s.p2);
      const inPool = dist <= poolR;

      // Sub-floor sealing foundation (never touches bedrock since p.y >= 12)
      setLocal(w, p, dx, -3, dz, B.deepstone);

      if (ceilY <= 0) {
        // Outer enclosing rock shell sealing cavern against neighboring caves
        const shellTop = Math.max(3, Math.round(h * 0.48 * Math.max(0, 1 - (dist - er) / 2.8)));
        for (let ly = -2; ly <= shellTop; ly++) {
          const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 19);
          const wallId = n < 0.08 ? B.lumenite_ore : n < 0.14 ? B.mana_ore : n < 0.45 ? B.stone : B.deepstone;
          setLocal(w, p, dx, ly, dz, wallId);
        }
        continue;
      }

      // Interior floor profile
      let floorTop = 0;
      if (inPool) {
        // Recessed glowing crystal pool: glowing prism/cyan bed at ly = -2, water at ly = -1..0
        const glowPick = hash01(p.x + dx, p.y - 2, p.z + dz, seed + 29);
        const bedId = dist <= 2.4
          ? (glowPick < 0.55 ? B.prism_crystal : B.lumenite_block)
          : glowPick < 0.36
            ? B.prism_crystal
            : glowPick < 0.68
              ? B.crystal_cyan
              : B.deepstone;
        setLocal(w, p, dx, -2, dz, bedId);
        setLocal(w, p, dx, -1, dz, B.water);
        setLocal(w, p, dx, 0, dz, B.water);
        floorTop = 0;
      } else {
        const terrace = dist > rimR ? 2 : 1;
        setLocal(w, p, dx, -2, dz, B.deepstone);
        setLocal(w, p, dx, -1, dz, B.deepstone);
        for (let ly = 0; ly <= terrace; ly++) {
          const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 37);
          const id = ly === terrace
            ? (n < 0.08 ? B.lumenite_ore : n < 0.14 ? B.prism_crystal : n < 0.46 ? B.stone : B.deepstone)
            : B.deepstone;
          setLocal(w, p, dx, ly, dz, id);
        }
        floorTop = terrace;
      }

      // Carve organic vaulted air interior
      for (let ly = floorTop + 1; ly <= ceilY; ly++) {
        setLocal(w, p, dx, ly, dz, 0);
      }

      // Ceiling cap with embedded glowing quartz & ore veins
      for (let ly = ceilY + 1; ly <= Math.min(h + 1, ceilY + 2); ly++) {
        const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 43);
        const capId = ly === ceilY + 1
          ? (n < 0.09 ? B.prism_crystal : n < 0.17 ? B.lumenite_ore : n < 0.23 ? B.mana_ore : n < 0.5 ? B.stone : B.deepstone)
          : B.deepstone;
        setLocal(w, p, dx, ly, dz, capId);
      }

      // Wall mineral seam studs near perimeter
      if (dist >= er - 1.6 && ceilY >= 4) {
        const studH = Math.min(ceilY - 1, 2 + Math.floor(hash01(dx, 61, dz, seed) * 4));
        const n = hash01(dx, 73, dz, seed);
        if (n < 0.24) {
          setLocal(w, p, dx, studH, dz, n < 0.1 ? B.prism_crystal : n < 0.17 ? B.lumenite_ore : B.mana_ore);
        }
      }
    }
  }

  // Pass 2: Sculpted viewing platform at south rim (standX = p.x, standY = p.y + 2, standZ = p.z + 9)
  for (let dz = 7; dz <= 11; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (Math.abs(dx) === 3 && (dz === 7 || dz === 11)) continue;
      setLocal(w, p, dx, -1, dz, B.deepstone);
      setLocal(w, p, dx, 0, dz, B.deepstone);
      const edge = Math.abs(dx) === 3 || dz === 7;
      setLocal(w, p, dx, 1, dz, (dx === 0 && dz === 8) ? B.prism_crystal : edge ? B.stone_bricks : B.deepstone);
      for (let ly = 2; ly <= 7; ly++) setLocal(w, p, dx, ly, dz, 0);
    }
  }
  // Flanking glowing quartz crystal clusters on viewing platform rails
  stampStalagmite(w, p, -3, 2, 9, 4, B.deepstone, B.crystal_cyan, B.prism_crystal);
  stampStalagmite(w, p, 3, 2, 9, 4, B.deepstone, B.crystal_violet, B.prism_crystal);

  // Pass 3: Twin glowing crystal islets emerging from the recessed pool
  for (const [ix, iz, ih, accent] of [[-3, -2, 4, B.crystal_cyan], [3, 1, 5, B.crystal_violet]] as const) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > 1) continue;
        setLocal(w, p, ix + dx, -1, iz + dz, B.deepstone);
        setLocal(w, p, ix + dx, 0, iz + dz, (dx === 0 && dz === 0) ? B.lumenite_block : B.prism_crystal);
      }
    }
    for (let ly = 1; ly <= ih; ly++) {
      setLocal(w, p, ix, ly, iz, ly === ih ? B.prism_crystal : ly % 2 === 0 ? accent : B.prism_crystal);
    }
    setLocal(w, p, ix + 1, 1, iz, accent);
    setLocal(w, p, ix - 1, 1, iz, B.prism_crystal);
  }

  // Pass 4: Natural tapered ceiling stalactites & pool-rim stalagmites
  const stalactitePts: readonly [number, number, number, number][] = [
    [-4, -6, 5, B.prism_crystal],
    [4, -5, 6, B.crystal_cyan],
    [-7, -1, 5, B.crystal_cyan],
    [7, 0, 5, B.prism_crystal],
    [-2, 2, 4, B.prism_crystal],
    [3, -1, 5, B.crystal_violet],
    [-5, 5, 4, B.crystal_cyan],
    [6, 4, 4, B.prism_crystal],
    [0, -4, 6, B.prism_crystal],
    [-1, -9, 4, B.crystal_violet],
    [2, -8, 4, B.crystal_cyan],
    [-8, 4, 3, B.prism_crystal],
  ];
  for (const [sx, sz, slen, tip] of stalactitePts) {
    const topDy = domeCeiling(r, h, sx, sz, s);
    if (topDy >= 6) {
      stampStalactite(w, p, sx, topDy, sz, slen, B.deepstone, B.stone, tip);
    }
  }

  const stalagmitePts: readonly [number, number, number, number][] = [
    [-7, 3, 5, B.crystal_cyan],
    [7, 3, 4, B.crystal_violet],
    [-6, -6, 6, B.prism_crystal],
    [6, -6, 5, B.crystal_cyan],
    [-1, -8, 6, B.prism_crystal],
    [2, -8, 4, B.crystal_violet],
    [-8, 0, 5, B.prism_crystal],
    [8, 1, 5, B.crystal_cyan],
  ];
  for (const [mx, mz, mlen, tip] of stalagmitePts) {
    const ceilY = domeCeiling(r, h, mx, mz, s);
    if (ceilY >= mlen + 3) {
      stampStalagmite(w, p, mx, 1, mz, mlen, B.deepstone, B.prism_crystal, tip);
    }
  }

  // Pass 5: 2 Hidden Chest Alcoves tucked behind glowing crystal screen pillars
  const alcoves: readonly [number, number, number][] = [
    [-10, -4, 1], // west alcove, screen pillars at x = -8
    [10, -5, -1], // east alcove, screen pillars at x = +8
  ];
  for (const [ax, az, inward] of alcoves) {
    // Carve neat recessed alcove chamber & reinforce stone surround
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        setLocal(w, p, ax + dx, -1, az + dz, B.deepstone);
        setLocal(w, p, ax + dx, 0, az + dz, (dx === 0 && dz === 0) ? B.lumenite_block : B.deepstone);
        for (let ly = 1; ly <= 4; ly++) {
          const openFront = dx === inward * 2 && Math.abs(dz) <= 1 && ly <= 3;
          if (edge && !openFront) {
            const wallMat = (ly === 2 && (dx === -inward * 2 || Math.abs(dz) === 2) && ((dx + dz) & 1) === 0)
              ? B.lumenite_ore
              : B.deepstone;
            setLocal(w, p, ax + dx, ly, az + dz, wallMat);
          } else {
            setLocal(w, p, ax + dx, ly, az + dz, 0);
          }
        }
        setLocal(w, p, ax + dx, 5, az + dz, (dx === 0 && dz === 0) ? B.crystal_violet : B.deepstone);
      }
    }
    // Glowing crystal veil pillars shielding the alcove entrance while leaving side gap walkable
    for (let ly = 1; ly <= 5; ly++) {
      setLocal(w, p, ax + inward * 2, ly, az - 1, ly % 2 === 0 ? B.crystal_violet : B.prism_crystal);
    }
    for (let ly = 1; ly <= 4; ly++) {
      setLocal(w, p, ax + inward * 2, ly, az + 1, ly % 2 === 0 ? B.crystal_cyan : B.prism_crystal);
    }
    setLocal(w, p, ax - inward, 2, az, B.crystal_violet);
    setLocal(w, p, ax, 4, az, B.prism_crystal);
  }

  ensureSafeStandSpot(w, p, B.deepstone);

  // Final Pass: Entities strictly AFTER all carving
  stampEntities(w, p, [
    [p.x - 10, p.y + 1, p.z - 3, p.lootTable],
    [p.x + 10, p.y + 1, p.z - 4, p.lootTable],
  ]);
}

// ---- 2. Obsidian Magma Vault --------------------------------------------------------

function buildMagmaVault(w: ChunkWriter, p: CavernPlacement, seed: number): void {
  const s = domeShapeOf(p, seed);
  const r = p.radius;
  const h = p.height;
  const reach = p.reach;

  const minDx = Math.max(-reach, w.ox - p.x);
  const maxDx = Math.min(reach, w.ox + 15 - p.x);
  const minDz = Math.max(-reach, w.oz - p.z);
  const maxDz = Math.min(reach, w.oz + 15 - p.z);

  // Pass 1: Dark volcanic dome, molten lava rim basins, lava moat, central dais, and ore seams
  for (let dz = minDz; dz <= maxDz; dz++) {
    for (let dx = minDx; dx <= maxDx; dx++) {
      const dist = Math.hypot(dx, dz);
      const er = effRadius(r, dx, dz, s);
      if (dist > er + 2.6) continue;

      const ceilY = domeCeiling(r, h, dx, dz, s);
      setLocal(w, p, dx, -3, dz, B.deepstone);

      if (ceilY <= 0) {
        const shellTop = Math.max(3, Math.round(h * 0.5 * Math.max(0, 1 - (dist - er) / 2.8)));
        for (let ly = -2; ly <= shellTop; ly++) {
          const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 101);
          const wallId = n < 0.08 ? B.cindrite_ore : n < 0.13 ? B.gold_ore : n < 0.16 ? B.eclipsium_ore : n < 0.45 ? B.scoria : B.deepstone;
          setLocal(w, p, dx, ly, dz, wallId);
        }
        continue;
      }

      const onBridge = Math.abs(dx) <= 1 && dz >= -12 && dz <= 11;
      const onViewingDeck = Math.abs(dx) <= 3 && dz >= 8 && dz <= 13;
      const onRearShrine = Math.abs(dx) <= 3 && dz >= -13 && dz <= -9;
      const onGuardLedgeW = dx >= -11 && dx <= -7 && dz >= -1 && dz <= 3;
      const onGuardLedgeE = dx >= 7 && dx <= 11 && dz >= -4 && dz <= 0;
      const onCentralDais = dist <= 4.7;
      const inMoat = dist > 4.7 && dist <= 7.8 && !onBridge;
      const inOuterBasin = dist > 9.4 && dist <= 13.0 && !onViewingDeck && !onRearShrine && !onGuardLedgeW && !onGuardLedgeE;

      let floorTop = 0;
      if (inMoat || inOuterBasin) {
        // Recessed glowing lava basin/moat lined underneath with obsidian & scoria
        setLocal(w, p, dx, -2, dz, ((dx + dz) & 1) === 0 ? B.nightglass : B.scoria);
        setLocal(w, p, dx, -1, dz, B.lava);
        setLocal(w, p, dx, 0, dz, inOuterBasin ? B.lava : 0);
        floorTop = 0;
      } else if (onCentralDais) {
        // Raised obsidian & basalt central treasure dais
        setLocal(w, p, dx, -2, dz, B.deepstone);
        setLocal(w, p, dx, -1, dz, B.scoria);
        const rim = dist > 3.5;
        setLocal(w, p, dx, 0, dz, rim ? B.nightglass : B.deepstone);
        const innerDais = dist <= 3.1;
        if (innerDais) {
          const core = dx === 0 && dz === 0;
          setLocal(w, p, dx, 1, dz, core ? B.crystal_amber : (Math.abs(dx) === Math.abs(dz) ? B.nightglass : B.scoria));
          floorTop = 1;
        } else {
          floorTop = 0;
        }
      } else {
        // Basalt walkway, safety curbs around lava rim basins, and perimeter stone
        setLocal(w, p, dx, -2, dz, B.deepstone);
        setLocal(w, p, dx, -1, dz, B.scoria);
        const curb = (dist > 7.8 && dist <= 9.4) || (onBridge && Math.abs(dx) === 1);
        const n = hash01(p.x + dx, p.y, p.z + dz, seed + 109);
        const topMat = onBridge
          ? (dx === 0 ? B.nightglass : B.scoria)
          : curb
            ? (n < 0.45 ? B.nightglass : B.scoria)
            : (n < 0.08 ? B.cindrite_ore : n < 0.45 ? B.scoria : B.deepstone);
        setLocal(w, p, dx, 0, dz, topMat);
        floorTop = 0;
      }

      // Carve vault interior air
      for (let ly = floorTop + 1; ly <= ceilY; ly++) {
        setLocal(w, p, dx, ly, dz, 0);
      }

      // Volcanic roof shell with glowing ore seams
      for (let ly = ceilY + 1; ly <= Math.min(h + 1, ceilY + 2); ly++) {
        const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 113);
        const capId = ly === ceilY + 1
          ? (n < 0.08 ? B.cindrite_ore : n < 0.13 ? B.gold_ore : n < 0.17 ? B.crystal_amber : n < 0.5 ? B.scoria : B.deepstone)
          : B.deepstone;
        setLocal(w, p, dx, ly, dz, capId);
      }

      // Wall glowing volcanic ore veins
      if (dist >= er - 1.8 && ceilY >= 4) {
        const seamY = 2 + Math.floor(Math.sin(dx * 0.5 + dz * 0.5 + s.p1) * 2 + 2.5);
        if (seamY >= 1 && seamY < ceilY) {
          const n = hash01(dx, 131, dz, seed);
          if (n < 0.34) {
            const oreId = n < 0.14 ? B.cindrite_ore : n < 0.23 ? B.gold_ore : n < 0.29 ? B.crystal_amber : B.eclipsium_ore;
            setLocal(w, p, dx, seamY, dz, oreId);
          }
        }
      }
    }
  }

  // Pass 2: Dramatic Dark Basalt / Deepstone / Nightglass Ribbed Cavern Arches Overhead
  for (const az of [-5, 0, 5]) {
    const span = az === 0 ? 13 : 11;
    for (let dx = -span; dx <= span; dx++) {
      const t = dx / span;
      const archY = Math.round(3 + (h - 4) * (1 - t * t));
      const ceilY = domeCeiling(r, h, dx, az, s);
      if (ceilY <= 0) continue;
      // Heavy buttress piers at arch feet
      if (Math.abs(dx) >= span - 1) {
        for (let ly = -1; ly <= archY; ly++) {
          const id = ly % 3 === 0 ? B.nightglass : ly % 2 === 0 ? B.scoria : B.deepstone;
          setLocal(w, p, dx, ly, az, id);
          if (ly <= 3) {
            setLocal(w, p, dx, ly, az - 1, B.deepstone);
            setLocal(w, p, dx, ly, az + 1, B.deepstone);
          }
        }
      } else {
        // Ribbed arch voussoirs with glowing ore & amber keystones
        const keystone = Math.abs(dx) <= 1;
        const oreRib = Math.abs(dx) === 4 || Math.abs(dx) === 8;
        const mainId = keystone ? B.crystal_amber : oreRib ? B.cindrite_ore : (Math.abs(dx) & 1) === 0 ? B.nightglass : B.deepstone;
        setLocal(w, p, dx, archY, az, mainId);
        if (archY + 1 <= ceilY + 1) {
          setLocal(w, p, dx, archY + 1, az, keystone ? B.nightglass : B.scoria);
        }
        // Thick rib shoulders
        if (Math.abs(dx) >= span - 4 && archY - 1 >= 2) {
          setLocal(w, p, dx, archY - 1, az, B.deepstone);
        }
      }
    }
  }
  // Longitudinal obsidian spine rib tying the 3 transverse arches together along dx = 0
  for (let dz = -11; dz <= 10; dz++) {
    const t = dz / 12;
    const spineY = Math.min(h, Math.round(6 + (h - 6) * (1 - t * t * 0.65)));
    const ceilY = domeCeiling(r, h, 0, dz, s);
    if (ceilY >= spineY) {
      const id = dz % 4 === 0 ? B.crystal_amber : dz % 2 === 0 ? B.nightglass : B.scoria;
      setLocal(w, p, 0, spineY, dz, id);
    }
  }

  // Pass 3: Obsidian viewing ledge (standX = p.x, standY = p.y + 2, standZ = p.z + 10)
  for (let dz = 8; dz <= 12; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      setLocal(w, p, dx, -1, dz, B.deepstone);
      setLocal(w, p, dx, 0, dz, B.scoria);
      const border = Math.abs(dx) === 3 || dz === 8;
      setLocal(w, p, dx, 1, dz, border ? B.nightglass : (dx === 0 ? B.scoria : B.deepstone));
      for (let ly = 2; ly <= 7; ly++) setLocal(w, p, dx, ly, dz, 0);
    }
  }
  // Stepping stone down from viewing ledge (ly=1) onto bridge (ly=0)
  setLocal(w, p, 0, 1, 8, B.scoria);
  setLocal(w, p, -3, 2, 10, B.nightglass); setLocal(w, p, -3, 3, 10, B.hearth_brazier);
  setLocal(w, p, 3, 2, 10, B.nightglass); setLocal(w, p, 3, 3, 10, B.hearth_brazier);

  // Pass 4: Central dais braziers & rear volcanic altar shrine (dz = -12..-10)
  setLocal(w, p, -2, 2, 2, B.hearth_brazier);
  setLocal(w, p, 2, 2, 2, B.hearth_brazier);
  setLocal(w, p, -2, 2, -2, B.nightglass); setLocal(w, p, -2, 3, -2, B.crystal_amber);
  setLocal(w, p, 2, 2, -2, B.nightglass); setLocal(w, p, 2, 3, -2, B.crystal_amber);

  for (let dz = -12; dz <= -10; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      setLocal(w, p, dx, 0, dz, B.deepstone);
      setLocal(w, p, dx, 1, dz, (dx === 0 && dz === -11) ? B.nightglass : B.scoria);
      for (let ly = 2; ly <= 5; ly++) setLocal(w, p, dx, ly, dz, 0);
    }
  }
  setLocal(w, p, -2, 2, -12, B.nightglass); setLocal(w, p, -2, 3, -12, B.cindrite_ore);
  setLocal(w, p, 2, 2, -12, B.nightglass); setLocal(w, p, 2, 3, -12, B.cindrite_ore);
  setLocal(w, p, 0, 2, -12, B.eclipsium_ore); setLocal(w, p, 0, 3, -12, B.crystal_amber);

  // Pass 5: Flanking Guardian Nest Ledges at (-9, 1, 1) and (9, 1, -2)
  for (const [gx, gz] of [[-9, 1], [9, -2]] as const) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > 3) continue;
        setLocal(w, p, gx + dx, -1, gz + dz, B.deepstone);
        setLocal(w, p, gx + dx, 0, gz + dz, (dx === 0 && dz === 0) ? B.nightglass : B.scoria);
        for (let ly = 1; ly <= 4; ly++) setLocal(w, p, gx + dx, ly, gz + dz, 0);
      }
    }
    setLocal(w, p, gx + (gx < 0 ? -1 : 1), 1, gz - 1, B.cindrite_ore);
    setLocal(w, p, gx + (gx < 0 ? -1 : 1), 1, gz + 1, B.gold_ore);
  }

  // Volcanic stalactites hanging between the arches
  for (const [sx, sz, slen] of [[-6, -8, 4], [6, -7, 5], [-7, 4, 4], [7, 5, 4], [-3, -3, 3], [4, 3, 3]] as const) {
    const topDy = domeCeiling(r, h, sx, sz, s);
    if (topDy >= 7) {
      stampStalactite(w, p, sx, topDy, sz, slen, B.scoria, B.nightglass, B.crystal_amber);
    }
  }

  ensureSafeStandSpot(w, p, B.scoria);

  // Final Pass: Entities strictly AFTER all carving
  stampEntities(w, p, [
    [p.x + 2, p.y + 2, p.z - 1, p.lootTable],
  ]);
}

// ---- 3. Fungal Spore Hollow ---------------------------------------------------------

function stampGiantMushroom(
  w: ChunkWriter,
  p: CavernPlacement,
  mx: number,
  baseDy: number,
  mz: number,
  stemH: number,
  capR: number,
  capId: number,
  ceilLimit: number,
): void {
  const actualH = Math.max(4, Math.min(stemH, ceilLimit - baseDy - 2));
  // Flared root buttresses at base
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    setLocal(w, p, mx + ox, baseDy, mz + oz, B.gloom_stem);
  }
  // Sturdy gloom_stem trunk
  for (let ly = 0; ly < actualH; ly++) {
    setLocal(w, p, mx, baseDy + ly, mz, B.gloom_stem);
  }
  // Wide curved bioluminescent mushroom canopy
  const capY = baseDy + actualH;
  for (let dz = -capR; dz <= capR; dz++) {
    for (let dx = -capR; dx <= capR; dx++) {
      const d = Math.hypot(dx, dz);
      if (d > capR + 0.35) continue;
      if (d <= capR - 1.1) {
        setLocal(w, p, mx + dx, capY + 1, mz + dz, capId);
        if (d <= 1.1) setLocal(w, p, mx + dx, capY + 2, mz + dz, capId);
      } else {
        // Curved drooping rim edge
        setLocal(w, p, mx + dx, capY, mz + dz, capId);
      }
    }
  }
  // Glowing sporelamp gills tucked directly underneath the canopy
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    setLocal(w, p, mx + ox, capY, mz + oz, B.sporelamp);
  }
}

function buildFungalHollow(w: ChunkWriter, p: CavernPlacement, seed: number): void {
  const s = domeShapeOf(p, seed);
  const r = p.radius;
  const h = p.height;
  const reach = p.reach;

  const minDx = Math.max(-reach, w.ox - p.x);
  const maxDx = Math.min(reach, w.ox + 15 - p.x);
  const minDz = Math.max(-reach, w.oz - p.z);
  const maxDz = Math.min(reach, w.oz + 15 - p.z);

  // Pass 1: Organic dome with multi-elevation mossy stone terraces and shallow glowing mist pools
  for (let dz = minDz; dz <= maxDz; dz++) {
    for (let dx = minDx; dx <= maxDx; dx++) {
      const dist = Math.hypot(dx, dz);
      const er = effRadius(r, dx, dz, s);
      if (dist > er + 2.6) continue;

      const ceilY = domeCeiling(r, h, dx, dz, s);
      setLocal(w, p, dx, -3, dz, B.deepstone);

      if (ceilY <= 0) {
        const shellTop = Math.max(3, Math.round(h * 0.48 * Math.max(0, 1 - (dist - er) / 2.8)));
        for (let ly = -2; ly <= shellTop; ly++) {
          const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 211);
          const wallId = n < 0.28 ? B.moss_stone : n < 0.5 ? B.gloomstone : B.deepstone;
          setLocal(w, p, dx, ly, dz, wallId);
        }
        continue;
      }

      // Compute multi-elevation terrace height (0 = central basin, 1 = mid ledge, 2 = upper rim terrace)
      const terraceWave = Math.sin(dx * 0.22 + s.p1) * 1.4 + Math.cos(dz * 0.25 + s.p2) * 1.4;
      const effDist = dist + terraceWave * 0.65;
      let floorY = 0;
      if (dz >= 6 && dist >= 6.5) {
        floorY = 2; // South overlook terrace
      } else if (effDist > 9.6) {
        floorY = 2;
      } else if (effDist > 5.8) {
        floorY = 1;
      } else {
        floorY = 0;
      }

      // Shallow bioluminescent mist pool pockets on the lowest basin floor
      const inPool = floorY === 0 && (
        ((dx + 1) * (dx + 1) + (dz - 1) * (dz - 1) <= 9) ||
        ((dx - 3) * (dx - 3) + (dz + 3) * (dz + 3) <= 5)
      );

      setLocal(w, p, dx, -2, dz, B.deepstone);
      if (inPool) {
        const g = hash01(p.x + dx, p.y - 1, p.z + dz, seed + 223);
        setLocal(w, p, dx, -1, dz, g < 0.25 ? B.sporelamp : g < 0.55 ? B.gloomcap_teal : B.gloomstone);
        setLocal(w, p, dx, 0, dz, B.water);
      } else {
        for (let ly = -1; ly <= floorY; ly++) {
          if (ly < floorY) {
            setLocal(w, p, dx, ly, dz, ly === floorY - 1 ? B.mossy_bricks : B.moss_stone);
          } else {
            const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 227);
            const topId = n < 0.48 ? B.mycel : n < 0.8 ? B.moss_stone : B.mossy_bricks;
            setLocal(w, p, dx, ly, dz, topId);
          }
        }
      }

      // Carve interior air
      for (let ly = floorY + 1; ly <= ceilY; ly++) {
        setLocal(w, p, dx, ly, dz, 0);
      }

      // Mossy cavern ceiling with embedded fungal cap clusters & glowing sporelamps
      for (let ly = ceilY + 1; ly <= Math.min(h + 1, ceilY + 2); ly++) {
        const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 233);
        const capId = ly === ceilY + 1
          ? (n < 0.06 ? B.sporelamp : n < 0.14 ? B.gloomcap_teal : n < 0.21 ? B.gloomcap_violet : n < 0.55 ? B.moss_stone : B.deepstone)
          : B.deepstone;
        setLocal(w, p, dx, ly, dz, capId);
      }

      // Lush floor flora dressing (kept clear of viewing platform & cache plinths)
      const nearStand = Math.abs(dx) <= 3 && dz >= 7 && dz <= 11;
      const nearCache = (Math.abs(dx + 5) <= 1 && Math.abs(dz + 2) <= 1) || (Math.abs(dx - 8) <= 1 && Math.abs(dz + 2) <= 1);
      if (!inPool && !nearStand && !nearCache && ceilY >= floorY + 3) {
        const fl = hash01(p.x + dx, 241, p.z + dz, seed);
        if (fl < 0.08) setLocal(w, p, dx, floorY + 1, dz, B.glowshroom);
        else if (fl < 0.14) setLocal(w, p, dx, floorY + 1, dz, B.lumen_frond);
        else if (fl < 0.19) setLocal(w, p, dx, floorY + 1, dz, B.mushroom_brown);
        else if (fl < 0.23) setLocal(w, p, dx, floorY + 1, dz, B.mushroom_red);
      }
    }
  }

  // Pass 2: Sculpted Upper Mossy Viewing Terrace (standX = p.x, standY = p.y + 3, standZ = p.z + 9)
  for (let dz = 7; dz <= 11; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (Math.abs(dx) === 3 && (dz === 7 || dz === 11)) continue;
      setLocal(w, p, dx, 0, dz, B.moss_stone);
      setLocal(w, p, dx, 1, dz, B.mossy_bricks);
      const edge = Math.abs(dx) === 3 || dz === 7;
      setLocal(w, p, dx, 2, dz, edge ? B.mossy_bricks : (dx === 0 ? B.mycel : B.moss_stone));
      for (let ly = 3; ly <= 8; ly++) setLocal(w, p, dx, ly, dz, 0);
    }
  }
  // Stepped mossy descent from viewing terrace down to the fungal floor
  setLocal(w, p, 0, 1, 6, B.mossy_bricks); setLocal(w, p, -1, 1, 6, B.moss_stone); setLocal(w, p, 1, 1, 6, B.moss_stone);
  setLocal(w, p, -3, 3, 9, B.glowshroom);
  setLocal(w, p, 3, 3, 9, B.glowshroom);
  setLocal(w, p, -2, 3, 7, B.lumen_frond);
  setLocal(w, p, 2, 3, 7, B.lumen_frond);

  // Pass 3: 5 Giant Bioluminescent Subterranean Mushroom Pillars
  const mushrooms: readonly [number, number, number, number, number, number][] = [
    [-5, 1, -4, 7, 3, B.gloomcap_teal],
    [5, 1, -5, 6, 3, B.gloomcap_violet],
    [-7, 2, 2, 5, 2, B.gloomcap_violet],
    [6, 2, 3, 6, 3, B.gloomcap_teal],
    [0, 1, -8, 8, 3, B.gloomcap_teal],
  ];
  for (const [mx, baseDy, mz, stemH, capR, capId] of mushrooms) {
    const ceilY = domeCeiling(r, h, mx, mz, s);
    if (ceilY >= baseDy + 5) {
      // Ensure solid mycelial pad beneath stem
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          setLocal(w, p, mx + dx, baseDy - 1, mz + dz, B.mycel);
        }
      }
      stampGiantMushroom(w, p, mx, baseDy, mz, stemH, capR, capId, ceilY);
    }
  }

  // Pass 4: Hanging moss/fungal tendrils with glowing sporelamps from the ceiling
  for (const [tx, tz, tlen] of [[-2, -1, 3], [3, -2, 4], [-3, 4, 3], [2, 4, 3], [0, -4, 4]] as const) {
    const topDy = domeCeiling(r, h, tx, tz, s);
    if (topDy >= 8) {
      stampStalactite(w, p, tx, topDy, tz, tlen, B.moss_stone, B.gloom_stem, B.sporelamp);
    }
  }

  // Pass 5: Prepare solid mossy cache plinths for rare potion/scroll chests & crates
  // Cache 1 under northwest giant mushroom canopy (-5, 1, -2)
  for (let dz = -3; dz <= -1; dz++) {
    for (let dx = -6; dx <= -4; dx++) {
      setLocal(w, p, dx, 0, dz, B.mossy_bricks);
      setLocal(w, p, dx, 1, dz, 0);
      setLocal(w, p, dx, 2, dz, 0);
    }
  }
  setLocal(w, p, -6, 1, -2, B.glowshroom);
  // Cache 2 on eastern mossy terrace (8, 2, -2)
  for (let dz = -3; dz <= -1; dz++) {
    for (let dx = 7; dx <= 9; dx++) {
      setLocal(w, p, dx, 0, dz, B.moss_stone);
      setLocal(w, p, dx, 1, dz, B.mossy_bricks);
      setLocal(w, p, dx, 2, dz, 0);
      setLocal(w, p, dx, 3, dz, 0);
    }
  }
  setLocal(w, p, 8, 2, -3, B.glowshroom);
  setLocal(w, p, 8, 2, -1, B.lumen_frond);
  // Crate pads at (5, 1, -3) and (-7, 2, 0)
  setLocal(w, p, 5, 0, -3, B.mossy_bricks); setLocal(w, p, 5, 1, -3, 0);
  setLocal(w, p, -7, 1, 0, B.mossy_bricks); setLocal(w, p, -7, 2, 0, 0);

  ensureSafeStandSpot(w, p, B.moss_stone);

  // Final Pass: Entities strictly AFTER all carving
  stampEntities(w, p, [
    [p.x + 5, p.y + 1, p.z - 3, p.lootTable],
    [p.x - 7, p.y + 2, p.z, p.lootTable],
  ]);
}

// ---- Public build entry point -------------------------------------------------------

export function buildCavern(w: ChunkWriter, p: CavernPlacement, seed?: number): void {
  const s = seed ?? (((p.x * 73856093) ^ (p.z * 19349663) ^ (p.y * 83492791)) | 0);
  switch (p.kind) {
    case 'quartz': buildQuartzGrotto(w, p, s); break;
    case 'magma': buildMagmaVault(w, p, s); break;
    case 'fungal': buildFungalHollow(w, p, s); break;
  }
}

// ---- Deterministic region placement & chunk stamping --------------------------------

function buildPlacementMeta(
  spec: CavernSpec,
  x: number,
  y: number,
  z: number,
  surfaceY: number,
  minSurfaceY: number,
): CavernPlacement {
  if (spec.kind === 'quartz') {
    return {
      kind: 'quartz',
      x,
      y,
      z,
      surfaceY,
      minSurfaceY,
      radius: spec.radius,
      height: spec.height,
      reach: spec.reach,
      lootTable: spec.lootTable,
      standX: x,
      standY: y + 2,
      standZ: z + 9,
      chests: [
        [x - 10, y + 1, z - 4, spec.lootTable],
        [x + 10, y + 1, z - 5, spec.lootTable],
      ],
      nests: [],
    };
  }
  if (spec.kind === 'magma') {
    return {
      kind: 'magma',
      x,
      y,
      z,
      surfaceY,
      minSurfaceY,
      radius: spec.radius,
      height: spec.height,
      reach: spec.reach,
      lootTable: spec.lootTable,
      standX: x,
      standY: y + 2,
      standZ: z + 10,
      chests: [
        [x, y + 2, z, spec.lootTable],
        [x, y + 2, z - 11, spec.lootTable],
      ],
      nests: [
        [x - 9, y + 1, z + 1, 'stonegnawer'],
        [x + 9, y + 1, z - 2, 'cinder_wisp'],
      ],
    };
  }
  return {
    kind: 'fungal',
    x,
    y,
    z,
    surfaceY,
    minSurfaceY,
    radius: spec.radius,
    height: spec.height,
    reach: spec.reach,
    lootTable: spec.lootTable,
    standX: x,
    standY: y + 3,
    standZ: z + 9,
    chests: [
      [x - 5, y + 1, z - 2, spec.lootTable],
      [x + 8, y + 2, z - 2, spec.lootTable],
    ],
    nests: [],
  };
}

function rawCavernAt(
  spec: CavernSpec,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
): CavernPlacement | null {
  if (gen < CAVERN_SINCE_GEN) return null;
  if (hash01(rx, spec.salt, rz, seed) >= spec.chance) return null;

  const size = spec.cell * 16;
  const margin = spec.reach + 2;
  const x = rx * size + margin + Math.floor(hash01(rx, spec.salt + 1, rz, seed) * (size - margin * 2));
  const z = rz * size + margin + Math.floor(hash01(rx, spec.salt + 2, rz, seed) * (size - margin * 2));

  let surfaceY = 80;
  let minSurfaceY = 80;

  if (cl) {
    const sp = cl.spawn;
    if ((x - sp[0]) ** 2 + (z - sp[1]) ** 2 < CAVERN_SPAWN_CLEAR * CAVERN_SPAWN_CLEAR) return null;

    // Sample surface height at 9 points across the cavern footprint
    const r = spec.radius;
    const d = Math.round(r * 0.7);
    surfaceY = cl.heightAt(x, z);
    minSurfaceY = surfaceY;
    const samples: readonly [number, number][] = [
      [r, 0], [-r, 0], [0, r], [0, -r],
      [d, d], [d, -d], [-d, d], [-d, -d],
    ];
    for (const [ox, oz] of samples) {
      const h = cl.heightAt(x + ox, z + oz);
      if (h < minSurfaceY) minSurfaceY = h;
    }
    // Never generate beneath deep oceans or low basins
    if (minSurfaceY < 64) return null;
  }

  const maxBaseY = Math.min(24, Math.min(minSurfaceY - 14, 46) - spec.height);
  if (maxBaseY < 12) return null;
  const y = 12 + Math.floor(hash01(rx, spec.salt + 3, rz, seed) * (maxBaseY - 12 + 1));
  if (y - 3 < 5 || y + spec.height > Math.min(minSurfaceY - 14, 46)) return null;

  return buildPlacementMeta(spec, x, y, z, surfaceY, minSurfaceY);
}

/** Reject overlap with earlier sibling cavern kinds in the Overworld. */
function overlapsEarlierCavern(
  p: CavernPlacement,
  spec: CavernSpec,
  seed: number,
  cl: Climate | null,
  gen: number,
): boolean {
  for (const otherKind of CAVERN_KINDS) {
    if (otherKind === spec.kind) break;
    const u = CAVERN_SPECS[otherKind];
    const minDist = spec.reach + u.reach + 20;
    const size = u.cell * 16;
    for (let rz = Math.floor((p.z - minDist) / size); rz <= Math.floor((p.z + minDist) / size); rz++) {
      for (let rx = Math.floor((p.x - minDist) / size); rx <= Math.floor((p.x + minDist) / size); rx++) {
        const q = rawCavernAt(u, rx, rz, seed, cl, gen);
        if (q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < minDist * minDist) return true;
      }
    }
  }
  return false;
}

/** Reject overlap with any Overworld multi-room dungeon complex (seam_catacomb, sun_reliquary). */
function overlapsOverworldDungeon(
  p: CavernPlacement,
  spec: CavernSpec,
  seed: number,
  cl: Climate | null,
  gen: number,
): boolean {
  for (const dk of DUNGEON_KINDS) {
    const du = DUNGEON_SPECS[dk];
    if (du.dim !== 0) continue;
    const minDist = spec.reach + du.reach + 20;
    const size = du.cell * 16;
    for (let rz = Math.floor((p.z - minDist) / size); rz <= Math.floor((p.z + minDist) / size); rz++) {
      for (let rx = Math.floor((p.x - minDist) / size); rx <= Math.floor((p.x + minDist) / size); rx++) {
        const q = dungeonAt(dk, rx, rz, seed, cl, gen);
        if (q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < minDist * minDist) return true;
      }
    }
  }
  return false;
}

/** Deterministic cavern placement for a region, or null if skipped/blocked. */
export function cavernAt(
  kind: CavernKind,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: CavernBlockCheck,
): CavernPlacement | null {
  const spec = CAVERN_SPECS[kind];
  const p = rawCavernAt(spec, rx, rz, seed, cl, gen);
  if (!p) return null;
  if (overlapsEarlierCavern(p, spec, seed, cl, gen)) return null;
  if (isLandmarkNear(p.x, p.z, spec.reach, 0, seed, cl, gen)) return null;
  if (overlapsOverworldDungeon(p, spec, seed, cl, gen)) return null;
  if (isBlocked && isBlocked(p.x, p.z, spec.reach, 0)) return null;
  return p;
}

/** Nearest underground cavern sub-biome of a given kind to (x, z), searching outward ring by ring. */
export function locateCavern(
  kind: CavernKind,
  x: number,
  z: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: CavernBlockCheck,
  maxRings = 10,
): CavernPlacement | null {
  if (gen < CAVERN_SINCE_GEN) return null;
  const spec = CAVERN_SPECS[kind];
  const size = spec.cell * 16;
  const rx0 = Math.floor(x / size);
  const rz0 = Math.floor(z / size);
  let best: CavernPlacement | null = null;
  let bestDistSq = Infinity;
  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dz = -ring; dz <= ring; dz++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const p = cavernAt(kind, rx0 + dx, rz0 + dz, seed, cl, gen, isBlocked);
        if (!p) continue;
        const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = p;
        }
      }
    }
    if (best && bestDistSq < (ring * size) ** 2) break;
  }
  return best;
}

/** Return all underground caverns whose footprint overlaps chunk (cx, cz) in `dim`. */
export function cavernsNearChunk(
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: CavernBlockCheck,
): CavernPlacement[] {
  if (dim !== 0 || gen < CAVERN_SINCE_GEN) return [];
  const x0 = cx * 16;
  const z0 = cz * 16;
  const out: CavernPlacement[] = [];
  for (const kind of CAVERN_KINDS) {
    const spec = CAVERN_SPECS[kind];
    const rx = Math.floor(cx / spec.cell);
    const rz = Math.floor(cz / spec.cell);
    // Cheap bounds rejection BEFORE running landmark, dungeon & structure clearance checks
    const raw = rawCavernAt(spec, rx, rz, seed, cl, gen);
    if (!raw) continue;
    if (raw.x + spec.reach < x0 || raw.x - spec.reach > x0 + 15 || raw.z + spec.reach < z0 || raw.z - spec.reach > z0 + 15) continue;
    if (overlapsEarlierCavern(raw, spec, seed, cl, gen)) continue;
    if (isLandmarkNear(raw.x, raw.z, spec.reach, 0, seed, cl, gen)) continue;
    if (overlapsOverworldDungeon(raw, spec, seed, cl, gen)) continue;
    if (isBlocked && isBlocked(raw.x, raw.z, spec.reach, 0)) continue;
    out.push(raw);
  }
  return out;
}

/** Stamp any underground caverns overlapping chunk (cx, cz) into `w`. */
export function placeCavernsInChunk(
  w: ChunkWriter,
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
  isBlocked?: CavernBlockCheck,
): CavernPlacement[] {
  const hits = cavernsNearChunk(dim, cx, cz, seed, cl, gen, isBlocked);
  for (const p of hits) {
    buildCavern(w, p, seed);
  }
  return hits;
}
