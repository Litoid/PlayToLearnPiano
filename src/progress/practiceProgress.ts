// made by alienGraphs | Daily practice streak tracker, goal progress, 28-day calendar, and unlockable badges
import type { UserProfileData } from '../types/cloud';

// ===== TYPES & BADGE CATALOG =====
export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface PracticeProgressData {
  dailyGoalMinutes: number;
  dailyLog: Record<string, number>;
  currentDailyStreak: number;
  longestDailyStreak: number;
  totalPracticeMinutes: number;
  earTrainerSolved: number;
  usedWebMidi: boolean;
  unlockedBadges: string[];
}

export interface StreakCalendarDay {
  dateKey: string;
  dayNumber: number;
  minutes: number;
  metGoal: boolean;
  isToday: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  todayMinutes: number;
  goalMetToday: boolean;
  calendar: StreakCalendarDay[];
}

export interface BadgeEvalMetrics {
  totalSessions: number;
  bestNoteStreak: number;
  bestAccuracy: number;
  longestDailyStreak: number;
  totalPracticeMinutes: number;
  earTrainerSolved: number;
  usedWebMidi: boolean;
}

export const GOAL_PRESETS = [5, 10, 15, 30, 45] as const;

export const BADGE_CATALOG: readonly BadgeDefinition[] = [
  { id: 'first_song', title: 'First Encore', description: 'Complete your first song', icon: '🎵' },
  { id: 'streak_3', title: '3-Day Spark', description: 'Meet your daily goal 3 days in a row', icon: '🔥' },
  { id: 'streak_7', title: 'Week Warrior', description: 'Meet your daily goal 7 days in a row', icon: '⚡' },
  { id: 'streak_30', title: '30-Day Virtuoso', description: '30-day daily practice streak', icon: '👑' },
  { id: 'practice_60', title: 'Hour of Keys', description: 'Practice 60 total minutes', icon: '⏱️' },
  { id: 'practice_300', title: 'Conservatory', description: 'Practice 300 total minutes', icon: '🎹' },
  { id: 'accuracy_95', title: 'Precision', description: 'Score 95%+ accuracy on a song', icon: '🎯' },
  { id: 'combo_50', title: 'Flow State', description: 'Reach a 50-note combo streak', icon: '✨' },
  { id: 'midi_player', title: 'Digital Keys', description: 'Play with a USB/BT MIDI piano', icon: '🔌' },
  { id: 'ear_ace', title: 'Golden Ear', description: 'Solve 10 Ear-Trainer challenges', icon: '👂' },
] as const;

const STORAGE_KEY = 'pianator_practice_progress_v1';
const MAX_LOG_DAYS = 60;

// ===== DATE & STREAK PURE HELPERS =====
export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return toLocalDateKey(dt);
}

export function pruneDailyLog(log: Record<string, number>, todayKey: string = toLocalDateKey()): Record<string, number> {
  const cutoff = shiftDateKey(todayKey, -MAX_LOG_DAYS);
  const out: Record<string, number> = {};
  for (const [key, val] of Object.entries(log)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    if (key < cutoff) continue;
    const mins = Math.max(0, Math.min(1440, Math.round(Number(val) || 0)));
    if (mins > 0) out[key] = mins;
  }
  return out;
}

export function computeDailyStreak(
  dailyLog: Record<string, number>,
  goalMinutes: number,
  todayKey: string = toLocalDateKey()
): StreakSummary {
  const goal = Math.max(5, Math.min(120, Math.round(goalMinutes)));
  const todayMinutes = Math.max(0, Math.round(dailyLog[todayKey] || 0));
  const goalMetToday = todayMinutes >= goal;

  let currentStreak = 0;
  let cursor = goalMetToday ? todayKey : shiftDateKey(todayKey, -1);
  while ((dailyLog[cursor] || 0) >= goal && currentStreak < 3650) {
    currentStreak++;
    cursor = shiftDateKey(cursor, -1);
  }

  const qualifyingKeys = Object.keys(dailyLog)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && (dailyLog[k] || 0) >= goal)
    .sort();
  let longestStreak = currentStreak;
  let run = 0;
  let prevKey = '';
  for (const key of qualifyingKeys) {
    if (prevKey && shiftDateKey(prevKey, 1) === key) run++;
    else run = 1;
    if (run > longestStreak) longestStreak = run;
    prevKey = key;
  }

  const calendar: StreakCalendarDay[] = [];
  for (let i = 27; i >= 0; i--) {
    const key = shiftDateKey(todayKey, -i);
    const mins = Math.max(0, Math.round(dailyLog[key] || 0));
    calendar.push({
      dateKey: key,
      dayNumber: Number(key.slice(8, 10)),
      minutes: mins,
      metGoal: mins >= goal,
      isToday: i === 0,
    });
  }

  return { currentStreak, longestStreak, todayMinutes, goalMetToday, calendar };
}

export function evaluateUnlockedBadges(existing: string[], m: BadgeEvalMetrics): { all: string[]; newlyUnlocked: BadgeDefinition[] } {
  const set = new Set(existing.filter((id) => BADGE_CATALOG.some((b) => b.id === id)));
  const checks: Array<[string, boolean]> = [
    ['first_song', m.totalSessions >= 1],
    ['streak_3', m.longestDailyStreak >= 3],
    ['streak_7', m.longestDailyStreak >= 7],
    ['streak_30', m.longestDailyStreak >= 30],
    ['practice_60', m.totalPracticeMinutes >= 60],
    ['practice_300', m.totalPracticeMinutes >= 300],
    ['accuracy_95', m.bestAccuracy >= 95],
    ['combo_50', m.bestNoteStreak >= 50],
    ['midi_player', m.usedWebMidi],
    ['ear_ace', m.earTrainerSolved >= 10],
  ];

  const newlyUnlocked: BadgeDefinition[] = [];
  for (const [id, ok] of checks) {
    if (ok && !set.has(id)) {
      set.add(id);
      const def = BADGE_CATALOG.find((b) => b.id === id);
      if (def) newlyUnlocked.push(def);
    }
  }
  return { all: [...set], newlyUnlocked };
}

// ===== PRACTICE PROGRESS STORE =====
export class PracticeProgressStore {
  private data: PracticeProgressData;
  private pendingSec = 0;
  private listeners = new Set<(data: PracticeProgressData, summary: StreakSummary) => void>();

  constructor() {
    this.data = this.loadLocal();
    this.recomputeStreak();
  }

  public getData(): PracticeProgressData {
    return this.data;
  }

  public getSummary(todayKey: string = toLocalDateKey()): StreakSummary {
    return computeDailyStreak(this.data.dailyLog, this.data.dailyGoalMinutes, todayKey);
  }

  public subscribe(fn: (data: PracticeProgressData, summary: StreakSummary) => void): () => void {
    this.listeners.add(fn);
    fn(this.data, this.getSummary());
    return () => this.listeners.delete(fn);
  }

  public setDailyGoal(minutes: number): void {
    this.data.dailyGoalMinutes = Math.max(5, Math.min(120, Math.round(minutes)));
    this.recomputeStreak();
    this.saveLocal();
    this.emit();
  }

  public recordPracticeSeconds(dtSec: number, todayKey: string = toLocalDateKey()): boolean {
    if (dtSec <= 0) return false;
    this.pendingSec += dtSec;
    if (this.pendingSec < 60) return false;
    const wholeMins = Math.floor(this.pendingSec / 60);
    this.pendingSec -= wholeMins * 60;
    this.addMinutes(wholeMins, todayKey);
    return true;
  }

  public addMinutes(minutes: number, todayKey: string = toLocalDateKey()): void {
    const mins = Math.max(0, Math.round(minutes));
    if (mins === 0) return;
    this.data.dailyLog[todayKey] = Math.min(1440, (this.data.dailyLog[todayKey] || 0) + mins);
    this.data.dailyLog = pruneDailyLog(this.data.dailyLog, todayKey);
    this.data.totalPracticeMinutes = Math.min(1000000, this.data.totalPracticeMinutes + mins);
    this.recomputeStreak(todayKey);
    this.saveLocal();
    this.emit();
  }

  public recordEarTrainerSolve(todayKey: string = toLocalDateKey()): BadgeDefinition[] {
    this.data.earTrainerSolved = Math.min(1000000, this.data.earTrainerSolved + 1);
    if ((this.data.dailyLog[todayKey] || 0) === 0) this.addMinutes(1, todayKey);
    return this.syncBadges({ totalSessions: 0, bestNoteStreak: 0, bestAccuracy: 0 });
  }

  public markWebMidiUsed(): BadgeDefinition[] {
    if (this.data.usedWebMidi) return [];
    this.data.usedWebMidi = true;
    return this.syncBadges({ totalSessions: 0, bestNoteStreak: 0, bestAccuracy: 0 });
  }

  public syncBadges(external: { totalSessions: number; bestNoteStreak: number; bestAccuracy: number }): BadgeDefinition[] {
    const res = evaluateUnlockedBadges(this.data.unlockedBadges, {
      totalSessions: external.totalSessions,
      bestNoteStreak: external.bestNoteStreak,
      bestAccuracy: external.bestAccuracy,
      longestDailyStreak: this.data.longestDailyStreak,
      totalPracticeMinutes: this.data.totalPracticeMinutes,
      earTrainerSolved: this.data.earTrainerSolved,
      usedWebMidi: this.data.usedWebMidi,
    });
    this.data.unlockedBadges = res.all;
    this.saveLocal();
    this.emit();
    return res.newlyUnlocked;
  }

  public mergeFromCloudProfile(profile: UserProfileData): void {
    const cloudLog = parseJsonObject(profile.dailyLogJson);
    const mergedLog: Record<string, number> = { ...this.data.dailyLog };
    for (const [k, v] of Object.entries(cloudLog)) {
      mergedLog[k] = Math.max(mergedLog[k] || 0, Math.max(0, Math.round(Number(v) || 0)));
    }
    const cloudBadges = parseJsonStringArray(profile.badgesJson);
    this.data.dailyGoalMinutes = profile.dailyGoalMinutes ?? this.data.dailyGoalMinutes;
    this.data.dailyLog = pruneDailyLog(mergedLog);
    this.data.totalPracticeMinutes = Math.max(this.data.totalPracticeMinutes, profile.totalPracticeMinutes ?? 0);
    this.data.earTrainerSolved = Math.max(this.data.earTrainerSolved, profile.earTrainerSolved ?? 0);
    this.data.longestDailyStreak = Math.max(this.data.longestDailyStreak, profile.longestDailyStreak ?? 0);
    this.data.unlockedBadges = [...new Set([...this.data.unlockedBadges, ...cloudBadges])];
    if (this.data.unlockedBadges.includes('midi_player')) this.data.usedWebMidi = true;
    this.recomputeStreak();
    this.saveLocal();
    this.emit();
  }

  public replaceFromBackup(restored: PracticeProgressData): void {
    this.data = {
      ...restored,
      dailyLog: pruneDailyLog(restored.dailyLog),
      unlockedBadges: [...new Set(restored.unlockedBadges)],
    };
    this.recomputeStreak();
    this.saveLocal();
    this.emit();
  }

  public toCloudFields(): Pick<
    UserProfileData,
    | 'dailyGoalMinutes'
    | 'currentDailyStreak'
    | 'longestDailyStreak'
    | 'totalPracticeMinutes'
    | 'earTrainerSolved'
    | 'dailyLogJson'
    | 'badgesJson'
  > {
    return {
      dailyGoalMinutes: this.data.dailyGoalMinutes,
      currentDailyStreak: this.data.currentDailyStreak,
      longestDailyStreak: this.data.longestDailyStreak,
      totalPracticeMinutes: this.data.totalPracticeMinutes,
      earTrainerSolved: this.data.earTrainerSolved,
      dailyLogJson: JSON.stringify(pruneDailyLog(this.data.dailyLog)).slice(0, 4000),
      badgesJson: JSON.stringify(this.data.unlockedBadges).slice(0, 2000),
    };
  }

  private recomputeStreak(todayKey: string = toLocalDateKey()): void {
    const summary = computeDailyStreak(this.data.dailyLog, this.data.dailyGoalMinutes, todayKey);
    this.data.currentDailyStreak = summary.currentStreak;
    this.data.longestDailyStreak = Math.max(this.data.longestDailyStreak, summary.longestStreak);
  }

  private emit(): void {
    const summary = this.getSummary();
    for (const fn of this.listeners) fn(this.data, summary);
  }

  private loadLocal(): PracticeProgressData {
    const fallback: PracticeProgressData = {
      dailyGoalMinutes: 15,
      dailyLog: {},
      currentDailyStreak: 0,
      longestDailyStreak: 0,
      totalPracticeMinutes: 0,
      earTrainerSolved: 0,
      usedWebMidi: false,
      unlockedBadges: [],
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PracticeProgressData>;
      return {
        dailyGoalMinutes: Math.max(5, Math.min(120, Math.round(parsed.dailyGoalMinutes ?? 15))),
        dailyLog: pruneDailyLog(parsed.dailyLog && typeof parsed.dailyLog === 'object' ? parsed.dailyLog : {}),
        currentDailyStreak: Math.max(0, Math.round(parsed.currentDailyStreak ?? 0)),
        longestDailyStreak: Math.max(0, Math.round(parsed.longestDailyStreak ?? 0)),
        totalPracticeMinutes: Math.max(0, Math.round(parsed.totalPracticeMinutes ?? 0)),
        earTrainerSolved: Math.max(0, Math.round(parsed.earTrainerSolved ?? 0)),
        usedWebMidi: Boolean(parsed.usedWebMidi),
        unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges.filter((s) => typeof s === 'string') : [],
      };
    } catch {
      return fallback;
    }
  }

  private saveLocal(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function parseJsonObject(raw?: string): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function parseJsonStringArray(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}
