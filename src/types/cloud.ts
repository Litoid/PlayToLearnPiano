// made by alienGraphs | Cloud profile, score history, calibration, and sync state types
import type { Difficulty, SongTrack } from './piano';

// ===== CALIBRATION SETTINGS =====
export interface CalibrationSettings {
  centsOffset: number;
  sensitivity: number;
  noiseFloorRms: number;
}

// ===== USER PROFILE =====
export interface UserProfileData {
  uid: string;
  displayName: string;
  photoURL: string;
  totalSessions: number;
  bestStreak: number;
  totalHits: number;
  avgAccuracy: number;
  calibrationCentsOffset: number;
  calibrationSensitivity: number;
  calibrationNoiseFloor: number;
  dailyGoalMinutes?: number;
  currentDailyStreak?: number;
  longestDailyStreak?: number;
  totalPracticeMinutes?: number;
  earTrainerSolved?: number;
  dailyLogJson?: string;
  badgesJson?: string;
  setlistJson?: string;
  songNotesJson?: string;
  updatedAt: string;
}

// ===== SONG SCORES & ACCURACY HISTORY =====
export interface ScoreHistoryEntry {
  score: number;
  accuracy: number;
  streak: number;
  difficulty: Difficulty;
  playedAt: string;
}

export interface SongScoreRecord {
  ownerId: string;
  songId: string;
  songTitle: string;
  bestScore: number;
  bestAccuracy: number;
  bestStreak: number;
  playCount: number;
  lastDifficulty: Difficulty;
  lastAccuracy: number;
  history: ScoreHistoryEntry[];
  updatedAt: string;
}

// ===== AUTH & SYNC STATE =====
export interface AuthUserSummary {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

export interface CloudSyncSnapshot {
  user: AuthUserSummary | null;
  profile: UserProfileData | null;
  scores: Map<string, SongScoreRecord>;
  customTracks: SongTrack[];
  syncStatus: 'signed_out' | 'syncing' | 'synced' | 'error';
  lastError: string | null;
  needsExternalBrowserSignIn: boolean;
}
