// made by alienGraphs | Per-song recent accuracy trend resolver and compact Song Library sparkline badge renderer
import type { SongScoreRecord } from '../types/cloud';
import type { SongMasteryRecord } from './practiceAnalytics';

// ===== TYPES =====
export type TrendDirection = 'up' | 'down' | 'flat' | 'single';

export interface SongAccuracyTrend {
  samples: number[];
  latest: number;
  delta: number | null;
  direction: TrendDirection;
  plays: number;
}

const MAX_TREND_SAMPLES = 6;

// ===== TREND RESOLVER =====
function clampPct(v: number): number {
  return Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
}

export function resolveSongAccuracyTrend(
  songId: string,
  masteryMap: Record<string, SongMasteryRecord>,
  cloudScores: Map<string, SongScoreRecord>
): SongAccuracyTrend | null {
  const local = masteryMap[songId];
  const cloud = cloudScores.get(songId);
  if (!local && !cloud) return null;

  const localSamples = Array.isArray(local?.recentAccuracies)
    ? local.recentAccuracies.filter((n) => Number.isFinite(n)).map(clampPct).slice(-MAX_TREND_SAMPLES)
    : [];

  // Cloud score history is stored newest-first; reverse to chronological oldest -> newest
  const cloudSamples = Array.isArray(cloud?.history)
    ? cloud.history
        .slice(0, MAX_TREND_SAMPLES)
        .map((h) => clampPct(h.accuracy))
        .reverse()
    : [];

  let samples = cloudSamples.length >= localSamples.length && cloudSamples.length > 0 ? cloudSamples : localSamples;
  if (samples.length === 0) {
    const fallback = clampPct(cloud?.lastAccuracy ?? local?.bestAccuracy ?? cloud?.bestAccuracy ?? 0);
    samples = [fallback];
  }

  const latest = samples[samples.length - 1];
  const plays = Math.max(local?.plays ?? 0, cloud?.playCount ?? 0, samples.length);

  if (samples.length < 2) {
    return { samples, latest, delta: null, direction: 'single', plays };
  }

  const delta = latest - samples[0];
  const direction: TrendDirection = delta >= 2 ? 'up' : delta <= -2 ? 'down' : 'flat';
  return { samples, latest, delta, direction, plays };
}

// ===== SPARKLINE BADGE RENDERER =====
export function renderAccuracyTrendBadge(trend: SongAccuracyTrend | null): string {
  if (!trend || trend.samples.length === 0) return '';

  const barsHtml = trend.samples
    .map((pct, idx) => {
      const h = Math.max(22, Math.min(100, pct));
      const isLast = idx === trend.samples.length - 1;
      return `<i class="st-bar${isLast ? ' last' : ''}" style="height:${h}%"></i>`;
    })
    .join('');

  let deltaText = `${trend.plays}x`;
  if (trend.delta !== null) {
    if (trend.direction === 'up') deltaText = `↗ +${trend.delta}%`;
    else if (trend.direction === 'down') deltaText = `↘ ${trend.delta}%`;
    else deltaText = `→ ${trend.latest}%`;
  }

  const trail = trend.samples.map((s) => `${s}%`).join(' → ');
  const deltaSummary =
    trend.delta === null
      ? `${trend.plays} run${trend.plays === 1 ? '' : 's'}`
      : `${trend.delta >= 0 ? '+' : ''}${trend.delta}% over ${trend.samples.length} runs`;
  const title = `Recent accuracy: ${trail} (${deltaSummary})`;

  return `<span class="song-trend-badge trend-${trend.direction}" title="${title}" aria-label="${title}"><span class="song-trend-bars" aria-hidden="true">${barsHtml}</span><span class="song-trend-delta">${deltaText}</span></span>`;
}
