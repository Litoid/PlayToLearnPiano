// made by alienGraphs | Full-song Progressive Tempo Trainer (60% -> 75% -> 90% -> 100%) on clean runs

// ===== CONSTANTS & TYPES =====
export const TEMPO_RAMP_STEPS = [0.6, 0.75, 0.9, 1.0] as const;
export const TEMPO_RAMP_CLEAN_ACCURACY = 90;

export interface TempoRampSnapshot {
  enabled: boolean;
  steps: readonly number[];
  stepIndex: number;
  currentSpeed: number;
  conquered: boolean;
  cleanRuns: number;
  lastAccuracy: number | null;
}

export interface TempoRampRunOutcome {
  active: boolean;
  passed: boolean;
  accuracy: number;
  previousSpeed: number;
  nextSpeed: number;
  steppedUp: boolean;
  conquered: boolean;
  stepIndex: number;
  totalSteps: number;
}

// ===== PROGRESSIVE TEMPO TRAINER =====
export class TempoRampTrainer {
  private enabled = false;
  private stepIndex = 0;
  private conquered = false;
  private cleanRuns = 0;
  private lastAccuracy: number | null = null;
  private songId: string | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getCurrentSpeed(): number {
    return TEMPO_RAMP_STEPS[this.stepIndex] ?? 1.0;
  }

  public getSnapshot(): TempoRampSnapshot {
    return {
      enabled: this.enabled,
      steps: TEMPO_RAMP_STEPS,
      stepIndex: this.stepIndex,
      currentSpeed: this.getCurrentSpeed(),
      conquered: this.conquered,
      cleanRuns: this.cleanRuns,
      lastAccuracy: this.lastAccuracy,
    };
  }

  public toggle(songId?: string): TempoRampSnapshot {
    return this.setEnabled(!this.enabled, songId);
  }

  public setEnabled(enabled: boolean, songId?: string): TempoRampSnapshot {
    this.enabled = enabled;
    if (songId !== undefined) this.songId = songId;
    if (enabled) {
      this.stepIndex = 0;
      this.conquered = false;
      this.cleanRuns = 0;
      this.lastAccuracy = null;
    }
    return this.getSnapshot();
  }

  public resetProgress(songId?: string): TempoRampSnapshot {
    if (songId !== undefined) this.songId = songId;
    this.stepIndex = 0;
    this.conquered = false;
    this.cleanRuns = 0;
    this.lastAccuracy = null;
    return this.getSnapshot();
  }

  public onSongChanged(songId: string): number | null {
    if (this.songId === songId) return null;
    this.songId = songId;
    if (!this.enabled) return null;
    this.stepIndex = 0;
    this.conquered = false;
    this.cleanRuns = 0;
    this.lastAccuracy = null;
    return this.getCurrentSpeed();
  }

  public syncExternalSpeed(speed: number): void {
    if (!this.enabled) return;
    const matchIdx = TEMPO_RAMP_STEPS.findIndex((s) => Math.abs(s - speed) < 0.02);
    if (matchIdx >= 0) {
      this.stepIndex = matchIdx;
      if (matchIdx < TEMPO_RAMP_STEPS.length - 1) {
        this.conquered = false;
      }
    }
  }

  public recordRun(accuracy: number): TempoRampRunOutcome {
    const prevSpeed = this.getCurrentSpeed();
    const totalSteps = TEMPO_RAMP_STEPS.length;
    if (!this.enabled) {
      return {
        active: false,
        passed: false,
        accuracy,
        previousSpeed: prevSpeed,
        nextSpeed: prevSpeed,
        steppedUp: false,
        conquered: false,
        stepIndex: this.stepIndex,
        totalSteps,
      };
    }

    const cleanAcc = Math.max(0, Math.min(100, Math.round(accuracy)));
    this.lastAccuracy = cleanAcc;

    if (cleanAcc < TEMPO_RAMP_CLEAN_ACCURACY) {
      return {
        active: true,
        passed: false,
        accuracy: cleanAcc,
        previousSpeed: prevSpeed,
        nextSpeed: prevSpeed,
        steppedUp: false,
        conquered: false,
        stepIndex: this.stepIndex,
        totalSteps,
      };
    }

    this.cleanRuns += 1;
    if (this.stepIndex < totalSteps - 1) {
      this.stepIndex += 1;
      return {
        active: true,
        passed: true,
        accuracy: cleanAcc,
        previousSpeed: prevSpeed,
        nextSpeed: this.getCurrentSpeed(),
        steppedUp: true,
        conquered: false,
        stepIndex: this.stepIndex,
        totalSteps,
      };
    }

    this.conquered = true;
    return {
      active: true,
      passed: true,
      accuracy: cleanAcc,
      previousSpeed: prevSpeed,
      nextSpeed: 1.0,
      steppedUp: false,
      conquered: true,
      stepIndex: this.stepIndex,
      totalSteps,
    };
  }
}
