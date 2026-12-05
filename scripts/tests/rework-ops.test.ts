// The work op of a bench (docs/rpg/DESIGN.md 3.2, 3.5, 3.10): refusals, what it takes, renewing, the odds of each quench,
// and the client's op that leaves the setting to the host.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../../src/core/noise';
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { type Item, MODIFIERS, MOD_BY_KEY } from '../../src/data/items';
import { reworkModel } from '../../src/ui/models/rework';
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
  assert.equal(work([sword(), { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, { k: 'cinder_bar', n: 1 }], 12).r.msg, tx('rework.ui:not_quench'), 'a bar of another metal is no quench');
  assert.equal(work([null, { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, null], 12).r.ok, false, 'nothing on the bench');
  // with no bench window open the op is refused whatever the slots hold
  const r = crew(), box = { kind: 'bench' as const, s: [sword(), { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, null], u: 12, tier: 5 };
  assert.equal(applyOp({ inv: r.a.inv, stats: r.a.stats, box, window: null }, { o: 'work' }, { seq: 1, rnd: () => 0.5, flags: new Set(), creative: false, drop() {}, flag() {}, secretRnd: mulberry32(1) }).ok, false);
  assert.equal(box.u, 12);
});
test('the window: an empty bench shows no refusal, a pending working cannot be pressed again', () => {
  const at = { x: 0, y: 0, z: 0 }, inv = crew().a.inv;
  const empty = reworkModel({ s: [null, null, null, null], u: 12, tier: 5, ...at }, inv, 'Maruhar Bench');
  assert.equal(empty.can, false); assert.equal(empty.why, null); assert.equal(empty.left, 12);
  const ready = reworkModel({ s: [sword(), { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, { k: 'mana_crystal', n: 1 }], u: 3, tier: 5, ...at }, inv, 'Maruhar Bench');
  assert.equal(ready.can, true); assert.equal(ready.needBars, 2); assert.equal(ready.barKey, 'umbrite_bar'); assert.equal(ready.quenchKind, 'crystal');
  assert.deepEqual(ready.odds.likely, ['True', 'Keen', 'Lean']);
  const pending = reworkModel({ s: [sword(), { k: 'umbrite_bar', n: 2 }, { k: 'coal', n: 1 }, null], u: 3, tier: 5, ...at }, inv, 'Maruhar Bench', true);
  assert.equal(pending.can, false); assert.equal(pending.working, true);
  const hard = reworkModel({ s: [{ k: 'noctrium_sword', n: 1 }, null, null, null], u: 3, tier: 5, ...at }, inv, 'Maruhar Bench');
  assert.equal(hard.why, tx('rework.ui:too_hard'));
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
/** 3.2's table of quenches, written out here so a change to QUENCH is caught (the weapon's multipliers; internal keys:
 *  Lean swift, Thick warding, Dense stalwart, Quenched savage, Favoured blessed, True arcane, Glowing radiant). */
const ODDS: Record<string, { hazard: number; plain: number; mul: Record<string, number> }> = {
  none: { hazard: 0.12, plain: 0.08, mul: { keen: 2, swift: 2 } },
  bar: { hazard: 0.12, plain: 0.08, mul: { heavy: 3, warding: 3, stalwart: 3 } },
  remains: { hazard: 0.12, plain: 0.08, mul: { savage: 3 } },
  elder: { hazard: 0.06, plain: 0.08, mul: { savage: 3, blessed: 3 } },
  crystal: { hazard: 0.12, plain: 0.08, mul: { arcane: 3, radiant: 2 } },
  charge: { hazard: 0, plain: 0, mul: { savage: 3, blessed: 3 } },
};
test('over 10,000 workings each quench falls at its odds; the Spent Charge keeps the better of two', () => {
  assert.deepEqual(QUENCH.map((q) => q.key).sort(), Object.keys(ODDS).sort(), 'the six quenches of 3.2');
  const rnd = mulberry32(1234), N = 10000;
  for (const q of QUENCH) {
    let hazard = 0, plain = 0, top = 0, good = 0;
    const got = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const m = drawSetting('umbrite_sword', q.key, rnd);
      if (m) got.set(m, (got.get(m) ?? 0) + 1);
      if (m === 'dull') hazard++; else if (!m) plain++;
      if (m && MOD_BY_KEY.get(m)!.rar >= 2) top++;
      if (m && MOD_BY_KEY.get(m)!.rar >= 1) good++;
    }
    const o = ODDS[q.key];
    assert.ok(Math.abs(hazard / N - o.hazard) <= 0.015, `${q.key} hazard ${hazard / N} against ${o.hazard}`);
    assert.ok(Math.abs(plain / N - o.plain) <= 0.015, `${q.key} plain ${plain / N} against ${o.plain}`);
    if (q.draws === 1) {
      // each setting at its share of the pool, as 3.2 multiplies today's weights
      const pool = MODIFIERS.filter((m) => (m.on === 'weapon' || m.on === 'any') && m.key !== 'dull');
      const w = pool.map((m) => m.weight * (o.mul[m.key] ?? 1)), total = w.reduce((a, b) => a + b, 0);
      pool.forEach((m, i) => { const want = (1 - o.hazard - o.plain) * w[i] / total; assert.ok(Math.abs((got.get(m.key) ?? 0) / N - want) <= 0.015, `${q.key} ${m.key} ${(got.get(m.key) ?? 0) / N} against ${want}`); });
    }
    if (q.key === 'charge') {
      assert.ok(Math.abs(top / N - 0.15) <= 0.015, `charge Favoured or Glowing ${top / N}`);
      assert.ok(Math.abs(good / N - 0.61) <= 0.015, `charge Quenched or better ${good / N}`);
    }
  }
});
test('a crystal on armour: True three times and Glowing twice their weight; a Spent Charge on armour Glowing 14%, Dense or better 62%', () => {
  const rnd = mulberry32(77), N = 10000;
  let arcane = 0, radiant = 0, top = 0, good = 0;
  for (let i = 0; i < N; i++) {
    const m = drawSetting('cinder_melee_0', 'crystal', rnd);
    if (m === 'arcane') arcane++; if (m === 'radiant') radiant++;
    const c = drawSetting('cinder_melee_0', 'charge', rnd);
    assert.notEqual(c, 'brittle'); assert.notEqual(c, undefined);
    if (c && MOD_BY_KEY.get(c)!.rar >= 2) top++;
    if (c && MOD_BY_KEY.get(c)!.rar >= 1) good++;
  }
  // armour's pool with a crystal: 36.2 - 7 - 1.2 + 21 + 2.4 = 51.4
  assert.ok(Math.abs(arcane / N - 0.8 * 21 / 51.4) <= 0.015, `True ${arcane / N}`);
  assert.ok(Math.abs(radiant / N - 0.8 * 2.4 / 51.4) <= 0.015, `Glowing ${radiant / N}`);
  assert.ok(Math.abs(top / N - 0.14) <= 0.015, `charge Glowing ${top / N}`);
  assert.ok(Math.abs(good / N - 0.62) <= 0.015, `charge Dense or better ${good / N}`);
});
