// Discoverable Active Skills & Skill Scrolls: data integrity, learning/cycling/persistence,
// cast validation, all 8 weapon-independent skills, delayed phenomena, and Solar Aegis reflection.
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
  castActiveSkill,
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

test('ACTIVE_SKILLS table has 8 unique skills and clean lookups', () => {
  assert.equal(ACTIVE_SKILLS.length, 8);
  const keys = new Set<string>();
  const scrolls = new Set<string>();

  for (const s of ACTIVE_SKILLS) {
    assert.ok(!keys.has(s.key), `duplicate key ${s.key}`);
    assert.ok(!scrolls.has(s.scrollKey), `duplicate scrollKey ${s.scrollKey}`);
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
  assert.deepEqual(getSkillState(p), { learned: [], equipped: '', cd: 0, aegisT: 0 });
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
  });

  // learnAllActiveSkills populates all 8
  learnAllActiveSkills(r2.p);
  assert.equal(getSkillState(r2.p).learned.length, 8);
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
