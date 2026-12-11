/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
/// <reference types="vite/client" />
// Unit & integration tests for the Pooled 3D Creature, Elder & Boss Death Dissolve / Soul-Mote Ascension VFX.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { EntityStore, type EntityHost } from '../../src/client/entities';
import { Session } from '../../src/client/session';
import { MOB_LIST, mob } from '../../src/data/mobs';
import { MF_GROUND, type S2C, rpgEmpty } from '../../src/net/protocol';
import { encodeSnapshot, type Snapshot } from '../../src/net/snapshot';
import type { Transport } from '../../src/net/transport';
import {
  BOSS_DEATH_PALETTES,
  DEATH_TIER_SPECS,
  DeathFxView,
  MAX_DEATH_BURSTS,
  MAX_DEATH_HDR,
  resolveDeathPalette,
} from '../../src/render/deathFx';
import type { ItemModels } from '../../src/render/itemModel';

const STEP = 1 / 60;
const MS = 1000 / 60;

const TWELVE_BOSS_KEYS = [
  'b_colossus',
  'b_maw',
  'b_warden',
  'b_sporemother',
  'b_regent',
  'b_luminarch',
  'b_hart',
  'b_sovereign',
  'b_harrier',
  'b_seraph',
  'b_abyssal',
  'b_arbiter',
] as const;

test('source-level and runtime geometry audit: zero BoxGeometry anywhere in deathFx', () => {
  const srcPath = path.resolve(process.cwd(), 'src/render/deathFx.ts');
  const source = fs.readFileSync(srcPath, 'utf8');
  assert.equal(source.includes('BoxGeometry'), false, 'src/render/deathFx.ts must never reference BoxGeometry');
  assert.equal(source.includes('AdditiveBlending'), false, 'src/render/deathFx.ts must never use AdditiveBlending');

  const fx = new DeathFxView();
  let meshCount = 0;
  fx.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      assert.equal(obj.geometry instanceof THREE.BoxGeometry, false, 'mesh must not use BoxGeometry');
      assert.notEqual(obj.geometry.type, 'BoxGeometry', 'geometry type must not be BoxGeometry');
      const pos = obj.geometry.getAttribute('position');
      assert.ok(pos && pos.count >= 24, `sculpted geometry must have rich vertex count (got ${pos?.count ?? 0})`);
    }
  });
  assert.ok(meshCount >= 5, 'expected instanced shard/mote meshes plus pooled ribbons, rings, and pillars');
  assert.ok(fx.shardMesh instanceof THREE.InstancedMesh, 'ash shards render via InstancedMesh');
  assert.ok(fx.moteMesh instanceof THREE.InstancedMesh, 'soul motes render via InstancedMesh');
  fx.dispose();
});

test('all materials enforce NormalBlending and strict HDR <= 2.0 across uniforms, attributes, and GLSL', () => {
  const fx = new DeathFxView();
  assert.equal(MAX_DEATH_HDR, 2.0, 'MAX_DEATH_HDR must be strictly 2.0');

  // Spawn extreme bright white/neon bursts across all three tiers
  fx.spawn({ x: 0, y: 10, z: 0, tier: 'mob', primaryHex: 0xffffff, rimHex: 0xffffff });
  fx.spawn({ x: 5, y: 10, z: 0, tier: 'elder', mobKey: 'elder_shard', primaryHex: 0xffffff, rimHex: 0xffffff });
  fx.spawn({ x: -5, y: 10, z: 0, tier: 'boss', mobKey: 'b_arbiter', primaryHex: 0xffffff, rimHex: 0xffffff });
  fx.update(0.35, 1.2);

  let matCount = 0;
  fx.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      matCount++;
      assert.equal(mat.blending, THREE.NormalBlending, 'every material must use NormalBlending');
      assert.equal(mat.transparent, true, 'death VFX materials must be transparent');
      assert.equal(mat.depthWrite, false, 'death VFX materials must disable depthWrite');
      assert.equal(mat.toneMapped, false, 'HDR shaders must set toneMapped: false');

      if (mat instanceof THREE.ShaderMaterial) {
        assert.ok(
          mat.fragmentShader.includes('min(col, vec3(2.0))'),
          'every fragment shader must clamp output RGB <= 2.0',
        );
        for (const [k, u] of Object.entries(mat.uniforms)) {
          if (u.value instanceof THREE.Color) {
            const c = u.value;
            assert.ok(
              c.r <= MAX_DEATH_HDR + 1e-6 && c.g <= MAX_DEATH_HDR + 1e-6 && c.b <= MAX_DEATH_HDR + 1e-6,
              `uniform ${k} exceeded MAX_DEATH_HDR: (${c.r}, ${c.g}, ${c.b})`,
            );
            assert.ok(c.r >= 0 && c.g >= 0 && c.b >= 0, `uniform ${k} must be non-negative`);
          }
        }
      }
    }
  });
  assert.ok(matCount >= 5, 'audited all materials');

  // Verify instanced RGB color attributes never exceed MAX_DEATH_HDR
  for (const mesh of [fx.shardMesh, fx.moteMesh]) {
    assert.ok(mesh.count > 0, 'instanced mesh should have active instances');
    for (const attrName of ['aPrimary', 'aRim', 'aCore']) {
      const attr = mesh.geometry.getAttribute(attrName) as THREE.InstancedBufferAttribute;
      assert.ok(attr, `missing instanced attribute ${attrName}`);
      const arr = attr.array as Float32Array;
      for (let i = 0; i < mesh.count * 3; i++) {
        assert.ok(
          arr[i] >= 0 && arr[i] <= MAX_DEATH_HDR + 1e-6,
          `${attrName}[${i}] = ${arr[i]} exceeded MAX_DEATH_HDR`,
        );
      }
    }
  }
  fx.dispose();
});

test('pooling recycles oldest burst cleanly past poolCapacity without growing scene children or leaking', () => {
  const fx = new DeathFxView();
  const initialChildren = fx.group.children.length;
  assert.equal(fx.poolCapacity, MAX_DEATH_BURSTS);

  // Spawn well beyond poolCapacity with mixed tiers
  const totalSpawns = MAX_DEATH_BURSTS + 10;
  for (let i = 0; i < totalSpawns; i++) {
    const tier = i % 7 === 0 ? 'boss' : i % 3 === 0 ? 'elder' : 'mob';
    const ok = fx.spawn({
      x: i * 2,
      y: 64,
      z: -i,
      tier,
      mobKey: tier === 'boss' ? 'b_maw' : tier === 'elder' ? 'elder_shade' : 'woolback',
      seed: i + 1,
    });
    assert.equal(ok, true);
    fx.update(0.02, i * 0.02);
  }

  assert.equal(fx.group.children.length, initialChildren, 'scene children count must stay constant (fixed pool)');
  assert.equal(fx.activeCount, MAX_DEATH_BURSTS, 'active bursts capped cleanly at poolCapacity');

  // Advance time past the longest tier duration (boss = 2.8s) in small steps
  for (let i = 0; i < 65; i++) {
    fx.update(0.05, 5 + i * 0.05);
  }

  assert.equal(fx.activeCount, 0, 'zero leaked active burst slots after durations expire');
  assert.equal(fx.activeShardCount, 0, 'zero leaked shard instances');
  assert.equal(fx.activeMoteCount, 0, 'zero leaked mote instances');
  assert.equal(fx.shardMesh.visible, false, 'shardMesh hidden when idle');
  assert.equal(fx.moteMesh.visible, false, 'moteMesh hidden when idle');

  let visibleMeshes = 0;
  fx.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.visible) visibleMeshes++;
  });
  assert.equal(visibleMeshes, 0, 'every pooled mesh is hidden when idle');
  fx.dispose();
});

test('distinct tier scaling (boss > elder > mob) and signature palette resolution', () => {
  const mobSpec = DEATH_TIER_SPECS.mob;
  const elderSpec = DEATH_TIER_SPECS.elder;
  const bossSpec = DEATH_TIER_SPECS.boss;

  assert.ok(mobSpec.duration >= 0.65 && mobSpec.duration <= 0.75, `mob duration ${mobSpec.duration}s in 0.65..0.75s`);
  assert.ok(elderSpec.duration >= 1.5 && elderSpec.duration <= 1.7, `elder duration ${elderSpec.duration}s around 1.6s`);
  assert.ok(bossSpec.duration >= 2.7 && bossSpec.duration <= 2.9, `boss duration ${bossSpec.duration}s around 2.8s`);

  assert.ok(bossSpec.duration > elderSpec.duration && elderSpec.duration > mobSpec.duration);
  assert.ok(bossSpec.shardCount > elderSpec.shardCount && elderSpec.shardCount > mobSpec.shardCount);
  assert.ok(bossSpec.ribbonCount > elderSpec.ribbonCount && elderSpec.ribbonCount > mobSpec.ribbonCount);
  assert.ok(bossSpec.moteCount > elderSpec.moteCount && elderSpec.moteCount > mobSpec.moteCount);
  assert.ok(bossSpec.ringCount > elderSpec.ringCount && elderSpec.ringCount > mobSpec.ringCount);
  assert.ok(bossSpec.ascendHeight > elderSpec.ascendHeight && elderSpec.ascendHeight > mobSpec.ascendHeight);
  assert.equal(mobSpec.hasPillar, false);
  assert.equal(elderSpec.hasPillar, false);
  assert.equal(bossSpec.hasPillar, true);

  // Runtime burst inspection confirms tier ordering
  const fx = new DeathFxView();
  fx.spawn({ x: 0, y: 0, z: 0, tier: 'mob', mobKey: 'woolback', dim: 0 });
  fx.spawn({ x: 10, y: 0, z: 0, tier: 'elder', mobKey: 'elder_thorn', dim: 0 });
  fx.spawn({ x: 20, y: 0, z: 0, tier: 'boss', mobKey: 'b_luminarch', dim: 2 });
  fx.update(0.3, 0.3);

  const byTier = new Map(fx.activeBursts.map((b) => [b.tier, b]));
  const bm = byTier.get('mob')!;
  const be = byTier.get('elder')!;
  const bb = byTier.get('boss')!;
  assert.ok(bb.duration > be.duration && be.duration > bm.duration);
  assert.ok(bb.shardCount > be.shardCount && be.shardCount > bm.shardCount);
  assert.ok(bb.ribbonCount > be.ribbonCount && be.ribbonCount > bm.ribbonCount);
  assert.ok(bb.moteCount > be.moteCount && be.moteCount > bm.moteCount);
  assert.ok(bb.ringCount > be.ringCount && be.ringCount > bm.ringCount);
  assert.ok(bb.ascendHeight > be.ascendHeight && be.ascendHeight > bm.ascendHeight);
  assert.equal(bb.hasPillar, true);
  assert.equal(be.hasPillar, false);
  assert.equal(bm.hasPillar, false);
  fx.dispose();

  // All 12 bosses have dedicated signature palettes
  const seenPrimary = new Set<number>();
  for (const key of TWELVE_BOSS_KEYS) {
    assert.ok(BOSS_DEATH_PALETTES[key], `missing BOSS_DEATH_PALETTES entry for ${key}`);
    const pal = resolveDeathPalette(key, 'boss', 0);
    assert.equal(pal.primaryHex, BOSS_DEATH_PALETTES[key].primaryHex);
    assert.equal(pal.rimHex, BOSS_DEATH_PALETTES[key].rimHex);
    assert.ok(pal.coreHex < 0x303030, `boss ${key} core should remain dark obsidian`);
    seenPrimary.add(pal.primaryHex);
  }
  assert.ok(seenPrimary.size >= 10, 'bosses have distinct signature accent colors');

  // Elder palette maintains golden-emerald spirit identity
  const elderPal = resolveDeathPalette('elder_lurker', 'elder', 0);
  const er = (elderPal.primaryHex >> 16) & 255;
  const eg = (elderPal.primaryHex >> 8) & 255;
  assert.ok(eg > er, 'elder primary retains vibrant emerald-green channel');
  const rRim = (elderPal.rimHex >> 16) & 255;
  const gRim = (elderPal.rimHex >> 8) & 255;
  assert.ok(rRim > 180 && gRim > 180, 'elder rim retains warm golden radiance');

  // Mob realm palettes differ across Overworld (0), Hollows (1), and Skyrift (2)
  const pDim0 = resolveDeathPalette('woolback', 'mob', 0);
  const pDim1 = resolveDeathPalette('sporeling', 'mob', 1);
  const pDim2 = resolveDeathPalette('shardling', 'mob', 2);
  assert.notEqual(pDim0.rimHex, pDim1.rimHex);
  assert.notEqual(pDim1.primaryHex, pDim2.primaryHex);
  assert.notEqual(pDim0.primaryHex, pDim2.primaryHex);
});

test('EntityStore triggers deathFx.spawnFromMob on md how=1, skips how=0 despawn, and clears on dim change', () => {
  const tr: Transport = {
    kind: 'loopback',
    state: 'open',
    send() {},
    sendBin() {},
    onOpen: null,
    onMessage: null,
    onBinary: null,
    onClose: null,
    close() {},
  };
  const session = new Session(tr);
  const deathFx = new DeathFxView();
  const world = {
    getBlock: () => 0,
    ready: () => true,
    getLight: () => 0xf0,
    topY: () => 63,
    biomeAt: () => 0,
  };
  const host = {
    world,
    particles: { spawn() {}, alive: 0 },
    audio: { play() {} },
    player: { x: 0, y: 64, z: 0, shake() {} },
    gfx: { dayAmt: 1 },
    paused: false,
    time: 0,
    dim: 0,
    deathFx,
  } as unknown as EntityHost;
  const models = {
    isCube: () => true,
    get: () => new THREE.BufferGeometry(),
  } as unknown as ItemModels;

  const ents = new EntityStore(host, models);
  let now = 0;
  ents.clock = () => now;
  ents.connect(session);

  const deliver = (m: S2C | ArrayBuffer): void => {
    if (m instanceof ArrayBuffer) tr.onBinary!(m);
    else tr.onMessage!(m);
  };

  const welcome: S2C = {
    ...rpgEmpty(),
    t: 'welcome',
    proto: 1,
    boot: 1,
    you: { slot: 1, id: 'p1' },
    world: { name: 'T', seed: 7, seedText: '7', gen: 2 },
    dim: 0,
    pos: [0, 64, 0, 0, 0],
    tp: 0,
    tick: 100,
    clock: 0.2,
    flags: [],
    quest: 0,
    event: { a: null, k: 0, g: 0 },
    spawn: [0, 0],
    cfg: { cheats: true, simRadius: 5, viewMax: 12, maxPlayers: 8 },
    players: [],
  };
  deliver(welcome);
  session.pump();

  const sheepIdx = MOB_LIST.indexOf(mob('woolback'));
  const elderIdx = MOB_LIST.indexOf(mob('elder_shade'));
  const bossIdx = MOB_LIST.indexOf(mob('b_colossus'));
  assert.ok(sheepIdx >= 0 && elderIdx >= 0 && bossIdx >= 0);

  const pushSnap = (tick: number, mobs: Snapshot['mobs']): void => {
    now = tick * MS;
    const snap: Snapshot = {
      tick,
      ackMove: 0,
      ox: 0,
      oz: 0,
      tp: 0,
      hp: 100,
      hunger: 20,
      mana: 100,
      flags: 0,
      players: [],
      mobs,
    };
    deliver(encodeSnapshot(snap));
    session.pump();
  };

  // Spawn 3 entities: id=10 (mob, will die), id=11 (mob, will despawn how=0), id=12 (elder, will die), id=13 (boss, will die)
  pushSnap(104, [
    { id: 10, def: sheepIdx, x: 4, y: 64, z: 2, yaw: 0, flags: MF_GROUND, boss: null },
    { id: 11, def: sheepIdx, x: 8, y: 64, z: 2, yaw: 0, flags: MF_GROUND, boss: null },
    { id: 12, def: elderIdx, x: -6, y: 64, z: 4, yaw: 0, flags: MF_GROUND, boss: null },
    {
      id: 13,
      def: bossIdx,
      x: 12,
      y: 64,
      z: -6,
      yaw: 0,
      flags: MF_GROUND,
      boss: {
        hp: 420,
        maxHp: 420,
        phase: 0,
        kind: 0,
        running: false,
        wind: 0,
        strike: 0,
        pose: 0,
        aim: 0,
        rage: 0,
        open: 0,
        scale: 1,
        pitch: 0,
        roll: 0,
        ax: 0,
        ay: 0,
        az: 1,
        fxm: 0,
        age: 2,
      },
    },
  ]);
  ents.netTick(STEP);
  assert.equal(deathFx.activeCount, 0, 'no death VFX while creatures are alive');

  // Send md events: how=0 for id=11 (despawn), how=1 for id=10 (killed)
  deliver({ t: 'fx', l: [['md', 11, 0], ['md', 10, 1]] });
  session.pump();

  // Advance host ticks past interpolation delay so rt >= d.at (104)
  pushSnap(110, [
    { id: 12, def: elderIdx, x: -6, y: 64, z: 4, yaw: 0, flags: MF_GROUND, boss: null },
    {
      id: 13,
      def: bossIdx,
      x: 12,
      y: 64,
      z: -6,
      yaw: 0,
      flags: MF_GROUND,
      boss: {
        hp: 420,
        maxHp: 420,
        phase: 0,
        kind: 0,
        running: false,
        wind: 0,
        strike: 0,
        pose: 0,
        aim: 0,
        rage: 0,
        open: 0,
        scale: 1,
        pitch: 0,
        roll: 0,
        ax: 0,
        ay: 0,
        az: 1,
        fxm: 0,
        age: 2,
      },
    },
  ]);
  ents.netTick(STEP);

  assert.equal(deathFx.activeCount, 1, 'exactly 1 death burst triggered (how=1 fired, how=0 skipped)');
  assert.equal(deathFx.activeBursts[0].tier, 'mob');
  assert.equal(deathFx.activeBursts[0].mobKey, 'woolback');

  // Now kill elder (id=12) and boss (id=13) with how=1
  deliver({ t: 'fx', l: [['md', 12, 1], ['md', 13, 1]] });
  session.pump();
  pushSnap(116, []);
  ents.netTick(STEP);

  assert.equal(deathFx.activeCount, 3, 'mob + elder + boss bursts active');
  const tiers = new Set(deathFx.activeBursts.map((b) => b.tier));
  assert.deepEqual(tiers, new Set(['mob', 'elder', 'boss']));

  // Dimension change clears deathFx cleanly via clearNet()
  deliver({ t: 'tp', id: 2, dim: 1, x: 0, y: 64, z: 0, load: false });
  session.pump();
  assert.equal(deathFx.activeCount, 0, 'dimension change clears all active death VFX');

  deathFx.dispose();
});

test('clear() resets active state and dispose() frees every geometry and material cleanly', () => {
  const fx = new DeathFxView();
  fx.spawn({ x: 0, y: 0, z: 0, tier: 'boss', mobKey: 'b_abyssal' });
  fx.spawn({ x: 3, y: 0, z: 3, tier: 'elder', mobKey: 'elder_ray' });
  fx.update(0.25, 0.25);

  assert.equal(fx.activeCount, 2);
  assert.ok(fx.activeShardCount > 0);
  assert.ok(fx.activeMoteCount > 0);

  fx.clear();
  assert.equal(fx.activeCount, 0);
  assert.equal(fx.activeShardCount, 0);
  assert.equal(fx.activeMoteCount, 0);
  assert.equal(fx.shardMesh.visible, false);
  assert.equal(fx.moteMesh.visible, false);

  // Track unique geometries and materials owned by fx.group and verify every one gets dispose() called
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  fx.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geos.add(obj.geometry);
      const ml = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of ml) mats.add(m);
    }
  });

  let disposedGeos = 0;
  let disposedMats = 0;
  for (const g of geos) {
    const orig = g.dispose.bind(g);
    g.dispose = () => {
      disposedGeos++;
      orig();
    };
  }
  for (const m of mats) {
    const orig = m.dispose.bind(m);
    m.dispose = () => {
      disposedMats++;
      orig();
    };
  }

  fx.dispose();
  assert.equal(disposedGeos, geos.size, 'every unique BufferGeometry must be disposed');
  assert.equal(disposedMats, mats.size, 'every unique Material must be disposed');
  assert.equal(fx.spawn({ x: 0, y: 0, z: 0, tier: 'mob' }), false, 'spawn after dispose() returns false');
});
