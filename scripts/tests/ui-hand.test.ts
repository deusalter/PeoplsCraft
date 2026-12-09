// Unit tests for GameHand shop Shift-sale confirmation matching item/stack identity.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Inventory } from '../../src/sim/inventory';
import type { InvOp } from '../../src/sim/invops';
import { PlayerStats } from '../../src/sim/stats';
import type { PlayGame } from '../../src/ui/play/game';
import { GameHand } from '../../src/ui/play/hand';

test('second Shift-sale confirmation requires the same item and stack in the slot, not just the slot index', () => {
  const inv = new Inventory();
  const stats = new PlayerStats();
  const sent: InvOp[] = [];
  const g = {
    inv,
    stats,
    flags: new Set<string>(),
    audio: { play() {} },
    toast() {},
    invc: {
      send(op: InvOp) {
        sent.push(op);
        return { ok: true, snd: 'coin' };
      },
    },
  } as unknown as PlayGame;

  const hand = new GameHand(g, { shop: true });
  // Put a precious item (recall_stone) in bar.0 and Shift-click it once: asked, not sold
  inv.slots[0] = { k: 'recall_stone', n: 1 };
  hand.left({ store: 'bar', i: 0 }, true);
  assert.equal(sent.length, 0, 'first Shift-click on recall_stone asks for confirmation');
  assert.equal(hand.saleAsked({ store: 'bar', i: 0 }), true, 'saleAsked is true for the same stack');

  // Swap another precious item (e.g. warden_bell, a summon bait) into bar.0 before the 2.5 s window expires
  inv.slots[0] = { k: 'warden_bell', n: 1 };
  assert.equal(hand.saleAsked({ store: 'bar', i: 0 }), false, 'saleAsked must be false once a different item occupies the slot');

  // Shift-clicking bar.0 now must NOT sell warden_bell immediately; it must ask again for warden_bell
  hand.left({ store: 'bar', i: 0 }, true);
  assert.equal(sent.length, 0, 'different precious item in same slot requires its own first confirmation');
  assert.equal(hand.saleAsked({ store: 'bar', i: 0 }), true, 'saleAsked is now true for warden_bell');

  // Second Shift-click on the SAME warden_bell sells it
  hand.left({ store: 'bar', i: 0 }, true);
  assert.equal(sent.length, 1, 'second Shift-click on the same item sells it');
  assert.deepEqual(sent[0], { o: 'quick', v: [0, 0], e: 'warden_bell' });
});
