// The movement stream: a client owns its body and says where it is 20 times a second; the host keeps
// the last position it believes and corrects the client when a move could not have happened. The
// stream is also how the host knows a client is alive (stall), and the check lets a body that a
// block has come to overlap walk out of it instead of pulling it back in for ever.
import { BODY_Y_MAX, BODY_Y_MIN, MV_DASH, MV_FLY, MV_GLIDE, MV_HOOK, MV_JUMPED, MV_LAUNCH, MV_PARRY, MV_SLAM, MV_SNEAK, MV_SPRINT, MV_UI, MV_USING, XZ_MAX } from '../net/protocol';
import { decodeMove } from '../net/snapshot';
import { B, T_LIQH, T_LIQUID } from '../data/blocks';
import { item } from '../data/items';
import { mountOf } from '../data/mounts';
import { ZIPLINE_SPEED } from './zipline';
import { JUMP_V } from './body';
import { STEP } from './clock';
import { BURST } from './fx';
import { boxFree, liquidAt, newRayHit, raycast } from './physics';
import { flightAllowed, knockLifts, onDeath, STALL_AFTER, type SimPlayer } from './player';
import { harmIndex } from '../data/harm';
import { bodyFree, freeSpot, maxSpeed, speedCap } from './rules';
import type { Sim } from './sim';
import { sendTp } from './travel';
import { DIVE_SLAM_MIN_HEIGHT, resolveMeteorDiveSlam } from './weaponTech';
import { isInsideWindUpdraft } from '../world/gen/skyIslands';

/** Ticks a base of the rise rule lasts, and the ticks after a blow in which a rise or a knock is allowed for. */
const RISE_TICKS = 60, HURT_TICKS = 60, KNOCK_RISE = 2;
/** How long a body may stay inside a block before the sim moves it (ticks), and how far it may wander inside meanwhile. */
const EMBED_TICKS = 180, EMBED_R = 3;

/** What became of one movement message. `dropped`: not judged (another teleport, loading, dead, arriving, not a move). */
/** The wire index of the kind `fall` (docs/rpg/DESIGN.md 2.2). */
const FALL_K = harmIndex('fall');

export type MoveResult = 'ok' | 'dropped' | 'bad' | 'speed' | 'rise' | 'space';

const ray = newRayHit();

/** One movement message from the client bound to `p` (4.5). The body is moved, or the client is sent back with a `tp`. */
export function handleMove(sim: Sim, p: SimPlayer, buf: DataView | ArrayBuffer): MoveResult {
  const m = decodeMove(buf), tick = sim.tick;
  // 1. any message is a sign of life, whatever becomes of it
  p.lastMoveTick = tick; p.stalled = false;
  if (!m || m.tp !== p.tp || p.loading || p.stats.dead || p.arriving >= 0) return 'dropped';
  p.moveSeq = m.seq;
  const b = p.body, realm = sim.realms[p.dim], st = p.stats;
  const fail = (why: Exclude<MoveResult, 'ok' | 'dropped'>): MoveResult => {
    // the body has not moved: the note that it stands inside a block still holds after the teleport
    const e = p.embedded;
    sendTp(sim, p, false);
    p.embedded = e;
    sim.deps.log('info', `move ${p.name}: ${why} at ${m.x.toFixed(2)} ${m.y.toFixed(2)} ${m.z.toFixed(2)}`);
    return why;
  };
  // 2.
  const { x, y, z } = m;
  if (![x, y, z, m.vx, m.vy, m.vz, m.yaw, m.pitch].every(Number.isFinite) || y < BODY_Y_MIN || y > BODY_Y_MAX || Math.abs(x) > XZ_MAX || Math.abs(z) > XZ_MAX) return fail('bad');
  // 3. speed: the budget earned since the stored position, capped, never cutting what a knock or active mobility artifact added
  const canFly = flightAllowed(p), flying = canFly && (m.flags & MV_FLY) !== 0;
  const dtTicks = Math.max(0, tick - p.moveOkTick), dtSec = dtTicks * STEP;
  const wing = st.wing, dash = st.dash, grapple = st.grapple;
  const gliding = !!wing && !flying && (m.flags & MV_GLIDE) !== 0;
  const dashing = !!dash && !flying && (m.flags & MV_DASH) !== 0;
  const hooking = !!grapple && !flying && (m.flags & MV_HOOK) !== 0;
  // Server-verified dash burst grants its burst distance and i-frames once per cooldown window
  if (dashing && tick >= p.dashCdTick) {
    p.dashCdTick = tick + Math.max(1, Math.round((dash.cd * 0.8) / STEP));
    p.dashIframeTick = tick + Math.max(1, Math.round((dash.iframe + 0.08) / STEP));
    p.speedBudget = Math.max(p.speedBudget, dash.speed * dash.dur + 2.8);
    // Prism-Blink decoy: spawn a shimmering 2.2s crystal decoy at departure point that pulls nearby hostile aggro
    if (dash.decoy) {
      const decoy = realm.mobs.spawn('m_shardling', b.x, b.y + 0.4, b.z);
      if (decoy) {
        decoy.owner = p.id; decoy.minionDmg = 0; decoy.decoyT = 2.2;
        realm.burst(BURST.puff, b.x, b.y + 0.9, b.z, 18, dash.color);
        for (let i = 0; i < realm.mobs.hi; i++) {
          const q = realm.mobs.list[i];
          if (q.active && q.def.hostile && !q.boss && Math.hypot(q.x - b.x, q.z - b.z) <= 14) q.tm = decoy;
        }
      }
    }
  }
  // Server-verified timed melee parry window (`KeyG` / `MV_PARRY`)
  if ((m.flags & MV_PARRY) !== 0 && tick >= p.parryCdTick) {
    const held = p.inv.held(), wpn = held ? item(held.k).weapon : undefined;
    if (!wpn || wpn.style === 'melee') {
      p.parryTick = tick + 23 + st.flasks.parryWindowTicks;
      p.parryCdTick = tick + 66;
    }
  }
  const mount = mountOf(p.mountKey);
  const zipping = tick <= p.zipEndTick;
  const baseMs = maxSpeed(st, canFly) * (mount ? mount.speedMul : 1);
  const ms = zipping ? Math.max(baseMs, ZIPLINE_SPEED * 1.15) : hooking ? Math.max(baseMs, grapple.pullSpeed * 1.15) : dashing && tick <= p.dashIframeTick ? Math.max(baseMs, dash.speed * 1.1) : baseMs;
  const cap = Math.max(speedCap(st, canFly), ms * 1.875);
  if (p.speedBudget < cap) p.speedBudget = Math.min(cap, p.speedBudget + ms * 1.25 * dtSec);
  p.moveOkTick = tick;
  const dist = Math.hypot(x - b.x, z - b.z);
  if (dist > p.speedBudget) return fail('speed');
  const inWater = liquidAt(realm, x, y + 0.4, z) === 1, inLava = liquidAt(realm, x, y + 0.3, z) === 2, liquid = inWater || inLava;
  // a knock lifts the body by less than half a block: a fresh blow gives that much more, and takes no base of its own, so
  // blows kept up (a cactus, a long fight) never let the body climb faster than a second's limit
  // Server-verified launch pad (`updraft_pad`) grants an upward rise arc only when an actual pad is underfoot
  if (!flying && (m.flags & MV_LAUNCH) !== 0) {
    const pad = B.updraft_pad, px0 = Math.floor(b.x), py0 = Math.floor(b.y), pz0 = Math.floor(b.z);
    let nearPad = false;
    for (let dy = -2; dy <= 0 && !nearPad; dy++) {
      for (let dz = -1; dz <= 1 && !nearPad; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (realm.getBlock(px0 + dx, py0 + dy, pz0 + dz) === pad) { nearPad = true; break; }
        }
      }
    }
    if (nearPad) {
      p.launchTick = tick + 45;
      p.wingFuel = wing ? wing.time + 0.4 : 0;
      p.airJumps = 0; p.fallPeak = y;
    }
  }
  const updraft = p.dim === 0
    ? (isInsideWindUpdraft(sim.seed, x, y, z, sim.gen) ?? isInsideWindUpdraft(sim.seed, b.x, b.y, b.z, sim.gen))
    : null;
  const hurt = tick - p.hurtTick <= HURT_TICKS && knockLifts(p);
  const wingClimb = gliding && p.wingFuel > 0 && (y - b.y) <= wing.maxVy * dtSec + 2.2;
  const hookClimb = hooking && (y - b.y) <= grapple.pullSpeed * dtSec + 2.5;
  const padLaunch = tick <= p.launchTick && (y - b.y) <= 18 * dtSec + 2.5;
  const updraftClimb = !!updraft && !flying && (y - b.y) <= (wing ? 12.5 : 8.5) * dtSec + 2.5;
  const skim = !!mount?.skimLiquids && (liquid || liquidAt(realm, x, y - 0.25, z) > 0);
  const free = flying || liquid || skim || zipping || wingClimb || hookClimb || padLaunch || updraftClimb;
  // the move that takes a new base because the old one has run out is held to the old one like any other
  const jumpScale = Math.sqrt(1 + st.d.jump) * (mount ? Math.sqrt(mount.jumpMul) : 1);
  if (!free && y - p.riseY > JUMP_V * jumpScale + 2 + (hurt ? KNOCK_RISE : 0)) return fail('rise');
  const newBase = free || y <= p.riseY || tick - p.riseTick > RISE_TICKS;
  // 4. space, where the host holds the blocks; a move into a chunk it does not hold is taken as it comes
  let freeThere = false;
  if (realm.ready(Math.floor(x), Math.floor(z))) {
    freeThere = bodyFree(realm, x, y, z, b.hw, b.h);
    let ok = freeThere && clearPath(sim, p, x, y, z);
    if (!ok && !p.embedded && !bodyFree(realm, b.x, b.y, b.z, b.hw, b.h)) p.embedded = { x: b.x, y: b.y, z: b.z, t: tick };
    const e = p.embedded;
    // inside a block the client walks out as its own collision lets it: anywhere near where the body was caught
    if (e) ok = Math.hypot(x - e.x, y - e.y, z - e.z) <= EMBED_R;
    if (!ok) return fail('space');
  }
  // 6.
  const wasGrounded = p.grounded;
  b.px = b.x; b.py = b.y; b.pz = b.z;
  b.x = x; b.y = y; b.z = z; b.vx = m.vx; b.vy = m.vy; b.vz = m.vz; b.yaw = m.yaw; b.pitch = m.pitch;
  b.sprinting = (m.flags & MV_SPRINT) !== 0; b.sneaking = (m.flags & MV_SNEAK) !== 0; b.flying = flying;
  b.inUpdraft = !!updraft && !flying && !liquid && !b.sneaking;
  p.gliding = gliding;
  p.usingItem = (m.flags & MV_USING) !== 0; p.uiOpen = (m.flags & MV_UI) !== 0;
  if (p.embedded && freeThere) p.embedded = null;
  const grounded = !boxFree(realm, x - b.hw, y - 0.08, z - b.hw, x + b.hw, y + b.h - 0.08, z + b.hw);
  p.grounded = b.onGround = grounded;
  if (grounded || liquid || hooking) p.wingFuel = wing ? wing.time + 0.4 : 0;
  else if (updraft && wing) p.wingFuel = Math.min(wing.time + 0.4, p.wingFuel + dtSec * (2.2 + wing.time * 0.55));
  else if (gliding && y > b.py - 0.05) p.wingFuel = Math.max(0, p.wingFuel - dtSec * (wing?.hover && b.sneaking ? 0.55 : 1));
  b.inWater = inWater; b.inLava = inLava;
  const hy = y + b.eye, hid = realm.getBlock(Math.floor(x), Math.floor(hy), Math.floor(z));
  b.headInWater = T_LIQUID[hid] === 1 && (hy - Math.floor(hy) < T_LIQH[hid] / 16 || liquidAt(realm, x, hy + 1, z) === 1);
  p.speedBudget -= dist;
  if (newBase) { p.riseY = y; p.riseTick = tick; }
  // 7. the fall, judged as the body judges it: from the highest point since it last stood, a jump in the air starting it again
  if ((m.flags & MV_JUMPED) !== 0 && !wasGrounded && p.airJumps < st.d.extraJump) { p.fallPeak = y; p.airJumps++; }
  if (updraft && !wing && !liquid && !flying && !gliding && !hooking && !p.embedded) {
    if (m.vy >= -2 || y >= b.py) p.fallPeak = y;
    else p.fallPeak = y + (p.fallPeak - y) * Math.exp(-6 * dtSec);
  }
  if (liquid || flying || gliding || hooking || p.embedded || (updraft && !!wing)) { p.fallPeak = y; if (liquid || flying || hooking || updraft) p.airJumps = 0; }
  else if (grounded) {
    const landed = p.fallPeak - y;
    p.fallPeak = y; p.airJumps = 0;
    // Server-validated Meteor Dive-Slam (`MV_SLAM`): requires wings, airborne drop >= 2.2 blocks, and 1.8s cooldown
    if (!wasGrounded && wing && !flying && (m.flags & MV_SLAM) !== 0 && landed >= 2.2 && tick >= p.slamCdTick) {
      p.slamCdTick = tick + Math.round(1.8 / STEP);
      if (landed >= DIVE_SLAM_MIN_HEIGHT) {
        resolveMeteorDiveSlam(sim, p, landed);
      } else {
        const drop = Math.min(24, landed), rad = 4.5 + wing.tier * 0.45;
        const held = p.inv.held(), wpn = held ? item(held.k).weapon : undefined;
        const base = (10 + wing.tier * 5 + (wpn?.style === 'melee' ? wpn.dmg * 0.55 : 3)) * (0.75 + Math.min(18, drop) * 0.045) * st.dmgMult('melee') * st.flasks.airDmgMul;
        const mobs = realm.mobs;
        for (let i = 0; i < mobs.hi; i++) {
          const q = mobs.list[i];
          if (!q.active || !q.def.hostile) continue;
          const qdx = q.x - x, qdz = q.z - z, d = Math.hypot(qdx, q.y - y, qdz);
          if (d > rad) continue;
          const falloff = 1 - (d / rad) * 0.4;
          mobs.hurt(q, base * falloff, qdx || 0.1, qdz, 7, drop >= 10, p, null, 'weight');
          if (q.active && !q.boss) { q.vy = Math.max(q.vy, 5.8); q.onGround = false; }
        }
        realm.burst(BURST.puff, x, y + 0.35, z, 24, wing.color);
        realm.sound('slam', 0.9, 0.9 + wing.tier * 0.05, x, y, z);
        sim.sink.emit({ p: p.slot }, ['k', 0.42]);
      }
    }
    if (!wasGrounded && landed > 3.6 && !st.d.noFall && !mount?.noFallDmg && !zipping && !p.modes.creative) {
      st.hurtT = 0;
      const took = st.damage((landed - 3) * 5.5, sim.rnd, true);
      if (took > 0) {
        p.hurtTick = tick;
        sim.sink.send(p.slot, { t: 'hurt', dmg: took, fx: x, fz: z, knock: 0, cause: 'fall', k: FALL_K });
        if (st.dead) onDeath(sim, p, 'fall');
      }
    }
  } else if (y > p.fallPeak) p.fallPeak = y;
  // Mount trample: sprinting on a ridden mount bowls over nearby small non-boss hostiles
  if (mount && mount.trampleDmg > 0 && (m.flags & MV_SPRINT) !== 0 && dist > 0.2) {
    const mobs = realm.mobs;
    for (let i = 0; i < mobs.hi; i++) {
      const q = mobs.list[i];
      if (!q.active || !q.def.hostile || q.boss || q.hurt > 0) continue;
      const qx = q.x - x, qz = q.z - z;
      if (Math.hypot(qx, q.y - y, qz) <= 1.65) {
        mobs.hurt(q, mount.trampleDmg, qx || 0.1, qz, 7.5, false, p, null, 'weight');
        realm.burst(BURST.puff, q.x, q.y + 0.5, q.z, 8, mount.wakeColor);
      }
    }
  }
  // 8.
  if (grounded && !p.embedded) { p.safe[0] = x; p.safe[1] = y; p.safe[2] = z; }
  return 'ok';
}

/** No solid block between the centre of the stored body and the centre of the body at (x, y, z). */
function clearPath(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  const b = p.body, c = b.h / 2, dx = x - b.x, dy = y - b.y, dz = z - b.z, len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  raycast(sim.realms[p.dim], b.x, b.y + c, b.z, dx / len, dy / len, dz / len, len, ray, false, true);
  return !ray.hit;
}

/** The stall rule (7.9), for the step to run on every player: online, loaded, not local, and silent for STALL_AFTER ticks. */
export function checkStall(sim: Sim, p: SimPlayer): boolean {
  p.stalled = p.online && !p.loading && !p.local && sim.tick - p.lastMoveTick >= STALL_AFTER;
  return p.stalled;
}

/** The embedded timeout (4.5 step 4), for the step to run on every active player: a body still inside a block 3 s after it
 *  was found there is moved to the nearest free spot. A block that has gone in the meantime just ends the note. */
export function tickEmbedded(sim: Sim, p: SimPlayer): void {
  const e = p.embedded;
  if (!e || sim.tick - e.t < EMBED_TICKS) return;
  const b = p.body, realm = sim.realms[p.dim];
  if (bodyFree(realm, b.x, b.y, b.z, b.hw, b.h)) { p.embedded = null; return; }
  const q = freeSpot(realm, b.x, b.y, b.z, b.hw, b.h);
  b.teleport(q[0], q[1], q[2]);
  sendTp(sim, p, false);
}

/** The position check before a player turns active (4.5, "putting a body somewhere"): with its chunk ready, a body without
 *  room is moved to `freeSpot`. True when it was moved; the caller's activation `tp` then carries the new place. */
export function checkPosition(sim: Sim, p: SimPlayer): boolean {
  const b = p.body, realm = sim.realms[p.dim];
  if (!realm.ready(Math.floor(b.x), Math.floor(b.z)) || bodyFree(realm, b.x, b.y, b.z, b.hw, b.h)) return false;
  const q = freeSpot(realm, b.x, b.y, b.z, b.hw, b.h);
  b.teleport(q[0], q[1], q[2]);
  return true;
}

/** Overworld Sky-Island Wind-Shrine thermal updraft tick: smoothly replenishes wing stamina & Arm (mana)
 *  while an active player glides or floats inside an active updraft column (dim === 0, gen >= 3). */
export function tickUpdraft(sim: Sim, p: SimPlayer, dt: number): void {
  const st = p.stats, b = p.body;
  if (p.dim !== 0 || st.dead || b.flying || b.sneaking) return;
  if (!isInsideWindUpdraft(sim.seed, b.x, b.y, b.z, sim.gen)) return;
  if (st.wing) {
    const refill = (2.2 + st.wing.time * 0.55) * dt;
    p.wingFuel = Math.min(st.wing.time + 0.4, p.wingFuel + refill);
    b.wingFuel = Math.min(st.wing.time, b.wingFuel + refill);
  }
  st.mana = Math.min(st.maxMana, st.mana + 6.0 * dt);
}
