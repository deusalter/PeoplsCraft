// Plan F.2: the base of every arena8 and its stone take a second look with dark gaps once boss:8 is set. The client
// repaints the layers of BROKEN_LOOK in place from the flag, so every face of both blocks must lie on one of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOCKS, BROKEN_FLAG, BROKEN_LOOK, TEXTURE_NAMES } from '../../src/data/blocks';
import { PAINTERS, paintTile } from '../../src/render/textures';

test('every face of the base and of the eighth stone lies on a layer that has a second look, and no other block shares one', () => {
  assert.equal(BROKEN_FLAG, 'boss:8');
  for (const key of ['cairn_base', 'altar8']) for (const f of BLOCKS.find((b) => b.key === key)!.faces) assert.ok(f in BROKEN_LOOK, `${key}: ${f}`);
  for (const b of BLOCKS) if (b.key !== 'cairn_base' && b.key !== 'altar8') for (const f of b.faces) assert.ok(!(f in BROKEN_LOOK), `${b.key} shares ${f}`);
  for (const [name, second] of Object.entries(BROKEN_LOOK)) { assert.ok(TEXTURE_NAMES.includes(name), name); assert.ok(PAINTERS[second], second); assert.ok(!TEXTURE_NAMES.includes(second)); }
});

test('the second look is the first with dark gaps eaten into it', () => {
  for (const [name, second] of Object.entries(BROKEN_LOOK)) {
    const a = paintTile(name), b = paintTile(second);
    let dark = 0, same = 0;
    for (let i = 0; i < a.length; i += 4) {
      const v = b[i] + b[i + 1] + b[i + 2];
      if (v < 3 * 0x18) dark++;
      if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2]) same++;
    }
    assert.ok(dark >= 8, `${second}: ${dark} dark texels`);
    assert.ok(same >= 128, `${second}: the stone still shows round the gaps (${same} of 256 unchanged)`);
  }
});
