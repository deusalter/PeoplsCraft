// The ground family: the surface of the living countries (soils, turf, sand, snow, ice, water, mud).
// Written in the format of docs/art/TEXTURES.md section 3; the tiles of this family are listed in its section 9.
import { tile } from './map';

// Soil: open ground in the soil's own dark step, damp hollows sunk a step where water stood, pores at their foot, and
// crumbs of the rock it lies on. It turns freely; no light is painted in.
tile('dirt', {
  kind: 'matte', rot: 'turn',
  pal: { a: 'timber.sh', b: 'timber.dk', c: 'timber.pit', e: 'clay.dk' },
  v: [
    {
      // Damp hollows where water stood, a pore at the foot of each, two crumbs of rock.
      px: [
        'aaaaaaaaaaaaaaaa',
        'aaaaaaaaaaabbaaa',
        'aaaaaaaaabbbbbba',
        'aaaaaaaabbbbbbbb',
        'aaeaaaaabbbbbbbb',
        'aaaaaaaaabbbbbca',
        'aaaaaaaaaabbbbaa',
        'aaaaaaaaaaaabaaa',
        'bbaaaaaaaaaaaaaa',
        'bbbbaaaaaaaaaaab',
        'bbbbbbaaaaaeaaab',
        'abbbbbcaaaaaaaaa',
        'aabbbbaaaaaaaaaa',
        'aaabbaaaaaaaaaaa',
        'aaaaaaaaaaaaaaaa',
        'aaaaaaaaaaaaaaaa',
      ],
      h: [
        '4444444444444444',
        '4444444444433444',
        '4444444443333334',
        '4444444433333333',
        '4454444433333333',
        '4444444443333324',
        '4444444444333344',
        '4444444444443444',
        '3344444444444444',
        '3333444444444443',
        '3333334444454443',
        '4333332444444444',
        '4433334444444444',
        '4443344444444444',
        '4444444444444444',
        '4444444444444444',
      ],
    }, {
      // One hollow and two smaller ones, a crumb of rock.
      px: [
        'aaaaaaabbbaaaaaa',
        'aaaaaaaabbbaaaaa',
        'aaaaaaaaabaaaaaa',
        'aaaaaaaaaaaaaaaa',
        'aaaaaaaaaaaaaaaa',
        'aaaaaaaaaaaaaaaa',
        'aaaaabbbaaaaaaaa',
        'aaaabbbbbbaaaaaa',
        'aaaaabbbbbbbaaaa',
        'aaaaaacbbbbbaaaa',
        'aaaaaaaaabbaaaea',
        'aaaaaaaaaaaaaaaa',
        'aaaaaaaaaaaaaaaa',
        'aaeaaaaaaaaaaaaa',
        'aaaaaaaabbaaaaaa',
        'aaaaaaabbbbaaaaa',
      ],
      h: [
        '4444444333444444',
        '4444444433344444',
        '4444444443444444',
        '4444444444444444',
        '4444444444444444',
        '4444444444444444',
        '4444433344444444',
        '4444333333444444',
        '4444433333334444',
        '4444442333334444',
        '4444444443344454',
        '4444444444444444',
        '4444444444444444',
        '4454444444444444',
        '4444444433444444',
        '4444444333344444',
      ],
    },
  ],
});
