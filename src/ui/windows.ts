// Inventory, crafting, chest, forge, shop and guide windows, plus the cursor stack and tooltips.
import { hasText, joined, tx, txLines } from '../core/text';
import { BLOCKS } from '../data/blocks';
import { Item, MOD_BY_KEY, RARITY, STYLE_INFO, Stats, item, itemName, itemRarity, matches, setBonus } from '../data/items';
import { RECIPES, Recipe, SMELTS, STATION_NAMES } from '../data/recipes';
import { type NpcDef, folkHour, folkTradeLine } from '../data/npcs';
import { isNight } from '../sim/clock';
import { sourceOf, tagName } from '../data/sources';
import type { Game } from '../game';
import { Slot, canAfford, matchRecipe, needs, recipesFor } from '../sim/inventory';
import type { InvOp, OpResult, SlotRef } from '../sim/invops';
import { SlotKind, accepts, goods, sellPrice, smeltable } from '../sim/rules';
import { ATTR_DESC, Attr, STAT_NAMES } from '../sim/stats';
import type { BlockEnt } from '../sim/voxels';
import { CODEX_NAMES } from '../data/codex';
import { QUESTS } from '../data/quests';
import { codexModel, drawCodex, drawJournal, drawStanding, journalModel } from './codexView';
import { el, moonIn } from './hud';
import { uiScale } from './menus';
import { NPCS } from '../data/npcs';
import { STAT_TEXT, statRows, tipModel } from './models/tip';
import { drawTip, esc, rowsHtml } from './tipView';
import { statesModel } from './models/states';
import { drawStates } from './statesView';
import { skillsModel } from './models/skills';
import { drawSkills } from './skillsView';
import { type BenchBox, reworkModel } from './models/rework';
import { drawRework } from './reworkView';
import { shopModel } from './models/shop';
import { GIVE, carryLine } from './models/asks';
import { fireAt } from './models/standing';
/** The pack's two tabs of step 5, by the names names.json gives them (`ui:states`, `ui:skills`). */
const STATES_TAB = 'States', PRACTICE_TAB = 'Practice';
/** The journal's Standing tab (names.json `ui:standing`, docs/rpg/DESIGN.md 6.10). */
const STANDING_TAB = 'Standing';

type Kind = SlotKind;
interface View { arr: Slot[]; i: number; kind: Kind; root: HTMLElement; ic: HTMLElement; n: HTMLElement; sig: string }
export type WinMode = 'inv' | 'station' | 'chest' | 'forge' | 'shop' | 'guide' | 'codex' | 'bench';
/** The Guide and Known are pages: they lie over the window they were opened from, which the host keeps open. */
const page = (m: WinMode): boolean => m === 'guide' || m === 'codex';
type WinOpts = { station?: string; chest?: Slot[]; forge?: BlockEnt; shop?: NpcDef; bench?: BenchBox; said?: string };

function statLines(s: Stats | undefined, cls = 'gd'): string { return rowsHtml(statRows(s, cls)); }
const BOOK_CATS = ['win:cat.all', 'win:cat.tools', 'win:cat.weapons', 'win:cat.armour', 'win:cat.trinkets', 'win:cat.blocks', 'win:cat.other'];
const ARMOUR_SLOTS = ['win:slot.head', 'win:slot.body', 'win:slot.legs'];
function bookCat(k: string): number { const d = item(k); return d.tool ? 1 : d.weapon ? 2 : d.armor ? 3 : d.acc ? 4 : d.block !== undefined ? 5 : 6; }
const EMPTY_GRID: Slot[] = [], REFUSED = '#ff9a8a';
const SA: Record<string, number> = {}, SB: Record<string, number> = {};
/** Sum an item's own stats and its modifier's into `out` (cleared first). */
function gearStats(it: Item, out: Record<string, number>): void {
  for (const k in out) out[k] = 0;
  const add = (st?: Stats): void => { if (st) for (const k in st) out[k] = (out[k] ?? 0) + (st as Record<string, number>)[k]; };
  add(item(it.k).stats); if (it.m) add(MOD_BY_KEY.get(it.m)?.stats);
}

export class Windows {
  open = false; mode: WinMode = 'inv';
  private root: HTMLElement; private cursor: HTMLElement; private cursorN: HTMLElement; private tip: HTMLElement;
  private views: View[] = []; private outView: View | null = null; private recipe: Recipe | null = null;
  private station = 'hand'; private gridW = 2; private chest: Slot[] | null = null; private forge: BlockEnt | null = null; private shop: NpcDef | null = null; private bench: BenchBox | null = null;
  /** What the pack's side panel shows: the attributes, the States tab or the Practice tab (docs/rpg/DESIGN.md 2.11, 1.10). */
  private side: 'attr' | 'states' | 'skills' = 'attr';
  /** The crew member whose practice the tab shows, null for the player's own. */
  private skillSeat: number | null = null;
  /** What the Practice tab was last drawn from. */
  private sideSig = '';
  /** The line said once for the crew the host sent with the shop now opening; said at its first build only. */
  private said: string | undefined;
  private book: HTMLElement | null = null; private bookRecipes: Recipe[] = []; private statsEl: HTMLElement | null = null; private forgeEls: HTMLElement[] = [];
  private rev = -1; private dragFrom: View | null = null; private mx = 0; private my = 0; private hover: View | null = null; private outArr: Slot[] = [null];
  private shopEl: HTMLElement | null = null;
  // recipe book: built once per tab in a fixed order; refresh() only toggles classes
  private bookEls: HTMLElement[] = []; private bookCats: number[] = []; private bookNames: string[] = []; private bookEmpty: HTMLElement | null = null;
  private bookTab = 'hand'; private bookChips: HTMLElement[] = []; private makeChip: HTMLElement | null = null; private search: HTMLInputElement | null = null;
  private coinEl: HTMLElement | null = null; private coinShown = -1;
  private sellConfirm: { v: View; t: number } | null = null; private shopHead: HTMLElement | null = null;
  private back: { mode: WinMode; o: WinOpts } | null = null;
  /** What the townsperson of an open shop said last. */
  private sayEl: HTMLElement | null = null;
  /** The subject chosen in Known and the task chosen in the Guide; what the page was drawn from. */
  private cxSel: string | null = null; private taskSel: string | null = null; private pageSig = ''; private pageEl: HTMLElement | null = null;
  /** The journal shows its tasks, or the Standing tab. */
  private jTab: 'tasks' | 'standing' = 'tasks';
  private lastV: View | null = null; private lastT = 0; private dragSet: Set<View> | null = null;
  private bookQuery = ''; private bookCat: Record<string, number> = {}; private bookCan: Record<string, boolean> = {}; private hoverR: Recipe | null = null;
  /** Where ops go: the inventory channel (client/invclient.ts), set by the game before any window opens. */
  channel!: { send(op: InvOp): OpResult; readonly sync?: { waiting(o: InvOp['o']): boolean } };
  /** The bench window's lower part, drawn again whenever the bench, its slots or a pending `work` change. */
  private benchEl: HTMLElement | null = null; private benchSig = ''; private benchPiece: View | null = null;

  constructor(ui: HTMLElement, private g: Game) {
    this.root = el('div', '#win', ui); this.root.classList.add('hidden');
    this.cursor = el('div', '#cursor', ui); this.cursorN = el('div', 'n', this.cursor); this.cursor.style.display = 'none';
    this.tip = el('div', '#tip', ui); this.tip.style.display = 'none';
    const r = this.root;
    r.addEventListener('mousedown', (e) => { if (this.search && e.target !== this.search) this.search.blur(); const v = this.viewOf(e.target); if (v) { this.down(v, e); e.preventDefault(); } else if (e.target === r) this.op({ o: 'dropCur' }); });
    r.addEventListener('mouseup', (e) => { const v = this.viewOf(e.target); if (v && e.button === 0 && this.dragFrom && v !== this.dragFrom && g.inv.cursor) this.place(v, false); this.dragFrom = null; this.dragSet = null; });
    window.addEventListener('mouseup', () => { this.dragSet = null; });
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      this.mx = e.clientX; this.my = e.clientY;
      if (!this.open) return;
      this.cursor.style.transform = `translate(${e.clientX - 16}px, ${e.clientY - 16}px)`;
      this.moveTip();
    });
    r.addEventListener('mouseover', (e) => {
      const t = e.target as HTMLElement, v = this.viewOf(t);
      this.hover = v;
      // right-button drag deals one item into each slot passed over
      if (v && this.dragSet && (e.buttons & 2) && g.inv.cursor && !this.dragSet.has(v)) { this.dragSet.add(v); if (this.place(v, true)) g.audio.play('click', 0.3); }
      // while carrying a stack the tip would cover the slots being aimed at
      if (v) { const s = v.arr[v.i]; if (s && !g.inv.cursor) this.showTip(this.itemTip(s, 'slot', v)); else this.hideTip(); return; }
      const ri = t.closest?.('[data-r]') as HTMLElement | null;
      this.hoverR = ri ? this.bookRecipes[+ri.dataset.r!] : null;
      if (this.hoverR) this.showTip(this.recipeTip(this.hoverR)); else if (!t.closest?.('[data-tip]')) this.hideTip();
      const dt = t.closest?.('[data-tip]') as HTMLElement | null;
      if (dt) this.showTip(dt.dataset.tip!);
      const sk = t.closest?.('[data-k]') as HTMLElement | null;
      if (sk) this.showTip(this.itemTip({ k: sk.dataset.k!, n: 1, m: sk.dataset.m }, 'buy') + (sk.dataset.need ? `<div class="bd" style="margin-top:4px">${esc(sk.dataset.need)}</div>` : ''));
    });
  }
  private op(o: InvOp): OpResult { return this.channel.send(o); }
  private viewOf(t: EventTarget | null): View | null {
    const s = (t as HTMLElement)?.closest?.('[data-v]') as HTMLElement | null;
    return s ? this.views[+s.dataset.v!] : null;
  }

  // ---- open / close ----
  show(mode: WinMode, o: WinOpts = {}): void {
    const g = this.g;
    // remember the window the Guide was opened from so Back (or G) returns to it
    const from = this.open && page(mode) && !page(this.mode) ? { mode: this.mode, o: { station: this.station, chest: this.chest ?? undefined, forge: this.forge ?? undefined, shop: this.shop ?? undefined } } : null;
    const keep = page(mode) && page(this.mode) && this.open ? this.back : null;
    // one window gives way to another without ending for the simulation: under a page it is only covered
    if (this.open) this.shut({ o: 'tidy', cover: page(mode) });
    this.back = page(mode) ? from ?? keep : null;
    this.open = true; this.mode = mode;
    this.station = mode === 'station' ? o.station! : 'hand'; this.gridW = mode === 'station' ? 3 : 2;
    this.chest = o.chest ?? null; this.forge = o.forge ?? null; this.shop = o.shop ?? null; this.bench = o.bench ?? null; this.said = o.said;
    this.build();
    this.root.classList.remove('hidden');
    g.input.uiMode = true; g.input.unlock();
    this.cursor.style.transform = `translate(${this.mx - 16}px, ${this.my - 16}px)`;
    this.rev = -1; this.refresh();
  }
  /** G: open the Guide, or leave it for the window it was opened from (closing if there was none). */
  toggleGuide(): void { this.togglePage('guide'); }
  /** K: the same for Known. */
  toggleCodex(): void { this.togglePage('codex'); }
  private togglePage(m: WinMode): void {
    if (!this.open || this.mode !== m) this.show(m);
    else if (this.back) this.leaveGuide();
    else this.close();
  }
  leaveGuide(): void { const b = this.back; this.back = null; if (b) this.show(b.mode, b.o); else this.show('inv'); }
  close(silent = false): void {
    if (!this.open) return;
    const g = this.g;
    this.shut({ o: 'close' });
    if (!silent) { g.input.uiMode = false; g.input.lock(); }
  }
  /** The host ended the window (5.2: its container went away, the player walked off, a station was refused). Under the
   *  Guide the remembered window is forgotten and Back leads to the inventory; otherwise the window comes down. Nothing is
   *  sent: the host has already put the grid and the cursor back in the pack. */
  ended(): void {
    if (!this.open) return;
    if (page(this.mode)) { this.back = null; return; }
    const g = this.g;
    this.shut(null);
    g.input.uiMode = false; g.input.lock();
  }
  /** Take the window down. `op` puts the grid and the cursor back in the pack, and says whether the window ends. */
  private shut(op: InvOp | null): void {
    this.open = false; this.root.classList.add('hidden'); this.hideTip();
    this.hover = null; this.dragFrom = null; this.dragSet = null; this.lastV = null; this.hoverR = null;
    if (op) this.op(op);
    this.cursor.style.display = 'none';
    this.chest = null; this.forge = null; this.shop = null; this.bench = null; this.sellConfirm = null;
  }
  /** Where a view's slot lives, as an op names it. The crafting output has no address. */
  private ref(v: View): SlotRef { return [v.kind === 'inv' ? 0 : v.kind === 'armor' ? 1 : v.kind === 'acc' ? 2 : v.kind === 'craft' ? 3 : 4, v.i]; }

  // ---- layout ----
  private slot(parent: HTMLElement, arr: Slot[], i: number, kind: Kind, label = ''): View {
    const root = el('div', 'slot', parent);
    root.dataset.v = String(this.views.length);
    if (label) el('div', 'lbl', root, label);
    const v: View = { arr, i, kind, root, ic: el('div', 'ic', root), n: el('div', 'n', root), sig: '?' };
    this.views.push(v);
    return v;
  }
  private build(): void {
    const g = this.g, inv = g.inv;
    this.hover = null; this.dragFrom = null; this.dragSet = null; this.lastV = null; this.hoverR = null;
    this.root.innerHTML = ''; this.views = []; this.outView = null; this.book = null; this.statsEl = null; this.forgeEls = []; this.shopEl = null; this.search = null; this.shopHead = null; this.coinEl = null; this.coinShown = -1;
    this.pageEl = null; this.pageSig = ''; this.benchEl = null; this.benchPiece = null;
    if (this.mode === 'codex') { this.buildCodex(); return; }
    const panel = el('div', 'panel wcol', this.root), top = el('div', 'wrow', panel);

    // equipment + stats
    const ch = el('div', 'wcol', top);
    el('div', 'ttl', ch, tx('win:equipment'));
    const eq = el('div', 'wrow', ch), ar = el('div', 'grid', eq), ac = el('div', 'grid', eq);
    ARMOUR_SLOTS.forEach((l, i) => this.slot(ar, inv.armor, i, 'armor', tx(l)));
    ac.style.gridTemplateColumns = 'repeat(2, 44px)';
    for (let i = 0; i < 5; i++) this.slot(ac, inv.acc, i, 'acc', tx('win:slot.trinket'));
    // the pack's two tabs of step 5 beside the attributes (docs/rpg/DESIGN.md 2.11, 1.10)
    const tabs = el('div', 'wrow', ch); tabs.style.gap = '4px';
    for (const [k, name] of [['states', STATES_TAB], ['skills', PRACTICE_TAB]] as const) {
      const b = el('button', 'btn chip' + (this.side === k ? ' on' : ''), tabs, name);
      b.onclick = () => { this.side = this.side === k ? 'attr' : k; this.g.audio.play('click', 0.4); this.build(); };
    }
    this.statsEl = el('div', '', ch); this.statsEl.style.minWidth = '190px';
    this.sideSig = '';
    if (this.side !== 'attr') this.drawSide();

    // middle
    const mid = el('div', 'wcol', top);
    if (this.mode === 'inv' || this.mode === 'station') {
      el('div', 'ttl', mid, this.mode === 'station' ? STATION_NAMES[this.station] : tx('win:crafting'));
      const row = el('div', 'wrow', mid), grid = el('div', 'grid', row);
      grid.style.gridTemplateColumns = `repeat(${this.gridW}, 44px)`;
      for (let i = 0; i < this.gridW * this.gridW; i++) this.slot(grid, inv.craft, i, 'craft');
      el('div', 'arrow', row);
      this.outView = this.slot(row, this.outArr, 0, 'out'); this.outView.root.style.alignSelf = 'center';
      const hd = el('div', 'wrow', mid); hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
      el('div', 'ttl', hd, tx('win:book'));
      const sr = el('input', 'search', hd); sr.type = 'text'; sr.placeholder = tx('win:search'); sr.spellcheck = false; sr.value = this.bookQuery;
      // the game's key handler listens on window: keep typed letters (E, G, digits) from reaching it
      sr.onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') sr.blur(); };
      sr.oninput = () => { this.bookQuery = sr.value.trim().toLowerCase(); this.updateBook(); };
      this.search = sr;
      const gb = el('button', 'btn sm', hd, tx('win:guide')); gb.onclick = () => this.show('guide');
      const kb = el('button', 'btn sm', hd, CODEX_NAMES.codex); kb.onclick = () => this.show('codex');
      const tabs = this.bookTabs();
      if (!tabs.includes(this.bookTab)) this.bookTab = this.station;
      if (tabs.length > 1) {
        const tr = el('div', 'chips', mid);
        for (const t of tabs) { const b = el('button', 'btn chip' + (t === this.bookTab ? ' on' : ''), tr, t === 'hand' ? 'Hand' : STATION_NAMES[t]); b.dataset.tab = t; b.dataset.tip = t === this.station ? tx('win:book.here') : tx('win:book.browse', { station: STATION_NAMES[t] }); }
        tr.onmousedown = (e) => {
          e.stopPropagation();
          const b = (e.target as HTMLElement).closest('[data-tab]') as HTMLElement | null;
          if (!b || b.dataset.tab === this.bookTab) return;
          this.bookTab = b.dataset.tab!; for (const c of tr.children) c.classList.toggle('on', c === b);
          this.g.audio.play('click', 0.4); this.makeBook(); this.updateBook();
        };
      }
      const cr = el('div', 'chips', mid);
      this.makeChip = el('button', 'btn chip', cr, tx('win:can_make')); this.makeChip.dataset.c = '-1';
      this.bookChips = BOOK_CATS.map((c, i) => { const b = el('button', 'btn chip', cr, tx(c)); b.dataset.c = String(i); return b; });
      cr.onmousedown = (e) => {
        e.stopPropagation();
        const b = (e.target as HTMLElement).closest('[data-c]') as HTMLElement | null;
        if (!b) return;
        const c = +b.dataset.c!;
        if (c < 0) this.bookCan[this.bookTab] = !this.bookCan[this.bookTab]; else this.bookCat[this.bookTab] = c;
        this.g.audio.play('click', 0.4); this.updateBook();
      };
      this.book = el('div', '#book', mid);
      this.book.onmousedown = (e) => {
        e.stopPropagation(); e.preventDefault(); this.search?.blur();
        const b = (e.target as HTMLElement).closest('[data-r]') as HTMLElement | null;
        if (b) this.bookClick(this.bookRecipes[+b.dataset.r!], e);
      };
      this.bookEmpty = el('div', 'cap', mid, tx('win:none_match'));
      el('div', 'cap', mid, tx('win:book.keys')).style.textAlign = 'left';
      this.makeBook();
    } else if (this.mode === 'chest') {
      const hd = el('div', 'wrow', mid); hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
      el('div', 'ttl', hd, tx('win:chest'));
      const bs = el('div', 'wrow', hd); bs.style.gap = '4px';
      this.button(bs, tx('win:take_all'), tx('win:chest.take_tip'), { o: 'takeAll' });
      this.button(bs, tx('win:stash'), tx('win:chest.stack_tip'), { o: 'stash' });
      this.button(bs, tx('win:sort'), tx('win:chest.sort_tip'), { o: 'sort', w: 1 });
      const grid = el('div', 'grid', mid); grid.style.gridTemplateColumns = 'repeat(9, 44px)';
      for (let i = 0; i < 27; i++) this.slot(grid, this.chest!, i, 'chest');
    } else if (this.mode === 'forge') {
      const f = this.forge!;
      el('div', 'ttl', mid, BLOCKS[g.world.getBlock(f.x, f.y, f.z)]?.name ?? tx('win:forge'));
      const row = el('div', 'wrow', mid);
      const c1 = el('div', 'wcol', row);
      this.slot(c1, f.data.s, 0, 'fin', tx('win:slot.ore'));
      const flame = el('div', 'prog', c1); this.forgeEls.push(el('i', '', flame)); flame.style.height = '6px'; flame.dataset.tip = tx('win:forge.heat');
      this.slot(c1, f.data.s, 1, 'ffuel', tx('win:slot.fuel'));
      const pc = el('div', 'wcol', row); pc.style.cssText = 'align-self:center;gap:2px'; const pr = el('div', 'prog', pc); this.forgeEls.push(el('i', '', pr)); el('div', 'cap', pc, tx('win:smelting'));
      const o = this.slot(row, f.data.s, 2, 'fout'); o.root.style.alignSelf = 'center';
      const lv = f.data.level as number;
      const list = el('div', '', mid); list.style.cssText = 'font-size:11px;color:#9aa0b2;max-width:260px;line-height:1.5';
      list.textContent = tx('win:forge.smelts', { list: SMELTS.filter((s) => s.forge <= lv).map((s) => item(s.out).name).filter((v, i, a) => a.indexOf(v) === i).join(', ') });
    } else if (this.mode === 'bench') {
      // docs/rpg/DESIGN.md 3.9: the piece, the bars, the fuel and the quench, then the bench's own drawing
      el('div', 'ttl', mid, tx('rework.ui:title'));
      const row = el('div', 'wrow', mid);
      const lbl = [tx('rework.ui:slot_piece'), tx('rework.ui:slot_bars'), tx('win:slot.fuel'), tx('rework.ui:slot_quench')];
      for (let i = 0; i < 4; i++) { const v = this.slot(row, this.bench!.s, i, 'bench', lbl[i]); if (i === 0) this.benchPiece = v; }
      this.benchEl = el('div', '', mid); this.benchSig = '';
      this.drawBench();
    } else if (this.mode === 'shop') {
      const n = this.shop!;
      el('div', 'ttl', mid, n.name);
      this.shopRpg(el('div', 'wcol', mid), n.key);
      this.sayEl = el('div', '', mid); this.sayEl.style.cssText = 'font-size:12px;color:#c4c9d8;max-width:300px;font-style:italic';
      this.say(npcLine(g, n, this.said)); this.said = undefined;
      this.shopHead = el('div', 'shophead', mid);
      this.shopEl = el('div', 'scroll', mid); this.shopEl.style.width = '300px';
      const hint = el('div', '', mid, tx('win:shop.hint')); hint.style.cssText = 'font-size:11px;color:#9aa0b2;max-width:300px;line-height:1.4';
    } else {
      const hd = el('div', 'wrow', mid); hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
      el('div', 'ttl', hd, tx('win:guide'));
      const kb = el('button', 'btn sm', hd, CODEX_NAMES.codex); kb.onclick = () => this.show('codex');
      const jt = el('div', 'wrow', mid); jt.style.gap = '4px';
      for (const [k, name] of [['tasks', tx('win:guide')], ['standing', STANDING_TAB]] as const) {
        const b = el('button', 'btn chip' + (this.jTab === k ? ' on' : ''), jt, name);
        b.onclick = () => { if (this.jTab === k) return; this.jTab = k; for (const c of jt.children) c.classList.toggle('on', c === b); this.g.audio.play('click', 0.4); this.pageSig = ''; this.drawPage(); };
      }
      this.pageEl = el('div', '', mid); this.pageEl.style.width = '360px';
      this.drawPage();
      const back = el('button', 'btn sm', mid, this.backLabel()); back.onclick = () => this.leaveGuide();
    }

    const ih = el('div', 'wrow', panel); ih.style.cssText = 'align-items:center;gap:8px';
    el('div', 'ttl', ih, tx('win:inventory'));
    this.button(ih, tx('win:sort'), tx('win:pack.sort_tip'), { o: 'sort', w: 0 });
    this.coinEl = el('div', 'coins', ih);
    const main = el('div', 'grid', panel); main.style.gridTemplateColumns = 'repeat(9, 44px)';
    for (let i = 9; i < 36; i++) this.slot(main, inv.slots, i, 'inv');
    const hot = el('div', 'grid', panel); hot.style.gridTemplateColumns = 'repeat(9, 44px)'; hot.style.marginTop = '4px';
    for (let i = 0; i < 9; i++) this.slot(hot, inv.slots, i, 'inv');
    const kh = el('div', 'cap', panel, tx('win:pack.keys')); kh.style.cssText = 'text-align:left;max-width:none';
  }

  private backLabel(): string {
    const b = this.back;
    return !b ? tx('win:back_crafting') : b.mode === 'station' ? tx('win:back_to', { window: STATION_NAMES[b.o.station!] }) : b.mode === 'inv' ? tx('win:back_crafting') : tx('menu:back');
  }
  /** Known: a page of its own, with no slots on it. */
  private buildCodex(): void {
    const panel = el('div', 'panel wcol', this.root), hd = el('div', 'wrow', panel);
    hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
    el('div', 'ttl', hd, CODEX_NAMES.codex);
    const bs = el('div', 'wrow', hd); bs.style.gap = '4px';
    const gb = el('button', 'btn sm', bs, tx('win:guide')); gb.onclick = () => this.show('guide');
    const back = el('button', 'btn sm', bs, this.backLabel()); back.onclick = () => this.leaveGuide();
    this.pageEl = el('div', '', panel);
    this.drawPage();
  }
  /** Draw the page from its model again; nothing is drawn while the flags and the task stand as they were. */
  private drawPage(): void {
    const g = this.g, e = this.pageEl;
    if (!e) return;
    const r = g.rpg.rev, sig = g.flags.size + '|' + g.quest + '|' + (this.mode === 'codex' ? this.cxSel : this.jTab + '|' + this.taskSel + '|' + r.standing + '|' + r.asks + '|' + r.held + '|' + g.inv.rev);
    if (sig === this.pageSig) return;
    this.pageSig = sig; e.innerHTML = '';
    const pick = (k: string): void => { g.audio.play('click', 0.4); if (this.mode === 'codex') this.cxSel = k; else this.taskSel = k; this.drawPage(); };
    if (this.mode === 'codex') drawCodex(e, codexModel(g.flags), this.cxSel, pick);
    else if (this.jTab === 'standing') drawStanding(e, journalModel(g.quest, g.flags, g.rpg, g.inv).standing);
    else drawJournal(e, journalModel(g.quest, g.flags, g.rpg, g.inv), this.taskSel, pick);
  }

  // ---- refresh ----
  /** Called every frame while open; cheap unless something changed. */
  refresh(): void {
    const g = this.g, inv = g.inv;
    if (this.pageEl) this.drawPage();
    if (this.mode === 'codex') return;
    if (this.benchEl) this.drawBench();
    if (this.forge) {
      const d = this.forge.data;
      this.forgeEls[0].style.width = (d.burnMax > 0 ? (d.burn / d.burnMax) * 100 : 0) + '%';
      this.forgeEls[1].style.width = (d.need > 0 ? (d.prog / d.need) * 100 : 0) + '%';
    }
    if (this.coinEl && inv.coins !== this.coinShown) { this.coinShown = inv.coins; this.coinEl.textContent = tx('hud:coins', { n: inv.coins }); }
    // a crew member's ranks reach the Practice tab with no change to the pack
    if (this.statsEl && this.side === 'skills') this.drawSide();
    const fr = this.forge ? this.forge.data.rev : 0;
    if (inv.rev + fr * 1e6 === this.rev) return;
    this.rev = inv.rev + fr * 1e6;
    g.stats.sync(inv);
    if (this.outView) {
      const grid = this.gridW === 2 ? inv.craft.slice(0, 4) : inv.craft;
      this.recipe = matchRecipe(grid, this.gridW, this.station);
      this.outArr[0] = this.recipe ? { k: this.recipe.out, n: this.recipe.n } : null;
    }
    for (const v of this.views) {
      const s = v.arr[v.i], sig = s ? s.k + ':' + s.n + ':' + (s.m ?? '') : '';
      if (sig === v.sig) continue;
      v.sig = sig;
      g.icons.apply(v.ic, s ? s.k : null);
      v.n.textContent = s && s.n > 1 ? String(s.n) : '';
      const r = s ? itemRarity(s) : 0;
      v.root.className = 'slot' + (v.arr === inv.slots && v.i === inv.sel ? ' sel' : '') + (r > 0 ? ' r' + r : '') + (v === this.benchPiece && v.root.classList.contains('working') ? ' working' : '');
      const lbl = v.root.querySelector('.lbl') as HTMLElement | null;
      if (lbl) lbl.style.display = s ? 'none' : '';
    }
    const c = inv.cursor;
    // equipment and forge slots that would take the carried item light up
    for (const v of this.views) if (v.kind === 'armor' || v.kind === 'acc' || v.kind === 'fin' || v.kind === 'ffuel' || v.kind === 'bench') v.root.classList.toggle('ok', !!c && this.accepts(v, c));
    if (c) { this.cursor.style.display = 'block'; g.icons.apply(this.cursor, c.k, Math.round(32 * uiScale())); this.cursorN.textContent = c.n > 1 ? String(c.n) : ''; }
    else this.cursor.style.display = 'none';
    if (this.book) this.updateBook();
    if (this.statsEl) this.drawSide();
    if (this.shopEl) this.buildShop();
    if (this.hover) { const s = this.hover.arr[this.hover.i]; if (s && !c) this.showTip(this.itemTip(s, 'slot', this.hover)); else this.hideTip(); }
    else if (this.hoverR) this.showTip(this.recipeTip(this.hoverR));
  }
  /** Stations whose book can be browsed from here: the one in use, plus any the player has built. */
  private bookTabs(): string[] {
    const out = [this.station];
    for (const st in STATION_NAMES) if (st !== 'hand' && st !== this.station && this.g.flags.has('craft:' + (BLOCKS.find((b) => b.use === st)?.key ?? st))) out.push(st);
    return out;
  }
  /** Build the book's slots for the current tab: station recipes in table order, hand recipes last. */
  private makeBook(): void {
    const g = this.g, book = this.book!, here = this.bookTab === this.station;
    const list = here ? recipesFor(this.station, this.gridW) : RECIPES.filter((r) => r.station === this.bookTab);
    if (here && this.station !== 'hand') list.sort((a, b) => (a.station === 'hand' ? 1 : 0) - (b.station === 'hand' ? 1 : 0));
    this.bookRecipes = list; this.bookEls = []; this.bookCats = []; this.bookNames = [];
    book.innerHTML = ''; book.scrollTop = 0; book.classList.toggle('ro', !here);
    const used = new Array(BOOK_CATS.length).fill(false); used[0] = true;
    list.forEach((r, i) => {
      const s = el('div', 'slot', book); s.dataset.r = String(i);
      g.icons.apply(el('div', 'ic', s), r.out);
      if (r.n > 1) el('div', 'n', s, String(r.n));
      const c = bookCat(r.out); used[c] = true;
      this.bookEls.push(s); this.bookCats.push(c); this.bookNames.push(item(r.out).name.toLowerCase());
    });
    this.bookChips.forEach((b, i) => b.classList.toggle('hidden', !used[i]));
    if (!used[this.bookCat[this.bookTab] ?? 0]) this.bookCat[this.bookTab] = 0;
  }
  /** Affordability rings and filters, without touching the order. */
  private updateBook(): void {
    if (!this.book) return;
    const inv = this.g.inv, grid = this.gridW === 2 ? inv.craft.slice(0, 4) : inv.craft, here = this.bookTab === this.station;
    const cat = this.bookCat[this.bookTab] ?? 0, can = !!this.bookCan[this.bookTab], q = this.bookQuery;
    let shown = 0;
    for (let i = 0; i < this.bookEls.length; i++) {
      const e = this.bookEls[i], ok = canAfford(inv, this.bookRecipes[i], here ? grid : EMPTY_GRID);
      e.classList.toggle('no', !ok); e.classList.toggle('can', ok);
      const vis = (cat === 0 || this.bookCats[i] === cat) && (!can || ok) && (!q || this.bookNames[i].includes(q));
      e.classList.toggle('hidden', !vis); if (vis) shown++;
    }
    this.bookChips.forEach((b, i) => b.classList.toggle('on', i === cat));
    this.makeChip!.classList.toggle('on', can);
    this.bookEmpty!.classList.toggle('hidden', shown > 0);
  }
  private bookClick(r: Recipe, e: MouseEvent): void {
    const g = this.g, i = RECIPES.indexOf(r);
    if (this.bookTab !== this.station) { g.toast(tx('toast:made_at', { station: STATION_NAMES[r.station] }), REFUSED); g.audio.play('error', 0.5); return; }
    if (e.button === 2 || e.shiftKey) {
      // lay the recipe out and craft it straight into the pack: once, or as often as the pack allows
      const max = e.shiftKey ? 64 : 1, q = this.op({ o: 'book', r: i, max });
      if (q.ok && q.n) { g.audio.play('craft'); if (max > 1) g.toast(tx('toast:made_n', { n: q.n, item: item(r.out).name }), RARITY[item(r.out).rarity].color); }
      else g.audio.play('error', 0.5);
      if (q.msg) g.toast(q.msg, REFUSED);
      return;
    }
    const q = this.op({ o: 'lay', r: i });
    if (q.ok && q.snd === 'click') g.audio.play('click'); else g.audio.play('error', q.ok ? 0.6 : 0.5);
  }
  /** A small button that sends one op on mousedown without letting the root handler drop the cursor stack. */
  private button(parent: HTMLElement, label: string, tip: string, op: InvOp): HTMLElement {
    const b = el('button', 'btn sm', parent, label); b.dataset.tip = tip;
    b.onmousedown = (e) => {
      e.stopPropagation(); if (e.button !== 0) return;
      const g = this.g, r = this.op(op);
      if (r.msg) g.toast(r.msg, REFUSED);
      if (r.ok) g.audio.play('click', 0.5); else g.audio.play('error', 0.4);
    };
    return b;
  }
  /** The column under the tabs: the attributes, the States tab or the Practice tab, whichever is open. */
  private drawSide(): void {
    const g = this.g, e = this.statsEl!;
    if (this.side === 'attr') { this.buildStats(); return; }
    if (this.side === 'states') { drawStates(e, statesModel({ buffs: g.stats.buffs, rpg: g.rpg })); return; }
    const so = g.hud.social, seat = this.skillSeat ?? so.slot, roster = so.list();
    // drawn again when the pack's revision, a crew member's ranks or the seat shown changes (1.10)
    const sig = `${g.inv.rev}|${seat}|${roster.map((q) => `${q.slot}:${q.name}:${q.sk}`).join(',')}`;
    if (sig === this.sideSig) return;
    this.sideSig = sig;
    drawSkills(e, skillsModel(g.inv, g.stats, roster, seat, so.slot), (op) => { this.op(op); }, (s) => { this.skillSeat = s; this.drawSide(); });
  }
  private buildStats(): void {
    const g = this.g, st = g.stats, d = st.d, e = this.statsEl!;
    const pct = (v: number): string => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
    let h = `<div class="ttl" style="margin-top:6px">${esc(tx('win:stats.level', { n: st.level, xp: st.xp, need: st.xpNeeded() }))}</div>`;
    h += `<div class="stat"><span>${esc(tx('win:stats.defense'))}</span><b>${Math.round(d.def * 10) / 10}</b></div>`;
    for (const s of ['melee', 'ranged', 'magic', 'summon'] as const) h += `<div class="stat"><span>${STYLE_INFO[s].label}</span><b>${pct(d[s] + d.dmg)}</b></div>`;
    h += `<div class="stat"><span>${esc(tx('win:stats.critical'))}</span><b>${Math.round(d.crit * 100)}%</b></div><div class="stat"><span>${esc(tx('win:stats.speed'))}</span><b>${pct(d.speed)}</b></div><div class="stat"><span>${esc(tx('win:stats.minions'))}</span><b>${d.minions}</b></div>`;
    h += `<div class="ttl" style="margin-top:6px">${esc(joined(tx('win:stats.attributes'), st.points > 0 && tx('win:stats.to_spend', { n: st.points })))}</div>`;
    for (const a of Object.keys(STAT_NAMES) as Attr[]) h += `<div class="stat" data-tip="${esc(ATTR_DESC[a])}"><span>${STAT_NAMES[a]}</span><b>${st.attr[a]} ${st.points > 0 ? `<button class="btn sm gold" data-a="${a}">+</button>` : ''}</b></div>`;
    if (st.sets.length) h += `<div class="stat" style="margin-top:4px"><span style="color:#8fd0ff">${st.sets.map((s) => setBonus(s)!.text).join('; ')}</span></div>`;
    e.innerHTML = h;
    e.querySelectorAll('button[data-a]').forEach((b) => ((b as HTMLElement).onmousedown = (ev) => { ev.stopPropagation(); if (this.op({ o: 'spend', a: (b as HTMLElement).dataset.a as Attr }).ok) g.audio.play('click'); }));
  }
  private buildShop(): void {
    const g = this.g, inv = g.inv, e = this.shopEl!, n = this.shop!, top = e.scrollTop, stock = goods(n, g.flags);
    let hd = esc(tx('win:shop.coins', { n: '\u0000' })).replace('\u0000', `<b>${inv.coins}</b>`);
    const tok = stock.find((x) => x[2] !== 'coins')?.[2];
    if (tok) hd += ', ' + esc(tx('win:shop.tokens', { item: item(tok).name, n: '\u0000' })).replace('\u0000', `<b>${inv.count(tok)}</b>`);
    this.shopHead!.innerHTML = hd;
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
        row(x.it.k, x.it.n > 1 ? tx('tip:stack', { item: itemName(x.it), n: x.it.n }) : itemName(x.it), tx('win:shop.price_coins', { n: x.price }), inv.coins, x.price, '', () => this.trade({ o: 'buyBack', id: x.id }));
      }
      el('div', 'ttl', e, tx('win:for_sale')).style.marginTop = '6px';
    }
    for (const [k, price, cur] of stock) {
      const have = cur === 'coins' ? inv.coins : inv.count(cur);
      row(k, item(k).name, tx(cur === 'coins' ? 'win:shop.price_coins' : 'win:shop.price_tokens', { n: price }), have, price, '', (ev) => this.trade({ o: 'buy', k, bulk: ev.shiftKey }));
    }
    e.scrollTop = top;
  }
  private trade(op: InvOp): void {
    const g = this.g, r = this.op(op);
    if (r.msg) g.toast(r.msg, REFUSED);
    if (r.ok) g.audio.play('coin'); else if (r.snd) g.audio.play('error', 0.5);
    const short = r.msg === tx('toast:not_enough_coins') || r.msg === tx('toast:not_enough', { thing: item('ash_token').name });
    if (this.shop && op.o === 'buy' && (r.ok || short)) this.sayOne(folkTradeLine(this.shop.key, r.ok ? 'bought' : 'short'));
  }
  private say(line: string): void { if (this.sayEl) this.sayEl.textContent = line ? '"' + line + '"' : ''; }
  private sayOne(id: string): void { if (hasText(id)) { const l = txLines(id); this.say(l[(Math.random() * l.length) | 0]); } }
  /** Rare and boss-summoning items ask for a second shift-click before they are sold. */
  private confirmSale(v: View, s: Item): boolean {
    const g = this.g, d = item(s.k);
    const precious = itemRarity(s) >= 4 || !!d.use?.startsWith('summon') || d.use === 'recall';
    if (precious && !(this.sellConfirm && this.sellConfirm.v === v && performance.now() - this.sellConfirm.t < 2500)) {
      this.sellConfirm = { v, t: performance.now() }; g.toast(tx('toast:sell_again', { item: itemName(s) }), '#ffd9a0'); g.audio.play('click', 0.4); return false;
    }
    this.sellConfirm = null;
    return true;
  }

  // ---- interaction ----
  /** Level of the open forge; 99 without one, so anything that smelts at all is accepted. */
  private forgeLevel(): number { return this.forge ? (this.forge.data.level as number) : 99; }
  private accepts(v: View, it: Item): boolean { return accepts(v.kind, v.i, it, this.g.inv.acc, this.forgeLevel()); }
  /** Put the cursor stack (or one item of it) into a view. Returns false when nothing changed. */
  private place(v: View, one: boolean): boolean {
    if (v.kind === 'out') return false;
    const r = this.op({ o: 'place', v: this.ref(v), one });
    if (r.ok && r.snd) this.g.audio.play(r.snd, 0.6);
    return r.ok;
  }
  private down(v: View, e: MouseEvent): void {
    const g = this.g, inv = g.inv, right = e.button === 2;
    if (v.kind === 'out') { this.feedback(this.op({ o: 'out', all: e.shiftKey }), 'craft', 1, 0.5); return; }
    const s = v.arr[v.i];
    if (e.shiftKey && s) { this.quickMove(v, s); return; }
    // second click of a double-click on the slot just emptied: gather matching items into the cursor
    const dbl = !right && this.lastV === v && performance.now() - this.lastT < 320;
    this.lastV = v; this.lastT = performance.now();
    if (dbl && inv.cursor && !s && this.op({ o: 'gather' }).ok) { this.lastV = null; g.audio.play('click', 0.5); return; }
    const carrying = !!inv.cursor, r = this.op({ o: 'click', v: this.ref(v), r: right, e: s ? s.k : '' });
    if (!carrying) { if (r.ok) { this.dragFrom = v; g.audio.play('click', 0.5); } }
    else if (r.ok) { if (r.snd) g.audio.play(r.snd, 0.6); g.audio.play('click', 0.5); if (right) this.dragSet = new Set([v]); }
    else this.feedback(r, '', 0, 0.4);
  }
  /** The refusal toast, then the sound: `good` when the op went through, else the error sound if the op asks for one. */
  private feedback(r: OpResult, good: string, vol: number, bad: number): void {
    const g = this.g;
    if (r.msg) g.toast(r.msg, REFUSED);
    if (r.ok) g.audio.play(good, vol); else if (r.snd) g.audio.play('error', bad);
  }
  /** Keys while a window is open: 1-9 swap the hovered slot with that hotbar slot, Q drops from it. */
  key(code: string, e: KeyboardEvent): boolean {
    if (code.length === 6 && code.startsWith('Digit') && code !== 'Digit0') { this.hotkey(code.charCodeAt(5) - 49); return true; }
    if (code === 'KeyQ') { this.dropHover(e.ctrlKey || e.metaKey); return true; }
    return false;
  }
  private hotkey(i: number): void {
    const g = this.g, v = this.hover;
    if (!v || v.kind === 'out') return;
    const s = v.arr[v.i], r = this.op({ o: 'hotkey', v: this.ref(v), i, e: s ? s.k : '' });
    if (r.ok) g.audio.play(r.snd ?? 'click', 0.5); else this.feedback(r, '', 0, 0.4);
  }
  private dropHover(all: boolean): void {
    const g = this.g, v = this.hover;
    if (g.inv.cursor) { this.op({ o: 'dropCur' }); g.audio.play('click', 0.4); return; }
    if (!v || v.kind === 'out') return;
    const s = v.arr[v.i];
    if (s && this.op({ o: 'dropSlot', v: this.ref(v), all, e: s.k }).ok) g.audio.play('click', 0.4);
  }
  /** Shift-click: sell to an open shop, load an open chest or forge, equip, or move between hotbar and backpack. */
  private quickMove(v: View, s: Item): void {
    const g = this.g;
    if (this.shop && v.kind === 'inv' && !this.confirmSale(v, s)) return;
    const r = this.op({ o: 'quick', v: this.ref(v), e: s.k });
    if (!r.ok) { this.feedback(r, '', 0, 0.4); return; }
    if (r.snd === 'coin') g.audio.play('coin'); else if (r.snd) g.audio.play(r.snd, 0.6);
    if (r.msg) g.toast(r.msg, '#f2c14e');
    g.audio.play('click', 0.5);
    if (this.shop && v.kind === 'inv') this.sayOne(folkTradeLine(this.shop.key, 'sold'));
  }

  // ---- tooltips ----
  private showTip(html: string): void { this.tip.innerHTML = html; this.tip.style.display = 'block'; this.moveTip(); }
  private hideTip(): void { this.tip.style.display = 'none'; }
  private moveTip(): void {
    if (this.tip.style.display === 'none') return;
    const w = this.tip.offsetWidth, h = this.tip.offsetHeight;
    let x = this.mx + 18, y = this.my + 14;
    if (x + w > window.innerWidth - 6) x = this.mx - w - 12;
    if (y + h > window.innerHeight - 6) y = window.innerHeight - h - 6;
    this.tip.style.transform = `translate(${Math.max(4, x)}px, ${Math.max(4, y)}px)`;
  }
  /** The held weapon's modifier is already folded into the player's totals; take it out to judge another weapon. */
  private heldMod(key: string): number {
    const h = this.g.inv.held();
    if (!h || !h.m || !item(h.k).weapon) return 0;
    return (MOD_BY_KEY.get(h.m)?.stats as Record<string, number> | undefined)?.[key] ?? 0;
  }
  /** [damage per hit, damage per second] for a weapon stack as if it were held. */
  private weaponNums(s: Item): [number, number] {
    const wpn = item(s.k).weapon!, d = this.g.stats.d as Record<string, number>, ms = (s.m ? MOD_BY_KEY.get(s.m)?.stats : undefined) as Record<string, number> | undefined;
    const mult = 1 + d[wpn.style] + d.dmg - this.heldMod(wpn.style) - this.heldMod('dmg') + (ms?.[wpn.style] ?? 0) + (ms?.dmg ?? 0);
    const rate = wpn.rate * (1 + d.atkSpeed - this.heldMod('atkSpeed') + (ms?.atkSpeed ?? 0));
    return [Math.round(wpn.dmg * mult), Math.round(wpn.dmg * mult * rate)];
  }
  /** Stat differences between a candidate and what is worn or held, as tooltip lines. */
  private compare(s: Item, v: View | undefined): string {
    const inv = this.g.inv, d = item(s.k);
    let other: Slot = null, h = '';
    if (d.armor && v?.kind !== 'armor') {
      other = inv.armor[d.armor.slot];
      if (!other) return `<div class="ty" style="margin-top:4px">${esc(tx('tip:slot_empty', { slot: tx(ARMOUR_SLOTS[d.armor.slot]) }))}</div>`;
      const set = d.armor.set, os = item(other.k).armor?.set;
      let worn = 0; for (const a of inv.armor) if (a && item(a.k).armor?.set === set) worn++;
      const after = worn - (os === set ? 1 : 0) + 1;
      if (worn < 3 && after >= 3) h += `<div class="st">${esc(tx('tip:set_completes', { bonus: setBonus(set)?.text ?? '' }))}</div>`;
      if (os && os !== set && this.g.stats.sets.includes(os)) h += `<div class="bd">${esc(tx('tip:set_breaks', { bonus: setBonus(os)?.text ?? '' }))}</div>`;
    } else if (d.weapon && !d.weapon.minion && !d.tool) {
      const held = inv.held();
      if (held && held !== s && v?.arr[v.i] !== held && item(held.k).weapon?.style === d.weapon.style) {
        other = held;
        const a = this.weaponNums(s), b = this.weaponNums(held), dd = a[0] - b[0], dp = a[1] - b[1];
        if (dd) h += `<div class="${dd > 0 ? 'gd' : 'bd'}">${esc(tx('tip:cmp_damage', { n: (dd > 0 ? '+' : '') + dd }))}</div>`;
        if (dp) h += `<div class="${dp > 0 ? 'gd' : 'bd'}">${esc(tx('tip:cmp_dps', { n: (dp > 0 ? '+' : '') + dp }))}</div>`;
      }
    } else if (d.acc && v?.kind !== 'acc') {
      for (const a of inv.acc) if (a && a.k === s.k) return `<div class="bd" style="margin-top:4px">${esc(tx('tip:worn'))}</div>`;
      return '';
    }
    if (!other) return h;
    gearStats(s, SA); gearStats(other, SB);
    for (const k in STAT_TEXT) {
      const x = (SA[k] ?? 0) - (SB[k] ?? 0);
      if (Math.abs(x) < 1e-6) continue;
      const t = STAT_TEXT[k], txt = t[1] ? `${x > 0 ? '+' : ''}${Math.round(x * 100)}%` : `${x > 0 ? '+' : ''}${Math.round(x * 10) / 10}`;
      h += `<div class="${x > 0 ? 'gd' : 'bd'}">${txt} ${esc(tx(t[0]))}</div>`;
    }
    return `<div class="ty" style="margin:4px 0 0">${esc(tx('tip:compared', { name: itemName(other) }))}</div>` + (h || `<div class="ln">${esc(tx('tip:no_difference'))}</div>`);
  }
  /** What shift-click and right-click do on this slot right now. */
  private clickHint(s: Item, v: View): string {
    const d = item(s.k);
    let sh = '';
    if (v.kind === 'inv') {
      if (this.shop) sh = tx('tip:sell_stack', { n: sellPrice(s.k, this.g.flags) * s.n });
      else if (this.chest) sh = tx('tip:to_chest');
      else if (this.forge) sh = smeltable(s.k, this.forgeLevel()) || d.fuel ? tx('tip:to_forge') : '';
      else if (d.armor || d.acc) sh = tx('tip:equip');
      else sh = v.i < 9 ? tx('tip:to_pack') : tx('tip:to_hotbar');
    } else if (v.kind !== 'out') sh = tx('tip:take');
    const line = joined(sh, s.n > 1 && v.kind !== 'fout' && v.kind !== 'out' && tx('tip:take_half'));
    return line ? `<div class="hint">${esc(line)}</div>` : '';
  }
  itemTip(s: Item, ctx: 'slot' | 'buy' | 'recipe' = 'slot', v?: View): string {
    const g = this.g;
    let after = '';
    if (this.shop && ctx === 'slot' && v?.kind === 'inv') after += `<div class="ty" style="margin-top:4px">${esc(tx('tip:sells_for', { n: sellPrice(s.k, this.g.flags) }) + (s.n > 1 ? ' ' + tx('tip:sells_each', { total: sellPrice(s.k, this.g.flags) * s.n }) : ''))}</div>`;
    if (ctx === 'slot' && v) after += this.clickHint(s, v);
    return drawTip(tipModel(s, ctx, { armor: g.inv.armor, weaponNums: item(s.k).weapon ? this.weaponNums(s) : [0, 0], compare: this.compare(s, v), after }));
  }
  /** The bench window under its four slots (docs/rpg/DESIGN.md 3.9), drawn again only when what it shows changed. */
  private drawBench(): void {
    const bx = this.bench, root = this.benchEl;
    if (!bx || !root) return;
    const working = this.channel.sync?.waiting('work') ?? false;
    const sig = `${bx.u}|${bx.tier}|${working}|` + bx.s.map((s) => (s ? `${s.k}:${s.n}:${s.m ?? ''}` : '')).join('|');
    if (sig === this.benchSig) return;
    this.benchSig = sig;
    this.benchPiece?.root.classList.toggle('working', working);
    root.innerHTML = '';
    const name = BLOCKS[this.g.world.getBlock(bx.x, bx.y, bx.z)]?.name ?? '';
    drawRework(root, reworkModel(bx, this.g.inv, name, working), (op) => { this.op(op); });
  }
  /** What a shop shows of step 5 (docs/rpg/DESIGN.md 5.9, 6.10, 11.9): the townsperson's ask and the give button, a fire's
   *  three buttons, and the sit list, each from `shopModel` and only where its part has filled it. */
  private shopRpg(root: HTMLElement, npc: string): void {
    const g = this.g, held = g.inv.held(), m = shopModel(g.rpg, g.inv, g.flags, npc, npc === 'fire' ? fireAt(g.clock, g.player.x, g.player.z, held ? held.k : null, g.feeder, g.ents.mobs) : undefined,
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
      if (m.give && i >= 0) { const b = el('button', 'btn sm', box, GIVE()); b.onclick = () => { this.op({ o: 'give', a: i }); }; }
    }
    if (m.fire) {
      const f = m.fire;
      if (f.fuel) { const b = el('button', 'btn sm', root, f.labels.fuel); b.onclick = () => { this.op({ o: 'give', a: 8 }); }; }
      if (f.night) { const b = el('button', 'btn sm', root, f.labels.night); b.onclick = () => { this.op({ o: 'give', a: 9 }); }; }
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
  private recipeTip(r: Recipe): string {
    const g = this.g, d = item(r.out);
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
    return h + this.itemTip({ k: r.out, n: 1 }, 'recipe').replace(/^<div class="nm".*?<\/div><div class="ty">.*?<\/div>/, '<div style="height:4px"></div>');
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
