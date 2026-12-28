// made by alienGraphs | Adaptive Easy/Medium/Hard song arrangement and auto-fingering engine
import type { Difficulty, FingerNumber, Hand, HandFilter, SongNote } from '../types/piano';

// ===== CONSTANTS =====
const CLUSTER_EPSILON = 0.045; // 45ms simultaneous chord grouping window

// ===== GROUPING HELPERS =====
function groupByStartTime(notes: SongNote[]): SongNote[][] {
  const sorted = [...notes].sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
  const groups: SongNote[][] = [];
  for (const note of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(note.startTime - last[0].startTime) <= CLUSTER_EPSILON) {
      last.push(note);
    } else {
      groups.push([note]);
    }
  }
  return groups;
}

// ===== AUTO-FINGERING GENERATOR =====
export function assignAutoFingers(notes: SongNote[]): SongNote[] {
  const byHand: Record<Hand, SongNote[]> = { L: [], R: [] };
  for (const n of notes) byHand[n.hand].push({ ...n });

  for (const hand of ['L', 'R'] as Hand[]) {
    const list = byHand[hand].sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
    const groups = groupByStartTime(list);
    let anchorMidi = hand === 'R' ? 60 : 55;

    for (const group of groups) {
      if (group.length > 1) {
        // Spread chord fingers ergonomically
        const ordered = [...group].sort((a, b) => (hand === 'R' ? a.midi - b.midi : b.midi - a.midi));
        const chordFingers: FingerNumber[] =
          ordered.length === 2 ? [1, 3] : ordered.length === 3 ? [1, 3, 5] : [1, 2, 3, 5];
        ordered.forEach((note, idx) => {
          note.finger = chordFingers[Math.min(idx, chordFingers.length - 1)];
        });
        anchorMidi = hand === 'R' ? ordered[0].midi : ordered[0].midi;
      } else {
        const note = group[0];
        const delta = hand === 'R' ? note.midi - anchorMidi : anchorMidi - note.midi;
        if (delta < 0 || delta > 8) {
          anchorMidi = hand === 'R' ? note.midi - 2 : note.midi + 2;
        }
        const offset = hand === 'R' ? note.midi - anchorMidi : anchorMidi - note.midi;
        const rawFinger = Math.max(1, Math.min(5, Math.round(offset / 2) + 1));
        note.finger = rawFinger as FingerNumber;
      }
    }
  }

  return [...byHand.L, ...byHand.R].sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
}

// ===== ADAPTIVE DIFFICULTY ENGINE =====
export function adaptSongNotes(
  rawNotes: SongNote[],
  difficulty: Difficulty,
  handFilter: HandFilter
): SongNote[] {
  const groups = groupByStartTime(rawNotes);
  let adapted: SongNote[] = [];

  if (difficulty === 'hard') {
    adapted = rawNotes.map((n) => ({ ...n }));
  } else if (difficulty === 'medium') {
    // Both hands active, single note per hand, never simultaneous chords/octaves across hands
    let lastHandUsed: Hand = 'L';
    for (const group of groups) {
      const rightNotes = group.filter((n) => n.hand === 'R').sort((a, b) => b.midi - a.midi);
      const leftNotes = group.filter((n) => n.hand === 'L').sort((a, b) => a.midi - b.midi);

      if (rightNotes.length > 0 && leftNotes.length > 0) {
        // Alternate cleanly so player uses both hands without simultaneous two-hand chords
        const pick = lastHandUsed === 'L' ? rightNotes[0] : leftNotes[0];
        adapted.push({ ...pick });
        lastHandUsed = pick.hand;
      } else if (rightNotes.length > 0) {
        adapted.push({ ...rightNotes[0] });
        lastHandUsed = 'R';
      } else if (leftNotes.length > 0) {
        adapted.push({ ...leftNotes[0] });
        lastHandUsed = 'L';
      }
    }
  } else {
    // Easy: few keys, simplified single-note right-hand melody focused in an approachable 1-octave core
    for (const group of groups) {
      const rightNotes = group.filter((n) => n.hand === 'R').sort((a, b) => b.midi - a.midi);
      const pick = rightNotes[0] ?? group[group.length - 1];
      let midi = pick.midi;
      while (midi < 60) midi += 12;
      while (midi > 74) midi -= 12;
      adapted.push({
        ...pick,
        midi,
        hand: 'R',
      });
    }
    adapted = assignAutoFingers(adapted);
  }

  // Apply hand filter after difficulty arrangement (skip filtering Easy to Left if it only has Right unless explicitly requested)
  if (handFilter !== 'both') {
    const filtered = adapted.filter((n) => n.hand === handFilter);
    if (filtered.length > 0) adapted = filtered;
  }

  return adapted.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
}

export function getSongDuration(notes: SongNote[]): number {
  let maxEnd = 4;
  for (const n of notes) {
    const end = n.startTime + n.duration;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd + 1.0;
}
