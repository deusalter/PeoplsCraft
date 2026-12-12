// Pure TypeScript musical composition data for the 28-track DM Dokuro-inspired OST
// (22 core tracks + 6 expansion suites: sky_citadel_harbor, celestial_limit_overture,
// citadel_horologium_chime, requiem_of_destined_end, sanctuary_aegis_hymn & zenith_starfall_cataclysm).
// Zero WebAudio or DOM imports; shared by the live WebAudio sequencer and offline PCM/WAV renderer.

export type OstTrackId =
  | 'overworld'
  | 'hollow'
  | 'islands'
  | 'biome_hollows'
  | 'biome_sky'
  | 'boss_generic'
  | 'boss_moonsword_p1'
  | 'boss_moonsword_p2'
  | 'boss_tempest_p1'
  | 'boss_tempest_p2'
  | 'boss_solar_p1'
  | 'boss_solar_p2'
  | 'boss_frost_p1'
  | 'boss_frost_p2'
  | 'boss_void_p1'
  | 'boss_void_p2'
  | 'boss_harrier'
  | 'boss_seraph'
  | 'boss_abyssal'
  | 'boss_arbiter'
  | 'sky_citadel'
  | 'crucible_trial';

export type ExpansionOstTrackId =
  | 'sky_citadel_harbor'
  | 'celestial_limit_overture'
  | 'citadel_horologium_chime'
  | 'requiem_of_destined_end'
  | 'sanctuary_aegis_hymn'
  | 'zenith_starfall_cataclysm';

export type AnyOstTrackId = OstTrackId | ExpansionOstTrackId;

export type SynthVoice =
  | 'harpsichord'
  | 'metalBass'
  | 'warmBass'
  | 'lead'
  | 'fluteLead'
  | 'bellChoir'
  | 'bell'
  | 'piano'
  | 'harp'
  | 'pad';

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'A' | 'C';

export interface NoteEvent {
  readonly midi: number;
  readonly dur: number;
  readonly vel: number;
}

export interface DrumEvent {
  readonly hit: DrumHit;
  readonly vel: number;
}

export interface VoiceLane {
  readonly voice: SynthVoice;
  readonly gain: number;
  readonly pan: number;
  readonly steps: ReadonlyArray<NoteEvent | ReadonlyArray<NoteEvent> | null>;
}

export interface DrumLane {
  readonly gain: number;
  readonly steps: ReadonlyArray<ReadonlyArray<DrumEvent> | null>;
}

export interface OstTrack {
  readonly id: AnyOstTrackId;
  readonly bpm: number;
  readonly steps: number;
  readonly energy: number;
  readonly reverb: number;
  readonly lanes: ReadonlyArray<VoiceLane>;
  readonly drums: DrumLane;
}

export const OST_TRACK_IDS: ReadonlyArray<OstTrackId> = [
  'overworld',
  'hollow',
  'islands',
  'biome_hollows',
  'biome_sky',
  'boss_generic',
  'boss_moonsword_p1',
  'boss_moonsword_p2',
  'boss_tempest_p1',
  'boss_tempest_p2',
  'boss_solar_p1',
  'boss_solar_p2',
  'boss_frost_p1',
  'boss_frost_p2',
  'boss_void_p1',
  'boss_void_p2',
  'boss_harrier',
  'boss_seraph',
  'boss_abyssal',
  'boss_arbiter',
  'sky_citadel',
  'crucible_trial',
];

export const EXPANSION_OST_TRACK_IDS: ReadonlyArray<ExpansionOstTrackId> = [
  'sky_citadel_harbor',
  'celestial_limit_overture',
  'citadel_horologium_chime',
  'requiem_of_destined_end',
  'sanctuary_aegis_hymn',
  'zenith_starfall_cataclysm',
];

export const ALL_OST_TRACK_IDS: ReadonlyArray<AnyOstTrackId> = [
  ...OST_TRACK_IDS,
  ...EXPANSION_OST_TRACK_IDS,
];

/** Convert MIDI note number (69 = A4 = 440Hz) to frequency in Hz. */
export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// MIDI helper: pitch class 0..11 (C..B) + octave (C4 = 60)
const m = (pc: number, oct: number): number => (oct + 1) * 12 + pc;
const C = 0, Cs = 1, Db = 1, D = 2, Ds = 3, Eb = 3, E = 4, F = 5, Fs = 6, G = 7, Gs = 8, Ab = 8, A = 9, As = 10, Bb = 10, B = 11;

const STEPS = 128;

// Build a 128-step melodic lane from [step, midi, dur, vel] tuples.
function melodyLane(
  voice: SynthVoice,
  gain: number,
  pan: number,
  events: ReadonlyArray<readonly [number, number, number, number]>,
): VoiceLane {
  const steps: Array<NoteEvent | ReadonlyArray<NoteEvent> | null> = new Array(STEPS).fill(null);
  for (const [step, midi, dur, vel] of events) {
    if (step < 0 || step >= STEPS) continue;
    const ev: NoteEvent = { midi, dur, vel };
    const prev = steps[step];
    if (prev === null) {
      steps[step] = ev;
    } else if (Array.isArray(prev)) {
      steps[step] = [...prev, ev];
    } else {
      steps[step] = [prev as NoteEvent, ev];
    }
  }
  return { voice, gain, pan, steps };
}

// Build a 128-step chord/pad/bellChoir lane from 16 half-bar chords (8 steps each).
function chordLane(
  voice: SynthVoice,
  gain: number,
  pan: number,
  halfBarChords: ReadonlyArray<ReadonlyArray<number>>,
  hitsPerBar: ReadonlyArray<readonly [number, number, number]>, // [offsetInBar, dur, vel]
): VoiceLane {
  const steps: Array<ReadonlyArray<NoteEvent> | null> = new Array(STEPS).fill(null);
  for (let bar = 0; bar < 8; bar++) {
    for (const [off, dur, vel] of hitsPerBar) {
      const idx = bar * 16 + off;
      const half = bar * 2 + (off >= 8 ? 1 : 0);
      const chord = halfBarChords[half % halfBarChords.length];
      steps[idx] = chord.map((midi, ci) => ({
        midi,
        dur,
        vel: Math.min(1, vel * (ci === 0 ? 1.0 : 0.86)),
      }));
    }
  }
  return { voice, gain, pan, steps };
}

// Build a 128-step baroque arpeggio lane from 16 half-bar chord voicings and an 8-step index pattern.
// Indices >= chord.length wrap up an octave (+12) for soaring 2-octave runs.
function arpLane(
  voice: SynthVoice,
  gain: number,
  pan: number,
  halfBarChords: ReadonlyArray<ReadonlyArray<number>>,
  patternA: ReadonlyArray<number | null>,
  patternB: ReadonlyArray<number | null>,
  dur: number,
  vel: number,
  octShift = 0,
): VoiceLane {
  const steps: Array<NoteEvent | null> = new Array(STEPS).fill(null);
  for (let s = 0; s < STEPS; s++) {
    const half = Math.floor(s / 8);
    const chord = halfBarChords[half % halfBarChords.length];
    const pat = s < 64 ? patternA : patternB;
    const pick = pat[s % pat.length];
    if (pick === null) continue;
    const oct = Math.floor(pick / chord.length) + octShift;
    const tone = chord[((pick % chord.length) + chord.length) % chord.length];
    const accent = s % 16 === 0 ? 1.12 : s % 4 === 0 ? 1.0 : 0.82;
    steps[s] = {
      midi: tone + oct * 12,
      dur,
      vel: Math.min(1, vel * accent),
    };
  }
  return { voice, gain, pan, steps };
}

// Build a 128-step bassline from 16 half-bar roots and an 8-step [semitoneOffset, dur, vel] pattern.
function bassLane(
  voice: SynthVoice,
  gain: number,
  pan: number,
  halfBarRoots: ReadonlyArray<number>,
  patA: ReadonlyArray<readonly [number, number, number] | null>,
  patB: ReadonlyArray<readonly [number, number, number] | null>,
): VoiceLane {
  const steps: Array<NoteEvent | null> = new Array(STEPS).fill(null);
  for (let s = 0; s < STEPS; s++) {
    const half = Math.floor(s / 8);
    const root = halfBarRoots[half % halfBarRoots.length];
    const pat = s < 64 ? patA : patB;
    const cell = pat[s % pat.length];
    if (!cell) continue;
    const [semi, dur, vel] = cell;
    steps[s] = { midi: root + semi, dur, vel };
  }
  return { voice, gain, pan, steps };
}

// Build a 128-step drum lane from a per-step generator function.
function buildDrums(
  gain: number,
  gen: (step: number, bar: number, stepInBar: number) => DrumEvent[] | null,
): DrumLane {
  const steps: Array<ReadonlyArray<DrumEvent> | null> = new Array(STEPS).fill(null);
  for (let s = 0; s < STEPS; s++) {
    const evs = gen(s, Math.floor(s / 16), s % 16);
    steps[s] = evs && evs.length > 0 ? evs : null;
  }
  return { gain, steps };
}

// ============================================================================
// 1. OVERWORLD — 104 BPM, D Dorian / Mixolydian (Warm sunlit adventure)
// ============================================================================
const OW_CHORDS = [
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(E, 4), m(Fs, 4)],
  [m(C, 3), m(G, 3), m(D, 4), m(E, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(B, 2), m(G, 3), m(D, 4), m(G, 4)],
  [m(G, 2), m(D, 3), m(B, 3), m(G, 4)],
  [m(A, 2), m(E, 3), m(D, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(Cs, 4), m(E, 4)],
  // B section (bars 4-7)
  [m(B, 2), m(Fs, 3), m(A, 3), m(D, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(G, 2), m(D, 3), m(Fs, 3), m(B, 3)],
  [m(G, 2), m(D, 3), m(G, 3), m(B, 3)],
  [m(E, 3), m(B, 3), m(Fs, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(D, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(G, 3), m(D, 4)],
  [m(A, 2), m(E, 3), m(G, 3), m(Cs, 4)],
];
const OW_ROOTS = [
  m(D, 2), m(D, 2), m(C, 2), m(C, 2), m(B, 1), m(G, 2), m(A, 2), m(A, 2),
  m(B, 2), m(B, 2), m(G, 2), m(G, 2), m(E, 2), m(C, 2), m(A, 2), m(A, 2),
];

const TRACK_OVERWORLD: OstTrack = {
  id: 'overworld',
  bpm: 104,
  steps: STEPS,
  energy: 0.36,
  reverb: 0.42,
  lanes: [
    chordLane('piano', 0.48, -0.22, OW_CHORDS, [
      [0, 6, 0.72],
      [6, 4, 0.48],
      [10, 6, 0.58],
    ]),
    arpLane(
      'harp',
      0.40,
      0.28,
      OW_CHORDS,
      [0, 1, 2, 3, 4, 3, 2, 1],
      [0, 2, 3, 4, 5, 4, 3, 2],
      2,
      0.56,
      1,
    ),
    melodyLane('fluteLead', 0.56, 0.06, [
      // Bar 0-1 (D -> Cadd9)
      [0, m(A, 4), 2, 0.72], [2, m(B, 4), 2, 0.76], [4, m(D, 5), 4, 0.85], [8, m(Fs, 5), 4, 0.88], [12, m(E, 5), 4, 0.80],
      [16, m(D, 5), 6, 0.84], [22, m(E, 5), 2, 0.74], [24, m(G, 5), 4, 0.86], [28, m(E, 5), 4, 0.76],
      // Bar 2-3 (G/B -> A)
      [32, m(D, 5), 4, 0.84], [36, m(B, 4), 4, 0.78], [40, m(A, 4), 4, 0.76], [44, m(G, 4), 4, 0.72],
      [48, m(A, 4), 8, 0.82], [56, m(B, 4), 4, 0.76], [60, m(Cs, 5), 4, 0.80],
      // Bar 4-5 (Bm7 -> Gmaj7)
      [64, m(D, 5), 4, 0.88], [68, m(Fs, 5), 4, 0.90], [72, m(A, 5), 6, 0.94], [78, m(G, 5), 2, 0.82],
      [80, m(Fs, 5), 4, 0.86], [84, m(D, 5), 4, 0.80], [88, m(B, 4), 6, 0.80], [94, m(D, 5), 2, 0.76],
      // Bar 6-7 (Em9 -> Cadd9 -> A7)
      [96, m(E, 5), 4, 0.86], [100, m(Fs, 5), 2, 0.82], [102, m(G, 5), 2, 0.86], [104, m(E, 5), 4, 0.84], [108, m(D, 5), 4, 0.78],
      [112, m(E, 5), 6, 0.84], [118, m(D, 5), 2, 0.76], [120, m(Cs, 5), 6, 0.80], [126, m(A, 4), 2, 0.70],
    ]),
    bassLane(
      'warmBass',
      0.58,
      0.0,
      OW_ROOTS,
      [[0, 4, 0.76], null, null, null, [7, 2, 0.56], null, [12, 2, 0.62], null],
      [[0, 4, 0.80], null, [7, 2, 0.54], null, [12, 2, 0.66], null, [7, 2, 0.58], null],
    ),
    melodyLane('bell', 0.30, -0.35, [
      [0, m(D, 6), 8, 0.55], [32, m(G, 6), 8, 0.52], [64, m(Fs, 6), 8, 0.58], [96, m(E, 6), 8, 0.54], [112, m(A, 5), 8, 0.52],
    ]),
  ],
  drums: buildDrums(0.42, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 || i === 10) out.push({ hit: 'K', vel: i === 0 ? 0.62 : 0.45 });
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.36 });
    if (i % 2 === 0) out.push({ hit: 'H', vel: i % 4 === 0 ? 0.32 : 0.18 });
    if (bar === 7 && (i === 14 || i === 15)) out.push({ hit: 'S', vel: 0.32 });
    return out;
  }),
};

// ============================================================================
// 2. HOLLOW — 88 BPM, E Phrygian (Sunken fungal cathedral)
// ============================================================================
const HOL_CHORDS = [
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(F, 3), m(C, 4), m(E, 4), m(A, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(D, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(F, 3), m(A, 3), m(C, 4), m(E, 4)],
  // B section
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(F, 3), m(C, 4), m(E, 4), m(B, 4)],
  [m(F, 3), m(C, 4), m(E, 4), m(A, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(F, 3), m(A, 3), m(C, 4), m(E, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(F, 4)],
];
const HOL_ROOTS = [
  m(E, 2), m(E, 2), m(F, 2), m(F, 2), m(E, 2), m(E, 2), m(D, 2), m(F, 2),
  m(C, 2), m(C, 2), m(F, 2), m(F, 2), m(A, 1), m(A, 1), m(F, 2), m(E, 2),
];

const TRACK_HOLLOW: OstTrack = {
  id: 'hollow',
  bpm: 88,
  steps: STEPS,
  energy: 0.28,
  reverb: 0.68,
  lanes: [
    chordLane('bellChoir', 0.50, 0.0, HOL_CHORDS, [[0, 16, 0.66]]),
    arpLane(
      'harpsichord',
      0.34,
      -0.30,
      HOL_CHORDS,
      [0, null, 1, 2, 3, null, 2, 1],
      [0, 1, 2, 3, 4, 3, 2, 1],
      2,
      0.52,
      1,
    ),
    melodyLane('bell', 0.54, 0.26, [
      [0, m(E, 5), 6, 0.72], [6, m(F, 5), 4, 0.76], [10, m(G, 5), 6, 0.74],
      [16, m(A, 5), 8, 0.80], [24, m(F, 5), 4, 0.72], [28, m(E, 5), 4, 0.68],
      [32, m(G, 5), 6, 0.74], [38, m(D, 5), 4, 0.68], [42, m(E, 5), 6, 0.70],
      [48, m(F, 5), 6, 0.78], [54, m(E, 5), 4, 0.70], [58, m(C, 5), 6, 0.66],
      [64, m(B, 5), 8, 0.82], [72, m(G, 5), 4, 0.74], [76, m(E, 5), 4, 0.70],
      [80, m(B, 5), 6, 0.84], [86, m(A, 5), 4, 0.78], [90, m(F, 5), 6, 0.76],
      [96, m(E, 5), 6, 0.76], [102, m(C, 5), 4, 0.70], [106, m(B, 4), 6, 0.68],
      [112, m(F, 5), 6, 0.78], [118, m(E, 5), 10, 0.74],
    ]),
    bassLane(
      'warmBass',
      0.56,
      0.0,
      HOL_ROOTS,
      [[0, 8, 0.74], null, null, null, null, null, null, null],
      [[0, 6, 0.78], null, null, null, [7, 4, 0.56], null, null, null],
    ),
  ],
  drums: buildDrums(0.32, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0) out.push({ hit: 'K', vel: 0.56 });
    if (i === 10 && bar % 2 === 1) out.push({ hit: 'K', vel: 0.40 });
    if (i === 8) out.push({ hit: 'A', vel: 0.24 });
    if (i === 4 || i === 12) out.push({ hit: 'H', vel: 0.16 });
    return out;
  }),
};

// ============================================================================
// 3. ISLANDS — 112 BPM, G Lydian (Floating skyrift wonder)
// ============================================================================
const ISL_CHORDS = [
  [m(G, 3), m(D, 4), m(Fs, 4), m(B, 4)],
  [m(G, 3), m(D, 4), m(A, 4), m(B, 4)],
  [m(G, 3), m(E, 4), m(A, 4), m(Cs, 5)],
  [m(A, 3), m(E, 4), m(A, 4), m(Cs, 5)],
  [m(Fs, 3), m(Cs, 4), m(E, 4), m(A, 4)],
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(D, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  // B section
  [m(E, 3), m(B, 3), m(Fs, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(A, 2), m(G, 3), m(Cs, 4), m(Fs, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
  [m(G, 3), m(D, 4), m(A, 4), m(B, 4)],
  [m(G, 3), m(D, 4), m(Fs, 4), m(B, 4)],
  [m(Fs, 3), m(D, 4), m(A, 4), m(Cs, 5)],
  [m(A, 3), m(E, 4), m(A, 4), m(Cs, 5)],
];
const ISL_ROOTS = [
  m(G, 2), m(G, 2), m(G, 2), m(A, 2), m(Fs, 2), m(Fs, 2), m(B, 2), m(B, 2),
  m(E, 2), m(E, 2), m(A, 2), m(A, 2), m(G, 2), m(G, 2), m(Fs, 2), m(A, 2),
];

const TRACK_ISLANDS: OstTrack = {
  id: 'islands',
  bpm: 112,
  steps: STEPS,
  energy: 0.44,
  reverb: 0.58,
  lanes: [
    chordLane('pad', 0.46, 0.0, ISL_CHORDS, [[0, 16, 0.64]]),
    arpLane(
      'harp',
      0.48,
      -0.28,
      ISL_CHORDS,
      [0, 1, 2, 3, 4, 5, 3, 2],
      [0, 2, 3, 4, 5, 6, 4, 3],
      2,
      0.64,
      0,
    ),
    melodyLane('fluteLead', 0.50, 0.14, [
      [0, m(D, 5), 4, 0.78], [4, m(Fs, 5), 4, 0.84], [8, m(B, 5), 6, 0.90], [14, m(A, 5), 2, 0.78],
      [16, m(Cs, 6), 6, 0.92], [22, m(B, 5), 2, 0.80], [24, m(A, 5), 4, 0.84], [28, m(E, 5), 4, 0.76],
      [32, m(Fs, 5), 6, 0.84], [38, m(A, 5), 2, 0.78], [40, m(Cs, 6), 4, 0.86], [44, m(A, 5), 4, 0.78],
      [48, m(B, 5), 8, 0.84], [56, m(A, 5), 4, 0.78], [60, m(Fs, 5), 4, 0.76],
      [64, m(G, 5), 4, 0.84], [68, m(B, 5), 4, 0.88], [72, m(D, 6), 6, 0.94], [78, m(Cs, 6), 2, 0.86],
      [80, m(E, 6), 6, 0.94], [86, m(Cs, 6), 2, 0.84], [88, m(A, 5), 4, 0.84], [92, m(Fs, 5), 4, 0.78],
      [96, m(B, 5), 6, 0.88], [102, m(A, 5), 2, 0.80], [104, m(G, 5), 4, 0.82], [108, m(Fs, 5), 4, 0.78],
      [112, m(A, 5), 6, 0.86], [118, m(B, 5), 2, 0.82], [120, m(Cs, 6), 8, 0.88],
    ]),
    melodyLane('bell', 0.42, 0.36, [
      [0, m(G, 6), 6, 0.58], [16, m(Cs, 6), 6, 0.62], [32, m(A, 6), 6, 0.56], [48, m(Fs, 6), 6, 0.54],
      [64, m(B, 6), 6, 0.60], [80, m(A, 6), 6, 0.58], [96, m(D, 6), 6, 0.58], [112, m(Cs, 6), 8, 0.62],
    ]),
    bassLane(
      'warmBass',
      0.52,
      0.0,
      ISL_ROOTS,
      [[0, 6, 0.70], null, null, null, null, null, [7, 2, 0.52], null],
      [[0, 4, 0.74], null, null, null, [12, 2, 0.60], null, [7, 2, 0.56], null],
    ),
  ],
  drums: buildDrums(0.36, (_s, _bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 || i === 10) out.push({ hit: 'K', vel: i === 0 ? 0.52 : 0.36 });
    if (i % 2 === 0) out.push({ hit: 'H', vel: i % 4 === 0 ? 0.34 : 0.20 });
    if (i === 14) out.push({ hit: 'O', vel: 0.24 });
    return out;
  }),
};

// ============================================================================
// 4. BOSS_GENERIC — 152 BPM, D Harmonic Minor (Prog-metal boss anthem)
// ============================================================================
const BG_CHORDS = [
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(G, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(A, 2), m(E, 3), m(G, 3), m(Cs, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
  // B section
  [m(D, 3), m(F, 3), m(A, 3), m(D, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(E, 3), m(G, 3), m(Bb, 3), m(Cs, 4)],
  [m(G, 3), m(Bb, 3), m(Cs, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(Bb, 3), m(Cs, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
];
const BG_ROOTS = [
  m(D, 2), m(D, 2), m(Bb, 1), m(Bb, 1), m(G, 1), m(G, 1), m(A, 1), m(A, 1),
  m(D, 2), m(D, 2), m(C, 2), m(Bb, 1), m(E, 2), m(G, 2), m(A, 1), m(A, 1),
];

const TRACK_BOSS_GENERIC: OstTrack = {
  id: 'boss_generic',
  bpm: 152,
  steps: STEPS,
  energy: 0.78,
  reverb: 0.38,
  lanes: [
    bassLane(
      'metalBass',
      0.78,
      0.0,
      BG_ROOTS,
      [[0, 2, 0.92], null, [0, 1, 0.78], [0, 1, 0.82], [0, 2, 0.90], null, [7, 1, 0.84], [12, 1, 0.88]],
      [[0, 1, 0.94], [0, 1, 0.80], [7, 1, 0.86], [0, 1, 0.82], [12, 2, 0.94], null, [7, 1, 0.86], [10, 1, 0.88]],
    ),
    arpLane(
      'harpsichord',
      0.46,
      -0.36,
      BG_CHORDS,
      [0, 1, 2, 3, 2, 1, 3, 4],
      [0, 2, 3, 4, 5, 4, 3, 2],
      1,
      0.74,
      1,
    ),
    chordLane('bellChoir', 0.50, 0.30, BG_CHORDS, [
      [0, 6, 0.84],
      [6, 4, 0.68],
      [12, 4, 0.76],
    ]),
    melodyLane('lead', 0.68, 0.08, [
      // Bar 0-1 (Dm -> Bb)
      [0, m(D, 5), 4, 0.92], [4, m(F, 5), 2, 0.86], [6, m(E, 5), 2, 0.84], [8, m(A, 5), 4, 0.96], [12, m(G, 5), 2, 0.86], [14, m(F, 5), 2, 0.84],
      [16, m(Bb, 5), 6, 0.96], [22, m(A, 5), 2, 0.86], [24, m(G, 5), 4, 0.88], [28, m(F, 5), 4, 0.86],
      // Bar 2-3 (Gm -> A7)
      [32, m(G, 5), 4, 0.90], [36, m(A, 5), 2, 0.86], [38, m(Bb, 5), 2, 0.92], [40, m(G, 5), 4, 0.86], [44, m(F, 5), 4, 0.84],
      [48, m(E, 5), 4, 0.90], [52, m(G, 5), 2, 0.86], [54, m(F, 5), 2, 0.84], [56, m(E, 5), 4, 0.88], [60, m(Cs, 5), 4, 0.94],
      // Bar 4-5 (Dm -> C -> Bb)
      [64, m(D, 5), 2, 0.92], [66, m(F, 5), 2, 0.88], [68, m(A, 5), 4, 0.96], [72, m(D, 6), 6, 1.0], [78, m(Cs, 6), 2, 0.90],
      [80, m(C, 6), 4, 0.94], [84, m(Bb, 5), 4, 0.92], [88, m(A, 5), 4, 0.90], [92, m(F, 5), 4, 0.86],
      // Bar 6-7 (Edim7 -> A7b9)
      [96, m(G, 5), 2, 0.92], [98, m(Bb, 5), 2, 0.94], [100, m(Cs, 6), 4, 0.98], [104, m(Bb, 5), 4, 0.92], [108, m(G, 5), 4, 0.88],
      [112, m(A, 5), 4, 0.96], [116, m(G, 5), 2, 0.88], [118, m(F, 5), 2, 0.86], [120, m(E, 5), 2, 0.90], [122, m(F, 5), 2, 0.90], [124, m(Cs, 5), 4, 0.96],
    ]),
  ],
  drums: buildDrums(0.76, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.86 });
    if (i === 0 || i === 2 || i === 6 || i === 8 || i === 10 || i === 14) out.push({ hit: 'K', vel: i % 8 === 0 ? 0.94 : 0.78 });
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.90 });
    if (i % 2 === 0) out.push({ hit: i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.56 : 0.36 });
    if ((bar === 3 || bar === 7) && i >= 12) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.88 });
    }
    return out;
  }),
};

// ============================================================================
// 5. BOSS_MOONSWORD_P1 — 154 BPM, E Harmonic Minor (Cleft-Moon Elegy I)
// ============================================================================
const MS1_CHORDS = [
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(Ds, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(Ds, 4)],
  // B section
  [m(G, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(Fs, 3), m(A, 3), m(C, 4), m(Ds, 4)],
  [m(A, 3), m(C, 4), m(Ds, 4), m(Fs, 4)],
  [m(B, 2), m(Fs, 3), m(C, 4), m(Ds, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(Ds, 4)],
];
const MS1_ROOTS = [
  m(E, 2), m(E, 2), m(C, 2), m(C, 2), m(A, 1), m(A, 1), m(B, 1), m(B, 1),
  m(G, 2), m(E, 2), m(C, 2), m(C, 2), m(Fs, 2), m(A, 2), m(B, 1), m(B, 1),
];

const TRACK_MOONSWORD_P1: OstTrack = {
  id: 'boss_moonsword_p1',
  bpm: 154,
  steps: STEPS,
  energy: 0.72,
  reverb: 0.48,
  lanes: [
    // Signature baroque harpsichord rapid 16ths front & center
    arpLane(
      'harpsichord',
      0.64,
      -0.28,
      MS1_CHORDS,
      [0, 3, 2, 3, 1, 3, 4, 3],
      [0, 2, 3, 4, 5, 4, 3, 1],
      1,
      0.86,
      1,
    ),
    // Lamenting soaring Cleft-Moon leitmotif
    melodyLane('lead', 0.66, 0.10, [
      // Bar 0-1 (Em -> Cmaj7)
      [0, m(B, 4), 2, 0.84], [2, m(E, 5), 2, 0.88], [4, m(G, 5), 6, 0.94], [10, m(Fs, 5), 2, 0.84], [12, m(E, 5), 2, 0.86], [14, m(Ds, 5), 2, 0.84],
      [16, m(E, 5), 6, 0.92], [22, m(B, 4), 2, 0.82], [24, m(G, 5), 4, 0.90], [28, m(Fs, 5), 4, 0.84],
      // Bar 2-3 (Am -> B7)
      [32, m(E, 5), 4, 0.88], [36, m(C, 5), 4, 0.84], [40, m(B, 4), 4, 0.82], [44, m(A, 4), 4, 0.80],
      [48, m(B, 4), 4, 0.88], [52, m(Ds, 5), 4, 0.92], [56, m(Fs, 5), 6, 0.94], [62, m(Ds, 5), 2, 0.86],
      // Bar 4-5 (Em/G -> C)
      [64, m(G, 5), 4, 0.92], [68, m(A, 5), 2, 0.88], [70, m(B, 5), 2, 0.94], [72, m(G, 5), 4, 0.90], [76, m(E, 5), 4, 0.86],
      [80, m(C, 6), 6, 0.98], [86, m(B, 5), 2, 0.88], [88, m(A, 5), 4, 0.90], [92, m(G, 5), 4, 0.86],
      // Bar 6-7 (F#dim7 -> B7b9)
      [96, m(A, 5), 4, 0.94], [100, m(Fs, 5), 4, 0.90], [104, m(Ds, 5), 4, 0.92], [108, m(C, 5), 4, 0.86],
      [112, m(B, 4), 4, 0.90], [116, m(Ds, 5), 2, 0.88], [118, m(Fs, 5), 2, 0.92], [120, m(B, 5), 6, 0.96], [126, m(Ds, 5), 2, 0.86],
    ]),
    chordLane('pad', 0.44, 0.25, MS1_CHORDS, [
      [0, 8, 0.72],
      [8, 8, 0.64],
    ]),
    bassLane(
      'metalBass',
      0.62,
      0.0,
      MS1_ROOTS,
      [[0, 2, 0.84], null, [0, 2, 0.72], null, [7, 2, 0.76], null, [12, 2, 0.80], null],
      [[0, 2, 0.88], null, [0, 1, 0.74], [0, 1, 0.78], [7, 2, 0.80], null, [12, 2, 0.84], null],
    ),
  ],
  drums: buildDrums(0.62, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.74 });
    if (i === 0 || i === 6 || i === 8 || i === 14) out.push({ hit: 'K', vel: i % 8 === 0 ? 0.84 : 0.68 });
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.78 });
    if (i % 2 === 0) out.push({ hit: 'H', vel: i % 4 === 0 ? 0.44 : 0.28 });
    if (bar === 7 && i >= 12) out.push({ hit: 'S', vel: 0.76 });
    return out;
  }),
};

// ============================================================================
// 6. BOSS_MOONSWORD_P2 — 168 BPM, G Harmonic Minor (Sundered Moon — FULL CLIMAX)
// ============================================================================
const MS2_CHORDS = [
  [m(G, 3), m(D, 4), m(G, 4), m(Bb, 4)],
  [m(G, 3), m(D, 4), m(G, 4), m(Bb, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(D, 3), m(A, 3), m(C, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  // B section
  [m(Bb, 3), m(D, 4), m(G, 4), m(Bb, 4)],
  [m(G, 3), m(D, 4), m(G, 4), m(Bb, 4)],
  [m(Eb, 3), m(G, 3), m(Bb, 3), m(Eb, 4)],
  [m(F, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(A, 3), m(C, 4), m(Eb, 4), m(Fs, 4)],
  [m(C, 4), m(Eb, 4), m(Fs, 4), m(A, 4)],
  [m(D, 3), m(A, 3), m(Eb, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
];
const MS2_ROOTS = [
  m(G, 2), m(G, 2), m(Eb, 2), m(Eb, 2), m(C, 2), m(C, 2), m(D, 2), m(D, 2),
  m(Bb, 1), m(G, 1), m(Eb, 2), m(F, 2), m(A, 1), m(C, 2), m(D, 2), m(D, 2),
];

const TRACK_MOONSWORD_P2: OstTrack = {
  id: 'boss_moonsword_p2',
  bpm: 168,
  steps: STEPS,
  energy: 0.97,
  reverb: 0.46,
  lanes: [
    // Furious baroque harpsichord rapid 16ths
    arpLane(
      'harpsichord',
      0.58,
      -0.38,
      MS2_CHORDS,
      [0, 3, 2, 4, 1, 4, 3, 5],
      [0, 2, 4, 3, 5, 4, 6, 3],
      1,
      0.90,
      1,
    ),
    // Roaring distorted prog-metal bass riffs
    bassLane(
      'metalBass',
      0.84,
      0.0,
      MS2_ROOTS,
      [[0, 1, 0.96], [0, 1, 0.82], [0, 1, 0.86], [7, 1, 0.90], [0, 1, 0.94], [0, 1, 0.80], [12, 1, 0.92], [7, 1, 0.88]],
      [[0, 1, 0.98], [0, 1, 0.84], [12, 1, 0.92], [0, 1, 0.84], [7, 1, 0.94], [0, 1, 0.84], [10, 1, 0.92], [12, 1, 0.96]],
    ),
    // Massive cathedral tubular bell-choir
    chordLane('bellChoir', 0.64, 0.34, MS2_CHORDS, [
      [0, 8, 0.96],
      [8, 8, 0.82],
    ]),
    // Blazing heroic/tragic Cleft-Moon leitmotif transposed UP to G harmonic minor
    melodyLane('lead', 0.76, 0.06, [
      // Bar 0-1 (Gm -> Eb)
      [0, m(D, 5), 2, 0.94], [2, m(G, 5), 2, 0.96], [4, m(Bb, 5), 6, 1.0], [10, m(A, 5), 2, 0.90], [12, m(G, 5), 2, 0.92], [14, m(Fs, 5), 2, 0.92],
      [16, m(G, 5), 4, 0.98], [20, m(Bb, 5), 2, 0.92], [22, m(D, 6), 2, 0.96], [24, m(Eb, 6), 4, 1.0], [28, m(D, 6), 2, 0.94], [30, m(Bb, 5), 2, 0.90],
      // Bar 2-3 (Cm -> D7)
      [32, m(C, 6), 4, 0.98], [36, m(Bb, 5), 2, 0.92], [38, m(A, 5), 2, 0.90], [40, m(G, 5), 4, 0.94], [44, m(Eb, 5), 4, 0.88],
      [48, m(D, 5), 2, 0.92], [50, m(Fs, 5), 2, 0.94], [52, m(A, 5), 2, 0.96], [54, m(C, 6), 2, 0.96], [56, m(D, 6), 4, 1.0], [60, m(A, 5), 2, 0.92], [62, m(Fs, 5), 2, 0.94],
      // Bar 4-5 (Gm/Bb -> Eb -> F)
      [64, m(Bb, 5), 4, 0.98], [68, m(C, 6), 2, 0.94], [70, m(D, 6), 2, 0.98], [72, m(Bb, 5), 4, 0.96], [76, m(G, 5), 4, 0.92],
      [80, m(Eb, 6), 4, 1.0], [84, m(D, 6), 2, 0.94], [86, m(C, 6), 2, 0.94], [88, m(F, 6), 4, 1.0], [92, m(Eb, 6), 2, 0.94], [94, m(D, 6), 2, 0.94],
      // Bar 6-7 (Adim7 -> D7b9 blazing harmonic-minor scale run)
      [96, m(C, 6), 4, 0.98], [100, m(A, 5), 4, 0.94], [104, m(Fs, 5), 4, 0.96], [108, m(Eb, 5), 4, 0.92],
      [112, m(D, 5), 2, 0.94], [114, m(Fs, 5), 2, 0.94], [116, m(G, 5), 2, 0.94], [118, m(A, 5), 2, 0.96],
      [120, m(Bb, 5), 2, 0.96], [122, m(C, 6), 2, 0.98], [124, m(D, 6), 2, 1.0], [126, m(Fs, 6), 2, 1.0],
    ]),
    // High cathedral bell strikes reinforcing the climax
    melodyLane('bell', 0.44, -0.22, [
      [0, m(G, 5), 8, 0.84], [16, m(Eb, 5), 8, 0.80], [32, m(C, 5), 8, 0.82], [48, m(D, 5), 8, 0.84],
      [64, m(G, 6), 8, 0.88], [80, m(Eb, 6), 8, 0.84], [96, m(Fs, 6), 8, 0.86], [112, m(D, 6), 8, 0.90],
    ]),
  ],
  drums: buildDrums(0.88, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.94 });
    // Thunderous double-kick gallop + sustained 16th blasts
    if (bar >= 4 || i % 2 === 0 || i === 1 || i === 9 || i === 15) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 0.98 : 0.82 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.96 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.58 });
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.96 });
    }
    return out;
  }),
};

// ============================================================================
// 7. BOSS_TEMPEST_P1 — 162 BPM, F# Minor (Sovereign of the Eye I)
// ============================================================================
const TP1_CHORDS = [
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(Cs, 3), m(Gs, 3), m(B, 3), m(F, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(F, 4)],
  // B section
  [m(Fs, 3), m(A, 3), m(Cs, 4), m(Fs, 4)],
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(D, 3), m(Fs, 3), m(A, 3), m(Cs, 4)],
  [m(E, 3), m(Gs, 3), m(B, 3), m(E, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(Fs, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(F, 4)],
];
const TP1_ROOTS = [
  m(Fs, 2), m(Fs, 2), m(D, 2), m(D, 2), m(E, 2), m(E, 2), m(Cs, 2), m(Cs, 2),
  m(Fs, 2), m(Fs, 2), m(B, 1), m(B, 1), m(D, 2), m(E, 2), m(Cs, 2), m(Cs, 2),
];

const TRACK_TEMPEST_P1: OstTrack = {
  id: 'boss_tempest_p1',
  bpm: 162,
  steps: STEPS,
  energy: 0.80,
  reverb: 0.36,
  lanes: [
    // Jagged syncopated lightning arpeggios
    arpLane(
      'harpsichord',
      0.56,
      -0.34,
      TP1_CHORDS,
      [0, 3, null, 2, 4, 1, null, 5],
      [0, 4, 2, 5, null, 3, 6, 4],
      1,
      0.86,
      1,
    ),
    bassLane(
      'metalBass',
      0.74,
      0.0,
      TP1_ROOTS,
      [[0, 2, 0.90], null, null, [0, 1, 0.80], [7, 2, 0.84], null, [12, 1, 0.86], [0, 1, 0.80]],
      [[0, 1, 0.92], [0, 1, 0.80], null, [7, 1, 0.86], [12, 2, 0.90], null, [10, 1, 0.84], [7, 1, 0.84]],
    ),
    melodyLane('lead', 0.68, 0.12, [
      // Syncopated lightning motif
      [0, m(Fs, 5), 3, 0.94], [3, m(A, 5), 3, 0.92], [6, m(Gs, 5), 2, 0.88], [8, m(Fs, 5), 2, 0.88], [10, m(Cs, 5), 2, 0.84], [12, m(E, 5), 4, 0.90],
      [16, m(D, 5), 3, 0.92], [19, m(Fs, 5), 3, 0.94], [22, m(A, 5), 4, 0.96], [26, m(Gs, 5), 2, 0.88], [28, m(Fs, 5), 4, 0.90],
      [32, m(Gs, 5), 3, 0.94], [35, m(B, 5), 3, 0.96], [38, m(A, 5), 2, 0.90], [40, m(Gs, 5), 4, 0.90], [44, m(E, 5), 4, 0.86],
      [48, m(F, 5), 4, 0.94], [52, m(Gs, 5), 2, 0.90], [54, m(B, 5), 2, 0.94], [56, m(Cs, 6), 4, 0.98], [60, m(Gs, 5), 4, 0.90],
      // B section
      [64, m(A, 5), 3, 0.96], [67, m(Cs, 6), 3, 0.98], [70, m(B, 5), 2, 0.92], [72, m(A, 5), 4, 0.94], [76, m(Fs, 5), 4, 0.90],
      [80, m(B, 5), 3, 0.96], [83, m(D, 6), 3, 0.98], [86, m(Cs, 6), 2, 0.92], [88, m(B, 5), 4, 0.94], [92, m(A, 5), 4, 0.90],
      [96, m(A, 5), 4, 0.94], [100, m(Fs, 5), 4, 0.90], [104, m(B, 5), 4, 0.96], [108, m(Gs, 5), 4, 0.92],
      [112, m(Cs, 6), 2, 0.98], [114, m(B, 5), 2, 0.92], [116, m(A, 5), 2, 0.92], [118, m(Gs, 5), 2, 0.92], [120, m(F, 5), 4, 0.96], [124, m(Cs, 5), 4, 0.92],
    ]),
    melodyLane('bell', 0.36, 0.34, [
      [0, m(Fs, 6), 4, 0.66], [6, m(Cs, 6), 4, 0.58], [16, m(D, 6), 4, 0.66], [32, m(E, 6), 4, 0.66],
      [48, m(Cs, 6), 6, 0.70], [64, m(A, 6), 4, 0.68], [80, m(B, 6), 4, 0.68], [112, m(Cs, 6), 8, 0.72],
    ]),
  ],
  drums: buildDrums(0.76, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.84 });
    if (i === 0 || i === 3 || i === 6 || i === 8 || i === 11 || i === 14) out.push({ hit: 'K', vel: i % 8 === 0 ? 0.92 : 0.76 });
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.92 });
    if (i % 2 === 0 || i === 15) out.push({ hit: i === 6 ? 'O' : 'H', vel: i % 4 === 0 ? 0.58 : 0.36 });
    if ((bar === 3 || bar === 7) && i >= 12) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.90 });
    return out;
  }),
};

// ============================================================================
// 8. BOSS_TEMPEST_P2 — 176 BPM, A Harmonic Minor (Eye of the Storm — HYPER-SPEED)
// ============================================================================
const TP2_CHORDS = [
  [m(A, 3), m(E, 4), m(A, 4), m(C, 5)],
  [m(A, 3), m(E, 4), m(A, 4), m(C, 5)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(G, 3), m(D, 4), m(G, 4), m(B, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(Gs, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  // B section
  [m(A, 3), m(C, 4), m(E, 4), m(A, 4)],
  [m(A, 3), m(E, 4), m(A, 4), m(C, 5)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(F, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(Gs, 3), m(B, 3), m(D, 4), m(F, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(E, 3), m(Gs, 3), m(B, 3), m(E, 4)],
];
const TP2_ROOTS = [
  m(A, 1), m(A, 1), m(F, 1), m(F, 1), m(G, 1), m(E, 1), m(E, 1), m(E, 1),
  m(A, 1), m(A, 1), m(D, 2), m(D, 2), m(F, 1), m(Gs, 1), m(E, 1), m(E, 1),
];

const TRACK_TEMPEST_P2: OstTrack = {
  id: 'boss_tempest_p2',
  bpm: 176,
  steps: STEPS,
  energy: 0.98,
  reverb: 0.40,
  lanes: [
    // Shredding high-voltage 16th-note storm arps
    arpLane(
      'harpsichord',
      0.58,
      -0.38,
      TP2_CHORDS,
      [0, 2, 4, 3, 5, 3, 6, 4],
      [0, 3, 5, 4, 6, 5, 7, 4],
      1,
      0.92,
      1,
    ),
    bassLane(
      'metalBass',
      0.84,
      0.0,
      TP2_ROOTS,
      [[0, 1, 0.96], [0, 1, 0.84], [7, 1, 0.88], [0, 1, 0.84], [12, 1, 0.94], [0, 1, 0.84], [7, 1, 0.90], [10, 1, 0.90]],
      [[0, 1, 0.98], [0, 1, 0.86], [0, 1, 0.88], [12, 1, 0.94], [0, 1, 0.96], [7, 1, 0.90], [12, 1, 0.96], [15, 1, 0.94]],
    ),
    chordLane('bellChoir', 0.56, 0.34, TP2_CHORDS, [
      [0, 6, 0.92],
      [6, 4, 0.78],
      [12, 4, 0.86],
    ]),
    // Soaring sky-cleaving storm lead in A harmonic minor + shredding solo climax
    melodyLane('lead', 0.76, 0.08, [
      [0, m(A, 5), 3, 0.98], [3, m(C, 6), 3, 0.98], [6, m(B, 5), 2, 0.92], [8, m(A, 5), 2, 0.94], [10, m(E, 5), 2, 0.90], [12, m(G, 5), 2, 0.92], [14, m(A, 5), 2, 0.94],
      [16, m(F, 5), 3, 0.96], [19, m(A, 5), 3, 0.98], [22, m(C, 6), 4, 1.0], [26, m(B, 5), 2, 0.92], [28, m(A, 5), 4, 0.94],
      [32, m(B, 5), 3, 0.98], [35, m(D, 6), 3, 1.0], [38, m(C, 6), 2, 0.94], [40, m(B, 5), 4, 0.96], [44, m(G, 5), 4, 0.92],
      [48, m(Gs, 5), 2, 0.96], [50, m(B, 5), 2, 0.96], [52, m(D, 6), 2, 0.98], [54, m(E, 6), 2, 1.0], [56, m(Gs, 6), 4, 1.0], [60, m(E, 6), 2, 0.96], [62, m(B, 5), 2, 0.94],
      // B section hyper-shred
      [64, m(C, 6), 3, 1.0], [67, m(E, 6), 3, 1.0], [70, m(D, 6), 2, 0.94], [72, m(C, 6), 4, 0.96], [76, m(A, 5), 4, 0.92],
      [80, m(D, 6), 3, 1.0], [83, m(F, 6), 3, 1.0], [86, m(E, 6), 2, 0.96], [88, m(D, 6), 4, 0.96], [92, m(C, 6), 4, 0.94],
      // 16th-note lightning solo sweep!
      [96, m(C, 6), 2, 0.96], [98, m(A, 5), 2, 0.92], [100, m(F, 5), 2, 0.92], [102, m(A, 5), 2, 0.94],
      [104, m(B, 5), 2, 0.96], [106, m(D, 6), 2, 0.98], [108, m(F, 6), 2, 1.0], [110, m(Gs, 6), 2, 1.0],
      [112, m(A, 6), 4, 1.0], [116, m(Gs, 6), 2, 0.98], [118, m(F, 6), 2, 0.96], [120, m(E, 6), 2, 0.98], [122, m(D, 6), 2, 0.96], [124, m(B, 5), 2, 0.96], [126, m(Gs, 5), 2, 0.96],
    ]),
  ],
  drums: buildDrums(0.88, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.96 });
    // Blistering double-kick blitz
    if (i % 2 === 0 || i === 1 || i === 3 || i === 9 || i === 11 || i === 15) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 0.98 : 0.84 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.96 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.62 });
    if ((bar === 3 || bar === 7) && i >= 8) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.96 });
    }
    return out;
  }),
};

// ============================================================================
// 9. BOSS_SOLAR_P1 — 136 BPM, C Phrygian Dominant (Crucible of the Shattered Sun I)
// ============================================================================
const SL1_CHORDS = [
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(Db, 3), m(Ab, 3), m(Db, 4), m(F, 4)],
  [m(Db, 3), m(Ab, 3), m(Db, 4), m(F, 4)],
  [m(C, 3), m(E, 3), m(G, 3), m(C, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(Db, 4)],
  [m(Db, 3), m(F, 3), m(Ab, 3), m(Db, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  // B section
  [m(F, 3), m(C, 4), m(F, 4), m(Ab, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(Ab, 4)],
  [m(Db, 3), m(Ab, 3), m(C, 4), m(F, 4)],
  [m(Db, 3), m(Ab, 3), m(Db, 4), m(F, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(Db, 4)],
  [m(Ab, 2), m(Eb, 3), m(Ab, 3), m(C, 4)],
  [m(Db, 3), m(Ab, 3), m(Db, 4), m(F, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
];
const SL1_ROOTS = [
  m(C, 2), m(C, 2), m(Db, 2), m(Db, 2), m(C, 2), m(Bb, 1), m(Db, 2), m(C, 2),
  m(F, 1), m(F, 1), m(Db, 2), m(Db, 2), m(Bb, 1), m(Ab, 1), m(Db, 2), m(C, 2),
];

const TRACK_SOLAR_P1: OstTrack = {
  id: 'boss_solar_p1',
  bpm: 136,
  steps: STEPS,
  energy: 0.82,
  reverb: 0.50,
  lanes: [
    // Crushing molten doom-metal bass riffs
    bassLane(
      'metalBass',
      0.86,
      0.0,
      SL1_ROOTS,
      [[0, 3, 0.98], null, null, [0, 1, 0.84], [1, 2, 0.92], null, [0, 2, 0.94], null],
      [[0, 2, 0.98], null, [0, 1, 0.86], [7, 1, 0.92], [12, 2, 0.96], null, [1, 1, 0.90], [0, 1, 0.92]],
    ),
    // Ominous towering brass-choir chords
    chordLane('bellChoir', 0.64, 0.24, SL1_CHORDS, [
      [0, 10, 0.92],
      [12, 4, 0.82],
    ]),
    // Smoldering Phrygian-dominant baroque counterpoint
    arpLane(
      'harpsichord',
      0.42,
      -0.34,
      SL1_CHORDS,
      [0, 1, 2, 3, 2, 1, 0, 3],
      [0, 2, 3, 4, 3, 2, 1, 3],
      1,
      0.76,
      1,
    ),
    // Imperious scorching Phrygian-dominant royal march
    melodyLane('lead', 0.68, 0.06, [
      [0, m(C, 5), 4, 0.94], [4, m(Db, 5), 4, 0.96], [8, m(E, 5), 4, 0.98], [12, m(G, 5), 4, 1.0],
      [16, m(Ab, 5), 6, 1.0], [22, m(G, 5), 2, 0.90], [24, m(F, 5), 4, 0.92], [28, m(Db, 5), 4, 0.90],
      [32, m(E, 5), 6, 0.96], [38, m(Db, 5), 2, 0.88], [40, m(C, 5), 4, 0.92], [44, m(Bb, 4), 4, 0.88],
      [48, m(Db, 5), 6, 0.96], [54, m(F, 5), 2, 0.92], [56, m(E, 5), 8, 0.98],
      // B section
      [64, m(F, 5), 4, 0.96], [68, m(G, 5), 4, 0.96], [72, m(Ab, 5), 6, 1.0], [78, m(G, 5), 2, 0.92],
      [80, m(F, 5), 4, 0.94], [84, m(Db, 5), 4, 0.92], [88, m(C, 5), 4, 0.92], [92, m(Ab, 5), 4, 0.98],
      [96, m(Bb, 5), 6, 1.0], [102, m(Ab, 5), 2, 0.94], [104, m(G, 5), 4, 0.94], [108, m(F, 5), 4, 0.92],
      [112, m(E, 5), 4, 0.96], [116, m(F, 5), 2, 0.92], [118, m(G, 5), 2, 0.96], [120, m(E, 5), 4, 0.96], [124, m(C, 5), 4, 0.96],
    ]),
  ],
  drums: buildDrums(0.66, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.90 });
    // Heavy doom-metal stomp + forged anvil strikes!
    if (i === 0 || i === 3 || i === 8 || i === 10 || i === 14) out.push({ hit: 'K', vel: i % 8 === 0 ? 0.98 : 0.82 });
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.94 });
    if (i === 0 || i === 12) out.push({ hit: 'A', vel: i === 0 ? 0.72 : 0.56 });
    if (i % 4 === 2) out.push({ hit: 'H', vel: 0.42 });
    if ((bar === 3 || bar === 7) && i >= 12) out.push({ hit: i % 2 === 0 ? 'S' : 'A', vel: 0.88 });
    return out;
  }),
};

// ============================================================================
// 10. BOSS_SOLAR_P2 — 160 BPM, D Phrygian Dominant (Shattered Corona — FINALE)
// ============================================================================
const SL2_CHORDS = [
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(Eb, 3), m(G, 3), m(Bb, 3), m(Eb, 4)],
  [m(Fs, 3), m(A, 3), m(C, 4), m(Eb, 4)],
  // B section — Apocalyptic radiant ascent!
  [m(G, 3), m(D, 4), m(G, 4), m(Bb, 4)],
  [m(G, 3), m(D, 4), m(G, 4), m(Bb, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(G, 3), m(Bb, 3), m(D, 4), m(G, 4)],
  [m(Bb, 3), m(D, 4), m(F, 4), m(Bb, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
];
const SL2_ROOTS = [
  m(D, 2), m(D, 2), m(Eb, 2), m(Eb, 2), m(C, 2), m(D, 2), m(Eb, 2), m(Fs, 2),
  m(G, 1), m(G, 1), m(Eb, 2), m(F, 2), m(G, 1), m(Bb, 1), m(Eb, 2), m(D, 2),
];

const TRACK_SOLAR_P2: OstTrack = {
  id: 'boss_solar_p2',
  bpm: 160,
  steps: STEPS,
  energy: 1.0,
  reverb: 0.52,
  lanes: [
    // Blazing full cathedral tubular bell-choir
    chordLane('bellChoir', 0.70, 0.30, SL2_CHORDS, [
      [0, 8, 1.0],
      [8, 8, 0.88],
    ]),
    // Furious cascading gothic harpsichord
    arpLane(
      'harpsichord',
      0.56,
      -0.36,
      SL2_CHORDS,
      [0, 2, 3, 4, 5, 4, 3, 2],
      [0, 3, 4, 5, 6, 5, 4, 3],
      1,
      0.92,
      1,
    ),
    // Unstoppable roaring prog-metal bass
    bassLane(
      'metalBass',
      0.86,
      0.0,
      SL2_ROOTS,
      [[0, 1, 0.98], [0, 1, 0.86], [0, 1, 0.90], [7, 1, 0.92], [12, 1, 0.96], [0, 1, 0.86], [7, 1, 0.92], [1, 1, 0.92]],
      [[0, 1, 1.0], [0, 1, 0.88], [12, 1, 0.96], [0, 1, 0.88], [7, 1, 0.96], [12, 1, 0.96], [10, 1, 0.94], [12, 1, 0.98]],
    ),
    // Unstoppable radiant ascending boss melody (D Phrygian Dominant climax!)
    melodyLane('lead', 0.78, 0.06, [
      [0, m(D, 5), 4, 0.98], [4, m(Eb, 5), 2, 0.94], [6, m(Fs, 5), 2, 0.98], [8, m(A, 5), 4, 1.0], [12, m(Bb, 5), 2, 0.96], [14, m(A, 5), 2, 0.96],
      [16, m(Bb, 5), 6, 1.0], [22, m(A, 5), 2, 0.94], [24, m(G, 5), 4, 0.96], [28, m(Eb, 5), 4, 0.94],
      [32, m(G, 5), 4, 0.96], [36, m(Eb, 5), 2, 0.92], [38, m(C, 5), 2, 0.90], [40, m(D, 5), 4, 0.96], [44, m(Fs, 5), 4, 0.98],
      [48, m(G, 5), 4, 0.98], [52, m(Bb, 5), 4, 1.0], [56, m(C, 6), 4, 1.0], [60, m(A, 5), 2, 0.96], [62, m(Fs, 5), 2, 0.96],
      // B section — soaring grand finale ascent!
      [64, m(G, 5), 4, 0.98], [68, m(A, 5), 2, 0.96], [70, m(Bb, 5), 2, 1.0], [72, m(D, 6), 6, 1.0], [78, m(C, 6), 2, 0.96],
      [80, m(Eb, 6), 4, 1.0], [84, m(D, 6), 2, 0.98], [86, m(C, 6), 2, 0.96], [88, m(F, 6), 4, 1.0], [92, m(Eb, 6), 2, 0.98], [94, m(D, 6), 2, 0.98],
      [96, m(D, 6), 2, 1.0], [98, m(Eb, 6), 2, 1.0], [100, m(F, 6), 4, 1.0], [104, m(G, 6), 4, 1.0], [108, m(F, 6), 2, 0.98], [110, m(Eb, 6), 2, 0.98],
      [112, m(Eb, 6), 4, 1.0], [116, m(D, 6), 2, 0.98], [118, m(C, 6), 2, 0.96], [120, m(Bb, 5), 2, 0.98], [122, m(A, 5), 2, 0.98], [124, m(Fs, 5), 2, 1.0], [126, m(A, 5), 2, 1.0],
    ]),
    // Blazing tubular bell tolls on every radiant climax
    melodyLane('bell', 0.48, -0.24, [
      [0, m(D, 6), 8, 0.90], [16, m(Eb, 6), 8, 0.88], [32, m(C, 6), 8, 0.86], [48, m(Fs, 6), 8, 0.90],
      [64, m(G, 6), 8, 0.94], [80, m(Eb, 6), 8, 0.90], [96, m(Bb, 6), 8, 0.94], [112, m(D, 6), 8, 0.96],
    ]),
  ],
  drums: buildDrums(0.90, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.96 });
    // Furious double-kick + thunderous snare + forged anvil climax
    if (bar >= 4 || i % 2 === 0 || i === 1 || i === 9 || i === 15) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 1.0 : 0.86 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.98 });
    if (i === 0 || (bar >= 4 && i === 8)) out.push({ hit: 'A', vel: 0.68 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.60 });
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.98 });
    }
    return out;
  }),
};

// ============================================================================
// 11. BOSS_FROST_P1 — 144 BPM, F# Harmonic Minor / Phrygian (Crystalline Sovereign — Phase 1)
// ============================================================================
const FR1_CHORDS = [
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(Fs, 3), m(Cs, 4), m(A, 4), m(Cs, 5)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(Cs, 4), m(Fs, 4)],
  // Glacial Phrygian bII (G) -> Bm -> C#7b9 cadence
  [m(G, 3), m(D, 4), m(G, 4), m(B, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(Cs, 3), m(Gs, 3), m(B, 3), m(F, 4)],
  [m(Cs, 3), m(Gs, 3), m(D, 4), m(F, 4)],
  // B section (bars 4-7)
  [m(A, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(G, 3), m(D, 4), m(G, 4), m(B, 4)],
  [m(Gs, 3), m(B, 3), m(D, 4), m(F, 4)],
  [m(B, 3), m(D, 4), m(F, 4), m(Gs, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(Fs, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(F, 4)],
];
const FR1_ROOTS = [
  m(Fs, 2), m(Fs, 2), m(D, 2), m(D, 2), m(G, 1), m(B, 1), m(Cs, 2), m(Cs, 2),
  m(A, 1), m(Fs, 1), m(B, 1), m(G, 1), m(Gs, 1), m(B, 1), m(Cs, 2), m(Cs, 2),
];

const TRACK_FROST_P1: OstTrack = {
  id: 'boss_frost_p1',
  bpm: 144,
  steps: STEPS,
  energy: 0.78,
  reverb: 0.54,
  lanes: [
    // Sparkling crystalline baroque harpsichord 16th-note arpeggios
    arpLane(
      'harpsichord',
      0.60,
      -0.34,
      FR1_CHORDS,
      [0, 3, 2, 1, 3, 4, 2, 3],
      [0, 2, 3, 5, 4, 3, 2, 4],
      1,
      0.86,
      1,
    ),
    // Frozen music-box / crystal bell-box 16th sparkle counter-arpeggio
    arpLane(
      'bell',
      0.42,
      0.36,
      FR1_CHORDS,
      [0, null, 3, null, 4, null, 2, 5],
      [0, 3, null, 5, 4, null, 6, 3],
      2,
      0.68,
      1,
    ),
    // Haunting glacial cathedral choir pads
    chordLane('bellChoir', 0.54, 0.22, FR1_CHORDS, [
      [0, 8, 0.80],
      [8, 8, 0.72],
    ]),
    // Driving punchy baroque frost bass
    bassLane(
      'metalBass',
      0.72,
      0.0,
      FR1_ROOTS,
      [[0, 2, 0.90], null, [0, 1, 0.76], [12, 1, 0.82], [7, 2, 0.84], null, [12, 1, 0.86], [7, 1, 0.80]],
      [[0, 1, 0.92], [0, 1, 0.78], [7, 1, 0.84], [12, 1, 0.88], [0, 2, 0.90], null, [10, 1, 0.84], [7, 1, 0.82]],
    ),
    // Regal F# harmonic minor / Phrygian Frost Sovereign leitmotif
    melodyLane('lead', 0.68, 0.06, [
      // Bar 0-1 (F#m -> Dmaj7)
      [0, m(Cs, 5), 2, 0.88], [2, m(Fs, 5), 2, 0.92], [4, m(A, 5), 4, 0.96], [8, m(Gs, 5), 2, 0.86], [10, m(Fs, 5), 2, 0.88], [12, m(F, 5), 4, 0.90],
      [16, m(Fs, 5), 4, 0.94], [20, m(A, 5), 2, 0.88], [22, m(Cs, 6), 2, 0.94], [24, m(D, 6), 4, 0.98], [28, m(Cs, 6), 2, 0.90], [30, m(A, 5), 2, 0.88],
      // Bar 2-3 (G Phrygian -> Bm -> C#7b9)
      [32, m(B, 5), 4, 0.94], [36, m(G, 5), 4, 0.92], [40, m(Fs, 5), 4, 0.90], [44, m(D, 5), 4, 0.86],
      [48, m(F, 5), 4, 0.92], [52, m(Gs, 5), 2, 0.88], [54, m(B, 5), 2, 0.94], [56, m(D, 6), 4, 0.96], [60, m(Cs, 6), 2, 0.92], [62, m(Gs, 5), 2, 0.88],
      // Bar 4-5 (F#m/A -> Bm -> G Phrygian chill)
      [64, m(A, 5), 4, 0.94], [68, m(B, 5), 2, 0.90], [70, m(Cs, 6), 2, 0.96], [72, m(A, 5), 4, 0.92], [76, m(Fs, 5), 4, 0.88],
      [80, m(D, 6), 4, 0.98], [84, m(B, 5), 4, 0.92], [88, m(G, 5), 4, 0.94], [92, m(B, 5), 4, 0.90],
      // Bar 6-7 (G#dim7 -> Bdim7 -> C#7sus4 -> C#7 crystalline cascade)
      [96, m(D, 6), 2, 0.96], [98, m(B, 5), 2, 0.92], [100, m(Gs, 5), 2, 0.92], [102, m(F, 5), 2, 0.90],
      [104, m(Gs, 5), 2, 0.94], [106, m(B, 5), 2, 0.96], [108, m(D, 6), 2, 0.98], [110, m(F, 6), 2, 0.98],
      [112, m(Fs, 6), 4, 1.0], [116, m(F, 6), 4, 0.96], [120, m(Cs, 6), 4, 0.94], [124, m(Gs, 5), 2, 0.90], [126, m(F, 5), 2, 0.92],
    ]),
  ],
  drums: buildDrums(0.72, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.84 });
    if (i === 0 || i === 6 || i === 8 || i === 10 || i === 14) {
      out.push({ hit: 'K', vel: i % 8 === 0 ? 0.92 : 0.76 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.88 });
    if (i % 2 === 0 || i === 15) {
      out.push({ hit: i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.56 : 0.34 });
    }
    if (bar >= 4 && i === 0) out.push({ hit: 'A', vel: 0.44 });
    if ((bar === 3 || bar === 7) && i >= 12) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.86 });
    }
    return out;
  }),
};

// ============================================================================
// 12. BOSS_FROST_P2 — 166 BPM, G# Harmonic Minor -> A Harmonic Minor Key-Lift Turnaround
//     ("Absolute Zero Requiem — Phase 2")
// ============================================================================
const FR2_CHORDS = [
  // A section: G# Harmonic Minor (+2 semitone escalation of Phase 1)
  [m(Gs, 3), m(Ds, 4), m(Gs, 4), m(B, 4)],
  [m(Gs, 3), m(Ds, 4), m(B, 4), m(Ds, 5)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(E, 3), m(B, 3), m(Ds, 4), m(Gs, 4)],
  [m(A, 3), m(E, 4), m(A, 4), m(Cs, 5)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(E, 4)],
  [m(Ds, 3), m(As, 3), m(Cs, 4), m(G, 4)],
  [m(Ds, 3), m(As, 3), m(E, 4), m(G, 4)],
  // B section: Dramatic +1 semitone key-lift to A Harmonic Minor -> D#7b9 turnaround back to G#m!
  [m(A, 3), m(E, 4), m(A, 4), m(C, 5)],
  [m(A, 3), m(C, 4), m(E, 4), m(A, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(Bb, 3), m(D, 4), m(F, 4), m(Bb, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(Gs, 4)],
  [m(Fs, 3), m(A, 3), m(C, 4), m(Ds, 4)],
  [m(Ds, 3), m(As, 3), m(E, 4), m(G, 4)],
];
const FR2_ROOTS = [
  m(Gs, 1), m(Gs, 1), m(E, 1), m(E, 1), m(A, 1), m(Cs, 2), m(Ds, 2), m(Ds, 2),
  m(A, 1), m(A, 1), m(F, 1), m(D, 2), m(Bb, 1), m(E, 1), m(Fs, 1), m(Ds, 2),
];

const TRACK_FROST_P2: OstTrack = {
  id: 'boss_frost_p2',
  bpm: 166,
  steps: STEPS,
  energy: 0.98,
  reverb: 0.50,
  lanes: [
    // Blistering twin-octave baroque harpsichord — left lower octave
    arpLane(
      'harpsichord',
      0.54,
      -0.38,
      FR2_CHORDS,
      [0, 2, 3, 1, 2, 4, 3, 1],
      [0, 3, 2, 4, 3, 5, 4, 2],
      1,
      0.90,
      0,
    ),
    // Blistering twin-octave baroque harpsichord — right upper octave counterpoint
    arpLane(
      'harpsichord',
      0.48,
      0.38,
      FR2_CHORDS,
      [3, 1, 4, 2, 5, 3, 4, 2],
      [4, 2, 5, 3, 6, 4, 5, 3],
      1,
      0.86,
      1,
    ),
    // Seismic sub-bass drops & ferocious prog-metal bass riffs
    bassLane(
      'metalBass',
      0.86,
      0.0,
      FR2_ROOTS,
      [[0, 1, 0.98], [0, 1, 0.84], [0, 1, 0.88], [7, 1, 0.92], [12, 1, 0.96], [0, 1, 0.84], [7, 1, 0.90], [10, 1, 0.92]],
      [[0, 2, 1.0], null, [0, 1, 0.88], [12, 1, 0.96], [0, 1, 0.98], [7, 1, 0.92], [12, 1, 0.98], [15, 1, 0.96]],
    ),
    // Massive frozen cathedral choir chords
    chordLane('bellChoir', 0.62, 0.28, FR2_CHORDS, [
      [0, 8, 0.96],
      [8, 8, 0.86],
    ]),
    // Soaring crystal-lead counterpoint & Absolute Zero climax shred
    melodyLane('lead', 0.76, 0.06, [
      // Bar 0-1 (G#m -> E)
      [0, m(Ds, 5), 2, 0.96], [2, m(Gs, 5), 2, 0.98], [4, m(B, 5), 4, 1.0], [8, m(As, 5), 2, 0.94], [10, m(Gs, 5), 2, 0.94], [12, m(G, 5), 4, 0.96],
      [16, m(Gs, 5), 4, 0.98], [20, m(B, 5), 2, 0.94], [22, m(Ds, 6), 2, 0.98], [24, m(E, 6), 4, 1.0], [28, m(Ds, 6), 2, 0.96], [30, m(B, 5), 2, 0.94],
      // Bar 2-3 (A Phrygian -> C#m -> D#7b9)
      [32, m(Cs, 6), 4, 0.98], [36, m(A, 5), 2, 0.94], [38, m(E, 5), 2, 0.92], [40, m(Gs, 5), 4, 0.96], [44, m(E, 5), 4, 0.92],
      [48, m(G, 5), 2, 0.94], [50, m(As, 5), 2, 0.96], [52, m(Cs, 6), 2, 0.98], [54, m(E, 6), 2, 1.0], [56, m(G, 6), 4, 1.0], [60, m(Ds, 6), 2, 0.96], [62, m(E, 6), 2, 0.98],
      // Bar 4-5 (KEY LIFT to A Harmonic Minor! Am -> F -> Dm)
      [64, m(E, 5), 2, 0.98], [66, m(A, 5), 2, 1.0], [68, m(C, 6), 4, 1.0], [72, m(E, 6), 4, 1.0], [76, m(D, 6), 2, 0.96], [78, m(C, 6), 2, 0.96],
      [80, m(F, 6), 4, 1.0], [84, m(E, 6), 2, 0.98], [86, m(C, 6), 2, 0.96], [88, m(D, 6), 4, 1.0], [92, m(C, 6), 2, 0.96], [94, m(A, 5), 2, 0.96],
      // Bar 6-7 (Bb Phrygian -> E7 -> F#dim7 -> D#7b9 dramatic turnaround back to G#m!)
      [96, m(D, 6), 2, 0.98], [98, m(F, 6), 2, 1.0], [100, m(Bb, 6), 4, 1.0], [104, m(Gs, 6), 2, 1.0], [106, m(E, 6), 2, 0.98], [108, m(D, 6), 2, 0.96], [110, m(B, 5), 2, 0.96],
      [112, m(C, 6), 2, 0.98], [114, m(Ds, 6), 2, 1.0], [116, m(Fs, 6), 2, 1.0], [118, m(A, 6), 2, 1.0],
      [120, m(G, 6), 2, 1.0], [122, m(E, 6), 2, 0.98], [124, m(Ds, 6), 2, 1.0], [126, m(G, 6), 2, 1.0],
    ]),
    // Soaring high crystalline bell counterpoint harmonizing the climax & key lift
    melodyLane('bell', 0.46, -0.24, [
      [0, m(Gs, 6), 6, 0.88], [8, m(Ds, 6), 6, 0.82], [16, m(E, 6), 6, 0.86], [24, m(B, 6), 6, 0.90],
      [32, m(A, 6), 6, 0.88], [40, m(Cs, 6), 6, 0.84], [48, m(Ds, 6), 6, 0.88], [56, m(G, 6), 6, 0.92],
      [64, m(A, 6), 6, 0.94], [72, m(C, 7), 6, 0.96], [80, m(F, 6), 6, 0.90], [88, m(D, 6), 6, 0.88],
      [96, m(Bb, 6), 6, 0.94], [104, m(E, 6), 6, 0.90], [112, m(Fs, 6), 6, 0.92], [120, m(Ds, 6), 8, 0.96],
    ]),
  ],
  drums: buildDrums(0.90, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.96 });
    // Ferocious double-kick + seismic downbeat impact
    if (bar >= 4 || i % 2 === 0 || i === 1 || i === 3 || i === 9 || i === 15) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 1.0 : 0.84 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.98 });
    // Metallic glacial anvil percussion on strong beats & B-section syncopation
    if (i === 0 || i === 8 || (bar >= 4 && (i === 6 || i === 14))) {
      out.push({ hit: 'A', vel: i === 0 ? 0.76 : 0.62 });
    }
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.62 });
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.98 });
    }
    return out;
  }),
};

// ============================================================================
// 13. BOSS_VOID_P1 — 156 BPM, C# Harmonic Minor (Void-Rift Sovereign — Phase 1)
//     Odd-meter syncopated gothic organ, baroque choir arps, driving bass & heroic counter-melody
// ============================================================================
const VD1_CHORDS = [
  // A section: C#m -> A -> D (Phrygian bII) -> G#7b9
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(E, 4)],
  [m(Cs, 3), m(Gs, 3), m(E, 4), m(Gs, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(Cs, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(Gs, 2), m(Ds, 3), m(Fs, 3), m(C, 4)],
  [m(Gs, 2), m(Ds, 3), m(A, 3), m(C, 4)],
  // B section: C#m/E -> F#m7 -> B#dim7 -> G#7b9
  [m(E, 3), m(Gs, 3), m(Cs, 4), m(E, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(E, 4)],
  [m(Fs, 3), m(Cs, 4), m(E, 4), m(A, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(C, 3), m(Ds, 3), m(Fs, 3), m(A, 3)],
  [m(Ds, 3), m(Fs, 3), m(A, 3), m(C, 4)],
  [m(Gs, 2), m(Ds, 3), m(Gs, 3), m(Cs, 4)],
  [m(Gs, 2), m(Ds, 3), m(Gs, 3), m(C, 4)],
];
const VD1_ROOTS = [
  m(Cs, 2), m(Cs, 2), m(A, 1), m(A, 1), m(D, 2), m(Fs, 1), m(Gs, 1), m(Gs, 1),
  m(E, 2), m(Cs, 2), m(Fs, 1), m(D, 2), m(C, 2), m(Ds, 2), m(Gs, 1), m(Gs, 1),
];

const TRACK_VOID_P1: OstTrack = {
  id: 'boss_void_p1',
  bpm: 156,
  steps: STEPS,
  energy: 0.84,
  reverb: 0.50,
  lanes: [
    // Odd-meter (3+3+3+3+4) gothic cathedral pipe-organ chords
    chordLane('bellChoir', 0.62, -0.24, VD1_CHORDS, [
      [0, 3, 0.88],
      [3, 3, 0.78],
      [6, 3, 0.84],
      [9, 3, 0.76],
      [12, 4, 0.86],
    ]),
    // Syncopated gothic choir-harpsichord arpeggios
    arpLane(
      'harpsichord',
      0.54,
      -0.36,
      VD1_CHORDS,
      [0, 3, 2, 0, 4, 3, 1, 5],
      [0, 2, 4, 1, 5, 3, 6, 4],
      1,
      0.86,
      1,
    ),
    // Driving odd-meter prog-metal bassline (3+3+3+3+4 feel)
    bassLane(
      'metalBass',
      0.80,
      0.0,
      VD1_ROOTS,
      [[0, 2, 0.94], null, [0, 1, 0.82], [7, 2, 0.88], null, [0, 1, 0.80], [12, 2, 0.92], null],
      [[0, 1, 0.96], [0, 1, 0.80], [7, 1, 0.88], [0, 2, 0.92], null, [10, 1, 0.84], [12, 1, 0.94], [7, 1, 0.86]],
    ),
    // Imperious Void-Rift Sovereign lead melody in C# harmonic minor
    melodyLane('lead', 0.70, 0.10, [
      // Bar 0-1 (C#m -> A)
      [0, m(Cs, 5), 3, 0.94], [3, m(E, 5), 3, 0.94], [6, m(Gs, 5), 3, 0.98], [9, m(Fs, 5), 3, 0.90], [12, m(E, 5), 2, 0.88], [14, m(Ds, 5), 2, 0.88],
      [16, m(E, 5), 3, 0.92], [19, m(A, 5), 3, 0.96], [22, m(Gs, 5), 3, 0.94], [25, m(Fs, 5), 3, 0.90], [28, m(E, 5), 4, 0.88],
      // Bar 2-3 (D Phrygian -> F#m -> G#7b9)
      [32, m(Fs, 5), 3, 0.94], [35, m(D, 5), 3, 0.90], [38, m(A, 5), 4, 0.96], [42, m(Gs, 5), 2, 0.88], [44, m(Fs, 5), 4, 0.90],
      [48, m(C, 5), 3, 0.94], [51, m(Ds, 5), 3, 0.94], [54, m(Fs, 5), 3, 0.96], [57, m(A, 5), 3, 0.98], [60, m(Gs, 5), 4, 0.96],
      // Bar 4-5 (C#m/E -> F#m7 -> D)
      [64, m(Gs, 5), 3, 0.96], [67, m(B, 5), 3, 0.96], [70, m(Cs, 6), 4, 1.0], [74, m(B, 5), 2, 0.90], [76, m(Gs, 5), 4, 0.92],
      [80, m(A, 5), 3, 0.96], [83, m(Cs, 6), 3, 0.98], [86, m(D, 6), 4, 1.0], [90, m(Cs, 6), 2, 0.92], [92, m(A, 5), 4, 0.92],
      // Bar 6-7 (B#dim7 -> G#7b9 ascending rift flourish)
      [96, m(A, 5), 3, 0.96], [99, m(Fs, 5), 3, 0.92], [102, m(Ds, 5), 3, 0.94], [105, m(C, 5), 3, 0.90], [108, m(Ds, 5), 4, 0.92],
      [112, m(Gs, 5), 2, 0.96], [114, m(A, 5), 2, 0.94], [116, m(C, 6), 2, 0.98], [118, m(Cs, 6), 2, 0.98],
      [120, m(Ds, 6), 4, 1.0], [124, m(C, 6), 2, 0.94], [126, m(Gs, 5), 2, 0.92],
    ]),
    // Heroic soaring counter-melody weaving through gaps
    melodyLane('fluteLead', 0.44, 0.30, [
      [6, m(B, 5), 4, 0.78], [12, m(Gs, 5), 4, 0.74], [22, m(Cs, 6), 4, 0.82], [28, m(A, 5), 4, 0.76],
      [38, m(D, 6), 4, 0.84], [44, m(Cs, 6), 4, 0.78], [54, m(C, 6), 4, 0.84], [60, m(Ds, 6), 4, 0.82],
      [70, m(E, 6), 6, 0.88], [76, m(Cs, 6), 4, 0.80], [86, m(Fs, 6), 6, 0.90], [92, m(D, 6), 4, 0.82],
      [102, m(C, 6), 6, 0.86], [112, m(Ds, 6), 4, 0.86], [120, m(Gs, 6), 6, 0.92], [126, m(Fs, 6), 2, 0.82],
    ]),
  ],
  drums: buildDrums(0.78, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.88 });
    // Odd-meter 3+3+3+3+4 kick syncopation
    if (i === 0 || i === 3 || i === 6 || i === 9 || i === 12 || i === 14) {
      out.push({ hit: 'K', vel: i === 0 || i === 6 ? 0.94 : 0.78 });
    }
    if (i === 4 || (bar % 2 === 1 && i === 10) || i === 12) out.push({ hit: 'S', vel: 0.90 });
    if (i % 2 === 0 || i === 3 || i === 9) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: i % 3 === 0 ? 0.56 : 0.34 });
    if (i === 0 && (bar === 2 || bar === 6)) out.push({ hit: 'A', vel: 0.58 });
    if ((bar === 3 || bar === 7) && i >= 12) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.90 });
    return out;
  }),
};

// ============================================================================
// 14. BOSS_VOID_P2 — 172 BPM, E Harmonic Minor -> F Harmonic Minor Climax
//     (Void-Rift Sovereign — Phase 2: "Event Horizon Requiem")
// ============================================================================
const VD2_CHORDS = [
  // A section: E Harmonic Minor (+3 semitone escalation over Phase 1)
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(E, 3), m(B, 3), m(G, 4), m(B, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(C, 3), m(G, 3), m(D, 4), m(E, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(Ds, 4)],
  [m(B, 2), m(Fs, 3), m(C, 4), m(Ds, 4)],
  // B section: Dramatic +1 semitone lift into F Harmonic Minor -> B7b9 rift collapse back to Em
  [m(F, 3), m(C, 4), m(F, 4), m(Ab, 4)],
  [m(F, 3), m(Ab, 3), m(C, 4), m(F, 4)],
  [m(Db, 3), m(Ab, 3), m(Db, 4), m(F, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(Db, 4)],
  [m(G, 3), m(Bb, 3), m(Db, 4), m(E, 4)],
  [m(C, 3), m(G, 3), m(Bb, 3), m(E, 4)],
  [m(Ds, 3), m(Fs, 3), m(A, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(C, 4), m(Ds, 4)],
];
const VD2_ROOTS = [
  m(E, 2), m(E, 2), m(C, 2), m(C, 2), m(F, 1), m(A, 1), m(B, 1), m(B, 1),
  m(F, 1), m(F, 1), m(Db, 2), m(Bb, 1), m(G, 1), m(C, 2), m(Ds, 2), m(B, 1),
];
// Dark choir-pad ostinato voicings for Nightlord / Rift endgame intensity
// (hollow gothic fifths + Phrygian b2 / tritone suspensions; zero mud in sub-bass)
const VD2_DARK_CHOIR_OSTINATO = [
  // A section: E Harmonic Minor shadows
  [m(E, 3), m(B, 3), m(F, 4)],
  [m(E, 3), m(B, 3), m(G, 4)],
  [m(C, 3), m(G, 3), m(B, 3)],
  [m(C, 3), m(G, 3), m(E, 4)],
  [m(F, 3), m(B, 3), m(E, 4)],
  [m(A, 2), m(E, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(Ds, 4)],
  // B section: F Harmonic Minor +1 semitone Nightreign ascent
  [m(F, 3), m(C, 4), m(Ab, 4)],
  [m(F, 3), m(B, 3), m(Ab, 4)],
  [m(Db, 3), m(Ab, 3), m(F, 4)],
  [m(Bb, 2), m(F, 3), m(Db, 4)],
  [m(G, 3), m(Db, 4), m(E, 4)],
  [m(C, 3), m(G, 3), m(E, 4)],
  [m(Ds, 3), m(A, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(Ds, 4)],
];

const TRACK_VOID_P2: OstTrack = {
  id: 'boss_void_p2',
  bpm: 172,
  steps: STEPS,
  energy: 0.99,
  reverb: 0.48,
  lanes: [
    // Massive syncopated gothic organ + choir chords (trimmed for headroom with dark pad + bells)
    chordLane('bellChoir', 0.52, -0.28, VD2_CHORDS, [
      [0, 3, 0.96],
      [3, 3, 0.86],
      [6, 4, 0.92],
      [10, 6, 0.90],
    ]),
    // Brooding dark choir-pad ostinato anchoring Nightlord / Rift abyssal dread
    chordLane('pad', 0.32, -0.18, VD2_DARK_CHOIR_OSTINATO, [
      [0, 6, 0.78],
      [6, 4, 0.66],
      [10, 6, 0.74],
    ]),
    // Eerie Nightlord cathedral-bell ostinato (haunting baroque tolling + tritone/b2 suspensions)
    melodyLane('bell', 0.36, 0.32, [
      // Bar 0-1 (Em -> C: solemn E5 -> F5 Phrygian sigh -> B5 -> C6)
      [0, m(E, 5), 6, 0.86], [6, m(F, 5), 4, 0.78], [12, m(B, 5), 4, 0.82],
      [16, m(C, 6), 6, 0.88], [22, m(B, 5), 4, 0.78], [28, m(G, 5), 4, 0.80],
      // Bar 2-3 (F Phrygian -> Am -> B7b9 eerie tritone toll)
      [32, m(F, 5), 6, 0.88], [38, m(B, 5), 4, 0.84], [44, m(A, 5), 4, 0.80],
      [48, m(Ds, 5), 6, 0.90], [54, m(C, 6), 4, 0.86], [60, m(B, 5), 4, 0.88],
      // Bar 4-5 (KEY LIFT: F Harmonic Minor Nightlord cathedral toll!)
      [64, m(F, 5), 6, 0.92], [70, m(Ab, 5), 4, 0.84], [76, m(C, 6), 4, 0.88],
      [80, m(Db, 6), 6, 0.94], [86, m(C, 6), 4, 0.86], [92, m(Bb, 5), 4, 0.84],
      // Bar 6-7 (Gdim7 -> C7 -> D#dim7 -> B7b9 apocalyptic funeral bell cascade)
      [96, m(G, 5), 4, 0.90], [100, m(Db, 6), 4, 0.92], [104, m(E, 6), 4, 0.94], [108, m(C, 6), 4, 0.88],
      [112, m(Fs, 6), 4, 0.94], [116, m(C, 6), 4, 0.90], [120, m(Ds, 6), 4, 0.96], [124, m(B, 5), 4, 0.94],
    ]),
    // Furious 16th-note baroque harpsichord choir arps (left)
    arpLane(
      'harpsichord',
      0.45,
      -0.38,
      VD2_CHORDS,
      [0, 3, 2, 4, 1, 5, 3, 4],
      [0, 2, 4, 5, 3, 6, 4, 7],
      1,
      0.92,
      1,
    ),
    // Shimmering upper harp-choir counter-arp (right)
    arpLane(
      'harp',
      0.32,
      0.36,
      VD2_CHORDS,
      [3, null, 4, 2, 5, null, 3, 6],
      [4, 2, 5, null, 6, 3, 7, 4],
      1,
      0.84,
      1,
    ),
    // Relentless distorted prog-metal bassline
    bassLane(
      'metalBass',
      0.76,
      0.0,
      VD2_ROOTS,
      [[0, 1, 0.98], [0, 1, 0.84], [7, 1, 0.90], [0, 1, 0.96], [0, 1, 0.84], [12, 1, 0.94], [0, 1, 0.96], [10, 1, 0.90]],
      [[0, 1, 1.0], [0, 1, 0.86], [12, 1, 0.96], [0, 1, 0.98], [7, 1, 0.92], [12, 1, 0.98], [0, 1, 0.96], [15, 1, 0.96]],
    ),
    // Blazing Void-Rift Phase 2 lead melody
    melodyLane('lead', 0.66, 0.06, [
      // Bar 0-1 (Em -> C)
      [0, m(E, 5), 3, 0.98], [3, m(G, 5), 3, 0.98], [6, m(B, 5), 3, 1.0], [9, m(A, 5), 3, 0.94], [12, m(G, 5), 2, 0.94], [14, m(Fs, 5), 2, 0.94],
      [16, m(G, 5), 3, 0.98], [19, m(C, 6), 3, 1.0], [22, m(B, 5), 3, 0.96], [25, m(A, 5), 3, 0.94], [28, m(G, 5), 4, 0.94],
      // Bar 2-3 (F Phrygian -> Am -> B7b9)
      [32, m(A, 5), 3, 0.98], [35, m(F, 5), 3, 0.94], [38, m(C, 6), 4, 1.0], [42, m(B, 5), 2, 0.94], [44, m(A, 5), 4, 0.94],
      [48, m(Ds, 5), 2, 0.96], [50, m(Fs, 5), 2, 0.96], [52, m(A, 5), 2, 0.98], [54, m(C, 6), 2, 1.0], [56, m(Ds, 6), 4, 1.0], [60, m(C, 6), 2, 0.96], [62, m(B, 5), 2, 0.96],
      // Bar 4-5 (KEY LIFT: F Harmonic Minor! Fm -> Db -> Bbm)
      [64, m(F, 5), 3, 1.0], [67, m(Ab, 5), 3, 1.0], [70, m(C, 6), 4, 1.0], [74, m(Db, 6), 2, 0.98], [76, m(C, 6), 4, 0.98],
      [80, m(Db, 6), 3, 1.0], [83, m(F, 6), 3, 1.0], [86, m(Eb, 6), 4, 1.0], [90, m(Db, 6), 2, 0.96], [92, m(Bb, 5), 4, 0.96],
      // Bar 6-7 (Gdim7 -> C7 -> D#dim7 -> B7b9 hyper-shred climax!)
      [96, m(Db, 6), 2, 0.98], [98, m(Bb, 5), 2, 0.96], [100, m(G, 5), 2, 0.96], [102, m(E, 5), 2, 0.96],
      [104, m(G, 5), 2, 0.98], [106, m(Bb, 5), 2, 1.0], [108, m(Db, 6), 2, 1.0], [110, m(E, 6), 2, 1.0],
      [112, m(Fs, 6), 2, 1.0], [114, m(Ds, 6), 2, 0.98], [116, m(C, 6), 2, 0.98], [118, m(A, 5), 2, 0.96],
      [120, m(B, 5), 2, 1.0], [122, m(Ds, 6), 2, 1.0], [124, m(Fs, 6), 2, 1.0], [126, m(B, 6), 2, 1.0],
    ]),
    // Heroic counter-melody soaring above the Event Horizon climax
    melodyLane('fluteLead', 0.35, 0.28, [
      [0, m(B, 5), 6, 0.84], [6, m(E, 6), 6, 0.88], [16, m(E, 6), 6, 0.88], [24, m(G, 6), 6, 0.90],
      [32, m(F, 6), 6, 0.88], [40, m(E, 6), 6, 0.86], [48, m(Fs, 6), 6, 0.90], [56, m(B, 6), 6, 0.94],
      [64, m(C, 6), 6, 0.92], [70, m(F, 6), 6, 0.96], [80, m(Ab, 6), 6, 0.96], [88, m(F, 6), 6, 0.92],
      [96, m(G, 6), 6, 0.94], [104, m(E, 6), 6, 0.94], [112, m(A, 6), 6, 0.96], [120, m(Ds, 6), 8, 0.98],
    ]),
  ],
  drums: buildDrums(0.86, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.96 });
    // Ferocious odd-meter double-kick barrage
    if (bar >= 4 || i % 2 === 0 || i === 1 || i === 3 || i === 9 || i === 15) {
      out.push({ hit: 'K', vel: i === 0 || i === 3 || i === 6 || i === 12 ? 1.0 : 0.84 });
    }
    if (i === 4 || i === 10 || i === 12) out.push({ hit: 'S', vel: i === 10 ? 0.82 : 0.98 });
    if (i === 0 || (bar >= 4 && i === 6)) out.push({ hit: 'A', vel: 0.72 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.62 });
    if ((bar === 3 || bar === 7) && i >= 10) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.98 });
    return out;
  }),
};

// ============================================================================
// 15. BOSS_HARRIER — 168 BPM, E Phrygian Dominant (Vāyuha — Gale-Dune Harrier)
//     Frantic desert Phrygian strings, rapid percussion & swirling wind sweeps
// ============================================================================
const HAR_CHORDS = [
  // A section: E Phrygian Dominant vamp (E -> F -> G#dim -> E)
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(E, 3), m(B, 3), m(F, 4), m(Gs, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(F, 3), m(C, 4), m(E, 4), m(A, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(F, 3), m(Gs, 3), m(B, 3), m(D, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(Gs, 4)],
  // B section: Swirling sandstorm ascent (Am -> F -> Dm -> G#dim7 -> E)
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(A, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(F, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(Gs, 3), m(B, 3), m(D, 4), m(F, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
];
const HAR_ROOTS = [
  m(E, 2), m(E, 2), m(F, 2), m(F, 2), m(D, 2), m(F, 2), m(E, 2), m(E, 2),
  m(A, 1), m(A, 1), m(F, 2), m(D, 2), m(C, 2), m(F, 2), m(Gs, 1), m(E, 2),
];

const TRACK_HARRIER: OstTrack = {
  id: 'boss_harrier',
  bpm: 168,
  steps: STEPS,
  energy: 0.90,
  reverb: 0.36,
  lanes: [
    // Frantic desert Phrygian string/oud tremolos
    arpLane(
      'harpsichord',
      0.58,
      -0.36,
      HAR_CHORDS,
      [0, 1, 3, 2, 0, 3, 4, 2],
      [0, 2, 3, 5, 1, 4, 6, 3],
      1,
      0.90,
      1,
    ),
    // Galloping desert bass ostinato
    bassLane(
      'metalBass',
      0.78,
      0.0,
      HAR_ROOTS,
      [[0, 1, 0.94], null, [0, 1, 0.82], [1, 1, 0.88], [0, 1, 0.92], null, [7, 1, 0.86], [12, 1, 0.90]],
      [[0, 1, 0.96], [0, 1, 0.84], [1, 1, 0.90], [0, 1, 0.84], [7, 1, 0.92], [0, 1, 0.84], [10, 1, 0.88], [12, 1, 0.94]],
    ),
    // Swirling desert wind-sweep pad swells
    chordLane('pad', 0.42, 0.28, HAR_CHORDS, [
      [0, 10, 0.72],
      [10, 6, 0.60],
    ]),
    // Frantic Phrygian Dominant bowed-string lead (augmented 2nd F <-> G# runs!)
    melodyLane('lead', 0.74, 0.10, [
      // Bar 0-1 (E -> F)
      [0, m(E, 5), 2, 0.94], [2, m(F, 5), 2, 0.92], [4, m(Gs, 5), 2, 0.98], [6, m(B, 5), 2, 0.98],
      [8, m(C, 6), 2, 1.0], [10, m(B, 5), 2, 0.92], [12, m(Gs, 5), 2, 0.94], [14, m(F, 5), 2, 0.90],
      [16, m(A, 5), 4, 0.98], [20, m(G, 5), 2, 0.90], [22, m(F, 5), 2, 0.92], [24, m(E, 5), 4, 0.94], [28, m(F, 5), 2, 0.90], [30, m(Gs, 5), 2, 0.96],
      // Bar 2-3 (Dm -> G#dim -> E)
      [32, m(A, 5), 2, 0.96], [34, m(F, 5), 2, 0.92], [36, m(D, 5), 2, 0.90], [38, m(F, 5), 2, 0.94],
      [40, m(Gs, 5), 2, 0.96], [42, m(B, 5), 2, 0.98], [44, m(D, 6), 4, 1.0],
      [48, m(B, 5), 2, 0.96], [50, m(Gs, 5), 2, 0.94], [52, m(F, 5), 2, 0.92], [54, m(Gs, 5), 2, 0.96], [56, m(E, 5), 6, 0.98], [62, m(B, 5), 2, 0.94],
      // Bar 4-5 (Am -> F -> Dm sandstorm fury)
      [64, m(C, 6), 2, 0.98], [66, m(B, 5), 2, 0.94], [68, m(A, 5), 2, 0.96], [70, m(C, 6), 2, 0.98],
      [72, m(E, 6), 4, 1.0], [76, m(D, 6), 2, 0.96], [78, m(C, 6), 2, 0.94],
      [80, m(F, 6), 4, 1.0], [84, m(E, 6), 2, 0.96], [86, m(D, 6), 2, 0.96], [88, m(C, 6), 2, 0.96], [90, m(B, 5), 2, 0.94], [92, m(A, 5), 4, 0.94],
      // Bar 6-7 (C -> F -> G#dim7 -> E Phrygian whirlwind run)
      [96, m(G, 5), 2, 0.94], [98, m(C, 6), 2, 0.98], [100, m(E, 6), 4, 1.0], [104, m(F, 6), 4, 1.0], [108, m(C, 6), 4, 0.96],
      [112, m(D, 6), 2, 0.98], [114, m(B, 5), 2, 0.96], [116, m(Gs, 5), 2, 0.96], [118, m(F, 5), 2, 0.94],
      [120, m(E, 5), 2, 0.96], [122, m(F, 5), 2, 0.96], [124, m(Gs, 5), 2, 0.98], [126, m(B, 5), 2, 1.0],
    ]),
    // Wind-sweep desert flute gusts answering the strings
    melodyLane('fluteLead', 0.48, -0.22, [
      [8, m(E, 6), 6, 0.82], [20, m(C, 6), 4, 0.78], [26, m(B, 5), 6, 0.80],
      [40, m(F, 6), 4, 0.84], [44, m(E, 6), 4, 0.82], [56, m(Gs, 6), 6, 0.86],
      [72, m(A, 6), 6, 0.88], [84, m(F, 6), 6, 0.86], [100, m(G, 6), 6, 0.88], [116, m(E, 6), 8, 0.90],
    ]),
  ],
  drums: buildDrums(0.66, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.88 });
    // Frantic desert gallop percussion (darabuka-style rapid syncopation)
    if (i === 0 || i === 2 || i === 3 || i === 6 || i === 8 || i === 11 || i === 14) {
      out.push({ hit: 'K', vel: i % 8 === 0 ? 0.96 : 0.78 });
    }
    if (i === 4 || i === 7 || i === 12 || i === 15) {
      out.push({ hit: 'S', vel: i === 4 || i === 12 ? 0.92 : 0.68 });
    }
    // Relentless 16th-note sand-shaker hi-hats
    out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.56 : i % 2 === 0 ? 0.36 : 0.24 });
    if (bar >= 4 && (i === 0 || i === 10)) out.push({ hit: 'A', vel: 0.48 });
    if ((bar === 3 || bar === 7) && i >= 10) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.92 });
    return out;
  }),
};

// ============================================================================
// 16. BOSS_SERAPH — 150 BPM, D Major / D Minor Modal Mixture (Marīci — Radiant Seraph)
//     Soaring cathedral pipe-organ, shimmering bells & radiant major/minor shifts
// ============================================================================
const SER_CHORDS = [
  // A section: Radiant D Major -> F#m -> Bm -> Gmaj7 -> dramatic Bb/C modal shift!
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(D, 3), m(A, 3), m(E, 4), m(Fs, 4)],
  [m(Fs, 3), m(Cs, 4), m(Fs, 4), m(A, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(G, 3), m(D, 4), m(Fs, 4), m(B, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)], // Radiant -> tragic modal mixture!
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
  // B section: D Minor storm -> Bbmaj7 -> Gm7 -> A7 -> glorious D Major Picardy lift!
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(Bb, 2), m(F, 3), m(A, 3), m(D, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
  [m(G, 3), m(D, 4), m(G, 4), m(B, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(Cs, 4)],
];
const SER_ROOTS = [
  m(D, 2), m(D, 2), m(Fs, 1), m(B, 1), m(G, 1), m(Bb, 1), m(C, 2), m(A, 1),
  m(D, 2), m(C, 2), m(Bb, 1), m(G, 1), m(E, 2), m(A, 1), m(G, 1), m(A, 1),
];

const TRACK_SERAPH: OstTrack = {
  id: 'boss_seraph',
  bpm: 150,
  steps: STEPS,
  energy: 0.88,
  reverb: 0.60,
  lanes: [
    // Soaring cathedral pipe-organ voicings
    chordLane('bellChoir', 0.68, -0.24, SER_CHORDS, [
      [0, 8, 0.92],
      [8, 8, 0.84],
    ]),
    // Shimmering cathedral bells cascading over major/minor shifts
    arpLane(
      'bell',
      0.46,
      0.34,
      SER_CHORDS,
      [0, null, 2, 3, 4, null, 5, 3],
      [0, 2, 3, 5, 4, 6, 5, 3],
      2,
      0.74,
      1,
    ),
    // Celestial winged harp arpeggios
    arpLane(
      'harp',
      0.46,
      -0.34,
      SER_CHORDS,
      [0, 1, 2, 3, 4, 3, 2, 1],
      [0, 2, 3, 4, 5, 4, 3, 2],
      2,
      0.76,
      1,
    ),
    // Noble orchestral/prog-metal bassline
    bassLane(
      'metalBass',
      0.74,
      0.0,
      SER_ROOTS,
      [[0, 2, 0.92], null, [0, 1, 0.78], [7, 1, 0.84], [12, 2, 0.90], null, [7, 2, 0.84], null],
      [[0, 1, 0.94], [0, 1, 0.80], [7, 1, 0.86], [12, 1, 0.90], [0, 2, 0.92], null, [12, 1, 0.92], [7, 1, 0.86]],
    ),
    // Soaring radiant Seraph anthem (major triumph <-> minor pathos)
    melodyLane('lead', 0.72, 0.06, [
      // Bar 0-1 (Radiant Dmaj -> F#m -> Bm)
      [0, m(D, 5), 4, 0.94], [4, m(Fs, 5), 2, 0.92], [6, m(A, 5), 2, 0.96], [8, m(D, 6), 6, 1.0], [14, m(Cs, 6), 2, 0.92],
      [16, m(A, 5), 4, 0.94], [20, m(Fs, 5), 4, 0.90], [24, m(B, 5), 6, 0.96], [30, m(A, 5), 2, 0.88],
      // Bar 2-3 (Gmaj7 -> dramatic Bb modal shift -> C -> A7!)
      [32, m(G, 5), 4, 0.94], [36, m(B, 5), 4, 0.96], [40, m(Bb, 5), 4, 0.98], [44, m(D, 6), 4, 1.0],
      [48, m(E, 6), 6, 1.0], [54, m(D, 6), 2, 0.94], [56, m(Cs, 6), 6, 0.98], [62, m(A, 5), 2, 0.90],
      // Bar 4-5 (Tragic D minor -> C -> Bbmaj7 -> Gm7)
      [64, m(F, 5), 4, 0.96], [68, m(A, 5), 4, 0.96], [72, m(G, 5), 4, 0.94], [76, m(E, 5), 4, 0.90],
      [80, m(A, 5), 4, 0.96], [84, m(D, 6), 4, 1.0], [88, m(Bb, 5), 4, 0.96], [92, m(G, 5), 4, 0.92],
      // Bar 6-7 (Radiant E -> A -> G -> A7 soaring halo cadence!)
      [96, m(Gs, 5), 4, 0.96], [100, m(B, 5), 4, 0.98], [104, m(Cs, 6), 4, 1.0], [108, m(E, 6), 4, 1.0],
      [112, m(D, 6), 4, 1.0], [116, m(B, 5), 4, 0.96], [120, m(Cs, 6), 4, 1.0], [124, m(E, 6), 2, 0.98], [126, m(Fs, 6), 2, 1.0],
    ]),
  ],
  drums: buildDrums(0.76, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.90 });
    if (i === 0 || i === 6 || i === 8 || i === 10 || i === 14 || (bar >= 4 && i === 2)) {
      out.push({ hit: 'K', vel: i % 8 === 0 ? 0.94 : 0.78 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.90 });
    if (i === 0 && (bar === 0 || bar === 2 || bar === 4 || bar === 6)) out.push({ hit: 'A', vel: 0.56 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.54 : 0.34 });
    if ((bar === 3 || bar === 7) && i >= 12) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.92 });
    return out;
  }),
};

// ============================================================================
// 17. BOSS_ABYSSAL — 164 BPM, B Harmonic Minor / Locrian (Kālarātri — Abyssal Night)
//     Dark dissonant strings, abyssal bass & relentless arpeggio runs
// ============================================================================
const ABY_CHORDS = [
  // A section: Bm -> C (bII) -> F (tritone!) -> F#7b9
  [m(B, 2), m(Fs, 3), m(B, 3), m(D, 4)],
  [m(B, 2), m(F, 3), m(B, 3), m(D, 4)], // Tritone sting
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(C, 3), m(Fs, 3), m(B, 3), m(E, 4)], // Dissonant cluster
  [m(F, 3), m(B, 3), m(D, 4), m(Gs, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(Fs, 2), m(Cs, 3), m(G, 3), m(As, 3)],
  [m(Fs, 2), m(Cs, 3), m(E, 3), m(As, 3)],
  // B section: Relentless abyssal descent
  [m(G, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(Fs, 2), m(Cs, 3), m(Fs, 3), m(A, 3)],
  [m(F, 2), m(C, 3), m(F, 3), m(Ab, 3)],
  [m(E, 2), m(B, 2), m(E, 3), m(G, 3)],
  [m(C, 3), m(E, 3), m(G, 3), m(B, 3)],
  [m(As, 2), m(Cs, 3), m(E, 3), m(G, 3)],
  [m(Fs, 2), m(Cs, 3), m(G, 3), m(As, 3)],
  [m(Fs, 2), m(Cs, 3), m(Fs, 3), m(As, 3)],
];
const ABY_ROOTS = [
  m(B, 1), m(B, 1), m(C, 2), m(C, 2), m(F, 1), m(E, 1), m(Fs, 1), m(Fs, 1),
  m(G, 1), m(Fs, 1), m(F, 1), m(E, 1), m(C, 2), m(As, 1), m(Fs, 1), m(Fs, 1),
];

const TRACK_ABYSSAL: OstTrack = {
  id: 'boss_abyssal',
  bpm: 164,
  steps: STEPS,
  energy: 0.92,
  reverb: 0.56,
  lanes: [
    // Crushing abyssal bassline with relentless 16th chugs & tritone leaps
    bassLane(
      'metalBass',
      0.86,
      0.0,
      ABY_ROOTS,
      [[0, 1, 0.98], [0, 1, 0.84], [1, 1, 0.90], [0, 1, 0.84], [6, 1, 0.94], [0, 1, 0.84], [7, 1, 0.90], [12, 1, 0.94]],
      [[0, 1, 1.0], [0, 1, 0.86], [0, 1, 0.88], [6, 1, 0.94], [12, 1, 0.96], [1, 1, 0.92], [6, 1, 0.94], [0, 1, 0.90]],
    ),
    // Relentless unbroken 16th-note dissonant arpeggio runs
    arpLane(
      'harpsichord',
      0.58,
      -0.36,
      ABY_CHORDS,
      [0, 1, 2, 3, 4, 3, 2, 5],
      [0, 2, 4, 3, 5, 4, 6, 7],
      1,
      0.90,
      1,
    ),
    // Dark dissonant bowed-string pad clusters
    chordLane('pad', 0.54, 0.26, ABY_CHORDS, [
      [0, 8, 0.82],
      [8, 8, 0.78],
    ]),
    // Menacing dissonant string lead melody
    melodyLane('lead', 0.72, 0.10, [
      // Bar 0-1 (Bm tritone -> C bII)
      [0, m(B, 4), 2, 0.94], [2, m(D, 5), 2, 0.92], [4, m(F, 5), 4, 0.98], [8, m(Fs, 5), 4, 0.98], [12, m(D, 5), 2, 0.90], [14, m(C, 5), 2, 0.92],
      [16, m(C, 5), 4, 0.96], [20, m(E, 5), 2, 0.94], [22, m(G, 5), 2, 0.96], [24, m(Fs, 5), 4, 0.98], [28, m(E, 5), 4, 0.92],
      // Bar 2-3 (Fdim -> Em -> F#7b9)
      [32, m(F, 5), 2, 0.96], [34, m(Gs, 5), 2, 0.96], [36, m(B, 5), 4, 1.0], [40, m(G, 5), 4, 0.94], [44, m(E, 5), 4, 0.90],
      [48, m(G, 5), 2, 0.96], [50, m(Fs, 5), 2, 0.94], [52, m(E, 5), 2, 0.92], [54, m(Cs, 5), 2, 0.92], [56, m(As, 4), 4, 0.96], [60, m(Cs, 5), 2, 0.92], [62, m(Fs, 5), 2, 0.96],
      // Bar 4-5 (Chromatic abyssal descent Gm -> F#m -> Fm -> Em)
      [64, m(Bb, 5), 4, 0.98], [68, m(G, 5), 4, 0.94], [72, m(A, 5), 4, 0.98], [76, m(Fs, 5), 4, 0.94],
      [80, m(Ab, 5), 4, 0.98], [84, m(F, 5), 4, 0.94], [88, m(G, 5), 4, 0.96], [92, m(E, 5), 4, 0.92],
      // Bar 6-7 (Cmaj7 -> A#dim7 -> F#7b9 relentless ascent)
      [96, m(G, 5), 2, 0.96], [98, m(B, 5), 2, 0.98], [100, m(E, 6), 4, 1.0], [104, m(Cs, 6), 2, 0.98], [106, m(As, 5), 2, 0.96], [108, m(G, 5), 2, 0.96], [110, m(E, 5), 2, 0.94],
      [112, m(Fs, 5), 2, 0.98], [114, m(G, 5), 2, 0.98], [116, m(As, 5), 2, 1.0], [118, m(B, 5), 2, 1.0],
      [120, m(Cs, 6), 2, 1.0], [122, m(D, 6), 2, 1.0], [124, m(F, 6), 2, 1.0], [126, m(Fs, 6), 2, 1.0],
    ]),
    // Deep funereal abyssal bell tolls
    melodyLane('bell', 0.42, -0.24, [
      [0, m(B, 4), 10, 0.82], [16, m(C, 5), 10, 0.80], [32, m(F, 5), 10, 0.84], [48, m(Fs, 5), 10, 0.86],
      [64, m(G, 5), 8, 0.84], [80, m(F, 5), 8, 0.84], [96, m(E, 5), 8, 0.86], [112, m(Fs, 5), 12, 0.90],
    ]),
  ],
  drums: buildDrums(0.86, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.92 });
    if (i % 2 === 0 || i === 1 || i === 9 || (bar >= 4 && i === 15)) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 0.98 : 0.82 });
    }
    if (i === 4 || i === 12 || (bar % 2 === 1 && i === 14)) out.push({ hit: 'S', vel: i === 14 ? 0.78 : 0.96 });
    if (i === 0 && (bar === 2 || bar === 5 || bar === 7)) out.push({ hit: 'A', vel: 0.68 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.58 });
    if ((bar === 3 || bar === 7) && i >= 10) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.96 });
    return out;
  }),
};

// ============================================================================
// 18. BOSS_ARBITER — 174 BPM, C Harmonic Minor -> Eb Heroic -> Apocalyptic Finale
//     (Sūryānt — Final Arbiter: "Twilight of the Golden Throne")
// ============================================================================
const ARB_CHORDS = [
  // A section: Apocalyptic C minor brass fanfare
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(C, 3), m(G, 3), m(D, 4), m(Eb, 4)],
  [m(Ab, 2), m(Eb, 3), m(Ab, 3), m(C, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(F, 3), m(C, 4), m(F, 4), m(Ab, 4)],
  [m(G, 2), m(D, 3), m(F, 3), m(B, 3)],
  [m(G, 2), m(D, 3), m(Ab, 3), m(B, 3)],
  // B section: Heroic Eb -> Fm -> Db Neapolitan -> G7b9 climactic final-boss surge!
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(D, 3), m(G, 3), m(B, 3), m(F, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(Ab, 2), m(Eb, 3), m(Ab, 3), m(C, 4)],
  [m(Db, 3), m(Ab, 3), m(Db, 4), m(F, 4)],
  [m(F, 3), m(Ab, 3), m(B, 3), m(D, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(C, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(B, 3)],
];
const ARB_ROOTS = [
  m(C, 2), m(C, 2), m(Ab, 1), m(Bb, 1), m(Eb, 2), m(F, 1), m(G, 1), m(G, 1),
  m(Eb, 2), m(D, 2), m(C, 2), m(Ab, 1), m(Db, 2), m(F, 1), m(G, 1), m(G, 1),
];

const TRACK_ARBITER: OstTrack = {
  id: 'boss_arbiter',
  bpm: 174,
  steps: STEPS,
  energy: 1.0,
  reverb: 0.54,
  lanes: [
    // Apocalyptic brass-organ fanfare chords
    chordLane('bellChoir', 0.72, -0.26, ARB_CHORDS, [
      [0, 6, 1.0],
      [6, 4, 0.88],
      [10, 6, 0.94],
    ]),
    // Monumental bell-tower chimes tolling throughout the final battle
    melodyLane('bell', 0.52, 0.34, [
      [0, m(C, 6), 8, 0.94], [8, m(G, 5), 6, 0.86], [16, m(Ab, 5), 8, 0.90], [24, m(Bb, 5), 8, 0.92],
      [32, m(Eb, 6), 8, 0.94], [40, m(F, 6), 8, 0.92], [48, m(G, 6), 8, 0.96], [56, m(B, 5), 8, 0.92],
      [64, m(G, 6), 8, 0.96], [72, m(F, 6), 8, 0.92], [80, m(Eb, 6), 8, 0.94], [88, m(C, 6), 8, 0.90],
      [96, m(Db, 6), 8, 0.96], [104, m(D, 6), 8, 0.94], [112, m(C, 6), 6, 0.96], [120, m(G, 6), 8, 1.0],
    ]),
    // Blistering neoclassical harpsichord torrent
    arpLane(
      'harpsichord',
      0.54,
      -0.38,
      ARB_CHORDS,
      [0, 2, 3, 4, 5, 3, 4, 6],
      [0, 3, 4, 5, 6, 4, 7, 5],
      1,
      0.92,
      1,
    ),
    // Colossal final-boss prog-metal bassline
    bassLane(
      'metalBass',
      0.86,
      0.0,
      ARB_ROOTS,
      [[0, 1, 1.0], [0, 1, 0.86], [7, 1, 0.92], [0, 1, 0.86], [12, 1, 0.98], [0, 1, 0.86], [10, 1, 0.92], [12, 1, 0.96]],
      [[0, 1, 1.0], [0, 1, 0.88], [12, 1, 0.98], [0, 1, 0.88], [7, 1, 0.96], [12, 1, 0.98], [14, 1, 0.96], [15, 1, 0.98]],
    ),
    // Apocalyptic brass fanfare lead melody & final-boss climactic solo
    melodyLane('lead', 0.78, 0.04, [
      // Bar 0-1 (Heroic brass fanfare motif: C -> G -> Eb -> Ab -> Bb)
      [0, m(C, 5), 2, 0.98], [2, m(G, 5), 2, 0.98], [4, m(C, 6), 4, 1.0], [8, m(B, 5), 2, 0.96], [10, m(C, 6), 2, 0.98], [12, m(Eb, 6), 4, 1.0],
      [16, m(C, 6), 4, 0.98], [20, m(Ab, 5), 4, 0.96], [24, m(Bb, 5), 4, 0.98], [28, m(D, 6), 4, 1.0],
      // Bar 2-3 (Eb -> Fm -> G7b9 soaring trumpet arc)
      [32, m(Eb, 6), 4, 1.0], [36, m(D, 6), 2, 0.96], [38, m(Eb, 6), 2, 0.98], [40, m(F, 6), 4, 1.0], [44, m(Eb, 6), 2, 0.96], [46, m(C, 6), 2, 0.94],
      [48, m(B, 5), 4, 0.98], [52, m(D, 6), 2, 0.96], [54, m(F, 6), 2, 1.0], [56, m(G, 6), 4, 1.0], [60, m(F, 6), 2, 0.98], [62, m(D, 6), 2, 0.96],
      // Bar 4-5 (Climactic B-section fanfare!)
      [64, m(G, 6), 4, 1.0], [68, m(Eb, 6), 4, 0.98], [72, m(F, 6), 4, 1.0], [76, m(D, 6), 4, 0.98],
      [80, m(Eb, 6), 4, 1.0], [84, m(C, 6), 4, 0.98], [88, m(Ab, 5), 4, 0.96], [92, m(C, 6), 4, 0.98],
      // Bar 6-7 (Db Neapolitan -> Fdim7 -> G7 final-boss scale blitz!)
      [96, m(Db, 6), 4, 1.0], [100, m(F, 6), 4, 1.0], [104, m(Ab, 6), 4, 1.0], [108, m(F, 6), 2, 0.98], [110, m(D, 6), 2, 0.98],
      [112, m(C, 6), 2, 1.0], [114, m(D, 6), 2, 1.0], [116, m(Eb, 6), 2, 1.0], [118, m(F, 6), 2, 1.0],
      [120, m(G, 6), 2, 1.0], [122, m(Ab, 6), 2, 1.0], [124, m(B, 6), 2, 1.0], [126, m(G, 6), 2, 1.0],
    ]),
    // Choir/trumpet descant harmonizing the climax
    melodyLane('fluteLead', 0.44, 0.26, [
      [4, m(G, 5), 4, 0.82], [12, m(G, 6), 4, 0.86], [24, m(F, 6), 6, 0.86], [32, m(Bb, 5), 6, 0.84],
      [48, m(D, 6), 6, 0.88], [64, m(Bb, 6), 6, 0.92], [80, m(G, 6), 6, 0.90], [96, m(Ab, 6), 6, 0.92],
      [112, m(G, 6), 6, 0.94], [120, m(D, 6), 8, 0.96],
    ]),
  ],
  drums: buildDrums(0.90, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.98 });
    // Climactic final-boss double-kick storm
    if (bar >= 4 || i % 2 === 0 || i === 1 || i === 3 || i === 9 || i === 11 || i === 15) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 1.0 : 0.86 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 1.0 });
    // Bell-tower anvil strikes on dramatic accents
    if (i === 0 || i === 6 || (bar >= 4 && i === 10)) out.push({ hit: 'A', vel: i === 0 ? 0.78 : 0.62 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.62 });
    if ((bar === 3 || bar === 7) && i >= 8) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 1.0 });
    return out;
  }),
};

// ============================================================================
// 19. BIOME_HOLLOWS — 92 BPM, D Dorian / Phrygian (Subterranean Hollows)
//     Brooding subterranean marimba & deep cavern drone atmosphere
// ============================================================================
const BHO_CHORDS = [
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(D, 3), m(A, 3), m(E, 4), m(F, 4)],
  [m(Eb, 3), m(Bb, 3), m(D, 4), m(G, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(D, 4), m(F, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(A, 2), m(E, 3), m(Bb, 3), m(C, 4)],
  // B section
  [m(Bb, 2), m(F, 3), m(A, 3), m(D, 4)],
  [m(Bb, 2), m(F, 3), m(C, 4), m(D, 4)],
  [m(G, 2), m(D, 3), m(A, 3), m(Bb, 3)],
  [m(G, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(Eb, 3), m(Bb, 3), m(D, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(G, 3), m(C, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
];
const BHO_ROOTS = [
  m(D, 2), m(D, 2), m(Eb, 2), m(Eb, 2), m(C, 2), m(C, 2), m(A, 1), m(A, 1),
  m(Bb, 1), m(Bb, 1), m(G, 1), m(G, 1), m(Eb, 2), m(C, 2), m(A, 1), m(D, 2),
];

const TRACK_BIOME_HOLLOWS: OstTrack = {
  id: 'biome_hollows',
  bpm: 92,
  steps: STEPS,
  energy: 0.30,
  reverb: 0.66,
  lanes: [
    // Deep brooding subterranean drone pad
    chordLane('pad', 0.50, 0.0, BHO_CHORDS, [[0, 16, 0.68]]),
    // Woody subterranean marimba ostinato (short percussive mid-low piano plucks)
    arpLane(
      'piano',
      0.52,
      -0.26,
      BHO_CHORDS,
      [0, null, 2, 1, null, 3, 2, null],
      [0, 2, null, 3, 1, null, 4, 2],
      1,
      0.66,
      0,
    ),
    // Echoing cavern marimba/kalimba answer pattern
    arpLane(
      'harp',
      0.38,
      0.28,
      BHO_CHORDS,
      [null, 1, null, 3, 2, null, 1, 0],
      [null, 3, 2, null, 4, 1, null, 3],
      2,
      0.56,
      1,
    ),
    // Deep subterranean drone bass
    bassLane(
      'warmBass',
      0.58,
      0.0,
      BHO_ROOTS,
      [[0, 8, 0.76], null, null, null, null, null, null, null],
      [[0, 6, 0.78], null, null, null, [7, 4, 0.56], null, null, null],
    ),
    // Distant bioluminescent cavern chimes
    melodyLane('bell', 0.38, 0.22, [
      [0, m(D, 5), 6, 0.66], [10, m(F, 5), 6, 0.62], [16, m(G, 5), 8, 0.70], [26, m(Eb, 5), 6, 0.60],
      [32, m(F, 5), 6, 0.64], [42, m(C, 5), 6, 0.58], [48, m(E, 5), 8, 0.66], [58, m(A, 4), 6, 0.58],
      [64, m(A, 5), 8, 0.72], [74, m(F, 5), 6, 0.64], [80, m(Bb, 5), 8, 0.72], [90, m(G, 5), 6, 0.64],
      [96, m(G, 5), 6, 0.68], [104, m(E, 5), 6, 0.64], [112, m(C, 5), 6, 0.62], [120, m(D, 5), 8, 0.68],
    ]),
  ],
  drums: buildDrums(0.28, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0) out.push({ hit: 'K', vel: 0.54 });
    if (i === 10 && bar % 2 === 1) out.push({ hit: 'K', vel: 0.38 });
    if (i === 6 && bar % 2 === 0) out.push({ hit: 'A', vel: 0.22 });
    if (i === 4 || i === 12) out.push({ hit: 'H', vel: 0.16 });
    return out;
  }),
};

// ============================================================================
// 20. BIOME_SKY — 108 BPM, A Lydian (Aether Sky — Cloudsea Sanctuary)
//     Ethereal harp arpeggios, soaring sky pads & luminous Lydian flute/bells
// ============================================================================
const BSK_CHORDS = [
  // A section: Luminous A Lydian (Amaj7#11 -> B/A -> C#m7 -> G#m7)
  [m(A, 3), m(E, 4), m(Gs, 4), m(Cs, 5)],
  [m(A, 3), m(E, 4), m(B, 4), m(Cs, 5)],
  [m(A, 3), m(Fs, 4), m(B, 4), m(Ds, 5)],
  [m(B, 3), m(Fs, 4), m(B, 4), m(Ds, 5)],
  [m(Cs, 3), m(Gs, 3), m(B, 3), m(E, 4)],
  [m(Cs, 3), m(Gs, 3), m(Cs, 4), m(E, 4)],
  [m(Gs, 3), m(Ds, 4), m(Fs, 4), m(B, 4)],
  [m(Gs, 3), m(Ds, 4), m(Gs, 4), m(B, 4)],
  // B section: Weightless drift (F#m9 -> B13 -> Amaj7 -> B/A)
  [m(Fs, 3), m(Cs, 4), m(Gs, 4), m(A, 4)],
  [m(Fs, 3), m(Cs, 4), m(E, 4), m(A, 4)],
  [m(B, 2), m(Fs, 3), m(Cs, 4), m(Ds, 4)],
  [m(B, 2), m(Fs, 3), m(B, 3), m(Ds, 4)],
  [m(A, 3), m(E, 4), m(Gs, 4), m(Cs, 5)],
  [m(Gs, 3), m(E, 4), m(B, 4), m(Cs, 5)],
  [m(Fs, 3), m(Cs, 4), m(Gs, 4), m(B, 4)],
  [m(B, 3), m(Fs, 4), m(B, 4), m(Ds, 5)],
];
const BSK_ROOTS = [
  m(A, 2), m(A, 2), m(A, 2), m(B, 2), m(Cs, 2), m(Cs, 2), m(Gs, 2), m(Gs, 2),
  m(Fs, 2), m(Fs, 2), m(B, 1), m(B, 1), m(A, 2), m(Gs, 2), m(Fs, 2), m(B, 2),
];

const TRACK_BIOME_SKY: OstTrack = {
  id: 'biome_sky',
  bpm: 108,
  steps: STEPS,
  energy: 0.40,
  reverb: 0.62,
  lanes: [
    // Soaring ethereal sky pads
    chordLane('pad', 0.52, 0.0, BSK_CHORDS, [[0, 16, 0.66]]),
    // Ethereal cascading 2-octave harp arpeggios
    arpLane(
      'harp',
      0.50,
      -0.30,
      BSK_CHORDS,
      [0, 1, 2, 3, 4, 5, 4, 2],
      [0, 2, 3, 4, 6, 5, 4, 3],
      2,
      0.66,
      0,
    ),
    // Weightless soaring sky-flute melody (highlighting Lydian #4 D#)
    melodyLane('fluteLead', 0.52, 0.14, [
      [0, m(E, 5), 4, 0.78], [4, m(Gs, 5), 4, 0.84], [8, m(Cs, 6), 6, 0.90], [14, m(B, 5), 2, 0.78],
      [16, m(Ds, 6), 6, 0.92], [22, m(Cs, 6), 2, 0.80], [24, m(B, 5), 4, 0.84], [28, m(Fs, 5), 4, 0.76],
      [32, m(Gs, 5), 6, 0.84], [38, m(B, 5), 2, 0.78], [40, m(E, 6), 4, 0.88], [44, m(Cs, 6), 4, 0.80],
      [48, m(Ds, 6), 8, 0.86], [56, m(B, 5), 4, 0.78], [60, m(Gs, 5), 4, 0.76],
      [64, m(A, 5), 4, 0.84], [68, m(Cs, 6), 4, 0.88], [72, m(E, 6), 6, 0.92], [78, m(Ds, 6), 2, 0.86],
      [80, m(Fs, 6), 6, 0.94], [86, m(Ds, 6), 2, 0.84], [88, m(B, 5), 4, 0.84], [92, m(Gs, 5), 4, 0.78],
      [96, m(Cs, 6), 6, 0.88], [102, m(B, 5), 2, 0.80], [104, m(A, 5), 4, 0.82], [108, m(Gs, 5), 4, 0.78],
      [112, m(B, 5), 6, 0.86], [118, m(Cs, 6), 2, 0.82], [120, m(Ds, 6), 8, 0.88],
    ]),
    // Crystalline cloud-chime bells
    melodyLane('bell', 0.40, 0.34, [
      [0, m(A, 6), 6, 0.56], [16, m(Ds, 6), 6, 0.60], [32, m(E, 6), 6, 0.56], [48, m(B, 6), 6, 0.54],
      [64, m(Gs, 6), 6, 0.58], [80, m(Fs, 6), 6, 0.56], [96, m(E, 6), 6, 0.58], [112, m(Ds, 6), 8, 0.60],
    ]),
    // Gentle buoyant pedal bass
    bassLane(
      'warmBass',
      0.48,
      0.0,
      BSK_ROOTS,
      [[0, 6, 0.68], null, null, null, null, null, [7, 2, 0.50], null],
      [[0, 4, 0.72], null, null, null, [12, 2, 0.58], null, [7, 2, 0.54], null],
    ),
  ],
  drums: buildDrums(0.30, (_s, _bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 || i === 10) out.push({ hit: 'K', vel: i === 0 ? 0.48 : 0.34 });
    if (i % 2 === 0) out.push({ hit: 'H', vel: i % 4 === 0 ? 0.30 : 0.16 });
    if (i === 14) out.push({ hit: 'O', vel: 0.22 });
    return out;
  }),
};

// ============================================================================
// 21. SKY_CITADEL — 116 BPM, F Lydian (Spires of the Sunlit Aether)
//     Soaring luminous Lydian sky-citadel theme with crystalline harp arpeggios,
//     shimmering airy choir pads, silver wind-chime harmonics, and heroic melody
// ============================================================================
const SKC_CHORDS = [
  // A section: Luminous F Lydian (Fmaj7#11 -> G/F -> Am9 -> Em7 -> Dm9 -> G13)
  [m(F, 3), m(C, 4), m(E, 4), m(B, 4)],
  [m(F, 3), m(C, 4), m(G, 4), m(A, 4)],
  [m(F, 3), m(D, 4), m(G, 4), m(B, 4)],
  [m(G, 3), m(D, 4), m(E, 4), m(B, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(G, 4)],
  [m(D, 3), m(A, 3), m(E, 4), m(F, 4)],
  [m(G, 2), m(D, 3), m(A, 3), m(B, 3)],
  // B section: Heroic Sky-Island Citadel ascent (Fmaj7#11 -> G/F -> Am7 -> Cmaj7/G -> Dm9 -> Em7 -> Fmaj7#11 -> Gadd9)
  [m(F, 3), m(C, 4), m(A, 4), m(B, 4)],
  [m(F, 3), m(D, 4), m(G, 4), m(B, 4)],
  [m(A, 2), m(E, 3), m(G, 3), m(C, 4)],
  [m(G, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(D, 3), m(A, 3), m(E, 4), m(F, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(G, 4)],
  [m(F, 3), m(C, 4), m(E, 4), m(B, 4)],
  [m(G, 2), m(D, 3), m(A, 3), m(B, 3)],
];
const SKC_ROOTS = [
  m(F, 2), m(F, 2), m(F, 2), m(G, 2), m(A, 1), m(E, 2), m(D, 2), m(G, 1),
  m(F, 2), m(F, 2), m(A, 1), m(G, 1), m(D, 2), m(E, 2), m(F, 2), m(G, 1),
];

const TRACK_SKY_CITADEL: OstTrack = {
  id: 'sky_citadel',
  bpm: 116,
  steps: STEPS,
  energy: 0.52,
  reverb: 0.64,
  lanes: [
    // Shimmering airy sky-citadel choir pads
    chordLane('pad', 0.44, -0.18, SKC_CHORDS, [[0, 16, 0.76]]),
    // Luminous celestial choir-bell harmonic swell
    chordLane('bellChoir', 0.42, 0.20, SKC_CHORDS, [
      [0, 8, 0.76],
      [8, 8, 0.70],
    ]),
    // Crystalline cascading 2-octave Lydian harp arpeggios
    arpLane(
      'harp',
      0.50,
      -0.32,
      SKC_CHORDS,
      [0, 1, 2, 3, 4, 5, 3, 2],
      [0, 2, 3, 4, 6, 5, 4, 3],
      2,
      0.72,
      0,
    ),
    // Sparkling high celesta / crystalline counterpoint pulse
    arpLane(
      'piano',
      0.36,
      0.26,
      SKC_CHORDS,
      [null, 2, null, 4, 3, null, 5, 4],
      [null, 3, 4, null, 5, 3, 6, 4],
      2,
      0.62,
      1,
    ),
    // Heroic soaring Lydian sky-citadel melody (highlighting radiant #4 B natural)
    melodyLane('fluteLead', 0.56, 0.06, [
      // Bar 0-1 (Fmaj7#11 -> G/F -> G6)
      [0, m(C, 5), 4, 0.80], [4, m(E, 5), 4, 0.86], [8, m(B, 5), 6, 0.92], [14, m(A, 5), 2, 0.80],
      [16, m(G, 5), 4, 0.86], [20, m(B, 5), 4, 0.90], [24, m(D, 6), 6, 0.94], [30, m(C, 6), 2, 0.82],
      // Bar 2-3 (Am9 -> Em7 -> Dm9 -> G13)
      [32, m(B, 5), 4, 0.88], [36, m(A, 5), 4, 0.84], [40, m(G, 5), 6, 0.86], [46, m(E, 5), 2, 0.78],
      [48, m(F, 5), 4, 0.84], [52, m(A, 5), 4, 0.88], [56, m(B, 5), 6, 0.90], [62, m(A, 5), 2, 0.80],
      // Bar 4-5 (Heroic B-section ascent!)
      [64, m(C, 6), 4, 0.92], [68, m(B, 5), 2, 0.86], [70, m(C, 6), 2, 0.90], [72, m(D, 6), 6, 0.96], [78, m(C, 6), 2, 0.86],
      [80, m(E, 6), 6, 0.98], [86, m(D, 6), 2, 0.88], [88, m(C, 6), 4, 0.90], [92, m(G, 5), 4, 0.84],
      // Bar 6-7 (Dm9 -> Em7 -> Fmaj7#11 -> Gadd9 sunlit resolution)
      [96, m(A, 5), 4, 0.88], [100, m(C, 6), 4, 0.92], [104, m(B, 5), 4, 0.92], [108, m(G, 5), 4, 0.86],
      [112, m(A, 5), 4, 0.90], [116, m(B, 5), 4, 0.94], [120, m(D, 6), 6, 0.96], [126, m(C, 6), 2, 0.86],
    ]),
    // Silver wind-chime harmonics shimmering in the high register
    melodyLane('bell', 0.40, 0.36, [
      [0, m(F, 6), 6, 0.58], [8, m(B, 6), 6, 0.56], [16, m(D, 6), 6, 0.60], [24, m(G, 6), 6, 0.56],
      [32, m(E, 6), 6, 0.58], [40, m(B, 5), 6, 0.54], [48, m(A, 6), 6, 0.58], [56, m(D, 6), 6, 0.56],
      [64, m(F, 6), 6, 0.62], [72, m(B, 6), 6, 0.60], [80, m(E, 6), 6, 0.64], [88, m(C, 6), 6, 0.58],
      [96, m(A, 6), 6, 0.60], [104, m(G, 6), 6, 0.58], [112, m(B, 6), 6, 0.62], [120, m(D, 6), 8, 0.64],
    ]),
    // Buoyant warm sky-citadel pedal bass
    bassLane(
      'warmBass',
      0.52,
      0.0,
      SKC_ROOTS,
      [[0, 6, 0.72], null, null, null, null, null, [7, 2, 0.54], null],
      [[0, 4, 0.76], null, [7, 2, 0.54], null, [12, 2, 0.62], null, [7, 2, 0.56], null],
    ),
  ],
  drums: buildDrums(0.38, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.46 });
    if (i === 0 || i === 10) out.push({ hit: 'K', vel: i === 0 ? 0.56 : 0.40 });
    if (bar >= 4 && i === 12) out.push({ hit: 'S', vel: 0.34 });
    if (i === 0 && (bar === 2 || bar === 6)) out.push({ hit: 'A', vel: 0.32 });
    if (i % 2 === 0) out.push({ hit: i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.34 : 0.18 });
    if (bar === 7 && (i === 14 || i === 15)) out.push({ hit: 'S', vel: 0.36 });
    return out;
  }),
};

// ============================================================================
// 22. CRUCIBLE_TRIAL — 152 BPM, A Harmonic Minor (Oath of the Crucible)
//     High-adrenaline combat gauntlet anthem with driving taiko/snare percussion,
//     fierce staccato baroque string ostinato, cathedral organ chords, and
//     relentless bell-accented boss-rush lead
// ============================================================================
const CRC_CHORDS = [
  // A section: Fierce A Harmonic Minor gauntlet (Am -> F -> Dm -> E7b9)
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(F, 2), m(C, 3), m(F, 3), m(A, 3)],
  [m(F, 2), m(C, 3), m(E, 3), m(A, 3)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(D, 3), m(F, 3), m(B, 3), m(D, 4)],
  [m(E, 2), m(B, 2), m(F, 3), m(Gs, 3)],
  [m(E, 2), m(B, 2), m(E, 3), m(Gs, 3)],
  // B section: Boss-rush surge (Am/C -> G -> F -> Dm7 -> Bb Neapolitan -> D#dim7 -> E7sus4 -> E7b9)
  [m(C, 3), m(E, 3), m(A, 3), m(C, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(B, 3)],
  [m(F, 2), m(C, 3), m(F, 3), m(A, 3)],
  [m(D, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(Ds, 3), m(Fs, 3), m(A, 3), m(C, 4)],
  [m(E, 2), m(B, 2), m(E, 3), m(A, 3)],
  [m(E, 2), m(B, 2), m(F, 3), m(Gs, 3)],
];
const CRC_ROOTS = [
  m(A, 1), m(A, 1), m(F, 1), m(F, 1), m(D, 2), m(D, 2), m(E, 1), m(E, 1),
  m(C, 2), m(G, 1), m(F, 1), m(D, 2), m(Bb, 1), m(Ds, 2), m(E, 1), m(E, 1),
];

const TRACK_CRUCIBLE_TRIAL: OstTrack = {
  id: 'crucible_trial',
  bpm: 152,
  steps: STEPS,
  energy: 0.88,
  reverb: 0.42,
  lanes: [
    // Fierce staccato baroque string/harpsichord 16th-note ostinato
    arpLane(
      'harpsichord',
      0.40,
      -0.36,
      CRC_CHORDS,
      [0, 3, 2, 3, 1, 4, 2, 3],
      [0, 2, 4, 3, 5, 4, 6, 3],
      1,
      0.84,
      1,
    ),
    // Thunderous cathedral organ chords punching the combat gauntlet pulse
    chordLane('bellChoir', 0.40, 0.28, CRC_CHORDS, [
      [0, 6, 0.88],
      [6, 4, 0.76],
      [10, 6, 0.84],
    ]),
    // Dark orchestral string pad sustaining combat tension
    chordLane('pad', 0.26, -0.20, CRC_CHORDS, [
      [0, 8, 0.72],
      [8, 8, 0.68],
    ]),
    // Driving staccato low-mid baroque rhythmic punctuation
    arpLane(
      'piano',
      0.28,
      -0.18,
      CRC_CHORDS,
      [0, null, 2, 0, null, 3, 2, 1],
      [0, 1, 2, 3, 0, 2, 4, 3],
      1,
      0.74,
      0,
    ),
    // Relentless galloping gauntlet bassline
    bassLane(
      'metalBass',
      0.48,
      0.0,
      CRC_ROOTS,
      [[0, 1, 0.92], [0, 1, 0.78], [0, 1, 0.84], [7, 1, 0.86], [0, 1, 0.90], [0, 1, 0.78], [12, 1, 0.88], [7, 1, 0.84]],
      [[0, 1, 0.94], [0, 1, 0.82], [12, 1, 0.90], [0, 1, 0.84], [7, 1, 0.90], [0, 1, 0.84], [10, 1, 0.88], [12, 1, 0.92]],
    ),
    // Relentless boss-rush lead melody
    melodyLane('lead', 0.54, 0.06, [
      // Bar 0-1 (Am -> F)
      [0, m(A, 5), 2, 0.94], [2, m(B, 5), 2, 0.90], [4, m(C, 6), 4, 0.98], [8, m(B, 5), 2, 0.90], [10, m(A, 5), 2, 0.90], [12, m(E, 5), 4, 0.92],
      [16, m(F, 5), 4, 0.94], [20, m(A, 5), 2, 0.92], [22, m(C, 6), 2, 0.96], [24, m(B, 5), 4, 0.94], [28, m(A, 5), 4, 0.90],
      // Bar 2-3 (Dm -> Bdim -> E7b9)
      [32, m(D, 6), 4, 0.98], [36, m(C, 6), 2, 0.92], [38, m(B, 5), 2, 0.90], [40, m(A, 5), 4, 0.94], [44, m(F, 5), 4, 0.90],
      [48, m(Gs, 5), 4, 0.96], [52, m(B, 5), 2, 0.94], [54, m(D, 6), 2, 0.96], [56, m(E, 6), 4, 1.0], [60, m(B, 5), 2, 0.92], [62, m(Gs, 5), 2, 0.94],
      // Bar 4-5 (B section boss-rush surge: Am/C -> G -> F -> Dm7)
      [64, m(C, 6), 4, 0.98], [68, m(E, 6), 4, 1.0], [72, m(D, 6), 4, 0.98], [76, m(B, 5), 4, 0.94],
      [80, m(C, 6), 4, 0.98], [84, m(A, 5), 4, 0.94], [88, m(F, 5), 4, 0.94], [92, m(A, 5), 4, 0.94],
      // Bar 6-7 (Bb Neapolitan -> D#dim7 -> E7b9 blistering harmonic-minor ascent)
      [96, m(Bb, 5), 4, 0.98], [100, m(D, 6), 4, 1.0], [104, m(C, 6), 2, 0.98], [106, m(A, 5), 2, 0.96], [108, m(Fs, 5), 2, 0.96], [110, m(Ds, 5), 2, 0.96],
      [112, m(E, 5), 2, 0.96], [114, m(Gs, 5), 2, 0.96], [116, m(A, 5), 2, 0.96], [118, m(B, 5), 2, 0.98],
      [120, m(C, 6), 2, 0.98], [122, m(D, 6), 2, 1.0], [124, m(E, 6), 2, 1.0], [126, m(Gs, 6), 2, 1.0],
    ]),
    // Relentless bell-accented boss-rush chimes tolling across all 8 bars
    melodyLane('bell', 0.32, 0.34, [
      [0, m(A, 5), 6, 0.86], [6, m(E, 6), 4, 0.78], [12, m(C, 6), 4, 0.80],
      [16, m(F, 5), 6, 0.84], [22, m(C, 6), 4, 0.78], [28, m(A, 5), 4, 0.78],
      [32, m(D, 6), 6, 0.88], [38, m(F, 6), 4, 0.82], [44, m(B, 5), 4, 0.80],
      [48, m(E, 6), 6, 0.90], [54, m(Gs, 5), 4, 0.84], [60, m(B, 5), 4, 0.86],
      [64, m(A, 6), 6, 0.90], [72, m(G, 6), 6, 0.86], [80, m(F, 6), 6, 0.88], [88, m(D, 6), 6, 0.84],
      [96, m(Bb, 5), 6, 0.90], [104, m(Ds, 6), 6, 0.90], [112, m(E, 6), 6, 0.92], [120, m(Gs, 6), 8, 0.94],
    ]),
  ],
  drums: buildDrums(0.66, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.90 });
    // Driving taiko war-drum kick cadence + double-kick gauntlet surge in B section
    if (i === 0 || i === 2 || i === 3 || i === 6 || i === 8 || i === 10 || i === 14 || (bar >= 4 && (i === 9 || i === 12 || i === 15))) {
      out.push({ hit: 'K', vel: i === 0 || i === 6 || i === 8 ? 0.96 : 0.80 });
    }
    // Crisp driving military snare + odd-bar syncopated accents
    if (i === 4 || i === 12 || (bar % 2 === 1 && i === 14)) {
      out.push({ hit: 'S', vel: i === 14 ? 0.78 : 0.94 });
    }
    // Crucible anvil strikes on monumental gauntlet downbeats
    if (i === 0 && (bar === 0 || bar === 2 || bar === 4 || bar === 6)) {
      out.push({ hit: 'A', vel: 0.66 });
    }
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.56 : 0.36 });
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.94 });
    }
    return out;
  }),
};

// ============================================================================
// 23. SKY_CITADEL_HARBOR — 132 BPM, A Minor -> C Major Modulation
//     Soaring heroic baroque harpsichord + warm brass melody + airy bell
//     arpeggios for Sky Citadel Harbor & Horizon Waybeacons
// ============================================================================
const SCH_CHORDS = [
  // A section: Heroic baroque A minor (Am -> Fmaj7 -> G6 -> Em7 -> Fmaj7 -> Dm7 -> E7sus4 -> E7)
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(F, 2), m(C, 3), m(E, 3), m(A, 3)],
  [m(G, 2), m(D, 3), m(E, 3), m(B, 3)],
  [m(E, 3), m(B, 3), m(D, 4), m(G, 4)],
  [m(F, 2), m(C, 3), m(A, 3), m(E, 4)],
  [m(D, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(E, 2), m(B, 2), m(E, 3), m(Gs, 3)],
  // B section: Radiant modulation into sunlit C major (Cmaj7 -> G/B -> Am9 -> Em7 -> Fmaj7 -> Gadd9 -> Dm9 -> E7)
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(B, 2), m(G, 3), m(D, 4), m(G, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(G, 4)],
  [m(F, 2), m(C, 3), m(E, 3), m(A, 3)],
  [m(G, 2), m(D, 3), m(A, 3), m(B, 3)],
  [m(D, 3), m(A, 3), m(C, 4), m(E, 4)],
  [m(E, 2), m(B, 2), m(D, 3), m(Gs, 3)],
];
const SCH_ROOTS = [
  m(A, 1), m(A, 1), m(F, 1), m(G, 1), m(E, 2), m(F, 1), m(D, 2), m(E, 1),
  m(C, 2), m(B, 1), m(A, 1), m(E, 2), m(F, 1), m(G, 1), m(D, 2), m(E, 1),
];

const TRACK_SKY_CITADEL_HARBOR: OstTrack = {
  id: 'sky_citadel_harbor',
  bpm: 132,
  steps: STEPS,
  energy: 0.56,
  reverb: 0.54,
  lanes: [
    // Soaring baroque harpsichord 16th-note arpeggios bridging A minor -> C major
    arpLane(
      'harpsichord',
      0.42,
      -0.34,
      SCH_CHORDS,
      [0, 1, 2, 3, 4, 3, 2, 1],
      [0, 2, 3, 4, 5, 4, 3, 2],
      1,
      0.76,
      1,
    ),
    // Warm heroic brass lead carrying the Sky Citadel Harbor anthem
    melodyLane('lead', 0.44, 0.14, [
      // Bar 0-1 (A minor heroic call: Am -> Fmaj7 -> G6)
      [0, m(E, 5), 4, 0.86], [4, m(C, 5), 2, 0.80], [6, m(D, 5), 2, 0.82], [8, m(E, 5), 4, 0.88], [12, m(A, 5), 4, 0.92],
      [16, m(G, 5), 4, 0.88], [20, m(E, 5), 4, 0.84], [24, m(D, 5), 6, 0.86], [30, m(E, 5), 2, 0.80],
      // Bar 2-3 (Em7 -> Fmaj7 -> Dm7 -> E7 baroque cadence)
      [32, m(G, 5), 4, 0.88], [36, m(E, 5), 4, 0.84], [40, m(A, 5), 6, 0.92], [46, m(G, 5), 2, 0.82],
      [48, m(F, 5), 4, 0.86], [52, m(E, 5), 2, 0.82], [54, m(D, 5), 2, 0.80], [56, m(E, 5), 4, 0.88], [60, m(Gs, 5), 4, 0.90],
      // Bar 4-5 (Radiant C major harbor modulation: Cmaj7 -> G/B -> Am9 -> Em7)
      [64, m(G, 5), 4, 0.92], [68, m(A, 5), 2, 0.88], [70, m(B, 5), 2, 0.92], [72, m(C, 6), 6, 0.96], [78, m(B, 5), 2, 0.86],
      [80, m(A, 5), 4, 0.92], [84, m(G, 5), 4, 0.88], [88, m(E, 5), 6, 0.86], [94, m(G, 5), 2, 0.84],
      // Bar 6-7 (Fmaj7 -> Gadd9 -> Dm9 -> E7 triumphant return to A minor)
      [96, m(A, 5), 4, 0.94], [100, m(C, 6), 4, 0.96], [104, m(B, 5), 4, 0.94], [108, m(D, 6), 4, 0.96],
      [112, m(C, 6), 4, 0.92], [116, m(A, 5), 4, 0.88], [120, m(B, 5), 4, 0.90], [124, m(Gs, 5), 4, 0.92],
    ]),
    // Airy lyrical wind/harbor counter-melody weaving responsive baroque phrases
    melodyLane('fluteLead', 0.42, -0.10, [
      [0, m(A, 4), 4, 0.72], [4, m(B, 4), 4, 0.74], [8, m(C, 5), 6, 0.80], [14, m(B, 4), 2, 0.72],
      [16, m(A, 4), 4, 0.76], [20, m(C, 5), 4, 0.78], [24, m(B, 4), 6, 0.78], [30, m(G, 4), 2, 0.70],
      [32, m(B, 4), 4, 0.76], [36, m(D, 5), 4, 0.80], [40, m(C, 5), 6, 0.82], [46, m(A, 4), 2, 0.74],
      [48, m(D, 5), 4, 0.80], [52, m(C, 5), 4, 0.76], [56, m(B, 4), 8, 0.82],
      // C major sunlit harmony counter-line
      [64, m(E, 5), 4, 0.82], [68, m(G, 5), 4, 0.86], [72, m(G, 5), 6, 0.88], [78, m(D, 5), 2, 0.78],
      [80, m(E, 5), 4, 0.84], [84, m(C, 5), 4, 0.80], [88, m(B, 4), 6, 0.80], [94, m(E, 5), 2, 0.76],
      [96, m(F, 5), 4, 0.84], [100, m(A, 5), 4, 0.88], [104, m(G, 5), 4, 0.86], [108, m(B, 5), 4, 0.90],
      [112, m(A, 5), 4, 0.86], [116, m(F, 5), 4, 0.82], [120, m(E, 5), 8, 0.84],
    ]),
    // Airy horizon waybeacon bell arpeggios glittering across the harbor sky
    arpLane(
      'bell',
      0.34,
      0.36,
      SCH_CHORDS,
      [0, null, 2, 3, null, 4, 2, null],
      [0, 2, null, 4, 5, null, 3, 2],
      2,
      0.66,
      1,
    ),
    // Regal brass/choral harmonic pillars anchoring the modulation
    chordLane('bellChoir', 0.36, 0.22, SCH_CHORDS, [
      [0, 8, 0.78],
      [8, 8, 0.72],
    ]),
    // Warm sky-harbor string pad sustaining harmonic bloom
    chordLane('pad', 0.30, -0.22, SCH_CHORDS, [[0, 16, 0.70]]),
    // Buoyant baroque nautical bassline with crisp fifth & octave drive
    bassLane(
      'warmBass',
      0.48,
      0.0,
      SCH_ROOTS,
      [[0, 3, 0.80], null, null, [7, 2, 0.64], [12, 2, 0.72], null, [7, 2, 0.66], null],
      [[0, 2, 0.84], null, [7, 2, 0.68], null, [12, 2, 0.76], null, [7, 1, 0.66], [12, 1, 0.72]],
    ),
  ],
  drums: buildDrums(0.46, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.56 });
    if (i === 0 || i === 6 || i === 10) out.push({ hit: 'K', vel: i === 0 ? 0.68 : 0.48 });
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.44 });
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'A', vel: 0.36 });
    if (i % 2 === 0) out.push({ hit: i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.38 : 0.22 });
    if ((bar === 3 || bar === 7) && i >= 13) out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.50 });
    return out;
  }),
};

// ============================================================================
// 24. CELESTIAL_LIMIT_OVERTURE — 168 BPM, D Minor / Phrygian Dominant
//     High-intensity symphonic-metal Limit-Break / Apex Climax suite with
//     pipe-organ pedal bass, driving 16th-note string ostinato, soaring
//     lead counterpoint, and choral harmonic swells
// ============================================================================
const CLO_CHORDS = [
  // A section: Furious D minor / Phrygian dominant (Dm -> Eb -> Gm -> A7b9 -> Bb -> C -> A7 -> Dm)
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(A, 2), m(E, 3), m(Bb, 3), m(Cs, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(E, 4)],
  [m(A, 2), m(E, 3), m(G, 3), m(Cs, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  // B section: Apex Phrygian dominant Limit-Break surge (Dmaj/Phrygian -> Eb -> C#dim7 -> Dm -> Bb -> Gm -> Eb -> A7b9)
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(Eb, 3), m(Bb, 3), m(Eb, 4), m(G, 4)],
  [m(Cs, 3), m(G, 3), m(Bb, 3), m(E, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(G, 2), m(D, 3), m(Bb, 3), m(D, 4)],
  [m(Eb, 3), m(G, 3), m(Bb, 3), m(Eb, 4)],
  [m(A, 2), m(E, 3), m(Bb, 3), m(Cs, 4)],
];
const CLO_ROOTS = [
  m(D, 2), m(Eb, 2), m(G, 1), m(A, 1), m(Bb, 1), m(C, 2), m(A, 1), m(D, 2),
  m(D, 2), m(Eb, 2), m(Cs, 2), m(D, 2), m(Bb, 1), m(G, 1), m(Eb, 2), m(A, 1),
];

const TRACK_CELESTIAL_LIMIT_OVERTURE: OstTrack = {
  id: 'celestial_limit_overture',
  bpm: 168,
  steps: STEPS,
  energy: 0.99,
  reverb: 0.46,
  lanes: [
    // Relentless symphonic-metal galloping bass driving the Phrygian dominant root progression
    bassLane(
      'metalBass',
      0.48,
      0.0,
      CLO_ROOTS,
      [[0, 1, 0.94], [0, 1, 0.80], [0, 1, 0.86], [7, 1, 0.88], [0, 1, 0.92], [0, 1, 0.80], [12, 1, 0.90], [7, 1, 0.86]],
      [[0, 1, 0.96], [0, 1, 0.84], [12, 1, 0.92], [0, 1, 0.84], [7, 1, 0.92], [0, 1, 0.84], [10, 1, 0.90], [12, 1, 0.94]],
    ),
    // Colossal cathedral pipe-organ sub-pedal bass sustaining monumental low-end weight
    bassLane(
      'warmBass',
      0.34,
      0.0,
      CLO_ROOTS,
      [[0, 8, 0.84], null, null, null, null, null, null, null],
      [[0, 6, 0.88], null, null, null, null, null, [12, 2, 0.76], null],
    ),
    // Driving 16th-note baroque string/harpsichord ostinato
    arpLane(
      'harpsichord',
      0.38,
      -0.38,
      CLO_CHORDS,
      [0, 3, 2, 4, 1, 3, 4, 2],
      [0, 2, 4, 3, 5, 4, 6, 3],
      1,
      0.86,
      1,
    ),
    // Massive choral harmonic swells & cathedral pipe-organ chord hits
    chordLane('bellChoir', 0.42, 0.30, CLO_CHORDS, [
      [0, 8, 0.90],
      [8, 8, 0.84],
    ]),
    // Dark symphonic choir/string pad swelling beneath the Limit-Break apex
    chordLane('pad', 0.28, -0.24, CLO_CHORDS, [
      [0, 8, 0.76],
      [8, 8, 0.74],
    ]),
    // Blazing Limit-Break primary lead melody in D minor / Phrygian dominant
    melodyLane('lead', 0.50, 0.08, [
      // Bar 0-1 (Dm -> Eb -> Gm -> A7b9)
      [0, m(D, 5), 2, 0.94], [2, m(F, 5), 2, 0.90], [4, m(A, 5), 4, 0.98], [8, m(Bb, 5), 4, 0.98], [12, m(G, 5), 2, 0.90], [14, m(Eb, 5), 2, 0.88],
      [16, m(G, 5), 4, 0.94], [20, m(Bb, 5), 4, 0.96], [24, m(A, 5), 4, 0.96], [28, m(Cs, 6), 4, 1.0],
      // Bar 2-3 (Bb -> C -> A7 -> Dm)
      [32, m(D, 6), 4, 1.0], [36, m(Bb, 5), 4, 0.94], [40, m(C, 6), 4, 0.96], [44, m(G, 5), 4, 0.90],
      [48, m(A, 5), 4, 0.94], [52, m(G, 5), 2, 0.90], [54, m(F, 5), 2, 0.90], [56, m(E, 5), 4, 0.92], [60, m(D, 5), 4, 0.94],
      // Bar 4-5 (B section Phrygian dominant apex: D(F#) -> Eb -> C#dim7 -> Dm)
      [64, m(D, 5), 2, 0.96], [66, m(Fs, 5), 2, 0.96], [68, m(A, 5), 4, 1.0], [72, m(Bb, 5), 4, 1.0], [76, m(G, 5), 2, 0.94], [78, m(Eb, 5), 2, 0.92],
      [80, m(E, 5), 2, 0.94], [82, m(G, 5), 2, 0.94], [84, m(Bb, 5), 2, 0.96], [86, m(Cs, 6), 2, 0.98], [88, m(D, 6), 6, 1.0], [94, m(C, 6), 2, 0.92],
      // Bar 6-7 (Bb -> Gm -> Eb -> A7b9 blistering ascending Phrygian dominant run)
      [96, m(Bb, 5), 4, 0.98], [100, m(D, 6), 4, 1.0], [104, m(Bb, 5), 4, 0.96], [108, m(G, 5), 4, 0.94],
      [112, m(Eb, 5), 2, 0.94], [114, m(G, 5), 2, 0.94], [116, m(Bb, 5), 2, 0.96], [118, m(Eb, 6), 2, 0.98],
      [120, m(Cs, 6), 2, 0.98], [122, m(D, 6), 2, 0.98], [124, m(E, 6), 2, 1.0], [126, m(F, 6), 2, 1.0],
    ]),
    // Soaring baroque counterpoint answering & harmonizing the primary lead
    melodyLane('fluteLead', 0.36, -0.26, [
      // Bar 0-1 contrapuntal weave
      [0, m(A, 5), 4, 0.84], [4, m(D, 6), 4, 0.88], [8, m(G, 5), 4, 0.86], [12, m(Bb, 5), 4, 0.88],
      [16, m(D, 6), 4, 0.90], [20, m(G, 5), 4, 0.86], [24, m(E, 6), 4, 0.92], [28, m(A, 5), 4, 0.88],
      // Bar 2-3 descending baroque answer
      [32, m(F, 6), 4, 0.92], [36, m(D, 6), 4, 0.88], [40, m(E, 6), 4, 0.90], [44, m(C, 6), 4, 0.86],
      [48, m(Cs, 6), 4, 0.90], [52, m(A, 5), 4, 0.86], [56, m(A, 5), 4, 0.86], [60, m(F, 5), 4, 0.84],
      // Bar 4-5 Phrygian dominant soaring duet in 3rds/6ths
      [64, m(A, 5), 4, 0.90], [68, m(D, 6), 4, 0.94], [72, m(Eb, 6), 4, 0.96], [76, m(Bb, 5), 4, 0.90],
      [80, m(G, 5), 4, 0.90], [84, m(E, 6), 4, 0.94], [88, m(F, 6), 4, 0.96], [92, m(D, 6), 4, 0.90],
      // Bar 6-7 climax harmonic counter-ascent
      [96, m(D, 6), 4, 0.94], [100, m(F, 6), 4, 0.96], [104, m(D, 6), 4, 0.94], [108, m(Bb, 5), 4, 0.90],
      [112, m(G, 5), 4, 0.92], [116, m(Bb, 5), 4, 0.94], [120, m(A, 5), 4, 0.94], [124, m(Cs, 6), 4, 0.96],
    ]),
    // Celestial cathedral chimes tolling the apex Limit-Break harmonic pillars
    melodyLane('bell', 0.30, 0.36, [
      [0, m(D, 6), 6, 0.84], [8, m(Eb, 6), 6, 0.84], [16, m(G, 6), 6, 0.86], [24, m(A, 5), 6, 0.86],
      [32, m(Bb, 5), 6, 0.86], [40, m(C, 6), 6, 0.86], [48, m(Cs, 6), 6, 0.88], [56, m(D, 6), 6, 0.88],
      [64, m(Fs, 6), 6, 0.90], [72, m(G, 6), 6, 0.88], [80, m(E, 6), 6, 0.88], [88, m(F, 6), 6, 0.90],
      [96, m(D, 6), 6, 0.90], [104, m(Bb, 5), 6, 0.88], [112, m(Eb, 6), 6, 0.90], [120, m(A, 6), 8, 0.92],
    ]),
  ],
  drums: buildDrums(0.68, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.92 });
    // Symphonic-metal double-kick barrage
    if (bar >= 4 || i % 2 === 0 || i === 1 || i === 9 || i === 15) {
      out.push({ hit: 'K', vel: i % 4 === 0 ? 0.96 : 0.80 });
    }
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.94 });
    if (i === 0 && (bar === 0 || bar === 4 || bar === 6)) out.push({ hit: 'A', vel: 0.64 });
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: 0.56 });
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.94 });
    }
    return out;
  }),
};

// ============================================================================
// 25. CITADEL_HOROLOGIUM_CHIME — 120 BPM, G Major / E Dorian Baroque Horologium
//     Majestic baroque celesta + cathedral bell + warm cello ostinato + clockwork
//     percussion pulse for Clock-Towers, Sanctuary Fountains, & Astral Observatories
// ============================================================================
const CHC_CHORDS = [
  // A section: Luminous baroque horologium (Gmaj7 -> D/F# -> Em7 -> Bm7 -> Cmaj7 -> G/B -> Am9 -> D7sus4)
  [m(G, 2), m(D, 3), m(G, 3), m(B, 3)],
  [m(Fs, 2), m(D, 3), m(A, 3), m(D, 4)],
  [m(E, 3), m(B, 3), m(D, 4), m(G, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(D, 4)],
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(B, 2), m(G, 3), m(D, 4), m(G, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(D, 3), m(G, 3), m(A, 3), m(D, 4)],
  // B section: Astral Observatory ascent (Em9 -> Cmaj7 -> Gmaj7 -> D6 -> Am9 -> B7 -> Cmaj7 -> D7)
  [m(E, 3), m(B, 3), m(Fs, 4), m(G, 4)],
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(G, 2), m(D, 3), m(Fs, 3), m(B, 3)],
  [m(D, 3), m(A, 3), m(B, 3), m(Fs, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(Ds, 4)],
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(D, 3), m(A, 3), m(C, 4), m(Fs, 4)],
];
const CHC_ROOTS = [
  m(G, 1), m(Fs, 1), m(E, 2), m(B, 1), m(C, 2), m(B, 1), m(A, 1), m(D, 2),
  m(E, 2), m(C, 2), m(G, 1), m(D, 2), m(A, 1), m(B, 1), m(C, 2), m(D, 2),
];

const TRACK_CITADEL_HOROLOGIUM_CHIME: OstTrack = {
  id: 'citadel_horologium_chime',
  bpm: 120,
  steps: STEPS,
  energy: 0.52,
  reverb: 0.62,
  lanes: [
    // Crystalline baroque celesta / fountain harp 16th-note clockwork cascade
    arpLane(
      'harp',
      0.38,
      -0.34,
      CHC_CHORDS,
      [0, 1, 2, 3, 4, 3, 2, 1],
      [0, 2, 3, 4, 5, 4, 3, 2],
      2,
      0.74,
      1,
    ),
    // Crisp baroque harpsichord escapement ticks weaving interlocking gears
    arpLane(
      'harpsichord',
      0.32,
      0.24,
      CHC_CHORDS,
      [0, null, 2, null, 3, 2, 1, null],
      [0, 3, null, 2, 4, null, 3, 1],
      1,
      0.66,
      1,
    ),
    // Majestic bronze cathedral clock-tower bell chimes tolling the horological cadence
    melodyLane('bell', 0.36, 0.34, [
      // Bar 0-1 (G -> D/F# -> Em7 -> Bm7)
      [0, m(G, 5), 6, 0.86], [8, m(D, 6), 6, 0.82], [16, m(E, 6), 6, 0.86], [24, m(B, 5), 6, 0.82],
      // Bar 2-3 (Cmaj7 -> G/B -> Am9 -> D7sus4)
      [32, m(C, 6), 6, 0.84], [40, m(B, 5), 6, 0.80], [48, m(A, 5), 6, 0.84], [56, m(D, 6), 6, 0.88],
      // Bar 4-5 (Astral Observatory B section: Em9 -> Cmaj7 -> Gmaj7 -> D6)
      [64, m(G, 6), 6, 0.88], [72, m(E, 6), 6, 0.84], [80, m(Fs, 6), 6, 0.86], [88, m(D, 6), 6, 0.84],
      // Bar 6-7 (Am9 -> B7 -> Cmaj7 -> D7 luminous clock-tower cadence)
      [96, m(E, 6), 4, 0.84], [100, m(C, 6), 4, 0.80], [104, m(Ds, 6), 6, 0.86],
      [112, m(E, 6), 4, 0.86], [116, m(G, 6), 4, 0.88], [120, m(Fs, 6), 8, 0.90],
    ]),
    // Graceful baroque celesta/piano primary motif
    melodyLane('piano', 0.36, -0.18, [
      // Bar 0-1
      [0, m(B, 5), 4, 0.80], [4, m(D, 6), 2, 0.76], [6, m(E, 6), 2, 0.78], [8, m(Fs, 6), 4, 0.84], [12, m(D, 6), 4, 0.80],
      [16, m(G, 6), 4, 0.84], [20, m(Fs, 6), 2, 0.78], [22, m(E, 6), 2, 0.78], [24, m(D, 6), 6, 0.82], [30, m(B, 5), 2, 0.74],
      // Bar 2-3
      [32, m(E, 6), 4, 0.82], [36, m(D, 6), 2, 0.78], [38, m(C, 6), 2, 0.76], [40, m(B, 5), 4, 0.80], [44, m(G, 5), 4, 0.78],
      [48, m(C, 6), 4, 0.82], [52, m(B, 5), 2, 0.78], [54, m(A, 5), 2, 0.76], [56, m(A, 5), 4, 0.80], [60, m(Fs, 5), 4, 0.82],
      // Bar 4-5
      [64, m(B, 5), 4, 0.84], [68, m(E, 6), 4, 0.86], [72, m(G, 6), 4, 0.88], [76, m(E, 6), 4, 0.82],
      [80, m(D, 6), 4, 0.84], [84, m(B, 5), 4, 0.80], [88, m(A, 5), 6, 0.82], [94, m(B, 5), 2, 0.78],
      // Bar 6-7
      [96, m(C, 6), 4, 0.84], [100, m(E, 6), 4, 0.86], [104, m(Fs, 6), 4, 0.88], [108, m(Ds, 6), 4, 0.84],
      [112, m(E, 6), 4, 0.86], [116, m(G, 6), 4, 0.88], [120, m(Fs, 6), 4, 0.86], [124, m(D, 6), 4, 0.82],
    ]),
    // Soaring observatory counter-melody hovering above the sanctuary fountain
    melodyLane('fluteLead', 0.38, 0.08, [
      [0, m(G, 5), 6, 0.76], [6, m(A, 5), 2, 0.72], [8, m(A, 5), 6, 0.78], [14, m(Fs, 5), 2, 0.72],
      [16, m(G, 5), 6, 0.80], [22, m(A, 5), 2, 0.76], [24, m(Fs, 5), 8, 0.80],
      [32, m(G, 5), 6, 0.78], [38, m(E, 5), 2, 0.74], [40, m(D, 5), 8, 0.78],
      [48, m(E, 5), 6, 0.80], [54, m(C, 5), 2, 0.74], [56, m(D, 5), 8, 0.82],
      [64, m(G, 5), 4, 0.82], [68, m(Fs, 5), 4, 0.80], [72, m(E, 5), 6, 0.82], [78, m(G, 5), 2, 0.78],
      [80, m(B, 5), 4, 0.84], [84, m(G, 5), 4, 0.80], [88, m(Fs, 5), 8, 0.82],
      [96, m(E, 5), 4, 0.82], [100, m(A, 5), 4, 0.84], [104, m(B, 5), 6, 0.86], [110, m(A, 5), 2, 0.80],
      [112, m(G, 5), 4, 0.84], [116, m(B, 5), 4, 0.86], [120, m(A, 5), 8, 0.88],
    ]),
    // Cathedral choir & sanctuary organ harmonic bloom
    chordLane('bellChoir', 0.34, -0.22, CHC_CHORDS, [
      [0, 8, 0.74],
      [8, 8, 0.70],
    ]),
    // Warm baroque cello ostinato with flowing 8th-note harmonic pulse
    bassLane(
      'warmBass',
      0.48,
      0.0,
      CHC_ROOTS,
      [[0, 2, 0.84], null, [7, 2, 0.72], null, [12, 2, 0.78], null, [7, 2, 0.70], null],
      [[0, 2, 0.86], null, [7, 2, 0.76], null, [12, 2, 0.82], null, [11, 1, 0.72], [7, 1, 0.74]],
    ),
  ],
  drums: buildDrums(0.42, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    // Horological chime crash on structural section boundaries
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.48 });
    // Pendulum low-end pulse
    if (i === 0 || i === 8 || (bar % 2 === 1 && i === 14)) {
      out.push({ hit: 'K', vel: i === 0 ? 0.66 : i === 8 ? 0.52 : 0.40 });
    }
    // Mechanical snare/rim cadence
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.42 });
    // Clockwork metallic escapement bell/gear accents
    if ((i === 0 && bar % 2 === 0) || (bar === 7 && i === 12)) {
      out.push({ hit: 'A', vel: 0.42 });
    }
    // Precise tick-tock escapement hi-hat pulse
    if (i % 2 === 0) {
      out.push({ hit: i === 14 && bar % 2 === 1 ? 'O' : 'H', vel: i % 4 === 0 ? 0.42 : 0.24 });
    }
    return out;
  }),
};

// ============================================================================
// 26. REQUIEM_OF_DESTINED_END — 152 BPM, C Harmonic Minor / Phrygian Requiem
//     Dramatic Nightreign / DM-Dokuro minor-key orchestral choir + soaring prog
//     lead + thundering timpani & brass stabs for War-Monuments & Soul-Shatter
//     Execution Finisher Showdowns
// ============================================================================
const RDE_CHORDS = [
  // A section: Tragic C Harmonic Minor requiem (Cm -> Ab -> Fm7 -> G7b9 -> Cm/Eb -> Fm -> Ddim7 -> G7)
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(Ab, 2), m(Eb, 3), m(Ab, 3), m(C, 4)],
  [m(F, 2), m(C, 3), m(Eb, 3), m(Ab, 3)],
  [m(G, 2), m(D, 3), m(Ab, 3), m(B, 3)],
  [m(Eb, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(F, 2), m(C, 3), m(F, 3), m(Ab, 3)],
  [m(D, 3), m(F, 3), m(Ab, 3), m(C, 4)],
  [m(G, 2), m(D, 3), m(F, 3), m(B, 3)],
  // B section: Soul-Shatter Execution showdown (Abmaj7 -> Bb -> Cm -> Gm/Bb -> Fm9 -> Db Neapolitan -> G7sus4 -> G7b9)
  [m(Ab, 2), m(Eb, 3), m(G, 3), m(C, 4)],
  [m(Bb, 2), m(F, 3), m(Bb, 3), m(D, 4)],
  [m(C, 3), m(G, 3), m(C, 4), m(Eb, 4)],
  [m(Bb, 2), m(D, 3), m(G, 3), m(Bb, 3)],
  [m(F, 2), m(C, 3), m(G, 3), m(Ab, 3)],
  [m(Db, 3), m(F, 3), m(Ab, 3), m(Db, 4)],
  [m(G, 2), m(D, 3), m(G, 3), m(C, 4)],
  [m(G, 2), m(D, 3), m(Ab, 3), m(B, 3)],
];
const RDE_ROOTS = [
  m(C, 2), m(Ab, 1), m(F, 1), m(G, 1), m(Eb, 2), m(F, 1), m(D, 2), m(G, 1),
  m(Ab, 1), m(Bb, 1), m(C, 2), m(Bb, 1), m(F, 1), m(Db, 2), m(G, 1), m(G, 1),
];

const TRACK_REQUIEM_OF_DESTINED_END: OstTrack = {
  id: 'requiem_of_destined_end',
  bpm: 152,
  steps: STEPS,
  energy: 0.96,
  reverb: 0.50,
  lanes: [
    // Dramatic minor-key orchestral choir & brass stabs
    chordLane('bellChoir', 0.44, 0.28, RDE_CHORDS, [
      [0, 6, 0.90],
      [6, 4, 0.80],
      [10, 6, 0.86],
    ]),
    // Dark Nightreign cathedral choir/string sustain pad
    chordLane('pad', 0.30, -0.26, RDE_CHORDS, [
      [0, 8, 0.78],
      [8, 8, 0.76],
    ]),
    // Blistering baroque prog 16th-note minor-key ostinato
    arpLane(
      'harpsichord',
      0.36,
      -0.36,
      RDE_CHORDS,
      [0, 3, 2, 4, 1, 3, 2, 4],
      [0, 2, 4, 3, 5, 4, 6, 3],
      1,
      0.84,
      1,
    ),
    // Soaring prog-metal minor-key lead melody
    melodyLane('lead', 0.50, 0.08, [
      // Bar 0-1 (Cm -> Ab -> Fm7 -> G7b9)
      [0, m(C, 5), 2, 0.94], [2, m(Eb, 5), 2, 0.90], [4, m(G, 5), 4, 0.98], [8, m(Ab, 5), 4, 0.96], [12, m(G, 5), 2, 0.90], [14, m(Eb, 5), 2, 0.88],
      [16, m(F, 5), 4, 0.94], [20, m(Ab, 5), 4, 0.96], [24, m(G, 5), 4, 0.96], [28, m(B, 5), 4, 1.0],
      // Bar 2-3 (Cm/Eb -> Fm -> Ddim7 -> G7 tragic descent & ascent)
      [32, m(C, 6), 4, 1.0], [36, m(G, 5), 2, 0.92], [38, m(Eb, 5), 2, 0.90], [40, m(F, 5), 4, 0.94], [44, m(Ab, 5), 4, 0.96],
      [48, m(Ab, 5), 4, 0.96], [52, m(F, 5), 2, 0.92], [54, m(D, 5), 2, 0.90], [56, m(G, 5), 4, 0.96], [60, m(B, 5), 4, 0.98],
      // Bar 4-5 (B section Soul-Shatter showdown: Abmaj7 -> Bb -> Cm -> Gm/Bb)
      [64, m(C, 6), 4, 0.98], [68, m(Eb, 6), 4, 1.0], [72, m(D, 6), 4, 0.98], [76, m(Bb, 5), 4, 0.94],
      [80, m(C, 6), 6, 1.0], [86, m(Bb, 5), 2, 0.92], [88, m(G, 5), 4, 0.94], [92, m(D, 6), 4, 0.96],
      // Bar 6-7 (Fm9 -> Db Neapolitan -> G7sus4 -> G7b9 blistering harmonic-minor climax)
      [96, m(C, 6), 4, 0.98], [100, m(Ab, 5), 4, 0.96], [104, m(Db, 6), 4, 1.0], [108, m(Ab, 5), 2, 0.94], [110, m(F, 5), 2, 0.92],
      [112, m(G, 5), 2, 0.96], [114, m(Ab, 5), 2, 0.96], [116, m(B, 5), 2, 0.98], [118, m(C, 6), 2, 0.98],
      [120, m(D, 6), 2, 0.98], [122, m(Eb, 6), 2, 1.0], [124, m(F, 6), 2, 1.0], [126, m(B, 6), 2, 1.0],
    ]),
    // Tragic orchestral counterpoint answering the prog lead
    melodyLane('fluteLead', 0.34, -0.22, [
      [0, m(G, 5), 4, 0.84], [4, m(C, 6), 4, 0.88], [8, m(Eb, 6), 4, 0.90], [12, m(C, 6), 4, 0.86],
      [16, m(Ab, 5), 4, 0.86], [20, m(C, 6), 4, 0.88], [24, m(D, 6), 4, 0.92], [28, m(G, 5), 4, 0.88],
      [32, m(Eb, 6), 4, 0.92], [36, m(C, 6), 4, 0.88], [40, m(Ab, 5), 4, 0.88], [44, m(C, 6), 4, 0.90],
      [48, m(F, 6), 4, 0.92], [52, m(D, 6), 4, 0.88], [56, m(D, 6), 4, 0.90], [60, m(G, 5), 4, 0.88],
      [64, m(Eb, 6), 4, 0.92], [68, m(G, 6), 4, 0.94], [72, m(F, 6), 4, 0.94], [76, m(D, 6), 4, 0.90],
      [80, m(Eb, 6), 4, 0.94], [84, m(C, 6), 4, 0.90], [88, m(Bb, 5), 4, 0.90], [92, m(G, 5), 4, 0.88],
      [96, m(Ab, 5), 4, 0.92], [100, m(C, 6), 4, 0.94], [104, m(F, 6), 4, 0.96], [108, m(Db, 6), 4, 0.92],
      [112, m(C, 6), 4, 0.92], [116, m(D, 6), 4, 0.94], [120, m(Eb, 6), 4, 0.96], [124, m(G, 6), 4, 0.98],
    ]),
    // Fateful cathedral requiem bells tolling across all 8 bars
    melodyLane('bell', 0.32, 0.36, [
      [0, m(C, 6), 6, 0.88], [8, m(Ab, 5), 6, 0.84], [16, m(F, 5), 6, 0.86], [24, m(G, 5), 6, 0.88],
      [32, m(Eb, 6), 6, 0.88], [40, m(F, 6), 6, 0.86], [48, m(D, 6), 6, 0.88], [56, m(B, 5), 6, 0.90],
      [64, m(Ab, 6), 6, 0.90], [72, m(Bb, 5), 6, 0.86], [80, m(C, 6), 6, 0.90], [88, m(G, 6), 6, 0.88],
      [96, m(F, 6), 6, 0.90], [104, m(Db, 6), 6, 0.90], [112, m(G, 6), 6, 0.92], [120, m(B, 6), 8, 0.94],
    ]),
    // Relentless prog-metal galloping bass driving the showdown
    bassLane(
      'metalBass',
      0.46,
      0.0,
      RDE_ROOTS,
      [[0, 1, 0.94], [0, 1, 0.78], [0, 1, 0.86], [7, 1, 0.88], [0, 1, 0.92], [0, 1, 0.80], [12, 1, 0.90], [7, 1, 0.86]],
      [[0, 1, 0.96], [0, 1, 0.84], [12, 1, 0.92], [0, 1, 0.84], [7, 1, 0.92], [0, 1, 0.84], [11, 1, 0.90], [12, 1, 0.94]],
    ),
    // Deep orchestral timpani & contrabass pedal weight
    bassLane(
      'warmBass',
      0.34,
      0.0,
      RDE_ROOTS,
      [[0, 8, 0.84], null, null, null, null, null, null, null],
      [[0, 6, 0.88], null, null, null, null, null, [7, 2, 0.78], null],
    ),
  ],
  drums: buildDrums(0.66, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    if (i === 0 && bar % 2 === 0) out.push({ hit: 'C', vel: 0.92 });
    // Thundering timpani & double-kick execution cadence
    if (i === 0 || i === 2 || i === 3 || i === 6 || i === 8 || i === 10 || i === 14 || (bar >= 4 && (i === 9 || i === 12 || i === 15))) {
      out.push({ hit: 'K', vel: i === 0 || i === 6 || i === 8 ? 0.96 : 0.82 });
    }
    // Monumental snare & brass-stab punctuation
    if (i === 4 || i === 12 || (bar % 2 === 1 && i === 14)) {
      out.push({ hit: 'S', vel: i === 14 ? 0.80 : 0.94 });
    }
    // Destined End execution anvil strikes on even-bar downbeats
    if (i === 0 && (bar === 0 || bar === 2 || bar === 4 || bar === 6)) {
      out.push({ hit: 'A', vel: 0.68 });
    }
    if (i % 2 === 0) out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.56 : 0.36 });
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.94 });
    }
    return out;
  }),
};

// ============================================================================
// 27. SANCTUARY_AEGIS_HYMN — 124 BPM, D Lydian / F# Minor Cathedral Hymn
//     Heroic cathedral brass choir + shimmering celesta/bell arpeggios + warm
//     strings + noble snare/timpani cadence for Aegis Sanctuaries, Celestial
//     Spires & Oath-Braziers
// ============================================================================
const SAH_CHORDS = [
  // A section: Radiant D Lydian cathedral hymn (Dmaj7 -> E/D -> F#m7 -> Bm9 -> E/G# -> Aadd9 -> Dmaj7 -> A7sus4)
  [m(D, 3), m(A, 3), m(D, 4), m(Fs, 4)],
  [m(D, 3), m(Gs, 3), m(B, 3), m(E, 4)],
  [m(Fs, 2), m(Cs, 3), m(A, 3), m(E, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(Cs, 4)],
  [m(Gs, 2), m(E, 3), m(B, 3), m(E, 4)],
  [m(A, 2), m(E, 3), m(B, 3), m(Cs, 4)],
  [m(D, 3), m(A, 3), m(Cs, 4), m(Fs, 4)],
  [m(A, 2), m(D, 3), m(E, 3), m(A, 3)],
  // B section: Noble F# minor oath ascent -> Lydian cadence (F#m9 -> Dmaj7 -> E6 -> C#m7 -> Bm7 -> C#7 -> E/G# -> A13)
  [m(Fs, 2), m(Cs, 3), m(Gs, 3), m(A, 3)],
  [m(D, 3), m(A, 3), m(Cs, 4), m(Fs, 4)],
  [m(E, 3), m(B, 3), m(Cs, 4), m(Gs, 4)],
  [m(Cs, 3), m(Gs, 3), m(B, 3), m(E, 4)],
  [m(B, 2), m(Fs, 3), m(A, 3), m(D, 4)],
  [m(Cs, 3), m(Gs, 3), m(B, 3), m(F, 4)],
  [m(Gs, 2), m(E, 3), m(B, 3), m(E, 4)],
  [m(A, 2), m(E, 3), m(Gs, 3), m(Cs, 4)],
];
const SAH_ROOTS = [
  m(D, 2), m(D, 2), m(Fs, 1), m(B, 1), m(Gs, 1), m(A, 1), m(D, 2), m(A, 1),
  m(Fs, 1), m(D, 2), m(E, 2), m(Cs, 2), m(B, 1), m(Cs, 2), m(Gs, 1), m(A, 1),
];

const TRACK_SANCTUARY_AEGIS_HYMN: OstTrack = {
  id: 'sanctuary_aegis_hymn',
  bpm: 124,
  steps: STEPS,
  energy: 0.62,
  reverb: 0.60,
  lanes: [
    // Heroic cathedral brass choir chords with noble rhythmic lift
    chordLane('bellChoir', 0.34, -0.26, SAH_CHORDS, [
      [0, 8, 0.80],
      [8, 6, 0.74],
      [14, 2, 0.64],
    ]),
    // Warm cathedral strings sustain bed
    chordLane('pad', 0.26, 0.24, SAH_CHORDS, [
      [0, 8, 0.74],
      [8, 8, 0.72],
    ]),
    // Shimmering celesta & spire harp Lydian arpeggio cascade
    arpLane(
      'harp',
      0.32,
      -0.34,
      SAH_CHORDS,
      [0, 1, 2, 3, 4, 3, 2, 1],
      [0, 2, 3, 5, 4, 3, 2, 1],
      2,
      0.72,
      1,
    ),
    // Crystalline sanctuary bell arpeggios & spire overtone chimes
    melodyLane('bell', 0.30, 0.34, [
      // Bar 0-1 (Dmaj7 -> E/D -> F#m7 -> Bm9)
      [0, m(D, 6), 4, 0.82], [4, m(Fs, 6), 4, 0.78], [8, m(Gs, 6), 4, 0.84], [12, m(E, 6), 4, 0.76],
      [16, m(Cs, 6), 4, 0.80], [20, m(A, 5), 4, 0.76], [24, m(B, 5), 4, 0.82], [28, m(Fs, 6), 4, 0.80],
      // Bar 2-3 (E/G# -> Aadd9 -> Dmaj7 -> A7sus4)
      [32, m(E, 6), 4, 0.82], [36, m(Gs, 6), 4, 0.80], [40, m(A, 6), 4, 0.84], [44, m(E, 6), 4, 0.78],
      [48, m(Fs, 6), 6, 0.86], [54, m(D, 6), 2, 0.74], [56, m(E, 6), 8, 0.84],
      // Bar 4-5 (F# minor solemn oath: F#m9 -> Dmaj7 -> E6 -> C#m7)
      [64, m(Fs, 6), 4, 0.84], [68, m(Gs, 6), 4, 0.82], [72, m(A, 6), 4, 0.86], [76, m(Fs, 6), 4, 0.80],
      [80, m(Gs, 6), 4, 0.84], [84, m(E, 6), 4, 0.78], [88, m(B, 5), 4, 0.80], [92, m(Gs, 6), 4, 0.82],
      // Bar 6-7 (Bm7 -> C#7 -> E/G# -> A13 radiant return)
      [96, m(D, 6), 4, 0.84], [100, m(Fs, 6), 4, 0.82], [104, m(F, 6), 4, 0.84], [108, m(Cs, 6), 4, 0.80],
      [112, m(Gs, 6), 4, 0.86], [116, m(E, 6), 4, 0.82], [120, m(A, 6), 4, 0.88], [124, m(Cs, 6), 4, 0.82],
    ]),
    // Heroic brass/horn sanctuary hymn lead melody
    melodyLane('lead', 0.34, 0.08, [
      // Bar 0-1 (D Lydian heroic theme)
      [0, m(D, 5), 4, 0.86], [4, m(Fs, 5), 2, 0.82], [6, m(A, 5), 2, 0.84], [8, m(Gs, 5), 4, 0.90], [12, m(E, 5), 4, 0.82],
      [16, m(Fs, 5), 4, 0.86], [20, m(A, 5), 2, 0.84], [22, m(Cs, 6), 2, 0.88], [24, m(B, 5), 6, 0.88], [30, m(A, 5), 2, 0.80],
      // Bar 2-3
      [32, m(Gs, 5), 4, 0.88], [36, m(B, 5), 4, 0.86], [40, m(Cs, 6), 4, 0.90], [44, m(A, 5), 4, 0.84],
      [48, m(A, 5), 4, 0.88], [52, m(Fs, 5), 2, 0.84], [54, m(D, 5), 2, 0.82], [56, m(E, 5), 8, 0.88],
      // Bar 4-5 (F# minor solemn oath elevation)
      [64, m(Fs, 5), 4, 0.90], [68, m(A, 5), 4, 0.88], [72, m(Cs, 6), 4, 0.92], [76, m(A, 5), 4, 0.86],
      [80, m(B, 5), 4, 0.90], [84, m(Gs, 5), 4, 0.86], [88, m(E, 5), 4, 0.84], [92, m(Gs, 5), 4, 0.88],
      // Bar 6-7 (Cathedral resolution back to D Lydian)
      [96, m(A, 5), 4, 0.90], [100, m(B, 5), 4, 0.90], [104, m(Cs, 6), 4, 0.92], [108, m(B, 5), 4, 0.88],
      [112, m(B, 5), 4, 0.90], [116, m(Gs, 5), 4, 0.88], [120, m(A, 5), 4, 0.92], [124, m(Cs, 6), 4, 0.90],
    ]),
    // Warm soaring strings/woodwind harmonic counter-melody
    melodyLane('fluteLead', 0.30, -0.18, [
      [0, m(A, 5), 6, 0.78], [6, m(Fs, 5), 2, 0.74], [8, m(B, 5), 6, 0.80], [14, m(Gs, 5), 2, 0.74],
      [16, m(A, 5), 6, 0.80], [22, m(Fs, 5), 2, 0.76], [24, m(Fs, 5), 8, 0.80],
      [32, m(B, 5), 6, 0.80], [38, m(Gs, 5), 2, 0.76], [40, m(E, 5), 8, 0.80],
      [48, m(Fs, 5), 6, 0.82], [54, m(A, 5), 2, 0.78], [56, m(A, 5), 8, 0.82],
      [64, m(Cs, 6), 4, 0.84], [68, m(B, 5), 4, 0.82], [72, m(A, 5), 4, 0.84], [76, m(Fs, 5), 4, 0.80],
      [80, m(Gs, 5), 4, 0.82], [84, m(B, 5), 4, 0.84], [88, m(Gs, 5), 8, 0.82],
      [96, m(Fs, 5), 4, 0.82], [100, m(D, 6), 4, 0.86], [104, m(Cs, 6), 4, 0.86], [108, m(Gs, 5), 4, 0.82],
      [112, m(E, 6), 4, 0.86], [116, m(B, 5), 4, 0.84], [120, m(Cs, 6), 4, 0.86], [124, m(E, 6), 4, 0.88],
    ]),
    // Warm cathedral cello & timpani-root bass foundation
    bassLane(
      'warmBass',
      0.42,
      0.0,
      SAH_ROOTS,
      [[0, 3, 0.84], null, null, [7, 1, 0.72], [12, 2, 0.78], null, [7, 2, 0.72], null],
      [[0, 2, 0.86], null, [7, 2, 0.76], null, [12, 2, 0.82], null, [7, 1, 0.74], [12, 1, 0.76]],
    ),
  ],
  drums: buildDrums(0.42, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    // Cathedral crash on section entrances
    if (i === 0 && (bar === 0 || bar === 4)) out.push({ hit: 'C', vel: 0.56 });
    // Noble timpani & bass-drum march pulse
    if (i === 0 || i === 6 || i === 8 || (bar % 2 === 1 && i === 14)) {
      out.push({ hit: 'K', vel: i === 0 ? 0.76 : i === 8 ? 0.64 : 0.50 });
    }
    // Ceremonial snare cadence with dignified pickup rolls on phrase endings
    if (i === 4 || i === 12) out.push({ hit: 'S', vel: 0.58 });
    if ((bar === 3 || bar === 7) && (i === 13 || i === 14 || i === 15)) {
      out.push({ hit: 'S', vel: 0.48 + (i - 12) * 0.10 });
    }
    // Sacred brazier/oath anvil strike on major section downbeats
    if (i === 0 && (bar === 0 || bar === 4 || bar === 6)) {
      out.push({ hit: 'A', vel: 0.44 });
    }
    // Crisp ceremonial hi-hat pulse
    if (i % 2 === 0) {
      out.push({ hit: i === 14 && bar % 2 === 1 ? 'O' : 'H', vel: i % 4 === 0 ? 0.40 : 0.24 });
    }
    return out;
  }),
};

// ============================================================================
// 28. ZENITH_STARFALL_CATACLYSM — 156 BPM, E Phrygian Dominant Endgame Boss
//     Rapid arpeggiated synth/strings + aggressive syncopated bell-brass leads +
//     driving progressive bassline + thunderous percussion for Starfall Volleys,
//     Nova Pillars & Endgame Boss Clashes
// ============================================================================
const ZSC_CHORDS = [
  // A section: Relentless E Phrygian Dominant assault (E -> Fmaj7 -> Dm7 -> E7b9 -> Am -> Fmaj7#11 -> G#dim7 -> E)
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(F, 2), m(C, 3), m(E, 3), m(A, 3)],
  [m(D, 3), m(A, 3), m(C, 4), m(F, 4)],
  [m(E, 3), m(B, 3), m(F, 4), m(Gs, 4)],
  [m(A, 2), m(E, 3), m(A, 3), m(C, 4)],
  [m(F, 2), m(C, 3), m(B, 3), m(E, 4)],
  [m(Gs, 2), m(D, 3), m(F, 3), m(B, 3)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  // B section: Starfall Volley & Nova Pillar climax (Cmaj7 -> Dm -> E -> F -> Am9 -> Fmaj7 -> Bdim7 -> E7b9)
  [m(C, 3), m(G, 3), m(B, 3), m(E, 4)],
  [m(D, 3), m(A, 3), m(D, 4), m(F, 4)],
  [m(E, 3), m(B, 3), m(E, 4), m(Gs, 4)],
  [m(F, 2), m(C, 3), m(F, 3), m(A, 3)],
  [m(A, 2), m(E, 3), m(B, 3), m(C, 4)],
  [m(F, 2), m(C, 3), m(E, 3), m(A, 3)],
  [m(B, 2), m(F, 3), m(Gs, 3), m(D, 4)],
  [m(E, 3), m(B, 3), m(F, 4), m(Gs, 4)],
];
const ZSC_ROOTS = [
  m(E, 2), m(F, 1), m(D, 2), m(E, 2), m(A, 1), m(F, 1), m(Gs, 1), m(E, 2),
  m(C, 2), m(D, 2), m(E, 2), m(F, 1), m(A, 1), m(F, 1), m(B, 1), m(E, 2),
];

const TRACK_ZENITH_STARFALL_CATACLYSM: OstTrack = {
  id: 'zenith_starfall_cataclysm',
  bpm: 156,
  steps: STEPS,
  energy: 0.98,
  reverb: 0.48,
  lanes: [
    // Rapid 16th-note E Phrygian Dominant arpeggiated synth/harpsichord storm
    arpLane(
      'harpsichord',
      0.32,
      -0.36,
      ZSC_CHORDS,
      [0, 2, 3, 4, 1, 3, 2, 4],
      [0, 3, 4, 5, 2, 4, 6, 3],
      1,
      0.82,
      1,
    ),
    // High shimmering starfall string/harp cascading counter-arpeggio
    arpLane(
      'harp',
      0.26,
      0.34,
      ZSC_CHORDS,
      [3, null, 4, 2, null, 5, 3, 1],
      [4, 2, 5, 3, 6, 4, 3, 2],
      1,
      0.74,
      1,
    ),
    // Aggressive syncopated bell-brass choir stabs
    chordLane('bellChoir', 0.36, -0.26, ZSC_CHORDS, [
      [0, 4, 0.86],
      [6, 4, 0.80],
      [10, 4, 0.84],
      [14, 2, 0.76],
    ]),
    // Dark cosmic strings sustain pad
    chordLane('pad', 0.24, 0.24, ZSC_CHORDS, [
      [0, 8, 0.72],
      [8, 8, 0.72],
    ]),
    // Aggressive syncopated DM Dokuro E Phrygian Dominant boss lead
    melodyLane('lead', 0.44, 0.08, [
      // Bar 0-1 (E -> Fmaj7 -> Dm7 -> E7b9)
      [0, m(E, 5), 2, 0.94], [2, m(F, 5), 1, 0.86], [3, m(Gs, 5), 3, 0.96], [6, m(B, 5), 2, 0.92],
      [8, m(C, 6), 3, 0.96], [11, m(A, 5), 3, 0.90], [14, m(F, 5), 2, 0.88],
      [16, m(A, 5), 3, 0.94], [19, m(F, 5), 3, 0.90], [22, m(D, 5), 2, 0.88],
      [24, m(Gs, 5), 3, 0.96], [27, m(B, 5), 3, 0.96], [30, m(E, 6), 2, 0.98],
      // Bar 2-3 (Am -> Fmaj7#11 -> G#dim7 -> E syncopated rip)
      [32, m(C, 6), 3, 0.96], [35, m(A, 5), 3, 0.92], [38, m(E, 5), 2, 0.88],
      [40, m(B, 5), 3, 0.96], [43, m(A, 5), 3, 0.92], [46, m(F, 5), 2, 0.90],
      [48, m(Gs, 5), 2, 0.94], [50, m(B, 5), 2, 0.94], [52, m(D, 6), 2, 0.96], [54, m(F, 6), 2, 0.98],
      [56, m(E, 6), 4, 1.0], [60, m(B, 5), 2, 0.92], [62, m(Gs, 5), 2, 0.92],
      // Bar 4-5 (B section: Cmaj7 -> Dm -> E -> F Starfall Volley escalation)
      [64, m(E, 6), 3, 0.98], [67, m(C, 6), 3, 0.94], [70, m(B, 5), 2, 0.92],
      [72, m(D, 6), 3, 0.98], [75, m(F, 6), 3, 1.0], [78, m(D, 6), 2, 0.92],
      [80, m(E, 6), 3, 1.0], [83, m(Gs, 6), 3, 1.0], [86, m(E, 6), 2, 0.94],
      [88, m(F, 6), 4, 1.0], [92, m(C, 6), 2, 0.94], [94, m(A, 5), 2, 0.92],
      // Bar 6-7 (Am9 -> Fmaj7 -> Bdim7 -> E7b9 blistering Phrygian Dominant scalar shred)
      [96, m(B, 5), 3, 0.96], [99, m(C, 6), 3, 0.96], [102, m(E, 6), 2, 0.98],
      [104, m(F, 6), 3, 0.98], [107, m(E, 6), 3, 0.96], [110, m(C, 6), 2, 0.94],
      [112, m(D, 6), 2, 0.96], [114, m(B, 5), 2, 0.94], [116, m(Gs, 5), 2, 0.96], [118, m(F, 5), 2, 0.94],
      [120, m(E, 5), 1, 0.94], [121, m(F, 5), 1, 0.94], [122, m(Gs, 5), 1, 0.96], [123, m(A, 5), 1, 0.96],
      [124, m(B, 5), 1, 0.98], [125, m(C, 6), 1, 0.98], [126, m(D, 6), 1, 1.0], [127, m(E, 6), 1, 1.0],
    ]),
    // Syncopated starfall bell-brass punctuation accents
    melodyLane('bell', 0.28, 0.32, [
      [0, m(E, 6), 4, 0.84], [6, m(Gs, 6), 4, 0.82], [10, m(F, 6), 4, 0.82], [16, m(A, 6), 4, 0.84],
      [24, m(Gs, 6), 4, 0.86], [30, m(E, 6), 4, 0.84], [32, m(C, 6), 4, 0.84], [40, m(B, 6), 4, 0.86],
      [48, m(F, 6), 4, 0.86], [56, m(E, 6), 6, 0.88], [64, m(G, 6), 4, 0.86], [72, m(A, 6), 4, 0.88],
      [80, m(Gs, 6), 4, 0.90], [88, m(F, 6), 4, 0.88], [96, m(E, 6), 4, 0.88], [104, m(A, 6), 4, 0.88],
      [112, m(D, 6), 4, 0.88], [120, m(Gs, 6), 4, 0.90], [124, m(E, 7), 4, 0.92],
    ]),
    // Driving progressive syncopated metal bassline with Phrygian flat-2nd stabs
    bassLane(
      'metalBass',
      0.40,
      0.0,
      ZSC_ROOTS,
      [[0, 1, 0.92], [0, 1, 0.78], [12, 1, 0.88], [0, 1, 0.82], [7, 1, 0.88], [0, 1, 0.80], [1, 1, 0.90], [7, 1, 0.86]],
      [[0, 1, 0.94], [12, 1, 0.86], [0, 1, 0.88], [1, 1, 0.90], [7, 1, 0.90], [0, 1, 0.84], [12, 1, 0.92], [1, 1, 0.92]],
    ),
    // Seismic Nova-Pillar contrabass/sub pedal foundation
    bassLane(
      'warmBass',
      0.30,
      0.0,
      ZSC_ROOTS,
      [[0, 6, 0.82], null, null, null, null, null, [7, 2, 0.74], null],
      [[0, 6, 0.86], null, null, null, null, null, [1, 2, 0.80], null],
    ),
  ],
  drums: buildDrums(0.60, (_s, bar, i) => {
    const out: DrumEvent[] = [];
    // Cataclysmic crash cymbals on 2-bar phrases & section peaks
    if (i === 0 && (bar % 2 === 0 || bar === 7)) out.push({ hit: 'C', vel: 0.88 });
    // Thunderous double-kick progressive pattern with syncopated bursts
    if (
      i === 0 || i === 1 || i === 3 || i === 6 || i === 8 || i === 10 || i === 11 || i === 14
      || (bar >= 4 && (i === 2 || i === 9 || i === 15))
    ) {
      out.push({ hit: 'K', vel: i === 0 || i === 6 || i === 8 ? 0.94 : 0.78 });
    }
    // Aggressive snare backbeats + syncopated offbeat cracks
    if (i === 4 || i === 12 || (bar % 2 === 1 && i === 15)) {
      out.push({ hit: 'S', vel: i === 15 ? 0.78 : 0.92 });
    }
    // Starfall metallic anvil impacts on odd-bar climaxes and section downbeats
    if ((i === 0 && (bar === 0 || bar === 4)) || (i === 6 && (bar === 2 || bar === 6))) {
      out.push({ hit: 'A', vel: 0.64 });
    }
    // Driving 8th-note hi-hat with open-hat accents
    if (i % 2 === 0) {
      out.push({ hit: i === 6 || i === 14 ? 'O' : 'H', vel: i % 4 === 0 ? 0.54 : 0.34 });
    }
    // Blistering progressive drum fills at bars 3 & 7
    if ((bar === 3 || bar === 7) && i >= 10) {
      out.push({ hit: i % 2 === 0 ? 'S' : 'K', vel: 0.92 });
    }
    return out;
  }),
};

export const OST_TRACKS: Record<OstTrackId, OstTrack> = {
  overworld: TRACK_OVERWORLD,
  hollow: TRACK_HOLLOW,
  islands: TRACK_ISLANDS,
  biome_hollows: TRACK_BIOME_HOLLOWS,
  biome_sky: TRACK_BIOME_SKY,
  boss_generic: TRACK_BOSS_GENERIC,
  boss_moonsword_p1: TRACK_MOONSWORD_P1,
  boss_moonsword_p2: TRACK_MOONSWORD_P2,
  boss_tempest_p1: TRACK_TEMPEST_P1,
  boss_tempest_p2: TRACK_TEMPEST_P2,
  boss_solar_p1: TRACK_SOLAR_P1,
  boss_solar_p2: TRACK_SOLAR_P2,
  boss_frost_p1: TRACK_FROST_P1,
  boss_frost_p2: TRACK_FROST_P2,
  boss_void_p1: TRACK_VOID_P1,
  boss_void_p2: TRACK_VOID_P2,
  boss_harrier: TRACK_HARRIER,
  boss_seraph: TRACK_SERAPH,
  boss_abyssal: TRACK_ABYSSAL,
  boss_arbiter: TRACK_ARBITER,
  sky_citadel: TRACK_SKY_CITADEL,
  crucible_trial: TRACK_CRUCIBLE_TRIAL,
};

export const EXPANSION_OST_TRACKS: Record<ExpansionOstTrackId, OstTrack> = {
  sky_citadel_harbor: TRACK_SKY_CITADEL_HARBOR,
  celestial_limit_overture: TRACK_CELESTIAL_LIMIT_OVERTURE,
  citadel_horologium_chime: TRACK_CITADEL_HOROLOGIUM_CHIME,
  requiem_of_destined_end: TRACK_REQUIEM_OF_DESTINED_END,
  sanctuary_aegis_hymn: TRACK_SANCTUARY_AEGIS_HYMN,
  zenith_starfall_cataclysm: TRACK_ZENITH_STARFALL_CATACLYSM,
};

export const ALL_OST_TRACKS: Record<AnyOstTrackId, OstTrack> = {
  ...OST_TRACKS,
  ...EXPANSION_OST_TRACKS,
};

// Expose expansion tracks as non-enumerable lookups on OST_TRACKS so offline PCM
// rendering (`pcmSynth.renderOstTrackPcm`) resolves them directly without altering
// `Object.keys(OST_TRACKS)` (which remains the 22-track core catalog).
Object.defineProperties(OST_TRACKS, {
  sky_citadel_harbor: { value: TRACK_SKY_CITADEL_HARBOR, enumerable: false },
  celestial_limit_overture: { value: TRACK_CELESTIAL_LIMIT_OVERTURE, enumerable: false },
  citadel_horologium_chime: { value: TRACK_CITADEL_HOROLOGIUM_CHIME, enumerable: false },
  requiem_of_destined_end: { value: TRACK_REQUIEM_OF_DESTINED_END, enumerable: false },
  sanctuary_aegis_hymn: { value: TRACK_SANCTUARY_AEGIS_HYMN, enumerable: false },
  zenith_starfall_cataclysm: { value: TRACK_ZENITH_STARFALL_CATACLYSM, enumerable: false },
});
