// The things family: every other drawn item icon (materials, bars, gems, remains, food, draughts, trinkets, kits).
// Written in the format of docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8.
import { icon } from './map';

// A bar of iron: an ingot seen from above the front, its top face two deep and lit, the front in the face step with
// the smith's stamp, the right end and the foot in shade, outlined.
icon('iron_bar', {
  pal: { K: 'root.0', h: 'iron.hi', l: 'iron.lt', f: 'iron.face', s: 'iron.sh', d: 'iron.dk' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKKKK..',
    '...KhlllllllllK.',
    '..KlllllllllllK.',
    '..KffffffffffsK.',
    '..KffdddfffffsK.',
    '..KffffffffffsK.',
    '..KssssssssssdK.',
    '...KKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});
