// The client's drawing of Listen at the rock (`k3a`) and the sight test of Spotter's mark (`r6b`) (docs/rpg/DESIGN.md
// 1.2, 1.6). Both read only what the client already has: the creatures in its interest and the cells of its chunks.
import { B, T_OPAQUE } from '../data/blocks';
import { item } from '../data/items';
import { nodeIndex } from '../data/skills';
import type { MobView } from '../render/mobView';
import { rank } from '../sim/skills';
import type { PlayerStats } from '../sim/stats';
import type { VoxelRead } from '../sim/voxels';

export interface EdgeMark { x: number; y: number; z: number; kind: 'gnawer' | 'nest' }
/** What Listen at the rock reads on the client: the clock (ms), the creature mirror, the loaded chunks' cells, where the
 *  player stands, whether they sneak, the held item's key and their ranks (`stats.sk`). */
export interface ListenView {
  now: number; mobs: readonly MobView[]; world: VoxelRead;
  x: number; y: number; z: number; sneaking: boolean; held: string | null; stats: PlayerStats;
}
const K3A = nodeIndex('k3a');
/** The stone-eaters heard through rock: the Silahādak and its older kind (8.3). */
const GNAWERS = new Set(['stonegnawer', 'elder_gnawer']);
/** Seconds of sneaking with a pick that start the listening, how long it holds, and how far it hears (1.2). */
const SNEAK_MS = 2000, HOLD_MS = 6000, HEAR = 24, SLICES = 4;
/** The listening now: when sneaking began, when the marks last until, and the nest scan that runs over four frames. */
const ear = { since: -1, until: -1, slice: SLICES, at: [0, 0, 0], nests: [] as EdgeMark[] };

/** Marks the HUD draws at the edge of sight while Listen at the rock holds. */
export function listenMarks(v: ListenView): EdgeMark[] {
  const pick = !!v.held && item(v.held).tool?.kind === 'pick';
  if (!rank(v.stats, K3A) || !pick || !v.sneaking) ear.since = -1;
  else if (ear.since < 0) ear.since = v.now;
  else if (v.now - ear.since >= SNEAK_MS && ear.until < v.now) {
    ear.until = v.now + HOLD_MS; ear.slice = 0; ear.nests = []; ear.at = [Math.floor(v.x), Math.floor(v.y), Math.floor(v.z)];
  }
  if (ear.until < v.now) return [];
  if (ear.slice < SLICES) scanSlice(v.world);
  const out: EdgeMark[] = [];
  for (const m of v.mobs) if (m.active && GNAWERS.has(m.def.key) && Math.hypot(m.x - v.x, m.y - v.y, m.z - v.z) <= HEAR) out.push({ x: m.x, y: m.y + m.h * 0.5, z: m.z, kind: 'gnawer' });
  for (const n of ear.nests) if (Math.hypot(n.x - v.x, n.y - v.y, n.z - v.z) <= HEAR) out.push(n);
  return out;
}
/** One quarter of the cube round where the listening began, looked through for brood nests. */
function scanSlice(w: VoxelRead): void {
  const [cx, cy, cz] = ear.at, w0 = Math.floor((ear.slice * (2 * HEAR + 1)) / SLICES) - HEAR, w1 = Math.floor(((ear.slice + 1) * (2 * HEAR + 1)) / SLICES) - HEAR;
  for (let dx = w0; dx < w1; dx++) for (let dy = -HEAR; dy <= HEAR; dy++) for (let dz = -HEAR; dz <= HEAR; dz++) {
    if (w.getBlock(cx + dx, cy + dy, cz + dz) === B.brood_nest) ear.nests.push({ x: cx + dx + 0.5, y: cy + dy + 0.5, z: cz + dz + 0.5, kind: 'nest' });
  }
  ear.slice++;
}
/** Whether the eye at (ex, ey, ez) sees (x, y, z) with no opaque block between (a walk through the cells, Amanatides-Woo). */
export function spotVisible(w: VoxelRead, ex: number, ey: number, ez: number, x: number, y: number, z: number): boolean {
  const dx = x - ex, dy = y - ey, dz = z - ez, len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  let cx = Math.floor(ex), cy = Math.floor(ey), cz = Math.floor(ez);
  const tx = Math.floor(x), ty = Math.floor(y), tz = Math.floor(z);
  const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const tdx = sx ? Math.abs(1 / ux) : Infinity, tdy = sy ? Math.abs(1 / uy) : Infinity, tdz = sz ? Math.abs(1 / uz) : Infinity;
  let mx = sx ? ((sx > 0 ? cx + 1 - ex : ex - cx) * tdx) : Infinity, my = sy ? ((sy > 0 ? cy + 1 - ey : ey - cy) * tdy) : Infinity, mz = sz ? ((sz > 0 ? cz + 1 - ez : ez - cz) * tdz) : Infinity;
  for (let i = 0; i < 256; i++) {
    if (cx === tx && cy === ty && cz === tz) return true;
    if (mx < my && mx < mz) { if (mx > len) return true; cx += sx; mx += tdx; }
    else if (my < mz) { if (my > len) return true; cy += sy; my += tdy; }
    else { if (mz > len) return true; cz += sz; mz += tdz; }
    if (!(cx === tx && cy === ty && cz === tz) && T_OPAQUE[w.getBlock(cx, cy, cz)]) return false;
  }
  return true;
}
