// WuWa Cross-Weapon Combat Synergy tests: 4 Elements, 6 Elemental Reactions, per-mob mark/ICD & pool safety,
// Concerto Swap meter HUD sync, all 5 Quick-Swap Intro Strike archetypes, and live Intro -> Reaction combo chains.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTIVE_SKILLS } from '../../src/data/activeSkills';
import { B } from '../../src/data/blocks';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../../src/data/states';
import {
  ELEMENTS,
  type ElementKind,
  INTRO_STYLES,
  REACTIONS,
  type ReactionKind,
  elementOfSkill,
  elementOfWeapon,
  introStyleForWeapon,
  reactionFor,
} from '../../src/data/synergy';
import type { S2C } from '../../src/net/protocol';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import {
  CONCERTO_MAX,
  INTRO_CD_S,
  INTRO_IFRAME_TICKS,
  INTRO_MANA_RESTORE,
  MARK_DURATION_S,
  REACTION_CONCERTO_GAIN,
  REACTION_ICD_S,
  REACTION_RESONANCE_GAIN,
  applyElementalMark,
  concertoOf,
  elementMarkOf,
  gainConcerto,
  introCdOf,
  onWeaponSwap,
  setConcerto,
  tickSynergy,
} from '../../src/sim/synergy';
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
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.ents.get(`${x},${y},${z}`) ?? null; }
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
  id: 'syn',
  name: 'SynergyTest',
  seed: 108,
  seedText: '108',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 120,
    rnd: 54321,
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
  const p = sim.join('rover', 'Rover', null, true);
  p.loading = false;
  p.arriving = -1;
  p.body.teleport(0.5, GROUND, 0.5);
  p.stats.recompute(p.inv);
  p.stats.maxMana = 120;
  p.stats.mana = 50;
  p.stats.maxHp = 200;
  p.stats.hp = 200;
  p.resCharge = 0;
  return { sim, store, p, ev, sent };
}

test('data tables: 4 elements, 6 symmetric reactions, weapon/skill element mapping, and 5 intro styles', () => {
  assert.deepEqual(ELEMENTS, ['ember', 'storm', 'rift', 'frost']);
  assert.equal(Object.keys(REACTIONS).length, 6);

  // Same-element pairs return null
  for (const el of ELEMENTS) {
    assert.equal(reactionFor(el, el), null, `same-element ${el}+${el} must return null`);
  }

  // Exact 6 symmetric pairs with required colors and radii
  const expectedPairs: [ElementKind, ElementKind, ReactionKind, number, number][] = [
    ['ember', 'rift', 'eclipse_detonation', 0xff3898, 7],
    ['storm', 'rift', 'gravity_arc', 0xa45eff, 8.5],
    ['ember', 'storm', 'overload_nova', 0xff8c28, 7.5],
    ['frost', 'ember', 'thermal_shatter', 0xffcf6a, 6.5],
    ['frost', 'storm', 'superconduct', 0x64dcff, 8],
    ['frost', 'rift', 'crystal_collapse', 0xd088ff, 7],
  ];
  for (const [a, b, kind, color, radius] of expectedPairs) {
    const ab = reactionFor(a, b);
    const ba = reactionFor(b, a);
    assert.ok(ab && ba, `${a}+${b} must map to a reaction`);
    assert.equal(ab, ba, 'reactionFor must be symmetric');
    assert.equal(ab.kind, kind);
    assert.equal(ab.color, color);
    assert.equal(ab.radius, radius);
  }

  // Iconic, hero, and tier weapon element mapping
  const weaponExpectations: [string, ElementKind | null][] = [
    ['ashen_katana', 'ember'],
    ['solstice_lance', 'ember'],
    ['ember_flail', 'ember'],
    ['solstice_halberd', 'ember'],
    ['cinder_sword', 'ember'],
    ['cinder_bow', 'ember'],
    ['tempest_arc_focus', 'storm'],
    ['gale_greatbow', 'storm'],
    ['seeker_harp', 'storm'],
    ['aether_sword', 'storm'],
    ['aether_staff', 'storm'],
    ['eclipse_cleaver', 'rift'],
    ['eclipse_fangs', 'rift'],
    ['veil_odachi', 'rift'],
    ['seam_reaper', 'rift'],
    ['seam_breaker', 'rift'],
    ['void_harpoon', 'rift'],
    ['world_breaker', 'rift'],
    ['umbrite_sword', 'rift'],
    ['noctrium_bow', 'rift'],
    ['prism_raillance', 'frost'],
    ['prism_crossbow', 'frost'],
    ['hollow_scythe', 'frost'],
    ['spore_grimoire', 'frost'],
    ['spore_well_staff', 'frost'],
    ['astral_codex', 'frost'],
    ['starfall_blade', 'frost'],
    ['comet_bow', 'frost'],
    ['halo_scepter', 'frost'],
    ['lumenite_sword', 'frost'],
    ['glacial_halberd', 'frost'],
    ['crucible_maul', 'ember'],
    ['vajra_stormspear', 'storm'],
    ['seraph_prismbow', 'storm'],
    ['abyssal_twinblades', 'rift'],
    ['arbiter_greatsword', 'ember'],
    ['nightlord_greatsword', 'rift'],
    ['night_tear_orb', 'rift'],
    ['wood_sword', null],
    ['iron_sword', null],
    ['apple', null],
  ];
  for (const [key, expected] of weaponExpectations) {
    assert.equal(elementOfWeapon(key), expected, `elementOfWeapon(${key}) must be ${expected}`);
  }

  // All 36 active skills cleanly mapped to one of the 4 elements
  assert.equal(ACTIVE_SKILLS.length, 36);
  const counts: Record<ElementKind, number> = { ember: 0, storm: 0, rift: 0, frost: 0 };
  for (const sk of ACTIVE_SKILLS) {
    const el = elementOfSkill(sk.key);
    assert.ok(el !== null, `active skill ${sk.key} must have an element`);
    counts[el]++;
  }
  assert.deepEqual(counts, { ember: 9, storm: 9, rift: 9, frost: 9 });
  assert.equal(elementOfSkill('unknown_skill'), null);

  // Intro styles for all 5 weapon families + non-weapon null
  assert.equal(Object.keys(INTRO_STYLES).length, 5);
  assert.equal(introStyleForWeapon('ashen_katana'), 'blade_plunge');
  assert.equal(introStyleForWeapon('veil_odachi'), 'blade_plunge');
  assert.equal(introStyleForWeapon('hollow_scythe'), 'scythe_reap');
  assert.equal(introStyleForWeapon('seam_reaper'), 'scythe_reap');
  assert.equal(introStyleForWeapon('comet_bow'), 'bow_volley');
  assert.equal(introStyleForWeapon('void_harpoon'), 'bow_volley');
  assert.equal(introStyleForWeapon('solstice_lance'), 'lance_pierce');
  assert.equal(introStyleForWeapon('prism_raillance'), 'lance_pierce');
  assert.equal(introStyleForWeapon('spore_grimoire'), 'grimoire_vortex');
  assert.equal(introStyleForWeapon('astral_codex'), 'grimoire_vortex');
  assert.equal(introStyleForWeapon('nightlord_greatsword'), 'blade_plunge');
  assert.equal(introStyleForWeapon('night_tear_orb'), 'grimoire_vortex');
  assert.equal(introStyleForWeapon('apple'), null);
  assert.equal(introStyleForWeapon(''), null);
});

test('elemental mark lifecycle: apply, refresh, 6.0s expiry, 1.2s per-mob ICD, and pool reuse cleanup', () => {
  const { sim, p } = rig();
  const realm = sim.realms[0];
  const m = realm.mobs.spawn('shardling', 4.5, GROUND, 0.5)!;
  m.hp = m.maxHp = 800;

  assert.equal(elementMarkOf(sim, m), null);

  // Initial mark does not trigger reaction
  assert.equal(applyElementalMark(sim, p, m, 'ember', 40), null);
  assert.equal(elementMarkOf(sim, m), 'ember');

  // Same element refreshes without triggering reaction
  tickSynergy(sim, 4.0);
  assert.equal(elementMarkOf(sim, m), 'ember');
  assert.equal(applyElementalMark(sim, p, m, 'ember', 40), null);
  tickSynergy(sim, 4.0);
  assert.equal(elementMarkOf(sim, m), 'ember', 'refresh must extend mark for another 6.0s');

  // Expires after MARK_DURATION_S (6.0s)
  tickSynergy(sim, MARK_DURATION_S + 0.1);
  assert.equal(elementMarkOf(sim, m), null, 'mark must expire after 6.0s');

  // Trigger a reaction -> consumes mark and starts 1.2s ICD
  assert.equal(applyElementalMark(sim, p, m, 'ember', 40), null);
  assert.equal(applyElementalMark(sim, p, m, 'rift', 40), 'eclipse_detonation');
  assert.equal(elementMarkOf(sim, m), null, 'reaction must consume mark');

  // Inside 1.2s ICD: re-applying two distinct elements must NOT fire a second reaction
  assert.equal(applyElementalMark(sim, p, m, 'frost', 40), null);
  assert.equal(applyElementalMark(sim, p, m, 'storm', 40), null, 'reaction ICD must block immediate re-trigger');

  // After ICD expires, cross-element reacts cleanly again
  tickSynergy(sim, REACTION_ICD_S + 0.05);
  assert.equal(applyElementalMark(sim, p, m, 'ember', 40), 'overload_nova');

  // Pooled Mob reuse clears old marks/ICD cleanly via perCreature
  applyElementalMark(sim, p, m, 'frost', 40);
  assert.equal(elementMarkOf(sim, m), 'frost');
  m.active = false;
  const reused = realm.mobs.spawn('shardling', 6.5, GROUND, 0.5)!;
  assert.equal(reused, m, 'pool must reuse slot 0');
  assert.equal(elementMarkOf(sim, reused), null, 'freshly spawned pooled mob must not inherit stale mark');
});

test('all 6 elemental reactions execute exact gameplay effects, charges, VFX, and sounds', () => {
  // 1. eclipse_detonation (ember + rift): implosion + MS_LOOSE + burst + charges + rxn VFX
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const m1 = realm.mobs.spawn('shardling', 5.5, GROUND, 0.5)!;
    const m2 = realm.mobs.spawn('shardling', 9.5, GROUND, 0.5)!;
    m1.hp = m1.maxHp = 800;
    m2.hp = m2.maxHp = 800;
    const startX2 = m2.x;

    applyElementalMark(sim, p, m1, 'ember', 50);
    ev.length = 0;
    const rxn = applyElementalMark(sim, p, m1, 'rift', 50);
    assert.equal(rxn, 'eclipse_detonation');
    assert.ok(m1.hp < 800 && m2.hp < 800, 'eclipse_detonation must damage primary and AoE foe within 7 blocks');
    assert.ok(m2.x < startX2, 'eclipse_detonation must pull nearby foe inward');
    assert.ok((m1.st & MS_LOOSE) !== 0 && (m2.st & MS_LOOSE) !== 0, 'eclipse_detonation must apply MS_LOOSE');
    assert.equal(concertoOf(p), REACTION_CONCERTO_GAIN);
    assert.equal(p.resCharge, REACTION_RESONANCE_GAIN);
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'eclipse_detonation' && (e as unknown[])[5] === 0xff3898),
      'must emit rxn VFX packet with 0xff3898',
    );
    assert.ok(ev.some(([, e]) => e[0] === 's'), 'must emit reaction sound');
  }

  // 2. gravity_arc (storm + rift): pulls nearby foes together + chains to up to 4 hostiles
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const mobs = [
      realm.mobs.spawn('shardling', 5.5, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 8.0, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 10.0, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 11.5, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 13.0, GROUND, 0.5)!,
    ];
    for (const m of mobs) m.hp = m.maxHp = 600;
    const startX1 = mobs[1].x;

    applyElementalMark(sim, p, mobs[0], 'storm', 50);
    ev.length = 0;
    const rxn = applyElementalMark(sim, p, mobs[0], 'rift', 50);
    assert.equal(rxn, 'gravity_arc');
    assert.ok(mobs[1].x < startX1, 'gravity_arc must pull nearby foes toward epicenter');
    const damagedCount = mobs.filter((m) => m.hp < 600).length;
    assert.equal(damagedCount, 4, 'gravity_arc must chain lightning to at most 4 hostiles');
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'gravity_arc' && (e as unknown[])[5] === 0xa45eff),
    );
  }

  // 3. overload_nova (ember + storm): launches non-bosses skyward (vy += 8.5) + MS_BURN, does not launch boss
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const normal = realm.mobs.spawn('ashen_raider', 5.5, GROUND, 0.5)!;
    const boss = realm.mobs.spawn('b_colossus', 8.5, GROUND, 0.5)!;
    normal.hp = normal.maxHp = 600;
    boss.hp = boss.maxHp = 1200;
    normal.vy = 0;
    boss.vy = 0;

    applyElementalMark(sim, p, normal, 'ember', 50);
    ev.length = 0;
    const rxn = applyElementalMark(sim, p, normal, 'storm', 50);
    assert.equal(rxn, 'overload_nova');
    assert.ok(normal.vy >= 8.5, `overload_nova must launch non-boss skyward (got vy=${normal.vy})`);
    assert.equal(normal.onGround, false);
    assert.equal(boss.vy, 0, 'overload_nova must not launch bosses skyward');
    assert.ok((normal.st & MS_BURN) !== 0, 'overload_nova must apply MS_BURN');
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'overload_nova' && (e as unknown[])[5] === 0xff8c28),
    );
  }

  // 4. thermal_shatter (frost + ember): massive 1.85x brittle crit shatter + knockback
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const m = realm.mobs.spawn('ashen_raider', 5.5, GROUND, 0.5)!;
    m.hp = m.maxHp = 600;

    applyElementalMark(sim, p, m, 'frost', 100);
    ev.length = 0;
    const rxn = applyElementalMark(sim, p, m, 'ember', 100);
    assert.equal(rxn, 'thermal_shatter');
    const dmgTaken = 600 - m.hp;
    assert.ok(dmgTaken >= 175, `thermal_shatter must deal ~1.85x burst (got ${dmgTaken})`);
    assert.ok(Math.hypot(m.kbx, m.kbz) >= 8, 'thermal_shatter must deal heavy knockback');
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'thermal_shatter' && (e as unknown[])[5] === 0xffcf6a),
    );
  }

  // 5. superconduct (frost + storm): arcs frost-lightning applying MS_PIN + MS_LOOSE across up to 4 foes
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const mobs = [
      realm.mobs.spawn('shardling', 5.5, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 7.5, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 9.5, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 11.5, GROUND, 0.5)!,
      realm.mobs.spawn('shardling', 13.5, GROUND, 0.5)!,
    ];
    for (const m of mobs) m.hp = m.maxHp = 600;

    applyElementalMark(sim, p, mobs[0], 'frost', 40);
    ev.length = 0;
    const rxn = applyElementalMark(sim, p, mobs[0], 'storm', 40);
    assert.equal(rxn, 'superconduct');
    const pinnedAndLoosened = mobs.filter((m) => (m.st & MS_PIN) !== 0 && (m.st & MS_LOOSE) !== 0).length;
    assert.equal(pinnedAndLoosened, 4, 'superconduct must apply MS_PIN and MS_LOOSE across up to 4 foes');
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'superconduct' && (e as unknown[])[5] === 0x64dcff),
    );
  }

  // 6. crystal_collapse (frost + rift): fires 4 radial piercing prismray splinters outward
  {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const m = realm.mobs.spawn('shardling', 5.5, GROUND, 0.5)!;
    m.hp = m.maxHp = 600;

    applyElementalMark(sim, p, m, 'frost', 50);
    ev.length = 0;
    const rxn = applyElementalMark(sim, p, m, 'rift', 50);
    assert.equal(rxn, 'crystal_collapse');
    const activeProjs = realm.proj.list.slice(0, realm.proj.hi).filter((pr) => pr.active);
    assert.equal(activeProjs.length, 4, 'crystal_collapse must fire 4 radial prismray splinters');
    for (const pr of activeProjs) {
      assert.equal(pr.key, 'prismray');
      assert.equal(pr.pierce, true);
    }
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'crystal_collapse' && (e as unknown[])[5] === 0xd088ff),
    );
  }
});

test('Concerto Swap meter HUD sync, guardrails, cooldown ticking, and all 5 Quick-Swap Intro Strikes', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];

  // Initial Concerto = 0, gainConcerto clamps to 100 and emits cnc HUD sync + ready sound
  assert.equal(concertoOf(p), 0);
  assert.equal(gainConcerto(sim, p, 35), 35);
  assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'cnc' && (e as unknown[])[1] === 35));
  ev.length = 0;
  assert.equal(gainConcerto(sim, p, 90), CONCERTO_MAX);
  assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'cnc' && (e as unknown[])[1] === 100));
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'set_proc'), 'crossing 100 Concerto must play ready sound');

  // Baseline first weapon does not fire intro; swapping to non-weapon or same weapon does not fire
  assert.equal(onWeaponSwap(sim, p, 'ashen_katana', 1, 0, 0).fired, false);
  assert.equal(onWeaponSwap(sim, p, 'apple', 1, 0, 0).fired, false);
  assert.equal(onWeaponSwap(sim, p, 'ashen_katana', 1, 0, 0).fired, false);

  // Below CONCERTO_MAX does not fire
  setConcerto(sim, p, 99);
  assert.equal(onWeaponSwap(sim, p, 'veil_odachi', 1, 0, 0).fired, false);

  // Dead player does not fire
  setConcerto(sim, p, 100);
  p.stats.dead = true;
  assert.equal(onWeaponSwap(sim, p, 'ashen_katana', 1, 0, 0).fired, false);
  p.stats.dead = false;

  // Test all 5 Intro Strike archetypes across weapon swaps
  const m = realm.mobs.spawn('shardling', 4.0, GROUND, 0.5)!;
  m.hp = m.maxHp = 5000;

  const swapSequence: [string, string, ElementKind][] = [
    ['veil_odachi', 'blade_plunge', 'rift'],
    ['hollow_scythe', 'scythe_reap', 'frost'],
    ['comet_bow', 'bow_volley', 'frost'],
    ['solstice_lance', 'lance_pierce', 'ember'],
    ['astral_codex', 'grimoire_vortex', 'frost'],
  ];

  for (const [weaponKey, expectedStyle, expectedEl] of swapSequence) {
    m.x = 4.0;
    m.y = GROUND;
    m.z = 0.5;
    m.hp = 5000;
    p.stats.mana = 50;
    p.dashIframeTick = 0;
    setConcerto(sim, p, CONCERTO_MAX);
    ev.length = 0;

    const res = onWeaponSwap(sim, p, weaponKey, 1, 0, 0);
    assert.equal(res.fired, true, `swap into ${weaponKey} must fire Intro Strike`);
    assert.equal(res.style, expectedStyle);
    assert.equal(res.element, expectedEl);
    assert.equal(introCdOf(p), INTRO_CD_S, 'must start 2.5s Intro cooldown');
    assert.equal(p.stats.mana, 50 + INTRO_MANA_RESTORE, 'must restore +12 Arm/mana');
    assert.equal(p.dashIframeTick, sim.tick + INTRO_IFRAME_TICKS, 'must grant 0.35s i-frames');
    assert.ok(m.hp < 5000, `${expectedStyle} must deal immediate burst damage`);
    assert.ok(
      ev.some(([, e]) => (e as unknown[])[0] === 'intro' && (e as unknown[])[1] === expectedStyle),
      `must emit intro VFX for ${expectedStyle}`,
    );
    assert.ok(ev.some(([, e]) => e[0] === 's'), `must emit sound for ${expectedStyle}`);

    if (expectedStyle === 'bow_volley') {
      const firedShots = realm.proj.list.slice(0, realm.proj.hi).filter((pr) => pr.active);
      assert.ok(firedShots.length >= 5, 'bow_volley must launch 5 spread projectiles');
      realm.proj.clear();
    }

    // Immediate swap while on cooldown must be refused
    setConcerto(sim, p, CONCERTO_MAX);
    assert.equal(onWeaponSwap(sim, p, 'ashen_katana', 1, 0, 0).fired, false, 'swap during 2.5s CD must not fire');

    // Advance cooldown past 2.5s via tickSynergy
    tickSynergy(sim, INTRO_CD_S + 0.1);
    assert.equal(introCdOf(p), 0);
  }
});

test('signature WuWa combo: Ember mark -> Quick-Swap into Rift Odachi fires Intro AND immediately detonates Eclipse Detonation', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  const target = realm.mobs.spawn('shardling', 3.5, GROUND, 0.5)!;
  target.hp = target.maxHp = 1000;

  // Player starts holding Ashen Katana (ember) and marks the target with Ember
  p.inv.slots[0] = { k: 'ashen_katana', n: 1 };
  p.inv.sel = 0;
  applyElementalMark(sim, p, target, 'ember', 40);
  assert.equal(elementMarkOf(sim, target), 'ember');

  // Fill Concerto to 100 while holding Ashen Katana (seeds lastWeapon = ashen_katana)
  setConcerto(sim, p, CONCERTO_MAX);
  p.resCharge = 0;
  ev.length = 0;

  // Quick-swap into Veil Odachi (rift)!
  const swap = onWeaponSwap(sim, p, 'veil_odachi', 1, 0, 0);
  assert.equal(swap.fired, true);
  assert.equal(swap.style, 'blade_plunge');
  assert.equal(swap.element, 'rift');
  assert.equal(swap.reaction, 'eclipse_detonation', 'Intro Strike must immediately detonate marked enemy');

  // Reaction refunded +14 Concerto and +10 Resonance after Concerto reset to 0!
  assert.equal(concertoOf(p), REACTION_CONCERTO_GAIN);
  assert.equal(p.resCharge, REACTION_RESONANCE_GAIN);
  assert.ok((target.st & MS_LOOSE) !== 0, 'combo detonation must apply MS_LOOSE');
  assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'intro' && (e as unknown[])[1] === 'blade_plunge'));
  assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'rxn' && (e as unknown[])[1] === 'eclipse_detonation'));
});

test('determinism: two identical synergy runs produce identical damage, projectiles, and VFX streams', () => {
  const runOnce = () => {
    const { sim, p, ev } = rig();
    const realm = sim.realms[0];
    const m1 = realm.mobs.spawn('shardling', 4.5, GROUND, 0.5)!;
    const m2 = realm.mobs.spawn('shardling', 7.0, GROUND, 1.5)!;
    m1.hp = m1.maxHp = 1000;
    m2.hp = m2.maxHp = 1000;
    p.inv.slots[0] = { k: 'prism_raillance', n: 1 };
    p.inv.sel = 0;
    applyElementalMark(sim, p, m1, 'frost', 45);
    setConcerto(sim, p, CONCERTO_MAX);
    const swap = onWeaponSwap(sim, p, 'seam_reaper', 1, 0, 0);
    tickSynergy(sim, 0.5);
    return {
      swap,
      hp1: m1.hp,
      hp2: m2.hp,
      projs: realm.proj.alive,
      concerto: concertoOf(p),
      res: p.resCharge,
      fxTags: ev.map(([, e]) => (e as unknown[])[0]),
    };
  };
  assert.deepEqual(runOnce(), runOnce());
});
