import { coded, pixmap } from '../pixmap';

// Marks on the compass (5.25), 7 by 7, and the ping, 9 by 6, drawn in the colour of the player who set it.

export const COMPASS_MARKS = {
  bed: coded([
    '...K...',
    '..KnK..',
    '.KnnnK.',
    'KnnnnnK',
    'KnKKKnK',
    'KnK.KnK',
    'KKK.KKK',
  ], 'mark.bed'),
  fell: coded([
    'KK...KK',
    'KrK.KrK',
    '.KrKrK.',
    '..KrK..',
    '.KrKrK.',
    'KrK.KrK',
    'KK...KK',
  ], 'mark.fell'),
  guide: coded([
    '.KKKKK.',
    'KyyyyyK',
    '.KyyyK.',
    '.KyyyK.',
    '.KyyyK.',
    'KyyyyyK',
    'KKKKKKK',
  ], 'mark.guide'),
  /** An ask (docs/ui/WIRING.md 3.12): a folded note in arm.lt, where to go, on dark. */
  ask: coded([
    'KKKKKK.',
    'KbbbbKK',
    'KbKKbbK',
    'KbbbbbK',
    'KbKKKbK',
    'KbbbbbK',
    'KKKKKKK',
  ], 'mark.ask'),
  friend: pixmap({ rows: [
    '.KKKKK.',
    'KcccccK',
    'KcccccK',
    'KcKcKcK',
    'KcccccK',
    'KcccccK',
    '.KKKKK.',
  ], key: { K: 'root.0', c: 'tint' } }, 'mark.friend'),
  /** Active boss bearing: crimson horned crown diamond with ember core. */
  boss: pixmap({ rows: [
    'KK...KK',
    'KrKKKrK',
    'KrryrrK',
    'KrdydrK',
    '.KrdrK.',
    '..KdK..',
    '...K...',
  ], key: { K: 'root.0', r: 'blood.lt', d: 'blood', y: 'ember.lt' } }, 'mark.boss'),
  /** Active world event bearing: violet 4-point astral star with ember core. */
  event: pixmap({ rows: [
    '...K...',
    '..KvK..',
    'KKvdvKK',
    'KvdydvK',
    'KKvdvKK',
    '..KdK..',
    '...K...',
  ], key: { K: 'root.0', v: 'violet.lt', d: 'violet.dk', y: 'ember.lt' } }, 'mark.event'),
  /** Linked waystone bearing: cyan/arm standing obelisk. */
  waystone: pixmap({ rows: [
    '...K...',
    '..KaK..',
    '.KacaK.',
    '.KcccK.',
    '.KacdK.',
    '.KdddK.',
    '.KKKKK.',
  ], key: { K: 'root.0', c: 'cyan.lt', a: 'arm.lt', d: 'arm.dk' } }, 'mark.waystone'),
  /** Sky spire / landmark bearing: emerald spire with ember crown. */
  shrine: pixmap({ rows: [
    '...K...',
    '..KyK..',
    '..KgK..',
    '.KgygK.',
    '.KgdgK.',
    'KgdddgK',
    'KKKKKKK',
  ], key: { K: 'root.0', g: 'growth.lt', d: 'growth', y: 'ember.lt' } }, 'mark.shrine'),
};

export const PING = pixmap({ rows: [
  'KKKKKKKKK',
  'KcccccccK',
  '.KcccccK.',
  '..KcccK..',
  '...KcK...',
  '....K....',
], key: { K: 'root.0', c: 'tint' } }, 'ping');

/**
 * The mark of a line that says where to go, 9 by 9: a ring with its needle's north half bold. It is drawn in the line's
 * own colour, so that where to go is ink on a page and blue is kept for what can be pressed.
 */
export const WHERE_MARK = pixmap({ rows: [
  '..#####..',
  '.#.....#.',
  '#...#...#',
  '#..###..#',
  '#..###..#',
  '#...#...#',
  '#...#...#',
  '.#.....#.',
  '..#####..',
], key: { '#': 'tint' } }, 'mark.where');

/** The night's mark in the compass's right compartment, 7 by 7: a crescent, its horns reaching past its back. */
export const NIGHT_MARK = coded([
  '..WWWW.',
  '.WWgg..',
  'WWg....',
  'WWg....',
  'WWg....',
  '.WWgg..',
  '..WWWW.',
], 'mark.night');

/** A road held at a great stone on the chart (docs/ui/WIRING.md 3.12), 7 by 7, a post in ember. */
export const ROAD_MARK = coded([
  'KKKKKKK',
  'KyyyyoK',
  'KyoooOK',
  'KyoooOK',
  'KyoooOK',
  'KoOOOOK',
  'KKKKKKK',
], 'mark.road');
