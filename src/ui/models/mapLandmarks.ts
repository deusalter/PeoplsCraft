// Pure deterministic world-map viewport queries for procedural Dungeons, Crystal Caverns,
// Floating Sky-Islands, and Crucible Trial Altars, with bounded region caches for fast pan/zoom.
import { type Slots, hasText, tx } from '../../core/text';
import type { Climate } from '../../world/gen/climate';
import {
  CAVERN_KINDS,
  CAVERN_SINCE_GEN,
  CAVERN_SPECS,
  type CavernKind,
  type CavernPlacement,
  cavernAt,
} from '../../world/gen/caverns';
import {
  DUNGEON_KINDS,
  DUNGEON_SINCE_GEN,
  DUNGEON_SPECS,
  type DungeonKind,
  type DungeonPlacement,
  dungeonAt,
} from '../../world/gen/dungeons';
import {
  SKY_ISLAND_SINCE_GEN,
  type SkyIslandKind,
  skyIslandsInRegion,
} from '../../world/gen/skyIslands';

export type MapLandmarkGroup = 'dungeon' | 'cavern' | 'sky_island' | 'trial';
export const MAP_LANDMARK_GROUPS: readonly MapLandmarkGroup[] = [
  'dungeon',
  'cavern',
  'sky_island',
  'trial',
] as const;

export type MapLandmarkFilters = Record<MapLandmarkGroup, boolean>;

export function defaultLandmarkFilters(): MapLandmarkFilters {
  return { dungeon: true, cavern: true, sky_island: true, trial: true };
}

export type MapLandmarkGlyph =
  | 'dungeon'
  | 'cavern_quartz'
  | 'cavern_magma'
  | 'cavern_fungal'
  | 'sky_island'
  | 'trial_altar';

export interface MapLandmarkMarker {
  id: string;
  group: MapLandmarkGroup;
  kind: string;
  name: string;
  detail: string;
  glyph: MapLandmarkGlyph;
  x: number;
  y: number;
  z: number;
  dim: number;
}

export interface MapLandmarksQuery {
  dim: number;
  seed: number;
  gen: number;
  climate: Climate | null;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  filters?: Partial<MapLandmarkFilters>;
  include?: (x: number, z: number) => boolean;
}

// ---- Bounded region caches ----------------------------------------------------------

const MAX_CACHE_ENTRIES = 4096;
const dungeonRegionCache = new Map<string, DungeonPlacement | null>();
const cavernRegionCache = new Map<string, CavernPlacement | null>();

export function clearMapLandmarkCache(): void {
  dungeonRegionCache.clear();
  cavernRegionCache.clear();
}

function cachedDungeonAt(
  kind: DungeonKind,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate | null,
  gen: number,
): DungeonPlacement | null {
  const key = `${seed},${gen},${kind},${rx},${rz},${cl ? 1 : 0}`;
  let hit = dungeonRegionCache.get(key);
  if (hit !== undefined) return hit;
  if (dungeonRegionCache.size >= MAX_CACHE_ENTRIES) dungeonRegionCache.clear();
  hit = dungeonAt(kind, rx, rz, seed, cl, gen);
  dungeonRegionCache.set(key, hit);
  return hit;
}

function cachedCavernAt(
  kind: CavernKind,
  rx: number,
  rz: number,
  seed: number,
  cl: Climate,
  gen: number,
): CavernPlacement | null {
  const key = `${seed},${gen},${kind},${rx},${rz}`;
  let hit = cavernRegionCache.get(key);
  if (hit !== undefined) return hit;
  if (cavernRegionCache.size >= MAX_CACHE_ENTRIES) cavernRegionCache.clear();
  hit = cavernAt(kind, rx, rz, seed, cl, gen);
  cavernRegionCache.set(key, hit);
  return hit;
}

// ---- Localized label helpers with safe fallbacks ------------------------------------

function textOr(key: string, fallback: string, slots?: Slots): string {
  if (hasText(key)) return tx(key, slots);
  return slots
    ? fallback.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in slots ? String(slots[k]) : m))
    : fallback;
}

const DUNGEON_LABEL: Record<DungeonKind, readonly [key: string, fallback: string]> = {
  seam_catacomb: ['ui.crew:dng_seam_catacomb', 'Seam Catacomb'],
  sun_reliquary: ['ui.crew:dng_sun_reliquary', 'Sun Reliquary'],
  ashen_sanctum: ['ui.crew:dng_ashen_sanctum', 'Cinder Sanctum'],
  celestial_citadel: ['ui.crew:dng_celestial_citadel', 'Celestial Vault'],
};

const CAVERN_LABEL: Record<CavernKind, readonly [key: string, fallback: string, glyph: MapLandmarkGlyph]> = {
  quartz: ['ui.crew:cav_quartz', 'Quartz Grotto', 'cavern_quartz'],
  magma: ['ui.crew:cav_magma', 'Magma Vault', 'cavern_magma'],
  fungal: ['ui.crew:cav_fungal', 'Spore Hollow', 'cavern_fungal'],
};

const SKY_LABEL: Record<SkyIslandKind, readonly [key: string, fallback: string]> = {
  wind_shrine: ['ui.crew:sky_wind_shrine', 'Wind-Updraft Spire'],
  aether_observatory: ['ui.crew:sky_aether_observatory', 'Aether Observatory'],
  celestial_citadel: ['ui.crew:sky_celestial_citadel', 'Celestial Citadel'],
};

const GROUP_ORDER: Record<MapLandmarkGroup, number> = {
  dungeon: 0,
  cavern: 1,
  sky_island: 2,
  trial: 3,
};

function sortMarkers(list: MapLandmarkMarker[]): MapLandmarkMarker[] {
  list.sort(
    (a, b) =>
      GROUP_ORDER[a.group] - GROUP_ORDER[b.group] ||
      a.x - b.x ||
      a.z - b.z ||
      a.id.localeCompare(b.id),
  );
  return list;
}

function validClimate(cl: Climate | null): Climate | null {
  return cl && typeof cl.heightAt === 'function' ? cl : null;
}

function boundsOf(q: MapLandmarksQuery): [loX: number, loZ: number, hiX: number, hiZ: number] {
  return [
    Math.min(q.minX, q.maxX),
    Math.min(q.minZ, q.maxZ),
    Math.max(q.minX, q.maxX),
    Math.max(q.minZ, q.maxZ),
  ];
}

// ---- Viewport query functions -------------------------------------------------------

export function dungeonsInViewport(q: MapLandmarksQuery): MapLandmarkMarker[] {
  if (q.gen < DUNGEON_SINCE_GEN) return [];
  const cl = q.dim === 0 ? validClimate(q.climate) : null;
  if (q.dim === 0 && !cl) return [];
  const [loX, loZ, hiX, hiZ] = boundsOf(q);
  const out: MapLandmarkMarker[] = [];
  const detail = textOr('ui.crew:dng_detail', '3-room dungeon complex');
  for (const kind of DUNGEON_KINDS) {
    const spec = DUNGEON_SPECS[kind];
    if (spec.dim !== q.dim) continue;
    const size = spec.cell * 16;
    const rx0 = Math.floor(loX / size);
    const rx1 = Math.floor(hiX / size);
    const rz0 = Math.floor(loZ / size);
    const rz1 = Math.floor(hiZ / size);
    const [nameKey, nameFallback] = DUNGEON_LABEL[kind];
    const name = textOr(nameKey, nameFallback);
    for (let rz = rz0; rz <= rz1; rz++) {
      for (let rx = rx0; rx <= rx1; rx++) {
        const p = cachedDungeonAt(kind, rx, rz, q.seed, cl, q.gen);
        if (!p) continue;
        if (p.x < loX || p.x > hiX || p.z < loZ || p.z > hiZ) continue;
        if (q.include && !q.include(p.x, p.z)) continue;
        out.push({
          id: 'dng:' + kind + `@${rx},${rz}`,
          group: 'dungeon',
          kind: p.kind,
          name,
          detail,
          glyph: 'dungeon',
          x: Math.round(p.x),
          y: Math.round(p.y),
          z: Math.round(p.z),
          dim: p.dim,
        });
      }
    }
  }
  return sortMarkers(out);
}

export function cavernsInViewport(q: MapLandmarksQuery): MapLandmarkMarker[] {
  if (q.dim !== 0 || q.gen < CAVERN_SINCE_GEN) return [];
  const cl = validClimate(q.climate);
  if (!cl) return [];
  const [loX, loZ, hiX, hiZ] = boundsOf(q);
  const out: MapLandmarkMarker[] = [];
  for (const kind of CAVERN_KINDS) {
    const spec = CAVERN_SPECS[kind];
    const size = spec.cell * 16;
    const rx0 = Math.floor(loX / size);
    const rx1 = Math.floor(hiX / size);
    const rz0 = Math.floor(loZ / size);
    const rz1 = Math.floor(hiZ / size);
    const [nameKey, nameFallback, glyph] = CAVERN_LABEL[kind];
    const name = textOr(nameKey, nameFallback);
    for (let rz = rz0; rz <= rz1; rz++) {
      for (let rx = rx0; rx <= rx1; rx++) {
        const p = cachedCavernAt(kind, rx, rz, q.seed, cl, q.gen);
        if (!p) continue;
        if (p.x < loX || p.x > hiX || p.z < loZ || p.z > hiZ) continue;
        if (q.include && !q.include(p.x, p.z)) continue;
        const y = Math.round(p.y);
        out.push({
          id: 'cav:' + kind + `@${rx},${rz}`,
          group: 'cavern',
          kind: p.kind,
          name,
          detail: textOr('ui.crew:cav_detail', 'Underground cavern, Y {y}', { y }),
          glyph,
          x: Math.round(p.x),
          y,
          z: Math.round(p.z),
          dim: 0,
        });
      }
    }
  }
  return sortMarkers(out);
}

export function skyIslandsInViewport(q: MapLandmarksQuery): MapLandmarkMarker[] {
  if (q.dim !== 0 || q.gen < SKY_ISLAND_SINCE_GEN) return [];
  const [loX, loZ, hiX, hiZ] = boundsOf(q);
  const islands = skyIslandsInRegion(q.seed, loX, loZ, hiX, hiZ, undefined, q.gen);
  const out: MapLandmarkMarker[] = [];
  for (const p of islands) {
    if (p.x < loX || p.x > hiX || p.z < loZ || p.z > hiZ) continue;
    if (q.include && !q.include(p.x, p.z)) continue;
    const [nameKey, nameFallback] = SKY_LABEL[p.kind];
    const y = Math.round(p.y);
    out.push({
      id: `sky:${p.id}`,
      group: 'sky_island',
      kind: p.kind,
      name: textOr(nameKey, nameFallback),
      detail: textOr('ui.crew:sky_detail', 'Sky-island, Y {y}', { y }),
      glyph: 'sky_island',
      x: Math.round(p.x),
      y,
      z: Math.round(p.z),
      dim: 0,
    });
  }
  return sortMarkers(out);
}

export function trialAltarsInViewport(q: MapLandmarksQuery): MapLandmarkMarker[] {
  if (q.gen < DUNGEON_SINCE_GEN) return [];
  const cl = q.dim === 0 ? validClimate(q.climate) : null;
  if (q.dim === 0 && !cl) return [];
  const [loX, loZ, hiX, hiZ] = boundsOf(q);
  const out: MapLandmarkMarker[] = [];
  const name = textOr('ui.crew:trial_altar', 'Crucible Trial Altar');
  const detail = textOr('ui.crew:trial_detail', 'Wave arena & graded vault');
  for (const kind of DUNGEON_KINDS) {
    const spec = DUNGEON_SPECS[kind];
    if (spec.dim !== q.dim) continue;
    const size = spec.cell * 16;
    // Pad scan by spec.reach so an altarPos inside the viewport is not missed when its dungeon origin sits just outside.
    const rx0 = Math.floor((loX - spec.reach) / size);
    const rx1 = Math.floor((hiX + spec.reach) / size);
    const rz0 = Math.floor((loZ - spec.reach) / size);
    const rz1 = Math.floor((hiZ + spec.reach) / size);
    for (let rz = rz0; rz <= rz1; rz++) {
      for (let rx = rx0; rx <= rx1; rx++) {
        const p = cachedDungeonAt(kind, rx, rz, q.seed, cl, q.gen);
        if (!p || !p.altarPos) continue;
        const [ax, ay, az] = p.altarPos;
        if (ax < loX || ax > hiX || az < loZ || az > hiZ) continue;
        if (q.include && !q.include(ax, az)) continue;
        out.push({
          id: 'trial:' + kind + `@${rx},${rz}`,
          group: 'trial',
          kind: 'trial_altar',
          name,
          detail,
          glyph: 'trial_altar',
          x: Math.round(ax),
          y: Math.round(ay),
          z: Math.round(az),
          dim: p.dim,
        });
      }
    }
  }
  return sortMarkers(out);
}

export function mapLandmarksInViewport(q: MapLandmarksQuery): MapLandmarkMarker[] {
  const f = q.filters;
  const out: MapLandmarkMarker[] = [];
  const seen = new Set<string>();
  const add = (list: MapLandmarkMarker[]): void => {
    for (const m of list) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
    }
  };
  if (f?.dungeon ?? true) add(dungeonsInViewport(q));
  if (f?.cavern ?? true) add(cavernsInViewport(q));
  if (f?.sky_island ?? true) add(skyIslandsInViewport(q));
  if (f?.trial ?? true) add(trialAltarsInViewport(q));
  return sortMarkers(out);
}
