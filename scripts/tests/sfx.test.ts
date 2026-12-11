// Unit tests for the layered procedural WebAudio SFX bank (`src/audio/sfxBank.ts`).
// Uses a strict lightweight mock AudioContext that enforces WebAudio AudioParam invariants.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SFX_KEYS, playRichSfx } from '../../src/audio/sfxBank';

interface MockParam {
  value: number;
  events: { op: string; val: number; time: number }[];
  setValueAtTime(val: number, time: number): MockParam;
  linearRampToValueAtTime(val: number, time: number): MockParam;
  exponentialRampToValueAtTime(val: number, time: number): MockParam;
}

function makeParam(initial = 0): MockParam {
  const param: MockParam = {
    value: initial,
    events: [],
    setValueAtTime(val, time) {
      assert.ok(Number.isFinite(val) && Number.isFinite(time) && time >= 0, `invalid setValueAtTime(${val}, ${time})`);
      param.value = val;
      param.events.push({ op: 'set', val, time });
      return param;
    },
    linearRampToValueAtTime(val, time) {
      assert.ok(Number.isFinite(val) && Number.isFinite(time) && time >= 0, `invalid linearRamp(${val}, ${time})`);
      param.value = val;
      param.events.push({ op: 'lin', val, time });
      return param;
    },
    exponentialRampToValueAtTime(val, time) {
      assert.ok(
        Number.isFinite(val) && val > 0 && Number.isFinite(time) && time >= 0,
        `invalid exponentialRamp(${val}, ${time}) — WebAudio requires value > 0`,
      );
      param.value = val;
      param.events.push({ op: 'exp', val, time });
      return param;
    },
  };
  return param;
}

interface MockNode {
  kind: string;
  connectedTo: unknown[];
  started?: number;
  stopped?: number;
  connect(target: unknown): unknown;
}

function createMockAudioContext(currentTime = 1.5) {
  const nodes: MockNode[] = [];
  const dest: MockNode = {
    kind: 'dest',
    connectedTo: [],
    connect(target: unknown) {
      this.connectedTo.push(target);
      return target;
    },
  };

  const trackNode = <T extends MockNode>(n: T): T => {
    nodes.push(n);
    return n;
  };

  const ctx = {
    currentTime,
    sampleRate: 44100,
    createOscillator() {
      const node: MockNode & {
        type: OscillatorType;
        frequency: MockParam;
        detune: MockParam;
        start(when?: number): void;
        stop(when?: number): void;
      } = {
        kind: 'osc',
        type: 'sine',
        frequency: makeParam(440),
        detune: makeParam(0),
        connectedTo: [],
        connect(target: unknown) {
          this.connectedTo.push(target);
          return target;
        },
        start(when = 0) {
          assert.ok(Number.isFinite(when) && when >= 0, `invalid osc.start(${when})`);
          this.started = when;
        },
        stop(when = 0) {
          assert.ok(Number.isFinite(when) && when >= (this.started ?? 0), `invalid osc.stop(${when})`);
          this.stopped = when;
        },
      };
      return trackNode(node);
    },
    createBufferSource() {
      const node: MockNode & {
        buffer: unknown;
        loop: boolean;
        start(when?: number, offset?: number): void;
        stop(when?: number): void;
      } = {
        kind: 'noise',
        buffer: null,
        loop: false,
        connectedTo: [],
        connect(target: unknown) {
          this.connectedTo.push(target);
          return target;
        },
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
      return trackNode(node);
    },
    createGain() {
      return trackNode({
        kind: 'gain',
        gain: makeParam(1),
        connectedTo: [] as unknown[],
        connect(target: unknown) {
          this.connectedTo.push(target);
          return target;
        },
      });
    },
    createBiquadFilter() {
      return trackNode({
        kind: 'filter',
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(350),
        Q: makeParam(1),
        connectedTo: [] as unknown[],
        connect(target: unknown) {
          this.connectedTo.push(target);
          return target;
        },
      });
    },
  };

  const noise = { length: 44100, sampleRate: 44100, numberOfChannels: 1 } as unknown as AudioBuffer;

  return {
    ctx: ctx as unknown as AudioContext,
    dest: dest as unknown as AudioNode,
    noise,
    nodes,
  };
}

test('SFX_KEYS contains unique pure snake_case keys covering every combat, element, skill, boss, and progression cue', () => {
  assert.equal(SFX_KEYS.length, 70, `expected 70 procedural SFX keys, got ${SFX_KEYS.length}`);
  const seen = new Set<string>();
  const tokenRe = /^[a-z][a-z0-9_]*$/;
  for (const key of SFX_KEYS) {
    assert.match(key, tokenRe, `SFX key must be pure snake_case token: ${key}`);
    assert.ok(!seen.has(key), `duplicate SFX key: ${key}`);
    seen.add(key);
  }

  const required: readonly string[] = [
    'swing_blade', 'swing_heavy', 'swing_spear', 'swing_scythe', 'swing_whip', 'swing_staff', 'swing_bow',
    'heavy_art_charge', 'heavy_art_release',
    'el_ember', 'el_storm', 'el_rift', 'el_frost',
    'rx_eclipse', 'rx_gravity_arc', 'rx_overload', 'rx_shatter', 'rx_superconduct', 'rx_crystal_collapse',
    'concerto_ready', 'concerto_intro',
    'skill_cast', 'skill_snare', 'skill_nova', 'skill_clone', 'skill_spear', 'skill_well', 'skill_rift',
    'skill_aegis', 'skill_gale', 'skill_bulwark', 'skill_frost', 'skill_tidal', 'skill_meteor', 'skill_beam',
    'skill_chorus', 'skill_eclipse',
    'tempest_charge', 'tempest_throw', 'tempest_strike',
    'solar_charge', 'solar_slam', 'solar_shatter',
    'boss_frost_dash', 'boss_frost_sweep', 'boss_frost_spear',
    'boss_frost_domain', 'boss_frost_nova', 'frost_chill',
    'boss_telegraph', 'awakening_milestone', 'awakening_act', 'landmark_discover',
    'parry_clang', 'slash_finisher', 'crit',
    'hitstop_crit', 'void_rift_tear', 'void_implode', 'void_cleave',
    'armor_shatter', 'prism_bounce', 'sentry_zap', 'dive_slam_impact',
    'loot_mythic_chime', 'turning_quake', 'warband_horn', 'trial_gong',
    'waystone_warp', 'wing_gust',
  ];
  for (const key of required) {
    assert.ok(seen.has(key), `missing required SFX key: ${key}`);
  }
});

test('playRichSfx handles every key in SFX_KEYS cleanly and schedules multi-layered WebAudio nodes', () => {
  for (const key of SFX_KEYS) {
    const { ctx, dest, noise, nodes } = createMockAudioContext(2.25);
    const handled = playRichSfx(ctx, dest, noise, key, 0.9, 1.0);
    assert.equal(handled, true, `playRichSfx must return true for ${key}`);

    const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    assert.ok(sources.length >= 2, `${key} should schedule at least 2 layered sources, got ${sources.length}`);

    for (const src of sources) {
      assert.ok(src.started !== undefined, `${key} source ${src.kind} must call start()`);
      assert.ok(src.stopped !== undefined && src.stopped > src.started, `${key} source ${src.kind} must call stop() > start()`);
      assert.ok(src.connectedTo.length > 0, `${key} source ${src.kind} must connect downstream`);
    }

    const reachesDest = nodes.some((n) => n.connectedTo.includes(dest));
    assert.equal(reachesDest, true, `${key} must route audio into destination node`);
  }
});

test('playRichSfx withstands extreme pitch and volume parameters without WebAudio AudioParam errors', () => {
  const cases: readonly [number, number][] = [
    [0.01, 0.25],
    [0.5, 0.6],
    [1.0, 1.0],
    [1.8, 3.2],
    [0, 10],
  ];
  for (const [vol, pitch] of cases) {
    for (const key of SFX_KEYS) {
      const { ctx, dest, noise } = createMockAudioContext(0.5);
      assert.equal(playRichSfx(ctx, dest, noise, key, vol, pitch), true, `failed for ${key} (vol=${vol}, pitch=${pitch})`);
    }
  }
});

test('playRichSfx returns false and creates zero nodes for unknown or legacy fallback SFX keys', () => {
  const fallbacks = ['', 'unknown_sfx', 'dig_stone', 'break_wood', 'door', 'chest', 'moon_cleave'];
  for (const key of fallbacks) {
    const { ctx, dest, noise, nodes } = createMockAudioContext(1.0);
    const handled = playRichSfx(ctx, dest, noise, key, 1.0, 1.0);
    assert.equal(handled, false, `playRichSfx must return false for fallback key '${key}'`);
    assert.equal(nodes.length, 0, `playRichSfx must not allocate nodes for unhandled key '${key}'`);
  }
});
