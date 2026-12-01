// Holding a great stone (docs/rpg/DESIGN.md 11): sitters, charges, the night, growth and the dusk pack. Part 1 places
// every call and leaves each neutral; part 10 fills the bodies.
import type { C2SOf, HeldWire } from '../net/protocol';
import { laterMsg } from './later';
import type { Mob } from './mobs';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

/** The charge of the held ward covering (x, z) tonight, 0 for none: a held great stone (2.4). */
export function turnedBy(_realm: Realm, _x: number, _z: number): number { return 0; }
/** Tonight's held great stones as wards for the turned rule (2.4): centre, reach and charge. */
export function heldWards(_realm: Realm): { x: number; z: number; r: number; c: number }[] { return []; }
/** C2S `sit` (11.5). */
export function sitMsg(sim: Sim, p: SimPlayer, _m: C2SOf<'sit'>): boolean { return laterMsg(sim, p); }
/** The dusk tick, before anything else is judged (11.2): true when the dusk pack comes. */
export function duskPack(): boolean { return false; }
/** Growth `g` of great feeder `n` (11.2). */
export function grown(_n: number): number { return 0; }
/** Bait refused at a held altar (11.2). */
export function baitRefused(_realm: Realm, _x: number, _y: number, _z: number): boolean { return false; }
/** Growth's spawn weight near the altars of kind `host` and lower (11.2). */
export function quietMul(_realm: Realm, _x: number, _z: number, _host: number): number { return 1; }
/** A second kill of one of the eight: true when its great remains were dealt among the strikers here (11.2). */
export function dealGreat(_realm: Realm, _m: Mob): boolean { return false; }
/** `use` on an altar with great remains in the evening, or an empty hand on a spent one; true when it was dealt with here. */
export function altarUse(_sim: Sim, _p: SimPlayer, _n: number, _x: number, _y: number, _z: number): boolean { return false; }
/** Once a second (offset 40): roads, packs, the hand, first light; the evening seating. */
export function stonesTick(_sim: Sim): void {}
/** A townsperson named in tonight's sitters: `NpcSim` leaves their body alone. */
export function sitting(_sim: Sim, _npc: string): boolean { return false; }
/** A townsperson of trade `npc` was lost at a stone within 8 days (flag `gone:<key>.<day>`, 11.2): none moves in. */
export function mourned(_sim: Sim, _npc: string): boolean { return false; }
/** Tonight's held stones as they travel (11.5). */
export function heldWire(_sim: Sim): HeldWire[] { return []; }

/** The sitter's body a feeder goes for in place of its player, when it is nearer (11.2 What the charge does not turn), or
 *  null. Asked on each target pass of `aim`; the answer is kept in `Mob.ts`. */
export function sitterTarget(_realm: Realm, _m: Mob): Mob | null { return null; }
/** A feeder's touch reached the sitter's body `t` (townsfolk take no blow through `MobSim.hurt`, so the sitter's harm is here). */
export function sitterTouched(_realm: Realm, _m: Mob, _t: Mob): void {}
/** The experience multiplier of a kill of one of the eight grown `g` steps (11.2: x(1 + 0.25 g)), 1 for any other. */
export function grownXp(_m: Mob): number { return 1; }
