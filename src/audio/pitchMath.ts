// made by alienGraphs | Pure DSP pitch and polyphonic chord detection math for acoustic upright pianos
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

// ===== YIN MONOPHONIC PITCH DETECTION =====
export function detectYinPitch(
  samples: Float32Array,
  sampleRate: number,
  noiseFloorRms: number,
  centsOffset = 0,
  threshold = 0.16
): DetectedPitch | null {
  const rms = computeRms(samples);
  if (rms < Math.max(0.012, noiseFloorRms * 2.2)) return null;

  const half = Math.floor(samples.length / 2);
  const minLag = Math.max(2, Math.floor(sampleRate / 2200)); // ~C#7
  const maxLag = Math.min(half - 2, Math.floor(sampleRate / 52)); // ~G#1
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

  if (bestTau === -1) {
    let minVal = 1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > 0.28 || bestTau === -1) return null;
  }

  // Parabolic interpolation around bestTau
  let refinedTau = bestTau;
  if (bestTau > minLag && bestTau < maxLag) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * s1 - s2 - s0;
    if (Math.abs(denom) > 1e-6) {
      refinedTau = bestTau + (s2 - s0) / (2 * denom);
    }
  }

  const freq = sampleRate / refinedTau;
  const midiFloat = freqToMidiFloat(freq, centsOffset);
  const midi = Math.round(midiFloat);
  if (midi < 28 || midi > 96) return null;

  const centsError = (midiFloat - midi) * 100;
  const confidence = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  return { midi, freq, confidence, centsError };
}

// ===== POLYPHONIC HARMONIC-COMB CHORD DETECTOR =====
function sampleMagnitudeAtFreq(
  magDb: Float32Array,
  freq: number,
  sampleRate: number,
  fftSize: number
): number {
  const bin = (freq * fftSize) / sampleRate;
  const idx = Math.round(bin);
  if (idx < 1 || idx >= magDb.length - 1) return -120;
  return Math.max(magDb[idx - 1], magDb[idx], magDb[idx + 1]);
}

export function detectPolyphonicMidis(
  magDb: Float32Array,
  sampleRate: number,
  fftSize: number,
  centsOffset = 0,
  expectedMidis: number[] = [],
  minMidi = 36,
  maxMidi = 88
): number[] {
  let peakDb = -120;
  for (let i = 2; i < magDb.length; i++) {
    if (magDb[i] > peakDb) peakDb = magDb[i];
  }
  if (peakDb < -64) return [];

  const scores: Array<{ midi: number; score: number }> = [];
  const expectedSet = new Set(expectedMidis);

  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const f0 = midiToFreq(midi, centsOffset);
    const db1 = sampleMagnitudeAtFreq(magDb, f0, sampleRate, fftSize);
    const db2 = sampleMagnitudeAtFreq(magDb, f0 * 2, sampleRate, fftSize);
    const db3 = sampleMagnitudeAtFreq(magDb, f0 * 3, sampleRate, fftSize);

    // Weighted harmonic comb in linear-normalized dB space
    const n1 = Math.max(0, db1 - (peakDb - 36));
    const n2 = Math.max(0, db2 - (peakDb - 36));
    const n3 = Math.max(0, db3 - (peakDb - 38));
    if (n1 < 6) continue;

    let score = n1 * 0.62 + n2 * 0.25 + n3 * 0.13;
    if (expectedSet.has(midi)) score *= 1.12;
    scores.push({ midi, score });
  }

  scores.sort((a, b) => b.score - a.score);
  if (scores.length === 0) return [];

  const topScore = scores[0].score;
  const threshold = Math.max(10, topScore * 0.62);
  const picked: number[] = [];

  for (const item of scores) {
    if (item.score < threshold || picked.length >= 4) break;
    // Suppress octave-above overtone ghosts if fundamental is much stronger
    const isUpperHarmonicGhost = picked.some(
      (p) => (item.midi - p === 12 || item.midi - p === 19) && !expectedSet.has(item.midi) && item.score < topScore * 0.85
    );
    const isAdjacentLeak = picked.some((p) => Math.abs(item.midi - p) === 1);
    if (!isUpperHarmonicGhost && !isAdjacentLeak) {
      picked.push(item.midi);
    }
  }
  return picked.sort((a, b) => a - b);
}

// ===== CALIBRATION HELPER =====
export function computeMiddleCCentsOffset(detectedFreq: number): number | null {
  if (detectedFreq < 245 || detectedFreq > 278) return null;
  const c4Standard = midiToFreq(60, 0);
  const cents = 1200 * Math.log2(detectedFreq / c4Standard);
  if (Math.abs(cents) > 75) return null;
  return Math.round(cents * 10) / 10;
}
