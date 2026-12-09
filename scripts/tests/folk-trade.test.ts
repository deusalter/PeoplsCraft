// What a townsperson says at the counter (text/README.md: `folk.buy` on a sale to the peopl, `folk.sell` on a purchase
// from the peopl, `folk.short` when the peopl cannot pay). The shop window picks the line through folkTradeLine.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { txLines } from '../../src/core/text';
import { NPCS, folkTradeLine } from '../../src/data/npcs';

const surfaces = JSON.parse(readFileSync('docs/world/play/text/_surfaces.json', 'utf8')).surfaces;

test('the peopl buying hears folk.buy, selling hears folk.sell, short of coin hears folk.short', () => {
  assert.match(surfaces['folk.buy'].about, /peopl buys/);
  assert.match(surfaces['folk.sell'].about, /peopl sells/);
  for (const n of NPCS) {
    assert.equal(folkTradeLine(n.key, 'bought'), 'folk.buy:' + n.key);
    assert.equal(folkTradeLine(n.key, 'sold'), 'folk.sell:' + n.key);
    assert.equal(folkTradeLine(n.key, 'short'), 'folk.short:' + n.key);
  }
  // the smith selling a bar says where she drew it; buying from the peopl she says what goes back in her fire
  assert.ok(txLines(folkTradeLine('smith', 'bought')).some((l) => /I sell/.test(l)));
  assert.ok(txLines(folkTradeLine('smith', 'sold')).some((l) => /I take/.test(l)));
});

test('the shop window names no trade line of its own', () => {
  // the old web shop until lane A's drawn shop replaces it (docs/ui/WIRING.md 4.1)
  const file = existsSync('src/ui/web/containers.ts') ? 'src/ui/web/containers.ts' : 'src/ui/play/shop.ts';
  const src = readFileSync(file, 'utf8');
  assert.doesNotMatch(src, /'folk\.(buy|sell|short):'/);
  assert.match(src, /folkTradeLine\([^)]*'bought'/);
  assert.match(src, /folkTradeLine\([^)]*'sold'/);
});
