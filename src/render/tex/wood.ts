// The wood family: the five trees of the living ground and every plant that grows on its ground.
// Written in the format of docs/art/TEXTURES.md section 3; the tiles of this family are listed in its section 9.
import { tile } from './map';

// The oak's canopy, in the light turf steps the forest's tint multiplies: clumps of five to twelve leaves with a lit
// crown, the darkest step in the gaps, and holes through to the sky. It turns freely.
tile('oak_leaves', {
  kind: 'leaf', rot: 'turn', tint: 'foliage',
  pal: { l: { c: 'turf.lt', tint: true }, f: { c: 'turf.face', tint: true }, s: { c: 'turf.sh', tint: true }, d: { c: 'turf.dk', tint: true } },
  v: [
    {
      // Clumps of leaves lit on their crowns, gaps between them dark and open to the sky.
      px: [
        'ff.fffsfflffsff.',
        'fllfsfffllffff..',
        'ffffsdsffffsfflf',
        '.sffffdsffssfllf',
        '..sfllfdsffdfff.',
        'ffsflff..sfsfsff',
        'flsfffs...sffff.',
        'ffsssfdsfllfsfff',
        'sff..ddfllffsdsf',
        'flff.sfffffss..s',
        'ffff.sffsfff...f',
        'fsfffdsfffffffsf',
        '..ffs..sffffffff',
        'fffsds..sffsfff.',
        'fffffsffdssfffff',
        'ffffsfffsf.ffsff',
      ],
      h: [
        '4424443445443442',
        '4554344455444422',
        '4444323444434454',
        '2344442344334554',
        '2234554234424442',
        '4434544223434344',
        '4534443222344442',
        '4433342345543444',
        '3442222455443234',
        '4544234444433223',
        '4444234434442224',
        '4344423444444434',
        '2244322344444444',
        '4443232234434442',
        '4444434423344444',
        '4444344434244344',
      ],
    }, {
      // The same canopy, its clumps and gaps elsewhere.
      px: [
        'fsfffflff.ffssff',
        'sffllfff..fflfff',
        'ffllffsffsfffffs',
        'fffffs.sfffsdsff',
        '.sfsf...ssffsdff',
        '..sfs..sfflfffs.',
        'ffffds.sfllffsff',
        'fllffssffffssfff',
        'fffsfffdssfds.ff',
        'sffsffs...fs...f',
        'ffllfsfdsfffsfff',
        'fflffdsfflffffff',
        'fffs.ssffllfsfff',
        'ssf...sfffffsdsf',
        'fff..sfflfffsfff',
        'ffffsfffsfff.fff',
      ],
      h: [
        '4344445442443344',
        '3445544422445444',
        '4455443443444443',
        '4444432344432344',
        '2343422233443244',
        '2234322344544432',
        '4444232345544344',
        '4554433444433444',
        '4443444233423244',
        '3443443222432224',
        '4455434234443444',
        '4454423445444444',
        '4443233445543444',
        '3342223444443234',
        '4442234454443444',
        '4444344434442444',
      ],
    },
  ],
});
