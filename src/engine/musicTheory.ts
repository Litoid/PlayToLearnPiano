// made by alienGraphs | Music theory helpers, Red/Blue 1-5 finger gradients, and keyboard layout
import type { FingerNumber, Hand, SongNote } from '../types/piano';

// ===== CONSTANTS =====
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const BLACK_KEY_OFFSETS = new Set([1, 3, 6, 8, 10]);

export interface FingerVisualStyle {
  fill: string;
  fillTop: string;
  border: string;
  glow: string;
  text: string;
  label: string;
}

// Left Hand = Red gradient (1 Thumb brightest pure red -> 5 Pinky darkest deep red)
const LEFT_HAND_PALETTE: Record<FingerNumber, FingerVisualStyle> = {
  1: { fill: '#ff3b4e', fillTop: '#ff6b7a', border: '#ffb3bb', glow: 'rgba(255, 59, 78, 0.72)', text: '#ffffff', label: 'L1 Thumb' },
  2: { fill: '#e02438', fillTop: '#f24b5c', border: '#ff9aa4', glow: 'rgba(224, 36, 56, 0.68)', text: '#ffffff', label: 'L2 Index' },
  3: { fill: '#b91629', fillTop: '#d62b3e', border: '#ff8591', glow: 'rgba(185, 22, 41, 0.64)', text: '#ffffff', label: 'L3 Middle' },
  4: { fill: '#8e0e1e', fillTop: '#ac1b2c', border: '#f57380', glow: 'rgba(142, 14, 30, 0.62)', text: '#ffffff', label: 'L4 Ring' },
  5: { fill: '#630814', fillTop: '#801020', border: '#ef6372', glow: 'rgba(99, 8, 20, 0.65)', text: '#ffffff', label: 'L5 Pinky' },
};

// Right Hand = Blue gradient (1 Thumb brightest pure blue -> 5 Pinky darkest deep blue)
const RIGHT_HAND_PALETTE: Record<FingerNumber, FingerVisualStyle> = {
  1: { fill: '#38bdf8', fillTop: '#7dd3fc', border: '#bae6fd', glow: 'rgba(56, 189, 248, 0.75)', text: '#061526', label: 'R1 Thumb' },
  2: { fill: '#2491f0', fillTop: '#56aef7', border: '#9fd0ff', glow: 'rgba(36, 145, 240, 0.7)', text: '#ffffff', label: 'R2 Index' },
  3: { fill: '#1968cf', fillTop: '#3684e5', border: '#87beff', glow: 'rgba(25, 104, 207, 0.66)', text: '#ffffff', label: 'R3 Middle' },
  4: { fill: '#14459c', fillTop: '#245cc0', border: '#75aeff', glow: 'rgba(20, 69, 156, 0.64)', text: '#ffffff', label: 'R4 Ring' },
  5: { fill: '#0e2869', fillTop: '#193b8f', border: '#66a0ff', glow: 'rgba(14, 40, 105, 0.68)', text: '#ffffff', label: 'R5 Pinky' },
};

// ===== FINGER COLORS =====
export function getFingerStyle(hand: Hand, finger: FingerNumber): FingerVisualStyle {
  return hand === 'L' ? LEFT_HAND_PALETTE[finger] : RIGHT_HAND_PALETTE[finger];
}

export function getAllFingerLegend(): Array<{ hand: Hand; finger: FingerNumber; style: FingerVisualStyle }> {
  const fingers: FingerNumber[] = [1, 2, 3, 4, 5];
  return [
    ...fingers.map((finger) => ({ hand: 'L' as Hand, finger, style: LEFT_HAND_PALETTE[finger] })),
    ...fingers.map((finger) => ({ hand: 'R' as Hand, finger, style: RIGHT_HAND_PALETTE[finger] })),
  ];
}

// ===== MIDI & FREQUENCY HELPERS =====
export function isBlackKey(midi: number): boolean {
  const semitone = ((midi % 12) + 12) % 12;
  return BLACK_KEY_OFFSETS.has(semitone);
}

export function midiToShortName(midi: number): string {
  const semitone = ((midi % 12) + 12) % 12;
  return NOTE_NAMES[semitone];
}

export function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${midiToShortName(midi)}${octave}`;
}

export function midiToFreq(midi: number, centsOffset = 0): number {
  const adjustedMidi = midi + centsOffset / 100;
  return 440 * Math.pow(2, (adjustedMidi - 69) / 12);
}

export function freqToMidiFloat(freq: number, centsOffset = 0): number {
  if (freq <= 0) return -1;
  const rawMidi = 69 + 12 * Math.log2(freq / 440);
  return rawMidi - centsOffset / 100;
}

export function noteNameToMidi(name: string): number {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(name.trim());
  if (!match) return 60;
  const baseMap: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let semitone = baseMap[match[1]];
  if (match[2] === '#') semitone += 1;
  if (match[2] === 'b') semitone -= 1;
  const octave = Number(match[3]);
  return (octave + 1) * 12 + semitone;
}

// ===== KEYBOARD LAYOUT & AUTO-ZOOM =====
export interface KeyGeometry {
  midi: number;
  isBlack: boolean;
  x: number;
  width: number;
  label: string;
}

export const FULL_PIANO_MIN = 21; // A0 (88-key upright piano lowest key)
export const FULL_PIANO_MAX = 108; // C8 (88-key upright piano highest key)

export function computeVisibleRange(notes: SongNote[], minWhiteKeys = 18): [number, number] {
  if (notes.length === 0) return [48, 84]; // C3 to C6 default
  let minMidi = FULL_PIANO_MAX;
  let maxMidi = FULL_PIANO_MIN;
  for (const n of notes) {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  }
  return expandMidiRange(minMidi, maxMidi, minWhiteKeys);
}

export function computeDynamicWindowRange(
  notes: SongNote[],
  playheadSec: number,
  lookaheadSec = 6.0,
  minWhiteKeys = 16
): [number, number] {
  const windowNotes = notes.filter(
    (n) => n.startTime + n.duration >= playheadSec - 0.8 && n.startTime <= playheadSec + lookaheadSec
  );
  if (windowNotes.length === 0) return computeVisibleRange(notes, minWhiteKeys);
  return computeVisibleRange(windowNotes, minWhiteKeys);
}

export function expandMidiRange(minMidi: number, maxMidi: number, minWhiteKeys: number): [number, number] {
  if (minWhiteKeys >= 52) return [FULL_PIANO_MIN, FULL_PIANO_MAX];
  let start = Math.max(FULL_PIANO_MIN, minMidi - 3);
  let end = Math.min(FULL_PIANO_MAX, maxMidi + 3);
  while (isBlackKey(start) && start > FULL_PIANO_MIN) start--;
  while (isBlackKey(end) && end < FULL_PIANO_MAX) end++;

  const countWhites = (a: number, b: number): number => {
    let c = 0;
    for (let m = a; m <= b; m++) if (!isBlackKey(m)) c++;
    return c;
  };

  while (countWhites(start, end) < minWhiteKeys && (start > FULL_PIANO_MIN || end < FULL_PIANO_MAX)) {
    if (start > FULL_PIANO_MIN) {
      start--;
      while (isBlackKey(start) && start > FULL_PIANO_MIN) start--;
    }
    if (countWhites(start, end) < minWhiteKeys && end < FULL_PIANO_MAX) {
      end++;
      while (isBlackKey(end) && end < FULL_PIANO_MAX) end++;
    }
  }
  return [start, end];
}

export function buildKeyLayout(minMidi: number, maxMidi: number, totalWidth: number): KeyGeometry[] {
  const whiteMidis: number[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) whiteMidis.push(m);
  }
  const whiteCount = Math.max(1, whiteMidis.length);
  const whiteW = totalWidth / whiteCount;
  const blackW = whiteW * 0.62;

  const whiteIndexByMidi = new Map<number, number>();
  whiteMidis.forEach((m, idx) => whiteIndexByMidi.set(m, idx));

  const keys: KeyGeometry[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) {
      const idx = whiteIndexByMidi.get(m) ?? 0;
      keys.push({
        midi: m,
        isBlack: false,
        x: idx * whiteW,
        width: whiteW,
        label: midiToShortName(m),
      });
    } else {
      const prevWhiteIdx = whiteIndexByMidi.get(m - 1);
      if (prevWhiteIdx !== undefined) {
        keys.push({
          midi: m,
          isBlack: true,
          x: (prevWhiteIdx + 1) * whiteW - blackW * 0.5,
          width: blackW,
          label: midiToShortName(m),
        });
      }
    }
  }
  return keys;
}
