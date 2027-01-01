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
  minPracticeSec?: number;
}): SongTrack {
  const secPerBeat = 60 / config.bpm;
  const minSec = config.minPracticeSec ?? 28;
  const baseMaxBeat = config.specs.reduce((m, s) => Math.max(m, s[1] + s[2]), 0);
  const baseSec = baseMaxBeat * secPerBeat;
  const repeatCount = baseSec > 0 && baseSec < minSec ? Math.min(3, Math.ceil(minSec / baseSec)) : 1;
  const phraseStrideBeats = Math.ceil(baseMaxBeat / 4) * 4;

  const notes: SongNote[] = [];
  const sections: SongSection[] = [];
  let idx = 1;

  for (let pass = 0; pass < repeatCount; pass++) {
    const beatOffset = pass * phraseStrideBeats;
    for (const s of config.sections) {
      const label = pass === 0 ? s.label : `${s.label} (${pass + 1})`;
      sections.push({
        label,
        startTime: Math.round((s.beat + beatOffset) * secPerBeat * 1000) / 1000,
      });
    }
    for (const [pitch, beatStart, beatDur, hand, finger] of config.specs) {
      notes.push({
        id: `${config.id}_${idx++}`,
        midi: noteNameToMidi(pitch),
        startTime: Math.round((beatStart + beatOffset) * secPerBeat * 1000) / 1000,
        duration: Math.round(Math.max(0.16, beatDur * secPerBeat * 0.92) * 1000) / 1000,
        hand,
        finger,
      });
    }
  }

  notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);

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
