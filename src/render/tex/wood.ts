// The wood family: the five trees of the living ground and every plant that grows on its ground.
// Written in the format of docs/art/TEXTURES.md section 3; the tiles of this family are listed in its section 9.
import { tile } from './map';

// The oak's canopy, in the light turf steps the forest's tint multiplies: clumps of five to twelve leaves with a lit
// crown, the darkest step in the gaps, and holes through to the sky over about a fifth of the tile. It turns freely.
tile('oak_leaves', {
  kind: 'leaf', rot: 'turn', tint: 'foliage',
  pal: { l: { c: 'turf.lt', tint: true }, f: { c: 'turf.face', tint: true }, s: { c: 'turf.sh', tint: true }, d: { c: 'turf.dk', tint: true } },
  v: [
    {
      // Clumps of leaves lit on their crowns, gaps between them dark and open to the sky.
      px: [
        'ff.fffsfflffsff.',
        'fflfsfffllffff..',
        'ffffsdsffffsffff',
        '..ffffd.ffssfllf',
        '...fllf..ffdfff.',
        'ff.flff...fsfsff',
        'fl.fff.....ffff.',
        'ff...fdsfllfsfff',
        'sff....fllffs.sf',
        'flff.sfffffss..s',
        'ffff.sffsfff...f',
        'fsfff.sfffffffsf',
        '..ffs..sffffffff',
        'fffsds..sffsfff.',
        'fffffsffdssfffff',
        'ffffsfffsf.ffsff',
      ],
      h: [
        '4424443445443442',
        '4454344455444422',
        '4444323444434444',
        '2244442244334554',
        '2224554224424442',
        '4424544222434344',
        '4524442222244442',
        '4422242345543444',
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
        'fsfffflff.ff..ff',
        'sffflfff..fflfff',
        'ffflff.ff.fffffs',
        'fffff...fffsdsff',
        '..fsf.....ffsdff',
        '...f....fflfff..',
        'ffffs...fllffsff',
        'fllff..ffffssfff',
        'fffsfff..sfds.ff',
        'sffsffs...fs...f',
        'ffflfsf.sfffsfff',
        'fflffdsfflffffff',
        'fffs.ssffllfsfff',
        'ssf...sfffffsdsf',
        'fff..sfflfffsfff',
        'ffffsfffsfff.fff',
      ],
      h: [
        '4344445442442244',
        '3444544422445444',
        '4445442442444443',
        '4444422244432344',
        '2243422222443244',
        '2224222244544422',
        '4444222245544344',
        '4554422444433444',
        '4443444223423244',
        '3443443222432224',
        '4445434234443444',
        '4454423445444444',
        '4443233445543444',
        '3342223444443234',
        '4442234454443444',
        '4444344434442444',
      ],
    },
  ],
});
