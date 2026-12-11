// Crucible Trial & Boss Rush Gauntlet simulation engine — pure deterministic sim.
// Handles Crucible Altar activation, escalating wave & boss spawns, 4 combat modifiers,
// player death & leash tracking, live 3D gate FX sync, and graded reward chest spawning.
import { tx } from '../core/text';
import { B, T_LIQUID, T_REPLACE } from '../data/blocks';
import type { Item } from '../data/items';
import {
  TRIAL_GRADE_COLORS,
  TRIAL_MODS,
  TRIAL_TEXT_KEYS,
  TRIAL_TIERS,
  type TrialGrade,
  type TrialModKey,
  type TrialTierDef,
  type TrialTierKey,
  computeTrialGrade,
  rollTrialRewards,
  trialModMask,
  trialModOf,
  trialTierOf,
} from '../data/trials';
import { BURST } from './fx';
import { defIndex } from './mobs';
import { active, gainXp, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';
import { gainResonance } from './ultimates';

export { TRIAL_TEXT_KEYS };

const TAU = Math.PI * 2;
const WAVE_DELAY_SEC = 1.8;
const SYNC_INTERVAL_SEC = 1.0;
const RES_SYNC_SEC = 0.5;
const GALE_PULSE_SEC = 5.5;
const AWAY_ABORT_SEC = 8.0;
const ARENA_LEASH_PAD = 44;
const CHEST_SLOTS = 27;
const CHEST_OFFSETS: readonly (readonly [number, number])[] = [
  [2, 0], [-2, 0], [0, 2], [0, -2],
  [2, 2], [-2, -2], [2, -2], [-2, 2],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

type TrialSim = Sim & { trial?: TrialState | null };

export interface TrialState {
  dim: number;
  x: number;
  y: number;
  z: number;
  tier: TrialTierKey;
  tierIdx: number;
  bossRush: boolean;
  wave: number;
  totalWaves: number;
  waveMobIds: number[];
  mods: TrialModKey[];
  modMask: number;
  elapsed: number;
  waveDelay: number;
  deaths: number;
  trackedDeaths: Record<string, number>;
  radius: number;
  colorHex: number;
  initiatorSlot: number;
  syncT: number;
  pulseT: number;
  awayT: number;
  resSyncT: number;
  galeT: number;
  active: boolean;
}

const playerModSets = new Map<string, Set<TrialModKey>>();

/** Return ordered active trial modifiers toggled by `playerId`. */
export function getPlayerTrialMods(playerId: string): TrialModKey[] {
  const set = playerModSets.get(playerId);
  if (!set || set.size === 0) return [];
  const out: TrialModKey[] = [];
  for (const def of TRIAL_MODS) if (set.has(def.key)) out.push(def.key);
  return out;
}

/** Replace the toggled trial modifiers for `playerId`. */
export function setPlayerTrialMods(playerId: string, mods: readonly TrialModKey[]): void {
  if (mods.length === 0) {
    playerModSets.delete(playerId);
    return;
  }
  const set = new Set<TrialModKey>();
  for (const key of mods) if (trialModOf(key)) set.add(key);
  if (set.size > 0) playerModSets.set(playerId, set);
  else playerModSets.delete(playerId);
}

/** Clear all toggled trial modifiers for `playerId`. */
export function clearPlayerTrialMods(playerId: string): void {
  playerModSets.delete(playerId);
}

/** Toggle a single risk/reward trial modifier for `p` and notify via toast & chime. */
export function togglePlayerTrialMod(sim: Sim, p: SimPlayer, mod: TrialModKey): boolean {
  let set = playerModSets.get(p.id);
  if (!set) {
    set = new Set<TrialModKey>();
    playerModSets.set(p.id, set);
  }
  const enabled = !set.has(mod);
  if (enabled) set.add(mod);
  else set.delete(mod);
  const label = tx('trial.mod:' + mod);
  sim.sink.emit({ p: p.slot }, ['t', tx(enabled ? 'toast:trial_mod_on' : 'toast:trial_mod_off', { mod: label }), enabled ? '#7effc8' : '#cfd9e8']);
  sim.sink.emit({ p: p.slot }, ['s', 'bell', 0.65, enabled ? 1.3 : 0.9]);
  return enabled;
}

/** Pick the default Crucible Trial tier for a dimension and world progression state. */
export function defaultTrialTier(sim: Sim, dim: number): TrialTierKey {
  if (dim === 1) return 'hollow';
  if (dim === 2) return 'rift';
  return sim.flags.has('boss:6') ? 'mythic' : 'meadow';
}

function emitTrialFx(sim: Sim, st: TrialState, stateCode: 0 | 1 | 2 | 3): void {
  sim.sink.emit(
    { dim: st.dim },
    ['trl', stateCode, st.tierIdx, st.wave, st.totalWaves, st.x, st.y, st.z, st.radius, st.modMask, st.colorHex],
  );
}

function hasMod(st: TrialState, mod: TrialModKey): boolean {
  const def = trialModOf(mod);
  return !!def && (st.modMask & def.bit) !== 0;
}

function clearWaveMobs(realm: Realm, st: TrialState): void {
  for (const id of st.waveMobIds) {
    const m = realm.mobs.byId(id);
    if (m) realm.mobs.remove(m, 0);
  }
  st.waveMobIds.length = 0;
}

function arenaParticipants(realm: Realm, st: TrialState, maxDist: number): SimPlayer[] {
  const cx = st.x + 0.5;
  const cz = st.z + 0.5;
  const out: SimPlayer[] = [];
  for (const q of realm.players) {
    if (!active(q)) continue;
    if (Math.hypot(q.body.x - cx, q.body.z - cz) <= maxDist) out.push(q);
  }
  return out;
}

function spawnTrialWave(sim: Sim, st: TrialState, tier: TrialTierDef): void {
  const realm = sim.realms[st.dim];
  if (!realm) return;
  const waveDef = tier.waves[st.wave - 1] ?? tier.waves[0];
  if (!waveDef) return;

  const pack: string[] = waveDef.mobs.slice();
  if (hasMod(st, 'resonance_surge') && waveDef.eliteExtra) pack.push(waveDef.eliteExtra);
  if (hasMod(st, 'gale_born') && waveDef.galeExtra) pack.push(waveDef.galeExtra);

  const cx = st.x + 0.5;
  const cz = st.z + 0.5;
  const participants = arenaParticipants(realm, st, st.radius + ARENA_LEASH_PAD);
  const glassCannon = hasMod(st, 'glass_cannon');
  const noMercy = hasMod(st, 'no_mercy');

  st.waveMobIds.length = 0;
  for (let i = 0; i < pack.length; i++) {
    const mobKey = pack[i];
    const isBossSlot = !!waveDef.boss && i === 0;
    const baseR = isBossSlot ? Math.min(st.radius * 0.42, 9.5) : Math.min(st.radius * 0.72, 14.5);
    const r = Math.max(4.5, baseR + (sim.rnd() - 0.5) * 3.0);
    const ang = (i / Math.max(1, pack.length)) * TAU + st.wave * 0.85 + (sim.rnd() - 0.5) * 0.35;
    const sx = cx + Math.cos(ang) * r;
    const sz = cz + Math.sin(ang) * r;
    const bx = Math.floor(sx);
    const bz = Math.floor(sz);
    let sy = st.y + 1.1;
    if (realm.ready(bx, bz)) {
      const spot = standSpot(realm, bx, st.y + 2, bz);
      sy = spot[1] + 0.25;
    }

    const m = realm.mobs.spawn(mobKey, sx, sy, sz);
    if (!m) continue;

    if (m.def.ai === 'flyer' || m.def.boss?.move === 'fly' || m.def.boss?.move === 'hover') {
      m.y += 2.2;
    }

    m.event = true;
    m.age = 0.05;

    let hpMul = tier.hpScale * (m.def.elder ? tier.elderHpScale : 1);
    let dmgMul = tier.dmgScale;
    if (glassCannon) {
      hpMul *= 0.65;
      dmgMul *= 1.65;
    }
    if (noMercy) {
      hpMul *= 1.45;
      dmgMul *= 1.3;
    }

    m.maxHp = Math.max(10, Math.round(m.maxHp * hpMul));
    m.hp = m.maxHp;
    m.dmgMul *= dmgMul;

    if (m.boss) {
      m.boss.altar = [cx, st.y + 1, cz];
      m.boss.init = true;
      for (const q of participants) m.boss.parts.add(q.id);
      realm.burst(BURST.bossSummon, m.x, m.y + m.h * 0.5, m.z, defIndex(m.def));
    } else {
      const target = participants.length > 0 ? participants[i % participants.length] : null;
      if (target && !target.stats.dead) {
        m.tp = target;
        m.tpT = 12;
      }
      realm.burst(BURST.summoned, m.x, m.y + 0.6, m.z, st.colorHex);
    }
    st.waveMobIds.push(m.id);
  }

  realm.burst(BURST.puff, cx, st.y + 1.5, cz, 26, st.colorHex);
}

function spawnRewardChest(realm: Realm, st: TrialState, items: readonly Item[]): boolean {
  const slots: (Item | null)[] = new Array(CHEST_SLOTS).fill(null);
  let cursor = 0;
  for (const it of items) {
    if (cursor >= CHEST_SLOTS) break;
    slots[cursor++] = it.m ? { k: it.k, n: it.n, m: it.m } : { k: it.k, n: it.n };
  }

  for (const [ox, oz] of CHEST_OFFSETS) {
    const cx = st.x + ox;
    const cz = st.z + oz;
    if (!realm.ready(cx, cz)) continue;
    const spot = standSpot(realm, cx, st.y + 2, cz);
    const cy = Math.max(1, Math.floor(spot[1]));
    if (cx === st.x && cy === st.y && cz === st.z) continue;
    const cur = realm.getBlock(cx, cy, cz);
    if (!T_REPLACE[cur] || T_LIQUID[cur]) continue;
    if (!realm.setBlock(cx, cy, cz, B.chest)) continue;
    const ent = realm.setEnt(cx, cy, cz, 'chest', { s: slots, loot: null });
    if (ent) realm.touchEnt(ent);
    realm.burst(BURST.puff, cx + 0.5, cy + 1.1, cz + 0.5, 32, 0xffd864);
    return true;
  }

  // Fallback when surrounding area is completely obstructed: scatter drops around the altar
  const dx = st.x + 0.5;
  const dy = st.y + 1.4;
  const dz = st.z + 0.5;
  for (let i = 0; i < items.length; i++) {
    const ang = (i / Math.max(1, items.length)) * TAU;
    const it = items[i];
    realm.drops.spawn(
      dx + Math.cos(ang) * 0.7,
      dy,
      dz + Math.sin(ang) * 0.7,
      it.m ? { k: it.k, n: it.n, m: it.m } : { k: it.k, n: it.n },
      Math.cos(ang) * 1.4,
      3.2,
      Math.sin(ang) * 1.4,
      0.25,
    );
  }
  return false;
}

function concludeTrialVictory(sim: Sim, st: TrialState, tier: TrialTierDef): null {
  const realm = sim.realms[st.dim];
  const grade: TrialGrade = computeTrialGrade(st.elapsed, tier.timePar, st.deaths, st.mods.length, st.mods);
  const rewards = rollTrialRewards(st.tier, grade, st.mods.length, sim.rnd);

  if (realm) {
    spawnRewardChest(realm, st, rewards.items);
    const participants = arenaParticipants(realm, st, st.radius + ARENA_LEASH_PAD);
    const gradeLabel = tx('trial.grade:' + grade);
    const gradeColor = TRIAL_GRADE_COLORS[grade];
    for (const q of participants) {
      q.inv.coins += rewards.coins;
      q.inv.touch();
      gainXp(sim, q, rewards.xp);
      sim.sink.emit({ p: q.slot }, ['t', tx('toast:trial_reward', { grade: gradeLabel, coins: rewards.coins }), gradeColor]);
    }
    realm.burst(BURST.slamRing, st.x + 0.5, st.y + 0.4, st.z + 0.5, Math.min(12, st.radius * 0.6), 0);
    realm.burst(BURST.puff, st.x + 0.5, st.y + 1.6, st.z + 0.5, 48, st.colorHex);
  }

  sim.addFlag('trial:' + st.tier);
  sim.addFlag('trial_grade:' + st.tier + ':' + grade);

  emitTrialFx(sim, st, 3);
  sim.sink.emit(
    { dim: st.dim },
    [
      'n',
      tx('banner:trial.clear', { grade: tx('trial.grade:' + grade) }),
      tx('banner.sub:trial.clear', { tier: tx('trial.tier:' + st.tier), sec: Math.max(1, Math.round(st.elapsed)) }),
      TRIAL_GRADE_COLORS[grade],
    ],
  );
  sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
  sim.sink.emit({ dim: st.dim }, ['k', 0.45]);

  st.active = false;
  const tsim = sim as TrialSim;
  if (tsim.trial === st) tsim.trial = null;
  return null;
}

function concludeTrialFail(sim: Sim, st: TrialState): null {
  const realm = sim.realms[st.dim];
  if (realm) clearWaveMobs(realm, st);
  emitTrialFx(sim, st, 0);
  sim.sink.emit({ dim: st.dim }, ['n', tx('banner:trial.fail'), tx('banner.sub:trial.fail'), '#ff6a6a']);
  sim.sink.emit({ dim: st.dim }, ['s', 'error', 0.85, 0.85]);
  st.active = false;
  const tsim = sim as TrialSim;
  if (tsim.trial === st) tsim.trial = null;
  return null;
}

/** Stop an active Crucible Trial cleanly, removing trial creatures and dissolving the gate. */
export function stopTrial(sim: Sim, st: TrialState | null): null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  if (realm) clearWaveMobs(realm, st);
  emitTrialFx(sim, st, 0);
  st.active = false;
  const tsim = sim as TrialSim;
  if (tsim.trial === st) tsim.trial = null;
  return null;
}

/** Start a Crucible Trial at anchor `(x, y, z)` for tier `tierKey` and active `mods`. */
export function startTrial(
  sim: Sim,
  p: SimPlayer,
  x: number,
  y: number,
  z: number,
  tierKey?: TrialTierKey,
  mods?: readonly TrialModKey[],
): TrialState | null {
  const tsim = sim as TrialSim;
  if (tsim.trial && tsim.trial.active) {
    stopTrial(sim, tsim.trial);
  }

  const resolvedKey: TrialTierKey = tierKey ?? defaultTrialTier(sim, p.dim);
  const tier = trialTierOf(resolvedKey) ?? TRIAL_TIERS[0];
  const rawMods = mods ? mods.slice() : getPlayerTrialMods(p.id);
  const uniqueMods: TrialModKey[] = [];
  const mask = trialModMask(rawMods);
  for (const def of TRIAL_MODS) if ((mask & def.bit) !== 0) uniqueMods.push(def.key);

  const ax = Math.floor(x);
  const ay = Math.floor(y);
  const az = Math.floor(z);
  const realm = sim.realms[p.dim];
  const trackedDeaths: Record<string, number> = {};
  if (realm) {
    for (const q of realm.players) trackedDeaths[q.id] = q.stats.dead || q.stats.hp <= 0 ? 1 : 0;
  }

  const st: TrialState = {
    dim: p.dim,
    x: ax,
    y: ay,
    z: az,
    tier: tier.key,
    tierIdx: tier.tierIdx,
    bossRush: tier.bossRush,
    wave: 1,
    totalWaves: tier.waves.length,
    waveMobIds: [],
    mods: uniqueMods,
    modMask: mask,
    elapsed: 0,
    waveDelay: 0,
    deaths: 0,
    trackedDeaths,
    radius: tier.arenaRadius,
    colorHex: tier.colorHex,
    initiatorSlot: p.slot,
    syncT: SYNC_INTERVAL_SEC,
    pulseT: 0,
    awayT: 0,
    resSyncT: RES_SYNC_SEC,
    galeT: GALE_PULSE_SEC,
    active: true,
  };

  tsim.trial = st;
  emitTrialFx(sim, st, 2);
  sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.95, 0.92]);
  sim.sink.emit({ dim: st.dim }, ['k', 0.35]);
  sim.sink.emit(
    { dim: st.dim },
    [
      'n',
      tx('banner:trial.start', { tier: tx('trial.tier:' + tier.key) }),
      tx('banner.sub:trial.start', { waves: st.totalWaves, mods: st.mods.length }),
      tier.accentHex,
    ],
  );

  spawnTrialWave(sim, st, tier);
  return st;
}

/** Convenience launcher for the 4-round Boss Rush Gauntlet anchored at `(x, y, z)`. */
export function startBossRush(
  sim: Sim,
  p: SimPlayer,
  x: number,
  y: number,
  z: number,
  mods?: readonly TrialModKey[],
): TrialState | null {
  return startTrial(sim, p, x, y, z, 'bossrush', mods);
}

/** Right-click a Crucible Altar (`trial_altar`) to launch a tier-matched Crucible Trial. */
export function useTrialAltar(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  const tsim = sim as TrialSim;
  if (tsim.trial && tsim.trial.active) {
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:trial_busy'), '#ffb86a']);
    sim.sink.emit({ p: p.slot }, ['s', 'error', 0.5, 1]);
    return true;
  }
  const tier = defaultTrialTier(sim, p.dim);
  const mods = getPlayerTrialMods(p.id);
  startTrial(sim, p, x, y, z, tier, mods);
  return true;
}

/** Advance an active Crucible Trial: track deaths & leash, run modifiers, advance waves, and pay graded rewards. */
export function tickTrial(sim: Sim, st: TrialState | null, dt: number): TrialState | null {
  if (!st || !st.active) return null;
  const realm = sim.realms[st.dim];
  if (!realm || !realm.players.length) {
    return stopTrial(sim, st);
  }

  const tier = trialTierOf(st.tier) ?? TRIAL_TIERS[0];
  const step = Math.max(0, dt);
  st.elapsed += step;
  st.pulseT += step;

  const cx = st.x + 0.5;
  const cz = st.z + 0.5;
  const leashR = st.radius + ARENA_LEASH_PAD;
  let nearCount = 0;

  // Track deaths and count arena participants
  for (const q of realm.players) {
    const dist = Math.hypot(q.body.x - cx, q.body.z - cz);
    const inRange = dist <= leashR;
    if (active(q) && inRange) nearCount++;

    const isDead = q.stats.dead || q.stats.hp <= 0 ? 1 : 0;
    const prev = st.trackedDeaths[q.id] ?? 0;
    if (isDead === 1 && prev === 0 && (inRange || q.id in st.trackedDeaths)) {
      st.deaths++;
      st.trackedDeaths[q.id] = 1;
    } else if (isDead === 0 && prev === 1) {
      st.trackedDeaths[q.id] = 0;
    } else if (inRange && !(q.id in st.trackedDeaths)) {
      st.trackedDeaths[q.id] = isDead;
    }
  }

  // Abort cleanly if everyone leaves arena bounds or time exceeds hard cap
  if (nearCount === 0) st.awayT += step;
  else st.awayT = 0;

  if (st.awayT > AWAY_ABORT_SEC || st.elapsed > tier.timePar * 3.5) {
    return concludeTrialFail(sim, st);
  }

  // Active combat modifiers on arena players
  const auraR = st.radius + 8;
  const resonanceSurge = hasMod(st, 'resonance_surge');
  const galeBorn = hasMod(st, 'gale_born');
  const noMercy = hasMod(st, 'no_mercy');

  let emitRes = false;
  if (resonanceSurge) {
    st.resSyncT -= step;
    if (st.resSyncT <= 0) {
      st.resSyncT = RES_SYNC_SEC;
      emitRes = true;
    }
  }

  let triggerGale = false;
  if (galeBorn) {
    st.galeT -= step;
    if (st.galeT <= 0) {
      st.galeT = GALE_PULSE_SEC;
      triggerGale = true;
    }
  }

  if (resonanceSurge || galeBorn || noMercy) {
    for (const q of realm.players) {
      if (!active(q) || q.stats.dead) continue;
      if (Math.hypot(q.body.x - cx, q.body.z - cz) > auraR) continue;

      if (resonanceSurge) {
        const rg = gainResonance(q.resCharge, 10 * step);
        q.resCharge = rg.next;
        q.stats.mana = Math.min(q.stats.maxMana, q.stats.mana + 8 * step);
        if (rg.justReady) {
          sim.sink.emit({ p: q.slot }, ['s', 'ult_ready', 0.85, 1]);
          sim.sink.emit({ p: q.slot }, ['res', q.resCharge]);
        } else if (emitRes) {
          sim.sink.emit({ p: q.slot }, ['res', q.resCharge]);
        }
      }

      if (triggerGale) {
        q.stats.buffs.set('swift', Math.max(q.stats.buffs.get('swift') ?? 0, 3.5));
        if (q.stats.wing) q.wingFuel = Math.min(q.stats.wing.time, q.wingFuel + 1.5);
        q.launchTick = Math.max(q.launchTick, sim.tick + 45);
        q.fallPeak = q.body.y;
        q.stats.recompute(q.inv);
        q.statsDirty = true;
        realm.burst(BURST.puff, q.body.x, q.body.y + 0.6, q.body.z, 12, 0x7effc8);
      }

      if (noMercy) {
        let stripped = false;
        for (const k of ['hearth', 'fed', 'dawn'] as const) {
          if (q.stats.buffs.delete(k)) stripped = true;
        }
        if (stripped) {
          q.stats.recompute(q.inv);
          q.statsDirty = true;
        }
      }
    }

    if (triggerGale) {
      realm.burst(BURST.slamRing, cx, st.y + 0.35, cz, Math.min(10, st.radius * 0.55), 0);
      realm.sound('portal', 0.55, 1.35, cx, st.y + 1.0, cz);
    }
  }

  // Keep trial mobs alive (prevent despawn), leashed, and pressured
  const targets = arenaParticipants(realm, st, leashR).filter((q) => !q.stats.dead && !q.modes.hidden);
  let alive = 0;
  for (let i = 0; i < st.waveMobIds.length; i++) {
    const m = realm.mobs.byId(st.waveMobIds[i]);
    if (!m) continue;
    alive++;
    if (m.age > 10) m.age = 5;
    if (resonanceSurge && !m.boss && m.atkCd > 0) {
      m.atkCd = Math.max(0, m.atkCd - step * 0.25);
    }
    if (!m.boss) {
      if (!m.tp && targets.length > 0) {
        let best = targets[0];
        let bestD = Infinity;
        for (const q of targets) {
          const d = Math.hypot(q.body.x - m.x, q.body.z - m.z);
          if (d < bestD) { bestD = d; best = q; }
        }
        m.tp = best;
        m.tpT = 8;
      }
      const md = Math.hypot(m.x - cx, m.z - cz);
      if (md > st.radius + 22) {
        const pull = 1 / (md || 1);
        m.vx += (cx - m.x) * pull * 12 * step;
        m.vz += (cz - m.z) * pull * 12 * step;
      }
    }
  }

  // Periodic active gate & pillar sync
  st.syncT -= step;
  if (st.syncT <= 0) {
    st.syncT = SYNC_INTERVAL_SEC;
    emitTrialFx(sim, st, 1);
  }

  // Wave progression & victory resolution
  if (alive === 0) {
    if (st.wave < st.totalWaves) {
      if (st.waveDelay <= 0) {
        st.waveDelay = WAVE_DELAY_SEC;
        realm.sound('bell', 0.85, 1.12, cx, st.y + 1.2, cz);
        realm.burst(BURST.puff, cx, st.y + 1.4, cz, 22, st.colorHex);
      } else {
        st.waveDelay -= step;
        if (st.waveDelay <= 0) {
          st.waveDelay = 0;
          st.wave++;
          spawnTrialWave(sim, st, tier);
          emitTrialFx(sim, st, 2);
          sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.9, 0.95 + st.wave * 0.06]);
          sim.sink.emit({ dim: st.dim }, ['k', 0.28]);
          sim.sink.emit(
            { dim: st.dim },
            [
              'n',
              tx('banner:trial.wave', { wave: st.wave, total: st.totalWaves }),
              tx('banner.sub:trial.wave', { tier: tx('trial.tier:' + st.tier) }),
              tier.accentHex,
            ],
          );
        }
      }
    } else {
      return concludeTrialVictory(sim, st, tier);
    }
  }

  return st;
}
