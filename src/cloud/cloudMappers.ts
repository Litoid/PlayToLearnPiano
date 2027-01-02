// made by alienGraphs | Pure Firestore document mappers and payload sanitizers for Pianator cloud sync
import type { User } from 'firebase/auth';
import type {
  AuthUserSummary,
  CalibrationSettings,
  ScoreHistoryEntry,
  SongScoreRecord,
  UserProfileData,
} from '../types/cloud';
import type { Difficulty, SessionStats, SongNote, SongSection, SongTrack } from '../types/piano';

// ===== CONSTANTS =====
const MAX_HISTORY_ITEMS = 20;

export function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 90);
}

export function toAuthSummary(user: User): AuthUserSummary {
  return {
    uid: user.uid,
    displayName: (user.displayName || 'Pianist').slice(0, 100),
    email: user.email || '',
    photoURL: (user.photoURL || '').slice(0, 500),
  };
}

export function createDefaultProfile(user: AuthUserSummary): UserProfileData {
  return {
    uid: user.uid,
    displayName: user.displayName,
    photoURL: user.photoURL,
    totalSessions: 0,
    bestStreak: 0,
    totalHits: 0,
    avgAccuracy: 100,
    calibrationCentsOffset: 0,
    calibrationSensitivity: 1.0,
    calibrationNoiseFloor: 0.014,
    dailyGoalMinutes: 15,
    currentDailyStreak: 0,
    longestDailyStreak: 0,
    totalPracticeMinutes: 0,
    earTrainerSolved: 0,
    dailyLogJson: '{}',
    badgesJson: '[]',
    setlistJson: '{"favorites":[],"setlist":[]}',
    songNotesJson: '{}',
    updatedAt: new Date().toISOString(),
  };
}

function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ===== SNAPSHOT DECODERS =====
export function decodeScoreDoc(uid: string, docId: string, raw: Record<string, unknown>): SongScoreRecord {
  return {
    ownerId: String(raw.ownerId || uid),
    songId: String(raw.songId || docId),
    songTitle: String(raw.songTitle || 'Untitled'),
    bestScore: Number(raw.bestScore || 0),
    bestAccuracy: Number(raw.bestAccuracy || 0),
    bestStreak: Number(raw.bestStreak || 0),
    playCount: Number(raw.playCount || 1),
    lastDifficulty: (raw.lastDifficulty as Difficulty) || 'medium',
    lastAccuracy: Number(raw.lastAccuracy || 0),
    history: parseJsonSafe<ScoreHistoryEntry[]>(raw.historyJson, []),
    updatedAt: String(raw.updatedAt || ''),
  };
}

export function decodeCustomTrackDoc(docId: string, raw: Record<string, unknown>): SongTrack | null {
  const notes = parseJsonSafe<SongNote[]>(raw.notesJson, []);
  const sections = parseJsonSafe<SongSection[]>(raw.sectionsJson, []);
  if (notes.length === 0) return null;
  return {
    id: String(raw.trackId || docId),
    title: String(raw.title || 'Custom Track'),
    composer: String(raw.composer || 'You'),
    category: (raw.category as SongTrack['category']) || 'My Recordings',
    bpm: Number(raw.bpm || 96),
    keySignature: String(raw.keySignature || 'C Major'),
    sections,
    notes,
    isCustom: true,
  };
}

// ===== PAYLOAD BUILDERS =====
export function buildCalibrationProfile(
  base: UserProfileData,
  uid: string,
  cal: CalibrationSettings
): UserProfileData {
  return {
    ...base,
    uid,
    calibrationCentsOffset: Math.max(-100, Math.min(100, Math.round(cal.centsOffset * 10) / 10)),
    calibrationSensitivity: Math.max(0.5, Math.min(2.0, Math.round(cal.sensitivity * 100) / 100)),
    calibrationNoiseFloor: Math.max(0, Math.min(0.5, Math.round(cal.noiseFloorRms * 10000) / 10000)),
    updatedAt: new Date().toISOString(),
  };
}

export function buildScorePayload(
  uid: string,
  song: SongTrack,
  stats: SessionStats,
  difficulty: Difficulty,
  existing?: SongScoreRecord
): { docId: string; payload: Record<string, unknown>; entry: ScoreHistoryEntry; now: string } {
  const now = new Date().toISOString();
  const entry: ScoreHistoryEntry = {
    score: Math.max(0, Math.round(stats.score)),
    accuracy: Math.max(0, Math.min(100, Math.round(stats.accuracy))),
    streak: Math.max(0, Math.round(stats.maxStreak)),
    difficulty,
    playedAt: now,
  };
  const history = [entry, ...(existing?.history ?? [])].slice(0, MAX_HISTORY_ITEMS);
  const docId = `${uid}_${sanitizeDocId(song.id)}`;
  return {
    docId,
    now,
    entry,
    payload: {
      ownerId: uid,
      songId: song.id.slice(0, 120),
      songTitle: song.title.slice(0, 140),
      bestScore: Math.max(existing?.bestScore ?? 0, entry.score),
      bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, entry.accuracy),
      bestStreak: Math.max(existing?.bestStreak ?? 0, entry.streak),
      playCount: (existing?.playCount ?? 0) + 1,
      lastDifficulty: difficulty,
      lastAccuracy: entry.accuracy,
      historyJson: JSON.stringify(history).slice(0, 8000),
      updatedAt: now,
    },
  };
}

export function buildCustomTrackPayload(uid: string, track: SongTrack): { docId: string; payload: Record<string, unknown> } {
  return {
    docId: `${uid}_${sanitizeDocId(track.id)}`,
    payload: {
      ownerId: uid,
      trackId: track.id.slice(0, 120),
      title: track.title.slice(0, 140),
      composer: track.composer.slice(0, 100),
      category: track.category,
      bpm: Math.max(20, Math.min(300, Math.round(track.bpm))),
      keySignature: track.keySignature.slice(0, 32),
      sectionsJson: JSON.stringify(track.sections).slice(0, 4000),
      notesJson: JSON.stringify(track.notes).slice(0, 400000),
      noteCount: Math.min(10000, track.notes.length),
      updatedAt: new Date().toISOString(),
    },
  };
}
