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

// ---- gems ----

// Hirak, the clear gem of the deep rock, cleaved flat: a tilted tablet whose top shows two cleavage
// planes, its thickness dark along the lower edges.
icon('lumenite', {
  pal: { K: 'root.0', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KhlK......',
    '.....KllllKK....',
    '....KllllfffKK..',
    '...KlllfffffffK.',
    '..KllffffffffdK.',
    '.KffffffffffdK..',
    '.KssfffffffdK...',
    '..KKssffffdK....',
    '....KKssfdK.....',
    '......KsdK......',
    '.......KK.......',
    '................',
  ],
});

// A piece of crystal grown as a spire: six-sided, its left facet lit, its point up and a little to the
// right, its foot broken off flat.
icon('mana_crystal', {
  pal: { K: 'root.0', d: 'arm.dk', f: 'arm', h: 'aether.hi', l: 'arm.lt', p: 'aether.pit' },
  px: [
    '........K.......',
    '.......KhK......',
    '......KhlK......',
    '......KllfK.....',
    '.....KlllffK....',
    '.....KllffdK....',
    '....KlllffdK....',
    '....KllfffddK...',
    '....KllfffddK...',
    '...KlllfffddK...',
    '...KllffffddK...',
    '...KllffffddK...',
    '...KllffffddK...',
    '...KppppppppK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// A shard: a splinter of a Sakal, thin and uneven, broken square at the foot and to a sharp point at the
// top, a lit edge along its upper side.
icon('shard', {
  pal: { K: 'root.0', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '.............K..',
    '............KlK.',
    '...........KlfK.',
    '..........KlfsK.',
    '.........KlfsK..',
    '........KllfsK..',
    '.......KlfssK...',
    '.......KlfsK....',
    '......KlfsK.....',
    '.....KlffsK.....',
    '....KlfssK......',
    '...KlfsKK.......',
    '...KfsK.........',
    '..KfssK.........',
    '..KssK..........',
    '...KK...........',
  ],
});

// Ratan Remains: a set cluster of crystal, three spires grown out of one foot, the middle one tallest,
// each lit on its left facet.
icon('prism_heart', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '........K.......',
    '.......KhK......',
    '......KlfK......',
    '..K...KlfsK.....',
    '.KlK..KlfsK..K..',
    '.KlfK.KlfsK.KfK.',
    '.KlfsKKlfsKKlfsK',
    '..KlfsKlfsKlfsK.',
    '..KlfsslfsslfsK.',
    '...KlfslfsllfsK.',
    '...KlfslfslfsK..',
    '...KdssssssssdK.',
    '....KddddddddK..',
    '.....KKKKKKKK...',
    '................',
  ],
});

// Nihan Remains: a broken piece of its dressed housing, the first comers' tooling on the dressed face, and at
// the break the set lees of its middle, bright as an ember.
icon('cairn_heart', {
  pal: { E: 'ember.lt', H: 'ember.hi', K: 'root.0', d: 'stone.dk', e: 'ember', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKllllllKKK..',
    '..KllllllllllsK.',
    '.KlflllllllllK..',
    '.KfsffffffEeK...',
    '.KfffsffffEHsK..',
    '.KffffffsEHEesK.',
    '.KfsffffEHeKsK..',
    '.KfffsffEeK.K...',
    '.KffffsfeesK....',
    '.KfffffseessK...',
    '..KssssdddddK...',
    '...KKKKKKKKK....',
    '................',
    '................',
  ],
});

// Ratan Crystal, denser than any crystal cut: a double point, its upper facets lit, its lower facets
// sunk deep in shade below the girdle.
icon('prism_core', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', p: 'prism.pit', s: 'prism.sh' },
  px: [
    '................',
    '.......K........',
    '......KlK.......',
    '.....KlhfK......',
    '....KllffsK.....',
    '...KlllffssK....',
    '..KllllfffssK...',
    '.KlllllffffddK..',
    '.KsssssddddppK..',
    '..KssssdddppK...',
    '...KsssddppK....',
    '....KssdppK.....',
    '.....KsdpK......',
    '......KpK.......',
    '.......K........',
    '................',
  ],
});

// A Crystal Jar: one crystal shaped like the inside of a jar, neck, shoulder and belly, with flakes of the
// fired clay it set in still stuck to it.
icon('pot_crystal', {
  pal: { B: 'brick.face', C: 'brick.lt', K: 'root.0', b: 'brick.sh', d: 'arm.dk', f: 'arm', h: 'aether.hi', l: 'arm.lt' },
  px: [
    '......KKKK......',
    '.....KllfdK.....',
    '.....KlffdK.....',
    '....KllffddK....',
    '...KlllfffddK...',
    '..KllhffffdddK..',
    '.KllfffffBbddK..',
    '.KlCBfffffbddK..',
    '.KlBbfffffffdK..',
    '.KllfffffffddK..',
    '..KlffffffCBdK..',
    '..KlfffffffbdK..',
    '...KfffffdddK...',
    '....KddddddK....',
    '.....KKKKKK.....',
    '................',
  ],
});

// ---- remains raw ----

// Jelly that rots out of fallen growth: a slab of it sagging over its own weight, a drop hanging off the
// right, a wet glint on its top.
icon('gel', {
  pal: { K: 'root.0', d: 'sap.dk', f: 'sap.face', h: 'sap.hi', l: 'sap.lt', s: 'sap.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKK......',
    '...KKlllllKK....',
    '..KllhlllfffK...',
    '.KllfffffffsK...',
    '.KlffffffffssK..',
    'KlfffffffffssK..',
    'KffffffffffssKK.',
    'KfffffffffssdKsK',
    '.KsfffffsssddKdK',
    '..KsssssdddKK.K.',
    '...KKKKKKKK.....',
    '................',
    '................',
  ],
});

// Shade Flesh, the dark matter of a Tama, raw: a soft dark lump whose top frays away into the air in
// ragged tails.
icon('shade_essence', {
  pal: { K: 'root.0', d: 'ink', f: 'umbra.face', l: 'umbra.lt', s: 'umbra.sh' },
  px: [
    '................',
    '....K.....K.....',
    '...KlK.K.KfK.K..',
    '..KlK.KfKKfKKsK.',
    '..KlfKKffKfsKsK.',
    '...KlfKfffsssK..',
    '...KllffffsssK..',
    '..KllffffffssK..',
    '.KlffffffsfssdK.',
    '.KlffffsffffddK.',
    '.KfffffffffsddK.',
    '..KffsffffsddK..',
    '...KssssddddK...',
    '....KKdddKKK....',
    '......KKK.......',
    '................',
  ],
});

// A Lees Lump: lees set hard in the mud of the bog, small and dark violet with one pale glint, a smear of
// mud still on its foot.
icon('bog_pearl', {
  pal: { K: 'root.0', b: 'clay.dk', c: 'clay.pit', d: 'umbra.pit', f: 'umbra.sh', h: 'salt', l: 'umbra.face', s: 'umbra.dk' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '.....KKllK......',
    '....KlhlffK.....',
    '....KlffffsK....',
    '...KlffffsssK...',
    '...KffffssssK...',
    '...KfffsssddK...',
    '....KbsssddK....',
    '....KbbbcbK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// A Kavak's spore sac: a pale bag with its neck pinched shut at the top, the spore inside showing through
// the skin as dark specks.
icon('spore_sac', {
  pal: { K: 'root.0', d: 'gloom.dk', f: 'gloom.face', l: 'gloom.lt', s: 'gloom.sh' },
  px: [
    '................',
    '........KK......',
    '.......KllK.....',
    '......KlfsK.....',
    '......KKfKK.....',
    '.....KllffsK....',
    '....KlfffffsK...',
    '...KlffdfffssK..',
    '...KlffffdfssK..',
    '..KlfdffffffsK..',
    '..KlffffdffssK..',
    '..KfffffffsssK..',
    '...KfdffssssK...',
    '....KsssssKK....',
    '.....KKKKK......',
    '................',
  ],
});

// A thorn of a Kantak: one long hooked spine on the stub of dry bramble it grew from, its point turned
// back, a lesser spine below.
icon('thorn', {
  pal: { D: 'timber.dk', F: 'timber.sh', K: 'root.0', L: 'timber.face', f: 'straw.face', l: 'straw.lt', s: 'straw.sh' },
  px: [
    '..........K.....',
    '.........KlK....',
    '........KlfK....',
    '........KlfK....',
    '.......KlfsK....',
    '.......KlfsK....',
    '..K...KlffsK....',
    '.KfK..KlfsK.....',
    '..KfKKlffsK.....',
    '..KlflffsK......',
    '...KlffDsK......',
    '..KLLFFDDK......',
    '.KLFFFDDK.......',
    '.KFFDDDK........',
    '.KDDKKK.........',
    '..KK............',
  ],
});

// A Vaka's tooth: a long curved canine, cold white, its point down and to the left, the root broad and
// open at the top where it left the jaw.
icon('frost_fang', {
  pal: { K: 'root.0', d: 'snow.dk', f: 'snow.face', h: 'snow.hi', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '................',
    '.......KKKKK....',
    '......KlllldK...',
    '.....KlhllfdK...',
    '.....KllffsdK...',
    '.....KlfffsK....',
    '.....KlffssK....',
    '....KlfffsK.....',
    '....KlffsK......',
    '...KlffssK......',
    '...KlfssK.......',
    '..KlffsK........',
    '..KlfsK.........',
    '..KfsK..........',
    '.KfsK...........',
    '..KK............',
  ],
});

// A Moon Sliver: a thin crescent of a Chandasavak's body, lees set hard and pale, lit along its outer curve.
icon('moon_sliver', {
  pal: { K: 'root.0', f: 'rift.face', l: 'rift.lt', s: 'rift.sh' },
  px: [
    '................',
    '.....KKK........',
    '...KKlllK.......',
    '..KllfffK.......',
    '.KlffKKK........',
    '.KlfK...........',
    'KlffK...........',
    'KlfK............',
    'KlfK............',
    'KlffK...........',
    '.KlfK...........',
    '.KlfsKK.........',
    '..KsfssK........',
    '...KssssK.......',
    '....KKKK........',
    '................',
  ],
});

// A tooth of Maruhar, harder than its plates: a heavy blade of a tooth, broad at the root and stained dark
// where it sat in the jaw, the edge pale.
icon('maw_fang', {
  pal: { D: 'timber.dk', K: 'root.0', S: 'timber.sh', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '................',
    '...KKKKKKKK.....',
    '..KDDDDDDDDK....',
    '.KSSSDSSSSDDK...',
    '.KlllfffffssK...',
    '.KhlffffffssK...',
    '.KlffffffsssK...',
    '..KlfffffssK....',
    '..KlffffssK.....',
    '...KlfffsK......',
    '...KlffsK.......',
    '....KlfsK.......',
    '....KlfK........',
    '.....KlK........',
    '......K.........',
    '................',
  ],
});

// A Kuranga tine: a pale prong of its antler with one branch off it, lees set hard, the base broken from
// the crown.
icon('eclipse_shard', {
  pal: { K: 'root.0', d: 'eclipse.face', f: 'rift.face', l: 'rift.lt', s: 'rift.sh' },
  px: [
    '.........K......',
    '........KlK.....',
    '........KlfK....',
    '..K.....KlfK....',
    '.KlK...KlfsK....',
    '.KlfK..KlfK.....',
    '..KlfKKlfsK.....',
    '..KlffKlfK......',
    '...KlfflfsK.....',
    '....KlffsK......',
    '....KlffsK......',
    '...KlffsK.......',
    '...KlfssK.......',
    '..KsssdK........',
    '...KKKK.........',
    '................',
  ],
});

// A scale of a Vihanga: long and narrow, a keel ridge down its middle lit on one side, the tip rounded and
// the root cut square.
icon('rift_scale', {
  pal: { K: 'root.0', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '........K.......',
    '.......KlK......',
    '......KlflK.....',
    '.....KlfflsK....',
    '.....KlfhlsK....',
    '....KlfflssK....',
    '....KlfflssK....',
    '....KlfflssK....',
    '....KlfflssK....',
    '....KlfflssK....',
    '.....KfflsK.....',
    '.....KfflsK.....',
    '.....KssssK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A Rust Lump out of a Nihirakka: harness it ate, rusted into one knobbly lump, an iron ring still standing
// out of its side.
icon('rust_core', {
  pal: { I: 'iron.lt', K: 'root.0', d: 'brick.dk', f: 'brick.face', i: 'iron.sh', l: 'brick.lt', s: 'brick.sh' },
  px: [
    '................',
    '..........KKK...',
    '.....KKK.KIIiK..',
    '...KKlllKIKKiK..',
    '..KllffflKIKiK..',
    '.KlffsfffsIIK...',
    '.KlffffsffsK....',
    '.KfsfffffsssK...',
    '.KffffsffssdK...',
    '.KfffffssfsdK...',
    '..KfsffsssddK...',
    '..KffsssdsdK....',
    '...KssddddK.....',
    '....KKKKKK......',
    '................',
    '................',
  ],
});

// Jimut Remains: a plume of the pale stuff that hangs under the islands, curling like cloud from a
// thin grey stem.
icon('storm_plume', {
  pal: { K: 'root.0', d: 'snow.dk', f: 'snow.face', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '.......KKK......',
    '.....KKlllKK....',
    '....KllfffflK...',
    '...KlffKKlffsK..',
    '..KlffKllKfsK...',
    '..KlfKlffKfsK...',
    '..KlfKlfsKfsK...',
    '..KlffKsfsKK....',
    '...KlffKssK.....',
    '....KlfffK......',
    '.....KKfsK......',
    '.....KsdK.......',
    '....KsdK........',
    '...KddK.........',
    '....KK..........',
    '................',
  ],
});

// A Jimut Feather: long and almost weightless, its vane broad and pale and parted into wisps along its
// lower edge, its quill grey.
icon('tempest_feather', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '..........KKK...',
    '.........KlllK..',
    '........KlffsK..',
    '.......KlffsdK..',
    '......KlffsdK...',
    '.....KlffsdK....',
    '....KlffsdKsK...',
    '...KlffsdKsK....',
    '..KlffsdKsK.....',
    '..KlfsdKsK......',
    '..KlsdKsK.......',
    '.KddKK.K........',
    'KddK............',
    '.KK.............',
    '................',
    '................',
  ],
});

// Kuranga Remains: three pieces of it heaped, black-violet, their cracks still holding the violet light
// of its kind.
icon('eclipse_ember', {
  pal: { K: 'root.0', d: 'eclipse.pit', f: 'eclipse.lt', h: 'eclipse.hi', s: 'eclipse.dk' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KKK......',
    '......KsssK.....',
    '.....KshffsK....',
    '...KKKsfhddK....',
    '..KsssKsddK.....',
    '.KshfdsKsssK....',
    '.KsfdfdssffsK...',
    '.KsddddsfffdK...',
    '..KdddKsddddK...',
    '...KKK.KdddK....',
    '........KKK.....',
    '................',
  ],
});

// A Muda: a small token of pressed ash, grey and dull, with a square hole through it; it charges no pot.
icon('ash_token', {
  pal: { K: 'root.0', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '................',
    '................',
    '......KKKK......',
    '.....KllllK.....',
    '....KlffffsK....',
    '...KlfffffssK...',
    '...KlffKKfssK...',
    '...KlffKKfssK...',
    '...KfffffsssK...',
    '....KfsssssK....',
    '.....KssssK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
});

// Carved Bone: a small figure carved from bone, raw Tama flesh bound to its middle with cord.
icon('effigy', {
  pal: { A: 'umbra.sh', C: 'straw.face', D: 'ink', K: 'root.0', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '.......KK.......',
    '......KllK......',
    '.....KlhlfK.....',
    '.....KllffK.....',
    '.....KKlfKK.....',
    '....KllffffK....',
    '...KlfffffsK....',
    '...KlAAAAAsK....',
    '...KCDDCDDsK....',
    '...KlAAAAAsK....',
    '....KlffsKK.....',
    '....KlffsK......',
    '....KlfKfsK.....',
    '...KlffKfsK.....',
    '...KffKKssK.....',
    '....KK..KK......',
  ],
});

// The Vanahar Likeness: a short log carved into a figure, Kinva jelly bound to its chest with fibre and a
// red flower set on its head.
icon('verdant_idol', {
  pal: { B: 'blood', C: 'straw.lt', J: 'sap.lt', K: 'root.0', b: 'ember.hi', d: 'timber.dk', f: 'timber.face', g: 'growth.dk', j: 'sap.hi', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '.......KKK......',
    '......KBbBK.....',
    '......KKBgK.....',
    '.....KlllfK.....',
    '.....KlsfsK.....',
    '.....KlffsK.....',
    '.....KKffKK.....',
    '....KllfffsK....',
    '...KlCCCCCCsK...',
    '...KlfJJJfssK...',
    '...KlfJjJffsK...',
    '...KlCCCCCCsK...',
    '...KlffsfffsK...',
    '...KlfffsffsK...',
    '...KsssssssdK...',
    '....KKKKKKKK....',
  ],
});

// ---- remains great ----

// Vanahar Remains: a knot of root cut from its body, rootlets curling off it every way and one pale shoot
// still putting out a leaf.
icon('heartroot', {
  pal: { G: 'sap.face', K: 'root.0', f: 'timber.face', g: 'sap.lt', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '.........KK.....',
    '........KgGK....',
    '...K...KgGK.....',
    '..KlK..KfK......',
    '..KlfKKlfsK.K...',
    '...KlflffsKKsK..',
    '...KKlfffsssK...',
    '..KllfffffsK....',
    '.KlfKlffsffsK...',
    '..KKKlfsfsKssK..',
    '...KlfsKfsKKK...',
    '..KlfsKKfsK.....',
    '..KfsK.KssK.....',
    '.KfsK...KsK.....',
    '..KK.....K......',
    '................',
  ],
});

// Maruhar Remains: its middle, a round of grit and deep rock fused in the heat, cracked open on a seam
// that still holds a dull red.
icon('scorched_core', {
  pal: { C: 'cinder.lt', K: 'root.0', c: 'cinder.face', d: 'root.1', f: 'root.3', h: 'root.4', l: 'root.3', s: 'root.2' },
  px: [
    '................',
    '......KKKK......',
    '....KKhhllK.....',
    '...KhlffffsK....',
    '..KlffffsfssK...',
    '..KlfsfffffsK...',
    '.KlfffffcsfssK..',
    '.KffffffCcsssK..',
    '.KfsffffcCsfsK..',
    '.KfffffcsssssK..',
    '..KffsfcssfsK...',
    '..KfffsssssK....',
    '...KsssssdK.....',
    '....KKdddK......',
    '......KKK.......',
    '................',
  ],
});

// Guhamat Remains: a piece of its cap, dark violet with pale spots, and the threads it grew from hanging
// under it.
icon('queen_spore', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', s: 'umbra.sh', t: 'gloom.lt', w: 'lumen.lt' },
  px: [
    '................',
    '................',
    '.....KKKKK......',
    '...KKlllllK.....',
    '..KllffffffK....',
    '.KlfffwfffssK...',
    'KlffwfffffwssK..',
    'KlffffffwffssK..',
    'KsssssssssssdK..',
    '.KKtKttKtKtKK...',
    '..KtKKtKtKKtK...',
    '.KtK.KtKKtKtK...',
    '.KtKKtK.KtKK....',
    '..K.KtK..K......',
    '.....K..........',
    '................',
  ],
});

// Kankal Remains: a block of its pale set matter, dense and cut flat on two faces, the uncut back rough.
icon('warden_sigil', {
  pal: { K: 'root.0', d: 'clay.dk', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKKKK...',
    '....KhlllllllK..',
    '...KlllllllllK..',
    '..KlllllllllfK..',
    '.KffffffffffsdK.',
    '.KffffffffffsKdK',
    '.KfsffffffffsdK.',
    '.KffffffffffsddK',
    '.KfffffsffffsdK.',
    '.KffffffffffsKdK',
    '.KssssssssssddK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// ---- food ----

// An apple off the oak: round and red, a dimple at the top with its stem and one leaf, lit on the upper
// left.
icon('apple', {
  pal: { K: 'root.0', L: 'growth', d: 'ink', f: 'blood', h: 'blood.lt', l: 'blood.lt', s: 'blood.dk', t: 'timber.dk' },
  px: [
    '................',
    '........K.KK....',
    '.......KtKLLK...',
    '....KKKKtLLK....',
    '...KlllKtllK....',
    '..KlhlflfffsK...',
    '.KllffffffffsK..',
    '.KlfffffffffsK..',
    '.KlffffffffssK..',
    '.KfffffffffssK..',
    '.KfffffffffsdK..',
    '..KfffffffsddK..',
    '...KsfsssddKK...',
    '....KssKddK.....',
    '.....KK.KK......',
    '................',
  ],
});

// An Island Fruit, which neither ripens nor rots: long and pale green-blue, a dry crown at its foot and a
// curled tendril at its top.
icon('skyfruit', {
  pal: { C: 'straw.sh', K: 'root.0', d: 'sky.dk', f: 'sky.face', h: 'sky.hi', l: 'sky.lt', s: 'sky.sh', t: 'pine.face' },
  px: [
    '........KK......',
    '.......KttK.....',
    '......KtKKtK....',
    '......KtK.K.....',
    '.....KllfK......',
    '....KlhlfsK.....',
    '...KllfffsK.....',
    '...KlffffssK....',
    '...KlffffssK....',
    '...KlfffsssK....',
    '...KffffssdK....',
    '....KffssdK.....',
    '....KsCsCsK.....',
    '.....KCKCK......',
    '......K.K.......',
    '................',
  ],
});

// Wild berries: a sprig of five red berries on a short twig, each lit on its upper left.
icon('berries', {
  pal: { K: 'root.0', f: 'blood', l: 'blood.lt', s: 'blood.dk', t: 'timber.sh' },
  px: [
    '................',
    '........KK......',
    '.......KttK.....',
    '......KtKKtK....',
    '.....KtK..KtK...',
    '....KlftKKlfKK..',
    '...KlfffsKlffsK.',
    '..KKffsssKffssK.',
    '.KlfKsssKlfKssK.',
    'KlffsKKKlffsKK..',
    'KffssKlfffssK...',
    '.KssKKlffsssK...',
    '..KK.KfffssK....',
    '......KsssK.....',
    '.......KKK......',
    '................',
  ],
});

// A slab of raw meat cut from the haunch: red, marbled pale, a rind of fat along its top edge.
icon('raw_meat', {
  pal: { F: 'clay.lt', K: 'root.0', W: 'blossom.lt', f: 'clay.face', h: 'salt', l: 'blood.lt', m: 'blood', s: 'blood.dk' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKFFFFFhK....',
    '..KFFfffffFFK...',
    '.KFflllllllmfK..',
    '.KflllllWlmmmsK.',
    '.KllWlllllmmmsK.',
    '.KlllllmWmmmssK.',
    '.KllllWmmmmsssK.',
    '..KlmmmmmmssssK.',
    '...KmmmmssssKK..',
    '....KKssssKK....',
    '......KKKK......',
    '................',
  ],
});

// A roast joint on its bone: a browned crust, two dark char lines across it, and the bone left bare at
// the narrow end.
icon('cooked_meat', {
  pal: { B: 'clay.lt', K: 'root.0', b: 'clay.sh', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '....KKK.........',
    '...KlllKK.......',
    '..KlfffflK......',
    '.KlfdffffsK.....',
    '.KlffdfffsK.....',
    '.KffffdffssK....',
    '.KsffffdsssK....',
    '..KssfffsssK....',
    '...KssssssBK....',
    '....KKKsBBbK....',
    '.......KBbBK....',
    '........KbBBK...',
    '.........KbbK...',
    '..........KK....',
    '................',
  ],
});

// A raw fish from open water: silver along its back, pale belly, the tail fin spread, one dark eye.
icon('raw_fish', {
  pal: { G: 'clay.lt', K: 'root.0', f: 'snow.face', g: 'root.1', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKK......',
    '...KKlllllKK..K.',
    '..KlllffffllKKlK',
    '.KlgllffffflllfK',
    '.KlllfffffffsfsK',
    '.KfffffffffssfK.',
    '..KGGGGGGGssKfsK',
    '...KGGGGssKK.KsK',
    '....KKKKKK....K.',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A roast fish split along its belly and laid open: its flesh browned, the char of the fire across it, the
// bones showing where the meat is lifted off.
icon('cooked_fish', {
  pal: { B: 'clay.lt', K: 'root.0', d: 'timber.dk', f: 'timber.face', g: 'root.1', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '...KKKKKKK......',
    '.KKlllllllKK..K.',
    'KllKffffffflKKlK',
    'KlgfdffdffdlllfK',
    'KllfBfBfBfBfsfsK',
    'KffffffffffssfK.',
    '.KsssdsssdssKfsK',
    '..KssssssKKKKsK.',
    '...KKKKKK....K..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Mushroom stew in a turned wooden bowl: brown broth heaped with pieces of the red and the brown cap.
icon('stew', {
  pal: { C: 'clay.face', K: 'root.0', L: 'timber.lt', R: 'blood', c: 'clay.dk', f: 'timber.face', l: 'timber.lt', r: 'blood.lt', s: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.....KKKK.......',
    '...KKRrcCKKK....',
    '..KccRrccCccK...',
    '.KlccccCCcccsK..',
    '.KLLLLLLLLLLsK..',
    '.KlfffffffffsK..',
    '..KlffffffssK...',
    '...KlfffsssK....',
    '....KsssssK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// Fungus Broth in a clay crock with two ears: the pale broth of the hollow's growth, a frond tip standing
// out of it.
icon('glow_broth', {
  pal: { B: 'lumen.face', K: 'root.0', W: 'lumen.hi', b: 'lumen.sh', f: 'clay.face', l: 'clay.lt', s: 'clay.sh', w: 'lumen.lt' },
  px: [
    '................',
    '................',
    '........K.......',
    '.......KbK......',
    '....KKKbBKK.....',
    '...KwwwBwwwK....',
    '..KlwWWWwwwsKK..',
    '.KlKlffffffsKsK.',
    '.KllffffffffssK.',
    '..KlfffffffssK..',
    '..KlfffffffssK..',
    '...KfffffsssK...',
    '....KsssssKK....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// ---- draughts ----

// A Healing Salve: a wad of cloth bound on with fibre, the berry and red mushroom inside staining through
// it.
icon('salve', {
  pal: { K: 'root.0', R: 'blood', c: 'straw.face', f: 'clay.lt', h: 'salt', l: 'clay.lt', r: 'blood.lt', s: 'clay.face' },
  px: [
    '................',
    '................',
    '................',
    '.......KK.......',
    '.....KKhhKK.....',
    '....KhllfflKK...',
    '...KllffffffsK..',
    '..KlffRffffssK..',
    '..KccccccccssK..',
    '..KlffrRfffssK..',
    '...KffrffsssK...',
    '....KsssssKK....',
    '.....KKKKK......',
    '................',
    '................',
    '................',
  ],
});

// A Greater Salve: a bigger poultice bound twice, the spore sac and glowing mushroom worked into it showing
// as pale blue flecks.
icon('greater_salve', {
  pal: { B: 'lumen.face', K: 'root.0', c: 'straw.face', f: 'clay.lt', h: 'salt', l: 'clay.lt', s: 'clay.face' },
  px: [
    '................',
    '................',
    '......KKK.......',
    '....KKhhlKK.....',
    '...KhlfffflKK...',
    '..KlffffBfffsK..',
    '.KlfcccccccfssK.',
    '.KlfBffffffffsK.',
    '.KlffffBfffBssK.',
    '.KlfcccccccfssK.',
    '..KfffBfffsssK..',
    '...KffffssssK...',
    '....KsssssKK....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// A Tonic in a round flask: berry juice with ground crystal in it, a wooden stopper in the neck.
icon('tonic', {
  pal: { C: 'timber.sh', G: 'snow.lt', K: 'root.0', Q: 'snow.sh', c: 'timber.lt', d: 'prism.dk', f: 'prism.face', g: 'snow.hi', h: 'prism.lt', q: 'snow.face', s: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KccK......',
    '......KCCK......',
    '......KgqK......',
    '.....KKGqK......',
    '....KGGGqqK.....',
    '...KGffffqQK....',
    '..KGhffffssQK...',
    '..KGffffsssQK...',
    '..KqfffsssdQK...',
    '...KqsssddQK....',
    '....KQQQQQK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// A Greater Tonic in a bigger flask with a long neck, its stopper sealed with red wax, Salaha dust
// clouding the juice.
icon('greater_tonic', {
  pal: { G: 'snow.lt', K: 'root.0', Q: 'snow.sh', W: 'blood.dk', c: 'timber.lt', d: 'prism.dk', f: 'prism.face', g: 'snow.hi', h: 'prism.lt', q: 'snow.face', r: 'rift.lt', s: 'prism.sh', w: 'blood' },
  px: [
    '......KKK.......',
    '.....KwWwK......',
    '......KcWK......',
    '......KgqK......',
    '......KGqK......',
    '....KKGGqqKK....',
    '...KGGffffqQK...',
    '..KGhffffffsQK..',
    '.KGffrffffsssQK.',
    '.KGfffffrfsssQK.',
    '.KqffffffsssdQK.',
    '.KqffrfsssdddQK.',
    '..KqsssssdddQK..',
    '...KQQQQQQQQK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// A Bark Draught in a cup of rolled bark, its seam pinned, the dark draught of bark, mushroom and flint
// inside.
icon('ironbark', {
  pal: { D: 'timber.pit', K: 'root.0', L: 'timber.lt', b: 'ink', c: 'ink.faded', d: 'timber.dk', f: 'timber.sh', l: 'timber.face', s: 'timber.pit' },
  px: [
    '................',
    '................',
    '................',
    '...KKKKKKKKK....',
    '..KLLLLLLLLLK...',
    '.KLccccbccccLK..',
    '.KlLLLLLLLLLsK..',
    '.KlfffDfffffsK..',
    '..KlffDffffsK...',
    '..KlfdDfffdsK...',
    '..KlffDffffsK...',
    '..KlffDfffssK...',
    '...KfffDfssK....',
    '...KssssssK.....',
    '....KKKKKK......',
    '................',
  ],
});

// Flower Tea in a wide shallow bowl of fired clay, a yellow flower floating on the pale tea.
icon('swiftroot', {
  pal: { K: 'root.0', L: 'brick.lt', Y: 'ember.lt', f: 'brick.face', l: 'brick.lt', s: 'brick.sh', t: 'straw.lt', y: 'ember.hi' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....KKK........',
    '..KKKtYtKK......',
    '.KttYyYtttKK....',
    'KlttttYttttsK...',
    'KLLLLLLLLLLLsK..',
    '.KlfffffffssK...',
    '..KlffffsssK....',
    '...KsssssKK.....',
    '....KKKKK.......',
    '................',
    '................',
  ],
});

// A Cloud Bottle: a stoppered glass with a long neck, a pale wad of the islands' stuff sealed in it with
// two specks of crystal.
icon('cloud_bottle', {
  pal: { C: 'timber.sh', G: 'snow.lt', K: 'root.0', Q: 'snow.sh', W: 'snow.hi', a: 'arm.lt', c: 'timber.lt', g: 'snow.hi', q: 'snow.face', w: 'snow.lt' },
  px: [
    '.......KK.......',
    '......KccK......',
    '......KCCK......',
    '......KgqK......',
    '......KGqK......',
    '......KGqK......',
    '.....KGGqqKK....',
    '....KGwwwwqQK...',
    '...KGwWwwwaQK...',
    '...KGWwwwwwQK...',
    '...KGwwawwwQK...',
    '...KqwwwwwqQK...',
    '...KqqqqqqqQK...',
    '....KQQQQQQK....',
    '.....KKKKKK.....',
    '................',
  ],
});
