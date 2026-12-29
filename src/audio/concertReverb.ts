// made by alienGraphs | Lightweight Web Audio Concert Hall impulse-response generator, tone mix storage, and velocity curve

// ===== TYPES & DEFAULTS =====
export interface ToneMixSettings {
  reverbEnabled: boolean;
  reverbMix: number;
  brightness: number;
  volume: number;
}

export const DEFAULT_TONE_MIX: Readonly<ToneMixSettings> = {
  reverbEnabled: true,
  reverbMix: 0.24,
  brightness: 1.0,
  volume: 0.8,
};

const TONE_STORAGE_KEY = 'pianator_tone_mix_v1';

// ===== PURE CLAMPING & VELOCITY CURVE =====
export function clampToneMix(partial: Partial<ToneMixSettings>, base: ToneMixSettings = DEFAULT_TONE_MIX): ToneMixSettings {
  const num = (v: unknown, fallback: number, min: number, max: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
  };

  return {
    reverbEnabled: typeof partial.reverbEnabled === 'boolean' ? partial.reverbEnabled : base.reverbEnabled,
    reverbMix: num(partial.reverbMix, base.reverbMix, 0, 0.85),
    brightness: num(partial.brightness, base.brightness, 0.5, 1.5),
    volume: num(partial.volume, base.volume, 0.1, 1.0),
  };
}

export function computeVelocityCurve(rawVelocity: number): number {
  const clamped = Math.max(0.05, Math.min(1, Number.isFinite(rawVelocity) ? rawVelocity : 0.78));
  // Gentle concave-to-linear piano touch curve: expressive pianissimo without losing forte punch
  return Math.max(0.08, Math.min(1, 0.08 + Math.pow(clamped, 1.18) * 0.92));
}

// ===== LOCAL STORAGE HELPERS =====
export function loadSavedToneMix(): ToneMixSettings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(TONE_STORAGE_KEY) : null;
    if (!raw) return { ...DEFAULT_TONE_MIX };
    const parsed = JSON.parse(raw) as Partial<ToneMixSettings>;
    return clampToneMix(parsed);
  } catch {
    return { ...DEFAULT_TONE_MIX };
  }
}

export function saveToneMix(mix: ToneMixSettings): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TONE_STORAGE_KEY, JSON.stringify(mix));
    }
  } catch {
    // Ignore restricted storage environments
  }
}

// ===== CONCERT HALL IMPULSE RESPONSE =====
export function generateImpulseSamples(
  sampleRate: number,
  durationSec = 2.0,
  decay = 2.6
): { left: Float32Array; right: Float32Array } {
  const rate = Math.max(8000, Math.round(sampleRate));
  const len = Math.max(1024, Math.floor(rate * Math.max(0.4, Math.min(4.0, durationSec))));
  const left = new Float32Array(len);
  const right = new Float32Array(len);

  // Deterministic PRNG (Mulberry32) so hall acoustics are warm, smooth, and reproducible
  let seed = 0x51a7c0de;
  const nextRand = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Early hall reflections (subtle stereo spread)
  const taps: ReadonlyArray<{ ms: number; l: number; r: number }> = [
    { ms: 13, l: 0.52, r: 0.36 },
    { ms: 24, l: 0.34, r: 0.48 },
    { ms: 37, l: 0.28, r: 0.24 },
    { ms: 53, l: 0.19, r: 0.26 },
  ];
  for (const tap of taps) {
    const idx = Math.min(len - 1, Math.floor((tap.ms / 1000) * rate));
    left[idx] += tap.l;
    right[idx] += tap.r;
  }

  // Diffused warm hall tail with one-pole lowpass damping
  let lpL = 0;
  let lpR = 0;
  const preDelaySamples = Math.floor(0.016 * rate);
  for (let i = preDelaySamples; i < len; i++) {
    const progress = (i - preDelaySamples) / Math.max(1, len - preDelaySamples);
    const env = Math.pow(1 - progress, decay);
    const damp = 0.28 + (1 - progress) * 0.38;
    const rawL = (nextRand() * 2 - 1) * env * 0.55;
    const rawR = (nextRand() * 2 - 1) * env * 0.55;
    lpL = lpL + damp * (rawL - lpL);
    lpR = lpR + damp * (rawR - lpR);
    left[i] += lpL;
    right[i] += lpR;
  }

  return { left, right };
}

export function buildConcertHallImpulse(ctx: AudioContext, durationSec = 2.0, decay = 2.6): AudioBuffer {
  const { left, right } = generateImpulseSamples(ctx.sampleRate, durationSec, decay);
  const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
  buffer.copyToChannel(left, 0);
  buffer.copyToChannel(right, 1);
  return buffer;
}
