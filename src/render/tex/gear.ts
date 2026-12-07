// The gear family: every tool, weapon, arrow, staff, totem and piece of armour, by tier (item icons).
// Written in the format of docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8 and Round 4:
// one texel of root.0 round every silhouette and nothing on the tile's outer ring, light from the top left, and each
// tier of a slot its own silhouette, made the way its metal is worked.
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
    '.....KfgK.KgdK..',
    '....KfgK..KggK..',
    '...KfgK....KK...',
    '..KfgK..........',
    '.KfgK...........',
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
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh', e: 'ink.faded', f: 'timber.sh', g: 'timber.face' },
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
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.lt', d: 'cinder.sh', e: 'ink.faded', f: 'timber.sh' },
  px: [
    '................',
    '........KKK.....',
    '......KKbbbKK...',
    '.....KccbdbbbK..',
    '....KccbbdbbbdK.',
    '....KccbddbbdK..',
    '....KccbddfeK...',
    '....KcbddfeK....',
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

// A wooden spade: one piece of oak carved to a narrow paddle rounded at its end, worn pale at the edge.
icon('wood_shovel', {
  pal: { K: 'root.0', a: 'timber.face', b: 'timber.lt', c: 'timber.sh' },
  px: [
    '................',
    '...........KKK..',
    '..........KbbaK.',
    '.........KbaacK.',
    '........KbaaacK.',
    '.......KbaaacK..',
    '......KbaaacK...',
    '......KaaacK....',
    '.....KbcacK.....',
    '....KbccKK......',
    '...KbccK........',
    '..KbccK.........',
    '.KbccK..........',
    'KaccK...........',
    'KcaK............',
    '.KK.............',
  ],
});

// A stone spade: a flake of flint knapped to a rough leaf, its edges chipped in steps, lashed to the haft.
icon('stone_shovel', {
  pal: { K: 'root.0', a: 'stone.face', b: 'stone.lt', c: 'stone.sh', d: 'timber.lt', e: 'timber.sh' },
  px: [
    '................',
    '.........K.KKK..',
    '........KbKbbaK.',
    '.......KbbbaacK.',
    '.......KbbaaacK.',
    '.......KbaaaaK..',
    '.......KaaaaccK.',
    '......KbaacccK..',
    '.....KdecKKKK...',
    '....KdeeK.......',
    '...KdeeK........',
    '..KdeeK.........',
    '.KdeeK..........',
    'KaeeK...........',
    'KcaK............',
    '.KK.............',
  ],
});

// A forged iron spade: a straight square blade with a ridge pressed down its middle and a square mouth,
// the shoulders flat for the foot.
icon('iron_shovel', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.hi', d: 'iron.lt', e: 'iron.sh', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '..........KK....',
    '.........KccK...',
    '........KddcbK..',
    '.......KdddbabK.',
    '......KdddbabbeK',
    '.....KdddbabbeeK',
    '......KdbabbeeK.',
    '......KfabbeeK..',
    '.....KfggbeeK...',
    '....KfggKKeK....',
    '...KfggK..K.....',
    '..KfggK.........',
    '.KfggK..........',
    'KbggK...........',
    'KebK............',
    '.KK.............',
  ],
});

// A lumenite spade: a blade cleaved from the gem, square at the shoulders and cut to a point along one
// slant, so its point stands off the haft's line.
icon('lumenite_shovel', {
  pal: { K: 'root.0', a: 'lumen.face', b: 'lumen.lt', c: 'lumen.sh', d: 'timber.lt', e: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '.......KKKKKKKK.',
    '......KbbbaaaacK',
    '.....KbbbaaaaccK',
    '......KbaaaaccK.',
    '......KdaaaccK..',
    '.....KdeeaccK...',
    '....KdeeKKcK....',
    '...KdeeK..K.....',
    '..KdeeK.........',
    '.KdeeK..........',
    'KaeeK...........',
    'KcaK............',
    '.KK.............',
  ],
});

// A cinder shovel, heavy: a broad thick spade of dark metal on a stout socket, its square edge still a dull hot
// colour where it was last drawn.
// The haft charred in the forge, a heavy knob of the metal at its butt.
icon('cinder_shovel', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.face', c: 'cinder.hi', d: 'cinder.lt', e: 'cinder.pit', f: 'cinder.sh', g: 'ink.faded', h: 'timber.sh' },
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

// An umbrite scoop: a deep round bowl of the hollow metal, its inside showing dark, its rim lit.
icon('umbrite_shovel', {
  pal: { K: 'root.0', a: 'timber.lt', b: 'timber.sh', c: 'umbra.dk', d: 'umbra.face', e: 'umbra.lt', f: 'umbra.pit', g: 'umbra.sh' },
  px: [
    '................',
    '.........KKKKK..',
    '........KeecddK.',
    '.......KecccfdK.',
    '......KeeccfffK.',
    '......KeccfffgK.',
    '......KedffffgK.',
    '......KaddfggK..',
    '.....KabbgggK...',
    '....KabbKKKK....',
    '...KabbK........',
    '..KabbK.........',
    '.KabbK..........',
    'KdbbK...........',
    'KgdK............',
    '.KK.............',
  ],
});

// A noctrium spade: a long narrow blade drawn out to a hard point from square shoulders, nearly the
// length of the haft, a dark ridge down it.
icon('noctrium_shovel', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.lt', d: 'noct.sh', e: 'timber.lt', f: 'timber.sh' },
  px: [
    '................',
    '...........KKK..',
    '..........KcbaK.',
    '.........KcbabK.',
    '........KcbabdK.',
    '......KKcbabdK..',
    '.....KccbabdK...',
    '.....KcbabdK....',
    '.....KeabdK.....',
    '....KeffddK.....',
    '...KeffKKK......',
    '..KeffK.........',
    '.KeffK..........',
    'KbffK...........',
    'KdbK............',
    '.KK.............',
  ],
});

// An aether spade: a light open frame of a blade with a prong at each shoulder, its window outlined inside
// and out.
icon('aether_shovel', {
  pal: { K: 'root.0', a: 'aether.face', b: 'aether.lt', c: 'aether.sh', d: 'timber.lt', e: 'timber.sh' },
  px: [
    '................',
    '..........KKKK..',
    '.........KbbaaK.',
    '........KbbKaaK.',
    '......KKbbK.KcK.',
    '.....KbbbK.KccK.',
    '......KaaaKccK..',
    '......KdaaccK...',
    '.....KdeeacK....',
    '....KdeeKKcK....',
    '...KdeeK..K.....',
    '..KdeeK.........',
    '.KdeeK..........',
    'KaeeK...........',
    'KcaK............',
    '.KK.............',
  ],
});

// A prism spade: a short square blade with crystal grown out along its mouth in three points.
icon('prism_shovel', {
  pal: { K: 'root.0', a: 'prism.face', b: 'prism.hi', c: 'prism.lt', d: 'prism.sh', e: 'timber.lt', f: 'timber.sh' },
  px: [
    '..........KK.K..',
    '.........KdcKbK.',
    '.........KKKcKK.',
    '........KbbKKKbK',
    '.......KccaaKcK.',
    '......KccaaadKcK',
    '......KcaaaddKdK',
    '......KeaaddK.K.',
    '.....KeffddK....',
    '....KeffKKK.....',
    '...KeffK........',
    '..KeffK.........',
    '.KeffK..........',
    'KaffK...........',
    'KdaK............',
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
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.lt', c: 'cinder.sh', d: 'ink.faded', e: 'timber.sh' },
  px: [
    '..........KKKK..',
    '.........KbbbbK.',
    '........KbbcaaK.',
    '.......KbbcaaK..',
    '......KbbcaaK...',
    '.....KbbcaaK....',
    '....KbbcaaK.....',
    '....KbbcaK......',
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
    '.........KlfKsK.',
    '........KlfKfsK.',
    '.......KlffsKK..',
    '......KlfKfsK...',
    '.....KlfKfsK....',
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
    '...KbK.KKbaaK...',
    '....KbK..KaacK..',
    '.....KbK..KcgK..',
    '......KbK..KgeK.',
    '.......KbK.KehK.',
    '........KbK.KeK.',
    '.........KbKKgeK',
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
    '...KgK.KKihaaK..',
    '....KgK..KhhbaK.',
    '.....KgK..KjacK.',
    '......KgK..KibaK',
    '.......KgK.KjacK',
    '........KgK.KiaK',
    '.........KgKKhaK',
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
    '.....KaKKcfeK...',
    '......KaKKeccK..',
    '.......KaKKefK..',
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
    '...KhK.KKbaaK...',
    '....KhK..KaacK..',
    '.....KhK..KcljK.',
    '......KhK..KlmK.',
    '.......KhK.KjmK.',
    '........KhK.KljK',
    '.........KhKKlmK',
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
    '....KhK.KKecabK.',
    '.....KhK..KebeeK',
    '......KhK.KbeeaK',
    '.......KhK.KbeaK',
    '........KhKKbeaK',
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
    '.KgKaK..KKcfccK.',
    '..KegaK...KcfccK',
    '...KKKaK...KefcK',
    '......KaK..Kgfec',
    '.......KaK..Kecg',
    '........KaK.Kecg',
    '.........KaKKecb',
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
    '...KaKKKbbK.....',
    '....KaK.KbbK....',
    '.....KaK.KbbK...',
    '......KaK.KbbK..',
    '.......KaK.KcbK.',
    '........KaKKbdK.',
    '.........KaKKbK.',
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
    '...KfK..KbbbbeK.',
    '....KfK..KbbbebK',
    '.....KfK..KbeKbb',
    '......KfK..KeKKb',
    '.......KfK..KdKe',
    '........KfK.KbKK',
    '.........KfKKbK.',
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
    '...KfKKKKaaaKdK.',
    '....KfK..KaaaK..',
    '.....KfK..KaaaK.',
    '......KfK..KbcK.',
    '.......KfK.KbcK.',
    '........KfKKacK.',
    '.........KfKKaK.',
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
    '.KeKKfK..KbbebK.',
    '..KbKKfK..KeceK.',
    '...K..KfK..KdcdK',
    '.......KfK.KbcbK',
    '........KfKKbcbK',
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
    '.KKKbKKKKjiiiK..',
    '....KbK..KiihfK.',
    '.....KbK..KlfcK.',
    '......KbK..KdafK',
    '.......KbK.KdadK',
    '........KbKKdfgK',
    '.........KbKKfgK',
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
  pal: { K: 'root.0', D: 'gloom.dk', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '..........KKK...',
    '.........KlllK..',
    '........KlppplK.',
    '........KlKKKplK',
    '........KxK.KpsK',
    '.......KxyzKKpsK',
    '.......KyzKKpsK.',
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
  pal: { K: 'root.0', D: 'gloom.dk', L: 'gloom.lt', S: 'gloom.sh', f: 'noct.face', l: 'noct.lt', s: 'noct.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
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
  pal: { K: 'root.0', D: 'snow.dk', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '..........KKK...',
    '.........KlllK..',
    '........KlKxKlK.',
    '.......KlKxyzKfK',
    '.......KlKKzKKfK',
    '.......KlK.K.KsK',
    '........KfKKKsK.',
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
  pal: { K: 'root.0', D: 'snow.dk', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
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

// Iron totem: two bones at a square cross behind a forged plate, a rivet standing at each corner, each bone lashed
// with straw where it goes under the plate; the bone ends carved to two knuckles.
icon('iron_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', y: 'straw.lt', z: 'straw.sh', L: 'iron.lt', l: 'iron.lt', H: 'iron.hi', F: 'iron.face', S: 'iron.sh', D: 'iron.dk' },
  px: [
    '................',
    '..KK........KK..',
    '.KbbK......KccK.',
    '.KbbcK....KsccK.',
    '..KKyzKKKKzzKK..',
    '....KLLLLLLK....',
    '....KlHFFLSK....',
    '....KlFFFFSK....',
    '....KlFFFFSK....',
    '....KlHFFLSK....',
    '....KDDDDDDK....',
    '..KKcsKKKKssKK..',
    '.KbcsK....KsscK.',
    '.KbcK......KscK.',
    '..KK........KK..',
    '................',
  ],
});

// Lumenite totem: a gem cleaved to a long hexagon stands upright, its flats meeting at straight ridges, and the
// bones behind it lie flat and wide, their ends knapped to points.
icon('lumenite_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh', D: 'lumen.dk' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '..KK.KHLLFK.KK..',
    '.KbcKHLLLFFKcsK.',
    '..KbcLLLFFFcsK..',
    '...KKLLLFFFKK...',
    '....KLLFFFSK....',
    '....KFFFSSSK....',
    '...KKFFSSSDKK...',
    '..KbcsFSSDccsK..',
    '.KbcKKKSDKKKcsK.',
    '..KK...KK...KK..',
    '................',
    '................',
    '................',
  ],
});

// Cinder totem: a heavy slab of the dark metal, wider than it is tall, a crack in it still hot; the bones are short
// and thick, charred black at the ends from the forge.
icon('cinder_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', t: 'clay.dk', x: 'clay.pit', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '................',
    '...KK......KK...',
    '..KxxK....KxxK..',
    '..KxbcK..KscxK..',
    '...KbcsKKtscK...',
    '...KFFFFFFFFK...',
    '...KFSLSSLSFK...',
    '...KSSSLLSSSK...',
    '...KDDDDDDDDK...',
    '...KbcsKKtscK...',
    '..KbcsK..KtscK..',
    '..KxxK....KxxK..',
    '...KK......KK...',
    '................',
    '................',
  ],
});

// Umbrite totem: the billet is a ring of the hollow metal with the light through it, and the bones behind it are
// grown curved, so their ends hook over the ring like horns.
icon('umbrite_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '...KKKK..KKKK...',
    '..KbcccKKssscK..',
    '..KbcKKKKKKscK..',
    '...KbHLLFFLcK...',
    '...KLLFFSSFFK...',
    '...KLFKKKKSFK...',
    '...KLFK..KSFK...',
    '...KFSK..KSSK...',
    '...KFSKKKKSSK...',
    '...KSSSSSSSSK...',
    '..KcsDDDDDDssK..',
    '..KcsKKKKKKssK..',
    '..KssssKKssssK..',
    '...KKKK..KKKK...',
    '................',
  ],
});

// Noctrium totem: a narrow bar of the hard metal, pointed at both ends, and two long thin bones crossed steeply in
// front of it, so the totem stands taller than it is wide.
icon('noctrium_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', t: 'clay.dk', r: 'noct.hi', p: 'noct.lt', q: 'noct.face', S: 'noct.sh', D: 'noct.dk' },
  px: [
    '................',
    '...KK..KK..KK...',
    '..KbbKKrqKKccK..',
    '...KbcKpSKscK...',
    '...KbcKpSKscK...',
    '....KbcpSscK....',
    '....KbcqDscK....',
    '.....KbcscK.....',
    '.....KcstsK.....',
    '....KcsqDtsK....',
    '...KcsKqDKtsK...',
    '...KcsKqDKtsK...',
    '..KcsKKqDKKtsK..',
    '..KssKKqDKKttK..',
    '...KK..KK..KK...',
    '................',
  ],
});

// Aether totem: the billet is an open frame, tall, with the sky through it, and the bones lie long and flat across
// it, light enough to be carried in one hand.
icon('aether_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '..KKKHLLFFLKKK..',
    '.KbcKLKKKKFKscK.',
    '..KbcLK..KFscK..',
    '...KKLK..KFKK...',
    '....KLK..KFK....',
    '....KFK..KSK....',
    '...KKFK..KSKK...',
    '..KcsFK..KSssK..',
    '.KcsKFKKKKSKssK.',
    '..KKKSSSSSSKKK..',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// Prism totem: a crystal stands up through a small block of the metal, and the bones cross low behind the block.
icon('prism_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', H: 'prism.hi', L: 'prism.lt', F: 'prism.face', n: 'prism.face', m: 'prism.sh', o: 'prism.dk' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '.....KHLFLK.....',
    '..KK.KLLFFK.KK..',
    '.KbcKKLFmFKKscK.',
    '..KbcKLFmFKscK..',
    '...KbcLFmFscK...',
    '....KnnnmmmK....',
    '....KnmmmmmK....',
    '....KmmoommK....',
    '....KooooooK....',
    '....KcsKKssK....',
    '...KcsK..KssK...',
    '....KK....KK....',
    '................',
  ],
});

// Eclipse totem: the billet is a crescent cradling the crossing of the bones, a seam of lees running through it, and
// each bone banded once in the violet.
icon('eclipse_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', v: 'eclipse.lt', w: 'eclipse.face', H: 'eclipse.hi', L: 'eclipse.lt', F: 'eclipse.face', S: 'eclipse.sh', D: 'eclipse.dk' },
  px: [
    '................',
    '..KK........KK..',
    '.KbcK......KscK.',
    '..KbcK....KscK..',
    '...KvvK..KwwK...',
    '...KKbcKKscKK...',
    '..KHLKbcscKFLK..',
    '..KLFSKbcKSSFK..',
    '..KLFSbcscSSFK..',
    '...KFSSSSSSSK...',
    '...KKDDDDDDKK...',
    '..KbcKKKKKKscK..',
    '.KbcK......KscK.',
    '..KK........KK..',
    '................',
    '................',
  ],
});

// Cairn totem: two dressed stone rods, cut square, crossed behind a little cairn of three stones, the middle stone
// cut with a line that holds the ember's light.
icon('cairn_totem', {
  pal: { K: 'root.0', G: 'stone.lt', g: 'stone.face', h: 'stone.sh', a: 'stone.lt', b: 'stone.face', c: 'stone.sh', d: 'stone.dk', y: 'ember.hi' },
  px: [
    '................',
    '..KK........KK..',
    '.KGgK......KhgK.',
    '..KGgKKKKKKhgK..',
    '...KGgaabbhgK...',
    '....KgddddhK....',
    '....KaaabbbK....',
    '....KabyycbK....',
    '...KgddddddhK...',
    '...KaaaabbbbK...',
    '...KabbbcccbK...',
    '..KGddddddddgK..',
    '.KGgKKKKKKKKhgK.',
    '..KK........KK..',
    '................',
    '................',
  ],
});

// ---- melee armour, helm ----

// An iron helm: a forged dome riveted along its brow band, a nasal bar down between the eyes, cheek guards stepping
// down at each side with the neck open between them.
icon('iron_melee_0', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KLLLFFFK....',
    '...KLHFFSSLFK...',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '.KLLHLHLFLFLFFK.',
    '.KLFKKKLFKKKSFK.',
    '.KLFK.KLFK.KSFK.',
    '.KLFFKKSSKKSSFK.',
    '.KLFFK.KK.KSSFK.',
    '.KLFSK....KSSFK.',
    '..KSK......KSK..',
    '...K........K...',
    '................',
    '................',
  ],
});

// A lumenite helm: cleaved from the gem in flats, its top cut square with a low ridge on it, the sides straight, a
// T of open face cut through the front, the cheeks squared off below.
icon('lumenite_melee_0', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '......KKKK......',
    '....KKHLSFKK....',
    '...KHLLLSSSFK...',
    '..KHLLLLSSSSFK..',
    '..KLLLLLSSSSSK..',
    '..KLLKKKKKKSSK..',
    '..KLLLKLSKSSSK..',
    '..KLLLKLSKSSSK..',
    '..KLLLKLSKSSSK..',
    '..KLLLKKKKSSSK..',
    '..KSSSK..KSSSK..',
    '...KKK....KKK...',
    '................',
    '................',
    '................',
  ],
});

// A cinder helm: a heavy great helm of the dark metal, round on top, a thick brow over a sight sunk in its shadow, the
// brow's edge still hot, a bar of the metal down the middle of the face and the jaw drawn in under it.
icon('cinder_melee_0', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KFFFSSSK....',
    '...KFSSSDDDSK...',
    '..KFSSSSDDDDSK..',
    '.KFSSSSDDDDDDSK.',
    '.KLLLLLDDLLLLLK.',
    '.KDKKKKDDKKKKDK.',
    '.KFSSSSDDDDDDSK.',
    '.KFSSSSDDDDDDSK.',
    '..KFSSSDDDDDSK..',
    '...KDDDDDDDDK...',
    '....KKKKKKKK....',
    '................',
    '................',
  ],
});

// An umbrite helm: a round dome of the hollow metal with a thin fin of it standing up over the crown, a sight across
// it, and cheek pieces that curl outward at the jaw into hooks that show their hollow.
icon('umbrite_melee_0', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '.....KKLFKK.....',
    '....KLLLFFFK....',
    '...KLFFFSSSFK...',
    '..KLFFFFSSSSFK..',
    '..KLKKKKKKKKFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFKKKKSSFK..',
    '.KLDSK....KSDFK.',
    '.KDKK......KKDK.',
    '..K..........K..',
    '................',
    '................',
  ],
});

// A noctrium helm: narrow and hard, drawn up into a tall point over the crown, a thin sight, and the cheek pieces
// drawn down to two long points with the throat open between them.
icon('noctrium_melee_0', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '.....KLLFFK.....',
    '.....KLFSFK.....',
    '....KLFFSSFK....',
    '...KLFFFSSSFK...',
    '...KLKKKKKKFK...',
    '...KLFFFSSSFK...',
    '...KLFFKKSSFK...',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '....KSK..KSK....',
    '.....K....K.....',
    '................',
    '................',
  ],
});

// An aether helm: a light round cap, two thin wings of the metal swept up from its sides, the face open under a thin
// brow band, cheek bars of the metal down each side.
icon('aether_melee_0', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh' },
  px: [
    '................',
    '..K..........K..',
    '.KHK.KKKKKK.KLK.',
    '.KLKKLLLFFFKKFK.',
    '.KLLLFFFSSSFFFK.',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLLLLLFFFFFK..',
    '..KLKKKKKKKKFK..',
    '..KLK......KFK..',
    '..KLFK....KSFK..',
    '...KK......KK...',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A prism helm: a round helm with one spire of the islands' crystal grown up through the crown, the metal closed round
// its foot, the face open under the brow.
icon('prism_melee_0', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KcdK......',
    '.....KccddK.....',
    '....KKccddKK....',
    '...KLLccddFFK...',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFKKKKKKSFK..',
    '..KLFK....KSFK..',
    '..KLFFK..KSSFK..',
    '..KSSSK..KSSSK..',
    '...KKK....KKK...',
    '................',
    '................',
    '................',
  ],
});

// An eclipse helm: violet iron veined with lees down the middle, a crescent rising off it with its two horns curving
// in over the crown, a dark sight across it and the cheeks closing below.
icon('eclipse_melee_0', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '..KK........KK..',
    '.KHLK......KFLK.',
    '.KLK..KKKK..KFK.',
    '.KLLKKvvLLKKFFK.',
    '..KLLLFvLSFFFK..',
    '..KLFFFFSSSSFK..',
    '..KLKKKKKKKKFK..',
    '..KLFFFvLSSSFK..',
    '..KLFFFFSSSSFK..',
    '...KLFFFSSSFK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// ---- melee armour, chest ----

// Iron cuirass: a forged breastplate with square pauldrons riveted at the shoulder, narrowing to the waist, two
// lames of fauld below.
icon('iron_melee_1', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', l: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KHLLKK..KKFFLK.',
    '.KLFFLLKKFFFFFK.',
    '.KlHFFLLFFFFLSK.',
    '.KlFFFFFFFFFFSK.',
    '..KKlFFFFFFSKK..',
    '...KlFFFFFFSK...',
    '...KlFFFFFFSK...',
    '...KlFFFFFFSK...',
    '....KlFFFFSK....',
    '....KlFFFFSK....',
    '...KSSSSSSSSK...',
    '...KDDDDDDDDK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// Lumenite cuirass: cleaved from one stone, the shoulders drawn out to points over the arms, the plate cut in under
// them and drawn down to a point at the belly, the lit flats and the shaded ones meeting at a ridge.
icon('lumenite_melee_1', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '..KKKHLLSSFKKK..',
    '.KHLLLLFFSSSSFK.',
    '..KLLLLFFSSSSK..',
    '..KLLLLFFSSSSK..',
    '..KLLLLFFSSSSK..',
    '..KLLLLFFSSSSK..',
    '...KLLLFFSSSK...',
    '...KLLLFFSSSK...',
    '....KLLFFSSK....',
    '....KLLFFSSK....',
    '.....KLFFSK.....',
    '......KFFK......',
    '.......KK.......',
    '................',
  ],
});

// Cinder cuirass: heavy and broad, round pauldrons hung low over the shoulders, a thick collar, and a wide plate in
// thick lames whose lowest lip is still hot from the forge.
icon('cinder_melee_1', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '.....KKKKKK.....',
    '..KKKFFFSSSKKK..',
    '.KFFFSSSDDDSSSK.',
    '.KFSSSSSDDDDDSK.',
    '.KSSDSSSDDDDDDK.',
    '.KDDDSSSDDDDDDK.',
    '..KDDDDDDDDDDK..',
    '..KSSSSSDDDDDK..',
    '..KSSSSSDDDDDK..',
    '..KDDDDDDDDDDK..',
    '..KSSSSSDDDDDK..',
    '..KLLLLLLLLLLK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// Umbrite cuirass: grown round like a barrel, the hollow showing as a dark channel down the middle of the front, and
// pauldrons that curl up at the shoulder like the hollow's horns.
icon('umbrite_melee_1', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '..K..........K..',
    '.KHK..KKKK..KLK.',
    '.KLFKKLLFFKKSFK.',
    '.KLFFLFFSSFSSFK.',
    '..KLFFFFSSSSFK..',
    '..KLFFFDDSSSFK..',
    '.KLFFFFDDSSSSFK.',
    '.KLFFFFDDSSSSFK.',
    '.KLFFFFDDSSSSFK.',
    '..KLFFFDDSSSFK..',
    '...KLFFFSSSFK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// Noctrium cuirass: long and narrow, a high collar, a spike standing up off each shoulder, the plate drawn down to a
// point below the waist.
icon('noctrium_melee_1', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh' },
  px: [
    '................',
    '..K...KKKK...K..',
    '.KHK.KLLFFK.KLK.',
    '..KLKKLFSFKKFK..',
    '..KLLLLFSFFFFK..',
    '...KLFFFSSSFK...',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '.....KLFSFK.....',
    '......KFSK......',
    '.......KK.......',
    '................',
  ],
});

// Aether cuirass: open work, a breastplate of the light metal over three ribs hung from a long spine, the sky between
// them, thin straps at the shoulder.
icon('aether_melee_1', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh' },
  px: [
    '................',
    '...KK......KK...',
    '..KHLK....KFLK..',
    '..KLLKKKKKKFFK..',
    '.KLLFFFFSSSSFFK.',
    '.KLFFFFFSSSSSFK.',
    '..KKKKKLFKKKKK..',
    '..KLFFFFSSSSFK..',
    '...KKKKLFKKKK...',
    '..KLFFFFSSSSFK..',
    '...KKKKLFKKKK...',
    '..KLFFFFSSSSFK..',
    '...KKKKLFKKKK...',
    '......KFSK......',
    '.......KK.......',
    '................',
  ],
});

// Prism cuirass: a plate with square shoulders cut in under the arms, one long shard of the islands' crystal grown up
// through the middle of it and standing above the collar, and two more out at the hips.
icon('prism_melee_1', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '..KKKKKcdKKKKK..',
    '.KLLLLccddFFFFK.',
    '.KLFFFccddSSSFK.',
    '.KSSFFFcdSSSSSK.',
    '..KKLFFcdSSFKK..',
    '...KLFFcdSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '..KcLFFFSSSFdK..',
    '.KccSSSSSSSSddK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// Eclipse cuirass: a broad gorget of the violet iron cut to a crescent whose horns stand up beside the throat, a lees
// vein along it, over a long narrow plain plate.
icon('eclipse_melee_1', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '....K......K....',
    '...KHK....KLK...',
    '..KKLLKKKKFFKK..',
    '.KHLLLvvLLFFFLK.',
    '.KLLFFLLFFSSFFK.',
    '..KSLLLLFFFFSK..',
    '...KKLFFSSFKK...',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
  ],
});

// ---- melee armour, legs ----

// Iron cuisses: straight forged plates under a riveted hip band, a round knee cop standing out at each knee, the
// sabatons stepping out at the foot.
icon('iron_melee_2', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', l: 'iron.lt', F: 'iron.face', S: 'iron.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KLLLLLLLLLLK..',
    '..KlHFFFFFFLSK..',
    '..KlFFFFFFFFSK..',
    '..KlFFSKKSFFSK..',
    '..KlFFSKKSFFSK..',
    '..KlFFSKKSFFSK..',
    '.KHLFFSKKSFFLLK.',
    '.KlSSSSKKSSSSSK.',
    '..KlFFSKKSFFSK..',
    '..KlFFSKKSFFSK..',
    '..KlFFSKKSFFSK..',
    '.KlFFFSKKSFFFSK.',
    '..KKKKK..KKKKK..',
    '................',
  ],
});

// Lumenite cuisses: two long flats of the gem cleaved to points, wide at the hip and narrowing to a sharp end at the
// shin, the lit flat and the shaded one meeting at a ridge.
icon('lumenite_melee_2', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KHLLLLLFFFFFLK.',
    '.KLLLLFFSSFFFFK.',
    '.KLLLFFFSSSFFFK.',
    '.KLLFFFSSSSSFFK.',
    '.KLLFFSKKSSSFFK.',
    '.KLLFSK..KSSFFK.',
    '.KLLFSK..KSSFFK.',
    '..KLSK....KSFK..',
    '..KLSK....KSFK..',
    '..KLSK....KSFK..',
    '..KSK......KSK..',
    '..KSK......KSK..',
    '...K........K...',
    '................',
  ],
});

// Cinder tassets: a heavy skirt of overlapping plates hung from the belt and flaring to mid thigh, its bottom lip
// still hot, and short thick legs in wide boots below it.
icon('cinder_melee_2', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KFFFFSSSSK...',
    '..KFSSSSDDDDSK..',
    '.KFSSSSSDDDDDSK.',
    '.KFSSDSSDDDDDSK.',
    '.KFSSDSSDDDDDSK.',
    '.KFSSDSSDDDDDSK.',
    '.KLLLLLLLLLLLLK.',
    '..KKSDKKKKDDKK..',
    '...KSDK..KDDK...',
    '...KSDK..KDDK...',
    '..KSSDK..KDDDK..',
    '..KDDDK..KDDDK..',
    '...KKK....KKK...',
    '................',
  ],
});

// Umbrite greaves: grown curved, bowing out at the knee like the hollow's stems, a dark channel down each where the
// metal is hollow, the feet turned out.
icon('umbrite_melee_2', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '..KLFFFFSSSSFK..',
    '..KLFDFKKSDSFK..',
    '..KLDFK..KSDFK..',
    '.KLDFK....KSDFK.',
    '.KLDFK....KSDFK.',
    '.KLDFK....KSDFK.',
    '.KLDFK....KSDFK.',
    '..KLDFK..KSDFK..',
    '..KLDFK..KSDFK..',
    '..KLDFK..KSDFK..',
    '.KLLSK....KSFFK.',
    '..KKK......KKK..',
    '................',
  ],
});

// Noctrium cuisses: narrow and hard, close to the leg from a narrow hip, a spike standing out at each knee, each leg
// drawn down to a long point.
icon('noctrium_melee_2', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KHLLLFFFLK...',
    '...KLFFFSSSFK...',
    '...KLFFKKSSFK...',
    '...KLFSKKSSFK...',
    '...KLFSKKSSFK...',
    '..KHLFSKKSSFLK..',
    '...KLFSKKSSFK...',
    '...KLFSKKSSFK...',
    '...KLFSKKSSFK...',
    '...KLSK..KSFK...',
    '...KLSK..KSFK...',
    '....KSK..KSK....',
    '.....K....K.....',
    '................',
  ],
});

// Aether legs: open work, a hoop of the light metal at the thigh, the knee and the shin, each hung from a single rod,
// the legs set wide.
icon('aether_melee_2', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '.KLLFFFFSSSSFFK.',
    '..KLKKKKKKKKFK..',
    '.KLLFFK..KSSFFK.',
    '.KFFSSK..KSSSSK.',
    '..KLKK....KKFK..',
    '.KLLFFK..KSSFFK.',
    '.KFFSSK..KSSSSK.',
    '..KLKK....KKFK..',
    '.KLLFFK..KSSFFK.',
    '.KFFSSK..KSSSSK.',
    '..KFKK....KKSK..',
    '...K........K...',
    '................',
  ],
});

// Prism cuisses: narrow plates with the islands' crystal grown through them, standing out in shards at the hip and
// the knee.
icon('prism_melee_2', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KcLLLLFFFFdK..',
    '.KccFFFFSSSSddK.',
    '..KKLFSKKSSFKK..',
    '...KLFSKKSSFK...',
    '..KcLFSKKSSFdK..',
    '.KccLFSKKSSFddK.',
    '..KKLFSKKSSFKK..',
    '...KLFSKKSSFK...',
    '...KLFSKKSSFK...',
    '...KLFSKKSSFK...',
    '..KLFFSKKSSSFK..',
    '...KKKK..KKKK...',
    '................',
  ],
});

// Eclipse tassets: two crescents of the violet iron hung over the thighs, a lees vein through each, and slim greaves
// below set wide, the stance of someone braced.
icon('eclipse_melee_2', {
  pal: { K: 'root.0', H: 'eclipse.hi', L: 'eclipse.lt', F: 'eclipse.face', S: 'eclipse.sh', v: 'eclipse.lt' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KLLLLLFFFFFK..',
    '.KHLFFFFSSSSFLK.',
    '.KLFFFvFSLSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '.KSSFFSKKSSSSSK.',
    '..KSSSK..KSSSK..',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '..KLFK....KSFK..',
    '..KLFK....KSFK..',
    '.KLFK......KSFK.',
    '.KSSSK....KSSSK.',
    '..KKK......KKK..',
    '................',
  ],
});

// ---- ranged armour, hood ----

// An iron-brimmed hood: grey cloth cut to a peak, a riveted iron band round the face that stands out at the sides as a
// short brim, the face in shadow under it, the drape falling close to the collar.
icon('iron_ranged_0', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk', P: 'stone.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KLFK......',
    '.....KLFSFK.....',
    '..KKKLFFSSFKKK..',
    '.KHLLHLLFFLFFLK.',
    '..KLFDDDDDDSFK..',
    '..KLFDPPPPDSFK..',
    '..KLFDPPPPDSFK..',
    '..KLFDPPPPDSFK..',
    '..KLFDPPPPDSFK..',
    '..KLFFDDDDSSFK..',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// A lumenite hood: a cowl stiffened with cleaved flats of the gem, cut to a point at the crown, widest at the cheek
// and cut in again to the throat, the face opening square in its shadow.
icon('lumenite_ranged_0', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh', D: 'lumen.dk', P: 'lumen.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KHFK......',
    '.....KLLSSK.....',
    '....KLLLSSSK....',
    '...KLLLLSSSSK...',
    '..KLLDDDDDDSSK..',
    '.KLLLDPPPPDSSSK.',
    '.KLLLDPPPPDSSSK.',
    '.KLLLDPPPPDSSSK.',
    '..KLLDPPPPDSSK..',
    '...KLLDDDDSSK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// A cinder hood: of char-dark hide, close and round over the head, the face deep in it, and a heavy drape spread wide
// over the shoulders, its hem still hot.
icon('cinder_ranged_0', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt', P: 'cinder.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KFFFSSSK....',
    '...KFSSSDDDSK...',
    '...KFDDDDDDSK...',
    '...KFDPPPPDSK...',
    '...KFDPPPPDSK...',
    '..KFSDPPPPDDSK..',
    '.KFSSSDDDDDDDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KLLLLLLLLLLLLK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// An umbrite hood: a broad brim stiffened with ribs of the hollow metal that stands out round the head like the cap of
// the hollow's fungus, the face deep in shadow under it, the cowl drawn close to the throat.
icon('umbrite_ranged_0', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk', P: 'umbra.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKLLLFFFKK...',
    '..KLLFFFSSSFFK..',
    '.KLFFFFFSSSSSFK.',
    '.KSSSSSSSSSSSSK.',
    '..KKLDDDDDDFKK..',
    '...KLDPPPPDFK...',
    '...KLDPPPPDFK...',
    '...KLFDDDDSFK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// A noctrium hood: tall and narrow, drawn up to a long point, close round a narrow face, the drape narrow on the
// shoulders.
icon('noctrium_ranged_0', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', D: 'noct.dk', P: 'noct.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '......KLFK......',
    '.....KLFSFK.....',
    '....KLFFSSFK....',
    '....KLDDDDFK....',
    '...KLFDPPDSFK...',
    '...KLFDPPDSFK...',
    '...KLFDPPDSFK...',
    '...KLFFDDSSFK...',
    '...KLFFFSSSFK...',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
  ],
});

// An aether hood: a short light hood of the islands' cloth open round the face, and two long tails of it hanging down
// in front, apart.
icon('aether_ranged_0', {
  pal: { K: 'root.0', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', D: 'aether.dk', P: 'aether.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KLLLFFFK....',
    '...KLFFFSSSFK...',
    '..KLFFFFSSSSFK..',
    '..KLFDDDDDDSFK..',
    '..KLFDPPPPDSFK..',
    '..KLFFDDDDSSFK..',
    '..KLFSKKKKSSFK..',
    '..KLFK....KSFK..',
    '..KLFK....KSFK..',
    '..KSSK....KSSK..',
    '...KK......KK...',
    '................',
    '................',
  ],
});

// A prism hood: square-cut and stiff, a shard of the islands' crystal set at the brow and standing up above the
// crown, the face square in its shadow, the drape cut straight off at the collar.
icon('prism_ranged_0', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', D: 'prism.dk', P: 'prism.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KcdK......',
    '..KKKKccddKKKK..',
    '.KLLLLccddFFFFK.',
    '.KLFFFFcdSSSSFK.',
    '.KLFDDDDDDDDSFK.',
    '.KLFDPPPPPPDSFK.',
    '.KLFDPPPPPPDSFK.',
    '.KLFDPPPPPPDSFK.',
    '.KSSDDDDDDDDSSK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An eclipse hood: a cowl stiffened at the crown with a crescent of the violet iron whose two horns stand up over it,
// a lees vein in the crescent, the face deep in shadow.
icon('eclipse_ranged_0', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', P: 'eclipse.pit', v: 'eclipse.lt' },
  px: [
    '................',
    '...K........K...',
    '..KHK......KLK..',
    '..KLLKKKKKKFFK..',
    '..KLHvvvLLLLFK..',
    '..KLFFFFSSSSFK..',
    '..KLFSSSSSSSFK..',
    '..KLSPPPPPPSFK..',
    '..KLSPPPPPPSFK..',
    '..KLSPPPPPPSFK..',
    '..KLFSPPPPSSFK..',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// ---- ranged armour, jerkin ----

// Iron-strapped jerkin: grey cloth with short sleeves cut square, two leather straps crossed over the chest and
// riveted where they cross.
icon('iron_ranged_1', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', t: 'timber.face', u: 'timber.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KLLLKKKKFFFK..',
    '.KLFtFFFSSSuSFK.',
    '.KLFFtFFSSuSSFK.',
    '.KLLFFtFSuSSFFK.',
    '..KLFFFHLSSSFK..',
    '..KLFFtFSuSSFK..',
    '..KLFtFFSSuSFK..',
    '..KLtFFFSSSuFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// Lumenite jerkin: sleeveless, a cleaved flat of the gem standing at each shoulder, an open neck, and the body drawn
// down to a pointed hem.
icon('lumenite_ranged_1', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KHLK......KFLK.',
    '.KLLLK....KFFFK.',
    '.KLFFLKKKKFSSFK.',
    '.KLFFFLLFFSSSFK.',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '...KLFFFSSSFK...',
    '....KLFFSSFK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// Cinder jerkin: a heavy hood folded down into a thick collar round the neck, long sleeves hanging free of a short
// body, the hems singed and hot.
icon('cinder_ranged_1', {
  pal: { K: 'root.0', L: 'cinder.lt', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KFFFKKSSSK...',
    '..KFSSSSDDDDSK..',
    '.KFFDDDDDDDDSSK.',
    '.KFKFSSSDDDSKSK.',
    '.KFKFSSSDDDSKSK.',
    '.KFKFSSSDDDSKSK.',
    '.KFKLLLLLLLLKSK.',
    '.KFKKKKKKKKKKSK.',
    '.KFK........KSK.',
    '.KLK........KLK.',
    '..K..........K..',
    '................',
    '................',
    '................',
  ],
});

// Umbrite jerkin: round and broad in the shoulder, and its skirt cut away in a curve up the middle like the mouth of
// the hollow, so it falls in two rounded flaps.
icon('umbrite_ranged_1', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '..KKLLLKKFFFKK..',
    '.KLLFFFKKSSSFFK.',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '.KLFFFFFSSSSSFK.',
    '.KLFFSKKKKSSSFK.',
    '.KSSKK....KKSSK.',
    '..KK........KK..',
    '................',
    '................',
  ],
});

// Noctrium jerkin: a long narrow coat with a high standing collar and narrow shoulders, split up the front of the
// skirt into two tails.
icon('noctrium_ranged_1', {
  pal: { K: 'root.0', L: 'noct.lt', F: 'noct.face', S: 'noct.sh' },
  px: [
    '................',
    '.....KK..KK.....',
    '....KLLKKFFK....',
    '...KKLFKKSFKK...',
    '..KLLFFFSSSFFK..',
    '..KLFFFFSSSSFK..',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFKKSSFK...',
    '...KLFFKKSSFK...',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '....KK....KK....',
    '................',
  ],
});

// Aether jerkin: a short light vest of the islands' cloth on narrow straps, cut deep under the arm, open down the
// front and laced across it with cord.
icon('aether_ranged_1', {
  pal: { K: 'root.0', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', t: 'straw.lt' },
  px: [
    '................',
    '...KK......KK...',
    '..KLLK....KFFK..',
    '..KLLK....KFFK..',
    '..KLFFK..KSSFK..',
    '..KLFFtKKtSSFK..',
    '.KLLFFFKKSSSFFK.',
    '.KLFFFFttSSSSFK.',
    '.KLFFFFKKSSSSFK.',
    '.KLFFFFttSSSSFK.',
    '.KSSSSSKKSSSSSK.',
    '..KKKKK..KKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Prism jerkin: a shard of crystal grown out at the collar like a brooch, close and long in the waist, and a flared
// skirt below.
icon('prism_ranged_1', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '...KKKKcdKKKK...',
    '..KLLLccddFFFK..',
    '.KLLFFFcdSSSFFK.',
    '..KLFFFFSSSSFK..',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '..KLFFFFSSSSFK..',
    '.KLFFFFFSSSSSFK.',
    '.KSSSSSSSSSSSSK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// Eclipse jerkin: narrow at the shoulder with a high collar, a crescent of the violet iron worked across the breast,
// and long sleeves that open wider than the body at the cuff.
icon('eclipse_ranged_1', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk' },
  px: [
    '................',
    '......KKKK......',
    '....KKLLFFKK....',
    '...KLLFFSSFFK...',
    '..KLFFFFSSSSFK..',
    '..KHFFFFSSSSLK..',
    '..KLHFFFSSSLFK..',
    '..KLFHHHLLLSFK..',
    '.KLLFFFFSSSSFFK.',
    '.KLFFFFFSSSSSFK.',
    '.KLFSFFFSSSSSFK.',
    '.KSSKSSSSSSKSSK.',
    '..KK.KKKKKK.KK..',
    '................',
    '................',
    '................',
  ],
});

// ---- ranged armour, rlegs ----

// Iron-studded legs: chaps of iron-grey hide hung from a riveted belt, covering only the outside of each leg so the
// fork stands wide open, a stud at each knee.
icon('iron_ranged_2', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', t: 'timber.face', u: 'timber.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KHLLLLLFFFFFLK.',
    '.KtuHuuuuuuLuuK.',
    '.KLFSKKKKKKSSFK.',
    '.KLFSK....KSSFK.',
    '.KLFSK....KSSFK.',
    '.KLFSK....KSSFK.',
    '.KLHSK....KSLFK.',
    '.KLFSK....KSSFK.',
    '.KLFSK....KSSFK.',
    '.KLFSK....KSSFK.',
    '.KLFSK....KSSFK.',
    '.KLLSK....KSFFK.',
    '..KKK......KKK..',
    '................',
  ],
});

// Lumenite legs: close leggings, a flat of the gem cleaved to a wing and sewn over each thigh so it stands out at
// the hip, thin down the shin to a small cuff.
icon('lumenite_ranged_2', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '.KHLFFFFSSSSFLK.',
    '.KLLFFFKKSSSFFK.',
    '.KLFFSK..KSSSFK.',
    '..KLFSK..KSSFK..',
    '...KLSK..KSFK...',
    '...KLSK..KSFK...',
    '...KLSK..KSFK...',
    '...KLSK..KSFK...',
    '...KLSK..KSFK...',
    '...KLSK..KSFK...',
    '..KLSSK..KSSFK..',
    '...KKK....KKK...',
    '................',
  ],
});

// Cinder legs: thick breeches gone dark with char, cut full to the knee where the hems are still hot, and heavy
// boots below on short shins.
icon('cinder_ranged_2', {
  pal: { K: 'root.0', L: 'cinder.lt', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', t: 'timber.face', u: 'timber.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KFFFFFFSSSSSSK.',
    '.KtuuuuuuuuuuuK.',
    '.KFSSSSSDDDDDSK.',
    '.KFSSSDKKDDDDSK.',
    '.KFSSDK..KDDDSK.',
    '.KFSSDK..KDDDSK.',
    '.KFSSDK..KDDDSK.',
    '.KLLLLK..KLLLLK.',
    '..KSDK....KDDK..',
    '..KSDKK..KKDDK..',
    '.KFSSDDKKDDDDSK.',
    '.KDDDDDKKDDDDDK.',
    '..KKKKK..KKKKK..',
    '................',
  ],
});

// Umbrite legs: leggings narrow at the hip that bag out over the knee and are bound at the ankle with a ring of the
// hollow metal.
icon('umbrite_ranged_2', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KHLLLFFFLK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '..KLFFSKKSSSFK..',
    '.KLFFSK..KSSSFK.',
    '.KLFFSK..KSSSFK.',
    '.KLFFSK..KSSSFK.',
    '.KLFFSK..KSSSFK.',
    '..KHLK....KFLK..',
    '..KLSK....KSFK..',
    '..KLSK....KSFK..',
    '..KSSSK..KSSSK..',
    '...KKK....KKK...',
    '................',
  ],
});

// Noctrium legs: leggings drawn narrow and wound tight with strips down the shin, the legs close together, shod with
// long noctrium points that turn out at the toe.
icon('noctrium_ranged_2', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', t: 'timber.face', u: 'timber.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KHLLLFFFLK...',
    '...KLFFFSSSFK...',
    '...KLFFKKSSFK...',
    '....KLSKKSFK....',
    '....KtuKKuuK....',
    '....KLSKKSFK....',
    '....KLtKKuFK....',
    '....KLSKKSFK....',
    '....KtSKKSuK....',
    '...KKLSKKSFKK...',
    '..KHLFSKKSSFLK..',
    '.KHLSSK..KSSFLK.',
    '..KKKK....KKKK..',
    '................',
  ],
});

// Aether legs: breeches to the knee, and below it only a lacing rod of the light metal down the outside of the shin
// to a band at the ankle, the shin open.
icon('aether_ranged_2', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', t: 'timber.face', u: 'timber.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '..KLFFFFSSSSFK..',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFSKKSSSSFK.',
    '.KLFFFSKKSSSSFK.',
    '.KLFFSK..KSSSFK.',
    '.KttuuK..KuuuuK.',
    '.KLKKK....KKKFK.',
    '.KLK........KFK.',
    '.KLKK......KKFK.',
    '.KLFFK....KSSFK.',
    '..KKK......KKK..',
    '................',
    '................',
  ],
});

// Prism legs: trousers narrow at the hip that widen to the ankle, two crystals grown out through the outer seam of
// each leg.
icon('prism_ranged_2', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', H: 'prism.hi', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KHLLFFLK....',
    '....KLFFSSFK....',
    '...KLFFFSSSFK...',
    '...KLFSKKSSFK...',
    '..KcLFK..KSFdK..',
    '.KccLFK..KSFddK.',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '.KcLFK....KSFdK.',
    '.KcLFK....KSFdK.',
    '.KLFFSK..KSSSFK.',
    '.KSSSSK..KSSSSK.',
    '..KKKK....KKKK..',
    '................',
  ],
});

// Eclipse legs: leggings set apart under a belt plate of the violet iron cut to a crescent, its horns standing up at
// both hips, a lees vein along it.
icon('eclipse_ranged_2', {
  pal: { K: 'root.0', H: 'eclipse.hi', L: 'eclipse.lt', F: 'eclipse.face', S: 'eclipse.sh', v: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '..K..........K..',
    '.KHKKKKKKKKKKLK.',
    '.KLFLLLLFFFFSFK.',
    '.KSvFFFFSSSSLSK.',
    '..KSSSSKKSSSSK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '.KLFFSK..KSSSFK.',
    '..KKKK....KKKK..',
    '................',
  ],
});

// ---- magic armour, circlet ----

// An iron circlet: a plain forged ring seen from a little above, riveted at the front where a square-set grey stone
// sits in a raised collet.
icon('iron_magic_0', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', g: 'stone.hi', h: 'stone.lt' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKLLLFFFKK...',
    '..KLLKKKKKKFFK..',
    '.KLLK......KFFK.',
    '.KLFK..KK..KSFK.',
    '.KLFFKKLFKKSSFK.',
    '..KFFHLghFLSSK..',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// A lumenite circlet: cleaved flat into an eight-sided ring, three points of the gem standing up over the brow, the
// tallest in the middle.
icon('lumenite_magic_0', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KHFK......',
    '....K.KLSK.K....',
    '...KLKKLSKKSK...',
    '...KLLLLSSSSK...',
    '..KLLKKKKKKSSK..',
    '.KLLK......KSSK.',
    '.KLFK......KFSK.',
    '.KLFKKKKKKKKFSK.',
    '.KLLLLLHFSSSSSK.',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// A cinder circlet: a thick heavy band worn low, three rows deep at the front, its upper rim still hot, an ember set
// low in the middle of the band.
icon('cinder_magic_0', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt', y: 'ember.lt', o: 'ember' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKLLLLLLLLKK..',
    '.KLLKKKKKKKKLLK.',
    '.KFSK......KDSK.',
    '.KFSKKKKKKKKDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KSSSSSyoDDDDDK.',
    '..KDDDDDDDDDDK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// An umbrite circlet: a narrow ring of the hollow metal whose sides grow out into two horns that curl back and down
// past the temples.
icon('umbrite_magic_0', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', g: 'umbra.hi' },
  px: [
    '................',
    '................',
    '................',
    '..KK........KK..',
    '.KLLKKKKKKKKFFK.',
    'KLKKLLLLFFFFKKFK',
    '.KLKLKKKKKKFKFK.',
    '.KLLK......KFFK.',
    '..KKFK....KSKK..',
    '...KFFKKKKSSK...',
    '...KFFLggFSSK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// A noctrium circlet: a narrow band with long thin points standing up all round it like a crown of thorns, hard and
// sharp.
icon('noctrium_magic_0', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', g: 'noct.hi' },
  px: [
    '................',
    '....K..KK..K....',
    '...KHKKHLKKLK...',
    '...KLKKLFKKFK...',
    '...KLKKLFKKFK...',
    '..KLLLLLFFFFFK..',
    '..KLKKKKKKKKFK..',
    '..KLK......KFK..',
    '..KLFKKKKKKSFK..',
    '..KLFFLggFSSFK..',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An aether circlet: a thin light ring with a wing of the metal swept up from each side, open work through the wing.
icon('aether_magic_0', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', g: 'aether.hi' },
  px: [
    '................',
    '..K..........K..',
    '.KHK........KLK.',
    '.KLLK......KFFK.',
    '.KLKLKKKKKKFKFK.',
    '.KLLKLLLFFFKFFK.',
    '..KLLKKKKKKFFK..',
    '..KLK......KFK..',
    '..KLFKKKKKKSFK..',
    '..KLFFLggFSSFK..',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A prism circlet: a narrow plain ring, and at the front of it one long crystal of the islands grown up through the
// band and standing above the crown, a smaller one at each side of it.
icon('prism_magic_0', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KcdK......',
    '......KcdK......',
    '.....KKcdKK.....',
    '....KLLcdFFK....',
    '...KLKKcdKKFK...',
    '..KLKKdcddKKFK..',
    '..KLKddcdddKFK..',
    '..KLFddcdddSFK..',
    '..KLFFFFSSSSFK..',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// An eclipse circlet: a ring with a crescent of the violet iron standing up at the brow, its two horns turned up and
// in, a lees vein along it.
icon('eclipse_magic_0', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '.....K....K.....',
    '....KHK..KLK....',
    '....KLKKKKFK....',
    '...KKLLLFFFKK...',
    '..KLLKvvLLKFFK..',
    '.KLLK.KKKK.KFFK.',
    '.KLFK......KSFK.',
    '.KLFKKKKKKKKSFK.',
    '.KLFFFFFSSSSSFK.',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// ---- magic armour, robe ----

// An iron-clasped robe: grey cloth with its hood up, drawn to a peak, wide sleeves falling square from the shoulder
// almost to the hem, a belt closed with a forged iron buckle, the skirt straight to the foot.
icon('iron_magic_1', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk', t: 'timber.sh', u: 'timber.dk', P: 'stone.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KLFK......',
    '.....KLFSFK.....',
    '...KKLDPPDFKK...',
    '..KLLFDPPDSFFK..',
    '.KLLFFFFSSSSFFK.',
    '.KLFKLFFSSFKSFK.',
    '.KLFKLFFSSFKSFK.',
    '.KLFKtHHLLuKSFK.',
    '.KLFKLFFSSFKSFK.',
    '.KLFKLFFSSFKSFK.',
    '.KSSKLFFSSFKSSK.',
    '..KKKSSSSSSKKK..',
    '.....KKKKKK.....',
    '................',
  ],
});

// A lumenite robe: a stiff standing collar cleaved to two points of the gem, close short sleeves, and the hem cut to a
// long point in front.
icon('lumenite_magic_1', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '.....K....K.....',
    '....KHK..KLK....',
    '...KKLLKKFFKK...',
    '..KLLLFFSSFFFK..',
    '.KLFFFFFSSSSSFK.',
    '.KSSKFFFSSSKSSK.',
    '..KKKFFFSSSKKK..',
    '....KFFFSSSK....',
    '....KFFFSSSK....',
    '....KFFFSSSK....',
    '....KLFFSSFK....',
    '.....KLFSFK.....',
    '......KFSK......',
    '.......KK.......',
    '................',
  ],
});

// A cinder robe: heavy and dark, a thick hood fallen down behind the neck in a hump, short broad sleeves, and a long
// straight skirt whose hem is singed and still hot.
icon('cinder_magic_1', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KFFFFSSSSK...',
    '..KFSSSSDDDDSK..',
    '.KFSDDDDDDDDDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KLLFSSSDDDSLLK.',
    '..KKFSSSDDDSKK..',
    '...KFSSSDDDSK...',
    '...KFSSSDDDSK...',
    '...KFSSSDDDSK...',
    '...KFSSSDDDSK...',
    '...KFSSSDDDSK...',
    '...KLLLLLLLLK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// An umbrite robe: short and close in the body, the sleeves folded across the front, and below the waist its skirt
// opening out round and full like the cap of the hollow's fungus, the hem curled under.
icon('umbrite_magic_1', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KLLLFFFK....',
    '...KLFFFSSSFK...',
    '..KLFFFFSSSSFK..',
    '..KLFFSSSSSSFK..',
    '..KSSFFFSSSSSK..',
    '..KKLFFFSSSFKK..',
    '.KLLFFFFSSSSFFK.',
    '.KLFFFFFSSSSSFK.',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// A noctrium robe: long and narrow, close sleeves, a high standing collar, the skirt split at the front to the knee.
icon('noctrium_magic_1', {
  pal: { K: 'root.0', L: 'noct.lt', F: 'noct.face', S: 'noct.sh' },
  px: [
    '................',
    '.....KK..KK.....',
    '....KLLKKFFK....',
    '...KKLFKKSFKK...',
    '..KLLFFFSSSFFK..',
    '..KLFFFFSSSSFK..',
    '..KLFKFFSSKSFK..',
    '..KLFKFFSSKSFK..',
    '..KSSKFFSSKSSK..',
    '...KKKFFSSKKK...',
    '.....KFKKSK.....',
    '.....KFKKSK.....',
    '.....KFKKSK.....',
    '.....KSKKSK.....',
    '......K..K......',
    '................',
  ],
});

// An aether robe: light, short sleeves slit open along the arm, and the skirt slit up the front from the knee so it
// falls in two panels with the sky between.
icon('aether_magic_1', {
  pal: { K: 'root.0', L: 'aether.lt', F: 'aether.face', S: 'aether.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKLLLFFFKK...',
    '..KLLFFFSSSFFK..',
    '.KLFFFFFSSSSSFK.',
    '.KLKLKFFSSKFKFK.',
    '.KSKSKFFSSKSKSK.',
    '..K.KFFFSSSK.K..',
    '...KLFFFSSSFK...',
    '...KLFFKKSSFK...',
    '...KLFK..KSFK...',
    '..KLFK....KSFK..',
    '..KLFK....KSFK..',
    '..KSSK....KSSK..',
    '...KK......KK...',
    '................',
  ],
});

// A prism robe: a short cape of the islands' crystal plates over the shoulders, a narrow waist, and below it a skirt
// that flares wide at the hem.
icon('prism_magic_1', {
  pal: { K: 'root.0', c: 'prism.lt', d: 'prism.face', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', e: 'prism.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKcccdddKK...',
    '..KccdddeeeddK..',
    '.KcdddddeeeeedK.',
    '.KeeeeeeeeeeeeK.',
    '..KKKLFFSSFKKK..',
    '....KLFFSSFK....',
    '...KLFFFSSSFK...',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '.KSSSSSSSSSSSSK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// An eclipse robe: a crescent of the violet iron at the collar, and the robe falling from it in one long spreading
// cloak to a wide hem, a lees vein down each edge.
icon('eclipse_magic_1', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '....K......K....',
    '...KHKKKKKKLK...',
    '...KLHvvLLLFK...',
    '...KLFFFSSSFK...',
    '...KvFFFSSSLK...',
    '..KLvFFFSSSLFK..',
    '..KvFFFFSSSSLK..',
    '..KvFFFFSSSSLK..',
    '.KLvFFFFSSSSLFK.',
    '.KvFFFFFSSSSSLK.',
    '.KvFFFFFSSSSSLK.',
    '.KSSSSSSSSSSSSK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// ---- magic armour, skirt ----

// An iron-belted skirt: grey cloth falling straight in deep pleats from a waistband riveted with iron, long to the
// ankle, the hem cut square.
icon('iron_magic_2', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KLLLLFFFFK...',
    '...KDHDDDDLDK...',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KLFSFSSSSSFK..',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// A lumenite skirt: long panels stiffened with cleaved flats of the gem hung from a narrow waistband, each panel cut to
// a point, so the hem is a row of points.
icon('lumenite_magic_2', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KHLLSSFK....',
    '....KSSSSSSK....',
    '....KLLFFSSK....',
    '...KLLLFFSSSK...',
    '...KLLLFFSSSK...',
    '..KLLLLFFSSSSK..',
    '..KLLLLFFSSSSK..',
    '.KLLLLLFFSSSSSK.',
    '.KLLLLLFFSSSSSK.',
    '.KLSKLSKKSSKSSK.',
    '.KSKKSK..KSKKSK.',
    '..K..K....K..K..',
    '................',
    '................',
  ],
});

// A cinder skirt: short and heavy from a narrow belt, in two thick flounces, the lower standing out past the upper,
// each lip singed and still hot.
icon('cinder_magic_2', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '....KFFFSSSK....',
    '...KKDDDDDDKK...',
    '..KFSDSSDDDDSK..',
    '..KFSDSSDDDDSK..',
    '..KLLLLLLLLLLK..',
    '.KFSDSSDDDDDDSK.',
    '.KFSDSSDDDDDDSK.',
    '.KLLLLLLLLLLLLK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// An umbrite skirt: a narrow waistband, then the skirt belled out sharply over two hoops of the hollow metal and
// falling straight from the lower hoop, pleated between them.
icon('umbrite_magic_2', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KLLLFFFK....',
    '....KDDDDDDK....',
    '..KKLFSFSSSFKK..',
    '.KLDDDDDDDDDDFK.',
    '.KLFSFFSSSSSSFK.',
    '.KLFSFFSSSSSSFK.',
    '.KLDDDDDDDDDDFK.',
    '.KLFSFFSSSSSSFK.',
    '.KLFSFFSSSSSSFK.',
    '.KSSSSSSSSSSSSK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// A noctrium skirt: long and narrow, close from the waistband to the ankle, slit at the front, the hem drawn to a point
// at each side.
icon('noctrium_magic_2', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', D: 'noct.dk' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KHLLLFFFLK...',
    '...KDDDDDDDDK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFKKSSFK...',
    '...KLFFKKSSFK...',
    '..KLFFK..KSSFK..',
    '..KSKK....KKSK..',
    '...K........K...',
    '................',
    '................',
  ],
});

// An aether skirt: open work, a light waistband hung with separate strips of the islands' cloth, longest at the middle,
// the air between them.
icon('aether_magic_2', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', D: 'aether.dk' },
  px: [
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '..KDDDDDDDDDDK..',
    '..KLKKKLFKKKFK..',
    '..KLK.KLFK.KFK..',
    '..KLK.KLFK.KFK..',
    '..KSK.KLFK.KSK..',
    '...K..KLFK..K...',
    '......KLFK......',
    '......KSSK......',
    '.......KK.......',
    '................',
    '................',
    '................',
  ],
});

// A prism skirt: a short straight skirt from a plain waistband, and from its hem the islands' crystals hang in long
// points, grown through the cloth.
icon('prism_magic_2', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', D: 'prism.dk' },
  px: [
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KLLLLLFFFFFK..',
    '..KDDDDDDDDDDK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '..KSSSSSSSSSSK..',
    '..KcKKcKKdKKdK..',
    '..KcKKcKKdKKdK..',
    '...K.KcKKdK.K...',
    '......K..K......',
    '................',
    '................',
  ],
});

// An eclipse skirt: cut to a crescent, the hem rising up the front between two long points that fall at the sides, a
// lees vein along the hem.
icon('eclipse_magic_2', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '..KSSSSSSSSSSK..',
    '..KLFFFFSSSSFK..',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFvvLLSSSFK.',
    '.KLFvvKKKKLLSFK.',
    '.KLvKK....KKLFK.',
    '.KvK........KLK.',
    '.KvK........KLK.',
    '..K..........K..',
    '................',
    '................',
  ],
});

// ---- summon armour, mask ----

// An iron summoner's mask: a broad forged face plate, a brow ridge riveted across it, a ridge down the nose, two eye
// slots, cheek flanges riveted on at each side, and three breathing holes over a square chin.
icon('iron_summon_0', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KLLLLFFFFK...',
    '..KLFFFFSSSSFK..',
    '..KHLLLLFFFFLK..',
    '..KLDDDFSDDDFK..',
    '.KHLFFFLFSSSFLK.',
    '.KLLFFFLFSSSFFK.',
    '..KLFDFDDSDSFK..',
    '..KLFFFFSSSSFK..',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// A lumenite summoner's mask: cleaved from the gem in flats, six-sided, the eyes cut as two slanting slots, the chin
// cleaved to a point, a ridge down the middle where the lit flat meets the shaded one.
icon('lumenite_summon_0', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh', P: 'lumen.pit' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KHLLSSFK....',
    '...KHLLLSSSFK...',
    '..KHLLLLSSSSFK..',
    '.KLLLLLLSSSSSSK.',
    '.KLPPLLLSSSPPSK.',
    '.KLLPPLLSSPPSSK.',
    '..KLLLLLSSSSSK..',
    '...KLLLLSSSSK...',
    '....KLLLSSSK....',
    '.....KLLSSK.....',
    '......KLSK......',
    '.......KK.......',
    '................',
    '................',
  ],
});

// A cinder summoner's mask: heavy and square-jawed, a thick brow over small deep eyes, the mouth a slot still glowing,
// and a long tusk of the metal standing down from each corner of the jaw.
icon('cinder_summon_0', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt', P: 'cinder.pit' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KFFFFSSSSK...',
    '..KFSSSSDDDDSK..',
    '.KFFFFFFSSSSSSK.',
    '.KFSPPSSDDPPDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KFSLLLLLLLLDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KFFDDDDDDDDSSK.',
    '.KFKKKKKKKKKKSK.',
    '.KFK........KSK.',
    '..K..........K..',
    '................',
  ],
});

// An umbrite summoner's mask: a round face of the hollow metal with two horns grown up and out from the brow and
// curving back, long eyes, and a narrow chin.
icon('umbrite_summon_0', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', P: 'umbra.pit' },
  px: [
    '................',
    '..K..........K..',
    '.KHK........KLK.',
    '.KLK.KKKKKK.KFK.',
    '.KLLKLLLFFFKFFK.',
    '..KLLFFFSSSFFK..',
    '..KLFFFFSSSSFK..',
    '..KPPPFFSSPPPK..',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '...KLFFFSSSFK...',
    '....KLFFSSFK....',
    '.....KSSSSK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A noctrium summoner's mask: long and narrow, the brow wide and the face drawn down to a long point at the chin, the
// eyes two slots slanting up.
icon('noctrium_summon_0', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', P: 'noct.pit' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KHLLLLLFFFFFLK.',
    '.KLFFFFFSSSSSFK.',
    '..KLPPFFSSPPFK..',
    '..KLFPPFSPPSFK..',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '.....KLFSFK.....',
    '......KSSK......',
    '.......KK.......',
    '................',
    '................',
  ],
});

// An aether summoner's mask: only a light band across the eyes, open below, with a thin wing of the metal swept up
// from each side.
icon('aether_summon_0', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', P: 'aether.pit' },
  px: [
    '................',
    '................',
    '..K..........K..',
    '.KHK........KLK.',
    '.KLK........KFK.',
    '.KLLKKKKKKKKFFK.',
    '.KLLLLLLFFFFFFK.',
    '.KLPPLLFSFFPPFK.',
    '.KLFFFFFSSSSSFK.',
    '..KSSKSSSSKSSK..',
    '...KK.KKKK.KK...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A prism summoner's mask: a face plate with the islands' crystals grown up through the brow in a crown of points, the
// middle one the tallest.
icon('prism_summon_0', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', D: 'prism.dk', P: 'prism.pit' },
  px: [
    '................',
    '.......KK.......',
    '...K..KcdK..K...',
    '..KcK.KcdK.KdK..',
    '..KcKKccddKKdK..',
    '..KLLLccddFFFK..',
    '..KLFFFFSSSSFK..',
    '..KLPPFFSSPPFK..',
    '..KLFFFFSSSSFK..',
    '..KLFFDDDDSSFK..',
    '...KLFFFSSSFK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// An eclipse summoner's mask: cut to a crescent, the face shown as the lit rim of the violet iron round a shadowed
// hollow, two horns turned in over the brow, a lees vein down the rim.
icon('eclipse_summon_0', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', P: 'eclipse.pit', v: 'eclipse.lt' },
  px: [
    '................',
    '..KK........KK..',
    '.KHLK......KFLK.',
    '.KLLK......KFFK.',
    '.KLFK.KKKK.KSFK.',
    '.KLFKKLLFFKKSFK.',
    '.KvFKFPPPPSKSLK.',
    '.KvFKPPPPPPKSLK.',
    '.KLFKPPPPPPKSFK.',
    '.KLFKKFPPSKKSFK.',
    '..KLFKFFSSKSFK..',
    '...KLFFFSSSFK...',
    '....KSSSSSSK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// ---- summon armour, mantle ----

// An iron-collared mantle: a short cape of grey cloth spread straight out over both shoulders from a forged iron
// collar riveted round the neck, cut square across.
icon('iron_summon_1', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk', P: 'stone.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KHLLFFLK....',
    '..KKKDPPPPDKKK..',
    '.KLLLDPPPPDFFFK.',
    '.KLFFFDDDDSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '.KSSSSSSSSSSSSK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A lumenite mantle: two flats of the gem cleaved and laced over the shoulders round the neck, sloping down like a roof
// and meeting at a point on the breast.
icon('lumenite_summon_1', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh', P: 'lumen.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KHLLSSFK....',
    '...KHLPPPPSFK...',
    '..KHLLPPPPSSFK..',
    '.KHLLLLLSSSSSFK.',
    '.KLLLLLLSSSSSSK.',
    '.KSSLLLLSSSSSSK.',
    '..KKSLLLSSSSKK..',
    '....KKSLSSKK....',
    '......KKKK......',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A cinder mantle: a heavy round cape of char-dark hide falling long over the shoulders from a thick collar round the
// neck, its hem singed and still hot.
icon('cinder_summon_1', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt', P: 'cinder.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KFFFSSSK....',
    '...KFSPPPPDSK...',
    '..KFSSPPPPDDSK..',
    '.KFSSSSSDDDDDSK.',
    '.KFSSSSSDDDDDSK.',
    '.KFSSSDDDDDDDSK.',
    '.KFSSDKKKKDDDSK.',
    '.KFSSDK..KDDDSK.',
    '.KLLLLK..KLLLLK.',
    '..KKKK....KKKK..',
    '................',
    '................',
    '................',
  ],
});

// An umbrite mantle: shoulder pieces of the hollow metal cupped and curled up at their outer edge like the hollow's
// caps, round a collar, hung with a short cape between them.
icon('umbrite_summon_1', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', P: 'umbra.pit' },
  px: [
    '................',
    '................',
    '..K..KKKKKK..K..',
    '.KHKKLLLFFFKKLK.',
    '.KLKLFPPPPSFKFK.',
    '.KLLLFPPPPSFFFK.',
    '.KLFFFFFSSSSSFK.',
    '..KSSFFFSSSSSK..',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A noctrium mantle: narrow on the shoulders round a high collar, hanging down the front in long tails cut to points.
icon('noctrium_summon_1', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', P: 'noct.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KHLLFFLK....',
    '...KLLPPPPFFK...',
    '..KLLFPPPPSFFK..',
    '..KLFFFFSSSSFK..',
    '..KLFKLFSFKSFK..',
    '..KLFKLFSFKSFK..',
    '..KLFKLFSFKSFK..',
    '..KLFKKSSKKSFK..',
    '..KLSK.KK.KSFK..',
    '..KSK......KSK..',
    '...K........K...',
    '................',
    '................',
  ],
});

// An aether mantle: light open work, a thin collar round the neck and the shoulders spread into fans of thin vanes
// swept up like wings, the sky between the vanes.
icon('aether_summon_1', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', P: 'aether.pit' },
  px: [
    '................',
    '..K.K......K.K..',
    '.KHKHK....KLKLK.',
    '.KLKLKKKKKKFKFK.',
    '.KLKLKLLFFKFKFK.',
    '.KLLLLPPPPFFFFK.',
    '..KLFFFFSSSSFK..',
    '..KLFFFFSSSSFK..',
    '...KSSSSSSSSK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A prism mantle: a cape over the shoulders round a collar, the islands' crystals grown up through each shoulder in a
// cluster of standing points.
icon('prism_summon_1', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', P: 'prism.pit' },
  px: [
    '................',
    '...K........K...',
    '..KcKK....KKdK..',
    '.KccKcKKKKdKddK.',
    '.KcdcLLLFFFdddK.',
    '.KdddLPPPPFdddK.',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '.KLFFFFFSSSSSFK.',
    '..KLFFFFSSSSFK..',
    '..KSSSSSSSSSSK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An eclipse mantle: cut to a crescent round the neck, its two horns turned up past the shoulders, a lees vein along
// its rim, the cape hanging from the curve between them.
icon('eclipse_summon_1', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt', P: 'eclipse.pit' },
  px: [
    '................',
    '..K..........K..',
    '.KHK........KLK.',
    '.KLK........KFK.',
    '.KLFK.KKKK.KSFK.',
    '.KLFFKLLFFKSSFK.',
    '.KLFFFPPPPSSSFK.',
    '.KvLFFFFSSSSFLK.',
    '..KvLFFFSSSFLK..',
    '...KvvLLFFLLK...',
    '....KKSSSSKK....',
    '......KKKK......',
    '................',
    '................',
    '................',
    '................',
  ],
});

// ---- summon armour, wraps ----

// Iron wraps: grey cloth bound round each shin with cords crossed down the front, a riveted iron cap over each knee,
// the feet in flat shoes.
icon('iron_summon_2', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', t: 'straw.sh', u: 'straw.dk' },
  px: [
    '................',
    '................',
    '..KKKK....KKKK..',
    '.KHLLLK..KFFFLK.',
    '.KLFFSK..KSSSFK.',
    '..KtFtK..KuSuK..',
    '..KFtFK..KSuSK..',
    '..KtFtK..KuSuK..',
    '..KFtFK..KSuSK..',
    '..KtFtK..KuSuK..',
    '..KLFSK..KSSFK..',
    '.KLLFSK..KSSFFK.',
    '.KSSSSK..KSSSSK.',
    '..KKKK....KKKK..',
    '................',
    '................',
  ],
});

// Lumenite wraps: a cleaved flat of the gem bound over each shin as a guard, broad and pointed over the knee and drawn
// in to the ankle, the toes cleaved to a point.
icon('lumenite_summon_2', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.face', S: 'lumen.sh' },
  px: [
    '................',
    '...K........K...',
    '..KHK......KFK..',
    '.KHLLK....KSSFK.',
    '.KLLLLK..KSSSSK.',
    '.KLLLLK..KSSSSK.',
    '..KLLLK..KSSSK..',
    '..KLLLK..KSSSK..',
    '...KLLK..KSSK...',
    '...KLLK..KSSK...',
    '...KLLK..KSSK...',
    '..KLLLK..KSSSK..',
    '.KSLSK....KSSSK.',
    '..KKK......KKK..',
    '................',
    '................',
  ],
});

// Cinder wraps: short and heavy, char-dark hide wound thick from the ankle to mid shin, the top edge singed and still
// hot, the feet in broad boots that stand out past the wrapping.
icon('cinder_summon_2', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', L: 'cinder.lt' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '...KKK....KKK...',
    '..KLLLK..KLLLK..',
    '..KFDSK..KDDSK..',
    '..KDSSK..KDDDK..',
    '..KFDSK..KDDSK..',
    '..KDSSK..KDDDK..',
    '.KFFSSK..KDDSSK.',
    '.KFSSSK..KDDDSK.',
    '.KDDDDK..KDDDDK.',
    '..KKKK....KKKK..',
    '................',
    '................',
  ],
});

// Umbrite wraps: bound in a spiral round shins that bow outward like the hollow's stems, the toes curled up.
icon('umbrite_summon_2', {
  pal: { K: 'root.0', H: 'umbra.hi', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '................',
    '....KK....KK....',
    '...KHLK..KFLK...',
    '..KLFDK..KDSFK..',
    '..KLDFK..KSDFK..',
    '.KLFDK....KDSFK.',
    '.KLDFK....KSDFK.',
    '.KLFDK....KDSFK.',
    '..KLDFK..KSDFK..',
    '..KLFDK..KDSFK..',
    '.KLLFSK..KSSFFK.',
    '.KLLSK....KSFFK.',
    '..KKK......KKK..',
    '................',
    '................',
  ],
});

// Noctrium wraps: tall and thin, wound close from the knee to the ankle, the feet in shoes drawn to long points that
// turn out.
icon('noctrium_summon_2', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh' },
  px: [
    '................',
    '....KK....KK....',
    '...KHLK..KFLK...',
    '...KLFK..KSFK...',
    '...KLSK..KSFK...',
    '...KLFK..KSFK...',
    '...KLSK..KSFK...',
    '...KLFK..KSFK...',
    '...KLSK..KSFK...',
    '...KLFK..KSFK...',
    '..KKLSK..KSFKK..',
    '.KHLLFK..KSFFLK.',
    '.KLSSK....KSSFK.',
    '..KKK......KKK..',
    '................',
    '................',
  ],
});

// Aether wraps: open work, a ribbon of the islands' cloth wound round each shin in a loose spiral with the air between
// the turns, and a small wing of the metal at each ankle.
icon('aether_summon_2', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '....KK....KK....',
    '...KLLK..KFFK...',
    '....KLK..KFK....',
    '...KLLK..KFFK...',
    '...KLK....KFK...',
    '...KLLK..KFFK...',
    '....KLK..KFK....',
    '..KKLLK..KFFKK..',
    '.KHKLK....KFKLK.',
    '.KLLLFK..KSFFFK.',
    '..KSSSK..KSSSK..',
    '...KKK....KKK...',
    '................',
    '................',
  ],
});

// Prism wraps: bound shins with the islands' crystals grown out through the wrapping below each knee in a spray of
// points standing up and out, and plain shoes.
icon('prism_summon_2', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh' },
  px: [
    '................',
    '..K..........K..',
    '.KcK........KdK.',
    '.KcK........KdK.',
    '.KccKK....KKddK.',
    '.KccLLK..KFFddK.',
    '..KcFSK..KSSdK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '..KLFSK..KSSFK..',
    '.KSSSSK..KSSSSK.',
    '..KKKK....KKKK..',
    '................',
    '................',
  ],
});

// Eclipse wraps: the two shins bound close together, each with a crescent of the violet iron over the knee whose horns
// stand up beside it, a lees vein in each.
icon('eclipse_summon_2', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '..K..K....K..K..',
    '.KHKKHK..KLKKLK.',
    '.KLKKLK..KFKKFK.',
    '.KLvvLK..KFLLFK.',
    '..KLFFK..KSSFK..',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '...KLFK..KSFK...',
    '..KLFFK..KSSFK..',
    '..KSSSK..KSSSK..',
    '...KKK....KKK...',
    '................',
    '................',
  ],
});

// ---- the hide set and the Kuranga mask ----

// A hide cap: a soft cap of tanned hide sewn from panels, its seam up the middle, a flap hanging over each ear and a
// thong tie hanging from each flap.
icon('hide_0', {
  pal: { K: 'root.0', f: 'timber.lt', T: 'timber.face', t: 'timber.sh', u: 'timber.dk', e: 'straw.lt' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KffTtttK....',
    '...KfTTTttttK...',
    '..KfTTTTtttttK..',
    '.KfTTTTTttttttK.',
    '.KfTTTTTttttttK.',
    '.KfTTuuuuuutttK.',
    '.KfTTKKKKKKtttK.',
    '.KfTTK....KtttK.',
    '..KeK......KeK..',
    '..KeK......KeK..',
    '...K........K...',
    '................',
    '................',
  ],
});

// A hide vest: two fronts of tanned hide hung from narrow straps over the shoulders, open in a deep V and laced across
// below it with thongs, the hem cut to a long fringe.
icon('hide_1', {
  pal: { K: 'root.0', f: 'timber.lt', T: 'timber.face', t: 'timber.sh', u: 'timber.dk', e: 'straw.lt' },
  px: [
    '................',
    '...KK......KK...',
    '..KffK....KttK..',
    '..KfTK....KttK..',
    '.KfTTtK..KutttK.',
    '.KfTTtK..KutttK.',
    '.KfTTTtKKuttttK.',
    '.KfTTTTeetttttK.',
    '.KfTTTtKKuttttK.',
    '.KfTTTTeetttttK.',
    '.KfTTTTtutttttK.',
    '.KfKTKtKKuKtKtK.',
    '.KfKTKtKKuKtKtK.',
    '..K.K.K..K.K.K..',
    '................',
    '................',
  ],
});

// Hide breeches: raw hide to the knee, laced up the fly with a thong, the legs cut wide apart, and the hems left as a
// ragged fringe.
icon('hide_2', {
  pal: { K: 'root.0', f: 'timber.lt', T: 'timber.face', t: 'timber.sh', e: 'straw.lt' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KffffftttttK..',
    '.KfTTTTeetttttK.',
    '.KfTTTTeetttttK.',
    '.KfTTtKKKKttttK.',
    '.KfTTtK..KttttK.',
    '.KfTTtK..KttttK.',
    '.KfTTtK..KttttK.',
    '.KfTTtK..KttttK.',
    '.KfTTtK..KttttK.',
    '.KfKTK....KtKtK.',
    '..K.K......K.K..',
    '................',
    '................',
    '................',
  ],
});

// The Kuranga mask: the long face of a deer in violet iron, antlers branching above, the eyes holding lees.
icon('eclipse_mask', {
  pal: { K: 'root.0', H: 'eclipse.lt', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'ember.hi' },
  px: [
    '................',
    '..K.K......K.K..',
    '.KHKHK....KLKLK.',
    '.KLKLK....KFKFK.',
    '..KLLKKKKKKFFK..',
    '...KLLLLFFFFK...',
    '..KLFFFFSSSSFK..',
    '..KLvFFFSSSvFK..',
    '...KLFFFSSSFK...',
    '...KLFFFSSSFK...',
    '....KLFFSSFK....',
    '....KLFFSSFK....',
    '.....KSSSSK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// ---- step 5: the named old things that are worn or wielded ----

// Heavy Harness: a born hunter's harness, scales of cleaved lumenite laced over the shoulders and standing up off
// them, the cinder plate under them, two straps from the shoulders meeting down the chest, a broad belt, and long
// lappets below it.
icon('hunter_harness', {
  pal: { K: 'root.0', a: 'lumen.lt', b: 'lumen.face', c: 'lumen.sh', p: 'cinder.face', q: 'cinder.sh', r: 'cinder.dk', t: 'timber.dk', u: 'timber.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KabbKK..KKccbK.',
    '.KbabapKKqbcbcK.',
    '.KcbcbtpqtccccK.',
    '..KppptpqtqqqK..',
    '..KppppttqqqqK..',
    '..KppppttqqqqK..',
    '..KqqqqttrrrrK..',
    '..KuuuuuuuuuuK..',
    '..KqKqKqrKrKrK..',
    '..KqKqKqrKrKrK..',
    '..KqKqKqrKrKrK..',
    '..KrKrKrrKrKrK..',
    '...K.K.KK.K.K...',
    '................',
  ],
});

// Long Pike: a long blade of aether, leaf-shaped and narrow, on an iron socket at the head of an ash shaft as long
// as the icon allows, an iron shoe on its butt.
icon('long_pike', {
  pal: { K: 'root.0', h: 'aether.hi', l: 'aether.lt', f: 'aether.face', s: 'aether.sh', e: 'iron.face', g: 'iron.sh', n: 'iron.lt', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '..............K.',
    '.............KhK',
    '...........KKhlK',
    '..........KhlfK.',
    '.........KlfsK..',
    '.........KegK...',
    '........KijK....',
    '.......KijK.....',
    '......KijK......',
    '.....KijK.......',
    '....KijK........',
    '...KijK.........',
    '..KijK..........',
    '.KegK...........',
    'KngK............',
    '.KK.............',
  ],
});

// Stone Staff: a stave of the first comers' dressed stone, three faces wide, a line cut across it at every other
// texel, and at its head a squared seat of the same stone holding a cleaved flat of lumenite.
icon('stone_staff', {
  pal: { K: 'root.0', l: 'stone.lt', f: 'stone.face', s: 'stone.sh', d: 'stone.dk', a: 'lumen.lt', b: 'lumen.face', c: 'lumen.sh' },
  px: [
    '................',
    '..........KKKK..',
    '.........KlabfK.',
    '.........KlbcsK.',
    '.........KfssdK.',
    '........KlfsKK..',
    '.......KlfsK....',
    '......KldsK.....',
    '.....KlfsK......',
    '....KldsK.......',
    '...KlfsK........',
    '..KldsK.........',
    '.KlfsK..........',
    'KldsK...........',
    '.KKK............',
    '................',
  ],
});
