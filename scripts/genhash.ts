// Hashes of generated chunks, to show which chunks a change to the generator moved.
//
//   node scripts/run.mjs scripts/genhash.ts --out <file.json> [--gen <n>] [--n 2000] [--seeds 1,42,20261129,-9001]
//   node scripts/run.mjs scripts/genhash.ts --out <after.json> --diff <before.json> [--list 40]
//
// Each seed and realm takes a block of chunks round one centre (the world spawn on the living ground, the zero point
// in the other two), `--n` chunks of it, and keeps one hash for each: the blocks and the entity list together.
// `--gen` is the generator version the chunks are made for (the world record's `gen`). With `--diff` it prints, for
// each seed and realm, how many chunks differ from the earlier file and the first `--list` of them, and exits 1 when
// any does.
import { readFileSync, writeFileSync } from 'node:fs';
import { genChunk, hashBlocks } from '../src/sim/genjob';
import { findSpawn } from '../src/sim/rules';
import { Climate } from '../src/world/gen/climate';

const args = process.argv.slice(2);
const opt = (k: string, d: string | null = null): string | null => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const out = opt('out'), diff = opt('diff'), gen = Number(opt('gen', '2')), n = Number(opt('n', '2000')), list = Number(opt('list', '40'));
const seeds = opt('seeds', '1,42,20261129,-9001')!.split(',').map(Number);
if (!out) { console.error('usage: genhash.ts --out <file.json> [--gen n] [--n 2000] [--seeds a,b] [--diff before.json]'); process.exit(2); }

/** The `n` chunks nearest the centre chunk, in rings, nearest first; the order is fixed. */
function block(c: [number, number], count: number): [number, number][] {
  const l: [number, number][] = [];
  for (let r = 0; l.length < count; r++) for (let dz = -r; dz <= r && l.length < count; dz++) for (let dx = -r; dx <= r && l.length < count; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) === r) l.push([c[0] + dx, c[1] + dz]);
  }
  return l;
}
const enc = new TextEncoder();
type Table = Record<string, Record<string, Record<string, number>>>;
const table: Table = {};
const t0 = Date.now();
for (const seed of seeds) {
  table[seed] = {};
  const sp = findSpawn(new Climate(seed));
  for (const dim of [0, 1, 2]) {
    const c: [number, number] = dim === 0 ? [Math.floor(sp[0] / 16), Math.floor(sp[1] / 16)] : [0, 0], h: Record<string, number> = {};
    for (const [cx, cz] of block(c, n)) {
      const g = genChunk(seed, dim, cx, cz, gen);
      const e = enc.encode(JSON.stringify(g.ents)), all = new Uint8Array(g.blocks.length + e.length);
      all.set(g.blocks); all.set(e, g.blocks.length);
      h[cx + ',' + cz] = hashBlocks(all);
    }
    table[seed][dim] = h;
    console.log(`seed ${seed} realm ${dim}: ${n} chunks round ${c[0]},${c[1]} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
}
writeFileSync(out, JSON.stringify({ gen, n, seeds, table }));
if (diff) {
  const before = JSON.parse(readFileSync(diff, 'utf8')) as { table: Table };
  let moved = 0;
  for (const seed of seeds) for (const dim of ['0', '1', '2']) {
    const a = before.table[seed]?.[dim], b = table[seed][dim];
    if (!a) { console.log(`seed ${seed} realm ${dim}: not in ${diff}`); moved++; continue; }
    const changed = Object.keys(b).filter((k) => a[k] !== b[k]), missing = Object.keys(a).filter((k) => !(k in b));
    moved += changed.length + missing.length;
    console.log(`seed ${seed} realm ${dim}: ${changed.length} of ${Object.keys(b).length} chunks differ${missing.length ? `, ${missing.length} not made` : ''}${changed.length ? ': ' + changed.slice(0, list).join(' ') : ''}`);
  }
  console.log(moved ? `${moved} chunk(s) differ` : 'no chunk differs');
  process.exit(moved ? 1 : 0);
}
