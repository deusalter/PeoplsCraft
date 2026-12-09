// Turned (docs/rpg/DESIGN.md 2.4): at night a hostile feeder will not step inside the reach of a held ward whose charge is
// at least its host rank. It walks the edge, drops a target inside, and takes one again only outside.
import { creatureHarm } from '../data/harm';
import { MS_TURNED } from '../data/states';
import type { Mob } from './mobs';
import { perCreature } from './percreature';
import type { Realm } from './realm';
import { canTake, end, apply } from './states';
import { heldWards } from './stones';
import { unsupplied } from './turn';

/** The reach of a held home or a householder's hearth (the spawn rule's radius). */
export const WARD_R = 28;
/** A turned creature walks the edge between reach + 2 and reach + 6; the rule is looked at within reach + 8. */
const EDGE_IN = 2, EDGE_OUT = 6, LOOK = 8;
interface Ward { x: number; z: number; r: number; c: number }
const wardsOf = new WeakMap<Realm, { tick: number; l: Ward[] }>();
/** Which ward each creature is turned by, while it is near one. */
const by = perCreature(new WeakMap<Mob, Ward>());

/** The wards held now in `realm`: occupied guest beds (night, not unsupplied), seated householders, held great stones. */
export function wards(realm: Realm): Ward[] {
  const sim = realm.sim, c = wardsOf.get(realm);
  if (c && c.tick === sim.tick) return c.l;
  const l: Ward[] = [];
  if (realm.dim === 0 && sim.isNight()) {
    const diff = sim.difficulty();
    if (diff > 0) {
      if (!unsupplied(sim)) for (const h of realm.mobs.safeZones) l.push({ x: h[0] + 0.5, z: h[2] + 0.5, r: WARD_R, c: diff });
      for (const h of sim.walkers.zones()) l.push({ x: h[0] + 0.5, z: h[2] + 0.5, r: WARD_R, c: diff });
    }
    for (const w of heldWards(realm)) l.push(w);
  }
  wardsOf.set(realm, { tick: sim.tick, l });
  return l;
}

/** Once a tick for the realm: which creatures are near a ward that turns them; the bit ends for those no longer near one. */
export function turnedTick(realm: Realm, _dt: number): void {
  const l = wards(realm), mobs = realm.mobs;
  if (!l.length) {
    for (const m of mobs.stateList) if (m.st & MS_TURNED) { by.delete(m); end(realm, m, MS_TURNED); }
    return;
  }
  for (let i = 0, list = mobs.list; i < mobs.hi; i++) {
    const m = list[i];
    if (!m.active || !m.def.hostile) continue;
    let w: Ward | null = null;
    if (canTake(m, MS_TURNED)) {
      const host = Math.max(1, creatureHarm(m.def.key).host);
      for (const q of l) if (q.c >= host && Math.hypot(m.x - q.x, m.z - q.z) < q.r + LOOK) { w = q; break; }
    }
    if (w) by.set(m, w);
    else if (by.has(m)) { by.delete(m); end(realm, m, MS_TURNED); }
  }
}

/** The point creature `m` walks toward instead of its target while turned, or null. */
export function turnedGoal(realm: Realm, m: Mob): [number, number] | null {
  const w = by.get(m);
  if (!w || !m.active) return null;
  const dx = m.x - w.x, dz = m.z - w.z, d = Math.hypot(dx, dz) || 1e-6;
  const t = m.tp, inside = !!t && Math.hypot(t.body.x - w.x, t.body.z - w.z) < w.r;
  if (inside) { m.tp = null; m.tpT = 0; }
  if (!inside && t && d >= w.r + EDGE_IN) { if (m.st & MS_TURNED) end(realm, m, MS_TURNED); return null; }
  if (!(m.st & MS_TURNED)) apply(realm, m, MS_TURNED, 1);
  // round the edge a little each step, at a radius between reach + 2 and reach + 6
  const r = w.r + (EDGE_IN + EDGE_OUT) / 2, a = Math.atan2(dz, dx) + (d < w.r + EDGE_IN ? 0 : 0.25 * ((m.id & 1) * 2 - 1));
  return [w.x + Math.cos(a) * r, w.z + Math.sin(a) * r];
}
