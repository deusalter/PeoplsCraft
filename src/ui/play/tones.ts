// The colours the host and the client give a toast or a banner as CSS (the host's messages are not ours to change), and
// the frame of the palette each stands for (docs/ui/WIRING.md 1.2, map fault 13). The only file under src/ui whose
// colours are not the palette's: its keys are the host's own words.
import { GRADES, type Colour } from '../kit/palette';
import { RARITY } from '../../data/items';

/** What the client itself sends with a refusal, a gain, a warning and a plain line. */
export const TONE = { refused: '#ff9a8a', gain: '#b8f070', warn: '#ffd9a0', coin: '#f2c14e', plain: '#e9e4d6' } as const;

const TABLE: Record<string, Colour> = {
  '#ff9a8a': 'blood', '#ffd9a0': 'ember.lt', '#ffb86a': 'ember.lt', '#e0a060': 'ember.lt', '#c8b46a': 'ember.lt',
  '#b8f070': 'growth', '#c8f58a': 'growth', '#7fd66b': 'growth', '#f2c14e': 'growth',
  '#ffe9a8': 'ember.hi', '#ffe27a': 'ember.hi', '#ffd34a': 'ember.hi',
  '#c8d0ff': 'arm.lt', '#9ad0ff': 'arm.lt', '#8fd0ff': 'arm.lt', '#8af0d8': 'cyan.lt', '#ff8ad0': 'rose.lt',
  '#d8c8a0': 'root.4', '#c8d0e8': 'root.4', '#9aa0b2': 'root.4', '#ffffff': 'root.4', '#e9e4d6': 'root.4',
};
// a thing's grade colour, as a pickup or a making toast names it, is that grade's frame
RARITY.forEach((r, i) => { TABLE[r.color.toLowerCase()] ??= GRADES[i].frame; });

/** The frame colour a toast or a banner sent with `css` takes; `root.4` for a plain line. */
export function toneOf(css: string | undefined): Colour { return (css && TABLE[css.toLowerCase()]) || 'root.4'; }

/** The colour of a toast's first line on its dark plate: the frame's own light tone. */
export function lineOf(frame: Colour): Colour {
  return frame === 'blood' ? 'blood.lt' : frame === 'growth' ? 'growth.lt' : frame === 'root.4' ? 'salt' : frame;
}
