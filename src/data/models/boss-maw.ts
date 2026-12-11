import { B, dark, mixCol, PAT, type Part, type PartX, sym } from './shared';

// Maruhar (b_maw): Dune Maw Leviathan — colossal heavily-armored desert abyssal burrower with
// overlapping faceted bronze-ochre & scorched-basalt carapace chevrons, swept-back multi-segment
// curved ivory horn crowns, deeply sunken furnace-orange predator eye-rows, ferocious four-way
// blooming articulated jaws & serrated mandibles with curved interlocking fang rows, armored bone
// chin-plow, dark volcanic-crust recessed molten gullet (e <= 0.78), interlocking armored neck
// collar, and Phase 2 molten magma fissure exposure.
// Centered around y = 1.1, facing +Z, 2 phases (ph: [0, 0] shatter plates, ph: [1, 1] magma cracks).

// ---- High-Contrast Desert Leviathan Palette (Scorched Basalt, Hammered Bronze-Ochre, Sun-Ivory & Magma) ----
const VOID_GULLET = 0x120806;
const CRUST = 0x26140d;
const BASALT = 0x382016;

const SHELL3 = 0x452d15;
const SHELL2 = 0x6b4a20;
const SHELL = 0x8f662c;
const BRONZE = mixCol(0xdfb96e, SHELL, 0.45);
const SAND2 = 0xc2994c;
const SAND1 = 0xdfb96e;

const BONE3 = 0xa89268;
const BONE2 = 0xd8c69c;
const BONE = 0xf4ebd0;

const MAGMA_DK = 0xc82c0c;
const MAGMA = 0xff4618;
const EMBER = 0xff8c24;
const CORE = 0xffdc72;
const BASALT_HI = dark(SHELL3, 1.15);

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

export const maw: Part[] = [
  // ---- 1. Faceted Octagonal Cranium Core & Overlapping Bronze-Ochre / Scorched-Basalt Chevrons (31 parts) ----
  // Tapered inner skull core & dark volcanic under-carapace
  B(1.92, 1.68, 1.78, 0, 1.10, -0.38, SAND1, { t: PAT.scales }),
  B(1.62, 0.44, 1.66, 0, 2.04, -0.44, BASALT, { r: [-0.06, 0, 0], t: PAT.chitin }),
  B(1.56, 0.42, 1.66, 0, 0.18, -0.38, SHELL3, { r: [0.06, 0, 0], t: PAT.scales }),
  B(0.92, 0.14, 1.18, 0, 0.00, -0.46, EMBER, { e: 0.48, t: PAT.ember }),
  // Layered overlapping dorsal carapace chevrons (faceted bronze-ochre & dark basalt, zero flat cube roof!)
  B(2.14, 0.30, 0.72, 0, 2.22, 0.14, SHELL, { r: [0.22, 0, 0], t: PAT.chitin }),
  B(1.78, 0.22, 0.52, 0, 2.30, 0.22, BRONZE, { r: [0.26, 0, 0], t: PAT.plate }),
  B(2.34, 0.32, 0.78, 0, 2.34, -0.46, BRONZE, { r: [-0.10, 0, 0], t: PAT.plate }),
  B(2.18, 0.30, 0.72, 0, 2.28, -0.96, BASALT, { r: [-0.22, 0, 0], t: PAT.chitin }),
  // Symmetric faceted octagonal cheek-plates, angled chevron wings & scorched gill-slits
  ...sym([
    B(0.38, 1.16, 1.62, -1.08, 1.12, -0.42, SHELL, { r: [0, 0.10, 0], t: PAT.plate }),
    B(0.42, 0.52, 1.54, -1.04, 1.84, -0.36, SHELL2, { r: [0.08, 0.12, -0.44], t: PAT.chitin }),
    B(0.38, 0.50, 1.44, -1.02, 0.38, -0.40, SHELL2, { r: [-0.08, 0.10, 0.42], t: PAT.chitin }),
    B(0.24, 0.44, 0.88, -1.24, 1.18, -0.62, BRONZE, { r: [0.04, 0.24, -0.14], t: PAT.plate }),
    B(0.20, 0.56, 0.92, -1.22, 0.72, -0.68, BASALT, { r: [-0.10, 0.26, 0.28], t: PAT.chitin }),
    B(0.56, 0.22, 0.72, -0.78, 2.28, -0.14, SHELL, { r: [0.16, 0.28, 0.30], t: PAT.plate }),
    B(0.58, 0.24, 0.78, -0.84, 2.34, -0.76, SHELL2, { r: [-0.14, 0.28, 0.34], t: PAT.chitin }),
  ]),
  // Shatterable Phase 1 (ph: [0, 0]) heavy outer dorsal & cheek carapace plates that blast off at <45% HP
  B(1.56, 0.28, 1.24, 0, 2.54, -0.52, SHELL2, { r: [-0.04, 0, 0], t: PAT.chitin, ph: [0, 0] }),
  B(1.26, 0.26, 0.66, 0, 2.52, -1.24, BASALT_HI, { r: [-0.26, 0, 0], t: PAT.chitin, ph: [0, 0] }),
  B(1.08, 0.22, 0.52, 0, 2.42, 0.14, BRONZE, { r: [0.22, 0, 0], t: PAT.plate, ph: [0, 0] }),
  ...sym([
    B(0.54, 0.24, 1.16, -0.92, 2.40, -0.52, SHELL, { r: [0, 0.08, 0.38], t: PAT.plate, ph: [0, 0] }),
    B(0.26, 0.58, 0.78, -1.28, 1.04, -0.22, SHELL2, { r: [0.06, 0.18, -0.10], t: PAT.plate, ph: [0, 0] }),
  ]),
  B(0.84, 0.16, 0.66, 0, 2.48, -0.50, BRONZE, { t: PAT.runes, ph: [0, 0] }),
  B(0.68, 0.16, 0.42, 0, 2.36, 0.26, SHELL3, { r: [0.24, 0, 0], t: PAT.plate, ph: [0, 0] }),

  // ---- 2. Interlocking Segmented Armored Neck Collar (coupling cleanly into Segment 0 at z = -1.45, 24 parts) ----
  // Stepped dreadnought hood-ring + dark basalt articulation fold + rear tapered coupler
  B(1.86, 1.66, 0.66, 0, 1.10, -1.56, SAND2, { t: PAT.scales }),
  B(2.04, 1.84, 0.32, 0, 1.10, -1.36, BASALT, { t: PAT.chitin }),
  B(2.42, 2.18, 0.50, 0, 1.10, -1.16, SHELL, { t: PAT.chitin }),
  // Overlapping dorsal & ventral armored collar shields
  B(2.14, 0.42, 0.76, 0, 2.34, -1.14, SHELL2, { r: [-0.28, 0, 0], t: PAT.plate }),
  B(1.66, 0.28, 0.58, 0, 2.48, -1.22, BRONZE, { r: [-0.34, 0, 0], t: PAT.plate }),
  B(1.94, 0.36, 0.68, 0, -0.06, -1.14, SHELL3, { r: [0.26, 0, 0], t: PAT.plate }),
  B(1.64, 0.32, 0.56, 0, 2.04, -1.62, SHELL, { r: [-0.18, 0, 0], t: PAT.chitin }),
  B(1.36, 0.24, 0.52, 0, 0.18, -1.62, SHELL2, { r: [0.16, 0, 0], t: PAT.scales }),
  // 4 pairs of swept-back faceted flank collar-plates, bronze rims & spiky ivory collar-spurs
  ...sym([
    B(0.44, 1.16, 0.80, -1.36, 1.68, -1.14, SHELL, { r: [0.14, 0.36, -0.40], t: PAT.plate }),
    B(0.40, 1.06, 0.74, -1.34, 0.54, -1.14, SHELL2, { r: [-0.14, 0.34, 0.40], t: PAT.chitin }),
    B(0.24, 0.38, 0.94, -1.52, 1.12, -1.20, BRONZE, { r: [0, 0.30, 0], t: PAT.plate }),
    B(0.30, 0.66, 0.58, -1.12, 1.72, -1.60, BASALT, { r: [0.10, 0.24, -0.34], t: PAT.chitin }),
    B(0.28, 0.58, 0.54, -1.10, 0.52, -1.60, SHELL3, { r: [-0.10, 0.22, 0.34], t: PAT.scales }),
    seg(-1.46, 1.68, -1.18, -1.84, 1.98, -1.66, 0.16, 0.18, BONE2, { t: PAT.chitin }),
    seg(-1.44, 0.58, -1.18, -1.78, 0.34, -1.64, 0.15, 0.17, BONE3, { t: PAT.chitin }),
    B(0.18, 0.24, 0.64, -1.60, 1.12, -1.48, BONE, { r: [0, 0.34, 0], t: PAT.plate }),
  ]),

  // ---- 3. Swept-Back Multi-Segment Curved Ivory Horn Crowns & Deeply Sunken Predator Eye-Rows (37 parts) ----
  // Central dorsal serrated spine-crest curving back along the crown (5 parts)
  B(0.22, 0.58, 0.32, 0, 2.56, 0.14, BASALT, { r: [-0.36, 0, 0], t: PAT.chitin }),
  B(0.26, 0.86, 0.42, 0, 2.74, -0.36, SHELL3, { r: [-0.52, 0, 0], t: PAT.chitin }),
  B(0.16, 0.46, 0.22, 0, 3.06, -0.62, BONE2, { r: [-0.58, 0, 0], t: PAT.plate }),
  B(0.28, 1.06, 0.46, 0, 2.86, -0.92, SHELL3, { r: [-0.62, 0, 0], t: PAT.chitin }),
  B(0.18, 0.54, 0.24, 0, 3.28, -1.28, BONE, { r: [-0.68, 0, 0], t: PAT.plate }),
  // Symmetric swept multi-segment curved ivory horns (3 segments each!) & deeply sunken furnace-orange eye rows (16 x 2 = 32 parts)
  ...sym([
    // Upper Main Crown Horn: heavy scorched-basalt socket + 3 curved tapering ivory segments sweeping back & upward!
    B(0.40, 0.42, 0.46, -1.04, 2.08, -0.34, BASALT, { r: [0.22, 0.28, -0.24], t: PAT.chitin }),
    seg(-1.04, 2.08, -0.34, -1.36, 2.38, -0.96, 0.32, 0.34, BONE3, { t: PAT.chitin }),
    seg(-1.36, 2.38, -0.96, -1.66, 2.86, -1.64, 0.24, 0.26, BONE2, { t: PAT.scales }),
    seg(-1.66, 2.86, -1.64, -1.62, 3.42, -2.14, 0.15, 0.17, BONE, { t: PAT.plate }),

    // Lower Jowl Swept Horn: basalt socket + 3 curved tapering ivory segments sweeping back-outward!
    B(0.32, 0.32, 0.36, -1.16, 0.62, -0.44, SHELL3, { r: [-0.16, 0.30, 0.20], t: PAT.chitin }),
    seg(-1.16, 0.62, -0.44, -1.46, 0.50, -0.98, 0.24, 0.24, BONE3, { t: PAT.chitin }),
    seg(-1.46, 0.50, -0.98, -1.72, 0.64, -1.52, 0.18, 0.18, BONE2, { t: PAT.scales }),
    seg(-1.72, 0.64, -1.52, -1.78, 0.94, -1.94, 0.11, 0.12, BONE, { t: PAT.plate }),

    // Secondary Swept Brow-Spur Horn flanking the dorsal spine crest
    seg(-0.92, 2.32, -0.94, -1.24, 2.84, -1.38, 0.18, 0.20, BONE, { t: PAT.plate }),

    // Deeply Sunken Furnace-Orange Predator Eye-Row: overhanging scorched-basalt brow + dark eye-socket trough
    B(0.24, 0.18, 1.18, -1.22, 1.82, -0.18, BASALT, { r: [0.08, 0.08, -0.34], t: PAT.plate }),
    B(0.14, 0.30, 1.14, -1.20, 1.62, -0.22, VOID_GULLET, { r: [0.06, 0.06, 0] }),
    // 4 graduated sunken glowing predator eyes + 1 lower heat-sensory pit (clamped e = 0.75..0.82)
    B(0.10, 0.22, 0.26, -1.24, 1.64, 0.18, CORE, { r: [0, 0.08, 0], e: 0.82 }),
    B(0.09, 0.18, 0.22, -1.25, 1.62, -0.14, EMBER, { r: [0, 0.06, 0], e: 0.80 }),
    B(0.09, 0.16, 0.18, -1.25, 1.58, -0.44, MAGMA, { r: [0, 0.04, 0], e: 0.78 }),
    B(0.08, 0.12, 0.14, -1.24, 1.54, -0.70, MAGMA_DK, { e: 0.75 }),
    B(0.09, 0.14, 0.20, -1.23, 1.24, -0.44, EMBER, { e: 0.76 }),
  ]),

  // ---- 4. Dark Volcanic-Crust Recessed Molten Gullet (e <= 0.78, 17 parts) ----
  // Deep volcanic-crust cavern frame & segmented dark basalt throat-ribs
  B(1.86, 1.62, 0.24, 0, 1.10, 0.48, VOID_GULLET),
  B(1.72, 1.48, 0.16, 0, 1.10, 0.54, CRUST, { t: PAT.ember }),
  B(1.42, 0.20, 0.18, 0, 1.74, 0.58, MAGMA, { e: 0.58, t: PAT.ember }),
  B(1.42, 0.20, 0.18, 0, 0.46, 0.58, MAGMA, { e: 0.58, t: PAT.ember }),
  ...sym([
    B(0.20, 1.12, 0.18, -0.74, 1.10, 0.58, MAGMA, { e: 0.58, t: PAT.ember }),
    B(0.16, 0.92, 0.20, -0.84, 1.10, 0.60, BASALT, { r: [0, 0.22, 0], t: PAT.chitin }),
    // Inward-angled pharyngeal throat-fangs lining the gullet entrance
    seg(-0.62, 1.50, 0.64, -0.34, 1.32, 0.86, 0.12, 0.14, BONE2),
    seg(-0.62, 0.70, 0.64, -0.34, 0.88, 0.86, 0.12, 0.14, BONE2),
    seg(-0.70, 1.10, 0.64, -0.42, 1.10, 0.84, 0.11, 0.12, BONE3),
  ]),
  // Multi-layered pulsing recessed molten furnace core (strictly e <= 0.78)
  B(1.26, 1.06, 0.14, 0, 1.10, 0.60, MAGMA, { e: 0.60, t: PAT.ember, a: 'shudder' }),
  B(0.88, 0.76, 0.16, 0, 1.10, 0.65, EMBER, { e: 0.68, a: 'pulse' }),
  B(0.50, 0.50, 0.20, 0, 1.10, 0.70, CORE, { r: [0, 0, 0.785], e: 0.78, t: PAT.crystal, a: 'pulse', ap: 1.2 }),

  // ---- 5. Ferocious Articulated Upper Predator Jaw (jawA, n: 'up', 40 parts) ----
  B(1.94, 0.50, 1.66, 0, 1.78, 0.42, SAND1, { o: [0, 0.04, 0.82], t: PAT.scales, a: 'jawA', n: 'up' }),
  // Layered beveled bronze-ochre snout plates & heavy faceted bone-and-basalt nose-ram prow
  B(2.06, 0.24, 1.22, 0, 0, 0, SHELL, { o: [0, 0.34, 0.70], r: [0.06, 0, 0], t: PAT.chitin, par: 'up' }),
  B(1.48, 0.22, 0.88, 0, 0, 0, BRONZE, { o: [0, 0.42, 0.92], r: [0.14, 0, 0], t: PAT.plate, par: 'up' }),
  B(1.38, 0.44, 0.78, 0, 0, 0, SHELL2, { o: [0, -0.02, 1.80], r: [0.08, 0, 0], t: PAT.plate, par: 'up' }),
  B(0.82, 0.32, 0.48, 0, 0, 0, BASALT, { o: [0, -0.08, 2.20], r: [0.24, 0, 0], t: PAT.plate, par: 'up' }),
  B(0.54, 0.22, 0.36, 0, 0, 0, BONE2, { o: [0, 0.04, 2.34], r: [0.34, 0, 0], t: PAT.plate, par: 'up' }),
  // Dark volcanic palate & recessed molten upper gullet glow
  B(1.38, 0.12, 1.28, 0, 0, 0, CRUST, { o: [0, -0.22, 0.82], t: PAT.ember, par: 'up' }),
  B(1.12, 0.10, 1.08, 0, 0, 0, MAGMA, { o: [0, -0.26, 0.84], e: 0.52, t: PAT.ember, par: 'up' }),
  // 3 graduated swept dorsal snout spines
  B(0.22, 0.50, 0.34, 0, 0, 0, SHELL3, { o: [0, 0.62, 0.64], r: [-0.42, 0, 0], t: PAT.chitin, par: 'up' }),
  B(0.18, 0.44, 0.26, 0, 0, 0, BONE2, { o: [0, 0.52, 1.32], r: [-0.48, 0, 0], t: PAT.plate, par: 'up' }),
  B(0.14, 0.32, 0.20, 0, 0, 0, BONE, { o: [0, 0.28, 1.98], r: [-0.30, 0, 0], t: PAT.plate, par: 'up' }),
  // Central apex curved ivory fang + Phase 2 glowing dorsal snout crack
  seg(0, -0.14, 2.24, 0, -0.62, 2.02, 0.16, 0.16, BONE, { par: 'up' }),
  B(0.22, 0.12, 1.12, 0, 0, 0, EMBER, { o: [0, 0.48, 0.86], e: 0.64, t: PAT.ember, ph: [1, 1], par: 'up' }),
  // Symmetric angled snout cheek-flanges + curved interlocking outer & inner upper fang rows (13 x 2 = 26 parts) + 1 nose crest = 40
  ...sym([
    B(0.28, 0.40, 1.42, 0, 0, 0, SHELL2, { o: [-0.94, -0.02, 0.90], r: [0.04, 0.14, -0.22], t: PAT.chitin, par: 'up' }),
    B(0.24, 0.26, 0.86, 0, 0, 0, BRONZE, { o: [-0.82, 0.24, 1.38], r: [0.12, 0.26, -0.32], t: PAT.plate, par: 'up' }),
    B(0.18, 0.24, 0.56, 0, 0, 0, BASALT, { o: [-0.58, 0.04, 1.98], r: [0.10, 0.38, -0.18], t: PAT.chitin, par: 'up' }),
    // Outer curved inward-angled upper fang row (5 graduated saber-fangs curving back/inward!)
    seg(-0.36, -0.16, 2.06, -0.30, -0.74, 1.88, 0.17, 0.18, BONE, { par: 'up' }),
    seg(-0.68, -0.18, 1.72, -0.58, -0.72, 1.56, 0.18, 0.18, BONE, { par: 'up' }),
    seg(-0.86, -0.18, 1.34, -0.76, -0.64, 1.22, 0.16, 0.17, BONE, { par: 'up' }),
    seg(-0.92, -0.18, 0.96, -0.84, -0.56, 0.88, 0.15, 0.15, BONE2, { par: 'up' }),
    seg(-0.92, -0.18, 0.58, -0.86, -0.48, 0.54, 0.14, 0.14, BONE2, { par: 'up' }),
    // Inner pharyngeal upper fang row angled backward toward the gullet (3 curved fangs)
    seg(-0.48, -0.22, 1.46, -0.42, -0.56, 1.24, 0.13, 0.13, BONE2, { par: 'up' }),
    seg(-0.22, -0.22, 1.54, -0.18, -0.54, 1.32, 0.13, 0.13, BONE2, { par: 'up' }),
    seg(-0.56, -0.22, 0.96, -0.48, -0.50, 0.78, 0.12, 0.12, BONE3, { par: 'up' }),
    // Small lateral snout spur-horns framing the upper jaw
    seg(-0.98, 0.18, 0.52, -1.26, 0.34, 0.16, 0.14, 0.16, BONE3, { par: 'up' }),
    B(0.10, 0.14, 0.82, 0, 0, 0, EMBER, { o: [-0.88, 0.14, 1.02], r: [0.06, 0.18, 0], e: 0.62, ph: [1, 1], par: 'up' }),
  ]),
  B(0.42, 0.16, 0.72, 0, 0, 0, BONE3, { o: [0, 0.36, 1.56], r: [0.24, 0, 0], t: PAT.plate, par: 'up' }),

  // ---- 6. Ferocious Articulated Lower Predator Jaw & Armored Bone Chin-Plow (jawB, n: 'low', 34 parts) ----
  B(1.84, 0.48, 1.58, 0, 0.42, 0.42, SAND2, { o: [0, -0.02, 0.76], t: PAT.scales, a: 'jawB', n: 'low' }),
  // Heavy faceted armored bone & scorched-basalt chin-plow for cleaving desert dunes
  B(1.52, 0.36, 0.96, 0, 0, 0, SHELL2, { o: [0, -0.26, 1.48], r: [-0.24, 0, 0], t: PAT.plate, par: 'low' }),
  B(0.92, 0.30, 0.62, 0, 0, 0, BASALT, { o: [0, -0.16, 2.00], r: [-0.32, 0, 0], t: PAT.chitin, par: 'low' }),
  B(0.64, 0.24, 0.56, 0, 0, 0, BONE2, { o: [0, -0.22, 2.22], r: [-0.42, 0, 0], t: PAT.plate, par: 'low' }),
  B(1.62, 0.22, 1.16, 0, 0, 0, SHELL, { o: [0, -0.32, 0.64], r: [-0.08, 0, 0], t: PAT.chitin, par: 'low' }),
  // Recessed dark crust & molten jaw-floor glow
  B(1.26, 0.10, 1.18, 0, 0, 0, CRUST, { o: [0, 0.20, 0.78], t: PAT.ember, par: 'low' }),
  B(1.04, 0.10, 1.02, 0, 0, 0, MAGMA, { o: [0, 0.24, 0.78], e: 0.52, t: PAT.ember, par: 'low' }),
  // Central lower curved interlocking fang
  seg(0, 0.14, 1.88, 0, 0.66, 1.66, 0.18, 0.18, BONE, { par: 'low' }),
  // Symmetric lower jaw armor rails, twin forward-swept ivory chin-plow tusks & interlocking fang rows (13 x 2 = 26 parts)
  ...sym([
    B(0.26, 0.34, 1.28, 0, 0, 0, SHELL2, { o: [-0.88, -0.06, 0.86], r: [-0.04, 0.14, 0.20], t: PAT.plate, par: 'low' }),
    B(0.24, 0.24, 0.84, 0, 0, 0, BRONZE, { o: [-0.74, -0.24, 1.38], r: [-0.18, 0.24, 0.26], t: PAT.plate, par: 'low' }),
    // Twin forward-swept armored ivory chin-plow tusks
    seg(-0.56, -0.26, 1.32, -0.44, -0.36, 2.16, 0.18, 0.20, BONE2, { t: PAT.plate, par: 'low' }),
    seg(-0.44, -0.36, 2.16, -0.26, -0.28, 2.52, 0.12, 0.14, BONE, { t: PAT.plate, par: 'low' }),
    // Outer curved interlocking lower fang row (4 graduated fangs nesting cleanly between upper fangs!)
    seg(-0.52, 0.16, 1.68, -0.44, 0.68, 1.50, 0.18, 0.18, BONE, { par: 'low' }),
    seg(-0.76, 0.16, 1.34, -0.66, 0.62, 1.20, 0.17, 0.17, BONE, { par: 'low' }),
    seg(-0.84, 0.16, 0.96, -0.76, 0.54, 0.88, 0.15, 0.15, BONE2, { par: 'low' }),
    seg(-0.86, 0.16, 0.58, -0.80, 0.46, 0.54, 0.14, 0.14, BONE2, { par: 'low' }),
    // Inner gullet lower fang row (3 inward-curved fangs)
    seg(-0.42, 0.20, 1.26, -0.36, 0.52, 1.06, 0.12, 0.12, BONE2, { par: 'low' }),
    seg(-0.18, 0.20, 1.34, -0.14, 0.50, 1.14, 0.12, 0.12, BONE2, { par: 'low' }),
    seg(-0.52, 0.20, 0.84, -0.46, 0.46, 0.68, 0.11, 0.11, BONE3, { par: 'low' }),
    // Rear chin-keel defensive barb + Phase 2 lower jaw crack
    seg(-0.74, -0.28, 0.64, -1.04, -0.42, 0.28, 0.14, 0.14, BONE3, { par: 'low' }),
    B(0.10, 0.14, 0.78, 0, 0, 0, EMBER, { o: [-0.82, -0.14, 1.04], r: [-0.06, 0.16, 0], e: 0.62, ph: [1, 1], par: 'low' }),
  ]),

  // ---- 7. Articulated Left & Right Serrated Predator Mandibles (mandA / mandB, n: 'mand', 30 parts) ----
  ...sym([
    // Main armored mandible beam & heavy scorched-basalt hinge socket
    B(0.38, 0.82, 1.46, -1.14, 1.10, 0.34, SHELL, { o: [-0.04, 0, 0.72], t: PAT.chitin, a: 'mandA', n: 'mand' }),
    B(0.22, 0.64, 1.24, 0, 0, 0, BRONZE, { o: [-0.22, 0, 0.66], r: [0, 0.06, 0], t: PAT.plate, par: 'mand' }),
    B(0.36, 0.98, 0.48, 0, 0, 0, BASALT, { o: [-0.12, 0, 0.16], t: PAT.plate, par: 'mand' }),
    B(0.26, 0.24, 1.14, 0, 0, 0, SHELL2, { o: [-0.14, 0.42, 0.64], r: [0.06, 0.08, -0.26], t: PAT.chitin, par: 'mand' }),
    B(0.26, 0.24, 1.14, 0, 0, 0, SHELL2, { o: [-0.14, -0.42, 0.64], r: [-0.06, 0.08, 0.26], t: PAT.chitin, par: 'mand' }),
    // 2-segment curving hooked ivory pincer-blade sweeping fiercely inward
    seg(-0.04, 0, 1.34, 0.24, 0, 1.84, 0.30, 0.54, BONE2, { t: PAT.plate, par: 'mand' }),
    seg(0.24, 0, 1.84, 0.66, 0, 2.20, 0.20, 0.32, BONE, { t: PAT.plate, par: 'mand' }),
    // Upper & lower twin bone pincer claw-spurs
    seg(0.06, 0.26, 1.28, 0.38, 0.42, 1.72, 0.15, 0.18, BONE, { par: 'mand' }),
    seg(0.06, -0.26, 1.28, 0.38, -0.42, 1.72, 0.15, 0.18, BONE, { par: 'mand' }),
    // 5 serrated inward-pointing ivory saw-fangs lining the inner cutting edge
    B(0.34, 0.15, 0.16, 0, 0, 0, BONE, { o: [0.24, 0.18, 1.32], r: [0, 0.34, 0], par: 'mand' }),
    B(0.36, 0.16, 0.16, 0, 0, 0, BONE, { o: [0.24, -0.16, 1.06], r: [0, 0.28, 0], par: 'mand' }),
    B(0.32, 0.15, 0.15, 0, 0, 0, BONE2, { o: [0.22, 0.16, 0.80], r: [0, 0.22, 0], par: 'mand' }),
    B(0.30, 0.14, 0.14, 0, 0, 0, BONE2, { o: [0.20, -0.14, 0.56], r: [0, 0.18, 0], par: 'mand' }),
    // Outer defensive mandible horn-spur + Phase 2 molten fissure seam
    seg(-0.22, 0, 0.42, -0.58, 0, 0.04, 0.16, 0.18, BONE3, { par: 'mand' }),
    B(0.10, 0.24, 0.98, 0, 0, 0, EMBER, { o: [-0.30, 0, 0.74], e: 0.64, t: PAT.ember, ph: [1, 1], par: 'mand' }),
  ]),

  // ---- 8. Phase 2 (<45% HP, ph: [1, 1]): Exposed Molten Fissures & Blooming Collar Furnace Vents (23 parts) ----
  // Dorsal molten magma ridge revealed when Phase 1 crown plates shatter off (e = 0.60..0.68)
  B(0.66, 0.22, 1.46, 0, 2.38, -0.54, MAGMA, { e: 0.62, t: PAT.ember, a: 'shudder', ph: [1, 1] }),
  B(0.26, 0.18, 1.22, 0, 2.48, -0.54, CORE, { e: 0.68, a: 'pulse', ph: [1, 1] }),
  B(2.14, 0.14, 0.22, 0, 2.36, 0.08, EMBER, { e: 0.62, t: PAT.ember, ph: [1, 1] }),
  B(0.16, 0.54, 0.24, 0, 2.68, -0.22, CORE, { r: [-0.38, 0, 0], e: 0.66, a: 'pulse', ph: [1, 1] }),
  B(0.20, 0.76, 0.28, 0, 2.86, -1.06, EMBER, { r: [-0.55, 0, 0], e: 0.64, a: 'pulse', ap: 1.0, ph: [1, 1] }),
  B(0.86, 0.26, 0.42, 0, 2.52, -1.32, MAGMA, { r: [-0.35, 0, 0], e: 0.62, a: 'bloom', ph: [1, 1] }),
  B(0.96, 0.18, 0.34, 0, 0.06, -1.24, EMBER, { r: [0.32, 0, 0], e: 0.60, a: 'pulse', ap: 1.8, ph: [1, 1] }),
  // Symmetric flank magma cracks & blooming collar furnace vent plumes (8 x 2 = 16 parts)
  ...sym([
    B(0.20, 0.16, 1.18, -0.96, 2.18, -0.48, MAGMA, { r: [0, 0.08, 0.36], e: 0.62, t: PAT.ember, ph: [1, 1] }),
    B(0.14, 0.64, 0.22, -1.26, 0.96, -0.22, EMBER, { r: [0.24, 0.10, 0], e: 0.62, t: PAT.ember, ph: [1, 1] }),
    B(0.12, 0.42, 0.84, -1.26, 1.16, -0.68, MAGMA, { r: [0, 0.22, 0], e: 0.60, a: 'shudder', ph: [1, 1] }),
    B(0.30, 0.58, 0.34, -1.36, 1.88, -1.24, EMBER, { r: [-0.30, 0.40, 0.45], e: 0.64, a: 'bloom', ph: [1, 1] }),
    B(0.18, 0.44, 0.20, -1.50, 2.02, -1.30, CORE, { r: [-0.35, 0.42, 0.50], e: 0.68, a: 'pulse', ap: 0.7, ph: [1, 1] }),
    B(0.28, 0.42, 0.44, -1.52, 1.12, -1.26, MAGMA, { r: [0, 0.42, 0], e: 0.62, a: 'bloom', ap: 1.5, ph: [1, 1] }),
    B(0.26, 0.46, 0.30, -1.34, 0.46, -1.22, EMBER, { r: [0.25, 0.35, -0.45], e: 0.62, a: 'bloom', ap: 2.3, ph: [1, 1] }),
    B(0.14, 0.34, 0.18, -1.42, 0.36, -1.28, CORE, { r: [0.28, 0.38, -0.48], e: 0.66, a: 'pulse', ap: 2.9, ph: [1, 1] }),
  ]),
];

// Repeating body segment (12x, 34 resolved parts): beveled octagonal dorsal/ventral chitin plates,
// interlocking dark-basalt coupler, twin swept bone-tipped dorsal spines, articulated sand-swimming
// pectoral fins with sun-ivory bone leading rays (finA/finB), and Phase 2 exposed molten cracks.
export const mawSeg: Part[] = [
  // ---- Core, Interlocking Basalt Coupler & Forward Bronze Chevron Collar (4 parts) ----
  B(1.80, 1.60, 1.22, 0, 0, 0, SAND1, { t: PAT.scales }),
  B(1.42, 1.28, 0.66, 0, 0, -0.78, SAND2, { t: PAT.scales }),
  B(1.62, 1.46, 0.26, 0, 0, -0.58, BASALT, { t: PAT.chitin }),
  B(1.78, 0.34, 0.46, 0, 0.78, 0.44, BRONZE, { r: [0.20, 0, 0], t: PAT.plate }),

  // ---- Beveled Octagonal Dorsal & Ventral Chitin Plates (8 parts) ----
  B(1.98, 0.34, 1.04, 0, 0.86, -0.02, SHELL, { t: PAT.chitin }),
  B(1.48, 0.32, 1.18, 0, -0.78, -0.04, SHELL2, { t: PAT.scales }),
  B(0.94, 0.14, 0.92, 0, -0.94, -0.02, EMBER, { e: 0.45, t: PAT.ember }),
  B(1.32, 0.22, 0.84, 0, 1.06, -0.08, SHELL2, { t: PAT.plate, ph: [0, 0] }),
  ...sym([
    B(0.30, 0.64, 0.96, -0.96, 0.44, -0.04, SHELL, { r: [0, 0.06, -0.40], t: PAT.chitin }),
    B(0.26, 0.58, 0.96, -0.94, -0.34, -0.04, SHELL2, { r: [0, 0.06, 0.38], t: PAT.scales }),
  ]),

  // ---- Central + Twin Flanking Swept Bone-Tipped Dorsal Spines (6 parts) ----
  B(0.22, 0.82, 0.46, 0, 1.26, -0.18, BASALT, { r: [-0.54, 0, 0], t: PAT.chitin }),
  B(0.14, 0.44, 0.20, 0, 1.56, -0.42, BONE, { r: [-0.62, 0, 0], t: PAT.plate }),
  ...sym([
    B(0.16, 0.56, 0.32, -0.58, 1.10, -0.14, SHELL3, { r: [-0.46, 0.14, -0.36], t: PAT.chitin }),
    B(0.11, 0.34, 0.16, -0.74, 1.32, -0.30, BONE2, { r: [-0.52, 0.16, -0.42], t: PAT.plate }),
  ]),

  // ---- Articulated Sand-Swimming Pectoral Fins with Bone Leading Rays (finA / finB, 10 parts) ----
  ...sym([
    B(0.28, 0.30, 0.48, -0.96, -0.18, 0.04, BASALT, { r: [0, 0.10, 0.24], t: PAT.plate }),
    B(0.74, 0.14, 0.74, -0.96, -0.22, 0.04, SHELL, { o: [-0.36, 0, -0.08], r: [0.08, -0.28, 0.34], t: PAT.chitin, a: 'finA', n: 'fin' }),
    B(0.56, 0.10, 0.42, 0, 0, 0, SHELL3, { o: [-0.30, -0.03, -0.22], r: [0.08, -0.34, 0.36], t: PAT.scales, par: 'fin' }),
    B(0.68, 0.11, 0.16, 0, 0, 0, BONE, { o: [-0.42, 0.04, 0.24], r: [0.08, -0.26, 0.32], t: PAT.plate, par: 'fin' }),
    B(0.46, 0.08, 0.12, 0, 0, 0, BONE2, { o: [-0.44, 0.01, -0.16], r: [0.08, -0.36, 0.34], par: 'fin' }),
  ]),

  // ---- Phase 2 Exposed Molten Cracks (ph: [1, 1], 6 parts) ----
  B(0.56, 0.16, 0.88, 0, 1.02, -0.06, MAGMA, { e: 0.56, t: PAT.ember, ph: [1, 1] }),
  B(0.22, 0.14, 0.72, 0, 1.08, -0.06, CORE, { e: 0.62, a: 'pulse', ph: [1, 1] }),
  ...sym([
    B(0.14, 0.24, 0.86, -1.02, 0.06, -0.04, EMBER, { e: 0.54, t: PAT.ember, ph: [1, 1] }),
    B(0.12, 0.18, 0.62, -0.92, 0.66, -0.06, MAGMA, { r: [0, 0, -0.40], e: 0.52, t: PAT.ember, ph: [1, 1] }),
  ]),
];
