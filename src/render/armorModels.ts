// Sculpted multi-part 3D armor silhouettes for worn player gear (helm, chest, legs)
// and first-person gauntlet palettes.
// Built in the same 32-unit (1.8-block) articulated humanoid rig space as `src/data/playerModel.ts`
// and `src/render/playerView.ts`:
//   - Standing on y = 0, facing +z (-x is the body's right, +x is the body's left).
//   - Joints:
//       * Torso   : p = [0, HIP, 0], a = 'body' (no par)
//       * Head    : p = [0, NECK, 0], a = 'head', par = 'body'
//       * Arm     : p = [side * 5.6 * U, SHOULDER, 0], a = 'armA' | 'armB', par = 'body'
//       * Forearm : p = [0, -UPPER + 0.9 * U, 0], a = 'foreA' | 'foreB', par = 'armA' | 'armB'
//       * Leg     : p = [side * 2 * U, HIP, 0], a = 'legA' | 'legB' (no par)
//           - oy > -4.9  -> articulated upper thigh
//           - -5.8 <= oy <= -4.9 -> articulated knee-cop (half knee-flex angle)
//           - oy < -5.8  -> articulated shin / greave / sabaton (full knee-flex angle)
import { ITEMS, TIERS } from '../data/items';
import { PAT, type Part, type PartX, dark, mixCol } from '../data/models/shared';
import { HIP, NECK, SHOULDER, UPPER } from '../data/playerModel';

export type ArmorArchetype =
  | 'skydancer'
  | 'duelist'
  | 'stormcaller'
  | 'crucible'
  | 'melee'
  | 'ranged'
  | 'magic'
  | 'summon'
  | 'hide';

export interface GauntletColors {
  main: number;
  trim: number;
  glow: number;
  em: number;
}

interface ArmorPalette {
  main: number;
  secondary: number;
  trim: number;
  shadow: number;
  glow: number;
  em: number;
  tier: number;
}

/** One player-rig grid unit (32 units = 1.8 blocks). */
const U = 1.8 / 32;
const SIDES: readonly (-1 | 1)[] = [-1, 1];

// ---- archetype & palette resolution -----------------------------------------------------

export function armorArchetypeOf(itemKey: string): ArmorArchetype {
  if (!itemKey) return 'hide';
  if (itemKey.startsWith('skydancer_')) return 'skydancer';
  if (itemKey.startsWith('duelist_')) return 'duelist';
  if (itemKey.startsWith('stormcaller_')) return 'stormcaller';
  if (itemKey.startsWith('crucible_')) return 'crucible';
  if (itemKey === 'hunter_harness') return 'melee';
  if (itemKey.includes('_melee_')) return 'melee';
  if (itemKey.includes('_ranged_')) return 'ranged';
  if (itemKey.includes('_magic_')) return 'magic';
  if (itemKey.includes('_summon_')) return 'summon';
  return 'hide';
}

const HERO_PALETTES: Record<'skydancer' | 'duelist' | 'stormcaller' | 'crucible', ArmorPalette> = {
  skydancer: {
    main: 0x52b6ff,
    secondary: 0xf2f7ff,
    trim: 0xf6cc4a,
    shadow: 0x224c7a,
    glow: 0x6ceeff,
    em: 1.3,
    tier: 9,
  },
  duelist: {
    main: 0x20172e,
    secondary: 0x3a224e,
    trim: 0xa44ce0,
    shadow: 0x130d1d,
    glow: 0xff3c9c,
    em: 1.5,
    tier: 10,
  },
  stormcaller: {
    main: 0x243062,
    secondary: 0x3e589e,
    trim: 0xc2dcff,
    shadow: 0x161d3e,
    glow: 0x58dcff,
    em: 1.45,
    tier: 9,
  },
  crucible: {
    main: 0x251d23,
    secondary: 0x48312c,
    trim: 0xf6bc42,
    shadow: 0x161115,
    glow: 0xffae3a,
    em: 1.55,
    tier: 10,
  },
};

const TIER_GLOWS: readonly number[] = [
  0xdcb886, // 0 wood
  0xb8c2d0, // 1 stone
  0x9ad8ff, // 2 iron
  0x58fff4, // 3 lumenite
  0xffaa3a, // 4 cinder
  0xd888ff, // 5 umbrite
  0x90ffaa, // 6 noctrium
  0x8ce8ff, // 7 aether
  0xffaef8, // 8 prism
  0xffc06a, // 9 eclipse
];

function inferTierIndex(itemKey: string): number {
  const def = ITEMS.get(itemKey);
  if (def?.tier !== undefined) return def.tier;
  const prefix = itemKey.split('_')[0];
  const idx = TIERS.findIndex((t) => t.key === prefix);
  return idx >= 0 ? idx : 0;
}

function resolvePalette(itemKey: string, arch: ArmorArchetype): ArmorPalette {
  if (arch === 'skydancer' || arch === 'duelist' || arch === 'stormcaller' || arch === 'crucible') {
    return HERO_PALETTES[arch];
  }
  const def = ITEMS.get(itemKey);
  const tier = inferTierIndex(itemKey);
  const tierDef = def?.tier !== undefined ? TIERS[def.tier] : TIERS[tier];

  let main: number;
  if (arch === 'hide' && !def?.tier) {
    main = def?.icon?.a ?? 0xa8703c;
  } else if (def?.tier !== undefined && TIERS[def.tier]) {
    main = TIERS[def.tier].color;
  } else if (def?.icon?.a !== undefined) {
    main = def.icon.a;
  } else if (tierDef && tier > 0) {
    main = tierDef.color;
  } else {
    main = 0xa8703c;
  }

  const trim =
    (def?.tier !== undefined ? TIERS[def.tier]?.trim : undefined)
    ?? def?.icon?.c
    ?? (arch === 'hide' ? (def?.icon?.b ?? dark(main, 0.6)) : dark(main, 0.62));
  const secondary = def?.icon?.b ?? dark(main, 0.74);
  const shadow = dark(main, 0.45);
  const glow = itemKey === 'hunter_harness'
    ? 0x58fff4
    : (TIER_GLOWS[tier] ?? mixCol(main, 0xffffff, 0.42));

  let em = 0;
  switch (arch) {
    case 'melee':
      em = tier >= 5 ? 0.95 + (tier - 5) * 0.08 : 0;
      break;
    case 'ranged':
      em = tier >= 5 ? 0.85 + (tier - 5) * 0.08 : 0.4;
      break;
    case 'magic':
      em = 1.0 + Math.max(0, tier - 2) * 0.06;
      break;
    case 'summon':
      em = 0.95 + Math.max(0, tier - 2) * 0.06;
      break;
    case 'hide':
      em = 0;
      break;
  }

  return { main, secondary, trim, shadow, glow, em, tier };
}

// ---- rig part primitives ----------------------------------------------------------------

const headBox = (sx: number, sy: number, sz: number, ox: number, oy: number, oz: number, c: number, x?: PartX): Part => ({
  s: [sx * U, sy * U, sz * U],
  p: [0, NECK, 0],
  o: [ox * U, oy * U, oz * U],
  c,
  a: 'head',
  par: 'body',
  ...x,
});

const bodyBox = (sx: number, sy: number, sz: number, ox: number, oy: number, oz: number, c: number, x?: PartX): Part => ({
  s: [sx * U, sy * U, sz * U],
  p: [0, HIP, 0],
  o: [ox * U, oy * U, oz * U],
  c,
  a: 'body',
  ...x,
});

const armBox = (side: -1 | 1, sx: number, sy: number, sz: number, ox: number, oy: number, oz: number, c: number, x?: PartX): Part => ({
  s: [sx * U, sy * U, sz * U],
  p: [side * 5.6 * U, SHOULDER, 0],
  o: [ox * U, oy * U, oz * U],
  c,
  a: side < 0 ? 'armA' : 'armB',
  par: 'body',
  ...x,
});

const foreBox = (side: -1 | 1, sx: number, sy: number, sz: number, ox: number, oy: number, oz: number, c: number, x?: PartX): Part => ({
  s: [sx * U, sy * U, sz * U],
  p: [0, -UPPER + 0.9 * U, 0],
  o: [ox * U, oy * U, oz * U],
  c,
  a: side < 0 ? 'foreA' : 'foreB',
  par: side < 0 ? 'armA' : 'armB',
  ...x,
});

const legBox = (side: -1 | 1, sx: number, sy: number, sz: number, ox: number, oy: number, oz: number, c: number, x?: PartX): Part => ({
  s: [sx * U, sy * U, sz * U],
  p: [side * 2 * U, HIP, 0],
  o: [ox * U, oy * U, oz * U],
  c,
  a: side < 0 ? 'legA' : 'legB',
  ...x,
});

// ---- sculpted silhouette builders -------------------------------------------------------

interface CuirassOpts {
  wTop?: number;
  wMid?: number;
  wLow?: number;
  dTop?: number;
  pat: number;
  trimPat?: number;
  backPat?: number;
  pectoralCol?: number;
}

/** Multi-tiered V-tapered cuirass with beveled chest plates, tapered abdominal lames, and dorsal spine armor. */
function pushTaperedCuirass(out: Part[], p: ArmorPalette, o: CuirassOpts): void {
  const wTop = o.wTop ?? 9.1;
  const wMid = o.wMid ?? 8.1;
  const wLow = o.wLow ?? 7.4;
  const dTop = o.dTop ?? 4.9;
  const trimPat = o.trimPat ?? PAT.plate;
  const backPat = o.backPat ?? o.pat;
  const pecCol = o.pectoralCol ?? p.secondary;

  out.push(
    // Broad upper chest core
    bodyBox(wTop, 4.3, dTop, 0, 9.45, 0.05, p.main, { t: o.pat }),
    // Stepped mid-ribcage lame (V-taper)
    bodyBox(wMid, 2.6, dTop - 0.35, 0, 6.25, 0, p.main, { t: o.pat }),
    // Narrow lower waist fauld
    bodyBox(wLow, 2.0, dTop - 0.55, 0, 4.25, -0.05, p.shadow, { t: trimPat }),
    // Sculpted dorsal spine keel + shoulder-blade bridge for crisp 3rd-person back silhouette
    bodyBox(2.0, 7.2, 1.0, 0, 7.8, -(dTop * 0.5 + 0.12), p.trim, { r: [-0.06, 0, 0], t: trimPat }),
    bodyBox(wTop - 1.2, 1.3, 1.0, 0, 10.6, -(dTop * 0.5 + 0.15), p.secondary, { r: [-0.14, 0, 0], t: backPat }),
  );
  for (const s of SIDES) {
    out.push(
      // Angled beveled pectoral plates sweeping inward to the sternum
      bodyBox(3.6, 3.2, 1.0, s * 2.15, 9.35, dTop * 0.5 + 0.05, pecCol, {
        r: [-0.10, s * 0.22, s * -0.14],
        t: o.pat,
      }),
      // Angled dorsal scapula plates
      bodyBox(3.1, 3.0, 0.85, s * 2.1, 9.2, -(dTop * 0.5 + 0.05), p.main, {
        r: [0.08, s * -0.22, s * 0.14],
        t: backPat,
      }),
    );
  }
}

/** Faceted beveled helmet dome with stepped top crown, angled temporal sides, flared nape, and cheek-guards. */
function pushFacetedHelmBase(
  out: Part[],
  p: ArmorPalette,
  pat: number,
  opts?: { wide?: number; jaw?: boolean; jawCol?: number; cheekPat?: number },
): void {
  const w = opts?.wide ?? 0;
  const cheekPat = opts?.cheekPat ?? pat;
  out.push(
    // Stepped upper crown cap (beveled top silhouette, never a flat cube)
    headBox(7.8 + w, 1.4, 7.8 + w, 0, 8.35, -0.15, p.main, { t: pat }),
    headBox(8.9 + w, 2.2, 9.0 + w, 0, 6.95, -0.05, p.main, { t: pat }),
    // Flared sculpted nape guard
    headBox(8.6 + w, 4.4, 1.35, 0, 3.7, -4.25 - w * 0.2, p.main, { r: [0.10, 0, 0], t: pat }),
  );
  if (opts?.jaw) {
    out.push(
      headBox(7.8 + w, 2.2, 1.9, 0, 1.4, 3.65 + w * 0.2, opts.jawCol ?? p.shadow, { r: [-0.12, 0, 0], t: PAT.plate }),
    );
  }
  for (const s of SIDES) {
    out.push(
      // Angled cheek-guard tapering down toward jaw
      headBox(1.25, 4.3, 6.4, s * (4.2 + w * 0.35), 3.75, -0.55, p.main, {
        r: [0.06, s * -0.10, s * 0.08],
        t: cheekPat,
      }),
    );
  }
}

/** Layered cascading angled shoulder lames on armA/armB. */
function pushLayeredPauldron(
  out: Part[],
  side: -1 | 1,
  p: ArmorPalette,
  pat: number,
  scale = 1,
): void {
  out.push(
    // Upper tilted dome cap
    armBox(side, 4.8 * scale, 1.8 * scale, 4.8 * scale, side * 0.45 * scale, 1.2 * scale, 0, p.main, {
      r: [0, 0, side * -0.20],
      t: pat,
    }),
    // Beveled trim crest ridge along top seam
    armBox(side, 5.1 * scale, 0.72 * scale, 5.1 * scale, side * 0.55 * scale, 2.0 * scale, 0, p.trim, {
      r: [0, 0, side * -0.22],
      t: PAT.plate,
    }),
    // Outer cascading shoulder lame flaring outward
    armBox(side, 1.35 * scale, 3.1 * scale, 4.7 * scale, side * 2.35 * scale, -0.2 * scale, 0, p.secondary, {
      r: [0, 0, side * -0.32],
      t: pat,
    }),
  );
}

/** Tapered armored leg base respecting `playerView.ts` knee split (oy > -4.9 thigh, -5.8..-4.9 knee, < -5.8 shin). */
function pushArmoredLegBase(
  out: Part[],
  side: -1 | 1,
  p: ArmorPalette,
  pat: number,
  opts?: { heavy?: number; shinCol?: number; bootCol?: number; trimCol?: number },
): void {
  const h = opts?.heavy ?? 0;
  const shinCol = opts?.shinCol ?? p.secondary;
  const bootCol = opts?.bootCol ?? p.trim;
  const trimCol = opts?.trimCol ?? p.trim;
  out.push(
    // Tapered upper thigh cuisse (hip joint, oy > -4.9)
    legBox(side, 4.65 + h, 3.5, 4.65 + h, 0, -2.1, 0, p.main, { t: pat }),
    legBox(side, 4.35 + h, 1.7, 4.4 + h, 0, -4.05, 0.05, p.main, { t: pat }),
    // Outer beveled thigh lame
    legBox(side, 0.95, 3.6, 3.2, side * (2.35 + h * 0.4), -2.55, 0, p.secondary, {
      r: [0, 0, side * -0.14],
      t: PAT.plate,
    }),
    // Articulated beveled knee-cop (-5.8 <= oy <= -4.9 -> rides mKneeCapA/B)
    legBox(side, 3.1 + h, 1.9, 1.25, 0, -5.42, 2.25 + h * 0.3, trimCol, {
      r: [-0.14, 0, Math.PI / 4],
      t: PAT.plate,
    }),
    // Tapered shin greave + raised front shin keel (shin joint, oy < -5.8)
    legBox(side, 4.45 + h, 3.9, 4.5 + h, 0, -8.1, -0.05, shinCol, { t: pat }),
    legBox(side, 1.35, 3.8, 1.05, 0, -8.0, 2.25 + h * 0.3, trimCol, {
      r: [0.06, 0, 0],
      t: PAT.plate,
    }),
    // Armored sabaton boot + angled beveled toe-cap
    legBox(side, 4.75 + h, 2.4, 5.15 + h, 0, -10.7, 0.3, bootCol, { t: PAT.plate }),
    legBox(side, 3.8 + h, 1.25, 2.1, 0, -11.05, 2.55 + h * 0.3, trimCol, {
      r: [0.24, 0, 0],
      t: PAT.plate,
    }),
  );
}

// ---- 1. SKYDANCER (Hero Winged Valkyrie Set) --------------------------------------------

function skydancerHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushFacetedHelmBase(out, p, PAT.plate);
  out.push(
    // Swept V-angled golden brow diadem
    headBox(4.8, 1.05, 1.35, -2.25, 6.05, 4.15, p.trim, { r: [0.16, 0.14, 0.16], t: PAT.plate }),
    headBox(4.8, 1.05, 1.35, 2.25, 6.05, 4.15, p.trim, { r: [0.16, -0.14, -0.16], t: PAT.plate }),
    // Soaring gilded brow pinnacle & swept ivory dorsal plume crest
    headBox(1.3, 4.0, 1.6, 0, 8.95, 3.75, p.trim, { r: [-0.28, 0, 0], t: PAT.plate }),
    headBox(1.1, 2.4, 5.8, 0, 9.6, 0.3, p.secondary, { r: [-0.18, 0, 0], t: PAT.plumes }),
    headBox(0.9, 1.9, 4.6, 0, 9.2, -3.1, p.trim, { r: [-0.32, 0, 0], t: PAT.plumes }),
    // Recessed dark visor channel + crisp cyan Valkyrie visor slit
    headBox(8.1, 1.85, 0.65, 0, 4.55, 4.15, p.shadow, { t: PAT.plate }),
    headBox(7.5, 1.15, 0.85, 0, 4.55, 4.42, p.glow, { e: 1.3, t: PAT.crystal }),
    headBox(1.15, 2.4, 0.95, 0, 4.1, 4.6, p.trim, { r: [-0.08, 0, 0], t: PAT.plate }),
  );

  // Swept multi-feather angled Valkyrie helmet wings: 6 distinct graduated plume tiers per side!
  const plumeTiers: readonly [len: number, w: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, col: 'sec' | 'trim' | 'glow'][] = [
    [6.4, 1.45, 7.15, 8.65, -2.05, 0.44, -0.26, -0.58, 'sec'],
    [5.8, 1.35, 6.85, 7.45, -2.35, 0.38, -0.24, -0.46, 'trim'],
    [5.2, 1.30, 6.45, 6.30, -2.40, 0.32, -0.22, -0.36, 'sec'],
    [4.4, 1.20, 6.00, 5.20, -2.25, 0.25, -0.18, -0.28, 'glow'],
    [3.7, 1.10, 5.55, 4.25, -1.95, 0.18, -0.15, -0.20, 'sec'],
    [2.9, 1.00, 5.15, 3.40, -1.55, 0.12, -0.12, -0.14, 'trim'],
  ];
  for (const s of SIDES) {
    out.push(
      // Sculpted golden temple wing-clasp
      headBox(1.35, 2.2, 2.3, s * 4.8, 5.2, 0.55, p.trim, { r: [0.12, s * -0.16, s * -0.14], t: PAT.plate }),
    );
    for (const [len, w, x, y, z, rx, ry, rz, kind] of plumeTiers) {
      const col = kind === 'sec' ? p.secondary : kind === 'trim' ? p.trim : p.glow;
      out.push(
        headBox(0.85, len, w, s * x, y, z, col, {
          r: [rx, s * ry, s * rz],
          e: kind === 'glow' ? 1.1 : 0,
          t: kind === 'glow' ? PAT.crystal : PAT.plumes,
        }),
      );
    }
  }
  return out;
}

function skydancerChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 9.0, wMid: 8.0, wLow: 7.2, dTop: 4.9, pat: PAT.plate });
  out.push(
    // Sculpted V-notched gilded gorget collar
    bodyBox(9.3, 1.15, 5.2, 0, 11.45, 0.05, p.trim, { t: PAT.plate }),
    bodyBox(7.6, 0.95, 4.8, 0, 4.05, 0, p.trim, { t: PAT.plate }),
    // Glowing diamond wind-core nested inside gilded bezel
    bodyBox(2.5, 2.5, 0.95, 0, 8.75, 2.75, p.trim, { r: [0, 0, Math.PI / 4], t: PAT.plate }),
    bodyBox(1.75, 1.75, 1.1, 0, 8.75, 2.9, p.glow, { r: [0, 0, Math.PI / 4], e: 1.25, t: PAT.crystal }),
  );
  for (const s of SIDES) {
    out.push(
      // V-chevron gilded breastplate ribs converging toward sternum & waist
      bodyBox(4.0, 0.85, 0.9, s * 2.1, 9.85, 2.68, p.trim, { r: [-0.08, s * 0.16, s * 0.42], t: PAT.plate }),
      bodyBox(3.5, 0.75, 0.85, s * 1.75, 7.15, 2.55, p.trim, { r: [-0.06, s * 0.14, s * 0.46], t: PAT.plate }),
      bodyBox(2.9, 0.65, 0.85, s * 1.65, 5.55, 2.38, p.glow, {
        r: [-0.04, s * 0.12, s * 0.42],
        e: 1.05,
        t: PAT.crystal,
      }),
      // Dorsal gilded aero-chevrons framing the wing mounts
      bodyBox(3.4, 0.8, 0.85, s * 2.0, 9.75, -2.72, p.trim, { r: [0.10, s * -0.18, s * -0.38], t: PAT.plate }),
      // Layered wind-fin pauldrons (angled lames + 3 swept plume-fins)
      ...(() => {
        const ps: Part[] = [];
        pushLayeredPauldron(ps, s, p, PAT.plate, 1.02);
        return ps;
      })(),
      armBox(s, 0.95, 5.2, 2.4, s * 2.75, 2.55, -0.75, p.secondary, {
        r: [0.22, s * -0.18, s * -0.52],
        t: PAT.plumes,
      }),
      armBox(s, 0.9, 4.1, 1.9, s * 3.15, 1.25, -0.9, p.trim, {
        r: [0.16, s * -0.16, s * -0.36],
        t: PAT.plumes,
      }),
      armBox(s, 0.8, 3.0, 1.4, s * 3.1, 0.15, -0.8, p.glow, {
        r: [0.12, s * -0.14, s * -0.24],
        e: 1.1,
        t: PAT.crystal,
      }),
      // Flared gilded aero-gauntlets with swept elbow-fin
      foreBox(s, 4.25, 2.7, 4.25, 0, -2.55, 0, p.main, { t: PAT.plate }),
      foreBox(s, 4.55, 0.85, 4.55, 0, -1.4, 0, p.trim, { t: PAT.plate }),
      foreBox(s, 0.85, 2.6, 1.6, s * 2.25, -1.6, -0.55, p.secondary, {
        r: [0.24, s * -0.12, s * -0.28],
        t: PAT.plumes,
      }),
      foreBox(s, 3.85, 1.45, 4.0, 0, -4.45, 0.2, p.trim, { t: PAT.plate }),
      foreBox(s, 0.8, 1.4, 1.25, s * 2.15, -2.65, 0.1, p.glow, { e: 1.15, t: PAT.crystal }),
    );
  }
  return out;
}

function skydancerLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.9, 1.55, 5.0, 0, 1.15, 0, p.trim, { t: PAT.plate }),
    bodyBox(2.25, 2.25, 1.0, 0, 1.15, 2.55, p.glow, { r: [0, 0, Math.PI / 4], e: 1.15, t: PAT.crystal }),
    // Front V-pointed aero loin-crest
    bodyBox(2.4, 3.0, 0.85, 0, -0.65, 2.45, p.secondary, { r: [-0.14, 0, 0], t: PAT.plumes }),
  ];
  for (const s of SIDES) {
    out.push(
      // Dual overlapping swept aero hip-tassets
      bodyBox(1.15, 3.9, 4.3, s * 4.55, -0.45, -0.1, p.secondary, { r: [0.06, 0, s * -0.22], t: PAT.plumes }),
      bodyBox(1.0, 2.9, 3.4, s * 4.85, -1.45, -0.45, p.trim, { r: [0.12, 0, s * -0.32], t: PAT.plumes }),
    );
    pushArmoredLegBase(out, s, p, PAT.plate, { shinCol: p.secondary, bootCol: p.trim, trimCol: p.trim });
    out.push(
      // Multi-feather winged ankle-spurs flaring back from outer calves/ankles (oy < -5.8 -> shin joint)
      legBox(s, 0.85, 4.7, 2.1, s * 2.6, -7.85, -1.25, p.secondary, {
        r: [-0.34, s * 0.22, s * -0.28],
        t: PAT.plumes,
      }),
      legBox(s, 0.8, 3.6, 1.75, s * 2.7, -9.15, -1.55, p.trim, {
        r: [-0.42, s * 0.24, s * -0.22],
        t: PAT.plumes,
      }),
      legBox(s, 0.75, 2.5, 1.35, s * 2.45, -10.15, -1.75, p.glow, {
        r: [-0.46, s * 0.18, s * -0.16],
        e: 1.15,
        t: PAT.crystal,
      }),
    );
  }
  return out;
}

// ---- 2. DUELIST (Hero Eclipse Horned Set) -----------------------------------------------

function duelistHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushFacetedHelmBase(out, p, PAT.chitin, { jaw: true, jawCol: p.shadow });
  out.push(
    // Swept dorsal obsidian fin-crest + razor brow overhang
    headBox(1.4, 2.3, 6.4, 0, 9.15, -0.9, p.secondary, { r: [-0.20, 0, 0], t: PAT.chitin }),
    headBox(1.0, 1.6, 3.6, 0, 8.75, -4.1, p.trim, { r: [-0.36, 0, 0], t: PAT.plate }),
    headBox(9.2, 1.15, 2.1, 0, 5.95, 3.95, p.secondary, { r: [0.22, 0, 0], t: PAT.plate }),
    // Dark recessed visor channel + sharp nasal divider
    headBox(8.1, 1.9, 0.65, 0, 4.45, 4.15, p.shadow, { t: PAT.plate }),
    headBox(1.1, 2.6, 1.0, 0, 4.15, 4.55, p.main, { r: [-0.10, 0, 0], t: PAT.chitin }),
  );
  for (const s of SIDES) {
    out.push(
      // Razor-sharp V-angled crimson visor slits
      headBox(3.85, 0.95, 0.9, s * 1.95, 4.55, 4.42, p.glow, {
        r: [0, s * -0.14, s * 0.24],
        e: 1.5,
        t: PAT.crystal,
      }),
      // Angled serrated cheek-blade flare
      headBox(0.95, 3.1, 2.2, s * 4.45, 2.75, 2.45, p.secondary, {
        r: [0.18, s * -0.22, s * 0.20],
        t: PAT.plate,
      }),
      // Multi-segment curved swept obsidian demonic horns (4 angled tapered segments per horn!)
      // Segment 1: heavy root angling out & slightly forward from brow
      headBox(1.75, 2.9, 1.75, s * 3.1, 7.25, 2.85, p.shadow, {
        r: [-0.24, s * 0.14, s * -0.44],
        t: PAT.chitin,
      }),
      // Segment 2: sweeping backward & flaring wider
      headBox(1.45, 3.2, 1.45, s * 4.75, 9.2, 1.85, p.main, {
        r: [-0.48, s * 0.08, s * -0.52],
        t: PAT.chitin,
      }),
      // Segment 3: arching upward & hooking back
      headBox(1.15, 3.1, 1.15, s * 5.9, 11.45, 0.25, p.secondary, {
        r: [-0.34, s * -0.10, s * -0.20],
        t: PAT.chitin,
      }),
      // Segment 4: slender razor-curved amethyst/crimson horn tip hooking subtly inward
      headBox(0.85, 2.8, 0.85, s * 6.0, 13.65, -0.75, p.trim, {
        r: [-0.14, s * -0.14, s * 0.12],
        e: 0.9,
        t: PAT.crystal,
      }),
    );
  }
  return out;
}

function duelistChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 9.0, wMid: 7.9, wLow: 7.0, dTop: 4.9, pat: PAT.chitin, trimPat: PAT.plate });
  out.push(
    // Dramatic flared gothic cape-collar behind neck
    bodyBox(9.4, 3.2, 1.2, 0, 12.6, -2.65, p.secondary, { r: [-0.28, 0, 0], t: PAT.plate }),
    bodyBox(9.7, 0.75, 1.35, 0, 14.0, -3.05, p.trim, { r: [-0.28, 0, 0], t: PAT.plate }),
    // Asymmetric crimson-magenta eclipse fracture slash recessed across sternum
    bodyBox(1.4, 4.7, 1.0, 0.1, 8.45, 2.68, p.glow, { r: [0, 0, -0.34], e: 1.45, t: PAT.crystal }),
    bodyBox(2.5, 1.15, 0.95, 0.45, 8.65, 2.62, p.trim, { r: [0, 0, 0.52], e: 1.15, t: PAT.crystal }),
  );
  for (const s of SIDES) {
    out.push(
      // Swept high gothic collar side-wings
      bodyBox(1.1, 3.4, 4.4, s * 4.65, 12.4, -0.45, p.secondary, {
        r: [0.08, s * -0.16, s * -0.26],
        t: PAT.plate,
      }),
      bodyBox(0.85, 0.85, 4.5, s * 5.05, 13.9, -0.5, p.trim, {
        r: [0.08, s * -0.16, s * -0.26],
        t: PAT.plate,
      }),
      // Split swallowtail eclipse battle-coat tails on back (-z)
      bodyBox(3.4, 5.2, 0.9, s * 2.15, 1.35, -2.55, p.secondary, {
        r: [0.20, s * -0.10, s * -0.12],
        t: PAT.streaks,
      }),
      // Predatory clawed obsidian gauntlets + swept elbow-blade spur
      foreBox(s, 4.25, 2.8, 4.25, 0, -2.55, 0, p.main, { t: PAT.chitin }),
      foreBox(s, 0.9, 2.9, 1.65, s * 2.25, -1.45, -0.5, p.trim, {
        r: [0.26, 0, s * -0.28],
        t: PAT.plate,
      }),
      foreBox(s, 3.5, 0.95, 1.0, 0, -2.95, 2.15, p.glow, { r: [0, 0, s * -0.16], e: 1.25, t: PAT.crystal }),
      // Twin dark hand/wrist talon spurs
      foreBox(s, 0.7, 2.3, 0.9, s * 1.1, -5.65, 1.55, p.trim, { r: [0.24, 0, 0], t: PAT.plate }),
      foreBox(s, 0.7, 2.3, 0.9, s * -0.6, -5.65, 1.55, p.shadow, { r: [0.24, 0, 0], t: PAT.plate }),
    );
  }
  // Iconic asymmetric gothic pauldrons:
  // Left arm (+1, armB): towering 3-lame spiked gothic pauldron with crimson fracture seam
  pushLayeredPauldron(out, 1, p, PAT.chitin, 1.12);
  out.push(
    armBox(1, 1.2, 5.6, 2.7, 3.05, 2.85, -0.25, p.secondary, { r: [0.14, -0.12, -0.50], t: PAT.plate }),
    armBox(1, 1.0, 4.3, 2.1, 3.7, 1.35, 0.55, p.trim, { r: [-0.14, 0.10, -0.68], t: PAT.plate }),
    armBox(1, 0.9, 3.6, 1.8, 3.2, 2.2, -1.35, p.main, { r: [0.32, -0.18, -0.44], t: PAT.chitin }),
    armBox(1, 1.0, 2.9, 0.9, 2.75, 1.65, 2.4, p.glow, { r: [0, 0, -0.36], e: 1.35, t: PAT.crystal }),
    // Right arm (-1, armA): sleek agile duelist fencing blade-guard
    armBox(-1, 4.5, 1.9, 4.5, -0.35, 0.85, 0, p.main, { r: [0, 0, 0.18], t: PAT.chitin }),
    armBox(-1, 1.0, 3.9, 2.2, -2.5, 1.8, -0.35, p.trim, { r: [0.20, 0.12, 0.46], t: PAT.plate }),
  );
  return out;
}

function duelistLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.9, 1.6, 5.0, 0, 1.05, 0, p.shadow, { t: PAT.plate }),
    bodyBox(2.4, 1.35, 1.0, 0, 1.05, 2.55, p.glow, { e: 1.3, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      // Tapered gothic duelist tassets fanning over hips/thighs
      bodyBox(1.1, 4.3, 3.8, s * 4.5, -0.7, 0.1, p.main, { r: [0.06, s * 0.12, s * -0.22], t: PAT.chitin }),
      bodyBox(0.95, 3.2, 2.6, s * 4.8, -1.8, -0.6, p.trim, { r: [0.14, s * 0.14, s * -0.30], t: PAT.plate }),
      bodyBox(2.4, 3.4, 0.85, s * 2.1, -0.75, 2.45, p.secondary, { r: [-0.14, s * 0.14, s * -0.16], t: PAT.plate }),
    );
    pushArmoredLegBase(out, s, p, PAT.chitin, { shinCol: p.shadow, bootCol: p.main, trimCol: p.secondary });
    out.push(
      // Glowing diamond crimson knee-guard core inside gothic knee-cop (oy = -5.45 -> knee cap joint)
      legBox(s, 2.25, 2.25, 1.35, 0, -5.48, 2.42, p.glow, {
        r: [-0.14, 0, Math.PI / 4],
        e: 1.38,
        t: PAT.crystal,
      }),
      // Swept gothic calf/heel blade-spur (oy < -5.8 -> shin joint)
      legBox(s, 0.85, 3.2, 1.8, s * 2.35, -8.35, -1.15, p.trim, {
        r: [-0.30, s * 0.16, s * -0.22],
        t: PAT.plate,
      }),
    );
  }
  return out;
}

// ---- 3. STORMCALLER (Hero Tempest Halo Set) ---------------------------------------------

function stormcallerHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushFacetedHelmBase(out, p, PAT.runes, { cheekPat: PAT.runes });
  out.push(
    // Silver storm brow band + angled cobalt hood-brow
    headBox(9.2, 1.0, 9.2, 0, 5.75, 0.1, p.trim, { t: PAT.plate }),
    headBox(8.6, 1.25, 1.8, 0, 6.45, 3.85, p.secondary, { r: [0.20, 0, 0], t: PAT.runes }),
    // Dark recessed storm visor + central silver nasal lightning-ridge
    headBox(8.0, 1.85, 0.65, 0, 4.55, 4.15, p.shadow, { t: PAT.plate }),
    headBox(1.05, 2.6, 0.95, 0, 4.25, 4.55, p.trim, { t: PAT.plate }),
    // Central 2-segment zigzag lightning crown spire
    headBox(1.05, 2.9, 1.05, 0, 9.25, 3.6, p.trim, { r: [-0.24, 0, 0.18], t: PAT.plate }),
    headBox(0.9, 2.9, 0.9, 0.28, 11.6, 3.05, p.glow, { r: [-0.16, 0, -0.24], e: 1.4, t: PAT.crystal }),
  );
  for (const s of SIDES) {
    out.push(
      // Crackling slanted electric-blue optical visors
      headBox(2.9, 1.15, 0.9, s * 2.0, 4.55, 4.4, p.glow, {
        r: [0, s * -0.10, s * 0.14],
        e: 1.4,
        t: PAT.crystal,
      }),
      // Swept twin-coil thunder crown wrapping temples + forked glowing lightning antennae!
      headBox(1.15, 1.25, 3.8, s * 4.7, 6.2, 0.2, p.trim, {
        r: [0.18, s * -0.16, s * -0.22],
        t: PAT.plate,
      }),
      headBox(1.0, 3.4, 1.05, s * 3.85, 8.35, 2.15, p.trim, {
        r: [-0.24, s * -0.12, s * -0.46],
        t: PAT.plate,
      }),
      headBox(0.85, 3.3, 0.85, s * 5.25, 10.95, 1.15, p.glow, {
        r: [-0.18, 0, s * -0.22],
        e: 1.42,
        t: PAT.crystal,
      }),
      // Secondary swept rear lightning antenna fork
      headBox(0.85, 3.1, 0.85, s * 4.95, 8.2, -1.75, p.trim, {
        r: [0.34, s * -0.16, s * -0.52],
        t: PAT.plate,
      }),
      headBox(0.75, 2.4, 0.75, s * 5.85, 10.15, -2.55, p.glow, {
        r: [0.24, 0, s * -0.26],
        e: 1.35,
        t: PAT.crystal,
      }),
    );
  }
  return out;
}

function stormcallerChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 9.1, wMid: 8.0, wLow: 7.3, dTop: 4.9, pat: PAT.runes });
  out.push(
    // Cobalt storm-mantle collar
    bodyBox(9.5, 2.0, 5.4, 0, 10.9, -0.1, p.secondary, { t: PAT.runes }),
    // Recessed glowing electric-blue arc-reactor + silver capacitor frame
    bodyBox(2.75, 2.75, 0.95, 0, 8.35, 2.65, p.trim, { r: [0, 0, Math.PI / 4], t: PAT.plate }),
    bodyBox(1.85, 1.85, 1.12, 0, 8.35, 2.8, p.glow, { r: [0, 0, Math.PI / 4], e: 1.35, t: PAT.crystal }),
  );

  // Floating 12-segment dorsal storm-halo ring hovering behind upper back (balanced HDR `e: 1.5`)
  const haloSegments = 12;
  const haloR = 5.65;
  const haloY = 12.1;
  const haloZ = -4.65;
  for (let i = 0; i < haloSegments; i++) {
    const a = (i / haloSegments) * Math.PI * 2;
    const hx = Math.cos(a) * haloR;
    const hy = haloY + Math.sin(a) * haloR;
    const isNode = i % 3 === 0;
    out.push(
      bodyBox(
        isNode ? 1.55 : 2.55,
        isNode ? 1.55 : 0.85,
        0.9,
        hx,
        hy,
        haloZ - Math.sin(a) * 0.65,
        isNode ? p.trim : p.glow,
        {
          r: [0.14, 0, a + Math.PI / 2],
          e: isNode ? 1.15 : 1.5,
          t: PAT.crystal,
        },
      ),
    );
    // Cardinal outer conductor spikes projecting from the halo nodes
    if (isNode) {
      out.push(
        bodyBox(0.85, 2.0, 0.8, Math.cos(a) * (haloR + 1.35), haloY + Math.sin(a) * (haloR + 1.35), haloZ - Math.sin(a) * 0.8, p.trim, {
          r: [0.14, 0, a - Math.PI / 2],
          e: 0.9,
          t: PAT.plate,
        }),
      );
    }
  }

  for (const s of SIDES) {
    out.push(
      // Diagonal silver chest conductor ribs feeding the arc-reactor
      bodyBox(3.4, 0.75, 0.85, s * 2.15, 9.75, 2.65, p.trim, { r: [-0.08, s * 0.16, s * 0.44], t: PAT.plate }),
      bodyBox(3.0, 0.65, 0.85, s * 1.85, 6.85, 2.48, p.glow, {
        r: [-0.04, s * 0.14, s * -0.40],
        e: 1.15,
        t: PAT.crystal,
      }),
    );
    // Angled layered storm-plate pauldrons + twin curved coils + crackling cyan conductor ring
    pushLayeredPauldron(out, s, p, PAT.runes, 1.04);
    out.push(
      armBox(s, 1.05, 3.3, 1.05, s * 2.2, 2.65, 0.85, p.trim, { r: [-0.26, 0, s * -0.44], t: PAT.plate }),
      armBox(s, 1.05, 3.3, 1.05, s * 2.2, 2.65, -0.85, p.trim, { r: [0.26, 0, s * -0.44], t: PAT.plate }),
      armBox(s, 0.95, 1.25, 2.85, s * 2.95, 3.85, 0, p.glow, { r: [0, 0, s * -0.26], e: 1.38, t: PAT.crystal }),
      armBox(s, 4.9, 0.65, 4.9, s * 0.45, 0.25, 0, p.glow, { r: [0, 0, s * -0.22], e: 1.2, t: PAT.crystal }),
      // Storm-channeler gauntlets with twin crackling conductor rings + blade vane
      foreBox(s, 4.2, 2.7, 4.2, 0, -2.55, 0, p.main, { t: PAT.runes }),
      foreBox(s, 4.55, 0.72, 4.55, 0, -1.7, 0, p.glow, { e: 1.3, t: PAT.crystal }),
      foreBox(s, 4.55, 0.72, 4.55, 0, -3.3, 0, p.trim, { t: PAT.plate }),
      foreBox(s, 0.85, 2.6, 1.5, s * 2.2, -2.3, -0.35, p.trim, { r: [0.18, 0, s * -0.22], t: PAT.plate }),
    );
  }
  return out;
}

function stormcallerLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(9.0, 1.7, 5.0, 0, 1.1, 0, p.secondary, { t: PAT.runes }),
    bodyBox(2.2, 1.65, 1.0, 0, 1.1, 2.55, p.glow, { r: [0, 0, Math.PI / 4], e: 1.3, t: PAT.crystal }),
    // Front rune-etched storm loin-tabard
    bodyBox(2.6, 3.6, 0.85, 0, -0.85, 2.45, p.main, { r: [-0.10, 0, 0], t: PAT.runes }),
  ];
  for (const s of SIDES) {
    out.push(
      bodyBox(1.15, 3.7, 4.2, s * 4.55, -0.6, 0, p.secondary, { r: [0, 0, s * -0.20], t: PAT.runes }),
    );
    pushArmoredLegBase(out, s, p, PAT.runes, { shinCol: p.secondary, bootCol: p.main, trimCol: p.trim });
    out.push(
      // Glowing cyan capacitor rune on knee-cop (oy = -5.45 -> knee cap joint)
      legBox(s, 2.0, 1.8, 1.35, 0, -5.42, 2.38, p.glow, {
        r: [-0.14, 0, Math.PI / 4],
        e: 1.3,
        t: PAT.crystal,
      }),
      // Rune-crested shin lightning bar & swept electric ankle-spurs (oy < -5.8 -> shin joint)
      legBox(s, 0.9, 3.4, 0.95, 0, -8.1, 2.45, p.glow, { r: [0.06, 0, 0], e: 1.25, t: PAT.crystal }),
      legBox(s, 0.95, 1.1, 3.0, s * 1.55, -10.35, -2.55, p.glow, {
        r: [-0.30, s * 0.18, 0],
        e: 1.35,
        t: PAT.crystal,
      }),
      legBox(s, 0.85, 1.0, 2.4, s * 2.25, -8.9, -2.15, p.trim, {
        r: [-0.38, s * 0.24, s * -0.18],
        t: PAT.plate,
      }),
    );
  }
  return out;
}

// ---- 4. CRUCIBLE (Hero Solar Juggernaut Set) --------------------------------------------

function crucibleHelm(p: ArmorPalette): Part[] {
  const visorCol = 0xfff2b8;
  const out: Part[] = [];
  pushFacetedHelmBase(out, p, PAT.plate, { wide: 0.4, jaw: true, jawCol: p.main, cheekPat: PAT.ember });
  out.push(
    // Heavy solar-gold fortress brow ridge & chin bastion
    headBox(9.7, 1.1, 9.7, 0, 5.95, 0.08, p.trim, { t: PAT.plate }),
    headBox(9.4, 0.95, 2.35, 0, 0.45, 3.9, p.trim, { r: [-0.10, 0, 0], t: PAT.plate }),
    // Dark recessed T-visor frame + blazing white-gold T-visor (`e: 1.55`)
    headBox(8.2, 2.1, 0.7, 0, 4.6, 4.25, p.shadow, { t: PAT.plate }),
    headBox(7.6, 1.25, 0.95, 0, 4.6, 4.55, visorCol, { e: 1.55, t: PAT.crystal }),
    headBox(1.45, 4.1, 0.95, 0, 3.15, 4.6, visorCol, { e: 1.55, t: PAT.crystal }),
  );
  for (const s of SIDES) {
    out.push(
      // Cheek-bastion furnace intake vents + golden bevel bars
      headBox(1.5, 1.1, 3.0, s * 4.55, 2.85, 2.65, p.trim, { r: [0.10, s * -0.12, 0], t: PAT.plate }),
      headBox(1.0, 0.9, 2.2, s * 4.5, 4.35, 1.55, p.glow, { e: 1.15, t: PAT.ember }),
    );
  }
  // 7-ray radial molten solar sun-crown spikes fanning across the greathelm
  const rays: readonly number[] = [-0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84];
  for (let i = 0; i < rays.length; i++) {
    const a = rays[i];
    const distFromCenter = Math.abs(i - 3);
    const h = 4.6 - distFromCenter * 0.65;
    const isApex = i === 3;
    out.push(
      headBox(
        isApex ? 1.2 : 0.95,
        h,
        1.15,
        Math.sin(a) * 4.15,
        8.85 + Math.cos(a) * 1.55,
        2.15 - distFromCenter * 0.35,
        isApex ? visorCol : p.trim,
        {
          r: [-0.20, 0, -a],
          e: isApex ? 1.45 : distFromCenter === 1 ? 1.0 : 0.75,
          t: PAT.plate,
        },
      ),
    );
  }
  return out;
}

function crucibleChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, {
    wTop: 9.6,
    wMid: 8.5,
    wLow: 7.7,
    dTop: 5.4,
    pat: PAT.ember,
    trimPat: PAT.plate,
    pectoralCol: p.secondary,
  });
  out.push(
    // Heavy fortress gorget + spiked lower waist bastion rim
    bodyBox(10.0, 1.55, 5.8, 0, 11.45, 0.05, p.trim, { t: PAT.plate }),
    bodyBox(9.2, 1.05, 5.4, 0, 4.05, 0, p.trim, { t: PAT.plate }),
    // Sculpted ribbed obsidian furnace breastplate plates + recessed magma core + forged grate bars!
    bodyBox(4.3, 4.0, 0.85, 0, 8.35, 2.75, p.shadow, { t: PAT.plate }),
    bodyBox(3.45, 3.2, 1.05, 0, 8.35, 2.95, p.glow, { e: 1.55, t: PAT.ember }),
    bodyBox(1.65, 1.85, 1.14, 0, 8.35, 3.03, 0xfff0b0, { e: 1.6, t: PAT.crystal }),
    // Horizontal & vertical forged obsidian furnace grate bars
    bodyBox(4.1, 0.52, 1.25, 0, 9.35, 3.08, p.shadow, { t: PAT.plate }),
    bodyBox(4.1, 0.52, 1.25, 0, 7.35, 3.08, p.shadow, { t: PAT.plate }),
    bodyBox(0.52, 3.6, 1.22, -1.05, 8.35, 3.06, p.shadow, { t: PAT.plate }),
    bodyBox(0.52, 3.6, 1.22, 1.05, 8.35, 3.06, p.shadow, { t: PAT.plate }),
  );
  for (const s of SIDES) {
    out.push(
      // Ribbed obsidian abdominal/side furnace plates
      bodyBox(2.2, 0.85, 1.0, s * 2.95, 6.25, 2.45, p.trim, { r: [0, s * 0.24, s * -0.18], t: PAT.plate }),
      // Dorsal furnace exhaust vents on back (-z)
      bodyBox(2.2, 2.6, 1.05, s * 2.3, 9.35, -2.9, p.shadow, { r: [0.16, s * -0.18, 0], t: PAT.plate }),
      bodyBox(1.4, 1.7, 1.12, s * 2.3, 9.35, -2.98, p.glow, { r: [0.16, s * -0.18, 0], e: 1.35, t: PAT.ember }),
    );
    // Towering spiked furnace pauldrons (massive 3-lame fortress bastion + magma vent + 3 war-spikes)
    pushLayeredPauldron(out, s, p, PAT.plate, 1.18);
    out.push(
      armBox(s, 4.6, 1.0, 1.1, s * 0.65, 0.9, 2.75, p.glow, { e: 1.38, t: PAT.ember }),
      // 3 towering golden war-spikes fanning off each furnace pauldron
      armBox(s, 1.25, 3.9, 1.25, s * 1.95, 3.95, 1.1, p.trim, { r: [-0.26, 0, s * -0.36], t: PAT.plate }),
      armBox(s, 1.35, 4.5, 1.35, s * 2.35, 4.2, 0, p.trim, { r: [0, 0, s * -0.44], t: PAT.plate }),
      armBox(s, 1.25, 3.9, 1.25, s * 1.95, 3.95, -1.1, p.trim, { r: [0.26, 0, s * -0.36], t: PAT.plate }),
      // Heavy volcanic furnace gauntlets with elbow spike & magma knuckle-vent
      foreBox(s, 4.6, 3.1, 4.6, 0, -2.6, 0, p.main, { t: PAT.plate }),
      foreBox(s, 4.95, 1.0, 4.95, 0, -1.25, 0, p.trim, { t: PAT.plate }),
      foreBox(s, 1.1, 2.3, 1.3, s * 2.45, -1.1, -0.3, p.trim, { r: [0.20, 0, s * -0.38], t: PAT.plate }),
      foreBox(s, 4.2, 1.6, 4.3, 0, -4.55, 0.2, p.main, { t: PAT.plate }),
      foreBox(s, 3.0, 0.95, 1.1, 0, -4.8, 2.15, p.glow, { e: 1.4, t: PAT.ember }),
    );
  }
  return out;
}

function crucibleLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // Massive juggernaut war-belt + segmented layered front loin-tasset
    bodyBox(9.5, 1.9, 5.4, 0, 1.15, 0, p.trim, { t: PAT.plate }),
    bodyBox(3.4, 2.4, 1.15, 0, -0.25, 2.65, p.main, { r: [-0.08, 0, 0], t: PAT.plate }),
    bodyBox(2.8, 1.8, 1.05, 0, -1.75, 2.72, p.trim, { r: [-0.14, 0, 0], t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      bodyBox(1.35, 3.9, 4.9, s * 4.85, -0.55, 0, p.main, { r: [0, 0, s * -0.18], t: PAT.plate }),
      bodyBox(1.1, 0.8, 5.0, s * 5.05, -2.1, 0, p.trim, { r: [0, 0, s * -0.18], t: PAT.plate }),
    );
    pushArmoredLegBase(out, s, p, PAT.plate, { heavy: 0.32, shinCol: p.secondary, bootCol: p.main, trimCol: p.trim });
    out.push(
      // Spiked juggernaut magma knee-guard (oy = -5.45 -> knee cap joint)
      legBox(s, 2.35, 1.65, 1.45, 0, -5.45, 2.58, p.glow, { e: 1.45, t: PAT.ember }),
      legBox(s, 1.1, 2.2, 1.45, 0, -5.3, 3.05, p.trim, { r: [0.46, 0, 0], t: PAT.plate }),
      // Flared gilded sabaton ankle-collar (oy < -5.8 -> shin joint)
      legBox(s, 5.3, 0.9, 5.7, 0, -9.45, 0.4, p.trim, { t: PAT.plate }),
    );
  }
  return out;
}

// ---- 5. ENRICHED TIERED ARCHETYPES (melee, ranged, magic, summon, hide) -----------------

function meleeHelm(p: ArmorPalette): Part[] {
  const highTier = p.tier >= 5;
  const out: Part[] = [];
  pushFacetedHelmBase(out, p, PAT.plate, { jaw: true, jawCol: p.secondary });
  out.push(
    // Angled knight brow ridge + swept dorsal crest fin
    headBox(9.4, 1.05, 9.3, 0, 5.75, 0.1, p.trim, { t: PAT.plate }),
    headBox(8.6, 1.1, 1.9, 0, 6.2, 3.85, p.main, { r: [0.18, 0, 0], t: PAT.plate }),
    headBox(1.2, 2.3, 6.8, 0, 9.25, -0.35, p.trim, { r: [-0.14, 0, 0], t: PAT.plate }),
    // Recessed visor slit (glows only on tier >= 5) + beveled nasal guard
    headBox(7.5, 1.25, 0.85, 0, 4.45, 4.35, highTier ? p.glow : p.shadow, {
      e: highTier ? 1.15 : 0,
      t: highTier ? PAT.crystal : PAT.plate,
    }),
    headBox(1.3, 3.2, 1.0, 0, 3.6, 4.55, p.trim, { r: [-0.08, 0, 0], t: PAT.plate }),
  );
  return out;
}

function meleeChest(p: ArmorPalette): Part[] {
  const highTier = p.tier >= 5;
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 9.1, wMid: 8.1, wLow: 7.4, dTop: 5.0, pat: PAT.plate });
  out.push(
    bodyBox(9.4, 1.25, 5.3, 0, 11.3, 0, p.trim, { t: PAT.plate }),
    bodyBox(7.6, 1.0, 5.0, 0, 4.1, 0, p.trim, { t: PAT.plate }),
    bodyBox(2.4, 2.4, 0.95, 0, 8.45, 2.68, highTier ? p.glow : p.trim, {
      r: [0, 0, Math.PI / 4],
      e: highTier ? 1.05 : 0,
      t: highTier ? PAT.crystal : PAT.plate,
    }),
  );
  for (const s of SIDES) {
    // Layered angled knight shoulder lames
    pushLayeredPauldron(out, s, p, PAT.plate, 1.04);
    out.push(
      // Armored forearm cuffs + beveled elbow-cop
      foreBox(s, 4.25, 2.65, 4.25, 0, -2.55, 0, p.main, { t: PAT.plate }),
      foreBox(s, 1.0, 1.8, 1.4, s * 2.2, -1.2, -0.3, p.trim, { r: [0.16, 0, s * -0.22], t: PAT.plate }),
      foreBox(s, 4.5, 0.78, 4.5, 0, -1.5, 0, highTier ? p.glow : p.trim, {
        e: highTier ? 0.95 : 0,
        t: PAT.plate,
      }),
    );
  }
  return out;
}

function meleeLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(9.0, 1.65, 5.1, 0, 1.05, 0, p.trim, { t: PAT.plate }),
    bodyBox(2.8, 2.6, 0.9, 0, -0.5, 2.45, p.main, { r: [-0.10, 0, 0], t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      bodyBox(1.1, 3.3, 4.2, s * 4.55, -0.5, 0, p.secondary, { r: [0, 0, s * -0.18], t: PAT.plate }),
    );
    pushArmoredLegBase(out, s, p, PAT.plate, { shinCol: p.main, bootCol: p.trim, trimCol: p.trim });
  }
  return out;
}

function rangedHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // Sculpted hooded scout cowl with peaked overhanging brim & tapered back hood tip
    headBox(8.2, 1.4, 8.6, 0, 8.2, -0.35, p.main, { r: [-0.10, 0, 0], t: PAT.streaks }),
    headBox(9.1, 2.5, 9.6, 0, 6.85, 0.1, p.main, { t: PAT.streaks }),
    headBox(9.4, 1.1, 2.6, 0, 6.15, 4.25, p.trim, { r: [0.24, 0, 0], t: PAT.streaks }),
    headBox(8.4, 5.1, 2.0, 0, 4.0, -4.35, p.main, { r: [0.14, 0, 0], t: PAT.streaks }),
    headBox(4.8, 2.2, 2.4, 0, 6.8, -5.2, p.secondary, { r: [-0.32, 0, 0], t: PAT.streaks }),
    // Lower face-scarf wrap
    headBox(8.6, 1.9, 2.0, 0, 1.25, 3.65, p.secondary, { r: [-0.10, 0, 0], t: PAT.streaks }),
    // Glowing tactical rangefinder monocle over right eye (-x) + lens housing & strap
    headBox(2.4, 1.75, 1.05, -2.0, 4.6, 4.48, p.glow, { e: 1.1, t: PAT.crystal }),
    headBox(2.75, 2.1, 0.78, -2.0, 4.6, 4.25, p.trim, { t: PAT.plate }),
    headBox(1.0, 0.95, 4.3, -4.35, 4.6, 2.2, p.trim, { t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      headBox(1.15, 4.8, 7.6, s * 4.25, 3.9, -0.35, p.main, { r: [0.06, s * -0.08, s * 0.08], t: PAT.streaks }),
    );
  }
  return out;
}

function rangedChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 8.8, wMid: 7.8, wLow: 7.1, dTop: 4.7, pat: PAT.streaks, trimPat: PAT.plate });
  out.push(
    // Diagonal scout chest bandolier + 3 angled utility pouches
    bodyBox(1.55, 9.2, 5.05, 0, 7.65, 0.12, p.trim, { r: [0, 0, -0.58], t: PAT.plate }),
    bodyBox(1.35, 1.75, 1.0, -1.7, 6.3, 2.55, p.secondary, { r: [0, 0, -0.22], t: PAT.streaks }),
    bodyBox(1.35, 1.75, 1.0, 0.1, 7.8, 2.6, p.secondary, { r: [0, 0, -0.22], t: PAT.streaks }),
    bodyBox(1.35, 1.75, 1.0, 1.65, 9.3, 2.55, p.secondary, { r: [0, 0, -0.22], t: PAT.streaks }),
    // Asymmetric archer pauldron: layered 3-part bow-arm guard (+1), sleek draw-arm strap (-1)
    ...(() => {
      const ps: Part[] = [];
      pushLayeredPauldron(ps, 1, p, PAT.plate, 1.0);
      return ps;
    })(),
    armBox(-1, 4.2, 1.35, 4.3, -0.15, 0.55, 0, p.trim, { r: [0, 0, 0.14], t: PAT.streaks }),
  );
  for (const s of SIDES) {
    out.push(
      foreBox(s, 4.15, 2.55, 4.15, 0, -2.6, 0, p.secondary, { t: PAT.streaks }),
      foreBox(s, 4.35, 0.72, 4.35, 0, -2.6, 0, p.trim, { t: PAT.plate }),
    );
  }
  return out;
}

function rangedLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.8, 1.6, 4.9, 0, 1.1, 0, p.trim, { t: PAT.streaks }),
    bodyBox(1.6, 2.4, 2.6, 4.5, 0.5, -0.3, p.secondary, { r: [0, 0, -0.14], t: PAT.streaks }),
    bodyBox(1.2, 2.6, 1.8, -4.45, 0.3, -0.2, p.trim, { r: [0.14, 0, 0.16], t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.5, 4.4, 4.5, 0, -2.55, 0, p.main, { t: PAT.streaks }),
      // Articulated scout knee-cop (-5.8 <= oy <= -4.9)
      legBox(s, 2.8, 1.75, 1.1, 0, -5.4, 2.15, p.trim, { r: [-0.14, 0, Math.PI / 4], t: PAT.plate }),
      // Cuffed laced scout boots (oy < -5.8)
      legBox(s, 4.65, 4.5, 4.8, 0, -9.1, 0.15, p.secondary, { t: PAT.streaks }),
      legBox(s, 4.85, 0.85, 5.0, 0, -7.15, 0.15, p.trim, { r: [0.06, 0, 0], t: PAT.plate }),
      legBox(s, 1.9, 2.6, 0.8, 0, -9.0, 2.4, p.trim, { t: PAT.bands }),
    );
  }
  return out;
}

function magicHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // Sculpted arcane circlet + beveled crescent brow diadem
    headBox(9.1, 1.2, 9.1, 0, 6.2, 0, p.main, { t: PAT.runes }),
    headBox(9.3, 0.65, 9.3, 0, 6.85, 0, p.trim, { t: PAT.plate }),
    // Pointed arcane brow crest + floating glowing brow crystal (`e: 1.3`, `oz > 4.6`)
    headBox(1.85, 3.2, 1.1, 0, 8.35, 4.05, p.trim, { r: [-0.16, 0, 0], t: PAT.runes }),
    headBox(1.55, 1.55, 1.55, 0, 7.65, 5.15, p.glow, {
      r: [0.35, 0.4, Math.PI / 4],
      e: 1.3,
      t: PAT.crystal,
    }),
  ];
  for (const s of SIDES) {
    out.push(
      // Swept crescent arcane crown wings
      headBox(1.05, 3.7, 1.25, s * 4.5, 7.85, 1.75, p.main, { r: [-0.26, s * -0.14, s * -0.36], t: PAT.runes }),
      headBox(0.85, 2.6, 0.95, s * 5.05, 9.45, 0.95, p.glow, {
        r: [-0.18, 0, s * -0.22],
        e: 1.05,
        t: PAT.crystal,
      }),
      headBox(0.85, 2.4, 0.95, s * 4.65, 7.2, -1.85, p.trim, { r: [0.24, s * -0.12, s * -0.28], t: PAT.plate }),
    );
  }
  return out;
}

function magicChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 8.8, wMid: 7.9, wLow: 7.2, dTop: 4.8, pat: PAT.runes });
  out.push(
    // Swept arcane collar + glowing sternum focus gem
    bodyBox(9.4, 2.1, 5.3, 0, 11.1, -0.1, p.secondary, { t: PAT.runes }),
    bodyBox(8.6, 2.2, 1.0, 0, 12.2, -2.55, p.trim, { r: [-0.24, 0, 0], t: PAT.runes }),
    bodyBox(2.25, 2.25, 1.0, 0, 8.4, 2.68, p.glow, {
      r: [0, 0, Math.PI / 4],
      e: 1.2,
      t: PAT.crystal,
    }),
    bodyBox(1.9, 7.6, 0.78, 0, 7.35, 2.38, p.trim, { t: PAT.runes }),
  );
  for (const s of SIDES) {
    // Draped multi-lame arcane mantle shoulders
    pushLayeredPauldron(out, s, p, PAT.runes, 1.02);
    out.push(
      // Glowing rune cuffs on forearms
      foreBox(s, 4.3, 2.55, 4.3, 0, -2.55, 0, p.main, { t: PAT.runes }),
      foreBox(s, 4.55, 0.75, 4.55, 0, -2.55, 0, p.glow, { e: 1.05, t: PAT.crystal }),
    );
  }
  return out;
}

function magicLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.9, 1.75, 5.0, 0, 1.1, 0, p.trim, { t: PAT.runes }),
    // Split front & back ceremonial arcane robe panels
    bodyBox(3.0, 4.6, 0.85, 0, -1.2, 2.48, p.main, { r: [-0.10, 0, 0], t: PAT.runes }),
    bodyBox(3.4, 4.4, 0.85, 0, -1.1, -2.48, p.secondary, { r: [0.12, 0, 0], t: PAT.runes }),
  ];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.6, 4.4, 4.6, 0, -2.5, 0, p.main, { t: PAT.runes }),
      // Articulated rune knee-crest (-5.8 <= oy <= -4.9)
      legBox(s, 2.7, 1.75, 1.05, 0, -5.4, 2.2, p.trim, { r: [-0.14, 0, Math.PI / 4], t: PAT.runes }),
      // Arcane shin wraps & pointed boots (oy < -5.8)
      legBox(s, 4.55, 3.6, 4.55, 0, -7.85, 0, p.main, { t: PAT.runes }),
      legBox(s, 4.75, 0.8, 4.75, 0, -6.55, 0, p.trim, { t: PAT.plate }),
      legBox(s, 4.7, 2.75, 5.15, 0, -10.65, 0.28, p.secondary, { t: PAT.runes }),
    );
  }
  return out;
}

function summonHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushFacetedHelmBase(out, p, PAT.chitin);
  out.push(
    // Angular ritual totem mask plate + beveled brow crest
    headBox(8.4, 4.3, 1.15, 0, 4.1, 4.18, p.secondary, { r: [-0.06, 0, 0], t: PAT.runes }),
    headBox(2.2, 2.2, 1.1, 0, 7.6, 3.9, p.trim, { r: [-0.18, 0, Math.PI / 4], t: PAT.chitin }),
    // Glowing spirit third-eye (`e: 1.3`)
    headBox(1.8, 1.8, 1.05, 0, 5.2, 4.65, p.glow, {
      r: [0, 0, Math.PI / 4],
      e: 1.3,
      t: PAT.crystal,
    }),
  );
  for (const s of SIDES) {
    out.push(
      // 3-segment curved ritual totem horns
      headBox(1.35, 3.0, 1.35, s * 3.35, 8.05, 2.15, p.trim, { r: [-0.26, 0, s * -0.44], t: PAT.chitin }),
      headBox(1.05, 2.9, 1.05, s * 4.7, 10.35, 1.15, p.main, { r: [-0.22, 0, s * -0.26], t: PAT.chitin }),
      headBox(0.8, 2.2, 0.8, s * 5.15, 12.2, 0.45, p.glow, {
        r: [-0.12, 0, s * 0.08],
        e: 1.05,
        t: PAT.crystal,
      }),
    );
  }
  return out;
}

function summonChest(p: ArmorPalette): Part[] {
  const out: Part[] = [];
  pushTaperedCuirass(out, p, { wTop: 8.8, wMid: 7.9, wLow: 7.2, dTop: 4.8, pat: PAT.chitin, trimPat: PAT.runes });
  out.push(
    bodyBox(7.2, 1.4, 5.1, 0, 10.75, 0, p.trim, { t: PAT.runes }),
    bodyBox(2.0, 2.7, 1.0, 0, 8.2, 2.68, p.glow, { e: 1.15, t: PAT.crystal }),
  );
  for (const s of SIDES) {
    // Layered totem shoulder guards + twin carved ritual prongs
    pushLayeredPauldron(out, s, p, PAT.chitin, 1.0);
    out.push(
      armBox(s, 1.1, 3.8, 1.35, s * 2.45, 2.45, 0.35, p.trim, { r: [-0.14, 0, s * -0.46], t: PAT.runes }),
      armBox(s, 0.9, 2.9, 1.15, s * 2.35, 2.0, -0.95, p.secondary, { r: [0.22, 0, s * -0.36], t: PAT.chitin }),
      // Banded spirit-glow wrist wraps
      foreBox(s, 4.2, 2.55, 4.2, 0, -2.6, 0, p.secondary, { t: PAT.bands }),
      foreBox(s, 4.45, 0.75, 4.45, 0, -2.6, 0, p.glow, { e: 0.95, t: PAT.crystal }),
    );
  }
  return out;
}

function summonLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.9, 1.7, 5.0, 0, 1.1, 0, p.trim, { t: PAT.runes }),
    // Hanging angled waist talismans
    bodyBox(1.5, 3.7, 0.8, 0, -1.05, 2.62, p.glow, { r: [-0.08, 0, 0], e: 1.0, t: PAT.runes }),
    bodyBox(1.4, 3.3, 0.8, -3.2, -0.85, 2.48, p.trim, { r: [-0.06, 0, 0.16], t: PAT.runes }),
    bodyBox(1.4, 3.3, 0.8, 3.2, -0.85, 2.48, p.trim, { r: [-0.06, 0, -0.16], t: PAT.runes }),
  ];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.55, 4.4, 4.55, 0, -2.5, 0, p.main, { t: PAT.bands }),
      // Articulated bone knee-cop (-5.8 <= oy <= -4.9)
      legBox(s, 2.75, 1.85, 1.1, 0, -5.4, 2.2, p.trim, { r: [-0.14, 0, Math.PI / 4], t: PAT.chitin }),
      // Ritual greaves & clawed boots (oy < -5.8)
      legBox(s, 4.5, 3.6, 4.5, 0, -7.85, 0, p.main, { t: PAT.bands }),
      legBox(s, 4.75, 2.9, 5.15, 0, -10.6, 0.28, p.secondary, { t: PAT.chitin }),
    );
  }
  return out;
}

function hideHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // Rugged beveled leather tracker cap + angled stitched brow brim + ear flaps
    headBox(8.0, 1.25, 8.0, 0, 8.2, -0.1, p.main, { t: PAT.blotches }),
    headBox(8.9, 2.3, 8.9, 0, 6.85, 0, p.main, { t: PAT.blotches }),
    headBox(9.1, 0.85, 9.2, 0, 5.55, 0.15, p.trim, { r: [0.08, 0, 0], t: PAT.streaks }),
    headBox(8.7, 3.6, 1.2, 0, 4.1, -4.15, p.main, { r: [0.08, 0, 0], t: PAT.blotches }),
  ];
  for (const s of SIDES) {
    out.push(
      headBox(1.05, 3.3, 4.3, s * 4.15, 4.4, -0.75, p.main, { r: [0.05, 0, s * 0.08], t: PAT.blotches }),
    );
  }
  return out;
}

function hideChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // Tapered stitched leather tracker vest + crossed chest straps
    bodyBox(8.7, 4.2, 4.7, 0, 9.35, 0, p.main, { t: PAT.blotches }),
    bodyBox(7.9, 3.6, 4.4, 0, 5.8, 0, p.main, { t: PAT.blotches }),
    bodyBox(1.35, 7.4, 0.75, 0, 7.75, 2.32, p.trim, { t: PAT.bands }),
    bodyBox(1.2, 7.6, 4.85, 0, 7.75, 0.06, p.trim, { r: [0, 0, 0.45], t: PAT.streaks }),
  ];
  for (const s of SIDES) {
    out.push(
      armBox(s, 4.5, 1.85, 4.5, s * 0.25, 0.7, 0, p.trim, { r: [0, 0, s * -0.16], t: PAT.blotches }),
      foreBox(s, 4.15, 2.1, 4.15, 0, -2.65, 0, p.trim, { t: PAT.streaks }),
    );
  }
  return out;
}

function hideLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [bodyBox(8.8, 1.5, 4.8, 0, 0.95, 0, p.trim, { t: PAT.streaks })];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.5, 4.4, 4.5, 0, -2.5, 0, p.main, { t: PAT.blotches }),
      // Articulated stitched leather knee-pad (-5.8 <= oy <= -4.9)
      legBox(s, 2.6, 1.7, 1.0, 0, -5.4, 2.1, p.trim, { r: [-0.12, 0, Math.PI / 4], t: PAT.streaks }),
      legBox(s, 4.45, 3.5, 4.45, 0, -7.8, 0, p.main, { t: PAT.blotches }),
      legBox(s, 4.65, 2.8, 5.05, 0, -10.65, 0.22, p.trim, { t: PAT.streaks }),
    );
  }
  return out;
}

// ---- public API -------------------------------------------------------------------------

function partsForSlot(slot: 0 | 1 | 2, itemKey: string): Part[] {
  const arch = armorArchetypeOf(itemKey);
  const pal = resolvePalette(itemKey, arch);
  switch (arch) {
    case 'skydancer':
      return slot === 0 ? skydancerHelm(pal) : slot === 1 ? skydancerChest(pal) : skydancerLegs(pal);
    case 'duelist':
      return slot === 0 ? duelistHelm(pal) : slot === 1 ? duelistChest(pal) : duelistLegs(pal);
    case 'stormcaller':
      return slot === 0 ? stormcallerHelm(pal) : slot === 1 ? stormcallerChest(pal) : stormcallerLegs(pal);
    case 'crucible':
      return slot === 0 ? crucibleHelm(pal) : slot === 1 ? crucibleChest(pal) : crucibleLegs(pal);
    case 'melee':
      return slot === 0 ? meleeHelm(pal) : slot === 1 ? meleeChest(pal) : meleeLegs(pal);
    case 'ranged':
      return slot === 0 ? rangedHelm(pal) : slot === 1 ? rangedChest(pal) : rangedLegs(pal);
    case 'magic':
      return slot === 0 ? magicHelm(pal) : slot === 1 ? magicChest(pal) : magicLegs(pal);
    case 'summon':
      return slot === 0 ? summonHelm(pal) : slot === 1 ? summonChest(pal) : summonLegs(pal);
    case 'hide':
      return slot === 0 ? hideHelm(pal) : slot === 1 ? hideChest(pal) : hideLegs(pal);
  }
}

/**
 * Builds sculpted 3D voxel `Part[]` attachments for worn armor `[helmKey, chestKey, legsKey]`.
 * Empty slots (`''`) produce no boxes. Supports both registered `ITEMS` keys and hero set keys.
 */
export function armorPartsFor(armor: readonly string[]): Part[] {
  const out: Part[] = [];
  for (let slot = 0; slot < 3; slot++) {
    const key = armor[slot];
    if (!key) continue;
    out.push(...partsForSlot(slot as 0 | 1 | 2, key));
  }
  return out;
}

/**
 * Returns the primary, trim, and HDR glow palette for the player's first-person right-arm gauntlet
 * when wearing chest armor, or `null` when bare.
 */
export function gauntletColorsOf(chestKey: string): GauntletColors | null {
  if (!chestKey) return null;
  const arch = armorArchetypeOf(chestKey);
  const pal = resolvePalette(chestKey, arch);
  return {
    main: pal.main,
    trim: pal.trim,
    glow: pal.glow,
    em: pal.em,
  };
}
