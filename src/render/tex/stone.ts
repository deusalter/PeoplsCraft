// The stone family: the rock of the living ground from the root up, ores, standing crystal, crack overlays.
// Written in the format of docs/art/TEXTURES.md section 3; the tiles of this family are listed in its section 9.
import { tile } from './map';

// Common rock, jointed finer than a stride: three pieces meet, one a shadowed plane sunk below the others, with a dark
// pit where two joints cross. It turns freely, so no light is painted in; its form is in the planes and the heights.
tile('stone', {
  kind: 'matte', rot: 'turn',
  pal: { a: 'stone.lt', b: 'stone.face', c: 'stone.sh', d: 'stone.dk' },
  v: [{
    px: [
      'bbbbbcbbbbbbbbbb',
      'bbbbbcbbbbaabbbb',
      'bbbbcbbbbabbbbbb',
      'cccccbbbbbbbbbcb',
      'aabbbcbbbbbbbbcb',
      'abbbbbccbbbbbcbb',
      'bbbbbbbbcddcccbb',
      'bbbbbbbbcccccccc',
      'bbccbbbbcccccccc',
      'bbbbccbccccccccb',
      'bbbbbbdcccccccbb',
      'bbbbbbcccccccbbb',
      'cbbbbbcbcccccbbb',
      'bcbbbcbbbbbbbbab',
      'bbcbcbbbbbbbbbbb',
      'bbbccbbbbbbbbbbb',
    ],
    h: [
      '4444434444444444',
      '4444434444554444',
      '4444344445444444',
      '3333344444444434',
      '5544434444444434',
      '5444443344444344',
      '4444444431133344',
      '4444444433333333',
      '4433444433333333',
      '4444334333333334',
      '4444441333333344',
      '4444443333333444',
      '3444443433333444',
      '4344434444444454',
      '4434344444444444',
      '4443344444444444',
    ],
  }],
});
