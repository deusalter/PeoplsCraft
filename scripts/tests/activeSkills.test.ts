// Discoverable Active Skills & Skill Scrolls: data integrity, learning/cycling/persistence,
// cast validation, all 36 weapon-independent skills, delayed phenomena, and Aegis/Shroud wards.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_SKILLS,
  activeSkillByScroll,
  activeSkillOf,
} from '../../src/data/activeSkills';
import { B } from '../../src/data/blocks';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../../src/data/states';
import type { S2C } from '../../src/net/protocol';
import {
  applyAuroraShroudRetaliation,
  auroraShroudDamageMul,
  castActiveSkill,
  consumeMirrorAegis,
  consumeSolarAegis,
  cycleActiveSkill,
  equipActiveSkill,
  exportActiveSkills,
  getSkillState,
  importActiveSkills,
  learnActiveSkill,
  learnAllActiveSkills,
  tickActiveSkills,
} from '../../src/sim/activeSkills';
import type { ChunkSource } from '../../src/sim/chunksource';
import { STEP } from '../../src/sim/clock';
import { BURST, type Fx, type Scope, type Sink } from '../../src/sim/fx';
import { hurtPlayer, type SimPlayer } from '../../src/sim/player';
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
  id: 'as',
  name: 'ActiveSkillsTest',
  seed: 29,
  seedText: '29',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 0,
    rnd: 98765,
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
  p.stats.mana = p.stats.maxMana;
  return { sim, store, p, ev, sent };
}

function hasArt(ev: [Scope, Fx][], key: string, color: number): boolean {
  return ev.some(([, e]) => {
    const arr = e as unknown[];
    return arr[0] === 'art' && arr[1] === key && arr[8] === color;
  });
}

test('ACTIVE_SKILLS table has 36 unique skills and clean lookups', () => {
  assert.equal(ACTIVE_SKILLS.length, 36);
  const keys = new Set<string>();
  const scrolls = new Set<string>();

  for (const s of ACTIVE_SKILLS) {
    assert.ok(!keys.has(s.key), `duplicate key ${s.key}`);
    assert.ok(!scrolls.has(s.scrollKey), `duplicate scrollKey ${s.scrollKey}`);
    assert.equal(s.scrollKey, 'scroll_' + s.key, `scrollKey mismatch for ${s.key}`);
    keys.add(s.key);
    scrolls.add(s.scrollKey);
    assert.ok(s.tier >= 1 && s.tier <= 6);
    assert.ok(s.cd > 0 && s.mana > 0 && s.mana <= 40);
    assert.equal(activeSkillOf(s.key), s);
    assert.equal(activeSkillByScroll(s.scrollKey), s);
  }
  assert.equal(activeSkillOf('nonexistent'), undefined);
  assert.equal(activeSkillByScroll('scroll_nonexistent'), undefined);
});

test('learning scrolls, equipping, cycling, learnAllActiveSkills, and export/import persistence', () => {
  const { sim, p, ev } = rig();
  assert.deepEqual(getSkillState(p), { learned: [], equipped: '', cd: 0, aegisT: 0, shroudT: 0, mirrorT: 0 });
  assert.equal(cycleActiveSkill(p), '');
  assert.equal(equipActiveSkill(p, 'root_snare'), false);

  // Unknown scroll rejected
  assert.deepEqual(learnActiveSkill(sim, p, 'scroll_fake'), { ok: false });

  // Learn first scroll -> auto-equips
  ev.length = 0;
  const r1 = learnActiveSkill(sim, p, 'scroll_root_snare');
  assert.equal(r1.ok, true);
  assert.equal(r1.skill?.key, 'root_snare');
  assert.equal(getSkillState(p).equipped, 'root_snare');
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'levelup'));
  assert.ok(ev.some(([, e]) => e[0] === 't'));

  // Duplicate learn rejected cleanly with already: true
  const dup = learnActiveSkill(sim, p, 'scroll_root_snare');
  assert.equal(dup.ok, false);
  assert.equal(dup.already, true);
  assert.equal(getSkillState(p).learned.length, 1);

  // Learn two more scrolls and cycle forward & backward
  assert.equal(learnActiveSkill(sim, p, 'scroll_sand_step').ok, true);
  assert.equal(learnActiveSkill(sim, p, 'scroll_spore_nova').ok, true);
  assert.equal(getSkillState(p).equipped, 'root_snare');
  assert.equal(cycleActiveSkill(p, 1), 'sand_step');
  assert.equal(cycleActiveSkill(p, 1), 'spore_nova');
  assert.equal(cycleActiveSkill(p, 1), 'root_snare');
  assert.equal(cycleActiveSkill(p, -1), 'spore_nova');
  assert.equal(equipActiveSkill(p, 'sand_step'), true);
  assert.equal(getSkillState(p).equipped, 'sand_step');

  // Export & import persistence onto a fresh player
  const saved = exportActiveSkills(p);
  assert.deepEqual(saved, {
    learned: ['root_snare', 'sand_step', 'spore_nova'],
    equipped: 'sand_step',
  });
  const r2 = rig();
  getSkillState(r2.p).cd = 5;
  getSkillState(r2.p).aegisT = 3;
  importActiveSkills(r2.p, {
    learned: ['root_snare', 'bogus_key', 'root_snare', 'lunar_rift'],
    equipped: 'lunar_rift',
  });
  assert.deepEqual(getSkillState(r2.p), {
    learned: ['root_snare', 'lunar_rift'],
    equipped: 'lunar_rift',
    cd: 0,
    aegisT: 0,
    shroudT: 0,
    mirrorT: 0,
  });

  // learnAllActiveSkills populates all 36
  learnAllActiveSkills(r2.p);
  assert.equal(getSkillState(r2.p).learned.length, 36);
});

test('castActiveSkill is weapon-independent and enforces cooldown, Arm cost, and creative bypass', () => {
  const { sim, p } = rig();
  p.inv.slots[0] = null; // empty hand!
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).reason, 'none');

  learnActiveSkill(sim, p, 'scroll_root_snare');
  const manaStart = p.stats.mana;
  const first = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(first.ok, true);
  assert.equal(first.cd, 8);
  assert.equal(p.stats.mana, manaStart - 12);

  // Blocked on cooldown
  const blockedCd = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(blockedCd.ok, false);
  assert.equal(blockedCd.reason, 'cooldown');

  // Tick down cooldown and drain Arm below cost -> blocked on Arm
  tickActiveSkills(sim, 8.1);
  assert.equal(getSkillState(p).cd, 0);
  p.stats.mana = 5;
  const blockedArm = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(blockedArm.ok, false);
  assert.equal(blockedArm.reason, 'arm');

  // Creative bypasses both cooldown and Arm
  p.modes.creative = true;
  const creativeCast = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(creativeCast.ok, true);
  assert.equal(creativeCast.cd, 0);
  assert.equal(p.stats.mana, 5);
});

test('root_snare slams 7-block ring, lifts, damages, and applies MS_LOOSE + MS_PIN', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_root_snare');

  const near = realm.mobs.spawn('stonegnawer', 5.5, GROUND, 0.5)!;
  near.hp = near.maxHp = 1000;
  const far = realm.mobs.spawn('stonegnawer', 12.5, GROUND, 0.5)!;
  far.hp = far.maxHp = 1000;

  ev.length = 0;
  const res = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(res.ok, true);
  assert.ok(near.hp < 1000, 'mob inside 7-block ring should take burst hit');
  assert.ok(near.vy >= 6.0, `mob should be lifted (vy=${near.vy})`);
  assert.ok((near.st & MS_LOOSE) !== 0, 'root_snare should apply MS_LOOSE');
  assert.ok((near.st & MS_PIN) !== 0, 'root_snare should apply MS_PIN');
  assert.equal(far.hp, 1000, 'mob outside 7-block ring should be untouched');
  assert.ok(hasArt(ev, 'root_snare', 0x52e078));
});

test('sand_step tunnels 9 blocks forward with 0.45s i-frames and exit shockwave', () => {
  const { sim, p, ev, sent } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_sand_step');

  const exitFoe = realm.mobs.spawn('stonegnawer', 11.5, GROUND, 0.5)!;
  exitFoe.hp = exitFoe.maxHp = 1000;

  sim.tick = 50;
  ev.length = 0;
  sent.length = 0;
  const res = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(res.ok, true);
  assert.ok(p.body.x > 9.0, `expected ~9-block tunnel forward, got x=${p.body.x}`);
  assert.equal(p.dashIframeTick, 50 + Math.round(0.45 / STEP));
  assert.ok(sent.some(([, m]) => m.t === 'tp'));
  assert.ok(exitFoe.hp < 1000, 'exit shockwave should hit foe within 5.5 blocks of exit');
  assert.ok((exitFoe.st & MS_LOOSE) !== 0);
  assert.ok(hasArt(ev, 'sand_step', 0xf2c056));
});

test('spore_nova hits & loosens foes in 8.5-block dome and restores 18 + 4/foe HP capped at +36', () => {
  // 0 foes -> +18 HP
  {
    const { sim, p, ev } = rig();
    learnActiveSkill(sim, p, 'scroll_spore_nova');
    p.stats.hp = 40;
    ev.length = 0;
    assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
    assert.equal(p.stats.hp, 58);
    assert.ok(hasArt(ev, 'spore_nova', 0x38f0d4));
  }
  // 2 foes -> +26 HP, both damaged & loosened
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    learnActiveSkill(sim, p, 'scroll_spore_nova');
    const a = realm.mobs.spawn('stonegnawer', 4.5, GROUND, 0.5)!;
    const b = realm.mobs.spawn('stonegnawer', -5.5, GROUND, 0.5)!;
    a.hp = a.maxHp = 1000;
    b.hp = b.maxHp = 1000;
    p.stats.hp = 40;
    assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
    assert.equal(p.stats.hp, 66);
    assert.ok(a.hp < 1000 && (a.st & MS_LOOSE) !== 0);
    assert.ok(b.hp < 1000 && (b.st & MS_LOOSE) !== 0);
  }
  // 6 foes -> capped at +36 HP
  {
    const { sim, p } = rig();
    const realm = sim.realms[0];
    learnActiveSkill(sim, p, 'scroll_spore_nova');
    for (let k = 0; k < 6; k++) {
      const m = realm.mobs.spawn('stonegnawer', 3 + k * 0.5, GROUND, 0.5)!;
      m.hp = m.maxHp = 1000;
    }
    p.stats.hp = 40;
    assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
    assert.equal(p.stats.hp, 76, 'heal should cap at +36 HP (40 -> 76)');
  }
});

test('prism_clone leaves mirage decoy, steps back 5 blocks, and shatters after 2.4s into 8 prism blasts', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_prism_clone');

  const foe = realm.mobs.spawn('bog_lurker', 5.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 2000;
  const startX = p.body.x;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(p.body.x <= startX - 4.5, `expected ~5-block step back, got ${startX} -> ${p.body.x}`);
  assert.ok(hasArt(ev, 'prism_clone', 0x78e8ff));

  // Decoy exists at origin and pulls foe aggro
  const decoys = realm.mobs.list.filter((m) => m.active && m.decoyT > 0);
  assert.equal(decoys.length, 1);
  assert.equal(foe.tm, decoys[0]);

  // Before 2.4s: no shatter yet
  tickActiveSkills(sim, 2.0);
  assert.equal(foe.hp, 2000);
  assert.equal(realm.proj.alive, 0);

  // Crossing 2.4s: decoy removed, 8 prismray projectiles fired, foe damaged
  tickActiveSkills(sim, 0.45);
  assert.equal(decoys[0].active, false, 'mirage decoy should be removed on shatter');
  assert.equal(realm.proj.alive, 8, 'shatter should emit 8 refracting prism blasts');
  assert.ok(foe.hp < 2000, 'foe within 8 blocks of mirage should take shatter burst');
});

test('tempest_spear strikes aimed point up to 18 blocks out and chains across up to 5 hostiles', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_tempest_spear');

  const foes = [];
  for (let i = 0; i < 6; i++) {
    const m = realm.mobs.spawn('bog_lurker', 12.5 + i * 2.5, GROUND, 0.5)!;
    m.hp = m.maxHp = 2000;
    foes.push(m);
  }

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'tempest_spear', 0x68c4ff));

  const hitCount = foes.filter((f) => f.hp < 2000).length;
  assert.equal(hitCount, 5, `tempest_spear should chain across at most 5 hostiles, got ${hitCount}`);
  assert.equal(foes[5].hp, 2000, '6th hostile should not be hit');
});

test('astral_well continuously pulls non-boss hostiles for 2.2s then implodes for massive burst', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_astral_well');

  const mob = realm.mobs.spawn('bog_lurker', 15.5, GROUND, 0.5)!;
  mob.hp = mob.maxHp = 3000;
  const boss = realm.mobs.spawn('b_colossus', 13.5, GROUND, 0.5)!;
  boss.hp = boss.maxHp = 5000;
  const bossStartX = boss.x;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'astral_well', 0x9c7cff));

  const wellX = 9.5;
  const distBefore = Math.abs(mob.x - wellX);

  // Pull for 1.8s in 0.2s increments
  for (let s = 0; s < 9; s++) tickActiveSkills(sim, 0.2);
  const distAfterPull = Math.abs(mob.x - wellX);
  assert.ok(distAfterPull < distBefore - 2, `well should drag non-boss inward (${distBefore} -> ${distAfterPull})`);
  assert.equal(boss.x, bossStartX, 'boss should not be displaced by gravity pull');
  const hpBeforeImplode = mob.hp;
  const bossHpBeforeImplode = boss.hp;

  // Cross 2.2s -> massive implosion hitting both mob and boss
  ev.length = 0;
  tickActiveSkills(sim, 0.45);
  assert.ok(hpBeforeImplode - mob.hp > 100, 'implosion should deal massive burst to mob');
  assert.ok(boss.hp < bossHpBeforeImplode, 'implosion should damage boss inside 9-block radius');
  assert.ok(ev.some(([, e]) => e[0] === 'p' && e[1] === BURST.slamRing));
});

test('lunar_rift blink-steps 8 blocks with 0.5s i-frames and detonates 3 rifts 0.45s later', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_lunar_rift');

  const m1 = realm.mobs.spawn('stonegnawer', 2.5, GROUND, 0.5)!;
  const m2 = realm.mobs.spawn('stonegnawer', 6.5, GROUND, 0.5)!;
  m1.hp = m1.maxHp = 2000;
  m2.hp = m2.maxHp = 2000;

  sim.tick = 200;
  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(p.body.x > 8.0, `expected ~8-block blink, got x=${p.body.x}`);
  assert.equal(p.dashIframeTick, 200 + Math.round(0.5 / STEP));
  assert.ok(hasArt(ev, 'lunar_rift', 0xe85aff));

  // No detonation before 0.45s
  tickActiveSkills(sim, 0.3);
  assert.equal(m1.hp, 2000);
  assert.equal(m2.hp, 2000);

  // Detonates at 0.45s cleaving corridor foes
  tickActiveSkills(sim, 0.2);
  assert.ok(m1.hp < 2000 && m2.hp < 2000, '3 delayed lunar rifts should cleave corridor foes');
  assert.ok((m1.st & MS_LOOSE) !== 0);
});

test('solar_aegis erupts molten burn ring, grants 6s Aegis Ward, and reflects next hostile blow', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_solar_aegis');

  const foe = realm.mobs.spawn('bog_lurker', 4.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'solar_aegis', 0xffaa38));
  assert.equal(getSkillState(p).aegisT, 6.0);
  assert.ok(foe.hp < 2000, 'initial molten ring should strike foe within 6.5 blocks');
  assert.ok((foe.st & MS_BURN) !== 0, 'molten ring should ignite foe');

  // Consume ward against attacker -> negates hit & reflects fiery counter-burst
  const attacker = realm.mobs.spawn('bog_lurker', 2.0, GROUND, 0.5)!;
  attacker.hp = attacker.maxHp = 2000;
  const absorbed = consumeSolarAegis(sim, p, attacker);
  assert.equal(absorbed, true);
  assert.equal(getSkillState(p).aegisT, 0);
  assert.ok(attacker.hp < 2000, 'counter-burst should damage attacker');
  assert.ok((attacker.st & MS_BURN) !== 0, 'counter-burst should burn attacker');

  // Ward already spent -> next hit not absorbed
  assert.equal(consumeSolarAegis(sim, p, attacker), false);

  // Also verify ward expires naturally after 6s
  tickActiveSkills(sim, 14.5);
  p.stats.mana = p.stats.maxMana;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.equal(getSkillState(p).aegisT, 6.0);
  tickActiveSkills(sim, 6.1);
  assert.equal(getSkillState(p).aegisT, 0);
  assert.equal(consumeSolarAegis(sim, p, attacker), false);
});

test('gale_vault launches caster 11 blocks skyward, resets fallPeak & wingFuel, and blasts foes underneath', () => {
  const { sim, p, ev, sent } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_gale_vault');

  const under = realm.mobs.spawn('stonegnawer', 3.5, GROUND, 0.5)!;
  under.hp = under.maxHp = 1000;
  const far = realm.mobs.spawn('stonegnawer', 10.5, GROUND, 0.5)!;
  far.hp = far.maxHp = 1000;

  p.fallPeak = GROUND + 40;
  p.wingFuel = 0;
  ev.length = 0;
  sent.length = 0;
  const res = castActiveSkill(sim, p, 1, 0, 0);
  assert.equal(res.ok, true);
  assert.equal(p.body.y, GROUND + 11);
  assert.equal(p.body.vy, 13.5);
  assert.equal(p.fallPeak, GROUND + 11);
  assert.ok(p.wingFuel > 0, 'gale_vault should refresh p.wingFuel');
  assert.ok(sent.some(([, m]) => m.t === 'tp'));
  assert.ok(under.hp < 1000, 'foe within 5.5 blocks underneath should be hit');
  assert.ok(under.vx > 0, 'foe underneath should be knocked back');
  assert.equal(far.hp, 1000, 'foe outside 5.5 blocks should be untouched');
  assert.ok(hasArt(ev, 'gale_vault', 0x8ef0ff));
});

test('stone_bulwark slams foes within 6 blocks and grants 6s fortify buff', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_stone_bulwark');

  const near = realm.mobs.spawn('stonegnawer', 4.5, GROUND, 0.5)!;
  near.hp = near.maxHp = 1000;
  const far = realm.mobs.spawn('stonegnawer', 9.5, GROUND, 0.5)!;
  far.hp = far.maxHp = 1000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(near.hp < 1000, 'foe within 6 blocks should be slammed');
  assert.equal(far.hp, 1000, 'foe beyond 6 blocks should be untouched');
  assert.equal(p.stats.buffs.get('fortify'), 6.0);
  assert.ok(hasArt(ev, 'stone_bulwark', 0xb8a688));
});

test('ember_brand brands aimed hostile up to 16 blocks and detonates in 6-block burn shockwave after 2.0s', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_ember_brand');

  const target = realm.mobs.spawn('bog_lurker', 12.5, GROUND, 0.5)!;
  const splash = realm.mobs.spawn('bog_lurker', 16.5, GROUND, 0.5)!;
  const safe = realm.mobs.spawn('bog_lurker', 22.5, GROUND, 0.5)!;
  target.hp = target.maxHp = 2000;
  splash.hp = splash.maxHp = 2000;
  safe.hp = safe.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'ember_brand', 0xff6e28));
  const hpAfterBrand = target.hp;
  assert.ok(hpAfterBrand < 2000, 'initial brand should mark target');
  assert.equal(splash.hp, 2000, 'splash foe should not take detonation yet');

  // Move target before detonation -> brand follows target
  target.x = 13.0;
  tickActiveSkills(sim, 1.5);
  assert.equal(splash.hp, 2000, 'no detonation before 2.0s');

  tickActiveSkills(sim, 0.55);
  assert.ok(target.hp < hpAfterBrand, 'branded target should take delayed shockwave');
  assert.ok(splash.hp < 2000, 'nearby hostile within 6 blocks should take burn shockwave');
  assert.ok((splash.st & MS_BURN) !== 0, 'detonation should ignite hostiles');
  assert.equal(safe.hp, 2000, 'hostile outside 6-block blast should be untouched');
});

test('briar_whip lashes 15-block cone, yanking up to 3 non-boss hostiles toward caster and applying MS_PIN', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_briar_whip');

  const foes = [];
  for (let i = 0; i < 4; i++) {
    const m = realm.mobs.spawn('stonegnawer', 7.5 + i * 2.0, GROUND, 0.5)!;
    m.hp = m.maxHp = 1000;
    foes.push(m);
  }
  const behind = realm.mobs.spawn('stonegnawer', -6.5, GROUND, 0.5)!;
  behind.hp = behind.maxHp = 1000;
  const boss = realm.mobs.spawn('b_colossus', 8.5, GROUND, 0.5)!;
  boss.hp = boss.maxHp = 5000;
  const bossStartX = boss.x;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'briar_whip', 0x4ee064));

  for (let i = 0; i < 3; i++) {
    assert.ok(foes[i].x < 5.0, `foe ${i} should be yanked toward caster, got x=${foes[i].x}`);
    assert.ok((foes[i].st & MS_PIN) !== 0, `foe ${i} should be pinned`);
    assert.ok(foes[i].hp < 1000);
  }
  assert.equal(foes[3].x, 13.5, '4th non-boss should not be yanked past 3-target cap');
  assert.equal(behind.hp, 1000, 'hostile behind caster should not be hit');
  assert.equal(boss.x, bossStartX, 'boss should not be yanked');
});

test('frost_ring erupts 8-block crystalline rime nova applying 2.5s MS_PIN and MS_LOOSE', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_frost_ring');

  const near = realm.mobs.spawn('stonegnawer', 7.0, GROUND, 0.5)!;
  near.hp = near.maxHp = 1000;
  const far = realm.mobs.spawn('stonegnawer', 11.0, GROUND, 0.5)!;
  far.hp = far.maxHp = 1000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'frost_ring', 0x7ee4ff));
  assert.ok(near.hp < 1000);
  assert.ok((near.st & MS_PIN) !== 0, 'frost_ring should apply MS_PIN');
  assert.ok((near.st & MS_LOOSE) !== 0, 'frost_ring should apply MS_LOOSE');
  assert.equal(far.hp, 1000);
});

test('quicksand_sink creates 3.0s sinkhole 7 blocks ahead pulling non-boss foes and pulsing sand damage every 0.5s', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_quicksand_sink');

  const mob = realm.mobs.spawn('stonegnawer', 12.5, GROUND, 0.5)!;
  mob.hp = mob.maxHp = 2000;
  const boss = realm.mobs.spawn('b_colossus', 11.5, GROUND, 0.5)!;
  boss.hp = boss.maxHp = 5000;
  const bossStartX = boss.x;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'quicksand_sink', 0xe6b44c));

  const centerX = 7.5;
  const distBefore = Math.abs(mob.x - centerX);
  for (let i = 0; i < 6; i++) tickActiveSkills(sim, 0.5);
  assert.ok(Math.abs(mob.x - centerX) < distBefore - 1.5, 'sinkhole should drag non-boss inward');
  assert.equal(boss.x, bossStartX, 'boss should not be pulled by sinkhole');
  assert.ok(mob.hp < 2000 && boss.hp < 5000, 'sinkhole pulses should damage foes inside');

  const hpAtEnd = mob.hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(mob.hp, hpAtEnd, 'sinkhole should stop ticking after 3.0s');
});

test('tidal_surge pushes foes far back in 14-block wave, extinguishes player burn, and heals +14 HP', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_tidal_surge');

  const foe = realm.mobs.spawn('stonegnawer', 8.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 1000;
  const startX = foe.x;
  p.stats.hp = 50;
  p.stats.burnT = 4.0;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'tidal_surge', 0x34c8f0));
  assert.ok(foe.hp < 1000, 'wave should damage hostile within 14-block corridor');
  assert.ok(foe.x > startX + 3.0, `wave should push hostile far back (${startX} -> ${foe.x})`);
  assert.equal(p.stats.burnT, 0, 'tidal_surge should extinguish player burn');
  assert.equal(p.stats.hp, 64, 'tidal_surge should heal +14 HP');
});

test('bog_miasma drops 4.0s lingering 7-block toxic cloud 6 blocks ahead pulsing MS_LOOSE and damage every 0.5s', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_bog_miasma');

  const mob = realm.mobs.spawn('stonegnawer', 9.5, GROUND, 0.5)!;
  mob.hp = mob.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'bog_miasma', 0x5cf278));
  assert.equal(mob.hp, 2000, 'toxic cloud deals damage over time on pulses');

  tickActiveSkills(sim, 0.5);
  const hpAfterFirst = mob.hp;
  assert.ok(hpAfterFirst < 2000);
  assert.ok((mob.st & MS_LOOSE) !== 0, 'toxic cloud should apply MS_LOOSE');

  for (let i = 0; i < 7; i++) tickActiveSkills(sim, 0.5);
  assert.ok(mob.hp < hpAfterFirst, 'subsequent pulses should keep dealing damage');
  const hpAfterEnd = mob.hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(mob.hp, hpAfterEnd, 'cloud should expire after 4.0s');
});

test('iron_meteor marks aimed point up to 16 blocks and drops heavy weight monolith 0.4s later', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_iron_meteor');

  const mob = realm.mobs.spawn('stonegnawer', 13.5, GROUND, 0.5)!;
  mob.hp = mob.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'iron_meteor', 0xd8c89c));
  assert.equal(mob.hp, 2000, 'monolith should not impact before 0.4s');

  tickActiveSkills(sim, 0.25);
  assert.equal(mob.hp, 2000);

  tickActiveSkills(sim, 0.2);
  assert.ok(2000 - mob.hp > 80, 'iron_meteor should deal heavy weight impact damage');
  assert.ok((mob.st & MS_PIN) !== 0 && (mob.st & MS_LOOSE) !== 0);
});

test('shadow_swap instantly swaps positions with aimed hostile up to 18 blocks, grants 0.6s i-frames, applies MS_LOOSE, and sends tp', () => {
  const { sim, p, ev, sent } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_shadow_swap');

  const foe = realm.mobs.spawn('stonegnawer', 14.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 2000;

  sim.tick = 100;
  ev.length = 0;
  sent.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'shadow_swap', 0xa65eff));
  assert.ok(Math.abs(p.body.x - 14.5) < 0.2, `player should swap to mob x=14.5, got ${p.body.x}`);
  assert.ok(Math.abs(foe.x - 0.5) < 0.2, `mob should swap to player x=0.5, got ${foe.x}`);
  assert.equal(p.dashIframeTick, 100 + Math.round(0.6 / STEP));
  assert.ok((foe.st & MS_LOOSE) !== 0, 'swapped foe should take MS_LOOSE');
  assert.ok(sent.some(([, m]) => m.t === 'tp'));
});

test('gloom_chains binds up to 4 hostiles within 10 blocks with immediate strike + MS_PIN and snaps them together at 1.2s', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_gloom_chains');

  const coords: [number, number][] = [
    [6.5, 0.5],
    [-5.5, 0.5],
    [0.5, 6.5],
    [0.5, -5.5],
    [9.0, 0.5], // 5th, farthest within 10 blocks -> not bound
  ];
  const mobs = coords.map(([x, z]) => {
    const m = realm.mobs.spawn('stonegnawer', x, GROUND, z)!;
    m.hp = m.maxHp = 2000;
    return m;
  });

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'gloom_chains', 0x8ac8ff));
  for (let i = 0; i < 4; i++) {
    assert.ok(mobs[i].hp < 2000 && (mobs[i].st & MS_PIN) !== 0, `bound foe ${i} should be struck and pinned`);
  }
  assert.equal(mobs[4].hp, 2000, '5th foe should not be bound past 4-target cap');

  const hpBeforeSnap = mobs[0].hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(mobs[0].hp, hpBeforeSnap, 'no chain-snap before 1.2s');

  tickActiveSkills(sim, 0.25);
  assert.ok(mobs[0].hp < hpBeforeSnap, 'chain-snap should deal delayed burst');
  const spreadAfter = Math.hypot(mobs[0].x - mobs[1].x, mobs[0].z - mobs[1].z);
  assert.ok(spreadAfter < 3.0, `bound foes should be yanked together, got spread=${spreadAfter}`);
});

test('moth_swarm releases 6 homing aetherbolt projectiles and restores +12 Arm on cast', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_moth_swarm');

  const foe = realm.mobs.spawn('bog_lurker', 10.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 2000;

  p.stats.mana = 20;
  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'moth_swarm', 0x6efce0));
  // 20 - 15 (cost) + 12 (restore) = 17
  assert.equal(p.stats.mana, 17, 'moth_swarm should restore +12 Arm after cost');
  assert.equal(realm.proj.alive, 6, 'moth_swarm should fire 6 seeking moth projectiles');
  const activeProj = realm.proj.list.filter((pr) => pr.active);
  assert.ok(activeProj.every((pr) => pr.key === 'aetherbolt' && pr.homing > 0));
});

test('prism_beam channels 24-block piercing crystal beam refracting 2 secondary bolts per enemy pierced', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_prism_beam');

  const m1 = realm.mobs.spawn('stonegnawer', 6.5, GROUND, 0.5)!;
  const m2 = realm.mobs.spawn('stonegnawer', 14.5, GROUND, 0.5)!;
  const m3 = realm.mobs.spawn('stonegnawer', 21.5, GROUND, 0.5)!;
  const out = realm.mobs.spawn('stonegnawer', 28.5, GROUND, 0.5)!;
  for (const m of [m1, m2, m3, out]) m.hp = m.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'prism_beam', 0xf688ff));
  assert.ok(m1.hp < 2000 && m2.hp < 2000 && m3.hp < 2000, 'all 3 inline hostiles within 24 blocks should be pierced');
  assert.equal(out.hp, 2000, 'hostile beyond 24 blocks should not be pierced');
  assert.equal(realm.proj.alive, 6, '3 pierced enemies should refract 2 secondary bolts each = 6');
});

test('sky_breaker teleports 9 blocks above aimed foe with 0.7s i-frames and slams 7.5-block crater at 0.35s', () => {
  const { sim, p, ev, sent } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_sky_breaker');

  const foe = realm.mobs.spawn('stonegnawer', 10.5, GROUND, 0.5)!;
  const near = realm.mobs.spawn('stonegnawer', 15.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 3000;
  near.hp = near.maxHp = 3000;

  sim.tick = 300;
  ev.length = 0;
  sent.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'sky_breaker', 0x68d4ff));
  assert.equal(p.body.x, 10.5);
  assert.equal(p.body.y, GROUND + 9);
  assert.equal(p.dashIframeTick, 300 + Math.round(0.7 / STEP));
  assert.ok(sent.some(([, m]) => m.t === 'tp'));
  assert.equal(foe.hp, 3000, 'meteor slam should wait 0.35s');

  tickActiveSkills(sim, 0.4);
  assert.ok(foe.hp < 3000 && near.hp < 3000, '7.5-block meteor crater should blast foes');
  assert.equal(p.body.y, GROUND, 'caster should land on slam');
});

test('star_chorus summons 6.0s orbiting star-blade chorus striking nearest hostile within 11 blocks every 0.6s', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_star_chorus');

  const foe = realm.mobs.spawn('stonegnawer', 8.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 4000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'star_chorus', 0xffe26a));
  assert.equal(foe.hp, 4000);

  tickActiveSkills(sim, 0.6);
  const hpAfterOne = foe.hp;
  assert.ok(hpAfterOne < 4000, 'first star strike should fire at 0.6s');
  assert.equal(realm.proj.alive, 1, 'star strike should emit piercing star projectile');

  for (let i = 0; i < 9; i++) tickActiveSkills(sim, 0.6);
  assert.ok(foe.hp < hpAfterOne, 'remaining star strikes should keep hitting');
  const hpAtEnd = foe.hp;
  tickActiveSkills(sim, 1.2);
  assert.equal(foe.hp, hpAtEnd, 'star_chorus should expire after 6.0s');
});

test('eclipse_domain opens 3.5s 9-block moon-cleave field slicing foes every 0.5s and granting +3 Resonance per pulse', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_eclipse_domain');

  const foe = realm.mobs.spawn('stonegnawer', 8.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 5000;
  p.resCharge = 10;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'eclipse_domain', 0xff4ca8));
  assert.equal(p.resCharge, 10);

  for (let i = 0; i < 7; i++) tickActiveSkills(sim, 0.5);
  assert.ok(foe.hp < 5000, 'eclipse_domain pulses should slice hostiles inside 9-block radius');
  assert.equal(p.resCharge, 31, '7 pulses over 3.5s should grant 7 * 3 = +21 Resonance (10 -> 31)');

  const hpAtEnd = foe.hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(foe.hp, hpAtEnd, 'eclipse_domain should end after 3.5s');
  assert.equal(p.resCharge, 31, 'no more Resonance after domain ends');
});

test('glacial_lance pierces 20 blocks and shatters into a 4.5-block permafrost ring on first hit', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_glacial_lance');

  const first = realm.mobs.spawn('stonegnawer', 10.5, GROUND, 0.5)!;
  const ringFoe = realm.mobs.spawn('stonegnawer', 10.5, GROUND, 4.0)!; // 3.5 blocks from first hit
  const pierceBehind = realm.mobs.spawn('stonegnawer', 18.5, GROUND, 0.5)!;
  const far = realm.mobs.spawn('stonegnawer', 25.5, GROUND, 0.5)!;
  for (const m of [first, ringFoe, pierceBehind, far]) m.hp = m.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'glacial_lance', 0x70e8ff));
  assert.ok(first.hp < 2000 && pierceBehind.hp < 2000, 'lance should pierce both inline hostiles within 20 blocks');
  assert.ok(ringFoe.hp < 2000, 'permafrost ring should shatter around first hit within 4.5 blocks');
  assert.ok((ringFoe.st & MS_PIN) !== 0 && (ringFoe.st & MS_LOOSE) !== 0, 'permafrost ring should pin and loosen');
  assert.equal(far.hp, 2000, 'hostile beyond 20 blocks should be untouched');
});

test('aurora_shroud grants 4.0s +55% DR veil and glacial thorns chill retaliation', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_aurora_shroud');

  const attacker = realm.mobs.spawn('stonegnawer', 3.5, GROUND, 0.5)!;
  attacker.hp = attacker.maxHp = 2000;

  assert.equal(auroraShroudDamageMul(p), 1.0);
  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'aurora_shroud', 0x64f4e8));
  assert.equal(getSkillState(p).shroudT, 4.0);
  assert.equal(auroraShroudDamageMul(p), 0.45, 'shroud should grant 55% damage reduction (0.45x taken)');

  const hpAfterCast = attacker.hp;
  assert.equal(applyAuroraShroudRetaliation(sim, p, attacker), true);
  assert.ok(attacker.hp < hpAfterCast, 'thorns retaliation should damage attacker');
  assert.ok((attacker.st & MS_PIN) !== 0 && (attacker.st & MS_LOOSE) !== 0, 'thorns retaliation should chill attacker');

  // Verify live hurtPlayer hook applies 0.45x DR and thorns retaliation cleanly
  const attacker2 = realm.mobs.spawn('stonegnawer', 3.5, GROUND, 1.5)!;
  attacker2.hp = attacker2.maxHp = 2000;
  p.stats.hp = p.stats.maxHp = 200;
  p.stats.hurtT = 0;
  const tookShrouded = hurtPlayer(sim, p, 100, attacker2.x, attacker2.z, 'Test', attacker2, 0, 'edge');
  assert.ok(tookShrouded > 0 && tookShrouded <= 50, `shrouded hurtPlayer should cut 100 dmg to ~45 (got ${tookShrouded})`);
  assert.ok(attacker2.hp < 2000 && (attacker2.st & MS_PIN) !== 0, 'hurtPlayer should trigger aurora shroud thorns retaliation');

  tickActiveSkills(sim, 4.1);
  assert.equal(getSkillState(p).shroudT, 0);
  assert.equal(auroraShroudDamageMul(p), 1.0);
  assert.equal(applyAuroraShroudRetaliation(sim, p, attacker), false);
});

test('volcanic_spire erupts 3 staggered magma spires forward along aim line launching foes skyward', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_volcanic_spire');

  const m1 = realm.mobs.spawn('bog_lurker', 4.0, GROUND, 0.5)!;
  const m2 = realm.mobs.spawn('bog_lurker', 8.0, GROUND, 0.5)!;
  const m3 = realm.mobs.spawn('bog_lurker', 12.0, GROUND, 0.5)!;
  for (const m of [m1, m2, m3]) m.hp = m.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'volcanic_spire', 0xff5a24));
  assert.ok(m1.hp < 2000 && m1.vy >= 8.5 && (m1.st & MS_BURN) !== 0, 'spire 1 erupts immediately');
  assert.equal(m2.hp, 2000, 'spire 2 waits for stagger');
  assert.equal(m3.hp, 2000, 'spire 3 waits for stagger');

  tickActiveSkills(sim, 0.23);
  assert.ok(m2.hp < 2000 && m2.vy >= 8.5, 'spire 2 erupts at 0.22s');
  assert.equal(m3.hp, 2000);

  tickActiveSkills(sim, 0.23);
  assert.ok(m3.hp < 2000 && m3.vy >= 8.5 && (m3.st & MS_BURN) !== 0, 'spire 3 erupts at 0.44s');
});

test('thunder_step blinks 11 blocks forward leaving a chain-lightning arc across every foe in path', () => {
  const { sim, p, ev, sent } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_thunder_step');

  const mid1 = realm.mobs.spawn('stonegnawer', 4.5, GROUND, 0.5)!;
  const mid2 = realm.mobs.spawn('stonegnawer', 9.5, GROUND, 1.5)!;
  const sideFar = realm.mobs.spawn('stonegnawer', 5.5, GROUND, 9.5)!;
  for (const m of [mid1, mid2, sideFar]) m.hp = m.maxHp = 2000;

  sim.tick = 120;
  ev.length = 0;
  sent.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'thunder_step', 0x58d8ff));
  assert.ok(p.body.x > 11.0, `expected ~11-block blink forward, got x=${p.body.x}`);
  assert.equal(p.dashIframeTick, 120 + Math.round(0.4 / STEP));
  assert.ok(sent.some(([, m]) => m.t === 'tp'));
  assert.ok(mid1.hp < 2000 && mid2.hp < 2000, 'lightning arc should hit every hostile along path');
  assert.ok((mid1.st & MS_LOOSE) !== 0 && (mid2.st & MS_LOOSE) !== 0);
  assert.equal(sideFar.hp, 2000, 'hostile outside arc corridor should be untouched');
});

test('gravity_well opens 3.5s dark-core vortex 7 blocks ahead pulling foes inward and pulsing every 0.6s', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_gravity_well');

  const mob = realm.mobs.spawn('stonegnawer', 13.5, GROUND, 0.5)!;
  mob.hp = mob.maxHp = 3000;
  const boss = realm.mobs.spawn('b_colossus', 11.5, GROUND, 0.5)!;
  boss.hp = boss.maxHp = 5000;
  const bossStartX = boss.x;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'gravity_well', 0x8c4eff));

  const centerX = 7.5;
  const distBefore = Math.abs(mob.x - centerX);
  for (let i = 0; i < 6; i++) tickActiveSkills(sim, 0.6);
  assert.ok(Math.abs(mob.x - centerX) < distBefore - 2.0, 'gravity_well should pull non-boss inward');
  assert.equal(boss.x, bossStartX, 'boss should not be displaced');
  assert.ok(mob.hp < 3000 && boss.hp < 5000, '0.6s rift pulses should damage foes inside vortex');

  const hpEnd = mob.hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(mob.hp, hpEnd, 'gravity_well should expire after 3.5s');
});

test('crimson_blossom sweeps 6-petal razor bloom around caster and heals 8% max HP per foe struck', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_crimson_blossom');

  const f1 = realm.mobs.spawn('stonegnawer', 4.5, GROUND, 0.5)!;
  const f2 = realm.mobs.spawn('stonegnawer', -4.5, GROUND, 0.5)!;
  const f3 = realm.mobs.spawn('stonegnawer', 0.5, GROUND, 5.5)!;
  const far = realm.mobs.spawn('stonegnawer', 12.5, GROUND, 0.5)!;
  for (const m of [f1, f2, f3, far]) m.hp = m.maxHp = 2000;

  p.stats.hp = 40; // maxHp = 100 -> 8% * 3 = +24 HP -> 64
  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'crimson_blossom', 0xff3868));
  assert.ok(f1.hp < 2000 && f2.hp < 2000 && f3.hp < 2000);
  assert.equal(far.hp, 2000);
  assert.equal(p.stats.hp, 40 + Math.round(p.stats.maxHp * 0.08) * 3, 'should heal 8% max HP per foe struck');
});

test('jade_tempest summons a forward-traveling 16-block twin-cyclone corridor lifting and shredding enemies', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_jade_tempest');

  const near = realm.mobs.spawn('stonegnawer', 3.0, GROUND, 0.5)!;
  const far = realm.mobs.spawn('stonegnawer', 15.0, GROUND, 0.5)!;
  near.hp = near.maxHp = 2000;
  far.hp = far.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'jade_tempest', 0x34f0a8));
  assert.ok(near.hp < 2000 && near.vy >= 7.0, 'near foe should be lifted & shredded immediately');
  assert.equal(far.hp, 2000, 'far foe waits for traveling cyclones');

  for (let i = 0; i < 6; i++) tickActiveSkills(sim, 0.2);
  assert.ok(far.hp < 2000 && far.vy >= 7.0, 'traveling twin cyclones should lift & shred foe at 15 blocks');
});

test('mirror_aegis manifests 3.2s crystal barrier absorbing next heavy hit and firing 5 refracted prism counter-bolts', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_mirror_aegis');

  const attacker = realm.mobs.spawn('bog_lurker', 4.5, GROUND, 0.5)!;
  attacker.hp = attacker.maxHp = 2000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'mirror_aegis', 0x90f2ff));
  assert.equal(getSkillState(p).mirrorT, 3.2);

  // Triggered seamlessly through consumeSolarAegis (used by player hurt path)
  const absorbed = consumeSolarAegis(sim, p, attacker);
  assert.equal(absorbed, true);
  assert.equal(getSkillState(p).mirrorT, 0);
  assert.equal(realm.proj.alive, 5, 'mirror_aegis should fire 5 refracted prismray counter-bolts');
  assert.ok(attacker.hp < 2000, 'counter-refraction should strike attacker');
  assert.equal(consumeMirrorAegis(sim, p, attacker), false, 'barrier already consumed');

  // Verify natural expiry after 3.2s
  tickActiveSkills(sim, 13.5);
  p.stats.mana = p.stats.maxMana;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.equal(getSkillState(p).mirrorT, 3.2);
  tickActiveSkills(sim, 3.3);
  assert.equal(getSkillState(p).mirrorT, 0);
});

test('solar_pillar calls down 5.5-block molten sun-forge beam with sustained searing ticks & heavy scorch', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_solar_pillar');

  const foe = realm.mobs.spawn('bog_lurker', 12.5, GROUND, 0.5)!;
  const outside = realm.mobs.spawn('bog_lurker', 20.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 5000;
  outside.hp = outside.maxHp = 5000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'solar_pillar', 0xff9424));
  const hpAfterImpact = foe.hp;
  assert.ok(hpAfterImpact < 5000 && (foe.st & MS_BURN) !== 0, 'initial pillar slam should sear & scorch target');
  assert.equal(outside.hp, 5000);

  for (let i = 0; i < 6; i++) tickActiveSkills(sim, 0.4);
  assert.ok(foe.hp < hpAfterImpact - 100, 'sustained searing ticks should heavily damage target');

  const hpEnd = foe.hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(foe.hp, hpEnd, 'solar_pillar should finish after 2.4s');
});

test('void_rift_cut tears an 18-block rift line and detonates 0.45s later in a high-crit eclipse rupture', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_void_rift_cut');

  const m1 = realm.mobs.spawn('stonegnawer', 6.5, GROUND, 0.5)!;
  const m2 = realm.mobs.spawn('stonegnawer', 16.5, GROUND, 0.5)!;
  const far = realm.mobs.spawn('stonegnawer', 22.5, GROUND, 0.5)!;
  for (const m of [m1, m2, far]) m.hp = m.maxHp = 3000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'void_rift_cut', 0xc83cff));
  const m1AfterMark = m1.hp;
  const m2AfterMark = m2.hp;
  assert.ok(m1AfterMark < 3000 && m2AfterMark < 3000, 'initial slash should mark foes along 18-block line');
  assert.equal(far.hp, 3000);

  tickActiveSkills(sim, 0.3);
  assert.equal(m1.hp, m1AfterMark, 'rupture waits for 0.45s');

  tickActiveSkills(sim, 0.2);
  assert.ok(m1AfterMark - m1.hp > 100 && m2AfterMark - m2.hp > 100, '0.45s eclipse rupture should deal massive crit burst');
  assert.equal(far.hp, 3000);
});

test('comet_barrage launches 6 homing azure-gold star-comets in rapid staggered salvos within 18 blocks', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_comet_barrage');

  const foe = realm.mobs.spawn('bog_lurker', 14.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 3000;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'comet_barrage', 0x5cc8ff));
  assert.equal(realm.proj.alive, 2, 'salvo 1 fires 2 homing star-comets immediately');

  tickActiveSkills(sim, 0.19);
  assert.equal(realm.proj.alive, 4, 'salvo 2 fires 2 more homing star-comets');

  tickActiveSkills(sim, 0.19);
  assert.equal(realm.proj.alive, 6, 'salvo 3 completes all 6 homing azure-gold star-comets');
  const activeProj = realm.proj.list.filter((pr) => pr.active);
  assert.ok(activeProj.every((pr) => pr.key === 'cairnstar' && pr.homing >= 10));
});

test('abyssal_crown crowns caster for 5.0s with 4 orbiting blades lancing foes & granting +4 Resonance per hit', () => {
  const { sim, p, ev } = rig();
  const realm = sim.realms[0];
  learnActiveSkill(sim, p, 'scroll_abyssal_crown');

  const foe = realm.mobs.spawn('stonegnawer', 9.5, GROUND, 0.5)!;
  foe.hp = foe.maxHp = 6000;
  p.resCharge = 10;

  ev.length = 0;
  assert.equal(castActiveSkill(sim, p, 1, 0, 0).ok, true);
  assert.ok(hasArt(ev, 'abyssal_crown', 0xe02858));

  tickActiveSkills(sim, 0.5);
  assert.ok(foe.hp < 6000, 'first orbital blade lance should strike at 0.5s');
  assert.equal(p.resCharge, 14, 'each blade hit grants +4 Resonance (10 -> 14)');
  assert.equal(realm.proj.alive, 1, 'blade lance fires a piercing moonblade projectile');

  for (let i = 0; i < 9; i++) tickActiveSkills(sim, 0.5);
  assert.equal(p.resCharge, 50, '10 hits over 5.0s should grant +40 Resonance (10 -> 50)');

  const hpEnd = foe.hp;
  tickActiveSkills(sim, 1.0);
  assert.equal(foe.hp, hpEnd, 'abyssal_crown should end after 5.0s');
  assert.equal(p.resCharge, 50, 'no Resonance gained after crown expires');
});
