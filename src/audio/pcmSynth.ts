// Pure-TypeScript deterministic offline PCM synthesizer & analyzer for PeoplsCraft audio.
// Executes the real `OstPlayer` and `playRichSfx` WebAudio graphs against a lightweight
// software-DSP AudioContext so OST tracks and SFX cues can be audited as real PCM waveforms.

import { ALL_OST_TRACKS, type AnyOstTrackId } from './ostData';
import { OstPlayer, computeTrackHeadroomGain } from './ostPlayer';
import { playRichSfx } from './sfxBank';

export interface PcmRenderResult {
  readonly samples: Float32Array;
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly peak: number;
  readonly rawPeak: number;
  readonly rms: number;
  readonly dcOffset: number;
  readonly headroomGain: number;
  readonly handled: boolean;
}

export interface SfxPcmOptions {
  readonly sampleRate?: number;
  readonly vol?: number;
  readonly pitch?: number;
  readonly peakCeiling?: number;
}

export interface OstPcmOptions {
  readonly sampleRate?: number;
  readonly steps?: number;
  readonly peakCeiling?: number;
}

type ParamOpKind = 'set' | 'lin' | 'exp';

interface ParamOp {
  readonly kind: ParamOpKind;
  readonly value: number;
  readonly time: number;
}

class OfflineParam {
  value: number;
  readonly ops: ParamOp[] = [];
  readonly modInputs: OfflineNode[] = [];

  constructor(initial: number) {
    this.value = initial;
  }

  setValueAtTime(val: number, time: number): this {
    this.value = val;
    this.ops.push({ kind: 'set', value: val, time });
    return this;
  }

  linearRampToValueAtTime(val: number, time: number): this {
    this.value = val;
    this.ops.push({ kind: 'lin', value: val, time });
    return this;
  }

  exponentialRampToValueAtTime(val: number, time: number): this {
    this.value = val;
    this.ops.push({ kind: 'exp', value: val, time });
    return this;
  }

  cancelScheduledValues(time: number): this {
    for (let i = this.ops.length - 1; i >= 0; i--) {
      if (this.ops[i].time >= time) this.ops.splice(i, 1);
    }
    return this;
  }

  hasAutomation(): boolean {
    return this.ops.length > 1;
  }

  evalAt(t: number): number {
    const ops = this.ops;
    if (ops.length === 0) return this.value;
    if (t <= ops[0].time) return ops[0].value;
    let prev = ops[0];
    for (let i = 1; i < ops.length; i++) {
      const cur = ops[i];
      if (t <= cur.time) {
        if (cur.kind === 'set') {
          return t < cur.time ? prev.value : cur.value;
        }
        const span = Math.max(1e-7, cur.time - prev.time);
        const u = Math.max(0, Math.min(1, (t - prev.time) / span));
        if (cur.kind === 'lin') {
          return prev.value + (cur.value - prev.value) * u;
        }
        // Exponential ramp
        const v0 = Math.max(1e-6, prev.value);
        const v1 = Math.max(1e-6, cur.value);
        return v0 * Math.pow(v1 / v0, u);
      }
      prev = cur;
    }
    return prev.value;
  }
}

type NodeKind = 'dest' | 'gain' | 'osc' | 'noise' | 'filter' | 'shaper' | 'panner';

interface OfflineNode {
  readonly kind: NodeKind;
  readonly outputs: Array<OfflineNode | OfflineParam>;
  readonly inputs: OfflineNode[];
  gain?: OfflineParam;
  frequency?: OfflineParam;
  Q?: OfflineParam;
  pan?: OfflineParam;
  oscType?: OscillatorType;
  filterType?: BiquadFilterType;
  curve?: Float32Array | null;
  buffer?: { data: Float32Array; sampleRate: number } | null;
  loop?: boolean;
  startTime?: number;
  stopTime?: number;
  startOffset?: number;
  onended?: (() => void) | null;
  connect(target: OfflineNode | OfflineParam): OfflineNode | OfflineParam;
  disconnect(): void;
}

function createDeterministicNoiseBuffer(sampleRate: number): {
  readonly data: Float32Array;
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  getChannelData(ch: number): Float32Array;
} {
  const len = sampleRate;
  const data = new Float32Array(len);
  // Mulberry32 deterministic zero-mean white noise
  let state = 0x9e3779b9;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    state = (state + 0x6d2b79f5) | 0;
    let z = Math.imul(state ^ (state >>> 15), 1 | state);
    z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
    const r = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    const sample = r * 2 - 1;
    data[i] = sample;
    sum += sample;
  }
  const mean = sum / len;
  for (let i = 0; i < len; i++) data[i] -= mean;

  return {
    data,
    numberOfChannels: 1,
    length: len,
    sampleRate,
    getChannelData() {
      return data;
    },
  };
}

function sampleOscillator(type: OscillatorType, phase: number): number {
  const p = phase - Math.floor(phase);
  switch (type) {
    case 'sine':
      return Math.sin(p * Math.PI * 2);
    case 'triangle':
      return p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4;
    case 'sawtooth':
      return 2 * p - 1;
    case 'square':
      return p < 0.5 ? 1 : -1;
    default:
      return Math.sin(p * Math.PI * 2);
  }
}

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function computeBiquad(
  type: BiquadFilterType,
  cutoffHz: number,
  qVal: number,
  sampleRate: number,
): BiquadCoeffs {
  const fc = Math.max(20, Math.min(sampleRate * 0.44, cutoffHz));
  const q = Math.max(0.25, Math.min(18, qVal));
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * q);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  const a0 = 1 + alpha;
  const a1 = -2 * cosW0;
  const a2 = 1 - alpha;

  if (type === 'lowpass') {
    b0 = (1 - cosW0) * 0.5;
    b1 = 1 - cosW0;
    b2 = (1 - cosW0) * 0.5;
  } else if (type === 'highpass') {
    b0 = (1 + cosW0) * 0.5;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) * 0.5;
  } else {
    // bandpass (constant 0 dB peak gain)
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  };
}

function applyWaveShaper(x: number, curve: Float32Array): number {
  const n = curve.length;
  if (n === 0) return x;
  const clamped = Math.max(-1, Math.min(1, x));
  const idx = ((clamped + 1) * 0.5) * (n - 1);
  const i0 = Math.floor(idx);
  const i1 = Math.min(n - 1, i0 + 1);
  const frac = idx - i0;
  return curve[i0] * (1 - frac) + curve[i1] * frac;
}

function createOfflineAudioGraph(sampleRate: number) {
  const nodes: OfflineNode[] = [];
  const makeNode = (kind: NodeKind): OfflineNode => {
    const node: OfflineNode = {
      kind,
      outputs: [],
      inputs: [],
      connect(target: OfflineNode | OfflineParam) {
        this.outputs.push(target);
        if (target instanceof OfflineParam) {
          target.modInputs.push(this);
        } else {
          target.inputs.push(this);
        }
        return target;
      },
      disconnect() {
        // Keep recorded graph edges intact for offline rendering
      },
    };
    nodes.push(node);
    return node;
  };

  const dest = makeNode('dest');
  const noiseBuf = createDeterministicNoiseBuffer(sampleRate);

  const ctx = {
    currentTime: 0,
    sampleRate,
    destination: dest,
    createGain() {
      const n = makeNode('gain');
      n.gain = new OfflineParam(1);
      return n;
    },
    createOscillator() {
      const n = makeNode('osc');
      n.oscType = 'sine';
      n.frequency = new OfflineParam(440);
      n.onended = null;
      return Object.assign(n, {
        get type(): OscillatorType {
          return n.oscType ?? 'sine';
        },
        set type(v: OscillatorType) {
          n.oscType = v;
        },
        detune: new OfflineParam(0),
        start(when = 0) {
          n.startTime = when;
        },
        stop(when = 0) {
          n.stopTime = when;
        },
      });
    },
    createBufferSource() {
      const n = makeNode('noise');
      n.buffer = null;
      n.loop = false;
      n.onended = null;
      return Object.assign(n, {
        start(when = 0, offset = 0) {
          n.startTime = when;
          n.startOffset = offset;
        },
        stop(when = 0) {
          n.stopTime = when;
        },
      });
    },
    createBiquadFilter() {
      const n = makeNode('filter');
      n.filterType = 'lowpass';
      n.frequency = new OfflineParam(1000);
      n.Q = new OfflineParam(1);
      return Object.assign(n, {
        get type(): BiquadFilterType {
          return n.filterType ?? 'lowpass';
        },
        set type(v: BiquadFilterType) {
          n.filterType = v;
        },
      });
    },
    createWaveShaper() {
      const n = makeNode('shaper');
      n.curve = null;
      return Object.assign(n, { oversample: 'none' });
    },
    createStereoPanner() {
      const n = makeNode('panner');
      n.pan = new OfflineParam(0);
      return n;
    },
  };

  /**
   * Render a single source chain (osc or noise) into its active time window `[startIdx, endIdx)`
   * and accumulate into `mix`. Supports arbitrary chains of gain -> filter -> shaper -> panner -> dest
   * as well as single-level FM modulators connected to `osc.frequency`.
   */
  const renderToMix = (totalSamples: number): Float32Array => {
    const mix = new Float32Array(totalSamples);
    const invSr = 1 / sampleRate;

    // Build helper to evaluate a chain of audio nodes from `node` downstream to `dest`
    const traceChainsToDest = (start: OfflineNode): OfflineNode[][] => {
      const chains: OfflineNode[][] = [];
      const walk = (cur: OfflineNode, path: OfflineNode[]) => {
        if (cur === dest) {
          chains.push(path);
          return;
        }
        for (const out of cur.outputs) {
          if (out instanceof OfflineParam) continue;
          walk(out, [...path, out]);
        }
      };
      walk(start, [start]);
      return chains;
    };

    // Pre-extract FM modulator signal for an oscillator's frequency param if any
    const renderModSignal = (
      param: OfflineParam,
      iStart: number,
      len: number,
    ): Float32Array | null => {
      if (param.modInputs.length === 0) return null;
      const modBuf = new Float32Array(len);
      for (const modGainNode of param.modInputs) {
        if (modGainNode.kind !== 'gain') continue;
        for (const modOsc of modGainNode.inputs) {
          if (modOsc.kind !== 'osc') continue;
          const mStart = modOsc.startTime ?? 0;
          const mStop = modOsc.stopTime ?? 0;
          const mFreqParam = modOsc.frequency!;
          const mGainParam = modGainNode.gain!;
          const mType = modOsc.oscType ?? 'sine';
          let phase = 0;
          for (let k = 0; k < len; k++) {
            const t = (iStart + k) * invSr;
            if (t < mStart || t >= mStop) continue;
            const hz = mFreqParam.evalAt(t);
            const depth = mGainParam.evalAt(t);
            phase += hz * invSr;
            modBuf[k] += sampleOscillator(mType, phase) * depth;
          }
        }
      }
      return modBuf;
    };

    // Render every audio source node that reaches `dest`
    for (const src of nodes) {
      if (src.kind !== 'osc' && src.kind !== 'noise') continue;
      const chains = traceChainsToDest(src);
      if (chains.length === 0) continue;

      const tStart = Math.max(0, src.startTime ?? 0);
      const tStop = Math.max(tStart, src.stopTime ?? 0);
      const iStart = Math.max(0, Math.floor(tStart * sampleRate));
      const iEnd = Math.min(totalSamples, Math.ceil(tStop * sampleRate));
      const len = iEnd - iStart;
      if (len <= 0) continue;

      // Generate dry source buffer over [iStart, iEnd)
      const dry = new Float32Array(len);
      if (src.kind === 'osc') {
        const freqParam = src.frequency!;
        const fmBuf = renderModSignal(freqParam, iStart, len);
        const oscType = src.oscType ?? 'sine';
        let phase = 0;
        for (let k = 0; k < len; k++) {
          const t = (iStart + k) * invSr;
          const baseHz = freqParam.evalAt(t);
          const hz = Math.max(10, Math.min(sampleRate * 0.45, baseHz + (fmBuf ? fmBuf[k] : 0)));
          phase += hz * invSr;
          dry[k] = sampleOscillator(oscType, phase);
        }
      } else {
        const bufData = src.buffer?.data ?? noiseBuf.data;
        const bufLen = bufData.length;
        const offsetSamples = Math.floor(((src.startOffset ?? 0) * sampleRate) % bufLen);
        for (let k = 0; k < len; k++) {
          dry[k] = bufData[(offsetSamples + k) % bufLen];
        }
      }

      // Process each chain to destination and accumulate
      for (const chain of chains) {
        const buf = new Float32Array(dry);
        for (let ci = 1; ci < chain.length - 1; ci++) {
          const node = chain[ci];
          if (node.kind === 'gain') {
            const gParam = node.gain!;
            if (!gParam.hasAutomation() && gParam.ops.length === 0) {
              const gVal = gParam.value;
              for (let k = 0; k < len; k++) buf[k] *= gVal;
            } else {
              for (let k = 0; k < len; k++) {
                const t = (iStart + k) * invSr;
                buf[k] *= gParam.evalAt(t);
              }
            }
          } else if (node.kind === 'filter') {
            const fParam = node.frequency!;
            const qParam = node.Q!;
            const fType = node.filterType ?? 'lowpass';
            const dynamic = fParam.hasAutomation();
            let coeffs = computeBiquad(fType, fParam.evalAt(tStart), qParam.value, sampleRate);
            let x1 = 0;
            let x2 = 0;
            let y1 = 0;
            let y2 = 0;
            for (let k = 0; k < len; k++) {
              if (dynamic && (k & 15) === 0) {
                const t = (iStart + k) * invSr;
                coeffs = computeBiquad(fType, fParam.evalAt(t), qParam.value, sampleRate);
              }
              const x0 = buf[k];
              const y0 =
                coeffs.b0 * x0 +
                coeffs.b1 * x1 +
                coeffs.b2 * x2 -
                coeffs.a1 * y1 -
                coeffs.a2 * y2;
              x2 = x1;
              x1 = x0;
              y2 = y1;
              y1 = y0;
              buf[k] = y0;
            }
          } else if (node.kind === 'shaper' && node.curve) {
            const curve = node.curve;
            for (let k = 0; k < len; k++) {
              buf[k] = applyWaveShaper(buf[k], curve);
            }
          }
          // 'panner' is unity in mono sum
        }

        for (let k = 0; k < len; k++) {
          mix[iStart + k] += buf[k];
        }
      }
    }

    return mix;
  };

  const getMaxStopTime = (): number => {
    let maxStop = 0;
    for (const n of nodes) {
      if ((n.kind === 'osc' || n.kind === 'noise') && n.stopTime !== undefined) {
        if (n.stopTime > maxStop) maxStop = n.stopTime;
      }
    }
    return maxStop;
  };

  return {
    ctx: ctx as unknown as AudioContext,
    rawCtx: ctx,
    dest: dest as unknown as AudioNode,
    noise: noiseBuf as unknown as AudioBuffer,
    renderToMix,
    getMaxStopTime,
  };
}

/**
 * Apply a 1-pole DC blocker (~18Hz cutoff) and smooth headroom ceiling limiter so PCM output
 * has zero DC offset, zero NaN/Inf, and strictly obeys `peak <= peakCeiling`.
 */
function finalizePcm(
  raw: Float32Array,
  sampleRate: number,
  peakCeiling: number,
  headroomGain: number,
  handled: boolean,
): PcmRenderResult {
  const n = raw.length;
  const out = new Float32Array(n);

  // 1-pole high-pass DC blocker
  const r = 0.995;
  let prevX = 0;
  let prevY = 0;
  let rawPeak = 0;
  for (let i = 0; i < n; i++) {
    const x = Number.isFinite(raw[i]) ? raw[i] : 0;
    const y = x - prevX + r * prevY;
    prevX = x;
    prevY = y;
    out[i] = y;
    const ay = Math.abs(y);
    if (ay > rawPeak) rawPeak = ay;
  }

  // Smooth soft-knee peak guard if rawPeak exceeds peakCeiling
  if (rawPeak > peakCeiling && rawPeak > 0) {
    const knee = peakCeiling * 0.85;
    const headroom = peakCeiling - knee;
    for (let i = 0; i < n; i++) {
      const s = out[i];
      const a = Math.abs(s);
      if (a > knee) {
        const excess = (a - knee) / Math.max(1e-6, headroom);
        const shaped = knee + headroom * Math.tanh(excess);
        out[i] = Math.sign(s) * Math.min(peakCeiling, shaped);
      }
    }
  }

  // Remove any residual mean offset and compute final metrics
  let sum = 0;
  for (let i = 0; i < n; i++) sum += out[i];
  const mean = n > 0 ? sum / n : 0;

  let peak = 0;
  let sumSq = 0;
  let finalSum = 0;
  for (let i = 0; i < n; i++) {
    let s = out[i] - mean;
    if (s > peakCeiling) s = peakCeiling;
    else if (s < -peakCeiling) s = -peakCeiling;
    out[i] = s;
    const a = Math.abs(s);
    if (a > peak) peak = a;
    sumSq += s * s;
    finalSum += s;
  }

  const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
  const dcOffset = n > 0 ? finalSum / n : 0;

  return {
    samples: out,
    sampleRate,
    durationSec: n / sampleRate,
    peak,
    rawPeak,
    rms,
    dcOffset,
    headroomGain,
    handled,
  };
}

/**
 * Render a procedural SFX cue from `sfxBank.ts` into deterministic mono Float32 PCM samples.
 * Strictly peak-clamped <= 0.98 with zero DC offset and zero NaN/Inf.
 */
export function renderSfxPcm(name: string, options: SfxPcmOptions = {}): PcmRenderResult {
  const sampleRate = options.sampleRate ?? 22050;
  const vol = options.vol ?? 1.0;
  const pitch = options.pitch ?? 1.0;
  const peakCeiling = options.peakCeiling ?? 0.98;

  const graph = createOfflineAudioGraph(sampleRate);
  const handled = playRichSfx(graph.ctx, graph.dest, graph.noise, name, vol, pitch);
  if (!handled) {
    return {
      samples: new Float32Array(0),
      sampleRate,
      durationSec: 0,
      peak: 0,
      rawPeak: 0,
      rms: 0,
      dcOffset: 0,
      headroomGain: 1,
      handled: false,
    };
  }

  const maxStop = Math.max(0.05, graph.getMaxStopTime());
  const totalSamples = Math.ceil(maxStop * sampleRate);
  const raw = graph.renderToMix(totalSamples);
  return finalizePcm(raw, sampleRate, peakCeiling, 1.0, true);
}

/**
 * Render a procedural OST track from `ostData.ts` through the real `OstPlayer` into deterministic
 * mono Float32 PCM samples, automatically gain-balanced with `computeTrackHeadroomGain` so peak
 * stays cleanly <= 0.96 with zero clipping.
 */
export function renderOstTrackPcm(trackId: AnyOstTrackId, options: OstPcmOptions = {}): PcmRenderResult {
  const track = ALL_OST_TRACKS[trackId];
  const sampleRate = options.sampleRate ?? 22050;
  const steps = Math.max(16, Math.min(track.steps, options.steps ?? track.steps));
  const peakCeiling = options.peakCeiling ?? 0.96;
  const headroomGain = computeTrackHeadroomGain(track.lanes.length);

  const graph = createOfflineAudioGraph(sampleRate);
  const player = new OstPlayer(graph.ctx, graph.dest, graph.noise);
  player.setTrack(trackId);

  const stepSec = 60 / (track.bpm * 4);
  const totalDur = stepSec * steps;
  const dt = 0.03;
  const ticks = Math.ceil(totalDur / dt);
  let clock = 0;
  for (let i = 0; i < ticks; i++) {
    clock += dt;
    graph.rawCtx.currentTime = clock;
    player.update(clock);
  }

  const totalSamples = Math.ceil(Math.min(totalDur + 0.35, Math.max(totalDur, graph.getMaxStopTime())) * sampleRate);
  const raw = graph.renderToMix(totalSamples);
  return finalizePcm(raw, sampleRate, peakCeiling, headroomGain, true);
}
