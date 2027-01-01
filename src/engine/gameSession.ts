// made by alienGraphs | Wait & Learn and Flow Mode gameplay scoring state machine
import { getSongDuration } from './difficultyAdapter';
import type {
  ActiveNoteState,
  HitJudgment,
  PlayMode,
  SessionStats,
  SongNote,
} from '../types/piano';

// ===== TIMING CONSTANTS =====
const CLUSTER_WINDOW = 0.055; // 55ms simultaneous chord group
const FLOW_PERFECT = 0.095;
const FLOW_GREAT = 0.185;
const FLOW_GOOD = 0.29;
const FLOW_MISS_PAST = 0.31;

export interface SessionStepResult {
  waitingForNotes: SongNote[];
  matchedNotes: SongNote[];
  missedNotes: SongNote[];
  wrongMidis: number[];
  lastWaitMs: number;
  finished: boolean;
}

// ===== GAME SESSION STATE MACHINE =====
export class PianoGameSession {
  public playhead = -1.2; // 1.2s lead-in before first note hits
  public duration = 10;
  public isPlaying = false;
  public isFrozenWaiting = false;
  public mode: PlayMode = 'wait';
  public speed = 1.0;

  public noteStates: ActiveNoteState[] = [];
  public stats: SessionStats;

  private waitStartMs: number | null = null;
  private hesitationSamples: number[] = [];
  private wrongKeyFlashUntil = new Map<number, number>();
  private waitingMatchedIds = new Set<string>();
  private consumedHeldMidis = new Set<number>();

  constructor(notes: SongNote[], mode: PlayMode = 'wait', speed = 1.0) {
    this.mode = mode;
    this.speed = speed;
    this.stats = this.createEmptyStats(notes.length);
    this.loadNotes(notes);
  }

  private createEmptyStats(totalNotes: number): SessionStats {
    return {
      score: 0,
      accuracy: 100,
      hits: 0,
      misses: 0,
      wrongKeys: 0,
      streak: 0,
      maxStreak: 0,
      totalNotes,
      avgHesitationMs: 0,
      lastJudgment: null,
      lastJudgmentTime: 0,
    };
  }

  public loadNotes(notes: SongNote[]): void {
    const sorted = [...notes].sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
    this.noteStates = sorted.map((note) => ({ note, status: 'upcoming' }));
    this.duration = getSongDuration(sorted);
    this.reset();
  }

  public reset(): void {
    this.playhead = -1.1;
    this.isFrozenWaiting = false;
    this.waitStartMs = null;
    this.hesitationSamples = [];
    this.wrongKeyFlashUntil.clear();
    this.waitingMatchedIds.clear();
    this.consumedHeldMidis.clear();
    for (const s of this.noteStates) {
      s.status = 'upcoming';
      s.matchedAt = undefined;
      s.judgment = undefined;
    }
    this.stats = this.createEmptyStats(this.noteStates.length);
  }

  public seek(targetSec: number): void {
    const clamped = Math.max(-1.1, Math.min(this.duration, targetSec));
    this.playhead = clamped;
    this.isFrozenWaiting = false;
    this.waitStartMs = null;
    this.waitingMatchedIds.clear();
    this.consumedHeldMidis.clear();
    for (const s of this.noteStates) {
      s.status = s.note.startTime < clamped - 0.08 ? 'hit' : 'upcoming';
    }
  }

  public resetRangeForLoop(startTime: number, endTime: number): void {
    const leadInStart = Math.max(-1.1, startTime - 0.85);
    this.playhead = leadInStart;
    this.isFrozenWaiting = false;
    this.waitStartMs = null;
    this.waitingMatchedIds.clear();
    this.consumedHeldMidis.clear();
    for (const s of this.noteStates) {
      if (s.note.startTime < startTime - 0.04) {
        s.status = 'hit';
      } else if (s.note.startTime <= endTime + 0.05) {
        s.status = 'upcoming';
        s.matchedAt = undefined;
        s.judgment = undefined;
      } else {
        s.status = 'upcoming';
      }
    }
  }

  public getActiveWrongKeys(nowMs: number): Set<number> {
    const out = new Set<number>();
    for (const [midi, until] of this.wrongKeyFlashUntil.entries()) {
      if (until > nowMs) out.add(midi);
      else this.wrongKeyFlashUntil.delete(midi);
    }
    return out;
  }

  // ===== FRAME UPDATE =====
  public tick(dtSec: number, activeMidis: Set<number>, newlyTriggered: number[], nowMs: number): SessionStepResult {
    const matchedNotes: SongNote[] = [];
    const missedNotes: SongNote[] = [];
    const wrongMidis: number[] = [];

    if (!this.isPlaying || this.mode === 'free') {
      return { waitingForNotes: [], matchedNotes, missedNotes, wrongMidis, lastWaitMs: 0, finished: false };
    }

    if (this.mode === 'wait') {
      return this.tickWaitMode(dtSec, activeMidis, newlyTriggered, nowMs);
    }
    return this.tickFlowMode(dtSec, newlyTriggered, nowMs);
  }

  // ===== WAIT & LEARN MODE =====
  private tickWaitMode(
    dtSec: number,
    activeMidis: Set<number>,
    newlyTriggered: number[],
    nowMs: number
  ): SessionStepResult {
    const matchedNotes: SongNote[] = [];
    const missedNotes: SongNote[] = [];
    const wrongMidis: number[] = [];
    let lastWaitMs = 0;

    const nextPending = this.noteStates.find((s) => s.status === 'upcoming' || s.status === 'waiting');
    if (!nextPending) {
      this.playhead += dtSec * this.speed;
      this.isFrozenWaiting = false;
      return {
        waitingForNotes: [],
        matchedNotes,
        missedNotes,
        wrongMidis,
        lastWaitMs,
        finished: this.playhead >= this.duration,
      };
    }

    const clusterTime = nextPending.note.startTime;
    const cluster = this.noteStates.filter(
      (s) =>
        (s.status === 'upcoming' || s.status === 'waiting') &&
        Math.abs(s.note.startTime - clusterTime) <= CLUSTER_WINDOW
    );

    // Release any consumed-held MIDI once the player lifts that key
    for (const m of [...this.consumedHeldMidis]) {
      if (!activeMidis.has(m)) this.consumedHeldMidis.delete(m);
    }

    const nextPlayhead = this.playhead + dtSec * this.speed;
    if (nextPlayhead < clusterTime) {
      this.playhead = nextPlayhead;
      this.isFrozenWaiting = false;
      this.waitStartMs = null;
      return { waitingForNotes: [], matchedNotes, missedNotes, wrongMidis, lastWaitMs, finished: false };
    }

    // Freeze right at the cluster hit line until all required keys are matched
    this.playhead = clusterTime;
    this.isFrozenWaiting = true;
    if (this.waitStartMs === null) this.waitStartMs = nowMs;

    const clusterMidiSet = new Set(cluster.map((c) => c.note.midi));
    for (const item of cluster) {
      item.status = 'waiting';
      const isFreshStrike = newlyTriggered.includes(item.note.midi);
      const isUnconsumedHold = activeMidis.has(item.note.midi) && !this.consumedHeldMidis.has(item.note.midi);
      if (isFreshStrike || isUnconsumedHold) {
        this.waitingMatchedIds.add(item.note.id);
      }
    }

    // Flag any newly played key that does NOT belong to the expected chord/note
    // (ignore acoustic upper harmonic overtones +12/+19/+24 of an expected note)
    for (const trig of newlyTriggered) {
      if (!clusterMidiSet.has(trig)) {
        const isExpectedOvertone = [...clusterMidiSet].some(
          (m) => trig - m === 12 || trig - m === 19 || trig - m === 24
        );
        if (isExpectedOvertone) continue;
        wrongMidis.push(trig);
        this.wrongKeyFlashUntil.set(trig, nowMs + 480);
        this.stats.wrongKeys += 1;
        this.stats.streak = 0;
        this.recordJudgment('miss', nowMs);
      }
    }

    const allMatched = cluster.every((c) => this.waitingMatchedIds.has(c.note.id));
    if (allMatched) {
      const waitMs = Math.max(0, nowMs - (this.waitStartMs ?? nowMs));
      lastWaitMs = waitMs;
      this.hesitationSamples.push(waitMs);
      const judgment: HitJudgment = waitMs < 450 ? 'perfect' : waitMs < 1300 ? 'good' : 'recovered';
      const basePoints = judgment === 'perfect' ? 100 : judgment === 'good' ? 80 : 60;

      for (const item of cluster) {
        item.status = 'hit';
        item.matchedAt = this.playhead;
        item.judgment = judgment;
        matchedNotes.push(item.note);
        this.consumedHeldMidis.add(item.note.midi);
        this.stats.hits += 1;
        this.stats.streak += 1;
        this.stats.maxStreak = Math.max(this.stats.maxStreak, this.stats.streak);
        this.stats.score += basePoints + Math.min(50, this.stats.streak * 4);
      }

      this.waitingMatchedIds.clear();
      this.waitStartMs = null;
      this.isFrozenWaiting = false;
      this.recordJudgment(judgment, nowMs);
      this.recomputeAccuracy();
    } else {
      this.recomputeAccuracy();
    }

    return {
      waitingForNotes: allMatched ? [] : cluster.map((c) => c.note),
      matchedNotes,
      missedNotes,
      wrongMidis,
      lastWaitMs,
      finished: false,
    };
  }

  // ===== FLOW MODE (GUITAR HERO RHYTHM) =====
  private tickFlowMode(dtSec: number, newlyTriggered: number[], nowMs: number): SessionStepResult {
    const matchedNotes: SongNote[] = [];
    const missedNotes: SongNote[] = [];
    const wrongMidis: number[] = [];

    this.isFrozenWaiting = false;
    this.playhead += dtSec * this.speed;

    for (const trig of newlyTriggered) {
      let best: ActiveNoteState | null = null;
      let bestErr = Infinity;
      for (const s of this.noteStates) {
        if (s.status !== 'upcoming' || s.note.midi !== trig) continue;
        const err = Math.abs(s.note.startTime - this.playhead);
        if (err <= FLOW_GOOD && err < bestErr) {
          bestErr = err;
          best = s;
        }
      }
      if (best) {
        const judgment: HitJudgment =
          bestErr <= FLOW_PERFECT ? 'perfect' : bestErr <= FLOW_GREAT ? 'great' : 'good';
        const pts = judgment === 'perfect' ? 120 : judgment === 'great' ? 90 : 65;
        best.status = 'hit';
        best.matchedAt = this.playhead;
        best.judgment = judgment;
        matchedNotes.push(best.note);
        this.stats.hits += 1;
        this.stats.streak += 1;
        this.stats.maxStreak = Math.max(this.stats.maxStreak, this.stats.streak);
        this.stats.score += pts + Math.min(60, this.stats.streak * 5);
        this.recordJudgment(judgment, nowMs);
      } else {
        wrongMidis.push(trig);
        this.wrongKeyFlashUntil.set(trig, nowMs + 420);
        this.stats.wrongKeys += 1;
        this.stats.streak = 0;
        this.recordJudgment('miss', nowMs);
      }
    }

    for (const s of this.noteStates) {
      if (s.status === 'upcoming' && this.playhead - s.note.startTime > FLOW_MISS_PAST) {
        s.status = 'missed';
        s.judgment = 'miss';
        missedNotes.push(s.note);
        this.stats.misses += 1;
        this.stats.streak = 0;
        this.recordJudgment('miss', nowMs);
      }
    }

    this.recomputeAccuracy();
    return {
      waitingForNotes: [],
      matchedNotes,
      missedNotes,
      wrongMidis,
      lastWaitMs: 0,
      finished: this.playhead >= this.duration,
    };
  }

  private recordJudgment(judgment: HitJudgment, nowMs: number): void {
    this.stats.lastJudgment = judgment;
    this.stats.lastJudgmentTime = nowMs;
  }

  private recomputeAccuracy(): void {
    const attempts = this.stats.hits + this.stats.misses + this.stats.wrongKeys;
    this.stats.accuracy = attempts === 0 ? 100 : Math.round((this.stats.hits / attempts) * 100);
    if (this.hesitationSamples.length > 0) {
      const sum = this.hesitationSamples.reduce((a, b) => a + b, 0);
      this.stats.avgHesitationMs = Math.round(sum / this.hesitationSamples.length);
    }
  }
}
