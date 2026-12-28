// made by alienGraphs | Compact musical DSL helper for building accurate public-domain piano tracks
import { noteNameToMidi } from '../engine/musicTheory';
import type { FingerNumber, Hand, SongCategory, SongNote, SongSection, SongTrack } from '../types/piano';

// ===== TUPLE SHORTHAND =====
// [noteNameOrChord, beatStart, beatDuration, hand, finger]
export type NoteSpec = [string, number, number, Hand, FingerNumber];

// ===== TRACK BUILDER =====
export function buildTrack(config: {
  id: string;
  title: string;
  composer: string;
  category: SongCategory;
  bpm: number;
  keySignature: string;
  sections: Array<{ label: string; beat: number }>;
  specs: NoteSpec[];
}): SongTrack {
  const secPerBeat = 60 / config.bpm;
  const notes: SongNote[] = [];
  let idx = 1;

  for (const [pitch, beatStart, beatDur, hand, finger] of config.specs) {
    notes.push({
      id: `${config.id}_${idx++}`,
      midi: noteNameToMidi(pitch),
      startTime: Math.round(beatStart * secPerBeat * 1000) / 1000,
      duration: Math.round(Math.max(0.16, beatDur * secPerBeat * 0.92) * 1000) / 1000,
      hand,
      finger,
    });
  }

  notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
  const sections: SongSection[] = config.sections.map((s) => ({
    label: s.label,
    startTime: Math.round(s.beat * secPerBeat * 1000) / 1000,
  }));

  return {
    id: config.id,
    title: config.title,
    composer: config.composer,
    category: config.category,
    bpm: config.bpm,
    keySignature: config.keySignature,
    sections,
    notes,
  };
}
