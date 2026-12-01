// The work op of a bench (docs/rpg/DESIGN.md 3.2, 3.5, 3.10): refusals, what it takes, renewing, the odds of each quench,
// and the client's op that leaves the setting to the host.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../../src/core/noise';
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { type Item, MOD_BY_KEY } from '../../src/data/items';
import { QUENCH } from '../../src/data/rework';
import { benchRenew, drawSetting } from '../../src/sim/bench';
import { type OpResult, applyOp } from '../../src/sim/invops';
import { crew } from './codexlib';

function work(s: (Item | null)[], u: number, tier = 5, secret = true): { r: OpResult; s: (Item | null)[]; u: number } {
  const r = crew(), box = { kind: 'bench' as const, s, u, tier };
  const res = applyOp({ inv: r.a.inv, stats: r.a.stats, box, window: { mode: 'bench', sold: [] } }, { o: 'work' },
    { seq: 1, rnd: () => 0.5, flags: new Set(), creative: false, drop() {}, flag() {}, secretRnd: secret ? mulberry32(7) : undefined });
  return { r: res, s, u: box.u };
}
const sword = (): Item => ({ k: 'umbrite_sword', n: 1 });

test('each refusal of 3.5', () => {
  assert.equal(work([sword(), { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, null], 0).r.msg, tx('rework.ui:spent'));
  assert.equal(work([{ k: 'noctrium_sword', n: 1 }, { k: 'noctrium_bar', n: 3 }, { k: 'coal', n: 1 }, null], 12).r.msg, tx('rework.ui:too_hard'));
  assert.equal(work([sword(), { k: 'umbrite_bar', n: 1 }, { k: 'coal', n: 1 }, null], 12).r.msg, tx('rework.ui:no_bars'));
  assert.equal(work([sword(), { k: 'cinder_bar', n: 2 }, { k: 'coal', n: 1 }, null], 12).r.msg, tx('rework.ui:no_bars'));
  assert.equal(work([sword(), { k: 'umbrite_bar', n: 2 }, null, null], 12).r.msg, tx('rework.ui:no_fuel'));
  assert.equal(work([{ k: 'long_pike', n: 1 }, { k: 'aether_bar', n: 3 }, { k: 'coal', n: 1 }, null], 12, 9).r.msg, tx('rework.ui:old'));
});
test('a working takes the bars, the fuel and the quench and lowers u', () => {
  const w = work([sword(), { k: 'umbrite_bar', n: 5 }, { k: 'coal', n: 2 }, { k: 'thorn', n: 3 }], 12);
  assert.ok(w.r.ok);
  assert.equal(w.u, 11);
  assert.equal(w.s[1]!.n, 3); assert.equal(w.s[2]!.n, 1); assert.equal(w.s[3]!.n, 2);
});
test('the client\'s op takes the inputs and leaves the setting to the host', () => {
  const w = work([{ k: 'umbrite_sword', n: 1, m: 'keen' }, { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, null], 12, 5, false);
  assert.ok(w.r.ok); assert.equal(w.s[0]!.m, 'keen'); assert.equal(w.s[1], null);
});
test('a spent bench takes its own remains for twelve more', () => {
  const r = crew(), e = r.realm.setEnt(3, r.store.top, 3, 'bench', { s: [null, null, null, null], u: 0 })!;
  r.store.setBlock(3, r.store.top, 3, B.bench2);
  r.a.inv.slots[r.a.inv.sel] = { k: 'queen_spore', n: 1 };
  assert.equal(benchRenew(r.sim, r.a, r.realm, e, 'bench2'), false, 'not another animal\'s');
  r.a.inv.slots[r.a.inv.sel] = { k: 'scorched_core', n: 1 };
  assert.equal(benchRenew(r.sim, r.a, r.realm, e, 'bench2'), true);
  assert.equal(e.data.u, 12);
});
test('over 10,000 workings each quench falls at its odds; the Spent Charge keeps the better of two', () => {
  const rnd = mulberry32(1234), N = 10000;
  for (const q of QUENCH) {
    let hazard = 0, plain = 0, top = 0, good = 0;
    for (let i = 0; i < N; i++) {
      const m = drawSetting('umbrite_sword', q.key, rnd);
      if (m === 'dull') hazard++; else if (!m) plain++;
      if (m && MOD_BY_KEY.get(m)!.rar >= 2) top++;
      if (m && MOD_BY_KEY.get(m)!.rar >= 1) good++;
    }
    assert.ok(Math.abs(hazard / N - q.hazard) <= 0.015, `${q.key} hazard ${hazard / N}`);
    assert.ok(Math.abs(plain / N - q.plain) <= 0.015, `${q.key} plain ${plain / N}`);
    if (q.key === 'charge') {
      assert.ok(Math.abs(top / N - 0.15) <= 0.015, `charge Favoured or Glowing ${top / N}`);
      assert.ok(Math.abs(good / N - 0.61) <= 0.015, `charge Quenched or better ${good / N}`);
    }
  }
});
