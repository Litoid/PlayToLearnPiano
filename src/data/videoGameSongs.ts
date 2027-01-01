// made by alienGraphs | Public-domain retro game classics (Tetris Korobeiniki/Kalinka) and original 8-bit/16-bit adventure & platformer piano scores
import { buildTrack, type NoteSpec } from './songBuilder';
import type { SongTrack } from '../types/piano';

// ===== TETRIS THEME A — KOROBEINIKI (1861 PUBLIC DOMAIN RUSSIAN FOLK) =====
const tetrisASpecs: NoteSpec[] = [
  ['E5', 0, 1, 'R', 5], ['E3', 0, 1, 'L', 5], ['B3', 0, 1, 'L', 1],
  ['B4', 1, 0.5, 'R', 2], ['C5', 1.5, 0.5, 'R', 3],
  ['D5', 2, 1, 'R', 4], ['E3', 2, 1, 'L', 5], ['G#3', 2, 1, 'L', 2],
  ['C5', 3, 0.5, 'R', 3], ['B4', 3.5, 0.5, 'R', 2],
  ['A4', 4, 1, 'R', 1], ['A2', 4, 1, 'L', 5], ['E3', 4, 1, 'L', 1],
  ['A4', 5, 0.5, 'R', 1], ['C5', 5.5, 0.5, 'R', 3],
  ['E5', 6, 1, 'R', 5], ['A2', 6, 1, 'L', 5], ['C3', 6, 1, 'L', 3],
  ['D5', 7, 0.5, 'R', 4], ['C5', 7.5, 0.5, 'R', 3],
  ['B4', 8, 1.5, 'R', 2], ['E3', 8, 2, 'L', 5], ['G#3', 8, 2, 'L', 2],
  ['C5', 9.5, 0.5, 'R', 3],
  ['D5', 10, 1, 'R', 4], ['E3', 10, 1, 'L', 5], ['B3', 10, 1, 'L', 1],
  ['E5', 11, 1, 'R', 5],
  ['C5', 12, 1, 'R', 3], ['A2', 12, 1, 'L', 5], ['E3', 12, 1, 'L', 1],
  ['A4', 13, 1, 'R', 1],
  ['A4', 14, 2, 'R', 1], ['A2', 14, 2, 'L', 5], ['C3', 14, 2, 'L', 3], ['E3', 14, 2, 'L', 1],
  // Phrase B
  ['D5', 16.5, 1, 'R', 4], ['D3', 16, 2, 'L', 5], ['A3', 16, 2, 'L', 1],
  ['F5', 17.5, 0.5, 'R', 5],
  ['A5', 18, 1, 'R', 5], ['D3', 18, 1, 'L', 5], ['F3', 18, 1, 'L', 3],
  ['G5', 19, 0.5, 'R', 4], ['F5', 19.5, 0.5, 'R', 3],
  ['E5', 20, 1.5, 'R', 3], ['C3', 20, 2, 'L', 5], ['G3', 20, 2, 'L', 1],
  ['C5', 21.5, 0.5, 'R', 1],
  ['E5', 22, 1, 'R', 5], ['C3', 22, 1, 'L', 5], ['E3', 22, 1, 'L', 3],
  ['D5', 23, 0.5, 'R', 4], ['C5', 23.5, 0.5, 'R', 3],
  ['B4', 24, 1, 'R', 2], ['E3', 24, 2, 'L', 5], ['G#3', 24, 2, 'L', 2],
  ['B4', 25, 0.5, 'R', 2], ['C5', 25.5, 0.5, 'R', 3],
  ['D5', 26, 1, 'R', 4], ['E3', 26, 1, 'L', 5], ['B3', 26, 1, 'L', 1],
  ['E5', 27, 1, 'R', 5],
  ['C5', 28, 1, 'R', 3], ['A2', 28, 1, 'L', 5], ['E3', 28, 1, 'L', 1],
  ['A4', 29, 1, 'R', 1],
  ['A4', 30, 2, 'R', 1], ['A2', 30, 2, 'L', 5], ['C3', 30, 2, 'L', 3], ['E3', 30, 2, 'L', 1],
];

// ===== TETRIS THEME B — KALINKA (1860 PUBLIC DOMAIN) =====
const kalinkaSpecs: NoteSpec[] = [
  ['E5', 0, 1, 'R', 5], ['A2', 0, 2, 'L', 5], ['E3', 0, 2, 'L', 1],
  ['D5', 1, 0.5, 'R', 4], ['C5', 1.5, 0.5, 'R', 3],
  ['B4', 2, 0.5, 'R', 2], ['C5', 2.5, 0.5, 'R', 3], ['D5', 3, 0.5, 'R', 4], ['B4', 3.5, 0.5, 'R', 2],
  ['C5', 4, 1, 'R', 3], ['C3', 4, 2, 'L', 5], ['G3', 4, 2, 'L', 1],
  ['A4', 5, 1, 'R', 1],
  ['E5', 6, 1, 'R', 5], ['E3', 6, 2, 'L', 5], ['G#3', 6, 2, 'L', 2],
  ['D5', 7, 0.5, 'R', 4], ['C5', 7.5, 0.5, 'R', 3],
  ['B4', 8, 1, 'R', 2], ['E3', 8, 2, 'L', 5], ['B3', 8, 2, 'L', 1],
  ['C5', 9, 0.5, 'R', 3], ['D5', 9.5, 0.5, 'R', 4],
  ['E5', 10, 1, 'R', 5], ['A2', 10, 2, 'L', 5], ['E3', 10, 2, 'L', 1],
  ['C5', 11, 1, 'R', 3],
  ['B4', 12, 1, 'R', 2], ['E3', 12, 2, 'L', 5], ['G#3', 12, 2, 'L', 2],
  ['G#4', 13, 1, 'R', 1],
  ['A4', 14, 2, 'R', 2], ['A2', 14, 2, 'L', 5], ['C3', 14, 2, 'L', 3], ['E3', 14, 2, 'L', 1],
];

// ===== DREAMLAND CLOUD HOP (ORIGINAL KIRBY-STYLE BOUNCY PLATFORMER) =====
const dreamlandSpecs: NoteSpec[] = [
  ['C5', 0, 0.5, 'R', 3], ['C3', 0, 1, 'L', 5], ['G3', 0, 1, 'L', 1],
  ['E5', 0.5, 0.5, 'R', 5], ['D5', 1, 0.5, 'R', 4], ['C5', 1.5, 0.5, 'R', 3],
  ['G4', 2, 1, 'R', 1], ['E3', 2, 1, 'L', 3], ['G3', 2, 1, 'L', 1],
  ['A4', 3, 0.5, 'R', 2], ['B4', 3.5, 0.5, 'R', 3],
  ['C5', 4, 0.5, 'R', 4], ['F3', 4, 2, 'L', 2], ['C4', 4, 2, 'L', 1],
  ['D5', 4.5, 0.5, 'R', 5], ['C5', 5, 0.5, 'R', 4], ['A4', 5.5, 0.5, 'R', 2],
  ['G4', 6, 1.5, 'R', 1], ['C3', 6, 2, 'L', 5], ['G3', 6, 2, 'L', 1],
  ['E4', 7.5, 0.5, 'R', 1],
  ['F4', 8, 0.5, 'R', 2], ['F3', 8, 1, 'L', 2], ['A3', 8, 1, 'L', 1],
  ['A4', 8.5, 0.5, 'R', 4], ['G4', 9, 0.5, 'R', 3], ['F4', 9.5, 0.5, 'R', 2],
  ['E4', 10, 1, 'R', 1], ['C3', 10, 2, 'L', 5], ['G3', 10, 2, 'L', 1],
  ['G4', 11, 1, 'R', 3],
  ['A4', 12, 0.5, 'R', 4], ['G2', 12, 2, 'L', 5], ['D3', 12, 2, 'L', 2],
  ['B4', 12.5, 0.5, 'R', 5], ['G4', 13, 0.5, 'R', 3], ['D4', 13.5, 0.5, 'R', 1],
  ['C5', 14, 2, 'R', 5], ['C3', 14, 2, 'L', 5], ['E3', 14, 2, 'L', 3], ['G3', 14, 2, 'L', 1],
];

// ===== HERO'S OVERWORLD QUEST (ORIGINAL ZELDA-STYLE ADVENTURE MARCH) =====
const overworldSpecs: NoteSpec[] = [
  ['D4', 0, 1.5, 'R', 1], ['D3', 0, 2, 'L', 5], ['A3', 0, 2, 'L', 1],
  ['A4', 1.5, 0.5, 'R', 4],
  ['A4', 2, 0.5, 'R', 4], ['Bb4', 2.5, 0.5, 'R', 5], ['C5', 3, 0.5, 'R', 5], ['D5', 3.5, 0.5, 'R', 5],
  ['A4', 4, 2, 'R', 3], ['F3', 4, 2, 'L', 3], ['C4', 4, 2, 'L', 1],
  ['G4', 6, 0.5, 'R', 2], ['A4', 6.5, 0.5, 'R', 3], ['Bb4', 7, 1, 'R', 4], ['Bb2', 7, 1, 'L', 5],
  ['A4', 8, 1.5, 'R', 3], ['C3', 8, 2, 'L', 5], ['G3', 8, 2, 'L', 1],
  ['G4', 9.5, 0.5, 'R', 2],
  ['F4', 10, 1, 'R', 1], ['D3', 10, 2, 'L', 5], ['A3', 10, 2, 'L', 1],
  ['E4', 11, 1, 'R', 1],
  ['F4', 12, 1, 'R', 2], ['Bb2', 12, 2, 'L', 5], ['F3', 12, 2, 'L', 1],
  ['G4', 13, 0.5, 'R', 3], ['A4', 13.5, 0.5, 'R', 4],
  ['D5', 14, 2, 'R', 5], ['D3', 14, 2, 'L', 5], ['F3', 14, 2, 'L', 3], ['A3', 14, 2, 'L', 1],
];

// ===== FAIRY SANCTUARY ARPEGGIO (ORIGINAL FANTASY HARP BALLAD) =====
const fairySanctuarySpecs: NoteSpec[] = [
  ['B4', 0, 0.5, 'R', 4], ['G3', 0, 2, 'L', 5], ['D4', 0, 2, 'L', 1],
  ['G4', 0.5, 0.5, 'R', 2], ['D4', 1, 0.5, 'R', 1], ['G4', 1.5, 0.5, 'R', 2],
  ['C5', 2, 0.5, 'R', 5], ['E3', 2, 2, 'L', 5], ['B3', 2, 2, 'L', 1],
  ['G4', 2.5, 0.5, 'R', 2], ['E4', 3, 0.5, 'R', 1], ['G4', 3.5, 0.5, 'R', 2],
  ['A4', 4, 0.5, 'R', 4], ['C3', 4, 2, 'L', 5], ['G3', 4, 2, 'L', 1],
  ['E4', 4.5, 0.5, 'R', 2], ['C4', 5, 0.5, 'R', 1], ['E4', 5.5, 0.5, 'R', 2],
  ['F#4', 6, 0.5, 'R', 3], ['D3', 6, 2, 'L', 5], ['A3', 6, 2, 'L', 1],
  ['D4', 6.5, 0.5, 'R', 1], ['A4', 7, 1, 'R', 5],
  ['B4', 8, 0.5, 'R', 4], ['G3', 8, 2, 'L', 5], ['D4', 8, 2, 'L', 1],
  ['D5', 8.5, 0.5, 'R', 5], ['B4', 9, 0.5, 'R', 4], ['G4', 9.5, 0.5, 'R', 2],
  ['A4', 10, 0.5, 'R', 3], ['C3', 10, 2, 'L', 5], ['G3', 10, 2, 'L', 1],
  ['C5', 10.5, 0.5, 'R', 5], ['A4', 11, 0.5, 'R', 3], ['E4', 11.5, 0.5, 'R', 1],
  ['G4', 12, 2, 'R', 2], ['D3', 12, 2, 'L', 5], ['A3', 12, 2, 'L', 1], ['F#4', 12, 2, 'R', 1],
  ['G4', 14, 2, 'R', 3], ['G2', 14, 2, 'L', 5], ['D3', 14, 2, 'L', 2], ['B3', 14, 2, 'L', 1],
];

// ===== 8-BIT STARLIGHT CASTLE (ORIGINAL RETRO DUNGEON THEME) =====
const starlightCastleSpecs: NoteSpec[] = [
  ['E4', 0, 0.5, 'R', 1], ['E3', 0, 2, 'L', 5], ['B3', 0, 2, 'L', 1],
  ['G4', 0.5, 0.5, 'R', 2], ['B4', 1, 0.5, 'R', 4], ['E5', 1.5, 0.5, 'R', 5],
  ['D5', 2, 1, 'R', 4], ['D3', 2, 2, 'L', 5], ['A3', 2, 2, 'L', 1],
  ['C5', 3, 0.5, 'R', 3], ['B4', 3.5, 0.5, 'R', 2],
  ['C5', 4, 1, 'R', 3], ['C3', 4, 2, 'L', 5], ['G3', 4, 2, 'L', 1],
  ['A4', 5, 1, 'R', 1],
  ['B4', 6, 1.5, 'R', 2], ['B2', 6, 2, 'L', 5], ['F#3', 6, 2, 'L', 2],
  ['G4', 7.5, 0.5, 'R', 1],
  ['A4', 8, 0.5, 'R', 2], ['A2', 8, 2, 'L', 5], ['E3', 8, 2, 'L', 1],
  ['C5', 8.5, 0.5, 'R', 4], ['B4', 9, 0.5, 'R', 3], ['A4', 9.5, 0.5, 'R', 2],
  ['G4', 10, 1, 'R', 1], ['E3', 10, 2, 'L', 5], ['B3', 10, 2, 'L', 1],
  ['F#4', 11, 1, 'R', 1],
  ['G4', 12, 0.5, 'R', 2], ['B2', 12, 2, 'L', 5], ['F#3', 12, 2, 'L', 2],
  ['A4', 12.5, 0.5, 'R', 3], ['B4', 13, 0.5, 'R', 4], ['D#4', 13.5, 0.5, 'R', 1],
  ['E4', 14, 2, 'R', 1], ['E2', 14, 2, 'L', 5], ['B2', 14, 2, 'L', 2], ['E3', 14, 2, 'L', 1],
];

// ===== EMERALD MEADOW OCARINA (ORIGINAL PASTORAL ADVENTURE WALTZ) =====
const emeraldOcarinaSpecs: NoteSpec[] = [
  ['E5', 0, 1, 'R', 4], ['C3', 0, 3, 'L', 5], ['G3', 0, 3, 'L', 1],
  ['G5', 1, 1, 'R', 5], ['C5', 2, 1, 'R', 2],
  ['D5', 3, 1.5, 'R', 3], ['G2', 3, 3, 'L', 5], ['D3', 3, 3, 'L', 2],
  ['E5', 4.5, 0.5, 'R', 4], ['D5', 5, 1, 'R', 3],
  ['C5', 6, 1, 'R', 2], ['A2', 6, 3, 'L', 5], ['E3', 6, 3, 'L', 1],
  ['A4', 7, 1, 'R', 1], ['E5', 8, 1, 'R', 5],
  ['D5', 9, 2, 'R', 4], ['G2', 9, 3, 'L', 5], ['D3', 9, 3, 'L', 2], ['B3', 9, 3, 'L', 1],
  ['B4', 11, 1, 'R', 2],
  ['C5', 12, 1, 'R', 3], ['F3', 12, 3, 'L', 2], ['C4', 12, 3, 'L', 1],
  ['D5', 13, 1, 'R', 4], ['E5', 14, 1, 'R', 5],
  ['C5', 15, 3, 'R', 3], ['C3', 15, 3, 'L', 5], ['E3', 15, 3, 'L', 3], ['G3', 15, 3, 'L', 1],
];

// ===== EXPORTED VIDEO GAME COLLECTION =====
export const VIDEO_GAME_SONGS: SongTrack[] = [
  buildTrack({
    id: 'tetris-korobeiniki',
    title: 'Tetris Theme A (Korobeiniki)',
    composer: 'Traditional Folk (1861) • Game Boy Classic',
    category: 'Video Games',
    bpm: 138,
    keySignature: 'A Minor',
    sections: [{ label: 'Theme A', beat: 0 }, { label: 'Bridge B', beat: 16 }],
    specs: tetrisASpecs,
  }),
  buildTrack({
    id: 'tetris-kalinka',
    title: 'Tetris Theme B (Kalinka)',
    composer: 'Ivan Larionov (1860) • Retro Classic',
    category: 'Video Games',
    bpm: 128,
    keySignature: 'A Minor',
    sections: [{ label: 'Verse', beat: 0 }, { label: 'Chorus', beat: 8 }],
    specs: kalinkaSpecs,
  }),
  buildTrack({
    id: 'dreamland-cloud-hop',
    title: 'Dreamland Cloud Hop',
    composer: 'Pianator Retro (Kirby-Style Platformer)',
    category: 'Video Games',
    bpm: 136,
    keySignature: 'C Major',
    sections: [{ label: 'Breeze A', beat: 0 }, { label: 'Bounce B', beat: 8 }],
    specs: dreamlandSpecs,
  }),
  buildTrack({
    id: 'heros-overworld-quest',
    title: "Hero's Overworld Quest",
    composer: 'Pianator Retro (Zelda-Style Adventure)',
    category: 'Video Games',
    bpm: 124,
    keySignature: 'D Minor',
    sections: [{ label: 'Fanfare', beat: 0 }, { label: 'Journey', beat: 8 }],
    specs: overworldSpecs,
  }),
  buildTrack({
    id: 'fairy-sanctuary-arpeggio',
    title: 'Fairy Sanctuary Arpeggio',
    composer: 'Pianator Retro (Fantasy Fountain Style)',
    category: 'Video Games',
    bpm: 104,
    keySignature: 'G Major',
    sections: [{ label: 'Shimmer A', beat: 0 }, { label: 'Cadence B', beat: 8 }],
    specs: fairySanctuarySpecs,
  }),
  buildTrack({
    id: 'starlight-castle-8bit',
    title: '8-Bit Starlight Castle',
    composer: 'Pianator Retro (16-Bit RPG Castle)',
    category: 'Video Games',
    bpm: 132,
    keySignature: 'E Minor',
    sections: [{ label: 'Corridor', beat: 0 }, { label: 'Ascent', beat: 8 }],
    specs: starlightCastleSpecs,
  }),
  buildTrack({
    id: 'emerald-meadow-ocarina',
    title: 'Emerald Meadow Ocarina',
    composer: 'Pianator Retro (Pastoral Waltz)',
    category: 'Video Games',
    bpm: 112,
    keySignature: 'C Major',
    sections: [{ label: 'Meadow A', beat: 0 }, { label: 'Refrain', beat: 9 }],
    specs: emeraldOcarinaSpecs,
  }),
];
