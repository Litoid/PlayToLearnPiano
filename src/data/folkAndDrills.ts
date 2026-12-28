// made by alienGraphs | Royalty-free folk songs and piano finger-independence practice drills
import { buildTrack, type NoteSpec } from './songBuilder';
import type { SongTrack } from '../types/piano';

// ===== TWINKLE TWINKLE LITTLE STAR =====
const twinkleSpecs: NoteSpec[] = [
  ['C4', 0, 1, 'R', 1], ['C3', 0, 2, 'L', 5], ['G3', 0, 2, 'L', 1],
  ['C4', 1, 1, 'R', 1],
  ['G4', 2, 1, 'R', 5], ['E3', 2, 2, 'L', 3], ['G3', 2, 2, 'L', 1],
  ['G4', 3, 1, 'R', 5],
  ['A4', 4, 1, 'R', 5], ['F3', 4, 2, 'L', 2], ['A3', 4, 2, 'L', 1],
  ['A4', 5, 1, 'R', 5],
  ['G4', 6, 2, 'R', 4], ['C3', 6, 2, 'L', 5], ['G3', 6, 2, 'L', 1],
  ['F4', 8, 1, 'R', 4], ['F3', 8, 2, 'L', 2],
  ['F4', 9, 1, 'R', 4],
  ['E4', 10, 1, 'R', 3], ['C3', 10, 2, 'L', 5], ['G3', 10, 2, 'L', 1],
  ['E4', 11, 1, 'R', 3],
  ['D4', 12, 1, 'R', 2], ['G2', 12, 2, 'L', 5], ['D3', 12, 2, 'L', 2],
  ['D4', 13, 1, 'R', 2],
  ['C4', 14, 2, 'R', 1], ['C3', 14, 2, 'L', 5], ['E3', 14, 2, 'L', 3], ['G3', 14, 2, 'L', 1],
];

// ===== GREENSLEEVES (TRADITIONAL) =====
const greensleevesSpecs: NoteSpec[] = [
  ['A4', 0, 1, 'R', 1],
  ['C5', 1, 2, 'R', 2], ['A3', 1, 3, 'L', 5], ['E4', 1, 3, 'L', 1],
  ['D5', 3, 1, 'R', 3],
  ['E5', 4, 1.5, 'R', 4], ['C3', 4, 3, 'L', 5], ['G3', 4, 3, 'L', 2], ['C4', 4, 3, 'L', 1],
  ['F5', 5.5, 0.5, 'R', 5], ['E5', 6, 1, 'R', 4],
  ['D5', 7, 2, 'R', 3], ['G3', 7, 3, 'L', 4], ['D4', 7, 3, 'L', 1],
  ['B4', 9, 1, 'R', 2],
  ['G4', 10, 1.5, 'R', 1], ['E3', 10, 3, 'L', 5], ['B3', 10, 3, 'L', 1],
  ['A4', 11.5, 0.5, 'R', 2], ['B4', 12, 1, 'R', 3],
  ['C5', 13, 2, 'R', 4], ['A3', 13, 3, 'L', 5], ['E4', 13, 3, 'L', 1],
  ['A4', 15, 1, 'R', 1],
  ['A4', 16, 1.5, 'R', 2], ['F3', 16, 3, 'L', 5], ['C4', 16, 3, 'L', 1],
  ['G#4', 17.5, 0.5, 'R', 1], ['A4', 18, 1, 'R', 2],
  ['B4', 19, 2, 'R', 3], ['E3', 19, 3, 'L', 5], ['G#3', 19, 3, 'L', 3], ['B3', 19, 3, 'L', 1],
  ['G#4', 21, 1, 'R', 1],
  ['A4', 22, 3, 'R', 2], ['A3', 22, 3, 'L', 5], ['C4', 22, 3, 'L', 3], ['E4', 22, 3, 'L', 1],
];

// ===== C MAJOR SCALE & BROKEN CHORD DRILL =====
const cMajorDrillSpecs: NoteSpec[] = [
  ['C4', 0, 1, 'R', 1], ['C3', 0, 1, 'L', 5],
  ['D4', 1, 1, 'R', 2], ['D3', 1, 1, 'L', 4],
  ['E4', 2, 1, 'R', 3], ['E3', 2, 1, 'L', 3],
  ['F4', 3, 1, 'R', 1], ['F3', 3, 1, 'L', 2],
  ['G4', 4, 1, 'R', 2], ['G3', 4, 1, 'L', 1],
  ['A4', 5, 1, 'R', 3], ['A3', 5, 1, 'L', 3],
  ['B4', 6, 1, 'R', 4], ['B3', 6, 1, 'L', 2],
  ['C5', 7, 1.5, 'R', 5], ['C4', 7, 1.5, 'L', 1],
  // Descending
  ['B4', 9, 1, 'R', 4], ['B3', 9, 1, 'L', 2],
  ['A4', 10, 1, 'R', 3], ['A3', 10, 1, 'L', 3],
  ['G4', 11, 1, 'R', 2], ['G3', 11, 1, 'L', 1],
  ['F4', 12, 1, 'R', 1], ['F3', 12, 1, 'L', 2],
  ['E4', 13, 1, 'R', 3], ['E3', 13, 1, 'L', 3],
  ['D4', 14, 1, 'R', 2], ['D3', 14, 1, 'L', 4],
  ['C4', 15, 2, 'R', 1], ['E4', 15, 2, 'R', 3], ['G4', 15, 2, 'R', 5],
  ['C3', 15, 2, 'L', 5], ['G3', 15, 2, 'L', 1],
];

// ===== FIVE-FINGER INDEPENDENCE WARMUP (HANON-STYLE) =====
const fiveFingerSpecs: NoteSpec[] = [
  // Right hand 1-2-3-4-5-4-3-2
  ['C4', 0, 0.75, 'R', 1], ['D4', 0.75, 0.75, 'R', 2], ['E4', 1.5, 0.75, 'R', 3],
  ['F4', 2.25, 0.75, 'R', 4], ['G4', 3, 0.75, 'R', 5], ['F4', 3.75, 0.75, 'R', 4],
  ['E4', 4.5, 0.75, 'R', 3], ['D4', 5.25, 0.75, 'R', 2],
  // Left hand 5-4-3-2-1-2-3-4
  ['C3', 6, 0.75, 'L', 5], ['D3', 6.75, 0.75, 'L', 4], ['E3', 7.5, 0.75, 'L', 3],
  ['F3', 8.25, 0.75, 'L', 2], ['G3', 9, 0.75, 'L', 1], ['F3', 9.75, 0.75, 'L', 2],
  ['E3', 10.5, 0.75, 'L', 3], ['D3', 11.25, 0.75, 'L', 4],
  // Both hands together mirror
  ['C4', 12, 0.75, 'R', 1], ['G3', 12, 0.75, 'L', 1],
  ['D4', 12.75, 0.75, 'R', 2], ['F3', 12.75, 0.75, 'L', 2],
  ['E4', 13.5, 0.75, 'R', 3], ['E3', 13.5, 0.75, 'L', 3],
  ['F4', 14.25, 0.75, 'R', 4], ['D3', 14.25, 0.75, 'L', 4],
  ['G4', 15, 1.5, 'R', 5], ['C3', 15, 1.5, 'L', 5],
];

// ===== EXPORTED FOLK & DRILL COLLECTION =====
export const FOLK_AND_DRILLS: SongTrack[] = [
  buildTrack({
    id: 'twinkle-star',
    title: 'Twinkle, Twinkle, Little Star',
    composer: 'Traditional Folk',
    category: 'Folk',
    bpm: 100,
    keySignature: 'C Major',
    sections: [{ label: 'Verse', beat: 0 }, { label: 'Ending', beat: 8 }],
    specs: twinkleSpecs,
  }),
  buildTrack({
    id: 'greensleeves',
    title: 'Greensleeves',
    composer: 'Traditional English',
    category: 'Folk',
    bpm: 92,
    keySignature: 'A Minor',
    sections: [{ label: 'Phrase I', beat: 0 }, { label: 'Phrase II', beat: 13 }],
    specs: greensleevesSpecs,
  }),
  buildTrack({
    id: 'c-major-drill',
    title: 'C Major Scale & Chord Drill',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 90,
    keySignature: 'C Major',
    sections: [{ label: 'Ascending', beat: 0 }, { label: 'Descending', beat: 9 }],
    specs: cMajorDrillSpecs,
  }),
  buildTrack({
    id: 'five-finger-warmup',
    title: 'Five-Finger Independence Warmup',
    composer: 'Pianator Technique',
    category: 'Drills',
    bpm: 96,
    keySignature: 'C Major',
    sections: [{ label: 'Right Hand', beat: 0 }, { label: 'Left Hand', beat: 6 }, { label: 'Mirror', beat: 12 }],
    specs: fiveFingerSpecs,
  }),
];
