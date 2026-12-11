// Kinds of harm, what bodies are made of, and how each kind goes against each matter (docs/rpg/DESIGN.md 2.2, 2.5).
// Host and client read the same tables, so nothing of this travels.
import type { ToolKind } from './blocks';
import type { ItemDef } from './items';

export type HarmKind = 'edge' | 'weight' | 'fire' | 'loose' | 'fall' | 'sun';
/** The fixed order is the wire index (`hurt.k`). */
export const HARM_KINDS: readonly HarmKind[] = ['edge', 'weight', 'fire', 'loose', 'fall', 'sun'];
export const harmIndex = (k: HarmKind): number => HARM_KINDS.indexOf(k);

export type Matter = 'growth' | 'jelly' | 'fungus' | 'shade' | 'hide' | 'stone' | 'crystal' | 'coal' | 'grit' | 'lees' | 'pale' | 'flesh';
export const MATTERS: readonly Matter[] = ['growth', 'jelly', 'fungus', 'shade', 'hide', 'stone', 'crystal', 'coal', 'grit', 'lees', 'pale', 'flesh'];

const row = (edge: number, weight: number, fire: number, loose: number): [number, number, number, number] => [edge, weight, fire, loose];
const BY_MATTER: Record<Matter, [number, number, number, number]> = {
  growth: row(1.25, 0.6, 1.5, 0.75), jelly: row(1, 0.6, 1, 0.75), fungus: row(1.25, 0.6, 1.5, 1), shade: row(1, 1, 1, 0.75),
  hide: row(1.25, 1, 1.5, 1), stone: row(0.6, 1.5, 0, 1.5), crystal: row(0.6, 1.5, 0, 1.5), coal: row(0.75, 1, 0, 1),
  grit: row(0.6, 1, 0, 0.75), lees: row(0.75, 1.25, 1, 1.5), pale: row(1, 1, 1, 1), flesh: row(1, 1, 1, 1),
};
/** What each kind of harm does against each matter. Fall and sun ignore matter. */
export const MULT: Record<HarmKind, Record<Matter, number>> = { edge: {}, weight: {}, fire: {}, loose: {}, fall: {}, sun: {} } as Record<HarmKind, Record<Matter, number>>;
for (const m of MATTERS) {
  const [e, w, f, l] = BY_MATTER[m];
  MULT.edge[m] = e; MULT.weight[m] = w; MULT.fire[m] = f; MULT.loose[m] = l; MULT.fall[m] = 1; MULT.sun[m] = 1;
}
/** Matters that take the loosened state. */
export const SET: ReadonlySet<Matter> = new Set<Matter>(['stone', 'crystal', 'lees', 'pale']);
/** The tool rule (2.2.1): a tool used as a weapon takes these matters 1.5 times more. */
export const TOOL_TAKES: Record<ToolKind, Matter[]> = { axe: ['growth'], pick: ['stone', 'crystal'], shovel: ['grit'], none: [] };
export const TOOL_MUL = 1.5;

export interface CreatureHarm {
  matter: Matter; harm: HarmKind; spore?: number; host: number; plate?: boolean; air?: boolean;
  /** Never takes the loosened state (Kankāl, 4.5: partly lumenite, past loosening). */
  fixed?: boolean;
}
const C = (matter: Matter, harm: HarmKind, host: number, o: Partial<CreatureHarm> = {}): CreatureHarm => ({ matter, harm, host, ...o });
const FLESH = C('flesh', 'edge', 0);
/** Every creature kind: its matter, the kind its touch or shot deals, its host rank (7.3). */
export const CREATURE_HARM: Record<string, CreatureHarm> = {
  woolback: FLESH, gobblet: FLESH, burrowhog: FLESH, dune_skipper: FLESH, glimmerfin: FLESH,
  gloomshade: C('shade', 'loose', 3), thornling: C('growth', 'edge', 1), gelcap: C('jelly', 'weight', 1), bog_lurker: C('growth', 'weight', 1),
  frost_stalker: C('hide', 'edge', 1), cinder_wisp: C('coal', 'fire', 2), stonegnawer: C('stone', 'edge', 8), cave_skitter: C('hide', 'edge', 1),
  crag_bat: C('hide', 'edge', 5), rustbound: C('stone', 'weight', 1), sporeling: C('fungus', 'edge', 4, { spore: 0.5 }),
  mycelid_knight: C('fungus', 'edge', 4, { spore: 0.5, plate: true }), umbral_moth: C('fungus', 'edge', 5, { spore: 0.5, air: true }),
  glowmaw: C('fungus', 'edge', 4, { spore: 0.5 }), rift_ray: C('pale', 'edge', 5, { air: true }), shardling: C('crystal', 'weight', 6),
  aether_wisp: C('crystal', 'weight', 5, { air: true }), ashen_raider: C('flesh', 'edge', 0), ashen_hexer: C('flesh', 'fire', 0), siege_brute: C('flesh', 'weight', 0),
  moonspawn: C('lees', 'loose', 7), lunar_howler: C('lees', 'edge', 7, { air: true }), sproutling: C('growth', 'edge', 1), dune_mite: C('grit', 'edge', 2),
  b_colossus: C('growth', 'weight', 1), b_maw: C('stone', 'weight', 2), b_warden: C('shade', 'loose', 3, { fixed: true }),
  b_sporemother: C('fungus', 'weight', 4, { spore: 1 }), b_regent: C('pale', 'weight', 5), b_luminarch: C('crystal', 'weight', 6),
  b_hart: C('lees', 'weight', 7), b_sovereign: C('stone', 'weight', 8),
  b_harrier: C('pale', 'edge', 5, { air: true }), b_seraph: C('crystal', 'loose', 6, { air: true }),
  b_abyssal: C('lees', 'loose', 7, { air: true }), b_arbiter: C('stone', 'fire', 8, { air: true }),
  elder_shade: C('shade', 'loose', 3), elder_lurker: C('growth', 'weight', 1), elder_gnawer: C('stone', 'edge', 8, { plate: true }),
  elder_knight: C('fungus', 'edge', 4, { spore: 1, plate: true }), elder_stalker: C('hide', 'edge', 1), elder_thorn: C('growth', 'edge', 1),
  elder_bat: C('hide', 'edge', 5), elder_ray: C('pale', 'edge', 5, { air: true }), elder_shard: C('crystal', 'weight', 6),
  m_thornling: FLESH, m_wisp: FLESH, m_brazier: FLESH, m_shade: FLESH, m_mycelid: FLESH, m_zephyr: FLESH, m_shardling: FLESH, m_moon: FLESH, m_cairn: FLESH,
  n_wayfinder: FLESH, n_provisioner: FLESH, n_smith: FLESH, n_apothecary: FLESH, n_tinker: FLESH, n_runescribe: FLESH, n_beastcaller: FLESH, n_deserter: FLESH, n_walker: FLESH,
};
export const creatureHarm = (key: string): CreatureHarm => CREATURE_HARM[key] ?? FLESH;

/** The kind each projectile deals. `bolt2`..`bolt10` are staff throws. `net` (the Wire Net, part 4) harms nobody. */
export const PROJ_HARM: Record<string, HarmKind> = {
  arrow: 'edge', ember: 'fire', rustbolt: 'weight', mothdust: 'edge', aetherbolt: 'weight', hex: 'fire', rootspike: 'edge', sandball: 'weight',
  wardenorb: 'loose', sporebomb: 'edge', lightning: 'edge', prismray: 'loose', moonblade: 'edge', cairnstar: 'weight', net: 'weight',
};
for (let i = 2; i <= 10; i++) PROJ_HARM['bolt' + i] = 'loose';
export const projHarm = (key: string): HarmKind => PROJ_HARM[key] ?? 'edge';

/** Boss attack primitives: their own kind, or null where the projectile's kind is used. Contact is the creature row's. */
export const ATTACK_HARM: Record<string, HarmKind | null> = {
  charge: 'weight', slam: 'weight', burrow: 'weight', rise: 'weight', beam: 'loose', volley: null, spiral: null, rain: null, ring: null, summon: null, teleport: null,
  vortex: 'weight', lanceWall: null, crossGrid: 'loose', gravityWell: 'loose', voidRifts: 'edge', judgementPillars: 'fire', solarOrbital: 'fire',
};

/** The nine items whose carrier is in the drawing state (2.3). */
export const GREAT_REMAINS: readonly string[] = ['heartroot', 'scorched_core', 'warden_sigil', 'queen_spore', 'storm_plume', 'prism_heart', 'eclipse_ember', 'cairn_heart', 'spent_charge'];

/** The kind of harm a weapon deals (2.2, Weapons): a pick or shovel weight, any other melee edge, a bow edge, a staff
 *  loosening; no weapon is a bare hand, edge. */
export function weaponHarm(def: ItemDef | null | undefined): HarmKind {
  const w = def?.weapon;
  if (!w) return def?.tool && (def.tool.kind === 'pick' || def.tool.kind === 'shovel') ? 'weight' : 'edge';
  if (w.style === 'melee') return def!.tool && (def!.tool.kind === 'pick' || def!.tool.kind === 'shovel') ? 'weight' : 'edge';
  return w.style === 'magic' ? 'loose' : 'edge';
}

/** The multiplier a blow of `kind` takes against `matter`, with the tool rule when the weapon is a tool that takes it. */
export function harmMult(kind: HarmKind, matter: Matter, tool: ToolKind | null = null): number {
  return MULT[kind][matter] * (tool && TOOL_TAKES[tool].includes(matter) ? TOOL_MUL : 1);
}

/** Floater colours (2.7): turned, yields, and the crit gold as before. */
export const FLOAT_TURNED = '#8a8e96', FLOAT_YIELDS = '#ffb45a';
