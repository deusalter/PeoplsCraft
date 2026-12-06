// uilint: pending integrator
// The old web window's shell (docs/ui/WIRING.md 4.1): the DOM #win, its slots, the cursor stack, the tooltip, the pack
// grid and the equipment column every old window still shows. What a mode draws in the middle comes from
// web/containers.ts (lane A's) and web/books.ts (lane B's), which fill MIDS, PAGES and SIDES when they are imported; a
// lane deleting its file takes its modes with it. The integrator deletes this file with the last of them.
import './shell.css';
import { joined, tx } from '../../core/text';
import { Item, MOD_BY_KEY, STYLE_INFO, item, itemName, itemRarity, setBonus } from '../../data/items';
import type { NpcDef } from '../../data/npcs';
import type { Game } from '../../game';
import type { Slot } from '../../sim/inventory';
import type { InvOp, OpResult, SlotRef } from '../../sim/invops';
import { SlotKind, accepts, sellPrice, smeltable } from '../../sim/rules';
import { ATTR_DESC, Attr, STAT_NAMES } from '../../sim/stats';
import type { BlockEnt } from '../../sim/voxels';
import { uiScale } from '../menus';
import type { BenchBox } from '../models/rework';
import { STAT_TEXT, tipModel } from '../models/tip';
import type { TipModel, TipRow } from '../models/tip';
import { el } from './el';

// The tooltip as HTML from `tipModel` (docs/rpg/DESIGN.md 4.9), for the web windows still standing; the kit draws its
// own from the same model (src/ui/play/stack.ts). It goes with this shell.
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const rowsHtml = (rows: readonly TipRow[]): string => rows.map((r) => `<div class="${r.cls}"${r.style ? ` style="${r.style}"` : ''}>${esc(r.text)}</div>`).join('');
function drawTip(m: TipModel): string {
  const head = `<div class="nm" style="color:${m.color}">${esc(m.name)}</div><div class="ty">${esc(tx('tip:kind', { grade: m.grade, kind: m.kind }))}</div>` + rowsHtml(m.rows);
  // a named old thing is drawn in its own frame (4.9)
  return (m.note ? `<div class="oldfr">${head}</div>` : head) + m.compare + m.after;
}

export interface View { arr: Slot[]; i: number; kind: SlotKind; root: HTMLElement; ic: HTMLElement; n: HTMLElement; sig: string }
export type WinMode = 'inv' | 'station' | 'chest' | 'forge' | 'shop' | 'guide' | 'codex' | 'bench';
/** The Guide and Known are pages: they lie over the window they were opened from, which the host keeps open. */
export const page = (m: WinMode): boolean => m === 'guide' || m === 'codex';
export type WinOpts = { station?: string; chest?: Slot[]; forge?: BlockEnt; shop?: NpcDef; bench?: BenchBox; said?: string };
export type Side = 'attr' | 'states' | 'skills';

/** The middle of a window with the pack under it, by mode. */
export const MIDS: Partial<Record<WinMode, (w: Windows, mid: HTMLElement) => void>> = {};
/** A window that is a page of its own, with no slots on it. */
export const PAGES: Partial<Record<WinMode, (w: Windows) => void>> = {};
/** The pack's two tabs of step 5 beside the attributes (docs/rpg/DESIGN.md 2.11, 1.10), by the names names.json gives them. */
export const SIDES: Partial<Record<Exclude<Side, 'attr'>, { name: string; draw: (w: Windows, e: HTMLElement) => void }>> = {};

export const REFUSED = '#ff9a8a';
export const ARMOUR_SLOTS = ['win:slot.head', 'win:slot.body', 'win:slot.legs'];
const SA: Record<string, number> = {}, SB: Record<string, number> = {};
/** Sum an item's own stats and its modifier's into `out` (cleared first). */
function gearStats(it: Item, out: Record<string, number>): void {
  for (const k in out) out[k] = 0;
  const add = (st?: Record<string, number>): void => { if (st) for (const k in st) out[k] = (out[k] ?? 0) + st[k]; };
  add(item(it.k).stats as Record<string, number> | undefined); if (it.m) add(MOD_BY_KEY.get(it.m)?.stats as Record<string, number> | undefined);
}

export class Windows {
  open = false; mode: WinMode = 'inv';
  root: HTMLElement; private cursor: HTMLElement; private cursorN: HTMLElement; private tip: HTMLElement;
  views: View[] = []; station = 'hand'; gridW = 2;
  chest: Slot[] | null = null; forge: BlockEnt | null = null; shop: NpcDef | null = null; bench: BenchBox | null = null;
  /** What the pack's side panel shows: the attributes or one of SIDES. */
  side: Side = 'attr';
  /** The crew member whose practice the tab shows, null for the player's own. */
  skillSeat: number | null = null;
  /** What the Practice tab was last drawn from. */
  sideSig = '';
  /** The line said once for the crew the host sent with the shop now opening; said at its first build only. */
  said: string | undefined;
  /** The window's one text field, blurred by a press anywhere else. */
  search: HTMLInputElement | null = null;
  private statsEl: HTMLElement | null = null;
  private rev = -1; private dragFrom: View | null = null; private mx = 0; private my = 0; private hover: View | null = null;
  private coinEl: HTMLElement | null = null; private coinShown = -1;
  private sellConfirm: { v: View; t: number } | null = null;
  private lastV: View | null = null; private lastT = 0; private dragSet: Set<View> | null = null;
  /** What a mode hangs on the shell at build, cleared at the next: drawn every frame, before and after the slots are
   *  drawn again on a change, a tip for an element under the pointer, and what follows a sale. */
  each: (() => void)[] = []; pre: (() => void)[] = []; post: (() => void)[] = [];
  tipFor: ((t: HTMLElement) => string | null) | null = null; onSold: (() => void) | null = null;
  private hoverT: HTMLElement | null = null;
  /** Where ops go: the inventory channel (client/invclient.ts), set by the game before any window opens. */
  channel!: { send(op: InvOp): OpResult; readonly sync?: { waiting(o: InvOp['o']): boolean } };

  constructor(ui: HTMLElement, readonly g: Game) {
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
      const own = this.tipFor?.(t) ?? null;
      this.hoverT = own ? t : null;
      if (own) this.showTip(own); else if (!t.closest?.('[data-tip]')) this.hideTip();
      const dt = t.closest?.('[data-tip]') as HTMLElement | null;
      if (dt) this.showTip(dt.dataset.tip!);
      const sk = t.closest?.('[data-k]') as HTMLElement | null;
      if (sk) this.showTip(this.itemTip({ k: sk.dataset.k!, n: 1, m: sk.dataset.m }, 'buy') + (sk.dataset.need ? `<div class="bd" style="margin-top:4px">${esc(sk.dataset.need)}</div>` : ''));
    });
  }
  op(o: InvOp): OpResult { return this.channel.send(o); }
  private viewOf(t: EventTarget | null): View | null {
    const s = (t as HTMLElement)?.closest?.('[data-v]') as HTMLElement | null;
    return s ? this.views[+s.dataset.v!] : null;
  }

  // ---- open / close ----
  /** Where the window's own buttons lead: another window by the play host's registry, and back from a page. */
  go: (mode: WinMode) => void = () => {};
  leave: () => void = () => {};
  /** What the page's Back button says: where it leads. */
  backTo: () => string = () => tx('win:back_crafting');
  /** Draws a window. The play host has already taken the pointer lock off and sent what the window before it needed. */
  show(mode: WinMode, o: WinOpts = {}): void {
    this.open = true; this.mode = mode;
    this.station = mode === 'station' ? o.station! : 'hand'; this.gridW = mode === 'station' ? 3 : 2;
    this.chest = o.chest ?? null; this.forge = o.forge ?? null; this.shop = o.shop ?? null; this.bench = o.bench ?? null; this.said = o.said;
    this.build();
    this.root.classList.remove('hidden');
    this.cursor.style.transform = `translate(${this.mx - 16}px, ${this.my - 16}px)`;
    this.rev = -1; this.refresh();
  }
  /** Take the window down. `op` puts the grid and the cursor back in the pack, and says whether the window ends. */
  shut(op: InvOp | null): void {
    if (!this.open) return;
    this.open = false; this.root.classList.add('hidden'); this.hideTip();
    this.hover = null; this.dragFrom = null; this.dragSet = null; this.lastV = null; this.hoverT = null;
    if (op) this.op(op);
    this.cursor.style.display = 'none';
    this.chest = null; this.forge = null; this.shop = null; this.bench = null; this.sellConfirm = null;
  }
  /** Where a view's slot lives, as an op names it. The crafting output has no address. */
  private ref(v: View): SlotRef { return [v.kind === 'inv' ? 0 : v.kind === 'armor' ? 1 : v.kind === 'acc' ? 2 : v.kind === 'craft' ? 3 : 4, v.i]; }

  // ---- layout ----
  slot(parent: HTMLElement, arr: Slot[], i: number, kind: SlotKind, label = ''): View {
    const root = el('div', 'slot', parent);
    root.dataset.v = String(this.views.length);
    if (label) el('div', 'lbl', root, label);
    const v: View = { arr, i, kind, root, ic: el('div', 'ic', root), n: el('div', 'n', root), sig: '?' };
    this.views.push(v);
    return v;
  }
  /** Lay the window out again from its mode. */
  build(): void {
    const inv = this.g.inv;
    this.hover = null; this.dragFrom = null; this.dragSet = null; this.lastV = null; this.hoverT = null;
    this.root.innerHTML = ''; this.views = []; this.statsEl = null; this.search = null; this.coinEl = null; this.coinShown = -1;
    this.each = []; this.pre = []; this.post = []; this.tipFor = null; this.onSold = null;
    const whole = PAGES[this.mode];
    if (whole) { whole(this); return; }
    const panel = el('div', 'panel wcol', this.root), top = el('div', 'wrow', panel);

    // equipment + stats
    const ch = el('div', 'wcol', top);
    el('div', 'ttl', ch, tx('win:equipment'));
    const eq = el('div', 'wrow', ch), ar = el('div', 'grid', eq), ac = el('div', 'grid', eq);
    ARMOUR_SLOTS.forEach((l, i) => this.slot(ar, inv.armor, i, 'armor', tx(l)));
    ac.style.gridTemplateColumns = 'repeat(2, 44px)';
    for (let i = 0; i < 5; i++) this.slot(ac, inv.acc, i, 'acc', tx('win:slot.trinket'));
    const tabs = el('div', 'wrow', ch); tabs.style.gap = '4px';
    for (const k of ['states', 'skills'] as const) {
      const sd = SIDES[k];
      if (!sd) continue;
      const b = el('button', 'btn chip' + (this.side === k ? ' on' : ''), tabs, sd.name);
      b.onclick = () => { this.side = this.side === k ? 'attr' : k; this.g.audio.play('click', 0.4); this.build(); };
    }
    this.statsEl = el('div', '', ch); this.statsEl.style.minWidth = '190px';
    this.sideSig = '';
    if (this.side !== 'attr') this.drawSide();

    MIDS[this.mode]?.(this, el('div', 'wcol', top));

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

  // ---- refresh ----
  /** Called every frame while open; cheap unless something changed. */
  refresh(): void {
    const g = this.g, inv = g.inv;
    for (const f of this.each) f();
    if (PAGES[this.mode]) return;
    if (this.coinEl && inv.coins !== this.coinShown) { this.coinShown = inv.coins; this.coinEl.textContent = tx('hud:coins', { n: inv.coins }); }
    // a crew member's ranks reach the Practice tab with no change to the pack
    if (this.statsEl && this.side === 'skills') this.drawSide();
    const fr = this.forge ? this.forge.data.rev : 0;
    if (inv.rev + fr * 1e6 === this.rev) return;
    this.rev = inv.rev + fr * 1e6;
    g.stats.sync(inv);
    for (const f of this.pre) f();
    for (const v of this.views) {
      const s = v.arr[v.i], sig = s ? s.k + ':' + s.n + ':' + (s.m ?? '') : '';
      if (sig === v.sig) continue;
      v.sig = sig;
      g.icons.apply(v.ic, s ? s.k : null);
      v.n.textContent = s && s.n > 1 ? String(s.n) : '';
      const r = s ? itemRarity(s) : 0;
      v.root.className = 'slot' + (v.arr === inv.slots && v.i === inv.sel ? ' sel' : '') + (r > 0 ? ' r' + r : '') + (v.root.classList.contains('working') ? ' working' : '');
      const lbl = v.root.querySelector('.lbl') as HTMLElement | null;
      if (lbl) lbl.style.display = s ? 'none' : '';
    }
    const c = inv.cursor;
    // equipment and forge slots that would take the carried item light up
    for (const v of this.views) if (v.kind === 'armor' || v.kind === 'acc' || v.kind === 'fin' || v.kind === 'ffuel' || v.kind === 'bench') v.root.classList.toggle('ok', !!c && this.accepts(v, c));
    if (c) { this.cursor.style.display = 'block'; g.icons.apply(this.cursor, c.k, Math.round(32 * uiScale())); this.cursorN.textContent = c.n > 1 ? String(c.n) : ''; }
    else this.cursor.style.display = 'none';
    for (const f of this.post) f();
    if (this.statsEl) this.drawSide();
    if (this.hover) { const s = this.hover.arr[this.hover.i]; if (s && !c) this.showTip(this.itemTip(s, 'slot', this.hover)); else this.hideTip(); }
    else if (this.hoverT) { const own = this.tipFor?.(this.hoverT); if (own) this.showTip(own); }
  }
  /** A small button that sends one op on mousedown without letting the root handler drop the cursor stack. */
  button(parent: HTMLElement, label: string, tip: string, op: InvOp): HTMLElement {
    const b = el('button', 'btn sm', parent, label); b.dataset.tip = tip;
    b.onmousedown = (e) => {
      e.stopPropagation(); if (e.button !== 0) return;
      const g = this.g, r = this.op(op);
      if (r.msg) g.toast(r.msg, REFUSED);
      if (r.ok) g.audio.play('click', 0.5); else g.audio.play('error', 0.4);
    };
    return b;
  }
  /** The column under the tabs: the attributes, or the side tab that is open. */
  drawSide(): void {
    const e = this.statsEl!, sd = this.side === 'attr' ? undefined : SIDES[this.side];
    if (sd) sd.draw(this, e); else this.buildStats();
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
  feedback(r: OpResult, good: string, vol: number, bad: number): void {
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
    if (this.shop && v.kind === 'inv') this.onSold?.();
  }

  // ---- tooltips ----
  private showTip(html: string): void { this.tip.innerHTML = html; this.tip.style.display = 'block'; this.moveTip(); }
  hideTip(): void { this.tip.style.display = 'none'; }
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
}
