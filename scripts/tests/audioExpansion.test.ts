// Verification suite for Wave S2 procedural audio expansion:
// - 7 signature combat, mobility, storm, loot & boss phase-shift SFX cues
// - Kāla-Nāsa / Nightlord Phase 2 (`boss_void_p2`) cathedral-bell + dark choir-pad ostinato polish
// - Headroom safety, finite AudioParam invariants, node cleanup, and 100% backward compatibility
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SFX_KEYS,
  GameAudio,
  SFX_KEYS,
  SIGNATURE_SFX_KEYS,
} from '../../src/audio/audio';
import { OST_TRACKS, OST_TRACK_IDS, midiToHz, type NoteEvent } from '../../src/audio/ostData';
import { OstPlayer, computeTrackHeadroomGain } from '../../src/audio/ostPlayer';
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
] as const;

test('SIGNATURE_SFX_KEYS exposes all 7 new cues while keeping core SFX_KEYS intact at 70', () => {
  assert.deepEqual([...SIGNATURE_SFX_KEYS], [...EXPECTED_SIGNATURE_CUES]);
  assert.equal(SFX_KEYS.length, 70, 'core SFX_KEYS length must remain 70 for backward compatibility');
  assert.equal(ALL_SFX_KEYS.length, 77, 'ALL_SFX_KEYS must expose 70 core + 7 signature cues');
  assert.equal(new Set(ALL_SFX_KEYS).size, 77, 'ALL_SFX_KEYS must contain strictly unique cue names');
});

test('All 7 signature SFX cues synthesize finite, zero-click, headroom-safe graphs with clean node teardown', () => {
  for (const cue of EXPECTED_SIGNATURE_CUES) {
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
    for (const cue of EXPECTED_SIGNATURE_CUES) {
      const { ctx, dest, noise } = createDeterministicMockAudioContext(0.5);
      assert.equal(playRichSfx(ctx, dest, noise, cue, vol, pitch), true);
    }
  }

  // Verify GameAudio.play dispatches all 7 new cues cleanly via playRichSfx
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
    for (const cue of EXPECTED_SIGNATURE_CUES) {
      const before = mock.nodes.length;
      audio.play(cue, 0.9, 1.0);
      assert.ok(mock.nodes.length > before, `GameAudio.play('${cue}') must schedule audio nodes`);
    }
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

test('All 20 existing OST tracks and all 70 core SFX_KEYS remain intact and headroom-safe', () => {
  assert.equal(OST_TRACK_IDS.length, 20);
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
