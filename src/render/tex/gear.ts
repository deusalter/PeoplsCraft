// The gear family: every tool, weapon, arrow, staff, totem and piece of armour, by tier (item icons).
// Written in the format of docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8: one
// texel of root.0 round every silhouette, light from the top left, each tier its own make in its metal's ramp.
import { icon } from './map';

// ---- pickaxes ----

// A pick carved whole from one crook of oak: a blunt head of pale heartwood, rough, lashed to the haft with
// straw cord at the eye.
// The haft a stick with its bark on and a twig cut off short.
// A loose end of the cord stands off the lashing.
icon('wood_pickaxe', {
  pal: { K: 'root.0', a: 'straw.lt', b: 'straw.sh', c: 'timber.dk', d: 'timber.face', e: 'timber.hi', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '................',
    '................',
    '.....KKK........',
    '....KeffKK...K..',
    '...KfddfffKKKbK.',
    '...KgdKgddfdaK..',
    '....KK.KKgabdK..',
    '........KbabK...',
    '.....KKKgggdK...',
    '....KdggcKgddK..',
    '.....KgcK.KgdK..',
    '....KgcK..KggK..',
    '...KgcK....KK...',
    '..KgcK..........',
    '.KgcK...........',
    '..KK............',
  ],
});

// A knapped stone point bound across the haft with straw cord: one long jagged arm, a short butt behind.
// The haft a split sapling, its grip wound with cord and knotted.
icon('stone_pickaxe', {
  pal: { K: 'root.0', a: 'stone.face', b: 'stone.lt', c: 'stone.sh', d: 'straw.lt', e: 'straw.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KbbK......',
    '.....KbacbK.....',
    '......KKKdeKK...',
    '........KedacK..',
    '.......KghcaabK.',
    '......KgfKKcaabK',
    '.....KgfK..KcaK.',
    '....KddK...KcabK',
    '...KeeeK....KcK.',
    '..KddKK......K..',
    '.KgfK...........',
    '..KK............',
  ],
});

// A forged iron pick: two straight drawn arms tapering to points, a riveted eye, a collar on the haft.
// The haft dressed oak, its butt capped with an iron ferrule.
// The rivet through the eye stands proud on both sides.
icon('iron_pickaxe', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.sh', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '................',
    '.....KK.........',
    '....KcdKK.......',
    '...KbddddKK.....',
    '...KeKKbdddK....',
    '....K..KebddK...',
    '........KebadK..',
    '.......KbfbcbdK.',
    '.......KfgebbdK.',
    '......KfgKKebdK.',
    '.....KfgK..KebK.',
    '....KfgK...KebK.',
    '..KKfgK....KeK..',
    '.KbbeK......K...',
    'KddeK...........',
    '.KKK............',
  ],
});

// A lumenite pick cleaved from one gem: flat faces meeting at straight ridges, the clear edge at both ends,
// seated in a bound socket.
// The haft pale heartwood, a cleaved gem set in its butt.
// The lower point is cleaved square across.
icon('lumenite_pickaxe', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'lumen.face', d: 'lumen.hi', e: 'lumen.lt', f: 'lumen.sh', g: 'timber.sh' },
  px: [
    '................',
    '....KK..........',
    '...KddKK........',
    '...KedeeKK......',
    '....KfcceeK.....',
    '.....KKfcceK....',
    '.......KfabeK...',
    '........KbaeK...',
    '.......KagfceK..',
    '......KabKKfceK.',
    '.....KabK..KfceK',
    '....KabK...KfceK',
    '...KabK.....KKK.',
    '.KKabK..........',
    'KedfK...........',
    '.KKK............',
  ],
});

// A heavy cinder pick: a thick dark head, a hammer face at the back and one pick point with a hot edge.
// The haft charred in the forge, a heavy knob of the metal at its butt.
icon('cinder_pickaxe', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh', e: 'ink', f: 'ink.faded', g: 'timber.sh' },
  px: [
    '................',
    '................',
    '....KKKK........',
    '...KbbbbK.......',
    '...KbddbbK......',
    '...KddaddbK.....',
    '....KKaddbcK....',
    '......KKadbcK...',
    '.......KfgdbcK..',
    '......KfeKadbcK.',
    '.....KfeK.KadbcK',
    '....KfeK...KadcK',
    '...KfeK.....KacK',
    '.KKdeK.......KK.',
    'KcdaK...........',
    '.KKK............',
  ],
});

// An umbrite pick of hollow metal: one curved blade bent back on itself like a claw, its hollow showing as a
// dark channel down the arm.
// The haft a fungus stem, banded twice with the hollow metal.
icon('umbrite_pickaxe', {
  pal: { K: 'root.0', a: 'gloom.lt', b: 'gloom.sh', c: 'umbra.face', d: 'umbra.hi', e: 'umbra.lt', f: 'umbra.pit', g: 'umbra.sh' },
  px: [
    '................',
    '....KKK.........',
    '...KeeeKK.......',
    '..KedcceeK......',
    '..KcgKKgceKK....',
    '..KgK..KKfceK...',
    '...K....KgfceK..',
    '........KagceK..',
    '.......KabgfceK.',
    '......KabKKgfcK.',
    '.....KegK.KgfcK.',
    '....KabK..KggcK.',
    '...KabK..KggKK..',
    '..KegK....KK....',
    '.KabK...........',
    '..KK............',
  ],
});

// A noctrium pick, thinner and harder: two long needle points, the upper one reaching past the eye, a narrow
// waisted head.
// The haft dark fungus stem, a long spike of the metal at its butt.
icon('noctrium_pickaxe', {
  pal: { K: 'root.0', a: 'gloom.dk', b: 'gloom.face', c: 'gloom.lt', d: 'gloom.sh', e: 'noct.dk', f: 'noct.face', g: 'noct.hi', h: 'noct.lt', i: 'noct.sh' },
  px: [
    '..KK............',
    '.KghK...........',
    '..KhhK..........',
    '...KfhKK........',
    '....KfhhKK......',
    '.....KKifhKK....',
    '.......KiefhK...',
    '........KcfhK...',
    '.......KbdifhK..',
    '......KbaKKifK..',
    '.....KbaK..KifK.',
    '....KbaK....KifK',
    '...KbaK......KiK',
    '.KKbaK........K.',
    'KhfiK...........',
    '.KKK............',
  ],
});

// An aether pick, light and long: a slender head pierced through with an open window either side of the eye.
// The haft star wood, bound at the grip with a ring of the metal.
icon('aether_pickaxe', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', e: 'aether.sh', f: 'snow.lt', g: 'snow.sh' },
  px: [
    '................',
    '...KKK..........',
    '..KcddKK........',
    '..KdbbddK.......',
    '...KeKKbdK......',
    '....KeeKbdK.....',
    '.....KKebadK....',
    '.......KKbdKK...',
    '.......KfebKbK..',
    '......KfgKeKKbK.',
    '.....KfgK.KebbK.',
    '....KfgK...KebK.',
    '...KdeK.....KeK.',
    '..KfgK.......K..',
    '.KfgK...........',
    '..KK............',
  ],
});

// A prism pick: the metal grown through with crystal, which stands out of the head in two spires at the eye
// and forms the upper point.
// The haft rose wood, a spire of crystal through its butt.
icon('prism_pickaxe', {
  pal: { K: 'root.0', a: 'blossom.lt', b: 'blossom.sh', c: 'prism.dk', d: 'prism.face', e: 'prism.hi', f: 'prism.lt', g: 'prism.sh', h: 'snow.hi', i: 'snow.lt', j: 'snow.sh' },
  px: [
    '.........K......',
    '...KK...KhK.....',
    '..KhiK.KhihK....',
    '..KiifKKKihK....',
    '...KgdffKiK.....',
    '....KgddffK.....',
    '.....KKgdcfK....',
    '.......KgddfK...',
    '.......KajgdfK..',
    '......KabKgdfK..',
    '.....KabK.KgdK..',
    '....KabK...KgdK.',
    '...KabK....KgK..',
    '.KKabK......K...',
    'KfegK...........',
    '.KKK............',
  ],
});

// An eclipse pick: dark violet iron with veins of set lees running along each arm, the points flared like
// hooks.
// The haft the black wood of the root, a vein of violet lees along it.
icon('eclipse_pickaxe', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'root.3', g: 'root.4' },
  px: [
    '................',
    '..KK............',
    '.KddKK..........',
    '.KebddKK........',
    '..KKebcdKK......',
    '....KebcddK.....',
    '.....KKeacbK....',
    '.......KKccbK...',
    '.......KgebcbK..',
    '......KgeKebcbK.',
    '.....KgfK.KebdK.',
    '....KgeK..KeebK.',
    '...KgeK..KeKeK..',
    '..KgfK....K.K...',
    '.KgfK...........',
    '..KK............',
  ],
});

// ---- axes ----

// A wooden axe: a thick wedge of hardwood through a split in the haft, lashed above and below with cord.
// The haft a stick with its bark on and a twig cut off short.
icon('wood_axe', {
  pal: { K: 'root.0', a: 'straw.lt', b: 'straw.sh', c: 'timber.dk', d: 'timber.face', e: 'timber.lt', f: 'timber.sh' },
  px: [
    '................',
    '........KK......',
    '.......KeeK..KK.',
    '......KedddKKffK',
    '.....KedddfKffK.',
    '....KedddfKffK..',
    '....KdddfaffK...',
    '.....KfcabfK....',
    '.....KKKffK.....',
    '....KdffcK......',
    '.....KfcK.......',
    '....KfcK........',
    '...KfcK.........',
    '..KfcK..........',
    '.KfcK...........',
    '..KK............',
  ],
});

// A stone axe: a knapped wedge, its edge chipped in scallops, wedged into the haft and bound with cord.
// The haft a split sapling, its grip wound with cord and knotted.
icon('stone_axe', {
  pal: { K: 'root.0', a: 'stone.face', b: 'stone.hi', c: 'stone.lt', d: 'stone.sh', e: 'straw.lt', f: 'straw.sh', g: 'timber.dk', h: 'timber.face' },
  px: [
    '................',
    '.........K......',
    '.......KKcKK.KK.',
    '......KcaaaeKhgK',
    '.....KcaadefhgK.',
    '....KbaadKKhgK..',
    '.....KcadKhgK...',
    '....KcadKhgK....',
    '.....KKdhgK.....',
    '......KhgK......',
    '.....KhgK.......',
    '....KeeK........',
    '...KfffK........',
    '..KeeKK.........',
    '.KhgK...........',
    '..KK............',
  ],
});

// A forged iron axe: a straight-edged blade with a square poll behind the eye and one rivet through the cheek.
// The haft dressed oak, its butt capped with an iron ferrule.
icon('iron_axe', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.sh', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '................',
    '.........KKK....',
    '......KKKdddK...',
    '.....KcddbbbeK..',
    '....KdbbbabeegK.',
    '....KdbbbbefgK..',
    '....KdbbbefgK...',
    '.....KdeefgK....',
    '......KKfgK.....',
    '......KfgK......',
    '.....KfgK.......',
    '....KfgK........',
    '..KKfgK.........',
    '.KbbeK..........',
    'KddeK...........',
    '.KKK............',
  ],
});

// A lumenite axe: a blade cleaved flat as a slate, its long straight edge clear, set in a bound socket.
// The haft pale heartwood, a cleaved gem set in its butt.
icon('lumenite_axe', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'lumen.face', d: 'lumen.hi', e: 'lumen.lt', f: 'lumen.sh' },
  px: [
    '................',
    '.....KK.........',
    '....KddKK.......',
    '....KedeeK......',
    '....KecceeKKK...',
    '....KecccefabK..',
    '....KecccabbK...',
    '....KeccfbaK....',
    '....KeffabK.....',
    '.....KKabK......',
    '.....KabK.......',
    '....KabK........',
    '...KabK.........',
    '.KKabK..........',
    'KedfK...........',
    '.KKK............',
  ],
});

// A cinder axe, heavy and dark: a deep bearded blade with a hammer poll, its edge still showing the heat.
// The haft charred in the forge, a heavy knob of the metal at its butt.
icon('cinder_axe', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh', e: 'ink', f: 'ink.faded' },
  px: [
    '................',
    '........KKK.....',
    '......KKdddKK...',
    '.....KcdaddbbK..',
    '....KcddadabbeK.',
    '....KcdddaabeK..',
    '....KcddaafeK...',
    '....KcdddfeK....',
    '.....KcdfeK.....',
    '......KfeK......',
    '.....KfeK.......',
    '....KfeK........',
    '...KfeK.........',
    '.KKdeK..........',
    'KcdaK...........',
    '.KKK............',
  ],
});

// An umbrite axe: a crescent blade of hollow metal, the hollow open as a dark groove behind the edge.
// The haft a fungus stem, banded twice with the hollow metal.
icon('umbrite_axe', {
  pal: { K: 'root.0', a: 'gloom.lt', b: 'gloom.sh', c: 'umbra.face', d: 'umbra.lt', e: 'umbra.pit', f: 'umbra.sh' },
  px: [
    '.......KK.......',
    '......KddK......',
    '.....KdcfK......',
    '....KdceKKKKKK..',
    '...KdceKKccfabK.',
    '...KdcecccfabK..',
    '...KdceccfabK...',
    '....KdcefabK....',
    '.....KdcfbK.....',
    '......KffK......',
    '.....KdfK.......',
    '....KabK........',
    '...KabK.........',
    '..KdfK..........',
    '.KabK...........',
    '..KK............',
  ],
});

// A noctrium axe: a narrow blade with a long hooked beard that runs down the haft to a hard point.
// The haft dark fungus stem, a long spike of the metal at its butt.
icon('noctrium_axe', {
  pal: { K: 'root.0', a: 'gloom.dk', b: 'gloom.face', c: 'noct.face', d: 'noct.hi', e: 'noct.lt', f: 'noct.sh' },
  px: [
    '................',
    '........KK......',
    '.......KdeK..KK.',
    '......KeccfKKbaK',
    '.....KeccfKKbaK.',
    '.....KecfKKbaK..',
    '.....KecfKbaK...',
    '.....KecKbaK....',
    '.....KecbaK.....',
    '.....KefbK......',
    '.....KbfK.......',
    '....KbaK........',
    '...KbaK.........',
    '.KKbaK..........',
    'KecfK...........',
    '.KKK............',
  ],
});

// An aether axe, light and long: a tall thin blade worked open with two windows, the haft running high past it.
// The haft star wood, bound at the grip with a ring of the metal.
icon('aether_axe', {
  pal: { K: 'root.0', a: 'aether.face', b: 'aether.lt', c: 'aether.sh', d: 'snow.lt', e: 'snow.sh' },
  px: [
    '........K.......',
    '.......KbK...KK.',
    '......KbaK..KdeK',
    '.....KbaKcKKdeK.',
    '....KbaKKcKdeK..',
    '....KbaaKcdeK...',
    '....KbaKKaeK....',
    '....KbaKacK.....',
    '.....KbacK......',
    '.....KdcK.......',
    '....KdeK........',
    '...KdeK.........',
    '..KbcK..........',
    '.KdeK...........',
    'KdeK............',
    '.KK.............',
  ],
});

// A prism axe: a broad blade grown through with crystal, which breaks out of its back in a row of spires.
// The haft rose wood, a spire of crystal through its butt.
icon('prism_axe', {
  pal: { K: 'root.0', a: 'blossom.lt', b: 'blossom.sh', c: 'prism.face', d: 'prism.hi', e: 'prism.lt', f: 'prism.sh', g: 'snow.hi', h: 'snow.lt' },
  px: [
    '..........K.....',
    '.........KgKKK..',
    '......KKKghKghK.',
    '.....KeeehhKhaK.',
    '....KecccfKKabK.',
    '....KecccfKabK..',
    '....KeccfKabK...',
    '.....KecfabK....',
    '......KfabK.....',
    '......KabK......',
    '.....KabK.......',
    '....KabK........',
    '...KabK.........',
    '.KKabK..........',
    'KedfK...........',
    '.KKK............',
  ],
});

// An eclipse axe: violet iron with a horn hooked up from the top of the blade and a vein of lees through it.
// The haft the black wood of the root, a vein of violet lees along it.
icon('eclipse_axe', {
  pal: { K: 'root.0', a: 'eclipse.face', b: 'eclipse.hi', c: 'eclipse.lt', d: 'eclipse.sh', e: 'root.3', f: 'root.4' },
  px: [
    '.....K..........',
    '....KcK.........',
    '....KcaKKK......',
    '.....KcaccK.KK..',
    '.....KcbbadKfeK.',
    '....KcaabadfeK..',
    '....KcaaabdeK...',
    '.....KcaddeK....',
    '......KdfeK.....',
    '......KfdK......',
    '.....KfeK.......',
    '....KfdK........',
    '...KfdK.........',
    '..KfeK..........',
    '.KfeK...........',
    '..KK............',
  ],
});

// ---- shovels ----

// A wooden shovel: a square-ended blade split from one board, the grain down it, lashed into a split in the haft
// with a wrap of cord; its end is worn a step darker.
// The haft a stick with its bark on and a twig cut off short.
icon('wood_shovel', {
  pal: { K: 'root.0', a: 'straw.face', b: 'straw.lt', c: 'straw.sh', d: 'timber.dk', e: 'timber.face', f: 'timber.hi', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '...........KK...',
    '..........KghK..',
    '.........KfeehK.',
    '........KfeheehK',
    '.......KgedhgehK',
    '......KgedhgedK.',
    '......KehhgedK..',
    '......KbhgedK...',
    '...KKKbacedK....',
    '..KehhdcKKK.....',
    '...KhddK........',
    '..KhddK.........',
    '.KhddK..........',
    'KhddK...........',
    'KhdK............',
    '.KK.............',
  ],
});

// A stone shovel: a flat flake of rock knapped to a spade with a square bit, its sides bitten by the knapping, bound
// into a fork of the haft with hide.
// The haft a split sapling, its grip wound with cord and knotted.
icon('stone_shovel', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.sh', d: 'stone.dk', e: 'stone.face', f: 'stone.hi', g: 'stone.lt', h: 'stone.sh', i: 'straw.lt', j: 'straw.sh', l: 'timber.dk', m: 'timber.face' },
  px: [
    '...........KK...',
    '..........KghK..',
    '.........KfeehK.',
    '........KKgeeehK',
    '.......KfgeeeehK',
    '......KgeeeehdK.',
    '......KeeeehKK..',
    '......KbeeedK...',
    '.....KbcaedK....',
    '....KmlaKKK.....',
    '...KmllK........',
    '..KiiiK.........',
    '.KjjjjK.........',
    'KiiiKK..........',
    'KmlK............',
    '.KK.............',
  ],
});

// A forged iron spade: a straight square blade with a ridge pressed down its middle, set on a long socket with a rivet
// through it, the shoulders flat for the foot.
// The haft dressed oak, its butt capped with an iron ferrule.
icon('iron_shovel', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.pit', f: 'iron.sh', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '...........KK...',
    '..........KdfK..',
    '.........KcbbfK.',
    '........KcbbbbfK',
    '.......KdbbbbbfK',
    '......KdbbbbbaK.',
    '......KddbbbaK..',
    '......KbbfbaK...',
    '.....KbfadfK....',
    '....KbfeKKK.....',
    '...KghaK........',
    '..KghhK.........',
    '.KghhK..........',
    'KbffK...........',
    'KdfK............',
    '.KK.............',
  ],
});

// A lumenite shovel: a blade cleaved flat in two planes meeting down its middle, the upper lit and the lower in shade,
// the clear edge across its square tip, set in a bound socket.
// The haft pale heartwood, a cleaved gem set in its butt.
icon('lumenite_shovel', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'lumen.hi', d: 'lumen.lt', e: 'lumen.sh', f: 'straw.dk', g: 'straw.face', h: 'straw.sh' },
  px: [
    '...........KK...',
    '..........KdcK..',
    '.........KdddcK.',
    '........KdddeecK',
    '........KddeeeeK',
    '.......KddeeeeK.',
    '......KddeeeeK..',
    '......KgeeeKK...',
    '.....KahfeK.....',
    '....KabbKK......',
    '...KabbK........',
    '..KabbK.........',
    '.KabbK..........',
    'KabbK...........',
    'KceK............',
    '.KK.............',
  ],
});

// A cinder shovel, heavy: a broad thick spade of dark metal on a stout socket, its square edge still a dull hot
// colour where it was last drawn.
// The haft charred in the forge, a heavy knob of the metal at its butt.
icon('cinder_shovel', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.hi', d: 'cinder.lt', e: 'cinder.pit', f: 'cinder.sh', g: 'ink', h: 'ink.faded' },
  px: [
    '...........K....',
    '..........KdK...',
    '.........KcbdK..',
    '........KcbbbdK.',
    '.......KdbbbbbdK',
    '......KdbbbbbaK.',
    '.....KdbbbbbaK..',
    '......KbbbbaK...',
    '.....KfabbaK....',
    '....KhaeKfK.....',
    '...KhggK.K......',
    '..KhggK.........',
    '.KhggK..........',
    'KfggK...........',
    'KfaK............',
    '.KK.............',
  ],
});

// An umbrite shovel: a scoop of hollow metal, its two sides rolled up so its hollow runs dark down the middle to
// the square lip.
// The haft a fungus stem, banded twice with the hollow metal.
icon('umbrite_shovel', {
  pal: { K: 'root.0', a: 'gloom.lt', b: 'gloom.sh', c: 'umbra.dk', d: 'umbra.face', e: 'umbra.hi', f: 'umbra.lt', g: 'umbra.sh' },
  px: [
    '...........KK...',
    '..........KfgK..',
    '.........KedggK.',
    '........KedcccgK',
    '.......KfdcccfgK',
    '......KfdcccfcK.',
    '......KdgccfcK..',
    '......KdgcfcK...',
    '.....KdgcfcK....',
    '....KabcKKK.....',
    '...KfggK........',
    '..KabbK.........',
    '.KabbK..........',
    'KfggK...........',
    'KabK............',
    '.KK.............',
  ],
});

// A noctrium shovel, thinner and harder than iron: a long narrow blade with straight sides and a square bit, set
// off from the haft by a collar one texel deep.
// The haft dark fungus stem, a long spike of the metal at its butt.
icon('noctrium_shovel', {
  pal: { K: 'root.0', a: 'gloom.dk', b: 'gloom.face', c: 'noct.dk', d: 'noct.face', e: 'noct.hi', f: 'noct.lt', g: 'noct.sh' },
  px: [
    '............KK..',
    '...........KfgK.',
    '..........KeddgK',
    '.........KedddgK',
    '........KfdddcK.',
    '.......KfdddcK..',
    '......KfdddcK...',
    '......KdddcK....',
    '.....KdfdcK.....',
    '....KbgcKK......',
    '...KbaaK........',
    '..KbaaK.........',
    '.KbaaK..........',
    'KbaaK...........',
    'KdgK............',
    '.KK.............',
  ],
});

// An aether shovel, light and long: a long haft and a square blade worked open in the middle, its rim left whole.
// The haft star wood, bound at the grip with a ring of the metal.
icon('aether_shovel', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', e: 'aether.sh', f: 'snow.lt', g: 'snow.sh' },
  px: [
    '...........KK...',
    '..........KdeK..',
    '.........KcebeK.',
    '........KcaKbbeK',
    '.......KdaK.KdeK',
    '......KdeK.KdaK.',
    '......KbeKKdaK..',
    '......KebddaK...',
    '.....KfgebaK....',
    '....KfggKKK.....',
    '...KfggK........',
    '..KfggK.........',
    '.KfggK..........',
    'KdeeK...........',
    'fggK............',
    'KfK.............',
  ],
});

// A prism shovel: a square metal blade with a crystal grown up through its middle, the crystal's lit face toward the
// haft.
// The haft rose wood, a spire of crystal through its butt.
icon('prism_shovel', {
  pal: { K: 'root.0', a: 'aether.lt', b: 'aether.sh', c: 'blossom.lt', d: 'blossom.sh', e: 'prism.dk', f: 'prism.face', g: 'prism.hi', h: 'prism.lt', i: 'prism.sh' },
  px: [
    '...........KK...',
    '..........KhiK..',
    '.........KgffiK.',
    '........KgiiffiK',
    '.......KheaahfiK',
    '......KhiaabheK.',
    '......KfiabheK..',
    '......KffhheK...',
    '.....KfiefeK....',
    '....KcdeKKK.....',
    '...KcddK........',
    '..KcddK.........',
    '.KcddK..........',
    'KcddK...........',
    'KgiK............',
    '.KK.............',
  ],
});

// An eclipse shovel: a violet blade cut square with its two corners drawn out into hooks, a vein of lees running from
// the socket to the edge.
// The haft the black wood of the root, a vein of violet lees along it.
icon('eclipse_shovel', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'root.3', g: 'root.4' },
  px: [
    '...........KaK..',
    '..........KcbK..',
    '..........KbebKK',
    '.........Kbccdba',
    '........KbccceaK',
    '.......KbccdaKK.',
    '......KbccdaK...',
    '......KbcdaK....',
    '.....KbeaeK.....',
    '....KgeaKK......',
    '...KgffK........',
    '..KgfeK.........',
    '.KgfeK..........',
    'KgffK...........',
    'KgfK............',
    '.KK.............',
  ],
});

// ---- swords ----

// A wooden sword: one length of oak whittled to a blunt rounded blade, a peg of oak lashed across it with cord for a
// guard, the grip wound with cord and finished in a knot.
icon('wood_sword', {
  pal: { K: 'root.0', a: 'straw.dk', b: 'straw.face', c: 'straw.lt', d: 'straw.pit', e: 'straw.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.hi', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '................',
    '............KK..',
    '...........KhgK.',
    '..........KhgfK.',
    '.........KigfK..',
    '........KigfK...',
    '.......KigfK....',
    '...KK.KigfK.....',
    '..KgjKigfK......',
    '...KfcgfK.......',
    '....KbeK........',
    '...KbagjK.......',
    '.KKbdKKfK.......',
    'KbeaK..K........',
    '.KeaK...........',
    '..KK............',
  ],
});

// A stone sword: a wooden blade with knapped flakes of stone set along both edges in a row of teeth, a wooden guard
// bound across it with hide, a knob of knapped stone at the grip's end.
icon('stone_sword', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.pit', d: 'clay.sh', e: 'stone.face', f: 'stone.lt', g: 'stone.sh', h: 'timber.dk', i: 'timber.face', j: 'timber.hi', l: 'timber.lt', m: 'timber.sh' },
  px: [
    '................',
    '...........KKK..',
    '..........KfjiK.',
    '..........KjihK.',
    '........KKlihK..',
    '.......KflihfK..',
    '.......KlihKK...',
    '...KK.KlihK.....',
    '..KimKlihfK.....',
    '...KhbihKK......',
    '....KdaK........',
    '...KbaimK.......',
    '.KKbcKKhK.......',
    'KfeaK..K........',
    '.KegK...........',
    '..KK............',
  ],
});

// A forged iron sword: a straight double edge with a dark fuller, a straight crossguard and a round pommel.
icon('iron_sword', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '..............K.',
    '.............KhK',
    '............KlfK',
    '...........KldsK',
    '..........KldsK.',
    '.........KldsK..',
    '........KldsK...',
    '....K..KldsK....',
    '...KlKKldsK.....',
    '...KfsfdsK......',
    '....KLSKK.......',
    '...KLSsfK.......',
    '..KLSKKsK.......',
    '.KlsK..K........',
    '.KssK...........',
    '..KK............',
  ],
});

// A lumenite sword: a flat blade cleaved from the gem with a slanted chisel point, both edges clear, a square
// guard of bound cord.
// The grip pale heartwood.
icon('lumenite_sword', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'lumen.face', d: 'lumen.hi', e: 'lumen.lt', f: 'lumen.sh' },
  px: [
    '..............K.',
    '............KKeK',
    '...........KdeeK',
    '..........KeecfK',
    '.........KeecfK.',
    '........KeecfK..',
    '.......KeecfK...',
    '......KedcfK....',
    '.....KedcfK.....',
    '....KabcfK......',
    '...KbabKK.......',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '.KbK............',
    '..K.............',
  ],
});

// A cinder sword, heavy: a broad blade that widens toward a clipped point, dark, its edge showing the heat.
// The grip charred wood.
icon('cinder_sword', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.lt', c: 'cinder.sh', d: 'ink', e: 'ink.faded' },
  px: [
    '..........KKKK..',
    '.........KbbbbK.',
    '........KbccaaK.',
    '.......KbccaaK..',
    '......KbccaaK...',
    '.....KbccaaK....',
    '....KbccaaK.....',
    '....KbcaaK......',
    '...KacaaK.......',
    '..KaaaaK........',
    '...KedK.........',
    '..KedK..........',
    '.KaaK...........',
    '.KaK............',
    '..K.............',
    '................',
  ],
});

// An umbrite sword: a curved single-edged blade of hollow metal, its back hollow as a dark groove, a crescent
// guard.
icon('umbrite_sword', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '...........KK...',
    '..........KllK..',
    '..........KlfsK.',
    '.........KlfpsK.',
    '........KlfpsK..',
    '.......KlfpsK...',
    '......KlfpsK....',
    '...K.KlfpsK.....',
    '..KlKlfpsK......',
    '..KfslfsK.......',
    '...KLSsK........',
    '..KLSKsK........',
    '.KLSK.K.........',
    '.KSK............',
    '..K.............',
  ],
});

// A noctrium sword, thin and hard: a long narrow blade to a needle point in the corner, a ring for a guard.
icon('noctrium_sword', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '.............KK.',
    '............KhfK',
    '...........KlfK.',
    '..........KlfK..',
    '.........KlfK...',
    '........KlfK....',
    '.......KlfK.....',
    '......KlfK......',
    '...KKKlfK.......',
    '..KfflsK........',
    '..KfKsK.........',
    '..KLSsK.........',
    '.KLSKK..........',
    'KLSK............',
    'KSK.............',
    '.K..............',
  ],
});

// An aether sword, light and long: the blade worked open down its middle in three windows, its two edges left
// whole.
icon('aether_sword', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '.............K..',
    '............KlK.',
    '...........KlfK.',
    '..........KlffsK',
    '.........Klf.sK.',
    '........Klf.fsK.',
    '.......KlffsKK..',
    '......Klf.fsK...',
    '.....Klf.fsK....',
    '..K.KlffsKK.....',
    '.KlKlfsKK.......',
    '.KfsfsK.........',
    '..KLSK..........',
    '.KLSK...........',
    'KLSK............',
    '.KK.............',
  ],
});

// A prism sword: crystal grown through the blade breaks out of its back in spires along its length.
icon('prism_sword', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '..............K.',
    '..........K..KlK',
    '.........KcKKlfK',
    '........KceKlfsK',
    '.......K.KelfsK.',
    '......KcKKlfsK..',
    '.....KceKlfsK...',
    '......KelfsK....',
    '....KKKlfsK.....',
    '...KlffsKK......',
    '....KLSK........',
    '...KLSsK........',
    '..KLSKK.........',
    '.KLSK...........',
    '..KK............',
    '................',
  ],
});

// An eclipse sword: a wavy violet blade, both edges rippled as the iron set, a vein of lees down its middle.
icon('eclipse_sword', {
  pal: { K: 'root.0', L: 'root.4', S: 'root.3', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '.............K..',
    '............KlK.',
    '..........KKlfsK',
    '.........KllcsK.',
    '........KKlcfK..',
    '.......KlfcsK...',
    '......KKlcsK....',
    '.....KlfcsK.....',
    '...KKKlcsK......',
    '..KlsfcsK.......',
    '...KfsKK........',
    '..KLSK..........',
    '.KLSK...........',
    'KllK............',
    'KssK............',
    '.KK.............',
  ],
});

// The Cairn's edge: a blade of dressed stone, cut lines along its length holding a hot light, a squared guard.
icon('cairn_edge', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', c: 'ember.hi', f: 'stone.face', h: 'stone.hi', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '..............K.',
    '.............KhK',
    '............KlfK',
    '...........KlcsK',
    '..........KlfsK.',
    '.........KlcsK..',
    '........KlfsK...',
    '...KK..KlcsK....',
    '..KllKKlfsK.....',
    '..KlffsfsK......',
    '...KssKsK.......',
    '...KLSKK........',
    '..KLSK..........',
    '.KlsK...........',
    '.KssK...........',
    '..KK............',
  ],
});

// ---- bows ----

// A self bow: one stave of wood tapering to both tips, a cord grip and a hemp string. The string is one straight line from tip to tip, outlined on its outer side.
icon('wood_bow', {
  pal: { K: 'root.0', a: 'straw.face', b: 'straw.lt', c: 'straw.sh', d: 'timber.dk', e: 'timber.face', f: 'timber.hi', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '....KK..........',
    '..KKfeKKK.......',
    '.KgehhegeKK.....',
    '..KbKKKehhbK....',
    '...Kb..KKbaaK...',
    '....Kb...KaacK..',
    '.....Kb...KcgK..',
    '......Kb...KgeK.',
    '.......Kb..KehK.',
    '........Kb..KeK.',
    '.........Kb.KgeK',
    '..........KbKgdK',
    '...........KbeK.',
    '............KhK.',
    '.............K..',
    '................',
  ],
});

// A backed bow: a wooden stave with a strip of hide glued down its back, stone nocks knapped at both tips. The string is one straight line from tip to tip, outlined on its outer side.
icon('stone_bow', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'stone.dk', e: 'stone.lt', f: 'stone.sh', g: 'straw.lt', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '..KKKKKKK.......',
    '.KebaaabaKK.....',
    'KedihhjacbaK....',
    '.KKgKKKijacaK...',
    '...Kg..KKihaaK..',
    '....Kg...KhhbaK.',
    '.....Kg...KjacK.',
    '......Kg...KibaK',
    '.......Kg..KjacK',
    '........Kg..KiaK',
    '.........Kg.KhaK',
    '..........KgKhaK',
    '...........KgjcK',
    '............KefK',
    '............KfK.',
    '.............K..',
  ],
});

// An iron recurve: forged limbs whose tips flick back toward the target for three texels, a darker grip plate. The string is one straight line from tip to tip, outlined on its outer side.
icon('iron_bow', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'iron.dk', c: 'iron.face', d: 'iron.hi', e: 'iron.lt', f: 'iron.sh' },
  px: [
    '...K............',
    '..KcK...........',
    '.KeKKKKKK.......',
    '.KcadeeecKK.....',
    '.KccffffcffK....',
    '..KKKaKKffcfK...',
    '.....Ka.KcfeK...',
    '......Ka.KeccK..',
    '.......Ka.KefK..',
    '........KaKefK..',
    '.........KaefK..',
    '..........KebKK.',
    '..........KcaKcK',
    '..........KccfK.',
    '...........KKK..',
    '................',
  ],
});

// A lumenite bow: a wooden stave tipped at both ends with a cleaved piece of the gem, its grip bound. The string is one straight line from tip to tip, outlined on its outer side.
icon('lumenite_bow', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'lumen.dk', e: 'lumen.face', f: 'lumen.hi', g: 'lumen.lt', h: 'snow.lt', i: 'timber.dk', j: 'timber.face', l: 'timber.lt', m: 'timber.sh' },
  px: [
    '.KKKKKK.........',
    'KfellljKKK......',
    'KedjmmmlljK.....',
    '.KKhKKKjmibK....',
    '...Kh..KKbaaK...',
    '....Kh...KaacK..',
    '.....Kh...KcljK.',
    '......Kh...KlmK.',
    '.......Kh..KjmK.',
    '........Kh..KljK',
    '.........Kh.KlmK',
    '..........KhKlmK',
    '...........KhjiK',
    '............KgeK',
    '............KedK',
    '.............KK.',
  ],
});

// A cinder bow, heavy: a composite of thick dark limbs of the metal, horn tips in pale clay sweeping back. The string is one straight line from tip to tip, outlined on its outer side.
icon('cinder_bow', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.pit', e: 'cinder.sh', f: 'clay.face', g: 'clay.lt', h: 'clay.sh', i: 'salt' },
  px: [
    '...KKKKKKK......',
    '.KKigbbbbeK.....',
    'KgggfbeeeeaK....',
    '.KgfheaaedcbK...',
    '..KKhKKKacebbK..',
    '....Kh..KKecabK.',
    '.....Kh...KebeeK',
    '......Kh..KbeeaK',
    '.......Kh..KbeaK',
    '........Kh.KbeaK',
    '.........KhKeadK',
    '..........KhgggK',
    '...........KgghK',
    '...........KgfK.',
    '............KfK.',
    '.............K..',
  ],
});

// An umbrite bow of hollow metal: deep limbs, the hollow a dark groove down each, the tips turned in toward the string. The string is one straight line from tip to tip, outlined on its outer side.
icon('umbrite_bow', {
  pal: { K: 'root.0', a: 'gloom.hi', b: 'umbra.dk', c: 'umbra.face', d: 'umbra.hi', e: 'umbra.lt', f: 'umbra.pit', g: 'umbra.sh' },
  px: [
    '...KKeeecKK.....',
    '..KdecccgccK....',
    '.KeggggbffccK...',
    '.KcaKKKKegfccK..',
    '.KgKa...KKcfccK.',
    '..Kega....KcfccK',
    '...KKKa....KefcK',
    '......Ka...Kgfec',
    '.......Ka...Kecg',
    '........Ka..Kecg',
    '.........Ka.Kecb',
    '.........KeaKegK',
    '.........KgKaebK',
    '..........KecbK.',
    '...........KKK..',
    '................',
  ],
});

// A noctrium longbow, thin and hard: narrow limbs that reach into both corners. The string is one straight line from tip to tip, outlined on its outer side.
icon('noctrium_bow', {
  pal: { K: 'root.0', a: 'gloom.hi', b: 'noct.face', c: 'noct.lt', d: 'noct.sh' },
  px: [
    '.KKKK...........',
    'KcbbbKKK........',
    '.KaKbbcbK.......',
    '..KaKKbdbK......',
    '...Ka.KKbbK.....',
    '....Ka..KbbK....',
    '.....Ka..KbbK...',
    '......Ka..KbbK..',
    '.......Ka..KcbK.',
    '........Ka.KbdK.',
    '.........Ka.KbK.',
    '..........KaKbbK',
    '...........KaKbK',
    '............KabK',
    '.............KdK',
    '..............K.',
  ],
});

// An aether bow, light and long: each limb two thin rods with a slot between them, joined at the grip and the tips. The string is one straight line from tip to tip, outlined on its outer side.
icon('aether_bow', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', e: 'aether.sh', f: 'snow.hi' },
  px: [
    '..KK..KdbbK.....',
    '.KcbKKKKKbbKK...',
    '.KbebbbeKKddbK..',
    '..KfKKKKddbbbbK.',
    '...Kf...KbbbbeK.',
    '....Kf...KbbbebK',
    '.....Kf...KbeKbb',
    '......Kf...KeKKb',
    '.......Kf...KdKe',
    '........Kf..KbKK',
    '.........Kf.KbK.',
    '..........KfKbK.',
    '...........KfdbK',
    '............KbaK',
    '.............KK.',
    '................',
  ],
});

// A prism bow: crystal grown through the metal breaks out in a cluster at both tips and through the grip. The string is one straight line from tip to tip, outlined on its outer side.
icon('prism_bow', {
  pal: { K: 'root.0', a: 'prism.face', b: 'prism.lt', c: 'prism.sh', d: 'snow.face', e: 'snow.hi', f: 'snow.lt', g: 'snow.sh' },
  px: [
    'KfK.............',
    'effKKKKKKK...K..',
    'fdgbaabbbaK.KfK.',
    'KKKfKKaccaaKfdK.',
    '...Kf.KKKaaaKdK.',
    '....Kf...KaaaK..',
    '.....Kf...KaaaK.',
    '......Kf...KbcK.',
    '.......Kf..KbcK.',
    '........Kf.KacK.',
    '.........Kf.KaK.',
    '..........KfKaK.',
    '...........KfcK.',
    '............KffK',
    '............Kffd',
    '............KfgK',
  ],
});

// An eclipse bow: violet limbs with a vein of lees down each, the tips hooked forward past the string like claws. The string is one straight line from tip to tip, outlined on its outer side.
icon('eclipse_bow', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'snow.lt' },
  px: [
    '.....KKKK.......',
    '...KKdbbeKK.....',
    '..KcbccccdbK....',
    '..KbebbbecdbK...',
    '.KdKfKKKKdbbbK..',
    '.KeKKf...KbbebK.',
    '..KbKKf...KeceK.',
    '...K..Kf...KdcdK',
    '.......Kf..KbcbK',
    '........Kf.KbcbK',
    '.........KfKbceK',
    '.........KKfdbK.',
    '........KbKKbaK.',
    '.........KdeKK..',
    '..........KK....',
    '................',
  ],
});

// The Cairn's bow: limbs of dressed stone cut with lines that hold a hot light, square tips, a bound grip. The string is one straight line from tip to tip, outlined on its outer side.
icon('cairn_bow', {
  pal: { K: 'root.0', a: 'ember.hi', b: 'snow.lt', c: 'stone.dk', d: 'stone.face', e: 'stone.hi', f: 'stone.lt', g: 'stone.sh', h: 'timber.dk', i: 'timber.face', j: 'timber.lt', l: 'timber.sh' },
  px: [
    '.KKKKKKKK.......',
    'KefffffdgKK.....',
    'KfdggggaafgK....',
    'KdcbKKdddcjiK...',
    '.KKKb.KKKjiiiK..',
    '....Kb...KiihfK.',
    '.....Kb...KlfcK.',
    '......Kb...KdafK',
    '.......Kb..KdadK',
    '........Kb.KdfgK',
    '.........Kb.KfgK',
    '..........KbKfgK',
    '...........KbfgK',
    '...........KfdgK',
    '...........KdgcK',
    '............KKK.',
  ],
});

// ---- arrows ----

// An arrow with a knapped flint head, a wooden shaft and pale fletching.
icon('arrow', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'salt', b: 'clay.face', c: 'clay.sh', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '...........KK...',
    '..........KllK..',
    '.........KlfsK..',
    '........KLssK...',
    '.......KLSKK....',
    '......KLSK......',
    '....KKLSK.......',
    '...KaLSK........',
    '..KaLScK........',
    '.KaLScK.........',
    '.KbScK..........',
    '.KSKK...........',
    '..K.............',
    '................',
    '................',
  ],
});

// A barbed arrow: a forged iron head with two barbs swept back along the shaft.
icon('barbed_arrow', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'salt', b: 'clay.face', c: 'clay.sh', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '.............K..',
    '...........KKhK.',
    '........K.KllfK.',
    '.......KlKlfsK..',
    '.......KlffsK...',
    '.......KKSsKsK..',
    '......KLSKKsK...',
    '....KKLSK..K....',
    '...KaLSK........',
    '..KaLScK........',
    '.KaLScK.........',
    '.KbScK..........',
    '.KSKK...........',
    '..K.............',
    '................',
    '................',
  ],
});

// An arrow with a cinder head that came off the anvil holding the heat of the deep: a heavy chisel head as broad as the
// fletching, its square front edge still glowing dull, on a socket where it meets the shaft.
icon('ember_arrow', {
  pal: { K: 'root.0', a: 'cinder.face', b: 'cinder.lt', c: 'cinder.sh', d: 'clay.face', e: 'clay.sh', f: 'ember', g: 'ember.lt', h: 'salt', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KbgfK..',
    '........KbbafK..',
    '........KbaaK...',
    '.......KicKK....',
    '......KijK......',
    '....KKijK.......',
    '...KhijK........',
    '..KhijeK........',
    '.KhijeeK........',
    '.KdjeeK.........',
    '.KjjKK..........',
    '..KK............',
    '................',
    '................',
  ],
});

// An arrow with an umbrite head of hollow metal, a curved blade like a crescent, dark fletching.
icon('void_arrow', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', a: 'umbra.lt', b: 'umbra.sh', c: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '............KK..',
    '...........KllK.',
    '.........KKKKflK',
    '........KlllKfsK',
    '.........KfpfsK.',
    '.......KKSppsK..',
    '......KLSKssK...',
    '....KKLSK.KK....',
    '...KaLSK........',
    '..KaLScK........',
    '.KaLScK.........',
    '.KbScK..........',
    '.KSKK...........',
    '..K.............',
    '................',
    '................',
  ],
});

// An arrow with a prism head: a long point of the metal with crystal grown through it standing out as spurs.
icon('prism_arrow', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', a: 'salt', b: 'snow.lt', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '..............K.',
    '.............KcK',
    '...........KKceK',
    '..........KllfK.',
    '.......K.KlfsKcK',
    '......KcKlfsKceK',
    '......KelfsK.KK.',
    '......KLSKK.....',
    '....KKLSK.......',
    '...KaLSK........',
    '..KaLScK........',
    '.KaLScK.........',
    '.KbScK..........',
    '.KSKK...........',
    '..K.............',
    '................',
  ],
});

// ---- staves ----

// An iron staff: a stave of oak cut with lines from grip to head, a forged iron cup for a seat and the crystal
// set upright in it.
// The haft dressed oak, its butt capped with an iron ferrule.
icon('iron_staff', {
  pal: { K: 'root.0', a: 'arm', b: 'arm.dk', c: 'arm.lt', d: 'iron.dk', e: 'iron.face', f: 'iron.lt', g: 'iron.sh', h: 'timber.dk', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '............K...',
    '...........KcK..',
    '..........KcabK.',
    '.........KfcabgK',
    '.........KfeegK.',
    '.........KgdgK..',
    '........KijKK...',
    '.......KihK.....',
    '......KijK......',
    '.....KijK.......',
    '....KijK........',
    '...KijK.........',
    '..KijK..........',
    '.KegK...........',
    'KfgK............',
    '.KK.............',
  ],
});

// A lumenite staff: the seat a cleaved flat of the gem in a bound fork, the crystal laid against it.
// The haft pale heartwood, a cleaved gem set in its butt.
icon('lumenite_staff', {
  pal: { K: 'root.0', a: 'arm', b: 'arm.dk', c: 'arm.lt', d: 'clay.lt', e: 'clay.sh', f: 'lumen.face', g: 'lumen.hi', h: 'lumen.lt', i: 'lumen.sh', j: 'timber.dk', l: 'timber.lt', m: 'timber.sh' },
  px: [
    '...........KK...',
    '..........KggK..',
    '.........KghcK..',
    '.........KhfcaK.',
    '........KdefabK.',
    '........KedffK..',
    '........KlmKK...',
    '.......KdjK.....',
    '......KdeK......',
    '.....KdeK.......',
    '....KdeK........',
    '...KdeK.........',
    '..KdeK..........',
    '.KdeK...........',
    'KhiK............',
    '.KK.............',
  ],
});

// A cinder staff, heavy: a thick dark seat like a fist closed round the crystal, a hot rim on its knuckles.
// The haft charred in the forge, a heavy knob of the metal at its butt.
icon('cinder_staff', {
  pal: { K: 'root.0', a: 'arm', b: 'arm.dk', c: 'arm.lt', d: 'cinder.dk', e: 'cinder.lt', f: 'cinder.sh', g: 'ink', h: 'ink.faded', i: 'timber.dk' },
  px: [
    '................',
    '...........KK...',
    '.........KKcaK..',
    '........KecabeK.',
    '........KfcabfK.',
    '........KfdddfK.',
    '........KKddfK..',
    '.......KhiKKK...',
    '......KhgK......',
    '.....KhgK.......',
    '....KhgK........',
    '...KhgK.........',
    '..KhgK..........',
    '.KfgK...........',
    'KedK............',
    '.KK.............',
  ],
});

// An umbrite staff: the seat a hook of hollow metal curled over the top of the crystal.
icon('umbrite_staff', {
  pal: { D: 'gloom.dk', K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '..........KKK...',
    '.........KlllK..',
    '........KlppplK.',
    '........Kl...plK',
    '........Kx...psK',
    '.......Kxyz..psK',
    '.......Kyz..psK.',
    '.......KfsssKK..',
    '.......KLDKK....',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '..KK............',
  ],
});

// A noctrium staff, thin and hard: a long stave, the seat three narrow prongs holding the crystal high.
icon('noctrium_staff', {
  pal: { D: 'gloom.dk', K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'noct.face', l: 'noct.lt', s: 'noct.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '...........K....',
    '.........KKlK...',
    '........KlKlxKK.',
    '........KlxxyKlK',
    '.........KxyzlK.',
    '.........KfzsfK.',
    '........KlfsKK..',
    '........KlsK....',
    '.......KLDK.....',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '..KK............',
  ],
});

// An aether staff, light and long: the seat an open ring of the metal with the crystal hung in its middle.
icon('aether_staff', {
  pal: { D: 'snow.dk', K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '..........KKK...',
    '.........KlllK..',
    '........Kl.x.lK.',
    '.......Kl.xyz.fK',
    '.......Kl..z..fK',
    '.......Kl.....sK',
    '........Kf...sK.',
    '........KLsssK..',
    '.......KLDKKK...',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '..KK............',
  ],
});

// A prism staff: the crystal is the prism's own, grown up out of the metal seat in three spires.
icon('prism_staff', {
  pal: { D: 'snow.dk', K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '..........K.....',
    '.........KcK.K..',
    '........KceKKcK.',
    '........KceKceK.',
    '.........KceceK.',
    '.........KllfsK.',
    '.........KlfsK..',
    '........KLSKK...',
    '.......KLDK.....',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '..KK............',
  ],
});

// An eclipse staff: a violet seat forked like two horns round the crystal, a vein of lees down the stave.
icon('eclipse_staff', {
  pal: { K: 'root.0', L: 'root.4', S: 'root.3', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '.........K...K..',
    '........KlK.KlK.',
    '........KlfKlfK.',
    '........KlxyzsK.',
    '.........KyzsK..',
    '.........KcfsK..',
    '........KLcKK...',
    '.......KLcK.....',
    '......KLSK......',
    '.....KcSK.......',
    '....KLSK........',
    '...KLcK.........',
    '..KLSK..........',
    '.KcSK...........',
    '.KSK............',
    '..K.............',
  ],
});

// The Cairn's staff: a stave of dressed stone, its cut lines holding a hot light, a square stone seat with the
// light in it for a crystal.
icon('cairn_staff', {
  pal: { K: 'root.0', c: 'ember.hi', e: 'ember.lt', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '..........KKKK..',
    '.........KllllK.',
    '.........KlcefK.',
    '.........KleefK.',
    '.........KffssK.',
    '........KlcKKK..',
    '.......KlfK.....',
    '......KlcK......',
    '.....KlfK.......',
    '....KlcK........',
    '...KlfK.........',
    '..KlcK..........',
    '.KlfK...........',
    '.KsK............',
    '..K.............',
  ],
});

// ---- totems ----

// An iron totem: two plain carved bones crossed over a forged iron billet, square, with the smith's stamp.
icon('iron_totem', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'iron.dk', e: 'iron.face', f: 'iron.hi', g: 'iron.lt', h: 'iron.sh' },
  px: [
    'bbK..........Kbb',
    'babK........Kbac',
    'KKbbK......KbcKK',
    '..KbbK....KbcK..',
    '...KbaK..KbcK...',
    '....KKKKKKKK....',
    '.....KfgggeK....',
    '.....KgedeeK....',
    '.....KgeedeK....',
    '....KKehhhdK....',
    '...KbKKKKKKKK...',
    '..KbcK....KbbK..',
    '.KbcK......KbbK.',
    'KbcK........KbbK',
    'baK..........Kbb',
    'bcK..........Kbc',
  ],
});

// A lumenite totem: the bones notched, lashed together at the foot and spread into a fork, a billet cleaved
// // from the gem sat in it.
icon('lumenite_totem', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', e: 'lumen.face', f: 'lumen.hi', g: 'lumen.lt', h: 'lumen.sh' },
  px: [
    'KccK........KccK',
    'KcbK........KcbK',
    'KcbK........KcbK',
    'KcccK..KK..KccdK',
    '.KcbK.KfgK.KcbK.',
    '.KcdKKfggeKKcbK.',
    '.KbacKggehKacdK.',
    '..KcbKgeehKcbK..',
    '..KcdKeehhKcdK..',
    '...KacKehKacK...',
    '...KcccKKccdK...',
    '....KcdKKcbK....',
    '....KchKKhcK....',
    '....KbhhhhbK....',
    '.....KcbcbK.....',
    '......KKKK......',
  ],
});

// A cinder totem: the bones crossed flat and charred at their ends, a heavy lump of the dark metal on them,
// // still hot at its lip.
icon('cinder_totem', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.lt', c: 'cinder.pit', d: 'cinder.sh', e: 'clay.face', f: 'clay.lt', g: 'clay.sh', h: 'ember.hi', i: 'ember.lt', j: 'timber.dk' },
  px: [
    '................',
    '................',
    '................',
    'KK............KK',
    'jjKK.KKKK...KKjj',
    'jjfeKbhiiK.Kffjj',
    'KjeKbdddaaKffgjK',
    '.KKKddaaaacKeKK.',
    '...KdaaaccKKK...',
    '.KKfKaaccKfffKK.',
    'KjffeKKKKKfeffjK',
    'jjfgK.....KKfgjj',
    'jjKK........KKjj',
    'KK............KK',
    '................',
    '................',
  ],
});

// An umbrite totem: the bones upright side by side, a short tube of hollow metal lashed between them, its
// // dark bore facing out.
icon('umbrite_totem', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'timber.sh', e: 'umbra.dk', f: 'umbra.face', g: 'umbra.hi', h: 'umbra.lt', i: 'umbra.pit', j: 'umbra.sh' },
  px: [
    'KbbK........KbbK',
    'KbbbK......KbbcK',
    '.KbaK......KbaK.',
    '.KbcKKKKKKKKbcK.',
    '.KddddddddddddK.',
    '.KbbKKKKKKKKbbK.',
    '.KbaKghhfjKKbaK.',
    '.KbaKhiiijKKbaK.',
    '.KbaKfiiieKKbaK.',
    '.KbaKfjjeeKKbaK.',
    '.KbcKKKKKKKKbcK.',
    '.KddddddddddddK.',
    '.KbbKKKKKKKKbbK.',
    '.KbaK......KbaK.',
    'KbbcK......KbbbK',
    'KbcK........KbcK',
  ],
});

// A noctrium totem: thin bones leaning together like a tent, a long spike of the hard metal driven down
// // through where they meet.
icon('noctrium_totem', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'noct.dk', e: 'noct.face', f: 'noct.hi', g: 'noct.lt', h: 'noct.sh' },
  px: [
    '................',
    '.....KKKKK......',
    '.....KfgehK.....',
    '.....KKeKK......',
    '......KgKbK.....',
    '.....KKeKbbK....',
    '....KbKeKbaK....',
    '....KbKeKbaK....',
    '...KbaKhKKbbK...',
    '...KbcKhKKbaK...',
    '..KbaKKdKKbbbK..',
    '..KbcK.K..KbaK..',
    '.KbaK......KbbK.',
    '.KbaK......KbaK.',
    'KbbcK......KbbbK',
    'KbcK........KbcK',
  ],
});

// An aether totem: thin bones in a narrow cross threaded through an open ring of the light metal.
icon('aether_totem', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', e: 'aether.sh', f: 'clay.face', g: 'clay.lt', h: 'clay.sh' },
  px: [
    '...KggK..KggK...',
    '...KgggKKgghK...',
    '....KgfKKgfK....',
    '....KgffgghK....',
    '.....KKKKfK.....',
    '.....KcddK......',
    '....KdKKKbK.....',
    '....KdKgKeK.....',
    '....KbKKKeK.....',
    '.....KeeaKK.....',
    '....KgKKKggK....',
    '....KggKKgfK....',
    '...KgghKKgggK...',
    '...KgfK..KgfK...',
    '..KgghK..KgggK..',
    '..KghK....KghK..',
  ],
});

// A prism totem: the bones crossed low as a stand, a billet of the metal set on them with crystal standing
// // up out of it.
icon('prism_totem', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'prism.dk', e: 'prism.face', f: 'prism.lt', g: 'prism.sh', h: 'snow.face', i: 'snow.hi', j: 'snow.lt' },
  px: [
    '................',
    '................',
    '......K.........',
    '.....KiK........',
    '.....KihK.K.....',
    '....KijhKKiK....',
    '....KijhhKhK....',
    '....KKffffKK....',
    '....KfeeeegK....',
    'KKK.KfegggdK.KKK',
    'bbbKKKKKKKKKKbbb',
    'babbbbaKKbbbbbac',
    'KKbaacbbbbaaacKK',
    'KKbbbbbaacbbbbKK',
    'bbbaaacKKbaaabbb',
    'bacKKKK..KKKKbac',
  ],
});

// An eclipse totem: the bones notched and set in an upright cross, a violet billet split by a vein of lees
// // on the crossing.
icon('eclipse_totem', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', e: 'eclipse.dk', f: 'eclipse.face', g: 'eclipse.hi', h: 'eclipse.lt', i: 'eclipse.sh', j: 'violet.lt' },
  px: [
    '......KccK......',
    '......KcbK......',
    '......KacK......',
    '......KcdK......',
    '.......KK.......',
    '......KhgK......',
    'KKKK.KhfjfK.KKKK',
    'ccacKhffjfiKcccc',
    'cbcdKfijfieKbacd',
    'KKKK.KfjieK.KKKK',
    '......KjeK......',
    '.......KK.......',
    '......KcbK......',
    '......KcaK......',
    '......KccK......',
    '......KcdK......',
  ],
});

// The Cairn's lamp: the two bones crossed over the top, a little lantern of dressed stone hung below where
// // they cross, the hot light in its window.
icon('cairn_totem', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'ember', e: 'ember.lt', f: 'stone.dk', g: 'stone.face', h: 'stone.lt', i: 'stone.sh', j: 'timber.dk' },
  px: [
    'bbK..........Kbb',
    'bbbKK......KKbbc',
    'KbbbbKK..KKbbbcK',
    '.KbabbbKKbbbacK.',
    '..KKbaaabbacKK..',
    '....KKbKbcKK....',
    '..KKbaKhKbbbKK..',
    '.KbbaKhhgiKbbbK.',
    'KbbacKKiiKKbabbK',
    'KbcKKhgggiKKKbcK',
    '.KK.KgKjeKiK.KK.',
    '....KgKedKiK....',
    '....KhKKKKfK....',
    '....KgiiiffK....',
    '.....KKKKKK.....',
    '................',
  ],
});

// ---- melee armour, helm ----

// An iron helm: a forged dome riveted along its brow band, a T-shaped sight, cheek guards stepping down
// at each side with the neck open between them.
icon('iron_melee_0', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.pit', f: 'iron.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KcdddffffK...',
    '..KdbbbbbbbbfK..',
    '.KdbbbbbbbbbbfK.',
    '.KdcbbbcfbbbffK.',
    '.KdbbbbbbbbbbfK.',
    '.KdbeeeeeeeebfK.',
    '.KdbbbbeebbbbfK.',
    '.KdbbbbeebbbbfK.',
    '..KdbbbeebbbfK..',
    '..KdbbKKKKbbfK..',
    '..KdbfK..KabfK..',
    '...KfK....KaK...',
    '....K......K....',
    '................',
  ],
});

// A lumenite helm: cleaved from the gem in flat planes, its top cut square, a ridge down the middle
// where the lit plane meets the shaded one, a thin sight, the planes closing to a point at the chin.
icon('lumenite_melee_0', {
  pal: { K: 'root.0', a: 'lumen.face', b: 'lumen.hi', c: 'lumen.lt', d: 'lumen.pit', e: 'lumen.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KcccceeeeK...',
    '..KbcccceeeeeK..',
    '.KbccccceeeeeeK.',
    '.KccccaaaaeeeeK.',
    '.KccddddddddeeK.',
    '.KcccaaaaaaeeeK.',
    '..KccaaaaaaeeK..',
    '...KccaaaaeeK...',
    '....KcaaaaeK....',
    '.....KcaaeK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
});

// A cinder helm: low and heavy, a thick brow jutting over a sight sunk in its shadow, a broad face plate,
// its bottom lip still hot.
icon('cinder_melee_0', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.hi', d: 'cinder.lt', e: 'cinder.pit', f: 'cinder.sh', g: 'ember.lt' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '.....KddffK.....',
    '....KdbbbbfK....',
    '...KdbbbbbbfK...',
    '..KdbbbbbbbbfK..',
    '.KcdddddffffffK.',
    '.KaeeeeeeeeeeaK.',
    '..KdbbebbebbfK..',
    '..KdbbbbbbbbfK..',
    '..KdbbbbbbbbfK..',
    '...KggggggggK...',
    '....KKKKKKKK....',
    '................',
    '................',
  ],
});

// An umbrite helm: a round dome of the hollow metal with a sight across it, its cheek pieces curling
// outward into tubes that show their hollow.
icon('umbrite_melee_0', {
  pal: { K: 'root.0', a: 'umbra.face', b: 'umbra.lt', c: 'umbra.pit', d: 'umbra.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KbbbdddK....',
    '...KbaaaaaadK...',
    '..KbaaaaaaaadK..',
    '..KbaaaaaaaadK..',
    '..KbccccccccdK..',
    '..KbaaaaaaaadK..',
    '.KbaaaaaaaaaadK.',
    'KbcbaaaaaaaadcdK',
    'KbcKbaaaaaadKcdK',
    '.KbKKbaaaadKKdK.',
    '..K..KbaadK..K..',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A noctrium helm: narrow and hard, drawn up into a tall pointed crown and down to a point at the chin,
// a thin sight across it.
icon('noctrium_melee_0', {
  pal: { K: 'root.0', a: 'noct.face', b: 'noct.lt', c: 'noct.pit', d: 'noct.sh' },
  px: [
    '......KbdK......',
    '......KbdK......',
    '.....KbaadK.....',
    '.....KbaadK.....',
    '....KbaaaadK....',
    '...KbaaaaaadK...',
    '...KbaaaaaadK...',
    '..KbaccccccadK..',
    '..KbaaaaaaaadK..',
    '..KbaaaaaaaadK..',
    '...KbaaaaaadK...',
    '...KbaaaaaadK...',
    '....KbaaaadK....',
    '.....KbaadK.....',
    '......KKKK......',
    '................',
  ],
});

// An aether helm: light and long, open work: a crest of thin fins standing apart over the crown, slots
// cut down each cheek, its lower edge left as bars.
icon('aether_melee_0', {
  pal: { K: 'root.0', a: 'aether.face', b: 'aether.lt', c: 'aether.pit', d: 'aether.sh' },
  px: [
    '....KbKbdKdK....',
    '...KbKbKKdKdK...',
    '...KbKbaadKdK...',
    '..KbbbaaaadddK..',
    '.KbaaaaaaaaaadK.',
    '.KbaaaaaaaaaadK.',
    '.KbaccccccccadK.',
    '.KbaaaaaaaaaadK.',
    '.KbKaaaaaaaaKdK.',
    '.KbKaaaaaaaaKdK.',
    '.KbKaaaaaaaaKdK.',
    '..KbaKaKKaKadK..',
    '...KK.K..K.KK...',
    '................',
    '................',
    '................',
  ],
});

// A prism helm: crystal grown up through the crown in three spires and through each cheek, the metal
// closed round it.
icon('prism_melee_0', {
  pal: { K: 'root.0', a: 'prism.face', b: 'prism.hi', c: 'prism.lt', d: 'prism.pit', e: 'prism.sh' },
  px: [
    '...K..KbbK..K...',
    '..KbK.KbbK.KbK..',
    '.KbcKKccceKKcbK.',
    '.KccccaaaaeeecK.',
    '.KcaaaaaaaaaaeK.',
    '.KcaaaaaaaaaaeK.',
    '.KcaddddddddaeK.',
    '.KcaaaaaaaaaaeK.',
    '.KcaabaaaabaaeK.',
    '.KcacaaaaaacaeK.',
    '..KcaaaaaaaaeK..',
    '...KcaaaaaaeK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// An eclipse helm: violet metal veined with the lees down its middle and over the brow, flaring wide
// at its foot.
icon('eclipse_melee_0', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.lt', d: 'eclipse.pit', e: 'eclipse.sh', f: 'violet.lt' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KccceeeK....',
    '...KcbbbbbbeK...',
    '..KcbfbbbbfbeK..',
    '..KcbfbbbbfbeK..',
    '..KcbddddddbeK..',
    '.KcbbfbbbbfbbeK.',
    '.KcbbbfbbfbbbeK.',
    'KcbbbbfbbfbbbbeK',
    'KcbbbbbffbbbbbeK',
    'KceeeeeeaaaaaaeK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// ---- melee armour, chest ----

// Iron a breastplate with its two shoulder plates: forged plain and riveted.
icon('iron_melee_1', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KlfKK.KK.KKlfK.',
    'KlfflfKlfKllfffK',
    'KldffllffllffdfK',
    'KlffslfffflsfffK',
    '.KfdKlfffffKfdK.',
    '..KKlfffffffKK..',
    '...KlfffffffK...',
    '...KlfdssdffK...',
    '...KlfffffffK...',
    '...KlfffffffK...',
    '....KffssfdK....',
    '.....KfssdK.....',
    '......KKKK......',
    '................',
  ],
});

// Lumenite a breastplate with its two shoulder plates: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_melee_1', {
  pal: { K: 'root.0', d: 'lumen.dk', f: 'lumen.face', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '...K........K...',
    '..KlKK....KKlK..',
    '.KlflfKKKKllfsK.',
    'KlfffllffllffffK',
    '.KlfslfffflsfsK.',
    '..KsKlfffffKsK..',
    '...KKlffffsKK...',
    '...KlfffffffK...',
    '...KlffssfffK...',
    '...KlfffffffK...',
    '....KlffffsK....',
    '.....KlsssK.....',
    '......KfdK......',
    '.......KK.......',
    '................',
  ],
});

// Cinder a breastplate with its two shoulder plates: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_melee_1', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KlsKK.KK.KKlsK.',
    'KlssfsKlsKlfsssK',
    'KlsssffssffssssK',
    'KlssdfssssfdsssK',
    '.KspKlsssssKspK.',
    '..KKlsssssssKK..',
    '...KlsssssssK...',
    '...KlssddsssK...',
    '...KlsssssssK...',
    '...KlsssssssK...',
    '....KssddspK....',
    '.....KsddpK.....',
    '.....KlddfK.....',
    '......KKKK......',
  ],
});

// Umbrite a breastplate with its two shoulder plates: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_melee_1', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KlfKK.KK.KKlfK.',
    'KlfflfKlfKllfffK',
    'KlfffllffllffffK',
    'KlffslfffflsfffK',
    '.KKKKlfffffKKKK.',
    '.....KlffsK.....',
    '....KKlffsKK....',
    '...KlfpsspffK...',
    '...KlfpffpffK...',
    '...KlfffffffK...',
    '....KffssfdK....',
    '.....KfssdK.....',
    '......KKKK......',
    '................',
  ],
});

// Noctrium a breastplate with its two shoulder plates: drawn thin and hard, a long point above.
icon('noctrium_melee_1', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '..K..........K..',
    '.KhK........KhK.',
    '.KlfKK.KK.KKlfK.',
    '.KlflfKlfKllfsK.',
    '.KlffllffllffsK.',
    '.KlfslfffflsfsK.',
    '..KsKlfffffKsK..',
    '...KKlffffsKK...',
    '....KlffffsK....',
    '....KlfssfsK....',
    '....KlffffsK....',
    '....KlffffsK....',
    '....KffssfdK....',
    '.....KfssdK.....',
    '.....KsKKsK.....',
    '......K..K......',
  ],
});

// Aether a breastplate with its two shoulder plates: light, with windows cut through it.
icon('aether_melee_1', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KlfKK.KK.KKlfK.',
    'KlfflfKlfKllfffK',
    'KlfffllffllffffK',
    'KlffslfffflsfffK',
    '.KfdKl.ls.lKfdK.',
    '..KKlfffffffKK..',
    '...KlfffffffK...',
    '...KlffssfffK...',
    '...Kls.ls.lfK...',
    '....KlffffsK....',
    '.....KlsssK.....',
    '......KfdK......',
    '.......KK.......',
    '................',
  ],
});

// Prism a breastplate with its two shoulder plates: with crystal grown up through it.
icon('prism_melee_1', {
  pal: { K: 'root.0', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '....K......K....',
    '..KKcK....KcKK..',
    '.KlceK.KK.KecfK.',
    'KlfflfKlfKllfffK',
    'KleffllffllffefK',
    'KlffslfffflsfffK',
    '.KfdKlfffffKfdK.',
    '..KKlfffffffKK..',
    '...KlfffffffK...',
    '...KlffssfffK...',
    '...KlfffffffK...',
    '...KlfffffffK...',
    '....KffssfdK....',
    '.....KfssdK.....',
    '......KKKK......',
    '................',
  ],
});

// Eclipse a breastplate with its two shoulder plates: violet, a vein of lees through it, its foot flared.
icon('eclipse_melee_1', {
  pal: { K: 'root.0', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KlfKK.KK.KKlfK.',
    'KlfflfKlfKllfffK',
    'KlfffllffllffffK',
    'KlffslfffflsfffK',
    '.KfdKlfffffKfdK.',
    '..KKlfffffffKK..',
    '...KlcffffcfK...',
    '...KlfcsscffK...',
    '...KlfcffcffK...',
    '...KlfffffffK...',
    '....KlfssfsK....',
    '....KfssssdK....',
    '....KsKKKKsK....',
    '.....K....K.....',
  ],
});

// ---- melee armour, legs ----

// Iron plate legs with a girdle and knee cops: forged plain and riveted.
icon('iron_melee_2', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KhhhhhhhhhhgggfK',
    'KdcdbbbbbbbeecaK',
    'KdddbbbeebbeeeaK',
    'KdddbbeKKebeeeaK',
    'KdddbeK..KdeeeaK',
    'KcccdbK..KcbbbeK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdcdbeK..KdeecaK',
    'ddddbeK..Kdeeeea',
    'eeeeeeK..Keaaaaa',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// Lumenite plate legs with a girdle and knee cops: cleaved, its corners cut to facets, a ridge down the middle
// // where it split.
icon('lumenite_melee_2', {
  pal: { K: 'root.0', a: 'lumen.dk', b: 'lumen.face', c: 'lumen.hi', d: 'lumen.lt', e: 'lumen.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KhhhhhhhhhggfK.',
    'KdddbbbddbbeeeaK',
    'KdddbbebbebeeeaK',
    'KdddbeKKKKdeeeaK',
    'KdddbeK..KdeeeaK',
    'KcccdbK..KcbbbeK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KeeeeaK',
    'eeeeeK....Kaaaaa',
    'KKKKK......KKKKK',
    '................',
  ],
});

// Cinder plate legs with a girdle and knee cops: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_melee_2', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh', e: 'ember.lt', f: 'timber.dk', g: 'timber.face', h: 'timber.lt' },
  px: [
    '................',
    'KKKKKKKKKKKKKKKK',
    'hhhhhhhhhhhggggf',
    'bbbbdddddddaaaaa',
    'bbbbdddeeddaaaaa',
    'bbbbddeKKedaaaaa',
    'abbbdaK..Kbaaaaa',
    'KcccbdK..KcdddaK',
    'bbbbdaK..Kbaaaaa',
    'bbbbdaK..Kbaaaaa',
    'bbbbdaK..Kbaaaaa',
    'bbbbdaK..Kbaaaaa',
    'bbbbdaK..Kbaaaaa',
    'eeeeeeK..Keeeeee',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// Umbrite plate legs with a girdle and knee cops: hollow metal, its top curled out into hooks, a dark groove down
// // its middle.
icon('umbrite_melee_2', {
  pal: { K: 'root.0', a: 'timber.face', b: 'timber.lt', c: 'umbra.dk', d: 'umbra.face', e: 'umbra.hi', f: 'umbra.lt', g: 'umbra.sh' },
  px: [
    'K..............K',
    'gKKKKKKKKKKKKKKc',
    'gbbbbbbbbbbaaaac',
    'KfffdddccddgggcK',
    'KfffdddccddgggcK',
    'KfffddgKKgdgggcK',
    'KfffdgK..KfgggcK',
    'KeeefdK..KedddgK',
    'KfffdgK..KfgggcK',
    'KfffdgK..KfgggcK',
    'KfffdgK..KfgggcK',
    'KfffdgK..KfgggcK',
    'ffffdgK..Kfggggc',
    'ggggggK..Kgccccc',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// Noctrium plate legs with a girdle and knee cops: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_melee_2', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.hi', d: 'noct.lt', e: 'noct.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KhhhhhhhhhggfK.',
    '.KddbbbbbbbeeaK.',
    '.KddbbbeebbeeaK.',
    '.KddbbeKKebeeaK.',
    '.KddbeK..KdeeaK.',
    '.KccdbK..KcbbeK.',
    '.KddbeK..KdeeaK.',
    '.KddbeK..KdeeaK.',
    '.KddbeK..KdeeaK.',
    '.KddbeK..KdeeaK.',
    'KdddbeK..KdeeeaK',
    'KeddbeK..KeeeeaK',
    '.KeeeK....KaaaK.',
    '..KKK......KKK..',
  ],
});

// Aether plate legs with a girdle and knee cops: light, with windows cut through it, their rims dark.
icon('aether_melee_2', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', e: 'aether.sh', f: 'timber.dk', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KghhhggggggffffK',
    'KeKKKdbbbbeKKKaK',
    'KeKKKdbeebeKKKaK',
    'KddddbeKKebbbbaK',
    'KdddbeK..KdeeeaK',
    'KcccdbK..KcbbbeK',
    'KdeeeeK..KdaaaaK',
    'KeKKKeK..KeKKKaK',
    'KeKKKeK..KeKKKaK',
    'KddddeK..KdbbbaK',
    'ddddbeK..Kdeeeea',
    'eeeeeeK..Keaaaaa',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// Prism plate legs with a girdle and knee cops: with crystal grown up through it.
icon('prism_melee_2', {
  pal: { K: 'root.0', a: 'prism.dk', b: 'prism.face', c: 'prism.hi', d: 'prism.lt', e: 'prism.sh', f: 'snow.hi', g: 'snow.lt', h: 'timber.face', i: 'timber.lt' },
  px: [
    'KfK..KfKKgK..KgK',
    'KfKKKKfKKgKKKKgK',
    'KfiiiifiigihhhgK',
    'KdddbbbbbbbeeeaK',
    'KdddbbbeebbeeeaK',
    'KdddbbeKKebeeeaK',
    'KdddbeK..KdeeeaK',
    'KcccdbK..KcbbbeK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'ddddbeK..Kdeeeea',
    'eeeeeeK..Keaaaaa',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// Eclipse plate legs with a girdle and knee cops: violet, a vein of lees down one side, its foot flared.
icon('eclipse_melee_2', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'violet.lt' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KhhhhhhhhhhgggfK',
    'KdddbbbbbbceeeaK',
    'KdddbbbeebbieeaK',
    'KdddbbeKKebieeaK',
    'KdddbeK..KdieeaK',
    'KcccdbK..KcbbbeK',
    'KdddbeK..KceeeaK',
    'KdddbeK..KceeeaK',
    'KdddbeK..KdieeaK',
    'KdddbeK..KdieeaK',
    'ddddbeK..Kdieeea',
    'eeeeeeK..Kcaaaaa',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// ---- ranged armour, hood ----

// Iron a hood of small plates over a leather collar: forged plain and riveted.
icon('iron_ranged_0', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.pit', f: 'iron.sh', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '.......KK.......',
    '......KdfK......',
    '.....KdccfK.....',
    '....KdbbbbfK....',
    '...KdbbffbbaK...',
    '..KdbbfaafbfaK..',
    '..KdcfaeeafcaK..',
    '.KddfaeeeeabfaK.',
    '.KddfeeeeeebfaK.',
    '.KddfeeeeeebfaK.',
    '.KddbfeeeedffaK.',
    '.KiihhiiiihjjgK.',
    'KdddbbbbbbbfffaK',
    'KdddbbbbbbbfffaK',
    'fffffffffffaaaaa',
    'KKKKKKKKKKKKKKKK',
  ],
});

// Lumenite a hood of small plates over a leather collar: cleaved, its corners cut to facets, a ridge down the
// // middle where it split.
icon('lumenite_ranged_0', {
  pal: { K: 'root.0', a: 'lumen.dk', b: 'lumen.face', c: 'lumen.hi', d: 'lumen.lt', e: 'lumen.pit', f: 'lumen.sh', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '........K.......',
    '.......KbK......',
    '......KcbK......',
    '.....KdddfK.....',
    '....KdbbbbfK....',
    '...KdbfaafbaK...',
    '..KdbfaeeaffaK..',
    '..KdfaeeeeabaK..',
    '.KddfeeeeeebfaK.',
    '.KddfeeeeeebfaK.',
    '.KddbfeeeedffaK.',
    '.KiihhiiiihjjgK.',
    '.KddbbbddbbffaK.',
    'KdddbbbddbbfffaK',
    'fffffffbbffaaaaa',
    'KKKKKKKKKKKKKKKK',
  ],
});

// Cinder a hood of small plates over a leather collar: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_ranged_0', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.pit', d: 'cinder.sh', e: 'ember.lt', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '......KKKK......',
    '.....KbbbaK.....',
    '....KbddddaK....',
    '...KbddddddaK...',
    '..KbdddaaddaaK..',
    '.KbbddaaaadaaaK.',
    '.KbbdaaccaaaaaK.',
    'KbbbaaccccadaaaK',
    'KbbbaccccccdaaaK',
    'KbbbaccccccdaaaK',
    'KbbbdaccccbaaaaK',
    'KhhhgghhhhgiiifK',
    'bbbbdddddddaaaaa',
    'bbbbdddddddaaaaa',
    'eeeeeeeeeeeeeeee',
    'KKKKKKKKKKKKKKKK',
  ],
});

// Umbrite a hood of small plates over a leather collar: hollow metal, its top curled out into hooks, a dark groove
// // down its middle.
icon('umbrite_ranged_0', {
  pal: { K: 'root.0', a: 'timber.dk', b: 'timber.face', c: 'timber.lt', d: 'timber.sh', e: 'umbra.dk', f: 'umbra.face', g: 'umbra.lt', h: 'umbra.pit', i: 'umbra.sh' },
  px: [
    '.....KiKKiK.....',
    '.....KgeeiK.....',
    '.....KgeeiK.....',
    '....KgfeefiK....',
    '...KgffeeffeK...',
    '..KgffieeifieK..',
    '..KgfiehheiieK..',
    '.KggiehhhhefieK.',
    '.KggihhhhhhfieK.',
    '.KggihhhhhhfieK.',
    '.KggfihhhhgiieK.',
    '.KccbbccccbddaK.',
    'KgggfffeeffiiieK',
    'KgggfffeeffiiieK',
    'iiiiiiieeiieeeee',
    'KKKKKKKKKKKKKKKK',
  ],
});

// Noctrium a hood of small plates over a leather collar: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_ranged_0', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.hi', d: 'noct.lt', e: 'noct.pit', f: 'noct.sh', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '......KcbK......',
    '......KdfK......',
    '.....KdbbfK.....',
    '....KdbbbbfK....',
    '....KdbffbfK....',
    '...KdbfaafbaK...',
    '...KdfaeeafaK...',
    '..KdfaeeeeabaK..',
    '..KdfeeeeeebaK..',
    '..KdfeeeeeebaK..',
    '..KdbfeeeedfaK..',
    '..KihhiiiihjgK..',
    '.KddbbbbbbbffaK.',
    '.KddbbbbbbbffaK.',
    'KffffffffffaaaaK',
    '.KKKKKKKKKKKKKK.',
  ],
});

// Aether a hood of small plates over a leather collar: light, with windows cut through it, their rims dark.
icon('aether_ranged_0', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.pit', e: 'aether.sh', f: 'timber.dk', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '.......KK.......',
    '......KceK......',
    '.....KcbbeK.....',
    '....KcbbbbeK....',
    '...KcbbeebbaK...',
    '..KcbbeaaebeaK..',
    '..KcbeaddaeeaK..',
    '.KcceaddddabeaK.',
    '.KcceddddddbeaK.',
    '.KcceddddddbeaK.',
    '.KccbeddddceeaK.',
    '.KghhhgggghfffK.',
    'KceKKKcbbeKKKbaK',
    'KceKKKcbbeKKKbaK',
    'eeeeeeeeeeeaaaaa',
    'KKKKKKKKKKKKKKKK',
  ],
});

// Prism a hood of small plates over a leather collar: with crystal grown up through it.
icon('prism_ranged_0', {
  pal: { K: 'root.0', a: 'prism.dk', b: 'prism.face', c: 'prism.lt', d: 'prism.pit', e: 'prism.sh', f: 'snow.hi', g: 'snow.lt', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '.....KfKKgK.....',
    '.....KfccgK.....',
    '.....KfbbgK.....',
    '....KcbbbbeK....',
    '...KcbbeebbaK...',
    '..KcbbeaaebeaK..',
    '..KcbeaddaeeaK..',
    '.KcceaddddabeaK.',
    '.KcceddddddbeaK.',
    'KfcceddddddbeegK',
    'KfccbeddddceeegK',
    'KfiihhiiiihjjjgK',
    'KfccbbbbbbbeeegK',
    'KcccbbbbbbbeeeaK',
    'eeeeeeeeeeeaaaaa',
    'KKKKKKKKKKKKKKKK',
  ],
});

// Eclipse a hood of small plates over a leather collar: violet, a vein of lees down one side, its foot flared.
icon('eclipse_ranged_0', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.pit', f: 'eclipse.sh', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh', l: 'violet.lt' },
  px: [
    '.......KK.......',
    '......KdfK......',
    '.....KdbbfK.....',
    '....KdbbbbcK....',
    '...KdbbffbblK...',
    '..KdbbfaafblaK..',
    '..KdbfaeeaflaK..',
    '.KddfaeeeeabfaK.',
    '.KddfeeeeeebfaK.',
    '.KddfeeeeeebfaK.',
    '.KddbfeeeedlfaK.',
    '.KiihhiiiihjjgK.',
    'KdddbbbbbbblffaK',
    'ddddbbbbbbcffffa',
    'ffffffffffcaaaaa',
    'KKKKKKKKKKKKKKKK',
  ],
});

// ---- ranged armour, jerkin ----

// Iron a jerkin of plates crossed by leather straps: forged plain and riveted.
icon('iron_ranged_1', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.sh', f: 'straw.lt', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KddeK....KbbaK.',
    'KdcdbeK..KdeecaK',
    'ddddbbjKKibeeeea',
    'deddbbhgfhbeeeaa',
    'eKddbbbhhbbeeaKa',
    'KKdcbbbhhbbecaKK',
    '.KddbbbhhbbeeaK.',
    '.KiihhhhhhhjjgK.',
    '.KddbbbbbbbeeaK.',
    '.KddbbbbbbbeeaK.',
    '.KedbbbbbbbeeaK.',
    '..KeeeeeeeeaaK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Lumenite a jerkin of plates crossed by leather straps: cleaved, its corners cut to facets, a ridge down the
// // middle where it split.
icon('lumenite_ranged_1', {
  pal: { K: 'root.0', a: 'lumen.dk', b: 'lumen.face', c: 'lumen.lt', d: 'lumen.sh', e: 'straw.lt', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '................',
    '...K........K...',
    '..KdK......KaK..',
    '.KccdK....KbdaK.',
    'KcccbdKKKKcdddaK',
    'cdccbbhfehbdddaa',
    'dKccbbbggbbddaKa',
    'KKccbbbggbbddaKK',
    '.KccbbbggbbddaK.',
    '.KhhgggggggiifK.',
    '.KccbbbccbbddaK.',
    '.KdcbbbccbbddaK.',
    '..KdbbbccbbdaK..',
    '...KdddbbddaK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// Cinder a jerkin of plates crossed by leather straps: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_ranged_1', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.sh', d: 'ember.lt', e: 'straw.lt', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '................',
    '.KKKK......KKKK.',
    'KbbbaK....KcccaK',
    'bbbbcaK..Kbaaaaa',
    'bbbbcciKKhcaaaaa',
    'babbccgfegcaaaaa',
    'dKbbcccggccaaaKd',
    'KbbbcccggccaaaaK',
    'KbbbcccggccaaaaK',
    'KhhhgggggggiiifK',
    'KbbbcccccccaaaaK',
    'KbbbcccccccaaaaK',
    'KdbbcccccccaaadK',
    '.KddddddddddddK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Umbrite a jerkin of plates crossed by leather straps: hollow metal, its top curled out into hooks, a dark groove
// // down its middle.
icon('umbrite_ranged_1', {
  pal: { K: 'root.0', a: 'straw.lt', b: 'timber.dk', c: 'timber.face', d: 'timber.lt', e: 'timber.sh', f: 'umbra.dk', g: 'umbra.face', h: 'umbra.lt', i: 'umbra.sh' },
  px: [
    'iK............Kf',
    'KiKKK......KKKfK',
    'KhhhiK....KgggfK',
    'KhhhgiK..KhiiifK',
    'hhhhggeKKdgiiiif',
    'hihhggcbacgiiiff',
    'iKhhgggccggiifKf',
    'KKhhgggccggiifKK',
    '.KhhgggccggiifK.',
    '.KddccccccceebK.',
    '.KhhgggffggiifK.',
    '.KhhgggffggiifK.',
    '.KihgggffggiifK.',
    '..KiiiiffiiffK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Noctrium a jerkin of plates crossed by leather straps: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_ranged_1', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.lt', d: 'noct.sh', e: 'straw.lt', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '.......KK.......',
    '...KK.KbbK.KK...',
    '..KcdK.KK.KbaK..',
    '.KccbdK..KcddaK.',
    'KcccbbiKKhbdddaK',
    'KdccbbgfegbdddaK',
    '.KdcbbbggbbddaK.',
    '..KcbbbggbbdaK..',
    '..KcbbbggbbdaK..',
    '..KhgggggggifK..',
    '..KcbbbbbbbdaK..',
    '..KcbbbbbbbdaK..',
    '..KdbbbbbbbdaK..',
    '...KdddddddaK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// Aether a jerkin of plates crossed by leather straps: light, with windows cut through it, their rims dark.
icon('aether_ranged_1', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'straw.lt', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KccdK....KbbaK.',
    'KcccbdK..KcdddaK',
    'cccdddiKKhdaadda',
    'cddKKKhfeiKKKbaa',
    'dKdKKKcggdKKKaKa',
    'KKccccbggbcbbaKK',
    '.KccbbbggbbddaK.',
    '.KhiiiggggifffK.',
    '.KdKKKcbbdKKKaK.',
    '.KdKKKcbbdKKKaK.',
    '.KdcccbbbbcbbaK.',
    '..KddddddddaaK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Prism a jerkin of plates crossed by leather straps: with crystal grown up through it.
icon('prism_ranged_1', {
  pal: { K: 'root.0', a: 'prism.dk', b: 'prism.face', c: 'prism.lt', d: 'prism.sh', e: 'snow.hi', f: 'snow.lt', g: 'straw.lt', h: 'timber.dk', i: 'timber.face', j: 'timber.lt', l: 'timber.sh' },
  px: [
    'KeK..........KfK',
    'KeKKK.K..K.KKKfK',
    'KeccdKeKKfKbbbfK',
    'KeccbceKKfcdddfK',
    'ccccbbeKKfbdddda',
    'cdccbbihgibdddaa',
    'dKccbbbiibbddaKa',
    'KKccbbbiibbddaKK',
    '.KccbbbiibbddaK.',
    '.KjjiiiiiiillhK.',
    '.KccbbbbbbbddaK.',
    '.KccbbbbbbbddaK.',
    '.KdcbbbbbbbddaK.',
    '..KddddddddaaK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Eclipse a jerkin of plates crossed by leather straps: violet, a vein of lees down one side, its foot flared.
icon('eclipse_ranged_1', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'straw.lt', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh', l: 'violet.lt' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KddeK....KbbaK.',
    'KdddbeK..KceeeaK',
    'ddddbbjKKibleeea',
    'deddbbhgfhbleeaa',
    'eKddbbbhhbbleaKa',
    'KKddbbbhhbceeaKK',
    '.KddbbbhhbceeaK.',
    '.KiihhhhhhhjjgK.',
    '.KddbbbbbbbleaK.',
    '.KddbbbbbbbleaK.',
    'KdddbbbbbbbleeaK',
    'KeeeeeeeeecaaaaK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// ---- ranged armour, rlegs ----

// Iron close leggings belted in leather: forged plain and riveted.
icon('iron_ranged_2', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KhhhhhhhhhhgggfK',
    'KdcdbbbbbbbeecaK',
    'KdddbbbeebbeeeaK',
    'KdddbbeKKebeeeaK',
    'KhhhgiK..KhiiifK',
    'KdcdbeK..KdeecaK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KhhhgiK..KhiiifK',
    'KdddbeK..KdeeeaK',
    'KdddbeK..KdeeeaK',
    'KiiiiiiKKiiffffK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Lumenite close leggings belted in leather: cleaved, its corners cut to facets, a ridge down the middle where it
// // split.
icon('lumenite_ranged_2', {
  pal: { K: 'root.0', a: 'lumen.dk', b: 'lumen.face', c: 'lumen.lt', d: 'lumen.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KgggggggggffeK.',
    'KcccbbbccbbdddaK',
    'KcccbbdbbdbdddaK',
    'KcccbdKKKKcdddaK',
    'KgggfhK..KghhheK',
    'KcccbdK..KcdddaK',
    'KcccbdK..KcdddaK',
    'KcccbdK..KcdddaK',
    'KgggfhK..KghhheK',
    'KcccbdK..KcdddaK',
    'KdccbdK..KcdddaK',
    '.KhhhhhKKhheeeK.',
    '..KKKKK..KKKKK..',
    '................',
  ],
});

// Cinder close leggings belted in leather: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_ranged_2', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.sh', d: 'ember.lt', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    'KKKKKKKKKKKKKKKK',
    'gggggggggggffffe',
    'bbbbcccccccaaaaa',
    'bbbbcccddccaaaaa',
    'bbbbccaKKacaaaaa',
    'ggggfhK..Kghhhhe',
    'bbbbcaK..Kbaaaaa',
    'bbbbcaK..Kbaaaaa',
    'bbbbcaK..Kbaaaaa',
    'ggggfhK..Kghhhhe',
    'bbbbcaK..Kbaaaaa',
    'bbbbcaK..Kbaaaaa',
    'dddddddKKddddddd',
    'KKKKKKK..KKKKKKK',
    '................',
  ],
});

// Umbrite close leggings belted in leather: hollow metal, its top curled out into hooks, a dark groove down its
// // middle.
icon('umbrite_ranged_2', {
  pal: { K: 'root.0', a: 'timber.dk', b: 'timber.face', c: 'timber.lt', d: 'timber.sh', e: 'umbra.dk', f: 'umbra.face', g: 'umbra.lt', h: 'umbra.sh' },
  px: [
    'K..............K',
    'hKKKKKKKKKKKKKKe',
    'hccccccccccbbbbe',
    'KgggfffeeffhhheK',
    'KgggfffeeffhhheK',
    'KgggffhKKhfhhheK',
    'KcccbdK..KcdddaK',
    'KgggfhK..KghhheK',
    'KgggfhK..KghhheK',
    'KgggfhK..KghhheK',
    'KcccbdK..KcdddaK',
    'KgggfhK..KghhheK',
    'KgggfhK..KghhheK',
    'KddddddKKddaaaaK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Noctrium close leggings belted in leather: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_ranged_2', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.lt', d: 'noct.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KgggggggggffeK.',
    '.KccbbbbbbbddaK.',
    '.KccbbbddbbddaK.',
    '.KccbbdKKdbddaK.',
    '.KggfhK..KghheK.',
    '.KccbdK..KcddaK.',
    '.KccbdK..KcddaK.',
    '.KccbdK..KcddaK.',
    '.KggfhK..KghheK.',
    '.KccbdK..KcddaK.',
    '.KccbdK..KcddaK.',
    '.KhgffhKKhfhheK.',
    '..KdddK..KdaaK..',
    '...KKK....KKK...',
  ],
});

// Aether close leggings belted in leather: light, with windows cut through it, their rims dark.
icon('aether_ranged_2', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KghhhggggggeeeeK',
    'KdKKKcbbbbdKKKaK',
    'KdKKKcbddbdKKKaK',
    'KccccbdKKdbbbbaK',
    'KghhhhK..KgeeeeK',
    'KdKKKdK..KdKKKaK',
    'KdKKKdK..KdKKKaK',
    'KccccdK..KcbbbaK',
    'KgggfhK..KghhheK',
    'KcccbdK..KcdddaK',
    'KcccbdK..KcdddaK',
    'KhhhhhhKKhheeeeK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Prism close leggings belted in leather: with crystal grown up through it.
icon('prism_ranged_2', {
  pal: { K: 'root.0', a: 'prism.dk', b: 'prism.face', c: 'prism.lt', d: 'prism.sh', e: 'snow.hi', f: 'snow.lt', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '.KeK.KeKKfK.KfK.',
    '.KeKKKeKKfKKKfK.',
    'KieiiieiifihhfgK',
    'KcccbbbbbbbdddaK',
    'KcccbbbddbbdddaK',
    'KcccbbdKKdbdddaK',
    'KiiihjK..KijjjgK',
    'KcccbdK..KcdddaK',
    'KcccbdK..KcdddaK',
    'KcccbdK..KcdddaK',
    'KiiihjK..KijjjgK',
    'KcccbdK..KcdddaK',
    'KcccbdK..KcdddaK',
    'KjjjjjjKKjjggggK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Eclipse close leggings belted in leather: violet, a vein of lees down one side, its foot flared.
icon('eclipse_ranged_2', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh', j: 'violet.lt' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KhhhhhhhhhhgggfK',
    'KdddbbbbbbceeeaK',
    'KdddbbbeebbjeeaK',
    'KdddbbeKKebjeeaK',
    'KhhhgiK..KhiiifK',
    'KdddbeK..KceeeaK',
    'KdddbeK..KceeeaK',
    'KdddbeK..KceeeaK',
    'KhhhgiK..KhiiifK',
    'KdddbeK..KdjeeaK',
    'ddddbeK..Kdjeeea',
    'iiiiiiiKKiifffff',
    'KKKKKKK..KKKKKKK',
    '................',
  ],
});

// ---- magic armour, circlet ----

// An iron circlet: a plain forged band with a low point at the brow, the heads of its rivets standing
// on its upper edge.
icon('iron_magic_0', {
  pal: { K: 'root.0', a: 'iron.face', b: 'iron.hi', c: 'iron.lt', d: 'iron.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '..K...KcaK...K..',
    '.KbKKKcaadKKKbK.',
    'KccccccaaaaaaaaK',
    'KcaaaaaaaaaaaadK',
    'KddddddddddddddK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A lumenite circlet: a gem cleaved to a tall lozenge stands at the brow, flat faces meeting at a ridge,
// in a band whose ends are cut off square on the slant.
icon('lumenite_magic_0', {
  pal: { K: 'root.0', a: 'iron.lt', b: 'iron.sh', c: 'lumen.face', d: 'lumen.hi', e: 'lumen.lt', f: 'lumen.sh' },
  px: [
    '................',
    '................',
    '.......KK.......',
    '......KdeK......',
    '.....KdeccK.....',
    '.....KeccfK.....',
    '..KKKKecffKKKK..',
    '.KaaaaaefbaaaaK.',
    'KaaaaaaabbbbbbbK',
    '.KbbbbbbbbbbbbK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A cinder circlet: a thick, squat band of the dark metal, three blunt studs along its top, the
// middle one broad over the brow, its lower lip still hot.
icon('cinder_magic_0', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '..KK..KKKK..KK..',
    '.KbbKKbbbbKKbdK.',
    'KbbbbbbddbbbbbdK',
    'KbdddddaadddddaK',
    '.KdddddddddddaK.',
    '.KccccccccccccK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An umbrite circlet: a tube of the hollow metal, its two ends curled up and over at the temples, a dark
// groove along it where it is hollow.
icon('umbrite_magic_0', {
  pal: { K: 'root.0', a: 'umbra.dk', b: 'umbra.face', c: 'umbra.lt', d: 'umbra.pit', e: 'umbra.sh' },
  px: [
    '................',
    '................',
    '................',
    '.KKK........KKK.',
    'KcceK......KcceK',
    'cKKeK..K..KcKKeK',
    'cKeeK.KcK.KcKeeK',
    'cbbbKKcbeKKcbbbK',
    'KbbbbbbbbbbbbbeK',
    'KcddddddddddddaK',
    '.KeeeeeeeeeeeeK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A noctrium circlet: a band drawn thin and hard, one long needle rising at the brow and a short one at
// each side.
icon('noctrium_magic_0', {
  pal: { K: 'root.0', a: 'noct.face', b: 'noct.lt', c: 'noct.sh' },
  px: [
    '................',
    '.......K........',
    '......KbK.......',
    '......KbK.......',
    '......KbcK......',
    '...K..KbcK..K...',
    '..KbK.KbcK.KbK..',
    '.KKbcKKbcKKbcKK.',
    'KbbbbbbbaaaaaacK',
    'KccccccccccccccK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An aether circlet: open work, its band a row of windows between thin bars, swept up at each temple
// into a wing.
icon('aether_magic_0', {
  pal: { K: 'root.0', a: 'aether.face', b: 'aether.hi', c: 'aether.lt', d: 'aether.sh' },
  px: [
    '................',
    '................',
    '................',
    'K..............K',
    'cK............Kd',
    'ccK....KK....Kad',
    'KcaKKKKbcKKKKadK',
    'KcaccccaaaaaaddK',
    'KaKaKaKaKaKaKadK',
    'KddddddddddddddK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A prism circlet: three spires of the crystal grown up through a plain band, the middle one tallest,
// none the same.
icon('prism_magic_0', {
  pal: { K: 'root.0', a: 'prism.face', b: 'prism.hi', c: 'prism.lt', d: 'prism.sh', e: 'rift.lt', f: 'rift.sh' },
  px: [
    '................',
    '.......K........',
    '......KbK.......',
    '...K.KbcaK......',
    '..KbKKcadK.KK...',
    '.KbcdKcadKKbaK..',
    '.KcadKcadKKcadK.',
    'KeeeeeeeeeeeeefK',
    'KefffffffffffffK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An eclipse circlet: a band that dips to a point down over the brow, flared at its foot, a vein of the
// violet lees running through it.
icon('eclipse_magic_0', {
  pal: { K: 'root.0', a: 'eclipse.face', b: 'eclipse.hi', c: 'eclipse.lt', d: 'eclipse.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.KKKKKKKKKKKKKK.',
    'KccccccccaaaaadK',
    'KcaaabaaaaadaadK',
    '.KdaaaabaaadadK.',
    '..KddKcadaKddK..',
    '...KKKcaddKKK...',
    '......KadK......',
    '......KdK.......',
    '.......K........',
    '................',
    '................',
    '................',
  ],
});

// ---- magic armour, robe ----

// Iron a lined robe with a gilt belt and hem: forged plain and riveted.
icon('iron_magic_1', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'iron.dk', f: 'iron.face', g: 'iron.hi', h: 'iron.lt', i: 'iron.sh' },
  px: [
    '....KKK..KKK....',
    '...KhhiKKhheK...',
    '..KhgfiKKhfgeK..',
    '.KhhffiKKhfiieK.',
    'KhhhfffhhffiiieK',
    'hhihfffffffiieie',
    'hgKhfffffffieKge',
    'iKKcbbbbbbbdaKKe',
    'K.KhfffffffieK.K',
    '..KhfffffffieK..',
    '.KhhfffffffiieK.',
    '.KhhfffffffiieK.',
    'KhhhfffffffiiieK',
    'KddddddddddaaaaK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Lumenite a lined robe with a gilt belt and hem: cleaved, its corners cut to facets, a ridge down the middle
// // where it split.
icon('lumenite_magic_1', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'lumen.dk', f: 'lumen.face', g: 'lumen.hi', h: 'lumen.lt', i: 'lumen.sh' },
  px: [
    '.....K....K.....',
    '....KiK..KiK....',
    '...KhfiKKhfeK...',
    '..KhffiKKhfieK..',
    '.KhhfffggffiieK.',
    'KiihfffhhffiieeK',
    'iKKhfffhhffieKKe',
    'iKKcbbbbbbbdaKKe',
    'K.KhfffhhffieK.K',
    '..KhfffhhffieK..',
    '..KhfffhhffieK..',
    '.KhhfffhhffiieK.',
    '.KhhfffhhffiieK.',
    'KddddddddddaaaaK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Cinder a lined robe with a gilt belt and hem: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_magic_1', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.sh', d: 'ember.lt', e: 'gold.dk', f: 'gold.face', g: 'gold.lt', h: 'gold.sh' },
  px: [
    '...KKKK..KKKK...',
    '..KbbbaKKbbcaK..',
    '.KbbccaKKbcaaaK.',
    'KbbbccaKKbcaaaaK',
    'bbbbcccbbccaaaaa',
    'bbabcccccccaaaaa',
    'baKbcccccccaaKaa',
    'aKKgfffffffheKKa',
    'KKbbcccccccaaaKK',
    '.KbbcccccccaaaK.',
    'KbbbcccccccaaaaK',
    'KbbbcccccccaaaaK',
    'dbbbcccccccaaaad',
    'KddddddddddddddK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Umbrite a lined robe with a gilt belt and hem: hollow metal, its top curled out into hooks, a dark groove down
// // its middle.
icon('umbrite_magic_1', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'umbra.dk', f: 'umbra.face', g: 'umbra.lt', h: 'umbra.sh' },
  px: [
    '..KhKKK..KKKeK..',
    '..KggghKKggfeK..',
    '..KgffhKKgfheK..',
    '.KggffhKKgfhheK.',
    'KgggfffeeffhhheK',
    'gghgfffeeffhhehe',
    'ghKgfffeeffheKee',
    'hKKcbbbbbbbdaKKe',
    'K.KgfffeeffheK.K',
    '..KgfffeeffheK..',
    '.KggfffeeffhheK.',
    '.KggfffeeffhheK.',
    'KgggfffeeffhhheK',
    'KddddddddddaaaaK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Noctrium a lined robe with a gilt belt and hem: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_magic_1', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.sh', d: 'noct.dk', e: 'noct.face', f: 'noct.lt', g: 'noct.sh' },
  px: [
    '.....KKeeKK.....',
    '....KfgKKfgK....',
    '...KfegKKfedK...',
    '..KfeegKKfegdK..',
    '.KffeeeffeeggdK.',
    'KfgfeeeeeeeggddK',
    'KgKfeeeeeeegdKdK',
    '.KKcbbbbbbbcaKK.',
    '...KfeeeeeedK...',
    '...KfeeeeeedK...',
    '..KfeeeeeeegdK..',
    '..KfeeeeeeegdK..',
    '.KffeeeeeeeggdK.',
    '.KcccccccccaaaK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Aether a lined robe with a gilt belt and hem: light, with windows cut through it, their rims dark.
icon('aether_magic_1', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'gold.dk', f: 'gold.face', g: 'gold.lt', h: 'gold.sh' },
  px: [
    '....KKK..KKK....',
    '...KccdKKccaK...',
    '..KcbbdKKcbdaK..',
    '.KccbbdKKcbddaK.',
    'KcccbbbccbbdddaK',
    'ccdcbbbbbbbddada',
    'cdKcbbbbbbbdaKaa',
    'dKKgfffffffheKKa',
    'K.KcdddbbddaaK.K',
    '..KdKKKcdKKKaK..',
    '.KcdKKKcdKKKbaK.',
    '.KcccccbbccbdaK.',
    'KcccbbbbbbbdddaK',
    'KhhhhhhhhhheeeeK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Prism a lined robe with a gilt belt and hem: with crystal grown up through it.
icon('prism_magic_1', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'prism.dk', f: 'prism.face', g: 'prism.lt', h: 'prism.sh', i: 'snow.hi', j: 'snow.lt' },
  px: [
    '.K..KKiKKjKK..K.',
    'KiKKggiKKjgeKKjK',
    'KiKgffhKKgfheKjK',
    'KiggffhKKgfhhfjK',
    'KiggfffggffhhhjK',
    'gghgfffffffhhehe',
    'ghKgfffffffheKee',
    'hKKcbbbbbbbdaKKe',
    'K.KgfffffffheK.K',
    '..KgfffffffheK..',
    '.KggfffffffhheK.',
    '.KggfffffffhheK.',
    'KgggfffffffhhheK',
    'KddddddddddaaaaK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Eclipse a lined robe with a gilt belt and hem: violet, a vein of lees down one side, its foot flared.
icon('eclipse_magic_1', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'gold.dk', g: 'gold.face', h: 'gold.lt', i: 'gold.sh', j: 'violet.lt' },
  px: [
    '....KKK..KKK....',
    '...KddeKKdcaK...',
    '..KdbbeKKdceaK..',
    '.KddbbeKKdceeaK.',
    'KdddbbbddbbjeeaK',
    'ddedbbbbbbbjeaea',
    'deKdbbbbbbbjaKaa',
    'eKKhgggggggifKKa',
    'K.KdbbbbbbceaK.K',
    '..KdbbbbbbceaK..',
    '.KddbbbbbbbjeaK.',
    'KKddbbbbbbbjeaKK',
    'ddddbbbbbbbjeeba',
    'iiiiiiiiiiifffff',
    'KKKKKKKKKKKKKKKK',
    '................',
  ],
});

// ---- magic armour, skirt ----

// Iron a lined skirt under a gilt girdle: forged plain and riveted.
icon('iron_magic_2', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'iron.dk', f: 'iron.face', g: 'iron.hi', h: 'iron.lt', i: 'iron.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KccccccccbaK..',
    '..KhgffffffgeK..',
    '..KhfffffffieK..',
    '.KhheffffffeieK.',
    '.KhheffffffeieK.',
    '.KhgeffffffegeK.',
    'KhhheffffffeiieK',
    'KhhefffffffieieK',
    'KhhefffffffieieK',
    'hhhhfffffffiiiie',
    'dddddddddddaaaaa',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// Lumenite a lined skirt under a gilt girdle: cleaved, its corners cut to facets, a ridge down the middle where it
// // split.
icon('lumenite_magic_2', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.lt', c: 'gold.sh', d: 'lumen.dk', e: 'lumen.face', f: 'lumen.lt', g: 'lumen.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KbbbbbbbaK...',
    '..KfeeeffeegdK..',
    '..KfeeeffeegdK..',
    '..KfdeeffeeddK..',
    '.KffdeeffeedgdK.',
    '.KffdeeffeedgdK.',
    '.KffdeeffeedgdK.',
    'KffdeeeffeegdgdK',
    'KffdeeeffeegdgdK',
    'KfffeeeffeegggdK',
    'cccccccccccaaaaa',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// Cinder a lined skirt under a gilt girdle: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_magic_2', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.sh', d: 'ember.lt', e: 'gold.dk', f: 'gold.face', g: 'gold.lt' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KggggggggfeK..',
    '.KbbcccccccaaaK.',
    '.KbbcccccccaaaK.',
    'KbbbaccccccaaaaK',
    'KbbbaccccccaaaaK',
    'KbbbaccccccaaaaK',
    'bbbbaccccccaaaaa',
    'bbbacccccccaaaaa',
    'bbbacccccccaaaaa',
    'bbbbcccccccaaaaa',
    'dddddddddddddddd',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// Umbrite a lined skirt under a gilt girdle: hollow metal, its top curled out into hooks, a dark groove down its
// // middle.
icon('umbrite_magic_2', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'umbra.dk', f: 'umbra.face', g: 'umbra.lt', h: 'umbra.sh' },
  px: [
    'KhK..........KeK',
    '.KhKKKKKKKKKKeK.',
    '.KhccccccccbbeK.',
    '..KgfffeeffheK..',
    '..KgfffeeffheK..',
    '.KggeffeeffeheK.',
    '.KggeffeeffeheK.',
    '.KggeffeeffeheK.',
    'KgggeffeeffehheK',
    'KggefffeeffheheK',
    'KggefffeeffheheK',
    'ggggfffeeffhhhhe',
    'dddddddddddaaaaa',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// Noctrium a lined skirt under a gilt girdle: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_magic_2', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'noct.dk', f: 'noct.face', g: 'noct.lt', h: 'noct.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KcccccccaK...',
    '...KgffffffeK...',
    '...KgffffffeK...',
    '..KgeffffffeeK..',
    '..KgeffffffeeK..',
    '..KgeffffffeeK..',
    '.KggeffffffeheK.',
    '.KgefffffffheeK.',
    '.KgefffffffheeK.',
    'KgggfffffffhhheK',
    'KdccbbbbbbbdddaK',
    '.KhhhhhhhhheeeK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Aether a lined skirt under a gilt girdle: light, with windows cut through it, their rims dark.
icon('aether_magic_2', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'gold.dk', f: 'gold.face', g: 'gold.lt', h: 'gold.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KggggggggfeK..',
    '..KcbbdbbdbdaK..',
    '..KcbdKcdKcdaK..',
    '.KccadKcdKcadaK.',
    '.KccabdbbdbadaK.',
    '.KccadKcdKcadaK.',
    'KcccadKcdKcaddaK',
    'KccabbcbbcbdadaK',
    'KccabbbbbbbdadaK',
    'ccccbbbbbbbdddda',
    'hhhhhhhhhhheeeee',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// Prism a lined skirt under a gilt girdle: with crystal grown up through it.
icon('prism_magic_2', {
  pal: { K: 'root.0', a: 'gold.dk', b: 'gold.face', c: 'gold.lt', d: 'gold.sh', e: 'prism.dk', f: 'prism.face', g: 'prism.lt', h: 'prism.sh', i: 'snow.hi', j: 'snow.lt' },
  px: [
    '.....KiKKjK.....',
    '...KKKiKKjKKK...',
    '..KccciccjcbaK..',
    '..KgfffffffheK..',
    '.KKgfffffffheKK.',
    'KiggeffffffehfjK',
    'KiggeffffffehhjK',
    'KiggeffffffehhjK',
    'KiggeffffffehhjK',
    'KggefffffffheheK',
    'KggefffffffheheK',
    'ggggfffffffhhhhe',
    'dddddddddddaaaaa',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// Eclipse a lined skirt under a gilt girdle: violet, a vein of lees down one side, its foot flared.
icon('eclipse_magic_2', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'gold.dk', g: 'gold.face', h: 'gold.lt', i: 'gold.sh', j: 'violet.lt' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KhhhhhhhhgfK..',
    '..KdbbbbbbceaK..',
    '..KdbbbbbbbjaK..',
    '.KddabbbbbbaeaK.',
    '.KddabbbbbbaeaK.',
    '.KddabbbbbcaeaK.',
    'KdddabbbbbcaeeaK',
    'KddabbbbbbceaeaK',
    'KddabbbbbbbjaeaK',
    'ddddbbbbbbbjeeea',
    'iiiiiiiiiiifffff',
    'KKKKKKKKKKKKKKKK',
    '................',
    '................',
  ],
});

// ---- summon armour, mask ----

// Iron a mask: a plain rounded face forged in one piece, a straight brow ridge over two slit eyes, a rivet at
// // each temple, a mouth slit.
icon('iron_summon_0', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.pit', f: 'iron.sh' },
  px: [
    '....KKKKKKKK....',
    '..KKdddddddaKK..',
    '.KddbbbbbbbfbaK.',
    'KdddbbbbbbbfffaK',
    'KdddbbbbbbbfffaK',
    'KdbbbbddddbfffaK',
    'KfeeeedbbfeeeeaK',
    'KdfeefbbbbfeefaK',
    'KcdffbbbbbbfffcK',
    'KfddbbbbbbbfffaK',
    '.KddbbbbbbbffaK.',
    '.KfdbbbbbbbffaK.',
    '..KfbbbbbbbfaK..',
    '...KaaffffaaK...',
    '....KKaaaaKK....',
    '......KKKK......',
  ],
});

// Lumenite a mask: cleaved, its corners cut flat into facets, a ridge down the middle where it split, eyes
// // slanting in to it.
icon('lumenite_summon_0', {
  pal: { K: 'root.0', a: 'lumen.dk', b: 'lumen.face', c: 'lumen.lt', d: 'lumen.pit', e: 'lumen.sh' },
  px: [
    '.....KKKKKK.....',
    '....KccccceK....',
    '...KcbbccbbaK...',
    '..KcbbbccbbeaK..',
    '.KcceebbbbeaeaK.',
    'KcceddebbeddaeaK',
    'KceddddceddddbaK',
    'KcceddecceddeeaK',
    'KccceebccbeeeeaK',
    'KeccbbbccbbeeeaK',
    '.KecbbbbbbbeeaK.',
    '..KebbbbbbbeaK..',
    '...KebbccbbaK...',
    '....KaebbeaK....',
    '.....KaaaaK.....',
    '......KKKK......',
  ],
});

// Cinder a mask: heavy, square-jawed and dark, a deep groove for a brow over small eyes, a thick lip at the
// // foot hot at its edge.
icon('cinder_summon_0', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.pit', d: 'cinder.sh', e: 'ember.lt' },
  px: [
    '................',
    '....KKKKKKKK....',
    '..KKbbbbbbbcKK..',
    '.KbbdddddddadcK.',
    'KbbbdddddddaaacK',
    'KbaaaaaaaaaaaacK',
    'KbacccbddacccdcK',
    'KbbaccbddaccdacK',
    'KbbbddddddddaacK',
    'KbbbdddddddaaacK',
    'KbbbdddddddaaacK',
    'KbbbdddddddaaacK',
    'KabbdddddddaaacK',
    '.KeeeeeeeeeeeeK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Umbrite a mask: hollow metal, its top curled out into two hooks, the hollow a dark groove down its middle.
icon('umbrite_summon_0', {
  pal: { K: 'root.0', a: 'umbra.dk', b: 'umbra.face', c: 'umbra.lt', d: 'umbra.pit', e: 'umbra.sh' },
  px: [
    'ceK..........Kba',
    'eceKKKKKKKKKKbea',
    'KecccccccccbbeaK',
    '.KccbbbbbbbeeaK.',
    '.KccbbbbbbbeeaK.',
    '.KceeebaabeaaaK.',
    '.KedddcaaedddaK.',
    '.KceddcaaeddeaK.',
    '.KcceebaabeeeaK.',
    '.KecbbbaabbeeaK.',
    '..KcbbbbbbbeaK..',
    '..KcbbbbbbbeaK..',
    '..KebbbbbbbeaK..',
    '...KaeeeeeeaK...',
    '....KaaaaaaK....',
    '.....KKKKKK.....',
  ],
});

// Noctrium a mask: drawn thin and hard into a long diamond, a point above, narrow eyes set close.
icon('noctrium_summon_0', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.hi', d: 'noct.lt', e: 'noct.pit', f: 'noct.sh' },
  px: [
    '......KcbK......',
    '.....KdddfK.....',
    '.....KdddfK.....',
    '....KdbbbbfK....',
    '...KdbbbbbbaK...',
    '..KdffbbbbfaaK..',
    '..KfeefbbfeeaK..',
    '..KdfeedfeefaK..',
    '..KdbffbbfffaK..',
    '..KdbbbbbbbfaK..',
    '..KfbbbbbbbfaK..',
    '...KdbbbbbbaK...',
    '...KfbbbbbbaK...',
    '....KaffffaK....',
    '.....KaffaK.....',
    '......KaaK......',
  ],
});

// Aether a mask: light, with windows cut through it at the brow, the cheeks and the chin.
icon('aether_summon_0', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.pit', e: 'aether.sh' },
  px: [
    '....KKKKKKKK....',
    '..KKcccccccaKK..',
    '.KceebbbbbbaaaK.',
    'KceKKcbbbbeKKbaK',
    'KceKKcbbbbeKKbaK',
    'KceeeebbbbeaaaaK',
    'KeddddcbbeddddaK',
    'KceeeebbbbeeaeaK',
    'KceKcbbbbbbaKbaK',
    'KeeKcbbbbbbaKbaK',
    '.KccbbbbbbbebaK.',
    '.KecbebbbbeeeaK.',
    '..KeeKcbbeKbaK..',
    '...KaaeeeeaaK...',
    '....KKaaaaKK....',
    '......KKKK......',
  ],
});

// Prism a mask: with crystal grown up through its brow in a ragged crown.
icon('prism_summon_0', {
  pal: { K: 'root.0', a: 'prism.dk', b: 'prism.face', c: 'prism.lt', d: 'prism.pit', e: 'prism.sh', f: 'snow.hi' },
  px: [
    '..KfK.K..K.KfK..',
    '.KfbKKfKKfKKfbK.',
    '.KfbKfbKKfbKfbK.',
    '.KcccfbccfbbeaK.',
    'KcccbbbbbbbeeeaK',
    'KceeebbbbbbaaaaK',
    'KedddcbbbbedddaK',
    'KceddcbbbbeddeaK',
    'KcceebbbbbbeeeaK',
    'KeccbbbbbbbeeeaK',
    '.KccbbbbbbbeeaK.',
    '.KecbbbbbbbeeaK.',
    '..KebbbbbbbeaK..',
    '...KaaeeeeaaK...',
    '....KKaaaaKK....',
    '......KKKK......',
  ],
});

// Eclipse a mask: violet, narrow-browed, a vein of lees down one side, its foot flared out wide.
icon('eclipse_summon_0', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.lt', d: 'eclipse.pit', e: 'eclipse.sh', f: 'violet.lt' },
  px: [
    '....KKKKKKKK....',
    '...KcccccccaK...',
    '..KcbbbbbbfeaK..',
    '.KccbbbbbbfeeaK.',
    '.KccbbbbbbbfeaK.',
    '.KcbbbccccbeeaK.',
    '.KedddcbbedddaK.',
    '.KcedebbbbedeaK.',
    '.KccebbbbbbefaK.',
    '.KecbbbbbbbefaK.',
    '..KcbbbbbbbfaK..',
    '..KcbbbbbbbfaK..',
    '.KccbbbbbbbefaK.',
    'KbbbeeeeeeeafaaK',
    'aaaaaaaaaaaaaaaa',
    'KKKKKKKKKKKKKKKK',
  ],
});

// ---- summon armour, mantle ----

// An iron mantle: a short cape fastened at the throat with bone, two plates of forged iron riveted over
// the shoulders.
icon('iron_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'iron.dk', d: 'iron.face', e: 'iron.hi', f: 'iron.lt', g: 'iron.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKaaaaabKK...',
    '.KKfefbKKafdgKK.',
    'KfefddgKKfefddgK',
    'fdedddggdedddgcK',
    'fdddggddddggdgcK',
    'KggcKddggddKgcK.',
    '.KKKKddggddKKK..',
    '....KddggdgK....',
    '....KggccggK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// A lumenite mantle: its shoulders faced with plates of the gem cleaved flat, their outer corners cut off
// square, the cape falling straight between them.
icon('lumenite_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'lumen.face', d: 'lumen.hi', e: 'lumen.lt', f: 'lumen.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKaaaaabKK...',
    '..KdecbKKadecK..',
    '.KdeeccfKdeeccK.',
    'KdeeecccdeeeccfK',
    'KeeccccffcccccfK',
    '.KfffKcffcKfffK.',
    '..KKKKcffcKKKK..',
    '.....KcffcK.....',
    '.....KcffcK.....',
    '.....KffffK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A cinder mantle: heavy, hanging wide and long from the shoulders, its hem ragged where it was singed, the
// edge still hot.
icon('cinder_summon_1', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh', e: 'clay.lt', f: 'clay.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KeeeeefK....',
    '...KbdfKKebdK...',
    '..KbdddKKbdddK..',
    '.KbdddddbddddaK.',
    'KbddddddddddddaK',
    'KbddddddddddddaK',
    'KbddddddddddddaK',
    'KbdddddddddddaaK',
    'KccKcccKcccKccK.',
    '.KK.KKK.KKK.KK..',
    '................',
    '................',
    '................',
  ],
});

// An umbrite mantle: a collar of the hollow metal rolled outward over the shoulders, the
// hollow showing dark in the roll, the bone clasp under it, a narrow cape below.
icon('umbrite_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'umbra.face', d: 'umbra.lt', e: 'umbra.pit', f: 'umbra.sh' },
  px: [
    '................',
    '................',
    '..KKKKK..KKKKKK.',
    '.KdddddKKdddddfK',
    '.KdeeefKKdeeefK.',
    '.KdccfaaabdccfK.',
    'KdccccfKKdccccfK',
    'KdcccccffcccccfK',
    '.KeeKcffffcKeeK.',
    '..KKKcffffcKKK..',
    '....KcffffcK....',
    '.....KffffK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
});

// A noctrium mantle: narrow and long, drawn close over the shoulders and falling to two hard points.
icon('noctrium_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'noct.face', d: 'noct.lt', e: 'noct.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KdcbKKaceK...',
    '..KdcceKKdcceK..',
    '.KdcccceecccceK.',
    '.KdccceeeccceeK.',
    '..KdcceeecceeK..',
    '..KdcceeecceeK..',
    '...KdceeKceeK...',
    '...KdceKKceeK...',
    '...KdceK.KceK...',
    '....KdK..KeK....',
    '....KdK..KeK....',
    '.....K....K.....',
    '................',
  ],
});

// An aether mantle: light, its shoulders swept out wide as wings in open work, windows cut between the
// ribs, the bone clasp at the throat.
icon('aether_summon_1', {
  pal: { K: 'root.0', a: 'aether.face', b: 'aether.lt', c: 'aether.sh', d: 'clay.lt', e: 'clay.sh' },
  px: [
    '................',
    'K..............K',
    'bK...KKKKKK...Kc',
    'bbK.KdddddeK.Kac',
    'KbaKbaeKKdacKacK',
    'KbKbaacKKbaaKcK.',
    '.KbaKaaccaaKacK.',
    '..KbaaaccaaacK..',
    '...KKaKccKaKK...',
    '....KaaccaaK....',
    '....KaKccKaK....',
    '....KccccccK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// A prism mantle: a cape fastened with bone, crystal grown up through each shoulder in a cluster of short
// spires.
icon('prism_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'prism.dk', d: 'prism.face', e: 'prism.hi', f: 'prism.lt', g: 'prism.sh' },
  px: [
    '..K.........K...',
    '.KeK.K....KKeK..',
    'KefdKeK..KeKfdK.',
    'KfdgefdKKefdfdgK',
    '.KdgaaaaabfdgKK.',
    '.KfddgbKKafddgK.',
    'KfddddgKKfddddgK',
    'KfdddddggdddddgK',
    '.KggKddggddKggK.',
    '..KKKddggddKKK..',
    '....KddggdgK....',
    '....KggccggK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// An eclipse mantle: fastened at the throat with bone, flaring wide toward its hem, a vein of the violet
// lees running down each side.
icon('eclipse_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'eclipse.dk', d: 'eclipse.face', e: 'eclipse.hi', f: 'eclipse.lt', g: 'eclipse.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KfdbKKadgK...',
    '..KfddgKKfdggK..',
    '..KfeddggdedgK..',
    '.KfdedddddedggK.',
    '.KfddedggdedggK.',
    'KfdddedggdedgggK',
    'KfddddeggeddgggK',
    'fgggKggccggKgggc',
    'KKKK.KKKKKK.KKKK',
    '................',
    '................',
    '................',
  ],
});

// ---- summon armour, wraps ----

// Iron leg wraps bound with bone strips: forged plain and riveted.
icon('iron_summon_2', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.lt', d: 'iron.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '..KKKK....KKKK..',
    '.KggcdK..KcbfeK.',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbdK..KcdheK.',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbdK..KcdheK.',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbbdKKcbdheK.',
    'KcccbbdKKcbdddaK',
    'KddddddKKddaaaaK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Lumenite leg wraps bound with bone strips: cleaved, its corners cut to facets, a ridge down the middle where it
// // split.
icon('lumenite_summon_2', {
  pal: { K: 'root.0', a: 'lumen.dk', b: 'lumen.face', c: 'lumen.lt', d: 'lumen.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '...KK......KK...',
    '..KgdK....KbeK..',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbdK..KcdheK.',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbdK..KcdheK.',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbdK..KcdheK.',
    '.KccbbdKKdbddaK.',
    'KdddddK..KdaaaaK',
    '.KKKKK....KKKKK.',
    '................',
  ],
});

// Cinder leg wraps bound with bone strips: heavy and dark, broader than the rest, hot along its foot.
icon('cinder_summon_2', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.sh', d: 'ember.lt', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '..KKKK....KKKK..',
    '.KggbaK..KbcfeK.',
    '.KbbcaK..KbaaaK.',
    '.KbbfhK..KghaaK.',
    '.KggcaK..KbaheK.',
    '.KbbcaK..KbaaaK.',
    '.KbbfhK..KghaaK.',
    '.KggcaK..KbaheK.',
    '.KbbcaK..KbaaaK.',
    '.KbbfhK..KghaaK.',
    'KKggccaKKbcaheKK',
    'bbbbccaKKbcaaaca',
    'dddddddKKddddddd',
    'KKKKKKK..KKKKKKK',
    '................',
  ],
});

// Umbrite leg wraps bound with bone strips: hollow metal, its top curled out into hooks, a dark groove down its
// // middle.
icon('umbrite_summon_2', {
  pal: { K: 'root.0', a: 'timber.dk', b: 'timber.face', c: 'timber.lt', d: 'timber.sh', e: 'umbra.dk', f: 'umbra.face', g: 'umbra.lt', h: 'umbra.sh' },
  px: [
    'hK............Ke',
    'KhKKKK....KKKKeK',
    'KhccghK..KgfbbeK',
    '.KggfhK..KghheK.',
    '.KggbdK..KcdheK.',
    '.KccfhK..KghdaK.',
    '.KggfhK..KghheK.',
    '.KggbdK..KcdheK.',
    '.KccfhK..KghdaK.',
    '.KggfhK..KghheK.',
    '.KggbdK..KcdheK.',
    '.KccffhKKgfhdaK.',
    'KgggffhKKgfhhheK',
    'KhhhhhhKKhheeeeK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Noctrium leg wraps bound with bone strips: drawn thin and hard, narrower than the rest, to a point.
icon('noctrium_summon_2', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.lt', d: 'noct.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KgcdK..KcbeK..',
    '..KcbdK..KcdaK..',
    '..KcfhK..KghaK..',
    '..KgbdK..KcdeK..',
    '..KcbdK..KcdaK..',
    '..KcfhK..KghaK..',
    '..KgbdK..KcdeK..',
    '..KcbdK..KcdaK..',
    '..KcfhK..KghaK..',
    '..KgbbdKKcbdeK..',
    '.KccbbdKKcbddaK.',
    '.KdcbbdKKdbddaK.',
    '..KdddK..KdaaK..',
    '...KKK....KKK...',
  ],
});

// Aether leg wraps bound with bone strips: light, with windows cut through it, their rims dark.
icon('aether_summon_2', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'timber.dk', f: 'timber.face', g: 'timber.lt', h: 'timber.sh' },
  px: [
    '................',
    '..KKKK....KKKK..',
    '.KghddK..KcaeeK.',
    '.KdKKdK..KdKKaK.',
    '.KdKKhK..KhKKaK.',
    '.KghddK..KcaeeK.',
    '.KdKKdK..KdKKaK.',
    '.KdKKhK..KhKKaK.',
    '.KggcdK..KcbfeK.',
    '.KccbdK..KcddaK.',
    '.KccfhK..KghdaK.',
    '.KggbbdKKcbdheK.',
    'KcccbbdKKcbdddaK',
    'KddddddKKddaaaaK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Prism leg wraps bound with bone strips: with crystal grown up through it.
icon('prism_summon_2', {
  pal: { K: 'root.0', a: 'prism.dk', b: 'prism.face', c: 'prism.lt', d: 'prism.sh', e: 'snow.hi', f: 'snow.lt', g: 'timber.dk', h: 'timber.face', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '.KeKKeK..KfKKfK.',
    '.KeKKeK..KfKKfK.',
    '.KeiceK..KfbhfK.',
    '.KccbdK..KcddaK.',
    '.KcchjK..KijdaK.',
    '.KiibdK..KcdjgK.',
    '.KccbdK..KcddaK.',
    '.KcchjK..KijdaK.',
    '.KiibdK..KcdjgK.',
    '.KccbdK..KcddaK.',
    '.KcchjK..KijdaK.',
    '.KiibbdKKcbdjgK.',
    'KcccbbdKKcbdddaK',
    'KddddddKKddaaaaK',
    '.KKKKKK..KKKKKK.',
    '................',
  ],
});

// Eclipse leg wraps bound with bone strips: violet, a vein of lees down one side, its foot flared.
icon('eclipse_summon_2', {
  pal: { K: 'root.0', a: 'eclipse.dk', b: 'eclipse.face', c: 'eclipse.hi', d: 'eclipse.lt', e: 'eclipse.sh', f: 'timber.dk', g: 'timber.face', h: 'timber.lt', i: 'timber.sh', j: 'violet.lt' },
  px: [
    '................',
    '..KKKK....KKKK..',
    '.KhhdeK..KdbgfK.',
    '.KddbeK..KdeeaK.',
    '.KddgiK..KhieaK.',
    '.KhhbeK..KdeifK.',
    '.KddbeK..KdeeaK.',
    '.KddgiK..KhieaK.',
    '.KhhbeK..KdeifK.',
    '.KddbeK..KdeeaK.',
    '.KddgiK..KhieaK.',
    'KKhhbbeKKdbeifKK',
    'ddddbbeKKdbjeeba',
    'eeeeeeeKKecaaaaa',
    'KKKKKKK..KKKKKKK',
    '................',
  ],
});

// ---- the hide set and the Kuranga mask ----

// A hide cap: a soft cap of tanned hide sewn from four panels, its seam up the middle, a turned-up brim.
icon('hide_0', {
  pal: { K: 'root.0', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KlllllfK....',
    '...KlffssfffK...',
    '..KlfffssffffK..',
    '.KlffffssfffffK.',
    '.KlffffssfffffK.',
    '.KlfffdssdffffK.',
    'KlllllllllllllfK',
    'KffffffssfffffdK',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// A hide vest: two fronts of tanned hide laced across the chest, no sleeves.
icon('hide_1', {
  pal: { K: 'root.0', a: 'straw.lt', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', p: 'timber.pit', s: 'timber.sh' },
  px: [
    '................',
    '...KK......KK...',
    '..KlfK....KlfK..',
    '.KlfffK..KlfffK.',
    'KlffffK..KlffffK',
    'KlffffpKKsfffffK',
    'KlfffffddffffffK',
    'KlffffsaasfffffK',
    'KlffffpKKsfffffK',
    'KlfffffddffffffK',
    'KlffffsaasfffffK',
    'KlffffpKKsfffffK',
    'KlfffffssffffffK',
    '.KfsssdKKfsssdK.',
    '..KKKKK..KKKKK..',
    '................',
  ],
});

// Hide trousers: tanned hide with a belt at the waist, the fly laced up with cord, a patch sewn on one knee.
icon('hide_2', {
  pal: { K: 'root.0', a: 'straw.face', b: 'straw.lt', c: 'timber.dk', d: 'timber.face', e: 'timber.lt', f: 'timber.pit', g: 'timber.sh' },
  px: [
    '................',
    '.KKKKKKKKKKKKKK.',
    'KddddddddddgggcK',
    'KeddddgbfcdgggcK',
    'KeddddgfbcdgggcK',
    'KeddddgbfcdgggcK',
    'KeddddggcgdgggcK',
    'KedddgKKKKegggcK',
    'KeaadgK..KegggcK',
    'KeaadgK..KegggcK',
    'KedddgK..KegggcK',
    'KedddgK..KegggcK',
    'KedddgK..KegggcK',
    'ggggggK..Kgccccc',
    'KKKKKK....KKKKKK',
    '................',
  ],
});

// The Kuranga mask: the face of a deer in violet iron, antlers branching above, the eyes holding lees.
icon('eclipse_mask', {
  pal: { K: 'root.0', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', p: 'eclipse.pit', s: 'eclipse.sh' },
  px: [
    '..K..........K..',
    '.KlK.K....K.KlK.',
    '.KlfKlK..KlKflK.',
    '..KlflK..KlflK..',
    '...KlfKKKKflK...',
    '....KlllllllK...',
    '...KlfffffffsK..',
    '..KlfppffppfsK..',
    '..KlfpcffcpfsK..',
    '...KlfffffffsK..',
    '....KlfffffsK...',
    '.....KlfpfsK....',
    '.....KlfffsK....',
    '......KsssK.....',
    '.......KKK......',
    '................',
  ],
});
