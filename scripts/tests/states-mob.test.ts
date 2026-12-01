// States of a creature's body (docs/rpg/DESIGN.md 2.3, 2.7, 2.12): who takes loosening, a burned kill, burning flat on the
// great, downed and gripped, and the mask told to a connection that starts to see a creature.
import assert from 'node:assert/strict';
import test from 'node:test';
import { item } from '../../src/data/items';
import { MS_BURN, MS_DOWN, MS_GRIP, MS_LOOSE, MS_TURNED } from '../../src/data/states';
import { RpgMirror, type RpgLink } from '../../src/client/rpg';
import { Interest } from '../../src/net/interest';
import type { Fx } from '../../src/sim/fx';
import { apply, burnedRows, tickMobStates } from '../../src/sim/states';
import { beastNotes } from '../../src/ui/models/states';
import { tx } from '../../src/core/text';
import { crew, put } from './codexlib';

test('loosening takes on set matter and plate, not on growth or on Kankal', () => {
  const r = crew();
  assert.equal(apply(r.realm, put(r, 'stonegnawer', 5.5, r.store.top, 5.5), MS_LOOSE, 2), true);
  assert.equal(apply(r.realm, put(r, 'mycelid_knight', 7.5, r.store.top, 5.5), MS_LOOSE, 2), true);
  assert.equal(apply(r.realm, put(r, 'thornling', 9.5, r.store.top, 5.5), MS_LOOSE, 2), false);
  assert.equal(apply(r.realm, put(r, 'b_warden', 20.5, r.store.top, 20.5), MS_LOOSE, 2), false);
});

test('a burning thornling killed pays no coin to either striker and rolls no thorn', () => {
  const r = crew(), a = r.a, b = r.b, m = put(r, 'thornling', 2.5, r.store.top, 0.5);
  const ca = a.inv.coins, cb = b.inv.coins;
  r.realm.mobs.hurt(m, 1, 0, 0, 0, false, b);
  assert.ok(apply(r.realm, m, MS_BURN, 3, { by: a }));
  r.realm.mobs.hurt(m, 1e6, 0, 0, 0, false, a);
  assert.equal(m.active, false);
  assert.equal(a.inv.coins, ca); assert.equal(b.inv.coins, cb);
  assert.equal(r.realm.drops.list.some((d) => d.active && d.it.k === 'thorn'), false);
  assert.equal(a.inv.count('thorn') + b.inv.count('thorn'), 0);
});

test('a burned kill keeps an older animal\'s remains and leaves out a feeder\'s', () => {
  assert.deepEqual(burnedRows([['elder_thorn_remains', 1, 1, 1], ['thorn', 1, 2, 0.5]]).map((x) => x[0]), ['elder_thorn_remains']);
});

test('a Jalit Arrow burns Vanahar flat, whatever its life', () => {
  const r = crew(), m = put(r, 'b_colossus', 30.5, r.store.top, 30.5);
  m.maxHp *= 1 + 0.6 * 7; m.hp = m.maxHp;
  const hp = m.hp;
  assert.ok(apply(r.realm, m, MS_BURN, 8, { flat: 0.5 * item('ember_arrow').ammoDmg! }));
  for (let i = 0; i < 4 * 60; i++) tickMobStates(r.realm, 1 / 60);
  assert.equal(hp - m.hp, 0.5 * 9 * 1.5 * 4, 'four seconds at 6.75');
});

test('a downed crag_bat falls; a gripped thornling does not touch', () => {
  const r = crew({ clock: 0.6 }), bat = put(r, 'crag_bat', 10.5, r.store.top + 8, 0.5);
  assert.ok(apply(r.realm, bat, MS_DOWN, 3));
  const y = bat.y;
  for (let i = 0; i < 60; i++) r.realm.mobs.tick(1 / 60);
  assert.ok(bat.y < y - 1, 'it fell');
  const t = put(r, 'thornling', 1.2, r.store.top, 0.5), a = r.a;
  a.stats.d.dodge = 0;
  assert.ok(apply(r.realm, t, MS_GRIP, 3));
  const hp = a.stats.hp;
  for (let i = 0; i < 90; i++) { t.x = 1.2; t.z = 0.5; r.realm.mobs.tick(1 / 60); }
  assert.equal(a.stats.hp, hp, 'no touch while gripped');
});

test('a creature turned before a connection sees it is told its mask when it comes into view', () => {
  const r = crew({ clock: 0.6 }), m = put(r, 'thornling', 40.5, r.store.top, 0.5);
  apply(r.realm, m, MS_TURNED, 1);
  const seen = new Interest(), out: Fx[] = [];
  seen.reset(0); seen.mobs.add(m.id);
  seen.sweep(r.realm, r.b, out);
  const fx = out.filter((e) => e[0] === 'ms');
  assert.deepEqual(fx, [['ms', m.id, MS_TURNED]]);
  const h = new Map<string, (x: unknown) => void>(), link: RpgLink = { on: (t, fn) => { h.set(t, fn as (x: unknown) => void); } };
  const mir = new RpgMirror(); mir.connect(link, () => 0);
  h.get('fx')!({ t: 'fx', l: out });
  assert.equal(mir.stateOf(m.id) & MS_TURNED, MS_TURNED);
});

test('Known says what a creature yields to, with the tool, and what it turns, then its note', () => {
  assert.deepEqual(beastNotes('stonegnawer'), ['Yields to: Weight, Loosening', 'Turns: Edge, Fire', tx('beast.matter:stonegnawer')]);
  assert.deepEqual(beastNotes('dune_mite'), ['Yields to: Weight', 'Turns: Edge, Fire, Loosening', tx('beast.matter:dune_mite')]);
  assert.deepEqual(beastNotes('woolback'), [tx('beast.matter:woolback')]);
});
