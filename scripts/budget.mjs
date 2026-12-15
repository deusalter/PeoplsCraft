// The size budget (docs/MASTER-PLAN.md, M0 step 4). Three numbers that only grew, each with a cap. Over a cap, `npm run
// check` fails. A cap is only ever lowered: when a number falls, lower its cap to the new value in the same change, so
// what was cut cannot grow back. To add where a cap is full, take something out first.
import { readFileSync, readdirSync } from 'node:fs';

const BUDGET = [
  { what: 'lines in src/game.ts', cap: 20822, now: () => readFileSync('src/game.ts', 'utf8').split('\n').length - 1 },
  { what: 'files under src/render', cap: 156, now: () => readdirSync('src/render', { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length },
  { what: 'entries in docs/world/play/text/ui-books.json', cap: 2444, now: () => Object.keys(JSON.parse(readFileSync('docs/world/play/text/ui-books.json', 'utf8'))).length },
];

let over = 0;
for (const b of BUDGET) {
  const n = b.now();
  if (n > b.cap) { over++; console.error(`budget: ${b.what}: ${n} is over the cap of ${b.cap} by ${n - b.cap}`); }
  else if (n < b.cap) console.log(`budget: ${b.what}: ${n} of ${b.cap}; lower the cap in scripts/budget.mjs to ${n}`);
  else console.log(`budget: ${b.what}: ${n} of ${b.cap}`);
}
if (over) { console.error('budget: over. Take something out, or move it where it belongs; a cap is never raised.'); process.exit(1); }
