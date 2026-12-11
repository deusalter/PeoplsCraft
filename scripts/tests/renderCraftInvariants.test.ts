// Repo-Wide 3D Craft Invariants Static Guard:
// Permanently enforces PeoplsCraft's hard non-negotiable render standards across
// EVERY `.ts` file under `src/render/` (including subdirectories):
//   1. ZERO `new THREE.BoxGeometry(...)` (or `BoxBufferGeometry` / aliased imports)
//      except the 2 legitimate non-character volumetric/voxel files with exact counts:
//        - `src/render/gfx.ts`: 2 hits (skybox unit cube + cloud volume unit cube)
//        - `src/render/batches.ts`: 1 hit (voxel terrain chunk unit cube)
//   2. ZERO `THREE.AdditiveBlending` (or bare `AdditiveBlending`) across 100% of
//      `src/render/**/*.ts` — ZERO exceptions anywhere!
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RENDER_ROOT = path.resolve(process.cwd(), 'src', 'render');

const ALLOWED_BOX_GEOMETRY_COUNTS: Readonly<Record<string, number>> = Object.freeze({
  'src/render/gfx.ts': 2,     // skybox unit cube + cloud volume unit cube
  'src/render/batches.ts': 1, // voxel terrain chunk unit cube
});

const EXPECTED_TOTAL_BOX_GEOMETRY = Object.values(ALLOWED_BOX_GEOMETRY_COUNTS).reduce(
  (sum, count) => sum + count,
  0,
);

const BOX_GEOMETRY_NEW_RE = /\bnew\s+(?:THREE\.)?Box(?:Buffer)?Geometry\b/g;
const BOX_GEOMETRY_REF_RE = /\b(?:THREE\.)?Box(?:Buffer)?Geometry\b/g;
const ADDITIVE_BLENDING_THREE_RE = /\bTHREE\.AdditiveBlending\b/g;
const ADDITIVE_BLENDING_ANY_RE = /\bAdditiveBlending\b/g;

/** Recursively collects all `.ts` files under `dir`, sorted by POSIX relative path. */
function collectRenderTsFiles(dir: string): string[] {
  const out: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectRenderTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      out.push(full);
    }
  }
  out.sort((a, b) => toRepoRelPath(a).localeCompare(toRepoRelPath(b)));
  return out;
}

function toRepoRelPath(absPath: string): string {
  return path.relative(process.cwd(), absPath).split(path.sep).join('/');
}

/**
 * Strips `//` and `/* ... *\/` comments while preserving line numbers (newlines kept)
 * and leaving string/template literals intact.
 */
function stripCommentsPreserveLines(src: string): string {
  const chars = new Array<string>(src.length);
  let i = 0;
  const n = src.length;
  let quote: '"' | "'" | '`' | null = null;

  while (i < n) {
    const ch = src[i];
    const next = i + 1 < n ? src[i + 1] : '';

    if (quote !== null) {
      chars[i] = ch;
      if (ch === '\\' && i + 1 < n) {
        chars[i + 1] = src[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      i++;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      chars[i] = ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      chars[i] = ' ';
      chars[i + 1] = ' ';
      i += 2;
      while (i < n && src[i] !== '\n') {
        chars[i] = src[i] === '\r' ? '\r' : ' ';
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      chars[i] = ' ';
      chars[i + 1] = ' ';
      i += 2;
      while (i < n) {
        if (src[i] === '*' && i + 1 < n && src[i + 1] === '/') {
          chars[i] = ' ';
          chars[i + 1] = ' ';
          i += 2;
          break;
        }
        chars[i] = src[i] === '\n' || src[i] === '\r' ? src[i] : ' ';
        i++;
      }
      continue;
    }

    chars[i] = ch;
    i++;
  }

  return chars.join('');
}

interface PatternHit {
  relPath: string;
  line: number;
  snippet: string;
}

function findPatternHits(relPath: string, rawSrc: string, strippedSrc: string, regex: RegExp): PatternHit[] {
  const hits: PatternHit[] = [];
  const rawLines = rawSrc.split(/\r?\n/);
  const strippedLines = strippedSrc.split(/\r?\n/);

  for (let idx = 0; idx < strippedLines.length; idx++) {
    const lineText = strippedLines[idx];
    regex.lastIndex = 0;
    while (regex.exec(lineText) !== null) {
      hits.push({
        relPath,
        line: idx + 1,
        snippet: (rawLines[idx] ?? '').trim(),
      });
    }
  }
  return hits;
}

function formatHits(hits: readonly PatternHit[]): string {
  return hits.map((h) => `  - ${h.relPath}:${h.line}: ${h.snippet}`).join('\n');
}

test('Static craft audit scanner discovers all src/render/**/*.ts modules', () => {
  const files = collectRenderTsFiles(RENDER_ROOT);
  const relPaths = files.map(toRepoRelPath);

  assert.ok(files.length >= 100, `Expected >= 100 render .ts files under src/render/, found ${files.length}`);
  for (const required of [
    'src/render/gfx.ts',
    'src/render/batches.ts',
    'src/render/domainShift.ts',
    'src/render/artView.ts',
    'src/render/playerView.ts',
    'src/render/weaponModels.ts',
    'src/render/armorModels.ts',
  ]) {
    assert.ok(relPaths.includes(required), `Expected render scan to include ${required}`);
  }
});

test('Static craft audit detector ignores comments and catches BoxGeometry & AdditiveBlending with accurate lines', () => {
  const sample = [
    '// Craft invariants: ZERO BoxGeometry, ZERO AdditiveBlending',
    '/* Never use new THREE.BoxGeometry(1, 1, 1) or THREE.AdditiveBlending */',
    'const ok = new THREE.CylinderGeometry(1, 1, 2, 6);',
    'const badBox1 = new THREE.BoxGeometry(1, 2, 3);',
    'const badBox2 = new BoxGeometry(1, 1, 1);',
    'const badBlend1 = THREE.AdditiveBlending;',
    'const badBlend2 = AdditiveBlending;',
  ].join('\n');

  const stripped = stripCommentsPreserveLines(sample);
  const boxNewHits = findPatternHits('sample.ts', sample, stripped, BOX_GEOMETRY_NEW_RE);
  const blendThreeHits = findPatternHits('sample.ts', sample, stripped, ADDITIVE_BLENDING_THREE_RE);
  const blendAnyHits = findPatternHits('sample.ts', sample, stripped, ADDITIVE_BLENDING_ANY_RE);

  assert.deepEqual(
    boxNewHits.map((h) => h.line),
    [4, 5],
    'Detector must catch both THREE.BoxGeometry and bare BoxGeometry on lines 4 & 5 while ignoring comments',
  );
  assert.deepEqual(
    blendThreeHits.map((h) => h.line),
    [6],
    'Detector must catch THREE.AdditiveBlending on line 6 while ignoring comments',
  );
  assert.deepEqual(
    blendAnyHits.map((h) => h.line),
    [6, 7],
    'Detector must catch both THREE.AdditiveBlending and bare AdditiveBlending on lines 6 & 7',
  );
});

test('Repo-wide src/render/**/*.ts enforces ZERO BoxGeometry outside exact gfx.ts (2) & batches.ts (1) allowlist', () => {
  const files = collectRenderTsFiles(RENDER_ROOT);
  const newHitsByFile = new Map<string, PatternHit[]>();
  const refHitsByFile = new Map<string, PatternHit[]>();
  const forbiddenNewHits: PatternHit[] = [];
  const forbiddenRefHits: PatternHit[] = [];
  let totalNewHits = 0;
  let totalRefHits = 0;

  for (const absPath of files) {
    const relPath = toRepoRelPath(absPath);
    const raw = fs.readFileSync(absPath, 'utf8');
    const stripped = stripCommentsPreserveLines(raw);

    const newHits = findPatternHits(relPath, raw, stripped, BOX_GEOMETRY_NEW_RE);
    const refHits = findPatternHits(relPath, raw, stripped, BOX_GEOMETRY_REF_RE);

    if (newHits.length > 0) {
      newHitsByFile.set(relPath, newHits);
      totalNewHits += newHits.length;
    }
    if (refHits.length > 0) {
      refHitsByFile.set(relPath, refHits);
      totalRefHits += refHits.length;
    }

    if (!(relPath in ALLOWED_BOX_GEOMETRY_COUNTS)) {
      forbiddenNewHits.push(...newHits);
      forbiddenRefHits.push(...refHits);
    }
  }

  assert.equal(
    forbiddenNewHits.length,
    0,
    `Forbidden new THREE.BoxGeometry(...) found in non-allowlisted src/render files:\n${formatHits(forbiddenNewHits)}`,
  );
  assert.equal(
    forbiddenRefHits.length,
    0,
    `Forbidden BoxGeometry reference/import found in non-allowlisted src/render files:\n${formatHits(forbiddenRefHits)}`,
  );

  // Exact count enforcement on the 2 legitimate non-character volumetric/voxel files
  for (const [allowedPath, expectedCount] of Object.entries(ALLOWED_BOX_GEOMETRY_COUNTS)) {
    const actualNew = newHitsByFile.get(allowedPath)?.length ?? 0;
    const actualRef = refHitsByFile.get(allowedPath)?.length ?? 0;
    assert.equal(
      actualNew,
      expectedCount,
      `${allowedPath} must have EXACTLY ${expectedCount} new THREE.BoxGeometry(...) hit(s) (found ${actualNew})`,
    );
    assert.equal(
      actualRef,
      expectedCount,
      `${allowedPath} must have EXACTLY ${expectedCount} BoxGeometry reference(s) (found ${actualRef})`,
    );
  }

  // Exact repo-wide total across all src/render/**/*.ts files
  assert.equal(
    totalNewHits,
    EXPECTED_TOTAL_BOX_GEOMETRY,
    `Expected exact repo-wide total of ${EXPECTED_TOTAL_BOX_GEOMETRY} new THREE.BoxGeometry(...) hits across src/render/**/*.ts (found ${totalNewHits})`,
  );
  assert.equal(
    totalRefHits,
    EXPECTED_TOTAL_BOX_GEOMETRY,
    `Expected exact repo-wide total of ${EXPECTED_TOTAL_BOX_GEOMETRY} BoxGeometry references across src/render/**/*.ts (found ${totalRefHits})`,
  );
  assert.deepEqual(
    Array.from(newHitsByFile.keys()).sort(),
    Object.keys(ALLOWED_BOX_GEOMETRY_COUNTS).sort(),
    'Only src/render/batches.ts and src/render/gfx.ts may contain BoxGeometry',
  );
});

test('Repo-wide src/render/**/*.ts enforces ZERO AdditiveBlending across 100% of render files (zero exceptions)', () => {
  const files = collectRenderTsFiles(RENDER_ROOT);
  const threeAdditiveHits: PatternHit[] = [];
  const anyAdditiveHits: PatternHit[] = [];

  for (const absPath of files) {
    const relPath = toRepoRelPath(absPath);
    const raw = fs.readFileSync(absPath, 'utf8');
    const stripped = stripCommentsPreserveLines(raw);

    threeAdditiveHits.push(...findPatternHits(relPath, raw, stripped, ADDITIVE_BLENDING_THREE_RE));
    anyAdditiveHits.push(...findPatternHits(relPath, raw, stripped, ADDITIVE_BLENDING_ANY_RE));
  }

  assert.equal(
    threeAdditiveHits.length,
    0,
    `ZERO THREE.AdditiveBlending allowed anywhere in src/render/**/*.ts (found ${threeAdditiveHits.length}):\n${formatHits(threeAdditiveHits)}`,
  );
  assert.equal(
    anyAdditiveHits.length,
    0,
    `ZERO AdditiveBlending references/imports allowed anywhere in src/render/**/*.ts (found ${anyAdditiveHits.length}):\n${formatHits(anyAdditiveHits)}`,
  );
});
