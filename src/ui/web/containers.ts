// uilint: pending benches
// The old web window's middles for the crafting grid and its book, the chest, the furnace, the bench and the shop
// (docs/ui/WIRING.md 4.1, lane A's). Imported for its side: it fills the shell's MIDS. Gone when lane A's windows land.
import './containers.css';
import { hasText, tx, txLines } from '../../core/text';
import { BLOCKS } from '../../data/blocks';
import { CODEX_NAMES } from '../../data/codex';
import { RARITY, item, itemName, itemRarity, matches } from '../../data/items';
import { NPCS, type NpcDef, folkHour, folkTradeLine } from '../../data/npcs';
import { QUESTS } from '../../data/quests';
import { RECIPES, Recipe, SMELTS, STATION_NAMES } from '../../data/recipes';
import { sourceOf, tagName } from '../../data/sources';
import type { Game } from '../../game';
import { isNight } from '../../sim/clock';
import { Slot, canAfford, matchRecipe, needs, recipesFor } from '../../sim/inventory';
import type { InvOp } from '../../sim/invops';
import { goods } from '../../sim/rules';
import { GIVE, carryLine } from '../models/asks';
import { reworkModel } from '../models/rework';
import { shopModel } from '../models/shop';
import { fireAt } from '../models/standing';
import { moonIn } from '../play/tags';
import { drawRework } from '../reworkView';
import { esc } from '../tipView';
import { el } from './el';
import { MIDS, REFUSED, type View, type Windows } from './shell';

const BOOK_CATS = ['win:cat.all', 'win:cat.tools', 'win:cat.weapons', 'win:cat.armour', 'win:cat.trinkets', 'win:cat.blocks', 'win:cat.other'];
function bookCat(k: string): number { const d = item(k); return d.tool ? 1 : d.weapon ? 2 : d.armor ? 3 : d.acc ? 4 : d.block !== undefined ? 5 : 6; }
const EMPTY_GRID: Slot[] = [];

/** What the book keeps between openings: the search, and per tab the category and the can-make filter. */
const kept = { query: '', tab: 'hand', cat: {} as Record<string, number>, can: {} as Record<string, boolean> };

/** A middle's title row: the title on the left, `right` filled on the right. */
function head(mid: HTMLElement, title: string): HTMLElement {
  const hd = el('div', 'wrow', mid); hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
  el('div', 'ttl', hd, title);
  return hd;
}

/** The crafting grid and the recipe book: the pack's own two-by-two, or a station's three-by-three. */
function crafting(w: Windows, mid: HTMLElement): void {
  const g = w.g, inv = g.inv, station = w.station, gridW = w.gridW, outArr: Slot[] = [null];
  let recipe: Recipe | null = null;
  el('div', 'ttl', mid, w.mode === 'station' ? STATION_NAMES[station] : tx('win:crafting'));
  const row = el('div', 'wrow', mid), grid = el('div', 'grid', row);
  grid.style.gridTemplateColumns = `repeat(${gridW}, 44px)`;
  for (let i = 0; i < gridW * gridW; i++) w.slot(grid, inv.craft, i, 'craft');
  el('div', 'arrow', row);
  w.slot(row, outArr, 0, 'out').root.style.alignSelf = 'center';
  const hd = head(mid, tx('win:book'));
  const sr = el('input', 'search', hd); sr.type = 'text'; sr.placeholder = tx('win:search'); sr.spellcheck = false; sr.value = kept.query;
  // the game's key handler listens on window: keep typed letters (E, G, digits) from reaching it
  sr.onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') sr.blur(); };
  sr.oninput = () => { kept.query = sr.value.trim().toLowerCase(); update(); };
  w.search = sr;
  const gb = el('button', 'btn sm', hd, tx('win:guide')); gb.onclick = () => w.go('guide');
  const kb = el('button', 'btn sm', hd, CODEX_NAMES.codex); kb.onclick = () => w.go('codex');
  // stations whose book can be browsed from here: the one in use, plus any the player has built
  const tabs = [station];
  for (const st in STATION_NAMES) if (st !== 'hand' && st !== station && g.flags.has('craft:' + (BLOCKS.find((b) => b.use === st)?.key ?? st))) tabs.push(st);
  if (!tabs.includes(kept.tab)) kept.tab = station;
  if (tabs.length > 1) {
    const tr = el('div', 'chips', mid);
    for (const t of tabs) { const b = el('button', 'btn chip' + (t === kept.tab ? ' on' : ''), tr, t === 'hand' ? 'Hand' : STATION_NAMES[t]); b.dataset.tab = t; b.dataset.tip = t === station ? tx('win:book.here') : tx('win:book.browse', { station: STATION_NAMES[t] }); }
    tr.onmousedown = (e) => {
      e.stopPropagation();
      const b = (e.target as HTMLElement).closest('[data-tab]') as HTMLElement | null;
      if (!b || b.dataset.tab === kept.tab) return;
      kept.tab = b.dataset.tab!; for (const c of tr.children) c.classList.toggle('on', c === b);
      g.audio.play('click', 0.4); make(); update();
    };
  }
  const cr = el('div', 'chips', mid);
  const makeChip = el('button', 'btn chip', cr, tx('win:can_make')); makeChip.dataset.c = '-1';
  const chips = BOOK_CATS.map((c, i) => { const b = el('button', 'btn chip', cr, tx(c)); b.dataset.c = String(i); return b; });
  cr.onmousedown = (e) => {
    e.stopPropagation();
    const b = (e.target as HTMLElement).closest('[data-c]') as HTMLElement | null;
    if (!b) return;
    const c = +b.dataset.c!;
    if (c < 0) kept.can[kept.tab] = !kept.can[kept.tab]; else kept.cat[kept.tab] = c;
    g.audio.play('click', 0.4); update();
  };
  const book = el('div', '#book', mid);
  let recipes: Recipe[] = [], els: HTMLElement[] = [], cats: number[] = [], names: string[] = [];
  book.onmousedown = (e) => {
    e.stopPropagation(); e.preventDefault(); w.search?.blur();
    const b = (e.target as HTMLElement).closest('[data-r]') as HTMLElement | null;
    if (b) click(recipes[+b.dataset.r!], e);
  };
  const empty = el('div', 'cap', mid, tx('win:none_match'));
  el('div', 'cap', mid, tx('win:book.keys')).style.textAlign = 'left';

  /** Build the book's slots for the current tab, once per tab in a fixed order: station recipes, hand recipes last. */
  function make(): void {
    const here = kept.tab === station;
    const list = here ? recipesFor(station, gridW) : RECIPES.filter((r) => r.station === kept.tab);
    if (here && station !== 'hand') list.sort((a, b) => (a.station === 'hand' ? 1 : 0) - (b.station === 'hand' ? 1 : 0));
    recipes = list; els = []; cats = []; names = [];
    book.innerHTML = ''; book.scrollTop = 0; book.classList.toggle('ro', !here);
    const used = new Array(BOOK_CATS.length).fill(false); used[0] = true;
    list.forEach((r, i) => {
      const s = el('div', 'slot', book); s.dataset.r = String(i);
      g.icons.apply(el('div', 'ic', s), r.out);
      if (r.n > 1) el('div', 'n', s, String(r.n));
      const c = bookCat(r.out); used[c] = true;
      els.push(s); cats.push(c); names.push(item(r.out).name.toLowerCase());
    });
    chips.forEach((b, i) => b.classList.toggle('hidden', !used[i]));
    if (!used[kept.cat[kept.tab] ?? 0]) kept.cat[kept.tab] = 0;
  }
  /** Affordability rings and filters, without touching the order. */
  function update(): void {
    const gr = gridW === 2 ? inv.craft.slice(0, 4) : inv.craft, here = kept.tab === station;
    const cat = kept.cat[kept.tab] ?? 0, can = !!kept.can[kept.tab], q = kept.query;
    let shown = 0;
    for (let i = 0; i < els.length; i++) {
      const e = els[i], ok = canAfford(inv, recipes[i], here ? gr : EMPTY_GRID);
      e.classList.toggle('no', !ok); e.classList.toggle('can', ok);
      const vis = (cat === 0 || cats[i] === cat) && (!can || ok) && (!q || names[i].includes(q));
      e.classList.toggle('hidden', !vis); if (vis) shown++;
    }
    chips.forEach((b, i) => b.classList.toggle('on', i === cat));
    makeChip.classList.toggle('on', can);
    empty.classList.toggle('hidden', shown > 0);
  }
  function click(r: Recipe, e: MouseEvent): void {
    const i = RECIPES.indexOf(r);
    if (kept.tab !== station) { g.toast(tx('toast:made_at', { station: STATION_NAMES[r.station] }), REFUSED); g.audio.play('error', 0.5); return; }
    if (e.button === 2 || e.shiftKey) {
      // lay the recipe out and craft it straight into the pack: once, or as often as the pack allows
      const max = e.shiftKey ? 64 : 1, q = w.op({ o: 'book', r: i, max });
      if (q.ok && q.n) { g.audio.play('craft'); if (max > 1) g.toast(tx('toast:made_n', { n: q.n, item: item(r.out).name }), RARITY[item(r.out).rarity].color); }
      else g.audio.play('error', 0.5);
      if (q.msg) g.toast(q.msg, REFUSED);
      return;
    }
    const q = w.op({ o: 'lay', r: i });
    if (q.ok && q.snd === 'click') g.audio.play('click'); else g.audio.play('error', q.ok ? 0.6 : 0.5);
  }
  make();
  w.pre.push(() => {
    recipe = matchRecipe(gridW === 2 ? inv.craft.slice(0, 4) : inv.craft, gridW, station);
    outArr[0] = recipe ? { k: recipe.out, n: recipe.n } : null;
  });
  w.post.push(update);
  w.tipFor = (t) => {
    const ri = t.closest?.('[data-r]') as HTMLElement | null;
    const r = ri ? recipes[+ri.dataset.r!] : null;
    return r ? recipeTip(w, r) : null;
  };
}

function recipeTip(w: Windows, r: Recipe): string {
  const g = w.g, d = item(r.out);
  let h = `<div class="nm" style="color:${RARITY[d.rarity].color}">${esc(r.n > 1 ? tx('tip:stack', { item: d.name, n: r.n }) : d.name)}</div><div class="ty">${esc(r.station === 'hand' ? tx('tip:craft_anywhere') : tx('tip:made_at', { station: STATION_NAMES[r.station] }))}</div>`;
  for (const [want, n] of needs(r)) {
    let have = g.inv.count(want);
    for (const s of g.inv.craft) if (s && matches(want, s.k)) have += s.n;
    const name = want[0] === '#' ? tx('tip:src.any', { tag: tagName(want.slice(1)) }) : item(want).name;
    h += `<div class="${have >= n ? 'gd' : 'bd'}">${esc(tx('tip:needs_n', { n, item: name, have }))}</div>`;
    if (have < n) { const src = sourceOf(want); if (src) h += `<div class="src">${esc(src)}</div>`; }
  }
  let most = Infinity;
  for (const [want, n] of needs(r)) { let have = g.inv.count(want); for (const c of g.inv.craft) if (c && matches(want, c.k)) have += c.n; most = Math.min(most, Math.floor(have / n)); }
  if (most > 0 && most < Infinity) h += `<div class="ln" style="margin-top:2px">${esc(tx('tip:makes', { n: most * r.n }))}</div>`;
  return h + w.itemTip({ k: r.out, n: 1 }, 'recipe').replace(/^<div class="nm".*?<\/div><div class="ty">.*?<\/div>/, '<div style="height:4px"></div>');
}

function chest(w: Windows, mid: HTMLElement): void {
  const bs = el('div', 'wrow', head(mid, tx('win:chest'))); bs.style.gap = '4px';
  w.button(bs, tx('win:take_all'), tx('win:chest.take_tip'), { o: 'takeAll' });
  w.button(bs, tx('win:stash'), tx('win:chest.stack_tip'), { o: 'stash' });
  w.button(bs, tx('win:sort'), tx('win:chest.sort_tip'), { o: 'sort', w: 1 });
  const grid = el('div', 'grid', mid); grid.style.gridTemplateColumns = 'repeat(9, 44px)';
  for (let i = 0; i < 27; i++) w.slot(grid, w.chest!, i, 'chest');
}

function forge(w: Windows, mid: HTMLElement): void {
  const g = w.g, f = w.forge!, bars: HTMLElement[] = [];
  el('div', 'ttl', mid, BLOCKS[g.world.getBlock(f.x, f.y, f.z)]?.name ?? tx('win:forge'));
  const row = el('div', 'wrow', mid);
  const c1 = el('div', 'wcol', row);
  w.slot(c1, f.data.s, 0, 'fin', tx('win:slot.ore'));
  const flame = el('div', 'prog', c1); bars.push(el('i', '', flame)); flame.style.height = '6px'; flame.dataset.tip = tx('win:forge.heat');
  w.slot(c1, f.data.s, 1, 'ffuel', tx('win:slot.fuel'));
  const pc = el('div', 'wcol', row); pc.style.cssText = 'align-self:center;gap:2px'; const pr = el('div', 'prog', pc); bars.push(el('i', '', pr)); el('div', 'cap', pc, tx('win:smelting'));
  w.slot(row, f.data.s, 2, 'fout').root.style.alignSelf = 'center';
  const lv = f.data.level as number;
  const list = el('div', '', mid); list.style.cssText = 'font-size:11px;color:#9aa0b2;max-width:260px;line-height:1.5';
  list.textContent = tx('win:forge.smelts', { list: SMELTS.filter((s) => s.forge <= lv).map((s) => item(s.out).name).filter((v, i, a) => a.indexOf(v) === i).join(', ') });
  w.each.push(() => {
    const d = f.data;
    bars[0].style.width = (d.burnMax > 0 ? (d.burn / d.burnMax) * 100 : 0) + '%';
    bars[1].style.width = (d.need > 0 ? (d.prog / d.need) * 100 : 0) + '%';
  });
}

/** docs/rpg/DESIGN.md 3.9: the piece, the bars, the fuel and the quench, then the bench's own drawing, drawn again only
 *  when the bench, its slots or a pending `work` change. */
function bench(w: Windows, mid: HTMLElement): void {
  const g = w.g, bx = w.bench!;
  el('div', 'ttl', mid, tx('rework.ui:title'));
  const row = el('div', 'wrow', mid);
  const lbl = [tx('rework.ui:slot_piece'), tx('rework.ui:slot_bars'), tx('win:slot.fuel'), tx('rework.ui:slot_quench')];
  let piece: View | null = null;
  for (let i = 0; i < 4; i++) { const v = w.slot(row, bx.s, i, 'bench', lbl[i]); if (i === 0) piece = v; }
  const root = el('div', '', mid);
  let sig = '';
  const draw = (): void => {
    const working = w.channel.sync?.waiting('work') ?? false;
    const s = `${bx.u}|${bx.tier}|${working}|` + bx.s.map((q) => (q ? `${q.k}:${q.n}:${q.m ?? ''}` : '')).join('|');
    if (s === sig) return;
    sig = s;
    piece?.root.classList.toggle('working', working);
    root.innerHTML = '';
    const name = BLOCKS[g.world.getBlock(bx.x, bx.y, bx.z)]?.name ?? '';
    drawRework(root, reworkModel(bx, g.inv, name, working), (op) => { w.op(op); });
  };
  draw();
  w.each.push(draw);
}

function shop(w: Windows, mid: HTMLElement): void {
  const g = w.g, n = w.shop!;
  el('div', 'ttl', mid, n.name);
  shopRpg(w, el('div', 'wcol', mid), n.key);
  const sayEl = el('div', '', mid); sayEl.style.cssText = 'font-size:12px;color:#c4c9d8;max-width:300px;font-style:italic';
  const say = (line: string): void => { sayEl.textContent = line ? '"' + line + '"' : ''; };
  const sayOne = (id: string): void => { if (hasText(id)) { const l = txLines(id); say(l[(Math.random() * l.length) | 0]); } };
  say(npcLine(g, n, w.said)); w.said = undefined;
  const shopHead = el('div', 'shophead', mid);
  const list = el('div', 'scroll', mid); list.style.width = '300px';
  const hint = el('div', '', mid, tx('win:shop.hint')); hint.style.cssText = 'font-size:11px;color:#9aa0b2;max-width:300px;line-height:1.4';
  const trade = (op: InvOp): void => {
    const r = w.op(op);
    if (r.msg) g.toast(r.msg, REFUSED);
    if (r.ok) g.audio.play('coin'); else if (r.snd) g.audio.play('error', 0.5);
    const short = r.msg === tx('toast:not_enough_coins') || r.msg === tx('toast:not_enough', { thing: item('ash_token').name });
    if (w.shop && op.o === 'buy' && (r.ok || short)) sayOne(folkTradeLine(w.shop.key, r.ok ? 'bought' : 'short'));
  };
  w.onSold = () => sayOne(folkTradeLine(n.key, 'sold'));
  w.post.push(() => {
    const inv = g.inv, e = list, top = e.scrollTop, stock = goods(n, g.flags);
    let hd = esc(tx('win:shop.coins', { n: '\u0000' })).replace('\u0000', `<b>${inv.coins}</b>`);
    const tok = stock.find((x) => x[2] !== 'coins')?.[2];
    if (tok) hd += ', ' + esc(tx('win:shop.tokens', { item: item(tok).name, n: '\u0000' })).replace('\u0000', `<b>${inv.count(tok)}</b>`);
    shopHead.innerHTML = hd;
    e.innerHTML = '';
    const row = (k: string, label: string, price: string, have: number, cost: number, tip: string, buy: (ev: MouseEvent) => void, m?: string): void => {
      const r = el('div', 'shoprow', e), ic = el('div', 'slot', r), d = item(k);
      ic.style.cssText = 'width:36px;height:36px'; const i2 = el('div', 'ic', ic); i2.style.cssText = 'left:2px;top:2px'; g.icons.apply(i2, k);
      const nm = el('div', 'nm', r, label); nm.style.color = RARITY[m ? itemRarity({ k, n: 1, m }) : d.rarity].color;
      r.dataset.k = k; if (m) r.dataset.m = m; if (have < cost) r.dataset.need = tip + tx('tip:need_more', { n: cost - have });
      el('div', 'pr' + (have < cost ? ' short' : ''), r, price);
      const b = el('button', 'btn sm' + (have >= cost ? ' gold' : ''), r, tx('win:buy'));
      if (have < cost) b.setAttribute('disabled', '');
      b.onmousedown = (ev) => { ev.stopPropagation(); if (ev.button === 0) buy(ev); };
    };
    const sold = g.sold;
    if (sold.length) {
      el('div', 'ttl', e, tx('win:buy_back')).style.marginTop = '2px';
      for (let i = sold.length - 1; i >= 0; i--) {
        const x = sold[i];
        row(x.it.k, x.it.n > 1 ? tx('tip:stack', { item: itemName(x.it), n: x.it.n }) : itemName(x.it), tx('win:shop.price_coins', { n: x.price }), inv.coins, x.price, '', () => trade({ o: 'buyBack', id: x.id }));
      }
      el('div', 'ttl', e, tx('win:for_sale')).style.marginTop = '6px';
    }
    for (const [k, price, cur] of stock) {
      const have = cur === 'coins' ? inv.coins : inv.count(cur);
      row(k, item(k).name, tx(cur === 'coins' ? 'win:shop.price_coins' : 'win:shop.price_tokens', { n: price }), have, price, '', (ev) => trade({ o: 'buy', k, bulk: ev.shiftKey }));
    }
    e.scrollTop = top;
  });
}

/** What a shop shows of step 5 (docs/rpg/DESIGN.md 5.9, 6.10, 11.9): the townsperson's ask and the give button, a fire's
 *  three buttons, and the sit list, each from `shopModel` and only where its part has filled it. */
function shopRpg(w: Windows, root: HTMLElement, npc: string): void {
  const g = w.g, held = g.inv.held(), m = shopModel(g.rpg, g.inv, g.flags, npc, npc === 'fire' ? fireAt(g.clock, g.player.x, g.player.z, held ? held.k : null, g.ents.mobs) : undefined,
    { seed: g.seed, gen: g.gen, climate: g.climate, x: g.player.x, z: g.player.z, clock: g.clock });
  if (m.ask) {
    // as wide as the goods below it, so a long ask wraps there and does not push the window wider
    const a = m.ask, box = el('div', 'wcol', root);
    box.style.cssText = 'max-width:300px;gap:2px';
    el('div', 'ln', box, a.title);
    const said = el('div', 'ds', box, a.said); said.style.cssText = 'font-size:12px;color:#c4c9d8;line-height:1.35';
    for (const c of a.carry) el('div', 'ds', box, carryLine(a, c));
    el('div', 'ds', box, a.line ? `${a.pay}. ${a.line}` : a.pay);
    const i = NPCS.findIndex((q) => q.key === npc);
    if (m.give && i >= 0) { const b = el('button', 'btn sm', box, GIVE()); b.onclick = () => { w.op({ o: 'give', a: i }); }; }
  }
  if (m.fire) {
    const f = m.fire;
    if (f.fuel) { const b = el('button', 'btn sm', root, f.labels.fuel); b.onclick = () => { w.op({ o: 'give', a: 8 }); }; }
    if (f.night) { const b = el('button', 'btn sm', root, f.labels.night); b.onclick = () => { w.op({ o: 'give', a: 9 }); }; }
    if (f.walk && f.walkId !== null) { const b = el('button', 'btn sm', root, f.labels.walk); const id = f.walkId; b.onclick = () => { g.session.send({ t: 'walk', id }); }; }
    if (m.fire.why) el('div', 'bd', root, m.fire.why);
  }
  if (m.sit?.length) el('div', 'ln', root, tx('stone.ui:ask'));
  if (m.sit) for (const c of m.sit) {
    const b = el('button', 'btn sm', root, tx('stone.ui:choose', { stone: c.name, n: c.distance })); b.dataset.tip = c.least;
    const i = NPCS.findIndex((q) => q.key === npc);
    b.onclick = () => { if (i >= 0) g.session.send({ t: 'sit', npc: i, n: c.n, x: c.x, z: c.z }); };
  }
}

/** What a townsperson says when the shop opens: `said`, the line said once for the crew that the host gave this player,
 *  or what the hour holds, and otherwise an ordinary line. */
function npcLine(g: Game, n: NpcDef, said: string | undefined): string {
  // a fire's window has no townsperson to speak
  if (!n.lines.length) return '';
  const o = said ?? folkHour(n.key, g.event.a, isNight(g.clock));
  if (o && hasText(o)) { const l = txLines(o); return l[(Math.random() * l.length) | 0]; }
  if (n.key === 'wayfinder') {
    const moon = moonIn(g.flags, g.clock), r = Math.random();
    if (moon >= 0 && r > 0.85) return moon === 0 ? tx('folk.extra:wayfinder.moon_tonight') : moon === 1 ? tx('folk.extra:wayfinder.moon_in_one') : tx('folk.extra:wayfinder.moon_in', { n: moon });
    const said = 'task.said:' + QUESTS[g.quests.index].key;
    if (r < 0.6 && hasText(said)) return tx('folk.extra:wayfinder.next', { said: tx(said) });
  }
  return n.lines[(Math.random() * n.lines.length) | 0];
}

MIDS.inv = crafting; MIDS.station = crafting; MIDS.chest = chest; MIDS.forge = forge; MIDS.bench = bench; MIDS.shop = shop;
