import { B, dark, mixCol, PAT, type Part, sym } from './shared';

// Maruhar (b_maw): Dune Maw — colossal armored desert burrower with four-way blooming predator jaws,
// layered bronze-ochre carapace, bone crests, and a molten magma furnace core.
const SAND1 = 0xdcb96e;
const SAND2 = 0xba944a;
const SHELL = 0x8c642c;
const SHELL2 = dark(SHELL, 0.7);
const SHELL3 = dark(SHELL, 0.46);
const BRONZE = mixCol(SAND1, SHELL, 0.48);
const BONE = 0xf4ecd2;
const BONE2 = mixCol(BONE, SAND2, 0.42);
const CRUST = 0x2b1810;
const MAGMA = 0xff4618;
const EMBER = 0xff8c24;
const CORE = 0xffe07d;

export const maw: Part[] = [
  // ---- Cranium core & segmented neck collar ----
  B(2.1, 1.85, 1.85, 0, 1.1, -0.35, SAND1, { t: PAT.scales }),
  B(1.75, 0.42, 1.75, 0, 2.08, -0.4, SAND2, { t: PAT.scales }),
  B(1.65, 0.42, 1.7, 0, 0.18, -0.35, SHELL2, { t: PAT.scales }),
  B(0.95, 0.14, 1.2, 0, 0.02, -0.45, EMBER, { e: 0.7, t: PAT.ember }),
  ...sym([
    B(0.34, 1.35, 1.65, -1.12, 1.1, -0.42, SHELL, { t: PAT.plate }),
    B(0.38, 0.46, 1.5, -1.04, 1.86, -0.32, SHELL2, { r: [0.06, 0.05, -0.35], t: PAT.chitin }),
    B(0.36, 0.48, 1.4, -1.02, 0.36, -0.38, SHELL2, { r: [-0.06, 0.05, 0.35], t: PAT.chitin }),
  ]),
  // Neck collar framing the head & coupling into Segment 0 (z = -1.45)
  B(1.85, 1.7, 0.65, 0, 1.1, -1.55, SAND2, { t: PAT.scales }),
  B(2.45, 2.25, 0.52, 0, 1.1, -1.18, SHELL, { t: PAT.chitin }),
  B(2.15, 0.44, 0.72, 0, 2.32, -1.12, SHELL2, { r: [-0.22, 0, 0], t: PAT.plate }),
  B(1.95, 0.36, 0.66, 0, -0.04, -1.12, SHELL3, { r: [0.22, 0, 0], t: PAT.plate }),
  B(1.65, 0.32, 0.55, 0, 2.02, -1.62, SHELL, { r: [-0.14, 0, 0], t: PAT.chitin }),
  B(1.35, 0.24, 0.5, 0, 0.2, -1.62, SHELL2, { r: [0.12, 0, 0], t: PAT.scales }),
  ...sym([
    B(0.42, 1.15, 0.78, -1.36, 1.68, -1.15, SHELL, { r: [0.14, 0.32, -0.36], t: PAT.plate }),
    B(0.38, 1.05, 0.72, -1.34, 0.56, -1.15, SHELL2, { r: [-0.14, 0.3, 0.36], t: PAT.chitin }),
    B(0.22, 0.36, 0.9, -1.48, 1.12, -1.2, BRONZE, { r: [0, 0.26, 0], t: PAT.plate }),
  ]),

  // ---- Multi-tiered brow shields, horn crests & flank sensory pits ----
  B(2.25, 0.3, 0.72, 0, 2.22, 0.1, SHELL, { r: [0.16, 0, 0], t: PAT.chitin }),
  B(2.38, 0.32, 0.78, 0, 2.32, -0.45, BRONZE, { r: [-0.05, 0, 0], t: PAT.plate }),
  // Outer dorsal armor plates that shatter off in Phase 2 (<45% HP)
  B(1.55, 0.3, 1.25, 0, 2.52, -0.52, SHELL2, { t: PAT.chitin, ph: [0, 0] }),
  B(1.3, 0.26, 0.65, 0, 2.54, -1.25, SHELL3, { r: [-0.22, 0, 0], t: PAT.chitin, ph: [0, 0] }),
  B(1.1, 0.22, 0.5, 0, 2.4, 0.12, SHELL2, { r: [0.18, 0, 0], t: PAT.plate, ph: [0, 0] }),
  ...sym([
    B(0.55, 0.24, 1.15, -0.92, 2.38, -0.52, SHELL, { r: [0, 0, 0.32], t: PAT.plate, ph: [0, 0] }),
  ]),
  // Central dorsal spine crest
  B(0.24, 0.65, 0.36, 0, 2.62, -0.05, SHELL3, { r: [-0.4, 0, 0], t: PAT.chitin }),
  B(0.3, 1.05, 0.46, 0, 2.86, -0.72, SHELL3, { r: [-0.55, 0, 0], t: PAT.chitin }),
  B(0.18, 0.5, 0.24, 0, 3.24, -1.04, BONE2, { r: [-0.62, 0, 0] }),
  // Swept-back ivory horn crests & glowing sensory eye rows
  ...sym([
    B(0.34, 0.36, 1.0, -1.12, 2.08, -0.62, BONE2, { r: [0.24, 0.28, -0.15] }),
    B(0.24, 0.26, 1.15, -1.36, 2.34, -1.35, BONE, { r: [0.34, 0.36, -0.18] }),
    B(0.22, 0.24, 0.85, -1.3, 0.64, -0.78, BONE2, { r: [-0.18, 0.35, 0.15] }),
    B(0.18, 0.56, 0.22, -1.12, 2.48, -1.22, BONE, { r: [-0.48, 0, 0.42] }),
    B(0.12, 0.28, 1.05, -1.25, 1.62, -0.22, CRUST, { r: [0.06, 0.04, 0] }),
    B(0.1, 0.26, 0.3, -1.28, 1.64, 0.14, CORE, { e: 1 }),
    B(0.1, 0.2, 0.22, -1.29, 1.6, -0.26, EMBER, { e: 1 }),
    B(0.1, 0.15, 0.18, -1.28, 1.56, -0.62, MAGMA, { e: 0.95 }),
    B(0.1, 0.16, 0.22, -1.27, 1.24, -0.44, EMBER, { e: 0.95 }),
  ]),

  // ---- Recessed molten furnace gullet ----
  B(1.82, 1.58, 0.22, 0, 1.1, 0.52, CRUST, { t: PAT.ember }),
  B(1.45, 0.24, 0.18, 0, 1.74, 0.58, MAGMA, { e: 0.92, t: PAT.ember }),
  B(1.45, 0.24, 0.18, 0, 0.46, 0.58, MAGMA, { e: 0.92, t: PAT.ember }),
  ...sym([
    B(0.24, 1.12, 0.18, -0.74, 1.1, 0.58, MAGMA, { e: 0.92, t: PAT.ember }),
    B(0.14, 0.16, 0.34, -0.56, 1.46, 0.72, BONE2, { r: [0.22, 0.28, 0] }),
    B(0.14, 0.16, 0.34, -0.56, 0.74, 0.72, BONE2, { r: [-0.22, 0.28, 0] }),
  ]),
  B(1.36, 1.14, 0.16, 0, 1.1, 0.61, MAGMA, { e: 0.95, a: 'shudder' }),
  B(0.98, 0.84, 0.18, 0, 1.1, 0.66, EMBER, { e: 1, a: 'pulse' }),
  B(0.54, 0.48, 0.22, 0, 1.1, 0.72, CORE, { e: 1, a: 'pulse', ap: 1.2 }),

  // ---- Articulated upper jaw (jawA) ----
  B(2.0, 0.54, 1.72, 0, 1.78, 0.42, SAND1, { o: [0, 0.04, 0.84], t: PAT.scales, a: 'jawA', n: 'up' }),
  B(2.12, 0.24, 1.24, 0, 0, 0, SHELL, { o: [0, 0.36, 0.72], t: PAT.chitin, par: 'up' }),
  B(1.42, 0.44, 0.74, 0, 0, 0, SHELL, { o: [0, -0.02, 1.82], t: PAT.plate, par: 'up' }),
  B(0.84, 0.3, 0.42, 0, 0, 0, SHELL2, { o: [0, -0.08, 2.18], r: [0.18, 0, 0], t: PAT.plate, par: 'up' }),
  B(1.25, 0.1, 1.15, 0, 0, 0, MAGMA, { o: [0, -0.24, 0.82], e: 0.85, t: PAT.ember, par: 'up' }),
  B(0.22, 0.48, 0.34, 0, 0, 0, SHELL3, { o: [0, 0.62, 0.68], r: [-0.38, 0, 0], par: 'up' }),
  B(0.18, 0.42, 0.28, 0, 0, 0, BONE2, { o: [0, 0.52, 1.36], r: [-0.45, 0, 0], par: 'up' }),
  B(0.14, 0.28, 0.22, 0, 0, 0, BONE, { o: [0, 0.26, 1.98], r: [-0.25, 0, 0], par: 'up' }),
  B(0.16, 0.42, 0.16, 0, 0, 0, BONE, { o: [0, -0.36, 2.14], r: [0.26, 0, 0], par: 'up' }),
  B(0.24, 0.12, 1.1, 0, 0, 0, EMBER, { o: [0, 0.46, 0.85], e: 0.95, ph: [1, 1], par: 'up' }),
  ...sym([
    B(0.26, 0.38, 1.38, 0, 0, 0, SHELL2, { o: [-0.96, -0.04, 0.92], r: [0, 0.1, -0.14], t: PAT.chitin, par: 'up' }),
    B(0.18, 0.58, 0.2, 0, 0, 0, BONE, { o: [-0.38, -0.44, 1.92], r: [0.22, 0, 0.08], par: 'up' }),
    B(0.2, 0.54, 0.2, 0, 0, 0, BONE, { o: [-0.76, -0.42, 1.54], r: [0.18, 0, 0.12], par: 'up' }),
    B(0.18, 0.44, 0.18, 0, 0, 0, BONE, { o: [-0.88, -0.38, 1.06], r: [0.15, 0, 0.1], par: 'up' }),
    B(0.16, 0.34, 0.16, 0, 0, 0, BONE2, { o: [-0.9, -0.34, 0.62], r: [0.12, 0, 0], par: 'up' }),
    B(0.14, 0.34, 0.14, 0, 0, 0, BONE2, { o: [-0.52, -0.36, 1.2], r: [0.35, 0, 0], par: 'up' }),
    B(0.14, 0.32, 0.14, 0, 0, 0, BONE2, { o: [-0.18, -0.34, 1.36], r: [0.35, 0, 0], par: 'up' }),
  ]),

  // ---- Articulated lower jaw & chin-plow (jawB) ----
  B(1.88, 0.5, 1.62, 0, 0.42, 0.42, SAND2, { o: [0, -0.02, 0.78], t: PAT.scales, a: 'jawB', n: 'low' }),
  B(1.46, 0.36, 0.92, 0, 0, 0, SHELL2, { o: [0, -0.26, 1.48], r: [-0.22, 0, 0], t: PAT.plate, par: 'low' }),
  B(0.82, 0.26, 0.54, 0, 0, 0, SHELL3, { o: [0, -0.14, 1.98], r: [-0.28, 0, 0], t: PAT.chitin, par: 'low' }),
  B(1.62, 0.22, 1.15, 0, 0, 0, SHELL, { o: [0, -0.3, 0.64], t: PAT.chitin, par: 'low' }),
  B(1.12, 0.1, 1.05, 0, 0, 0, MAGMA, { o: [0, 0.22, 0.78], e: 0.85, t: PAT.ember, par: 'low' }),
  B(0.2, 0.5, 0.2, 0, 0, 0, BONE, { o: [0, 0.42, 1.72], r: [-0.22, 0, 0], par: 'low' }),
  ...sym([
    B(0.24, 0.32, 1.24, 0, 0, 0, SHELL2, { o: [-0.88, -0.06, 0.86], r: [0, 0.1, 0.14], t: PAT.plate, par: 'low' }),
    B(0.2, 0.52, 0.2, 0, 0, 0, BONE, { o: [-0.56, 0.42, 1.54], r: [-0.2, 0, -0.1], par: 'low' }),
    B(0.18, 0.42, 0.18, 0, 0, 0, BONE, { o: [-0.82, 0.36, 1.08], r: [-0.15, 0, -0.1], par: 'low' }),
    B(0.16, 0.32, 0.16, 0, 0, 0, BONE2, { o: [-0.84, 0.32, 0.62], r: [-0.12, 0, 0], par: 'low' }),
    B(0.13, 0.3, 0.13, 0, 0, 0, BONE2, { o: [-0.44, 0.32, 1.1], r: [-0.32, 0, 0], par: 'low' }),
    B(0.13, 0.28, 0.13, 0, 0, 0, BONE2, { o: [-0.18, 0.3, 1.22], r: [-0.32, 0, 0], par: 'low' }),
    B(0.16, 0.22, 0.44, 0, 0, 0, BONE2, { o: [-0.58, -0.34, 1.42], r: [-0.28, 0.22, 0], par: 'low' }),
  ]),

  // ---- Articulated left & right serrated mandibles (mandA / mandB) ----
  ...sym([
    B(0.38, 0.86, 1.48, -1.14, 1.1, 0.34, SHELL, { o: [-0.04, 0, 0.72], t: PAT.chitin, a: 'mandA', n: 'mand' }),
    B(0.18, 0.68, 1.24, 0, 0, 0, SHELL2, { o: [-0.22, 0, 0.64], t: PAT.plate, par: 'mand' }),
    B(0.32, 0.96, 0.46, 0, 0, 0, SHELL3, { o: [-0.1, 0, 0.18], t: PAT.plate, par: 'mand' }),
    B(0.3, 0.56, 0.72, 0, 0, 0, BONE2, { o: [0.16, 0, 1.56], r: [0, 0.45, 0], par: 'mand' }),
    B(0.22, 0.34, 0.64, 0, 0, 0, BONE, { o: [0.46, 0, 1.98], r: [0, 0.92, 0], par: 'mand' }),
    B(0.16, 0.24, 0.42, 0, 0, 0, BONE, { o: [0.22, 0.34, 1.52], r: [0.25, 0.48, 0], par: 'mand' }),
    B(0.16, 0.24, 0.42, 0, 0, 0, BONE, { o: [0.22, -0.34, 1.52], r: [-0.25, 0.48, 0], par: 'mand' }),
    B(0.32, 0.16, 0.16, 0, 0, 0, BONE, { o: [0.24, 0.14, 1.24], r: [0, 0.3, 0], par: 'mand' }),
    B(0.34, 0.18, 0.16, 0, 0, 0, BONE, { o: [0.22, -0.12, 0.92], r: [0, 0.22, 0], par: 'mand' }),
    B(0.28, 0.16, 0.14, 0, 0, 0, BONE2, { o: [0.2, 0.14, 0.58], r: [0, 0.18, 0], par: 'mand' }),
    B(0.1, 0.26, 0.95, 0, 0, 0, EMBER, { o: [-0.28, 0, 0.72], e: 0.95, ph: [1, 1], par: 'mand' }),
  ]),

  // ---- Phase 2 molten fissure exposure & collar furnace vents (<45% HP) ----
  B(0.68, 0.24, 1.45, 0, 2.38, -0.55, MAGMA, { e: 1, t: PAT.ember, ph: [1, 1] }),
  B(0.28, 0.2, 1.2, 0, 2.48, -0.55, CORE, { e: 1, a: 'pulse', ph: [1, 1] }),
  B(2.18, 0.14, 0.24, 0, 2.36, 0.08, EMBER, { e: 0.95, t: PAT.ember, ph: [1, 1] }),
  B(0.16, 0.52, 0.24, 0, 2.68, -0.22, CORE, { r: [-0.38, 0, 0], e: 1, a: 'pulse', ph: [1, 1] }),
  B(0.2, 0.74, 0.28, 0, 2.86, -1.06, EMBER, { r: [-0.55, 0, 0], e: 1, a: 'pulse', ap: 1, ph: [1, 1] }),
  B(0.85, 0.28, 0.42, 0, 2.52, -1.32, MAGMA, { r: [-0.35, 0, 0], e: 1, a: 'bloom', ph: [1, 1] }),
  ...sym([
    B(0.22, 0.18, 1.18, -0.98, 2.18, -0.48, MAGMA, { r: [0, 0, 0.35], e: 0.95, t: PAT.ember, ph: [1, 1] }),
    B(0.14, 0.65, 0.22, -1.26, 0.94, -0.22, EMBER, { r: [0.25, 0, 0], e: 0.95, ph: [1, 1] }),
    B(0.32, 0.58, 0.36, -1.34, 1.88, -1.24, EMBER, { r: [-0.3, 0.4, 0.45], e: 1, a: 'bloom', ph: [1, 1] }),
    B(0.18, 0.44, 0.2, -1.48, 2.02, -1.3, CORE, { r: [-0.35, 0.42, 0.5], e: 1, a: 'pulse', ap: 0.7, ph: [1, 1] }),
    B(0.3, 0.42, 0.46, -1.5, 1.12, -1.26, MAGMA, { r: [0, 0.42, 0], e: 1, a: 'bloom', ap: 1.5, ph: [1, 1] }),
    B(0.28, 0.46, 0.32, -1.32, 0.46, -1.22, EMBER, { r: [0.25, 0.35, -0.45], e: 0.95, a: 'bloom', ap: 2.3, ph: [1, 1] }),
  ]),
];

// Repeating body segment (12x): sculpted octagonal armor ring with interlocking coupler,
// beveled chitin shield, glowing belly vent, sweeping sand-fins, and Phase 2 molten cracks.
export const mawSeg: Part[] = [
  B(1.86, 1.66, 1.24, 0, 0, 0, SAND1, { t: PAT.scales }),
  B(1.44, 1.32, 0.66, 0, 0, -0.78, SAND2, { t: PAT.scales }),
  B(1.74, 0.34, 0.44, 0, 0.78, 0.46, BRONZE, { r: [0.16, 0, 0], t: PAT.plate }),
  B(1.48, 0.32, 1.18, 0, -0.78, -0.04, SHELL2, { t: PAT.scales }),
  B(2.04, 0.36, 1.06, 0, 0.86, -0.02, SHELL, { t: PAT.chitin }),
  B(1.34, 0.22, 0.82, 0, 1.08, -0.08, SHELL2, { t: PAT.plate, ph: [0, 0] }),
  B(0.22, 0.78, 0.46, 0, 1.26, -0.18, SHELL3, { r: [-0.52, 0, 0], t: PAT.chitin }),
  B(0.14, 0.38, 0.2, 0, 1.52, -0.38, BONE2, { r: [-0.58, 0, 0] }),
  B(0.96, 0.14, 0.92, 0, -0.94, -0.02, EMBER, { e: 0.65, t: PAT.ember }),
  B(0.56, 0.18, 0.88, 0, 1.04, -0.06, MAGMA, { e: 0.95, t: PAT.ember, ph: [1, 1] }),
  ...sym([
    B(0.28, 0.62, 0.94, -0.98, 0.44, -0.04, SHELL, { r: [0, 0, -0.36], t: PAT.chitin }),
    B(0.24, 0.56, 0.96, -0.94, -0.34, -0.04, SHELL2, { r: [0, 0, 0.34], t: PAT.scales }),
    B(0.68, 0.14, 0.72, -0.96, -0.22, 0.04, SHELL, { o: [-0.34, 0, -0.08], r: [0.08, -0.26, 0.32], t: PAT.chitin, a: 'finA', n: 'fin' }),
    B(0.56, 0.1, 0.18, 0, 0, 0, BONE2, { o: [-0.36, 0.03, 0.24], r: [0.08, -0.26, 0.32], par: 'fin' }),
    B(0.14, 0.26, 0.84, -1.02, 0.06, -0.04, EMBER, { e: 0.95, t: PAT.ember, ph: [1, 1] }),
  ]),
];
