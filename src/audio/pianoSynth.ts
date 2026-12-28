// made by alienGraphs | Lightweight Web Audio upright-style piano synthesizer
import { midiToFreq } from '../engine/musicTheory';

// ===== ACTIVE VOICE HANDLE =====
interface PianoVoice {
  stop: () => void;
}

// ===== PIANO SYNTHESIZER =====
export class PianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private activeVoices = new Map<number, PianoVoice>();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopAll();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // ===== NOTE ON / OFF =====
  public noteOn(midi: number, velocity = 0.78, autoStopSec?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.noteOff(midi);
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.1, velocity) * 0.48, now + 0.012);
    env.gain.exponentialRampToValueAtTime(Math.max(0.06, velocity) * 0.16, now + 0.24);
    env.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 8), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 2.5), now + 0.45);

    const oscFundamental = ctx.createOscillator();
    oscFundamental.type = 'triangle';
    oscFundamental.frequency.setValueAtTime(freq, now);

    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'sine';
    oscHarmonic.frequency.setValueAtTime(freq * 2, now);
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.28;

    const oscWarm = ctx.createOscillator();
    oscWarm.type = 'sine';
    oscWarm.frequency.setValueAtTime(freq * 3, now);
    const warmGain = ctx.createGain();
    warmGain.gain.value = 0.08;

    oscFundamental.connect(filter);
    oscHarmonic.connect(harmGain);
    harmGain.connect(filter);
    oscWarm.connect(warmGain);
    warmGain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    oscFundamental.start(now);
    oscHarmonic.start(now);
    oscWarm.start(now);

    let stopped = false;
    const stop = (): void => {
      if (stopped || !this.ctx) return;
      stopped = true;
      const t = this.ctx.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(Math.max(0.0001, env.gain.value), t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      oscFundamental.stop(t + 0.16);
      oscHarmonic.stop(t + 0.16);
      oscWarm.stop(t + 0.16);
    };

    this.activeVoices.set(midi, { stop });
    if (autoStopSec && autoStopSec > 0) {
      window.setTimeout(() => {
        if (this.activeVoices.get(midi)?.stop === stop) {
          this.noteOff(midi);
        }
      }, autoStopSec * 1000);
    }
  }

  public noteOff(midi: number): void {
    const voice = this.activeVoices.get(midi);
    if (voice) {
      voice.stop();
      this.activeVoices.delete(midi);
    }
  }

  public stopAll(): void {
    for (const voice of this.activeVoices.values()) voice.stop();
    this.activeVoices.clear();
  }
}
