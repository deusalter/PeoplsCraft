// Sculpted multi-part 3D voxel armor silhouettes for worn player gear (helm, chest, legs)
// and first-person gauntlet palettes.
// Built in the same 32-unit (1.8-block) humanoid rig coordinate space as `src/data/playerModel.ts`:
//   - Standing on y = 0, facing +z (-x is the body's right, +x is the body's left).
//   - Joints:
//       * Torso   : p = [0, HIP, 0], a = 'body' (no par)
//       * Head    : p = [0, NECK, 0], a = 'head', par = 'body'
//       * Arm     : p = [side * 5.6 * U, SHOULDER, 0], a = 'armA' | 'armB', par = 'body'
//       * Forearm : p = [0, -UPPER + 0.9 * U, 0], a = 'foreA' | 'foreB', par = 'armA' | 'armB'
//       * Leg     : p = [side * 2 * U, HIP, 0], a = 'legA' | 'legB' (no par)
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

// ---- rig box helpers --------------------------------------------------------------------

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

// ---- 1. SKYDANCER (Hero Winged Valkyrie Set) --------------------------------------------

function skydancerHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // crown dome + sculpted nape & side plates
    headBox(9.0, 3.0, 9.0, 0, 7.2, -0.1, p.main, { t: PAT.plate }),
    headBox(8.8, 4.6, 1.3, 0, 3.8, -4.15, p.main, { t: PAT.plate }),
    // golden brow diadem
    headBox(9.3, 1.0, 9.3, 0, 5.75, 0.05, p.trim, { t: PAT.plate }),
    // central brow crest & soaring dorsal crown fin
    headBox(1.4, 3.6, 1.8, 0, 8.7, 3.85, p.trim, { r: [-0.24, 0, 0], t: PAT.plate }),
    headBox(1.1, 2.2, 6.4, 0, 9.2, 0.2, p.secondary, { r: [-0.14, 0, 0], t: PAT.plumes }),
    // glowing sky-cyan valkyrie visor slit
    headBox(7.8, 1.35, 0.85, 0, 4.55, 4.35, p.glow, { e: 1.3, t: PAT.crystal }),
    headBox(1.2, 2.1, 0.9, 0, 4.2, 4.55, p.trim, { t: PAT.plate }),
  ];
  // twin swept white-gold valkyrie cheek-wings + cheek-guards
  for (const s of SIDES) {
    out.push(
      headBox(1.2, 4.2, 6.6, s * 4.2, 3.9, -0.6, p.main, { t: PAT.plate }),
      // golden wing clasp at temple
      headBox(1.3, 2.1, 2.2, s * 4.85, 5.1, 0.6, p.trim, { t: PAT.plate }),
      // upper swept ivory pinion feather
      headBox(1.1, 5.8, 2.4, s * 6.45, 7.25, -1.25, p.secondary, {
        r: [0.34, s * -0.22, s * -0.44],
        t: PAT.plumes,
      }),
      // mid feather pinion
      headBox(1.0, 4.6, 2.0, s * 6.15, 5.5, -1.7, p.secondary, {
        r: [0.24, s * -0.18, s * -0.28],
        t: PAT.plumes,
      }),
      // lower golden accent feather
      headBox(0.95, 3.4, 1.6, s * 5.45, 4.15, -1.55, p.trim, {
        r: [0.14, s * -0.15, s * -0.16],
        t: PAT.plumes,
      }),
    );
  }
  return out;
}

function skydancerChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // sculpted sky-blue cuirass + sternum gold plate
    bodyBox(8.9, 8.2, 4.9, 0, 7.8, 0, p.main, { t: PAT.plate }),
    bodyBox(6.8, 4.2, 1.0, 0, 8.6, 2.35, p.secondary, { t: PAT.plate }),
    // golden V-chevron & gorget collar
    bodyBox(9.2, 1.2, 5.2, 0, 11.4, 0, p.trim, { t: PAT.plate }),
    bodyBox(7.4, 1.0, 5.1, 0, 4.1, 0, p.trim, { t: PAT.plate }),
    // glowing wind-core diamond gem + golden bezel
    bodyBox(2.4, 2.4, 0.9, 0, 8.5, 2.75, p.trim, { r: [0, 0, Math.PI / 4], t: PAT.plate }),
    bodyBox(1.7, 1.7, 1.05, 0, 8.5, 2.9, p.glow, { r: [0, 0, Math.PI / 4], e: 1.2, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      // layered winged shoulder pauldrons
      armBox(s, 4.8, 2.2, 4.8, s * 0.35, 0.75, 0, p.main, { t: PAT.plate }),
      armBox(s, 5.1, 0.85, 5.1, s * 0.4, 1.65, 0, p.trim, { t: PAT.plate }),
      armBox(s, 1.1, 4.6, 3.0, s * 2.55, 2.05, -0.5, p.secondary, {
        r: [0.16, s * -0.14, s * -0.46],
        t: PAT.plumes,
      }),
      armBox(s, 0.95, 3.6, 2.3, s * 2.85, 0.65, -0.45, p.trim, {
        r: [0.12, s * -0.12, s * -0.28],
        t: PAT.plumes,
      }),
      // gilded armored wrist gauntlets
      foreBox(s, 4.2, 2.7, 4.2, 0, -2.55, 0, p.main, { t: PAT.plate }),
      foreBox(s, 4.5, 0.85, 4.5, 0, -1.45, 0, p.trim, { t: PAT.plate }),
      foreBox(s, 3.8, 1.4, 3.9, 0, -4.45, 0.2, p.trim, { t: PAT.plate }),
      foreBox(s, 0.8, 1.2, 1.2, s * 2.15, -2.65, 0, p.glow, { e: 1.1, t: PAT.crystal }),
    );
  }
  return out;
}

function skydancerLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // gilded waist belt + aero hip tassets
    bodyBox(9.1, 1.7, 5.1, 0, 1.1, 0, p.trim, { t: PAT.plate }),
    bodyBox(2.2, 2.2, 1.0, 0, 1.1, 2.55, p.glow, { r: [0, 0, Math.PI / 4], e: 1.1, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      bodyBox(1.2, 3.6, 4.6, s * 4.55, -0.6, 0, p.secondary, { r: [0, 0, s * -0.18], t: PAT.plumes }),
      // aerodynamic thigh + golden kneecap + greave + shin wing
      legBox(s, 4.6, 4.8, 4.6, 0, -2.7, 0, p.main, { t: PAT.plate }),
      legBox(s, 3.0, 2.1, 1.1, 0, -5.5, 2.25, p.trim, { t: PAT.plate }),
      legBox(s, 4.55, 4.3, 4.55, 0, -8.15, 0, p.secondary, { t: PAT.plate }),
      legBox(s, 4.85, 2.7, 5.2, 0, -10.65, 0.3, p.trim, { t: PAT.plate }),
      // golden shin wings flaring backward from outer calves
      legBox(s, 0.9, 4.4, 2.4, s * 2.55, -7.8, -1.1, p.trim, {
        r: [-0.26, s * 0.18, s * -0.22],
        t: PAT.plumes,
      }),
      legBox(s, 0.85, 1.2, 1.1, s * 2.35, -9.8, 0.2, p.glow, { e: 1.15, t: PAT.crystal }),
    );
  }
  return out;
}

// ---- 2. DUELIST (Hero Eclipse Horned Set) -----------------------------------------------

function duelistHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // dark obsidian crown + swept back ridge + reinforced dark jaw-guard
    headBox(9.0, 3.3, 9.1, 0, 7.1, -0.1, p.main, { t: PAT.chitin }),
    headBox(8.9, 4.8, 1.4, 0, 3.8, -4.15, p.main, { t: PAT.chitin }),
    headBox(8.6, 2.4, 2.2, 0, 1.35, 3.55, p.shadow, { t: PAT.plate }),
    headBox(1.5, 2.2, 6.2, 0, 8.95, -0.8, p.secondary, { r: [-0.15, 0, 0], t: PAT.chitin }),
    // angular brow overhang
    headBox(9.2, 1.2, 2.0, 0, 5.8, 3.9, p.secondary, { r: [0.18, 0, 0], t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      // cheek plates
      headBox(1.2, 4.6, 6.8, s * 4.2, 3.7, -0.5, p.main, { t: PAT.chitin }),
      // blazing crimson-magenta HDR angled V-visor slit
      headBox(3.9, 1.15, 0.9, s * 1.9, 4.45, 4.35, p.glow, {
        r: [0, 0, s * 0.14],
        e: 1.5,
        t: PAT.crystal,
      }),
      // twin sweeping curved 3-segment obsidian horns rising from brow
      headBox(1.6, 3.2, 1.6, s * 3.15, 7.45, 2.95, p.shadow, {
        r: [-0.36, 0, s * -0.34],
        t: PAT.chitin,
      }),
      headBox(1.3, 3.6, 1.35, s * 4.85, 9.95, 1.65, p.main, {
        r: [-0.52, 0, s * -0.48],
        t: PAT.chitin,
      }),
      headBox(0.95, 3.4, 1.0, s * 5.7, 12.6, -0.1, p.trim, {
        r: [-0.28, 0, s * -0.18],
        e: 0.75,
        t: PAT.crystal,
      }),
    );
  }
  return out;
}

function duelistChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // high-collared obsidian battle coat cuirass
    bodyBox(8.9, 8.5, 4.9, 0, 7.65, 0, p.main, { t: PAT.chitin }),
    bodyBox(9.3, 2.8, 1.2, 0, 12.4, -2.55, p.secondary, { r: [-0.25, 0, 0], t: PAT.plate }),
    // glowing crimson-violet fracture core across sternum
    bodyBox(1.5, 4.4, 1.0, 0, 8.2, 2.65, p.glow, { r: [0, 0, -0.32], e: 1.4, t: PAT.crystal }),
    bodyBox(2.4, 1.3, 0.95, 0.4, 8.5, 2.6, p.trim, { r: [0, 0, 0.48], e: 1.15, t: PAT.crystal }),
    // back eclipse coat tail
    bodyBox(7.8, 4.6, 1.0, 0, 1.6, -2.45, p.secondary, { r: [0.16, 0, 0], t: PAT.streaks }),
  ];
  for (const s of SIDES) {
    out.push(
      // flared high-collar side wings
      bodyBox(1.1, 3.0, 4.4, s * 4.55, 12.2, -0.4, p.secondary, { r: [0, 0, s * -0.22], t: PAT.plate }),
      // dark clawed gauntlets
      foreBox(s, 4.25, 2.8, 4.25, 0, -2.55, 0, p.main, { t: PAT.chitin }),
      foreBox(s, 0.9, 2.2, 1.6, s * 2.2, -1.65, -0.4, p.trim, { r: [0.22, 0, s * -0.24], t: PAT.plate }),
      foreBox(s, 3.6, 1.1, 1.0, 0, -3.0, 2.1, p.glow, { e: 1.2, t: PAT.crystal }),
      // twin dark forearm/hand claw-spurs
      foreBox(s, 0.7, 2.2, 0.9, s * 1.1, -5.6, 1.5, p.trim, { r: [0.22, 0, 0], t: PAT.plate }),
      foreBox(s, 0.7, 2.2, 0.9, s * -0.6, -5.6, 1.5, p.shadow, { r: [0.22, 0, 0], t: PAT.plate }),
    );
  }
  // sharp asymmetric jagged pauldrons: heavy twin-bladed left (+1), sleek razor right (-1)
  out.push(
    // Left arm (+1): massive jagged eclipse pauldron
    armBox(1, 5.4, 2.6, 5.2, 0.65, 0.95, 0, p.main, { t: PAT.chitin }),
    armBox(1, 1.2, 5.4, 3.0, 3.0, 2.55, -0.2, p.secondary, { r: [0.1, 0, -0.46], t: PAT.plate }),
    armBox(1, 1.0, 4.0, 2.2, 3.55, 1.05, 0.5, p.trim, { r: [-0.12, 0, -0.65], t: PAT.plate }),
    armBox(1, 1.1, 2.8, 0.9, 2.65, 1.5, 2.35, p.glow, { r: [0, 0, -0.35], e: 1.3, t: PAT.crystal }),
    // Right arm (-1): agile swept duelist blade pauldron
    armBox(-1, 4.5, 2.0, 4.6, -0.35, 0.7, 0, p.main, { t: PAT.chitin }),
    armBox(-1, 1.0, 3.6, 2.4, -2.4, 1.65, -0.3, p.trim, { r: [0.18, 0, 0.42], t: PAT.plate }),
  );
  return out;
}

function duelistLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(9.1, 1.7, 5.1, 0, 1.0, 0, p.shadow, { t: PAT.plate }),
    bodyBox(2.4, 1.4, 1.0, 0, 1.0, 2.55, p.glow, { e: 1.3, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      // reinforced obsidian thigh plates
      legBox(s, 4.7, 5.0, 4.7, 0, -2.75, 0, p.main, { t: PAT.chitin }),
      legBox(s, 1.0, 4.2, 3.4, s * 2.45, -2.5, 0, p.secondary, { r: [0, 0, s * -0.12], t: PAT.plate }),
      // glowing crimson knee-guards
      legBox(s, 2.7, 2.5, 1.25, 0, -5.55, 2.35, p.glow, { r: [0, 0, Math.PI / 4], e: 1.35, t: PAT.crystal }),
      // jagged dark greaves & boots
      legBox(s, 4.55, 4.2, 4.55, 0, -8.2, 0, p.shadow, { t: PAT.plate }),
      legBox(s, 4.85, 2.8, 5.25, 0, -10.65, 0.35, p.main, { t: PAT.chitin }),
    );
  }
  return out;
}

// ---- 3. STORMCALLER (Hero Tempest Halo Set) ---------------------------------------------

function stormcallerHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // deep indigo storm crown + silver brow band
    headBox(9.0, 3.2, 9.0, 0, 7.15, -0.05, p.main, { t: PAT.runes }),
    headBox(8.9, 4.6, 1.3, 0, 3.8, -4.15, p.main, { t: PAT.runes }),
    headBox(9.3, 1.0, 9.3, 0, 5.65, 0.05, p.trim, { t: PAT.plate }),
    // central zigzag lightning crown spire
    headBox(1.1, 2.8, 1.1, 0, 9.2, 3.65, p.trim, { r: [-0.22, 0, 0.16], t: PAT.plate }),
    headBox(0.95, 2.8, 0.95, 0.25, 11.4, 3.15, p.glow, { r: [-0.14, 0, -0.22], e: 1.4, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      headBox(1.2, 4.3, 6.8, s * 4.2, 3.85, -0.5, p.secondary, { t: PAT.runes }),
      // crackling electric-blue glowing eyes/visor
      headBox(2.8, 1.3, 0.9, s * 1.95, 4.55, 4.35, p.glow, { e: 1.4, t: PAT.crystal }),
      // twin lightning-forked crown prongs
      headBox(1.0, 3.4, 1.0, s * 3.55, 8.2, 2.4, p.trim, {
        r: [-0.22, 0, s * -0.45],
        t: PAT.plate,
      }),
      headBox(0.9, 3.2, 0.9, s * 4.9, 10.65, 1.45, p.glow, {
        r: [-0.15, 0, s * -0.2],
        e: 1.4,
        t: PAT.crystal,
      }),
      headBox(0.85, 2.6, 0.85, s * 4.7, 7.6, -1.6, p.trim, {
        r: [0.3, 0, s * -0.52],
        t: PAT.plate,
      }),
    );
  }
  return out;
}

function stormcallerChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // deep indigo storm-mantle + rune cuirass
    bodyBox(9.0, 8.4, 4.9, 0, 7.75, 0, p.main, { t: PAT.runes }),
    bodyBox(9.4, 2.4, 5.4, 0, 10.65, -0.1, p.secondary, { t: PAT.runes }),
    // glowing electric-blue arc-core + silver capacitor brackets
    bodyBox(2.6, 2.6, 0.95, 0, 8.25, 2.6, p.trim, { r: [0, 0, Math.PI / 4], t: PAT.plate }),
    bodyBox(1.8, 1.8, 1.15, 0, 8.25, 2.75, p.glow, { e: 1.3, t: PAT.crystal }),
  ];

  // floating angled storm-halo ring hovering behind the upper back (`e: 1.5`)
  const haloSegments = 8;
  const haloR = 5.4;
  const haloY = 12.0;
  const haloZ = -4.55;
  for (let i = 0; i < haloSegments; i++) {
    const a = (i / haloSegments) * Math.PI * 2;
    const hx = Math.cos(a) * haloR;
    const hy = haloY + Math.sin(a) * haloR;
    const isNode = i % 2 === 0;
    out.push(
      bodyBox(
        isNode ? 1.55 : 3.2,
        isNode ? 1.55 : 0.95,
        0.95,
        hx,
        hy,
        haloZ - Math.sin(a) * 0.6,
        isNode ? p.trim : p.glow,
        {
          r: [0.12, 0, a + Math.PI / 2],
          e: isNode ? 1.1 : 1.5,
          t: PAT.crystal,
        },
      ),
    );
  }

  for (const s of SIDES) {
    out.push(
      // twin curved lightning-coil pauldrons
      armBox(s, 4.9, 2.3, 4.9, s * 0.4, 0.8, 0, p.main, { t: PAT.runes }),
      armBox(s, 1.1, 3.2, 1.1, s * 2.15, 2.45, 0.7, p.trim, { r: [-0.22, 0, s * -0.42], t: PAT.plate }),
      armBox(s, 1.1, 3.2, 1.1, s * 2.15, 2.45, -0.7, p.trim, { r: [0.22, 0, s * -0.42], t: PAT.plate }),
      armBox(s, 1.0, 1.4, 2.6, s * 2.85, 3.65, 0, p.glow, { r: [0, 0, s * -0.25], e: 1.35, t: PAT.crystal }),
      // storm-channeler gauntlets with crackling coil rings
      foreBox(s, 4.2, 2.7, 4.2, 0, -2.55, 0, p.main, { t: PAT.runes }),
      foreBox(s, 4.55, 0.75, 4.55, 0, -1.75, 0, p.glow, { e: 1.3, t: PAT.crystal }),
      foreBox(s, 4.55, 0.75, 4.55, 0, -3.3, 0, p.trim, { t: PAT.plate }),
    );
  }
  return out;
}

function stormcallerLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(9.1, 1.8, 5.1, 0, 1.1, 0, p.secondary, { t: PAT.runes }),
    bodyBox(2.2, 1.6, 1.0, 0, 1.1, 2.55, p.glow, { e: 1.3, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      // storm-banded greaves
      legBox(s, 4.6, 4.9, 4.6, 0, -2.7, 0, p.main, { t: PAT.runes }),
      legBox(s, 4.85, 0.9, 4.85, 0, -5.3, 0, p.glow, { e: 1.25, t: PAT.crystal }),
      legBox(s, 4.55, 4.2, 4.55, 0, -8.15, 0, p.secondary, { t: PAT.runes }),
      legBox(s, 4.85, 2.7, 5.2, 0, -10.65, 0.3, p.main, { t: PAT.plate }),
      // electric ankle-spurs
      legBox(s, 1.0, 1.1, 2.8, s * 1.45, -10.4, -2.55, p.glow, {
        r: [-0.28, s * 0.16, 0],
        e: 1.35,
        t: PAT.crystal,
      }),
    );
  }
  return out;
}

// ---- 4. CRUCIBLE (Hero Solar Juggernaut Set) --------------------------------------------

function crucibleHelm(p: ArmorPalette): Part[] {
  const visorCol = 0xfff2b8;
  const out: Part[] = [
    // heavy enclosed obsidian-and-gold fortress greathelm
    headBox(9.4, 3.6, 9.4, 0, 7.15, 0, p.main, { t: PAT.plate }),
    headBox(9.2, 5.6, 1.5, 0, 3.2, -4.2, p.main, { t: PAT.ember }),
    headBox(9.2, 2.5, 2.2, 0, 1.35, 3.85, p.main, { t: PAT.plate }),
    // thick solar-gold crown rim & chin bar
    headBox(9.7, 1.1, 9.7, 0, 5.9, 0.05, p.trim, { t: PAT.plate }),
    headBox(9.5, 0.9, 2.4, 0, 0.45, 3.9, p.trim, { t: PAT.plate }),
    // blazing white-gold vertical T-visor (`e: 1.5`)
    headBox(7.8, 1.35, 0.95, 0, 4.6, 4.55, visorCol, { e: 1.5, t: PAT.crystal }),
    headBox(1.5, 4.2, 0.95, 0, 3.1, 4.6, visorCol, { e: 1.5, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      headBox(1.5, 5.6, 7.6, s * 4.35, 3.2, -0.3, p.main, { t: PAT.plate }),
      headBox(1.65, 1.2, 3.0, s * 4.45, 2.8, 2.8, p.trim, { t: PAT.plate }),
    );
  }
  // 5-ray solar crown crest fanning over the greathelm
  const rays: readonly number[] = [-0.68, -0.34, 0, 0.34, 0.68];
  for (let i = 0; i < rays.length; i++) {
    const a = rays[i];
    const h = i === 2 ? 4.2 : i === 1 || i === 3 ? 3.5 : 2.8;
    out.push(
      headBox(1.05, h, 1.2, Math.sin(a) * 3.8, 8.9 + Math.cos(a) * 1.4, 2.35, i === 2 ? visorCol : p.trim, {
        r: [-0.15, 0, -a],
        e: i === 2 ? 1.4 : 0.85,
        t: PAT.plate,
      }),
    );
  }
  return out;
}

function crucibleChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // massive layered obsidian-and-gold fortress chestplate
    bodyBox(9.5, 8.8, 5.4, 0, 7.7, 0, p.main, { t: PAT.ember }),
    bodyBox(8.2, 6.2, 1.2, 0, 8.1, 2.6, p.secondary, { t: PAT.plate }),
    // heavy solar-gold fortress gorget & rib trim
    bodyBox(9.9, 1.6, 5.8, 0, 11.45, 0, p.trim, { t: PAT.plate }),
    bodyBox(9.7, 1.1, 5.6, 0, 4.0, 0, p.trim, { t: PAT.plate }),
    // molten glowing furnace core (`e: 1.6`) with obsidian grate bars
    bodyBox(3.4, 3.2, 1.1, 0, 8.3, 2.95, p.glow, { e: 1.6, t: PAT.ember }),
    bodyBox(1.6, 1.8, 1.18, 0, 8.3, 3.02, 0xfff0b0, { e: 1.6, t: PAT.crystal }),
    bodyBox(3.8, 0.55, 1.25, 0, 9.3, 3.05, p.shadow, { t: PAT.plate }),
    bodyBox(3.8, 0.55, 1.25, 0, 7.3, 3.05, p.shadow, { t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      // huge twin spiked fortress pauldrons
      armBox(s, 5.7, 3.1, 5.5, s * 0.65, 1.0, 0, p.main, { t: PAT.plate }),
      armBox(s, 6.0, 1.0, 5.8, s * 0.7, 2.35, 0, p.trim, { t: PAT.plate }),
      armBox(s, 4.6, 1.0, 1.1, s * 0.6, 0.85, 2.55, p.glow, { e: 1.35, t: PAT.ember }),
      // twin golden war-spikes per pauldron
      armBox(s, 1.25, 3.4, 1.25, s * 1.9, 3.7, 0.95, p.trim, { r: [-0.22, 0, s * -0.35], t: PAT.plate }),
      armBox(s, 1.25, 3.4, 1.25, s * 1.9, 3.7, -0.95, p.trim, { r: [0.22, 0, s * -0.35], t: PAT.plate }),
      // heavy furnace gauntlets
      foreBox(s, 4.6, 3.1, 4.6, 0, -2.6, 0, p.main, { t: PAT.plate }),
      foreBox(s, 4.9, 1.0, 4.9, 0, -1.25, 0, p.trim, { t: PAT.plate }),
      foreBox(s, 4.2, 1.6, 4.3, 0, -4.55, 0.2, p.main, { t: PAT.plate }),
      foreBox(s, 3.0, 0.95, 1.1, 0, -4.8, 2.1, p.glow, { e: 1.4, t: PAT.ember }),
    );
  }
  return out;
}

function crucibleLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // heavy juggernaut war-belt + armored front tasset
    bodyBox(9.6, 2.0, 5.5, 0, 1.15, 0, p.trim, { t: PAT.plate }),
    bodyBox(3.4, 3.0, 1.2, 0, -0.5, 2.6, p.main, { t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(
      bodyBox(1.3, 3.6, 5.0, s * 4.85, -0.5, 0, p.main, { r: [0, 0, s * -0.14], t: PAT.plate }),
      // heavy fortress thigh-cuisses
      legBox(s, 4.9, 5.0, 4.9, 0, -2.7, 0, p.main, { t: PAT.plate }),
      // glowing magma knee-plates (`e: 1.45`)
      legBox(s, 3.5, 2.4, 1.35, 0, -5.55, 2.35, p.trim, { t: PAT.plate }),
      legBox(s, 2.2, 1.5, 1.45, 0, -5.55, 2.45, p.glow, { e: 1.45, t: PAT.ember }),
      // heavy armored sabatons
      legBox(s, 4.85, 4.3, 4.85, 0, -8.2, 0, p.secondary, { t: PAT.plate }),
      legBox(s, 5.2, 3.0, 5.7, 0, -10.65, 0.45, p.main, { t: PAT.plate }),
      legBox(s, 5.3, 0.9, 5.8, 0, -9.4, 0.45, p.trim, { t: PAT.plate }),
    );
  }
  return out;
}

// ---- 5. UPGRADED TIERED ARCHETYPES (melee, ranged, magic, summon, hide) -----------------

function meleeHelm(p: ArmorPalette): Part[] {
  const highTier = p.tier >= 5;
  const out: Part[] = [
    // knight greathelm dome + brow ridge + nape + central crest fin
    headBox(9.1, 3.5, 9.1, 0, 7.05, 0, p.main, { t: PAT.plate }),
    headBox(9.0, 4.6, 1.3, 0, 3.5, -4.15, p.main, { t: PAT.plate }),
    headBox(9.4, 1.0, 9.4, 0, 5.6, 0.1, p.trim, { t: PAT.plate }),
    headBox(1.2, 2.2, 7.0, 0, 9.0, -0.2, p.trim, { t: PAT.plate }),
    // visor slit (glowing on high tiers >= 5) + nasal guard
    headBox(7.4, 1.25, 0.85, 0, 4.45, 4.35, highTier ? p.glow : p.shadow, {
      e: highTier ? 1.15 : 0,
      t: highTier ? PAT.crystal : PAT.plate,
    }),
    headBox(1.3, 3.2, 1.0, 0, 3.6, 4.5, p.trim, { t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(headBox(1.3, 4.4, 7.4, s * 4.2, 3.65, -0.35, p.main, { t: PAT.plate }));
  }
  return out;
}

function meleeChest(p: ArmorPalette): Part[] {
  const highTier = p.tier >= 5;
  const out: Part[] = [
    bodyBox(9.0, 8.2, 5.0, 0, 7.8, 0, p.main, { t: PAT.plate }),
    bodyBox(9.3, 1.2, 5.3, 0, 11.2, 0, p.trim, { t: PAT.plate }),
    bodyBox(7.2, 1.0, 5.2, 0, 4.2, 0, p.trim, { t: PAT.plate }),
    bodyBox(2.4, 2.4, 0.95, 0, 8.3, 2.65, highTier ? p.glow : p.trim, {
      r: [0, 0, Math.PI / 4],
      e: highTier ? 1.05 : 0,
      t: highTier ? PAT.crystal : PAT.plate,
    }),
  ];
  for (const s of SIDES) {
    out.push(
      // broad knight pauldrons
      armBox(s, 5.0, 2.4, 5.0, s * 0.4, 0.8, 0, p.main, { t: PAT.plate }),
      armBox(s, 5.3, 0.85, 5.3, s * 0.45, 1.75, 0, p.trim, { t: PAT.plate }),
      // armored forearm cuffs
      foreBox(s, 4.25, 2.6, 4.25, 0, -2.55, 0, p.main, { t: PAT.plate }),
      foreBox(s, 4.5, 0.75, 4.5, 0, -1.5, 0, highTier ? p.glow : p.trim, {
        e: highTier ? 0.9 : 0,
        t: PAT.plate,
      }),
    );
  }
  return out;
}

function meleeLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [bodyBox(9.1, 1.7, 5.1, 0, 1.05, 0, p.trim, { t: PAT.plate })];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.65, 5.0, 4.65, 0, -2.75, 0, p.main, { t: PAT.plate }),
      legBox(s, 3.1, 2.1, 1.15, 0, -5.55, 2.25, p.trim, { t: PAT.plate }),
      legBox(s, 4.6, 4.2, 4.6, 0, -8.2, 0, p.main, { t: PAT.plate }),
      legBox(s, 4.85, 2.7, 5.2, 0, -10.65, 0.3, p.trim, { t: PAT.plate }),
    );
  }
  return out;
}

function rangedHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // hooded scout cowl with overhanging peaked brim & draped back hood
    headBox(9.1, 3.1, 9.6, 0, 7.15, 0.15, p.main, { t: PAT.streaks }),
    headBox(9.4, 1.1, 2.4, 0, 6.2, 4.2, p.trim, { r: [0.22, 0, 0], t: PAT.streaks }),
    headBox(8.6, 5.2, 2.0, 0, 4.0, -4.35, p.main, { r: [0.1, 0, 0], t: PAT.streaks }),
    headBox(8.8, 1.8, 2.0, 0, 1.2, 3.65, p.secondary, { t: PAT.streaks }),
    // glowing tactical rangefinder monocle over right eye (-x) + strap
    headBox(2.4, 1.8, 1.05, -2.0, 4.6, 4.45, p.glow, { e: 1.1, t: PAT.crystal }),
    headBox(2.7, 2.1, 0.75, -2.0, 4.6, 4.25, p.trim, { t: PAT.plate }),
    headBox(1.0, 1.0, 4.2, -4.35, 4.6, 2.2, p.trim, { t: PAT.plate }),
  ];
  for (const s of SIDES) {
    out.push(headBox(1.15, 4.8, 7.8, s * 4.25, 3.9, -0.35, p.main, { t: PAT.streaks }));
  }
  return out;
}

function rangedChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // scout jerkin + diagonal chest bandolier + pouches
    bodyBox(8.7, 8.0, 4.7, 0, 7.7, 0, p.main, { t: PAT.streaks }),
    bodyBox(1.6, 9.2, 5.1, 0, 7.6, 0.1, p.trim, { r: [0, 0, -0.58], t: PAT.plate }),
    bodyBox(1.4, 1.8, 1.0, -1.6, 6.4, 2.55, p.secondary, { t: PAT.streaks }),
    bodyBox(1.4, 1.8, 1.0, 1.4, 9.2, 2.55, p.secondary, { t: PAT.streaks }),
    // asymmetric archer pauldron: heavy layered bow-arm guard (+1), sleek draw-arm strap (-1)
    armBox(1, 5.0, 2.4, 5.0, 0.5, 0.85, 0, p.main, { t: PAT.plate }),
    armBox(1, 5.2, 0.9, 5.2, 0.55, 1.8, 0, p.trim, { r: [0, 0, -0.18], t: PAT.plate }),
    armBox(-1, 4.2, 1.3, 4.3, -0.15, 0.5, 0, p.trim, { t: PAT.streaks }),
  ];
  for (const s of SIDES) {
    out.push(
      foreBox(s, 4.15, 2.5, 4.15, 0, -2.6, 0, p.secondary, { t: PAT.streaks }),
      foreBox(s, 4.35, 0.7, 4.35, 0, -2.6, 0, p.trim, { t: PAT.plate }),
    );
  }
  return out;
}

function rangedLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.9, 1.6, 4.9, 0, 1.1, 0, p.trim, { t: PAT.streaks }),
    bodyBox(1.6, 2.4, 2.6, 4.5, 0.6, -0.3, p.secondary, { t: PAT.streaks }),
  ];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.5, 5.2, 4.5, 0, -2.8, 0, p.main, { t: PAT.streaks }),
      // laced scout boots
      legBox(s, 4.7, 4.6, 4.85, 0, -9.15, 0.15, p.secondary, { t: PAT.streaks }),
      legBox(s, 4.85, 0.8, 5.0, 0, -7.2, 0.15, p.trim, { t: PAT.plate }),
      legBox(s, 2.0, 2.6, 0.75, 0, -9.0, 2.4, p.trim, { t: PAT.bands }),
    );
  }
  return out;
}

function magicHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // pointed arcane circlet wrapping the brow
    headBox(9.1, 1.2, 9.1, 0, 6.2, 0, p.main, { t: PAT.runes }),
    headBox(9.3, 0.65, 9.3, 0, 6.85, 0, p.trim, { t: PAT.plate }),
    // pointed arcane brow crest + floating glowing brow crystal (`e: 1.3`)
    headBox(1.8, 3.0, 1.1, 0, 8.2, 4.1, p.trim, { r: [-0.14, 0, 0], t: PAT.runes }),
    headBox(1.55, 1.55, 1.55, 0, 7.6, 5.15, p.glow, {
      r: [0.35, 0.4, Math.PI / 4],
      e: 1.3,
      t: PAT.crystal,
    }),
  ];
  for (const s of SIDES) {
    out.push(
      headBox(1.0, 3.4, 1.2, s * 4.45, 7.65, 1.8, p.main, { r: [-0.24, 0, s * -0.32], t: PAT.runes }),
      headBox(0.85, 2.2, 0.9, s * 4.65, 7.1, -1.8, p.trim, { r: [0.22, 0, s * -0.25], t: PAT.plate }),
    );
  }
  return out;
}

function magicChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // arcane robe torso + rune trim + glowing chest focus
    bodyBox(8.8, 8.4, 4.8, 0, 7.7, 0, p.main, { t: PAT.runes }),
    bodyBox(9.4, 2.0, 5.4, 0, 10.95, 0, p.secondary, { t: PAT.runes }),
    bodyBox(2.2, 2.2, 1.0, 0, 8.3, 2.65, p.glow, {
      r: [0, 0, Math.PI / 4],
      e: 1.2,
      t: PAT.crystal,
    }),
    bodyBox(2.0, 7.8, 0.75, 0, 7.4, 2.35, p.trim, { t: PAT.runes }),
  ];
  for (const s of SIDES) {
    out.push(
      // draped mantle shoulders
      armBox(s, 5.1, 2.2, 5.1, s * 0.45, 0.7, 0, p.main, { r: [0, 0, s * -0.14], t: PAT.runes }),
      armBox(s, 5.3, 0.75, 5.3, s * 0.5, 1.6, 0, p.trim, { t: PAT.plate }),
      // glowing rune cuffs on forearms
      foreBox(s, 4.3, 2.5, 4.3, 0, -2.55, 0, p.main, { t: PAT.runes }),
      foreBox(s, 4.5, 0.75, 4.5, 0, -2.55, 0, p.glow, { e: 1.05, t: PAT.crystal }),
    );
  }
  return out;
}

function magicLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(9.0, 1.8, 5.0, 0, 1.1, 0, p.trim, { t: PAT.runes }),
    bodyBox(3.0, 4.6, 0.85, 0, -1.2, 2.45, p.main, { r: [-0.08, 0, 0], t: PAT.runes }),
  ];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.65, 6.8, 4.65, 0, -3.6, 0, p.main, { t: PAT.runes }),
      legBox(s, 4.8, 0.85, 4.8, 0, -6.7, 0, p.trim, { t: PAT.plate }),
      legBox(s, 4.7, 2.8, 5.1, 0, -10.65, 0.25, p.secondary, { t: PAT.runes }),
    );
  }
  return out;
}

function summonHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // horned ritual mask / crown covering brow & face
    headBox(9.0, 3.0, 9.0, 0, 7.05, 0, p.main, { t: PAT.chitin }),
    headBox(8.6, 4.4, 1.15, 0, 4.15, 4.15, p.secondary, { t: PAT.runes }),
    // glowing spirit third-eye (`e: 1.3`)
    headBox(1.8, 1.8, 1.05, 0, 5.2, 4.65, p.glow, {
      r: [0, 0, Math.PI / 4],
      e: 1.3,
      t: PAT.crystal,
    }),
  ];
  for (const s of SIDES) {
    out.push(
      headBox(1.15, 3.8, 6.2, s * 4.2, 4.4, -0.5, p.main, { t: PAT.chitin }),
      // twin curved ritual totem horns
      headBox(1.3, 3.2, 1.3, s * 3.4, 8.2, 2.1, p.trim, { r: [-0.25, 0, s * -0.42], t: PAT.chitin }),
      headBox(1.0, 2.8, 1.0, s * 4.7, 10.6, 1.2, p.main, { r: [-0.15, 0, s * -0.22], t: PAT.chitin }),
    );
  }
  return out;
}

function summonChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(8.8, 8.0, 4.8, 0, 7.75, 0, p.main, { t: PAT.chitin }),
    bodyBox(6.8, 1.4, 5.1, 0, 10.6, 0, p.trim, { t: PAT.runes }),
    bodyBox(2.0, 2.6, 1.0, 0, 8.1, 2.65, p.glow, { e: 1.15, t: PAT.crystal }),
  ];
  for (const s of SIDES) {
    out.push(
      // flared totem shoulder guards with rising carved prongs
      armBox(s, 4.9, 2.2, 4.9, s * 0.45, 0.8, 0, p.main, { t: PAT.chitin }),
      armBox(s, 1.1, 3.6, 1.4, s * 2.35, 2.3, 0, p.trim, { r: [0, 0, s * -0.45], t: PAT.runes }),
      // ritual wrist wraps
      foreBox(s, 4.2, 2.5, 4.2, 0, -2.6, 0, p.secondary, { t: PAT.bands }),
      foreBox(s, 4.4, 0.75, 4.4, 0, -2.6, 0, p.glow, { e: 0.95, t: PAT.crystal }),
    );
  }
  return out;
}

function summonLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [
    bodyBox(9.0, 1.7, 5.0, 0, 1.1, 0, p.trim, { t: PAT.runes }),
    // hanging waist talismans
    bodyBox(1.5, 3.6, 0.8, 0, -1.0, 2.6, p.glow, { e: 1.0, t: PAT.runes }),
    bodyBox(1.4, 3.2, 0.8, -3.2, -0.8, 2.45, p.trim, { r: [0, 0, 0.14], t: PAT.runes }),
    bodyBox(1.4, 3.2, 0.8, 3.2, -0.8, 2.45, p.trim, { r: [0, 0, -0.14], t: PAT.runes }),
  ];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.55, 6.2, 4.55, 0, -3.4, 0, p.main, { t: PAT.bands }),
      legBox(s, 4.75, 2.9, 5.1, 0, -10.6, 0.25, p.secondary, { t: PAT.chitin }),
    );
  }
  return out;
}

function hideHelm(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // clean rugged leather cap + stitched brow brim + ear flaps
    headBox(8.9, 3.0, 8.9, 0, 7.1, 0, p.main, { t: PAT.blotches }),
    headBox(9.1, 0.8, 9.1, 0, 5.55, 0.1, p.trim, { t: PAT.streaks }),
    headBox(8.8, 3.6, 1.2, 0, 4.1, -4.1, p.main, { t: PAT.blotches }),
  ];
  for (const s of SIDES) {
    out.push(headBox(1.05, 3.2, 4.2, s * 4.15, 4.4, -0.8, p.main, { t: PAT.blotches }));
  }
  return out;
}

function hideChest(p: ArmorPalette): Part[] {
  const out: Part[] = [
    // stitched leather vest + central lacing strip
    bodyBox(8.7, 7.8, 4.7, 0, 7.75, 0, p.main, { t: PAT.blotches }),
    bodyBox(1.4, 7.4, 0.75, 0, 7.75, 2.3, p.trim, { t: PAT.bands }),
  ];
  for (const s of SIDES) {
    out.push(
      armBox(s, 4.4, 1.8, 4.4, s * 0.2, 0.6, 0, p.trim, { t: PAT.blotches }),
      foreBox(s, 4.1, 1.9, 4.1, 0, -2.65, 0, p.trim, { t: PAT.streaks }),
    );
  }
  return out;
}

function hideLegs(p: ArmorPalette): Part[] {
  const out: Part[] = [bodyBox(8.8, 1.5, 4.8, 0, 0.9, 0, p.trim, { t: PAT.streaks })];
  for (const s of SIDES) {
    out.push(
      legBox(s, 4.5, 6.2, 4.5, 0, -3.3, 0, p.main, { t: PAT.blotches }),
      legBox(s, 4.65, 2.8, 5.0, 0, -10.65, 0.2, p.trim, { t: PAT.streaks }),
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
