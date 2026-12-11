// Pure deterministic simulation for WuWa-inspired Cross-Weapon Combat Synergy:
// 4 Elements, 6 Explosive Elemental Reactions, and Quick-Swap Concerto Intro Strikes.
// 100% deterministic & lint-sim clean (zero unseeded RNG, wall-clock time, timers, console, or client imports).
import { heroWeaponSpecOf } from '../data/heavyArts';
import { ITEMS } from '../data/items';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../data/states';
import {
  ELEMENT_COLORS,
  type ElementKind,
  INTRO_STYLES,
  type IntroStyle,
  type ReactionDef,
  type ReactionKind,
  elementOfSkill,
  elementOfWeapon,
  introStyleForWeapon,
  reactionFor,
} from '../data/synergy';
import { STEP } from './clock';
import { awakeningBonusesOf, recordSynergyProc } from './awakening';
import { BURST, BURST_R, type Fx } from './fx';
import type { Mob } from './mobs';
import { perCreature } from './percreature';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import { bodyFree } from './rules';
import type { Sim } from './sim';
import { BURN_S, MOB_LOOSE_S, apply as applyState } from './states';
import { gainResonance } from './ultimates';

export {
  ELEMENT_COLORS,
  type ElementKind,
  INTRO_STYLES,
  type IntroStyle,
  type ReactionDef,
  type ReactionKind,
  elementOfSkill,
  elementOfWeapon,
  introStyleForWeapon,
  reactionFor,
};

/** Maximum Concerto Swap energy before a Quick-Swap Intro Strike is ready. */
export const CONCERTO_MAX = 100;
/** Duration an elemental mark lingers on a hostile creature (seconds). */
export const MARK_DURATION_S = 6.0;
/** Per-mob reaction internal cooldown to prevent recursive bursts (seconds). */
export const REACTION_ICD_S = 1.2;
/** Concerto Swap energy granted when triggering an Elemental Reaction. */
export const REACTION_CONCERTO_GAIN = 14;
/** Resonance Ultimate energy granted when triggering an Elemental Reaction. */
export const REACTION_RESONANCE_GAIN = 10;
/** Cooldown between Quick-Swap Intro Strikes per player (seconds). */
export const INTRO_CD_S = 2.5;
/** Arm/mana restored upon unleashing a Quick-Swap Intro Strike. */
export const INTRO_MANA_RESTORE = 12;
/** Brief invulnerability window during Quick-Swap Intro Strike (0.35s at 60 TPS). */
export const INTRO_IFRAME_TICKS = Math.round(0.35 / STEP);

/** Wire/Fx tuple for Elemental Reaction 3D VFX (`rxn`). */
export type ReactionVfxMsg = ['rxn', ReactionKind, number, number, number, number];
/** Wire/Fx tuple for local player Concerto Swap HUD sync (`cnc`). */
export type ConcertoHudMsg = ['cnc', number];
/** Wire/Fx tuple for Quick-Swap Intro Strike 3D VFX (`intro`). */
export type IntroVfxMsg = ['intro', IntroStyle, number, number, number, number, number, number, number];

export interface MobElementMark {
  el: ElementKind | null;
  until: number;
  cdUntil: number;
}

export interface ConcertoState {
  charge: number;
  lastWeapon: string;
  cd: number;
  lastSynced: number;
}

export interface SwapIntroResult {
  fired: boolean;
  style?: IntroStyle;
  element?: ElementKind | null;
  reaction?: ReactionKind | null;
}

interface SimClock {
  lastTick: number;
  sec: number;
}

const REACTION_SFX: Readonly<Record<ReactionKind, string>> = {
  eclipse_detonation: 'rx_eclipse',
  gravity_arc: 'rx_gravity_arc',
  overload_nova: 'rx_overload',
  thermal_shatter: 'rx_shatter',
  superconduct: 'rx_superconduct',
  crystal_collapse: 'rx_crystal_collapse',
};

const ELEMENT_SFX: Readonly<Record<ElementKind, string>> = {
  ember: 'el_ember',
  storm: 'el_storm',
  rift: 'el_rift',
  frost: 'el_frost',
};

const mobMarks = perCreature(new WeakMap<Mob, MobElementMark>());
const playerConcerto = new WeakMap<SimPlayer, ConcertoState>();
const simClocks = new WeakMap<Sim, SimClock>();

/** Deterministic simulation time in seconds, synced cleanly across both `sim.tick` and explicit `tickSynergy` calls. */
function nowSec(sim: Sim): number {
  let c = simClocks.get(sim);
  if (!c) {
    c = { lastTick: sim.tick, sec: sim.tick * STEP };
    simClocks.set(sim, c);
    return c.sec;
  }
  if (sim.tick > c.lastTick) {
    c.sec += (sim.tick - c.lastTick) * STEP;
    c.lastTick = sim.tick;
  }
  return c.sec;
}

function getConcerto(p: SimPlayer): ConcertoState {
  let st = playerConcerto.get(p);
  if (!st) {
    st = { charge: 0, lastWeapon: '', cd: 0, lastSynced: -1 };
    playerConcerto.set(p, st);
  }
  return st;
}

function resolveWeapon(itemKey: string) {
  if (!itemKey) return null;
  return ITEMS.get(itemKey)?.weapon ?? heroWeaponSpecOf(itemKey)?.weapon ?? null;
}

function seedHeldWeapon(p: SimPlayer, st: ConcertoState): void {
  if (st.lastWeapon) return;
  const heldKey = p.inv.held()?.k;
  if (heldKey && resolveWeapon(heldKey)) {
    st.lastWeapon = heldKey;
  }
}

function syncConcertoHud(sim: Sim, p: SimPlayer, st: ConcertoState, force = false): void {
  const rounded = Math.round(st.charge);
  if (
    force ||
    st.lastSynced < 0 ||
    Math.abs(rounded - st.lastSynced) >= 1 ||
    (rounded >= CONCERTO_MAX && st.lastSynced < CONCERTO_MAX) ||
    (rounded === 0 && st.lastSynced !== 0)
  ) {
    st.lastSynced = rounded;
    const msg: ConcertoHudMsg = ['cnc', rounded];
    sim.sink.emit({ p: p.slot }, msg as unknown as Fx);
  }
}

/** Normalize a look direction, falling back to the player's body yaw/pitch when zero-length. */
function normLook(p: SimPlayer, dirX: number, dirY: number, dirZ: number): [number, number, number, number, number] {
  let dx = dirX;
  let dy = dirY;
  let dz = dirZ;
  let len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) {
    const b = p.body;
    const cp = Math.cos(b.pitch);
    dx = -Math.sin(b.yaw) * cp;
    dy = Math.sin(b.pitch);
    dz = -Math.cos(b.yaw) * cp;
    len = Math.hypot(dx, dy, dz) || 1;
  }
  const nx = dx / len;
  const ny = dy / len;
  const nz = dz / len;
  const hLen = Math.hypot(nx, nz);
  const hx = hLen > 1e-6 ? nx / hLen : 0;
  const hz = hLen > 1e-6 ? nz / hLen : 1;
  return [nx, ny, nz, hx, hz];
}

function yawRot(dx: number, dy: number, dz: number, ang: number): [number, number, number] {
  if (ang === 0) return [dx, dy, dz];
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [dx * c + dz * s, dy, -dx * s + dz * c];
}

/** Pull a non-boss creature safely toward `(tx, ty, tz)` respecting block collision (`bodyFree`). */
function pullMobToward(realm: Realm, m: Mob, tx: number, ty: number, tz: number, maxStep: number, pullSpeed: number): void {
  if (m.boss) return;
  const vx = tx - m.x;
  const vy = ty - (m.y + m.h * 0.5);
  const vz = tz - m.z;
  const d = Math.hypot(vx, vz);
  if (d < 0.25) return;
  const inv = 1 / d;
  m.vx += vx * inv * pullSpeed;
  m.vz += vz * inv * pullSpeed;
  m.vy = Math.max(m.vy, Math.min(4.2, (vy / Math.max(1, d)) * 3.5 + 1.6));
  m.onGround = false;
  if (d > 1.0 && maxStep > 0) {
    const step = Math.min(d - 0.9, maxStep);
    const nx = m.x + vx * inv * step;
    const nz = m.z + vz * inv * step;
    if (bodyFree(realm, nx, m.y, nz, m.hw, m.h)) {
      m.x = nx;
      m.z = nz;
    } else if (bodyFree(realm, nx, m.y + 1, nz, m.hw, m.h)) {
      m.x = nx;
      m.y += 1;
      m.z = nz;
    }
  }
}

/** Collect up to `limit` hostiles starting with `primary` and chaining to nearest unhit hostiles within `radius`. */
function collectChainTargets(realm: Realm, primary: Mob, radius: number, limit: number): Mob[] {
  const out: Mob[] = [primary];
  const seen = new Set<number>([primary.id]);
  const mobs = realm.mobs;
  let cx = primary.x;
  let cy = primary.y + primary.h * 0.5;
  let cz = primary.z;
  for (let hop = 1; hop < limit; hop++) {
    let best: Mob | null = null;
    let bestD = radius;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile || seen.has(m.id)) continue;
      const d = Math.hypot(m.x - cx, m.y + m.h * 0.5 - cy, m.z - cz);
      if (d <= bestD && (d < bestD - 1e-6 || !best || m.id < best.id)) {
        bestD = d;
        best = m;
      }
    }
    if (!best) break;
    out.push(best);
    seen.add(best.id);
    cx = best.x;
    cy = best.y + best.h * 0.5;
    cz = best.z;
  }
  return out;
}

/** Find the best aimed hostile within `maxRange` along `(nx, ny, nz)`, with a short proximity fallback. */
function findAimedHostile(
  realm: Realm,
  p: SimPlayer,
  nx: number,
  ny: number,
  nz: number,
  maxRange: number,
  minDot = 0.5,
): Mob | null {
  const b = p.body;
  const ox = b.x;
  const oy = b.y + b.eye;
  const oz = b.z;
  const mobs = realm.mobs;
  let best: Mob | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    const mx = m.x - ox;
    const my = m.y + m.h * 0.5 - oy;
    const mz = m.z - oz;
    const dist = Math.hypot(mx, my, mz);
    if (dist < 0.25 || dist > maxRange) continue;
    const dot = (mx * nx + my * ny + mz * nz) / dist;
    if (dot < minDot) continue;
    const perp = dist * Math.sqrt(Math.max(0, 1 - dot * dot));
    const score = perp * 2.2 + dist * 0.35;
    if (score < bestScore - 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && best && m.id < best.id)) {
      bestScore = score;
      best = m;
    }
  }
  return best ?? mobs.nearestHostile(ox, oy, oz, Math.min(maxRange, 6.5));
}

/** Point-to-segment XZ corridor check for piercing Intro Strikes. */
function inCorridor(
  mx: number,
  my: number,
  mz: number,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hz: number,
  halfLen: number,
  halfWidth: number,
  halfH: number,
): boolean {
  if (Math.abs(my - cy) > halfH) return false;
  const rx = mx - cx;
  const rz = mz - cz;
  const along = rx * hx + rz * hz;
  if (along < -halfLen || along > halfLen) return false;
  const px = rx - hx * along;
  const pz = rz - hz * along;
  return px * px + pz * pz <= halfWidth * halfWidth;
}

/** Execute one of the 6 elemental reactions centered on `mob`. */
function executeReaction(
  sim: Sim,
  realm: Realm,
  p: SimPlayer,
  mob: Mob,
  rxn: ReactionDef,
  baseDmg: number,
): void {
  const mobs = realm.mobs;
  const cx = mob.x;
  const cy = mob.y + mob.h * 0.5;
  const cz = mob.z;
  const power = Math.max(12, baseDmg);

  switch (rxn.kind) {
    case 'eclipse_detonation': {
      // Ember + Rift: huge implosion + MS_LOOSE + heavy bonus burst
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - cx, m.y + m.h * 0.5 - cy, m.z - cz);
        if (d > rxn.radius) continue;
        if (m !== mob) pullMobToward(realm, m, cx, cy, cz, 2.2, 7.5);
        const mul = m === mob ? rxn.dmgMul : rxn.dmgMul * 0.72;
        const kx = m === mob ? cx - p.body.x || 0.1 : cx - m.x || 0.1;
        const kz = m === mob ? cz - p.body.z : cz - m.z;
        mobs.hurt(m, power * mul, kx, kz, m === mob ? 6 : 3, m === mob, p, null, 'loose');
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2.5, { by: p });
      }
      realm.burst(BURST.puff, cx, mob.y + 0.35, cz, 22, rxn.color);
      realm.burst(BURST.puff, cx, cy, cz, 26, rxn.color);
      break;
    }

    case 'gravity_arc': {
      // Storm + Rift: pulls nearby foes together + chains lightning to up to 4 hostiles
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile || m === mob) continue;
        const d = Math.hypot(m.x - cx, m.y + m.h * 0.5 - cy, m.z - cz);
        if (d > rxn.radius) continue;
        pullMobToward(realm, m, cx, cy, cz, 3.0, 9.5);
      }
      const chain = collectChainTargets(realm, mob, rxn.radius, 4);
      for (let idx = 0; idx < chain.length; idx++) {
        const m = chain[idx];
        if (!m.active) continue;
        const tap = Math.max(0.68, 1 - idx * 0.1);
        const kx = m.x - cx || 0.1;
        const kz = m.z - cz;
        mobs.hurt(m, power * rxn.dmgMul * tap, kx, kz, 3, idx === 0, p, null, 'loose');
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, rxn.color);
      }
      realm.burst(BURST.puff, cx, mob.y + 0.35, cz, 22, rxn.color);
      break;
    }

    case 'overload_nova': {
      // Ember + Storm: fiery blast launching non-bosses skyward (vy += 8.5) + MS_BURN
      const burnFlat = Math.max(6, Math.round(power * 0.28));
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - cx;
        const ry = m.y + m.h * 0.5 - cy;
        const rz = m.z - cz;
        if (Math.hypot(rx, ry, rz) > rxn.radius) continue;
        const mul = m === mob ? rxn.dmgMul : rxn.dmgMul * 0.8;
        mobs.hurt(m, power * mul, rx || 0.1, rz, 7, m === mob, p, null, 'fire');
        if (m.active) {
          if (!m.boss) {
            m.vy += 8.5;
            m.onGround = false;
          }
          applyState(realm, m, MS_BURN, BURN_S + 1.5, { by: p, flat: burnFlat });
        }
      }
      realm.burst(BURST.puff, cx, mob.y + 0.35, cz, 22, rxn.color);
      realm.burst(BURST.puff, cx, cy, cz, 26, rxn.color);
      break;
    }

    case 'thermal_shatter': {
      // Frost + Ember: massive 1.85x brittle crit shatter + knockback
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - cx;
        const ry = m.y + m.h * 0.5 - cy;
        const rz = m.z - cz;
        if (Math.hypot(rx, ry, rz) > rxn.radius) continue;
        const primary = m === mob;
        const kx = primary ? cx - p.body.x || 0.1 : rx || 0.1;
        const kz = primary ? cz - p.body.z : rz;
        mobs.hurt(m, power * (primary ? rxn.dmgMul : 0.85), kx, kz, primary ? 10 : 8, true, p, null, 'weight');
      }
      realm.burst(BURST.puff, cx, mob.y + 0.35, cz, 22, rxn.color);
      realm.burst(BURST.puff, cx, cy, cz, 24, rxn.color);
      break;
    }

    case 'superconduct': {
      // Frost + Storm: arcs frost-lightning applying MS_PIN + MS_LOOSE across up to 4 foes
      const chain = collectChainTargets(realm, mob, rxn.radius, 4);
      for (let idx = 0; idx < chain.length; idx++) {
        const m = chain[idx];
        if (!m.active) continue;
        const kx = m.x - cx || 0.1;
        const kz = m.z - cz;
        mobs.hurt(m, power * rxn.dmgMul, kx, kz, 3, idx === 0, p, null, 'loose');
        if (m.active) {
          applyState(realm, m, MS_PIN, 2.6, { by: p });
          applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2.5, { by: p });
        }
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, rxn.color);
      }
      realm.burst(BURST.puff, cx, mob.y + 0.35, cz, 22, rxn.color);
      break;
    }

    case 'crystal_collapse': {
      // Frost + Rift: burst + 4 radial piercing prismray splinters outward
      mobs.hurt(mob, power * 0.95, cx - p.body.x || 0.1, cz - p.body.z, 4, true, p, null, 'loose');
      const baseAng = p.body.yaw;
      for (let k = 0; k < 4; k++) {
        const ang = baseAng + (k * Math.PI) / 2;
        const sdx = Math.cos(ang);
        const sdz = Math.sin(ang);
        const proj = realm.proj.fire(
          'prismray',
          cx + sdx * 0.55,
          cy,
          cz + sdz * 0.55,
          sdx,
          0.02,
          sdz,
          power * rxn.dmgMul,
          p,
          0,
          44,
          'magic',
          4,
          true,
          0,
          0,
          0,
          0.65,
          { pierce: true, looseSec: MOB_LOOSE_S },
        );
        if (proj) proj.hit.add(mob.id);
      }
      realm.burst(BURST.puff, cx, mob.y + 0.35, cz, 20, rxn.color);
      realm.burst(BURST.puff, cx, cy, cz, 22, rxn.color);
      break;
    }
  }
}

/** Query the currently active (non-expired) elemental mark on a creature, or `null`. */
export function elementMarkOf(sim: Sim, mob: Mob): ElementKind | null {
  if (!mob.active) return null;
  const mark = mobMarks.get(mob);
  if (!mark || !mark.el) return null;
  return nowSec(sim) < mark.until ? mark.el : null;
}

/**
 * Apply an elemental affinity mark to `mob`. If `mob` already carries a DIFFERENT active element (and is off
 * per-mob reaction ICD), consumes the mark, executes the matching cross-elemental reaction, awards `+14` Concerto
 * Swap charge and `+10` Resonance Ult charge, and broadcasts the `['rxn', ...]` VFX tuple + sound.
 */
export function applyElementalMark(
  sim: Sim,
  p: SimPlayer,
  mob: Mob,
  el: ElementKind,
  baseDmg: number,
): ReactionKind | null {
  if (!mob.active || !mob.def.hostile) return null;

  const now = nowSec(sim);
  const realm = sim.realms[p.dim];
  const prev = mobMarks.get(mob);
  const activeEl = prev && prev.el && now < prev.until ? prev.el : null;

  // Fresh mark or same-element refresh
  if (!activeEl || activeEl === el) {
    mobMarks.set(mob, { el, until: now + MARK_DURATION_S, cdUntil: prev?.cdUntil ?? 0 });
    realm.burst(BURST.puff, mob.x, mob.y + mob.h * 0.65, mob.z, 6, ELEMENT_COLORS[el]);
    if (!activeEl) realm.sound(ELEMENT_SFX[el], 0.42, 1.0, mob.x, mob.y + mob.h * 0.5, mob.z);
    return null;
  }

  // Respect per-mob reaction ICD so combat stays snappy without recursive bursts
  if (prev && now < prev.cdUntil) {
    mobMarks.set(mob, { el, until: now + MARK_DURATION_S, cdUntil: prev.cdUntil });
    return null;
  }

  const rxn = reactionFor(activeEl, el);
  if (!rxn) return null;

  // Consume mark & start ICD immediately before dealing damage (prevents re-entrant loops)
  mobMarks.set(mob, { el: null, until: 0, cdUntil: now + REACTION_ICD_S });

  const rx = mob.x;
  const ry = mob.y + mob.h * 0.5;
  const rz = mob.z;

  executeReaction(sim, realm, p, mob, rxn, baseDmg);
  recordSynergyProc(p, 'reaction');

  // Reward Concerto Swap (+14) and Resonance Ult (+10), scaled by Awakening rate bonuses
  gainConcerto(sim, p, REACTION_CONCERTO_GAIN);
  const resBonus = (1 + awakeningBonusesOf(p).resRate) * p.stats.flasks.resGainMul;
  const rg = gainResonance(p.resCharge, REACTION_RESONANCE_GAIN * resBonus);
  p.resCharge = rg.next;
  p.statsDirty = true;
  sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
  if (rg.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);

  // Broadcast reaction VFX + bespoke reaction SFX + crisp hit shake
  const msg: ReactionVfxMsg = ['rxn', rxn.kind, rx, ry, rz, rxn.color];
  sim.sink.emit({ dim: p.dim, x: rx, y: ry, z: rz, r: BURST_R }, msg as unknown as Fx);
  realm.sound(REACTION_SFX[rxn.kind], 0.95, rxn.pitch, rx, ry, rz);
  sim.sink.emit({ p: p.slot }, ['k', 0.28]);

  return rxn.kind;
}

/** Read a player's current Concerto Swap energy (`0..CONCERTO_MAX`). */
export function concertoOf(p: SimPlayer): number {
  return getConcerto(p).charge;
}

/** Read a player's remaining Quick-Swap Intro cooldown in seconds (`>= 0`). */
export function introCdOf(p: SimPlayer): number {
  return getConcerto(p).cd;
}

/** Explicitly set a player's Concerto Swap energy (for `/concerto` cheats & tests) and emit HUD sync. */
export function setConcerto(sim: Sim, p: SimPlayer, v: number): void {
  const st = getConcerto(p);
  seedHeldWeapon(p, st);
  const clamped = Math.max(0, Math.min(CONCERTO_MAX, v));
  st.charge = clamped;
  syncConcertoHud(sim, p, st, true);
}

/**
 * Add Concerto Swap energy (`0..CONCERTO_MAX`) on melee/ranged/magic hits, parries, heavy attacks, active skills,
 * and elemental reactions. Emits `['cnc', charge]` HUD sync when changed meaningfully.
 */
export function gainConcerto(sim: Sim, p: SimPlayer, amount: number): number {
  const st = getConcerto(p);
  seedHeldWeapon(p, st);
  const prev = st.charge;
  const scaled = amount > 0 ? amount * (1 + awakeningBonusesOf(p).concertoRate) * p.stats.flasks.concertoGainMul : amount;
  const next = Math.max(0, Math.min(CONCERTO_MAX, prev + scaled));
  st.charge = next;
  syncConcertoHud(sim, p, st, false);
  if (prev < CONCERTO_MAX && next >= CONCERTO_MAX) {
    sim.sink.emit({ p: p.slot }, ['s', 'set_proc', 0.3, 1.35]);
    sim.sink.emit({ p: p.slot }, ['s', 'concerto_ready', 0.9, 1.0]);
  }
  return next;
}

/**
 * Handle a hotbar weapon switch to `newWeaponKey`. When switching to a *different* weapon at full Concerto energy
 * (`charge >= CONCERTO_MAX`) and off cooldown (`cd <= 0`), consumes Concerto, restores `+12` Arm/mana, grants
 * `0.35s` i-frames, and fires an instant weapon-family WuWa Intro Strike that applies the new weapon's element
 * (capable of detonating an Elemental Reaction immediately on marked enemies).
 */
export function onWeaponSwap(
  sim: Sim,
  p: SimPlayer,
  newWeaponKey: string,
  dx: number,
  dy: number,
  dz: number,
): SwapIntroResult {
  const st = getConcerto(p);
  const wpn = resolveWeapon(newWeaponKey);
  const style = introStyleForWeapon(newWeaponKey);
  if (!wpn || !style) {
    return { fired: false };
  }

  // First weapon seen establishes baseline without firing an intro from bare hands
  if (!st.lastWeapon) {
    st.lastWeapon = newWeaponKey;
    return { fired: false };
  }

  // Swapping to the same weapon key never triggers an Intro Strike
  if (newWeaponKey === st.lastWeapon) {
    return { fired: false };
  }

  // Dead/inactive, insufficient Concerto, or still on cooldown: update lastWeapon cleanly
  if (p.stats.dead || !active(p) || st.charge < CONCERTO_MAX || st.cd > 1e-6) {
    st.lastWeapon = newWeaponKey;
    return { fired: false };
  }

  // Commit Concerto spend, cooldown, mana restore, i-frames, and weapon tracking
  st.charge = 0;
  st.cd = INTRO_CD_S;
  st.lastWeapon = newWeaponKey;
  recordSynergyProc(p, 'intro');
  syncConcertoHud(sim, p, st, true);

  p.stats.mana = Math.min(p.stats.maxMana, p.stats.mana + INTRO_MANA_RESTORE);
  p.statsDirty = true;
  p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + INTRO_IFRAME_TICKS);
  p.swingSeq++;

  const realm = sim.realms[p.dim];
  const mobs = realm.mobs;
  const b = p.body;
  const [nx, ny, nz, hx, hz] = normLook(p, dx, dy, dz);
  const el = elementOfWeapon(newWeaponKey);
  const def = INTRO_STYLES[style];
  const itemDef = ITEMS.get(newWeaponKey);
  const color = el
    ? ELEMENT_COLORS[el]
    : (itemDef?.icon?.a ?? heroWeaponSpecOf(newWeaponKey)?.icon.a ?? 0x9be8ff);
  const baseDmg = Math.max(16, wpn.dmg * p.stats.dmgMult(wpn.style));
  const introDmg = baseDmg * def.dmgMul;

  let vfxX = b.x;
  let vfxY = b.y + 0.9;
  let vfxZ = b.z;
  let firstReaction: ReactionKind | null = null;

  const strikeWithEl = (
    m: Mob,
    dmg: number,
    kx: number,
    kz: number,
    knock: number,
    harm: 'edge' | 'weight' | 'fire' | 'loose',
  ): void => {
    if (!m.active || !m.def.hostile) return;
    if (el) {
      const rxn = applyElementalMark(sim, p, m, el, baseDmg);
      if (rxn && !firstReaction) firstReaction = rxn;
    }
    if (m.active) {
      mobs.hurt(m, dmg, kx, kz, knock, true, p, null, harm);
    }
  };

  switch (style) {
    case 'blade_plunge': {
      // Forward flash-plunge cleave covering close front arc + immediate plunge ring
      const cx = b.x + hx * 2.2;
      const cy = b.y + 0.9;
      const cz = b.z + hz * 2.2;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const dFront = Math.hypot(m.x - cx, m.y + m.h * 0.5 - cy, m.z - cz);
        const dSelf = Math.hypot(m.x - b.x, m.y + m.h * 0.5 - cy, m.z - b.z);
        if (dFront > def.radius && dSelf > 3.6) continue;
        strikeWithEl(m, introDmg, m.x - b.x || hx, m.z - b.z || hz, 6, 'edge');
        if (m.active && !m.boss) {
          m.vy = Math.max(m.vy, 3.6);
          m.onGround = false;
        }
      }
      vfxX = cx;
      vfxY = b.y + 0.6;
      vfxZ = cz;
      break;
    }

    case 'scythe_reap': {
      // 360-degree reaping spiral pulling non-boss hostiles inward and loosening defenses
      const cy = b.y + 0.9;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - b.x, m.y + m.h * 0.5 - cy, m.z - b.z);
        if (d > def.radius) continue;
        pullMobToward(realm, m, b.x, cy, b.z, 2.0, 6.5);
        strikeWithEl(m, introDmg, m.x - b.x || hx, m.z - b.z || hz, 4, 'edge');
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
      }
      vfxX = b.x;
      vfxY = b.y + 0.8;
      vfxZ = b.z;
      break;
    }

    case 'bow_volley': {
      // Instant snap-strike on aimed hostile (so elemental reaction detonates on swap!) + 5-shot fan volley
      const aimed = findAimedHostile(realm, p, nx, ny, nz, def.range, 0.5);
      if (aimed) {
        strikeWithEl(aimed, introDmg, nx || 0.1, nz, 5, 'edge');
        vfxX = aimed.x;
        vfxY = aimed.y + aimed.h * 0.5;
        vfxZ = aimed.z;
      } else {
        vfxX = b.x + nx * 2.4;
        vfxY = b.y + b.eye;
        vfxZ = b.z + nz * 2.4;
      }
      const projKind = wpn.proj ?? 'arrow';
      const projSpeed = Math.max(30, wpn.projSpeed ?? 36);
      const ox = b.x + nx * 0.7;
      const oy = b.y + b.eye - 0.1;
      const oz = b.z + nz * 0.7;
      const spreadAngles: readonly number[] = [-0.314, -0.157, 0, 0.157, 0.314];
      for (const ang of spreadAngles) {
        const [sdx, sdy, sdz] = yawRot(nx, ny, nz, ang);
        realm.proj.fire(
          projKind,
          ox,
          oy,
          oz,
          sdx,
          sdy,
          sdz,
          baseDmg * 0.72,
          p,
          0,
          projSpeed,
          wpn.style,
          3,
          true,
          0,
          0,
          0.35,
          0.85,
        );
      }
      break;
    }

    case 'lance_pierce': {
      // Piercing joust-lance corridor straight ahead along look direction
      const halfLen = def.range * 0.5;
      const cx = b.x + hx * halfLen;
      const cy = b.y + 1.0;
      const cz = b.z + hz * halfLen;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, cx, cy, cz, hx, hz, halfLen + 0.8, def.radius, 3.2)) continue;
        strikeWithEl(m, introDmg, hx, hz, 7, 'weight');
      }
      vfxX = cx;
      vfxY = cy;
      vfxZ = cz;
      break;
    }

    case 'grimoire_vortex': {
      // Arcane sigil vortex centered on aimed hostile (or 5 blocks ahead) pulling & blasting foes
      const aimed = findAimedHostile(realm, p, nx, ny, nz, def.range, 0.5);
      const vx = aimed ? aimed.x : b.x + hx * 5.0;
      const vy = aimed ? aimed.y + aimed.h * 0.5 : b.y + 1.1;
      const vz = aimed ? aimed.z : b.z + hz * 5.0;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - vx, m.y + m.h * 0.5 - vy, m.z - vz);
        if (d > def.radius) continue;
        pullMobToward(realm, m, vx, vy, vz, 2.5, 8.0);
        strikeWithEl(m, introDmg, vx - m.x || 0.1, vz - m.z, 3, 'loose');
      }
      vfxX = vx;
      vfxY = vy;
      vfxZ = vz;
      break;
    }
  }

  // Broadcast Intro Strike 3D VFX + bursts + sound + hit shake
  const introMsg: IntroVfxMsg = ['intro', style, vfxX, vfxY, vfxZ, nx, ny, nz, color];
  sim.sink.emit({ dim: p.dim, x: vfxX, y: vfxY, z: vfxZ, r: BURST_R }, introMsg as unknown as Fx);
  realm.burst(BURST.puff, vfxX, b.y + 0.5, vfxZ, 24, color);
  realm.burst(BURST.puff, vfxX, vfxY + 0.4, vfxZ, 20, color);
  realm.sound('concerto_intro', 0.95, 1.0, vfxX, vfxY, vfxZ);
  realm.sound(def.sound, 0.68, def.pitch, vfxX, vfxY, vfxZ);
  sim.sink.emit({ p: p.slot }, ['k', 0.24]);

  return { fired: true, style, element: el, reaction: firstReaction };
}

/** Advance per-player Quick-Swap Intro cooldowns and deterministic synergy clock by `dt` seconds. */
export function tickSynergy(sim: Sim, dt: number): void {
  if (dt <= 0) return;
  let c = simClocks.get(sim);
  if (!c) {
    c = { lastTick: sim.tick, sec: sim.tick * STEP + dt };
    simClocks.set(sim, c);
  } else {
    const tickDelta = Math.max(0, sim.tick - c.lastTick) * STEP;
    c.lastTick = sim.tick;
    c.sec += Math.max(tickDelta, dt);
  }
  for (const p of sim.players.values()) {
    const st = playerConcerto.get(p);
    if (!st || st.cd <= 0) continue;
    st.cd = Math.max(0, st.cd - dt);
  }
}
