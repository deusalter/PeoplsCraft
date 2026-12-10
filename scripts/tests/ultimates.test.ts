// WuWa Liberation-style Weapon Resonance Ultimates: resonance charge, class mapping, cast effects, and deterministic pulses.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { ITEMS, item } from '../../src/data/items';
import { MS_LOOSE } from '../../src/data/states';
import type { S2C } from '../../src/net/protocol';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Scope, type Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import {
  type PendingUlt,
  ULT_IFRAME_TICKS,
  ULT_MAX,
  castUltimate,
  gainResonance,
  tickUltimates,
  ultKindFor,
} from '../../src/sim/ultimates';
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
  format: 2, id: 'u', name: 'UltTest', seed: 11, seedText: '11', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 0, rnd: 54321, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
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
  return { sim, store, p, ev, sent };
}

const keyOf = (f: (d: ReturnType<typeof item>) => boolean): string => [...ITEMS.values()].find(f)!.key;
const SWORD = keyOf((d) => !!d.weapon && d.weapon.style === 'melee' && !d.tool && !['thorn_lash', 'prism_lash', 'sovereign_lash'].includes(d.key));
const BOW = keyOf((d) => d.weapon?.style === 'ranged');
const STAFF = keyOf((d) => d.weapon?.style === 'magic');
const TOTEM = keyOf((d) => d.weapon?.style === 'summon');

const hold = (p: SimPlayer, k: string): void => {
  p.inv.slots[0] = { k, n: 1 };
  p.inv.sel = 0;
  p.inv.touch();
  p.stats.recompute(p.inv);
};

const setCharge = (p: SimPlayer, v: number): void => {
  (p as SimPlayer & { resCharge?: number }).resCharge = v;
};
const getCharge = (p: SimPlayer): number => (p as SimPlayer & { resCharge?: number }).resCharge ?? 0;

test('gainResonance clamps to 100 and signals justReady only once; ultKindFor maps all 4 classes + command whips', () => {
  assert.deepEqual(gainResonance(0, 40), { next: 40, justReady: false });
  assert.deepEqual(gainResonance(40, 60), { next: ULT_MAX, justReady: true });
  assert.deepEqual(gainResonance(100, 25), { next: ULT_MAX, justReady: false });
  assert.deepEqual(gainResonance(85, 50), { next: ULT_MAX, justReady: true });
  assert.deepEqual(gainResonance(10, -25), { next: 0, justReady: false });

  assert.equal(ultKindFor('melee', SWORD), 'judgment');
  assert.equal(ultKindFor(undefined, undefined), 'judgment');
  assert.equal(ultKindFor('ranged', BOW), 'starfall');
  assert.equal(ultKindFor('magic', STAFF), 'singularity');
  assert.equal(ultKindFor('summon', TOTEM), 'stampede');
  assert.equal(ultKindFor('melee', 'thorn_lash'), 'stampede');
  assert.equal(ultKindFor('melee', 'prism_lash'), 'stampede');
  assert.equal(ultKindFor('melee', 'sovereign_lash'), 'stampede');
});

test('judgment ultimate dashes player forward, grants i-frames, cleaves corridor mobs, and triggers 0.42s Judgment-Cut detonation', () => {
  const r = rig(), { sim, p, ev, sent } = r;
  const realm = sim.realms[0];
  hold(p, SWORD);

  // Refused without charge (unless creative)
  setCharge(p, 99);
  assert.equal(castUltimate(sim, p, 1, 0, 0), null);

  // Spawn high-HP stonegnawer (takes MS_LOOSE) along the +X slash corridor
  const mob = realm.mobs.spawn('stonegnawer', 4.5, GROUND, 0.5)!;
  mob.hp = mob.maxHp = 2000;
  const startHp = mob.hp;

  sim.tick = 100;
  setCharge(p, ULT_MAX);
  ev.length = 0; sent.length = 0;

  const u = castUltimate(sim, p, 1, 0, 0);
  assert.ok(u, 'judgment ultimate cast should succeed');
  assert.equal(u.kind, 'judgment');
  assert.equal(u.pulses, 1);
  assert.equal(u.timer, 0.42);
  assert.equal(getCharge(p), 0);
  assert.equal(p.dashIframeTick, 100 + ULT_IFRAME_TICKS);
  assert.ok(p.body.x > 6.5, `expected forward dash up to 7 blocks, got x=${p.body.x}`);
  assert.ok(sent.some(([, m]) => m.t === 'tp'), 'dash should emit sendTp');

  // Verify structured FX, camera shake, and sound
  assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'ult' && (e as unknown[])[1] === 0), 'should emit ult FX for judgment');
  assert.ok(ev.some(([, e]) => e[0] === 'k' && e[1] === 0.42), 'should emit 0.42 camera shake');
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'ult_judgment'), 'should emit ult_judgment sound');

  // Corridor mob should be cleaved + loosened immediately
  const afterSlashHp = mob.hp;
  assert.ok(afterSlashHp < startHp, 'opening cleave should damage corridor mob');
  assert.ok((mob.st & MS_LOOSE) !== 0, 'opening cleave should apply MS_LOOSE');

  // Before 0.42s, delayed Judgment-Cut has not detonated yet
  const list: PendingUlt[] = [u];
  tickUltimates(sim, list, 0.2);
  assert.equal(list.length, 1);
  assert.equal(mob.hp, afterSlashHp);

  // Crossing 0.42s triggers the massive 3.8x crit detonation and removes the pending ult
  tickUltimates(sim, list, 0.25);
  assert.equal(list.length, 0);
  const slashDmg = startHp - afterSlashHp;
  const detDmg = afterSlashHp - mob.hp;
  assert.ok(detDmg > slashDmg, `delayed 3.8x Judgment-Cut (${detDmg}) should exceed 2.2x cleave (${slashDmg})`);
});

test('starfall rains cascading sky projectiles across 6 pulses; singularity pulls and detonates Supernova; stampede heals, surges minions, and fires astral pulses', () => {
  // 1. Starfall (ranged)
  {
    const r = rig(), { sim, p, ev } = r;
    const realm = sim.realms[0];
    hold(p, BOW);
    const foe = realm.mobs.spawn('bog_lurker', 10.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;
    setCharge(p, ULT_MAX);
    ev.length = 0;

    const u = castUltimate(sim, p, 1, 0, 0);
    assert.ok(u);
    assert.equal(u.kind, 'starfall');
    assert.equal(u.pulses, 6);
    assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'ult' && (e as unknown[])[1] === 1));
    assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'ult_starfall'));

    const list: PendingUlt[] = [u];
    const startHp = foe.hp;
    let totalSpawned = 0;
    for (let step = 0; step < 6; step++) {
      const before = realm.proj.alive;
      tickUltimates(sim, list, 0.181);
      totalSpawned += realm.proj.alive - before;
    }
    assert.equal(list.length, 0);
    assert.equal(totalSpawned, 18, '6 pulses x 3 sky projectiles = 18 projectiles');
    // Verify projectiles are piercing prismray / cairnstar spawned at sky height moving downward
    let skyPiercing = 0;
    for (let i = 0; i < realm.proj.hi; i++) {
      const pr = realm.proj.list[i];
      if (!pr.active) continue;
      assert.ok(pr.key === 'prismray' || pr.key === 'cairnstar');
      assert.equal(pr.pierce, true);
      assert.ok(pr.y >= GROUND + 13.5 && pr.vy < -20);
      skyPiercing++;
    }
    assert.equal(skyPiercing, 18);
    assert.ok(foe.hp < startHp, 'starfall AoE splash should damage foe in target zone');
  }

  // 2. Singularity (magic)
  {
    const r = rig(), { sim, p, ev } = r;
    const realm = sim.realms[0];
    hold(p, STAFF);
    p.stats.mana = 10;
    const foe = realm.mobs.spawn('bog_lurker', 15.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 3000;
    setCharge(p, ULT_MAX);
    ev.length = 0;

    const u = castUltimate(sim, p, 1, 0, 0);
    assert.ok(u);
    assert.equal(u.kind, 'singularity');
    assert.equal(u.pulses, 4);
    assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'ult' && (e as unknown[])[1] === 2));
    assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'ult_singularity'));

    // Place a second hostile 6 blocks away from singularity center to verify inward pull
    const outer = realm.mobs.spawn('gloomshade', u.x + 6, GROUND, u.z)!;
    outer.hp = outer.maxHp = 3000;
    const distBefore = Math.hypot(outer.x - u.x, outer.z - u.z);
    const hpBefore = outer.hp;

    const list: PendingUlt[] = [u];
    // Run pulses 1-3 (pull ticks)
    for (let i = 0; i < 3; i++) tickUltimates(sim, list, 0.221);
    assert.equal(list.length, 1);
    assert.equal(u.pulses, 1);
    const distAfterPull = Math.hypot(outer.x - u.x, outer.z - u.z);
    assert.ok(distAfterPull < distBefore, `singularity pull should yank hostile inward (${distBefore} -> ${distAfterPull})`);
    const hpAfterPull = outer.hp;
    assert.ok(hpAfterPull < hpBefore, 'singularity pull ticks should deal damage');

    // Final pulse (pulse 4): Supernova Shockwave + BURST.slamRing + 25% Arm restore
    const manaBefore = p.stats.mana;
    ev.length = 0;
    tickUltimates(sim, list, 0.221);
    assert.equal(list.length, 0);
    assert.ok(hpAfterPull - outer.hp > (hpBefore - hpAfterPull) / 3, 'Supernova detonation should hit much harder than a pull tick');
    assert.ok(ev.some(([, e]) => e[0] === 'p' && e[1] === BURST.slamRing), 'Supernova should emit BURST.slamRing');
    assert.ok(p.stats.mana >= manaBefore + p.stats.maxMana * 0.25 - 1e-6, 'Supernova should restore 25% Arm (mana)');
  }

  // 3. Stampede (summon / command whip)
  {
    const r = rig(), { sim, p, ev } = r;
    const realm = sim.realms[0];
    hold(p, 'sovereign_lash');
    p.stats.hp = 40;
    p.stats.mana = 5;
    const minion = realm.mobs.spawn('m_shardling', 0.5, GROUND + 1, 0.5)!;
    minion.owner = p.id;
    const foe = realm.mobs.spawn('bog_lurker', 12.5, GROUND, 0.5)!;
    foe.hp = foe.maxHp = 2000;
    p.modes.creative = true; // also verifies creative bypasses resCharge check
    setCharge(p, 0);
    ev.length = 0;

    const u = castUltimate(sim, p, 1, 0, 0);
    assert.ok(u);
    assert.equal(u.kind, 'stampede');
    assert.equal(u.pulses, 4);
    assert.ok(ev.some(([, e]) => (e as unknown[])[0] === 'ult' && (e as unknown[])[1] === 3));
    assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'ult_stampede'));
    assert.ok(p.stats.hp >= 40 + Math.round(p.stats.maxHp * 0.3), 'stampede should heal +30% maxHp');
    assert.ok(p.stats.mana >= 5 + p.stats.maxMana * 0.35 - 1e-6, 'stampede should restore +35% maxMana');
    const minionSpeed = Math.hypot(minion.vx, minion.vy, minion.vz);
    assert.ok(minionSpeed >= 15.9, `owned minion should launch at speed 16, got ${minionSpeed}`);
    assert.equal(minion.target, foe);

    const list: PendingUlt[] = [u];
    for (let i = 0; i < 4; i++) tickUltimates(sim, list, 0.251);
    assert.equal(list.length, 0);
    let homingBlades = 0;
    for (let i = 0; i < realm.proj.hi; i++) {
      const pr = realm.proj.list[i];
      if (pr.active && pr.key === 'moonblade' && pr.homing > 0) homingBlades++;
    }
    assert.ok(homingBlades >= 4, `expected homing astral blades from 4 pulses, got ${homingBlades}`);
  }
});
