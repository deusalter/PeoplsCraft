import { coded } from '../pixmap';

// The sprites of the HUD (5.15, 5.28): pips of 9 by 9 drawn 7 wide so that a column stays clear between neighbours, full and empty (a half is drawn from the two), and the crosshair.

export const PIPS = {
  life: { full: coded([
    '....K....',
    '...KrK...',
    '..KrRRK..',
    '..KrRRK..',
    '.KrRRRRK.',
    '.KRRRRqK.',
    '.KRRRRqK.',
    '..KRqqK..',
    '...KKK...',
  // Empty, the drop keeps the full one's light: a rim down its top left inside the root.0 outline, root.4 at the tip
  // and root.3 under it, so that over night or a boss's navy body the empty drops can still be counted.
  ], 'pip.life'), empty: coded([
    '....K....',
    '...KgK...',
    '..KgjjK..',
    '..KhjjK..',
    '.KhjjjjK.',
    '.KhjjjjK.',
    '.KjjjjjK.',
    '..KjjjK..',
    '...KKK...',
  ], 'pip.life.empty') },
  // A bowl with no stem, wider than it is deep: a rim, a belly narrowing 7 to 5, a foot ring and a base 3 wide, so its
  // underside rounds and never pinches. Full, a heap of food stands over the rim; empty is the same bowl dark.
  hunger: { full: coded([
    '.........',
    '.........',
    '.........',
    '...KKK...',
    '.KKyyoKK.',
    '.KoooooK.',
    '.KOOOuuK.',
    '..KuuuK..',
    '...KKK...',
  ], 'pip.hunger'), empty: coded([
    '.........',
    '.........',
    '.........',
    '.........',
    '.KKKKKKK.',
    '.KgghhhK.',
    '.KhjjjjK.',
    '..KkkkK..',
    '...KKK...',
  ], 'pip.hunger.empty') },
  // An open hand held up, its back to the eye: the four fingers together as one blade with a crease of arm.dk down
  // between them, the thumb out to the left from the palm's middle, lit from the top left, the wrist at the foot.
  // Three bare fingertips over a palm, as first drawn, read at 1280 as claws or teeth.
  arm: { full: coded([
    '....KKK..',
    '...KbbBK.',
    '...KbdBK.',
    '.KKKbdBK.',
    '.KbKbBBK.',
    '.KbbBBdK.',
    '..KbBBdK.',
    '...KBBdK.',
    '...KKKKK.',
  ], 'pip.arm'), empty: coded([
    '....KKK..',
    '...KggjK.',
    '...KhkjK.',
    '.KKKhkjK.',
    '.KgKhjjK.',
    '.KhjjjjK.',
    '..KjjjjK.',
    '...KjjjK.',
    '...KKKKK.',
  ], 'pip.arm.empty') },
};
export type PipKind = keyof typeof PIPS;

export const CROSSHAIR = coded([
  '...KKK...',
  '...KWK...',
  '...KWK...',
  'KKKKWKKKK',
  'KWWWWWWWK',
  'KKKKWKKKK',
  '...KWK...',
  '...KWK...',
  '...KKK...',
], 'crosshair');

/**
 * The marks before defence and lees on the HUD's second row, 9 by 9 like the pips beside them and lit from the top
 * left: a shield of stone, its rim `stone.hi` on the top and left, its right half `stone.dk`; a pouch of clay tied at a
 * neck 3 by 2. As one-unit glyphs of the text face in salt they read as letters of a font beside sprites.
 */
export const CARRIED_MARKS = {
  defence: coded([
    '.KKKKKKK.',
    'KAAAAAAMK',
    'KAGGGMMMK',
    'KAGGGMMMK',
    'KAGGGMMMK',
    '.KAGGMMK.',
    '..KAGMK..',
    '...KMK...',
    '....K....',
  ], 'mark.defence'),
  lees: coded([
    '..KK.KK..',
    '.KLFKFSK.',
    '..KDDDK..',
    '..KDDDK..',
    '.KLLFFSK.',
    'KLWFFFFSK',
    'KLFFFFSSK',
    'KFFFFSSDK',
    '.KKKKKKK.',
  ], 'mark.lees'),
};
