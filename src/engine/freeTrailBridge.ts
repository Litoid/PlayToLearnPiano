// made by alienGraphs | Free Mode rising note trails and recording bridge
import type { FreeModeRecorder } from './freeRecorder';

// ===== TRAIL ITEM =====
export interface FreeTrail {
  midi: number;
  startMs: number;
  endMs?: number;
}

// ===== FREE MODE TRAIL & RECORDER BRIDGE =====
export class FreeTrailBridge {
  public trails: FreeTrail[] = [];
  private recorder: FreeModeRecorder;

  constructor(recorder: FreeModeRecorder) {
    this.recorder = recorder;
  }

  public clear(): void {
    this.trails = [];
    this.recorder.clear();
  }

  public onNoteStart(midi: number, nowMs: number): number {
    this.trails.push({ midi, startMs: nowMs });
    if (this.trails.length > 64) this.trails.shift();
    if (this.recorder.isRecording) {
      this.recorder.noteOn(midi, nowMs);
      return this.recorder.notes.length + 1;
    }
    return this.recorder.notes.length;
  }

  public onNoteEnd(midi: number, nowMs: number): number {
    for (let i = this.trails.length - 1; i >= 0; i--) {
      if (this.trails[i].midi === midi && !this.trails[i].endMs) {
        this.trails[i].endMs = nowMs;
        break;
      }
    }
    if (this.recorder.isRecording) {
      this.recorder.noteOff(midi, nowMs);
    }
    return this.recorder.notes.length;
  }
}
