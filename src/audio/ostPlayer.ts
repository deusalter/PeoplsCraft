// Live WebAudio lookahead synth sequencer for the DM Dokuro-inspired OST (22 core + 2 expansion suites).
import {
  ALL_OST_TRACKS,
  midiToHz,
  type AnyOstTrackId,
  type DrumEvent,
  type ExpansionOstTrackId,
  type NoteEvent,
  type OstTrack,
  type OstTrackId,
  type SynthVoice,
} from './ostData';

export type { AnyOstTrackId, ExpansionOstTrackId, OstTrackId } from './ostData';

const LOOKAHEAD = 0.14;
const MAX_VOICES = 28;
const FADE_OUT_SEC = 0.18;
const FADE_IN_SEC = 0.14;

/**
 * Headroom-safe RMS bus scaling for dense multi-lane OST tracks (e.g. 7–8 lane Phase 2 boss themes).
 * Keeps standard 4–6 lane tracks at unity (1.0) while attenuating denser arrangements to prevent clipping.
 */
export function computeTrackHeadroomGain(laneCount: number): number {
  if (!Number.isFinite(laneCount) || laneCount <= 6) return 1.0;
  return Math.max(0.55, Math.min(1.0, Math.sqrt(6 / laneCount)));
}

interface TrackBus {
  readonly master: GainNode;
  readonly clean: GainNode;
  readonly metal: AudioNode;
  readonly left: AudioNode;
  readonly right: AudioNode;
  expireAt: number;
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = Math.max(1, amount);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

export class OstPlayer {
  private readonly ctx: AudioContext;
  private readonly dest: AudioNode;
  private readonly noise: AudioBuffer;
  private readonly distCurve: Float32Array<ArrayBuffer>;

  private _currentTrack: AnyOstTrackId | null = null;
  private activeBus: TrackBus | null = null;
  private readonly fadingBuses: TrackBus[] = [];
  private readonly voiceEnds: number[] = [];

  private nextStepTime = 0;
  private stepIndex = 0;

  constructor(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer) {
    this.ctx = ctx;
    this.dest = dest;
    this.noise = noise;
    this.distCurve = makeDistortionCurve(3.6);
  }

  get currentTrack(): AnyOstTrackId | null {
    return this._currentTrack;
  }

  setTrack(track: AnyOstTrackId | null): void {
    if (track === this._currentTrack) return;
    const now = this.ctx.currentTime;

    if (this.activeBus) {
      const old = this.activeBus;
      try {
        old.master.gain.cancelScheduledValues(now);
        old.master.gain.setValueAtTime(Math.max(0.0001, old.master.gain.value || 1), now);
        old.master.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
      } catch {
        // Guard against minimal mock AudioParam implementations
      }
      old.expireAt = now + FADE_OUT_SEC + 0.15;
      this.fadingBuses.push(old);
      this.activeBus = null;
    }

    this._currentTrack = track;
    this.stepIndex = 0;
    this.nextStepTime = 0;

    if (track !== null && ALL_OST_TRACKS[track]) {
      const bus = this.createTrackBus(now, ALL_OST_TRACKS[track].lanes.length);
      this.activeBus = bus;
    }
  }

  update(now: number): void {
    this.pruneFadingBuses(now);
    this.pruneVoices(now);

    const id = this._currentTrack;
    if (!id || !this.activeBus) return;
    const track = ALL_OST_TRACKS[id];
    if (!track) return;

    const stepSec = 60 / (track.bpm * 4);
    if (this.nextStepTime <= 0 || this.nextStepTime < now - 0.5) {
      this.nextStepTime = now + 0.02;
    }

    let safety = 0;
    while (this.nextStepTime < now + LOOKAHEAD && safety < 16) {
      this.scheduleStep(track, this.activeBus, this.stepIndex, this.nextStepTime, stepSec);
      this.stepIndex = (this.stepIndex + 1) % track.steps;
      this.nextStepTime += stepSec;
      safety++;
    }
  }

  private createTrackBus(now: number, laneCount = 6): TrackBus {
    const c = this.ctx;
    const master = c.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(1.0, now + FADE_IN_SEC);
    master.connect(this.dest);

    const clean = c.createGain();
    clean.gain.value = computeTrackHeadroomGain(laneCount);
    clean.connect(master);

    let left: AudioNode = clean;
    let right: AudioNode = clean;
    if (typeof c.createStereoPanner === 'function') {
      const pL = c.createStereoPanner();
      pL.pan.value = -0.34;
      pL.connect(clean);
      left = pL;

      const pR = c.createStereoPanner();
      pR.pan.value = 0.34;
      pR.connect(clean);
      right = pR;
    }

    let metal: AudioNode = clean;
    if (typeof c.createWaveShaper === 'function') {
      const shaper = c.createWaveShaper();
      shaper.curve = this.distCurve;
      shaper.oversample = 'none';
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1950;
      lp.Q.value = 0.9;
      shaper.connect(lp);
      lp.connect(clean);
      metal = shaper;
    }

    return { master, clean, metal, left, right, expireAt: 0 };
  }

  private pruneFadingBuses(now: number): void {
    for (let i = this.fadingBuses.length - 1; i >= 0; i--) {
      if (now >= this.fadingBuses[i].expireAt) {
        try {
          this.fadingBuses[i].master.disconnect();
        } catch {
          // Ignore disconnect errors on already-detached nodes
        }
        this.fadingBuses.splice(i, 1);
      }
    }
  }

  private pruneVoices(now: number): void {
    let w = 0;
    for (let i = 0; i < this.voiceEnds.length; i++) {
      if (this.voiceEnds[i] > now) {
        this.voiceEnds[w++] = this.voiceEnds[i];
      }
    }
    this.voiceEnds.length = w;
  }

  private claimVoice(endTime: number, priority: boolean): boolean {
    const cap = priority ? MAX_VOICES + 4 : MAX_VOICES;
    if (this.voiceEnds.length >= cap) return false;
    this.voiceEnds.push(endTime);
    return true;
  }

  private scheduleStep(
    track: OstTrack,
    bus: TrackBus,
    step: number,
    t: number,
    stepSec: number,
  ): void {
    for (let li = 0; li < track.lanes.length; li++) {
      const lane = track.lanes[li];
      const cell = lane.steps[step];
      if (!cell) continue;
      const out = lane.voice === 'metalBass'
        ? bus.metal
        : lane.pan < -0.15
          ? bus.left
          : lane.pan > 0.15
            ? bus.right
            : bus.clean;

      if (Array.isArray(cell)) {
        const chordScale = 1 / Math.sqrt(cell.length);
        for (let ci = 0; ci < cell.length; ci++) {
          const ev = cell[ci];
          this.triggerVoice(lane.voice, ev, lane.gain * chordScale, t, stepSec, out);
        }
      } else {
        this.triggerVoice(lane.voice, cell as NoteEvent, lane.gain, t, stepSec, out);
      }
    }

    const drumHits = track.drums.steps[step];
    if (drumHits) {
      for (let di = 0; di < drumHits.length; di++) {
        this.triggerDrum(drumHits[di], track.drums.gain, t, bus.clean);
      }
    }
  }

  private triggerVoice(
    voice: SynthVoice,
    ev: NoteEvent,
    laneGain: number,
    t: number,
    stepSec: number,
    out: AudioNode,
  ): void {
    const freq = midiToHz(ev.midi);
    const dur = Math.max(0.05, ev.dur * stepSec);
    const vol = Math.min(0.45, Math.max(0.002, ev.vel * laneGain * 0.28));
    const priority = voice === 'lead' || voice === 'fluteLead' || voice === 'metalBass' || voice === 'warmBass';

    switch (voice) {
      case 'harpsichord':
        this.playHarpsichord(freq, dur, vol, t, out);
        break;
      case 'metalBass':
        this.playMetalBass(freq, dur, vol * 1.15, t, out);
        break;
      case 'warmBass':
        this.playWarmBass(freq, dur, vol * 1.1, t, out);
        break;
      case 'lead':
        this.playLead(freq, dur, vol * 0.95, t, out, priority);
        break;
      case 'fluteLead':
        this.playFluteLead(freq, dur, vol * 0.9, t, out);
        break;
      case 'bellChoir':
        this.playBellChoir(freq, dur, vol * 0.85, t, out);
        break;
      case 'bell':
        this.playBell(freq, dur, vol * 0.8, t, out);
        break;
      case 'piano':
        this.playPiano(freq, dur, vol * 0.9, t, out);
        break;
      case 'harp':
        this.playHarp(freq, dur, vol * 0.85, t, out);
        break;
      case 'pad':
        this.playPad(freq, dur, vol * 0.72, t, out);
        break;
    }
  }

  private playHarpsichord(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const release = Math.min(0.42, dur + 0.14);
    if (!this.claimVoice(t + release, false)) return;
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(Math.min(6000, freq * 5.2), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.6), t + release);
    f.Q.value = 1.6;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + release);

    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + release + 0.02);
  }

  private playMetalBass(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + dur + 0.06;
    if (!this.claimVoice(end, true)) return;
    const c = this.ctx;

    const o1 = c.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq, t);

    const o2 = c.createOscillator();
    o2.type = 'square';
    o2.frequency.setValueAtTime(freq * 0.5, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(2400, freq * 8), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(140, freq * 2.4), t + dur);
    f.Q.value = 1.8;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setValueAtTime(vol * 0.84, t + Math.max(0.01, dur * 0.72));
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    const g2 = c.createGain();
    g2.gain.value = 0.45;

    o1.connect(f);
    o2.connect(g2);
    g2.connect(f);
    f.connect(g);
    g.connect(out);

    o1.start(t);
    o2.start(t);
    o1.stop(end + 0.02);
    o2.stop(end + 0.02);
  }

  private playWarmBass(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + dur + 0.12;
    if (!this.claimVoice(end, true)) return;
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(620, t);
    f.frequency.exponentialRampToValueAtTime(220, end);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(end + 0.02);
  }

  private playLead(
    freq: number,
    dur: number,
    vol: number,
    t: number,
    out: AudioNode,
    priority: boolean,
  ): void {
    const end = t + dur + 0.1;
    if (!this.claimVoice(end, priority)) return;
    const c = this.ctx;

    const o1 = c.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq * 0.996, t);

    const o2 = c.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(freq * 1.004, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(5400, freq * 6.5), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.4), t + dur);
    f.Q.value = 2.4;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.65, t + 0.012);
    g.gain.setValueAtTime(vol * 0.54, t + Math.max(0.02, dur * 0.8));
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    o1.connect(f);
    o2.connect(f);
    f.connect(g);
    g.connect(out);

    o1.start(t);
    o2.start(t);
    o1.stop(end + 0.02);
    o2.stop(end + 0.02);
  }

  private playFluteLead(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + dur + 0.14;
    if (!this.claimVoice(end, true)) return;
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(3200, freq * 4), t);
    f.Q.value = 0.8;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.026);
    g.gain.setValueAtTime(vol * 0.82, t + Math.max(0.03, dur * 0.75));
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(end + 0.02);
  }

  private playBellChoir(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + Math.max(0.25, dur + 0.22);
    if (!this.claimVoice(end, false)) return;
    const c = this.ctx;

    // Warm cathedral choir pad oscillator
    const choir = c.createOscillator();
    choir.type = 'sawtooth';
    choir.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1250, t);
    f.Q.value = 1.4;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.65, t + Math.min(0.06, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    choir.connect(f);
    f.connect(g);
    g.connect(out);
    choir.start(t);
    choir.stop(end + 0.02);

    // Tubular bell overtone shimmer on note attack
    if (this.voiceEnds.length < MAX_VOICES - 2) {
      const bellEnd = t + Math.min(0.75, dur + 0.15);
      const bell = c.createOscillator();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2.756, t);
      const bg = c.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(vol * 0.24, t + 0.004);
      bg.gain.exponentialRampToValueAtTime(0.0001, bellEnd);
      bell.connect(bg);
      bg.connect(out);
      bell.start(t);
      bell.stop(bellEnd + 0.02);
    }
  }

  private playBell(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + Math.min(1.4, dur + 0.35);
    if (!this.claimVoice(end, false)) return;
    const c = this.ctx;

    const o1 = c.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);

    const o2 = c.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2.756, t);

    const g1 = c.createGain();
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(vol, t + 0.003);
    g1.gain.exponentialRampToValueAtTime(0.0001, end);

    const g2 = c.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(vol * 0.32, t + 0.002);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.45, (end - t) * 0.55));

    o1.connect(g1);
    g1.connect(out);
    o2.connect(g2);
    g2.connect(out);

    o1.start(t);
    o2.start(t);
    o1.stop(end + 0.02);
    o2.stop(end + 0.02);
  }

  private playPiano(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + Math.min(1.1, dur + 0.25);
    if (!this.claimVoice(end, false)) return;
    const c = this.ctx;

    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(2600, freq * 4.5), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.4), end);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(end + 0.02);
  }

  private playHarp(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + Math.min(0.85, dur + 0.25);
    if (!this.claimVoice(end, false)) return;
    const c = this.ctx;

    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(4200, freq * 6), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.5), end);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(end + 0.02);
  }

  private playPad(freq: number, dur: number, vol: number, t: number, out: AudioNode): void {
    const end = t + dur + 0.28;
    if (!this.claimVoice(end, false)) return;
    const c = this.ctx;

    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, t);

    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(920, t);
    f.Q.value = 0.7;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.12, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(end + 0.02);
  }

  private triggerDrum(ev: DrumEvent, laneGain: number, t: number, out: AudioNode): void {
    const vol = Math.min(0.55, Math.max(0.002, ev.vel * laneGain * 0.42));
    const c = this.ctx;

    switch (ev.hit) {
      case 'K': {
        const end = t + 0.14;
        if (!this.claimVoice(end, true)) return;
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(155, t);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.095);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * 1.25, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(end + 0.015);
        break;
      }
      case 'S': {
        const end = t + 0.16;
        if (!this.claimVoice(end, true)) return;
        const s = c.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(1900, t);
        f.Q.value = 0.9;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * 0.95, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        s.connect(f);
        f.connect(g);
        g.connect(out);
        s.start(t);
        s.stop(end + 0.015);

        const body = c.createOscillator();
        body.type = 'triangle';
        body.frequency.setValueAtTime(215, t);
        body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
        const bg = c.createGain();
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(vol * 0.55, t + 0.002);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        body.connect(bg);
        bg.connect(out);
        body.start(t);
        body.stop(t + 0.09);
        break;
      }
      case 'H':
      case 'O': {
        const dur = ev.hit === 'O' ? 0.19 : 0.045;
        const end = t + dur;
        if (!this.claimVoice(end, false)) return;
        const s = c.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const f = c.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.setValueAtTime(ev.hit === 'O' ? 6200 : 7400, t);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * 0.42, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        s.connect(f);
        f.connect(g);
        g.connect(out);
        s.start(t);
        s.stop(end + 0.01);
        break;
      }
      case 'A': {
        const end = t + 0.36;
        if (!this.claimVoice(end, false)) return;
        const partials = [880, 1342, 2118];
        for (let pi = 0; pi < partials.length; pi++) {
          const o = c.createOscillator();
          o.type = pi === 0 ? 'square' : 'sine';
          o.frequency.setValueAtTime(partials[pi], t);
          const g = c.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(vol * (pi === 0 ? 0.34 : 0.24), t + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, end - pi * 0.06);
          o.connect(g);
          g.connect(out);
          o.start(t);
          o.stop(end + 0.015);
        }
        break;
      }
      case 'C': {
        const end = t + 0.55;
        if (!this.claimVoice(end, false)) return;
        const s = c.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const f = c.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.setValueAtTime(4200, t);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * 0.52, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        s.connect(f);
        f.connect(g);
        g.connect(out);
        s.start(t);
        s.stop(end + 0.02);
        break;
      }
    }
  }
}
