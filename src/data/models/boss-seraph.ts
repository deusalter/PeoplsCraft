import { B, PAT, dark, mixCol, ring, sym, type Part } from './shared';

// Marīci (b_seraph): Skyrift Prism Seraph — transcendent six-winged crystalline seraph of alabaster-silver
// cathedral armor, stained-glass prism wings (cyan/white upper arches, rose-magenta/pearl middle fan,
// solar-gold/violet lower cloak), haloed faceless visor-helm, draped crystal robes, detached wing-lances,
// Phase 2 counter-rotating Ophanim crystal wheels, and Phase 3 twelve-blade rainbow starburst bloom.

const ALA_HI = 0xf5f7ff;
const ALA1 = 0xe3e8f6;
const ALA2 = 0xc4cde3;
const SLV = 0x9aa6c4;
const SLV_D = 0x5c688a;
const ABYSS = 0x181330;

const WHITE = 0xffffff;
const GOLD_HI = 0xfff0aa;
const GOLD = 0xf4c852;
const GOLD2 = 0xc6922c;

const CYAN = 0x48e0ff;
const CYAN_HI = mixCol(CYAN, WHITE, 0.48);
const CYAN_D = dark(CYAN, 0.72);
const ROSE = 0xff5ec4;
const ROSE_HI = mixCol(ROSE, WHITE, 0.46);
const ROSE_D = dark(ROSE, 0.74);
const SOLAR = 0xffe062;
const SOLAR_HI = mixCol(SOLAR, WHITE, 0.42);
const VIOLET = 0xb084ff;
const VIOLET_HI = mixCol(VIOLET, WHITE, 0.42);

const TAU = Math.PI * 2;
const CY = 3.2;

const BLOOM_COLS = [
  CYAN, CYAN_HI, WHITE, SOLAR, GOLD, ROSE, ROSE_HI, VIOLET, CYAN, SOLAR_HI, ROSE, VIOLET_HI,
] as const;

/** Tilted octagonal Ophanim crystal wheel studded with 4 glowing cardinal prism eyes (Phase 2+). */
function ophanimWheel(
  name: string,
  radius: number,
  tiltX: number,
  thick: number,
  height: number,
  anim: string,
  k: number,
  cols: readonly [number, number],
  eyeCols: readonly [number, number],
): Part[] {
  const apothem = radius * Math.cos(Math.PI / 8);
  const sideLen = 2 * radius * Math.sin(Math.PI / 8) + thick * 0.38;
  const sinT = Math.sin(tiltX), cosT = Math.cos(tiltX);
  const parts: Part[] = ring(8, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 4);
    const x = apothem * Math.cos(phi);
    const z0 = apothem * Math.sin(phi);
    const y = -z0 * sinT;
    const z = z0 * cosT;
    const col = cols[i % 2];
    const e = i % 2 === 0 ? 0.55 : 0.85;
    return i === 0
      ? B(thick, height, sideLen, 0, 0.05, 0, col, {
        o: [x, y, z], r: [tiltX, -phi, 0], e, t: PAT.crystal, a: anim, k, n: name, par: 'body', ph: [1, 2],
      })
      : B(thick, height, sideLen, x, y, z, col, {
        r: [tiltX, -phi, 0], e, t: PAT.crystal, par: name, ph: [1, 2],
      });
  });
  // 4 glowing Ophanim prism eyes perched on alternating cardinal facets of the wheel
  for (let j = 0; j < 4; j++) {
    const phi = (j * 2 + 0.5) * (Math.PI / 4);
    const rEye = apothem + 0.13;
    const x = rEye * Math.cos(phi);
    const z0 = rEye * Math.sin(phi);
    parts.push(
      B(0.18, 0.34, 0.34, x, -z0 * sinT, z0 * cosT, eyeCols[j % 2], {
        r: [tiltX, -phi, 0.7854], e: 1.25, t: PAT.crystal, par: name, ph: [1, 2],
      }),
    );
  }
  return parts;
}

export const seraph: Part[] = [
  // ---- Sculpted Alabaster-Gold Seraph Torso & Prismatic Star-Heart Core (20 parts) ----
  // Root chest cuirass
  B(1.16, 1.06, 0.78, 0, CY, 0, ALA1, { t: PAT.plate, a: 'body', n: 'body' }),
  // Tapered cathedral waist & gilded midriff belt
  B(0.76, 0.56, 0.56, 0, 0, 0, ALA2, { o: [0, -0.68, 0], t: PAT.runes, par: 'body' }),
  B(0.86, 0.16, 0.64, 0, 0, 0, GOLD, { o: [0, -0.44, 0], t: PAT.plate, par: 'body' }),
  // Sculpted pectoral armor arch & dorsal wing-anchor keel
  B(1.06, 0.42, 0.24, 0, 0, 0, ALA_HI, { o: [0, 0.42, 0.34], r: [-0.14, 0, 0], t: PAT.plate, par: 'body' }),
  B(0.84, 1.18, 0.30, 0, 0, 0, SLV, { o: [0, 0.06, -0.42], t: PAT.runes, par: 'body' }),
  // Cathedral gorget collar & sculpted silver-gold shoulder pauldrons
  B(0.92, 0.22, 0.74, 0, 0, 0, GOLD2, { o: [0, 0.62, 0.02], t: PAT.plate, par: 'body' }),
  ...sym([
    B(0.56, 0.34, 0.76, 0, 0, 0, ALA_HI, { o: [-0.74, 0.46, 0.02], r: [0, 0, -0.26], t: PAT.plate, par: 'body' }),
    B(0.42, 0.16, 0.84, 0, 0, 0, GOLD, { o: [-0.82, 0.62, 0.02], r: [0, 0, -0.34], t: PAT.runes, e: 0.35, par: 'body' }),
    B(0.28, 0.52, 0.46, 0, 0, 0, SLV_D, { o: [-0.52, -0.46, 0.04], r: [0, 0, 0.22], t: PAT.plate, par: 'body' }),
  ]),
  // Deep void chest reliquary bezel framing the blazing Prismatic Star-Heart
  B(0.64, 0.64, 0.18, 0, 0, 0, ABYSS, { o: [0, 0.04, 0.36], r: [0, 0, 0.7854], t: PAT.plate, par: 'body' }),
  B(0.74, 0.74, 0.10, 0, 0, 0, GOLD, { o: [0, 0.04, 0.33], r: [0, 0, 0.7854], t: PAT.runes, e: 0.45, par: 'body' }),
  // Blazing Prismatic Star-Heart (pulsing diamond core + radiant cross-spikes)
  B(0.40, 0.40, 0.30, 0, 0.04, 0.44, WHITE, { r: [0, 0, 0.7854], e: 1.5, t: PAT.crystal, a: 'pulse', par: 'body' }),
  B(0.32, 0.32, 0.34, 0, 0.04, 0.45, CYAN_HI, { r: [0.45, 0.45, 0], e: 1.4, t: PAT.crystal, a: 'pulse', ap: 0.8, par: 'body' }),
  B(0.11, 0.96, 0.11, 0, 0.04, 0.48, GOLD_HI, { e: 1.5, a: 'pulse', ap: 0.4, par: 'body' }),
  B(0.84, 0.11, 0.11, 0, 0.04, 0.48, ROSE_HI, { e: 1.4, a: 'pulse', ap: 1.2, par: 'body' }),
  // Dorsal spine prism ridge
  B(0.22, 0.94, 0.20, 0, 0.12, -0.56, CYAN, { e: 0.9, t: PAT.crystal, a: 'pulse', ap: 1.8, par: 'body' }),

  // ---- Draped Crystalline Robes & Hovering Cathedral Ribbons (18 parts) ----
  // Articulated flared alabaster-silver skirt root
  B(1.06, 0.58, 0.88, 0, -0.78, 0, ALA1, { o: [0, -0.29, 0], t: PAT.streaks, a: 'robe', n: 'robe', par: 'body' }),
  B(1.38, 0.66, 1.14, 0, 0, 0, ALA2, { o: [0, -0.84, 0], t: PAT.streaks, par: 'robe' }),
  B(1.64, 0.48, 1.34, 0, 0, 0, SLV, { o: [0, -1.36, 0], t: PAT.plate, par: 'robe' }),
  B(1.26, 0.14, 0.98, 0, 0, 0, ABYSS, { o: [0, -1.58, 0], par: 'robe' }),
  // Front & rear liturgical stoles inlaid with luminous cyan-gold prism runes
  B(0.38, 1.62, 0.09, 0, 0, 0, ALA_HI, { o: [0, -0.92, 0.60], r: [-0.18, 0, 0], t: PAT.streaks, par: 'robe' }),
  B(0.16, 1.50, 0.08, 0, 0, 0, GOLD, { o: [0, -0.94, 0.65], r: [-0.18, 0, 0], t: PAT.runes, e: 0.65, par: 'robe' }),
  B(0.42, 1.72, 0.09, 0, 0, 0, ALA2, { o: [0, -0.98, -0.60], r: [0.22, 0, 0], t: PAT.streaks, par: 'robe' }),
  B(0.16, 1.56, 0.08, 0, 0, 0, CYAN, { o: [0, -1.00, -0.65], r: [0.22, 0, 0], t: PAT.crystal, e: 0.85, par: 'robe' }),
  // Sweeping layered crystal skirt ribbons & iridescent side-sashes
  ...sym([
    B(0.24, 1.46, 0.42, 0, 0, 0, ALA_HI, { o: [-0.74, -0.88, 0.28], r: [-0.08, 0.28, -0.22], t: PAT.streaks, par: 'robe' }),
    B(0.14, 1.40, 0.26, 0, 0, 0, ROSE_HI, { o: [-0.94, -1.02, -0.04], r: [0.04, 0.14, -0.32], t: PAT.crystal, e: 0.75, par: 'robe' }),
    B(0.16, 1.52, 0.30, 0, 0, 0, CYAN_HI, { o: [-0.76, -1.06, -0.44], r: [0.20, -0.32, -0.24], t: PAT.crystal, e: 0.8, par: 'robe' }),
    B(0.12, 0.56, 0.12, 0, 0, 0, SOLAR, { o: [-0.52, -1.66, 0.24], r: [-0.12, 0.7854, -0.14], t: PAT.crystal, e: 0.95, par: 'robe' }),
  ]),
  // Hovering lower prism drop-shards drifting beneath the skirt
  ...sym([
    B(0.18, 0.44, 0.18, -0.66, 0.72, 0.18, CYAN, { r: [0.22, 0.7854, 0.16], e: 0.95, t: PAT.crystal, a: 'float' }),
  ]),

  // ---- Haloed Faceless Seraph Helm (22 parts) ----
  // Sculpted neck column
  B(0.40, 0.36, 0.40, 0, 0, 0, SLV_D, { o: [0, 0.84, 0.02], t: PAT.plate, par: 'body' }),
  // Faceless geometric alabaster-silver helm root
  B(0.68, 0.78, 0.72, 0, 1.24, 0.04, ALA1, { o: [0, 0.12, 0], t: PAT.plate, a: 'head', n: 'head', par: 'body' }),
  // Eerie featureless geometric alabaster visor-mask (NO cartoon eyes!)
  B(0.54, 0.64, 0.22, 0, 0, 0, ALA_HI, { o: [0, 0.08, 0.36], r: [0.08, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.60, 0.56, 0.12, 0, 0, 0, ABYSS, { o: [0, 0.08, 0.28], par: 'head' }),
  // Razor-thin vertical golden median seam & cathedral brow-diadem
  B(0.06, 0.66, 0.10, 0, 0, 0, GOLD_HI, { o: [0, 0.10, 0.46], r: [0.08, 0, 0], e: 1.05, par: 'head' }),
  B(0.76, 0.16, 0.52, 0, 0, 0, GOLD, { o: [0, 0.48, 0.16], r: [0.16, 0, 0], t: PAT.runes, e: 0.55, par: 'head' }),
  // Swept alabaster-gold cheek-fins framing the featureless visor
  ...sym([
    B(0.14, 0.76, 0.42, 0, 0, 0, ALA_HI, { o: [-0.42, 0.20, 0.08], r: [-0.22, -0.18, -0.18], t: PAT.plate, par: 'head' }),
  ]),
  // Tall vertical prismatic spire crest rising above the crown
  B(0.24, 0.96, 0.24, 0, 0, 0, CYAN_HI, { o: [0, 1.02, 0.04], r: [-0.08, 0.7854, 0], e: 1.2, t: PAT.crystal, par: 'head' }),
  B(0.12, 1.32, 0.12, 0, 0, 0, WHITE, { o: [0, 1.24, 0.04], r: [-0.08, 0.7854, 0], e: 1.4, t: PAT.crystal, par: 'head' }),
  // Spinning radiant horizontal crown-halo (tilts forward like a targeting reticle on aim)
  ...ring(6, (_c, _s, i) =>
    B(0.11, 0.14, 0.76, 0, 1.98, -0.02, i % 2 === 0 ? GOLD_HI : CYAN_HI, {
      o: [1.06, 0, 0], e: i % 2 === 0 ? 1.15 : 1.0, t: PAT.crystal, a: 'halo', ap: i * (TAU / 6), par: 'body',
    }),
  ),
  // Vertical spinning golden-white cathedral nimbus behind the faceless helm
  ...ring(6, (_c, _s, i) =>
    B(0.10, 0.74, 0.08, 0, 0.28, -0.46, i % 2 === 0 ? GOLD : WHITE, {
      o: [0, 0.92, 0], e: i % 2 === 0 ? 1.05 : 1.25, t: PAT.crystal, a: 'seal', k: 0.42, ap: (i * (TAU / 6)) / 0.42, par: 'head',
    }),
  ),

  // ---- SIX Articulated Stained-Glass Wings (3 Distinct Pairs — Upper, Mid, Lower; 74 parts) ----
  ...sym([
    // === PAIR 1: UPPER SERAPH WINGS (~14-block span, cathedral arch, cyan & iridescent white) ===
    // Stage 1: Inner ascending cathedral arch spar & stained-glass panes (5 parts/side)
    B(2.26, 0.28, 0.30, -0.55, 0.68, -0.42, ALA_HI, {
      o: [-1.06, 0.38, -0.04], r: [0, 0, -0.34], t: PAT.plate, a: 'wingA', n: 'uwing', par: 'body',
    }),
    B(2.14, 0.12, 0.18, 0, 0, 0, GOLD, {
      o: [-1.06, 0.50, -0.02], r: [0, 0, -0.34], t: PAT.runes, e: 0.55, par: 'uwing',
    }),
    B(0.46, 0.20, 0.34, 0, 0, 0, GOLD2, {
      o: [-0.24, 0.22, -0.02], r: [0, 0, -0.52], t: PAT.plate, par: 'uwing',
    }),
    B(0.92, 1.38, 0.10, 0, 0, 0, CYAN, {
      o: [-0.74, -0.26, -0.10], r: [0.06, 0.08, -0.24], e: 0.85, t: PAT.crystal, par: 'uwing',
    }),
    B(0.96, 1.54, 0.10, 0, 0, 0, CYAN_HI, {
      o: [-1.58, -0.02, -0.14], r: [0.06, 0.06, -0.18], e: 1.0, t: PAT.crystal, par: 'uwing',
    }),

    // Stage 2: Mid-wing sweeping high arch & tiered cyan/white stained-glass blades (6 parts/side)
    B(2.30, 0.24, 0.26, -2.08, 0.72, -0.10, ALA_HI, {
      o: [-1.12, 0.18, -0.04], r: [0, 0, -0.16], t: PAT.plate, a: 'wingA2', n: 'uwing2', par: 'uwing',
    }),
    B(2.20, 0.10, 0.16, 0, 0, 0, GOLD, {
      o: [-1.12, 0.29, -0.02], r: [0, 0, -0.16], t: PAT.runes, e: 0.65, par: 'uwing2',
    }),
    B(0.54, 1.72, 0.09, 0, 0, 0, CYAN, {
      o: [-0.36, -0.66, -0.10], r: [0.08, 0.06, -0.14], e: 0.82, t: PAT.crystal, par: 'uwing2',
    }),
    B(0.56, 1.88, 0.09, 0, 0, 0, CYAN_HI, {
      o: [-0.92, -0.64, -0.12], r: [0.08, 0.04, -0.22], e: 0.96, t: PAT.crystal, par: 'uwing2',
    }),
    B(0.54, 1.92, 0.09, 0, 0, 0, WHITE, {
      o: [-1.48, -0.58, -0.14], r: [0.08, 0.02, -0.32], e: 1.15, t: PAT.crystal, par: 'uwing2',
    }),
    B(0.52, 1.84, 0.09, 0, 0, 0, CYAN_D, {
      o: [-2.00, -0.46, -0.16], r: [0.08, 0, -0.42], e: 0.76, t: PAT.crystal, par: 'uwing2',
    }),

    // Stage 3: Outer carpal wingtip & 5 long fanned stained-glass primary blades (7 parts/side)
    B(0.96, 0.19, 0.22, -2.22, 0.34, -0.10, ALA_HI, {
      o: [-0.46, 0.02, -0.02], r: [0, 0, 0.04], t: PAT.plate, a: 'wingA3', n: 'uwing3', par: 'uwing2',
    }),
    B(0.68, 0.12, 0.14, 0, 0, 0, GOLD_HI, {
      o: [-0.42, 0.16, 0.06], r: [0, -0.14, -0.28], e: 0.9, t: PAT.crystal, par: 'uwing3',
    }),
    // 5 monumental fanned primary crystal feathers reaching full ~14-block span
    B(2.14, 0.26, 0.09, 0, 0, 0, WHITE, {
      o: [-1.28, 0.16, -0.02], r: [0, -0.04, -0.18], e: 1.2, t: PAT.crystal, par: 'uwing3',
    }),
    B(2.18, 0.28, 0.09, 0, 0, 0, CYAN_HI, {
      o: [-1.32, -0.16, -0.06], r: [0, -0.06, 0.04], e: 1.08, t: PAT.crystal, par: 'uwing3',
    }),
    B(2.04, 0.28, 0.09, 0, 0, 0, CYAN, {
      o: [-1.18, -0.50, -0.10], r: [0, -0.08, 0.26], e: 0.92, t: PAT.crystal, par: 'uwing3',
    }),
    B(2.02, 0.26, 0.09, 0, 0, 0, CYAN_HI, {
      o: [-1.04, -0.84, -0.14], r: [0, -0.10, 0.50], e: 0.88, t: PAT.crystal, par: 'uwing3',
    }),
    B(1.74, 0.24, 0.09, 0, 0, 0, CYAN_D, {
      o: [-0.72, -1.08, -0.16], r: [0, -0.12, 0.74], e: 0.74, t: PAT.crystal, par: 'uwing3',
    }),

    // === PAIR 2: MIDDLE SERAPH WINGS (~10.6-block span, horizontal fan, rose-magenta & pearl) ===
    // Stage 1: Horizontal inner spar & rose-pearl stained-glass feathers (5 parts/side)
    B(2.02, 0.22, 0.26, -0.62, 0.14, -0.50, ALA1, {
      o: [-0.98, 0.02, -0.04], r: [0, 0.06, -0.04], t: PAT.plate, a: 'wingA', ap: 0.9, n: 'mwing', par: 'body',
    }),
    B(1.94, 0.10, 0.16, 0, 0, 0, GOLD, {
      o: [-0.98, 0.12, -0.02], r: [0, 0.06, -0.04], t: PAT.runes, e: 0.55, par: 'mwing',
    }),
    B(0.66, 1.18, 0.09, 0, 0, 0, ROSE, {
      o: [-0.52, -0.44, -0.10], r: [0.06, 0.08, -0.16], e: 0.88, t: PAT.crystal, par: 'mwing',
    }),
    B(0.68, 1.32, 0.09, 0, 0, 0, ROSE_HI, {
      o: [-1.14, -0.48, -0.12], r: [0.06, 0.06, -0.24], e: 1.02, t: PAT.crystal, par: 'mwing',
    }),
    B(0.64, 1.36, 0.09, 0, 0, 0, ALA_HI, {
      o: [-1.72, -0.46, -0.14], r: [0.06, 0.04, -0.32], e: 0.82, t: PAT.crystal, par: 'mwing',
    }),

    // Stage 2: Outer wide horizontal rose-magenta & pearl crystal blades (6 parts/side)
    B(1.74, 0.18, 0.22, -1.96, 0.04, -0.10, ALA2, {
      o: [-0.84, 0, -0.04], r: [0, 0.08, 0.06], t: PAT.plate, a: 'wingA2', ap: 0.9, n: 'mwing2', par: 'mwing',
    }),
    B(2.24, 0.24, 0.09, 0, 0, 0, ROSE_HI, {
      o: [-1.62, 0.04, -0.06], r: [0, 0.06, -0.04], e: 1.15, t: PAT.crystal, par: 'mwing2',
    }),
    B(2.12, 0.26, 0.09, 0, 0, 0, ROSE, {
      o: [-1.48, -0.26, -0.10], r: [0, 0.04, 0.16], e: 0.98, t: PAT.crystal, par: 'mwing2',
    }),
    B(1.92, 0.24, 0.09, 0, 0, 0, ALA_HI, {
      o: [-1.24, -0.56, -0.14], r: [0, 0.02, 0.36], e: 0.9, t: PAT.crystal, par: 'mwing2',
    }),
    B(1.66, 0.22, 0.09, 0, 0, 0, ROSE_D, {
      o: [-0.92, -0.82, -0.16], r: [0, 0, 0.56], e: 0.78, t: PAT.crystal, par: 'mwing2',
    }),
    B(1.36, 0.20, 0.09, 0, 0, 0, ROSE_HI, {
      o: [-0.52, -0.96, -0.18], r: [0, -0.04, 0.78], e: 0.85, t: PAT.crystal, par: 'mwing2',
    }),

    // === PAIR 3: LOWER SERAPH WINGS (~7.8-block span, downward cloak, solar-gold & pale violet) ===
    // Stage 1: Descending gilded cloak spar & prism feathers (4 parts/side)
    B(1.68, 0.20, 0.24, -0.50, -0.38, -0.46, GOLD2, {
      o: [-0.74, -0.38, -0.04], r: [0, 0.12, 0.46], t: PAT.plate, a: 'wingA', ap: 1.8, n: 'lwing', par: 'body',
    }),
    B(0.56, 1.24, 0.09, 0, 0, 0, SOLAR, {
      o: [-0.38, -0.84, -0.10], r: [0.08, 0.10, 0.16], e: 0.95, t: PAT.crystal, par: 'lwing',
    }),
    B(0.58, 1.36, 0.09, 0, 0, 0, VIOLET, {
      o: [-0.88, -1.04, -0.14], r: [0.08, 0.08, 0.24], e: 0.85, t: PAT.crystal, par: 'lwing',
    }),
    B(0.54, 1.34, 0.09, 0, 0, 0, SOLAR_HI, {
      o: [-1.36, -1.16, -0.16], r: [0.08, 0.06, 0.34], e: 1.05, t: PAT.crystal, par: 'lwing',
    }),

    // Stage 2: Lower trailing radiant cloak-plumes (4 parts/side)
    B(1.34, 0.16, 0.20, -1.48, -0.74, -0.10, GOLD, {
      o: [-0.54, -0.34, -0.04], r: [0, 0.12, 0.56], t: PAT.runes, e: 0.55, a: 'wingA2', ap: 1.8, n: 'lwing2', par: 'lwing',
    }),
    B(1.76, 0.24, 0.09, 0, 0, 0, SOLAR_HI, {
      o: [-1.02, -0.76, -0.08], r: [0, 0.08, 0.58], e: 1.12, t: PAT.crystal, par: 'lwing2',
    }),
    B(1.62, 0.22, 0.09, 0, 0, 0, VIOLET_HI, {
      o: [-0.74, -1.06, -0.12], r: [0, 0.06, 0.82], e: 0.92, t: PAT.crystal, par: 'lwing2',
    }),
    B(1.42, 0.20, 0.09, 0, 0, 0, SOLAR, {
      o: [-0.36, -1.24, -0.14], r: [0, 0.04, 1.08], e: 0.88, t: PAT.crystal, par: 'lwing2',
    }),
  ]),

  // ---- Detached Floating Prismatic Wing-Lances (armA / armB; 14 parts) ----
  ...sym([
    // Main floating silver-alabaster lance shaft hovering beside each shoulder
    B(0.18, 0.18, 2.10, -1.68, 0.32, 0.44, ALA1, {
      o: [0, -0.12, 0.16], r: [0.16, 0, 0], t: PAT.plate, a: 'armA', n: 'lance', par: 'body',
    }),
    // Gilded cruciform guard & floating focusing ring
    B(0.56, 0.14, 0.18, 0, 0, 0, GOLD, {
      o: [0, -0.02, 0.72], r: [0.16, 0, 0.7854], t: PAT.runes, e: 0.55, par: 'lance',
    }),
    B(0.38, 0.38, 0.12, 0, 0, 0, GOLD2, {
      o: [0, -0.12, 0.14], r: [0.16, 0, 0.7854], t: PAT.plate, par: 'lance',
    }),
    // Luminous prism core embedded in the lance cradle
    B(0.24, 0.24, 0.62, 0, 0, 0, CYAN_HI, {
      o: [0, -0.08, 0.38], r: [0.16, 0, 0.7854], e: 1.2, t: PAT.crystal, par: 'lance',
    }),
    // Razor white-gold crystal spearhead
    B(0.24, 0.24, 1.08, 0, 0, 0, WHITE, {
      o: [0, 0.10, 1.46], r: [0.16, 0, 0.7854], e: 1.35, t: PAT.crystal, par: 'lance',
    }),
    // Swept dorsal crystal stabilizing fin
    B(0.08, 0.48, 0.72, 0, 0, 0, ROSE_HI, {
      o: [0, 0.14, -0.24], r: [0.16, 0, 0], e: 0.95, t: PAT.crystal, par: 'lance',
    }),
    // Tapered rear gilded counterweight prism
    B(0.16, 0.16, 0.54, 0, 0, 0, SOLAR, {
      o: [0, -0.32, -0.96], r: [0.16, 0, 0.7854], e: 0.9, t: PAT.crystal, par: 'lance',
    }),
  ]),

  // ---- Phase 2 Escalation (ph: [1, 2]): Twin Counter-Rotating Ophanim Crystal Ring Wheels (24 parts) ----
  ...ophanimWheel('ophanim1', 2.38, 0.44, 0.11, 0.15, 'orbitX', 0.85, [ALA_HI, CYAN_HI], [ROSE, CYAN]),
  ...ophanimWheel('ophanim2', 2.76, -0.50, 0.10, 0.14, 'orbitY', -0.78, [GOLD_HI, ROSE_HI], [CYAN, SOLAR]),

  // ---- Phase 3 Escalation (ph: [2, 2]): 12-Blade Rainbow Starburst Bloom + Inter-Wing Light-Blades (18 parts) ----
  // Full 12-blade prismatic starburst wheel blooming radially behind the seraph
  ...ring(12, (c, s, i) => {
    const ang = (i / 12) * TAU;
    const major = i % 2 === 0;
    const dist = major ? 2.28 : 1.88;
    return B(major ? 0.24 : 0.16, major ? 2.18 : 1.56, 0.11, 0, 0.42, -0.68, BLOOM_COLS[i], {
      o: [dist * c, dist * s, 0],
      r: [0, 0, ang - 1.5708],
      e: major ? 1.35 : 1.1,
      t: PAT.crystal,
      a: 'bloom',
      ap: i * 0.32,
      ph: [2, 2],
      par: 'body',
    });
  }),
  // Blazing white-gold seraphic light-blades erupting between all 6 wings
  ...sym([
    B(0.18, 2.35, 0.10, 0, 0.56, -0.52, WHITE, {
      o: [-1.42, 2.12, 0], r: [0, 0, 0.58], e: 1.45, t: PAT.crystal, a: 'bloom', ap: 0.25, ph: [2, 2], par: 'body',
    }),
    B(0.18, 2.18, 0.10, 0, 0.12, -0.56, GOLD_HI, {
      o: [-2.42, 0.62, 0], r: [0, 0, 1.32], e: 1.4, t: PAT.crystal, a: 'bloom', ap: 0.9, ph: [2, 2], par: 'body',
    }),
    B(0.16, 1.96, 0.10, 0, -0.26, -0.54, WHITE, {
      o: [-2.12, -0.88, 0], r: [0, 0, 2.02], e: 1.35, t: PAT.crystal, a: 'bloom', ap: 1.55, ph: [2, 2], par: 'body',
    }),
  ]),
];
