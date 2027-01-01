// made by alienGraphs | Daily Warmup XP, completion date log, and warmup streak persistence store
import { shiftDateKey, toLocalDateKey } from './practiceProgress';

// ===== TYPES & CONSTANTS =====
export interface WarmupStatsData {
  totalXp: number;
  todayXp: number;
  todayDate: string;
  completedDates: string[];
  totalCompletions: number;
  lastCompletedDate: string | null;
}

export interface WarmupStreakSummary {
  totalXp: number;
  todayXp: number;
  currentStreak: number;
  longestStreak: number;
  doneToday: boolean;
  totalCompletions: number;
}

const STORAGE_KEY = 'pianator_warmup_stats_v1';
const LEGACY_XP_KEY = 'pianator_warmup_xp_v1';
const MAX_DAYS = 90;

// ===== PURE STREAK & SANITIZER HELPERS =====
export function pruneWarmupDates(dates: string[], todayKey: string = toLocalDateKey()): string[] {
  const cutoff = shiftDateKey(todayKey, -MAX_DAYS);
  const unique = new Set<string>();
  for (const d of dates) {
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= cutoff && d <= todayKey) {
      unique.add(d);
    }
  }
  return [...unique].sort();
}

export function sanitizeWarmupStatsData(raw: unknown, todayKey: string = toLocalDateKey()): WarmupStatsData {
  const empty: WarmupStatsData = {
    totalXp: 0,
    todayXp: 0,
    todayDate: todayKey,
    completedDates: [],
    totalCompletions: 0,
    lastCompletedDate: null,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const obj = raw as Partial<WarmupStatsData>;
  const completedDates = pruneWarmupDates(Array.isArray(obj.completedDates) ? obj.completedDates : [], todayKey);
  const todayDate = typeof obj.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.todayDate) ? obj.todayDate : todayKey;
  const totalXp = Math.max(0, Math.min(1000000, Math.round(Number(obj.totalXp) || 0)));
  const todayXp = todayDate === todayKey ? Math.max(0, Math.min(100000, Math.round(Number(obj.todayXp) || 0))) : 0;
  const lastCompletedDate =
    typeof obj.lastCompletedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastCompletedDate)
      ? obj.lastCompletedDate
      : completedDates[completedDates.length - 1] ?? null;
  const totalCompletions = Math.max(completedDates.length, Math.max(0, Math.round(Number(obj.totalCompletions) || 0)));

  return { totalXp, todayXp, todayDate: todayKey, completedDates, totalCompletions, lastCompletedDate };
}

export function computeWarmupStreak(
  data: WarmupStatsData,
  todayKey: string = toLocalDateKey()
): WarmupStreakSummary {
  const dateSet = new Set(data.completedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  const doneToday = dateSet.has(todayKey);

  let currentStreak = 0;
  let cursor = doneToday ? todayKey : shiftDateKey(todayKey, -1);
  while (dateSet.has(cursor) && currentStreak < 3650) {
    currentStreak++;
    cursor = shiftDateKey(cursor, -1);
  }

  const sorted = [...dateSet].sort();
  let longestStreak = currentStreak;
  let run = 0;
  let prev = '';
  for (const key of sorted) {
    if (prev && shiftDateKey(prev, 1) === key) run++;
    else run = 1;
    if (run > longestStreak) longestStreak = run;
    prev = key;
  }

  const todayXp = data.todayDate === todayKey ? data.todayXp : 0;
  return {
    totalXp: data.totalXp,
    todayXp,
    currentStreak,
    longestStreak,
    doneToday,
    totalCompletions: data.totalCompletions,
  };
}

// ===== WARMUP STATS STORE =====
export class WarmupStatsStore {
  private data: WarmupStatsData;
  private listeners = new Set<(data: WarmupStatsData, summary: WarmupStreakSummary) => void>();

  constructor(todayKey: string = toLocalDateKey()) {
    this.data = this.loadLocal(todayKey);
  }

  public getData(): WarmupStatsData {
    return { ...this.data, completedDates: [...this.data.completedDates] };
  }

  public getSummary(todayKey: string = toLocalDateKey()): WarmupStreakSummary {
    return computeWarmupStreak(this.data, todayKey);
  }

  public subscribe(fn: (data: WarmupStatsData, summary: WarmupStreakSummary) => void): () => void {
    this.listeners.add(fn);
    fn(this.getData(), this.getSummary());
    return () => this.listeners.delete(fn);
  }

  public recordCompletion(xpReward: number, todayKey: string = toLocalDateKey()): WarmupStreakSummary {
    const xp = Math.max(0, Math.round(xpReward));
    const prevTodayXp = this.data.todayDate === todayKey ? this.data.todayXp : 0;
    this.data.totalXp = Math.min(1000000, this.data.totalXp + xp);
    this.data.todayDate = todayKey;
    this.data.todayXp = Math.min(100000, prevTodayXp + xp);
    this.data.totalCompletions += 1;
    this.data.lastCompletedDate = todayKey;
    this.data.completedDates = pruneWarmupDates([...this.data.completedDates, todayKey], todayKey);
    this.saveLocal();
    this.emit(todayKey);
    return this.getSummary(todayKey);
  }

  public replaceFromBackup(raw: WarmupStatsData, todayKey: string = toLocalDateKey()): void {
    this.data = sanitizeWarmupStatsData(raw, todayKey);
    this.saveLocal();
    this.emit(todayKey);
  }

  private emit(todayKey: string = toLocalDateKey()): void {
    const snap = this.getData();
    const summary = this.getSummary(todayKey);
    for (const fn of this.listeners) fn(snap, summary);
  }

  private loadLocal(todayKey: string): WarmupStatsData {
    try {
      if (typeof localStorage === 'undefined') return sanitizeWarmupStatsData(null, todayKey);
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return sanitizeWarmupStatsData(JSON.parse(raw), todayKey);
      // Migrate legacy Phase 7 XP counter seamlessly
      const legacyXp = Number(localStorage.getItem(LEGACY_XP_KEY) || '0') || 0;
      if (legacyXp > 0) {
        return {
          totalXp: Math.max(0, Math.round(legacyXp)),
          todayXp: 0,
          todayDate: todayKey,
          completedDates: [],
          totalCompletions: Math.max(1, Math.floor(legacyXp / 50)),
          lastCompletedDate: null,
        };
      }
    } catch {
      // Ignore storage errors
    }
    return sanitizeWarmupStatsData(null, todayKey);
  }

  private saveLocal(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        localStorage.setItem(LEGACY_XP_KEY, String(this.data.totalXp));
      }
    } catch {
      // Ignore storage quota errors
    }
  }
}
