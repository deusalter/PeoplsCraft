// Nighttime Starfall Meteor Shower & Crashed Meteorite Event — pure deterministic sim.
// Periodically streaks Fallen Star Shards down near active players and drops a halfway
// Major Astral Meteorite cluster guarded by Kajjot (`aether_wisp`) spirits.
import { B } from '../data/blocks';
import { ITEMS } from '../data/items';
import { BURST, type Fx } from './fx';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

const STAR_INTERVAL = 4.5;
const METEOR_TRIGGER_TIMER = 35;
const AUTO_STARFALL_CHANCE = 0.0025;
const TAU = Math.PI * 2;

export interface StarfallState {
  active: boolean;
  dim: number;
  timer: number;
  starCd: number;
  meteorDropped: boolean;
  starsSpawned: number;
}

/** Emit a starfall FX tuple (`['sf', kind, x, y, z, big]`), typed safely against Fx. */
function emitStarfallFx(sim: Sim, dim: number, kind: number, x: number, y: number, z: number, big: number): void {
  const ev = ['sf', kind, x, y, z, big] as unknown as Fx;
  sim.sink.emit({ dim }, ev);
}

function starItemKey(): string {
  return ITEMS.has('star_shard') ? 'star_shard' : 'mana_crystal';
}

function activePlayersOf(realm: Realm): SimPlayer[] {
  const list: SimPlayer[] = [];
  for (const p of realm.players) {
    if (active(p) && !p.stats.dead) list.push(p);
  }
  if (list.length > 0) return list;
  for (const p of realm.players) {
    if (!p.parked) list.push(p);
  }
  return list;
}

function surfaceY(realm: Realm, bx: number, bz: number, fallbackY: number): number {
  if (!realm.ready(bx, bz)) return Math.max(2, Math.floor(fallbackY) + 1);
  return Math.max(2, realm.topY(bx, bz) + 1);
}

function pickSafeOffset(
  sim: Sim,
  realm: Realm,
  anchor: SimPlayer,
  minR: number,
  maxR: number,
  minClearFromPlayers: number,
): [number, number] {
  const span = Math.max(0.5, maxR - minR);
  let bestX = Math.floor(anchor.body.x + minR);
  let bestZ = Math.floor(anchor.body.z);
  for (let attempt = 0; attempt < 8; attempt++) {
    const ang = sim.rnd() * TAU;
    const dist = minR + sim.rnd() * span;
    const cx = Math.floor(anchor.body.x + Math.cos(ang) * dist);
    const cz = Math.floor(anchor.body.z + Math.sin(ang) * dist);
    bestX = cx;
    bestZ = cz;
    let clear = true;
    for (const q of realm.players) {
      if (Math.hypot(q.body.x - (cx + 0.5), q.body.z - (cz + 0.5)) < minClearFromPlayers) {
        clear = false;
        break;
      }
    }
    if (clear) return [cx, cz];
  }
  return [bestX, bestZ];
}

function carveMeteorCluster(realm: Realm, mx: number, my: number, mz: number): void {
  const baseY = Math.max(1, my - 1);
  const cells: readonly [number, number, number, number][] = [
    [mx, baseY, mz, B.aetherium_ore],
    [mx, baseY + 1, mz, B.prism_crystal],
    [mx + 1, baseY, mz, B.aetherium_ore],
    [mx - 1, baseY, mz, B.prism_crystal],
    [mx, baseY, mz + 1, B.prism_crystal],
    [mx, baseY, mz - 1, B.aetherium_ore],
  ];
  for (let i = 0; i < cells.length; i++) {
    const [bx, by, bz, blockId] = cells[i];
    if (realm.ready(bx, bz)) {
      realm.setBlock(bx, by, bz, blockId);
    }
  }
}

/** Begin a Starfall Meteor Shower in `dim` lasting `duration` seconds. */
export function startStarfall(sim: Sim, dim = 0, duration = 60): StarfallState {
  const realm = sim.realms[dim];
  const players = realm ? activePlayersOf(realm) : [];
  const p = players[0];
  const sx = p ? p.body.x : sim.shared.worldSpawn[0] + 0.5;
  const sy = p ? p.body.y + 18 : 80;
  const sz = p ? p.body.z : sim.shared.worldSpawn[1] + 0.5;

  sim.sink.emit({ dim }, ['s', 'bell', 0.9, 1.12]);
  sim.sink.emit({ dim }, ['s', 'portal', 0.72, 1.25]);
  emitStarfallFx(sim, dim, 1, sx, sy, sz, 0);

  return {
    active: true,
    dim,
    timer: Math.max(1, duration),
    starCd: STAR_INTERVAL,
    meteorDropped: false,
    starsSpawned: 0,
  };
}

/** Advance an active Starfall Meteor Shower, spawning fallen star shards and the halfway Major Astral Meteorite. */
export function tickStarfall(sim: Sim, st: StarfallState | null, dt: number): StarfallState | null {
  if (!st || !st.active) return null;
  const realm = sim.realms[st.dim];
  if (!realm) return null;

  const step = Math.max(0, dt);
  st.timer -= step;
  if (st.timer <= 0) {
    st.active = false;
    st.timer = 0;
    emitStarfallFx(sim, st.dim, 0, 0, 0, 0, 0);
    return null;
  }

  const players = activePlayersOf(realm);

  // Periodic Fallen Star Shard streaks every 4.5 seconds
  st.starCd -= step;
  if (st.starCd <= 0) {
    st.starCd += STAR_INTERVAL;
    if (players.length > 0) {
      const target = players[Math.floor(sim.rnd() * players.length)];
      const [sx, sz] = pickSafeOffset(sim, realm, target, 8, 22, 4);
      const sy = surfaceY(realm, sx, sz, target.body.y);
      const wx = sx + 0.5;
      const wz = sz + 0.5;

      realm.drops.spawn(wx, sy + 0.35, wz, { k: starItemKey(), n: 1 });
      st.starsSpawned++;

      emitStarfallFx(sim, st.dim, 2, wx, sy, wz, 0);
      realm.burst(BURST.puff, wx, sy + 0.45, wz, 18, 0x5ae8ff);
      realm.burst(BURST.puff, wx, sy + 0.65, wz, 10, 0xffdf7a);
      realm.sound('meteor_impact', 0.72, 1.18, wx, sy, wz);
    }
  }

  // Halfway Major Astral Meteorite Impact
  if (!st.meteorDropped && st.timer <= METEOR_TRIGGER_TIMER && players.length > 0) {
    st.meteorDropped = true;
    const target = players[Math.floor(sim.rnd() * players.length)];
    const [mx, mz] = pickSafeOffset(sim, realm, target, 16, 28, 6);
    const my = surfaceY(realm, mx, mz, target.body.y);
    const wx = mx + 0.5;
    const wz = mz + 0.5;

    emitStarfallFx(sim, st.dim, 3, wx, my, wz, 1);
    sim.sink.emit({ dim: st.dim }, ['k', 0.48]);
    realm.sound('meteor_impact', 1.0, 0.74, wx, my, wz);
    realm.burst(BURST.slamRing, wx, my + 0.25, wz, 8, 0);
    realm.burst(BURST.puff, wx, my + 1.0, wz, 42, 0xd07aff);

    carveMeteorCluster(realm, mx, my, mz);

    // Rich meteorite cache: 3-5 star shards (or mana_crystal fallback) + 1-2 seam_essence
    const shardCount = 3 + Math.floor(sim.rnd() * 3);
    realm.drops.spawn(wx + 0.3, my + 1.25, wz - 0.2, { k: starItemKey(), n: shardCount });
    if (ITEMS.has('seam_essence')) {
      const essCount = 1 + Math.floor(sim.rnd() * 2);
      realm.drops.spawn(wx - 0.35, my + 1.35, wz + 0.3, { k: 'seam_essence', n: essCount });
    }
    if (ITEMS.has('scroll_astral_well') && sim.rnd() < 0.45) {
      realm.drops.spawn(wx + 0.1, my + 1.4, wz + 0.35, { k: 'scroll_astral_well', n: 1 });
    }

    // Spawn 2 Aether Wisp (`aether_wisp`) guardians orbiting the crashed meteorite
    const guardianOffsets: readonly [number, number][] = [
      [2.2, 1.4],
      [-2.2, -1.4],
    ];
    for (let i = 0; i < guardianOffsets.length; i++) {
      const gx = wx + guardianOffsets[i][0];
      const gz = wz + guardianOffsets[i][1];
      const gy = my + 2.2;
      const wisp = realm.mobs.spawn('aether_wisp', gx, gy, gz);
      if (wisp) {
        wisp.event = true;
        wisp.tp = target;
        wisp.tpT = 24;
        realm.burst(BURST.summoned, gx, gy, gz, 0x5ae8ff);
      }
    }
  }

  return st;
}

/** Deterministic night-tick roll to naturally trigger an Overworld 60s Starfall Meteor Shower. */
export function maybeAutoStarfall(sim: Sim, st: StarfallState | null): StarfallState | null {
  if (st && st.active) return st;
  if (!sim.isNight()) return null;
  if (sim.events.active) return null;
  if (sim.shared.night?.held?.length) return null;
  if (sim.realms[0].mobs.boss()) return null;
  if (sim.realms[0].players.length <= 0) return null;
  if (sim.rnd() < AUTO_STARFALL_CHANCE) {
    return startStarfall(sim, 0, 60);
  }
  return null;
}
