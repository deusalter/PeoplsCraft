// The map's numbers and the kinds of ground it is drawn in (docs/rpg/DESIGN.md 10.2, 10.3). Shared by host and client.
import { SEA } from '../core/constants';
import { Simplex, fbm2, smoothstep } from '../core/noise';
import type { Climate } from '../world/gen/climate';
import { skyColumn } from '../world/gen/sky';
import { BIOMES } from './biomes';

/** A known cell is CELL by CELL strides; a region of the known set is REGION_CELLS by REGION_CELLS cells. */
export const CELL = 32;
export const REGION_CELLS = 16;
export const REGION = CELL * REGION_CELLS;
/** Every cell whose centre lies within SEE_R strides of an active player is known to the crew. */
export const SEE_R = 56;
/** The crew holds at most this many marks; ids run 1..MARKS_MAX. */
export const MARKS_MAX = 32;
/** The eight kinds of mark, by their icon index (10.2). */
export const MARK_ICONS = ['point', 'house', 'danger', 'store', 'stone', 'gate', 'ore', 'path'] as const;
/** The fight rule (10.2): seconds since a blow with any creature, seconds since a blow on a great feeder or an older
 *  animal one is counted among the strikers of, and the reach of a hostile that has the player as its target. */
export const FIGHT_S = 10, GREAT_FIGHT_S = 20, FIGHT_R = 12;

/** The kinds of ground of each realm, by index: the living ground, the hollow, the islands (10.2). */
export const GROUND_KINDS: readonly (readonly string[])[] = [
  ['water', 'sand', 'grass', 'wood', 'cold', 'rock', 'mud', 'snow'],
  ['rock', 'fungus', 'crystal', 'water'],
  ['island', 'air'],
];
/** Each country's kind of ground, by realm and biome key. */
export const GROUND_KIND: readonly Readonly<Record<string, number>>[] = [
  { ocean: 0, beach: 1, desert: 1, savanna: 2, plains: 2, bloomvale: 2, forest: 3, palewood: 3, jungle: 3, taiga: 4, tundra: 4, crags: 5, swamp: 6, peaks: 7 },
  { hollows: 1, hollows_crystal: 2 },
  { rift: 0, rift_shards: 0 },
];
/** The interface colour (src/ui/kit/palette.ts) each kind is drawn in, by realm. */
export const GROUND_TONE: readonly (readonly string[])[] = [
  ['arm.dk', 'timber.hi', 'growth', 'growth.dk', 'stone.lt', 'stone.face', 'clay.dk', 'salt'],
  ['stone.dk', 'cyan.dk', 'violet.dk', 'arm.dk'],
  ['growth.lt', 'root.2'],
];

const BIOME_KEYS = BIOMES.map((b) => b.key);
type Hollow = [Simplex, Simplex, Simplex, Simplex];
const hollows = new Map<number, Hollow>();
function hollowOf(seed: number): Hollow {
  let n = hollows.get(seed);
  if (!n) { if (hollows.size > 8) hollows.clear(); n = [new Simplex(seed + 501), new Simplex(seed + 503), new Simplex(seed + 507), new Simplex(seed + 509)]; hollows.set(seed, n); }
  return n;
}
/** Whether the hollow's cavern field is open at height y over (x, z), as its generator carves it (src/world/gen/dims.ts). */
function hollowOpen(n: Hollow, x: number, y: number, z: number): boolean {
  const band = smoothstep(8, 40, y) * smoothstep(176, 136, y), open = fbm2(n[2], x / 240, z / 240, 2) * 0.22;
  return n[0].n3(x / 84, y / 52, z / 84) * 0.62 + n[1].n3(x / 30, y / 24, z / 30) * 0.38 + band * 0.42 + open - 0.36 > 0;
}
/** The kind of ground at (x, z) of realm `d`, from the seed and the climate alone (10.2: nothing travels). The hollow is
 *  read at a walking height: open cavern takes its country's kind, a pool under rock water, and solid rock rock. */
export function groundKind(d: number, seed: number, cl: Climate, x: number, z: number): number {
  if (d === 2) return skyColumn(seed, x, z).top >= 0 ? 0 : 1;
  if (d === 1) {
    const n = hollowOf(seed);
    if (hollowOpen(n, x, 48, z)) return fbm2(n[3], x / 180, z / 180, 2) > 0.22 ? 2 : 1;
    return hollowOpen(n, x, 24, z) ? 3 : 0;
  }
  if (cl.heightAt(x, z) < SEA) return 0;
  return GROUND_KIND[0][BIOME_KEYS[cl.biomeAt(x, z)]] ?? 2;
}
