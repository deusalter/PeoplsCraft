// Verification suite for Wave S2 + S3 + BL3 + BY1 + Wave 3 procedural audio expansion:
// - 12 signature SFX cues (+ upgraded luminous major-9th `waystone_warp`)
// - 6 Limit-Break & Landmark SFX cues (`waybeacon_ignite`, `blade_wave_launch`,
//   `celestial_summon_roar`, `domain_nova_shatter`, `sky_skiff_hum`, `siege_ballista_loose`)
// - 6 Wave BY1 Monumental & Execution SFX cues (`clock_tower_chime`, `war_monument_oath`,
//   `astral_chain_lock`, `execution_verdict_cleave`, `resonance_pulse_boom`, `sanctuary_fountain_shimmer`)
// - 6 Wave 3 Aegis Sanctuary & Zenith Cataclysm SFX cues (`aegis_dome_deploy`, `starfall_volley_impact`,
//   `nova_pillar_eruption`, `phantom_iaido_sever`, `sanctuary_brazier_kindle`, `celestial_spire_resonance`)
// - Wave S3 OST tracks: `sky_citadel` (116 BPM Lydian) & `crucible_trial` (152 BPM gauntlet)
// - Wave BL3 OST tracks: `sky_citadel_harbor` (132 BPM A minor -> C major) &
//   `celestial_limit_overture` (168 BPM D minor / Phrygian dominant symphonic-metal Limit-Break)
// - Wave BY1 OST tracks: `citadel_horologium_chime` (120 BPM G major / E Dorian baroque horologium) &
//   `requiem_of_destined_end` (152 BPM C harmonic minor / Phrygian Nightreign/DM-Dokuro showdown)
// - Wave 3 OST tracks: `sanctuary_aegis_hymn` (124 BPM D Lydian / F# minor cathedral brass & celesta) &
//   `zenith_starfall_cataclysm` (156 BPM E Phrygian Dominant rapid synth/strings & bell-brass cataclysm)
// - Kāla-Nāsa / Nightlord Phase 2 (`boss_void_p2`) cathedral-bell + dark choir-pad ostinato polish
// - Real offline PCM waveform verification (non-silent RMS, peak <= -1 dBFS / <= 0.96 OST / <= 0.98 SFX,
//   zero DC offset, zero NaN/Inf, distinct durations, headroom balance, cooldown safety & clean node teardown)
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SFX_KEYS,
  GameAudio,
  LIMIT_BREAK_SFX_KEYS,
  MONUMENTAL_SFX_KEYS,
  SANCTUARY_ZENITH_SFX_KEYS,
  SFX_KEYS,
  SIGNATURE_SFX_KEYS,
} from '../../src/audio/audio';
import {
  ALL_OST_TRACKS,
  ALL_OST_TRACK_IDS,
  EXPANSION_OST_TRACKS,
  EXPANSION_OST_TRACK_IDS,
  OST_TRACKS,
  OST_TRACK_IDS,
  midiToHz,
  type NoteEvent,
  type OstTrackId,
} from '../../src/audio/ostData';
import { OstPlayer, computeTrackHeadroomGain } from '../../src/audio/ostPlayer';
import { renderOstTrackPcm, renderSfxPcm } from '../../src/audio/pcmSynth';
import { playRichSfx } from '../../src/audio/sfxBank';

interface ParamOp {
  op: 'set' | 'lin' | 'exp' | 'cancel';
  val: number;
  time: number;
}

interface MockParam {
  value: number;
  ops: ParamOp[];
  setValueAtTime(val: number, time: number): MockParam;
  linearRampToValueAtTime(val: number, time: number): MockParam;
  exponentialRampToValueAtTime(val: number, time: number): MockParam;
  cancelScheduledValues(time: number): MockParam;
}

function makeStrictParam(initial = 0): MockParam {
  const param: MockParam = {
    value: initial,
    ops: [],
    setValueAtTime(val, time) {
      assert.ok(
        Number.isFinite(val) && Number.isFinite(time) && time >= 0,
        `non-finite setValueAtTime(${val}, ${time})`,
      );
      param.value = val;
      param.ops.push({ op: 'set', val, time });
      return param;
    },
    linearRampToValueAtTime(val, time) {
      assert.ok(
        Number.isFinite(val) && Number.isFinite(time) && time >= 0,
        `non-finite linearRamp(${val}, ${time})`,
      );
      param.value = val;
      param.ops.push({ op: 'lin', val, time });
      return param;
    },
    exponentialRampToValueAtTime(val, time) {
      assert.ok(
        Number.isFinite(val) && val > 0 && Number.isFinite(time) && time >= 0,
        `invalid exponentialRamp(${val}, ${time}) — WebAudio requires finite value > 0`,
      );
      param.value = val;
      param.ops.push({ op: 'exp', val, time });
      return param;
    },
    cancelScheduledValues(time) {
      assert.ok(Number.isFinite(time) && time >= 0, `invalid cancelScheduledValues(${time})`);
      param.ops.push({ op: 'cancel', val: 0, time });
      return param;
    },
  };
  return param;
}

interface TrackedNode {
  kind: 'dest' | 'gain' | 'osc' | 'noise' | 'filter' | 'shaper' | 'panner' | 'comp' | 'convolver';
  connectedTo: unknown[];
  disconnected: boolean;
  gain?: MockParam;
  frequency?: MockParam;
  Q?: MockParam;
  type?: string;
  started?: number;
  stopped?: number;
  onended?: (() => void) | null;
  connect(target: unknown): unknown;
  disconnect(): void;
}

function createDeterministicMockAudioContext(initialTime = 1.0) {
  const nodes: TrackedNode[] = [];
  const stats = {
    oscillators: 0,
    oscStarts: 0,
    oscStops: 0,
    bufferSources: 0,
    bufferStarts: 0,
    bufferStops: 0,
    disconnects: 0,
  };

  const makeBase = (kind: TrackedNode['kind']): TrackedNode => ({
    kind,
    connectedTo: [],
    disconnected: false,
    connect(target: unknown) {
      this.connectedTo.push(target);
      return target;
    },
    disconnect() {
      this.disconnected = true;
      stats.disconnects++;
    },
  });

  const dest = makeBase('dest');

  const ctx = {
    currentTime: initialTime,
    sampleRate: 44100,
    state: 'running' as AudioContextState,
    destination: dest,
    resume() {
      return Promise.resolve();
    },
    createBuffer(channels: number, length: number, sampleRate: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData(ch: number) {
          return data[ch];
        },
      };
    },
    createGain() {
      const node = { ...makeBase('gain'), gain: makeStrictParam(1) };
      nodes.push(node);
      return node;
    },
    createDynamicsCompressor() {
      const node = {
        ...makeBase('comp'),
        threshold: makeStrictParam(-24),
        ratio: makeStrictParam(12),
      };
      nodes.push(node);
      return node;
    },
    createConvolver() {
      const node = { ...makeBase('convolver'), buffer: null as unknown };
      nodes.push(node);
      return node;
    },
    createOscillator() {
      stats.oscillators++;
      const node: TrackedNode & {
        type: OscillatorType;
        frequency: MockParam;
        detune: MockParam;
        start(when?: number): void;
        stop(when?: number): void;
      } = {
        ...makeBase('osc'),
        type: 'sine',
        frequency: makeStrictParam(440),
        detune: makeStrictParam(0),
        onended: null,
        start(when = 0) {
          assert.ok(Number.isFinite(when) && when >= 0, `invalid osc.start(${when})`);
          this.started = when;
          stats.oscStarts++;
        },
        stop(when = 0) {
          assert.ok(
            Number.isFinite(when) && when > (this.started ?? -1),
            `invalid osc.stop(${when}) <= start(${this.started})`,
          );
          this.stopped = when;
          stats.oscStops++;
        },
      };
      nodes.push(node);
      return node;
    },
    createBufferSource() {
      stats.bufferSources++;
      const node: TrackedNode & {
        buffer: unknown;
        loop: boolean;
        start(when?: number, offset?: number): void;
        stop(when?: number): void;
      } = {
        ...makeBase('noise'),
        buffer: null,
        loop: false,
        onended: null,
        start(when = 0, offset = 0) {
          assert.ok(Number.isFinite(when) && when >= 0, `invalid noise.start(${when})`);
          assert.ok(Number.isFinite(offset) && offset >= 0, `invalid noise.start offset(${offset})`);
          this.started = when;
          stats.bufferStarts++;
        },
        stop(when = 0) {
          assert.ok(
            Number.isFinite(when) && when > (this.started ?? -1),
            `invalid noise.stop(${when}) <= start(${this.started})`,
          );
          this.stopped = when;
          stats.bufferStops++;
        },
      };
      nodes.push(node);
      return node;
    },
    createBiquadFilter() {
      const node = {
        ...makeBase('filter'),
        type: 'lowpass' as BiquadFilterType,
        frequency: makeStrictParam(1000),
        Q: makeStrictParam(1),
      };
      nodes.push(node);
      return node;
    },
    createWaveShaper() {
      const node = {
        ...makeBase('shaper'),
        curve: null as unknown,
        oversample: 'none',
      };
      nodes.push(node);
      return node;
    },
    createStereoPanner() {
      const node = {
        ...makeBase('panner'),
        pan: makeStrictParam(0),
      };
      nodes.push(node);
      return node;
    },
  };

  const noise = ctx.createBuffer(1, 44100, 44100) as unknown as AudioBuffer;

  const fireAllOnEnded = (): number => {
    let fired = 0;
    for (const n of nodes) {
      if (typeof n.onended === 'function') {
        n.onended();
        fired++;
      }
    }
    return fired;
  };

  return {
    ctx: ctx as unknown as AudioContext,
    rawCtx: ctx,
    dest: dest as unknown as AudioNode,
    noise,
    nodes,
    stats,
    fireAllOnEnded,
  };
}

const EXPECTED_SIGNATURE_CUES = [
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

const EXPANSION_6_SFX_CUES = [
  'mount_gallop',
  'echo_summon',
  'wing_flap',
  'trial_wave_horn',
  'waystone_warp',
  'victory_fanfare',
] as const;

const EXPECTED_LIMIT_BREAK_CUES = [
  'waybeacon_ignite',
  'blade_wave_launch',
  'celestial_summon_roar',
  'domain_nova_shatter',
  'sky_skiff_hum',
  'siege_ballista_loose',
] as const;

const EXPECTED_MONUMENTAL_CUES = [
  'clock_tower_chime',
  'war_monument_oath',
  'astral_chain_lock',
  'execution_verdict_cleave',
  'resonance_pulse_boom',
  'sanctuary_fountain_shimmer',
] as const;

const EXPECTED_SANCTUARY_ZENITH_CUES = [
  'aegis_dome_deploy',
  'starfall_volley_impact',
  'nova_pillar_eruption',
  'phantom_iaido_sever',
  'sanctuary_brazier_kindle',
  'celestial_spire_resonance',
] as const;

test('SIGNATURE, LIMIT_BREAK, MONUMENTAL & SANCTUARY_ZENITH SFX keys expose all 30 expansion cues (100 total) while keeping core SFX_KEYS intact at 70', () => {
  assert.deepEqual([...SIGNATURE_SFX_KEYS], [...EXPECTED_SIGNATURE_CUES]);
  assert.deepEqual([...LIMIT_BREAK_SFX_KEYS], [...EXPECTED_LIMIT_BREAK_CUES]);
  assert.deepEqual([...MONUMENTAL_SFX_KEYS], [...EXPECTED_MONUMENTAL_CUES]);
  assert.deepEqual([...SANCTUARY_ZENITH_SFX_KEYS], [...EXPECTED_SANCTUARY_ZENITH_CUES]);
  assert.equal(SFX_KEYS.length, 70, 'core SFX_KEYS length must remain 70 for backward compatibility');
  assert.equal(ALL_SFX_KEYS.length, 100, 'ALL_SFX_KEYS must expose 70 core + 12 signature + 6 limit-break + 6 monumental + 6 sanctuary-zenith cues');
  assert.equal(new Set(ALL_SFX_KEYS).size, 100, 'ALL_SFX_KEYS must contain strictly unique cue names');
  const allSet = new Set<string>(ALL_SFX_KEYS);
  for (const cue of [
    ...EXPANSION_6_SFX_CUES,
    ...EXPECTED_LIMIT_BREAK_CUES,
    ...EXPECTED_MONUMENTAL_CUES,
    ...EXPECTED_SANCTUARY_ZENITH_CUES,
  ]) {
    assert.ok(allSet.has(cue), `ALL_SFX_KEYS must expose expanded cue '${cue}'`);
  }
});

test('All 12 signature SFX cues + upgraded waystone_warp synthesize finite, zero-click, headroom-safe graphs with clean node teardown', () => {
  for (const cue of [...EXPECTED_SIGNATURE_CUES, 'waystone_warp']) {
    const { ctx, dest, noise, nodes, fireAllOnEnded } = createDeterministicMockAudioContext(2.0);
    const handled = playRichSfx(ctx, dest, noise, cue, 1.0, 1.0);
    assert.equal(handled, true, `playRichSfx must handle signature cue '${cue}'`);

    const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    assert.ok(sources.length >= 5, `${cue} expected rich multi-layer synthesis (>=5 sources), got ${sources.length}`);

    for (const src of sources) {
      assert.ok(src.started !== undefined && Number.isFinite(src.started), `${cue} source missing valid start()`);
      assert.ok(
        src.stopped !== undefined && Number.isFinite(src.stopped) && src.stopped > src.started,
        `${cue} source must schedule finite stop() > start()`,
      );
      const dur = src.stopped - src.started;
      assert.ok(dur >= 0.05 && dur <= 3.0, `${cue} source duration ${dur}s out of expected SFX range`);
      assert.ok(src.connectedTo.length > 0, `${cue} source must connect downstream`);

      if (src.frequency) {
        assert.ok(Number.isFinite(src.frequency.value) && src.frequency.value >= 20 && src.frequency.value <= 20000);
        for (const op of src.frequency.ops) {
          assert.ok(Number.isFinite(op.val) && op.val >= 20 && op.val <= 20000, `${cue} freq out of bounds: ${op.val}`);
        }
      }
    }

    const outputGains = nodes.filter((n) => n.kind === 'gain' && n.connectedTo.includes(dest));
    assert.ok(outputGains.length >= 4, `${cue} expected >=4 enveloped output layers`);
    for (const gNode of outputGains) {
      const ops = gNode.gain?.ops ?? [];
      assert.ok(ops.length >= 3, `${cue} output gain must have set -> attack -> decay envelope`);
      assert.equal(ops[0].op, 'set');
      assert.ok(ops[0].val <= 0.001, `${cue} initial gain must start near zero`);
      assert.equal(ops[1].op, 'lin');
      assert.ok(ops[1].val > 0 && ops[1].val <= 0.68, `${cue} peak single-layer gain (${ops[1].val}) must stay headroom-safe`);
      assert.ok(ops[1].time - ops[0].time >= 0.0019, `${cue} attack time must prevent clicks`);
      const tail = ops[ops.length - 1];
      assert.equal(tail.op, 'exp');
      assert.ok(tail.val <= 0.001, `${cue} decay must reach near-silence`);
      assert.ok(tail.time > ops[1].time);
    }

    // Verify clean node teardown when sources finish playing
    const endedCount = fireAllOnEnded();
    assert.ok(endedCount >= 4, `${cue} should register onended cleanup callbacks`);
    for (const gNode of outputGains) {
      assert.equal(gNode.disconnected, true, `${cue} output gain node must disconnect on cleanup`);
    }
  }
});

test('Signature SFX cues encode their distinct acoustic signatures (sweeps, chimes, sub-drops, crackles)', () => {
  // parry_clash: FM steel ring (gain connected to osc.frequency) + sub-bass drop + high sparkle (>3kHz)
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'parry_clash', 1, 1), true);
    const oscs = nodes.filter((n) => n.kind === 'osc');
    assert.ok(oscs.some((o) => (o.frequency?.ops[0]?.val ?? 999) < 200), 'parry_clash needs sub-bass clang');
    assert.ok(oscs.some((o) => (o.frequency?.ops[0]?.val ?? 0) >= 3500), 'parry_clash needs high harmonic sparkle');
    assert.ok(
      nodes.some((n) => n.kind === 'gain' && n.connectedTo.some((t) => oscs.some((o) => o.frequency === t))),
      'parry_clash needs FM metallic ring modulation',
    );
  }

  // perfect_dodge: bandpass aerodynamic whoosh + two-note astral bell chime
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'perfect_dodge', 1, 1), true);
    const bp = nodes.filter((n) => n.kind === 'filter' && n.type === 'bandpass');
    assert.ok(bp.length >= 1, 'perfect_dodge needs band-passed wind whoosh');
    const oscStarts = new Set(nodes.filter((n) => n.kind === 'osc').map((o) => Number((o.started ?? 0).toFixed(3))));
    assert.ok(oscStarts.size >= 3, 'perfect_dodge needs staggered two-note astral chime');
  }

  // ground_slam: resonant tectonic sub + multiple gravel/rock scatter bandpass bursts
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'ground_slam', 1, 1), true);
    const bp = nodes.filter((n) => n.kind === 'filter' && n.type === 'bandpass');
    assert.ok(bp.length >= 3, 'ground_slam needs staggered gravel/rock scatter bandpass bursts');
    const oscs = nodes.filter((n) => n.kind === 'osc');
    assert.ok(oscs.some((o) => (o.frequency?.ops[0]?.val ?? 999) < 110), 'ground_slam needs tectonic low-frequency thump');
  }

  // updraft_rush: upward-sweeping thermal bandpass filter (end freq > start freq)
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'updraft_rush', 1, 1), true);
    const bp = nodes.find((n) => n.kind === 'filter' && n.type === 'bandpass');
    assert.ok(bp && bp.frequency && bp.frequency.ops.length >= 2, 'updraft_rush needs swept bandpass filter');
    assert.ok(bp.frequency.ops[1].val > bp.frequency.ops[0].val * 2, 'updraft_rush filter must sweep sharply upward');
  }

  // thunder_crack: highpass snap + FM crackles + long rolling sub-bass thunder (>1.2s)
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'thunder_crack', 1, 1), true);
    assert.ok(nodes.some((n) => n.kind === 'filter' && n.type === 'highpass'), 'thunder_crack needs highpass voltage snap');
    assert.ok(nodes.some((n) => n.kind === 'filter' && n.type === 'lowpass'), 'thunder_crack needs rolling lowpass thunder');
    const maxEnd = Math.max(...nodes.map((n) => n.stopped ?? 0));
    assert.ok(maxEnd - 1.0 >= 1.3, 'thunder_crack must decay into deep rolling thunder (>1.3s)');
  }

  // legendary_drop: staggered ascending harmonic triad bell fanfare
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'legendary_drop', 1, 1), true);
    const oscs = nodes.filter((n) => n.kind === 'osc');
    assert.ok(oscs.length >= 12, 'legendary_drop needs resonant harmonic triad bell partials');
  }

  // boss_phase_shift: rising brass swell at t=0 followed by delayed sub-drop stinger (>0.3s later)
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'boss_phase_shift', 1, 1), true);
    const oscs = nodes.filter((n) => n.kind === 'osc');
    assert.ok(oscs.some((o) => o.type === 'sawtooth' && (o.started ?? 99) < 1.05), 'boss_phase_shift needs opening brass swell');
    assert.ok(
      oscs.some((o) => (o.frequency?.ops[0]?.val ?? 999) < 85 && (o.started ?? 0) >= 1.35),
      'boss_phase_shift needs delayed sub-drop impact stinger',
    );
  }

  // mount_gallop: rhythmic two-stride earth-thud sub + FM hoof/claw resonance
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'mount_gallop', 1, 1), true);
    const oscs = nodes.filter((n) => n.kind === 'osc');
    const subs = oscs.filter((o) => (o.frequency?.ops[0]?.val ?? 999) < 120);
    assert.ok(subs.length >= 2, 'mount_gallop needs two rhythmic earth-thud sub beats');
    assert.ok(
      subs.some((o) => (o.started ?? 0) >= 1.15),
      'mount_gallop second hoof stride must be staggered in time',
    );
    assert.ok(
      nodes.some((n) => n.kind === 'gain' && n.connectedTo.some((t) => oscs.some((o) => o.frequency === t))),
      'mount_gallop needs FM hoof/claw resonance',
    );
  }

  // echo_summon: upward spirit shimmer sweep + staggered ethereal crystal chimes
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'echo_summon', 1, 1), true);
    const bp = nodes.find((n) => n.kind === 'filter' && n.type === 'bandpass');
    assert.ok(bp && bp.frequency && bp.frequency.ops.length >= 2, 'echo_summon needs swept bandpass shimmer');
    assert.ok(bp.frequency.ops[1].val > bp.frequency.ops[0].val * 2, 'echo_summon spirit shimmer must sweep upward');
    const oscs = nodes.filter((n) => n.kind === 'osc');
    assert.ok(oscs.length >= 9, 'echo_summon needs rich layered crystal chime harmonics');
  }

  // wing_flap: sculpted upward wind-rush bandpass + crisp feathered highpass air-snap lift
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'wing_flap', 1, 1), true);
    assert.ok(nodes.some((n) => n.kind === 'filter' && n.type === 'bandpass'), 'wing_flap needs sculpted bandpass wind-rush');
    assert.ok(nodes.some((n) => n.kind === 'filter' && n.type === 'highpass'), 'wing_flap needs feathered highpass air-snap');
    assert.ok(nodes.some((n) => n.kind === 'filter' && n.type === 'lowpass'), 'wing_flap needs wing-membrane air billow');
  }

  // trial_wave_horn: deep resonant war-horn brass fifth (sawtooth root + fifth) + hammered anvil FM & bell
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'trial_wave_horn', 1, 1), true);
    const oscs = nodes.filter((n) => n.kind === 'osc');
    const saws = oscs.filter((o) => o.type === 'sawtooth');
    assert.ok(saws.length >= 3, 'trial_wave_horn needs layered war-horn brass fifth');
    assert.ok(saws.some((o) => (o.frequency?.ops[0]?.val ?? 999) < 120), 'trial_wave_horn needs deep horn fundamental (~110Hz)');
    assert.ok(
      nodes.some((n) => n.kind === 'gain' && n.connectedTo.some((t) => oscs.some((o) => o.frequency === t))),
      'trial_wave_horn needs FM hammered anvil strike',
    );
  }

  // waystone_warp: luminous crystalline D-Major-9th chord (5 staggered bells) + upward spatial bandpass whoosh
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'waystone_warp', 1, 1), true);
    const bp = nodes.find((n) => n.kind === 'filter' && n.type === 'bandpass');
    assert.ok(bp && bp.frequency && bp.frequency.ops.length >= 2, 'waystone_warp needs sweeping spatial whoosh');
    assert.ok(bp.frequency.ops[1].val > bp.frequency.ops[0].val * 3, 'waystone_warp spatial whoosh must sweep dramatically upward');
    const oscs = nodes.filter((n) => n.kind === 'osc');
    assert.ok(oscs.length >= 16, 'waystone_warp needs full 5-note major-9th crystalline harmonic partials');
  }

  // victory_fanfare: triumphant 4-note heroic ascending brass & cathedral-bell cadence
  {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, 'victory_fanfare', 1, 1), true);
    const saws = nodes.filter((n) => n.kind === 'osc' && n.type === 'sawtooth');
    const distinctStarts = new Set(saws.map((o) => Number((o.started ?? 0).toFixed(2))));
    assert.ok(distinctStarts.size >= 4, `victory_fanfare needs 4-note brass cadence, got ${distinctStarts.size} stages`);
    const maxEnd = Math.max(...nodes.map((n) => n.stopped ?? 0));
    assert.ok(maxEnd - 1.0 >= 1.9, 'victory_fanfare must resolve with long triumphant cathedral-bell tail');
  }
});

test('Signature SFX cues withstand NaN/Infinity/extreme inputs and work through GameAudio.play', () => {
  const extremeCases: readonly [number, number][] = [
    [NaN, NaN],
    [Infinity, -Infinity],
    [0, 0.01],
    [-2, 20],
    [3.5, 4.0],
  ];
  for (const [vol, pitch] of extremeCases) {
    for (const cue of [...EXPECTED_SIGNATURE_CUES, 'waystone_warp']) {
      const { ctx, dest, noise } = createDeterministicMockAudioContext(0.5);
      assert.equal(playRichSfx(ctx, dest, noise, cue, vol, pitch), true);
    }
  }

  // Verify GameAudio.play dispatches all signature cues cleanly via playRichSfx
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const mock = createDeterministicMockAudioContext(0.25);
  (globalThis as Record<string, unknown>).window = {
    AudioContext: function MockAudioContextCtor() {
      return mock.ctx;
    },
  };
  try {
    const audio = new GameAudio();
    audio.unlock();
    assert.ok(audio.ctx, 'GameAudio should initialize with mock AudioContext');
    for (const cue of [...EXPECTED_SIGNATURE_CUES, 'waystone_warp']) {
      const before = mock.nodes.length;
      audio.play(cue, 0.9, 1.0);
      assert.ok(mock.nodes.length > before, `GameAudio.play('${cue}') must schedule audio nodes`);
    }
    // Verify GameAudio.setMood routes sky_citadel and crucible_trial cleanly to OstPlayer
    audio.setMood('sky_citadel');
    audio.update();
    audio.setMood('crucible_trial');
    audio.update();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});

test('Kāla-Nāsa / Nightlord Phase 2 (boss_void_p2) adds eerie cathedral-bell + dark choir-pad ostinato within safe headroom', () => {
  const track = OST_TRACKS.boss_void_p2;
  assert.ok(track, 'boss_void_p2 must exist');
  assert.equal(track.steps, 128);
  assert.ok(track.bpm > OST_TRACKS.boss_void_p1.bpm, 'Phase 2 BPM must exceed Phase 1');
  assert.ok(track.energy > OST_TRACKS.boss_void_p1.energy, 'Phase 2 energy must exceed Phase 1');

  const bellLanes = track.lanes.filter((l) => l.voice === 'bell');
  const padLanes = track.lanes.filter((l) => l.voice === 'pad');
  const choirLanes = track.lanes.filter((l) => l.voice === 'bellChoir');

  assert.ok(bellLanes.length >= 1, 'boss_void_p2 must include an eerie cathedral-bell ostinato lane');
  assert.ok(padLanes.length >= 1, 'boss_void_p2 must include a dark choir-pad ostinato lane');
  assert.ok(choirLanes.length >= 1, 'boss_void_p2 must retain its gothic bellChoir organ lane');

  // Verify rich active notes on the new bell & pad ostinato lanes
  const countLaneNotes = (lane: (typeof track.lanes)[number]): number => {
    let n = 0;
    for (const cell of lane.steps) {
      if (!cell) continue;
      const list: ReadonlyArray<NoteEvent> = Array.isArray(cell) ? cell : [cell as NoteEvent];
      for (const ev of list) {
        assert.ok(Number.isFinite(ev.midi) && ev.midi >= 24 && ev.midi <= 108);
        const hz = midiToHz(ev.midi);
        assert.ok(Number.isFinite(hz) && hz >= 30 && hz <= 4500);
        assert.ok(Number.isFinite(ev.dur) && ev.dur > 0 && ev.dur <= 32);
        assert.ok(Number.isFinite(ev.vel) && ev.vel > 0 && ev.vel <= 1);
        n++;
      }
    }
    return n;
  };
  assert.ok(countLaneNotes(bellLanes[0]) >= 24, 'cathedral-bell ostinato should toll across all 8 bars');
  assert.ok(countLaneNotes(padLanes[0]) >= 48, 'dark choir-pad ostinato should voice chords across all 8 bars');

  // Headroom-safe total lane gain & automatic bus RMS scaling
  const totalLaneGain = track.lanes.reduce((acc, l) => acc + l.gain, 0);
  assert.ok(totalLaneGain <= 3.8, `boss_void_p2 total lane gain (${totalLaneGain.toFixed(2)}) must stay headroom-safe`);
  assert.ok(track.drums.gain <= 0.9, `boss_void_p2 drums gain (${track.drums.gain}) must stay headroom-safe`);

  assert.equal(computeTrackHeadroomGain(6), 1.0, '4-6 lane tracks stay at unity gain');
  const denseScale = computeTrackHeadroomGain(track.lanes.length);
  assert.ok(denseScale > 0.7 && denseScale < 1.0, `8-lane track should attenuate clean bus safely (got ${denseScale})`);

  // Play all 128 steps of boss_void_p2 through OstPlayer and assert clean WebAudio invariants + teardown
  const { ctx, rawCtx, dest, noise, stats } = createDeterministicMockAudioContext(0.05);
  const player = new OstPlayer(ctx, dest, noise);
  player.setTrack('boss_void_p2');
  const stepSec = 60 / (track.bpm * 4);
  let clock = 0.05;
  const ticks = Math.ceil((stepSec * 128) / 0.03);
  for (let i = 0; i < ticks; i++) {
    clock += 0.03;
    rawCtx.currentTime = clock;
    player.update(clock);
  }
  assert.ok(stats.oscillators >= 160, `expected rich oscillator playback across 128 steps of boss_void_p2, got ${stats.oscillators}`);
  assert.equal(stats.oscStarts, stats.oscStops, 'every OST oscillator started must schedule a stop');
  assert.equal(stats.bufferStarts, stats.bufferStops, 'every OST drum noise burst started must schedule a stop');

  player.setTrack(null);
  for (let i = 0; i < 20; i++) {
    clock += 0.04;
    rawCtx.currentTime = clock;
    player.update(clock);
  }
  assert.ok(stats.disconnects >= 1, 'stopping boss_void_p2 must fade out and disconnect its bus cleanly');
});

test('All 6 new/upgraded signature SFX cues render valid non-clipping PCM with zero DC offset, zero NaN/Inf, and distinct durations', () => {
  const durations: number[] = [];
  for (const cue of EXPANSION_6_SFX_CUES) {
    const pcm = renderSfxPcm(cue, { sampleRate: 22050, vol: 1.0, pitch: 1.0 });
    assert.equal(pcm.handled, true, `renderSfxPcm must handle '${cue}'`);
    assert.ok(pcm.samples.length > 2205, `'${cue}' PCM buffer too short (${pcm.samples.length} samples)`);
    assert.ok(pcm.rms >= 0.015, `'${cue}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent`);
    assert.ok(pcm.peak > 0.05 && pcm.peak <= 0.98, `'${cue}' peak (${pcm.peak.toFixed(4)}) must stay <= 0.98`);
    assert.ok(pcm.rawPeak <= 0.98, `'${cue}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay cleanly non-clipping <= 0.98`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${cue}' DC offset (${pcm.dcOffset.toFixed(6)}) must be near zero`);
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${cue}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 0.980001, `'${cue}' sample[${i}] exceeds 0.98 clamp (${s})`);
    }
    durations.push(pcm.durationSec);
  }

  // Verify every one of the 6 cues has a meaningfully distinct duration (rounded to 50ms buckets)
  const sortedDurs = [...durations].sort((a, b) => a - b);
  for (let i = 1; i < sortedDurs.length; i++) {
    assert.ok(
      sortedDurs[i] - sortedDurs[i - 1] >= 0.08,
      `expected distinct durations across the 6 signature SFX cues, got ${sortedDurs.map((d) => d.toFixed(3)).join(', ')}`,
    );
  }
});

test('New OST tracks sky_citadel (116 BPM Lydian) and crucible_trial (152 BPM gauntlet) render headroom-safe PCM <= 0.96 with full multi-voice instrumentation', () => {
  const sky = OST_TRACKS.sky_citadel;
  const crucible = OST_TRACKS.crucible_trial;
  assert.ok(sky, 'sky_citadel OST track must exist');
  assert.ok(crucible, 'crucible_trial OST track must exist');

  // Verify sky_citadel musical & instrumentation spec
  assert.equal(sky.bpm, 116, 'sky_citadel must run at ~116 BPM');
  assert.equal(sky.steps, 128);
  const skyVoices = new Set(sky.lanes.map((l) => l.voice));
  assert.ok(skyVoices.has('harp'), 'sky_citadel needs crystalline harp arpeggios');
  assert.ok(skyVoices.has('pad') && skyVoices.has('bellChoir'), 'sky_citadel needs shimmering airy choir pads');
  assert.ok(skyVoices.has('bell'), 'sky_citadel needs silver wind-chime harmonics');
  assert.ok(skyVoices.has('fluteLead'), 'sky_citadel needs heroic soaring melody');
  assert.ok(sky.lanes.length >= 7, 'sky_citadel must engage multi-lane headroom balancing');

  // Verify crucible_trial musical & instrumentation spec
  assert.equal(crucible.bpm, 152, 'crucible_trial must run at 152 BPM');
  assert.equal(crucible.steps, 128);
  assert.ok(crucible.energy > sky.energy, 'crucible_trial combat energy must exceed sky_citadel exploration energy');
  const crcVoices = new Set(crucible.lanes.map((l) => l.voice));
  assert.ok(crcVoices.has('harpsichord'), 'crucible_trial needs fierce staccato baroque ostinato');
  assert.ok(crcVoices.has('bellChoir'), 'crucible_trial needs cathedral organ chords');
  assert.ok(crcVoices.has('lead') && crcVoices.has('bell'), 'crucible_trial needs relentless bell-accented boss-rush lead');
  assert.ok(crcVoices.has('metalBass'), 'crucible_trial needs driving combat bass');
  assert.ok(crucible.lanes.length >= 7, 'crucible_trial must engage multi-lane headroom balancing');

  // Verify automatic computeTrackHeadroomGain attenuation (< 1.0 for 7-lane arrangements)
  const skyGain = computeTrackHeadroomGain(sky.lanes.length);
  const crcGain = computeTrackHeadroomGain(crucible.lanes.length);
  assert.ok(skyGain > 0.7 && skyGain < 1.0, `sky_citadel headroom gain (${skyGain}) must attenuate cleanly`);
  assert.ok(crcGain > 0.7 && crcGain < 1.0, `crucible_trial headroom gain (${crcGain}) must attenuate cleanly`);

  // Render full 128-step PCM waveforms for both tracks and verify zero clipping, RMS, DC, and finite samples
  for (const id of ['sky_citadel', 'crucible_trial'] as const) {
    const pcm = renderOstTrackPcm(id, { sampleRate: 22050, steps: 128 });
    assert.equal(pcm.handled, true, `renderOstTrackPcm must render '${id}'`);
    assert.ok(pcm.samples.length > 22050 * 8, `'${id}' full 128-step render should exceed 8 seconds`);
    assert.ok(pcm.rms >= 0.025, `'${id}' RMS (${pcm.rms.toFixed(4)}) must be rich and non-silent`);
    assert.ok(pcm.peak > 0.1 && pcm.peak <= 0.96, `'${id}' peak (${pcm.peak.toFixed(4)}) must stay cleanly <= 0.96`);
    assert.ok(pcm.rawPeak <= 0.96, `'${id}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay cleanly non-clipping <= 0.96`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${id}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    assert.equal(pcm.headroomGain, computeTrackHeadroomGain(OST_TRACKS[id].lanes.length));
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${id}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 0.960001, `'${id}' sample[${i}] exceeds 0.96 ceiling (${s})`);
    }
  }
});

test('All 22 OST tracks and all 70 core SFX_KEYS remain intact and headroom-safe', () => {
  assert.equal(OST_TRACK_IDS.length, 22);
  for (const id of OST_TRACK_IDS) {
    const track = OST_TRACKS[id];
    assert.ok(track, `missing OST track ${id}`);
    const laneGainSum = track.lanes.reduce((acc, l) => acc + l.gain, 0);
    assert.ok(laneGainSum > 0 && laneGainSum <= 4.1, `${id} lane gain sum (${laneGainSum.toFixed(2)}) out of headroom bounds`);
    for (const lane of track.lanes) {
      assert.ok(lane.gain > 0 && lane.gain <= 1.0, `${id}/${lane.voice} gain out of range`);
    }
  }

  for (const key of SFX_KEYS) {
    const { ctx, dest, noise, nodes } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, key, 1.0, 1.0), true, `core SFX '${key}' regressed`);
    const outputGains = nodes.filter((n) => n.kind === 'gain' && n.connectedTo.includes(dest));
    for (const g of outputGains) {
      const peak = g.gain?.ops[1]?.val ?? 0;
      assert.ok(peak > 0 && peak <= 0.72, `core SFX '${key}' gain (${peak}) exceeds safe headroom`);
    }
  }
});

// ============================================================================
// Wave BL3: DM-Dokuro OST Expansion & Limit-Break / Landmark SFX Verification
// ============================================================================

test('Wave BL3, BY1 & Wave 3 expansion OST tracks (28 total) have valid multi-voice data and synthesize clean PCM via pcmSynth.ts', () => {
  assert.deepEqual([...EXPANSION_OST_TRACK_IDS], [
    'sky_citadel_harbor',
    'celestial_limit_overture',
    'citadel_horologium_chime',
    'requiem_of_destined_end',
    'sanctuary_aegis_hymn',
    'zenith_starfall_cataclysm',
  ]);
  assert.equal(ALL_OST_TRACK_IDS.length, 28, 'ALL_OST_TRACK_IDS must expose 22 core + 6 expansion OST tracks');
  assert.equal(new Set(ALL_OST_TRACK_IDS).size, 28, 'ALL_OST_TRACK_IDS must be strictly unique');

  const harbor = EXPANSION_OST_TRACKS.sky_citadel_harbor;
  const overture = EXPANSION_OST_TRACKS.celestial_limit_overture;
  assert.ok(harbor && ALL_OST_TRACKS.sky_citadel_harbor === harbor, 'sky_citadel_harbor must exist in OST registries');
  assert.ok(overture && ALL_OST_TRACKS.celestial_limit_overture === overture, 'celestial_limit_overture must exist in OST registries');

  // Verify sky_citadel_harbor musical & instrumentation spec
  assert.equal(harbor.id, 'sky_citadel_harbor');
  assert.equal(harbor.bpm, 132, 'sky_citadel_harbor must run at ~132 BPM');
  assert.equal(harbor.steps, 128);
  assert.ok(harbor.energy > 0.45 && harbor.energy < 0.72, `sky_citadel_harbor energy (${harbor.energy}) should sit in heroic harbor range`);
  const harborVoices = new Set(harbor.lanes.map((l) => l.voice));
  assert.ok(harborVoices.has('harpsichord'), 'sky_citadel_harbor needs soaring baroque harpsichord');
  assert.ok(harborVoices.has('lead'), 'sky_citadel_harbor needs warm heroic brass lead');
  assert.ok(harborVoices.has('bell'), 'sky_citadel_harbor needs airy bell arpeggios');
  assert.ok(harborVoices.has('warmBass'), 'sky_citadel_harbor needs buoyant harmonic bass');
  assert.ok(harbor.lanes.length >= 7, 'sky_citadel_harbor must provide rich multi-voice orchestration');

  // Verify celestial_limit_overture musical & instrumentation spec
  assert.equal(overture.id, 'celestial_limit_overture');
  assert.equal(overture.bpm, 168, 'celestial_limit_overture must run at 168 BPM');
  assert.equal(overture.steps, 128);
  assert.ok(overture.energy >= 0.95 && overture.energy <= 1.0, `celestial_limit_overture energy (${overture.energy}) must reflect apex climax`);
  assert.ok(overture.energy > harbor.energy, 'celestial_limit_overture energy must exceed sky_citadel_harbor');
  const overtureVoices = new Set(overture.lanes.map((l) => l.voice));
  assert.ok(overtureVoices.has('metalBass') && overtureVoices.has('warmBass'), 'celestial_limit_overture needs pipe-organ pedal + metal bass');
  assert.ok(overtureVoices.has('harpsichord'), 'celestial_limit_overture needs driving 16th-note baroque ostinato');
  assert.ok(overtureVoices.has('lead') && overtureVoices.has('fluteLead'), 'celestial_limit_overture needs soaring lead + counterpoint');
  assert.ok(overtureVoices.has('bellChoir') && overtureVoices.has('pad'), 'celestial_limit_overture needs choral harmonic swells');
  assert.ok(overture.lanes.length >= 8, 'celestial_limit_overture must engage full 8-lane symphonic-metal arrangement');

  // Validate per-note MIDI/Hz/dur/vel bounds, note density, drum density, and headroom gain sum on both tracks
  for (const id of EXPANSION_OST_TRACK_IDS) {
    const track = ALL_OST_TRACKS[id];
    assert.equal(track.drums.steps.length, 128);
    assert.ok(track.drums.gain > 0 && track.drums.gain <= 0.9);
    const laneGainSum = track.lanes.reduce((acc, l) => acc + l.gain, 0);
    assert.ok(laneGainSum > 0 && laneGainSum <= 3.8, `${id} total lane gain (${laneGainSum.toFixed(2)}) must stay headroom-safe`);

    let noteCount = 0;
    for (const lane of track.lanes) {
      assert.equal(lane.steps.length, 128);
      assert.ok(lane.gain > 0 && lane.gain <= 1.0);
      assert.ok(lane.pan >= -1 && lane.pan <= 1);
      for (const cell of lane.steps) {
        if (!cell) continue;
        const list: ReadonlyArray<NoteEvent> = Array.isArray(cell) ? cell : [cell as NoteEvent];
        for (const ev of list) {
          noteCount++;
          assert.ok(ev.midi >= 24 && ev.midi <= 108, `${id}/${lane.voice} MIDI out of bounds (${ev.midi})`);
          const hz = midiToHz(ev.midi);
          assert.ok(Number.isFinite(hz) && hz >= 30 && hz <= 4500, `${id}/${lane.voice} Hz out of bounds (${hz})`);
          assert.ok(ev.dur > 0 && ev.dur <= 32, `${id}/${lane.voice} invalid dur (${ev.dur})`);
          assert.ok(ev.vel > 0 && ev.vel <= 1, `${id}/${lane.voice} invalid vel (${ev.vel})`);
        }
      }
    }
    assert.ok(noteCount >= 220, `${id} expected dense multi-voice composition (>=220 notes), got ${noteCount}`);

    let drumCount = 0;
    for (const hits of track.drums.steps) {
      if (!hits) continue;
      for (const h of hits) {
        drumCount++;
        assert.ok(h.vel > 0 && h.vel <= 1);
      }
    }
    assert.ok(drumCount >= 48, `${id} expected active percussion (>=48 hits), got ${drumCount}`);

    // Synthesize real offline PCM waveform through pcmSynth.ts and verify finite non-silent non-clipping audio
    const pcm = renderOstTrackPcm(id, { sampleRate: 22050, steps: 128 });
    assert.equal(pcm.handled, true, `renderOstTrackPcm must render '${id}'`);
    assert.ok(pcm.samples.length > 22050 * 8, `'${id}' full 128-step PCM should exceed 8 seconds`);
    assert.ok(pcm.rms > 0.01 && pcm.rms >= 0.025, `'${id}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent (> 0.01)`);
    assert.ok(pcm.peak > 0.1 && pcm.peak <= 1.0 && pcm.peak <= 0.96, `'${id}' peak (${pcm.peak.toFixed(4)}) must stay <= 0.96`);
    assert.ok(pcm.rawPeak <= 0.96, `'${id}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay non-clipping <= 0.96`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${id}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    assert.equal(pcm.headroomGain, computeTrackHeadroomGain(track.lanes.length));
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${id}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 1.0, `'${id}' sample[${i}] exceeds 1.0 (${s})`);
    }
  }

  // Verify OstPlayer plays both expansion tracks cleanly with matched start/stop and bus teardown
  const { ctx, rawCtx, dest, noise, stats } = createDeterministicMockAudioContext(0.05);
  const player = new OstPlayer(ctx, dest, noise);
  let clock = 0.05;
  for (const id of EXPANSION_OST_TRACK_IDS) {
    rawCtx.currentTime = clock;
    player.setTrack(id);
    assert.equal(player.currentTrack, id);
    const oscBefore = stats.oscillators;
    const stepSec = 60 / (ALL_OST_TRACKS[id].bpm * 4);
    const ticks = Math.ceil((stepSec * 64) / 0.03);
    for (let i = 0; i < ticks; i++) {
      clock += 0.03;
      rawCtx.currentTime = clock;
      player.update(clock);
    }
    assert.ok(stats.oscillators - oscBefore >= 64, `${id} should schedule rich oscillators via OstPlayer`);
  }
  assert.equal(stats.oscStarts, stats.oscStops);
  assert.equal(stats.bufferStarts, stats.bufferStops);
  player.setTrack(null);
  for (let i = 0; i < 20; i++) {
    clock += 0.04;
    rawCtx.currentTime = clock;
    player.update(clock);
  }
  assert.ok(stats.disconnects >= 2, 'stopping expansion OST tracks must disconnect buses cleanly');
});

test('All 6 Wave BL3 Limit-Break & Landmark SFX synthesize valid non-silent PCM (zero NaN/Inf) and clean WebAudio graphs + GameAudio helpers', () => {
  const durations: number[] = [];

  for (const cue of EXPECTED_LIMIT_BREAK_CUES) {
    // 1. Strict WebAudio graph & teardown check
    const { ctx, dest, noise, nodes, fireAllOnEnded } = createDeterministicMockAudioContext(2.0);
    assert.equal(playRichSfx(ctx, dest, noise, cue, 1.0, 1.0), true, `playRichSfx must handle '${cue}'`);

    const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    assert.ok(sources.length >= 6, `${cue} expected rich multi-layer synthesis (>=6 sources), got ${sources.length}`);
    for (const src of sources) {
      assert.ok(src.started !== undefined && Number.isFinite(src.started));
      assert.ok(src.stopped !== undefined && Number.isFinite(src.stopped) && src.stopped > src.started);
      const dur = src.stopped - src.started;
      assert.ok(dur >= 0.05 && dur <= 3.0, `${cue} source duration ${dur}s out of expected SFX range`);
      assert.ok(src.connectedTo.length > 0);
    }

    const outputGains = nodes.filter((n) => n.kind === 'gain' && n.connectedTo.includes(dest));
    assert.ok(outputGains.length >= 5, `${cue} expected >=5 enveloped output layers`);
    for (const gNode of outputGains) {
      const ops = gNode.gain?.ops ?? [];
      assert.ok(ops.length >= 3, `${cue} output gain must have set -> attack -> decay envelope`);
      assert.equal(ops[0].op, 'set');
      assert.ok(ops[0].val <= 0.001);
      assert.equal(ops[1].op, 'lin');
      assert.ok(ops[1].val > 0 && ops[1].val <= 0.55, `${cue} peak single-layer gain (${ops[1].val}) must stay headroom-safe`);
      assert.ok(ops[1].time - ops[0].time >= 0.0019);
      const tail = ops[ops.length - 1];
      assert.equal(tail.op, 'exp');
      assert.ok(tail.val <= 0.001);
      assert.ok(tail.time > ops[1].time);
    }

    assert.ok(fireAllOnEnded() >= 5, `${cue} should register onended cleanup callbacks`);
    for (const gNode of outputGains) {
      assert.equal(gNode.disconnected, true, `${cue} output gain node must disconnect on cleanup`);
    }

    // 2. Extreme parameter resilience (NaN / Inf / out-of-range)
    for (const [vol, pitch] of [[NaN, NaN], [Infinity, -Infinity], [0, 0.01], [-2, 18], [3.0, 4.0]] as const) {
      const ex = createDeterministicMockAudioContext(0.5);
      assert.equal(playRichSfx(ex.ctx, ex.dest, ex.noise, cue, vol, pitch), true);
    }

    // 3. Offline PCM synthesis verification via pcmSynth.ts
    const pcm = renderSfxPcm(cue, { sampleRate: 22050, vol: 1.0, pitch: 1.0 });
    assert.equal(pcm.handled, true, `renderSfxPcm must handle '${cue}'`);
    assert.ok(pcm.samples.length > 2205, `'${cue}' PCM buffer too short (${pcm.samples.length} samples)`);
    assert.ok(pcm.rms > 0.01 && pcm.rms >= 0.015, `'${cue}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent`);
    assert.ok(pcm.peak > 0.05 && pcm.peak <= 0.98, `'${cue}' peak (${pcm.peak.toFixed(4)}) must stay <= 0.98`);
    assert.ok(pcm.rawPeak <= 0.98, `'${cue}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay non-clipping <= 0.98`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${cue}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${cue}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 0.980001, `'${cue}' sample[${i}] exceeds 0.98 clamp (${s})`);
    }
    durations.push(pcm.durationSec);
  }

  // Verify all 6 cues have meaningfully distinct durations
  const sortedDurs = [...durations].sort((a, b) => a - b);
  for (let i = 1; i < sortedDurs.length; i++) {
    assert.ok(
      sortedDurs[i] - sortedDurs[i - 1] >= 0.08,
      `expected distinct durations across the 6 BL3 SFX cues, got ${sortedDurs.map((d) => d.toFixed(3)).join(', ')}`,
    );
  }

  // 4. Verify GameAudio typed helper methods & new Mood routing
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const mock = createDeterministicMockAudioContext(0.25);
  (globalThis as Record<string, unknown>).window = {
    AudioContext: function MockAudioContextCtor() {
      return mock.ctx;
    },
  };
  try {
    const audio = new GameAudio();
    audio.unlock();
    const helpers: ReadonlyArray<() => void> = [
      () => audio.playWaybeaconIgnite(0.9, 1.0),
      () => audio.playBladeWaveLaunch(0.9, 1.0),
      () => audio.playCelestialSummonRoar(0.9, 1.0),
      () => audio.playDomainNovaShatter(0.9, 1.0),
      () => audio.playSkySkiffHum(0.9, 1.0),
      () => audio.playSiegeBallistaLoose(0.9, 1.0),
    ];
    for (const invoke of helpers) {
      const before = mock.nodes.length;
      invoke();
      assert.ok(mock.nodes.length > before, 'GameAudio helper must schedule audio nodes');
    }

    audio.setMood('sky_citadel_harbor');
    audio.update();
    audio.setMood('celestial_limit_overture');
    audio.update();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});

// ============================================================================
// Wave BY1: OST & SFX Audio Expansion Wave 2 Verification (26 OST, 94 SFX)
// ============================================================================

test('Wave BY1 OST tracks citadel_horologium_chime (120 BPM) & requiem_of_destined_end (152 BPM) meet orchestration specs and all 26 OST tracks synthesize valid finite non-clipping PCM', () => {
  const horologium = EXPANSION_OST_TRACKS.citadel_horologium_chime;
  const requiem = EXPANSION_OST_TRACKS.requiem_of_destined_end;
  assert.ok(horologium && ALL_OST_TRACKS.citadel_horologium_chime === horologium, 'citadel_horologium_chime must exist in OST registries');
  assert.ok(requiem && ALL_OST_TRACKS.requiem_of_destined_end === requiem, 'requiem_of_destined_end must exist in OST registries');

  // Verify citadel_horologium_chime musical & instrumentation spec
  assert.equal(horologium.id, 'citadel_horologium_chime');
  assert.equal(horologium.bpm, 120, 'citadel_horologium_chime must run at 120 BPM');
  assert.equal(horologium.steps, 128);
  assert.ok(horologium.energy >= 0.45 && horologium.energy <= 0.65, `citadel_horologium_chime energy (${horologium.energy}) must sit in majestic hub range`);
  const horoVoices = new Set(horologium.lanes.map((l) => l.voice));
  assert.ok(horoVoices.has('bell') && horoVoices.has('bellChoir'), 'citadel_horologium_chime needs cathedral bells & sanctuary choir');
  assert.ok(horoVoices.has('harp') && horoVoices.has('piano'), 'citadel_horologium_chime needs baroque celesta/harp arpeggio & melody');
  assert.ok(horoVoices.has('warmBass'), 'citadel_horologium_chime needs warm cello ostinato');
  assert.ok(horologium.lanes.length >= 7, 'citadel_horologium_chime must provide rich 7+ voice orchestration');

  // Verify requiem_of_destined_end musical & instrumentation spec
  assert.equal(requiem.id, 'requiem_of_destined_end');
  assert.equal(requiem.bpm, 152, 'requiem_of_destined_end must run at 152 BPM');
  assert.equal(requiem.steps, 128);
  assert.ok(requiem.energy >= 0.92 && requiem.energy <= 1.0, `requiem_of_destined_end energy (${requiem.energy}) must reflect showdown climax`);
  assert.ok(requiem.energy > horologium.energy, 'requiem_of_destined_end energy must exceed citadel_horologium_chime');
  const reqVoices = new Set(requiem.lanes.map((l) => l.voice));
  assert.ok(reqVoices.has('bellChoir') && reqVoices.has('pad'), 'requiem_of_destined_end needs dramatic orchestral choir & brass stabs');
  assert.ok(reqVoices.has('lead') && reqVoices.has('fluteLead'), 'requiem_of_destined_end needs soaring prog lead & counterpoint');
  assert.ok(reqVoices.has('metalBass') && reqVoices.has('warmBass'), 'requiem_of_destined_end needs thundering low-end timpani & metal bass');
  assert.ok(reqVoices.has('harpsichord') && reqVoices.has('bell'), 'requiem_of_destined_end needs baroque ostinato & fateful bells');
  assert.ok(requiem.lanes.length >= 8, 'requiem_of_destined_end must engage full 8-lane orchestral showdown arrangement');

  // Verify ALL 28 OST tracks render valid, finite, non-silent, non-clipping PCM waveforms
  assert.equal(ALL_OST_TRACK_IDS.length, 28);
  for (const id of ALL_OST_TRACK_IDS) {
    const pcm = renderOstTrackPcm(id, { sampleRate: 11025, steps: 64 });
    assert.equal(pcm.handled, true, `renderOstTrackPcm must render '${id}'`);
    assert.ok(pcm.samples.length > 11025 * 2, `'${id}' PCM buffer too short (${pcm.samples.length} samples)`);
    assert.ok(pcm.rms >= 0.015, `'${id}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent`);
    assert.ok(pcm.peak > 0.05 && pcm.peak <= 0.96, `'${id}' peak (${pcm.peak.toFixed(4)}) must stay <= 0.96`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${id}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${id}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 0.960001, `'${id}' sample[${i}] exceeds 0.96 ceiling (${s})`);
    }
  }
});

test('All 6 Wave BY1 Monumental & Execution SFX (94 total) synthesize valid finite non-silent PCM, clean WebAudio graphs & GameAudio helpers', () => {
  const durations: number[] = [];

  for (const cue of EXPECTED_MONUMENTAL_CUES) {
    // 1. Strict WebAudio graph & teardown check
    const { ctx, dest, noise, nodes, fireAllOnEnded } = createDeterministicMockAudioContext(2.0);
    assert.equal(playRichSfx(ctx, dest, noise, cue, 1.0, 1.0), true, `playRichSfx must handle '${cue}'`);

    const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    assert.ok(sources.length >= 6, `${cue} expected rich multi-layer synthesis (>=6 sources), got ${sources.length}`);
    for (const src of sources) {
      assert.ok(src.started !== undefined && Number.isFinite(src.started));
      assert.ok(src.stopped !== undefined && Number.isFinite(src.stopped) && src.stopped > src.started);
      const dur = src.stopped - src.started;
      assert.ok(dur >= 0.05 && dur <= 3.0, `${cue} source duration ${dur}s out of expected SFX range`);
      assert.ok(src.connectedTo.length > 0);
    }

    const outputGains = nodes.filter((n) => n.kind === 'gain' && n.connectedTo.includes(dest));
    assert.ok(outputGains.length >= 5, `${cue} expected >=5 enveloped output layers`);
    for (const gNode of outputGains) {
      const ops = gNode.gain?.ops ?? [];
      assert.ok(ops.length >= 3, `${cue} output gain must have set -> attack -> decay envelope`);
      assert.equal(ops[0].op, 'set');
      assert.ok(ops[0].val <= 0.001);
      assert.equal(ops[1].op, 'lin');
      assert.ok(ops[1].val > 0 && ops[1].val <= 0.55, `${cue} peak single-layer gain (${ops[1].val}) must stay headroom-safe`);
      assert.ok(ops[1].time - ops[0].time >= 0.0019);
      const tail = ops[ops.length - 1];
      assert.equal(tail.op, 'exp');
      assert.ok(tail.val <= 0.001);
      assert.ok(tail.time > ops[1].time);
    }

    assert.ok(fireAllOnEnded() >= 5, `${cue} should register onended cleanup callbacks`);
    for (const gNode of outputGains) {
      assert.equal(gNode.disconnected, true, `${cue} output gain node must disconnect on cleanup`);
    }

    // 2. Extreme parameter resilience (NaN / Inf / out-of-range)
    for (const [vol, pitch] of [[NaN, NaN], [Infinity, -Infinity], [0, 0.01], [-2, 18], [3.0, 4.0]] as const) {
      const ex = createDeterministicMockAudioContext(0.5);
      assert.equal(playRichSfx(ex.ctx, ex.dest, ex.noise, cue, vol, pitch), true);
    }

    // 3. Offline PCM synthesis verification via pcmSynth.ts
    const pcm = renderSfxPcm(cue, { sampleRate: 22050, vol: 1.0, pitch: 1.0 });
    assert.equal(pcm.handled, true, `renderSfxPcm must handle '${cue}'`);
    assert.ok(pcm.samples.length > 2205, `'${cue}' PCM buffer too short (${pcm.samples.length} samples)`);
    assert.ok(pcm.rms >= 0.015, `'${cue}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent`);
    assert.ok(pcm.peak > 0.05 && pcm.peak <= 0.98, `'${cue}' peak (${pcm.peak.toFixed(4)}) must stay <= 0.98`);
    assert.ok(pcm.rawPeak <= 0.98, `'${cue}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay non-clipping <= 0.98`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${cue}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${cue}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 0.980001, `'${cue}' sample[${i}] exceeds 0.98 clamp (${s})`);
    }
    durations.push(pcm.durationSec);
  }

  // Verify all 6 new monumental SFX cues have meaningfully distinct durations
  const sortedDurs = [...durations].sort((a, b) => a - b);
  for (let i = 1; i < sortedDurs.length; i++) {
    assert.ok(
      sortedDurs[i] - sortedDurs[i - 1] >= 0.08,
      `expected distinct durations across the 6 BY1 SFX cues, got ${sortedDurs.map((d) => d.toFixed(3)).join(', ')}`,
    );
  }

  // Verify every one of the 100 SFX keys is handled cleanly by playRichSfx
  assert.equal(ALL_SFX_KEYS.length, 100);
  for (const key of ALL_SFX_KEYS) {
    const { ctx, dest, noise } = createDeterministicMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, key, 1.0, 1.0), true, `ALL_SFX_KEYS entry '${key}' must be handled`);
  }

  // 4. Verify GameAudio typed helper methods & new Mood routing
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const mock = createDeterministicMockAudioContext(0.25);
  (globalThis as Record<string, unknown>).window = {
    AudioContext: function MockAudioContextCtor() {
      return mock.ctx;
    },
  };
  try {
    const audio = new GameAudio();
    audio.unlock();
    const helpers: ReadonlyArray<() => void> = [
      () => audio.playClockTowerChime(0.9, 1.0),
      () => audio.playWarMonumentOath(0.9, 1.0),
      () => audio.playAstralChainLock(0.9, 1.0),
      () => audio.playExecutionVerdictCleave(0.9, 1.0),
      () => audio.playResonancePulseBoom(0.9, 1.0),
      () => audio.playSanctuaryFountainShimmer(0.9, 1.0),
    ];
    for (const invoke of helpers) {
      const before = mock.nodes.length;
      invoke();
      assert.ok(mock.nodes.length > before, 'GameAudio Wave BY1 helper must schedule audio nodes');
    }

    audio.setMood('citadel_horologium_chime');
    audio.update();
    audio.setMood('requiem_of_destined_end');
    audio.update();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});

// ============================================================================
// Audio Expansion Wave 3 Verification (28 OST, 100 SFX, Cooldown-Safe Helpers)
// ============================================================================

const MINUS_1_DBFS = Math.pow(10, -1 / 20); // ~0.89125

test('Wave 3 OST tracks sanctuary_aegis_hymn (124 BPM) & zenith_starfall_cataclysm (156 BPM) meet orchestration, stereo & <= -1 dBFS PCM specs (28 OST total)', () => {
  const hymn = EXPANSION_OST_TRACKS.sanctuary_aegis_hymn;
  const cataclysm = EXPANSION_OST_TRACKS.zenith_starfall_cataclysm;
  assert.ok(hymn && ALL_OST_TRACKS.sanctuary_aegis_hymn === hymn, 'sanctuary_aegis_hymn must exist in OST registries');
  assert.ok(cataclysm && ALL_OST_TRACKS.zenith_starfall_cataclysm === cataclysm, 'zenith_starfall_cataclysm must exist in OST registries');

  // Verify sanctuary_aegis_hymn musical, stereo & instrumentation spec
  assert.equal(hymn.id, 'sanctuary_aegis_hymn');
  assert.equal(hymn.bpm, 124, 'sanctuary_aegis_hymn must run at 124 BPM');
  assert.equal(hymn.steps, 128);
  assert.ok(hymn.energy >= 0.55 && hymn.energy <= 0.72, `sanctuary_aegis_hymn energy (${hymn.energy}) must sit in heroic sanctuary range`);
  const hymnVoices = new Set(hymn.lanes.map((l) => l.voice));
  assert.ok(hymnVoices.has('bellChoir') && hymnVoices.has('pad'), 'sanctuary_aegis_hymn needs cathedral brass choir & warm strings');
  assert.ok(hymnVoices.has('harp') && hymnVoices.has('bell'), 'sanctuary_aegis_hymn needs shimmering celesta/bell arpeggios');
  assert.ok(hymnVoices.has('lead') && hymnVoices.has('fluteLead') && hymnVoices.has('warmBass'), 'sanctuary_aegis_hymn needs heroic lead, strings counter-melody & warm bass');
  assert.ok(hymn.lanes.length >= 7, 'sanctuary_aegis_hymn must provide rich 7+ voice orchestration');
  assert.ok(hymn.lanes.some((l) => l.pan < -0.15) && hymn.lanes.some((l) => l.pan > 0.15), 'sanctuary_aegis_hymn must span stereo left & right');

  // Verify zenith_starfall_cataclysm musical, stereo & instrumentation spec
  assert.equal(cataclysm.id, 'zenith_starfall_cataclysm');
  assert.equal(cataclysm.bpm, 156, 'zenith_starfall_cataclysm must run at 156 BPM');
  assert.equal(cataclysm.steps, 128);
  assert.ok(cataclysm.energy >= 0.95 && cataclysm.energy <= 1.0, `zenith_starfall_cataclysm energy (${cataclysm.energy}) must reflect endgame cataclysm`);
  assert.ok(cataclysm.energy > hymn.energy, 'zenith_starfall_cataclysm energy must exceed sanctuary_aegis_hymn');
  const catVoices = new Set(cataclysm.lanes.map((l) => l.voice));
  assert.ok(catVoices.has('harpsichord') && catVoices.has('harp'), 'zenith_starfall_cataclysm needs rapid arpeggiated synth/strings');
  assert.ok(catVoices.has('lead') && catVoices.has('bell') && catVoices.has('bellChoir'), 'zenith_starfall_cataclysm needs aggressive syncopated bell-brass leads & stabs');
  assert.ok(catVoices.has('metalBass') && catVoices.has('warmBass'), 'zenith_starfall_cataclysm needs driving progressive bassline & sub pedal');
  assert.ok(cataclysm.lanes.length >= 8, 'zenith_starfall_cataclysm must engage full 8-lane endgame cataclysm arrangement');
  assert.ok(cataclysm.lanes.some((l) => l.pan < -0.15) && cataclysm.lanes.some((l) => l.pan > 0.15), 'zenith_starfall_cataclysm must span stereo left & right');

  // Verify both Wave 3 tracks synthesize cleanly via pcmSynth with peak <= -1 dBFS (~0.891), zero NaN, non-silent RMS
  for (const id of ['sanctuary_aegis_hymn', 'zenith_starfall_cataclysm'] as const) {
    const pcm = renderOstTrackPcm(id, { sampleRate: 22050, steps: 128 });
    assert.equal(pcm.handled, true, `renderOstTrackPcm must render '${id}'`);
    assert.ok(pcm.samples.length > 22050 * 8, `'${id}' full 128-step PCM must exceed 8 seconds`);
    assert.ok(pcm.rms >= 0.025, `'${id}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent`);
    assert.ok(pcm.peak > 0.1 && pcm.peak <= MINUS_1_DBFS, `'${id}' peak (${pcm.peak.toFixed(4)}) must stay <= -1 dBFS (${MINUS_1_DBFS.toFixed(4)})`);
    assert.ok(pcm.rawPeak <= MINUS_1_DBFS, `'${id}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay <= -1 dBFS (${MINUS_1_DBFS.toFixed(4)})`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${id}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${id}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= MINUS_1_DBFS + 1e-6, `'${id}' sample[${i}] exceeds -1 dBFS (${s})`);
    }
  }
});

test('All 6 Wave 3 Aegis Sanctuary & Zenith Cataclysm SFX (100 total) synthesize valid finite non-silent PCM, clean graphs & cooldown-safe GameAudio helpers', () => {
  const durations: number[] = [];

  for (const cue of EXPECTED_SANCTUARY_ZENITH_CUES) {
    // 1. Strict WebAudio graph & teardown check
    const { ctx, dest, noise, nodes, fireAllOnEnded } = createDeterministicMockAudioContext(2.0);
    assert.equal(playRichSfx(ctx, dest, noise, cue, 1.0, 1.0), true, `playRichSfx must handle '${cue}'`);

    const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    assert.ok(sources.length >= 6, `${cue} expected rich multi-layer synthesis (>=6 sources), got ${sources.length}`);
    for (const src of sources) {
      assert.ok(src.started !== undefined && Number.isFinite(src.started));
      assert.ok(src.stopped !== undefined && Number.isFinite(src.stopped) && src.stopped > src.started);
      const dur = src.stopped - src.started;
      assert.ok(dur >= 0.05 && dur <= 3.0, `${cue} source duration ${dur}s out of expected SFX range`);
      assert.ok(src.connectedTo.length > 0);
    }

    const outputGains = nodes.filter((n) => n.kind === 'gain' && n.connectedTo.includes(dest));
    assert.ok(outputGains.length >= 5, `${cue} expected >=5 enveloped output layers`);
    for (const gNode of outputGains) {
      const ops = gNode.gain?.ops ?? [];
      assert.ok(ops.length >= 3, `${cue} output gain must have set -> attack -> decay envelope`);
      assert.equal(ops[0].op, 'set');
      assert.ok(ops[0].val <= 0.001);
      assert.equal(ops[1].op, 'lin');
      assert.ok(ops[1].val > 0 && ops[1].val <= 0.55, `${cue} peak single-layer gain (${ops[1].val}) must stay headroom-safe`);
      assert.ok(ops[1].time - ops[0].time >= 0.0019);
      const tail = ops[ops.length - 1];
      assert.equal(tail.op, 'exp');
      assert.ok(tail.val <= 0.001);
      assert.ok(tail.time > ops[1].time);
    }

    assert.ok(fireAllOnEnded() >= 5, `${cue} should register onended cleanup callbacks`);
    for (const gNode of outputGains) {
      assert.equal(gNode.disconnected, true, `${cue} output gain node must disconnect on cleanup`);
    }

    // 2. Extreme parameter resilience (NaN / Inf / out-of-range)
    for (const [vol, pitch] of [[NaN, NaN], [Infinity, -Infinity], [0, 0.01], [-2, 18], [3.0, 4.0]] as const) {
      const ex = createDeterministicMockAudioContext(0.5);
      assert.equal(playRichSfx(ex.ctx, ex.dest, ex.noise, cue, vol, pitch), true);
    }

    // 3. Offline PCM synthesis verification via pcmSynth.ts
    const pcm = renderSfxPcm(cue, { sampleRate: 22050, vol: 1.0, pitch: 1.0 });
    assert.equal(pcm.handled, true, `renderSfxPcm must handle '${cue}'`);
    assert.ok(pcm.samples.length > 2205, `'${cue}' PCM buffer too short (${pcm.samples.length} samples)`);
    assert.ok(pcm.rms >= 0.015, `'${cue}' RMS (${pcm.rms.toFixed(4)}) must be cleanly non-silent`);
    assert.ok(pcm.peak > 0.05 && pcm.peak <= 0.98, `'${cue}' peak (${pcm.peak.toFixed(4)}) must stay <= 0.98`);
    assert.ok(pcm.rawPeak <= 0.98, `'${cue}' pre-limiter rawPeak (${pcm.rawPeak.toFixed(4)}) must stay non-clipping <= 0.98`);
    assert.ok(Math.abs(pcm.dcOffset) < 0.002, `'${cue}' DC offset (${pcm.dcOffset.toFixed(6)}) must stay near zero`);
    for (let i = 0; i < pcm.samples.length; i++) {
      const s = pcm.samples[i];
      assert.ok(Number.isFinite(s), `'${cue}' sample[${i}] is non-finite (${s})`);
      assert.ok(Math.abs(s) <= 0.980001, `'${cue}' sample[${i}] exceeds 0.98 clamp (${s})`);
    }
    durations.push(pcm.durationSec);
  }

  // Verify all 6 Wave 3 SFX cues have meaningfully distinct durations
  const sortedDurs = [...durations].sort((a, b) => a - b);
  for (let i = 1; i < sortedDurs.length; i++) {
    assert.ok(
      sortedDurs[i] - sortedDurs[i - 1] >= 0.08,
      `expected distinct durations across the 6 Wave 3 SFX cues, got ${sortedDurs.map((d) => d.toFixed(3)).join(', ')}`,
    );
  }

  // 4. Verify GameAudio typed cooldown-safe helper methods & Wave 3 Mood routing
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const mock = createDeterministicMockAudioContext(0.25);
  (globalThis as Record<string, unknown>).window = {
    AudioContext: function MockAudioContextCtor() {
      return mock.ctx;
    },
  };
  try {
    const audio = new GameAudio();
    audio.unlock();
    const helpers: ReadonlyArray<() => boolean> = [
      () => audio.playAegisDomeDeploy(0.9, 1.0),
      () => audio.playStarfallVolleyImpact(0.9, 1.0),
      () => audio.playNovaPillarEruption(0.9, 1.0),
      () => audio.playPhantomIaidoSever(0.9, 1.0),
      () => audio.playSanctuaryBrazierKindle(0.9, 1.0),
      () => audio.playCelestialSpireResonance(0.9, 1.0),
    ];

    // First call per cue triggers and schedules nodes; immediate duplicate call is suppressed by cooldown
    for (const invoke of helpers) {
      const before = mock.nodes.length;
      assert.equal(invoke(), true, 'first Wave 3 helper invocation must trigger');
      const afterFirst = mock.nodes.length;
      assert.ok(afterFirst > before, 'GameAudio Wave 3 helper must schedule audio nodes');

      assert.equal(invoke(), false, 'immediate duplicate Wave 3 helper invocation must be suppressed by cooldown');
      assert.equal(mock.nodes.length, afterFirst, 'cooldown-suppressed helper must allocate zero extra nodes');
    }

    // Advancing audio clock past max cooldown (0.25s) re-enables all 6 cues
    mock.rawCtx.currentTime += 0.25;
    for (const invoke of helpers) {
      const before = mock.nodes.length;
      assert.equal(invoke(), true, 'post-cooldown Wave 3 helper invocation must trigger again');
      assert.ok(mock.nodes.length > before, 'post-cooldown helper must schedule audio nodes');
    }

    audio.setMood('sanctuary_aegis_hymn');
    audio.update();
    audio.setMood('zenith_starfall_cataclysm');
    audio.update();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});
