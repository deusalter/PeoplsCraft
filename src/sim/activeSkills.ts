// Pure deterministic simulation for Discoverable Active Skills (`KeyB` cast, `KeyN` cycle).
// Per-player learned/equipped/cooldown/aegis state lives in a WeakMap; delayed world phenomena
// (Prism Clone shatter, Astral Gravity Well pull + implosion, Lunar Rift delayed slashes) live
// in a Sim-keyed WeakMap ticked by `tickActiveSkills`.
import { tx } from '../core/text';
import { ITEMS } from '../data/items';
import {
  ACTIVE_SKILLS,
  type ActiveSkillDef,
  activeSkillByScroll,
  activeSkillOf,
} from '../data/activeSkills';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../data/states';
import { STEP } from './clock';
import { BURST, BURST_R, type Fx } from './fx';
import type { Mob } from './mobs';
import { newRayHit, raycast } from './physics';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import { bodyFree } from './rules';
import type { Sim } from './sim';
import { MOB_LOOSE_S, apply as applyState, armMul } from './states';
import { sendTp } from './travel';

export interface ActiveSkillState {
  learned: string[];
  equipped: string;
  cd: number;
  aegisT: number;
}

export interface SavedActiveSkills {
  learned: string[];
  equipped: string;
}

export interface PendingSkill {
  kind: 'prism_clone' | 'astral_well' | 'lunar_rift';
  dim: number;
  ownerId: string;
  ownerSlot: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  dist: number;
  power: number;
  timer: number;
  pulseAcc: number;
  color: number;
  decoyId: number;
}

const playerSkills = new WeakMap<SimPlayer, ActiveSkillState>();
const worldPending = new WeakMap<Sim, PendingSkill[]>();

const TIER_POWER: readonly number[] = [0, 22, 30, 40, 54, 70, 88];
const SAND_STEP_IFRAMES = Math.round(0.45 / STEP);
const LUNAR_RIFT_IFRAMES = Math.round(0.5 / STEP);
const SOLAR_AEGIS_S = 6.0;
const PRISM_SHATTER_S = 2.4;
const ASTRAL_WELL_S = 2.2;
const ASTRAL_PULSE_S = 0.45;
const LUNAR_DETONATE_S = 0.45;

const ray = newRayHit();

function pendingList(sim: Sim): PendingSkill[] {
  let list = worldPending.get(sim);
  if (!list) {
    list = [];
    worldPending.set(sim, list);
  }
  return list;
}

/** Lazily retrieve per-player Active Skill runtime state. */
export function getSkillState(p: SimPlayer): ActiveSkillState {
  let st = playerSkills.get(p);
  if (!st) {
    st = { learned: [], equipped: '', cd: 0, aegisT: 0 };
    playerSkills.set(p, st);
  }
  return st;
}

/** Export detached serializable Active Skill progress for player persistence. */
export function exportActiveSkills(p: SimPlayer): SavedActiveSkills {
  const st = getSkillState(p);
  return { learned: [...st.learned], equipped: st.equipped };
}

/** Restore saved Active Skill progress into a player's runtime state. */
export function importActiveSkills(
  p: SimPlayer,
  saved: Partial<SavedActiveSkills> | null | undefined,
): void {
  const st = getSkillState(p);
  st.learned = [];
  st.equipped = '';
  st.cd = 0;
  st.aegisT = 0;
  if (!saved) return;
  const seen = new Set<string>();
  if (Array.isArray(saved.learned)) {
    for (const key of saved.learned) {
      if (typeof key !== 'string' || seen.has(key) || !activeSkillOf(key)) continue;
      seen.add(key);
      st.learned.push(key);
    }
  }
  if (typeof saved.equipped === 'string' && seen.has(saved.equipped)) {
    st.equipped = saved.equipped;
  } else if (st.learned.length > 0) {
    st.equipped = st.learned[0];
  }
}

/** Permanently teach a player the Active Skill bound to `scrollKey`. */
export function learnActiveSkill(
  sim: Sim,
  p: SimPlayer,
  scrollKey: string,
): { ok: boolean; skill?: ActiveSkillDef; already?: boolean } {
  const skill = activeSkillByScroll(scrollKey);
  if (!skill) return { ok: false };
  const st = getSkillState(p);
  if (st.learned.includes(skill.key)) return { ok: false, skill, already: true };

  st.learned.push(skill.key);
  if (!st.equipped) st.equipped = skill.key;
  p.unsaved = true;
  p.statsDirty = true;

  const realm = sim.realms[p.dim];
  const b = p.body;
  realm.burst(BURST.puff, b.x, b.y + 1.1, b.z, 22, skill.color);
  realm.sound('levelup', 0.85, 1.15, b.x, b.y + 1, b.z);
  sim.sink.emit(
    { p: p.slot },
    ['t', ITEMS.get(skill.scrollKey)?.name ?? skill.key, '#' + skill.color.toString(16).padStart(6, '0')],
  );
  return { ok: true, skill };
}

/** Teach every discoverable Active Skill (e.g. for `/kit skills`). */
export function learnAllActiveSkills(p: SimPlayer): void {
  const st = getSkillState(p);
  for (const s of ACTIVE_SKILLS) {
    if (!st.learned.includes(s.key)) st.learned.push(s.key);
  }
  if (!st.equipped && st.learned.length > 0) st.equipped = st.learned[0];
  p.unsaved = true;
}

/** Equip a specific learned Active Skill by key. */
export function equipActiveSkill(p: SimPlayer, key: string): boolean {
  const st = getSkillState(p);
  if (!activeSkillOf(key) || !st.learned.includes(key)) return false;
  st.equipped = key;
  p.unsaved = true;
  return true;
}

/** Cycle through learned Active Skills (`dir >= 0` forward, `dir < 0` backward). Returns new equipped key or `''`. */
export function cycleActiveSkill(p: SimPlayer, dir = 1): string {
  const st = getSkillState(p);
  const n = st.learned.length;
  if (n === 0) return '';
  const cur = st.learned.indexOf(st.equipped);
  const step = dir < 0 ? -1 : 1;
  const next = cur < 0 ? 0 : (cur + step + n) % n;
  st.equipped = st.learned[next];
  p.unsaved = true;
  return st.equipped;
}

/** Weapon-independent Active Skill power derived from skill tier, character level, and general bonus. */
function skillPower(p: SimPlayer, skill: ActiveSkillDef): number {
  const tierBase = TIER_POWER[skill.tier] ?? 24;
  const lvlMul = 1 + Math.min(0.6, Math.max(0, p.stats.level - 1) * 0.03);
  const dmgMul = Math.max(0.5, 1 + (p.stats.d.dmg ?? 0));
  return tierBase * lvlMul * dmgMul;
}

/** Normalize look direction, falling back to player body yaw/pitch when zero-length. */
function normLook(
  p: SimPlayer,
  dirX: number,
  dirY: number,
  dirZ: number,
): [number, number, number, number, number] {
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

/** Safely step a player horizontally along `(hx, hz)` up to `maxDist`, stepping up 1 block where free. */
function stepPlayer(
  sim: Sim,
  realm: Realm,
  p: SimPlayer,
  hx: number,
  hz: number,
  maxDist: number,
): [number, number, number, number] {
  const b = p.body;
  const sx = b.x;
  const sy = b.y;
  const sz = b.z;
  let fx = sx;
  let fy = sy;
  let fz = sz;
  const steps = Math.max(2, Math.round(maxDist * 2));
  for (let s = 1; s <= steps; s++) {
    const d = (maxDist * s) / steps;
    const cx = sx + hx * d;
    const cz = sz + hz * d;
    if (bodyFree(realm, cx, fy, cz, b.hw, b.h)) {
      fx = cx;
      fz = cz;
    } else if (bodyFree(realm, cx, fy + 1, cz, b.hw, b.h)) {
      fx = cx;
      fy += 1;
      fz = cz;
    } else {
      break;
    }
  }
  const moved = Math.hypot(fx - sx, fz - sz);
  if (moved > 0.05) {
    b.teleport(fx, fy, fz);
    p.fallPeak = fy;
    sendTp(sim, p, false);
  }
  return [fx, fy, fz, moved];
}

/** Resolve aimed strike point up to `maxDist` blocks, snapping to the best hostile along the look ray. */
function aimPoint(
  realm: Realm,
  p: SimPlayer,
  nx: number,
  ny: number,
  nz: number,
  maxDist: number,
  snapHostile: boolean,
): { x: number; y: number; z: number; mob: Mob | null } {
  const b = p.body;
  const ox = b.x;
  const oy = b.y + b.eye;
  const oz = b.z;

  if (snapHostile) {
    let best: Mob | null = null;
    let bestScore = Infinity;
    const mobs = realm.mobs;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const mx = m.x - ox;
      const my = m.y + m.h * 0.5 - oy;
      const mz = m.z - oz;
      const dist = Math.hypot(mx, my, mz);
      if (dist < 1.0 || dist > maxDist) continue;
      const dot = (mx * nx + my * ny + mz * nz) / dist;
      if (dot < 0.65) continue;
      const perp = dist * Math.sqrt(Math.max(0, 1 - dot * dot));
      const score = perp * 2.2 + dist * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (best) return { x: best.x, y: best.y, z: best.z, mob: best };
  }

  raycast(realm, ox, oy, oz, nx, ny, nz, maxDist, ray, false, true);
  if (ray.hit) {
    const hitDist = Math.hypot(ray.x - ox, ray.y - oy, ray.z - oz);
    if (hitDist >= 2) {
      const pullBack = snapHostile ? 0 : 0.6;
      const d = Math.max(1.5, hitDist - pullBack);
      return {
        x: ox + nx * d,
        y: Math.max(1, oy + ny * d),
        z: oz + nz * d,
        mob: null,
      };
    }
  }

  return {
    x: b.x + nx * maxDist,
    y: Math.max(1, b.y + (snapHostile ? 0 : 1.4) + Math.max(-4, Math.min(6, ny * maxDist))),
    z: b.z + nz * maxDist,
    mob: null,
  };
}

/** Cast the player's currently equipped Active Skill along `(dx, dy, dz)`. */
export function castActiveSkill(
  sim: Sim,
  p: SimPlayer,
  dx: number,
  dy: number,
  dz: number,
): { ok: boolean; skill?: ActiveSkillDef; cd?: number; reason?: string } {
  if (p.stats.dead) return { ok: false, reason: 'dead' };
  if (!active(p)) return { ok: false, reason: 'inactive' };

  const st = getSkillState(p);
  const skill = activeSkillOf(st.equipped);
  if (!skill || !st.learned.includes(skill.key)) return { ok: false, reason: 'none' };

  if (!p.modes.creative && st.cd > 1e-6) {
    return { ok: false, skill, cd: st.cd, reason: 'cooldown' };
  }

  const cost = Math.round(skill.mana * armMul(p));
  if (!p.modes.creative && p.stats.mana < cost) {
    return { ok: false, skill, reason: 'arm' };
  }

  if (!p.modes.creative) {
    p.stats.mana = Math.max(0, p.stats.mana - cost);
    p.statsDirty = true;
  }
  st.cd = p.modes.creative ? 0 : skill.cd;
  p.swingSeq++;

  const realm = sim.realms[p.dim];
  const mobs = realm.mobs;
  const b = p.body;
  const [nx, ny, nz, hx, hz] = normLook(p, dx, dy, dz);
  const power = skillPower(p, skill);

  let ax = b.x;
  let ay = b.y;
  let az = b.z;
  let adx = hx;
  let ady = 0;
  let adz = hz;
  let kick = 0.24;

  if (skill.key === 'root_snare') {
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.8);
      const rz = m.z - b.z;
      if (Math.hypot(rx, rz) > 7.0 || Math.abs(ry) > 4.5) continue;
      mobs.hurt(m, power * 1.15, rx || 0.1, rz, 4, false, p, null, 'weight');
      if (m.active) {
        if (!m.boss) {
          m.vy = Math.max(m.vy, 6.2);
          m.onGround = false;
        }
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 3, { by: p });
        applyState(realm, m, MS_PIN, 2.2, { by: p });
      }
    }
    realm.burst(BURST.slamRing, b.x, b.y + 0.3, b.z, 7, skill.color);
    realm.burst(BURST.puff, b.x, b.y + 0.8, b.z, 20, skill.color);
    realm.sound('slam', 0.9, 0.85, b.x, b.y + 0.5, b.z);
    kick = 0.3;
  } else if (skill.key === 'sand_step') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + SAND_STEP_IFRAMES);
    const [fx, fy, fz] = stepPlayer(sim, realm, p, hx, hz, 9);
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - fx;
      const ry = m.y + m.h * 0.5 - (fy + 0.8);
      const rz = m.z - fz;
      if (Math.hypot(rx, ry, rz) > 5.5) continue;
      mobs.hurt(m, power * 1.25, rx || hx, rz || hz, 7, false, p, null, 'weight');
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
    }
    realm.burst(BURST.puff, sx, sy + 0.8, sz, 16, skill.color);
    realm.burst(BURST.slamRing, fx, fy + 0.35, fz, 5.5, skill.color);
    realm.burst(BURST.puff, fx, fy + 0.8, fz, 20, skill.color);
    realm.sound('slam', 0.85, 1.15, fx, fy + 0.8, fz);
    ax = fx;
    ay = fy;
    az = fz;
    kick = 0.24;
  } else if (skill.key === 'spore_nova') {
    let hits = 0;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 8.5) continue;
      mobs.hurt(m, power * 1.1, rx || 0.1, rz, 5, false, p, null, 'loose');
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      hits++;
    }
    const healAmt = Math.min(36, 18 + hits * 4);
    p.stats.heal(healAmt);
    p.statsDirty = true;
    realm.burst(BURST.slamRing, b.x, b.y + 0.4, b.z, 8.5, skill.color);
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, skill.color);
    realm.floater(b.x, b.y + 2.1, b.z, '+' + healAmt, '#52f0c8', false);
    realm.sound('magic', 0.85, 0.9, b.x, b.y + 1, b.z);
    kick = 0.26;
  } else if (skill.key === 'prism_clone') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    const decoy = mobs.spawn('m_shardling', sx, sy + 0.3, sz);
    if (decoy) {
      decoy.owner = p.id;
      decoy.minionDmg = 0;
      decoy.decoyT = PRISM_SHATTER_S;
      for (let i = 0; i < mobs.hi; i++) {
        const q = mobs.list[i];
        if (q.active && q.def.hostile && !q.boss && Math.hypot(q.x - sx, q.z - sz) <= 14) {
          q.tm = decoy;
        }
      }
    }
    stepPlayer(sim, realm, p, -hx, -hz, 5);
    pendingList(sim).push({
      kind: 'prism_clone',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: sx,
      y: sy,
      z: sz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 0,
      power,
      timer: PRISM_SHATTER_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: decoy?.id ?? 0,
    });
    realm.burst(BURST.puff, sx, sy + 0.9, sz, 20, skill.color);
    realm.sound('teleport', 0.8, 1.3, sx, sy + 1, sz);
    ax = sx;
    ay = sy;
    az = sz;
    kick = 0.2;
  } else if (skill.key === 'tempest_spear') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 18, true);
    let first = tgt.mob;
    if (!first) {
      first = mobs.nearestHostile(tgt.x, tgt.y + 0.5, tgt.z, 5.0);
    }
    const struck = new Set<number>();
    if (first && first.active) {
      mobs.hurt(first, power * 1.65, first.x - b.x || hx, first.z - b.z || hz, 6, true, p, null, 'loose');
      realm.burst(BURST.puff, first.x, first.y + first.h * 0.6, first.z, 14, skill.color);
      struck.add(first.id);
      let cx = first.x;
      let cy = first.y + first.h * 0.5;
      let cz = first.z;
      for (let jump = 1; jump < 5; jump++) {
        let next: Mob | null = null;
        let bestD = 8.5;
        for (let i = 0; i < mobs.hi; i++) {
          const m = mobs.list[i];
          if (!m.active || !m.def.hostile || struck.has(m.id)) continue;
          const d = Math.hypot(m.x - cx, m.y + m.h * 0.5 - cy, m.z - cz);
          if (d <= bestD && (d < bestD - 1e-6 || !next || m.id < next.id)) {
            bestD = d;
            next = m;
          }
        }
        if (!next) break;
        const mul = Math.max(0.75, 1.25 - jump * 0.12);
        mobs.hurt(next, power * mul, next.x - cx || 0.1, next.z - cz, 3, false, p, null, 'loose');
        realm.burst(BURST.puff, next.x, next.y + next.h * 0.5, next.z, 10, skill.color);
        struck.add(next.id);
        cx = next.x;
        cy = next.y + next.h * 0.5;
        cz = next.z;
      }
    }
    realm.burst(BURST.slamRing, tgt.x, tgt.y + 0.4, tgt.z, 4.5, skill.color);
    realm.burst(BURST.puff, tgt.x, tgt.y + 10, tgt.z, 16, skill.color);
    realm.sound('crit', 0.95, 1.15, tgt.x, tgt.y + 1, tgt.z);
    ax = tgt.x;
    ay = tgt.y;
    az = tgt.z;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.32;
  } else if (skill.key === 'astral_well') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 9, false);
    pendingList(sim).push({
      kind: 'astral_well',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: tgt.x,
      y: tgt.y,
      z: tgt.z,
      dx: nx,
      dy: ny,
      dz: nz,
      dist: 9,
      power,
      timer: ASTRAL_WELL_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, tgt.x, tgt.y, tgt.z, 22, skill.color);
    realm.sound('magic', 0.9, 0.72, tgt.x, tgt.y, tgt.z);
    ax = tgt.x;
    ay = tgt.y;
    az = tgt.z;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.24;
  } else if (skill.key === 'lunar_rift') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + LUNAR_RIFT_IFRAMES);
    const [fx, fy, fz, moved] = stepPlayer(sim, realm, p, hx, hz, 8);
    const dist = Math.max(moved, 3);
    pendingList(sim).push({
      kind: 'lunar_rift',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: sx,
      y: (sy + fy) * 0.5,
      z: sz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist,
      power,
      timer: LUNAR_DETONATE_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.teleport, sx, sy + 0.8, sz, b.h, skill.color);
    realm.burst(BURST.puff, fx, fy + 0.9, fz, 18, skill.color);
    realm.sound('teleport', 0.9, 1.25, fx, fy + 1, fz);
    ax = sx;
    ay = sy;
    az = sz;
    kick = 0.28;
  } else {
    // solar_aegis
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 6.5) continue;
      mobs.hurt(m, power * 1.15, rx || 0.1, rz, 9, false, p, null, 'fire');
      if (m.active) {
        applyState(realm, m, MS_BURN, 4.5, { by: p, flat: Math.round(power * 0.25) });
      }
    }
    st.aegisT = SOLAR_AEGIS_S;
    p.statsDirty = true;
    realm.burst(BURST.slamRing, b.x, b.y + 0.4, b.z, 6.5, skill.color);
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, skill.color);
    realm.sound('slam', 0.9, 1.05, b.x, b.y + 1, b.z);
    kick = 0.3;
  }

  sim.sink.emit(
    { dim: p.dim, x: ax, y: ay, z: az, r: BURST_R },
    ['art', skill.key, ax, ay, az, adx, ady, adz, skill.color] as unknown as Fx,
  );
  sim.sink.emit({ p: p.slot }, ['k', kick]);
  return { ok: true, skill, cd: st.cd };
}

/** Called when player would take a hostile hit: if Solar Aegis Ward is active, consumes it,
 *  negates the hit, and reflects a fiery molten counter-burst back onto the attacker and nearby foes. */
export function consumeSolarAegis(sim: Sim, p: SimPlayer, attacker?: Mob): boolean {
  const st = playerSkills.get(p);
  if (!st || st.aegisT <= 0) return false;

  st.aegisT = 0;
  p.statsDirty = true;

  const realm = sim.realms[p.dim];
  const mobs = realm.mobs;
  const b = p.body;
  const aegisDef = activeSkillOf('solar_aegis')!;
  const counterDmg = skillPower(p, aegisDef) * 1.5;

  if (attacker && attacker.active) {
    mobs.hurt(
      attacker,
      counterDmg,
      attacker.x - b.x || 0.1,
      attacker.z - b.z,
      10,
      true,
      p,
      null,
      'fire',
    );
    if (attacker.active) {
      applyState(realm, attacker, MS_BURN, 4.5, { by: p, flat: Math.round(counterDmg * 0.2) });
    }
  }

  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile || m === attacker) continue;
    const rx = m.x - b.x;
    const ry = m.y + m.h * 0.5 - (b.y + 0.9);
    const rz = m.z - b.z;
    if (Math.hypot(rx, ry, rz) > 5.5) continue;
    mobs.hurt(m, counterDmg * 0.75, rx || 0.1, rz, 7, false, p, null, 'fire');
    if (m.active) {
      applyState(realm, m, MS_BURN, 4.5, { by: p, flat: Math.round(counterDmg * 0.15) });
    }
  }

  realm.burst(BURST.slamRing, b.x, b.y + 0.5, b.z, 5.5, aegisDef.color);
  realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 22, aegisDef.color);
  realm.floater(b.x, b.y + 2.1, b.z, tx('hud:dodged'), '#ffcf66', true);
  realm.sound('parry_clang', 1, 0.95, b.x, b.y + 1, b.z);
  sim.sink.emit({ p: p.slot }, ['k', 0.28]);
  return true;
}

/** Deterministic per-tick updater for player Active Skill cooldowns, Aegis wards, and delayed skill effects. */
export function tickActiveSkills(sim: Sim, dt: number): void {
  if (dt <= 0) return;

  for (const p of sim.players.values()) {
    const st = playerSkills.get(p);
    if (!st) continue;
    if (st.cd > 0) st.cd = Math.max(0, st.cd - dt);
    if (st.aegisT > 0) st.aegisT = Math.max(0, st.aegisT - dt);
  }

  const list = worldPending.get(sim);
  if (!list || list.length === 0) return;

  for (let i = list.length - 1; i >= 0; i--) {
    const u = list[i];
    const realm = sim.realms[u.dim];
    if (!realm) {
      list.splice(i, 1);
      continue;
    }
    const owner = sim.players.get(u.ownerId) ?? null;
    const mobs = realm.mobs;

    if (u.kind === 'prism_clone') {
      u.timer -= dt;
      if (u.timer > 1e-9) continue;

      if (u.decoyId > 0) {
        const dec = mobs.byId(u.decoyId);
        if (dec && dec.active) mobs.remove(dec);
      }

      // 8 refracting prism blasts radially + direct 8-block shatter burst
      for (let k = 0; k < 8; k++) {
        if (realm.proj.full) break;
        const ang = (k * Math.PI) / 4;
        const px = Math.cos(ang);
        const pz = Math.sin(ang);
        realm.proj.fire(
          'prismray',
          u.x + px * 0.5,
          u.y + 1.0,
          u.z + pz * 0.5,
          px,
          0.02,
          pz,
          u.power * 0.9,
          owner,
          0,
          30,
          'magic',
          4,
          false,
          0,
          0,
          0,
          0.35,
          { pierce: true },
        );
      }
      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - u.x;
        const ry = m.y + m.h * 0.5 - (u.y + 0.9);
        const rz = m.z - u.z;
        if (Math.hypot(rx, ry, rz) > 8.0) continue;
        mobs.hurt(m, u.power * 1.85, rx || 0.1, rz, 7, true, owner, null, 'loose');
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 10, u.color);
      }
      realm.burst(BURST.slamRing, u.x, u.y + 0.4, u.z, 8, u.color);
      realm.burst(BURST.puff, u.x, u.y + 1.0, u.z, 26, u.color);
      realm.sound('crit', 1, 1.2, u.x, u.y + 1, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.3]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'astral_well') {
      const pullDt = Math.min(dt, Math.max(0, u.timer));
      if (pullDt > 0) {
        for (let j = 0; j < mobs.hi; j++) {
          const m = mobs.list[j];
          if (!m.active || !m.def.hostile || m.boss) continue;
          const vx = u.x - m.x;
          const vy = u.y - (m.y + m.h * 0.5);
          const vz = u.z - m.z;
          const d = Math.hypot(vx, vy, vz);
          if (d > 9.0) continue;
          const inv = d > 0.05 ? 1 / d : 0;
          m.vx = vx * inv * 10;
          m.vz = vz * inv * 10;
          m.vy = Math.max(m.vy, vy * inv * 4 + 1.2);
          m.onGround = false;
          if (d > 0.7) {
            const step = Math.min(d - 0.6, 5.5 * pullDt);
            const cx = m.x + vx * inv * step;
            const cz = m.z + vz * inv * step;
            if (bodyFree(realm, cx, m.y, cz, m.hw, m.h)) {
              m.x = cx;
              m.z = cz;
            }
          }
        }
        u.pulseAcc += pullDt;
        while (u.pulseAcc >= ASTRAL_PULSE_S) {
          u.pulseAcc -= ASTRAL_PULSE_S;
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            const d = Math.hypot(m.x - u.x, m.y + m.h * 0.5 - u.y, m.z - u.z);
            if (d > 9.0) continue;
            mobs.hurt(m, u.power * 0.25, u.x - m.x || 0.1, u.z - m.z, 0, false, owner, null, 'loose');
          }
          realm.burst(BURST.puff, u.x, u.y, u.z, 14, u.color);
        }
      }

      u.timer -= dt;
      if (u.timer > 1e-9) continue;

      // Final implosion burst hits all hostiles (including bosses) within 9 blocks
      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile) continue;
        const ox = m.x - u.x;
        const oy = m.y + m.h * 0.5 - u.y;
        const oz = m.z - u.z;
        if (Math.hypot(ox, oy, oz) > 9.0) continue;
        mobs.hurt(m, u.power * 2.4, ox || 0.1, oz, 9, true, owner, null, 'loose');
        if (m.active && !m.boss) {
          m.vy = Math.max(m.vy, 6.0);
          m.onGround = false;
        }
      }
      realm.burst(BURST.slamRing, u.x, u.y, u.z, 9, u.color);
      realm.burst(BURST.puff, u.x, u.y, u.z, 28, 0xffffff);
      realm.sound('slam', 1, 0.65, u.x, u.y, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.38]);
      list.splice(i, 1);
      continue;
    }

    // lunar_rift: 3 suspended crescent rifts detonate 0.45s after blink
    u.timer -= dt;
    if (u.timer > 1e-9) continue;

    const rifts: [number, number, number][] = [0.25, 0.55, 0.85].map((t) => [
      u.x + u.dx * u.dist * t,
      u.y + 1.0,
      u.z + u.dz * u.dist * t,
    ]);
    const cleaved = new Set<number>();
    for (const [rx, ry, rz] of rifts) {
      realm.burst(BURST.slamRing, rx, ry - 0.5, rz, 4, u.color);
      realm.burst(BURST.puff, rx, ry, rz, 16, u.color);
      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile || cleaved.has(m.id)) continue;
        if (Math.hypot(m.x - rx, m.y + m.h * 0.5 - ry, m.z - rz) > 4.0) continue;
        cleaved.add(m.id);
        mobs.hurt(m, u.power * 2.35, u.dx, u.dz, 8, true, owner, null, 'edge');
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: owner });
      }
    }
    const mid = rifts[1];
    realm.sound('slash_finisher', 1, 1.05, mid[0], mid[1], mid[2]);
    if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.34]);
    list.splice(i, 1);
  }
}
