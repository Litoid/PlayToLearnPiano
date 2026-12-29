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
  private sustainDown = false;
  private activeVoices = new Map<number, PianoVoice>();
  private sustainedMidis = new Set<number>();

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

  // ===== SUSTAIN PEDAL (CC64) =====
  public setSustain(down: boolean): void {
    this.sustainDown = down;
    if (!down && this.sustainedMidis.size > 0) {
      const toRelease = [...this.sustainedMidis];
      this.sustainedMidis.clear();
      for (const midi of toRelease) {
        this.releaseVoiceImmediate(midi);
      }
    }
  }

  public isSustainDown(): boolean {
    return this.sustainDown;
  }

  // ===== NOTE ON / OFF =====
  public noteOn(midi: number, velocity = 0.78, autoStopSec?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.sustainedMidis.delete(midi);
    this.releaseVoiceImmediate(midi);
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const vel = Math.max(0.08, Math.min(1, velocity));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vel * 0.5, now + 0.012);
    env.gain.exponentialRampToValueAtTime(Math.max(0.04, vel * 0.17), now + 0.24);
    env.gain.exponentialRampToValueAtTime(0.001, now + 3.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakBrightness = Math.min(8200, freq * (3.5 + vel * 6.5));
    filter.frequency.setValueAtTime(peakBrightness, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(820, freq * (1.8 + vel * 1.4)), now + 0.45);

    const oscFundamental = ctx.createOscillator();
    oscFundamental.type = 'triangle';
    oscFundamental.frequency.setValueAtTime(freq, now);

    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'sine';
    oscHarmonic.frequency.setValueAtTime(freq * 2, now);
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.22 + vel * 0.14;

    const oscWarm = ctx.createOscillator();
    oscWarm.type = 'sine';
    oscWarm.frequency.setValueAtTime(freq * 3, now);
    const warmGain = ctx.createGain();
    warmGain.gain.value = 0.05 + vel * 0.06;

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
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      oscFundamental.stop(t + 0.17);
      oscHarmonic.stop(t + 0.17);
      oscWarm.stop(t + 0.17);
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
    this.sustainDown = false;
    this.sustainedMidis.clear();
    for (const voice of this.activeVoices.values()) voice.stop();
    this.activeVoices.clear();
  }
}
