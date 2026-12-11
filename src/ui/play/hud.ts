// The HUD drawn by the kit from the game's mirrors (docs/ui/WIRING.md 2.2): hotbar and selector, the pips, the level
// and its strip, defence and lees, the compass with its marks, the column of bars under it, the readout of what is
// looked at, the status frames, the crew, the Guide's step, toasts two at a time, pickups, "Saved", the banner, chat
// lines, the crosshair, the held thing's name, the washes of a blow and a gate, and the marks in the world. The game
// calls the same facade the web HUD had; the HUD is built again only when what it shows has changed (`rev`).
import * as THREE from 'three';
import { hasText, joined, tx } from '../../core/text';
import { BLOCKS } from '../../data/blocks';
import { GREAT_REMAINS } from '../../data/harm';
import { ITEMS, item, itemName, itemRarity } from '../../data/items';
import { activeSkillOf } from '../../data/activeSkills';
import { SUBJECT } from '../../data/codex';
import { H_NOTCH, S_NOTCH } from '../../data/standing';
import type { WeatherKind } from '../../data/weather';
import { BOSS_TROPHIES } from '../../data/trophies';
import { isWorldEventId } from '../../data/worldEvents';
import { eventLabel, eventProgress } from '../../client/invclient';
import { Social, bearing } from '../../client/social';
import { PF_DEAD, PF_LOADING, PF_SLEEP, SELF_DEAD, SELF_LOADING, SELF_SLEEPING } from '../../net/protocol';
import { HOTBAR } from '../../sim/inventory';
import { rayHitMobs } from '../../sim/mobhit';
import { npcOf } from '../../sim/npcs';
import type { Node, Ui } from '../kit/node';
import { measure } from '../kit/font/measure';
import { wrap } from '../kit/font/wrap';
import { type Colour, GRADES } from '../kit/palette';
import type { HitLook } from '../kit/parts/hud';
import type { CompassMark, Member, ReadoutOpts } from '../kit/parts/plates';
import { type CombatCalloutKind, type HudView, type StateFrame, type ToastView, type WorldEventHud, hudScreen } from '../kit/screens/play/hudview';
import { type DirectionalCompassPip, hudModel } from '../models/hud';
import { getPinnedRecipeId, getPinnedRecipeRev, setPinnedRecipeId } from '../models/recipeCodex';
import { statesModel } from '../models/states';
import { isTrophyUnlocked } from '../models/trophyHall';
import type { BossVictoryInput, TrialVictoryInput, VictoryCardInput } from '../models/victoryCard';
import { type Floater, chatEntry, chatLines, floatTone, rosterMount, worldMarks } from './crew';
import type { PlayGame } from './game';
import type { PlayHost } from './host';
import { soonestFirst, stateIcon } from './pack';
import { pingAt } from './tags';
import { TONE, lineOf, toneOf } from './tones';

/** What the HUD reads of the game beyond the face every screen has. */
export interface HudGame extends PlayGame {
  readonly gfx: { camera: THREE.Camera };
  readonly spawn: [number, number, number] | null;
  readonly worldSpawn: [number, number];
  readonly deathAt: [number, number, number, number] | null;
  readonly recallT: number;
  readonly world: PlayGame['world'] & Parameters<typeof pingAt>[0];
  readonly player: PlayGame['player'];
  readonly paused: boolean;
  readonly resCharge?: number;
  readonly concerto?: number;
  readonly activeSkill?: string;
  readonly activeSkillCd?: number; readonly activeSkillCount?: number;
  readonly awakening?: { readonly act: number; readonly done: number; readonly total: number; readonly next: string } | null;
  readonly eventSkyView?: { readonly active: boolean; readonly eventId: string; readonly progress: number };
  readonly weatherView?: { readonly state: { readonly kind: WeatherKind; readonly intensity: number } };
  readonly moonswordView?: { readonly active: boolean; readonly phase: number; readonly atkState?: number };
  readonly tempestView?: { readonly active: boolean; readonly phase: number; readonly atkState?: number };
  readonly solarView?: { readonly active: boolean; readonly phase: number; readonly atkState?: number };
  readonly frostView?: { readonly active: boolean; readonly phase: number; readonly atkState?: number };
  readonly voidView?: { readonly active: boolean; readonly phase: number; readonly atkState?: number };
  readonly cfg: { readonly settings: { readonly coords: boolean } };
}

const DOMAIN_BOSS_KEYS = new Set(['b_eclipse', 'b_moonsword', 'b_tempest', 'b_glacies', 'b_ignis', 'b_void', 'b_void_sovereign']);

/** What the crosshair is on, as the tick found it: a block, or a creature. */
export type Target = { block: number } | { mob: { id: number; def: { name: string; ai?: string; key: string }; hp: number; maxHp: number } } | null;

/** A toast held this long without being drawn is stale ("Sold 14 Bone" after a fall, minutes after the shop) and is dropped. */
const HELD_S = 8;
const TOAST_S = 4.2, FEED_S = 5.2, SAVED_S = 2.1, NAME_S = 1.6, SIGHT_S = 4, BANNER_S = 4.2, ELDER_SAID_S = 60;
/** The width of a toast's words with no icon: the slab's 160 less 8 on the left and 6 on the right. */
// every toast carries its icon, so its lines start at 30 (5.17)
const TOAST_TEXT = 160 - 30 - 6;
const V = new THREE.Vector3();
/** The eight points of the compass, north first, as the text writes them. */
const WINDS = ['hud:compass.n', 'hud:compass.ne', 'hud:compass.e', 'hud:compass.se', 'hud:compass.s', 'hud:compass.sw', 'hud:compass.w', 'hud:compass.nw'].map((id) => () => tx(id));
const deg = (rad: number): number => ((rad * 180) / Math.PI + 360) % 360;

interface Toast extends ToastView { key: string; t: number; /** Seconds since it was said, drawn or not. */ age?: number; /** The subjects of a "New in Known" toast folded in. */ known?: string[] }

/** Words a line of a toast is never left ending on: "New in Known: The" over "Living Ground" read as two notices. */
const CLINGS = new Set(['the', 'a', 'an', 'of', 'in', 'to', 'and', 'at', 'on']);

/**
 * A toast's title and second line: the whole on one line when it fits; else broken after a colon when what comes
 * before it fits ("New in Known:" over "The Living Ground"); else wrapped, a short word that leads a name carried down
 * with it.
 */
function toastLines(text: string): { title: string; line?: string } {
  if (measure(text) <= TOAST_TEXT) return { title: text };
  const words = text.split(' ');
  let n = 0;
  while (n < words.length && measure(words.slice(0, n + 1).join(' ')) <= TOAST_TEXT) n++;
  while (n > 1 && CLINGS.has(words[n - 1].toLowerCase())) n--;
  n = Math.max(1, n);
  const wrapped = { title: words.slice(0, n).join(' '), line: words.slice(n).join(' ') || undefined };
  const c = text.indexOf(': ');
  if (c > 0 && measure(text.slice(0, c + 1)) <= TOAST_TEXT) {
    // Broken after the colon unless that leaves the rest on two lines where wrapping keeps it to one: "Guide:" over
    // "Gather wood, done. +21 practice" on two more lines made a slab 42 tall for one short notice.
    const rest = text.slice(c + 2);
    if (measure(rest) <= TOAST_TEXT || !wrapped.line || measure(wrapped.line) > TOAST_TEXT) return { title: text.slice(0, c + 1), line: rest };
  }
  return wrapped;
}

/** A toast's text up to its first slot: the words every toast of that line starts with. */
const lead = (id: string, vars: Record<string, string>): string => tx(id, vars).split('\u0000')[0];

/**
 * The 16 icon of a toast (5.17), by what it tells: Known's book, the Guide's lamp, a lees jar for coin, the crew's heads
 * for what another did, a red seal for what would not go; else the lamp. A bare line read as a notice from nowhere.
 */
function toastIcon(text: string, css: string | undefined): string {
  const slot = '\u0000';
  if (text.startsWith(lead('toast:codex_new', { subject: slot }))) return 'mark:codex';
  if (text.startsWith(lead('toast:task_done', { title: slot, xp: slot }))) return 'mark:guide';
  if (css === TONE.coin) return 'mark:coin';
  if (css === TONE.refused) return 'mark:refused';
  return 'mark:guide';
}

/**
 * A notch of standing as the host says it, "Householders: Better weight." for each notch passed, read back into which
 * people and which notch, so the toast can say where standing now stands and all it opens: "Householders: Asks." alone
 * did not say that standing rose, nor what "Asks" meant.
 */
type Notch = { k: 'h' | 's'; n: number; up: boolean };
let notchTexts: Map<string, Notch> | null = null;
const PEOPLE_SUBJECT = { h: 'people:householders', s: 'people:sand' } as const;
const peopleName = (k: 'h' | 's'): string => { const n = SUBJECT.get(PEOPLE_SUBJECT[k])?.name ?? ''; return n.charAt(0).toUpperCase() + n.slice(1); };
const notchOpens = (k: 'h' | 's', i: number): string => tx('standing.' + 'notch:' + k + '.' + i);
function notchOf(text: string): Notch | null {
  if (!notchTexts) {
    notchTexts = new Map();
    for (const k of ['h', 's'] as const) {
      const people = peopleName(k), m = (k === 'h' ? H_NOTCH : S_NOTCH).length;
      for (let n = 1; n <= m; n++) for (const up of [true, false]) {
        notchTexts.set(tx(up ? 'toast:notch_up' : 'toast:notch_down', { people, opens: notchOpens(k, n) }), { k, n, up });
      }
    }
  }
  return notchTexts.get(text) ?? null;
}
/** The two lines of a standing toast: "Householders: 2 of 4" over "Standing opens: better weight, asks". */
function notchLines(q: Notch): { title: string; line: string } {
  const m = (q.k === 'h' ? H_NOTCH : S_NOTCH).length, at = q.up ? q.n : q.n - 1;
  const low = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
  const opens = Array.from({ length: at }, (_, i) => low(notchOpens(q.k, i + 1))).join(', ');
  return {
    title: tx('toast:standing_at', { people: peopleName(q.k), n: String(at), m: String(m) }),
    line: q.up ? tx('toast:standing_open', { opens }) : tx('toast:standing_closed', { opens: low(notchOpens(q.k, q.n)) }),
  };
}

export class PlayHud {
  readonly social = new Social();
  readonly chat: ReturnType<typeof chatEntry>;
  readonly roster: ReturnType<typeof rosterMount>;
  private visible = true;
  private toasts: Toast[] = [];
  /** The toasts the last build drew, by key; and their nodes, which stand in the layer over the windows. */
  private drawnToasts = new Set<string>();
  /** Whether the band under the readout (the banner or the site's line) was drawn at the last build. */
  private bandDrawn = false;
  private toastNodes: Node[] = [];
  private feed: { key: string; n: number; total: number; name: string; c: Colour; t: number }[] = [];
  private banners: { title: string; line: string; frame: Colour; t: number }[] = [];
  private floats: Floater[] = [];
  private savedT = 0; private hitT = 0; private crit = false; private blowT = 0; private blowSide: { a: number; t: number } | null = null; private gate = { a: 0, gold: false };
  private sightText: string | null = null; private sightT = 0; private elderSaid: string | null = null; private elderSaidAt = new Map<string, number>();
  private prompt: string | null = null; private target: Target = null;
  private nameT = 0; private heldSig = ''; private sel = -1;
  private seen = new Map<number, number>();
  private now = 0;
  private marks: Node[] = []; private marksSig = '';
  private mobLook: Target = null; private lookT = 0;
  private view: HudView | null = null;
  private pq = [0, 0, 0]; private bossKey = ''; private bossWas = 0; private bossLastF = 1; private bossHoldT = 0;
  private bossPosture = 0; private bossPostureHoldT = 0; private bossStaggerT = 0; private wasBossStaggered = false;
  private callout: { kind: CombatCalloutKind; t: number; max: number; combo: number; chainT: number } | null = null;
  private victory: { input: VictoryCardInput; t: number; max: number } | null = null;

  constructor(private g: HudGame, private host: PlayHost) {
    const so = this.social;
    so.cmd = (t) => g.cmd(t);
    so.connect(g.session);
    if (typeof g.session?.on === 'function') {
      g.session.on('fx', (m) => {
        if (g.session.stale) return;
        for (const ev of m.l) {
          if (ev[0] === 's' && ev[1] === 'parry_clang') this.combatCallout('parry');
          else if (ev[0] === 'ult') this.combatCallout('resonance');
        }
      });
      g.session.on('hurt', (m) => {
        if (m.dodged) this.combatCallout('dodge');
      });
    }
    g.ents.info = (slot) => so.member(slot);
    // chat opened over a window gives the keys back to the window when it closes, and the pointer stays free
    this.chat = chatEntry(host, so, () => { g.input.uiMode = true; g.input.unlock(); }, () => { if (host.modal) return; g.input.uiMode = false; void g.input.lock(); });
    this.roster = rosterMount(host, so, {
      where: () => g.player, server: () => (g as { worldName?: string }).worldName ?? '',
      life: (slot) => g.ents.player(slot)?.hp ?? null,
      mine: () => ({ level: g.stats.level, life: g.stats.maxHp > 0 ? Math.max(0, g.stats.hp) / g.stats.maxHp : 1 }),
    });
    host.hud((u) => {
      // built afresh whenever the rev changes: a window opened between two game frames (a stepped world) changes it
      // with no tick between, and a view kept from the last tick showed the HUD under the window
      const v = this.build(u), n = hudScreen(v, u);
      // toasts stand over the windows (DIRECTION 7, the root's layers): a refusal said from the shop is read in the shop
      this.toastNodes = (n.kids ?? []).filter((k) => k.id?.startsWith('toast'));
      this.bandDrawn = (n.kids ?? []).some((k) => k.id === 'banner' || k.id === 'sight');
      n.kids = (n.kids ?? []).filter((k) => !k.id?.startsWith('toast'));
      this.drawnToasts = new Set(this.toastNodes.map((k) => (k.id === 'toast.1' ? v.toasts[1] : v.toasts[0]) as Toast | undefined).filter((t) => !!t).map((t) => t.key));
      return n;
    }, () => this.rev());
    // the over layer joins its parts' revs as strings: the signature is the toasts' words and places
    host.over('toasts', { name: 'toasts', build: (u) => ({ x: 0, y: 0, w: u.w, h: u.h, takes: false, kids: this.toastNodes }), rev: () => this.toastNodes.map((k) => `${k.x},${k.y},${k.read?.text ?? ''}`).join('/') });
  }

  // ---- the facade the game, the fx and the windows call

  setVisible(v: boolean): void { this.visible = v; }
  /** Whether the HUD is drawn (F1 hides it), for a menu that hides it while it stands and gives it back after. */
  get shown(): boolean { return this.visible; }

  /** A ping on the block looked at, or PING_REACH blocks along the view when nothing is there. */
  ping(): void {
    const p = this.g.player, d = p.dir(V), q = pingAt(this.g.world, p.x, p.y + p.eye, p.z, d.x, d.y, d.z, this.pq);
    this.social.ping(q[0], q[1], q[2]);
  }

  /**
   * A toast: two at most show at a time, the rest wait their turn; one equal to one showing or waiting is folded into
   * it, and every "New in Known" still waiting folds into one ("New in Known: Samudda and 3 more"). When the queue is
   * full a waiting Known toast goes first, never one that says what another did or what was refused.
   */
  toast(text: string, css?: string): void {
    if (!text || this.host.window?.told?.(text)) return;
    const frame = toneOf(css);
    if (this.toasts.some((t) => t.key === text)) return;
    // Notches of one people passed together, or one after another while the first still shows, are one toast that
    // says where standing ends.
    const q = notchOf(text);
    if (q) {
      const key = `standing:${q.k}`, w = this.toasts.find((t) => t.key === key);
      const lines = { frame: toneOf(q.up ? TONE.gain : TONE.refused), icon: 'mark:standing', ...notchLines(q) };
      if (w) Object.assign(w, lines);
      else this.toasts.push({ key, t: 0, ...lines });
      return;
    }
    const icon = toastIcon(text, css);
    const kp = tx('toast:codex_new', { subject: '' });
    if (text.startsWith(kp)) {
      const subject = text.slice(kp.length), w = this.toasts.find((t) => t.known && t.t === 0);
      if (w) { w.known!.push(subject); Object.assign(w, toastLines(tx('toast:codex_more', { subject: w.known![0], n: w.known!.length - 1 }))); return; }
      this.toasts.push({ key: text, frame, icon, t: 0, known: [subject], ...toastLines(text) });
    } else this.toasts.push({ key: text, frame, icon, t: 0, ...toastLines(text) });
    if (this.toasts.length > 6) {
      const k = this.toasts.findIndex((t) => t.known && t.t === 0);
      this.toasts.splice(k >= 0 ? k : this.toasts.findIndex((t) => t.t === 0), 1);
    }
  }

  /** The toasts in the order they show: those already showing keep their place, then what someone did or what was
   *  refused, then the waiting "New in Known". */
  private toastOrder(): Toast[] {
    const rank = (t: Toast): number => t.t > 0 ? 0 : t.known ? 2 : 1;
    return this.toasts.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map((x) => x.t);
  }

  /** Pickups of the same thing in a row fold into one line that keeps counting. */
  pickup(key: string, n: number, name: string, _css: string, total: number): void {
    const last = this.feed[this.feed.length - 1];
    const c = GRADES[Math.max(0, Math.min(6, item(key).rarity))].dark;
    if (last && last.key === key) { last.n += n; last.total = total; last.t = 0; return; }
    this.feed.push({ key, n, total, name, c, t: 0 });
    if (this.feed.length > 4) this.feed.shift();
  }

  showBanner(text: string, sub = '', css?: string): void {
    if (this.banners.length >= 4) return;
    this.banners.push({ title: text, line: sub, frame: toneOf(css ?? TONE.warn), t: 0 });
  }

  floater(x: number, y: number, z: number, text: string, css: string, big = false): void {
    if (this.floats.length >= 48) return;
    const life = big ? 1.1 : 0.85;
    this.floats.push({ x: x + (Math.random() - 0.5) * 0.4, y, z: z + (Math.random() - 0.5) * 0.4, text, c: floatTone(css), life, max: life, vy: 1.6 });
  }

  setPrompt(text: string | null): void { this.prompt = text || null; }
  /** What the crosshair is on, from the tick. */
  setTarget(t: Target): void { this.target = t; }
  saved(): void { this.savedT = SAVED_S; }
  /** A blow taken: the stage's edge washed in blood for a moment. The side it came from is lane C's wedge. */
  flashHurt(angle?: number): void { this.blowT = 0.45; if (angle !== undefined) this.blowSide = { a: angle, t: 1 }; }
  hitMark(crit: boolean): void { this.hitT = 0.14; this.crit = crit; }
  setPortal(a: number, gold: boolean): void { this.gate = { a, gold }; }
  /** A site's line, or an older animal's first: under the readout for a while. */
  sight(text: string): void { this.sightText = text; this.sightT = SIGHT_S; }
  /** Flash a combat feedback callout chip (`parry`, `dodge`, `stagger`, `resonance`) and advance the combo chain. */
  combatCallout(kind: CombatCalloutKind): void {
    const max = 1.6;
    const combo = this.callout && this.callout.chainT > 0 ? Math.min(99, this.callout.combo + 1) : 1;
    this.callout = { kind, t: max, max, combo, chainT: 4.5 };
  }
  /** Display a Boss Slain victory celebration card on the HUD. */
  showBossVictory(input: Omit<BossVictoryInput, 'kind'>): void {
    const max = 5.5;
    this.victory = { input: { ...input, kind: 'boss' }, t: max, max };
  }
  /** Display a Crucible Trial Cleared victory celebration card on the HUD. */
  showTrialVictory(input: Omit<TrialVictoryInput, 'kind'>): void {
    const max = 5.5;
    this.victory = { input: { ...input, kind: 'trial' }, t: max, max };
  }
  /** Pin or clear a crafting recipe tracked in the left HUD column. */
  setPinnedRecipe(id: string | null): void { setPinnedRecipeId(id); }

  // ---- every frame

  update(dt: number): void {
    const g = this.g;
    this.now += dt;
    this.social.tick(dt);
    this.chat.update(dt);
    this.roster.update(dt);
    this.syncFlags();
    // A toast's time runs only while it is drawn: under a fall's screen or with no room beside a fight it waits. A long
    // queue lets its "New in Known" toasts go by faster; one that says what someone did or what was refused keeps its
    // whole time (a friend's standing toast went in under 2 s, replaced by folded Known toasts).
    const long = this.toasts.length > 3;
    const lifeOf = (t: Toast): number => long && t.known ? 2 : TOAST_S;
    for (const t of this.toasts) { t.age = (t.age ?? 0) + dt; if (this.drawnToasts.has(t.key)) t.t += dt; }
    // A toast that has waited its whole life and more without being drawn has gone stale and is dropped, and so has one
    // cut off by a window after it began to show ("Guide: Gather wood, done" stood on after four windows); a "New in
    // Known" waits out a window as long as it stands, since Known is not told elsewhere at the moment.
    this.toasts = this.toasts.filter((t) => t.t <= lifeOf(t) && (!!t.known || (t.age ?? 0) <= (t.t > 0 ? lifeOf(t) + HELD_S : HELD_S)));
    for (const f of this.feed) f.t += dt;
    while (this.feed.length && this.feed[0].t > FEED_S) this.feed.shift();
    // The band's time runs while it is drawn; held (a fight's bars leave it no room clear of the crosshair, a window,
    // the roster) it runs a fifth as fast, so a line held through a long fight is not shown long after.
    const bandDt = this.bandDrawn ? dt : dt / 5;
    if (this.banners[0]) { this.banners[0].t += bandDt; if (this.banners[0].t > BANNER_S) this.banners.shift(); }
    for (const f of this.floats) { f.life -= dt; f.y += f.vy * dt; f.vy *= 1 - dt * 2.2; }
    this.floats = this.floats.filter((f) => f.life > 0);
    this.savedT = Math.max(0, this.savedT - dt); this.hitT = Math.max(0, this.hitT - dt); this.blowT = Math.max(0, this.blowT - dt);
    if (this.callout) {
      this.callout.t = Math.max(0, this.callout.t - dt);
      this.callout.chainT = Math.max(0, this.callout.chainT - dt);
      if (this.callout.t <= 0 && this.callout.chainT <= 0) this.callout = null;
    }
    if (this.victory) {
      this.victory.t = Math.max(0, this.victory.t - dt);
      if (this.victory.t <= 0) this.victory = null;
    }
    // the site's line waits out a banner: the two stand in one band, one at a time
    if (this.sightT > 0 && !this.banners.length) { this.sightT -= bandDt; if (this.sightT <= 0) this.sightText = null; }
    const inv = g.inv, h = inv.held(), sig = h ? `${h.k}:${h.m ?? ''}` : '';
    if (inv.sel !== this.sel || sig !== this.heldSig) { this.sel = inv.sel; this.heldSig = sig; this.nameT = h ? NAME_S : 0; }
    else this.nameT = Math.max(0, this.nameT - dt);
    // a creature under the crosshair, looked for a few times a second
    if ((this.lookT -= dt) <= 0) {
      this.lookT = 0.1;
      const p = g.player, d = p.dir(V);
      const r = rayHitMobs(g.ents.mobs, p.x, p.y + p.eye, p.z, d.x, d.y, d.z, 6, 0.15, (m) => m.active && m.def.ai !== 'npc' && m.def.ai !== 'minion');
      this.mobLook = r ? { mob: r.m as never } : null;
    }
    // the marks in the world move with the camera: placed each frame, and the HUD built again only when one moved
    const m = this.hudModel();
    const stage = this.host.root.layout;
    if (this.blowSide && (this.blowSide.t -= dt) <= 0) this.blowSide = null;
    this.marks = this.visible ? worldMarks(g as never, g.gfx.camera, stage, dt, this.floats, m.listen, m.spots, this.blowSide?.a ?? null) : [];
    this.marksSig = this.marks.map((n) => `${n.x},${n.y},${n.read?.text ?? ''}`).join('|');
    if (m.elderUp !== this.elderSaid) {
      if (this.elderSaid) this.elderSaidAt.set(this.elderSaid, this.now);
      this.elderSaid = m.elderUp;
      if (m.elderUp) {
        const last = this.elderSaidAt.get(m.elderUp);
        if (last === undefined || this.now - last >= ELDER_SAID_S) {
          this.elderSaidAt.set(m.elderUp, this.now);
          this.sight(m.elderUp);
        }
      }
    }
    this.model = m; this.tickBoss(dt);
    this.view = null;
  }

  private model: ReturnType<typeof hudModel> | null = null;

  private hudModel(): ReturnType<typeof hudModel> {
    const g = this.g, p = g.player, now = performance.now(), held = g.inv.held(), boss = g.ents.boss();
    let trophyCount = 0;
    if (g.flags) {
      for (const def of BOSS_TROPHIES) if (isTrophyUnlocked(def, g.flags)) trophyCount++;
    }
    let relicCount = 0;
    if (g.inv?.acc) {
      for (const acc of g.inv.acc) if (acc) relicCount++;
    }
    let tacticalBoss: Parameters<typeof hudModel>[0]['tacticalBoss'] = null;
    if (boss && boss.def.boss) {
      const f = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      const phasesDef = boss.def.boss.phases;
      let hpPhase = 0;
      for (let i = 0; i < phasesDef.length; i++) if (f <= phasesDef[i].below) hpPhase = i;
      const dv = this.domainViewFor(boss.def.key);
      const domain = DOMAIN_BOSS_KEYS.has(boss.def.key) || !!dv?.active;
      const domainPhase = dv?.active && dv.phase >= 1 ? Math.max(0, Math.floor(dv.phase) - 1) : 0;
      const rawBoss = boss.boss as { phase?: number; posture?: number; staggered?: boolean } | null;
      const phase = Math.max(rawBoss?.phase ?? 0, hpPhase, domainPhase);
      const phases = Math.max(domain ? 2 : 1, phasesDef.length, phase + 1);
      const hasExplicit = rawBoss?.posture !== undefined || rawBoss?.staggered !== undefined;
      const staggered = hasExplicit && rawBoss?.staggered !== undefined ? !!rawBoss.staggered : this.bossStaggerT > 0;
      const posture = Math.max(0, Math.min(1, staggered ? 1 : (rawBoss?.posture !== undefined ? rawBoss.posture : this.bossPosture)));
      tacticalBoss = {
        key: boss.def.key,
        name: boss.def.boss.title ? `${boss.def.name}, ${boss.def.boss.title}` : boss.def.name,
        hpFrac: f,
        phase,
        phases,
        posture,
        staggered,
        domain,
      };
    }
    return hudModel({ rpg: g.rpg, buffs: g.stats.buffs, elders: g.ents.elder(), x: p.x, z: p.z, now, dim: g.dim, boss: boss ? boss.def.key : null,
      bossPos: boss ? { x: boss.x, z: boss.z, dim: g.dim } : null,
      tacticalBoss,
      worldEvent: g.eventSkyView,
      weather: g.weatherView?.state ?? null,
      combatCallout: this.callout && this.callout.t > 0
        ? { kind: this.callout.kind, remaining: this.callout.t / Math.max(0.01, this.callout.max), combo: this.callout.combo }
        : null,
      victoryCard: this.victory && this.victory.t > 0
        ? { ...this.victory.input, remaining: this.victory.t / Math.max(0.01, this.victory.max) }
        : null,
      pinnedRecipeId: getPinnedRecipeId(),
      inv: g.inv,
      trophyCount,
      wingEquipped: !!p.wing,
      mountActive: !!p.mount,
      relicCount,
      combatReady: {
        parryT: p.parryT,
        parryCd: p.parryCd,
        flaskCd: g.stats.salveCd,
        mountKey: p.mount?.key ?? null,
        mounted: Boolean(p.mount),
        inv: g.inv,
      },
      listen: { now, mobs: g.ents.mobs, world: g.world as never, x: p.x, y: p.y, z: p.z, sneaking: p.sneaking, held: held ? held.k : null, stats: g.stats } });
  }

  /** What each player is doing, for the list and the tags: from the snapshots, this client's own from their header. */
  private syncFlags(): void {
    const g = this.g, so = this.social, hd = g.ents.head, hf = hd ? hd.flags : 0;
    for (const m of so.members.values()) {
      if (m.self) { so.setFlags(m.slot, (hf & SELF_DEAD ? PF_DEAD : 0) | (hf & SELF_LOADING ? PF_LOADING : 0) | (hf & SELF_SLEEPING ? PF_SLEEP : 0)); continue; }
      const pv = g.ents.player(m.slot);
      so.setFlags(m.slot, pv && pv.active ? pv.flags : -1);
    }
  }

  // ---- what is drawn

  /** Cheap and honest: everything the HUD shows, in the units it is drawn in (WIRING 1.3). */
  private rev(): string {
    const g = this.g, st = g.stats, inv = g.inv, p = g.player, b = g.ents.boss(), eb = this.model?.elderBar;
    const half = (n: number, max: number) => Math.round((n / Math.max(1, max)) * 20);
    const dv = b ? this.domainViewFor(b.def.key) : null;
    const rawBoss = b?.boss as { phase?: number; rage?: number; posture?: number; staggered?: boolean } | null | undefined;
    const es = g.eventSkyView;
    const evSkySig = es?.active && isWorldEventId(es.eventId)
      ? `${es.eventId}:${Math.round(Math.max(0, Math.min(1, es.progress)) * 180)}`
      : '';
    const wx = g.weatherView?.state;
    const wxSig = wx ? `${wx.kind}:${Math.round(wx.intensity * 10)}` : '';
    const cbSig = this.callout && this.callout.t > 0
      ? `${this.callout.kind}:${this.callout.combo}:${Math.round((this.callout.t / Math.max(0.01, this.callout.max)) * 20)}`
      : '';
    const vcSig = this.victory && this.victory.t > 0
      ? `${this.victory.input.kind}:${this.victory.input.kind === 'boss' ? this.victory.input.bossKey : this.victory.input.tierKey}:${Math.round((this.victory.t / Math.max(0.01, this.victory.max)) * 20)}`
      : '';
    const bs = this.model?.buffStrip;
    const bsSig = bs && bs.badges.length > 0
      ? `${bs.badges.map((b) => `${b.id}:${Math.round(b.frac * 20)}:${b.flashing ? 1 : 0}`).join(',')}:${bs.overflow}:${bs.hasFlashing ? Math.floor(this.now * 4) : 0}`
      : '';
    const cr = this.model?.combatReady;
    const crSig = cr
      ? cr.pips.map((cp) => `${cp.state}:${cp.badge}:${Math.round(cp.frac * 20)}`).join(',')
      : '';
    return [
      inv.rev, inv.sel, getPinnedRecipeRev(), g.flags?.size ?? 0, !!p.mount, p.mount?.key ?? '', Math.round(p.parryT * 10), Math.round(p.parryCd * 4), crSig, bsSig, half(st.hp, st.maxHp), half(st.hunger, 20), half(st.mana, st.maxMana), st.level, Math.floor((st.xp / st.xpNeeded()) * 18), Math.round(st.d.def ?? 0), inv.coins,
      Math.round(st.salveCd * 2), Math.round(g.recallT), b ? `${Math.round((b.hp / Math.max(1, b.maxHp)) * 180)}:${Math.round(this.bossWas * 180)}:${b.boss?.phase ?? 0}:${dv?.active ? dv.phase : 0}:${Math.round((b.boss?.rage ?? 0) * 10)}:${Math.round((rawBoss?.posture ?? this.bossPosture) * 60)}:${(rawBoss?.staggered ?? this.bossStaggerT > 0) ? 1 : 0}` : -1, eb ? `${eb.name}:${Math.round((eb.life / Math.max(1, eb.most)) * 180)}` : '', g.event.a ?? '', g.event.k, evSkySig, wxSig, cbSig, vcSig,
      Math.round(deg(p.yaw) * 84 / 69), Math.floor(g.clock * 24 * 60), this.toasts.map((t) => t.key + t.title).join('/'), this.feed.map((f) => f.n).join(','), this.banners[0]?.title ?? '',
      this.social.rosterRev, this.social.chatRev, g.rpg.rev.held, g.rpg.rev.asks, g.rpg.rev.ps, g.rpg.rev.elders, g.rpg.rev.stones, g.rpg.rev.pylons, g.rpg.rev.landmarks, g.rpg.rev.town,
      (this.model?.compassPips ?? []).map((cp) => `${cp.kind}:${Math.round(cp.deg)}`).join(','),
      g.quests.tracker().key, g.quests.tracker().have, g.awakening ? `${g.awakening.act}:${g.awakening.done}:${g.awakening.total}:${g.awakening.next}` : '',
      this.nameT > 0, this.savedT > 0, this.hitT > 0, this.crit, Math.ceil(this.blowT / 0.15), Math.ceil(this.gate.a * 3), this.gate.gold, this.sightText ?? '', this.prompt ?? '',
      this.targetSig(), st.dead, this.visible, !!this.host.window, JSON.stringify(this.host.windowRect()), this.chat.isOpen, this.roster.shown, this.marksSig, Math.floor(this.now), this.seen.size,
      [...st.buffs.entries()].map(([k, t]) => k + ':' + Math.ceil(t)).join(','),
      p.wing ? Math.round((p.wingFuel / Math.max(0.1, p.wing.time)) * 20) : -1, p.dash && p.dashCd > 0 ? Math.round((1 - p.dashCd / p.dash.cd) * 16) : -1, p.gliding, Math.round((g.resCharge ?? 0) / 2), (g.resCharge ?? 0) >= 100, Math.round((g.concerto ?? 0) / 2), (g.concerto ?? 0) >= 100, g.activeSkill ?? '', g.activeSkillCount ?? 0, Math.ceil((g.activeSkillCd ?? 0) * 4),
    ].join('|');
  }

  private targetSig(): string {
    const t = this.mobLook ?? this.target;
    if (!t) return '';
    return 'block' in t ? `b${t.block}` : `m${t.mob.id}:${Math.round((t.mob.hp / Math.max(1, t.mob.maxHp)) * 40)}`;
  }

  private build(ui: Ui): HudView {
    const g = this.g, st = g.stats, inv = g.inv, p = g.player;
    st.sync(inv);
    const m = this.model ?? this.hudModel();
    const view: HudView = {
      hidden: !this.visible || !g.ready,
      covered: !!this.host.window, cover: this.host.windowRect(),
      fallen: st.dead,
      compass: { heading: deg(-p.yaw), marks: this.compassMarks(m.askPips, m.compassPips), night: this.night(), place: this.place(), winds: [0, 2, 4, 6].map((i) => WINDS[i]()) },
      bars: this.bars(m),
      worldEvent: this.worldEvent(m),
      weather: m.weather ? { kind: m.weather.kind, label: m.weather.label, shortLabel: m.weather.shortLabel, intensity: m.weather.intensity, severe: m.weather.severe } : null,
      combatCallout: m.combatCallout
        ? { kind: m.combatCallout.kind, label: m.combatCallout.label, shortLabel: m.combatCallout.shortLabel, remaining: m.combatCallout.remaining, combo: m.combatCallout.combo }
        : null,
      victoryCard: !this.roster.shown && m.victoryCard
        ? {
            kind: m.victoryCard.kind,
            headerTag: m.victoryCard.headerTag,
            title: m.victoryCard.title,
            subtitle: m.victoryCard.subtitle,
            detailLine: m.victoryCard.detailLine,
            badge: m.victoryCard.badge,
            gradeLetter: m.victoryCard.gradeLetter,
            accent: m.victoryCard.accent,
            remaining: m.victoryCard.remaining,
          }
        : null,
      pinnedCraft: !this.roster.shown && m.pinnedCraft
        ? {
            outKey: m.pinnedCraft.outKey,
            outName: m.pinnedCraft.outName,
            stationName: m.pinnedCraft.stationName,
            canCraft: m.pinnedCraft.canCraft,
            metCount: m.pinnedCraft.metCount,
            totalCount: m.pinnedCraft.totalCount,
            ingredients: m.pinnedCraft.ingredients.map((ing) => ({
              name: ing.name,
              have: ing.have,
              need: ing.need,
              enough: ing.enough,
            })),
            readyLabel: tx('ui.core:pin_ready'),
            headerLabel: tx('ui.core:pin_head'),
          }
        : null,
      buffStrip: !this.roster.shown && m.buffStrip.badges.length > 0
        ? {
            badges: m.buffStrip.badges.map((b) => ({
              id: b.id,
              tag: b.tag,
              accent: b.accent,
              frac: b.frac,
              flashing: b.flashing,
              timeText: b.timeText,
            })),
            overflow: m.buffStrip.overflow,
          }
        : null,
      combatReady: !this.roster.shown && m.combatReady.pips.length > 0
        ? {
            pips: m.combatReady.pips.map((cp) => ({
              key: cp.key,
              tag: cp.tag,
              keyHint: cp.keyHint,
              state: cp.state,
              frac: cp.frac,
              badge: cp.badge,
              accent: cp.accent,
              label: cp.label,
            })),
          }
        : null,
      look: st.dead ? null : this.look(),
      prompt: this.prompt === tx('prompt:take_control') ? this.prompt : null,
      // the roster held with Tab covers the band under the readout too
      sight: this.banners.length || this.roster.shown ? null : this.sightText,
      // the roster held with Tab covers the right column: the crew, the Guide's step and the toasts make way (5.24)
      crew: this.roster.shown ? null : this.crew(),
      states: this.states(),
      tracker: this.roster.shown ? null : this.tracker(),
      // under a window only what the window's own work said is shown over it; "New in Known" waits for the world
      toasts: this.roster.shown || st.dead ? [] : (this.host.window ? this.toasts.filter((t) => !t.known) : this.toastOrder()).slice(0, 2),
      banner: this.banners[0] ? { frame: this.banners[0].frame, title: this.banners[0].title, line: this.banners[0].line || undefined, colour: lineOf(this.banners[0].frame) } : null,
      feed: this.feed.map((f) => ({ text: tx('toast:pickup', { n: f.n, item: f.name, total: f.total }), short: tx('ui.core:pickup_short', { n: f.n, item: f.name }), c: f.c, name: f.name })),
      saved: this.savedT > 0 ? tx('hud:saved') : null,
      chat: this.chat.isOpen ? null : chatLines(this.social, this.seen, this.now),
      entry: this.chat.isOpen,
      hit: (this.hitT > 0 ? (this.crit ? 'crit' : 'hit') : 'none') as HitLook,
      held: this.held(),
      defence: String(Math.round(st.d.def ?? 0)), lees: String(inv.coins),
      life: { now: st.hp, max: st.maxHp, mending: false, shake: false },
      hunger: { now: st.hunger, max: 20 }, arm: { now: st.mana, max: st.maxMana },
      level: String(st.level), practice: st.xp / Math.max(1, st.xpNeeded()),
      hotbar: this.hotbar(),
      wash: { blow: this.blowT > 0.3 ? 2 : this.blowT > 0 ? 1 : 0, gate: Math.ceil(this.gate.a * 3) as 0 | 1 | 2 | 3, gold: this.gate.gold },
      mobility: this.mobility(),
      marks: this.marks,
    };
    void ui;
    this.view = view;
    return view;
  }

  private compassMarks(asks: { x: number; z: number }[], pips: DirectionalCompassPip[] = []): CompassMark[] {
    const g = this.g, p = g.player, yaw = p.yaw, out: CompassMark[] = [];
    const at = (x: number, z: number): number => deg(-p.yaw) + deg(bearing(p.x, p.z, yaw, x, z));
    const far = (x: number, z: number) => Math.abs(x - p.x) >= 3 || Math.abs(z - p.z) >= 3;
    const sp = g.spawn, hx = sp ? sp[0] + 0.5 : g.worldSpawn[0] + 0.5, hz = sp ? sp[2] + 0.5 : g.worldSpawn[1] + 0.5;
    if (g.dim === 0 && far(hx, hz)) out.push({ kind: 'bed', deg: at(hx, hz) });
    const da = g.deathAt;
    if (da && da[0] === g.dim && far(da[1] + 0.5, da[3] + 0.5)) out.push({ kind: 'fell', deg: at(da[1] + 0.5, da[3] + 0.5) });
    const tg = g.quests.target;
    if (tg && far(tg[0] + 0.5, tg[1] + 0.5)) out.push({ kind: 'guide', deg: at(tg[0] + 0.5, tg[1] + 0.5) });
    const so = this.social;
    for (const f of so.members.values()) {
      if (f.self || f.dim !== so.dim || !f.placed) continue;
      const v = g.ents.player(f.slot), fx = v ? v.x : f.x, fz = v ? v.z : f.z;
      if (far(fx, fz)) out.push({ kind: 'friend', seat: (f.slot % 8) + 1, deg: at(fx, fz) });
    }
    for (const q of so.pings) if (far(q.x, q.z)) out.push({ kind: 'ping', seat: (q.slot % 8) + 1, deg: at(q.x, q.z) });
    for (const q of asks) if (far(q.x, q.z)) out.push({ kind: 'ask', deg: at(q.x, q.z) });
    for (const cp of pips) out.push({ kind: cp.kind, deg: cp.deg });
    return out;
  }

  /** The night's compartment: shown at night, as which night of the moon's eight it is. */
  private night(): { n: number; of: number } | null {
    const t = this.g.clock % 1;
    return t > 0.5 && t < 0.98 ? { n: (Math.floor(this.g.clock) % 8) + 1, of: 8 } : null;
  }

  /** The place line under the compass, only while the setting Coordinates is on (H2): "x -104  y 64  z 2210", the
   *  three written apart by two spaces, which the text itself may not hold. */
  private place(): string | undefined {
    if (!this.g.cfg.settings.coords) return undefined;
    const p = this.g.player;
    return [tx('ui.core:coord_x', { n: Math.floor(p.x) }), tx('ui.core:coord_y', { n: Math.floor(p.y) }), tx('ui.core:coord_z', { n: Math.floor(p.z) })].join('  ');
  }

  private bars(m: ReturnType<typeof hudModel>): HudView['bars'] {
    const g = this.g, out: HudView['bars'] = [];
    const b = g.ents.boss();
    if (b && b.def.boss) {
      const bar = this.bossEntry(b, m);
      out.push(bar);
    }
    const e = m.elderBar;
    if (e) out.push({ name: e.name, f: e.most > 0 ? e.life / e.most : 0, elder: true });
    const ev = g.event;
    // A raid's count is told by its strip alone, a segment to each pack (5.18): "Night raid 0/10" said it twice.
    if (ev.a) out.push({ name: eventLabel(ev), f: eventProgress(ev, g.clock), event: ev.a === 'moon' ? 'violet' : 'blood', segments: ev.a === 'raid' && ev.g >= 2 && ev.g <= 20 ? ev.g : undefined });
    for (const h of m.held) out.push({
      name: joined(h.stone, h.sitter), f: h.hand / 100, event: 'arm',
      roads: { n: h.roads.reduce((a, r) => a + r.pending, 0), here: h.roads.some((r) => r.here) },
    });
    return out;
  }

  private look(): Omit<ReadoutOpts, 'cx' | 'y'> | null {
    const g = this.g, t = this.mobLook ?? this.target;
    if (!t || g.paused) return null;
    const pr = this.prompt, i = pr ? pr.indexOf(': ') : -1;
    const use = i > 0 ? pr!.slice(i + 2) : undefined, said = i < 0 && pr && pr !== tx('prompt:take_control') ? pr : undefined;
    if ('mob' in t) {
      const mv = t.mob, npc = mv.def.ai === 'npc';
      // the use is the verb alone: the name stands on the first row, and "trade with Kammār" said it twice
      const verb = use ? tx(npcOf(mv.def.key) ? 'ui.core:trade' : 'ui.core:speak') : undefined;
      return { icon: npc ? 'mark:peoples' : 'mark:creatures', name: mv.def.name, life: npc ? undefined : mv.hp / Math.max(1, mv.maxHp), hostile: !npc, use: npc ? verb : undefined, key: '{rmb}' };
    }
    const b = BLOCKS[t.block];
    if (!b) return null;
    const icon = ITEMS.has(b.key) ? b.key : 'mark:picture';
    if (b.use === 'fitted') {
      const held = g.inv.held(), k = held?.k;
      const can = !!k && (GREAT_REMAINS.includes(k) || !!item(k).tags?.includes('elder'));
      // With remains in hand the press is the whole message: a bare "will do" beside the cap said nothing of what.
      return can ? { icon, name: b.name, use: tx('ui.core:fitted_can'), key: '{rmb}' }
        : { icon, name: b.name, line: tx('ui.core:fitted_cannot'), refusal: true };
    }
    return { icon, name: b.name, line: said, refusal: !!said, use, key: '{rmb}' };
  }

  private crew(): Member[] | null {
    const g = this.g, so = this.social, p = g.player, out: Member[] = [];
    for (const m of so.list()) {
      if (m.self) continue;
      const pv = g.ents.player(m.slot), state = so.state(m);
      // no `worst`: a friend's states are not on the wire, so the crew row draws no state mark for them
      out.push({ seat: (m.slot % 8) + 1, name: m.name, life: state === 'fallen' ? 0 : pv ? pv.hp : 1, place: '', level: m.level ?? 0, bars: 3, away: state === 'away' || state === 'loading',
        metres: m.placed && m.dim === so.dim ? Math.round(Math.hypot(m.x - p.x, m.z - p.z)) : undefined });
    }
    return out.length ? out : null;
  }

  private states(): StateFrame[] {
    const g = this.g;
    return soonestFirst(statesModel({ buffs: g.stats.buffs, rpg: g.rpg }))
      .filter((s) => s.icon)
      .map((s) => ({
        icon: stateIcon(s.key, s.icon),
        good: !s.bad,
        seconds: s.seconds === null ? null : Math.ceil(s.seconds),
        stacks: s.stacks ?? undefined,
        accent: s.accent,
        tag: s.tag,
      }));
  }

  private tracker(): HudView['tracker'] {
    const aw = this.g.awakening;
    if (aw && aw.next) {
      const actId = 'awakening.act:act' + aw.act;
      const titleId = 'awakening.title:' + aw.next;
      if (hasText(titleId)) {
        const prefix = hasText(actId) ? tx(actId) + ': ' : '';
        return { step: prefix + tx(titleId), have: tx('ui.core:of', { n: aw.done, of: aw.total }), progress: { frac: aw.done / Math.max(1, aw.total), act: aw.act } };
      }
    }
    const q = this.g.quests.tracker();
    if (!q.title) return null;
    return { step: q.title, have: q.need > 0 ? tx('ui.core:of', { n: q.have, of: q.need }) : '' };
  }

  private mobility(): HudView['mobility'] {
    const p = this.g.player;
    const wing = p.wing && (!p.onGround || p.wingFuel < p.wing.time - 0.02) ? Math.max(0, Math.min(1, p.wingFuel / p.wing.time)) : null;
    const dash = p.dash && p.dashCd > 0.02 ? Math.max(0, Math.min(1, 1 - p.dashCd / p.dash.cd)) : null;
    const rc = this.g.resCharge ?? 0;
    const res = rc > 0 ? Math.max(0, Math.min(1, rc / 100)) : null;
    const skDef = this.g.activeSkill ? activeSkillOf(this.g.activeSkill) : undefined;
    const skillCd = Math.max(0, this.g.activeSkillCd ?? 0), skill = skDef ? Math.max(0, Math.min(1, 1 - skillCd / Math.max(0.1, skDef.cd))) : null;
    const cc = this.g.concerto ?? 0;
    const concerto = cc > 0 ? Math.max(0, Math.min(1, cc / 100)) : null;
    return wing !== null || dash !== null || res !== null || skill !== null || concerto !== null ? { wing, dash, res, skill, skillCd: skDef ? skillCd : undefined, skillCount: this.g.activeSkillCount ?? 0, skillIcon: skDef?.scrollKey, concerto } : null;
  }

  private held(): { text: string; c: Colour } | null {
    const inv = this.g.inv, h = inv.held();
    if (!h) return null;
    const c = GRADES[Math.max(0, Math.min(6, itemRarity(h)))].dark;
    if (item(h.k).weapon?.ammo) {
      // a bow keeps its name up with the arrows it will loose next
      const a = inv.findTagged('arrow');
      return { text: joined(itemName(h), a < 0 ? tx('hud:no_arrows') : tx('tip:stack', { item: item(inv.slots[a]!.k).name, n: inv.count(inv.slots[a]!.k) })), c };
    }
    return this.nameT > 0 ? { text: itemName(h), c } : null;
  }

  private hotbar(): HudView['hotbar'] {
    const g = this.g, inv = g.inv, st = g.stats;
    const cells: HudView['hotbar']['cells'] = [], cooling: (number | undefined)[] = [];
    for (let i = 0; i < HOTBAR; i++) {
      const s = inv.slots[i];
      cells.push(s ? { icon: s.k, n: s.n } : null);
      const d = s ? item(s.k) : null, cd = d ? (d.heal && !d.food ? Math.min(1, st.salveCd / 9) : d.use === 'recall' ? Math.min(1, g.recallT / 30) : 0) : 0;
      cooling.push(cd > 0 ? Math.round(cd * 20) / 20 : undefined);
    }
    return { cells, chosen: inv.sel, cooling, keys: cells.map((c) => c?.icon ?? null) };
  }

  private worldEvent(m: ReturnType<typeof hudModel>): WorldEventHud | null {
    const ev = m.worldEvent;
    if (!ev) return null;
    const key = 'ui.core:wev.' + ev.id;
    return {
      id: ev.id,
      name: tx(key),
      progress: ev.progress,
      remainingSec: ev.remainingSec,
      tag: ev.tag || undefined,
      waveTag: m.tactical.worldEvent?.waveTag || undefined,
    };
  }

  private domainViewFor(key: string): { readonly active: boolean; readonly phase: number; readonly atkState?: number } | null {
    const g = this.g;
    if (key === 'b_eclipse' || key === 'b_moonsword') return g.moonswordView ?? null;
    if (key === 'b_tempest') return g.tempestView ?? null;
    if (key === 'b_ignis') return g.solarView ?? null;
    if (key === 'b_glacies') return g.frostView ?? null;
    if (key === 'b_void' || key === 'b_void_sovereign') return g.voidView ?? null;
    const views = [g.moonswordView, g.tempestView, g.solarView, g.frostView, g.voidView];
    return views.find((v) => v?.active) ?? null;
  }

  private tickBoss(dt: number): void {
    const boss = this.g.ents.boss();
    if (boss && boss.def.boss) {
      const f = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      if (boss.def.key !== this.bossKey || f > this.bossWas + 0.01) {
        const changed = boss.def.key !== this.bossKey;
        this.bossKey = boss.def.key; this.bossWas = f; this.bossLastF = f; this.bossHoldT = 0;
        if (changed) { this.bossPosture = 0; this.bossPostureHoldT = 0; this.bossStaggerT = 0; }
      } else {
        const dmgDelta = this.bossLastF - f;
        if (dmgDelta > 0.004) this.bossHoldT = 0.28;
        if (dmgDelta > 0.002 && this.bossStaggerT <= 0) {
          const gain = Math.min(0.42, dmgDelta * 3.6 + 0.04);
          this.bossPosture = Math.min(1, this.bossPosture + gain);
          this.bossPostureHoldT = 2.5;
          if (this.bossPosture >= 1) this.bossStaggerT = 2.8;
        }
        this.bossLastF = f;
        if (f < this.bossWas - 0.002) {
          if (this.bossHoldT > 0) this.bossHoldT = Math.max(0, this.bossHoldT - dt);
          else this.bossWas = Math.max(f, this.bossWas - dt * 0.55);
        } else this.bossWas = f;
      }
      if (this.bossStaggerT > 0) {
        this.bossStaggerT = Math.max(0, this.bossStaggerT - dt);
        if (this.bossStaggerT === 0) { this.bossPosture = 0; this.bossPostureHoldT = 0; }
      } else if (this.bossPosture > 0) {
        if (this.bossPostureHoldT > 0) this.bossPostureHoldT = Math.max(0, this.bossPostureHoldT - dt);
        else this.bossPosture = Math.max(0, this.bossPosture - dt * 0.14);
      }
    } else if (this.bossKey) {
      this.bossKey = ''; this.bossWas = 0; this.bossLastF = 1; this.bossHoldT = 0;
      this.bossPosture = 0; this.bossPostureHoldT = 0; this.bossStaggerT = 0;
    }
    const rawBoss = boss?.boss as { staggered?: boolean } | null | undefined;
    const nowStaggered = !!(boss && boss.def.boss && (rawBoss?.staggered !== undefined ? rawBoss.staggered : this.bossStaggerT > 0));
    if (nowStaggered && !this.wasBossStaggered) this.combatCallout('stagger');
    this.wasBossStaggered = nowStaggered;
  }

  private bossEntry(b: NonNullable<ReturnType<HudGame['ents']['boss']>>, m: ReturnType<typeof hudModel>): HudView['bars'][number] {
    const f = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
    const phasesDef = b.def.boss!.phases;
    const marks = phasesDef.filter((ph) => ph.below > 0 && ph.below < 1).map((ph) => ph.below);
    let hpPhase = 0;
    for (let i = 0; i < phasesDef.length; i++) if (f <= phasesDef[i].below) hpPhase = i;
    const dv = this.domainViewFor(b.def.key);
    const domain = DOMAIN_BOSS_KEYS.has(b.def.key) || !!dv?.active;
    const domainPhase = dv?.active && dv.phase >= 1 ? Math.max(0, Math.floor(dv.phase) - 1) : 0;
    const rawBoss = b.boss as { phase?: number; rage?: number; posture?: number; staggered?: boolean } | null;
    const phase = Math.max(rawBoss?.phase ?? 0, hpPhase, domainPhase);
    const phases = Math.max(domain ? 2 : 1, phasesDef.length, phase + 1);
    const rage = Math.max(rawBoss?.rage ?? 0, phase > 0 ? Math.min(1, phase / Math.max(1, phases - 1)) : 0);
    const was = this.bossKey === b.def.key && this.bossWas > f + 0.004 ? this.bossWas : undefined;
    const hasExplicit = rawBoss?.posture !== undefined || rawBoss?.staggered !== undefined;
    const showPosture = domain || phase >= 1 || hasExplicit;
    const staggered = hasExplicit && rawBoss?.staggered !== undefined ? !!rawBoss.staggered : this.bossStaggerT > 0;
    const posture = showPosture
      ? Math.max(0, Math.min(1, staggered ? 1 : (rawBoss?.posture !== undefined ? rawBoss.posture : this.bossPosture)))
      : undefined;
    const staggerLabel = m.tactical.boss?.staggerLabel ?? tx('ui.core:boss_stagger');
    const phaseStageLabel = showPosture ? m.tactical.boss?.phaseLabel : undefined;
    return {
      name: b.def.boss!.title ? `${b.def.name}, ${b.def.boss!.title}` : b.def.name,
      f, was, marks, growth: m.bossMarks || undefined,
      phase, phases, rage,
      domain: domain || undefined,
      posture,
      staggered: showPosture && staggered ? true : undefined,
      staggerLabel: showPosture ? staggerLabel : undefined,
      phaseStageLabel,
    };
  }
}

export { measure };
