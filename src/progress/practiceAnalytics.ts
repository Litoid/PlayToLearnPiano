// made by alienGraphs | Per-song mastery stars, weak-note tracking, sight-reading speed trends, and JSON backup/restore
import { midiToNoteName } from '../engine/musicTheory';
import type { Difficulty } from '../types/piano';
import {
  pruneDailyLog,
  toLocalDateKey,
  type PracticeProgressData,
  type PracticeProgressStore,
} from './practiceProgress';
import { sanitizeSetlistData, type PracticeSetlistData } from './practiceSetlist';
import { sanitizeSongNotesMap, type SongPracticeNotesMap } from './songNotesStore';
import { sanitizeWarmupStatsData, type WarmupStatsData } from './warmupStats';

// ===== TYPES =====
export interface SongMasteryRecord {
  songId: string;
  songTitle: string;
  bestAccuracy: number;
  bestScore: number;
  bestDifficulty: Difficulty;
  stars: 0 | 1 | 2 | 3;
  plays: number;
  lastPlayedAt: string;
  recentAccuracies?: number[];
}

export interface NoteAccuracyStat {
  hits: number;
  misses: number;
}

export interface WeakNoteEntry {
  midi: number;
  noteName: string;
  misses: number;
  hits: number;
  missRate: number;
}

export interface SightSpeedSample {
  timestamp: string;
  responseMs: number;
  isTriad: boolean;
  correct: boolean;
}

export interface SightSpeedTrend {
  sampleCount: number;
  avgMs: number | null;
  bestMs: number | null;
  deltaMs: number | null;
  recentMs: number[];
}

export interface PracticeAnalyticsData {
  songMastery: Record<string, SongMasteryRecord>;
  noteStats: Record<string, NoteAccuracyStat>;
  sightSpeedSamples: SightSpeedSample[];
}

export interface ProgressBackupExtras {
  setlist?: PracticeSetlistData;
  warmup?: WarmupStatsData;
  songNotes?: SongPracticeNotesMap;
}

export interface ProgressBackupEnvelope {
  app: 'pianator-play-to-learn';
  version: 1;
  exportedAt: string;
  progress: PracticeProgressData;
  analytics: PracticeAnalyticsData;
  setlist?: PracticeSetlistData;
  warmup?: WarmupStatsData;
  songNotes?: SongPracticeNotesMap;
}

const ANALYTICS_STORAGE_KEY = 'pianator_practice_analytics_v1';
const MAX_SIGHT_SAMPLES = 24;
const DIFF_RANK: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

// ===== PURE MASTERY & TREND CALCULATORS =====
export function computeMasteryStars(accuracy: number, difficulty: Difficulty): 0 | 1 | 2 | 3 {
  const acc = Math.max(0, Math.min(100, Math.round(Number(accuracy) || 0)));
  if (difficulty === 'hard') {
    if (acc >= 90) return 3;
    if (acc >= 75) return 2;
    if (acc >= 55) return 1;
    return 0;
  }
  if (difficulty === 'medium') {
    if (acc >= 95) return 3;
    if (acc >= 80) return 2;
    if (acc >= 60) return 1;
    return 0;
  }
  // Easy difficulty awards up to 2 stars to encourage stepping up to Medium/Hard for 3-star mastery
  if (acc >= 85) return 2;
  if (acc >= 60) return 1;
  return 0;
}

export function computeWeakNotes(noteStats: Record<string, NoteAccuracyStat>, limit = 6): WeakNoteEntry[] {
  const entries: WeakNoteEntry[] = [];
  for (const [midiKey, stat] of Object.entries(noteStats)) {
    const midi = Number(midiKey);
    if (!Number.isInteger(midi) || midi < 21 || midi > 108) continue;
    const misses = Math.max(0, Math.round(stat.misses || 0));
    const hits = Math.max(0, Math.round(stat.hits || 0));
    if (misses <= 0) continue;
    const total = misses + hits;
    entries.push({
      midi,
      noteName: midiToNoteName(midi),
      misses,
      hits,
      missRate: Math.round((misses / Math.max(1, total)) * 100),
    });
  }
  return entries
    .sort((a, b) => b.misses - a.misses || b.missRate - a.missRate || a.midi - b.midi)
    .slice(0, Math.max(1, limit));
}

export function computeSightSpeedTrend(samples: SightSpeedSample[]): SightSpeedTrend {
  const valid = samples.filter((s) => s.correct && Number.isFinite(s.responseMs) && s.responseMs > 0);
  if (valid.length === 0) {
    return { sampleCount: 0, avgMs: null, bestMs: null, deltaMs: null, recentMs: [] };
  }
  const times = valid.map((s) => Math.round(s.responseMs));
  const avgMs = Math.round(times.reduce((acc, v) => acc + v, 0) / times.length);
  const bestMs = Math.min(...times);

  let deltaMs: number | null = null;
  if (times.length >= 4) {
    const split = Math.floor(times.length / 2);
    const earlier = times.slice(0, split);
    const recent = times.slice(split);
    const earlierAvg = earlier.reduce((a, v) => a + v, 0) / earlier.length;
    const recentAvg = recent.reduce((a, v) => a + v, 0) / recent.length;
    deltaMs = Math.round(recentAvg - earlierAvg);
  }

  return { sampleCount: times.length, avgMs, bestMs, deltaMs, recentMs: times.slice(-12) };
}

// ===== JSON BACKUP EXPORT & VALIDATION =====
export function buildBackupJson(
  progress: PracticeProgressData,
  analytics: PracticeAnalyticsData,
  extras?: ProgressBackupExtras
): string {
  const payload: ProgressBackupEnvelope = {
    app: 'pianator-play-to-learn',
    version: 1,
    exportedAt: new Date().toISOString(),
    progress: { ...progress, dailyLog: pruneDailyLog(progress.dailyLog) },
    analytics,
    ...(extras?.setlist ? { setlist: sanitizeSetlistData(extras.setlist) } : {}),
    ...(extras?.warmup ? { warmup: sanitizeWarmupStatsData(extras.warmup) } : {}),
    ...(extras?.songNotes ? { songNotes: sanitizeSongNotesMap(extras.songNotes) } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackupJson(
  raw: string
):
  | { ok: true; progress: PracticeProgressData; analytics: PracticeAnalyticsData; extras: ProgressBackupExtras }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file must be a JSON object.' };
  }
  const env = parsed as Partial<ProgressBackupEnvelope>;
  if (env.app !== 'pianator-play-to-learn' || env.version !== 1 || !env.progress || typeof env.progress !== 'object') {
    return { ok: false, error: 'Unrecognized Pianator backup format (expected version 1).' };
  }

  const p = env.progress as Partial<PracticeProgressData>;
  const progress: PracticeProgressData = {
    dailyGoalMinutes: Math.max(5, Math.min(120, Math.round(Number(p.dailyGoalMinutes) || 15))),
    dailyLog: pruneDailyLog(p.dailyLog && typeof p.dailyLog === 'object' ? p.dailyLog : {}),
    currentDailyStreak: Math.max(0, Math.round(Number(p.currentDailyStreak) || 0)),
    longestDailyStreak: Math.max(0, Math.round(Number(p.longestDailyStreak) || 0)),
    totalPracticeMinutes: Math.max(0, Math.min(1000000, Math.round(Number(p.totalPracticeMinutes) || 0))),
    earTrainerSolved: Math.max(0, Math.min(1000000, Math.round(Number(p.earTrainerSolved) || 0))),
    usedWebMidi: Boolean(p.usedWebMidi),
    unlockedBadges: Array.isArray(p.unlockedBadges) ? p.unlockedBadges.filter((s): s is string => typeof s === 'string') : [],
  };

  const analytics = sanitizeAnalyticsData(env.analytics);
  const extras: ProgressBackupExtras = {
    ...(env.setlist ? { setlist: sanitizeSetlistData(env.setlist) } : {}),
    ...(env.warmup ? { warmup: sanitizeWarmupStatsData(env.warmup) } : {}),
    ...(env.songNotes ? { songNotes: sanitizeSongNotesMap(env.songNotes) } : {}),
  };
  return { ok: true, progress, analytics, extras };
}

function sanitizeAnalyticsData(raw: unknown): PracticeAnalyticsData {
  const empty: PracticeAnalyticsData = { songMastery: {}, noteStats: {}, sightSpeedSamples: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const obj = raw as Partial<PracticeAnalyticsData>;

  const songMastery: Record<string, SongMasteryRecord> = {};
  if (obj.songMastery && typeof obj.songMastery === 'object' && !Array.isArray(obj.songMastery)) {
    for (const [id, rec] of Object.entries(obj.songMastery)) {
      if (!rec || typeof rec !== 'object') continue;
      const diff: Difficulty = rec.bestDifficulty === 'easy' || rec.bestDifficulty === 'hard' ? rec.bestDifficulty : 'medium';
      const acc = Math.max(0, Math.min(100, Math.round(Number(rec.bestAccuracy) || 0)));
      const recentAccuracies = Array.isArray(rec.recentAccuracies)
        ? rec.recentAccuracies
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
            .map((n) => Math.max(0, Math.min(100, Math.round(n))))
            .slice(-6)
        : undefined;
      songMastery[id] = {
        songId: typeof rec.songId === 'string' && rec.songId ? rec.songId : id,
        songTitle: typeof rec.songTitle === 'string' && rec.songTitle ? rec.songTitle.slice(0, 80) : id,
        bestAccuracy: acc,
        bestScore: Math.max(0, Math.round(Number(rec.bestScore) || 0)),
        bestDifficulty: diff,
        stars: computeMasteryStars(acc, diff),
        plays: Math.max(1, Math.round(Number(rec.plays) || 1)),
        lastPlayedAt: typeof rec.lastPlayedAt === 'string' ? rec.lastPlayedAt : toLocalDateKey(),
        ...(recentAccuracies && recentAccuracies.length > 0 ? { recentAccuracies } : {}),
      };
    }
  }

  const noteStats: Record<string, NoteAccuracyStat> = {};
  if (obj.noteStats && typeof obj.noteStats === 'object' && !Array.isArray(obj.noteStats)) {
    for (const [key, stat] of Object.entries(obj.noteStats)) {
      const midi = Number(key);
      if (!Number.isInteger(midi) || midi < 21 || midi > 108 || !stat || typeof stat !== 'object') continue;
      noteStats[String(midi)] = {
        hits: Math.max(0, Math.min(100000, Math.round(Number(stat.hits) || 0))),
        misses: Math.max(0, Math.min(100000, Math.round(Number(stat.misses) || 0))),
      };
    }
  }

  const sightSpeedSamples: SightSpeedSample[] = [];
  if (Array.isArray(obj.sightSpeedSamples)) {
    for (const s of obj.sightSpeedSamples.slice(-MAX_SIGHT_SAMPLES)) {
      if (!s || typeof s !== 'object') continue;
      const ms = Math.max(100, Math.min(30000, Math.round(Number(s.responseMs) || 0)));
      sightSpeedSamples.push({
        timestamp: typeof s.timestamp === 'string' ? s.timestamp : new Date().toISOString(),
        responseMs: ms,
        isTriad: Boolean(s.isTriad),
        correct: Boolean(s.correct),
      });
    }
  }

  return { songMastery, noteStats, sightSpeedSamples };
}

// ===== PRACTICE ANALYTICS STORE =====
export class PracticeAnalyticsStore {
  private data: PracticeAnalyticsData;
  private listeners = new Set<(data: PracticeAnalyticsData) => void>();

  constructor() {
    this.data = this.loadLocal();
  }

  public getData(): PracticeAnalyticsData {
    return this.data;
  }

  public subscribe(fn: (data: PracticeAnalyticsData) => void): () => void {
    this.listeners.add(fn);
    fn(this.data);
    return () => this.listeners.delete(fn);
  }

  public recordSongCompletion(
    songId: string,
    songTitle: string,
    accuracy: number,
    score: number,
    difficulty: Difficulty
  ): SongMasteryRecord {
    const acc = Math.max(0, Math.min(100, Math.round(accuracy)));
    const newStars = computeMasteryStars(acc, difficulty);
    const prev = this.data.songMastery[songId];
    const bestDiff =
      prev && DIFF_RANK[prev.bestDifficulty] > DIFF_RANK[difficulty] && prev.stars >= newStars
        ? prev.bestDifficulty
        : difficulty;
    const bestStars = Math.max(prev?.stars ?? 0, newStars) as 0 | 1 | 2 | 3;

    const prevRecent = prev?.recentAccuracies ?? (prev ? [prev.bestAccuracy] : []);
    const recentAccuracies = [...prevRecent, acc].slice(-6);

    const record: SongMasteryRecord = {
      songId,
      songTitle,
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, acc),
      bestScore: Math.max(prev?.bestScore ?? 0, Math.round(score)),
      bestDifficulty: bestDiff,
      stars: bestStars,
      plays: (prev?.plays ?? 0) + 1,
      lastPlayedAt: toLocalDateKey(),
      recentAccuracies,
    };
    this.data.songMastery[songId] = record;
    this.saveLocal();
    this.emit();
    return record;
  }

  public recordNoteOutcome(midi: number, hit: boolean): void {
    if (!Number.isInteger(midi) || midi < 21 || midi > 108) return;
    const key = String(midi);
    const cur = this.data.noteStats[key] ?? { hits: 0, misses: 0 };
    if (hit) cur.hits = Math.min(100000, cur.hits + 1);
    else cur.misses = Math.min(100000, cur.misses + 1);
    this.data.noteStats[key] = cur;
    this.saveLocal();
  }

  public recordSightSample(responseMs: number, isTriad: boolean, correct: boolean): void {
    if (!Number.isFinite(responseMs) || responseMs <= 0) return;
    this.data.sightSpeedSamples.push({
      timestamp: new Date().toISOString(),
      responseMs: Math.max(100, Math.min(30000, Math.round(responseMs))),
      isTriad,
      correct,
    });
    if (this.data.sightSpeedSamples.length > MAX_SIGHT_SAMPLES) {
      this.data.sightSpeedSamples = this.data.sightSpeedSamples.slice(-MAX_SIGHT_SAMPLES);
    }
    this.saveLocal();
    this.emit();
  }

  public exportBackup(progressStore: PracticeProgressStore, extras?: ProgressBackupExtras): string {
    return buildBackupJson(progressStore.getData(), this.data, extras);
  }

  public restoreBackup(
    rawJson: string,
    progressStore: PracticeProgressStore,
    onExtrasRestored?: (extras: ProgressBackupExtras) => void
  ): { ok: true; songCount: number; extras: ProgressBackupExtras } | { ok: false; error: string } {
    const res = parseAndValidateBackupJson(rawJson);
    if (!res.ok) return res;
    progressStore.replaceFromBackup(res.progress);
    this.data = res.analytics;
    this.saveLocal();
    this.emit();
    onExtrasRestored?.(res.extras);
    return { ok: true, songCount: Object.keys(res.analytics.songMastery).length, extras: res.extras };
  }

  public notify(): void {
    this.emit();
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.data);
  }

  private loadLocal(): PracticeAnalyticsData {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(ANALYTICS_STORAGE_KEY) : null;
      if (!raw) return { songMastery: {}, noteStats: {}, sightSpeedSamples: [] };
      return sanitizeAnalyticsData(JSON.parse(raw));
    } catch {
      return { songMastery: {}, noteStats: {}, sightSpeedSamples: [] };
    }
  }

  private saveLocal(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch {
      // Ignore storage quota errors
    }
  }
}
