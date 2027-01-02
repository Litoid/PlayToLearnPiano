// made by alienGraphs | Playhead-synced opposite-hand auto-accompaniment engine for L/R solo practice
import { adaptSongNotes } from '../engine/difficultyAdapter';
import type { Difficulty, Hand, HandFilter, SongNote } from '../types/piano';

// ===== TYPES & CONSTANTS =====
export interface BackingSynthTarget {
  noteOn: (midi: number, velocity?: number, autoStopSec?: number) => void;
  noteOff: (midi: number) => void;
}

export interface BackingStepEvent {
  triggered: SongNote[];
  releasedMidis: number[];
}

const STORAGE_KEY = 'pianator_backing_hand_v1';
const BACKING_VELOCITY = 0.54;
const LEAD_TOLERANCE = 0.015;
const WAIT_FREEZE_MARGIN = 0.035;
const SEEK_BACKWARD_THRESHOLD = 0.12;

// ===== OPPOSITE-HAND NOTE EXTRACTOR =====
export function getOppositeHand(handFilter: HandFilter): Hand | null {
  if (handFilter === 'R') return 'L';
  if (handFilter === 'L') return 'R';
  return null;
}

export function extractBackingHandNotes(
  rawNotes: SongNote[],
  difficulty: Difficulty,
  handFilter: HandFilter
): SongNote[] {
  const opposite = getOppositeHand(handFilter);
  if (!opposite || rawNotes.length === 0) return [];

  const fullAdapted = adaptSongNotes(rawNotes, difficulty, 'both');
  let backing = fullAdapted.filter((n) => n.hand === opposite);

  // On Easy mode (which simplifies into RH-only), fall back to Medium opposite-hand accompaniment so solo R still has bass
  if (backing.length === 0 && difficulty === 'easy') {
    const mediumFull = adaptSongNotes(rawNotes, 'medium', 'both');
    backing = mediumFull.filter((n) => n.hand === opposite);
  }

  return backing.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
}

// ===== BACKING-HAND AUTO-ACCOMPANIMENT PLAYER =====
export class BackingHandPlayer {
  private notes: SongNote[] = [];
  private enabled: boolean;
  private firedIds = new Set<string>();
  private activeReleases = new Map<number, number>();
  private lastPlayhead = -Infinity;

  constructor(initialEnabled?: boolean) {
    this.enabled = initialEnabled !== undefined ? initialEnabled : this.loadSavedPref();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean, synth?: BackingSynthTarget): void {
    this.enabled = enabled;
    this.savePref(enabled);
    if (!enabled) this.releaseAll(synth);
  }

  public toggle(synth?: BackingSynthTarget): boolean {
    this.setEnabled(!this.enabled, synth);
    return this.enabled;
  }

  public hasNotes(): boolean {
    return this.notes.length > 0;
  }

  public getNotes(): readonly SongNote[] {
    return this.notes;
  }

  public getActiveMidis(): Set<number> {
    if (!this.enabled || this.notes.length === 0) return new Set();
    return new Set(this.activeReleases.keys());
  }

  public getVisualState(): { activeMidis: Set<number>; notes: readonly SongNote[] } {
    if (!this.enabled || this.notes.length === 0) {
      return { activeMidis: new Set(), notes: [] };
    }
    return { activeMidis: new Set(this.activeReleases.keys()), notes: this.notes };
  }

  public loadNotes(notes: SongNote[], synth?: BackingSynthTarget): void {
    this.releaseAll(synth);
    this.notes = [...notes].sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
    this.firedIds.clear();
    this.lastPlayhead = -Infinity;
  }

  public reset(synth?: BackingSynthTarget): void {
    this.releaseAll(synth);
    this.firedIds.clear();
    this.lastPlayhead = -Infinity;
  }

  public syncSeek(playheadSec: number, synth?: BackingSynthTarget): void {
    this.releaseAll(synth);
    this.firedIds.clear();
    for (const note of this.notes) {
      if (note.startTime < playheadSec - 0.05) {
        this.firedIds.add(note.id);
      }
    }
    this.lastPlayhead = playheadSec;
  }

  public onPause(synth?: BackingSynthTarget): void {
    this.releaseAll(synth);
  }

  // ===== FRAME TICK =====
  public tick(
    playhead: number,
    speed: number,
    isPlaying: boolean,
    isFrozenWaiting: boolean,
    synth?: BackingSynthTarget
  ): BackingStepEvent {
    const triggered: SongNote[] = [];
    const releasedMidis: number[] = [];

    if (!this.enabled || !isPlaying || this.notes.length === 0) {
      return { triggered, releasedMidis };
    }

    // Auto-detect timeline seek or A-B loop jump backward
    if (Number.isFinite(this.lastPlayhead) && playhead < this.lastPlayhead - SEEK_BACKWARD_THRESHOLD) {
      this.syncSeek(playhead, synth);
    }

    // Release active backing notes whose duration has elapsed
    for (const [midi, endPlayhead] of [...this.activeReleases.entries()]) {
      if (playhead >= endPlayhead) {
        this.activeReleases.delete(midi);
        synth?.noteOff(midi);
        releasedMidis.push(midi);
      }
    }

    const safeSpeed = Math.max(0.25, speed);
    // While Wait Mode is frozen on a player chord, hold simultaneous downbeat backing notes
    // until the player strikes the chord so both hands sound together musically.
    const cutoff = isFrozenWaiting ? playhead - WAIT_FREEZE_MARGIN : playhead + LEAD_TOLERANCE;

    for (const note of this.notes) {
      if (this.firedIds.has(note.id)) continue;
      if (note.startTime > cutoff) break;

      this.firedIds.add(note.id);
      triggered.push(note);

      const durSec = Math.max(0.14, note.duration);
      const endPlayhead = note.startTime + durSec * 0.94;
      const safetyAutoStopSec = Math.min(4.0, Math.max(0.18, durSec / safeSpeed + 0.35));
      this.activeReleases.set(note.midi, endPlayhead);
      synth?.noteOn(note.midi, BACKING_VELOCITY, safetyAutoStopSec);
    }

    this.lastPlayhead = playhead;
    return { triggered, releasedMidis };
  }

  public releaseAll(synth?: BackingSynthTarget): void {
    if (this.activeReleases.size === 0) return;
    for (const midi of this.activeReleases.keys()) {
      synth?.noteOff(midi);
    }
    this.activeReleases.clear();
  }

  // ===== PREFERENCE PERSISTENCE =====
  private loadSavedPref(): boolean {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  }

  private savePref(val: boolean): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, val ? '1' : '0');
    } catch {
      // Ignore storage quota errors
    }
  }
}
