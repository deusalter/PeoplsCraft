// 4-Act Awakening Progression & Guide tests: 20 curated milestones across 4 Acts,
// deterministic checks, rewards, permanent bonuses, celebration FX, save persistence, and edge cases.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTIVE_SKILLS } from '../../src/data/activeSkills';
import {
  AWAKENING_ACTS,
  AWAKENING_MILESTONES,
  awakeningActOf,
  awakeningMilestoneOf,
  milestonesInAct,
} from '../../src/data/awakening';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import type { S2C } from '../../src/net/protocol';
import { learnActiveSkill } from '../../src/sim/activeSkills';
import {
  AWAKENING_SPINE,
  awakeningBonusesOf,
  exportAwakening,
  getAwakeningState,
  importAwakening,
  nextMilestoneFor,
  recordSynergyProc,
  tickAwakening,
} from '../../src/sim/awakening';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Scope, type Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { startStarfall } from '../../src/sim/starfall';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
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
  id: 'awk',
  name: 'AwakeningTest',
  seed: 42,
  seedText: '42',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 60,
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
  store: Flat;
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
  const p = sim.join('hero', 'Hero', null, true);
  p.loading = false;
  p.arriving = -1;
  p.body.teleport(0.5, GROUND, 0.5);
  p.stats.recompute(p.inv);
  return { sim, store, p, ev, sent };
}

test('4-Act Awakening catalog has 20 unique machine-keyed milestones (5 per Act) and valid reward items', () => {
  assert.equal(AWAKENING_ACTS.length, 4);
  assert.equal(AWAKENING_MILESTONES.length, 20);
  assert.equal(AWAKENING_SPINE.length, 20);

  const tokenRe = /^[a-z_][a-z0-9_]*$/;
  const seen = new Set<string>();

  for (let act = 1; act <= 4; act++) {
    const a = awakeningActOf(act as 1 | 2 | 3 | 4);
    assert.equal(a.act, act);
    assert.equal(a.milestoneKeys.length, 5);
    assert.equal(milestonesInAct(act as 1 | 2 | 3 | 4).length, 5);
    assert.match(a.key, tokenRe);
  }

  AWAKENING_MILESTONES.forEach((m, idx) => {
    assert.ok(!seen.has(m.key), `duplicate milestone key ${m.key}`);
    seen.add(m.key);
    assert.match(m.key, tokenRe, `milestone key must be pure machine token: ${m.key}`);
    assert.equal(m.order, idx + 1);
    assert.equal(m.act, Math.floor(idx / 5) + 1);
    assert.ok(m.reward.xp > 0);
    assert.ok(m.reward.coins >= 0);
    assert.equal(awakeningMilestoneOf(m.key), m);
    if (m.reward.items) {
      for (const [itemKey, count] of m.reward.items) {
        assert.ok(ITEMS.has(itemKey), `reward item missing from ITEMS: ${itemKey}`);
        assert.ok(count >= 1);
      }
    }
  });
  assert.equal(awakeningMilestoneOf('nonexistent'), undefined);
});

test('Act I milestones grant leaf_glider, scroll_gale_vault (when unlearned), ash_hound_whistle, +10 HP, and advance to Act II', () => {
  const { sim, p, ev } = rig();
  assert.deepEqual(getAwakeningState(p), { completed: [], reactions: 0, intros: 0, act: 1 });
  assert.equal(nextMilestoneFor(sim, p)?.key, 'act1_hearth');
  assert.deepEqual(tickAwakening(sim, p), []);

  // 1. act1_hearth via crafting workbench
  sim.addFlag('craft:workbench');
  assert.deepEqual(tickAwakening(sim, p), ['act1_hearth']);
  assert.equal(p.inv.count('leaf_glider'), 1);
  assert.ok(ev.some(([, e]) => e[0] === 'p' && e[1] === BURST.puff));
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'quest'));
  // Idempotent on repeat tick
  assert.deepEqual(tickAwakening(sim, p), []);
  assert.equal(p.inv.count('leaf_glider'), 1);

  // 2. act1_first_scroll
  assert.equal(nextMilestoneFor(sim, p)?.key, 'act1_first_scroll');
  assert.equal(learnActiveSkill(sim, p, 'scroll_root_snare').ok, true);
  assert.deepEqual(tickAwakening(sim, p), ['act1_first_scroll']);
  assert.equal(p.inv.coins, 40);

  // 3. act1_hero_weapon gives scroll_gale_vault when gale_vault not yet learned
  p.inv.add({ k: 'thorn_fangs', n: 1 });
  assert.deepEqual(tickAwakening(sim, p), ['act1_hero_weapon']);
  assert.equal(p.inv.count('scroll_gale_vault'), 1);

  // 4. act1_vanahar -> +10 max HP bonus
  sim.addFlag('boss:1');
  assert.deepEqual(tickAwakening(sim, p), ['act1_vanahar']);
  assert.equal(awakeningBonusesOf(p).hp, 10);

  // 5. act1_maruhar -> ash_hound_whistle + Act II unlock
  ev.length = 0;
  sim.addFlag('boss:2');
  assert.deepEqual(tickAwakening(sim, p), ['act1_maruhar']);
  assert.equal(p.inv.count('ash_hound_whistle'), 1);
  assert.equal(getAwakeningState(p).act, 2);
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'levelup'));
  assert.equal(nextMilestoneFor(sim, p)?.key, 'act2_the_turn');
});

test('act1_hearth also triggers on first foe kill and act1_hero_weapon skips scroll_gale_vault if already learned', () => {
  const { sim, p } = rig();
  sim.shared.kills = { thornling: 1 };
  assert.deepEqual(tickAwakening(sim, p), ['act1_hearth']);

  // Learn gale_vault before obtaining a hero weapon
  assert.equal(learnActiveSkill(sim, p, 'scroll_gale_vault').ok, true);
  p.inv.add({ k: 'ashen_katana', n: 1 });
  const done = tickAwakening(sim, p);
  assert.deepEqual(done, ['act1_first_scroll', 'act1_hero_weapon']);
  assert.equal(p.inv.count('scroll_gale_vault'), 0);
});

test('Act II, Act III, and Act IV complete full 20-milestone spine with exact cumulative bonuses', () => {
  const { sim, p } = rig();

  // Complete Act I quickly
  sim.addFlag('place:hearth_brazier');
  assert.equal(learnActiveSkill(sim, p, ACTIVE_SKILLS[0].scrollKey).ok, true);
  p.inv.add({ k: 'thorn_fangs', n: 1 });
  sim.addFlag('boss:1');
  sim.addFlag('boss:2');
  assert.equal(tickAwakening(sim, p).length, 5);
  assert.equal(getAwakeningState(p).act, 2);

  // Act II
  sim.addFlag('boss:3'); // act2_the_turn (+5% dmg)
  sim.addFlag('dim:1'); // act2_hollow_gate (4x zipline_post)
  p.inv.acc[0] = { k: 'wisp_lantern_echo', n: 1 }; // act2_echo_bond (+90 coins)
  for (let i = 1; i < 5; i++) {
    assert.equal(learnActiveSkill(sim, p, ACTIVE_SKILLS[i].scrollKey).ok, true); // act2_skill_arsenal (+15% concertoRate)
  }
  sim.addFlag('boss:4'); // act2_guhamat (+15 HP)

  const act2Done = tickAwakening(sim, p);
  assert.deepEqual(act2Done, [
    'act2_the_turn',
    'act2_hollow_gate',
    'act2_echo_bond',
    'act2_skill_arsenal',
    'act2_guhamat',
  ]);
  assert.equal(p.inv.count('zipline_post'), 4);
  assert.equal(p.inv.coins, 40 + 90);
  assert.equal(getAwakeningState(p).act, 3);
  assert.deepEqual(awakeningBonusesOf(p), {
    hp: 25,
    dmg: 0.05,
    resRate: 0,
    concertoRate: 0.15,
    crit: 0,
    atkSpeed: 0,
  });

  // Act III — partial armor & partial boss kill must NOT trigger prematurely
  p.inv.armor = [{ k: 'skydancer_0', n: 1 }, { k: 'skydancer_1', n: 1 }, null];
  p.stats.recompute(p.inv);
  sim.addFlag('boss:5');
  recordSynergyProc(p, 'reaction');
  recordSynergyProc(p, 'intro');
  assert.deepEqual(tickAwakening(sim, p), []);

  // Now fulfill all 5 Act III milestones
  sim.addFlag('dim:2'); // act3_islands (cloud_strider_bridle)
  p.inv.armor[2] = { k: 'skydancer_2', n: 1 };
  p.stats.recompute(p.inv); // act3_playstyle_armor (+15% resRate)
  recordSynergyProc(p, 'reaction'); // 3rd synergy proc -> act3_synergy_master (+150 coins)
  sim.addFlag('boss:6'); // act3_jimut_ratan (+8% dmg)
  p.inv.add({ k: 'star_shard', n: 1 }); // act3_starfall (astral_hoverboard)

  const act3Done = tickAwakening(sim, p);
  assert.deepEqual(act3Done, [
    'act3_islands',
    'act3_playstyle_armor',
    'act3_synergy_master',
    'act3_jimut_ratan',
    'act3_starfall',
  ]);
  assert.equal(p.inv.count('cloud_strider_bridle'), 1);
  assert.equal(p.inv.count('astral_hoverboard'), 1);
  assert.equal(p.inv.coins, 40 + 90 + 150);
  assert.equal(getAwakeningState(p).act, 4);

  // Act IV — partial boss:7 alone does not complete act4_kuranga_nihan
  sim.addFlag('boss:7');
  assert.deepEqual(tickAwakening(sim, p), []);

  sim.addFlag('boss:8'); // act4_kuranga_nihan (+25 HP)
  for (let i = 5; i < 12; i++) {
    assert.equal(learnActiveSkill(sim, p, ACTIVE_SKILLS[i].scrollKey).ok, true); // act4_grand_arsenal (+10% dmg)
  }
  sim.addFlag('domain:moonsword'); // act4_cleft_moon (+10% crit, +10% resRate)
  sim.addFlag('domain:tempest'); // act4_tempest_eye (+10% atkSpeed)
  sim.addFlag('domain:solar'); // act4_solar_crucible (+40 HP, +12% dmg)

  const act4Done = tickAwakening(sim, p);
  assert.deepEqual(act4Done, [
    'act4_kuranga_nihan',
    'act4_grand_arsenal',
    'act4_cleft_moon',
    'act4_tempest_eye',
    'act4_solar_crucible',
  ]);
  assert.equal(getAwakeningState(p).completed.length, 20);
  assert.equal(nextMilestoneFor(sim, p), null);

  assert.deepEqual(awakeningBonusesOf(p), {
    hp: 90,
    dmg: 0.35,
    resRate: 0.25,
    concertoRate: 0.15,
    crit: 0.1,
    atkSpeed: 0.1,
  });
});

test('act3_starfall also triggers when surviving an active Starfall Meteorite crash', () => {
  const { sim, p } = rig();
  sim.starfall = startStarfall(sim, 0, 60);
  assert.deepEqual(tickAwakening(sim, p), []);
  sim.starfall.meteorDropped = true;
  assert.deepEqual(tickAwakening(sim, p), ['act3_starfall']);
  assert.equal(p.inv.count('astral_hoverboard'), 1);
});

test('exportAwakening / importAwakening round-trip, sanitize invalid data, and mail overflow items when pack is full', () => {
  const { sim, p } = rig();
  sim.addFlag('craft:workbench');
  sim.addFlag('boss:1');
  recordSynergyProc(p, 'reaction');
  recordSynergyProc(p, 'intro');
  tickAwakening(sim, p);

  const saved = exportAwakening(p);
  assert.deepEqual(saved, {
    completed: ['act1_hearth', 'act1_vanahar'],
    reactions: 1,
    intros: 1,
    act: 1,
  });

  // Restore into a fresh player with corrupt/duplicate entries mixed in
  const { sim: sim2, p: p2 } = rig();
  importAwakening(p2, {
    completed: ['act1_hearth', 'act1_hearth', 'bogus_key', 'act2_the_turn'],
    reactions: 2.9,
    intros: -4,
    act: 1,
  });
  assert.deepEqual(getAwakeningState(p2), {
    completed: ['act1_hearth', 'act2_the_turn'],
    reactions: 2,
    intros: 0,
    act: 2,
  });

  // Full inventory routes reward item safely into player mail
  for (let i = 0; i < p2.inv.slots.length; i++) {
    p2.inv.slots[i] = { k: 'cobble', n: 99 };
  }
  sim2.addFlag('boss:2');
  assert.deepEqual(tickAwakening(sim2, p2), ['act1_maruhar']);
  assert.ok(p2.mail.some((it) => it.k === 'ash_hound_whistle' && it.n === 1));

  // Offline/parked players do not trigger awakening ticks
  p2.online = false;
  sim2.addFlag('boss:4');
  assert.deepEqual(tickAwakening(sim2, p2), []);
});
