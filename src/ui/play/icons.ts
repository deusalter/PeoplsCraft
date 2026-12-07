// The 16 by 16 icons the kit draws a thing with, from the game's own `Icons` (docs/ui/WIRING.md 1.7): an item's pixels
// as the held and dropped models use them, a block's drawn once from the icon sheet the texture atlas painted. Never a
// copy of pixels into source: when the textures are repainted, the icons follow. `mark:<name>` is the interface's own.
import type { Atlas } from '../../render/atlas';
import type { Icons } from '../../render/icons';
import { ITEMS } from '../../data/items';
import { MOBS } from '../../data/mobs';
import { blockIcon } from './blockicon';
import { headIcon, mobIcon } from './mobicon';
import { HEAD_ICONS } from '../kit/art/heads';
import { CONDITION_MARKS, SKILL_MARKS, STATE_MARKS, TAB_MARKS } from '../kit/art/icons';
import { ICONS as CODEX_ICONS } from '../kit/sample/codex-icons';
import type { Icon, IconImage, IconSource } from '../kit/surface';

export function iconSource(icons: Icons, atlas?: Atlas): IconSource {
  const cache = new Map<string, IconImage | null>();
  let sheet: CanvasRenderingContext2D | null = null;
  const fromSheet = (key: string): IconImage | null => {
    // the cell's place on the sheet, as the sheet's own CSS gives it (the render code is not this step's to change)
    const m = /background-position:-(\d+)px -(\d+)px/.exec(icons.css(key, 32));
    if (!m) return null;
    const at = { x: +m[1], y: +m[2], size: 32 };
    sheet ??= icons.sheet.getContext('2d', { willReadFrequently: true });
    if (!sheet) return null;
    const src = sheet.getImageData(at.x, at.y, at.size, at.size).data, k = at.size / 16, rgba = new Uint8ClampedArray(16 * 16 * 4);
    // the sheet's cell is 32 wide: one pixel of each two by two
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const s = ((y * k) * at.size + x * k) << 2, d = (y * 16 + x) << 2;
      rgba[d] = src[s]; rgba[d + 1] = src[s + 1]; rgba[d + 2] = src[s + 2]; rgba[d + 3] = src[s + 3] < 128 ? 0 : 255;
    }
    return { w: 16, h: 16, rgba };
  };
  return (key: string): Icon | null => {
    if (key.startsWith('mark:')) return TAB_MARKS[key.slice(5)] ?? CONDITION_MARKS[key.slice(5)] ?? STATE_MARKS[key.slice(5)] ?? SKILL_MARKS[key.slice(5)] ?? null;
    // a crew member's head (`head:<seat>`) and a picture of the books (`codex:<name>`) are the kit's own art
    if (key.startsWith('head:')) return HEAD_ICONS[key] ?? null;
    if (key.startsWith('codex:')) return CODEX_ICONS[key] ?? null;
    // a creature with no picture of the books, drawn from its own model (mobicon.ts)
    if (key.startsWith('mob:')) return mobIcon(MOBS.get(key.slice(4)));
    // a townsperson's head, 10 by 10 at the picture's top left (mobicon.ts)
    if (key.startsWith('face:')) return headIcon(MOBS.get(key.slice(5)));
    let v = cache.get(key);
    if (v === undefined) {
      const px = icons.pixels.get(key);
      const block = ITEMS.get(key)?.block;
      // a block is drawn at its own size from the atlas (blockicon.ts); the sheet is the stand-in where there is none
      v = px ? { w: 16, h: 16, rgba: px } : atlas && block !== undefined ? blockIcon(atlas, block) ?? fromSheet(key) : icons.has(key) ? fromSheet(key) : null;
      cache.set(key, v);
    }
    return v;
  };
}
