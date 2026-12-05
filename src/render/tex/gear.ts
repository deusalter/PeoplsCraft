// The gear family: every tool, weapon, arrow, staff, totem and piece of armour, by tier (item icons).
// Written in the format of docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8: one
// texel of root.0 round every silhouette, light from the top left, each tier its own make in its metal's ramp.
import { icon } from './map';

// ---- pickaxes ----

// A pick carved whole from one crook of oak: a blunt head of pale heartwood, rough, lashed to the haft with
// straw cord at the eye.
icon('wood_pickaxe', {
  pal: { F: 'timber.face', K: 'root.0', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'timber.face', h: 'timber.hi', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '................',
    '.....KKK........',
    '....KhllKK......',
    '...KlfflllKK....',
    '...KsfKsfflfK...',
    '....KK.KKsabfK..',
    '........KbabK...',
    '.......KFSsfK...',
    '......KFSKsffK..',
    '.....KFSK.KsfK..',
    '....KFSK..KssK..',
    '...KFSK....KK...',
    '..KFSK..........',
    '.KFSK...........',
    '..KK............',
  ],
});

// A knapped stone point bound across the haft with straw cord: one long jagged arm, a short butt behind.
icon('stone_pickaxe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KllK......',
    '.....KlfslK.....',
    '......KKKabKK...',
    '........KbafsK..',
    '.......KLSsfflK.',
    '......KLSKKsfflK',
    '.....KLSK..KsfK.',
    '....KLSK...KsflK',
    '...KLSK.....KsK.',
    '..KLSK.......K..',
    '.KLSK...........',
    '..KK............',
  ],
});

// A forged iron pick: two straight drawn arms tapering to points, a riveted eye, a collar on the haft.
icon('iron_pickaxe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '.....KK.........',
    '....KhlKK.......',
    '...KfllllKK.....',
    '...KsKKflllK....',
    '....K..KsfllK...',
    '........KsfdlK..',
    '........KLfhfK..',
    '.......KLSsfflK.',
    '......KLSKKsflK.',
    '.....KLSK..KsfK.',
    '....KLSK...KsfK.',
    '...KLSK....KsK..',
    '..KLSK......K...',
    '.KLSK...........',
    '..KK............',
  ],
});

// A lumenite pick cleaved from one gem: flat faces meeting at straight ridges, the clear edge at both ends,
// seated in a bound socket.
icon('lumenite_pickaxe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '....KK..........',
    '...KhhKK........',
    '...KlhllKK......',
    '....KsffllK.....',
    '.....KKsfflK....',
    '.......KsablK...',
    '........KbalK...',
    '.......KLSsflK..',
    '......KLSKKsflK.',
    '.....KLSK..KsfhK',
    '....KLSK....KshK',
    '...KLSK......KK.',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A heavy cinder pick: a thick dark head, a hammer face at the back and one pick point with a hot edge.
icon('cinder_pickaxe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '....KKKK........',
    '...KffffK.......',
    '...KfssffK......',
    '...KssdssfK.....',
    '....KKdssflK....',
    '......KKdsflK...',
    '.......KLSsflK..',
    '......KLSKdsflK.',
    '.....KLSK.KdsflK',
    '....KLSK...KdslK',
    '...KLSK.....KdlK',
    '..KLSK.......KK.',
    '.KLSK...........',
    '..KK............',
  ],
});

// An umbrite pick of hollow metal: one curved blade bent back on itself like a claw, its hollow showing as a
// dark channel down the arm.
icon('umbrite_pickaxe', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', h: 'umbra.hi', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '....KKK.........',
    '...KlllKK.......',
    '..KlhffllK......',
    '..KfsKKsflKK....',
    '..KsK..KKpflK...',
    '...K....KspflK..',
    '........KLsflK..',
    '.......KLSspflK.',
    '......KLSKKspfK.',
    '.....KLSK.KspfK.',
    '....KLSK..KssfK.',
    '...KLSK..KssKK..',
    '..KLSK....KK....',
    '.KLSK...........',
    '..KK............',
  ],
});

// A noctrium pick, thinner and harder: two long needle points, the upper one reaching past the eye, a narrow
// waisted head.
icon('noctrium_pickaxe', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '..KK............',
    '.KhlK...........',
    '..KllK..........',
    '...KflKK........',
    '....KfllKK......',
    '.....KKsflKK....',
    '.......KsdflK...',
    '........KLflK...',
    '.......KLSsflK..',
    '......KLSKKsfK..',
    '.....KLSK..KsfK.',
    '....KLSK....KsfK',
    '...KLSK......KsK',
    '..KLSK........K.',
    '.KLSK...........',
    '..KK............',
  ],
});

// An aether pick, light and long: a slender head pierced through with an open window either side of the eye.
icon('aether_pickaxe', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', d: 'aether.dk', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '...KKK..........',
    '..KhllKK........',
    '..KlffllK.......',
    '...KsKKflK......',
    '....KssKflK.....',
    '.....KKsfdlK....',
    '.......KKflKK...',
    '.......KLsfKfK..',
    '......KLSKsKKfK.',
    '.....KLSK.KsffK.',
    '....KLSK...KsfK.',
    '...KLSK.....KsK.',
    '..KLSK.......K..',
    '.KLSK...........',
    '..KK............',
  ],
});

// A prism pick: the metal grown through with crystal, which stands out of the head in two spires at the eye
// and forms the upper point.
icon('prism_pickaxe', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', d: 'prism.dk', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '.........K......',
    '...KK...KcK.....',
    '..KceK.KcecK....',
    '..KeelKKKecK....',
    '...KsfllKeK.....',
    '....KsffllK.....',
    '.....KKsfdlK....',
    '.......KsfflK...',
    '.......KLSsflK..',
    '......KLSKsflK..',
    '.....KLSK.KsfK..',
    '....KLSK...KsfK.',
    '...KLSK....KsK..',
    '..KLSK......K...',
    '.KLSK...........',
    '..KK............',
  ],
});

// An eclipse pick: dark violet iron with veins of set lees running along each arm, the points flared like
// hooks.
icon('eclipse_pickaxe', {
  pal: { K: 'root.0', L: 'root.4', S: 'root.3', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '..KK............',
    '.KllKK..........',
    '.KsfllKK........',
    '..KKsfclKK......',
    '....KsfcllK.....',
    '.....KKsdcfK....',
    '.......KKccfK...',
    '.......KLsfcfK..',
    '......KLSKsfcfK.',
    '.....KLSK.KsflK.',
    '....KLSK..KssfK.',
    '...KLSK..KsKsK..',
    '..KLSK....K.K...',
    '.KLSK...........',
    '..KK............',
  ],
});

// ---- axes ----

// A wooden axe: a thick wedge of hardwood through a split in the haft, lashed above and below with cord.
icon('wood_axe', {
  pal: { F: 'timber.face', K: 'root.0', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '........KK......',
    '.......KllK..KK.',
    '......KlfffKKFSK',
    '.....KlfffsKFSK.',
    '....KlfffsKFSK..',
    '....KfffsaFSK...',
    '.....KssabSK....',
    '......KKFSK.....',
    '......KFSK......',
    '.....KFSK.......',
    '....KFSK........',
    '...KFSK.........',
    '..KFSK..........',
    '.KFSK...........',
    '..KK............',
  ],
});

// A stone axe: a knapped wedge, its edge chipped in scallops, wedged into the haft and bound with cord.
icon('stone_axe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'stone.face', h: 'stone.hi', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '.........K......',
    '.......KKlKK.KK.',
    '......KlfffaKLSK',
    '.....KlffsabLSK.',
    '....KhffsKKLSK..',
    '.....KlfsKLSK...',
    '....KlfsKLSK....',
    '.....KKsLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A forged iron axe: a straight-edged blade with a square poll behind the eye and one rivet through the cheek.
icon('iron_axe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '.........KKK....',
    '......KKKlllK...',
    '.....KhllfffsK..',
    '....KlfffdfssSK.',
    '....KlffffsLSK..',
    '....KlfffsLSK...',
    '.....KlssLSK....',
    '......KKLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A lumenite axe: a blade cleaved flat as a slate, its long straight edge clear, set in a bound socket.
icon('lumenite_axe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '.....KK.........',
    '....KhhKK.......',
    '....KlhllK......',
    '....KlffllKKK...',
    '....KlffflsLSK..',
    '....KlfffabSK...',
    '....KlffsbaK....',
    '....KhssLSK.....',
    '.....KKLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A cinder axe, heavy and dark: a deep bearded blade with a hammer poll, its edge still showing the heat.
icon('cinder_axe', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '................',
    '........KKK.....',
    '......KKsssKK...',
    '.....KlsdssffK..',
    '....KlssdsdffSK.',
    '....KlsssddfSK..',
    '....KlssddLSK...',
    '....KlsssLSK....',
    '.....KlsLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// An umbrite axe: a crescent blade of hollow metal, the hollow open as a dark groove behind the edge.
icon('umbrite_axe', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '.......KK.......',
    '......KllK......',
    '.....KlfsK......',
    '....KlfpKKKKKK..',
    '...KlfpKKffsLSK.',
    '...KlfpfffsLSK..',
    '...KlfpffsLSK...',
    '....KlfpsLSK....',
    '.....KlfsSK.....',
    '......KssK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A noctrium axe: a narrow blade with a long hooked beard that runs down the haft to a hard point.
icon('noctrium_axe', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '........KK......',
    '.......KhlK..KK.',
    '......KlffsKKLSK',
    '.....KlffsKKLSK.',
    '.....KlfsKKLSK..',
    '.....KlfsKLSK...',
    '.....KlfKLSK....',
    '.....KlfLSK.....',
    '.....KlsSK......',
    '.....KLsK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// An aether axe, light and long: a tall thin blade worked open with two windows, the haft running high past it.
icon('aether_axe', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '.........K......',
    '........KlK...KK',
    '.......KlfK..KLS',
    '......KlfKsKKLSK',
    '.....KlfKKsKLSK.',
    '.....KlffKsLSK..',
    '.....KlfKKfSK...',
    '.....KlfKfsK....',
    '......KlfsK.....',
    '......KLsK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A prism axe: a broad blade grown through with crystal, which breaks out of its back in a row of spires.
icon('prism_axe', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '..........K.....',
    '.........KcKK...',
    '......KKKceKcK..',
    '.....KllleeKeK..',
    '....KlfffsKKLSK.',
    '....KlfffsKLSK..',
    '....KlffsKLSK...',
    '.....KlfsLSK....',
    '......KsLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// An eclipse axe: violet iron with a horn hooked up from the top of the blade and a vein of lees through it.
icon('eclipse_axe', {
  pal: { K: 'root.0', L: 'root.4', S: 'root.3', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '.....K..........',
    '....KlK.........',
    '....KlfKKK......',
    '.....KlfllK.KK..',
    '.....KlccfsKLSK.',
    '....KlffcfsLSK..',
    '....KlfffcsSK...',
    '.....KlfssSK....',
    '......KsLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// ---- shovels ----

// A wooden shovel: a paddle split from one board, its end worn round, lashed to the haft.
icon('wood_shovel', {
  pal: { F: 'timber.face', K: 'root.0', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '...........KK...',
    '..........KllK..',
    '.........KlfflK.',
    '........KlfffsK.',
    '.......KlfffsK..',
    '.......KsffsK...',
    '......KbaKsK....',
    '......KabSK.....',
    '......KFSK......',
    '.....KFSK.......',
    '....KFSK........',
    '...KFSK.........',
    '..KFSK..........',
    '.KFSK...........',
    '..KK............',
  ],
});

// A stone shovel: a flat flake of rock knapped to a rough spade, bound into a fork of the haft.
icon('stone_shovel', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'stone.face', h: 'stone.hi', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '............K...',
    '..........KKlK..',
    '.........KhlfK..',
    '........KlffsfK.',
    '.......KlfffsK..',
    '.......KfffsK...',
    '.......KasbsK...',
    '......KbKKKK....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A forged iron spade: a square-ended blade on a riveted socket, a step on its shoulder for the foot.
icon('iron_shovel', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KhllK..',
    '........KlffflK.',
    '.......KlffffsK.',
    '......KsffffsK..',
    '.......KsffsK...',
    '........KdsK....',
    '.......KsdK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A lumenite shovel: a cleaved blade with a chisel end, the clear edge across its tip, set in a bound socket.
icon('lumenite_shovel', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '............KK..',
    '...........KhhK.',
    '..........KlhlK.',
    '.........KlffsK.',
    '........KlffsK..',
    '.......KlffsK...',
    '.......KssaK....',
    '......KbaKK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A cinder shovel, heavy: a deep scoop of dark metal with a thick rolled lip that still glows dull at the edge.
icon('cinder_shovel', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'cinder.dk', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KlllK..',
    '........KlsdslK.',
    '.......KlsddslK.',
    '......KlsddssK..',
    '......KsssssK...',
    '.......KsdsK....',
    '.......KLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// An umbrite shovel: a curled scoop of hollow metal, rolled at both sides so its hollow shows down the middle.
icon('umbrite_shovel', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '...........KK...',
    '..........KllK..',
    '.........KlfplK.',
    '........KlfpfsK.',
    '.......KlfpfsK..',
    '.......KfpfsK...',
    '.......KsfsK....',
    '......KssKK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A noctrium shovel: a narrow pointed blade, long and thin, like a trowel drawn out.
icon('noctrium_shovel', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '.............KhK',
    '............KlfK',
    '...........KlfsK',
    '..........KlfsK.',
    '.........KlfsK..',
    '........KlfsK...',
    '........KfsK....',
    '.......KdsK.....',
    '.......KLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// An aether shovel, light and long: a long haft and a blade worked open in the middle, its rim left whole.
icon('aether_shovel', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '...........KK...',
    '..........KllK..',
    '.........KlfffK.',
    '........KlfKKfK.',
    '.......KlfKKfsK.',
    '.......KfKKfsK..',
    '.......KsffsK...',
    '......KsssKK....',
    '.......KLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// A prism shovel: crystal grown through the metal stands up out of the blade's back as a row of spires.
icon('prism_shovel', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KlllK..',
    '........KlffflK.',
    '.......KlfffsKcK',
    '.......KfffsKceK',
    '.......KsfsKceK.',
    '......KssKKeKK..',
    '.......KK..K....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// An eclipse shovel: a violet blade cut to a forked tip, a vein of lees running from the socket to the fork.
icon('eclipse_shovel', {
  pal: { K: 'root.0', L: 'root.4', S: 'root.3', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '...........K.K..',
    '..........KlKlK.',
    '.........KlfKfK.',
    '........KlfcfsK.',
    '.......KlffcsK..',
    '......KlffcsK...',
    '......KsfcsK....',
    '.......KssK.....',
    '.......KLSK.....',
    '......KLSK......',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
  ],
});

// ---- swords ----

// A wooden sword: one length of oak whittled to a blunt rounded blade, a cord wound round the grip.
icon('wood_sword', {
  pal: { F: 'timber.face', K: 'root.0', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '...........KK...',
    '..........KllK..',
    '.........KlfflK.',
    '........KlffsK..',
    '.......KlffsK...',
    '......KlffsK....',
    '.....KlffsK.....',
    '....KlffsK......',
    '...KSFFsK.......',
    '..KabaKK........',
    '.KbabK..........',
    '.KSSK...........',
    '..KK............',
    '................',
    '................',
  ],
});

// A stone sword: a wooden blade with knapped flakes of stone set along both edges in a row of teeth.
icon('stone_sword', {
  pal: { F: 'timber.face', K: 'root.0', S: 'timber.sh', a: 'straw.lt', b: 'straw.sh', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '............K...',
    '...........KlK..',
    '.........KKlFK..',
    '........KllFSK..',
    '.......KKlFSsK..',
    '......KllFSKK...',
    '.....KKlFSsK....',
    '....KllFSKK.....',
    '...KaFFSsK......',
    '..KbabKKK.......',
    '.KbabK..........',
    '.KSSK...........',
    '..KK............',
    '................',
    '................',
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
icon('lumenite_sword', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '..............K.',
    '............KKhK',
    '...........KhhlK',
    '..........KlhfsK',
    '.........KlhfsK.',
    '........KlhfsK..',
    '.......KlhfsK...',
    '......KlhfsK....',
    '.....KlhfsK.....',
    '....KabfsK......',
    '...KbabKK.......',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '.KSK............',
    '..K.............',
  ],
});

// A cinder sword, heavy: a broad blade that widens toward a clipped point, dark, its edge showing the heat.
icon('cinder_sword', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'cinder.dk', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '..........KKKK..',
    '.........KllllK.',
    '........KlssddK.',
    '.......KlssddK..',
    '......KlssddK...',
    '.....KlssddK....',
    '....KlssddK.....',
    '....KlsddK......',
    '...KdsddK.......',
    '..KddddK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KddK...........',
    '.KdK............',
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
    '..............Kh',
    '.............Klf',
    '............KlfK',
    '...........KlfK.',
    '..........KlfK..',
    '.........KlfK...',
    '........KlfK....',
    '.......KlfK.....',
    '....KKKlfK......',
    '...KfflsK.......',
    '...KfKsK........',
    '...KLSsK........',
    '..KLSKK.........',
    '.KLSK...........',
    '.KSK............',
    '..K.............',
  ],
});

// An aether sword, light and long: the blade worked open down its middle in three windows, its two edges left
// whole.
icon('aether_sword', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '..............K.',
    '.............KlK',
    '............KlfK',
    '...........Klffs',
    '..........KlfKsK',
    '.........KlfKfsK',
    '........KlffsKK.',
    '.......KlfKfsK..',
    '......KlfKfsK...',
    '...K.KlffsKK....',
    '..KlKlfsKK......',
    '..KfsfsK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    '..KK............',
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
    '..............K.',
    '.............KlK',
    '...........KKlfs',
    '..........KllcsK',
    '.........KKlcfK.',
    '........KlfcsK..',
    '.......KKlcsK...',
    '......KlfcsK....',
    '....KKKlcsK.....',
    '...KlsfcsK......',
    '....KfsKK.......',
    '...KLSK.........',
    '..KLSK..........',
    '.KllK...........',
    '.KssK...........',
    '..KK............',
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

// A self bow: one stave of wood, thin even limbs, a cord grip and a hemp string.
icon('wood_bow', {
  pal: { K: 'root.0', a: 'straw.lt', b: 'straw.sh', f: 'timber.face', l: 'timber.lt', s: 'timber.sh', w: 'straw.lt' },
  px: [
    '...KKK..........',
    '..KlllKK........',
    '.KlfffllK.......',
    '..KwKKKflK......',
    '....w..KflK.....',
    '.....w..KabK....',
    '......w..KbaK...',
    '.......w..KfsK..',
    '........w..KfsK.',
    '.........w..KsK.',
    '..........w.KfsK',
    '...........wKfsK',
    '............wfsK',
    '............KsK.',
    '.............K..',
    '................',
  ],
});

// A backed bow: a wooden stave with a strip of hide glued down its back, stone nocks knapped at both tips.
icon('stone_bow', {
  pal: { F: 'timber.face', K: 'root.0', Q: 'stone.lt', R: 'stone.sh', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', w: 'straw.lt' },
  px: [
    '...KKK..........',
    '..KaaaKK........',
    '.KQFFFaaK.......',
    '..KwKKKFaK......',
    '....w..KFaK.....',
    '.....w..KFaK....',
    '......w..KFbK...',
    '.......w..KFbK..',
    '........w..KSbK.',
    '.........w..KbK.',
    '..........w.KSbK',
    '...........wKSbK',
    '............wSbK',
    '............KRK.',
    '.............K..',
    '................',
  ],
});

// An iron recurve: forged limbs whose tips bend back away from the archer, a riveted grip plate.
icon('iron_bow', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh', w: 'clay.lt' },
  px: [
    'KllKKK..........',
    'KlKlllKK........',
    '.KlfffllK.......',
    '..KwKKKflK......',
    '....w..KflK.....',
    '.....w..KldK....',
    '......w..KdlK...',
    '.......w..KfsK..',
    '........w..KfsK.',
    '.........w..KsK.',
    '..........w.KfsK',
    '...........wKfsK',
    '............wfsK',
    '............KsKs',
    '.............Kss',
    '..............KK',
  ],
});

// A lumenite bow: a wooden stave tipped at both ends with a cleaved piece of the gem, its grip bound.
icon('lumenite_bow', {
  pal: { F: 'timber.face', K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh', w: 'snow.lt' },
  px: [
    '.KK.KK..........',
    'KhlKLLKK........',
    'KllFFFLLK.......',
    '.KKwKKKFLK......',
    '....w..KFLK.....',
    '.....w..KabK....',
    '......w..KbaK...',
    '.......w..KFSK..',
    '........w..KFSK.',
    '.........w..KSK.',
    '..........w.KFSK',
    '...........wKFSK',
    '............wfsK',
    '............KfsK',
    '.............KK.',
    '................',
  ],
});

// A cinder bow, heavy: thick dark limbs of the metal with horn tips, a composite for the hardest draw.
icon('cinder_bow', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.dk', d: 'cinder.dk', l: 'cinder.lt', s: 'cinder.sh', w: 'clay.sh' },
  px: [
    '..KKKKK.........',
    '.KsssssKK.......',
    'KaadddsssK......',
    'KbKwKKddssK.....',
    '.K..w.KKddsK....',
    '.....w..KddsK...',
    '......w..KllsK..',
    '.......w.KlldK..',
    '........w.KKddK.',
    '.........w.KddsK',
    '..........w.KddK',
    '...........wKddK',
    '............wddK',
    '............KabK',
    '............KbK.',
    '.............K..',
  ],
});

// An umbrite bow of hollow metal: deep curled limbs, the hollow showing as a dark groove down each, the tips
// turned in.
icon('umbrite_bow', {
  pal: { K: 'root.0', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh', w: 'gloom.hi' },
  px: [
    '...KKKK.........',
    '..KllllKK.......',
    '.KlppppllK......',
    'KlswKKKKplK.....',
    'KsK.w...KplK....',
    '.K...w...KplK...',
    '......w...KpfK..',
    '.......w..KpfK..',
    '........w..KpsK.',
    '.........w.KpsK.',
    '..........wKpsK.',
    '...........wKpsK',
    '..........KswKsK',
    '...........KsssK',
    '............KKK.',
    '................',
  ],
});

// A noctrium longbow, thin and hard: narrow limbs that reach into both corners, the tips cut to points.
icon('noctrium_bow', {
  pal: { K: 'root.0', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh', w: 'gloom.hi' },
  px: [
    'hKKK............',
    'KlllKK..........',
    '.wKKllK.........',
    '..w.KKlK........',
    '...w..KlK.......',
    '....w..KlK......',
    '.....w..KlKK....',
    '......w..KlfK...',
    '.......w..KfsK..',
    '........w..KfK..',
    '.........w..KsK.',
    '..........w..KsK',
    '...........w.KsK',
    '............wKsK',
    '.............wsK',
    '..............Ks',
  ],
});

// An aether bow, light and long: each limb two thin rods with the space between them left open, joined at the
// grip and the tips.
icon('aether_bow', {
  pal: { K: 'root.0', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', w: 'snow.hi' },
  px: [
    '...KKKK.........',
    '..KllllKK.......',
    '.KlKKKKllK......',
    '..wlllKKKlK.....',
    '...wKKllKKlK....',
    '....w.KKlKKlK...',
    '.....w..KlfflK..',
    '......w..KffsK..',
    '.......w..KfKsK.',
    '........w.KfKsK.',
    '.........w.KfKsK',
    '..........wKfKsK',
    '...........wfKsK',
    '............wsKs',
    '.............Kss',
    '..............KK',
  ],
});

// A prism bow: crystal grown through the metal breaks out at both tips and through the grip.
icon('prism_bow', {
  pal: { K: 'root.0', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh', w: 'snow.lt' },
  px: [
    'KcK.KK..........',
    'cecKllKK........',
    'KelfffllK.......',
    '.KKwKKKflK..K...',
    '....w..KflKKcK..',
    '.....w..KflKeK..',
    '......w..KcecK..',
    '.......w..KfsK..',
    '........w..KfsK.',
    '.........w..KsK.',
    '..........w.KfsK',
    '...........wKfsK',
    '............wfsK',
    '............KceK',
    '.............Kec',
    '..............KK',
  ],
});

// An eclipse bow: violet composite limbs with a vein of lees down each, the tips hooked forward like claws.
icon('eclipse_bow', {
  pal: { K: 'root.0', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh', w: 'snow.lt' },
  px: [
    '...KKK..........',
    '..KlllKK........',
    '.KlcccllK.......',
    'KlfwKKcflK......',
    'KfK.w.KKclK.....',
    '.K...w..KcfK....',
    '......w..KcfK...',
    '.......w..KcsK..',
    '........w..KcsK.',
    '.........w..KcK.',
    '..........w.KcsK',
    '...........wKcsK',
    '...........KwcsK',
    '..........KssKK.',
    '.........KsKK...',
    '..........K.....',
  ],
});

// The Cairn's bow: limbs of dressed stone cut with lines that hold a hot light, square tips, a bound grip.
icon('cairn_bow', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', c: 'ember.hi', f: 'stone.face', l: 'stone.lt', s: 'stone.sh', w: 'snow.lt' },
  px: [
    '..KKKK..........',
    '.KllllKK........',
    '.KlfcfllK.......',
    '.KlwKKKclK......',
    '..K.w..KclK.....',
    '.....w..KLSK....',
    '......w..KSLK...',
    '.......w..KcsK..',
    '........w..KcsK.',
    '.........w..KsK.',
    '..........w.KcsK',
    '...........wKcsK',
    '............wssK',
    '...........KsssK',
    '............KKK.',
    '................',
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
    '..K..KLSK.......',
    '.KaKKLSK........',
    '.KabKSK.........',
    '..KabLK.........',
    '..KaLScK........',
    '...KbbcK........',
    '....KKK.........',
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
    '..K..KLSK..K....',
    '.KaKKLSK........',
    '.KabKSK.........',
    '..KabLK.........',
    '..KaLScK........',
    '...KbbcK........',
    '....KKK.........',
    '................',
    '................',
  ],
});

// An arrow with a cinder head that came off the anvil holding the heat of the deep: a heavy blunt head, its
// edge hot.
icon('ember_arrow', {
  pal: { K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'ember.lt', b: 'ember', c: 'ember.dk', d: 'cinder.dk', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KlllK..',
    '........KlssddK.',
    '........KlsddK..',
    '.......KKsddK...',
    '......KLSKKK....',
    '..K..KLSK.......',
    '.KaKKLSK........',
    '.KabKSK.........',
    '..KabLK.........',
    '..KaLScK........',
    '...KbbcK........',
    '....KKK.........',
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
    '..K..KLSK.KK....',
    '.KaKKLSK........',
    '.KabKSK.........',
    '..KabLK.........',
    '..KaLScK........',
    '...KbbcK........',
    '....KKK.........',
    '................',
    '................',
  ],
});

// An arrow with a prism head: a long point of the metal with crystal grown through it standing out as spurs.
icon('prism_arrow', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', a: 'salt', b: 'snow.lt', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '.............KcK',
    '...........KKceK',
    '..........KllfK.',
    '.......K.KlfsKcK',
    '......KcKlfsKceK',
    '......KelfsK.KK.',
    '......KLSKK.....',
    '..K..KLSK.......',
    '.KaKKLSK........',
    '.KabKSK.........',
    '..KabLK.........',
    '..KaLScK........',
    '...KbbcK........',
    '....KKK.........',
    '................',
    '................',
  ],
});

// ---- staves ----

// An iron staff: a stave of oak cut with lines from grip to head, a forged iron cup for a seat and the crystal
// set upright in it.
icon('iron_staff', {
  pal: { D: 'timber.dk', K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '............K...',
    '...........KxK..',
    '..........KxyzK.',
    '.........KlxyzsK',
    '.........KlffsK.',
    '.........KsdsK..',
    '........KLSKK...',
    '.......KLDK.....',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '.KSK............',
    '..K.............',
  ],
});

// A lumenite staff: the seat a cleaved flat of the gem in a bound fork, the crystal laid against it.
icon('lumenite_staff', {
  pal: { D: 'timber.dk', K: 'root.0', L: 'timber.lt', S: 'timber.sh', a: 'clay.lt', b: 'clay.sh', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '...........KK...',
    '..........KhhK..',
    '.........KhlxK..',
    '.........KlfxyK.',
    '........KabfyzK.',
    '........KbaffK..',
    '........KLSKK...',
    '.......KLDK.....',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '.KSK............',
    '..K.............',
  ],
});

// A cinder staff, heavy: a thick dark seat like a fist closed round the crystal, a hot rim on its knuckles.
icon('cinder_staff', {
  pal: { D: 'timber.dk', K: 'root.0', L: 'timber.lt', S: 'timber.sh', d: 'cinder.dk', l: 'cinder.lt', s: 'cinder.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '................',
    '...........KK...',
    '.........KKxyK..',
    '........KlxyzlK.',
    '........KsxyzsK.',
    '........KsdddsK.',
    '........KKddsK..',
    '.......KLDKKK...',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    '.KSK............',
    '..K.............',
  ],
});

// An umbrite staff: the seat a hook of hollow metal curled over the top of the crystal.
icon('umbrite_staff', {
  pal: { D: 'gloom.dk', K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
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
    '.KSK............',
    '..K.............',
  ],
});

// A noctrium staff, thin and hard: a long stave, the seat three narrow prongs holding the crystal high.
icon('noctrium_staff', {
  pal: { D: 'gloom.dk', K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', f: 'noct.face', l: 'noct.lt', s: 'noct.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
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
    'KDSK............',
    '.KK.............',
  ],
});

// An aether staff, light and long: the seat an open ring of the metal with the crystal hung in its middle.
icon('aether_staff', {
  pal: { D: 'snow.dk', K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', x: 'arm.lt', y: 'arm', z: 'arm.dk' },
  px: [
    '.........KlllK..',
    '........KlKKKlK.',
    '.......KlKKxKKfK',
    '.......KlKxyzKfK',
    '.......KlKKzKKsK',
    '........KfKKKsK.',
    '........KLsssK..',
    '.......KLDKKK...',
    '......KLSK......',
    '.....KDSK.......',
    '....KLSK........',
    '...KLDK.........',
    '..KLSK..........',
    '.KDSK...........',
    'KDSK............',
    '.KK.............',
  ],
});

// A prism staff: the crystal is the prism's own, grown up out of the metal seat in three spires.
icon('prism_staff', {
  pal: { D: 'snow.dk', K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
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
    '.KSK............',
    '..K.............',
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

// An iron totem: two carved bones crossed over a forged iron billet, square, with the smith's stamp.
icon('iron_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KhlllllK....',
    '....KlffffsK....',
    '....KlfddfsK....',
    '....KssssssK....',
    '...KCEEKKKERK...',
    '..KCEEK...KERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// A lumenite totem: the bones crossed over a billet cleaved from the gem, six flat faces to a point.
icon('lumenite_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KEChlEEK....',
    '.....KhllfK.....',
    '.....KlffsK.....',
    '....KClfssRK....',
    '...KCEEssKERK...',
    '..KCEEKKK.KERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// A cinder totem: the bones lashed over a heavy lump of the dark metal, still hot at its lip.
icon('cinder_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', d: 'cinder.dk', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KEllllEK....',
    '....KlsssddK....',
    '....KsddddsK....',
    '....KsdddddK....',
    '...KCEddddERK...',
    '..KCEEKKKKKERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// An umbrite totem: the bones crossed over a short tube of hollow metal, its dark bore facing out.
icon('umbrite_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KEClllEK....',
    '.....KlfppfK....',
    '.....KlpKpsK....',
    '....KClfppsK....',
    '...KCEEsssERK...',
    '..KCEEKKKKKERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// A noctrium totem: the bones crossed over a long thin spike of the hard metal driven down between them.
icon('noctrium_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK..K.KCEEK.',
    '..KECEKKhKCEEK..',
    '...KECEKlCEEK...',
    '....KECElEEK....',
    '.....KECfEK.....',
    '.....KCEfRK.....',
    '....KCEEsERK....',
    '...KCEEKsKERK...',
    '..KCEEK.K.KERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// An aether totem: the bones threaded through an open ring of the light metal.
icon('aether_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KEClllEK....',
    '.....KlKKKfK....',
    '.....KlK.KsK....',
    '....KClKKKsK....',
    '...KCEEsssERK...',
    '..KCEEKKKKKERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// A prism totem: the bones crossed over a billet of the metal with crystal standing up out of it.
icon('prism_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KECcCcEK....',
    '.....KceceK.....',
    '.....KlllflK....',
    '....KClffssK....',
    '...KCEsssssRK...',
    '..KCEEKKKKKERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// An eclipse totem: the bones crossed over a violet billet split by a vein of lees.
icon('eclipse_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', c: 'eclipse.hi', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEK..KCEEK..',
    '...KECEKKCEEK...',
    '....KEllllfK....',
    '.....KlfcfsK....',
    '.....KlcffsK....',
    '....KCsssssK....',
    '...KCEEKKKERK...',
    '..KCEEK...KERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});

// The Cairn's lamp: a little lantern of dressed stone with the hot light in its window, the two bones crossed
// behind it.
icon('cairn_totem', {
  pal: { B: 'salt', C: 'clay.lt', E: 'clay.sh', K: 'root.0', R: 'clay.dk', c: 'ember.hi', e: 'ember.lt', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '.KK..........KK.',
    'KBCK........KBCK',
    'KCCEK......KCCEK',
    '.KECEK....KCEEK.',
    '..KECEKKKKCEEK..',
    '...KECElllEEK...',
    '....KElffffK....',
    '.....KlfcefK....',
    '.....KlfeefK....',
    '....KClffssK....',
    '...KCEEsssERK...',
    '..KCEEKKKKKERK..',
    '.KCEEK.....KERK.',
    'KBCEK.......KERK',
    'KCEK........KRRK',
    '.KK..........KK.',
  ],
});
