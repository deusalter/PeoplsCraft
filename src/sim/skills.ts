// Skill trees on the host and in the client's prediction (docs/rpg/DESIGN.md 1.2, 1.3, 1.6). Part 1 places every call
// and leaves each hook neutral; part 3 fills the bodies.
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import type { Inventory } from './inventory';
import { laterOp } from './later';
import type { Mob } from './mobs';
import type { SimPlayer } from './player';
import type { Proj } from './projectiles';
import type { Realm } from './realm';
import type { Sim } from './sim';
import type { PlayerStats } from './stats';
import type { StatKey } from '../data/items';

/** The rank a player holds in node `i` (0..39): the digit of `stats.sk`. */
export const rank = (st: PlayerStats, i: number): number => st.sk.charCodeAt(i) - 48 || 0;
/** Points of practice free to spend. */
export function free(_st: PlayerStats): number { return 0; }
/** Why node `i` cannot be taken now (a text id), or null. */
export function canTake(_st: PlayerStats, _i: number): string | null { return 'toast:rpg_later'; }
/** The ops `learn`, `letgo` and `keep` (1.5). */
export function skillOp(_s: OpState, _op: Extract<InvOp, { o: 'learn' | 'letgo' | 'keep' }>, _ctx: OpCtx): OpResult { return laterOp(); }
/** `m1`, `k1`, `t3a`: what ranks add to the totals of `PlayerStats.recompute`. */
export function skillStats(_st: PlayerStats, _d: Record<StatKey, number>): void {}
/** `m2`, `k4`: the multiplier of a melee blow's raw harm on `m`. */
export function skillMult(_p: SimPlayer, _m: Mob): number { return 1; }
/** `m3b`: before a melee blow lands. */
export function meleeBlow(_sim: Sim, _p: SimPlayer, _m: Mob): void {}
/** `m6b`: after a melee blow landed. */
export function meleeAfter(_sim: Sim, _p: SimPlayer, _m: Mob): void {}
/** `m4`, `m6a`, `r3a`'s stillness: the share of harm a player takes, and of the knock. */
export function takenMul(_sim: Sim, _p: SimPlayer): number { return 1; }
export function knockMul(_sim: Sim, _p: SimPlayer): number { return 1; }
/** `m5` and the stillness count, each step of an active player. */
export function tickSkills(_sim: Sim, _p: SimPlayer, _dt: number): void {}
/** `r1`, `r3a`, `r3b`, `c1`, `c3a`: a shot's harm, speed, drop and life, and the arm a throw costs. */
export interface ShotMods { dmg: number; speed: number; grav: number; life: number; mana: number }
const SHOT: ShotMods = { dmg: 1, speed: 1, grav: 1, life: 1, mana: 1 };
export function shotMods(_p: SimPlayer, _style: 'ranged' | 'magic'): ShotMods { return SHOT; }
/** `r4`: the arrow is not used. Draws only for a player with the rank. */
export function keepAmmo(_sim: Sim, _p: SimPlayer): boolean { return false; }
/** `r6a`: the burn a shot carries from coal in the pack (its `ammoDmg`), 0 for none. */
export function pitch(_sim: Sim, _p: SimPlayer, _ammo: number): number { return 0; }
/** `c4`: a throw with the arm too spent. True when the throw is made all the same (life paid). */
export function overdrive(_sim: Sim, _p: SimPlayer, _cost: number): boolean { return false; }
/** `r3b` and the rest: the multiplier of `attackRate` (shared with the client). */
export function rateMul(_inv: Inventory, _st: PlayerStats): number { return 1; }
/** `c6a`, `k6a`, `k6b`: the multiplier of `breakTime`; `loose`: the cell is loosened (2.6). */
export function breakMul(_id: number, _inv: Inventory, _st: PlayerStats, _loose: boolean): number { return 1; }
/** `k6a`: tool power the player's ranks add for `canHarvest`. */
export function harvestUp(_id: number, _inv: Inventory, _st: PlayerStats | null): number { return 0; }
/** `r2`, `r5`, `r6b`, `c2`, `c3b`, `c6a`, `c6b`: a player's shot hit creature `m`. */
export function projHit(_realm: Realm, _proj: Proj, _m: Mob, _by: SimPlayer | null): void {}
/** `c6a`: a player's shot struck a block. */
export function projBlock(_realm: Realm, _proj: Proj, _x: number, _y: number, _z: number): void {}
/** `m3a`: one of the eight or an older animal choosing a target takes a carrier with the node first (chance 0.8). */
export function drawTarget(_realm: Realm, _m: Mob, _l: readonly SimPlayer[]): SimPlayer | null { return null; }
/** `m3a`: how far a carrier of raw remains draws feeders (2.3: 6, 12 with the node), read by `drawFirst` of
 *  `src/sim/states.ts`; and what the carrier adds to a spawn attempt's count of players (0.25, 0.5 with it), read by `nearAdd`. */
export function carryReach(_st: PlayerStats): number { return 6; }
export function carryNear(_st: PlayerStats): number { return 0.25; }
/** Let-go points come back (1.4): player `p` slept the night through, called with `sleptStates` of `src/sim/states.ts`. */
export function dawnPoints(_sim: Sim, _p: SimPlayer): void {}
/** `t5`: the small feeder creature `m` goes for now (within 4 strides, 1.5 s, once per creature per 8 s), or null. Called
 *  on each target pass of `MobSim.aim`; the result is kept in `Mob.tm`. */
export function minionBait(_realm: Realm, _m: Mob): Mob | null { return null; }
/** `t5`: creature `m` touched small feeder `t` (its `Mob.tm`) with its cooldown run out: the blow on a small feeder. */
export function minionTouched(_realm: Realm, _m: Mob, _t: Mob): void {}
/** `c5`: the multiplier of the arm's return. */
export function manaMul(_st: PlayerStats): number { return 1; }
/** `k2`: more of an ore broken by `p`. */
export function oreExtra(_sim: Sim, _p: SimPlayer, _id: number): number { return 0; }
/** `k3b`: the share of action credit a placing costs, and reach added for placing. */
export function placeCost(_st: PlayerStats): number { return 1; }
export function placeReach(_st: PlayerStats): number { return 0; }
/** `k5`: the multiplier of a forge's work, from the best rank within 6 of it. */
export function forgeMul(_realm: Realm, _x: number, _y: number, _z: number): number { return 1; }
/** `t2`: how far small feeders go from the bearer for feeders. */
export function minionRange(_owner: SimPlayer): number { return 18; }
/** `t1`, `t3b`: the multiplier of a small feeder's blow. */
export function minionMult(_owner: SimPlayer, _m: Mob): number { return 1; }
/** `t1`, `t6a`: a small feeder's blow landed on `t`. */
export function minionStruck(_realm: Realm, _owner: SimPlayer, _m: Mob, _t: Mob): void {}
/** `t4`: a small feeder with nothing to strike; true when it went about something (a nest). */
export function minionIdle(_realm: Realm, _owner: SimPlayer, _m: Mob, _dt: number): boolean { return false; }
/** `t3b`: a small feeder just formed. */
export function minionFormed(_owner: SimPlayer, _m: Mob, _first: boolean): void {}
