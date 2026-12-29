// made by alienGraphs | Multi-voice Web Audio piano synth (Grand, Upright, E-Piano) with Concert Hall Reverb and velocity dynamics
import { midiToFreq } from '../engine/musicTheory';
import {
  buildConcertHallImpulse,
  clampToneMix,
  computeVelocityCurve,
  loadSavedToneMix,
  saveToneMix,
  type ToneMixSettings,
} from './concertReverb';

export type { ToneMixSettings };

// ===== TYPES & PRESETS =====
export type PianoVoicePreset = 'grand' | 'upright' | 'electric';

export interface VoicePresetSpec {
  id: PianoVoicePreset;
  label: string;
  harmonics: ReadonlyArray<{ ratio: number; gain: number; type: OscillatorType; detuneCents?: number }>;
  attackSec: number;
  decaySec: number;
  sustainRatio: number;
  tailSec: number;
  brightnessBase: number;
  brightnessVel: number;
  filterFloor: number;
  hammerGain: number;
  hammerFreqHz: number;
  tineGain: number;
}

export const VOICE_PRESETS: Record<PianoVoicePreset, VoicePresetSpec> = {
  grand: {
    id: 'grand',
    label: 'Grand',
    harmonics: [
      { ratio: 1, gain: 0.62, type: 'triangle', detuneCents: -0.7 },
      { ratio: 1, gain: 0.44, type: 'sine', detuneCents: 0.8 },
      { ratio: 2, gain: 0.30, type: 'sine', detuneCents: 0.4 },
      { ratio: 3, gain: 0.12, type: 'sine', detuneCents: -0.5 },
      { ratio: 4, gain: 0.055, type: 'sine' },
    ],
    attackSec: 0.008,
    decaySec: 0.28,
    sustainRatio: 0.24,
    tailSec: 4.1,
    brightnessBase: 4.2,
    brightnessVel: 7.4,
    filterFloor: 920,
    hammerGain: 0.16,
    hammerFreqHz: 2400,
    tineGain: 0,
  },
  upright: {
    id: 'upright',
    label: 'Upright',
    harmonics: [
      { ratio: 1, gain: 0.78, type: 'triangle' },
      { ratio: 2, gain: 0.24, type: 'sine' },
      { ratio: 3, gain: 0.075, type: 'sine' },
    ],
    attackSec: 0.012,
    decaySec: 0.24,
    sustainRatio: 0.18,
    tailSec: 3.1,
    brightnessBase: 3.4,
    brightnessVel: 5.8,
    filterFloor: 780,
    hammerGain: 0.11,
    hammerFreqHz: 1550,
    tineGain: 0,
  },
  electric: {
    id: 'electric',
    label: 'E-Piano',
    harmonics: [
      { ratio: 1, gain: 0.82, type: 'sine' },
      { ratio: 2, gain: 0.16, type: 'sine', detuneCents: 1.2 },
      { ratio: 3, gain: 0.045, type: 'triangle' },
    ],
    attackSec: 0.006,
    decaySec: 0.32,
    sustainRatio: 0.32,
    tailSec: 3.6,
    brightnessBase: 3.0,
    brightnessVel: 4.8,
    filterFloor: 1100,
    hammerGain: 0.04,
    hammerFreqHz: 3200,
    tineGain: 0.14,
  },
};

const STORAGE_KEY = 'pianator_voice_preset_v1';

interface PianoVoice {
  stop: () => void;
}

// ===== PIANO SYNTHESIZER =====
export class PianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private sustainDown = false;
  private preset: PianoVoicePreset = 'grand';
  private toneMix: ToneMixSettings;
  private activeVoices = new Map<number, PianoVoice>();
  private sustainedMidis = new Set<number>();
  private sustainListeners = new Set<(down: boolean) => void>();

  constructor() {
    this.preset = this.loadSavedPreset();
    this.toneMix = loadSavedToneMix();
  }

  private loadSavedPreset(): PianoVoicePreset {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (saved === 'grand' || saved === 'upright' || saved === 'electric') return saved;
    } catch {
      // Ignore storage errors in restricted environments
    }
    return 'grand';
  }

  public getVoicePreset(): PianoVoicePreset {
    return this.preset;
  }

  public setVoicePreset(preset: PianoVoicePreset): void {
    this.preset = preset;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, preset);
    } catch {
      // Ignore storage errors
    }
  }

  // ===== TONE MIX & CONCERT HALL REVERB =====
  public getToneMix(): ToneMixSettings {
    return { ...this.toneMix };
  }

  public setToneMix(partial: Partial<ToneMixSettings>): ToneMixSettings {
    this.toneMix = clampToneMix(partial, this.toneMix);
    saveToneMix(this.toneMix);
    this.applyToneMixGains();
    return { ...this.toneMix };
  }

  private applyToneMixGains(): void {
    if (!this.ctx || !this.masterGain || !this.dryGain || !this.reverbSendGain) return;
    const now = this.ctx.currentTime;
    const wet = this.toneMix.reverbEnabled ? this.toneMix.reverbMix * 0.68 : 0;
    const dry = this.toneMix.reverbEnabled ? Math.max(0.72, 1 - this.toneMix.reverbMix * 0.24) : 1;
    this.masterGain.gain.setTargetAtTime(0.54 * this.toneMix.volume, now, 0.015);
    this.dryGain.gain.setTargetAtTime(dry, now, 0.015);
    this.reverbSendGain.gain.setTargetAtTime(wet, now, 0.02);
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.masterGain = this.ctx.createGain();
      this.dryGain = this.ctx.createGain();
      this.reverbSendGain = this.ctx.createGain();

      const convolver = this.ctx.createConvolver();
      convolver.buffer = buildConcertHallImpulse(this.ctx, 2.0, 2.6);

      this.dryGain.connect(this.masterGain);
      this.reverbSendGain.connect(convolver);
      convolver.connect(this.masterGain);
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this.noiseBuffer = this.buildHammerNoiseBuffer(this.ctx);
      this.applyToneMixGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.max(256, Math.floor(ctx.sampleRate * 0.032));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buf;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopAll();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // ===== SUSTAIN PEDAL (CC64 / TOUCH / SHIFT) =====
  public onSustainChange(fn: (down: boolean) => void): () => void {
    this.sustainListeners.add(fn);
    return () => this.sustainListeners.delete(fn);
  }

  public setSustain(down: boolean): void {
    const changed = this.sustainDown !== down;
    this.sustainDown = down;
    if (!down && this.sustainedMidis.size > 0) {
      const toRelease = [...this.sustainedMidis];
      this.sustainedMidis.clear();
      for (const midi of toRelease) {
        this.releaseVoiceImmediate(midi);
      }
    }
    if (changed) {
      for (const fn of this.sustainListeners) fn(down);
    }
  }

  public isSustainDown(): boolean {
    return this.sustainDown;
  }

  // ===== METRONOME WOODBLOCK CLICK =====
  public playMetronomeClick(accent: boolean, volume = 0.55): void {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = accent ? 'triangle' : 'sine';
    const baseHz = accent ? 1480 : 960;
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.62, now + 0.038);

    const peak = Math.max(0.08, Math.min(0.85, volume * (accent ? 1.15 : 0.78)));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // ===== NOTE ON / OFF =====
  public noteOn(midi: number, velocity = 0.78, autoStopSec?: number): void {
    const ctx = this.ensureContext(false);
    if (!ctx || !this.dryGain || !this.reverbSendGain) return;

    this.sustainedMidis.delete(midi);
    this.releaseVoiceImmediate(midi);
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const vel = computeVelocityCurve(velocity);
    const spec = VOICE_PRESETS[this.preset];
    const bright = this.toneMix.brightness;
    const attackSec = Math.max(0.004, spec.attackSec * (1.22 - vel * 0.38));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vel * 0.54, now + attackSec);
    env.gain.exponentialRampToValueAtTime(Math.max(0.035, vel * spec.sustainRatio), now + spec.decaySec);
    env.gain.exponentialRampToValueAtTime(0.001, now + spec.tailSec);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakBrightness = Math.min(11500, Math.max(520, freq * (spec.brightnessBase + vel * spec.brightnessVel) * bright));
    const settleBrightness = Math.max(spec.filterFloor * (0.65 + bright * 0.35), freq * (1.7 + vel * 1.5) * bright);
    filter.frequency.setValueAtTime(peakBrightness, now);
    filter.frequency.exponentialRampToValueAtTime(Math.min(10500, settleBrightness), now + 0.48);

    const oscs: OscillatorNode[] = [];
    for (const h of spec.harmonics) {
      const osc = ctx.createOscillator();
      osc.type = h.type;
      osc.frequency.setValueAtTime(freq * h.ratio, now);
      if (h.detuneCents) osc.detune.setValueAtTime(h.detuneCents, now);
      const g = ctx.createGain();
      const harmonicScale = h.ratio === 1 ? 1 : (0.7 + vel * 0.5) * (0.75 + bright * 0.25);
      g.gain.value = h.gain * harmonicScale;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    // Acoustic hammer-felt transient noise burst
    if (this.noiseBuffer && spec.hammerGain > 0) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(6200, (spec.hammerFreqHz + freq * 0.7) * bright), now);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(spec.hammerGain * vel * (0.7 + bright * 0.3), now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(env);
      noise.start(now);
      noise.stop(now + 0.03);
    }

    // Electric piano bell-tine transient ping
    if (spec.tineGain > 0) {
      const tine = ctx.createOscillator();
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 7, now);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(spec.tineGain * vel * bright, now);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      tine.connect(tg);
      tg.connect(env);
      tine.start(now);
      tine.stop(now + 0.16);
    }

    filter.connect(env);
    env.connect(this.dryGain);
    env.connect(this.reverbSendGain);

    let stopped = false;
    const stop = (): void => {
      if (stopped || !this.ctx) return;
      stopped = true;
      const t = this.ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(Math.max(0.0001, env.gain.value), t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      for (const osc of oscs) osc.stop(t + 0.18);
    };

    this.activeVoices.set(midi, { stop });
    if (autoStopSec && autoStopSec > 0) {
      window.setTimeout(() => {
        if (this.activeVoices.get(midi)?.stop === stop) {
          this.releaseVoiceImmediate(midi);
        }
      }, autoStopSec * 1000);
    }
  }

  public noteOff(midi: number): void {
    if (this.sustainDown && this.activeVoices.has(midi)) {
      this.sustainedMidis.add(midi);
      return;
    }
    this.releaseVoiceImmediate(midi);
  }

  private releaseVoiceImmediate(midi: number): void {
    const voice = this.activeVoices.get(midi);
    if (voice) {
      voice.stop();
      this.activeVoices.delete(midi);
    }
  }

  public stopAll(): void {
    this.setSustain(false);
    this.sustainedMidis.clear();
    for (const voice of this.activeVoices.values()) voice.stop();
    this.activeVoices.clear();
  }
}
