// made by alienGraphs | Grand Staff Sight-Reading Flash Quiz engine with response-speed and accuracy scoring
import { midiToNoteName } from '../engine/musicTheory';

// ===== TYPES =====
export type TrainerMode = 'note' | 'interval' | 'chord' | 'scale' | 'sight' | 'progression';
export type SightCardKind = 'mixed' | 'notes' | 'triads';
export type StaffClef = 'treble' | 'bass';

export interface SightCard {
  id: string;
  clef: StaffClef;
  isTriad: boolean;
  label: string;
  revealName: string;
  hintText: string;
  targetMidis: number[];
  shownAtMs: number;
}

export interface SightQuizStats {
  solved: number;
  attempts: number;
  streak: number;
  bestStreak: number;
  accuracy: number;
  lastResponseMs: number | null;
  avgResponseMs: number | null;
  bestResponseMs: number | null;
}

export interface SightEvalResult {
  status: 'idle' | 'progress' | 'correct' | 'wrong';
  feedback: string;
  matchedMidis: number[];
  responseMs?: number;
  speedRating?: 'Lightning' | 'Fast' | 'Steady' | 'Careful';
}

// ===== SIGHT-READING POOLS =====
const TREBLE_NOTES = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 61, 66, 68, 70, 73, 75, 78];
const BASS_NOTES = [40, 41, 43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 42, 46, 49, 54, 56, 58];

const TREBLE_TRIADS: ReadonlyArray<{ name: string; midis: number[] }> = [
  { name: 'C Major', midis: [60, 64, 67] },
  { name: 'D Minor', midis: [62, 65, 69] },
  { name: 'E Minor', midis: [64, 67, 71] },
  { name: 'F Major', midis: [65, 69, 72] },
  { name: 'G Major', midis: [67, 71, 74] },
  { name: 'A Minor', midis: [69, 72, 76] },
  { name: 'D Major', midis: [62, 66, 69] },
  { name: 'A Major', midis: [69, 73, 76] },
];

const BASS_TRIADS: ReadonlyArray<{ name: string; midis: number[] }> = [
  { name: 'C Major', midis: [48, 52, 55] },
  { name: 'F Major', midis: [41, 45, 48] },
  { name: 'G Major', midis: [43, 47, 50] },
  { name: 'A Minor', midis: [45, 48, 52] },
  { name: 'D Minor', midis: [50, 53, 57] },
  { name: 'E Minor', midis: [40, 43, 47] },
];

// ===== SIGHT-READING FLASH QUIZ ENGINE =====
export class SightReadingQuizEngine {
  private kind: SightCardKind = 'mixed';
  private card: SightCard | null = null;
  private recentHits = new Map<number, number>();
  private responseSamples: number[] = [];
  private seq = 0;
  private rng: () => number;
  private stats: SightQuizStats = {
    solved: 0,
    attempts: 0,
    streak: 0,
    bestStreak: 0,
    accuracy: 100,
    lastResponseMs: null,
    avgResponseMs: null,
    bestResponseMs: null,
  };

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  public getKind(): SightCardKind {
    return this.kind;
  }

  public setKind(kind: SightCardKind, nowMs: number = Date.now()): SightCard {
    this.kind = kind;
    return this.nextCard(nowMs);
  }

  public getCard(): SightCard | null {
    return this.card;
  }

  public getStats(): SightQuizStats {
    return { ...this.stats };
  }

  public getMatchedMidis(): number[] {
    return [...this.recentHits.keys()];
  }

  public nextCard(nowMs: number = Date.now()): SightCard {
    this.recentHits.clear();
    this.seq++;
    const useTriad = this.kind === 'triads' || (this.kind === 'mixed' && this.rng() >= 0.55);
    const clef: StaffClef = this.rng() < 0.55 ? 'treble' : 'bass';

    if (useTriad) {
      const pool = clef === 'treble' ? TREBLE_TRIADS : BASS_TRIADS;
      const triad = this.pick(pool);
      this.card = {
        id: `sight_triad_${this.seq}`,
        clef,
        isTriad: true,
        label: `${clef === 'treble' ? 'Treble' : 'Bass'} Triad Flash`,
        revealName: `${triad.name} (${triad.midis.map(midiToNoteName).join('-')})`,
        hintText: `${triad.name} triad • Lowest note ${midiToNoteName(triad.midis[0])}`,
        targetMidis: [...triad.midis],
        shownAtMs: nowMs,
      };
    } else {
      const pool = clef === 'treble' ? TREBLE_NOTES : BASS_NOTES;
      const midi = this.pick(pool);
      const name = midiToNoteName(midi);
      this.card = {
        id: `sight_note_${this.seq}`,
        clef,
        isTriad: false,
        label: `${clef === 'treble' ? 'Treble' : 'Bass'} Note Flash`,
        revealName: name,
        hintText: `${clef === 'treble' ? 'Treble' : 'Bass'} clef • Note ${name}`,
        targetMidis: [midi],
        shownAtMs: nowMs,
      };
    }
    return this.card;
  }

  public evaluateInput(activeMidis: Set<number>, newlyTriggered: number[], nowMs: number = Date.now()): SightEvalResult {
    const card = this.card;
    if (!card || newlyTriggered.length === 0) {
      return { status: 'idle', feedback: '', matchedMidis: this.getMatchedMidis() };
    }

    const targetSet = new Set(card.targetMidis);
    for (const [m, ts] of this.recentHits.entries()) {
      if (nowMs - ts > 850) this.recentHits.delete(m);
    }

    let wrongMidi: number | null = null;
    for (const m of newlyTriggered) {
      if (targetSet.has(m)) this.recentHits.set(m, nowMs);
      else wrongMidi = m;
    }

    const matched = card.targetMidis.filter((m) => activeMidis.has(m) || this.recentHits.has(m));
    if (matched.length === card.targetMidis.length) {
      const responseMs = Math.max(80, Math.round(nowMs - card.shownAtMs));
      const speedRating = this.rateSpeed(responseMs);
      this.stats.attempts++;
      this.stats.solved++;
      this.stats.streak++;
      if (this.stats.streak > this.stats.bestStreak) this.stats.bestStreak = this.stats.streak;
      this.stats.lastResponseMs = responseMs;
      this.responseSamples.push(responseMs);
      this.stats.avgResponseMs = Math.round(
        this.responseSamples.reduce((a, b) => a + b, 0) / this.responseSamples.length
      );
      this.stats.bestResponseMs =
        this.stats.bestResponseMs === null ? responseMs : Math.min(this.stats.bestResponseMs, responseMs);
      this.updateAccuracy();
      this.recentHits.clear();
      return {
        status: 'correct',
        feedback: `${speedRating}! ${card.revealName} in ${(responseMs / 1000).toFixed(2)}s`,
        matchedMidis: card.targetMidis,
        responseMs,
        speedRating,
      };
    }

    if (wrongMidi !== null) {
      this.stats.attempts++;
      this.stats.streak = 0;
      this.updateAccuracy();
      const targetMid = card.targetMidis[0];
      const dir = wrongMidi < targetMid ? 'higher ↑' : 'lower ↓';
      return {
        status: 'wrong',
        feedback: `Played ${midiToNoteName(wrongMidi)} — read ${dir}`,
        matchedMidis: matched,
      };
    }

    return {
      status: 'progress',
      feedback: `${matched.length}/${card.targetMidis.length} triad notes matched…`,
      matchedMidis: matched,
    };
  }

  private rateSpeed(ms: number): 'Lightning' | 'Fast' | 'Steady' | 'Careful' {
    if (ms < 1200) return 'Lightning';
    if (ms < 2200) return 'Fast';
    if (ms < 4000) return 'Steady';
    return 'Careful';
  }

  private updateAccuracy(): void {
    this.stats.accuracy =
      this.stats.attempts === 0
        ? 100
        : Math.max(0, Math.min(100, Math.round((this.stats.solved / this.stats.attempts) * 100)));
  }

  private pick<T>(arr: readonly T[]): T {
    const idx = Math.floor(this.rng() * arr.length);
    return arr[Math.max(0, Math.min(arr.length - 1, idx))];
  }
}
