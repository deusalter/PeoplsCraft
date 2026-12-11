import { B, PAT, type Part, type PartX, dark, mixCol, ring, sym } from './shared';

// Vanahar (b_colossus): Mossback Colossus — ancient cyclopean forest titan of overlapping beveled
// temple megaliths, dark recessed basalt fissures, gnarled oak root-sinews, a faceted faceless
// dolmen monolith head (zero eyes/glow), terraced left menhir-pauldron, towering right oak-citadel
// crowned with a curving multi-tiered living oak, deeply recessed dark-framed Heartroot chest
// furnace, and Phase 2 writhing root tentacles + surgical emerald fissures.
// Stands cleanly on y = 0, faces +Z, ~5.8-block main monolith height (oak canopy rising above).

// ---- High-Contrast Ancient Megalith, Basalt, Oak & Woodland Moss Palette ----
const BASALT_DEEP = 0x1a1e18;
const BASALT = 0x2c3029;
const ST4 = dark(0x4f4f47, 0.72);
const ST3 = 0x4f5048;
const ST2 = 0x696a61;
const ST1 = 0x838378;
const ST0 = 0x9c9b8f;
const ST_HI = 0xb4b3a5;
const ST_MOSS = mixCol(ST2, 0x3b6e27, 0.42);

const MOSS_DEEP = 0x1d3e16;
const MOSS2 = 0x2f5e21;
const MOSS = 0x48842d;
const MOSS3 = 0x67a63e;
const MOSS_TIP = 0x8bc24d;
const LICHEN = 0x85996b;
const LICHEN_HI = 0xa2b386;

const WOOD_DARK = 0x2f1f11;
const WOOD2 = 0x49311c;
const WOOD = 0x664627;
const WOOD_HI = 0x825d38;

const CAVITY = 0x0a1008;
const CORE_DEEP = 0x2ab838;
const CORE2 = 0x4de043;
const CORE = 0x88ff64;
const SPORE = 0xb2ff84;

/** Orient a box of thickness `w` x `d` so its Y-axis spans local segment A -> B (exact under `sym`). */
const seg = (
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  w: number, d: number, c: number,
  x?: PartX,
  p: [number, number, number] = [0, 0, 0],
): Part => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  const rx = Math.atan2(dz, dy);
  const rz = -Math.asin(Math.max(-1, Math.min(1, dx / len)));
  return {
    s: [w, +len.toFixed(3), d],
    p,
    o: [+((ax + bx) * 0.5).toFixed(3), +((ay + by) * 0.5).toFixed(3), +((az + bz) * 0.5).toFixed(3)],
    r: [+rx.toFixed(3), 0, +rz.toFixed(3)],
    c,
    ...x,
  };
};

export const colossus: Part[] = [
  // ---- 1. Grounded Cyclopean Pelvis, Recessed Basalt Fissures & Braided Root-Girdle (17 parts) ----
  B(2.44, 0.78, 1.72, 0, 2.02, -0.04, BASALT, { t: PAT.masonry }),
  B(2.16, 0.52, 1.54, 0, 1.76, -0.02, ST3, { t: PAT.masonry }),
  // Beveled front temple-apron keystone & rear sacral megalith
  B(1.36, 0.88, 0.42, 0, 1.94, 0.86, ST2, { r: [0.14, 0, 0], t: PAT.plate }),
  B(0.84, 0.72, 0.24, 0, 1.88, 1.04, ST1, { r: [0.18, 0, 0], t: PAT.runes }),
  B(1.96, 0.82, 0.52, 0, 2.04, -0.92, ST3, { r: [-0.18, 0, 0], t: PAT.masonry }),
  // Heavy braided oak root-girdle binding pelvis to lower torso
  B(2.74, 0.24, 1.98, 0, 2.40, 0, WOOD2, { t: PAT.streaks }),
  B(0.74, 0.42, 0.34, 0, 2.38, 1.02, WOOD, { r: [0.12, 0, 0.10], t: PAT.streaks }),
  ...sym([
    // Angled flared hip fauld-stones (beveled, never axis-aligned boxes)
    B(0.48, 0.76, 1.38, -1.36, 2.12, 0.02, ST2, { r: [0.06, 0.10, 0.24], t: PAT.plate }),
    B(0.32, 0.58, 0.94, -1.52, 2.02, 0.14, ST0, { r: [0.08, 0.18, 0.32], t: PAT.plate }),
    // Diagonal gnarled root-sinew cords strapping the hip-plate to the waist
    seg(-1.38, 2.42, 0.52, -0.58, 1.72, 0.96, 0.20, 0.20, WOOD, { t: PAT.streaks }),
    seg(-1.32, 2.44, -0.44, -0.78, 1.76, -0.96, 0.20, 0.20, WOOD_DARK, { t: PAT.streaks }),
    // Hanging mossy loin-vines swaying with stride
    B(0.38, 0.68, 0.16, -0.76, 2.18, 1.02, MOSS2, { o: [0, -0.32, 0], t: PAT.blotches, a: 'sway', k: 0.35 }),
  ], 1.9),

  // ---- 2. Articulated Megalithic Legs: hip -> knee -> ankle, planted cleanly at y = 0 (38 parts) ----
  ...sym([
    // Thigh (hip, legA): tapered dark basalt core + angled cyclopean thigh armor + oak root sinews
    B(1.06, 1.16, 1.18, -1.04, 1.92, 0, BASALT, { o: [0, -0.46, 0], t: PAT.masonry, a: 'legA', n: 'hip' }),
    B(0.92, 1.08, 0.44, 0, 0, 0, ST2, { o: [-0.04, -0.44, 0.50], r: [-0.12, -0.10, 0.06], t: PAT.plate, par: 'hip' }),
    B(0.42, 1.04, 1.04, 0, 0, 0, ST1, { o: [-0.56, -0.42, 0.04], r: [0.04, 0.12, 0.18], t: PAT.plate, par: 'hip' }),
    B(0.32, 0.72, 0.64, 0, 0, 0, ST_MOSS, { o: [0.46, -0.46, 0.02], r: [0, -0.10, -0.14], t: PAT.masonry, par: 'hip' }),
    seg(-0.56, -0.06, 0.46, 0.38, -0.84, 0.58, 0.22, 0.22, WOOD, { t: PAT.streaks, par: 'hip' }),

    // Knee & Flared Greave (knee, shinA): sculpted dolmen knee-cop, beveled shin plates & root calves
    B(1.12, 0.94, 1.20, 0, -0.94, 0, ST2, { o: [0, -0.34, 0.04], t: PAT.masonry, a: 'shinA', par: 'hip', n: 'knee' }),
    B(0.96, 0.56, 0.48, 0, 0, 0, ST0, { o: [-0.04, 0.04, 0.66], r: [-0.24, 0, 0.04], t: PAT.plate, par: 'knee' }),
    B(0.68, 0.26, 0.36, 0, 0, 0, ST_HI, { o: [-0.04, 0.22, 0.74], r: [-0.36, 0, 0.04], t: PAT.plate, par: 'knee' }),
    B(0.86, 0.20, 0.44, 0, 0, 0, MOSS3, { o: [-0.04, 0.34, 0.62], r: [-0.14, 0, 0], t: PAT.blotches, par: 'knee' }),
    B(0.42, 0.86, 0.96, 0, 0, 0, ST1, { o: [-0.62, -0.36, 0.08], r: [0.06, 0.14, -0.18], t: PAT.plate, par: 'knee' }),
    seg(-0.46, -0.04, -0.52, 0.28, -0.74, -0.66, 0.26, 0.24, WOOD2, { t: PAT.streaks, par: 'knee' }),
    seg(0.34, -0.08, -0.58, -0.36, -0.76, -0.56, 0.22, 0.22, WOOD, { t: PAT.streaks, par: 'knee' }),

    // Articulated Boulder-Foot (ankle, footA): grounded cleanly at y = 0 with 3 splayed boulder-toes
    B(1.42, 0.40, 1.76, 0, -0.74, 0.04, ST3, { o: [0, -0.04, 0.20], t: PAT.masonry, a: 'footA', par: 'knee', n: 'ankle' }),
    B(0.46, 0.30, 0.62, 0, 0, 0, ST1, { o: [-0.52, -0.09, 1.06], r: [0.10, 0.24, -0.06], t: PAT.plate, par: 'ankle' }),
    B(0.48, 0.32, 0.68, 0, 0, 0, ST0, { o: [-0.02, -0.08, 1.18], r: [0.08, 0.02, 0], t: PAT.plate, par: 'ankle' }),
    B(0.44, 0.30, 0.58, 0, 0, 0, ST2, { o: [0.48, -0.09, 1.02], r: [0.10, -0.22, 0.06], t: PAT.plate, par: 'ankle' }),
    B(0.96, 0.34, 0.56, 0, 0, 0, ST4, { o: [0, -0.07, -0.76], r: [-0.14, 0, 0], t: PAT.masonry, par: 'ankle' }),
    B(1.18, 0.22, 0.72, 0, 0, 0, MOSS, { o: [-0.06, 0.22, 0.66], r: [0.12, 0, -0.06], t: PAT.blotches, par: 'ankle' }),
    seg(-0.52, 0.16, 0.24, 0.36, 0.04, 0.96, 0.18, 0.18, WOOD_DARK, { t: PAT.streaks, par: 'ankle' }),
  ]),

  // ---- 3. V-Tapered Hunched Cyclopean Torso, Overlapping Megaliths & Moss Mantle (39 parts) ----
  // Dark basalt inner structural monolith (torso joint at y = 2.40)
  B(3.04, 1.88, 2.02, 0, 2.4, 0, BASALT, { o: [0, 1.72, 0.06], r: [0.16, 0, 0], t: PAT.masonry, a: 'body', n: 'torso' }),
  // Tapered waist-rib bridge creating a strong heroic V-taper from waist to shoulders
  B(2.18, 1.04, 1.56, 0, 0, 0, ST3, { o: [0, 0.50, 0], t: PAT.masonry, par: 'torso' }),
  // Upper collar lintel & lower abdominal keystone framing the recessed chest cavity
  B(2.26, 0.44, 0.68, 0, 0, 0, ST0, { o: [0, 2.58, 0.96], r: [0.22, 0, 0], t: PAT.plate, par: 'torso' }),
  B(1.56, 0.24, 0.46, 0, 0, 0, ST_HI, { o: [0, 2.74, 1.14], r: [0.28, 0, 0], t: PAT.runes, par: 'torso' }),
  B(1.76, 0.38, 0.56, 0, 0, 0, ST2, { o: [0, 0.92, 0.96], r: [-0.14, 0, 0], t: PAT.plate, par: 'torso' }),
  // Overlapping angled cyclopean pectoral slabs, rib bevels, carved flank runes & root-cables
  ...sym([
    B(1.14, 1.46, 0.58, 0, 0, 0, ST1, { o: [-1.18, 1.78, 1.02], r: [0.16, 0.24, 0.14], t: PAT.plate, par: 'torso' }),
    B(0.84, 0.68, 0.36, 0, 0, 0, ST0, { o: [-1.26, 2.24, 1.24], r: [0.24, 0.28, 0.20], t: PAT.plate, par: 'torso' }),
    B(0.62, 1.48, 1.62, 0, 0, 0, ST_MOSS, { o: [-1.76, 1.66, -0.04], r: [0.08, 0.10, -0.22], t: PAT.masonry, par: 'torso' }),
    B(0.24, 0.88, 0.64, 0, 0, 0, ST2, { o: [-1.96, 1.44, 0.28], r: [0.10, 0.14, -0.26], t: PAT.runes, par: 'torso' }),
    seg(-1.04, 0.22, 0.78, -0.58, 1.18, 1.06, 0.24, 0.24, WOOD2, { t: PAT.streaks, par: 'torso' }),
    seg(-1.58, 1.12, -0.78, -0.34, 2.52, -1.42, 0.26, 0.26, WOOD, { t: PAT.streaks, par: 'torso' }),
  ]),
  // Hunched megalithic dorsal ridge & stacked cliff-slabs on the back
  B(2.74, 1.56, 1.12, 0, 0, 0, ST2, { o: [0, 2.22, -0.92], r: [0.34, 0, 0], t: PAT.masonry, par: 'torso' }),
  B(1.94, 0.94, 0.66, 0, 0, 0, ST1, { o: [0, 2.84, -1.16], r: [0.46, 0, 0], t: PAT.plate, par: 'torso' }),
  B(2.26, 1.02, 0.74, 0, 0, 0, ST3, { o: [0, 0.96, -0.90], r: [-0.14, 0, 0], t: PAT.masonry, par: 'torso' }),
  B(0.54, 2.24, 0.36, 0, 0, 0, WOOD_DARK, { o: [0, 1.66, -1.46], r: [0.18, 0, 0], t: PAT.streaks, par: 'torso' }),

  // Tiered woodland moss hill-mantle & swaying vine curtains
  B(3.96, 0.44, 2.64, 0, 0, 0, MOSS, { o: [0.08, 2.90, -0.10], r: [0.10, 0, 0.04], t: PAT.blotches, par: 'torso' }),
  B(3.10, 0.44, 2.10, 0, 0, 0, MOSS3, { o: [0.14, 3.26, -0.34], r: [0.14, 0, 0.06], t: PAT.blotches, par: 'torso' }),
  B(1.98, 0.32, 1.38, 0, 0, 0, MOSS_TIP, { o: [0.26, 3.56, -0.54], r: [0.10, 0, 0.08], t: PAT.blotches, par: 'torso' }),
  B(2.86, 1.68, 0.24, 0, 0, 0, MOSS2, { o: [0, 1.84, -1.56], r: [0.12, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(2.34, 0.78, 0.16, 0, 1.04, -1.62, MOSS_DEEP, { o: [0, -0.36, 0], t: PAT.streaks, a: 'sway', k: 0.3, ap: 1.1, par: 'torso' }),
  B(0.32, 0.94, 0.14, -1.46, 2.68, 1.34, MOSS2, { o: [0, -0.45, 0], t: PAT.streaks, a: 'sway', k: 0.45, par: 'torso' }),
  B(0.28, 0.72, 0.14, 1.40, 2.74, 1.36, MOSS, { o: [0, -0.34, 0], t: PAT.streaks, a: 'sway', k: 0.45, ap: 2.1, par: 'torso' }),
  B(0.26, 0.88, 0.20, -2.02, 2.56, 0.56, MOSS_DEEP, { o: [0, -0.42, 0], t: PAT.streaks, a: 'sway', k: 0.5, ap: 0.8, par: 'torso' }),
  B(0.28, 1.06, 0.20, 2.14, 2.66, 0.48, MOSS2, { o: [0, -0.52, 0], t: PAT.streaks, a: 'sway', k: 0.5, ap: 3.4, par: 'torso' }),

  // Left-back splintered ancient oak snag & leaning rune-carved standing-stone menhir
  B(0.52, 0.92, 0.52, 0, 0, 0, WOOD2, { o: [-1.26, 3.68, -0.64], r: [-0.10, 0.28, 0.16], t: PAT.streaks, par: 'torso' }),
  seg(-1.26, 3.84, -0.62, -1.58, 4.42, -0.44, 0.22, 0.22, WOOD_HI, { t: PAT.streaks, par: 'torso' }),
  B(0.62, 1.62, 0.46, 0, 0, 0, ST3, { o: [-0.34, 3.86, -1.04], r: [-0.34, 0.16, 0.22], t: PAT.runes, par: 'torso' }),
  B(0.46, 0.42, 0.34, 0, 0, 0, ST1, { o: [-0.46, 4.54, -1.24], r: [-0.34, 0.16, 0.22], t: PAT.plate, par: 'torso' }),
  B(0.56, 0.22, 0.42, 0, 0, 0, LICHEN_HI, { o: [-0.50, 4.74, -1.32], r: [-0.34, 0.16, 0.22], t: PAT.blotches, par: 'torso' }),

  // ---- 4. Deeply Recessed Dark-Framed Heartroot Chest Furnace (chest, breath, e <= 0.95, 19 parts) ----
  B(1.42, 1.34, 0.28, 0, 1.68, 1.14, CAVITY, { a: 'breath', par: 'torso', n: 'chest' }),
  B(1.08, 1.02, 0.16, 0, 0, 0, BASALT_DEEP, { o: [0, 0, 0.08], t: PAT.masonry, par: 'chest' }),
  // Dark beveled stone furnace-mouth framing the glowing emerald core
  B(1.52, 0.20, 0.30, 0, 0, 0, BASALT, { o: [0, 0.66, 0.18], r: [0.22, 0, 0], t: PAT.plate, par: 'chest' }),
  B(1.44, 0.20, 0.28, 0, 0, 0, BASALT, { o: [0, -0.64, 0.16], r: [-0.20, 0, 0], t: PAT.plate, par: 'chest' }),
  // Surgical clamped emerald Heartroot furnace core (e <= 0.95)
  B(0.84, 0.72, 0.22, 0, 0, 0.12, CORE_DEEP, { e: 0.68, t: PAT.veins, a: 'pulse', ap: 0.6, par: 'chest' }),
  B(0.58, 0.50, 0.28, 0, 0, 0.18, CORE2, { e: 0.84, t: PAT.crystal, a: 'pulse', par: 'chest' }),
  B(0.34, 0.34, 0.24, 0, 0.04, 0.24, CORE, { r: [0, 0, 0.785], e: 0.95, t: PAT.crystal, a: 'pulse', ap: 1.2, par: 'chest' }),
  B(0.20, 0.20, 0.20, 0, 0.12, 0.28, SPORE, { r: [0, 0, 0.785], e: 0.92, t: PAT.crystal, a: 'pulse', ap: 2.1, par: 'chest' }),
  // Heavy gnarled ironwood root-cage gripping over the Heartroot furnace
  B(1.58, 0.18, 0.24, 0, 0, 0, WOOD, { o: [0, 0.46, 0.26], r: [0.06, 0, 0.05], t: PAT.streaks, par: 'chest' }),
  B(1.54, 0.18, 0.24, 0, 0, 0, WOOD, { o: [0, -0.46, 0.24], r: [-0.06, 0, -0.05], t: PAT.streaks, par: 'chest' }),
  ...sym([
    B(0.24, 1.24, 0.28, 0, 0, 0, BASALT, { o: [-0.72, 0, 0.18], r: [0, 0.26, 0.08], t: PAT.plate, par: 'chest' }),
    seg(-0.56, 0.56, 0.28, -0.34, -0.56, 0.34, 0.16, 0.16, WOOD2, { t: PAT.streaks, par: 'chest' }),
    seg(-0.34, 0.52, 0.34, 0.04, -0.52, 0.38, 0.12, 0.14, WOOD_DARK, { t: PAT.streaks, par: 'chest' }),
    seg(-0.68, -0.04, 0.30, -0.26, 0.22, 0.36, 0.12, 0.12, WOOD, { t: PAT.streaks, par: 'chest' }),
  ]),
  // Central vertical twisted root rib locking the cage
  B(0.12, 0.92, 0.14, 0, 0, 0, WOOD_HI, { o: [0.02, 0, 0.38], r: [0, 0, 0.14], t: PAT.streaks, par: 'chest' }),

  // ---- 5. Faceted Ancient Dolmen Faceless Head — ZERO eyes, ZERO emissives! (15 parts) ----
  // Tapered monolithic cranium (head pivot at world y = 5.34, z = 0.88)
  B(1.26, 1.14, 1.28, 0, 2.94, 0.88, ST1, { t: PAT.masonry, a: 'head', par: 'torso', n: 'head' }),
  // Deeply recessed dark basalt faceless front trough (ominous ancient hollow, NO glow)
  B(0.86, 0.62, 0.22, 0, 0, 0, BASALT_DEEP, { o: [0, -0.08, 0.62], t: PAT.masonry, par: 'head' }),
  // Sweeping beveled overhanging granite brow-arch & carved rune-band (opaque stone)
  B(1.48, 0.32, 0.62, 0, 0, 0, ST0, { o: [0, 0.38, 0.54], r: [0.22, 0, 0], t: PAT.plate, par: 'head' }),
  B(1.16, 0.18, 0.32, 0, 0, 0, ST_HI, { o: [0, 0.52, 0.66], r: [0.30, 0, 0], t: PAT.runes, par: 'head' }),
  // Blunt beveled monolithic chin-stone tapering under the faceless recess
  B(0.88, 0.34, 0.52, 0, 0, 0, ST3, { o: [0, -0.48, 0.44], r: [-0.26, 0, 0], t: PAT.plate, par: 'head' }),
  // Rear dolmen occipital slope
  B(1.06, 0.86, 0.42, 0, 0, 0, ST2, { o: [0, 0.10, -0.66], r: [-0.24, 0, 0], t: PAT.masonry, par: 'head' }),
  // Sculpted angled temple cheek-slabs & upper brow bevels (sym, opaque stone)
  ...sym([
    B(0.32, 0.82, 0.94, 0, 0, 0, ST2, { o: [-0.66, -0.06, 0.08], r: [0.06, -0.22, -0.16], t: PAT.plate, par: 'head' }),
    B(0.28, 0.44, 0.46, 0, 0, 0, ST0, { o: [-0.52, -0.24, 0.52], r: [0.10, -0.38, 0.12], t: PAT.plate, par: 'head' }),
  ]),
  // Tiered woodland moss-and-lichen crown + draped cheek vines (zero glow)
  B(1.44, 0.26, 1.40, 0, 0, 0, MOSS3, { o: [0, 0.66, -0.04], r: [0.06, 0, -0.04], t: PAT.blotches, par: 'head' }),
  B(0.96, 0.22, 0.90, 0, 0, 0, LICHEN_HI, { o: [0.14, 0.84, -0.14], r: [0.10, 0.22, 0.04], t: PAT.blotches, par: 'head' }),
  B(0.52, 0.18, 0.52, 0, 0, 0, MOSS_TIP, { o: [-0.26, 0.80, 0.16], r: [0.12, -0.18, -0.08], t: PAT.blotches, par: 'head' }),
  B(0.24, 0.64, 0.14, 0, 0, 0, MOSS2, { o: [0.56, 0.14, 0.72], r: [0, -0.14, -0.10], t: PAT.streaks, par: 'head' }),
  B(0.20, 0.46, 0.14, 0, 0, 0, MOSS, { o: [-0.54, 0.22, 0.70], r: [0, 0.16, 0.08], t: PAT.streaks, par: 'head' }),

  // ---- 6. Asymmetrical Shoulders: Left Terraced Menhir-Pauldron & Right Oak-Citadel (28 parts) ----
  // Left shoulder terrace: stepped angled cyclopean pauldrons, tilted rune-menhir & arching ferns (13 parts)
  B(1.74, 1.48, 1.82, 0, 0, 0, ST2, { o: [-2.42, 2.48, 0], r: [0.06, 0.08, 0.16], t: PAT.masonry, par: 'torso' }),
  B(1.26, 0.88, 1.48, 0, 0, 0, ST0, { o: [-2.98, 2.74, 0.10], r: [0.08, 0.14, 0.30], t: PAT.plate, par: 'torso' }),
  B(0.84, 0.56, 1.18, 0, 0, 0, BASALT, { o: [-2.12, 1.86, 0.04], r: [0, 0, -0.18], t: PAT.masonry, par: 'torso' }),
  B(0.76, 0.44, 1.06, 0, 0, 0, ST_HI, { o: [-2.68, 3.16, 0.24], r: [0.16, 0.18, 0.24], t: PAT.plate, par: 'torso' }),
  seg(-1.86, 1.84, 0.94, -2.56, 3.14, 0.68, 0.28, 0.26, WOOD, { t: PAT.streaks, par: 'torso' }),
  seg(-1.92, 2.02, -0.88, -2.84, 3.04, -0.42, 0.24, 0.24, WOOD2, { t: PAT.streaks, par: 'torso' }),
  B(1.66, 0.30, 1.70, 0, 0, 0, MOSS, { o: [-2.48, 3.36, -0.02], r: [0.04, 0.06, 0.14], t: PAT.blotches, par: 'torso' }),
  B(1.08, 0.26, 1.12, 0, 0, 0, MOSS3, { o: [-2.28, 3.60, -0.14], r: [0, 0.12, 0.08], t: PAT.blotches, par: 'torso' }),
  // Tilted rune-etched shoulder standing-stone menhir spire
  B(0.46, 1.18, 0.38, 0, 0, 0, ST3, { o: [-2.96, 3.74, -0.26], r: [-0.22, -0.18, 0.42], t: PAT.runes, par: 'torso' }),
  B(0.42, 0.20, 0.34, 0, 0, 0, LICHEN, { o: [-3.18, 4.28, -0.38], r: [-0.22, -0.18, 0.42], t: PAT.blotches, par: 'torso' }),
  // Arching woodland fern fronds
  B(0.24, 0.12, 0.82, 0, 0, 0, MOSS_TIP, { o: [-2.74, 3.68, 0.40], r: [-0.46, -0.36, 0.18], t: PAT.streaks, par: 'torso' }),
  B(0.22, 0.12, 0.76, 0, 0, 0, MOSS3, { o: [-2.94, 3.58, -0.22], r: [0.38, -0.52, 0.28], t: PAT.streaks, par: 'torso' }),
  B(0.20, 0.12, 0.68, 0, 0, 0, MOSS_TIP, { o: [-2.18, 3.74, 0.38], r: [-0.36, 0.24, 0.12], t: PAT.streaks, par: 'torso' }),

  // Right shoulder towering oak-citadel: stepped crag bastion & buttress roots (15 parts)
  B(2.02, 1.84, 2.12, 0, 0, 0, ST2, { o: [2.52, 2.66, -0.04], r: [0.04, -0.08, -0.12], t: PAT.masonry, par: 'torso' }),
  B(1.66, 0.64, 1.76, 0, 0, 0, ST1, { o: [2.36, 3.62, -0.18], r: [0.06, -0.06, -0.10], t: PAT.plate, par: 'torso' }),
  B(0.72, 1.20, 1.48, 0, 0, 0, ST3, { o: [3.46, 2.62, 0.04], r: [0.06, -0.16, -0.28], t: PAT.masonry, par: 'torso' }),
  B(0.88, 0.52, 1.12, 0, 0, 0, ST0, { o: [2.98, 3.44, 0.28], r: [0.16, -0.20, -0.24], t: PAT.plate, par: 'torso' }),
  B(0.84, 0.56, 1.18, 0, 0, 0, BASALT, { o: [2.16, 1.88, 0.04], r: [0, 0, 0.18], t: PAT.masonry, par: 'torso' }),
  B(1.92, 0.34, 1.98, 0, 0, 0, MOSS2, { o: [2.42, 3.92, -0.22], r: [0.04, -0.08, -0.06], t: PAT.blotches, par: 'torso' }),
  B(1.52, 0.26, 0.78, 0, 0, 0, MOSS3, { o: [2.58, 3.74, 0.76], r: [0.24, 0, -0.12], t: PAT.blotches, par: 'torso' }),
  B(1.06, 0.22, 0.92, 0, 0, 0, MOSS_TIP, { o: [2.24, 4.08, -0.44], r: [-0.08, 0.16, -0.06], t: PAT.blotches, par: 'torso' }),
  // Heavy gnarled oak buttress roots clamping the oak tree onto the shoulder cliff
  seg(1.92, 3.78, 0.04, 1.72, 2.18, 1.06, 0.34, 0.32, WOOD, { t: PAT.streaks, par: 'torso' }),
  seg(2.14, 3.84, -0.12, 3.46, 2.38, 0.12, 0.32, 0.32, WOOD2, { t: PAT.streaks, par: 'torso' }),
  seg(1.98, 3.82, -0.46, 2.26, 2.16, -1.16, 0.34, 0.32, WOOD_DARK, { t: PAT.streaks, par: 'torso' }),
  seg(1.96, 3.72, -0.26, 1.24, 2.74, -0.96, 0.28, 0.28, WOOD, { t: PAT.streaks, par: 'torso' }),
  seg(2.58, 3.68, 0.36, 3.52, 2.86, 0.68, 0.24, 0.24, WOOD_HI, { t: PAT.streaks, par: 'torso' }),
  B(0.54, 0.42, 0.56, 0, 0, 0, ST_MOSS, { o: [3.26, 3.34, -0.58], r: [-0.14, 0.22, -0.28], t: PAT.plate, par: 'torso' }),
  B(0.24, 0.12, 0.76, 0, 0, 0, MOSS_TIP, { o: [3.16, 3.88, 0.52], r: [-0.38, 0.32, -0.22], t: PAT.streaks, par: 'torso' }),

  // ---- 7. Articulated Sculpted Boulder-Arms: arm -> fore (all fore children >= -1.42 > fore bottom -1.56, 32 parts) ----
  ...sym([
    // Upper stone arm (arm, armA): tapered basalt core + beveled granite bicep slabs + root sinews
    B(0.98, 1.54, 1.02, -2.58, 2.22, 0.04, BASALT, { o: [0, -0.82, 0], t: PAT.masonry, a: 'armA', par: 'torso', n: 'arm' }),
    B(0.46, 1.26, 0.94, 0, 0, 0, ST1, { o: [-0.52, -0.76, 0.04], r: [0.06, 0.12, 0.18], t: PAT.plate, par: 'arm' }),
    B(0.82, 1.12, 0.40, 0, 0, 0, ST2, { o: [-0.06, -0.78, 0.46], r: [-0.10, -0.12, 0.08], t: PAT.plate, par: 'arm' }),
    B(0.76, 0.98, 0.36, 0, 0, 0, ST3, { o: [-0.04, -0.82, -0.46], r: [0.10, 0.10, -0.06], t: PAT.masonry, par: 'arm' }),
    seg(-0.48, -0.24, 0.48, 0.44, -1.28, 0.42, 0.24, 0.22, WOOD, { t: PAT.streaks, par: 'arm' }),
    B(0.78, 0.24, 0.82, 0, 0, 0, MOSS2, { o: [-0.28, -0.20, 0.02], r: [0, 0, 0.22], t: PAT.blotches, par: 'arm' }),

    // Sculpted Megalithic Forearm Maul (fore, foreA): foreBottom = -0.76 - 1.60/2 = -1.56; all children y0 >= -1.36!
    B(1.36, 1.60, 1.38, 0, -1.58, 0.04, ST1, { o: [0, -0.76, 0], t: PAT.masonry, a: 'foreA', par: 'arm', n: 'fore' }),
    // Beveled projecting dolmen elbow-cop & pale granite ridge
    B(1.18, 0.42, 1.14, 0, 0, 0, ST0, { o: [-0.10, -0.04, -0.22], r: [-0.22, 0.08, 0.14], t: PAT.plate, par: 'fore' }),
    B(0.68, 0.28, 0.56, 0, 0, 0, ST_HI, { o: [-0.16, 0.14, -0.44], r: [-0.36, 0.10, 0.16], t: PAT.plate, par: 'fore' }),
    // Overlapping angled outer granite vambrace armor & rune band
    B(0.42, 1.24, 1.24, 0, 0, 0, ST2, { o: [-0.72, -0.76, 0.06], r: [0.04, 0.12, -0.14], t: PAT.plate, par: 'fore' }),
    B(0.92, 1.06, 0.36, 0, 0, 0, ST0, { o: [-0.08, -0.72, 0.64], r: [0.12, -0.14, 0.06], t: PAT.plate, par: 'fore' }),
    B(0.32, 0.68, 0.84, 0, 0, 0, ST3, { o: [-0.82, -0.84, 0.08], r: [0.06, 0.14, -0.18], t: PAT.runes, par: 'fore' }),
    // Gnarled ironwood root-coils gripping the forearm masonry
    seg(-0.68, -0.22, 0.56, 0.66, -0.58, 0.62, 0.22, 0.22, WOOD, { t: PAT.streaks, par: 'fore' }),
    seg(-0.68, -0.92, -0.56, 0.66, -0.54, -0.58, 0.22, 0.22, WOOD2, { t: PAT.streaks, par: 'fore' }),
    // Broad beveled megalithic blunt-end maul cap & mossy wrist cushion (strictly above -1.56!)
    B(1.48, 0.42, 1.50, 0, 0, 0, ST3, { o: [0, -1.32, 0.02], r: [0.04, 0, -0.04], t: PAT.masonry, par: 'fore' }),
    B(1.16, 0.26, 0.58, 0, 0, 0, MOSS, { o: [-0.08, -1.16, 0.62], r: [0.14, 0, -0.06], t: PAT.blotches, par: 'fore' }),
  ]),

  // ---- 8. Richly Layered Gnarled Living Oak Tree Bursting From Right Shoulder (tree, sway, 27 parts) ----
  // Curving gnarled trunk & flared root collar
  B(0.58, 1.32, 0.58, 1.92, 3.68, -0.38, WOOD, { o: [0.10, 0.64, -0.04], r: [-0.08, 0, -0.16], t: PAT.streaks, a: 'sway', k: 0.22, par: 'torso', n: 'tree' }),
  B(0.92, 0.48, 0.90, 0, 0, 0, WOOD2, { o: [0.02, 0.16, 0], r: [0.06, 0.38, -0.12], t: PAT.streaks, par: 'tree' }),
  seg(0.18, 1.18, -0.06, 0.36, 2.26, -0.08, 0.40, 0.40, WOOD, { t: PAT.streaks, par: 'tree' }),
  // 5 organic curving gnarled oak boughs reaching into the tiered canopy
  seg(0.24, 1.24, -0.02, 1.24, 1.78, 0.42, 0.28, 0.26, WOOD2, { t: PAT.streaks, par: 'tree' }),
  seg(0.18, 1.20, 0.06, 0.26, 1.88, 0.96, 0.24, 0.24, WOOD, { t: PAT.streaks, par: 'tree' }),
  seg(0.22, 1.38, -0.04, -0.78, 1.98, 0.26, 0.24, 0.24, WOOD_DARK, { t: PAT.streaks, par: 'tree' }),
  seg(0.26, 1.32, -0.12, 0.56, 1.84, -0.96, 0.24, 0.24, WOOD_DARK, { t: PAT.streaks, par: 'tree' }),
  seg(0.32, 1.92, -0.06, -0.26, 2.74, -0.32, 0.20, 0.20, WOOD_HI, { t: PAT.streaks, par: 'tree' }),

  // 13-cluster multi-tiered organic oak canopy in 5 layered woodland greens
  B(2.26, 0.64, 2.16, 0, 0, 0, MOSS_DEEP, { o: [0.32, 1.84, 0.04], r: [0.06, 0.24, -0.08], t: PAT.blotches, par: 'tree' }),
  B(2.08, 0.72, 2.02, 0, 0, 0, MOSS2, { o: [0.24, 2.34, 0.08], r: [-0.04, 0.48, -0.06], t: PAT.blotches, par: 'tree' }),
  B(1.56, 0.62, 1.56, 0, 0, 0, MOSS, { o: [0.16, 2.82, 0.02], r: [0.08, -0.28, 0.04], t: PAT.blotches, par: 'tree' }),
  B(1.04, 0.46, 1.02, 0, 0, 0, MOSS3, { o: [0.30, 3.24, -0.06], r: [0.04, 0.36, -0.10], t: PAT.blotches, par: 'tree' }),
  B(0.62, 0.32, 0.62, 0, 0, 0, MOSS_TIP, { o: [0.22, 3.52, 0.04], r: [0, 0.18, -0.06], t: PAT.blotches, par: 'tree' }),
  B(1.32, 0.62, 1.24, 0, 0, 0, MOSS, { o: [1.30, 1.80, 0.40], r: [0.12, 0.36, -0.22], t: PAT.blotches, par: 'tree' }),
  B(0.88, 0.40, 0.86, 0, 0, 0, MOSS3, { o: [1.42, 2.22, 0.44], r: [0.06, 0.18, -0.18], t: PAT.blotches, par: 'tree' }),
  B(1.20, 0.56, 1.08, 0, 0, 0, MOSS, { o: [0.14, 1.98, 1.06], r: [0.18, 0.14, 0], t: PAT.blotches, par: 'tree' }),
  B(0.76, 0.36, 0.72, 0, 0, 0, MOSS_TIP, { o: [0.22, 2.34, 1.12], r: [0.14, -0.22, -0.08], t: PAT.blotches, par: 'tree' }),
  B(1.18, 0.58, 1.14, 0, 0, 0, MOSS2, { o: [-0.84, 2.14, 0.24], r: [0.06, -0.26, 0.18], t: PAT.blotches, par: 'tree' }),
  B(0.78, 0.38, 0.76, 0, 0, 0, MOSS3, { o: [-0.92, 2.52, 0.18], r: [-0.08, 0.32, 0.16], t: PAT.blotches, par: 'tree' }),
  B(1.24, 0.62, 1.08, 0, 0, 0, MOSS_DEEP, { o: [0.50, 1.88, -0.96], r: [-0.16, 0.24, -0.10], t: PAT.blotches, par: 'tree' }),
  B(0.82, 0.38, 0.78, 0, 0, 0, MOSS, { o: [0.56, 2.28, -0.98], r: [-0.12, -0.18, -0.12], t: PAT.blotches, par: 'tree' }),

  // 6 swaying canopy vine tendrils
  B(0.13, 1.28, 0.13, 1.52, 1.58, 0.62, MOSS2, { o: [0, -0.62, 0], t: PAT.streaks, a: 'tendril', k: 0.7, ap: 0.4, par: 'tree' }),
  B(0.12, 1.04, 0.12, 0.38, 1.76, 1.32, MOSS, { o: [0, -0.50, 0], t: PAT.streaks, a: 'tendril', k: 0.8, ap: 1.9, par: 'tree' }),
  B(0.12, 0.90, 0.12, -1.00, 1.92, 0.42, MOSS_DEEP, { o: [0, -0.44, 0], t: PAT.streaks, a: 'tendril', k: 0.65, ap: 3.3, par: 'tree' }),
  B(0.13, 1.14, 0.13, 0.82, 1.68, -1.10, MOSS2, { o: [0, -0.55, 0], t: PAT.streaks, a: 'tendril', k: 0.75, ap: 4.8, par: 'tree' }),
  B(0.11, 0.84, 0.11, -0.44, 1.82, -0.78, MOSS, { o: [0, -0.40, 0], t: PAT.streaks, a: 'tendril', k: 0.7, ap: 2.6, par: 'tree' }),
  B(0.11, 0.94, 0.11, 1.68, 1.74, -0.28, MOSS3, { o: [0, -0.45, 0], t: PAT.streaks, a: 'tendril', k: 0.72, ap: 5.5, par: 'tree' }),

  // ---- 9. Phase 1 Sealing Crusts (ph: [0, 0], 2 parts) + Phase 2 Torn Loose (ph: [1, 1], 25 parts) ----
  // Outer weathered moss-stone sealing slabs that break away when Phase 2 veins burst out
  ...sym([
    B(0.54, 0.78, 0.18, 0, 0, 0, ST_MOSS, { o: [-0.96, 1.86, 1.34], r: [0.14, 0.22, 0.24], t: PAT.masonry, ph: [0, 0], par: 'torso' }),
  ]),

  // Articulated writhing Phase 2 oak root tentacles bursting from back & shoulders (10 parts)
  B(0.34, 1.94, 0.34, -1.32, 3.05, -0.92, WOOD, { o: [-0.40, 0.78, -0.42], r: [-0.48, 0, 0.44], t: PAT.streaks, a: 'tendril', ap: 0.2, ph: [1, 1], par: 'torso', n: 'rootL1' }),
  B(0.20, 1.32, 0.20, -0.76, 1.48, -0.78, CORE2, { o: [-0.34, 0.52, -0.18], r: [-0.36, 0, 0.58], e: 0.72, t: PAT.veins, a: 'tendril2', ap: 0.9, ph: [1, 1], par: 'rootL1' }),
  B(0.36, 2.28, 0.36, 0.24, 3.12, -1.16, WOOD, { o: [0.09, 0.86, -0.74], r: [-0.72, 0, -0.08], t: PAT.streaks, a: 'tendril', ap: 1.7, ph: [1, 1], par: 'torso', n: 'rootC' }),
  B(0.22, 1.34, 0.22, 0.17, 1.62, -1.42, CORE2, { o: [0.11, 0.56, -0.28], r: [-0.46, 0, -0.18], e: 0.80, t: PAT.veins, a: 'tendril2', ap: 2.4, ph: [1, 1], par: 'rootC' }),
  B(0.30, 1.88, 0.30, 1.54, 2.96, -1.16, WOOD, { o: [0.44, 0.68, -0.48], r: [-0.62, 0, -0.48], t: PAT.streaks, a: 'tendril', ap: 4.3, ph: [1, 1], par: 'torso', n: 'rootR1' }),
  B(0.18, 1.24, 0.18, 0.84, 1.30, -0.92, CORE2, { o: [0.34, 0.50, -0.22], r: [-0.38, 0, -0.56], e: 0.72, t: PAT.veins, a: 'tendril2', ap: 5.0, ph: [1, 1], par: 'rootR1' }),
  B(0.26, 1.68, 0.26, -2.56, 3.22, -0.34, WOOD2, { o: [-0.56, 0.62, -0.16], r: [-0.26, 0, 0.74], t: PAT.streaks, a: 'tendril', ap: 3.1, ph: [1, 1], par: 'torso' }),
  B(0.24, 1.56, 0.24, -1.90, 1.72, -0.82, WOOD_DARK, { o: [-0.46, 0.44, -0.44], r: [-0.78, 0, 0.64], t: PAT.streaks, a: 'tendril2', ap: 1.2, ph: [1, 1], par: 'torso' }),
  B(0.24, 1.56, 0.24, 1.92, 1.76, -0.84, WOOD_DARK, { o: [0.46, 0.46, -0.44], r: [-0.76, 0, -0.62], t: PAT.streaks, a: 'tendril2', ap: 3.8, ph: [1, 1], par: 'torso' }),
  B(0.22, 1.46, 0.22, 2.66, 3.44, -0.62, WOOD2, { o: [0.54, 0.56, -0.28], r: [-0.34, 0, -0.72], t: PAT.streaks, a: 'tendril', ap: 2.2, ph: [1, 1], par: 'torso' }),

  // Surgical clamped emerald bioluminescent veins cracking through torso, flanks & shoulders (never on head!, e <= 0.95)
  B(0.16, 0.88, 0.10, 0, 0, 0, CORE, { o: [-0.96, 1.98, 1.38], r: [0.14, 0.20, 0.36], e: 0.92, t: PAT.veins, a: 'pulse', ap: 0.4, ph: [1, 1], par: 'torso' }),
  B(0.16, 0.88, 0.10, 0, 0, 0, CORE, { o: [0.98, 1.44, 1.38], r: [0.14, -0.20, -0.34], e: 0.92, t: PAT.veins, a: 'pulse', ap: 1.5, ph: [1, 1], par: 'torso' }),
  B(0.76, 0.14, 0.18, 0, 0, 0, CORE2, { o: [-2.46, 2.68, 0.96], r: [0, 0.12, 0.24], e: 0.88, t: PAT.veins, a: 'pulse', ap: 2.2, ph: [1, 1], par: 'torso' }),
  B(0.84, 0.16, 0.18, 0, 0, 0, CORE2, { o: [2.56, 2.86, 1.08], r: [0, -0.12, -0.22], e: 0.88, t: PAT.veins, a: 'pulse', ap: 0.9, ph: [1, 1], par: 'torso' }),
  B(0.12, 0.92, 0.26, 0, 0, 0, CORE, { o: [-2.12, 1.62, 0.18], r: [0.18, 0, -0.16], e: 0.86, t: PAT.veins, ph: [1, 1], par: 'torso' }),
  B(0.12, 0.94, 0.26, 0, 0, 0, CORE, { o: [2.16, 1.68, 0.14], r: [-0.14, 0, 0.16], e: 0.86, t: PAT.veins, ph: [1, 1], par: 'torso' }),
  B(0.20, 1.18, 0.14, 0, 0, 0, CORE2, { o: [-0.42, 2.24, -1.52], r: [0.24, 0, 0.20], e: 0.84, t: PAT.veins, ph: [1, 1], par: 'torso' }),
  B(0.20, 1.14, 0.14, 0, 0, 0, CORE2, { o: [0.46, 1.96, -1.52], r: [0.24, 0, -0.20], e: 0.84, t: PAT.veins, ph: [1, 1], par: 'torso' }),

  // Blooming emerald spore-buds illuminating the oak canopy (7 parts, e <= 0.95)
  ...ring(6, (c, s, i) =>
    B(0.28, 0.28, 0.28, 0.28 + c * 1.24, 2.16 + (i % 2) * 0.44, 0.08 + s * 1.14, i % 2 ? CORE : SPORE, {
      r: [0.42, 0.785, 0], e: 0.92, t: PAT.crystal, a: 'bloom', ap: +(i * 1.05).toFixed(2), ph: [1, 1], par: 'tree',
    })),
  B(0.26, 0.26, 0.26, 0.24, 3.42, 0.02, SPORE, { r: [0.5, 0.785, 0], e: 0.95, t: PAT.crystal, a: 'bloom', ap: 0.6, ph: [1, 1], par: 'tree' }),
];
