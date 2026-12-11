// World Metamorphosis (Era II: The Turning 3D Seam-Vein Eruption) & Sand-Country Allied Nomadic Warbands.
// Pure deterministic simulation module (lint-sim clean: zero Three.js/DOM, seeded randomness only).
import { BUILD_MAX, CS } from '../core/constants';
import { hash01 } from '../core/noise';
import { tx } from '../core/text';
import { B, BLOCK_BY_KEY, BLOCKS, T_LIQUID } from '../data/blocks';
import { mob as mobDef } from '../data/mobs';
import { S_NOTCH } from '../data/standing';
import type { Camp } from './fires';
import { BURST } from './fx';
import { defIndex, type Mob } from './mobs';
import { moveBody } from './physics';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import { seamVeinsWire } from './rpgstate';
import { standSpot } from './rules';
import type { Sim } from './sim';

const TAU = Math.PI * 2;

/** Flag marking that the initial Turning Seam-Vein Eruption has already fired in this world. */
export const TURNING_FLAG = 'world:turning_erupted';
/** Number of radiating fissures erupted during The Turning. */
export const TURNING_FISSURES = 4;
/** Fissure radial length bounds (blocks). */
export const FISSURE_MIN_LEN = 14;
export const FISSURE_MAX_LEN = 22;

/** Allied Sand-Country Warband constants. */
export const WARBAND_DURATION = 45;
export const WARBAND_DETECT_RANGE = 18;
export const WARBAND_SIZE = 3;
const WARBAND_CATCHUP_R = 22;
const WARBAND_LEASH_Y = 10;
const VANGUARD_ATK_CD = 0.95;
const HEXER_ATK_CD = 1.45;
const POST_TURNING_CHUNK_CHANCE = 0.14;
const SEAM_VEIN_DEDUP_R = 24;
const SEAM_VEIN_MAX = 64;

/** Record an Overworld seam vein origin into shared map state (deduplicated within 24 blocks, capped at 64 entries) and broadcast. */
function recordSeamVein(sim: Sim, ox: number, oz: number): void {
  const rx = Math.round(ox), rz = Math.round(oz);
  const list = (sim.shared.seamVeins ??= []);
  const r2 = SEAM_VEIN_DEDUP_R * SEAM_VEIN_DEDUP_R;
  for (let i = 0; i < list.length; i++) {
    const dx = list[i][0] - rx, dz = list[i][1] - rz;
    if (dx * dx + dz * dz <= r2) return;
  }
  if (list.length >= SEAM_VEIN_MAX) return;
  list.push([rx, rz]);
  sim.rpgRev++;
  sim.sink.broadcast({ t: 'seamVeins', l: seamVeinsWire(sim) });
}

/** Resolve deepglass gracefully: uses `deepglass` if present, otherwise Overworld Black Glass (`nightglass`). */
export function deepglassBlockId(): number {
  return BLOCK_BY_KEY.get('deepglass')?.id ?? B.nightglass;
}

/** Explicit protected block IDs that Seam-Vein mutations must never overwrite. */
const PROTECTED_BLOCK_KEYS = [
  'bedrock',
  'chest',
  'crate',
  'bedroll',
  'guest_bed',
  'guest_bed_held',
  'altar1',
  'altar2',
  'altar3',
  'altar4',
  'altar5',
  'altar6',
  'altar7',
  'altar8',
  'cairn_base',
  'ward_core',
  'fitted_stone',
  'loose_stone',
  'hollow_frame',
  'hollow_portal',
  'rift_frame',
  'rift_portal',
  'workbench',
  'furnace',
  'furnace_lit',
  'anvil',
  'emberforge',
  'voidkiln',
  'prism_crucible',
  'eclipse_forge',
  'tinker_bench',
  'runeloom',
  'bench2',
  'bench3',
  'bench4',
  'bench5',
  'sealed_bench',
  'door_x',
  'door_z',
  'door_x_open',
  'door_z_open',
  'torch',
  'lantern',
  'great_fire',
  'hearth_brazier',
  'resonance_pylon',
  'whetstone_post',
  'updraft_pad',
  'ward_turret',
  'ash_mine',
  'town_pylon',
  'relic_pedestal',
  'seam_beacon',
  'trial_altar',
  'zipline_post',
] as const;

const PROTECTED_IDS = new Set<number>(
  PROTECTED_BLOCK_KEYS.map((k) => BLOCK_BY_KEY.get(k)?.id).filter((id): id is number => id !== undefined),
);

/** Summary of physical voxel changes performed by a Turning Seam-Vein eruption or chunk stamp. */
export interface SeamEruptionReport {
  origin: [number, number, number];
  fissures: number;
  blocksChanged: number;
  lumenitePlaced: number;
  deepglassPlaced: number;
  spiresRaised: number;
  skippedProtected: number;
}

/** Per-Sim memory of Overworld chunks already stamped with post-Turning seams (prevents double-stamping). */
const stampedChunks = new WeakMap<Sim, Set<string>>();

function stampedSetFor(sim: Sim): Set<string> {
  let set = stampedChunks.get(sim);
  if (!set) {
    set = new Set<string>();
    stampedChunks.set(sim, set);
  }
  return set;
}

/** True when a cell holds a player structure, altar, chest, bed, portal, bedrock, or interactive block. */
export function isProtectedSeamBlock(realm: Realm, x: number, y: number, z: number): boolean {
  if (y <= 1 || y >= BUILD_MAX) return true;
  if (!realm.ready(x, z)) return true;
  if (realm.getEnt(x, y, z) !== null) return true;
  const id = realm.getBlock(x, y, z);
  if (id === 0) return false;
  if (PROTECTED_IDS.has(id)) return true;
  const def = BLOCKS[id];
  if (def && def.use !== null) return true;
  return false;
}

/** Attempt to mutate one voxel cleanly, respecting chunk readiness and protected structures. */
function safeSetSeamBlock(
  realm: Realm,
  x: number,
  y: number,
  z: number,
  nextId: number,
  report: SeamEruptionReport,
  deepglassId: number,
): boolean {
  if (y <= 1 || y >= BUILD_MAX || !realm.ready(x, z)) return false;
  if (isProtectedSeamBlock(realm, x, y, z)) {
    report.skippedProtected++;
    return false;
  }
  const cur = realm.getBlock(x, y, z);
  if (cur === nextId) return false;
  if (T_LIQUID[cur] !== 0 && nextId === 0) return false;
  if (!realm.setBlock(x, y, z, nextId)) return false;
  report.blocksChanged++;
  if (nextId === B.lumenite_ore) report.lumenitePlaced++;
  if (nextId === deepglassId) report.deepglassPlaced++;
  return true;
}

/** Raise a crystalline `prism_crystal` spire outcrop anchored on a `deepstone`/`deepglass` plinth. */
function raiseCrystalSpire(
  realm: Realm,
  x: number,
  surfY: number,
  z: number,
  height: number,
  deepglassId: number,
  report: SeamEruptionReport,
): boolean {
  if (!realm.ready(x, z) || surfY <= 2 || surfY + height + 1 >= BUILD_MAX) return false;
  const topId = realm.getBlock(x, surfY, z);
  if (T_LIQUID[topId] !== 0) return false;
  // Never build a spire directly atop a protected block (e.g. chest, bed, altar).
  if (isProtectedSeamBlock(realm, x, surfY, z) || isProtectedSeamBlock(realm, x, surfY + 1, z)) {
    report.skippedProtected++;
    return false;
  }
  safeSetSeamBlock(realm, x, surfY, z, height >= 3 ? deepglassId : B.deepstone, report, deepglassId);
  let placedAny = false;
  for (let h = 1; h <= height; h++) {
    const sy = surfY + h;
    if (isProtectedSeamBlock(realm, x, sy, z)) {
      report.skippedProtected++;
      break;
    }
    const existing = realm.getBlock(x, sy, z);
    // Do not overwrite solid player walls with spire tips; carve only through air/plants/replaceable cells.
    if (existing !== 0 && !BLOCKS[existing]?.replaceable) break;
    if (safeSetSeamBlock(realm, x, sy, z, B.prism_crystal, report, deepglassId)) {
      placedAny = true;
    }
  }
  if (placedAny) report.spiresRaised++;
  return placedAny;
}

/** Carve one jagged 3D seam fissure from `(ox, oz)` outward from `startR` to `len` blocks. */
function carveSeamFissure(
  realm: Realm,
  seed: number,
  ox: number,
  oy: number,
  oz: number,
  angle: number,
  startR: number,
  len: number,
  fissureIdx: number,
  report: SeamEruptionReport,
): [number, number, number] {
  const deepstoneId = B.deepstone;
  const ashGlassId = B.ash_glass;
  const lumeniteId = B.lumenite_ore;
  const deepglassId = deepglassBlockId();

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  // Perpendicular vector for jagged meander & ridge shoulders
  const perpX = -sinA;
  const perpZ = cosA;
  const phase = hash01(ox + fissureIdx * 17, 19, oz - fissureIdx * 23, seed) * TAU;

  let tipX = ox;
  let tipY = oy;
  let tipZ = oz;

  for (let step = startR; step <= len; step++) {
    const h = hash01(ox + step * 7, fissureIdx * 31 + 3, oz - step * 11, seed);
    const meander = Math.round(Math.sin(step * 0.62 + phase) * 1.45 + (h - 0.5) * 0.7);
    const fx = Math.round(ox + cosA * step + perpX * meander);
    const fz = Math.round(oz + sinA * step + perpZ * meander);
    if (!realm.ready(fx, fz)) continue;

    const rawTop = realm.topY(fx, fz);
    const surfY = rawTop > 2 ? rawTop : Math.max(3, Math.floor(oy) - 1);
    const surfaceId = realm.getBlock(fx, surfY, fz);
    if (T_LIQUID[surfaceId] !== 0) continue;

    tipX = fx;
    tipY = surfY + 1;
    tipZ = fz;

    // 1) Stepped jagged center seam trench (deeper in the mid-section)
    const midSection = step >= startR + 2 && step <= len - 2;
    const trenchFloorY = midSection ? surfY - 2 : surfY - 1;
    safeSetSeamBlock(realm, fx, surfY, fz, 0, report, deepglassId);
    if (midSection) {
      safeSetSeamBlock(realm, fx, surfY - 1, fz, 0, report, deepglassId);
    }

    // Trench floor inlay: glowing mineable lumenite_ore + deepglass + ash_glass + deepstone
    const floorPick = (step + fissureIdx) % 4;
    const floorId =
      floorPick === 0
        ? lumeniteId
        : floorPick === 1
          ? deepglassId
          : floorPick === 2
            ? ashGlassId
            : deepstoneId;
    safeSetSeamBlock(realm, fx, trenchFloorY, fz, floorId, report, deepglassId);

    // Sub-floor ore vein pocket so mining downward rewards deeper Hardmode seams
    const subId = h < 0.42 ? lumeniteId : h < 0.72 ? deepstoneId : deepglassId;
    safeSetSeamBlock(realm, fx, trenchFloorY - 1, fz, subId, report, deepglassId);

    // 2) Jagged left & right ridge shoulders along the fissure lip
    const rx = Math.round(perpX);
    const rz = Math.round(perpZ);
    const sx = rx === 0 && rz === 0 ? 1 : rx;
    const sz = rx === 0 && rz === 0 ? 0 : rz;

    for (const side of [-1, 1] as const) {
      const wx = fx + sx * side;
      const wz = fz + sz * side;
      if (!realm.ready(wx, wz)) continue;
      const wRaw = realm.topY(wx, wz);
      const wSurf = wRaw > 2 ? wRaw : surfY;
      if (T_LIQUID[realm.getBlock(wx, wSurf, wz)] !== 0) continue;

      const sh = hash01(wx, wSurf + side * 5, wz, seed);
      const rimId =
        sh < 0.3
          ? lumeniteId
          : sh < 0.56
            ? deepglassId
            : sh < 0.78
              ? ashGlassId
              : deepstoneId;
      safeSetSeamBlock(realm, wx, wSurf, wz, rimId, report, deepglassId);
      safeSetSeamBlock(realm, wx, wSurf - 1, wz, sh < 0.45 ? deepstoneId : ashGlassId, report, deepglassId);

      // 3) Crystalline prism_crystal spire outcrops along the ridge
      const ridgeSpire =
        (side === (fissureIdx % 2 === 0 ? 1 : -1) && step % 5 === 1) ||
        (side === 1 && step === len - 1);
      if (ridgeSpire) {
        const spireH = step >= len - 2 ? 3 + (sh > 0.5 ? 1 : 0) : 2 + (sh > 0.45 ? 1 : 0);
        raiseCrystalSpire(realm, wx, wSurf, wz, spireH, deepglassId, report);
      }
    }
  }

  return [tipX + 0.5, tipY, tipZ + 0.5];
}

/**
 * The Turning — Physically mutate loaded Overworld (`dim === 0`) terrain around `(ox, oy, oz)`
 * by erupting 4 jagged glowing 3D Seam Vein Fissures radiating 14–22 blocks outward, inlaid with
 * `deepstone`, `ash_glass`, `lumenite_ore`, `deepglass` (`nightglass`), and crystalline `prism_crystal` spires.
 */
export function eruptTurningSeamVeins(sim: Sim, ox: number, oy: number, oz: number): SeamEruptionReport {
  const realm = sim.realms[0];
  const ix = Math.floor(ox);
  const iy = Math.floor(oy);
  const iz = Math.floor(oz);
  const report: SeamEruptionReport = {
    origin: [ix, iy, iz],
    fissures: TURNING_FISSURES,
    blocksChanged: 0,
    lumenitePlaced: 0,
    deepglassPlaced: 0,
    spiresRaised: 0,
    skippedProtected: 0,
  };

  const baseAngle = hash01(ix, 71, iz, sim.seed) * (TAU / TURNING_FISSURES);
  const tips: [number, number, number][] = [];

  for (let i = 0; i < TURNING_FISSURES; i++) {
    const jitter = (hash01(ix + i * 13, 107, iz - i * 19, sim.seed) - 0.5) * 0.45;
    const angle = baseAngle + (i * TAU) / TURNING_FISSURES + jitter;
    const lenRoll = hash01(ix - i * 29, 149, iz + i * 37, sim.seed);
    const len = FISSURE_MIN_LEN + Math.floor(lenRoll * (FISSURE_MAX_LEN - FISSURE_MIN_LEN + 1));
    const tip = carveSeamFissure(realm, sim.seed, ix, iy, iz, angle, 2, len, i, report);
    tips.push(tip);
  }

  // Dramatic Overworld audio-visual shockwave & Turning announcement
  const cx = ix + 0.5;
  const cy = iy + 0.5;
  const cz = iz + 0.5;
  const wardenIdx = defIndex(mobDef('b_warden'));

  realm.burst(BURST.slamRing, cx, cy, cz, 18, 0x7cf4ff);
  realm.burst(BURST.bossPhase, cx, cy + 1.2, cz, wardenIdx, 0xa88cff);
  realm.burst(BURST.eruption, cx, cy + 0.4, cz, 26, 0x6af0ff);
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty, tz] = tips[i];
    realm.burst(BURST.slamRing, tx, ty, tz, 7, 0xa88cff);
    realm.burst(BURST.puff, tx, ty + 0.8, tz, 20, 0x7cf4ff);
  }

  sim.sink.emit({ dim: 0 }, ['k', 0.72]);
  sim.sink.emit({ dim: 0 }, ['s', 'slam', 1.0, 0.58, cx, cy, cz]);
  sim.sink.emit({ dim: 0 }, ['s', 'portal', 0.9, 0.85, cx, cy, cz]);
  sim.sink.emit({ dim: 0 }, ['s', 'bell', 0.85, 0.72, cx, cy, cz]);
  sim.sink.emit({ dim: 0 }, ['t', tx('toast:turning'), '#7cf4ff']);
  sim.sink.emit({ dim: 0 }, ['n', tx('banner:turning'), tx('banner.sub:turning'), '#a88cff']);
  recordSeamVein(sim, ox, oz);

  return report;
}

/**
 * First-time Turning trigger helper (safe to call on `boss:3` defeat): erupts the Overworld
 * Seam Veins exactly once and records `TURNING_FLAG`.
 */
export function maybeTriggerTurningEruption(sim: Sim, ox: number, oy: number, oz: number): SeamEruptionReport | null {
  if (sim.flags.has(TURNING_FLAG)) return null;
  sim.addFlag(TURNING_FLAG);
  return eruptTurningSeamVeins(sim, ox, oy, oz);
}

/** Pure deterministic check for whether an Overworld chunk `(chunkX, chunkZ)` hosts a post-Turning seam outcrop. */
export function chunkHasPostTurningSeam(seed: number, chunkX: number, chunkZ: number): boolean {
  return hash01(chunkX, 313, chunkZ, seed) < POST_TURNING_CHUNK_CHANCE;
}

/**
 * Deterministic post-Turning seam stamper for newly loaded/explored Overworld chunks.
 * Only activates once `boss:3` (Kankāl) is defeated, is idempotent per chunk per Sim instance,
 * and skips protected player structures/altars/chests/beds/bedrock.
 */
export function maybeSpawnPostTurningSeam(sim: Sim, chunkX: number, chunkZ: number): SeamEruptionReport | null {
  if (!sim.flags.has('boss:3')) return null;
  if (!chunkHasPostTurningSeam(sim.seed, chunkX, chunkZ)) return null;

  const key = `${chunkX},${chunkZ}`;
  const seen = stampedSetFor(sim);
  if (seen.has(key)) return null;

  const realm = sim.realms[0];
  const wx = chunkX * CS + 4 + Math.floor(hash01(chunkX, 401, chunkZ, sim.seed) * 8);
  const wz = chunkZ * CS + 4 + Math.floor(hash01(chunkX, 409, chunkZ, sim.seed) * 8);
  if (!realm.ready(wx, wz)) return null;

  seen.add(key);
  const wy = Math.max(4, realm.topY(wx, wz));
  const report: SeamEruptionReport = {
    origin: [wx, wy, wz],
    fissures: 1,
    blocksChanged: 0,
    lumenitePlaced: 0,
    deepglassPlaced: 0,
    spiresRaised: 0,
    skippedProtected: 0,
  };

  const angle = hash01(chunkX, 419, chunkZ, sim.seed) * TAU;
  const len = 6 + Math.floor(hash01(chunkX, 431, chunkZ, sim.seed) * 5);
  const tip = carveSeamFissure(realm, sim.seed ^ 0x51a7, wx, wy, wz, angle, 0, len, 0, report);

  if (report.blocksChanged > 0) {
    realm.burst(BURST.puff, tip[0], tip[1] + 0.5, tip[2], 14, 0x7cf4ff);
    recordSeamVein(sim, wx, wz);
  }
  return report;
}

// ============================================================================
// Part 2: Sand-Country Ashcraft — Allied Nomadic Warband
// ============================================================================

export type WarbandRole = 'vanguard' | 'hexer';

export interface WarbandMember {
  mobId: number;
  kind: 'ashen_raider' | 'ashen_hexer';
  role: WarbandRole;
  atkCd: number;
  /** Escort formation offset angle relative to owner facing yaw (radians). */
  slotAng: number;
}

export interface WarbandState {
  ownerId: string;
  ownerSlot: number;
  dim: 0 | 1 | 2;
  life: number;
  maxLife: number;
  members: WarbandMember[];
}

/**
 * Non-hostile Camp stub assigned to allied warband `Mob` instances.
 * Because `foe()` always returns `false`, `MobSim.tick` never targets or damages players,
 * skips hostile-cap counting, and prevents automatic distance despawning—without bloating `Mob`.
 */
const WARBAND_CAMP: Camp = {
  x: 0,
  y: 0,
  z: 0,
  key: 'warband',
  foe: () => false,
  provoke: () => {},
  killed: () => {},
  walk: null,
};

/** Per-Sim active warband registry keyed by owner player record id (`ownerId`). */
const warbandsBySim = new WeakMap<Sim, Map<string, WarbandState>>();

function warbandMapFor(sim: Sim): Map<string, WarbandState> {
  let map = warbandsBySim.get(sim);
  if (!map) {
    map = new Map<string, WarbandState>();
    warbandsBySim.set(sim, map);
  }
  return map;
}

/** Sand-Country standing notch currently unlocked in world flags (0..5). */
function sandNotch(flags: ReadonlySet<string>): number {
  let n = 0;
  for (let i = 1; i <= S_NOTCH.length; i++) {
    if (flags.has('notch:s.' + i)) n = i;
  }
  return n;
}

/** Look up a player's active warband by record `id` or session `slot`. */
export function getWarband(sim: Sim, ownerIdOrSlot: string | number): WarbandState | null {
  const map = warbandsBySim.get(sim);
  if (!map) return null;
  if (typeof ownerIdOrSlot === 'string') return map.get(ownerIdOrSlot) ?? null;
  for (const wb of map.values()) {
    if (wb.ownerSlot === ownerIdOrSlot) return wb;
  }
  return null;
}

/** Return all active warbands currently deployed in `sim`. */
export function getActiveWarbands(sim: Sim): WarbandState[] {
  const map = warbandsBySim.get(sim);
  return map ? [...map.values()] : [];
}

/** True when `mobId` belongs to any active allied warband in `sim` (optionally filtered by `dim`). */
export function isWarbandMob(sim: Sim, mobId: number, dim?: number): boolean {
  const map = warbandsBySim.get(sim);
  if (!map) return false;
  for (const wb of map.values()) {
    if (dim !== undefined && wb.dim !== dim) continue;
    for (let i = 0; i < wb.members.length; i++) {
      if (wb.members[i].mobId === mobId) return true;
    }
  }
  return false;
}

/** Collect every active warband mob ID inside `dim` so allies never target or shoot one another. */
function collectAllyIds(map: Map<string, WarbandState>, dim: number): Set<number> {
  const ids = new Set<number>();
  for (const wb of map.values()) {
    if (wb.dim !== dim) continue;
    for (let i = 0; i < wb.members.length; i++) ids.add(wb.members[i].mobId);
  }
  return ids;
}

/** Despawn every living mob in `wb` and remove it from the Sim's warband registry. */
function despawnWarbandState(sim: Sim, wb: WarbandState, silent: boolean): void {
  const realm = sim.realms[wb.dim];
  if (realm) {
    for (let i = 0; i < wb.members.length; i++) {
      const m = realm.mobs.byId(wb.members[i].mobId);
      if (m && m.active) {
        if (!silent) realm.burst(BURST.puff, m.x, m.y + 0.9, m.z, 12, 0xff9a44);
        realm.mobs.remove(m, 0);
      }
    }
  }
  warbandMapFor(sim).delete(wb.ownerId);
}

/** Dismiss a player's active warband cleanly. Returns true if one existed. */
export function dismissWarband(sim: Sim, ownerId: string, silent = false): boolean {
  const wb = warbandMapFor(sim).get(ownerId);
  if (!wb) return false;
  despawnWarbandState(sim, wb, silent);
  return true;
}

/** Find the nearest hostile creature or boss within `WARBAND_DETECT_RANGE` of a fighter or its owner. */
function findWarbandTarget(
  realm: Realm,
  m: Mob,
  owner: SimPlayer,
  allyIds: ReadonlySet<number>,
): Mob | null {
  let best: Mob | null = null;
  let bestScore = Infinity;
  const maxR = WARBAND_DETECT_RANGE;
  const ob = owner.body;

  for (let i = 0; i < realm.mobs.hi; i++) {
    const q = realm.mobs.list[i];
    if (!q.active || !q.def.hostile) continue;
    if (q.id === m.id || allyIds.has(q.id)) continue;
    if (q.def.ai === 'npc' || q.def.ai === 'minion' || q.decoyT > 0) continue;
    // Skip friendly fire-ring campers unless they are actively hostile to the owner
    if (q.camp && !q.camp.foe(owner)) continue;

    const dm = Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z);
    const dp = Math.hypot(q.x - ob.x, q.y - ob.y, q.z - ob.z);
    if (dm > maxR && dp > maxR) continue;

    // Slight priority toward bosses and threats closest to the fighter
    const score = Math.min(dm, dp + 1.5) - (q.boss ? 2.5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

/**
 * Summon a Sand-Country Allied Nomadic Warband (2 `ashen_raider` vanguard + 1 `ashen_hexer` battle-mage)
 * bound to player `p` for `duration` seconds (default 45s).
 * Automatically enforces a cap of 1 active warband (3 allies) per player by cleanly replacing any prior warband.
 */
export function summonWarband(sim: Sim, p: SimPlayer, duration = WARBAND_DURATION): WarbandState | null {
  if (p.parked || p.stats.dead) return null;
  const realm = sim.realms[p.dim];
  if (!realm) return null;

  // Enforce 1 active warband per player: cleanly replace any existing squad
  dismissWarband(sim, p.id, true);

  const roster: readonly { kind: 'ashen_raider' | 'ashen_hexer'; role: WarbandRole; slotAng: number; dist: number }[] = [
    { kind: 'ashen_raider', role: 'vanguard', slotAng: -0.75, dist: 2.3 },
    { kind: 'ashen_raider', role: 'vanguard', slotAng: 0.75, dist: 2.3 },
    { kind: 'ashen_hexer', role: 'hexer', slotAng: Math.PI, dist: 2.8 },
  ];

  const tier = sim.difficulty() + sandNotch(sim.flags);
  const members: WarbandMember[] = [];
  const b = p.body;

  for (let i = 0; i < roster.length; i++) {
    const spec = roster[i];
    const ang = b.yaw + spec.slotAng;
    const sx = b.x + Math.sin(ang) * spec.dist;
    const sz = b.z + Math.cos(ang) * spec.dist;
    const spot = realm.ready(Math.floor(sx), Math.floor(sz))
      ? standSpot(realm, Math.floor(sx), Math.floor(b.y), Math.floor(sz))
      : ([sx, b.y + 0.1, sz] as [number, number, number]);

    const m = realm.mobs.spawn(spec.kind, spot[0], spot[1], spot[2]);
    if (!m) continue;

    m.camp = WARBAND_CAMP;
    m.timer = 99;
    m.tp = null;
    m.tpT = 0;
    m.tx = spot[0];
    m.tz = spot[2];
    m.yaw = b.yaw;
    m.ry = b.yaw;
    m.hp = m.maxHp = spec.role === 'vanguard' ? 240 + tier * 35 : 180 + tier * 25;

    realm.burst(BURST.puff, m.x, m.y + 0.9, m.z, 16, spec.role === 'hexer' ? 0xd86af6 : 0xff7a2a);
    members.push({
      mobId: m.id,
      kind: spec.kind,
      role: spec.role,
      atkCd: 0.25 + i * 0.15,
      slotAng: spec.slotAng,
    });
  }

  if (members.length === 0) return null;

  const life = Math.max(1, duration);
  const wb: WarbandState = {
    ownerId: p.id,
    ownerSlot: p.slot,
    dim: p.dim,
    life,
    maxLife: life,
    members,
  };
  warbandMapFor(sim).set(p.id, wb);

  realm.burst(BURST.slamRing, b.x, b.y + 0.3, b.z, 4.5, 0xff8a2a);
  realm.sound('summon', 0.9, 0.95, b.x, b.y + 0.5, b.z);
  sim.sink.emit({ p: p.slot }, ['t', tx('toast:warband_call', { n: members.length, s: Math.round(life) }), '#ffad5a']);

  return wb;
}

/** Move a warband fighter smoothly toward `(gx, gz)`, climbing 1-block steps and staying grounded. */
function steerWarbandMob(realm: Realm, m: Mob, gx: number, gz: number, speed: number, dt: number): void {
  m.tx = gx;
  m.tz = gz;
  const dx = gx - m.x;
  const dz = gz - m.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.35) {
    m.vx *= 0.6;
    m.vz *= 0.6;
    return;
  }
  const ux = dx / dist;
  const uz = dz / dist;
  m.yaw = Math.atan2(ux, uz);
  const stepDist = Math.min(dist, speed * dt);
  if (m.hitH && m.onGround) {
    m.vy = 7.8;
    m.onGround = false;
  }
  const vy = m.onGround ? 0 : Math.max(-30, m.vy - 28 * dt);
  m.vy = vy;
  moveBody(realm, m, ux * stepDist, vy * dt, uz * stepDist);
  m.moving = Math.max(m.moving, stepDist / Math.max(1e-4, dt));
}

/**
 * Advance all active Sand-Country Allied Nomadic Warbands by `dt` seconds:
 * - Follow their owner across terrain, dungeons, and boss arenas (teleporting cleanly if far behind).
 * - Seek and strike the nearest hostile mob or boss within 18 blocks (melee cleave + player-safe hex bolts).
 * - Never target or harm players or fellow warband allies.
 * - Cleanly despawn on timer expiry, owner death/departure, or dimension change.
 */
export function tickWarband(sim: Sim, dt: number): void {
  const map = warbandsBySim.get(sim);
  if (!map || map.size === 0) return;

  const step = Math.max(0, dt);
  const diff = sim.difficulty();
  const sLvl = sandNotch(sim.flags);
  const vanguardDmg = 20 + diff * 5 + sLvl * 4;
  const hexerDmg = 24 + diff * 6 + sLvl * 5;

  for (const wb of [...map.values()]) {
    const owner = sim.players.get(wb.ownerId);
    const realm = sim.realms[wb.dim];

    // Despawn cleanly if owner left, died, went inactive, or changed dimensions
    if (!realm || !owner || owner.parked || owner.stats.dead || !active(owner) || owner.dim !== wb.dim) {
      despawnWarbandState(sim, wb, false);
      continue;
    }

    // Keep session slot fresh across reconnects
    wb.ownerSlot = owner.slot;
    wb.life -= step;
    if (wb.life <= 0) {
      despawnWarbandState(sim, wb, false);
      sim.sink.emit({ p: owner.slot }, ['t', tx('toast:warband_end'), '#d8b48a']);
      continue;
    }

    const allyIds = collectAllyIds(map, wb.dim);
    const ob = owner.body;
    const liveMembers: WarbandMember[] = [];

    for (let i = 0; i < wb.members.length; i++) {
      const mem = wb.members[i];
      const m = realm.mobs.byId(mem.mobId);
      if (!m || !m.active) continue;
      liveMembers.push(mem);

      // Maintain non-hostile safety invariants every tick
      m.camp = WARBAND_CAMP;
      m.timer = 99;
      m.tp = null;
      m.tpT = 0;
      if (mem.atkCd > 0) mem.atkCd = Math.max(0, mem.atkCd - step);

      if (!realm.ready(Math.floor(m.x), Math.floor(m.z))) continue;

      const target = findWarbandTarget(realm, m, owner, allyIds);
      const distToOwnerXZ = Math.hypot(ob.x - m.x, ob.z - m.z);
      const distToOwnerY = Math.abs(ob.y - m.y);

      // Dungeon & boss arena catch-up leash when owner pulls far ahead or drops down a shaft
      if (distToOwnerXZ > WARBAND_CATCHUP_R || (distToOwnerY > WARBAND_LEASH_Y && !target)) {
        const ang = ob.yaw + mem.slotAng;
        const tx = ob.x + Math.sin(ang) * 2.2;
        const tz = ob.z + Math.cos(ang) * 2.2;
        const spot = realm.ready(Math.floor(tx), Math.floor(tz))
          ? standSpot(realm, Math.floor(tx), Math.floor(ob.y), Math.floor(tz))
          : ([tx, ob.y + 0.1, tz] as [number, number, number]);
        m.x = spot[0];
        m.y = spot[1];
        m.z = spot[2];
        m.vx = 0;
        m.vy = 0;
        m.vz = 0;
        m.tx = spot[0];
        m.tz = spot[2];
        m.tpn++;
        realm.burst(BURST.puff, m.x, m.y + 0.8, m.z, 10, 0xff9a44);
        continue;
      }

      if (target) {
        const dx = target.x - m.x;
        const dy = target.y + target.h * 0.5 - (m.y + m.h * 0.72);
        const dz = target.z - m.z;
        const distXZ = Math.hypot(dx, dz);
        const dist3 = Math.hypot(distXZ, dy);
        m.yaw = Math.atan2(dx, dz);

        if (mem.role === 'vanguard') {
          const strikeReach = target.hw + m.hw + 1.55;
          if (distXZ > strikeReach * 0.85) {
            steerWarbandMob(realm, m, target.x, target.z, m.def.speed * 1.15, step);
          } else {
            m.tx = m.x;
            m.tz = m.z;
          }

          const postDistXZ = Math.hypot(target.x - m.x, target.z - m.z);
          const postDistY = Math.abs(target.y + target.h * 0.5 - (m.y + m.h * 0.5));
          if (postDistXZ <= strikeReach && postDistY <= Math.max(2.6, target.h + 0.8) && mem.atkCd <= 0) {
            mem.atkCd = VANGUARD_ATK_CD;
            m.atk = 0.28;
            const crit = sim.rnd() < 0.15;
            const rawDmg = vanguardDmg * (crit ? 1.5 : 1);
            realm.mobs.hurt(target, rawDmg, dx || 0.1, dz, 4.2, crit, owner, null, 'edge');
            realm.burst(BURST.puff, target.x, target.y + target.h * 0.55, target.z, 10, 0xff9a3c);
            realm.sound('hit', 0.75, 1.15, target.x, target.y, target.z);
          }
        } else {
          // Battle-mage (`ashen_hexer`): maintain 6..12 block standoff and fire player-safe hex bolts
          if (distXZ > 11.5) {
            steerWarbandMob(realm, m, target.x, target.z, m.def.speed * 1.05, step);
          } else if (distXZ < 4.8 && distXZ > 0.05) {
            const awayX = m.x - (dx / distXZ) * 3;
            const awayZ = m.z - (dz / distXZ) * 3;
            steerWarbandMob(realm, m, awayX, awayZ, m.def.speed * 0.85, step);
          } else {
            m.tx = m.x;
            m.tz = m.z;
          }

          if (dist3 <= WARBAND_DETECT_RANGE && mem.atkCd <= 0) {
            mem.atkCd = HEXER_ATK_CD;
            m.atk = 0.32;
            const crit = sim.rnd() < 0.12;
            const ox = m.x;
            const oy = m.y + m.h * 0.78;
            const oz = m.z;
            const len = Math.hypot(dx, dy, dz) || 1;
            const pr = realm.proj.fire(
              'hex',
              ox,
              oy,
              oz,
              dx / len,
              dy / len,
              dz / len,
              hexerDmg * (crit ? 1.5 : 1),
              owner,
              0,
              24,
              'magic',
              2.5,
              crit,
              0,
              0,
              0,
              1.25,
            );
            if (pr) {
              // Ensure hex bolts pass harmlessly through all allied warband members
              for (const allyId of allyIds) pr.hit.add(allyId);
            } else {
              // Pool-full fallback: deal direct bolt damage so the battle-mage never stalls
              realm.mobs.hurt(target, hexerDmg * (crit ? 1.5 : 1), dx || 0.1, dz, 2.5, crit, owner, null, 'fire');
            }
            realm.burst(BURST.puff, ox, oy, oz, 10, 0xd86af6);
            realm.sound('magic', 0.72, 1.25, ox, oy, oz);
          }
        }
      } else {
        // Escort formation around the owner player
        const ang = ob.yaw + mem.slotAng;
        const r = mem.role === 'hexer' ? 3.0 : 2.3;
        const gx = ob.x + Math.sin(ang) * r;
        const gz = ob.z + Math.cos(ang) * r;
        const dGoal = Math.hypot(gx - m.x, gz - m.z);
        if (dGoal > 1.1) {
          steerWarbandMob(realm, m, gx, gz, m.def.speed * (dGoal > 6 ? 1.25 : 0.95), step);
        } else {
          m.tx = m.x;
          m.tz = m.z;
        }
      }
    }

    wb.members = liveMembers;
    if (wb.members.length === 0) {
      map.delete(wb.ownerId);
    }
  }
}
