// WuWa Liberation-style weapon resonance ultimates (`KeyR`): pure deterministic activation and multi-beat pulse ticker.
import { type Style, item } from '../data/items';
import { MS_LOOSE } from '../data/states';
import { BURST, BURST_R, type Fx } from './fx';
import type { Mob } from './mobs';
import { newRayHit, raycast } from './physics';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import { bodyFree } from './rules';
import type { Sim } from './sim';
import { MOB_LOOSE_S, apply as applyState } from './states';
import { sendTp } from './travel';

export type UltKind = 'judgment' | 'starfall' | 'singularity' | 'stampede';

export const ULT_MAX = 100;
/** 0.9s invulnerability during ultimate activation at 60 TPS. */
export const ULT_IFRAME_TICKS = 54;

export interface PendingUlt {
  dim: number;
  ownerId: string;
  ownerSlot: number;
  kind: UltKind;
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  dmg: number;
  timer: number;
  pulses: number;
  color: number;
}

type ResPlayer = SimPlayer & { resCharge?: number };

const KIND_IDX: Record<UltKind, number> = {
  judgment: 0,
  starfall: 1,
  singularity: 2,
  stampede: 3,
};

const ULT_COLOR: Record<UltKind, number> = {
  judgment: 0x9be8ff,
  starfall: 0xffd97a,
  singularity: 0xb26bff,
  stampede: 0xffe066,
};

const ULT_SOUND: Record<UltKind, string> = {
  judgment: 'ult_judgment',
  starfall: 'ult_starfall',
  singularity: 'ult_singularity',
  stampede: 'ult_stampede',
};

const PULSE_INTERVAL: Record<UltKind, number> = {
  judgment: 0.42,
  starfall: 0.18,
  singularity: 0.22,
  stampede: 0.25,
};

const COMMAND_WHIPS = new Set(['thorn_lash', 'prism_lash', 'sovereign_lash']);
const ray = newRayHit();

/** Map held weapon style and item key to its Liberation Resonance Ultimate. */
export function ultKindFor(weaponStyle: string | undefined, itemKey: string | undefined): UltKind {
  if (weaponStyle === 'ranged') return 'starfall';
  if (weaponStyle === 'magic') return 'singularity';
  if (weaponStyle === 'summon') return 'stampede';
  if (itemKey && COMMAND_WHIPS.has(itemKey)) return 'stampede';
  return 'judgment';
}

/** Add resonance charge clamped to `0..ULT_MAX`; signals `justReady` only on the crossing `< ULT_MAX -> >= ULT_MAX`. */
export function gainResonance(cur: number, amount: number): { next: number; justReady: boolean } {
  const prev = Math.max(0, Math.min(ULT_MAX, cur));
  const next = Math.max(0, Math.min(ULT_MAX, prev + amount));
  return { next, justReady: prev < ULT_MAX && next >= ULT_MAX };
}

/** Normalize a look direction, falling back to the player's yaw/pitch when zero-length. */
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

/** Pick target anchor 8-14 blocks ahead along look ray, snapping to the best hostile in front of the caster. */
function targetPoint(realm: Realm, p: SimPlayer, nx: number, ny: number, nz: number): [number, number, number] {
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
    if (dist < 1.5 || dist > 20) continue;
    const dot = (mx * nx + my * ny + mz * nz) / dist;
    if (dot < 0.55) continue;
    const perp = dist * Math.sqrt(Math.max(0, 1 - dot * dot));
    const score = perp * 2 + Math.abs(dist - 10) * 0.35;
    if (score < bestScore) { bestScore = score; best = m; }
  }
  if (best) return [best.x, best.y, best.z];
  raycast(realm, ox, oy, oz, nx, ny, nz, 14, ray, false, true);
  if (ray.hit) {
    const hitDist = Math.hypot(ray.x - ox, ray.y - oy, ray.z - oz);
    if (hitDist >= 3) return [ray.x, Math.max(1, ray.y), ray.z];
  }
  const dist = 10;
  return [b.x + nx * dist, Math.max(1, b.y + Math.max(-4, Math.min(6, ny * dist))), b.z + nz * dist];
}

/** Distance from point (px, pz) to segment AB in XZ, returning squared perpendicular distance if within segment [tMin, tMax]. */
function inCorridor(
  mx: number, my: number, mz: number,
  cx: number, cy: number, cz: number,
  dx: number, dz: number,
  halfLen: number, halfWidth: number, halfH: number,
): boolean {
  if (Math.abs(my - cy) > halfH) return false;
  const rx = mx - cx, rz = mz - cz;
  const along = rx * dx + rz * dz;
  if (along < -halfLen || along > halfLen) return false;
  const px = rx - dx * along, pz = rz - dz * along;
  return px * px + pz * pz <= halfWidth * halfWidth;
}

/** Cast the player's Weapon Resonance Ultimate. Returns a `PendingUlt` for delayed pulses, or `null` if unavailable. */
export function castUltimate(sim: Sim, p: SimPlayer, dirX: number, dirY: number, dirZ: number): PendingUlt | null {
  const st = p.stats;
  const rp = p as ResPlayer;
  if (st.dead) return null;
  if (!p.modes.creative && (rp.resCharge ?? 0) < ULT_MAX) return null;

  const realm = sim.realms[p.dim];
  const b = p.body;
  const it = p.inv.held();
  const wpn = it ? item(it.k).weapon : undefined;
  const kind = ultKindFor(wpn?.style, it?.k);
  const style: Style = wpn?.style ?? (kind === 'starfall' ? 'ranged' : kind === 'singularity' ? 'magic' : kind === 'stampede' ? 'summon' : 'melee');
  const baseDmg = Math.max(24, (wpn?.dmg ?? 16) * st.dmgMult(style));
  const color = ULT_COLOR[kind];

  rp.resCharge = 0;
  p.statsDirty = true;
  p.swingSeq++;
  p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + ULT_IFRAME_TICKS);

  const [nx, ny, nz, hx, hz] = normLook(p, dirX, dirY, dirZ);
  let [tx, ty, tz] = targetPoint(realm, p, nx, ny, nz);

  // Judgment computes its corridor from actual forward dash so FX and delayed detonation align with the slash path.
  let pending: PendingUlt;

  if (kind === 'judgment') {
    const sx = b.x, sy = b.y, sz = b.z;
    let fx = sx, fy = sy, fz = sz;
    const steps = 14;
    const maxDash = 7;
    for (let s = 1; s <= steps; s++) {
      const dist = (maxDash * s) / steps;
      const candX = sx + hx * dist;
      const candZ = sz + hz * dist;
      if (bodyFree(realm, candX, sy, candZ, b.hw, b.h)) {
        fx = candX; fy = sy; fz = candZ;
      } else if (bodyFree(realm, candX, sy + 1, candZ, b.hw, b.h)) {
        fx = candX; fy = sy + 1; fz = candZ;
      } else {
        break;
      }
    }
    const dashed = Math.hypot(fx - sx, fz - sz);
    if (dashed > 0.05) {
      b.teleport(fx, fy, fz);
      p.fallPeak = fy;
      sendTp(sim, p, false);
    }
    const reach = Math.max(dashed, 4.5);
    const ex = sx + hx * reach, ez = sz + hz * reach;
    const mx = (sx + ex) * 0.5, my = (sy + fy) * 0.5, mz = (sz + ez) * 0.5;
    tx = mx; ty = my; tz = mz;

    const mobs = realm.mobs;
    const halfLen = reach * 0.5 + 1.25;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, mx, my + 0.9, mz, hx, hz, halfLen, 2.8, 3.5)) continue;
      mobs.hurt(m, baseDmg * 2.2, hx, hz, 6, false, p, null, 'edge');
      if (m.active) applyState(realm, m, MS_LOOSE, MOB_LOOSE_S * 2, { by: p });
    }
    realm.burst(BURST.puff, sx, sy + 0.9, sz, 16, color);
    realm.burst(BURST.puff, fx, fy + 0.9, fz, 20, color);

    pending = {
      dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind,
      x: mx, y: my, z: mz, dx: hx, dz: hz,
      dmg: baseDmg, timer: PULSE_INTERVAL.judgment, pulses: 1, color,
    };
  } else if (kind === 'starfall') {
    realm.burst(BURST.puff, tx, ty + 0.6, tz, 18, color);
    realm.burst(BURST.puff, tx, ty + 14, tz, 20, color);
    pending = {
      dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind,
      x: tx, y: ty, z: tz, dx: hx, dz: hz,
      dmg: baseDmg, timer: PULSE_INTERVAL.starfall, pulses: 6, color,
    };
  } else if (kind === 'singularity') {
    realm.burst(BURST.puff, tx, ty + 1.5, tz, 24, color);
    pending = {
      dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind,
      x: tx, y: ty, z: tz, dx: hx, dz: hz,
      dmg: baseDmg, timer: PULSE_INTERVAL.singularity, pulses: 4, color,
    };
  } else {
    // Sovereign Pack Stampede
    st.heal(Math.round(st.maxHp * 0.3));
    st.mana = Math.min(st.maxMana, st.mana + st.maxMana * 0.35);
    p.statsDirty = true;
    realm.burst(BURST.puff, b.x, b.y + 1, b.z, 22, color);

    const mobs = realm.mobs;
    for (let i = 0; i < mobs.hi; i++) {
      const q = mobs.list[i];
      if (!q.active || q.def.ai !== 'minion' || q.owner !== p.id) continue;
      realm.burst(BURST.puff, q.x, q.y + 0.5, q.z, 14, color);
      const foe = mobs.nearestHostile(q.x, q.y, q.z, 28) ?? mobs.nearestHostile(b.x, b.y, b.z, 28);
      if (foe) {
        const ddx = foe.x - q.x, ddy = foe.y + foe.h * 0.5 - (q.y + 0.3), ddz = foe.z - q.z;
        const dl = Math.hypot(ddx, ddy, ddz) || 1;
        q.vx = (ddx / dl) * 16;
        q.vy = (ddy / dl) * 16;
        q.vz = (ddz / dl) * 16;
        q.target = foe;
      } else {
        q.vx = hx * 16;
        q.vy = 2;
        q.vz = hz * 16;
      }
    }
    tx = b.x; ty = b.y; tz = b.z;
    pending = {
      dim: p.dim, ownerId: p.id, ownerSlot: p.slot, kind,
      x: b.x, y: b.y, z: b.z, dx: hx, dz: hz,
      dmg: baseDmg, timer: PULSE_INTERVAL.stampede, pulses: 4, color,
    };
  }

  sim.sink.emit(
    { dim: p.dim, x: tx, y: ty, z: tz, r: BURST_R },
    ['ult', KIND_IDX[kind], tx, ty, tz, hx, hz, color, p.slot] as unknown as Fx,
  );
  sim.sink.emit({ p: p.slot }, ['res', 0]);
  sim.sink.emit({ p: p.slot }, ['k', 0.42]);
  realm.sound(ULT_SOUND[kind], 1, 1, b.x, b.y + 1, b.z);

  return pending;
}

/** Execute one scheduled pulse of an active ultimate. */
function runPulse(sim: Sim, realm: Realm, u: PendingUlt, owner: SimPlayer | null): void {
  const mobs = realm.mobs;

  if (u.kind === 'judgment') {
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      if (!inCorridor(m.x, m.y + m.h * 0.5, m.z, u.x, u.y + 0.9, u.z, u.dx, u.dz, 5.0, 3.2, 4.0)) continue;
      mobs.hurt(m, u.dmg * 3.8, u.dx, u.dz, 8, true, owner, null, 'edge');
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.6, m.z, 14, u.color);
    }
    realm.burst(BURST.slamRing, u.x, u.y + 0.4, u.z, 5, u.color);
    realm.burst(BURST.puff, u.x - u.dx * 3, u.y + 0.9, u.z - u.dz * 3, 16, u.color);
    realm.burst(BURST.puff, u.x + u.dx * 3, u.y + 0.9, u.z + u.dz * 3, 16, u.color);
    realm.sound('slash_finisher', 1, 0.95, u.x, u.y + 0.8, u.z);
    if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.34]);
    return;
  }

  if (u.kind === 'starfall') {
    const skyY = u.y + 14;
    for (let k = 0; k < 3; k++) {
      const ang = sim.rnd() * Math.PI * 2;
      const rad = Math.sqrt(sim.rnd()) * 4.5;
      const px = u.x + Math.cos(ang) * rad;
      const pz = u.z + Math.sin(ang) * rad;
      const projKey = k === 1 ? 'cairnstar' : 'prismray';
      realm.proj.fire(
        projKey, px, skyY, pz, 0, -1, 0,
        u.dmg * 1.15, owner, 0, 32, 'ranged', 3, k === 1, 0, 0, 0, 1,
        { pierce: true },
      );
    }
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const d = Math.hypot(m.x - u.x, m.y - u.y, m.z - u.z);
      if (d > 5.5) continue;
      mobs.hurt(m, u.dmg * 0.65, m.x - u.x || 0.1, m.z - u.z, 2, false, owner, null, 'edge');
    }
    realm.burst(BURST.puff, u.x, u.y + 0.6, u.z, 14, u.color);
    realm.sound('magic', 0.65, 1.35, u.x, u.y + 1, u.z);
    return;
  }

  if (u.kind === 'singularity') {
    const cy = u.y + 1.5;
    if (u.pulses > 1) {
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const vx = u.x - m.x, vy = cy - (m.y + m.h * 0.5), vz = u.z - m.z;
        const d = Math.hypot(vx, vy, vz);
        if (d > 10) continue;
        const inv = d > 0.05 ? 1 / d : 0;
        const pull = m.boss ? 5.5 : 13.5;
        m.vx = vx * inv * pull;
        m.vz = vz * inv * pull;
        m.vy = Math.max(m.vy, vy * inv * 6 + 2.2);
        m.onGround = false;
        if (!m.boss && d > 0.9) {
          const step = Math.min(d - 0.8, 2.2);
          const nx = m.x + vx * inv * step;
          const nz = m.z + vz * inv * step;
          if (bodyFree(realm, nx, m.y, nz, m.hw, m.h)) { m.x = nx; m.z = nz; }
        }
        mobs.hurt(m, u.dmg * 0.9, vx * inv, vz * inv, 0, false, owner, null, 'loose');
      }
      realm.burst(BURST.puff, u.x, cy, u.z, 20, u.color);
      realm.sound('magic', 0.75, 0.72, u.x, cy, u.z);
    } else {
      // Final Supernova Shockwave
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || !m.def.hostile) continue;
        const ox = m.x - u.x, oy = m.y + m.h * 0.5 - cy, oz = m.z - u.z;
        if (Math.hypot(ox, oy, oz) > 10) continue;
        mobs.hurt(m, u.dmg * 4.2, ox || 0.1, oz, 11, true, owner, null, 'loose');
        if (m.active && !m.boss) { m.vy = Math.max(m.vy, 6.5); m.onGround = false; }
      }
      if (owner && !owner.stats.dead) {
        owner.stats.mana = Math.min(owner.stats.maxMana, owner.stats.mana + owner.stats.maxMana * 0.25);
        owner.statsDirty = true;
      }
      realm.burst(BURST.slamRing, u.x, u.y + 0.5, u.z, 10, u.color);
      realm.burst(BURST.puff, u.x, cy, u.z, 28, 0xffffff);
      realm.sound('slam', 1, 0.7, u.x, u.y + 0.5, u.z);
      if (owner && owner.dim === u.dim) sim.sink.emit({ p: u.ownerSlot }, ['k', 0.45]);
    }
    return;
  }

  // Stampede: rapid homing astral blade pulses from the caster
  const ox = owner && owner.dim === u.dim ? owner.body.x : u.x;
  const oy = owner && owner.dim === u.dim ? owner.body.y + 1.1 : u.y + 1.1;
  const oz = owner && owner.dim === u.dim ? owner.body.z : u.z;
  const foe = mobs.nearestHostile(ox, oy, oz, 26);
  let adx = u.dx, ady = 0.05, adz = u.dz;
  if (foe) {
    adx = foe.x - ox;
    ady = foe.y + foe.h * 0.5 - oy;
    adz = foe.z - oz;
  }
  const baseYaw = Math.atan2(adx, adz);
  const hLen = Math.hypot(adx, adz) || 1;
  const pitch = Math.atan2(ady, hLen);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (let k = -1; k <= 1; k += 2) {
    const ay = baseYaw + k * 0.22;
    const vx = Math.sin(ay) * cp, vz = Math.cos(ay) * cp;
    realm.proj.fire(
      'moonblade', ox + vx * 0.6, oy, oz + vz * 0.6, vx, sp, vz,
      u.dmg * 1.1, owner, 0, 24, 'summon', 3, false, 0, 0, 0, 1,
      { homing: 9 },
    );
  }
  realm.burst(BURST.puff, ox, oy, oz, 10, u.color);
  realm.sound('whip', 0.7, 1.25, ox, oy, oz);
}

/** Pure deterministic ticker advancing all active `PendingUlt` entries and removing completed ones. */
export function tickUltimates(sim: Sim, list: PendingUlt[], dt: number): void {
  if (dt <= 0 || !list.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const u = list[i];
    const realm = sim.realms[u.dim];
    if (!realm) { list.splice(i, 1); continue; }
    const owner = sim.players.get(u.ownerId) ?? null;
    u.timer -= dt;
    while (u.timer <= 1e-9 && u.pulses > 0) {
      runPulse(sim, realm, u, owner);
      u.pulses--;
      if (u.pulses > 0) u.timer += PULSE_INTERVAL[u.kind];
    }
    if (u.pulses <= 0) list.splice(i, 1);
  }
}
