/**
 * Instance-level, dt-normalized audio telemetry for Arknights Kinetic Canvas.
 *
 * Strictly avoids module-level mutable audio globals and fake frame-modulo beats.
 * Every smoothing constant is normalized with `1 - exp(-dt / tau)` so 60Hz, 120Hz,
 * and variable test step intervals produce consistent dynamics.
 */

import { clamp } from "./arknightsTheme";

export interface ArkAudioFrame {
  subBass: number;
  bass: number;
  lowMid: number;
  mid: number;
  high: number;
  energy: number;
  centroid: number;
  flux: number;
  beatHit: boolean;
  beatPulse: number;
  snarePulse: number;
  /** Seconds elapsed since the most recent detected onset. */
  hitAge: number;
  /** True when live audio spectrum has meaningful signal. */
  hasSignal: boolean;
  /** 32-band logarithmically spaced spectrum [0..1] (reused Float32Array). */
  bars32: Float32Array;
  /** 32-band gravity peak-hold caps [0..1] (reused Float32Array). */
  peaks32: Float32Array;
  /** 64-sample synthetic oscilloscope waveform [-1..1] (reused Float32Array). */
  synthWave: Float32Array;
}

const BAND_COUNT = 32;
const WAVE_SAMPLES = 64;
const ONSET_REFRACTORY_SEC = 0.24;
const SNARE_REFRACTORY_SEC = 0.2;

function expAlpha(dtSec: number, tauSec: number): number {
  if (tauSec <= 0) return 1;
  return 1 - Math.exp(-Math.max(0.0001, dtSec) / tauSec);
}

export class ArkAudioTelemetry {
  private smoothSubBass = 0;
  private smoothBass = 0;
  private smoothLowMid = 0;
  private smoothMid = 0;
  private smoothHigh = 0;
  private smoothEnergy = 0;
  private smoothCentroid = 0.35;

  private prevSpectrum = new Float32Array(BAND_COUNT);
  private bars32 = new Float32Array(BAND_COUNT);
  private peaks32 = new Float32Array(BAND_COUNT);
  private synthWave = new Float32Array(WAVE_SAMPLES);

  private fluxBaseline = 0.04;
  private snareBaseline = 0.04;
  private lastBeatTime = -10;
  private lastSnareTime = -10;
  private beatPulse = 0;
  private snarePulse = 0;
  private wavePhase = 0;

  private readonly frame: ArkAudioFrame = {
    subBass: 0,
    bass: 0,
    lowMid: 0,
    mid: 0,
    high: 0,
    energy: 0,
    centroid: 0.35,
    flux: 0,
    beatHit: false,
    beatPulse: 0,
    snarePulse: 0,
    hitAge: 10,
    hasSignal: false,
    bars32: this.bars32,
    peaks32: this.peaks32,
    synthWave: this.synthWave,
  };

  reset(): void {
    this.smoothSubBass = 0;
    this.smoothBass = 0;
    this.smoothLowMid = 0;
    this.smoothMid = 0;
    this.smoothHigh = 0;
    this.smoothEnergy = 0;
    this.smoothCentroid = 0.35;
    this.prevSpectrum.fill(0);
    this.bars32.fill(0);
    this.peaks32.fill(0);
    this.synthWave.fill(0);
    this.fluxBaseline = 0.04;
    this.snareBaseline = 0.04;
    this.lastBeatTime = -10;
    this.lastSnareTime = -10;
    this.beatPulse = 0;
    this.snarePulse = 0;
    this.wavePhase = 0;
  }

  update(
    data: Uint8Array | undefined,
    rawDtSec: number,
    timeSec: number,
    reactToMusic = true
  ): ArkAudioFrame {
    const dt = clamp(Number.isFinite(rawDtSec) ? rawDtSec : 1 / 60, 0.001, 0.12);
    const len = data?.length ?? 0;

    let rawSub = 0;
    let rawBass = 0;
    let rawLowMid = 0;
    let rawMid = 0;
    let rawHigh = 0;
    let totalSum = 0;
    let weightedBinSum = 0;

    if (reactToMusic && data && len > 0) {
      const subEnd = Math.max(1, Math.min(len, 3));
      const bassEnd = Math.max(subEnd + 1, Math.min(len, 10));
      const lowMidEnd = Math.max(bassEnd + 1, Math.min(len, 28));
      const midEnd = Math.max(lowMidEnd + 1, Math.min(len, 68));

      for (let i = 0; i < len; i += 1) {
        const v = (data[i] ?? 0) / 255;
        totalSum += v;
        weightedBinSum += v * (i / Math.max(1, len - 1));
        if (i < subEnd) rawSub += v;
        else if (i < bassEnd) rawBass += v;
        else if (i < lowMidEnd) rawLowMid += v;
        else if (i < midEnd) rawMid += v;
        else rawHigh += v;
      }

      rawSub /= subEnd;
      rawBass /= Math.max(1, bassEnd - subEnd);
      rawLowMid /= Math.max(1, lowMidEnd - bassEnd);
      rawMid /= Math.max(1, midEnd - lowMidEnd);
      rawHigh /= Math.max(1, len - midEnd);
    }

    const rawEnergy = len > 0 ? totalSum / len : 0;
    const hasSignal = reactToMusic && rawEnergy > 0.012;
    const rawCentroid = totalSum > 0.001 ? weightedBinSum / totalSum : 0.35;

    // dt-normalized smoothing (fast attack, controlled release)
    const fastA = expAlpha(dt, 0.045);
    const medA = expAlpha(dt, 0.09);
    const slowA = expAlpha(dt, 0.38);

    this.smoothSubBass += (rawSub - this.smoothSubBass) * fastA;
    this.smoothBass += (rawBass - this.smoothBass) * fastA;
    this.smoothLowMid += (rawLowMid - this.smoothLowMid) * medA;
    this.smoothMid += (rawMid - this.smoothMid) * medA;
    this.smoothHigh += (rawHigh - this.smoothHigh) * medA;
    this.smoothEnergy += (rawEnergy - this.smoothEnergy) * medA;
    this.smoothCentroid += (rawCentroid - this.smoothCentroid) * slowA;

    // 32-band log-spaced spectrum + spectral flux
    let lowFlux = 0;
    let highFlux = 0;
    const barSmooth = expAlpha(dt, 0.05);
    const peakGravity = 0.55 * dt;

    for (let b = 0; b < BAND_COUNT; b += 1) {
      let bandVal = 0;
      if (hasSignal && data && len > 0) {
        const t0 = b / BAND_COUNT;
        const t1 = (b + 1) / BAND_COUNT;
        const idx0 = Math.floor(Math.pow(t0, 1.45) * (len - 1));
        const idx1 = Math.max(idx0 + 1, Math.min(len, Math.ceil(Math.pow(t1, 1.45) * len)));
        let sum = 0;
        for (let k = idx0; k < idx1; k += 1) {
          sum += (data[k] ?? 0) / 255;
        }
        bandVal = sum / Math.max(1, idx1 - idx0);
      } else {
        // Subtle idle telemetry carrier so PRTS bars stay alive even in standby
        const carrier =
          0.08 +
          0.06 * Math.sin(timeSec * 1.4 + b * 0.42) +
          0.03 * Math.cos(timeSec * 2.7 - b * 0.25);
        bandVal = clamp(carrier, 0.02, 0.22);
      }

      const diff = bandVal - this.prevSpectrum[b]!;
      if (diff > 0) {
        if (b < 8) lowFlux += diff;
        else if (b >= 10 && b < 24) highFlux += diff;
      }
      this.prevSpectrum[b] = bandVal;

      const nextBar = this.bars32[b]! + (bandVal - this.bars32[b]!) * barSmooth;
      this.bars32[b] = nextBar;
      this.peaks32[b] = Math.max(nextBar, Math.max(0, this.peaks32[b]! - peakGravity));
    }

    const normLowFlux = lowFlux / 8;
    const normHighFlux = highFlux / 14;
    this.fluxBaseline += (normLowFlux - this.fluxBaseline) * expAlpha(dt, 0.45);
    this.snareBaseline += (normHighFlux - this.snareBaseline) * expAlpha(dt, 0.45);

    if (timeSec < this.lastBeatTime) {
      this.lastBeatTime = timeSec - ONSET_REFRACTORY_SEC;
    }
    const timeSinceBeat = timeSec - this.lastBeatTime;
    const beatThreshold = Math.max(0.055, this.fluxBaseline * 1.75 + 0.025);
    const beatHit =
      hasSignal &&
      timeSinceBeat >= ONSET_REFRACTORY_SEC &&
      normLowFlux > beatThreshold &&
      (rawSub + rawBass) * 0.5 > 0.24;

    if (beatHit) {
      this.lastBeatTime = timeSec;
      this.beatPulse = 1;
    } else {
      this.beatPulse *= Math.exp(-dt / 0.17);
    }

    if (timeSec < this.lastSnareTime) {
      this.lastSnareTime = timeSec - SNARE_REFRACTORY_SEC;
    }
    const timeSinceSnare = timeSec - this.lastSnareTime;
    const snareThreshold = Math.max(0.045, this.snareBaseline * 1.8 + 0.02);
    const snareHit =
      hasSignal && timeSinceSnare >= SNARE_REFRACTORY_SEC && normHighFlux > snareThreshold;
    if (snareHit) {
      this.lastSnareTime = timeSec;
      this.snarePulse = 1;
    } else {
      this.snarePulse *= Math.exp(-dt / 0.14);
    }

    // Synthetic oscilloscope waveform (audio-modulated harmonic blend)
    const speed = 3.2 + this.smoothEnergy * 9.5 + this.beatPulse * 4.0;
    this.wavePhase = (this.wavePhase + dt * speed) % (Math.PI * 200);
    const amp = hasSignal
      ? clamp(0.22 + this.smoothEnergy * 0.85 + this.beatPulse * 0.3, 0.15, 1)
      : 0.24;
    for (let i = 0; i < WAVE_SAMPLES; i += 1) {
      const u = i / (WAVE_SAMPLES - 1);
      const env = Math.sin(Math.PI * u);
      const b1 = this.bars32[2] ?? 0.1;
      const b2 = this.bars32[9] ?? 0.1;
      const b3 = this.bars32[19] ?? 0.1;
      const s =
        Math.sin(u * Math.PI * 4 + this.wavePhase) * (0.48 + b1 * 0.6) +
        Math.sin(u * Math.PI * 10 - this.wavePhase * 1.7) * (0.28 + b2 * 0.55) +
        Math.sin(u * Math.PI * 22 + this.wavePhase * 2.9) * (0.14 + b3 * 0.45);
      this.synthWave[i] = clamp(s * env * amp, -1, 1);
    }

    this.frame.subBass = this.smoothSubBass;
    this.frame.bass = this.smoothBass;
    this.frame.lowMid = this.smoothLowMid;
    this.frame.mid = this.smoothMid;
    this.frame.high = this.smoothHigh;
    this.frame.energy = this.smoothEnergy;
    this.frame.centroid = this.smoothCentroid;
    this.frame.flux = normLowFlux;
    this.frame.beatHit = beatHit;
    this.frame.beatPulse = this.beatPulse;
    this.frame.snarePulse = this.snarePulse;
    this.frame.hitAge = Math.max(0, timeSec - this.lastBeatTime);
    this.frame.hasSignal = hasSignal;

    return this.frame;
  }
}
