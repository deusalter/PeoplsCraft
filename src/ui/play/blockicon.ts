// A block's 16 by 16 icon drawn at its own size from the texture atlas (docs/ui/DIRECTION.md 3, icon size): an
// isometric cube, or a slab whose top is lowered, each face in its own texture's tones at one texel to the unit, shaded as
// the world shades it, outlined as the items are. Read off the 32 by 32 sheet (the top left of each 2 by 2), a block
// was a soft smear of a dozen tones beside the crisp outlined items. A block the world draws flat (a plant, a torch,
// a door) is its texture as it stands, which is already 16 by 16.
import type { Atlas } from '../../render/atlas';
import { slabHeight } from '../../render/icons';
import { BLOCKS, TEXTURE_NAMES } from '../../data/blocks';
import type { IconImage } from '../kit/surface';

/** The tints the world lays over grass, leaves and water, as the icon sheet uses them. */
const TINT = [0xffffff, 0x86c653, 0x6fb445, 0x3a84dc];
/** The outline every item icon has. */
const OUTLINE = [0x15, 0x13, 0x1c];
/** How each face is lit: top, left (towards the light), right. */
const SHADE = [1, 0.8, 0.6];
type RGB = [number, number, number];

export function blockIcon(atlas: Atlas, id: number): IconImage | null {
  const b = BLOCKS[id];
  if (!b) return null;
  const tint = TINT[b.tint] ?? 0xffffff, opaque = b.mat === 'opaque';
  const tile = (f: number): Uint8ClampedArray | undefined => atlas.tiles[Math.max(0, TEXTURE_NAMES.indexOf(b.faces[f]))];
  const texel = (t: Uint8ClampedArray, u: number, v: number): RGB | null => {
    const s = ((Math.min(15, Math.max(0, v | 0)) << 4) | Math.min(15, Math.max(0, u | 0))) << 2;
    if (!opaque && t[s + 3] < 110) return null;
    const c: RGB = [t[s], t[s + 1], t[s + 2]];
    if (b.tint && (!opaque || t[s + 3] < 128)) { c[0] = (c[0] * (tint >> 16)) / 255; c[1] = (c[1] * ((tint >> 8) & 255)) / 255; c[2] = (c[2] * (tint & 255)) / 255; }
    return c;
  };
  const rgba = new Uint8ClampedArray(16 * 16 * 4);
  const h = slabHeight(id);
  if (!h) {
    const t = tile(0);
    if (!t) return null;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const s = (y * 16 + x) << 2;
      if (b.shape !== 'liquid' && t[s + 3] < 110) continue;
      const c = texel(t, x, y);
      if (!c) continue;
      rgba.set([c[0], c[1], c[2], 255], s);
    }
    return { w: 16, h: 16, rgba };
  }
  // The cube is 14 wide from x 1, its top a diamond 7 tall from y 1, its sides 7 deep, so that a unit of outline runs
  // round it inside the 16. A unit is solid where most of its 4 by 4 samples lie on one face, and takes that face's
  // texel nearest its centre: the texture's own tones, so ore keeps its flecks. A mean of the samples smeared them out,
  // and split into three tones a face lost them.
  const faces = [tile(2), tile(4), tile(0)];
  const drop = 7 * (1 - h);
  const at: { face: number; c: RGB; lit: boolean }[] = [];
  const where = new Int16Array(256).fill(-1);
  for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
    let n = 0, face = -1, lit = false, c: RGB | null = null, best = Infinity;
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
      const x = px + (sx + 0.5) / 4, y = py + (sy + 0.5) / 4;
      const dx = (x - 8) / 7, dy = (y - 1 - drop) / 3.5;
      const u = (dx + dy) / 2, v = (dy - dx) / 2;
      let f = -1, tu = 0, tv = 0;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) { f = 0; tu = u * 16; tv = v * 16; }
      else if (x >= 1 && x < 8) { const vv = (y - (4.5 + (x - 1) / 2)) / 7; if (vv >= 1 - h && vv < 1) { f = 1; tu = ((x - 1) / 7) * 16; tv = vv * 16; } }
      else if (x >= 8 && x < 15) { const vv = (y - (8 - (x - 8) / 2)) / 7; if (vv >= 1 - h && vv < 1) { f = 2; tu = ((x - 8) / 7) * 16; tv = vv * 16; } }
      if (f < 0 || !faces[f] || (face >= 0 && f !== face)) continue;
      const t = texel(faces[f]!, tu, tv);
      if (!t) continue;
      face = f; n++;
      if (f === 0 && (tu >= 14.5 || tv >= 14.5)) lit = true;
      const d = Math.abs(sx - 1.5) + Math.abs(sy - 1.5);
      if (d < best) { best = d; c = t; }
    }
    if (n < 8 || !c) continue;
    where[py * 16 + px] = at.length;
    at.push({ face, c, lit });
  }
  for (let i = 0; i < 256; i++) {
    const j = where[i];
    if (j < 0) continue;
    const p = at[j], k = SHADE[p.face] * (p.lit ? 1.12 : 1);
    rgba.set([Math.min(255, p.c[0] * k), Math.min(255, p.c[1] * k), Math.min(255, p.c[2] * k), 255], i << 2);
  }
  // the outline, as round every item: each empty unit beside a solid one
  const solid = (x: number, y: number) => x >= 0 && x < 16 && y >= 0 && y < 16 && where[y * 16 + x] >= 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (solid(x, y)) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) rgba.set([...OUTLINE, 255], (y * 16 + x) << 2);
  }
  return { w: 16, h: 16, rgba };
}
