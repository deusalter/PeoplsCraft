// Cross-checks the data tables at startup (development builds only): every reference must
// resolve, every texture needs a painter, and no two recipes may claim the same grid.
import { PAINTERS } from '../render/textures';
import { BLOCKS, TEXTURE_NAMES } from '../data/blocks';
import { ITEMS, TAGGED } from '../data/items';
import { LOOT } from '../data/loot';
import { MAX_PARTS, MOB_LIST, MOBS, PROJECTILES, type Part } from '../data/mobs';
import { BOSS_BARS } from '../data/hudstyle';
import { NPCS } from '../data/npcs';
import { QUESTS } from '../data/quests';
import { RECIPES, SMELTS, STATION_NAMES } from '../data/recipes';
import { sourceOf } from '../data/sources';
import { matchRecipe, Slot } from '../sim/inventory';

const STATIONS = Object.keys(STATION_NAMES);

export function validateData(): string[] {
  const bad: string[] = [];
  const has = (k: string, where: string): void => { if (k[0] === '#' ? !TAGGED.has(k.slice(1)) : !ITEMS.has(k)) bad.push(`${where}: unknown item "${k}"`); };
  for (const n of TEXTURE_NAMES) if (!PAINTERS[n]) bad.push(`texture "${n}" has no painter`);
  for (const b of BLOCKS) for (const d of b.drops) has(d[0], 'block ' + b.key);
  const seen = new Map<string, string>();
  for (const r of RECIPES) {
    has(r.out, 'recipe');
    if (r.shape) {
      for (const row of r.shape) for (const ch of row) if (ch !== ' ') { if (!r.key || !r.key[ch]) bad.push(`recipe ${r.out}: no key for "${ch}"`); else has(r.key[ch], 'recipe ' + r.out); }
      const sig = r.station + '|' + r.shape.map((row) => [...row].map((c) => (c === ' ' ? '_' : r.key![c])).join(',')).join('/');
      if (seen.has(sig)) bad.push(`recipes ${seen.get(sig)} and ${r.out} share a pattern`); else seen.set(sig, r.out);
    } else {
      for (const [k] of r.in!) has(k, 'recipe ' + r.out);
      const sig = r.station + '|' + r.in!.map((i) => i[0] + 'x' + i[1]).sort().join(',');
      if (seen.has(sig)) bad.push(`recipes ${seen.get(sig)} and ${r.out} share ingredients`); else seen.set(sig, r.out);
      if (r.in!.reduce((s, i) => s + i[1], 0) > 9) bad.push(`recipe ${r.out} needs more than 9 cells`);
    }
  }
  for (const s of SMELTS) { has(s.in, 'smelt'); has(s.out, 'smelt'); }
  for (const [k, t] of Object.entries(LOOT)) for (const e of [...t.entries, ...(t.always ?? [])]) has(e[0], 'loot ' + k);
  for (const m of MOB_LIST) {
    for (const d of m.drops) has(d[0], 'mob ' + m.key);
    if (m.proj && !PROJECTILES[m.proj]) bad.push(`mob ${m.key}: unknown projectile ${m.proj}`);
    if (m.parts.length > MAX_PARTS) bad.push(`mob ${m.key}: ${m.parts.length} boxes, the limit is ${MAX_PARTS}`);
    if ((m.boss?.seg?.length ?? 0) > MAX_PARTS) bad.push(`mob ${m.key}: its body segment has more than ${MAX_PARTS} boxes`);
    m.boss?.seg?.forEach((q, i, all) => { if (q.par && !all.slice(0, i).some((o) => o.n === q.par)) bad.push(`mob ${m.key}: segment box ${i} rides on "${q.par}", which no earlier box names`); });
    if (m.boss?.segments && !m.boss.seg) bad.push(`boss ${m.key}: has body segments but no seg box list`);
    m.parts.forEach((q, i) => {
      if (q.par && !m.parts.slice(0, i).some((o) => o.n === q.par)) bad.push(`mob ${m.key}: box ${i} rides on "${q.par}", which no earlier box names`);
      if (q.ph && (q.ph[0] > q.ph[1] || !m.boss)) bad.push(`mob ${m.key}: box ${i} has a bad or unused phase range`);
    });
    for (const ph of m.boss?.phases ?? []) for (const a of [...ph.attacks, ...(ph.enter ? [ph.enter] : [])]) {
      if ('proj' in a && !PROJECTILES[a.proj]) bad.push(`boss ${m.key}: unknown projectile ${a.proj}`);
      if (a.t === 'summon' && !MOBS.has(a.mob)) bad.push(`boss ${m.key}: unknown add ${a.mob}`);
      if ('ring' in a && a.ring && !PROJECTILES[a.ring[0]]) bad.push(`boss ${m.key}: unknown ring projectile ${a.ring[0]}`);
    }
  }
  for (const it of ITEMS.values()) {
    if (it.weapon?.proj && !PROJECTILES[it.weapon.proj]) bad.push(`item ${it.key}: unknown projectile ${it.weapon.proj}`);
    if (it.weapon?.minion && !MOBS.has(it.weapon.minion)) bad.push(`item ${it.key}: unknown minion ${it.weapon.minion}`);
  }
  for (const n of NPCS) { if (!MOBS.has(n.mob)) bad.push(`npc ${n.key}: unknown mob`); for (const g of n.goods) { has(g[0], 'npc ' + n.key); if (g[2] && g[2] !== 'coins') has(g[2], 'npc ' + n.key); } }
  for (const q of QUESTS) if (q.have) has(q.have[0], 'quest ' + q.key);
  for (const r of RECIPES) for (const k of r.in ? r.in.map((i) => i[0]) : Object.values(r.key ?? {})) if (k[0] !== '#' && ITEMS.has(k) && !sourceOf(k)) bad.push(`recipe ${r.out}: no way to get "${k}"`);
  // lay every recipe out on a 3x3 grid and make sure crafting resolves to that recipe, not to an earlier one that claims the same cells
  for (const r of RECIPES) {
    const grid: Slot[] = new Array(9).fill(null);
    const one = (k: string): string | undefined => (k[0] === '#' ? TAGGED.get(k.slice(1))?.[0] : k);
    let ok = true, n = 0;
    if (r.shape) r.shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === ' ') return; const k = one(r.key?.[ch] ?? ''); if (k && x < 3 && y < 3) grid[y * 3 + x] = { k, n: 1 }; else ok = false; }));
    else for (const [want, c] of r.in!) for (let i = 0; i < c; i++) { const k = one(want); if (k && n < 9) grid[n++] = { k, n: 1 }; else ok = false; }
    if (!ok) continue;   // an unknown key or tag is already reported above
    // hand recipes can be made at every station, so they must win there too
    for (const st of r.station === 'hand' ? STATIONS : [r.station]) {
      const m = matchRecipe(grid, 3, st);
      if (m !== r) { bad.push(`recipe ${r.out} is shadowed by ${m ? m.out : 'nothing: its own grid does not match it'}`); break; }
    }
  }
  for (const k in BOSS_BARS) if (!MOBS.get(k)?.boss) bad.push(`boss bar colours for unknown boss ${k}`);
  bad.push(...facelessFaults());
  return bad;
}

/** The upright feeders made by `biped`, with the colour each gave its eyes before they lost them (plan C.1 row 7). */
const FACELESS: Record<string, number> = { gloomshade: 0xc8a0ff, thornling: 0xffe06a, bog_lurker: 0xb8ff6a, rustbound: 0xff8a3a, mycelid_knight: 0x4ae6b8, shardling: 0xf6a0f0, moonspawn: 0xfff0d0, sproutling: 0xffe06a };
/** The four great feeders drawn upright. */
const HANDLESS = ['b_colossus', 'b_warden', 'b_sporemother', 'b_sovereign'];
const y0 = (q: Part): number => q.p[1] + (q.o?.[1] ?? 0);
/** No upright feeder has a face or hands: no eyes on the front of a small kind's head, and on the four great ones no hand,
 *  jaw or fist, nothing glowing on the head or the eye stone, no glowing face on Guhamāt's stalk and nothing past a forearm's end. */
export function facelessFaults(): string[] {
  const bad: string[] = [];
  for (const [k, eye] of Object.entries(FACELESS)) {
    const m = MOBS.get(k);
    if (!m) { bad.push(`faceless: no creature ${k}`); continue; }
    const head = m.parts.find((q) => q.a === 'head' && !q.o);
    if (!head) { bad.push(`faceless ${k}: no head box`); continue; }
    m.parts.forEach((q, i) => {
      if (q !== head && q.a === 'head' && q.o && q.o[2] >= head.s[0] / 2 - 1e-9) bad.push(`faceless ${k}: box ${i} sits on the front of the head`);
      if (Math.abs(q.s[2] - 0.04) < 1e-9) bad.push(`faceless ${k}: box ${i} is an eye's depth`);
      if (q.c === eye) bad.push(`faceless ${k}: box ${i} has the colour of its old eyes`);
      if (q.par) bad.push(`faceless ${k}: box ${i} rides on ${q.par}`);
    });
  }
  for (const k of HANDLESS) {
    const m = MOBS.get(k);
    if (!m) { bad.push(`faceless: no creature ${k}`); continue; }
    const named = new Map(m.parts.filter((q) => q.n).map((q) => [q.n!, q]));
    m.parts.forEach((q, i) => {
      const n = q.n?.replace(/'$/, '');
      if (n === 'hand' || n === 'jaw' || n === 'fist') bad.push(`faceless ${k}: box ${i} is named ${q.n}`);
      if ((q.e ?? 0) > 0 && (q.par === 'head' || q.par === 's4')) bad.push(`faceless ${k}: box ${i} glows on ${q.par}`);
      if (k === 'b_sporemother' && (q.e ?? 0) > 0 && !q.par && q.p[2] >= 1.4 && q.p[1] < 3.4) bad.push(`faceless ${k}: box ${i} glows on the front of the stalk`);
      const f = q.par ? named.get(q.par) : undefined;
      if (f && f.n!.replace(/'$/, '') === 'fore' && y0(q) < (f.o?.[1] ?? 0) - f.s[1] / 2 - 1e-9) bad.push(`faceless ${k}: box ${i} rides past the end of the forearm`);
    });
  }
  return bad;
}
