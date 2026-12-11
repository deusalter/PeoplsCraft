// Moving a player between places the client has to load: dimension crossings, the way home, landing.
import { SEA } from '../core/constants';
import { PLACES, tx } from '../core/text';
import { B, BLOCKS, T_LIQUID, T_OPAQUE, T_SOLID } from '../data/blocks';
import { DIMS } from '../data/dims';
import type { TravelTarget } from '../net/protocol';
import { endDig, endWindow, fillCredits, spillEnt } from './actions';
import { buildGate, cellClear, gateClear, gateIntact, gateStand, gatesNear, portalNear } from './gates';
import { inFight } from './known';
import { checkPosition } from './movement';
import { active, mailDrops, recall, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';
import { consumeWaystoneCharge, townHubOf } from './townProgression';
import { SIM_RADIUS } from './voxels';

/** Tell the client where its body now is. `load`: it must load that place and say so before the player is in play again.
 *  What the movement check remembers of the body starts again from this place: the tick its position dates from, the
 *  base of a rise, the peak of a fall, the jumps made in the air, and a note that it stood inside a block. */
export function sendTp(sim: Sim, p: SimPlayer, load: boolean, msg?: string): void {
  const b = p.body;
  p.tp = (p.tp + 1) & 255;
  p.moveOkTick = p.riseTick = sim.tick; p.riseY = p.fallPeak = b.y; p.airJumps = 0; p.embedded = null;
  if (load) { p.loading = true; p.clientReady = false; endDig(sim, p); }
  // the chunks round the new place are wanted now, not at the next whole second
  sim.chunkDue = true;
  sim.sink.send(p.slot, { t: 'tp', id: p.tp, dim: p.dim, x: b.x, y: b.y, z: b.z, load, msg });
}

/** Send the player to their bed, or to the world spawn when there is none (death, Recall Stone). */
export function goHome(sim: Sim, p: SimPlayer): void {
  const s = p.bed, b = p.body, realm = sim.realms[p.dim], ws = sim.shared.worldSpawn;
  if (p.dim !== 0) { travel(sim, p, 0, true); return; }
  if (s && realm.ready(s[0], s[2]) && BLOCKS[realm.getBlock(s[0], s[1], s[2])].use !== 'bed') { p.bed = null; p.arriveMsg = tx('toast:bed_gone'); }
  else if (s) {
    if (realm.store.areaReady(s[0], s[2], 1)) { const q = standSpot(realm, s[0], s[1], s[2]); b.teleport(q[0], q[1], q[2]); checkPosition(sim, p); sendTp(sim, p, false); return; }
    // the bed is out of the loaded area and cannot be checked (or stood beside) yet: go there, load, and let the arrival decide
    b.teleport(s[0] + 0.5, s[1] + 0.6, s[2] + 0.5); p.pendingBed = true; sendTp(sim, p, true, tx('realm:returning'));
    return;
  }
  b.teleport(ws[0] + 0.5, SEA + 60, ws[1] + 0.5); p.arriving = 0; sendTp(sim, p, true, tx('realm:returning'));
}

/** How far across the ground from the column a player steps from a gate may stand and still be the one it comes out of (9, 3.1). */
export const GATE_R = 24;

export function travel(sim: Sim, p: SimPlayer, to: 0 | 1 | 2, home = false): void {
  const b = p.body, from = sim.realms[p.dim], ws = sim.shared.worldSpawn;
  if (to === p.dim) { goHome(sim, p); return; }
  if (!home) p.portalReturn[p.dim] = [Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
  const px = Math.floor(b.x), pz = Math.floor(b.z);
  endWindow(sim, p); endDig(sim, p);
  // a world event does not outlive the last player in the Overworld, and that player sees it end
  if (from.dim === 0 && from.players.length === 1 && sim.events.active) sim.events.end(false);
  const i = from.players.indexOf(p);
  if (i >= 0) from.players.splice(i, 1);
  if (!from.players.length) suspendRealm(sim, from);
  p.dim = to; sim.realms[to].players.push(p);
  p.portalT = 0; p.portalArmed = false;
  // the spot a player last crossed from is a hint: it is used only when it lies at the gate stepped through, so a gate raised
  // somewhere else comes out at its own matching spot, and two players at one gate come out together (plan C.3)
  const hint = home ? null : p.portalReturn[to], ret = hint && Math.hypot(hint[0] - px, hint[2] - pz) <= GATE_R ? hint : null;
  if (home) { const s = p.bed; if (s) { b.teleport(s[0] + 0.5, s[1] + 0.6, s[2] + 0.5); p.pendingBed = true; } else { b.teleport(ws[0] + 0.5, SEA + 60, ws[1] + 0.5); p.arriving = 0; } }
  // a gate that is no longer there is found out on arrival (9)
  else if (ret) { b.teleport(ret[0] + 0.5, ret[1] + 0.1, ret[2] + 0.5); p.retCheck = true; }
  else { b.teleport(px + 0.5, 120, pz + 0.5); p.arriving = to; }
  if (to !== 0) sim.addFlag('dim:' + to);
  sendTp(sim, p, true, to === 0 ? tx('realm:cross.home') : tx('realm:cross.out', { place: tx(PLACES[to]) }));
}

/** Nobody is left in this realm (7.9): owned drops are held for their owners, and what lived here is gone. */
export function suspendRealm(sim: Sim, realm: Realm): void {
  mailDrops(sim, realm, null);
  realm.suspend();
}

/** Find footing after arriving somewhere new, and raise a return gate if the player came by portal. A gate another
 *  traveller raised near the arrival column is used instead while its blocks still say it is there (9). */
export function land(sim: Sim, p: SimPlayer): void {
  const b = p.body, w = sim.realms[p.dim], kind = p.arriving, x0 = Math.floor(b.x), z0 = Math.floor(b.z);
  p.arriving = -1;
  const free = (x: number, y: number, z: number): boolean => T_SOLID[w.getBlock(x, y - 1, z)] === 1 && T_OPAQUE[w.getBlock(x, y - 1, z)] === 1 && !w.getBlock(x, y, z) && !w.getBlock(x, y + 1, z) && !w.getBlock(x, y + 2, z) && !w.getBlock(x, y + 3, z);
  if (kind > 0) {
    for (const g of gatesNear(sim, w, kind, x0, z0, GATE_R)) {
      if (!w.ready(g.x, g.z)) continue;
      const st = gateStand(g);
      if (!gateIntact(w, g) || !free(st[0], st[1], st[2])) { sim.shared.gates.splice(sim.shared.gates.indexOf(g), 1); continue; }
      b.teleport(st[0] + 0.5, st[1] + 0.05, st[2] + 0.5);
      p.portalReturn[kind] = [g.x, g.y + 1, g.z];
      sim.sink.emit({ p: p.slot }, ['n', DIMS[kind].name, kind === 1 ? tx('realm:enter.1') : tx('realm:enter.2'), kind === 1 ? '#8af0d8' : '#c8d0ff']);
      p.safe[0] = b.x; p.safe[1] = b.y; p.safe[2] = b.z;
      return;
    }
  }
  // a chest, forge or bench is never built over while another site will do; one that must be is spilled first
  const held = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): boolean => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (w.getEnt(x, y, z)) return true;
    return false;
  };
  const clear = (x: number, y: number, z: number): void => { spillEnt(w, x, y, z); w.setBlock(x, y, z, 0); };
  // the gate and the sill it would write must not close over anybody (9), nor over what the crew keeps
  const room = (x: number, y: number, z: number): boolean => {
    if (kind <= 0) return true;
    if (!gateClear(w, { x, y: y - 1, z, alongX: true }, p)) return false;
    for (let a = -1; a <= 2; a++) if (!cellClear(w, x + a, y - 1, z + 1, p)) return false;
    return !held(x - 1, x + 2, y - 1, y + 4, z - 1, z + 1);
  };
  let best: [number, number, number] | null = null;
  // the arrival waits for 48 loaded blocks each way; the gate and its apron need 2 of them
  search: for (let r = 0; r <= 44; r += 2) for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = x0 + dx, z = z0 + dz;
    if (kind === 1) { for (let y = 60; y < 150; y++) if (free(x, y, z) && room(x, y, z)) { best = [x, y, z]; break search; } }
    else { let y = w.topY(x, z); while (y > 2 && !T_SOLID[w.getBlock(x, y, z)]) y--; if (y > 4 && free(x, y + 1, z) && !T_LIQUID[w.getBlock(x, y, z)] && w.getBlock(x, y, z) !== B.cloud && room(x, y + 1, z)) { best = [x, y + 1, z]; break search; } }
  }
  if (!best) {
    if (kind === 2) p.arriveMsg = tx('toast:no_land');
    const fy = kind === 2 ? 130 : 100;
    // the platform moves along x until it lies under nobody
    let fx = x0;
    for (let i = 0; i < 8; i++, fx = x0 + 6 * i) {
      let ok = room(fx, fy, z0);
      for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 3 && ok; dx++) ok = cellClear(w, fx + dx, fy - 1, z0 + dz, p);
      if (ok && !held(fx - 2, fx + 3, fy - 1, fy + 4, z0 - 2, z0 + 2)) break;
    }
    best = [fx, fy, z0];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 3; dx++) { spillEnt(w, fx + dx, fy - 1, z0 + dz); w.setBlock(fx + dx, fy - 1, z0 + dz, kind === 2 ? B.riftstone : B.gloomstone); for (let k = 0; k < 5; k++) clear(fx + dx, fy + k, z0 + dz); }
  }
  if (kind > 0) {
    for (let a = -1; a <= 2; a++) for (let k = 0; k < 5; k++) for (let dz = -1; dz <= 1; dz++) if (dz !== 0 || k > 0) { const id = w.getBlock(best[0] + a, best[1] + k, best[2] + dz); if (id && dz !== 0) clear(best[0] + a, best[1] + k, best[2] + dz); }
    for (let a = -1; a <= 2; a++) for (let k = -1; k <= 4; k++) spillEnt(w, best[0] + a, best[1] + k, best[2]);
    for (let a = -1; a <= 2; a++) spillEnt(w, best[0] + a, best[1] - 1, best[2] + 1);
    buildGate(w, kind, best[0], best[1] - 1, best[2], true);
    for (let a = -1; a <= 2; a++) w.setBlock(best[0] + a, best[1] - 1, best[2] + 1, kind === 1 ? B.gloomstone : B.riftstone);
    // after the last write: a change to one of its cells takes it out of the registry again
    sim.shared.gates.push({ kind: kind as 1 | 2, dim: p.dim, x: best[0], y: best[1] - 1, z: best[2], alongX: true });
    b.teleport(best[0] + 0.5, best[1] + 0.05, best[2] + 1.5);
    p.portalReturn[kind] = [best[0], best[1], best[2]];
    sim.sink.emit({ p: p.slot }, ['n', DIMS[kind].name, kind === 1 ? tx('realm:enter.1') : tx('realm:enter.2'), kind === 1 ? '#8af0d8' : '#c8d0ff']);
  } else b.teleport(best[0] + 0.5, best[1] + 0.05, best[2] + 0.5);
  p.safe[0] = b.x; p.safe[1] = b.y; p.safe[2] = b.z;
}

/** A loading player whose client has its area ready, once the sim holds the chunks round it too (under a manual clock
 *  every chunk it wants there, so the first counted step starts from the same world in every run): finish the journey,
 *  make sure the body has room where it stands, and put the player in play. */
export function arrive(sim: Sim, p: SimPlayer): void {
  const b = p.body, w = sim.realms[p.dim], ws = sim.shared.worldSpawn;
  if (!p.online || !p.loading || !p.clientReady || !w.store.areaReady(b.x, b.z, sim.opt.manual ? SIM_RADIUS : 3)) return;
  if (p.pendingBed) {
    // sent to a bed whose chunk was not loaded: now that it is, make sure the bed is still there
    const s = p.bed;
    p.pendingBed = false;
    if (s && p.dim === 0 && BLOCKS[w.getBlock(s[0], s[1], s[2])].use === 'bed') { const q = standSpot(w, s[0], s[1], s[2]); b.teleport(q[0], q[1], q[2]); }
    else { p.bed = null; p.arriveMsg = tx('toast:bed_gone'); b.teleport(ws[0] + 0.5, SEA + 60, ws[1] + 0.5); p.arriving = 0; sendTp(sim, p, true); return; }
  }
  if (p.retCheck) {
    // sent to where a gate was: a sheet of its kind must still be beside the spot, else the way home is gone
    p.retCheck = false;
    if (!portalNear(w, p.dim === 0 ? 0 : p.dim, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z))) { delete p.portalReturn[p.dim]; p.arriving = p.dim; }
  }
  if (p.arriving >= 0) land(sim, p);
  checkPosition(sim, p);
  // the stall rule counts from here
  p.loading = false; p.portalArmed = false; p.lastMoveTick = sim.tick;
  fillCredits(p);
  sendTp(sim, p, false);
  if (p.arriveMsg) { sim.sink.emit({ p: p.slot }, ['t', p.arriveMsg, '#ff9a8a']); p.arriveMsg = ''; }
  if (p.deadOnJoin) { p.deadOnJoin = false; sim.sink.send(p.slot, { t: 'dead', cause: '', lost: 0, at: p.deathAt ?? [p.dim, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)] }); }
  if (p.fresh && p.dim === 0 && !sim.flags.has('started')) {
    sim.addFlag('started');
    sim.sink.emit({ p: p.slot }, ['n', sim.world.name, tx('banner.sub:first'), '#ffe9a8']);
  }
}

/** Standing in a portal sheet charges the crossing; stepping out lets it fade. */
export function tickPortal(sim: Sim, p: SimPlayer, dt: number): void {
  const b = p.body, id = sim.realms[p.dim].getBlock(Math.floor(b.x), Math.floor(b.y + 0.5), Math.floor(b.z));
  const kind = id === B.hollow_portal ? 1 : id === B.rift_portal ? 2 : 0;
  if (!kind) { p.portalArmed = true; if (p.portalT > 0) p.portalT = Math.max(0, p.portalT - dt * 2); return; }
  if (!p.portalArmed || p.window !== null || p.uiOpen) return;
  if (p.portalT === 0) sim.sink.emit({ p: p.slot }, ['s', 'portal', 1, 1]);
  p.portalT += dt;
  if (p.portalT >= 1.6) travel(sim, p, p.dim === kind ? 0 : kind);
}

// ---- Waystone & Town Hub fast-travel ---------------------------------------------------------

const PYLON_MATCH_R = 4;
const SHRINE_MATCH_R = 8;
const PYLON_FREE_R = 6;

interface WaystoneMatch {
  kind: 'pylon' | 'shrine';
  dim: 0 | 1 | 2;
  x: number;
  y: number | null;
  z: number;
}

const refuseTravel = (sim: Sim, p: SimPlayer, text: string): false => {
  sim.sink.emit({ p: p.slot }, ['t', text, '#ff9a8a']);
  return false;
};

function resolveWaystone(sim: Sim, dim: number, x: number, z: number): WaystoneMatch | null {
  if (dim !== 0 && dim !== 1 && dim !== 2) return null;
  const pylons = sim.shared.pylons;
  if (pylons) {
    const r2 = PYLON_MATCH_R * PYLON_MATCH_R;
    for (let i = 0; i < pylons.length; i++) {
      const [d, px, py, pz] = pylons[i];
      if (d === dim && (px - x) ** 2 + (pz - z) ** 2 <= r2) {
        return { kind: 'pylon', dim, x: px, y: py, z: pz };
      }
    }
  }
  const landmarks = sim.shared.landmarks;
  if (landmarks) {
    const r2 = SHRINE_MATCH_R * SHRINE_MATCH_R;
    for (let i = 0; i < landmarks.length; i++) {
      const [kind, d, lx, lz] = landmarks[i];
      if (kind === 'seam_wayshrine' && d === dim && (lx - x) ** 2 + (lz - z) ** 2 <= r2) {
        return { kind: 'shrine', dim, x: lx, y: null, z: lz };
      }
    }
  }
  return null;
}

/** True when (dim, x, z) matches a placed Waystone Pylon (within 4 blocks) or a discovered Seam Wayshrine (within 8 blocks). */
export function waystoneMatches(sim: Sim, dim: number, x: number, z: number): boolean {
  return resolveWaystone(sim, dim, x, z) !== null;
}

/** True when `p` is standing within `radius` blocks of any placed Waystone Pylon in their current realm. */
function nearPlacedPylon(sim: Sim, p: SimPlayer, radius = PYLON_FREE_R): boolean {
  const pylons = sim.shared.pylons;
  if (!pylons?.length) return false;
  const b = p.body, r2 = radius * radius;
  for (let i = 0; i < pylons.length; i++) {
    const [d, px, py, pz] = pylons[i];
    if (d !== p.dim) continue;
    const dx = px + 0.5 - b.x, dy = py - b.y, dz = pz + 0.5 - b.z;
    if (dx * dx + dy * dy + dz * dz <= r2) return true;
  }
  return false;
}

/** Cleanly relocate `p` to `(dim, x, y, z)` across or within realms, suspending vacated realms and landing safely. */
function warpTo(sim: Sim, p: SimPlayer, dim: 0 | 1 | 2, x: number, y: number | null, z: number, loadMsg: string): void {
  const b = p.body, fromDim = p.dim;
  endWindow(sim, p);
  endDig(sim, p);
  p.pendingBed = false;
  p.retCheck = false;
  if (dim !== fromDim) {
    const from = sim.realms[fromDim];
    if (from.dim === 0 && from.players.length === 1 && sim.events.active) sim.events.end(false);
    const i = from.players.indexOf(p);
    if (i >= 0) from.players.splice(i, 1);
    if (!from.players.length) suspendRealm(sim, from);
    p.dim = dim;
    sim.realms[dim].players.push(p);
    p.portalT = 0;
    p.portalArmed = false;
  }
  const dest = sim.realms[dim];
  const ix = Math.floor(x), iz = Math.floor(z);
  const ready = dest.store.areaReady(ix, iz, 1);
  if (dim === fromDim && ready) {
    let sy = y;
    if (sy === null) {
      let top = dest.topY(ix, iz);
      while (top > 2 && !T_SOLID[dest.getBlock(ix, top, iz)]) top--;
      sy = top > 2 ? top + 1 : SEA + 1;
    }
    const q = standSpot(dest, ix, Math.floor(sy), iz);
    b.teleport(q[0], q[1], q[2]);
    checkPosition(sim, p);
    p.safe[0] = b.x; p.safe[1] = b.y; p.safe[2] = b.z;
    sendTp(sim, p, false);
    return;
  }
  if (y !== null) {
    if (ready) {
      const q = standSpot(dest, ix, Math.floor(y), iz);
      b.teleport(q[0], q[1], q[2]);
    } else {
      b.teleport(ix + 0.5, Math.floor(y) + 1.05, iz + 0.5);
    }
    p.arriving = -1;
    sendTp(sim, p, true, loadMsg);
    return;
  }
  b.teleport(ix + 0.5, dim === 0 ? SEA + 60 : 120, iz + 0.5);
  p.arriving = dim;
  sendTp(sim, p, true, loadMsg);
}

/** Map fast-travel to Home (bedroll/spawn), Living Town Hub, or a validated Waystone Pylon / Seam Wayshrine. */
export function fastTravelTo(sim: Sim, p: SimPlayer, target: TravelTarget): boolean {
  if (!active(p) || p.stats.dead) return false;
  if (p.recallT > 0) return refuseTravel(sim, p, tx('map.ui:cooling', { s: Math.ceil(p.recallT) }));
  if (inFight(sim, p)) return false;

  if (target.kind === 'home') {
    if (p.inv.count('recall_stone') <= 0) return refuseTravel(sim, p, tx('map.ui:no_stone'));
    return recall(sim, p);
  }

  if (target.kind === 'town') {
    const hasStone = p.inv.count('recall_stone') > 0;
    if (!hasStone && !consumeWaystoneCharge(sim, p)) return refuseTravel(sim, p, tx('map.ui:no_charge'));
    p.recallT = 20;
    p.statsDirty = true;
    const hub = townHubOf(sim);
    const ws = sim.shared.worldSpawn;
    const tx0 = hub ? hub[0] : ws[0];
    const ty0 = hub ? hub[1] : null;
    const tz0 = hub ? hub[2] : ws[1];
    sim.sink.emit({ p: p.slot }, ['s', 'teleport', 1, 1]);
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:waystone_travel'), '#8ef0ff']);
    warpTo(sim, p, 0, tx0, ty0, tz0, p.dim !== 0 ? tx('realm:cross.home') : tx('realm:returning'));
    return true;
  }

  if (target.kind === 'waystone') {
    if (target.dim === undefined || target.x === undefined || target.z === undefined) {
      return refuseTravel(sim, p, tx('map.ui:waystone_invalid'));
    }
    const dim = target.dim as 0 | 1 | 2;
    if (dim !== 0 && !sim.flags.has('dim:' + dim)) {
      return refuseTravel(sim, p, tx('map.ui:no_crossing'));
    }
    const match = resolveWaystone(sim, dim, target.x, target.z);
    if (!match) return refuseTravel(sim, p, tx('map.ui:waystone_invalid'));
    if (!nearPlacedPylon(sim, p) && !consumeWaystoneCharge(sim, p)) {
      return refuseTravel(sim, p, tx('map.ui:no_charge'));
    }
    p.recallT = 15;
    p.statsDirty = true;
    sim.sink.emit({ p: p.slot }, ['s', 'portal', 1, 1]);
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:waystone_travel'), '#8ef0ff']);
    const loadMsg = dim === p.dim
      ? tx('realm:raising')
      : dim === 0
        ? tx('realm:cross.home')
        : tx('realm:cross.out', { place: tx(PLACES[dim]) });
    warpTo(sim, p, match.dim, match.x, match.y, match.z, loadMsg);
    return true;
  }

  return false;
}

