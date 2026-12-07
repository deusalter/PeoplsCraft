// docs/rpg/DESIGN.md 6.2, 6.3, 6.6: standing with each people, one pair of numbers for the crew. Each rise and fall from
// its event on two players' acts, the notches and how they are lost, the bounds, an old world's seed, the townsfolk's
// prices by notch, and a fire's trade in tokens.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { NPCS } from '../../src/data/npcs';
import { MOVE, type StandingKey } from '../../src/data/standing';
import { breakBlock, dropItem, invOp, onTalk } from '../../src/sim/actions';
import { peopleLine } from '../../src/client/peopletext';
import { txLines } from '../../src/core/text';
import { placeGate } from '../../src/sim/gates';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { goods, sellPrice } from '../../src/sim/rules';
import { Sim } from '../../src/sim/sim';
import type { SimPlayer } from '../../src/sim/player';
import { burnLees, standingCheat } from '../../src/sim/standing';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { locate } from '../../src/world/gen/structures';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y < SEA ? B.stone : 0); }
  ready(): boolean { return true; }
  topY(): number { return SEA - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { return { x, y, z, kind, data }; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): BlockEnt[] | null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
const SEED = 42;
function rig(clock = 0.3, flags: string[] = [], homes: { x: number; y: number; z: number; npc: string | null }[] = []): { sim: Sim; sent: unknown[]; toasts: string[]; fire: [number, number, number] } {
  const sent: unknown[] = [], toasts: string[] = [], store = new Flat();
  const sink: Sink = { emit(_to, ev: Fx) { if (ev[0] === 't') toasts.push(ev[1] as string); }, send() {}, broadcast(m) { sent.push(m); } };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: SEED, seedText: String(SEED), created: 0, played: 0, gen: GEN, owner: null, palettes: [], names: {},
    state: { clock, tick: 0, rnd: 1, flags, quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes, worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
  for (const r of sim.realms) { r.mobs.hostileCap = 0; r.mobs.passiveCap = 0; }
  const sp = sim.climate.spawn, o = locate('fire_ring', sp[0], sp[1], SEED, sim.climate, GEN)!;
  return { sim, sent, toasts, fire: [o[0], o[1] + 1, o[2]] };
}
function stand(sim: Sim, id: string, x: number, z: number): SimPlayer {
  const p = sim.players.get(id) ?? sim.join(id, id, null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, SEA, z);
  return p;
}
function run(sim: Sim, n: number): void {
  for (let i = 0; i < n; i++) { for (const p of sim.players.values()) { p.lastMoveTick = sim.tick; p.stalled = false; } sim.step(); }
}
const hs = (sim: Sim): [number, number] => [sim.shared.standing?.h ?? 0, sim.shared.standing?.s ?? 0];
function moved(sim: Sim, fn: () => void): [number, number] {
  const [h, s] = hs(sim);
  fn();
  const [h2, s2] = hs(sim);
  return [h2 - h, s2 - s];
}

test('each rise and fall from its event, on two players\' acts', () => {
  const { sim, fire: [fx, , fz] } = rig();
  const a = stand(sim, 'a', fx + 40, fz + 40), b = stand(sim, 'b', fx + 42, fz + 40);
  standingCheat(sim, ['standing', 'h', '1000']); standingCheat(sim, ['standing', 's', '600']);
  assert.deepEqual(moved(sim, () => sim.hub.emit('buy', a, 40)), [2, 0], 'buying 40 coins: h +2');
  assert.deepEqual(moved(sim, () => { sim.hub.emit('buy', a, 15); sim.hub.emit('buy', b, 5); }), [1, 0], 'the rest carried in hc');
  assert.deepEqual(moved(sim, () => sim.hub.emit('burnedKill', null, b)), [-1, 2], 'a burned kill by b: s +2, h -1');
  assert.deepEqual(moved(sim, () => sim.hub.emit('housed', 'smith')), [40, -20], 'housing');
  assert.deepEqual(moved(sim, () => sim.hub.emit('bait', a, 2)), [0, -60], 'a bait at altar2');
  assert.equal(sim.shared.altar2At, 0, 'the day of the bait kept');
  assert.deepEqual(moved(sim, () => sim.hub.emit('bait', a, 1)), [0, 0], 'a bait at another stone moves nothing');
  assert.deepEqual(moved(sim, () => sim.hub.emit('broke', b, B.voidkiln, 0, 0, 0)), [0, 15], 'breaking a voidkiln');
  assert.deepEqual(moved(sim, () => sim.hub.emit('broke', b, B.brood_nest, 0, 0, 0)), [0, 5], 'a nest');
  assert.deepEqual(moved(sim, () => sim.hub.emit('bedLost', 'smith')), [-80, 0], 'a bed broken under a householder');
  assert.deepEqual(moved(sim, () => sim.hub.emit('broke', a, B.guest_bed, 0, 0, 0)), [0, 0], 'an empty guest bed moves nothing');
  assert.deepEqual(moved(sim, () => sim.hub.emit('gateShut', a, 1)), [0, 15], 'a gate shut');
  assert.deepEqual(moved(sim, () => sim.hub.emit('eventEnd', 'raid', true)), [30, 0], 'a raid beaten off');
  assert.deepEqual(moved(sim, () => sim.hub.emit('eventEnd', 'ashen', true)), [0, -40], 'a march broken');
  assert.deepEqual(moved(sim, () => sim.hub.emit('eventEnd', 'ashen', false)), [0, 10], 'a march not broken');
  assert.deepEqual(moved(sim, () => sim.hub.emit('firstKill', 3)), [80, 0], 'a first kill');
  assert.deepEqual(moved(sim, () => sim.hub.emit('walkerSeen', null)), [5, 0], 'a walker held a night');
  assert.deepEqual(moved(sim, () => sim.hub.emit('unsupplied', 3)), [-9, 0], 'a night unsupplied, 3 housed');
  // the four moves section 11 sends, by hand, since the stones come with part 10
  assert.deepEqual(moved(sim, () => sim.hub.emit('stoneHeld', 1)), [40, -30], 'stoneHeld');
  assert.deepEqual(moved(sim, () => sim.hub.emit('stoneDark', 1)), [-20, 0], 'stoneDark');
  assert.deepEqual(moved(sim, () => sim.hub.emit('spentLeft', 1)), [-10, 0], 'spentLeft');
  assert.deepEqual(moved(sim, () => sim.hub.emit('sitterLost')), [-150, 0], 'sitterLost');
  const camp = { key: '3,4' };
  assert.deepEqual(moved(sim, () => { sim.hub.emit('fireStruck', a, camp); sim.hub.emit('fireStruck', b, camp); }), [0, -10], 'striking a fire\'s people: once per fire per day');
  // burning 40 coins of store lees at a fire
  a.inv.coins = 50;
  assert.deepEqual(moved(sim, () => { assert.ok(burnLees(sim, a, 0, 0, 0)); assert.ok(burnLees(sim, a, 0, 0, 0)); assert.equal(burnLees(sim, a, 0, 0, 0), false, 'not with 10 coins'); }), [-4, 4]);
  assert.equal(a.inv.coins, 10);
});

test('every key of MOVE moves exactly the numbers of its row in 6.2', () => {
  const ROWS: Record<StandingKey, [number, number]> = {
    buy: [1, 0], firstKill: [80, 0], housed: [40, -20], dawnHeld: [2, 0], raidWon: [30, 0], walkerSeen: [5, 0], ask: [0, 0], stoneHeld: [40, -30],
    bedBroken: [-80, 0], overrun: [-30, 0], remainsByWall: [-5, 0], burnedKill: [-1, 2], leesBurned: [-2, 2], fireDeal: [-5, 0], unsupplied: [-3, 0],
    stoneDark: [-20, 0], spentLeft: [-10, 0], sitterLost: [-150, 0], nestBroken: [0, 5], forgeDown: [0, 15], gateShut: [0, 15], fuel: [0, 1],
    altar2Left: [0, 20], marchLost: [0, 10], altar2Bait: [0, -60], marchBroken: [0, -40], fireStruck: [0, -10],
  };
  assert.deepEqual(Object.keys(MOVE).sort(), Object.keys(ROWS).sort());
  for (const [k, [h, s]] of Object.entries(ROWS)) assert.deepEqual([MOVE[k as StandingKey].h ?? 0, MOVE[k as StandingKey].s ?? 0], [h, s], k);
});

test('the Standing tab\'s falls name every fall of MOVE, for each people', () => {
  // a few words of the page's line for each key that lowers a people
  const SAYS: Partial<Record<StandingKey, string>> = {
    housed: 'moving into a guest bed', stoneHeld: 'great stone held', bedBroken: 'guest bed broken', overrun: "feeder at a householder's bed",
    remainsByWall: 'Great remains in a chest', burnedKill: 'kill burned', leesBurned: 'coins burned', fireDeal: 'traded at a fire',
    unsupplied: 'night unsupplied', stoneDark: 'gone dark', spentLeft: 'spent charge', sitterLost: 'sitter killed',
    altar2Bait: 'bait laid', marchBroken: 'march broken', fireStruck: 'blow on one of the people',
  };
  for (const p of ['h', 's'] as const) {
    const page = txLines('standing.fall:' + p).join('\n');
    for (const [k, m] of Object.entries(MOVE) as [StandingKey, (typeof MOVE)[StandingKey]][]) {
      if ((m[p] ?? 0) >= 0) continue;
      assert.ok(SAYS[k], `${k} lowers ${p} and has words to look for`);
      assert.ok(page.includes(SAYS[k]!), `standing.fall:${p} names ${k}`);
    }
  }
});

test('fuel left at a fire: a point for every 4 items, 20 a day for the crew, the day\'s first fuel a dealing', () => {
  const { sim, fire: [fx, , fz] } = rig();
  const a = stand(sim, 'a', fx + 6, fz), b = stand(sim, 'b', fx - 6, fz);
  standingCheat(sim, ['standing', 'h', '500']);
  assert.deepEqual(moved(sim, () => { dropItem(sim, b, { k: 'coal', n: 8 }); }), [-5, 2], 'fuel 8 coal at a fire: s +2 and h -5');
  assert.equal(sim.realms[0].drops.alive, 1); run(sim, 2);
  assert.equal(sim.realms[0].drops.alive, 0, 'taken in at once');
  const r = moved(sim, () => { for (let i = 0; i < 4; i++) { dropItem(sim, i % 2 ? a : b, { k: 'coal', n: 25 }); run(sim, 2); } });
  assert.deepEqual(r, [0, 18], '100 coal more in one day: the crew\'s 20 reached, no second dealing');
  assert.deepEqual(hs(sim), [495, 20], 's +20 and h -5 in all');
  // far from any fire, fuel is only dropped
  const c = stand(sim, 'c', fx + 200, fz + 200);
  assert.deepEqual(moved(sim, () => dropItem(sim, c, { k: 'coal', n: 8 })), [0, 0]);
  // a new day starts the crew's count again
  sim.shared.clock += 1;
  assert.deepEqual(moved(sim, () => dropItem(sim, a, { k: 'oak_log', n: 4 })), [-5, 1], 'the next day');
});

test('notches are set at their thresholds and lost only below 0.9 of them; standing is held between -500 and 2000', () => {
  const { sim, toasts, sent } = rig();
  standingCheat(sim, ['standing', 'h', '304']);
  assert.ok(sim.flags.has('notch:h.1') && sim.flags.has('notch:h.2') && !sim.flags.has('notch:h.3'));
  assert.ok(toasts.some((t) => t.includes('Asks')), 'a toast says what opened');
  standingCheat(sim, ['standing', 'h', '290']);
  assert.ok(sim.flags.has('notch:h.2'), '290: notch 2 kept');
  standingCheat(sim, ['standing', 'h', '268']);
  assert.ok(!sim.flags.has('notch:h.2') && sim.flags.has('notch:h.1'), '268: lost');
  standingCheat(sim, ['standing', 'h', '290']);
  assert.ok(!sim.flags.has('notch:h.2'), 'not gained again below 300');
  standingCheat(sim, ['standing', 's', '1500']);
  for (let i = 1; i <= 5; i++) assert.ok(sim.flags.has('notch:s.' + i));
  standingCheat(sim, ['standing', 's', '9000']); assert.equal(sim.shared.standing!.s, 2000);
  standingCheat(sim, ['standing', 'h', '-9000']); assert.equal(sim.shared.standing!.h, -500);
  assert.ok(!sim.flags.has('notch:h.1'));
  run(sim, 61);
  assert.deepEqual(sent.filter((m) => (m as { t: string }).t === 'standing').at(-1), { t: 'standing', h: -500, s: 2000 }, 'sent by the standing job');
});

test('an old world is seeded from its flags; a world with no history is not written with standing until it moves', () => {
  const old = rig(0.3, ['boss:1', 'boss:2', 'npc:smith', 'npc:deserter'], [{ x: 1, y: SEA, z: 1, npc: 'smith' }, { x: 5, y: SEA, z: 5, npc: 'deserter' }]).sim;
  assert.deepEqual(old.shared.standing, { h: 200, s: -80, hc: 0 });
  assert.ok(old.flags.has('notch:h.1') && !old.flags.has('notch:h.2') && !old.flags.has('notch:s.1'));
  const fresh = rig().sim;
  assert.equal(fresh.shared.standing, undefined);
  fresh.hub.emit('housed', 'smith');
  assert.deepEqual(fresh.shared.standing, { h: 40, s: -20, hc: 0 });
});

test('prices at notch 1 and 3, host and client alike (one goods())', () => {
  const smith = NPCS.find((n) => n.key === 'smith')!, wayfinder = NPCS.find((n) => n.key === 'wayfinder')!, deserter = NPCS.find((n) => n.key === 'deserter')!;
  const price = (n: typeof smith, k: string, f: string[]): number | undefined => goods(n, new Set(f)).find((g) => g[0] === k)?.[1];
  assert.equal(price(smith, 'iron_bar', []), 14);
  assert.equal(price(smith, 'iron_bar', ['notch:h.1']), 13, 'buy x0.95');
  assert.equal(price(smith, 'iron_bar', ['notch:h.1', 'notch:h.2', 'notch:h.3']), 13, 'buy x0.9');
  assert.equal(price(smith, 'lumenite', []), undefined, 'a notch row is hidden below its notch');
  assert.equal(price(smith, 'lumenite', ['notch:h.1']), 48);
  assert.equal(price(smith, 'ember_arrow', ['boss:2']), 6);
  assert.equal(price(smith, 'ember_arrow', ['boss:2', 'notch:h.1', 'notch:h.2', 'notch:h.3']), 4, 'the notch row replaces the price');
  assert.equal(goods(smith, new Set(['boss:2', 'notch:h.3'])).filter((g) => g[0] === 'ember_arrow').length, 1);
  assert.equal(price(wayfinder, 'recall_stone', ['notch:h.1', 'notch:h.2', 'notch:h.3']), 108);
  assert.equal(price(deserter, 'ember_arrow', ['notch:h.3']), 1, 'tokens are not weighed');
  const base = sellPrice('iron_bar');
  assert.equal(sellPrice('iron_bar', new Set(['notch:h.1'])), Math.floor(base * 1.15));
  assert.equal(sellPrice('iron_bar', new Set(['notch:h.1', 'notch:h.3'])), Math.floor(base * 1.3));
});

test('a fire at sand notch 2 takes 16 fuel for one Mūda and, by night, one Mūda for a night inside its light; it sells nothing', () => {
  const { sim, fire: [fx, fy, fz] } = rig();
  standingCheat(sim, ['standing', 's', '200']); standingCheat(sim, ['standing', 'h', '200']);
  const a = stand(sim, 'a', fx + 6, fz);
  run(sim, 60);
  const body = sim.realms[0].mobs.list.find((m) => m.active && m.camp)!;
  assert.ok(body, 'the fire has its people');
  a.inv.add({ k: 'coal', n: 10 }); a.inv.add({ k: 'oak_log', n: 10 });
  const open = (): void => { a.window = { mode: 'shop', npc: 'fire', mob: body.id, sold: [] }; };
  const near = (): void => { a.body.teleport(body.x + 1, body.y, body.z); };
  open();
  assert.equal(goods({ key: 'fire', mob: 'ashen_raider', name: '', need: {}, why: '', lines: [], goods: [] }, sim.flags).length, 0);
  let seq = 1;
  assert.deepEqual(moved(sim, () => assert.equal((near(), invOp)(sim, a, seq++, { o: 'give', a: 8 }).ok, true)), [-5, 0], 'a fuel trade is a dealing at a fire');
  assert.equal(a.inv.count('ash_token'), 1); assert.equal(a.inv.count('coal') + a.inv.count('oak_log'), 4);
  assert.equal((near(), invOp)(sim, a, seq++, { o: 'give', a: 8 }).ok, false, 'not with 4 fuel');
  assert.equal((near(), invOp)(sim, a, seq++, { o: 'give', a: 9 }).ok, false, 'no night inside the light by day');
  sim.shared.clock = 0.6;
  const r9 = (near(), invOp)(sim, a, seq++, { o: 'give', a: 9 });
  assert.equal(r9.ok, true, 'by night, one Mūda');
  assert.equal(a.inv.count('ash_token'), 0); assert.equal(a.fireNight, body.camp!.key);
  assert.ok(a.stats.buffs.has('fed'), 'fed at once');
  assert.equal(body.camp!.foe(a), false);
  // at first light inside the light: Rested
  a.body.teleport(fx + 3, fy, fz);
  sim.shared.clock = 0.975; run(sim, 61); sim.shared.clock = 0.985; run(sim, 61);
  assert.ok(a.stats.buffs.has('dawn'), 'Rested at first light inside the light');
  assert.equal(a.fireNight, undefined);
  // without notch 2 nothing is traded
  standingCheat(sim, ['standing', 's', '100']); open(); a.inv.add({ k: 'coal', n: 16 });
  assert.equal((near(), invOp)(sim, a, seq++, { o: 'give', a: 8 }).ok, false);
});

test('the marches pass the crew\'s houses by more often than not at sand notch 1', async () => {
  const { marchMul } = await import('../../src/sim/standing');
  const { sim } = rig();
  assert.equal(marchMul(sim), 1);
  sim.addFlag('notch:s.1');
  assert.equal(marchMul(sim), 0.4);
});

test('no good a townsperson sells is taken back for as much as it is asked, at any notch, so buying and selling back costs coins', () => {
  const open = ['boss:1', 'boss:2', 'boss:3', 'boss:4', 'dim:1', 'dim:2'];
  for (let n = 0; n <= 4; n++) {
    const f = new Set(open);
    for (let i = 1; i <= n; i++) f.add('notch:h.' + i);
    for (const npc of NPCS) for (const [k, price, cur] of goods(npc, f)) {
      if (cur === 'coins') assert.ok(sellPrice(k, f) < price, `${npc.key} asks ${price} for ${k} at notch ${n} and pays ${sellPrice(k, f)}`);
    }
  }
});

test('a forge of remains taken up with a pick gives up nothing, and one broken with no pick is lost and counted', () => {
  const { sim } = rig(), a = stand(sim, 'a', 0.5, 0.5), w = sim.realms[0];
  a.inv.slots[0] = { k: 'iron_pickaxe', n: 1 }; a.inv.sel = 0; a.inv.touch();
  for (let i = 0; i < 3; i++) {
    w.setBlock(3, SEA, 3, B.emberforge);
    assert.deepEqual(moved(sim, () => breakBlock(sim, a, 3, SEA, 3, B.emberforge)), [0, 0], 'the forge drops whole: nothing given up');
  }
  a.inv.slots[0] = null; a.inv.touch();
  w.setBlock(3, SEA, 3, B.emberforge);
  assert.deepEqual(moved(sim, () => breakBlock(sim, a, 3, SEA, 3, B.emberforge)), [0, 15], 'broken with no pick: it drops nothing');
  w.setBlock(3, SEA, 3, B.bench2);
  assert.deepEqual(moved(sim, () => breakBlock(sim, a, 3, SEA, 3, B.bench2)), [0, 15], 'a bench of remains gives back iron and planks, not its remains');
});

test('a bed broken under a householder costs the householders 80, and the Deserter\'s bed nothing', () => {
  const { sim } = rig(0.3, ['npc:smith', 'npc:deserter'], [{ x: 3, y: SEA, z: 3, npc: 'smith' }, { x: -3, y: SEA, z: 3, npc: 'deserter' }]);
  const a = stand(sim, 'a', 0.5, 0.5), w = sim.realms[0];
  standingCheat(sim, ['standing', 'h', '1000']);
  w.setBlock(3, SEA, 3, B.guest_bed_held); w.setBlock(-3, SEA, 3, B.guest_bed_held);
  assert.deepEqual(moved(sim, () => breakBlock(sim, a, -3, SEA, 3, B.guest_bed_held)), [0, 0], 'the Deserter is no householder');
  assert.deepEqual(moved(sim, () => breakBlock(sim, a, 3, SEA, 3, B.guest_bed_held)), [-80, 0], 'a householder\'s bed');
});
test('a gate shut counts once for each kind of gate, since its kit comes back', () => {
  const { sim } = rig(), a = stand(sim, 'a', 0.5, 0.5);
  const shut = (k: string): [number, number] => {
    // the rest of the frame is taken down, as a player would, before the kit is placed again
    for (let x = 5; x <= 8; x++) for (let y = SEA; y <= SEA + 4; y++) sim.realms[0].setBlock(x, y, 6, 0);
    a.inv.slots[0] = { k, n: 1 }; a.inv.sel = 0; a.inv.touch();
    assert.ok(placeGate(sim, a, 6, SEA, 6, true));
    const frame = k === 'hollow_gate_kit' ? B.hollow_frame : B.rift_frame;
    assert.equal(sim.realms[0].getBlock(5, SEA, 6), frame);
    return moved(sim, () => breakBlock(sim, a, 5, SEA, 6, frame));
  };
  assert.deepEqual(shut('hollow_gate_kit'), [0, 15], 'the first Hollow Gate shut');
  assert.deepEqual(shut('hollow_gate_kit'), [0, 0], 'the same kit placed and shut again');
  assert.deepEqual(shut('rift_gate_kit'), [0, 15], 'the first Island Gate shut');
  assert.deepEqual(shut('rift_gate_kit'), [0, 0]);
});

test('the sand step of the Sand Store opens at sand notch 3 and that of the sand people at 5, not when the Deserter moves in', () => {
  const { sim } = rig(0.3, ['npc:deserter', 'cx:site:fire_ring.seen']);
  sim.codex.tick();
  assert.ok(!sim.flags.has('cx:people:sand.sand') && !sim.flags.has('cx:site:sand_store.sand'), 'not with the Deserter alone');
  standingCheat(sim, ['standing', 's', '400']); sim.codex.tick();
  assert.ok(sim.flags.has('cx:site:sand_store.sand'), 'where their stores lie, at 3');
  assert.ok(!sim.flags.has('cx:people:sand.sand'));
  standingCheat(sim, ['standing', 's', '1500']); sim.codex.tick();
  assert.ok(sim.flags.has('cx:people:sand.sand'), 'their telling, at 5');
});

test('a fire\'s people answer a fuel trade and a night\'s token, and at sand notch 5 tell of the stones, each kind once in turn', () => {
  const { sim, fire: [fx, , fz] } = rig();
  const said: string[] = [], sink = sim.sink, emit = sink.emit.bind(sink);
  sink.emit = (to, ev) => { if (ev[0] === 'sy') said.push(ev[2]); emit(to, ev); };
  standingCheat(sim, ['standing', 's', '200']);
  const a = stand(sim, 'a', fx + 6, fz);
  run(sim, 60);
  const body = sim.realms[0].mobs.list.find((m) => m.active && m.camp)!;
  const near = (): void => { a.body.teleport(body.x + 1, body.y, body.z); };
  near();
  assert.ok(onTalk(sim, a, { t: 'talk', id: body.id }), 'the window opens');
  assert.equal(said.filter((k) => k.startsWith('fire.tell:')).length, 0, 'no telling below notch 5');
  a.inv.add({ k: 'coal', n: 16 });
  assert.equal((near(), invOp)(sim, a, 1, { o: 'give', a: 8 }).ok, true);
  assert.ok(said.includes('fire.say:fuel_taken'), 'the fuel taken is answered');
  sim.shared.clock = 0.6; near();
  assert.equal(invOp(sim, a, 2, { o: 'give', a: 9 }).ok, true);
  assert.ok(said.includes('fire.say:night_token'), 'the token shown is answered');
  for (const k of ['fire.say:fuel_taken', 'fire.say:night_token', 'fire.say:walk']) assert.ok(peopleLine(k, 0), `the client has a line for ${k}`);
  standingCheat(sim, ['standing', 's', '1500']);
  sim.shared.clock = 0.3;
  for (let i = 0; i < 6; i++) { a.window = null; near(); onTalk(sim, a, { t: 'talk', id: body.id }); }
  const told = said.filter((k) => k.startsWith('fire.tell:'));
  assert.deepEqual(told, [1, 2, 3, 5, 7, 8].map((n) => 'fire.tell:altar' + n), 'each kind of stone once, in turn');
  for (const k of told) assert.ok(peopleLine(k, 0), k);
});
