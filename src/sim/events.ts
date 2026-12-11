// World events: night raids, the recurring Hollow Moon, and Ashen Host invasions that scale
// with how many bosses have fallen. They belong to the Overworld; their state is shared.events
// (a: which is running, k: kills, g: goal, l: day of the last Ashen Host, n: players at start). More players make a bigger host (7.5).
import { T_LIQUID, T_SOLID } from '../data/blocks';
import { DIMS } from '../data/dims';
import { tx } from '../core/text';
import { dropItem } from './actions';
import { DARK_MOON_DAY } from './clock';
import { PEOPLE } from './codex';
import type { Mob } from './mobs';
import { active, gainXp, type SimPlayer } from './player';
import type { Sim } from './sim';
import { sandHeld } from './spawn';
import type { Realm } from './realm';
import { darkRaids, drawSources } from './turn';
import { duskPack } from './stones';
import { marchMul } from './standing';
import { stopWorldEvent } from './worldEvents';

/** The goal of a raid or a march for one player. */
const baseGoal = (kind: 'raid' | 'ashen', diff: number): number => (kind === 'raid' ? 10 + diff * 3 : 18 + diff * 6);
/** The solid cell nearest level `y0` in column (x, z), within 12, with two open cells over it to stand in; 0 for none. */
function floorNear(w: Realm, x: number, y0: number, z: number): number {
  const open = (y: number): boolean => !T_SOLID[w.getBlock(x, y, z)];
  for (let d = 0; d <= 12; d++) for (const y of d ? [y0 - 1 + d, y0 - 1 - d] : [y0 - 1]) if (y > 1 && T_SOLID[w.getBlock(x, y, z)] && open(y + 1) && open(y + 2)) return y;
  return 0;
}
const online = (l: readonly SimPlayer[]): SimPlayer[] => l.filter((p) => p.online);

export class EventSim {
  private spawnT = 0; private lastPhase = -1;
  /** Players in the Overworld when the running event started. */
  private n = 1;
  constructor(private sim: Sim) {
    const ev = sim.shared.events, a = ev.a;
    if (a) sim.realms[0].mobs.pressure = a === 'moon' ? 0.8 : 1;
    // older saves did not store `n`; fall back to reading it back from the goal
    if (a === 'raid' || a === 'ashen') this.n = typeof ev.n === 'number' && ev.n >= 1
      ? Math.round(ev.n)
      : Math.max(1, Math.round((ev.g / baseGoal(a, sim.difficulty()) - 1) / 0.5 + 1));
  }
  get active(): 'raid' | 'moon' | 'ashen' | null { return this.sim.shared.events.a; }

  start(kind: 'raid' | 'moon' | 'ashen'): void {
    const sim = this.sim, ev = sim.shared.events, diff = sim.difficulty(), mobs = sim.realms[0].mobs, to = { dim: 0 };
    if (sim.worldEvent) sim.worldEvent = stopWorldEvent(sim, sim.worldEvent, false, true);
    ev.a = kind; ev.k = 0; this.spawnT = 3;
    this.n = Math.max(1, online(sim.realms[0].players).length);
    ev.n = this.n;
    const goal = (k: 'raid' | 'ashen'): number => Math.round(baseGoal(k, diff) * (1 + 0.5 * (this.n - 1)));
    if (kind === 'raid') { ev.g = goal('raid'); sim.sink.emit(to, ['n', tx('banner:raid.start'), tx('banner.sub:raid.start'), '#ff9a8a']); sim.sink.emit(to, ['s', 'horn', 1, 1]); mobs.pressure = 1; }
    else if (kind === 'ashen') { ev.g = goal('ashen'); sim.sink.emit(to, ['n', tx('banner:ashen.start'), tx('banner.sub:ashen.start'), '#ffb86a']); sim.sink.emit(to, ['s', 'horn', 1, 1]); mobs.pressure = 1; ev.l = Math.floor(sim.shared.clock); }
    else { sim.sink.emit(to, ['n', tx('banner:moon.start'), tx('banner.sub:moon.start'), '#ff8ad0']); sim.sink.emit(to, ['s', 'bell', 1, 1]); mobs.pressure = 0.8; }
    sim.codex.started(kind);
  }
  end(won: boolean): void {
    const sim = this.sim, ev = sim.shared.events, kind = ev.a, realm = sim.realms[0], mobs = realm.mobs, to = { dim: 0 };
    if (!kind) return;
    ev.a = null; delete ev.n; mobs.pressure = 0;
    sim.codex.ended(kind);
    sim.hub.emit('eventEnd', kind, won);
    if (kind === 'moon') { sim.sink.emit(to, ['n', tx('banner:moon.end'), '', '#c8d0e8']); return; }
    if (won) {
      const coins = (kind === 'ashen' ? 60 : 25) * (1 + sim.difficulty());
      const won = online(realm.players);
      for (const p of won) { p.inv.coins += coins; p.inv.touch(); gainXp(sim, p, 40 + sim.difficulty() * 30); }
      sim.sink.emit(to, ['n', kind === 'ashen' ? tx('banner:ashen.won') : tx('banner:raid.won'), tx('banner.sub:event.won', { n: coins }), '#b8f070']);
      sim.sink.emit(to, ['s', 'levelup', 1, 1]);
      if (kind === 'ashen') { sim.addFlag('event:ashen'); for (const p of won) { const left = p.inv.add({ k: 'ash_token', n: 4 + sim.difficulty() * 2 }); if (left) dropItem(sim, p, { k: 'ash_token', n: left }); } }
      sim.addFlag('event:' + kind);
    } else sim.sink.emit(to, ['n', kind === 'raid' ? tx('banner:raid.lost') : tx('banner:ashen.lost'), '', '#c8d0e8']);
    for (const m of mobs.list) if (m.active && m.event && !m.boss) mobs.remove(m);
  }
  /** A kill in realm `dim`: only the overworld's count toward its event (a boss's adds elsewhere are marked event too).
   *  Nobody counts the dead people (plan D.2): a fighter killed adds nothing. A raid counts its feeders killed; a march
   *  counts its fighters as they come up, and is beaten off once all of them have and none is still standing. */
  onKill(m: Mob, dim: number): void {
    const ev = this.sim.shared.events;
    if (dim !== 0 || !ev.a || ev.a === 'moon' || !m.event) return;
    if (ev.a === 'ashen') { this.checkMarch(); return; }
    if (PEOPLE.has(m.def.key)) return;
    ev.k++;
    if (ev.k >= ev.g) this.end(true);
  }
  /** The march is beaten off when every fighter of its count has come up and none of them is standing. */
  private checkMarch(): void {
    const ev = this.sim.shared.events;
    if (ev.a === 'ashen' && ev.k >= ev.g && this.sim.realms[0].mobs.count((q) => q.event && !q.boss && PEOPLE.has(q.def.key)) === 0) this.end(true);
  }

  tick(dt: number): void {
    const sim = this.sim, ev = sim.shared.events, realm = sim.realms[0], mobs = realm.mobs, rnd = sim.rnd, t = sim.shared.clock % 1, day = Math.floor(sim.shared.clock);
    if (!realm.players.some((p) => p.online)) { if (ev.a) this.end(false); this.lastPhase = t < 0.5 ? 0 : 1; return; }
    const phase = t < 0.5 ? 0 : 1;
    if (this.lastPhase >= 0 && phase !== this.lastPhase && !mobs.boss() && !sim.worldEvent) {
      if (phase === 1) {
        // dusk
        if (ev.a === 'ashen') this.end(false);
        // docs/rpg/DESIGN.md 11.2: sitters with no charge go home and the charge window shuts before anything is judged;
        // after boss:8 a pack comes unless a stone is held, in place of the roll
        const pack = duskPack(sim);
        if (pack) { this.start('raid'); ev.g = Math.round(ev.g * pack); }
        else if (sim.flags.has('boss:8')) { /* a held stone keeps the night clear */ }
        // no raid is rolled on a moon night (the moon itself rises from state, below), until raids fall on it too (7.2);
        // what the crew stores near its beds raises the chance (7.2)
        else if (!(day % 8 === DARK_MOON_DAY && sim.flags.has('boss:3') && !darkRaids(sim)) && (sim.flags.has('boss:1') || sim.npcs.count() >= 2) && rnd() < Math.min(0.7, 0.22 + 0.04 * drawSources(sim))) this.start('raid');
      } else {
        // dawn
        if (ev.a === 'raid' || ev.a === 'moon') this.end(false);
        // docs/rpg/DESIGN.md 6.2: at sand notch 1 marches pass the crew's houses by more often
        if (sim.flags.has('boss:2') && day - ev.l >= 3 && rnd() < 0.2 * marchMul(sim)) this.start('ashen');
      }
    }
    this.lastPhase = phase;
    // The moon starts from state, not from the dusk edge: a dusk spent in another dimension or in a boss
    // fight would otherwise skip it for another eight days.
    if (!ev.a && phase === 1 && day % 8 === DARK_MOON_DAY && sim.flags.has('boss:3') && !mobs.boss()) this.start('moon');
    if (ev.a !== 'raid' && ev.a !== 'ashen') return;
    if (ev.a === 'ashen' && ev.k >= ev.g) { this.checkMarch(); return; }
    this.spawnT -= dt;
    if (this.spawnT > 0 || mobs.count((m) => m.event) >= 8 + sim.difficulty() + 3 * (this.n - 1)) return;
    // each wave gathers round one player in play, drawn at random. With nobody in play the wave waits.
    const act = realm.players.filter(active);
    if (!act.length) return;
    const pl = act.length === 1 ? act[0] : act[Math.floor(rnd() * act.length)];
    this.spawnT = 4.5;
    const p = pl.body, diff = sim.difficulty();
    const n = 2 + Math.floor(rnd() * 2);
    this.spawnWave(realm, p.x, p.z, n, () => {
      const roll = rnd();
      return ev.a === 'raid' && sim.flags.has('boss:8') && rnd() < 0.2 ? 'stonegnawer' : ev.a === 'raid' ? (roll < 0.6 ? 'gloomshade' : roll < 0.85 ? 'thornling' : sim.flags.has('boss:2') ? 'ashen_raider' : 'gloomshade')
        : roll < 0.55 ? 'ashen_raider' : roll < 0.85 ? 'ashen_hexer' : diff >= 3 || ev.k > ev.g * 0.5 ? 'siege_brute' : 'ashen_raider';
    }, (m) => {
      if (ev.a !== 'ashen') return false;
      sim.codex.marchUp(m.def.key, ev.k, ev.g); ev.k++;
      return ev.k >= ev.g;
    });
  }
  /** Up to `n` creatures of a wave 18 to 28 strides round (x, z), each hardened as a wave is (`1 + 0.7 d` life). `pick`
   *  names each one's kind once its place is found; `after` may stop the wave. `y0`: the level to come up near, in a
   *  realm with a roof, whose column tops are its bedrock. */
  private spawnWave(realm: Realm, x0: number, z0: number, n: number, pick: () => string, after: (m: Mob) => boolean = () => false, y0: number | null = null, event = true): void {
    const sim = this.sim, rnd = sim.rnd, w = realm, mobs = realm.mobs, diff = sim.difficulty();
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, r = 18 + rnd() * 10, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r);
      let y: number;
      if (y0 === null) {
        y = w.topY(x, z);
        while (y > 1 && !T_SOLID[w.getBlock(x, y, z)]) y--;
      } else y = floorNear(w, x, Math.floor(y0), z);
      if (y < 2 || T_LIQUID[w.getBlock(x, y + 1, z)] || sandHeld(realm, x, z)) continue;
      const key = pick();
      const m = mobs.spawn(key, x + 0.5, y + 1.05, z + 0.5);
      if (m) {
        m.event = event; m.dmgMul = 1 + diff * 0.45; m.hp = m.maxHp = Math.round(m.def.hp * (1 + diff * 0.7));
        if (after(m)) break;
      }
    }
  }
  /** A one-off wave of `count` creatures of `kinds` round (x, z) (docs/rpg/DESIGN.md 4.5, 11.2): the opened Sealed Jar, a
   *  held stone's road. Not counted toward a running event. */
  wave(realm: Realm, x: number, y: number, z: number, kinds: readonly string[], count: number): void {
    if (!kinds.length || count <= 0) return;
    const rnd = this.sim.rnd;
    this.spawnWave(realm, x, z, count, () => kinds[kinds.length === 1 ? 0 : Math.floor(rnd() * kinds.length)], undefined, DIMS[realm.dim].hasSky ? null : y, false);
  }
}
