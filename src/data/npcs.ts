// Townsfolk: who they are, what brings them, and what they sell. Goods may be gated by a flag.
import { hasText, tx, txLines } from '../core/text';

export interface NpcDef {
  key: string; mob: string; name: string;
  need: { flag?: string; coins?: number; npcs?: number }; why: string;
  lines: string[];
  goods: [item: string, price: number, currency?: string, flag?: string][];
}
export const NPCS: NpcDef[] = [
  { key: 'wayfinder', mob: 'n_wayfinder', name: 'Desik', need: {}, why: tx('folk.why:wayfinder'),
    lines: txLines('folk.housed:wayfinder'),
    goods: [['torch', 2], ['bedroll', 20], ['recall_stone', 180], ['arrow', 2], ['oak_planks', 2], ['salve', 14], ['lantern', 10, 'coins', 'notch:h.1'], ['recall_stone', 120, 'coins', 'notch:h.3'],
      ['waystone_charge', 35, 'coins', 'town:rank.2'], ['scroll_gale_vault', 90, 'coins', 'town:rank.2'], ['town_pylon', 140, 'coins', 'town:rank.3'], ['scroll_sand_step', 160, 'coins', 'town:rank.3'], ['scroll_thunder_step', 220, 'coins', 'town:rank.4']] },
  { key: 'provisioner', mob: 'n_provisioner', name: 'Vāhak', need: { coins: 40 }, why: tx('folk.why:provisioner'),
    lines: txLines('folk.housed:provisioner'),
    goods: [['cooked_meat', 8], ['apple', 3], ['stew', 12], ['arrow', 2], ['fiber', 2], ['hide', 6], ['feather', 4], ['coal', 4], ['skyfruit', 60, 'coins', 'dim:2'], ['glow_broth', 40, 'coins', 'dim:1+notch:h.1'], ['skyfruit', 40, 'coins', 'dim:2+notch:h.3']] },
  { key: 'smith', mob: 'n_smith', name: 'Kammār', need: { flag: 'craft:anvil' }, why: tx('folk.why:smith'),
    lines: txLines('folk.housed:smith'),
    goods: [['iron_bar', 14], ['coal', 4], ['barbed_arrow', 3], ['iron_bracer', 90], ['gold_bar', 40], ['lantern', 12], ['cinder_bar', 70, 'coins', 'boss:2'], ['umbrite_bar', 140, 'coins', 'boss:4'], ['ember_arrow', 6, 'coins', 'boss:2'], ['lumenite', 50, 'coins', 'notch:h.1'], ['ember_arrow', 4, 'coins', 'boss:2+notch:h.3'],
      ['lumenite', 60, 'coins', 'town:rank.2'], ['prism_crystal', 55, 'coins', 'town:rank.2'], ['noctrium_bar', 180, 'coins', 'town:rank.3'], ['aether_bar', 260, 'coins', 'town:rank.4'], ['prism_bar', 340, 'coins', 'town:rank.5'], ['eclipse_bar', 480, 'coins', 'town:rank.5']] },
  { key: 'apothecary', mob: 'n_apothecary', name: 'Vejja', need: { flag: 'boss:1' }, why: tx('folk.why:apothecary'),
    lines: txLines('folk.housed:apothecary'),
    goods: [['salve', 12], ['tonic', 14], ['ironbark', 30], ['swiftroot', 30], ['greater_salve', 60, 'coins', 'boss:3'], ['greater_tonic', 60, 'coins', 'boss:3'], ['glow_broth', 45, 'coins', 'dim:1'], ['salve', 10, 'coins', 'notch:h.1'], ['greater_salve', 45, 'coins', 'boss:3+notch:h.3'],
      ['waystone_charge', 38, 'coins', 'town:rank.2'], ['scroll_aurora_shroud', 140, 'coins', 'town:rank.3'], ['seam_elixir', 180, 'coins', 'town:rank.4']] },
  { key: 'tinker', mob: 'n_tinker', name: 'Kāru', need: { flag: 'craft:tinker_bench' }, why: tx('folk.why:tinker'),
    lines: txLines('folk.housed:tinker'),
    goods: [['magnet_shell', 160], ['spring_anklet', 140], ['strider_boots', 120], ['cloud_bottle', 320], ['delvers_charm', 220], ['lucky_coin', 400], ['reach_gauntlet', 500, 'coins', 'boss:2'], ['feather_charm', 180, 'coins', 'notch:h.1'], ['delvers_charm', 160, 'coins', 'notch:h.3'],
      ['waystone_charge', 35, 'coins', 'town:rank.2'], ['zipline_post', 45, 'coins', 'town:rank.2'], ['town_pylon', 135, 'coins', 'town:rank.3'], ['scroll_iron_meteor', 190, 'coins', 'town:rank.3'], ['scroll_gravity_well', 260, 'coins', 'town:rank.4']] },
  { key: 'runescribe', mob: 'n_runescribe', name: 'Rehakār', need: { flag: 'craft:runeloom' }, why: tx('folk.why:runescribe'),
    lines: txLines('folk.housed:runescribe'),
    goods: [['mana_crystal', 18], ['weave', 22], ['tonic', 14], ['sages_ring', 150], ['mana_charm', 150], ['iron_staff', 120], ['recall_stone', 160], ['mana_crystal', 14, 'coins', 'notch:h.1'], ['greater_tonic', 45, 'coins', 'boss:3+notch:h.3'],
      ['scroll_ember_brand', 110, 'coins', 'town:rank.2'], ['scroll_frost_ring', 110, 'coins', 'town:rank.2'], ['scroll_tidal_surge', 180, 'coins', 'town:rank.3'], ['scroll_prism_clone', 280, 'coins', 'town:rank.4'], ['scroll_astral_well', 420, 'coins', 'town:rank.5']] },
  { key: 'beastcaller', mob: 'n_beastcaller', name: 'Posak', need: { flag: 'boss:3' }, why: tx('folk.why:beastcaller'),
    lines: txLines('folk.housed:beastcaller'),
    goods: [['effigy', 26], ['bone', 4], ['binders_whistle', 260], ['iron_totem', 130], ['shade_essence', 20], ['spore_sac', 40, 'coins', 'dim:1'], ['effigy', 20, 'coins', 'notch:h.1'], ['binders_whistle', 200, 'coins', 'notch:h.3'],
      ['verdant_idol', 85, 'coins', 'town:rank.2'], ['sunken_lure', 130, 'coins', 'town:rank.2'], ['warden_bell', 180, 'coins', 'town:rank.3'], ['spore_censer', 240, 'coins', 'town:rank.3'], ['storm_kite', 320, 'coins', 'town:rank.4'], ['prism_lens', 400, 'coins', 'town:rank.5']] },
  { key: 'deserter', mob: 'n_deserter', name: 'Deserter', need: { flag: 'event:ashen' }, why: tx('folk.why:deserter'),
    lines: txLines('folk.housed:deserter'),
    goods: [['shadow_cloak', 30, 'ash_token'], ['duelists_sigil', 45, 'ash_token'], ['greater_salve', 3, 'ash_token'], ['ember_arrow', 1, 'ash_token'], ['heart_locket', 12, 'ash_token'], ['gale_emblem', 50, 'ash_token']] },
];

/** The line a townsperson says at the counter: `folk.buy` when the peopl has bought from them, `folk.sell` when the peopl
 *  has sold to them, `folk.short` when the peopl could not pay (text/README.md). */
export function folkTradeLine(who: string, trade: 'bought' | 'sold' | 'short'): string {
  return (trade === 'bought' ? 'folk.buy:' : trade === 'sold' ? 'folk.sell:' : 'folk.short:') + who;
}

/** What a townsperson says when trade opens (text/README.md, the `folk` surfaces): the first trade of the crew with them
 *  (`folk.meet`), then once each the first trade after the first kill of each of the eight that has a line
 *  (`folk.stage:<who>.<n>`), the Deserter's line on the burrower once `boss:2` is set, and from householder notch 3 what
 *  each of the eight killed let loose (`folk.loose:<who>.<n>`); otherwise what the hour
 *  holds (`folkHour`); otherwise `null`, an ordinary line. `told` is the crew's flag the host sets as the line is said,
 *  so that the line is said once for the crew. Only the host chooses a line said once, and it sends the player that
 *  line with the open shop: a client's flags lag the host's by up to a step. */
export function folkOccasion(who: string, flags: ReadonlySet<string>, event: string | null, night: boolean): { id: string; told?: string } | null {
  const t = (k: string): string => 'told:' + who + '.' + k;
  if (!flags.has(t('meet')) && hasText('folk.meet:' + who)) return { id: 'folk.meet:' + who, told: t('meet') };
  for (let n = 1; n <= 8; n++) if (flags.has('boss:' + n) && !flags.has(t(String(n))) && hasText('folk.stage:' + who + '.' + n)) return { id: 'folk.stage:' + who + '.' + n, told: t(String(n)) };
  if (who === 'deserter' && flags.has('boss:2') && !flags.has(t('burrower'))) return { id: 'folk.extra:deserter.burrower', told: t('burrower') };
  // householder notch 3 (docs/rpg/DESIGN.md 6.2): what each killing let loose, once for the crew for each of the eight killed
  if (flags.has('notch:h.3')) for (let n = 1; n <= 8; n++) if (flags.has('boss:' + n) && !flags.has(t('loose' + n)) && hasText('folk.loose:' + who + '.' + n)) return { id: 'folk.loose:' + who + '.' + n, told: t('loose' + n) };
  const h = folkHour(who, event, night);
  return h ? { id: h } : null;
}
/** What the hour has a townsperson say when trade opens: packs or a march at the walls, the dark night, any night. */
export function folkHour(who: string, event: string | null, night: boolean): string | null {
  if (event === 'raid' || event === 'ashen') return 'folk.attack:' + who;
  if (event === 'moon') return 'folk.dark:' + who;
  if (night) return 'folk.night:' + who;
  return null;
}
