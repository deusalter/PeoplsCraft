import type { Colour } from '../palette';
import { type PixelMap, pixmap } from '../pixmap';

// The three frames of a node of a tree (5.20), 26 by 26, built by the rule for raised shapes: outline, then `hi`
// where the shape faces up or left and `pit` where it faces down or right, the rest face. In the rows `1` is hi, `3`
// face and `6` pit; each frame is made once for each state with that state's tones.

export type NodeState = 'locked' | 'open' | 'earned';
export const NODE_TONES: Record<NodeState, { hi: Colour; face: Colour; pit: Colour }> = {
  locked: { hi: 'root.3', face: 'root.2', pit: 'root.1' },
  open: { hi: 'stone.lt', face: 'stone.sh', pit: 'stone.pit' },
  earned: { hi: 'salt', face: 'clay.face', pit: 'clay.pit' },
};

function frame(rows: string[], name: string): Record<NodeState, PixelMap> {
  const out = {} as Record<NodeState, PixelMap>;
  for (const st of Object.keys(NODE_TONES) as NodeState[]) {
    const t = NODE_TONES[st];
    out[st] = pixmap({ rows, key: { K: 'root.0', 1: t.hi, 3: t.face, 6: t.pit } }, `${name}.${st}`);
  }
  return out;
}

export const NODE_FRAMES = {
  square: frame([
    '.KKKKKKKKKKKKKKKKKKKKKKKK.',
    'K111111111111111111111113K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K366666666666666666666666K',
    '.KKKKKKKKKKKKKKKKKKKKKKKK.',
  ], 'node.square'),
  cut: frame([
    '.....KKKKKKKKKKKKKKKK.....',
    '....K1111111111111113K....',
    '...K133333333333333333K...',
    '..K13333333333333333333K..',
    '.K1333333333333333333333K.',
    'K133333333333333333333333K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K133333333333333333333336K',
    'K333333333333333333333336K',
    '.K3333333333333333333336K.',
    '..K33333333333333333336K..',
    '...K333333333333333336K...',
    '....K3666666666666666K....',
    '.....KKKKKKKKKKKKKKKK.....',
  ], 'node.cut'),
  // A standing stone on a plinth, the mark a job ends in: a gable from a point 2 wide stepping out 2 a row to the full
  // body of 22 at row 6, the body down to row 20, then a course of root.0 and a plinth the frame's full width, so that it
  // reads as a cut stone set up on another, a cairn. Eight spikes round a body read in the dark tones as an ink blot.
  spiked: frame([
    '............KK............',
    '..........KK11KK..........',
    '........KK113333KK........',
    '......KK1133333333KK......',
    '....KK11333333333333KK....',
    '..KK113333333333333333KK..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K13333333333333333336K..',
    '..K36666666666666666666K..',
    '.KKKKKKKKKKKKKKKKKKKKKKKK.',
    'K111111111111111111111113K',
    'K133333333333333333333336K',
    'K366666666666666666666666K',
    '.KKKKKKKKKKKKKKKKKKKKKKKK.',
], 'node.spiked'),
};
export type NodeShape = keyof typeof NODE_FRAMES;

/** The row of a frame's bottom outline, from which the scrap carrying its ranks hangs. */
export const NODE_FOOT: Record<NodeShape, number> = { square: 25, cut: 25, spiked: 25 };

/** Where a locked node's lock (7 by 7) stands: over the icon's bottom right corner, inside the frame's face. */
export const NODE_LOCK: Record<NodeShape, [number, number]> = { square: [18, 17], cut: [18, 17], spiked: [15, 14] };
