// The hand on the real stores: every press of DIRECTION's table 7 sent as the game's own op, exactly as the web window
// sent it (docs/ui/WIRING.md 1.6). The pack, the cursor stack and a container's slots are the client's predicted copy
// (InvSync); this hand never changes them itself, so what a slot shows is what the host will agree to or put right.
import { item, itemRarity } from '../../data/items';
import type { InvOp, OpResult, SlotRef } from '../../sim/invops';
import type { Slot } from '../../sim/inventory';
import { type SlotKind, accepts } from '../../sim/rules';
import type { Tip, TipLine } from '../kit/node';
import type { HandPort, Hint, Place, Stack } from '../kit/screens/play/port';
import type { PlayGame } from './game';
import { type PlaceKind, itemTip, toItem, toStack } from './stack';
import { TONE } from './tones';

/** Where each of a container's places lives in the open box (c = 4), and the slot kind the host's rules judge it by. */
export interface BoxPlaces { [store: string]: { at: number; kind: SlotKind } }

export interface HandOpts {
  /** The open container's slots and the names its screen gives them: a chest's `box`, a furnace's `ore fuel out`. */
  box?: { slots: Slot[]; places: BoxPlaces };
  /** The open shop: Shift sells, and a precious thing asks twice. */
  shop?: boolean;
  /** The level of the open furnace, for what its ore slot takes. */
  forgeLevel?: number;
}

const PACK_STORES: Record<string, [0 | 1 | 2 | 3 | 5, number, SlotKind]> = { bar: [0, 0, 'inv'], pack: [0, 9, 'inv'], wear: [1, 0, 'armor'], trinket: [2, 0, 'acc'], grid: [3, 0, 'craft'], trash: [5, 0, 'trash'] };

/** The host's name for a slot the kit names by store and index (src/sim/invops.ts). */
export function slotRef(p: Place, box?: BoxPlaces): SlotRef | null {
  const s = PACK_STORES[p.store];
  if (s) return [s[0], s[1] + p.i];
  const b = box?.[p.store];
  return b ? [4, b.at + p.i] : null;
}

const SALE_AGAIN_S = 2.5;
const stackSig = (s: NonNullable<Slot>): string => `${s.k}:${s.m ?? ''}:${s.n}`;

export class GameHand implements HandPort {
  onRefuse: ((p: Place) => void) | null = null;
  /** The press that took a stack, so letting go over another slot puts it there (a left drag). */
  private took: Place | null = null;
  /** The slots a right drag has dealt one into, so that coming back over one deals nothing more. */
  private dealt = new Set<string>();
  /** A precious thing Shift-pressed once at a shop: the slot, its stack signature, and when. */
  private sale: { id: string; sig: string; t: number } | null = null;

  constructor(private g: PlayGame, private o: HandOpts = {}) {}

  get held(): Stack | null { return toStack(this.g.inv.cursor); }

  private slots(c: number): Slot[] {
    const inv = this.g.inv;
    return c === 0 ? inv.slots : c === 1 ? inv.armor : c === 2 ? inv.acc : c === 3 ? inv.craft : c === 5 ? inv.trash : this.o.box?.slots ?? [];
  }

  private raw(p: Place): Slot {
    const r = slotRef(p, this.o.box?.places);
    return r ? this.slots(r[0])[r[1]] ?? null : null;
  }

  get(p: Place): Stack | null { return toStack(this.raw(p)); }

  kindOf(p: Place): SlotKind | null {
    return PACK_STORES[p.store]?.[2] ?? this.o.box?.places[p.store]?.kind ?? null;
  }

  takes(p: Place, s: Stack): boolean {
    const k = this.kindOf(p), r = slotRef(p, this.o.box?.places);
    return !!k && !!r && accepts(k, r[1], toItem(s), this.g.inv.acc, this.o.forgeLevel ?? 99);
  }

  private op(o: InvOp): OpResult { return this.g.invc.send(o); }

  private refuse(p: Place, r?: OpResult): void {
    if (r?.msg) this.g.toast(r.msg, TONE.refused);
    if (!r || r.snd) this.g.audio.play('error', 0.4);
    this.onRefuse?.(p);
  }

  left(p: Place, shift = false, double = false): void {
    const ref = slotRef(p, this.o.box?.places);
    if (!ref) return;
    const s = this.raw(p), g = this.g;
    this.took = null;
    if (shift && s) { this.send(p, ref, s); return; }
    // a second press on the slot just emptied, with a stack held: every stack of its kind into the hand; with none to
    // gather it is a plain press and puts the stack back down
    if (double && g.inv.cursor && !s && this.op({ o: 'gather' }).ok) { g.audio.play('click', 0.5); return; }
    const carrying = !!g.inv.cursor, r = this.op({ o: 'click', v: ref, r: false, e: s ? s.k : '' });
    if (!carrying) { if (r.ok) { this.took = p; g.audio.play('click', 0.5); } return; }
    if (r.ok) { if (r.snd) g.audio.play(r.snd, 0.6); g.audio.play('click', 0.5); }
    else this.refuse(p, r);
  }

  right(p: Place): void {
    const ref = slotRef(p, this.o.box?.places);
    if (!ref) return;
    const s = this.raw(p), g = this.g;
    this.took = null;
    const carrying = !!g.inv.cursor, r = this.op({ o: 'click', v: ref, r: true, e: s ? s.k : '' });
    if (!carrying) { if (r.ok) g.audio.play('click', 0.5); return; }
    if (r.ok) { if (r.snd) g.audio.play(r.snd, 0.6); g.audio.play('click', 0.5); this.dealt = new Set([`${p.store}.${p.i}`]); }
    else this.refuse(p, r);
  }

  pass(p: Place): void {
    const id = `${p.store}.${p.i}`, ref = slotRef(p, this.o.box?.places);
    if (!ref || !this.g.inv.cursor || this.dealt.has(id)) return;
    this.dealt.add(id);
    const r = this.op({ o: 'place', v: ref, one: true });
    if (r.ok) { if (r.snd) this.g.audio.play(r.snd, 0.6); this.g.audio.play('click', 0.3); }
  }

  drop(p: Place): void {
    const ref = slotRef(p, this.o.box?.places);
    if (!ref || !this.took || !this.g.inv.cursor) return;
    if (this.took.store === p.store && this.took.i === p.i) return;
    this.took = null;
    const r = this.op({ o: 'place', v: ref, one: false });
    if (r.ok && r.snd) this.g.audio.play(r.snd, 0.6);
  }

  /** Shift: sell to an open shop, load an open chest or furnace, put on, or move between the hotbar and the pack. A
   *  precious thing at a shop is refused once, its tooltip then saying the next Shift sells it (WIRING 1.6). */
  private send(p: Place, ref: SlotRef, s: NonNullable<Slot>): void {
    const g = this.g, id = `${p.store}.${p.i}`;
    if (this.o.shop && ref[0] === 0) {
      const d = item(s.k), precious = itemRarity(s) >= 4 || !!d.use?.startsWith('summon') || d.use === 'recall';
      const now = performance.now() / 1000, sig = stackSig(s);
      if (precious && !(this.sale && this.sale.id === id && this.sale.sig === sig && now - this.sale.t < SALE_AGAIN_S)) {
        this.sale = { id, sig, t: now };
        g.audio.play('click', 0.4);
        this.onRefuse?.(p);
        return;
      }
      this.sale = null;
    }
    const r = this.op({ o: 'quick', v: ref, e: s.k });
    if (!r.ok) { this.refuse(p, r); return; }
    if (r.snd === 'coin') g.audio.play('coin'); else if (r.snd) g.audio.play(r.snd, 0.6);
    if (r.msg) g.toast(r.msg, TONE.coin);
    g.audio.play('click', 0.5);
    this.sold?.();
  }

  /** Called after a sale went through, for the townsperson's line. */
  sold: (() => void) | null = null;

  /** A precious thing waits for its second Shift on this slot. */
  saleAsked(p: Place): boolean {
    const s = this.raw(p);
    return !!s && !!this.sale && this.sale.id === `${p.store}.${p.i}` && this.sale.sig === stackSig(s) && performance.now() / 1000 - this.sale.t < SALE_AGAIN_S;
  }

  swapWithBar(p: Place, cell: number): void {
    const ref = slotRef(p, this.o.box?.places);
    if (!ref) return;
    const s = this.raw(p), r = this.op({ o: 'hotkey', v: ref, i: cell, e: s ? s.k : '' });
    if (r.ok) this.g.audio.play(r.snd ?? 'click', 0.5); else this.refuse(p, r);
  }

  dropFrom(p: Place, all: boolean): void {
    if (this.g.inv.cursor) { this.dropHeld(); return; }
    const ref = slotRef(p, this.o.box?.places), s = this.raw(p);
    if (ref && s && this.op({ o: 'dropSlot', v: ref, all, e: s.k }).ok) this.g.audio.play('click', 0.4);
  }

  dropHeld(): void {
    if (!this.g.inv.cursor) return;
    this.took = null;
    this.op({ o: 'dropCur' });
    this.g.audio.play('click', 0.4);
  }

  /** "Sort pack" (0) and "Sort chest" (1). */
  sort(w: 0 | 1): void { this.button({ o: 'sort', w }); }

  /**
   * A button that sends one op: "Take all", "Stash", "Sort". `none` is said when it is refused with no word of its own.
   * With `said` the refusal goes to it, for a window that writes it beside the button, instead of to a toast.
   */
  button(o: InvOp, none?: string, said?: (msg: string | null) => void): void {
    const r = this.op(o);
    const msg = r.msg ?? (r.ok ? undefined : none);
    if (said) said(r.ok ? null : msg ?? null);
    else if (msg) this.g.toast(msg, TONE.refused);
    this.g.audio.play(r.ok ? 'click' : 'error', r.ok ? 0.5 : 0.4);
  }

  /** The result slot: what the grid makes into the hand, or with Shift as many as the pack takes. */
  takeResult(all: boolean): boolean {
    const r = this.op({ o: 'out', all });
    if (r.msg) this.g.toast(r.msg, TONE.refused);
    if (r.ok) this.g.audio.play('craft', 1); else if (r.snd) this.g.audio.play('error', 0.5);
    return r.ok;
  }

  icon(s: Stack): string { return s.key; }

  tip(s: Stack, hint: Hint, extra: TipLine[] = [], p?: Place): Tip | null {
    const raw = p ? this.raw(p) : null;
    const t = itemTip(raw ?? toItem(s), this.tipCtx(raw ? p! : null), extra);
    if (hint !== 'slot' && hint !== 'none') t.lines.push({ text: hint, c: 'root.4' });
    return t;
  }

  private tipCtx(p: Place | null) {
    const k = p ? this.kindOf(p) : null;
    // what was thrown away is taken back as a chest's stack is taken
    const kind: PlaceKind = !p ? 'none' : k === 'chest' || k === 'trash' ? 'box' : (k ?? 'none');
    const r = p ? slotRef(p, this.o.box?.places) : null;
    return { inv: this.g.inv, stats: this.g.stats, flags: this.g.flags, kind, i: r ? r[1] : 0, shop: this.o.shop, chest: this.o.box?.places.box !== undefined, forgeLevel: this.o.forgeLevel, again: p ? this.saleAsked(p) : false };
  }
}
