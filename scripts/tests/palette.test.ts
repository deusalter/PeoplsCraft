// The one palette (docs/art/TEXTURES.md section 2): the kit's 49 colours are unchanged to the bit, the world table
// holds every one of them with the same value, and the nineteen world ramps are what the direction writes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { CODE, COLOURS, HEX, RGB } from '../../src/ui/kit/palette';
import { ENTRIES, RESERVED, WORLD_RAMPS, entry, entryIndex, rampOf, worldRamp } from '../../src/render/tex/ramps';

// Fingerprint of the kit table (name, hex, code per row) as it stood when the world palette was built on it.
const KIT_SHA = '8a49faeedc3f4b10f99ea997a1e2212ed19430571854d8ff9b09940800ff1f6f';

test('the kit colours have not changed by one bit', () => {
  const rows = COLOURS.map((c, i) => `${c}=${HEX[i]}=${CODE[i]}`).join('\n');
  assert.equal(createHash('sha256').update(rows).digest('hex'), KIT_SHA);
  COLOURS.forEach((c, i) => assert.equal(parseInt(HEX[i].slice(1), 16), (RGB[i][0] << 16) | (RGB[i][1] << 8) | RGB[i][2], c));
});

test('the world table starts with the kit, in its order, with its values', () => {
  COLOURS.forEach((c, i) => {
    assert.equal(ENTRIES[i].name, c);
    assert.equal(ENTRIES[i].hex, HEX[i]);
    assert.deepEqual([...ENTRIES[i].rgb], [...RGB[i]]);
    assert.equal(ENTRIES[i].kit, true);
  });
});

test('nineteen world ramps of six steps; italic steps are the kit colour itself', () => {
  assert.equal(WORLD_RAMPS.length, 19);
  for (const r of WORLD_RAMPS) assert.equal(worldRamp(r).length, 6, r);
  assert.equal(entry('iron.pit').name, 'stone.pit');
  assert.equal(entry('gold.dk').name, 'gilt.dk');
  assert.equal(entry('lumen.face').name, 'cyan.lt');
  assert.equal(entry('lumen.dk').name, 'cyan.dk');
  assert.equal(entry('eclipse.lt').name, 'violet.lt');
  assert.equal(entry('eclipse.sh').name, 'violet.dk');
  assert.equal(entry('brick.pit').name, 'timber.pit');
  assert.equal(entry('clay.hi').name, 'salt');
  assert.equal(entry('turf.face').hex, '#b3bf9d');
  assert.equal(ENTRIES.length, 49 + 19 * 6 - 7);
  assert.equal(entryIndex('nothing.lt'), undefined);
  assert.deepEqual(rampOf('salt'), { ramp: 'clay', step: 0 });
  assert.deepEqual(rampOf('iron.pit'), { ramp: 'iron', step: 5 });
});

test('names and values are unique and no new step is a kit colour', () => {
  assert.equal(new Set(ENTRIES.map((e) => e.name)).size, ENTRIES.length);
  const kit = new Set(HEX);
  for (const e of ENTRIES) if (!e.kit) assert.ok(!kit.has(e.hex), `${e.name} repeats a kit colour`);
  for (const r of RESERVED) assert.ok(entryIndex(r) !== undefined, r);
});

test('lightness falls monotonically down every world ramp', () => {
  const L = (hex: string): number => {
    const n = parseInt(hex.slice(1), 16);
    const lin = (v: number): number => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const y = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  };
  for (const r of WORLD_RAMPS) {
    const ls = worldRamp(r).map((n) => L(entry(n).hex));
    for (let i = 1; i < 6; i++) assert.ok(ls[i] < ls[i - 1], `${r} step ${i}`);
  }
});
