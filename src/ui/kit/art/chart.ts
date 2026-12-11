import type { Colour } from '../palette';
import { type PixelMap, coded, pixmap } from '../pixmap';

/** The eight kinds of ground a chart is drawn in, as a map is drawn: not every country, only what it is to walk on. */
export type MapKind = 'water' | 'sand' | 'grass' | 'forest' | 'stone' | 'snow' | 'settlement' | 'unknown';

/**
 * The chart's palette, fixed: each kind's flat tone and the darker tone of its edge. A kind standing higher than its
 * neighbour (land over water, stone over grass, a roof over the field round it) is ringed by one unit of its edge, the
 * shore and cliff lines; ground not yet walked is parchment, ringed in `clay.sh` where it meets the known.
 */
export const MAP_TONES: Record<MapKind, readonly [face: Colour, edge: Colour]> = {
  water: ['arm.dk', 'arm.dk'],
  sand: ['timber.hi', 'timber.face'],
  grass: ['growth', 'growth.dk'],
  forest: ['growth.dk', 'root.1'],
  stone: ['stone.face', 'stone.sh'],
  snow: ['salt', 'stone.lt'],
  settlement: ['timber.sh', 'timber.pit'],
  unknown: ['root.1', 'root.0'],
};

/** The lit tone of each kind, for a cell of it whose neighbour above or to the left stands lower: the light falls on it. */
export const MAP_LIT: Record<MapKind, Colour> = {
  water: 'arm', sand: 'salt', grass: 'growth.lt', forest: 'growth', stone: 'stone.lt', snow: 'salt', settlement: 'timber.face', unknown: 'root.1',
};

/** Water beside land: the shallows, a band one cell wide along every shore. */
export const MAP_SHALLOWS: Colour = 'arm';

/** How high each kind stands, for the shore and cliff lines. */
export const MAP_HEIGHT: Record<MapKind, number> = { water: 0, sand: 1, grass: 2, forest: 3, settlement: 4, stone: 5, snow: 6, unknown: -1 };

// Marks on the map's chart, 7 by 7 like the compass's: a known altar, a raised gate, and one's own arrow in one's
// seat colour, pointing the way one faces in four quarters.

export const ALTAR_MARK = coded([
  '...K...',
  '..KyK..',
  'KKKKKKK',
  'KAGGGHK',
  '.KGHHK.',
  'KGHHHJK',
  'KKKKKKK',
], 'chart.altar');

/** Defeated boss altar: bright growth.lt check mark over the stone altar base. */
export const ALTAR_DONE_MARK = coded([
  '...KKK.',
  '.KKKnK.',
  'KnKnKK.',
  'KKnKKKK',
  'KAGGGHK',
  'KGHHHJK',
  'KKKKKKK',
], 'chart.altar.done');

/** Unlocked Waystone fast-travel obelisk: cyan/arm diamond crystal with salt heart. */
export const WAYSTONE_MARK = coded([
  '...K...',
  '..KcK..',
  '.KcWbK.',
  'KcWWbBK',
  '.KbBCK.',
  '..KCK..',
  '...K...',
], 'chart.waystone');

/** Living Town Hub: warm timber/ember gabled hearth hall with chimney crest. */
export const TOWN_MARK = coded([
  '...K.K.',
  '..KeKfK',
  '.KeoOKK',
  'KeooOOK',
  'KfTyTTK',
  'KfToTTK',
  'KKKKKKK',
], 'chart.town');

/** Explored biome landmark: gilt/clay stepped monolith pillar with salt highlight. */
export const LANDMARK_MARK = coded([
  '..KKK..',
  '..KWK..',
  '.KWFSK.',
  '.KLFSK.',
  '.KLFYK.',
  'KLFSSYK',
  'KKKKKKK',
], 'chart.landmark');

/** Era-II Turning Seam Vein: jagged violet/cyan crystalline fissure. */
export const SEAM_MARK = coded([
  '..KKK..',
  '..KcK..',
  '.KcvK..',
  'KcvVKK.',
  '.KKvcK.',
  '..KVcK.',
  '..KKKK.',
], 'chart.seam');

/** Procedural multi-room Dungeon Complex: dressed stone archway with glowing ember rune heart. */
export const DUNGEON_MARK = coded([
  '.KKKKK.',
  'KAGGHJK',
  'KGkkkJK',
  'KGkykJK',
  'KHkokJK',
  'KHkOkMK',
  'KKKKKKK',
], 'chart.dungeon');

/** Underground Quartz Grotto: faceted cyan/salt crystal cluster rising from deepstone. */
export const CAVERN_QUARTZ_MARK = coded([
  '...K...',
  '.K.KWK.',
  'KcKWcK.',
  'KcbccCK',
  'KbcCCCK',
  '.KCCMK.',
  '..KKK..',
], 'chart.cavern.quartz');

/** Underground Magma Vault: dark obsidian arch framing a blazing ember/blood molten core. */
export const CAVERN_MAGMA_MARK = coded([
  '.KKKKK.',
  'KJMzzMK',
  'KMzRzMK',
  'KzRyRzK',
  'KzRoRzK',
  'KqRROqK',
  'KKKKKKK',
], 'chart.cavern.magma');

/** Underground Spore Hollow: bioluminescent teal/growth/violet mushroom cap on pale stem. */
export const CAVERN_FUNGAL_MARK = coded([
  '..KKK..',
  '.KcvnK.',
  'KcvVncK',
  'KVVcCCK',
  '.KKLKK.',
  '..KFK..',
  '..KKK..',
], 'chart.cavern.fungal');

/** Floating Sky-Island: stepped cloud-marble floating isle crowned with a golden astrolabe glint. */
export const SKY_ISLAND_MARK = coded([
  '...K...',
  '..KyK..',
  '.KWoWK.',
  'KWWAAbK',
  'KGGHHbK',
  '.KJMJK.',
  '..KKK..',
], 'chart.sky_island');

/** Crucible Trial Altar: gilded chalice/obelisk cradling a blazing violet/salt trial flame. */
export const TRIAL_ALTAR_MARK = coded([
  '...K...',
  '..KvK..',
  '.KvWvK.',
  'KyoVoyK',
  '.KoOYK.',
  '..KYK..',
  '.KKKKK.',
], 'chart.trial_altar');

export const GATE_MARK = coded([
  '.KKKKK.',
  'KhhhhjK',
  'KhvvvjK',
  'KhvVvjK',
  'KhvvvjK',
  'KhvvvjK',
  'KKKKKKK',
], 'chart.gate');

// A wedge notched at its back, the way one faces at its point: drawn as a roof over a square foot it was the house
// mark, and read as a place and not as oneself.
const ARROW_UP = [
  '...K...',
  '..KcK..',
  '..KcK..',
  '.KcccK.',
  '.KcccK.',
  'KccKccK',
  'KKK.KKK',
];

/** Turns rows a quarter clockwise; the art is redrawn, never the picture turned when it is drawn. */
function quarter(rows: string[]): string[] {
  const n = rows.length;
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => rows[n - 1 - x][y]).join(''));
}

const turns = [ARROW_UP];
for (let i = 1; i < 4; i++) turns.push(quarter(turns[i - 1]));

/** One's own arrow facing north, east, south and west. */
export const OWN_ARROW: PixelMap[] = turns.map((rows, i) => pixmap({ rows, key: { K: 'root.0', c: 'tint' } }, `chart.arrow.${i}`));

/** A crosshair mark for the recenter button, drawn in ink to match the stone zoom buttons. */
export const CENTER_MARK = coded([
  '.........',
  '....I....',
  '..IIIII..',
  '.I..I..I.',
  '.I.....I.',
  'III.I.III',
  '.I.....I.',
  '.I..I..I.',
  '..IIIII..',
  '....I....',
], 'chart.center');

/** The mouth, where arrivals come up: a ring of dressed stone round the dark. */
export const MOUTH_MARK = coded([
  '.KKKKK.',
  'KAGGGHK',
  'KGKKKJK',
  'KGKkKJK',
  'KGKKKJK',
  'KHJJJMK',
  '.KKKKK.',
], 'chart.mouth');

/**
 * The marks a kind of ground carries on its face, so that a fill reads as a material and not as a flat colour: one
 * mark at each point of a grid fixed to the world, every other row moved half a pitch along, each unit a tone. A mark is
 * drawn only where the whole of it falls on that kind's face, never over a shore, an edge or another kind. A kind may
 * have several `marks` to pick among, a `jitter` of up to that many units right and down from the point, and leave one
 * point in `bare` empty, each by a fixed hash of the point; one mark on an exact lattice read as a machine's fill.
 */
type Mark = readonly (readonly [x: number, y: number, c: Colour])[];
export interface Texture { px: number; py: number; mark: Mark; marks?: readonly Mark[]; jitter?: number; bare?: number }

const TUFT: Mark = [[0, 0, 'growth.dk'], [2, 0, 'growth.dk'], [1, 1, 'growth.dk']];
const HOOK: Mark = [[0, 0, 'growth.dk'], [1, 0, 'growth.dk'], [1, 1, 'growth.dk']];
const BLADE: Mark = [[0, 0, 'growth.dk'], [0, 1, 'growth.dk']];

/** A fir seen from above, 3 by 4, for cold ground. */
const FIR: Mark = [
  [1, 0, 'growth'],
  [0, 1, 'growth.dk'], [1, 1, 'growth'], [2, 1, 'growth.dk'],
  [0, 2, 'growth.dk'], [1, 2, 'growth.dk'], [2, 2, 'root.1'],
  [1, 3, 'root.1'],
];
/** Canopy crowns seen from above, in two sizes so narrower woods still carry foliage. */
const CROWN_BIG: Mark = [
  [1, 0, 'growth.lt'], [2, 0, 'growth'],
  [0, 1, 'growth.lt'], [1, 1, 'growth'], [2, 1, 'growth'], [3, 1, 'root.1'],
  [1, 2, 'growth'], [2, 2, 'root.1'],
];
const CROWN_SMALL: Mark = [
  [1, 0, 'growth.lt'],
  [0, 1, 'growth'], [1, 1, 'growth'], [2, 1, 'root.1'],
  [1, 2, 'root.1'],
];
/** A crack in rock: a step of stone.sh 3 long. */
const CRACK: Mark = [[0, 0, 'stone.sh'], [1, 0, 'stone.sh'], [1, 1, 'stone.sh'], [2, 1, 'stone.sh']];
const CRACK_UP: Mark = [[0, 1, 'stone.sh'], [1, 1, 'stone.sh'], [1, 0, 'stone.sh'], [2, 0, 'stone.sh']];

/** Kinds of the realm that are not one of the mock's: cold ground (taiga, tundra). */
export type MarkKind = MapKind | 'cold';

export const MAP_TEXTURE: Partial<Record<MarkKind, Texture>> = {
  // Cold ground: firs 3 by 4 in growth.dk with root.1 on their right and foot, half the points bare. Plain stone.lt read
  // as a blank sheet beside the forest.
  cold: { px: 7, py: 6, mark: FIR, jitter: 2, bare: 2 },
  // Rock: a crack of stone.sh stepping down or up.
  stone: { px: 9, py: 7, mark: CRACK, marks: [CRACK, CRACK_UP], jitter: 3, bare: 3 },
  // Snow: a drift, a dash of stone.lt 2 long.
  snow: { px: 9, py: 6, mark: [[0, 0, 'stone.lt'], [1, 0, 'stone.lt']], jitter: 2, bare: 3 },
  // A tuft 3 by 2, a hook 2 by 2 or a blade 1 by 2, in growth.dk, up to 3 off the point; a third of the points bare.
  grass: { px: 8, py: 6, mark: TUFT, marks: [TUFT, HOOK, BLADE], jitter: 3, bare: 3 },
  // A grain of darker sand.
  sand: { px: 6, py: 6, mark: [[0, 0, 'clay.sh']] },
  // Layered canopy crowns seen from above, sunlit on the top left and shaded in root.1.
  forest: { px: 6, py: 5, mark: CROWN_BIG, marks: [CROWN_BIG, CROWN_SMALL], jitter: 1 },
  // A ripple: a dash of arm.lt 3 long.
  water: { px: 8, py: 6, mark: [[0, 0, 'arm.lt'], [1, 0, 'arm.lt'], [2, 0, 'arm.lt']] },
};

/** The line of surf along a shore: the unit of the shallows that touches the land. */
export const MAP_SHORE: Colour = 'clay.lt';

/**
 * Rock not yet entered, behind a sealed store's plan: a 16 by 16 tile of rough stones of uneven size and stepped
 * outline, each a face of `root.1` with a lip of `root.2` along its top and left where the light falls, and a joint of
 * `root.0` along its bottom and right. It is darker than the ground tile of the menus, laid as rubble and not in
 * courses, so that the chart is never read as one of them; a flat field of root.1 left the plan floating in a void.
 * Ten stones, several running over the tile's edges, and no joint crossing the whole tile: with six stones and three
 * joints across it, repeated it read as coursed brickwork.
 */
const ROCK_STONES = [
  'AAAABBBBBBCCCCCA',
  'AAAABBBBBBCCCCCA',
  'AAAABBBBBBCCCCCA',
  'DDAABBBBBBCCCCCD',
  'DDDDEEEBBBCCCCDD',
  'DDDDEEEEEEFFFFDD',
  'DDDDEEEEEEFFFFDD',
  'DDDDEEEEEEFFFFDD',
  'GGGDEEEEEEFFFFHH',
  'GGGGGGIIIIFFFFHH',
  'GGGGGGIIIIIIHHHH',
  'GGGGGGIIIIIIHHHH',
  'GGGGGGIIIIIIHHHH',
  'AGGGGJJJIIIIHHHA',
  'AAAAJJJJJJJCCCCA',
  'AAAAJJJJJJJCCCCA',
];

function rockRows(): string[] {
  const n = ROCK_STONES.length;
  const at = (x: number, y: number) => ROCK_STONES[((y % n) + n) % n][((x % n) + n) % n];
  return ROCK_STONES.map((row, y) => [...row].map((c, x) => {
    if (at(x + 1, y) !== c || at(x, y + 1) !== c) return 'K';
    if (at(x - 1, y) !== c || at(x, y - 1) !== c) return 'j';
    return 'k';
  }).join(''));
}

export const ROCK = pixmap({ rows: rockRows(), key: { K: 'root.0', j: 'root.2', k: 'root.1' } }, 'rock');
