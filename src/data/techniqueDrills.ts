// made by alienGraphs | Piano technique drills (Hanon, scales, arpeggios, chord inversions) with verified 1-5 fingerings
import { buildTrack, type NoteSpec } from './songBuilder';
import type { SongTrack } from '../types/piano';

// ===== HANON EXERCISE NO. 1 (VIRTUOSO PIANIST) =====
const hanon1Specs: NoteSpec[] = [
  ['C4', 0, 0.5, 'R', 1], ['E4', 0.5, 0.5, 'R', 2], ['F4', 1, 0.5, 'R', 3], ['G4', 1.5, 0.5, 'R', 4],
  ['A4', 2, 0.5, 'R', 5], ['G4', 2.5, 0.5, 'R', 4], ['F4', 3, 0.5, 'R', 3], ['E4', 3.5, 0.5, 'R', 2],
  ['C3', 0, 0.5, 'L', 5], ['E3', 0.5, 0.5, 'L', 4], ['F3', 1, 0.5, 'L', 3], ['G3', 1.5, 0.5, 'L', 2],
  ['A3', 2, 0.5, 'L', 1], ['G3', 2.5, 0.5, 'L', 2], ['F3', 3, 0.5, 'L', 3], ['E3', 3.5, 0.5, 'L', 4],
  ['D4', 4, 0.5, 'R', 1], ['F4', 4.5, 0.5, 'R', 2], ['G4', 5, 0.5, 'R', 3], ['A4', 5.5, 0.5, 'R', 4],
  ['B4', 6, 0.5, 'R', 5], ['A4', 6.5, 0.5, 'R', 4], ['G4', 7, 0.5, 'R', 3], ['F4', 7.5, 0.5, 'R', 2],
  ['D3', 4, 0.5, 'L', 5], ['F3', 4.5, 0.5, 'L', 4], ['G3', 5, 0.5, 'L', 3], ['A3', 5.5, 0.5, 'L', 2],
  ['B3', 6, 0.5, 'L', 1], ['A3', 6.5, 0.5, 'L', 2], ['G3', 7, 0.5, 'L', 3], ['F3', 7.5, 0.5, 'L', 4],
  ['E4', 8, 0.5, 'R', 1], ['G4', 8.5, 0.5, 'R', 2], ['A4', 9, 0.5, 'R', 3], ['B4', 9.5, 0.5, 'R', 4],
  ['C5', 10, 1.5, 'R', 5], ['E3', 8, 0.5, 'L', 5], ['G3', 8.5, 0.5, 'L', 4], ['A3', 9, 0.5, 'L', 3], ['B3', 9.5, 0.5, 'L', 2], ['C4', 10, 1.5, 'L', 1],
];

// ===== G MAJOR SCALE & CADENCE =====
const gMajorScaleSpecs: NoteSpec[] = [
  ['G4', 0, 1, 'R', 1], ['G3', 0, 1, 'L', 5], ['A4', 1, 1, 'R', 2], ['A3', 1, 1, 'L', 4],
  ['B4', 2, 1, 'R', 3], ['B3', 2, 1, 'L', 3], ['C5', 3, 1, 'R', 1], ['C4', 3, 1, 'L', 2],
  ['D5', 4, 1, 'R', 2], ['D4', 4, 1, 'L', 1], ['E5', 5, 1, 'R', 3], ['E4', 5, 1, 'L', 3],
  ['F#5', 6, 1, 'R', 4], ['F#4', 6, 1, 'L', 2], ['G5', 7, 1.5, 'R', 5], ['G4', 7, 1.5, 'L', 1],
  ['F#5', 9, 1, 'R', 4], ['F#4', 9, 1, 'L', 2], ['E5', 10, 1, 'R', 3], ['E4', 10, 1, 'L', 3],
  ['D5', 11, 1, 'R', 2], ['D4', 11, 1, 'L', 1], ['C5', 12, 1, 'R', 1], ['C4', 12, 1, 'L', 2],
  ['B4', 13, 1, 'R', 3], ['B3', 13, 1, 'L', 3], ['A4', 14, 1, 'R', 2], ['A3', 14, 1, 'L', 4],
  ['G4', 15, 2, 'R', 1], ['B4', 15, 2, 'R', 3], ['D5', 15, 2, 'R', 5], ['G3', 15, 2, 'L', 5], ['D4', 15, 2, 'L', 1],
];

// ===== A MINOR HARMONIC SCALE =====
const aMinorScaleSpecs: NoteSpec[] = [
  ['A4', 0, 1, 'R', 1], ['A3', 0, 1, 'L', 5], ['B4', 1, 1, 'R', 2], ['B3', 1, 1, 'L', 4],
  ['C5', 2, 1, 'R', 3], ['C4', 2, 1, 'L', 3], ['D5', 3, 1, 'R', 1], ['D4', 3, 1, 'L', 2],
  ['E5', 4, 1, 'R', 2], ['E4', 4, 1, 'L', 1], ['F5', 5, 1, 'R', 3], ['F4', 5, 1, 'L', 3],
  ['G#5', 6, 1, 'R', 4], ['G#4', 6, 1, 'L', 2], ['A5', 7, 1.5, 'R', 5], ['A4', 7, 1.5, 'L', 1],
  ['G#5', 9, 1, 'R', 4], ['F5', 10, 1, 'R', 3], ['E5', 11, 1, 'R', 2], ['D5', 12, 1, 'R', 1],
  ['C5', 13, 1, 'R', 3], ['B4', 14, 1, 'R', 2], ['A4', 15, 2, 'R', 1], ['A3', 15, 2, 'L', 5], ['C4', 15, 2, 'L', 3], ['E4', 15, 2, 'L', 1],
];

// ===== CHROMATIC FINGER INDEPENDENCE =====
const chromaticSpecs: NoteSpec[] = [
  ['C4', 0, 0.5, 'R', 1], ['C#4', 0.5, 0.5, 'R', 3], ['D4', 1, 0.5, 'R', 1], ['D#4', 1.5, 0.5, 'R', 3],
  ['E4', 2, 0.5, 'R', 1], ['F4', 2.5, 0.5, 'R', 2], ['F#4', 3, 0.5, 'R', 3], ['G4', 3.5, 0.5, 'R', 1],
  ['G#4', 4, 0.5, 'R', 3], ['A4', 4.5, 0.5, 'R', 1], ['A#4', 5, 0.5, 'R', 3], ['B4', 5.5, 0.5, 'R', 1],
  ['C5', 6, 1, 'R', 2], ['C3', 0, 2, 'L', 5], ['G3', 2, 2, 'L', 1], ['C3', 4, 2, 'L', 5], ['C4', 6, 1, 'L', 1],
  ['B4', 7, 0.5, 'R', 1], ['A#4', 7.5, 0.5, 'R', 3], ['A4', 8, 0.5, 'R', 1], ['G#4', 8.5, 0.5, 'R', 3],
  ['G4', 9, 0.5, 'R', 1], ['F#4', 9.5, 0.5, 'R', 3], ['F4', 10, 0.5, 'R', 2], ['E4', 10.5, 0.5, 'R', 1],
  ['D#4', 11, 0.5, 'R', 3], ['D4', 11.5, 0.5, 'R', 1], ['C#4', 12, 0.5, 'R', 3], ['C4', 12.5, 1.5, 'R', 1], ['C3', 12.5, 1.5, 'L', 5],
];

// ===== BROKEN ARPEGGIO CROSSOVER DRILL =====
const arpeggioDrillSpecs: NoteSpec[] = [
  ['C3', 0, 0.5, 'L', 5], ['E3', 0.5, 0.5, 'L', 3], ['G3', 1, 0.5, 'L', 2], ['C4', 1.5, 0.5, 'L', 1],
  ['E4', 2, 0.5, 'R', 1], ['G4', 2.5, 0.5, 'R', 2], ['C5', 3, 0.5, 'R', 3], ['E5', 3.5, 0.5, 'R', 5],
  ['F3', 4, 0.5, 'L', 5], ['A3', 4.5, 0.5, 'L', 3], ['C4', 5, 0.5, 'L', 2], ['F4', 5.5, 0.5, 'L', 1],
  ['A4', 6, 0.5, 'R', 1], ['C5', 6.5, 0.5, 'R', 2], ['F5', 7, 0.5, 'R', 4], ['A5', 7.5, 0.5, 'R', 5],
  ['G2', 8, 0.5, 'L', 5], ['B2', 8.5, 0.5, 'L', 3], ['D3', 9, 0.5, 'L', 2], ['G3', 9.5, 0.5, 'L', 1],
  ['B3', 10, 0.5, 'R', 1], ['D4', 10.5, 0.5, 'R', 2], ['G4', 11, 0.5, 'R', 4], ['B4', 11.5, 0.5, 'R', 5],
  ['C3', 12, 2, 'L', 5], ['G3', 12, 2, 'L', 1], ['C4', 12, 2, 'R', 1], ['E4', 12, 2, 'R', 3], ['G4', 12, 2, 'R', 5],
];

// ===== I - V - VI - IV POP CHORD INVERSIONS =====
const chordInversionSpecs: NoteSpec[] = [
  ['C3', 0, 2, 'L', 5], ['C4', 0, 2, 'R', 1], ['E4', 0, 2, 'R', 3], ['G4', 0, 2, 'R', 5],
  ['C3', 2, 2, 'L', 5], ['E4', 2, 2, 'R', 1], ['G4', 2, 2, 'R', 2], ['C5', 2, 2, 'R', 5],
  ['G2', 4, 2, 'L', 5], ['D4', 4, 2, 'R', 1], ['G4', 4, 2, 'R', 3], ['B4', 4, 2, 'R', 5],
  ['G2', 6, 2, 'L', 5], ['G4', 6, 2, 'R', 1], ['B4', 6, 2, 'R', 3], ['D5', 6, 2, 'R', 5],
  ['A2', 8, 2, 'L', 5], ['E4', 8, 2, 'R', 1], ['A4', 8, 2, 'R', 3], ['C5', 8, 2, 'R', 5],
  ['F2', 10, 2, 'L', 5], ['C4', 10, 2, 'R', 1], ['F4', 10, 2, 'R', 3], ['A4', 10, 2, 'R', 5],
  ['C3', 12, 3, 'L', 5], ['G3', 12, 3, 'L', 1], ['C4', 12, 3, 'R', 1], ['E4', 12, 3, 'R', 3], ['G4', 12, 3, 'R', 5],
];

// ===== EXPORTED TECHNIQUE DRILLS =====
export const TECHNIQUE_DRILLS: SongTrack[] = [
  buildTrack({
    id: 'hanon-exercise-1',
    title: 'Hanon Exercise No. 1',
    composer: 'C. L. Hanon',
    category: 'Drills',
    bpm: 92,
    keySignature: 'C Major',
    sections: [{ label: 'Pattern 1', beat: 0 }, { label: 'Pattern 2', beat: 4 }],
    specs: hanon1Specs,
  }),
  buildTrack({
    id: 'g-major-scale-drill',
    title: 'G Major Scale (Two Hands)',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 96,
    keySignature: 'G Major',
    sections: [{ label: 'Ascending', beat: 0 }, { label: 'Descending', beat: 9 }],
    specs: gMajorScaleSpecs,
  }),
  buildTrack({
    id: 'a-minor-harmonic-drill',
    title: 'A Minor Harmonic Scale',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 92,
    keySignature: 'A Minor',
    sections: [{ label: 'Ascending', beat: 0 }, { label: 'Descending', beat: 9 }],
    specs: aMinorScaleSpecs,
  }),
  buildTrack({
    id: 'chromatic-independence',
    title: 'Chromatic Finger Independence',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 88,
    keySignature: 'Chromatic',
    sections: [{ label: 'Up', beat: 0 }, { label: 'Down', beat: 7 }],
    specs: chromaticSpecs,
  }),
  buildTrack({
    id: 'arpeggio-crossover-drill',
    title: 'Two-Hand Arpeggio Crossover',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 94,
    keySignature: 'C Major',
    sections: [{ label: 'I - IV', beat: 0 }, { label: 'V - I', beat: 8 }],
    specs: arpeggioDrillSpecs,
  }),
  buildTrack({
    id: 'chord-inversions-drill',
    title: 'Chord Inversions (I-V-vi-IV)',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 82,
    keySignature: 'C Major',
    sections: [{ label: 'C & G', beat: 0 }, { label: 'Am & F', beat: 8 }],
    specs: chordInversionSpecs,
  }),
];
