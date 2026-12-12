// Complete Layered Procedural WebAudio SFX Library.
// Synthesizes crisp, multi-layered combat, elemental, skill, domain-boss, and progression audio
// from filtered noise transients, pitched body oscillators, FM metallic overtones, and sub-bass drops.

export const SFX_KEYS = [
  // Weapon family swings & heavy arts
  'swing_blade',
  'swing_heavy',
  'swing_spear',
  'swing_scythe',
  'swing_whip',
  'swing_staff',
  'swing_bow',
  'heavy_art_charge',
  'heavy_art_release',
  // 4 Elements & 6 Elemental Reactions
  'el_ember',
  'el_storm',
  'el_rift',
  'el_frost',
  'rx_eclipse',
  'rx_gravity_arc',
  'rx_overload',
  'rx_shatter',
  'rx_superconduct',
  'rx_crystal_collapse',
  // Quick-Swap Concerto Intro
  'concerto_ready',
  'concerto_intro',
  // Active Skill signatures
  'skill_cast',
  'skill_snare',
  'skill_nova',
  'skill_clone',
  'skill_spear',
  'skill_well',
  'skill_rift',
  'skill_aegis',
  'skill_gale',
  'skill_bulwark',
  'skill_frost',
  'skill_tidal',
  'skill_meteor',
  'skill_beam',
  'skill_chorus',
  'skill_eclipse',
  // Bespoke Domain Bosses & Progression
  'tempest_charge',
  'tempest_throw',
  'tempest_strike',
  'solar_charge',
  'solar_slam',
  'solar_shatter',
  'boss_frost_dash',
  'boss_frost_sweep',
  'boss_frost_spear',
  'boss_frost_domain',
  'boss_frost_nova',
  'frost_chill',
  'boss_telegraph',
  'awakening_milestone',
  'awakening_act',
  'landmark_discover',
  // Upgraded core combat SFX
  'parry_clang',
  'slash_finisher',
  'crit',
  // Expanded combat, Void-Rift, weapon-tech, mobility & world foley SFX (56 -> 70)
  'hitstop_crit',
  'void_rift_tear',
  'void_implode',
  'void_cleave',
  'armor_shatter',
  'prism_bounce',
  'sentry_zap',
  'dive_slam_impact',
  'loot_mythic_chime',
  'turning_quake',
  'warband_horn',
  'trial_gong',
  'waystone_warp',
  'wing_gust',
] as const;

export type SfxKey = (typeof SFX_KEYS)[number];

/** Signature combat, mobility, mount, echo, trial, storm, loot, victory & boss phase-shift SFX expansion cues. */
export const SIGNATURE_SFX_KEYS = [
  'parry_clash',
  'perfect_dodge',
  'ground_slam',
  'updraft_rush',
  'thunder_crack',
  'legendary_drop',
  'boss_phase_shift',
  'mount_gallop',
  'echo_summon',
  'wing_flap',
  'trial_wave_horn',
  'victory_fanfare',
] as const;

export type SignatureSfxKey = (typeof SIGNATURE_SFX_KEYS)[number];

/** Limit-Break, Horizon Waybeacon, Celestial Summon, Domain Nova, Sky Skiff & Siege Ballista SFX cues. */
export const LIMIT_BREAK_SFX_KEYS = [
  'waybeacon_ignite',
  'blade_wave_launch',
  'celestial_summon_roar',
  'domain_nova_shatter',
  'sky_skiff_hum',
  'siege_ballista_loose',
] as const;

export type LimitBreakSfxKey = (typeof LIMIT_BREAK_SFX_KEYS)[number];

/** Monumental landmark, astral chain, resonance pulse, & Soul-Shatter Execution SFX cues (Wave BY1). */
export const MONUMENTAL_SFX_KEYS = [
  'clock_tower_chime',
  'war_monument_oath',
  'astral_chain_lock',
  'execution_verdict_cleave',
  'resonance_pulse_boom',
  'sanctuary_fountain_shimmer',
] as const;

export type MonumentalSfxKey = (typeof MONUMENTAL_SFX_KEYS)[number];

/** Aegis Sanctuary, Starfall Volley, Nova Pillar, Phantom Iaido, Oath-Brazier & Celestial Spire SFX cues (Wave 3). */
export const SANCTUARY_ZENITH_SFX_KEYS = [
  'aegis_dome_deploy',
  'starfall_volley_impact',
  'nova_pillar_eruption',
  'phantom_iaido_sever',
  'sanctuary_brazier_kindle',
  'celestial_spire_resonance',
] as const;

export type SanctuaryZenithSfxKey = (typeof SANCTUARY_ZENITH_SFX_KEYS)[number];

/** Complete catalog of all rich procedural SFX keys (core + signature + limit-break + monumental + sanctuary-zenith expansion cues). */
export const ALL_SFX_KEYS = [
  ...SFX_KEYS,
  ...SIGNATURE_SFX_KEYS,
  ...LIMIT_BREAK_SFX_KEYS,
  ...MONUMENTAL_SFX_KEYS,
  ...SANCTUARY_ZENITH_SFX_KEYS,
] as const;

export type AllSfxKey = (typeof ALL_SFX_KEYS)[number];

const MIN_GAIN = 0.0001;
const MIN_FREQ = 20;

const clampFreq = (hz: number): number => Math.max(MIN_FREQ, Math.min(20000, Number.isFinite(hz) ? hz : 440));
const clampGain = (g: number): number => Math.max(MIN_GAIN, Number.isFinite(g) ? g : MIN_GAIN);

function attachCleanup(src: AudioScheduledSourceNode, nodesToDisconnect: readonly AudioNode[]): void {
  try {
    src.onended = () => {
      for (let i = 0; i < nodesToDisconnect.length; i++) {
        const node = nodesToDisconnect[i];
        if (typeof node.disconnect === 'function') {
          try {
            node.disconnect();
          } catch {
            // Ignore disconnect errors on already-detached nodes
          }
        }
      }
    };
  } catch {
    // Guard against read-only mock source nodes
  }
}

interface SynthKit {
  tone(
    freq: number,
    dur: number,
    vol: number,
    type?: OscillatorType,
    endMult?: number,
    delay?: number,
    attack?: number,
  ): void;
  noise(
    freq: number,
    q: number,
    dur: number,
    vol: number,
    type?: BiquadFilterType,
    endMult?: number,
    delay?: number,
    attack?: number,
  ): void;
  fm(
    carrierHz: number,
    modHz: number,
    modDepth: number,
    dur: number,
    vol: number,
    delay?: number,
    endMult?: number,
    attack?: number,
  ): void;
  sub(
    startHz: number,
    endHz: number,
    dur: number,
    vol: number,
    delay?: number,
  ): void;
  bell(
    rootHz: number,
    dur: number,
    vol: number,
    delay?: number,
    ratios?: readonly number[],
  ): void;
}

function makeKit(ctx: AudioContext, dest: AudioNode, noiseBuf: AudioBuffer): SynthKit {
  const now = ctx.currentTime;

  const tone: SynthKit['tone'] = (
    freq,
    dur,
    vol,
    type = 'sine',
    endMult = 1,
    delay = 0,
    attack = 0.004,
  ) => {
    const t = now + delay;
    const f0 = clampFreq(freq);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (endMult !== 1) {
      o.frequency.exponentialRampToValueAtTime(clampFreq(f0 * endMult), t + Math.max(0.01, dur));
    }
    const g = ctx.createGain();
    const atk = Math.min(attack, dur * 0.45);
    g.gain.setValueAtTime(MIN_GAIN, t);
    g.gain.linearRampToValueAtTime(clampGain(vol), t + Math.max(0.002, atk));
    g.gain.exponentialRampToValueAtTime(MIN_GAIN, t + Math.max(0.012, dur));
    o.connect(g);
    g.connect(dest);
    attachCleanup(o, [o, g]);
    o.start(t);
    o.stop(t + dur + 0.025);
  };

  const noise: SynthKit['noise'] = (
    freq,
    q,
    dur,
    vol,
    type = 'bandpass',
    endMult = 1,
    delay = 0,
    attack = 0.004,
  ) => {
    const t = now + delay;
    const f0 = clampFreq(freq);
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.Q.value = q;
    if (endMult !== 1) {
      f.frequency.exponentialRampToValueAtTime(clampFreq(f0 * endMult), t + Math.max(0.01, dur));
    }
    const g = ctx.createGain();
    const atk = Math.min(attack, dur * 0.45);
    g.gain.setValueAtTime(MIN_GAIN, t);
    g.gain.linearRampToValueAtTime(clampGain(vol), t + Math.max(0.002, atk));
    g.gain.exponentialRampToValueAtTime(MIN_GAIN, t + Math.max(0.012, dur));
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    attachCleanup(s, [s, f, g]);
    s.start(t, (Math.abs(Math.sin(t * 17.3 + freq)) * 0.85));
    s.stop(t + dur + 0.025);
  };

  const fm: SynthKit['fm'] = (
    carrierHz,
    modHz,
    modDepth,
    dur,
    vol,
    delay = 0,
    endMult = 1,
    attack = 0.003,
  ) => {
    const t = now + delay;
    const c0 = clampFreq(carrierHz);
    const m0 = clampFreq(modHz);
    const car = ctx.createOscillator();
    car.type = 'sine';
    car.frequency.setValueAtTime(c0, t);
    if (endMult !== 1) {
      car.frequency.exponentialRampToValueAtTime(clampFreq(c0 * endMult), t + Math.max(0.01, dur));
    }
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(m0, t);
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(Math.max(1, modDepth), t);
    mg.gain.exponentialRampToValueAtTime(1, t + Math.max(0.012, dur * 0.75));
    mod.connect(mg);
    mg.connect(car.frequency);

    const g = ctx.createGain();
    const atk = Math.min(attack, dur * 0.4);
    g.gain.setValueAtTime(MIN_GAIN, t);
    g.gain.linearRampToValueAtTime(clampGain(vol), t + Math.max(0.002, atk));
    g.gain.exponentialRampToValueAtTime(MIN_GAIN, t + Math.max(0.012, dur));

    car.connect(g);
    g.connect(dest);
    attachCleanup(car, [car, mod, mg, g]);
    mod.start(t);
    car.start(t);
    mod.stop(t + dur + 0.025);
    car.stop(t + dur + 0.025);
  };

  const sub: SynthKit['sub'] = (startHz, endHz, dur, vol, delay = 0) => {
    const ratio = clampFreq(endHz) / clampFreq(startHz);
    tone(startHz, dur, vol, 'sine', ratio, delay, 0.005);
  };

  const bell: SynthKit['bell'] = (
    rootHz,
    dur,
    vol,
    delay = 0,
    ratios = [1, 2.0, 2.76, 4.18],
  ) => {
    for (let i = 0; i < ratios.length; i++) {
      const m = ratios[i];
      const partDur = Math.max(0.08, dur * Math.pow(0.76, i));
      const partVol = vol / (1 + i * 0.95);
      tone(rootHz * m, partDur, partVol, 'sine', 0.995, delay + i * 0.008, 0.004);
    }
  };

  return { tone, noise, fm, sub, bell };
}

/**
 * Play a rich layered procedural SFX from the bank.
 * Returns `true` if `name` was handled, or `false` so `GameAudio` falls back to its built-in switch.
 */
export function playRichSfx(
  ctx: AudioContext,
  dest: AudioNode,
  noise: AudioBuffer,
  name: string,
  vol: number,
  pitch: number,
): boolean {
  const safeVol = Number.isFinite(vol) ? vol : 1;
  const safePitch = Number.isFinite(pitch) ? pitch : 1;
  const v = Math.max(0.001, Math.min(2.0, safeVol));
  const p = Math.max(0.25, Math.min(4, safePitch));
  const k = makeKit(ctx, dest, noise);

  switch (name) {
    // ------------------------------------------------------------------
    // Weapon family swings & heavy arts
    // ------------------------------------------------------------------
    case 'swing_blade':
      k.noise(2600 * p, 1.4, 0.13, 0.28 * v, 'bandpass', 0.28);
      k.noise(5200 * p, 1.0, 0.07, 0.18 * v, 'highpass', 0.5);
      k.fm(980 * p, 2450 * p, 420, 0.11, 0.12 * v, 0.005, 0.62);
      return true;

    case 'swing_heavy':
      k.noise(680 * p, 0.9, 0.26, 0.38 * v, 'bandpass', 0.32, 0, 0.018);
      k.noise(240 * p, 0.7, 0.24, 0.34 * v, 'lowpass', 0.45, 0.01);
      k.sub(118 * p, 46 * p, 0.22, 0.28 * v, 0.015);
      k.fm(310 * p, 740 * p, 210, 0.18, 0.11 * v, 0.02, 0.65);
      return true;

    case 'swing_spear':
      k.noise(3400 * p, 2.2, 0.11, 0.26 * v, 'bandpass', 0.22);
      k.tone(1520 * p, 0.09, 0.16 * v, 'triangle', 0.32);
      k.fm(2100 * p, 4180 * p, 520, 0.08, 0.1 * v, 0.008, 0.75);
      return true;

    case 'swing_scythe':
      k.noise(1450 * p, 1.5, 0.24, 0.3 * v, 'bandpass', 0.24, 0, 0.012);
      k.noise(3900 * p, 1.2, 0.16, 0.18 * v, 'highpass', 0.35, 0.02);
      k.fm(620 * p, 1710 * p, 460, 0.22, 0.15 * v, 0.01, 0.55);
      k.sub(130 * p, 64 * p, 0.18, 0.18 * v, 0.02);
      return true;

    case 'swing_whip':
      k.noise(4600 * p, 1.6, 0.09, 0.42 * v, 'highpass', 0.38, 0.025);
      k.noise(1800 * p, 1.2, 0.08, 0.24 * v, 'bandpass', 2.1, 0);
      k.tone(440 * p, 0.09, 0.2 * v, 'sawtooth', 2.8, 0.01);
      k.fm(1850 * p, 3900 * p, 680, 0.07, 0.14 * v, 0.028, 0.5);
      return true;

    case 'swing_staff':
      k.noise(1800 * p, 1.8, 0.19, 0.18 * v, 'bandpass', 1.65, 0, 0.012);
      k.tone(520 * p, 0.22, 0.14 * v, 'sine', 1.55);
      k.bell(880 * p, 0.34, 0.11 * v, 0.015, [1, 2.0, 3.0]);
      return true;

    case 'swing_bow':
      k.tone(255 * p, 0.15, 0.24 * v, 'triangle', 0.48);
      k.tone(510 * p, 0.1, 0.1 * v, 'sine', 0.72, 0.005);
      k.noise(3200 * p, 1.3, 0.09, 0.18 * v, 'highpass', 0.45, 0.01);
      return true;

    case 'heavy_art_charge':
      k.sub(72 * p, 132 * p, 0.42, 0.24 * v, 0);
      k.noise(640 * p, 1.8, 0.38, 0.2 * v, 'bandpass', 3.4, 0, 0.08);
      k.tone(330 * p, 0.4, 0.12 * v, 'triangle', 1.5, 0.02, 0.09);
      k.bell(660 * p, 0.46, 0.11 * v, 0.08, [1, 1.5, 2.0]);
      return true;

    case 'heavy_art_release':
      k.sub(112 * p, 42 * p, 0.32, 0.44 * v, 0);
      k.noise(2400 * p, 1.0, 0.2, 0.38 * v, 'bandpass', 0.22, 0);
      k.noise(4800 * p, 1.1, 0.12, 0.26 * v, 'highpass', 0.35, 0.005);
      k.fm(880 * p, 2240 * p, 620, 0.26, 0.18 * v, 0.01, 0.58);
      k.tone(1320 * p, 0.28, 0.12 * v, 'sine', 1.25, 0.02);
      return true;

    // ------------------------------------------------------------------
    // 4 Elements & 6 Elemental Reactions
    // ------------------------------------------------------------------
    case 'el_ember':
      k.noise(620 * p, 0.9, 0.26, 0.36 * v, 'lowpass', 0.42);
      k.noise(3400 * p, 1.4, 0.18, 0.22 * v, 'highpass', 0.7, 0.02);
      k.sub(110 * p, 52 * p, 0.2, 0.28 * v);
      k.tone(390 * p, 0.18, 0.14 * v, 'sawtooth', 1.45, 0.01);
      return true;

    case 'el_storm':
      k.noise(4200 * p, 1.5, 0.14, 0.34 * v, 'highpass', 0.45);
      k.fm(1420 * p, 3180 * p, 1400, 0.16, 0.22 * v, 0, 0.48);
      k.fm(2180 * p, 4650 * p, 1100, 0.12, 0.16 * v, 0.04, 0.65);
      k.sub(120 * p, 56 * p, 0.15, 0.22 * v);
      return true;

    case 'el_rift':
      k.noise(980 * p, 2.2, 0.3, 0.24 * v, 'bandpass', 0.28, 0, 0.02);
      k.tone(160 * p, 0.28, 0.22 * v, 'triangle', 2.4, 0, 0.025);
      k.fm(740 * p, 1110 * p, 540, 0.32, 0.16 * v, 0.02, 0.45);
      k.sub(88 * p, 44 * p, 0.28, 0.26 * v, 0.03);
      return true;

    case 'el_frost':
      k.noise(5400 * p, 1.2, 0.16, 0.22 * v, 'highpass', 0.65);
      k.bell(1320 * p, 0.44, 0.18 * v, 0, [1, 2.32, 3.85, 5.42]);
      k.fm(2480 * p, 5200 * p, 380, 0.22, 0.12 * v, 0.02, 0.92);
      return true;

    case 'rx_eclipse':
      // Void-implosion suction -> colossal sub-drop -> haunting eclipse cathedral chime
      k.noise(420 * p, 1.6, 0.12, 0.28 * v, 'bandpass', 4.6, 0, 0.02);
      k.tone(240 * p, 0.13, 0.18 * v, 'triangle', 2.6, 0, 0.02);
      k.sub(86 * p, 30 * p, 0.92, 0.6 * v, 0.08);
      k.noise(340 * p, 0.7, 0.65, 0.46 * v, 'lowpass', 0.25, 0.08);
      k.fm(660 * p, 1820 * p, 780, 0.68, 0.22 * v, 0.09, 0.62);
      k.bell(293.66 * p, 1.2, 0.22 * v, 0.1, [1, 1.5, 2.76, 4.18]);
      return true;

    case 'rx_gravity_arc':
      // Spatial vortex pull -> rapid electric chain snaps
      k.tone(110 * p, 0.2, 0.3 * v, 'sine', 2.4, 0, 0.03);
      k.noise(700 * p, 2.4, 0.22, 0.26 * v, 'bandpass', 0.25, 0, 0.02);
      k.sub(92 * p, 40 * p, 0.42, 0.42 * v, 0.06);
      for (let i = 0; i < 4; i++) {
        const d = 0.05 + i * 0.055;
        k.fm((1580 + i * 260) * p, (3400 + i * 420) * p, 1650, 0.11, 0.2 * v, d, 0.55);
        k.noise((3800 + i * 500) * p, 1.6, 0.07, 0.22 * v, 'highpass', 0.5, d);
      }
      return true;

    case 'rx_overload':
      // Molten plasma detonation + searing overtone ring
      k.sub(104 * p, 34 * p, 0.68, 0.62 * v, 0);
      k.noise(420 * p, 0.65, 0.62, 0.56 * v, 'lowpass', 0.22, 0);
      k.noise(2900 * p, 1.1, 0.26, 0.36 * v, 'bandpass', 0.35, 0.01);
      k.tone(220 * p, 0.34, 0.24 * v, 'sawtooth', 0.32, 0);
      k.fm(1180 * p, 2940 * p, 1200, 0.38, 0.2 * v, 0.02, 0.45);
      return true;

    case 'rx_shatter':
      // Crystalline glass shatter + thermal crack + heavy brittle punch
      k.sub(124 * p, 44 * p, 0.34, 0.48 * v, 0);
      k.noise(5600 * p, 1.0, 0.22, 0.4 * v, 'highpass', 0.42, 0);
      k.noise(1600 * p, 1.2, 0.18, 0.32 * v, 'bandpass', 0.3, 0.01);
      for (let i = 0; i < 6; i++) {
        const hz = (1520 + i * 430) * p;
        k.fm(hz, hz * 2.41, 640, 0.24, 0.14 * v, i * 0.022, 0.88);
      }
      return true;

    case 'rx_superconduct':
      // High-voltage frost arc
      k.bell(1480 * p, 0.52, 0.2 * v, 0, [1, 2.38, 4.12]);
      k.sub(100 * p, 48 * p, 0.32, 0.34 * v, 0.02);
      for (let i = 0; i < 3; i++) {
        const d = 0.02 + i * 0.06;
        k.fm((1860 + i * 380) * p, (4200 + i * 600) * p, 1500, 0.14, 0.19 * v, d, 0.62);
        k.noise(4800 * p, 1.5, 0.08, 0.22 * v, 'highpass', 0.55, d);
      }
      return true;

    case 'rx_crystal_collapse':
      // Converging prism resonance -> 4 splinter pings
      k.tone(520 * p, 0.18, 0.2 * v, 'sine', 1.8, 0, 0.015);
      k.sub(88 * p, 38 * p, 0.46, 0.4 * v, 0.04);
      k.noise(3800 * p, 1.4, 0.26, 0.28 * v, 'highpass', 0.38, 0.04);
      [1318.5, 1760, 2093, 2637].forEach((f, i) => {
        k.fm(f * p, f * 2.15 * p, 480, 0.36, 0.15 * v, 0.04 + i * 0.036, 0.94);
      });
      return true;

    // ------------------------------------------------------------------
    // Quick-Swap Concerto Intro
    // ------------------------------------------------------------------
    case 'concerto_ready':
      [587.33, 880, 1174.66, 1479.98].forEach((f, i) => {
        k.bell(f * p, 0.55, 0.14 * v, i * 0.042, [1, 2.0, 3.01]);
      });
      k.noise(4800 * p, 1.2, 0.16, 0.09 * v, 'highpass', 0.8, 0.04);
      return true;

    case 'concerto_intro':
      // Cinematic time-slice whoosh + steel/crystal impact chord
      k.noise(3600 * p, 1.1, 0.2, 0.42 * v, 'bandpass', 0.18, 0);
      k.tone(1980 * p, 0.14, 0.22 * v, 'sawtooth', 0.16, 0);
      k.sub(96 * p, 38 * p, 0.48, 0.48 * v, 0.04);
      k.fm(1174.66 * p, 2936 * p, 720, 0.42, 0.2 * v, 0.045, 0.98);
      k.bell(587.33 * p, 0.85, 0.18 * v, 0.05, [1, 1.5, 2.0, 3.0]);
      return true;

    // ------------------------------------------------------------------
    // Active Skill signatures
    // ------------------------------------------------------------------
    case 'skill_cast':
      k.noise(2100 * p, 1.5, 0.18, 0.24 * v, 'bandpass', 1.8);
      k.tone(440 * p, 0.22, 0.16 * v, 'triangle', 1.6);
      k.bell(880 * p, 0.42, 0.14 * v, 0.02, [1, 2.0, 3.0]);
      return true;

    case 'skill_snare':
      k.sub(92 * p, 42 * p, 0.36, 0.42 * v);
      k.noise(460 * p, 0.9, 0.32, 0.38 * v, 'lowpass', 0.35);
      k.noise(2800 * p, 1.8, 0.15, 0.26 * v, 'bandpass', 1.9, 0.03);
      k.tone(240 * p, 0.2, 0.18 * v, 'sawtooth', 0.55, 0.02);
      return true;

    case 'skill_nova':
      k.sub(110 * p, 58 * p, 0.34, 0.3 * v);
      k.noise(1400 * p, 1.2, 0.34, 0.24 * v, 'bandpass', 2.2, 0, 0.02);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        k.tone(f * p, 0.48, 0.12 * v, 'sine', 1.04, 0.02 + i * 0.04, 0.015);
      });
      return true;

    case 'skill_clone':
      k.noise(4400 * p, 1.4, 0.22, 0.24 * v, 'highpass', 0.45);
      k.tone(1680 * p, 0.24, 0.18 * v, 'sine', 0.26);
      k.bell(1046.5 * p, 0.62, 0.16 * v, 0.03, [1, 2.25, 3.76]);
      return true;

    case 'skill_spear':
      k.sub(108 * p, 40 * p, 0.42, 0.46 * v, 0.02);
      k.noise(4600 * p, 1.3, 0.24, 0.38 * v, 'highpass', 0.32);
      k.fm(1640 * p, 3820 * p, 1600, 0.28, 0.24 * v, 0, 0.42);
      k.fm(2340 * p, 4900 * p, 1200, 0.18, 0.16 * v, 0.07, 0.58);
      return true;

    case 'skill_well':
      k.sub(74 * p, 36 * p, 0.72, 0.44 * v, 0);
      k.tone(185 * p, 0.62, 0.18 * v, 'triangle', 0.48, 0.02, 0.08);
      k.noise(560 * p, 2.2, 0.58, 0.26 * v, 'bandpass', 0.34, 0.02, 0.06);
      k.bell(440 * p, 0.75, 0.13 * v, 0.08, [1, 1.498, 2.76]);
      return true;

    case 'skill_rift':
      k.noise(3400 * p, 1.2, 0.18, 0.34 * v, 'highpass', 0.22);
      k.tone(1920 * p, 0.16, 0.2 * v, 'sawtooth', 0.18);
      k.tone(360 * p, 0.24, 0.18 * v, 'triangle', 2.8, 0.03);
      k.fm(880 * p, 2120 * p, 680, 0.34, 0.17 * v, 0.05, 0.72);
      return true;

    case 'skill_aegis':
      k.sub(96 * p, 46 * p, 0.45, 0.42 * v);
      k.noise(780 * p, 0.9, 0.36, 0.34 * v, 'lowpass', 0.4);
      k.bell(392 * p, 0.95, 0.22 * v, 0.01, [1, 2.0, 2.76, 4.18]);
      k.fm(784 * p, 1960 * p, 520, 0.42, 0.16 * v, 0.02, 0.96);
      return true;

    case 'skill_gale':
      k.noise(920 * p, 1.4, 0.36, 0.36 * v, 'bandpass', 3.4, 0, 0.02);
      k.noise(3400 * p, 1.0, 0.24, 0.22 * v, 'highpass', 1.4, 0.05);
      k.tone(260 * p, 0.3, 0.2 * v, 'sine', 2.4, 0.01);
      k.bell(1046.5 * p, 0.42, 0.11 * v, 0.06, [1, 1.5, 2.0]);
      return true;

    case 'skill_bulwark':
      k.sub(82 * p, 30 * p, 0.54, 0.56 * v);
      k.noise(280 * p, 0.7, 0.46, 0.5 * v, 'lowpass', 0.28);
      k.tone(148 * p, 0.32, 0.26 * v, 'square', 0.48, 0.01);
      k.fm(320 * p, 780 * p, 340, 0.36, 0.18 * v, 0.02, 0.72);
      return true;

    case 'skill_frost':
      k.sub(106 * p, 48 * p, 0.32, 0.34 * v);
      k.noise(5200 * p, 1.1, 0.28, 0.32 * v, 'highpass', 0.42);
      k.bell(1174.66 * p, 0.72, 0.2 * v, 0.01, [1, 2.34, 3.88, 5.42]);
      k.fm(2349 * p, 5100 * p, 520, 0.3, 0.14 * v, 0.04, 0.9);
      return true;

    case 'skill_tidal':
      k.noise(540 * p, 0.8, 0.48, 0.42 * v, 'bandpass', 2.6, 0, 0.04);
      k.noise(2400 * p, 0.7, 0.38, 0.24 * v, 'highpass', 0.55, 0.08);
      k.sub(110 * p, 52 * p, 0.38, 0.34 * v, 0.03);
      k.tone(587.33 * p, 0.34, 0.12 * v, 'sine', 1.35, 0.08);
      return true;

    case 'skill_meteor':
      k.tone(1420 * p, 0.38, 0.18 * v, 'sine', 0.24, 0);
      k.noise(1800 * p, 1.2, 0.38, 0.28 * v, 'bandpass', 0.28, 0);
      k.sub(74 * p, 28 * p, 0.72, 0.6 * v, 0.06);
      k.noise(280 * p, 0.65, 0.62, 0.52 * v, 'lowpass', 0.24, 0.06);
      return true;

    case 'skill_beam':
      k.tone(420 * p, 0.14, 0.18 * v, 'sine', 2.8, 0);
      k.fm(1560 * p, 3120 * p, 920, 0.46, 0.24 * v, 0.04, 0.85);
      k.noise(4200 * p, 1.5, 0.38, 0.28 * v, 'highpass', 0.52, 0.04);
      k.bell(2093 * p, 0.55, 0.14 * v, 0.06, [1, 1.5, 2.5]);
      return true;

    case 'skill_chorus':
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
        k.bell(f * p, 0.68, 0.13 * v, i * 0.05, [1, 2.0, 3.0]);
      });
      k.noise(4600 * p, 1.0, 0.28, 0.12 * v, 'highpass', 0.75, 0.02);
      return true;

    case 'skill_eclipse':
      k.sub(70 * p, 30 * p, 0.78, 0.54 * v);
      k.noise(340 * p, 0.8, 0.58, 0.4 * v, 'lowpass', 0.3);
      k.noise(3600 * p, 1.2, 0.22, 0.3 * v, 'highpass', 0.22, 0.02);
      k.bell(220 * p, 1.2, 0.2 * v, 0.04, [1, 1.5, 2.76, 4.18]);
      return true;

    // ------------------------------------------------------------------
    // Bespoke Domain Bosses & Progression
    // ------------------------------------------------------------------
    case 'tempest_charge':
      k.sub(58 * p, 108 * p, 1.9, 0.38 * v, 0);
      k.noise(320 * p, 1.1, 1.8, 0.28 * v, 'bandpass', 5.2, 0.05, 0.35);
      k.fm(340 * p, 820 * p, 640, 1.6, 0.16 * v, 0.18, 2.1, 0.4);
      for (let i = 0; i < 4; i++) {
        k.fm((1200 + i * 340) * p, (2800 + i * 520) * p, 1300, 0.18, 0.14 * v, 0.35 + i * 0.32, 1.2);
      }
      return true;

    case 'tempest_throw':
      k.noise(2400 * p, 1.2, 0.36, 0.42 * v, 'bandpass', 0.24);
      k.noise(5200 * p, 1.1, 0.22, 0.32 * v, 'highpass', 0.35, 0.02);
      k.fm(1880 * p, 4120 * p, 1450, 0.32, 0.24 * v, 0.01, 0.32);
      k.sub(116 * p, 48 * p, 0.3, 0.38 * v, 0.02);
      return true;

    case 'tempest_strike':
      // Blinding lightning clap -> colossal sub-drop -> storm-glass shockwave bell
      k.noise(5400 * p, 0.9, 0.2, 0.56 * v, 'highpass', 0.14);
      k.fm(2420 * p, 5400 * p, 2200, 0.24, 0.32 * v, 0, 0.18);
      k.sub(72 * p, 26 * p, 1.35, 0.64 * v, 0.05);
      k.noise(240 * p, 0.55, 1.25, 0.58 * v, 'lowpass', 0.2, 0.05);
      k.bell(164.81 * p, 2.2, 0.22 * v, 0.08, [1, 2.0, 2.76, 4.18]);
      return true;

    case 'solar_charge':
      k.sub(48 * p, 86 * p, 2.0, 0.44 * v, 0);
      k.tone(96 * p, 1.9, 0.24 * v, 'sawtooth', 1.48, 0.06, 0.5);
      k.noise(260 * p, 0.9, 1.85, 0.3 * v, 'bandpass', 3.4, 0.1, 0.45);
      [220, 329.63, 440].forEach((f, i) => {
        k.bell(f * p, 1.7, 0.11 * v, 0.28 + i * 0.24, [1, 2.0, 2.76]);
      });
      return true;

    case 'solar_slam':
      k.sub(76 * p, 26 * p, 0.78, 0.62 * v);
      k.noise(260 * p, 0.6, 0.7, 0.56 * v, 'lowpass', 0.24);
      k.fm(540 * p, 1480 * p, 960, 0.48, 0.24 * v, 0.01, 0.68);
      k.bell(146.83 * p, 1.1, 0.2 * v, 0.02, [1, 2.0, 2.76, 4.18]);
      return true;

    case 'solar_shatter':
      // Celestial anvil crack -> seismic eruption -> 5-shard molten glass/brass cascade
      k.noise(4400 * p, 1.0, 0.22, 0.52 * v, 'highpass', 0.15);
      k.fm(1860 * p, 4620 * p, 1800, 0.26, 0.3 * v, 0, 0.22);
      k.sub(62 * p, 24 * p, 1.5, 0.66 * v, 0.05);
      k.noise(220 * p, 0.55, 1.4, 0.6 * v, 'lowpass', 0.2, 0.05);
      [196, 293.66, 392, 587.33, 880].forEach((f, i) => {
        k.bell(f * p, 2.0 - i * 0.22, 0.16 * v / (1 + i * 0.25), 0.08 + i * 0.055, [1, 2.32, 3.85]);
      });
      return true;

    case 'boss_frost_dash':
      // Crystalline wind-shear lance whoosh + sharp ice crack
      k.noise(3800 * p, 1.8, 0.22, 0.36 * v, 'bandpass', 0.26, 0, 0.006);
      k.noise(6400 * p, 1.3, 0.14, 0.24 * v, 'highpass', 0.48, 0.01);
      k.fm(2240 * p, 5420 * p, 960, 0.16, 0.22 * v, 0.012, 0.62);
      k.bell(1479.98 * p, 0.36, 0.14 * v, 0.025, [1, 2.34, 3.92]);
      k.sub(124 * p, 52 * p, 0.18, 0.28 * v, 0.008);
      return true;

    case 'boss_frost_sweep':
      // Razor glacial scythe shimmer + deep crystalline chime
      k.noise(1950 * p, 1.5, 0.28, 0.34 * v, 'bandpass', 0.24, 0, 0.012);
      k.noise(5600 * p, 1.4, 0.22, 0.24 * v, 'highpass', 0.42, 0.018);
      k.fm(1180 * p, 2980 * p, 720, 0.28, 0.2 * v, 0.015, 0.56);
      k.bell(369.99 * p, 0.78, 0.22 * v, 0.02, [1, 2.0, 2.76, 4.18]);
      k.sub(112 * p, 48 * p, 0.24, 0.26 * v, 0.01);
      return true;

    case 'boss_frost_spear':
      // Descending icicle whistle + shattering crystal impact
      k.tone(2480 * p, 0.22, 0.16 * v, 'sine', 0.26, 0, 0.008);
      k.noise(4800 * p, 3.2, 0.2, 0.2 * v, 'bandpass', 0.3, 0, 0.01);
      k.sub(128 * p, 42 * p, 0.32, 0.46 * v, 0.14);
      k.noise(5800 * p, 1.1, 0.24, 0.38 * v, 'highpass', 0.36, 0.14);
      [1661.22, 2217.46, 2959.96, 3729.31].forEach((f, i) => {
        k.fm(f * p, f * 2.38 * p, 620, 0.26, 0.15 * v, 0.14 + i * 0.024, 0.88);
      });
      return true;

    case 'boss_frost_domain':
      // Colossal glacier-shatter crack + sub-bass freeze drop + cathedral bell-choir resonance
      k.noise(6200 * p, 1.0, 0.24, 0.54 * v, 'highpass', 0.16, 0);
      k.fm(2680 * p, 6120 * p, 2100, 0.28, 0.32 * v, 0, 0.22);
      k.noise(1400 * p, 0.9, 0.42, 0.44 * v, 'bandpass', 0.24, 0.02);
      k.sub(68 * p, 24 * p, 1.55, 0.66 * v, 0.04);
      k.noise(240 * p, 0.55, 1.35, 0.56 * v, 'lowpass', 0.22, 0.04);
      [185.0, 277.18, 369.99, 440.0].forEach((f, i) => {
        k.bell(f * p, 2.2 - i * 0.18, (0.17 * v) / (1 + i * 0.22), 0.08 + i * 0.05, [1, 2.0, 2.76, 4.18]);
      });
      k.tone(369.99 * p, 1.6, 0.14 * v, 'sawtooth', 0.99, 0.12, 0.24);
      return true;

    case 'boss_frost_nova':
      // Expanding permafrost wave + shimmering crystal cascade
      k.sub(96 * p, 34 * p, 0.68, 0.54 * v, 0);
      k.noise(720 * p, 1.1, 0.58, 0.42 * v, 'bandpass', 4.2, 0, 0.025);
      k.noise(5200 * p, 1.2, 0.42, 0.3 * v, 'highpass', 0.48, 0.03);
      [739.99, 1108.73, 1479.98, 1760.0, 2217.46].forEach((f, i) => {
        k.bell(f * p, 0.62 - i * 0.05, 0.14 * v, 0.03 + i * 0.048, [1, 2.34, 3.88]);
      });
      return true;

    case 'frost_chill':
      // Crystalline freeze-lock crackle
      k.noise(6400 * p, 1.6, 0.16, 0.28 * v, 'highpass', 0.58, 0);
      [1975.53, 2793.83, 3520.0].forEach((f, i) => {
        k.fm(f * p, f * 2.46 * p, 540, 0.14, 0.15 * v, i * 0.028, 0.92);
      });
      k.bell(1479.98 * p, 0.38, 0.16 * v, 0.015, [1, 2.32, 3.9]);
      k.tone(369.99 * p, 0.14, 0.12 * v, 'triangle', 0.62, 0);
      return true;

    case 'boss_telegraph':
      // Crisp parry/dodge warning glint
      k.fm(1960 * p, 4920 * p, 560, 0.18, 0.24 * v, 0, 1.06);
      k.bell(2637 * p, 0.36, 0.18 * v, 0.012, [1, 2.0]);
      k.fm(2349 * p, 5800 * p, 480, 0.22, 0.2 * v, 0.075, 1.08);
      k.noise(6200 * p, 1.6, 0.08, 0.14 * v, 'highpass', 0.8, 0);
      return true;

    case 'awakening_milestone':
      [392, 587.33, 783.99, 1174.66].forEach((f, i) => {
        k.bell(f * p, 1.15, 0.14 * v, i * 0.085, [1, 2.0, 3.0]);
      });
      k.tone(196 * p, 0.9, 0.12 * v, 'triangle', 1.0, 0.04, 0.06);
      return true;

    case 'awakening_act':
      k.sub(110 * p, 110 * p, 1.6, 0.24 * v, 0);
      [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        k.bell(f * p, 1.9, 0.15 * v, i * 0.095, [1, 2.0, 2.76]);
      });
      k.tone(440 * p, 1.5, 0.12 * v, 'triangle', 1.0, 0.16, 0.18);
      k.noise(3800 * p, 1.1, 0.45, 0.1 * v, 'highpass', 0.65, 0.12, 0.08);
      return true;

    case 'landmark_discover':
      [329.63, 493.88, 659.25].forEach((f, i) => {
        k.bell(f * p, 1.4, 0.13 * v, i * 0.11, [1, 2.0, 3.0]);
      });
      k.tone(164.81 * p, 1.2, 0.1 * v, 'sine', 1.0, 0.04, 0.14);
      return true;

    // ------------------------------------------------------------------
    // Upgraded core combat SFX
    // ------------------------------------------------------------------
    case 'parry_clang':
      // Resonant tempered-steel deflection: tight sub-punch, spark burst, FM ring & harmonic bell tail
      k.sub(152 * p, 62 * p, 0.14, 0.34 * v);
      k.noise(5400 * p, 1.8, 0.085, 0.28 * v, 'highpass', 0.52);
      k.fm(1560 * p, 3920 * p, 940, 0.36, 0.28 * v, 0, 1.04);
      k.bell(2349.32 * p, 0.52, 0.2 * v, 0.008, [1, 2.12, 3.45]);
      k.tone(3135.96 * p, 0.16, 0.09 * v, 'sine', 1.06, 0.012, 0.004);
      return true;

    case 'slash_finisher':
      k.sub(116 * p, 44 * p, 0.24, 0.36 * v, 0.01);
      k.noise(2100 * p, 0.9, 0.22, 0.38 * v, 'bandpass', 0.22);
      k.noise(4800 * p, 1.2, 0.12, 0.26 * v, 'highpass', 0.4, 0.006);
      k.tone(330 * p, 0.2, 0.2 * v, 'sawtooth', 0.44);
      k.fm(1046 * p, 2616 * p, 580, 0.28, 0.18 * v, 0.025, 1.18);
      return true;

    case 'crit':
      k.sub(140 * p, 56 * p, 0.16, 0.42 * v);
      k.noise(2600 * p, 1.1, 0.1, 0.42 * v, 'bandpass', 0.35);
      k.fm(1046 * p, 2616 * p, 640, 0.18, 0.24 * v, 0, 1.32);
      k.bell(1568 * p, 0.26, 0.18 * v, 0.032, [1, 1.5, 2.0]);
      return true;

    // ------------------------------------------------------------------
    // Expanded combat, Void-Rift, weapon-tech, mobility & world foley SFX
    // ------------------------------------------------------------------
    case 'hitstop_crit':
      // Brief vacuum freeze transient -> heavy kinetic sub-drop -> razor metallic crit confirmation
      k.noise(920 * p, 2.4, 0.06, 0.2 * v, 'bandpass', 3.2, 0, 0.004);
      k.sub(132 * p, 38 * p, 0.28, 0.48 * v, 0.028);
      k.noise(3400 * p, 1.2, 0.14, 0.32 * v, 'bandpass', 0.26, 0.028);
      k.fm(1318.5 * p, 3296 * p, 880, 0.26, 0.24 * v, 0.03, 1.28);
      k.bell(1975.53 * p, 0.42, 0.18 * v, 0.045, [1, 1.5, 2.0, 3.0]);
      return true;

    case 'void_rift_tear':
      // Dimensional fabric rip: sweeping bandpass air shear + dissonant FM tear + pitch-split rumble
      k.noise(680 * p, 1.8, 0.36, 0.34 * v, 'bandpass', 4.4, 0, 0.015);
      k.noise(4400 * p, 1.4, 0.22, 0.26 * v, 'highpass', 0.28, 0.03);
      k.tone(185 * p, 0.34, 0.2 * v, 'sawtooth', 2.4, 0, 0.012);
      k.fm(940 * p, 1410 * p, 1150, 0.38, 0.22 * v, 0.02, 0.36);
      k.sub(92 * p, 36 * p, 0.38, 0.38 * v, 0.04);
      return true;

    case 'void_implode':
      // Gravitational suction intake -> sudden vacuum drop -> abyssal sub-implosion & hollow void bell
      k.noise(360 * p, 2.0, 0.22, 0.26 * v, 'bandpass', 5.2, 0, 0.04);
      k.tone(150 * p, 0.22, 0.18 * v, 'triangle', 2.8, 0, 0.03);
      k.sub(78 * p, 26 * p, 0.88, 0.56 * v, 0.18);
      k.noise(280 * p, 0.65, 0.68, 0.44 * v, 'lowpass', 0.22, 0.18);
      k.fm(520 * p, 1380 * p, 760, 0.58, 0.2 * v, 0.19, 0.54);
      k.bell(277.18 * p, 1.15, 0.18 * v, 0.21, [1, 1.414, 2.76, 4.18]);
      return true;

    case 'void_cleave':
      // Horizon-rending void blade arc: razor high-frequency shear -> seismic drop -> dark chime
      k.noise(4800 * p, 1.1, 0.18, 0.4 * v, 'highpass', 0.16, 0);
      k.tone(2180 * p, 0.16, 0.22 * v, 'sawtooth', 0.14, 0);
      k.fm(1240 * p, 3100 * p, 1280, 0.3, 0.24 * v, 0.015, 0.32);
      k.sub(84 * p, 30 * p, 0.72, 0.54 * v, 0.05);
      k.noise(320 * p, 0.7, 0.52, 0.38 * v, 'lowpass', 0.24, 0.05);
      k.bell(207.65 * p, 1.05, 0.17 * v, 0.07, [1, 1.5, 2.76]);
      return true;

    case 'armor_shatter':
      // Heavy plate break crunch + 5 cascading steel-shard inharmonic FM pings
      k.sub(118 * p, 40 * p, 0.36, 0.46 * v, 0);
      k.noise(1400 * p, 1.0, 0.24, 0.38 * v, 'bandpass', 0.28, 0);
      k.noise(4600 * p, 1.2, 0.22, 0.3 * v, 'highpass', 0.42, 0.01);
      [1120, 1540, 2060, 2680, 3340].forEach((hz, i) => {
        k.fm(hz * p, hz * 2.37 * p, 680, 0.26 - i * 0.02, 0.14 * v, 0.015 + i * 0.026, 0.86);
      });
      return true;

    case 'prism_bounce':
      // Crystalline refractor ricochet: upward FM glint + luminous crystal bell + airy shimmer
      k.fm(1760 * p, 3520 * p, 520, 0.18, 0.22 * v, 0, 1.38);
      k.bell(1318.5 * p, 0.46, 0.18 * v, 0.008, [1, 2.0, 3.01, 4.52]);
      k.noise(5600 * p, 1.8, 0.1, 0.16 * v, 'highpass', 1.25, 0);
      k.tone(880 * p, 0.14, 0.12 * v, 'triangle', 1.5, 0.01);
      return true;

    case 'sentry_zap':
      // Arcane crystal sentry bolt discharge: snappy electric chirp + tight resonant pop
      k.noise(4200 * p, 2.4, 0.09, 0.26 * v, 'bandpass', 0.35, 0);
      k.fm(1840 * p, 4120 * p, 1350, 0.13, 0.22 * v, 0, 0.46);
      k.fm(2680 * p, 5360 * p, 920, 0.1, 0.15 * v, 0.025, 0.62);
      k.sub(148 * p, 66 * p, 0.1, 0.22 * v, 0);
      return true;

    case 'dive_slam_impact':
      // High-velocity aerial plummet -> seismic crater slam + debris blast + shockwave chime
      k.tone(980 * p, 0.12, 0.16 * v, 'sine', 0.22, 0, 0.004);
      k.noise(1600 * p, 1.3, 0.14, 0.24 * v, 'bandpass', 0.25, 0);
      k.sub(88 * p, 26 * p, 0.82, 0.56 * v, 0.05);
      k.noise(240 * p, 0.6, 0.72, 0.48 * v, 'lowpass', 0.22, 0.05);
      k.fm(420 * p, 1080 * p, 640, 0.42, 0.2 * v, 0.055, 0.58);
      k.bell(146.83 * p, 0.95, 0.16 * v, 0.06, [1, 2.0, 2.76]);
      return true;

    case 'loot_mythic_chime':
      // Radiant D-Lydian mythic drop fanfare: ascending celestial bells + warm pad halo + sparkle
      [587.33, 739.99, 880, 1108.73, 1479.98, 1760].forEach((f, i) => {
        k.bell(f * p, 1.25 - i * 0.08, 0.13 * v, i * 0.055, [1, 2.0, 3.0]);
      });
      k.tone(293.66 * p, 1.35, 0.12 * v, 'triangle', 1.0, 0.02, 0.08);
      k.noise(5800 * p, 1.1, 0.42, 0.1 * v, 'highpass', 0.75, 0.05, 0.06);
      return true;

    case 'turning_quake':
      // Deep tectonic world-turning tremor: dual sub-bass rumble + rolling stone grind + monolith toll
      k.sub(56 * p, 24 * p, 1.45, 0.52 * v, 0);
      k.sub(74 * p, 32 * p, 1.25, 0.34 * v, 0.12);
      k.noise(190 * p, 0.65, 1.4, 0.46 * v, 'lowpass', 0.32, 0, 0.14);
      k.noise(680 * p, 1.1, 0.95, 0.22 * v, 'bandpass', 0.36, 0.08, 0.12);
      k.bell(110 * p, 1.85, 0.16 * v, 0.16, [1, 1.5, 2.76]);
      return true;

    case 'warband_horn':
      // Stirring brassy battle horn in heroic fifths + warm breath rush + distant resonance
      k.tone(146.83 * p, 1.15, 0.24 * v, 'sawtooth', 1.02, 0, 0.12);
      k.tone(147.6 * p, 1.15, 0.16 * v, 'triangle', 1.015, 0.01, 0.14);
      k.tone(220 * p, 1.05, 0.2 * v, 'sawtooth', 1.01, 0.16, 0.12);
      k.tone(293.66 * p, 0.95, 0.14 * v, 'triangle', 1.0, 0.3, 0.1);
      k.noise(520 * p, 1.4, 0.85, 0.14 * v, 'bandpass', 1.35, 0.02, 0.15);
      return true;

    case 'trial_gong':
      // Monumental bronze arena gong: heavy mallet thump + blooming inharmonic bronze wash
      k.sub(92 * p, 44 * p, 0.65, 0.44 * v, 0);
      k.noise(780 * p, 0.9, 0.45, 0.28 * v, 'bandpass', 0.42, 0, 0.008);
      k.fm(246.94 * p, 612 * p, 420, 1.65, 0.22 * v, 0.01, 0.96, 0.02);
      k.bell(123.47 * p, 2.2, 0.24 * v, 0.006, [1, 1.62, 2.41, 3.38, 4.72]);
      k.noise(3200 * p, 0.8, 0.9, 0.14 * v, 'highpass', 0.45, 0.04, 0.12);
      return true;

    case 'waystone_warp':
      // Luminous crystalline D-Major-9th harmonic chord (D5-F#5-A5-C#6-E6) + sweeping spatial whoosh
      k.noise(420 * p, 1.9, 0.62, 0.22 * v, 'bandpass', 5.4, 0, 0.045);
      k.noise(4800 * p, 1.1, 0.68, 0.11 * v, 'highpass', 0.58, 0.12, 0.06);
      k.sub(118 * p, 52 * p, 0.42, 0.18 * v, 0.06);
      [587.33, 739.99, 880.0, 1108.73, 1318.51].forEach((f, i) => {
        k.bell(f * p, 1.32 - i * 0.04, 0.105 * v, 0.04 + i * 0.05, [1, 2.0, 3.01]);
      });
      k.fm(1318.51 * p, 2637.02 * p, 380, 0.54, 0.09 * v, 0.18, 1.12, 0.02);
      return true;

    case 'wing_gust':
      // Aerial wing updraft & feathered air-shear burst
      k.noise(540 * p, 1.1, 0.3, 0.34 * v, 'bandpass', 2.6, 0, 0.018);
      k.noise(2800 * p, 0.9, 0.22, 0.18 * v, 'highpass', 0.55, 0.025, 0.015);
      k.sub(118 * p, 54 * p, 0.22, 0.26 * v, 0.005);
      k.tone(392 * p, 0.24, 0.11 * v, 'sine', 1.48, 0.02, 0.02);
      return true;

    // ------------------------------------------------------------------
    // Signature Combat, Mobility, Storm, Loot & Boss Phase-Shift Cues
    // ------------------------------------------------------------------
    case 'parry_clash':
      // Crystalline metallic steel-bell ring + crisp pitch-dropped sub-bass clang + high harmonic sparkle
      k.sub(168 * p, 54 * p, 0.17, 0.44 * v, 0);
      k.noise(5600 * p, 2.0, 0.09, 0.30 * v, 'highpass', 0.48, 0, 0.003);
      k.fm(1640 * p, 4120 * p, 1180, 0.42, 0.32 * v, 0, 1.03, 0.003);
      k.bell(2637.02 * p, 0.62, 0.22 * v, 0.006, [1, 2.18, 3.54, 5.12]);
      k.tone(3951.07 * p, 0.22, 0.10 * v, 'sine', 1.08, 0.014, 0.004);
      k.tone(5274.04 * p, 0.18, 0.07 * v, 'sine', 1.05, 0.028, 0.004);
      return true;

    case 'perfect_dodge':
      // Band-passed aerodynamic wind-whoosh + shimmering two-note astral chime (A5 -> E6)
      k.noise(1250 * p, 2.2, 0.28, 0.36 * v, 'bandpass', 2.85, 0, 0.012);
      k.noise(4600 * p, 1.4, 0.20, 0.18 * v, 'highpass', 0.62, 0.015, 0.01);
      k.sub(145 * p, 78 * p, 0.16, 0.18 * v, 0);
      k.bell(880.0 * p, 0.48, 0.18 * v, 0.02, [1, 2.0, 3.01]);
      k.bell(1318.51 * p, 0.62, 0.20 * v, 0.085, [1, 2.0, 3.02, 4.5]);
      k.tone(2637.02 * p, 0.38, 0.07 * v, 'sine', 1.03, 0.095, 0.012);
      return true;

    case 'ground_slam':
      // Resonant low-frequency tectonic thump + filtered gravel/rock scatter crunch
      k.sub(94 * p, 26 * p, 0.78, 0.58 * v, 0);
      k.tone(142 * p, 0.34, 0.26 * v, 'triangle', 0.38, 0.004, 0.005);
      k.noise(260 * p, 0.75, 0.68, 0.50 * v, 'lowpass', 0.24, 0, 0.004);
      k.noise(1480 * p, 1.3, 0.24, 0.36 * v, 'bandpass', 0.36, 0.008, 0.004);
      k.noise(2350 * p, 1.9, 0.14, 0.22 * v, 'bandpass', 0.52, 0.055, 0.004);
      k.noise(3100 * p, 2.2, 0.12, 0.17 * v, 'bandpass', 0.6, 0.115, 0.004);
      k.noise(2700 * p, 2.4, 0.11, 0.13 * v, 'bandpass', 0.55, 0.18, 0.004);
      return true;

    case 'updraft_rush':
      // Airy upward-sweeping thermal wind-lift harmonic whoosh
      k.noise(420 * p, 1.6, 0.56, 0.38 * v, 'bandpass', 5.2, 0, 0.045);
      k.noise(2600 * p, 1.0, 0.46, 0.22 * v, 'highpass', 1.8, 0.04, 0.05);
      k.tone(196 * p, 0.48, 0.18 * v, 'sine', 2.45, 0.01, 0.04);
      k.tone(392 * p, 0.44, 0.13 * v, 'triangle', 1.85, 0.03, 0.05);
      k.tone(587.33 * p, 0.42, 0.10 * v, 'sine', 1.65, 0.06, 0.05);
      k.bell(1174.66 * p, 0.46, 0.10 * v, 0.12, [1, 1.5, 2.0]);
      return true;

    case 'thunder_crack':
      // Jagged high-voltage crackle burst decaying into deep rolling sub-bass thunder
      k.noise(5800 * p, 1.1, 0.14, 0.50 * v, 'highpass', 0.18, 0, 0.0025);
      k.fm(2450 * p, 5620 * p, 2400, 0.14, 0.28 * v, 0, 0.24, 0.0025);
      k.fm(1920 * p, 4480 * p, 1950, 0.12, 0.22 * v, 0.045, 0.32, 0.0025);
      k.fm(2980 * p, 6400 * p, 1650, 0.10, 0.16 * v, 0.095, 0.40, 0.0025);
      k.noise(1650 * p, 0.85, 0.28, 0.42 * v, 'bandpass', 0.22, 0.02, 0.004);
      k.sub(84 * p, 26 * p, 1.45, 0.58 * v, 0.05);
      k.sub(62 * p, 24 * p, 1.55, 0.40 * v, 0.22);
      k.noise(210 * p, 0.6, 1.55, 0.52 * v, 'lowpass', 0.24, 0.05, 0.03);
      return true;

    case 'legendary_drop':
      // Resonant harmonic triad fanfare bell chime for Epic/Legendary/Mythic loot drops (D5-F#5-A5-D6)
      k.tone(293.66 * p, 1.45, 0.16 * v, 'triangle', 1.0, 0, 0.035);
      k.bell(587.33 * p, 1.35, 0.18 * v, 0.0, [1, 2.0, 3.0, 4.0]);
      k.bell(739.99 * p, 1.30, 0.17 * v, 0.075, [1, 2.0, 3.0, 4.0]);
      k.bell(880.0 * p, 1.35, 0.18 * v, 0.15, [1, 2.0, 3.0, 4.0]);
      k.bell(1174.66 * p, 1.55, 0.20 * v, 0.23, [1, 2.0, 3.01, 4.5]);
      k.noise(6200 * p, 1.3, 0.48, 0.10 * v, 'highpass', 0.72, 0.08, 0.06);
      return true;

    case 'boss_phase_shift':
      // Ominous brass/bell swell + sub-drop impact stinger
      k.tone(73.42 * p, 0.78, 0.24 * v, 'sawtooth', 1.06, 0, 0.34);
      k.tone(74.15 * p, 0.78, 0.20 * v, 'sawtooth', 1.055, 0.01, 0.34);
      k.tone(110.0 * p, 0.74, 0.16 * v, 'triangle', 1.04, 0.04, 0.32);
      k.noise(340 * p, 1.5, 0.56, 0.24 * v, 'bandpass', 4.6, 0, 0.26);
      k.sub(72 * p, 24 * p, 1.45, 0.62 * v, 0.44);
      k.noise(240 * p, 0.6, 1.15, 0.48 * v, 'lowpass', 0.22, 0.44, 0.008);
      k.fm(293.66 * p, 718 * p, 680, 0.85, 0.22 * v, 0.45, 0.82, 0.006);
      k.bell(146.83 * p, 2.2, 0.22 * v, 0.46, [1, 1.5, 2.76, 4.18]);
      k.bell(220.0 * p, 1.8, 0.14 * v, 0.52, [1, 2.0, 2.76]);
      return true;

    case 'mount_gallop':
      // Rhythmic two-beat earth-thud stride + hard hoof/claw resonance + turf scatter
      k.sub(108 * p, 38 * p, 0.15, 0.30 * v, 0);
      k.noise(340 * p, 0.9, 0.14, 0.24 * v, 'lowpass', 0.42, 0, 0.004);
      k.fm(520 * p, 1240 * p, 340, 0.11, 0.14 * v, 0.006, 0.68, 0.003);
      k.sub(96 * p, 34 * p, 0.17, 0.26 * v, 0.19);
      k.noise(1480 * p, 1.6, 0.13, 0.18 * v, 'bandpass', 0.48, 0.195, 0.004);
      k.fm(610 * p, 1490 * p, 380, 0.12, 0.13 * v, 0.20, 0.62, 0.003);
      return true;

    case 'echo_summon':
      // Ethereal crystal chime + upward harmonic spirit shimmer sweep
      k.noise(680 * p, 2.4, 0.68, 0.18 * v, 'bandpass', 4.6, 0, 0.06);
      k.tone(329.63 * p, 0.58, 0.14 * v, 'sine', 2.0, 0.01, 0.05);
      k.bell(987.77 * p, 0.85, 0.15 * v, 0.04, [1, 2.0, 3.01, 4.52]);
      k.bell(1479.98 * p, 0.95, 0.14 * v, 0.16, [1, 2.0, 3.02]);
      k.fm(1975.53 * p, 3951.07 * p, 420, 0.52, 0.10 * v, 0.10, 1.04, 0.03);
      k.noise(5400 * p, 1.2, 0.55, 0.10 * v, 'highpass', 0.72, 0.18, 0.05);
      return true;

    case 'wing_flap':
      // Sculpted aerodynamic wind-rush whoosh + feathered air-snap lift + trailing flutter
      k.noise(420 * p, 1.3, 0.36, 0.28 * v, 'bandpass', 2.8, 0, 0.032);
      k.noise(2900 * p, 1.1, 0.19, 0.22 * v, 'highpass', 0.48, 0.055, 0.008);
      k.noise(280 * p, 0.8, 0.34, 0.24 * v, 'lowpass', 0.52, 0, 0.024);
      k.sub(136 * p, 56 * p, 0.22, 0.22 * v, 0.015);
      k.tone(310 * p, 0.28, 0.09 * v, 'sine', 1.65, 0.04, 0.025);
      k.noise(1850 * p, 2.0, 0.28, 0.11 * v, 'bandpass', 0.62, 0.22, 0.015);
      return true;

    case 'trial_wave_horn':
      // Deep resonant war-horn brass fifth (A2 -> E3 + A3) + hammered iron anvil toll
      k.tone(110.0 * p, 1.38, 0.19 * v, 'sawtooth', 1.015, 0, 0.11);
      k.tone(110.8 * p, 1.36, 0.14 * v, 'sawtooth', 1.012, 0.012, 0.12);
      k.tone(164.81 * p, 1.28, 0.17 * v, 'sawtooth', 1.01, 0.14, 0.10);
      k.tone(220.0 * p, 1.22, 0.11 * v, 'triangle', 1.0, 0.16, 0.11);
      k.noise(480 * p, 1.4, 1.05, 0.11 * v, 'bandpass', 1.38, 0.02, 0.12);
      k.sub(84 * p, 36 * p, 0.62, 0.22 * v, 0.08);
      k.fm(880 * p, 2140 * p, 960, 0.78, 0.17 * v, 0.08, 0.98, 0.003);
      k.bell(440 * p, 1.55, 0.14 * v, 0.082, [1, 1.52, 2.41, 3.68]);
      return true;

    case 'victory_fanfare':
      // Triumphant 4-note heroic brass & cathedral-bell victory cadence (A4 -> D5 -> F#5 -> A5 + Dmaj bell)
      k.tone(440.0 * p, 0.24, 0.14 * v, 'sawtooth', 1.005, 0, 0.018);
      k.tone(220.0 * p, 0.26, 0.10 * v, 'triangle', 1.0, 0, 0.02);
      k.bell(880.0 * p, 0.36, 0.09 * v, 0, [1, 2.0, 3.0]);
      k.tone(587.33 * p, 0.24, 0.15 * v, 'sawtooth', 1.005, 0.20, 0.018);
      k.bell(587.33 * p, 0.42, 0.10 * v, 0.20, [1, 2.0, 3.0]);
      k.tone(739.99 * p, 0.26, 0.15 * v, 'sawtooth', 1.005, 0.40, 0.018);
      k.bell(739.99 * p, 0.48, 0.10 * v, 0.40, [1, 2.0, 3.0]);
      k.tone(880.0 * p, 1.38, 0.16 * v, 'sawtooth', 1.004, 0.62, 0.025);
      k.tone(739.99 * p, 1.35, 0.11 * v, 'triangle', 1.0, 0.62, 0.03);
      k.tone(293.66 * p, 1.42, 0.13 * v, 'sawtooth', 1.0, 0.62, 0.035);
      k.bell(587.33 * p, 1.58, 0.14 * v, 0.62, [1, 2.0, 2.76, 4.0]);
      k.bell(1174.66 * p, 1.45, 0.09 * v, 0.66, [1, 2.0, 3.0]);
      k.noise(5200 * p, 1.1, 0.65, 0.08 * v, 'highpass', 0.75, 0.62, 0.04);
      return true;

    // ------------------------------------------------------------------
    // Limit-Break, Horizon Waybeacon, Sky Skiff & Siege Ballista Cues
    // ------------------------------------------------------------------
    case 'waybeacon_ignite':
      // Resonant bronze bell + ascending harmonic chime swell (A4 -> C#5 -> E5 -> A5 -> C#6)
      k.sub(110 * p, 52 * p, 0.42, 0.24 * v, 0);
      k.bell(220.0 * p, 1.85, 0.19 * v, 0.008, [1, 1.5, 2.0, 2.76, 4.07]);
      k.fm(440 * p, 1082 * p, 340, 0.92, 0.12 * v, 0.01, 0.99, 0.006);
      k.noise(980 * p, 1.6, 0.72, 0.13 * v, 'bandpass', 3.4, 0.04, 0.09);
      [440.0, 554.37, 659.25, 880.0, 1108.73].forEach((f, i) => {
        k.bell(f * p, 1.15 - i * 0.06, 0.085 * v, 0.11 + i * 0.09, [1, 2.0, 3.01]);
      });
      k.noise(5400 * p, 1.2, 0.56, 0.07 * v, 'highpass', 0.78, 0.18, 0.07);
      return true;

    case 'blade_wave_launch':
      // Sharp metallic air-cleave whoosh + crystalline harmonic tail
      k.noise(5200 * p, 1.3, 0.16, 0.28 * v, 'highpass', 0.28, 0, 0.003);
      k.noise(2900 * p, 1.6, 0.24, 0.30 * v, 'bandpass', 0.20, 0, 0.004);
      k.sub(148 * p, 54 * p, 0.17, 0.26 * v, 0.004);
      k.fm(1420 * p, 3690 * p, 1120, 0.26, 0.18 * v, 0.004, 0.46, 0.003);
      k.bell(1760.0 * p, 0.58, 0.13 * v, 0.045, [1, 2.0, 3.01, 4.52]);
      k.tone(2637.02 * p, 0.44, 0.07 * v, 'sine', 1.04, 0.08, 0.01);
      return true;

    case 'celestial_summon_roar':
      // Sub-bass dimensional tear + brass/choir chord burst + shimmering celestial decay
      k.noise(540 * p, 2.0, 0.46, 0.24 * v, 'bandpass', 5.2, 0, 0.02);
      k.sub(82 * p, 26 * p, 1.35, 0.42 * v, 0.05);
      k.fm(293.66 * p, 712 * p, 820, 0.92, 0.15 * v, 0.04, 0.72, 0.015);
      k.tone(146.83 * p, 1.35, 0.13 * v, 'sawtooth', 1.01, 0.10, 0.09);
      k.tone(220.0 * p, 1.30, 0.11 * v, 'sawtooth', 1.008, 0.12, 0.10);
      k.tone(293.66 * p, 1.28, 0.10 * v, 'triangle', 1.005, 0.13, 0.11);
      k.tone(349.23 * p, 1.24, 0.085 * v, 'sawtooth', 1.004, 0.15, 0.12);
      k.bell(1174.66 * p, 1.78, 0.11 * v, 0.24, [1, 2.0, 3.01, 4.5]);
      k.bell(1760.0 * p, 1.68, 0.085 * v, 0.36, [1, 2.0, 3.0]);
      k.noise(5600 * p, 1.2, 1.08, 0.08 * v, 'highpass', 0.65, 0.24, 0.12);
      return true;

    case 'domain_nova_shatter':
      // Crystalline glass/obsidian fracture crack + sub-drop impact + resonant echo
      k.noise(6200 * p, 1.1, 0.18, 0.32 * v, 'highpass', 0.22, 0, 0.0025);
      k.fm(2640 * p, 6420 * p, 1850, 0.20, 0.18 * v, 0, 0.34, 0.0025);
      k.sub(92 * p, 24 * p, 1.08, 0.44 * v, 0.03);
      k.noise(240 * p, 0.65, 0.94, 0.32 * v, 'lowpass', 0.24, 0.03, 0.006);
      [1680, 2240, 2960, 3820].forEach((hz, i) => {
        k.fm(hz * p, hz * 2.41 * p, 680, 0.24 - i * 0.02, 0.095 * v, 0.02 + i * 0.032, 0.88, 0.003);
      });
      k.bell(329.63 * p, 1.44, 0.13 * v, 0.11, [1, 1.5, 2.76, 4.18]);
      k.bell(659.25 * p, 1.15, 0.075 * v, 0.38, [1, 2.0, 3.01]);
      return true;

    case 'sky_skiff_hum':
      // Warm gyro-turbine harmonic thrum + aether chime
      k.tone(110.0 * p, 1.08, 0.19 * v, 'triangle', 1.04, 0, 0.12);
      k.tone(111.6 * p, 1.06, 0.15 * v, 'sine', 1.035, 0.01, 0.14);
      k.tone(164.81 * p, 0.98, 0.11 * v, 'triangle', 1.06, 0.03, 0.14);
      k.fm(220 * p, 55 * p, 48, 0.95, 0.12 * v, 0.02, 1.08, 0.10);
      k.noise(640 * p, 2.2, 0.92, 0.13 * v, 'bandpass', 1.85, 0.01, 0.14);
      k.bell(880.0 * p, 0.78, 0.10 * v, 0.14, [1, 2.0, 3.0]);
      k.bell(1318.51 * p, 0.72, 0.085 * v, 0.28, [1, 2.0, 3.01]);
      return true;

    case 'siege_ballista_loose':
      // Heavy torsion rope snap + timber thud + whistling bolt
      k.sub(114 * p, 38 * p, 0.26, 0.38 * v, 0);
      k.noise(320 * p, 0.85, 0.24, 0.30 * v, 'lowpass', 0.36, 0, 0.004);
      k.tone(186 * p, 0.14, 0.20 * v, 'triangle', 0.52, 0, 0.003);
      k.noise(2400 * p, 1.4, 0.12, 0.28 * v, 'bandpass', 2.4, 0.008, 0.0025);
      k.fm(340 * p, 890 * p, 540, 0.22, 0.16 * v, 0.01, 0.48, 0.003);
      k.tone(2280 * p, 0.68, 0.13 * v, 'sine', 0.34, 0.045, 0.015);
      k.noise(3400 * p, 4.2, 0.74, 0.16 * v, 'bandpass', 0.32, 0.04, 0.018);
      return true;

    // ------------------------------------------------------------------
    // Monumental Landmarks, Astral Chains & Soul-Shatter Execution Cues
    // ------------------------------------------------------------------
    case 'clock_tower_chime':
      // Mechanical clockwork escapement clicks + heavy bronze clapper + cathedral bell toll (~2.38s)
      k.noise(3800 * p, 4.5, 0.055, 0.20 * v, 'bandpass', 0.72, 0, 0.0025);
      k.fm(2420 * p, 5180 * p, 420, 0.055, 0.12 * v, 0.002, 0.86, 0.0025);
      k.noise(4400 * p, 4.8, 0.055, 0.18 * v, 'bandpass', 0.68, 0.085, 0.0025);
      k.sub(98 * p, 44 * p, 0.34, 0.24 * v, 0.14);
      k.bell(196.0 * p, 2.20, 0.20 * v, 0.15, [1, 1.5, 2.0, 2.756, 4.07]);
      k.fm(392.0 * p, 962.0 * p, 310, 1.45, 0.11 * v, 0.155, 0.995, 0.006);
      k.bell(587.33 * p, 1.65, 0.095 * v, 0.36, [1, 2.0, 2.756]);
      return true;

    case 'war_monument_oath':
      // Solemn heroic brass horn chord (D3 + A3 + D4) + ascending crystalline oath chime (~1.74s)
      k.sub(73.42 * p, 48 * p, 0.65, 0.24 * v, 0.04);
      k.tone(146.83 * p, 1.24, 0.16 * v, 'sawtooth', 1.01, 0, 0.11);
      k.tone(147.55 * p, 1.22, 0.12 * v, 'sawtooth', 1.008, 0.012, 0.12);
      k.tone(220.0 * p, 1.18, 0.14 * v, 'sawtooth', 1.006, 0.09, 0.11);
      k.tone(293.66 * p, 1.14, 0.11 * v, 'triangle', 1.0, 0.14, 0.12);
      k.noise(560 * p, 1.5, 0.92, 0.11 * v, 'bandpass', 1.45, 0.02, 0.14);
      [739.99, 880.0, 1174.66].forEach((f, i) => {
        k.bell(f * p, 1.10, 0.095 * v, 0.36 + i * 0.13, [1, 2.0, 3.01]);
      });
      k.noise(5400 * p, 1.2, 0.56, 0.07 * v, 'highpass', 0.78, 0.42, 0.06);
      return true;

    case 'astral_chain_lock':
      // Forged metallic chain whip snap + heavy arcane padlock slam & iron seal (~0.72s)
      k.noise(5400 * p, 1.5, 0.11, 0.26 * v, 'highpass', 0.34, 0, 0.0025);
      k.fm(2180 * p, 5240 * p, 1280, 0.085, 0.16 * v, 0, 0.72, 0.0025);
      k.fm(2640 * p, 6180 * p, 1120, 0.085, 0.14 * v, 0.045, 0.78, 0.0025);
      k.fm(1880 * p, 4510 * p, 960, 0.095, 0.14 * v, 0.09, 0.68, 0.0025);
      k.sub(124 * p, 38 * p, 0.32, 0.38 * v, 0.14);
      k.noise(420 * p, 0.85, 0.24, 0.28 * v, 'lowpass', 0.30, 0.14, 0.003);
      k.fm(520 * p, 1340 * p, 980, 0.42, 0.20 * v, 0.145, 0.72, 0.003);
      k.bell(659.25 * p, 0.52, 0.13 * v, 0.17, [1, 2.0, 3.01]);
      return true;

    case 'execution_verdict_cleave':
      // Cinematic hit-stop vacuum -> colossal sub-bass drop -> greatsword severing ring + crystal-shatter tail (~2.08s)
      k.noise(880 * p, 2.4, 0.075, 0.20 * v, 'bandpass', 4.2, 0, 0.004);
      k.tone(2460 * p, 0.075, 0.13 * v, 'sawtooth', 0.24, 0, 0.0025);
      k.sub(88 * p, 24 * p, 1.12, 0.44 * v, 0.07);
      k.noise(240 * p, 0.65, 0.96, 0.32 * v, 'lowpass', 0.22, 0.07, 0.005);
      k.fm(1480 * p, 3720 * p, 1420, 0.78, 0.20 * v, 0.072, 0.64, 0.003);
      k.bell(293.66 * p, 1.75, 0.14 * v, 0.08, [1, 1.5, 2.76, 4.18]);
      [1760, 2349, 3136, 3951].forEach((hz, i) => {
        k.fm(hz * p, hz * 2.38 * p, 720, 0.26 - i * 0.02, 0.085 * v, 0.22 + i * 0.045, 0.88, 0.003);
      });
      k.bell(1174.66 * p, 1.60, 0.09 * v, 0.45, [1, 2.0, 3.01, 4.52]);
      k.noise(5800 * p, 1.2, 0.68, 0.09 * v, 'highpass', 0.45, 0.22, 0.012);
      return true;

    case 'resonance_pulse_boom':
      // Deep shockwave bass surge + expanding air-wave + harmonic bell-ripple overtone (~1.12s)
      k.sub(104 * p, 28 * p, 0.92, 0.42 * v, 0);
      k.tone(110.0 * p, 0.68, 0.18 * v, 'triangle', 0.50, 0.006, 0.008);
      k.noise(260 * p, 0.75, 0.78, 0.30 * v, 'lowpass', 0.26, 0.004, 0.006);
      k.noise(780 * p, 1.6, 0.64, 0.18 * v, 'bandpass', 2.4, 0.02, 0.02);
      k.bell(329.63 * p, 1.04, 0.15 * v, 0.04, [1, 1.5, 2.0, 3.01]);
      k.bell(659.25 * p, 0.86, 0.10 * v, 0.22, [1, 2.0, 3.0]);
      k.fm(493.88 * p, 987.77 * p, 260, 0.72, 0.095 * v, 0.08, 1.03, 0.015);
      return true;

    case 'sanctuary_fountain_shimmer':
      // Tranquil cascading crystalline water shimmer + luminous G-Major-9th harmonic chord (~1.48s)
      k.noise(1800 * p, 1.6, 0.92, 0.12 * v, 'bandpass', 2.2, 0, 0.08);
      k.noise(5200 * p, 1.1, 1.08, 0.09 * v, 'highpass', 0.72, 0.04, 0.09);
      k.tone(392.0 * p, 1.25, 0.11 * v, 'sine', 1.004, 0.02, 0.09);
      k.tone(587.33 * p, 1.20, 0.095 * v, 'triangle', 1.003, 0.05, 0.09);
      [987.77, 1174.66, 1479.98, 1760.0].forEach((f, i) => {
        k.bell(f * p, 1.06 - i * 0.03, 0.085 * v, 0.06 + i * 0.11, [1, 2.0, 3.01]);
      });
      return true;

    // ------------------------------------------------------------------
    // Audio Expansion Wave 3: Aegis Sanctuary, Starfall, Nova, Iaido & Spire Cues
    // ------------------------------------------------------------------
    case 'aegis_dome_deploy':
      // Harmonic crystalline-bronze dome resonant bloom + low protective ward thrum (~2.04s)
      k.sub(92 * p, 54 * p, 1.42, 0.28 * v, 0);
      k.tone(146.83 * p, 1.72, 0.15 * v, 'triangle', 1.015, 0.02, 0.14);
      k.tone(220.0 * p, 1.64, 0.12 * v, 'sine', 1.01, 0.05, 0.16);
      k.noise(520 * p, 2.0, 0.76, 0.16 * v, 'bandpass', 3.8, 0, 0.08);
      k.fm(293.66 * p, 718.0 * p, 340, 1.24, 0.13 * v, 0.04, 0.99, 0.025);
      k.bell(293.66 * p, 1.94, 0.15 * v, 0.05, [1, 1.5, 2.0, 2.756, 4.07]);
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        k.bell(f * p, 1.48 - i * 0.05, 0.082 * v, 0.14 + i * 0.09, [1, 2.0, 3.01]);
      });
      k.noise(5400 * p, 1.2, 0.92, 0.075 * v, 'highpass', 0.76, 0.22, 0.12);
      return true;

    case 'starfall_volley_impact':
      // Whistling sky-lance descent swoosh + multi-layered crystalline/metallic crater detonation (~1.52s)
      k.tone(2640 * p, 0.24, 0.14 * v, 'sine', 0.22, 0, 0.008);
      k.noise(3400 * p, 3.2, 0.25, 0.19 * v, 'bandpass', 0.24, 0, 0.01);
      k.sub(108 * p, 26 * p, 0.96, 0.42 * v, 0.20);
      k.noise(260 * p, 0.68, 0.88, 0.30 * v, 'lowpass', 0.22, 0.20, 0.004);
      k.fm(1560 * p, 3920 * p, 1340, 0.56, 0.18 * v, 0.205, 0.54, 0.003);
      [1480, 2093, 2794, 3520].forEach((hz, i) => {
        k.fm(hz * p, hz * 2.34 * p, 640, 0.26 - i * 0.02, 0.088 * v, 0.24 + i * 0.042, 0.86, 0.003);
      });
      k.bell(440.0 * p, 1.24, 0.13 * v, 0.23, [1, 1.5, 2.76, 4.18]);
      k.noise(5600 * p, 1.2, 0.64, 0.10 * v, 'highpass', 0.48, 0.24, 0.008);
      return true;

    case 'nova_pillar_eruption':
      // Sub-bass seismic charge + soaring harmonic plasma sky-column roar (~2.36s)
      k.sub(62 * p, 118 * p, 0.34, 0.26 * v, 0);
      k.noise(360 * p, 2.2, 0.34, 0.18 * v, 'bandpass', 4.4, 0, 0.05);
      k.sub(96 * p, 24 * p, 1.48, 0.42 * v, 0.32);
      k.noise(240 * p, 0.65, 1.56, 0.28 * v, 'lowpass', 0.32, 0.32, 0.015);
      k.noise(920 * p, 1.4, 1.62, 0.20 * v, 'bandpass', 2.8, 0.34, 0.04);
      k.tone(164.81 * p, 1.64, 0.14 * v, 'sawtooth', 1.48, 0.34, 0.08);
      k.tone(246.94 * p, 1.58, 0.11 * v, 'triangle', 1.52, 0.38, 0.09);
      k.fm(329.63 * p, 659.25 * p, 480, 1.52, 0.13 * v, 0.36, 1.26, 0.06);
      k.bell(659.25 * p, 1.88, 0.12 * v, 0.44, [1, 1.5, 2.0, 3.01]);
      k.noise(4800 * p, 1.1, 1.28, 0.09 * v, 'highpass', 0.85, 0.42, 0.08);
      return true;

    case 'phantom_iaido_sever':
      // Razor-thin steel unsheathe zing + brief breathless pause + delayed dimensional slash snap (~0.88s)
      k.noise(6800 * p, 2.8, 0.12, 0.22 * v, 'highpass', 1.35, 0, 0.0025);
      k.fm(2480 * p, 6140 * p, 1180, 0.17, 0.17 * v, 0, 1.24, 0.0025);
      k.tone(3520 * p, 0.14, 0.11 * v, 'sine', 1.18, 0.008, 0.003);
      k.noise(4600 * p, 1.4, 0.16, 0.26 * v, 'bandpass', 0.22, 0.24, 0.0025);
      k.sub(148 * p, 36 * p, 0.36, 0.36 * v, 0.245);
      k.fm(1860 * p, 4680 * p, 1520, 0.46, 0.20 * v, 0.245, 0.56, 0.0025);
      k.bell(1318.51 * p, 0.58, 0.14 * v, 0.26, [1, 2.18, 3.54]);
      k.tone(2637.02 * p, 0.42, 0.075 * v, 'sine', 0.96, 0.30, 0.006);
      return true;

    case 'sanctuary_brazier_kindle':
      // Warm low hearth whoosh + staggered crackling ember ignition + harmonic bell overtone (~1.26s)
      k.sub(102 * p, 56 * p, 0.48, 0.26 * v, 0);
      k.noise(340 * p, 1.1, 0.62, 0.24 * v, 'bandpass', 3.4, 0, 0.045);
      k.noise(1900 * p, 2.2, 0.24, 0.16 * v, 'bandpass', 1.6, 0.08, 0.008);
      k.noise(4800 * p, 3.6, 0.065, 0.18 * v, 'bandpass', 0.68, 0.11, 0.0025);
      k.noise(5600 * p, 3.8, 0.065, 0.16 * v, 'bandpass', 0.72, 0.21, 0.0025);
      k.noise(4200 * p, 3.4, 0.075, 0.14 * v, 'bandpass', 0.65, 0.34, 0.0025);
      k.tone(293.66 * p, 0.96, 0.12 * v, 'triangle', 1.005, 0.12, 0.06);
      k.bell(587.33 * p, 1.06, 0.13 * v, 0.16, [1, 2.0, 3.01]);
      k.bell(880.0 * p, 0.92, 0.095 * v, 0.28, [1, 2.0, 3.0]);
      return true;

    case 'celestial_spire_resonance':
      // Ethereal crystalline spire chime + rising golden-cobalt harmonic shimmer (~1.76s)
      k.noise(860 * p, 2.4, 0.94, 0.14 * v, 'bandpass', 4.6, 0, 0.08);
      k.tone(293.66 * p, 1.38, 0.12 * v, 'sine', 1.004, 0.02, 0.09);
      k.tone(440.0 * p, 1.34, 0.10 * v, 'triangle', 1.003, 0.06, 0.10);
      [587.33, 739.99, 830.61, 880.0, 1108.73, 1174.66].forEach((f, i) => {
        k.bell(f * p, 1.24 - i * 0.04, 0.082 * v, 0.06 + i * 0.095, [1, 2.0, 3.01]);
      });
      k.fm(1174.66 * p, 2349.32 * p, 320, 0.88, 0.085 * v, 0.36, 1.06, 0.04);
      k.noise(5800 * p, 1.2, 1.02, 0.08 * v, 'highpass', 0.78, 0.18, 0.10);
      return true;

    default:
      return false;
  }
}
