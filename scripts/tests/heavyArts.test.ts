// Per-weapon Signature Heavy Attacks (RMB) simulation tests: all 10 new hero weapons, 12 iconic weapon arts,
// 3 style fallbacks, cooldown/mana/resonance guardrails, collision safety, and deterministic delayed-effect ticking.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import {
  HEAVY_ARTS,
  type HeavyArtKind,
  NEW_HERO_WEAPON_SPECS,
  heavyArtForItem,
} from '../../src/data/heavyArts';
import { ITEMS } from '../../src/data/items';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../../src/data/states';
import type { S2C } from '../../src/net/protocol';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Scope, type Sink } from '../../src/sim/fx';
import {
  clearHeavyArts,
  heavyCdOf,
  pendingHeavyCount,
  setHeavyCd,
  tickHeavyArts,
  tickHeavyCooldown,
  triggerHeavyArt,
} from '../../src/sim/heavyArts';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0); }
  ready(): boolean { return true; }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.ents.get(`${x},${y},${z}`) ?? null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { const e = { x, y, z, kind, data }; this.ents.set(`${x},${y},${z}`, e); return e; }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}

const worldRecord = (): WorldRecord => ({
  format: 2, id: 'ha', name: 'HeavyArtsTest', seed: 77, seedText: '77', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.25, tick: 100, rnd: 98765, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

interface Rig {
  sim: Sim;
  store: Flat;
  p: SimPlayer;
  ev: [Scope, Fx][];
  sent: [number, S2C][];
}

function rig(): Rig {
  const store = new Flat(), ev: [Scope, Fx][] = [], sent: [number, S2C][] = [];
  const sink: Sink = { emit: (to, e) => { ev.push([to, e]); }, send: (slot, m) => { sent.push([slot, m]); }, broadcast: () => {} };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 4, solo: true, manual: true },
    { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} },
  );
  const p = sim.join('hero', 'Hero', null, true);
  p.loading = false; p.arriving = -1;
  p.body.teleport(0.5, GROUND, 0.5);
  p.stats.recompute(p.inv);
  p.stats.mana = p.stats.maxMana = 120;
  p.stats.hp = p.stats.maxHp = 150;
  return { sim, store, p, ev, sent };
}

/** Place any weapon key (existing or new hero weapon) into slot 0 without triggering unknown-item recompute before coordinator wires items.ts. */
const hold = (p: SimPlayer, k: string): void => {
  p.inv.slots[0] = { k, n: 1 };
  p.inv.sel = 0;
  p.inv.touch();
  if (ITEMS.has(k)) p.stats.recompute(p.inv);
  p.stats.mana = Math.max(p.stats.mana, 120);
};

test('heavyArtForItem maps all 10 new hero weapons, 12 iconic arts, and 3 clean style fallbacks', () => {
  assert.equal(NEW_HERO_WEAPON_SPECS.length, 10, 'must export exactly 10 new hero weapon specs');
  const families = new Set(NEW_HERO_WEAPON_SPECS.map((s) => s.family));
  assert.equal(families.size, 6, '10 new hero weapons should span 6 distinct new weapon families');

  const expectedPairs: [string, HeavyArtKind][] = [
    ['ashen_katana', 'ember_draw'],
    ['veil_odachi', 'dim_sheath'],
    ['hollow_scythe', 'spore_throw'],
    ['seam_reaper', 'soul_guillotine'],
    ['thorn_fangs', 'vine_vault'],
    ['eclipse_fangs', 'mirror_ambush'],
    ['spore_grimoire', 'bloom_ring'],
    ['astral_codex', 'constellation'],
    ['prism_raillance', 'prism_rail'],
    ['solstice_lance', 'meteor_joust'],
    ['eclipse_cleaver', 'crescent_sunder'],
    ['world_breaker', 'tectonic_shatter'],
    ['woodland_cleaver', 'briar_eruption'],
    ['solstice_halberd', 'solar_whirl'],
    ['void_harpoon', 'abyssal_reel'],
    ['ember_flail', 'cinder_cluster'],
    ['sky_weaver_bow', 'arrow_rain'],
    ['lunar_longbow', 'arrow_rain'],
    ['comet_bow', 'comet_barrage'],
    ['starfall_blade', 'comet_barrage'],
    ['gale_greatbow', 'tailwind_jump'],
    ['prism_crossbow', 'tailwind_jump'],
    ['nova_conduit', 'nova_collapse'],
    ['halo_scepter', 'nova_collapse'],
    ['sovereign_lash', 'pack_execute'],
    ['prism_totem', 'pack_execute'],
    ['splitter_glaive', 'shrapnel_spiral'],
    ['sand_chakram', 'shrapnel_spiral'],
    ['glacial_halberd', 'soul_guillotine'],
    ['crucible_maul', 'tectonic_shatter'],
    ['vajra_stormspear', 'meteor_joust'],
    ['seraph_prismbow', 'arrow_rain'],
    ['abyssal_twinblades', 'mirror_ambush'],
    ['arbiter_greatsword', 'crescent_sunder'],
  ];

  for (const [itemKey, kind] of expectedPairs) {
    const def = heavyArtForItem(itemKey);
    assert.equal(def.kind, kind, `${itemKey} should map to ${kind}`);
    assert.ok(def.cd > 0 && def.mana > 0 && def.dmgMul > 0 && def.range > 0);
    assert.ok(def.resGain >= 8 && def.resGain <= 14, `${kind} resGain should be in 8..14`);
  }

  // Clean style fallbacks for generic items
  assert.equal(heavyArtForItem('iron_sword', 'melee').kind, 'guard_lunge');
  assert.equal(heavyArtForItem('iron_bow', 'ranged').kind, 'pierce_shot');
  assert.equal(heavyArtForItem('iron_staff', 'magic').kind, 'arcane_pulse');
  assert.equal(heavyArtForItem('iron_totem', 'summon').kind, 'arcane_pulse');
  assert.equal(Object.keys(HEAVY_ARTS).length, 25);
});

test('guardrails: dead, no weapon, cooldown, mana, creative bypass, resonance gain, and VFX emission', () => {
  const { sim, p, ev } = rig();

  // Empty hand
  assert.deepEqual(triggerHeavyArt(sim, p, 1, 0, 0), { ok: false, reason: 'no_weapon' });

  // Non-weapon item
  p.inv.slots[0] = { k: 'apple', n: 2 };
  p.inv.sel = 0;
  assert.deepEqual(triggerHeavyArt(sim, p, 1, 0, 0), { ok: false, reason: 'no_weapon' });

  // Dead player
  hold(p, 'ashen_katana');
  p.stats.dead = true;
  assert.deepEqual(triggerHeavyArt(sim, p, 1, 0, 0), { ok: false, reason: 'dead' });
  p.stats.dead = false;

  // Insufficient mana
  p.stats.mana = 2;
  const lowMana = triggerHeavyArt(sim, p, 1, 0, 0);
  assert.equal(lowMana.ok, false);
  assert.equal(lowMana.reason, 'mana');

  // Creative mode bypasses mana cost
  p.modes.creative = true;
  p.resCharge = 0;
  ev.length = 0;
  const okCreative = triggerHeavyArt(sim, p, 1, 0, 0);
  assert.equal(okCreative.ok, true);
  assert.equal(okCreative.kind, 'ember_draw');
  assert.equal(p.stats.mana, 2, 'creative mode must not spend mana');
  assert.ok(p.resCharge >= 8 && p.resCharge <= 14, 'must add 8..14 Resonance charge');
  assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'hart' && (e as unknown[])[1] === 'ember_draw'), 'must emit hart VFX tuple');
  assert.ok(ev.some(([, e]) => e[0] === 's'), 'must emit sound');

  // Cooldown refusal & decay
  const onCd = triggerHeavyArt(sim, p, 1, 0, 0);
  assert.equal(onCd.ok, false);
  assert.equal(onCd.reason, 'cooldown');
  assert.ok((onCd.cd ?? 0) > 0);
  tickHeavyCooldown(p, 2.0);
  assert.ok(heavyCdOf(p) > 0 && heavyCdOf(p) < HEAVY_ARTS.ember_draw.cd);
  tickHeavyArts(sim, 3.0);
  assert.equal(heavyCdOf(p), 0);
  clearHeavyArts(sim);
});

test('ember_draw (ashen_katana) and dim_sheath (veil_odachi): iai dash, wall clamp, burn, 0.35s flash-cut, and 3 delayed rifts', () => {
  // 1. ember_draw
  {
    const { sim, store, p, sent } = rig();
    const realm = sim.realms[0];
    hold(p, 'ashen_katana');
    // Put a solid wall at x=6 to verify block-collision clamping on dash
    store.setBlock(6, GROUND, 0, B.stone);
    store.setBlock(6, GROUND + 1, 0, B.stone);
    const mob = realm.mobs.spawn('bog_lurker', 3.5, GROUND, 0.5)!;
    mob.hp = mob.maxHp = 1500;
    const hp0 = mob.hp;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'ember_draw');
    assert.ok(p.body.x > 4.0 && p.body.x < 6.0, `dash must stop cleanly before wall at x=6, got x=${p.body.x}`);
    assert.ok(sent.some(([, m]) => m.t === 'tp'));
    assert.ok(mob.hp < hp0, 'dash slash should damage passed hostile');
    assert.ok((mob.st & MS_BURN) !== 0, 'ember_draw should ignite passed hostile');
    assert.equal(pendingHeavyCount(sim), 1);

    const hpAfterDash = mob.hp;
    tickHeavyArts(sim, 0.2);
    assert.equal(mob.hp, hpAfterDash, 'flash-cut should not fire before 0.35s');
    tickHeavyArts(sim, 0.2);
    assert.equal(pendingHeavyCount(sim), 0);
    assert.ok(mob.hp < hpAfterDash, '0.35s delayed flash-cut should deal follow-up damage');
  }

  // 2. dim_sheath
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'veil_odachi');
    const mob = realm.mobs.spawn('gloomshade', 5.5, GROUND, 2.2)!;
    mob.hp = mob.maxHp = 2000;
    const z0 = mob.z;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'dim_sheath');
    assert.ok(p.body.x >= 9.0, `9-block dimensional dash expected, got x=${p.body.x}`);
    assert.equal(pendingHeavyCount(sim), 1);

    const hpBeforeRift = mob.hp;
    tickHeavyArts(sim, 0.3);
    assert.equal(mob.hp, hpBeforeRift, 'rifts should wait 0.45s');
    tickHeavyArts(sim, 0.2);
    assert.equal(pendingHeavyCount(sim), 0);
    assert.ok(mob.hp < hpBeforeRift, '3 delayed rifts should snap-detonate after 0.45s');
    assert.ok(mob.z < z0, `judgment rift should yank enemy inward toward path (${z0} -> ${mob.z})`);
  }
});

test('spore_throw (hollow_scythe) & soul_guillotine (seam_reaper): drag+heal, +65% execute bonus, 50% CD refund on kill', () => {
  // 1. spore_throw
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'hollow_scythe');
    p.stats.hp = 80;
    const foe = realm.mobs.spawn('bog_lurker', 9.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 1000;
    const xBefore = foe.x;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'spore_throw');
    assert.ok(foe.hp < 1000, 'scythe should damage hostile in 12-block corridor');
    assert.ok(foe.x < xBefore, `spore_throw should drag enemy back toward player (${xBefore} -> ${foe.x})`);
    assert.ok(p.stats.hp > 80, 'spore_throw should heal player on hit');
  }

  // 2. soul_guillotine execute bonus + kill cooldown refund
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'seam_reaper');
    const healthy = realm.mobs.spawn('bog_lurker', 4.5, GROUND, 0.0)!;
    healthy.hp = healthy.maxHp = 2000;
    const wounded = realm.mobs.spawn('bog_lurker', 4.5, GROUND, 1.0)!;
    wounded.maxHp = 2000;
    wounded.hp = 800; // 40% HP (< 45%)
    const frail = realm.mobs.spawn('thornling', 5.0, GROUND, 0.5)!;
    frail.hp = 10;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'soul_guillotine');
    const dmgHealthy = 2000 - healthy.hp;
    const dmgWounded = 800 - wounded.hp;
    assert.ok(dmgWounded > dmgHealthy * 1.5, `execute bonus (+65%) expected (${dmgWounded} vs ${dmgHealthy})`);
    assert.equal(frail.active, false, 'frail target should be executed');
    assert.ok(Math.abs(heavyCdOf(p) - HEAVY_ARTS.soul_guillotine.cd * 0.5) < 0.05, 'kill must refund 50% cooldown');
  }
});

test('vine_vault (thorn_fangs) & mirror_ambush (eclipse_fangs): 4-hit flurry+vault, behind-blink+2.4x backstab+dash reset', () => {
  // 1. vine_vault
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    hold(p, 'thorn_fangs');
    const foe = realm.mobs.spawn('bog_lurker', 3.0, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 1000;
    ev.length = 0;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'vine_vault');
    const mobHits = ev.filter(([, e]) => e[0] === 'p' && e[1] === BURST.mobHit).length;
    assert.equal(mobHits, 4, 'vine_vault must deal 4 rapid briar flurry hits');
    assert.ok(foe.hp <= 965, `4-hit briar flurry should deal solid damage, hp=${foe.hp}`);
    assert.equal(p.body.vy, 9.5, 'vine_vault must launch player upward with vy=9.5');
    assert.ok(p.body.vx < -5, 'vine_vault must launch player backward');
  }

  // 2. mirror_ambush
  {
    const { sim, p, sent } = rig();
    const realm = sim.realms[0];
    hold(p, 'eclipse_fangs');
    p.dashCdTick = sim.tick + 120;
    p.body.dashCd = 2.0;
    const foe = realm.mobs.spawn('bog_lurker', 8.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 1500;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'mirror_ambush');
    assert.ok(p.body.x > foe.x, `mirror_ambush must teleport behind hostile (player x=${p.body.x}, foe x=${foe.x})`);
    assert.ok(sent.some(([, m]) => m.t === 'tp'));
    assert.ok(1500 - foe.hp >= 150, `2.4x backstab expected, dealt ${1500 - foe.hp}`);
    assert.ok(p.dashCdTick <= sim.tick && p.body.dashCd === 0, 'mirror_ambush must reset player dash cooldown');
  }
});

test('bloom_ring (spore_grimoire), constellation (astral_codex), prism_rail (prism_raillance), meteor_joust (solstice_lance)', () => {
  // 1. bloom_ring: 5 spread-homing drain bolts locking onto distinct targets + heal
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'spore_grimoire');
    p.stats.hp = 60;
    const foes = [0, 1, 2, 3, 4].map((i) => {
      const m = realm.mobs.spawn('bog_lurker', 6 + i, GROUND, -2 + i)!;
      m.hp = m.maxHp = 1000;
      return m;
    });

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'bloom_ring');
    assert.equal(realm.proj.alive, 5, 'must fire 5 homing drain bolts');
    tickHeavyArts(sim, 0.6);
    assert.equal(pendingHeavyCount(sim), 0);
    for (const m of foes) assert.ok(m.hp < 1000, 'each distinct nearby target should be hit by a drain bolt');
    assert.ok(p.stats.hp > 60, 'bloom_ring must heal player on hit');
  }

  // 2. constellation: 6 delayed orbital laser strikes over 1.0s
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'astral_codex');
    const foe = realm.mobs.spawn('bog_lurker', 10.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 3000;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'constellation');
    assert.equal(pendingHeavyCount(sim), 1);

    let fired = 0;
    for (let i = 0; i < 6; i++) {
      const before = realm.proj.alive;
      tickHeavyArts(sim, 1.0 / 6 + 0.001);
      fired += realm.proj.alive - before;
    }
    assert.equal(pendingHeavyCount(sim), 0);
    assert.equal(fired, 6, 'constellation must drop 6 orbital laser strikes');
    assert.ok(foe.hp < 3000, 'orbital laser strikes must damage hostiles in target zone');
  }

  // 3. prism_rail: 22-block piercing beam + 2 secondary refractions per pierced enemy within 7 blocks
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'prism_raillance');
    const inline1 = realm.mobs.spawn('bog_lurker', 8.5, GROUND, 0.5)!;
    const inline2 = realm.mobs.spawn('bog_lurker', 18.5, GROUND, 0.5)!;
    const flankA = realm.mobs.spawn('bog_lurker', 8.5, GROUND, 5.5)!; // 5 blocks off beam (< 7)
    const flankB = realm.mobs.spawn('bog_lurker', 8.5, GROUND, -4.5)!; // 5 blocks off beam (< 7)
    const farFlank = realm.mobs.spawn('bog_lurker', 8.5, GROUND, 12.5)!; // 12 blocks away (> 7)
    for (const m of [inline1, inline2, flankA, flankB, farFlank]) m.hp = m.maxHp = 2000;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'prism_rail');
    assert.ok(inline1.hp < 2000 && inline2.hp < 2000, '22-block rail beam must pierce both inline hostiles');
    assert.ok(flankA.hp < 2000 && flankB.hp < 2000, 'pierced foe must refract 2 secondary beams within 7 blocks');
    assert.equal(farFlank.hp, 2000, 'hostile beyond 7-block refraction radius must not be hit');
  }

  // 4. meteor_joust: 12-block rocket joust, 0.55s i-frames, skewer + molten crater
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'solstice_lance');
    const mid = realm.mobs.spawn('bog_lurker', 6.5, GROUND, 0.5)!;
    const endFoe = realm.mobs.spawn('bog_lurker', 13.5, GROUND, 2.5)!;
    mid.hp = mid.maxHp = 2000;
    endFoe.hp = endFoe.maxHp = 2000;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'meteor_joust');
    assert.ok(p.body.x >= 12.0, `12-block joust expected, got x=${p.body.x}`);
    assert.equal(p.dashIframeTick, sim.tick + 33, '0.55s i-frames = 33 ticks');
    assert.ok(mid.hp < 2000 && (mid.st & MS_BURN) !== 0, 'joust must skewer and burn path foes');
    assert.ok(endFoe.hp < 2000 && (endFoe.st & MS_BURN) !== 0, 'molten crater at terminus must blast and burn nearby foes');
  }
});

test('iconic melee/harpoon/flail arts: crescent_sunder, tectonic_shatter, briar_eruption, solar_whirl, abyssal_reel, cinder_cluster', () => {
  // 1. crescent_sunder: 18-block wave + 2 delayed fissure pulses
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'eclipse_cleaver');
    const foe = realm.mobs.spawn('bog_lurker', 15.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 4000;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'crescent_sunder');
    const hp1 = foe.hp;
    assert.ok(hp1 < 4000, 'initial 18-block wave should strike');
    tickHeavyArts(sim, 0.36);
    const hp2 = foe.hp;
    assert.ok(hp2 < hp1, 'first lingering rift pulse should strike');
    tickHeavyArts(sim, 0.36);
    assert.ok(foe.hp < hp2, 'second lingering rift pulse should strike');
    assert.equal(pendingHeavyCount(sim), 0);
  }

  // 2. tectonic_shatter: 10-block shockwave launching non-boss (vy += 11) + MS_LOOSE
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'world_breaker');
    const grunt = realm.mobs.spawn('stonegnawer', 7.5, GROUND, 0.5)!;
    grunt.hp = grunt.maxHp = 3000;
    const boss = realm.mobs.spawn('b_warden', 6.5, GROUND, 3.0)!;
    boss.hp = boss.maxHp = 5000;
    const bossVy0 = boss.vy;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'tectonic_shatter');
    assert.ok(grunt.vy >= 10.9, `non-boss should launch with vy += 11, got ${grunt.vy}`);
    assert.ok((grunt.st & MS_LOOSE) !== 0, 'must apply heavy MS_LOOSE');
    assert.equal(boss.vy, bossVy0, 'boss must not be launched into the air');
  }

  // 3. briar_eruption: 5 root-spires over 11 blocks pinning hostiles
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    hold(p, 'woodland_cleaver');
    const foe = realm.mobs.spawn('bog_lurker', 9.2, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 1000;
    ev.length = 0;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'briar_eruption');
    assert.ok(foe.hp < 1000 && (foe.st & MS_PIN) !== 0, 'root spire should damage and pin hostile');
    const eruptions = ev.filter(([, e]) => e[0] === 'p' && e[1] === BURST.eruption).length;
    assert.equal(eruptions, 5, 'must erupt 5 root spires over 11 blocks');
  }

  // 4. solar_whirl: destroys hostile projectiles + burns & knocks back foes
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'solstice_halberd');
    const foe = realm.mobs.spawn('bog_lurker', 4.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;
    const enemyShot = realm.proj.fire('ember', 3.0, GROUND + 1, 0.5, -1, 0, 0, 12, null)!;
    const friendlyShot = realm.proj.fire('arrow', 3.0, GROUND + 1, 0.5, 1, 0, 0, 12, p)!;

    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'solar_whirl');
    assert.equal(enemyShot.active, false, 'solar_whirl must destroy nearby hostile projectiles');
    assert.equal(friendlyShot.active, true, 'solar_whirl must not destroy player projectiles');
    assert.ok(foe.hp < 2000 && (foe.st & MS_BURN) !== 0, 'solar_whirl must burn nearby hostiles');
  }

  // 5. abyssal_reel: boss yanks PLAYER to boss (+0.4s i-frames), non-boss yanks ENEMY to player
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'void_harpoon');
    const grunt = realm.mobs.spawn('bog_lurker', 12.5, GROUND, 0.5)!;
    grunt.hp = grunt.maxHp = 100; // < 180 -> non-boss

    const res1 = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res1.ok, true);
    assert.equal(res1.kind, 'abyssal_reel');
    assert.ok(grunt.x < 4.0, `non-boss should be yanked straight to player, got x=${grunt.x}`);
    assert.ok(grunt.hp < 100);

    // Now reset cooldown and reel a boss (maxHp >= 180)
    setHeavyCd(p, 0);
    p.body.teleport(0.5, GROUND, 0.5);
    realm.mobs.remove(grunt);
    const boss = realm.mobs.spawn('b_warden', 13.5, GROUND, 0.5)!;
    boss.hp = boss.maxHp = 500;

    const res2 = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res2.ok, true);
    assert.ok(p.body.x > 10.0, `boss reel must yank PLAYER straight to boss, got x=${p.body.x}`);
    assert.equal(p.dashIframeTick, sim.tick + 24, 'boss reel must grant 0.4s (24 ticks) i-frames');
    assert.ok(boss.hp < 500, 'boss reel must strike the boss');
  }

  // 6. cinder_cluster: 3 explosive bouncing magma spheres
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'ember_flail');
    const res = triggerHeavyArt(sim, p, 1, 0, 0);
    assert.equal(res.ok, true);
    assert.equal(res.kind, 'cinder_cluster');
    assert.equal(realm.proj.alive, 3, 'must launch 3 magma spheres');
    let booming = 0;
    for (let i = 0; i < realm.proj.hi; i++) {
      const pr = realm.proj.list[i];
      if (pr.active && pr.bounces >= 2 && pr.bounceBoom) booming++;
    }
    assert.equal(booming, 3);
  }
});

test('iconic ranged/magic/summon/chakram arts + 3 style fallbacks: arrow_rain, comet_barrage, tailwind_jump, nova_collapse, pack_execute, shrapnel_spiral, fallbacks', () => {
  // 1. arrow_rain: 7 shafts over 0.6s
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'sky_weaver_bow');
    const foe = realm.mobs.spawn('bog_lurker', 16.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'arrow_rain');
    tickHeavyArts(sim, 0.65);
    assert.equal(pendingHeavyCount(sim), 0);
    assert.equal(realm.proj.alive, 7, 'arrow_rain must rain 7 shafts');
    assert.ok(foe.hp < 2000);
  }

  // 2. comet_barrage: 3 mini-meteors over 0.7s
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'comet_bow');
    const foe = realm.mobs.spawn('bog_lurker', 16.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'comet_barrage');
    tickHeavyArts(sim, 0.75);
    assert.equal(pendingHeavyCount(sim), 0);
    assert.equal(realm.proj.alive, 3, 'comet_barrage must call 3 mini-meteors');
    assert.ok(foe.hp < 2000 && (foe.st & MS_BURN) !== 0);
  }

  // 3. tailwind_jump: 7-bolt cone + vy = 10.5 backward launch
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'gale_greatbow');
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'tailwind_jump');
    assert.equal(realm.proj.alive, 7, 'tailwind_jump must fire 7-bolt wind blast cone');
    assert.equal(p.body.vy, 10.5, 'tailwind_jump must launch player skyward with vy=10.5');
    assert.ok(p.body.vx < -5, 'tailwind_jump must blast player backward');
  }

  // 4. nova_collapse: pulls within 9 blocks + implodes
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'nova_conduit');
    const centerFoe = realm.mobs.spawn('bog_lurker', 10.5, GROUND, 0.5)!;
    const outerFoe = realm.mobs.spawn('stonegnawer', 16.5, GROUND, 0.5)!; // 6 blocks from center (< 9)
    centerFoe.hp = centerFoe.maxHp = 3000;
    outerFoe.hp = outerFoe.maxHp = 3000;
    const x0 = outerFoe.x;
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'nova_collapse');
    assert.ok(outerFoe.x < x0, `nova_collapse must pull hostiles within 9 blocks inward (${x0} -> ${outerFoe.x})`);
    assert.ok(outerFoe.hp < 3000 && (outerFoe.st & MS_LOOSE) !== 0);
  }

  // 5. pack_execute: marks target + warps owned minions onto it for simultaneous strike
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'sovereign_lash');
    const foe = realm.mobs.spawn('bog_lurker', 12.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 3000;
    const m1 = realm.mobs.spawn('m_shardling', 0.5, GROUND + 1, 0.5)!;
    const m2 = realm.mobs.spawn('m_shardling', -1.5, GROUND + 1, 2.5)!;
    m1.owner = p.id; m2.owner = p.id;

    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'pack_execute');
    assert.equal(foe.markBy, p.id);
    assert.ok(foe.markT >= 8);
    assert.ok(Math.hypot(m1.x - foe.x, m1.z - foe.z) < 2.5, 'minion 1 must warp onto marked target');
    assert.ok(Math.hypot(m2.x - foe.x, m2.z - foe.z) < 2.5, 'minion 2 must warp onto marked target');
    assert.ok(foe.hp < 2800, 'target must take simultaneous pack burst damage');
  }

  // 6. shrapnel_spiral: 3 radial shrapnel waves over 0.9s
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    hold(p, 'splitter_glaive');
    const foe = realm.mobs.spawn('bog_lurker', 6.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'shrapnel_spiral');
    tickHeavyArts(sim, 0.95);
    assert.equal(pendingHeavyCount(sim), 0);
    assert.equal(realm.proj.alive, 18, '3 radial waves x 6 shrapnel projectiles = 18');
    assert.ok(foe.hp < 2000);
  }

  // 7. 3 style fallbacks: guard_lunge, pierce_shot, arcane_pulse
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    const foe = realm.mobs.spawn('stonegnawer', 3.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;

    hold(p, 'iron_sword');
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'guard_lunge');
    assert.ok(foe.hp < 2000);

    setHeavyCd(p, 0);
    p.body.teleport(0.5, GROUND, 0.5);
    hold(p, 'iron_bow');
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'pierce_shot');
    assert.equal(realm.proj.alive, 1);
    assert.equal(realm.proj.list[0].pierce, true);

    setHeavyCd(p, 0);
    hold(p, 'iron_staff');
    const hpBeforePulse = foe.hp;
    assert.equal(triggerHeavyArt(sim, p, 1, 0, 0).kind, 'arcane_pulse');
    assert.ok(foe.hp < hpBeforePulse && (foe.st & MS_LOOSE) !== 0);
  }
});
