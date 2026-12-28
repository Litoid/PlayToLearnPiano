// made by alienGraphs | Royalty-free public-domain folk and traditional songs with verified 1-5 fingerings
import { buildTrack, type NoteSpec } from './songBuilder';
import type { SongTrack } from '../types/piano';

// ===== AMAZING GRACE =====
const amazingGraceSpecs: NoteSpec[] = [
  ['D4', 0, 1, 'R', 1],
  ['G4', 1, 2, 'R', 2], ['G3', 1, 3, 'L', 5], ['B3', 1, 3, 'L', 3], ['D4', 1, 3, 'L', 1],
  ['B4', 3, 0.5, 'R', 4], ['G4', 3.5, 0.5, 'R', 2], ['B4', 4, 2, 'R', 4], ['G3', 4, 3, 'L', 5],
  ['A4', 6, 1, 'R', 3], ['G4', 7, 2, 'R', 2], ['C3', 7, 3, 'L', 5], ['G3', 7, 3, 'L', 1],
  ['E4', 9, 1, 'R', 1], ['D4', 10, 2, 'R', 1], ['G3', 10, 3, 'L', 5],
  ['D4', 12, 1, 'R', 1], ['G4', 13, 2, 'R', 2], ['B4', 15, 0.5, 'R', 4], ['G4', 15.5, 0.5, 'R', 2],
  ['B4', 16, 2, 'R', 4], ['A4', 18, 1, 'R', 3], ['D5', 19, 3, 'R', 5], ['D3', 19, 3, 'L', 5], ['A3', 19, 3, 'L', 1],
  ['G4', 22, 3, 'R', 2], ['G3', 22, 3, 'L', 5], ['B3', 22, 3, 'L', 3], ['D4', 22, 3, 'L', 1],
];

// ===== SCARBOROUGH FAIR =====
const scarboroughFairSpecs: NoteSpec[] = [
  ['D4', 0, 2, 'R', 1], ['D3', 0, 3, 'L', 5], ['A3', 0, 3, 'L', 1], ['D4', 2, 1, 'R', 1],
  ['A4', 3, 2, 'R', 5], ['A4', 5, 1, 'R', 5], ['C3', 3, 3, 'L', 5], ['G3', 3, 3, 'L', 1],
  ['E4', 6, 1.5, 'R', 2], ['F4', 7.5, 0.5, 'R', 3], ['E4', 8, 1, 'R', 2], ['D4', 9, 3, 'R', 1], ['D3', 9, 3, 'L', 5],
  ['A4', 12, 1, 'R', 3], ['C5', 13, 2, 'R', 4], ['D5', 15, 1, 'R', 5], ['C5', 16, 1, 'R', 4], ['A4', 17, 1, 'R', 2],
  ['F3', 12, 3, 'L', 5], ['C4', 12, 3, 'L', 1], ['C3', 15, 3, 'L', 5],
  ['B4', 18, 1, 'R', 3], ['G4', 19, 1, 'R', 1], ['A4', 20, 2, 'R', 2], ['D4', 22, 3, 'R', 1], ['D3', 22, 3, 'L', 5], ['A3', 22, 3, 'L', 1],
];

// ===== AULD LANG SYNE =====
const auldLangSyneSpecs: NoteSpec[] = [
  ['C4', 0, 1, 'R', 1], ['F4', 1, 1.5, 'R', 2], ['F3', 1, 2, 'L', 5], ['C4', 1, 2, 'L', 1],
  ['F4', 2.5, 0.5, 'R', 2], ['F4', 3, 1, 'R', 2], ['A4', 4, 1, 'R', 4],
  ['G4', 5, 1.5, 'R', 3], ['C3', 5, 2, 'L', 5], ['G3', 5, 2, 'L', 1], ['F4', 6.5, 0.5, 'R', 2], ['G4', 7, 1, 'R', 3], ['A4', 8, 1, 'R', 4],
  ['F4', 9, 1.5, 'R', 2], ['F4', 10.5, 0.5, 'R', 2], ['A4', 11, 1, 'R', 3], ['C5', 12, 1, 'R', 4],
  ['D5', 13, 3, 'R', 5], ['Bb2', 13, 3, 'L', 5], ['F3', 13, 3, 'L', 1],
  ['C5', 16, 1.5, 'R', 4], ['A4', 17.5, 0.5, 'R', 3], ['A4', 18, 1, 'R', 3], ['F4', 19, 1, 'R', 2],
  ['G4', 20, 1.5, 'R', 3], ['F4', 21.5, 0.5, 'R', 2], ['G4', 22, 1, 'R', 3], ['F4', 23, 2, 'R', 2], ['F3', 23, 2, 'L', 5], ['A3', 23, 2, 'L', 3], ['C4', 23, 2, 'L', 1],
];

// ===== SAKURA SAKURA (JAPANESE TRADITIONAL) =====
const sakuraSpecs: NoteSpec[] = [
  ['A4', 0, 1, 'R', 2], ['A3', 0, 2, 'L', 5], ['E4', 0, 2, 'L', 1],
  ['A4', 1, 1, 'R', 2], ['B4', 2, 2, 'R', 3],
  ['A4', 4, 1, 'R', 2], ['A4', 5, 1, 'R', 2], ['B4', 6, 2, 'R', 3], ['A3', 4, 2, 'L', 5], ['E4', 6, 2, 'L', 1],
  ['A4', 8, 1, 'R', 2], ['B4', 9, 1, 'R', 3], ['C5', 10, 1, 'R', 4], ['B4', 11, 1, 'R', 3],
  ['A4', 12, 1, 'R', 2], ['B4', 13, 0.5, 'R', 3], ['A4', 13.5, 0.5, 'R', 2], ['F4', 14, 2, 'R', 1], ['F3', 14, 2, 'L', 5], ['C4', 14, 2, 'L', 1],
  ['E4', 16, 1, 'R', 1], ['C4', 17, 1, 'R', 1], ['E4', 18, 1, 'R', 2], ['F4', 19, 1, 'R', 3],
  ['E4', 20, 1, 'R', 2], ['E4', 21, 0.5, 'R', 2], ['C4', 21.5, 0.5, 'R', 1], ['B3', 22, 2, 'R', 1], ['E3', 22, 2, 'L', 5], ['B3', 22, 2, 'L', 1],
];

// ===== DANNY BOY (LONDONDERRY AIR) =====
const dannyBoySpecs: NoteSpec[] = [
  ['F4', 0, 0.5, 'R', 1], ['G4', 0.5, 0.5, 'R', 2], ['A4', 1, 0.5, 'R', 3],
  ['Bb4', 1.5, 1.5, 'R', 4], ['Bb2', 1.5, 2, 'L', 5], ['F3', 1.5, 2, 'L', 1],
  ['A4', 3, 0.5, 'R', 3], ['Bb4', 3.5, 0.5, 'R', 4], ['D5', 4, 1, 'R', 5], ['C5', 5, 1, 'R', 4], ['Bb4', 6, 1, 'R', 3],
  ['G4', 7, 1, 'R', 2], ['F4', 8, 2, 'R', 1], ['Eb3', 7, 2, 'L', 5], ['Bb3', 7, 2, 'L', 1],
  ['D4', 10, 1, 'R', 1], ['F4', 11, 1, 'R', 2], ['Bb4', 12, 1, 'R', 4], ['C5', 13, 1, 'R', 5],
  ['D5', 14, 2, 'R', 5], ['C5', 16, 1, 'R', 4], ['Bb4', 17, 2, 'R', 3], ['Bb2', 17, 2, 'L', 5], ['D3', 17, 2, 'L', 3], ['F3', 17, 2, 'L', 1],
];

// ===== HOUSE OF THE RISING SUN (TRADITIONAL) =====
const risingSunSpecs: NoteSpec[] = [
  ['A2', 0, 1, 'L', 5], ['E3', 0.5, 1, 'L', 2], ['A3', 1, 1, 'L', 1], ['A4', 0, 1.5, 'R', 1], ['C5', 1.5, 1.5, 'R', 2],
  ['C3', 3, 1, 'L', 5], ['G3', 3.5, 1, 'L', 2], ['C4', 4, 1, 'L', 1], ['E5', 3, 2, 'R', 4], ['D5', 5, 1, 'R', 3],
  ['D3', 6, 1, 'L', 5], ['A3', 6.5, 1, 'L', 2], ['D4', 7, 1, 'L', 1], ['D5', 6, 2, 'R', 3], ['C5', 8, 1, 'R', 2],
  ['F3', 9, 1, 'L', 5], ['C4', 9.5, 1, 'L', 1], ['A4', 9, 3, 'R', 1],
  ['A2', 12, 1, 'L', 5], ['E3', 12.5, 1, 'L', 2], ['A3', 13, 1, 'L', 1], ['E5', 12, 2, 'R', 5], ['E5', 14, 1, 'R', 5],
  ['E3', 15, 3, 'L', 5], ['G#3', 15, 3, 'L', 3], ['B3', 15, 3, 'L', 1], ['E5', 15, 3, 'R', 5],
];

// ===== FRERE JACQUES (BEGINNER DUET) =====
const frereJacquesSpecs: NoteSpec[] = [
  ['C4', 0, 1, 'R', 1], ['D4', 1, 1, 'R', 2], ['E4', 2, 1, 'R', 3], ['C4', 3, 1, 'R', 1], ['C3', 0, 2, 'L', 5], ['G3', 2, 2, 'L', 1],
  ['C4', 4, 1, 'R', 1], ['D4', 5, 1, 'R', 2], ['E4', 6, 1, 'R', 3], ['C4', 7, 1, 'R', 1], ['C3', 4, 2, 'L', 5], ['G3', 6, 2, 'L', 1],
  ['E4', 8, 1, 'R', 3], ['F4', 9, 1, 'R', 4], ['G4', 10, 2, 'R', 5], ['C3', 8, 2, 'L', 5], ['G3', 10, 2, 'L', 1],
  ['E4', 12, 1, 'R', 3], ['F4', 13, 1, 'R', 4], ['G4', 14, 2, 'R', 5], ['C3', 12, 2, 'L', 5], ['G3', 14, 2, 'L', 1],
  ['G4', 16, 0.5, 'R', 5], ['A4', 16.5, 0.5, 'R', 5], ['G4', 17, 0.5, 'R', 4], ['F4', 17.5, 0.5, 'R', 3], ['E4', 18, 1, 'R', 2], ['C4', 19, 1, 'R', 1],
  ['C4', 20, 1, 'R', 2], ['G3', 21, 1, 'R', 1], ['C4', 22, 2, 'R', 2], ['C3', 22, 2, 'L', 5], ['E3', 22, 2, 'L', 3], ['G3', 22, 2, 'L', 1],
];

// ===== EXPORTED FOLK CLASSICS =====
export const FOLK_CLASSICS: SongTrack[] = [
  buildTrack({
    id: 'amazing-grace',
    title: 'Amazing Grace',
    composer: 'Traditional',
    category: 'Folk',
    bpm: 84,
    keySignature: 'G Major',
    sections: [{ label: 'Verse A', beat: 0 }, { label: 'Verse B', beat: 12 }],
    specs: amazingGraceSpecs,
  }),
  buildTrack({
    id: 'scarborough-fair',
    title: 'Scarborough Fair',
    composer: 'English Traditional',
    category: 'Folk',
    bpm: 92,
    keySignature: 'D Dorian',
    sections: [{ label: 'Phrase A', beat: 0 }, { label: 'Phrase B', beat: 12 }],
    specs: scarboroughFairSpecs,
  }),
  buildTrack({
    id: 'auld-lang-syne',
    title: 'Auld Lang Syne',
    composer: 'Scottish Traditional',
    category: 'Folk',
    bpm: 96,
    keySignature: 'F Major',
    sections: [{ label: 'Verse', beat: 0 }, { label: 'Chorus', beat: 12 }],
    specs: auldLangSyneSpecs,
  }),
  buildTrack({
    id: 'sakura-sakura',
    title: 'Sakura Sakura',
    composer: 'Japanese Traditional',
    category: 'Folk',
    bpm: 78,
    keySignature: 'A Minor',
    sections: [{ label: 'Blossoms', beat: 0 }, { label: 'Mist', beat: 16 }],
    specs: sakuraSpecs,
  }),
  buildTrack({
    id: 'danny-boy',
    title: 'Danny Boy (Londonderry Air)',
    composer: 'Irish Traditional',
    category: 'Folk',
    bpm: 76,
    keySignature: 'Bb Major',
    sections: [{ label: 'Opening', beat: 0 }, { label: 'Climax', beat: 10 }],
    specs: dannyBoySpecs,
  }),
  buildTrack({
    id: 'house-rising-sun',
    title: 'House of the Rising Sun',
    composer: 'American Traditional',
    category: 'Folk',
    bpm: 88,
    keySignature: 'A Minor',
    sections: [{ label: 'Arpeggios', beat: 0 }, { label: 'Turnaround', beat: 12 }],
    specs: risingSunSpecs,
  }),
  buildTrack({
    id: 'frere-jacques',
    title: 'Frère Jacques',
    composer: 'French Traditional',
    category: 'Folk',
    bpm: 108,
    keySignature: 'C Major',
    sections: [{ label: 'Theme', beat: 0 }, { label: 'Bells', beat: 16 }],
    specs: frereJacquesSpecs,
  }),
];
