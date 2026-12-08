// Chat, the roster, and the marks in the world (lane C, docs/ui/WIRING.md 2.2, 3.6): chat's lines with it closed and
// its entry open, the roster held with Tab, and every mark placed in the world from the camera each frame.
import * as THREE from 'three';
import { type ChatLine as SocialLine, type Social, bearing, realmName, stateWord } from '../../client/social';
import { tx } from '../../core/text';
import { chatLine } from '../../sim/actions';
import { raycast, newRayHit } from '../../sim/physics';
import { PING } from '../kit/art/marks';
import { type PixelMap, coded } from '../kit/pixmap';
import { TEXT } from '../kit/font/face';
import { centreX, measure } from '../kit/font/measure';
import type { Node, Ui } from '../kit/node';
import { type Colour, SEATS } from '../kit/palette';
import { type ChatLine, type Member, type RosterWords, chat, chatDepth, nameTag, ping, roster, tagPip } from '../kit/parts/plates';
import type { Layout } from '../kit/scale';
import { chatBottom, chatWrap } from '../kit/screens/play/hudview';
import type { PlayHost } from './host';
import { TAG_NEAR, TAG_R, tagFill, tagSight, tagText } from './tags';
import { toneOf } from './tones';

/** Lines shown with chat closed, and the seconds a line stays once it has come. */
const SHOWN = 8, STAY = 12;

/** The chat lines H11 draws with chat closed: those come in the last twelve seconds, at most eight, as the kit writes
 *  them (a player's in their seat's colour, the world's in grey after the cairn). */
export function chatLines(so: Social, seen: Map<number, number>, now: number): ChatLine[] {
  const out: ChatLine[] = [];
  for (const l of so.lines.slice(-SHOWN)) {
    let t = seen.get(l.n);
    if (t === undefined) { t = now; seen.set(l.n, t); }
    if (now - t > STAY) continue;
    out.push(lineOf(so, l));
  }
  if (seen.size > 200) for (const k of [...seen.keys()].slice(0, 100)) seen.delete(k);
  return out;
}

/** A line as chat draws it: on one line, a stack of marks cut to four, as the host tells every line (a line put in this
 *  page's log that no host cut would otherwise wrap into more rows than chat shows, and chat would show nothing). */
function lineOf(so: Social, l: SocialLine): ChatLine {
  const text = chatLine(l.text) ?? '';
  if (l.kind === 'chat') return { seat: (l.slot % 8) + 1, from: l.name || so.member(l.slot)?.name || '', text };
  return { text };
}

/** What the HUD and the game ask of chat open (the names the old web line had, so the game's calls stand). */
export interface ChatEntry {
  readonly isOpen: boolean;
  /** performance.now() of the last close: a window blur that closed the entry is still "typing" to whoever asks just after. */
  readonly closedAt: number;
  open(prefix?: string): void;
  close(): void;
  update(dt: number): void;
}

const ENTRY = 'field:chat';
/** Lines of what was sent kept for Up and Down. */
const SENT_MAX = 30;

/**
 * Chat open ("Chat, open"; 5.23): the last twelve lines over the entry, both in chat's own column, on the `over` layer.
 * It takes the keys through the kit's field and not the pointer (WIRING 1.1). Enter sends and closes; Esc closes and
 * throws the text away, a blur keeps it for the next time; Up and Down walk what was sent; a line starting with / goes to the game as a command
 * (Social.submit hands it to g.cmd). The field's own input sends Enter, Tab and Esc to the root alone, and the host's
 * route lets every key of a field pass, so the keys chat answers are taken here, on the window, before the input sees them.
 */
class ChatOpen implements ChatEntry {
  isOpen = false;
  closedAt = -1e9;
  private sent: string[] = [];
  private walk = -1;
  private kept = '';
  private input: HTMLElement | null = null;
  private built = 0;

  /** Rows wheeled back from the newest. */
  private back = 0;
  /** Sent over a window: the lines after line `from` stand over it until `until` (performance.now) or the window closes,
   *  since the HUD that shows them with chat closed is not drawn under a window. */
  private after: { from: number; until: number } | null = null;

  constructor(private host: PlayHost, private so: Social, private opened: () => void, private closed: () => void) {
    window.addEventListener('keydown', (e) => this.key(e), true);
    // the wheel walks the whole history while chat is open, three rows a notch
    window.addEventListener('wheel', (e) => {
      if (!this.isOpen || !e.deltaY) return;
      const st = this.host.root.layout.stage, depth = chatDepth(this.so.lines.map((l) => lineOf(this.so, l)), chatWrap(st.w));
      this.back = Math.max(0, Math.min(Math.max(0, depth - 12), this.back + (e.deltaY < 0 ? 3 : -3)));
      this.built++;
    }, { capture: true, passive: true });
  }

  open(prefix = ''): void {
    if (this.isOpen) return;
    this.isOpen = true; this.walk = -1; this.back = 0; this.after = null;
    const start = prefix || this.kept;
    this.kept = '';
    this.host.over('chat', { name: 'chat', build: (ui) => this.build(ui, start), rev: () => `${this.built}|${this.so.chatRev}` });
    this.opened();
    // built now, so the field takes focus at once and keys pressed right after the opening one land in it
    this.host.root.step();
    this.set(start);
    const inp = document.activeElement as HTMLElement | null;
    if (inp && inp.tagName === 'INPUT' && inp !== this.input) {
      this.input = inp;
      // a press on the world, or the window losing focus, takes the input's focus away: chat closes with it, keeping its text
      inp.addEventListener('blur', () => { if (this.isOpen && this.host.root.focused() === ENTRY) this.close(true); });
    }
  }

  close(keep = false): void {
    if (!this.isOpen) return;
    const v = this.value();
    this.isOpen = false; this.closedAt = performance.now();
    this.kept = keep ? v : '';
    if (this.host.root.focused() === ENTRY) this.host.root.focusOn(null);
    this.host.over('chat', null);
    this.closed();
  }

  update(_dt: number): void {
    // open, the over layer rebuilds on chatRev; the lines kept after a send over a window leave with it, or in 8 s
    if (this.after && !this.isOpen && (!this.host.window || performance.now() > this.after.until)) { this.after = null; this.host.over('chat', null); }
  }

  /** Chat's column over a window: on the side of the window with more room, 4 clear of its slabs, so it never covers a
   *  slot or a row (open over the pack it ran to x 234 across the pack's first column, over the body's rows); with less
   *  than 96 on either side it keeps its own column, opaque, over what it must. Its left edge and width. */
  private column(ui: Ui): { x: number; w: number } {
    const st = ui.layout.stage, W = chatWrap(st.w) + 3, r = this.host.windowRect();
    if (!r) return { x: st.x + 4, w: W };
    const left = r.x - st.x - 8, right = st.x + st.w - (r.x + r.w) - 8;
    if (Math.max(left, right) < 96) return { x: st.x + 4, w: W };
    return left >= right ? { x: st.x + 4, w: Math.min(W, left) } : { x: r.x + r.w + 4, w: Math.min(W, right) };
  }

  private value(): string { return this.host.root.field(ENTRY)?.value ?? ''; }

  /** Puts a value in the field and its caret at the end, and gives it focus. */
  private set(v: string): void {
    const f = this.host.root.field(ENTRY);
    if (f) { f.value = v; f.start = f.end = v.length; }
    this.host.root.focusOn(ENTRY);
  }

  private key(e: KeyboardEvent): void {
    if (!this.isOpen || (e.target as HTMLElement | null) !== this.input) return;
    if (e.key === 'Enter') {
      const t = this.value();
      if (t.trim()) { this.sent.push(t); if (this.sent.length > SENT_MAX) this.sent.shift(); }
      const from = this.so.lines.length ? this.so.lines[this.so.lines.length - 1].n : -1;
      this.close();
      this.so.submit(t);
      if (t.trim() && this.host.window && !t.startsWith('/')) this.keepOver(from);
    } else if (e.key === 'Escape') {
      // Esc throws the line away: a '/' left in it would send the next line as a command
      this.close();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (this.sent.length) {
        this.walk = e.key === 'ArrowUp' ? (this.walk < 0 ? this.sent.length - 1 : Math.max(0, this.walk - 1)) : this.walk < 0 ? -1 : this.walk + 1;
        if (this.walk >= this.sent.length) this.walk = -1;
        this.set(this.walk < 0 ? '' : this.sent[this.walk]);
      }
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  /** After a send over a window: what came since `from` (the line sent, once the host echoes it, and any answer) stands
   *  where the newest closed line stands, opaque, in the column clear of the slabs. */
  private keepOver(from: number): void {
    this.after = { from, until: performance.now() + 8000 };
    const so = this.so;
    this.host.over('chat', {
      name: 'chat',
      build: (ui) => {
        const st = ui.layout.stage, c = this.column(ui);
        const lines = chat({ x: 0, bottom: chatBottom(st.w, st.h), lines: so.lines.filter((l) => l.n > (this.after?.from ?? Infinity)).map((l) => lineOf(so, l)), wrap: c.w - 3, solid: true });
        return { id: 'chat', x: c.x, y: 0, w: c.w, h: chatBottom(st.w, st.h), takes: false, kids: [lines] };
      },
      rev: () => `${so.chatRev}`,
    });
  }

  private build(ui: Ui, start: string): Node {
    const st = ui.layout.stage, so = this.so;
    const c = this.column(ui), entryBottom = chatBottom(st.w, st.h), W = c.w, wrapAt = W - 3;
    const lines = chat({ x: 0, bottom: entryBottom - 14 - 2, lines: so.lines.map((l) => lineOf(so, l)), open: true, wrap: wrapAt, back: this.back, solid: !!this.host.windowRect() });
    const value = (): string => ui.field(ENTRY)?.value ?? start;
    let typedAt = ui.t;
    const entry: Node = {
      id: ENTRY, x: 0, y: entryBottom - 14, w: W, h: 14, focus: true,
      field: { value: start, limit: 200, textX: 4 },
      anim: true,
      read: { field: { value: value(), placeholder: '', password: false } },
      paint: (s) => {
        const f = ui.field(ENTRY), v = f?.value ?? start, end = f ? f.end : v.length;
        s.fill(0, 0, W, 14, 'root.3');
        s.fill(1, 1, W - 2, 12, 'root.0');
        const caretAt = end ? measure(v.slice(0, end)) + 1 : 0;
        const scroll = Math.max(0, caretAt - (W - 9));
        s.clip(2, 1, W - 4, 12);
        if (f && f.start !== f.end) {
          const a = Math.min(f.start, f.end), b = Math.max(f.start, f.end);
          const xa = a ? measure(v.slice(0, a)) + 1 : 0, xb = measure(v.slice(0, b));
          s.fill(4 + xa - scroll, 2, Math.max(1, xb - xa), 10, 'arm.dk');
        }
        s.text(v, 4 - scroll, 2, 'salt', true);
        // solid while typing, blinking once the keys rest
        if (ui.t - typedAt < 0.6 || Math.floor(ui.t * 2) % 2 === 0) s.fill(4 + caretAt - scroll, 2, 1, 10, 'salt');
        s.unclip();
      },
      on: { text: (f) => { if (entry.read?.field) entry.read.field.value = f.value; typedAt = ui.t; ui.wake(); } },
    };
    return { id: 'chat', x: c.x, y: 0, w: W, h: entryBottom, takes: false, kids: [lines, entry] };
  }
}

/** The chat entry, drawn by the kit on the host's `over` layer. */
export function chatEntry(host: PlayHost, so: Social, opened: () => void, closed: () => void): ChatEntry {
  return new ChatOpen(host, so, opened, closed);
}

/** What the HUD and the key table ask of the roster. */
export interface RosterMount { readonly shown: boolean; show(on: boolean): void; update(dt: number): void }

/** What the roster reads of the game beyond the social mirror: a friend's life from the snapshots (0 to 1, null when
 *  their body is not in view), and one's own level and life from one's own stats, which the friend record holds stale. */
export interface RosterReads {
  where: () => { x: number; z: number };
  server: () => string;
  life: (slot: number) => number | null;
  mine: () => { level: number; life: number };
}

/** The wind from here toward dx, dz: north is -z, as on the compass. */
const WINDS = ['realm:dir.e', 'realm:dir.se', 'realm:dir.s', 'realm:dir.sw', 'realm:dir.w', 'realm:dir.nw', 'realm:dir.n', 'realm:dir.ne'];
const wind = (dx: number, dz: number): string => tx(WINDS[((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8]);

const rosterWords = (): RosterWords => ({
  where: tx('ui.crew:roster_where'), level: tx('ui.crew:roster_level'), far: tx('ui.crew:roster_far'),
  away: tx('hud:roster.state.away'), here: tx('hud:roster.you'), lost: tx('ui.crew:roster_lost'), elsewhere: tx('ui.crew:roster_elsewhere'),
  of: (n) => (n <= 1 ? tx('hud:roster.alone') : tx('hud:roster.count', { n })), metres: (n) => tx('hud:dist.m', { n }),
});

/**
 * The roster (5.24) while Tab is held: every one online on a plain dark plate centred on the stage at y 30, on the
 * `over` layer. It takes no pointer and no focus. Distances change all the time: built again twice a second, or at once
 * when someone joins, leaves or changes realm.
 */
class Roster implements RosterMount {
  shown = false;
  private t = 0;
  private tick = 0;

  constructor(private host: PlayHost, private so: Social, private r: RosterReads) {}

  show(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.host.over('roster', on ? { name: 'roster', build: (ui) => this.build(ui), rev: () => `${this.so.rosterRev}|${this.tick}` } : null);
  }

  update(dt: number): void {
    if (!this.shown) return;
    this.t += dt;
    if (this.t > 0.5) { this.t = 0; this.tick++; }
  }

  private build(ui: Ui): Node {
    const st = ui.layout.stage, so = this.so, me = this.r.where(), mine = this.r.mine();
    const rows: { m: Member; text: string }[] = [];
    for (const f of so.list()) {
      const state = so.state(f), away = state === 'away';
      const metres = !f.self && f.dim === so.dim && f.placed ? Math.round(Math.hypot(f.x - me.x, f.z - me.z)) : undefined;
      // One's own row names the realm, a friend elsewhere theirs; a friend in one's own realm the wind they stand in
      // from here, so that Where says which way to turn and the column is not bare under one word.
      const place = state && !away ? stateWord(state) : f.self || f.dim !== so.dim ? realmName(f.dim) : metres ? wind(f.x - me.x, f.z - me.z) : '';
      const level = f.self ? mine.level : f.level ?? 0;
      const life = state === 'fallen' ? 0 : f.self ? mine.life : this.r.life(f.slot) ?? 1;
      const m: Member = { seat: (f.slot % 8) + 1, name: f.name, life, place, level, bars: f.lost ? 0 : 3, self: f.self, away, metres };
      rows.push({ m, text: [f.name, place, tx('hud:level', { n: level })].join(' ') });
    }
    // the plate lists the away last; the rows read in the same order
    rows.sort((a, b) => Number(!!a.m.away) - Number(!!b.m.away));
    const plate = roster({ words: rosterWords(), cx: st.x + Math.floor(st.w / 2), y: st.y + 30, server: this.r.server() || realmName(so.dim), members: rows.map((r) => r.m) });
    plate.id = 'roster';
    plate.kids = rows.map((r, i) => ({ id: `roster.${i}`, x: 0, y: 28 + i * 16, w: plate.w, h: 16, read: { text: r.text } }));
    return { x: 0, y: 0, w: ui.w, h: ui.h, takes: false, kids: [plate] };
  }
}

/** The roster while Tab is held, on the host's `over` layer. */
export function rosterMount(host: PlayHost, so: Social, reads: RosterReads): RosterMount {
  return new Roster(host, so, reads);
}

/** A floating number or a townsperson's line in the world. */
export interface Floater { x: number; y: number; z: number; text: string; c: Colour; life: number; max: number; vy: number }

/** What the marks read of the game. */
export interface MarksGame {
  readonly social: Social;
  readonly player: { x: number; y: number; z: number; yaw: number; eye: number };
  readonly ents: {
    readonly players: readonly { slot: number; active: boolean; x: number; y: number; z: number; h: number; lie: number; crouch: number; deadT: number; hp: number; flags: number }[];
    readonly mobs: readonly { id: number; active: boolean; x: number; y: number; z: number; h: number; hp: number; maxHp: number; def: { ai?: string; name: string } }[];
  };
  readonly world: Parameters<typeof raycast>[0];
}

const v3 = new THREE.Vector3();
const ray = newRayHit();
/** Each player's tag: whether terrain hid it at the last look, and when to look again. */
const sight = new Map<number, { look: number; seen: boolean }>();

/** Where a world point lands on the virtual screen, in whole units, or null behind the camera. */
function unitAt(cam: THREE.Camera, L: Layout, x: number, y: number, z: number): [number, number] | null {
  // a body that has joined but not yet been placed by a snapshot has no position: nothing of it is drawn
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  v3.set(x, y, z).project(cam);
  if (v3.z > 1 || !Number.isFinite(v3.x) || !Number.isFinite(v3.y)) return null;
  const s = Math.max(1, L.s);
  return [Math.floor((((v3.x + 1) / 2) * L.W - L.ox) / s), Math.floor((((1 - v3.y) / 2) * L.H - L.oy) / s)];
}

/** The marks in the world, placed on the screen each frame from the camera: friends' tags, townsfolk's, pings,
 *  floating numbers, Listen and Spotter marks. A tag is shown or not, never faded (map fault 12). */
export function worldMarks(g: MarksGame, cam: THREE.Camera, L: Layout, dt: number, floats: Floater[], listen: { x: number; y: number; z: number }[], spots: number[], blow: number | null = null): Node[] {
  const out: Node[] = [];
  if (!L.s) return out;
  const so = g.social, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
  const crossX = L.stage.x + Math.floor(L.stage.w / 2), crossY = Math.floor(L.stage.h / 2);
  // Tags and pips are laid out as one set after they are all known: nearest first, each later tag pushed down under
  // what it meets, a pip that meets a tag left out (Bram's tag drawn under another lost its life strip).
  const tags: { d: number; n: Node; pip: boolean }[] = [];
  // friends' bodies on the screen, head to feet: a ping's distance keeps off them as off the tags ("21 m" across a body)
  const bodies: { x: number; y: number; w: number; h: number }[] = [];
  for (const pv of g.ents.players) {
    if (!pv.active || pv.deadT >= 0.6) continue;
    const m = so.member(pv.slot);
    const tx_ = pv.x, ty = pv.y + (pv.lie > 0.5 ? 0.9 : pv.h + 0.5 - pv.crouch * 0.2), tz = pv.z;
    const dx = tx_ - cx, dy = ty - cy, dz = tz - cz, dist = Math.hypot(dx, dy, dz);
    if (!m || dist > TAG_R) continue;
    let st = sight.get(pv.slot);
    if (!st) { st = { look: 0, seen: true }; sight.set(pv.slot, st); }
    const hidden = (): boolean => { raycast(g.world, cx, cy, cz, dx / dist, dy / dist, dz / dist, Math.max(0, dist - 0.6), ray, false, true); return ray.hit; };
    if (!tagSight(st, dist, dt, hidden)) continue;
    const at = unitAt(cam, L, tx_, ty, tz);
    if (!at) continue;
    const name = tagText(m.name, pv.flags), seat = (pv.slot % 8) + 1;
    // Far off, the seat's pip alone, and the whole tag while the crosshair is on the body or the pip over it.
    const feet = dist > TAG_NEAR ? unitAt(cam, L, pv.x, pv.y, pv.z) : null;
    if (feet && feet[1] > at[1]) { const hw = Math.max(2, Math.round((feet[1] - at[1]) / 6)); bodies.push({ x: at[0] - hw, y: at[1], w: 2 * hw + 1, h: feet[1] - at[1] }); }
    const aimed = !!feet && Math.abs(crossX - at[0]) <= 6 && crossY >= at[1] - 10 && crossY <= feet[1];
    if (dist > TAG_NEAR && !aimed) tags.push({ d: dist, pip: true, n: { ...tagPip({ cx: at[0], y: at[1] - 8, seat }), id: `tag.${pv.slot}`, read: { text: name } } });
    else tags.push({ d: dist, pip: false, n: { ...nameTag({ cx: at[0], y: at[1] - 16, name, seat, life: tagFill(pv.hp) }), id: `tag.${pv.slot}`, read: { text: name } } });
  }
  const p = g.player;
  for (const mv of g.ents.mobs) {
    if (!mv.active || mv.def.ai !== 'npc' || Math.hypot(mv.x - p.x, mv.z - p.z) > 12) continue;
    const at = unitAt(cam, L, mv.x, mv.y + mv.h + 0.35, mv.z);
    if (at) tags.push({ d: Math.hypot(mv.x - cx, mv.y - cy, mv.z - cz), pip: false, n: { ...nameTag({ cx: at[0], y: at[1] - 6, name: mv.def.name }), id: `tag.npc.${mv.id}`, read: { text: mv.def.name } } });
  }
  const pips = new Set(tags.filter((t) => t.pip).map((t) => t.n.id));
  out.push(...layTags(tags));
  // A pip that meets a ping's mark stands over it, its height and 2 higher: on the ping's point the two read as one blob.
  const marks = so.pings.map((q) => unitAt(cam, L, q.x, q.y + 0.6, q.z)).filter((a): a is [number, number] => !!a).map((a) => ({ x: a[0] - 4, y: a[1] - 17, w: 9, h: 6 }));
  // Moved up, it is left out if it then meets a tag, as layTags leaves out a pip meeting one: lifted off the ping it
  // sat on the life strip of the tag above.
  const hits = (n: Box, r: Box): boolean => n.x < r.x + r.w + 1 && r.x < n.x + n.w + 1 && n.y < r.y + r.h + 1 && r.y < n.y + n.h + 1;
  const lifted = new Set<Node>();
  for (const n of out) {
    if (!pips.has(n.id)) continue;
    for (let k = 0; k < 4; k++) {
      const m = marks.find((r) => hits(n, r));
      if (!m) break;
      n.y = m.y - n.h - 2; lifted.add(n);
    }
  }
  for (const n of lifted) if (out.some((t) => t !== n && !pips.has(t.id) && hits(n, t))) out.splice(out.indexOf(n), 1);
  // the crosshair's square (hudParts draws it 9 by 9 at the stage's middle), which a ping's distance keeps clear of
  const cross = { x: L.stage.x + Math.floor(L.stage.w / 2) - 4, y: Math.floor(L.stage.h / 2) - 4, w: 9, h: 9 };
  // a ping's distance keeps clear of the crosshair and of the tags' plates
  const plates = out.map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h }));
  so.pings.forEach((q, i) => {
    const at = unitAt(cam, L, q.x, q.y + 0.6, q.z);
    if (!at) return;
    const d = Math.round(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
    out.push({ ...ping({ cx: at[0], y: at[1] - 17, seat: (q.slot % 8) + 1, metres: d, avoid: [cross, ...plates, ...bodies] }), id: `ping.${i}`, read: { text: `${q.name || tx('hud:ping.unnamed')} ${d}` } });
  });
  for (const f of floats) {
    const at = unitAt(cam, L, f.x, f.y, f.z);
    if (!at) continue;
    const w = measure(f.text) + 1;
    out.push({ x: at[0] - Math.floor(w / 2), y: at[1] - 5, w, h: TEXT.height + 1, anim: true, read: { text: f.text }, paint: (s) => { s.text(f.text, 0, 0, f.c, true); } });
  }
  // Listen: at the stage's edge toward the sound, the ping mark in root.4 pointing at it
  const st = L.stage;
  for (const k of listen) {
    const b = bearing(p.x, p.z, p.yaw, k.x, k.z), c = Math.cos(b);
    const x = Math.round(st.x + st.w / 2 + Math.sin(b) * (st.w / 2 - 8)), y = Math.round(st.y + st.h / 2 - c * (st.h / 2 - (c > 0 ? 8 : 40)));
    out.push({ x: x - 4, y: y - 3, w: 9, h: 6, paint: (s) => s.draw(PING, 0, 0, { tint: 'root.4' }) });
  }
  for (const id of spots) {
    const mv = g.ents.mobs.find((q) => q.active && q.id === id);
    if (!mv) continue;
    const at = unitAt(cam, L, mv.x, mv.y + mv.h + 0.6, mv.z);
    if (!at) continue;
    const life = mv.maxHp > 0 ? `${Math.max(0, Math.round(mv.hp))}/${Math.round(mv.maxHp)}` : '';
    out.push({ x: at[0] - 12, y: at[1] - 20, w: 24, h: 18, paint: (s) => { s.draw(PING, 8, 0, { tint: 'blood.lt' }); if (life) s.text(life, centreX(life, 0, 24), 7, 'salt', true); } });
  }
  if (blow !== null) out.push(blowWedge(L, blow));
  return out;
}

type Box = { x: number; y: number; w: number; h: number };
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;

/** Tags nearest first, each later one moved down by the height and 2 of what it meets until it clears; then the pips,
 *  each left out where it meets anything laid. */
export function layTags<T extends Box>(tags: readonly { d: number; n: T; pip: boolean }[]): T[] {
  const laid: T[] = [];
  for (const t of [...tags].filter((q) => !q.pip).sort((a, b) => a.d - b.d)) {
    for (let i = 0; i < 8; i++) {
      const hit = laid.find((r) => meet(t.n, r));
      if (!hit) break;
      t.n.y = hit.y + hit.h + 2;
    }
    laid.push(t.n);
  }
  for (const t of [...tags].filter((q) => q.pip).sort((a, b) => a.d - b.d)) if (!laid.some((r) => meet(t.n, r))) laid.push(t.n);
  return laid;
}

/** Turns rows a quarter clockwise. */
function quarter(rows: string[]): string[] {
  const h = rows.length, w = rows[0].length;
  return Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => rows[h - 1 - x][y]).join(''));
}
// A blow from a side (DIRECTION, HUD): a wedge 9 by 5 of blood in a root.0 outline, its point outward toward the side;
// the four between them a wedge 7 by 7 into the corner. Redrawn for each turn, never turned when drawn.
const WEDGE_UP = ['....K....', '...KRK...', '..KRRRK..', '.KRRRRRK.', 'KKKKKKKKK'];
const WEDGE_UR = ['KKKKKKK', '.KRRRRK', '..KRRRK', '...KRRK', '....KRK', '.....KK', '......K'];
const WEDGES: PixelMap[] = [];
{
  let a = WEDGE_UP, b = WEDGE_UR;
  for (let i = 0; i < 4; i++) { WEDGES.push(coded(a, `wedge.${i * 2}`), coded(b, `wedge.${i * 2 + 1}`)); a = quarter(a); b = quarter(b); }
}
/** The wedge for a blow from `a` radians clockwise of straight ahead, 40 units from the stage's middle toward it, in
 *  one of eight directions. */
function blowWedge(L: Layout, a: number): Node {
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8, m = WEDGES[i], d = (i * Math.PI) / 4, st = L.stage;
  const x = Math.round(st.x + st.w / 2 + Math.sin(d) * 40 - m.w / 2), y = Math.round(st.y + st.h / 2 - Math.cos(d) * 40 - m.h / 2);
  return { id: 'blow', x, y, w: m.w, h: m.h, paint: (s) => s.map(m, 0, 0) };
}

/** A floating number's colour from the host's CSS colour. */
export const floatTone = (css: string): Colour => { const t = toneOf(css); return t === 'blood' ? 'blood.lt' : t === 'growth' ? 'growth.lt' : t === 'root.4' ? 'salt' : t; };

export { SEATS };
