// made by alienGraphs | Pure Recommended Next Step selector (Daily Warmup vs Weakest Song vs Unplayed Classic) and mastery summary
import type { SongScoreRecord } from '../types/cloud';
import type { SongTrack } from '../types/piano';
import { resolveSongMastery } from './libraryFilter';
import type { SongMasteryRecord } from './practiceAnalytics';
import type { WarmupStreakSummary } from './warmupStats';

// ===== TYPES =====
export type NextStepKind = 'warmup' | 'weakest_song' | 'unplayed_classic' | 'encore';

export interface RecommendedNextStep {
  kind: NextStepKind;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  songId?: string;
}

export interface WarmupMasterySummary {
  warmup: WarmupStreakSummary;
  masteredSongs: number;
  playedSongs: number;
  totalSongs: number;
  totalStars: number;
  maxStars: number;
  recommendation: RecommendedNextStep;
}

// ===== RECOMMENDED NEXT STEP CALCULATOR =====
export function computeRecommendedNextStep(input: {
  warmup: WarmupStreakSummary;
  songs: SongTrack[];
  masteryMap: Record<string, SongMasteryRecord>;
  cloudScores: Map<string, SongScoreRecord>;
}): RecommendedNextStep {
  const { warmup, songs, masteryMap, cloudScores } = input;

  // 1. Daily Warmup first if not completed yet today
  if (!warmup.doneToday) {
    const streakMsg =
      warmup.currentStreak > 0
        ? `Keep your ${warmup.currentStreak}-day warmup streak alive (+50 XP)`
        : '3-min scale, weak-note & cadence drill (+50 XP)';
    return {
      kind: 'warmup',
      badge: 'Daily Warmup',
      title: '3-Minute Daily Warmup',
      subtitle: streakMsg,
      ctaLabel: 'Start Warmup',
    };
  }

  // 2. Weakest played song (< 3 stars) to push mastery forward
  const weakCandidates: Array<{ song: SongTrack; acc: number; stars: number; plays: number }> = [];
  const unplayedClassics: SongTrack[] = [];
  const unplayedAny: SongTrack[] = [];

  for (const song of songs) {
    const view = resolveSongMastery(song.id, masteryMap, cloudScores);
    if (view.played && view.stars < 3) {
      weakCandidates.push({ song, acc: view.bestAccuracy ?? 0, stars: view.stars, plays: view.plays });
    } else if (!view.played) {
      unplayedAny.push(song);
      if (song.category === 'Classical') unplayedClassics.push(song);
    }
  }

  if (weakCandidates.length > 0) {
    weakCandidates.sort((a, b) => a.acc - b.acc || a.stars - b.stars || a.plays - b.plays);
    const pick = weakCandidates[0];
    return {
      kind: 'weakest_song',
      badge: 'Weakest Song',
      title: pick.song.title,
      subtitle: `Best ${pick.acc}% (${pick.stars}★) — tighten up for 3★ mastery`,
      ctaLabel: 'Practice Song',
      songId: pick.song.id,
    };
  }

  // 3. Unplayed Classic (fallback to any unplayed song if all Classical pieces are mastered)
  const classicPick = unplayedClassics[0] ?? unplayedAny[0];
  if (classicPick) {
    return {
      kind: 'unplayed_classic',
      badge: classicPick.category === 'Classical' ? 'Unplayed Classic' : 'New Piece',
      title: classicPick.title,
      subtitle: `${classicPick.composer} • ${classicPick.keySignature} • ${classicPick.bpm} BPM`,
      ctaLabel: 'Play Piece',
      songId: classicPick.id,
    };
  }

  // 4. All catalog songs 3-star mastered & warmup done today
  const encore = songs[0];
  return {
    kind: 'encore',
    badge: 'All Mastered',
    title: encore ? `Encore: ${encore.title}` : 'Bonus Warmup Run',
    subtitle: 'Every song mastered at 3★ — keep your fingers sharp!',
    ctaLabel: encore ? 'Play Encore' : 'Run Warmup',
    songId: encore?.id,
  };
}

// ===== LIVE SUMMARY BUILDER =====
export function buildWarmupMasterySummary(input: {
  warmup: WarmupStreakSummary;
  songs: SongTrack[];
  masteryMap: Record<string, SongMasteryRecord>;
  cloudScores: Map<string, SongScoreRecord>;
}): WarmupMasterySummary {
  let masteredSongs = 0;
  let playedSongs = 0;
  let totalStars = 0;

  for (const song of input.songs) {
    const view = resolveSongMastery(song.id, input.masteryMap, input.cloudScores);
    if (view.played) playedSongs++;
    if (view.stars === 3) masteredSongs++;
    totalStars += view.stars;
  }

  return {
    warmup: input.warmup,
    masteredSongs,
    playedSongs,
    totalSongs: input.songs.length,
    totalStars,
    maxStars: input.songs.length * 3,
    recommendation: computeRecommendedNextStep(input),
  };
}
