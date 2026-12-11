// Boss brain. Interprets the phase scripts in data/mobs.ts: picks attacks from the current
// phase, telegraphs them, and runs each attack primitive as a small timed state machine.
import { T_LIQUID, T_SOLID } from '../data/blocks';
import { MS_DOWN } from '../data/states';
import { tx } from '../core/text';
import type { Attack } from '../data/mobs';
import { BURST } from './fx';
import { owe, toMail } from './loot';
import { followSegs } from './mobhit';
import { type Mob, defIndex } from './mobs';
import { moveBody } from './physics';
import { active, hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { SharedState, Sim } from './sim';
import type { VoxelRead } from './voxels';
import { type HarmKind, creatureHarm } from '../data/harm';
import { drawTarget } from './skills';
import { grown } from './stones';

export interface BossState {
  phase: number; cd: number; atk: Attack | null; t: number; step: number; last: number;
  ax: number; ay: number; az: number;      // attack direction / anchor
  lx: number; lz: number; auxT: number;    // sim-only locked landing/overshoot target & mid-attack sub-timer
  altar: [number, number, number]; pose: number; segs: Float32Array | null; orbit: number;
  marks: number[]; aux: number[];           // pending sky strikes (6-stride) & sim-only multi-point attack scratch buffer
  /** Body language read by the view. kind: type of the current or last attack. wind: 0..1 through its wind-up, held while a
   *  sustained attack is delivered. strike: 1 at each release, decaying. aim: 1 while an aimed attack (beam, volley) runs.
   *  rage: eased phase fraction. pitch, roll: body attitude. spin: integrated angle of orbiting pieces. openT: the jaw
   *  target `m.open` eases toward. foot, sndT: last footfall side, and when a footfall or cast sound last played. */
  kind: string; wind: number; strike: number; aim: number; rage: number; pitch: number; roll: number; lyaw: number; spin: number; openT: number; foot: number; sndT: number;
  /** The continuous particle emitters that ran this tick (FXM bits), plus arena-wide floor hazard timer & tick cooldown. */
  fxm: number; burnT: number; burnTick: number;
  /** Record ids of the fight's participants (7.9). A parked participant stays one, for its share of the loot. */
  parts: Set<string>;
  /** Tick of each player's last blow on the boss, by record id: `n` counts these beside distance. */
  hitAt: Map<string, number>;
  /** The player count health and damage are scaled to; the tick a lower count was first seen (-1: none); seconds to the next look. */
  n: number; lowAt: number; scaleT: number;
  /** Seconds without a valid target, and seconds of that spent waiting for participants who are away or loading. */
  holdT: number; waitT: number;
  /** A participant the boss was waiting for was parked: the fight ends because a connection was lost. */
  lost: boolean;
  /** The ids waited for at the last tick of a hold. */
  waitFor: Set<string>;
  /** Summoner's record id and the offering; null when no altar called it up (a command). */
  by: string | null; item: string | null;
  /** The participants have been taken: at the summon, or at the first tick when no summon was reported. */
  init: boolean;
  ended: boolean;
}
export const FXM = { telegraph: 1, sight: 2, chargeDust: 4, weaveDust: 8, burrowDust: 16, floorHazard: 32 } as const;

export function newBossState(m: Mob, rnd: () => number): BossState {
  const seg = m.def.boss!.segments ?? 0, spin = rnd() * 6.283;
  return { phase: -1, cd: 2.2, atk: null, t: 0, step: 0, last: -1, ax: 0, ay: 0, az: 1, lx: m.x, lz: m.z, auxT: 0, altar: [m.x, m.y, m.z], pose: 0, segs: seg ? new Float32Array(seg * 3).fill(0) : null, orbit: rnd() * 6.283, marks: [], aux: [],
    kind: '', wind: 0, strike: 0, aim: 0, rage: 0, pitch: 0, roll: 0, lyaw: m.yaw, spin, openT: 0, foot: 1, sndT: 0, fxm: 0, burnT: 0, burnTick: 0,
    parts: new Set(), hitAt: new Map(), n: 1, lowAt: -1, scaleT: 0, holdT: 0, waitT: 0, lost: false, waitFor: new Set(), by: null, item: null, init: false, ended: false };
}

/** Participants taken at the summon, valid targets' reach from the altar, the reach of `n`, how long a blow counts for `n`. */
export const SUMMON_R = 32, LEASH_R = 80, SCALE_R = 64, HIT_TICKS = 1200;
/** Seconds without a valid target before a withdrawal, and the longest wait for absent participants. */
export const HOLD_S = 10, WAIT_S = 90, FALL_TICKS = 600;
const flat = (x: number, z: number, a: number, c: number): number => Math.hypot(x - a, z - c);

/** The altar called the boss up: who summoned it, with what, and who stood by (7.9). Saved with the world at once. */
export function bossSummoned(realm: Realm, m: Mob, p: SimPlayer, item: string): void {
  const b = m.boss!, sim = realm.sim, a = b.altar;
  b.by = p.id; b.item = item; b.init = true;
  b.parts.add(p.id);
  for (const q of realm.players) if (active(q) && flat(q.body.x, q.body.z, a[0], a[2]) <= SUMMON_R) b.parts.add(q.id);
  sim.shared.summons.push({ n: m.def.boss!.n, item, by: p.id, dim: realm.dim, altar: [a[0], a[1], a[2]] });
  sim.deps.requestSave();
  if (!m.def.boss!.optional) sim.codex.bossUp(m);
  // a grown animal is harder from its first step (docs/rpg/DESIGN.md 11.2), not only once a second player comes
  if (!m.def.boss!.optional && grown(m.def.boss!.n)) setN(m, b.n);
}
/** A player left while connected (`bye`): it is no longer part of any fight. */
export function partLeft(sim: Sim, p: SimPlayer): void {
  for (const r of sim.realms) for (const m of r.mobs.bosses()) m.boss!.parts.delete(p.id);
}
/** Host start: every offering spent on a boss that did not survive the restart goes back to its summoner (7.9). */
export function refundSummons(shared: SharedState): void {
  for (const e of shared.summons) owe(shared, e.by, 0, 0, [{ k: e.item, n: 1 }]);
  shared.summons.length = 0;
}
/** The boss's realm-mates the fight is ending for because their connection is down (or was, for `lost`). */
function interrupted(realm: Realm, m: Mob): boolean {
  const b = m.boss!;
  if (b.lost) return true;
  // Parking takes a player out of its realm before it marks it parked, and the realm can be suspended in between: a player
  // still in the realm's list is lingering, one already out of it is being parked. So the realm can empty in the very call
  // that parks the last one the boss was waiting for, before a hold has seen it go.
  const players = realm.players;
  for (const id of b.waitFor) { const q = realm.sim.players.get(id); if (!q || q.parked || !players.includes(q)) return true; }
  for (const id of b.parts) { const q = realm.sim.players.get(id); if (q && players.includes(q) && (q.stalled || !q.online)) return true; }
  return false;
}
/** The offering back to its summoner: the pack when in play, else the mail, else what the world owes the id. */
function refund(sim: Sim, by: string, k: string): void {
  const q = sim.players.get(by), it = { k, n: 1 };
  if (q && active(q)) { if (q.inv.add(it) > 0) toMail(q, it); sim.sink.emit({ p: q.slot }, ['t', tx('toast:bait_returned'), '#ffd9a0']); }
  else if (q) toMail(q, it);
  else owe(sim.shared, by, 0, 0, [it]);
  sim.deps.requestSave();
}
/** The fight is over: killed, withdrawn, or removed with its realm. Settles the summons entry and the refund rule once. */
export function endFight(realm: Realm, m: Mob, how: 'won' | 'withdrew' | 'removed'): void {
  const b = m.boss;
  if (!b || b.ended) return;
  b.ended = true;
  const s = realm.sim.shared.summons, n = m.def.boss!.n, i = b.by ? s.findIndex((e) => e.by === b.by && e.dim === realm.dim && e.n === n) : -1;
  const k = i >= 0 ? s[i].item : b.item;
  if (i >= 0) s.splice(i, 1);
  if (how !== 'won' && b.by && k && interrupted(realm, m)) refund(realm.sim, b.by, k);
}

/** The trunk of one of the six posts of the `arena1` round the stone lies within a stride, across the ground, of the line
 *  from the animal's middle to its target's feet, between the two ends (plan D.3 `eight.once`). */
function postBetween(m: Mob, pl: SimPlayer): boolean {
  const a = m.boss!.altar, ax = m.x, az = m.z, bx = pl.body.x, bz = pl.body.z, ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
  for (let i = 0; i < 6; i++) {
    const an = (i / 6) * Math.PI * 2, px = a[0] + Math.round(Math.cos(an) * 11) + 0.5, pz = a[2] + Math.round(Math.sin(an) * 11) + 0.5;
    const t = l2 > 0 ? ((px - ax) * ex + (pz - az) * ez) / l2 : -1;
    if (t <= 0 || t >= 1) continue;
    if (Math.hypot(ax + ex * t - px, az + ez * t - pz) <= 1) return true;
  }
  return false;
}
const VALID: SimPlayer[] = [], TG: SimPlayer[] = [], NOW = new Set<string>();
/** A valid target, but for being a participant. */
function targetable(realm: Realm, m: Mob, q: SimPlayer): boolean {
  const a = m.boss!.altar;
  return !q.parked && q.dim === realm.dim && active(q) && !q.stats.dead && !q.modes.hidden && flat(q.body.x, q.body.z, a[0], a[2]) <= LEASH_R;
}
/** Participants that are active, alive, shown and within the leash of the altar, in the order they joined the fight. */
function validTargets(realm: Realm, m: Mob): SimPlayer[] {
  const b = m.boss!, l = VALID;
  l.length = 0;
  for (const id of b.parts) { const q = realm.sim.players.get(id); if (q && targetable(realm, m, q)) l.push(q); }
  return l;
}
/** A boss holding for want of a valid target is hurt only by a blow that makes its giver one (D56 (f)): a holding boss
 *  does not act, so a blow from past the leash would cost nothing. */
export function mayHurt(realm: Realm, m: Mob, by: SimPlayer | null): boolean {
  return !m.boss || m.boss.holdT <= 0 || !by || targetable(realm, m, by);
}
function nearestOf(l: readonly SimPlayer[], m: Mob): SimPlayer | null {
  let best: SimPlayer | null = null, bd = Infinity;
  for (const q of l) { const d = Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z); if (d < bd) { bd = d; best = q; } }
  return best;
}
/** At an attack's choice: the nearest valid target with probability 0.6, else one of the others. Alone, no draw is made. */
function chooseTarget(realm: Realm, m: Mob, l: readonly SimPlayer[]): SimPlayer | null {
  const near = nearestOf(l, m);
  if (l.length < 2) return near;
  // docs/rpg/DESIGN.md 1.2 m3a: a carrier with Carry the draw is taken first
  const drawn = drawTarget(realm, m, l);
  if (drawn) return drawn;
  const rnd = realm.sim.rnd;
  if (rnd() < 0.6) return near;
  const i = Math.floor(rnd() * (l.length - 1));
  let j = 0;
  for (const q of l) if (q !== near && j++ === i) return q;
  return near;
}
function setN(m: Mob, n: number): void {
  const b = m.boss!, frac = m.hp / m.maxHp;
  b.n = n;
  // a grown animal is harder and no richer (docs/rpg/DESIGN.md 11.2)
  const g = m.def.boss!.optional ? 0 : grown(m.def.boss!.n);
  m.maxHp = Math.round(m.def.hp * (1 + 0.6 * (n - 1)) * (1 + 0.25 * g));
  m.hp = frac * m.maxHp;
  m.dmgMul = 1.4 * (1 + 0.1 * (n - 1)) * (1 + 0.1 * g);
}
/** Once a second: participants who walked into another realm are no longer ones; the scaling of 7.9. */
function bossSecond(realm: Realm, m: Mob): void {
  const b = m.boss!, sim = realm.sim, tick = sim.tick;
  for (const id of b.parts) { const q = sim.players.get(id); if (q && !q.parked && q.dim !== realm.dim) b.parts.delete(id); }
  let n = 0;
  for (const q of realm.players) {
    if (!active(q) || q.stats.dead) continue;
    const t = b.hitAt.get(q.id);
    if (flat(q.body.x, q.body.z, m.x, m.z) <= SCALE_R || (t !== undefined && tick - t <= HIT_TICKS)) n++;
  }
  n = Math.max(1, n);
  if (n > b.n) { setN(m, n); b.lowAt = -1; }
  else if (n < b.n) { if (b.lowAt < 0) b.lowAt = tick; else if (tick - b.lowAt >= FALL_TICKS) { setN(m, n); b.lowAt = -1; } }
  else b.lowAt = -1;
}
/** Boss damage to one player; a player it damages joins the fight. */
/** Charges, slams and burrows are weight (docs/rpg/DESIGN.md 2.2.4); contact is the creature's own kind. */
function strike(realm: Realm, m: Mob, q: SimPlayer, dmg: number, knock: number, kind: HarmKind = 'weight'): void {
  if (hurtPlayer(realm.sim, q, dmg, m.x, m.z, m.def.name, m, knock, kind) > 0) m.boss!.parts.add(q.id);
}
/** A boss's shot, marked as its own so that a player it hits joins the fight. Its kind is its projectile's unless given
 *  (a beam loosens, 2.2.4). */
function shoot(realm: Realm, m: Mob, kind: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, dmg: number, speed?: number, harm?: HarmKind): void {
  const p = realm.proj.fire(kind, x, y, z, dx, dy, dz, dmg, null, 0, speed);
  if (p) { p.src = m.id; p.of = m.def.key; if (harm) p.harm = harm; }
}
/** What an older animal's body holds for the attack primitives (docs/rpg/DESIGN.md 8.3): the fields `bossTick` keeps
 *  on a `BossState`. Part 7 fills `runAttack` and runs it on these. */
export interface ElderState {
  phase: number; kind: string; atk: Attack | null; t: number; step: number; cd: number; wind: number; strike: number; pose: number; aim: number;
  ax: number; ay: number; az: number;
  /** Players counted for its life (8.2 More players). */
  n: number;
  /** The harm each striker did in the last 4 s, by record id (8.2 Target). */
  harm4: Record<string, number>;
}
export interface AttackRunner { target: SimPlayer | null; dmgMul: number; end(): void }
/** One step of attack `a` on an older animal `m` (8.3), on its `ElderState`; the eight keep theirs inside `bossTick`.
 *  It moves the body itself while a charge, slam, rise or burrow runs; `s.end()` when the attack is over. */
export function runAttack(realm: Realm, m: Mob, a: Attack, s: AttackRunner): void {
  const e = m.es!, sim = realm.sim, rnd = sim.rnd, dt = 1 / 60, pl = s.target, dmgMul = s.dmgMul;
  if (!pl) { s.end(); return; }
  const p = pl.body, dx = p.x - m.x, dy = p.y + 0.9 - (m.y + m.h * 0.5), dz = p.z - m.z, dist = Math.hypot(dx, dz) || 1, d3 = Math.hypot(dist, dy) || 1;
  const hit = (q: SimPlayer, dmg: number, knock: number, kind: HarmKind = 'weight'): void => { hurtPlayer(sim, q, dmg, m.x, m.z, m.def.name, m, knock, kind); };
  const fire = (kind: string, x: number, y: number, z: number, ux: number, uy: number, uz: number, dmg: number, speed?: number): void => { const pr = realm.proj.fire(kind, x, y, z, ux, uy, uz, dmg, null, 0, speed); if (pr) { pr.src = m.id; pr.of = m.def.key; } };
  const ground = (): number => groundY(realm, m.x, m.z, m.y + 2);
  const slamAt = (radius: number, dmg: number, ring?: [string, number]): void => {
    const gy = ground();
    e.strike = 1; realm.sound('slam', 1, 1, m.x, m.y, m.z); realm.burst(BURST.slamRing, m.x, gy + 0.2, m.z, radius);
    for (const q of realm.targets()) { const qd = flat(q.body.x, q.body.z, m.x, m.z); if (qd < radius && Math.abs(q.body.y - gy) < 2.6) hit(q, dmg * dmgMul, 10); }
    if (ring) for (let i = 0; i < ring[1]; i++) { const an = (i / ring[1]) * 6.283; fire(ring[0], m.x, gy + 0.9, m.z, Math.cos(an), 0, Math.sin(an), dmg * 0.7 * dmgMul); }
  };
  e.t += dt;
  m.yaw = Math.atan2(dx, dz);
  switch (a.t) {
    case 'charge': {
      if (e.t < a.windup) { e.wind = e.t / a.windup; e.ax = dx / d3; e.ay = dy / d3; e.az = dz / d3; if (e.step === 0) { e.step = 1; realm.sound('growl', 1, 0.5, m.x, m.y, m.z); } }
      else if (e.t < a.windup + a.dur) {
        if (e.step < 2) { e.step = 2; e.strike = 1; }
        const air = m.def.ai === 'flyer';
        moveBody(realm, m, e.ax * a.speed * dt, air ? e.ay * a.speed * dt : 0, e.az * a.speed * dt);
        m.yaw = Math.atan2(e.ax, e.az);
        for (const q of realm.targets()) { const qx = q.body.x - m.x, qy = q.body.y + 0.9 - (m.y + m.h * 0.5), qz = q.body.z - m.z; if (Math.abs(qx) < m.hw + 0.7 && Math.abs(qz) < m.hw + 0.7 && Math.abs(qy) < m.h * 0.5 + 1.2 && e.step === 2) { e.step = 3; hit(q, a.dmg * dmgMul, 9); } }
      } else s.end();
      break;
    }
    case 'slam': case 'rise': {
      if (e.t < a.windup) { e.wind = e.t / a.windup; if (e.step === 0) { e.step = 1; if (a.t === 'rise') realm.sound('growl', 1, 0.4, m.x, m.y, m.z); } }
      else if (e.step === 1) { e.step = 2; slamAt(a.radius, a.dmg, a.t === 'slam' ? a.ring : undefined); }
      else if (e.t > a.windup + 0.5) s.end();
      break;
    }
    case 'volley': {
      if (e.t < 0.5) e.wind = e.t / 0.5;
      else if (e.step === 0) {
        e.step = 1; e.strike = 1; realm.sound('shoot', 0.9, 0.7, m.x, m.y, m.z);
        const cy = m.y + m.h * 0.6, ay = (p.y + 0.9 - cy) / (Math.hypot(dist, p.y + 0.9 - cy) || 1), base = Math.atan2(dx, dz), ch = Math.cos(Math.asin(Math.max(-0.9, Math.min(0.9, ay))));
        for (let i = 0; i < a.n; i++) { const an = base + (a.n === 1 ? 0 : (i / (a.n - 1) - 0.5) * a.spread * 2); fire(a.proj, m.x, cy, m.z, Math.sin(an) * ch, ay, Math.cos(an) * ch, a.dmg * dmgMul); }
      } else if (e.t > 0.8) s.end();
      break;
    }
    case 'rain': {
      if (e.t < 0.85) e.wind = e.t / 0.85;
      else if (e.step === 0) {
        e.step = 1; e.strike = 1; realm.sound('summon', 0.8, 0.6, m.x, m.y, m.z);
        for (let i = 0; i < a.n; i++) {
          const an = rnd() * 6.283, r = i === 0 ? 0 : Math.sqrt(rnd()) * a.radius, mx = p.x + Math.cos(an) * r, mz = p.z + Math.sin(an) * r, gy = floorNear(realm, mx, mz, p.y), top = roofY(realm, mx, mz, gy);
          if (top - gy >= 2) fire(a.proj, mx, Math.min(gy + 16, top - 0.6), mz, 0, -1, 0, a.dmg * dmgMul, 26);
        }
      } else if (e.t > 1.2) s.end();
      break;
    }
    case 'burrow': {
      const gy = groundY(realm, p.x, p.z, p.y + 4);
      if (e.t < 0.7) { e.wind = e.t / 0.7; m.noclip = true; m.y -= dt * 4; }
      else if (e.t < 1.9) { if (e.step === 0) { e.step = 1; m.x = p.x; m.z = p.z; m.y = gy - 3; m.tpn++; realm.sound('growl', 1, 0.4, m.x, gy, m.z); } }
      else if (e.step === 1) {
        e.step = 2; e.strike = 1; m.y = gy; m.noclip = false; m.tpn++;
        realm.sound('slam', 1, 1.2, m.x, gy, m.z); realm.burst(BURST.eruption, m.x, gy + 0.3, m.z);
        for (const q of realm.targets()) if (Math.abs(q.body.x - m.x) < 1.9 && Math.abs(q.body.z - m.z) < 1.9 && Math.abs(q.body.y - gy) < 3.2) hit(q, a.dmg * dmgMul, 10);
        if (a.ring) for (let i = 0; i < a.ring[1]; i++) { const an = (i / a.ring[1]) * 6.283; fire(a.ring[0], m.x, gy + 1, m.z, Math.cos(an), 0.15, Math.sin(an), a.dmg * 0.6 * dmgMul); }
      } else if (e.t > 2.4) s.end();
      break;
    }
    default: s.end();
  }
}
/** The fight ends without a kill: today's toast, the adds and shots cleared, and the refund rule. */
function withdraw(realm: Realm, m: Mob, dawn = false): void {
  const sim = realm.sim;
  sim.sink.emit({ dim: realm.dim }, ['t', tx(dawn ? 'eight.line:dawn_down' : 'eight.line:withdraws', { name: m.def.name }), '']); sim.sink.emit({ dim: realm.dim }, ['s', 'teleport', 0.8, 1]);
  if (!m.def.boss!.optional) sim.codex.bossGone(realm, m);
  for (const q of realm.mobs.list) if (q.active && (q.def.key === 'sproutling' || q.def.key === 'dune_mite')) realm.mobs.remove(q);
  endFight(realm, m, 'withdrew');
  realm.mobs.remove(m, 2); onBossGone(realm, m, false);
}
/** No valid target: the boss stands where it is, waits for participants who are away or loading, and in the end withdraws. */
function hold(realm: Realm, m: Mob, dt: number): void {
  const b = m.boss!, sim = realm.sim, spec = m.def.boss!;
  b.holdT += dt; b.fxm = 0; b.burnT = 0; b.burnTick = 0;
  if (b.atk) { b.atk = null; m.scale = 1; m.open = 0; b.openT = 0; b.cd = 1.2; }
  const k = Math.min(1, dt * 6);
  b.pose -= b.pose * k; b.aim -= b.aim * k; b.wind -= b.wind * Math.min(1, dt * 14); b.strike = Math.max(0, b.strike - dt * 2.5);
  m.open += (b.openT - m.open) * Math.min(1, dt * 10);
  b.marks.length = 0; b.aux.length = 0;
  NOW.clear();
  for (const id of b.parts) { const q = sim.players.get(id); if (q && !q.parked && q.dim === realm.dim && (q.stalled || !q.online || q.loading)) NOW.add(id); }
  for (const id of b.waitFor) if (!NOW.has(id)) { const q = sim.players.get(id); if (!q || q.parked) b.lost = true; }
  b.waitFor.clear(); for (const id of NOW) b.waitFor.add(id);
  if (NOW.size) b.waitT += dt;
  m.vx = 0; m.vz = 0;
  if (spec.move === 'walk') { m.vy = Math.max(m.vy - 34 * dt, -40); moveBody(realm, m, m.kbx * dt, m.vy * dt, m.kbz * dt); } else m.vy = 0;
  m.moving = 0;
  if (b.segs) followSegs(b.segs, m.x, m.y, m.z);
  if (b.holdT >= HOLD_S && (!NOW.size || b.waitT >= WAIT_S)) withdraw(realm, m);
}

/** 2.3: downed (Jīmūt by the Wire Net), the boss breaks off its attack and its marked strikes, and falls under gravity 20
 *  to the floor below it, neither flying, hovering nor shooting. */
function downed(realm: Realm, m: Mob, dt: number): void {
  const b = m.boss!, spec = m.def.boss!, P = spec.phases[Math.max(0, b.phase)];
  b.fxm = 0; b.burnT = 0; b.burnTick = 0;
  if (b.atk) { b.atk = null; m.scale = 1; b.openT = 0; b.cd = (P.cd[0] + realm.sim.rnd() * (P.cd[1] - P.cd[0])) / (1 + 0.08 * (b.n - 1)); }
  b.marks.length = 0; b.aux.length = 0;
  const k = Math.min(1, dt * 6);
  b.pose -= b.pose * k; b.aim -= b.aim * k; b.wind -= b.wind * Math.min(1, dt * 14); b.strike = Math.max(0, b.strike - dt * 2.5);
  m.open += (b.openT - m.open) * Math.min(1, dt * 10);
  m.vx = 0; m.vz = 0; m.vy = Math.max(m.vy - 20 * dt, -40);
  const gy = groundY(realm, m.x, m.z, m.y + 0.5), y = m.y + m.vy * dt;
  if (y <= gy) { m.y = Math.max(m.y, gy); m.vy = 0; } else m.y = y;
  m.moving = 0;
  if (b.segs) followSegs(b.segs, m.x, m.y, m.z);
}
export function groundY(w: VoxelRead, x: number, z: number, from: number): number {
  let y = Math.floor(from);
  for (let i = 0; i < 40 && y > 1; i++, y--) if (T_SOLID[w.getBlock(Math.floor(x), y, Math.floor(z))]) return y + 1;
  return from;
}
/** Top of the floor at (x, z) nearest the height `py`: climbs out of a hillside, and under a roof finds the floor, not the rock above. */
export function floorNear(w: VoxelRead, x: number, z: number, py: number): number {
  const bx = Math.floor(x), bz = Math.floor(z);
  let y = Math.floor(py + 1);
  if (T_SOLID[w.getBlock(bx, y, bz)]) { for (let i = 0; i < 10 && T_SOLID[w.getBlock(bx, y, bz)]; i++) y++; return y; }
  for (let i = 0; i < 8; i++) if (T_SOLID[w.getBlock(bx, y + 1 + i, bz)]) return groundY(w, x, z, y + i);
  return groundY(w, x, z, py + 8);
}
/** Height of the first solid cell above the floor `gy` at (x, z), or gy + 99 under open sky (searches 18 cells). */
export function roofY(w: VoxelRead, x: number, z: number, gy: number): number {
  const bx = Math.floor(x), bz = Math.floor(z), y0 = Math.floor(gy);
  for (let i = 1; i <= 18; i++) if (T_SOLID[w.getBlock(bx, y0 + i, bz)]) return y0 + i;
  return gy + 99;
}
/** Dry, solid footing with headroom `h` near height `py`, or null over water, pits, or low overhangs. */
function walkSpot(w: VoxelRead, x: number, z: number, py: number, h: number): number | null {
  const gy = floorNear(w, x, z, py), bx = Math.floor(x), by = Math.floor(gy), bz = Math.floor(z);
  if (Math.abs(gy - py) > 8) return null;
  if (!T_SOLID[w.getBlock(bx, by - 1, bz)] || T_SOLID[w.getBlock(bx, by, bz)]) return null;
  if (T_LIQUID[w.getBlock(bx, by, bz)] || T_LIQUID[w.getBlock(bx, by + 1, bz)]) return null;
  if (roofY(w, x, z, gy) - gy < h + 0.2) return null;
  return gy;
}
/** Wind-up length of the attacks that do not carry their own. */
const WIND: Record<string, number> = {
  volley: 0.5, spiral: 0.6, ring: 0.55, summon: 0.7, rain: 0.85, teleport: 0.45, burrow: 0.7,
  vortex: 0.65, lanceWall: 0.65, crossGrid: 0.55, gravityWell: 1.35, voidRifts: 0.45, judgementPillars: 0.55, solarOrbital: 0.55,
};
const MARK_HARM: readonly (HarmKind | undefined)[] = [undefined, 'edge', 'weight', 'fire', 'loose'];
const HARM_EDGE = 1, HARM_FIRE = 3, HARM_LOOSE = 4;

/** The fight is over, won or not: what the boss called up goes with it. */
export function onBossGone(realm: Realm, _m: Mob, _won: boolean): void {
  // outside the overworld every creature marked event is an add; in it, a running event's creatures are marked so too
  if (realm.dim !== 0 || realm.sim.shared.events.a === null) for (const q of realm.mobs.list) if (q.active && q.event && !q.boss) realm.mobs.remove(q);
  realm.proj.clear();
}

export function bossTick(realm: Realm, m: Mob, dt: number): void {
  const b = m.boss!, spec = m.def.boss!, w = realm, sim = realm.sim, rnd = sim.rnd, time = sim.time;
  if (!b.init) {
    b.init = true;
    for (const q of realm.players) if (active(q) && flat(q.body.x, q.body.z, b.altar[0], b.altar[2]) <= SUMMON_R) b.parts.add(q.id);
  }
  // the strongest of the deep kind goes back down at first light (plan C row 11)
  if (spec.n === 7 && !sim.isNight()) { sim.codex.eightOnce(m.def.key); withdraw(realm, m, true); return; }
  b.scaleT -= dt;
  if (b.scaleT <= 0) { b.scaleT += 1; bossSecond(realm, m); }
  const valid = validTargets(realm, m);
  if (!m.tp || !valid.includes(m.tp)) m.tp = nearestOf(valid, m);
  if (!m.tp) { hold(realm, m, dt); return; }
  b.holdT = 0; b.waitT = 0; b.lost = false; b.waitFor.clear();
  if (m.st & MS_DOWN) { downed(realm, m, dt); return; }
  // the attack about to be chosen picks its target first, so that it is aimed at the one it is for
  if (!b.atk && b.cd - dt <= 0) m.tp = chooseTarget(realm, m, valid) ?? m.tp;
  const pl = m.tp, p = pl.body;
  TG.length = 0; for (const q of realm.targets()) TG.push(q);
  // where the tick began: `moving` is measured from here, and a jump moves it along
  let px = m.x, pz = m.z;
  b.fxm = 0;
  const dx = p.x - m.x, dy = p.y + 0.9 - (m.y + m.h * 0.5), dz = p.z - m.z, dist = Math.hypot(dx, dz), d3 = Math.hypot(dist, dy) || 1;
  const dmgMul = m.dmgMul;
  // phase changes
  const frac = m.hp / m.maxHp;
  let ph = 0;
  for (let i = 0; i < spec.phases.length; i++) if (frac <= spec.phases[i].below) ph = i;
  if (ph !== b.phase) {
    const first = b.phase < 0;
    b.phase = ph;
    const P = spec.phases[ph];
    if (!first) {
      if (P.say) sim.sink.emit({ dim: realm.dim }, ['t', P.say, '#ffb86a']);
      realm.sound('roar', 1, m.def.voice ?? 0.3, m.x, m.y, m.z); sim.sink.emit({ dim: realm.dim }, ['k', 0.75]);
      realm.burst(BURST.bossPhase, m.x, m.y + m.h * 0.5, m.z, defIndex(m.def));
      // an interrupted teleport or charge must not leave the boss shrunk or gaping
      m.scale = 1; m.open = 0; b.openT = 0;
      b.atk = P.enter ?? null; b.t = 0; b.step = 0; b.cd = 0.55; b.aux.length = 0;
      if ((m.def.key === 'b_abyssal' || m.def.key === 'b_arbiter') && ph >= 1) {
        if (b.burnT <= 0) b.burnTick = 0.45;
        b.burnT = Math.max(b.burnT, 4.5);
      }
    }
  }
  const P = spec.phases[b.phase], speed = P.speed;
  m.yaw = Math.atan2(dx, dz);
  // every attack holds a pose; a slam lets go of it at the impact so the arms stay down
  b.pose += ((b.atk && !(b.atk.t === 'slam' && b.step >= 2) ? 1 : 0) - b.pose) * Math.min(1, dt * 6);
  b.strike = Math.max(0, b.strike - dt * 2.5);
  b.aim += ((b.atk && (b.atk.t === 'beam' || b.atk.t === 'volley' || b.atk.t === 'lanceWall' || b.atk.t === 'solarOrbital') ? 1 : 0) - b.aim) * Math.min(1, dt * 6);
  b.rage += (b.phase / Math.max(1, spec.phases.length - 1) - b.rage) * Math.min(1, dt * 1.5);
  b.spin += dt * (spec.spin ? spec.spin[0] + spec.spin[1] * b.rage : 1);

  // pending sky strikes (6-stride: x, z, time, projIdx, dmg, harmCode)
  for (let i = 0; i < b.marks.length; i += 6) {
    b.marks[i + 2] -= dt;
    if (b.marks[i + 2] <= 0) {
      const mx = b.marks[i], mz = b.marks[i + 1], gy = floorNear(w, mx, mz, p.y);
      // strikes start under any roof, and are dropped where there is no room for one
      const top = roofY(w, mx, mz, gy);
      if (top - gy >= 2) shoot(realm, m, RAIN_PROJ[b.marks[i + 3]] ?? 'wardenorb', mx, Math.min(gy + 16, top - 0.6), mz, 0, -1, 0, b.marks[i + 4] * dmgMul, 26, MARK_HARM[b.marks[i + 5]]);
      b.marks.splice(i, 6); i -= 6;
    }
  }

  // arena-wide lethal floor hazard: players soaring above gy + 2.3 on wings or grapple avoid it cleanly
  if (b.burnT > 0) {
    b.burnT = Math.max(0, b.burnT - dt);
    b.fxm |= FXM.floorHazard;
    b.burnTick -= dt;
    if (b.burnTick <= 0) {
      b.burnTick = 0.55;
      const burnDmg = (m.def.key === 'b_arbiter' ? 32 : m.def.key === 'b_sovereign' ? 22 : 24) * dmgMul;
      const burnKind: HarmKind = m.def.key === 'b_arbiter' || m.def.key === 'b_sovereign' ? 'fire' : 'loose';
      for (const q of TG) {
        if (!m.active) break;
        const qb = q.body;
        if (flat(qb.x, qb.z, m.x, m.z) <= 24 || flat(qb.x, qb.z, b.altar[0], b.altar[2]) <= 24) {
          const gy = floorNear(w, qb.x, qb.z, qb.y);
          if (qb.y <= gy + 2.3) {
            strike(realm, m, q, burnDmg, 2, burnKind);
            sim.sink.emit({ p: q.slot }, ['k', 0.22]);
          }
        }
      }
    }
    if (!m.active) return;
  }

  // ---- movement between attacks ----
  let vx = 0, vy = 0, vz = 0;
  const moving = !b.atk || b.atk.t === 'volley' || b.atk.t === 'spiral' || b.atk.t === 'rain' || b.atk.t === 'ring' || b.atk.t === 'summon'
    || b.atk.t === 'lanceWall' || b.atk.t === 'crossGrid' || b.atk.t === 'voidRifts' || b.atk.t === 'solarOrbital';
  if (moving) {
    b.orbit += dt * (spec.move === 'hover' ? 0.65 * (1 + b.rage * 0.85) : 0.5);
    if (spec.move === 'walk') {
      const nx = dx / (dist || 1), nz = dz / (dist || 1), sgn = (b.last & 1) ? -1 : 1;
      const tx = -nz * sgn, tz = nx * sgn;
      if (spec.gallop) {
        // agile predator stalking at 11-14 blocks: circles across the player's sight and only dives during attacks
        let radial = 0, tang = 1;
        if (dist < 8.5) { radial = -0.55; tang = 0.84; }
        else if (dist < 11) { radial = -0.24; tang = 0.97; }
        else if (dist > 15) { radial = 0.82; tang = 0.57; }
        else if (dist > 14) { radial = 0.35; tang = 0.94; }
        vx = (nx * radial + tx * tang) * speed;
        vz = (nz * radial + tz * tang) * speed;
        if (!b.atk && Math.hypot(vx, vz) > 1.5) m.yaw = Math.atan2(vx, vz);
      } else {
        // heavy menacing stalker: maintains ~5.5-7.5 blocks brawling spacing with deliberate flanking sway
        const sway = 0.3 + 0.14 * Math.sin(b.orbit * 1.4);
        if (dist > m.hw + 3.4) {
          const sx = nx + tx * sway, sz = nz + tz * sway, sl = Math.hypot(sx, sz) || 1;
          vx = (sx / sl) * speed; vz = (sz / sl) * speed;
        } else {
          const back = dist < m.hw + 1.4 ? -0.25 : 0;
          vx = (nx * back + tx * 0.45) * speed; vz = (nz * back + tz * 0.45) * speed;
        }
      }
    } else if (spec.move === 'hover') {
      const sweepR = 9.5 + Math.min(3.5, m.hw * 0.85 + b.rage * 1.6);
      const gy = floorNear(w, m.x, m.z, p.y), top = roofY(w, m.x, m.z, gy);
      const rainBoost = b.atk && b.atk.t === 'rain' ? 2.2 : 0;
      let tx = p.x + Math.cos(b.orbit) * sweepR, tz = p.z + Math.sin(b.orbit) * sweepR;
      let ty = Math.max(gy + 3.2 + b.rage * 2.2 + rainBoost + Math.sin(time * 1.6) * 0.7, p.y + 2.4 + b.rage * 1.4);
      // stay over the arena floor while the player is in it, and under a low roof keep the head out of the rock
      const ax = b.altar[0] + 0.5, az = b.altar[2] + 0.5, ar = Math.hypot(tx - ax, tz - az);
      if (ar > 13 && Math.hypot(p.x - ax, p.z - az) < 22) { tx = ax + ((tx - ax) / ar) * 13; tz = az + ((tz - az) / ar) * 13; }
      if (ty + m.h > top - 0.3) ty = Math.max(gy + 0.4, top - 0.3 - m.h);
      const ex = tx - m.x, ey = ty - m.y, ez = tz - m.z, el = Math.hypot(ex, ey, ez) || 1, sp = Math.min(speed, el * 2);
      vx = (ex / el) * sp; vy = (ey / el) * sp; vz = (ez / el) * sp;
    } else if (spec.move === 'fly') {
      const tx = p.x + Math.cos(b.orbit * 1.6) * 13, tz = p.z + Math.sin(b.orbit * 1.6) * 13, ty = p.y + 8 + Math.sin(b.orbit * 2.3) * 2;
      const ex = tx - m.x, ey = ty - m.y, ez = tz - m.z, el = Math.hypot(ex, ey, ez) || 1, sp = Math.min(speed, el * 2);
      vx = (ex / el) * sp; vy = (ey / el) * sp; vz = (ez / el) * sp;
      m.yaw = Math.atan2(vx, vz);
    } else {
      // burrower: weave around the player half-submerged
      const tx = p.x + Math.cos(b.orbit * 2) * 9, tz = p.z + Math.sin(b.orbit * 2) * 9, gy = groundY(w, m.x, m.z, p.y + 10);
      const ex = tx - m.x, ez = tz - m.z, el = Math.hypot(ex, ez) || 1;
      vx = (ex / el) * speed * 0.7; vz = (ez / el) * speed * 0.7; vy = (gy - 0.9 + Math.sin(time * 3) * 0.8 - m.y) * 4;
      m.yaw = Math.atan2(vx, vz); b.openT = 0.25 + Math.sin(time * 2.4) * 0.2;
      b.fxm |= FXM.weaveDust;
    }
  }

  // ---- attack selection ----
  if (!b.atk) {
    b.cd -= dt;
    if (b.cd <= 0) {
      let i = Math.floor(rnd() * P.attacks.length);
      if (i === b.last && P.attacks.length > 1) i = (i + 1) % P.attacks.length;
      b.last = i; b.atk = P.attacks[i]; b.t = 0; b.step = 0;
    }
  }
  const a = b.atk;
  if (a) b.kind = a.t;
  let wn = 0;
  const end = (extraCd = 0): void => {
    const div = 1 + 0.08 * (b.n - 1);
    b.atk = null; b.aux.length = 0;
    b.cd = Math.min(P.cd[1] / div, (P.cd[0] + rnd() * (P.cd[1] - P.cd[0])) / div + extraCd);
  };
  const aim = (): void => { b.ax = dx / d3; b.ay = dy / d3; b.az = dz / d3; };
  const cx = m.x, cy = m.y + (spec.cast ?? m.h * 0.6), cz = m.z;
  // aimed shots are sighted from the point they leave (which may be a head or an eye well above the body's middle); flat
  // patterns keep one height above the feet whatever the model's size
  const cdy = p.y + 0.9 - cy, cd3 = Math.hypot(dist, cdy) || 1, flatY = Math.max(m.y + 1, p.y + 0.9);
  // a boss off the ground tips its flat patterns into a shallow cone that meets the player's body at the player's distance
  const flatDy = spec.move === 'walk' ? 0 : Math.max(-1, Math.min(0, (p.y + 0.9 - flatY) / Math.max(dist, 4)));
  const telegraph = (): void => { b.fxm |= FXM.telegraph; };

  if (a) {
    b.t += dt;
    switch (a.t) {
      case 'charge': {
        const dashes = a.dashes ?? 1, dash = b.step > 0 ? Math.floor((b.step - 1) / 2) : 0, wu = dash === 0 ? a.windup : 0.32;
        const isHart = m.def.key === 'b_hart', isAbyssal = m.def.key === 'b_abyssal', isScytheDash = isHart || isAbyssal;
        const isRegent = m.def.key === 'b_regent', isHarrier = m.def.key === 'b_harrier', isFlyDive = isRegent || isHarrier;
        const isBurrow = spec.move === 'burrow';
        const isBlitz = isScytheDash || isFlyDive;
        const dashSpd = isRegent ? Math.max(36, a.speed) : a.speed;
        const fLen = Math.hypot(b.ax, b.az) || 1;
        const passed = isBlitz && b.step === dash * 2 + 2 && b.t >= wu + (isFlyDive ? 0.45 : 0.38)
          && ((m.x - b.lx) * (b.ax / fLen) + (m.z - b.lz) * (b.az / fLen)) >= 0;
        if (b.t < wu) {
          wn = b.t / wu; telegraph();
          // track aim through early windup, then lock the dash corridor solid over the final 28% (25% on chain dashes)
          const track = b.t <= dt * 1.5 || wn < (dash === 0 ? 0.72 : 0.75);
          if (isHart) {
            if (track) {
              const nx = dx / (dist || 1), nz = dz / (dist || 1);
              b.ax = nx; b.ay = 0; b.az = nz;
              b.lx = p.x + nx * 9.5; b.lz = p.z + nz * 9.5;
            }
            const hLen = Math.hypot(b.ax, b.az) || 1;
            vx = -(b.ax / hLen) * (dash === 0 ? 2.5 : 3); vz = -(b.az / hLen) * (dash === 0 ? 2.5 : 3);
          } else if (isAbyssal) {
            if (track) {
              aim();
              const nx = dx / (dist || 1), nz = dz / (dist || 1);
              b.lx = p.x + nx * 9.5; b.lz = p.z + nz * 9.5;
            }
            const hLen = Math.hypot(b.ax, b.az) || 1;
            vx = -(b.ax / hLen) * (dash === 0 ? 2.5 : 3); vz = -(b.az / hLen) * (dash === 0 ? 2.5 : 3);
          } else if (isFlyDive) {
            if (track) {
              aim();
              const nx = dx / (dist || 1), nz = dz / (dist || 1);
              b.lx = p.x + nx * 10; b.lz = p.z + nz * 10;
            }
            const hLen = Math.hypot(b.ax, b.az) || 1;
            vx = -(b.ax / hLen) * 3.5; vz = -(b.az / hLen) * 3.5; vy = 10;
          } else if (isBurrow) {
            if (track) {
              const nx = dx / (dist || 1), nz = dz / (dist || 1);
              b.ax = nx; b.ay = 0; b.az = nz;
            }
            const gy = groundY(w, m.x, m.z, p.y + 8);
            vx = -b.ax * (dash === 0 ? 3 : 3.5); vz = -b.az * (dash === 0 ? 3 : 3.5); vy = (gy + 0.1 - m.y) * 6;
            b.openT = 0.65; b.fxm |= FXM.weaveDust;
          } else {
            if (track) aim();
            vx = -b.ax * (dash === 0 ? 2 : 2.5); vz = -b.az * (dash === 0 ? 2 : 2.5);
          }
          if (!track) m.yaw = Math.atan2(b.ax, b.az);
          if (b.step === 0) {
            b.step = 1; realm.sound('growl', 1, 0.5, m.x, m.y, m.z);
            if (m.def.key === 'b_colossus' && postBetween(m, pl)) sim.codex.eightOnce('b_colossus');
          }
        } else if (b.t < wu + a.dur && !passed) {
          const want = dash * 2 + 2;
          if (b.step < want) {
            b.step = want; b.strike = 1; b.auxT = 0;
            if (isBlitz) { m.vx = b.ax * dashSpd; m.vz = b.az * dashSpd; if (isFlyDive || isAbyssal) m.vy = b.ay * dashSpd; }
            if (dash > 0 || isBlitz) sim.sink.emit({ dim: realm.dim }, ['k', isBlitz ? 0.28 : 0.22]);
          }
          if (isFlyDive) {
            const gy = groundY(w, m.x, m.z, p.y + 10);
            if (m.y < gy + 2.2) {
              const hl = Math.hypot(b.ax, b.az) || 1;
              vx = (b.ax / hl) * dashSpd; vz = (b.az / hl) * dashSpd;
              vy = Math.max(0, (gy + 2.8 - m.y) * 8);
            } else { vx = b.ax * dashSpd; vz = b.az * dashSpd; vy = b.ay * dashSpd; }
          } else if (isBurrow) {
            const gy = groundY(w, m.x, m.z, p.y + 8);
            vx = b.ax * dashSpd; vz = b.az * dashSpd; vy = (gy + 0.1 - m.y) * 8;
            b.fxm |= FXM.weaveDust;
          } else {
            vx = b.ax * dashSpd; vz = b.az * dashSpd; vy = spec.move === 'walk' ? 0 : b.ay * dashSpd;
          }
          m.yaw = Math.atan2(vx, vz); b.openT = 1;
          if (isScytheDash) {
            b.auxT += dt;
            if (b.auxT >= 0.16) {
              b.auxT -= 0.16;
              const hax = b.ax / fLen, haz = b.az / fLen;
              const pxL = -haz + hax * 0.22, pzL = hax + haz * 0.22, plL = Math.hypot(pxL, pzL) || 1;
              const pxR = haz + hax * 0.22, pzR = -hax + haz * 0.22, plR = Math.hypot(pxR, pzR) || 1;
              const sy = isAbyssal ? flatY : m.y + 1.5;
              shoot(realm, m, 'moonblade', m.x, sy, m.z, pxL / plL, 0, pzL / plL, a.dmg * 0.62 * dmgMul, 19);
              shoot(realm, m, 'moonblade', m.x, sy, m.z, pxR / plR, 0, pzR / plR, a.dmg * 0.62 * dmgMul, 19);
              realm.sound('shoot', 0.45, 1.35, m.x, m.y, m.z);
            }
          } else if (isFlyDive) {
            b.auxT += dt;
            if (b.auxT >= 0.14) {
              b.auxT -= 0.14;
              const wakeProj = isHarrier && b.phase < 2 ? 'sandball' : 'lightning';
              const pi = RAIN_PROJ.indexOf(wakeProj);
              b.marks.push(m.x, m.z, 0.72, pi, a.dmg * 0.78, 0);
              sim.sink.emit({ dim: realm.dim }, ['mk', m.id, m.x, m.z, 0.72]);
            }
          }
          for (const q of TG) { if (!m.active) break; const qx = q.body.x - m.x, qy = q.body.y + 0.9 - (m.y + m.h * 0.5), qz = q.body.z - m.z; if (Math.abs(qx) < m.hw + 0.7 && Math.abs(qz) < m.hw + 0.7 && Math.abs(qy) < m.h * 0.5 + 1.2) strike(realm, m, q, a.dmg * dmgMul, 9); }
          b.fxm |= FXM.chargeDust;
        } else if (dash + 1 < dashes) {
          b.step = (dash + 1) * 2 + 1; b.t = 0; b.openT = isBurrow ? 0.65 : 0;
          if (isHart || isBurrow) {
            const nx = dx / (dist || 1), nz = dz / (dist || 1);
            b.ax = nx; b.ay = 0; b.az = nz;
            if (isHart) { b.lx = p.x + nx * 9.5; b.lz = p.z + nz * 9.5; }
          } else {
            aim();
            if (isAbyssal || isFlyDive) { const nx = dx / (dist || 1), nz = dz / (dist || 1); b.lx = p.x + nx * (isFlyDive ? 10 : 9.5); b.lz = p.z + nz * (isFlyDive ? 10 : 9.5); }
          }
          telegraph();
          vx = -b.ax * 2.5; vz = -b.az * 2.5;
          if (isFlyDive) vy = 10;
          else if (isBurrow) { vy = (groundY(w, m.x, m.z, p.y + 8) + 0.1 - m.y) * 6; b.fxm |= FXM.weaveDust; }
          realm.sound('growl', 1, 0.55 + (dash + 1) * 0.1, m.x, m.y, m.z);
        } else {
          b.openT = isBurrow ? 0.3 : 0;
          end(m.def.key === 'b_colossus' ? (dashes >= 2 ? 0.35 : 0.22) : (dashes >= 2 ? 0.32 : 0.14));
        }
        break;
      }
      case 'slam': {
        const waves = a.waves ?? 1, leap = !!a.leap;
        if (b.t < a.windup) {
          wn = b.t / a.windup; telegraph();
          if (b.step === 0) {
            b.step = 1;
            if (leap) {
              const dLeap = Math.min(dist, 16);
              let lx = dist > 0.5 ? m.x + (dx / dist) * dLeap : p.x, lz = dist > 0.5 ? m.z + (dz / dist) * dLeap : p.z;
              if (spec.move === 'walk' && walkSpot(w, lx, lz, p.y, m.h) === null) {
                if (walkSpot(w, p.x, p.z, p.y, m.h) !== null) { lx = p.x; lz = p.z; } else { lx = m.x; lz = m.z; }
              }
              b.lx = lx; b.lz = lz;
            }
            if (spec.move === 'walk') {
              realm.sound('growl', 0.9, 0.45, m.x, m.y, m.z);
              m.vy = leap ? 20 : 13;
            } else {
              realm.sound('summon', 0.75, 1.35, m.x, m.y, m.z);
            }
          }
          // pack true locked landing offset + impact radius into normalized [-1, 1] snapshot vector for 3D slamZone reticle
          const lx = leap ? b.lx : m.x, lz = leap ? b.lz : m.z;
          b.ax = Math.max(-1, Math.min(1, (lx - m.x) / 24));
          b.az = Math.max(-1, Math.min(1, (lz - m.z) / 24));
          b.ay = Math.max(0.15, Math.min(1, a.radius / 16));
          if (leap) {
            const gy = floorNear(w, m.x, m.z, p.y), top = roofY(w, m.x, m.z, gy);
            const hasRoom = m.y + m.h + 1 < top;
            if (spec.move === 'walk') {
              if (b.t < a.windup * 0.55 && hasRoom) m.vy = Math.max(m.vy, 19);
            } else {
              vy = hasRoom ? 13 : 0;
            }
            const ex = b.lx - m.x, ez = b.lz - m.z, el = Math.hypot(ex, ez);
            const rem = Math.max(0.12, a.windup - b.t);
            if (el > 0.35) {
              const hsp = Math.min(24, el / rem);
              vx = (ex / el) * hsp; vz = (ez / el) * hsp;
            }
          } else {
            vy = spec.move === 'walk' ? 0 : 7;
          }
        } else if (b.step === 1) {
          const lx = leap ? b.lx : m.x, lz = leap ? b.lz : m.z;
          b.ax = Math.max(-1, Math.min(1, (lx - m.x) / 24));
          b.az = Math.max(-1, Math.min(1, (lz - m.z) / 24));
          b.ay = Math.max(0.15, Math.min(1, a.radius / 16));
          const dropVy = leap ? -34 : -22;
          vy = dropVy;
          if (leap) { m.vy = dropVy; m.vx *= 0.65; m.vz *= 0.65; }
          const gy = groundY(w, m.x, m.z, m.y + 2);
          if ((spec.move === 'walk' && m.onGround) || (spec.move !== 'walk' && m.y + vy * dt <= gy + 0.35) || b.t > a.windup + 1.6) {
            if (spec.move !== 'walk') { m.y = Math.max(gy + 0.1, Math.min(m.y, gy + 0.35)); m.vy = 0; vy = 0; }
            else { m.vy = 0; }
            b.step = 2; b.strike = 1; b.ax = gy; b.ay = b.t; realm.sound('slam', 1, leap ? 0.85 : 1, m.x, m.y, m.z);
            realm.burst(BURST.slamRing, m.x, gy + 0.2, m.z, a.radius);
            // each player once, at the impact
            for (const q of TG) {
              if (!m.active) break;
              const qb = q.body, qd = flat(qb.x, qb.z, m.x, m.z);
              sim.sink.emit({ p: q.slot }, ['k', leap ? Math.max(0.25, 0.95 - qd * 0.04) : Math.max(0.2, 0.9 - qd * 0.05)]);
              if (qd < a.radius && Math.abs(qb.y - gy) < 2.6 && qb.onGround) strike(realm, m, q, a.dmg * dmgMul, 10);
            }
            if (a.ring && m.active) for (let i = 0; i < a.ring[1]; i++) { const an = (i / a.ring[1]) * 6.283; shoot(realm, m, a.ring[0], m.x, gy + 0.9, m.z, Math.cos(an), 0, Math.sin(an), a.dmg * 0.7 * dmgMul); }
            if (a.floorBurn && m.active) {
              if (b.burnT <= 0) b.burnTick = 0.45;
              b.burnT = Math.max(b.burnT, a.floorBurn);
            }
          }
        } else if (b.step >= 2) {
          const done = b.step - 1;
          if (done < waves && b.t >= b.ay + done * 0.25) {
            const gy = b.ax, r = a.radius + done * 2.5;
            b.step++; b.strike = 1; realm.sound('slam', 0.9, 1.15 + done * 0.1, m.x, gy, m.z);
            realm.burst(BURST.slamRing, m.x, gy + 0.2, m.z, r);
            for (const q of TG) {
              if (!m.active) break;
              const qb = q.body, qd = flat(qb.x, qb.z, m.x, m.z);
              sim.sink.emit({ p: q.slot }, ['k', Math.max(0.25, 0.85 - qd * 0.04)]);
              if (qd < r && Math.abs(qb.y - gy) < 2.6 && qb.onGround) strike(realm, m, q, a.dmg * 0.85 * dmgMul, 9);
            }
            if (a.ring && m.active) {
              const off = (done % 2) * (Math.PI / a.ring[1]);
              for (let i = 0; i < a.ring[1]; i++) { const an = (i / a.ring[1]) * 6.283 + off; shoot(realm, m, a.ring[0], m.x, gy + 0.9, m.z, Math.cos(an), 0, Math.sin(an), a.dmg * 0.7 * dmgMul); }
            }
          } else if (done >= waves && b.t > b.ay + (waves - 1) * 0.25 + 0.35) end(m.def.key === 'b_colossus' ? (waves >= 2 ? 0.35 : 0.22) : (a.floorBurn || waves >= 2 ? 0.32 : 0.14));
        }
        break;
      }
      case 'volley': {
        const bursts = a.bursts ?? 1, gap = a.gap ?? 0.3;
        if (b.t < 0.5) { wn = b.t / 0.5; telegraph(); }
        else if (b.step < bursts && b.t >= 0.5 + b.step * gap) {
          b.step++; b.strike = 1; b.ax = dx / cd3; b.ay = cdy / cd3; b.az = dz / cd3; realm.sound('shoot', 0.9, 0.7, m.x, m.y, m.z);
          const base = Math.atan2(b.ax, b.az);
          for (let i = 0; i < a.n; i++) { const an = base + (a.n === 1 ? 0 : (i / (a.n - 1) - 0.5) * a.spread * 2), ch = Math.cos(Math.asin(Math.max(-0.9, Math.min(0.9, b.ay)))); shoot(realm, m, a.proj, cx, cy, cz, Math.sin(an) * ch, b.ay, Math.cos(an) * ch, a.dmg * dmgMul); }
        } else if (b.step >= bursts && b.t > 0.5 + bursts * gap + 0.3) end();
        break;
      }
      case 'spiral': {
        if (b.t < 0.6) { wn = b.t / 0.6; telegraph(); }
        else if (b.t < 0.6 + a.dur) {
          wn = 0.6; if (b.step === 0) b.strike = 1;
          const sp = 13 + b.rage * 4;
          const n = Math.floor((b.t - 0.6) / 0.13);
          while (b.step <= n) {
            const base = b.step * 0.13 * a.spin;
            for (let i = 0; i < a.arms; i++) {
              const an = base + (i / a.arms) * 6.283;
              shoot(realm, m, a.proj, cx, flatY, cz, Math.sin(an), flatDy, Math.cos(an), a.dmg * dmgMul, sp);
              if (a.counter) {
                const an2 = -base + Math.PI / a.arms + (i / a.arms) * 6.283;
                shoot(realm, m, a.proj, cx, flatY, cz, Math.sin(an2), flatDy, Math.cos(an2), a.dmg * dmgMul, sp);
              }
            }
            if (b.step % 3 === 0) realm.sound('shoot', 0.4, 1.4, m.x, m.y, m.z);
            b.step++;
          }
        } else end();
        break;
      }
      case 'rain': {
        if (b.step === 0) {
          b.step = 1; realm.sound('summon', 0.8, 0.6, m.x, m.y, m.z);
          const pi = RAIN_PROJ.indexOf(a.proj);
          const mk: ['mk', number, ...number[]] = ['mk', m.id];
          for (let i = 0; i < a.n; i++) { const an = rnd() * 6.283, r = i === 0 ? 0 : Math.sqrt(rnd()) * a.radius, mx = p.x + Math.cos(an) * r, mz = p.z + Math.sin(an) * r; b.marks.push(mx, mz, 0.85 + i * 0.07, pi, a.dmg, 0); mk.push(mx, mz, 0.85 + i * 0.07); }
          sim.sink.emit({ dim: realm.dim }, mk);
        }
        telegraph();
        // arms go up while the marks gather and come down as the first strike lands
        if (b.t < WIND.rain) wn = b.t / WIND.rain; else if (b.step === 1) {
          b.step = 2; b.strike = 1;
          if (a.floorBurn) { if (b.burnT <= 0) b.burnTick = 0.45; b.burnT = Math.max(b.burnT, a.floorBurn); }
        }
        if (b.t > 0.9 + a.n * 0.07) end();
        break;
      }
      case 'ring': {
        const waves = a.waves ?? 1, gap = 0.24, sp = 14 + b.rage * 4;
        if (b.t < 0.55) { wn = b.t / 0.55; telegraph(); }
        else if (b.step < waves && b.t >= 0.55 + b.step * gap) {
          if (b.step === 0) b.ax = b.orbit;
          const off = (b.step % 2) * (Math.PI / a.n);
          b.step++; b.strike = 1; realm.sound('shoot', 1, 0.5 + (b.step - 1) * 0.1, m.x, m.y, m.z);
          for (let i = 0; i < a.n; i++) { const an = (i / a.n) * 6.283 + b.ax + off; shoot(realm, m, a.proj, cx, flatY, cz, Math.sin(an), flatDy, Math.cos(an), a.dmg * dmgMul, sp); }
          if (b.step >= waves) end();
        } else if (b.step < waves) { wn = 0.6; telegraph(); }
        break;
      }
      case 'summon': {
        if (b.t < 0.7) { wn = b.t / 0.7; telegraph(); }
        else {
          b.strike = 1; realm.sound('summon', 1, 0.8, m.x, m.y, m.z);
          let up = 0;
          // the deep kind comes to the eighth only at night: by day the sun would undo it at once (plan C row 12)
          if (realm.mobs.count((q) => q.def.key === a.mob) < 7 && (a.mob !== 'moonspawn' || sim.isNight())) for (let i = 0; i < a.n; i++) { const an = rnd() * 6.283, sx = m.x + Math.cos(an) * (m.hw + 2.5), sz = m.z + Math.sin(an) * (m.hw + 2.5); const s = realm.mobs.spawn(a.mob, sx, groundY(w, sx, sz, m.y + 4) + 0.1, sz); if (s) { up++; s.event = true; s.of = m.id; s.dmgMul = dmgMul; realm.burst(BURST.summoned, sx, s.y + 0.1, sz, 0x9aff6a); } }
          if (up && m.def.key === 'b_sporemother' && a.mob === 'sporeling' && realm.players.some((q) => active(q) && Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z) <= 12)) sim.codex.eightOnce('b_sporemother');
          if (up && m.def.key === 'b_luminarch' && a.mob === 'shardling' && b.phase === spec.phases.length - 1 && a === spec.phases[b.phase].enter) sim.codex.eightOnce('b_luminarch');
          end();
        }
        break;
      }
      case 'teleport': {
        if (b.t < 0.45) { wn = b.t / 0.45; telegraph(); m.scale = Math.max(0.2, 1 - b.t * 1.8); }
        else if (b.step === 0) {
          b.step = 1; realm.sound('teleport', 0.9, 1, m.x, m.y, m.z);
          const an0 = rnd() * 6.283, r0 = 7 + rnd() * 4;
          // like the hover target, a jump stays over the arena floor and under its roof
          const ax = b.altar[0] + 0.5, az = b.altar[2] + 0.5, nearAltar = Math.hypot(p.x - ax, p.z - az) < 22;
          const clamp = (x: number, z: number): [number, number] => {
            const ar = Math.hypot(x - ax, z - az);
            return ar > 11 && nearAltar ? [ax + ((x - ax) / ar) * 11, az + ((z - az) / ar) * 11] : [x, z];
          };
          let [tx, tz] = clamp(p.x + Math.cos(an0) * r0, p.z + Math.sin(an0) * r0);
          let gy = floorNear(w, tx, tz, p.y);
          if (spec.move === 'walk') {
            let ok = walkSpot(w, tx, tz, p.y, m.h);
            for (const r of [r0, 4]) {
              for (let k = 0; k < 16 && ok === null; k++) {
                if (r === r0 && k === 0) continue;
                const an = an0 + (k / 16) * 6.283;
                const [cx2, cz2] = clamp(p.x + Math.cos(an) * r, p.z + Math.sin(an) * r);
                const g = walkSpot(w, cx2, cz2, p.y, m.h);
                if (g !== null) { tx = cx2; tz = cz2; ok = g; }
              }
            }
            if (ok === null) {
              for (const [fx, fz] of [[m.x, m.z], [p.x, p.z], [ax, az]] as const) {
                const g = walkSpot(w, fx, fz, p.y, m.h);
                if (g !== null) { tx = fx; tz = fz; ok = g; break; }
              }
            }
            if (ok !== null) gy = ok;
            else { tx = m.x; tz = m.z; gy = m.y - 0.1; }
          }
          m.x = tx; m.z = tz;
          m.y = gy + (spec.move === 'walk' ? 0.1 : Math.max(0.4, Math.min(3.4 + b.rage * 1.4, roofY(w, m.x, m.z, gy) - 0.3 - m.h - gy)));
          px = m.x; pz = m.z; m.yaw = Math.atan2(p.x - m.x, p.z - m.z); m.ry = m.yaw; m.tpn++;
          realm.burst(BURST.teleport, m.x, m.y, m.z, m.h);
          const ringAfter = a.ringAfter ?? (m.def.key === 'b_warden' && b.phase >= 1 ? (['wardenorb', 10 + b.phase * 2] as const) : null);
          if (ringAfter) {
            b.strike = 1;
            realm.sound('slam', 0.85, 1.15, m.x, gy, m.z);
            realm.burst(BURST.slamRing, m.x, gy + 0.2, m.z, 6.5);
            sim.sink.emit({ dim: realm.dim }, ['k', 0.35]);
            const sp = 14 + b.rage * 4, ry = Math.max(m.y + 1, p.y + 0.9);
            const rdy = spec.move === 'walk' ? 0 : Math.max(-0.6, Math.min(0, (p.y + 0.9 - ry) / Math.max(Math.hypot(p.x - m.x, p.z - m.z), 4)));
            for (let i = 0; i < ringAfter[1]; i++) {
              const an = (i / ringAfter[1]) * 6.283 + b.orbit;
              shoot(realm, m, ringAfter[0], m.x, ry, m.z, Math.sin(an), rdy, Math.cos(an), m.def.dmg * 0.72 * dmgMul, sp);
            }
          }
        } else {
          m.scale = Math.min(1, m.scale + dt * 4);
          if (m.scale >= 1) { end(); if (m.def.key === 'b_warden' || m.def.key === 'b_hart' || m.def.key === 'b_abyssal' || m.def.key === 'b_seraph') b.cd = 0.15; }
        }
        break;
      }
      case 'beam': {
        const beams = a.beams ?? 1;
        if (spec.move === 'hover') {
          const gy = floorNear(w, m.x, m.z, p.y), top = roofY(w, m.x, m.z, gy);
          let ty = Math.max(gy + 4.4 + b.rage * 2.2, p.y + 3.4);
          if (ty + m.h > top - 0.3) ty = Math.max(gy + 0.4, top - 0.3 - m.h);
          vy = Math.max(-6, Math.min(8, (ty - m.y) * 2.5));
        }
        if (b.t < a.windup) {
          wn = b.t / a.windup;
          if (beams > 1) {
            if (b.t <= dt * 1.5 || wn < 0.75) {
              const tilt = Math.max(-0.55, Math.min(-0.12, cdy / Math.max(dist, 8)));
              const horiz = Math.sqrt(Math.max(0.05, 1 - tilt * tilt));
              const ang0 = Math.atan2(dx, dz) + (beams >= 4 ? Math.PI / beams : 0);
              b.ax = Math.sin(ang0) * horiz; b.ay = tilt; b.az = Math.cos(ang0) * horiz;
            }
          } else if (b.t <= dt * 1.5 || wn < 0.85) { b.ax = dx / cd3; b.ay = cdy / cd3; b.az = dz / cd3; }
          b.fxm |= FXM.sight;
        } else if (b.t < a.windup + a.dur) {
          wn = 1; if (b.step === 0) { b.strike = 1; realm.sound('magic', 0.85, 0.45, m.x, m.y, m.z); sim.sink.emit({ dim: realm.dim }, ['k', beams > 1 ? 0.38 : 0.32]); }
          if (beams > 1) {
            const spinDir = b.phase % 2 === 1 ? 1 : -1;
            const spinRate = beams >= 6 ? 0.62 + b.rage * 0.36 : 0.75 + b.rage * 0.45;
            const ang = Math.atan2(b.ax, b.az) + dt * spinRate * spinDir;
            const targetTilt = Math.max(-0.55, Math.min(-0.1, cdy / Math.max(dist, 9)));
            const ay = b.ay + (targetTilt - b.ay) * Math.min(1, dt * 2.5);
            const horiz = Math.sqrt(Math.max(0.05, 1 - ay * ay));
            b.ax = Math.sin(ang) * horiz; b.ay = ay; b.az = Math.cos(ang) * horiz;
            const stepGap = beams >= 6 ? 0.1 : beams >= 4 ? 0.085 : 0.065;
            const n = Math.floor((b.t - a.windup) / stepGap);
            while (b.step <= n) {
              const baseAng = Math.atan2(b.ax, b.az), h = Math.hypot(b.ax, b.az) || 1;
              for (let bi = 0; bi < beams; bi++) {
                const ban = baseAng + (bi / beams) * 6.2831853;
                shoot(realm, m, a.proj, cx, cy, cz, Math.sin(ban) * h, b.ay, Math.cos(ban) * h, a.dmg * dmgMul, 44, 'loose');
              }
              if (b.step > 0 && b.step % 6 === 0) sim.sink.emit({ dim: realm.dim }, ['k', 0.16]);
              b.step++;
            }
          } else {
            // the beam swings toward the player at a limited rate, so strafing beats it
            const k = Math.min(1, dt * 1.45), tx = dx / cd3, ty = cdy / cd3, tz = dz / cd3;
            b.ax += (tx - b.ax) * k; b.ay += (ty - b.ay) * k; b.az += (tz - b.az) * k;
            const l = Math.hypot(b.ax, b.ay, b.az) || 1; b.ax /= l; b.ay /= l; b.az /= l;
            const n = Math.floor((b.t - a.windup) / 0.045);
            while (b.step <= n) {
              shoot(realm, m, a.proj, cx, cy, cz, b.ax, b.ay, b.az, a.dmg * dmgMul, 44, 'loose');
              if (b.step > 0 && b.step % 6 === 0) sim.sink.emit({ dim: realm.dim }, ['k', 0.14]);
              b.step++;
            }
          }
          if (rnd() < dt * 9) realm.sound('magic', 0.55, 0.5, m.x, m.y, m.z);
        } else end(beams >= 4 ? 0.36 : 0.28);
        break;
      }
      case 'burrow': {
        const gy = groundY(w, m.x, m.z, p.y + 10);
        if (b.t < 0.55) { wn = b.t / 0.55; vy = -17; b.openT = 0; }
        else if (b.t < 1.55) {
          // travel under the player; the dust trail on the surface is the warning
          const ex = p.x - m.x, ez = p.z - m.z, el = Math.hypot(ex, ez) || 1;
          vx = (ex / el) * Math.min(22, el * 7); vz = (ez / el) * Math.min(22, el * 7); vy = (gy - 7 - m.y) * 5;
          b.fxm |= FXM.burrowDust;
          if (b.step === 0 && b.t > 1.2) {
            b.step = 1; b.auxT = 0;
            if (el > 0.4) { b.ax = ex / el; b.az = ez / el; } else { b.ax = Math.cos(b.orbit); b.az = Math.sin(b.orbit); }
            b.ay = 0;
            realm.sound('growl', 1, 0.4, m.x, gy, m.z); sim.sink.emit({ p: pl.slot }, ['k', 0.25]);
          }
        } else if (b.t < 2.85) {
          const arcHoriz = Math.hypot(b.ax, b.az) > 0.1;
          const fx = arcHoriz ? b.ax : Math.cos(b.orbit), fz = arcHoriz ? b.az : Math.sin(b.orbit);
          vx = fx * 14; vz = fz * 14;
          vy = b.t < 2.25 ? 36 : -30;
          b.openT = 1; m.yaw = Math.atan2(vx, vz);
          if (b.step === 1 && m.y > gy - 1) {
            b.step = 2; b.strike = 1; m.vy = Math.max(m.vy, 36);
            realm.sound('slam', 1, 1.2, m.x, gy, m.z); sim.sink.emit({ p: pl.slot }, ['k', 0.58]);
            if (m.def.key === 'b_maw' && sim.codex.broughtUp(realm, m, 'dune_mite')) sim.codex.eightOnce('b_maw');
            realm.burst(BURST.eruption, m.x, gy + 0.3, m.z);
            if (a.ring) {
              for (let i = 0; i < a.ring[1]; i++) { const an = (i / a.ring[1]) * 6.283; shoot(realm, m, a.ring[0], m.x, gy + 1, m.z, Math.cos(an), 0.15, Math.sin(an), a.dmg * 0.6 * dmgMul); }
              if (b.rage > 0.3) {
                const off = Math.PI / a.ring[1];
                for (let i = 0; i < a.ring[1]; i++) { const an = (i / a.ring[1]) * 6.283 + off; shoot(realm, m, a.ring[0], m.x, gy + 1.3, m.z, Math.cos(an), 0.38, Math.sin(an), a.dmg * 0.6 * dmgMul, 19); }
              }
            }
          }
          if (b.step >= 2 && m.y > gy + 5) {
            b.auxT += dt;
            if (b.auxT >= 0.15) {
              b.auxT -= 0.15;
              for (let k = 0; k < 2; k++) {
                const rdx = p.x - m.x + (rnd() - 0.5) * 7, rdy = p.y + 0.8 - m.y, rdz = p.z - m.z + (rnd() - 0.5) * 7;
                const rl = Math.hypot(rdx, rdy, rdz) || 1;
                shoot(realm, m, 'sandball', m.x, m.y, m.z, rdx / rl, rdy / rl, rdz / rl, a.dmg * 0.55 * dmgMul, 19);
              }
              realm.sound('shoot', 0.5, 0.8, m.x, m.y, m.z);
            }
          }
          if (b.step === 2 && b.t >= 2.25 && m.y <= gy + 0.8) {
            b.step = 3;
            realm.sound('slam', 0.9, 0.9, m.x, gy, m.z);
            realm.burst(BURST.eruption, m.x, gy + 0.3, m.z);
            sim.sink.emit({ p: pl.slot }, ['k', 0.4]);
          }
          for (const q of TG) if (m.active && Math.abs(q.body.x - m.x) < 1.9 && Math.abs(q.body.z - m.z) < 1.9 && Math.abs(q.body.y - m.y) < 3.2) strike(realm, m, q, a.dmg * dmgMul, 10);
        } else { b.openT = 0.3; end(a.ring ? 0.3 : 0.2); }
        break;
      }
      case 'vortex': {
        const isBurrow = spec.move === 'burrow';
        const gy = isBurrow ? groundY(w, m.x, m.z, p.y + 10) : floorNear(w, m.x, m.z, p.y);
        b.ay = Math.min(1, a.radius / 24);
        b.orbit += dt * (b.t < 0.65 ? 2.8 : isBurrow ? 5.4 : 4.8);
        b.ax = Math.cos(b.orbit * 2); b.az = Math.sin(b.orbit * 2);
        if (b.t < 0.65) {
          wn = b.t / 0.65; telegraph();
          if (b.step === 0) {
            b.step = 1; b.auxT = 0; b.lx = p.x; b.lz = p.z;
            realm.sound(isBurrow ? 'growl' : 'roar', 0.85, isBurrow ? 0.45 : 1.35, m.x, m.y, m.z);
          }
          const r0 = isBurrow ? 4.5 : 3.2;
          const tx = b.lx + Math.cos(b.orbit) * r0, tz = b.lz + Math.sin(b.orbit) * r0, ty = isBurrow ? gy - 0.5 : gy + 7.5;
          const ex = tx - m.x, ey = ty - m.y, ez = tz - m.z, el = Math.hypot(ex, ey, ez) || 1, sp = Math.min(speed * 1.4, el * 3);
          vx = (ex / el) * sp; vy = isBurrow ? (ty - m.y) * 5 : (ey / el) * sp; vz = (ez / el) * sp;
          m.yaw = Math.atan2(vx, vz);
          if (isBurrow) { b.openT = 0.7; b.fxm |= FXM.burrowDust | FXM.weaveDust; }
        } else if (b.t < 0.65 + a.dur) {
          wn = 1; b.fxm |= FXM.telegraph;
          if (b.step === 1) {
            b.step = 2; b.strike = 1;
            realm.sound(isBurrow ? 'slam' : 'thunder', 0.9, isBurrow ? 0.85 : 1.25, m.x, m.y, m.z);
            realm.burst(BURST.slamRing, isBurrow ? b.lx : m.x, gy + 0.3, isBurrow ? b.lz : m.z, a.radius * 0.6);
            if (isBurrow) realm.burst(BURST.eruption, b.lx, gy + 0.3, b.lz);
            sim.sink.emit({ dim: realm.dim }, ['k', 0.42]);
          }
          // burrower churns half-submerged around a quicksand sinkhole; flyer spirals high above the cyclone eye
          const rAct = isBurrow ? 4.0 : 2.2;
          const tx = b.lx + Math.cos(b.orbit) * rAct, tz = b.lz + Math.sin(b.orbit) * rAct;
          const ty = isBurrow ? gy - 0.5 + Math.sin(b.t * 5) * 0.35 : gy + 6.5 + Math.sin(b.t * 4) * 0.8;
          const ex = tx - m.x, ey = ty - m.y, ez = tz - m.z, el = Math.hypot(ex, ey, ez) || 1, sp = Math.min(speed * 1.5, el * 4);
          vx = (ex / el) * sp; vy = isBurrow ? (ty - m.y) * 6 : (ey / el) * sp; vz = (ez / el) * sp;
          m.yaw = Math.atan2(vx, vz);
          if (isBurrow) { b.openT = 0.85; b.fxm |= FXM.burrowDust | FXM.weaveDust; }
          // real suction physics pulling players within a.radius into the spinning funnel/sinkhole
          const pullX = isBurrow ? b.lx : m.x, pullZ = isBurrow ? b.lz : m.z;
          for (const q of TG) {
            const qb = q.body, qdx = pullX - qb.x, qdz = pullZ - qb.z, d = Math.hypot(qdx, qdz);
            if (d > 0.6 && d < a.radius) {
              const nx = qdx / d, nz = qdz / d;
              const f = (1 - d / a.radius) * 0.65 + 0.35;
              const pullF = a.pull * f * dt;
              qb.kbx += (nx - nz * 0.28) * pullF;
              qb.kbz += (nz + nx * 0.28) * pullF;
              if (!isBurrow && d < a.radius * 0.45 && qb.onGround && qb.vy < 3.5) qb.vy += 4.2 * dt;
              q.speedBudget = Math.max(q.speedBudget, Math.min(q.speedBudget + pullF * 0.5, 16));
            }
          }
          // curved swirling projectile bursts every 0.26s + eye-of-vortex crush
          b.auxT += dt;
          if (b.auxT >= 0.26) {
            b.auxT -= 0.26;
            const nBlades = isBurrow ? 4 : 4 + (b.phase >= 2 ? 2 : b.phase >= 1 ? 1 : 0);
            const base = b.orbit * 2.2;
            for (let i = 0; i < nBlades; i++) {
              const an = base + (i / nBlades) * 6.2831853;
              const sx = m.x + Math.cos(an) * 1.8, sz = m.z + Math.sin(an) * 1.8;
              const fang = an + 0.52;
              if (isBurrow) {
                shoot(realm, m, a.proj, sx, gy + 0.8, sz, Math.cos(fang), 0.32 + (i & 1) * 0.12, Math.sin(fang), a.dmg * dmgMul, 16 + b.rage * 3);
              } else {
                shoot(realm, m, a.proj, sx, flatY, sz, Math.cos(fang), flatDy * 0.7, Math.sin(fang), a.dmg * dmgMul, 18 + b.rage * 4);
              }
            }
            realm.sound('shoot', 0.5, isBurrow ? 0.85 : 1.35, m.x, m.y, m.z);
            if ((b.step & 1) === 0) {
              sim.sink.emit({ dim: realm.dim }, ['k', 0.14]);
              for (const q of TG) {
                if (!m.active) break;
                if (flat(q.body.x, q.body.z, pullX, pullZ) < 2.6) strike(realm, m, q, a.dmg * 0.75 * dmgMul, 4, 'weight');
              }
            }
            b.step++;
          }
        } else { if (isBurrow) b.openT = 0.3; end(0.28); }
        break;
      }
      case 'lanceWall': {
        const isWarden = m.def.key === 'b_warden';
        const waves = a.waves ?? 1, wave = Math.floor(b.step / 64), sub = b.step % 64;
        if (sub === 0) {
          // summon a.n floating lance gates in a high-altitude crescent around the player
          const tx = p.x, ty = p.y + 1.0, tz = p.z;
          const baseAng = Math.atan2(m.z - p.z, m.x - p.x) + ((wave & 1) === 0 ? 0.55 : -0.55);
          b.aux.length = 0;
          const mk: ['mk', number, ...number[]] = ['mk', m.id];
          for (let i = 0; i < a.n; i++) {
            const u = a.n === 1 ? 0.5 : i / (a.n - 1);
            const an = baseAng + (u - 0.5) * 2.3;
            const rad = 11.5 + Math.sin(u * Math.PI) * 2.5;
            const ox = tx + Math.cos(an) * rad, oz = tz + Math.sin(an) * rad;
            const ogy = floorNear(w, ox, oz, p.y), otop = roofY(w, ox, oz, ogy);
            const oy = Math.min(p.y + 4.2 + Math.sin(u * Math.PI) * 2.8, Math.max(ogy + 1.4, otop - 0.8));
            const ldx = tx - ox, ldy = ty - oy, ldz = tz - oz, ll = Math.hypot(ldx, ldy, ldz) || 1;
            b.aux.push(ox, oy, oz, ldx / ll, ldy / ll, ldz / ll);
            mk.push(ox, oz, 0.65 + i * 0.04);
            realm.burst(BURST.puff, ox, oy, oz, 5, isWarden ? ((i & 1) ? 0x6ab8f6 : 0xd0e6ff) : ((i & 1) ? 0x5ef4ff : 0xff70d8));
          }
          sim.sink.emit({ dim: realm.dim }, mk);
          realm.sound('magic', 0.88, 1.35 + wave * 0.16, m.x, m.y, m.z);
          realm.sound('bell', isWarden ? 0.92 : 0.35, isWarden ? 0.78 + wave * 0.14 : 1.85 + wave * 0.2, m.x, m.y, m.z);
          b.ax = dx / d3; b.ay = dy / d3; b.az = dz / d3;
          b.step = wave * 64 + 1;
        }
        if (b.t < 0.65) {
          wn = b.t / 0.65; telegraph();
        } else {
          wn = 1;
          const fired = Math.max(0, (b.step % 64) - 1);
          const want = Math.min(a.n, Math.floor((b.t - 0.65) / 0.04) + 1);
          for (let f = fired; f < want; f++) {
            const o = f * 6;
            if (o + 5 < b.aux.length) {
              const ox = b.aux[o], oy = b.aux[o + 1], oz = b.aux[o + 2];
              shoot(realm, m, a.proj, ox, oy, oz, b.aux[o + 3], b.aux[o + 4], b.aux[o + 5], a.dmg * dmgMul, isWarden ? 24 : 28);
              realm.burst(BURST.puff, ox, oy, oz, 4, 0xffffff);
              if (f === 0) {
                b.strike = 1;
                sim.sink.emit({ dim: realm.dim }, ['k', 0.22]);
                if (isWarden) realm.sound('bell', 0.65, 1.05 + wave * 0.15, m.x, m.y, m.z);
              }
              if ((f & 1) === 0) realm.sound('magic', 0.55, 1.5 + f * 0.04, ox, oy, oz);
            }
            b.step = wave * 64 + 1 + (f + 1);
          }
          if ((b.step % 64) - 1 >= a.n && b.t >= 0.65 + a.n * 0.04 + 0.24) {
            if (wave + 1 < waves) { b.step = (wave + 1) * 64; b.t = 0; }
            else end(waves >= 2 ? 0.3 : 0.2);
          }
        }
        break;
      }
      case 'crossGrid': {
        const isWarden = m.def.key === 'b_warden';
        const waves = a.waves ?? 1, waveGap = 0.72, delay = 0.68;
        telegraph();
        wn = Math.min(1, b.t / 0.55);
        if (b.step < waves && b.t >= 0.25 + b.step * waveGap) {
          const wv = b.step, s = a.spacing, pi = RAIN_PROJ.indexOf(a.proj);
          const mk: ['mk', number, ...number[]] = ['mk', m.id];
          const addNode = (mx: number, mz: number): void => {
            b.marks.push(mx, mz, delay, pi, a.dmg, HARM_LOOSE);
            mk.push(mx, mz, delay);
          };
          if (wv === 2) {
            // Wave 3 grand orthogonal cross-hatch (10 nodes) centered on player
            for (const k of [-1.5, -0.5, 0.5, 1.5]) { addNode(p.x + k * s, p.z); addNode(p.x, p.z + k * s); }
            addNode(p.x - s, p.z - s); addNode(p.x + s, p.z + s);
          } else if ((wv & 1) === 0) {
            // Crisp X-aligned laser rows with geometric checkerboard safe pockets (8 nodes)
            for (const k of [-1.5, -0.5, 0.5, 1.5]) addNode(p.x + k * s, p.z);
            for (const k of [-1, 1]) { addNode(p.x + k * s, p.z - s); addNode(p.x + k * s, p.z + s); }
          } else {
            // Rotated 90-deg Z-aligned laser columns with geometric checkerboard safe pockets (8 nodes)
            for (const k of [-1.5, -0.5, 0.5, 1.5]) addNode(p.x, p.z + k * s);
            for (const k of [-1, 1]) { addNode(p.x - s, p.z + k * s); addNode(p.x + s, p.z + k * s); }
          }
          sim.sink.emit({ dim: realm.dim }, mk);
          b.ax = (wv & 1) === 0 ? 1 : 0; b.az = (wv & 1) === 0 ? 0 : 1; b.ay = Math.min(1, s / 8);
          b.strike = 1;
          realm.sound('magic', 0.85, 1.15 + wv * 0.22, m.x, m.y, m.z);
          realm.sound('bell', isWarden ? 0.95 : 0.36, isWarden ? 0.72 + wv * 0.16 : 1.6 + wv * 0.24, m.x, m.y, m.z);
          sim.sink.emit({ dim: realm.dim }, ['k', 0.2]);
          b.step++;
        }
        if (b.step >= waves && b.t >= 0.25 + (waves - 1) * waveGap + 0.85) end(waves >= 2 ? 0.28 : 0.18);
        break;
      }
      case 'gravityWell': {
        const isSpore = m.def.key === 'b_sporemother';
        const gy = floorNear(w, m.x, m.z, p.y), top = roofY(w, m.x, m.z, gy);
        let ty = gy + 3.4;
        if (ty + m.h > top - 0.3) ty = Math.max(gy + 0.4, top - 0.3 - m.h);
        b.ay = Math.min(1, a.radius / 24);
        vy = Math.max(-4, Math.min(4, (ty - m.y) * 2.5));
        if (b.t < 1.35) {
          wn = b.t / 1.35; telegraph();
          b.ax = Math.cos(b.t * 6); b.az = Math.sin(b.t * 6);
          if (b.step === 0) {
            b.step = 1; b.auxT = 0;
            realm.sound('portal', isSpore ? 0.8 : 1, isSpore ? 0.7 : 0.55, m.x, m.y, m.z);
            realm.sound('roar', 0.85, isSpore ? 0.55 : 0.45, m.x, m.y, m.z);
            sim.sink.emit({ dim: realm.dim }, ['k', isSpore ? 0.28 : 0.35]);
          }
          // suction pulling every player within a.radius inward (fair mycelial inhalation for Guhamāt, black-hole pull for Kālarātri)
          for (const q of TG) {
            const qb = q.body, qdx = m.x - qb.x, qdz = m.z - qb.z, d = Math.hypot(qdx, qdz);
            if (d > 0.75 && d < a.radius) {
              const f = isSpore
                ? ((1 - d / a.radius) * 0.5 + 0.5) * (0.55 + 0.65 * wn)
                : ((1 - d / a.radius) * 0.55 + 0.45) * (0.65 + 0.75 * wn);
              const pullF = a.pull * f * dt;
              qb.kbx += (qdx / d) * pullF;
              qb.kbz += (qdz / d) * pullF;
              q.speedBudget = Math.max(q.speedBudget, Math.min(q.speedBudget + pullF * 0.5, 18));
            }
          }
          // inward spiraling projectile ring toward the core
          const ringStep = isSpore ? 0.38 : 0.32;
          b.auxT += dt;
          if (b.auxT >= ringStep) {
            b.auxT -= ringStep;
            const rRing = Math.min(a.radius * 0.72, 12.5), base = b.t * 3.1, count = isSpore ? 5 : 6;
            for (let i = 0; i < count; i++) {
              const an = base + (i / count) * 6.2831853;
              const sx = m.x + Math.cos(an) * rRing, sz = m.z + Math.sin(an) * rRing;
              const inAng = an + Math.PI + 0.38;
              shoot(realm, m, a.proj, sx, flatY, sz, Math.cos(inAng), 0, Math.sin(inAng), a.dmg * (isSpore ? 0.5 : 0.55) * dmgMul, isSpore ? 13 : 15, 'loose');
            }
            realm.sound('magic', 0.65, 0.42 + wn * 0.35, m.x, m.y, m.z);
          }
        } else if (b.step === 1) {
          // gravity-reversal / spore-exhalation detonation
          b.step = 2; b.strike = 1;
          realm.sound('slam', 1, isSpore ? 0.75 : 0.5, m.x, m.y, m.z);
          realm.sound('thunder', isSpore ? 0.6 : 0.9, isSpore ? 0.75 : 0.55, m.x, m.y, m.z);
          realm.burst(BURST.slamRing, m.x, gy + 0.5, m.z, a.radius * (isSpore ? 0.65 : 0.75));
          sim.sink.emit({ dim: realm.dim }, ['k', isSpore ? 0.65 : 0.9]);
          const killR = a.radius * (isSpore ? 0.5 : 0.55), knock = isSpore ? 12 : 16;
          for (const q of TG) {
            if (!m.active) break;
            const qb = q.body, qd = flat(qb.x, qb.z, m.x, m.z);
            if (qd < killR && Math.abs(qb.y - m.y) < 8) {
              strike(realm, m, q, a.dmg * (isSpore ? 0.85 : 1) * dmgMul, knock, 'loose');
              const nx = qd > 0.1 ? (qb.x - m.x) / qd : 1, nz = qd > 0.1 ? (qb.z - m.z) / qd : 0;
              qb.kbx += nx * knock; qb.kbz += nz * knock;
            }
          }
          if (m.active) {
            const sp = (isSpore ? 15 : 20) + b.rage * 4, outN = isSpore ? 14 : 20;
            for (let i = 0; i < outN; i++) {
              const an = (i / outN) * 6.2831853 + b.orbit;
              const elev = (i & 1) ? 0.14 : flatDy;
              shoot(realm, m, a.proj, m.x, flatY, m.z, Math.cos(an), elev, Math.sin(an), a.dmg * (isSpore ? 0.62 : 0.72) * dmgMul, sp, 'loose');
            }
          }
        } else if (b.t >= 1.85) end(isSpore ? 0.38 : 0.32);
        break;
      }
      case 'voidRifts': {
        const isHart = m.def.key === 'b_hart';
        const windup = isHart ? 0.48 : 0.35, riftGap = isHart ? 0.48 : 0.42;
        if (b.t < windup) { wn = b.t / windup; telegraph(); }
        else {
          if (b.step < a.count) { wn = 0.8; telegraph(); }
          if (b.step < a.count && b.t >= windup + b.step * riftGap) {
            const r = b.step;
            const baseAng = Math.atan2(dz, dx) + ((r & 1) ? 1.1 : -1.1) + (r - 1) * 0.38;
            const sx = Math.cos(baseAng), sz = Math.sin(baseAng), pxN = -sz, pzN = sx;
            b.ax = sx; b.ay = 0; b.az = sz; b.strike = 1;
            realm.sound('growl', 0.9, 1.55 + r * 0.12, p.x, p.y, p.z);
            realm.sound('magic', 0.72, 0.75 + r * 0.1, m.x, m.y, m.z);
            const pi = RAIN_PROJ.indexOf(a.proj), delay = isHart ? 0.62 : 0.56, stepOff = isHart ? 4.4 : 4;
            const mk: ['mk', number, ...number[]] = ['mk', m.id];
            for (let k = 0; k < 4; k++) {
              const off = -1.5 * stepOff + k * stepOff;
              const rx = p.x + sx * off, rz = p.z + sz * off;
              b.marks.push(rx, rz, delay, pi, a.dmg, HARM_EDGE);
              mk.push(rx, rz, delay);
              const ry = Math.max(floorNear(w, rx, rz, p.y) + 1.0, p.y + 0.9);
              shoot(realm, m, a.proj, rx, ry, rz, pxN, 0, pzN, a.dmg * (isHart ? 0.6 : 0.68) * dmgMul, (isHart ? 17 : 19) + b.rage * 3, 'edge');
              shoot(realm, m, a.proj, rx, ry, rz, -pxN, 0, -pzN, a.dmg * (isHart ? 0.6 : 0.68) * dmgMul, (isHart ? 17 : 19) + b.rage * 3, 'edge');
            }
            sim.sink.emit({ dim: realm.dim }, mk);
            sim.sink.emit({ dim: realm.dim }, ['k', 0.28]);
            b.step++;
          }
          if (b.step >= a.count && b.t >= windup + (a.count - 1) * riftGap + 0.65) end(isHart ? 0.3 : 0.2);
        }
        break;
      }
      case 'judgementPillars': {
        const gy = floorNear(w, m.x, m.z, p.y), top = roofY(w, m.x, m.z, gy);
        let ty = gy + 4.8;
        if (ty + m.h > top - 0.3) ty = Math.max(gy + 0.4, top - 0.3 - m.h);
        vy = Math.max(-5, Math.min(6, (ty - m.y) * 2.5));
        if (b.t < 0.55) {
          wn = b.t / 0.55; telegraph();
          if (b.step === 0) {
            const nx = dist > 0.2 ? dx / dist : Math.sin(m.yaw), nz = dist > 0.2 ? dz / dist : Math.cos(m.yaw);
            const startD = Math.max(3, dist - Math.floor(a.count * 0.55) * 4);
            b.ax = nx; b.ay = 0; b.az = nz;
            b.lx = m.x + nx * startD; b.lz = m.z + nz * startD;
            realm.sound('horn', 0.9, 1.1, m.x, m.y, m.z);
            b.step = 1;
          }
        } else {
          const wave = b.step - 1;
          if (wave < a.count) { wn = 0.9; telegraph(); }
          if (wave < a.count && b.t >= 0.55 + wave * 0.24) {
            const fwdX = b.ax, fwdZ = b.az, latX = -fwdZ, latZ = fwdX;
            const rowX = b.lx + fwdX * (wave * 4), rowZ = b.lz + fwdZ * (wave * 4);
            const gapIdx = Math.floor(rnd() * 4) + 1;
            const pi = RAIN_PROJ.indexOf(a.proj), delay = 0.62;
            const mk: ['mk', number, ...number[]] = ['mk', m.id];
            for (let s = 0; s < 6; s++) {
              if (s === gapIdx) continue;
              const lat = (s - 2.5) * 3.2;
              const mx = rowX + latX * lat, mz = rowZ + latZ * lat;
              b.marks.push(mx, mz, delay, pi, a.dmg, HARM_FIRE);
              mk.push(mx, mz, delay);
            }
            sim.sink.emit({ dim: realm.dim }, mk);
            b.strike = 1;
            realm.sound('slam', 0.68, 1.35 + wave * 0.08, rowX, p.y, rowZ);
            sim.sink.emit({ dim: realm.dim }, ['k', 0.24]);
            b.step++;
          }
          if (b.step > a.count && b.t >= 0.55 + (a.count - 1) * 0.24 + 0.72) end(a.count >= 4 ? 0.34 : 0.26);
        }
        break;
      }
      case 'solarOrbital': {
        if (b.t < 0.55) {
          wn = b.t / 0.55; telegraph();
          b.ax = dx / d3; b.ay = dy / d3; b.az = dz / d3;
        } else {
          if (b.step < a.count) { wn = 0.85; telegraph(); }
          if (b.step < a.count && b.t >= 0.55 + b.step * 0.36) {
            const idx = b.step, side = (idx - (a.count - 1) * 0.5) * 2.6;
            const rx = -dz / (dist || 1), rz = dx / (dist || 1);
            const ox = cx + rx * side, oy = cy + 2.2, oz = cz + rz * side;
            const tdx = p.x - ox, tdy = p.y + 2.0 - oy, tdz = p.z - oz, tl = Math.hypot(tdx, tdy, tdz) || 1;
            const base = Math.atan2(tdx, tdz), pitchY = tdy / tl, ch = Math.cos(Math.asin(Math.max(-0.9, Math.min(0.9, pitchY))));
            for (let k = -1; k <= 1; k++) {
              const an = base + k * 0.14;
              shoot(realm, m, a.proj, ox, oy, oz, Math.sin(an) * ch, pitchY, Math.cos(an) * ch, a.dmg * 0.65 * dmgMul, 14, 'fire');
            }
            b.aux.push(ox, oy, oz, 0.9, a.dmg);
            b.strike = 1;
            realm.sound('summon', 0.85, 1.35 + idx * 0.1, ox, oy, oz);
            realm.burst(BURST.puff, ox, oy, oz, 8, 0xffd27a);
            b.step++;
          }
          // update slow-tracking solar flare cores and detonate in high-altitude airbursts at 0.9s
          for (let i = 0; i < b.aux.length; i += 5) {
            let sx = b.aux[i], sy = b.aux[i + 1], sz = b.aux[i + 2];
            const tx = p.x - sx, ty = p.y + 2.2 - sy, tz = p.z - sz, tl = Math.hypot(tx, ty, tz) || 1;
            const stepD = Math.min(tl, (9.5 + b.rage * 2.5) * dt);
            sx += (tx / tl) * stepD; sy += (ty / tl) * stepD; sz += (tz / tl) * stepD;
            b.aux[i] = sx; b.aux[i + 1] = sy; b.aux[i + 2] = sz;
            b.aux[i + 3] -= dt;
            if (i === 0) { const al = Math.hypot(sx - m.x, sy - m.y, sz - m.z) || 1; b.ax = (sx - m.x) / al; b.ay = (sy - m.y) / al; b.az = (sz - m.z) / al; }
            if (rnd() < dt * 8) realm.burst(BURST.puff, sx, sy, sz, 3, 0xffb838);
            if (b.aux[i + 3] <= 0) {
              const bdmg = b.aux[i + 4];
              realm.sound('slam', 0.9, 1.2, sx, sy, sz);
              realm.burst(BURST.slamRing, sx, sy, sz, 7.5);
              realm.burst(BURST.puff, sx, sy, sz, 10, 0xfff0a0);
              sim.sink.emit({ dim: realm.dim }, ['k', 0.36]);
              const sp = 18 + b.rage * 4;
              for (let k = 0; k < 10; k++) {
                const an = (k / 10) * 6.2831853 + b.orbit;
                const elev = (k & 1) ? 0.22 : -0.18;
                shoot(realm, m, a.proj, sx, sy, sz, Math.cos(an), elev, Math.sin(an), bdmg * 0.72 * dmgMul, sp, 'fire');
              }
              for (const q of TG) {
                if (!m.active) break;
                const qb = q.body;
                if (Math.hypot(qb.x - sx, qb.y + 0.9 - sy, qb.z - sz) < 4.2) strike(realm, m, q, bdmg * dmgMul, 11, 'fire');
              }
              b.aux.splice(i, 5); i -= 5;
              if (!m.active) break;
            }
          }
          if (b.step >= a.count && b.aux.length === 0 && b.t >= 0.55 + (a.count - 1) * 0.36 + 1.05) end(a.count >= 4 ? 0.34 : 0.26);
        }
        break;
      }
    }
  }

  // thorns may have killed it in an attack: onBossGone has run and nothing more of it may act
  if (!m.active) return;
  // ---- integrate ----
  if (spec.move === 'walk') {
    const k = Math.min(1, dt * 8);
    m.vx += (vx - m.vx) * k; m.vz += (vz - m.vz) * k; m.vy = Math.max(m.vy - 34 * dt, -40);
    if (m.hitH && m.onGround) m.vy = 11;
    moveBody(w, m, (m.vx + m.kbx) * dt, m.vy * dt, (m.vz + m.kbz) * dt);
    const wet = T_LIQUID[w.getBlock(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z))] === 1;
    m.stuck = m.hitH || wet || Math.abs(p.y - m.y) > 10 ? m.stuck + dt : 0;
    if (m.stuck > 2.5) {
      m.stuck = 0;
      const an0 = rnd() * 6.283, r0 = 3 + rnd() * 4;
      let tx = p.x + Math.cos(an0) * r0, tz = p.z + Math.sin(an0) * r0;
      let ok = walkSpot(w, tx, tz, p.y, m.h);
      for (const r of [r0, 4, 8]) {
        for (let k = 0; k < 16 && ok === null; k++) {
          if (r === r0 && k === 0) continue;
          const an = an0 + (k / 16) * 6.283, cx2 = p.x + Math.cos(an) * r, cz2 = p.z + Math.sin(an) * r;
          const g = walkSpot(w, cx2, cz2, p.y, m.h);
          if (g !== null) { tx = cx2; tz = cz2; ok = g; }
        }
      }
      if (ok === null) {
        for (const [fx, fz] of [[p.x, p.z], [b.altar[0] + 0.5, b.altar[2] + 0.5]] as const) {
          const g = walkSpot(w, fx, fz, p.y, m.h);
          if (g !== null) { tx = fx; tz = fz; ok = g; break; }
        }
      }
      if (ok !== null) {
        m.x = tx; m.z = tz; m.y = ok + 0.2; m.vy = 0;
        px = m.x; pz = m.z; m.ry = m.yaw; m.tpn++;
        realm.sound('teleport', 0.6, 0.6, m.x, m.y, m.z);
      }
    }
  } else {
    const k = Math.min(1, dt * 6);
    m.vx += (vx - m.vx) * k; m.vy += (vy - m.vy) * k; m.vz += (vz - m.vz) * k;
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
  }
  m.moving = Math.hypot(m.x - px, m.z - pz) / dt; m.anim += m.moving * dt * 0.9;
  // ---- body language for the renderer ----
  b.wind += (Math.min(1, wn) - b.wind) * Math.min(1, dt * 14);
  m.open += (b.openT - m.open) * Math.min(1, dt * 10);
  let pt = 0, rl = 0;
  const hv = Math.hypot(m.vx, m.vz);
  if (spec.move === 'burrow') pt = Math.max(-1.3, Math.min(1.3, Math.atan2(m.vy, hv + 0.01)));
  else if (spec.move === 'fly') {
    pt = Math.atan2(m.vy, hv + 2) * 0.85;
    let yr = m.yaw - b.lyaw; yr -= Math.round(yr / 6.2832) * 6.2832;
    rl = Math.max(-0.7, Math.min(0.7, (-yr / dt) * 0.35));
  } else if (spec.move === 'hover' && a && a.t === 'charge') pt = b.step % 2 === 1 ? 0.15 : -0.3;
  else if (a && a.t === 'slam' && a.leap) pt = b.t < a.windup ? -0.25 : b.step === 1 ? 0.45 : 0;
  b.lyaw = m.yaw;
  b.pitch += (pt - b.pitch) * Math.min(1, dt * 8); b.roll += (rl - b.roll) * Math.min(1, dt * 4);
  if (b.strike === 1 && spec.castSound && a && a.t !== 'volley' && a.t !== 'charge' && time - b.sndT > 1.2) { b.sndT = time; realm.sound(spec.castSound, 0.4, 1, m.x, m.y, m.z); }
  // heavy walkers shake the ground: one footfall each time the stride changes side
  if (spec.stomp && m.onGround && m.moving > 0.8) {
    const side = Math.sin(m.anim) >= 0 ? 1 : -1;
    if (side !== b.foot) {
      b.foot = side;
      if (time - b.sndT > 0.4) {
        b.sndT = time;
        const fx = m.x + Math.cos(m.yaw) * side * m.hw * 0.5, fz = m.z - Math.sin(m.yaw) * side * m.hw * 0.5;
        realm.burst(BURST.footfall, fx, m.y + 0.1, fz, m.hw);
        for (const q of TG) if (flat(q.body.x, q.body.z, m.x, m.z) < 16) sim.sink.emit({ p: q.slot }, ['k', spec.stomp]);
        realm.sound('slam', 0.2, 1.3, m.x, m.y, m.z);
      }
    }
  }
  // contact damage while not attacking
  if (m.atkCd <= 0) {
    let hit = false;
    for (const q of TG) { if (!m.active) return; const qb = q.body; if (Math.abs(qb.x - m.x) < m.hw + 0.5 && Math.abs(qb.z - m.z) < m.hw + 0.5 && qb.y < m.y + m.h && qb.y + qb.h > m.y) { hit = true; strike(realm, m, q, m.def.dmg * dmgMul, 7, creatureHarm(m.def.key).harm); } }
    if (hit) m.atkCd = 0.9;
  }
  // serpent body follows the head
  if (b.segs) followSegs(b.segs, m.x, m.y, m.z);
  if (m.y < -30) { m.y = p.y + 8; m.vy = 0; }
}
const RAIN_PROJ = ['rootspike', 'wardenorb', 'sporebomb', 'lightning', 'prismray', 'moonblade', 'cairnstar', 'sandball'];
