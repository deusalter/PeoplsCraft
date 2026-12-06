// uilint: pending crew
// Chat, the roster, and the marks in the world (lane C, docs/ui/WIRING.md 2.2, 3.6). The core draws the marks with the
// kit's parts so the HUD has them from its first day; the chat entry and the roster are still the old web views, and
// lane C replaces them (chatEntry, rosterMount) and refines the marks.
import * as THREE from 'three';
import { type ChatLine as SocialLine, type Social, bearing } from '../../client/social';
import { tx } from '../../core/text';
import { raycast, newRayHit } from '../../sim/physics';
import { PING } from '../kit/art/marks';
import { TEXT } from '../kit/font/face';
import { centreX, measure } from '../kit/font/measure';
import type { Node } from '../kit/node';
import { type Colour, SEATS } from '../kit/palette';
import { type ChatLine, nameTag, ping } from '../kit/parts/plates';
import type { Layout } from '../kit/scale';
import { ChatView } from '../chat';
import { RosterView } from '../roster';
import { TAG_R, tagFill, tagSight, tagText } from './tags';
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

function lineOf(so: Social, l: SocialLine): ChatLine {
  if (l.kind === 'chat') return { seat: (l.slot % 8) + 1, from: l.name || so.member(l.slot)?.name || '', text: l.text };
  return { text: l.text };
}

/** The chat entry: still the old web line until lane C draws it. */
export function chatEntry(parent: HTMLElement, so: Social, opened: () => void, closed: () => void): ChatView {
  return new ChatView(parent, so, { opened, closed });
}

/** The roster while Tab is held: still the old web list until lane C mounts it on the `over` layer. */
export function rosterMount(parent: HTMLElement, so: Social, where: () => { x: number; z: number }): RosterView {
  return new RosterView(parent, so, where);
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
export function worldMarks(g: MarksGame, cam: THREE.Camera, L: Layout, dt: number, floats: Floater[], listen: { x: number; y: number; z: number }[], spots: number[]): Node[] {
  const out: Node[] = [];
  if (!L.s) return out;
  const so = g.social, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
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
    const name = tagText(m.name, pv.flags);
    out.push({ ...nameTag({ cx: at[0], y: at[1] - 16, name, seat: (pv.slot % 8) + 1, life: tagFill(pv.hp) }), id: `tag.${pv.slot}`, read: { text: name } });
  }
  const p = g.player;
  for (const mv of g.ents.mobs) {
    if (!mv.active || mv.def.ai !== 'npc' || Math.hypot(mv.x - p.x, mv.z - p.z) > 12) continue;
    const at = unitAt(cam, L, mv.x, mv.y + mv.h + 0.35, mv.z);
    if (at) out.push({ ...nameTag({ cx: at[0], y: at[1] - 6, name: mv.def.name }), id: `tag.npc.${mv.id}`, read: { text: mv.def.name } });
  }
  so.pings.forEach((q, i) => {
    const at = unitAt(cam, L, q.x, q.y + 0.6, q.z);
    if (!at) return;
    const d = Math.round(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
    out.push({ ...ping({ cx: at[0], y: at[1] - 17, seat: (q.slot % 8) + 1, metres: d }), id: `ping.${i}`, read: { text: `${q.name || tx('hud:ping.unnamed')} ${d}` } });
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
  return out;
}

/** A floating number's colour from the host's CSS colour. */
export const floatTone = (css: string): Colour => { const t = toneOf(css); return t === 'blood' ? 'blood.lt' : t === 'growth' ? 'growth.lt' : t === 'root.4' ? 'salt' : t; };

export { SEATS };
