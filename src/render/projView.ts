// Sculpted 3D Combat Projectile Renderer: pooled multi-part Lathe/Cone/Octahedron/Torus/lofted meshes
// aligned along each projectile's 3D velocity vector with flight-axis spin, world lighting,
// clamped HDR accents (<= 1.8, NormalBlending), and strictly zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp } from '../core/noise';
import type { ProjDef } from '../data/mobs';
import type { World } from '../world/world';
import type { BoxBatch } from './batches';
import {
  createProjectileModel,
  keyOfProjDef,
  type ProjectileModel,
} from './projectileModels';

export class ProjView {
  active = false; id = 0; def!: ProjDef; x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  px = 0; py = 0; pz = 0;   // previous tick position, for interpolation
  /** Flown by the client itself: seconds of life left, and for a shooter's stand-in the `seq` of its `fire` (0 for a real one). */
  life = 0; ghost = 0;
  /** The share of its kind's gravity it falls by (`r1`). */
  grav = 1;
}

const DEFAULT_MAX_PER_KEY = 64;

/**
 * Pooled scene-graph renderer for sculpted 3D combat projectiles.
 * Reuses prebuilt `ProjectileModel` instances per projectile key with zero per-frame allocations
 * once warmed, and disposes every geometry and material cleanly via `dispose()`.
 */
export class ProjRender {
  readonly group = new THREE.Group();
  private readonly pools = new Map<string, ProjectileModel[]>();
  private readonly activeCounts = new Map<string, number>();
  private readonly poolKeys: string[] = [];
  private disposed = false;

  constructor(private readonly maxPerKey = DEFAULT_MAX_PER_KEY) {
    this.group.name = 'sculpted_projectiles';
  }

  /** Number of active sculpted projectile meshes rendered in the last frame. */
  get activeCount(): number {
    let total = 0;
    for (let i = 0; i < this.poolKeys.length; i++) {
      total += this.activeCounts.get(this.poolKeys[i]) ?? 0;
    }
    return total;
  }

  /** Total pooled sculpted projectile models currently retained across all archetypes. */
  get pooledCount(): number {
    let total = 0;
    for (let i = 0; i < this.poolKeys.length; i++) {
      const pool = this.pools.get(this.poolKeys[i]);
      if (pool) total += pool.length;
    }
    return total;
  }

  /** Updates all active projectile meshes for the current interpolated frame (zero allocations once warmed). */
  render(list: readonly ProjView[], w: World, alpha: number, time = 0): void {
    if (this.disposed) return;

    for (let k = 0; k < this.poolKeys.length; k++) {
      this.activeCounts.set(this.poolKeys[k], 0);
    }

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.active || !p.def) continue;

      const d = p.def;
      const key = keyOfProjDef(d);
      let pool = this.pools.get(key);
      if (!pool) {
        pool = [];
        this.pools.set(key, pool);
        this.poolKeys.push(key);
        this.activeCounts.set(key, 0);
      }

      const idx = this.activeCounts.get(key) ?? 0;
      if (idx >= this.maxPerKey) continue;

      let model = pool[idx];
      if (!model) {
        model = createProjectileModel(key, {
          color: d.color,
          trailColor: d.trail,
          pierce: d.pierce,
        });
        pool.push(model);
        this.group.add(model.root);
      }
      this.activeCounts.set(key, idx + 1);

      // Lit from previous tick cell (always open air, never inside solid impact block)
      const l = w.getLight(Math.floor(p.px), Math.floor(p.py), Math.floor(p.pz));
      const sky = (l >> 4) / 15;
      const blk = (l & 15) / 15;
      const litFactor = clamp(0.42 + Math.max(sky, blk) * 0.68, 0.35, 1.15);

      const ix = p.px + (p.x - p.px) * alpha;
      const iy = p.py + (p.y - p.py) * alpha;
      const iz = p.pz + (p.z - p.pz) * alpha;

      model.root.visible = true;
      model.root.position.set(ix, iy, iz);
      model.update(time, p.vx, p.vy, p.vz, d.size, p.id, litFactor);
    }

    // Hide any unused pooled slots from prior frames
    for (let k = 0; k < this.poolKeys.length; k++) {
      const key = this.poolKeys[k];
      const pool = this.pools.get(key);
      if (!pool) continue;
      const used = this.activeCounts.get(key) ?? 0;
      for (let i = used; i < pool.length; i++) {
        pool[i].root.visible = false;
      }
    }
  }

  /** Immediately hides all pooled projectile models (e.g., on realm teleport or disconnect). */
  hideAll(): void {
    for (let k = 0; k < this.poolKeys.length; k++) {
      const key = this.poolKeys[k];
      this.activeCounts.set(key, 0);
      const pool = this.pools.get(key);
      if (!pool) continue;
      for (let i = 0; i < pool.length; i++) {
        pool[i].root.visible = false;
      }
    }
  }

  /** Releases every pooled geometry, material, and scene-graph child cleanly. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let k = 0; k < this.poolKeys.length; k++) {
      const pool = this.pools.get(this.poolKeys[k]);
      if (!pool) continue;
      for (let i = 0; i < pool.length; i++) {
        pool[i].dispose();
      }
    }
    this.pools.clear();
    this.activeCounts.clear();
    this.poolKeys.length = 0;
    this.group.clear();
  }
}

// Compatibility bridge if any legacy caller invokes `renderProjs(batch, list, w, alpha, time)` directly:
// mounts a pooled sculpted `ProjRender` onto `batch.mesh.parent` without emitting any primitive cube instances.
const legacyRenderers = new WeakMap<THREE.Object3D, ProjRender>();

export function renderProjs(
  batch: BoxBatch,
  list: readonly ProjView[],
  w: World,
  alpha: number,
  time = 0,
): void {
  const parent = batch?.mesh?.parent;
  if (!parent) return;
  let pr = legacyRenderers.get(parent);
  if (!pr) {
    pr = new ProjRender();
    legacyRenderers.set(parent, pr);
    parent.add(pr.group);
  }
  pr.render(list, w, alpha, time);
}
