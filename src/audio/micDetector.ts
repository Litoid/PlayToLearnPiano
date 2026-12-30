// made by alienGraphs | Built-in phone microphone acoustic upright piano pitch engine with interactive calibration
import { midiToNoteName } from '../engine/musicTheory';
import {
  computeRms,
  detectPolyphonicMidis,
  detectSpectralFundamental,
  detectYinPitch,
  evaluateCalibrationPitch,
} from './pitchMath';
import type { CalibrationState, DetectedPitch } from '../types/piano';

// ===== TYPES =====
export interface MicLiveTelemetry {
  rms: number;
  noiseFloorRms: number;
  heardPitch: DetectedPitch | null;
}

export interface MicDetectorCallbacks {
  onNotesChanged: (activeMidis: Set<number>, newlyTriggered: number[], telemetry: MicLiveTelemetry) => void;
  onCalibrationUpdate: (state: CalibrationState) => void;
  onError: (message: string) => void;
}

// ===== ACOUSTIC PIANO MIC ENGINE =====
export class AcousticMicDetector {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuf: Float32Array<ArrayBuffer> = new Float32Array(8192);
  private freqBuf: Float32Array<ArrayBuffer> = new Float32Array(4096);
  private rafId: number | null = null;
  private running = false;

  private noiseFloorRms = 0.032; // Direct volume gate threshold (ignores quiet room / far sounds)
  private sensitivity = 1.0; // 0.5 to 2.0 multiplier
  private centsOffset = 0;
  private expectedMidis: number[] = [];
  private polyphonicMode = false;

  private activeMidis = new Set<number>();
  private holdCounts = new Map<number, number>();
  private releaseCounts = new Map<number, number>();
  private prevRms = 0;
  private lastRetriggerMs = new Map<number, number>();

  private calibrating = false;
  private calStartMs = 0;
  private noiseSamples: number[] = [];
  private c4Samples: number[] = [];
  private anyCSamples: Array<{ midi: number; cents: number }> = [];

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

  public setSensitivity(val: number): void {
    this.sensitivity = Math.max(0.5, Math.min(2.0, val));
  }

  public getSensitivity(): number {
    return this.sensitivity;
  }

  public setVolumeThreshold(rmsGate: number): void {
    this.noiseFloorRms = Math.max(0.008, Math.min(0.16, rmsGate));
  }

  public setCentsOffset(cents: number): void {
    this.centsOffset = Math.max(-100, Math.min(100, Math.round(cents * 10) / 10));
  }

  public resetCalibration(): void {
    this.centsOffset = 0;
    this.noiseFloorRms = 0.032;
    this.sensitivity = 1.0;
    this.calibrating = false;
    this.callbacks.onCalibrationUpdate({
      phase: 'done',
      noiseFloorRms: this.noiseFloorRms,
      centsOffset: 0,
      progress: 1,
      message: 'Reset to standard A4 = 440Hz & default volume gate.',
    });
  }

  public getCalibrationValues(): { noiseFloorRms: number; centsOffset: number; sensitivity: number } {
    return { noiseFloorRms: this.noiseFloorRms, centsOffset: this.centsOffset, sensitivity: this.sensitivity };
  }

  public applyCalibration(cal: { centsOffset: number; sensitivity: number; noiseFloorRms: number }): void {
    this.centsOffset = Math.max(-100, Math.min(100, cal.centsOffset));
    this.sensitivity = Math.max(0.5, Math.min(2.0, cal.sensitivity));
    if (cal.noiseFloorRms >= 0.008 && cal.noiseFloorRms <= 0.25) {
      this.noiseFloorRms = cal.noiseFloorRms;
    }
  }

  // ===== LIFECYCLE =====
  public async start(): Promise<boolean> {
    if (this.running) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onError('Microphone access requires HTTPS or a supported browser.');
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') await this.ctx.resume();

      const source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 8192;
      this.analyser.smoothingTimeConstant = 0.25;
      source.connect(this.analyser);

      this.timeBuf = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
      this.freqBuf = new Float32Array(new ArrayBuffer(this.analyser.frequencyBinCount * 4));
      this.running = true;
      this.loop();
      return true;
    } catch {
      this.callbacks.onError('Mic permission blocked. Allow mic access in browser settings or play on-screen keys.');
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
    this.lastRetriggerMs.clear();
    this.prevRms = 0;
    this.callbacks.onNotesChanged(new Set(), [], { rms: 0, noiseFloorRms: this.noiseFloorRms, heardPitch: null });
  }

  // ===== INTERACTIVE ROOM NOISE AUTO-GATE =====
  public async startCalibration(): Promise<void> {
    if (!this.running) {
      const ok = await this.start();
      if (!ok) return;
    }
    this.calibrating = true;
    this.calStartMs = performance.now();
    this.noiseSamples = [];
    this.c4Samples = [];
    this.anyCSamples = [];
    this.callbacks.onCalibrationUpdate({
      phase: 'noise',
      noiseFloorRms: this.noiseFloorRms,
      centsOffset: this.centsOffset,
      progress: 0,
      message: 'Stay quiet for 1.2s — measuring room silence to set volume gate...',
    });
  }

  public cancelCalibration(): void {
    this.calibrating = false;
  }

  // ===== REAL-TIME ANALYSIS LOOP =====
  private loop = (): void => {
    if (!this.running || !this.analyser || !this.ctx) return;

    this.analyser.getFloatTimeDomainData(this.timeBuf);
    this.analyser.getFloatFrequencyData(this.freqBuf);
    const rms = computeRms(this.timeBuf);
    const effectiveGate = Math.max(0.008, this.noiseFloorRms / this.sensitivity);
    const isSharpOnset = rms > Math.max(effectiveGate, this.prevRms * 1.42);
    this.prevRms = rms * 0.7 + this.prevRms * 0.3;
    const sampleRate = this.ctx.sampleRate;

    const primaryPitch =
      rms >= effectiveGate
        ? this.detectPrimaryPitch(rms, sampleRate, effectiveGate, this.calibrating ? 0 : this.centsOffset)
        : null;

    if (this.calibrating) {
      this.stepCalibration(rms, primaryPitch);
      this.callbacks.onNotesChanged(new Set(), [], { rms, noiseFloorRms: effectiveGate, heardPitch: primaryPitch });
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    const detected = new Set<number>();
    if (rms >= effectiveGate) {
      if (primaryPitch && primaryPitch.confidence >= 0.55) {
        detected.add(primaryPitch.midi);
      }
      if (this.polyphonicMode || this.expectedMidis.length > 1) {
        const poly = detectPolyphonicMidis(
          this.freqBuf,
          sampleRate,
          this.analyser.fftSize,
          this.centsOffset,
          this.expectedMidis
        );
        for (const m of poly) detected.add(m);
      }
    }

    this.applyHysteresis(detected, isSharpOnset, { rms, noiseFloorRms: effectiveGate, heardPitch: primaryPitch });
    this.rafId = requestAnimationFrame(this.loop);
  };

  private detectPrimaryPitch(rms: number, sampleRate: number, gate: number, cents: number): DetectedPitch | null {
    if (!this.analyser || rms < gate) return null;

    const spec = detectSpectralFundamental(this.freqBuf, sampleRate, this.analyser.fftSize, cents);
    const yin = detectYinPitch(this.timeBuf, sampleRate, gate * 0.45, cents);

    if (spec && yin) {
      if (spec.midi === yin.midi) return yin;
      if (spec.midi - yin.midi === 12 || spec.midi - yin.midi === 24) return spec;
      return spec.confidence >= yin.confidence ? spec : yin;
    }
    return spec ?? yin;
  }

  private stepCalibration(rms: number, heardPitch: DetectedPitch | null): void {
    const elapsed = performance.now() - this.calStartMs;
    if (elapsed < 1200) {
      this.noiseSamples.push(rms);
      this.callbacks.onCalibrationUpdate({
        phase: 'noise',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: Math.min(0.4, (elapsed / 1200) * 0.4),
        message: 'Step 1/2: Hold still — measuring room silence...',
      });
      return;
    }

    if (this.noiseSamples.length > 0) {
      const avg = this.noiseSamples.reduce((a, b) => a + b, 0) / this.noiseSamples.length;
      this.noiseFloorRms = Math.max(0.018, Math.min(0.14, avg * 2.4));
      this.noiseSamples = [];
      this.calibrating = false;
      this.callbacks.onCalibrationUpdate({
        phase: 'done',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: 1,
        message: `Room gate locked at ${Math.round(this.noiseFloorRms * 1000)}! Now tap keys C4–C5 below to tune.`,
      });
      return;
    }

    // Step 2: Wait actively for Middle C (C4), up to 12 seconds!
    const waitElapsed = elapsed - 1200;
    let statusMsg = 'Step 2/2: Strike Middle C (C4) firmly and hold 1s...';

    if (heardPitch) {
      const check = evaluateCalibrationPitch(heardPitch.freq);
      if (check?.isMiddleC) {
        this.c4Samples.push(check.centsOffset);
        statusMsg = `Hearing Middle C (C4) — locking tuning (${this.c4Samples.length}/4)...`;
      } else if (check?.isAnyC) {
        this.anyCSamples.push({ midi: check.midi, cents: check.centsOffset });
        const dir = check.midi > 60 ? 'lower (left)' : 'higher (right)';
        statusMsg = `Heard ${midiToNoteName(check.midi)}! Try one octave ${dir} for C4 (or hold to calibrate anyway).`;
      } else {
        statusMsg = `Heard ${midiToNoteName(heardPitch.midi)} (${Math.round(heardPitch.freq)} Hz) — strike Middle C (C4)`;
      }
    }

    if (this.c4Samples.length >= 4) {
      const sorted = [...this.c4Samples].sort((a, b) => a - b);
      this.centsOffset = sorted[Math.floor(sorted.length / 2)];
      this.calibrating = false;
      this.callbacks.onCalibrationUpdate({
        phase: 'done',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: 1,
        message: `Middle C (C4) locked! Piano offset: ${this.centsOffset >= 0 ? '+' : ''}${this.centsOffset} cents.`,
      });
      return;
    }

    if (this.anyCSamples.length >= 8) {
      const sorted = this.anyCSamples.map((s) => s.cents).sort((a, b) => a - b);
      const lastOctave = midiToNoteName(this.anyCSamples[this.anyCSamples.length - 1].midi);
      this.centsOffset = sorted[Math.floor(sorted.length / 2)];
      this.calibrating = false;
      this.callbacks.onCalibrationUpdate({
        phase: 'done',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: 1,
        message: `Calibrated via ${lastOctave}! Offset: ${this.centsOffset >= 0 ? '+' : ''}${this.centsOffset} cents.`,
      });
      return;
    }

    if (waitElapsed > 12000) {
      this.calibrating = false;
      this.callbacks.onCalibrationUpdate({
        phase: 'done',
        noiseFloorRms: this.noiseFloorRms,
        centsOffset: this.centsOffset,
        progress: 1,
        message: 'Room noise calibrated (no C4 heard — kept standard 440Hz).',
      });
      return;
    }

    this.callbacks.onCalibrationUpdate({
      phase: 'middle_c',
      noiseFloorRms: this.noiseFloorRms,
      centsOffset: this.centsOffset,
      progress: 0.4 + Math.min(0.58, (this.c4Samples.length / 4) * 0.58),
      message: statusMsg,
    });
  }

  private applyHysteresis(detected: Set<number>, isSharpOnset: boolean, telemetry: MicLiveTelemetry): void {
    const newlyTriggered: number[] = [];
    const requiredFrames = 2;
    const releaseFrames = 5;
    const now = performance.now();

    for (const midi of detected) {
      this.releaseCounts.delete(midi);
      const count = (this.holdCounts.get(midi) ?? 0) + 1;
      this.holdCounts.set(midi, count);
      if (count >= requiredFrames && !this.activeMidis.has(midi)) {
        this.activeMidis.add(midi);
        this.lastRetriggerMs.set(midi, now);
        newlyTriggered.push(midi);
      } else if (isSharpOnset && this.activeMidis.has(midi)) {
        const last = this.lastRetriggerMs.get(midi) ?? 0;
        if (now - last >= 150) {
          this.lastRetriggerMs.set(midi, now);
          newlyTriggered.push(midi);
        }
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

    this.callbacks.onNotesChanged(new Set(this.activeMidis), newlyTriggered, telemetry);
  }
}
