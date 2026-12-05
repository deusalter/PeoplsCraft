// The ground family: the surface of the living countries (soils, turf, sand, snow, ice, water, mud).
// Written in the format of docs/art/TEXTURES.md section 3; the tiles of this family are listed in its section 9.
import { tile } from './map';

// Soil: open ground in the soil's own dark step, broken into clods: each clod a texel or two of the next lighter step,
// raised, with the dark step in its lee to the lower right, and one broad damp patch that runs off the edge with a pore
// or two in it. Crumbs of the rock below. No mark is an island of the dark step (those read as spots at eye height).
// It turns freely; no light is painted in beyond the clods' own lee.
tile('dirt', {
  kind: 'matte', rot: 'turn',
  pal: { a: 'timber.sh', l: 'timber.face', b: 'timber.dk', c: 'timber.pit', e: 'clay.dk' },
  v: [
    {
      // The damp patch from the left edge to the middle, clods scattered in twos and ones.
      px: [
        'aaallaaaaaaaabaa',
        'aaaabbaaalaaaaaa',
        'alaaaaaaaabaalla',
        'aabaaaaaaaaaaabb',
        'aaaaaalaaaaaaaaa',
        'bbaaaaabaaaellaa',
        'bbbaaaaaaaaaabba',
        'abbbbaaalaaaaaaa',
        'aabcbbaaabaaaala',
        'laabbbbaaaaaaaab',
        'abaabbbbaallaaaa',
        'aaaaaabcbaabbaaa',
        'aallaaabbbaaaaba',
        'aaabbeaaabbaalaa',
        'aaaaaaaaaaaaaaba',
        'aaaaaaalaaaaaaaa',
      ],
      h: [
        '4445544444444344',
        '4444334445444444',
        '4544444444344554',
        '4434444444444433',
        '4444445444444444',
        '3344444344455544',
        '3334444444444334',
        '4333344454444444',
        '4432334443444454',
        '5443333444444443',
        '4344333344554444',
        '4444443234433444',
        '4455444333444434',
        '4443354443344544',
        '4444444444444434',
        '4444444544444444',
      ],
    }, {
      // The damp patch down the top right and along the foot, the clods elsewhere.
      px: [
        'aaaaaaaaabbbbaaa',
        'allaaaaaaabbbbaa',
        'aabbaalaaaabcbaa',
        'aaaaaaabaaaabbaa',
        'aaaalaaaaaaaabaa',
        'aaaaabaaaallaaaa',
        'laaaaaaaaaabbaal',
        'abaaaaaeaaaaaaab',
        'aaaaaaaaaaaalaaa',
        'aaallaaaaaaaabaa',
        'aaaabbaaalaaaaaa',
        'aaaaaaaaaabaaaaa',
        'aalaaaaaaaaaalla',
        'aaabaaabbaaaaabb',
        'aaaaaabbcbaaeaaa',
        'aaaaaaabbbbaaaaa',
      ],
      h: [
        '4444444443333444',
        '4554444444333344',
        '4433445444432344',
        '4444444344443344',
        '4444544444444344',
        '4444434444554444',
        '5444444444433445',
        '4344444544444443',
        '4444444444445444',
        '4445544444444344',
        '4444334445444444',
        '4444444444344444',
        '4454444444444554',
        '4443444334444433',
        '4444443323445444',
        '4444444333344444',
      ],
    },
  ],
});
