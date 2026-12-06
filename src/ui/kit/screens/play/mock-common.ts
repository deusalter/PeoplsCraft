// What only the mock screens share: the pack block with the sample's words and the sample hand's own sort.
import type { Node } from '../../node';
import type { Ramp } from '../../palette';
import { type Bench, type StackSlotOpts, packRows } from './common';
import type { Hand } from './hand';

export const MOCK_PACK_WORDS = { pack: 'Pack', sortPack: 'Sort pack' };

export function packBlock(b: Bench, ramp: Ramp, labelY: number, slotsY: number, o: { sort?: boolean; each?: (store: string, i: number) => Partial<StackSlotOpts> } = {}): Node[] {
  return packRows(b, ramp, labelY, slotsY, MOCK_PACK_WORDS, o.sort === false ? null : () => { (b.hand as Hand).sort('pack'); b.after(); }, o.each);
}
