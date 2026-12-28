// made by alienGraphs | Automatic Left/Right hand split and ergonomic 1-5 piano fingering assignment
import type { FingerNumber, Hand, SongNote, SongSection } from '../types/piano';

// ===== RAW IMPORTED NOTE =====
export interface RawImportedNote {
  midi: number;
  startTime: number;
  duration: number;
  handHint?: Hand;
  fingerHint?: FingerNumber;
}

// ===== HAND SPLIT & FINGERING CONSTANTS =====
const DEFAULT_SPLIT_MIDI = 60; // Middle C (C4)
const CHORD_WINDOW_SEC = 0.045;

// ===== ERGONOMIC FINGER ASSIGNMENT =====
function assignChordFingers(notes: SongNote[], hand: Hand): void {
  const sorted = [...notes].sort((a, b) => a.midi - b.midi);
  const count = sorted.length;
  if (count === 1) return;

  if (hand === 'R') {
    const patterns: Record<number, FingerNumber[]> = {
      2: [1, 5],
      3: [1, 3, 5],
      4: [1, 2, 4, 5],
      5: [1, 2, 3, 4, 5],
    };
    const span = sorted[count - 1].midi - sorted[0].midi;
    const chosen: FingerNumber[] =
      count === 2 && span <= 4
        ? [1, 3]
        : count === 2 && span <= 7
          ? [1, 4]
          : patterns[Math.min(5, count)] ?? [1, 2, 3, 4, 5];
    sorted.forEach((n, idx) => {
      n.finger = chosen[Math.min(idx, chosen.length - 1)];
    });
  } else {
    const patterns: Record<number, FingerNumber[]> = {
      2: [5, 1],
      3: [5, 3, 1],
      4: [5, 4, 2, 1],
      5: [5, 4, 3, 2, 1],
    };
    const span = sorted[count - 1].midi - sorted[0].midi;
    const chosen: FingerNumber[] =
      count === 2 && span <= 4
        ? [3, 1]
        : count === 2 && span <= 7
          ? [4, 1]
          : patterns[Math.min(5, count)] ?? [5, 4, 3, 2, 1];
    sorted.forEach((n, idx) => {
      n.finger = chosen[Math.min(idx, chosen.length - 1)];
    });
  }
}

function assignMelodicFingers(handNotes: SongNote[], hand: Hand, preserveHints: Set<string>): void {
  let prevMidi: number | null = null;
  let prevFinger: FingerNumber = hand === 'R' ? 1 : 5;

  let i = 0;
  while (i < handNotes.length) {
    const group: SongNote[] = [handNotes[i]];
    while (
      i + 1 < handNotes.length &&
      Math.abs(handNotes[i + 1].startTime - group[0].startTime) <= CHORD_WINDOW_SEC
    ) {
      i++;
      group.push(handNotes[i]);
    }

    const allHinted = group.every((n) => preserveHints.has(n.id));
    if (!allHinted) {
      if (group.length > 1) {
        assignChordFingers(group, hand);
      } else {
        const note = group[0];
        if (!preserveHints.has(note.id)) {
          if (prevMidi === null) {
            note.finger = hand === 'R' ? 2 : 4;
          } else {
            const delta = note.midi - prevMidi;
            if (delta === 0) {
              note.finger = prevFinger;
            } else if (hand === 'R') {
              const step = Math.round(delta / 2);
              const candidate = prevFinger + step;
              if (candidate < 1) note.finger = delta < -4 ? 1 : 3;
              else if (candidate > 5) note.finger = delta > 4 ? 5 : 1;
              else note.finger = candidate as FingerNumber;
            } else {
              const step = Math.round(-delta / 2);
              const candidate = prevFinger + step;
              if (candidate < 1) note.finger = delta > 4 ? 1 : 3;
              else if (candidate > 5) note.finger = delta < -4 ? 5 : 1;
              else note.finger = candidate as FingerNumber;
            }
          }
        }
      }
    }

    const anchor = hand === 'R' ? group[group.length - 1] : group[0];
    prevMidi = anchor.midi;
    prevFinger = anchor.finger;
    i++;
  }
}

// ===== MAIN NORMALIZATION PIPELINE =====
export function assignHandsAndFingers(
  rawNotes: RawImportedNote[],
  trackIdPrefix: string
): SongNote[] {
  const valid = rawNotes
    .filter((n) => Number.isFinite(n.midi) && n.midi >= 21 && n.midi <= 108)
    .sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);

  if (valid.length === 0) return [];

  const minStart = valid[0].startTime;
  const preservedFingerIds = new Set<string>();
  const normalized: SongNote[] = valid.map((n, idx) => {
    const id = `${trackIdPrefix}_${idx + 1}`;
    const hand: Hand = n.handHint ?? (n.midi >= DEFAULT_SPLIT_MIDI ? 'R' : 'L');
    const hasValidFinger = n.fingerHint !== undefined && n.fingerHint >= 1 && n.fingerHint <= 5;
    if (hasValidFinger) preservedFingerIds.add(id);

    return {
      id,
      midi: Math.round(n.midi),
      startTime: Math.round(Math.max(0, n.startTime - minStart) * 1000) / 1000,
      duration: Math.round(Math.max(0.14, Math.min(8, n.duration)) * 1000) / 1000,
      hand,
      finger: hasValidFinger ? n.fingerHint! : hand === 'R' ? 1 : 5,
    };
  });

  // Refine split for simultaneous chords that straddle Middle C narrowly
  const rightNotes = normalized.filter((n) => n.hand === 'R');
  const leftNotes = normalized.filter((n) => n.hand === 'L');
  assignMelodicFingers(rightNotes, 'R', preservedFingerIds);
  assignMelodicFingers(leftNotes, 'L', preservedFingerIds);

  normalized.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
  return normalized;
}

// ===== AUTOMATIC SECTION MARKERS =====
export function generateAutoSections(notes: SongNote[], bpm: number): SongSection[] {
  if (notes.length === 0) return [{ label: 'Start', startTime: 0 }];
  const totalSec = notes.reduce((mx, n) => Math.max(mx, n.startTime + n.duration), 0);
  const phraseSec = Math.max(6, (60 / Math.max(40, bpm)) * 16); // 4 bars in 4/4
  const sections: SongSection[] = [];
  let idx = 1;
  for (let t = 0; t < totalSec - 1.5 && sections.length < 12; t += phraseSec) {
    sections.push({ label: idx === 1 ? 'Intro' : `Part ${idx}`, startTime: Math.round(t * 100) / 100 });
    idx++;
  }
  return sections.length > 0 ? sections : [{ label: 'Start', startTime: 0 }];
}
