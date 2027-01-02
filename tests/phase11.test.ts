// made by alienGraphs | Phase 11 automated tests for Bookmark-to-Loop drill, Cloud Setlist/Notes merge, and Song Accuracy Trend
import { describe, expect, it } from 'bun:test';
import {
  mergeSetlistWithCloud,
  mergeSongNotesWithCloud,
  parseSetlistFromCloud,
  parseSongNotesFromCloud,
  serializeSetlistForCloud,
  serializeSongNotesForCloud,
} from '../src/cloud/cloudPracticeMerge';
import { computeBookmarkLoopRange } from '../src/progress/bookmarkLoop';
import { PracticeAnalyticsStore, type SongMasteryRecord } from '../src/progress/practiceAnalytics';
import { renderAccuracyTrendBadge, resolveSongAccuracyTrend } from '../src/progress/songAccuracyTrend';
import type { SongScoreRecord } from '../src/types/cloud';

// ===== 1. BOOKMARK-TO-A/B-LOOP 1-TAP DRILL =====
describe('Bookmark-to-A/B-Loop 1-Tap Drill', () => {
  const bookmarks = [
    { id: 'b1', timeSec: 4, label: 'Intro Arpeggio' },
    { id: 'b2', timeSec: 12.5, label: 'Tricky Bar 12' },
    { id: 'b3', timeSec: 38, label: 'Final Cadence' },
  ];

  it('loops from a bookmark to the next bookmark when a following bookmark exists', () => {
    const range = computeBookmarkLoopRange(bookmarks, 'b1', 42);
    expect(range).not.toBeNull();
    expect(range!.label).toBe('Intro Arpeggio');
    expect(range!.startTime).toBe(4);
    expect(range!.endTime).toBe(12.5);
  });

  it('falls back to +8 seconds when bookmark is the last one, clamped to song duration', () => {
    const mid = computeBookmarkLoopRange(bookmarks, 'b2', 42);
    expect(mid!.startTime).toBe(12.5);
    expect(mid!.endTime).toBe(38);

    const last = computeBookmarkLoopRange(bookmarks, 'b3', 42);
    expect(last!.startTime).toBe(38);
    expect(last!.endTime).toBe(42);

    const longSong = computeBookmarkLoopRange([{ id: 'only', timeSec: 10, label: 'Solo' }], 'only', 60);
    expect(longSong!.startTime).toBe(10);
    expect(longSong!.endTime).toBe(18);
  });

  it('returns null for unknown bookmark id', () => {
    expect(computeBookmarkLoopRange(bookmarks, 'missing', 42)).toBeNull();
  });
});

// ===== 2. CLOUD SYNC MERGE FOR SETLISTS, FAVORITES & PER-SONG NOTES =====
describe('Cloud Sync Merge for Setlists, Favorites & Per-Song Notes', () => {
  it('merges local and cloud favorites without duplicates and caps setlist queue at 5', () => {
    const merged = mergeSetlistWithCloud(
      { favorites: ['fur-elise', 'ode-to-joy'], setlist: ['fur-elise', 'minuet-g', 'canon-d'] },
      { favorites: ['ode-to-joy', 'clair-de-lune'], setlist: ['minuet-g', 'clair-de-lune', 'moonlight', 'turkish-march'] }
    );
    expect(merged.favorites).toEqual(['fur-elise', 'ode-to-joy', 'clair-de-lune']);
    expect(merged.setlist).toEqual(['fur-elise', 'minuet-g', 'canon-d', 'clair-de-lune', 'moonlight']);
    expect(merged.setlist.length).toBe(5);

    const serialized = serializeSetlistForCloud(merged);
    expect(serialized.length).toBeLessThanOrEqual(8000);
    expect(parseSetlistFromCloud(serialized)).toEqual(merged);
  });

  it('merges per-song notes using newer timestamp and deduplicates/sorts bookmarks cleanly', () => {
    const local = {
      'fur-elise': {
        note: 'Older local tip',
        bookmarks: [
          { id: 'bm-1', timeSec: 10, label: 'Bridge' },
          { id: 'bm-2', timeSec: 22, label: 'Run' },
        ],
        updatedAt: '2027-01-01T10:00:00.000Z',
      },
      'local-only': {
        note: 'Keep soft LH',
        bookmarks: [],
        updatedAt: '2027-01-01T09:00:00.000Z',
      },
    };
    const cloud = {
      'fur-elise': {
        note: 'Newer cloud tip with fingering 3-2-1',
        bookmarks: [
          { id: 'bm-dup', timeSec: 10.1, label: 'bridge' },
          { id: 'bm-3', timeSec: 5, label: 'Opening' },
        ],
        updatedAt: '2027-01-01T12:00:00.000Z',
      },
      'cloud-only': {
        note: 'Relax wrist',
        bookmarks: [{ id: 'bm-c1', timeSec: 15, label: 'Coda' }],
        updatedAt: '2027-01-01T11:00:00.000Z',
      },
    };

    const merged = mergeSongNotesWithCloud(local, cloud);
    expect(merged['fur-elise'].note).toBe('Newer cloud tip with fingering 3-2-1');
    expect(merged['fur-elise'].bookmarks.map((b) => b.label)).toEqual(['Opening', 'Bridge', 'Run']);
    expect(merged['local-only'].note).toBe('Keep soft LH');
    expect(merged['cloud-only'].bookmarks.length).toBe(1);

    const serialized = serializeSongNotesForCloud(merged);
    expect(serialized.length).toBeLessThanOrEqual(60000);
    expect(parseSongNotesFromCloud(serialized)).toEqual(merged);
  });

  it('safely trims serialized song notes JSON to stay valid under strict size caps', () => {
    const big: Record<string, { note: string; bookmarks: []; updatedAt: string }> = {};
    for (let i = 0; i < 20; i++) {
      big[`song-${i}`] = {
        note: 'A'.repeat(250),
        bookmarks: [],
        updatedAt: new Date(Date.UTC(2027, 0, 1, 0, i, 0)).toISOString(),
      };
    }
    const capped = serializeSongNotesForCloud(big, 1200);
    expect(capped.length).toBeLessThanOrEqual(1200);
    const parsed = parseSongNotesFromCloud(capped);
    expect(parsed).not.toBeNull();
    // Most recent entry (song-19) is preserved
    expect(parsed!['song-19']).toBeDefined();
  });
});

// ===== 3. PER-SONG RECENT ACCURACY TREND IN SONG LIBRARY =====
describe('Per-Song Recent Accuracy Trend in Song Library', () => {
  it('records chronological recentAccuracies in PracticeAnalyticsStore (capped at 6)', () => {
    const store = new PracticeAnalyticsStore();
    const scores = [62, 70, 75, 81, 88, 92, 96];
    for (const acc of scores) {
      store.recordSongCompletion('trend-test-song', 'Trend Song', acc, acc * 10, 'medium');
    }
    const rec = store.getData().songMastery['trend-test-song'];
    expect(rec.recentAccuracies).toEqual([70, 75, 81, 88, 92, 96]);
    expect(rec.bestAccuracy).toBe(96);
  });

  it('resolves improving/declining/single trends from local mastery and cloud score history', () => {
    const masteryMap: Record<string, SongMasteryRecord> = {
      'song-up': {
        songId: 'song-up',
        songTitle: 'Up Song',
        bestAccuracy: 94,
        bestScore: 940,
        bestDifficulty: 'medium',
        stars: 2,
        plays: 3,
        lastPlayedAt: '2027-01-01',
        recentAccuracies: [74, 83, 94],
      },
      'song-single': {
        songId: 'song-single',
        songTitle: 'Single Run',
        bestAccuracy: 88,
        bestScore: 880,
        bestDifficulty: 'medium',
        stars: 2,
        plays: 1,
        lastPlayedAt: '2027-01-01',
        recentAccuracies: [88],
      },
    };

    const cloudScores = new Map<string, SongScoreRecord>([
      [
        'song-down',
        {
          ownerId: 'u1',
          songId: 'song-down',
          songTitle: 'Down Song',
          bestScore: 900,
          bestAccuracy: 90,
          bestStreak: 20,
          playCount: 3,
          lastDifficulty: 'hard',
          lastAccuracy: 78,
          history: [
            { score: 780, accuracy: 78, streak: 10, difficulty: 'hard', playedAt: '2027-01-03' },
            { score: 850, accuracy: 85, streak: 14, difficulty: 'hard', playedAt: '2027-01-02' },
            { score: 900, accuracy: 90, streak: 20, difficulty: 'hard', playedAt: '2027-01-01' },
          ],
          updatedAt: '2027-01-03',
        },
      ],
    ]);

    const up = resolveSongAccuracyTrend('song-up', masteryMap, cloudScores);
    expect(up!.direction).toBe('up');
    expect(up!.delta).toBe(20);
    expect(renderAccuracyTrendBadge(up)).toContain('↗ +20%');
    expect(renderAccuracyTrendBadge(up)).toContain('trend-up');

    const down = resolveSongAccuracyTrend('song-down', masteryMap, cloudScores);
    expect(down!.direction).toBe('down');
    expect(down!.delta).toBe(-12);
    expect(renderAccuracyTrendBadge(down)).toContain('↘ -12%');
    expect(renderAccuracyTrendBadge(down)).toContain('trend-down');

    const single = resolveSongAccuracyTrend('song-single', masteryMap, cloudScores);
    expect(single!.direction).toBe('single');
    expect(renderAccuracyTrendBadge(single)).toContain('1x');
  });
});
