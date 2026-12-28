// made by alienGraphs | Phase 3 unit tests for Grand Staff mapping, Smart Practice Coach A-B loop, and PWA assets
import { describe, expect, it } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { PracticeCoach } from '../src/coach/practiceCoach';
import { PianoGameSession } from '../src/engine/gameSession';
import { midiToStaffPosition } from '../src/renderer/grandStaffRibbon';
import type { SongNote, SongTrack } from '../src/types/piano';

// ===== FIXTURES =====
function makeNote(id: string, midi: number, startTime: number, hand: 'L' | 'R' = 'R'): SongNote {
  return { id, midi, startTime, duration: 0.45, hand, finger: 1 };
}

const SAMPLE_SONG: SongTrack = {
  id: 'phase3-test-song',
  title: 'Coach Test Piece',
  composer: 'Test',
  category: 'Drills',
  bpm: 120,
  keySignature: 'C Major',
  sections: [
    { label: 'Intro', startTime: 0 },
    { label: 'Bridge', startTime: 4 },
    { label: 'Finale', startTime: 8 },
  ],
  notes: [
    makeNote('n1', 60, 0.5, 'R'),
    makeNote('n2', 64, 1.5, 'R'),
    makeNote('n3', 67, 4.5, 'R'),
    makeNote('n4', 72, 5.5, 'R'),
    makeNote('n5', 60, 8.5, 'R'),
  ],
};

// ===== GRAND STAFF SIGHT-READING TESTS =====
describe('Grand Staff Sight-Reading Mapping', () => {
  it('maps Middle C (C4), Treble E4-F5, and Bass G2-A3 to exact staff steps', () => {
    const c4Right = midiToStaffPosition(60, 'R');
    expect(c4Right.clef).toBe('treble');
    expect(c4Right.diatonicFromC4).toBe(0);
    expect(c4Right.stepFromBottomLine).toBe(-2); // First ledger line below treble E4
    expect(c4Right.isSharp).toBe(false);

    const e4 = midiToStaffPosition(64, 'R');
    expect(e4.clef).toBe('treble');
    expect(e4.stepFromBottomLine).toBe(0); // Bottom treble line

    const f5 = midiToStaffPosition(77, 'R');
    expect(f5.clef).toBe('treble');
    expect(f5.stepFromBottomLine).toBe(8); // Top treble line

    const g2 = midiToStaffPosition(43, 'L');
    expect(g2.clef).toBe('bass');
    expect(g2.stepFromBottomLine).toBe(0); // Bottom bass line

    const a3 = midiToStaffPosition(57, 'L');
    expect(a3.clef).toBe('bass');
    expect(a3.stepFromBottomLine).toBe(8); // Top bass line
  });

  it('detects sharp accidentals accurately on black keys', () => {
    const fSharp4 = midiToStaffPosition(66, 'R');
    expect(fSharp4.isSharp).toBe(true);
    expect(fSharp4.stepFromBottomLine).toBe(1); // F4 space + sharp

    const cSharp3 = midiToStaffPosition(49, 'L');
    expect(cSharp3.clef).toBe('bass');
    expect(cSharp3.isSharp).toBe(true);
  });
});

// ===== SMART PRACTICE COACH & A-B LOOP TESTS =====
describe('Smart Practice Coach & Auto-Tempo A-B Loop', () => {
  it('identifies the weakest section from misses, wrong keys, and hesitation', () => {
    const coach = new PracticeCoach();
    coach.configure(SAMPLE_SONG, SAMPLE_SONG.notes, 10);

    // Intro: clean fast hits
    coach.recordStep(0.5, {
      waitingForNotes: [],
      matchedNotes: [SAMPLE_SONG.notes[0]],
      missedNotes: [],
      wrongMidis: [],
      lastWaitMs: 180,
      finished: false,
    });

    // Bridge: 2 wrong keys + 1600ms hesitation
    coach.recordStep(4.5, {
      waitingForNotes: [SAMPLE_SONG.notes[2]],
      matchedNotes: [],
      missedNotes: [],
      wrongMidis: [66, 68],
      lastWaitMs: 0,
      finished: false,
    });
    coach.recordStep(4.5, {
      waitingForNotes: [],
      matchedNotes: [SAMPLE_SONG.notes[2]],
      missedNotes: [],
      wrongMidis: [],
      lastWaitMs: 1600,
      finished: false,
    });

    const weak = coach.getWeakestSection();
    expect(weak).not.toBeNull();
    expect(weak!.label).toBe('Bridge');
    expect(weak!.wrongKeys).toBe(2);
    expect(weak!.avgHesitationMs).toBe(1600);
  });

  it('auto-slows loop at 75% and steps up 75% -> 90% -> 100% on high-accuracy passes', () => {
    const coach = new PracticeCoach();
    coach.configure(SAMPLE_SONG, SAMPLE_SONG.notes, 10);

    const loop = coach.startLoop({
      label: 'Bridge',
      startTime: 4,
      endTime: 8,
      misses: 1,
      wrongKeys: 1,
      avgHesitationMs: 1100,
      accuracy: 50,
      struggleScore: 6,
    });
    expect(loop.stages).toEqual([0.75, 0.9, 1.0]);
    expect(loop.stageIndex).toBe(0);

    // Pass 1 (sloppy: 1 hit, 1 wrong -> 50% acc) stays at 75%
    coach.recordStep(4.5, {
      waitingForNotes: [],
      matchedNotes: [SAMPLE_SONG.notes[2]],
      missedNotes: [],
      wrongMidis: [61],
      lastWaitMs: 400,
      finished: false,
    });
    const out1 = coach.checkLoopBoundary(8.05);
    expect(out1).not.toBeNull();
    expect(out1!.advanced).toBe(false);
    expect(out1!.nextSpeed).toBe(0.75);

    // Pass 2 (clean: 2 hits, 0 mistakes -> 100% acc) advances to 90%
    coach.recordStep(4.5, {
      waitingForNotes: [],
      matchedNotes: [SAMPLE_SONG.notes[2], SAMPLE_SONG.notes[3]],
      missedNotes: [],
      wrongMidis: [],
      lastWaitMs: 220,
      finished: false,
    });
    const out2 = coach.checkLoopBoundary(8.05);
    expect(out2!.advanced).toBe(true);
    expect(out2!.nextSpeed).toBe(0.9);

    // Pass 3 (clean) advances to 100%
    coach.recordStep(4.5, {
      waitingForNotes: [],
      matchedNotes: [SAMPLE_SONG.notes[2], SAMPLE_SONG.notes[3]],
      missedNotes: [],
      wrongMidis: [],
      lastWaitMs: 190,
      finished: false,
    });
    const out3 = coach.checkLoopBoundary(8.05);
    expect(out3!.advanced).toBe(true);
    expect(out3!.nextSpeed).toBe(1.0);

    // Pass 4 (clean at 100%) reports mastery
    coach.recordStep(4.5, {
      waitingForNotes: [],
      matchedNotes: [SAMPLE_SONG.notes[2], SAMPLE_SONG.notes[3]],
      missedNotes: [],
      wrongMidis: [],
      lastWaitMs: 150,
      finished: false,
    });
    const out4 = coach.checkLoopBoundary(8.05);
    expect(out4!.mastered).toBe(true);
    expect(out4!.nextSpeed).toBe(1.0);
  });

  it('resets loop range notes cleanly in PianoGameSession', () => {
    const session = new PianoGameSession(SAMPLE_SONG.notes, 'wait', 0.75);
    session.resetRangeForLoop(4, 8);
    expect(session.playhead).toBeCloseTo(3.15, 2);
    expect(session.noteStates[0].status).toBe('hit');
    expect(session.noteStates[1].status).toBe('hit');
    expect(session.noteStates[2].status).toBe('upcoming');
    expect(session.noteStates[3].status).toBe('upcoming');
  });
});

// ===== OFFLINE-FIRST PWA ARTIFACT TESTS =====
describe('Offline-First PWA Manifest & Service Worker', () => {
  it('ships valid manifest.webmanifest and offline sw.js', () => {
    const root = process.cwd();
    const manifestRaw = fs.readFileSync(path.join(root, 'public', 'manifest.webmanifest'), 'utf8');
    const manifest = JSON.parse(manifestRaw) as { name: string; display: string; icons: Array<{ src: string }> };
    expect(manifest.name).toContain('Pianator');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThan(0);

    const swRaw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
    expect(swRaw).toContain('made by alienGraphs |');
    expect(swRaw).toContain('/assets/main.js');
    expect(swRaw).toContain('caches.open');
  });
});
