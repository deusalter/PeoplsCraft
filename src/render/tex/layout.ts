// Where each tile's variants lie in the atlas, and how each tile may turn (docs/art/TEXTURES.md section 4).
// Variant 0 of a tile keeps the layer that is its index in TEXTURE_NAMES, so every block table, the crack overlays,
// particles and the item builders read the same layer as before; variants 1 and up follow all the names, each tile's
// run consecutive. The chunk shader reads this from a small table texture by the layer the mesher already writes.
import { BIOMES } from '../../data/biomes';
import { TEXTURE_NAMES } from '../../data/blocks';
import { MARKED_TILES } from '../../world/marked';
import { GLOW_TILES } from './glow';
import { MARKS, TILES } from './map';
import { tonePacked } from './tone';

export const ROT_NONE = 0, ROT_MIRROR = 1, ROT_TURN = 2;

export interface Layout {
  /** Total layers of the atlas. */
  layers: number;
  /** Per name index: how many variants, the first layer of variants 1.., the rotation. */
  count: Uint8Array; extra: Uint16Array; rot: Uint8Array;
  /** The marked country variants laid after every tile's own (TEXTURES.md 4.1): name index, biome id, layer. */
  marked: { i: number; biome: number; layer: number }[];
}

/** The layout for the given limit of array layers: below what every variant needs, only variant 0 of each tile. */
export function layout(maxLayers = 2048): Layout {
  const n = TEXTURE_NAMES.length;
  const count = new Uint8Array(n).fill(1), extra = new Uint16Array(n), rot = new Uint8Array(n);
  let need = n;
  for (let i = 0; i < n; i++) {
    const d = TILES.get(TEXTURE_NAMES[i]);
    if (!d) continue;
    count[i] = Math.min(255, d.v.length);
    rot[i] = d.rot === 'turn' ? ROT_TURN : d.rot === 'mirror' ? ROT_MIRROR : ROT_NONE;
    need += count[i] - 1;
  }
  let next = n;
  for (let i = 0; i < n; i++) {
    if (need > maxLayers) count[i] = 1;
    extra[i] = count[i] > 1 ? next : 0;
    next += count[i] - 1;
  }
  // the marked country variants, only when every tile's own variants fit and these do too
  const marked: Layout['marked'] = [];
  for (const [name, m] of MARKS) {
    if (!MARKED_TILES.includes(name)) throw new Error(`${name} has marked variants but the mesher does not write its country (world/marked.ts)`);
    const i = TEXTURE_NAMES.indexOf(name);
    if (i < 0) continue;
    for (const country of Object.keys(m)) {
      const biome = BIOMES.findIndex((b) => b.key === country);
      if (biome < 0) throw new Error(`${name}: no country ${country}`);
      marked.push({ i, biome, layer: next + marked.length });
    }
  }
  if (need + marked.length > maxLayers) marked.length = 0;
  return { layers: next + marked.length, count, extra, rot, marked };
}

/** Rows of the table the vertex shader reads: row 0, a row per country, and the tone row. */
export const TABLE_ROWS = BIOMES.length + 2;

/**
 * The table the vertex shader reads, one RGBA texel per name index in row 0: the first layer of variants 1.. (low, high
 * byte), the variant count, and the rotation plus one (0 = no map: the block's own old mirror flag decides) plus 4
 * if the tile may glow. In the last row, the tile's tone (tone.ts) in two bytes, low then high; 0 for none.
 */
export function layoutTable(l: Layout): Uint8Array {
  const n = l.count.length, t = new Uint8Array(n * 4 * TABLE_ROWS);
  for (let i = 0; i < n; i++) {
    const mapped = TILES.has(TEXTURE_NAMES[i]);
    t[i * 4] = l.extra[i] & 255; t[i * 4 + 1] = l.extra[i] >> 8; t[i * 4 + 2] = l.count[i]; t[i * 4 + 3] = (mapped ? l.rot[i] + 1 : 0) + (GLOW_TILES.has(TEXTURE_NAMES[i]) ? 4 : 0);
  }
  // rows 1.. by biome id + 1: the layer of the tile's marked variant for that country (low, high byte), 1 if it has one
  for (const { i, biome, layer } of l.marked) {
    const o = ((biome + 1) * n + i) * 4;
    t[o] = layer & 255; t[o + 1] = layer >> 8; t[o + 2] = 1;
  }
  // a tile laid out with fewer variants than its groups need (a GPU short of layers) picks as an ungrouped tile
  for (let i = 0; i < n; i++) {
    const d = TILES.get(TEXTURE_NAMES[i]);
    if (!d || l.count[i] < d.v.length) continue;
    const p = tonePacked(d), o = ((TABLE_ROWS - 1) * n + i) * 4;
    t[o] = p & 255; t[o + 1] = p >> 8;
  }
  return t;
}
