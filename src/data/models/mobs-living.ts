import { B, dark, mixCol, PAT, type Part, ring, sym } from './shared';

// Living Ground passive wildlife, overworld hostiles, and early boss adds.
// Every model stands on y = 0 and faces +z; all coordinates are in blocks.

/** Two-segment sculpted arthropod leg pairs (coxa -> femur -> knee spur -> tibia + claw tip) fanning cleanly to y = 0. */
function crawlLegs(
  hx: number, py: number, zs: readonly number[], yaws: readonly number[],
  fLen: number, fPitch: number, fThick: number, tSplay: number, tThick: number,
  cFemur: number, cTibia: number, phaseStep: number, cAccent?: number,
): Part[] {
  const half: Part[] = [];
  const cJoint = cAccent ?? dark(cFemur, 0.78);
  const cClaw = dark(cTibia, 0.72);
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i], ry = yaws[i], cr = Math.cos(ry), sr = Math.sin(ry);
    const legA = i % 2 ? 'legB' : 'legA';
    const ap = i * phaseStep || undefined;
    // femur rises outward along -x rotated by Rz(-fPitch) then Ry(ry)
    const fx = -fLen * Math.cos(fPitch), fy = fLen * Math.sin(fPitch);
    const kx = fx * cr, kz = -fx * sr;
    const kneeY = py + fy;
    // tibia drops from kneeY down to y = 0 while splaying outward by tSplay
    const tLen = Math.max(0.06, (kneeY - tThick * 0.35) / Math.cos(tSplay));
    const tx = -tLen * 0.5 * Math.sin(tSplay), ty = -tLen * 0.5 * Math.cos(tSplay);
    const tipX = -tLen * Math.sin(tSplay), tipY = -tLen * Math.cos(tSplay);
    const name = 'cl' + i;
    const knee = 'ck' + i;
    half.push(
      // Hip coxa socket & angled armored femur
      B(fThick * 1.15, fThick * 1.1, fThick * 1.2, -hx, py, z, cJoint, { o: [kx * 0.14, fy * 0.14, kz * 0.14], r: [0, ry, -fPitch * 0.5], t: PAT.chitin, a: legA, n: name, ap }),
      B(fLen, fThick, fThick * 1.05, 0, 0, 0, cFemur, { o: [kx * 0.52, fy * 0.52, kz * 0.52], r: [0, ry, -fPitch], t: PAT.chitin, par: name }),
      // Articulated knee cap spur + lower tibia + ground-gripping claw tip
      B(tThick * 1.25, tThick * 1.25, tThick * 1.25, kx, fy, kz, cJoint, { o: [0, tThick * 0.22, 0], r: [0, ry, -tSplay * 0.4], t: PAT.chitin, a: 'crawlerA', par: name, n: knee, ap: (i * 2.1) || undefined }),
      B(tThick, tLen, tThick, 0, 0, 0, cTibia, { o: [tx * cr, ty, -tx * sr], r: [0, ry, -tSplay], t: PAT.chitin, par: knee }),
      B(tThick * 0.72, tThick * 0.85, tThick * 0.72, 0, 0, 0, cClaw, { o: [tipX * cr, tipY - tThick * 0.12, -tipX * sr], r: [0, ry, -tSplay * 1.15], par: knee }),
    );
  }
  return sym(half);
}

// ---- 1. Sheep (woolback, hw=0.42, h=1.1) ----
function woolback(): Part[] {
  const WOOL = 0xeee8d8, WOOL_HI = 0xf8f4ea, WOOL_SH = 0xd6cdb6, FACE = 0x46362c, FACE_D = 0x34261e;
  const HOOF = 0x241a14, HORN = 0xd8c69c, HORN2 = 0xb49c70, EAR_IN = 0x7a5448, LEATHER = 0x6c4426, BRASS = 0xd8b048;
  return [
    // Lush multi-tiered sculpted fleece torso with chamfered beveled wool curls
    B(0.74, 0.52, 0.98, 0, 0.72, -0.02, WOOL, { t: PAT.blotches, a: 'breath' }),
    B(0.60, 0.16, 0.84, 0, 1.01, -0.04, WOOL_HI, { r: [-0.04, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.42, 0.10, 0.62, 0, 1.09, -0.02, WOOL_HI, { t: PAT.blotches, a: 'breath' }),
    B(0.58, 0.14, 0.82, 0, 0.46, -0.02, WOOL_SH, { t: PAT.blotches, a: 'breath' }),
    B(0.56, 0.38, 0.20, 0, 0.72, -0.52, WOOL, { r: [-0.14, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.42, 0.24, 0.14, 0, 0.86, -0.56, WOOL_HI, { r: [-0.28, 0, 0], t: PAT.blotches, a: 'breath' }),
    // Thick puffed chest brisket & wool ruff collar
    B(0.66, 0.44, 0.26, 0, 0.78, 0.48, WOOL_HI, { r: [0.12, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.48, 0.20, 0.22, 0, 0.56, 0.50, WOOL_SH, { r: [0.24, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.50, 0.18, 0.24, 0, 1.01, 0.42, WOOL_HI, { r: [0.14, 0, 0], t: PAT.blotches, a: 'breath' }),
    // Shepherd leather neck strap & swinging brass bell
    B(0.36, 0.08, 0.28, 0, 0.78, 0.58, LEATHER, { r: [0.22, 0, 0], t: PAT.plate }),
    B(0.09, 0.11, 0.09, 0, 0.68, 0.64, BRASS, { o: [0, -0.06, 0], t: PAT.plate, a: 'sway', k: 0.45 }),
    ...sym([
      // Beveled wool flank puffs
      B(0.14, 0.34, 0.76, -0.39, 0.74, -0.02, WOOL_SH, { r: [0, 0, 0.12], t: PAT.blotches, a: 'breath' }),
      B(0.11, 0.22, 0.58, -0.36, 0.92, -0.04, WOOL_HI, { r: [0, 0, 0.32], t: PAT.blotches, a: 'breath' }),
      B(0.12, 0.24, 0.26, -0.34, 0.74, 0.40, WOOL_HI, { r: [0, -0.22, 0.14], t: PAT.blotches, a: 'breath' }),
      // 2-segment articulated legs with wool cuffs, fetlocks, and split cloven hooves (y = 0)
      B(0.13, 0.24, 0.14, -0.23, 0.46, 0.34, FACE, { o: [0, -0.11, 0], a: 'legA', n: 'fl' }),
      B(0.20, 0.14, 0.21, 0, 0, 0, WOOL_SH, { o: [0, -0.02, 0], r: [0, 0, 0.08], t: PAT.blotches, par: 'fl' }),
      B(0.10, 0.20, 0.11, 0, -0.22, 0, FACE_D, { o: [0, -0.09, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [-0.03, -0.20, 0.02], par: 'flk' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [0.03, -0.20, 0.02], par: 'flk' }),
      B(0.14, 0.24, 0.16, -0.23, 0.46, -0.36, FACE, { o: [0, -0.11, 0], a: 'legB', n: 'hl' }),
      B(0.21, 0.15, 0.23, 0, 0, 0, WOOL_SH, { o: [0, -0.02, 0], r: [0, 0, 0.08], t: PAT.blotches, par: 'hl' }),
      B(0.10, 0.20, 0.11, 0, -0.22, 0, FACE_D, { o: [0, -0.09, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [-0.03, -0.20, 0.02], par: 'hlk' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [0.03, -0.20, 0.02], par: 'hlk' }),
    ]),
    // Sculpted dark head with wool crown tuft, arched snout bridge, nostrils, spiral ram horns, and flapping ears
    B(0.34, 0.33, 0.35, 0, 0.90, 0.66, FACE, { a: 'head', n: 'head' }),
    B(0.38, 0.14, 0.34, 0, 0, 0, WOOL_HI, { o: [0, 0.20, -0.04], r: [-0.10, 0, 0], t: PAT.blotches, par: 'head' }),
    B(0.24, 0.09, 0.22, 0, 0, 0, WOOL, { o: [0, 0.26, 0.02], r: [0.12, 0, 0], t: PAT.blotches, par: 'head' }),
    B(0.22, 0.18, 0.22, 0, 0, 0, FACE_D, { o: [0, -0.05, 0.24], r: [0.16, 0, 0], par: 'head' }),
    B(0.16, 0.08, 0.18, 0, 0, 0, FACE, { o: [0, 0.04, 0.22], r: [0.28, 0, 0], par: 'head' }),
    B(0.14, 0.09, 0.06, 0, 0, 0, HOOF, { o: [0, -0.04, 0.35], par: 'head' }),
    B(0.16, 0.07, 0.18, 0, 0, 0, dark(FACE, 0.78), { o: [0, -0.14, 0.19], par: 'head' }),
    ...sym([
      // Expressive side-set eyes with brow ridge
      B(0.045, 0.03, 0.09, 0, 0, 0, FACE_D, { o: [-0.165, 0.085, 0.10], r: [0, 0, -0.15], par: 'head' }),
      B(0.035, 0.06, 0.065, 0, 0, 0, 0x16141c, { o: [-0.172, 0.04, 0.11], par: 'head' }),
      B(0.03, 0.028, 0.03, 0, 0, 0, 0xf2eee6, { o: [-0.175, 0.055, 0.13], par: 'head' }),
      // Flapping beveled ears
      B(0.18, 0.065, 0.11, -0.16, 0.06, -0.02, FACE, { o: [-0.09, -0.03, 0], r: [0, 0.18, 0.42], a: 'earA', par: 'head', n: 'ear' }),
      B(0.12, 0.03, 0.07, 0, 0, 0, EAR_IN, { o: [-0.09, -0.048, 0.02], r: [0, 0.18, 0.42], par: 'ear' }),
      // Corrugated 4-segment spiral ram horns
      B(0.09, 0.16, 0.09, 0, 0, 0, HORN, { o: [-0.17, 0.18, -0.02], r: [-0.35, 0.18, 0.65], t: PAT.bands, par: 'head' }),
      B(0.078, 0.16, 0.078, 0, 0, 0, HORN2, { o: [-0.27, 0.14, -0.13], r: [-1.05, 0.25, 0.30], t: PAT.bands, par: 'head' }),
      B(0.065, 0.15, 0.065, 0, 0, 0, HORN, { o: [-0.28, 0.00, -0.06], r: [0.72, 0.22, -0.22], t: PAT.bands, par: 'head' }),
      B(0.048, 0.11, 0.048, 0, 0, 0, HORN2, { o: [-0.25, -0.04, 0.06], r: [1.35, 0.18, -0.45], t: PAT.bands, par: 'head' }),
    ]),
    // Layered fluffy stub tail
    B(0.17, 0.20, 0.14, 0, 0.72, -0.58, WOOL_HI, { o: [0, -0.07, -0.06], r: [0.42, 0, 0], t: PAT.blotches, a: 'tail', n: 'tail' }),
    B(0.12, 0.12, 0.10, 0, 0, 0, WOOL, { o: [0, -0.15, -0.11], r: [0.65, 0, 0], t: PAT.blotches, par: 'tail' }),
  ];
}

// ---- 2. Grouse (gobblet, hw=0.25, h=0.6) ----
function gobblet(): Part[] {
  const RUSSET = 0xa85e32, CHEST = 0x864422, CREAM = 0xdfd0b4, DARK = 0x4c2816, HEAD = 0xcab494;
  const COMB = 0xd8362a, BEAK = 0xf0a62e, BEAK2 = 0xc97b18, LEG = 0xdc942a, TIP = 0xeee4ce;
  return [
    // Sculpted plump game-bird body with beveled breast keel & layered saddle plumage
    B(0.32, 0.27, 0.40, 0, 0.33, -0.01, RUSSET, { t: PAT.plumes, a: 'breath' }),
    B(0.25, 0.22, 0.18, 0, 0.30, 0.16, CREAM, { r: [0.18, 0, 0], t: PAT.bands, a: 'breath' }),
    B(0.18, 0.14, 0.16, 0, 0.21, 0.12, DARK, { r: [0.24, 0, 0], t: PAT.plumes, a: 'breath' }),
    B(0.26, 0.09, 0.34, 0, 0.47, -0.03, CHEST, { r: [-0.08, 0, 0], t: PAT.plumes, a: 'breath' }),
    B(0.22, 0.18, 0.16, 0, 0.34, -0.23, CHEST, { r: [0.22, 0, 0], t: PAT.plumes, a: 'breath' }),
    // Puffed ruffed neck and alert bobbing head
    B(0.16, 0.17, 0.16, 0, 0.42, 0.15, HEAD, { o: [0, 0.08, 0.03], r: [0.18, 0, 0], t: PAT.plumes, a: 'neck', n: 'neck' }),
    B(0.24, 0.10, 0.22, 0, 0, 0, CREAM, { o: [0, 0.02, 0.02], r: [0.15, 0, 0], t: PAT.bands, par: 'neck' }),
    B(0.20, 0.08, 0.18, 0, 0, 0, DARK, { o: [0, 0.09, -0.01], r: [-0.15, 0, 0], t: PAT.plumes, par: 'neck' }),
    B(0.16, 0.15, 0.18, 0, 0.18, 0.05, HEAD, { a: 'head', par: 'neck', n: 'head' }),
    // Serrated 3-notch crimson crest comb & throat wattle
    B(0.05, 0.085, 0.06, 0, 0, 0, COMB, { o: [0, 0.10, 0.03], r: [0.12, 0, 0], par: 'head' }),
    B(0.05, 0.095, 0.06, 0, 0, 0, COMB, { o: [0, 0.11, -0.02], r: [-0.18, 0, 0], par: 'head' }),
    B(0.045, 0.075, 0.055, 0, 0, 0, dark(COMB, 0.85), { o: [0, 0.09, -0.07], r: [-0.45, 0, 0], par: 'head' }),
    B(0.05, 0.075, 0.05, 0, 0, 0, COMB, { o: [0, -0.085, 0.085], r: [0.18, 0, 0], par: 'head' }),
    // Hooked two-part beak with dark cere
    B(0.062, 0.045, 0.095, 0, 0, 0, BEAK, { o: [0, 0.005, 0.125], r: [0.10, 0, 0], par: 'head' }),
    B(0.042, 0.038, 0.055, 0, 0, 0, BEAK2, { o: [0, -0.012, 0.175], r: [0.45, 0, 0], par: 'head' }),
    B(0.048, 0.028, 0.078, 0, 0, 0, BEAK2, { o: [0, -0.036, 0.11], par: 'head' }),
    // Central barred tail fan feather with white tip
    B(0.095, 0.038, 0.24, 0, 0.38, -0.26, DARK, { o: [0, 0.07, -0.11], r: [0.58, 0, 0], t: PAT.bands, a: 'tail', n: 'tail' }),
    B(0.095, 0.04, 0.05, 0, 0, 0, TIP, { o: [0, 0.14, -0.21], r: [0.58, 0, 0], par: 'tail' }),
    ...sym([
      // Eyes, crimson grouse brow, and dark cheek stripe
      B(0.03, 0.045, 0.045, 0, 0, 0, 0x101018, { o: [-0.082, 0.02, 0.04], par: 'head' }),
      B(0.022, 0.02, 0.02, 0, 0, 0, 0xf8f6f0, { o: [-0.086, 0.03, 0.05], par: 'head' }),
      B(0.032, 0.026, 0.072, 0, 0, 0, COMB, { o: [-0.08, 0.056, 0.04], r: [0, 0, -0.12], par: 'head' }),
      B(0.028, 0.032, 0.09, 0, 0, 0, DARK, { o: [-0.082, -0.025, 0.02], r: [0.15, 0, 0], par: 'head' }),
      // Layered folded flank wings with barred coverts & dark primary tips
      B(0.075, 0.18, 0.30, -0.16, 0.36, 0.03, CHEST, { o: [-0.03, -0.02, -0.04], r: [-0.12, -0.08, 0.10], t: PAT.plumes, a: 'wingA', k: 0.16, n: 'wg' }),
      B(0.055, 0.10, 0.22, 0, 0, 0, CREAM, { o: [-0.05, 0.03, -0.02], r: [-0.12, -0.08, 0.16], t: PAT.bands, par: 'wg' }),
      B(0.05, 0.11, 0.18, 0, 0, 0, DARK, { o: [-0.035, -0.05, -0.19], r: [-0.26, -0.12, 0.08], t: PAT.bands, par: 'wg' }),
      // Fanned side tail feathers with pale tips
      B(0.082, 0.035, 0.22, 0, 0, 0, RUSSET, { o: [-0.075, 0.06, -0.10], r: [0.50, 0.36, 0.22], t: PAT.bands, par: 'tail' }),
      B(0.078, 0.035, 0.045, 0, 0, 0, TIP, { o: [-0.12, 0.12, -0.19], r: [0.50, 0.36, 0.22], par: 'tail' }),
      B(0.075, 0.035, 0.19, 0, 0, 0, DARK, { o: [-0.135, 0.042, -0.075], r: [0.40, 0.70, 0.38], t: PAT.bands, par: 'tail' }),
      // Feathered drumsticks, articulated ankles, rear spur, and splayed toes (y = 0)
      B(0.09, 0.11, 0.10, -0.085, 0.21, -0.01, CHEST, { o: [0, -0.04, 0], t: PAT.plumes, a: 'legA', n: 'lg' }),
      B(0.036, 0.11, 0.036, 0, -0.09, 0, LEG, { o: [0, -0.055, 0], a: 'shinA', par: 'lg', n: 'sh' }),
      B(0.02, 0.025, 0.04, 0, 0, 0, BEAK2, { o: [0.018, -0.075, -0.022], r: [0.35, 0, 0], par: 'sh' }),
      B(0.024, 0.02, 0.095, 0, 0, 0, LEG, { o: [0, -0.11, 0.045], par: 'sh' }),
      B(0.022, 0.02, 0.078, 0, 0, 0, LEG, { o: [-0.034, -0.11, 0.036], r: [0, -0.46, 0], par: 'sh' }),
      B(0.022, 0.02, 0.078, 0, 0, 0, LEG, { o: [0.034, -0.11, 0.036], r: [0, 0.46, 0], par: 'sh' }),
      B(0.022, 0.02, 0.052, 0, 0, 0, BEAK2, { o: [0, -0.11, -0.032], par: 'sh' }),
    ]),
  ];
}

// ---- 3. Boar (burrowhog, hw=0.4, h=0.85) ----
function burrowhog(): Part[] {
  const HIDE = 0x62422e, HIDE2 = 0x765238, HIDE_D = 0x4c3222, MANE = 0x342014, SNOUT = 0x9c7258, NOSTRIL = 0x2e1a14;
  const TUSK = 0xf2ead6, TUSK2 = 0xd8cca8, HOOF = 0x221610;
  return [
    // Muscular sloped boar torso with armored shoulder hump & angled flank plates
    B(0.68, 0.52, 0.52, 0, 0.57, 0.20, HIDE, { r: [0.06, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.56, 0.16, 0.44, 0, 0.82, 0.22, HIDE_D, { r: [-0.14, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.60, 0.46, 0.44, 0, 0.53, -0.12, HIDE, { t: PAT.streaks, a: 'breath' }),
    B(0.50, 0.38, 0.34, 0, 0.49, -0.38, HIDE_D, { r: [-0.16, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.14, 0.72, 0, 0.32, 0.0, dark(HIDE, 0.78), { t: PAT.streaks, a: 'breath' }),
    // Jagged 5-segment spiked dorsal bristle mane
    B(0.15, 0.16, 0.20, 0, 0.89, 0.38, MANE, { r: [-0.26, 0, 0], t: PAT.streaks }),
    B(0.15, 0.18, 0.22, 0, 0.88, 0.20, MANE, { r: [-0.30, 0, 0], t: PAT.streaks }),
    B(0.13, 0.16, 0.20, 0, 0.83, 0.0, MANE, { r: [-0.34, 0, 0], t: PAT.streaks }),
    B(0.11, 0.14, 0.18, 0, 0.77, -0.18, MANE, { r: [-0.38, 0, 0], t: PAT.streaks }),
    B(0.09, 0.12, 0.16, 0, 0.70, -0.34, MANE, { r: [-0.42, 0, 0], t: PAT.streaks }),
    // Heavy sculpted head, brow crest, snout disc, nostrils, hinged lower jaw
    B(0.44, 0.38, 0.38, 0, 0.56, 0.48, HIDE2, { o: [0, 0.04, 0.08], t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.42, 0.11, 0.28, 0, 0, 0, MANE, { o: [0, 0.21, 0.10], r: [-0.14, 0, 0], t: PAT.streaks, par: 'head' }),
    B(0.30, 0.22, 0.24, 0, 0, 0, mixCol(HIDE2, SNOUT, 0.38), { o: [0, -0.02, 0.30], r: [0.22, 0, 0], par: 'head' }),
    B(0.24, 0.18, 0.08, 0, 0, 0, SNOUT, { o: [0, -0.07, 0.43], par: 'head' }),
    B(0.26, 0.05, 0.05, 0, 0, 0, dark(SNOUT, 0.84), { o: [0, 0.015, 0.45], par: 'head' }),
    B(0.26, 0.09, 0.26, 0, -0.14, 0.14, HIDE_D, { o: [0, -0.02, 0.10], a: 'jawB', k: 0.4, par: 'head' }),
    // Flicking kinked tasseled tail
    B(0.055, 0.22, 0.055, 0, 0.58, -0.54, MANE, { o: [0, -0.07, -0.08], r: [0.68, 0, 0], a: 'tail', n: 'tail' }),
    B(0.095, 0.13, 0.095, 0, 0, 0, dark(MANE, 0.78), { o: [0, -0.16, -0.18], r: [0.46, 0, 0], t: PAT.streaks, par: 'tail' }),
    ...sym([
      // Beveled armored shoulder hide flanks & shaggy cheek jowl bristles
      B(0.11, 0.34, 0.44, -0.35, 0.58, 0.22, HIDE_D, { r: [0, -0.14, 0.16], t: PAT.streaks, a: 'breath' }),
      B(0.10, 0.26, 0.30, -0.30, 0.54, -0.32, HIDE_D, { r: [0, 0.18, 0.14], t: PAT.streaks, a: 'breath' }),
      B(0.10, 0.15, 0.22, 0, 0, 0, MANE, { o: [-0.23, -0.06, 0.12], r: [0, -0.24, 0.24], t: PAT.streaks, par: 'head' }),
      // Nostrils, scowling brow ridge, and deep-set eyes
      B(0.046, 0.056, 0.032, 0, 0, 0, NOSTRIL, { o: [-0.056, -0.065, 0.47], par: 'head' }),
      B(0.08, 0.045, 0.12, 0, 0, 0, MANE, { o: [-0.19, 0.13, 0.20], r: [0.18, 0, -0.20], par: 'head' }),
      B(0.05, 0.06, 0.06, 0, 0, 0, 0x1a120e, { o: [-0.20, 0.08, 0.21], par: 'head' }),
      B(0.025, 0.025, 0.025, 0, 0, 0, 0xd8a864, { o: [-0.205, 0.09, 0.225], par: 'head' }),
      // Curved 3-segment razor ivory tusks + upper tusk stub
      B(0.06, 0.14, 0.06, 0, 0, 0, TUSK2, { o: [-0.14, -0.10, 0.32], r: [0.38, -0.28, 0.58], t: PAT.bands, par: 'head' }),
      B(0.048, 0.14, 0.048, 0, 0, 0, TUSK, { o: [-0.20, 0.01, 0.38], r: [0.22, -0.22, -0.12], par: 'head' }),
      B(0.032, 0.09, 0.032, 0, 0, 0, 0xfdfaf0, { o: [-0.20, 0.10, 0.40], r: [-0.05, -0.15, -0.42], par: 'head' }),
      B(0.042, 0.075, 0.042, 0, 0, 0, TUSK2, { o: [-0.15, -0.04, 0.24], r: [0.18, -0.20, 0.65], par: 'head' }),
      // Alert notched bristle ears
      B(0.10, 0.17, 0.06, -0.19, 0.20, 0.02, MANE, { o: [-0.05, 0.07, -0.01], r: [-0.22, 0.22, 0.48], a: 'earA', par: 'head', n: 'ear' }),
      B(0.06, 0.11, 0.03, 0, 0, 0, SNOUT, { o: [-0.05, 0.06, 0.02], r: [-0.22, 0.22, 0.48], par: 'ear' }),
      // 2-segment trotting legs with dewclaws & cloven hooves (y = 0)
      B(0.16, 0.19, 0.17, -0.22, 0.34, 0.32, HIDE_D, { o: [0, -0.08, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.11, 0.14, 0.12, 0, -0.16, 0, MANE, { o: [0, -0.06, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.05, 0.045, 0.06, 0, 0, 0, HOOF, { o: [0, -0.11, -0.05], r: [-0.35, 0, 0], par: 'flk' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [-0.032, -0.145, 0.02], par: 'flk' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [0.032, -0.145, 0.02], par: 'flk' }),
      B(0.16, 0.19, 0.18, -0.20, 0.34, -0.36, dark(HIDE, 0.76), { o: [0, -0.08, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.11, 0.14, 0.12, 0, -0.16, 0, MANE, { o: [0, -0.06, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [-0.032, -0.145, 0.02], par: 'hlk' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [0.032, -0.145, 0.02], par: 'hlk' }),
    ]),
  ];
}

// ---- 4. Hare (dune_skipper, hw=0.3, h=0.4) ----
function duneSkipper(): Part[] {
  const SAND = 0xd4b26a, CREAM = 0xeee0bc, TAWNY = 0xb8924a, STRIPE = 0x8e6b32;
  const EAR_TIP = 0x463422, PINK = 0xe2a89e, NOSE = 0xd88480, PUFF = 0xf8f4ec;
  return [
    // Sleek arched desert hare body with warm saddle marking & tapered chest
    B(0.27, 0.20, 0.44, 0, 0.24, -0.02, SAND, { r: [-0.14, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.16, 0.06, 0.38, 0, 0.33, -0.04, STRIPE, { r: [-0.14, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.22, 0.13, 0.36, 0, 0.16, 0.04, CREAM, { t: PAT.streaks, a: 'breath' }),
    B(0.30, 0.22, 0.24, 0, 0.23, -0.20, TAWNY, { r: [-0.08, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.20, 0.14, 0.14, 0, 0.26, 0.18, CREAM, { r: [0.22, 0, 0], t: PAT.streaks, a: 'breath' }),
    // Sculpted head, muzzle, twitchy nose, whiskers, tall swept desert ears
    B(0.20, 0.17, 0.22, 0, 0.31, 0.22, SAND, { o: [0, 0.02, 0.04], t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.14, 0.06, 0.16, 0, 0, 0, TAWNY, { o: [0, 0.10, 0.02], r: [0.10, 0, 0], par: 'head' }),
    B(0.12, 0.10, 0.11, 0, 0, 0, CREAM, { o: [0, -0.02, 0.17], par: 'head' }),
    B(0.056, 0.042, 0.036, 0, 0, 0, NOSE, { o: [0, -0.005, 0.228], par: 'head' }),
    // Multi-tuft cotton puff tail
    B(0.11, 0.11, 0.11, 0, 0.24, -0.32, PUFF, { o: [0, 0.03, -0.05], t: PAT.blotches, a: 'tail', n: 'tail' }),
    B(0.085, 0.085, 0.085, 0, 0, 0, CREAM, { o: [0, 0.065, -0.095], r: [0.4, 0.6, 0], par: 'tail' }),
    ...sym([
      // Glossy dark eyes, pale eye-ring, and whisker tufts
      B(0.038, 0.065, 0.065, 0, 0, 0, CREAM, { o: [-0.098, 0.04, 0.07], par: 'head' }),
      B(0.035, 0.054, 0.054, 0, 0, 0, 0x121018, { o: [-0.102, 0.04, 0.072], par: 'head' }),
      B(0.024, 0.024, 0.024, 0, 0, 0, 0xfaf8f2, { o: [-0.105, 0.054, 0.084], par: 'head' }),
      B(0.09, 0.018, 0.02, 0, 0, 0, CREAM, { o: [-0.095, -0.025, 0.19], r: [0, 0.35, -0.10], par: 'head' }),
      // Tall 4-layer swept desert jackrabbit ears with dark tips
      B(0.068, 0.24, 0.048, -0.06, 0.10, -0.02, SAND, { o: [-0.03, 0.12, -0.05], r: [-0.44, 0.12, 0.24], t: PAT.streaks, a: 'earA', par: 'head', n: 'ear' }),
      B(0.042, 0.18, 0.022, 0, 0, 0, PINK, { o: [-0.03, 0.115, -0.03], r: [-0.44, 0.12, 0.24], par: 'ear' }),
      B(0.058, 0.095, 0.042, 0, 0, 0, EAR_TIP, { o: [-0.065, 0.255, -0.11], r: [-0.48, 0.12, 0.26], par: 'ear' }),
      // Agile forelegs grounded at y = 0
      B(0.065, 0.11, 0.07, -0.10, 0.17, 0.16, TAWNY, { o: [0, -0.05, 0], a: 'legA', n: 'fl' }),
      B(0.06, 0.08, 0.095, 0, -0.09, 0, CREAM, { o: [0, -0.04, 0.022], a: 'shinA', par: 'fl' }),
      // Coiled spring-loaded crouching hind haunches & long desert paws grounded at y = 0
      B(0.105, 0.18, 0.14, -0.14, 0.21, -0.18, TAWNY, { o: [0, -0.05, 0.04], r: [-0.56, 0, 0.08], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.068, 0.12, 0.072, 0, -0.13, -0.05, SAND, { o: [0, -0.02, 0.05], r: [0.76, 0, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.078, 0.05, 0.21, 0, 0, 0, CREAM, { o: [0, -0.055, 0.125], par: 'hlk' }),
    ]),
  ];
}

// ---- 5. Fish (glimmerfin, hw=0.2, h=0.3) ----
function glimmerfin(): Part[] {
  const BACK = 0x2e82aa, FLANK = 0x62bcdb, BELLY = 0xdcf0f6, FIN = 0x8ce8ee, FIN_D = 0x246284;
  const HEAD = 0x4ca6c8, IRIS = 0xf0cc52, GOLD = 0x9ef4f8;
  return [
    // Hydrodynamic diamond-beveled iridescent scaled body
    B(0.14, 0.19, 0.32, 0, 0.16, 0.02, FLANK, { t: PAT.scales, a: 'breath' }),
    B(0.10, 0.07, 0.30, 0, 0.26, 0.0, BACK, { t: PAT.scales, a: 'breath' }),
    B(0.11, 0.07, 0.28, 0, 0.06, 0.03, BELLY, { t: PAT.scales, a: 'breath' }),
    // Tapered sculpted head, snout, and articulated mouth
    B(0.12, 0.16, 0.14, 0, 0.16, 0.23, HEAD, { t: PAT.scales }),
    B(0.09, 0.10, 0.08, 0, 0.155, 0.32, BACK, { r: [0.18, 0, 0], t: PAT.scales }),
    B(0.075, 0.04, 0.06, 0, 0.105, 0.33, BELLY, { r: [-0.15, 0, 0] }),
    // Multi-ray arched spiny dorsal fin & adipose fin
    B(0.024, 0.12, 0.10, 0, 0.32, 0.04, FIN, { r: [-0.28, 0, 0], t: PAT.plumes, e: 0.28 }),
    B(0.024, 0.10, 0.12, 0, 0.31, -0.05, FIN_D, { r: [-0.36, 0, 0], t: PAT.plumes, e: 0.18 }),
    B(0.02, 0.06, 0.08, 0, 0.26, -0.15, GOLD, { r: [-0.42, 0, 0], e: 0.35 }),
    // Articulated S-curve swimming tail (tail -> tail2) with crescent forked caudal fin
    B(0.085, 0.13, 0.18, 0, 0.16, -0.14, HEAD, { o: [0, 0, -0.09], t: PAT.scales, a: 'tail', n: 'tail' }),
    B(0.022, 0.065, 0.10, 0, 0, 0, FIN_D, { o: [0, -0.08, -0.05], r: [0.38, 0, 0], par: 'tail' }),
    B(0.026, 0.085, 0.20, 0, 0, -0.17, FIN_D, { o: [0, 0.065, -0.095], r: [0.46, 0, 0], t: PAT.plumes, a: 'tail2', par: 'tail', n: 'tail2' }),
    B(0.024, 0.055, 0.10, 0, 0, 0, GOLD, { o: [0, 0.12, -0.18], r: [0.52, 0, 0], e: 0.35, par: 'tail2' }),
    B(0.026, 0.085, 0.20, 0, 0, 0, FIN_D, { o: [0, -0.065, -0.095], r: [-0.46, 0, 0], t: PAT.plumes, par: 'tail2' }),
    B(0.024, 0.055, 0.10, 0, 0, 0, GOLD, { o: [0, -0.12, -0.18], r: [-0.52, 0, 0], e: 0.35, par: 'tail2' }),
    B(0.022, 0.10, 0.10, 0, 0, 0, FIN, { o: [0, 0, -0.05], e: 0.28, par: 'tail2' }),
    ...sym([
      // Hydrodynamic flank bevels, gill operculum plates, shimmering lateral line, eyes, pelvic & pectoral fins
      B(0.032, 0.08, 0.28, -0.065, 0.225, 0.01, BACK, { r: [0, 0, 0.45], t: PAT.scales, a: 'breath' }),
      B(0.032, 0.08, 0.26, -0.065, 0.095, 0.02, BELLY, { r: [0, 0, -0.45], t: PAT.scales, a: 'breath' }),
      B(0.034, 0.13, 0.075, -0.072, 0.155, 0.16, BACK, { r: [0, 0.22, 0], t: PAT.plate }),
      B(0.022, 0.038, 0.27, -0.074, 0.17, 0.01, GOLD, { e: 0.3, t: PAT.scales, a: 'breath' }),
      B(0.032, 0.056, 0.056, -0.064, 0.19, 0.24, IRIS),
      B(0.036, 0.032, 0.032, -0.066, 0.19, 0.246, 0x10141c),
      B(0.024, 0.065, 0.095, -0.042, 0.04, 0.02, FIN, { r: [0.32, 0, 0.48], e: 0.15 }),
      B(0.025, 0.095, 0.15, -0.076, 0.12, 0.11, FIN, { o: [-0.055, -0.01, -0.05], r: [0.12, 0.58, 0.36], t: PAT.plumes, e: 0.22, a: 'finA' }),
    ]),
  ];
}

// ---- 6. Tama (gloomshade, hw=0.3, h=1.8, FACELESS: no par, no s[2]=0.04, no 0xc8a0ff) ----
function gloomshade(): Part[] {
  const CLOAK = 0x241e38, CORE = 0x151122, TATTER = 0x362d54, TRIM = 0x5c5084, BONE = 0x74689c;
  const HEAD = 0x2a2342, HOOD = 0x1e1832, HEM = 0x1a142c;
  return [
    // Layered hunched V-tapered shadow-cloak torso with angled lapels & spine spikes
    B(0.38, 0.56, 0.26, 0, 1.04, 0, CORE, { t: PAT.streaks }),
    B(0.58, 0.24, 0.34, 0, 1.28, 0.02, CLOAK, { r: [0.14, 0, 0], t: PAT.streaks }),
    B(0.46, 0.36, 0.08, 0, 1.06, 0.15, CLOAK, { r: [0.06, 0, 0], t: PAT.streaks }),
    B(0.42, 0.12, 0.30, 0, 0.76, 0, CORE, { t: PAT.bands }),
    B(0.48, 0.10, 0.34, 0, 0.80, 0.02, TATTER, { r: [0.08, 0, 0], t: PAT.plate }),
    B(0.34, 0.14, 0.08, 0, 0.84, 0.16, TRIM, { r: [-0.14, 0, 0], t: PAT.streaks }),
    // Jagged shadow dorsal spine ridges
    B(0.07, 0.20, 0.09, 0, 1.32, -0.18, TATTER, { r: [-0.52, 0, 0], t: PAT.streaks }),
    B(0.06, 0.18, 0.08, 0, 1.12, -0.18, TRIM, { r: [-0.62, 0, 0] }),
    B(0.055, 0.14, 0.07, 0, 0.94, -0.16, TATTER, { r: [-0.68, 0, 0] }),
    // Asymmetrical hunched ragged layered shoulders
    B(0.26, 0.19, 0.32, -0.34, 1.33, 0.0, TATTER, { r: [0.12, 0, 0.32], t: PAT.streaks }),
    B(0.18, 0.14, 0.24, -0.44, 1.40, -0.04, TRIM, { r: [-0.15, 0, 0.55], t: PAT.streaks }),
    B(0.24, 0.15, 0.30, 0.33, 1.28, 0.02, CLOAK, { r: [0.12, 0, -0.24], t: PAT.streaks }),
    B(0.16, 0.12, 0.22, 0.42, 1.34, -0.02, TATTER, { r: [-0.12, 0, -0.46], t: PAT.streaks }),
    // Smooth faceless head (no `o`) + dramatic swept gothic hood & rear crescent wisps (o[2] <= 0.04 < 0.18)
    B(0.36, 0.38, 0.36, 0, 1.54, 0.04, HEAD, { t: PAT.streaks, a: 'head' }),
    B(0.44, 0.11, 0.42, 0, 1.54, 0.04, HOOD, { o: [0, 0.21, -0.03], r: [-0.06, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.36, 0.34, 0.16, 0, 1.54, 0.04, HOOD, { o: [0, 0.10, -0.24], r: [-0.42, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.24, 0.28, 0.12, 0, 1.54, 0.04, TATTER, { o: [0, 0.25, -0.34], r: [-0.82, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.14, 0.22, 0.09, 0, 1.54, 0.04, TRIM, { o: [0, 0.33, -0.46], r: [-1.12, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.46, 0.10, 0.36, 0, 1.54, 0.04, TATTER, { o: [0, -0.19, -0.04], t: PAT.streaks, a: 'head' }),
    // Flowing shredded cloak & hanging front/rear shadow tatters
    B(0.44, 0.96, 0.06, 0, 1.30, -0.16, CLOAK, { o: [0, -0.48, -0.02], t: PAT.streaks, a: 'cape' }),
    B(0.14, 0.58, 0.06, 0, 0.82, -0.19, TATTER, { o: [0, -0.29, -0.02], t: PAT.streaks, a: 'tendril' }),
    B(0.16, 0.42, 0.06, 0, 0.74, 0.14, TATTER, { o: [0, -0.21, 0], t: PAT.streaks, a: 'tendril', ap: 2.3 }),
    ...sym([
      // Swept ghostly rib inlays wrapping chest flanks
      B(0.09, 0.048, 0.14, -0.20, 1.18, 0.09, BONE, { r: [0, -0.25, -0.18] }),
      B(0.09, 0.048, 0.14, -0.19, 1.06, 0.09, TRIM, { r: [0, -0.22, -0.14] }),
      B(0.08, 0.046, 0.13, -0.18, 0.94, 0.08, TRIM, { r: [0, -0.18, -0.10] }),
      // Side hood cowl drapes + swept dark hood-crest horns (behind front face)
      B(0.075, 0.36, 0.34, 0, 1.54, 0.04, CLOAK, { o: [-0.21, 0.02, -0.03], r: [0, 0, 0.08], t: PAT.streaks, a: 'head' }),
      B(0.065, 0.24, 0.07, 0, 1.54, 0.04, TRIM, { o: [-0.18, 0.26, -0.14], r: [-0.52, 0, 0.42], t: PAT.streaks, a: 'head' }),
      B(0.11, 0.14, 0.18, -0.22, 0.82, 0.04, CLOAK, { r: [0.08, -0.22, 0.24], t: PAT.streaks }),
      // Side shredded cloak ribbons
      B(0.12, 0.56, 0.06, -0.19, 0.88, -0.17, mixCol(CLOAK, TATTER, 0.6), { o: [0, -0.28, -0.02], t: PAT.streaks, a: 'tendril', ap: 1.4 }),
      B(0.09, 0.44, 0.055, -0.25, 0.80, -0.08, HEM, { o: [0, -0.22, 0], r: [0, 0, 0.10], t: PAT.streaks, a: 'tendril', ap: 2.8 }),
      // Long clawed shadow arms with elbow spurs & 3 sweeping talons (shared pivot, no par)
      B(0.16, 0.46, 0.16, -0.36, 1.24, 0.02, CLOAK, { o: [0, -0.22, 0], t: PAT.streaks, a: 'armA' }),
      B(0.12, 0.42, 0.07, -0.36, 1.24, 0.02, TATTER, { o: [-0.03, -0.34, -0.08], r: [0.14, 0, 0.10], t: PAT.streaks, a: 'armA' }),
      B(0.06, 0.14, 0.08, -0.36, 1.24, 0.02, TRIM, { o: [-0.08, -0.40, -0.06], r: [-0.45, 0, 0.35], a: 'armA' }),
      B(0.12, 0.36, 0.12, -0.36, 1.24, 0.02, CORE, { o: [0, -0.58, 0.04], r: [-0.16, 0, 0], a: 'armA' }),
      B(0.035, 0.20, 0.05, -0.36, 1.24, 0.02, BONE, { o: [-0.05, -0.82, 0.08], r: [-0.18, 0, 0.16], a: 'armA' }),
      B(0.035, 0.22, 0.05, -0.36, 1.24, 0.02, BONE, { o: [0.0, -0.85, 0.11], r: [-0.22, 0, 0.0], a: 'armA' }),
      B(0.032, 0.18, 0.05, -0.36, 1.24, 0.02, TRIM, { o: [0.045, -0.81, 0.08], r: [-0.15, 0, -0.14], a: 'armA' }),
      // Tapered shadow legs with knee wraps & pointed boots grounded at y = 0
      B(0.17, 0.42, 0.17, -0.13, 0.74, 0, CORE, { o: [0, -0.20, 0], t: PAT.streaks, a: 'legA' }),
      B(0.15, 0.12, 0.10, -0.13, 0.74, 0, TATTER, { o: [0, -0.38, 0.06], r: [-0.16, 0, 0], a: 'legA' }),
      B(0.13, 0.38, 0.16, -0.13, 0.74, 0, dark(CORE, 0.8), { o: [0, -0.55, 0.02], a: 'legA' }),
    ]),
  ];
}

// ---- 7. Kantak (thornling, hw=0.3, h=1.0, FACELESS: no par, no s[2]=0.04, no 0xffe06a) ----
function thornling(): Part[] {
  const MOSS = 0x528234, LEAF = 0x6ca442, SEPAL = 0x3c6b26, BARK = 0x583c22, BARK_HI = 0x6e4c2c;
  const ROOT = 0x3e2816, THORN = 0x361c14, PETAL = 0xe2452f, PETAL_D = 0xb42a20;
  return [
    // Twisted bark torso with angled mossy chest plates, leaf skirt & serrated spine thorns
    B(0.38, 0.34, 0.26, 0, 0.57, 0, BARK, { t: PAT.streaks }),
    B(0.44, 0.22, 0.30, 0, 0.63, 0.01, MOSS, { r: [0.06, 0, 0], t: PAT.blotches }),
    B(0.34, 0.10, 0.26, 0, 0.42, 0, ROOT, { t: PAT.streaks }),
    B(0.28, 0.14, 0.06, 0, 0.40, 0.14, SEPAL, { r: [-0.22, 0, 0], t: PAT.blotches }),
    B(0.26, 0.14, 0.06, 0, 0.40, -0.14, SEPAL, { r: [0.22, 0, 0], t: PAT.blotches }),
    B(0.06, 0.16, 0.06, 0, 0.74, -0.16, THORN, { r: [-0.68, 0, 0] }),
    B(0.06, 0.16, 0.06, 0, 0.62, -0.17, THORN, { r: [-0.78, 0, 0] }),
    B(0.055, 0.14, 0.055, 0, 0.50, -0.16, THORN, { r: [-0.84, 0, 0] }),
    B(0.05, 0.12, 0.05, 0, 0.40, -0.14, THORN, { r: [-0.90, 0, 0] }),
    // Smooth mossy faceless head at y = 0.875 (matches elder_thorn buds) + lush multi-petal crimson flower crown
    B(0.28, 0.25, 0.28, 0, 0.875, 0, 0x649440, { t: PAT.blotches, a: 'head' }),
    B(0.34, 0.065, 0.32, 0, 0.875, 0, SEPAL, { o: [0, 0.128, -0.02], t: PAT.blotches, a: 'head' }),
    B(0.14, 0.08, 0.14, 0, 0.875, 0, SEPAL, { o: [0, 0.185, -0.02], r: [0, 0.78, 0], a: 'head' }),
    B(0.11, 0.18, 0.11, 0, 0.875, 0, PETAL, { o: [0, 0.275, -0.02], r: [0, 0.78, 0], t: PAT.plumes, a: 'head' }),
    B(0.12, 0.14, 0.06, 0, 0.875, 0, PETAL_D, { o: [0, 0.25, -0.095], r: [-0.48, 0, 0], t: PAT.plumes, a: 'head' }),
    B(0.12, 0.13, 0.06, 0, 0.875, 0, PETAL, { o: [0, 0.24, 0.055], r: [0.44, 0, 0], t: PAT.plumes, a: 'head' }),
    ...sym([
      // Side flower petals, angled outer petals & flared leaf sepals (o[2] <= 0.05 < 0.14)
      B(0.06, 0.14, 0.12, 0, 0.875, 0, PETAL, { o: [-0.08, 0.255, -0.02], r: [0, 0, 0.50], t: PAT.plumes, a: 'head' }),
      B(0.055, 0.11, 0.09, 0, 0.875, 0, PETAL_D, { o: [-0.11, 0.215, -0.07], r: [-0.30, 0.45, 0.65], a: 'head' }),
      B(0.16, 0.05, 0.10, 0, 0.875, 0, LEAF, { o: [-0.15, 0.16, -0.03], r: [0, 0, 0.58], t: PAT.blotches, a: 'head' }),
      B(0.048, 0.14, 0.05, 0, 0.875, 0, THORN, { o: [-0.13, 0.16, -0.11], r: [-0.42, 0, 0.52], a: 'head' }),
      // Angled chest bark-rib flanges
      B(0.10, 0.20, 0.08, -0.17, 0.59, 0.13, BARK_HI, { r: [0.08, -0.26, 0.18], t: PAT.streaks }),
      // Layered mossy shoulder leaf fronds & protruding shoulder thorns
      B(0.24, 0.07, 0.25, -0.25, 0.72, 0, LEAF, { r: [0, 0, 0.36], t: PAT.blotches }),
      B(0.18, 0.06, 0.20, -0.20, 0.77, -0.02, SEPAL, { r: [-0.20, 0, 0.56], t: PAT.blotches }),
      B(0.048, 0.13, 0.05, -0.32, 0.78, -0.04, THORN, { r: [-0.25, 0, 0.68] }),
      // Hanging thorny back vines
      B(0.05, 0.34, 0.05, -0.14, 0.60, -0.16, SEPAL, { o: [0, -0.17, 0], t: PAT.streaks, a: 'tendril', ap: 1.2 }),
      // Prickly bramble arms with mossy cuffs, thorns & briar claws
      B(0.12, 0.34, 0.12, -0.26, 0.70, 0, BARK, { o: [0, -0.16, 0], t: PAT.streaks, a: 'armA' }),
      B(0.16, 0.09, 0.16, -0.26, 0.70, 0, MOSS, { o: [0, -0.08, 0], r: [0, 0, 0.15], t: PAT.blotches, a: 'armA' }),
      B(0.05, 0.11, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.08, -0.16, 0], r: [0, 0, 0.75], a: 'armA' }),
      B(0.05, 0.10, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.075, -0.27, 0.03], r: [0.22, 0, 0.85], a: 'armA' }),
      B(0.045, 0.11, 0.05, -0.26, 0.70, 0, BARK_HI, { o: [0, -0.36, 0.03], r: [-0.25, 0, 0.10], a: 'armA' }),
      // Woody root-legs with bark knee-knots and splayed root-feet grounded at y = 0
      B(0.14, 0.38, 0.14, -0.11, 0.40, 0, BARK, { o: [0, -0.19, 0], t: PAT.streaks, a: 'legA' }),
      B(0.12, 0.08, 0.08, -0.11, 0.40, 0, BARK_HI, { o: [0, -0.18, 0.06], r: [0.18, 0, 0], a: 'legA' }),
      B(0.16, 0.06, 0.18, -0.11, 0.40, 0, ROOT, { o: [-0.02, -0.37, 0.05], a: 'legA' }),
      B(0.055, 0.05, 0.12, -0.11, 0.40, 0, BARK, { o: [-0.07, -0.375, 0.11], r: [0, 0.35, 0], a: 'legA' }),
    ]),
  ];
}

// ---- 8. Kinva (gelcap, hw=0.4, h=0.7) ----
function gelcap(): Part[] {
  const JELLY = 0x6cd298, JELLY_D = 0x4eb47c, CORE = 0x9cf8a8, BUB = 0xc8ffe0;
  const CAP = 0xd85848, CAP_D = 0xb03a2e, CAP_HI = 0xe8705e, SPOT = 0xf4ebd6, GILL = 0xe6d8be, GILL_D = 0xcbb896;
  return [
    // Squishy beveled octagonal-feel mushroom jelly body
    B(0.64, 0.13, 0.64, 0, 0.065, 0, JELLY_D, { t: PAT.blotches, a: 'squash' }),
    B(0.56, 0.11, 0.56, 0, 0.055, 0, JELLY_D, { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
    B(0.54, 0.38, 0.54, 0, 0.30, 0, JELLY, { t: PAT.blotches, a: 'squash' }),
    B(0.46, 0.34, 0.46, 0, 0.30, 0, mixCol(JELLY, JELLY_D, 0.3), { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
    // Inner suspended glowing nucleus and floating crystal bubbles
    B(0.25, 0.21, 0.25, 0, 0.28, 0.02, CORE, { r: [0.35, 0.68, 0.22], t: PAT.crystal, e: 0.9, a: 'pulse' }),
    B(0.085, 0.085, 0.085, -0.17, 0.18, 0.14, BUB, { r: [0.4, 0.4, 0], e: 0.55, a: 'squash' }),
    B(0.075, 0.075, 0.075, 0.18, 0.36, 0.08, BUB, { r: [0.4, 0.4, 0], e: 0.55, a: 'squash' }),
    B(0.07, 0.07, 0.07, -0.12, 0.38, -0.14, BUB, { e: 0.5, a: 'squash' }),
    B(0.06, 0.06, 0.06, 0.15, 0.16, -0.15, CORE, { e: 0.6, a: 'squash' }),
    // Cute mouth dimple
    B(0.095, 0.04, 0.04, 0, 0.21, 0.275, 0x2e744a, { a: 'squash' }),
    // Fluted radial underside mushroom gills
    B(0.68, 0.07, 0.68, 0, 0.51, 0, GILL, { t: PAT.streaks, a: 'squash' }),
    ...ring(4, (_c, _s, i) => B(0.76, 0.04, 0.08, 0, 0.50, 0, GILL_D, { r: [0, i * 0.785, 0], a: 'squash' })),
    // Domed 4-tier coral-scarlet toadstool cap with beveled octagonal brim
    B(0.86, 0.10, 0.86, 0, 0.57, 0, CAP_D, { t: PAT.blotches, a: 'squash' }),
    B(0.76, 0.09, 0.76, 0, 0.575, 0, CAP_D, { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
    B(0.76, 0.14, 0.76, 0, 0.66, 0, CAP, { t: PAT.blotches, a: 'squash' }),
    B(0.56, 0.11, 0.56, 0, 0.75, 0, CAP_HI, { t: PAT.blotches, a: 'squash' }),
    B(0.32, 0.065, 0.32, 0, 0.81, 0, CAP_HI, { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
    // Baby side-shroom budding from right cap flank
    B(0.08, 0.12, 0.08, 0.32, 0.44, -0.06, GILL, { r: [0, 0, -0.55], a: 'squash' }),
    B(0.20, 0.07, 0.20, 0.38, 0.49, -0.06, CAP, { r: [0, 0.4, -0.55], t: PAT.blotches, a: 'squash' }),
    B(0.06, 0.03, 0.06, 0.41, 0.53, -0.05, SPOT, { r: [0, 0.4, -0.55], a: 'squash' }),
    // Raised cream cap warts
    B(0.14, 0.045, 0.14, 0, 0.84, 0.03, SPOT, { a: 'squash' }),
    B(0.12, 0.05, 0.12, 0.04, 0.70, 0.34, SPOT, { r: [0.35, 0, 0], a: 'squash' }),
    B(0.11, 0.05, 0.11, -0.06, 0.70, -0.34, SPOT, { r: [-0.35, 0, 0], a: 'squash' }),
    ...sym([
      // Recessed dark sockets + expressive glossy eyes + specular gleam + cheeks
      B(0.115, 0.125, 0.03, -0.13, 0.31, 0.265, JELLY_D, { a: 'squash' }),
      B(0.09, 0.11, 0.04, -0.13, 0.31, 0.275, 0x16141e, { a: 'squash' }),
      B(0.035, 0.035, 0.045, -0.11, 0.34, 0.28, 0xffffff, { a: 'squash' }),
      B(0.065, 0.04, 0.03, -0.21, 0.25, 0.26, CORE, { e: 0.45, a: 'squash' }),
      // Symmetrical beveled cap spots
      B(0.13, 0.05, 0.13, -0.30, 0.68, 0.16, SPOT, { r: [0.18, 0, 0.38], a: 'squash' }),
      B(0.11, 0.05, 0.11, -0.34, 0.60, -0.20, SPOT, { r: [-0.20, 0, 0.45], a: 'squash' }),
    ]),
  ];
}

// ---- 9. Kaddam (bog_lurker, hw=0.4, h=1.5, FACELESS: no par, no s[2]=0.04, no 0xb8ff6a) ----
function bogLurker(): Part[] {
  const MUD = 0x444c2e, MIRE = 0x2a301a, MOSS = 0x4e6e2e, LICHEN = 0x668e3a, ROOT = 0x5c462c;
  const ROOT_D = 0x42301e, WEED = 0x385222, LILY = 0x3c7834, REED = 0x527a30, CAT = 0x6a4424, SHROOM = 0xc8b48a;
  return [
    // Hulking V-tapered swamp-mud torso with moss mantle, gnarled root ribs & back hump
    B(0.66, 0.50, 0.44, 0, 0.88, 0, MUD, { t: PAT.blotches }),
    B(0.76, 0.26, 0.50, 0, 1.13, -0.02, MOSS, { r: [0.08, 0, 0], t: PAT.blotches }),
    B(0.56, 0.18, 0.38, 0, 0.60, 0, MIRE, { t: PAT.blotches }),
    B(0.56, 0.36, 0.22, 0, 1.00, -0.26, MOSS, { r: [0.18, 0, 0], t: PAT.blotches }),
    B(0.42, 0.22, 0.18, 0, 1.18, -0.32, LICHEN, { r: [0.24, 0, 0], t: PAT.blotches }),
    // Exposed gnarled cypress-root ribcage bars
    B(0.60, 0.075, 0.09, 0, 1.03, 0.21, ROOT, { r: [0, 0, 0.06], t: PAT.streaks }),
    B(0.56, 0.075, 0.09, 0, 0.89, 0.21, ROOT, { r: [0, 0, -0.05], t: PAT.streaks }),
    B(0.50, 0.07, 0.08, 0, 0.75, 0.20, ROOT_D, { t: PAT.streaks }),
    B(0.11, 0.42, 0.09, 0, 0.90, 0.20, ROOT_D, { t: PAT.streaks }),
    // Hanging swamp-kelp curtain down center back & front loin-vine
    B(0.10, 0.58, 0.06, 0, 1.10, -0.38, WEED, { o: [0, -0.29, 0], t: PAT.streaks, a: 'tendril' }),
    B(0.20, 0.30, 0.06, 0, 0.58, 0.19, WEED, { o: [0, -0.15, 0], t: PAT.streaks, a: 'tendril', ap: 2.1 }),
    // Smooth mossy faceless head + lily-pad, shelf-shroom & cattail reed crest (all o[2] <= 0.04 < 0.19)
    B(0.38, 0.34, 0.36, 0, 1.30, 0.08, 0x4e5c32, { t: PAT.blotches, a: 'head' }),
    B(0.46, 0.06, 0.42, 0, 1.30, 0.08, LILY, { o: [0, 0.18, -0.02], r: [-0.08, 0, 0.06], t: PAT.blotches, a: 'head' }),
    B(0.28, 0.055, 0.26, 0, 1.30, 0.08, LICHEN, { o: [0.10, 0.205, -0.08], r: [0, 0.40, -0.08], t: PAT.blotches, a: 'head' }),
    B(0.16, 0.05, 0.14, 0, 1.30, 0.08, SHROOM, { o: [-0.14, 0.14, -0.12], r: [-0.15, 0.3, 0.25], a: 'head' }),
    B(0.05, 0.36, 0.05, 0, 1.30, 0.08, REED, { o: [-0.12, 0.31, -0.10], r: [-0.20, 0, 0.18], a: 'head' }),
    B(0.085, 0.15, 0.085, 0, 1.30, 0.08, CAT, { o: [-0.14, 0.39, -0.12], r: [-0.20, 0, 0.18], t: PAT.streaks, a: 'head' }),
    B(0.05, 0.30, 0.05, 0, 1.30, 0.08, REED, { o: [0.13, 0.28, -0.12], r: [-0.30, 0, -0.22], a: 'head' }),
    ...sym([
      // Rear-head mossy driftwood brow spurs (strictly behind front face, o[2] = -0.08 < 0.19)
      B(0.065, 0.16, 0.07, 0, 1.30, 0.08, ROOT, { o: [-0.18, 0.17, -0.08], r: [-0.34, 0, 0.48], t: PAT.streaks, a: 'head' }),
      // Angled torso flank boulders & wide moss-draped shoulders with driftwood spikes
      B(0.14, 0.40, 0.34, -0.36, 0.86, 0.0, MIRE, { r: [0, 0, 0.16], t: PAT.blotches }),
      B(0.30, 0.25, 0.34, -0.45, 1.11, 0.02, MUD, { r: [0, 0, 0.14], t: PAT.blotches }),
      B(0.32, 0.09, 0.36, -0.45, 1.24, 0.02, LICHEN, { r: [0, 0, 0.16], t: PAT.blotches }),
      B(0.08, 0.24, 0.08, -0.52, 1.32, -0.06, ROOT, { r: [-0.24, 0, 0.48], t: PAT.streaks }),
      B(0.16, 0.05, 0.14, -0.56, 1.14, 0.06, SHROOM, { r: [0, 0.25, 0.20] }),
      // Hanging back swamp-weed vines
      B(0.085, 0.50, 0.06, -0.23, 1.08, -0.35, WEED, { o: [0, -0.25, 0], t: PAT.streaks, a: 'tendril', ap: 1.3 }),
      // Long heavy gorilla-like mire arms with driftwood elbow spurs, kelp strips & clubbed fists
      B(0.22, 0.46, 0.22, -0.46, 1.04, 0.02, MUD, { o: [0, -0.22, 0], t: PAT.blotches, a: 'armA' }),
      B(0.08, 0.16, 0.08, -0.46, 1.04, 0.02, ROOT, { o: [-0.13, -0.38, -0.06], r: [-0.35, 0, 0.45], t: PAT.streaks, a: 'armA' }),
      B(0.26, 0.11, 0.26, -0.46, 1.04, 0.02, MOSS, { o: [-0.02, -0.42, 0.02], r: [0, 0, 0.18], t: PAT.blotches, a: 'armA' }),
      B(0.25, 0.38, 0.25, -0.46, 1.04, 0.02, 0x363e24, { o: [0, -0.57, 0.04], r: [-0.14, 0, 0], t: PAT.streaks, a: 'armA' }),
      B(0.20, 0.14, 0.20, -0.46, 1.04, 0.02, ROOT_D, { o: [0, -0.74, 0.07], t: PAT.streaks, a: 'armA' }),
      B(0.065, 0.38, 0.07, -0.46, 1.04, 0.02, WEED, { o: [-0.13, -0.45, -0.04], t: PAT.streaks, a: 'armA' }),
      // Thick heavy mire-pillar legs with root knee guards & broad mud-feet grounded at y = 0
      B(0.24, 0.52, 0.24, -0.19, 0.56, 0, 0x384026, { o: [0, -0.25, 0], t: PAT.blotches, a: 'legA' }),
      B(0.20, 0.12, 0.10, -0.19, 0.56, 0, ROOT, { o: [0, -0.24, 0.12], r: [0.15, 0, 0], t: PAT.streaks, a: 'legA' }),
      B(0.28, 0.12, 0.34, -0.19, 0.56, 0, MIRE, { o: [0, -0.50, 0.06], a: 'legA' }),
    ]),
  ];
}

// ---- 10. Vaka (frost_stalker, hw=0.4, h=0.9) ----
function frostStalker(): Part[] {
  const SNOW = 0xdae8f4, FROST = 0xb2cce2, RUFF = 0xecf5fc, SLATE = 0x7e9ab8, DARK = 0x4c6278;
  const PAW = 0x52687e, ICE = 0x86e8ff, ICE_HI = 0xc4f6ff, EYE = 0x56e4ff, NOSE = 0x1a222e;
  return [
    // Deep athletic arctic predator torso tapering to lean waist & haunches
    B(0.50, 0.42, 0.52, 0, 0.63, 0.22, SNOW, { r: [0.06, 0, 0], t: PAT.streaks, a: 'breath', n: 'body' }),
    B(0.40, 0.32, 0.42, 0, 0.60, -0.16, FROST, { r: [-0.04, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.38, 0.34, 0, 0.61, -0.42, FROST, { r: [-0.10, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.36, 0.12, 0.46, 0, 0.42, 0.18, RUFF, { r: [0.10, 0, 0], t: PAT.streaks, a: 'breath' }),
    // Shaggy multi-layered frost-mane ruff & hackles
    B(0.60, 0.44, 0.28, 0, 0.69, 0.44, RUFF, { r: [0.18, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.44, 0.26, 0.22, 0, 0.46, 0.48, mixCol(SNOW, FROST, 0.45), { r: [0.28, 0, 0], t: PAT.streaks }),
    B(0.34, 0.16, 0.24, 0, 0.88, 0.40, RUFF, { r: [-0.28, 0, 0], t: PAT.streaks }),
    // 6-spike serrated glowing glacial-ice dorsal spine ridge
    B(0.08, 0.18, 0.11, 0, 0.90, 0.44, ICE_HI, { r: [-0.40, 0.78, 0], t: PAT.crystal, e: 0.5 }),
    B(0.10, 0.24, 0.13, 0, 0.91, 0.24, ICE, { r: [-0.46, 0.78, 0], t: PAT.crystal, e: 0.55 }),
    B(0.10, 0.26, 0.13, 0, 0.90, 0.04, ICE_HI, { r: [-0.50, 0.78, 0], t: PAT.crystal, e: 0.6 }),
    B(0.09, 0.21, 0.12, 0, 0.86, -0.16, ICE, { r: [-0.54, 0.78, 0], t: PAT.crystal, e: 0.5 }),
    B(0.075, 0.16, 0.10, 0, 0.83, -0.34, ICE_HI, { r: [-0.58, 0.78, 0], t: PAT.crystal, e: 0.45 }),
    B(0.06, 0.12, 0.08, 0, 0.79, -0.48, ICE, { r: [-0.65, 0.78, 0], t: PAT.crystal, e: 0.4 }),
    // Sculpted wolf neck, armored skull, muzzle, nose, and hinged snarling lower jaw
    B(0.28, 0.26, 0.30, 0, 0.67, 0.48, SNOW, { o: [0, 0.05, 0.10], r: [0.55, 0, 0], t: PAT.streaks, a: 'neck', n: 'neck' }),
    B(0.35, 0.27, 0.34, 0, 0.12, 0.21, SNOW, { t: PAT.streaks, a: 'head', par: 'neck', n: 'head' }),
    B(0.24, 0.09, 0.28, 0, 0, 0, SLATE, { o: [0, 0.14, 0.04], r: [0.10, 0, 0], t: PAT.streaks, par: 'head' }),
    B(0.20, 0.13, 0.26, 0, 0, 0, FROST, { o: [0, 0.0, 0.27], par: 'head' }),
    B(0.12, 0.05, 0.22, 0, 0, 0, SLATE, { o: [0, 0.065, 0.26], r: [0.08, 0, 0], par: 'head' }),
    B(0.095, 0.06, 0.055, 0, 0, 0, NOSE, { o: [0, 0.03, 0.40], par: 'head' }),
    B(0.17, 0.075, 0.25, 0, -0.07, 0.12, SLATE, { o: [0, -0.02, 0.14], a: 'jawB', k: 0.65, par: 'head', n: 'jaw' }),
    // Bushy 2-segment ice-tipped wolf tail
    B(0.15, 0.15, 0.35, 0, 0.66, -0.56, FROST, { o: [0, -0.02, -0.17], r: [-0.18, 0, 0], t: PAT.streaks, a: 'tail', n: 'tail' }),
    B(0.06, 0.09, 0.18, 0, 0, 0, ICE, { o: [0, 0.08, -0.18], r: [-0.45, 0, 0], t: PAT.crystal, e: 0.45, par: 'tail' }),
    B(0.17, 0.16, 0.32, 0, -0.04, -0.30, RUFF, { o: [0, -0.02, -0.16], r: [-0.10, 0, 0], t: PAT.streaks, a: 'tail2', par: 'tail', n: 't2' }),
    B(0.08, 0.08, 0.16, 0, 0, 0, ICE_HI, { o: [0, 0.01, -0.34], r: [0, 0, 0.78], t: PAT.crystal, e: 0.55, par: 't2' }),
    ...sym([
      // Flank frost-shard shoulder spurs
      B(0.07, 0.22, 0.09, -0.29, 0.74, 0.34, ICE, { r: [-0.38, 0, 0.58], t: PAT.crystal, e: 0.5 }),
      B(0.06, 0.18, 0.08, -0.27, 0.68, 0.14, ICE_HI, { r: [-0.44, 0, 0.72], t: PAT.crystal, e: 0.45 }),
      // Shaggy cheek ruffs, upper & lower fangs, recessed glowing glacial eyes, scowling brows, swept ears
      B(0.09, 0.15, 0.20, 0, 0, 0, RUFF, { o: [-0.20, -0.03, 0], r: [0, -0.28, 0.24], t: PAT.streaks, par: 'head' }),
      B(0.026, 0.065, 0.026, 0, 0, 0, 0xf4faff, { o: [-0.068, -0.08, 0.35], par: 'head' }),
      B(0.024, 0.055, 0.024, 0, 0, 0, 0xe8f6ff, { o: [-0.06, 0.035, 0.24], par: 'jaw' }),
      B(0.088, 0.065, 0.03, 0, 0, 0, DARK, { o: [-0.11, 0.06, 0.165], r: [0, 0, -0.18], par: 'head' }),
      B(0.078, 0.045, 0.04, 0, 0, 0, EYE, { o: [-0.11, 0.06, 0.175], r: [0, 0, -0.18], e: 0.95, par: 'head' }),
      B(0.10, 0.04, 0.08, 0, 0, 0, SLATE, { o: [-0.11, 0.105, 0.165], r: [0.14, 0, -0.24], par: 'head' }),
      B(0.085, 0.19, 0.075, -0.12, 0.14, -0.04, SLATE, { o: [-0.02, 0.095, -0.02], r: [-0.26, 0.16, 0.24], a: 'earA', par: 'head', n: 'ear' }),
      B(0.045, 0.13, 0.03, 0, 0, 0, RUFF, { o: [-0.02, 0.085, 0.01], r: [-0.26, 0.16, 0.24], par: 'ear' }),
      // 2-segment agile loping legs with frost spurs & 3-clawed paws grounded at y = 0
      B(0.135, 0.26, 0.165, -0.19, 0.48, 0.34, FROST, { o: [0, -0.12, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.055, 0.12, 0.06, 0, 0, 0, ICE, { o: [-0.075, -0.14, -0.04], r: [-0.35, 0, 0.45], t: PAT.crystal, e: 0.4, par: 'fl' }),
      B(0.095, 0.22, 0.11, 0, -0.24, 0, SLATE, { o: [0, -0.10, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.115, 0.06, 0.165, 0, 0, 0, PAW, { o: [0, -0.21, 0.03], par: 'flk' }),
      B(0.025, 0.035, 0.06, 0, 0, 0, ICE_HI, { o: [-0.035, -0.222, 0.11], par: 'flk' }),
      B(0.025, 0.035, 0.06, 0, 0, 0, ICE_HI, { o: [0.035, -0.222, 0.11], par: 'flk' }),
      B(0.145, 0.26, 0.185, -0.19, 0.48, -0.40, FROST, { o: [0, -0.12, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.05, 0.11, 0.055, 0, 0, 0, ICE_HI, { o: [-0.075, -0.12, -0.05], r: [-0.40, 0, 0.42], t: PAT.crystal, e: 0.4, par: 'hl' }),
      B(0.095, 0.22, 0.11, 0, -0.24, 0, SLATE, { o: [0, -0.10, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.115, 0.06, 0.165, 0, 0, 0, PAW, { o: [0, -0.21, 0.03], par: 'hlk' }),
    ]),
  ];
}

// ---- 11. Angār (cinder_wisp, hw=0.25, h=0.5) ----
function cinderWisp(): Part[] {
  const MAGMA = 0xff6e1a, CORE_HI = 0xff9828, FLAME = 0xfff4b0, GOLD = 0xffc838;
  const ASH = 0x241c20, ASH2 = 0x3a2c32, BRASS = 0xb87e2c, SPARK = 0xff8c24;
  const cy = 0.34;
  return [
    // Dual-faceted molten magma core
    B(0.24, 0.24, 0.24, 0, cy, 0, MAGMA, { r: [0.78, 0.78, 0], t: PAT.ember, e: 1.1, a: 'pulse' }),
    B(0.21, 0.21, 0.21, 0, cy, 0, CORE_HI, { r: [0, 0.78, 0.78], t: PAT.ember, e: 1.15, a: 'pulse', ap: 1.5 }),
    // Blazing star-flame cross & rising 3-tier flickering crown tongue
    B(0.40, 0.075, 0.075, 0, cy, 0, FLAME, { e: 1.15, a: 'bob' }),
    B(0.075, 0.46, 0.075, 0, cy, 0, FLAME, { e: 1.15, a: 'bob' }),
    B(0.075, 0.075, 0.40, 0, cy, 0, FLAME, { e: 1.15, a: 'bob' }),
    B(0.12, 0.18, 0.12, 0, cy + 0.19, 0, GOLD, { r: [0, 0.78, 0], e: 1.1, a: 'pulse', ap: 0.7 }),
    B(0.07, 0.14, 0.07, 0, cy + 0.30, 0, FLAME, { r: [0.12, 0.35, 0], e: 1.2, a: 'pulse', ap: 1.4 }),
    // Hanging ember-ash cinder tails below core
    ...ring(4, (c, s, i) => B(0.045, 0.16, 0.045, c * 0.11, cy - 0.12, s * 0.11, i % 2 ? MAGMA : ASH2, {
      o: [0, -0.08, 0], r: [0, 0.78, 0], t: PAT.ember, e: i % 2 ? 0.85 : 0.3, a: 'tendril', ap: i * 1.57,
    })),
    // Beveled octagonal charred-obsidian iron gyroscopic censer cage (orbitX)
    ...ring(8, (c, s, i) => B(0.042, 0.20, 0.052, 0, cy, 0, i % 2 ? ASH2 : ASH, {
      o: [c * 0.25, s * 0.25, 0], r: [0, 0, (i / 8) * 6.2832], t: PAT.ember, e: 0.3, a: 'orbitX',
    })),
    ...ring(4, (c, s) => B(0.075, 0.075, 0.075, 0, cy, 0, BRASS, {
      o: [c * 0.27, s * 0.27, 0], r: [0.4, 0.4, 0.78], t: PAT.plate, e: 0.45, a: 'orbitX',
    })),
    // Counter-rotating rune-etched golden ember inner arcs (spin2)
    ...ring(6, (c, s, i) => B(0.13, 0.04, 0.045, 0, cy, 0, i % 2 ? GOLD : BRASS, {
      o: [c * 0.30, Math.sin(i * 1.05) * 0.06, s * 0.30], r: [0.22, -i * 1.047, 0], t: PAT.runes, e: 0.85, a: 'spin2',
    })),
    // 6 orbiting faceted ember sparks (balanced radius)
    ...ring(6, (c, s, i) => B(0.068, 0.068, 0.068, 0, cy, 0, i % 2 ? FLAME : SPARK, {
      o: [c * 0.37, Math.sin(i * 2.09) * 0.14, s * 0.37],
      r: [0.6, 0.6, 0], t: PAT.crystal, e: 1.0, a: i % 2 ? 'drift' : 'spin', ap: i * 1.05,
    })),
  ];
}

// ---- 12. Silahādak (stonegnawer, hw=0.42, h=0.6) ----
function stonegnawer(): Part[] {
  // Keep dorsal carapace plates colored 0x7a6e62 so elder_gnawer replaces them cleanly.
  const PLATE = 0x7a6e62, BODY = 0x584e46, UNDER = 0x423a34, JOINT = 0x2c2622;
  const EYE = 0xff6828, MAW = 0xe05218, VENT = 0xff7a2e;
  return [
    // Heavy subterranean armored hull with glowing furnace seam under-core
    B(0.62, 0.24, 0.84, 0, 0.28, -0.02, UNDER, { t: PAT.chitin, n: 'body' }),
    B(0.68, 0.28, 0.38, 0, 0.34, 0.24, BODY, { t: PAT.chitin }),
    B(0.54, 0.24, 0.28, 0, 0.28, -0.44, dark(BODY, 0.86), { t: PAT.chitin }),
    // 4-tier vaulted overlapping stone-chitin dorsal carapace plates + serrated dorsal keel
    B(0.72, 0.13, 0.30, 0, 0.51, 0.25, PLATE, { r: [0.16, 0, 0], t: PAT.plate }),
    B(0.18, 0.09, 0.24, 0, 0.60, 0.24, PLATE, { r: [0.16, 0, 0], t: PAT.plate }),
    B(0.66, 0.14, 0.32, 0, 0.55, -0.03, PLATE, { r: [0.10, 0, 0], t: PAT.plate }),
    B(0.16, 0.10, 0.26, 0, 0.64, -0.04, PLATE, { r: [0.10, 0, 0], t: PAT.plate }),
    B(0.54, 0.13, 0.28, 0, 0.46, -0.31, PLATE, { r: [-0.18, 0, 0], t: PAT.plate }),
    B(0.13, 0.09, 0.22, 0, 0.53, -0.32, PLATE, { r: [-0.22, 0, 0], t: PAT.plate }),
    B(0.36, 0.11, 0.20, 0, 0.35, -0.50, PLATE, { r: [-0.38, 0, 0], t: PAT.plate }),
    // Armored head, 2-segment curved nasal horn, brow visor, glowing furnace maw
    B(0.42, 0.22, 0.28, 0, 0.30, 0.44, BODY, { o: [0, 0.05, 0.08], r: [0.18, 0, 0], t: PAT.plate, a: 'head', n: 'head' }),
    B(0.38, 0.08, 0.24, 0, 0, 0, PLATE, { o: [0, 0.14, 0.08], r: [0.22, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.10, 0.14, 0.10, 0, 0, 0, PLATE, { o: [0, 0.18, 0.14], r: [0.48, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.065, 0.12, 0.065, 0, 0, 0, JOINT, { o: [0, 0.27, 0.20], r: [0.18, 0, 0], par: 'head' }),
    B(0.22, 0.065, 0.06, 0, 0, 0, MAW, { o: [0, -0.05, 0.19], e: 0.72, par: 'head' }),
    ...sym([
      // Beveled side carapace skirts, glowing inter-plate furnace vents & rear pygidial tail-spikes
      B(0.11, 0.15, 0.34, -0.36, 0.37, 0.12, PLATE, { r: [0, 0, 0.22], t: PAT.plate }),
      B(0.10, 0.14, 0.30, -0.33, 0.34, -0.22, PLATE, { r: [0, 0, 0.24], t: PAT.plate }),
      B(0.04, 0.045, 0.20, -0.32, 0.44, 0.10, VENT, { e: 0.65 }),
      B(0.04, 0.04, 0.18, -0.29, 0.41, -0.20, VENT, { e: 0.6 }),
      B(0.065, 0.065, 0.16, -0.14, 0.30, -0.58, JOINT, { r: [-0.25, 0.24, 0] }),
      // Brow horns, cheek flanges, recessed furnace eyes, and serrated crushing pincer mandibles
      B(0.06, 0.10, 0.06, 0, 0, 0, JOINT, { o: [-0.17, 0.14, 0.12], r: [0.35, -0.22, 0.42], par: 'head' }),
      B(0.08, 0.12, 0.18, 0, 0, 0, PLATE, { o: [-0.22, 0.04, 0.06], r: [0.10, -0.26, 0.24], t: PAT.plate, par: 'head' }),
      B(0.088, 0.075, 0.04, 0, 0, 0, JOINT, { o: [-0.15, 0.05, 0.185], par: 'head' }),
      B(0.075, 0.055, 0.05, 0, 0, 0, EYE, { o: [-0.15, 0.05, 0.195], e: 0.95, par: 'head' }),
      B(0.085, 0.095, 0.25, -0.14, -0.05, 0.16, JOINT, { o: [-0.06, 0, 0.13], r: [0, -0.36, 0], t: PAT.plate, a: 'mandA', par: 'head', n: 'md' }),
      B(0.065, 0.075, 0.16, 0, 0, 0, PLATE, { o: [0.02, 0, 0.25], r: [0, 0.74, 0], t: PAT.plate, par: 'md' }),
      B(0.04, 0.05, 0.06, 0, 0, 0, JOINT, { o: [0.00, 0, 0.16], r: [0, 0.95, 0], par: 'md' }),
    ]),
    // 6 sculpted articulated beetle legs grounded at y = 0
    ...crawlLegs(0.29, 0.24, [0.24, -0.04, -0.32], [0.24, 0, -0.26], 0.22, 0.32, 0.09, 0.24, 0.078, UNDER, JOINT, 1.0, PLATE),
  ];
}

// ---- 13. Lūta (cave_skitter, hw=0.3, h=0.4) ----
function caveSkitter(): Part[] {
  const CHIT = 0x26202e, CHIT2 = 0x3a2e46, ABD = 0x2c2238, MARK = 0x9c2448, DARK = 0x1a1420;
  const FANG = 0xe4d4e0, EYE = 0xff2c52, EYE2 = 0xff5a78;
  return [
    // Faceted banded cephalothorax, narrow pedicel waist, bulbous multi-tiered patterned abdomen
    B(0.32, 0.18, 0.30, 0, 0.24, 0.12, CHIT, { t: PAT.chitin }),
    B(0.24, 0.07, 0.26, 0, 0.34, 0.12, CHIT2, { r: [0.08, 0, 0], t: PAT.chitin }),
    B(0.14, 0.11, 0.11, 0, 0.23, -0.06, DARK, { t: PAT.chitin }),
    B(0.44, 0.30, 0.46, 0, 0.30, -0.29, ABD, { t: PAT.blotches, a: 'breath' }),
    B(0.34, 0.10, 0.38, 0, 0.46, -0.29, CHIT2, { r: [-0.08, 0, 0], t: PAT.chitin, a: 'breath' }),
    // Glowing crimson spider hourglass & dorsal spine bristles
    B(0.16, 0.05, 0.18, 0, 0.505, -0.24, MARK, { r: [0, 0.785, 0], e: 0.55, a: 'breath' }),
    B(0.11, 0.05, 0.12, 0, 0.49, -0.39, MARK, { r: [-0.15, 0.785, 0], e: 0.5, a: 'breath' }),
    B(0.04, 0.10, 0.04, 0, 0.49, -0.14, DARK, { r: [-0.45, 0, 0] }),
    B(0.04, 0.10, 0.04, 0, 0.46, -0.46, DARK, { r: [-0.75, 0, 0] }),
    // Arachnid face plate
    B(0.26, 0.16, 0.12, 0, 0.24, 0.26, CHIT, { o: [0, 0.01, 0.02], t: PAT.chitin, a: 'head', n: 'head' }),
    ...sym([
      // Beveled abdomen flank ribs & articulated twin rear spinnerets
      B(0.08, 0.18, 0.36, -0.23, 0.31, -0.29, CHIT2, { r: [0, 0, 0.24], t: PAT.chitin, a: 'breath' }),
      B(0.05, 0.05, 0.11, -0.075, 0.24, -0.54, CHIT2, { r: [-0.18, -0.22, 0] }),
      // Cluster of 6 glowing crimson spider eyes (3 per side) + angled brow plate
      B(0.11, 0.035, 0.06, 0, 0, 0, DARK, { o: [-0.07, 0.075, 0.075], r: [0.16, 0, -0.18], par: 'head' }),
      B(0.054, 0.054, 0.036, 0, 0, 0, EYE, { o: [-0.042, 0.038, 0.082], e: 1.05, par: 'head' }),
      B(0.036, 0.036, 0.035, 0, 0, 0, EYE2, { o: [-0.095, 0.025, 0.072], e: 1.0, par: 'head' }),
      B(0.028, 0.028, 0.032, 0, 0, 0, EYE2, { o: [-0.125, 0.05, 0.058], e: 0.9, par: 'head' }),
      // Pedipalp feelers
      B(0.035, 0.035, 0.14, -0.11, -0.02, 0.05, CHIT2, { o: [-0.04, -0.01, 0.07], r: [0.22, -0.42, 0], a: 'mandA', k: 0.6, par: 'head' }),
      // Snapping chelicerae and curved venom fangs
      B(0.058, 0.085, 0.095, -0.058, -0.04, 0.05, DARK, { o: [-0.02, -0.02, 0.06], r: [0.35, -0.15, 0], a: 'mandA', par: 'head', n: 'ch' }),
      B(0.026, 0.068, 0.026, 0, 0, 0, FANG, { o: [0.012, -0.065, 0.095], r: [0.22, 0.35, -0.22], par: 'ch' }),
    ]),
    // 8 sculpted articulated spider legs fanning radially in a wave grounded at y = 0
    ...crawlLegs(0.14, 0.24, [0.20, 0.13, 0.06, -0.01], [0.55, 0.18, -0.18, -0.55], 0.28, 0.52, 0.052, 0.34, 0.042, CHIT2, DARK, 0.85, MARK),
  ];
}

// ---- 14. Jatu (crag_bat, hw=0.25, h=0.4) ----
function cragBat(): Part[] {
  const FUR = 0x342c3c, DARK = 0x221c2a, CHEST = 0x52445c, MEMB = 0x563c52, MEMB_D = 0x3e2a3c;
  const BONE = 0x1e1624, EAR_IN = 0x765064, EYE = 0xffca40, FANG = 0xf6f2ec, CLAW = 0xc8bcaa;
  return [
    // Compact furry bat torso with angled chest keel, neck ruff & webbed tail membrane
    B(0.20, 0.22, 0.28, 0, 0.22, 0, FUR, { t: PAT.streaks, a: 'breath', n: 'body' }),
    B(0.16, 0.15, 0.14, 0, 0.21, 0.10, CHEST, { r: [0.16, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.23, 0.10, 0.12, 0, 0.28, 0.10, CHEST, { r: [0.22, 0, 0], t: PAT.streaks }),
    B(0.18, 0.028, 0.15, 0, 0.16, -0.19, MEMB, { r: [-0.14, 0, 0], t: PAT.streaks }),
    B(0.03, 0.03, 0.16, 0, 0.16, -0.22, BONE, { r: [-0.14, 0, 0] }),
    // Sharp vampire bat head, leaf-nose crest, and snarling jaw
    B(0.20, 0.17, 0.18, 0, 0.28, 0.16, FUR, { t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.11, 0.075, 0.08, 0, 0, 0, DARK, { o: [0, -0.02, 0.11], par: 'head' }),
    B(0.052, 0.072, 0.03, 0, 0, 0, CHEST, { o: [0, 0.025, 0.145], r: [0.28, 0, 0], par: 'head' }),
    B(0.085, 0.04, 0.08, 0, -0.055, 0.07, DARK, { o: [0, -0.015, 0.04], a: 'jawB', k: 0.45, par: 'head' }),
    ...sym([
      // Hooked hind raptor talons (claw)
      B(0.04, 0.04, 0.10, -0.065, 0.14, -0.16, BONE, { o: [0, -0.01, -0.04], a: 'claw', n: 'clw' }),
      B(0.022, 0.022, 0.06, 0, 0, 0, CLAW, { o: [-0.015, -0.03, -0.09], r: [0.55, -0.2, 0], par: 'clw' }),
      B(0.022, 0.022, 0.06, 0, 0, 0, CLAW, { o: [0.015, -0.03, -0.09], r: [0.55, 0.2, 0], par: 'clw' }),
      // Sharp fangs, scowling brow ridges, and glowing amber predator eyes
      B(0.022, 0.048, 0.022, 0, 0, 0, FANG, { o: [-0.032, -0.068, 0.122], par: 'head' }),
      B(0.065, 0.026, 0.05, 0, 0, 0, DARK, { o: [-0.058, 0.052, 0.092], r: [0, 0, -0.26], par: 'head' }),
      B(0.045, 0.04, 0.035, 0, 0, 0, EYE, { o: [-0.055, 0.025, 0.094], e: 0.95, par: 'head' }),
      // Large notched radar ears with inner ear ridges
      B(0.078, 0.19, 0.048, -0.065, 0.08, -0.01, DARK, { o: [-0.032, 0.095, 0], r: [0.10, 0.16, 0.32], a: 'earA', par: 'head', n: 'ear' }),
      B(0.046, 0.13, 0.022, 0, 0, 0, EAR_IN, { o: [-0.032, 0.085, 0.018], r: [0.10, 0.16, 0.32], par: 'ear' }),
      B(0.036, 0.055, 0.03, 0, 0, 0, FUR, { o: [-0.065, 0.18, -0.01], r: [0.10, 0.16, 0.42], par: 'ear' }),
      // Two-stage articulated leathery bat wings (wingA -> wingA2) with bone spars, thumb hook & scalloped panels
      B(0.35, 0.036, 0.042, -0.09, 0.25, 0.02, BONE, { o: [-0.165, 0.01, 0.04], r: [0, 0.12, 0], a: 'wingA', n: 'wg' }),
      B(0.33, 0.022, 0.23, 0, 0, 0, MEMB, { o: [-0.165, 0, -0.05], t: PAT.streaks, par: 'wg' }),
      B(0.20, 0.02, 0.10, 0, 0, 0, MEMB_D, { o: [-0.14, -0.003, -0.17], r: [0, 0.18, 0], par: 'wg' }),
      B(0.028, 0.07, 0.028, 0, 0, 0, CLAW, { o: [-0.32, 0.035, 0.085], r: [0.34, 0, 0.42], par: 'wg' }),
      B(0.40, 0.032, 0.034, -0.32, 0.01, 0.06, BONE, { o: [-0.20, 0, -0.02], r: [0, -0.08, 0], a: 'wingA2', par: 'wg', n: 'wt' }),
      B(0.35, 0.026, 0.028, 0, 0, 0, BONE, { o: [-0.16, -0.005, -0.105], r: [0, -0.48, 0], par: 'wt' }),
      B(0.28, 0.025, 0.026, 0, 0, 0, BONE, { o: [-0.09, -0.005, -0.15], r: [0, -0.94, 0], par: 'wt' }),
      B(0.20, 0.022, 0.024, 0, 0, 0, BONE, { o: [-0.03, -0.005, -0.15], r: [0, -1.32, 0], par: 'wt' }),
      B(0.36, 0.02, 0.16, 0, 0, 0, MEMB, { o: [-0.19, -0.004, -0.09], r: [0, -0.15, 0], t: PAT.streaks, par: 'wt' }),
      B(0.24, 0.02, 0.15, 0, 0, 0, MEMB_D, { o: [-0.10, -0.004, -0.145], r: [0, -0.58, 0], t: PAT.streaks, par: 'wt' }),
      B(0.14, 0.02, 0.09, 0, 0, 0, BONE, { o: [-0.36, 0.002, -0.08], r: [0, -0.26, 0], par: 'wt' }),
    ]),
  ];
}

// ---- 15. Nihirakka (rustbound, hw=0.4, h=1.9, FACELESS: no par, no s[2]=0.04, no 0xff8a3a) ----
function rustbound(): Part[] {
  const RUST = 0x8c5434, PATINA = 0xa8643c, OXIDE = 0x5a463c, STEEL = 0x6c727e, STEEL_HI = 0x848c98;
  const GUN = 0x363a42, BOLT = 0x464a54, GRATE = 0x221816, CORE = 0x762c18, BOW = 0x7e8692, COPPER = 0xb4703e;
  return [
    // Heavy V-tapered riveted boiler-plate torso, angled pectoral plates, furnace grate & steam backpack
    B(0.66, 0.56, 0.40, 0, 1.12, 0, RUST, { t: PAT.plate }),
    B(0.72, 0.24, 0.44, 0, 1.28, 0.02, PATINA, { r: [0.06, 0, 0], t: PAT.plate }),
    B(0.48, 0.18, 0.34, 0, 0.78, 0, GUN, { t: PAT.masonry }),
    B(0.56, 0.10, 0.38, 0, 0.84, 0.01, STEEL, { t: PAT.plate }),
    B(0.48, 0.12, 0.44, 0, 1.41, 0.01, OXIDE, { t: PAT.plate }),
    // Rear steam-boiler tank with copper band
    B(0.46, 0.46, 0.22, 0, 1.15, -0.28, OXIDE, { t: PAT.masonry }),
    B(0.48, 0.08, 0.24, 0, 1.24, -0.28, COPPER, { t: PAT.plate }),
    B(0.48, 0.08, 0.24, 0, 1.02, -0.28, COPPER, { t: PAT.plate }),
    // Recessed iron-barred chest firebox grate
    B(0.36, 0.26, 0.06, 0, 1.13, 0.20, GRATE),
    B(0.28, 0.18, 0.05, 0, 1.13, 0.21, CORE, { t: PAT.ember }),
    B(0.045, 0.27, 0.055, -0.10, 1.13, 0.225, BOLT),
    B(0.045, 0.27, 0.055, 0, 1.13, 0.225, BOLT),
    B(0.045, 0.27, 0.055, 0.10, 1.13, 0.225, BOLT),
    // Smooth faceless steel head (no `o`) + weathered iron crested helm & rear neck-lame (all o[2] <= 0.04 < 0.20)
    B(0.40, 0.40, 0.38, 0, 1.62, 0, STEEL, { t: PAT.plate, a: 'head' }),
    B(0.48, 0.10, 0.44, 0, 1.62, 0, GUN, { o: [0, 0.22, -0.02], r: [-0.06, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.11, 0.18, 0.38, 0, 1.62, 0, RUST, { o: [0, 0.32, -0.06], r: [-0.14, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.06, 0.14, 0.28, 0, 1.62, 0, COPPER, { o: [0, 0.40, -0.10], r: [-0.22, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.44, 0.34, 0.08, 0, 1.62, 0, OXIDE, { o: [0, -0.06, -0.21], r: [0.10, 0, 0], t: PAT.plate, a: 'head' }),
    // Detailed bolted iron arbalest cross-launcher mounted on armA (shared pivot [-0.46, 1.32, 0], no par)
    B(0.14, 0.14, 0.62, -0.46, 1.32, 0, BOLT, { o: [-0.02, -0.58, 0.32], t: PAT.plate, a: 'armA' }),
    B(0.08, 0.06, 0.46, -0.46, 1.32, 0, COPPER, { o: [-0.02, -0.50, 0.38], t: PAT.plate, a: 'armA' }),
    B(0.36, 0.06, 0.075, -0.46, 1.32, 0, BOW, { o: [-0.25, -0.56, 0.50], r: [0, 0.34, 0], t: PAT.plate, a: 'armA' }),
    B(0.36, 0.06, 0.075, -0.46, 1.32, 0, BOW, { o: [0.21, -0.56, 0.50], r: [0, -0.34, 0], t: PAT.plate, a: 'armA' }),
    B(0.16, 0.05, 0.06, -0.46, 1.32, 0, STEEL_HI, { o: [-0.44, -0.56, 0.42], r: [0, 0.72, 0], t: PAT.plate, a: 'armA' }),
    B(0.16, 0.05, 0.06, -0.46, 1.32, 0, STEEL_HI, { o: [0.40, -0.56, 0.42], r: [0, -0.72, 0], t: PAT.plate, a: 'armA' }),
    B(0.05, 0.05, 0.50, -0.46, 1.32, 0, PATINA, { o: [-0.02, -0.50, 0.54], a: 'armA' }),
    B(0.09, 0.09, 0.09, -0.46, 1.32, 0, STEEL_HI, { o: [-0.02, -0.50, 0.80], r: [0, 0.78, 0], t: PAT.plate, a: 'armA' }),
    // Heavy bolted iron ram-buckler on off-hand armB
    B(0.10, 0.42, 0.34, 0.46, 1.32, 0, OXIDE, { o: [0.14, -0.50, 0.06], r: [0, 0.12, 0], t: PAT.plate, a: 'armB' }),
    B(0.06, 0.30, 0.24, 0.46, 1.32, 0, RUST, { o: [0.18, -0.50, 0.06], r: [0, 0.12, 0], t: PAT.plate, a: 'armB' }),
    B(0.10, 0.10, 0.10, 0.46, 1.32, 0, COPPER, { o: [0.21, -0.50, 0.06], r: [0.78, 0, 0], t: PAT.plate, a: 'armB' }),
    ...sym([
      // Twin angled steam-boiler exhaust chimneys & caps
      B(0.10, 0.28, 0.10, -0.15, 1.46, -0.28, GUN, { r: [-0.14, 0, 0.12], t: PAT.masonry }),
      B(0.13, 0.05, 0.13, -0.17, 1.60, -0.30, COPPER, { r: [-0.14, 0, 0.12], t: PAT.plate }),
      // Layered angled hip tassets & helm ear-bolts
      B(0.24, 0.22, 0.36, -0.27, 0.75, 0.02, STEEL, { r: [0, 0, 0.16], t: PAT.plate }),
      B(0.20, 0.16, 0.30, -0.30, 0.62, 0.02, RUST, { r: [0, 0, 0.22], t: PAT.plate }),
      B(0.075, 0.12, 0.12, 0, 1.62, 0, COPPER, { o: [-0.22, 0.02, -0.02], t: PAT.plate, a: 'head' }),
      // Layered 3-tier riveted spiked pauldrons & piston-braced heavy arms
      B(0.32, 0.18, 0.36, -0.46, 1.32, 0, PATINA, { o: [-0.04, 0.05, 0], r: [0, 0, 0.26], t: PAT.plate, a: 'armA' }),
      B(0.28, 0.12, 0.32, -0.46, 1.32, 0, STEEL, { o: [-0.08, -0.06, 0], r: [0, 0, 0.18], t: PAT.plate, a: 'armA' }),
      B(0.07, 0.14, 0.07, -0.46, 1.32, 0, STEEL_HI, { o: [-0.16, 0.16, 0], r: [0, 0.78, 0.35], t: PAT.plate, a: 'armA' }),
      B(0.20, 0.38, 0.20, -0.46, 1.32, 0, GUN, { o: [0, -0.22, 0], t: PAT.masonry, a: 'armA' }),
      B(0.24, 0.34, 0.25, -0.46, 1.32, 0, RUST, { o: [0, -0.52, 0.04], t: PAT.plate, a: 'armA' }),
      // Banded armored greaves with beveled knee-cops & iron sabatons grounded at y = 0
      B(0.24, 0.36, 0.24, -0.20, 0.72, 0, GUN, { o: [0, -0.18, 0], t: PAT.plate, a: 'legA' }),
      B(0.22, 0.15, 0.16, -0.20, 0.72, 0, PATINA, { o: [0, -0.36, 0.08], r: [-0.18, 0, 0], t: PAT.plate, a: 'legA' }),
      B(0.25, 0.30, 0.26, -0.20, 0.72, 0, STEEL, { o: [0, -0.52, 0], t: PAT.plate, a: 'legA' }),
      B(0.28, 0.12, 0.36, -0.20, 0.72, 0, GUN, { o: [0, -0.66, 0.06], t: PAT.plate, a: 'legA' }),
    ]),
  ];
}

// ---- 16. Paroha (sproutling, hw=0.25, h=0.6, FACELESS: no par, no s[2]=0.04, no 0xffe06a) ----
function sproutling(): Part[] {
  const SPROUT = 0x64d252, LIME = 0x86e86c, LEAF = 0x3c8a32, STEM = 0xaaf28c;
  const BARK = 0x664628, BARK_HI = 0x7c5834, ROOT = 0x462e18, THORN = 0x3c2214;
  return [
    // Nimble twisted-bark acorn body with overlapping sepal collar & tiny spine thorns
    B(0.24, 0.20, 0.20, 0, 0.30, 0, BARK, { t: PAT.streaks }),
    B(0.23, 0.15, 0.22, 0, 0.35, 0, SPROUT, { t: PAT.blotches }),
    B(0.26, 0.075, 0.23, 0, 0.23, 0, ROOT, { t: PAT.streaks }),
    B(0.22, 0.05, 0.13, 0, 0.40, 0.10, LEAF, { r: [0.38, 0, 0], t: PAT.blotches }),
    B(0.22, 0.05, 0.13, 0, 0.40, -0.10, LEAF, { r: [-0.38, 0, 0], t: PAT.blotches }),
    B(0.04, 0.09, 0.05, 0, 0.35, -0.12, THORN, { r: [-0.65, 0, 0] }),
    B(0.036, 0.08, 0.05, 0, 0.26, -0.12, THORN, { r: [-0.75, 0, 0] }),
    // Smooth faceless green head (no `o`) + curved shoot stem, unfurling bud & rear leaf crest (o[2] <= 0.02 < 0.11)
    B(0.22, 0.20, 0.20, 0, 0.50, 0, SPROUT, { t: PAT.blotches, a: 'head' }),
    B(0.065, 0.10, 0.065, 0, 0.50, 0, LEAF, { o: [0, 0.135, -0.015], r: [-0.15, 0, 0], a: 'head' }),
    B(0.085, 0.10, 0.085, 0, 0.50, 0, STEM, { o: [0, 0.21, -0.02], r: [0, 0.785, 0], a: 'head' }),
    B(0.15, 0.11, 0.06, 0, 0.50, 0, LEAF, { o: [0, 0.085, -0.105], r: [-0.52, 0, 0], t: PAT.blotches, a: 'head' }),
    ...sym([
      // Layered side collar leaves & mossy waist tendrils
      B(0.13, 0.05, 0.19, -0.13, 0.40, 0, LIME, { r: [0, 0, 0.42], t: PAT.blotches }),
      B(0.05, 0.14, 0.06, -0.12, 0.24, -0.08, LEAF, { o: [0, -0.06, 0], r: [-0.25, 0, 0.22], a: 'tendril', ap: 0.9 }),
      // Twin sprouting curved leaf-fronds on top of head
      B(0.19, 0.05, 0.10, 0, 0.50, 0, LIME, { o: [-0.11, 0.195, -0.02], r: [-0.18, 0.16, 0.65], t: PAT.blotches, a: 'head' }),
      B(0.11, 0.05, 0.085, 0, 0.50, 0, STEM, { o: [-0.21, 0.225, -0.04], r: [-0.22, 0.18, 0.28], a: 'head' }),
      // Gnarled bark arms with leaf-blade fins & tiny briar tips
      B(0.075, 0.21, 0.075, -0.16, 0.37, 0, BARK, { o: [0, -0.10, 0], t: PAT.streaks, a: 'armA' }),
      B(0.09, 0.05, 0.06, -0.16, 0.37, 0, LIME, { o: [-0.055, -0.12, 0], r: [0, 0, 0.54], a: 'armA' }),
      B(0.045, 0.07, 0.05, -0.16, 0.37, 0, BARK_HI, { o: [0, -0.22, 0.02], r: [-0.25, 0, 0], a: 'armA' }),
      // Nimble gnarled root-legs and 2-toed splayed root-feet grounded at y = 0
      B(0.085, 0.20, 0.085, -0.08, 0.22, 0, BARK, { o: [0, -0.10, 0], t: PAT.streaks, a: 'legA' }),
      B(0.10, 0.05, 0.13, -0.08, 0.22, 0, ROOT, { o: [0, -0.195, 0.03], a: 'legA' }),
      B(0.042, 0.04, 0.09, -0.08, 0.22, 0, BARK_HI, { o: [-0.04, -0.20, 0.07], r: [0, 0.35, 0], a: 'legA' }),
    ]),
  ];
}

// ---- 17. Kīta (dune_mite, hw=0.3, h=0.4) ----
function duneMite(): Part[] {
  const GOLD = 0xd6b058, BRONZE = 0x9c7432, SUN = 0xf2d486, UMBER = 0x5c401a;
  const BELLY = 0x785624, STING = 0x361e12, VENOM = 0xd86220, EYE = 0xff8826;
  return [
    // Armored golden-sand scarab-scorpion body with 4 overlapping shell plates & dorsal keel
    B(0.40, 0.16, 0.56, 0, 0.20, 0, BELLY, { t: PAT.chitin }),
    B(0.45, 0.11, 0.22, 0, 0.30, 0.17, GOLD, { r: [0.16, 0, 0], t: PAT.chitin }),
    B(0.16, 0.055, 0.19, 0, 0.365, 0.17, SUN, { r: [0.16, 0, 0], t: PAT.plate }),
    B(0.47, 0.12, 0.24, 0, 0.335, -0.04, BRONZE, { r: [0.06, 0, 0], t: PAT.chitin }),
    B(0.16, 0.055, 0.21, 0, 0.40, -0.04, GOLD, { r: [0.06, 0, 0], t: PAT.plate }),
    B(0.38, 0.11, 0.20, 0, 0.285, -0.24, BRONZE, { r: [-0.18, 0, 0], t: PAT.chitin }),
    B(0.24, 0.08, 0.12, 0, 0.23, -0.34, UMBER, { r: [-0.34, 0, 0], t: PAT.chitin }),
    // Scarab head, brow visor, and curved nasal horn
    B(0.28, 0.14, 0.19, 0, 0.22, 0.30, mixCol(GOLD, BRONZE, 0.38), { o: [0, 0.02, 0.05], r: [0.18, 0, 0], t: PAT.chitin, a: 'head', n: 'head' }),
    B(0.075, 0.09, 0.075, 0, 0, 0, SUN, { o: [0, 0.10, 0.10], r: [0.44, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.045, 0.075, 0.045, 0, 0, 0, STING, { o: [0, 0.155, 0.145], r: [0.15, 0, 0], par: 'head' }),
    // Iconic 4-segment arching desert scorpion tail (tail -> tail2) with venom bulb & curved stinger
    B(0.115, 0.10, 0.20, 0, 0.26, -0.32, BRONZE, { o: [0, 0.07, -0.09], r: [0.66, 0, 0], t: PAT.chitin, a: 'tail', n: 'tail' }),
    B(0.095, 0.095, 0.19, 0, 0, 0, GOLD, { o: [0, 0.185, -0.14], r: [1.26, 0, 0], t: PAT.chitin, par: 'tail' }),
    B(0.095, 0.085, 0.14, 0, 0.27, -0.14, BRONZE, { o: [0, 0.04, 0.04], r: [0.36, 0, 0], t: PAT.chitin, a: 'tail2', par: 'tail', n: 't2' }),
    B(0.085, 0.085, 0.095, 0, 0, 0, VENOM, { o: [0, 0.045, 0.11], r: [0.4, 0.78, 0], e: 0.45, par: 't2' }),
    B(0.036, 0.036, 0.12, 0, 0, 0, STING, { o: [0, 0.02, 0.19], r: [-0.42, 0, 0], par: 't2' }),
    ...sym([
      // Beveled flank carapace plates
      B(0.07, 0.09, 0.26, -0.23, 0.24, 0.02, GOLD, { r: [0, 0, 0.28], t: PAT.chitin }),
      // Brow ridge, recessed glowing amber eyes, and serrated scorpion pincer claws
      B(0.065, 0.028, 0.06, 0, 0, 0, UMBER, { o: [-0.095, 0.062, 0.125], r: [0.15, 0, -0.20], par: 'head' }),
      B(0.052, 0.045, 0.035, 0, 0, 0, EYE, { o: [-0.095, 0.03, 0.135], e: 1.05, par: 'head' }),
      B(0.058, 0.06, 0.17, -0.09, -0.03, 0.11, 0x4a3016, { o: [-0.045, 0, 0.095], r: [0, -0.38, 0], t: PAT.chitin, a: 'mandA', par: 'head', n: 'md' }),
      B(0.055, 0.055, 0.12, 0, 0, 0, GOLD, { o: [-0.015, 0, 0.185], r: [0, 0.52, 0], t: PAT.plate, par: 'md' }),
      B(0.036, 0.042, 0.095, 0, 0, 0, STING, { o: [0.03, 0, 0.215], r: [0, 0.92, 0], par: 'md' }),
    ]),
    // 6 sculpted skittering desert legs grounded at y = 0
    ...crawlLegs(0.19, 0.19, [0.18, -0.02, -0.22], [0.32, 0, -0.32], 0.19, 0.42, 0.06, 0.28, 0.05, BRONZE, UMBER, 0.95, GOLD),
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
