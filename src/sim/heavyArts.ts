// Deterministic per-weapon Signature Heavy Attacks (RMB) simulation & delayed-effect ticker.
// Zero unseeded randomness / wall-clock / DOM / client imports (100% lint-sim clean).
import type { HarmKind } from '../data/harm';
import {
  type HeavyArtDef,
  type HeavyArtKind,
  type HeroWeaponSpec,
  NEW_HERO_WEAPON_SPECS,
  heavyArtForItem,
  heroWeaponSpecOf,
} from '../data/heavyArts';
import { ITEMS, type Style } from '../data/items';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../data/states';
import { type ElementKind, elementOfWeapon } from '../data/synergy';
import { awakeningBonusesOf } from './awakening';
import { BURST, type Fx } from './fx';
import type { Mob } from './mobs';
import { newRayHit, raycast } from './physics';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import { bodyFree } from './rules';
import type { Sim } from './sim';
import { BURN_S, MOB_LOOSE_S, apply as applyState } from './states';
import { applyElementalMark } from './synergy';
import { sendTp } from './travel';
import { gainResonance } from './ultimates';

export { NEW_HERO_WEAPON_SPECS, heavyArtForItem, type HeavyArtDef, type HeavyArtKind, type HeroWeaponSpec };

/** Wire/Fx tuple emitted when any Heavy Attack fires (cast locally to Fx until protocol.ts adds `'hart'`). */
export type HeavyVfxMsg = [
  'hart',
  HeavyArtKind,
  number, number, number,
  number, number, number,
  number,
  number,
];

export interface HeavyArtResult {
  ok: boolean;
  kind?: HeavyArtKind;
  cd?: number;
  reason?: string;
}

export interface PendingBloomBolt {
  projId: number;
  targetId: number;
  eta: number;
  resolved: boolean;
}

export interface PendingHeavy {
  dim: number;
  ownerId: string;
  ownerSlot: number;
  kind: HeavyArtKind;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  dmg: number;
  color: number;
  scale: number;
  timer: number;
  interval: number;
  pulses: number;
  totalPulses: number;
  halfLen?: number;
  rifts?: [number, number, number][];
  bolts?: PendingBloomBolt[];
  mobIds?: number[];
  el?: ElementKind | null;
}

const heavyCd = new WeakMap<SimPlayer, number>();
const pendingMap = new WeakMap<Sim, PendingHeavy[]>();
const ray = newRayHit();

const BOSS_HP_THRESHOLD = 180;

// Deterministic geometric offsets for multi-strike sky/orbital patterns.
const CONSTELLATION_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [2.1, 0],
  [1.05, 1.82],
  [-1.05, 1.82],
  [-2.1, 0],
  [0, -2.0],
];

const ARROW_RAIN_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1.8, 0.4],
  [-1.6, 1.1],
  [0.7, -1.9],
  [-1.2, -1.5],
  [2.3, -1.1],
  [-0.4, 2.2],
];

const COMET_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [2.1, 1.2],
  [-2.1, -1.2],
];

/** Remaining heavy-attack cooldown for `p` in seconds (>= 0). */
export function heavyCdOf(p: SimPlayer): number {
  return heavyCd.get(p) ?? 0;
}

/** Set remaining heavy-attack cooldown for `p` in seconds. */
export function setHeavyCd(p: SimPlayer, sec: number): void {
  if (sec <= 1e-6) heavyCd.delete(p);
  else heavyCd.set(p, sec);
}

/** Advance a single player's heavy-attack cooldown by `dt` seconds. Returns remaining cooldown. */
export function tickHeavyCooldown(p: SimPlayer, dt: number): number {
  if (dt <= 0) return heavyCdOf(p);
  const cur = heavyCd.get(p) ?? 0;
  if (cur <= 0) return 0;
  const next = cur - dt;
  if (next <= 1e-6) {
    heavyCd.delete(p);
    return 0;
  }
  heavyCd.set(p, next);
  return next;
}

/** Number of pending delayed heavy-attack effects currently active in `sim`. */
export function pendingHeavyCount(sim: Sim): number {
  return pendingMap.get(sim)?.length ?? 0;
}

/** Read-only snapshot of pending delayed heavy-attack effects in `sim`. */
export function pendingHeavyList(sim: Sim): readonly PendingHeavy[] {
  return pendingMap.get(sim) ?? [];
}

/** Clear all pending delayed heavy-attack effects for `sim`. */
export function clearHeavyArts(sim: Sim): void {
  pendingMap.delete(sim);
}

function pushPending(sim: Sim, entry: PendingHeavy): void {
  let list = pendingMap.get(sim);
  if (!list) {
    list = [];
    pendingMap.set(sim, list);
  }
  list.push(entry);
}

function emitHeavyVfx(
  sim: Sim,
  dim: number,
  kind: HeavyArtKind,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  color: number,
  scale: number,
): void {
  const msg: HeavyVfxMsg = ['hart', kind, x, y, z, dx, dy, dz, color, scale];
  sim.sink.emit({ dim, x, y, z, r: 72 }, msg as unknown as Fx);
}

/** Normalize a look direction, falling back to player body yaw/pitch when zero-length. */
function normLook(p: SimPlayer, dirX: number, dirY: number, dirZ: number): [number, number, number, number, number] {
  let dx = dirX, dy = dirY, dz = dirZ;
  let len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) {
    const b = p.body, cp = Math.cos(b.pitch);
    dx = -Math.sin(b.yaw) * cp;
    dy = Math.sin(b.pitch);
    dz = -Math.cos(b.yaw) * cp;
    len = Math.hypot(dx, dy, dz) || 1;
  }
  const nx = dx / len, ny = dy / len, nz = dz / len;
  const hLen = Math.hypot(nx, nz);
  const hx = hLen > 1e-6 ? nx / hLen : 0;
  const hz = hLen > 1e-6 ? nz / hLen : 1;
  return [nx, ny, nz, hx, hz];
}

function yawRot(dx: number, dy: number, dz: number, ang: number): [number, number, number] {
  if (ang === 0) return [dx, dy, dz];
  const c = Math.cos(ang), s = Math.sin(ang);
  return [dx * c + dz * s, dy, -dx * s + dz * c];
}

/** Point-to-segment XZ corridor check. */
function inCorridor(
  mx: number, my: number, mz: number,
  cx: number, cy: number, cz: number,
  hx: number, hz: number,
  halfLen: number, halfWidth: number, halfH: number,
): boolean {
  if (Math.abs(my - cy) > halfH) return false;
  const rx = mx - cx, rz = mz - cz;
  const along = rx * hx + rz * hz;
  if (along < -halfLen || along > halfLen) return false;
  const px = rx - hx * along, pz = rz - hz * along;
  return px * px + pz * pz <= halfWidth * halfWidth;
}

/** Forward dash along (hx, hz) with block-collision clamp and 1-block step-up tolerance. */
function dashForward(
  sim: Sim,
  realm: Realm,
  p: SimPlayer,
  hx: number,
  hz: number,
  maxDist: number,
): { sx: number; sy: number; sz: number; fx: number; fy: number; fz: number; moved: number } {
  const b = p.body;
  const sx = b.x, sy = b.y, sz = b.z;
  let fx = sx, fy = sy, fz = sz;
  const steps = Math.max(8, Math.ceil(maxDist * 2));
  for (let s = 1; s <= steps; s++) {
    const dist = (maxDist * s) / steps;
    const cx = sx + hx * dist;
    const cz = sz + hz * dist;
    if (bodyFree(realm, cx, fy, cz, b.hw, b.h)) {
      fx = cx; fz = cz;
    } else if (bodyFree(realm, cx, fy + 1, cz, b.hw, b.h)) {
      fx = cx; fy = fy + 1; fz = cz;
    } else {
      break;
    }
  }
  const moved = Math.hypot(fx - sx, fz - sz);
  if (moved > 0.05) {
    b.teleport(fx, fy, fz);
    p.fallPeak = fy;
    p.speedBudget = Math.max(p.speedBudget, maxDist * 2.5);
    sendTp(sim, p, false);
  }
  return { sx, sy, sz, fx, fy, fz, moved };
}

/** Find the best aimed hostile within `maxRange` along `(nx, ny, nz)`. */
function findAimedHostile(
  realm: Realm,
  p: SimPlayer,
  nx: number,
  ny: number,
  nz: number,
  maxRange: number,
  minDot = 0.45,
): Mob | null {
  const b = p.body;
  const ox = b.x, oy = b.y + b.eye, oz = b.z;
  let best: Mob | null = null;
  let bestScore = Infinity;
  const mobs = realm.mobs;
  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    const mx = m.x - ox, my = m.y + m.h * 0.5 - oy, mz = m.z - oz;
    const dist = Math.hypot(mx, my, mz);
    if (dist < 0.25 || dist > maxRange) continue;
    const dot = (mx * nx + my * ny + mz * nz) / dist;
    if (dot < minDot) continue;
    const perp = dist * Math.sqrt(Math.max(0, 1 - dot * dot));
    const score = perp * 2.2 + dist * 0.35;
    if (score < bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best ?? mobs.nearestHostile(ox, oy, oz, Math.min(maxRange, 7.5));
}

/** Pick aimed ground or hostile point up to `maxRange` blocks away. */
function aimedZone(
  realm: Realm,
  p: SimPlayer,
  nx: number,
  ny: number,
  nz: number,
  maxRange: number,
): [number, number, number] {
  const b = p.body;
  const ox = b.x, oy = b.y + b.eye, oz = b.z;
  const foe = findAimedHostile(realm, p, nx, ny, nz, maxRange, 0.55);
  if (foe) return [foe.x, foe.y, foe.z];
  raycast(realm, ox, oy, oz, nx, ny, nz, maxRange, ray, false, true);
  if (ray.hit) return [ray.x, Math.max(1, ray.y), ray.z];
  const dist = Math.min(maxRange, 12);
  return [b.x + nx * dist, Math.max(1, b.y + Math.max(-4, Math.min(6, ny * dist))), b.z + nz * dist];
}

/** Safely pull a non-boss mob toward `(tx, ty, tz)` by up to `maxStep` blocks plus inward velocity. */
function pullMobToward(realm: Realm, m: Mob, tx: number, ty: number, tz: number, maxStep: number, pullSpeed: number): void {
  const vx = tx - m.x, vy = ty - (m.y + m.h * 0.5), vz = tz - m.z;
  const d = Math.hypot(vx, vz);
  if (d < 0.2) return;
  const inv = 1 / d;
  const isHeavy = !!m.boss;
  const sp = isHeavy ? pullSpeed * 0.35 : pullSpeed;
  m.vx = vx * inv * sp;
  m.vz = vz * inv * sp;
  m.vy = Math.max(m.vy, Math.min(4.5, (vy / Math.max(1, d)) * 4 + 1.8));
  m.onGround = false;
  if (!isHeavy && d > 1.1) {
    const step = Math.min(d - 1.0, maxStep);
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

/** Find a safe stand position near `(gx, gy, gz)` for player body. */
function findSafeStand(realm: Realm, p: SimPlayer, gx: number, gy: number, gz: number, fallbackX: number, fallbackZ: number): [number, number, number] {
  const b = p.body;
  if (bodyFree(realm, gx, gy, gz, b.hw, b.h)) return [gx, gy, gz];
  if (bodyFree(realm, gx, gy + 1, gz, b.hw, b.h)) return [gx, gy + 1, gz];
  const offsets: readonly (readonly [number, number])[] = [
    [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6],
    [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2],
  ];
  for (const [ox, oz] of offsets) {
    const cx = fallbackX + ox, cz = fallbackZ + oz;
    if (bodyFree(realm, cx, gy, cz, b.hw, b.h)) return [cx, gy, cz];
    if (bodyFree(realm, cx, gy + 1, cz, b.hw, b.h)) return [cx, gy + 1, cz];
  }
  return [b.x, b.y, b.z];
}

/** Launch the player with velocity `(vx, vy, vz)` and bump movement validation budgets cleanly. */
function launchPlayer(sim: Sim, p: SimPlayer, vx: number, vy: number, vz: number): void {
  const b = p.body;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz;
  b.onGround = false;
  p.fallPeak = b.y;
  p.riseY = b.y;
  p.riseTick = sim.tick;
  p.launchTick = Math.max(p.launchTick, sim.tick + 90);
  p.speedBudget = Math.max(p.speedBudget, Math.hypot(vx, vz) + 6);
}

/** Deal damage cleanly through `realm.mobs.hurt` with optional lifesteal and elemental mark/reaction hook. */
function strikeMob(
  realm: Realm,
  p: SimPlayer | null,
  m: Mob,
  raw: number,
  kx: number,
  kz: number,
  knock: number,
  crit: boolean,
  harm: HarmKind = 'edge',
  via: Mob | null = null,
  el?: ElementKind | null,
): void {
  if (!m.active) return;
  realm.mobs.hurt(m, raw, kx, kz, knock, crit, p, via, harm);
  if (p && m.active && m.def.hostile) {
    const markEl = el !== undefined ? el : (p.inv.held()?.k ? elementOfWeapon(p.inv.held()!.k) : null);
    if (markEl) applyElementalMark(realm.sim, p, m, markEl, raw);
  }
  const leech = p ? p.stats.leechRate(0.05) : 0;
  if (p && leech > 0 && !p.stats.dead) {
    p.stats.heal(Math.max(1, Math.min(p.stats.lifesteal && p.stats.trophyAura.lifeLeech > 0 ? 8 : 6, Math.round(raw * leech))));
    p.statsDirty = true;
  }
}

/** Trigger the held weapon's Signature Heavy Attack (RMB). */
export function triggerHeavyArt(
  sim: Sim,
  p: SimPlayer,
  dx: number,
  dy: number,
  dz: number,
): HeavyArtResult {
  const st = p.stats;
  if (st.dead) return { ok: false, reason: 'dead' };

  const it = p.inv.held();
  if (!it) return { ok: false, reason: 'no_weapon' };

  const itemDef = ITEMS.get(it.k);
  const wpn = itemDef?.weapon ?? heroWeaponSpecOf(it.k)?.weapon;
  if (!wpn) return { ok: false, reason: 'no_weapon' };

  const art: HeavyArtDef = heavyArtForItem(it.k, wpn.style);
  const curCd = heavyCdOf(p);
  if (curCd > 1e-6) return { ok: false, kind: art.kind, cd: curCd, reason: 'cooldown' };

  if (!p.modes.creative && st.mana < art.mana) {
    return { ok: false, kind: art.kind, reason: 'mana' };
  }

  // Commit resource spend, cooldown, and Resonance Ultimate gain
  if (!p.modes.creative) st.mana = Math.max(0, st.mana - art.mana);
  setHeavyCd(p, art.cd);
  p.swingSeq++;
  const rg = gainResonance(p.resCharge, art.resGain * (1 + awakeningBonusesOf(p).resRate) * st.resGainMul());
  p.resCharge = rg.next;
  p.statsDirty = true;
  sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
  if (rg.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
  const artEl = elementOfWeapon(it.k);
  const scheduleHeavy = (entry: PendingHeavy): void => pushPending(sim, { ...entry, el: artEl });

  const realm = sim.realms[p.dim];
  const mobs = realm.mobs;
  const b = p.body;
  const style: Style = wpn.style;
  const airMul = !p.grounded || p.gliding ? st.flasks.airDmgMul : 1;
  const baseDmg = Math.max(10, wpn.dmg * st.dmgMult(style) * st.flasks.artDmgMul * airMul);
  const [nx, ny, nz, hx, hz] = normLook(p, dx, dy, dz);

  let vfxX = b.x, vfxY = b.y + 1.0, vfxZ = b.z;

  switch (art.kind) {
    // ------------------------------------------------------------------
    // 1. EMBER DRAW (`ashen_katana`)
    // ------------------------------------------------------------------
    case 'ember_draw': {
      p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 15);
      const d = dashForward(sim, realm, p, hx, hz, 7);
      const reach = Math.max(d.moved, 5.0);
      const mx = d.sx + hx * (reach * 0.5);
      const my = (d.sy + d.fy) * 0.5;
      const mz = d.sz + hz * (reach * 0.5);
      const halfLen = reach * 0.5 + 1.2;
      const passedIds: number[] = [];

      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, mx, my + 0.9, mz, hx, hz, halfLen, 2.2, 3.0)) continue;
        strikeMob(realm, p, m, baseDmg * 1.15, hx, hz, 4, false, 'fire');
        if (m.active) {
          applyState(realm, m, MS_BURN, BURN_S + 1, { by: p, flat: Math.max(6, baseDmg * 0.25) });
          passedIds.push(m.id);
        }
      }
      realm.burst(BURST.puff, d.sx, d.sy + 0.9, d.sz, 12, art.color);
      realm.burst(BURST.puff, d.fx, d.fy + 0.9, d.fz, 16, art.color);
      vfxX = mx; vfxY = my + 1.0; vfxZ = mz;

      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'ember_draw',
        x: mx, y: my, z: mz, dx: hx, dy: 0, dz: hz,
        dmg: baseDmg * 1.65, color: art.color, scale: art.scale,
        timer: 0.35, interval: 0.35, pulses: 1, totalPulses: 1,
        halfLen, mobIds: passedIds,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 2. DIM SHEATH (`veil_odachi`)
    // ------------------------------------------------------------------
    case 'dim_sheath': {
      p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 18);
      const d = dashForward(sim, realm, p, hx, hz, 9);
      const reach = Math.max(d.moved, 6.0);
      const mx = d.sx + hx * (reach * 0.5);
      const my = (d.sy + d.fy) * 0.5;
      const mz = d.sz + hz * (reach * 0.5);
      const halfLen = reach * 0.5 + 1.25;

      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, mx, my + 0.9, mz, hx, hz, halfLen, 2.4, 3.2)) continue;
        strikeMob(realm, p, m, baseDmg * 1.25, hx, hz, 4, false, 'edge');
      }

      const rifts: [number, number, number][] = [0.25, 0.55, 0.85].map((t) => [
        d.sx + hx * reach * t,
        d.sy + (d.fy - d.sy) * t + 0.9,
        d.sz + hz * reach * t,
      ]);
      for (const [rx, ry, rz] of rifts) realm.burst(BURST.puff, rx, ry, rz, 10, art.color);
      vfxX = mx; vfxY = my + 1.0; vfxZ = mz;

      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'dim_sheath',
        x: mx, y: my, z: mz, dx: hx, dy: 0, dz: hz,
        dmg: baseDmg * 1.35, color: art.color, scale: art.scale,
        timer: 0.45, interval: 0.45, pulses: 1, totalPulses: 1,
        rifts,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 3. SPORE THROW (`hollow_scythe`)
    // ------------------------------------------------------------------
    case 'spore_throw': {
      const range = 12;
      const ox = b.x, oy = b.y + 1.0, oz = b.z;
      const cx = ox + hx * (range * 0.5), cz = oz + hz * (range * 0.5);
      let hits = 0;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, cx, oy, cz, hx, hz, range * 0.5 + 0.8, 2.0, 2.8)) continue;
        strikeMob(realm, p, m, baseDmg * art.dmgMul, -hx, -hz, 2, false, 'edge');
        if (m.active) pullMobToward(realm, m, ox + hx * 1.6, b.y + 0.6, oz + hz * 1.6, 4.5, 11);
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.6, m.z, 10, 0x8ef8b0);
        hits++;
      }
      if (hits > 0) {
        const healAmt = Math.min(Math.round(st.maxHp * 0.35), hits * Math.max(5, Math.round(st.maxHp * 0.06)));
        st.heal(healAmt);
        p.statsDirty = true;
        realm.floater(b.x, b.y + 2.0, b.z, `+${healAmt}`, '#7fd66b', false);
        realm.burst(BURST.puff, b.x, b.y + 1.1, b.z, 12, 0x8ef8b0);
      }
      if (!realm.proj.full) {
        realm.proj.fire('moonblade', ox + hx * 0.6, oy, oz + hz * 0.6, nx, ny * 0.4, nz, baseDmg * 0.4, p, 0, 28, style, 2, false, 0, 0, 0, 0.9, { retT: 0.42, pierce: true });
      }
      vfxX = cx; vfxY = oy; vfxZ = cz;
      break;
    }

    // ------------------------------------------------------------------
    // 4. SOUL GUILLOTINE (`seam_reaper`)
    // ------------------------------------------------------------------
    case 'soul_guillotine': {
      const range = 9;
      let killed = false;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - b.x, ry = m.y + m.h * 0.5 - (b.y + 1.0), rz = m.z - b.z;
        const dist = Math.hypot(rx, ry, rz);
        if (dist > range || Math.abs(ry) > 3.5) continue;
        const hDist = Math.hypot(rx, rz);
        const dot = hDist > 0.05 ? (rx * hx + rz * hz) / hDist : 1;
        if (dot < 0.35 && dist > 2.2) continue;

        const isExecute = m.hp / Math.max(1, m.maxHp) < 0.45;
        const raw = baseDmg * art.dmgMul * (isExecute ? 1.65 : 1.0);
        strikeMob(realm, p, m, raw, hx, hz, 7, isExecute, 'edge');
        if (isExecute) realm.burst(BURST.puff, m.x, m.y + m.h * 0.7, m.z, 14, 0xf6a0f0);
        if (!m.active) killed = true;
      }
      if (killed) {
        setHeavyCd(p, heavyCdOf(p) * 0.5);
        realm.burst(BURST.puff, b.x, b.y + 1.2, b.z, 18, 0x5ab8ff);
        realm.sound('crit', 0.9, 1.3, b.x, b.y + 1, b.z);
      }
      vfxX = b.x + hx * 4.5; vfxY = b.y + 1.0; vfxZ = b.z + hz * 4.5;
      break;
    }

    // ------------------------------------------------------------------
    // 5. VINE VAULT (`thorn_fangs`)
    // ------------------------------------------------------------------
    case 'vine_vault': {
      const range = 4.2;
      const sx = b.x, sy = b.y + 0.9, sz = b.z;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - sx, m.y + m.h * 0.5 - sy, m.z - sz);
        if (d > range) continue;
        for (let hit = 0; hit < 4; hit++) {
          if (!m.active) break;
          strikeMob(realm, p, m, baseDmg * 0.5, m.x - sx || hx, m.z - sz || hz, hit === 3 ? 6 : 1.5, hit === 3, 'edge');
        }
      }
      launchPlayer(sim, p, -hx * 8.5, 9.5, -hz * 8.5);
      realm.burst(BURST.puff, sx, sy, sz, 16, art.color);
      vfxX = sx; vfxY = sy; vfxZ = sz;
      break;
    }

    // ------------------------------------------------------------------
    // 6. MIRROR AMBUSH (`eclipse_fangs`)
    // ------------------------------------------------------------------
    case 'mirror_ambush': {
      const target = findAimedHostile(realm, p, nx, ny, nz, 11, 0.35);
      // Always reset dash cooldown on Mirror Ambush
      p.dashCdTick = -1e9;
      p.body.dashCd = 0;

      if (target) {
        const toX = target.x - b.x, toZ = target.z - b.z;
        const toLen = Math.hypot(toX, toZ) || 1;
        const dirX = toX / toLen, dirZ = toZ / toLen;
        const behindDist = target.hw + b.hw + 1.1;
        const wantX = target.x + dirX * behindDist;
        const wantZ = target.z + dirZ * behindDist;
        const [px, py, pz] = findSafeStand(realm, p, wantX, target.y, wantZ, target.x, target.z);
        realm.burst(BURST.teleport, b.x, b.y + 0.9, b.z, b.h, art.color);
        b.teleport(px, py, pz);
        b.yaw = Math.atan2(-(target.x - px), -(target.z - pz));
        p.fallPeak = py;
        p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 12);
        sendTp(sim, p, false);

        strikeMob(realm, p, target, baseDmg * 2.4, dirX, dirZ, 6, true, 'edge');
        realm.burst(BURST.puff, target.x, target.y + target.h * 0.6, target.z, 18, art.color);
        vfxX = target.x; vfxY = target.y + target.h * 0.6; vfxZ = target.z;
      } else {
        const d = dashForward(sim, realm, p, hx, hz, 6);
        realm.burst(BURST.teleport, d.fx, d.fy + 0.9, d.fz, b.h, art.color);
        vfxX = d.fx; vfxY = d.fy + 0.9; vfxZ = d.fz;
      }
      break;
    }

    // ------------------------------------------------------------------
    // 7. BLOOM RING (`spore_grimoire`, `spore_well_staff`, `seeker_harp`)
    // ------------------------------------------------------------------
    case 'bloom_ring': {
      const ox = b.x, oy = b.y + b.eye - 0.15, oz = b.z;
      const cands: { m: Mob; score: number }[] = [];
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - ox, m.y + m.h * 0.5 - oy, m.z - oz);
        if (d <= 16) cands.push({ m, score: d });
      }
      cands.sort((a, c) => a.score - c.score);

      const bolts: PendingBloomBolt[] = [];
      const count = 5;
      for (let k = 0; k < count; k++) {
        const target = cands.length > 0 ? cands[k % cands.length].m : null;
        let bdx: number, bdy: number, bdz: number;
        let eta = 0.25;
        if (target) {
          const tx = target.x - ox, ty = target.y + target.h * 0.5 - oy, tz = target.z - oz;
          const tl = Math.hypot(tx, ty, tz) || 1;
          // Spread slightly around aim vector while still steering tightly toward distinct targets
          const spread = (k - 2) * 0.14;
          [bdx, bdy, bdz] = yawRot(tx / tl, ty / tl + 0.08, tz / tl, spread);
          eta = Math.max(0.12, Math.min(0.45, tl / 26));
        } else {
          const spread = (k - 2) * 0.24;
          [bdx, bdy, bdz] = yawRot(nx, ny + 0.05, nz, spread);
          eta = 0.4;
        }
        const pr = realm.proj.full
          ? null
          : realm.proj.fire('sporebomb', ox + bdx * 0.5, oy, oz + bdz * 0.5, bdx, bdy, bdz, baseDmg * 0.55, p, 0, 26, 'magic', 2, false, 0, 0, 0, 1.3, { homing: 14 });
        if (target || pr) {
          bolts.push({ projId: pr?.id ?? 0, targetId: target?.id ?? 0, eta, resolved: false });
        }
      }
      if (bolts.length > 0) {
        scheduleHeavy({
          dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'bloom_ring',
          x: ox, y: oy, z: oz, dx: nx, dy: ny, dz: nz,
          dmg: baseDmg * 0.55, color: art.color, scale: art.scale,
          timer: 0, interval: 0.05, pulses: 1, totalPulses: 1,
          bolts,
        });
      }
      realm.burst(BURST.puff, ox, oy, oz, 14, art.color);
      vfxX = ox; vfxY = oy; vfxZ = oz;
      break;
    }

    // ------------------------------------------------------------------
    // 8. CONSTELLATION (`astral_codex`, `prism_star_focus`)
    // ------------------------------------------------------------------
    case 'constellation': {
      const [tx, ty, tz] = aimedZone(realm, p, nx, ny, nz, 18);
      realm.burst(BURST.puff, tx, ty + 10, tz, 20, art.color);
      realm.burst(BURST.puff, tx, ty + 0.4, tz, 14, art.color);
      vfxX = tx; vfxY = ty + 10; vfxZ = tz;

      const interval = 1.0 / 6;
      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'constellation',
        x: tx, y: ty, z: tz, dx: hx, dy: -1, dz: hz,
        dmg: baseDmg * 0.72, color: art.color, scale: art.scale,
        timer: interval, interval, pulses: 6, totalPulses: 6,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 9. PRISM RAIL (`prism_raillance`, `tempest_arc_focus`)
    // ------------------------------------------------------------------
    case 'prism_rail': {
      const ox = b.x, oy = b.y + b.eye - 0.1, oz = b.z;
      const maxLen = 22;
      raycast(realm, ox, oy, oz, nx, ny, nz, maxLen, ray, false, true);
      const beamLen = ray.hit ? ray.dist : maxLen;

      const pierced: Mob[] = [];
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - ox, ry = m.y + m.h * 0.5 - oy, rz = m.z - oz;
        const along = rx * nx + ry * ny + rz * nz;
        if (along < 0.2 || along > beamLen + 0.5) continue;
        const px = rx - nx * along, py = ry - ny * along, pz = rz - nz * along;
        const tubeR = m.hw + 0.95;
        if (px * px + py * py + pz * pz <= tubeR * tubeR) {
          pierced.push(m);
        }
      }

      for (const m of pierced) {
        strikeMob(realm, p, m, baseDmg * art.dmgMul, nx, nz, 5, true, 'edge');
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, art.color);

        // Refract 2 secondary beams into the 2 nearest distinct hostiles within 7 blocks
        const near: { q: Mob; d: number }[] = [];
        for (let i = 0; i < mobs.hi; i++) {
          const q = mobs.list[i];
          if (!q.active || q === m || !q.def.hostile) continue;
          const d = Math.hypot(q.x - m.x, q.y + q.h * 0.5 - (m.y + m.h * 0.5), q.z - m.z);
          if (d <= 7) near.push({ q, d });
        }
        near.sort((a, c) => a.d - c.d);
        for (let k = 0; k < Math.min(2, near.length); k++) {
          const q = near[k].q;
          const rdx = q.x - m.x, rdz = q.z - m.z;
          strikeMob(realm, p, q, baseDmg * 0.95, rdx || hx, rdz || hz, 3, false, 'edge');
          realm.burst(BURST.puff, q.x, q.y + q.h * 0.5, q.z, 10, 0x5ab8ff);
        }
      }

      vfxX = ox + nx * Math.min(beamLen, 11);
      vfxY = oy + ny * Math.min(beamLen, 11);
      vfxZ = oz + nz * Math.min(beamLen, 11);
      break;
    }

    // ------------------------------------------------------------------
    // 10. METEOR JOUST (`solstice_lance`, `long_pike`)
    // ------------------------------------------------------------------
    case 'meteor_joust': {
      // 0.55s i-frames at 60 TPS = 33 ticks
      p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 33);
      const d = dashForward(sim, realm, p, hx, hz, 12);
      const reach = Math.max(d.moved, 6.0);
      const mx = d.sx + hx * (reach * 0.5);
      const my = (d.sy + d.fy) * 0.5;
      const mz = d.sz + hz * (reach * 0.5);

      // Skewer foes along the solar lance cone
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, mx, my + 0.9, mz, hx, hz, reach * 0.5 + 1.0, 2.3, 3.0)) continue;
        strikeMob(realm, p, m, baseDmg * 1.35, hx, hz, 6, false, 'fire');
        if (m.active) applyState(realm, m, MS_BURN, BURN_S + 1, { by: p, flat: Math.max(8, baseDmg * 0.25) });
      }

      // Molten crater detonation at terminus
      const craterR = 4.8;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const cx = m.x - d.fx, cz = m.z - d.fz;
        if (Math.hypot(cx, m.y - d.fy, cz) > craterR) continue;
        strikeMob(realm, p, m, baseDmg * 1.55, cx || hx, cz || hz, 9, true, 'fire');
        if (m.active) applyState(realm, m, MS_BURN, BURN_S + 2, { by: p, flat: Math.max(10, baseDmg * 0.3) });
      }
      realm.burst(BURST.slamRing, d.fx, d.fy + 0.3, d.fz, craterR, art.color);
      realm.burst(BURST.eruption, d.fx, d.fy + 0.3, d.fz, 20, 0xff7a2a);
      vfxX = d.fx; vfxY = d.fy + 1.0; vfxZ = d.fz;
      break;
    }

    // ------------------------------------------------------------------
    // 11. CRESCENT SUNDER (`eclipse_cleaver`, `cairn_edge`)
    // ------------------------------------------------------------------
    case 'crescent_sunder': {
      const range = 18;
      const sx = b.x, sy = b.y + 1.0, sz = b.z;
      const mx = sx + hx * (range * 0.5), mz = sz + hz * (range * 0.5);
      const halfLen = range * 0.5 + 0.8;

      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, mx, sy, mz, hx, hz, halfLen, 2.2, 4.5)) continue;
        strikeMob(realm, p, m, baseDmg * 1.5, hx, hz, 7, true, 'edge');
      }
      if (!realm.proj.full) {
        realm.proj.fire('moonblade', sx + hx * 0.8, sy, sz + hz * 0.8, hx, 0, hz, baseDmg * 0.55, p, 0, 32, 'melee', 4, false, 0, 0, 0, 0.75, { pierce: true });
      }
      realm.burst(BURST.puff, mx, sy, mz, 18, art.color);
      vfxX = mx; vfxY = sy; vfxZ = mz;

      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'crescent_sunder',
        x: mx, y: sy, z: mz, dx: hx, dy: 0, dz: hz,
        dmg: baseDmg * 0.95, color: art.color, scale: art.scale,
        timer: 0.35, interval: 0.35, pulses: 2, totalPulses: 2,
        halfLen,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 12. TECTONIC SHATTER (`world_breaker`, `seam_breaker`)
    // ------------------------------------------------------------------
    case 'tectonic_shatter': {
      const radius = 10;
      const ox = b.x, oy = b.y, oz = b.z;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - ox, rz = m.z - oz;
        if (Math.hypot(rx, m.y - oy, rz) > radius) continue;
        strikeMob(realm, p, m, baseDmg * art.dmgMul, rx || hx, rz || hz, 8, false, 'weight');
        if (m.active) {
          if (!m.boss) {
            m.vy += 11;
            m.onGround = false;
          }
          applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 3, { by: p });
        }
      }
      realm.burst(BURST.slamRing, ox, oy + 0.3, oz, radius, art.color);
      realm.burst(BURST.eruption, ox, oy + 0.3, oz, 22, art.color);
      vfxX = ox; vfxY = oy + 0.5; vfxZ = oz;
      break;
    }

    // ------------------------------------------------------------------
    // 13. BRIAR ERUPTION (`woodland_cleaver`)
    // ------------------------------------------------------------------
    case 'briar_eruption': {
      const struck = new Set<number>();
      for (let s = 1; s <= 5; s++) {
        const dist = s * 2.2;
        const sx = b.x + hx * dist;
        const sz = b.z + hz * dist;
        const sy = b.y;
        realm.burst(BURST.eruption, sx, sy + 0.2, sz, 10, art.color);
        for (let i = 0; i < mobs.hi; i++) {
          const m = mobs.list[i];
          if (!m.active || !m.def.hostile || struck.has(m.id)) continue;
          if (Math.hypot(m.x - sx, m.y - sy, m.z - sz) > 2.2) continue;
          struck.add(m.id);
          strikeMob(realm, p, m, baseDmg * art.dmgMul, hx, hz, 2, false, 'edge');
          if (m.active) {
            applyState(realm, m, MS_PIN, 3.5, { by: p });
            if (!m.boss) { m.vx = 0; m.vz = 0; }
          }
        }
      }
      vfxX = b.x + hx * 5.5; vfxY = b.y + 0.6; vfxZ = b.z + hz * 5.5;
      break;
    }

    // ------------------------------------------------------------------
    // 14. SOLAR WHIRL (`solstice_halberd`, `ward_aegis_blade`)
    // ------------------------------------------------------------------
    case 'solar_whirl': {
      const radius = 6.5;
      const ox = b.x, oy = b.y + 0.9, oz = b.z;
      // Destroy nearby hostile projectiles
      const prList = realm.proj.list;
      for (let i = 0; i < realm.proj.hi; i++) {
        const pr = prList[i];
        if (!pr.active || pr.player) continue;
        if (Math.hypot(pr.x - ox, pr.y - oy, pr.z - oz) <= radius) {
          pr.active = false;
          sim.sink.emit({ dim: p.dim }, ['pe', pr.id, pr.x, pr.y, pr.z, 0]);
          realm.burst(BURST.puff, pr.x, pr.y, pr.z, 6, art.color);
        }
      }
      // Burn & knock back every hostile in 360° radius
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - ox, rz = m.z - oz;
        if (Math.hypot(rx, m.y + m.h * 0.5 - oy, rz) > radius) continue;
        strikeMob(realm, p, m, baseDmg * art.dmgMul, rx || hx, rz || hz, 10, false, 'fire');
        if (m.active) applyState(realm, m, MS_BURN, BURN_S + 1, { by: p, flat: Math.max(8, baseDmg * 0.28) });
      }
      realm.burst(BURST.slamRing, ox, b.y + 0.4, oz, radius, art.color);
      vfxX = ox; vfxY = oy; vfxZ = oz;
      break;
    }

    // ------------------------------------------------------------------
    // 15. ABYSSAL REEL (`void_harpoon`)
    // ------------------------------------------------------------------
    case 'abyssal_reel': {
      const target = findAimedHostile(realm, p, nx, ny, nz, 16, 0.45);
      if (target) {
        const isBoss = !!target.boss || target.maxHp >= BOSS_HP_THRESHOLD;
        if (isBoss) {
          // Yank PLAYER straight to the boss with 0.4s i-frames (24 ticks) + strike
          const toX = b.x - target.x, toZ = b.z - target.z;
          const tl = Math.hypot(toX, toZ) || 1;
          const gap = target.hw + b.hw + 0.9;
          const wantX = target.x + (toX / tl) * gap;
          const wantZ = target.z + (toZ / tl) * gap;
          const [px, py, pz] = findSafeStand(realm, p, wantX, target.y, wantZ, target.x, target.z);
          b.teleport(px, py, pz);
          p.fallPeak = py;
          p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 24);
          p.speedBudget = Math.max(p.speedBudget, 32);
          sendTp(sim, p, false);

          strikeMob(realm, p, target, baseDmg * 1.75, -toX / tl, -toZ / tl, 5, true, 'edge');
          realm.burst(BURST.puff, target.x, target.y + target.h * 0.6, target.z, 18, art.color);
          vfxX = target.x; vfxY = target.y + target.h * 0.6; vfxZ = target.z;
        } else {
          // Yank non-boss ENEMY straight to the player + slam
          const wantX = b.x + hx * (b.hw + target.hw + 1.0);
          const wantZ = b.z + hz * (b.hw + target.hw + 1.0);
          if (bodyFree(realm, wantX, b.y, wantZ, target.hw, target.h)) {
            target.x = wantX;
            target.y = b.y;
            target.z = wantZ;
          } else {
            pullMobToward(realm, target, b.x + hx * 1.5, b.y + 0.5, b.z + hz * 1.5, 14, 18);
          }
          target.vx = -hx * 6;
          target.vz = -hz * 6;
          target.vy = 3.5;
          target.onGround = false;
          strikeMob(realm, p, target, baseDmg * art.dmgMul, -hx, -hz, 4, true, 'weight');
          if (target.active) applyState(realm, target, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
          realm.burst(BURST.slamRing, target.x, target.y + 0.3, target.z, 3.5, art.color);
          vfxX = target.x; vfxY = target.y + 0.8; vfxZ = target.z;
        }
      } else {
        if (!realm.proj.full) {
          realm.proj.fire('prismray', b.x + nx * 0.5, b.y + b.eye - 0.1, b.z + nz * 0.5, nx, ny, nz, baseDmg * 0.9, p, 0, 48, style, 2, false, 0, 0, 0, 0.5, { yank: { speed: 16, loose: 4 } });
        }
        vfxX = b.x + nx * 4; vfxY = b.y + b.eye; vfxZ = b.z + nz * 4;
      }
      break;
    }

    // ------------------------------------------------------------------
    // 16. CINDER CLUSTER (`ember_flail`, `ash_cinder_bow`)
    // ------------------------------------------------------------------
    case 'cinder_cluster': {
      const ox = b.x, oy = b.y + b.eye - 0.15, oz = b.z;
      const angles = [-0.16, 0, 0.16];
      for (const ang of angles) {
        if (realm.proj.full) break;
        const [rx, ry, rz] = yawRot(nx, Math.max(-0.2, ny + 0.12), nz, ang);
        realm.proj.fire(
          'sandball', ox + rx * 0.5, oy, oz + rz * 0.5, rx, ry, rz,
          baseDmg * 1.15, p, 0, 24, style, 5, false, 0, 10, 0.85, 1.1,
          { bounces: 2, bounceMul: 0.25, bounceBoom: { r: 4.5, dmgMul: 0.75, color: 0xff7a2a, burn: 10 } },
        );
      }
      realm.burst(BURST.puff, ox + nx * 0.8, oy, oz + nz * 0.8, 16, art.color);
      vfxX = ox + nx * 1.2; vfxY = oy; vfxZ = oz + nz * 1.2;
      break;
    }

    // ------------------------------------------------------------------
    // 17. ARROW RAIN (`sky_weaver_bow`, `lunar_longbow`, `cairn_bow`)
    // ------------------------------------------------------------------
    case 'arrow_rain': {
      const [tx, ty, tz] = aimedZone(realm, p, nx, ny, nz, 22);
      realm.burst(BURST.puff, tx, ty + 0.4, tz, 14, art.color);
      realm.burst(BURST.puff, tx, ty + 14, tz, 14, art.color);
      vfxX = tx; vfxY = ty + 0.5; vfxZ = tz;

      const interval = 0.6 / 7;
      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'arrow_rain',
        x: tx, y: ty, z: tz, dx: 0, dy: -1, dz: 0,
        dmg: baseDmg * 0.48, color: art.color, scale: art.scale,
        timer: interval, interval, pulses: 7, totalPulses: 7,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 18. COMET BARRAGE (`comet_bow`, `starfall_blade`)
    // ------------------------------------------------------------------
    case 'comet_barrage': {
      const [tx, ty, tz] = aimedZone(realm, p, nx, ny, nz, 22);
      realm.burst(BURST.puff, tx, ty + 0.5, tz, 16, art.color);
      realm.burst(BURST.puff, tx, ty + 15, tz, 18, 0xffe27a);
      vfxX = tx; vfxY = ty + 0.6; vfxZ = tz;

      const interval = 0.7 / 3;
      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'comet_barrage',
        x: tx, y: ty, z: tz, dx: 0, dy: -1, dz: 0,
        dmg: baseDmg * 1.15, color: art.color, scale: art.scale,
        timer: interval, interval, pulses: 3, totalPulses: 3,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 19. TAILWIND JUMP (`gale_greatbow`, `prism_crossbow`)
    // ------------------------------------------------------------------
    case 'tailwind_jump': {
      const ox = b.x, oy = b.y + b.eye - 0.15, oz = b.z;
      const boltKind = it.k === 'prism_crossbow' ? 'prismray' : 'arrow';
      const count = 7;
      const spread = 0.66;
      for (let i = 0; i < count; i++) {
        if (realm.proj.full) break;
        const ang = ((i / (count - 1)) - 0.5) * spread;
        const [rx, ry, rz] = yawRot(nx, ny, nz, ang);
        realm.proj.fire(boltKind, ox + rx * 0.45, oy, oz + rz * 0.45, rx, ry, rz, baseDmg * 0.55, p, 0, 42, 'ranged', 4, false, 0, 0, 0.25, 0.75);
      }
      // Point-blank gale shockwave knockback
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - ox, rz = m.z - oz;
        const d = Math.hypot(rx, m.y + m.h * 0.5 - oy, rz);
        if (d > 6.5) continue;
        const hd = Math.hypot(rx, rz);
        const dot = hd > 0.05 ? (rx * hx + rz * hz) / hd : 1;
        if (dot < 0.3 && d > 2.0) continue;
        strikeMob(realm, p, m, baseDmg * 0.65, hx, hz, 8, false, 'edge');
      }
      // Blast player backward & skyward into instant wing flight
      launchPlayer(sim, p, -hx * 9.5, 10.5, -hz * 9.5);
      if (st.wing) {
        p.wingFuel = st.wing.time;
        b.wingFuel = st.wing.time;
      }
      realm.burst(BURST.puff, ox + hx * 1.2, oy, oz + hz * 1.2, 18, art.color);
      vfxX = ox; vfxY = oy; vfxZ = oz;
      break;
    }

    // ------------------------------------------------------------------
    // 20. NOVA COLLAPSE (`nova_conduit`, `halo_scepter`, `cairn_staff`)
    // ------------------------------------------------------------------
    case 'nova_collapse': {
      const [tx, ty, tz] = aimedZone(realm, p, nx, ny, nz, 16);
      const radius = 9;
      const cy = ty + 1.2;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - tx, m.y + m.h * 0.5 - cy, m.z - tz);
        if (d > radius) continue;
        pullMobToward(realm, m, tx, cy, tz, 5.5, 14);
        strikeMob(realm, p, m, baseDmg * art.dmgMul, tx - m.x || 0.1, tz - m.z, 3, true, 'loose');
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      }
      realm.burst(BURST.slamRing, tx, ty + 0.4, tz, radius, art.color);
      realm.burst(BURST.puff, tx, cy, tz, 24, 0xffffff);
      vfxX = tx; vfxY = cy; vfxZ = tz;
      break;
    }

    // ------------------------------------------------------------------
    // 21. PACK EXECUTE (`sovereign_lash`, `prism_totem`, whips & cairn_totem)
    // ------------------------------------------------------------------
    case 'pack_execute': {
      const target = findAimedHostile(realm, p, nx, ny, nz, 18, 0.35);
      if (target) {
        target.markBy = p.id;
        target.markT = Math.max(target.markT, 8);
        target.markBonus = Math.max(target.markBonus, 0.65);

        // Initial command-mark strike
        strikeMob(realm, p, target, baseDmg * 1.05, hx, hz, 3, false, 'edge');

        // Warp all owned minions around the target and strike simultaneously
        const minions: Mob[] = [];
        for (let i = 0; i < mobs.hi; i++) {
          const q = mobs.list[i];
          if (q.active && q.def.ai === 'minion' && q.owner === p.id) minions.push(q);
        }
        const mCount = minions.length;
        for (let i = 0; i < mCount; i++) {
          const q = minions[i];
          const ang = (i / Math.max(1, mCount)) * Math.PI * 2;
          const rad = target.hw + 1.1;
          q.x = target.x + Math.cos(ang) * rad;
          q.y = target.y + Math.min(1.0, target.h * 0.5);
          q.z = target.z + Math.sin(ang) * rad;
          q.vx = -Math.cos(ang) * 8;
          q.vy = 1.5;
          q.vz = -Math.sin(ang) * 8;
          q.target = target;
          q.tpn++;
          realm.burst(BURST.puff, q.x, q.y + 0.4, q.z, 10, art.color);
          if (target.active) {
            const mDmg = Math.max(baseDmg * 0.65, (q.minionDmg || baseDmg * 0.55) * 1.5);
            strikeMob(realm, p, target, mDmg, -Math.cos(ang), -Math.sin(ang), 2, i === 0, 'edge', q);
          }
        }
        realm.burst(BURST.puff, target.x, target.y + target.h * 0.6, target.z, 18, art.color);
        vfxX = target.x; vfxY = target.y + target.h * 0.6; vfxZ = target.z;
      } else {
        vfxX = b.x + hx * 4; vfxY = b.y + 1.0; vfxZ = b.z + hz * 4;
      }
      break;
    }

    // ------------------------------------------------------------------
    // 22. SHRAPNEL SPIRAL (`splitter_glaive`, `sand_chakram`)
    // ------------------------------------------------------------------
    case 'shrapnel_spiral': {
      const ox = b.x, oy = b.y + 1.0, oz = b.z;
      raycast(realm, ox, oy, oz, hx, 0, hz, 5.0, ray, false, true);
      const anchorDist = ray.hit ? Math.max(1.2, ray.dist - 0.6) : 5.0;
      const ax = ox + hx * anchorDist;
      const ay = oy;
      const az = oz + hz * anchorDist;
      realm.burst(BURST.puff, ax, ay, az, 16, art.color);
      vfxX = ax; vfxY = ay; vfxZ = az;

      scheduleHeavy({
        dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind: 'shrapnel_spiral',
        x: ax, y: ay, z: az, dx: hx, dy: 0, dz: hz,
        dmg: baseDmg * 0.85, color: art.color, scale: art.scale,
        timer: 0.3, interval: 0.3, pulses: 3, totalPulses: 3,
      });
      break;
    }

    // ------------------------------------------------------------------
    // 23. GUARD LUNGE (generic melee fallback)
    // ------------------------------------------------------------------
    case 'guard_lunge': {
      p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 12);
      const d = dashForward(sim, realm, p, hx, hz, 4.5);
      const reach = Math.max(d.moved, 3.5);
      const mx = d.sx + hx * (reach * 0.5);
      const my = (d.sy + d.fy) * 0.5;
      const mz = d.sz + hz * (reach * 0.5);
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, mx, my + 0.9, mz, hx, hz, reach * 0.5 + 1.0, 1.9, 2.8)) continue;
        strikeMob(realm, p, m, baseDmg * art.dmgMul, hx, hz, 7, false, 'edge');
      }
      realm.burst(BURST.puff, d.fx, d.fy + 0.9, d.fz, 12, art.color);
      vfxX = mx; vfxY = my + 1.0; vfxZ = mz;
      break;
    }

    // ------------------------------------------------------------------
    // 24. PIERCE SHOT (generic ranged fallback)
    // ------------------------------------------------------------------
    case 'pierce_shot': {
      const ox = b.x, oy = b.y + b.eye - 0.12, oz = b.z;
      if (!realm.proj.full) {
        realm.proj.fire('arrow', ox + nx * 0.45, oy, oz + nz * 0.45, nx, ny, nz, baseDmg * art.dmgMul, p, 0, 56, 'ranged', 5, true, 0, 0, 0.15, 1.2, { pierce: true });
      }
      realm.burst(BURST.puff, ox + nx * 0.6, oy, oz + nz * 0.6, 10, art.color);
      vfxX = ox + nx * 1.0; vfxY = oy; vfxZ = oz + nz * 1.0;
      break;
    }

    // ------------------------------------------------------------------
    // 25. ARCANE PULSE (generic magic / summon fallback)
    // ------------------------------------------------------------------
    case 'arcane_pulse': {
      const radius = 7;
      const ox = b.x, oy = b.y + 1.0, oz = b.z;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - ox, rz = m.z - oz;
        if (Math.hypot(rx, m.y + m.h * 0.5 - oy, rz) > radius) continue;
        strikeMob(realm, p, m, baseDmg * art.dmgMul, rx || hx, rz || hz, 7, false, 'loose');
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
      }
      realm.burst(BURST.slamRing, ox, b.y + 0.4, oz, radius, art.color);
      vfxX = ox; vfxY = oy; vfxZ = oz;
      break;
    }
  }

  emitHeavyVfx(sim, p.dim, art.kind, vfxX, vfxY, vfxZ, nx, ny, nz, art.color, art.scale);
  realm.sound(art.sound, 0.85, 1.0, vfxX, vfxY, vfxZ);
  realm.sound('heavy_art_release', 0.82, 1.0, vfxX, vfxY, vfxZ);
  sim.sink.emit({ p: p.slot }, ['k', Math.min(0.32, 0.14 * art.scale)]);

  return { ok: true, kind: art.kind, cd: heavyCdOf(p) };
}

/** Execute one delayed beat of a scheduled Heavy Attack. */
function runHeavyPulse(sim: Sim, realm: Realm, u: PendingHeavy, owner: SimPlayer | null): void {
  const mobs = realm.mobs;
  const idx = u.totalPulses - u.pulses;

  if (u.kind === 'ember_draw') {
    const hitSet = new Set<number>();
    const halfLen = u.halfLen ?? 4.5;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const inPath = inCorridor(m.x, m.y + m.h * 0.5, m.z, u.x, u.y + 0.9, u.z, u.dx, u.dz, halfLen + 0.6, 2.6, 3.4);
      const wasPassed = !!u.mobIds && u.mobIds.includes(m.id);
      if (!inPath && !wasPassed) continue;
      hitSet.add(m.id);
      strikeMob(realm, owner, m, u.dmg, u.dx, u.dz, 6, true, 'fire', null, u.el);
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.6, m.z, 12, u.color);
    }
    realm.burst(BURST.puff, u.x, u.y + 0.4, u.z, 22, u.color);
    realm.sound('slash_finisher', 0.95, 1.15, u.x, u.y + 0.9, u.z);
    if (hitSet.size > 0 && owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.24]);
    return;
  }

  if (u.kind === 'dim_sheath') {
    const rifts = u.rifts ?? [[u.x, u.y + 0.9, u.z]];
    for (const [rx, ry, rz] of rifts) {
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const d = Math.hypot(m.x - rx, m.y + m.h * 0.5 - ry, m.z - rz);
        if (d > 3.5) continue;
        pullMobToward(realm, m, rx, ry, rz, 2.0, 9.5);
        strikeMob(realm, owner, m, u.dmg, rx - m.x || 0.1, rz - m.z, 2, true, 'edge', null, u.el);
      }
      realm.burst(BURST.puff, rx, ry - 0.5, rz, 18, u.color);
      realm.burst(BURST.puff, rx, ry, rz, 14, 0xff5ce0);
    }
    realm.sound('slash_finisher', 1.0, 0.88, u.x, u.y + 0.9, u.z);
    if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.28]);
    return;
  }

  if (u.kind === 'constellation') {
    const [ox, oz] = CONSTELLATION_OFFSETS[idx % CONSTELLATION_OFFSETS.length];
    const sx = u.x + ox, sz = u.z + oz, sy = u.y;
    if (!realm.proj.full) {
      realm.proj.fire('prismray', sx, sy + 12, sz, 0, -1, 0, u.dmg * 0.6, owner, 0, 44, 'magic', 2, false, 0, 0, 0, 0.55, { pierce: true, el: u.el });
    }
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      if (Math.hypot(m.x - sx, m.y - sy, m.z - sz) > 4.2) continue;
      strikeMob(realm, owner, m, u.dmg, m.x - sx || 0.1, m.z - sz, 2, idx === u.totalPulses - 1, 'edge', null, u.el);
    }
    realm.burst(BURST.puff, sx, sy + 0.5, sz, 12, u.color);
    realm.sound('magic', 0.65, 1.3 + idx * 0.06, sx, sy + 1, sz);
    return;
  }

  if (u.kind === 'crescent_sunder') {
    const halfLen = u.halfLen ?? 9.5;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, u.x, u.y, u.z, u.dx, u.dz, halfLen, 2.5, 4.5)) continue;
      strikeMob(realm, owner, m, u.dmg, u.dx, u.dz, 4, true, 'loose', null, u.el);
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: owner });
    }
    realm.burst(BURST.puff, u.x, u.y - 0.5, u.z, 22, u.color);
    realm.burst(BURST.puff, u.x + u.dx * 4, u.y, u.z + u.dz * 4, 12, u.color);
    realm.sound('slash_finisher', 0.85, 0.85, u.x, u.y, u.z);
    return;
  }

  if (u.kind === 'arrow_rain') {
    const [ox, oz] = ARROW_RAIN_OFFSETS[idx % ARROW_RAIN_OFFSETS.length];
    const sx = u.x + ox, sz = u.z + oz, sy = u.y;
    if (!realm.proj.full) {
      realm.proj.fire('arrow', sx, sy + 15, sz, 0, -1, 0, u.dmg, owner, 0, 42, 'ranged', 2, false, 0, 0, 0.2, 0.7, { pierce: true, el: u.el });
    }
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      if (Math.hypot(m.x - sx, m.y - sy, m.z - sz) > 4.5) continue;
      strikeMob(realm, owner, m, u.dmg, m.x - sx || 0.1, m.z - sz, 1.5, false, 'edge', null, u.el);
    }
    realm.burst(BURST.puff, sx, sy + 0.4, sz, 8, u.color);
    realm.sound('bow', 0.55, 1.25 + idx * 0.04, sx, sy + 1, sz);
    return;
  }

  if (u.kind === 'comet_barrage') {
    const [ox, oz] = COMET_OFFSETS[idx % COMET_OFFSETS.length];
    const sx = u.x + ox, sz = u.z + oz, sy = u.y;
    if (!realm.proj.full) {
      realm.proj.fire('cairnstar', sx, sy + 16, sz, 0, -1, 0, u.dmg * 0.7, owner, 0, 36, 'ranged', 4, true, 0, 8, 0, 0.8, { pierce: true, el: u.el });
    }
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - sx, rz = m.z - sz;
      if (Math.hypot(rx, m.y - sy, rz) > 5.0) continue;
      strikeMob(realm, owner, m, u.dmg, rx || 0.1, rz, 6, true, 'fire', null, u.el);
      if (m.active) applyState(realm, m, MS_BURN, BURN_S, { by: owner, flat: Math.max(8, u.dmg * 0.25) });
    }
    realm.burst(BURST.slamRing, sx, sy + 0.3, sz, 5.0, u.color);
    realm.burst(BURST.eruption, sx, sy + 0.3, sz, 14, 0xffe27a);
    realm.sound('slam', 0.85, 1.05 - idx * 0.08, sx, sy + 0.5, sz);
    return;
  }

  if (u.kind === 'shrapnel_spiral') {
    const phase = idx * (Math.PI / 6);
    for (let k = 0; k < 6; k++) {
      if (realm.proj.full) break;
      const ang = phase + (k / 6) * Math.PI * 2;
      const rdx = Math.cos(ang), rdz = Math.sin(ang);
      realm.proj.fire('prismray', u.x + rdx * 0.5, u.y, u.z + rdz * 0.5, rdx, 0.04, rdz, u.dmg * 0.6, owner, 0, 30, 'ranged', 2, false, 0, 0, 0.05, 0.55, { el: u.el });
    }
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - u.x, rz = m.z - u.z;
      if (Math.hypot(rx, m.y + m.h * 0.5 - u.y, rz) > 4.5) continue;
      strikeMob(realm, owner, m, u.dmg, rx || 0.1, rz, 3, idx === u.totalPulses - 1, 'edge', null, u.el);
    }
    realm.burst(BURST.puff, u.x, u.y, u.z, 14, u.color);
    realm.sound('whip', 0.75, 1.2 + idx * 0.1, u.x, u.y, u.z);
  }
}

/** Advance all active bloom_ring drain bolts; returns true when all bolts have resolved. */
function tickBloomBolts(sim: Sim, realm: Realm, u: PendingHeavy, owner: SimPlayer | null, dt: number): boolean {
  const bolts = u.bolts;
  if (!bolts || !bolts.length) return true;
  let remaining = 0;

  for (const bolt of bolts) {
    if (bolt.resolved) continue;
    const pr = bolt.projId ? realm.proj.byId(bolt.projId) : null;

    // Case 1: Projectile already struck a target during realm.proj.tick()
    if (pr && pr.hit.size > 0) {
      bolt.resolved = true;
      if (owner && !owner.stats.dead) {
        const healAmt = Math.max(4, Math.round(owner.stats.maxHp * 0.05));
        owner.stats.heal(healAmt);
        owner.statsDirty = true;
      }
      continue;
    }

    // Case 2: Projectile disappeared externally (hit/expired)
    if (bolt.projId && !pr) {
      bolt.resolved = true;
      if (bolt.targetId && owner && !owner.stats.dead) {
        const healAmt = Math.max(4, Math.round(owner.stats.maxHp * 0.05));
        owner.stats.heal(healAmt);
        owner.statsDirty = true;
      }
      continue;
    }

    // Case 3: Deterministic flight arrival on locked target
    bolt.eta -= dt;
    if (bolt.eta <= 1e-9) {
      bolt.resolved = true;
      if (bolt.targetId) {
        const target = realm.mobs.byId(bolt.targetId);
        if (target && target.active) {
          strikeMob(realm, owner, target, u.dmg, target.x - u.x || 0.1, target.z - u.z, 2, false, 'edge', null, u.el);
          realm.burst(BURST.puff, target.x, target.y + target.h * 0.6, target.z, 8, u.color);
          if (owner && !owner.stats.dead) {
            const healAmt = Math.max(4, Math.round(owner.stats.maxHp * 0.05));
            owner.stats.heal(healAmt);
            owner.statsDirty = true;
          }
          if (pr) {
            pr.active = false;
            sim.sink.emit({ dim: realm.dim }, ['pe', pr.id, target.x, target.y + target.h * 0.5, target.z, 2]);
          }
        }
      }
      continue;
    }
    remaining++;
  }

  return remaining === 0;
}

/**
 * Deterministic ticker advancing every player's heavy cooldown and every scheduled delayed Heavy Attack
 * (ember flash-cuts, dimension rifts, bloom drain bolts, constellation lasers, crescent fissure pulses,
 * arrow rains, comet barrages, shrapnel spirals).
 */
export function tickHeavyArts(sim: Sim, dt: number): void {
  if (dt <= 0) return;

  for (const p of sim.players.values()) {
    tickHeavyCooldown(p, dt);
  }

  const list = pendingMap.get(sim);
  if (!list || !list.length) return;

  for (let i = list.length - 1; i >= 0; i--) {
    const u = list[i];
    const realm = sim.realms[u.dim];
    if (!realm) {
      list.splice(i, 1);
      continue;
    }
    const owner = sim.players.get(u.ownerId) ?? null;

    if (u.kind === 'bloom_ring') {
      if (tickBloomBolts(sim, realm, u, owner, dt)) list.splice(i, 1);
      continue;
    }

    u.timer -= dt;
    while (u.timer <= 1e-9 && u.pulses > 0) {
      runHeavyPulse(sim, realm, u, owner);
      u.pulses--;
      if (u.pulses > 0) u.timer += u.interval;
    }
    if (u.pulses <= 0) list.splice(i, 1);
  }

  if (list.length === 0) pendingMap.delete(sim);
}
