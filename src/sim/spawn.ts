// Natural spawning: where creatures appear around a player, and which.
import { SEA } from '../core/constants';
import { T_LIQUID, T_SOLID } from '../data/blocks';
import { BIOME, BIOMES } from '../data/biomes';
import { DIMS } from '../data/dims';
import { MOB_LIST, MobDef, SpawnRule } from '../data/mobs';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import { creatureHarm } from '../data/harm';
import { capMul, nearAdd } from './states';
import { eventOn, gateCap, gateNear, homeHolds, nearGate, unsupplied } from './turn';
import { quietMul, turnedBy } from './stones';

/** Others within this many blocks raise a player's caps; creatures within this many count against them; a boss this close
 *  holds hostiles to 2; no creature appears this close to any player (7.2). */
export const NEAR_R = 48, CAP_R = 110, BOSS_R = 96, CLEAR_R = 20;
/** Caps over the whole realm, whoever's attempts filled it. */
export const REALM_HOSTILE = 160, REALM_PASSIVE = 120, FISH_CAP = 6;
/** No hostile creature comes up where the block light is above this. */
export const FEEDER_LIGHT = 6;

/** The sand country before its great feeder falls (plan C.1 row 2): on a column of `desert` in the Overworld, while `boss:2`
 *  is not set, nothing hostile but `cinder_wisp` comes up on the sand or in the air over it, into a raid's waves, or out of
 *  a nest on the ground. The caves under it are left as they are. */
export function sandHeld(realm: Realm, x: number, z: number): boolean {
  return realm.dim === 0 && !realm.sim.flags.has('boss:2') && realm.biomeAt(x, z) === BIOME.desert;
}
export const SAND_KIND = 'cinder_wisp';

/** A rule's weight anywhere: an event's rules thrice. */
const baseWeight = (s: SpawnRule): number => s.weight * (s.event ? 3 : 1);
/** A rule's weight at (x, z): its base weight, less on a grown animal's quiet ground (docs/rpg/DESIGN.md 11.2). */
function weightOf(realm: Realm, x: number, z: number, d: MobDef, s: SpawnRule): number {
  const w = baseWeight(s);
  if (!d.hostile) return w;
  const q = quietMul(realm, x, z, creatureHarm(d.key).host);
  return q === 1 ? w : w * q;
}
/** One attempt to put a creature (or a small group) somewhere around a player. */
export function trySpawn(realm: Realm, pl: SimPlayer): void {
  const sim = realm.sim, mobs = realm.mobs, w = realm, L = realm.light, p = pl.body, dim = realm.dim, rnd = sim.rnd, night = sim.isNight() && DIMS[dim].hasSky;
  if (!active(pl) || pl.stats.dead) return;
  // more room for creatures where players gather: half as much again for each other player near this one
  let others = 0;
  for (const q of realm.players) if (q !== pl && active(q) && Math.hypot(q.body.x - p.x, q.body.z - p.z) < NEAR_R) others++;
  // docs/rpg/DESIGN.md 2.3, 7.2: what a player carries, and a gate frame near, count as more players
  const near = 1 + 0.5 * others + nearAdd(pl) + gateNear(realm, pl);
  let hostile = 0, passive = 0, fish = 0, allH = 0, allP = 0, boss = false;
  for (let i = 0, l = mobs.list; i < mobs.hi; i++) {
    const m = l[i];
    if (!m.active) continue;
    const d = m.def, within = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z);
    if (m.boss) { if (within < BOSS_R) boss = true; continue; }
    // the people of a fire are at home there, and take no feeder's place
    if (d.hostile && !m.camp) { allH++; if (within < CAP_R) hostile++; }
    else if (d.ai !== 'minion' && d.ai !== 'npc') { allP++; if (within < CAP_R) { passive++; if (d.ai === 'fish') fish++; } }
  }
  const hCap = (boss ? 2 : (mobs.hostileCap + mobs.pressure * 8) * capMul(pl) + gateCap(realm, pl)) * near, pCap = mobs.passiveCap * near;
  const roll = rnd();
  const where: SpawnRule['where'] = dim === 1 ? 'cave' : dim === 2 ? (roll < 0.5 ? 'air' : 'surface') : roll < 0.5 ? 'surface' : roll < 0.8 ? 'cave' : roll < 0.9 ? 'water' : 'air';
  const a = rnd() * 6.283, r = 22 + rnd() * 30;
  const x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
  if (!w.ready(x, z)) return;
  let y = -1;
  const air = (yy: number): boolean => !T_SOLID[w.getBlock(x, yy, z)] && !T_LIQUID[w.getBlock(x, yy, z)];
  if (where === 'surface' || where === 'air') {
    y = w.topY(x, z);
    while (y > 1 && !T_SOLID[w.getBlock(x, y, z)]) y--;
    if (y < 2 || T_LIQUID[w.getBlock(x, y + 1, z)] || !air(y + 1) || !air(y + 2)) return;
    y += where === 'air' ? 6 + Math.floor(rnd() * 8) : 1;
  } else if (where === 'cave') {
    const y0 = Math.floor(p.y) + Math.floor((rnd() - 0.5) * 40);
    for (let yy = Math.max(3, y0 - 8); yy < y0 + 8; yy++) if (T_SOLID[w.getBlock(x, yy - 1, z)] && air(yy) && air(yy + 1)) { y = yy; break; }
    if (y < 0) return;
    if (DIMS[dim].hasSky && L.sky(x, y, z) > 3) return;
  } else {
    for (let yy = SEA - 1; yy > SEA - 14; yy--) if (T_LIQUID[w.getBlock(x, yy, z)] === 1 && T_LIQUID[w.getBlock(x, yy + 1, z)] === 1) { y = yy; break; }
    if (y < 0) return;
  }
  for (const q of realm.players) if (Math.hypot(q.body.x - x - 0.5, q.body.y - y, q.body.z - z - 0.5) < CLEAR_R) return;
  const sky = L.sky(x, y, z), blk = L.block(x, y, z), bio = BIOMES[w.biomeAt(x, z)]?.key;
  const rules: [MobDef, SpawnRule][] = [];
  let total = 0;
  const held = (where === 'surface' || where === 'air') && sandHeld(realm, x, z);
  for (const d of MOB_LIST) {
    if (!d.spawn) continue;
    for (const s of d.spawn) {
      if (s.dim !== dim || s.where !== where) continue;
      if (s.time === 'night' && !night) continue;
      if (s.time === 'day' && (night || sky < 11)) continue;
      if (s.biomes && (!bio || !s.biomes.includes(bio))) continue;
      if (s.y && (y < s.y[0] || y > s.y[1])) continue;
      if (s.event && !eventOn(sim, s.event)) continue;
      if (s.gate && !nearGate(realm, x, z, s.gate, s.gateR ?? 48)) continue;
      if (s.flag && !sim.flags.has(s.flag)) continue;
      if (held && d.hostile && d.key !== SAND_KIND) continue;
      if (d.hostile && blk > FEEDER_LIGHT) continue;
      if (d.hostile ? hostile >= hCap || allH >= REALM_HOSTILE : (d.ai === 'fish' ? fish >= FISH_CAP : passive >= pCap) || allP >= REALM_PASSIVE) continue;
      // a held great stone lets nothing it turns come up inside its reach (11.2)
      if (d.hostile && turnedBy(realm, x, z) >= Math.max(1, creatureHarm(d.key).host) && !creatureHarm(d.key).air) continue;
      // the draw is over the weights before the quiet, so what the quiet takes off comes up as nothing, not as another kind
      rules.push([d, s]); total += baseWeight(s);
    }
  }
  if (!rules.length) return;
  // towns are quiet: nothing hostile appears near an occupied home unless an event is on
  // a held house ward: an occupied guest bed, or a householder on the road at a hearthstone (plan C row 18)
  // docs/rpg/DESIGN.md 7.2: an unsupplied night's guest beds do not hold
  const zones = dim === 0 ? [...(unsupplied(sim) ? [] : mobs.safeZones), ...sim.walkers.zones()] : [];
  if (!sim.shared.events.a && dim === 0) for (const h of zones) if (Math.hypot(h[0] - x, h[2] - z) < 28 && rules.every((q) => q[0].hostile && homeHolds(q[0]))) return;
  let pick = rnd() * total;
  for (const [d, s] of rules) {
    pick -= weightOf(realm, x, z, d, s);
    if (pick > 0) continue;
    if (d.hostile && homeHolds(d) && !sim.shared.events.a && dim === 0 && zones.some((h) => Math.hypot(h[0] - x, h[2] - z) < 28)) return;
    const n = s.group[0] + Math.floor(rnd() * (s.group[1] - s.group[0] + 1));
    let shoal = 0;
    for (let i = 0; i < n; i++) {
      const mx = x + 0.5 + (rnd() - 0.5) * 3, mz = z + 0.5 + (rnd() - 0.5) * 3;
      // a member of the group scattered inside a held house ward does not come up
      if (d.hostile && homeHolds(d) && !sim.shared.events.a && zones.some((h) => Math.hypot(h[0] + 0.5 - mx, h[2] + 0.5 - mz) < 28)) continue;
      const m = mobs.spawn(d.key, mx, y + 0.05, mz);
      if (m) m.by = pl.id;
      if (m && d.ai === 'fish') m.shoal = shoal ||= m.id;
      if (m && d.hostile) { m.dmgMul = 1 + sim.difficulty() * 0.12; m.hp = m.maxHp = Math.round(d.hp * (1 + sim.difficulty() * 0.15)); }
    }
    return;
  }
}
