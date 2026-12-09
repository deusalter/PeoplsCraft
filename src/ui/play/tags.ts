// The pure helpers of the HUD's marks in the world and its keys (moved from the old web HUD, docs/ui/WIRING.md 1.9):
// when a name tag shows, what it says, where a world point lands on the screen, where a ping falls. Lane C's after the core.
import * as THREE from 'three';
import { tx } from '../../core/text';
import { stateOf, stateWord } from '../../client/social';
import { newRayHit, raycast } from '../../sim/physics';
import { PING_REACH } from '../../net/protocol';

const ray = newRayHit();
/** Players' tags show within this distance, and terrain hiding one is looked for this often (seconds) (2.5). */
export const TAG_R = 48, TAG_LOOK = 0.25;
/** Past this distance a friend's tag is a pip of their seat's colour, the whole tag only while aimed at: at 31 strides
 *  a tag as large as one at 9 crowded the middle of the view with names of people too far to make out. */
export const TAG_NEAR = 16;
/** Whether a tag `dist` blocks off shows this frame. `hidden` is the terrain test, asked once per TAG_LOOK while in range;
 *  between asks the last answer stands. */
export function tagSight(t: { look: number; seen: boolean }, dist: number, dt: number, hidden: () => boolean): boolean {
  if (dist > TAG_R) return false;
  t.look -= dt;
  if (t.look <= 0) { t.look = TAG_LOOK; t.seen = !hidden(); }
  return t.seen;
}
/** The name line of a player's tag: the name, and what the player is doing when it is anything but playing. */
export function tagText(name: string, flags: number): string { const st = stateOf(flags); return st ? tx('hud:tag.state', { name, state: stateWord(st) }) : name; }
/** How full a tag's 40 px health bar is drawn at health `hp` (0..1): whole pixels, so a bar is rewritten only when a pixel changes. */
export const tagFill = (hp: number): number => Math.round(Math.max(0, Math.min(1, hp)) * 40) / 40;
/** What a key does on the HUD: open the chat line (empty, or with a slash), show the player list, ping; or nothing. `typing`:
 *  a text field has the keys; `busy`: the game is not ready, or a menu, a window, the death screen or the chat line is open. */
export function hudKey(code: string, repeat: boolean, s: { typing: boolean; busy: boolean; locked: boolean; dead: boolean }): 'chat' | 'command' | 'list' | 'ping' | null {
  if (s.typing || s.busy) return null;
  if (code === 'Tab') return 'list';
  if (repeat) return null;
  if (code === 'Enter' || code === 'KeyT') return 'chat';
  if (code === 'Slash') return 'command';
  if (code === 'KeyV' && s.locked && !s.dead) return 'ping';
  return null;
}
const vP = new THREE.Vector3();
/** Where the world point lands on a `w` by `h` screen, in pixels from the top left; false when it is behind the camera. */
export function screenAt(cam: THREE.Camera, x: number, y: number, z: number, w: number, h: number, out: { x: number; y: number }): boolean {
  vP.set(x, y, z).project(cam);
  if (vP.z > 1) return false;
  out.x = ((vP.x + 1) / 2) * w; out.y = ((1 - vP.y) / 2) * h;
  return true;
}
/** Where a ping from the eye along the unit direction lands: on the face of the block looked at, else PING_REACH along it. */
export function pingAt(world: Parameters<typeof raycast>[0], ex: number, ey: number, ez: number, dx: number, dy: number, dz: number, out: number[]): number[] {
  raycast(world, ex, ey, ez, dx, dy, dz, PING_REACH, ray);
  if (ray.hit) { out[0] = ray.x + 0.5 + ray.nx * 0.5; out[1] = ray.y + 0.5 + ray.ny * 0.5; out[2] = ray.z + 0.5 + ray.nz * 0.5; }
  else { out[0] = ex + dx * PING_REACH; out[1] = ey + dy * PING_REACH; out[2] = ez + dz * PING_REACH; }
  return out;
}

/** Nights until the Hollow Moon (0 = tonight), or -1 before the Pale Warden has fallen. */
export function moonIn(flags: ReadonlySet<string>, clock: number): number { return flags.has('boss:3') ? 7 - (Math.floor(clock) % 8) : -1; }
