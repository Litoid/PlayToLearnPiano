// made by alienGraphs | Phase 7 unit tests for Medium melody fix, library mastery filters, daily warmup, chord HUD, and polyphonic DSP
import { describe, expect, it } from 'bun:test';
import { detectPolyphonicMidis } from '../src/audio/pitchMath';
import { PUBLIC_DOMAIN_SONGS } from '../src/data/songCatalog';
import { detectLiveChord, parseKeySignature } from '../src/engine/chordDetector';
import { adaptSongNotes } from '../src/engine/difficultyAdapter';
import { midiToFreq } from '../src/engine/musicTheory';
import {
  filterSongsByMastery,
  pickWeakestSong,
  resolveSongMastery,
} from '../src/progress/libraryFilter';
import type { SongMasteryRecord } from '../src/progress/practiceAnalytics';
import { DailyWarmupEngine, WARMUP_MINUTES_REWARD, WARMUP_XP_REWARD } from '../src/trainer/dailyWarmupEngine';

// ===== MEDIUM DIFFICULTY & TRACK LENGTHS =====
describe('Medium difficulty melody preservation & extended song lengths', () => {
  it('preserves 100% of right-hand melody notes on Medium without dropping melody for bass', () => {
    const twinkle = PUBLIC_DOMAIN_SONGS.find((s) => s.id === 'twinkle-star')!;
    const rawRightTimes = new Set(
      twinkle.notes.filter((n) => n.hand === 'R').map((n) => `${n.startTime.toFixed(3)}:${n.midi}`)
    );
    const medium = adaptSongNotes(twinkle.notes, 'medium', 'both');
    const medRightTimes = new Set(
      medium.filter((n) => n.hand === 'R').map((n) => `${n.startTime.toFixed(3)}:${n.midi}`)
    );

    for (const key of rawRightTimes) {
      expect(medRightTimes.has(key)).toBe(true);
    }
    expect(medium.some((n) => n.hand === 'L')).toBe(true);
    expect(medium.length).toBeLessThan(twinkle.notes.length);
  });

  it('extends short catalog pieces to generous multi-section practice lengths', () => {
    const twinkle = PUBLIC_DOMAIN_SONGS.find((s) => s.id === 'twinkle-star')!;
    expect(twinkle.sections.length).toBeGreaterThanOrEqual(3);
    for (const song of PUBLIC_DOMAIN_SONGS) {
      const endSec = Math.max(...song.notes.map((n) => n.startTime + n.duration));
      expect(endSec).toBeGreaterThanOrEqual(18);
    }
  });
});

// ===== SONG LIBRARY MASTERY BADGES & SMART FILTERING =====
describe('Song Library mastery filters & weakest-song picker', () => {
  const sampleSongs = PUBLIC_DOMAIN_SONGS.slice(0, 4);
  const masteryMap: Record<string, SongMasteryRecord> = {
    [sampleSongs[0].id]: {
      songId: sampleSongs[0].id,
      songTitle: sampleSongs[0].title,
      bestAccuracy: 98,
      bestScore: 5200,
      bestDifficulty: 'hard',
      stars: 3,
      plays: 4,
      lastPlayedAt: '2026-12-29T10:00:00Z',
    },
    [sampleSongs[1].id]: {
      songId: sampleSongs[1].id,
      songTitle: sampleSongs[1].title,
      bestAccuracy: 72,
      bestScore: 2100,
      bestDifficulty: 'medium',
      stars: 1,
      plays: 2,
      lastPlayedAt: '2026-12-29T10:00:00Z',
    },
    [sampleSongs[2].id]: {
      songId: sampleSongs[2].id,
      songTitle: sampleSongs[2].title,
      bestAccuracy: 84,
      bestScore: 3100,
      bestDifficulty: 'medium',
      stars: 2,
      plays: 3,
      lastPlayedAt: '2026-12-29T10:00:00Z',
    },
  };

  it('filters songs cleanly by All, Unplayed, In Progress, and 3-Star Mastered', () => {
    const emptyCloud = new Map();
    expect(filterSongsByMastery(sampleSongs, 'all', masteryMap, emptyCloud).length).toBe(4);
    expect(filterSongsByMastery(sampleSongs, 'mastered', masteryMap, emptyCloud).map((s) => s.id)).toEqual([
      sampleSongs[0].id,
    ]);
    expect(filterSongsByMastery(sampleSongs, 'in_progress', masteryMap, emptyCloud).map((s) => s.id)).toEqual([
      sampleSongs[1].id,
      sampleSongs[2].id,
    ]);
    expect(filterSongsByMastery(sampleSongs, 'unplayed', masteryMap, emptyCloud).map((s) => s.id)).toEqual([
      sampleSongs[3].id,
    ]);
  });

  it('picks the lowest-accuracy played song as the weakest song to practice', () => {
    const emptyCloud = new Map();
    const weakest = pickWeakestSong(sampleSongs, masteryMap, emptyCloud);
    expect(weakest?.id).toBe(sampleSongs[1].id);
    const resolved = resolveSongMastery(sampleSongs[0].id, masteryMap, emptyCloud);
    expect(resolved.stars).toBe(3);
    expect(resolved.bestAccuracy).toBe(98);
  });
});

// ===== GUIDED 3-MINUTE DAILY WARMUP ENGINE =====
describe('DailyWarmupEngine guided 3-step sequence', () => {
  it('auto-advances through 5-finger scale -> weak-note flash -> I-V-vi-IV cadence and awards XP/streak', () => {
    const engine = new DailyWarmupEngine();
    const start = engine.start([{ midi: 66, noteName: 'F#4', misses: 5, hits: 2, missRate: 71 }]);
    expect(start.active).toBe(true);
    expect(start.stepId).toBe('scale');

    // Step 1: 5-finger scale C4-D4-E4-F4-G4-F4-E4-D4-C4
    const scaleNotes = [60, 62, 64, 65, 67, 65, 64, 62, 60];
    let lastRes = engine.evaluateInput(new Set(), []);
    for (const m of scaleNotes) {
      lastRes = engine.evaluateInput(new Set([m]), [m]);
    }
    expect(lastRes.stepAdvanced).toBe(true);
    expect(lastRes.snapshot.stepId).toBe('weak_sight');
    expect(lastRes.snapshot.targetLabels[0]).toBe('F#4');

    // Step 2: 4 weak-note flash targets (F#4 + 3 defaults: C4, E4, G4)
    for (const m of [66, 60, 64, 67]) {
      lastRes = engine.evaluateInput(new Set([m]), [m]);
    }
    expect(lastRes.stepAdvanced).toBe(true);
    expect(lastRes.snapshot.stepId).toBe('cadence');

    // Step 3: I (C) -> V (G) -> vi (Am) -> IV (F)
    const chords = [
      [60, 64, 67],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
    ];
    for (const ch of chords) {
      lastRes = engine.evaluateInput(new Set(ch), ch);
    }
    expect(lastRes.completed).toBe(true);
    expect(lastRes.snapshot.xpReward).toBe(WARMUP_XP_REWARD);
    expect(lastRes.snapshot.minutesReward).toBe(WARMUP_MINUTES_REWARD);
  });
});

// ===== LIVE CHORD-NAME & SCALE-DEGREE HUD DETECTOR =====
describe('Live chord-name & scale-degree detector', () => {
  it('identifies C Major, G7, inversions, and Roman numeral scale degrees', () => {
    expect(parseKeySignature('A Minor')).toEqual({ tonicPc: 9, isMinor: true, label: 'A Minor' });

    const cMaj = detectLiveChord([60, 64, 67], 'C Major');
    expect(cMaj?.label).toBe('C Major');
    expect(cMaj?.notesLabel).toBe('C4 • E4 • G4');
    expect(cMaj?.scaleDegree).toBe('I');

    const g7 = detectLiveChord([55, 59, 62, 65], 'C Major');
    expect(g7?.label).toBe('G7');
    expect(g7?.scaleDegree).toBe('V7');

    const cFirstInv = detectLiveChord([64, 67, 72], 'C Major');
    expect(cFirstInv?.label).toBe('C Major/E');
    expect(cFirstInv?.scaleDegree).toBe('I');

    const singleNote = detectLiveChord([69], 'A Minor');
    expect(singleNote?.label).toBe('A4');
    expect(singleNote?.scaleDegree).toBe('1 (Tonic)');
  });
});

// ===== POLYPHONIC CHORD DETECTION WITH UNEQUAL AMPLITUDES =====
describe('Polyphonic mic detector handles simultaneous Hard-mode notes without toggling', () => {
  it('detects both notes simultaneously when one note is 8dB quieter than the other', () => {
    const sampleRate = 48000;
    const fftSize = 8192;
    const magDb = new Float32Array(fftSize / 2).fill(-95);
    const injectTone = (midi: number, db: number) => {
      const f0 = midiToFreq(midi);
      for (let h = 1; h <= 3; h++) {
        const bin = Math.round((f0 * h * fftSize) / sampleRate);
        if (bin > 1 && bin < magDb.length - 1) {
          magDb[bin] = Math.max(magDb[bin], db - (h - 1) * 6);
        }
      }
    };
    injectTone(48, -22); // C3 left hand louder
    injectTone(64, -30); // E4 right hand 8dB softer

    const detected = detectPolyphonicMidis(magDb, sampleRate, fftSize, 0, [48, 64]);
    expect(detected).toContain(48);
    expect(detected).toContain(64);
  });

  it('suppresses acoustic C5/G5/C6 overtones of a single C4 piano string so 1 key never triggers 4 ghost notes', () => {
    const sampleRate = 48000;
    const fftSize = 8192;
    const magDb = new Float32Array(fftSize / 2).fill(-95);
    const f0 = midiToFreq(60); // Single C4 key struck on upright piano
    // Strong fundamental + 2nd (C5), 3rd (G5), 4th (C6), 5th (E6) harmonics
    for (const [h, db] of [[1, -18], [2, -20], [3, -22], [4, -24], [5, -26]] as const) {
      const bin = Math.round((f0 * h * fftSize) / sampleRate);
      if (bin > 1 && bin < magDb.length - 1) magDb[bin] = db;
    }
    const detected = detectPolyphonicMidis(magDb, sampleRate, fftSize, 0, [60]);
    expect(detected).toEqual([60]);
  });

  it('evaluates 8-key Octave-4 guitar-tuner pitch accuracy accurately', async () => {
    const { evaluateTargetKeyTuning } = await import('../src/audio/pitchMath');
    const c4InTune = evaluateTargetKeyTuning(261.63, 60);
    expect(c4InTune?.matched).toBe(true);
    expect(Math.abs(c4InTune?.centsOffset ?? 99)).toBeLessThan(2);

    const wrongKey = evaluateTargetKeyTuning(329.63, 60); // E4 when targeting C4
    expect(wrongKey?.matched).toBe(false);
    expect(wrongKey?.detectedMidi).toBe(64);
  });

  it('scans a sheet-music image grayscale grid with 5 staff lines and noteheads into a playable SongTrack', async () => {
    const { extractNotesFromGrayscaleGrid } = await import('../src/importers/sheetImageImporter');
    const w = 240;
    const h = 120;
    const luma = new Uint8Array(w * h).fill(250);
    // Draw 5 treble staff lines at y = 30, 40, 50, 60, 70
    for (const sy of [30, 40, 50, 60, 70]) {
      for (let x = 10; x < w - 10; x++) luma[sy * w + x] = 20;
    }
    // Draw 3 dark noteheads at x = 60 (y=70 -> E4), x = 110 (y=60 -> G4), x = 160 (y=50 -> B4)
    for (const [nx, ny] of [[60, 70], [110, 60], [160, 50]]) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -5; dx <= 5; dx++) luma[(ny + dy) * w + (nx + dx)] = 15;
      }
    }

    const track = extractNotesFromGrayscaleGrid(luma, w, h, 'zelda_score.png');
    expect(track.title).toBe('zelda score');
    expect(track.notes.length).toBeGreaterThanOrEqual(3);
    expect(track.isCustom).toBe(true);
  });

  it('requires key release or fresh re-strike for consecutive identical notes in Wait mode', async () => {
    const { PianoGameSession } = await import('../src/engine/gameSession');
    const session = new PianoGameSession([
      { id: 'n1', midi: 60, startTime: 0.2, duration: 0.4, hand: 'R', finger: 1 },
      { id: 'n2', midi: 60, startTime: 0.7, duration: 0.4, hand: 'R', finger: 1 },
    ], 'wait', 1.0);
    session.isPlaying = true;
    session.playhead = 0.2;

    // First C4 struck and held
    const s1 = session.tick(0.05, new Set([60]), [60], 100);
    expect(s1.matchedNotes.length).toBe(1);

    // Still holding C4 without releasing when reaching second C4 at 0.7s -> MUST NOT auto-match!
    session.playhead = 0.7;
    const s2 = session.tick(0.05, new Set([60]), [], 600);
    expect(s2.matchedNotes.length).toBe(0);
    expect(session.isFrozenWaiting).toBe(true);

    // Fresh re-strike triggers second C4 cleanly
    const s3 = session.tick(0.05, new Set([60]), [60], 700);
    expect(s3.matchedNotes.length).toBe(1);
    expect(s3.matchedNotes[0].id).toBe('n2');
  });
});
