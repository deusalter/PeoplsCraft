// A creature's 16 by 16 icon drawn from its own model (src/data/mobs.ts), as blockicon.ts draws a block from the atlas:
// the boxes at rest, seen from above when flat, from the side when the body is longer than it is wide and from the front
// otherwise, each box
// filled in its own colour, nearer boxes over farther, the far side a shade darker, and the whole outlined as the items
// are. Unmet, the books draw its mask: every creature of the tables has its own shape, where thirteen of them shared
// the section's cat head and the bestiary read as a placeholder repeated.
import * as THREE from 'three';
import type { MobDef, Part } from '../../data/mobs';
import type { IconImage } from '../kit/surface';

const OUTLINE = [0x15, 0x13, 0x1c];
const CUBE = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => new THREE.Vector3(x, y, z))));

interface Quad { pts: [number, number][]; depth: number; c: number }

/** Each box's corners in the model's own space at rest: its joint (the parent's joint and its pivot) and its own turn,
 *  size and offset. */
function boxes(parts: readonly Part[]): { corners: THREE.Vector3[]; c: number }[] {
  const joints: THREE.Matrix4[] = [], out: { corners: THREE.Vector3[]; c: number }[] = [];
  const eul = new THREE.Euler(), m = new THREE.Matrix4(), r = new THREE.Matrix4();
  parts.forEach((p, i) => {
    let par = -1;
    if (p.par) for (let j = i - 1; j >= 0; j--) if (parts[j].n === p.par) { par = j; break; }
    const J = new THREE.Matrix4().makeTranslation(p.p[0], p.p[1], p.p[2]);
    if (par >= 0) J.premultiply(joints[par]);
    joints.push(J);
    if (p.ph && p.ph[0] > 0) return;
    if (p.r) { eul.set(p.r[0], p.r[1], p.r[2]); r.makeRotationFromEuler(eul); } else r.identity();
    m.copy(r).scale(new THREE.Vector3(p.s[0], p.s[1], p.s[2]));
    if (p.o) m.setPosition(p.o[0], p.o[1], p.o[2]);
    const B = new THREE.Matrix4().multiplyMatrices(J, m);
    out.push({ corners: CUBE.map((v) => v.clone().applyMatrix4(B)), c: p.c });
  });
  return out;
}

/** The convex hull of points, in order round. */
function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}

function inside(poly: [number, number][], x: number, y: number): boolean {
  let n = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n = !n;
  }
  return n;
}

const cache = new Map<string, IconImage | null>();

export function mobIcon(def: MobDef | undefined): IconImage | null {
  if (!def) return null;
  let v = cache.get(def.key);
  if (v !== undefined) return v;
  v = draw(def.parts);
  cache.set(def.key, v);
  return v;
}

/**
 * A townsperson's head, 10 by 10 at the top left of a 16 by 16 picture: only the boxes that ride the head (the face, its
 * eyes, a hat or hair), from the front, outlined as the items are. A shop's title carries it, so that whose shop it is is
 * seen and not only read.
 */
export function headIcon(def: MobDef | undefined): IconImage | null {
  if (!def) return null;
  const key = `head:${def.key}`;
  let v = cache.get(key);
  if (v !== undefined) return v;
  const head = def.parts.filter((p) => p.a === 'head' && !p.par);
  v = head.length ? draw(head, 10, 'front') : null;
  cache.set(key, v);
  return v;
}

function draw(parts: readonly Part[], n = 16, force?: 'front'): IconImage | null {
  const bs = boxes(parts);
  if (!bs.length) return null;
  const all = bs.flatMap((b) => b.corners);
  const ext = (k: 'x' | 'y' | 'z') => Math.max(...all.map((v) => v[k])) - Math.min(...all.map((v) => v[k]));
  // from above when the body is flat and broad (a bat, a moth, a ray: from the front its wings were one unit thick), the
  // side when it is long (a beast, a fish), the front when it is broad or upright (a walker)
  const view = force ?? (ext('y') < 0.5 * ext('x') && ext('x') >= ext('z') ? 'top' : ext('z') > ext('x') * 1.15 ? 'side' : 'front');
  const at = (v: THREE.Vector3): [number, number] => (view === 'top' ? [v.x, -v.z] : view === 'side' ? [v.z, -v.y] : [v.x, -v.y]);
  const toward = (v: THREE.Vector3): number => (view === 'top' ? v.y : view === 'side' ? v.x : v.z);
  const quads: Quad[] = bs.map((b) => ({ pts: hull(b.corners.map(at)), depth: b.corners.reduce((a, v) => a + toward(v), 0) / 8, c: b.c }));
  const xs = quads.flatMap((q) => q.pts.map((p) => p[0])), ys = quads.flatMap((q) => q.pts.map((p) => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // A whole creature keeps a unit of clear floor round its outline, n - 4 inside it, the longer side filling them and
  // standing on the foot: filling n - 2, a fish's points and a cube's edges met the cell's frame and were cut by it. A
  // head, drawn into a corner of its own, fills n - 2.
  const m = force ? 1 : 2, room = n - 2 * m, k = room / Math.max(x1 - x0, y1 - y0, 1e-6);
  const ox = m + (room - (x1 - x0) * k) / 2, oy = m + (room - (y1 - y0) * k);
  const near = Math.max(...quads.map((q) => q.depth)), far = Math.min(...quads.map((q) => q.depth));
  quads.sort((a, b) => a.depth - b.depth);
  const rgba = new Uint8ClampedArray(16 * 16 * 4);
  const solid = new Uint8Array(256);
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    // a unit is the nearest box over its centre, else over most of its corners' quarter points
    const sx = (px + 0.5 - ox) / k + x0, sy = (py + 0.5 - oy) / k + y0;
    let hit: Quad | null = null;
    for (const q of quads) if (inside(q.pts, sx, sy)) hit = q;
    if (!hit) continue;
    const t = near > far ? (hit.depth - far) / (near - far) : 1, l = 0.72 + 0.28 * t;
    const s = (py * 16 + px) << 2;
    rgba[s] = ((hit.c >> 16) & 255) * l; rgba[s + 1] = ((hit.c >> 8) & 255) * l; rgba[s + 2] = (hit.c & 255) * l; rgba[s + 3] = 255;
    solid[py * 16 + px] = 1;
  }
  if (!solid.some((x) => x)) return null;
  // the outline every item icon has, one unit round the shape
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    if (solid[py * 16 + px]) continue;
    const by = (dx: number, dy: number) => { const x = px + dx, y = py + dy; return x >= 0 && y >= 0 && x < n && y < n && solid[y * 16 + x] === 1; };
    if (by(1, 0) || by(-1, 0) || by(0, 1) || by(0, -1)) rgba.set([...OUTLINE, 255], (py * 16 + px) << 2);
  }
  return { w: 16, h: 16, rgba };
}
