// What the site tests of plan K.1 share: the ground as the real generator makes it, chunk by chunk, and the origins of
// a row drawn region by region over several seeds.
import { CH, GEN } from '../../src/core/constants';
import { BLOCKS, T_EMITS } from '../../src/data/blocks';
import { blockLightApprox } from '../../src/sim/light';
import { genChunk } from '../../src/sim/genjob';
import { Climate } from '../../src/world/gen/climate';
import { type StructType, type Vec3, structAt } from '../../src/world/gen/structures';
import type { GenOut } from '../../src/world/gen/types';

export const SEEDS = [1, 42, 20261129, -9001, 7, 123456, 99, -31337, 2024, 555, 8080, 31, 4242, -77, 610, 1999, ...Array.from({ length: 112 }, (_, i) => 7919 * (i + 3) - 50000)];

/** The generated cells of one seed and realm, made a chunk at a time as they are asked for. */
export class Ground {
  private chunks = new Map<number, GenOut>();
  readonly cl: Climate;
  constructor(readonly seed: number, readonly dim = 0, readonly gen = GEN) { this.cl = new Climate(seed); }
  chunk(cx: number, cz: number): GenOut {
    const k = cx * 65536 + cz;
    let c = this.chunks.get(k);
    if (!c) { if (this.chunks.size > 600) this.chunks.clear(); c = genChunk(this.seed, this.dim, cx, cz, this.gen); this.chunks.set(k, c); }
    return c;
  }
  get(x: number, y: number, z: number): number {
    if (y < 0 || y >= CH) return 0;
    return this.chunk(x >> 4, z >> 4).blocks[((((z & 15) << 4) | (x & 15)) << 8) | y];
  }
  key(x: number, y: number, z: number): string { return BLOCKS[this.get(x, y, z)].key; }
  ent(x: number, y: number, z: number): { kind: string; data: string } | undefined {
    return this.chunk(x >> 4, z >> 4).ents.find((e) => e.x === x && e.y === y && e.z === z);
  }
  top(x: number, z: number): number { return this.cl.heightAt(x, z); }
  /** Block light at a cell as the simulation reckons it (src/sim/light.ts), which its spawn test reads. */
  blockLight(x: number, y: number, z: number): number {
    return blockLightApprox({
      skyHeight: () => -1,
      emitters: (cx, cz) => { const b = this.chunk(cx, cz).blocks, l: number[] = []; for (let i = 0; i < b.length; i++) if (T_EMITS[b[i]]) l.push(i); return l; },
      blockAtCell: (cx, cz, i) => this.chunk(cx, cz).blocks[i],
    }, x, y, z);
  }
}

export interface Origin { seed: number; rx: number; rz: number; o: Vec3; g: Ground }

/** At least `want` origins of `t` in worlds of version `gen`, over at least `minSeeds` seeds, from regions in rings round the zero region. */
export function originsOf(t: StructType, want: number, minSeeds = 8, maxRing = 40, gen = GEN): Origin[] {
  const out: Origin[] = [];
  const per = Math.ceil(want / minSeeds);
  for (let s = 0; s < SEEDS.length && (out.length < want || s < minSeeds); s++) {
    const seed = SEEDS[s], g = new Ground(seed, t.dim, gen), cl = t.dim === 0 ? g.cl : null, cap = Math.max(per, want - out.length);
    let n = 0;
    for (let ring = 0; ring <= maxRing && n < cap; ring++) for (let rz = -ring; rz <= ring && n < cap; rz++) for (let rx = -ring; rx <= ring && n < cap; rx++) {
      if (Math.max(Math.abs(rx), Math.abs(rz)) !== ring) continue;
      const o = structAt(t, rx, rz, seed, cl, gen);
      if (o) { out.push({ seed, rx, rz, o, g }); n++; }
    }
  }
  return out;
}

/** Collects the faults of the origins, so a run names every origin that fails and not only the first. */
export class Faults {
  readonly list: string[] = [];
  at(q: Origin): (ok: boolean, what: string) => void {
    return (ok, what) => { if (!ok && this.list.length < 4000) this.list.push(`seed ${q.seed} region ${q.rx},${q.rz} origin ${q.o.join(',')}: ${what}`); };
  }
  report(): string { return `${this.list.length} fault(s)\n` + this.list.slice(0, 30).join('\n'); }
}

/** The places `ringOf` of src/world/gen/structures.ts gives: `n` round a circle of `R`, from `phase`. */
export function ring(n: number, R: number, phase = 0): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => { const a = phase + (i / n) * Math.PI * 2; return [Math.round(Math.cos(a) * R), Math.round(Math.sin(a) * R), i]; });
}
