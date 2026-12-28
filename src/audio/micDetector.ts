// made by alienGraphs | Built-in phone microphone acoustic upright piano pitch engine
import {
  computeMiddleCCentsOffset,
  computeRms,
  detectPolyphonicMidis,
  detectYinPitch,
} from './pitchMath';
import type { CalibrationState } from '../types/piano';

// ===== TYPES =====
export interface MicDetectorCallbacks {
  onNotesChanged: (activeMidis: Set<number>, newlyTriggered: number[], rms: number) => void;
  onCalibrationUpdate: (state: CalibrationState) => void;
  onError: (message: string) => void;
}

// ===== ACOUSTIC PIANO MIC ENGINE =====
export class AcousticMicDetector {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuf: Float32Array<ArrayBuffer> = new Float32Array(4096);
  private freqBuf: Float32Array<ArrayBuffer> = new Float32Array(4096);
  private rafId: number | null = null;
  private running = false;

  private noiseFloorRms = 0.015;
  private centsOffset = 0;
  private expectedMidis: number[] = [];
  private polyphonicMode = false;

  private activeMidis = new Set<number>();
  private holdCounts = new Map<number, number>();
  private releaseCounts = new Map<number, number>();

  private calibrating = false;
  private calStartMs = 0;
  private noiseSamples: number[] = [];
  private c4Samples: number[] = [];

  private callbacks: MicDetectorCallbacks;

  constructor(callbacks: MicDetectorCallbacks) {
    this.callbacks = callbacks;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setDetectionHints(expectedMidis: number[], polyphonic: boolean): void {
    this.expectedMidis = expectedMidis;
    this.polyphonicMode = polyphonic;
  }

  public getCalibrationValues(): { noiseFloorRms: number; centsOffset: number } {
    return { noiseFloorRms: this.noiseFloorRms, centsOffset: this.centsOffset };
  }

  // ===== LIFECYCLE =====
  public async start(): Promise<boolean> {
    if (this.running) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onError('Microphone access requires HTTPS or a supported browser.');
      return false;
    }

    try {
      // Disable speech DSP filters that destroy acoustic piano harmonics and sustain
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') await this.ctx.resume();

      const source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 8192;
      this.analyser.smoothingTimeConstant = 0.35;
      source.connect(this.analyser);

      this.timeBuf = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
      this.freqBuf = new Float32Array(new ArrayBuffer(this.analyser.frequencyBinCount * 4));
      this.running = true;
      this.loop();
      return true;
    } catch {
      this.callbacks.onError('Mic permission denied or unavailable. You can still play on-screen keys!');
      return false;
    }
  }

  public stop(): void {
    this.running = false;
    this.calibrating = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.activeMidis.clear();
    this.holdCounts.clear();
    this.releaseCounts.clear();
    this.callbacks.onNotesChanged(new Set(), [], 0);
  }

  // ===== 3-SECOND UPRIGHT PIANO CALIBRATION =====
  public async startCalibration(): Promise<void> {
    if (!this.running) {
      const ok = await this.start();
      if (!ok) return;
    }
    this.calibrating = true;
    this.calStartMs = performance.now();
    this.noiseSamples = [];
    this.c4Samples = [];
    this.callbacks.onCalibrationUpdate({
      phase: 'noise',
      noiseFloorRms: this.noiseFloorRms,
      centsOffset: this.centsOffset,
      progress: 0,
      message: 'Keep quiet for 1.5s to measure room floor...',
    });
  }

  // ===== REAL-TIME ANALYSIS LOOP =====
  private loop = (): void => {
    if (!this.running || !this.analyser || !this.ctx) return;

    this.analyser.getFloatTimeDomainData(this.timeBuf);
    this.analyser.getFloatFrequencyData(this.freqBuf);
    const rms = computeRms(this.timeBuf);
    const sampleRate = this.ctx.sampleRate;

    if (this.calibrating) {
      this.stepCalibration(rms, sampleRate);
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    const detected = new Set<number>();
    const mono = detectYinPitch(this.timeBuf, sampleRate, this.noiseFloorRms, this.centsOffset);
    if (mono && mono.confidence >= 0.72) {
      detected.add(mono.midi);
    }

    if ((this.polyphonicMode || this.expectedMidis.length > 1) && rms > Math.max(0.015, this.noiseFloorRms * 2.4)) {
      const poly = detectPolyphonicMidis(
        this.freqBuf,
        sampleRate,
        this.analyser.fftSize,
        this.centsOffset,
        this.expectedMidis
      );
      for (const m of poly) detected.add(m);
    }

    this.applyHysteresis(detected, rms);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private stepCalibration(rms: number, sampleRate: number): void {
    const elapsed = performance.now() - this.calStartMs;
    if (elapsed < 1500) {
      this.noiseSamples.push(rms);
      this.callbacks.onCalibrationUpdate({
        phase: 'noise',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: Math.min(0.5, elapsed / 3000),
        message: 'Listening to room silence... hold still',
      });
      return;
    }

    if (this.noiseSamples.length > 0 && elapsed < 1600) {
      const avg = this.noiseSamples.reduce((a, b) => a + b, 0) / this.noiseSamples.length;
      this.noiseFloorRms = Math.max(0.006, Math.min(0.08, avg * 1.35));
    }

    if (elapsed < 3400) {
      const pitch = detectYinPitch(this.timeBuf, sampleRate, this.noiseFloorRms, 0, 0.2);
      if (pitch && pitch.confidence > 0.78) {
        const cents = computeMiddleCCentsOffset(pitch.freq);
        if (cents !== null) this.c4Samples.push(cents);
      }
      this.callbacks.onCalibrationUpdate({
        phase: 'middle_c',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: Math.min(1, elapsed / 3400),
        message: 'Now strike Middle C (C4) firmly on your piano!',
      });
      return;
    }

    if (this.c4Samples.length > 0) {
      const sorted = [...this.c4Samples].sort((a, b) => a - b);
      this.centsOffset = sorted[Math.floor(sorted.length / 2)];
    }
    this.calibrating = false;
    this.callbacks.onCalibrationUpdate({
      phase: 'done',
      noiseFloorRms: this.noiseFloorRms,
      centsOffset: this.centsOffset,
      progress: 1,
      message:
        this.c4Samples.length > 0
          ? `Calibrated! Offset ${this.centsOffset >= 0 ? '+' : ''}${this.centsOffset} cents`
          : 'Room noise calibrated (using standard A4=440Hz)',
    });
  }

  private applyHysteresis(detected: Set<number>, rms: number): void {
    const newlyTriggered: number[] = [];
    const requiredFrames = 2;
    const releaseFrames = 5;

    for (const midi of detected) {
      this.releaseCounts.delete(midi);
      const count = (this.holdCounts.get(midi) ?? 0) + 1;
      this.holdCounts.set(midi, count);
      if (count >= requiredFrames && !this.activeMidis.has(midi)) {
        this.activeMidis.add(midi);
        newlyTriggered.push(midi);
      }
    }

    for (const midi of [...this.activeMidis]) {
      if (!detected.has(midi)) {
        this.holdCounts.delete(midi);
        const rel = (this.releaseCounts.get(midi) ?? 0) + 1;
        if (rel >= releaseFrames) {
          this.activeMidis.delete(midi);
          this.releaseCounts.delete(midi);
        } else {
          this.releaseCounts.set(midi, rel);
        }
      }
    }

    this.callbacks.onNotesChanged(new Set(this.activeMidis), newlyTriggered, rms);
  }
}
