import { B, dark, mixCol, PAT, type Part, ring, sym } from './shared';

// Living Ground passive wildlife, overworld hostiles, and early boss adds.
// Every model stands on y = 0 and faces +z; all coordinates are in blocks.

/** Two-segment articulated arthropod leg pairs (femur -> tibia/tarsus) fanning cleanly from body flanks to y = 0. */
function crawlLegs(
  hx: number, py: number, zs: readonly number[], yaws: readonly number[],
  fLen: number, fPitch: number, fThick: number, tSplay: number, tThick: number,
  cFemur: number, cTibia: number, phaseStep: number,
): Part[] {
  const half: Part[] = [];
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i], ry = yaws[i], cr = Math.cos(ry), sr = Math.sin(ry);
    const legA = i % 2 ? 'legB' : 'legA';
    const ap = i * phaseStep || undefined;
    // femur rises outward along -x rotated by Rz(-fPitch) then Ry(ry)
    const fx = -fLen * Math.cos(fPitch), fy = fLen * Math.sin(fPitch);
    const kx = fx * cr, kz = -fx * sr;
    const kneeY = py + fy;
    // tibia drops from kneeY down to y = 0 while splaying outward by tSplay
    const tLen = kneeY / Math.cos(tSplay);
    const tx = -tLen * 0.5 * Math.sin(tSplay), ty = -tLen * 0.5 * Math.cos(tSplay);
    const name = 'cl' + i;
    half.push(
      B(fLen, fThick, fThick * 1.05, -hx, py, z, cFemur, { o: [kx * 0.5, fy * 0.5, kz * 0.5], r: [0, ry, -fPitch], t: PAT.chitin, a: legA, n: name, ap }),
      B(tThick, tLen, tThick, kx, fy, kz, cTibia, { o: [tx * cr, ty, -tx * sr], r: [0, ry, -tSplay], t: PAT.chitin, a: 'crawlerA', par: name, ap: (i * 2.1) || undefined }),
    );
  }
  return sym(half);
}

// ---- 1. Sheep (woolback, hw=0.42, h=1.1) ----
function woolback(): Part[] {
  const WOOL = 0xeee8d8, WOOL_HI = 0xf8f4ea, WOOL_SH = 0xd6cdb6, FACE = 0x46362c, HOOF = 0x281e18, HORN = 0xd8c69c, HORN2 = 0xb8a378, EAR_IN = 0x6e4e42;
  return [
    // Lush multi-tiered fleece torso
    B(0.74, 0.54, 1.02, 0, 0.72, -0.02, WOOL, { t: PAT.blotches, a: 'breath' }),
    B(0.62, 0.16, 0.86, 0, 1.02, -0.04, WOOL_HI, { t: PAT.blotches, a: 'breath' }),
    B(0.60, 0.14, 0.84, 0, 0.46, -0.02, WOOL_SH, { t: PAT.blotches, a: 'breath' }),
    B(0.58, 0.40, 0.18, 0, 0.74, -0.54, WOOL, { t: PAT.blotches, a: 'breath' }),
    // Thick wool ruff collar
    B(0.66, 0.46, 0.24, 0, 0.78, 0.50, WOOL_HI, { t: PAT.blotches, a: 'breath' }),
    B(0.50, 0.18, 0.22, 0, 1.02, 0.44, WOOL_HI, { t: PAT.blotches, a: 'breath' }),
    ...sym([
      B(0.13, 0.36, 0.78, -0.39, 0.73, -0.02, WOOL_SH, { t: PAT.blotches, a: 'breath' }),
      // 2-segment articulated legs with wool cuffs and dark hooves
      B(0.13, 0.24, 0.14, -0.23, 0.46, 0.34, FACE, { o: [0, -0.11, 0], a: 'legA', n: 'fl' }),
      B(0.19, 0.13, 0.20, 0, 0, 0, WOOL_SH, { o: [0, -0.03, 0], t: PAT.blotches, par: 'fl' }),
      B(0.10, 0.20, 0.11, 0, -0.22, 0, FACE, { o: [0, -0.09, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.115, 0.08, 0.135, 0, 0, 0, HOOF, { o: [0, -0.20, 0.015], par: 'flk' }),
      B(0.14, 0.24, 0.16, -0.23, 0.46, -0.36, FACE, { o: [0, -0.11, 0], a: 'legB', n: 'hl' }),
      B(0.20, 0.14, 0.22, 0, 0, 0, WOOL_SH, { o: [0, -0.03, 0], t: PAT.blotches, par: 'hl' }),
      B(0.10, 0.20, 0.11, 0, -0.22, 0, FACE, { o: [0, -0.09, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.115, 0.08, 0.135, 0, 0, 0, HOOF, { o: [0, -0.20, 0.015], par: 'hlk' }),
    ]),
    // Sculpted dark head with wool crown, tapered snout, spiral ram horns, and flapping ears
    B(0.34, 0.34, 0.36, 0, 0.90, 0.66, FACE, { a: 'head', n: 'head' }),
    B(0.36, 0.13, 0.34, 0, 0, 0, WOOL_HI, { o: [0, 0.20, -0.03], t: PAT.blotches, par: 'head' }),
    B(0.22, 0.19, 0.20, 0, 0, 0, dark(FACE, 0.85), { o: [0, -0.06, 0.24], par: 'head' }),
    B(0.14, 0.09, 0.06, 0, 0, 0, HOOF, { o: [0, -0.03, 0.35], par: 'head' }),
    B(0.16, 0.07, 0.16, 0, 0, 0, dark(FACE, 0.78), { o: [0, -0.15, 0.18], par: 'head' }),
    ...sym([
      // Eyes
      B(0.035, 0.06, 0.06, 0, 0, 0, 0x16141c, { o: [-0.172, 0.04, 0.11], par: 'head' }),
      B(0.03, 0.03, 0.03, 0, 0, 0, 0xe8e4dc, { o: [-0.174, 0.055, 0.13], par: 'head' }),
      // Flapping ears
      B(0.17, 0.07, 0.11, -0.16, 0.06, -0.02, FACE, { o: [-0.09, -0.03, 0], r: [0, 0.15, 0.42], a: 'earA', par: 'head', n: 'ear' }),
      B(0.11, 0.03, 0.07, 0, 0, 0, EAR_IN, { o: [-0.09, -0.05, 0.02], r: [0, 0.15, 0.42], par: 'ear' }),
      // Curly 3-segment spiral ram horns
      B(0.08, 0.16, 0.08, 0, 0, 0, HORN, { o: [-0.17, 0.18, -0.02], r: [-0.35, 0.18, 0.65], t: PAT.bands, par: 'head' }),
      B(0.07, 0.16, 0.07, 0, 0, 0, HORN2, { o: [-0.27, 0.13, -0.13], r: [-1.05, 0.25, 0.28], t: PAT.bands, par: 'head' }),
      B(0.06, 0.14, 0.06, 0, 0, 0, HORN, { o: [-0.27, -0.01, -0.05], r: [0.75, 0.2, -0.22], par: 'head' }),
    ]),
    // Fluffy stub tail
    B(0.16, 0.20, 0.14, 0, 0.72, -0.58, WOOL_HI, { o: [0, -0.07, -0.06], r: [0.42, 0, 0], t: PAT.blotches, a: 'tail' }),
  ];
}

// ---- 2. Grouse (gobblet, hw=0.25, h=0.6) ----
function gobblet(): Part[] {
  const RUSSET = 0xa85e32, CHEST = 0x864422, CREAM = 0xdfd0b4, DARK = 0x522c18, HEAD = 0xcab494, COMB = 0xd4382c, BEAK = 0xf0a62e, BEAK2 = 0xc97b18, LEG = 0xdc942a;
  return [
    // Plump game-bird body
    B(0.32, 0.28, 0.40, 0, 0.33, -0.01, RUSSET, { t: PAT.plumes, a: 'breath' }),
    B(0.26, 0.21, 0.16, 0, 0.30, 0.16, CREAM, { t: PAT.bands, a: 'breath' }),
    B(0.26, 0.08, 0.32, 0, 0.47, -0.03, CHEST, { t: PAT.plumes, a: 'breath' }),
    B(0.22, 0.18, 0.14, 0, 0.34, -0.23, CHEST, { t: PAT.plumes, a: 'breath' }),
    // Ruffed neck and alert bobbing head
    B(0.16, 0.16, 0.16, 0, 0.42, 0.15, HEAD, { o: [0, 0.08, 0.03], r: [0.18, 0, 0], t: PAT.plumes, a: 'neck', n: 'neck' }),
    B(0.22, 0.09, 0.20, 0, 0, 0, CREAM, { o: [0, 0.02, 0.01], t: PAT.bands, par: 'neck' }),
    B(0.16, 0.15, 0.18, 0, 0.18, 0.05, HEAD, { a: 'head', par: 'neck', n: 'head' }),
    B(0.055, 0.085, 0.12, 0, 0, 0, COMB, { o: [0, 0.10, -0.02], r: [-0.32, 0, 0], par: 'head' }),
    B(0.045, 0.07, 0.05, 0, 0, 0, COMB, { o: [0, -0.085, 0.08], par: 'head' }),
    // Two-part beak
    B(0.06, 0.045, 0.10, 0, 0, 0, BEAK, { o: [0, 0.0, 0.13], par: 'head' }),
    B(0.048, 0.03, 0.08, 0, 0, 0, BEAK2, { o: [0, -0.035, 0.11], par: 'head' }),
    // Fanned barred tail feathers
    B(0.09, 0.04, 0.22, 0, 0.38, -0.26, DARK, { o: [0, 0.06, -0.10], r: [0.55, 0, 0], t: PAT.bands, a: 'tail', n: 'tail' }),
    ...sym([
      // Eyes and crimson grouse brow
      B(0.03, 0.045, 0.045, 0, 0, 0, 0x101018, { o: [-0.082, 0.02, 0.04], par: 'head' }),
      B(0.03, 0.022, 0.065, 0, 0, 0, COMB, { o: [-0.08, 0.055, 0.04], par: 'head' }),
      // Folded layered flank wings
      B(0.07, 0.18, 0.30, -0.16, 0.36, 0.03, CHEST, { o: [-0.03, -0.02, -0.04], r: [-0.12, -0.08, 0], t: PAT.plumes, a: 'wingA', k: 0.16, n: 'wg' }),
      B(0.05, 0.11, 0.16, 0, 0, 0, DARK, { o: [-0.035, -0.05, -0.18], r: [-0.24, -0.1, 0], t: PAT.bands, par: 'wg' }),
      // Fanned side tail feathers
      B(0.08, 0.035, 0.21, 0, 0, 0, RUSSET, { o: [-0.07, 0.055, -0.09], r: [0.48, 0.36, 0.22], t: PAT.bands, par: 'tail' }),
      B(0.075, 0.035, 0.18, 0, 0, 0, DARK, { o: [-0.13, 0.04, -0.07], r: [0.40, 0.68, 0.38], t: PAT.bands, par: 'tail' }),
      // Articulated bird legs and splayed toes
      B(0.08, 0.10, 0.09, -0.08, 0.21, -0.01, CHEST, { o: [0, -0.04, 0], t: PAT.plumes, a: 'legA', n: 'lg' }),
      B(0.035, 0.11, 0.035, 0, -0.09, 0, LEG, { o: [0, -0.055, 0], a: 'shinA', par: 'lg', n: 'sh' }),
      B(0.024, 0.02, 0.09, 0, 0, 0, LEG, { o: [0, -0.11, 0.045], par: 'sh' }),
      B(0.022, 0.02, 0.075, 0, 0, 0, LEG, { o: [-0.032, -0.11, 0.035], r: [0, -0.45, 0], par: 'sh' }),
      B(0.022, 0.02, 0.075, 0, 0, 0, LEG, { o: [0.032, -0.11, 0.035], r: [0, 0.45, 0], par: 'sh' }),
      B(0.022, 0.02, 0.05, 0, 0, 0, BEAK2, { o: [0, -0.11, -0.03], par: 'sh' }),
    ]),
  ];
}

// ---- 3. Boar (burrowhog, hw=0.4, h=0.85) ----
function burrowhog(): Part[] {
  const HIDE = 0x62422e, HIDE2 = 0x765238, MANE = 0x362216, SNOUT = 0x9c7258, NOSTRIL = 0x362018, TUSK = 0xefe8d4, HOOF = 0x241812;
  return [
    // Stocky sloped boar torso
    B(0.66, 0.50, 0.52, 0, 0.56, 0.20, HIDE, { t: PAT.streaks, a: 'breath' }),
    B(0.60, 0.46, 0.44, 0, 0.53, -0.12, HIDE, { t: PAT.streaks, a: 'breath' }),
    B(0.52, 0.40, 0.34, 0, 0.50, -0.38, dark(HIDE, 0.88), { t: PAT.streaks, a: 'breath' }),
    // Spiky dorsal ridge mane
    B(0.14, 0.14, 0.22, 0, 0.84, 0.34, MANE, { r: [-0.28, 0, 0], t: PAT.streaks }),
    B(0.14, 0.15, 0.22, 0, 0.83, 0.14, MANE, { r: [-0.30, 0, 0], t: PAT.streaks }),
    B(0.12, 0.13, 0.20, 0, 0.78, -0.08, MANE, { r: [-0.32, 0, 0], t: PAT.streaks }),
    B(0.10, 0.11, 0.18, 0, 0.72, -0.28, MANE, { r: [-0.35, 0, 0], t: PAT.streaks }),
    // Heavy sculpted head, snout, nostrils, jaw
    B(0.44, 0.38, 0.38, 0, 0.56, 0.48, HIDE2, { o: [0, 0.04, 0.08], t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.40, 0.09, 0.26, 0, 0, 0, MANE, { o: [0, 0.20, 0.12], t: PAT.streaks, par: 'head' }),
    B(0.28, 0.22, 0.22, 0, 0, 0, mixCol(HIDE2, SNOUT, 0.4), { o: [0, -0.03, 0.30], r: [0.22, 0, 0], par: 'head' }),
    B(0.24, 0.18, 0.08, 0, 0, 0, SNOUT, { o: [0, -0.07, 0.42], par: 'head' }),
    B(0.26, 0.09, 0.26, 0, 0, 0, dark(HIDE, 0.82), { o: [0, -0.15, 0.22], par: 'head' }),
    // Flicking tasseled tail
    B(0.05, 0.22, 0.05, 0, 0.58, -0.54, MANE, { o: [0, -0.07, -0.08], r: [0.68, 0, 0], a: 'tail', n: 'tail' }),
    B(0.09, 0.12, 0.09, 0, 0, 0, dark(MANE, 0.8), { o: [0, -0.16, -0.17], r: [0.50, 0, 0], t: PAT.streaks, par: 'tail' }),
    ...sym([
      // Nostrils and deep-set eyes
      B(0.045, 0.055, 0.03, 0, 0, 0, NOSTRIL, { o: [-0.055, -0.06, 0.46], par: 'head' }),
      B(0.05, 0.06, 0.06, 0, 0, 0, 0x1c1410, { o: [-0.20, 0.08, 0.20], par: 'head' }),
      // Curved 2-segment ivory tusks
      B(0.055, 0.14, 0.055, 0, 0, 0, TUSK, { o: [-0.14, -0.10, 0.32], r: [0.35, -0.28, 0.55], par: 'head' }),
      B(0.045, 0.13, 0.045, 0, 0, 0, 0xfaf6ea, { o: [-0.19, 0.01, 0.37], r: [0.18, -0.2, -0.18], par: 'head' }),
      // Alert notched ears
      B(0.10, 0.16, 0.06, -0.19, 0.20, 0.02, MANE, { o: [-0.05, 0.07, -0.01], r: [-0.20, 0.20, 0.45], a: 'earA', par: 'head', n: 'ear' }),
      B(0.06, 0.10, 0.03, 0, 0, 0, SNOUT, { o: [-0.05, 0.06, 0.02], r: [-0.20, 0.20, 0.45], par: 'ear' }),
      // 2-segment trotting legs with dark hooves
      B(0.15, 0.19, 0.16, -0.22, 0.34, 0.32, dark(HIDE, 0.8), { o: [0, -0.08, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.11, 0.14, 0.12, 0, -0.16, 0, MANE, { o: [0, -0.06, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.12, 0.07, 0.14, 0, 0, 0, HOOF, { o: [0, -0.145, 0.015], par: 'flk' }),
      B(0.15, 0.19, 0.17, -0.20, 0.34, -0.36, dark(HIDE, 0.78), { o: [0, -0.08, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.11, 0.14, 0.12, 0, -0.16, 0, MANE, { o: [0, -0.06, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.12, 0.07, 0.14, 0, 0, 0, HOOF, { o: [0, -0.145, 0.015], par: 'hlk' }),
    ]),
  ];
}

// ---- 4. Hare (dune_skipper, hw=0.3, h=0.4) ----
function duneSkipper(): Part[] {
  const SAND = 0xd4b26a, CREAM = 0xeee0bc, TAWNY = 0xb8924a, EAR_TIP = 0x4e3c28, PINK = 0xe2a89e, NOSE = 0xd88480, PUFF = 0xf6f2e8;
  return [
    // Sleek arched desert hare body
    B(0.28, 0.20, 0.44, 0, 0.24, -0.02, SAND, { r: [-0.12, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.22, 0.13, 0.36, 0, 0.16, 0.04, CREAM, { t: PAT.streaks, a: 'breath' }),
    B(0.30, 0.22, 0.24, 0, 0.23, -0.20, TAWNY, { t: PAT.streaks, a: 'breath' }),
    // Head, twitchy nose, bright eyes, tall swept desert ears
    B(0.20, 0.17, 0.22, 0, 0.31, 0.22, SAND, { o: [0, 0.02, 0.04], t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.12, 0.10, 0.10, 0, 0, 0, CREAM, { o: [0, -0.02, 0.17], par: 'head' }),
    B(0.055, 0.04, 0.035, 0, 0, 0, NOSE, { o: [0, -0.005, 0.225], par: 'head' }),
    // Cotton puff tail
    B(0.11, 0.11, 0.11, 0, 0.24, -0.32, PUFF, { o: [0, 0.03, -0.05], t: PAT.blotches, a: 'tail', n: 'tail' }),
    B(0.08, 0.08, 0.08, 0, 0, 0, CREAM, { o: [0, 0.06, -0.09], par: 'tail' }),
    ...sym([
      B(0.035, 0.055, 0.055, 0, 0, 0, 0x121018, { o: [-0.10, 0.04, 0.07], par: 'head' }),
      B(0.025, 0.025, 0.025, 0, 0, 0, 0xf8f6f0, { o: [-0.102, 0.055, 0.082], par: 'head' }),
      // Tall expressive swept jackrabbit ears
      B(0.065, 0.26, 0.045, -0.06, 0.10, -0.02, SAND, { o: [-0.03, 0.13, -0.05], r: [-0.42, 0.12, 0.22], t: PAT.streaks, a: 'earA', par: 'head', n: 'ear' }),
      B(0.04, 0.19, 0.02, 0, 0, 0, PINK, { o: [-0.03, 0.12, -0.032], r: [-0.42, 0.12, 0.22], par: 'ear' }),
      B(0.055, 0.07, 0.04, 0, 0, 0, EAR_TIP, { o: [-0.06, 0.25, -0.105], r: [-0.42, 0.12, 0.22], par: 'ear' }),
      // Agile forelegs
      B(0.065, 0.11, 0.07, -0.10, 0.17, 0.16, TAWNY, { o: [0, -0.05, 0], a: 'legA', n: 'fl' }),
      B(0.06, 0.08, 0.09, 0, -0.09, 0, CREAM, { o: [0, -0.04, 0.02], a: 'shinA', par: 'fl' }),
      // Arched crouching hind haunches (folded like a real hare)
      B(0.095, 0.18, 0.13, -0.14, 0.21, -0.18, TAWNY, { o: [0, -0.05, 0.04], r: [-0.55, 0, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.065, 0.12, 0.07, 0, -0.13, -0.05, SAND, { o: [0, -0.02, 0.05], r: [0.75, 0, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.075, 0.05, 0.20, 0, 0, 0, CREAM, { o: [0, -0.055, 0.12], par: 'hlk' }),
    ]),
  ];
}

// ---- 5. Fish (glimmerfin, hw=0.2, h=0.3) ----
function glimmerfin(): Part[] {
  const BACK = 0x3a94ba, FLANK = 0x64bedd, BELLY = 0xdcf0f6, FIN = 0x8ce2e8, FIN_D = 0x286a8a, HEAD = 0x52accb, IRIS = 0xe8c854;
  return [
    // Iridescent scaled body
    B(0.14, 0.20, 0.32, 0, 0.16, 0.02, FLANK, { t: PAT.scales, a: 'breath' }),
    B(0.10, 0.06, 0.30, 0, 0.26, 0.0, BACK, { t: PAT.scales, a: 'breath' }),
    B(0.11, 0.07, 0.28, 0, 0.06, 0.03, BELLY, { t: PAT.scales, a: 'breath' }),
    // Tapered head and mouth
    B(0.12, 0.16, 0.14, 0, 0.16, 0.23, HEAD, { t: PAT.scales }),
    B(0.09, 0.10, 0.07, 0, 0.15, 0.32, BACK, { t: PAT.scales }),
    B(0.07, 0.035, 0.05, 0, 0.10, 0.33, BELLY),
    // Shimmering dorsal and adipose fins
    B(0.025, 0.11, 0.22, 0, 0.31, -0.02, FIN, { r: [-0.25, 0, 0], t: PAT.streaks, e: 0.2 }),
    B(0.02, 0.05, 0.07, 0, 0.26, -0.16, FIN_D, { r: [-0.35, 0, 0] }),
    // Articulated S-curve swimming tail (tail -> tail2)
    B(0.08, 0.13, 0.18, 0, 0.16, -0.14, HEAD, { o: [0, 0, -0.09], t: PAT.scales, a: 'tail', n: 'tail' }),
    B(0.02, 0.06, 0.09, 0, 0, 0, FIN_D, { o: [0, -0.08, -0.05], r: [0.35, 0, 0], par: 'tail' }),
    B(0.025, 0.08, 0.19, 0, 0, -0.17, FIN_D, { o: [0, 0.06, -0.09], r: [0.42, 0, 0], t: PAT.streaks, a: 'tail2', par: 'tail', n: 'tail2' }),
    B(0.025, 0.08, 0.19, 0, 0, 0, FIN_D, { o: [0, -0.06, -0.09], r: [-0.42, 0, 0], t: PAT.streaks, par: 'tail2' }),
    B(0.02, 0.10, 0.10, 0, 0, 0, FIN, { o: [0, 0, -0.05], e: 0.25, par: 'tail2' }),
    ...sym([
      // Gill plates, shimmering lateral stripe, golden eyes, ventral fins, fluttering pectoral fins
      B(0.03, 0.13, 0.07, -0.07, 0.15, 0.16, BACK, { r: [0, 0.18, 0], t: PAT.scales }),
      B(0.02, 0.04, 0.26, -0.072, 0.17, 0.01, FIN, { e: 0.2, t: PAT.scales, a: 'breath' }),
      B(0.03, 0.055, 0.055, -0.062, 0.19, 0.24, IRIS),
      B(0.034, 0.032, 0.032, -0.064, 0.19, 0.245, 0x10141c),
      B(0.025, 0.06, 0.09, -0.04, 0.04, 0.02, FIN, { r: [0.30, 0, 0.45] }),
      B(0.025, 0.09, 0.14, -0.075, 0.12, 0.11, FIN, { o: [-0.05, -0.01, -0.05], r: [0.10, 0.55, 0.35], t: PAT.streaks, e: 0.15, a: 'finA' }),
    ]),
  ];
}

// ---- 6. Tama (gloomshade, hw=0.3, h=1.8, FACELESS: no par, no s[2]=0.04, no 0xc8a0ff) ----
function gloomshade(): Part[] {
  const CLOAK = 0x241e38, CORE = 0x161224, TATTER = 0x362d54, TRIM = 0x4c426e, HEAD = 0x2a2342, HOOD = 0x201a34;
  return [
    // Layered hunched shadow-cloak torso and ribs
    B(0.38, 0.56, 0.26, 0, 1.04, 0, CORE, { t: PAT.streaks }),
    B(0.56, 0.24, 0.34, 0, 1.28, 0.02, CLOAK, { r: [0.14, 0, 0], t: PAT.streaks }),
    B(0.44, 0.38, 0.08, 0, 1.06, 0.15, CLOAK, { t: PAT.streaks }),
    B(0.42, 0.12, 0.30, 0, 0.76, 0, CORE, { t: PAT.bands }),
    // Asymmetrical hunched ragged shoulders
    B(0.24, 0.18, 0.30, -0.34, 1.32, 0.0, TATTER, { r: [0.10, 0, 0.28], t: PAT.streaks }),
    B(0.22, 0.14, 0.28, 0.33, 1.27, 0.02, CLOAK, { r: [0.10, 0, -0.22], t: PAT.streaks }),
    // Smooth faceless head (no `o`) + draped hood sweeping behind
    B(0.36, 0.38, 0.36, 0, 1.54, 0.04, HEAD, { t: PAT.streaks, a: 'head' }),
    B(0.42, 0.11, 0.42, 0, 1.54, 0.04, HOOD, { o: [0, 0.21, -0.03], t: PAT.streaks, a: 'head' }),
    B(0.34, 0.32, 0.16, 0, 1.54, 0.04, HOOD, { o: [0, 0.10, -0.24], r: [-0.45, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.22, 0.24, 0.12, 0, 1.54, 0.04, TATTER, { o: [0, 0.24, -0.34], r: [-0.85, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.44, 0.10, 0.36, 0, 1.54, 0.04, TATTER, { o: [0, -0.19, -0.04], t: PAT.streaks, a: 'head' }),
    // Flowing shredded cloak tails
    B(0.44, 0.96, 0.06, 0, 1.30, -0.16, CLOAK, { o: [0, -0.48, -0.02], t: PAT.streaks, a: 'cape' }),
    B(0.14, 0.56, 0.06, 0, 0.82, -0.19, TATTER, { o: [0, -0.28, -0.02], t: PAT.streaks, a: 'tendril' }),
    B(0.14, 0.40, 0.06, 0, 0.74, 0.14, TATTER, { o: [0, -0.20, 0], t: PAT.streaks, a: 'tendril', ap: 2.3 }),
    ...sym([
      // Ghostly rib inlays along chest flanks
      B(0.06, 0.05, 0.12, -0.20, 1.15, 0.08, TRIM),
      B(0.06, 0.05, 0.12, -0.19, 1.03, 0.08, TRIM),
      B(0.06, 0.05, 0.12, -0.18, 0.91, 0.08, TRIM),
      // Side hood cowl drapes (behind front face)
      B(0.07, 0.36, 0.34, 0, 1.54, 0.04, CLOAK, { o: [-0.21, 0.02, -0.02], t: PAT.streaks, a: 'head' }),
      // Side shredded cloak ribbons
      B(0.11, 0.52, 0.06, -0.18, 0.86, -0.17, mixCol(CLOAK, TATTER, 0.6), { o: [0, -0.26, -0.02], t: PAT.streaks, a: 'tendril', ap: 1.4 }),
      // Long clawed shadow arms (shared pivot, no par)
      B(0.16, 0.46, 0.16, -0.36, 1.24, 0.02, CLOAK, { o: [0, -0.22, 0], t: PAT.streaks, a: 'armA' }),
      B(0.12, 0.38, 0.07, -0.36, 1.24, 0.02, TATTER, { o: [-0.03, -0.34, -0.07], r: [0.12, 0, 0.08], t: PAT.streaks, a: 'armA' }),
      B(0.12, 0.36, 0.12, -0.36, 1.24, 0.02, CORE, { o: [0, -0.58, 0.04], r: [-0.14, 0, 0], a: 'armA' }),
      B(0.035, 0.18, 0.05, -0.36, 1.24, 0.02, TRIM, { o: [-0.04, -0.82, 0.08], r: [-0.15, 0, 0.12], a: 'armA' }),
      B(0.035, 0.20, 0.05, -0.36, 1.24, 0.02, TRIM, { o: [0.01, -0.84, 0.10], r: [-0.18, 0, -0.05], a: 'armA' }),
      // Tapered shadow legs
      B(0.17, 0.42, 0.17, -0.13, 0.74, 0, CORE, { o: [0, -0.20, 0], t: PAT.streaks, a: 'legA' }),
      B(0.13, 0.38, 0.16, -0.13, 0.74, 0, dark(CORE, 0.8), { o: [0, -0.55, 0.02], a: 'legA' }),
    ]),
  ];
}

// ---- 7. Kantak (thornling, hw=0.3, h=1.0, FACELESS: no par, no s[2]=0.04, no 0xffe06a) ----
function thornling(): Part[] {
  const MOSS = 0x528234, LEAF = 0x6ca442, SEPAL = 0x3c6b26, BARK = 0x583c22, ROOT = 0x422b18, THORN = 0x3a2016, PETAL = 0xe2452f, PETAL_D = 0xb42a20;
  return [
    // Twisted bark torso with mossy wrap and back spines
    B(0.38, 0.34, 0.26, 0, 0.57, 0, BARK, { t: PAT.streaks }),
    B(0.42, 0.22, 0.29, 0, 0.62, 0.01, MOSS, { t: PAT.blotches }),
    B(0.34, 0.10, 0.26, 0, 0.42, 0, ROOT, { t: PAT.streaks }),
    B(0.055, 0.14, 0.055, 0, 0.72, -0.15, THORN, { r: [-0.72, 0, 0] }),
    B(0.055, 0.14, 0.055, 0, 0.58, -0.16, THORN, { r: [-0.80, 0, 0] }),
    B(0.05, 0.12, 0.05, 0, 0.46, -0.15, THORN, { r: [-0.85, 0, 0] }),
    // Smooth mossy faceless head at y = 0.875 (matches elder_thorn buds) + sculpted crimson flower crown
    B(0.28, 0.25, 0.28, 0, 0.875, 0, 0x649440, { t: PAT.blotches, a: 'head' }),
    B(0.32, 0.06, 0.30, 0, 0.875, 0, SEPAL, { o: [0, 0.125, -0.02], t: PAT.blotches, a: 'head' }),
    B(0.12, 0.08, 0.12, 0, 0.875, 0, SEPAL, { o: [0, 0.18, -0.02], a: 'head' }),
    B(0.10, 0.17, 0.10, 0, 0.875, 0, PETAL, { o: [0, 0.27, -0.02], a: 'head' }),
    B(0.11, 0.13, 0.06, 0, 0.875, 0, PETAL_D, { o: [0, 0.25, -0.09], r: [-0.45, 0, 0], a: 'head' }),
    B(0.11, 0.12, 0.06, 0, 0.875, 0, PETAL, { o: [0, 0.24, 0.05], r: [0.42, 0, 0], a: 'head' }),
    ...sym([
      // Side flower petals and flared leaf sepals (o[2] well behind front face)
      B(0.06, 0.13, 0.11, 0, 0.875, 0, PETAL, { o: [-0.075, 0.25, -0.02], r: [0, 0, 0.48], a: 'head' }),
      B(0.14, 0.05, 0.09, 0, 0.875, 0, LEAF, { o: [-0.14, 0.16, -0.03], r: [0, 0, 0.60], a: 'head' }),
      // Mossy shoulder leaf fronds
      B(0.22, 0.07, 0.24, -0.24, 0.72, 0, LEAF, { r: [0, 0, 0.35], t: PAT.blotches }),
      B(0.16, 0.06, 0.18, -0.20, 0.76, -0.02, SEPAL, { r: [-0.20, 0, 0.55], t: PAT.blotches }),
      // Prickly bramble arms
      B(0.12, 0.34, 0.12, -0.26, 0.70, 0, BARK, { o: [0, -0.16, 0], t: PAT.streaks, a: 'armA' }),
      B(0.15, 0.09, 0.15, -0.26, 0.70, 0, MOSS, { o: [0, -0.08, 0], t: PAT.blotches, a: 'armA' }),
      B(0.05, 0.10, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.08, -0.16, 0], r: [0, 0, 0.72], a: 'armA' }),
      B(0.05, 0.09, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.07, -0.27, 0.03], r: [0.20, 0, 0.82], a: 'armA' }),
      // Woody root-legs and splayed root-feet
      B(0.14, 0.38, 0.14, -0.11, 0.40, 0, BARK, { o: [0, -0.19, 0], t: PAT.streaks, a: 'legA' }),
      B(0.16, 0.06, 0.18, -0.11, 0.40, 0, ROOT, { o: [-0.02, -0.37, 0.05], a: 'legA' }),
    ]),
  ];
}

// ---- 8. Kinva (gelcap, hw=0.4, h=0.7) ----
function gelcap(): Part[] {
  const JELLY = 0x6cd298, JELLY_D = 0x52ba82, CORE = 0x9cf8a8, BUB = 0xc8ffe0, CAP = 0xd85848, CAP_D = 0xb43e32, CAP_HI = 0xe46c5a, SPOT = 0xf4ebd6, GILL = 0xe6d8be, GILL_D = 0xd0be9e;
  return [
    // Squishy translucent-feel mushroom jelly body
    B(0.62, 0.14, 0.62, 0, 0.07, 0, JELLY_D, { t: PAT.blotches, a: 'squash' }),
    B(0.54, 0.38, 0.54, 0, 0.30, 0, JELLY, { t: PAT.blotches, a: 'squash' }),
    // Inner suspended glowing nucleus and floating bubbles
    B(0.24, 0.20, 0.24, 0, 0.28, 0.02, CORE, { r: [0.30, 0.62, 0.20], e: 0.85, a: 'pulse' }),
    B(0.08, 0.08, 0.08, -0.16, 0.18, 0.14, BUB, { e: 0.45, a: 'squash' }),
    B(0.07, 0.07, 0.07, 0.18, 0.36, 0.08, BUB, { e: 0.45, a: 'squash' }),
    B(0.07, 0.07, 0.07, -0.12, 0.38, -0.14, BUB, { e: 0.45, a: 'squash' }),
    // Cute mouth dimple
    B(0.09, 0.04, 0.04, 0, 0.21, 0.27, 0x347c52, { a: 'squash' }),
    // Pale underside mushroom gills
    B(0.66, 0.07, 0.66, 0, 0.51, 0, GILL, { t: PAT.streaks, a: 'squash' }),
    B(0.72, 0.04, 0.10, 0, 0.50, 0, GILL_D, { a: 'squash' }),
    B(0.10, 0.04, 0.72, 0, 0.50, 0, GILL_D, { a: 'squash' }),
    // Domed 3-tier coral-red mushroom cap
    B(0.84, 0.11, 0.84, 0, 0.57, 0, CAP_D, { t: PAT.blotches, a: 'squash' }),
    B(0.74, 0.14, 0.74, 0, 0.66, 0, CAP, { t: PAT.blotches, a: 'squash' }),
    B(0.48, 0.10, 0.48, 0, 0.75, 0, CAP_HI, { t: PAT.blotches, a: 'squash' }),
    // Cream mushroom cap spots
    B(0.13, 0.04, 0.13, 0, 0.80, 0.04, SPOT, { a: 'squash' }),
    B(0.12, 0.05, 0.12, 0.04, 0.70, 0.32, SPOT, { a: 'squash' }),
    B(0.11, 0.05, 0.11, -0.06, 0.70, -0.32, SPOT, { a: 'squash' }),
    ...sym([
      // Expressive glossy eyes with specular highlights
      B(0.09, 0.11, 0.04, -0.13, 0.31, 0.27, 0x16141e, { a: 'squash' }),
      B(0.035, 0.035, 0.045, -0.11, 0.34, 0.275, 0xffffff, { a: 'squash' }),
      // Symmetrical cap spots
      B(0.12, 0.05, 0.12, -0.28, 0.68, 0.16, SPOT, { a: 'squash' }),
      B(0.10, 0.05, 0.10, -0.32, 0.60, -0.20, SPOT, { a: 'squash' }),
    ]),
  ];
}

// ---- 9. Kaddam (bog_lurker, hw=0.4, h=1.5, FACELESS: no par, no s[2]=0.04, no 0xb8ff6a) ----
function bogLurker(): Part[] {
  const MUD = 0x444c2e, MIRE = 0x2e341e, MOSS = 0x4e6e2e, LICHEN = 0x648a38, ROOT = 0x5a462c, WEED = 0x3a5424, LILY = 0x3c7834, REED = 0x527a30, CAT = 0x6a4424;
  return [
    // Hulking swamp-mud torso with moss mantle and gnarled root ribs
    B(0.66, 0.50, 0.44, 0, 0.88, 0, MUD, { t: PAT.blotches }),
    B(0.74, 0.24, 0.48, 0, 1.12, -0.02, MOSS, { t: PAT.blotches }),
    B(0.56, 0.18, 0.38, 0, 0.60, 0, MIRE, { t: PAT.blotches }),
    B(0.54, 0.34, 0.18, 0, 0.98, -0.26, MOSS, { t: PAT.blotches }),
    B(0.58, 0.07, 0.08, 0, 1.02, 0.21, ROOT, { t: PAT.streaks }),
    B(0.54, 0.07, 0.08, 0, 0.88, 0.21, ROOT, { t: PAT.streaks }),
    B(0.48, 0.07, 0.08, 0, 0.74, 0.20, ROOT, { t: PAT.streaks }),
    // Hanging swamp-weed vine down center back
    B(0.09, 0.54, 0.06, 0, 1.10, -0.36, WEED, { o: [0, -0.27, 0], t: PAT.streaks, a: 'tendril' }),
    // Smooth mossy faceless head + lily-pad & cattail reed crest (all behind front face)
    B(0.38, 0.34, 0.36, 0, 1.30, 0.08, 0x4e5c32, { t: PAT.blotches, a: 'head' }),
    B(0.44, 0.06, 0.40, 0, 1.30, 0.08, LILY, { o: [0, 0.18, -0.02], t: PAT.blotches, a: 'head' }),
    B(0.26, 0.05, 0.24, 0, 1.30, 0.08, LICHEN, { o: [0.10, 0.20, -0.08], r: [0, 0.40, 0], t: PAT.blotches, a: 'head' }),
    B(0.05, 0.34, 0.05, 0, 1.30, 0.08, REED, { o: [-0.12, 0.30, -0.10], r: [-0.20, 0, 0.18], a: 'head' }),
    B(0.08, 0.14, 0.08, 0, 1.30, 0.08, CAT, { o: [-0.14, 0.38, -0.12], r: [-0.20, 0, 0.18], t: PAT.streaks, a: 'head' }),
    B(0.05, 0.28, 0.05, 0, 1.30, 0.08, REED, { o: [0.13, 0.27, -0.12], r: [-0.30, 0, -0.22], a: 'head' }),
    ...sym([
      // Wide moss-draped shoulders
      B(0.28, 0.24, 0.32, -0.44, 1.10, 0.02, MUD, { t: PAT.blotches }),
      B(0.30, 0.09, 0.34, -0.44, 1.23, 0.02, LICHEN, { t: PAT.blotches }),
      // Hanging back swamp-weed vines
      B(0.08, 0.48, 0.06, -0.22, 1.08, -0.34, WEED, { o: [0, -0.24, 0], t: PAT.streaks, a: 'tendril', ap: 1.3 }),
      // Long heavy mire arms with draped weeds
      B(0.22, 0.46, 0.22, -0.46, 1.04, 0.02, MUD, { o: [0, -0.22, 0], t: PAT.blotches, a: 'armA' }),
      B(0.24, 0.36, 0.24, -0.46, 1.04, 0.02, 0x363e24, { o: [0, -0.56, 0.04], r: [-0.12, 0, 0], t: PAT.streaks, a: 'armA' }),
      B(0.06, 0.36, 0.07, -0.46, 1.04, 0.02, WEED, { o: [-0.12, -0.44, -0.04], t: PAT.streaks, a: 'armA' }),
      // Thick heavy mire legs and mud-feet
      B(0.24, 0.52, 0.24, -0.19, 0.56, 0, 0x384026, { o: [0, -0.25, 0], t: PAT.blotches, a: 'legA' }),
      B(0.26, 0.12, 0.32, -0.19, 0.56, 0, MIRE, { o: [0, -0.50, 0.05], a: 'legA' }),
    ]),
  ];
}

// ---- 10. Vaka (frost_stalker, hw=0.4, h=0.9) ----
function frostStalker(): Part[] {
  const SNOW = 0xdae8f4, FROST = 0xb6cee2, RUFF = 0xe8f2fa, SLATE = 0x8ea8c2, PAW = 0x5c7288, ICE = 0x8ce8ff, EYE = 0x5ae2ff, NOSE = 0x1c2430;
  return [
    // Sleek arctic predator body
    B(0.50, 0.42, 0.52, 0, 0.62, 0.22, SNOW, { t: PAT.streaks, a: 'breath' }),
    B(0.42, 0.34, 0.42, 0, 0.60, -0.16, FROST, { t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.38, 0.32, 0, 0.61, -0.42, FROST, { t: PAT.streaks, a: 'breath' }),
    // Shaggy frost-mane ruff
    B(0.58, 0.44, 0.26, 0, 0.68, 0.44, RUFF, { r: [0.15, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.42, 0.24, 0.20, 0, 0.46, 0.48, mixCol(SNOW, FROST, 0.5), { r: [0.25, 0, 0], t: PAT.streaks }),
    // Ice-crystal dorsal ridge
    B(0.09, 0.18, 0.12, 0, 0.88, 0.34, ICE, { r: [-0.45, 0, 0], t: PAT.crystal, e: 0.35 }),
    B(0.10, 0.22, 0.13, 0, 0.88, 0.12, ICE, { r: [-0.48, 0, 0], t: PAT.crystal, e: 0.4 }),
    B(0.08, 0.17, 0.11, 0, 0.84, -0.12, ICE, { r: [-0.50, 0, 0], t: PAT.crystal, e: 0.35 }),
    B(0.07, 0.12, 0.10, 0, 0.81, -0.34, ICE, { r: [-0.55, 0, 0], t: PAT.crystal, e: 0.3 }),
    // Sculpted wolf neck, head, hinged snarling jaw
    B(0.28, 0.26, 0.28, 0, 0.67, 0.48, SNOW, { o: [0, 0.05, 0.10], r: [0.55, 0, 0], t: PAT.streaks, a: 'neck', n: 'neck' }),
    B(0.34, 0.27, 0.34, 0, 0.12, 0.21, SNOW, { t: PAT.streaks, a: 'head', par: 'neck', n: 'head' }),
    B(0.19, 0.13, 0.24, 0, 0, 0, FROST, { o: [0, 0.0, 0.27], par: 'head' }),
    B(0.09, 0.06, 0.05, 0, 0, 0, NOSE, { o: [0, 0.03, 0.39], par: 'head' }),
    B(0.16, 0.07, 0.24, 0, -0.07, 0.12, SLATE, { o: [0, -0.02, 0.14], a: 'jawB', k: 0.6, par: 'head' }),
    // Bushy 2-segment frosted tail
    B(0.14, 0.15, 0.34, 0, 0.66, -0.56, FROST, { o: [0, -0.02, -0.16], r: [-0.18, 0, 0], t: PAT.streaks, a: 'tail', n: 'tail' }),
    B(0.16, 0.16, 0.30, 0, -0.04, -0.30, RUFF, { o: [0, -0.02, -0.15], r: [-0.10, 0, 0], t: PAT.streaks, a: 'tail2', par: 'tail' }),
    ...sym([
      // Cheek ruffs, upper fangs, glowing glacial-cyan eyes, brows, swept ears
      B(0.08, 0.14, 0.18, 0, 0, 0, RUFF, { o: [-0.19, -0.03, 0], r: [0, -0.25, 0.20], t: PAT.streaks, par: 'head' }),
      B(0.025, 0.055, 0.025, 0, 0, 0, 0xf4f8ff, { o: [-0.065, -0.075, 0.34], par: 'head' }),
      B(0.075, 0.045, 0.04, 0, 0, 0, EYE, { o: [-0.11, 0.06, 0.17], r: [0, 0, -0.18], e: 1, par: 'head' }),
      B(0.09, 0.035, 0.06, 0, 0, 0, SLATE, { o: [-0.11, 0.10, 0.16], r: [0, 0, -0.22], par: 'head' }),
      B(0.08, 0.18, 0.07, -0.12, 0.14, -0.04, SLATE, { o: [-0.02, 0.09, -0.02], r: [-0.25, 0.15, 0.22], a: 'earA', par: 'head', n: 'ear' }),
      B(0.045, 0.12, 0.03, 0, 0, 0, RUFF, { o: [-0.02, 0.08, 0.01], r: [-0.25, 0.15, 0.22], par: 'ear' }),
      // 2-segment agile loping legs
      B(0.13, 0.26, 0.16, -0.19, 0.48, 0.34, FROST, { o: [0, -0.12, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.095, 0.22, 0.11, 0, -0.24, 0, SLATE, { o: [0, -0.10, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.11, 0.06, 0.16, 0, 0, 0, PAW, { o: [0, -0.21, 0.03], par: 'flk' }),
      B(0.14, 0.26, 0.18, -0.19, 0.48, -0.40, FROST, { o: [0, -0.12, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.095, 0.22, 0.11, 0, -0.24, 0, SLATE, { o: [0, -0.10, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.11, 0.06, 0.16, 0, 0, 0, PAW, { o: [0, -0.21, 0.03], par: 'hlk' }),
    ]),
  ];
}

// ---- 11. Angār (cinder_wisp, hw=0.25, h=0.5) ----
function cinderWisp(): Part[] {
  const MAGMA = 0xff6e1a, FLAME = 0xfff4b0, GOLD = 0xffc838, ASH = 0x282024, ASH2 = 0x3a2c30, SPARK = 0xff9a28;
  const cy = 0.34;
  return [
    // Faceted molten core
    B(0.24, 0.24, 0.24, 0, cy, 0, MAGMA, { r: [0.78, 0.78, 0], t: PAT.ember, e: 1, a: 'pulse' }),
    B(0.22, 0.22, 0.22, 0, cy, 0, 0xff8a24, { r: [0, 0.78, 0.78], t: PAT.ember, e: 1, a: 'pulse', ap: 1.5 }),
    // Blazing inner star-flame and rising crown tongue
    B(0.38, 0.08, 0.08, 0, cy, 0, FLAME, { e: 1, a: 'bob' }),
    B(0.08, 0.44, 0.08, 0, cy, 0, FLAME, { e: 1, a: 'bob' }),
    B(0.08, 0.08, 0.38, 0, cy, 0, FLAME, { e: 1, a: 'bob' }),
    B(0.11, 0.18, 0.11, 0, cy + 0.19, 0, GOLD, { r: [0, 0.78, 0], e: 1, a: 'pulse', ap: 0.7 }),
    // Tilted obsidian-ash gyroscopic cage
    B(0.44, 0.045, 0.05, 0, cy, 0, ASH, { o: [0, 0.24, 0], t: PAT.ember, e: 0.25, a: 'orbitX' }),
    B(0.44, 0.045, 0.05, 0, cy, 0, ASH, { o: [0, -0.24, 0], t: PAT.ember, e: 0.25, a: 'orbitX' }),
    B(0.045, 0.44, 0.05, 0, cy, 0, ASH, { o: [-0.24, 0, 0], t: PAT.ember, e: 0.25, a: 'orbitX' }),
    B(0.045, 0.44, 0.05, 0, cy, 0, ASH, { o: [0.24, 0, 0], t: PAT.ember, e: 0.25, a: 'orbitX' }),
    B(0.07, 0.07, 0.07, 0, cy, 0, ASH2, { o: [-0.22, 0.22, 0], r: [0, 0, 0.78], t: PAT.ember, e: 0.35, a: 'orbitX' }),
    B(0.07, 0.07, 0.07, 0, cy, 0, ASH2, { o: [0.22, 0.22, 0], r: [0, 0, 0.78], t: PAT.ember, e: 0.35, a: 'orbitX' }),
    B(0.07, 0.07, 0.07, 0, cy, 0, ASH2, { o: [-0.22, -0.22, 0], r: [0, 0, 0.78], t: PAT.ember, e: 0.35, a: 'orbitX' }),
    B(0.07, 0.07, 0.07, 0, cy, 0, ASH2, { o: [0.22, -0.22, 0], r: [0, 0, 0.78], t: PAT.ember, e: 0.35, a: 'orbitX' }),
    // Counter-rotating golden ember inner arcs
    ...ring(4, (c, s, i) => B(0.14, 0.035, 0.04, 0, cy, 0, GOLD, { o: [c * 0.27, 0, s * 0.27], r: [0, -i * 1.57, 0], e: 0.8, a: 'spin2' })),
    // 6 orbiting ember sparks (balanced radius)
    ...ring(6, (c, s, i) => B(0.065, 0.065, 0.065, 0, cy, 0, i % 2 ? FLAME : SPARK, {
      o: [c * 0.36, Math.sin(i * 2.09) * 0.14, s * 0.36],
      r: [0.6, 0.6, 0], e: 0.95, a: i % 2 ? 'drift' : 'spin', ap: i * 1.05,
    })),
  ];
}

// ---- 12. Silahādak (stonegnawer, hw=0.42, h=0.6) ----
function stonegnawer(): Part[] {
  // Keep dorsal carapace plates colored 0x7a6e62 so elder_gnawer replaces them cleanly.
  const PLATE = 0x7a6e62, BODY = 0x5a5048, UNDER = 0x463e38, JOINT = 0x2e2824, EYE = 0xff6828, MAW = 0xd84c18;
  return [
    // Heavy subterranean armored hull
    B(0.62, 0.24, 0.84, 0, 0.28, -0.02, UNDER, { t: PAT.chitin }),
    B(0.68, 0.28, 0.36, 0, 0.34, 0.24, BODY, { t: PAT.chitin }),
    B(0.54, 0.24, 0.26, 0, 0.28, -0.44, dark(BODY, 0.88), { t: PAT.chitin }),
    // 3-tier overlapping stone-chitin dorsal carapace plates
    B(0.70, 0.13, 0.30, 0, 0.50, 0.24, PLATE, { r: [0.14, 0, 0], t: PAT.plate }),
    B(0.18, 0.08, 0.24, 0, 0.58, 0.23, PLATE, { r: [0.14, 0, 0], t: PAT.plate }),
    B(0.64, 0.14, 0.32, 0, 0.54, -0.04, PLATE, { r: [0.10, 0, 0], t: PAT.plate }),
    B(0.16, 0.09, 0.26, 0, 0.62, -0.05, PLATE, { r: [0.10, 0, 0], t: PAT.plate }),
    B(0.52, 0.12, 0.28, 0, 0.45, -0.32, PLATE, { r: [-0.18, 0, 0], t: PAT.plate }),
    B(0.34, 0.10, 0.18, 0, 0.35, -0.50, PLATE, { r: [-0.35, 0, 0], t: PAT.plate }),
    // Armored head, nasal horn, glowing furnace maw
    B(0.40, 0.22, 0.26, 0, 0.30, 0.44, BODY, { o: [0, 0.05, 0.08], r: [0.18, 0, 0], t: PAT.plate, a: 'head', n: 'head' }),
    B(0.10, 0.12, 0.10, 0, 0, 0, PLATE, { o: [0, 0.16, 0.12], r: [0.45, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.20, 0.06, 0.06, 0, 0, 0, MAW, { o: [0, -0.05, 0.18], e: 0.5, par: 'head' }),
    ...sym([
      // Side carapace skirts
      B(0.10, 0.14, 0.32, -0.35, 0.36, 0.10, PLATE, { t: PAT.chitin }),
      B(0.10, 0.13, 0.28, -0.32, 0.33, -0.22, PLATE, { t: PAT.chitin }),
      // Furnace eyes
      B(0.075, 0.06, 0.05, 0, 0, 0, EYE, { o: [-0.15, 0.05, 0.19], e: 0.95, par: 'head' }),
      // Articulated crushing pincer mandibles
      B(0.08, 0.09, 0.24, -0.14, -0.05, 0.16, JOINT, { o: [-0.06, 0, 0.13], r: [0, -0.35, 0], t: PAT.plate, a: 'mandA', par: 'head', n: 'md' }),
      B(0.065, 0.07, 0.14, 0, 0, 0, PLATE, { o: [0.02, 0, 0.24], r: [0, 0.72, 0], par: 'md' }),
    ]),
    // 6 two-segment articulated beetle legs
    ...crawlLegs(0.29, 0.24, [0.24, -0.04, -0.32], [0.24, 0, -0.26], 0.22, 0.32, 0.09, 0.24, 0.078, UNDER, JOINT, 1.0),
  ];
}

// ---- 13. Lūta (cave_skitter, hw=0.3, h=0.4) ----
function caveSkitter(): Part[] {
  const CHIT = 0x282230, CHIT2 = 0x382e44, ABD = 0x2c2438, MARK = 0x6a2640, DARK = 0x1c1622, FANG = 0xd8c8d4, EYE = 0xff2e52, EYE2 = 0xff5a76;
  return [
    // Banded cephalothorax, waist, bulbous patterned abdomen
    B(0.32, 0.18, 0.30, 0, 0.24, 0.12, CHIT, { t: PAT.chitin }),
    B(0.24, 0.06, 0.24, 0, 0.34, 0.12, CHIT2, { t: PAT.chitin }),
    B(0.14, 0.12, 0.10, 0, 0.23, -0.06, DARK),
    B(0.42, 0.30, 0.44, 0, 0.30, -0.28, ABD, { t: PAT.blotches, a: 'breath' }),
    B(0.34, 0.09, 0.36, 0, 0.46, -0.28, CHIT2, { t: PAT.blotches, a: 'breath' }),
    B(0.18, 0.05, 0.22, 0, 0.49, -0.26, MARK, { r: [0, 0.78, 0], a: 'breath' }),
    // Arachnid face plate
    B(0.24, 0.15, 0.10, 0, 0.24, 0.26, CHIT, { o: [0, 0.01, 0.02], t: PAT.chitin, a: 'head', n: 'head' }),
    ...sym([
      // Rear spinnerets
      B(0.05, 0.05, 0.09, -0.07, 0.24, -0.52, CHIT2),
      // Cluster of 4 glowing crimson spider eyes
      B(0.05, 0.05, 0.035, 0, 0, 0, EYE, { o: [-0.045, 0.035, 0.075], e: 1, par: 'head' }),
      B(0.035, 0.035, 0.035, 0, 0, 0, EYE2, { o: [-0.10, 0.015, 0.065], e: 1, par: 'head' }),
      // Snapping chelicerae and fangs
      B(0.055, 0.08, 0.09, -0.06, -0.04, 0.05, DARK, { o: [-0.02, -0.02, 0.06], r: [0.35, -0.15, 0], a: 'mandA', par: 'head', n: 'ch' }),
      B(0.025, 0.06, 0.025, 0, 0, 0, FANG, { o: [0.01, -0.06, 0.09], r: [0.20, 0.35, -0.20], par: 'ch' }),
    ]),
    // 8 two-segment articulated spider legs fanning radially in a wave
    ...crawlLegs(0.14, 0.24, [0.20, 0.13, 0.06, -0.01], [0.55, 0.18, -0.18, -0.55], 0.28, 0.52, 0.052, 0.34, 0.042, CHIT2, DARK, 0.85),
  ];
}

// ---- 14. Jatu (crag_bat, hw=0.25, h=0.4) ----
function cragBat(): Part[] {
  const FUR = 0x342c3c, DARK = 0x241e2c, CHEST = 0x4c4054, MEMB = 0x523c4e, BONE = 0x201826, EAR_IN = 0x6c4c5c, EYE = 0xffc842, FANG = 0xf4f0ea;
  return [
    // Compact furry bat torso and tail membrane
    B(0.20, 0.22, 0.28, 0, 0.22, 0, FUR, { t: PAT.streaks, a: 'breath' }),
    B(0.16, 0.15, 0.12, 0, 0.20, 0.10, CHEST, { t: PAT.streaks, a: 'breath' }),
    B(0.16, 0.03, 0.12, 0, 0.16, -0.18, MEMB),
    // Sharp vampire bat head and leaf-nose snout
    B(0.19, 0.17, 0.18, 0, 0.28, 0.16, FUR, { t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.10, 0.075, 0.07, 0, 0, 0, DARK, { o: [0, -0.02, 0.11], par: 'head' }),
    B(0.05, 0.06, 0.03, 0, 0, 0, CHEST, { o: [0, 0.02, 0.14], r: [0.25, 0, 0], par: 'head' }),
    ...sym([
      // Tucked hind claws
      B(0.04, 0.04, 0.09, -0.06, 0.14, -0.17, BONE),
      // Tiny fangs and glowing amber eyes
      B(0.02, 0.04, 0.02, 0, 0, 0, FANG, { o: [-0.03, -0.065, 0.12], par: 'head' }),
      B(0.045, 0.04, 0.035, 0, 0, 0, EYE, { o: [-0.055, 0.025, 0.092], e: 0.95, par: 'head' }),
      // Large pointed radar ears
      B(0.075, 0.18, 0.045, -0.065, 0.08, -0.01, DARK, { o: [-0.03, 0.09, 0], r: [0.10, 0.15, 0.30], a: 'earA', par: 'head', n: 'ear' }),
      B(0.045, 0.12, 0.02, 0, 0, 0, EAR_IN, { o: [-0.03, 0.08, 0.018], r: [0.10, 0.15, 0.30], par: 'ear' }),
      // Two-stage articulated leathery bat wings (wingA -> wingA2) with visible bone fingers
      B(0.34, 0.035, 0.04, -0.09, 0.25, 0.02, BONE, { o: [-0.16, 0.01, 0.04], r: [0, 0.12, 0], a: 'wingA', n: 'wg' }),
      B(0.32, 0.022, 0.22, 0, 0, 0, MEMB, { o: [-0.16, 0, -0.05], t: PAT.streaks, par: 'wg' }),
      B(0.03, 0.06, 0.03, 0, 0, 0, CHEST, { o: [-0.31, 0.03, 0.08], r: [0.30, 0, 0.40], par: 'wg' }),
      B(0.38, 0.03, 0.032, -0.32, 0.01, 0.06, BONE, { o: [-0.19, 0, -0.02], r: [0, -0.08, 0], a: 'wingA2', par: 'wg', n: 'wt' }),
      B(0.32, 0.025, 0.028, 0, 0, 0, BONE, { o: [-0.15, -0.005, -0.10], r: [0, -0.48, 0], par: 'wt' }),
      B(0.24, 0.025, 0.025, 0, 0, 0, BONE, { o: [-0.08, -0.005, -0.14], r: [0, -0.95, 0], par: 'wt' }),
      B(0.34, 0.02, 0.15, 0, 0, 0, MEMB, { o: [-0.18, -0.004, -0.09], r: [0, -0.14, 0], t: PAT.streaks, par: 'wt' }),
      B(0.22, 0.02, 0.14, 0, 0, 0, dark(MEMB, 0.85), { o: [-0.09, -0.004, -0.14], r: [0, -0.58, 0], t: PAT.streaks, par: 'wt' }),
    ]),
  ];
}

// ---- 15. Nihirakka (rustbound, hw=0.4, h=1.9, FACELESS: no par, no s[2]=0.04, no 0xff8a3a) ----
function rustbound(): Part[] {
  const RUST = 0x8c5434, PATINA = 0xa4623c, OXIDE = 0x5a463c, STEEL = 0x686e78, GUN = 0x3a3e46, BOLT = 0x464a54, GRATE = 0x241a18, CORE = 0x6e2a18, BOW = 0x7c828c;
  return [
    // Corroded iron-construct torso, boiler pack, chest furnace grate
    B(0.66, 0.56, 0.40, 0, 1.12, 0, RUST, { t: PAT.plate }),
    B(0.48, 0.18, 0.32, 0, 0.78, 0, GUN, { t: PAT.masonry }),
    B(0.44, 0.44, 0.18, 0, 1.14, -0.26, OXIDE, { t: PAT.masonry }),
    B(0.34, 0.24, 0.06, 0, 1.14, 0.20, GRATE),
    B(0.26, 0.18, 0.05, 0, 1.14, 0.21, CORE, { t: PAT.masonry }),
    B(0.045, 0.26, 0.05, -0.10, 1.14, 0.225, BOLT),
    B(0.045, 0.26, 0.05, 0, 1.14, 0.225, BOLT),
    B(0.045, 0.26, 0.05, 0.10, 1.14, 0.225, BOLT),
    // Smooth faceless steel head (no `o`) + weathered iron helm crest behind/atop
    B(0.40, 0.40, 0.38, 0, 1.62, 0, STEEL, { t: PAT.plate, a: 'head' }),
    B(0.46, 0.10, 0.42, 0, 1.62, 0, 0x4a4e58, { o: [0, 0.22, -0.02], t: PAT.plate, a: 'head' }),
    B(0.10, 0.16, 0.36, 0, 1.62, 0, RUST, { o: [0, 0.32, -0.06], t: PAT.plate, a: 'head' }),
    B(0.42, 0.32, 0.08, 0, 1.62, 0, OXIDE, { o: [0, -0.06, -0.20], t: PAT.plate, a: 'head' }),
    // Heavy bolted iron cross-launcher mounted on armA (no par, shared pivot [-0.46, 1.32, 0])
    B(0.14, 0.14, 0.56, -0.46, 1.32, 0, BOLT, { o: [-0.02, -0.58, 0.30], t: PAT.plate, a: 'armA' }),
    B(0.34, 0.06, 0.07, -0.46, 1.32, 0, BOW, { o: [-0.24, -0.56, 0.48], r: [0, 0.32, 0], t: PAT.plate, a: 'armA' }),
    B(0.34, 0.06, 0.07, -0.46, 1.32, 0, BOW, { o: [0.20, -0.56, 0.48], r: [0, -0.32, 0], t: PAT.plate, a: 'armA' }),
    B(0.05, 0.05, 0.42, -0.46, 1.32, 0, PATINA, { o: [-0.02, -0.51, 0.44], a: 'armA' }),
    // Heavy iron knuckle guard on off-hand armB
    B(0.18, 0.14, 0.12, 0.46, 1.32, 0, OXIDE, { o: [0, -0.66, 0.12], t: PAT.plate, a: 'armB' }),
    ...sym([
      // Boiler exhaust vents, hip tassets, helm ear-bolts
      B(0.10, 0.24, 0.10, -0.14, 1.44, -0.26, GUN, { t: PAT.masonry }),
      B(0.22, 0.20, 0.34, -0.26, 0.74, 0.02, STEEL, { r: [0, 0, 0.12], t: PAT.plate }),
      B(0.07, 0.12, 0.12, 0, 1.62, 0, PATINA, { o: [-0.22, 0.02, -0.02], a: 'head' }),
      // Layered riveted rusted pauldrons and heavy arms
      B(0.30, 0.18, 0.34, -0.46, 1.32, 0, PATINA, { o: [-0.03, 0.04, 0], r: [0, 0, 0.22], t: PAT.plate, a: 'armA' }),
      B(0.26, 0.12, 0.30, -0.46, 1.32, 0, STEEL, { o: [-0.07, -0.06, 0], r: [0, 0, 0.15], t: PAT.plate, a: 'armA' }),
      B(0.20, 0.38, 0.20, -0.46, 1.32, 0, 0x4a4e58, { o: [0, -0.22, 0], t: PAT.masonry, a: 'armA' }),
      B(0.23, 0.32, 0.24, -0.46, 1.32, 0, RUST, { o: [0, -0.52, 0.04], t: PAT.plate, a: 'armA' }),
      // Banded armored greaves and sabaton boots
      B(0.24, 0.36, 0.24, -0.20, 0.72, 0, 0x4a4e58, { o: [0, -0.18, 0], t: PAT.plate, a: 'legA' }),
      B(0.22, 0.14, 0.16, -0.20, 0.72, 0, PATINA, { o: [0, -0.36, 0.06], t: PAT.plate, a: 'legA' }),
      B(0.25, 0.30, 0.26, -0.20, 0.72, 0, STEEL, { o: [0, -0.52, 0], t: PAT.plate, a: 'legA' }),
      B(0.27, 0.12, 0.34, -0.20, 0.72, 0, GUN, { o: [0, -0.66, 0.05], a: 'legA' }),
    ]),
  ];
}

// ---- 16. Paroha (sproutling, hw=0.25, h=0.6, FACELESS: no par, no s[2]=0.04, no 0xffe06a) ----
function sproutling(): Part[] {
  const SPROUT = 0x64d252, LIME = 0x86e86c, LEAF = 0x3c8a32, STEM = 0xa6ee88, BARK = 0x664628, ROOT = 0x48301a;
  return [
    // Nimble root-sprout body and leafy stem collar
    B(0.24, 0.20, 0.20, 0, 0.30, 0, BARK, { t: PAT.streaks }),
    B(0.22, 0.14, 0.21, 0, 0.35, 0, SPROUT, { t: PAT.blotches }),
    B(0.26, 0.07, 0.22, 0, 0.23, 0, ROOT, { t: PAT.streaks }),
    B(0.20, 0.05, 0.12, 0, 0.40, 0.10, LEAF, { r: [0.35, 0, 0], t: PAT.blotches }),
    B(0.20, 0.05, 0.12, 0, 0.40, -0.10, LEAF, { r: [-0.35, 0, 0], t: PAT.blotches }),
    // Smooth faceless green head (no `o`) + crown shoot stem, central bud, and rear tuft
    B(0.22, 0.20, 0.20, 0, 0.50, 0, SPROUT, { t: PAT.blotches, a: 'head' }),
    B(0.07, 0.09, 0.07, 0, 0.50, 0, LEAF, { o: [0, 0.13, -0.01], a: 'head' }),
    B(0.08, 0.09, 0.08, 0, 0.50, 0, STEM, { o: [0, 0.20, -0.01], r: [0, 0.78, 0], a: 'head' }),
    B(0.14, 0.10, 0.06, 0, 0.50, 0, LEAF, { o: [0, 0.08, -0.10], r: [-0.50, 0, 0], t: PAT.blotches, a: 'head' }),
    ...sym([
      // Side collar leaves and mossy waist tendrils
      B(0.12, 0.05, 0.18, -0.12, 0.40, 0, LIME, { r: [0, 0, 0.38], t: PAT.blotches }),
      B(0.05, 0.12, 0.06, -0.12, 0.24, -0.08, LEAF, { o: [0, -0.05, 0], r: [-0.25, 0, 0.20], a: 'tendril', ap: 0.9 }),
      // Twin sprouting leaf-ears/fronds on top of head
      B(0.18, 0.05, 0.10, 0, 0.50, 0, LIME, { o: [-0.11, 0.19, -0.02], r: [-0.18, 0.15, 0.65], t: PAT.blotches, a: 'head' }),
      B(0.10, 0.05, 0.08, 0, 0.50, 0, STEM, { o: [-0.20, 0.22, -0.04], r: [-0.20, 0.15, 0.30], a: 'head' }),
      // Tiny gnarled bark arms with forearm leaf sprout
      B(0.07, 0.21, 0.07, -0.16, 0.37, 0, BARK, { o: [0, -0.10, 0], t: PAT.streaks, a: 'armA' }),
      B(0.08, 0.05, 0.06, -0.16, 0.37, 0, LIME, { o: [-0.05, -0.12, 0], r: [0, 0, 0.50], a: 'armA' }),
      // Nimble gnarled root-legs and splayed root-feet
      B(0.08, 0.20, 0.08, -0.08, 0.22, 0, BARK, { o: [0, -0.10, 0], t: PAT.streaks, a: 'legA' }),
      B(0.10, 0.05, 0.13, -0.08, 0.22, 0, ROOT, { o: [0, -0.195, 0.03], a: 'legA' }),
    ]),
  ];
}

// ---- 17. Kīta (dune_mite, hw=0.3, h=0.4) ----
function duneMite(): Part[] {
  const GOLD = 0xd4af5a, BRONZE = 0x9e7634, SUN = 0xeed084, UMBER = 0x5e421c, BELLY = 0x7a5826, STING = 0x3a2414, EYE = 0xff8428;
  return [
    // Armored golden-sand scarab body with 3 overlapping shell plates
    B(0.40, 0.16, 0.56, 0, 0.20, 0, BELLY, { t: PAT.chitin }),
    B(0.44, 0.11, 0.22, 0, 0.30, 0.17, GOLD, { r: [0.16, 0, 0], t: PAT.chitin }),
    B(0.16, 0.05, 0.18, 0, 0.36, 0.17, SUN, { r: [0.16, 0, 0], t: PAT.chitin }),
    B(0.46, 0.12, 0.24, 0, 0.33, -0.04, BRONZE, { r: [0.06, 0, 0], t: PAT.chitin }),
    B(0.16, 0.05, 0.20, 0, 0.39, -0.04, GOLD, { r: [0.06, 0, 0], t: PAT.chitin }),
    B(0.36, 0.10, 0.20, 0, 0.28, -0.24, BRONZE, { r: [-0.18, 0, 0], t: PAT.chitin }),
    // Scarab head and nasal ridge
    B(0.26, 0.14, 0.18, 0, 0.22, 0.30, mixCol(GOLD, BRONZE, 0.4), { o: [0, 0.02, 0.05], r: [0.18, 0, 0], t: PAT.chitin, a: 'head', n: 'head' }),
    B(0.07, 0.07, 0.07, 0, 0, 0, SUN, { o: [0, 0.09, 0.10], r: [0.40, 0, 0], par: 'head' }),
    // Curved segmented desert scorpion tail (tail -> tail2)
    B(0.11, 0.10, 0.20, 0, 0.26, -0.32, BRONZE, { o: [0, 0.07, -0.09], r: [0.65, 0, 0], t: PAT.chitin, a: 'tail', n: 'tail' }),
    B(0.09, 0.09, 0.18, 0, 0, 0, GOLD, { o: [0, 0.18, -0.14], r: [1.25, 0, 0], t: PAT.chitin, par: 'tail' }),
    B(0.09, 0.08, 0.12, 0, 0.26, -0.14, BRONZE, { o: [0, 0.04, 0.04], r: [0.35, 0, 0], t: PAT.chitin, a: 'tail2', par: 'tail', n: 't2' }),
    B(0.035, 0.035, 0.10, 0, 0, 0, STING, { o: [0, 0.03, 0.12], r: [-0.35, 0, 0], par: 't2' }),
    ...sym([
      // Glowing amber eyes and snapping pincer mandibles
      B(0.05, 0.045, 0.035, 0, 0, 0, EYE, { o: [-0.095, 0.03, 0.13], e: 1, par: 'head' }),
      B(0.05, 0.055, 0.16, -0.08, -0.03, 0.11, 0x4a3016, { o: [-0.04, 0, 0.09], r: [0, -0.35, 0], a: 'mandA', par: 'head', n: 'md' }),
      B(0.04, 0.045, 0.10, 0, 0, 0, BRONZE, { o: [0.015, 0, 0.17], r: [0, 0.70, 0], par: 'md' }),
    ]),
    // 6 two-segment skittering desert legs
    ...crawlLegs(0.19, 0.19, [0.18, -0.02, -0.22], [0.32, 0, -0.32], 0.19, 0.42, 0.06, 0.28, 0.05, BRONZE, UMBER, 0.95),
  ];
}

export const LIVING_MODELS: Record<string, Part[]> = {
  woolback: woolback(),
  gobblet: gobblet(),
  burrowhog: burrowhog(),
  dune_skipper: duneSkipper(),
  glimmerfin: glimmerfin(),
  gloomshade: gloomshade(),
  thornling: thornling(),
  gelcap: gelcap(),
  bog_lurker: bogLurker(),
  frost_stalker: frostStalker(),
  cinder_wisp: cinderWisp(),
  stonegnawer: stonegnawer(),
  cave_skitter: caveSkitter(),
  crag_bat: cragBat(),
  rustbound: rustbound(),
  sproutling: sproutling(),
  dune_mite: duneMite(),
};
