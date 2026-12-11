// Pure deterministic weapon-tech simulation:
// 1. Refractor Prism-Beam Focus (`fireRefractorBeam`): 24-block crystal laser that refracts
//    through up to 4 unique placed `B.resonance_pylon` blocks (+35% damage per bounce, piercing
//    every hostile along every segment).
// 2. Deployable Sentry Totems (`deploySentryTotem`, `tickSentryTotems`): up to 3 floating crystal
//    sentries per player (25s duration, 0.85s fire cooldown, 16-block range) auto-firing crystal bolts.
// 3. Wing Altitude-Scaled Meteor Dive-Slam (`resolveMeteorDiveSlam`): altitude-scaled shockwave
//    radius & damage, `MS_LOOSE` armor-break, non-boss vertical launch, and seismic FX.
import { clamp } from '../core/noise';
import { B } from '../data/blocks';
import { item } from '../data/items';
import { MS_LOOSE } from '../data/states';
import { BURST, BURST_R } from './fx';
import type { Mob } from './mobs';
import { segK } from './mobhit';
import { newRayHit, rayBox, raycast } from './physics';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';
import { apply as applyState } from './states';

// ---- Refractor Prism-Beam Focus constants ----

/** Base reach of a Refractor Prism-Beam segment (blocks). */
export const REFRACTOR_RANGE = 24;
/** Radius around each node/beam within which placed `resonance_pylon` blocks refract the beam. */
export const REFRACTOR_PYLON_RANGE = 18;
/** Maximum unique placed `resonance_pylon` bounces per beam shot. */
export const REFRACTOR_MAX_BOUNCES = 4;
/** Additive damage amplification per pylon bounce (+35% -> 1.00x, 1.35x, 1.70x, 2.05x, 2.40x). */
export const REFRACTOR_BOUNCE_AMP = 0.35;
/** Piercing beam half-width padding around creature hitboxes (blocks). */
const REFRACTOR_BEAM_PAD = 0.85;
/** Default prismatic cyan crystal beam tint. */
export const REFRACTOR_DEFAULT_COLOR = 0x6ce8ff;

export interface BeamSegment {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  bounces: number;
  damage: number;
}

/** Prism-beam FX packet tuple emitted per refracted laser segment. */
export type PrismBeamFx = [
  'pbm',
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface RefractorBeamOpts {
  color?: number;
  maxRange?: number;
  pylonRange?: number;
  maxBounces?: number;
  bounceAmp?: number;
  emitBeam?: (ev: PrismBeamFx) => void;
}

// ---- Deployable Sentry Totem constants ----

/** Maximum simultaneous floating crystal Sentry Totems per player. */
export const SENTRY_MAX_PER_PLAYER = 3;
/** Default Sentry Totem lifetime (seconds). */
export const SENTRY_DURATION_S = 25;
/** Cooldown between crystal bolt shots (seconds). */
export const SENTRY_FIRE_CD_S = 0.85;
/** Hostile/boss acquisition range (blocks). */
export const SENTRY_RANGE = 16;
/** Base crystal bolt damage before summon multiplier. */
export const SENTRY_BASE_DMG = 24;
/** Default crystalline sentry glow tint. */
export const SENTRY_DEFAULT_COLOR = 0x72f0ff;

export interface SentryTotem {
  id: number;
  dim: 0 | 1 | 2;
  ownerId: string;
  ownerSlot: number;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  fireCd: number;
  range: number;
  dmg: number;
  color: number;
  shotsFired: number;
}

export interface DeploySentryOpts {
  dmg?: number;
  color?: number;
  duration?: number;
  fireCd?: number;
  range?: number;
}

// ---- Wing Altitude-Scaled Meteor Dive-Slam constants ----

/** Minimum drop height (blocks) required to trigger an altitude-scaled Meteor Dive-Slam. */
export const DIVE_SLAM_MIN_HEIGHT = 8;
/** Minimum and maximum shockwave radii (blocks). */
export const DIVE_SLAM_MIN_RADIUS = 4.5;
export const DIVE_SLAM_MAX_RADIUS = 12.0;
/** Radius expansion per block above `DIVE_SLAM_MIN_HEIGHT`. */
export const DIVE_SLAM_RADIUS_STEP = 0.24;
/** Armor-break (`MS_LOOSE`) duration in seconds (2.5x standard MOB_LOOSE_S). */
export const DIVE_SLAM_LOOSE_S = 5;

/** Meteor Dive-Slam seismic FX packet tuple. */
export type DiveSlamFx = [
  'dm_dive',
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface DiveSlamOpts {
  baseDmg?: number;
  emitDive?: (ev: DiveSlamFx) => void;
}

export interface DiveSlamResult {
  triggered: boolean;
  dropHeight: number;
  radius: number;
  damage: number;
  hits: number;
  loosened: number;
  launched: number;
}

interface SentryStore {
  nextId: number;
  list: SentryTotem[];
}

interface PylonNode {
  key: string;
  gx: number;
  gy: number;
  gz: number;
  x: number;
  y: number;
  z: number;
}

const sentryStores = new WeakMap<Sim, SentryStore>();
const beamRay = newRayHit();

function getSentryStore(sim: Sim): SentryStore {
  let store = sentryStores.get(sim);
  if (!store) {
    store = { nextId: 1, list: [] };
    sentryStores.set(sim, store);
  }
  return store;
}

/** Normalize a direction vector, falling back to the player's look vector when near-zero. */
function resolveDir(p: SimPlayer, dx: number, dy: number, dz: number): [number, number, number] {
  let len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) {
    const b = p.body;
    const cp = Math.cos(b.pitch);
    dx = -Math.sin(b.yaw) * cp;
    dy = Math.sin(b.pitch);
    dz = -Math.cos(b.yaw) * cp;
    len = Math.hypot(dx, dy, dz) || 1;
  }
  return [dx / len, dy / len, dz / len];
}

/** Shortest Euclidean distance from point `P` to line segment `A -> B`. */
function pointToSegmentDist(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const vz = bz - az;
  const lenSq = vx * vx + vy * vy + vz * vz;
  if (lenSq < 1e-8) return Math.hypot(px - ax, py - ay, pz - az);
  const t = clamp(((px - ax) * vx + (py - ay) * vy + (pz - az) * vz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t), pz - (az + vz * t));
}

/** Collect unique placed `B.resonance_pylon` blocks within `radius` of `(cx, cy, cz)`. */
function scanPylonsAround(
  realm: Realm,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  visited: ReadonlySet<string>,
  out: Map<string, PylonNode>,
): void {
  const pylonId = B.resonance_pylon;
  const rInt = Math.ceil(radius);
  const rSq = radius * radius;
  const bx = Math.floor(cx);
  const by = Math.floor(cy);
  const bz = Math.floor(cz);
  const yMin = Math.max(1, by - rInt);
  const yMax = by + rInt;

  for (let gx = bx - rInt; gx <= bx + rInt; gx++) {
    const dx = gx + 0.5 - cx;
    const dx2 = dx * dx;
    if (dx2 > rSq) continue;
    for (let gz = bz - rInt; gz <= bz + rInt; gz++) {
      const dz = gz + 0.5 - cz;
      const dHoriz2 = dx2 + dz * dz;
      if (dHoriz2 > rSq) continue;
      if (!realm.ready(gx, gz)) continue;
      for (let gy = yMin; gy <= yMax; gy++) {
        const dy = gy + 0.85 - cy;
        if (dHoriz2 + dy * dy > rSq) continue;
        if (realm.getBlock(gx, gy, gz) !== pylonId) continue;
        const key = `${gx},${gy},${gz}`;
        if (visited.has(key) || out.has(key)) continue;
        out.set(key, { key, gx, gy, gz, x: gx + 0.5, y: gy + 0.85, z: gz + 0.5 });
      }
    }
  }
}

function comparePylonCoords(a: PylonNode, b: PylonNode): number {
  return a.gx - b.gx || a.gy - b.gy || a.gz - b.gz;
}

/** Find the first placed `B.resonance_pylon` near the initial 24-block beam. */
function findInitialPylon(
  realm: Realm,
  ox: number,
  oy: number,
  oz: number,
  nx: number,
  ny: number,
  nz: number,
  rawLen: number,
  pylonRange: number,
  maxRange: number,
  visited: ReadonlySet<string>,
): PylonNode | null {
  const candidates = new Map<string, PylonNode>();
  // Scan around beam origin and midpoint so pylons near any part of the initial beam are detected.
  scanPylonsAround(realm, ox, oy, oz, pylonRange, visited, candidates);
  if (rawLen > 4) {
    const mid = Math.min(rawLen * 0.5, 12);
    scanPylonsAround(realm, ox + nx * mid, oy + ny * mid, oz + nz * mid, pylonRange, visited, candidates);
  }

  const ex = ox + nx * rawLen;
  const ey = oy + ny * rawLen;
  const ez = oz + nz * rawLen;

  let best: PylonNode | null = null;
  let bestScore = Infinity;

  for (const node of candidates.values()) {
    const rx = node.x - ox;
    const ry = node.y - oy;
    const rz = node.z - oz;
    const along = rx * nx + ry * ny + rz * nz;
    if (along < -2.5) continue;
    const origDist = Math.hypot(rx, ry, rz);
    const segDist = pointToSegmentDist(node.x, node.y, node.z, ox, oy, oz, ex, ey, ez);
    if (segDist > pylonRange) continue;
    if (origDist > maxRange && segDist > pylonRange * 0.65) continue;
    const score = segDist * 2.15 + origDist * 0.35;
    if (score < bestScore - 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && best && comparePylonCoords(node, best) < 0)) {
      bestScore = score;
      best = node;
    }
  }
  return best;
}

/** Find the nearest unvisited placed `B.resonance_pylon` within `pylonRange` of `(ax, ay, az)`. */
function findNextPylon(
  realm: Realm,
  ax: number,
  ay: number,
  az: number,
  pylonRange: number,
  visited: ReadonlySet<string>,
): PylonNode | null {
  const candidates = new Map<string, PylonNode>();
  scanPylonsAround(realm, ax, ay, az, pylonRange, visited, candidates);

  let best: PylonNode | null = null;
  let bestDist = Infinity;
  for (const node of candidates.values()) {
    const d = Math.hypot(node.x - ax, node.y - ay, node.z - az);
    if (d > pylonRange || d < 0.1) continue;
    if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && best && comparePylonCoords(node, best) < 0)) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/** Select the highest-priority active hostile target within `searchRange` of `(ax, ay, az)`. */
function findPriorityHostile(realm: Realm, ax: number, ay: number, az: number, searchRange: number): Mob | null {
  const mobs = realm.mobs;
  let best: Mob | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    const d = Math.hypot(m.x - ax, m.y + m.h * 0.5 - ay, m.z - az);
    if (d > searchRange) continue;
    if (!best) {
      best = m;
      bestDist = d;
      continue;
    }
    const bossA = m.boss ? 1 : 0;
    const bossB = best.boss ? 1 : 0;
    if (bossA !== bossB) {
      if (bossA > bossB) { best = m; bestDist = d; }
      continue;
    }
    const elderA = m.elder ? 1 : 0;
    const elderB = best.elder ? 1 : 0;
    if (elderA !== elderB) {
      if (elderA > elderB) { best = m; bestDist = d; }
      continue;
    }
    if (Math.abs(m.maxHp - best.maxHp) > 1e-3) {
      if (m.maxHp > best.maxHp) { best = m; bestDist = d; }
      continue;
    }
    if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && m.id < best.id)) {
      best = m;
      bestDist = d;
    }
  }
  return best;
}

/** Test whether a laser segment `A -> B` pierces a hostile mob (including boss head & serpent segments). */
function segmentHitsMob(
  m: Mob,
  ax: number,
  ay: number,
  az: number,
  ux: number,
  uy: number,
  uz: number,
  bx: number,
  by: number,
  bz: number,
  segLen: number,
  pad: number,
): number {
  const tBody = rayBox(
    ax, ay, az, ux, uy, uz,
    m.x - m.hw - pad, m.y - pad, m.z - m.hw - pad,
    m.x + m.hw + pad, m.y + m.h + pad, m.z + m.hw + pad,
    segLen,
  );
  if (tBody >= 0) return tBody;

  // Fallback center distance check for grazing/overlapping starts
  const cy = m.y + m.h * 0.5;
  if (pointToSegmentDist(m.x, cy, m.z, ax, ay, az, bx, by, bz) <= m.hw + pad) {
    return clamp((m.x - ax) * ux + (cy - ay) * uy + (m.z - az) * uz, 0, segLen);
  }

  const hb = m.def.boss ? m.def.boss.head : undefined;
  if (hb) {
    const hx = m.x + Math.sin(m.ry) * hb[0];
    const hz = m.z + Math.cos(m.ry) * hb[0];
    const hr = hb[3] + pad;
    const tHead = rayBox(
      ax, ay, az, ux, uy, uz,
      hx - hr, m.y + hb[1] - pad, hz - hr,
      hx + hr, m.y + hb[2] + pad, hz + hr,
      segLen,
    );
    if (tHead >= 0) return tHead;
  }

  const sg = m.boss ? m.boss.segs : null;
  if (sg) {
    for (let i = 0, n = sg.length / 3; i < n; i++) {
      const o = i * 3;
      if (sg[o] === 0 && sg[o + 1] === 0 && sg[o + 2] === 0) continue;
      const r = m.hw * 0.75 * segK(i, n) + pad;
      const sy = sg[o + 1] + m.h * 0.5;
      const tSeg = rayBox(
        ax, ay, az, ux, uy, uz,
        sg[o] - r, sy - r, sg[o + 2] - r,
        sg[o] + r, sy + r, sg[o + 2] + r,
        segLen,
      );
      if (tSeg >= 0) return tSeg;
    }
  }
  return -1;
}

/** Pierce and damage every active hostile creature intersected by a beam segment. */
function pierceSegment(
  realm: Realm,
  p: SimPlayer,
  seg: BeamSegment,
  color: number,
): number {
  const dx = seg.bx - seg.ax;
  const dy = seg.by - seg.ay;
  const dz = seg.bz - seg.az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return 0;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  const hits: { mob: Mob; t: number }[] = [];
  const mobs = realm.mobs;
  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    const t = segmentHitsMob(m, seg.ax, seg.ay, seg.az, ux, uy, uz, seg.bx, seg.by, seg.bz, len, REFRACTOR_BEAM_PAD);
    if (t >= 0) hits.push({ mob: m, t });
  }
  hits.sort((a, b) => a.t - b.t || a.mob.id - b.mob.id);

  let struck = 0;
  for (const { mob } of hits) {
    if (!mob.active) continue;
    mobs.hurt(mob, seg.damage, ux || 0.1, uz, 3.0, false, p, null, 'loose');
    realm.burst(BURST.puff, mob.x, mob.y + mob.h * 0.55, mob.z, 8 + seg.bounces * 2, color);
    struck++;
  }
  return struck;
}

/**
 * Fire the Era III Refractor Prism-Beam Focus from `(ox, oy, oz)` along `(dx, dy, dz)`.
 * Casts a 24-block crystal laser that scans for placed `B.resonance_pylon` blocks within 18 blocks,
 * refracting through up to 4 unique pylons (+35% damage per bounce: 1.00x -> 1.35x -> 1.70x ->
 * 2.05x -> 2.40x) and piercing every hostile mob along every segment.
 */
export function fireRefractorBeam(
  sim: Sim,
  p: SimPlayer,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  baseDmg: number,
  opts: RefractorBeamOpts = {},
): BeamSegment[] {
  const realm = sim.realms[p.dim];
  const [nx, ny, nz] = resolveDir(p, dx, dy, dz);
  const maxRange = opts.maxRange ?? REFRACTOR_RANGE;
  const pylonRange = opts.pylonRange ?? REFRACTOR_PYLON_RANGE;
  const maxBounces = Math.max(0, Math.floor(opts.maxBounces ?? REFRACTOR_MAX_BOUNCES));
  const bounceAmp = opts.bounceAmp ?? REFRACTOR_BOUNCE_AMP;
  const color = opts.color ?? REFRACTOR_DEFAULT_COLOR;

  raycast(realm, ox, oy, oz, nx, ny, nz, maxRange, beamRay, false, true);
  const rawLen = beamRay.hit ? beamRay.dist : maxRange;
  const rawEndX = ox + nx * rawLen;
  const rawEndY = oy + ny * rawLen;
  const rawEndZ = oz + nz * rawLen;

  const visited = new Set<string>();
  const segments: BeamSegment[] = [];

  // Check for direct pylon strike first, otherwise scan near the initial beam path.
  let nextPylon: PylonNode | null = null;
  if (maxBounces > 0) {
    if (beamRay.hit && realm.getBlock(beamRay.x, beamRay.y, beamRay.z) === B.resonance_pylon) {
      const key = `${beamRay.x},${beamRay.y},${beamRay.z}`;
      nextPylon = {
        key,
        gx: beamRay.x,
        gy: beamRay.y,
        gz: beamRay.z,
        x: beamRay.x + 0.5,
        y: beamRay.y + 0.85,
        z: beamRay.z + 0.5,
      };
    } else {
      nextPylon = findInitialPylon(realm, ox, oy, oz, nx, ny, nz, rawLen, pylonRange, maxRange, visited);
    }
  }

  let ax = ox;
  let ay = oy;
  let az = oz;
  let curDx = nx;
  let curDy = ny;
  let curDz = nz;
  let bounces = 0;

  while (nextPylon && bounces < maxBounces) {
    visited.add(nextPylon.key);
    const segDmg = baseDmg * (1 + bounces * bounceAmp);
    const seg: BeamSegment = {
      ax,
      ay,
      az,
      bx: nextPylon.x,
      by: nextPylon.y,
      bz: nextPylon.z,
      bounces,
      damage: segDmg,
    };
    segments.push(seg);
    pierceSegment(realm, p, seg, color);

    const sx = seg.bx - seg.ax;
    const sy = seg.by - seg.ay;
    const sz = seg.bz - seg.az;
    const sLen = Math.hypot(sx, sy, sz);
    if (sLen > 1e-4) {
      curDx = sx / sLen;
      curDy = sy / sLen;
      curDz = sz / sLen;
    }

    // Resonant crystal vertex chime & flash at each refracting pylon
    realm.burst(BURST.puff, nextPylon.x, nextPylon.y + 0.15, nextPylon.z, 12 + bounces * 3, color);
    realm.sound('bell', 0.72, 1.2 + bounces * 0.14, nextPylon.x, nextPylon.y, nextPylon.z);

    ax = nextPylon.x;
    ay = nextPylon.y;
    az = nextPylon.z;
    bounces++;

    nextPylon = bounces < maxBounces
      ? findNextPylon(realm, ax, ay, az, pylonRange, visited)
      : null;
  }

  // Terminal segment: either the unobstructed initial beam (0 bounces) or the amplified exit beam
  // refracted out of the final pylon toward the highest-priority hostile target (or outgoing ray).
  let endX = rawEndX;
  let endY = rawEndY;
  let endZ = rawEndZ;

  if (bounces > 0) {
    const target =
      findPriorityHostile(realm, ax, ay, az, pylonRange)
      ?? (maxRange > pylonRange ? findPriorityHostile(realm, ax, ay, az, maxRange) : null);
    if (target) {
      const tx = target.x - ax;
      const ty = target.y + target.h * 0.5 - ay;
      const tz = target.z - az;
      const dist = Math.hypot(tx, ty, tz) || 1;
      const ux = tx / dist;
      const uy = ty / dist;
      const uz = tz / dist;
      const reach = Math.min(maxRange, Math.max(dist + 1.5, dist + target.hw));
      raycast(realm, ax, ay, az, ux, uy, uz, reach, beamRay, false, true);
      const finalLen = beamRay.hit ? Math.max(dist, beamRay.dist) : reach;
      endX = ax + ux * finalLen;
      endY = ay + uy * finalLen;
      endZ = az + uz * finalLen;
    } else {
      raycast(realm, ax, ay, az, curDx, curDy, curDz, maxRange, beamRay, false, true);
      const finalLen = beamRay.hit ? beamRay.dist : maxRange;
      endX = ax + curDx * finalLen;
      endY = ay + curDy * finalLen;
      endZ = az + curDz * finalLen;
    }
  }

  const termSeg: BeamSegment = {
    ax,
    ay,
    az,
    bx: endX,
    by: endY,
    bz: endZ,
    bounces,
    damage: baseDmg * (1 + bounces * bounceAmp),
  };
  segments.push(termSeg);
  pierceSegment(realm, p, termSeg, color);

  // Emit ['pbm', ax, ay, az, bx, by, bz, color, bounces] FX packets + audio/particle feedback
  for (const seg of segments) {
    const ev: PrismBeamFx = ['pbm', seg.ax, seg.ay, seg.az, seg.bx, seg.by, seg.bz, color, seg.bounces];
    const mx = (seg.ax + seg.bx) * 0.5;
    const my = (seg.ay + seg.by) * 0.5;
    const mz = (seg.az + seg.bz) * 0.5;
    sim.sink.emit({ dim: p.dim, x: mx, y: my, z: mz, r: BURST_R }, ev);
    opts.emitBeam?.(ev);
  }
  realm.burst(BURST.puff, termSeg.bx, termSeg.by, termSeg.bz, 14 + bounces * 4, color);
  realm.sound('magic', 0.88, 1.05 + bounces * 0.12, ox, oy, oz);

  return segments;
}

// ============================================================================
// 2. Deployable Floating Crystal Sentry Totems
// ============================================================================

/** Read-only snapshot of active Sentry Totems owned by `ownerId`. */
export function getPlayerSentries(sim: Sim, ownerId: string): readonly SentryTotem[] {
  const store = sentryStores.get(sim);
  if (!store) return [];
  return store.list.filter((s) => s.ownerId === ownerId);
}

/** Read-only snapshot of all active Sentry Totems in a realm dimension. */
export function getRealmSentries(sim: Sim, dim: number): readonly SentryTotem[] {
  const store = sentryStores.get(sim);
  if (!store) return [];
  return store.list.filter((s) => s.dim === dim);
}

/**
 * Plant a floating crystalline Sentry Totem at `(x, y, z)`.
 * Caps at `SENTRY_MAX_PER_PLAYER` (3) per player, replacing the oldest sentry when exceeded.
 */
export function deploySentryTotem(
  sim: Sim,
  p: SimPlayer,
  x: number,
  y: number,
  z: number,
  opts: DeploySentryOpts = {},
): SentryTotem {
  const store = getSentryStore(sim);
  const realm = sim.realms[p.dim];
  const duration = opts.duration ?? SENTRY_DURATION_S;
  const range = opts.range ?? SENTRY_RANGE;
  const color = opts.color ?? SENTRY_DEFAULT_COLOR;
  const dmg = opts.dmg ?? Math.max(1, Math.round(SENTRY_BASE_DMG * Math.max(0.5, p.stats.dmgMult('summon'))));

  // Enforce per-player cap (max 3): evict oldest owned sentry first.
  const ownedIndices: number[] = [];
  for (let i = 0; i < store.list.length; i++) {
    if (store.list[i].ownerId === p.id) ownedIndices.push(i);
  }
  while (ownedIndices.length >= SENTRY_MAX_PER_PLAYER) {
    const oldestIdx = ownedIndices.shift()!;
    const old = store.list.splice(oldestIdx, 1)[0];
    // Shift remaining recorded indices after splice
    for (let k = 0; k < ownedIndices.length; k++) {
      if (ownedIndices[k] > oldestIdx) ownedIndices[k]--;
    }
    sim.realms[old.dim].burst(BURST.puff, old.x, old.y + 0.85, old.z, 10, old.color);
    sim.sink.emit({ dim: old.dim }, ['snt', old.id, 0, 0, 0, 0]);
  }

  const totem: SentryTotem = {
    id: store.nextId++,
    dim: p.dim,
    ownerId: p.id,
    ownerSlot: p.slot,
    x,
    y,
    z,
    life: duration,
    maxLife: duration,
    fireCd: opts.fireCd ?? 0,
    range,
    dmg,
    color,
    shotsFired: 0,
  };
  store.list.push(totem);

  realm.burst(BURST.puff, x, y + 0.9, z, 18, color);
  realm.sound('bell', 0.8, 1.35, x, y + 0.9, z);
  sim.sink.emit({ dim: p.dim }, ['snt', totem.id, totem.x, totem.y, totem.z, totem.color]);
  return totem;
}

/**
 * Advance all deployed Sentry Totems by `dt` seconds: expire timed-out sentries and
 * auto-fire glowing crystal bolts at the nearest hostile/boss within range.
 * Returns total bolts fired on this tick.
 */
export function tickSentryTotems(sim: Sim, dt: number): number {
  const store = sentryStores.get(sim);
  if (!store || store.list.length === 0 || dt <= 0) return 0;

  let fired = 0;
  for (let i = store.list.length - 1; i >= 0; i--) {
    const s = store.list[i];
    s.life -= dt;
    if (s.life <= 0) {
      const realm = sim.realms[s.dim];
      realm.burst(BURST.puff, s.x, s.y + 0.85, s.z, 12, s.color);
      sim.sink.emit({ dim: s.dim }, ['snt', s.id, 0, 0, 0, 0]);
      store.list.splice(i, 1);
      continue;
    }

    s.fireCd = Math.max(0, s.fireCd - dt);
    if (s.fireCd > 0) continue;

    const owner = sim.players.get(s.ownerId) ?? null;
    if (!owner || !active(owner) || owner.stats.dead || owner.dim !== s.dim) continue;

    const realm = sim.realms[s.dim];
    if (realm.proj.full) continue;

    const ox = s.x;
    const oy = s.y + 1.15;
    const oz = s.z;
    const target = realm.mobs.nearestHostile(ox, oy, oz, s.range);
    if (!target) continue;

    const dx = target.x - ox;
    const dy = target.y + target.h * 0.5 - oy;
    const dz = target.z - oz;
    const len = Math.hypot(dx, dy, dz) || 1;
    const bolt = realm.proj.fire(
      'bolt6',
      ox,
      oy,
      oz,
      dx / len,
      dy / len,
      dz / len,
      s.dmg,
      owner,
      0,
      34,
      'summon',
      2.4,
      false,
      0,
      0,
      0.12,
      1,
    );
    if (!bolt) continue;

    s.fireCd = SENTRY_FIRE_CD_S;
    s.shotsFired++;
    fired++;
    realm.burst(BURST.puff, ox, oy, oz, 8, s.color);
    realm.sound('magic', 0.65, 1.38, ox, oy, oz);
  }
  return fired;
}

// ============================================================================
// 3. Wing Altitude-Scaled Meteor Dive-Slam
// ============================================================================

/**
 * Resolve an altitude-scaled Meteor Dive-Slam when a winged player lands from `dropHeight >= 8` blocks.
 * Scales shockwave radius (`clamp(4.5 + (dropHeight - 8) * 0.24, 4.5, 12.0)`) and damage
 * (`base * (1 + clamp(dropHeight / 18, 0.35, 2.5))`), applies `MS_LOOSE` armor-break to hostiles
 * in radius, launches non-bosses skyward, and emits seismic `BURST.slamRing` + `['dm_dive', ...]` FX.
 */
export function resolveMeteorDiveSlam(
  sim: Sim,
  p: SimPlayer,
  dropHeight: number,
  opts: DiveSlamOpts = {},
): DiveSlamResult {
  const wing = p.stats.wing ?? p.body.wing;
  if (!wing || !Number.isFinite(dropHeight) || dropHeight < DIVE_SLAM_MIN_HEIGHT) {
    return {
      triggered: false,
      dropHeight,
      radius: 0,
      damage: 0,
      hits: 0,
      loosened: 0,
      launched: 0,
    };
  }

  const realm = sim.realms[p.dim];
  const x = p.body.x;
  const y = p.body.y;
  const z = p.body.z;

  const radius = clamp(
    DIVE_SLAM_MIN_RADIUS + (dropHeight - DIVE_SLAM_MIN_HEIGHT) * DIVE_SLAM_RADIUS_STEP,
    DIVE_SLAM_MIN_RADIUS,
    DIVE_SLAM_MAX_RADIUS,
  );

  let base = opts.baseDmg;
  if (base === undefined) {
    const held = p.inv.held();
    const wpn = held ? item(held.k).weapon : undefined;
    base = (18 + wing.tier * 6 + (wpn?.style === 'melee' ? wpn.dmg * 0.55 : 0))
      * Math.max(0.5, p.stats.dmgMult('melee'));
  }
  const altScale = 1 + clamp(dropHeight / 18, 0.35, 2.5);
  const damage = base * altScale;
  const launchVy = clamp(6.4 + (dropHeight - DIVE_SLAM_MIN_HEIGHT) * 0.2, 6.4, 12.5);

  const mobs = realm.mobs;
  let hits = 0;
  let loosened = 0;
  let launched = 0;

  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !m.def.hostile) continue;
    const dx = m.x - x;
    const dy = m.y - y;
    const dz = m.z - z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > radius) continue;

    // Apply MS_LOOSE armor-break before impact so armor-plated foes immediately yield to the slam
    if (applyState(realm, m, MS_LOOSE, DIVE_SLAM_LOOSE_S, { by: p })) {
      loosened++;
    }
    const falloff = 1 - (dist / radius) * 0.3;
    mobs.hurt(m, damage * falloff, dx || 0.1, dz, 7.5, dropHeight >= 16, p, null, 'weight');
    hits++;

    if (m.active && !m.boss) {
      m.vy = Math.max(m.vy, launchVy);
      m.onGround = false;
      launched++;
    }
  }

  // Seismic shockwave ring, burst, dive event, camera kick, and impact audio
  realm.burst(BURST.slamRing, x, y + 0.25, z, radius, wing.color);
  realm.burst(BURST.puff, x, y + 0.45, z, Math.round(22 + radius * 2.5), wing.color);
  realm.sound('slam', 0.96, clamp(0.82 + wing.tier * 0.04, 0.78, 1.25), x, y, z);
  sim.sink.emit({ p: p.slot }, ['k', clamp(0.38 + dropHeight * 0.014, 0.38, 0.85)]);

  const diveEv: DiveSlamFx = ['dm_dive', x, y, z, radius, dropHeight, wing.color];
  sim.sink.emit({ dim: p.dim, x, y, z, r: BURST_R }, diveEv);
  opts.emitDive?.(diveEv);

  return {
    triggered: true,
    dropHeight,
    radius,
    damage,
    hits,
    loosened,
    launched,
  };
}
