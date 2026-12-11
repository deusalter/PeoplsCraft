import assert from 'node:assert/strict';
import test from 'node:test';
import { OST_TRACKS, OST_TRACK_IDS, midiToHz, type NoteEvent, type OstTrackId } from '../../src/audio/ostData';
import { OstPlayer } from '../../src/audio/ostPlayer';

interface MockParam {
  value: number;
  ops: Array<{ op: string; val: number; time: number }>;
  setValueAtTime(v: number, t: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
  cancelScheduledValues(t: number): void;
}

function makeParam(initial = 0): MockParam {
  const ops: Array<{ op: string; val: number; time: number }> = [];
  return {
    value: initial,
    ops,
    setValueAtTime(v: number, t: number) {
      this.value = v;
      ops.push({ op: 'set', val: v, time: t });
    },
    linearRampToValueAtTime(v: number, t: number) {
      this.value = v;
      ops.push({ op: 'lin', val: v, time: t });
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      this.value = v;
      ops.push({ op: 'exp', val: v, time: t });
    },
    cancelScheduledValues(t: number) {
      ops.push({ op: 'cancel', val: 0, time: t });
    },
  };
}

function makeMockAudioContext() {
  const stats = {
    gains: 0,
    oscillators: 0,
    oscStarts: 0,
    oscStops: 0,
    bufferSources: 0,
    filters: 0,
    shapers: 0,
    panners: 0,
    disconnects: 0,
  };

  const makeNode = () => ({
    connectedTo: [] as unknown[],
    connect(dest: unknown) {
      this.connectedTo.push(dest);
      return dest;
    },
    disconnect() {
      stats.disconnects++;
    },
  });

  const ctx = {
    currentTime: 0,
    sampleRate: 44100,
    createGain() {
      stats.gains++;
      return { ...makeNode(), gain: makeParam(1) };
    },
    createOscillator() {
      stats.oscillators++;
      return {
        ...makeNode(),
        type: 'sine',
        frequency: makeParam(440),
        start(_t?: number) { stats.oscStarts++; },
        stop(_t?: number) { stats.oscStops++; },
      };
    },
    createBufferSource() {
      stats.bufferSources++;
      return {
        ...makeNode(),
        buffer: null,
        loop: false,
        start(_t?: number) {},
        stop(_t?: number) {},
      };
    },
    createBiquadFilter() {
      stats.filters++;
      return {
        ...makeNode(),
        type: 'lowpass',
        frequency: makeParam(1000),
        Q: makeParam(1),
      };
    },
    createWaveShaper() {
      stats.shapers++;
      return {
        ...makeNode(),
        curve: null,
        oversample: 'none',
      };
    },
    createStereoPanner() {
      stats.panners++;
      return {
        ...makeNode(),
        pan: makeParam(0),
      };
    },
  };

  const dest = makeNode();
  const noise = { length: 44100, sampleRate: 44100 } as unknown as AudioBuffer;

  return {
    ctx: ctx as unknown as AudioContext,
    rawCtx: ctx,
    dest: dest as unknown as AudioNode,
    noise,
    stats,
  };
}

test('midiToHz converts standard concert pitches accurately', () => {
  assert.ok(Math.abs(midiToHz(69) - 440) < 1e-9);
  assert.ok(Math.abs(midiToHz(81) - 880) < 1e-9);
  assert.ok(Math.abs(midiToHz(57) - 220) < 1e-9);
  assert.ok(Math.abs(midiToHz(60) - 261.6255653) < 1e-5);
});

test('all 22 OST tracks have valid BPM, 128-step multi-voice data, and safe MIDI bounds', () => {
  const expected: OstTrackId[] = [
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

  assert.equal(OST_TRACK_IDS.length, 22);
  assert.deepEqual([...OST_TRACK_IDS], expected);

  for (const id of expected) {
    const track = OST_TRACKS[id];
    assert.ok(track, `missing track ${id}`);
    assert.equal(track.id, id);
    assert.ok(track.bpm >= 80 && track.bpm <= 190, `unexpected bpm ${track.bpm} on ${id}`);
    assert.equal(track.steps, 128, `expected 128 steps on ${id}`);
    assert.ok(track.lanes.length >= 4, `expected >= 4 voice lanes on ${id}`);
    assert.equal(track.drums.steps.length, 128);

    let noteCount = 0;
    for (const lane of track.lanes) {
      assert.equal(lane.steps.length, 128, `lane ${lane.voice} step count on ${id}`);
      assert.ok(lane.gain > 0 && lane.gain <= 1.5);
      for (const cell of lane.steps) {
        if (!cell) continue;
        const list: ReadonlyArray<NoteEvent> = Array.isArray(cell) ? cell : [cell as NoteEvent];
        for (const ev of list) {
          noteCount++;
          assert.ok(ev.midi >= 24 && ev.midi <= 108, `MIDI out of bounds (${ev.midi}) on ${id}/${lane.voice}`);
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
        assert.ok(h.vel > 0 && h.vel <= 1);
      }
    }
    assert.ok(drumCount >= 16, `expected active drum lane on ${id}, got ${drumCount}`);
  }
});

test('Phase 2 boss themes escalate BPM and intensity over Phase 1 and exploration themes', () => {
  assert.ok(OST_TRACKS.boss_moonsword_p2.bpm > OST_TRACKS.boss_moonsword_p1.bpm);
  assert.ok(OST_TRACKS.boss_moonsword_p2.energy > OST_TRACKS.boss_moonsword_p1.energy);

  assert.ok(OST_TRACKS.boss_tempest_p2.bpm > OST_TRACKS.boss_tempest_p1.bpm);
  assert.ok(OST_TRACKS.boss_tempest_p2.energy > OST_TRACKS.boss_tempest_p1.energy);

  assert.ok(OST_TRACKS.boss_solar_p2.bpm > OST_TRACKS.boss_solar_p1.bpm);
  assert.ok(OST_TRACKS.boss_solar_p2.energy > OST_TRACKS.boss_solar_p1.energy);

  assert.ok(OST_TRACKS.boss_frost_p2.bpm > OST_TRACKS.boss_frost_p1.bpm);
  assert.ok(OST_TRACKS.boss_frost_p2.energy > OST_TRACKS.boss_frost_p1.energy);

  assert.ok(OST_TRACKS.boss_void_p2.bpm > OST_TRACKS.boss_void_p1.bpm);
  assert.ok(OST_TRACKS.boss_void_p2.energy > OST_TRACKS.boss_void_p1.energy);

  const exploreMaxEnergy = Math.max(
    OST_TRACKS.overworld.energy,
    OST_TRACKS.hollow.energy,
    OST_TRACKS.islands.energy,
    OST_TRACKS.biome_hollows.energy,
    OST_TRACKS.biome_sky.energy,
    OST_TRACKS.sky_citadel.energy,
  );
  for (const id of [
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
  ] as OstTrackId[]) {
    assert.ok(OST_TRACKS[id].energy > exploreMaxEnergy, `${id} energy should exceed exploration`);
    assert.ok(OST_TRACKS[id].bpm >= 136, `${id} bpm should be >= 136`);
  }
});

test('OstPlayer schedules 64+ steps across multiple tracks and cleanly silences on setTrack(null)', () => {
  const { ctx, rawCtx, dest, noise, stats } = makeMockAudioContext();
  const player = new OstPlayer(ctx, dest, noise);

  assert.equal(player.currentTrack, null);
  player.update(0.1);
  assert.equal(stats.oscillators, 0);

  const tracksToRun: OstTrackId[] = [
    'overworld',
    'boss_moonsword_p1',
    'boss_moonsword_p2',
    'boss_tempest_p2',
    'boss_solar_p2',
    'boss_frost_p1',
    'boss_frost_p2',
  ];

  let clock = 0.05;
  for (const trackId of tracksToRun) {
    rawCtx.currentTime = clock;
    player.setTrack(trackId);
    assert.equal(player.currentTrack, trackId);

    const oscBefore = stats.oscillators;
    const stepSec = 60 / (OST_TRACKS[trackId].bpm * 4);
    // Advance through 80 steps (5 full bars > 64 steps) in ~60fps ticks
    const totalDur = stepSec * 80;
    const tickDt = 0.032;
    const ticks = Math.ceil(totalDur / tickDt);
    for (let i = 0; i < ticks; i++) {
      clock += tickDt;
      rawCtx.currentTime = clock;
      player.update(clock);
    }

    assert.ok(
      stats.oscillators - oscBefore >= 40,
      `expected >= 40 scheduled oscillators across 80 steps of ${trackId}, got ${stats.oscillators - oscBefore}`,
    );
  }

  assert.ok(stats.shapers >= tracksToRun.length, 'metal distortion WaveShaper should be instantiated');
  assert.ok(stats.bufferSources > 20, 'drum noise bursts should be scheduled');
  assert.equal(stats.oscStarts, stats.oscStops, 'every started oscillator must schedule a stop');

  // Switch to null -> fades out old bus and schedules nothing further
  rawCtx.currentTime = clock;
  player.setTrack(null);
  assert.equal(player.currentTrack, null);

  const oscAfterNull = stats.oscillators;
  const bufAfterNull = stats.bufferSources;
  for (let i = 0; i < 40; i++) {
    clock += 0.05;
    rawCtx.currentTime = clock;
    player.update(clock);
  }
  assert.equal(stats.oscillators, oscAfterNull, 'no new oscillators after setTrack(null)');
  assert.equal(stats.bufferSources, bufAfterNull, 'no new buffer sources after setTrack(null)');
  assert.ok(stats.disconnects >= tracksToRun.length, 'faded-out track buses should disconnect cleanly');
});
