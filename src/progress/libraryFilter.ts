// made by alienGraphs | Pure Song Library mastery badge lookup, smart filtering, and weakest-song selector
import type { SongScoreRecord } from '../types/cloud';
import type { SongTrack } from '../types/piano';
import { computeMasteryStars, type SongMasteryRecord } from './practiceAnalytics';

// ===== TYPES =====
export type MasteryFilter = 'all' | 'favorites' | 'unplayed' | 'in_progress' | 'mastered';

export interface SongMasteryView {
  stars: 0 | 1 | 2 | 3;
  bestAccuracy: number | null;
  bestScore: number | null;
  plays: number;
  played: boolean;
}

// ===== MASTERY RESOLUTION =====
export function resolveSongMastery(
  songId: string,
  masteryMap: Record<string, SongMasteryRecord>,
  cloudScores: Map<string, SongScoreRecord>
): SongMasteryView {
  const local = masteryMap[songId];
  const cloud = cloudScores.get(songId);
  if (!local && !cloud) {
    return { stars: 0, bestAccuracy: null, bestScore: null, plays: 0, played: false };
  }

  const bestAccuracy = Math.max(local?.bestAccuracy ?? 0, cloud?.bestAccuracy ?? 0);
  const bestScore = Math.max(local?.bestScore ?? 0, cloud?.bestScore ?? 0);
  const cloudStars = cloud ? computeMasteryStars(cloud.bestAccuracy, cloud.lastDifficulty) : 0;
  const stars = Math.max(local?.stars ?? 0, cloudStars) as 0 | 1 | 2 | 3;
  const plays = Math.max(local?.plays ?? 0, cloud?.playCount ?? 0);

  return {
    stars,
    bestAccuracy,
    bestScore,
    plays: Math.max(1, plays),
    played: true,
  };
}

// ===== SMART FILTERING =====
export function filterSongsByMastery(
  songs: SongTrack[],
  filter: MasteryFilter,
  masteryMap: Record<string, SongMasteryRecord>,
  cloudScores: Map<string, SongScoreRecord>,
  favoriteIds?: Set<string>
): SongTrack[] {
  if (filter === 'all') return songs;
  if (filter === 'favorites') {
    return favoriteIds ? songs.filter((song) => favoriteIds.has(song.id)) : [];
  }
  return songs.filter((song) => {
    const view = resolveSongMastery(song.id, masteryMap, cloudScores);
    if (filter === 'unplayed') return !view.played;
    if (filter === 'mastered') return view.stars === 3;
    return view.played && view.stars < 3;
  });
}

// ===== WEAKEST SONG PICKER =====
export function pickWeakestSong(
  songs: SongTrack[],
  masteryMap: Record<string, SongMasteryRecord>,
  cloudScores: Map<string, SongScoreRecord>
): SongTrack | null {
  if (songs.length === 0) return null;

  const inProgress: Array<{ song: SongTrack; view: SongMasteryView }> = [];
  const unplayed: SongTrack[] = [];

  for (const song of songs) {
    const view = resolveSongMastery(song.id, masteryMap, cloudScores);
    if (view.played && view.stars < 3) {
      inProgress.push({ song, view });
    } else if (!view.played) {
      unplayed.push(song);
    }
  }

  if (inProgress.length > 0) {
    inProgress.sort(
      (a, b) =>
        (a.view.bestAccuracy ?? 0) - (b.view.bestAccuracy ?? 0) ||
        a.view.stars - b.view.stars ||
        a.view.plays - b.view.plays
    );
    return inProgress[0].song;
  }

  if (unplayed.length > 0) return unplayed[0];
  return songs[0];
}

// ===== STAR RENDER HELPER =====
export function renderStarPips(stars: 0 | 1 | 2 | 3): string {
  const filled = '★'.repeat(stars);
  const empty = '☆'.repeat(3 - stars);
  return `<span class="mastery-stars stars-${stars}" aria-label="${stars} of 3 mastery stars"><span class="stars-on">${filled}</span><span class="stars-off">${empty}</span></span>`;
}
