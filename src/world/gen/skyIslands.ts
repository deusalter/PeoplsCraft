// Procedural Floating Sky-Islands for Overworld aerial exploration (dim 0, gen >= 3).
// Three distinct handcrafted Terraria-inspired sky-island archetypes floating at Y = 148..178:
//  1. wind_shrine        — Stepped marble/dressed-stone courtyard ringed with cloud wisps,
//                          twin vaulted cloud-and-marble arches with open sky oculus,
//                          central Wind-Updraft Pad, and sheltered sky-shrine loot plinth.
//  2. aether_observatory — Ringed celestial terrace with starry glass/crystal pool inlay,
//                          8 crystal spire columns, hanging amethyst/prism chandeliers,
//                          twin tethered floating satellite rocks (one with updraft pad),
//                          and central Astrolabe Dais anchoring a hovering 3D armillary beacon.
//  3. celestial_citadel  — Grand multi-platform floating sanctuary with lower arrival terrace,
//                          stepped ceremonial staircase to an elevated upper sanctum,
//                          golden-obsidian colonnade, twin outer updraft wing balconies,
//                          dual sky-vault chests, and colossal summit Astrolabe Pedestal.
import { BUILD_MAX } from '../../core/constants';
import { hash01 } from '../../core/noise';
import { B } from '../../data/blocks';
import type { ChunkWriter } from './types';

export type SkyIslandKind = 'wind_shrine' | 'aether_observatory' | 'celestial_citadel';
export const SKY_ISLAND_KINDS: readonly SkyIslandKind[] = [
  'wind_shrine',
  'aether_observatory',
  'celestial_citadel',
] as const;
export const SKY_ISLAND_SINCE_GEN = 3;
export const SKY_ISLAND_MIN_Y = 148;
export const SKY_ISLAND_MAX_Y = 178;
export const SKY_ISLAND_CELL_CHUNKS = 14; // 224 blocks per region cell

export interface SkyIslandSpec {
  kind: SkyIslandKind;
  dim: 0;
  cell: number;
  chance: number;
  radius: number;
  coneDepth: number;
  reach: number;
  minY: number;
  maxY: number;
  salt: number;
  lootTable: string;
}

export interface WindUpdraftZone {
  x: number;      // world x center (e.g. padBlockX + 0.5)
  y: number;      // launch pad surface block y
  z: number;      // world z center (e.g. padBlockZ + 0.5)
  radius: number; // horizontal cylinder radius in blocks (>= 3.2)
  height: number; // vertical updraft column height in blocks (e.g. 24..30)
  boost: number;  // upward thermal boost velocity (e.g. 14..18)
}

export interface AstrolabeBeaconAnchor {
  x: number;      // world x center (e.g. pedestalX + 0.5)
  y: number;      // hover center world y (above the pedestal, e.g. pedestalTopY + 5.5)
  z: number;      // world z center (e.g. pedestalZ + 0.5)
  scale: number;  // 1.0 for aether_observatory, 1.38 for celestial_citadel
  tier: 'observatory' | 'citadel';
}

export interface SkyIslandPlacement {
  id: string;                 // `${kind}:${rx}:${rz}`
  kind: SkyIslandKind;
  rx: number;
  rz: number;
  x: number;                  // deck center integer world x
  y: number;                  // deck surface integer world y (strictly in [148, 178])
  z: number;                  // deck center integer world z
  radius: number;
  coneDepth: number;
  reach: number;
  lootTable: string;
  standX: number;             // safe standing block x
  standY: number;             // safe standing block y (open air at standY and standY+1, solid floor at standY-1)
  standZ: number;             // safe standing block z
  chests: [number, number, number, string][];
  updrafts: WindUpdraftZone[];
  beacon: AstrolabeBeaconAnchor | null;
}

export const SKY_ISLAND_SPECS: Record<SkyIslandKind, SkyIslandSpec> = {
  wind_shrine: {
    kind: 'wind_shrine',
    dim: 0,
    cell: SKY_ISLAND_CELL_CHUNKS,
    chance: 0.336, // 0.80 occupancy * 0.42 share
    radius: 10,
    coneDepth: 10,
    reach: 15,
    minY: 148,
    maxY: 162,
    salt: 911,
    lootTable: 'sky_wind_shrine',
  },
  aether_observatory: {
    kind: 'aether_observatory',
    dim: 0,
    cell: SKY_ISLAND_CELL_CHUNKS,
    chance: 0.264, // 0.80 occupancy * 0.33 share
    radius: 13,
    coneDepth: 12,
    reach: 21,
    minY: 156,
    maxY: 170,
    salt: 919,
    lootTable: 'sky_observatory',
  },
  celestial_citadel: {
    kind: 'celestial_citadel',
    dim: 0,
    cell: SKY_ISLAND_CELL_CHUNKS,
    chance: 0.2, // 0.80 occupancy * 0.25 share
    radius: 16,
    coneDepth: 15,
    reach: 25,
    minY: 164,
    maxY: 178,
    salt: 929,
    lootTable: 'sky_citadel',
  },
};

const CELL_BLOCKS = SKY_ISLAND_CELL_CHUNKS * 16; // 224
const ORIGIN_MARGIN = 36; // >= 34 blocks; max reach is 25, so islands never cross cell edges or overlap
const MAX_REACH = 25;
const REGION_OCCUPANCY = 0.8;
const SALT_OCC = 907;
const SALT_KIND = 911;
const SALT_X = 919;
const SALT_Z = 929;
const SALT_Y = 937;

// ---- Organic hull & local placement helpers -----------------------------------------

interface IslandShape {
  p1: number;
  p2: number;
  p3: number;
}

function shapeOf(cx: number, cz: number, seed: number): IslandShape {
  return {
    p1: hash01(cx, 17, cz, seed) * Math.PI * 2,
    p2: hash01(cx, 31, cz, seed) * Math.PI * 2,
    p3: hash01(cx, 53, cz, seed) * Math.PI * 2,
  };
}

function effRadius(radius: number, dx: number, dz: number, s: IslandShape): number {
  const ang = Math.atan2(dz, dx);
  const wobble = 0.94 + 0.045 * Math.sin(ang * 3 + s.p1) + 0.025 * Math.cos(ang * 5 + s.p2);
  return radius * wobble;
}

function setLocal(w: ChunkWriter, p: SkyIslandPlacement, dx: number, dy: number, dz: number, id: number): void {
  if (Math.abs(dx) > p.reach || Math.abs(dz) > p.reach) return;
  const wy = p.y + dy;
  if (wy < 1 || wy > BUILD_MAX) return;
  w.set(p.x + dx, wy, p.z + dz, id);
}

/**
 * Stamp an organic, fluted inverted-cone floating island hull underneath `topDy`
 * centered at `(ox, oz)` relative to `p`, with embedded ore/crystal veins and drifting
 * cloud wisps hugging the lower rim. Lowest block stays strictly >= `topDy - depth`.
 */
function stampFloatingHull(
  w: ChunkWriter,
  p: SkyIslandPlacement,
  ox: number,
  topDy: number,
  oz: number,
  radius: number,
  depth: number,
  seed: number,
  clearAbove: number,
  tier: 'shrine' | 'observatory' | 'citadel',
): void {
  const s = shapeOf(p.x + ox, p.z + oz, seed);
  const span = Math.ceil(radius) + 3;
  const minDx = Math.max(-span, w.ox - (p.x + ox));
  const maxDx = Math.min(span, w.ox + 15 - (p.x + ox));
  const minDz = Math.max(-span, w.oz - (p.z + oz));
  const maxDz = Math.min(span, w.oz + 15 - (p.z + oz));

  for (let lz = minDz; lz <= maxDz; lz++) {
    for (let lx = minDx; lx <= maxDx; lx++) {
      const dx = ox + lx;
      const dz = oz + lz;
      const dist = Math.hypot(lx, lz);
      const er = effRadius(radius, lx, lz, s);
      const ang = Math.atan2(lz, lx);

      // Clear air envelope above island silhouette so stray hills/trees never clip inside
      if (dist <= er + 1.5 && clearAbove > 0) {
        for (let ly = topDy + 1; ly <= topDy + clearAbove; ly++) {
          setLocal(w, p, dx, ly, dz, 0);
        }
      }

      if (dist <= er) {
        const u = dist / er;
        const flute = 0.84 + 0.14 * Math.sin(ang * 4 + s.p2) + 0.08 * Math.cos(ang * 7 + s.p3);
        const rawDepth = Math.pow(Math.max(0, 1 - u), 0.72) * depth * flute;
        // Occasional craggy hanging rock roots tucked inside the taper
        const rootRoll = hash01(p.x + dx, 41, p.z + dz, seed);
        const rootSpike = u < 0.72 && rootRoll < 0.16 ? 1 + Math.floor(rootRoll * 18) : 0;
        const colDepth = Math.max(1, Math.min(depth, Math.round(rawDepth) + rootSpike));

        for (let k = 1; k <= colDepth; k++) {
          const ly = topDy - k;
          const n = hash01(p.x + dx, p.y + ly, p.z + dz, seed + 23);
          let id: number;
          if (k === 1 && u > 0.72) {
            id = B.skysoil;
          } else if (k === colDepth && k >= 4 && n < 0.28) {
            id = tier === 'citadel' ? B.crystal_amber : B.prism_crystal;
          } else if (n < 0.055) {
            id = B.aetherium_ore;
          } else if (tier !== 'shrine' && n < 0.085) {
            id = B.prismite_ore;
          } else if (n < 0.125) {
            id = B.prism_crystal;
          } else if (tier === 'citadel' && n < 0.22) {
            id = B.nightglass;
          } else if (k <= 2 && n < 0.44) {
            id = B.stone_bricks;
          } else {
            id = B.riftstone;
          }
          setLocal(w, p, dx, ly, dz, id);
        }

        // Default top cap is natural skyturf; architecture passes overwrite interior courtyard
        setLocal(w, p, dx, topDy, dz, B.skyturf);
      }

      // Billowing cloud collar & underside wisps hugging the island rim
      const wispWave = 0.9 + 0.55 * Math.sin(ang * 4 + s.p1) + 0.35 * Math.cos(ang * 6 + s.p3);
      if (dist >= er * 0.76 && dist <= er + 1.15 * wispWave) {
        const cloudN = hash01(p.x + dx, 71, p.z + dz, seed);
        if (cloudN < 0.72 || dist > er - 0.5) {
          const baseCloudY = topDy - (dist > er ? 2 : 3);
          setLocal(w, p, dx, baseCloudY, dz, B.cloud);
          if (dist <= er + 0.6 && cloudN < 0.55) {
            setLocal(w, p, dx, baseCloudY - 1, dz, B.cloud);
          }
          if (dist > er * 0.92 && dist <= er + 0.45 && cloudN < 0.38) {
            setLocal(w, p, dx, topDy - 1, dz, B.cloud);
          }
        }
      }
    }
  }
}

function stampSkyTree(w: ChunkWriter, p: SkyIslandPlacement, dx: number, baseDy: number, dz: number, trunkH: number): void {
  for (let ly = 0; ly < trunkH; ly++) {
    setLocal(w, p, dx, baseDy + ly, dz, B.star_log);
  }
  const top = baseDy + trunkH;
  for (let oz = -2; oz <= 2; oz++) {
    for (let ox = -2; ox <= 2; ox++) {
      const m = Math.abs(ox) + Math.abs(oz);
      if (m <= 3) setLocal(w, p, dx + ox, top - 1, dz + oz, B.star_leaves);
      if (m <= 2) setLocal(w, p, dx + ox, top, dz + oz, B.star_leaves);
      if (m <= 1) setLocal(w, p, dx + ox, top + 1, dz + oz, B.star_leaves);
    }
  }
  setLocal(w, p, dx, top + 1, dz, B.star_leaves);
}

function ensureSafeStandSpot(w: ChunkWriter, p: SkyIslandPlacement, floorId: number): void {
  const sx = p.standX - p.x;
  const sy = p.standY - p.y;
  const sz = p.standZ - p.z;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      setLocal(w, p, sx + dx, sy - 2, sz + dz, B.riftstone);
      setLocal(w, p, sx + dx, sy - 1, sz + dz, floorId);
      for (let dy = 0; dy <= 4; dy++) {
        setLocal(w, p, sx + dx, sy + dy, sz + dz, 0);
      }
    }
  }
}

function stampUpdraftsAndChests(w: ChunkWriter, p: SkyIslandPlacement): void {
  // Stamp Wind-Updraft Pads with clear launch shaft overhead
  for (const u of p.updrafts) {
    const ux = Math.floor(u.x);
    const uy = u.y;
    const uz = Math.floor(u.z);
    w.set(ux, uy - 1, uz, B.gilded_bricks);
    w.set(ux, uy, uz, B.updraft_pad);
    for (let k = 1; k <= 14; k++) {
      if (uy + k <= BUILD_MAX) w.set(ux, uy + k, uz, 0);
    }
  }
  // Stamp loot chests strictly AFTER all carving/decoration
  for (const [cx, cy, cz, table] of p.chests) {
    w.set(cx, cy - 1, cz, B.gilded_bricks);
    w.set(cx, cy, cz, B.chest);
    w.set(cx, cy + 1, cz, 0);
    w.ent(cx, cy, cz, 'chest', table);
  }
}

// ---- 1. Wind Shrine -----------------------------------------------------------------

function buildWindShrine(w: ChunkWriter, p: SkyIslandPlacement, seed: number): void {
  // Pass 1: Tapered floating rock hull, skyturf rim, and billowing cloud collar
  stampFloatingHull(w, p, 0, 0, 0, p.radius, p.coneDepth, seed, 20, 'shrine');

  // Cardinal drifting cloud-puff tails hugging beneath the outer rim (within reach = 15)
  for (const [cx, cz] of [[12, 0], [-12, 0], [0, 12], [0, -12]] as const) {
    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (Math.abs(ox) + Math.abs(oz) > 1) continue;
        setLocal(w, p, cx + ox, -2, cz + oz, B.cloud);
        if (ox === 0 && oz === 0) setLocal(w, p, cx, -3, cz, B.cloud);
      }
    }
  }

  // Pass 2: Stepped marble/dressed-stone concentric courtyard (dy = 0)
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 8.6) continue;
      setLocal(w, p, dx, -1, dz, B.stone_bricks);
      if (dist <= 2.4) {
        // Central gilded & azure crystal wind-pad ring
        const diag = Math.abs(dx) === Math.abs(dz);
        const ringMat = (dx === 0 && dz === 0)
          ? B.gilded_bricks
          : diag
            ? B.crystal_cyan
            : B.gilded_bricks;
        setLocal(w, p, dx, 0, dz, ringMat);
      } else if (dist <= 5.6) {
        const spoke = dx === 0 || dz === 0;
        setLocal(w, p, dx, 0, dz, spoke ? B.wardstone : ((dx + dz) & 1) === 0 ? B.wardstone : B.stone_bricks);
      } else if (dist <= 7.4) {
        setLocal(w, p, dx, 0, dz, dist >= 6.8 ? B.gilded_bricks : B.stone_bricks);
      } else {
        // Outer marble curb lip
        setLocal(w, p, dx, 0, dz, B.wardstone);
      }
    }
  }

  // Pass 3: Four vaulted cloud-and-marble arches meeting an open-sky Oculus Ring
  // Keeping central shaft (dist <= 3.0) wide open so the Wind-Updraft launches straight skyward!
  const archDirs: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [ax, az] of archDirs) {
    // Twin gateway piers at dist = 8, flanking ±2 perpendicular so entry & sightlines stay open
    const px = -az;
    const pz = ax;
    for (const side of [-2, 2] as const) {
      const bx = ax * 8 + px * side;
      const bz = az * 8 + pz * side;
      for (let ly = 1; ly <= 5; ly++) {
        setLocal(w, p, bx, ly, bz, ly === 1 || ly === 5 ? B.gilded_bricks : B.wardstone);
      }
      setLocal(w, p, bx, 6, bz, B.cloud);
      // Warm lantern sconces on inner pier ledges
      setLocal(w, p, bx - px * Math.sign(side), 5, bz - pz * Math.sign(side), B.wardstone);
      setLocal(w, p, bx - ax, 2, bz - az, B.lantern);
    }
    // Arch lintel spanning across the gateway piers at dy = 6..7
    for (let s = -2; s <= 2; s++) {
      const lx = ax * 8 + px * s;
      const lz = az * 8 + pz * s;
      const peak = s === 0 ? 7 : Math.abs(s) === 1 ? 6 : 6;
      setLocal(w, p, lx, peak, lz, s === 0 ? B.crystal_cyan : B.wardstone);
      setLocal(w, p, lx, peak + 1, lz, B.cloud);
    }
    // Sweeping inward marble-and-cloud rib curving from gateway peak (dist=7, y=7) up to oculus (dist=4, y=10)
    const ribPts: readonly [number, number][] = [[7, 7], [6, 8], [5, 9], [4, 10]];
    for (const [rd, ry] of ribPts) {
      const rx = ax * rd;
      const rz = az * rd;
      setLocal(w, p, rx, ry, rz, rd === 4 ? B.crystal_cyan : B.wardstone);
      setLocal(w, p, rx, ry + 1, rz, B.cloud);
    }
  }

  // Open-Sky Oculus Crown Ring at dy = 10 (radius ~4.0, inner radius > 3.2 completely clear)
  for (let dz = -5; dz <= 5; dz++) {
    for (let dx = -5; dx <= 5; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist >= 3.55 && dist <= 4.55) {
        const cardinal = dx === 0 || dz === 0;
        setLocal(w, p, dx, 10, dz, cardinal ? B.crystal_cyan : B.wardstone);
        if (dist >= 3.85) setLocal(w, p, dx, 11, dz, B.cloud);
      }
    }
  }

  // Pass 4: Sheltered North Shrine Chest Plinth at (0, 2, -6) + Perimeter Star-Trees
  for (let dz = -7; dz <= -5; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      setLocal(w, p, dx, 1, dz, (dx === 0 && dz === -6) ? B.gilded_bricks : B.wardstone);
      setLocal(w, p, dx, 2, dz, 0);
      setLocal(w, p, dx, 3, dz, 0);
    }
  }
  setLocal(w, p, -1, 2, -6, B.lantern);
  setLocal(w, p, 1, 2, -6, B.lantern);
  setLocal(w, p, 0, 2, -7, B.crystal_cyan);

  // Two compact sculpted sky-trees on the outer skyturf rim
  stampSkyTree(w, p, -7, 1, -6, 3);
  stampSkyTree(w, p, 7, 1, -6, 3);
  setLocal(w, p, -6, 1, 6, B.crystal_cyan);
  setLocal(w, p, 6, 1, 6, B.crystal_cyan);

  ensureSafeStandSpot(w, p, B.wardstone);
  stampUpdraftsAndChests(w, p);
}

// ---- 2. Aether Observatory ----------------------------------------------------------

function buildAetherObservatory(w: ChunkWriter, p: SkyIslandPlacement, seed: number): void {
  // Pass 1: Main floating island hull + Twin tethered floating satellite rocks (strictly within reach = 21)
  stampFloatingHull(w, p, 0, 0, 0, p.radius, p.coneDepth, seed, 20, 'observatory');
  // East satellite rock (+16, +2, 0) — hosts secondary Wind-Updraft Pad at (+16, +3, 0)
  stampFloatingHull(w, p, 16, 2, 0, 3.0, 5, seed + 301, 14, 'observatory');
  // West satellite rock (-16, +3, 0) — hosts star-tree, prism spire, & observatory chest
  stampFloatingHull(w, p, -16, 3, 0, 3.0, 5, seed + 401, 14, 'observatory');

  // Pass 2: Ringed Celestial Terrace with Inner Star-Compass Glass/Water Pool
  for (let dz = -12; dz <= 12; dz++) {
    for (let dx = -12; dx <= 12; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 11.2) continue;
      const onAxisBridge = (Math.abs(dx) <= 1 && Math.abs(dz) <= 10) || (Math.abs(dz) <= 1 && Math.abs(dx) <= 10);
      const onDiagStar = Math.abs(Math.abs(dx) - Math.abs(dz)) <= 0 && dist <= 7.2;

      if (dist <= 3.3) {
        // Central elevated Astrolabe Dais
        setLocal(w, p, dx, -1, dz, B.wardstone);
        setLocal(w, p, dx, 0, dz, B.nightglass);
        setLocal(w, p, dx, 1, dz, dist > 2.3 ? B.gilded_bricks : B.nightglass);
      } else if (dist <= 7.2 && !onAxisBridge) {
        // Recessed glowing celestial pool covered with starlight glass panels
        setLocal(w, p, dx, -2, dz, B.riftstone);
        setLocal(w, p, dx, -1, dz, onDiagStar ? B.crystal_cyan : ((dx + dz) & 1) === 0 ? B.prism_crystal : B.water);
        setLocal(w, p, dx, 0, dz, onDiagStar ? B.crystal_cyan : B.glass);
      } else if (dist <= 10.6) {
        // Outer stone-and-marble observatory ring & cardinal walkways
        setLocal(w, p, dx, -1, dz, B.stone_bricks);
        const rim = dist >= 9.7;
        const mat = rim
          ? B.gilded_bricks
          : onAxisBridge && (dx === 0 || dz === 0)
            ? B.wardstone
            : ((dx + dz) & 1) === 0
              ? B.wardstone
              : B.stone_bricks;
        setLocal(w, p, dx, 0, dz, mat);
      }
    }
  }

  // Central Astrolabe Pedestal at (0, 2..3, 0) anchoring p.beacon at y + 6.5
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    setLocal(w, p, ox, 2, oz, B.gilded_bricks);
  }
  setLocal(w, p, 0, 2, 0, B.nightglass);
  setLocal(w, p, 0, 3, 0, B.prism_crystal);

  // Pass 3: Outer Colonnade of 8 Crystal Spire Columns (offset 22.5° so N/S/E/W approaches stay open)
  const columns: readonly [number, number][] = [
    [4, -9], [9, -4], [9, 4], [4, 9],
    [-4, 9], [-9, 4], [-9, -4], [-4, -9],
  ];
  for (let i = 0; i < columns.length; i++) {
    const [cx, cz] = columns[i];
    const accent = i % 2 === 0 ? B.crystal_violet : B.crystal_cyan;
    setLocal(w, p, cx, 1, cz, B.gilded_bricks);
    for (let ly = 2; ly <= 6; ly++) {
      setLocal(w, p, cx, ly, cz, ly === 6 ? B.gilded_bricks : B.wardstone);
    }
    setLocal(w, p, cx, 7, cz, accent);
    setLocal(w, p, cx, 8, cz, B.prism_crystal);
    setLocal(w, p, cx, 9, cz, accent);
    setLocal(w, p, cx, 10, cz, B.prism_crystal);
  }

  // Pass 4: Curved Stone Ribs + Hanging Amethyst/Prism Chandeliers
  // Four diagonal arches curving between column pairs around radius ~8.5 (leaving central beacon open!)
  const ribPairs: readonly [[number, number], [number, number], [number, number]][] = [
    [[4, -9], [9, -4], [7, -7]],
    [[9, 4], [4, 9], [7, 7]],
    [[-4, 9], [-9, 4], [-7, 7]],
    [[-9, -4], [-4, -9], [-7, -7]],
  ];
  for (const [[ax, az], [bx, bz], [mx, mz]] of ribPairs) {
    // Interpolate curved stone rib across the corner quadrant
    for (let t = 0; t <= 6; t++) {
      const f = t / 6;
      const rx = Math.round(ax + (bx - ax) * f);
      const rz = Math.round(az + (bz - az) * f);
      const ry = Math.round(7 + 4 * Math.sin(f * Math.PI));
      setLocal(w, p, rx, ry, rz, t === 3 ? B.gilded_bricks : B.wardstone);
      if (t >= 2 && t <= 4) setLocal(w, p, rx, ry + 1, rz, B.prism_crystal);
    }
    // Hanging amethyst/prism chandelier dangling beneath each arch crown at (mx, 10..6, mz)
    setLocal(w, p, mx, 10, mz, B.gilded_bricks);
    setLocal(w, p, mx, 9, mz, B.crystal_violet);
    setLocal(w, p, mx, 8, mz, B.prism_crystal);
    setLocal(w, p, mx, 7, mz, B.lantern);
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      setLocal(w, p, mx + ox, 8, mz + oz, B.crystal_violet);
    }
  }

  // Pass 5: North Observatory Vault Plinth at (0, 2, -9)
  for (let dz = -10; dz <= -8; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      setLocal(w, p, dx, 1, dz, (dx === 0 && dz === -9) ? B.gilded_bricks : B.wardstone);
      setLocal(w, p, dx, 2, dz, 0);
      setLocal(w, p, dx, 3, dz, 0);
    }
  }
  setLocal(w, p, -1, 2, -9, B.crystal_violet);
  setLocal(w, p, 1, 2, -9, B.crystal_violet);
  setLocal(w, p, 0, 2, -10, B.lantern);

  // Pass 6: Dress Twin Satellite Rocks + Floating Stepping-Stone Tethers
  // East satellite deck (+16, +2, 0) paved for Wind-Updraft Pad
  for (let oz = -2; oz <= 2; oz++) {
    for (let ox = -2; ox <= 2; ox++) {
      if (Math.hypot(ox, oz) > 2.35) continue;
      setLocal(w, p, 16 + ox, 2, oz, (Math.abs(ox) <= 1 && Math.abs(oz) <= 1) ? B.gilded_bricks : B.wardstone);
    }
  }
  setLocal(w, p, 18, 3, 0, B.crystal_cyan);
  // Stepping stones connecting East rim (11..13) to East satellite
  setLocal(w, p, 11, 1, 0, B.wardstone);
  setLocal(w, p, 12, 1, 0, B.gilded_bricks);
  setLocal(w, p, 13, 2, 0, B.wardstone);

  // West satellite deck (-16, +3, 0): sculpted star-tree, prism spire, & treasure plinth
  for (let oz = -2; oz <= 2; oz++) {
    for (let ox = -2; ox <= 2; ox++) {
      if (Math.hypot(ox, oz) > 2.4) continue;
      setLocal(w, p, -16 + ox, 3, oz, ox >= 0 ? B.wardstone : B.skyturf);
    }
  }
  // Compact crystal spire + star sapling on west edge (leaving (-15, 4, 0) clear for chest)
  for (let ly = 4; ly <= 7; ly++) {
    setLocal(w, p, -17, ly, -1, ly < 6 ? B.star_log : B.star_leaves);
  }
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    setLocal(w, p, -17 + ox, 6, -1 + oz, B.star_leaves);
  }
  setLocal(w, p, -17, 4, 1, B.prism_crystal);
  setLocal(w, p, -17, 5, 1, B.crystal_violet);
  // Floating stepping stones from West rim (-11..-13) to West satellite
  setLocal(w, p, -11, 1, 0, B.wardstone);
  setLocal(w, p, -12, 2, 0, B.gilded_bricks);
  setLocal(w, p, -13, 2, 0, B.wardstone);

  ensureSafeStandSpot(w, p, B.wardstone);
  stampUpdraftsAndChests(w, p);
}

// ---- 3. Celestial Citadel -----------------------------------------------------------

function buildCelestialCitadel(w: ChunkWriter, p: SkyIslandPlacement, seed: number): void {
  // Pass 1: Grand floating rock hull + Twin outer updraft wing balcony keels (within reach = 25)
  stampFloatingHull(w, p, 0, 0, 0, p.radius, p.coneDepth, seed, 24, 'citadel');
  stampFloatingHull(w, p, 19, 1, 0, 3.6, 7, seed + 501, 18, 'citadel');
  stampFloatingHull(w, p, -19, 1, 0, 3.6, 7, seed + 601, 18, 'citadel');

  // Pass 2: Lower Arrival Terrace (South, dy = 0) & Elevated Upper Sanctum (dy = +3)
  for (let dz = -15; dz <= 15; dz++) {
    for (let dx = -15; dx <= 15; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 15.2) continue;

      // Upper Sanctum plateau: dist <= 11.4 and dz <= 5
      if (dist <= 11.4 && dz <= 5) {
        // Solid gilded-obsidian retaining masonry from dy = 0..2
        const wallEdge = dist > 10.4 || dz === 5;
        for (let ly = 0; ly <= 2; ly++) {
          const mat = wallEdge
            ? (ly === 1 ? B.gilded_bricks : B.nightglass)
            : B.riftstone;
          setLocal(w, p, dx, ly, dz, mat);
        }
        // Upper Sanctum ceremonial deck at dy = +3
        const rim = dist > 10.2 || dz === 5;
        const axis = Math.abs(dx) <= 1 || Math.abs(dz) <= 1;
        const diag = Math.abs(Math.abs(dx) - Math.abs(dz)) === 0;
        let topMat: number;
        if (rim) {
          topMat = B.gilded_bricks;
        } else if (dist <= 3.6) {
          topMat = B.nightglass;
        } else if (axis && (dx === 0 || dz === 0)) {
          topMat = B.nightglass;
        } else if (diag && dist <= 8.5) {
          topMat = B.gilded_bricks;
        } else {
          topMat = ((dx + dz) & 1) === 0 ? B.wardstone : B.stone_bricks;
        }
        setLocal(w, p, dx, 3, dz, topMat);
        continue;
      }

      // South Lower Arrival Terrace: dz in [6..14], |dx| <= 7
      if (dz >= 6 && dz <= 14 && Math.abs(dx) <= 7 && dist <= 14.6) {
        setLocal(w, p, dx, -1, dz, B.stone_bricks);
        const edge = Math.abs(dx) === 7 || dz === 14;
        const runner = Math.abs(dx) <= 1;
        const mat = edge
          ? B.gilded_bricks
          : runner
            ? (dx === 0 ? B.nightglass : B.gilded_bricks)
            : B.wardstone;
        setLocal(w, p, dx, 0, dz, mat);
      }
    }
  }

  // Pass 3: Grand Stepped Staircase ascending South Arrival (dy=0) -> Upper Sanctum (dy=3)
  // dz=8 -> dy=1, dz=7 -> dy=2, dz=6 -> dy=3 (wide 5-block ceremonial stairs dx=-2..2)
  const stairSteps: readonly [number, number][] = [[8, 1], [7, 2], [6, 3]];
  for (const [sz, sy] of stairSteps) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let ly = 0; ly < sy; ly++) setLocal(w, p, dx, ly, sz, B.wardstone);
      setLocal(w, p, dx, sy, sz, Math.abs(dx) === 2 ? B.gilded_bricks : dx === 0 ? B.nightglass : B.wardstone);
      for (let ly = sy + 1; ly <= sy + 6; ly++) setLocal(w, p, dx, ly, sz, 0);
    }
    // Flanking stepped obsidian & gold balustrades at dx = ±3
    for (const bx of [-3, 3] as const) {
      for (let ly = 0; ly <= sy; ly++) setLocal(w, p, bx, ly, sz, B.nightglass);
      setLocal(w, p, bx, sy + 1, sz, sz === 8 ? B.gold_block : B.gilded_bricks);
      if (sz === 8) setLocal(w, p, bx, sy + 2, sz, B.lantern);
    }
  }
  // Arrival terrace flanking lanterns & balustrades
  for (const bx of [-5, 5] as const) {
    setLocal(w, p, bx, 1, 12, B.nightglass);
    setLocal(w, p, bx, 2, 12, B.lantern);
  }

  // Pass 4: Central Celestial Astrolabe Pedestal at Summit (0, 4..6, 0) anchoring p.beacon at y + 9.5
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > 3.25) continue;
      const cardinal = (Math.abs(dx) === 2 && dz === 0) || (Math.abs(dz) === 2 && dx === 0);
      setLocal(w, p, dx, 4, dz, cardinal ? B.lumenite_block : dist > 2.2 ? B.gilded_bricks : B.nightglass);
    }
  }
  // Sculpted obsidian-and-gold pedestal core
  setLocal(w, p, 0, 5, 0, B.nightglass);
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    setLocal(w, p, ox, 5, oz, B.gold_block);
  }
  setLocal(w, p, 0, 6, 0, B.lumenite_block);

  // Pass 5: Golden-Obsidian Colonnade (8 tall tapered columns encircling Upper Sanctum)
  const citadelCols: readonly [number, number][] = [
    [-4, -9], [4, -9],
    [-9, -4], [9, -4],
    [-9, 3], [9, 3],
    [-4, 5], [4, 5],
  ];
  for (const [cx, cz] of citadelCols) {
    // Base plinth at dy = 4
    setLocal(w, p, cx, 4, cz, B.gilded_bricks);
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      // Keep stair walkway & wing bridges unobstructed
      if (Math.abs(cx + ox) <= 2 && cz + oz >= 5) continue;
      setLocal(w, p, cx + ox, 4, cz + oz, B.nightglass);
    }
    // Tall alternating nightglass + gilded_bricks shaft (dy = 5..11)
    for (let ly = 5; ly <= 11; ly++) {
      setLocal(w, p, cx, ly, cz, ly % 2 === 0 ? B.gilded_bricks : B.nightglass);
    }
    // Flared golden capital (dy = 12..13)
    setLocal(w, p, cx, 12, cz, B.gold_block);
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      setLocal(w, p, cx + ox, 12, cz + oz, B.gilded_bricks);
    }
    setLocal(w, p, cx, 13, cz, B.gold_block);
    // Crown crystal beacon spire (dy = 14..15; max y = 178 + 15 = 193 <= 220)
    setLocal(w, p, cx, 14, cz, B.crystal_amber);
    setLocal(w, p, cx, 15, cz, B.prism_crystal);
  }

  // Elevated Golden-Obsidian Crown Architraves linking perimeter pairs (center open for beacon!)
  const architraves: readonly [[number, number], [number, number]][] = [
    [[-4, -9], [4, -9]],
    [[-9, -4], [-4, -9]],
    [[9, -4], [4, -9]],
    [[-9, 3], [-4, 5]],
    [[9, 3], [4, 5]],
  ];
  for (const [[ax, az], [bx, bz]] of architraves) {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const lx = Math.round(ax + (bx - ax) * f);
      const lz = Math.round(az + (bz - az) * f);
      const lift = Math.round(1.6 * Math.sin(f * Math.PI));
      setLocal(w, p, lx, 12 + lift, lz, i % 2 === 0 ? B.gold_block : B.nightglass);
      if (i === 4) setLocal(w, p, lx, 13 + lift, lz, B.crystal_amber);
    }
  }

  // Pass 6: Twin Outer Wing Balconies (+19 and -19) & Stepped Connecting Bridges
  for (const dir of [-1, 1] as const) {
    // Stepped bridge from upper sanctum edge (dx = ±11, dy = 3) to wing balcony (dx = ±16, dy = 1)
    const bridgeProfile: readonly [number, number][] = [
      [11, 3], [12, 2], [13, 2], [14, 1], [15, 1], [16, 1],
    ];
    for (const [bd, by] of bridgeProfile) {
      const bx = dir * bd;
      for (let dz = -1; dz <= 1; dz++) {
        setLocal(w, p, bx, by - 1, dz, B.nightglass);
        setLocal(w, p, bx, by, dz, dz === 0 ? B.gilded_bricks : B.wardstone);
        for (let ly = by + 1; ly <= by + 6; ly++) setLocal(w, p, bx, ly, dz, 0);
      }
    }
    // Wing Balcony Deck at (dir * 19, 1, 0)
    const wx = dir * 19;
    for (let dz = -3; dz <= 3; dz++) {
      for (let ox = -3; ox <= 3; ox++) {
        if (Math.hypot(ox, dz) > 3.35) continue;
        const rim = Math.hypot(ox, dz) > 2.3;
        setLocal(w, p, wx + ox, 0, dz, B.nightglass);
        setLocal(w, p, wx + ox, 1, dz, rim ? B.gilded_bricks : B.wardstone);
      }
    }
    // Outer wing corner beacon pylons at (dir * 22, 2..5, ±2)
    for (const pz of [-2, 2] as const) {
      setLocal(w, p, wx + dir * 2, 2, pz, B.nightglass);
      setLocal(w, p, wx + dir * 2, 3, pz, B.gold_block);
      setLocal(w, p, wx + dir * 2, 4, pz, B.crystal_amber);
    }
  }

  // Pass 7: Flanking Sanctuary Chest Pedestals & Outer Rim Star-Trees
  for (const cx of [-6, 6] as const) {
    setLocal(w, p, cx, 3, -5, B.gilded_bricks);
    setLocal(w, p, cx + Math.sign(cx), 4, -6, B.nightglass);
    setLocal(w, p, cx + Math.sign(cx), 5, -6, B.lantern);
    setLocal(w, p, cx, 4, -6, B.gold_block);
    setLocal(w, p, cx, 5, -6, B.crystal_amber);
  }
  stampSkyTree(w, p, -12, 1, -9, 4);
  stampSkyTree(w, p, 12, 1, -9, 4);

  ensureSafeStandSpot(w, p, B.wardstone);
  stampUpdraftsAndChests(w, p);
}

// ---- Public placement, query, and stamping API --------------------------------------

function buildPlacementMeta(
  kind: SkyIslandKind,
  rx: number,
  rz: number,
  x: number,
  y: number,
  z: number,
): SkyIslandPlacement {
  const spec = SKY_ISLAND_SPECS[kind];
  const id = `${kind}:${rx}:${rz}`;

  if (kind === 'wind_shrine') {
    return {
      id,
      kind,
      rx,
      rz,
      x,
      y,
      z,
      radius: spec.radius,
      coneDepth: spec.coneDepth,
      reach: spec.reach,
      lootTable: spec.lootTable,
      standX: x,
      standY: y + 1,
      standZ: z + 6,
      chests: [[x, y + 2, z - 6, spec.lootTable]],
      updrafts: [
        { x: x + 0.5, y: y + 1, z: z + 0.5, radius: 3.8, height: 26, boost: 15 },
      ],
      beacon: null,
    };
  }

  if (kind === 'aether_observatory') {
    return {
      id,
      kind,
      rx,
      rz,
      x,
      y,
      z,
      radius: spec.radius,
      coneDepth: spec.coneDepth,
      reach: spec.reach,
      lootTable: spec.lootTable,
      standX: x,
      standY: y + 1,
      standZ: z + 9,
      chests: [
        [x, y + 2, z - 9, spec.lootTable],
        [x - 15, y + 4, z, spec.lootTable],
      ],
      updrafts: [
        { x: x + 16.5, y: y + 3, z: z + 0.5, radius: 3.4, height: 26, boost: 16 },
      ],
      beacon: {
        x: x + 0.5,
        y: y + 6.5,
        z: z + 0.5,
        scale: 1.0,
        tier: 'observatory',
      },
    };
  }

  return {
    id,
    kind: 'celestial_citadel',
    rx,
    rz,
    x,
    y,
    z,
    radius: spec.radius,
    coneDepth: spec.coneDepth,
    reach: spec.reach,
    lootTable: spec.lootTable,
    standX: x,
    standY: y + 1,
    standZ: z + 12,
    chests: [
      [x - 6, y + 4, z - 5, spec.lootTable],
      [x + 6, y + 4, z - 5, spec.lootTable],
    ],
    updrafts: [
      { x: x + 19.5, y: y + 2, z: z + 0.5, radius: 3.5, height: 30, boost: 17 },
      { x: x - 19.5, y: y + 2, z: z + 0.5, radius: 3.5, height: 30, boost: 17 },
    ],
    beacon: {
      x: x + 0.5,
      y: y + 9.5,
      z: z + 0.5,
      scale: 1.38,
      tier: 'citadel',
    },
  };
}

/** Deterministic Overworld floating sky-island placement for region (rx, rz), or null if empty. */
export function skyIslandAt(
  rx: number,
  rz: number,
  seed: number,
  gen: number = SKY_ISLAND_SINCE_GEN,
): SkyIslandPlacement | null {
  if (gen < SKY_ISLAND_SINCE_GEN) return null;
  if (hash01(rx, SALT_OCC, rz, seed) >= REGION_OCCUPANCY) return null;

  const kRoll = hash01(rx, SALT_KIND, rz, seed);
  const kind: SkyIslandKind = kRoll < 0.42
    ? 'wind_shrine'
    : kRoll < 0.75
      ? 'aether_observatory'
      : 'celestial_citadel';

  const spec = SKY_ISLAND_SPECS[kind];
  const innerSpan = CELL_BLOCKS - ORIGIN_MARGIN * 2;
  const x = rx * CELL_BLOCKS + ORIGIN_MARGIN + Math.floor(hash01(rx, SALT_X, rz, seed) * innerSpan);
  const z = rz * CELL_BLOCKS + ORIGIN_MARGIN + Math.floor(hash01(rx, SALT_Z, rz, seed) * innerSpan);
  const y = spec.minY + Math.floor(hash01(rx, SALT_Y, rz, seed) * (spec.maxY - spec.minY + 1));

  return buildPlacementMeta(kind, rx, rz, x, y, z);
}

/** All floating sky-islands whose origin (x, z) lies inside [minX..maxX] × [minZ..maxZ]. */
export function skyIslandsInRegion(
  seed: number,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  kind?: SkyIslandKind,
  gen: number = SKY_ISLAND_SINCE_GEN,
): SkyIslandPlacement[] {
  if (gen < SKY_ISLAND_SINCE_GEN) return [];
  const loX = Math.min(minX, maxX);
  const hiX = Math.max(minX, maxX);
  const loZ = Math.min(minZ, maxZ);
  const hiZ = Math.max(minZ, maxZ);
  const rx0 = Math.floor(loX / CELL_BLOCKS);
  const rx1 = Math.floor(hiX / CELL_BLOCKS);
  const rz0 = Math.floor(loZ / CELL_BLOCKS);
  const rz1 = Math.floor(hiZ / CELL_BLOCKS);
  const out: SkyIslandPlacement[] = [];
  for (let rz = rz0; rz <= rz1; rz++) {
    for (let rx = rx0; rx <= rx1; rx++) {
      const p = skyIslandAt(rx, rz, seed, gen);
      if (!p) continue;
      if (kind && p.kind !== kind) continue;
      if (p.x >= loX && p.x <= hiX && p.z >= loZ && p.z <= hiZ) {
        out.push(p);
      }
    }
  }
  return out;
}

/** Nearest floating sky-island (optionally filtered by kind) to (x, z), searching outward ring by ring. */
export function nearestSkyIsland(
  seed: number,
  x: number,
  z: number,
  kind?: SkyIslandKind,
  maxSearchRegions = 16,
  gen: number = SKY_ISLAND_SINCE_GEN,
): SkyIslandPlacement | null {
  if (gen < SKY_ISLAND_SINCE_GEN) return null;
  const rx0 = Math.floor(x / CELL_BLOCKS);
  const rz0 = Math.floor(z / CELL_BLOCKS);
  let best: SkyIslandPlacement | null = null;
  let bestDistSq = Infinity;
  for (let ring = 0; ring <= maxSearchRegions; ring++) {
    for (let dz = -ring; dz <= ring; dz++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const p = skyIslandAt(rx0 + dx, rz0 + dz, seed, gen);
        if (!p) continue;
        if (kind && p.kind !== kind) continue;
        const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = p;
        }
      }
    }
    if (best && bestDistSq <= (ring * CELL_BLOCKS) ** 2) break;
  }
  return best;
}

/** Return the WindUpdraftZone containing world point (x, y, z), or null if outside all sky-island updrafts. */
export function isInsideWindUpdraft(
  seed: number,
  x: number,
  y: number,
  z: number,
  gen: number = SKY_ISLAND_SINCE_GEN,
): WindUpdraftZone | null {
  if (gen < SKY_ISLAND_SINCE_GEN) return null;
  if (y < SKY_ISLAND_MIN_Y - 2 || y > SKY_ISLAND_MAX_Y + 40) return null;
  const pad = MAX_REACH + 6;
  const rx0 = Math.floor((x - pad) / CELL_BLOCKS);
  const rx1 = Math.floor((x + pad) / CELL_BLOCKS);
  const rz0 = Math.floor((z - pad) / CELL_BLOCKS);
  const rz1 = Math.floor((z + pad) / CELL_BLOCKS);
  for (let rz = rz0; rz <= rz1; rz++) {
    for (let rx = rx0; rx <= rx1; rx++) {
      const p = skyIslandAt(rx, rz, seed, gen);
      if (!p) continue;
      for (const u of p.updrafts) {
        if (y < u.y - 0.5 || y > u.y + u.height) continue;
        const dx = x - u.x;
        const dz = z - u.z;
        if (dx * dx + dz * dz <= u.radius * u.radius) {
          return u;
        }
      }
    }
  }
  return null;
}

/** Build a single floating sky-island placement into ChunkWriter `w`. */
export function buildSkyIsland(w: ChunkWriter, p: SkyIslandPlacement, seed: number): void {
  switch (p.kind) {
    case 'wind_shrine': buildWindShrine(w, p, seed); break;
    case 'aether_observatory': buildAetherObservatory(w, p, seed); break;
    case 'celestial_citadel': buildCelestialCitadel(w, p, seed); break;
  }
}

/** Stamp any Overworld floating sky-islands overlapping chunk (cx, cz) into `w`. */
export function placeSkyIslandsInChunk(
  w: ChunkWriter,
  dim: number,
  cx: number,
  cz: number,
  seed: number,
  gen: number,
  isBlocked?: (x: number, z: number, radius: number, dim: number) => boolean,
): void {
  if (dim !== 0 || gen < SKY_ISLAND_SINCE_GEN) return;
  const x0 = cx * 16;
  const z0 = cz * 16;
  const rx0 = Math.floor((x0 - MAX_REACH) / CELL_BLOCKS);
  const rx1 = Math.floor((x0 + 15 + MAX_REACH) / CELL_BLOCKS);
  const rz0 = Math.floor((z0 - MAX_REACH) / CELL_BLOCKS);
  const rz1 = Math.floor((z0 + 15 + MAX_REACH) / CELL_BLOCKS);
  for (let rz = rz0; rz <= rz1; rz++) {
    for (let rx = rx0; rx <= rx1; rx++) {
      const p = skyIslandAt(rx, rz, seed, gen);
      if (!p) continue;
      if (
        p.x + p.reach < x0 ||
        p.x - p.reach > x0 + 15 ||
        p.z + p.reach < z0 ||
        p.z - p.reach > z0 + 15
      ) {
        continue;
      }
      if (isBlocked && isBlocked(p.x, p.z, p.reach + 2, 0)) continue;
      buildSkyIsland(w, p, seed);
    }
  }
}
