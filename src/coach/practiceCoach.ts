// made by alienGraphs | Smart Practice Coach tracking hesitation/miss hotspots and A-B loop auto-tempo progression
import type { SessionStepResult } from '../engine/gameSession';
import type { SongNote, SongTrack } from '../types/piano';

// ===== COACH TYPES =====
export interface CoachSectionBucket {
  index: number;
  label: string;
  startTime: number;
  endTime: number;
  hits: number;
  misses: number;
  wrongKeys: number;
  hesitationTotalMs: number;
  hesitationCount: number;
}

export interface WeakSectionReport {
  label: string;
  startTime: number;
  endTime: number;
  misses: number;
  wrongKeys: number;
  avgHesitationMs: number;
  accuracy: number;
  struggleScore: number;
}

export interface LoopDrillState {
  active: boolean;
  sectionLabel: string;
  startTime: number;
  endTime: number;
  stages: number[];
  stageIndex: number;
  passHits: number;
  passMistakes: number;
  completedMastery: boolean;
}

export interface LoopPassOutcome {
  looped: boolean;
  advanced: boolean;
  mastered: boolean;
  nextSpeed: number;
  passAccuracy: number;
  message: string;
}

// ===== PRACTICE COACH ENGINE =====
const DEFAULT_STAGES = [0.75, 0.9, 1.0];
const ADVANCE_ACCURACY_THRESHOLD = 88;

export class PracticeCoach {
  private buckets: CoachSectionBucket[] = [];
  private loop: LoopDrillState = {
    active: false,
    sectionLabel: '',
    startTime: 0,
    endTime: 0,
    stages: [...DEFAULT_STAGES],
    stageIndex: 0,
    passHits: 0,
    passMistakes: 0,
    completedMastery: false,
  };

  public configure(song: SongTrack, notes: SongNote[], duration: number): void {
    this.stopLoop();
    this.buckets = this.buildSectionBuckets(song, notes, duration);
  }

  public resetTracking(): void {
    for (const b of this.buckets) {
      b.hits = 0;
      b.misses = 0;
      b.wrongKeys = 0;
      b.hesitationTotalMs = 0;
      b.hesitationCount = 0;
    }
  }

  public getBuckets(): readonly CoachSectionBucket[] {
    return this.buckets;
  }

  public getLoopState(): Readonly<LoopDrillState> {
    return this.loop;
  }

  // ===== HOTSPOT RECORDING =====
  public recordStep(playhead: number, step: SessionStepResult): void {
    if (this.buckets.length === 0) return;

    if (step.matchedNotes.length > 0) {
      const targetTime = step.matchedNotes[0].startTime;
      const bucket = this.findBucket(targetTime);
      bucket.hits += step.matchedNotes.length;
      if (step.lastWaitMs > 0) {
        bucket.hesitationTotalMs += step.lastWaitMs;
        bucket.hesitationCount += 1;
      }
      if (this.loop.active) this.loop.passHits += step.matchedNotes.length;
    }

    if (step.missedNotes.length > 0) {
      for (const missed of step.missedNotes) {
        const bucket = this.findBucket(missed.startTime);
        bucket.misses += 1;
      }
      if (this.loop.active) this.loop.passMistakes += step.missedNotes.length;
    }

    if (step.wrongMidis.length > 0) {
      const bucket = this.findBucket(playhead);
      bucket.wrongKeys += step.wrongMidis.length;
      if (this.loop.active) this.loop.passMistakes += step.wrongMidis.length;
    }
  }

  public getWeakestSection(): WeakSectionReport | null {
    let worst: WeakSectionReport | null = null;
    for (const b of this.buckets) {
      const attempts = b.hits + b.misses + b.wrongKeys;
      if (attempts === 0 && b.hesitationCount === 0) continue;
      const avgHesitationMs = b.hesitationCount > 0 ? Math.round(b.hesitationTotalMs / b.hesitationCount) : 0;
      const accuracy = attempts === 0 ? 100 : Math.round((b.hits / attempts) * 100);
      const hesitationPenalty = Math.max(0, avgHesitationMs - 380) / 350;
      const struggleScore = b.misses * 3 + b.wrongKeys * 2 + hesitationPenalty;
      const candidate: WeakSectionReport = {
        label: b.label,
        startTime: b.startTime,
        endTime: b.endTime,
        misses: b.misses,
        wrongKeys: b.wrongKeys,
        avgHesitationMs,
        accuracy,
        struggleScore,
      };
      if (!worst || candidate.struggleScore > worst.struggleScore) {
        worst = candidate;
      }
    }
    if (!worst) return null;
    // If player had zero mistakes and fast response everywhere, still allow drilling the slowest section if struggle > 0.2
    if (worst.misses === 0 && worst.wrongKeys === 0 && worst.avgHesitationMs < 450) {
      return null;
    }
    return worst;
  }

  // ===== A-B LOOP & AUTO-SLOW TEMPO PROGRESSION =====
  public startLoop(section: WeakSectionReport, stages: number[] = DEFAULT_STAGES): LoopDrillState {
    this.loop = {
      active: true,
      sectionLabel: section.label,
      startTime: Math.max(0, section.startTime),
      endTime: Math.max(section.startTime + 1.2, section.endTime),
      stages: [...stages],
      stageIndex: 0,
      passHits: 0,
      passMistakes: 0,
      completedMastery: false,
    };
    return this.loop;
  }

  public stopLoop(): void {
    this.loop.active = false;
    this.loop.passHits = 0;
    this.loop.passMistakes = 0;
  }

  public checkLoopBoundary(playhead: number): LoopPassOutcome | null {
    if (!this.loop.active || playhead < this.loop.endTime) return null;

    const total = this.loop.passHits + this.loop.passMistakes;
    const passAccuracy = total === 0 ? 100 : Math.round((this.loop.passHits / total) * 100);
    this.loop.passHits = 0;
    this.loop.passMistakes = 0;

    let advanced = false;
    let mastered = false;
    if (passAccuracy >= ADVANCE_ACCURACY_THRESHOLD) {
      if (this.loop.stageIndex < this.loop.stages.length - 1) {
        this.loop.stageIndex += 1;
        advanced = true;
      } else {
        mastered = true;
        this.loop.completedMastery = true;
      }
    }

    const nextSpeed = this.loop.stages[this.loop.stageIndex];
    const pct = Math.round(nextSpeed * 100);
    const message = mastered
      ? `${this.loop.sectionLabel} mastered at ${pct}% (${passAccuracy}% acc)!`
      : advanced
        ? `Great pass (${passAccuracy}%)! Tempo up to ${pct}%`
        : `Looping ${this.loop.sectionLabel} at ${pct}% (${passAccuracy}% acc) — aim for ${ADVANCE_ACCURACY_THRESHOLD}%+`;

    return { looped: true, advanced, mastered, nextSpeed, passAccuracy, message };
  }

  // ===== SECTION BUCKET BUILDER =====
  private buildSectionBuckets(song: SongTrack, notes: SongNote[], duration: number): CoachSectionBucket[] {
    const safeDur = Math.max(2, duration);
    if (song.sections.length >= 2) {
      const sorted = [...song.sections].sort((a, b) => a.startTime - b.startTime);
      return sorted.map((sec, idx) => {
        const end = idx + 1 < sorted.length ? sorted[idx + 1].startTime : safeDur;
        return this.createBucket(idx, sec.label, sec.startTime, Math.max(sec.startTime + 1.0, end));
      });
    }

    // Fallback: partition into 4-beat measure groups using song BPM
    const secPerMeasure = Math.max(1.5, (60 / Math.max(40, song.bpm)) * 4);
    const groupSec = Math.max(3.5, Math.min(8.0, secPerMeasure * 2));
    const firstTime = notes.length > 0 ? Math.max(0, notes[0].startTime) : 0;
    const buckets: CoachSectionBucket[] = [];
    let t = firstTime;
    let idx = 0;
    while (t < safeDur - 0.5) {
      const end = Math.min(safeDur, t + groupSec);
      const mStart = idx * 2 + 1;
      const mEnd = mStart + 1;
      buckets.push(this.createBucket(idx, `Measures ${mStart}-${mEnd}`, t, Math.max(t + 1.0, end)));
      t = end;
      idx++;
    }
    return buckets.length > 0 ? buckets : [this.createBucket(0, 'Full Song', 0, safeDur)];
  }

  private createBucket(index: number, label: string, startTime: number, endTime: number): CoachSectionBucket {
    return {
      index,
      label,
      startTime,
      endTime,
      hits: 0,
      misses: 0,
      wrongKeys: 0,
      hesitationTotalMs: 0,
      hesitationCount: 0,
    };
  }

  private findBucket(timeSec: number): CoachSectionBucket {
    for (let i = this.buckets.length - 1; i >= 0; i--) {
      if (timeSec >= this.buckets[i].startTime - 0.05) return this.buckets[i];
    }
    return this.buckets[0];
  }
}
