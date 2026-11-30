// The shape of the islands as pure functions of the seed and the column, read by the island generator and by the
// placement of the island sites (plan A.3 `stump`), which have no climate to ask.
import { Simplex, fbm2 } from '../../core/noise';

export class Sky {
  readonly mask: Simplex; readonly lift: Simplex; readonly d3: Simplex; readonly nB: Simplex;
  constructor(readonly seed: number) { this.mask = new Simplex(seed + 701); this.lift = new Simplex(seed + 703); this.d3 = new Simplex(seed + 707); this.nB = new Simplex(seed + 709); }
  shards(wx: number, wz: number): boolean { return fbm2(this.nB, wx / 260, wz / 260, 2) > 0.2; }
  /** The lowest and highest cell of an island layer (0 low, 1 high) in the column, or null where that layer is absent. */
  layer(wx: number, wz: number, layer: number): [number, number] | null {
    const m = fbm2(this.mask, wx / (layer ? 70 : 110) + layer * 40, wz / (layer ? 70 : 110), 3) * 1.5 - (layer ? 0.42 : 0.18);
    if (m <= 0) return null;
    const centre = (layer ? 168 : 120) + fbm2(this.lift, wx / 200 + layer * 9, wz / 200, 2) * 16;
    const up = Math.min(5, m * 9) + this.d3.n2(wx / 18, wz / 18) * 1.2, down = Math.min(26, m * 44) * (0.7 + this.d3.n2(wx / 9 + 5, wz / 9) * 0.3);
    return [Math.floor(centre - down), Math.floor(centre + up)];
  }
}

const skies = new Map<number, Sky>();
export function skyOf(seed: number): Sky {
  let s = skies.get(seed);
  if (!s) { if (skies.size > 16) skies.clear(); s = new Sky(seed); skies.set(seed, s); }
  return s;
}

/** `shards`: the column is of `rift_shards`. `top`: the highest top of its island layers, -1 where it has none, as the
 *  generator keeps it. `turf`: the generator set `skyturf` in that cell; a layer so thin that its foot lies over its
 *  top sets no cell, though its top still counts. */
export function skyColumn(seed: number, wx: number, wz: number): { shards: boolean; top: number; turf: boolean } {
  const s = skyOf(seed);
  let top = -1, turf = false;
  for (let layer = 0; layer < 2; layer++) {
    const l = s.layer(wx, wz, layer);
    if (!l) continue;
    if (l[1] > top) { top = l[1]; turf = Math.max(2, l[0]) <= l[1]; } else if (l[1] === top && Math.max(2, l[0]) <= l[1]) turf = true;
  }
  return { shards: s.shards(wx, wz), top, turf };
}
