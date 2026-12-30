// made by alienGraphs | Core TypeScript types for Pianator engine and UI

// ===== PRIMITIVE ENUMS =====
export type Hand = 'L' | 'R';
export type FingerNumber = 1 | 2 | 3 | 4 | 5;
export type Difficulty = 'easy' | 'medium' | 'hard';
export type HandFilter = 'both' | 'L' | 'R';
export type PlayMode = 'wait' | 'flow' | 'free';
export type AppView = 'play' | 'editor';
export type SongCategory = 'Classical' | 'Folk' | 'Video Games' | 'Drills' | 'My Recordings';
export type MascotMood = 'idle' | 'happy' | 'listening' | 'oops';

// ===== SONG DATA MODELS =====
export interface SongNote {
  id: string;
  midi: number;
  startTime: number; // seconds at 1.0x speed
  duration: number;  // seconds at 1.0x speed
  hand: Hand;
  finger: FingerNumber;
}

export interface SongSection {
  label: string;
  startTime: number;
}

export interface SongTrack {
  id: string;
  title: string;
  composer: string;
  category: SongCategory;
  bpm: number;
  keySignature: string;
  sections: SongSection[];
  notes: SongNote[];
  isCustom?: boolean;
}

// ===== GAMEPLAY & SCORING =====
export type HitJudgment = 'perfect' | 'great' | 'good' | 'miss' | 'recovered';

export interface ActiveNoteState {
  note: SongNote;
  status: 'upcoming' | 'waiting' | 'hit' | 'missed';
  matchedAt?: number;
  judgment?: HitJudgment;
}

export interface SessionStats {
  score: number;
  accuracy: number;
  hits: number;
  misses: number;
  wrongKeys: number;
  streak: number;
  maxStreak: number;
  totalNotes: number;
  avgHesitationMs: number;
  lastJudgment: HitJudgment | null;
  lastJudgmentTime: number;
}

// ===== MICROPHONE & CALIBRATION =====
export interface CalibrationState {
  phase: 'idle' | 'noise' | 'middle_c' | 'done';
  noiseFloorRms: number;
  centsOffset: number;
  progress: number;
  message: string;
}

export interface DetectedPitch {
  midi: number;
  freq: number;
  confidence: number;
  centsError: number;
}

// ===== FREE MODE RECORDER =====
export interface RecordedNoteEvent {
  id: string;
  midi: number;
  startTime: number;
  duration: number;
  hand: Hand;
  finger: FingerNumber;
}
