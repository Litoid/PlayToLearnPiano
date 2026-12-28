// made by alienGraphs | Free Mode live note recorder and editable composition draft model
import { assignAutoFingers } from './difficultyAdapter';
import type { FingerNumber, Hand, RecordedNoteEvent, SongNote, SongTrack } from '../types/piano';

// ===== ACTIVE RECORDING VOICE =====
interface OpenRecording {
  id: string;
  midi: number;
  startSec: number;
}

// ===== FREE MODE RECORDER =====
export class FreeModeRecorder {
  public isRecording = false;
  public title = 'My Piano Sketch';
  public bpm = 100;
  public notes: RecordedNoteEvent[] = [];

  private startMs = 0;
  private openNotes = new Map<number, OpenRecording>();
  private counter = 1;

  public startRecording(nowMs: number): void {
    this.isRecording = true;
    this.startMs = nowMs;
    this.openNotes.clear();
  }

  public stopRecording(nowMs: number): void {
    if (!this.isRecording) return;
    const elapsed = Math.max(0, (nowMs - this.startMs) / 1000);
    for (const [midi, open] of this.openNotes.entries()) {
      this.finalizeNote(midi, open, elapsed);
    }
    this.openNotes.clear();
    this.isRecording = false;
    this.recomputeFingers();
  }

  public clear(): void {
    this.notes = [];
    this.openNotes.clear();
    this.isRecording = false;
  }

  public noteOn(midi: number, nowMs: number): void {
    if (!this.isRecording) return;
    const elapsed = Math.max(0, (nowMs - this.startMs) / 1000);
    if (this.openNotes.has(midi)) {
      this.finalizeNote(midi, this.openNotes.get(midi)!, elapsed);
    }
    this.openNotes.set(midi, {
      id: `rec_${this.counter++}`,
      midi,
      startSec: elapsed,
    });
  }

  public noteOff(midi: number, nowMs: number): void {
    if (!this.isRecording) return;
    const open = this.openNotes.get(midi);
    if (!open) return;
    const elapsed = Math.max(0, (nowMs - this.startMs) / 1000);
    this.finalizeNote(midi, open, elapsed);
    this.openNotes.delete(midi);
  }

  public getElapsedSec(nowMs: number): number {
    if (!this.isRecording) return 0;
    return Math.max(0, (nowMs - this.startMs) / 1000);
  }

  private finalizeNote(midi: number, open: OpenRecording, endSec: number): void {
    const duration = Math.max(0.2, Math.min(4.0, endSec - open.startSec));
    const hand: Hand = midi < 60 ? 'L' : 'R';
    this.notes.push({
      id: open.id,
      midi,
      startTime: Math.round(open.startSec * 100) / 100,
      duration: Math.round(duration * 100) / 100,
      hand,
      finger: 1,
    });
  }

  // ===== SCORE EDITING OPERATIONS =====
  public recomputeFingers(): void {
    const assigned = assignAutoFingers(this.notes);
    this.notes = assigned.map((n) => ({ ...n }));
  }

  public updateNote(
    id: string,
    patch: Partial<Pick<RecordedNoteEvent, 'midi' | 'startTime' | 'duration' | 'hand' | 'finger'>>
  ): void {
    const idx = this.notes.findIndex((n) => n.id === id);
    if (idx === -1) return;
    const prev = this.notes[idx];
    const next: RecordedNoteEvent = {
      ...prev,
      ...patch,
      midi: Math.max(24, Math.min(96, patch.midi ?? prev.midi)),
      startTime: Math.max(0, Math.round((patch.startTime ?? prev.startTime) * 100) / 100),
      duration: Math.max(0.15, Math.min(4.0, Math.round((patch.duration ?? prev.duration) * 100) / 100)),
      finger: (patch.finger ?? prev.finger) as FingerNumber,
    };
    this.notes[idx] = next;
    this.notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
  }

  public addManualNote(midi = 60, hand?: Hand): RecordedNoteEvent {
    const last = this.notes[this.notes.length - 1];
    const startTime = last ? Math.round((last.startTime + last.duration) * 100) / 100 : 0;
    const resolvedHand: Hand = hand ?? (midi < 60 ? 'L' : 'R');
    const created: RecordedNoteEvent = {
      id: `rec_${this.counter++}`,
      midi,
      startTime,
      duration: 0.5,
      hand: resolvedHand,
      finger: 1,
    };
    this.notes.push(created);
    this.recomputeFingers();
    return this.notes.find((n) => n.id === created.id) ?? created;
  }

  public deleteNote(id: string): void {
    this.notes = this.notes.filter((n) => n.id !== id);
  }

  public quantizeToGrid(subdivisionBeats = 0.25): void {
    const beatSec = 60 / Math.max(40, this.bpm);
    const grid = beatSec * subdivisionBeats;
    for (const note of this.notes) {
      note.startTime = Math.max(0, Math.round(note.startTime / grid) * grid);
      note.startTime = Math.round(note.startTime * 100) / 100;
      note.duration = Math.max(grid, Math.round(note.duration / grid) * grid);
      note.duration = Math.round(note.duration * 100) / 100;
    }
    this.notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi);
  }

  public toSongTrack(existingId?: string): SongTrack {
    const sorted: SongNote[] = assignAutoFingers(this.notes);
    return {
      id: existingId || `custom_${Date.now()}`,
      title: this.title.trim() || 'My Piano Sketch',
      composer: 'Composed in Free Mode',
      category: 'My Recordings',
      bpm: this.bpm,
      keySignature: 'Custom',
      sections: [{ label: 'Start', startTime: 0 }],
      notes: sorted,
      isCustom: true,
    };
  }
}
