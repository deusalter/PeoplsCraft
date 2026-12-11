// Player vitals and the RPG layer: levels, stat points, and every bonus derived from gear.
import { MOD_BY_KEY, StatKey, Stats, Style, item, setBonus } from '../data/items';
import { type DashSpec, type GrappleSpec, type WingSpec, dashOf, grappleOf, wingOf } from '../data/mobility';
import { BOSS_TROPHY_BY_ID } from '../data/trophies';
import { tx } from '../core/text';
import type { Inventory } from './inventory';
import { oldSet } from './old';
import { manaMul, skillStats } from './skills';
import { masteryBonusesOf } from './mastery';

export const STAT_NAMES = { str: 'Strength', agi: 'Agility', vit: 'Vitality', arc: 'Arm' } as const;
export type Attr = keyof typeof STAT_NAMES;
export const ATTR_DESC: Record<Attr, string> = {
  str: tx('attr.desc:str'),
  agi: tx('attr.desc:agi'),
  vit: tx('attr.desc:vit'),
  arc: tx('attr.desc:arc'),
};
export const BUFFS: Record<string, { name: string; stats: Stats }> = {
  ironbark: { name: 'Toughened', stats: { def: 6 } },
  swift: { name: 'Quickened', stats: { speed: 0.2 } },
  fed: { name: 'Well Fed', stats: { regen: 0.5 } },
  dawn: { name: 'Rested', stats: { regen: 0.5, speed: 0.05 } },
  hearth: { name: 'Hearth', stats: { regen: 1.2, def: 3 } },
  resonance: { name: 'Resonance', stats: { manaRegen: 3.5, magic: 0.1, summon: 0.1 } },
  honed: { name: 'Honed', stats: { melee: 0.12, ranged: 0.12, crit: 0.06 } },
  awakened: { name: 'Awakened', stats: { dmg: 0.15, atkSpeed: 0.12, speed: 0.12, def: 5 } },
  town_aura: { name: 'Hearth Aura', stats: { regen: 0.4 } },
  flask_resonance: { name: 'Resonant', stats: {} },
  flask_gale: { name: 'Gale-Wing', stats: { speed: 0.08 } },
  flask_aegis: { name: 'Iron-Aegis', stats: { def: 14, knockRes: 0.15 } },
  flask_crit: { name: 'Crit-Edge', stats: { crit: 0.14 } },
  flask_starlight: { name: 'Starlight', stats: { manaRegen: 3.0 } },
  flask_voidward: { name: 'Void-Ward', stats: { hp: 25 } },
};

/** Derived combat multipliers from the 6 endgame boss-prep flasks, recomputed from `buffs`. */
export interface FlaskBonuses {
  resGainMul: number;
  concertoGainMul: number;
  artDmgMul: number;
  wingGlideMul: number;
  airDmgMul: number;
  dashCdMul: number;
  dmgTakenMul: number;
  parryWindowTicks: number;
  parryCounterMul: number;
  critDmgMul: number;
  skillCdRate: number;
  staminaRegenMul: number;
  bossVoidMitigation: number;
}

const defaultFlaskBonuses = (): FlaskBonuses => ({
  resGainMul: 1,
  concertoGainMul: 1,
  artDmgMul: 1,
  wingGlideMul: 1,
  airDmgMul: 1,
  dashCdMul: 1,
  dmgTakenMul: 1,
  parryWindowTicks: 0,
  parryCounterMul: 1,
  critDmgMul: 1,
  skillCdRate: 1,
  staminaRegenMul: 1,
  bossVoidMitigation: 1,
});

/** Passive Sanctuary Aura bonuses granted by unique Boss Trophies carried in the player's inventory. */
export interface TrophyAuraBonuses {
  count: number;
  ids: string[];
  maxHp: number;
  def: number;
  crit: number;
  dmgMul: number;
  meleeMul: number;
  rangedMul: number;
  spellMul: number;
  moveMul: number;
  glideMul: number;
  staminaRegenMul: number;
  resonanceGain: number;
  postureBreakMul: number;
  lifeLeech: number;
}

/** Clean endgame caps on passive Sanctuary Trophy Aura bonuses so all 13 trophies feel rewarding without breaking balance. */
export const TROPHY_AURA_CAPS = {
  maxHp: 40,
  def: 15,
  crit: 0.12,
  dmgMul: 0.15,
  meleeMul: 0.12,
  rangedMul: 0.12,
  spellMul: 0.12,
  moveMul: 0.12,
  glideMul: 0.15,
  staminaRegenMul: 0.2,
  resonanceGain: 0.2,
  postureBreakMul: 0.25,
  lifeLeech: 0.06,
} as const;

const defaultTrophyAura = (): TrophyAuraBonuses => ({
  count: 0,
  ids: [],
  maxHp: 0,
  def: 0,
  crit: 0,
  dmgMul: 0,
  meleeMul: 0,
  rangedMul: 0,
  spellMul: 0,
  moveMul: 0,
  glideMul: 0,
  staminaRegenMul: 0,
  resonanceGain: 0,
  postureBreakMul: 0,
  lifeLeech: 0,
});

/** Compute passive Sanctuary Trophy Aura bonuses from unique Boss Trophies owned in the player's inventory.
 *  Duplicate copies of the same trophy never double-stack, and totals are bounded by `TROPHY_AURA_CAPS`. */
export function computeTrophyAura(inv: Inventory): TrophyAuraBonuses {
  const out = defaultTrophyAura();
  const seen = new Set<string>();
  const scan = (list: readonly ({ k: string; n: number } | null)[]): void => {
    for (const s of list) {
      if (!s || s.n <= 0 || seen.has(s.k)) continue;
      const def = BOSS_TROPHY_BY_ID.get(s.k);
      if (!def) continue;
      seen.add(s.k);
      out.ids.push(def.id);
      const a = def.auraStat;
      const frac = a.unit === 'pct' ? a.value / 100 : a.value;
      switch (a.stat) {
        case 'max_hp': out.maxHp += a.value; break;
        case 'armor': out.def += a.value; break;
        case 'crit_chance': out.crit += frac; break;
        case 'all_damage': out.dmgMul += frac; break;
        case 'melee_damage': out.meleeMul += frac; break;
        case 'ranged_damage': out.rangedMul += frac; break;
        case 'spell_damage': out.spellMul += frac; break;
        case 'move_speed': out.moveMul += frac; break;
        case 'glide_speed': out.glideMul += frac; break;
        case 'stamina_regen': out.staminaRegenMul += frac; break;
        case 'resonance_gain': out.resonanceGain += frac; break;
        case 'posture_break': out.postureBreakMul += frac; break;
        case 'life_leech': out.lifeLeech += frac; break;
      }
    }
  };
  scan(inv.slots);
  scan(inv.acc);
  out.count = out.ids.length;
  out.maxHp = Math.min(TROPHY_AURA_CAPS.maxHp, out.maxHp);
  out.def = Math.min(TROPHY_AURA_CAPS.def, out.def);
  out.crit = Math.min(TROPHY_AURA_CAPS.crit, +out.crit.toFixed(6));
  out.dmgMul = Math.min(TROPHY_AURA_CAPS.dmgMul, +out.dmgMul.toFixed(6));
  out.meleeMul = Math.min(TROPHY_AURA_CAPS.meleeMul, +out.meleeMul.toFixed(6));
  out.rangedMul = Math.min(TROPHY_AURA_CAPS.rangedMul, +out.rangedMul.toFixed(6));
  out.spellMul = Math.min(TROPHY_AURA_CAPS.spellMul, +out.spellMul.toFixed(6));
  out.moveMul = Math.min(TROPHY_AURA_CAPS.moveMul, +out.moveMul.toFixed(6));
  out.glideMul = Math.min(TROPHY_AURA_CAPS.glideMul, +out.glideMul.toFixed(6));
  out.staminaRegenMul = Math.min(TROPHY_AURA_CAPS.staminaRegenMul, +out.staminaRegenMul.toFixed(6));
  out.resonanceGain = Math.min(TROPHY_AURA_CAPS.resonanceGain, +out.resonanceGain.toFixed(6));
  out.postureBreakMul = Math.min(TROPHY_AURA_CAPS.postureBreakMul, +out.postureBreakMul.toFixed(6));
  out.lifeLeech = Math.min(TROPHY_AURA_CAPS.lifeLeech, +out.lifeLeech.toFixed(6));
  return out;
}

/** Forty zeros: no rank in any node (docs/rpg/DESIGN.md 1.4). */
export const SK_NONE = '0'.repeat(40);

export class PlayerStats {
  hp = 100; maxHp = 100; mana = 40; maxMana = 40; hunger = 20;
  xp = 0; level = 1; points = 0;
  attr: Record<Attr, number> = { str: 0, agi: 0, vit: 0, arc: 0 };
  buffs = new Map<string, number>();
  /** Totals from gear, attributes and buffs. Rebuilt by recompute(). */
  d: Record<StatKey, number> = {} as Record<StatKey, number>;
  sets: string[] = [];
  hurtT = 0; salveCd = 0; exhaustion = 0; dead = false;
  /** States of the body (docs/rpg/DESIGN.md 2.3, 2.6): spore stacks and the seconds to the next growth or loss, overdrive
   *  steps, seconds of burning and loosened left (with the second counted toward the next burn), and the drawing state. */
  spore = 0; sporeT = 0; od = 0; burnT = 0; burnAcc = 0; looseT = 0; draw = 0;
  /** Not saved: the seconds counted toward spore's next bite, whether spore now grows (1), wanes (-1) or neither (0), and
   *  whether the pack holds raw remains (2.3, carrying). */
  sporeAcc = 0; sporeMode = 0; carry = 0;
  /** Skill ranks (1.4): active ranks and ranks let go, forty digits each, and the bits of the eight paid for. */
  sk = SK_NONE; sl = SK_NONE; sb = 0;
  /** Arrows loosed with Pitch since the last coal (`r6a`), and throws paid in life since the last step of overdrive (`c4`). */
  pc = 0; dc = 0;
  /** Seconds since the last throw of a staff (`c5`: the arm comes back faster after this long), counted in `tick`; not saved. */
  lastThrowT = 0;
  /** What the old things worn or held do to the body (docs/rpg/DESIGN.md 4.2), set by `oldSet` in `recompute`. */
  old = { sprint: true, mul: 1, planted: false, loose: 1 };
  /** Highest-tier equipped active mobility artifacts (recomputed from `inv.acc` and held item). */
  wing: WingSpec | null = null;
  dash: DashSpec | null = null;
  grapple: GrappleSpec | null = null;
  /** Mythic relic passives: Blood-Thorn Ring lifesteal and Frenzy Heart-Stone low-HP overdrive. */
  lifesteal = false; frenzy = false; private frenzyOn = false;
  /** Permanent 4-Act Awakening milestone stat bonuses synced by Sim / Awakening progression. */
  awakening: { hp: number; dmg: number; resRate: number; concertoRate: number; crit: number; atkSpeed: number } = { hp: 0, dmg: 0, resRate: 0, concertoRate: 0, crit: 0, atkSpeed: 0 };
  /** Living Town Aura bonuses when near housed townsfolk in the Overworld. */
  townAura: { rank: number; regen: number; stamina: number; craft: number } = { rank: 0, regen: 0, stamina: 0, craft: 0 };
  /** Combat multipliers granted by active endgame boss-prep flasks. */
  flasks: FlaskBonuses = defaultFlaskBonuses();
  /** Passive Sanctuary Aura bonuses granted by unique Boss Trophies carried in inventory. */
  trophyAura: TrophyAuraBonuses = defaultTrophyAura();
  private regenT = 0; private starveT = 0; private gearRev = -1; private gearSel = -1;

  xpNeeded(): number { return Math.floor(30 + this.level * 22 + this.level * this.level * 4); }

  recompute(inv: Inventory): void {
    const d = this.d as Record<string, number>;
    for (const k of ['melee', 'ranged', 'magic', 'summon', 'dmg', 'crit', 'def', 'hp', 'mana', 'manaRegen', 'regen', 'speed', 'jump', 'minions', 'mining', 'atkSpeed', 'knockRes', 'pickup', 'extraJump', 'noFall', 'thorns', 'dodge', 'luck', 'swim', 'reach']) d[k] = 0;
    const add = (s?: Stats): void => { if (s) for (const k in s) d[k] += (s as Record<string, number>)[k]; };
    const counts = new Map<string, number>();
    for (const s of inv.armor) {
      if (!s) continue;
      const it = item(s.k);
      add(it.stats); if (s.m) add(MOD_BY_KEY.get(s.m)?.stats);
      if (it.armor) counts.set(it.armor.set, (counts.get(it.armor.set) ?? 0) + 1);
    }
    oldSet(inv, counts, this);
    this.sets = [];
    for (const [set, n] of counts) if (n >= 3) { const b = setBonus(set); if (b) { add(b.stats); this.sets.push(set); } }
    const seen = new Set<string>();
    let bestWing: WingSpec | null = null, bestDash: DashSpec | null = null, bestGrapple: GrappleSpec | null = null;
    for (const s of inv.acc) {
      if (!s || seen.has(s.k)) continue;
      seen.add(s.k);
      add(item(s.k).stats); if (s.m) add(MOD_BY_KEY.get(s.m)?.stats);
      const w = wingOf(s.k); if (w && (!bestWing || w.tier > bestWing.tier)) bestWing = w;
      const ds = dashOf(s.k); if (ds && (!bestDash || ds.tier > bestDash.tier)) bestDash = ds;
      const gr = grappleOf(s.k); if (gr && (!bestGrapple || gr.tier > bestGrapple.tier)) bestGrapple = gr;
    }
    const h = inv.held();
    if (h) {
      if (h.m && item(h.k).weapon) add(MOD_BY_KEY.get(h.m)?.stats);
      const mb = masteryBonusesOf(h);
      if (mb.level > 0) { d.dmg += mb.damageMul; d.crit += mb.critBonus; }
      const gr = grappleOf(h.k); if (gr && (!bestGrapple || gr.tier > bestGrapple.tier)) bestGrapple = gr;
    }
    const hasRes = this.buffs.has('flask_resonance');
    const hasGale = this.buffs.has('flask_gale');
    const hasAegis = this.buffs.has('flask_aegis');
    const hasCrit = this.buffs.has('flask_crit');
    const hasStar = this.buffs.has('flask_starlight');
    const hasVoid = this.buffs.has('flask_voidward');
    this.flasks = {
      resGainMul: hasRes ? 1.3 : 1,
      concertoGainMul: hasRes ? 1.3 : 1,
      artDmgMul: hasRes ? 1.12 : 1,
      wingGlideMul: hasGale ? 1.22 : 1,
      airDmgMul: hasGale ? 1.18 : 1,
      dashCdMul: hasGale ? 0.75 : 1,
      dmgTakenMul: hasAegis ? 0.88 : 1,
      parryWindowTicks: hasAegis ? 8 : 0,
      parryCounterMul: hasAegis ? 1.35 : 1,
      critDmgMul: hasCrit ? 1.25 : 1,
      skillCdRate: hasStar ? 1.35 : 1,
      staminaRegenMul: hasStar ? 1.35 : 1,
      bossVoidMitigation: hasVoid ? 0.75 : 1,
    };
    const ta = computeTrophyAura(inv);
    this.trophyAura = ta;
    const wingMul = (hasGale ? 1.22 : 1) * (1 + ta.glideMul);
    this.wing = bestWing && wingMul > 1
      ? {
          ...bestWing,
          ascent: +(bestWing.ascent * wingMul).toFixed(3),
          maxVy: +(bestWing.maxVy * wingMul).toFixed(3),
          glideVy: +(bestWing.glideVy / wingMul).toFixed(3),
          horizMul: +(bestWing.horizMul * wingMul).toFixed(3),
        }
      : bestWing;
    this.dash = bestDash && hasGale ? { ...bestDash, cd: +(bestDash.cd * 0.75).toFixed(3) } : bestDash;
    this.grapple = bestGrapple;
    this.lifesteal = seen.has('vampire_fang');
    this.frenzy = seen.has('berserk_heart');
    for (const k of this.buffs.keys()) add(BUFFS[k]?.stats);
    const a = this.attr;
    d.melee += a.str * 0.02; d.mining += a.str * 0.01;
    d.ranged += a.agi * 0.015; d.crit += 0.04 + a.agi * 0.005; d.speed += Math.min(0.2, a.agi * 0.004);
    d.def += a.vit * 0.25; d.magic += a.arc * 0.02; d.summon += a.arc * 0.02;
    d.minions += 1;
    skillStats(this, d);
    const aw = this.awakening;
    if (aw.hp) d.hp += aw.hp;
    if (aw.dmg) d.dmg += aw.dmg;
    if (aw.crit) d.crit += aw.crit;
    if (aw.atkSpeed) d.atkSpeed += aw.atkSpeed;
    if (this.townAura.rank > 0) {
      d.regen += this.townAura.regen;
      d.manaRegen += this.townAura.stamina * 4;
    }
    if (ta.count > 0) {
      d.hp += ta.maxHp;
      d.def += ta.def;
      d.crit += ta.crit;
      d.dmg += ta.dmgMul;
      d.melee += ta.meleeMul;
      d.ranged += ta.rangedMul;
      d.magic += ta.spellMul;
      d.speed += ta.moveMul;
    }
    this.maxHp = Math.round(100 + (this.level - 1) * 4 + a.vit * 6 + d.hp);
    this.maxMana = Math.round(40 + a.arc * 6 + d.mana);
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    if (this.mana > this.maxMana) this.mana = this.maxMana;
    this.frenzyOn = this.frenzy && this.hp <= this.maxHp * 0.5;
    if (this.frenzyOn) { d.dmg += 0.3; d.speed += 0.18; d.crit += 0.12; }
    this.gearRev = inv.rev; this.gearSel = inv.sel;
  }
  /** Recompute only if the inventory changed since the last call, or another slot is held: the held weapon's modifier counts. */
  sync(inv: Inventory): void { if (inv.rev !== this.gearRev || inv.sel !== this.gearSel) this.recompute(inv); }

  dmgMult(style: Style): number { return 1 + this.d[style] + this.d.dmg; }

  /** Combined Resonance gain multiplier from active flasks and passive Sanctuary Trophy Aura. */
  resGainMul(): number { return this.flasks.resGainMul * (1 + this.trophyAura.resonanceGain); }

  /** Total life-leech fraction from Blood-Thorn Ring plus passive Sanctuary Trophy Aura (e.g. Ignis). */
  leechRate(base = 0.06): number { return (this.lifesteal ? base : 0) + this.trophyAura.lifeLeech; }

  /** `noHeal`: natural healing stops (docs/rpg/DESIGN.md 2.3, spore). */
  tick(dt: number, inv: Inventory, sprinting: boolean, noHeal = false): void {
    if (this.dead) return;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.salveCd > 0) this.salveCd -= dt;
    let changed = false;
    for (const [k, t] of this.buffs) { if (t - dt <= 0) { this.buffs.delete(k); changed = true; } else this.buffs.set(k, t - dt); }
    if (this.frenzy && (this.hp <= this.maxHp * 0.5) !== this.frenzyOn) changed = true;
    if (changed) this.recompute(inv);
    this.lastThrowT += dt;
    const stamMul = this.flasks.staminaRegenMul * (1 + this.trophyAura.staminaRegenMul);
    this.mana = Math.min(this.maxMana, this.mana + (2.2 + this.attr.arc * 0.12 + this.d.manaRegen) * manaMul(this) * stamMul * dt);
    // hunger: a slow baseline plus exhaustion from effort
    const exhMul = (1 - Math.min(0.5, this.townAura.stamina)) / stamMul;
    this.exhaustion += dt * (sprinting ? 0.055 : 0.014) * exhMul;
    if (this.exhaustion >= 1) { this.exhaustion -= 1; this.hunger = Math.max(0, this.hunger - 1); }
    this.regenT += dt;
    if (!noHeal && (this.hunger >= 14 || this.d.regen > 0)) {
      const every = 3.2 / (1 + this.d.regen + (this.hunger >= 18 ? 0.5 : 0));
      if (this.regenT >= every && this.hunger > 0) { this.regenT = 0; if (this.hp < this.maxHp) { this.hp = Math.min(this.maxHp, this.hp + Math.max(1, this.maxHp * 0.012)); this.exhaustion += 0.12; } }
    }
    if (this.hunger <= 0) { this.starveT += dt; if (this.starveT > 4) { this.starveT = 0; if (this.hp > 5) this.hp -= 2; } }
  }

  /** Apply incoming damage after defense. Returns the amount actually taken (0 if dodged or invulnerable). `defMul`: the
   *  share of armour that counts (2.2.3); `dodge`: whether a dodge is rolled (never where armour is ignored). */
  damage(raw: number, rnd: () => number, ignoreArmor = false, defMul = 1, dodge = !ignoreArmor): number {
    if (this.dead || this.hurtT > 0) return 0;
    if (dodge && !ignoreArmor && rnd() < this.d.dodge) { this.hurtT = 0.4; return -1; }
    const dmg = Math.max(1, Math.round(ignoreArmor ? raw : raw - this.d.def * defMul * 0.5));
    this.hp -= dmg; this.hurtT = 0.55; this.exhaustion += 0.2;
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    return dmg;
  }
  heal(n: number): void { this.hp = Math.min(this.maxHp, this.hp + n); }
  /** Add XP. Returns the number of levels gained. */
  addXp(n: number): number {
    this.xp += n;
    let ups = 0;
    while (this.xp >= this.xpNeeded()) { this.xp -= this.xpNeeded(); this.level++; this.points += 2; ups++; }
    return ups;
  }
  spend(a: Attr, inv: Inventory): boolean {
    if (this.points <= 0) return false;
    this.points--; this.attr[a]++; this.recompute(inv);
    if (a === 'vit') this.hp = Math.min(this.maxHp, this.hp + 6);
    return true;
  }
  respawn(): void { this.dead = false; this.hp = Math.round(this.maxHp * 0.6); this.hunger = Math.max(this.hunger, 10); this.mana = this.maxMana * 0.5; this.hurtT = 2; this.buffs.clear(); this.burnT = 0; this.looseT = 0; }
  serialize(): unknown {
    const o: Record<string, unknown> = { hp: this.hp, mana: this.mana, hunger: this.hunger, xp: this.xp, level: this.level, points: this.points, attr: this.attr, buffs: [...this.buffs] };
    // step 5 fields are written only once they hold something, so a record of a player who never met them reads as before
    if (this.sk !== SK_NONE) o.sk = this.sk;
    if (this.sl !== SK_NONE) o.sl = this.sl;
    if (this.sb) o.sb = this.sb;
    if (this.spore || this.od || this.pc || this.dc) o.ps = { sp: this.spore, spT: this.sporeT, od: this.od, ...(this.pc ? { pc: this.pc } : {}), ...(this.dc ? { dc: this.dc } : {}) };
    return o;
  }
  load(d: any): void {
    if (!d) return;
    this.hp = d.hp ?? 100; this.mana = d.mana ?? 40; this.hunger = d.hunger ?? 20; this.xp = d.xp ?? 0; this.level = d.level ?? 1; this.points = d.points ?? 0;
    this.attr = { str: 0, agi: 0, vit: 0, arc: 0, ...(d.attr || {}) }; this.buffs = new Map(d.buffs || []); this.dead = false;
    const digits = (v: unknown): string => (typeof v === 'string' && /^[0-3]{40}$/.test(v) ? v : SK_NONE);
    this.sk = digits(d.sk); this.sl = digits(d.sl); this.sb = Number.isInteger(d.sb) ? d.sb & 255 : 0;
    this.spore = d.ps?.sp ?? 0; this.sporeT = d.ps?.spT ?? 0; this.od = d.ps?.od ?? 0;
    this.pc = Number.isInteger(d.ps?.pc) ? Math.min(7, Math.max(0, d.ps.pc)) : 0; this.dc = Number.isInteger(d.ps?.dc) ? Math.min(4, Math.max(0, d.ps.dc)) : 0;
    this.burnT = 0; this.burnAcc = 0; this.looseT = 0; this.draw = 0; this.sporeAcc = 0; this.sporeMode = 0; this.carry = 0;
  }
}
