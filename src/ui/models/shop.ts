// What a shop window shows of step 5 (docs/rpg/DESIGN.md 5.9, 6.10, 11.9): every field declared here, each filled by
// one call into the owning part's model.
import type { RpgMirror } from '../../client/rpg';
import type { Inventory } from '../../sim/inventory';
import { type AskedRow, shopAsk } from './asks';
import { type FireAt, type FireShop, fireShop } from './standing';
import { type SitAt, type SitChoice, sitList } from './stones';

export interface ShopModel { ask: AskedRow | null; give: boolean; fire: FireShop | null; sit: SitChoice[] | null }
export function shopModel(m: RpgMirror, inv: Inventory, flags: ReadonlySet<string>, npc: string, at?: FireAt, sit?: SitAt): ShopModel {
  const a = shopAsk(m, inv, npc);
  return { ask: a.ask, give: a.give, fire: fireShop(m, inv, flags, npc, at), sit: sitList(m, flags, npc, sit) };
}
