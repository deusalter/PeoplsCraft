// Comprehensive verification suite for PeoplsCraft's expanded procedural audio bank:
// - All 22 DM Dokuro-inspired OST tracks (`src/audio/ostData.ts` + `src/audio/ostPlayer.ts`)
// - All 70 layered procedural SFX cues (`src/audio/sfxBank.ts`)
// Enforces WebAudio AudioParam invariants, zero-click envelopes, and non-clipping loudness bounds.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OST_TRACKS,
  OST_TRACK_IDS,
  midiToHz,
  type NoteEvent,
  type OstTrackId,
  type SynthVoice,
} from '../../src/audio/ostData';
import { OstPlayer } from '../../src/audio/ostPlayer';
import { SFX_KEYS, playRichSfx } from '../../src/audio/sfxBank';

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

function makeParam(initial = 0): MockParam {
  const param: MockParam = {
    value: initial,
    ops: [],
    setValueAtTime(val, time) {
      assert.ok(Number.isFinite(val) && Number.isFinite(time) && time >= 0, `invalid setValueAtTime(${val}, ${time})`);
      param.value = val;
      param.ops.push({ op: 'set', val, time });
      return param;
    },
    linearRampToValueAtTime(val, time) {
      assert.ok(Number.isFinite(val) && Number.isFinite(time) && time >= 0, `invalid linearRamp(${val}, ${time})`);
      param.value = val;
      param.ops.push({ op: 'lin', val, time });
      return param;
    },
    exponentialRampToValueAtTime(val, time) {
      assert.ok(
        Number.isFinite(val) && val > 0 && Number.isFinite(time) && time >= 0,
        `invalid exponentialRamp(${val}, ${time}) — WebAudio requires value > 0`,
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
  kind: 'dest' | 'gain' | 'osc' | 'noise' | 'filter' | 'shaper' | 'panner';
  connectedTo: unknown[];
  gain?: MockParam;
  frequency?: MockParam;
  started?: number;
  stopped?: number;
  connect(target: unknown): unknown;
  disconnect(): void;
}

function createStrictMockAudioContext(initialTime = 0) {
  const nodes: TrackedNode[] = [];
  const stats = {
    oscillators: 0,
    oscStarts: 0,
    oscStops: 0,
    bufferSources: 0,
    shapers: 0,
    disconnects: 0,
  };

  const makeBase = (kind: TrackedNode['kind']): TrackedNode => ({
    kind,
    connectedTo: [],
    connect(target: unknown) {
      this.connectedTo.push(target);
      return target;
    },
    disconnect() {
      stats.disconnects++;
    },
  });

  const dest = makeBase('dest');

  const ctx = {
    currentTime: initialTime,
    sampleRate: 44100,
    createGain() {
      const node = { ...makeBase('gain'), gain: makeParam(1) };
      nodes.push(node);
      return node;
    },
    createOscillator() {
      stats.oscillators++;
      const node = {
        ...makeBase('osc'),
        type: 'sine' as OscillatorType,
        frequency: makeParam(440),
        detune: makeParam(0),
        start(when = 0) {
          assert.ok(Number.isFinite(when) && when >= 0, `invalid osc.start(${when})`);
          this.started = when;
          stats.oscStarts++;
        },
        stop(when = 0) {
          assert.ok(Number.isFinite(when) && when >= (this.started ?? 0), `invalid osc.stop(${when})`);
          this.stopped = when;
          stats.oscStops++;
        },
      };
      nodes.push(node);
      return node;
    },
    createBufferSource() {
      stats.bufferSources++;
      const node = {
        ...makeBase('noise'),
        buffer: null as unknown,
        loop: false,
        start(when = 0, offset = 0) {
          assert.ok(Number.isFinite(when) && when >= 0, `invalid noise.start(${when})`);
          assert.ok(Number.isFinite(offset) && offset >= 0, `invalid noise.start offset(${offset})`);
          this.started = when;
        },
        stop(when = 0) {
          assert.ok(Number.isFinite(when) && when >= (this.started ?? 0), `invalid noise.stop(${when})`);
          this.stopped = when;
        },
      };
      nodes.push(node);
      return node;
    },
    createBiquadFilter() {
      const node = {
        ...makeBase('filter'),
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(1000),
        Q: makeParam(1),
      };
      nodes.push(node);
      return node;
    },
    createWaveShaper() {
      stats.shapers++;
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
        pan: makeParam(0),
      };
      nodes.push(node);
      return node;
    },
  };

  const noise = { length: 44100, sampleRate: 44100, numberOfChannels: 1 } as unknown as AudioBuffer;

  return {
    ctx: ctx as unknown as AudioContext,
    rawCtx: ctx,
    dest: dest as unknown as AudioNode,
    noise,
    nodes,
    stats,
  };
}

const VALID_VOICES = new Set<SynthVoice>([
  'harpsichord',
  'metalBass',
  'warmBass',
  'lead',
  'fluteLead',
  'bellChoir',
  'bell',
  'piano',
  'harp',
  'pad',
]);

const EXPECTED_OST_IDS: readonly OstTrackId[] = [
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

const NEW_SFX_CUES: readonly string[] = [
  'parry_clang',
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
];

test('OST bank exposes all 22 unique tracks with valid multi-layer composition invariants', () => {
  assert.equal(OST_TRACK_IDS.length, 22, `expected 22 OST tracks, got ${OST_TRACK_IDS.length}`);
  assert.equal(new Set(OST_TRACK_IDS).size, 22, 'OST_TRACK_IDS must contain unique IDs');
  assert.deepEqual([...OST_TRACK_IDS], [...EXPECTED_OST_IDS]);
  assert.equal(Object.keys(OST_TRACKS).length, 22);

  for (const id of EXPECTED_OST_IDS) {
    const track = OST_TRACKS[id];
    assert.ok(track, `missing OST track ${id}`);
    assert.equal(track.id, id);
    assert.ok(track.bpm >= 80 && track.bpm <= 190, `unexpected bpm ${track.bpm} on ${id}`);
    assert.equal(track.steps, 128, `expected 128 steps on ${id}`);
    assert.ok(track.energy > 0 && track.energy <= 1, `invalid energy ${track.energy} on ${id}`);
    assert.ok(track.reverb >= 0 && track.reverb <= 1, `invalid reverb ${track.reverb} on ${id}`);
    assert.ok(track.lanes.length >= 4, `expected >= 4 voice lanes on ${id}, got ${track.lanes.length}`);
    assert.equal(track.drums.steps.length, 128);
    assert.ok(track.drums.gain > 0 && track.drums.gain <= 1.0, `drums gain out of safe range on ${id}`);

    let noteCount = 0;
    for (const lane of track.lanes) {
      assert.ok(VALID_VOICES.has(lane.voice), `unsupported voice ${lane.voice} on ${id}`);
      assert.equal(lane.steps.length, 128, `lane ${lane.voice} step count on ${id}`);
      assert.ok(lane.gain > 0 && lane.gain <= 1.0, `lane gain out of non-clipping bounds on ${id}/${lane.voice}`);
      assert.ok(lane.pan >= -1 && lane.pan <= 1, `invalid pan ${lane.pan} on ${id}/${lane.voice}`);
      for (const cell of lane.steps) {
        if (!cell) continue;
        const list: ReadonlyArray<NoteEvent> = Array.isArray(cell) ? cell : [cell as NoteEvent];
        for (const ev of list) {
          noteCount++;
          assert.ok(ev.midi >= 24 && ev.midi <= 108, `MIDI out of bounds (${ev.midi}) on ${id}/${lane.voice}`);
          assert.ok(midiToHz(ev.midi) >= 30 && midiToHz(ev.midi) <= 4500, `Hz out of safe range on ${id}/${lane.voice}`);
          assert.ok(ev.dur > 0 && ev.dur <= 32, `invalid dur (${ev.dur}) on ${id}/${lane.voice}`);
          assert.ok(ev.vel > 0 && ev.vel <= 1, `invalid vel (${ev.vel}) on ${id}/${lane.voice}`);
        }
      }
    }
    assert.ok(noteCount >= 120, `expected rich note density (>=120) on ${id}, got ${noteCount}`);

    let drumCount = 0;
    for (const hits of track.drums.steps) {
      if (!hits) continue;
      for (const h of hits) {
        drumCount++;
        assert.ok(h.vel > 0 && h.vel <= 1, `invalid drum vel on ${id}`);
      }
    }
    assert.ok(drumCount >= 16, `expected active drum lane (>=16 hits) on ${id}, got ${drumCount}`);
  }
});

test('OST tracks enforce Phase 2 intensity escalation and boss vs biome hierarchy', () => {
  const pairedBosses: readonly [OstTrackId, OstTrackId][] = [
    ['boss_moonsword_p1', 'boss_moonsword_p2'],
    ['boss_tempest_p1', 'boss_tempest_p2'],
    ['boss_solar_p1', 'boss_solar_p2'],
    ['boss_frost_p1', 'boss_frost_p2'],
    ['boss_void_p1', 'boss_void_p2'],
  ];
  for (const [p1, p2] of pairedBosses) {
    assert.ok(OST_TRACKS[p2].bpm > OST_TRACKS[p1].bpm, `${p2} BPM must exceed ${p1}`);
    assert.ok(OST_TRACKS[p2].energy > OST_TRACKS[p1].energy, `${p2} energy must exceed ${p1}`);
  }

  const exploreIds: readonly OstTrackId[] = ['overworld', 'hollow', 'islands', 'biome_hollows', 'biome_sky', 'sky_citadel'];
  const exploreMaxEnergy = Math.max(...exploreIds.map((id) => OST_TRACKS[id].energy));
  const bossIds = EXPECTED_OST_IDS.filter((id) => id.startsWith('boss_'));
  assert.equal(bossIds.length, 15, 'expected 15 boss tracks');

  for (const id of bossIds) {
    assert.ok(OST_TRACKS[id].energy > exploreMaxEnergy, `${id} energy should exceed all biome/exploration tracks`);
    assert.ok(OST_TRACKS[id].bpm >= 136, `${id} bpm should be >= 136`);
  }
  assert.ok(OST_TRACKS.crucible_trial.energy > exploreMaxEnergy, 'crucible_trial gauntlet energy should exceed exploration tracks');
  assert.equal(OST_TRACKS.crucible_trial.bpm, 152, 'crucible_trial must drive at 152 BPM');
});

test('OstPlayer plays all 22 OST tracks seamlessly with strict WebAudio invariants and clean fade-out', () => {
  const { ctx, rawCtx, dest, noise, stats } = createStrictMockAudioContext(0.05);
  const player = new OstPlayer(ctx, dest, noise);

  let clock = 0.05;
  for (const id of OST_TRACK_IDS) {
    rawCtx.currentTime = clock;
    player.setTrack(id);
    assert.equal(player.currentTrack, id);

    const oscBefore = stats.oscillators;
    const stepSec = 60 / (OST_TRACKS[id].bpm * 4);
    // Advance through 64 steps (4 full bars) per track
    const totalDur = stepSec * 64;
    const dt = 0.032;
    const ticks = Math.ceil(totalDur / dt);
    for (let i = 0; i < ticks; i++) {
      clock += dt;
      rawCtx.currentTime = clock;
      player.update(clock);
    }

    assert.ok(
      stats.oscillators - oscBefore >= 32,
      `expected >= 32 scheduled oscillators across 64 steps of ${id}, got ${stats.oscillators - oscBefore}`,
    );
  }

  assert.equal(stats.oscStarts, stats.oscStops, 'every OST oscillator started must schedule a stop');
  assert.ok(stats.shapers >= OST_TRACK_IDS.length, 'metal WaveShaper bus created for tracks');
  assert.ok(stats.bufferSources >= 40, 'drum noise sources scheduled across tracks');

  rawCtx.currentTime = clock;
  player.setTrack(null);
  assert.equal(player.currentTrack, null);
  const oscAfterNull = stats.oscillators;
  for (let i = 0; i < 30; i++) {
    clock += 0.05;
    rawCtx.currentTime = clock;
    player.update(clock);
  }
  assert.equal(stats.oscillators, oscAfterNull, 'no new oscillators after setTrack(null)');
  assert.ok(stats.disconnects >= OST_TRACK_IDS.length, 'faded-out buses must disconnect cleanly');
});

test('SFX bank exposes 70 unique snake_case cues including all new combat and world foley keys', () => {
  assert.equal(SFX_KEYS.length, 70, `expected 70 procedural SFX cues, got ${SFX_KEYS.length}`);
  const seen = new Set<string>();
  const tokenRe = /^[a-z][a-z0-9_]*$/;
  for (const key of SFX_KEYS) {
    assert.match(key, tokenRe, `SFX key must be snake_case: ${key}`);
    assert.ok(!seen.has(key), `duplicate SFX key: ${key}`);
    seen.add(key);
  }
  for (const cue of NEW_SFX_CUES) {
    assert.ok(seen.has(cue), `missing required combat/world foley cue: ${cue}`);
  }
});

test('All 70 SFX cues synthesize multi-layered, zero-click, non-clipping WebAudio graphs', () => {
  const newCueSet = new Set(NEW_SFX_CUES);
  for (const key of SFX_KEYS) {
    const { ctx, dest, noise, nodes } = createStrictMockAudioContext(2.0);
    const handled = playRichSfx(ctx, dest, noise, key, 1.0, 1.0);
    assert.equal(handled, true, `playRichSfx must handle ${key}`);

    const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    const minLayers = newCueSet.has(key) ? 3 : 2;
    assert.ok(sources.length >= minLayers, `${key} expected >= ${minLayers} layered sources, got ${sources.length}`);

    for (const src of sources) {
      assert.ok(src.started !== undefined, `${key} source ${src.kind} must call start()`);
      assert.ok(src.stopped !== undefined && src.stopped > src.started, `${key} source ${src.kind} must call stop() > start()`);
      assert.ok(src.connectedTo.length > 0, `${key} source ${src.kind} must connect downstream`);
    }

    // Verify zero-click & zero-clipping gain envelopes on every gain node routed into destination
    const outputGains = nodes.filter((n) => n.kind === 'gain' && n.connectedTo.includes(dest));
    assert.ok(outputGains.length >= 1, `${key} must route at least one enveloped gain node into dest`);
    for (const gNode of outputGains) {
      const ops = gNode.gain?.ops ?? [];
      assert.ok(ops.length >= 3, `${key} output gain must schedule set -> attack -> decay envelope`);
      assert.equal(ops[0].op, 'set', `${key} envelope must begin with setValueAtTime`);
      assert.ok(ops[0].val <= 0.001, `${key} envelope must start near zero to prevent DC click (got ${ops[0].val})`);
      const peakOp = ops[1];
      assert.equal(peakOp.op, 'lin', `${key} envelope must ramp linearly on attack`);
      assert.ok(peakOp.time - ops[0].time >= 0.0019, `${key} attack ramp too short (${peakOp.time - ops[0].time}s)`);
      assert.ok(peakOp.val > 0 && peakOp.val <= 0.72, `${key} single-layer gain (${peakOp.val}) risks clipping`);
      const lastOp = ops[ops.length - 1];
      assert.equal(lastOp.op, 'exp', `${key} envelope must decay exponentially to silence`);
      assert.ok(lastOp.val <= 0.001, `${key} envelope must decay near zero (got ${lastOp.val})`);
      assert.ok(lastOp.time > peakOp.time, `${key} decay must finish strictly after attack peak`);
    }
  }
});

test('All 70 SFX cues withstand extreme pitch/volume inputs and reject unknown cues cleanly', () => {
  const cases: readonly [number, number][] = [
    [0.01, 0.25],
    [0.5, 0.7],
    [1.0, 1.0],
    [1.5, 2.8],
    [0, 10],
  ];
  for (const [vol, pitch] of cases) {
    for (const key of SFX_KEYS) {
      const { ctx, dest, noise } = createStrictMockAudioContext(0.5);
      assert.equal(playRichSfx(ctx, dest, noise, key, vol, pitch), true, `failed ${key} vol=${vol} pitch=${pitch}`);
    }
  }

  for (const unknown of ['', 'not_a_real_sfx', 'dig_stone', 'moon_cleave']) {
    const { ctx, dest, noise, nodes } = createStrictMockAudioContext(1.0);
    assert.equal(playRichSfx(ctx, dest, noise, unknown, 1.0, 1.0), false);
    assert.equal(nodes.length, 0);
  }
});
