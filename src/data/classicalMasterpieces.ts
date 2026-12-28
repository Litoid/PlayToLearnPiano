// made by alienGraphs | Expanded public-domain classical piano masterpieces with verified 1-5 fingerings
import { buildTrack, type NoteSpec } from './songBuilder';
import type { SongTrack } from '../types/piano';

// ===== BACH: PRELUDE IN C MAJOR (BWV 846) =====
const bachPreludeCSpecs: NoteSpec[] = [
  ['C4', 0, 2, 'L', 5], ['E4', 0.5, 1.5, 'L', 3], ['G4', 1, 0.5, 'R', 1], ['C5', 1.5, 0.5, 'R', 3], ['E5', 2, 0.5, 'R', 5], ['G4', 2.5, 0.5, 'R', 1], ['C5', 3, 0.5, 'R', 3], ['E5', 3.5, 0.5, 'R', 5],
  ['C4', 4, 2, 'L', 5], ['D4', 4.5, 1.5, 'L', 4], ['A4', 5, 0.5, 'R', 1], ['D5', 5.5, 0.5, 'R', 3], ['F5', 6, 0.5, 'R', 5], ['A4', 6.5, 0.5, 'R', 1], ['D5', 7, 0.5, 'R', 3], ['F5', 7.5, 0.5, 'R', 5],
  ['B3', 8, 2, 'L', 5], ['D4', 8.5, 1.5, 'L', 4], ['G4', 9, 0.5, 'R', 1], ['D5', 9.5, 0.5, 'R', 3], ['F5', 10, 0.5, 'R', 5], ['G4', 10.5, 0.5, 'R', 1], ['D5', 11, 0.5, 'R', 3], ['F5', 11.5, 0.5, 'R', 5],
  ['C4', 12, 2, 'L', 5], ['E4', 12.5, 1.5, 'L', 3], ['G4', 13, 0.5, 'R', 1], ['C5', 13.5, 0.5, 'R', 3], ['E5', 14, 0.5, 'R', 5], ['G4', 14.5, 0.5, 'R', 1], ['C5', 15, 0.5, 'R', 3], ['E5', 15.5, 0.5, 'R', 5],
  ['C4', 16, 2, 'L', 5], ['E4', 16.5, 1.5, 'L', 3], ['A4', 17, 0.5, 'R', 1], ['E5', 17.5, 0.5, 'R', 3], ['A5', 18, 0.5, 'R', 5], ['A4', 18.5, 0.5, 'R', 1], ['E5', 19, 0.5, 'R', 3], ['A5', 19.5, 0.5, 'R', 5],
  ['C4', 20, 2, 'L', 5], ['D4', 20.5, 1.5, 'L', 4], ['F#4', 21, 0.5, 'R', 1], ['A4', 21.5, 0.5, 'R', 2], ['D5', 22, 0.5, 'R', 5], ['F#4', 22.5, 0.5, 'R', 1], ['A4', 23, 0.5, 'R', 2], ['D5', 23.5, 0.5, 'R', 5],
  ['B3', 24, 2, 'L', 5], ['D4', 24.5, 1.5, 'L', 3], ['G4', 25, 0.5, 'R', 1], ['D5', 25.5, 0.5, 'R', 3], ['G5', 26, 0.5, 'R', 5], ['C3', 28, 3, 'L', 5], ['G3', 28, 3, 'L', 1], ['C4', 28, 3, 'R', 1], ['E4', 28, 3, 'R', 3], ['G4', 28, 3, 'R', 5],
];

// ===== BEETHOVEN: MOONLIGHT SONATA MVT 1 =====
const moonlightSpecs: NoteSpec[] = [
  ['C#3', 0, 4, 'L', 5], ['G#3', 0, 0.5, 'R', 1], ['C#4', 0.5, 0.5, 'R', 2], ['E4', 1, 0.5, 'R', 4], ['G#3', 1.5, 0.5, 'R', 1], ['C#4', 2, 0.5, 'R', 2], ['E4', 2.5, 0.5, 'R', 4], ['G#3', 3, 0.5, 'R', 1], ['C#4', 3.5, 0.5, 'R', 2],
  ['B2', 4, 4, 'L', 5], ['G#3', 4, 0.5, 'R', 1], ['C#4', 4.5, 0.5, 'R', 2], ['E4', 5, 0.5, 'R', 4], ['G#3', 5.5, 0.5, 'R', 1], ['C#4', 6, 0.5, 'R', 2], ['E4', 6.5, 0.5, 'R', 4], ['G#3', 7, 0.5, 'R', 1], ['C#4', 7.5, 0.5, 'R', 2],
  ['A2', 8, 2, 'L', 5], ['A3', 8, 0.5, 'R', 1], ['C#4', 8.5, 0.5, 'R', 2], ['E4', 9, 0.5, 'R', 4], ['A3', 9.5, 0.5, 'R', 1], ['F#2', 10, 2, 'L', 5], ['A3', 10, 0.5, 'R', 1], ['D4', 10.5, 0.5, 'R', 3], ['F#4', 11, 0.5, 'R', 5],
  ['G#2', 12, 4, 'L', 5], ['G#3', 12, 0.5, 'R', 1], ['B#3', 12.5, 0.5, 'R', 2], ['F#4', 13, 0.5, 'R', 5], ['G#4', 14, 1.5, 'R', 5], ['G#4', 15.5, 0.5, 'R', 5],
  ['C#3', 16, 4, 'L', 5], ['G#4', 16, 2, 'R', 5], ['G#3', 16, 0.5, 'R', 1], ['C#4', 16.5, 0.5, 'R', 2], ['E4', 17, 0.5, 'R', 3], ['A4', 18, 1.5, 'R', 5], ['G#4', 19.5, 0.5, 'R', 4],
  ['C#3', 20, 3, 'L', 5], ['G#3', 20, 3, 'L', 1], ['C#4', 20, 3, 'R', 1], ['E4', 20, 3, 'R', 2], ['G#4', 20, 3, 'R', 4],
];

// ===== SATIE: GYMNOPEDIE NO. 1 =====
const gymnopedieSpecs: NoteSpec[] = [
  ['G2', 0, 3, 'L', 5], ['B3', 1, 2, 'L', 3], ['D4', 1, 2, 'L', 2], ['F#4', 1, 2, 'L', 1],
  ['D2', 3, 3, 'L', 5], ['A3', 4, 2, 'L', 3], ['C#4', 4, 2, 'L', 2], ['F#4', 4, 2, 'L', 1],
  ['G2', 6, 3, 'L', 5], ['B3', 7, 2, 'L', 3], ['D4', 7, 2, 'L', 2], ['F#4', 7, 2, 'L', 1],
  ['F#5', 7, 1, 'R', 2], ['A5', 8, 1, 'R', 4], ['G5', 9, 1, 'R', 3], ['D2', 9, 3, 'L', 5],
  ['F#5', 10, 1, 'R', 2], ['C#5', 11, 1, 'R', 1], ['B4', 12, 1, 'R', 2], ['G2', 12, 3, 'L', 5],
  ['C#5', 13, 1, 'R', 3], ['D5', 14, 1, 'R', 4], ['A4', 15, 3, 'R', 1], ['D2', 15, 3, 'L', 5],
  ['F#4', 18, 3, 'R', 2], ['G2', 18, 3, 'L', 5], ['B3', 19, 2, 'L', 3], ['D4', 19, 2, 'L', 1],
  ['D4', 21, 3, 'R', 1], ['D2', 21, 3, 'L', 5], ['A3', 22, 2, 'L', 2], ['F#4', 22, 2, 'L', 1],
];

// ===== CHOPIN: NOCTURNE OP. 9 NO. 2 THEME =====
const chopinNocturneSpecs: NoteSpec[] = [
  ['Bb4', 0, 1, 'R', 1],
  ['G5', 1, 2, 'R', 5], ['Eb3', 1, 1, 'L', 5], ['G3', 2, 1, 'L', 3], ['Bb3', 2, 1, 'L', 1],
  ['F5', 3, 1, 'R', 4], ['G5', 4, 1, 'R', 5], ['F5', 5, 1, 'R', 4], ['Eb5', 6, 2, 'R', 3],
  ['Bb2', 4, 1, 'L', 5], ['D3', 5, 1, 'L', 3], ['Ab3', 5, 1, 'L', 1],
  ['Bb4', 8, 1, 'R', 1], ['C5', 9, 2, 'R', 2], ['G4', 11, 1, 'R', 1],
  ['Eb3', 9, 1, 'L', 5], ['G3', 10, 1, 'L', 2], ['Bb3', 10, 1, 'L', 1],
  ['F5', 12, 2, 'R', 4], ['Eb5', 14, 1, 'R', 3], ['D5', 15, 1, 'R', 2],
  ['Eb5', 16, 3, 'R', 3], ['Eb3', 16, 3, 'L', 5], ['G3', 16, 3, 'L', 3], ['Bb3', 16, 3, 'L', 1],
];

// ===== DEBUSSY: CLAIR DE LUNE OPENING =====
const clairDeLuneSpecs: NoteSpec[] = [
  ['F5', 0, 2, 'R', 4], ['D5', 0, 2, 'R', 2], ['Db3', 0, 3, 'L', 5], ['Ab3', 0, 3, 'L', 1],
  ['Db5', 2, 1, 'R', 1], ['C5', 3, 2, 'R', 2], ['Eb5', 3, 2, 'R', 4], ['Gb3', 3, 3, 'L', 4],
  ['Db5', 5, 1, 'R', 2], ['C5', 6, 1.5, 'R', 2], ['Bb4', 7.5, 1.5, 'R', 1], ['F3', 6, 3, 'L', 5],
  ['C5', 9, 1.5, 'R', 3], ['Bb4', 10.5, 1.5, 'R', 2], ['Ab4', 12, 3, 'R', 1],
  ['Eb3', 9, 3, 'L', 5], ['Db3', 12, 3, 'L', 5], ['F3', 12, 3, 'L', 3], ['Ab3', 12, 3, 'L', 1],
];

// ===== BRAHMS: LULLABY (WIEGENLIED) =====
const brahmsLullabySpecs: NoteSpec[] = [
  ['E4', 0, 0.5, 'R', 2], ['E4', 0.5, 0.5, 'R', 2],
  ['G4', 1, 2, 'R', 4], ['C3', 1, 3, 'L', 5], ['G3', 2, 1, 'L', 1], ['E4', 3, 0.5, 'R', 2], ['E4', 3.5, 0.5, 'R', 2],
  ['G4', 4, 2, 'R', 4], ['C3', 4, 3, 'L', 5], ['G3', 5, 1, 'L', 1], ['E4', 6, 0.5, 'R', 1], ['G4', 6.5, 0.5, 'R', 3],
  ['C5', 7, 1.5, 'R', 5], ['B4', 8.5, 0.5, 'R', 4], ['A4', 9, 1, 'R', 3], ['A4', 10, 1, 'R', 3], ['G4', 11, 1, 'R', 2],
  ['F3', 7, 3, 'L', 4], ['C4', 8, 1, 'L', 1], ['G3', 10, 3, 'L', 3],
  ['D4', 12, 0.5, 'R', 1], ['E4', 12.5, 0.5, 'R', 2], ['F4', 13, 1.5, 'R', 3], ['D4', 14.5, 0.5, 'R', 1], ['D4', 15, 0.5, 'R', 1], ['E4', 15.5, 0.5, 'R', 2],
  ['F4', 16, 2, 'R', 3], ['G2', 13, 3, 'L', 5], ['G2', 16, 3, 'L', 5],
  ['D4', 18, 0.5, 'R', 1], ['F4', 18.5, 0.5, 'R', 2], ['B4', 19, 1, 'R', 5], ['A4', 20, 1, 'R', 4], ['G4', 21, 1, 'R', 3], ['B4', 22, 1, 'R', 4],
  ['C5', 23, 3, 'R', 5], ['C3', 23, 3, 'L', 5], ['E3', 23, 3, 'L', 3], ['G3', 23, 3, 'L', 1],
];

// ===== MOZART: TURKISH MARCH (RONDO ALLA TURCA) =====
const turkishMarchSpecs: NoteSpec[] = [
  ['B4', 0, 0.5, 'R', 3], ['A4', 0.5, 0.5, 'R', 2], ['G#4', 1, 0.5, 'R', 1], ['A4', 1.5, 0.5, 'R', 2],
  ['C5', 2, 1, 'R', 4], ['A3', 2, 1, 'L', 5], ['E4', 2.5, 0.5, 'L', 1],
  ['D5', 3, 0.5, 'R', 3], ['C5', 3.5, 0.5, 'R', 2], ['B4', 4, 0.5, 'R', 1], ['C5', 4.5, 0.5, 'R', 2],
  ['E5', 5, 1, 'R', 5], ['A3', 5, 1, 'L', 5], ['E4', 5.5, 0.5, 'L', 1],
  ['F5', 6, 0.5, 'R', 4], ['E5', 6.5, 0.5, 'R', 3], ['D#5', 7, 0.5, 'R', 2], ['E5', 7.5, 0.5, 'R', 3],
  ['B5', 8, 0.5, 'R', 5], ['A5', 8.5, 0.5, 'R', 4], ['G#5', 9, 0.5, 'R', 3], ['A5', 9.5, 0.5, 'R', 4],
  ['C6', 10, 2, 'R', 5], ['A3', 10, 2, 'L', 5], ['C4', 10, 2, 'L', 3], ['E4', 10, 2, 'L', 1],
  ['A5', 12, 1, 'R', 3], ['C6', 13, 1, 'R', 5], ['G5', 14, 1, 'R', 2], ['A5', 15, 1, 'R', 3],
  ['E5', 16, 2, 'R', 1], ['E3', 16, 2, 'L', 5], ['B3', 16, 2, 'L', 2], ['E4', 16, 2, 'L', 1],
];

// ===== EXPORTED MASTERPIECES =====
export const CLASSICAL_MASTERPIECES: SongTrack[] = [
  buildTrack({
    id: 'bach-prelude-c',
    title: 'Prelude in C Major (BWV 846)',
    composer: 'J. S. Bach',
    category: 'Classical',
    bpm: 84,
    keySignature: 'C Major',
    sections: [{ label: 'Arpeggio A', beat: 0 }, { label: 'Modulation', beat: 16 }],
    specs: bachPreludeCSpecs,
  }),
  buildTrack({
    id: 'moonlight-sonata-1',
    title: 'Moonlight Sonata (Mvt. 1)',
    composer: 'L. van Beethoven',
    category: 'Classical',
    bpm: 64,
    keySignature: 'C# Minor',
    sections: [{ label: 'Triplet Ostinato', beat: 0 }, { label: 'Melody Enters', beat: 12 }],
    specs: moonlightSpecs,
  }),
  buildTrack({
    id: 'satie-gymnopedie-1',
    title: 'Gymnopédie No. 1',
    composer: 'Erik Satie',
    category: 'Classical',
    bpm: 72,
    keySignature: 'D Major',
    sections: [{ label: 'Waltz Intro', beat: 0 }, { label: 'Cantabile', beat: 6 }],
    specs: gymnopedieSpecs,
  }),
  buildTrack({
    id: 'chopin-nocturne-9-2',
    title: 'Nocturne in Eb (Op. 9 No. 2)',
    composer: 'Frédéric Chopin',
    category: 'Classical',
    bpm: 70,
    keySignature: 'Eb Major',
    sections: [{ label: 'Theme A', beat: 0 }, { label: 'Cadence', beat: 12 }],
    specs: chopinNocturneSpecs,
  }),
  buildTrack({
    id: 'debussy-clair-de-lune',
    title: 'Clair de Lune (Opening)',
    composer: 'Claude Debussy',
    category: 'Classical',
    bpm: 62,
    keySignature: 'Db Major',
    sections: [{ label: 'Andante', beat: 0 }, { label: 'Resolution', beat: 9 }],
    specs: clairDeLuneSpecs,
  }),
  buildTrack({
    id: 'brahms-lullaby',
    title: 'Lullaby (Wiegenlied)',
    composer: 'Johannes Brahms',
    category: 'Classical',
    bpm: 88,
    keySignature: 'C Major',
    sections: [{ label: 'Phrase A', beat: 0 }, { label: 'Phrase B', beat: 12 }],
    specs: brahmsLullabySpecs,
  }),
  buildTrack({
    id: 'mozart-turkish-march',
    title: 'Turkish March (Rondo Alla Turca)',
    composer: 'W. A. Mozart',
    category: 'Classical',
    bpm: 112,
    keySignature: 'A Minor',
    sections: [{ label: 'March Motif', beat: 0 }, { label: 'High Run', beat: 8 }],
    specs: turkishMarchSpecs,
  }),
];
