// made by alienGraphs | Hybrid FFT harmonic-comb + YIN pitch & chord DSP tuned for acoustic upright pianos
import { freqToMidiFloat, midiToFreq } from '../engine/musicTheory';
import type { DetectedPitch } from '../types/piano';

// ===== SIGNAL METRICS =====
export function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / samples.length);
}

function samplePeakDb(magDb: Float32Array, freq: number, sampleRate: number, fftSize: number): number {
  const bin = (freq * fftSize) / sampleRate;
  const idx = Math.round(bin);
  if (idx < 1 || idx >= magDb.length - 1) return -120;
  return Math.max(magDb[idx - 1], magDb[idx], magDb[idx + 1]);
}

function parabolicPeakFreq(magDb: Float32Array, approxFreq: number, sampleRate: number, fftSize: number): number {
  const center = Math.round((approxFreq * fftSize) / sampleRate);
  if (center < 2 || center >= magDb.length - 2) return approxFreq;
  let best = center;
  for (let i = center - 1; i <= center + 1; i++) {
    if (magDb[i] > magDb[best]) best = i;
  }
  const a = magDb[best - 1];
  const b = magDb[best];
  const c = magDb[best + 1];
  const denom = a - 2 * b + c;
  const shift = Math.abs(denom) > 1e-6 ? 0.5 * (a - c) / denom : 0;
  return ((best + Math.max(-0.5, Math.min(0.5, shift))) * sampleRate) / fftSize;
}

// ===== YIN MONOPHONIC PITCH DETECTION =====
export function detectYinPitch(
  samples: Float32Array,
  sampleRate: number,
  noiseFloorRms: number,
  centsOffset = 0,
  threshold = 0.14
): DetectedPitch | null {
  const rms = computeRms(samples);
  if (rms < Math.max(0.012, noiseFloorRms * 2.2)) return null;

  const half = Math.floor(samples.length / 2);
  const minLag = Math.max(2, Math.floor(sampleRate / 3600)); // ~A7
  const maxLag = Math.min(half - 2, Math.floor(sampleRate / 65)); // ~C2 (rejects sub-bass hammer thump)
  if (maxLag <= minLag) return null;

  const diff = new Float32Array(maxLag + 1);
  for (let tau = minLag; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const d = samples[i] - samples[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  const cmndf = new Float32Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  let bestTau = -1;
  for (let tau = minLag; tau < maxLag; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxLag && cmndf[tau + 1] < cmndf[tau]) tau++;
      bestTau = tau;
      break;
    }
  }
  if (bestTau === -1) return null;

  let refinedTau = bestTau;
  if (bestTau > minLag && bestTau < maxLag) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * s1 - s2 - s0;
    if (Math.abs(denom) > 1e-6) refinedTau = bestTau + (s2 - s0) / (2 * denom);
  }

  const freq = sampleRate / refinedTau;
  const midiFloat = freqToMidiFloat(freq, centsOffset);
  const midi = Math.round(midiFloat);
  if (midi < 33 || midi > 104) return null;

  return {
    midi,
    freq,
    confidence: Math.max(0, Math.min(1, 1 - cmndf[bestTau])),
    centsError: (midiFloat - midi) * 100,
  };
}

// ===== OCTAVE-VERIFIED SPECTRAL FUNDAMENTAL (FIXES LEFT-KEY GHOSTS) =====
export function detectSpectralFundamental(
  magDb: Float32Array,
  sampleRate: number,
  fftSize: number,
  centsOffset = 0,
  minMidi = 33,
  maxMidi = 104
): DetectedPitch | null {
  let peakDb = -120;
  // Ignore sub-85Hz mechanical hammer/pedal rumble when finding peak
  const minPeakBin = Math.max(2, Math.floor((85 * fftSize) / sampleRate));
  for (let i = minPeakBin; i < magDb.length; i++) {
    if (magDb[i] > peakDb) peakDb = magDb[i];
  }
  if (peakDb < -62) return null;

  const floorDb = peakDb - 34;
  let bestMidi = -1;
  let bestScore = 0;

  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const f0 = midiToFreq(midi, centsOffset);
    const db1 = samplePeakDb(magDb, f0, sampleRate, fftSize);
    if (db1 < floorDb + 8) continue; // Must have a real fundamental peak!

    // Piano harmonic-comb sharpness check: reject broadband human voice formants & room chatter
    const valleyLow = samplePeakDb(magDb, f0 * 0.78, sampleRate, fftSize);
    const valleyHigh = samplePeakDb(magDb, f0 * 1.38, sampleRate, fftSize);
    const valleyDb = Math.max(valleyLow, valleyHigh);
    if (db1 - valleyDb < 9.5) continue;

    const db2 = samplePeakDb(magDb, f0 * 2, sampleRate, fftSize);
    const db3 = samplePeakDb(magDb, f0 * 3, sampleRate, fftSize);
    const db4 = samplePeakDb(magDb, f0 * 4, sampleRate, fftSize);

    const n1 = Math.max(0, db1 - floorDb);
    const n2 = Math.max(0, db2 - floorDb);
    const n3 = Math.max(0, db3 - floorDb);
    const n4 = Math.max(0, db4 - floorDb);

    // Reject lower-octave subharmonic ghost: if f0/2 has no real odd harmonic at 1.5*f0, don't boost lower octaves
    let score = n1 * 0.56 + n2 * 0.24 + n3 * 0.13 + n4 * 0.07;

    // Gentle high-pass weight to suppress low-end upright cabinet resonance
    if (midi < 45) score *= 0.88;

    // Penalize if exact half-frequency (one octave below) ALSO has strong energy + strong 3rd harmonic of half-freq
    if (midi - 12 >= minMidi) {
      const subDb = samplePeakDb(magDb, f0 * 0.5, sampleRate, fftSize);
      const oddDb = samplePeakDb(magDb, f0 * 1.5, sampleRate, fftSize);
      if (subDb > db1 - 5 && oddDb > floorDb + 10) {
        score *= 0.72;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMidi = midi;
    }
  }

  if (bestMidi === -1 || bestScore < 12) return null;

  const nominalFreq = midiToFreq(bestMidi, centsOffset);
  const refinedFreq = parabolicPeakFreq(magDb, nominalFreq, sampleRate, fftSize);
  const midiFloat = freqToMidiFloat(refinedFreq, centsOffset);
  const centsError = (midiFloat - bestMidi) * 100;
  if (Math.abs(centsError) > 40) return null;
  return {
    midi: bestMidi,
    freq: refinedFreq,
    confidence: Math.min(1, bestScore / 30),
    centsError,
  };
}

// ===== POLYPHONIC HARMONIC-COMB CHORD DETECTOR =====
export function detectPolyphonicMidis(
  magDb: Float32Array,
  sampleRate: number,
  fftSize: number,
  centsOffset = 0,
  expectedMidis: number[] = [],
  minMidi = 36,
  maxMidi = 96
): number[] {
  let peakDb = -120;
  const minPeakBin = Math.max(2, Math.floor((85 * fftSize) / sampleRate));
  for (let i = minPeakBin; i < magDb.length; i++) {
    if (magDb[i] > peakDb) peakDb = magDb[i];
  }
  if (peakDb < -62) return [];

  const floorDb = peakDb - 34;
  const scores: Array<{ midi: number; score: number }> = [];
  const expectedSet = new Set(expectedMidis);

  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const f0 = midiToFreq(midi, centsOffset);
    const db1 = samplePeakDb(magDb, f0, sampleRate, fftSize);
    if (db1 < floorDb + 9) continue;

    // Reject broadband voice formants (high energy on both sides) without masking adjacent chord tones
    const valleyLow = samplePeakDb(magDb, f0 * 0.945, sampleRate, fftSize);
    const valleyHigh = samplePeakDb(magDb, f0 * 1.058, sampleRate, fftSize);
    if (db1 - Math.min(valleyLow, valleyHigh) < 8.5) continue;

    const db2 = samplePeakDb(magDb, f0 * 2, sampleRate, fftSize);
    const db3 = samplePeakDb(magDb, f0 * 3, sampleRate, fftSize);
    const n1 = Math.max(0, db1 - floorDb);
    const n2 = Math.max(0, db2 - floorDb);
    const n3 = Math.max(0, db3 - floorDb);

    let score = n1 * 0.64 + n2 * 0.24 + n3 * 0.12;
    if (expectedSet.has(midi)) score *= 1.22;
    scores.push({ midi, score });
  }

  scores.sort((a, b) => b.score - a.score);
  if (scores.length === 0) return [];

  const topScore = scores[0].score;
  const baseThreshold = Math.max(10, topScore * 0.42);
  const expectedThreshold = Math.max(9, topScore * 0.34);
  const picked: number[] = [];

  for (const item of scores) {
    const req = expectedSet.has(item.midi) ? expectedThreshold : baseThreshold;
    if (item.score < req || picked.length >= 5) continue;
    const isOctaveGhost = picked.some(
      (p) => (item.midi - p === 12 || item.midi - p === 19) && !expectedSet.has(item.midi) && item.score < topScore * 0.62
    );
    const isAdjacentLeak = picked.some((p) => Math.abs(item.midi - p) === 1 && !expectedSet.has(item.midi));
    if (!isOctaveGhost && !isAdjacentLeak) picked.push(item.midi);
  }
  return picked.sort((a, b) => a - b);
}

// ===== CALIBRATION HELPER (C4 OR ANY C OCTAVE) =====
export interface CalibrationPitchCheck {
  midi: number;
  isMiddleC: boolean;
  isAnyC: boolean;
  centsOffset: number;
}

export function evaluateCalibrationPitch(detectedFreq: number): CalibrationPitchCheck | null {
  if (detectedFreq < 60 || detectedFreq > 2200) return null;
  const midiFloat = freqToMidiFloat(detectedFreq, 0);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 1000) / 10;
  if (Math.abs(cents) > 50) return null;
  const semitone = ((midi % 12) + 12) % 12;
  return {
    midi,
    isMiddleC: midi === 60,
    isAnyC: semitone === 0 && midi >= 36 && midi <= 84,
    centsOffset: cents,
  };
}

export function computeMiddleCCentsOffset(detectedFreq: number): number | null {
  const res = evaluateCalibrationPitch(detectedFreq);
  if (!res || !res.isMiddleC) return null;
  return res.centsOffset;
}
