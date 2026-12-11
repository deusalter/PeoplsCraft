// Pure deterministic simulation for Discoverable Active Skills (`KeyB` cast, `KeyN` cycle).
// Per-player learned/equipped/cooldown/aegis state lives in a WeakMap; delayed world phenomena
// (Prism Clone shatter, Astral Gravity Well pull + implosion, Lunar Rift delayed slashes) live
// in a Sim-keyed WeakMap ticked by `tickActiveSkills`.
import { tx } from '../core/text';
import type { HarmKind } from '../data/harm';
import { ITEMS } from '../data/items';
import {
  ACTIVE_SKILLS,
  type ActiveSkillDef,
  activeSkillByScroll,
  activeSkillOf,
} from '../data/activeSkills';
import { MS_BURN, MS_LOOSE, MS_PIN } from '../data/states';
import { elementOfSkill } from '../data/synergy';
import { STEP } from './clock';
import { BURST, BURST_R, type Fx } from './fx';
import type { Mob } from './mobs';
import { newRayHit, raycast } from './physics';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import { bodyFree } from './rules';
import type { Sim } from './sim';
import { MOB_LOOSE_S, apply as applyState, armMul } from './states';
import { applyElementalMark } from './synergy';
import { sendTp } from './travel';
import { gainResonance } from './ultimates';

export interface ActiveSkillState {
  learned: string[];
  equipped: string;
  cd: number;
  aegisT: number;
  shroudT: number;
  mirrorT: number;
}

export interface SavedActiveSkills {
  learned: string[];
  equipped: string;
}

export type PendingSkillKind =
  | 'prism_clone'
  | 'astral_well'
  | 'lunar_rift'
  | 'ember_brand'
  | 'quicksand_sink'
  | 'bog_miasma'
  | 'iron_meteor'
  | 'gloom_chains'
  | 'sky_breaker'
  | 'star_chorus'
  | 'eclipse_domain'
  | 'aurora_shroud'
  | 'volcanic_spire'
  | 'gravity_well'
  | 'jade_tempest'
  | 'solar_pillar'
  | 'void_rift_cut'
  | 'comet_barrage'
  | 'abyssal_crown';

export interface PendingSkill {
  kind: PendingSkillKind;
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
  targetId?: number;
  targetIds?: number[];
  stage?: number;
}

const playerSkills = new WeakMap<SimPlayer, ActiveSkillState>();
const worldPending = new WeakMap<Sim, PendingSkill[]>();

const TIER_POWER: readonly number[] = [0, 22, 30, 40, 54, 70, 88];
const SAND_STEP_IFRAMES = Math.round(0.45 / STEP);
const LUNAR_RIFT_IFRAMES = Math.round(0.5 / STEP);
const SHADOW_SWAP_IFRAMES = Math.round(0.6 / STEP);
const SKY_BREAKER_IFRAMES = Math.round(0.7 / STEP);
const THUNDER_STEP_IFRAMES = Math.round(0.4 / STEP);
const SOLAR_AEGIS_S = 6.0;
const AURORA_SHROUD_S = 4.0;
const AURORA_SHROUD_PULSE_S = 0.8;
const AURORA_SHROUD_DR_MUL = 0.45;
const VOLCANIC_SPIRE_STEP_S = 0.22;
const GRAVITY_WELL_S = 3.5;
const GRAVITY_WELL_PULSE_S = 0.6;
const JADE_TEMPEST_S = 1.2;
const JADE_TEMPEST_PULSE_S = 0.2;
const MIRROR_AEGIS_S = 3.2;
const SOLAR_PILLAR_S = 2.4;
const SOLAR_PILLAR_PULSE_S = 0.4;
const VOID_RIFT_CUT_S = 0.45;
const COMET_BARRAGE_SALVO_S = 0.18;
const ABYSSAL_CROWN_S = 5.0;
const ABYSSAL_CROWN_PULSE_S = 0.5;
const PRISM_SHATTER_S = 2.4;
const ASTRAL_WELL_S = 2.2;
const ASTRAL_PULSE_S = 0.45;
const LUNAR_DETONATE_S = 0.45;
const EMBER_BRAND_S = 2.0;
const QUICKSAND_SINK_S = 3.0;
const QUICKSAND_PULSE_S = 0.5;
const BOG_MIASMA_S = 4.0;
const BOG_MIASMA_PULSE_S = 0.5;
const IRON_METEOR_S = 0.4;
const GLOOM_CHAINS_S = 1.2;
const SKY_BREAKER_S = 0.35;
const STAR_CHORUS_S = 6.0;
const STAR_CHORUS_PULSE_S = 0.6;
const ECLIPSE_DOMAIN_S = 3.5;
const ECLIPSE_DOMAIN_PULSE_S = 0.5;

const SKILL_SFX: Readonly<Record<string, string>> = {
  root_snare: 'skill_snare',
  sand_step: 'skill_gale',
  spore_nova: 'skill_nova',
  prism_clone: 'skill_clone',
  tempest_spear: 'skill_spear',
  astral_well: 'skill_well',
  lunar_rift: 'skill_rift',
  solar_aegis: 'skill_aegis',
  gale_vault: 'skill_gale',
  stone_bulwark: 'skill_bulwark',
  ember_brand: 'skill_aegis',
  briar_whip: 'skill_snare',
  frost_ring: 'skill_frost',
  quicksand_sink: 'skill_well',
  tidal_surge: 'skill_tidal',
  bog_miasma: 'skill_tidal',
  iron_meteor: 'skill_meteor',
  shadow_swap: 'skill_rift',
  gloom_chains: 'skill_rift',
  moth_swarm: 'skill_chorus',
  prism_beam: 'skill_beam',
  sky_breaker: 'skill_spear',
  star_chorus: 'skill_chorus',
  eclipse_domain: 'skill_eclipse',
  glacial_lance: 'skill_frost',
  aurora_shroud: 'skill_frost',
  volcanic_spire: 'skill_meteor',
  thunder_step: 'skill_spear',
  gravity_well: 'skill_well',
  crimson_blossom: 'skill_rift',
  jade_tempest: 'skill_gale',
  mirror_aegis: 'skill_aegis',
  solar_pillar: 'skill_aegis',
  void_rift_cut: 'skill_eclipse',
  comet_barrage: 'skill_chorus',
  abyssal_crown: 'skill_eclipse',
};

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
    st = { learned: [], equipped: '', cd: 0, aegisT: 0, shroudT: 0, mirrorT: 0 };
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
  st.shroudT = 0;
  st.mirrorT = 0;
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
  const airMul = !p.grounded || p.gliding ? p.stats.flasks.airDmgMul : 1;
  return tierBase * lvlMul * dmgMul * p.stats.flasks.artDmgMul * airMul;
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

/** Find a collision-free position near `(x, y, z)` using `bodyFree`, checking vertical lifts and small offsets. */
function findSafePos(
  realm: Realm,
  x: number,
  y: number,
  z: number,
  hw: number,
  h: number,
): [number, number, number] | null {
  if (bodyFree(realm, x, y, z, hw, h)) return [x, y, z];
  if (bodyFree(realm, x, y + 1, z, hw, h)) return [x, y + 1, z];
  if (bodyFree(realm, x, y + 2, z, hw, h)) return [x, y + 2, z];
  const offsets: readonly [number, number][] = [
    [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8],
    [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8],
  ];
  for (const [ox, oz] of offsets) {
    if (bodyFree(realm, x + ox, y, z + oz, hw, h)) return [x + ox, y, z + oz];
    if (bodyFree(realm, x + ox, y + 1, z + oz, hw, h)) return [x + ox, y + 1, z + oz];
  }
  return null;
}

/** Safely slide a non-boss creature horizontally toward `(tx, tz)` up to `maxStep` blocks, respecting `bodyFree`. */
function stepMobToward(realm: Realm, m: Mob, tx: number, tz: number, maxStep: number): void {
  if (m.boss || maxStep <= 0) return;
  const dx = tx - m.x;
  const dz = tz - m.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return;
  const stepDist = Math.min(dist, maxStep);
  const nx = dx / dist;
  const nz = dz / dist;
  const steps = Math.max(1, Math.ceil(stepDist * 2));
  const sx = m.x;
  const sz = m.z;
  let fx = sx;
  let fy = m.y;
  let fz = sz;
  for (let s = 1; s <= steps; s++) {
    const d = (stepDist * s) / steps;
    const cx = sx + nx * d;
    const cz = sz + nz * d;
    if (bodyFree(realm, cx, fy, cz, m.hw, m.h)) {
      fx = cx;
      fz = cz;
    } else if (bodyFree(realm, cx, fy + 1, cz, m.hw, m.h)) {
      fx = cx;
      fy += 1;
      fz = cz;
    } else {
      break;
    }
  }
  m.x = fx;
  m.y = fy;
  m.z = fz;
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

/** Deal active-skill damage and apply/detonate the skill's elemental affinity mark on hostile mobs. */
function hurtSkillMob(
  sim: Sim,
  realm: Realm,
  p: SimPlayer | null,
  m: Mob,
  dmg: number,
  kx: number,
  kz: number,
  knock: number,
  crit: boolean,
  harm: HarmKind,
  skillKey: string,
): void {
  if (!m.active) return;
  realm.mobs.hurt(m, dmg, kx, kz, knock, crit, p, null, harm);
  if (p && m.active && m.def.hostile) {
    const el = elementOfSkill(skillKey);
    if (el) applyElementalMark(sim, p, m, el, dmg);
  }
}

/** Erupt one volcanic basalt-magma spire at `(sx, sy, sz)`, launching hostiles within 3.2 blocks skyward and burning them. */
function eruptVolcanicSpire(
  sim: Sim,
  realm: Realm,
  owner: SimPlayer | null,
  sx: number,
  sy: number,
  sz: number,
  power: number,
  color: number,
): void {
  const mobs = realm.mobs;
  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    const rx = m.x - sx;
    const ry = m.y + m.h * 0.5 - (sy + 0.8);
    const rz = m.z - sz;
    if (Math.hypot(rx, rz) > 3.2 || Math.abs(ry) > 4.5) continue;
    hurtSkillMob(sim, realm, owner, m, power * 1.35, rx || 0.1, rz, 6, false, 'fire', 'volcanic_spire');
    if (m.active) {
      if (!m.boss) {
        m.vy = Math.max(m.vy, 9.0);
        m.onGround = false;
      }
      applyState(realm, m, MS_BURN, 3.5, { by: owner, flat: Math.round(power * 0.25) });
    }
  }
  realm.burst(BURST.slamRing, sx, sy + 0.3, sz, 3.2, color);
  realm.burst(BURST.puff, sx, sy + 1.4, sz, 18, color);
  realm.sound('slam', 0.88, 0.85, sx, sy + 0.8, sz);
}

/** Launch one 2-comet homing salvo for `comet_barrage` targeting nearby hostiles within 18 blocks. */
function fireCometSalvo(
  realm: Realm,
  owner: SimPlayer | null,
  ox: number,
  oy: number,
  oz: number,
  nx: number,
  ny: number,
  nz: number,
  hx: number,
  hz: number,
  power: number,
  color: number,
  salvoIdx: number,
): void {
  const mobs = realm.mobs;
  const targets: Mob[] = [];
  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    if (Math.hypot(m.x - ox, m.y + m.h * 0.5 - oy, m.z - oz) <= 18.0) targets.push(m);
  }
  targets.sort(
    (a, c) =>
      Math.hypot(a.x - ox, a.z - oz) - Math.hypot(c.x - ox, c.z - oz) || a.id - c.id,
  );
  const baseAng = Math.atan2(hz, hx);
  for (let s = 0; s < 2; s++) {
    if (realm.proj.full) break;
    const k = salvoIdx * 2 + s;
    const side = s === 0 ? -1 : 1;
    let vx = Math.cos(baseAng + side * (0.24 + salvoIdx * 0.08));
    let vy = Math.max(-0.2, Math.min(0.45, ny + 0.14));
    let vz = Math.sin(baseAng + side * (0.24 + salvoIdx * 0.08));
    if (targets.length > 0) {
      const tm = targets[k % targets.length];
      const dxT = tm.x - ox;
      const dyT = tm.y + tm.h * 0.5 - oy;
      const dzT = tm.z - oz;
      const tl = Math.hypot(dxT, dyT, dzT) || 1;
      vx = (dxT / tl) * 0.8 + vx * 0.2;
      vy = (dyT / tl) * 0.8 + vy * 0.2;
      vz = (dzT / tl) * 0.8 + vz * 0.2;
    }
    const vl = Math.hypot(vx, vy, vz) || 1;
    realm.proj.fire(
      'cairnstar',
      ox + (vx / vl) * 0.6 + side * -hz * 0.45,
      oy + 0.35 + salvoIdx * 0.15,
      oz + (vz / vl) * 0.6 + side * hx * 0.45,
      vx / vl,
      vy / vl,
      vz / vl,
      power * 0.95,
      owner,
      0,
      28,
      'magic',
      4,
      true,
      0,
      0,
      0,
      1.1,
      { homing: 12, looseSec: MOB_LOOSE_S },
    );
  }
  realm.burst(BURST.puff, ox, oy + 0.4, oz, 12, color);
  realm.sound('magic', 0.8, 1.25 + salvoIdx * 0.08, ox, oy, oz);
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
      hurtSkillMob(sim, realm, p, m, power * 1.15, rx || 0.1, rz, 4, false, 'weight', skill.key);
      if (m.active) {
        if (!m.boss) {
          m.vy = Math.max(m.vy, 6.2);
          m.onGround = false;
        }
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 3, { by: p });
        applyState(realm, m, MS_PIN, 2.2, { by: p });
      }
    }
    realm.burst(BURST.puff, b.x, b.y + 0.3, b.z, 22, skill.color);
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
      hurtSkillMob(sim, realm, p, m, power * 1.25, rx || hx, rz || hz, 7, false, 'weight', skill.key);
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
    }
    realm.burst(BURST.puff, sx, sy + 0.8, sz, 16, skill.color);
    realm.burst(BURST.puff, fx, fy + 0.35, fz, 22, skill.color);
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
      hurtSkillMob(sim, realm, p, m, power * 1.1, rx || 0.1, rz, 5, false, 'loose', skill.key);
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      hits++;
    }
    const healAmt = Math.min(36, 18 + hits * 4);
    p.stats.heal(healAmt);
    p.statsDirty = true;
    realm.burst(BURST.puff, b.x, b.y + 0.4, b.z, 24, skill.color);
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
      hurtSkillMob(sim, realm, p, first, power * 1.65, first.x - b.x || hx, first.z - b.z || hz, 6, true, 'loose', skill.key);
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
        hurtSkillMob(sim, realm, p, next, power * mul, next.x - cx || 0.1, next.z - cz, 3, false, 'loose', skill.key);
        realm.burst(BURST.puff, next.x, next.y + next.h * 0.5, next.z, 10, skill.color);
        struck.add(next.id);
        cx = next.x;
        cy = next.y + next.h * 0.5;
        cz = next.z;
      }
    }
    realm.burst(BURST.puff, tgt.x, tgt.y + 0.4, tgt.z, 24, skill.color);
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
  } else if (skill.key === 'solar_aegis') {
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 6.5) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.15, rx || 0.1, rz, 9, false, 'fire', skill.key);
      if (m.active) {
        applyState(realm, m, MS_BURN, 4.5, { by: p, flat: Math.round(power * 0.25) });
      }
    }
    st.aegisT = SOLAR_AEGIS_S;
    p.statsDirty = true;
    realm.burst(BURST.puff, b.x, b.y + 0.4, b.z, 22, skill.color);
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, skill.color);
    realm.sound('slam', 0.9, 1.05, b.x, b.y + 1, b.z);
    kick = 0.3;
  } else if (skill.key === 'gale_vault') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - sx;
      const ry = m.y + m.h * 0.5 - (sy + 0.8);
      const rz = m.z - sz;
      if (Math.hypot(rx, ry, rz) > 5.5) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.15, rx || hx, rz || hz, 10, false, 'weight', skill.key);
      if (m.active && !m.boss) {
        const hd = Math.hypot(rx, rz) || 1;
        m.vx = (rx / hd) * 10;
        m.vz = (rz / hd) * 10;
        m.vy = Math.max(m.vy, 4.0);
        m.onGround = false;
      }
    }
    let fy = sy;
    const upSteps = 22;
    for (let s = 1; s <= upSteps; s++) {
      const cy = sy + (11 * s) / upSteps;
      if (bodyFree(realm, sx, cy, sz, b.hw, b.h)) {
        fy = cy;
      } else {
        break;
      }
    }
    if (fy > sy + 0.05) {
      b.teleport(sx, fy, sz);
      sendTp(sim, p, false);
    }
    b.vy = 13.5;
    b.onGround = false;
    p.grounded = false;
    p.fallPeak = b.y;
    p.airJumps = 0;
    p.launchTick = Math.max(p.launchTick, sim.tick + 60);
    p.wingFuel = p.stats.wing ? Math.max(p.wingFuel, p.stats.wing.time + 0.4) : Math.max(p.wingFuel, 2.5);
    b.wingFuel = p.stats.wing ? p.stats.wing.time : Math.max(b.wingFuel, 2.5);
    realm.burst(BURST.puff, sx, sy + 0.3, sz, 22, skill.color);
    realm.burst(BURST.puff, sx, sy + 0.8, sz, 22, skill.color);
    realm.sound('slam', 0.85, 1.3, sx, sy + 1, sz);
    ax = sx;
    ay = sy;
    az = sz;
    adx = 0;
    ady = 1;
    adz = 0;
    kick = 0.28;
  } else if (skill.key === 'stone_bulwark') {
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.8);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 6.0) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.25, rx || hx, rz || hz, 11, false, 'weight', skill.key);
      if (m.active && !m.boss) {
        m.vy = Math.max(m.vy, 4.2);
        m.onGround = false;
      }
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
    }
    p.stats.buffs.set('fortify', Math.max(p.stats.buffs.get('fortify') ?? 0, 6.0));
    p.stats.recompute(p.inv);
    p.statsDirty = true;
    realm.burst(BURST.slamRing, b.x, b.y + 0.35, b.z, 6.0, skill.color);
    const baseAng = Math.atan2(hz, hx);
    for (const off of [-0.65, 0, 0.65]) {
      const a = baseAng + off;
      realm.burst(BURST.puff, b.x + Math.cos(a) * 3.5, b.y + 0.9, b.z + Math.sin(a) * 3.5, 10, skill.color);
    }
    realm.sound('slam', 0.95, 0.75, b.x, b.y + 0.6, b.z);
    kick = 0.32;
  } else if (skill.key === 'ember_brand') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 16, true);
    const target = tgt.mob ?? mobs.nearestHostile(tgt.x, tgt.y + 0.5, tgt.z, 5.0);
    const txPos = target ? target.x : tgt.x;
    const tyPos = target ? target.y + target.h * 0.5 : tgt.y + 0.5;
    const tzPos = target ? target.z : tgt.z;
    if (target && target.active) {
      hurtSkillMob(sim, realm, p, target, power * 0.45, target.x - b.x || hx, target.z - b.z || hz, 1, false, 'fire', skill.key);
      if (target.active) {
        applyState(realm, target, MS_BURN, 2.5, { by: p, flat: Math.round(power * 0.2) });
      }
    }
    pendingList(sim).push({
      kind: 'ember_brand',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: txPos,
      y: tyPos,
      z: tzPos,
      dx: nx,
      dy: ny,
      dz: nz,
      dist: 6.0,
      power,
      timer: EMBER_BRAND_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
      targetId: target?.id ?? 0,
    });
    realm.burst(BURST.puff, txPos, tyPos, tzPos, 18, skill.color);
    realm.sound('magic', 0.85, 1.1, txPos, tyPos, tzPos);
    ax = txPos;
    ay = tyPos;
    az = tzPos;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.22;
  } else if (skill.key === 'briar_whip') {
    const candidates: { mob: Mob; dist: number }[] = [];
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.8);
      const rz = m.z - b.z;
      const hDist = Math.hypot(rx, rz);
      const dist = Math.hypot(rx, ry, rz);
      if (dist > 15.0 || Math.abs(ry) > 6.0) continue;
      const dot = hDist > 1e-6 ? (rx * hx + rz * hz) / hDist : 1;
      if (dot < 0.65) continue;
      candidates.push({ mob: m, dist });
    }
    candidates.sort((a, c) => a.dist - c.dist || a.mob.id - c.mob.id);
    let yanked = 0;
    const pullX = b.x + hx * 1.8;
    const pullZ = b.z + hz * 1.8;
    for (const c of candidates) {
      const m = c.mob;
      if (m.boss) {
        hurtSkillMob(sim, realm, p, m, power * 1.25, b.x - m.x || -hx, b.z - m.z || -hz, 0, false, 'edge', skill.key);
        continue;
      }
      if (yanked >= 3) break;
      yanked++;
      hurtSkillMob(sim, realm, p, m, power * 1.25, b.x - m.x || -hx, b.z - m.z || -hz, 0, false, 'edge', skill.key);
      if (m.active) {
        const pd = Math.hypot(pullX - m.x, pullZ - m.z);
        stepMobToward(realm, m, pullX, pullZ, Math.min(pd, 12.0));
        const remX = pullX - m.x;
        const remZ = pullZ - m.z;
        const remD = Math.hypot(remX, remZ) || 1;
        m.vx = (remX / remD) * 8;
        m.vz = (remZ / remD) * 8;
        m.vy = Math.max(m.vy, 3.2);
        m.onGround = false;
        applyState(realm, m, MS_PIN, 2.5, { by: p });
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, skill.color);
      }
    }
    for (const stepD of [4, 9, 14]) {
      realm.burst(BURST.puff, b.x + hx * stepD, b.y + 0.9, b.z + hz * stepD, 8, skill.color);
    }
    realm.sound('slash_finisher', 0.9, 1.1, b.x + hx * 4, b.y + 1, b.z + hz * 4);
    kick = 0.24;
  } else if (skill.key === 'frost_ring') {
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 8.0) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.2, rx || 0.1, rz, 5, false, 'loose', skill.key);
      if (m.active) {
        applyState(realm, m, MS_PIN, 2.5, { by: p });
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2.5, { by: p });
      }
    }
    realm.burst(BURST.puff, b.x, b.y + 0.4, b.z, 26, skill.color);
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, skill.color);
    realm.sound('magic', 0.9, 1.3, b.x, b.y + 1, b.z);
    kick = 0.28;
  } else if (skill.key === 'quicksand_sink') {
    const tgt = aimPoint(realm, p, hx, 0, hz, 7, false);
    const sx = tgt.x;
    const sy = b.y;
    const sz = tgt.z;
    pendingList(sim).push({
      kind: 'quicksand_sink',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: sx,
      y: sy,
      z: sz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 7.5,
      power,
      timer: QUICKSAND_SINK_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.slamRing, sx, sy + 0.25, sz, 7.5, skill.color);
    realm.burst(BURST.puff, sx, sy + 0.6, sz, 20, skill.color);
    realm.sound('slam', 0.85, 0.72, sx, sy + 0.5, sz);
    ax = sx;
    ay = sy;
    az = sz;
    kick = 0.24;
  } else if (skill.key === 'tidal_surge') {
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.abs(ry) > 4.5) continue;
      const proj = rx * hx + rz * hz;
      if (proj < -1.0 || proj > 14.0) continue;
      const perp = Math.abs(rx * -hz + rz * hx);
      if (perp > 3.5) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.35, hx, hz, 14, false, 'weight', skill.key);
      if (m.active && !m.boss) {
        stepMobToward(realm, m, m.x + hx * 5.0, m.z + hz * 5.0, 5.0);
        m.vx = hx * 14;
        m.vz = hz * 14;
        m.vy = Math.max(m.vy, 3.8);
        m.onGround = false;
      }
    }
    if (p.stats.burnT > 0) {
      p.stats.burnT = 0;
      p.stats.burnAcc = 0;
    }
    p.stats.heal(14);
    p.statsDirty = true;
    for (const stepD of [3, 7, 11, 14]) {
      realm.burst(BURST.puff, b.x + hx * stepD, b.y + 0.8, b.z + hz * stepD, 12, skill.color);
    }
    realm.floater(b.x, b.y + 2.1, b.z, '+14', '#34c8f0', false);
    realm.sound('slam', 0.9, 1.05, b.x + hx * 4, b.y + 1, b.z + hz * 4);
    kick = 0.28;
  } else if (skill.key === 'bog_miasma') {
    const tgt = aimPoint(realm, p, hx, 0, hz, 6, false);
    const cx = tgt.x;
    const cy = b.y;
    const cz = tgt.z;
    pendingList(sim).push({
      kind: 'bog_miasma',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: cx,
      y: cy,
      z: cz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 7.0,
      power,
      timer: BOG_MIASMA_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, cx, cy + 0.3, cz, 24, skill.color);
    realm.burst(BURST.puff, cx, cy + 0.9, cz, 22, skill.color);
    realm.sound('magic', 0.85, 0.78, cx, cy + 0.8, cz);
    ax = cx;
    ay = cy;
    az = cz;
    kick = 0.22;
  } else if (skill.key === 'iron_meteor') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 16, true);
    pendingList(sim).push({
      kind: 'iron_meteor',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: tgt.x,
      y: tgt.y,
      z: tgt.z,
      dx: nx,
      dy: ny,
      dz: nz,
      dist: 6.5,
      power,
      timer: IRON_METEOR_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, tgt.x, tgt.y + 0.4, tgt.z, 14, skill.color);
    realm.burst(BURST.puff, tgt.x, tgt.y + 10, tgt.z, 16, skill.color);
    realm.sound('magic', 0.85, 0.7, tgt.x, tgt.y + 2, tgt.z);
    ax = tgt.x;
    ay = tgt.y;
    az = tgt.z;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.24;
  } else if (skill.key === 'shadow_swap') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 18, true);
    const target = tgt.mob ?? mobs.nearestHostile(b.x, b.y + 0.8, b.z, 18.0);
    p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + SHADOW_SWAP_IFRAMES);
    if (target && target.active) {
      const px = b.x;
      const py = b.y;
      const pz = b.z;
      const mx = target.x;
      const my = target.y;
      const mz = target.z;
      const pDest = findSafePos(realm, mx, my, mz, b.hw, b.h) ?? [px, py, pz];
      const mDest = findSafePos(realm, px, py, pz, target.hw, target.h);
      b.teleport(pDest[0], pDest[1], pDest[2]);
      p.fallPeak = pDest[1];
      sendTp(sim, p, false);
      if (mDest) {
        target.x = mDest[0];
        target.y = mDest[1];
        target.z = mDest[2];
        target.vx = 0;
        target.vz = 0;
      }
      hurtSkillMob(sim, realm, p, target, power * 1.15, px - mx || hx, pz - mz || hz, 3, false, 'loose', skill.key);
      if (target.active) {
        applyState(realm, target, MS_LOOSE, MOB_LOOSE_S * 3, { by: p });
      }
      realm.burst(BURST.teleport, px, py + 0.8, pz, b.h, skill.color);
      realm.burst(BURST.teleport, pDest[0], pDest[1] + 0.8, pDest[2], b.h, skill.color);
      realm.sound('teleport', 0.9, 1.3, pDest[0], pDest[1] + 1, pDest[2]);
      ax = pDest[0];
      ay = pDest[1];
      az = pDest[2];
      adx = nx;
      ady = ny;
      adz = nz;
    } else {
      const [fx, fy, fz] = stepPlayer(sim, realm, p, hx, hz, 8);
      realm.burst(BURST.teleport, fx, fy + 0.8, fz, b.h, skill.color);
      realm.sound('teleport', 0.85, 1.3, fx, fy + 1, fz);
      ax = fx;
      ay = fy;
      az = fz;
    }
    kick = 0.24;
  } else if (skill.key === 'gloom_chains') {
    const nearby: { mob: Mob; dist: number }[] = [];
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const d = Math.hypot(m.x - b.x, m.y + m.h * 0.5 - (b.y + 0.8), m.z - b.z);
      if (d <= 10.0) nearby.push({ mob: m, dist: d });
    }
    nearby.sort((a, c) => a.dist - c.dist || a.mob.id - c.mob.id);
    const chosen = nearby.slice(0, 4);
    const boundIds: number[] = [];
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    for (const c of chosen) {
      const m = c.mob;
      boundIds.push(m.id);
      sumX += m.x;
      sumY += m.y;
      sumZ += m.z;
      hurtSkillMob(sim, realm, p, m, power * 1.0, m.x - b.x || 0.1, m.z - b.z, 2, false, 'loose', skill.key);
      if (m.active) applyState(realm, m, MS_PIN, 2.0, { by: p });
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 10, skill.color);
    }
    const cx = boundIds.length > 0 ? sumX / boundIds.length : b.x + hx * 4;
    const cy = boundIds.length > 0 ? sumY / boundIds.length : b.y;
    const cz = boundIds.length > 0 ? sumZ / boundIds.length : b.z + hz * 4;
    pendingList(sim).push({
      kind: 'gloom_chains',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: cx,
      y: cy,
      z: cz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 10.0,
      power,
      timer: GLOOM_CHAINS_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
      targetIds: boundIds,
    });
    realm.burst(BURST.puff, b.x, b.y + 0.4, b.z, 26, skill.color);
    realm.sound('magic', 0.9, 0.9, b.x, b.y + 1, b.z);
    kick = 0.26;
  } else if (skill.key === 'moth_swarm') {
    p.stats.mana = Math.min(p.stats.maxMana, p.stats.mana + 12);
    p.statsDirty = true;
    const targets: Mob[] = [];
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      if (Math.hypot(m.x - b.x, m.y + m.h * 0.5 - (b.y + 1), m.z - b.z) <= 22.0) targets.push(m);
    }
    targets.sort((a, c) =>
      Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z) || a.id - c.id,
    );
    const baseAng = Math.atan2(hz, hx);
    for (let k = 0; k < 6; k++) {
      if (realm.proj.full) break;
      const spread = (k - 2.5) * 0.26;
      let vx = Math.cos(baseAng + spread);
      let vy = Math.max(-0.2, Math.min(0.4, ny + ((k % 2) * 0.14 - 0.04)));
      let vz = Math.sin(baseAng + spread);
      if (targets.length > 0) {
        const tm = targets[k % targets.length];
        const dxT = tm.x - b.x;
        const dyT = tm.y + tm.h * 0.5 - (b.y + 1.2);
        const dzT = tm.z - b.z;
        const tl = Math.hypot(dxT, dyT, dzT) || 1;
        vx = (dxT / tl) * 0.75 + vx * 0.25;
        vy = (dyT / tl) * 0.75 + vy * 0.25;
        vz = (dzT / tl) * 0.75 + vz * 0.25;
      }
      realm.proj.fire(
        'aetherbolt',
        b.x + vx * 0.5,
        b.y + 1.2 + (k % 2) * 0.25,
        b.z + vz * 0.5,
        vx,
        vy,
        vz,
        power * 0.6,
        p,
        0,
        22,
        'magic',
        3,
        false,
        0,
        0,
        0,
        0.9,
        { homing: 9, looseSec: MOB_LOOSE_S },
      );
    }
    realm.burst(BURST.puff, b.x, b.y + 1.1, b.z, 22, skill.color);
    realm.floater(b.x, b.y + 2.1, b.z, '+12', '#6efce0', false);
    realm.sound('magic', 0.85, 1.25, b.x, b.y + 1, b.z);
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.2;
  } else if (skill.key === 'prism_beam') {
    const ox = b.x;
    const oy = b.y + b.eye;
    const oz = b.z;
    raycast(realm, ox, oy, oz, nx, ny, nz, 24, ray, false, true);
    const beamLen = ray.hit ? Math.max(2, ray.dist) : 24;
    const pierced: { mob: Mob; t: number }[] = [];
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const mx = m.x - ox;
      const my = m.y + m.h * 0.5 - oy;
      const mz = m.z - oz;
      const t = mx * nx + my * ny + mz * nz;
      if (t < 0 || t > beamLen) continue;
      const px = mx - nx * t;
      const py = my - ny * t;
      const pz = mz - nz * t;
      if (Math.hypot(px, py, pz) <= m.hw + 1.0) pierced.push({ mob: m, t });
    }
    pierced.sort((a, c) => a.t - c.t || a.mob.id - c.mob.id);
    const baseAng = Math.atan2(hz, hx);
    for (const hit of pierced) {
      const m = hit.mob;
      hurtSkillMob(sim, realm, p, m, power * 1.55, nx, nz, 5, true, 'loose', skill.key);
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      for (const sign of [-1, 1]) {
        if (realm.proj.full) break;
        const ang = baseAng + sign * 0.68;
        const rx = Math.cos(ang);
        const rz = Math.sin(ang);
        const bolt = realm.proj.fire(
          'prismray',
          m.x + rx * 0.5,
          m.y + m.h * 0.55,
          m.z + rz * 0.5,
          rx,
          0.02,
          rz,
          power * 0.75,
          p,
          0,
          28,
          'magic',
          3,
          false,
          0,
          0,
          0,
          0.45,
          { pierce: true },
        );
        if (bolt) bolt.hit.add(m.id);
      }
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, skill.color);
    }
    for (const d of [4, 10, 16, 22]) {
      if (d > beamLen) break;
      realm.burst(BURST.puff, ox + nx * d, oy + ny * d, oz + nz * d, 8, skill.color);
    }
    realm.sound('crit', 0.95, 1.3, ox + nx * 6, oy + ny * 6, oz + nz * 6);
    ax = ox;
    ay = oy;
    az = oz;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.32;
  } else if (skill.key === 'sky_breaker') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 18, true);
    let baseX: number;
    let baseY: number;
    let baseZ: number;
    if (tgt.mob) {
      baseX = tgt.mob.x;
      baseY = tgt.mob.y;
      baseZ = tgt.mob.z;
    } else {
      const ahead = aimPoint(realm, p, hx, 0, hz, 8, false);
      baseX = ahead.x;
      baseY = b.y;
      baseZ = ahead.z;
    }
    p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + SKY_BREAKER_IFRAMES);
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    let highY = baseY;
    for (let offY = 9; offY >= 1; offY--) {
      if (bodyFree(realm, baseX, baseY + offY, baseZ, b.hw, b.h)) {
        highY = baseY + offY;
        break;
      }
    }
    b.teleport(baseX, highY, baseZ);
    sendTp(sim, p, false);
    b.vy = -18;
    b.onGround = false;
    p.grounded = false;
    p.fallPeak = baseY;
    p.launchTick = Math.max(p.launchTick, sim.tick + 60);
    pendingList(sim).push({
      kind: 'sky_breaker',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: baseX,
      y: baseY,
      z: baseZ,
      dx: 0,
      dy: -1,
      dz: 0,
      dist: 7.5,
      power,
      timer: SKY_BREAKER_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.teleport, sx, sy + 0.8, sz, b.h, skill.color);
    realm.burst(BURST.teleport, baseX, highY + 0.8, baseZ, b.h, skill.color);
    realm.sound('teleport', 0.9, 1.15, baseX, highY, baseZ);
    ax = baseX;
    ay = baseY;
    az = baseZ;
    adx = 0;
    ady = -1;
    adz = 0;
    kick = 0.28;
  } else if (skill.key === 'star_chorus') {
    pendingList(sim).push({
      kind: 'star_chorus',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: b.x,
      y: b.y + 1.4,
      z: b.z,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 11.0,
      power,
      timer: STAR_CHORUS_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, b.x, b.y + 1.4, b.z, 24, skill.color);
    realm.sound('magic', 0.9, 1.3, b.x, b.y + 1.2, b.z);
    kick = 0.22;
  } else if (skill.key === 'eclipse_domain') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 12, true);
    pendingList(sim).push({
      kind: 'eclipse_domain',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: tgt.x,
      y: tgt.y,
      z: tgt.z,
      dx: nx,
      dy: ny,
      dz: nz,
      dist: 9.0,
      power,
      timer: ECLIPSE_DOMAIN_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, tgt.x, tgt.y + 0.35, tgt.z, 26, skill.color);
    realm.burst(BURST.puff, tgt.x, tgt.y + 1.0, tgt.z, 24, skill.color);
    realm.sound('magic', 0.95, 0.82, tgt.x, tgt.y + 1, tgt.z);
    ax = tgt.x;
    ay = tgt.y;
    az = tgt.z;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.3;
  } else if (skill.key === 'glacial_lance') {
    const ox = b.x;
    const oy = b.y + b.eye;
    const oz = b.z;
    raycast(realm, ox, oy, oz, nx, ny, nz, 20, ray, false, true);
    const lanceLen = ray.hit ? Math.max(2, ray.dist) : 20;
    const pierced: { mob: Mob; t: number }[] = [];
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const mx = m.x - ox;
      const my = m.y + m.h * 0.5 - oy;
      const mz = m.z - oz;
      const t = mx * nx + my * ny + mz * nz;
      if (t < 0 || t > lanceLen) continue;
      const px = mx - nx * t;
      const py = my - ny * t;
      const pz = mz - nz * t;
      if (Math.hypot(px, py, pz) <= m.hw + 1.0) pierced.push({ mob: m, t });
    }
    pierced.sort((a, c) => a.t - c.t || a.mob.id - c.mob.id);
    const firstHit = pierced[0];
    const shatterX = firstHit ? firstHit.mob.x : ox + nx * lanceLen;
    const shatterY = firstHit ? firstHit.mob.y + firstHit.mob.h * 0.5 : Math.max(1, oy + ny * lanceLen);
    const shatterZ = firstHit ? firstHit.mob.z : oz + nz * lanceLen;
    const shatterDist = firstHit ? Math.max(2, firstHit.t) : lanceLen;

    for (const hit of pierced) {
      const m = hit.mob;
      hurtSkillMob(sim, realm, p, m, power * 1.45, nx, nz, 5, true, 'loose', skill.key);
      if (m.active) {
        applyState(realm, m, MS_PIN, 1.8, { by: p });
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      }
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 10, skill.color);
    }
    // Shatters into a 4.5-block permafrost ring on first hit
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - shatterX;
      const ry = m.y + m.h * 0.5 - shatterY;
      const rz = m.z - shatterZ;
      if (Math.hypot(rx, ry, rz) > 4.5) continue;
      hurtSkillMob(sim, realm, p, m, power * 0.95, rx || nx, rz || nz, 4, false, 'loose', skill.key);
      if (m.active) {
        applyState(realm, m, MS_PIN, 2.5, { by: p });
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      }
    }
    realm.burst(BURST.slamRing, shatterX, shatterY - 0.3, shatterZ, 4.5, skill.color);
    realm.burst(BURST.puff, shatterX, shatterY, shatterZ, 24, skill.color);
    realm.sound('crit', 0.92, 1.25, shatterX, shatterY, shatterZ);
    ax = ox;
    ay = oy;
    az = oz;
    adx = nx * shatterDist;
    ady = ny * shatterDist;
    adz = nz * shatterDist;
    kick = 0.28;
  } else if (skill.key === 'aurora_shroud') {
    st.shroudT = AURORA_SHROUD_S;
    p.stats.buffs.set('fortify', Math.max(p.stats.buffs.get('fortify') ?? 0, AURORA_SHROUD_S));
    p.stats.recompute(p.inv);
    p.statsDirty = true;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 4.5) continue;
      hurtSkillMob(sim, realm, p, m, power * 0.45, rx || 0.1, rz, 3, false, 'loose', skill.key);
      if (m.active) {
        applyState(realm, m, MS_PIN, 1.5, { by: p });
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
      }
    }
    pendingList(sim).push({
      kind: 'aurora_shroud',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: b.x,
      y: b.y,
      z: b.z,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 4.5,
      power,
      timer: AURORA_SHROUD_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, skill.color);
    realm.sound('magic', 0.9, 1.2, b.x, b.y + 1, b.z);
    kick = 0.2;
  } else if (skill.key === 'volcanic_spire') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    eruptVolcanicSpire(sim, realm, p, sx + hx * 3.5, sy, sz + hz * 3.5, power, skill.color);
    pendingList(sim).push({
      kind: 'volcanic_spire',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: sx,
      y: sy,
      z: sz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 11.5,
      power,
      timer: VOLCANIC_SPIRE_STEP_S * 2 + 0.02,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
      stage: 1,
    });
    kick = 0.3;
  } else if (skill.key === 'thunder_step') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + THUNDER_STEP_IFRAMES);
    const [fx, fy, fz, moved] = stepPlayer(sim, realm, p, hx, hz, 11);
    const segX = fx - sx;
    const segZ = fz - sz;
    const segLen = Math.max(0.01, Math.hypot(segX, segZ));
    const ux = moved > 0.05 ? segX / segLen : hx;
    const uz = moved > 0.05 ? segZ / segLen : hz;
    const span = Math.max(moved, 3.0);
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - sx;
      const ry = m.y + m.h * 0.5 - ((sy + fy) * 0.5 + 0.9);
      const rz = m.z - sz;
      if (Math.abs(ry) > 4.5) continue;
      const proj = rx * ux + rz * uz;
      if (proj < -1.0 || proj > span + 1.5) continue;
      const perp = Math.abs(rx * -uz + rz * ux);
      if (perp > 3.8) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.4, ux, uz, 5, true, 'loose', skill.key);
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, skill.color);
    }
    realm.burst(BURST.teleport, sx, sy + 0.8, sz, b.h, skill.color);
    realm.burst(BURST.puff, fx, fy + 0.9, fz, 22, skill.color);
    realm.sound('crit', 0.92, 1.35, fx, fy + 1, fz);
    ax = sx;
    ay = sy;
    az = sz;
    adx = moved > 0.5 ? fx - sx : hx * 11;
    ady = moved > 0.5 ? fy - sy : 0;
    adz = moved > 0.5 ? fz - sz : hz * 11;
    kick = 0.28;
  } else if (skill.key === 'gravity_well') {
    const tgt = aimPoint(realm, p, hx, 0, hz, 7, false);
    const gx = tgt.x;
    const gy = b.y;
    const gz = tgt.z;
    pendingList(sim).push({
      kind: 'gravity_well',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: gx,
      y: gy,
      z: gz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 8.0,
      power,
      timer: GRAVITY_WELL_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.slamRing, gx, gy + 0.3, gz, 8.0, skill.color);
    realm.burst(BURST.puff, gx, gy + 0.8, gz, 24, skill.color);
    realm.sound('magic', 0.92, 0.7, gx, gy + 0.8, gz);
    ax = gx;
    ay = gy;
    az = gz;
    kick = 0.24;
  } else if (skill.key === 'crimson_blossom') {
    let hits = 0;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - b.x;
      const ry = m.y + m.h * 0.5 - (b.y + 0.9);
      const rz = m.z - b.z;
      if (Math.hypot(rx, ry, rz) > 7.5) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.4, rx || 0.1, rz, 6, false, 'edge', skill.key);
      if (m.active) {
        applyState(realm, m, MS_BURN, 3.0, { by: p, flat: Math.round(power * 0.2) });
      }
      hits++;
    }
    if (hits > 0) {
      const healAmt = Math.round(p.stats.maxHp * 0.08) * hits;
      p.stats.heal(healAmt);
      p.statsDirty = true;
      realm.floater(b.x, b.y + 2.1, b.z, '+' + healAmt, '#ff5c8a', false);
    }
    realm.burst(BURST.slamRing, b.x, b.y + 0.35, b.z, 7.5, skill.color);
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 26, skill.color);
    realm.sound('slash_finisher', 0.95, 1.05, b.x, b.y + 1, b.z);
    kick = 0.28;
  } else if (skill.key === 'jade_tempest') {
    const sx = b.x;
    const sy = b.y;
    const sz = b.z;
    // Initial twin-cyclone burst 2 blocks ahead + traveling corridor to 16 blocks
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const cx = sx + hx * 2.0;
      const cz = sz + hz * 2.0;
      if (Math.hypot(m.x - cx, m.z - cz) > 4.2 || Math.abs(m.y + m.h * 0.5 - (sy + 1.0)) > 5.0) continue;
      hurtSkillMob(sim, realm, p, m, power * 0.55, hx, hz, 4, false, 'edge', skill.key);
      if (m.active) {
        if (!m.boss) {
          m.vy = Math.max(m.vy, 7.2);
          m.onGround = false;
        }
        applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: p });
      }
    }
    pendingList(sim).push({
      kind: 'jade_tempest',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: sx,
      y: sy,
      z: sz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 16.0,
      power,
      timer: JADE_TEMPEST_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
      stage: 0,
    });
    realm.burst(BURST.puff, sx + hx * 2.0, sy + 1.0, sz + hz * 2.0, 22, skill.color);
    realm.sound('slam', 0.88, 1.25, sx + hx * 2, sy + 1, sz + hz * 2);
    kick = 0.26;
  } else if (skill.key === 'mirror_aegis') {
    st.mirrorT = MIRROR_AEGIS_S;
    p.statsDirty = true;
    realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, skill.color);
    realm.sound('magic', 0.9, 1.35, b.x, b.y + 1, b.z);
    kick = 0.22;
  } else if (skill.key === 'solar_pillar') {
    const tgt = aimPoint(realm, p, nx, ny, nz, 18, true);
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - tgt.x;
      const ry = m.y + m.h * 0.5 - (tgt.y + 1.0);
      const rz = m.z - tgt.z;
      if (Math.hypot(rx, rz) > 5.5 || Math.abs(ry) > 8.0) continue;
      hurtSkillMob(sim, realm, p, m, power * 1.1, rx || 0.1, rz, 5, true, 'fire', skill.key);
      if (m.active) {
        applyState(realm, m, MS_BURN, 5.0, { by: p, flat: Math.round(power * 0.35) });
      }
    }
    pendingList(sim).push({
      kind: 'solar_pillar',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: tgt.x,
      y: tgt.y,
      z: tgt.z,
      dx: nx,
      dy: ny,
      dz: nz,
      dist: 5.5,
      power,
      timer: SOLAR_PILLAR_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.slamRing, tgt.x, tgt.y + 0.35, tgt.z, 5.5, skill.color);
    realm.burst(BURST.puff, tgt.x, tgt.y + 1.2, tgt.z, 26, skill.color);
    realm.sound('slam', 0.95, 0.85, tgt.x, tgt.y + 1, tgt.z);
    ax = tgt.x;
    ay = tgt.y;
    az = tgt.z;
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.34;
  } else if (skill.key === 'void_rift_cut') {
    const sx = b.x;
    const sy = b.y + 1.0;
    const sz = b.z;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const rx = m.x - sx;
      const ry = m.y + m.h * 0.5 - sy;
      const rz = m.z - sz;
      if (Math.abs(ry) > 4.5) continue;
      const proj = rx * hx + rz * hz;
      if (proj < 0 || proj > 18.0) continue;
      const perp = Math.abs(rx * -hz + rz * hx);
      if (perp > 2.8) continue;
      hurtSkillMob(sim, realm, p, m, power * 0.45, hx, hz, 2, false, 'edge', skill.key);
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
    }
    pendingList(sim).push({
      kind: 'void_rift_cut',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: sx,
      y: sy,
      z: sz,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 18.0,
      power,
      timer: VOID_RIFT_CUT_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    for (const d of [4, 10, 16]) {
      realm.burst(BURST.puff, sx + hx * d, sy, sz + hz * d, 10, skill.color);
    }
    realm.sound('slash_finisher', 0.92, 1.2, sx + hx * 6, sy, sz + hz * 6);
    ax = sx;
    ay = b.y;
    az = sz;
    kick = 0.3;
  } else if (skill.key === 'comet_barrage') {
    fireCometSalvo(realm, p, b.x, b.y + 1.4, b.z, nx, ny, nz, hx, hz, power, skill.color, 0);
    pendingList(sim).push({
      kind: 'comet_barrage',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: b.x,
      y: b.y + 1.4,
      z: b.z,
      dx: nx,
      dy: ny,
      dz: nz,
      dist: 18.0,
      power,
      timer: COMET_BARRAGE_SALVO_S * 2 + 0.02,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
      stage: 1,
    });
    adx = nx;
    ady = ny;
    adz = nz;
    kick = 0.24;
  } else {
    // abyssal_crown: 5.0s crown with 4 orbiting obsidian-crimson blades lancing nearby foes & granting +4 Resonance per hit
    pendingList(sim).push({
      kind: 'abyssal_crown',
      dim: p.dim,
      ownerId: p.id,
      ownerSlot: p.slot,
      x: b.x,
      y: b.y + 1.6,
      z: b.z,
      dx: hx,
      dy: 0,
      dz: hz,
      dist: 12.0,
      power,
      timer: ABYSSAL_CROWN_S,
      pulseAcc: 0,
      color: skill.color,
      decoyId: 0,
    });
    realm.burst(BURST.puff, b.x, b.y + 1.8, b.z, 26, skill.color);
    realm.sound('magic', 0.95, 0.9, b.x, b.y + 1.6, b.z);
    kick = 0.26;
  }

  sim.sink.emit(
    { dim: p.dim, x: ax, y: ay, z: az, r: BURST_R },
    ['art', skill.key, ax, ay, az, adx, ady, adz, skill.color] as unknown as Fx,
  );
  realm.sound(SKILL_SFX[skill.key] ?? 'skill_cast', 0.9, 1.0, ax, ay + 1, az);
  sim.sink.emit({ p: p.slot }, ['k', kick]);
  return { ok: true, skill, cd: st.cd };
}

/** Returns damage-taken multiplier from Aurora Shroud (0.45 = +55% DR while active, else 1.0). */
export function auroraShroudDamageMul(p: SimPlayer): number {
  const st = playerSkills.get(p);
  return st && st.shroudT > 0 ? AURORA_SHROUD_DR_MUL : 1.0;
}

/** Triggers Aurora Shroud glacial thorns retaliation when the shrouded player is struck by a hostile mob. */
export function applyAuroraShroudRetaliation(sim: Sim, p: SimPlayer, attacker?: Mob): boolean {
  const st = playerSkills.get(p);
  if (!st || st.shroudT <= 0 || !attacker || !attacker.active || !attacker.def.hostile) return false;
  const realm = sim.realms[p.dim];
  const b = p.body;
  const shroudDef = activeSkillOf('aurora_shroud')!;
  const thornsDmg = skillPower(p, shroudDef) * 0.65;
  hurtSkillMob(
    sim,
    realm,
    p,
    attacker,
    thornsDmg,
    attacker.x - b.x || 0.1,
    attacker.z - b.z,
    5,
    false,
    'loose',
    'aurora_shroud',
  );
  if (attacker.active) {
    applyState(realm, attacker, MS_PIN, 1.8, { by: p });
    applyState(realm, attacker, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
  }
  realm.burst(BURST.puff, attacker.x, attacker.y + attacker.h * 0.5, attacker.z, 14, shroudDef.color);
  realm.sound('skill_frost', 0.85, 1.2, b.x, b.y + 1, b.z);
  return true;
}

/** Consumes Mirror Aegis barrier on an incoming heavy hit, negating the blow and firing 5 refracted prism counter-bolts. */
export function consumeMirrorAegis(sim: Sim, p: SimPlayer, attacker?: Mob): boolean {
  const st = playerSkills.get(p);
  if (!st || st.mirrorT <= 0) return false;

  st.mirrorT = 0;
  p.statsDirty = true;

  const realm = sim.realms[p.dim];
  const b = p.body;
  const mirrorDef = activeSkillOf('mirror_aegis')!;
  const counterPower = skillPower(p, mirrorDef);

  let baseAng = Math.atan2(-Math.cos(b.yaw), -Math.sin(b.yaw));
  if (attacker && attacker.active) {
    baseAng = Math.atan2(attacker.z - b.z, attacker.x - b.x);
    hurtSkillMob(
      sim,
      realm,
      p,
      attacker,
      counterPower * 1.15,
      attacker.x - b.x || 0.1,
      attacker.z - b.z,
      7,
      true,
      'loose',
      'mirror_aegis',
    );
    if (attacker.active) applyState(realm, attacker, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
  }

  // Fire 5 refracted prism counter-bolts in a sharp crystal fan
  for (let k = 0; k < 5; k++) {
    if (realm.proj.full) break;
    const ang = baseAng + (k - 2) * 0.28;
    const rx = Math.cos(ang);
    const rz = Math.sin(ang);
    realm.proj.fire(
      'prismray',
      b.x + rx * 0.55,
      b.y + 1.15,
      b.z + rz * 0.55,
      rx,
      0.02,
      rz,
      counterPower * 0.85,
      p,
      0,
      34,
      'magic',
      4,
      true,
      0,
      0,
      0,
      0.55,
      { pierce: true },
    );
  }

  realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 26, mirrorDef.color);
  realm.floater(b.x, b.y + 2.1, b.z, tx('hud:dodged'), '#90f2ff', true);
  realm.sound('parry_clang', 1, 1.2, b.x, b.y + 1, b.z);
  sim.sink.emit({ p: p.slot }, ['k', 0.28]);
  return true;
}

/** Called when player would take a hostile hit: if Solar Aegis or Mirror Aegis Ward is active, consumes it,
 *  negates the hit, and triggers its signature counter-attack. */
export function consumeSolarAegis(sim: Sim, p: SimPlayer, attacker?: Mob): boolean {
  const st = playerSkills.get(p);
  if (!st) return false;
  if (st.aegisT <= 0) {
    return st.mirrorT > 0 ? consumeMirrorAegis(sim, p, attacker) : false;
  }

  st.aegisT = 0;
  p.statsDirty = true;

  const realm = sim.realms[p.dim];
  const mobs = realm.mobs;
  const b = p.body;
  const aegisDef = activeSkillOf('solar_aegis')!;
  const counterDmg = skillPower(p, aegisDef) * 1.5;

  if (attacker && attacker.active) {
    hurtSkillMob(
      sim,
      realm,
      p,
      attacker,
      counterDmg,
      attacker.x - b.x || 0.1,
      attacker.z - b.z,
      10,
      true,
      'fire',
      'solar_aegis',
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
    hurtSkillMob(sim, realm, p, m, counterDmg * 0.75, rx || 0.1, rz, 7, false, 'fire', 'solar_aegis');
    if (m.active) {
      applyState(realm, m, MS_BURN, 4.5, { by: p, flat: Math.round(counterDmg * 0.15) });
    }
  }

  realm.burst(BURST.puff, b.x, b.y + 0.5, b.z, 22, aegisDef.color);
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
    if (st.cd > 0) st.cd = Math.max(0, st.cd - dt * p.stats.flasks.skillCdRate);
    if (st.aegisT > 0) st.aegisT = Math.max(0, st.aegisT - dt);
    if (st.shroudT > 0) st.shroudT = Math.max(0, st.shroudT - dt);
    if (st.mirrorT > 0) st.mirrorT = Math.max(0, st.mirrorT - dt);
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
        hurtSkillMob(sim, realm, owner, m, u.power * 1.85, rx || 0.1, rz, 7, true, 'loose', u.kind);
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 10, u.color);
      }
      realm.burst(BURST.puff, u.x, u.y + 0.4, u.z, 24, u.color);
      realm.burst(BURST.puff, u.x, u.y + 1.0, u.z, 26, u.color);
      realm.sound('skill_clone', 1, 1.15, u.x, u.y + 1, u.z);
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
            hurtSkillMob(sim, realm, owner, m, u.power * 0.25, u.x - m.x || 0.1, u.z - m.z, 0, false, 'loose', u.kind);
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
        hurtSkillMob(sim, realm, owner, m, u.power * 2.4, ox || 0.1, oz, 9, true, 'loose', u.kind);
        if (m.active && !m.boss) {
          m.vy = Math.max(m.vy, 6.0);
          m.onGround = false;
        }
      }
      realm.burst(BURST.slamRing, u.x, u.y, u.z, 9, u.color);
      realm.burst(BURST.puff, u.x, u.y, u.z, 28, 0xffffff);
      realm.sound('skill_well', 1, 0.82, u.x, u.y, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.38]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'lunar_rift') {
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
        realm.burst(BURST.puff, rx, ry - 0.5, rz, 18, u.color);
        realm.burst(BURST.puff, rx, ry, rz, 16, u.color);
        for (let j = 0; j < mobs.hi; j++) {
          const m = mobs.list[j];
          if (!m.active || !m.def.hostile || cleaved.has(m.id)) continue;
          if (Math.hypot(m.x - rx, m.y + m.h * 0.5 - ry, m.z - rz) > 4.0) continue;
          cleaved.add(m.id);
          hurtSkillMob(sim, realm, owner, m, u.power * 2.35, u.dx, u.dz, 8, true, 'edge', u.kind);
          if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: owner });
        }
      }
      const mid = rifts[1];
      realm.sound('skill_rift', 1, 1.05, mid[0], mid[1], mid[2]);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.34]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'ember_brand') {
      if (u.targetId && u.targetId > 0) {
        const branded = mobs.byId(u.targetId);
        if (branded && branded.active) {
          u.x = branded.x;
          u.y = branded.y + branded.h * 0.5;
          u.z = branded.z;
        }
      }
      u.timer -= dt;
      if (u.timer > 1e-9) continue;

      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - u.x;
        const ry = m.y + m.h * 0.5 - u.y;
        const rz = m.z - u.z;
        if (Math.hypot(rx, ry, rz) > u.dist) continue;
        hurtSkillMob(sim, realm, owner, m, u.power * 1.9, rx || 0.1, rz, 8, true, 'fire', u.kind);
        if (m.active) {
          applyState(realm, m, MS_BURN, 4.5, { by: owner, flat: Math.round(u.power * 0.3) });
        }
      }
      realm.burst(BURST.puff, u.x, u.y, u.z, 24, u.color);
      realm.burst(BURST.puff, u.x, u.y, u.z, 26, u.color);
      realm.sound('slam', 1, 0.9, u.x, u.y, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.32]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'quicksand_sink') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        for (let j = 0; j < mobs.hi; j++) {
          const m = mobs.list[j];
          if (!m.active || !m.def.hostile || m.boss) continue;
          const vx = u.x - m.x;
          const vy = u.y + 0.5 - (m.y + m.h * 0.5);
          const vz = u.z - m.z;
          const d = Math.hypot(vx, vy, vz);
          if (d > u.dist) continue;
          const hd = Math.hypot(vx, vz);
          if (hd > 0.6) {
            stepMobToward(realm, m, u.x, u.z, Math.min(hd - 0.5, 4.5 * stepDt));
            m.vx = (vx / hd) * 7;
            m.vz = (vz / hd) * 7;
          }
          m.vy = Math.min(m.vy, 0);
        }
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= QUICKSAND_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - QUICKSAND_PULSE_S);
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            const d = Math.hypot(m.x - u.x, m.y + m.h * 0.5 - (u.y + 0.5), m.z - u.z);
            if (d > u.dist) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.45, u.x - m.x || 0.1, u.z - m.z, 0, false, 'weight', u.kind);
            if (m.active) applyState(realm, m, MS_PIN, 0.6, { by: owner });
          }
          realm.burst(BURST.slamRing, u.x, u.y + 0.25, u.z, u.dist, u.color);
          realm.burst(BURST.puff, u.x, u.y + 0.5, u.z, 14, u.color);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'bog_miasma') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= BOG_MIASMA_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - BOG_MIASMA_PULSE_S);
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            const d = Math.hypot(m.x - u.x, m.y + m.h * 0.5 - (u.y + 0.8), m.z - u.z);
            if (d > u.dist) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.4, m.x - u.x || 0.1, m.z - u.z, 0, false, 'loose', u.kind);
            if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: owner });
          }
          realm.burst(BURST.puff, u.x, u.y + 0.9, u.z, 18, u.color);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'iron_meteor') {
      u.timer -= dt;
      if (u.timer > 1e-9) continue;

      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - u.x;
        const ry = m.y + m.h * 0.5 - (u.y + 0.5);
        const rz = m.z - u.z;
        if (Math.hypot(rx, ry, rz) > u.dist) continue;
        hurtSkillMob(sim, realm, owner, m, u.power * 2.35, rx || 0.1, rz, 12, true, 'weight', u.kind);
        if (m.active) {
          applyState(realm, m, MS_PIN, 1.5, { by: owner });
          applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: owner });
        }
      }
      realm.burst(BURST.slamRing, u.x, u.y + 0.35, u.z, u.dist, u.color);
      realm.burst(BURST.puff, u.x, u.y + 0.8, u.z, 28, u.color);
      realm.sound('skill_meteor', 1, 0.88, u.x, u.y + 0.6, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.38]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'gloom_chains') {
      u.timer -= dt;
      if (u.timer > 1e-9) continue;

      const bound: Mob[] = [];
      let sumX = 0;
      let sumY = 0;
      let sumZ = 0;
      for (const id of u.targetIds ?? []) {
        const m = mobs.byId(id);
        if (!m || !m.active) continue;
        bound.push(m);
        sumX += m.x;
        sumY += m.y;
        sumZ += m.z;
      }
      const cx = bound.length > 0 ? sumX / bound.length : u.x;
      const cy = bound.length > 0 ? sumY / bound.length : u.y;
      const cz = bound.length > 0 ? sumZ / bound.length : u.z;
      for (const m of bound) {
        const dxC = cx - m.x;
        const dzC = cz - m.z;
        const distC = Math.hypot(dxC, dzC);
        if (!m.boss && distC > 0.6) {
          stepMobToward(realm, m, cx, cz, Math.max(0, distC - 0.5));
          m.vx = (dxC / distC) * 9;
          m.vz = (dzC / distC) * 9;
          m.vy = Math.max(m.vy, 3.0);
          m.onGround = false;
        }
        hurtSkillMob(sim, realm, owner, m, u.power * 1.45, dxC || 0.1, dzC, 2, true, 'loose', u.kind);
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: owner });
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 12, u.color);
      }
      realm.burst(BURST.puff, cx, cy + 0.4, cz, 22, u.color);
      realm.sound('crit', 0.95, 1.05, cx, cy + 1, cz);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.3]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'sky_breaker') {
      u.timer -= dt;
      if (u.timer > 1e-9) continue;

      if (owner && owner.dim === u.dim && !owner.stats.dead) {
        const landPos = findSafePos(realm, u.x, u.y, u.z, owner.body.hw, owner.body.h);
        if (landPos) {
          owner.body.teleport(landPos[0], landPos[1], landPos[2]);
          owner.fallPeak = landPos[1];
          sendTp(sim, owner, false);
        }
      }
      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - u.x;
        const ry = m.y + m.h * 0.5 - (u.y + 0.5);
        const rz = m.z - u.z;
        if (Math.hypot(rx, ry, rz) > u.dist) continue;
        hurtSkillMob(sim, realm, owner, m, u.power * 2.4, rx || 0.1, rz, 12, true, 'weight', u.kind);
        if (m.active && !m.boss) {
          m.vy = Math.max(m.vy, 7.0);
          m.onGround = false;
        }
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: owner });
      }
      realm.burst(BURST.slamRing, u.x, u.y + 0.35, u.z, u.dist, u.color);
      realm.burst(BURST.puff, u.x, u.y + 1.0, u.z, 30, 0xffffff);
      realm.sound('skill_spear', 1, 0.85, u.x, u.y + 0.8, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.4]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'star_chorus') {
      if (!owner || owner.stats.dead || owner.dim !== u.dim) {
        list.splice(i, 1);
        continue;
      }
      u.x = owner.body.x;
      u.y = owner.body.y + 1.4;
      u.z = owner.body.z;
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= STAR_CHORUS_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - STAR_CHORUS_PULSE_S);
          const target = mobs.nearestHostile(owner.body.x, owner.body.y + 1.0, owner.body.z, u.dist);
          if (target && target.active) {
            const vx = target.x - u.x;
            const vy = target.y + target.h * 0.5 - u.y;
            const vz = target.z - u.z;
            const vl = Math.hypot(vx, vy, vz) || 1;
            if (!realm.proj.full) {
              const star = realm.proj.fire(
                'cairnstar',
                u.x + (vx / vl) * 0.5,
                u.y + (vy / vl) * 0.5,
                u.z + (vz / vl) * 0.5,
                vx / vl,
                vy / vl,
                vz / vl,
                u.power * 0.75,
                owner,
                0,
                32,
                'magic',
                3,
                false,
                0,
                0,
                0,
                0.35,
                { pierce: true },
              );
              if (star) star.hit.add(target.id);
            }
            hurtSkillMob(sim, realm, owner, target, u.power * 0.75, vx || 0.1, vz, 3, false, 'loose', u.kind);
            realm.burst(BURST.puff, target.x, target.y + target.h * 0.5, target.z, 10, u.color);
            realm.sound('crit', 0.7, 1.35, target.x, target.y + 1, target.z);
          }
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'eclipse_domain') {
      // eclipse_domain: 3.5s crimson-violet 9-block moon-cleave field pulsing every 0.5s + +3 Resonance per pulse
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= ECLIPSE_DOMAIN_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - ECLIPSE_DOMAIN_PULSE_S);
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            const d = Math.hypot(m.x - u.x, m.y + m.h * 0.5 - (u.y + 0.8), m.z - u.z);
            if (d > u.dist) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.65, m.x - u.x || 0.1, m.z - u.z, 2, false, 'edge', u.kind);
            if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S, { by: owner });
          }
          if (owner && !owner.stats.dead) {
            const rg = gainResonance(owner.resCharge, 3 * owner.stats.flasks.resGainMul);
            owner.resCharge = rg.next;
            sim.sink.emit({ p: owner.slot }, ['res', owner.resCharge]);
            if (rg.justReady) sim.sink.emit({ p: owner.slot }, ['s', 'ult_ready', 0.9, 1]);
          }
          realm.burst(BURST.puff, u.x, u.y + 0.35, u.z, 24, u.color);
          realm.burst(BURST.puff, u.x, u.y + 0.9, u.z, 18, u.color);
          realm.sound('skill_eclipse', 0.85, 1.0, u.x, u.y + 1, u.z);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'aurora_shroud') {
      if (!owner || owner.stats.dead || owner.dim !== u.dim) {
        list.splice(i, 1);
        continue;
      }
      u.x = owner.body.x;
      u.y = owner.body.y;
      u.z = owner.body.z;
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= AURORA_SHROUD_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - AURORA_SHROUD_PULSE_S);
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            const d = Math.hypot(m.x - u.x, m.y + m.h * 0.5 - (u.y + 0.9), m.z - u.z);
            if (d > u.dist) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.35, m.x - u.x || 0.1, m.z - u.z, 2, false, 'loose', u.kind);
            if (m.active) {
              applyState(realm, m, MS_PIN, 1.2, { by: owner });
              applyState(realm, m, MS_LOOSE, MOB_LOOSE_S, { by: owner });
            }
          }
          realm.burst(BURST.puff, u.x, u.y + 1.0, u.z, 10, u.color);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'volcanic_spire') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      u.pulseAcc += stepDt;
      while (u.pulseAcc >= VOLCANIC_SPIRE_STEP_S - 1e-9 && (u.stage ?? 1) < 3) {
        u.pulseAcc = Math.max(0, u.pulseAcc - VOLCANIC_SPIRE_STEP_S);
        const stg = u.stage ?? 1;
        const distAhead = 3.5 + stg * 4.0;
        eruptVolcanicSpire(
          sim,
          realm,
          owner,
          u.x + u.dx * distAhead,
          u.y,
          u.z + u.dz * distAhead,
          u.power,
          u.color,
        );
        u.stage = stg + 1;
      }
      u.timer -= dt;
      if (u.timer <= 1e-9 || (u.stage ?? 1) >= 3) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'gravity_well') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        for (let j = 0; j < mobs.hi; j++) {
          const m = mobs.list[j];
          if (!m.active || !m.def.hostile || m.boss) continue;
          const vx = u.x - m.x;
          const vy = u.y + 0.8 - (m.y + m.h * 0.5);
          const vz = u.z - m.z;
          const d = Math.hypot(vx, vy, vz);
          if (d > u.dist) continue;
          const hd = Math.hypot(vx, vz);
          if (hd > 0.6) {
            stepMobToward(realm, m, u.x, u.z, Math.min(hd - 0.5, 5.2 * stepDt));
            m.vx = (vx / hd) * 8;
            m.vz = (vz / hd) * 8;
          }
        }
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= GRAVITY_WELL_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - GRAVITY_WELL_PULSE_S);
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            const d = Math.hypot(m.x - u.x, m.y + m.h * 0.5 - (u.y + 0.8), m.z - u.z);
            if (d > u.dist) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.55, u.x - m.x || 0.1, u.z - m.z, 1, false, 'loose', u.kind);
            if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: owner });
          }
          realm.burst(BURST.slamRing, u.x, u.y + 0.3, u.z, u.dist, u.color);
          realm.burst(BURST.puff, u.x, u.y + 0.9, u.z, 16, u.color);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'jade_tempest') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= JADE_TEMPEST_PULSE_S - 1e-9 && (u.stage ?? 0) < 6) {
          u.pulseAcc = Math.max(0, u.pulseAcc - JADE_TEMPEST_PULSE_S);
          const nextStage = (u.stage ?? 0) + 1;
          u.stage = nextStage;
          const distAhead = (u.dist * nextStage) / 6;
          const cx = u.x + u.dx * distAhead;
          const cz = u.z + u.dz * distAhead;
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            if (Math.hypot(m.x - cx, m.z - cz) > 4.2 || Math.abs(m.y + m.h * 0.5 - (u.y + 1.0)) > 5.0) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.55, u.dx, u.dz, 4, false, 'edge', u.kind);
            if (m.active) {
              if (!m.boss) {
                m.vy = Math.max(m.vy, 7.2);
                m.onGround = false;
              }
              applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 1.5, { by: owner });
            }
          }
          realm.burst(BURST.puff, cx, u.y + 1.2, cz, 14, u.color);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'solar_pillar') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      if (stepDt > 0) {
        u.pulseAcc += stepDt;
        while (u.pulseAcc >= SOLAR_PILLAR_PULSE_S - 1e-9) {
          u.pulseAcc = Math.max(0, u.pulseAcc - SOLAR_PILLAR_PULSE_S);
          for (let j = 0; j < mobs.hi; j++) {
            const m = mobs.list[j];
            if (!m.active || !m.def.hostile) continue;
            if (Math.hypot(m.x - u.x, m.z - u.z) > u.dist || Math.abs(m.y + m.h * 0.5 - (u.y + 1.0)) > 8.0) continue;
            hurtSkillMob(sim, realm, owner, m, u.power * 0.55, m.x - u.x || 0.1, m.z - u.z, 2, false, 'fire', u.kind);
            if (m.active) {
              applyState(realm, m, MS_BURN, 5.0, { by: owner, flat: Math.round(u.power * 0.35) });
            }
          }
          realm.burst(BURST.slamRing, u.x, u.y + 0.3, u.z, u.dist, u.color);
          realm.burst(BURST.puff, u.x, u.y + 1.2, u.z, 18, u.color);
        }
      }
      u.timer -= dt;
      if (u.timer <= 1e-9) list.splice(i, 1);
      continue;
    }

    if (u.kind === 'void_rift_cut') {
      u.timer -= dt;
      if (u.timer > 1e-9) continue;
      for (let j = 0; j < mobs.hi; j++) {
        const m = mobs.list[j];
        if (!m.active || !m.def.hostile) continue;
        const rx = m.x - u.x;
        const ry = m.y + m.h * 0.5 - u.y;
        const rz = m.z - u.z;
        if (Math.abs(ry) > 4.5) continue;
        const proj = rx * u.dx + rz * u.dz;
        if (proj < 0 || proj > u.dist) continue;
        const perp = Math.abs(rx * -u.dz + rz * u.dx);
        if (perp > 3.0) continue;
        hurtSkillMob(sim, realm, owner, m, u.power * 2.45, u.dx, u.dz, 9, true, 'edge', u.kind);
        if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 3, { by: owner });
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 14, u.color);
      }
      for (const d of [3, 9, 15]) {
        realm.burst(BURST.puff, u.x + u.dx * d, u.y, u.z + u.dz * d, 18, u.color);
      }
      realm.sound('skill_eclipse', 1.0, 1.1, u.x + u.dx * 9, u.y, u.z + u.dz * 9);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.36]);
      list.splice(i, 1);
      continue;
    }

    if (u.kind === 'comet_barrage') {
      const stepDt = Math.min(dt, Math.max(0, u.timer));
      u.pulseAcc += stepDt;
      while (u.pulseAcc >= COMET_BARRAGE_SALVO_S - 1e-9 && (u.stage ?? 1) < 3) {
        u.pulseAcc = Math.max(0, u.pulseAcc - COMET_BARRAGE_SALVO_S);
        const ox = owner && !owner.stats.dead && owner.dim === u.dim ? owner.body.x : u.x;
        const oy = owner && !owner.stats.dead && owner.dim === u.dim ? owner.body.y + 1.4 : u.y;
        const oz = owner && !owner.stats.dead && owner.dim === u.dim ? owner.body.z : u.z;
        const hLen = Math.hypot(u.dx, u.dz);
        const hx = hLen > 1e-6 ? u.dx / hLen : 0;
        const hz = hLen > 1e-6 ? u.dz / hLen : 1;
        const stg = u.stage ?? 1;
        fireCometSalvo(realm, owner, ox, oy, oz, u.dx, u.dy, u.dz, hx, hz, u.power, u.color, stg);
        u.stage = stg + 1;
      }
      u.timer -= dt;
      if (u.timer <= 1e-9 || (u.stage ?? 1) >= 3) list.splice(i, 1);
      continue;
    }

    // abyssal_crown: 5.0s orbiting obsidian-crimson blades lancing nearby foes every 0.5s & granting +4 Resonance per hit
    if (!owner || owner.stats.dead || owner.dim !== u.dim) {
      list.splice(i, 1);
      continue;
    }
    u.x = owner.body.x;
    u.y = owner.body.y + 1.6;
    u.z = owner.body.z;
    const stepDt = Math.min(dt, Math.max(0, u.timer));
    if (stepDt > 0) {
      u.pulseAcc += stepDt;
      while (u.pulseAcc >= ABYSSAL_CROWN_PULSE_S - 1e-9) {
        u.pulseAcc = Math.max(0, u.pulseAcc - ABYSSAL_CROWN_PULSE_S);
        const target = mobs.nearestHostile(owner.body.x, owner.body.y + 1.0, owner.body.z, u.dist);
        if (target && target.active) {
          const vx = target.x - u.x;
          const vy = target.y + target.h * 0.5 - u.y;
          const vz = target.z - u.z;
          const vl = Math.hypot(vx, vy, vz) || 1;
          if (!realm.proj.full) {
            const blade = realm.proj.fire(
              'moonblade',
              u.x + (vx / vl) * 0.5,
              u.y + (vy / vl) * 0.5,
              u.z + (vz / vl) * 0.5,
              vx / vl,
              vy / vl,
              vz / vl,
              u.power * 0.85,
              owner,
              0,
              34,
              'melee',
              4,
              true,
              0,
              0,
              0,
              0.4,
              { pierce: true },
            );
            if (blade) blade.hit.add(target.id);
          }
          hurtSkillMob(sim, realm, owner, target, u.power * 0.85, vx || 0.1, vz, 3, true, 'edge', u.kind);
          if (target.active) applyState(realm, target, MS_LOOSE, MOB_LOOSE_S, { by: owner });
          const rg = gainResonance(owner.resCharge, 4 * owner.stats.flasks.resGainMul);
          owner.resCharge = rg.next;
          sim.sink.emit({ p: owner.slot }, ['res', owner.resCharge]);
          if (rg.justReady) sim.sink.emit({ p: owner.slot }, ['s', 'ult_ready', 0.9, 1]);
          realm.burst(BURST.puff, target.x, target.y + target.h * 0.5, target.z, 12, u.color);
          realm.sound('slash_finisher', 0.72, 1.3, target.x, target.y + 1, target.z);
        }
      }
    }
    u.timer -= dt;
    if (u.timer <= 1e-9) list.splice(i, 1);
  }
}
