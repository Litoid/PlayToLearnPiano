// made by alienGraphs | Real-time polyphonic chord-name, interval, and scale-degree detector
import { midiToNoteName } from './musicTheory';

// ===== TYPES =====
export interface KeyContext {
  tonicPc: number;
  isMinor: boolean;
  label: string;
}

export interface LiveChordReading {
  label: string;
  notesLabel: string;
  scaleDegree: string | null;
  isChord: boolean;
  midis: number[];
}

// ===== PITCH CLASS & CHORD TABLES =====
const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const KEY_NAME_TO_PC: Record<string, number> = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

interface ChordTemplate {
  suffix: string;
  intervals: number[];
  priority: number;
  romanCase: 'upper' | 'lower' | 'dim';
}

const CHORD_TEMPLATES: ChordTemplate[] = [
  { suffix: ' Major', intervals: [0, 4, 7], priority: 10, romanCase: 'upper' },
  { suffix: ' Minor', intervals: [0, 3, 7], priority: 10, romanCase: 'lower' },
  { suffix: '7', intervals: [0, 4, 7, 10], priority: 11, romanCase: 'upper' },
  { suffix: 'maj7', intervals: [0, 4, 7, 11], priority: 11, romanCase: 'upper' },
  { suffix: 'm7', intervals: [0, 3, 7, 10], priority: 11, romanCase: 'lower' },
  { suffix: 'dim', intervals: [0, 3, 6], priority: 9, romanCase: 'dim' },
  { suffix: 'aug', intervals: [0, 4, 8], priority: 8, romanCase: 'upper' },
  { suffix: 'sus4', intervals: [0, 5, 7], priority: 8, romanCase: 'upper' },
  { suffix: 'sus2', intervals: [0, 2, 7], priority: 7, romanCase: 'upper' },
  { suffix: 'dim7', intervals: [0, 3, 6, 9], priority: 9, romanCase: 'dim' },
  { suffix: '6', intervals: [0, 4, 7, 9], priority: 7, romanCase: 'upper' },
  { suffix: 'm6', intervals: [0, 3, 7, 9], priority: 7, romanCase: 'lower' },
];

const INTERVAL_NAMES: Record<number, string> = {
  1: 'Minor 2nd',
  2: 'Major 2nd',
  3: 'Minor 3rd',
  4: 'Major 3rd',
  5: 'Perfect 4th',
  6: 'Tritone',
  7: 'Perfect 5th',
  8: 'Minor 6th',
  9: 'Major 6th',
  10: 'Minor 7th',
  11: 'Major 7th',
};

const MAJOR_ROMAN: Record<number, string> = {
  0: 'I', 2: 'II', 4: 'III', 5: 'IV', 7: 'V', 9: 'VI', 11: 'VII',
};

const MINOR_ROMAN: Record<number, string> = {
  0: 'I', 2: 'II', 3: 'III', 5: 'IV', 7: 'V', 8: 'VI', 10: 'VII', 11: 'VII',
};

const MAJOR_DEGREE: Record<number, string> = {
  0: '1 (Tonic)', 2: '2 (Supertonic)', 4: '3 (Mediant)', 5: '4 (Subdominant)',
  7: '5 (Dominant)', 9: '6 (Submediant)', 11: '7 (Leading)',
};

const MINOR_DEGREE: Record<number, string> = {
  0: '1 (Tonic)', 2: '2 (Supertonic)', 3: 'b3 (Mediant)', 5: '4 (Subdominant)',
  7: '5 (Dominant)', 8: 'b6 (Submediant)', 10: 'b7 (Subtonic)', 11: '7 (Leading)',
};

// ===== KEY SIGNATURE PARSER =====
export function parseKeySignature(keySignature: string): KeyContext {
  const trimmed = (keySignature || 'C Major').trim();
  const match = /^([A-G][#b]?)\s*(major|minor|maj|min|m)?/i.exec(trimmed);
  if (!match) return { tonicPc: 0, isMinor: false, label: 'C Major' };
  const rawRoot = match[1].charAt(0).toUpperCase() + (match[1].slice(1) || '');
  const tonicPc = KEY_NAME_TO_PC[rawRoot] ?? 0;
  const qual = (match[2] || '').toLowerCase();
  const isMinor = qual === 'minor' || qual === 'min' || qual === 'm';
  return { tonicPc, isMinor, label: `${PC_NAMES[tonicPc]} ${isMinor ? 'Minor' : 'Major'}` };
}

// ===== SCALE DEGREE FORMATTER =====
export function formatRomanDegree(
  rootPc: number,
  romanCase: 'upper' | 'lower' | 'dim',
  suffix: string,
  keyCtx: KeyContext
): string | null {
  const rel = ((rootPc - keyCtx.tonicPc) % 12 + 12) % 12;
  const table = keyCtx.isMinor ? MINOR_ROMAN : MAJOR_ROMAN;
  const base = table[rel];
  if (!base) return null;
  let numeral = romanCase === 'lower' || romanCase === 'dim' ? base.toLowerCase() : base;
  if (romanCase === 'dim') numeral += '°';
  if (suffix === '7' || suffix === 'm7' || suffix === 'maj7') numeral += '7';
  return numeral;
}

// ===== LIVE CHORD & NOTE DETECTOR =====
export function detectLiveChord(activeMidis: Iterable<number>, keySignature = 'C Major'): LiveChordReading | null {
  const midis = [...new Set(activeMidis)]
    .filter((m) => Number.isInteger(m) && m >= 21 && m <= 108)
    .sort((a, b) => a - b);
  if (midis.length === 0) return null;

  const keyCtx = parseKeySignature(keySignature);
  const notesLabel = midis.map((m) => midiToNoteName(m)).join(' • ');
  const uniquePcs = [...new Set(midis.map((m) => ((m % 12) + 12) % 12))];

  if (uniquePcs.length === 1) {
    const pc = uniquePcs[0];
    const rel = ((pc - keyCtx.tonicPc) % 12 + 12) % 12;
    const deg = (keyCtx.isMinor ? MINOR_DEGREE : MAJOR_DEGREE)[rel] ?? null;
    const label = midis.length > 1 ? `${PC_NAMES[pc]} Octave` : midiToNoteName(midis[0]);
    return { label, notesLabel, scaleDegree: deg, isChord: false, midis };
  }

  if (uniquePcs.length === 2) {
    const bassPc = ((midis[0] % 12) + 12) % 12;
    const topPc = ((midis[midis.length - 1] % 12) + 12) % 12;
    const semi = ((topPc - bassPc) % 12 + 12) % 12;
    const interval = INTERVAL_NAMES[semi] ?? `${semi} st`;
    const deg = formatRomanDegree(bassPc, semi === 3 ? 'lower' : 'upper', '', keyCtx);
    return {
      label: `${PC_NAMES[bassPc]} + ${PC_NAMES[topPc]} (${interval})`,
      notesLabel,
      scaleDegree: deg,
      isChord: false,
      midis,
    };
  }

  // Match 3+ pitch classes against chord templates across all rotations (inversions)
  const bassPc = ((midis[0] % 12) + 12) % 12;
  let best: { rootPc: number; tpl: ChordTemplate; score: number } | null = null;

  for (const rootPc of uniquePcs) {
    const relSet = new Set(uniquePcs.map((pc) => ((pc - rootPc) % 12 + 12) % 12));
    for (const tpl of CHORD_TEMPLATES) {
      if (tpl.intervals.length !== relSet.size) continue;
      if (!tpl.intervals.every((iv) => relSet.has(iv))) continue;
      const rootBonus = rootPc === bassPc ? 3 : 0;
      const score = tpl.priority + rootBonus;
      if (!best || score > best.score) {
        best = { rootPc, tpl, score };
      }
    }
  }

  if (best) {
    const rootName = PC_NAMES[best.rootPc];
    const slash = best.rootPc !== bassPc ? `/${PC_NAMES[bassPc]}` : '';
    const label = `${rootName}${best.tpl.suffix}${slash}`;
    const scaleDegree = formatRomanDegree(best.rootPc, best.tpl.romanCase, best.tpl.suffix, keyCtx);
    return { label, notesLabel, scaleDegree, isChord: true, midis };
  }

  // Fallback for extended/voicing clusters
  const chordNames = uniquePcs.map((pc) => PC_NAMES[pc]).join('-');
  return {
    label: `Chord (${chordNames})`,
    notesLabel,
    scaleDegree: null,
    isChord: true,
    midis,
  };
}
