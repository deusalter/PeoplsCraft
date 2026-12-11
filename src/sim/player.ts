// One player as the simulation holds it.
import { BLOCKS, T_DAMAGE, T_LIQUID, T_SOLID } from '../data/blocks';
import { tx } from '../core/text';
import { type Item, item } from '../data/items';
import { type HarmKind, harmIndex } from '../data/harm';
import { BURN_S, LOOSE_S, applyPlayer, healStops, looseDef, sleptStates, sporeHit, tickPlayerStates } from './states';
import { oldPlanted } from './old';
import { inFight } from './known';
import { dawnPoints, knockMul, takenMul, tickSkills } from './skills';
import { isNight } from './clock';
import { endDig, endWindow } from './actions';
import { BURST } from './fx';
import { PlayerBody } from './body';
import { Inventory } from './inventory';
import type { Mob } from './mobs';
import type { Realm } from './realm';
import { PlayerStats } from './stats';
import { activeSetProc, evalBastionShock, evalCrucibleNova, evalDuelistBlink } from './setBonuses';
import { gainResonance } from './ultimates';
import { applyAuroraShroudRetaliation, auroraShroudDamageMul, consumeSolarAegis, exportActiveSkills } from './activeSkills';
import { exportAwakening } from './awakening';
import type { Sim } from './sim';
import { goHome, sendTp } from './travel';
import { SHOT, speedCap } from './rules';
import type { PlayerRecord } from './storage';

export const STALL_AFTER = 90, LINGER = 30;
/** Blocks a sleeper may shift before sleep ends. */
export const SLEEP_MOVE = 0.3;

export interface SimPlayer {
  /** Record id: the storage key, and the only key the sim uses to refer to a player from other state
   *  (`Mob.hitBy`, `Drop.owner`, `Proj.by`, minion `owner`, `shared.summons`, `shared.owed`). */
  readonly id: string;
  /** 1..250. A handle for this session only (fx scopes, messages). Never stored in state that can outlive the player's presence. */
  slot: number;
  name: string; local: boolean;
  online: boolean; epoch: number; stalled: boolean; lingerT: number; parked: boolean; unsaved: boolean;
  dim: 0 | 1 | 2;
  body: PlayerBody;
  inv: Inventory; stats: PlayerStats;
  /** `fly`: flight granted by the `fly` command; creative needs no grant. */
  modes: { creative: boolean; hidden: boolean; god: boolean; fly: boolean };
  bed: [number, number, number] | null;
  /** Last death as [dimension, x, y, z], until the player walks back to it. */
  deathAt: [number, number, number, number] | null;
  portalReturn: Record<number, [number, number, number]>;
  /** The last place the player stood on the ground. */
  safe: [number, number, number];
  mail: Item[];
  /** True from join or a loading teleport until the arrival is complete: the client has said its area is ready (`clientReady`),
   *  the footing is found and the last position has been sent. */
  loading: boolean; clientReady: boolean;
  /** Footing still to be found by land(): -1 none, else the kind of arrival (0 plain, 1 and 2 raise a return gate). */
  arriving: -1 | 0 | 1 | 2;
  /** Sent to a bed whose chunk was not loaded; the bed is checked on arrival. */
  pendingBed: boolean;
  retCheck: boolean;
  tp: number;
  sleeping: boolean;
  /** Where the body lay down: sleep ends when it is 0.3 blocks from here (7.10). Read only while `sleeping`. */
  sleepAt: [number, number, number] | null;
  embedded: { x: number; y: number; z: number; t: number } | null;
  recallT: number; hazardT: number; fullT: number; portalT: number; portalArmed: boolean;
  actCredit: number; useCredit: number; digCredit: number;
  dig: { x: number; y: number; z: number; id: number; bt: number; t0: number } | null;
  fallPeak: number; grounded: boolean; speedBudget: number; moveSeq: number; lastMoveTick: number;
  /** Tick the stored position dates from: the last accepted move, or the last sendTp. `speedBudget` refills from it. */
  moveOkTick: number;
  /** The base a rise is measured from: a height, and the tick it was taken at (far in the past when there is none). */
  riseY: number; riseTick: number;
  /** Jumps made in the air since the body last stood; each resets `fallPeak`, as the body's own does, up to the extra jumps the player has. */
  airJumps: number;
  /** Server-tracked active mobility anti-cheat state: remaining wing flight fuel (s), whether gliding (broadcast as PF_GLIDE),
   *  and the ticks until dash i-frames, dash cooldown, dive-slam cooldown, and launch-pad arc expire. */
  wingFuel: number; gliding: boolean; dashIframeTick: number; dashCdTick: number; slamCdTick: number; launchTick: number;
  /** 3-hit melee combo step (0 -> 1 -> 2 finisher) and tick of the last melee hit. */
  comboStep: 0 | 1 | 2; comboTick: number;
  /** Server-validated timed parry window end tick and cooldown tick (`KeyG` / `MV_PARRY`). */
  parryTick: number; parryCdTick: number;
  /** Rift-Step Prism blink cooldown tick, and Starlight Orbital Halo timer/damage/color. */
  blinkCdTick: number; haloT: number; haloDmg: number; haloColor: number; haloAcc: number;
  /** Armor set active proc cooldown tick and deterministic ranged-hit / magic-cast counters. */
  setProcCdTick: number; setHitN: number; setCastN: number;
  /** Weapon Resonance Ultimate charge (0..100), ridden 3D mount key, and Sky-Cable zipline ride end tick. */
  resCharge: number; mountKey: string | null; zipEndTick: number;
  /** The client has a window of any kind open. */
  uiOpen: boolean;
  /** The client says it is eating, drinking or drawing a bow (move flag bit 8); other players see the pose. */
  usingItem: boolean;
  /** Counts swings and attacks; its low two bits travel in the snapshot so other players see each one. */
  swingSeq: number;
  /** Tick of the last damage taken, far in the past when there was none: the `hurt` flash other players see,
   *  and the second in which the movement checks allow for a knock. */
  hurtTick: number;
  rtt: number;
  ackSeq: number; rngSeed: number; invDirty: boolean; statsDirty: boolean;
  /** Open window. Containers are named by cell only. */
  window: null | { mode: 'station' | 'chest' | 'forge' | 'shop' | 'bench'; station?: string; x?: number; y?: number; z?: number; npc?: string; mob?: number;
                   /** The Guide lies over it: it is kept, and ops act as with no window. */
                   covered?: boolean;
                   sold: { id: number; it: Item; price: number }[] };
  /** Joined without a record: this is the player's first visit. */
  fresh: boolean;
  /** The record was loaded with no health left; the death is announced when the player turns active. */
  deadOnJoin: boolean;
  /** Shown as a toast when the player next turns active. */
  arriveMsg: string;
  /** Seconds the body has stood still (`r3a`), counted by `tickSkills`. */
  stillT: number;
  /** Tick of the last blow the player struck on a creature or took from one (10.2, the fight rule); not saved. */
  fightT: number;
  /** The fire whose light the player was let into tonight (6.5), set by `fireNight` of src/sim/standing.ts; not saved. */
  fireNight?: string;
}

/** Online, loaded, landed and heard from: the only state in which a player is hurt, targeted or ticked. */
export const active = (p: SimPlayer): boolean => p.online && !p.loading && p.arriving < 0 && !p.stalled;
/** Flying is allowed: the `canFly` of rules.maxSpeed, and the only state in which a move's `flying` flag is believed. */
export const flightAllowed = (p: SimPlayer): boolean => p.modes.creative || p.modes.fly;

export function newPlayer(id: string, slot: number, name: string, local: boolean, body: PlayerBody): SimPlayer {
  return {
    id, slot, name, local, online: true, epoch: 1, stalled: false, lingerT: 0, parked: false, unsaved: false,
    dim: 0, body, inv: new Inventory(), stats: new PlayerStats(), modes: { creative: false, hidden: false, god: false, fly: false },
    bed: null, deathAt: null, portalReturn: {}, safe: [0, 0, 0], mail: [],
    loading: true, clientReady: false, arriving: -1, pendingBed: false, retCheck: false, tp: 0, sleeping: false, sleepAt: null, embedded: null,
    recallT: 0, hazardT: 0, fullT: 0, portalT: 0, portalArmed: true, actCredit: 0, useCredit: 0, digCredit: 0, dig: null,
    fallPeak: 0, grounded: false, speedBudget: 0, moveSeq: 0, lastMoveTick: 0, moveOkTick: 0, riseY: 0, riseTick: -1e9, airJumps: 0,
    wingFuel: 0, gliding: false, dashIframeTick: -1e9, dashCdTick: -1e9, slamCdTick: -1e9, launchTick: -1e9, comboStep: 0, comboTick: -1e9, parryTick: -1e9, parryCdTick: -1e9, blinkCdTick: -1e9, haloT: 0, haloDmg: 0, haloColor: 0x6ce8ff, haloAcc: 0, setProcCdTick: -1e9, setHitN: 0, setCastN: 0, resCharge: 0, mountKey: null, zipEndTick: -1e9, uiOpen: false, usingItem: false, swingSeq: 0, hurtTick: -1e9, rtt: 0,
    ackSeq: 0, rngSeed: 0, invDirty: false, statsDirty: false, window: null, fresh: true, deadOnJoin: false, arriveMsg: '', stillT: 0, fightT: -1e9,
  };
}

/** The persistent part of a player, detached from the live object. */
export function toRecord(p: SimPlayer, seen: number): PlayerRecord {
  const b = p.body;
  return {
    v: 1, id: p.id, name: p.name, seen, dim: p.dim, pos: { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch },
    inv: p.inv.serialize(), stats: p.stats.serialize(), bed: p.bed, deathAt: p.deathAt, portalReturn: p.portalReturn,
    safe: [p.safe[0], p.safe[1], p.safe[2]], arriving: p.arriving, pendingBed: p.pendingBed, recallT: p.recallT,
    modes: { ...p.modes }, mail: p.mail.map((it) => ({ ...it })), ...(p.retCheck ? { retCheck: true as const } : {}),
    activeSkills: exportActiveSkills(p),
    awakening: exportAwakening(p),
  };
}

/** A drop is under the player but the pack has no room for it. Throttled on its own timer so it never nags. */
export function warnFull(sim: Sim, p: SimPlayer): void {
  if (p.fullT > 0) return;
  p.fullT = 8;
  sim.sink.emit({ p: p.slot }, ['t', tx('toast:pack_full'), '#ff9a8a']); sim.sink.emit({ p: p.slot }, ['s', 'error', 0.4, 1]);
}

export function gainXp(sim: Sim, p: SimPlayer, n: number): void {
  const st = p.stats, ups = st.addXp(Math.round(n));
  // told in the step it is paid, with what the same kill puts in the pack (an older animal's share, dealt great remains)
  p.statsDirty = true;
  if (!ups) return;
  st.recompute(p.inv); st.hp = st.maxHp;
  sim.sink.emit({ p: p.slot }, ['n', tx('banner:level', { n: st.level }), tx('banner.sub:level'), '#c8f58a']);
  sim.sink.emit({ p: p.slot }, ['s', 'levelup', 1, 1]);
}

const VOID_RIFT_MOBS = new Set(['moonspawn', 'rift_ray', 'shardling', 'aether_wisp', 'elder_ray', 'elder_shard']);
function isBossOrVoidRift(sim: Sim, p: SimPlayer, from: Mob | null, cause: string, kind: HarmKind): boolean {
  if (p.dim === 2 || kind === 'loose' || cause === 'void') return true;
  if (from) {
    if (from.boss || from.def.boss || from.def.elder || VOID_RIFT_MOBS.has(from.def.key)) return true;
    const id = from.id;
    if (sim.voidBoss?.mobId === id || sim.solar?.mobId === id || sim.frostBoss?.mobId === id || sim.tempest?.mobId === id || sim.moonsword?.mobId === id) return true;
    return false;
  }
  if (cause === SHOT) {
    return !!(sim.realms[p.dim].mobs.boss() || sim.voidBoss?.dim === p.dim || sim.solar?.dim === p.dim || sim.frostBoss?.dim === p.dim || sim.tempest?.dim === p.dim || sim.moonsword?.dim === p.dim);
  }
  return false;
}

/** Damage from something at (fx, fz). `from` is the creature that dealt it, when thorns should answer. `kind`: the kind
 *  of harm (docs/rpg/DESIGN.md 2.2.3): fire and loosening count half the armour and leave the player burning or
 *  loosened 3 s; fall and sun count none. */
/** The damage the player took: 0 when none (god or creative, out of play, dead, in i-frames, or a dodge). */
export function hurtPlayer(sim: Sim, p: SimPlayer, dmg: number, fx: number, fz: number, cause: string, from: Mob | null = null, knock = 6, kind: HarmKind = 'edge'): number {
  const b = p.body, st = p.stats;
  if (p.modes.god || p.modes.creative || st.dead || !active(p)) return 0;
  // Server-verified timed melee parry negates the blow, restores Arm, and reflects 150% counter-damage + stagger
  if (sim.tick <= p.parryTick && kind !== 'fall' && kind !== 'sun') {
    p.parryTick = -1e9;
    st.mana = Math.min(st.maxMana, st.mana + st.maxMana * 0.25 * st.flasks.parryCounterMul);
    const rg = gainResonance(p.resCharge, 28 * st.flasks.resGainMul);
    p.resCharge = rg.next;
    sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
    if (rg.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
    p.statsDirty = true;
    const realm = sim.realms[p.dim];
    realm.floater(b.x, b.y + 2.1, b.z, tx('hud:dodged'), '#ffe27a', true);
    realm.burst(BURST.puff, b.x, b.y + 1.1, b.z, 18, 0xffe27a);
    realm.sound('parry_clang', 0.95, 1.1, b.x, b.y + 1.1, b.z);
    sim.sink.emit({ p: p.slot }, ['k', 0.26]);
    if (from && from.active) {
      realm.mobs.hurt(from, Math.max(12, dmg * 1.5 * st.flasks.parryCounterMul), from.x - b.x || 0.1, from.z - b.z, 10, true, p, null, 'weight');
    }
    // Eclipse Duelist Hero Set: timed parry unleashes a crimson slash wave + bonus Resonance
    const dp = activeSetProc(st.sets);
    if (dp?.kind === 'duelist_blink' && sim.tick >= p.setProcCdTick) {
      const h = p.inv.held(), wpn = h ? item(h.k).weapon : undefined;
      const ev = evalDuelistBlink(wpn?.dmg ?? 30);
      p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
      const rg2 = gainResonance(p.resCharge, ev.resBonus);
      p.resCharge = rg2.next;
      sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
      const mobs = realm.mobs;
      for (let i = 0; i < mobs.hi; i++) {
        const q = mobs.list[i];
        if (!q.active || !q.def.hostile) continue;
        const qx = q.x - b.x, qz = q.z - b.z;
        if (Math.hypot(qx, q.y - b.y, qz) <= ev.radius) mobs.hurt(q, ev.waveDmg, qx || 0.1, qz, 6, true, p, null, 'edge');
      }
      realm.burst(BURST.puff, b.x, b.y + 1.0, b.z, 24, ev.color);
      sim.sink.emit({ dim: p.dim, x: b.x, y: b.y + 1, z: b.z, r: 64 }, ['hart', 'dim_sheath', b.x, b.y + 1, b.z, -Math.sin(b.yaw), 0, -Math.cos(b.yaw), ev.color, 1.15]);
    }
    return 0;
  }
  // Solar Crucible Aegis active skill ward auto-negates & reflects the next hostile blow
  if (kind !== 'fall' && kind !== 'sun' && consumeSolarAegis(sim, p, from ?? undefined)) {
    return 0;
  }
  // Server-verified active dash i-frames dodge combat blows cleanly
  if (sim.tick <= p.dashIframeTick && kind !== 'fall' && kind !== 'sun') {
    sim.realms[p.dim].floater(b.x, b.y + 2, b.z, tx('hud:dodged'), '#9ad0ff', false);
    return 0;
  }
  const none = kind === 'fall' || kind === 'sun', half = kind === 'fire' || kind === 'loose';
  // docs/rpg/DESIGN.md 1.6: Brace and At the sitter cut the blow and its knock before armour
  const shroudMul = none ? 1 : auroraShroudDamageMul(p);
  const aegisMul = none ? 1 : st.flasks.dmgTakenMul;
  const voidMul = !none && isBossOrVoidRift(sim, p, from, cause, kind) ? st.flasks.bossVoidMitigation : 1;
  const took = st.damage(dmg * takenMul(sim, p) * shroudMul * aegisMul * voidMul, sim.rnd, none, (half ? 0.5 : 1) * looseDef(p));
  knock *= knockMul(sim, p);
  if (took === 0) return 0;
  if (took < 0) { sim.realms[p.dim].floater(b.x, b.y + 2, b.z, tx('hud:dodged'), '#9ad0ff', false); return 0; }
  p.hurtTick = sim.tick; wake(p);
  if (from || cause === SHOT) p.fightT = sim.tick;
  if (kind === 'fire') applyPlayer(sim, p, 'burn', BURN_S); else if (kind === 'loose') applyPlayer(sim, p, 'loose', LOOSE_S);
  if (from) sporeHit(sim, p, from.def.key);
  // the knock carries the body farther than its own legs would: the movement check allows for it, once, not per blow
  if (knock > 0) p.speedBudget = Math.max(p.speedBudget, Math.min(p.speedBudget + 2, speedCap(st, flightAllowed(p)) + 2));
  sim.sink.send(p.slot, { t: 'hurt', dmg: took, fx, fz, knock, cause, k: harmIndex(kind) });
  if (from && st.d.thorns > 0) sim.realms[p.dim].mobs.hurt(from, took * st.d.thorns + 1, fx - b.x, fz - b.z, 2, false, p, null, 'edge');
  if (from && !none) applyAuroraShroudRetaliation(sim, p, from ?? undefined);
  // Armor Set Active Proc: Melee Plate Bastion Counter-Shock on taking a hostile blow
  if (from && !st.dead && sim.tick >= p.setProcCdTick) {
    const sp = activeSetProc(st.sets);
    if (sp?.kind === 'bastion_shock') {
      const h = p.inv.held(), wpn = h ? item(h.k).weapon : undefined;
      const ev = evalBastionShock(sp, (wpn?.dmg ?? 16) * st.dmgMult('melee'), st.d.def, 'hurt');
      p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
      const realm = sim.realms[p.dim], mobs = realm.mobs;
      for (let i = 0; i < mobs.hi; i++) {
        const q = mobs.list[i];
        if (!q.active || !q.def.hostile) continue;
        const dx = q.x - b.x, dz = q.z - b.z;
        if (Math.hypot(dx, q.y - b.y, dz) <= ev.radius) mobs.hurt(q, ev.dmg, dx || 0.1, dz, ev.knock, false, p, null, 'weight');
      }
      st.buffs.set('fortify', Math.max(st.buffs.get('fortify') ?? 0, ev.fortifySec));
      st.recompute(p.inv); p.statsDirty = true;
      realm.burst(BURST.puff, b.x, b.y + 0.9, b.z, 22, 0xffc864);
      realm.sound('set_proc', 0.85, 0.95, b.x, b.y + 1, b.z);
    } else if (sp?.kind === 'crucible_nova') {
      const ev = evalCrucibleNova(st.maxHp, st.d.def);
      p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
      const realm = sim.realms[p.dim], mobs = realm.mobs;
      for (let i = 0; i < mobs.hi; i++) {
        const q = mobs.list[i];
        if (!q.active || !q.def.hostile) continue;
        const dx = q.x - b.x, dz = q.z - b.z;
        if (Math.hypot(dx, q.y - b.y, dz) <= ev.radius) mobs.hurt(q, ev.dmg, dx || 0.1, dz, ev.knock, false, p, null, 'fire');
      }
      st.hp = Math.min(st.maxHp, st.hp + ev.heal);
      p.statsDirty = true;
      realm.burst(BURST.slamRing, b.x, b.y + 0.4, b.z, ev.radius, ev.color);
      realm.sound('set_proc', 0.9, 0.85, b.x, b.y + 1, b.z);
      sim.sink.emit({ dim: p.dim, x: b.x, y: b.y + 0.8, z: b.z, r: 64 }, ['art', 'solar_aegis', b.x, b.y + 0.8, b.z, 0, 1, 0, ev.color]);
    }
  }
  if (st.dead) onDeath(sim, p, cause);
  return took;
}
/** Whether a knock lifts this player's body (4.2: the Heavy Harness keeps it on its feet). The host's movement check reads it. */
export const knockLifts = (p: SimPlayer): boolean => !oldPlanted(p.stats);

export function onDeath(sim: Sim, p: SimPlayer, cause: string): void {
  p.mountKey = null;
  const lost = Math.floor(p.inv.coins * 0.15), b = p.body, mobs = sim.realms[p.dim].mobs;
  p.deathAt = [p.dim, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
  p.inv.coins -= lost; p.inv.touch(); endWindow(sim, p); endDig(sim, p); wake(p);
  sim.codex.fell(sim, p);
  for (const m of mobs.list) if (m.active && m.def.ai === 'minion' && m.owner === p.id) mobs.remove(m);
  sim.sink.send(p.slot, { t: 'dead', cause, lost, at: p.deathAt });
}

export function respawn(sim: Sim, p: SimPlayer): void {
  if (!p.stats.dead) return;
  p.stats.respawn(); goHome(sim, p);
}
/** The Recall Stone: home, then 30 s before it works again. False while it is still warm. */
export function recall(sim: Sim, p: SimPlayer): boolean {
  if (p.recallT > 0 || p.stats.dead || inFight(sim, p)) return false;
  p.recallT = 30; sim.sink.emit({ p: p.slot }, ['s', 'teleport', 1, 1]);
  sim.codex.recalled();
  goHome(sim, p);
  return true;
}

const AROUND: readonly (readonly [number, number])[] = [[0.36, 0], [-0.36, 0], [0, 0.36], [0, -0.36], [0, 0]];
/** One step of what the world does to an active player: hazards underfoot, the void, hunger and regeneration.
 *  The fall is judged where the body's moves are (movement.ts). */
export function tickPlayer(sim: Sim, p: SimPlayer, dt: number): void {
  const b = p.body, st = p.stats, inv = p.inv, w = sim.realms[p.dim], rnd = sim.rnd;
  const hit = (took: number, cause: string, kind: HarmKind): void => { p.hurtTick = sim.tick; wake(p); sim.sink.send(p.slot, { t: 'hurt', dmg: took, fx: b.x, fz: b.z, knock: 0, cause, k: harmIndex(kind) }); };
  // lava and a great fire are fire (2.2.3): half the armour counts and the body burns; no dodge is rolled, as before
  const burn = (raw: number, cause: string): void => { st.hurtT = 0; const took = st.damage(raw, rnd, false, 0.5 * looseDef(p), false); if (took > 0) { applyPlayer(sim, p, 'burn', BURN_S); hit(took, cause, 'fire'); if (st.dead) onDeath(sim, p, cause); } };
  st.sync(inv);
  const lay = p.sleepAt;
  if (p.sleeping && lay && Math.hypot(b.x - lay[0], b.y - lay[1], b.z - lay[2]) > SLEEP_MOVE) wake(p);
  if (p.mail.length) handMail(sim, p);
  if (p.fullT > 0) p.fullT -= dt; if (p.recallT > 0) p.recallT -= dt;
  p.hazardT -= dt;
  if (p.hazardT <= 0) {
    p.hazardT = 0.5;
    if (b.inLava && !p.modes.creative && !p.modes.god) burn(8, 'lava');
    else for (let dy = 0; dy < 2; dy++) for (const [dx, dz] of AROUND) {
      const id = w.getBlock(Math.floor(b.x + dx), Math.floor(b.y + dy * 0.9 - (dx || dz ? 0 : 0.1)), Math.floor(b.z + dz));
      if (!T_DAMAGE[id] || T_LIQUID[id]) continue;
      if (T_SOLID[id]) hurtPlayer(sim, p, T_DAMAGE[id] * 3, Math.floor(b.x + dx) + 0.5, Math.floor(b.z + dz) + 0.5, BLOCKS[id].name, null, 3, 'edge');
      // a block a body stands in harms it as molten rock does, by the block's own amount
      else if (!p.modes.creative && !p.modes.god) burn(T_DAMAGE[id], BLOCKS[id].name);
      dy = 2; break;
    }
    const da = p.deathAt;
    if (da && da[0] === p.dim && !st.dead && Math.abs(b.x - da[1]) < 6 && Math.abs(b.z - da[3]) < 6 && Math.abs(b.y - da[2]) < 8) p.deathAt = null;
    if (st.hunger <= 0 && st.hp <= 5 && !st.dead && rnd() < 0.1) { st.hurtT = 0; st.damage(6, rnd, true); if (st.dead) onDeath(sim, p, 'hunger'); }
  }
  if (b.y < (p.dim === 2 ? 20 : -16) && !st.dead) {
    if (p.dim === 2 && !p.modes.creative) {
      st.hurtT = 0; hit(st.damage(st.maxHp * 0.35 * st.flasks.bossVoidMitigation, rnd, true), 'void', 'fall');
      if (st.dead) onDeath(sim, p, 'void'); else { b.teleport(p.safe[0], p.safe[1] + 0.2, p.safe[2]); sendTp(sim, p, false); sim.sink.emit({ p: p.slot }, ['t', tx('toast:last_footing'), '#c8d0ff']); sim.codex.footing(); }
    } else { b.teleport(b.x, 220, b.z); sendTp(sim, p, false); }
  }
  tickPlayerStates(sim, p, dt);
  tickSkills(sim, p, dt);
  st.tick(dt, inv, b.sprinting, healStops(p));
}

/** What was held for the player (refunds, loot, drops it could not reach) goes into the pack as room allows, oldest first. */
function handMail(sim: Sim, p: SimPlayer): void {
  const m = p.mail;
  while (m.length) {
    const it = m[0], before = it.n, left = p.inv.add(it);
    if (left < before) sim.sink.emit({ p: p.slot }, ['u', it.k, before - left, p.inv.count(it.k)]);
    if (left > 0) { it.n = left; return; }
    m.shift();
  }
}

/** Drops owned by `id` (every owned drop when null) leave the realm and are held for their owner: in `mail` while it is in
 *  memory, else in `shared.owed`. A parked player and a suspended realm keep nobody's things on the ground (7.9). */
export function mailDrops(sim: Sim, realm: Realm, id: string | null): void {
  for (const d of realm.drops.list) {
    if (!d.active || !d.owner || (id !== null && d.owner !== id)) continue;
    const q = sim.players.get(d.owner), it = { ...d.it };
    if (q) q.mail.push(it); else (sim.shared.owed[d.owner] ??= { xp: 0, coins: 0, items: [] }).items.push(it);
    d.active = false;
    sim.sink.emit({ dim: realm.dim }, ['dd', d.id, 0]);
  }
}

function wake(p: SimPlayer): void { if (p.sleeping) { p.sleeping = false; p.statsDirty = true; } }

/** `use` on a bed (7.10): the spawn point, and at night a sleep that may end it for everyone. */
export function useBed(sim: Sim, p: SimPlayer, x: number, y: number, z: number): void {
  const b = p.body, tell = (text: string, color: string): void => sim.sink.emit({ p: p.slot }, ['t', text, color]);
  if (p.dim !== 0) { tell(tx('toast:bed_place'), '#ff9a8a'); return; }
  p.bed = [x, y, z]; p.statsDirty = true;
  if (!sim.isNight()) { tell(tx('toast:bed_set'), '#b8f070'); return; }
  if (sim.realms[0].mobs.nearestHostile(b.x, b.y, b.z, 14) || sim.events.active) { tell(tx('toast:no_rest'), '#ff9a8a'); return; }
  if (heldTonight(sim)) { tell(tx('toast:no_rest_held'), '#ff9a8a'); return; }
  p.sleeping = true; p.sleepAt = [b.x, b.y, b.z];
  sim.codex.rested(sim.realms[0].getBlock(x, y, z));
  nightCheck(sim);
}

/** Whether a stone is held tonight (11.2): its night is the crew's work, so sleep never jumps it. */
function heldTonight(sim: Sim): boolean {
  const n = sim.shared.night;
  return !!n && n.day === Math.floor(sim.shared.clock) && !!n.held?.length;
}
/** A player slept the night through: the clock passed first light while they slept, or the night was jumped with them
 *  asleep (docs/rpg/DESIGN.md 2.3 overdrive, 1.4 let-go points). Whether the bed was their own is for each to judge. */
function slept(sim: Sim, p: SimPlayer): void { sleptStates(sim, p); dawnPoints(sim, p); }
/** Who rests, as last told to the Overworld: a toast goes out when it changes. */
const restTold = new WeakMap<Sim, string>();
/** The night passes when every active, living player of the Overworld sleeps. Stalled, lingering and loading players, and
 *  those in other realms, neither hold it up nor are needed. A sleeper is woken by morning, by death, or by being elsewhere. */
function nightCheck(sim: Sim): void {
  const night = isNight(sim.shared.clock), all: SimPlayer[] = [], sleepers: string[] = [];
  for (const q of sim.players.values()) {
    if (q.sleeping && (!night || q.dim !== 0 || q.stats.dead || q.parked)) { if (!night && q.dim === 0 && !q.stats.dead && !q.parked) slept(sim, q); wake(q); }
    if (q.dim === 0 && !q.parked && active(q) && !q.stats.dead) { all.push(q); if (q.sleeping) sleepers.push(q.name); }
  }
  if (!all.length || !sleepers.length) { restTold.delete(sim); return; }
  if (sleepers.length < all.length) {
    const k = `${sleepers.join('\n')}|${all.length}`;
    if (restTold.get(sim) === k) return;
    restTold.set(sim, k);
    const n = sleepers.length, m = all.length;
    const line = n === 1 ? tx('toast:resting.one', { name: sleepers[0], n, m }) : tx('toast:resting.many', { names: sleepers.slice(0, -1).join(', '), name: sleepers.at(-1)!, n, m });
    sim.sink.emit({ dim: 0 }, ['t', line, '#c8d0e8']);
    return;
  }
  restTold.delete(sim);
  if (heldTonight(sim)) return;
  sim.shared.clock = Math.floor(sim.shared.clock) + 1.02;
  for (const q of all) { slept(sim, q); wake(q); q.stats.buffs.set('dawn', 180); q.stats.recompute(q.inv); }
  sim.sink.emit({ dim: 0 }, ['n', tx('banner:morning'), tx('banner.sub:morning'), '#ffe9a8']);
}

/** Once a second (7.10): the night check, and every bed in memory whose block is no longer a bed is forgotten, its owner told. */
export function tickSleep(sim: Sim): void {
  nightCheck(sim);
  const w = sim.realms[0];
  for (const q of sim.players.values()) {
    const s = q.bed;
    if (!s || !w.ready(s[0], s[2]) || BLOCKS[w.getBlock(s[0], s[1], s[2])].use === 'bed') continue;
    q.bed = null; q.statsDirty = true;
    if (q.online) sim.sink.emit({ p: q.slot }, ['t', tx('toast:bed_lost'), '#ff9a8a']);
  }
}
