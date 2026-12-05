// The things family: every other drawn item icon (materials, bars, gems, remains, food, draughts, trinkets, kits),
// and the renderer that draws the block items from their block's tiles. The icons are written in the format of
// docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8: one texel of root.0 round every
// silhouette, light from the top left, each thing drawn as what it is.
import { icon } from './map';

// ---- materials ----

// A stick split from a plank: two texels of timber on the diagonal, its upper end split pale where it
// parted along the grain, a side twig left on it and a knot near the foot.
icon('stick', {
  pal: { K: 'root.0', d: 'timber.dk', f: 'timber.face', h: 'timber.hi', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '............KK..',
    '...........KlhK.',
    '..........KlflK.',
    '.........KlfsK..',
    '....K...KlfsK...',
    '...KfK.KlfsK....',
    '....KfKlfsK.....',
    '.....KlfsK......',
    '....KlfsK.......',
    '...KlfdsK.......',
    '..KlfsKK........',
    '.KlfsK..........',
    '.KfsK...........',
    '..KK............',
    '................',
  ],
});

// A hank of plant fibre pulled from grass and reed, bound at the waist with a twist of dry straw, its ends
// splayed above and below.
icon('fiber', {
  pal: { F: 'straw.face', K: 'root.0', L: 'straw.lt', S: 'straw.sh', f: 'sap.face', l: 'sap.lt', s: 'sap.sh' },
  px: [
    '................',
    '....K.....K.....',
    '...KlK.K.KfK.K..',
    '...KlKKlKKfKKsK.',
    '....KlKlfKfKsK..',
    '....KlflffsfsK..',
    '.....KlffffsK...',
    '....KLLFFFFSK...',
    '....KFFFFFSSK...',
    '.....KlfffssK...',
    '....KlfKffKfsK..',
    '...KlfKKfKKsKsK.',
    '...KlK.KfK.KsK..',
    '..KlK...K...KsK.',
    '...K.........K..',
    '................',
  ],
});

// A tanned hide stretched flat: the leg tabs at the four corners, the neck at the top, a line down the
// spine where it was cut open, the skin side pale and lit from the top left.
icon('hide', {
  pal: { K: 'root.0', f: 'clay.face', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '................',
    '..KK...KK...KK..',
    '.KllK.KlfK.KlfK.',
    '.KlflKlfffKlfsK.',
    '..KlffffffffsK..',
    '..KlffffsffffsK.',
    '.KlfffffsfffffsK',
    '.KlffffffsffffsK',
    '..KffffffsfffsK.',
    '..KlfffffsfffsK.',
    '.KlffffffsffffsK',
    '.KfffffffffffssK',
    '.KffsKffssfKsfsK',
    '.KfsK.KfsKK.KssK',
    '..KK...KK....KK.',
    '................',
  ],
});

// A long bone left in the pot: a straight shaft on the diagonal and a double knuckle at each end, the
// upper sides lit.
icon('bone', {
  pal: { K: 'root.0', f: 'clay.face', h: 'clay.hi', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '..........KK....',
    '.........KlfKK..',
    '........KlhfflK.',
    '.........KlfflsK',
    '........KlfffssK',
    '.......KlfssKsK.',
    '......KlfsKK.K..',
    '.....KlfsK......',
    '....KlfsK.......',
    '..KKlfsK........',
    '.KlflfsK........',
    'KlhffsK.........',
    '.KlffsK.........',
    '.KlfssK.........',
    '..KssK..........',
    '...KK...........',
  ],
});

// A folded square of Crystal Fiber: a twill of fibre in straw, the cut line laid through it in pale blue,
// the top corner turned back to show the lighter back of the cloth.
icon('weave', {
  pal: { A: 'aether.lt', B: 'aether.face', F: 'straw.lt', K: 'root.0', L: 'straw.hi', d: 'straw.dk', f: 'straw.face', l: 'straw.lt', s: 'straw.sh' },
  px: [
    '................',
    '...........KK...',
    '..KKKKKKKKKllK..',
    '.KllllllllKlflK.',
    '.KlffsffsfLLffK.',
    '.KlfsffsffsFLfK.',
    '.KlsffsffsffsfK.',
    '.KlffsfAAsffffK.',
    '.KlfsfAsfBsffsK.',
    '.KlsfAffsfBsfsK.',
    '.KlffAfsffsBfsK.',
    '.KlfsfAffsfBssK.',
    '.KlsffsAAAAsfsK.',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// A lump of coal broken from the rock: dull black planes meeting at sharp edges, one bright edge where a
// fresh face catches the light.
icon('coal', {
  pal: { K: 'root.0', d: 'ink', f: 'root.2', h: 'root.4', l: 'root.3', s: 'root.1' },
  px: [
    '................',
    '................',
    '........K.......',
    '.......KlK......',
    '......KlllKK....',
    '.....KllllllKK..',
    '...KKlllllllllK.',
    '..KllllllllllllK',
    '.KfhhhlllllllssK',
    '.KfffffflllssssK',
    '.KffffffffsssssK',
    '..KfffffffsssssK',
    '..KffffffssssddK',
    '...KffffssssddK.',
    '....KddddddddK..',
    '.....KKKKKKKK...',
  ],
});

// A flint nodule out of gravel: its chalky rind still on the left, the right side knapped away to the dark
// glassy stone in shell-shaped scars, each scar lit along its upper rim.
icon('flint', {
  pal: { D: 'stone.dk', K: 'root.0', P: 'stone.pit', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '.....KK.........',
    '...KKllK.KK.....',
    '..KllfflKllKK...',
    '.KlfffffllfDsK..',
    '.KlffffDDDDDDsK.',
    'KlffffDsssDDDDsK',
    'KlfffDsDDDsDDDsK',
    '.KlffDsDDDDsDDsK',
    '.KlfDsDDsDDDsDsK',
    '.KffDsDsDDDDsDPK',
    '..KfDDDsDDDDDPsK',
    '..KffDDDDDDDPsK.',
    '...KffsKsPPPsK..',
    '....KKK.KKKKK...',
    '................',
  ],
});

// A grouse feather on the diagonal: a pale quill, the vane wider on the lower side and barred across in
// dark brown, one notch where the barbs have parted.
icon('feather', {
  pal: { K: 'root.0', d: 'clay.dk', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '.............K..',
    '...........KKlK.',
    '..........KlfhK.',
    '.........KlffsK.',
    '........KlfdfsK.',
    '.......KlffsdK..',
    '......KlfdfsK...',
    '.....KlffsdsK...',
    '....KlfdfsdK....',
    '...KlKffsdsK....',
    '...KlfdfsdK.....',
    '..KlffsdsK......',
    '..KdfsdsK.......',
    '.KhssKKK........',
    'KhKKK...........',
    '.K..............',
  ],
});

// Ember Dust in a steep little heap, the dust an Angar forms round: dark red grit with bright grains in it
// and two sparks rising off the top.
icon('ember_dust', {
  pal: { K: 'root.0', L: 'ember.lt', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '........K.......',
    '.......KLK......',
    '......KLLKK.....',
    '.......KKKlK....',
    '......KlfKK.....',
    '.....KlffsK.....',
    '....KlfLfssK....',
    '...KlfffsfssK...',
    '..KlffsfffLssK..',
    '..KfLfffssfsdK..',
    '.KlfffssffsssdK.',
    '.KfffsssssddddK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Moth Dust shed by a Salaha: a low drift of pale lilac powder spread wide on the flat, a thin wisp of it
// still lifting away to the left.
icon('moth_dust', {
  pal: { K: 'root.0', d: 'rift.dk', f: 'rift.face', l: 'rift.lt', s: 'rift.sh' },
  px: [
    '................',
    '................',
    '................',
    '..KK............',
    '.KllK...........',
    'KlfKKK..........',
    '.KfKllK.........',
    '..K.KlfK.KKK....',
    '.....KKKKlllK...',
    '.....KKllfffsK..',
    '...KKllffffffsK.',
    '..KllffffsfffssK',
    '.KlffffssfffsssK',
    '.KfsssssssssssdK',
    '..KKKKKKKKKKKKK.',
    '................',
  ],
});

// A plate of Stone Scale: a broad scale grown from the stone a Silahadak ate, its growth ridges curving
// across it, lit along their upper rims, and its lower edge chipped.
icon('chitin', {
  pal: { K: 'root.0', d: 'stone.dk', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKllllllKK...',
    '..KllffffffllK..',
    '.KlfflllllfffsK.',
    'KlfflfffffflffsK',
    'KlflffllllfflfsK',
    'KlffflffffllffsK',
    'KlfffffllllfffsK',
    '.KsfffffffffssK.',
    '.KdsssssssssddK.',
    '..KddsssssdddK..',
    '...KKddKdddKK...',
    '.....KK.KKK.....',
    '................',
  ],
});

// ---- bars ----

// A bar of iron: an ingot seen from above the front, its top face two deep and lit, the front in the face
// step with the smith's stamp, the right end and the foot in shade.
icon('iron_bar', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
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

// A bar of gold, short and deep, its corners gone soft under the hammer and a dent in its top; the stamp
// sits low on the front.
icon('gold_bar', {
  pal: { K: 'root.0', d: 'gold.dk', f: 'gold.face', h: 'gold.hi', l: 'gold.lt', s: 'gold.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKKK....',
    '....KhllllllK...',
    '...KlllllflllK..',
    '...KlllllllllsK.',
    '...KfffffffffsK.',
    '...KfffffffffsK.',
    '...KfffffffffsK.',
    '...KfsssfffffsK.',
    '....KsssssssdK..',
    '.....KKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// A bar of Jalit, long and heavy, dark through: its top in the face step, its front in shade, and the
// edge between them still hot from the furnace.
icon('cinder_bar', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKKKKK.',
    '...KfffffffffffK',
    '..KffffffffffffK',
    '.KlllllllllllldK',
    '.KsssssssssssddK',
    '.KssdddssssssddK',
    '.KsssssssssssddK',
    '.KddddddddddddpK',
    '..KKKKKKKKKKKKK.',
    '................',
    '................',
  ],
});

// A bar of Antar cast hollow: a trough runs along its top between two lit rims, its ends rounded as the
// metal of the hollow sets.
icon('umbrite_bar', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', h: 'umbra.hi', l: 'umbra.lt', s: 'umbra.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKKKK...',
    '....KllllllllK..',
    '...KlhddddddlsK.',
    '...KlsssssssfsK.',
    '..KfllllllllffsK',
    '..KffffffffffssK',
    '..KffsssffffsssK',
    '..KffffffffffssK',
    '...KsssssssssdK.',
    '....KKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// A bar of Tala, longer and thinner than any other, its ends drawn out to hard points; a short stamp near
// the left end.
icon('noctrium_bar', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...KKKKKKKKKKK..',
    '..KhllllllllllK.',
    '.KllllllllllllfK',
    'KlffffffffffffsK',
    '.KffsssfffffssK.',
    '..KsssssssssdK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// A bar of Akas, long and light: a slot is cut through its front so the bar weighs less, and the top is
// lit pale.
icon('aether_bar', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '...KKKKKKKKKKK..',
    '..KhllllllllllK.',
    '.KlllllllllllllK',
    '.KffffffffffffsK',
    '.KffsKKKKKsfffsK',
    '.KffffffffffffsK',
    '.KfdddfffffffssK',
    '.KssssssssssssdK',
    '..KKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// A bar of Patik with the crystal showing through it: a pale spire of crystal set slantwise across the
// front and breaking out of the top.
icon('prism_bar', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', p: 'prism.pit', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKKKKK.',
    '...KffffffhffffK',
    '..KfffffflsffffK',
    '..KssssslssssssK',
    '..KsssslsssssddK',
    '..KssslsssssssdK',
    '..KshlsddsssssdK',
    '..KdddddddddddpK',
    '...KKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// A bar of Gahan, the hardest metal worked, its top edges ground to a bevel; pale veins of the lees that
// set all through it run across the front.
icon('eclipse_bar', {
  pal: { K: 'root.0', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.....KKKKKKKKK..',
    '....KfffffffffK.',
    '...KlllllllllffK',
    '..KffffffffffssK',
    '..KfhlfffffflssK',
    '..KffflffflfffsK',
    '..KffffllfffsfsK',
    '..KsssssssssssdK',
    '...KKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});
