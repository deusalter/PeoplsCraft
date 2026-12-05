// Where each tile's variants lie in the atlas, and how each tile may turn (docs/art/TEXTURES.md section 4).
// Variant 0 of a tile keeps the layer that is its index in TEXTURE_NAMES, so every block table, the crack overlays,
// particles and the item builders read the same layer as before; variants 1 and up follow all the names, each tile's
// run consecutive. The chunk shader reads this from a small table texture by the layer the mesher already writes.
import { TEXTURE_NAMES } from '../../data/blocks';
import { GLOW_TILES } from './glow';
import { TILES } from './map';

export const ROT_NONE = 0, ROT_MIRROR = 1, ROT_TURN = 2;

export interface Layout {
  /** Total layers of the atlas. */
  layers: number;
  /** Per name index: how many variants, the first layer of variants 1.., the rotation. */
  count: Uint8Array; extra: Uint16Array; rot: Uint8Array;
}

/** The layout for the given limit of array layers: below what every variant needs, only variant 0 of each tile. */
export function layout(maxLayers = 2048): Layout {
  const n = TEXTURE_NAMES.length;
  const count = new Uint8Array(n).fill(1), extra = new Uint16Array(n), rot = new Uint8Array(n);
  let need = n;
  for (let i = 0; i < n; i++) {
    const d = TILES.get(TEXTURE_NAMES[i]);
    if (!d) continue;
    count[i] = Math.min(4, d.v.length);
    rot[i] = d.rot === 'turn' ? ROT_TURN : d.rot === 'mirror' ? ROT_MIRROR : ROT_NONE;
    need += count[i] - 1;
  }
  let next = n;
  for (let i = 0; i < n; i++) {
    if (need > maxLayers) count[i] = 1;
    extra[i] = count[i] > 1 ? next : 0;
    next += count[i] - 1;
  }
  return { layers: next, count, extra, rot };
}

/**
 * The table the vertex shader reads, one RGBA texel per name index: the first layer of variants 1.. (low, high
 * byte), the variant count, and the rotation plus one (0 = no map: the block's own old mirror flag decides) plus 4
 * if the tile may glow.
 */
export function layoutTable(l: Layout): Uint8Array {
  const n = l.count.length, t = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const mapped = TILES.has(TEXTURE_NAMES[i]);
    t[i * 4] = l.extra[i] & 255; t[i * 4 + 1] = l.extra[i] >> 8; t[i * 4 + 2] = l.count[i]; t[i * 4 + 3] = (mapped ? l.rot[i] + 1 : 0) + (GLOW_TILES.has(TEXTURE_NAMES[i]) ? 4 : 0);
  }
  return t;
}
