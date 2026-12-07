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
    '...KK...........',
    '................',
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
    '......KgfKKcaaK.',
    '.....KgfK..KcaK.',
    '....KddK...KcaK.',
    '...KeeeK....KcK.',
    '..KddKK......K..',
    '...KK...........',
    '................',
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
    '..KKK...........',
    '................',
  ],
});

// A lumenite pick cleaved from one gem: two broad flat arms meeting at a ridge over a bound socket, each cut square at
// its end, on a pale haft.
icon('lumenite_pickaxe', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.sh', S: 'lumen.sh' },
  px: [
    '................',
    '...KKK..........',
    '..KHLLKK........',
    '..KLLLLLKK......',
    '...KSFLLLLKK....',
    '....KKSFFLLLK...',
    '......KKSFFLK...',
    '.......KabFLK...',
    '......KabKSFLK..',
    '.....KabKKSFLK..',
    '....KabK.KSFFK..',
    '...KabK..KSSSK..',
    '..KabK....KKK...',
    '.KabK...........',
    '..KK............',
    '................',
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
    '.....KfeK.KadbK.',
    '....KfeK...KadK.',
    '...KfeK.....KaK.',
    '..KdeK.......K..',
    '...KK...........',
    '................',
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
    '...KK...........',
    '................',
  ],
});

// A noctrium pick, thinner and harder: two long needle points, the upper one reaching past the eye, a narrow
// waisted head.
// The haft dark fungus stem, a long spike of the metal at its butt.
icon('noctrium_pickaxe', {
  pal: { K: 'root.0', a: 'gloom.dk', b: 'gloom.face', c: 'gloom.lt', d: 'gloom.sh', e: 'noct.dk', f: 'noct.face', h: 'noct.lt', i: 'noct.sh' },
  px: [
    '................',
    '...KK...........',
    '..KhhK..........',
    '...KfhKK........',
    '....KfhhKK......',
    '.....KKifhKK....',
    '.......KiefhK...',
    '........KcfhK...',
    '.......KbdifhK..',
    '......KbaKKifK..',
    '.....KbaK..KifK.',
    '....KbaK....KiK.',
    '...KbaK......K..',
    '..KbaK..........',
    '...KK...........',
    '................',
  ],
});

// An aether pick: a long light head arched over the haft, three texels thick where it meets it, pierced along the
// arch with a row of holes, one arm short and turned down, the other long and drawn to a point.
icon('aether_pickaxe', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh', a: 'snow.lt', b: 'snow.sh' },
  px: [
    '................',
    '.....KKKKK......',
    '...KKHLLFFKK....',
    '..KHLLFFFFSDK...',
    '.KHLFPFFPFFSDK..',
    '.KLFSKKKKSFFSDK.',
    '.KLSK...KabSSDK.',
    '..KK...KabKLSDK.',
    '......KabK.KLDK.',
    '.....KabK..KSDK.',
    '....KabK....KK..',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// A prism pick: the metal grown through with crystal, which stands out of the head in two spires at the eye
// and forms the upper point.
// The haft rose wood, a spire of crystal through its butt.
icon('prism_pickaxe', {
  pal: { K: 'root.0', a: 'blossom.lt', b: 'blossom.sh', c: 'prism.dk', d: 'prism.face', f: 'prism.lt', g: 'prism.sh', h: 'snow.hi', i: 'snow.lt', j: 'snow.sh' },
  px: [
    '................',
    '...KK...KKK.....',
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
    '..KabK......K...',
    '...KK...........',
    '................',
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
    '...KK...........',
    '................',
  ],
});

// ---- axes ----

// A wooden axe: a small wedge of hard heartwood split to an edge and lashed into the crook of a stick with straw cord,
// a twig left short on the haft.
icon('wood_axe', {
  pal: { K: 'root.0', e: 'timber.hi', T: 'timber.lt', t: 'timber.face', u: 'timber.sh', v: 'timber.dk', c: 'straw.lt', d: 'straw.sh' },
  px: [
    '................',
    '................',
    '................',
    '.........KKKK...',
    '........KeTcdK..',
    '.......KeTcdK...',
    '.......KTtuvK...',
    '........KuvK....',
    '.......KuvtK....',
    '......KuvKK.....',
    '.....KuvK.......',
    '....KuvK........',
    '...KuvK.........',
    '..KuvK..........',
    '...KK...........',
    '................',
  ],
});

// A stone axe: a long flint head knapped to a jagged edge, bound to a split sapling with crossed cord, the binding
// standing out round the haft.
icon('stone_axe', {
  pal: { K: 'root.0', G: 'stone.lt', H: 'stone.face', J: 'stone.sh', M: 'stone.dk', a: 'timber.lt', b: 'timber.sh', c: 'straw.lt', d: 'straw.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KGHK......',
    '.....KGHHJKKK...',
    '....KGHHJJKcdK..',
    '.....KHJJJcdK...',
    '....KGHJJcdK....',
    '.....KHJJabK....',
    '....KGJMabK.....',
    '.....KJabK......',
    '....KabKK.......',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// An iron axe: a forged blade fanning to a straight edge, a square poll behind the eye and one rivet through the cheek,
// the haft dressed oak.
icon('iron_axe', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk', a: 'timber.lt', b: 'timber.sh' },
  px: [
    '................',
    '.......KKKK.....',
    '.....KKHLLFKK...',
    '....KHLLFFSDDK..',
    '...KHLFDFFSabDK.',
    '...KHLFFFSabKK..',
    '...KHLFFSabK....',
    '....KLSSabK.....',
    '.....KSabK......',
    '.....KabK.......',
    '....KabK........',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// A lumenite axe: a blade cleaved from the gem to a long kite of flats, pointed above and below, its edge straight and
// clear down the front, a short cleaved spur standing out behind the haft.
icon('lumenite_axe', {
  pal: { K: 'root.0', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.sh', S: 'lumen.sh', a: 'clay.lt', b: 'clay.sh' },
  px: [
    '................',
    '.......K........',
    '......KHK.......',
    '.....KHLLKKK....',
    '....KHLLLFabKK..',
    '...KHLLLFFabSSK.',
    '...KHLLFFabSKK..',
    '....KHFFabKK....',
    '.....KFabK......',
    '.....KSabK......',
    '....KabKK.......',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// A cinder axe: a heavy broad head of the dark metal with a hot edge down the whole bit and a square hammer poll behind
// the haft, on a thick charred haft.
icon('cinder_axe', {
  pal: { K: 'root.0', L: 'cinder.lt', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', a: 'timber.sh', b: 'timber.dk' },
  px: [
    '................',
    '......KKKK......',
    '....KKFFFFK.....',
    '...KLLFSSSSKKK..',
    '..KLLFSSSSabbDK.',
    '..KLLFSSSabbDK..',
    '..KLLFSSabbKK...',
    '...KLFSabbK.....',
    '....KSabbK......',
    '....KabbK.......',
    '...KabbK........',
    '..KabbK.........',
    '.KabbK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// An umbrite axe: a bearded bit of the dark metal, one solid curve three texels deep or more from the horn at the
// top to the beard that hooks back down the haft, a single nick in its edge, on a haft of the hollow's stem.
icon('umbrite_axe', {
  pal: { K: 'root.0', D: 'umbra.dk', F: 'umbra.face', H: 'umbra.hi', L: 'umbra.lt', S: 'umbra.sh', a: 'gloom.lt', b: 'gloom.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '.....KHLFSKKKK..',
    '....KHLLFFSDabK.',
    '...KHLFFFSSabK..',
    '..KHLFFFSDabK...',
    '...KLFFSDabK....',
    '..KLFFSDabK.....',
    '..KLFFSabK......',
    '...KLSabK.......',
    '...KLabK........',
    '...KabK.........',
    '..KabK..........',
    '...KK...........',
    '................',
  ],
});

// A noctrium axe: a long narrow blade, hard and thin, standing tall beside the haft, and a spike behind it.
icon('noctrium_axe', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', a: 'gloom.lt', b: 'gloom.sh' },
  px: [
    '................',
    '........KK......',
    '.......KHLK.KK..',
    '......KHLFKKabK.',
    '......KLFSFabSK.',
    '......KLFSabSSK.',
    '......KLFabKKK..',
    '......KLabK.....',
    '......KabK......',
    '.....KabK.......',
    '....KabK........',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// An aether axe: a broad thin bit of the light metal, five texels deep, pierced through with a round hole and a
// small one under it to lighten it, on a pale haft.
icon('aether_axe', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh', a: 'snow.lt', b: 'snow.sh' },
  px: [
    '................',
    '.......KKK......',
    '.....KKHLFKK....',
    '....KHLLFFSDKK..',
    '...KHLFPPFSDabK.',
    '..KHLFPPPFSabK..',
    '..KLFFPPFSabK...',
    '..KLFFFFSabK....',
    '..KLFPFSDabK....',
    '...KLFSDabK.....',
    '....KSDabK......',
    '.....KabK.......',
    '....KabK........',
    '...KabK.........',
    '....KK..........',
    '................',
  ],
});

// A prism axe: a bit of the pale crystal grown in two leaves round the haft, five texels deep, the lit leaf over the
// shaded one with a dark seam of the crystal between them, on a pale haft.
icon('prism_axe', {
  pal: { K: 'root.0', D: 'prism.dk', F: 'prism.face', H: 'prism.hi', L: 'prism.lt', P: 'prism.pit', S: 'prism.sh', a: 'clay.lt', b: 'clay.sh' },
  px: [
    '................',
    '......KK....KK..',
    '.....KHLK..KLSK.',
    '....KHLLFKKKabK.',
    '...KHLLFSPDabK..',
    '..KHLLFSPPabK...',
    '..KLLFSPPDbK....',
    '..KLFSDPPabK....',
    '...KSDDPabK.....',
    '....KDPabK......',
    '.....KabK.......',
    '....KabK........',
    '...KabK.........',
    '..KabK..........',
    '...KK...........',
    '................',
  ],
});

// An eclipse axe: two crescent bits of the violet iron, one each side of the haft, a lees vein along each edge.
icon('eclipse_axe', {
  pal: { K: 'root.0', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt', a: 'stone.lt', b: 'stone.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KvLK......',
    '.....KvLFKKKK...',
    '....KvLFFFSabK..',
    '....KvLFFSabvK..',
    '.....KvLSabFvK..',
    '......KvabFFvK..',
    '......KabSSvK...',
    '.....KabKvKK....',
    '....KabK.K......',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// ---- shovels ----

// A wooden spade: blade and haft cut from one board of oak, the grain running down the blade, its square shoulders
// narrowing into the haft and its straight edge worn dark.
icon('wood_shovel', {
  pal: { K: 'root.0', D: 'timber.dk', F: 'timber.face', H: 'timber.hi', L: 'timber.lt', S: 'timber.sh', h: 'timber.face', i: 'timber.sh' },
  px: [
    '................',
    '........KKKK....',
    '.......KDDDDK...',
    '.......KLHSSK...',
    '.......KLSFSK...',
    '.......KLSFSK...',
    '.......KSSSDK...',
    '........KLSK....',
    '.......KhiK.....',
    '.......KhiK.....',
    '......KhiK......',
    '......KhiK......',
    '.....KhiK.......',
    '......KK........',
    '................',
    '................',
  ],
});

// A stone spade: a flat slab of knapped stone with a straight bitten edge and square shoulders, bound to a short
// haft with turns of straw cord.
icon('stone_shovel', {
  pal: { K: 'root.0', D: 'stone.dk', F: 'stone.face', H: 'stone.hi', L: 'stone.lt', S: 'stone.sh', a: 'straw.lt', b: 'straw.sh', h: 'timber.face', i: 'timber.sh' },
  px: [
    '................',
    '..........KKKK..',
    '.........KDDDDK.',
    '.........KLHSSK.',
    '.........KLFFSK.',
    '.........KSSSDK.',
    '..........KabK..',
    '.........KLbaK..',
    '.........KhiK...',
    '........KhiK....',
    '........KhiK....',
    '.......KhiK.....',
    '.......KhiK.....',
    '........KK......',
    '................',
    '................',
  ],
});

// An iron spade: a flat blade of drawn iron with square shoulders and a straight cutting edge dark with use, on an
// iron socket, the ash haft leaning to a short crosspiece for the hands.
icon('iron_shovel', {
  pal: { K: 'root.0', D: 'iron.dk', F: 'iron.face', H: 'iron.hi', L: 'iron.lt', S: 'iron.sh', h: 'timber.lt', i: 'timber.sh', j: 'timber.dk' },
  px: [
    '................',
    '.........KKKKK..',
    '........KDDDDDK.',
    '........KLHFFSK.',
    '........KLFFFSK.',
    '........KLFFFSK.',
    '........KLFFFSK.',
    '........KSSSSDK.',
    '.........KLSKK..',
    '........KLSK....',
    '........KhiK....',
    '.......KhiK.....',
    '......KKhiK.....',
    '.....KhhijK.....',
    '......KKKK......',
    '................',
  ],
});

// A lumenite spade: a long narrow blade cleaved from the gem, one facet down it catching the light, its edge cut
// straight, set in an iron collar on a haft with a crosspiece.
icon('lumenite_shovel', {
  pal: { K: 'root.0', D: 'lumen.dk', F: 'lumen.face', H: 'lumen.hi', L: 'lumen.lt', S: 'lumen.sh', h: 'timber.lt', i: 'timber.sh', j: 'timber.dk', q: 'iron.face', r: 'iron.sh' },
  px: [
    '................',
    '..........KKKK..',
    '.........KDDDDK.',
    '.........KLHFSK.',
    '.........KLLFSK.',
    '.........KLFLSK.',
    '.........KLFLSK.',
    '.........KLFFLK.',
    '.........KSSSDK.',
    '..........KqrK..',
    '.........KhiK...',
    '........KKhiK...',
    '.......KhhijK...',
    '........KKKK....',
    '................',
    '................',
  ],
});

// A cinder spade: a short heavy blade of the dark metal, broad at the shoulder, its left edge where it was cut
// still hot (cinder.hi, cinder.lt), on a long socket hammered round the haft.
icon('cinder_shovel', {
  pal: { K: 'root.0', D: 'cinder.dk', H: 'cinder.hi', L: 'cinder.lt', S: 'cinder.sh', h: 'timber.face', i: 'timber.sh' },
  px: [
    '................',
    '........KKKKKK..',
    '.......KDDDDDDK.',
    '.......KHSSSSSK.',
    '.......KLSSSSDK.',
    '.......KSSSSSDK.',
    '........KKLSKK..',
    '........KLSK....',
    '........KLSK....',
    '.......KhiK.....',
    '.......KhiK.....',
    '......KhiK......',
    '......KhiK......',
    '.....KhiK.......',
    '......KK........',
    '................',
  ],
});

// An umbrite spade: a short broad blade of the dark metal cut straight across, on a short collar, its haft ending
// in a knob.
icon('umbrite_shovel', {
  pal: { K: 'root.0', D: 'umbra.dk', F: 'umbra.face', H: 'umbra.hi', L: 'umbra.lt', S: 'umbra.sh', h: 'timber.face', i: 'timber.sh' },
  px: [
    '................',
    '......KKKKKK....',
    '.....KDDDDDDK...',
    '.....KLHSSFSK...',
    '.....KLFSSFSK...',
    '.....KSSSSSDK...',
    '......KKLSKK....',
    '......KhiK......',
    '......KhiK......',
    '.....KhiK.......',
    '.....KhiK.......',
    '...KKhiK........',
    '..KhKhiK........',
    '..KhhiK.........',
    '...KKK..........',
    '................',
  ],
});

// A noctrium spade: a short blade of the teal metal raised along its middle in a lit ridge, cut straight across,
// on a short collar, its haft ending in a closed grip.
icon('noctrium_shovel', {
  pal: { K: 'root.0', D: 'noct.dk', F: 'noct.face', H: 'noct.hi', L: 'noct.lt', S: 'noct.sh', h: 'timber.face', i: 'timber.sh', j: 'timber.dk' },
  px: [
    '................',
    '........KKKK....',
    '.......KDDDDK...',
    '.......KLHLSK...',
    '.......KFLFSK...',
    '.......KSSSDK...',
    '........KLSK....',
    '.......KhiK.....',
    '.......KhiK.....',
    '......KhiK......',
    '.....KKhiK......',
    '....KhhijK......',
    '....KhKKjK......',
    '....KhiijK......',
    '.....KKKK.......',
    '................',
  ],
});

// An aether spade: a light blade of the metal pierced with a square hole to lighten it, cut straight across, on a
// pale haft with a crosspiece.
icon('aether_shovel', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh', h: 'snow.face', i: 'snow.dk', j: 'snow.pit' },
  px: [
    '................',
    '.......KKKKK....',
    '......KDDDDDK...',
    '......KLHFFSK...',
    '......KLPPFSK...',
    '......KLPPFSK...',
    '......KSSSSDK...',
    '.......KLSKK....',
    '......KhiK......',
    '......KhiK......',
    '.....KhiK.......',
    '.....KhiK.......',
    '....KhiK........',
    '...KhhijK.......',
    '....KKKK........',
    '................',
  ],
});

// A prism spade: a broad blade of the pale crystal split along one facet, the lit half and the shaded half meeting
// in a slanting line, its edge cut straight, on a short haft with a knob.
icon('prism_shovel', {
  pal: { K: 'root.0', D: 'prism.dk', H: 'prism.hi', L: 'prism.lt', S: 'prism.sh', h: 'timber.lt', i: 'timber.sh' },
  px: [
    '................',
    '........KKKKKK..',
    '.......KDDDDDDK.',
    '.......KLHLLSSK.',
    '.......KLLLSSDK.',
    '.......KLLSSDDK.',
    '.......KLSSDDDK.',
    '.......KLSDDDDK.',
    '........KKLSKK..',
    '........KhiK....',
    '........KhiK....',
    '.......KhiK.....',
    '.......KhiK.....',
    '........KK......',
    '................',
    '................',
  ],
});

// An eclipse spade: a broad blade of the violet metal with a dark crescent let into it, cut straight across at
// the edge, on a short collar, its haft ending in a closed grip.
icon('eclipse_shovel', {
  pal: { K: 'root.0', D: 'eclipse.dk', F: 'eclipse.face', H: 'eclipse.hi', L: 'eclipse.lt', P: 'eclipse.pit', S: 'eclipse.sh', h: 'timber.face', i: 'timber.sh', j: 'timber.dk' },
  px: [
    '................',
    '......KKKKKK....',
    '.....KDDDDDDK...',
    '.....KLHFFFSK...',
    '.....KLFPPFSK...',
    '.....KLPFFFSK...',
    '.....KLFPPFSK...',
    '.....KSSSSSDK...',
    '......KKLSKK....',
    '......KhiK......',
    '.....KKhiK......',
    '....KhhijK......',
    '....KhKKjK......',
    '....KhiijK......',
    '.....KKKK.......',
    '................',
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
    '..KbdKKfK.......',
    '.KeaK..K........',
    '..KK............',
    '................',
  ],
});

// A stone sword: a long leaf of flint knapped to a jagged edge on both sides, no guard, its tang bound into a wooden
// grip with cord.
icon('stone_sword', {
  pal: { K: 'root.0', G: 'stone.lt', H: 'stone.face', J: 'stone.sh', a: 'timber.lt', b: 'timber.sh', c: 'straw.lt', d: 'straw.sh' },
  px: [
    '................',
    '............K...',
    '...........KGK..',
    '..........KGHJK.',
    '.........KGHJK..',
    '........KGHHJK..',
    '.......KGHHJK...',
    '......KGHJJK....',
    '.....KGHJKK.....',
    '....KcdKK.......',
    '...KcdK.........',
    '..KabK..........',
    '.KabK...........',
    '.KbK............',
    '..K.............',
    '................',
  ],
});

// A forged iron sword: a straight double edge with a dark fuller, a straight crossguard and a round pommel.
icon('iron_sword', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '.............K..',
    '............KlK.',
    '...........KldK.',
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
    '..KK............',
    '................',
  ],
});

// A lumenite sword: a broad blade cleaved from the gem, its flats meeting at a ridge, the end cleaved square across to
// a clear chisel edge, on a pale grip with no guard but a collar.
icon('lumenite_sword', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'lumen.face', d: 'lumen.hi', e: 'lumen.lt', f: 'lumen.sh' },
  px: [
    '................',
    '...........KKK..',
    '..........KdddK.',
    '.........KdeecK.',
    '........KdeecfK.',
    '.......KeeecfK..',
    '......KeeecfK...',
    '.....KeeecfK....',
    '.....KedcfK.....',
    '....KabcfK......',
    '...KbabKK.......',
    '...KabK.........',
    '..KabK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// A cinder sword: a heavy wedge of the dark metal, thick at the back and hot along its edge, a square guard standing
// two texels proud each side, a thick grip.
icon('cinder_sword', {
  pal: { K: 'root.0', a: 'cinder.dk', b: 'cinder.lt', c: 'cinder.sh', f: 'cinder.face', d: 'ink.faded', e: 'timber.sh' },
  px: [
    '................',
    '..........KK....',
    '.........KbfK...',
    '........KbbcaK..',
    '.......KbbcaaK..',
    '......KbbcaaK...',
    '.....KbbcaaK....',
    '..KKKbbcaaK.....',
    '.KaaKbcaaK......',
    '..KaafaaK.......',
    '...KaaKK........',
    '..KedKaK........',
    '.KedKKaaK.......',
    '.KdK..KK........',
    '..K.............',
    '................',
  ],
});

// An umbrite sword: a blade of the hollow metal grown with a curve, bowing back from the hilt to a rising point, the
// hollow showing as a dark fuller down its middle, a guard that hooks forward.
icon('umbrite_sword', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '..........KK....',
    '.........KlfK...',
    '........KlfsK...',
    '.......KlfpsK...',
    '.......KlfpsK...',
    '......KlfpsK....',
    '......KlfpsK....',
    '...K.KlfpsK.....',
    '..KlKKlpsK......',
    '..KfslfsK.......',
    '...KLSsK........',
    '..KLSKsK........',
    '.KLSK.K.........',
    '..KK............',
    '................',
  ],
});

// A noctrium sword: a long narrow blade of the teal metal with a lit edge, drawn fine as a needle, and a broad guard
// five texels across set crosswise, on a short grip of the hollow's stem.
icon('noctrium_sword', {
  pal: { K: 'root.0', D: 'noct.dk', F: 'noct.face', H: 'noct.hi', L: 'noct.lt', S: 'noct.sh', t: 'gloom.lt', u: 'gloom.sh' },
  px: [
    '................',
    '............KK..',
    '...........KHSK.',
    '..........KLSK..',
    '.........KLSK...',
    '........KLSK....',
    '.......KLSK.....',
    '..KK..KLSK......',
    '.KFFKKLSK.......',
    '..KFSLSK........',
    '...KSDSK........',
    '..KtuDSDK.......',
    '.KtuKKKSDK......',
    '.KuK...KK.......',
    '..K.............',
    '................',
  ],
});

// An aether sword, light and long: the blade worked open down its middle in three windows, its two edges left
// whole.
icon('aether_sword', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '............KK..',
    '...........KlfK.',
    '..........KlffK.',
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
    '..KK............',
    '................',
  ],
});

// A prism sword: crystal grown through the blade breaks out of its back in spires along its length.
icon('prism_sword', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '..........K..K..',
    '.........KcKKlK.',
    '........KceKlfK.',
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

// An eclipse sword: a blade of the violet iron that widens toward its point like a falchion, a seam of the lees
// running down it lighter than the metal, a plain grey hilt.
icon('eclipse_sword', {
  pal: { K: 'root.0', L: 'stone.lt', S: 'stone.sh', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh', d: 'eclipse.dk' },
  px: [
    '................',
    '..........KKK...',
    '.........KllfK..',
    '........KlfcsdK.',
    '.......KlfcsdK..',
    '......KlfcsdK...',
    '.....KlfcsKK....',
    '...KKlfcsK......',
    '..KlsfcsK.......',
    '...KfsKK........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
    '................',
    '................',
    '................',
  ],
});

// Nihan's edge: a broad blade of dressed stone cut square at the end, a cut line down it that holds the ember's light,
// a stone guard, from the base of the eighth stone.
icon('cairn_edge', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', c: 'ember.hi', f: 'stone.face', l: 'stone.lt', s: 'stone.sh', d: 'stone.dk' },
  px: [
    '................',
    '..........KKK...',
    '.........KlllK..',
    '........KllffsK.',
    '.......KllfcfsK.',
    '......KllfcfsK..',
    '.....KllfcfsK...',
    '...KKKlfcfsK....',
    '..KllKlffsK.....',
    '..KlffffsK......',
    '...KssKdK.......',
    '...KLSKK........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
    '................',
  ],
});

// ---- bows ----

// A wooden bow: a self bow of one stave of oak, thin at the tips, a straw grip wound at the middle, strung with gut.
icon('wood_bow', {
  pal: { K: 'root.0', T: 'timber.lt', t: 'timber.face', u: 'timber.sh', v: 'timber.dk', g: 'straw.lt', n: 'timber.dk' },
  px: [
    '................',
    '....KKKK........',
    '...KTTTTKK......',
    '..KnuuuTTTKK....',
    '...KKKKKuuTgK...',
    '.....K..KKgtK...',
    '......K...KvtK..',
    '.......K..KvtK..',
    '........K..KttK.',
    '.........K.KvtK.',
    '..........KKvtK.',
    '...........KvtK.',
    '...........KnK..',
    '............K...',
    '................',
    '................',
  ],
});

// A stone-age bow: a short plain stave of oak bent to a shallow curve, two texels thick at the middle and thinning to
// the tips, its grip wound with straw cord, strung with a cord of gut.
icon('stone_bow', {
  pal: { K: 'root.0', F: 'timber.face', L: 'timber.lt', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', w: 'salt' },
  px: [
    '................',
    '................',
    '................',
    '....KKKK........',
    '...KFFLLK.......',
    '...KwKSFLK......',
    '....KwKKbaK.....',
    '.....KwKKbFK....',
    '......KwKKFFK...',
    '.......KwKSFK...',
    '........KwKFK...',
    '.........KwFK...',
    '..........KK....',
    '................',
    '................',
    '................',
  ],
});

// An iron bow: a stave faced with forged strips riveted along it, capped at each tip with iron, and a heavy block of
// iron at the grip that stands out from the back of the bow.
icon('iron_bow', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk', u: 'timber.sh' },
  px: [
    '................',
    '...KKKKKK..KK...',
    '..KLLHLLLKKLLK..',
    '..KFSuuSLLHLFFK.',
    '...KKKKSuuLLFFK.',
    '.....K.KKSuFLK..',
    '......K..KDuFK..',
    '.......K..KuFFK.',
    '........K.KDDFK.',
    '.........K.KuFK.',
    '..........KKuLK.',
    '...........KDFK.',
    '...........KSFK.',
    '............KK..',
    '................',
    '................',
  ],
});

// A lumenite bow: a stave of oak of middling draw, each tip capped with a shard of the gem for a nock, lit on its
// face, the grip bound in iron wire.
icon('lumenite_bow', {
  pal: { K: 'root.0', F: 'lumen.face', H: 'lumen.hi', L: 'lumen.lt', a: 'iron.lt', q: 'timber.lt', r: 'timber.face', s: 'timber.sh', w: 'salt' },
  px: [
    '................',
    '................',
    '................',
    '..KKKKKK........',
    '.KHLqrrqKK......',
    '..KwKKssrqK.....',
    '...KwKKKsaqK....',
    '....KwK.KsrK....',
    '.....KwK.KsqK...',
    '......KwKKsrK...',
    '.......KwKKrK...',
    '........KwKqK...',
    '.........KwFK...',
    '..........KLK...',
    '...........K....',
    '................',
  ],
});

// A cinder bow: deep limbs of the dark metal forged in a recurve, each tip turning back away from the string, the
// back of each limb still hot (cinder.hi) along its edge.
icon('cinder_bow', {
  pal: { K: 'root.0', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', S: 'cinder.sh', a: 'timber.face', w: 'salt' },
  px: [
    '................',
    '................',
    '.......KKK......',
    '....KKKHHLKK....',
    '...KHFFSSSLaK...',
    '...KFKKKKKaFK...',
    '...KwK....KSFK..',
    '....KwK...KSLK..',
    '.....KwK..KSLK..',
    '......KwK.KFK...',
    '.......KwKKFK...',
    '........KwFLK...',
    '.........KKK....',
    '................',
    '................',
    '................',
  ],
});

// An umbrite bow: two straight deep limbs of the dark metal two texels thick their whole length, meeting at the grip
// in a sharp angle like a drawn brow, strung taut from tip to tip.
icon('umbrite_bow', {
  pal: { K: 'root.0', F: 'umbra.face', L: 'umbra.lt', S: 'umbra.sh', a: 'gloom.lt', w: 'salt' },
  px: [
    '................',
    '....KKKKKK......',
    '...KLLLLLLKK....',
    '..KSSFFFFSLLK...',
    '..KwKKKKKSSaFK..',
    '...KwK...KaSFK..',
    '....KwK...KSSFK.',
    '.....KwK...KFFK.',
    '......KwK..KFFK.',
    '.......KwK.KFFK.',
    '........KwKKFFK.',
    '.........KwKSFK.',
    '..........KwSK..',
    '...........KK...',
    '................',
    '................',
  ],
});

// A noctrium longbow: long and thin, the hard metal drawn to fine points at the tips, the bow taller than any other.
icon('noctrium_bow', {
  pal: { K: 'root.0', H: 'noct.hi', L: 'noct.lt', F: 'noct.face', S: 'noct.sh', D: 'noct.dk', b: 'gloom.sh' },
  px: [
    '................',
    '..K.KKKK........',
    '.KHKLLLLKK......',
    '..KLSKKKLLKK....',
    '..KSK...KKLLKK..',
    '...K.K....KFLbK.',
    '......K....KFK..',
    '.......K...KFK..',
    '........K...KFK.',
    '.........K..KFK.',
    '..........K.KFK.',
    '...........KDFK.',
    '..........KDFK..',
    '...........KKLK.',
    '.............K..',
    '................',
  ],
});

// An aether bow: a long fine bow of the light metal, its limbs one texel thick their whole length and sweeping wide,
// strung from tip to tip.
icon('aether_bow', {
  pal: { K: 'root.0', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', a: 'snow.lt', w: 'salt' },
  px: [
    '................',
    '..KKK...........',
    '.KHLLKKK........',
    '.KwKKLLLK.......',
    '..KwKKKLLKK.....',
    '...KwK.KKLaK....',
    '....KwK.KaFK....',
    '.....KwK.KKFK...',
    '......KwK.KFFK..',
    '.......KwK.KFK..',
    '........KwKKFK..',
    '.........KwKKFK.',
    '..........KwKFK.',
    '...........KwLK.',
    '............KK..',
    '................',
  ],
});

// A prism bow: a slender bow of the metal with a long crystal of the islands set at each tip, pointing out past it.
icon('prism_bow', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', a: 'clay.lt' },
  px: [
    '................',
    '..KK............',
    '.KccKKKK........',
    '.KcdLLLLKKK.....',
    '..KdSKKKLLLKK...',
    '...KKK..KKSFaK..',
    '......K...KFaK..',
    '.......K..KFK...',
    '........K..KFK..',
    '.........K.KFK..',
    '..........KKFK..',
    '..........KSFK..',
    '..........KdddK.',
    '...........KddK.',
    '............KK..',
    '................',
  ],
});

// An eclipse bow: a crescent of the violet metal, broad at the grip and narrowing to two horns at the tips, the
// string drawn across it from horn to horn.
icon('eclipse_bow', {
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.hi', L: 'eclipse.lt', S: 'eclipse.sh', w: 'salt' },
  px: [
    '................',
    '................',
    '..KKKKKKK.......',
    '.KHFFFFLLKK.....',
    '.KwKKKSSFLLK....',
    '..KwK.KKSSLFK...',
    '...KwK..KSSFK...',
    '....KwK..KSFFK..',
    '.....KwK..KSFK..',
    '......KwK.KSFK..',
    '.......KwK.KFK..',
    '........KwKKFK..',
    '.........KwKFK..',
    '..........KwLK..',
    '...........KK...',
    '................',
  ],
});

// The Cairn's bow: limbs of dressed stone in short straight lengths, each joint closed with the ember the first comers
// set in their work, strung from tip to tip.
icon('cairn_bow', {
  pal: { K: 'root.0', F: 'stone.face', L: 'stone.lt', S: 'stone.sh', e: 'ember.hi', f: 'ember.lt', w: 'salt' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKLLeLK.....',
    '...KFeSSSFLK....',
    '...KwKKKKSfFK...',
    '....KwK..KSFFK..',
    '.....KwK..KSeK..',
    '......KwK.KSFK..',
    '.......KwKKSFK..',
    '........KwKeK...',
    '.........KwFK...',
    '..........KK....',
    '................',
    '................',
    '................',
  ],
});

// ---- arrows ----

// An arrow: a flint head knapped to a leaf and bound on, a plain shaft, and two grey feathers at the nock.
icon('arrow', {
  pal: { K: 'root.0', G: 'stone.lt', H: 'stone.face', J: 'stone.sh', t: 'timber.lt', f: 'stone.hi', g: 'stone.face', n: 'timber.dk' },
  px: [
    '................',
    '............K...',
    '...........KGK..',
    '..........KGHJK.',
    '..........KHJK..',
    '.........KtKK...',
    '........KtK.....',
    '.......KtK......',
    '......KtK.......',
    '...K.KtK........',
    '..KfKtK.........',
    '.KfftK..........',
    '..KtggK.........',
    '.KnKgK..........',
    '..K.K...........',
    '................',
  ],
});

// A barbed arrow: a forged iron head drawn to a point with two barbs swept back from it, so it holds where it goes in,
// on a plain shaft with pale feathers.
icon('barbed_arrow', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', t: 'timber.lt', f: 'clay.lt', g: 'clay.sh', n: 'timber.dk' },
  px: [
    '................',
    '............KK..',
    '..........KKLHK.',
    '.........KLLFSK.',
    '........KLKFSK..',
    '.........KtKSK..',
    '........KtKSK...',
    '.......KtK.K....',
    '......KtK.......',
    '..KK.KtK........',
    '.KffKtK.........',
    '.KfftKK.........',
    '.KftgggK........',
    '.KnKggK.........',
    '..K.KK..........',
    '................',
  ],
});

// A cinder arrow: a long head of the dark metal still hot from the anvil, the shaft charred in bands below it, and
// short singed feathers.
icon('ember_arrow', {
  pal: { K: 'root.0', L: 'cinder.lt', F: 'cinder.face', S: 'cinder.sh', y: 'ember.lt', t: 'timber.lt', u: 'timber.dk', f: 'clay.sh', g: 'clay.dk', n: 'timber.dk' },
  px: [
    '................',
    '.............K..',
    '............KyK.',
    '...........KLyK.',
    '..........KLFK..',
    '.........KFSK...',
    '........KuKK....',
    '.......KtK......',
    '......KuK.......',
    '.....KtK........',
    '...KKtK.........',
    '..KfuK..........',
    '..KtgK..........',
    '.KnKK...........',
    '..K.............',
    '................',
  ],
});

// An umbrite arrow: a head of the hollow metal grown in a hook like a claw, and short dark feathers of the hollow's
// fliers at the nock.
icon('void_arrow', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', t: 'gloom.lt', f: 'umbra.sh', g: 'umbra.dk', n: 'gloom.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KLLLK..',
    '.........KLKKFK.',
    '..........KLFSK.',
    '.........KtKKK..',
    '........KtK.....',
    '.......KtK......',
    '......KtK.......',
    '.....KtK........',
    '...KKtK.........',
    '..KftK..........',
    '..KtgK..........',
    '.KnKK...........',
    '..K.............',
    '................',
  ],
});

// A prism arrow: a long crystal of the islands for a head, and vanes of thin crystal in place of feathers.
icon('prism_arrow', {
  pal: { K: 'root.0', c: 'prism.hi', d: 'prism.lt', e: 'prism.face', s: 'prism.sh', t: 'clay.lt', n: 'clay.sh' },
  px: [
    '................',
    '............KK..',
    '...........KcdK.',
    '..........KcddK.',
    '.........KcdeK..',
    '........KcdeK...',
    '........KteK....',
    '.......KtKK.....',
    '......KtK.......',
    '...KKKtK........',
    '..KccKtK........',
    '..KctKK.........',
    '.KctsK..........',
    '.KnKsK..........',
    '..K.K...........',
    '................',
  ],
});

// ---- staves ----

// An iron staff: three sticks bound as one with lines cut along them, and at the head a forged seat of three prongs
// closed round a crystal.
icon('iron_staff', {
  pal: { K: 'root.0', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', b: 'arm.lt', c: 'arm', d: 'arm.dk', t: 'timber.lt', u: 'timber.sh', v: 'timber.dk' },
  px: [
    '................',
    '..........K..K..',
    '.........KLKKLK.',
    '.........KLbcSK.',
    '.........KLcdK..',
    '........KLFSSK..',
    '........KtuKK...',
    '.......KtvK.....',
    '......KtuK......',
    '.....KvuK.......',
    '....KtuK........',
    '...KtvK.........',
    '..KtuK..........',
    '.KtuK...........',
    '..KK............',
    '................',
  ],
});

// A lumenite staff: a short blunt crystal of the gem, three texels across, seated in a broad iron collar at the head
// of a pale staff bound in dark cord down its length.
icon('lumenite_staff', {
  pal: { K: 'root.0', F: 'lumen.face', H: 'lumen.hi', L: 'lumen.lt', S: 'lumen.sh', a: 'clay.lt', b: 'clay.sh', c: 'clay.dk', q: 'iron.face', r: 'iron.dk' },
  px: [
    '................',
    '..........KK....',
    '.........KHLK...',
    '........KHLLSK..',
    '.......KKLLFSK..',
    '......KqqLFSrrK.',
    '......KqqqrrrrK.',
    '.......KKcbKKK..',
    '.......KabK.....',
    '......KcbK......',
    '.....KabK.......',
    '....KcbK........',
    '...KabK.........',
    '..KcbK..........',
    '...KK...........',
    '................',
  ],
});

// A cinder staff: a thick charred staff and at its head a heavy cage of the dark metal, four bars closed over a hot
// ember-coloured crystal.
icon('cinder_staff', {
  pal: { K: 'root.0', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk', y: 'ember.hi', o: 'ember.lt', e: 'ember', a: 'timber.sh', b: 'timber.dk' },
  px: [
    '................',
    '.........KKKKK..',
    '........KFFFFFK.',
    '........KFyoeSK.',
    '........KFoeeSK.',
    '........KDDDDDK.',
    '.......KabbKKK..',
    '......KabbK.....',
    '.....KbabK......',
    '....KabbK.......',
    '...KbabK........',
    '..KabbK.........',
    '.KabbK..........',
    '.KabK...........',
    '..KK............',
    '................',
  ],
});

// An umbrite staff: a stem of the hollow's fungus whose head is grown over in a crook of the hollow metal, the crystal
// hung inside the curl.
icon('umbrite_staff', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', b: 'violet.lt', c: 'umbra.hi', t: 'gloom.lt', u: 'gloom.sh' },
  px: [
    '................',
    '.........KKKK...',
    '........KLLLFK..',
    '.......KLKKKKSK.',
    '.......KLKKbKSK.',
    '........KLKcKSK.',
    '.........KtuSK..',
    '........KtuKK...',
    '.......KtuK.....',
    '......KtuK......',
    '.....KtuK.......',
    '....KtuK........',
    '...KtuK.........',
    '..KtuK..........',
    '...KK...........',
    '................',
  ],
});

// A noctrium staff: a seat of the teal metal forged into two prongs at the head of a stem, holding a crystal three
// texels across that the light runs through.
icon('noctrium_staff', {
  pal: { K: 'root.0', D: 'noct.dk', F: 'noct.face', H: 'noct.hi', L: 'noct.lt', S: 'noct.sh', c: 'arm.lt', t: 'gloom.lt', u: 'gloom.sh' },
  px: [
    '................',
    '........K....K..',
    '.......KLK..KLK.',
    '.......KLLKKLSK.',
    '........KLHLSK..',
    '........KLLcSK..',
    '........KLcFSK..',
    '........KSFSDK..',
    '.......KFSSDK...',
    '......KtuKKK....',
    '.....KtuK.......',
    '....KtuK........',
    '...KtuK.........',
    '..KtuK..........',
    '...KK...........',
    '................',
  ],
});

// An aether staff: a light thin rod of the islands' metal, its head an open fork of two long tines with the crystal
// held between their tips and the sky round it.
icon('aether_staff', {
  pal: { K: 'root.0', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', c: 'arm.lt', t: 'aether.lt', u: 'aether.sh' },
  px: [
    '................',
    '........K....K..',
    '.......KLKK.KFK.',
    '.......KLKcKKSK.',
    '.......KLKK.KSK.',
    '........KLKKSK..',
    '.........KLSK...',
    '........KtKK....',
    '.......KuK......',
    '......KtK.......',
    '.....KuK........',
    '....KtK.........',
    '...KuK..........',
    '..KtK...........',
    '...K............',
    '................',
  ],
});

// A prism staff: a tall crystal of the pale stone, three texels across and cut to a point, standing in an iron cup
// on the head of a pale staff.
icon('prism_staff', {
  pal: { K: 'root.0', D: 'prism.dk', F: 'prism.face', H: 'prism.hi', L: 'prism.lt', S: 'prism.sh', a: 'clay.lt', b: 'clay.sh', q: 'iron.lt', r: 'iron.sh' },
  px: [
    '................',
    '..........KK....',
    '.........KHLK...',
    '.........KHLSK..',
    '........KHLFSK..',
    '........KLLFSK..',
    '........KLFSDK..',
    '........KLFSDK..',
    '.......KqrrrrK..',
    '......KabrKKK...',
    '.....KabKK......',
    '....KabK........',
    '...KabK.........',
    '..KabK..........',
    '...KK...........',
    '................',
  ],
});

// An eclipse staff: a heavy grey staff whose seat is a crescent of the violet iron, its horns up round a crystal of
// lees held in the curve.
icon('eclipse_staff', {
  pal: { K: 'root.0', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', v: 'eclipse.lt', b: 'violet.lt', t: 'stone.lt', u: 'stone.sh', w: 'stone.dk' },
  px: [
    '................',
    '........K....K..',
    '.......KvKK.KvK.',
    '.......KLKbKKSK.',
    '.......KLFKKFSK.',
    '........KLFFSK..',
    '........KtuwK...',
    '.......KtuwK....',
    '......KtuwK.....',
    '.....KtuwK......',
    '....KtuwK.......',
    '...KtuwK........',
    '..KtuwK.........',
    '.KtuwK..........',
    '..KKK...........',
    '................',
  ],
});

// Nihan's staff: a rod of dressed stone with cut lines, its head a standing stone cut square like the Cairns and
// broader than the rod, with a line across it that holds the ember's light.
icon('cairn_staff', {
  pal: { K: 'root.0', G: 'stone.lt', H: 'stone.face', J: 'stone.sh', M: 'stone.dk', y: 'ember.hi' },
  px: [
    '................',
    '..........KKKK..',
    '.........KGGGJK.',
    '.........KGHHJK.',
    '........KGyyyMK.',
    '........KGHHJMK.',
    '........KGHJMMK.',
    '.......KGMKKKK..',
    '......KGJK......',
    '.....KGMK.......',
    '....KGJK........',
    '...KGMK.........',
    '..KGJK..........',
    '...KK...........',
    '................',
    '................',
  ],
});

// ---- totems ----

// An iron totem: two whole long bones of a kill crossed from corner to corner, and lashed over their crossing a short
// billet of iron, riveted at each end, that holds the bones' pull.
icon('iron_totem', {
  pal: { K: 'root.0', D: 'iron.dk', F: 'iron.face', H: 'iron.hi', L: 'iron.lt', S: 'iron.sh', b: 'clay.lt', c: 'clay.face', s: 'clay.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KbbK......KbbK.',
    '.KbbcK....KbcsK.',
    '..KcbsK..KbcsK..',
    '...KcbsKKbcsK...',
    '....KLLLLLLSK...',
    '....KLHFFHSDK...',
    '....KSDDDDDDK...',
    '...KbcsKKcbsK...',
    '..KbcsK..KcbsK..',
    '.KbcsK....KcbsK.',
    '.KbsK......KssK.',
    '..KK........KK..',
    '................',
    '................',
  ],
});

// Lumenite totem: a gem cleaved to a long hexagon stands upright, its flats meeting at straight ridges, and the
// bones behind it lie flat and wide, their ends knapped to points.
icon('lumenite_totem', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', H: 'lumen.hi', L: 'lumen.lt', F: 'lumen.sh', S: 'lumen.sh', D: 'lumen.dk' },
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

// An umbrite totem: two whole long bones crossed from corner to corner, and hung where they cross a small billet of
// the dark metal standing on end, a dark socket sunk in its face.
icon('umbrite_totem', {
  pal: { K: 'root.0', D: 'umbra.dk', F: 'umbra.face', H: 'umbra.hi', L: 'umbra.lt', P: 'umbra.pit', S: 'umbra.sh', b: 'clay.lt', c: 'clay.face', s: 'clay.sh' },
  px: [
    '................',
    '..KK........KK..',
    '.KbbK......KbbK.',
    '.KbbcK....KbcsK.',
    '..KcbsK..KbcsK..',
    '...KcbsKKbcsK...',
    '....KcbsbcsK....',
    '.....KLLFSK.....',
    '....KLHFFSDK....',
    '....KLFPPSDK....',
    '....KLFFSSDK....',
    '..KKKKSDDDKKKK..',
    '.KbcsKKKKKKcbsK.',
    '.KbsK......KssK.',
    '..KK........KK..',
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

// An aether totem: two long bones bleached white crossed steeply from corner to corner, and bound over their crossing
// a short thin plate of the light metal, lit along its top.
icon('aether_totem', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', S: 'aether.sh', b: 'salt', c: 'clay.lt', s: 'clay.face' },
  px: [
    '................',
    '...KK......KK...',
    '..KbbK....KbbK..',
    '..KbbcK..KbcsK..',
    '...KcbK..KbcK...',
    '...KcbsKKbcsK...',
    '....KHLLLFSDK...',
    '....KLFFFSSDK...',
    '....KSSDDDDDK...',
    '.....KcbKcbK....',
    '....KbcsKcbsK...',
    '....KbcK.KcbK...',
    '...KbcsK.KcbsK..',
    '...KbsK...KssK..',
    '....KK.....KK...',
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
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.face', s: 'clay.sh', v: 'eclipse.lt', w: 'eclipse.face', H: 'eclipse.hi', L: 'eclipse.face', F: 'eclipse.sh', S: 'eclipse.dk', D: 'eclipse.pit' },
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

// The Cairn's totem: two whole bones crossed low and wide from corner to corner, and set over their crossing a block
// of the first comers' dressed stone, the ember they put in their work glowing in a cut in its face.
icon('cairn_totem', {
  pal: { K: 'root.0', D: 'stone.dk', F: 'stone.face', L: 'stone.lt', S: 'stone.sh', b: 'clay.lt', c: 'clay.face', e: 'ember.hi', f: 'ember.lt' },
  px: [
    '................',
    '................',
    '................',
    '..KK........KK..',
    '.KbbKK....KKbbK.',
    '.KccbbKKKKbbccK.',
    '..KKcLLLLLScKK..',
    '....KLFeFSDK....',
    '....KLfeeSDK....',
    '..KKbSSSDDDbKK..',
    '.KbbccKKKKccbbK.',
    '.KccKK....KKccK.',
    '..KK........KK..',
    '................',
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
  pal: { K: 'root.0', F: 'lumen.pit', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '......KKKK......',
    '....KKPPSFKK....',
    '...KPPPPSSSFK...',
    '..KGPPPPSSSSFK..',
    '..KGPPPLSSSSSK..',
    '..KPPKKKKKKSSK..',
    '..KPPLKLSKSSSK..',
    '..KPLLKLSKSSSK..',
    '..KLLLKLSKSSSK..',
    '..KLLLKKKKSSSK..',
    '..KSSSK..KSSSK..',
    '...KKK....KKK...',
    '................',
    '................',
    '................',
  ],
});

// A cinder helm: a heavy round helm of the dark metal, one brow band forged thick and lit along its edge, a sight
// cut two texels deep across the face under it, and cheek guards dropping three below the dome on either side of an
// open jaw.
icon('cinder_melee_0', {
  pal: { K: 'root.0', H: 'cinder.hi', L: 'cinder.lt', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk' },
  px: [
    '................',
    '.......KK.......',
    '......KHLK......',
    '.....KKLFKK.....',
    '....KLLFFSSK....',
    '...KLFFFSSSDK...',
    '.KKLFFFFSSSSDKK.',
    '.KHLLLLLLLLSSDK.',
    '.KKDKKKKKKKKDKK.',
    '..KFKKKKKKKKSK..',
    '..KLFFSDDSSSDK..',
    '..KLFSKKKKSSDK..',
    '.KLFFK....KSDDK.',
    '.KLSK......KDDK.',
    '..KK........KK..',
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

// An aether helm: a light round cap of the metal with a swept fin at either temple, a slit for the eyes over a
// nasal, short cheek guards, its plate pierced in a row of small holes round the brow so the wind goes through.
icon('aether_melee_0', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '.....KKKKK......',
    '..K.KHLLFSK..K..',
    '.KHKHLLLFFSKKLK.',
    '.KLLHPLLPFSPSSK.',
    '..KLLFFFFFFSDK..',
    '..KLFPPPPPPSDK..',
    '..KLPFFPPFFPDK..',
    '..KLFFSKKSFSDK..',
    '..KLSSK..KSSDK..',
    '...KKK....KKK...',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.lt', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '..KK........KK..',
    '.KHLK......KFLK.',
    '.KLK..KKKK..KFK.',
    '.KLLKKvvLLKKFFK.',
    '..KLLLFqqqFFFK..',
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

// Lumenite cuirass: a breastplate of two cleaved flats meeting down the middle, broad over the shoulders with the
// neck cut between them and deep arm holes under, drawn in at the waist over an iron fauld that parts into two
// tassets; the lit flat on the gem's calm step with one cleaved facet bright at its shoulder.
icon('lumenite_melee_1', {
  pal: { K: 'root.0', G: 'lumen.hi', L: 'lumen.sh', P: 'lumen.lt', S: 'lumen.dk', q: 'iron.lt', r: 'iron.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KPPPK..KSSSK..',
    '.KGPPPLKKSSSSSK.',
    '.KPPPLLLLSSSSSK.',
    '.KPPLLLLSSSSSSK.',
    '..KKLLLLSSSSKK..',
    '....KLLLSSSK....',
    '....KLLLSSSK....',
    '...KLLLLSSSSK...',
    '..KqqqqqrrrrrK..',
    '.KqqqqqqrrrrrrK.',
    '.KqqqqKKKKrrrrK.',
    '..KKKK....KKKK..',
    '................',
    '................',
  ],
});

// A cinder hauberk: a long coat of overlapping dark plates over a high collar, belted, its skirt split in three
// lames to the thigh, the collar's cut edge the only bright one, still hot (cinder.hi, cinder.lt) from the forge.
icon('cinder_melee_1', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', S: 'cinder.sh' },
  px: [
    '................',
    '.....KKKKK......',
    '...KKFSSSDKK....',
    '..KLFSHLLSDDK...',
    '.KLFFFSSSSSDDK..',
    '.KFFFSSSSSSDDK..',
    '.KFFSDSSSDSSDK..',
    '.KFFSSSSSSSSDK..',
    '..KFSDSSSDSDK...',
    '..KFSSSSSSSDK...',
    '..KDDDDDDDDDK...',
    '..KFSDFSDFSDK...',
    '..KFSDFSDFSDK...',
    '..KFSDKSDKSDK...',
    '...KKK.KK.KK....',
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

// An aether breastplate: one closed plate of the light metal shaped to the chest and drawn in at the waist, broad
// straps over the shoulders, the plate pierced in rows of small holes from collar to waist.
icon('aether_melee_1', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KLLFK....KSSDK.',
    '.KLHFFKKKKFSDDK.',
    '.KLLFFFFFFSSDDK.',
    '..KLFPFFPFSPDK..',
    '..KLFFFFFFFSDK..',
    '..KLPFFPPFFPDK..',
    '..KLFFFFFFFSDK..',
    '...KLPFFPFPDK...',
    '...KLFFFFFSDK...',
    '...KSSSSSSDDK...',
    '....KKKKKKKK....',
    '................',
    '................',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.lt', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '....K......K....',
    '...KHK....KLK...',
    '..KKLLKKKKFFKK..',
    '.KHLLLvvLLFFFLK.',
    '.KLLFFLLqFSSFFK.',
    '..KSLLLqFFFFSK..',
    '...KKLFFqqFKK...',
    '....KLFFqqFK....',
    '....KLFFSqFK....',
    '....KLFFSqFK....',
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

// Lumenite cuisses: an iron waist band, two cleaved flats over the thighs with iron knee cops on them, the shins
// drawn in and the feet turned out; the lit flat on the gem's calm step with one bright facet at the hip.
icon('lumenite_melee_2', {
  pal: { K: 'root.0', G: 'lumen.hi', L: 'lumen.sh', P: 'lumen.lt', S: 'lumen.dk', q: 'iron.lt', r: 'iron.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KqqqqqqrrrrrrK.',
    '.KGPPPLLSSSSSSK.',
    '.KPPPLLKKSSSSSK.',
    '.KPPLLK..KSSSSK.',
    '..KLLLK..KSSSK..',
    '.KqqLqK..KrSrrK.',
    '..KLLK....KSSK..',
    '..KLLK....KSSK..',
    '..KLLLK..KSSSK..',
    '.KLLLLK..KSSSSK.',
    '..KKKK....KKKK..',
    '................',
    '................',
    '................',
  ],
});

// Cinder legguards: greaves of the dark metal hung from a narrow band whose top cut edge is still hot (cinder.hi,
// cinder.lt), set wide apart as a smith stands, a round cop at each knee and the foot turned out.
icon('cinder_melee_2', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', S: 'cinder.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KLHLLLLLDK...',
    '...KFSSSSSSDK...',
    '...KFSSDFSSDK...',
    '...KFSSDFSSDK...',
    '..KFSSDKKFSSDK..',
    '..KFSSDKKFSSDK..',
    '.KFFSSDKKFFSSDK.',
    '.KFSSDK..KFSSDK.',
    '.KFSSDK..KFSSDK.',
    '.KFSDK....KFSDK.',
    '.KFSDK....KFSDK.',
    '.KFDDK....KFDDK.',
    '..KKK......KKK..',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.hi', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KLLLLLFFFFFK..',
    '.KHLFFFFSSSSFLK.',
    '.KLFFFvqSLSSSFK.',
    '.KLFqFqFSSSSSFK.',
    '.KSSqqSKKSSSSSK.',
    '..KSqSK..KSSSK..',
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

// An iron hood: a coif of fine mail drawn round over the head, a rounded opening for the face sunk in shade
// (iron.dk, stone.pit), one fold down its left side, falling open under the chin onto the shoulders.
icon('iron_ranged_0', {
  pal: { K: 'root.0', D: 'iron.dk', F: 'iron.face', L: 'iron.lt', P: 'iron.pit', S: 'iron.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KLLLFFSK....',
    '...KLLLFFFSDK...',
    '..KLLFFFFFSSDK..',
    '..KLFFDDDDSSDK..',
    '..KLFDPPPPDSDK..',
    '..KLSDPPPPDSDK..',
    '..KLSDPPPPDSDK..',
    '..KLFSDPPDSSDK..',
    '..KLSFKKKKFSDK..',
    '..KLSFK..KSSDK..',
    '..KSSDK..KDDDK..',
    '...KKK....KKK...',
    '................',
    '................',
  ],
});

// A lumenite hood: a grey wool hood whose long point flops over to the right, a deep round face in shade, one
// fold down its left, and a hem bound in cut lumenite that the light picks out at the shoulders.
icon('lumenite_ranged_0', {
  pal: { K: 'root.0', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', p: 'stone.pit', q: 'stone.face', r: 'stone.sh', s: 'stone.dk' },
  px: [
    '................',
    '......KKKK......',
    '.....KqrrrKKK...',
    '....KqqqrrrrPK..',
    '...KqqqrrrrsPK..',
    '...KqrsssssrPK..',
    '...KqspppprsK...',
    '...KqsppppsrK...',
    '...KqsppppsrK...',
    '...KqqsppsrrK...',
    '...KqGKKKKrrK...',
    '...KGPK..KLPK...',
    '....KK....KK....',
    '................',
    '................',
    '................',
  ],
});

// A cinder hood: a squat round hood of heavy hide the dark metal's colour, the face a deep hollow, one edge of that
// hollow singed and still hot (cinder.hi, cinder.lt) where a spark caught it, falling open at the throat.
icon('cinder_ranged_0', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', P: 'cinder.pit', S: 'cinder.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KFFSSSSK....',
    '...KFFFSSSSDK...',
    '..KFFFSSSSSDDK..',
    '.KFFSHPPPPDSDDK.',
    '.KFSSLPPPPPDSDK.',
    '.KFSSLPPPPPDSDK.',
    '.KFSSSLPPPDDSDK.',
    '.KFSSKKKKKKSDDK.',
    '.KSSDK....KDDDK.',
    '..KKK......KKK..',
    '................',
    '................',
    '................',
  ],
});

// An umbrite hood: a tall cowl of the dark cloth drawn up to a point that leans back, a narrow face hollow deep in
// it, and long front edges falling past the chin.
icon('umbrite_ranged_0', {
  pal: { K: 'root.0', D: 'umbra.dk', F: 'umbra.face', L: 'umbra.lt', P: 'umbra.pit', S: 'umbra.sh' },
  px: [
    '................',
    '........KK......',
    '.......KLSK.....',
    '......KLFSK.....',
    '.....KLFFSDK....',
    '....KLFFSSDK....',
    '...KLFDDDDSDK...',
    '...KLDPPPPDDK...',
    '..KLFDPPPPDSDK..',
    '..KLFSDPPDSSDK..',
    '..KLFSKKKKSSDK..',
    '..KLFSK..KSSDK..',
    '..KLSK....KSDK..',
    '..KSK......KDK..',
    '...K........K...',
    '................',
  ],
});

// A noctrium hood: a small close hood of the teal cloth round a dark face, sewn to a short shoulder cape that flares
// out wide below it, open down the front, one fold in the cape.
icon('noctrium_ranged_0', {
  pal: { K: 'root.0', D: 'noct.dk', F: 'noct.face', L: 'noct.lt', P: 'noct.pit', S: 'noct.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '.....KLLFSK.....',
    '....KLFFFSDK....',
    '...KLFDDDDSDK...',
    '...KLDPPPPDDK...',
    '...KLDPPPPDDK...',
    '...KLFDPPDSDK...',
    '..KLLFSKKSSDDK..',
    '.KLLFFSKKSSSDDK.',
    '.KLFSFSKKSFSSDK.',
    '.KSSSSSKKSDDDDK.',
    '..KKKKK..KKKKK..',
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

// A prism hood: a cowl of the pale cloth drawn to a point where a shard of the crystal (prism.hi) is sewn, a face
// four texels wide sunk in its shade, the cloth falling open at the throat to two lappets.
icon('prism_ranged_0', {
  pal: { K: 'root.0', c: 'prism.hi', L: 'prism.lt', F: 'prism.face', S: 'prism.sh', D: 'prism.dk', P: 'prism.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KcLK......',
    '.....KcLFSK.....',
    '....KLLFFSSK....',
    '...KLFFSSSSDK...',
    '...KLFKKKKSDK...',
    '..KLFKDPPDKSDK..',
    '..KLFKPPPPKSDK..',
    '..KLFKDPPDKSDK..',
    '..KLFFKKKKSSDK..',
    '.KLFFSK..KSSSDK.',
    '.KLFSSK..KSSDDK.',
    '.KSSSDK..KDDDDK.',
    '..KKKK....KKKK..',
    '................',
  ],
});

// An eclipse hood: a deep cowl swept back over the head to one side, the face a hollow five texels wide in its
// shade, and under the chin a round clasp lit at its rim (eclipse.hi), the cowl's shadow side falling long.
icon('eclipse_ranged_0', {
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.lt', L: 'eclipse.lt', P: 'eclipse.dk', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.hi' },
  px: [
    '................',
    '................',
    '....KKKKK.......',
    '...KHLLLLKK.....',
    '..KHLLFFqFSK....',
    '..KLLFFFFSSSK...',
    '..KLFKKKKKSSSK..',
    '..KLKPPPPPKSSK..',
    '..KLKPPPPPKSSSK.',
    '..KLKPPPPPKSSSK.',
    '..KLFKKKKKSSSSK.',
    '..KLFFvFFFSSSK..',
    '..KLFvvvFSSSK...',
    '..KKLFvFSSKK....',
    '....KKKKKK......',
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
  pal: { K: 'root.0', F: 'lumen.pit', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '..KK........KK..',
    '.KGPK......KFLK.',
    '.KGPPK....KFFFK.',
    '.KPFFLKKKKFSSFK.',
    '.KPFFFLLFFSSSFK.',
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

// A cinder jerkin: a long sleeveless coat of hide the dark metal's colour, laced up a deep V at the front and split
// up the skirt, the left edge of that V where it was cut still hot (cinder.hi, cinder.lt), the rest of it dull.
icon('cinder_ranged_1', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', S: 'cinder.sh' },
  px: [
    '................',
    '..KKKK....KKKK..',
    '.KFFFFK..KSSDDK.',
    '.KFFFHSKKSSSDDK.',
    '.KFFFFLDDSSSDDK.',
    '.KFFFFLSDSSSDDK.',
    '..KFFFLDDSSDDK..',
    '..KFFFLDSSSDDK..',
    '..KDDDDDDDDDDK..',
    '..KFFSKKKKSDDK..',
    '..KFFSK..KSDDK..',
    '..KFSK....KSDK..',
    '..KFSK....KSDK..',
    '..KSK......KDK..',
    '...K........K...',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.lt', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk' },
  px: [
    '................',
    '......KKKK......',
    '....KKLLFFKK....',
    '...KLLFFSSFFK...',
    '..KLqFFFSSSSFK..',
    '..KHqFFFSSSSLK..',
    '..KLHqFqSSSLFK..',
    '..KLFHqqLLLSFK..',
    '.KLLFFFFqSSSFFK.',
    '.KLFFFFFSqSSSFK.',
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
  pal: { K: 'root.0', F: 'lumen.pit', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KPPPPPFFFFLK..',
    '.KGPFFFFSSSSFLK.',
    '.KGPFFFKKSSSFFK.',
    '.KPFFSK..KSSSFK.',
    '..KPFSK..KSSFK..',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.hi', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '..K..........K..',
    '.KHKKKKKKKKKKLK.',
    '.KLFLLLLFFFFSFK.',
    '.KSvFFFFSSSSLSK.',
    '..KSSqSKKSSSSK..',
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

// An iron circlet: a plain band forged round, its far side seen from inside in shade, its near side lit along the
// top edge and set with three rivets (iron.hi) where it was closed.
icon('iron_magic_0', {
  pal: { K: 'root.0', D: 'iron.dk', F: 'iron.face', H: 'iron.hi', L: 'iron.lt', S: 'iron.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKSSSDDDKK...',
    '..KSSKKKKKKDDK..',
    '.KLSK......KSDK.',
    '.KLFK......KSDK.',
    '.KLHFKKKKKKFSDK.',
    '.KLLLLLLLLLLSDK.',
    '..KFHFFHFFHFSK..',
    '...KKSSSSDDKK...',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// A lumenite circlet: a narrow iron band, and stood up from its near side in a claw a cut stone of lumenite four
// texels across, lit on its top left facet, rising into the opening.
icon('lumenite_magic_0', {
  pal: { K: 'root.0', D: 'lumen.pit', F: 'lumen.dk', G: 'lumen.hi', P: 'lumen.lt', S: 'lumen.pit', q: 'iron.lt', r: 'iron.sh' },
  px: [
    '................',
    '................',
    '.......KK.......',
    '......KPPK......',
    '....KKGGPPKK....',
    '...KrrPPPPrrK...',
    '..KrrKPPPSKrrK..',
    '..KqrKPPFSKrrK..',
    '..KqrKKFSKKrrK..',
    '..KqqrKDDKrrrK..',
    '..KqqqrDDrqrrK..',
    '...KrqqqqqqrK...',
    '....KKrrrrKK....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A cinder circlet: a heavy band of the dark metal, deep at the front, still hot along its upper cut edge
// (cinder.hi, cinder.lt) and nowhere else, with an ember set in that edge.
icon('cinder_magic_0', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', S: 'cinder.sh', o: 'ember', y: 'ember.lt' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKDDDDDDKK...',
    '..KDDKKKKKKDDK..',
    '.KFSKKyoKKKKDDK.',
    '.KHLLLooLLLLLDK.',
    '.KSFSSSSSSSSDDK.',
    '..KSDDDDDDDDDK..',
    '...KKDDDDDDKK...',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// An umbrite circlet: a narrow band, taller than it is wide for its kind, drawn up at the far side into one
// slender crest of the dark metal that stands over the brow.
icon('umbrite_magic_0', {
  pal: { K: 'root.0', D: 'umbra.dk', F: 'umbra.face', L: 'umbra.lt', S: 'umbra.sh' },
  px: [
    '................',
    '.......K........',
    '......KLK.......',
    '......KFK.......',
    '.....KLFSK......',
    '....KSFSDDKK....',
    '...KSSKKKKDDK...',
    '..KLSK....KDDK..',
    '..KLFK....KSDK..',
    '..KLFFKKKKFSDK..',
    '..KLLLLLLLLSDK..',
    '...KFFFFFFFSK...',
    '....KKSSDDKK....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A noctrium circlet: wide and thin, two strands of the teal metal twisted round each other so the light falls on
// every other turn, left open on a large hollow.
icon('noctrium_magic_0', {
  pal: { K: 'root.0', D: 'noct.dk', F: 'noct.face', H: 'noct.hi', L: 'noct.lt', S: 'noct.sh' },
  px: [
    '................',
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKLSSLDDSDKK..',
    '.KLSKKKKKKKKSDK.',
    '.KFK........KDK.',
    '.KLK........KSK.',
    '.KLFKKKKKKKKSDK.',
    '..KLFLFHHFSFSK..',
    '...KSFSDKSFSK...',
    '....KKKK.KKK....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An aether circlet: a fine band of the light metal, small and high, with a swept feather of it springing up and
// out at either temple.
icon('aether_magic_0', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '................',
    '..KK........KK..',
    '.KHLK.KKKK.KLHK.',
    '..KLLKSSDDKLSK..',
    '.KLLLSKKKKDSSDK.',
    '..KKLFK..KSDKK..',
    '...KLLFKKFSDK...',
    '....KLLLLLSDK...',
    '.....KSSDDKK....',
    '......KKKK......',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A prism circlet: a band whose far side grows three shards of the pale crystal, the middle one tallest, so it
// stands over the brow like frost on a rim.
icon('prism_magic_0', {
  pal: { K: 'root.0', D: 'prism.dk', F: 'prism.face', H: 'prism.hi', L: 'prism.lt', S: 'prism.sh' },
  px: [
    '................',
    '.......K........',
    '......KHK.......',
    '....K.KLK..K....',
    '...KHKKLFKKLK...',
    '...KLFKLSKLFK...',
    '...KLFSFSDDSK...',
    '..KSLKKKKKKDDK..',
    '.KLSK......KSDK.',
    '.KLFK......KSDK.',
    '.KLLFKKKKKKFSDK.',
    '..KLLLLLLLLSDK..',
    '...KFFFFFFFSK...',
    '....KKKKKKKK....',
    '................',
    '................',
  ],
});

// An eclipse circlet: a plain band of the violet metal, and hung at its front over the brow a dark disc of the ore
// with a thin lit crescent at its left edge.
icon('eclipse_magic_0', {
  pal: { K: 'root.0', D: 'eclipse.sh', F: 'eclipse.lt', H: 'eclipse.hi', L: 'eclipse.lt', P: 'eclipse.dk', S: 'eclipse.face', q: 'rose.dk' },
  px: [
    '................',
    '................',
    '................',
    '......KKKK......',
    '....KKSSDDKK....',
    '...KSSKKKKDDK...',
    '..KLSK....KSDK..',
    '..KLFK....KSDK..',
    '..KLLFKKKKFSDK..',
    '...KLLLLLLSDK...',
    '....KKFqDSKK....',
    '....KHPqqPPK....',
    '....KHPqqqPK....',
    '.....KLPPPK.....',
    '......KKKK......',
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
  pal: { K: 'root.0', F: 'lumen.pit', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '.....K....K.....',
    '....KPK..KLK....',
    '...KKPPKKFFKK...',
    '..KGPPFFSSFFFK..',
    '.KGFFFFFSSSSSFK.',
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

// A cinder robe: a long robe of the dark cloth, its hood down behind the neck and its wide sleeves hanging to the
// hip, the hem where it was cut through still hot (cinder.hi, cinder.lt) all along it.
icon('cinder_magic_1', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', P: 'cinder.pit', S: 'cinder.sh' },
  px: [
    '................',
    '......KKKK......',
    '....KKFSSDKK....',
    '...KFFPPSSDDK...',
    '..KFFFSSSSSDDK..',
    '.KFFFFSSSSSSDDK.',
    '.KFFSFSSSSDSDDK.',
    '.KFSSFSSSSDSSDK.',
    '.KSSDFSSSSDDSDK.',
    '..KKFSSSSSSDKK..',
    '...KFSSSSSSDK...',
    '..KFFSSSSSSDDK..',
    '..KFSSSSSSSDDK..',
    '..KHLLLLLLLLDK..',
    '...KKKKKKKKKK...',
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

// An aether robe: a long light shift without sleeves, narrow at the shoulder and tied with a cord, a band of small
// holes pierced across it under the cord, and long folds falling wider to a hem the wind lifts on the left.
icon('aether_magic_1', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh' },
  px: [
    '................',
    '......KKKK......',
    '.....KLFFSK.....',
    '....KLPPPSSK....',
    '....KLFFFSDK....',
    '...KLLFFFSSDK...',
    '...KLFFFFSSDK...',
    '...KSSSSSSDDK...',
    '...KLFPFPFSDK...',
    '..KLFLFFSLFSDK..',
    '..KLFLFFSLFSSDK.',
    '.KLLFLFFSLFSSDK.',
    '.KSSLFFFSLFSSDK.',
    '..KKKSSSSSSDDDK.',
    '.....KKKKKKKKK..',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.lt', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '....K......K....',
    '...KHKKKKKKLK...',
    '...KLHvvLLLFK...',
    '...KLFFFqSSFK...',
    '...KvFFqSSqLK...',
    '..KLvFFqSqSLFK..',
    '..KvFFFFqSSSLK..',
    '..KvFFFqSSSSLK..',
    '.KLvFFFqSSSSLFK.',
    '.KvFFFFFqSSSSLK.',
    '.KvFFFFFSSSSSLK.',
    '.KSSSSSSSSSSSSK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// ---- magic armour, skirt ----

// An iron skirt: plain grey cloth weighted at the hem, belted with a buckle (iron.hi), widening to the knee in folds
// (iron.sh) to a hem in shade.
icon('iron_magic_2', {
  pal: { K: 'root.0', H: 'iron.hi', L: 'iron.lt', F: 'iron.face', S: 'iron.sh', D: 'iron.dk' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '....KLHLFFSK....',
    '....KDDHDDDK....',
    '....KLFSFFSK....',
    '....KLFSFSSK....',
    '...KLFSFFSFSK...',
    '...KLFSFFSFSK...',
    '...KLFSFFSFDK...',
    '..KLFSFFSFFSDK..',
    '..KLFSFFSFFSDK..',
    '..KSSSSSSSSSDK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// A lumenite skirt: long panels stiffened with cleaved flats of the gem hung from a narrow waistband, each panel cut to
// a point, so the hem is a row of points.
icon('lumenite_magic_2', {
  pal: { K: 'root.0', F: 'lumen.pit', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KGGPSSFK....',
    '....KSSSSSSK....',
    '....KPPFFSSK....',
    '...KPPPFFSSSK...',
    '...KPPLFFSSSK...',
    '..KPPLLFFSSSSK..',
    '..KPLLLFFSSSSK..',
    '.KPLLLLFFSSSSSK.',
    '.KLLLLLFFSSSSSK.',
    '.KLSKLSKKSSKSSK.',
    '.KSKKSK..KSKKSK.',
    '..K..K....K..K..',
    '................',
    '................',
  ],
});

// A cinder skirt: a heavy cloth singed dark, its sash knotted at the hip with one end hanging, falling wide in
// folds (cinder.sh) to a hem burnt into ragged points.
icon('cinder_magic_2', {
  pal: { K: 'root.0', L: 'cinder.lt', F: 'cinder.face', S: 'cinder.sh', D: 'cinder.dk' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KLLFFSSK....',
    '....KDDDDDDKKK..',
    '....KLSFFSDKLDK.',
    '...KLFSFFSSKLDK.',
    '...KLFSFFSFKLDK.',
    '..KLFSFFSFSSKDK.',
    '..KLFSFFSFFSSKK.',
    '..KLFSFFSFFSDK..',
    '..KLSFFSFFSFDK..',
    '..KSKKSFKSKKDK..',
    '...K..KK.K..K...',
    '................',
    '................',
  ],
});

// An umbrite skirt: the dark cloth in two tiers, a narrow one from a high waist band and a full one sewn under it
// that stands out wider, each falling in folds (umbra.sh) to a hem in shade.
icon('umbrite_magic_2', {
  pal: { K: 'root.0', L: 'umbra.lt', F: 'umbra.face', S: 'umbra.sh', D: 'umbra.dk' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '....KLLLFFSK....',
    '....KDDDDDDK....',
    '....KLFSFSSK....',
    '...KLFSFFSFSK...',
    '...KLFSFFSFDK...',
    '.KKLLFFSFFSSDKK.',
    '.KLLFFSFFSFSSDK.',
    '.KLFSFFSFFSFSDK.',
    '.KSSSSSSSSSSSDK.',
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

// An aether skirt: a light cloth drawn in at a narrow waist under a band, falling in long thin folds that the
// light catches (aether.lt) and lifting at the hem on a draught, higher on the left.
icon('aether_magic_2', {
  pal: { K: 'root.0', H: 'aether.hi', L: 'aether.lt', F: 'aether.face', S: 'aether.sh', D: 'aether.dk' },
  px: [
    '................',
    '......KKKK......',
    '.....KHLLFK.....',
    '.....KDDDDK.....',
    '....KLLFFSSK....',
    '....KLFLFSSK....',
    '...KLLFLFFSSK...',
    '...KLFFLFFSSK...',
    '..KLLFFLFFFSSK..',
    '..KLFFLFFSFSSK..',
    '..KKLFLFFSFFSSK.',
    '...KKLFFSFFSDDK.',
    '.....KKKKSSDDK..',
    '.........KKKK...',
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
  pal: { K: 'root.0', F: 'eclipse.face', H: 'eclipse.lt', L: 'eclipse.lt', S: 'eclipse.sh', q: 'rose.dk', v: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KHLLLLFFFFLK..',
    '..KSSSSSSSSSSK..',
    '..KLFFFFSSSSFK..',
    '.KLqqFFFSSSSSFK.',
    '.KLFFqqqqqSSSFK.',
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

// A lumenite mask: a smooth long oval cleaved from one stone, its brow left high and lit, two eye holes and a
// straight mouth cut in it, and a bright fleck of the gem under the left eye where it was not polished away.
icon('lumenite_summon_0', {
  pal: { K: 'root.0', D: 'lumen.pit', F: 'lumen.dk', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '......KKKK......',
    '.....KPPPSK.....',
    '....KGPPPFSK....',
    '...KGPPPFFSDK...',
    '...KPPPFFFSDK...',
    '...KPKKFFKKDK...',
    '...KPPFFFFSDK...',
    '...KLLFFFFSDK...',
    '...KLFFFFFSDK...',
    '...KLFPPPPSDK...',
    '....KLFFFSDK....',
    '.....KFFSSK.....',
    '......KFSK......',
    '.......KK.......',
    '................',
  ],
});

// A cinder mask: a heavy face forged in one plate, broad at the cheeks, its brow ridge still hot along its cut
// edge (cinder.hi, cinder.lt) and dark beneath, the eyes deep under it and the mouth a long slot.
icon('cinder_summon_0', {
  pal: { K: 'root.0', D: 'cinder.dk', F: 'cinder.face', H: 'cinder.hi', L: 'cinder.lt', P: 'cinder.pit', S: 'cinder.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KFFFFFFFFSDK..',
    '.KHLLLLLLLLLLDK.',
    '.KSDDDDDDDDDDDK.',
    '.KSSKKDDDDKKDDK.',
    '.KSFSSSSSSSSDDK.',
    '..KFSSSSSSSSDK..',
    '..KFSSSSSSSDDK..',
    '...KSPPPPPPDK...',
    '...KSSSSSSDDK...',
    '....KSSSSDDK....',
    '.....KKDDKK.....',
    '.......KK.......',
    '................',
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

// An aether mask: a light small face drawn to a point at the chin, two eye holes and a thin mouth line, and at either
// temple a swept fin of the metal like the vane of a feather.
icon('aether_summon_0', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '.....KKKKK......',
    '..K.KHLLFSK..K..',
    '.KHKHLLFFFSKKLK.',
    '.KLLLLFFFFSDSSK.',
    '..KLLKKFFKKDSK..',
    '...KLFFFFFSDK...',
    '...KLFFFFFSDK...',
    '...KLFPPPPSDK...',
    '....KLFFFSDK....',
    '.....KLFSDK.....',
    '......KFSK......',
    '.......KK.......',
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

// An eclipse mask: a round face of the violet metal with two eye holes and a mouth line, and behind it, rising past
// its upper right, a dark disc of the ore that the face half covers.
icon('eclipse_summon_0', {
  pal: { K: 'root.0', D: 'eclipse.sh', F: 'eclipse.lt', H: 'eclipse.hi', L: 'eclipse.lt', P: 'eclipse.dk', S: 'eclipse.face', q: 'rose.dk' },
  px: [
    '................',
    '........KKK.....',
    '......KKSDPKK...',
    '.....KSSDPPPPK..',
    '....KKHqLDPPPK..',
    '...KHLLLqqqqqPK.',
    '..KHLLFFFFFSqPK.',
    '..KLKKFFFKKSPPK.',
    '..KLFFFFFFFSPK..',
    '..KLFFFFFFSSPK..',
    '..KLFPPPPFSDK...',
    '..KLFFFFFFSDK...',
    '...KLFFFSDKK....',
    '....KKKKKK......',
    '................',
    '................',
  ],
});

// ---- summon armour, mantle ----

// An iron mantle: a short cape of two riveted plates lapped over the shoulders from a plain collar, open down
// the front on its dark lining.
icon('iron_summon_1', {
  pal: { K: 'root.0', D: 'iron.dk', F: 'iron.face', H: 'iron.hi', L: 'iron.lt', P: 'iron.pit', S: 'iron.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKLFFSKK....',
    '..KKHLPPPPSDKK..',
    '.KHLLFPPPPFSDDK.',
    '.KLLLLFPPFSSSDK.',
    '.KSSSSSPPSSDDDK.',
    '.KLHFFSPPSFHDDK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A lumenite mantle: a long narrow cape of grey wool open down the front on its dark lining, pinned at the throat
// by a clasp cut from one lumenite stone, lit on its top left.
icon('lumenite_summon_1', {
  pal: { K: 'root.0', G: 'lumen.hi', P: 'lumen.lt', q: 'stone.face', r: 'stone.sh', s: 'stone.dk' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKqqrrKK....',
    '...KqqGPPPrrK...',
    '..KqqqPGPPrrrK..',
    '..KqqqqPPrrrsK..',
    '..KqqqqPPrrrsK..',
    '..KqqrqPPrrrsK..',
    '...KqrqPPPrsK...',
    '...KqrqPPPrsK...',
    '...KqqqPPPrsK...',
    '...KqqqPPPrsK...',
    '....KKKKKKKK....',
    '................',
    '................',
  ],
});

// A cinder mantle: heavy hide stiffened over a smith's shoulders, open down the front to a ragged hem, the left
// front edge where it was cut still hot (cinder.hi, cinder.lt) and the rest of it dark.
icon('cinder_summon_1', {
  pal: { K: 'root.0', D: 'cinder.dk', H: 'cinder.hi', L: 'cinder.lt', P: 'cinder.pit', S: 'cinder.sh', t: 'timber.dk', u: 'timber.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKSSDDKK....',
    '..KKSSPPPPDDKK..',
    '.KSSSSPPPPDDDDK.',
    '.KSuSSHPPDDDtDK.',
    '.KSuSSLPPPDDtDK.',
    '.KSuSSLPPPPDtDK.',
    '.KSSKSLPPPPKDDK.',
    '.KSK.KKPPKK.KDK.',
    '..K....KK....K..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An umbrite mantle: a shoulder cape of dark feathers laid in rows, each lit down its shaft, cut away in front and
// falling at the sides in long separate tips.
icon('umbrite_summon_1', {
  pal: { K: 'root.0', D: 'umbra.dk', F: 'umbra.face', L: 'umbra.lt', P: 'umbra.pit', S: 'umbra.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKLLFSKK....',
    '..KKLLPPPPSDKK..',
    '.KLLFFPPPPSSDDK.',
    '.KLFFFFPPFSSDDK.',
    '.KLFLFLPPSFDSDK.',
    '.KLFLFLPPSFDSDK.',
    '.KLFLFKPPKFDSDK.',
    '.KLFLK.KK.KSDDK.',
    '.KLKLK....KSKDK.',
    '.KLKK......KKDK.',
    '..K..........K..',
    '................',
    '................',
  ],
});

// A noctrium mantle: a cape of the teal metal in overlapping round scales, each lit at its top left, open down the
// front and rounded at the hem.
icon('noctrium_summon_1', {
  pal: { K: 'root.0', D: 'noct.dk', F: 'noct.face', H: 'noct.hi', L: 'noct.lt', P: 'noct.pit', S: 'noct.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKLFFSKK....',
    '..KKLHPPPPSDKK..',
    '.KLLFFPPPPFSDDK.',
    '.KLHFLHPPLHFSDK.',
    '.KLFSLFPPSLFSDK.',
    '.KLHFSLPPHFLSDK.',
    '..KLSLFPPSLFSK..',
    '...KLHFPPHFSK...',
    '....KLSPPSSK....',
    '.....KSPPSK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// An aether mantle: a cape of light cloth that the wind lifts and blows out to the left, open down the front, its
// hem fluttering.
icon('aether_summon_1', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKHLFSKK....',
    '..KKHLPPPPSSKK..',
    '.KHLLFPPPPSSDDK.',
    '.KLLLFFPPFFSDDK.',
    '.KLFFLFPPSFSDDK.',
    '.KLLFFFPPSFSDK..',
    '.KLFLFFPPPSDK...',
    '.KLFLFFPPPSK....',
    '.KLFKLFKPSK.....',
    '.KFKKLK.KK......',
    '..K..K..........',
    '................',
    '................',
  ],
});

// A prism mantle: a plain cape of the pale cloth, a shard of the crystal stood up off each shoulder where the yoke
// is sewn to it, the right one shorter.
icon('prism_summon_1', {
  pal: { K: 'root.0', D: 'prism.dk', F: 'prism.face', H: 'prism.hi', L: 'prism.lt', P: 'prism.pit', S: 'prism.sh' },
  px: [
    '................',
    '...K........K...',
    '..KHK.KKKK.KLK..',
    '..KLHKLFFSKKFSK.',
    '..KLFLPPPPSDFSK.',
    '.KLLFFPPPPSSDDK.',
    '.KLFFFFPPFFSSDK.',
    '.KLFFFLPPSFSSDK.',
    '.KLFFSLPPSFSSDK.',
    '..KLFSLPPSFSDK..',
    '..KSSDSPPSDSDK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
  ],
});

// An eclipse mantle: a high collar of the violet metal standing round the neck like a gorget, and under it a
// short cape falling straight, open on its dark lining.
icon('eclipse_summon_1', {
  pal: { K: 'root.0', D: 'eclipse.sh', F: 'eclipse.lt', H: 'eclipse.hi', L: 'eclipse.lt', P: 'eclipse.dk', S: 'eclipse.face', q: 'rose.dk' },
  px: [
    '................',
    '.....KKKKK......',
    '....KHLFSDK.....',
    '....KLPqSDK.....',
    '..KKLLqPSDDKKK..',
    '.KLLFFqPqqSDDDK.',
    '.KLFFFFqqSSSDDK.',
    '.KLFFFLPqqSSDDK.',
    '.KLFFFLPPPSSDDK.',
    '.KLFFFLPPPSSDDK.',
    '..KSSSSPPPDDDK..',
    '...KKKKKKKKKK...',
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
  pal: { K: 'root.0', F: 'lumen.pit', G: 'lumen.hi', L: 'lumen.dk', P: 'lumen.lt', S: 'lumen.pit' },
  px: [
    '................',
    '...K........K...',
    '..KPK......KFK..',
    '.KGPPK....KSSFK.',
    '.KGPPPK..KSSSSK.',
    '.KPPPLK..KSSSSK.',
    '..KPLLK..KSSSK..',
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

// Aether wraps: a pair of light shin wraps, straight strips of the metal's cloth wound round, each turn lit at its
// upper edge and pierced with a hole where the lace goes through.
icon('aether_summon_2', {
  pal: { K: 'root.0', D: 'aether.dk', F: 'aether.face', H: 'aether.hi', L: 'aether.lt', P: 'aether.pit', S: 'aether.sh' },
  px: [
    '................',
    '................',
    '...KK......KK...',
    '..KHLK....KHLK..',
    '..KLFSK...KLFSK.',
    '..KLPSK...KLPSK.',
    '..KFLSK...KFLSK.',
    '..KLFSK...KLFSK.',
    '..KLPDK...KLPDK.',
    '..KFLSK...KFLSK.',
    '..KLFSK...KLFSK.',
    '..KLPSK...KLPSK.',
    '..KSDK.....KSDK.',
    '...KK.......KK..',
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

// Eclipse wraps: a pair of long wraps of the violet cloth, a flared cuff at the top of each, wound down the shin
// in turns that catch the light, and turned out over the foot at the bottom.
icon('eclipse_summon_2', {
  pal: { K: 'root.0', D: 'eclipse.sh', F: 'eclipse.lt', H: 'eclipse.hi', L: 'eclipse.lt', S: 'eclipse.face', q: 'rose.dk' },
  px: [
    '................',
    '..KKKK....KKKK..',
    '.KHLLFK..KLLFSK.',
    '.KLFqSK..KLFSDK.',
    '..KLSK....KLSK..',
    '..KFSK....KFSK..',
    '..KLDK....KLDK..',
    '..KFSK....KFSK..',
    '..KLDK....KLDK..',
    '..KFSK....KFSK..',
    '..KLDK....KLDK..',
    '.KLFSK....KLFSK.',
    '.KSSDK....KSSDK.',
    '..KKK......KKK..',
    '................',
    '................',
  ],
});

// ---- the hide set and the Kuranga mask ----

// A hide cap: a soft round cap of tanned hide sewn from panels, its seam up the middle, a flap hanging over each ear
// and a long thong tie hanging from each flap.
icon('hide_0', {
  pal: { K: 'root.0', f: 'timber.lt', T: 'timber.face', t: 'timber.sh', u: 'timber.dk', e: 'straw.lt' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KffTtttK....',
    '...KfTTTttttK...',
    '..KfTTTTtttttK..',
    '..KfTTTTtttttK..',
    '..KfTTTTtttttK..',
    '..KfTuuuuuuttK..',
    '..KftKKKKKKttK..',
    '..KftK....KttK..',
    '..KeK......KeK..',
    '..KeK......KeK..',
    '..KeK......KeK..',
    '...K........K...',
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

// Heavy Harness: a born hunter's harness, scales of cleaved lumenite laced over each shoulder, two straps from them
// crossing on the chest through an iron buckle two texels across, open between, down to a broad cinder belt with its
// own buckle and four lappets hanging from it.
icon('hunter_harness', {
  pal: { K: 'root.0', a: 'lumen.lt', b: 'lumen.face', c: 'lumen.sh', g: 'iron.hi', h: 'iron.sh', p: 'cinder.face', q: 'cinder.sh', t: 'timber.sh', u: 'timber.dk' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KaabK....KabcK.',
    '.KabbtK..KtbccK.',
    '..KbctuKKtuccK..',
    '...KKtuKKtuKK...',
    '.....KtgguK.....',
    '.....KtghuK.....',
    '....KtuKKtuK....',
    '..KKtuKKKKtuKK..',
    '.KppppppppppqqK.',
    '.KqqqqqhgqqqqqK.',
    '.KtuKtuKKtuKtuK.',
    '.KtuKtuKKtuKtuK.',
    '..KK.KK..KK.KK..',
    '................',
  ],
});

// Long Pike: a long blade of aether, leaf-shaped and narrow, on an iron socket at the head of an ash shaft as long
// as the icon allows, an iron shoe on its butt.
icon('long_pike', {
  pal: { K: 'root.0', h: 'aether.hi', l: 'aether.lt', f: 'aether.face', s: 'aether.sh', e: 'iron.face', g: 'iron.sh', i: 'timber.lt', j: 'timber.sh' },
  px: [
    '................',
    '.............K..',
    '...........KKhK.',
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
    '..KK............',
    '................',
  ],
});

// A Staff of Stone: a thick rod of dressed stone with cut lines along it, older than any staff of wood, and a crystal
// at the head on a seat of lumenite.
icon('stone_staff', {
  pal: { K: 'root.0', G: 'stone.lt', H: 'stone.face', J: 'stone.sh', M: 'stone.dk', a: 'lumen.lt', b: 'lumen.sh', c: 'arm.lt', d: 'arm' },
  px: [
    '................',
    '................',
    '...........KK...',
    '..........KccK..',
    '.........KacdbK.',
    '.........KabbK..',
    '........KGHJK...',
    '.......KGHJK....',
    '......KGHMK.....',
    '.....KGHJK......',
    '....KGHMK.......',
    '...KGHJK........',
    '..KGHJK.........',
    '.KGHMK..........',
    '..KKK...........',
    '................',
  ],
});
