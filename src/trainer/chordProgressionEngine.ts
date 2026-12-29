// made by alienGraphs | Pop, Jazz, and Classical chord progression drill engine (I-V-vi-IV, ii-V-I)
import { midiToNoteName } from '../engine/musicTheory';

// ===== TYPES =====
export interface ProgressionChordStep {
  roman: string;
  symbol: string;
  targetMidis: number[];
  pitchClasses: number[];
}

export interface ChordProgressionChallenge {
  id: string;
  name: string;
  style: 'Pop' | 'Classical' | 'Jazz';
  keyLabel: string;
  steps: ProgressionChordStep[];
  stepIndex: number;
}

export interface ProgressionStats {
  completed: number;
  chordsSolved: number;
  attempts: number;
  streak: number;
  accuracy: number;
}

export interface ProgressionEvalResult {
  status: 'idle' | 'progress' | 'chord_done' | 'correct' | 'wrong';
  feedback: string;
  matchedPitchClasses: number[];
}

// ===== PROGRESSION CATALOG =====
function makeStep(roman: string, symbol: string, midis: number[]): ProgressionChordStep {
  const pcs = [...new Set(midis.map((m) => ((m % 12) + 12) % 12))];
  return { roman, symbol, targetMidis: midis, pitchClasses: pcs };
}

const PROGRESSIONS: ReadonlyArray<Omit<ChordProgressionChallenge, 'id' | 'stepIndex'>> = [
  {
    name: 'Pop Anthem (I – V – vi – IV)',
    style: 'Pop',
    keyLabel: 'C Major',
    steps: [
      makeStep('I', 'C', [60, 64, 67]),
      makeStep('V', 'G', [55, 59, 62]),
      makeStep('vi', 'Am', [57, 60, 64]),
      makeStep('IV', 'F', [53, 57, 60]),
    ],
  },
  {
    name: 'Pop Anthem (I – V – vi – IV)',
    style: 'Pop',
    keyLabel: 'G Major',
    steps: [
      makeStep('I', 'G', [55, 59, 62]),
      makeStep('V', 'D', [62, 66, 69]),
      makeStep('vi', 'Em', [64, 67, 71]),
      makeStep('IV', 'C', [60, 64, 67]),
    ],
  },
  {
    name: 'Jazz Cadence (ii – V – I)',
    style: 'Jazz',
    keyLabel: 'C Major',
    steps: [
      makeStep('ii', 'Dm', [62, 65, 69]),
      makeStep('V', 'G', [55, 59, 62]),
      makeStep('I', 'C', [60, 64, 67]),
    ],
  },
  {
    name: 'Jazz Cadence (ii – V – I)',
    style: 'Jazz',
    keyLabel: 'F Major',
    steps: [
      makeStep('ii', 'Gm', [55, 58, 62]),
      makeStep('V', 'C', [60, 64, 67]),
      makeStep('I', 'F', [53, 57, 60]),
    ],
  },
  {
    name: 'Classical Cadence (I – IV – V – I)',
    style: 'Classical',
    keyLabel: 'C Major',
    steps: [
      makeStep('I', 'C', [60, 64, 67]),
      makeStep('IV', 'F', [53, 57, 60]),
      makeStep('V', 'G', [55, 59, 62]),
      makeStep('I', 'C', [60, 64, 67]),
    ],
  },
  {
    name: 'Classic Doo-Wop (I – vi – IV – V)',
    style: 'Pop',
    keyLabel: 'C Major',
    steps: [
      makeStep('I', 'C', [60, 64, 67]),
      makeStep('vi', 'Am', [57, 60, 64]),
      makeStep('IV', 'F', [53, 57, 60]),
      makeStep('V', 'G', [55, 59, 62]),
    ],
  },
];

// ===== CHORD PROGRESSION ENGINE =====
export class ChordProgressionEngine {
  private current: ChordProgressionChallenge | null = null;
  private recentPitchClasses = new Map<number, number>();
  private seq = 0;
  private indexCursor = 0;
  private stats: ProgressionStats = { completed: 0, chordsSolved: 0, attempts: 0, streak: 0, accuracy: 100 };

  public getChallenge(): ChordProgressionChallenge | null {
    return this.current;
  }

  public getStats(): ProgressionStats {
    return { ...this.stats };
  }

  public nextChallenge(): ChordProgressionChallenge {
    this.recentPitchClasses.clear();
    const tpl = PROGRESSIONS[this.indexCursor % PROGRESSIONS.length];
    this.indexCursor++;
    this.seq++;
    this.current = {
      id: `prog_${this.seq}`,
      name: tpl.name,
      style: tpl.style,
      keyLabel: tpl.keyLabel,
      steps: tpl.steps.map((s) => ({ ...s, targetMidis: [...s.targetMidis], pitchClasses: [...s.pitchClasses] })),
      stepIndex: 0,
    };
    return this.current;
  }

  public getCurrentStep(): ProgressionChordStep | null {
    if (!this.current) return null;
    return this.current.steps[this.current.stepIndex] ?? null;
  }

  public evaluateInput(
    activeMidis: Set<number>,
    newlyTriggered: number[],
    nowMs: number = Date.now()
  ): ProgressionEvalResult {
    const ch = this.current;
    const step = this.getCurrentStep();
    if (!ch || !step || newlyTriggered.length === 0) {
      return { status: 'idle', feedback: '', matchedPitchClasses: [...this.recentPitchClasses.keys()] };
    }

    const expectedSet = new Set(step.pitchClasses);
    for (const [pc, ts] of this.recentPitchClasses.entries()) {
      if (nowMs - ts > 850) this.recentPitchClasses.delete(pc);
    }

    let wrongMidi: number | null = null;
    for (const midi of newlyTriggered) {
      const pc = ((midi % 12) + 12) % 12;
      if (expectedSet.has(pc)) this.recentPitchClasses.set(pc, nowMs);
      else wrongMidi = midi;
    }

    const activePcs = new Set<number>([...activeMidis].map((m) => ((m % 12) + 12) % 12));
    const matched = step.pitchClasses.filter((pc) => activePcs.has(pc) || this.recentPitchClasses.has(pc));

    if (matched.length === step.pitchClasses.length) {
      this.stats.attempts++;
      this.stats.chordsSolved++;
      this.stats.streak++;
      this.updateAccuracy();
      this.recentPitchClasses.clear();
      ch.stepIndex++;

      if (ch.stepIndex >= ch.steps.length) {
        this.stats.completed++;
        return {
          status: 'correct',
          feedback: `Progression complete! ${ch.name} (${ch.keyLabel})`,
          matchedPitchClasses: step.pitchClasses,
        };
      }
      const nextStep = ch.steps[ch.stepIndex];
      return {
        status: 'chord_done',
        feedback: `Nice ${step.roman} (${step.symbol})! Next: ${nextStep.roman} (${nextStep.symbol})`,
        matchedPitchClasses: [],
      };
    }

    if (wrongMidi !== null) {
      this.stats.attempts++;
      this.stats.streak = 0;
      this.updateAccuracy();
      return {
        status: 'wrong',
        feedback: `${midiToNoteName(wrongMidi)} isn't in ${step.symbol} (${step.targetMidis.map(midiToNoteName).join('-')})`,
        matchedPitchClasses: matched,
      };
    }

    return {
      status: 'progress',
      feedback: `${step.symbol}: ${matched.length}/${step.pitchClasses.length} tones…`,
      matchedPitchClasses: matched,
    };
  }

  private updateAccuracy(): void {
    this.stats.accuracy =
      this.stats.attempts === 0
        ? 100
        : Math.max(0, Math.min(100, Math.round((this.stats.chordsSolved / this.stats.attempts) * 100)));
  }
}
