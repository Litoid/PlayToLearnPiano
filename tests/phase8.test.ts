// made by alienGraphs | Phase 8 unit tests for Backing-Hand accompaniment, Custom Practice Setlists/Favorites, and Live Warmup & Mastery Summary
import { describe, expect, it } from 'bun:test';
import {
  BackingHandPlayer,
  extractBackingHandNotes,
  getOppositeHand,
  type BackingSynthTarget,
} from '../src/audio/backingHandPlayer';
import { SongCatalog } from '../src/data/songCatalog';
import { filterSongsByMastery } from '../src/progress/libraryFilter';
import { buildWarmupMasterySummary, computeRecommendedNextStep } from '../src/progress/nextStepRecommender';
import {
  buildBackupJson,
  parseAndValidateBackupJson,
  PracticeAnalyticsStore,
  type SongMasteryRecord,
} from '../src/progress/practiceAnalytics';
import { PracticeProgressStore } from '../src/progress/practiceProgress';
import {
  PracticeSetlistStore,
  sanitizeSetlistData,
  SETLIST_MAX_SONGS,
  SETLIST_MIN_SONGS,
} from '../src/progress/practiceSetlist';
import { computeWarmupStreak, WarmupStatsStore } from '../src/progress/warmupStats';
import type { SongNote } from '../types/piano';

// ===== HELPERS =====
function makeSynthRecorder(): { synth: BackingSynthTarget; ons: Array<{ midi: number; vel?: number }>; offs: number[] } {
  const ons: Array<{ midi: number; vel?: number }> = [];
  const offs: number[] = [];
  return {
    ons,
    offs,
    synth: {
      noteOn: (midi, vel) => ons.push({ midi, vel }),
      noteOff: (midi) => offs.push(midi),
    },
  };
}

const SAMPLE_TWO_HAND_NOTES: SongNote[] = [
  { id: 'r1', midi: 64, startTime: 0.5, duration: 0.5, hand: 'R', finger: 3 },
  { id: 'l1', midi: 48, startTime: 0.5, duration: 0.5, hand: 'L', finger: 5 },
  { id: 'l2', midi: 55, startTime: 1.0, duration: 0.4, hand: 'L', finger: 1 },
  { id: 'r2', midi: 67, startTime: 1.5, duration: 0.5, hand: 'R', finger: 5 },
  { id: 'l3', midi: 52, startTime: 1.5, duration: 0.5, hand: 'L', finger: 3 },
];

// ===== 1. BACKING-HAND AUTO-ACCOMPANIMENT =====
describe('Backing-Hand Auto-Accompaniment (L/R Solo Practice)', () => {
  it('extracts opposite-hand notes cleanly for R solo, L solo, and Easy fallback', () => {
    expect(getOppositeHand('both')).toBeNull();
    expect(getOppositeHand('R')).toBe('L');
    expect(getOppositeHand('L')).toBe('R');

    const leftForRightSolo = extractBackingHandNotes(SAMPLE_TWO_HAND_NOTES, 'hard', 'R');
    expect(leftForRightSolo.map((n) => n.id)).toEqual(['l1', 'l2', 'l3']);

    const rightForLeftSolo = extractBackingHandNotes(SAMPLE_TWO_HAND_NOTES, 'hard', 'L');
    expect(rightForLeftSolo.map((n) => n.id)).toEqual(['r1', 'r2']);

    // Easy mode collapses playable notes to RH-only, so R solo still extracts Medium LH bass accompaniment
    const easyFallback = extractBackingHandNotes(SAMPLE_TWO_HAND_NOTES, 'easy', 'R');
    expect(easyFallback.length).toBeGreaterThan(0);
    expect(easyFallback.every((n) => n.hand === 'L')).toBe(true);

    expect(extractBackingHandNotes(SAMPLE_TWO_HAND_NOTES, 'hard', 'both')).toEqual([]);
  });

  it('syncs backing playback with Wait Mode freeze, Flow Mode progression, seek, and pause', () => {
    const player = new BackingHandPlayer(true);
    const { synth, ons, offs } = makeSynthRecorder();
    player.loadNotes(extractBackingHandNotes(SAMPLE_TWO_HAND_NOTES, 'hard', 'R'), synth);

    // Wait Mode frozen right at t=0.50: simultaneous downbeat l1 waits until player strikes chord
    const frozenStep = player.tick(0.5, 1.0, true, true, synth);
    expect(frozenStep.triggered.length).toBe(0);
    expect(ons.length).toBe(0);

    // Player strikes right hand -> isFrozenWaiting flips to false -> l1 fires in sync!
    const releaseStep = player.tick(0.5, 1.0, true, false, synth);
    expect(releaseStep.triggered.map((n) => n.midi)).toEqual([48]);
    expect(ons[0].midi).toBe(48);

    // Playhead advances past l1 end (0.5 + 0.5*0.94 = 0.97) and hits l2 (1.0)
    const midStep = player.tick(1.01, 1.0, true, false, synth);
    expect(midStep.releasedMidis).toContain(48);
    expect(midStep.triggered.map((n) => n.midi)).toEqual([55]);
    expect(offs).toContain(48);

    // Backward jump (A-B loop or timeline seek) re-arms future notes without firing past notes
    player.tick(0.4, 1.0, true, false, synth);
    const replayStep = player.tick(0.51, 1.0, true, false, synth);
    expect(replayStep.triggered.map((n) => n.midi)).toEqual([48]);

    // Pause releases active ringing backing notes cleanly
    const prevOffCount = offs.length;
    player.onPause(synth);
    expect(offs.length).toBeGreaterThan(prevOffCount);

    // Toggling off stops playback immediately
    expect(player.toggle(synth)).toBe(false);
    const mutedStep = player.tick(1.55, 1.0, true, false, synth);
    expect(mutedStep.triggered.length).toBe(0);
  });
});

// ===== 2. CUSTOM PRACTICE SETLISTS & FAVORITES =====
describe('Custom Practice Setlists & Song Favorites', () => {
  it('toggles song favorites and filters Song Library by ★ Favorites', () => {
    const catalog = new SongCatalog();
    const all = catalog.getAll();
    const store = new PracticeSetlistStore();
    store.replaceFromBackup({ favorites: [], setlist: [] });

    expect(store.toggleFavorite(all[0].id)).toBe(true);
    expect(store.toggleFavorite(all[2].id)).toBe(true);
    expect(store.isFavorite(all[0].id)).toBe(true);

    const favFiltered = filterSongsByMastery(all, 'favorites', {}, new Map(), store.getFavoriteSet());
    expect(favFiltered.map((s) => s.id)).toEqual([all[0].id, all[2].id]);

    expect(store.toggleFavorite(all[0].id)).toBe(false);
    expect(store.getData().favorites).toEqual([all[2].id]);
  });

  it('queues 3-5 songs, enforces max-5 cap, supports reordering, auto-fill, and active run progression', () => {
    const catalog = new SongCatalog();
    const songs = catalog.getAll();
    const store = new PracticeSetlistStore();
    store.replaceFromBackup({ favorites: [songs[3].id], setlist: [] });

    // Auto-fill brings setlist to 3 songs prioritizing favorites first
    const filled = store.autoFillSetlist(songs, SETLIST_MIN_SONGS);
    expect(filled.length).toBe(3);
    expect(filled[0]).toBe(songs[3].id);

    // Add 2 more up to max 5; 6th song is rejected as 'full'
    expect(store.addToSetlist(songs[4].id).ok).toBe(true);
    expect(store.addToSetlist(songs[5].id).ok).toBe(true);
    expect(store.getData().setlist.length).toBe(SETLIST_MAX_SONGS);
    expect(store.addToSetlist(songs[6].id)).toEqual({ ok: false, reason: 'full' });

    // Reorder second song up to position 0
    const secondId = store.getData().setlist[1];
    store.moveSetlistSong(secondId, -1);
    expect(store.getData().setlist[0]).toBe(secondId);

    // Active run tracks current song -> next song -> final song -> completion
    const first = store.startRun();
    expect(first).toBe(secondId);
    const status1 = store.getRunStatus(first!);
    expect(status1?.currentIndex).toBe(0);
    expect(status1?.total).toBe(5);
    expect(status1?.isLast).toBe(false);
    expect(status1?.nextSongId).toBe(store.getData().setlist[1]);

    // Walk through remaining songs until setlist finishes
    let cursor = first;
    let steps = 0;
    while (cursor) {
      steps++;
      cursor = store.advanceRun();
    }
    expect(steps).toBe(5);
    expect(store.getActiveRun()).toBeNull();
  });

  it('round-trips favorites, practice setlist, and warmup stats in JSON backup export/restore', () => {
    const progressA = new PracticeProgressStore();
    const analyticsA = new PracticeAnalyticsStore();
    analyticsA.recordSongCompletion('fur-elise', 'Fur Elise', 93, 3500, 'hard');

    const setlistA = new PracticeSetlistStore();
    setlistA.replaceFromBackup({
      favorites: ['fur-elise', 'ode-to-joy'],
      setlist: ['ode-to-joy', 'fur-elise', 'minuet-in-g'],
    });
    const warmupA = new WarmupStatsStore('2027-01-01');
    warmupA.replaceFromBackup(
      {
        totalXp: 150,
        todayXp: 50,
        todayDate: '2027-01-01',
        completedDates: ['2026-12-30', '2026-12-31', '2027-01-01'],
        totalCompletions: 3,
        lastCompletedDate: '2027-01-01',
      },
      '2027-01-01'
    );

    const json = buildBackupJson(progressA.getData(), analyticsA.getData(), {
      setlist: setlistA.getData(),
      warmup: warmupA.getData(),
    });
    const parsed = parseAndValidateBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.extras.setlist?.favorites).toEqual(['fur-elise', 'ode-to-joy']);
    expect(parsed.extras.setlist?.setlist).toEqual(['ode-to-joy', 'fur-elise', 'minuet-in-g']);
    expect(parsed.extras.warmup?.totalXp).toBe(150);

    // Sanitizer clamps oversized setlists to max 5
    const clamped = sanitizeSetlistData({ favorites: ['a'], setlist: ['1', '2', '3', '4', '5', '6', '7'] });
    expect(clamped.setlist.length).toBe(5);
  });
});

// ===== 3. LIVE WARMUP & MASTERY SUMMARY CARD =====
describe('Live Warmup XP, Warmup Streak & Recommended Next Step', () => {
  it('computes consecutive warmup streaks, today XP, and doneToday status', () => {
    const store = new WarmupStatsStore('2027-01-01');
    store.replaceFromBackup(
      {
        totalXp: 100,
        todayXp: 0,
        todayDate: '2026-12-31',
        completedDates: ['2026-12-30', '2026-12-31'],
        totalCompletions: 2,
        lastCompletedDate: '2026-12-31',
      },
      '2027-01-01'
    );

    const before = store.getSummary('2027-01-01');
    expect(before.doneToday).toBe(false);
    expect(before.currentStreak).toBe(2);
    expect(before.todayXp).toBe(0);

    const after = store.recordCompletion(50, '2027-01-01');
    expect(after.doneToday).toBe(true);
    expect(after.currentStreak).toBe(3);
    expect(after.longestStreak).toBe(3);
    expect(after.totalXp).toBe(150);
    expect(after.todayXp).toBe(50);

    const broken = computeWarmupStreak(store.getData(), '2027-01-04');
    expect(broken.currentStreak).toBe(0);
    expect(broken.longestStreak).toBe(3);
  });

  it('recommends Daily Warmup -> Weakest Song -> Unplayed Classic in priority order', () => {
    const catalog = new SongCatalog();
    const songs = catalog.getAll();
    const classicalSong = songs.find((s) => s.category === 'Classical')!;
    const weakSong = songs.find((s) => s.id !== classicalSong.id)!;

    // Case A: Warmup not done today -> Daily Warmup
    const recWarmup = computeRecommendedNextStep({
      warmup: { totalXp: 50, todayXp: 0, currentStreak: 2, longestStreak: 2, doneToday: false, totalCompletions: 1 },
      songs,
      masteryMap: {},
      cloudScores: new Map(),
    });
    expect(recWarmup.kind).toBe('warmup');
    expect(recWarmup.badge).toBe('Daily Warmup');

    // Case B: Warmup done today + played song under 3 stars -> Weakest Song
    const weakMastery: Record<string, SongMasteryRecord> = {
      [weakSong.id]: {
        songId: weakSong.id,
        songTitle: weakSong.title,
        bestAccuracy: 74,
        bestScore: 1800,
        bestDifficulty: 'medium',
        stars: 1,
        plays: 2,
        lastPlayedAt: '2027-01-01',
      },
    };
    const recWeak = computeRecommendedNextStep({
      warmup: { totalXp: 100, todayXp: 50, currentStreak: 3, longestStreak: 3, doneToday: true, totalCompletions: 2 },
      songs,
      masteryMap: weakMastery,
      cloudScores: new Map(),
    });
    expect(recWeak.kind).toBe('weakest_song');
    expect(recWeak.songId).toBe(weakSong.id);

    // Case C: Warmup done today + all played songs are 3-star mastered -> Unplayed Classic
    const masteredMap: Record<string, SongMasteryRecord> = {
      [weakSong.id]: {
        songId: weakSong.id,
        songTitle: weakSong.title,
        bestAccuracy: 98,
        bestScore: 4400,
        bestDifficulty: 'hard',
        stars: 3,
        plays: 4,
        lastPlayedAt: '2027-01-01',
      },
    };
    const summary = buildWarmupMasterySummary({
      warmup: { totalXp: 150, todayXp: 50, currentStreak: 3, longestStreak: 3, doneToday: true, totalCompletions: 3 },
      songs,
      masteryMap: masteredMap,
      cloudScores: new Map(),
    });
    expect(summary.masteredSongs).toBe(1);
    expect(summary.totalStars).toBe(3);
    expect(summary.recommendation.kind).toBe('unplayed_classic');
    expect(summary.recommendation.badge).toBe('Unplayed Classic');
    expect(summary.recommendation.songId).toBe(classicalSong.id);
  });
});
