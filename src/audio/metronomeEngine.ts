// made by alienGraphs | BPM-synced Metronome and 4-beat Count-In scheduling engine

// ===== TYPES =====
export interface MetronomeTickEvent {
  click: boolean;
  accent: boolean;
  beatInBar: number; // 1..beatsPerBar
  countInBeat: number | null; // 1..4 during count-in, else null
  countInFinished: boolean;
}

export interface MetronomeStateSnapshot {
  enabled: boolean;
  countInEnabled: boolean;
  beatsPerBar: number;
  effectiveBpm: number;
  countingIn: boolean;
  countInBeat: number | null;
  lastBeatInBar: number;
}

const STORAGE_KEY = 'pianator_metronome_prefs_v1';

// ===== METRONOME & COUNT-IN ENGINE =====
export class MetronomeEngine {
  private enabled = false;
  private countInEnabled = true;
  private beatsPerBar = 4;
  private effectiveBpm = 100;

  private countingIn = false;
  private countInBeat = 0;
  private countInElapsed = 0;

  private playBeatAccumulator = 0;
  private lastBeatInBar = 0;
  private wasPlaying = false;

  constructor() {
    this.loadPrefs();
  }

  private loadPrefs(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{ enabled: boolean; countInEnabled: boolean }>;
      if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
      if (typeof parsed.countInEnabled === 'boolean') this.countInEnabled = parsed.countInEnabled;
    } catch {
      // Ignore storage errors
    }
  }

  private savePrefs(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ enabled: this.enabled, countInEnabled: this.countInEnabled })
      );
    } catch {
      // Ignore storage errors
    }
  }

  // ===== CONFIGURATION =====
  public setEnabled(on: boolean): void {
    this.enabled = on;
    this.savePrefs();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setCountInEnabled(on: boolean): void {
    this.countInEnabled = on;
    this.savePrefs();
  }

  public isCountInEnabled(): boolean {
    return this.countInEnabled;
  }

  public isCountingIn(): boolean {
    return this.countingIn;
  }

  public setTempo(songBpm: number, speedMultiplier: number): number {
    const raw = songBpm * speedMultiplier;
    this.effectiveBpm = Math.max(30, Math.min(240, Math.round(raw)));
    return this.effectiveBpm;
  }

  public getBeatIntervalSec(): number {
    return 60 / Math.max(30, this.effectiveBpm);
  }

  public getSnapshot(): MetronomeStateSnapshot {
    return {
      enabled: this.enabled,
      countInEnabled: this.countInEnabled,
      beatsPerBar: this.beatsPerBar,
      effectiveBpm: this.effectiveBpm,
      countingIn: this.countingIn,
      countInBeat: this.countingIn ? this.countInBeat : null,
      lastBeatInBar: this.lastBeatInBar,
    };
  }

  // ===== COUNT-IN LIFECYCLE =====
  public startCountIn(songBpm: number, speedMultiplier: number): MetronomeTickEvent {
    this.setTempo(songBpm, speedMultiplier);
    this.countingIn = true;
    this.countInBeat = 1;
    this.countInElapsed = 0;
    this.playBeatAccumulator = 0;
    this.lastBeatInBar = 1;
    return {
      click: true,
      accent: true,
      beatInBar: 1,
      countInBeat: 1,
      countInFinished: false,
    };
  }

  public cancelCountIn(): void {
    this.countingIn = false;
    this.countInBeat = 0;
    this.countInElapsed = 0;
  }

  public resetPlaybackPhase(): void {
    this.playBeatAccumulator = 0;
    this.lastBeatInBar = 0;
    this.wasPlaying = false;
  }

  // ===== FRAME TICK =====
  public tick(
    dtSec: number,
    isPlaying: boolean,
    isFrozenWaiting: boolean,
    songBpm: number,
    speedMultiplier: number
  ): MetronomeTickEvent {
    this.setTempo(songBpm, speedMultiplier);
    const beatSec = this.getBeatIntervalSec();

    if (this.countingIn) {
      this.countInElapsed += dtSec;
      if (this.countInElapsed >= beatSec) {
        this.countInElapsed -= beatSec;
        if (this.countInBeat < this.beatsPerBar) {
          this.countInBeat++;
          this.lastBeatInBar = this.countInBeat;
          return {
            click: true,
            accent: false,
            beatInBar: this.countInBeat,
            countInBeat: this.countInBeat,
            countInFinished: false,
          };
        }
        // Completed 4th beat — transition into playback on next downbeat
        this.countingIn = false;
        this.countInBeat = 0;
        this.countInElapsed = 0;
        this.playBeatAccumulator = 0;
        this.lastBeatInBar = 1;
        this.wasPlaying = true;
        return {
          click: this.enabled,
          accent: true,
          beatInBar: 1,
          countInBeat: null,
          countInFinished: true,
        };
      }
      return {
        click: false,
        accent: false,
        beatInBar: this.countInBeat,
        countInBeat: this.countInBeat,
        countInFinished: false,
      };
    }

    if (!isPlaying) {
      this.wasPlaying = false;
      return { click: false, accent: false, beatInBar: this.lastBeatInBar, countInBeat: null, countInFinished: false };
    }

    if (!this.wasPlaying) {
      this.wasPlaying = true;
      this.playBeatAccumulator = 0;
      this.lastBeatInBar = 1;
      return {
        click: this.enabled,
        accent: true,
        beatInBar: 1,
        countInBeat: null,
        countInFinished: false,
      };
    }

    if (isFrozenWaiting) {
      return { click: false, accent: false, beatInBar: this.lastBeatInBar, countInBeat: null, countInFinished: false };
    }

    this.playBeatAccumulator += dtSec;
    if (this.playBeatAccumulator >= beatSec) {
      this.playBeatAccumulator -= beatSec;
      const nextBeat = (this.lastBeatInBar % this.beatsPerBar) + 1;
      this.lastBeatInBar = nextBeat;
      return {
        click: this.enabled,
        accent: nextBeat === 1,
        beatInBar: nextBeat,
        countInBeat: null,
        countInFinished: false,
      };
    }

    return { click: false, accent: false, beatInBar: this.lastBeatInBar, countInBeat: null, countInFinished: false };
  }
}
