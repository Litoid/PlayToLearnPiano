// made by alienGraphs | Phase 10 unit tests for Setlist/Recordings Quick-Import, Tempo-Ramp Mini-Pill, and Per-Song Practice Notes & Bookmarks
import { describe, expect, test } from 'bun:test';
import { TempoRampTrainer } from '../src/coach/tempoRampTrainer';
import { SongCatalog } from '../src/data/songCatalog';
import { buildBackupJson, parseAndValidateBackupJson } from '../src/progress/practiceAnalytics';
import { PracticeProgressStore } from '../src/progress/practiceProgress';
import { PracticeSetlistStore } from '../src/progress/practiceSetlist';
import { buildSetlistAndRecordingsExport } from '../src/progress/practiceShare';
import {
  mergeSetlistAndFavorites,
  parseAndValidateSetlistRecordingsBundle,
} from '../src/progress/setlistImport';
import {
  formatBookmarkTime,
  MAX_BOOKMARKS_PER_SONG,
  sanitizeSongNotesMap,
  SongNotesStore,
} from '../src/progress/songNotesStore';
import { formatRampMiniPillLabel } from '../src/ui/phase10Coordinator';
import type { SongTrack } from '../src/types/piano';

// ===== FIXTURES =====
const SAMPLE_CUSTOM_TRACK: SongTrack = {
  id: 'custom-waltz-1',
  title: 'Evening Waltz Sketch',
  composer: 'Litoid',
  category: 'My Recordings',
  bpm: 108,
  keySignature: 'G Major',
  sections: [{ label: 'Intro', startTime: 0 }, { label: 'Bridge', startTime: 6.5 }],
  notes: [
    { id: 'n1', midi: 67, startTime: 0, duration: 0.5, hand: 'R', finger: 1 },
    { id: 'n2', midi: 71, startTime: 0.5, duration: 0.5, hand: 'R', finger: 3 },
    { id: 'n3', midi: 55, startTime: 0, duration: 1.0, hand: 'L', finger: 5 },
  ],
  isCustom: true,
};

// ===== 1. SETLIST & RECORDINGS JSON QUICK-IMPORT =====
describe('Setlist & Custom Recordings JSON Quick-Import', () => {
  test('round-trips exported pianator-setlist-recordings bundle and merges cleanly into catalog & setlist store', () => {
    const exportedJson = buildSetlistAndRecordingsExport(
      { favorites: ['fur-elise', 'custom-waltz-1'], setlist: ['custom-waltz-1', 'fur-elise', 'ode-to-joy'] },
      [SAMPLE_CUSTOM_TRACK]
    );

    const parsed = parseAndValidateSetlistRecordingsBundle(exportedJson);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.bundle.kind).toBe('pianator-setlist-recordings');
    expect(parsed.bundle.customRecordings).toHaveLength(1);
    expect(parsed.bundle.customRecordings[0].isCustom).toBe(true);
    expect(parsed.bundle.customRecordings[0].notes).toHaveLength(3);

    const catalog = new SongCatalog();
    for (const track of parsed.bundle.customRecordings) {
      catalog.saveCustomTrack(track);
    }
    expect(catalog.getById('custom-waltz-1')?.title).toBe('Evening Waltz Sketch');

    const store = new PracticeSetlistStore();
    store.replaceFromBackup({ favorites: ['twinkle-star'], setlist: ['twinkle-star'] });
    const stats = store.mergeFromImport({
      favorites: parsed.bundle.favorites,
      setlist: parsed.bundle.setlist,
    });
    expect(stats.addedFavorites).toBe(2);
    expect(stats.setlistCount).toBe(4);
    expect(store.getData().favorites).toEqual(['twinkle-star', 'fur-elise', 'custom-waltz-1']);
    expect(store.getData().setlist).toEqual(['custom-waltz-1', 'fur-elise', 'ode-to-joy', 'twinkle-star']);
  });

  test('rejects invalid JSON or wrong bundle kind and caps merged setlist at 5 songs', () => {
    expect(parseAndValidateSetlistRecordingsBundle('{bad json').ok).toBe(false);
    expect(parseAndValidateSetlistRecordingsBundle(JSON.stringify({ kind: 'wrong-kind', schemaVersion: 1 })).ok).toBe(false);

    const merged = mergeSetlistAndFavorites(
      { favorites: ['a', 'b'], setlist: ['s1', 's2', 's3'] },
      { favorites: ['b', 'c'], setlist: ['s4', 's5', 's6', 's7'] }
    );
    expect(merged.addedFavorites).toBe(1);
    expect(merged.merged.favorites).toEqual(['a', 'b', 'c']);
    expect(merged.merged.setlist).toHaveLength(5);
    expect(merged.merged.setlist).toEqual(['s4', 's5', 's6', 's7', 's1']);
  });
});

// ===== 2. COMPACT STAGE TEMPO-RAMP MINI-PILL =====
describe('Compact Stage Tempo-Ramp Mini-Pill', () => {
  test('formats Ramp step percentage and step index accurately across progression and reset', () => {
    const ramp = new TempoRampTrainer();
    ramp.setEnabled(true, 'fur-elise');
    expect(formatRampMiniPillLabel(ramp.getSnapshot())).toBe('Ramp 60% (1/4)');

    ramp.recordRun(94);
    expect(formatRampMiniPillLabel(ramp.getSnapshot())).toBe('Ramp 75% (2/4)');

    ramp.recordRun(92);
    expect(formatRampMiniPillLabel(ramp.getSnapshot())).toBe('Ramp 90% (3/4)');

    ramp.recordRun(96);
    expect(formatRampMiniPillLabel(ramp.getSnapshot())).toBe('Ramp 100% (4/4)');

    ramp.resetProgress('fur-elise');
    expect(formatRampMiniPillLabel(ramp.getSnapshot())).toBe('Ramp 60% (1/4)');
  });
});

// ===== 3. PER-SONG PRACTICE NOTES & MEASURE BOOKMARKS =====
describe('Per-Song Practice Notes & Measure Bookmarks', () => {
  test('stores per-song tips and sorted measure bookmarks, enforces cap, and removes cleanly', () => {
    const store = new SongNotesStore();
    store.replaceFromBackup({});

    store.setNote('fur-elise', '  Keep LH wrist loose on arpeggios  ');
    expect(store.getForSong('fur-elise').note).toBe('Keep LH wrist loose on arpeggios');

    const b1 = store.addBookmark('fur-elise', 24.5, 'Bridge jump');
    const b2 = store.addBookmark('fur-elise', 8.2, '');
    expect(b1.ok).toBe(true);
    expect(b2.ok).toBe(true);
    if (!b1.ok || !b2.ok) return;

    const entry = store.getForSong('fur-elise');
    expect(entry.bookmarks).toHaveLength(2);
    expect(entry.bookmarks[0].timeSec).toBe(8.2);
    expect(entry.bookmarks[0].label).toBe('Spot 0:08');
    expect(entry.bookmarks[1].timeSec).toBe(24.5);
    expect(entry.bookmarks[1].label).toBe('Bridge jump');

    store.removeBookmark('fur-elise', b1.bookmark.id);
    expect(store.getForSong('fur-elise').bookmarks).toHaveLength(1);

    for (let i = 0; i < MAX_BOOKMARKS_PER_SONG; i++) {
      store.addBookmark('fur-elise', i + 1, `Bar ${i + 1}`);
    }
    const overflow = store.addBookmark('fur-elise', 99, 'Too many');
    expect(overflow.ok).toBe(false);
    expect(formatBookmarkTime(125)).toBe('2:05');
  });

  test('round-trips per-song practice notes & bookmarks in full JSON backup export/restore', () => {
    const progress = new PracticeProgressStore();
    const notesMap = sanitizeSongNotesMap({
      'moonlight-sonata': {
        note: 'Bring out top pinky melody gently',
        bookmarks: [
          { id: 'bm-a', timeSec: 15.5, label: 'Measure 12' },
          { id: 'bm-b', timeSec: 42, label: 'Modulation' },
        ],
        updatedAt: '2027-01-02T00:00:00.000Z',
      },
    });

    const json = buildBackupJson(
      progress.getData(),
      { songMastery: {}, noteStats: {}, sightSpeedSamples: [] },
      { songNotes: notesMap }
    );

    const restored = parseAndValidateBackupJson(json);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.extras.songNotes?.['moonlight-sonata']?.note).toBe('Bring out top pinky melody gently');
    expect(restored.extras.songNotes?.['moonlight-sonata']?.bookmarks).toHaveLength(2);
    expect(restored.extras.songNotes?.['moonlight-sonata']?.bookmarks[0].label).toBe('Measure 12');
  });
});
