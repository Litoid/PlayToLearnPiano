// made by alienGraphs | Guided 3-Minute Daily Practice Warmup state machine (Scale -> Weak-Note Flash -> I-V-vi-IV)
import { midiToNoteName } from '../engine/musicTheory';
import type { WeakNoteEntry } from '../progress/practiceAnalytics';

// ===== TYPES =====
export type WarmupStepId = 'scale' | 'weak_sight' | 'cadence';

export interface WarmupChordTarget {
  roman: string;
  label: string;
  pitchClasses: number[];
  sampleMidis: number[];
}

export interface WarmupSnapshot {
  active: boolean;
  completed: boolean;
  stepIndex: number; // 0, 1, 2
  stepId: WarmupStepId;
  stepTitle: string;
  instruction: string;
  subProgress: number;
  subTotal: number;
  targetLabels: string[];
  currentTargetIndex: number;
  matchedPitchClasses: number[];
  xpReward: number;
  minutesReward: number;
  elapsedSec: number;
  feedback: string;
  feedbackTone: 'neutral' | 'good' | 'bad';
}

export interface WarmupEvalResult {
  progressed: boolean;
  stepAdvanced: boolean;
  completed: boolean;
  snapshot: WarmupSnapshot;
}

// ===== WARMUP CURRICULUM =====
const FIVE_FINGER_SCALE = [60, 62, 64, 65, 67, 65, 64, 62, 60]; // C4-D4-E4-F4-G4-F4-E4-D4-C4
const DEFAULT_FLASH_NOTES = [60, 64, 67, 65]; // C4, E4, G4, F4
const CADENCE_CHORDS: WarmupChordTarget[] = [
  { roman: 'I', label: 'C Major', pitchClasses: [0, 4, 7], sampleMidis: [60, 64, 67] },
  { roman: 'V', label: 'G Major', pitchClasses: [7, 11, 2], sampleMidis: [55, 59, 62] },
  { roman: 'vi', label: 'A Minor', pitchClasses: [9, 0, 4], sampleMidis: [57, 60, 64] },
  { roman: 'IV', label: 'F Major', pitchClasses: [5, 9, 0], sampleMidis: [53, 57, 60] },
];

export const WARMUP_XP_REWARD = 150;
export const WARMUP_MINUTES_REWARD = 3;

// ===== GUIDED DAILY WARMUP ENGINE =====
export class DailyWarmupEngine {
  private active = false;
  private completed = false;
  private stepIndex = 0;
  private subProgress = 0;
  private weakFlashMidis: number[] = [...DEFAULT_FLASH_NOTES];
  private matchedChordPcs = new Set<number>();
  private elapsedSec = 0;
  private feedback = 'Play C4 to begin your 5-finger warmup!';
  private feedbackTone: 'neutral' | 'good' | 'bad' = 'neutral';

  public start(weakNotes: WeakNoteEntry[] = []): WarmupSnapshot {
    this.active = true;
    this.completed = false;
    this.stepIndex = 0;
    this.subProgress = 0;
    this.matchedChordPcs.clear();
    this.elapsedSec = 0;
    this.weakFlashMidis = this.buildFlashNotes(weakNotes);
    this.feedback = 'Step 1: Play the C Major 5-finger scale up and down!';
    this.feedbackTone = 'neutral';
    return this.getSnapshot();
  }

  public stop(): void {
    this.active = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public tick(dtSec: number): void {
    if (this.active && !this.completed) {
      this.elapsedSec += Math.max(0, dtSec);
    }
  }

  public getCurrentDemoMidis(): number[] {
    if (this.stepIndex === 0) return FIVE_FINGER_SCALE;
    if (this.stepIndex === 1) return [this.weakFlashMidis[Math.min(this.subProgress, this.weakFlashMidis.length - 1)]];
    const chord = CADENCE_CHORDS[Math.min(this.subProgress, CADENCE_CHORDS.length - 1)];
    return chord.sampleMidis;
  }

  public skipStep(): WarmupEvalResult {
    if (!this.active || this.completed) {
      return { progressed: false, stepAdvanced: false, completed: this.completed, snapshot: this.getSnapshot() };
    }
    return this.advanceToNextStep();
  }

  public evaluateInput(activeMidis: Set<number>, newlyTriggered: number[]): WarmupEvalResult {
    if (!this.active || this.completed || newlyTriggered.length === 0) {
      return { progressed: false, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
    }

    if (this.stepIndex === 0) {
      return this.evalScaleStep(newlyTriggered);
    }
    if (this.stepIndex === 1) {
      return this.evalWeakFlashStep(newlyTriggered);
    }
    return this.evalCadenceStep(activeMidis, newlyTriggered);
  }

  private evalScaleStep(triggers: number[]): WarmupEvalResult {
    const target = FIVE_FINGER_SCALE[this.subProgress];
    if (triggers.includes(target)) {
      this.subProgress += 1;
      this.feedback = `Nice! ${midiToNoteName(target)} matched (${this.subProgress}/${FIVE_FINGER_SCALE.length}).`;
      this.feedbackTone = 'good';
      if (this.subProgress >= FIVE_FINGER_SCALE.length) {
        return this.advanceToNextStep();
      }
      return { progressed: true, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
    }
    this.feedback = `Play ${midiToNoteName(target)} next (heard ${midiToNoteName(triggers[0])}).`;
    this.feedbackTone = 'bad';
    return { progressed: false, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
  }

  private evalWeakFlashStep(triggers: number[]): WarmupEvalResult {
    const target = this.weakFlashMidis[this.subProgress];
    if (triggers.includes(target)) {
      this.subProgress += 1;
      this.feedback = `Spot on! ${midiToNoteName(target)} nailed (${this.subProgress}/${this.weakFlashMidis.length}).`;
      this.feedbackTone = 'good';
      if (this.subProgress >= this.weakFlashMidis.length) {
        return this.advanceToNextStep();
      }
      return { progressed: true, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
    }
    this.feedback = `Target is ${midiToNoteName(target)} (heard ${midiToNoteName(triggers[0])}).`;
    this.feedbackTone = 'bad';
    return { progressed: false, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
  }

  private evalCadenceStep(activeMidis: Set<number>, triggers: number[]): WarmupEvalResult {
    const chord = CADENCE_CHORDS[this.subProgress];
    const targetSet = new Set(chord.pitchClasses);
    let anyMatch = false;

    for (const m of [...activeMidis, ...triggers]) {
      const pc = ((m % 12) + 12) % 12;
      if (targetSet.has(pc)) {
        this.matchedChordPcs.add(pc);
        anyMatch = true;
      }
    }

    const done = chord.pitchClasses.every((pc) => this.matchedChordPcs.has(pc));
    if (done) {
      this.matchedChordPcs.clear();
      this.subProgress += 1;
      this.feedback = `${chord.roman} (${chord.label}) complete!`;
      this.feedbackTone = 'good';
      if (this.subProgress >= CADENCE_CHORDS.length) {
        return this.advanceToNextStep();
      }
      return { progressed: true, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
    }

    if (anyMatch) {
      this.feedback = `Hold or roll ${chord.label} (${this.matchedChordPcs.size}/${chord.pitchClasses.length} tones)...`;
      this.feedbackTone = 'good';
      return { progressed: true, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
    }

    this.feedback = `Play ${chord.label} (${chord.sampleMidis.map((m) => midiToNoteName(m)).join(' • ')}).`;
    this.feedbackTone = 'bad';
    return { progressed: false, stepAdvanced: false, completed: false, snapshot: this.getSnapshot() };
  }

  private advanceToNextStep(): WarmupEvalResult {
    this.matchedChordPcs.clear();
    if (this.stepIndex < 2) {
      this.stepIndex += 1;
      this.subProgress = 0;
      this.feedback =
        this.stepIndex === 1
          ? 'Step 2: Play each weak-note sight flash target!'
          : 'Step 3: Finish with the I–V–vi–IV chord cadence!';
      this.feedbackTone = 'good';
      return { progressed: true, stepAdvanced: true, completed: false, snapshot: this.getSnapshot() };
    }
    this.completed = true;
    this.feedback = `Daily Warmup Complete! +${WARMUP_XP_REWARD} XP & +${WARMUP_MINUTES_REWARD}m streak credit!`;
    this.feedbackTone = 'good';
    return { progressed: true, stepAdvanced: true, completed: true, snapshot: this.getSnapshot() };
  }

  private buildFlashNotes(weakNotes: WeakNoteEntry[]): number[] {
    const picked: number[] = [];
    for (const w of weakNotes) {
      if (w.midi >= 48 && w.midi <= 79 && !picked.includes(w.midi)) {
        picked.push(w.midi);
      }
      if (picked.length >= 4) break;
    }
    for (const fallback of DEFAULT_FLASH_NOTES) {
      if (picked.length >= 4) break;
      if (!picked.includes(fallback)) picked.push(fallback);
    }
    return picked;
  }

  public getSnapshot(): WarmupSnapshot {
    const stepId: WarmupStepId = this.stepIndex === 0 ? 'scale' : this.stepIndex === 1 ? 'weak_sight' : 'cadence';
    const stepTitle =
      stepId === 'scale'
        ? '1. 5-Finger Scale'
        : stepId === 'weak_sight'
          ? '2. Weak-Note Flash'
          : '3. I–V–vi–IV Cadence';

    const targetLabels =
      stepId === 'scale'
        ? FIVE_FINGER_SCALE.map((m) => midiToNoteName(m))
        : stepId === 'weak_sight'
          ? this.weakFlashMidis.map((m) => midiToNoteName(m))
          : CADENCE_CHORDS.map((c) => `${c.roman} (${c.label})`);

    const instruction =
      stepId === 'scale'
        ? 'Play C4–G4–C4 smoothly with fingers 1–5'
        : stepId === 'weak_sight'
          ? 'Strike each highlighted weak-note target'
          : 'Play C Major → G Major → A Minor → F Major';

    return {
      active: this.active,
      completed: this.completed,
      stepIndex: this.stepIndex,
      stepId,
      stepTitle,
      instruction,
      subProgress: this.subProgress,
      subTotal: targetLabels.length,
      targetLabels,
      currentTargetIndex: Math.min(this.subProgress, Math.max(0, targetLabels.length - 1)),
      matchedPitchClasses: [...this.matchedChordPcs],
      xpReward: WARMUP_XP_REWARD,
      minutesReward: WARMUP_MINUTES_REWARD,
      elapsedSec: Math.round(this.elapsedSec),
      feedback: this.feedback,
      feedbackTone: this.feedbackTone,
    };
  }
}
