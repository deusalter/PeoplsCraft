// What a kill pays (7.4): experience, coins and the drop table, to every player the kill counts for, by record id.
import { type Item, item, rollModifier } from '../data/items';
import { tx } from '../core/text';
import { endFight, onBossGone, SCALE_R } from './boss';
import { BURST } from './fx';
import { type Mob, defIndex } from './mobs';
import { active, gainXp, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { SharedState, Sim } from './sim';
import { GREAT_REMAINS } from '../data/harm';
import type { Drop } from '../data/blocks';
import { burnedKill, burnedRows } from './states';
import { forcedDrop } from './old';
import { dealGreat, grownXp } from './stones';
import { recordBountyKill } from './townProgression';
import { maybeTriggerTurningEruption } from './worldEvolution';
import { onWorldEventKill } from './worldEvents';

/** Stacks `mail` holds at most; what comes beyond them is lost. */
export const MAIL_MAX = 36;

/** Into a player's mail, folded into a stack of the same item where there is room. */
export function toMail(p: SimPlayer, it: Item): void {
  let n = it.n;
  const st = item(it.k).stack;
  if (!it.m && !it.t) for (const s of p.mail) if (s.k === it.k && !s.m && !s.t && s.n < st && n > 0) { const t = Math.min(n, st - s.n); s.n += t; n -= t; }
  while (n > 0 && p.mail.length < MAIL_MAX) { const t = Math.min(n, st); const copy: Item = { k: it.k, n: t }; if (it.m) copy.m = it.m; if (it.t) copy.t = it.t; p.mail.push(copy); n -= t; }
  p.unsaved = true;
}
/** A credit for an id that is not in memory: paid by `join` (3.3), saved with the world record that caused it. `sb`: bits
 *  of the eight paid for (docs/rpg/DESIGN.md 1.4), set on the player at the join. */
export function owe(s: SharedState, id: string, xp: number, coins: number, items: Item[], sb = 0): void {
  const o = s.owed[id] ?? (s.owed[id] = { xp: 0, coins: 0, items: [] });
  o.xp += xp; o.coins += coins;
  if (sb) o.sb = (o.sb ?? 0) | sb;
  for (const it of items) { const copy: Item = { k: it.k, n: it.n }; if (it.m) copy.m = it.m; if (it.t) copy.t = it.t; o.items.push(copy); }
}
/** Experience for a player in memory: with the level-up message when it is online, silently when it is not. */
function payXp(sim: Sim, p: SimPlayer, n: number): void {
  if (p.online) { gainXp(sim, p, n); return; }
  if (p.stats.addXp(Math.round(n))) { p.stats.recompute(p.inv); p.stats.hp = p.stats.maxHp; }
}

/** Who a death pays, in a fixed order: everyone who hurt it; for a boss also its participants and the active players within
 *  64 blocks of it or of its altar. A creature nobody hurt pays nobody. */
export function eligible(realm: Realm, m: Mob): string[] {
  const out = new Set<string>(m.hitBy.keys());
  if (m.boss) {
    for (const id of m.boss.parts) out.add(id);
    const a = m.boss.altar;
    for (const q of realm.players) if (active(q) && (Math.hypot(q.body.x - m.x, q.body.z - m.z) <= SCALE_R || Math.hypot(q.body.x - a[0], q.body.z - a[2]) <= SCALE_R)) out.add(q.id);
  }
  return [...out];
}

/** What a kill pays from its drop table (docs/rpg/DESIGN.md 2.3, 11.2): a burned kill leaves out raw remains that are
 *  not an older animal's, and great remains dealt among the strikers leave the great-remains row out of each share. */
function rows(d: Mob['def'], burned: boolean, dealt: boolean): readonly Drop[] {
  let l: readonly Drop[] = burned ? burnedRows(d.drops) : d.drops;
  if (dealt) l = l.filter((r) => !GREAT_REMAINS.includes(r[0]));
  return l;
}
/** One eligible id's share, rolled for it alone. In play here: owned drops. In memory elsewhere: mail. Absent: `shared.owed`, luck 0.
 *  `burned`: no coins (2.3); an older animal's share goes into the pack (8.2 Pay). */
function share(realm: Realm, m: Mob, id: string, burned: boolean, dealt: boolean): void {
  const sim = realm.sim, rnd = sim.rnd, d = m.def, q = sim.players.get(id) ?? null, drops = rows(d, burned, dealt), xp = d.xp * grownXp(m);
  const here = !!q && active(q) && q.dim === realm.dim, luck = q ? 1 + q.stats.d.luck : 1;
  const coins = (): number => (burned ? 0 : Math.round((d.coins[0] + rnd() * (d.coins[1] - d.coins[0])) * luck));
  if (!q) {
    const c = coins(), items: Item[] = [];
    if (d.elder) items.push({ k: d.elder.remains, n: 1 });
    for (const [k, chance, a, b] of drops) {
      if (rnd() > chance && !forcedDrop(sim, k)) continue;
      items.push({ k, n: a + Math.floor(rnd() * (b - a + 1)), m: rollModifier(k, rnd, d.boss ? 0.7 : 0.4) });
    }
    owe(sim.shared, id, Math.round(xp), Math.max(0, c), items, d.boss ? 1 << (d.boss.n - 1) : 0);
    sim.hub.emit('paid', id, d);
    return;
  }
  payXp(sim, q, xp);
  // the eight paid for, by bit (docs/rpg/DESIGN.md 1.2: a point of practice for each)
  if (d.boss && !(q.stats.sb & (1 << (d.boss.n - 1)))) { q.stats.sb |= 1 << (d.boss.n - 1); q.invDirty = true; sim.rpgRev++; }
  const c = coins();
  if (c > 0) {
    q.inv.coins += c; q.inv.touch(); sim.codex.paid();
    if (here) {
      sim.sink.emit({ p: q.slot }, ['f', m.x, m.y + m.h + 0.6, m.z, tx('toast:kill_coins', { n: c }), '#f2c14e', false]);
      if (c > 20) sim.sink.emit({ p: q.slot }, ['s', 'coin', 1, 1]);
    }
  }
  // Boss loot pops up at its owner: the body may be over the void, inside rock or under the sand.
  // In mid-air (or dead) it goes to the last place the owner stood, so it cannot fall out of the world.
  const p = q.body, sf = q.safe, air = q.stats.dead || (!p.onGround && !p.inWater && !p.flying && Math.hypot(sf[0] - p.x, sf[1] - p.y, sf[2] - p.z) < 32);
  const lx = air ? sf[0] : p.x, ly = (air ? sf[1] : p.y) + 1.2, lz = air ? sf[2] : p.z;
  // an older animal's share goes straight into the pack, what does not fit to mail: its body may lie over the void (8.2 Pay)
  const pack = (it: Item): void => { const left = q.inv.add(it); if (left) toMail(q, { ...it, n: left }); q.inv.touch(); };
  if (d.elder) pack({ k: d.elder.remains, n: 1 });
  for (const [k, chance, a, b] of drops) {
    if (rnd() > chance * (d.boss ? 1 : luck) && !forcedDrop(sim, k)) continue;
    const it = { k, n: a + Math.floor(rnd() * (b - a + 1)), m: rollModifier(k, rnd, d.boss ? 0.7 : 0.4) };
    if (d.elder) pack(it);
    else if (!here) toMail(q, it);
    else if (d.boss) realm.drops.spawn(lx, ly, lz, it, (rnd() - 0.5) * 1.5, 3.5, (rnd() - 0.5) * 1.5, 0.3, id);
    else realm.drops.spawn(m.x, m.y + m.h * 0.5, m.z, it, undefined, undefined, undefined, 0.35, id, d.key);
  }
  // Hardmode Awakening (`boss:3` Kankāl defeated): hostiles drop Seam Essence + rare mythic chase relics!
  if (sim.flags.has('boss:3') && d.hostile && !d.boss && !d.elder && !burned) {
    if (rnd() < 0.18 * luck) {
      const ess: Item = { k: 'seam_essence', n: 1 };
      if (!here) toMail(q, ess); else realm.drops.spawn(m.x, m.y + m.h * 0.5, m.z, ess, undefined, undefined, undefined, 0.35, id, d.key);
    }
    if (rnd() < 0.025 * luck) {
      const pool = realm.dim === 2
        ? ['blink_shard', 'seeker_harp', 'halo_scepter', 'berserk_heart']
        : realm.dim === 1
          ? ['halo_scepter', 'splitter_glaive', 'vampire_fang', 'berserk_heart']
          : ['vampire_fang', 'splitter_glaive', 'ember_flail', 'void_harpoon'];
      const pick = pool[Math.floor(rnd() * pool.length)];
      const myth: Item = { k: pick, n: 1, m: rollModifier(pick, rnd, 0.65) };
      if (!here) toMail(q, myth); else realm.drops.spawn(m.x, m.y + m.h * 0.5, m.z, myth, (rnd() - 0.5) * 1.2, 3.2, (rnd() - 0.5) * 1.2, 0.35, id, d.key);
    }
  }
  sim.hub.emit('paid', q, d);
}

export function onMobKilled(realm: Realm, m: Mob): void {
  const sim = realm.sim, d = m.def, burned = burnedKill(m);
  // a repeat kill of one of the eight deals its great remains among the strikers (11.2)
  const dealt = !!d.boss && sim.flags.has('boss:' + d.boss.n) && dealGreat(realm, m);
  const ids = eligible(realm, m);
  for (const id of ids) share(realm, m, id, burned, dealt);
  // a burned feeder's strikers are told why it paid no coin (2.3)
  if (burned && !d.boss && !d.elder) for (const id of ids) { const q = sim.players.get(id); if (q) sim.sink.emit({ p: q.slot }, ['t', tx('toast:burned_kill'), '#e0a060']); }
  if (burned) sim.hub.emit('burnedKill', m, m.burnBy ? sim.players.get(m.burnBy) ?? null : null);
  sim.events.onKill(m, realm.dim);
  if (ids.length) recordBountyKill(sim, m.def.key, realm.dim);
  onWorldEventKill(sim, m, realm.dim);
  if (m.elder) sim.elders.killedAt(m);
  if (d.boss) {
    // the day of every kill of one of the eight, which the fresh ask and growth read (5.2, 11.4)
    const st = (sim.shared.stones ??= {}), day = Math.floor(sim.shared.clock);
    st[d.boss.n] = { g: st[d.boss.n]?.g ?? 0, held: st[d.boss.n]?.held ?? 0, killed: day };
    sim.rpgRev++;
    const first = !sim.flags.has('boss:' + d.boss.n);
    if (first) sim.hub.emit('firstKill', d.boss.n);
    endFight(realm, m, 'won');
    // the day of the first kill, kept for what changes eight nights after it (plan D.2)
    if (first) {
      sim.addFlag('bossday:' + d.boss.n + ':' + Math.floor(sim.shared.clock));
      if (d.boss.n === 3 && realm.dim === 0) maybeTriggerTurningEruption(sim, m.x, m.y, m.z);
    }
    sim.addFlag('boss:' + d.boss.n);
    sim.sink.emit({ dim: realm.dim }, ['n', tx('eight.line:fallen', { name: d.name }), d.boss.n === 8 ? '' : tx('eight.line:fallen.sub'), '#ffe27a']);
    sim.sink.emit({ dim: realm.dim }, ['s', 'levelup', 1, 1]); sim.sink.emit({ dim: realm.dim }, ['k', 0.6]);
    realm.burst(BURST.bossDeath, m.x, m.y + m.h * 0.5, m.z, defIndex(m.def));
    onBossGone(realm, m, true);
  }
}
