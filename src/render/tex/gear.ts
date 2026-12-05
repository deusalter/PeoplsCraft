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
    '.....KLSK..KsflK',
    '....KLSK....KslK',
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
    '...Ks..flK......',
    '....Kss.flK.....',
    '.....KKsfdlK....',
    '.......KKflKK...',
    '.......KLsf.fK..',
    '......KLSKs..fK.',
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
    '....KlssLSK.....',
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
    '........K.......',
    '.......KlK...KK.',
    '......KlfK..KLSK',
    '.....Klf.sKKLSK.',
    '....Klf..sKLSK..',
    '....Klff.sLSK...',
    '....Klf..fSK....',
    '....Klf.fsK.....',
    '.....KlfsK......',
    '.....KLsK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    'KLSK............',
    '.KK.............',
  ],
});

// A prism axe: a broad blade grown through with crystal, which breaks out of its back in a row of spires.
icon('prism_axe', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '..........K.....',
    '.........KcKKK..',
    '......KKKceKceK.',
    '.....KllleeKecK.',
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
    '.........KKKK...',
    '........KllllK..',
    '.......KlsdsslK.',
    '.......KlsddsslK',
    '......KlsddsssK.',
    '.....KssssssKK..',
    '......KKsdsK....',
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
    '..........K.KK..',
    '.........KlKllK.',
    '.........KlfplsK',
    '........KlfpfsK.',
    '.......KlfpfsK..',
    '......KsfpfsK...',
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

// A noctrium shovel, thinner and harder than iron: a long blade drawn to a point, lit down its left shoulder and dark
// along its right edge, set off from the narrow haft by a collar one texel deep.
icon('noctrium_shovel', {
  pal: { K: 'root.0', L: 'gloom.lt', S: 'gloom.sh', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '.............KK.',
    '...........KKlhK',
    '.........KKllfsK',
    '........KllffsdK',
    '.......KlfffsdK.',
    '.......KlffsdK..',
    '......KlffssdK..',
    '......KsssddK...',
    '......KdddKK....',
    '.....KLSK.......',
    '....KLSK........',
    '...KLSK.........',
    '..KLSK..........',
    '.KLSK...........',
    'KLSK............',
    '.KK.............',
  ],
});

// An aether shovel, light and long: a long haft and a blade worked open in the middle, its rim left whole.
icon('aether_shovel', {
  pal: { K: 'root.0', L: 'snow.lt', S: 'snow.sh', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '...........KK...',
    '..........KllK..',
    '.........KlfffK.',
    '........Klf..fK.',
    '.......Klf..fsK.',
    '.......Kf..fsK..',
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
    '............KKlK',
    '...........KhllK',
    '..........KllfsK',
    '.........KllfsK.',
    '........KllfsK..',
    '.......KllfsK...',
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
    '..KKKK..........',
    '.KQaaaKK........',
    'KQQFFFaaK.......',
    'KRKwKKKFaK......',
    '.K..w..KFaK.....',
    '.....w..KFaK....',
    '......w..KFbK...',
    '.......w..KFbK..',
    '........w..KSbK.',
    '.........w..KbK.',
    '..........w.KSbK',
    '...........wKSbK',
    '............wSbK',
    '............KRRK',
    '.............KK.',
    '................',
  ],
});

// An iron recurve: forged limbs whose tips bend back away from the archer, a riveted grip plate.
icon('iron_bow', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh', w: 'clay.lt' },
  px: [
    '.KK.............',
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
    '............KssK',
    '.............KK.',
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
    '.KKK............',
    'KhllKK..........',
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
    '..............K.',
  ],
});

// An aether bow, light and long: each limb two thin rods with the space between them left open, joined at the
// grip and the tips.
icon('aether_bow', {
  pal: { K: 'root.0', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', w: 'snow.hi' },
  px: [
    '..KKKK..........',
    '.KllllKK........',
    'Kl....llK.......',
    '.wlll...lK......',
    '..wKKll..lK.....',
    '...w.KKl..lK....',
    '....w..KlfflK...',
    '.....w..KffsK...',
    '......w..Kf.sK..',
    '.......w.Kf.sK..',
    '........w.Kf.sK.',
    '.........wKf.sK.',
    '..........wf.sK.',
    '...........ws.sK',
    '............KssK',
    '.............KK.',
  ],
});

// A prism bow: crystal grown through the metal breaks out at both tips and through the grip.
icon('prism_bow', {
  pal: { K: 'root.0', c: 'snow.hi', e: 'snow.lt', f: 'prism.face', l: 'prism.lt', s: 'prism.sh', w: 'snow.lt' },
  px: [
    '.KK.KK..........',
    'KceKllKK........',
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
    '...........KsceK',
    '............KeK.',
    '.............K..',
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

// Iron a closed helm with a T-shaped sight: forged plain and riveted.
icon('iron_melee_0', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', p: 'iron.pit', s: 'iron.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKhlllllKK...',
    '..KllfffffflfK..',
    '.KlfffffffffffK.',
    '.KlfffffffffffK.',
    '.KlfppppppppffK.',
    '.KlffffppfffffK.',
    '.KlfffffffffffK.',
    '.KlfdffffffdffK.',
    '..KlffdffdffsK..',
    '..KfffssssffdK..',
    '...KsKKKKKKsK...',
    '....K......K....',
    '................',
    '................',
  ],
});

// Lumenite a closed helm with a T-shaped sight: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_melee_0', {
  pal: { K: 'root.0', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', p: 'lumen.pit', s: 'lumen.sh' },
  px: [
    '................',
    '......KKKK......',
    '....KKlllfKK....',
    '...KlffhhfffK...',
    '..KlfflfflffsK..',
    '.KlfflfffflfffK.',
    '.KlfppppppppffK.',
    '.KlffffppfffffK.',
    '.KlfffffffffffK.',
    '..KlffffffffsK..',
    '..KlffffffffsK..',
    '...KlfssssfsK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// Cinder a closed helm with a T-shaped sight: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_melee_0', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKlfffffKK...',
    '..KlfssssssfsK..',
    '.KlsssssssssssK.',
    '.KlsssssssssssK.',
    '.KlsppppppppssK.',
    '.KlssssppsssssK.',
    '.KlsssssssssssK.',
    '.KlsssssssssssK.',
    '..KfssssssssdK..',
    '..KsssddddsspK..',
    '...KdKKKKKKdK...',
    '...KlddddddfK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// Umbrite a closed helm with a T-shaped sight: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_melee_0', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', h: 'umbra.hi', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKhlllllKK...',
    '..KllpffffplfK..',
    '.KlfpffffffpffK.',
    '.KlpffffffffpfK.',
    '..KKppppppppKK..',
    '...KlffppffsK...',
    '..KKlffffffsKK..',
    '.KlfffffffffffK.',
    '..KlffffffffsK..',
    '..KfffssssffdK..',
    '...KsKKKKKKsK...',
    '....K......K....',
    '................',
    '................',
  ],
});

// Noctrium a closed helm with a T-shaped sight: drawn thin and hard, a long point above.
icon('noctrium_melee_0', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', p: 'noct.pit', s: 'noct.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKhlllllKK...',
    '..KllfffffflfK..',
    '..KfffffffffdK..',
    '..KlffffffffsK..',
    '..KlppppppppsK..',
    '..KlfffppfffsK..',
    '..KlffffffffsK..',
    '..KlffffffffsK..',
    '...KlffffffsK...',
    '...KlfssssfsK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// Aether a closed helm with a T-shaped sight: light, with windows cut through it.
icon('aether_melee_0', {
  pal: { K: 'root.0', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', p: 'aether.pit', s: 'aether.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKhlllllKK...',
    '..KllfffffflfK..',
    '.Kls.lffffs.lfK.',
    '.KlfffffffffffK.',
    '.KlfppppppppffK.',
    '.KlffffppfffffK.',
    '.KlfffffffffffK.',
    '..Kf.lffffs.fK..',
    '..KlffffffffsK..',
    '...KlfssssfsK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// Prism a closed helm with a T-shaped sight: with crystal grown up through it.
icon('prism_melee_0', {
  pal: { K: 'root.0', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', p: 'prism.pit', s: 'prism.sh' },
  px: [
    '....K......K....',
    '...KcKKKKKKcK...',
    '..KcehllllhecK..',
    '..KllfffffflfK..',
    '.KlfffffffffffK.',
    '.KlfffffffffffK.',
    '.KlfppppppppffK.',
    '.KlffffppfffffK.',
    '.KlfffffffffffK.',
    '.KlfeffffffeffK.',
    '..KlffffffffsK..',
    '..KfffssssffdK..',
    '...KsKKKKKKsK...',
    '....K......K....',
    '................',
    '................',
  ],
});

// Eclipse a closed helm with a T-shaped sight: violet, a vein of lees through it, its foot flared.
icon('eclipse_melee_0', {
  pal: { K: 'root.0', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', l: 'eclipse.lt', p: 'eclipse.pit', s: 'eclipse.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKhlllllKK...',
    '..KllcffffclfK..',
    '.KlfcffffffcffK.',
    '.KlcffffffffcfK.',
    '.KlfppppppppffK.',
    '.KlffffppfffffK.',
    '.KlfffffffffffK.',
    '.KlfffffffffffK.',
    '..KlffffffffsK..',
    '..KlffssssffsK..',
    '..KfdKKKKKKfdK..',
    '..KsK......KsK..',
    '...K........K...',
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
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlllllllllfK..',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KldffffffdfK..',
    '..KlfsKlsKlffK..',
    '..KlfsKKKKlffK..',
    '..KlffK..KlffK..',
    '..KlhsK..KlhsK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '..KldsK..KldfK..',
    '.KlffsK..KlfffK.',
    '.KfssdK..KfssdK.',
    '..KKKK....KKKK..',
  ],
});

// Lumenite plate legs with a girdle and knee cops: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_melee_2', {
  pal: { K: 'root.0', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KlllllllfK...',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KlfffffffffK..',
    '..KlfsKKKKlffK..',
    '..KlfsK..KlffK..',
    '..KlffK..KlffK..',
    '..KlhsK..KlhsK..',
    '..KlhsK..KllfK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlfsK..',
    '..KfsdK..KfsdK..',
    '...KKK....KKK...',
  ],
});

// Cinder plate legs with a girdle and knee cops: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_melee_2', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KsddddddddpK..',
    '..KlsssssssssK..',
    '..KlsdKfdKfssK..',
    '..KlsdKKKKfssK..',
    '..KlssK..KlssK..',
    '..KfldK..KfldK..',
    '..KlsdK..KfssK..',
    '..KlsdK..KfssK..',
    '.KKlsdK..KfssKK.',
    'KlfssdK..KfssffK',
    'KldddpK..KsdddfK',
    '.KKKKK....KKKKK.',
  ],
});

// Umbrite plate legs with a girdle and knee cops: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_melee_2', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlllllllllfK..',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KlfffffffffK..',
    '..KlpsKlsKlpfK..',
    '...KKpKKKKpKK...',
    '....KpK..KpK....',
    '...KKfK..KfKK...',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '.KlffsK..KlfffK.',
    '.KfssdK..KfssdK.',
    '..KKKK....KKKK..',
  ],
});

// Noctrium plate legs with a girdle and knee cops: drawn thin and hard, a long point above.
icon('noctrium_melee_2', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KlllllllfK...',
    '..KlfffffffffK..',
    '..KfssssssssdK..',
    '...KlffffffsK...',
    '...KlsKlsKlsK...',
    '...KlsKKKKlsK...',
    '...KlfK..KlsK...',
    '...KhsK..KllK...',
    '...KlsK..KlsK...',
    '...KlsK..KlsK...',
    '...KlsK..KlsK...',
    '..KlfsK..KlfsK..',
    '..KfsdK..KfsdK..',
    '...KKK....KKK...',
  ],
});

// Aether plate legs with a girdle and knee cops: light, with windows cut through it.
icon('aether_melee_2', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlllllllllfK..',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KlfffffffffK..',
    '..KlfsKlsKlffK..',
    '..KlfsKKKKlffK..',
    '..KlffK..KlffK..',
    '..KlhsK..KlhsK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlfsK..',
    '..KfsdK..KfsdK..',
    '...KKK....KKK...',
  ],
});

// Prism plate legs with a girdle and knee cops: with crystal grown up through it.
icon('prism_melee_2', {
  pal: { K: 'root.0', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlllllllllfK..',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KleffffffefK..',
    '..KlfsKlsKlffK..',
    '..KlfsKKKKlffK..',
    '..KlffK..KlffK..',
    '..KlhsK..KlhsK..',
    '..KlfsK..KlffK..',
    '.KclfsK..KlflcK.',
    'KcelfsK..KlflecK',
    '.KlffsK..KlfffK.',
    '.KfssdK..KfssdK.',
    '..KKKK....KKKK..',
  ],
});

// Eclipse plate legs with a girdle and knee cops: violet, a vein of lees through it, its foot flared.
icon('eclipse_melee_2', {
  pal: { K: 'root.0', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlllllllllfK..',
    '..KlffffffffsK..',
    '..KfssssssssdK..',
    '..KlfffffffffK..',
    '..KlcsKlsKlcfK..',
    '..KlfcKKKKcffK..',
    '..KlfcK..KcffK..',
    '..KlhsK..KlhsK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '..KlfsK..KlffK..',
    '.KlffsK..KlfffK.',
    '.KfdKK....KKfdK.',
    '..KK........KK..',
  ],
});

// ---- ranged armour, hood ----

// Iron a hood of small plates over a leather collar: forged plain and riveted.
icon('iron_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', p: 'iron.pit', s: 'iron.sh' },
  px: [
    '.....KKKKKK.....',
    '....KlllllfK....',
    '...KlfffffffK...',
    '..KlfffssffffK..',
    '..KlffsppsfffK..',
    '.KlffsppppsfffK.',
    '.KlfsppppppsffK.',
    '.KlfsppppppsffK.',
    '.KlffsppppsfffK.',
    '.KlfffaaaaffffK.',
    'KlfdfaabbaafdffK',
    'KlfffdffffdffffK',
    '.KfssffffffssdK.',
    '..KKKfssssdKKK..',
    '.....KKKKKK.....',
    '................',
  ],
});

// Lumenite a hood of small plates over a leather collar: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', p: 'lumen.pit', s: 'lumen.sh' },
  px: [
    '......KKKK......',
    '.....KlllfK.....',
    '....KlfhhfsK....',
    '...KlflsslfsK...',
    '..KlflsppslffK..',
    '..KlfsppppsfsK..',
    '.KlfsppppppsffK.',
    '.KlfsppppppsffK.',
    '.KlffsppppsfffK.',
    '.KlfffaaaaffffK.',
    '.KlffaabbaaffsK.',
    '.KlffffffffffsK.',
    '..KfsffffffsdK..',
    '...KKKfssdKKK...',
    '......KKKK......',
    '................',
  ],
});

// Cinder a hood of small plates over a leather collar: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '.....KKKKKK.....',
    '....KlffffsK....',
    '...KlsssssssK...',
    '..KlsssddssssK..',
    '..KlssdppdsssK..',
    '.KlssdppppdsssK.',
    '.KlsdppppppdssK.',
    '.KlsdppppppdssK.',
    '.KlssdppppdsssK.',
    '.KlsssaaaassssK.',
    'KlsssaabbaassssK',
    'KlsssssssssssssK',
    '.KsddssssssddpK.',
    '..KKKsddddpKKK..',
    '....KlddddfK....',
    '.....KKKKKK.....',
  ],
});

// Umbrite a hood of small plates over a leather collar: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '.....KKKKKK.....',
    '....KlllllfK....',
    '...KlfffffffK...',
    '..KlpffssffpfK..',
    '..KpffsppsffpK..',
    '.KlpfsppppsfpfK.',
    '..KKfppppppdKK..',
    '...KfppppppdK...',
    '..KKlsppppssKK..',
    '.KlfffaaaaffffK.',
    'KlfffaabbaaffffK',
    'KlfffffffffffffK',
    '.KfssffffffssdK.',
    '..KKKfssssdKKK..',
    '.....KKKKKK.....',
    '................',
  ],
});

// Noctrium a hood of small plates over a leather collar: drawn thin and hard, a long point above.
icon('noctrium_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', p: 'noct.pit', s: 'noct.sh' },
  px: [
    '.....KKKKKK.....',
    '....KlllllfK....',
    '...KlfffffffK...',
    '...KfffssffdK...',
    '...KlfsppsfsK...',
    '..KlfsppppsfsK..',
    '..KlsppppppssK..',
    '..KlsppppppssK..',
    '..KlfsppppsfsK..',
    '..KlffaaaaffsK..',
    '.KlffaabbaaffsK.',
    '.KlffffffffffsK.',
    '..KfsffffffsdK..',
    '...KKfssssdKK...',
    '....KsKKKKsK....',
    '.....K....K.....',
  ],
});

// Aether a hood of small plates over a leather collar: light, with windows cut through it.
icon('aether_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', p: 'aether.pit', s: 'aether.sh' },
  px: [
    '.....KKKKKK.....',
    '....KlllllfK....',
    '...KlfffffffK...',
    '..KlfffssffffK..',
    '..KlffsppsfffK..',
    '.KlffsppppsfffK.',
    '.Kl.fppppppd.lK.',
    '.KlfsppppppsffK.',
    '.Kl.lsppppss.lK.',
    '.KlfffaaaaffffK.',
    '.KlffaabbaaffsK.',
    '.KlffffffffffsK.',
    '..KfsffffffsdK..',
    '...KKKfssdKKK...',
    '......KKKK......',
    '................',
  ],
});

// Prism a hood of small plates over a leather collar: with crystal grown up through it.
icon('prism_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', p: 'prism.pit', s: 'prism.sh' },
  px: [
    '...K.KKKKKK.K...',
    '..KcKlllllfKcK..',
    '.KcelfffffflecK.',
    '..KlfffssffffK..',
    '..KlffsppsfffK..',
    '.KlffsppppsfffK.',
    '.KlfsppppppsffK.',
    '.KlfsppppppsffK.',
    '.KlffsppppsfffK.',
    '.KlfffaaaaffffK.',
    'KlfefaabbaafeffK',
    'KlfffffffffffffK',
    '.KfssffffffssdK.',
    '..KKKfssssdKKK..',
    '.....KKKKKK.....',
    '................',
  ],
});

// Eclipse a hood of small plates over a leather collar: violet, a vein of lees through it, its foot flared.
icon('eclipse_ranged_0', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', p: 'eclipse.pit', s: 'eclipse.sh' },
  px: [
    '.....KKKKKK.....',
    '....KlllllfK....',
    '...KlfffffffK...',
    '..KlcffssffcfK..',
    '..KcffsppsffcK..',
    '.KlcfsppppsfcfK.',
    '.KlfsppppppsffK.',
    '.KlfsppppppsffK.',
    '.KlffsppppsfffK.',
    '.KlfffaaaaffffK.',
    'KlfffaabbaaffffK',
    'KlfffffffffffffK',
    '.KfsffffffffsdK.',
    '..KKfssssssdKK..',
    '...KsKKKKKKsK...',
    '....K......K....',
  ],
});

// ---- ranged armour, jerkin ----

// Iron a jerkin of plates crossed by leather straps: forged plain and riveted.
icon('iron_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KllfK....KllfK.',
    'KlffffKKKKlffffK',
    'KldfffaaaafffdfK',
    'KlfffafbbfaffffK',
    '.KffflfaaflffdK.',
    '..KlflfaaflffK..',
    '..KlfffbbffffK..',
    '..KaaaaaaaaabK..',
    '..KlffaffafffK..',
    '..KldffbbffdfK..',
    '..KlfffaaffffK..',
    '..KfssssssssdK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Lumenite a jerkin of plates crossed by leather straps: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'lumen.dk', f: 'lumen.face', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '...KK......KK...',
    '..KlfK....KlfK..',
    '.KlfffKKKKlffsK.',
    'KlffffaaaafffffK',
    '.KlffafbbfaffsK.',
    '..KlflfaaflfsK..',
    '..KlflfaaflffK..',
    '..KlfffbbffffK..',
    '..KaaaaaaaaabK..',
    '..KlffaffafffK..',
    '..KlfffbbffffK..',
    '..KlfffaaffffK..',
    '...KfssssssdK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// Cinder a jerkin of plates crossed by leather straps: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KlfsK....KlfsK.',
    'KlssssKKKKlssssK',
    'KlssssaaaasssssK',
    'KlsssasbbsassssK',
    '.KsssfsaasfsspK.',
    '..KlsfsaasfssK..',
    '..KlsssbbssssK..',
    '..KaaaaaaaaabK..',
    '..KlssassasssK..',
    '..KlsssbbssssK..',
    '..KlsssaassssK..',
    '..KsddddddddpK..',
    '..KlddddddddfK..',
    '...KKKKKKKKKK...',
  ],
});

// Umbrite a jerkin of plates crossed by leather straps: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KllfK....KllfK.',
    'KlffffKKKKlffffK',
    'KlpfffaaaafffpfK',
    'KlfpfafbbfafpffK',
    '.KKKplfaaflpKKK.',
    '....KlfaaffK....',
    '...KKlfbbfsKK...',
    '..KaaaaaaaaabK..',
    '..KlffaffafffK..',
    '..KlfffbbffffK..',
    '..KlfffaaffffK..',
    '..KfssssssssdK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Noctrium a jerkin of plates crossed by leather straps: drawn thin and hard, a long point above.
icon('noctrium_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '...KK......KK...',
    '.KKlfK....KlfKK.',
    'KlffffKKKKlffffK',
    'KfffffaaaaffffdK',
    '.KlffafbbfaffsK.',
    '..KlflfaaflfsK..',
    '...KllfaaflsK...',
    '...KlffbbffsK...',
    '...KaaaaaaabK...',
    '...KlfaffafsK...',
    '...KlffbbffsK...',
    '...KlffaaffsK...',
    '...KfssssssdK...',
    '...KsKKKKKKsK...',
    '....K......K....',
  ],
});

// Aether a jerkin of plates crossed by leather straps: light, with windows cut through it.
icon('aether_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KllfK....KllfK.',
    'KlffffKKKKlffffK',
    'KlffffaaaafffffK',
    'KlfffafbbfaffffK',
    '.KffflfaaflffdK.',
    '..Kl.lfaaff.lK..',
    '..KlfffbbffffK..',
    '..KaaaaaaaaabK..',
    '..KlffaffafffK..',
    '..Kl.lfbbfs.lK..',
    '..KlfffaaffffK..',
    '...KfssssssdK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// Prism a jerkin of plates crossed by leather straps: with crystal grown up through it.
icon('prism_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '.....K....K.....',
    '..KKKcK..KcKKK..',
    '.KllceK..KeclfK.',
    'KlffffKKKKlffffK',
    'KlefffaaaafffefK',
    'KlfffafbbfaffffK',
    '.KffflfaaflffdK.',
    '..KlflfaaflffK..',
    '..KlfffbbffffK..',
    '..KaaaaaaaaabK..',
    '..KlffaffafffK..',
    '..KlfffbbffffK..',
    '..KlfffaaffffK..',
    '..KfssssssssdK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// Eclipse a jerkin of plates crossed by leather straps: violet, a vein of lees through it, its foot flared.
icon('eclipse_ranged_1', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KllfK....KllfK.',
    'KlffffKKKKlffffK',
    'KlcfffaaaafffcfK',
    'KlfcfafbbfafcffK',
    '.KffclfaaflcfdK.',
    '..KlflfaaflffK..',
    '..KlfffbbffffK..',
    '..KaaaaaaaaabK..',
    '..KlffaffafffK..',
    '..KlfffbbffffK..',
    '.KllfffaaffflsK.',
    '.KfssssssssssdK.',
    '.KsKKKKKKKKKKsK.',
    '..K..........K..',
  ],
});

// ---- ranged armour, rlegs ----

// Iron close leggings belted in leather: forged plain and riveted.
icon('iron_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KaaaaaaaaabK..',
    '..KlffbffbfffK..',
    '..KlffsKKlfffK..',
    '..KldfsKKlfdfK..',
    '..KlffbKKafffK..',
    '..KlffbKKafffK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '..KaffsKKlffbK..',
    '..KaffsKKlffbK..',
    '..KlfdsKKldffK..',
    '..KlffsKKlfffK..',
    '..KfssdKKfssdK..',
    '...KKKK..KKKK...',
  ],
});

// Lumenite close leggings belted in leather: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '..KlffbffbfffK..',
    '..KlhfsKKlfhfK..',
    '..KlffsKKlfffK..',
    '..KlffbKKafffK..',
    '..KlffbKKafffK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '..KaffsKKlffbK..',
    '..KaffsKKlffbK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '...KfsdKKfsdK...',
    '....KKK..KKK....',
  ],
});

// Cinder close leggings belted in leather: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KaaaaaaaaabK..',
    '..KlssbssbsssK..',
    '..KlssdKKfsssK..',
    '..KlssdKKfsssK..',
    '..KlssbKKasssK..',
    '..KlssbKKasssK..',
    '..KlssdKKfsssK..',
    '..KlssdKKfsssK..',
    '..KassdKKfssbK..',
    '..KassdKKfssbK..',
    '..KlssdKKfsssK..',
    '.KlfssdKKfssffK.',
    '.KldddpKKsdddfK.',
    '..KKKKK..KKKKK..',
  ],
});

// Umbrite close leggings belted in leather: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KaaaaaaaaabK..',
    '..KlffbffbfffK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '..KlffbKKafffK..',
    '...KKlbKKasKK...',
    '....KlsKKlsK....',
    '...KKpsKKlpKK...',
    '..KafpsKKlpfbK..',
    '..KaffsKKlffbK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '..KfssdKKfssdK..',
    '...KKKK..KKKK...',
  ],
});

// Noctrium close leggings belted in leather: drawn thin and hard, a long point above.
icon('noctrium_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '..KlffbffbfffK..',
    '..KfffsKKlffdK..',
    '...KlfsKKlfsK...',
    '...KlfbKKafsK...',
    '...KlfbKKafsK...',
    '...KlfsKKlfsK...',
    '...KlfsKKlfsK...',
    '...KlfsKKlfsK...',
    '...KlfsKKlfsK...',
    '...KlfsKKlfsK...',
    '...KlfsKKlfsK...',
    '...KfsdKKfsdK...',
    '....KKK..KKK....',
  ],
});

// Aether close leggings belted in leather: light, with windows cut through it.
icon('aether_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KaaaaaaaaabK..',
    '..KlffbffbfffK..',
    '..Kls.fKKf.lfK..',
    '..KlffsKKlfffK..',
    '..KlffbKKafffK..',
    '..KlffbKKafffK..',
    '..KlffsKKlfffK..',
    '..Kls.fKKf.lfK..',
    '..KaffsKKlffbK..',
    '..KaffsKKlffbK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '...KfsdKKfsdK...',
    '....KKK..KKK....',
  ],
});

// Prism close leggings belted in leather: with crystal grown up through it.
icon('prism_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KaaaaaaaaabK..',
    '..KlffbffbfffK..',
    '..KlffsKKlfffK..',
    '..KlefsKKlfefK..',
    '.KKlffbKKafffKK.',
    'KcclffbKKafflccK',
    '.KelffsKKlffleK.',
    '..KlffsKKlfffK..',
    '..KaffsKKlffbK..',
    '..KaffsKKlffbK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '..KfssdKKfssdK..',
    '...KKKK..KKKK...',
  ],
});

// Eclipse close leggings belted in leather: violet, a vein of lees through it, its foot flared.
icon('eclipse_ranged_2', {
  pal: { K: 'root.0', a: 'timber.sh', b: 'timber.dk', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KaaaaaaaaabK..',
    '..KlffbffbfffK..',
    '..KlffsKKlfffK..',
    '..KlffsKKlfffK..',
    '..KlffbKKafffK..',
    '..KlffbKKafffK..',
    '..KlcfsKKlfcfK..',
    '..KlfcsKKlcffK..',
    '..KafcsKKlcfbK..',
    '..KaffsKKlffbK..',
    '..KlffsKKlfffK..',
    '.KllffsKKlfflsK.',
    'KfssssdKKfssssdK',
    '.KKKKKK..KKKKKK.',
  ],
});

// ---- magic armour, circlet ----

// Iron a circlet rising to a point at the brow: forged plain and riveted.
icon('iron_magic_0', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KlfK......',
    '.K...KlhhfK...K.',
    'KlK.KlfffffK.KlK',
    'KlsKlfffffffKlfK',
    'KlfflffssfflfffK',
    'KlfdffdssdffdffK',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// Lumenite a circlet rising to a point at the brow: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_magic_0', {
  pal: { K: 'root.0', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KhlK......',
    '.KK..KlffsK..KK.',
    'KlsKKlffffsKKlfK',
    'KlfflffssfflfffK',
    'KlfffffssffffffK',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// Cinder a circlet rising to a point at the brow: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_magic_0', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KlsK......',
    '.K...KlllsK...K.',
    'KfK.KlsssssK.KfK',
    'KldKlsssssssKfsK',
    'KlssfssddssfsssK',
    'KlsssssddssssssK',
    'KsddddddddddddpK',
    'KlddddddddddddfK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
  ],
});

// Umbrite a circlet rising to a point at the brow: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_magic_0', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', h: 'umbra.hi', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '................',
    '.......KK.......',
    '......KlfK......',
    '......KlfK......',
    '......KlfK......',
    '.K...KlhhfK...K.',
    'KlK.KlfffffK.KlK',
    'KlsKlfffffffKlfK',
    'KlpflffssfflfpfK',
    'KlfppffssffppffK',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// Noctrium a circlet rising to a point at the brow: drawn thin and hard, a long point above.
icon('noctrium_magic_0', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '.....KKlfKK.....',
    '....KllhhlfK....',
    '..K.KfffffdK.K..',
    '.KfKlfffffffKfK.',
    '.KlflffssfflfsK.',
    '.KlffffssffffsK.',
    '.KfssssssssssdK.',
    '.KsKKKKKKKKKKsK.',
    '..K..........K..',
    '................',
    '................',
  ],
});

// Aether a circlet rising to a point at the brow: light, with windows cut through it.
icon('aether_magic_0', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KlfK......',
    '.K...KlhhfK...K.',
    'KlK.KlfffffK.KlK',
    'KlsKlfffffffKlfK',
    'KlfflffssfflfffK',
    'Kls.ls.fd.ls.lfK',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// Prism a circlet rising to a point at the brow: with crystal grown up through it.
icon('prism_magic_0', {
  pal: { K: 'root.0', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '..K...KlfK...K..',
    '.KcK.KlhhfK.KcK.',
    'KceKKlfffffKKecK',
    'KlsKlfffffffKlfK',
    'KlfflffssfflfffK',
    'KlfefffssfffeffK',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// Eclipse a circlet rising to a point at the brow: violet, a vein of lees through it, its foot flared.
icon('eclipse_magic_0', {
  pal: { K: 'root.0', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KlfK......',
    '.K...KlhhfK...K.',
    'KlK.KlfffffK.KlK',
    'KlsKlfffffffKlfK',
    'KlcflffssfflfcfK',
    'KlfccffssffccffK',
    'KfssssssssssssdK',
    'KfdKKKKKKKKKKfdK',
    '.KK..........KK.',
    '................',
    '................',
  ],
});

// ---- magic armour, robe ----

// Iron a lined robe with a gilt belt and hem: forged plain and riveted.
icon('iron_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KllfK..KllfK..',
    '.KlffffKKlffffK.',
    'KlfdfflaalffdffK',
    'KlffsKlaafKlfffK',
    'KlfsKKlfffKKlffK',
    'KlfdKKlfffKKfffK',
    '.KsKKlfffffKKsK.',
    '..K.KlfffffK.K..',
    '...KlfffffffK...',
    '...KlffaafffK...',
    '..KlffdaadfffK..',
    '..KlffsffsfffK..',
    '..KfssssssssdK..',
    '...KKKKKKKKKK...',
  ],
});

// Lumenite a lined robe with a gilt belt and hem: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', d: 'lumen.dk', f: 'lumen.face', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '....KK....KK....',
    '...KlfK..KlfK...',
    '..KlfffKKlffsK..',
    '.KlffflaalfffsK.',
    'KlffsKlaafKlfffK',
    'KlfsKKlfffKKlffK',
    '.KldKKlfffKKfsK.',
    '..KK.KlffsK.KK..',
    '....KlfffffK....',
    '....KlffffsK....',
    '...KlffaafffK...',
    '...KlffaaffsK...',
    '..KlffsffsfffK..',
    '...KfssssssdK...',
    '....KKKKKKKK....',
  ],
});

// Cinder a lined robe with a gilt belt and hem: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KlfsK..KlfsK..',
    '.KlssssKKlssssK.',
    'KlssssfaafsssssK',
    'KlssdKlaasKfsssK',
    'KlsdKKlsssKKfssK',
    'KlspKKlsssKKsssK',
    '.KdKKlsssssKKdK.',
    '..K.KlsssssK.K..',
    '...KlsssssssK...',
    '...KlssaasssK...',
    '..KlsssaassssK..',
    '.KlfssdssdssffK.',
    '.KlddddddddddfK.',
    '..KKKKKKKKKKKK..',
  ],
});

// Umbrite a lined robe with a gilt belt and hem: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KllfK..KllfK..',
    '.KlffffKKlffffK.',
    'KlfffflaalfffffK',
    'KlpfsKlaafKlfpfK',
    'KlpsKKlfffKKlpfK',
    '.KKsKKlfffKKsKK.',
    '...KKlfffffKK...',
    '....KKKlsKKK....',
    '...KlpffffpfK...',
    '...KlffaafffK...',
    '..KlfffaaffffK..',
    '..KlffsffsfffK..',
    '..KfssssssssdK..',
    '...KKKKKKKKKK...',
  ],
});

// Noctrium a lined robe with a gilt belt and hem: drawn thin and hard, a long point above.
icon('noctrium_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '....KK....KK....',
    '..KKlfK..KlfKK..',
    '.KlffffKKlffffK.',
    '.KfffflaalfffdK.',
    '.KlfsKlaafKlfsK.',
    '.KlsKKlfffKKlsK.',
    '.KldKKlfffKKfsK.',
    '..KKKlfffffKKK..',
    '....KlfffffK....',
    '....KlffffsK....',
    '....KlfaafsK....',
    '...KlffaaffsK...',
    '...KlfsffsfsK...',
    '...KfssssssdK...',
    '....KKKKKKKK....',
  ],
});

// Aether a lined robe with a gilt belt and hem: light, with windows cut through it.
icon('aether_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KllfK..KllfK..',
    '.KlffffKKlffffK.',
    'KlfffflaalfffffK',
    'KlffsKlaafKlfffK',
    'KlfsKKlfffKKlffK',
    'KlfdKKlfffKKfffK',
    '.KsKKlfffffKKsK.',
    '..K.KlfffffK.K..',
    '....KlffffsK....',
    '...Kl.laas.lK...',
    '...KlffaaffsK...',
    '..Klfs.ls.lffK..',
    '...KfssssssdK...',
    '....KKKKKKKK....',
  ],
});

// Prism a lined robe with a gilt belt and hem: with crystal grown up through it.
icon('prism_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '..K..........K..',
    '.KcKKK....KKKcK.',
    'KcellfK..KlllecK',
    '.KlffffKKlffffK.',
    'KlfefflaalffeffK',
    'KlffsKlaafKlfffK',
    'KlfsKKlfffKKlffK',
    'KlfdKKlfffKKfffK',
    '.KsKKlfffffKKsK.',
    '..K.KlfffffK.K..',
    '...KlfffffffK...',
    '...KlffaafffK...',
    '..KlfffaaffffK..',
    '..KlffsffsfffK..',
    '..KfssssssssdK..',
    '...KKKKKKKKKK...',
  ],
});

// Eclipse a lined robe with a gilt belt and hem: violet, a vein of lees through it, its foot flared.
icon('eclipse_magic_1', {
  pal: { K: 'root.0', a: 'gold.lt', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '...KKK....KKK...',
    '..KllfK..KllfK..',
    '.KlffffKKlffffK.',
    'KlfffflaalfffffK',
    'KlcfsKlaafKlfcfK',
    'KlcsKKlfffKKlcfK',
    'KlfdKKlfffKKfffK',
    '.KsKKlfffffKKsK.',
    '..K.KlfffffK.K..',
    '...KlcffffcfK...',
    '...KlffaafffK...',
    '..KlfffaaffffK..',
    '.KllffsffsfflsK.',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
  ],
});

// ---- magic armour, skirt ----

// Iron a lined skirt under a gilt girdle: forged plain and riveted.
icon('iron_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '...KlfffffffK...',
    '...KldffffdfK...',
    '..KlfffffffffK..',
    '..KlfffssffffK..',
    '.KlfffsffsffffK.',
    '.KlffsffffsfffK.',
    'KlfdfsffffsfdffK',
    'KlffsffffffsfffK',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
  ],
});

// Lumenite a lined skirt under a gilt girdle: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', d: 'lumen.dk', f: 'lumen.face', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlfffffffK...',
    '...KlfffffffK...',
    '...KlffffffsK...',
    '..KlfffssffffK..',
    '..KlffsffsffsK..',
    '.KlffsffffsfffK.',
    '.KlffsffffsffsK.',
    'KlffsffffffsfffK',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// Cinder a lined skirt under a gilt girdle: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '...KlsssssssK...',
    '...KlsssssssK...',
    '..KlsssssssssK..',
    '..KlsssddssssK..',
    '.KlsssdssdssssK.',
    '.KlssdssssdsssK.',
    'KlsssdssssdssssK',
    'KlssdssssssdsssK',
    'KsddddddddddddpK',
    'KlddddddddddddfK',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
});

// Umbrite a lined skirt under a gilt girdle: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '.....K....K.....',
    '....KlK..KlK....',
    '...KlKKKKKKlK...',
    '...KaaaaaaabK...',
    '...KlfffffffK...',
    '...KlfffffffK...',
    '..KlfpffffpffK..',
    '..KlpffssffpfK..',
    '.KlfffsffsffffK.',
    '.KlpfsffffsfpfK.',
    'KlfffsffffsffffK',
    'KlffsffffffsfffK',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
  ],
});

// Noctrium a lined skirt under a gilt girdle: drawn thin and hard, a long point above.
icon('noctrium_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlfffffffK...',
    '...KfffffffdK...',
    '...KlffffffsK...',
    '...KlffssffsK...',
    '..KlffsffsffsK..',
    '..KlfsffffsfsK..',
    '.KlffsffffsffsK.',
    '.KlfsffffffsfsK.',
    '.KfssssssssssdK.',
    '.KsKKKKKKKKKKsK.',
    '..K..........K..',
    '................',
  ],
});

// Aether a lined skirt under a gilt girdle: light, with windows cut through it.
icon('aether_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '...KlfffffffK...',
    '...KlfffffffK...',
    '..Kls.lffs.lfK..',
    '..KlfffssffffK..',
    '..KlffsffsffsK..',
    '.Kls.fffffd.lfK.',
    '.KlffsffffsffsK.',
    'KlffsffffffsfffK',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// Prism a lined skirt under a gilt girdle: with crystal grown up through it.
icon('prism_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '...KlfffffffK...',
    '..KKleffffefKK..',
    '.KclfffffffflcK.',
    'KcelfffssffflecK',
    '.KlfffsffsffffK.',
    '.KlffsffffsfffK.',
    'KlfffsffffsffffK',
    'KlffsffffffsfffK',
    'KfssssssssssssdK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
  ],
});

// Eclipse a lined skirt under a gilt girdle: violet, a vein of lees through it, its foot flared.
icon('eclipse_magic_2', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.sh', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KaaaaaaabK...',
    '...KlfffffffK...',
    '...KlfffffffK...',
    '..KlfcffffcffK..',
    '..KlcffssffcfK..',
    '.KlfffsffsffffK.',
    '.KlcfsffffsfcfK.',
    'KlfffsffffsffffK',
    'KlffsffffffsfffK',
    'KfssssssssssssdK',
    'KfdKKKKKKKKKKfdK',
    '.KK..........KK.',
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

// Iron a mantle over the shoulders, fastened with bone: forged plain and riveted.
icon('iron_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlbbKKabfK...',
    '..KlffsKKlfffK..',
    '.KldfffllfffdfK.',
    'KlfffffssffffffK',
    'KlfsfffssfffsffK',
    'KldKlffssfffKffK',
    'KsKKldfssfdfKKsK',
    '.K..KffssfdK..K.',
    '.....KsKKsK.....',
    '......K..K......',
    '................',
    '................',
  ],
});

// Lumenite a mantle over the shoulders, fastened with bone: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'lumen.dk', f: 'lumen.face', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '.....KaaabK.....',
    '....KabKKabK....',
    '...KlfsKKlfsK...',
    '..KlfffllfffsK..',
    '.KlffffssffffsK.',
    'KlfsfffssfffsffK',
    'KldKlffssfffKffK',
    '.KK.KlfssfsK.KK.',
    '.....KlsssK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
});

// Cinder a mantle over the shoulders, fastened with bone: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlbbKKabsK...',
    '..KlssdKKfsssK..',
    '.KlssssffsssssK.',
    'KlsssssddssssssK',
    'KlsdsssddsssdssK',
    'KlpKlssddsssKssK',
    'KdKKlssddsssKKdK',
    '.K..KssddspK..K.',
    '.....KdKKdK.....',
    '.....KlddfK.....',
    '......KKKK......',
    '................',
  ],
});

// Umbrite a mantle over the shoulders, fastened with bone: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '......K..K......',
    '.....KlKKlK.....',
    '....KlKKKKlK....',
    '....KaaaaabK....',
    '...KlbbKKabfK...',
    '..KlffsKKlfffK..',
    '.KlffffllfffffK.',
    'KlpffffssffffpfK',
    'KlfpfffssfffpffK',
    'KldKlpfssfpfKffK',
    'KsKKlffssfffKKsK',
    '.K..KffssfdK..K.',
    '.....KsKKsK.....',
    '......K..K......',
    '................',
    '................',
  ],
});

// Noctrium a mantle over the shoulders, fastened with bone: drawn thin and hard, a long point above.
icon('noctrium_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlbbKKabfK...',
    '...KffsKKlfdK...',
    '..KlfffllfffsK..',
    '.KlffffssffffsK.',
    '.KlsfffssfffssK.',
    '.KsKlffssfffKsK.',
    '..KKlffssfffKK..',
    '....KffssfdK....',
    '.....KsKKsK.....',
    '.....KsKKsK.....',
    '......K..K......',
    '................',
  ],
});

// Aether a mantle over the shoulders, fastened with bone: light, with windows cut through it.
icon('aether_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlbbKKabfK...',
    '..KlffsKKlfffK..',
    '.KlffffllfffffK.',
    'KlfffffssffffffK',
    'KlfsfffssfffsffK',
    'KldKl.lsss.lKffK',
    '.KK.KlfssfsK.KK.',
    '.....KlsssK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
});

// Prism a mantle over the shoulders, fastened with bone: with crystal grown up through it.
icon('prism_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '..K.KaaaaabK.K..',
    '.KcKlbbKKabfKcK.',
    'KcelffsKKlfflecK',
    '.KlefffllfffefK.',
    'KlfffffssffffffK',
    'KlfsfffssfffsffK',
    'KldKlffssfffKffK',
    'KsKKlffssfffKKsK',
    '.K..KffssfdK..K.',
    '.....KsKKsK.....',
    '......K..K......',
    '................',
    '................',
  ],
});

// Eclipse a mantle over the shoulders, fastened with bone: violet, a vein of lees through it, its foot flared.
icon('eclipse_summon_1', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KaaaaabK....',
    '...KlbbKKabfK...',
    '..KlffsKKlfffK..',
    '.KlffffllfffffK.',
    'KlcffffssffffcfK',
    'KlfcfffssfffcffK',
    'KldKlcfssfcfKffK',
    'KsKKlffssfffKKsK',
    '.K..KlfssfsK..K.',
    '....KfdKKfdK....',
    '....KsK..KsK....',
    '.....K....K.....',
    '................',
  ],
});

// ---- summon armour, wraps ----

// Iron leg wraps bound with bone strips: forged plain and riveted.
icon('iron_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KldsKKldfK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KldsKKldfK...',
    '..KlffsKKlfffK..',
    '..KaaabKKaaabK..',
    '..KlffsKKlfffK..',
    '..KfssdKKfssdK..',
    '...KKKK..KKKK...',
  ],
});

// Lumenite leg wraps bound with bone strips: cleaved, its corners cut flat, a ridge along the cleavage.
icon('lumenite_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'lumen.dk', f: 'lumen.face', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '.....KK..KK.....',
    '....KabKKabK....',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KlfsKKlfsK...',
    '..KaaabKKaaabK..',
    '..KlffsKKlfffK..',
    '...KfsdKKfsdK...',
    '....KKK..KKK....',
  ],
});

// Cinder leg wraps bound with bone strips: heavy and dark, a thick lip at the foot hot at its edge.
icon('cinder_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KaabKKaabK...',
    '...KlsdKKfssK...',
    '...KaabKKaabK...',
    '...KlsdKKfssK...',
    '...KaabKKaabK...',
    '...KlsdKKfssK...',
    '...KlsdKKfssK...',
    '...KaabKKaabK...',
    '...KlsdKKfssK...',
    '..KlssdKKfsssK..',
    '..KaaabKKaaabK..',
    '.KlfssdKKfssffK.',
    '.KldddpKKsdddfK.',
    '..KKKKK..KKKKK..',
  ],
});

// Umbrite leg wraps bound with bone strips: hollow metal, its top curled out, the hollow a dark groove.
icon('umbrite_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', p: 'umbra.pit', s: 'umbra.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlpsKKlpfK...',
    '...KaabKKaabK...',
    '....KKfKKfKK....',
    '.....KfKKfK.....',
    '....KKbKKbKK....',
    '...KlfsKKlffK...',
    '..KlfpsKKlpffK..',
    '..KaaabKKaaabK..',
    '..KlffsKKlfffK..',
    '..KfssdKKfssdK..',
    '...KKKK..KKKK...',
  ],
});

// Noctrium leg wraps bound with bone strips: drawn thin and hard, a long point above.
icon('noctrium_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'noct.dk', f: 'noct.face', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '.....KK..KK.....',
    '....KabKKabK....',
    '...KlfsKKlffK...',
    '...KfabKKaadK...',
    '....KlsKKlsK....',
    '....KabKKabK....',
    '....KlsKKlsK....',
    '....KlsKKlsK....',
    '....KabKKabK....',
    '....KlsKKlsK....',
    '...KlfsKKlfsK...',
    '...KaabKKaabK...',
    '...KlfsKKlfsK...',
    '...KfsdKKfsdK...',
    '....KKK..KKK....',
  ],
});

// Aether leg wraps bound with bone strips: light, with windows cut through it.
icon('aether_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'aether.dk', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...Kl.fKKf.lK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...Kl.fKKf.lK...',
    '...KlfsKKlfsK...',
    '..KaaabKKaaabK..',
    '..KlffsKKlfffK..',
    '...KfsdKKfsdK...',
    '....KKK..KKK....',
  ],
});

// Prism leg wraps bound with bone strips: with crystal grown up through it.
icon('prism_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'snow.hi', d: 'prism.dk', e: 'prism.hi', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlesKKlefK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KlfsKKlffK...',
    '..KcaabKKaaacK..',
    '.KcelfsKKlflecK.',
    '..KlffsKKlfffK..',
    '..KaaabKKaaabK..',
    '..KlffsKKlfffK..',
    '..KfssdKKfssdK..',
    '...KKKK..KKKK...',
  ],
});

// Eclipse leg wraps bound with bone strips: violet, a vein of lees through it, its foot flared.
icon('eclipse_summon_2', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'eclipse.hi', d: 'eclipse.dk', f: 'eclipse.face', l: 'eclipse.lt', s: 'eclipse.sh' },
  px: [
    '................',
    '....KKK..KKK....',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KaabKKaabK...',
    '...KlcsKKlcfK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '...KlcsKKlcfK...',
    '...KaabKKaabK...',
    '...KlfsKKlffK...',
    '..KlfcsKKlcffK..',
    '..KaaabKKaaabK..',
    '.KllffsKKlfflsK.',
    'KfssssdKKfssssdK',
    '.KKKKKK..KKKKKK.',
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

// Hide trousers: tanned hide gathered at a drawstring waist, a patch sewn on one knee.
icon('hide_2', {
  pal: { K: 'root.0', a: 'straw.lt', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', p: 'timber.pit', s: 'timber.sh' },
  px: [
    '................',
    '...KKKKKKKKKK...',
    '..KlllllllllfK..',
    '..KsadaddadapK..',
    '..KlfffffffffK..',
    '..KlfffssffffK..',
    '..KlffdKKffffK..',
    '..KlffdKKffffK..',
    '..KldddKKfddfK..',
    '..KldfdKKffdfK..',
    '..KlffdKKffffK..',
    '..KlffdKKffffK..',
    '..KlffdKKffffK..',
    '.KlfffdKKfffffK.',
    '.KfsssdKKfsssdK.',
    '..KKKKK..KKKKK..',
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
