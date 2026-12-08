// A townsperson's shop and a fire's window (lane A, docs/ui/WIRING.md 2.1, 3.4, 3.5), each a kit screen fed from the
// open shop: the goods, what was sold to buy back, the ask and the stones to sit at; every press the op or message
// the web window sent. What a townsperson says is picked through folkTradeLine, never named here.
import { hasText, tx, txLines } from '../../core/text';
import { ASKS } from '../../data/asks';
import { item, itemName } from '../../data/items';
import { NPCS, type NpcDef, folkHour, folkTradeLine } from '../../data/npcs';
import { QUESTS } from '../../data/quests';
import { isNight } from '../../sim/clock';
import type { InvOp } from '../../sim/invops';
import { goods } from '../../sim/rules';
import { count } from '../kit/font/measure';
import type { Tip, TipLine } from '../kit/node';
import { GRADES } from '../kit/palette';
import type { TabSpec } from '../kit/parts/tabs';
import { type FireView, fireScreen } from '../kit/screens/play/fireview';
import { type AskPage, type ShopRow, type ShopView, shopScreen } from '../kit/screens/play/shopview';
import { carryLine } from '../models/asks';
import type { AskedRow } from '../models/asks';
import { shopModel } from '../models/shop';
import { fireAt } from '../models/standing';
import { containerWindow, packWords } from './containers';
import type { PlayGame } from './game';
import { GameHand } from './hand';
import type { PlayWindow } from './host';
import { itemTip } from './stack';
import { moonIn } from './tags';
import { TONE } from './tones';

/** The lines a shop picks through folkTradeLine, for the test that no trade line is named here. */
export const TRADE_LINES = { bought: (who: string) => folkTradeLine(who, 'bought'), sold: (who: string) => folkTradeLine(who, 'sold'), short: (who: string) => folkTradeLine(who, 'short') };

/** How long what a townsperson said stands where the legend stands. */
const SAID_S = 6;

/** What a press does, with the mouse marks: "{lmb} buy one   Shift {lmb} buy ten". */
const BUY_HINT = (): string => `{lmb} ${tx('ui.benches:buy_one')}   ${tx('ui.benches:shift')} {lmb} ${tx('ui.benches:buy_ten')}`;
const BACK_HINT = (): string => `{lmb} ${tx('ui.benches:buy_back')}`;
const SELL_HINT = (): string => `${tx('ui.benches:shift')} {lmb} ${tx('ui.benches:pack_sells')}`;

const pick = (lines: readonly string[]): string => lines[(Math.random() * lines.length) | 0] ?? '';

/** What a townsperson says when the shop opens: `said`, the line said once for the crew that the host gave this player,
 *  or what the hour holds, and otherwise an ordinary line. */
function npcLine(g: PlayGame, n: NpcDef, said: string | undefined): string {
  // a fire's window has no townsperson to speak
  if (!n.lines.length) return said && hasText(said) ? pick(txLines(said)) : '';
  const o = said ?? folkHour(n.key, g.event.a, isNight(g.clock));
  if (o && hasText(o)) return pick(txLines(o));
  if (n.key === 'wayfinder') {
    const moon = moonIn(g.flags, g.clock), r = Math.random();
    if (moon >= 0 && r > 0.85) return moon === 0 ? tx('folk.extra:wayfinder.moon_tonight') : moon === 1 ? tx('folk.extra:wayfinder.moon_in_one') : tx('folk.extra:wayfinder.moon_in', { n: moon });
    const next = 'task.said:' + QUESTS[g.quests.index].key;
    if (r < 0.6 && hasText(next)) return tx('folk.extra:wayfinder.next', { said: tx(next) });
  }
  return pick(n.lines);
}

/** What one keeper said last and when: drawn where the legend stands while fresh, and the title's tooltip after. */
class Said {
  text = '';
  at = -Infinity;
  say(line: string): void { if (line) { this.text = line; this.at = performance.now() / 1000; } }
  sayOne(id: string): void { if (hasText(id)) this.say(pick(txLines(id))); }
  get fresh(): boolean { return !!this.text && performance.now() / 1000 - this.at < SAID_S; }
}

/** What an open ask pays, from the mirror's wire: lees, or the tokens a deserter's asks pay. */
function payOf(g: PlayGame, npc: string, fallback: string): string {
  const w = g.rpg.asks.find((q) => NPCS[q[0]]?.key === npc), t = w ? ASKS[w[1]] : undefined;
  return w && t ? tx('ui.benches:pays', { price: `${count(w[8])} ${t.tokens ? '{muda}' : '{lees}'}` }) : fallback;
}

const TAB_IDS = ['tab:buy', 'tab:sell', 'tab:asked', 'tab:sit'];
/** "Kammār, buy": the keeper's name and the tab chosen. */
const TITLES: Record<string, (name: string) => string> = {
  'tab:buy': (name) => tx('ui.benches:title_buy', { name }), 'tab:sell': (name) => tx('ui.benches:title_sell', { name }),
  'tab:asked': (name) => tx('ui.benches:title_asked', { name }), 'tab:sit': (name) => tx('ui.benches:title_sit', { name }),
};

/**
 * The sits a keeper has said yes to, held by this client from the yes until the night they were asked for ends: the
 * host's mirror carries a held stone only once its night has come (needs-sim.md, agreed sits), and the journal's Asked
 * page said "Nobody asks yet." all evening after a keeper had agreed. `day` is the clock's whole day it was agreed on;
 * the night of that day ends with it.
 */
export const agreedSits: { stone: string; sitter: string; day: number }[] = [];

/** The sits agreed for tonight that the mirror does not hold yet, as the journal lists them. */
export function sitsAgreed(clock: number, held: readonly { stone: string; sitter: string }[]): { stone: string; sitter: string }[] {
  for (let i = agreedSits.length - 1; i >= 0; i--) if (agreedSits[i].day < Math.floor(clock)) agreedSits.splice(i, 1);
  return agreedSits.filter((a) => !held.some((h) => h.stone === a.stone && h.sitter === a.sitter));
}

export function shopWindow(g: PlayGame, n: NpcDef, said?: string): PlayWindow {
  const hand = new GameHand(g, { shop: true });
  const npcI = NPCS.findIndex((q) => q.key === n.key);
  const line = new Said();
  line.say(npcLine(g, n, said));
  hand.sold = () => line.sayOne(TRADE_LINES.sold(n.key));
  const local = { n: 0 };
  let tabId = 'tab:buy';
  // the stone this keeper said yes to sitting at tonight, from their answer to `sit`
  let sat = -1, asking = -1, askingName = '';
  const words = { ...packWords(), give: tx('ask.ui:give') };
  const trade = (op: InvOp): boolean => {
    const r = g.invc.send(op);
    if (r.msg) g.toast(r.msg, TONE.refused);
    if (r.ok) g.audio.play('coin'); else if (r.snd) g.audio.play('error', 0.5);
    const short = r.msg === tx('toast:not_enough_coins') || r.msg === tx('toast:not_enough', { thing: item('ash_token').name });
    if (op.o === 'buy' && (r.ok || short)) line.sayOne(r.ok ? TRADE_LINES.bought(n.key) : TRADE_LINES.short(n.key));
    return r.ok;
  };
  const sitAt = () => ({ seed: g.seed, gen: g.gen, climate: g.climate, x: g.player.x, z: g.player.z, clock: g.clock });
  const w = containerWindow(g, 'shop', hand, () => {
    const sec = Math.floor(performance.now() / 1000);
    // the said line goes when it is stale, and the sit list's distances move with the player
    return `${sat}|${g.inv.coins}|${g.sold.length}|${g.rpg.rev.asks}|${g.flags.size}|${line.fresh}|${line.at}|${tabId === 'tab:sit' ? sec : 0}`;
  }, (b) => {
    const inv = g.inv, m = shopModel(g.rpg, inv, g.flags, n.key, undefined, sitAt());
    const tabs: TabSpec[] = [
      { id: 'tab:buy', icon: 'mark:coin', name: tx('ui.benches:buy') },
      { id: 'tab:sell', icon: 'mark:back', name: tx('ui.benches:sell') },
      ...(m.ask ? [{ id: 'tab:asked', icon: 'mark:bounty', name: tx('ui.benches:asked') }] : []),
      ...(m.sit ? [{ id: 'tab:sit', icon: 'mark:stone', name: tx('ui.benches:sit') }] : []),
    ];
    if (!tabs.some((t) => t.id === tabId)) tabId = 'tab:buy';
    const tab = tabs.findIndex((t) => t.id === tabId);
    const stock = goods(n, g.flags);
    // the one coin this keeper takes: lees, or the token their goods are priced in
    const tok = stock.find((x) => x[2] !== 'coins')?.[2];
    const mark = tok ? '{muda}' : '{lees}';
    const purseN = tok ? inv.count(tok) : inv.coins;
    const price = (p: number): string => `${count(p)} ${mark}`;
    const ctx = { inv, stats: g.stats, flags: g.flags, kind: 'none' as const, i: 0 };
    const priceLine = (p: number, have: number, many: boolean): TipLine => (have >= p
      ? { text: tx(many ? 'ui.benches:price_lot' : 'ui.benches:price_each', { price: price(p) }), c: 'growth.lt' }
      : { text: tx('ui.benches:price_short', { price: price(p), have: count(have) }), c: 'blood.lt' });
    let rows: ShopRow[] = [], empty = '', legend = '';
    if (tabId === 'tab:buy') {
      legend = BUY_HINT();
      rows = stock.map(([k, p, cur]) => {
        const have = cur === 'coins' ? inv.coins : inv.count(cur), d = item(k);
        return {
          id: `row:goods.${k}`, icon: k, name: d.name, colour: GRADES[d.rarity].dark,
          price: { figure: count(p), mark, can: have >= p },
          tip: () => { const t = itemTip({ k, n: 1 }, ctx, [priceLine(p, have, false)]); t.lines.push({ text: BUY_HINT(), c: 'root.4' }); return t; },
          press: (shift) => trade({ o: 'buy', k, bulk: shift }),
        };
      });
    } else if (tabId === 'tab:sell') {
      legend = BACK_HINT();
      empty = tx('ui.benches:none_sold');
      rows = [...g.sold].reverse().map((x) => ({
        id: `row:sold.${x.id}`, icon: x.it.k, name: itemName(x.it), colour: GRADES[item(x.it.k).rarity].dark,
        tail: x.it.n > 1 ? ` ×${x.it.n}` : undefined,
        price: { figure: count(x.price), mark: '{lees}', can: inv.coins >= x.price, back: true },
        tip: () => { const t = itemTip(x.it, ctx, [priceLine(x.price, inv.coins, x.it.n > 1)]); t.lines.push({ text: BACK_HINT(), c: 'root.4' }); return t; },
        press: () => trade({ o: 'buyBack', id: x.id }),
      }));
    } else if (tabId === 'tab:sit') {
      legend = `{lmb} ${tx('ui.benches:sit_there')}`;
      empty = tx('ui.benches:no_stone');
      // nearest first: the first row is the one a keeper is most often asked to walk to, and the shortest way
      rows = [...(m.sit ?? [])].sort((p, q) => p.distance - q.distance).map((c) => ({
        id: `row:sit.${c.n}`, icon: 'altar1', name: c.name, colour: 'salt' as const,
        right: c.n === sat ? { text: tx('ui.benches:sit_tonight'), c: 'growth.lt' as const } : { text: tx('ui.benches:metres', { n: c.distance }), c: 'root.4' as const },
        tip: (): Tip => ({ lines: [{ text: c.name, c: 'salt' }, { text: c.least, c: 'root.4' }], delay: 0.2 }),
        press: () => { if (npcI < 0) return false; asking = c.n; askingName = c.name; g.session.send({ t: 'sit', npc: npcI, n: c.n, x: c.x, z: c.z }); g.audio.play('click', 0.5); return true; },
      }));
    }
    let ask: AskPage | null = null;
    if (tabId === 'tab:asked' && m.ask) {
      const a = m.ask;
      ask = {
        title: a.title, said: a.said,
        carry: a.carry.map((c) => ({ line: carryLine(a, c), have: c.have, need: c.need })),
        // the pay as a figure and the coin's mark, as every price in the shop: "Pays 60 {lees}"
        pay: a.line ?? payOf(g, n.key, a.pay), payFaded: !!a.line,
        give: m.give && npcI >= 0 ? () => { const r = g.invc.send({ o: 'give', a: npcI }); if (r.msg) g.toast(r.msg, TONE.refused); g.audio.play(r.ok ? 'coin' : 'error', 0.5); } : null,
        // what is still short, a line a kind: the reason Give cannot be pressed yet
        giveWhy: !a.line && !m.give ? shortOf(a.carry) : null,
        how: a.where ? tx('ui.benches:ask_where', { x: a.where.x, z: a.where.z }) : null,
      };
    }
    const v: ShopView = {
      b, tabs, tab, onTab: (i) => { tabId = tabs[i]?.id ?? 'tab:buy'; local.n++; },
      title: TITLES[tabId](n.name), face: `face:${n.mob}`,
      titleTip: () => ({ lines: [{ text: n.name, c: 'salt' }, ...(line.text ? [{ text: line.text, c: 'root.4' as const }] : [])], delay: 0.4 }),
      purse: `${count(purseN)} ${mark}`,
      purseTip: () => ({ lines: [{ text: tok ? item(tok).name : tx('ui.core:lees'), c: 'salt' }, { text: tx('ui.benches:coin_of', { name: n.name }), c: 'root.4' }], delay: 0.4 }),
      words, rows, empty, ask, legend, said: line.fresh ? line.text : null, saidBefore: line.text || undefined, packLegend: SELL_HINT(),
      sortPack: () => hand.sort(0), outside: () => hand.dropHeld(),
    };
    return shopScreen(v, b.ui);
  }, local);
  // the keeper's yes to a sit comes back as a told line: said where the legend stands, and the stone marked tonight's
  w.told = (text) => {
    const id = 'folk.sit:' + n.key + '.asked';
    if (asking < 0 || !hasText(id) || !txLines(id).includes(text)) return false;
    sat = asking; asking = -1; line.say(text); local.n++;
    // a keeper sits at one stone a night: a second yes replaces the first
    const day = Math.floor(g.clock), mine = agreedSits.findIndex((a) => a.sitter === n.name);
    if (mine >= 0) agreedSits.splice(mine, 1);
    agreedSits.push({ stone: askingName, sitter: n.name, day });
    return true;
  };
  // 1 to 4 pick a tab, as the pack's do, where no slot under the pointer took the key first
  w.key = (e) => {
    const i = Number(e.key) - 1;
    if (!(i >= 0 && i < 4)) return false;
    const m = shopModel(g.rpg, g.inv, g.flags, n.key, undefined, sitAt());
    const shown = TAB_IDS.filter((t) => t !== 'tab:asked' || m.ask).filter((t) => t !== 'tab:sit' || m.sit);
    if (!shown[i]) return false;
    tabId = shown[i]; local.n++;
    return true;
  };
  return w;
}

export function fireWindow(g: PlayGame, fire: NpcDef, said?: string): PlayWindow {
  const hand = new GameHand(g);
  const opening = npcLine(g, fire, said);
  const give = (a: number): boolean => {
    const r = g.invc.send({ o: 'give', a });
    if (r.msg) g.toast(r.msg, TONE.refused);
    g.audio.play(r.ok ? 'coin' : 'error', 0.5);
    return r.ok;
  };
  const atNow = () => { const held = g.inv.held(); return fireAt(g.clock, g.player.x, g.player.z, held ? held.k : null, g.feeder, g.ents.mobs); };
  return containerWindow(g, 'fire', hand, () => {
    const f = shopModel(g.rpg, g.inv, g.flags, 'fire', atNow()).fire;
    return `${g.flags.size}|${f ? `${f.fuel?.have}|${f.night}|${f.walk}|${f.why}|${f.walkId}` : ''}`;
  }, (b) => {
    const inv = g.inv, f = shopModel(g.rpg, inv, g.flags, 'fire', atNow()).fire;
    const rows: ShopRow[] = [];
    const tok = 'ash_token', night = isNight(g.clock);
    const tipOf = (name: string, lines: TipLine[]) => (): Tip => ({ lines: [{ text: name, c: 'salt' }, ...lines], delay: 0.2 });
    if (f?.fuel) {
      const fu = f.fuel, short = fu.have < fu.per;
      rows.push({
        id: 'row:fire.fuel', icon: 'coal', name: f.labels.fuel, colour: 'salt', off: short,
        tip: tipOf(f.labels.fuel, [
          { text: tx('ui.benches:fuel_carried', { n: fu.have }), c: 'root.4' },
          ...(short ? [{ text: tx('ui.benches:fuel_short', { n: fu.per }), c: 'blood.lt' as const }] : []),
        ]),
        press: () => !short && give(8),
      });
      rows.push({
        id: 'row:fire.night', icon: tok, name: f.labels.night, colour: 'salt', off: !f.night,
        tip: tipOf(f.labels.night, f.night ? [] : [{ text: tx('ui.benches:by_night'), c: 'blood.lt' }]),
        press: () => f.night && give(9),
      });
    }
    if (f && g.flags.has('notch:s.4')) {
      rows.push({
        id: 'row:fire.walk', icon: 'mark:crew', name: f.labels.walk, colour: 'salt', off: !f.walk,
        tip: tipOf(f.labels.walk, f.walk ? [] : [{ text: f.why ?? (night ? tx('ui.benches:by_day') : tx('ui.benches:no_walker')), c: 'blood.lt' }]),
        press: () => {
          if (!f.walk || f.walkId === null) return false;
          g.session.send({ t: 'walk', id: f.walkId });
          g.audio.play('click', 0.5);
          return true;
        },
      });
    }
    const v: FireView = {
      b, title: fire.name,
      titleTip: () => ({ lines: [{ text: fire.name, c: 'salt' }, ...(opening ? [{ text: opening, c: 'root.4' as const }] : [])], delay: 0.4 }),
      tokens: `${count(inv.count(tok))} {muda}`, words: packWords(), rows,
      empty: tx('ui.benches:nothing_yet'), legend: `{lmb} ${tx('ui.benches:trade')}`,
      sortPack: () => hand.sort(0), outside: () => hand.dropHeld(),
    };
    return fireScreen(v, b.ui);
  });
}

/** "Bring 3 more Iron Ore" for each kind still short; the plain hint where no kind can be named (a trinket not carried). */
function shortOf(carry: AskedRow['carry']): string[] {
  const l = carry.filter((c) => c.have < c.need).map((c) => (c.item ? tx('ui.benches:ask_short', { n: c.need - c.have, name: c.item }) : tx('ui.benches:ask_how')));
  return l.length ? l : [tx('ui.benches:ask_how')];
}
