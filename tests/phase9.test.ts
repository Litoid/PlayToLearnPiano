// made by alienGraphs | Phase 9 unit tests for Progressive Tempo Trainer, Backing-Hand Visual State, and Practice Share/Export
import { describe, expect, test } from 'bun:test';
import { BackingHandPlayer } from '../src/audio/backingHandPlayer';
import { TEMPO_RAMP_STEPS, TempoRampTrainer } from '../src/coach/tempoRampTrainer';
import { buildPracticeSummaryText, buildSetlistAndRecordingsExport } from '../src/progress/practiceShare';
import { renderTempoRampPopoverBlock } from '../src/ui/tempoRampPopoverBlock';
import type { SongNote, SongTrack } from '../src/types/piano';

// ===== HELPERS =====
function makeNote(id: string, midi: number, startTime: number, duration = 0.5, hand: 'L' | 'R' = 'L'): SongNote {
  return { id, midi, startTime, duration, hand, finger: 3 };
}

function makeTrack(id: string, title: string, isCustom: boolean): SongTrack {
  return {
    id,
    title,
    composer: isCustom ? 'You' : 'Traditional',
    category: isCustom ? 'Custom' : 'Folk',
    bpm: 100,
    keySignature: 'C Major',
    difficulty: 'easy',
    isCustom,
    notes: [makeNote(`${id}-1`, 60, 0, 0.5, 'R')],
    sections: [],
  };
}

// ===== 1. FULL-SONG PROGRESSIVE TEMPO TRAINER =====
describe('Full-Song Progressive Tempo Trainer (60% -> 75% -> 90% -> 100%)', () => {
  test('steps up speed after each clean run (>=90%) and celebrates conquering 100%', () => {
    const ramp = new TempoRampTrainer();
    expect(ramp.isEnabled()).toBe(false);

    const started = ramp.toggle('song-a');
    expect(started.enabled).toBe(true);
    expect(started.currentSpeed).toBe(TEMPO_RAMP_STEPS[0]);
    expect(started.stepIndex).toBe(0);

    // Below 90% holds at 60%
    const missRun = ramp.recordRun(84);
    expect(missRun.active).toBe(true);
    expect(missRun.passed).toBe(false);
    expect(missRun.steppedUp).toBe(false);
    expect(missRun.nextSpeed).toBe(0.6);

    // Clean run 1: 60% -> 75%
    const r1 = ramp.recordRun(92);
    expect(r1.steppedUp).toBe(true);
    expect(r1.previousSpeed).toBe(0.6);
    expect(r1.nextSpeed).toBe(0.75);

    // Clean run 2: 75% -> 90%
    const r2 = ramp.recordRun(95);
    expect(r2.steppedUp).toBe(true);
    expect(r2.nextSpeed).toBe(0.9);

    // Clean run 3: 90% -> 100%
    const r3 = ramp.recordRun(90);
    expect(r3.steppedUp).toBe(true);
    expect(r3.nextSpeed).toBe(1.0);

    // Clean run 4 at 100%: conquered!
    const r4 = ramp.recordRun(98);
    expect(r4.passed).toBe(true);
    expect(r4.steppedUp).toBe(false);
    expect(r4.conquered).toBe(true);
    expect(ramp.getSnapshot().conquered).toBe(true);
  });

  test('resets to 60% when switching songs and renders popover pills cleanly', () => {
    const ramp = new TempoRampTrainer();
    ramp.setEnabled(true, 'song-a');
    ramp.recordRun(96);
    expect(ramp.getCurrentSpeed()).toBe(0.75);

    const resetSpeed = ramp.onSongChanged('song-b');
    expect(resetSpeed).toBe(0.6);
    expect(ramp.getCurrentSpeed()).toBe(0.6);

    const html = renderTempoRampPopoverBlock(ramp.getSnapshot());
    expect(html).toContain('Tempo Ramp Trainer');
    expect(html).toContain('60%');
    expect(html).toContain('100%');
    expect(html).toContain('ramp-step-pill active');
  });
});

// ===== 2. BACKING-HAND VISUAL KEY & GHOST-BAR STATE =====
describe('Backing-Hand Visual Key & Ghost-Bar Cues', () => {
  test('exposes active backing MIDI keys while sounding and clears them on release/pause/disable', () => {
    const player = new BackingHandPlayer(true);
    const notes = [makeNote('b1', 48, 0.5, 0.6, 'L'), makeNote('b2', 55, 1.5, 0.5, 'L')];
    player.loadNotes(notes);

    // Before first note triggers
    player.tick(0.1, 1.0, true, false);
    expect(player.getActiveMidis().size).toBe(0);
    expect(player.getVisualState().notes.length).toBe(2);

    // First note triggers at 0.5s
    player.tick(0.51, 1.0, true, false);
    expect(player.getActiveMidis().has(48)).toBe(true);
    expect(player.getVisualState().activeMidis.has(48)).toBe(true);

    // After duration elapses (~1.064s), key releases
    player.tick(1.15, 1.0, true, false);
    expect(player.getActiveMidis().size).toBe(0);

    // Second note triggers then pauses
    player.tick(1.51, 1.0, true, false);
    expect(player.getActiveMidis().has(55)).toBe(true);
    player.onPause();
    expect(player.getActiveMidis().size).toBe(0);

    // Disabling clears visual ghost notes and active midis
    player.setEnabled(false);
    const vis = player.getVisualState();
    expect(vis.activeMidis.size).toBe(0);
    expect(vis.notes.length).toBe(0);
  });
});

// ===== 3. SHAREABLE PRACTICE CARD & SETLIST QUICK-EXPORT =====
describe('Shareable Practice Summary Card & Setlist Quick-Export', () => {
  test('formats emoji-rich practice summary card with streaks, warmup XP, mastery, and setlist', () => {
    const card = buildPracticeSummaryText({
      streak: {
        currentStreak: 5,
        longestStreak: 9,
        todayMinutes: 14,
        dailyGoalMinutes: 15,
        goalMetToday: false,
        totalPracticeMinutes: 120,
      },
      warmup: {
        totalXp: 250,
        todayXp: 50,
        currentStreak: 4,
        longestStreak: 4,
        doneToday: true,
        totalCompletions: 5,
      },
      analytics: {
        songMastery: {
          'fur-elise': {
            songId: 'fur-elise',
            songTitle: 'Für Elise',
            bestAccuracy: 96,
            bestScore: 2800,
            bestDifficulty: 'hard',
            stars: 3,
            plays: 4,
            lastPlayedAt: Date.now(),
          },
          'twinkle': {
            songId: 'twinkle',
            songTitle: 'Twinkle',
            bestAccuracy: 92,
            bestScore: 1400,
            bestDifficulty: 'medium',
            stars: 2,
            plays: 2,
            lastPlayedAt: Date.now(),
          },
        },
        noteStats: {},
        sightSpeedSamples: [],
      },
      setlist: { favorites: ['fur-elise', 'twinkle'], setlist: ['fur-elise', 'twinkle', 'ode-to-joy'] },
      totalCatalogSongs: 44,
      currentSongTitle: 'Für Elise',
      currentSpeed: 1.0,
      tempoRampConquered: true,
      highlightNote: 'Completed 3/3 Setlist (96% final acc)',
    });

    expect(card).toContain('🎹 Pianator: Play To Learn — Practice Card');
    expect(card).toContain('🏆 Completed 3/3 Setlist (96% final acc)');
    expect(card).toContain('🔥 Streak: 5d (Best 9d)');
    expect(card).toContain('⚡ Warmup: 250 XP (4d)');
    expect(card).toContain('⭐ Mastery: 5★ across 2 songs (1/44 3★)');
    expect(card).toContain('🎯 Avg Best Acc: 94%');
    expect(card).toContain('🏆 Ramp 100%');
    expect(card).toContain('📋 Setlist: 3 queued • ★ 2 favorites');
  });

  test('exports custom recordings and setlists cleanly as schema v1 JSON', () => {
    const songs = [
      makeTrack('builtin-1', 'Twinkle', false),
      makeTrack('custom-1', 'My Improv', true),
      makeTrack('custom-2', 'Evening Etude', true),
    ];
    const json = buildSetlistAndRecordingsExport(
      { favorites: ['builtin-1', 'custom-1'], setlist: ['custom-1', 'builtin-1', 'custom-2'] },
      songs
    );
    const parsed = JSON.parse(json) as {
      schemaVersion: number;
      kind: string;
      favorites: string[];
      setlist: string[];
      customRecordings: SongTrack[];
    };

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.kind).toBe('pianator-setlist-recordings');
    expect(parsed.favorites).toEqual(['builtin-1', 'custom-1']);
    expect(parsed.setlist).toEqual(['custom-1', 'builtin-1', 'custom-2']);
    expect(parsed.customRecordings.map((t) => t.id)).toEqual(['custom-1', 'custom-2']);
  });
});
