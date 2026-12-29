// made by alienGraphs | Interactive Ear-Trainer and Scale/Chord Flash Drill engine
import { midiToNoteName as midiToName } from '../engine/musicTheory';

// ===== TYPES =====
export type EarDrillMode = 'note' | 'interval' | 'chord' | 'scale';

export interface EarChallenge {
  id: string;
  mode: EarDrillMode;
  promptLabel: string;
  revealName: string;
  hintText: string;
  targetMidis: number[];
  sequential: boolean;
  stepIndex: number;
}

export interface EarEvalResult {
  status: 'idle' | 'progress' | 'correct' | 'wrong';
  feedback: string;
  solvedChallenge?: EarChallenge;
}

export interface EarTrainerStats {
  solved: number;
  attempts: number;
  streak: number;
  bestStreak: number;
  accuracy: number;
}

// ===== DRILL DEFINITIONS =====
const INTERVAL_DEFS: ReadonlyArray<{ name: string; semitones: number }> = [
  { name: 'Minor 2nd', semitones: 1 },
  { name: 'Major 2nd', semitones: 2 },
  { name: 'Minor 3rd', semitones: 3 },
  { name: 'Major 3rd', semitones: 4 },
  { name: 'Perfect 4th', semitones: 5 },
  { name: 'Perfect 5th', semitones: 7 },
  { name: 'Major 6th', semitones: 9 },
  { name: 'Octave', semitones: 12 },
];

const CHORD_DEFS: ReadonlyArray<{ name: string; offsets: number[] }> = [
  { name: 'Major Triad', offsets: [0, 4, 7] },
  { name: 'Minor Triad', offsets: [0, 3, 7] },
  { name: 'Diminished Triad', offsets: [0, 3, 6] },
  { name: 'Augmented Triad', offsets: [0, 4, 8] },
  { name: 'Sus4 Chord', offsets: [0, 5, 7] },
  { name: 'Major 7th', offsets: [0, 4, 7, 11] },
  { name: 'Dominant 7th', offsets: [0, 4, 7, 10] },
];

const SCALE_DEFS: ReadonlyArray<{ name: string; root: number; offsets: number[] }> = [
  { name: 'C Major (5-finger)', root: 60, offsets: [0, 2, 4, 5, 7] },
  { name: 'G Major (5-finger)', root: 67, offsets: [0, 2, 4, 5, 7] },
  { name: 'F Major (5-finger)', root: 65, offsets: [0, 2, 4, 5, 7] },
  { name: 'A Natural Minor (5-finger)', root: 57, offsets: [0, 2, 3, 5, 7] },
  { name: 'D Minor (5-finger)', root: 62, offsets: [0, 2, 3, 5, 7] },
  { name: 'C Major Pentatonic', root: 60, offsets: [0, 2, 4, 7, 9] },
  { name: 'C Major Full Scale', root: 60, offsets: [0, 2, 4, 5, 7, 9, 11, 12] },
];

const NOTE_POOL = [60, 62, 64, 65, 67, 69, 71, 72, 61, 63, 66, 68, 70];
const ROOT_POOL = [60, 62, 64, 65, 67, 69];

// ===== EAR TRAINER ENGINE =====
export class EarTrainerEngine {
  private mode: EarDrillMode = 'note';
  private challenge: EarChallenge | null = null;
  private recentChordHits = new Map<number, number>();
  private rng: () => number;
  private seqCounter = 0;
  private stats: EarTrainerStats = { solved: 0, attempts: 0, streak: 0, bestStreak: 0, accuracy: 100 };

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  public getMode(): EarDrillMode {
    return this.mode;
  }

  public getChallenge(): EarChallenge | null {
    return this.challenge;
  }

  public getStats(): EarTrainerStats {
    return { ...this.stats };
  }

  public setMode(mode: EarDrillMode): EarChallenge {
    this.mode = mode;
    return this.nextChallenge();
  }

  public nextChallenge(): EarChallenge {
    this.recentChordHits.clear();
    this.seqCounter++;
    const id = `ear_${this.mode}_${this.seqCounter}`;

    if (this.mode === 'note') {
      const midi = this.pick(NOTE_POOL);
      const name = midiToName(midi);
      this.challenge = {
        id,
        mode: 'note',
        promptLabel: 'Listen & echo the single note',
        revealName: name,
        hintText: `Octave ${name.slice(-1)} • ${midi >= 66 ? 'Upper' : 'Lower'} middle range`,
        targetMidis: [midi],
        sequential: false,
        stepIndex: 0,
      };
    } else if (this.mode === 'interval') {
      const root = this.pick(ROOT_POOL);
      const iv = this.pick(INTERVAL_DEFS);
      const top = root + iv.semitones;
      this.challenge = {
        id,
        mode: 'interval',
        promptLabel: 'Listen & echo the 2-note interval',
        revealName: `${iv.name} (${midiToName(root)} → ${midiToName(top)})`,
        hintText: `Starts on ${midiToName(root)}`,
        targetMidis: [root, top],
        sequential: true,
        stepIndex: 0,
      };
    } else if (this.mode === 'chord') {
      const root = this.pick(ROOT_POOL);
      const ch = this.pick(CHORD_DEFS);
      const midis = ch.offsets.map((o) => root + o);
      this.challenge = {
        id,
        mode: 'chord',
        promptLabel: 'Listen & play the chord tones',
        revealName: `${midiToName(root).replace(/\d+$/, '')} ${ch.name} (${midis.map(midiToName).join('-')})`,
        hintText: `Root note is ${midiToName(root)} (${midis.length} notes)`,
        targetMidis: midis,
        sequential: false,
        stepIndex: 0,
      };
    } else {
      const sc = this.pick(SCALE_DEFS);
      const midis = sc.offsets.map((o) => sc.root + o);
      this.challenge = {
        id,
        mode: 'scale',
        promptLabel: `Flash Drill: Play ${sc.name}`,
        revealName: `${sc.name} (${midis.map(midiToName).join(' ')})`,
        hintText: `Start on ${midiToName(midis[0])} (${midis.length} notes)`,
        targetMidis: midis,
        sequential: true,
        stepIndex: 0,
      };
    }

    return this.challenge;
  }

  public evaluateInput(activeMidis: Set<number>, newlyTriggered: number[], nowMs: number = Date.now()): EarEvalResult {
    const ch = this.challenge;
    if (!ch || newlyTriggered.length === 0) return { status: 'idle', feedback: '' };

    if (ch.sequential) {
      return this.evaluateSequential(ch, newlyTriggered);
    }
    if (ch.targetMidis.length === 1) {
      return this.evaluateSingleNote(ch, newlyTriggered);
    }
    return this.evaluateChord(ch, activeMidis, newlyTriggered, nowMs);
  }

  private evaluateSingleNote(ch: EarChallenge, newlyTriggered: number[]): EarEvalResult {
    const target = ch.targetMidis[0];
    this.stats.attempts++;
    if (newlyTriggered.includes(target)) {
      this.recordCorrect();
      return { status: 'correct', feedback: `Exact match! ${ch.revealName}`, solvedChallenge: ch };
    }
    this.recordWrong();
    const played = newlyTriggered[0];
    const dir = played < target ? 'Try higher ↑' : 'Try lower ↓';
    return { status: 'wrong', feedback: `Played ${midiToName(played)} — ${dir}` };
  }

  private evaluateChord(
    ch: EarChallenge,
    activeMidis: Set<number>,
    newlyTriggered: number[],
    nowMs: number
  ): EarEvalResult {
    const targetSet = new Set(ch.targetMidis);
    for (const [m, ts] of this.recentChordHits.entries()) {
      if (nowMs - ts > 850) this.recentChordHits.delete(m);
    }

    let wrongPlayed: number | null = null;
    for (const m of newlyTriggered) {
      if (targetSet.has(m)) this.recentChordHits.set(m, nowMs);
      else wrongPlayed = m;
    }

    const matchedCount = ch.targetMidis.filter((m) => activeMidis.has(m) || this.recentChordHits.has(m)).length;
    if (matchedCount === ch.targetMidis.length) {
      this.stats.attempts++;
      this.recordCorrect();
      this.recentChordHits.clear();
      return { status: 'correct', feedback: `Chord nailed! ${ch.revealName}`, solvedChallenge: ch };
    }

    if (wrongPlayed !== null) {
      this.stats.attempts++;
      this.recordWrong();
      return { status: 'wrong', feedback: `${midiToName(wrongPlayed)} isn't in this chord` };
    }

    return {
      status: 'progress',
      feedback: `${matchedCount}/${ch.targetMidis.length} chord notes heard…`,
    };
  }

  private evaluateSequential(ch: EarChallenge, newlyTriggered: number[]): EarEvalResult {
    const expected = ch.targetMidis[ch.stepIndex];
    if (newlyTriggered.includes(expected)) {
      ch.stepIndex++;
      if (ch.stepIndex >= ch.targetMidis.length) {
        this.stats.attempts++;
        this.recordCorrect();
        return { status: 'correct', feedback: `Completed! ${ch.revealName}`, solvedChallenge: ch };
      }
      return {
        status: 'progress',
        feedback: `Good! ${ch.stepIndex}/${ch.targetMidis.length} (${midiToName(expected)})`,
      };
    }

    this.stats.attempts++;
    this.recordWrong();
    const played = newlyTriggered[0];
    const dir = played < expected ? 'higher ↑' : 'lower ↓';
    return { status: 'wrong', feedback: `Step ${ch.stepIndex + 1}: played ${midiToName(played)}, try ${dir}` };
  }

  private recordCorrect(): void {
    this.stats.solved++;
    this.stats.streak++;
    if (this.stats.streak > this.stats.bestStreak) this.stats.bestStreak = this.stats.streak;
    this.updateAccuracy();
  }

  private recordWrong(): void {
    this.stats.streak = 0;
    this.updateAccuracy();
  }

  private updateAccuracy(): void {
    this.stats.accuracy =
      this.stats.attempts === 0 ? 100 : Math.max(0, Math.min(100, Math.round((this.stats.solved / this.stats.attempts) * 100)));
  }

  private pick<T>(arr: readonly T[]): T {
    const idx = Math.floor(this.rng() * arr.length);
    return arr[Math.max(0, Math.min(arr.length - 1, idx))];
  }
}
