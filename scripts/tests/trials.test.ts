// Tests for Crucible Trial & Boss Rush Gauntlet data integrity, grading,
// deterministic reward rolling, modifiers, and live Sim encounter lifecycle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tx } from '../../src/core/text';
import { B, BLOCK_BY_KEY, BLOCKS } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { MOBS } from '../../src/data/mobs';
import { RECIPES } from '../../src/data/recipes';
import {
  TRIAL_MODS,
  TRIAL_TIERS,
  type TrialGrade,
  type TrialModKey,
  type TrialTierKey,
  computeTrialGrade,
  computeTrialScore,
  rollTrialRewards,
  trialModMask,
  trialModOf,
  trialModsFromMask,
  trialTierOf,
} from '../../src/data/trials';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import {
  clearPlayerTrialMods,
  getPlayerTrialMods,
  startBossRush,
  startTrial,
  stopTrial,
  tickTrial,
  togglePlayerTrialMod,
  useTrialAltar,
} from '../../src/sim/trials';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function makePrng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

interface TestStoreHandle {
  store: RealmStore;
  blocks: Map<string, number>;
  ents: Map<string, BlockEnt>;
}

function createTestStore(floorY = 10, allowSetBlock = true): TestStoreHandle {
  const blocks = new Map<string, number>();
  const ents = new Map<string, BlockEnt>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

  const store: RealmStore = {
    onChange: null,
    getBlock: (x, y, z) => {
      const k = key(x, y, z);
      const placed = blocks.get(k);
      if (placed !== undefined) return placed;
      return y >= 0 && y <= floorY ? B.stone : 0;
    },
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => {
      if (!allowSetBlock) return false;
      blocks.set(key(x, y, z), id);
      return true;
    },
    getEnt: (x, y, z) => ents.get(key(x, y, z)) ?? null,
    setEnt: (x, y, z, kind, data) => {
      const ent: BlockEnt = { x, y, z, kind, data };
      ents.set(key(x, y, z), ent);
      return ent;
    },
    removeEnt: (x, y, z) => {
      ents.delete(key(x, y, z));
    },
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
  return { store, blocks, ents };
}

const worldRecord = (): WorldRecord => ({
  format: 2,
  id: 'trial-test',
  name: 'TrialTest',
  seed: 42,
  seedText: '42',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.2,
    tick: 1000,
    rnd: 8888,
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

function setupSim(opts?: { allowSetBlock?: boolean }) {
  const fx: Fx[] = [];
  const storeHandle = createTestStore(10, opts?.allowSetBlock ?? true);
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => storeHandle.store,
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'Delver', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(4.5, 11, 4.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.stats.mana = 100;
  p.stats.maxMana = 200;
  p.resCharge = 0;
  clearPlayerTrialMods(p.id);
  return { sim, p, realm: sim.realms[0], fx, storeHandle };
}

// ----------------------------------------------------------------------------
// 1. Catalog & Data Integrity
// ----------------------------------------------------------------------------

test('Trial catalog tiers, mobs, scrolls, materials, rares, altar block/item/recipe, and modifier bitmasks are valid', () => {
  const expectedTiers: TrialTierKey[] = ['meadow', 'hollow', 'rift', 'mythic', 'bossrush'];
  assert.deepEqual(
    TRIAL_TIERS.map((t) => t.key),
    expectedTiers,
    'TRIAL_TIERS must contain all 5 expected tiers in order',
  );

  for (let i = 0; i < expectedTiers.length; i++) {
    const tier = trialTierOf(expectedTiers[i]);
    assert.ok(tier, `trialTierOf("${expectedTiers[i]}") must exist`);
    assert.equal(tier.tierIdx, i, `tier "${tier.key}" must have tierIdx ${i}`);
    assert.ok(tier.waves.length >= 3, `tier "${tier.key}" must define at least 3 waves`);

    for (const wave of tier.waves) {
      assert.ok(wave.mobs.length >= 1, `every wave in "${tier.key}" must spawn at least one mob`);
      for (const mobKey of wave.mobs) {
        assert.ok(MOBS.has(mobKey), `unknown mob "${mobKey}" in tier "${tier.key}"`);
      }
      if (wave.eliteExtra) {
        assert.ok(MOBS.has(wave.eliteExtra), `unknown eliteExtra mob "${wave.eliteExtra}" in tier "${tier.key}"`);
      }
      if (wave.galeExtra) {
        assert.ok(MOBS.has(wave.galeExtra), `unknown galeExtra mob "${wave.galeExtra}" in tier "${tier.key}"`);
      }
    }

    assert.ok(tier.scrolls.length >= 3, `tier "${tier.key}" must define at least 3 distinct skill scrolls`);
    for (const scrollKey of tier.scrolls) {
      const def = ITEMS.get(scrollKey);
      assert.ok(def, `unknown scroll item "${scrollKey}" in tier "${tier.key}"`);
      assert.equal(def.use, 'skill_scroll', `scroll "${scrollKey}" must have use === 'skill_scroll'`);
    }

    assert.ok(tier.materials.length >= 3, `tier "${tier.key}" must define mastery materials`);
    for (const [matKey, minN, maxN] of tier.materials) {
      assert.ok(ITEMS.has(matKey), `unknown material item "${matKey}" in tier "${tier.key}"`);
      assert.ok(minN >= 1 && maxN >= minN, `invalid material range [${minN}, ${maxN}] for "${matKey}"`);
    }

    assert.ok(tier.rares.length >= 3, `tier "${tier.key}" must define rare chase items`);
    for (const rareKey of tier.rares) {
      assert.ok(ITEMS.has(rareKey), `unknown rare item "${rareKey}" in tier "${tier.key}"`);
    }
  }

  // Verify trial_altar block, item, and crafting recipe
  const altarBlock = BLOCK_BY_KEY.get('trial_altar');
  assert.ok(altarBlock, 'trial_altar must exist in BLOCKS');
  assert.ok(B.trial_altar > 0 && BLOCKS[B.trial_altar]?.key === 'trial_altar', 'B.trial_altar must resolve to trial_altar');
  assert.equal(altarBlock.use, 'trial_altar', 'trial_altar block must have use === "trial_altar"');

  const altarItem = ITEMS.get('trial_altar');
  assert.ok(altarItem, 'trial_altar must exist in ITEMS');
  assert.equal(altarItem.block, B.trial_altar, 'trial_altar item must place B.trial_altar');

  const altarRecipe = RECIPES.find((r) => r.out === 'trial_altar');
  assert.ok(altarRecipe, 'trial_altar must have a crafting recipe in RECIPES');
  assert.ok(altarRecipe.in && altarRecipe.in.length >= 2, 'trial_altar recipe must have ingredients');
  for (const [ingKey, qty] of altarRecipe.in) {
    assert.ok(ITEMS.has(ingKey), `trial_altar recipe ingredient "${ingKey}" must exist in ITEMS`);
    assert.ok(qty >= 1, `trial_altar recipe ingredient "${ingKey}" quantity must be >= 1`);
  }

  // Verify all 4 modifiers and exhaustive 0..15 bitmask round-trip
  const expectedMods: TrialModKey[] = ['glass_cannon', 'resonance_surge', 'gale_born', 'no_mercy'];
  assert.deepEqual(
    TRIAL_MODS.map((m) => m.key),
    expectedMods,
    'TRIAL_MODS must define all 4 modifiers',
  );
  for (let i = 0; i < expectedMods.length; i++) {
    const def = trialModOf(expectedMods[i]);
    assert.ok(def, `trialModOf("${expectedMods[i]}") must exist`);
    assert.equal(def.bit, 1 << i, `modifier "${def.key}" must use bit ${1 << i}`);
  }
  for (let mask = 0; mask <= 0b1111; mask++) {
    const unpacked = trialModsFromMask(mask);
    const repacked = trialModMask(unpacked);
    assert.equal(repacked, mask, `bitmask ${mask} must round-trip cleanly`);
  }
  // Duplicate keys pack idempotently
  assert.equal(trialModMask(['glass_cannon', 'glass_cannon', 'no_mercy']), 0b1001);
});

// ----------------------------------------------------------------------------
// 2. Grading & Deterministic Reward Rolling
// ----------------------------------------------------------------------------

test('computeTrialGrade produces bronze/silver/gold/mythic and requires modifiers + strong performance for mythic', () => {
  const par = 100;

  // Slow + deaths + no mods => bronze
  assert.equal(computeTrialGrade(180, par, 1, 0), 'bronze');
  assert.equal(computeTrialGrade(250, par, 0, 0), 'bronze');

  // Moderate clear or 1 death with fast clear => silver
  assert.equal(computeTrialGrade(130, par, 0, 0), 'silver');
  assert.equal(computeTrialGrade(70, par, 1, 0), 'silver');

  // Fast clean clear without modifiers caps at gold (score 100 < 135)
  const fastNoMods = computeTrialScore(60, par, 0, 0);
  assert.equal(fastNoMods.speedScore, 100);
  assert.equal(fastNoMods.modScore, 0);
  assert.equal(fastNoMods.grade, 'gold');

  // Mythic requires strong performance + active modifiers (score >= 135)
  assert.equal(computeTrialGrade(70, par, 0, 2), 'mythic');
  assert.equal(computeTrialGrade(70, par, 0, 1, ['no_mercy']), 'mythic');
  assert.equal(computeTrialGrade(70, par, 0, 1, ['glass_cannon']), 'mythic');
  // Resonance surge alone (+30) => 130 => gold, not mythic
  assert.equal(computeTrialGrade(70, par, 0, 1, ['resonance_surge']), 'gold');
  // Even with 2 modifiers, 2 deaths (-60) pulls score down out of mythic
  assert.notEqual(computeTrialGrade(70, par, 2, 2, ['glass_cannon', 'resonance_surge']), 'mythic');
});

test('rollTrialRewards guarantees Skill Scrolls, mastery materials, rare chase loot, and strictly scaling coins & XP', () => {
  const grades: TrialGrade[] = ['bronze', 'silver', 'gold', 'mythic'];
  const expectedScrolls: Record<TrialGrade, number> = { bronze: 1, silver: 1, gold: 2, mythic: 3 };

  for (const tier of TRIAL_TIERS) {
    const scrollSet = new Set(tier.scrolls);
    const matSet = new Set(tier.materials.map(([k]) => k));
    const rareSet = new Set(tier.rares);

    let prevCoins = 0;
    let prevXp = 0;

    for (const grade of grades) {
      const modCount = grade === 'mythic' ? 2 : grade === 'gold' ? 1 : 0;
      const roll = rollTrialRewards(tier.key, grade, modCount, makePrng(100 + tier.tierIdx * 17 + grades.indexOf(grade)));

      const scrolls = roll.items.filter((it) => ITEMS.get(it.k)?.use === 'skill_scroll');
      const mats = roll.items.filter((it) => matSet.has(it.k));
      const rares = roll.items.filter((it) => rareSet.has(it.k));

      assert.equal(
        scrolls.length,
        expectedScrolls[grade],
        `${tier.key}/${grade} must guarantee ${expectedScrolls[grade]} skill scroll(s)`,
      );
      for (const s of scrolls) {
        assert.ok(scrollSet.has(s.k), `scroll "${s.k}" must come from tier "${tier.key}" pool`);
      }
      assert.equal(new Set(scrolls.map((s) => s.k)).size, scrolls.length, 'rolled scrolls must be distinct');

      assert.ok(mats.length >= 2, `${tier.key}/${grade} must include mastery materials`);
      for (const m of mats) {
        assert.ok(m.n >= 1, `material "${m.k}" count must be >= 1`);
      }

      if (grade === 'gold' || grade === 'mythic' || tier.bossRush) {
        assert.ok(rares.length >= 1, `${tier.key}/${grade} must guarantee rare chase loot`);
      }
      if (grade === 'mythic') {
        assert.ok(rares.length >= 2, `${tier.key}/mythic must guarantee at least 2 rare chase items`);
      }

      // Coins & XP strictly scale across grades
      assert.ok(roll.coins > prevCoins, `${tier.key}/${grade} coins (${roll.coins}) must exceed previous (${prevCoins})`);
      assert.ok(roll.xp > prevXp, `${tier.key}/${grade} xp (${roll.xp}) must exceed previous (${prevXp})`);
      prevCoins = roll.coins;
      prevXp = roll.xp;
    }

    // Coins & XP strictly scale across modCount 0..4 at fixed grade
    let prevModCoins = 0;
    let prevModXp = 0;
    for (let mods = 0; mods <= 4; mods++) {
      const r = rollTrialRewards(tier.key, 'gold', mods, makePrng(500 + mods));
      assert.ok(r.coins > prevModCoins, `${tier.key} coins must scale strictly with modCount=${mods}`);
      assert.ok(r.xp > prevModXp, `${tier.key} xp must scale strictly with modCount=${mods}`);
      prevModCoins = r.coins;
      prevModXp = r.xp;
    }
  }

  // Coins & XP strictly scale across tiers meadow < hollow < rift < mythic < bossrush
  let prevTierCoins = 0;
  let prevTierXp = 0;
  for (const tier of TRIAL_TIERS) {
    const r = rollTrialRewards(tier.key, 'gold', 0, makePrng(999));
    assert.ok(r.coins > prevTierCoins, `tier "${tier.key}" coins must exceed previous tier`);
    assert.ok(r.xp > prevTierXp, `tier "${tier.key}" xp must exceed previous tier`);
    prevTierCoins = r.coins;
    prevTierXp = r.xp;
  }
});

// ----------------------------------------------------------------------------
// 3. Live Simulation Lifecycle: Start, Double-Start Guard, and stopTrial
// ----------------------------------------------------------------------------

test('useTrialAltar starts Meadow Wave 1, emits trl activation, guards double-start, and stopTrial cleans up', () => {
  const { sim, p, realm, fx } = setupSim();
  const meadow = trialTierOf('meadow')!;

  assert.equal(useTrialAltar(sim, p, 4, 11, 4), true);
  const st = (sim as Sim & { trial?: ReturnType<typeof startTrial> }).trial!;
  assert.ok(st && st.active, 'useTrialAltar must create an active trial');
  assert.equal(st.tier, 'meadow');
  assert.equal(st.wave, 1);
  assert.equal(st.totalWaves, meadow.waves.length);
  assert.equal(st.waveMobIds.length, meadow.waves[0].mobs.length, 'Wave 1 must spawn all Meadow Wave 1 mobs');

  for (const id of st.waveMobIds) {
    const m = realm.mobs.byId(id);
    assert.ok(m, `spawned trial mob #${id} must exist in realm`);
    assert.equal(m.event, true, 'trial mobs must be flagged as event mobs');
  }

  assert.ok(
    fx.some((e) => e[0] === 'trl' && e[1] === 2 && e[2] === 0 && e[3] === 1 && e[4] === 3),
    'starting a trial must emit ["trl", 2, tierIdx, wave, totalWaves, ...]',
  );

  // Overlapping double-start is blocked with toast:trial_busy
  fx.length = 0;
  const waveIdsBefore = st.waveMobIds.slice();
  assert.equal(useTrialAltar(sim, p, 4, 11, 4), true);
  assert.deepEqual(st.waveMobIds, waveIdsBefore, 'overlapping altar use must not restart the active trial');
  assert.ok(
    fx.some((e) => e[0] === 't' && e[1] === tx('toast:trial_busy')),
    'overlapping altar use must emit toast:trial_busy',
  );

  // stopTrial removes all spawned trial mobs and emits ["trl", 0, ...]
  fx.length = 0;
  const stopped = stopTrial(sim, st);
  assert.equal(stopped, null);
  assert.equal(st.active, false);
  assert.equal((sim as Sim & { trial?: unknown }).trial, null);
  for (const id of waveIdsBefore) {
    assert.equal(realm.mobs.byId(id), null, `stopTrial must remove mob #${id}`);
  }
  assert.ok(
    fx.some((e) => e[0] === 'trl' && e[1] === 0),
    'stopTrial must emit ["trl", 0, ...] to hide the gate',
  );
});

// ----------------------------------------------------------------------------
// 4. Active Combat Modifiers in Live Simulation
// ----------------------------------------------------------------------------

test('Combat modifiers measurably alter spawned mob stats, pack composition, and player regen/buffs in tickTrial', () => {
  const meadow = trialTierOf('meadow')!;
  const basePackLen = meadow.waves[0].mobs.length;

  // Baseline (0 mods)
  const baseRun = setupSim();
  const baseSt = startTrial(baseRun.sim, baseRun.p, 4, 11, 4, 'meadow', [])!;
  const baseMob0 = baseRun.realm.mobs.byId(baseSt.waveMobIds[0])!;
  const baseHp = baseMob0.maxHp;
  const baseDmgMul = baseMob0.dmgMul;

  // glass_cannon: lower maxHp (~0.65x), higher dmgMul (~1.65x)
  const gcRun = setupSim();
  const gcSt = startTrial(gcRun.sim, gcRun.p, 4, 11, 4, 'meadow', ['glass_cannon'])!;
  const gcMob0 = gcRun.realm.mobs.byId(gcSt.waveMobIds[0])!;
  assert.ok(gcMob0.maxHp < baseHp * 0.75, `glass_cannon must cut mob maxHp (got ${gcMob0.maxHp} vs base ${baseHp})`);
  assert.ok(gcMob0.dmgMul > baseDmgMul * 1.5, `glass_cannon must boost mob dmgMul (got ${gcMob0.dmgMul} vs base ${baseDmgMul})`);

  // no_mercy: higher maxHp (~1.45x), higher dmgMul (~1.3x), and strips hearth/fed/dawn comfort buffs
  const nmRun = setupSim();
  nmRun.p.stats.buffs.set('hearth', 30);
  nmRun.p.stats.buffs.set('fed', 30);
  nmRun.p.stats.buffs.set('dawn', 30);
  const nmSt = startTrial(nmRun.sim, nmRun.p, 4, 11, 4, 'meadow', ['no_mercy'])!;
  const nmMob0 = nmRun.realm.mobs.byId(nmSt.waveMobIds[0])!;
  assert.ok(nmMob0.maxHp > baseHp * 1.35, `no_mercy must increase mob maxHp (got ${nmMob0.maxHp} vs base ${baseHp})`);
  assert.ok(nmMob0.dmgMul > baseDmgMul * 1.2, `no_mercy must increase mob dmgMul (got ${nmMob0.dmgMul} vs base ${baseDmgMul})`);
  tickTrial(nmRun.sim, nmSt, 0.2);
  assert.equal(nmRun.p.stats.buffs.has('hearth'), false, 'no_mercy must strip hearth buff');
  assert.equal(nmRun.p.stats.buffs.has('fed'), false, 'no_mercy must strip fed buff');
  assert.equal(nmRun.p.stats.buffs.has('dawn'), false, 'no_mercy must strip dawn buff');

  // resonance_surge: spawns eliteExtra mob and regenerates player resonance & mana during tickTrial
  const rsRun = setupSim();
  rsRun.p.resCharge = 0;
  rsRun.p.stats.mana = 50;
  rsRun.p.stats.maxMana = 200;
  const rsSt = startTrial(rsRun.sim, rsRun.p, 4, 11, 4, 'meadow', ['resonance_surge'])!;
  assert.equal(rsSt.waveMobIds.length, basePackLen + 1, 'resonance_surge must append eliteExtra mob');
  tickTrial(rsRun.sim, rsSt, 0.6);
  assert.ok(rsRun.p.resCharge > 0, `resonance_surge must build player resonance (got ${rsRun.p.resCharge})`);
  assert.ok(rsRun.p.stats.mana > 50, `resonance_surge must regenerate player mana (got ${rsRun.p.stats.mana})`);
  assert.ok(rsRun.fx.some((e) => e[0] === 'res'), 'resonance_surge must emit resonance update fx');

  // gale_born: spawns galeExtra mob and triggers swift updraft pulse after 5.5s
  const gbRun = setupSim();
  const gbSt = startTrial(gbRun.sim, gbRun.p, 4, 11, 4, 'meadow', ['gale_born'])!;
  assert.equal(gbSt.waveMobIds.length, basePackLen + 1, 'gale_born must append galeExtra mob');
  for (let i = 0; i < 12; i++) tickTrial(gbRun.sim, gbSt, 0.5);
  assert.ok((gbRun.p.stats.buffs.get('swift') ?? 0) > 0, 'gale_born must grant swift updraft buff');

  // Player modifier toggle helper round-trips and emits feedback
  const modRun = setupSim();
  assert.equal(togglePlayerTrialMod(modRun.sim, modRun.p, 'glass_cannon'), true);
  assert.deepEqual(getPlayerTrialMods(modRun.p.id), ['glass_cannon']);
  assert.equal(togglePlayerTrialMod(modRun.sim, modRun.p, 'glass_cannon'), false);
  assert.deepEqual(getPlayerTrialMods(modRun.p.id), []);
});

// ----------------------------------------------------------------------------
// 5. Full Wave Clear, Flags, Coins/XP, Reward Chest & Obstructed Drops Fallback
// ----------------------------------------------------------------------------

test('Clearing all waves advances waves, sets trial flag, awards coins/XP, and spawns reward chest with Skill Scroll', () => {
  const { sim, p, realm, fx, storeHandle } = setupSim();
  const coinsBefore = p.inv.coins;
  const xpBefore = p.stats.xp;
  const levelBefore = p.stats.level;

  let st = startTrial(sim, p, 4, 11, 4, 'meadow', ['glass_cannon', 'resonance_surge']);
  assert.ok(st);

  for (let wave = 1; wave <= 3; wave++) {
    assert.equal(st!.wave, wave);
    assert.ok(st!.waveMobIds.length > 0, `Wave ${wave} must have spawned mobs`);

    // Defeat every mob in the current wave
    for (const id of st!.waveMobIds.slice()) {
      const m = realm.mobs.byId(id);
      if (m) realm.mobs.remove(m, 0);
    }

    if (wave < 3) {
      fx.length = 0;
      // First tick triggers waveDelay; subsequent ticks cross 1.8s delay and spawn next wave
      for (let step = 0; step < 6 && st && st.wave === wave; step++) {
        st = tickTrial(sim, st, 0.5);
      }
      assert.ok(st && st.active, `trial must stay active after clearing Wave ${wave}`);
      assert.equal(st!.wave, wave + 1, `trial must advance to Wave ${wave + 1}`);
      assert.ok(
        fx.some((e) => e[0] === 'trl' && e[1] === 2 && e[3] === wave + 1),
        `advancing to Wave ${wave + 1} must emit ["trl", 2, ..., ${wave + 1}, ...]`,
      );
    } else {
      fx.length = 0;
      st = tickTrial(sim, st, 0.25);
      assert.equal(st, null, 'clearing final wave must conclude trial and return null');
    }
  }

  assert.ok(fx.some((e) => e[0] === 'trl' && e[1] === 3), 'completing trial must emit ["trl", 3, ...] victory fx');
  assert.equal(sim.flags.has('trial:meadow'), true, 'completing Meadow trial must set flag "trial:meadow"');
  assert.ok(
    [...sim.flags].some((f) => f.startsWith('trial_grade:meadow:')),
    'completing Meadow trial must record a trial_grade flag',
  );
  assert.ok(p.inv.coins > coinsBefore, `player must receive coins (before=${coinsBefore}, after=${p.inv.coins})`);
  assert.ok(
    p.stats.xp > xpBefore || p.stats.level > levelBefore,
    'player must receive XP on trial completion',
  );

  // Reward chest placed adjacent to altar with guaranteed Skill Scroll inside
  const chestEnts = [...storeHandle.ents.values()].filter((e) => e.kind === 'chest');
  assert.equal(chestEnts.length, 1, 'completing trial must spawn a reward chest block entity');
  const slots = (chestEnts[0].data as { s: ({ k: string; n: number } | null)[] }).s;
  const chestItems = slots.filter((it): it is { k: string; n: number } => it !== null);
  assert.ok(
    chestItems.some((it) => ITEMS.get(it.k)?.use === 'skill_scroll'),
    'reward chest must contain at least one guaranteed Skill Scroll',
  );

  // Also verify obstructed fallback scatters drops containing a guaranteed Skill Scroll
  const obstructed = setupSim({ allowSetBlock: false });
  let ost = startTrial(obstructed.sim, obstructed.p, 4, 11, 4, 'meadow', [])!;
  ost.wave = ost.totalWaves;
  for (const id of ost.waveMobIds.slice()) {
    const m = obstructed.realm.mobs.byId(id);
    if (m) obstructed.realm.mobs.remove(m, 0);
  }
  assert.equal(tickTrial(obstructed.sim, ost, 0.25), null);
  const droppedScrolls = obstructed.realm.drops.list.filter(
    (d) => d.active && ITEMS.get(d.it.k)?.use === 'skill_scroll',
  );
  assert.ok(droppedScrolls.length >= 1, 'obstructed fallback must scatter drops with a guaranteed Skill Scroll');
});

// ----------------------------------------------------------------------------
// 6. Boss Rush Sequential Gauntlet
// ----------------------------------------------------------------------------

test('startBossRush spawns sequential bosses anchored at arena altar and advances cleanly on each boss defeat', () => {
  const { sim, p, realm, fx } = setupSim();
  const expectedBosses = ['b_colossus', 'b_maw', 'b_warden', 'b_sporemother'];

  let st = startBossRush(sim, p, 4, 11, 4, []);
  assert.ok(st && st.active && st.bossRush, 'startBossRush must launch an active Boss Rush trial');
  assert.equal(st.tier, 'bossrush');
  assert.equal(st.totalWaves, expectedBosses.length);

  for (let i = 0; i < expectedBosses.length; i++) {
    assert.equal(st!.wave, i + 1);
    const bossId = st!.waveMobIds[0];
    const boss = realm.mobs.byId(bossId);
    assert.ok(boss, `Wave ${i + 1} boss must be spawned in realm`);
    assert.equal(boss.def.key, expectedBosses[i], `Wave ${i + 1} must spawn "${expectedBosses[i]}"`);
    assert.ok(boss.boss, `Wave ${i + 1} "${expectedBosses[i]}" must have boss state`);
    assert.deepEqual(boss.boss.altar, [4.5, 12, 4.5], 'Boss Rush boss altar must be anchored at the arena');
    assert.equal(boss.boss.init, true);
    assert.equal(boss.boss.parts.has(p.id), true, 'arena participant must be registered on boss.parts');

    // Defeat current boss
    realm.mobs.remove(boss, 0);

    if (i < expectedBosses.length - 1) {
      fx.length = 0;
      for (let step = 0; step < 6 && st && st.wave === i + 1; step++) {
        st = tickTrial(sim, st, 0.5);
      }
      assert.ok(st && st.active, `Boss Rush must advance cleanly after defeating ${expectedBosses[i]}`);
      assert.equal(st!.wave, i + 2);
      assert.ok(
        fx.some((e) => e[0] === 'trl' && e[1] === 2 && e[2] === 4 && e[3] === i + 2),
        `Boss Rush wave ${i + 2} must emit activation trl fx`,
      );
    } else {
      fx.length = 0;
      st = tickTrial(sim, st, 0.25);
      assert.equal(st, null, 'defeating final Boss Rush boss must complete trial');
    }
  }

  assert.ok(fx.some((e) => e[0] === 'trl' && e[1] === 3 && e[2] === 4), 'Boss Rush victory must emit ["trl", 3, 4, ...]');
  assert.equal(sim.flags.has('trial:bossrush'), true, 'Boss Rush victory must set flag "trial:bossrush"');
});
