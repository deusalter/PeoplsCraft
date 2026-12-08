// docs/rpg/DESIGN.md 5.2, 5.4, 5.5: asks. Who asks and when, which ask by the hash, the same after a restart; the op
// `give` by asker from one pack, paid once; the bring asks as the world hardens; `fresh`, `rust`, `sandstore`, `stock`
// and `breed` by their own rules; and the next ask at the next dawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hashInt } from '../../src/core/noise';
import { tx } from '../../src/core/text';
import { SEA } from '../../src/core/constants';
import { ASKS, LAPSED, MET, OPEN, askXp } from '../../src/data/asks';
import { B } from '../../src/data/blocks';
import { invOp } from '../../src/sim/actions';
import { asksWire, offer } from '../../src/sim/asks';
import { villageHouses, structRow, locate } from '../../src/world/gen/structures';
import { type Home, force, npcIdx, reload, rig, run, shop, stand, toDawn, xpOf } from './askrig';
import type { RpgMirror } from '../../src/client/rpg';
import type { Sim } from '../../src/sim/sim';
import { shopAsk } from '../../src/ui/models/asks';

const H = (npc: string, i: number): Home => ({ x: 40 + i * 6, y: SEA, z: 40, npc });
const three = (): Home[] => [H('provisioner', 0), H('smith', 1), H('tinker', 2)];
const FLAGS = ['notch:h.2', 'npc:provisioner', 'npc:smith', 'npc:tinker', 'smelt:cinder_bar'];
const idOf = (t: number): string => ASKS[t].id;
const asksMirror = (sim: Sim): RpgMirror => ({ asks: asksWire(sim) }) as unknown as RpgMirror;

test('with notch 2 and three townsfolk housed, three asks at the next dawn, one each, by the hash; the same after a restart', () => {
  const r = rig(0.3, [...FLAGS], three());
  run(r.sim, 61);
  assert.equal((r.sim.shared.asks ?? []).length, 0, 'nothing is asked before dawn');
  const before = reload(r);
  toDawn(r.sim);
  const l = r.sim.shared.asks!;
  assert.deepEqual(l.map((a) => a.a), ['provisioner', 'smith', 'tinker'], 'one ask each, in the order of the townsfolk');
  // Vāhak holds two templates (hide, coal), Kammār one (ore), Kāru one (rust)
  const pick = hashInt(r.sim.seed, npcIdx('provisioner'), 0, 61) % 2;
  assert.equal(idOf(l[0].t), ['hide', 'coal'][pick], 'Vāhak\'s by the hash');
  assert.equal(idOf(l[1].t), 'ore'); assert.equal(l[1].item, 'cindrite_ore'); assert.equal(l[1].c, 100, 'Jalit ore: 25 * tier');
  assert.equal(idOf(l[2].t), 'rust');
  assert.ok(l.every((a) => a.st === OPEN));
  assert.ok(r.sent.some((m) => m.t === 'asks'), 'the list is sent');
  assert.equal(r.toasts.filter((t) => t.endsWith('asks something.')).length, 3, 'each asker is told of');
  // the same world from before dawn, restarted, asks the same
  toDawn(before.sim);
  assert.deepEqual(before.sim.shared.asks, l, 'a restart before dawn asks the same');
  // and after: the saved record keeps the asks and how many each has given
  const after = reload(r);
  assert.deepEqual(after.sim.shared.asks, l, 'the saved asks');
  assert.deepEqual(after.sim.shared.askN, { provisioner: 1, smith: 1, tinker: 1 });
  assert.deepEqual(asksWire(after.sim), asksWire(r.sim), 'what welcome carries');
});

test('no ask before notch 2, the Deserter from his moving in, and none from one not housed', () => {
  const r = rig(0.3, ['npc:provisioner', 'npc:deserter', 'boss:2'], [H('provisioner', 0), H('deserter', 1)]);
  toDawn(r.sim);
  assert.deepEqual(r.sim.shared.asks!.map((a) => a.a), ['deserter'], 'only the Deserter asks without notch 2');
  assert.equal(idOf(r.sim.shared.asks![0].t), 'altar2', 'the burrower\'s stones, the one row he can ask here');
});

test('give by asker: paid from one pack, standing to the crew, the step experience to everyone online; once', () => {
  const r = rig(0.3, [...FLAGS], three()), sim = r.sim;
  const a = stand(sim, 'a', 40, 44), b = stand(sim, 'b', 42, 44);
  const ask = force(sim, 'provisioner', 'hide');
  assert.equal(ask.n, 12); assert.equal(ask.c, 50);
  a.inv.add({ k: 'hide', n: 12 }); a.inv.add({ k: 'raw_meat', n: 12 });
  b.inv.add({ k: 'hide', n: 6 });
  shop(sim, a, 'provisioner'); shop(sim, b, 'provisioner');
  const h0 = sim.shared.standing?.h ?? 0, xa = xpOf(a), xb = xpOf(b), c0 = a.inv.coins;
  const vi = npcIdx('provisioner');
  assert.equal(invOp(sim, b, 1, { o: 'give', a: vi }).ok, false, 'b with 6 hide is refused though a holds 6 more');
  assert.equal(invOp(sim, a, 1, { o: 'give', a: npcIdx('smith') }).ok, false, 'not at another townsperson\'s shop');
  assert.equal(invOp(sim, a, 2, { o: 'give', a: vi }).ok, true, 'a gives');
  assert.equal(a.inv.coins - c0, 50, '50 coins to a');
  assert.equal(a.inv.count('hide') + a.inv.count('raw_meat'), 0, 'out of a\'s pack');
  assert.equal((sim.shared.standing?.h ?? 0) - h0, 15, 'h +15');
  assert.ok(xpOf(a) > xa && xpOf(b) > xb, 'both a and b are given the step experience');
  assert.equal(askXp(0), 15);
  assert.equal(ask.st, MET, 'the ask is met');
  b.inv.add({ k: 'hide', n: 6 }); b.inv.add({ k: 'raw_meat', n: 12 });
  assert.equal(invOp(sim, b, 2, { o: 'give', a: vi }).ok, false, 'a met ask takes nothing more');
});

test('two players each holding the count give for one ask in one step: one is paid, the other refused', () => {
  const r = rig(0.3, [...FLAGS], three()), sim = r.sim;
  const a = stand(sim, 'a', 40, 44), b = stand(sim, 'b', 42, 44);
  force(sim, 'provisioner', 'coal');
  for (const p of [a, b]) { p.inv.add({ k: 'coal', n: 32 }); shop(sim, p, 'provisioner'); }
  const vi = npcIdx('provisioner');
  const ok = [invOp(sim, a, 1, { o: 'give', a: vi }).ok, invOp(sim, b, 1, { o: 'give', a: vi }).ok];
  assert.deepEqual(ok, [true, false]);
  assert.equal(b.inv.count('coal'), 32, 'b keeps the coal');
});

test('after another asker\'s ask is met and the list shifts, give by asker still finds its own', () => {
  const r = rig(0.3, [...FLAGS], three()), sim = r.sim;
  const a = stand(sim, 'a', 40, 44);
  const rust = force(sim, 'tinker', 'rust'), coal = force(sim, 'provisioner', 'coal');
  sim.shared.asks!.sort((p, q) => npcIdx(q.a) - npcIdx(p.a));
  assert.equal(sim.shared.asks![0], rust, 'the tinker first');
  a.inv.add({ k: 'briar_bracer', n: 1 }); shop(sim, a, 'tinker');
  assert.equal(invOp(sim, a, 1, { o: 'give', a: npcIdx('tinker') }).ok, true);
  sim.shared.asks!.splice(0, 1);
  a.inv.add({ k: 'coal', n: 32 }); shop(sim, a, 'provisioner');
  assert.equal(invOp(sim, a, 2, { o: 'give', a: npcIdx('provisioner') }).ok, true, 'Vāhak\'s ask found by asker');
  assert.equal(coal.st, MET);
});

test('at difficulty 6 the hide ask is 30 Hide and 30 Raw Meat for 200 coins; ore keeps its count', () => {
  const r = rig(0.3, [...FLAGS, 'boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6'], three()), sim = r.sim;
  const ask = force(sim, 'provisioner', 'hide');
  assert.equal(sim.difficulty(), 6);
  assert.deepEqual([ask.n, ask.c], [30, 200]);
  const ore = force(sim, 'smith', 'ore');
  assert.deepEqual([ore.n, ore.c], [8, 100]);
});

test('fresh: offered only at the dawn after a Vanahar kill, asks one, and lapses at the next dawn', () => {
  const homes = [H('apothecary', 0)];
  const none = rig(0.3, ['notch:h.2', 'npc:apothecary', 'boss:1'], homes);
  toDawn(none.sim);
  assert.equal((none.sim.shared.asks ?? []).length, 0, 'no kill lately: Vejja has nothing to ask (no caps without Under)');
  const r = rig(0.3, ['notch:h.2', 'npc:apothecary', 'boss:1'], homes), sim = r.sim;
  sim.shared.stones = { 1: { g: 0, held: 0, killed: 0 } };
  toDawn(sim);
  const a = sim.shared.asks![0];
  assert.equal(idOf(a.t), 'fresh');
  assert.equal(a.n, 1, 'one piece, at difficulty 1');
  toDawn(sim);
  assert.equal(a.st, LAPSED, 'lapsed at the next dawn');
  toDawn(sim);
  assert.equal((sim.shared.asks ?? []).length, 0, 'gone a dawn later, and not asked again so long after the kill');
});

test('fresh takes Vanahar Remains however old, and no line of it says they go off', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:apothecary', 'boss:1'], [H('apothecary', 0)]), sim = r.sim;
  const a = stand(sim, 'a', 40, 44);
  a.inv.add({ k: 'heartroot', n: 1 });
  for (let i = 0; i < 8; i++) toDawn(sim);
  sim.shared.stones = { 1: { g: 0, held: 0, killed: Math.floor(sim.shared.clock) - 1 } };
  run(sim, 72 + 61);
  assert.equal(idOf(sim.shared.asks![0].t), 'fresh', 'asked the day after a later kill');
  assert.equal(sim.shared.asks![0].st, OPEN);
  shop(sim, a, 'apothecary');
  assert.equal(invOp(sim, a, 1, { o: 'give', a: npcIdx('apothecary') }).ok, true, 'remains carried nine days are taken');
  for (const k of ['ask.title:fresh', 'ask.said:fresh', 'ask.met:fresh']) assert.doesNotMatch(tx(k), /fresh|gone off|go off|wet|no use/i, k);
});

test('rust takes a trinket of grade 2 and refuses one of grade 1, and one the tinker sells', () => {
  const r = rig(0.3, [...FLAGS], three()), sim = r.sim;
  const a = stand(sim, 'a', 40, 44);
  force(sim, 'tinker', 'rust');
  shop(sim, a, 'tinker');
  a.inv.add({ k: 'iron_bracer', n: 1 });
  assert.equal(invOp(sim, a, 1, { o: 'give', a: npcIdx('tinker') }).ok, false, 'grade 1, not of her stock, refused');
  a.inv.add({ k: 'lucky_coin', n: 1 }); a.inv.add({ k: 'cloud_bottle', n: 1 });
  assert.equal(invOp(sim, a, 2, { o: 'give', a: npcIdx('tinker') }).ok, false, 'grade 2 of her own stock refused');
  assert.deepEqual(shopAsk(asksMirror(sim), a.inv, 'tinker').give, false, 'the window offers no Give for her own stock');
  a.inv.add({ k: 'briar_bracer', n: 1 });
  assert.equal(shopAsk(asksMirror(sim), a.inv, 'tinker').ask!.carry[0].item, 'Thorned Guard', 'the window names the piece taken');
  assert.equal(invOp(sim, a, 3, { o: 'give', a: npcIdx('tinker') }).ok, true, 'grade 2 from elsewhere taken');
  assert.equal(a.inv.count('briar_bracer'), 0); assert.equal(a.inv.count('iron_bracer'), 1);
  assert.equal(a.inv.count('lucky_coin'), 1); assert.equal(a.inv.count('cloud_bottle'), 1);
  for (const k of ['ask.title:rust', 'ask.said:rust', 'ask.met:rust']) assert.doesNotMatch(tx(k), /store/i, `${k} names no store the game does not check`);
});

test('sandstore is never offered without sand notch 3', () => {
  const r = rig(0.3, ['npc:deserter', 'boss:2', 'notch:s.2'], [H('deserter', 0)]), sim = r.sim;
  sim.known.mark(0, sim.climate.spawn[0], sim.climate.spawn[1]);
  for (let k = 0; k < 40; k++) { (sim.shared.askN ??= {}).deserter = k; const a = offer(sim, 'deserter'); assert.ok(a && idOf(a.t) !== 'sandstore'); }
});

test('a met stock ask leaves the chest without its 8 food and 4 torches', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder'], []), sim = r.sim;
  const sp = sim.climate.spawn, v0 = locate('village', sp[0], sp[1], sim.seed, sim.climate, sim.gen)!;
  sim.shared.homes.push({ x: v0[0] + 300, y: SEA, z: v0[2], npc: 'wayfinder' });
  const ask = force(sim, 'wayfinder', 'stock');
  const size = structRow('village')!.cell * 16, v = villageHouses(Math.floor(ask.x / size), Math.floor(ask.z / size), sim.seed, sim.climate, sim.gen)!;
  const h = v.houses[0], x = h.hx, y = h.hy + 1, z = h.hz;
  r.store.setBlock(x, y, z, B.chest);
  const s = new Array(27).fill(null);
  s[0] = { k: 'apple', n: 10 }; s[1] = { k: 'torch', n: 5 }; s[2] = { k: 'bone', n: 3 };
  sim.realms[0].setEnt(x, y, z, 'chest', { s, loot: null });
  const p = stand(sim, 'a', ask.x + 10, ask.z);
  const c0 = p.inv.coins;
  run(sim, 301);
  assert.equal(ask.st, MET, 'met by the village check');
  assert.equal(p.inv.coins - c0, 40, 'the player there is paid');
  assert.deepEqual(s.slice(0, 3), [{ k: 'apple', n: 2 }, { k: 'torch', n: 1 }, { k: 'bone', n: 3 }], '8 food and 4 torches taken out');
});

test('breed lapses when its nest breaks first; a new ask comes at the next dawn', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:beastcaller', 'boss:3'], [H('beastcaller', 0)]), sim = r.sim;
  // the generator's nests stand where no chunk is loaded
  r.store.unready = (x, z) => Math.hypot(x - 40, z - 40) > 8;
  const a = force(sim, 'beastcaller', 'breed');
  r.store.setBlock(a.x, a.y, a.z, B.brood_nest);
  const p = stand(sim, 'a', a.x + 2, a.z);
  sim.hub.emit('broke', p, B.brood_nest, a.x, a.y, a.z);
  assert.equal(a.st, LAPSED);
  const n0 = sim.shared.askN!.beastcaller;
  toDawn(sim);
  const b = sim.shared.asks!.find((q) => q.a === 'beastcaller')!;
  assert.ok(b && b !== a && b.st === OPEN, 'a new ask at the next dawn');
  assert.equal(sim.shared.askN!.beastcaller, n0 + 1);
});
