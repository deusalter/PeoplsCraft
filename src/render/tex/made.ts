// The made family: everything built (bricks, dressed stone, altars, stations, lamps, beds, doors, chests, frames).
// Written in the format of docs/art/TEXTURES.md section 3; the tiles of this family are listed in its section 9.
import { tile } from './map';

// Iron forged into a block: a bevelled plate lit from the top left, a strap across it held by three rivets, and two
// hammer facets. Made, so it never turns.
tile('iron_block', {
  kind: 'metal', rot: 'none',
  pal: { h: 'iron.hi', l: 'iron.lt', f: 'iron.face', s: 'iron.sh', d: 'iron.dk' },
  v: [{
    px: [
      'llllllllllllllls',
      'lfffffffffffffss',
      'lfffffffffflffss',
      'lffffffffffsffss',
      'lfflffffffffffss',
      'lffsffffffffffss',
      'llllllllllllllls',
      'lffhlffffhlfffhs',
      'lffssffffssfffss',
      'ldddddddddddddds',
      'lfffffffffffffss',
      'lffffffflfffffss',
      'lfffffffsfffffss',
      'lfffffffffffffss',
      'lsssssssssssssss',
      'ssssssssssssssss',
    ],
    h: [
      '5555555555555553',
      '5444444444444433',
      '5444444444454433',
      '5444444444434433',
      '5445444444444433',
      '5443444444444433',
      '5555555555555553',
      '5446544446544463',
      '5443344443344433',
      '5222222222222223',
      '5444444444444433',
      '5444444454444433',
      '5444444434444433',
      '5444444444444433',
      '5333333333333333',
      '3333333333333333',
    ],
  }],
});
