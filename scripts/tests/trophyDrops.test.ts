// Wave N1: Live Boss Trophy Items, Guaranteed Boss Kill Drops & Sanctuary Aura Buffs test suite.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { MOBS } from '../../src/data/mobs';
import { BOSS_TROPHIES, DOMAIN_BOSS_TROPHIES, STORY_BOSS_TROPHIES } from '../../src/data/trophies';
import { validateData } from '../../src/dev/validate';
import type { S2C } from '../../src/net/protocol';
import { attack } from '../../src/sim/actions';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import { startFrostBoss, tickFrostBoss } from '../../src/sim/frostBoss';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import { startMoonsword, tickMoonsword } from '../../src/sim/moonsword';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { startSolarBoss, tickSolarBoss } from '../../src/sim/solarBoss';
import { TROPHY_AURA_CAPS, computeTrophyAura } from '../../src/sim/stats';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { startTempestBoss, tickTempestBoss } from '../../src/sim/tempestBoss';
import { applyVoidBossPostureDamage, startVoidBoss, tickVoidBoss } from '../../src/sim/voidBoss';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  getBlock(x: number, y: number, z: number): number {
    return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0);
  }
  ready(): boolean { return true; }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean {
    this.cells.set(`${x},${y},${z}`, id);
    return true;
  }
  getEnt(x: number, y: number, z: number): BlockEnt | null {
    return this.ents.get(`${x},${y},${z}`) ?? null;
  }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt {
    const e = { x, y, z, kind, data };
    this.ents.set(`${x},${y},${z}`, e);
    return e;
  }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}

const worldRecord = (): WorldRecord => ({
  format: 2,
  id: 'trophies',
  name: 'TrophyTest',
  seed: 404,
  seedText: '404',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 120,
    rnd: 13579,
    flags: [],
    quest: 0,
    events: { a: null, k: 0, g: 0, l: -10 },
    homes: [],
    worldSpawn: [0, 0],
    gates: [],
    summons: [],
    owed: {},
  },
});

interface Rig {
  sim: Sim;
  p: SimPlayer;
  ev: [Scope, Fx][];
  sent: [number, S2C][];
}

function rig(): Rig {
  const store = new Flat();
  const ev: [Scope, Fx][] = [];
  const sent: [number, S2C][] = [];
  const sink: Sink = {
    emit: (to, e) => { ev.push([to, e]); },
    send: (slot, m) => { sent.push([slot, m]); },
    broadcast: () => {},
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 4, solo: true, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log: () => {},
      requestSave: () => {},
    },
  );
  const p = sim.join('local', 'Collector', null, true);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.grounded = true;
  p.body.teleport(0.5, GROUND, 0.5);
  p.body.onGround = true;
  p.riseY = GROUND;
  p.riseTick = sim.tick;
  p.useCredit = 5;
  p.actCredit = 5;
  p.stats.recompute(p.inv);
  return { sim, p, ev, sent };
}

test('all 13 BOSS_TROPHIES exist in ITEMS with valid icons, rarity, tags, descriptions, and pass validateData()', () => {
  assert.equal(BOSS_TROPHIES.length, 13);
  assert.equal(STORY_BOSS_TROPHIES.length, 8);
  assert.equal(DOMAIN_BOSS_TROPHIES.length, 5);

  for (const t of BOSS_TROPHIES) {
    const def = ITEMS.get(t.id);
    assert.ok(def, `ITEMS missing boss trophy ${t.id}`);
    assert.ok(def.rarity >= 4 && def.rarity <= 6, `${t.id} rarity (${def.rarity}) must be in 4..6`);
    assert.equal(def.stack, 1, `${t.id} should have stack 1`);
    assert.ok(def.icon, `${t.id} should define a pixel icon`);
    assert.equal(def.icon.a, t.accentHex, `${t.id} icon primary color should match accentHex`);
    assert.equal(def.icon.b, t.coreHex, `${t.id} icon secondary color should match coreHex`);
    assert.ok(def.tags?.includes('trophy') && def.tags?.includes('relic'), `${t.id} should have trophy & relic tags`);
    assert.ok(def.desc && def.desc.length > 15 && def.desc.length <= 120, `${t.id} desc invalid: "${def.desc}"`);
    assert.equal(def.desc.includes('!'), false, `${t.id} desc must not contain '!'`);
    assert.equal(/\bsovereign\b/i.test(def.desc), false, `${t.id} desc must not contain 'Sovereign'`);
    assert.equal(/\byou\b/i.test(def.desc), false, `${t.id} desc must not address 'you'`);
  }

  const faults = validateData();
  const trophyFaults = faults.filter((line) => BOSS_TROPHIES.some((t) => line.includes(t.id) || line.includes(t.mobKey)));
  assert.deepEqual(trophyFaults, [], `validateData() returned trophy/boss faults: ${trophyFaults.join('; ')}`);
});

test('all 8 Story Bosses in src/data/mobs.ts guarantee-drop their exact boss trophy', () => {
  for (const t of STORY_BOSS_TROPHIES) {
    const def = MOBS.get(t.mobKey);
    assert.ok(def, `MOBS missing story boss ${t.mobKey}`);
    const drop = def.drops.find((d) => d[0] === t.id);
    assert.ok(drop, `${t.mobKey} drops missing ${t.id}`);
    assert.equal(drop[1], 1, `${t.mobKey} trophy drop chance must be 1`);
    assert.equal(drop[2], 1, `${t.mobKey} trophy drop min must be 1`);
    assert.equal(drop[3], 1, `${t.mobKey} trophy drop max must be 1`);
  }

  // Verify live boss kill spawns the guaranteed trophy drop in the realm
  const { sim, p } = rig();
  const realm = sim.realms[0];
  const m = realm.mobs.spawn('b_colossus', 4.5, GROUND, 0.5)!;
  assert.ok(m);
  realm.mobs.hurt(m, m.maxHp * 4, 1, 0, 0, false, p);
  const droppedTrophy = realm.drops.list.find((d) => d.active && d.it.k === 'trophy_colossus');
  assert.ok(droppedTrophy, 'defeating b_colossus should drop trophy_colossus');
  assert.equal(droppedTrophy.it.n, 1);
});

test('all 5 Endgame Domain Bosses guarantee-drop their exact boss trophy on victory', () => {
  // 1. Veiled Eclipse / Cleft-Moon Duelist (moonsword.ts -> trophy_eclipse)
  {
    const { sim, p } = rig();
    const st = startMoonsword(sim, p, 0, GROUND, 0)!;
    assert.ok(st);
    const m = sim.realms[0].mobs.byId(st.mobId)!;
    m.hp = 0;
    const next = tickMoonsword(sim, st, 0.05);
    assert.equal(next, null);
    const drops = sim.realms[0].drops.list.filter((d) => d.active).map((d) => d.it.k);
    assert.ok(drops.includes('trophy_eclipse'), `expected trophy_eclipse in drops: ${drops.join(', ')}`);
    assert.ok(drops.includes('eclipse_cleaver'), 'expected signature weapon eclipse_cleaver alongside trophy');
  }

  // 2. Vajra-Jīmūt (tempestBoss.ts -> trophy_tempest)
  {
    const { sim, p } = rig();
    const st = startTempestBoss(sim, p, 0, GROUND, 0)!;
    assert.ok(st);
    const m = sim.realms[0].mobs.byId(st.mobId)!;
    m.hp = 0;
    const next = tickTempestBoss(sim, st, 0.05);
    assert.equal(next, null);
    const drops = sim.realms[0].drops.list.filter((d) => d.active).map((d) => d.it.k);
    assert.ok(drops.includes('trophy_tempest'), `expected trophy_tempest in drops: ${drops.join(', ')}`);
    assert.ok(drops.includes('vajra_stormspear'), 'expected signature weapon vajra_stormspear alongside trophy');
  }

  // 3. Glacies Frost-Crown (frostBoss.ts -> trophy_glacies)
  {
    const { sim, p } = rig();
    const st = startFrostBoss(sim, p, 0, GROUND, 0)!;
    assert.ok(st);
    const m = sim.realms[0].mobs.byId(st.mobId)!;
    m.hp = 0;
    const next = tickFrostBoss(sim, st, 0.05);
    assert.equal(next, null);
    const drops = sim.realms[0].drops.list.filter((d) => d.active).map((d) => d.it.k);
    assert.ok(drops.includes('trophy_glacies'), `expected trophy_glacies in drops: ${drops.join(', ')}`);
    assert.ok(drops.includes('glacial_halberd'), 'expected signature weapon glacial_halberd alongside trophy');
  }

  // 4. Ignis Solar-Forge (solarBoss.ts -> trophy_ignis)
  {
    const { sim, p } = rig();
    const st = startSolarBoss(sim, p, 0, GROUND, 0)!;
    assert.ok(st);
    const m = sim.realms[0].mobs.byId(st.mobId)!;
    m.hp = 0;
    const next = tickSolarBoss(sim, st, 0.05);
    assert.equal(next, null);
    const drops = sim.realms[0].drops.list.filter((d) => d.active).map((d) => d.it.k);
    assert.ok(drops.includes('trophy_ignis'), `expected trophy_ignis in drops: ${drops.join(', ')}`);
    assert.ok(drops.includes('crucible_maul'), 'expected signature weapon crucible_maul alongside trophy');
  }

  // 5. Kāla-Nāsa (voidBoss.ts -> trophy_void)
  {
    const { sim, p } = rig();
    const st = startVoidBoss(sim, p, 0, GROUND, 0, 12345)!;
    assert.ok(st);
    const m = sim.realms[0].mobs.byId(st.mobId)!;
    m.hp = 0;
    const next = tickVoidBoss(sim, st, 0.05);
    assert.equal(next, null);
    const drops = sim.realms[0].drops.list.filter((d) => d.active).map((d) => d.it.k);
    assert.ok(drops.includes('trophy_void'), `expected trophy_void in drops: ${drops.join(', ')}`);
    assert.ok(drops.includes('nightlord_greatsword'), 'expected signature weapon nightlord_greatsword alongside trophy');
  }
});

test('/kit trophies grants all 13 Boss Trophies and activates full Sanctuary Aura bonuses within caps', () => {
  const { sim, p } = rig();
  const baseMaxHp = p.stats.maxHp;
  const baseDef = p.stats.d.def;
  const baseCrit = p.stats.d.crit;
  const baseSpeed = p.stats.d.speed;
  const baseMelee = p.stats.dmgMult('melee');
  const baseRanged = p.stats.dmgMult('ranged');
  const baseMagic = p.stats.dmgMult('magic');

  cheat(sim, p, 'kit trophies');

  for (const t of BOSS_TROPHIES) {
    assert.equal(p.inv.count(t.id), 1, `expected 1 of ${t.id} from /kit trophies`);
  }

  const ta = p.stats.trophyAura;
  assert.equal(ta.count, 13);
  assert.equal(ta.maxHp, 12);
  assert.equal(ta.def, 5);
  assert.ok(Math.abs(ta.crit - 0.04) < 1e-6);
  assert.ok(Math.abs(ta.dmgMul - 0.06) < 1e-6);
  assert.ok(Math.abs(ta.meleeMul - 0.04) < 1e-6);
  assert.ok(Math.abs(ta.rangedMul - 0.06) < 1e-6);
  assert.ok(Math.abs(ta.spellMul - 0.05) < 1e-6);
  assert.ok(Math.abs(ta.moveMul - 0.05) < 1e-6);
  assert.ok(Math.abs(ta.glideMul - 0.05) < 1e-6);
  assert.ok(Math.abs(ta.staminaRegenMul - 0.06) < 1e-6);
  assert.ok(Math.abs(ta.resonanceGain - 0.06) < 1e-6);
  assert.ok(Math.abs(ta.postureBreakMul - 0.08) < 1e-6);
  assert.ok(Math.abs(ta.lifeLeech - 0.03) < 1e-6);

  // Verify every aura bonus stays within TROPHY_AURA_CAPS
  assert.ok(ta.maxHp <= TROPHY_AURA_CAPS.maxHp);
  assert.ok(ta.def <= TROPHY_AURA_CAPS.def);
  assert.ok(ta.crit <= TROPHY_AURA_CAPS.crit);
  assert.ok(ta.dmgMul <= TROPHY_AURA_CAPS.dmgMul);
  assert.ok(ta.moveMul <= TROPHY_AURA_CAPS.moveMul);
  assert.ok(ta.resonanceGain <= TROPHY_AURA_CAPS.resonanceGain);

  // Verify bonuses are wired directly into PlayerStats
  assert.equal(p.stats.maxHp, baseMaxHp + 12);
  assert.equal(p.stats.d.def, baseDef + 5);
  assert.ok(Math.abs(p.stats.d.crit - (baseCrit + 0.04)) < 1e-6);
  assert.ok(Math.abs(p.stats.d.speed - (baseSpeed + 0.05)) < 1e-6);
  assert.ok(Math.abs(p.stats.dmgMult('melee') - (baseMelee + 0.10)) < 1e-6);  // +4% melee + 6% all
  assert.ok(Math.abs(p.stats.dmgMult('ranged') - (baseRanged + 0.12)) < 1e-6); // +6% ranged + 6% all
  assert.ok(Math.abs(p.stats.dmgMult('magic') - (baseMagic + 0.11)) < 1e-6);  // +5% spell + 6% all
  assert.ok(Math.abs(p.stats.resGainMul() - 1.06) < 1e-6);
  assert.ok(Math.abs(p.stats.leechRate(0.06) - 0.03) < 1e-6);
});

test('duplicate copies of the same trophy do NOT double-stack Sanctuary Aura bonuses', () => {
  const { p } = rig();
  p.inv.slots[0] = { k: 'trophy_colossus', n: 1 };
  p.inv.slots[1] = { k: 'trophy_void', n: 1 };
  p.inv.touch();
  p.stats.recompute(p.inv);

  const singleMaxHp = p.stats.maxHp;
  const singleDmg = p.stats.dmgMult('melee');
  assert.equal(p.stats.trophyAura.count, 2);
  assert.equal(singleMaxHp, 112);

  // Add duplicate copies in separate slots AND inflated stack counts
  p.inv.slots[2] = { k: 'trophy_colossus', n: 1 };
  p.inv.slots[3] = { k: 'trophy_colossus', n: 3 };
  p.inv.slots[4] = { k: 'trophy_void', n: 1 };
  p.inv.touch();
  p.stats.recompute(p.inv);

  assert.equal(p.stats.trophyAura.count, 2, 'duplicates must not increase unique trophy count');
  assert.equal(p.stats.maxHp, singleMaxHp, 'duplicate trophy_colossus must not double-stack maxHp');
  assert.equal(p.stats.dmgMult('melee'), singleDmg, 'duplicate trophy_void must not double-stack dmgMul');
  assert.equal(computeTrophyAura(p.inv).maxHp, 12);
});

test('Sanctuary Aura bonuses affect wing glide, stamina regen, Resonance gain, life leech, and posture break', () => {
  // 1. Wing glide speed boost from trophy_regent (+5%)
  {
    const { p } = rig();
    p.inv.acc[0] = { k: 'stormplume_wings', n: 1 };
    p.inv.touch();
    p.stats.recompute(p.inv);
    const baseHoriz = p.stats.wing!.horizMul;
    const baseAscent = p.stats.wing!.ascent;

    p.inv.slots[0] = { k: 'trophy_regent', n: 1 };
    p.inv.touch();
    p.stats.recompute(p.inv);
    assert.ok(Math.abs(p.stats.wing!.horizMul / baseHoriz - 1.05) < 0.01);
    assert.ok(Math.abs(p.stats.wing!.ascent / baseAscent - 1.05) < 0.01);
  }

  // 2. Stamina/Arm regeneration from trophy_sporemother (+6%)
  {
    const base = rig();
    const aura = rig();
    aura.p.inv.slots[0] = { k: 'trophy_sporemother', n: 1 };
    aura.p.inv.touch();
    aura.p.stats.recompute(aura.p.inv);

    base.p.stats.mana = 0;
    aura.p.stats.mana = 0;
    base.p.stats.tick(2.0, base.p.inv, true);
    aura.p.stats.tick(2.0, aura.p.inv, true);
    assert.ok(Math.abs(aura.p.stats.mana / base.p.stats.mana - 1.06) < 1e-5);
  }

  // 3. Resonance gain (+6% from trophy_sovereign) & Life Leech (+3% from trophy_ignis) on melee hit
  {
    const base = rig();
    const aura = rig();
    base.p.inv.slots[0] = { k: 'cinder_sword', n: 1 };
    aura.p.inv.slots[0] = { k: 'cinder_sword', n: 1 };
    aura.p.inv.slots[1] = { k: 'trophy_sovereign', n: 1 };
    aura.p.inv.slots[2] = { k: 'trophy_ignis', n: 1 };
    aura.p.inv.touch();
    aura.p.stats.recompute(aura.p.inv);

    base.p.stats.hp = 60;
    aura.p.stats.hp = 60;
    const mBase = base.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
    const mAura = aura.sim.realms[0].mobs.spawn('gloomshade', 2.0, GROUND, 0.5)!;
    mBase.hp = mBase.maxHp = 500;
    mAura.hp = mAura.maxHp = 500;
    assert.equal(attack(base.sim, base.p, mBase.id, 1, 0), true);
    assert.equal(attack(aura.sim, aura.p, mAura.id, 1, 0), true);
    assert.ok(Math.abs(aura.p.resCharge / base.p.resCharge - 1.06) < 1e-5, 'trophy_sovereign should boost Resonance gain by 6%');
    assert.equal(base.p.stats.hp, 60, 'player without leech should not heal on hit');
    assert.ok(aura.p.stats.hp > 60, 'trophy_ignis should passively heal on landed melee hit');
  }

  // 4. Posture break bonus (+8% from trophy_glacies) against Kāla-Nāsa
  {
    const base = rig();
    const aura = rig();
    aura.p.inv.slots[0] = { k: 'trophy_glacies', n: 1 };
    aura.p.inv.touch();
    aura.p.stats.recompute(aura.p.inv);

    const stBase = startVoidBoss(base.sim, base.p, 0, GROUND, 0, 999)!;
    const stAura = startVoidBoss(aura.sim, aura.p, 0, GROUND, 0, 999)!;
    applyVoidBossPostureDamage(base.sim, stBase, 25, base.p);
    applyVoidBossPostureDamage(aura.sim, stAura, 25, aura.p);
    assert.equal(stBase.posture, 25);
    assert.ok(Math.abs(stAura.posture - 27) < 1e-6, `expected 25 * 1.08 = 27 posture damage, got ${stAura.posture}`);
  }
});
