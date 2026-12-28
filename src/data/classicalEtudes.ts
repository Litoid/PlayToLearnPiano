// made by alienGraphs | Baroque, classical, and romantic public-domain piano favorites with 1-5 fingerings
import { buildTrack, type NoteSpec } from './songBuilder';
import type { SongTrack } from '../types/piano';

// ===== BACH: TWO-PART INVENTION NO. 1 =====
const bachInvention1Specs: NoteSpec[] = [
  ['C4', 0, 0.5, 'R', 1], ['D4', 0.5, 0.5, 'R', 2], ['E4', 1, 0.5, 'R', 3], ['F4', 1.5, 0.5, 'R', 4],
  ['D4', 2, 0.5, 'R', 2], ['E4', 2.5, 0.5, 'R', 3], ['C4', 3, 1, 'R', 1], ['G4', 4, 1, 'R', 5], ['C5', 5, 1, 'R', 5],
  ['C3', 2, 0.5, 'L', 5], ['D3', 2.5, 0.5, 'L', 4], ['E3', 3, 0.5, 'L', 3], ['F3', 3.5, 0.5, 'L', 2],
  ['D3', 4, 0.5, 'L', 4], ['E3', 4.5, 0.5, 'L', 3], ['C3', 5, 1, 'L', 5], ['G3', 6, 1, 'L', 1],
  ['B4', 6, 1, 'R', 4], ['C5', 7, 1, 'R', 5], ['D5', 8, 1, 'R', 5], ['G4', 9, 1, 'R', 2],
  ['G3', 8, 0.5, 'L', 5], ['A3', 8.5, 0.5, 'L', 4], ['B3', 9, 0.5, 'L', 3], ['C4', 9.5, 0.5, 'L', 2],
  ['A3', 10, 0.5, 'L', 4], ['B3', 10.5, 0.5, 'L', 3], ['G3', 11, 2, 'L', 5], ['G4', 11, 2, 'R', 1], ['B4', 11, 2, 'R', 3], ['D5', 11, 2, 'R', 5],
];

// ===== VIVALDI: SPRING (THE FOUR SEASONS) =====
const vivaldiSpringSpecs: NoteSpec[] = [
  ['E4', 0, 1, 'R', 1], ['G#4', 1, 1, 'R', 3], ['G#4', 2, 1, 'R', 3], ['G#4', 3, 1, 'R', 3],
  ['E3', 1, 3, 'L', 5], ['B3', 1, 3, 'L', 1],
  ['F#4', 4, 0.5, 'R', 2], ['E4', 4.5, 0.5, 'R', 1], ['B4', 5, 2.5, 'R', 5], ['B2', 5, 3, 'L', 5], ['F#3', 5, 3, 'L', 1],
  ['B4', 7.5, 0.5, 'R', 5], ['A4', 8, 0.5, 'R', 4], ['G#4', 8.5, 0.5, 'R', 3], ['G#4', 9, 1, 'R', 3], ['G#4', 10, 1, 'R', 3],
  ['F#4', 11, 0.5, 'R', 2], ['E4', 11.5, 0.5, 'R', 1], ['B4', 12, 2, 'R', 5], ['E3', 9, 3, 'L', 5], ['B3', 12, 2, 'L', 1],
  ['A4', 14, 0.5, 'R', 4], ['G#4', 14.5, 0.5, 'R', 3], ['F#4', 15, 1, 'R', 2], ['E4', 16, 2, 'R', 1],
  ['E3', 16, 2, 'L', 5], ['G#3', 16, 2, 'L', 3], ['B3', 16, 2, 'L', 1],
];

// ===== TCHAIKOVSKY: SWAN LAKE THEME =====
const swanLakeSpecs: NoteSpec[] = [
  ['F#5', 0, 2, 'R', 5], ['B2', 0, 2, 'L', 5], ['F#3', 0, 2, 'L', 1],
  ['B4', 2, 0.5, 'R', 1], ['C#5', 2.5, 0.5, 'R', 2], ['D5', 3, 0.5, 'R', 3], ['E5', 3.5, 0.5, 'R', 4],
  ['F#5', 4, 1.5, 'R', 5], ['D5', 5.5, 0.5, 'R', 3], ['F#5', 6, 1.5, 'R', 5], ['D5', 7.5, 0.5, 'R', 3],
  ['B2', 4, 4, 'L', 5], ['D3', 4, 4, 'L', 3], ['F#3', 4, 4, 'L', 1],
  ['F#5', 8, 1.5, 'R', 5], ['B4', 9.5, 0.5, 'R', 1], ['D5', 10, 1, 'R', 3], ['B4', 11, 1, 'R', 1],
  ['G4', 12, 1.5, 'R', 1], ['D5', 13.5, 0.5, 'R', 4], ['B4', 14, 2, 'R', 2],
  ['G2', 12, 2, 'L', 5], ['D3', 12, 2, 'L', 1], ['B2', 14, 2, 'L', 5], ['F#3', 14, 2, 'L', 1],
];

// ===== SCHUBERT: AVE MARIA THEME =====
const aveMariaSpecs: NoteSpec[] = [
  ['Bb4', 0, 2, 'R', 3], ['Bb2', 0, 2, 'L', 5], ['F3', 0, 2, 'L', 2], ['Bb3', 0, 2, 'L', 1],
  ['A4', 2, 0.5, 'R', 2], ['Bb4', 2.5, 0.5, 'R', 3], ['D5', 3, 1.5, 'R', 5], ['C5', 4.5, 0.5, 'R', 4], ['Bb4', 5, 2, 'R', 3],
  ['F2', 3, 2, 'L', 5], ['C3', 3, 2, 'L', 1], ['Bb2', 5, 2, 'L', 5], ['F3', 5, 2, 'L', 1],
  ['C5', 7, 1, 'R', 4], ['C5', 8, 1, 'R', 4], ['C5', 9, 0.5, 'R', 4], ['D5', 9.5, 0.5, 'R', 5], ['C5', 10, 1, 'R', 4], ['Bb4', 11, 1, 'R', 3],
  ['A4', 12, 2, 'R', 2], ['F2', 8, 4, 'L', 5], ['C3', 8, 4, 'L', 1], ['Bb2', 14, 2, 'L', 5], ['F3', 14, 2, 'L', 1], ['Bb4', 14, 2, 'R', 3],
];

// ===== MOZART: EINE KLEINE NACHTMUSIK =====
const eineKleineSpecs: NoteSpec[] = [
  ['G4', 0, 1.5, 'R', 3], ['G3', 0, 1.5, 'L', 5], ['D4', 1.5, 0.5, 'R', 1], ['G4', 2, 1.5, 'R', 3], ['D4', 3.5, 0.5, 'R', 1],
  ['G4', 4, 0.5, 'R', 1], ['D4', 4.5, 0.5, 'R', 1], ['G4', 5, 0.5, 'R', 2], ['B4', 5.5, 0.5, 'R', 3], ['D5', 6, 2, 'R', 5],
  ['G3', 4, 4, 'L', 5], ['B3', 4, 4, 'L', 3], ['D4', 4, 4, 'L', 1],
  ['C5', 8, 1.5, 'R', 4], ['A4', 9.5, 0.5, 'R', 2], ['C5', 10, 1.5, 'R', 4], ['A4', 11.5, 0.5, 'R', 2],
  ['C5', 12, 0.5, 'R', 4], ['A4', 12.5, 0.5, 'R', 2], ['F#4', 13, 0.5, 'R', 1], ['A4', 13.5, 0.5, 'R', 2], ['D4', 14, 2, 'R', 1],
  ['D3', 8, 4, 'L', 5], ['F#3', 12, 4, 'L', 3], ['A3', 12, 4, 'L', 1],
];

// ===== HANDEL: SARABANDE IN D MINOR =====
const handelSarabandeSpecs: NoteSpec[] = [
  ['D4', 0, 1, 'R', 1], ['F4', 0, 1, 'R', 2], ['A4', 0, 1, 'R', 4], ['D3', 0, 3, 'L', 5],
  ['D4', 1, 1.5, 'R', 1], ['F4', 1, 1.5, 'R', 2], ['A4', 1, 1.5, 'R', 4], ['G4', 2.5, 0.5, 'R', 3],
  ['C#4', 3, 1, 'R', 1], ['E4', 3, 1, 'R', 2], ['A4', 3, 1, 'R', 5], ['A2', 3, 3, 'L', 5],
  ['A4', 4, 2, 'R', 5], ['D4', 6, 1, 'R', 1], ['F4', 6, 1, 'R', 2], ['Bb4', 6, 1, 'R', 5], ['Bb2', 6, 3, 'L', 5],
  ['A4', 7, 2, 'R', 4], ['G4', 9, 1, 'R', 3], ['F4', 10, 1, 'R', 2], ['E4', 11, 1, 'R', 1], ['A2', 9, 3, 'L', 5],
  ['D4', 12, 3, 'R', 1], ['F4', 12, 3, 'R', 3], ['A4', 12, 3, 'R', 5], ['D3', 12, 3, 'L', 5], ['A3', 12, 3, 'L', 1],
];

// ===== OFFENBACH: CAN-CAN (GALOP INFERNAL) =====
const canCanSpecs: NoteSpec[] = [
  ['D4', 0, 2, 'R', 1], ['D3', 0, 1, 'L', 5], ['A3', 1, 1, 'L', 1],
  ['E4', 2, 0.5, 'R', 2], ['G4', 2.5, 0.5, 'R', 4], ['F#4', 3, 0.5, 'R', 3], ['E4', 3.5, 0.5, 'R', 2],
  ['A4', 4, 1, 'R', 5], ['A4', 5, 1, 'R', 5], ['D3', 4, 1, 'L', 5], ['A3', 5, 1, 'L', 1],
  ['A4', 6, 0.5, 'R', 4], ['B4', 6.5, 0.5, 'R', 5], ['F#4', 7, 0.5, 'R', 2], ['G4', 7.5, 0.5, 'R', 3],
  ['E4', 8, 1, 'R', 1], ['E4', 9, 1, 'R', 1], ['A2', 8, 1, 'L', 5], ['E3', 9, 1, 'L', 1],
  ['E4', 10, 0.5, 'R', 1], ['G4', 10.5, 0.5, 'R', 3], ['F#4', 11, 0.5, 'R', 2], ['E4', 11.5, 0.5, 'R', 1],
  ['D4', 12, 2, 'R', 1], ['D3', 12, 2, 'L', 5], ['F#3', 12, 2, 'L', 3], ['A3', 12, 2, 'L', 1],
];

// ===== EXPORTED BAROQUE & CLASSICAL FAVORITES =====
export const CLASSICAL_ETUDES: SongTrack[] = [
  buildTrack({
    id: 'bach-invention-1',
    title: 'Invention No. 1 in C Major',
    composer: 'J. S. Bach',
    category: 'Classical',
    bpm: 96,
    keySignature: 'C Major',
    sections: [{ label: 'Subject', beat: 0 }, { label: 'Answer', beat: 6 }],
    specs: bachInvention1Specs,
  }),
  buildTrack({
    id: 'vivaldi-spring',
    title: 'Spring (The Four Seasons)',
    composer: 'Antonio Vivaldi',
    category: 'Classical',
    bpm: 112,
    keySignature: 'E Major',
    sections: [{ label: 'Allegro A', beat: 0 }, { label: 'Allegro B', beat: 8 }],
    specs: vivaldiSpringSpecs,
  }),
  buildTrack({
    id: 'tchaikovsky-swan-lake',
    title: 'Swan Lake Theme',
    composer: 'P. I. Tchaikovsky',
    category: 'Classical',
    bpm: 84,
    keySignature: 'B Minor',
    sections: [{ label: 'Theme', beat: 0 }, { label: 'Descent', beat: 8 }],
    specs: swanLakeSpecs,
  }),
  buildTrack({
    id: 'schubert-ave-maria',
    title: 'Ave Maria (Theme)',
    composer: 'Franz Schubert',
    category: 'Classical',
    bpm: 66,
    keySignature: 'Bb Major',
    sections: [{ label: 'Opening', beat: 0 }, { label: 'Refrain', beat: 7 }],
    specs: aveMariaSpecs,
  }),
  buildTrack({
    id: 'mozart-eine-kleine',
    title: 'Eine Kleine Nachtmusik',
    composer: 'W. A. Mozart',
    category: 'Classical',
    bpm: 118,
    keySignature: 'G Major',
    sections: [{ label: 'Fanfare', beat: 0 }, { label: 'Answer', beat: 8 }],
    specs: eineKleineSpecs,
  }),
  buildTrack({
    id: 'handel-sarabande',
    title: 'Sarabande in D Minor',
    composer: 'G. F. Handel',
    category: 'Classical',
    bpm: 68,
    keySignature: 'D Minor',
    sections: [{ label: 'Chords A', beat: 0 }, { label: 'Cadence', beat: 6 }],
    specs: handelSarabandeSpecs,
  }),
  buildTrack({
    id: 'offenbach-can-can',
    title: 'Can-Can (Galop Infernal)',
    composer: 'Jacques Offenbach',
    category: 'Classical',
    bpm: 132,
    keySignature: 'D Major',
    sections: [{ label: 'Galop A', beat: 0 }, { label: 'Finale', beat: 8 }],
    specs: canCanSpecs,
  }),
];
