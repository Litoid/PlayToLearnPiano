// made by alienGraphs | Shareable Practice Summary Card builder, clipboard/Web Share helper, and Setlist/Recordings JSON exporter
import type { PracticeAnalyticsData } from './practiceAnalytics';
import type { StreakSummary } from './practiceProgress';
import type { PracticeSetlistData } from './practiceSetlist';
import type { WarmupStatsSummary } from './warmupStats';
import type { SongTrack } from '../types/piano';

// ===== TYPES =====
export interface PracticeShareInput {
  streak: StreakSummary;
  warmup: WarmupStatsSummary;
  analytics: PracticeAnalyticsData;
  setlist: PracticeSetlistData;
  totalCatalogSongs: number;
  currentSongTitle?: string;
  currentSpeed?: number;
  tempoRampConquered?: boolean;
  highlightNote?: string;
}

export interface SetlistRecordingsExportBundle {
  schemaVersion: 1;
  kind: 'pianator-setlist-recordings';
  exportedAt: string;
  favorites: string[];
  setlist: string[];
  customRecordings: SongTrack[];
}

export interface ShareCardResult {
  ok: boolean;
  method: 'share' | 'clipboard' | 'fallback' | 'cancelled' | 'failed';
}

// ===== PRACTICE SUMMARY CARD FORMATTER =====
export function buildPracticeSummaryText(input: PracticeShareInput): string {
  const masteryRecords = Object.values(input.analytics.songMastery);
  const totalStars = masteryRecords.reduce((acc, rec) => acc + rec.stars, 0);
  const mastered3Star = masteryRecords.filter((rec) => rec.stars >= 3).length;
  const avgAcc =
    masteryRecords.length > 0
      ? Math.round(masteryRecords.reduce((acc, rec) => acc + rec.bestAccuracy, 0) / masteryRecords.length)
      : null;

  const lines: string[] = ['🎹 Pianator: Play To Learn — Practice Card'];
  if (input.highlightNote) {
    lines.push(`🏆 ${input.highlightNote}`);
  }
  lines.push(
    `🔥 Streak: ${input.streak.currentStreak}d (Best ${input.streak.longestStreak}d) • ⚡ Warmup: ${input.warmup.totalXp} XP (${input.warmup.currentStreak}d)`
  );
  lines.push(
    `⭐ Mastery: ${totalStars}★ across ${masteryRecords.length} songs (${mastered3Star}/${input.totalCatalogSongs} 3★)`
  );

  const todayPart = `⏱️ Today: ${input.streak.todayMinutes}/${input.streak.dailyGoalMinutes}m`;
  const accPart = avgAcc !== null ? ` • 🎯 Avg Best Acc: ${avgAcc}%` : '';
  lines.push(`${todayPart}${accPart}`);

  if (input.currentSongTitle) {
    const pct = input.currentSpeed ? `${Math.round(input.currentSpeed * 100)}%` : '100%';
    const rampTag = input.tempoRampConquered ? ' 🏆 Ramp 100%' : '';
    lines.push(`🎵 Playing: ${input.currentSongTitle} (${pct} tempo${rampTag})`);
  }

  if (input.setlist.setlist.length > 0 || input.setlist.favorites.length > 0) {
    lines.push(
      `📋 Setlist: ${input.setlist.setlist.length} queued • ★ ${input.setlist.favorites.length} favorites`
    );
  }

  lines.push('🌐 pianator.cloud.run #Pianator #PlayToLearnPiano');
  return lines.join('\n');
}

// ===== WEB SHARE / CLIPBOARD DISPATCHER =====
export async function shareOrCopyPracticeCard(text: string): Promise<ShareCardResult> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const isMobileUa =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

  if (isMobileUa && nav && typeof nav.share === 'function') {
    try {
      await nav.share({ title: 'Pianator Practice Summary', text });
      return { ok: true, method: 'share' };
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === 'AbortError') return { ok: false, method: 'cancelled' };
    }
  }

  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(text);
      return { ok: true, method: 'clipboard' };
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document !== 'undefined' && document.body) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(ta);
      if (copied) return { ok: true, method: 'fallback' };
    } catch {
      // Ignore fallback error
    }
  }

  return { ok: false, method: 'failed' };
}

// ===== CUSTOM RECORDINGS & SETLIST JSON EXPORT =====
export function buildSetlistAndRecordingsExport(
  setlist: PracticeSetlistData,
  allSongs: SongTrack[]
): string {
  const customRecordings = allSongs.filter((s) => Boolean(s.isCustom));
  const bundle: SetlistRecordingsExportBundle = {
    schemaVersion: 1,
    kind: 'pianator-setlist-recordings',
    exportedAt: new Date().toISOString(),
    favorites: [...setlist.favorites],
    setlist: [...setlist.setlist],
    customRecordings,
  };
  return JSON.stringify(bundle, null, 2);
}

export function triggerJsonDownload(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
