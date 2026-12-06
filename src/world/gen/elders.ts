// Older animals' sites from the seed, host and client alike (docs/rpg/DESIGN.md 8.3).
import { SEA } from '../../core/constants';
import { hash01, hashInt, mulberry32 } from '../../core/noise';
import { BIOME } from '../../data/biomes';
import { type ElderSpec, MOBS } from '../../data/mobs';
import type { Climate } from './climate';
import { skyColumn } from './sky';
import { storePlan } from './stores';
import { type StructType, quarryAxes, regionsNear, structAt, structRow, summitColumn } from './structures';

export type ElderSite = [x: number, y: number, z: number, siteKey: string];
type Site = ElderSpec['sites'][number];

/** The 16-chunk grid of the three sites that are not structure rows. */
const REGION = 256;
const SWAMP_SALT = 293, RAY_SALT = 251, STAND_ARG = 242;
const RAY_CHANCE = 0.6, RAY_MARGIN = 22;
/** How far an oldest stand lies from its `tree_floor` or forest `village` origin. */
export const STAND_D = 40;

const DIM_OF: Record<Site, number> = { ruinNest: 0, swampMud: 0, mudStore: 0, storeRoom: 0, vault: 1, columnTop: 0, oldStand: 0, roost: 0, raySpot: 2, stump: 2 };
export const siteKey = (kind: string, dim: number, rx: number, rz: number): string => `${kind}@${dim}:${rx},${rz}`;

/** Whether the ruin of region (rx, rz) made its nest: its build's draws replayed up to the nest's. */
export function ruinNest(rx: number, rz: number, seed: number): boolean {
  const t = structRow('ruin')!, r = mulberry32(hashInt(rx, t.salt, rz, seed));
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
    r();
    const hgt = edge ? ((r() * 5) | 0) : 0;
    for (let k = 1; k <= 5; k++) if (k <= hgt) r();
  }
  return r() < 0.45;
}

/** The deepest mud of a swamp region: the lowest of 64 sampled `swamp` columns above `SEA`, when 8 or more of the 64 are swamp. */
export function swampMud(rx: number, rz: number, seed: number, cl: Climate): [number, number, number] | null {
  const off = Math.floor(hash01(rx, SWAMP_SALT, rz, seed) * 32), sw = BIOME.swamp;
  let n = 0, best: [number, number, number] | null = null;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = rx * REGION + ((off + i * 32) % REGION), z = rz * REGION + ((off + j * 32) % REGION);
    if (cl.biomeAt(x, z) !== sw) continue;
    n++;
    const h = cl.heightAt(x, z);
    if (h > SEA && (!best || h < best[1])) best = [x, h, z];
  }
  return n >= 8 ? best : null;
}

/** The spot a Rim Vihanga circles in a region of the islands, or null: drawn as `place` draws an origin, over an island top with no shards. */
export function raySpot(rx: number, rz: number, seed: number): [number, number, number] | null {
  if (hash01(rx, RAY_SALT, rz, seed) >= RAY_CHANCE) return null;
  const x = rx * REGION + RAY_MARGIN + Math.floor(hash01(rx, RAY_SALT + 1, rz, seed) * (REGION - RAY_MARGIN * 2));
  const z = rz * REGION + RAY_MARGIN + Math.floor(hash01(rx, RAY_SALT + 2, rz, seed) * (REGION - RAY_MARGIN * 2));
  const c = skyColumn(seed, x, z);
  return c.top > 0 && !c.shards ? [x, c.top, z] : null;
}

/** The oldest stand of a `tree_floor` (jungle) or forest `village` origin: 40 strides out at a hashed bearing, in the same biome, above `SEA + 2`. */
export function oldStand(t: StructType, o: [number, number, number], rx: number, rz: number, seed: number, cl: Climate): [number, number, number] | null {
  const want = t.key === 'village' ? BIOME.forest : BIOME.jungle;
  if (cl.biomeAt(o[0], o[2]) !== want) return null;
  const a = 2 * Math.PI * hash01(rx, STAND_ARG, rz, seed), x = Math.round(o[0] + Math.cos(a) * STAND_D), z = Math.round(o[2] + Math.sin(a) * STAND_D);
  const h = cl.heightAt(x, z);
  return cl.biomeAt(x, z) === want && h > SEA + 2 ? [x, h + 1, z] : null;
}

function rowSites(key: string, x: number, z: number, r: number, seed: number, cl: Climate | null, gen: number, fn: (o: [number, number, number], rx: number, rz: number) => void): void {
  const t = structRow(key);
  if (!t) return;
  regionsNear(t, x, z, r + (t.long ? t.reach! : t.radius) + STAND_D, (rx, rz) => { const o = structAt(t, rx, rz, seed, cl, gen); if (o) fn(o, rx, rz); return false; });
}
function gridSites(x: number, z: number, r: number, fn: (rx: number, rz: number) => void): void {
  for (let rz = Math.floor((z - r) / REGION); rz <= Math.floor((z + r) / REGION); rz++) for (let rx = Math.floor((x - r) / REGION); rx <= Math.floor((x + r) / REGION); rx++) fn(rx, rz);
}

/** Sites of the older animal kind `kind` within `r` of (x, z): [x, y, z, siteKey][], y the cell its feet stand in. */
export function elderSites(kind: string, dim: number, x: number, z: number, r: number, seed: number, cl: Climate, gen: number): ElderSite[] {
  const e = MOBS.get(kind)?.elder, out: ElderSite[] = [];
  if (!e) return out;
  const put = (sx: number, sy: number, sz: number, rx: number, rz: number, tag = ''): void => {
    if ((sx - x) ** 2 + (sz - z) ** 2 > r * r) return;
    const k = siteKey(kind, dim, rx, rz) + tag;
    if (!out.some((s) => s[3] === k)) out.push([sx, sy, sz, k]);
  };
  for (const s of e.sites) {
    if (DIM_OF[s] !== dim) continue;
    switch (s) {
      case 'ruinNest':
        rowSites('ruin', x, z, r, seed, cl, gen, (o, rx, rz) => { if (ruinNest(rx, rz, seed)) put(o[0] + 2, gen >= 2 ? o[1] : o[1] + 1, o[2] + 2, rx, rz); });
        break;
      case 'storeRoom':
        rowSites('dungeon', x, z, r, seed, cl, gen, (o, rx, rz) => put(o[0], o[1], o[2], rx, rz));
        break;
      case 'vault':
        rowSites('cache1', x, z, r, seed, cl, gen, (o, rx, rz) => put(o[0] - 1, o[1], o[2] + 1, rx, rz));
        break;
      case 'columnTop':
        rowSites('column', x, z, r, seed, cl, gen, (o, rx, rz) => { const c = summitColumn(o[0], o[2], cl, seed); put(c.x, c.h + c.n + 1, c.z, rx, rz); });
        break;
      case 'roost':
        rowSites('column', x, z, r, seed, cl, gen, (o, rx, rz) => { const c = summitColumn(o[0], o[2], cl, seed); put(c.x + 1, c.h + c.n - 2, c.z, rx, rz); });
        rowSites('quarry', x, z, r, seed, cl, gen, (o, rx, rz) => {
          const { d } = quarryAxes(o[0], o[2], cl), fx = o[0] + 7 * d[0], fz = o[2] + 7 * d[1];
          put(o[0] + 6 * d[0], cl.heightAt(fx, fz) - 1, o[2] + 6 * d[1], rx, rz, 'q');
        });
        break;
      case 'stump':
        rowSites('stump', x, z, r, seed, cl, gen, (o, rx, rz) => { const c = skyColumn(seed, o[0], o[2]); if (c.top > 0) put(o[0], c.top + 1, o[2], rx, rz); });
        break;
      case 'oldStand':
        for (const key of ['tree_floor', 'village']) {
          const t = structRow(key)!;
          rowSites(key, x, z, r, seed, cl, gen, (o, rx, rz) => { const p = oldStand(t, o, rx, rz, seed, cl); if (p) put(p[0], p[1], p[2], rx, rz, key === 'village' ? 'v' : ''); });
        }
        break;
      case 'swampMud':
        gridSites(x, z, r, (rx, rz) => { const p = swampMud(rx, rz, seed, cl); if (p) put(p[0], p[1] + 1, p[2], rx, rz); });
        break;
      case 'raySpot':
        gridSites(x, z, r + 20, (rx, rz) => { const p = raySpot(rx, rz, seed); if (p) put(p[0], p[1] + 8, p[2], rx, rz); });
        break;
      case 'mudStore':
        rowSites('mud_store', x, z, r, seed, cl, gen, (_o, rx, rz) => {
          const plan = storePlan('mud_store', rx, rz, seed, cl, gen);
          if (!plan || !plan.rooms.length) return;
          let low = plan.rooms[0];
          for (const q of plan.rooms) if (q.y < low.y) low = q;
          put(low.x, low.y, low.z, rx, rz, 's');
        });
        break;
    }
  }
  return out;
}
