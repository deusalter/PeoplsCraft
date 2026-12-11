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
import * as THREE from 'three';
import { clamp } from '../core/noise';
import { ITEMS, TIERS } from '../data/items';
import { PAT, type Part, type PartX, dark, mixCol } from '../data/models/shared';
import { HIP, NECK, SHOULDER, UPPER } from '../data/playerModel';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  type RGB,
} from './bossRig';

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
    em: Math.min(1.65, pal.em),
  };
}

// ============================================================================
// High-Craft Sculpted 3D Armor Geometry System (Lofted, Curved, Beveled Meshes)
// ============================================================================

export interface SculptedArmorPiece {
  /** Non-indexed BufferGeometry with position, normal, color attributes (baked directional + rim + AO shading via bakeSculptedGeo). */
  opaque: THREE.BufferGeometry | null;
  /** Non-indexed BufferGeometry with position, normal, color attributes (RGB in 0..1, rendered with NormalBlending & emissiveGain <= 1.8). */
  emissive: THREE.BufferGeometry | null;
  /** Emissive HDR gain, strictly clamped to [0, 1.8]. */
  emissiveGain: number;
}

export interface SculptedArmorBundle {
  head: SculptedArmorPiece | null;
  chest: SculptedArmorPiece | null;
  pelvis: SculptedArmorPiece | null;
  pauldronR: SculptedArmorPiece | null;
  pauldronL: SculptedArmorPiece | null;
  gauntletR: SculptedArmorPiece | null;
  gauntletL: SculptedArmorPiece | null;
  thighR: SculptedArmorPiece | null;
  thighL: SculptedArmorPiece | null;
  kneeR: SculptedArmorPiece | null;
  kneeL: SculptedArmorPiece | null;
  shinR: SculptedArmorPiece | null;
  shinL: SculptedArmorPiece | null;
  bootR: SculptedArmorPiece | null;
  bootL: SculptedArmorPiece | null;
  mantle: { base: readonly [number, number, number]; trim: readonly [number, number, number]; tattered: boolean; emissive: number } | null;
  dispose(): void;
}

const PU = 1.8 / 32;
const MAX_EMISSIVE_GAIN = 1.75;

interface SculptPalette {
  arch: ArmorArchetype;
  tier: number;
  main: RGB;
  secondary: RGB;
  trim: RGB;
  shadow: RGB;
  glow: RGB;
  rimMain: RGB;
  rimTrim: RGB;
  rimDark: RGB;
  emGain: number;
}

interface SculptTransform {
  geo: THREE.BufferGeometry;
  pos?: readonly [number, number, number];
  rot?: readonly [number, number, number];
}

function hexRgb(hex: number, boost = 1.0): RGB {
  return [
    clamp(((hex >> 16) & 255) / 255 * boost, 0, 1),
    clamp(((hex >> 8) & 255) / 255 * boost, 0, 1),
    clamp((hex & 255) / 255 * boost, 0, 1),
  ];
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const u = clamp(t, 0, 1);
  return [
    clamp(a[0] + (b[0] - a[0]) * u, 0, 1),
    clamp(a[1] + (b[1] - a[1]) * u, 0, 1),
    clamp(a[2] + (b[2] - a[2]) * u, 0, 1),
  ];
}

function resolveSculptPalette(itemKey: string, arch: ArmorArchetype): SculptPalette {
  const pal = resolvePalette(itemKey, arch);
  const main = hexRgb(pal.main, 1.04);
  const secondary = hexRgb(pal.secondary, 1.04);
  const trim = hexRgb(pal.trim, 1.05);
  const shadow = hexRgb(pal.shadow, 1.02);
  const glow = hexRgb(pal.glow, 1.0);

  let rimMain: RGB = mixRgb(trim, [0.82, 0.88, 0.96], 0.35);
  let rimTrim: RGB = mixRgb(trim, [1, 0.96, 0.84], 0.45);
  let rimDark: RGB = mixRgb(secondary, [0.55, 0.65, 0.85], 0.4);
  let emGain = clamp(pal.em, 0, 1.65);

  if (arch === 'skydancer') {
    rimMain = [0.52, 0.82, 0.98];
    rimTrim = [0.98, 0.86, 0.44];
    rimDark = [0.38, 0.66, 0.92];
    emGain = 1.52;
  } else if (arch === 'duelist') {
    rimMain = [0.64, 0.30, 0.86];
    rimTrim = [0.95, 0.34, 0.66];
    rimDark = [0.46, 0.24, 0.70];
    emGain = 1.68;
  } else if (arch === 'stormcaller') {
    rimMain = [0.44, 0.74, 1.0];
    rimTrim = [0.66, 0.92, 1.0];
    rimDark = [0.34, 0.56, 0.92];
    emGain = 1.62;
  } else if (arch === 'crucible') {
    rimMain = [0.90, 0.54, 0.22];
    rimTrim = [1.0, 0.84, 0.42];
    rimDark = [0.76, 0.40, 0.16];
    emGain = 1.72;
  } else if (arch === 'hide') {
    rimMain = [0.58, 0.42, 0.26];
    rimTrim = [0.66, 0.50, 0.32];
    rimDark = [0.44, 0.32, 0.20];
    emGain = 0;
  } else if (arch === 'melee') {
    emGain = pal.tier >= 5 ? clamp(1.05 + (pal.tier - 5) * 0.08, 0, 1.45) : 0;
  } else if (arch === 'ranged') {
    emGain = clamp(pal.tier >= 5 ? 1.12 + (pal.tier - 5) * 0.06 : 1.05, 0, 1.42);
  } else if (arch === 'magic') {
    emGain = clamp(1.18 + Math.max(0, pal.tier - 2) * 0.06, 0, 1.58);
  } else if (arch === 'summon') {
    emGain = clamp(1.14 + Math.max(0, pal.tier - 2) * 0.06, 0, 1.55);
  }

  return {
    arch,
    tier: pal.tier,
    main,
    secondary,
    trim,
    shadow,
    glow,
    rimMain,
    rimTrim,
    rimDark,
    emGain: clamp(emGain, 0, MAX_EMISSIVE_GAIN),
  };
}

/**
 * Bakes crisp bright emissive vertex colors strictly clamped to [0, 1] with subtle top/edge hotness
 * so HDR glowing visors, cores, lightning arcs, and blades retain crystalline depth.
 */
function bakeEmissiveGeo(geo: THREE.BufferGeometry, col: RGB, hotBoost = 0.16): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (nonIdx !== geo) geo.dispose();
  if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
  const pos = nonIdx.attributes.position as THREE.BufferAttribute;
  const nrm = nonIdx.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const lift = 0.84 + 0.16 * clamp(ny * 0.5 + 0.5, 0, 1);
    const hot = Math.max(0, nz) * hotBoost;
    out[i * 3] = clamp(col[0] * lift + hot, 0, 1);
    out[i * 3 + 1] = clamp(col[1] * lift + hot, 0, 1);
    out[i * 3 + 2] = clamp(col[2] * lift + hot, 0, 1);
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return nonIdx;
}

/**
 * Builds a razor-sharp beveled 3D polygon slab using `THREE.ExtrudeGeometry` centered on Z = 0,
 * converted to non-indexed geometry with crisp per-face normals and baked directional/rim shading.
 */
function buildBeveledShapeGeo(
  pts: readonly (readonly [number, number])[],
  depth: number,
  bevel: number,
  base: RGB,
  rim: RGB,
  opts: { emissive?: boolean; metallicSpec?: number; aoStrength?: number; bevelSegs?: number } = {},
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 1e-5,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: opts.bevelSegs ?? 1,
    curveSegments: 4,
  });
  extruded.translate(0, 0, -depth * 0.5);
  const geo = extruded.index ? extruded.toNonIndexed() : extruded;
  if (geo !== extruded) extruded.dispose();
  geo.computeVertexNormals();

  if (opts.emissive) {
    return bakeEmissiveGeo(geo, base, 0.18);
  }
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.20,
    metallicSpec: opts.metallicSpec ?? 0.34,
  });
}

/**
 * Builds a faceted 3D lofted halo/conductor ring in the XY plane around the Z axis.
 */
function buildLoftedRingGeo(
  majorR: number,
  minorR: number,
  majorSegs: number,
  minorSegs: number,
  base: RGB,
  rim: RGB,
  opts: { emissive?: boolean; flatZ?: number } = {},
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const zScale = opts.flatZ ?? 0.72;

  for (let i = 0; i < majorSegs; i++) {
    const theta = (i / majorSegs) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    for (let j = 0; j < minorSegs; j++) {
      const phi = (j / minorSegs) * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const r = majorR + cp * minorR;
      positions.push(ct * r, st * r, sp * minorR * zScale);
    }
  }

  for (let i = 0; i < majorSegs; i++) {
    const iNext = (i + 1) % majorSegs;
    const rowA = i * minorSegs;
    const rowB = iNext * minorSegs;
    for (let j = 0; j < minorSegs; j++) {
      const jNext = (j + 1) % minorSegs;
      indices.push(rowA + j, rowB + j, rowA + jNext);
      indices.push(rowA + jNext, rowB + j, rowB + jNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();

  if (opts.emissive) {
    return bakeEmissiveGeo(geo, base, 0.20);
  }
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.16, metallicSpec: 0.36 });
}

/**
 * Builds a faceted double-pointed diamond crystal / rune core gem using lofted cross-sections.
 */
function buildGemGeo(
  rx: number,
  ry: number,
  rz: number,
  sides: number,
  col: RGB,
  rim: RGB,
  emissive = true,
): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -ry, rx: rx * 0.08, rz: rz * 0.08 },
      { y: -ry * 0.42, rx: rx * 0.72, rz: rz * 0.76 },
      { y: 0, rx, rz, frontCrest: rz * 0.18 },
      { y: ry * 0.42, rx: rx * 0.72, rz: rz * 0.76 },
      { y: ry, rx: rx * 0.08, rz: rz * 0.08 },
    ],
    sides,
    col,
    rim,
    { aoStrength: 0.12, metallicSpec: 0.42 },
  );
  return emissive ? bakeEmissiveGeo(geo, col, 0.22) : geo;
}

/**
 * Merges a list of transformed non-indexed sculpted geometries into a single BufferGeometry
 * with normalized `position`, `normal`, and `color` attributes, disposing all intermediates.
 */
function mergeSculptGeos(pieces: readonly SculptTransform[]): THREE.BufferGeometry | null {
  if (pieces.length === 0) return null;
  const prepared: THREE.BufferGeometry[] = [];
  let totalVerts = 0;

  for (const p of pieces) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    if (g !== p.geo) p.geo.dispose();
    if (p.rot) {
      if (p.rot[0]) g.rotateX(p.rot[0]);
      if (p.rot[1]) g.rotateY(p.rot[1]);
      if (p.rot[2]) g.rotateZ(p.rot[2]);
    }
    if (p.pos) g.translate(p.pos[0], p.pos[1], p.pos[2]);
    if (!g.attributes.normal) g.computeVertexNormals();
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    if (!pAttr || pAttr.count === 0) {
      g.dispose();
      continue;
    }
    totalVerts += pAttr.count;
    prepared.push(g);
  }

  if (totalVerts === 0) return null;

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let off = 0;

  for (const g of prepared) {
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    const cnt = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      col.fill(1, off * 3, (off + cnt) * 3);
    }
    off += cnt;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

function makeArmorPiece(
  opaque: readonly SculptTransform[],
  emissive: readonly SculptTransform[],
  emissiveGain: number,
): SculptedArmorPiece | null {
  const oq = mergeSculptGeos(opaque);
  const em = emissiveGain > 0 ? mergeSculptGeos(emissive) : (() => {
    for (const p of emissive) p.geo.dispose();
    return null;
  })();
  if (!oq && !em) return null;
  return {
    opaque: oq,
    emissive: em,
    emissiveGain: em ? clamp(emissiveGain, 0, MAX_EMISSIVE_GAIN) : 0,
  };
}

// ---- Shared Sculpted Armor Base Form Builders (Exact Clearance Over Player Body) --------

function pushSculptHelmShell(
  op: SculptTransform[],
  p: SculptPalette,
  opts: { wide?: number; fullJaw?: boolean; browBand?: boolean; domeCol?: RGB } = {},
): void {
  const w = (opts.wide ?? 0) * PU;
  const domeCol = opts.domeCol ?? p.main;
  // Faceted domed cranium clearing player head (rx <= 3.82, hair <= 4.06) by 0.4..0.6 PU
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: 5.05 * PU, rx: 4.46 * PU + w, rz: 4.54 * PU + w, zOff: -0.08 * PU },
        { y: 5.95 * PU, rx: 4.66 * PU + w, rz: 4.74 * PU + w, zOff: -0.06 * PU, frontCrest: 0.28 * PU, sideFlare: 0.04 },
        { y: 7.00 * PU, rx: 4.58 * PU + w, rz: 4.68 * PU + w, zOff: -0.10 * PU, frontCrest: 0.24 * PU, backCrest: 0.20 * PU },
        { y: 7.98 * PU, rx: 3.96 * PU + w * 0.8, rz: 4.10 * PU + w * 0.8, zOff: -0.12 * PU, frontCrest: 0.20 * PU, backCrest: 0.22 * PU },
        { y: 8.65 * PU, rx: 2.55 * PU + w * 0.5, rz: 2.72 * PU + w * 0.5, zOff: -0.10 * PU, frontCrest: 0.14 * PU },
        { y: 8.92 * PU, rx: 1.05 * PU, rz: 1.18 * PU, zOff: -0.06 * PU },
      ],
      8,
      domeCol,
      p.rimMain,
      { capBottom: false, aoStrength: 0.22, metallicSpec: 0.34 },
    ),
  });

  if (opts.browBand !== false) {
    op.push({
      geo: buildLoftedArmorGeo(
        [
          { y: 5.55 * PU, rx: 4.74 * PU + w, rz: 4.82 * PU + w, zOff: -0.04 * PU, frontCrest: 0.24 * PU },
          { y: 6.08 * PU, rx: 4.82 * PU + w, rz: 4.90 * PU + w, zOff: -0.04 * PU, frontCrest: 0.30 * PU },
          { y: 6.45 * PU, rx: 4.70 * PU + w, rz: 4.78 * PU + w, zOff: -0.06 * PU, frontCrest: 0.20 * PU },
        ],
        8,
        p.trim,
        p.rimTrim,
        { capTop: false, capBottom: false, aoStrength: 0.14, metallicSpec: 0.42 },
      ),
    });
  }

  // Dark inner coif/occiput liner ring sealing back & lower helm rim so bare neck skin never peeks through
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: 1.55 * PU, rx: 3.92 * PU + w * 0.6, rz: 4.02 * PU + w * 0.6, zOff: -0.22 * PU },
        { y: 3.25 * PU, rx: 4.18 * PU + w * 0.7, rz: 4.24 * PU + w * 0.7, zOff: -0.18 * PU },
        { y: 5.15 * PU, rx: 4.34 * PU + w * 0.8, rz: 4.42 * PU + w * 0.8, zOff: -0.14 * PU },
      ],
      8,
      p.shadow,
      p.rimDark,
      { capTop: false, capBottom: false, aoStrength: 0.30, metallicSpec: 0.16 },
    ),
  });

  // Contoured sculpted nape guard hugging the back of the skull cleanly
  op.push({
    geo: buildCurvedPlateGeo(8.0 * PU + w * 1.2, 5.05 * PU, 0.56 * PU, 0.44 * PU, domeCol, p.rimMain, {
      taperBot: 0.86,
      flareOut: 0.05,
      notchBot: 0.28 * PU,
    }),
    pos: [0, 5.75 * PU, -(3.55 * PU + w * 0.55)],
    rot: [0.04, Math.PI, 0],
  });

  // Left & right contoured cheek-guards
  for (const s of SIDES) {
    op.push({
      geo: buildCurvedPlateGeo(6.2 * PU + w, 4.55 * PU, 0.74 * PU, 0.44 * PU, domeCol, p.rimMain, {
        taperBot: 0.78,
        flareOut: 0.06,
        notchBot: 0.28 * PU,
      }),
      pos: [s * (4.05 * PU + w * 0.75), 5.65 * PU, (opts.fullJaw ? 0.38 : 0.12) * PU],
      rot: [-0.04, s * Math.PI * 0.5, 0],
    });
  }

  // Optional armored jaw / chin bastion
  if (opts.fullJaw) {
    op.push({
      geo: buildCurvedPlateGeo(7.2 * PU + w, 2.55 * PU, 0.52 * PU, 0.44 * PU, p.shadow, p.rimDark, {
        taperBot: 0.76,
        flareOut: 0.04,
        notchBot: 0.20 * PU,
      }),
      pos: [0, 3.10 * PU, 3.78 * PU + w * 0.65],
      rot: [0.10, 0, 0],
    });
  }
}

function pushSculptCuirassBase(
  op: SculptTransform[],
  p: SculptPalette,
  opts: { heavy?: number; mainCol?: RGB; pecCol?: RGB; gorgetH?: number } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  const mainCol = opts.mainCol ?? p.main;
  const pecCol = opts.pecCol ?? p.secondary;
  const gorgetH = (opts.gorgetH ?? 6.85) * PU;

  // V-tapered lofted cuirass in chest-local space (y = -2.35 lower waist .. +5.6 shoulders .. +6.85 gorget)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -2.35 * PU, rx: 4.18 * PU + h, rz: 2.52 * PU + h * 0.5, frontCrest: 0.12 * PU, backCrest: 0.10 * PU },
        { y: -1.15 * PU, rx: 4.14 * PU + h, rz: 2.54 * PU + h * 0.5, frontCrest: 0.15 * PU, backCrest: 0.12 * PU },
        { y: 0.45 * PU, rx: 4.38 * PU + h, rz: 2.64 * PU + h * 0.5, zOff: 0.04 * PU, frontCrest: 0.22 * PU, backCrest: 0.16 * PU },
        { y: 2.35 * PU, rx: 4.78 * PU + h, rz: 2.82 * PU + h * 0.6, zOff: 0.12 * PU, frontCrest: 0.32 * PU, backCrest: 0.22 * PU, sideFlare: 0.06 },
        { y: 4.25 * PU, rx: 5.04 * PU + h, rz: 2.90 * PU + h * 0.6, zOff: 0.14 * PU, frontCrest: 0.36 * PU, backCrest: 0.26 * PU, sideFlare: 0.08 },
        { y: 5.55 * PU, rx: 4.92 * PU + h, rz: 2.74 * PU + h * 0.5, zOff: 0.06 * PU, frontCrest: 0.22 * PU, backCrest: 0.24 * PU },
        { y: 6.28 * PU, rx: 3.78 * PU + h * 0.4, rz: 2.48 * PU + h * 0.4 },
        { y: gorgetH, rx: 3.18 * PU + h * 0.3, rz: 2.28 * PU + h * 0.3, frontCrest: 0.16 * PU, backCrest: 0.22 * PU },
      ],
      8,
      mainCol,
      p.rimMain,
      { aoStrength: 0.24, metallicSpec: 0.32 },
    ),
  });

  // Sculpted gorget collar trim ring
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: 5.65 * PU, rx: 4.42 * PU + h * 0.6, rz: 2.76 * PU + h * 0.4 },
        { y: 6.22 * PU, rx: 3.92 * PU + h * 0.5, rz: 2.62 * PU + h * 0.4, frontCrest: 0.22 * PU, backCrest: 0.26 * PU },
        { y: gorgetH + 0.15 * PU, rx: 3.32 * PU + h * 0.4, rz: 2.38 * PU + h * 0.3, frontCrest: 0.18 * PU, backCrest: 0.24 * PU },
      ],
      8,
      p.trim,
      p.rimTrim,
      { capTop: false, capBottom: false, aoStrength: 0.16, metallicSpec: 0.42 },
    ),
  });

  // Lower waist fauld trim band overlapping smoothly into the waist belt
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -2.30 * PU, rx: 4.30 * PU + h, rz: 2.60 * PU + h * 0.5 },
        { y: -1.82 * PU, rx: 4.40 * PU + h, rz: 2.66 * PU + h * 0.5, frontCrest: 0.16 * PU },
        { y: -1.38 * PU, rx: 4.26 * PU + h, rz: 2.60 * PU + h * 0.5 },
      ],
      8,
      p.trim,
      p.rimTrim,
      { aoStrength: 0.18, metallicSpec: 0.38 },
    ),
  });

  // Sculpted flush beveled pectoral plates sweeping inward toward the sternum
  for (const s of SIDES) {
    op.push({
      geo: buildCurvedPlateGeo(3.35 * PU + h * 0.55, 2.95 * PU, 0.34 * PU, 0.34 * PU, pecCol, p.rimMain, {
        taperBot: 0.74,
        flareOut: 0.04,
        notchBot: 0.16 * PU,
      }),
      pos: [s * (1.98 * PU + h * 0.25), 5.02 * PU, 2.32 * PU + h * 0.50],
      rot: [-0.06, s * 0.28, s * -0.08],
    });
    // Sculpted dorsal scapula plates on back (-Z)
    op.push({
      geo: buildCurvedPlateGeo(3.20 * PU + h * 0.5, 3.1 * PU, 0.36 * PU, 0.34 * PU, mainCol, p.rimMain, {
        taperBot: 0.72,
        flareOut: 0.06,
        notchBot: 0.18 * PU,
      }),
      pos: [s * (1.92 * PU + h * 0.25), 5.05 * PU, -(2.32 * PU + h * 0.45)],
      rot: [-0.06, Math.PI - s * 0.26, s * 0.08],
    });
  }

  // Beveled dorsal spine armor keel
  op.push({
    geo: buildBeveledShapeGeo(
      [
        [-0.75 * PU, -0.6 * PU],
        [0.75 * PU, -0.6 * PU],
        [1.05 * PU, 4.8 * PU],
        [0, 5.8 * PU],
        [-1.05 * PU, 4.8 * PU],
      ],
      0.55 * PU,
      0.16 * PU,
      p.trim,
      p.rimTrim,
    ),
    pos: [0, 0, -(2.85 * PU + h * 0.5)],
    rot: [-0.06, 0, 0],
  });
}

function pushSculptPauldronBase(
  op: SculptTransform[],
  side: -1 | 1,
  p: SculptPalette,
  scale = 1.0,
  colMain?: RGB,
): void {
  const mainCol = colMain ?? p.main;
  // Snug armored upper-arm rerebrace sleeve sheathing the deltoid/bicep down to the elbow so bare tunic never peeks
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -4.95 * PU, rx: 1.88 * PU, rz: 1.90 * PU },
        { y: -3.25 * PU, rx: 2.02 * PU, rz: 2.04 * PU },
        { y: -1.65 * PU, rx: 2.10 * PU, rz: 2.12 * PU },
        { y: -0.05 * PU, rx: 2.16 * PU, rz: 2.18 * PU },
      ],
      8,
      p.shadow,
      p.rimDark,
      { aoStrength: 0.26, metallicSpec: 0.24 },
    ),
  });

  // Upper domed shoulder cap clearing upper arm (rx <= 1.90 PU)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -0.35 * PU * scale, rx: 2.48 * PU * scale, rz: 2.52 * PU * scale, xOff: side * 0.35 * PU * scale },
        { y: 0.55 * PU * scale, rx: 2.74 * PU * scale, rz: 2.74 * PU * scale, xOff: side * 0.48 * PU * scale, sideFlare: 0.06 },
        { y: 1.55 * PU * scale, rx: 2.42 * PU * scale, rz: 2.42 * PU * scale, xOff: side * 0.42 * PU * scale },
        { y: 2.22 * PU * scale, rx: 1.52 * PU * scale, rz: 1.62 * PU * scale, xOff: side * 0.24 * PU * scale },
      ],
      8,
      mainCol,
      p.rimMain,
      { aoStrength: 0.20, metallicSpec: 0.34 },
    ),
    rot: [0, 0, side * -0.16],
  });

  // Cascading domed outer shoulder lame wrapping gracefully down upper arm
  op.push({
    geo: buildCurvedPlateGeo(4.85 * PU * scale, 3.35 * PU * scale, 1.05 * PU * scale, 0.46 * PU, p.secondary, p.rimMain, {
      taperBot: 0.78,
      flareOut: 0.20,
      notchBot: 0.28 * PU * scale,
    }),
    pos: [side * 2.10 * PU * scale, 1.75 * PU * scale, 0],
    rot: [-0.26, side * Math.PI * 0.5, 0],
  });

  // Beveled top crest trim ridge crowning the pauldron
  op.push({
    geo: buildBeveledShapeGeo(
      [
        [-2.35 * PU * scale, -0.25 * PU * scale],
        [2.35 * PU * scale, -0.25 * PU * scale],
        [1.85 * PU * scale, 0.55 * PU * scale],
        [0, 0.85 * PU * scale],
        [-1.85 * PU * scale, 0.55 * PU * scale],
      ],
      0.56 * PU * scale,
      0.14 * PU,
      p.trim,
      p.rimTrim,
    ),
    pos: [side * 0.72 * PU * scale, 2.08 * PU * scale, 0],
    rot: [0, Math.PI * 0.5, side * -0.18],
  });
}

function pushSculptGauntletBase(
  op: SculptTransform[],
  side: -1 | 1,
  p: SculptPalette,
  opts: { heavy?: number; elbowFin?: boolean } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  // Armored elbow joint liner sheathing the upper forearm seamlessly up to the elbow hinge
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -1.10 * PU, rx: 2.10 * PU + h * 0.6, rz: 2.12 * PU + h * 0.6 },
        { y: -0.35 * PU, rx: 2.04 * PU + h * 0.5, rz: 2.06 * PU + h * 0.5 },
        { y: 0.35 * PU, rx: 1.94 * PU + h * 0.4, rz: 1.96 * PU + h * 0.4 },
      ],
      8,
      p.shadow,
      p.rimDark,
      { aoStrength: 0.26, metallicSpec: 0.22 },
    ),
  });

  // Flared lofted armored vambrace (elbow y = 0, forearm y = +0.5..-4.2, rx <= 1.92 PU)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -4.28 * PU, rx: 2.12 * PU + h, rz: 2.14 * PU + h, frontCrest: 0.14 * PU },
        { y: -3.15 * PU, rx: 2.26 * PU + h, rz: 2.28 * PU + h, frontCrest: 0.18 * PU, sideFlare: 0.06 },
        { y: -1.95 * PU, rx: 2.38 * PU + h, rz: 2.38 * PU + h, frontCrest: 0.20 * PU, sideFlare: 0.08 },
        { y: -0.72 * PU, rx: 2.30 * PU + h, rz: 2.30 * PU + h, backCrest: 0.16 * PU },
      ],
      8,
      p.main,
      p.rimMain,
      { aoStrength: 0.22, metallicSpec: 0.34 },
    ),
  });

  // Upper elbow cuff trim & lower wrist cuff trim
  op.push(
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.42 * PU, rx: 2.44 * PU + h, rz: 2.44 * PU + h },
          { y: -1.02 * PU, rx: 2.52 * PU + h, rz: 2.52 * PU + h, frontCrest: 0.14 * PU },
          { y: -0.68 * PU, rx: 2.40 * PU + h, rz: 2.40 * PU + h },
        ],
        8,
        p.trim,
        p.rimTrim,
        { aoStrength: 0.16, metallicSpec: 0.42 },
      ),
    },
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -4.34 * PU, rx: 2.22 * PU + h, rz: 2.24 * PU + h },
          { y: -4.00 * PU, rx: 2.34 * PU + h, rz: 2.36 * PU + h, frontCrest: 0.16 * PU },
          { y: -3.68 * PU, rx: 2.26 * PU + h, rz: 2.28 * PU + h },
        ],
        8,
        p.trim,
        p.rimTrim,
        { aoStrength: 0.16, metallicSpec: 0.42 },
      ),
    },
  );

  // Armored knuckle-guard protecting back of fist (+Z)
  op.push({
    geo: buildCurvedPlateGeo(3.35 * PU + h * 1.4, 1.15 * PU, 0.55 * PU, 0.36 * PU, p.trim, p.rimTrim, {
      taperBot: 0.86,
      flareOut: 0.08,
      notchBot: 0.14 * PU,
    }),
    pos: [0, -4.15 * PU, 1.72 * PU + h * 0.5],
    rot: [-0.08, 0, 0],
  });

  if (opts.elbowFin !== false) {
    // Swept beveled outer elbow-vane
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [0, -1.65 * PU],
          [0.95 * PU, -0.55 * PU],
          [1.25 * PU, 0.95 * PU],
          [0.25 * PU, 0.45 * PU],
          [-0.25 * PU, -0.85 * PU],
        ],
        0.38 * PU,
        0.10 * PU,
        p.trim,
        p.rimTrim,
      ),
      pos: [side * (2.25 * PU + h), -1.25 * PU, -0.45 * PU],
      rot: [0.22, side < 0 ? Math.PI : 0, side * -0.18],
    });
  }
}

function pushSculptPelvisBase(
  op: SculptTransform[],
  p: SculptPalette,
  opts: { heavy?: number; frontLen?: number; sideLen?: number; tassetCol?: RGB } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  const frontLen = (opts.frontLen ?? 3.15) * PU;
  const sideLen = (opts.sideLen ?? 3.25) * PU;
  const tassetCol = opts.tassetCol ?? p.secondary;

  // Armored abdomen/lumbar mail under-corset sealing waist gap seamlessly under cuirass
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: 1.80 * PU, rx: 4.30 * PU + h * 0.6, rz: 2.40 * PU + h * 0.4 },
        { y: 2.80 * PU, rx: 4.18 * PU + h * 0.5, rz: 2.34 * PU + h * 0.4 },
        { y: 3.70 * PU, rx: 4.16 * PU + h * 0.5, rz: 2.34 * PU + h * 0.4 },
      ],
      8,
      p.shadow,
      p.rimDark,
      { aoStrength: 0.26, metallicSpec: 0.22 },
    ),
  });

  // Armored war-belt clearing player pelvis (rx <= 4.18, rz <= 2.18)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: 0.78 * PU, rx: 4.52 * PU + h, rz: 2.50 * PU + h * 0.5, frontCrest: 0.16 * PU, backCrest: 0.14 * PU },
        { y: 1.48 * PU, rx: 4.74 * PU + h, rz: 2.66 * PU + h * 0.5, frontCrest: 0.22 * PU, backCrest: 0.18 * PU },
        { y: 2.18 * PU, rx: 4.56 * PU + h, rz: 2.52 * PU + h * 0.5, frontCrest: 0.16 * PU },
      ],
      8,
      p.trim,
      p.rimTrim,
      { aoStrength: 0.18, metallicSpec: 0.40 },
    ),
  });

  // Sculpted front belt clasp bezel
  op.push({
    geo: buildBeveledShapeGeo(
      [
        [0, 0.95 * PU],
        [1.15 * PU, 0],
        [0, -0.95 * PU],
        [-1.15 * PU, 0],
      ],
      0.46 * PU,
      0.14 * PU,
      p.shadow,
      p.rimDark,
    ),
    pos: [0, 1.48 * PU, 2.72 * PU + h * 0.5],
  });

  // Curved front groin/loin tasset
  op.push({
    geo: buildCurvedPlateGeo(3.05 * PU + h, frontLen, 0.52 * PU, 0.38 * PU, tassetCol, p.rimMain, {
      taperBot: 0.66,
      flareOut: 0.14,
      notchBot: 0.42 * PU,
    }),
    pos: [0, 0.85 * PU, 2.54 * PU + h * 0.5],
    rot: [-0.14, 0, 0],
  });

  // Left & right flared hip tassets angled outward so thighs swing freely
  for (const s of SIDES) {
    op.push({
      geo: buildCurvedPlateGeo(4.45 * PU + h, sideLen, 0.82 * PU, 0.42 * PU, tassetCol, p.rimMain, {
        taperBot: 0.72,
        flareOut: 0.22,
        notchBot: 0.36 * PU,
      }),
      pos: [s * (4.55 * PU + h * 0.8), 0.95 * PU, -0.04 * PU],
      rot: [-0.26, s * Math.PI * 0.5, 0],
    });
  }
}

function pushSculptThighBase(
  op: SculptTransform[],
  side: -1 | 1,
  p: SculptPalette,
  opts: { heavy?: number; col?: RGB } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  const col = opts.col ?? p.main;
  // Tapered sculpted cuisse clearing thigh (rx <= 2.04 PU, y = +0.5..-6.1)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -5.45 * PU, rx: 2.22 * PU + h, rz: 2.26 * PU + h, frontCrest: 0.14 * PU },
        { y: -3.40 * PU, rx: 2.38 * PU + h, rz: 2.44 * PU + h, zOff: 0.06 * PU, frontCrest: 0.22 * PU },
        { y: -1.65 * PU, rx: 2.48 * PU + h, rz: 2.50 * PU + h, zOff: 0.04 * PU, frontCrest: 0.20 * PU },
        { y: -0.45 * PU, rx: 2.36 * PU + h, rz: 2.40 * PU + h },
      ],
      8,
      col,
      p.rimMain,
      { aoStrength: 0.24, metallicSpec: 0.32 },
    ),
  });

  // Curved outer thigh lame
  op.push({
    geo: buildCurvedPlateGeo(3.35 * PU + h, 3.65 * PU, 0.65 * PU, 0.38 * PU, p.secondary, p.rimMain, {
      taperBot: 0.74,
      flareOut: 0.12,
      notchBot: 0.25 * PU,
    }),
    pos: [side * (2.36 * PU + h), -0.78 * PU, 0.04 * PU],
    rot: [-0.14, side * Math.PI * 0.5, 0],
  });
}

function pushSculptKneeBase(
  op: SculptTransform[],
  p: SculptPalette,
  opts: { heavy?: number; copCol?: RGB } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  const copCol = opts.copCol ?? p.trim;
  // Curved protective knee shell centered at (0, 0.15*PU, +2.05*PU) on half-angle knee-cap pivot
  op.push({
    geo: buildCurvedPlateGeo(3.35 * PU + h, 2.05 * PU, 0.66 * PU, 0.40 * PU, p.main, p.rimMain, {
      taperBot: 0.80,
      flareOut: 0.06,
      notchBot: 0.28 * PU,
    }),
    pos: [0, 1.15 * PU, 1.88 * PU + h * 0.4],
    rot: [-0.08, 0, 0],
  });

  // Beveled diamond knee-cop crest
  op.push({
    geo: buildBeveledShapeGeo(
      [
        [0, 1.25 * PU + h * 0.4],
        [1.45 * PU + h * 0.5, 0.15 * PU],
        [0, -1.05 * PU - h * 0.4],
        [-(1.45 * PU + h * 0.5), 0.15 * PU],
      ],
      0.52 * PU,
      0.16 * PU,
      copCol,
      p.rimTrim,
    ),
    pos: [0, 0.15 * PU, 2.28 * PU + h * 0.5],
    rot: [-0.12, 0, 0],
  });
}

function pushSculptShinBase(
  op: SculptTransform[],
  p: SculptPalette,
  opts: { heavy?: number; col?: RGB } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  const col = opts.col ?? p.secondary;
  // Tapered sculpted greave clearing calf (rx <= 1.85 PU, y = +0.4..-4.4)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -4.22 * PU, rx: 2.04 * PU + h, rz: 2.08 * PU + h, frontCrest: 0.26 * PU },
        { y: -2.85 * PU, rx: 2.22 * PU + h, rz: 2.30 * PU + h, zOff: -0.10 * PU, frontCrest: 0.42 * PU },
        { y: -1.45 * PU, rx: 2.36 * PU + h, rz: 2.42 * PU + h, zOff: -0.08 * PU, frontCrest: 0.46 * PU },
        { y: -0.10 * PU, rx: 2.22 * PU + h, rz: 2.26 * PU + h, frontCrest: 0.24 * PU },
      ],
      8,
      col,
      p.rimMain,
      { aoStrength: 0.24, metallicSpec: 0.34 },
    ),
  });

  // Beveled front shin keel trim bar
  op.push({
    geo: buildBeveledShapeGeo(
      [
        [-0.48 * PU, -1.65 * PU],
        [0.48 * PU, -1.65 * PU],
        [0.64 * PU, 1.55 * PU],
        [0, 1.95 * PU],
        [-0.64 * PU, 1.55 * PU],
      ],
      0.42 * PU,
      0.12 * PU,
      p.trim,
      p.rimTrim,
    ),
    pos: [0, -2.35 * PU, 2.42 * PU + h * 0.5],
    rot: [0.05, 0, 0],
  });
}

function pushSculptBootBase(
  op: SculptTransform[],
  p: SculptPalette,
  opts: { heavy?: number; col?: RGB; collarCol?: RGB } = {},
): void {
  const h = (opts.heavy ?? 0) * PU;
  const col = opts.col ?? p.main;
  const collarCol = opts.collarCol ?? p.trim;
  // Sculpted armored sabaton (ankle origin y = 0, sole y = -1.88*PU clearing bare boot sole at -1.80*PU)
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: -1.88 * PU, rx: 2.38 * PU + h, rz: 2.96 * PU + h, zOff: 0.42 * PU, frontCrest: 0.26 * PU },
        { y: -1.18 * PU, rx: 2.44 * PU + h, rz: 2.98 * PU + h, zOff: 0.42 * PU, frontCrest: 0.34 * PU },
        { y: -0.40 * PU, rx: 2.28 * PU + h, rz: 2.66 * PU + h, zOff: 0.24 * PU, frontCrest: 0.26 * PU },
        { y: 0.32 * PU, rx: 2.22 * PU + h, rz: 2.38 * PU + h, zOff: 0.08 * PU, frontCrest: 0.16 * PU },
        { y: 0.72 * PU, rx: 2.36 * PU + h, rz: 2.48 * PU + h, zOff: 0.06 * PU, frontCrest: 0.18 * PU },
      ],
      8,
      col,
      p.rimMain,
      { aoStrength: 0.24, metallicSpec: 0.34 },
    ),
  });

  // Flared sculpted ankle collar rim
  op.push({
    geo: buildLoftedArmorGeo(
      [
        { y: 0.28 * PU, rx: 2.38 * PU + h, rz: 2.48 * PU + h, zOff: 0.06 * PU },
        { y: 0.62 * PU, rx: 2.52 * PU + h, rz: 2.62 * PU + h, zOff: 0.08 * PU, frontCrest: 0.22 * PU },
        { y: 0.88 * PU, rx: 2.42 * PU + h, rz: 2.52 * PU + h, zOff: 0.06 * PU },
      ],
      8,
      collarCol,
      p.rimTrim,
      { aoStrength: 0.16, metallicSpec: 0.42 },
    ),
  });

  // Beveled armored toe-cap plate
  op.push({
    geo: buildCurvedPlateGeo(3.65 * PU + h, 1.25 * PU, 0.78 * PU, 0.38 * PU, p.trim, p.rimTrim, {
      taperBot: 0.82,
      flareOut: 0.12,
      notchBot: 0.12 * PU,
    }),
    pos: [0, -0.78 * PU, 2.75 * PU + h * 0.7],
    rot: [-0.46, 0, 0],
  });
}

/**
 * Emissive sleeve covering the outer tip segment [uStart..1.05] of a `buildCurvedHornGeo`
 * along the exact same spine equation so glowing horn tips fuse seamlessly with zero gap.
 */
function buildCurvedHornTipGeo(
  length: number,
  baseR: number,
  curveX: number,
  curveY: number,
  curveZ: number,
  uStart: number,
  segs: number,
  sides: number,
  glowCol: RGB,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const pt = (u: number): [number, number, number] => {
    const u2 = u * u;
    return [
      curveX * Math.pow(u, 1.35),
      u * length + curveY * u2,
      curveZ * Math.sin(u * Math.PI * 0.72) + curveZ * 0.35 * u2,
    ];
  };

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = uStart + (1.04 - uStart) * t;
    const uClamped = Math.min(1, u);
    const [cx, cy, cz] = pt(u);
    const [nx, ny, nz] = pt(u + 0.03);
    const tx = nx - cx;
    const ty = ny - cy;
    const tz = nz - cz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const uz = tz / tLen;

    const refX = Math.abs(ux) < 0.85 ? 1 : 0;
    const refY = Math.abs(ux) < 0.85 ? 0 : 1;
    let bx = -uz * refY;
    let by = uz * refX;
    let bz = ux * refY - uy * refX;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen; by /= bLen; bz /= bLen;
    const rx = by * uz - bz * uy;
    const ry = bz * ux - bx * uz;
    const rz = bx * uy - by * ux;

    const rad = t >= 1 ? 0.004 : Math.max(0.006, baseR * Math.pow(Math.max(0.01, 1 - uClamped * 0.96), 1.20) * 1.12);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(
        cx + (bx * ca + rx * sa) * rad,
        cy + (by * ca + ry * sa) * rad,
        cz + (bz * ca + rz * sa) * rad,
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    const rA = i * sides;
    const rB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rA + s, rA + sn, rB + s, rA + sn, rB + sn, rB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeEmissiveGeo(geo, glowCol, 0.24);
}

// ---- Sculpted Hero & Tiered Slot Builders -----------------------------------------------

function buildSculptHelm(p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  if (p.arch === 'skydancer') {
    pushSculptHelmShell(op, p);
    // Swept V-chevron gilded brow diadem & soaring brow pinnacle
    op.push(
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.4 * PU, 0.3 * PU],
            [-1.2 * PU, -0.75 * PU],
            [0, -1.15 * PU],
            [1.2 * PU, -0.75 * PU],
            [4.4 * PU, 0.3 * PU],
            [4.1 * PU, 1.15 * PU],
            [0, 0.05 * PU],
            [-4.1 * PU, 1.15 * PU],
          ],
          0.55 * PU,
          0.14 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 6.25 * PU, 4.42 * PU],
        rot: [0.16, 0, 0],
      },
      // Soaring brow pinnacle blade + swept ivory dorsal plume crest
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.55 * PU, 0],
            [0.55 * PU, 0],
            [0.32 * PU, 3.6 * PU],
            [0, 4.6 * PU],
            [-0.32 * PU, 3.6 * PU],
          ],
          0.52 * PU,
          0.12 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 6.55 * PU, 4.35 * PU],
        rot: [-0.26, 0, 0],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.2 * PU, 0],
            [3.8 * PU, 0.3 * PU],
            [4.8 * PU, 2.4 * PU],
            [1.6 * PU, 2.8 * PU],
            [-2.2 * PU, 2.2 * PU],
            [-5.2 * PU, 1.2 * PU],
          ],
          0.52 * PU,
          0.14 * PU,
          p.secondary,
          p.rimMain,
        ),
        pos: [0, 8.55 * PU, -0.35 * PU],
        rot: [0, Math.PI * 0.5, 0],
      },
      // Recessed dark visor channel & golden nasal ridge
      {
        geo: buildCurvedPlateGeo(7.6 * PU, 1.55 * PU, 0.46 * PU, 0.30 * PU, p.shadow, p.rimDark, { taperBot: 0.96, flareOut: 0 }),
        pos: [0, 5.42 * PU, 3.76 * PU],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.45 * PU, -1.1 * PU],
            [0.45 * PU, -1.1 * PU],
            [0.36 * PU, 1.25 * PU],
            [0, 1.55 * PU],
            [-0.36 * PU, 1.25 * PU],
          ],
          0.45 * PU,
          0.10 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 4.45 * PU, 4.84 * PU],
        rot: [-0.08, 0, 0],
      },
    );
    // Glowing cyan Valkyrie visor band sitting proudly over the dark visor channel
    em.push({
      geo: buildCurvedPlateGeo(6.9 * PU, 0.92 * PU, 0.50 * PU, 0.26 * PU, p.glow, p.rimTrim, { taperBot: 0.96, flareOut: 0 }),
      pos: [0, 5.18 * PU, 4.02 * PU],
    });
    em[em.length - 1].geo = bakeEmissiveGeo(em[em.length - 1].geo, p.glow, 0.24);

    // Signature sculpted curved beveled multi-plume Valkyrie cheek-wings!
    for (const s of SIDES) {
      // Golden temple clasp
      op.push({
        geo: buildGemGeo(0.75 * PU, 1.35 * PU, 1.25 * PU, 6, p.trim, p.rimTrim, false),
        pos: [s * 4.78 * PU, 5.45 * PU, 0.55 * PU],
        rot: [0.16, 0, s * -0.14],
      });
      // 4 graduated swept feather blades per cheek-wing fanning up and back to 12.8*PU
      const plumes: readonly [len: number, w: number, y: number, z: number, tiltZ: number, kind: 'sec' | 'trim' | 'glow'][] = [
        [7.2, 1.55, 5.85, -0.25, -0.58, 'sec'],
        [6.1, 1.35, 5.35, -0.55, -0.46, 'trim'],
        [5.0, 1.20, 4.85, -0.70, -0.34, 'sec'],
        [4.1, 0.95, 4.45, -0.60, -0.24, 'glow'],
      ];
      for (const [len, w, py, pz, tiltZ, kind] of plumes) {
        const pts: [number, number][] = [
          [0, -0.3 * PU],
          [s * (w * 0.65) * PU, len * 0.28 * PU],
          [s * (w * 0.92) * PU, len * 0.72 * PU],
          [s * (w * 0.28) * PU, len * PU],
          [s * (-w * 0.22) * PU, len * 0.68 * PU],
          [s * (-w * 0.35) * PU, len * 0.20 * PU],
        ];
        if (s < 0) pts.reverse();
        const isGlow = kind === 'glow';
        const col = kind === 'sec' ? p.secondary : kind === 'trim' ? p.trim : p.glow;
        const rim = kind === 'trim' ? p.rimTrim : p.rimMain;
        const piece: SculptTransform = {
          geo: buildBeveledShapeGeo(pts, 0.34 * PU, 0.09 * PU, col, rim, { emissive: isGlow }),
          pos: [s * 4.75 * PU, py * PU, pz * PU],
          rot: [0.42, s * -0.32, s * tiltZ],
        };
        if (isGlow) em.push(piece);
        else op.push(piece);
      }
    }
  } else if (p.arch === 'duelist') {
    pushSculptHelmShell(op, p, { fullJaw: true });
    // Swept dorsal obsidian fin-crest + razor brow overhang + nasal blade
    op.push(
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.6 * PU, -0.2 * PU],
            [2.4 * PU, 0.1 * PU],
            [3.2 * PU, 2.0 * PU],
            [-0.4 * PU, 2.6 * PU],
            [-5.2 * PU, 1.7 * PU],
          ],
          0.44 * PU,
          0.12 * PU,
          p.secondary,
          p.rimMain,
        ),
        pos: [0, 8.65 * PU, -0.75 * PU],
        rot: [0, Math.PI * 0.5, 0],
      },
      {
        geo: buildCurvedPlateGeo(7.6 * PU, 1.55 * PU, 0.44 * PU, 0.30 * PU, p.shadow, p.rimDark, { taperBot: 0.94, flareOut: 0 }),
        pos: [0, 5.38 * PU, 3.74 * PU],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.46 * PU, -1.35 * PU],
            [0.46 * PU, -1.35 * PU],
            [0.24 * PU, 1.45 * PU],
            [0, 1.75 * PU],
            [-0.24 * PU, 1.45 * PU],
          ],
          0.48 * PU,
          0.10 * PU,
          p.main,
          p.rimMain,
        ),
        pos: [0, 4.42 * PU, 4.86 * PU],
        rot: [-0.10, 0, 0],
      },
    );
    for (const s of SIDES) {
      // Twin razor V-angled magenta-crimson visor slits proudly proud of the dark visor channel
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.55 * PU, -0.26 * PU],
            [1.55 * PU, -0.26 * PU],
            [1.38 * PU, 0.32 * PU],
            [-1.38 * PU, 0.32 * PU],
          ],
          0.30 * PU,
          0.07 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [s * 1.88 * PU, 4.62 * PU, 4.66 * PU],
        rot: [0, s * -0.28, s * 0.24],
      });
      // Serrated obsidian cheek-blades flaring forward/down along jaw
      const cheekPts: [number, number][] = [
        [0, 0],
        [2.3 * PU, -0.4 * PU],
        [2.8 * PU, -1.6 * PU],
        [1.1 * PU, -2.9 * PU],
        [-0.3 * PU, -1.4 * PU],
      ];
      op.push({
        geo: buildBeveledShapeGeo(cheekPts, 0.34 * PU, 0.09 * PU, p.secondary, p.rimMain),
        pos: [s * 4.55 * PU, 4.25 * PU, 1.25 * PU],
        rot: [0.12, s * -0.42 + (s < 0 ? Math.PI : 0), s * 0.14],
      });
      // Twin sweeping demonic curved horns rising to ~14.0*PU!
      const hornPos: [number, number, number] = [s * 3.05 * PU, 6.85 * PU, 2.55 * PU];
      const hornRot: [number, number, number] = [-0.14, 0, s * -0.18];
      op.push({
        geo: buildCurvedHornGeo(
          6.85 * PU,
          0.95 * PU,
          s * 3.25 * PU,
          0.65 * PU,
          -3.65 * PU,
          9,
          6,
          p.main,
          p.rimTrim,
        ),
        pos: hornPos,
        rot: hornRot,
      });
      // Seamless glowing crimson horn-tip flare sleeve sharing the exact main horn spine & transform
      em.push({
        geo: buildCurvedHornTipGeo(
          6.85 * PU,
          0.95 * PU,
          s * 3.25 * PU,
          0.65 * PU,
          -3.65 * PU,
          0.62,
          5,
          6,
          p.glow,
        ),
        pos: hornPos,
        rot: hornRot,
      });
    }
  } else if (p.arch === 'stormcaller') {
    pushSculptHelmShell(op, p);
    // Dark recessed visor channel + silver nasal lightning-ridge
    op.push(
      {
        geo: buildCurvedPlateGeo(7.5 * PU, 1.55 * PU, 0.44 * PU, 0.30 * PU, p.shadow, p.rimDark, { taperBot: 0.95, flareOut: 0 }),
        pos: [0, 5.42 * PU, 3.74 * PU],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.42 * PU, -1.25 * PU],
            [0.42 * PU, -1.25 * PU],
            [0.38 * PU, 1.35 * PU],
            [0, 1.65 * PU],
            [-0.38 * PU, 1.35 * PU],
          ],
          0.45 * PU,
          0.10 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 4.45 * PU, 4.86 * PU],
      },
      // Central beveled zigzag lightning crown spire (silver base + glowing electric tip)
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.65 * PU, 0],
            [0.65 * PU, 0],
            [0.15 * PU, 2.2 * PU],
            [0.85 * PU, 2.35 * PU],
            [-0.15 * PU, 4.65 * PU],
            [-0.55 * PU, 2.65 * PU],
            [-0.10 * PU, 2.45 * PU],
          ],
          0.44 * PU,
          0.10 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 7.25 * PU, 3.85 * PU],
        rot: [-0.22, 0, 0],
      },
    );
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-0.45 * PU, 0],
          [0.45 * PU, 0],
          [0.08 * PU, 2.1 * PU],
          [0.55 * PU, 2.2 * PU],
          [-0.08 * PU, 4.15 * PU],
          [-0.40 * PU, 2.4 * PU],
        ],
        0.34 * PU,
        0.08 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [0, 9.25 * PU, 3.40 * PU],
      rot: [-0.18, 0, 0],
    });
    for (const s of SIDES) {
      // Crackling electric-blue optical visors proudly framed in front of the dark channel
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.42 * PU, -0.32 * PU],
            [1.42 * PU, -0.32 * PU],
            [1.26 * PU, 0.38 * PU],
            [-1.26 * PU, 0.38 * PU],
          ],
          0.30 * PU,
          0.07 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [s * 1.85 * PU, 4.64 * PU, 4.66 * PU],
        rot: [0, s * -0.26, s * 0.16],
      });
      // Sculpted temple conductor coils
      op.push({
        geo: buildLoftedRingGeo(1.15 * PU, 0.34 * PU, 8, 6, p.trim, p.rimTrim),
        pos: [s * 4.78 * PU, 5.75 * PU, 0.35 * PU],
        rot: [0, Math.PI * 0.5, 0],
      });
      // Forked beveled lightning crown prongs sweeping up from temples
      const forkPts: [number, number][] = [
        [0, 0],
        [s * 1.15 * PU, 1.8 * PU],
        [s * 0.45 * PU, 2.2 * PU],
        [s * 1.85 * PU, 5.2 * PU],
        [s * 0.65 * PU, 3.6 * PU],
        [s * -0.15 * PU, 2.4 * PU],
        [s * -0.45 * PU, 0.5 * PU],
      ];
      if (s < 0) forkPts.reverse();
      op.push({
        geo: buildBeveledShapeGeo(forkPts, 0.42 * PU, 0.10 * PU, p.trim, p.rimTrim),
        pos: [s * 3.85 * PU, 6.75 * PU, 1.55 * PU],
        rot: [-0.24, s * -0.18, s * -0.22],
      });
      em.push({
        geo: buildBeveledShapeGeo(forkPts, 0.28 * PU, 0.08 * PU, p.glow, p.rimTrim, { emissive: true }),
        pos: [s * 4.35 * PU, 8.25 * PU, 1.05 * PU],
        rot: [-0.22, s * -0.18, s * -0.18],
      });
      // Rear forked lightning antenna
      op.push({
        geo: buildCurvedHornGeo(4.2 * PU, 0.52 * PU, s * 1.85 * PU, 0.35 * PU, -2.1 * PU, 6, 5, p.trim, p.rimTrim),
        pos: [s * 4.35 * PU, 6.45 * PU, -1.15 * PU],
      });
    }
  } else if (p.arch === 'crucible') {
    const visorCol: RGB = [1.0, 0.95, 0.72];
    pushSculptHelmShell(op, p, { wide: 0.25, fullJaw: true });
    // Heavy chin bastion golden trim & dark recessed T-visor frame
    op.push(
      {
        geo: buildCurvedPlateGeo(7.9 * PU, 1.85 * PU, 0.42 * PU, 0.30 * PU, p.shadow, p.rimDark, { taperBot: 0.94, flareOut: 0 }),
        pos: [0, 5.52 * PU, 3.82 * PU],
      },
      {
        geo: buildCurvedPlateGeo(7.4 * PU, 0.85 * PU, 0.54 * PU, 0.40 * PU, p.trim, p.rimTrim, { taperBot: 0.86, flareOut: 0.05 }),
        pos: [0, 1.28 * PU, 4.02 * PU],
        rot: [0.10, 0, 0],
      },
    );
    // Blazing white-gold T-visor (horizontal bar + vertical furnace slit) sitting crisply proud of the dark frame
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-3.45 * PU, 0.62 * PU],
          [3.45 * PU, 0.62 * PU],
          [3.25 * PU, -0.42 * PU],
          [0.64 * PU, -0.42 * PU],
          [0.50 * PU, -3.15 * PU],
          [-0.50 * PU, -3.15 * PU],
          [-0.64 * PU, -0.42 * PU],
          [-3.25 * PU, -0.42 * PU],
        ],
        0.38 * PU,
        0.09 * PU,
        visorCol,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [0, 4.78 * PU, 4.76 * PU],
    });
    // Cheek-bastion golden intake bars + ember vents
    for (const s of SIDES) {
      op.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.35 * PU, -0.45 * PU],
            [1.35 * PU, -0.45 * PU],
            [1.15 * PU, 0.50 * PU],
            [-1.15 * PU, 0.50 * PU],
          ],
          0.44 * PU,
          0.10 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [s * 4.78 * PU, 3.15 * PU, 2.35 * PU],
        rot: [0.10, s * Math.PI * 0.36, 0],
      });
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-0.95 * PU, -0.32 * PU],
            [0.95 * PU, -0.32 * PU],
            [0.85 * PU, 0.32 * PU],
            [-0.85 * PU, 0.32 * PU],
          ],
          0.26 * PU,
          0.07 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [s * 4.72 * PU, 4.45 * PU, 1.55 * PU],
        rot: [0, s * Math.PI * 0.44, 0],
      });
    }
    // 7-ray beveled radial molten solar sun-crown fanning across the greathelm!
    const rays: readonly number[] = [-0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84];
    for (let i = 0; i < rays.length; i++) {
      const a = rays[i];
      const dist = Math.abs(i - 3);
      const rayH = (5.0 - dist * 0.72) * PU;
      const rayW = (dist === 0 ? 0.82 : 0.64) * PU;
      const rayPts: [number, number][] = [
        [-rayW, 0],
        [rayW, 0],
        [rayW * 0.42, rayH * 0.68],
        [0, rayH],
        [-rayW * 0.42, rayH * 0.68],
      ];
      const rx = Math.sin(a) * 3.85 * PU;
      const ry = 7.45 * PU + Math.cos(a) * 1.45 * PU;
      const rz = (2.35 - dist * 0.34) * PU;
      op.push({
        geo: buildBeveledShapeGeo(rayPts, 0.44 * PU, 0.11 * PU, p.trim, p.rimTrim),
        pos: [rx, ry, rz],
        rot: [-0.20, 0, -a],
      });
      if (dist <= 1) {
        const innerPts: [number, number][] = [
          [-rayW * 0.45, 0.4 * PU],
          [rayW * 0.45, 0.4 * PU],
          [0, rayH * 0.92],
        ];
        em.push({
          geo: buildBeveledShapeGeo(innerPts, 0.48 * PU, 0.08 * PU, dist === 0 ? visorCol : p.glow, p.rimTrim, { emissive: true }),
          pos: [rx, ry, rz + 0.08 * PU],
          rot: [-0.20, 0, -a],
        });
      }
    }
  } else if (p.arch === 'melee') {
    const highTier = p.tier >= 5;
    pushSculptHelmShell(op, p, { fullJaw: true });
    // Swept dorsal knight crest fin + beveled nasal guard + visor slit
    op.push(
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.1 * PU, 0],
            [3.2 * PU, 0.1 * PU],
            [3.8 * PU, 2.0 * PU],
            [0.2 * PU, 2.4 * PU],
            [-4.6 * PU, 1.4 * PU],
          ],
          0.46 * PU,
          0.12 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 8.60 * PU, -0.35 * PU],
        rot: [0, Math.PI * 0.5, 0],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.52 * PU, -1.45 * PU],
            [0.52 * PU, -1.45 * PU],
            [0.42 * PU, 1.35 * PU],
            [0, 1.65 * PU],
            [-0.42 * PU, 1.35 * PU],
          ],
          0.46 * PU,
          0.10 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 4.15 * PU, 4.74 * PU],
        rot: [-0.08, 0, 0],
      },
    );
    const visorGeo = buildCurvedPlateGeo(6.8 * PU, 1.05 * PU, 0.86 * PU, 0.30 * PU, highTier ? p.glow : p.shadow, p.rimTrim, { taperBot: 0.94, flareOut: 0 });
    if (highTier) {
      em.push({ geo: bakeEmissiveGeo(visorGeo, p.glow, 0.22), pos: [0, 5.10 * PU, 4.15 * PU] });
    } else {
      op.push({ geo: visorGeo, pos: [0, 5.10 * PU, 4.15 * PU] });
    }
  } else if (p.arch === 'ranged') {
    // Sculpted hooded scout cowl with pointed back tip & overhanging brim
    pushSculptHelmShell(op, p, { browBand: false });
    op.push(
      // Peaked hood overhang brim
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.5 * PU, 0],
            [4.5 * PU, 0],
            [3.4 * PU, 1.45 * PU],
            [0, 1.95 * PU],
            [-3.4 * PU, 1.45 * PU],
          ],
          0.45 * PU,
          0.12 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 6.45 * PU, 4.55 * PU],
        rot: [1.18, 0, 0],
      },
      // Tapered swept back hood point
      {
        geo: buildCurvedHornGeo(3.6 * PU, 2.2 * PU, 0, -0.8 * PU, -2.2 * PU, 5, 6, p.secondary, p.rimMain),
        pos: [0, 7.65 * PU, -3.45 * PU],
        rot: [-1.15, 0, 0],
      },
      // Lower face-scarf wrap
      {
        geo: buildCurvedPlateGeo(7.4 * PU, 2.0 * PU, 0.92 * PU, 0.42 * PU, p.secondary, p.rimMain, { taperBot: 0.82, flareOut: 0.04 }),
        pos: [0, 2.55 * PU, 3.88 * PU],
        rot: [0.10, 0, 0],
      },
      // Tactical rangefinder monocle housing over right eye (-X)
      {
        geo: buildLoftedRingGeo(1.12 * PU, 0.30 * PU, 8, 6, p.trim, p.rimTrim),
        pos: [-1.95 * PU, 4.65 * PU, 4.65 * PU],
        rot: [0, -0.20, 0],
      },
    );
    em.push({
      geo: buildGemGeo(0.92 * PU, 0.82 * PU, 0.34 * PU, 8, p.glow, p.rimTrim, true),
      pos: [-1.95 * PU, 4.65 * PU, 4.72 * PU],
      rot: [0, -0.20, 0],
    });
  } else if (p.arch === 'magic') {
    // Sculpted arcane circlet crown + crescent wings + floating glowing brow crystal
    op.push(
      {
        geo: buildLoftedArmorGeo(
          [
            { y: 5.55 * PU, rx: 4.48 * PU, rz: 4.55 * PU, frontCrest: 0.22 * PU },
            { y: 6.25 * PU, rx: 4.64 * PU, rz: 4.72 * PU, frontCrest: 0.30 * PU },
            { y: 6.95 * PU, rx: 4.52 * PU, rz: 4.60 * PU, frontCrest: 0.24 * PU },
          ],
          10,
          p.main,
          p.rimMain,
          { capTop: false, capBottom: false, aoStrength: 0.14, metallicSpec: 0.42 },
        ),
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-1.15 * PU, 0],
            [1.15 * PU, 0],
            [0.65 * PU, 2.2 * PU],
            [0, 3.35 * PU],
            [-0.65 * PU, 2.2 * PU],
          ],
          0.44 * PU,
          0.11 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 6.45 * PU, 4.48 * PU],
        rot: [-0.18, 0, 0],
      },
    );
    em.push({
      geo: buildGemGeo(0.92 * PU, 1.35 * PU, 0.82 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 7.85 * PU, 5.15 * PU],
      rot: [0.18, 0.35, 0],
    });
    for (const s of SIDES) {
      const wingPts: [number, number][] = [
        [0, 0],
        [s * 1.45 * PU, 1.85 * PU],
        [s * 1.85 * PU, 4.25 * PU],
        [s * 0.55 * PU, 3.35 * PU],
        [s * -0.25 * PU, 1.45 * PU],
      ];
      if (s < 0) wingPts.reverse();
      op.push({
        geo: buildBeveledShapeGeo(wingPts, 0.38 * PU, 0.10 * PU, p.main, p.rimMain),
        pos: [s * 4.35 * PU, 6.25 * PU, 1.25 * PU],
        rot: [-0.20, s * -0.24, s * -0.22],
      });
      em.push({
        geo: buildGemGeo(0.45 * PU, 1.15 * PU, 0.42 * PU, 6, p.glow, p.rimTrim, true),
        pos: [s * 5.25 * PU, 9.65 * PU, 0.75 * PU],
        rot: [-0.16, 0, s * -0.22],
      });
    }
  } else if (p.arch === 'summon') {
    pushSculptHelmShell(op, p);
    // Angular ritual totem face-mask plate + glowing spirit third-eye + twin curved ritual horns
    op.push(
      {
        geo: buildCurvedPlateGeo(7.6 * PU, 4.25 * PU, 0.92 * PU, 0.44 * PU, p.secondary, p.rimMain, {
          taperBot: 0.70,
          flareOut: 0.04,
          notchBot: 0.42 * PU,
        }),
        pos: [0, 6.15 * PU, 3.92 * PU],
        rot: [-0.04, 0, 0],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [0, 1.45 * PU],
            [1.35 * PU, 0],
            [0, -1.25 * PU],
            [-1.35 * PU, 0],
          ],
          0.44 * PU,
          0.11 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 7.65 * PU, 4.42 * PU],
        rot: [-0.18, 0, 0],
      },
    );
    em.push({
      geo: buildGemGeo(0.88 * PU, 1.15 * PU, 0.48 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 5.25 * PU, 4.88 * PU],
    });
    for (const s of SIDES) {
      op.push({
        geo: buildCurvedHornGeo(5.6 * PU, 0.78 * PU, s * 2.25 * PU, 0.45 * PU, -2.15 * PU, 7, 6, p.trim, p.rimTrim),
        pos: [s * 3.15 * PU, 7.15 * PU, 2.05 * PU],
        rot: [-0.18, 0, s * -0.20],
      });
      em.push({
        geo: buildGemGeo(0.42 * PU, 0.95 * PU, 0.42 * PU, 6, p.glow, p.rimTrim, true),
        pos: [s * 5.25 * PU, 12.15 * PU, 0.15 * PU],
      });
    }
  } else {
    // hide: rugged sculpted leather tracker cap with stitched brim & ear flaps (ZERO emissive)
    pushSculptHelmShell(op, p, { browBand: true });
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [-4.2 * PU, 0],
          [4.2 * PU, 0],
          [3.4 * PU, 1.15 * PU],
          [0, 1.45 * PU],
          [-3.4 * PU, 1.15 * PU],
        ],
        0.38 * PU,
        0.10 * PU,
        p.trim,
        p.rimTrim,
      ),
      pos: [0, 5.85 * PU, 4.55 * PU],
      rot: [1.30, 0, 0],
    });
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptChest(p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  if (p.arch === 'skydancer') {
    pushSculptCuirassBase(op, p);
    // Gilded V-chevron breastplate ribs + diamond bezel + glowing diamond wind-core
    op.push(
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.2 * PU, 1.65 * PU],
            [-0.4 * PU, -1.15 * PU],
            [0, -1.35 * PU],
            [0.4 * PU, -1.15 * PU],
            [4.2 * PU, 1.65 * PU],
            [3.7 * PU, 2.35 * PU],
            [0, -0.35 * PU],
            [-3.7 * PU, 2.35 * PU],
          ],
          0.46 * PU,
          0.12 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 3.65 * PU, 2.95 * PU],
        rot: [-0.06, 0, 0],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [0, 1.55 * PU],
            [1.45 * PU, 0],
            [0, -1.55 * PU],
            [-1.45 * PU, 0],
          ],
          0.48 * PU,
          0.14 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 3.65 * PU, 3.05 * PU],
      },
    );
    em.push({
      geo: buildGemGeo(0.95 * PU, 1.15 * PU, 0.48 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 3.65 * PU, 3.24 * PU],
    });
    for (const s of SIDES) {
      // Lower glowing V-chevron aero strips
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.35 * PU, -0.26 * PU],
            [1.35 * PU, -0.26 * PU],
            [1.25 * PU, 0.26 * PU],
            [-1.25 * PU, 0.26 * PU],
          ],
          0.30 * PU,
          0.07 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [s * 1.75 * PU, 1.05 * PU, 2.86 * PU],
        rot: [-0.05, s * 0.18, s * 0.42],
      });
    }
  } else if (p.arch === 'duelist') {
    pushSculptCuirassBase(op, p, { gorgetH: 7.0 });
    // Dramatic soaring flared gothic back-collar behind neck
    op.push(
      {
        geo: buildCurvedPlateGeo(8.8 * PU, 3.85 * PU, 1.25 * PU, 0.44 * PU, p.secondary, p.rimMain, {
          taperBot: 0.78,
          flareOut: 0.20,
          notchBot: 0.35 * PU,
        }),
        pos: [0, 9.15 * PU, -2.55 * PU],
        rot: [-0.28, Math.PI, 0],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-4.6 * PU, 0],
            [4.6 * PU, 0],
            [5.1 * PU, 0.75 * PU],
            [0, 1.25 * PU],
            [-5.1 * PU, 0.75 * PU],
          ],
          0.38 * PU,
          0.10 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 8.95 * PU, -3.15 * PU],
        rot: [-0.28, 0, 0],
      },
    );
    // Asymmetric crimson-magenta eclipse fracture slash across sternum
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-0.55 * PU, -2.35 * PU],
          [0.35 * PU, -2.25 * PU],
          [0.65 * PU, 0.25 * PU],
          [1.35 * PU, 0.65 * PU],
          [0.55 * PU, 2.45 * PU],
          [-0.45 * PU, 2.25 * PU],
          [-0.25 * PU, 0.45 * PU],
          [-0.95 * PU, -0.15 * PU],
        ],
        0.38 * PU,
        0.09 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [0.15 * PU, 3.45 * PU, 3.12 * PU],
      rot: [0, 0, -0.28],
    });
    // Split gothic swallowtail rear coat-tails
    for (const s of SIDES) {
      op.push({
        geo: buildCurvedPlateGeo(3.2 * PU, 4.6 * PU, 0.52 * PU, 0.34 * PU, p.secondary, p.rimMain, {
          taperBot: 0.42,
          flareOut: 0.16,
          notchBot: 0.65 * PU,
        }),
        pos: [s * 2.15 * PU, -0.65 * PU, -2.55 * PU],
        rot: [-0.24, Math.PI, s * -0.12],
      });
    }
  } else if (p.arch === 'stormcaller') {
    pushSculptCuirassBase(op, p);
    // Silver arc-reactor bezel + glowing electric-blue core gem
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [0, 1.65 * PU],
          [1.65 * PU, 0],
          [0, -1.65 * PU],
          [-1.65 * PU, 0],
        ],
        0.48 * PU,
        0.13 * PU,
        p.trim,
        p.rimTrim,
      ),
      pos: [0, 3.45 * PU, 3.04 * PU],
    });
    em.push({
      geo: buildGemGeo(1.05 * PU, 1.15 * PU, 0.52 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 3.45 * PU, 3.24 * PU],
    });
    for (const s of SIDES) {
      op.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.65 * PU, -0.32 * PU],
            [1.65 * PU, -0.32 * PU],
            [1.55 * PU, 0.32 * PU],
            [-1.55 * PU, 0.32 * PU],
          ],
          0.38 * PU,
          0.09 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [s * 2.15 * PU, 4.65 * PU, 2.98 * PU],
        rot: [-0.08, s * 0.20, s * 0.44],
      });
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.35 * PU, -0.24 * PU],
            [1.35 * PU, -0.24 * PU],
            [1.25 * PU, 0.24 * PU],
            [-1.25 * PU, 0.24 * PU],
          ],
          0.28 * PU,
          0.07 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [s * 1.95 * PU, 1.95 * PU, 2.86 * PU],
        rot: [-0.04, s * 0.16, s * -0.40],
      });
    }
    // SIGNATURE 3D DORSAL TEMPEST HALO RING (12-sided lofted ring + 4 beveled cardinal conductor spikes!)
    const haloR = 5.55 * PU;
    const haloY = 8.85 * PU;
    const haloZ = -5.55 * PU;
    em.push({
      geo: buildLoftedRingGeo(haloR, 0.42 * PU, 12, 6, p.glow, p.rimTrim, { emissive: true, flatZ: 0.78 }),
      pos: [0, haloY, haloZ],
      rot: [0.16, 0, 0],
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const nx = Math.cos(a) * haloR;
      const ny = haloY + Math.sin(a) * haloR;
      const nz = haloZ - Math.sin(a) * haloR * Math.sin(0.16);
      // Silver cardinal node housing
      op.push({
        geo: buildGemGeo(0.75 * PU, 0.75 * PU, 0.62 * PU, 6, p.trim, p.rimTrim, false),
        pos: [nx, ny, nz],
      });
      // Razor beveled cardinal conductor spike projecting radially outward
      const spikePts: [number, number][] = [
        [-0.46 * PU, 0],
        [0.46 * PU, 0],
        [0.24 * PU, 1.85 * PU],
        [0, 2.55 * PU],
        [-0.24 * PU, 1.85 * PU],
      ];
      op.push({
        geo: buildBeveledShapeGeo(spikePts, 0.40 * PU, 0.10 * PU, p.trim, p.rimTrim),
        pos: [Math.cos(a) * (haloR + 0.35 * PU), haloY + Math.sin(a) * (haloR + 0.35 * PU), nz],
        rot: [0.16, 0, a - Math.PI * 0.5],
      });
    }
  } else if (p.arch === 'crucible') {
    const whiteGold: RGB = [1.0, 0.94, 0.68];
    pushSculptCuirassBase(op, p, { heavy: 0.25, gorgetH: 7.10 });
    // Sculpted molten furnace core + forged obsidian furnace grate straddling cleanly in front!
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [-2.35 * PU, -2.05 * PU],
          [2.35 * PU, -2.05 * PU],
          [2.55 * PU, 1.95 * PU],
          [0, 2.45 * PU],
          [-2.55 * PU, 1.95 * PU],
        ],
        0.52 * PU,
        0.14 * PU,
        p.shadow,
        p.rimDark,
      ),
      pos: [0, 3.35 * PU, 2.95 * PU],
    });
    em.push(
      {
        geo: buildCurvedPlateGeo(3.65 * PU, 3.25 * PU, 0.45 * PU, 0.34 * PU, p.glow, p.rimTrim, { taperBot: 0.92, flareOut: 0 }),
        pos: [0, 4.95 * PU, 2.92 * PU],
      },
      {
        geo: buildGemGeo(1.05 * PU, 1.15 * PU, 0.38 * PU, 6, whiteGold, p.rimTrim, true),
        pos: [0, 3.35 * PU, 3.22 * PU],
      },
    );
    em[em.length - 2].geo = bakeEmissiveGeo(em[em.length - 2].geo, p.glow, 0.24);

    // Forged obsidian furnace grate bars (2 horizontal + 2 vertical beveled ironwork bars)
    for (const gy of [2.35, 4.35]) {
      op.push({
        geo: buildBeveledShapeGeo(
          [
            [-2.25 * PU, -0.28 * PU],
            [2.25 * PU, -0.28 * PU],
            [2.15 * PU, 0.28 * PU],
            [-2.15 * PU, 0.28 * PU],
          ],
          0.36 * PU,
          0.08 * PU,
          p.shadow,
          p.rimMain,
        ),
        pos: [0, gy * PU, 3.42 * PU],
      });
    }
    for (const gx of [-1.05, 1.05]) {
      op.push({
        geo: buildBeveledShapeGeo(
          [
            [-0.26 * PU, -1.85 * PU],
            [0.26 * PU, -1.85 * PU],
            [0.26 * PU, 1.85 * PU],
            [-0.26 * PU, 1.85 * PU],
          ],
          0.34 * PU,
          0.08 * PU,
          p.shadow,
          p.rimMain,
        ),
        pos: [gx * PU, 3.35 * PU, 3.40 * PU],
      });
    }
    // Dorsal furnace exhaust vents on back (-Z)
    for (const s of SIDES) {
      op.push({
        geo: buildBeveledShapeGeo(
          [
            [-1.15 * PU, -1.35 * PU],
            [1.15 * PU, -1.35 * PU],
            [1.35 * PU, 1.35 * PU],
            [-1.35 * PU, 1.35 * PU],
          ],
          0.62 * PU,
          0.14 * PU,
          p.shadow,
          p.rimDark,
        ),
        pos: [s * 2.35 * PU, 4.35 * PU, -3.05 * PU],
        rot: [0.18, s * -0.18, 0],
      });
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-0.68 * PU, -0.92 * PU],
            [0.68 * PU, -0.92 * PU],
            [0.78 * PU, 0.92 * PU],
            [-0.78 * PU, 0.92 * PU],
          ],
          0.32 * PU,
          0.08 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [s * 2.35 * PU, 4.35 * PU, -3.28 * PU],
        rot: [0.18, s * -0.18, 0],
      });
    }
  } else if (p.arch === 'melee') {
    const highTier = p.tier >= 5;
    pushSculptCuirassBase(op, p);
    const emb = buildGemGeo(1.05 * PU, 1.25 * PU, 0.48 * PU, 6, highTier ? p.glow : p.trim, p.rimTrim, highTier);
    if (highTier) em.push({ geo: emb, pos: [0, 3.45 * PU, 3.12 * PU] });
    else op.push({ geo: emb, pos: [0, 3.45 * PU, 3.12 * PU] });
  } else if (p.arch === 'ranged') {
    pushSculptCuirassBase(op, p, { heavy: -0.10 });
    // Diagonal scout bandolier + 3 sculpted utility pouches
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [-0.68 * PU, -4.4 * PU],
          [0.68 * PU, -4.4 * PU],
          [0.68 * PU, 4.4 * PU],
          [-0.68 * PU, 4.4 * PU],
        ],
        0.38 * PU,
        0.10 * PU,
        p.trim,
        p.rimTrim,
      ),
      pos: [0, 2.85 * PU, 2.95 * PU],
      rot: [0, 0, -0.58],
    });
    for (const [px, py] of [[-1.7, 1.45], [0.05, 2.85], [1.65, 4.25]] as const) {
      op.push({
        geo: buildLoftedArmorGeo(
          [
            { y: -0.78 * PU, rx: 0.72 * PU, rz: 0.45 * PU },
            { y: 0, rx: 0.82 * PU, rz: 0.52 * PU, frontCrest: 0.10 * PU },
            { y: 0.78 * PU, rx: 0.74 * PU, rz: 0.46 * PU },
          ],
          6,
          p.secondary,
          p.rimMain,
        ),
        pos: [px * PU, py * PU, 3.05 * PU],
        rot: [0, 0, -0.22],
      });
    }
  } else if (p.arch === 'magic') {
    pushSculptCuirassBase(op, p, { heavy: -0.05, gorgetH: 7.0 });
    // Flared arcane back collar + vertical rune stole + glowing sternum focus gem
    op.push(
      {
        geo: buildCurvedPlateGeo(8.2 * PU, 2.85 * PU, 1.05 * PU, 0.40 * PU, p.trim, p.rimTrim, { taperBot: 0.82, flareOut: 0.16 }),
        pos: [0, 8.25 * PU, -2.50 * PU],
        rot: [-0.24, Math.PI, 0],
      },
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.85 * PU, -3.5 * PU],
            [0.85 * PU, -3.5 * PU],
            [0.95 * PU, 3.5 * PU],
            [-0.95 * PU, 3.5 * PU],
          ],
          0.34 * PU,
          0.09 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [0, 2.45 * PU, 2.94 * PU],
      },
    );
    em.push({
      geo: buildGemGeo(1.0 * PU, 1.25 * PU, 0.52 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 3.45 * PU, 3.22 * PU],
    });
  } else if (p.arch === 'summon') {
    pushSculptCuirassBase(op, p, { heavy: -0.05 });
    // Carved ritual chest totem frame + glowing spirit sigil
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [0, 1.85 * PU],
          [1.35 * PU, 0.45 * PU],
          [1.15 * PU, -1.65 * PU],
          [0, -2.05 * PU],
          [-1.15 * PU, -1.65 * PU],
          [-1.35 * PU, 0.45 * PU],
        ],
        0.44 * PU,
        0.12 * PU,
        p.trim,
        p.rimTrim,
      ),
      pos: [0, 3.25 * PU, 3.04 * PU],
    });
    em.push({
      geo: buildGemGeo(0.85 * PU, 1.35 * PU, 0.48 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 3.25 * PU, 3.26 * PU],
    });
  } else {
    // hide: rugged leather tracker vest + crossed chest strap (ZERO emissive)
    pushSculptCuirassBase(op, p, { heavy: -0.14, gorgetH: 6.45 });
    op.push({
      geo: buildBeveledShapeGeo(
        [
          [-0.60 * PU, -4.1 * PU],
          [0.60 * PU, -4.1 * PU],
          [0.60 * PU, 4.1 * PU],
          [-0.60 * PU, 4.1 * PU],
        ],
        0.36 * PU,
        0.09 * PU,
        p.trim,
        p.rimTrim,
      ),
      pos: [0, 2.75 * PU, 2.90 * PU],
      rot: [0, 0, 0.45],
    });
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptPauldron(side: -1 | 1, p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  if (p.arch === 'skydancer') {
    pushSculptPauldronBase(op, side, p, 1.04);
    // 3 swept beveled Valkyrie wing-fins flaring up & back off shoulder
    const fins: readonly [len: number, w: number, y: number, z: number, rz: number, kind: 'sec' | 'trim' | 'glow'][] = [
      [5.4, 1.55, 1.55, -0.55, -0.52, 'sec'],
      [4.3, 1.30, 0.75, -0.75, -0.36, 'trim'],
      [3.3, 1.00, 0.05, -0.70, -0.24, 'glow'],
    ];
    for (const [len, w, fy, fz, rz, kind] of fins) {
      const pts: [number, number][] = [
        [0, -0.3 * PU],
        [side * w * 0.7 * PU, len * 0.35 * PU],
        [side * w * 0.85 * PU, len * 0.75 * PU],
        [side * w * 0.20 * PU, len * PU],
        [side * -w * 0.30 * PU, len * 0.55 * PU],
      ];
      if (side < 0) pts.reverse();
      const isGlow = kind === 'glow';
      const piece: SculptTransform = {
        geo: buildBeveledShapeGeo(pts, 0.36 * PU, 0.09 * PU, isGlow ? p.glow : kind === 'sec' ? p.secondary : p.trim, p.rimTrim, { emissive: isGlow }),
        pos: [side * 2.45 * PU, fy * PU, fz * PU],
        rot: [0.22, side * -0.22, side * rz],
      };
      if (isGlow) em.push(piece);
      else op.push(piece);
    }
  } else if (p.arch === 'duelist') {
    if (side > 0) {
      // Iconic asymmetric LEFT gothic spiked fortress pauldron (+1)
      pushSculptPauldronBase(op, side, p, 1.15);
      // Secondary lower overlapping gothic lame
      op.push({
        geo: buildCurvedPlateGeo(4.65 * PU, 2.75 * PU, 0.95 * PU, 0.42 * PU, p.main, p.rimMain, { taperBot: 0.72, flareOut: 0.24, notchBot: 0.38 * PU }),
        pos: [2.55 * PU, 0.25 * PU, 0],
        rot: [-0.34, Math.PI * 0.5, 0],
      });
      // Towering curved obsidian war-horn spike + razor gothic fin
      op.push(
        {
          geo: buildCurvedHornGeo(5.2 * PU, 0.78 * PU, 2.35 * PU, 0.45 * PU, -0.85 * PU, 7, 6, p.secondary, p.rimMain),
          pos: [1.85 * PU, 1.75 * PU, -0.25 * PU],
          rot: [0.12, 0, -0.35],
        },
        {
          geo: buildCurvedHornGeo(3.9 * PU, 0.60 * PU, 2.45 * PU, 0.25 * PU, 0.85 * PU, 6, 5, p.trim, p.rimTrim),
          pos: [2.15 * PU, 1.05 * PU, 0.65 * PU],
          rot: [-0.18, 0, -0.58],
        },
      );
      // Blazing crimson eclipse fracture seam on front of pauldron
      em.push({
        geo: buildBeveledShapeGeo(
          [
            [-0.36 * PU, -1.35 * PU],
            [0.36 * PU, -1.35 * PU],
            [0.52 * PU, 1.25 * PU],
            [-0.22 * PU, 1.45 * PU],
          ],
          0.32 * PU,
          0.08 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [2.35 * PU, 1.25 * PU, 2.15 * PU],
        rot: [0, 0.38, -0.34],
      });
    } else {
      // Iconic asymmetric RIGHT sleek fencing shoulder cap + agile blade-guard (-1)
      op.push(
        // Snug armored upper-arm rerebrace sleeve extending cleanly to elbow
        {
          geo: buildLoftedArmorGeo(
            [
              { y: -4.95 * PU, rx: 1.88 * PU, rz: 1.90 * PU },
              { y: -3.25 * PU, rx: 2.02 * PU, rz: 2.04 * PU },
              { y: -1.65 * PU, rx: 2.10 * PU, rz: 2.12 * PU },
              { y: -0.05 * PU, rx: 2.16 * PU, rz: 2.18 * PU },
            ],
            8,
            p.shadow,
            p.rimDark,
            { aoStrength: 0.26, metallicSpec: 0.24 },
          ),
        },
        // Form-fitting domed obsidian shoulder cap hugging the deltoid flush
        {
          geo: buildLoftedArmorGeo(
            [
              { y: -0.35 * PU, rx: 2.26 * PU, rz: 2.28 * PU, xOff: -0.16 * PU },
              { y: 0.55 * PU, rx: 2.38 * PU, rz: 2.38 * PU, xOff: -0.20 * PU },
              { y: 1.45 * PU, rx: 2.04 * PU, rz: 2.06 * PU, xOff: -0.16 * PU },
              { y: 1.98 * PU, rx: 1.24 * PU, rz: 1.32 * PU, xOff: -0.08 * PU },
            ],
            8,
            p.main,
            p.rimMain,
            { aoStrength: 0.20, metallicSpec: 0.36 },
          ),
          rot: [0, 0, 0.12],
        },
        {
          geo: buildCurvedPlateGeo(4.15 * PU, 2.45 * PU, 0.65 * PU, 0.36 * PU, p.secondary, p.rimMain, { taperBot: 0.78, flareOut: 0.10, notchBot: 0.22 * PU }),
          pos: [-1.72 * PU, 1.35 * PU, 0],
          rot: [-0.14, -Math.PI * 0.5, 0],
        },
        {
          geo: buildBeveledShapeGeo(
            [
              [0.25 * PU, 0.95 * PU],
              [-0.45 * PU, 2.45 * PU],
              [-1.65 * PU, 3.30 * PU],
              [-1.35 * PU, 1.15 * PU],
              [0, 0],
            ],
            0.36 * PU,
            0.09 * PU,
            p.trim,
            p.rimTrim,
          ),
          pos: [-1.85 * PU, 0.75 * PU, -0.22 * PU],
          rot: [0.16, 0.14, 0.34],
        },
      );
    }
  } else if (p.arch === 'stormcaller') {
    pushSculptPauldronBase(op, side, p, 1.06);
    // Twin curved silver conductor coils + crackling cyan arc ring
    op.push(
      {
        geo: buildCurvedHornGeo(3.6 * PU, 0.52 * PU, side * 1.45 * PU, 0.35 * PU, 0.95 * PU, 6, 5, p.trim, p.rimTrim),
        pos: [side * 1.75 * PU, 1.65 * PU, 0.65 * PU],
      },
      {
        geo: buildCurvedHornGeo(3.6 * PU, 0.52 * PU, side * 1.45 * PU, 0.35 * PU, -0.95 * PU, 6, 5, p.trim, p.rimTrim),
        pos: [side * 1.75 * PU, 1.65 * PU, -0.65 * PU],
      },
    );
    em.push(
      {
        geo: buildLoftedRingGeo(1.45 * PU, 0.28 * PU, 10, 6, p.glow, p.rimTrim, { emissive: true }),
        pos: [side * 2.95 * PU, 3.65 * PU, 0],
        rot: [0, Math.PI * 0.5, side * -0.24],
      },
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.25 * PU, rx: 2.65 * PU, rz: 2.68 * PU, xOff: side * 0.45 * PU },
            { y: 0.18 * PU, rx: 2.78 * PU, rz: 2.80 * PU, xOff: side * 0.48 * PU },
            { y: 0.52 * PU, rx: 2.65 * PU, rz: 2.68 * PU, xOff: side * 0.45 * PU },
          ],
          8,
          p.glow,
          p.rimTrim,
          { capTop: false, capBottom: false },
        ),
        rot: [0, 0, side * -0.18],
      },
    );
    em[em.length - 1].geo = bakeEmissiveGeo(em[em.length - 1].geo, p.glow, 0.22);
  } else if (p.arch === 'crucible') {
    // Massive fortress bastion pauldron + blazing magma vent + 3 curved war-spikes!
    pushSculptPauldronBase(op, side, p, 1.18);
    op.push({
      geo: buildCurvedPlateGeo(5.1 * PU, 2.85 * PU, 1.05 * PU, 0.46 * PU, p.shadow, p.rimDark, { taperBot: 0.80, flareOut: 0.24, notchBot: 0.30 * PU }),
      pos: [side * 2.55 * PU, 0.35 * PU, 0],
      rot: [-0.30, side * Math.PI * 0.5, 0],
    });
    // 3 curved gilded war-spikes per pauldron (front, apex center, rear)
    op.push(
      {
        geo: buildCurvedHornGeo(3.9 * PU, 0.62 * PU, side * 1.45 * PU, 0.35 * PU, 1.15 * PU, 6, 6, p.trim, p.rimTrim),
        pos: [side * 1.65 * PU, 2.05 * PU, 1.15 * PU],
      },
      {
        geo: buildCurvedHornGeo(4.8 * PU, 0.74 * PU, side * 1.95 * PU, 0.45 * PU, 0, 7, 6, p.trim, p.rimTrim),
        pos: [side * 1.95 * PU, 2.25 * PU, 0],
      },
      {
        geo: buildCurvedHornGeo(3.9 * PU, 0.62 * PU, side * 1.45 * PU, 0.35 * PU, -1.15 * PU, 6, 6, p.trim, p.rimTrim),
        pos: [side * 1.65 * PU, 2.05 * PU, -1.15 * PU],
      },
    );
    // Magma pauldron vent seam
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-1.65 * PU, -0.34 * PU],
          [1.65 * PU, -0.34 * PU],
          [1.45 * PU, 0.34 * PU],
          [-1.45 * PU, 0.34 * PU],
        ],
        0.36 * PU,
        0.09 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [side * 0.95 * PU, 0.95 * PU, 2.82 * PU],
      rot: [0, side * 0.16, side * -0.18],
    });
  } else if (p.arch === 'ranged') {
    if (side > 0) {
      pushSculptPauldronBase(op, side, p, 1.02);
    } else {
      // Sleek draw-arm leather/plate shoulder cap & upper sleeve
      op.push(
        {
          geo: buildLoftedArmorGeo(
            [
              { y: -3.40 * PU, rx: 1.98 * PU, rz: 2.00 * PU },
              { y: -1.65 * PU, rx: 2.08 * PU, rz: 2.10 * PU },
              { y: 0.15 * PU, rx: 2.16 * PU, rz: 2.18 * PU },
              { y: 1.45 * PU, rx: 1.88 * PU, rz: 1.90 * PU },
            ],
            8,
            p.shadow,
            p.rimDark,
            { aoStrength: 0.24, metallicSpec: 0.22 },
          ),
        },
        {
          geo: buildCurvedPlateGeo(3.9 * PU, 2.25 * PU, 0.58 * PU, 0.34 * PU, p.trim, p.rimTrim, { taperBot: 0.78, flareOut: 0.08 }),
          pos: [-1.78 * PU, 1.25 * PU, 0],
          rot: [-0.12, -Math.PI * 0.5, 0],
        },
      );
    }
  } else if (p.arch === 'summon') {
    pushSculptPauldronBase(op, side, p, 1.02);
    // Twin carved ritual shoulder prongs
    op.push(
      {
        geo: buildCurvedHornGeo(3.5 * PU, 0.52 * PU, side * 1.45 * PU, 0.30 * PU, 0.55 * PU, 6, 5, p.trim, p.rimTrim),
        pos: [side * 1.75 * PU, 1.65 * PU, 0.45 * PU],
      },
      {
        geo: buildCurvedHornGeo(2.8 * PU, 0.44 * PU, side * 1.15 * PU, 0.25 * PU, -0.85 * PU, 5, 5, p.secondary, p.rimMain),
        pos: [side * 1.75 * PU, 1.45 * PU, -0.75 * PU],
      },
    );
  } else if (p.arch === 'hide') {
    // Rugged stitched leather shoulder pad (ZERO emissive)
    op.push({
      geo: buildCurvedPlateGeo(4.35 * PU, 2.55 * PU, 0.80 * PU, 0.38 * PU, p.trim, p.rimTrim, { taperBot: 0.78, flareOut: 0.14 }),
      pos: [side * 2.08 * PU, 1.45 * PU, 0],
      rot: [-0.20, side * Math.PI * 0.5, 0],
    });
  } else {
    // melee & magic layered pauldrons
    pushSculptPauldronBase(op, side, p, 1.04);
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptGauntlet(side: -1 | 1, p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  if (p.arch === 'crucible') {
    pushSculptGauntletBase(op, side, p, { heavy: 0.14, elbowFin: false });
    // Volcanic elbow war-spike + glowing magma knuckle-vent
    op.push({
      geo: buildCurvedHornGeo(2.55 * PU, 0.48 * PU, side * 1.15 * PU, 0.45 * PU, -0.65 * PU, 5, 5, p.trim, p.rimTrim),
      pos: [side * 2.25 * PU, -0.95 * PU, -0.35 * PU],
    });
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-1.25 * PU, -0.34 * PU],
          [1.25 * PU, -0.34 * PU],
          [1.10 * PU, 0.34 * PU],
          [-1.10 * PU, 0.34 * PU],
        ],
        0.34 * PU,
        0.08 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [0, -4.55 * PU, 2.18 * PU],
    });
  } else if (p.arch === 'duelist') {
    pushSculptGauntletBase(op, side, p);
    // Glowing crimson forearm fracture + 3 curved knuckle talon claws!
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-1.35 * PU, -0.28 * PU],
          [1.35 * PU, -0.28 * PU],
          [1.15 * PU, 0.28 * PU],
          [-1.15 * PU, 0.28 * PU],
        ],
        0.30 * PU,
        0.07 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [0, -2.75 * PU, 2.38 * PU],
      rot: [0, 0, side * -0.16],
    });
    for (const cx of [-0.95, 0, 0.95]) {
      op.push({
        geo: buildCurvedHornGeo(1.75 * PU, 0.24 * PU, 0, -0.15 * PU, 0.45 * PU, 4, 5, p.trim, p.rimTrim),
        pos: [cx * PU, -4.65 * PU, 1.92 * PU],
        rot: [Math.PI, 0, 0],
      });
    }
  } else if (p.arch === 'skydancer') {
    pushSculptGauntletBase(op, side, p);
    // Glowing cyan aero-strip on outer vambrace
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-0.24 * PU, -1.05 * PU],
          [0.24 * PU, -1.05 * PU],
          [0.34 * PU, 1.05 * PU],
          [-0.34 * PU, 1.05 * PU],
        ],
        0.30 * PU,
        0.07 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [side * 2.42 * PU, -2.45 * PU, 0.15 * PU],
      rot: [0, Math.PI * 0.5, 0],
    });
  } else if (p.arch === 'stormcaller') {
    pushSculptGauntletBase(op, side, p);
    // Glowing electric forearm conductor band
    em.push({
      geo: buildLoftedArmorGeo(
        [
          { y: -2.05 * PU, rx: 2.46 * PU, rz: 2.48 * PU },
          { y: -1.72 * PU, rx: 2.54 * PU, rz: 2.56 * PU },
          { y: -1.40 * PU, rx: 2.46 * PU, rz: 2.48 * PU },
        ],
        8,
        p.glow,
        p.rimTrim,
        { capTop: false, capBottom: false },
      ),
    });
    em[em.length - 1].geo = bakeEmissiveGeo(em[em.length - 1].geo, p.glow, 0.22);
  } else if (p.arch === 'magic' || p.arch === 'summon' || (p.arch === 'melee' && p.tier >= 5)) {
    pushSculptGauntletBase(op, side, p, { elbowFin: p.arch === 'melee' });
    em.push({
      geo: buildLoftedArmorGeo(
        [
          { y: -2.85 * PU, rx: 2.42 * PU, rz: 2.44 * PU },
          { y: -2.52 * PU, rx: 2.50 * PU, rz: 2.52 * PU },
          { y: -2.20 * PU, rx: 2.42 * PU, rz: 2.44 * PU },
        ],
        8,
        p.glow,
        p.rimTrim,
        { capTop: false, capBottom: false },
      ),
    });
    em[em.length - 1].geo = bakeEmissiveGeo(em[em.length - 1].geo, p.glow, 0.20);
  } else {
    // melee low-tier, ranged, hide
    pushSculptGauntletBase(op, side, p, { heavy: p.arch === 'hide' ? -0.06 : 0, elbowFin: p.arch === 'melee' });
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptPelvis(p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  if (p.arch === 'crucible') {
    pushSculptPelvisBase(op, p, { heavy: 0.20, frontLen: 3.35, sideLen: 3.45, tassetCol: p.main });
    // Secondary gilded front loin plate
    op.push({
      geo: buildCurvedPlateGeo(2.65 * PU, 1.65 * PU, 0.48 * PU, 0.34 * PU, p.trim, p.rimTrim, { taperBot: 0.72, flareOut: 0.10 }),
      pos: [0, -1.05 * PU, 2.95 * PU],
      rot: [-0.18, 0, 0],
    });
    em.push({
      geo: buildGemGeo(0.88 * PU, 0.75 * PU, 0.42 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 1.48 * PU, 3.04 * PU],
    });
  } else if (p.arch === 'skydancer' || p.arch === 'duelist' || p.arch === 'stormcaller') {
    pushSculptPelvisBase(op, p, {
      frontLen: p.arch === 'stormcaller' ? 3.55 : 3.20,
      sideLen: 3.45,
      tassetCol: p.arch === 'duelist' ? p.main : p.secondary,
    });
    // Secondary outer aero/gothic side tasset layer
    for (const s of SIDES) {
      op.push({
        geo: buildCurvedPlateGeo(3.45 * PU, 2.45 * PU, 0.72 * PU, 0.36 * PU, p.trim, p.rimTrim, {
          taperBot: 0.65,
          flareOut: 0.28,
          notchBot: 0.32 * PU,
        }),
        pos: [s * 4.82 * PU, -0.35 * PU, -0.25 * PU],
        rot: [-0.34, s * Math.PI * 0.5, 0],
      });
    }
    em.push({
      geo: buildGemGeo(0.85 * PU, 0.85 * PU, 0.42 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 1.48 * PU, 2.95 * PU],
    });
  } else if (p.arch === 'summon') {
    pushSculptPelvisBase(op, p, { frontLen: 2.8, sideLen: 2.8 });
    // 3 hanging ritual waist talismans (center glowing)
    em.push({
      geo: buildBeveledShapeGeo(
        [
          [-0.65 * PU, -1.65 * PU],
          [0.65 * PU, -1.65 * PU],
          [0.75 * PU, 1.55 * PU],
          [-0.75 * PU, 1.55 * PU],
        ],
        0.30 * PU,
        0.08 * PU,
        p.glow,
        p.rimTrim,
        { emissive: true },
      ),
      pos: [0, -0.95 * PU, 2.95 * PU],
      rot: [-0.10, 0, 0],
    });
    for (const s of SIDES) {
      op.push({
        geo: buildBeveledShapeGeo(
          [
            [-0.58 * PU, -1.45 * PU],
            [0.58 * PU, -1.45 * PU],
            [0.66 * PU, 1.35 * PU],
            [-0.66 * PU, 1.35 * PU],
          ],
          0.32 * PU,
          0.08 * PU,
          p.trim,
          p.rimTrim,
        ),
        pos: [s * 2.85 * PU, -0.80 * PU, 2.68 * PU],
        rot: [-0.08, s * 0.20, s * -0.14],
      });
    }
  } else if (p.arch === 'magic') {
    pushSculptPelvisBase(op, p, { frontLen: 3.75, sideLen: 2.95, tassetCol: p.main });
    // Rear ceremonial arcane robe panel
    op.push({
      geo: buildCurvedPlateGeo(3.45 * PU, 3.75 * PU, 0.55 * PU, 0.36 * PU, p.secondary, p.rimMain, {
        taperBot: 0.78,
        flareOut: 0.14,
        notchBot: 0.38 * PU,
      }),
      pos: [0, 0.85 * PU, -2.55 * PU],
      rot: [-0.14, Math.PI, 0],
    });
  } else {
    pushSculptPelvisBase(op, p, {
      heavy: p.arch === 'hide' ? -0.10 : 0,
      frontLen: p.arch === 'hide' ? 2.25 : 2.95,
      sideLen: p.arch === 'hide' ? 2.15 : 2.95,
    });
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptThigh(side: -1 | 1, p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  pushSculptThighBase(op, side, p, { heavy: p.arch === 'crucible' ? 0.16 : p.arch === 'hide' ? -0.05 : 0 });
  return makeArmorPiece(op, [], 0);
}

function buildSculptKnee(p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  if (p.arch === 'crucible') {
    pushSculptKneeBase(op, p, { heavy: 0.18 });
    // Molten magma core + protruding golden knee war-spike!
    em.push({
      geo: buildGemGeo(0.95 * PU, 0.78 * PU, 0.45 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 0.15 * PU, 2.66 * PU],
    });
    op.push({
      geo: buildCurvedHornGeo(2.15 * PU, 0.44 * PU, 0, 0.55 * PU, 1.35 * PU, 5, 5, p.trim, p.rimTrim),
      pos: [0, 0.25 * PU, 2.55 * PU],
      rot: [0.55, 0, 0],
    });
  } else if (p.arch === 'duelist' || p.arch === 'stormcaller' || p.arch === 'skydancer') {
    pushSculptKneeBase(op, p, { copCol: p.arch === 'duelist' ? p.secondary : p.trim });
    em.push({
      geo: buildGemGeo(0.86 * PU, 0.96 * PU, 0.44 * PU, 6, p.glow, p.rimTrim, true),
      pos: [0, 0.15 * PU, 2.62 * PU],
    });
  } else {
    pushSculptKneeBase(op, p, { heavy: p.arch === 'hide' ? -0.06 : 0 });
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptShin(side: -1 | 1, p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const em: SculptTransform[] = [];

  const shinCol = p.arch === 'duelist' ? p.shadow : p.arch === 'melee' || p.arch === 'magic' || p.arch === 'summon' || p.arch === 'hide' ? p.main : p.secondary;
  pushSculptShinBase(op, p, { heavy: p.arch === 'crucible' ? 0.16 : p.arch === 'hide' ? -0.05 : 0, col: shinCol });

  if (p.arch === 'skydancer') {
    // Swept multi-feather winged ankle-spurs flaring back from outer calves!
    const spurs: readonly [len: number, w: number, y: number, z: number, kind: 'sec' | 'trim' | 'glow'][] = [
      [4.2, 1.35, -1.95, -1.15, 'sec'],
      [3.3, 1.15, -2.75, -1.35, 'trim'],
      [2.4, 0.90, -3.35, -1.45, 'glow'],
    ];
    for (const [len, w, sy, sz, kind] of spurs) {
      const pts: [number, number][] = [
        [0, -0.25 * PU],
        [side * w * 0.72 * PU, len * 0.35 * PU],
        [side * w * 0.85 * PU, len * 0.78 * PU],
        [side * w * 0.18 * PU, len * PU],
        [side * -w * 0.25 * PU, len * 0.50 * PU],
      ];
      if (side < 0) pts.reverse();
      const isGlow = kind === 'glow';
      const piece: SculptTransform = {
        geo: buildBeveledShapeGeo(pts, 0.32 * PU, 0.08 * PU, isGlow ? p.glow : kind === 'sec' ? p.secondary : p.trim, p.rimTrim, { emissive: isGlow }),
        pos: [side * 2.28 * PU, sy * PU, sz * PU],
        rot: [-0.42, side * 0.26, side * -0.24],
      };
      if (isGlow) em.push(piece);
      else op.push(piece);
    }
  } else if (p.arch === 'duelist') {
    // Swept gothic calf blade-spur
    const bladePts: [number, number][] = [
      [0, -0.35 * PU],
      [side * 1.15 * PU, 1.15 * PU],
      [side * 1.45 * PU, 3.25 * PU],
      [side * 0.25 * PU, 2.35 * PU],
      [side * -0.25 * PU, 0.75 * PU],
    ];
    if (side < 0) bladePts.reverse();
    op.push({
      geo: buildBeveledShapeGeo(bladePts, 0.32 * PU, 0.08 * PU, p.trim, p.rimTrim),
      pos: [side * 2.22 * PU, -2.65 * PU, -1.05 * PU],
      rot: [-0.36, side * 0.22, side * -0.22],
    });
  } else if (p.arch === 'stormcaller') {
    // Glowing front shin lightning bar + swept electric ankle-spurs
    em.push(
      {
        geo: buildBeveledShapeGeo(
          [
            [-0.32 * PU, -1.45 * PU],
            [0.32 * PU, -1.45 * PU],
            [0.42 * PU, 1.35 * PU],
            [0, 1.70 * PU],
            [-0.42 * PU, 1.35 * PU],
          ],
          0.28 * PU,
          0.07 * PU,
          p.glow,
          p.rimTrim,
          { emissive: true },
        ),
        pos: [0, -2.35 * PU, 2.66 * PU],
        rot: [0.05, 0, 0],
      },
      {
        geo: buildCurvedHornGeo(2.85 * PU, 0.36 * PU, side * 0.85 * PU, 0.55 * PU, -1.65 * PU, 5, 5, p.glow, p.rimTrim),
        pos: [side * 1.65 * PU, -3.55 * PU, -1.45 * PU],
      },
    );
    em[em.length - 1].geo = bakeEmissiveGeo(em[em.length - 1].geo, p.glow, 0.22);
    op.push({
      geo: buildCurvedHornGeo(2.35 * PU, 0.38 * PU, side * 1.15 * PU, 0.45 * PU, -1.25 * PU, 5, 5, p.trim, p.rimTrim),
      pos: [side * 2.10 * PU, -2.45 * PU, -1.15 * PU],
    });
  } else if (p.arch === 'crucible') {
    // Flared gilded upper ankle bastion collar
    op.push({
      geo: buildLoftedArmorGeo(
        [
          { y: -4.25 * PU, rx: 2.52 * PU, rz: 2.62 * PU, frontCrest: 0.24 * PU },
          { y: -3.72 * PU, rx: 2.68 * PU, rz: 2.78 * PU, frontCrest: 0.30 * PU },
          { y: -3.28 * PU, rx: 2.50 * PU, rz: 2.58 * PU },
        ],
        8,
        p.trim,
        p.rimTrim,
        { aoStrength: 0.16, metallicSpec: 0.44 },
      ),
    });
  }

  return makeArmorPiece(op, em, p.emGain);
}

function buildSculptBoot(p: SculptPalette): SculptedArmorPiece | null {
  const op: SculptTransform[] = [];
  const bootCol = p.arch === 'skydancer' || p.arch === 'melee' || p.arch === 'hide' ? p.trim : p.arch === 'ranged' || p.arch === 'magic' || p.arch === 'summon' ? p.secondary : p.main;
  const collarCol = p.arch === 'duelist' ? p.secondary : p.trim;
  pushSculptBootBase(op, p, {
    heavy: p.arch === 'crucible' ? 0.16 : p.arch === 'hide' ? -0.05 : 0,
    col: bootCol,
    collarCol,
  });
  return makeArmorPiece(op, [], 0);
}

function buildSculptMantle(
  p: SculptPalette,
): { base: readonly [number, number, number]; trim: readonly [number, number, number]; tattered: boolean; emissive: number } | null {
  switch (p.arch) {
    case 'skydancer':
      return { base: [0.16, 0.44, 0.80], trim: [0.96, 0.80, 0.28], tattered: false, emissive: 0.35 };
    case 'duelist':
      return { base: [0.12, 0.08, 0.20], trim: [0.95, 0.24, 0.62], tattered: true, emissive: 0.55 };
    case 'stormcaller':
      return { base: [0.14, 0.20, 0.44], trim: [0.36, 0.86, 1.0], tattered: false, emissive: 0.48 };
    case 'crucible':
      return { base: [0.14, 0.10, 0.12], trim: [0.98, 0.68, 0.22], tattered: true, emissive: 0.52 };
    case 'magic':
      return { base: mixRgb(p.secondary, p.shadow, 0.35), trim: p.glow, tattered: false, emissive: clamp(p.emGain * 0.30, 0, 0.45) };
    case 'summon':
      return { base: p.shadow, trim: p.glow, tattered: true, emissive: clamp(p.emGain * 0.30, 0, 0.45) };
    case 'ranged':
      return { base: mixRgb(p.secondary, p.shadow, 0.25), trim: p.trim, tattered: true, emissive: 0 };
    case 'melee':
      return p.tier >= 5
        ? { base: p.shadow, trim: p.trim, tattered: false, emissive: 0.20 }
        : null;
    case 'hide':
      return null;
  }
}

/**
 * Builds high-craft sculpted 3D BufferGeometry armor pieces for every articulated joint
 * of the player skeleton from worn `[helmKey, chestKey, legsKey]`.
 * Every piece wraps cleanly outside the sculpted player anatomy with zero clipping and
 * disposes cleanly via `bundle.dispose()`.
 */
export function buildSculptedArmorBundle(armor: readonly string[]): SculptedArmorBundle {
  const helmKey = armor[0] ?? '';
  const chestKey = armor[1] ?? '';
  const legsKey = armor[2] ?? '';

  let head: SculptedArmorPiece | null = null;
  let chest: SculptedArmorPiece | null = null;
  let pelvis: SculptedArmorPiece | null = null;
  let pauldronR: SculptedArmorPiece | null = null;
  let pauldronL: SculptedArmorPiece | null = null;
  let gauntletR: SculptedArmorPiece | null = null;
  let gauntletL: SculptedArmorPiece | null = null;
  let thighR: SculptedArmorPiece | null = null;
  let thighL: SculptedArmorPiece | null = null;
  let kneeR: SculptedArmorPiece | null = null;
  let kneeL: SculptedArmorPiece | null = null;
  let shinR: SculptedArmorPiece | null = null;
  let shinL: SculptedArmorPiece | null = null;
  let bootR: SculptedArmorPiece | null = null;
  let bootL: SculptedArmorPiece | null = null;
  let mantle: SculptedArmorBundle['mantle'] = null;

  if (helmKey) {
    const p = resolveSculptPalette(helmKey, armorArchetypeOf(helmKey));
    head = buildSculptHelm(p);
  }

  if (chestKey) {
    const p = resolveSculptPalette(chestKey, armorArchetypeOf(chestKey));
    chest = buildSculptChest(p);
    pauldronR = buildSculptPauldron(-1, p);
    pauldronL = buildSculptPauldron(1, p);
    gauntletR = buildSculptGauntlet(-1, p);
    gauntletL = buildSculptGauntlet(1, p);
    mantle = buildSculptMantle(p);
  }

  if (legsKey) {
    const p = resolveSculptPalette(legsKey, armorArchetypeOf(legsKey));
    pelvis = buildSculptPelvis(p);
    thighR = buildSculptThigh(-1, p);
    thighL = buildSculptThigh(1, p);
    kneeR = buildSculptKnee(p);
    kneeL = buildSculptKnee(p);
    shinR = buildSculptShin(-1, p);
    shinL = buildSculptShin(1, p);
    bootR = buildSculptBoot(p);
    bootL = buildSculptBoot(p);
  }

  const allPieces = [
    head, chest, pelvis,
    pauldronR, pauldronL,
    gauntletR, gauntletL,
    thighR, thighL,
    kneeR, kneeL,
    shinR, shinL,
    bootR, bootL,
  ];

  return {
    head,
    chest,
    pelvis,
    pauldronR,
    pauldronL,
    gauntletR,
    gauntletL,
    thighR,
    thighL,
    kneeR,
    kneeL,
    shinR,
    shinL,
    bootR,
    bootL,
    mantle,
    dispose() {
      for (const pc of allPieces) {
        if (!pc) continue;
        pc.opaque?.dispose();
        pc.emissive?.dispose();
      }
    },
  };
}
