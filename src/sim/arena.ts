// Diegetic 3D arena-craft proximity auras (`hearth_brazier`, `resonance_pylon`),
// Whetstone Post (`whetstone_post`) edge-dressing, Householder Ward Sentinel Turrets (`ward_turret`),
// and Sand-Country Ash Fire-Traps (`ash_mine`). Pure simulation module.
import { B } from '../data/blocks';
import { S_NOTCH, hNotch } from '../data/standing';
import { MS_BURN } from '../data/states';
import { BURST } from './fx';
import { active, type SimPlayer } from './player';
import { pylonsWire } from './rpgstate';
import { activeSetProc, evalStormcallerZap } from './setBonuses';
import { newRayHit, raycast } from './physics';
import { bodyFree, standSpot } from './rules';
import type { Sim } from './sim';
import { apply as applyState } from './states';
import { startMoonsword } from './moonsword';
import { sendTp } from './travel';

const blinkRay = newRayHit();

/** Horizontal and vertical radius of arena structure auras & turret scans (blocks). */
export const ARENA_R = 11, ARENA_Y_DOWN = 4, ARENA_Y_UP = 5;
/** Ward Sentinel turret engagement range (blocks). */
export const TURRET_R = 18;
/** Ash Fire-Trap detonation blast radius (blocks). */
export const MINE_R = 4.8;
/** Seconds an aura buff lingers after leaving the structure's range. */
const AURA_HOLD = 5;
/** Seconds the Whetstone Post `honed` buff lasts. */
export const HONED_S = 180;

/** Sand-Country standing notch currently held in flags (0..5). */
function sNotch(flags: ReadonlySet<string>): number {
  let n = 0;
  for (let i = 1; i <= S_NOTCH.length; i++) if (flags.has('notch:s.' + i)) n = i;
  return n;
}

/** Once-per-second scan around each active player for Hearth Braziers, Resonance Pylons, and Ward Sentinels. */
export function arenaTick(sim: Sim): void {
  const hearthId = B.hearth_brazier, pylonId = B.resonance_pylon, turretId = B.ward_turret;
  const firedTurrets = new Set<string>();
  const hBonus = hNotch(sim.flags) * 6;
  for (const p of sim.players.values()) {
    if (!active(p) || p.stats.dead) continue;
    const realm = sim.realms[p.dim];
    const bx = Math.floor(p.body.x), by = Math.floor(p.body.y), bz = Math.floor(p.body.z);
    if (!realm.ready(bx, bz)) continue;
    let hasHearth = false, hasPylon = false;
    const y0 = Math.max(1, by - ARENA_Y_DOWN), y1 = by + ARENA_Y_UP;
    for (let dy = y0; dy <= y1; dy++) {
      for (let dz = -ARENA_R; dz <= ARENA_R; dz++) {
        for (let dx = -ARENA_R; dx <= ARENA_R; dx++) {
          const tx = bx + dx, tz = bz + dz;
          const id = realm.getBlock(tx, dy, tz);
          if (id === hearthId) hasHearth = true;
          else if (id === pylonId) hasPylon = true;
          else if (id === turretId) {
            const key = `${p.dim}:${tx},${dy},${tz}`;
            if (!firedTurrets.has(key)) {
              firedTurrets.add(key);
              fireTurret(sim, p, tx, dy, tz, 22 + hBonus);
            }
          }
        }
      }
    }
    let changed = false;
    if (hasHearth) {
      if (!p.stats.buffs.has('hearth')) changed = true;
      p.stats.buffs.set('hearth', AURA_HOLD);
    }
    if (hasPylon) {
      if (!p.stats.buffs.has('resonance')) changed = true;
      p.stats.buffs.set('resonance', AURA_HOLD);
    }
    if (changed) {
      p.stats.recompute(p.inv);
      p.statsDirty = true;
    }
  }
}

/** Fire a Ward Sentinel crystal bolt from `(tx, ty, tz)` at the nearest hostile within TURRET_R blocks. */
function fireTurret(sim: Sim, owner: SimPlayer, tx: number, ty: number, tz: number, dmg: number): void {
  const realm = sim.realms[owner.dim];
  if (realm.proj.full) return;
  const ox = tx + 0.5, oy = ty + 1.15, oz = tz + 0.5;
  const target = realm.mobs.nearestHostile(ox, oy, oz, TURRET_R);
  if (!target) return;
  const dx = target.x - ox, dy = target.y + target.h * 0.5 - oy, dz = target.z - oz;
  const len = Math.hypot(dx, dy, dz) || 1;
  realm.proj.fire('bolt6', ox, oy, oz, dx / len, dy / len, dz / len, dmg, owner, 0, 32, 'magic', 2.5, false, 0, 0, 0.2, 1);
  realm.burst(BURST.puff, ox, oy, oz, 8, 0x6ab8f6);
  realm.sound('magic', 0.65, 1.35, ox, oy, oz);
}

/** Fast check (10x/sec) for hostile creatures stepping onto Sand-Country Ash Fire-Traps (`ash_mine`). */
export function mineTick(sim: Sim): void {
  const mineId = B.ash_mine;
  const sLvl = sNotch(sim.flags);
  const blastDmg = 55 + sLvl * 10;
  const burnFlat = 8 + sLvl * 2;
  for (const realm of sim.realms) {
    if (!realm.players.length) continue;
    const mobs = realm.mobs;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const mx = Math.floor(m.x), my = Math.floor(m.y), mz = Math.floor(m.z);
      if (!realm.ready(mx, mz)) continue;
      let hitY = -1;
      if (realm.getBlock(mx, my, mz) === mineId) hitY = my;
      else if (realm.getBlock(mx, my - 1, mz) === mineId && m.y - my < 0.35) hitY = my - 1;
      if (hitY < 0) continue;
      // Detonate trap: remove block, deal radial fire damage + burning, launch non-bosses
      realm.setBlock(mx, hitY, mz, 0);
      const cx = mx + 0.5, cy = hitY + 0.25, cz = mz + 0.5;
      // Credit the nearest active player in the realm for drops/XP
      let by: SimPlayer | null = null, bd = Infinity;
      for (const q of realm.players) {
        if (!active(q)) continue;
        const d = Math.hypot(q.body.x - cx, q.body.z - cz);
        if (d < bd) { bd = d; by = q; }
      }
      for (let j = 0; j < mobs.hi; j++) {
        const q = mobs.list[j];
        if (!q.active || !q.def.hostile) continue;
        const dx = q.x - cx, dz = q.z - cz, d = Math.hypot(dx, q.y - cy, dz);
        if (d > MINE_R) continue;
        const falloff = 1 - (d / MINE_R) * 0.35;
        mobs.hurt(q, blastDmg * falloff, dx || 0.1, dz, 7.5, false, by, null, 'fire');
        if (q.active) {
          applyState(realm, q, MS_BURN, 4, { by, flat: burnFlat });
          if (!q.boss) { q.vy = Math.max(q.vy, 6.2); q.onGround = false; }
        }
      }
      realm.burst(BURST.puff, cx, cy + 0.3, cz, 26, 0xff7a2a);
      realm.sound('slam', 0.9, 1.15, cx, cy, cz);
    }
  }
}

/** Right-click a Whetstone Post to dress melee and ranged edges for HONED_S seconds. */
export function useWhetstone(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  p.stats.buffs.set('honed', HONED_S);
  p.stats.recompute(p.inv);
  p.statsDirty = true;
  const realm = sim.realms[p.dim];
  realm.burst(BURST.puff, x + 0.5, y + 0.95, z + 0.5, 14, 0xffd27a);
  realm.sound('dig_metal', 0.9, 1.15, x + 0.5, y + 0.8, z + 0.5);
  return true;
}

/** Register a newly placed Waystone Pylon (`town_pylon`) in the world's fast-travel circuit. */
export function pylonPlaced(sim: Sim, dim: number, x: number, y: number, z: number): void {
  const list = (sim.shared.pylons ??= []);
  if (!list.some((q) => q[0] === dim && q[1] === x && q[2] === y && q[3] === z)) {
    list.push([dim, x, y, z]);
    sim.rpgRev++;
    sim.sink.broadcast({ t: 'pylons', l: pylonsWire(sim) });
  }
}

/** Remove a broken Waystone Pylon (`town_pylon`) from the world's fast-travel circuit. */
export function pylonBroken(sim: Sim, dim: number, x: number, y: number, z: number): void {
  const list = sim.shared.pylons;
  if (!list) return;
  const i = list.findIndex((q) => q[0] === dim && q[1] === x && q[2] === y && q[3] === z);
  if (i >= 0) {
    list.splice(i, 1);
    sim.rpgRev++;
    sim.sink.broadcast({ t: 'pylons', l: pylonsWire(sim) });
  }
}

/** Right-click a Waystone Pylon (`town_pylon`) to fast-travel to the next linked pylon in the same realm. */
export function usePylon(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  const realm = sim.realms[p.dim], pylonId = B.town_pylon;
  pylonPlaced(sim, p.dim, x, y, z);
  const all = sim.shared.pylons!;
  // Prune any loaded pylon entries that were removed or replaced
  let pruned = false;
  for (let i = all.length - 1; i >= 0; i--) {
    const [d, px, py, pz] = all[i];
    if (d === p.dim && realm.ready(px, pz) && realm.getBlock(px, py, pz) !== pylonId) {
      all.splice(i, 1);
      pruned = true;
    }
  }
  if (pruned) {
    sim.rpgRev++;
    sim.sink.broadcast({ t: 'pylons', l: pylonsWire(sim) });
  }
  const here = all.filter((q) => q[0] === p.dim);
  if (here.length < 2) {
    realm.burst(BURST.puff, x + 0.5, y + 1.2, z + 0.5, 12, 0x6ce8ff);
    realm.sound('bell', 0.65, 1.35, x + 0.5, y + 1.0, z + 0.5);
    return true;
  }
  const idx = here.findIndex((q) => q[1] === x && q[2] === y && q[3] === z);
  const [, tx, ty, tz] = here[(idx + 1) % here.length];
  realm.burst(BURST.puff, p.body.x, p.body.y + 1.0, p.body.z, 20, 0x6ce8ff);
  const ready = realm.ready(tx, tz);
  const spot = ready ? standSpot(realm, tx, ty + 1, tz) : [tx + 0.5, ty + 1.1, tz + 0.5] as [number, number, number];
  p.body.teleport(spot[0], spot[1], spot[2]);
  sendTp(sim, p, !ready);
  realm.burst(BURST.puff, spot[0], spot[1] + 1.0, spot[2], 24, 0xf4cb3a);
  realm.sound('teleport', 0.9, 1.05, spot[0], spot[1] + 1.0, spot[2]);
  return true;
}

/** Rift-Step Prism (`blink_shard`): instant phase-teleport up to 22 blocks along look ray with brief post-blink i-frames. */
export function useBlink(sim: Sim, p: SimPlayer): boolean {
  if (sim.tick < p.blinkCdTick) return false;
  const b = p.body, realm = sim.realms[p.dim];
  const cp = Math.cos(b.pitch), dx = -Math.sin(b.yaw) * cp, dy = Math.sin(b.pitch), dz = -Math.cos(b.yaw) * cp;
  const ex = b.x, ey = b.y + b.eye, ez = b.z, maxD = 22;
  raycast(realm, ex, ey, ez, dx, dy, dz, maxD, blinkRay, false, true);
  const d = blinkRay.hit ? Math.max(0.5, blinkRay.dist - 0.75) : maxD;
  let tx = ex + dx * d, ty = ey + dy * d - 0.8, tz = ez + dz * d;
  if (!realm.ready(Math.floor(tx), Math.floor(tz))) return false;
  // Nudge vertically up to +-2 blocks to find clean headroom at target
  let ok = bodyFree(realm, tx, ty, tz, b.hw, b.h);
  if (!ok) {
    for (const off of [1, 2, -1, -2]) {
      if (bodyFree(realm, tx, ty + off, tz, b.hw, b.h)) { ty += off; ok = true; break; }
    }
  }
  if (!ok) return false;
  p.blinkCdTick = sim.tick + 192; // 3.2s cooldown
  p.dashIframeTick = Math.max(p.dashIframeTick, sim.tick + 30); // 0.5s post-blink i-frames
  realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 20, 0xf6a0f0);
  b.teleport(tx, ty, tz);
  p.fallPeak = ty;
  sendTp(sim, p, false);
  realm.burst(BURST.puff, tx, ty + 1.0, tz, 24, 0x5ab8ff);
  realm.sound('blink_snap', 0.9, 1.15, tx, ty + 1.0, tz);
  return true;
}

/** Starlight Orbital Halo (`halo_scepter`): orbiting crystal blades shred nearby hostiles every 0.35s. */
export function haloTick(sim: Sim, dt: number): void {
  for (const p of sim.players.values()) {
    // Storm-Caller Hero Set: hovering storm halo passively chain-zaps nearby hostiles every 1.6s
    if (active(p) && !p.stats.dead && sim.tick >= p.setProcCdTick) {
      const sp = activeSetProc(p.stats.sets);
      if (sp?.kind === 'stormcaller_zap') {
        const ev = evalStormcallerZap(p.stats.level);
        const realm = sim.realms[p.dim], mobs = realm.mobs, b = p.body;
        let hits = 0;
        for (let i = 0; i < mobs.hi && hits < ev.jumps; i++) {
          const m = mobs.list[i];
          if (!m.active || !m.def.hostile) continue;
          const dx = m.x - b.x, dz = m.z - b.z;
          if (Math.hypot(dx, m.y + m.h * 0.5 - (b.y + 1.0), dz) > ev.radius) continue;
          mobs.hurt(m, ev.dmg, dx || 0.1, dz, 3, false, p, null, 'loose');
          realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 8, ev.color);
          hits++;
        }
        if (hits > 0) {
          p.setProcCdTick = sim.tick + Math.round(ev.interval * 60);
          realm.sound('magic', 0.65, 1.35, b.x, b.y + 1.2, b.z);
        }
      }
    }
    if (p.haloT <= 0) continue;
    if (!active(p) || p.stats.dead) { p.haloT = 0; continue; }
    p.haloT = Math.max(0, p.haloT - dt);
    p.haloAcc += dt;
    if (p.haloAcc < 0.35) continue;
    p.haloAcc -= 0.35;
    const realm = sim.realms[p.dim], mobs = realm.mobs, b = p.body;
    let struck = false;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, m.y + m.h * 0.5 - (b.y + 1.0), dz);
      if (d > 3.6) continue;
      mobs.hurt(m, p.haloDmg, dx || 0.1, dz, 3.5, false, p, null, 'loose');
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 6, p.haloColor);
      struck = true;
    }
    if (struck) realm.sound('swing', 0.55, 1.5, b.x, b.y + 1.0, b.z);
  }
}

// ---- 3D Relic Display Pedestals (`relic_pedestal`) ----

/** Right-click a Relic Pedestal to mount, swap, or retrieve a floating 3D showcase weapon/wing/trophy. */
export function usePedestal(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  const list = (sim.shared.pedestals ??= []);
  const idx = list.findIndex((q) => q[0] === p.dim && q[1] === x && q[2] === y && q[3] === z);
  const existing = idx >= 0 ? list[idx][4] : '';
  const held = p.inv.held();
  if (!held && !existing) return false;
  let nextKey = '';
  if (held) {
    nextKey = held.k;
    p.inv.consumeHeld();
    if (existing) {
      const rem = p.inv.add({ k: existing, n: 1 });
      if (rem) sim.realms[p.dim].drops.spawn(x + 0.5, y + 1.1, z + 0.5, { k: existing, n: rem });
    }
  } else if (existing) {
    const rem = p.inv.add({ k: existing, n: 1 });
    if (rem) sim.realms[p.dim].drops.spawn(x + 0.5, y + 1.1, z + 0.5, { k: existing, n: rem });
  }
  if (nextKey) {
    if (idx >= 0) list[idx][4] = nextKey;
    else list.push([p.dim, x, y, z, nextKey]);
  } else if (idx >= 0) {
    list.splice(idx, 1);
  }
  const realm = sim.realms[p.dim];
  sim.sink.emit({ dim: p.dim }, ['pd', x, y, z, nextKey]);
  realm.burst(BURST.puff, x + 0.5, y + 1.15, z + 0.5, 14, nextKey ? 0xffe27a : 0xc8d8f0);
  realm.sound('bell', 0.55, nextKey ? 1.45 : 1.1, x + 0.5, y + 1.0, z + 0.5);
  p.invDirty = true;
  return true;
}

/** Breaking a Relic Pedestal spills its mounted showcase relic and clears the client display. */
export function pedestalBroken(sim: Sim, dim: number, x: number, y: number, z: number): void {
  const list = sim.shared.pedestals;
  if (!list) return;
  const idx = list.findIndex((q) => q[0] === dim && q[1] === x && q[2] === y && q[3] === z);
  if (idx < 0) return;
  const [, , , , k] = list[idx];
  list.splice(idx, 1);
  if (k) sim.realms[dim].drops.spawn(x + 0.5, y + 0.9, z + 0.5, { k, n: 1 });
  sim.sink.emit({ dim }, ['pd', x, y, z, '']);
}

// ---- Hardmode Cleft-Moon Obelisk (`seam_beacon`) 3-Wave Sundered-Moon Gauntlet ----

const BREACH_WAVES: readonly (readonly string[])[] = [
  ['mycelid_knight', 'umbral_moth', 'glowmaw', 'mycelid_knight', 'umbral_moth'],
  ['moonspawn', 'lunar_howler', 'aether_wisp', 'moonspawn', 'lunar_howler', 'aether_wisp'],
  ['shardling', 'moonspawn', 'rift_ray', 'lunar_howler', 'shardling', 'moonspawn', 'aether_wisp'],
];
const BREACH_RELICS = ['blink_shard', 'halo_scepter', 'seeker_harp', 'splitter_glaive', 'ember_flail', 'void_harpoon', 'vampire_fang', 'berserk_heart'] as const;

export interface SeamBreach {
  dim: number;
  x: number;
  y: number;
  z: number;
  wave: number;
  mobIds: number[];
  timer: number;
  spawnDelay: number;
  yaw: number;
}

function spawnBreachWave(sim: Sim, br: SeamBreach): void {
  const realm = sim.realms[br.dim], mobs = realm.mobs;
  const pack = BREACH_WAVES[br.wave] ?? BREACH_WAVES[0];
  br.mobIds.length = 0;
  for (let i = 0; i < pack.length; i++) {
    const a = (i / pack.length) * Math.PI * 2 + br.wave * 0.7;
    const r = 9.5 + (i & 1) * 3.5;
    const sx = br.x + 0.5 + Math.cos(a) * r, sz = br.z + 0.5 + Math.sin(a) * r;
    const fy = realm.ready(Math.floor(sx), Math.floor(sz)) ? standSpot(realm, Math.floor(sx), br.y + 1, Math.floor(sz))[1] : br.y + 1;
    const m = mobs.spawn(pack[i], sx, fy + 0.5, sz);
    if (m) {
      br.mobIds.push(m.id);
      realm.burst(BURST.puff, sx, fy + 1.0, sz, 10, 0xff5ce0);
    }
  }
  sim.sink.emit({ dim: br.dim }, ['s', 'horn', 0.9, 0.85 + br.wave * 0.12]);
  realm.burst(BURST.puff, br.x + 0.5, br.y + 1.6, br.z + 0.5, 28, 0xd86aff);
}

/** Right-click a Cleft-Moon Obelisk (`seam_beacon`) to summon Khanda-Candra, the Cleft-Moon Duelist sword boss. */
export function useSeamBeacon(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  if (sim.moonsword) return false;
  const st = startMoonsword(sim, p, x, y, z);
  if (!st) return false;
  sim.moonsword = st;
  return true;
}

/** Advance active Cleft-Moon Obelisk wave gauntlet; spawns escalating waves and showers mythic rewards on clear. */
export function breachTick(sim: Sim, dt: number): void {
  const br = sim.breach;
  if (!br) return;
  const realm = sim.realms[br.dim];
  br.timer -= dt;
  if (br.timer <= 0 || !realm.players.length) {
    sim.breach = null;
    sim.sink.emit({ dim: br.dim }, ['dm', 0, br.x + 0.5, br.y + 1, br.z + 0.5, br.yaw]);
    return;
  }
  if (br.spawnDelay > 0) {
    br.spawnDelay -= dt;
    if (br.spawnDelay <= 0) spawnBreachWave(sim, br);
    return;
  }
  let alive = 0;
  for (const id of br.mobIds) if (realm.mobs.byId(id)) alive++;
  if (alive > 0) return;
  br.wave++;
  if (br.wave < BREACH_WAVES.length) {
    br.spawnDelay = 2.0;
    realm.sound('bell', 0.8, 1.15, br.x + 0.5, br.y + 1.2, br.z + 0.5);
    return;
  }
  // Victory! Dissolve the Sundered Moon Domain and shower Seam Essence + a guaranteed Mythic Deep-Vault Relic!
  sim.breach = null;
  sim.sink.emit({ dim: br.dim }, ['dm', 0, br.x + 0.5, br.y + 1, br.z + 0.5, br.yaw]);
  const cx = br.x + 0.5, cy = br.y + 1.5, cz = br.z + 0.5;
  const ess = 3 + Math.floor(sim.rnd() * 3);
  realm.drops.spawn(cx, cy, cz, { k: 'seam_essence', n: ess });
  const relic = BREACH_RELICS[Math.floor(sim.rnd() * BREACH_RELICS.length)];
  realm.drops.spawn(cx + 0.6, cy + 0.2, cz - 0.4, { k: relic, n: 1 });
  realm.burst(BURST.puff, cx, cy, cz, 48, 0xffe27a);
  sim.sink.emit({ dim: br.dim }, ['s', 'levelup', 1, 1]);
}
