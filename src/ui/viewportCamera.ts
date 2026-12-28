// made by alienGraphs | Dynamic song-range keyboard zoom camera and mobile fullscreen landscape helper
import {
  computeDynamicWindowRange,
  computeVisibleRange,
  expandMidiRange,
  FULL_PIANO_MAX,
  FULL_PIANO_MIN,
} from '../engine/musicTheory';
import type { PlayMode, SongNote } from '../types/piano';

// ===== ZOOM PRESETS (WHITE KEY COUNTS) =====
const ZOOM_STEPS = [14, 22, 32, 52] as const; // 2 oct, 3 oct, 4.5 oct, Full 88 keys

// ===== FULLSCREEN LANDSCAPE HELPER =====
export async function enterFullscreenLandscape(): Promise<void> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    }
  } catch {
    // Some mobile browsers (e.g. iOS Safari) do not support Element.requestFullscreen
  }
  try {
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (orient?.lock) await orient.lock('landscape');
  } catch {
    // Ignore when orientation lock is unsupported or requires PWA install
  }
}

export async function toggleFullscreenLandscape(): Promise<void> {
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      // ignore
    }
  } else {
    await enterFullscreenLandscape();
  }
}

// ===== DYNAMIC KEYBOARD CAMERA =====
export class KeyboardCamera {
  public autoMode = true;
  private zoomIdx = 1; // default 22 white keys (~3 octaves)
  private curMin = 48;
  private curMax = 84;
  private targetMin = 48;
  private targetMax = 84;

  public getLabel(): string {
    if (this.autoMode) return 'Auto';
    const whites = ZOOM_STEPS[this.zoomIdx];
    return whites >= 52 ? '88' : `${whites}k`;
  }

  public zoomIn(): void {
    if (this.autoMode) {
      this.autoMode = false;
      this.zoomIdx = 0;
    } else {
      this.zoomIdx = Math.max(0, this.zoomIdx - 1);
    }
  }

  public zoomOut(): void {
    if (this.autoMode) {
      this.autoMode = false;
      this.zoomIdx = 2;
    } else {
      this.zoomIdx = Math.min(ZOOM_STEPS.length - 1, this.zoomIdx + 1);
    }
  }

  public toggleAutoOrFull(): void {
    if (this.autoMode) {
      this.autoMode = false;
      this.zoomIdx = ZOOM_STEPS.length - 1; // Instant jump to Full 88-Key Piano!
    } else {
      this.autoMode = true;
    }
  }

  public snapToSong(notes: SongNote[], mode: PlayMode): [number, number] {
    const [tMin, tMax] = this.computeTarget(notes, mode, 0);
    this.curMin = tMin;
    this.curMax = tMax;
    this.targetMin = tMin;
    this.targetMax = tMax;
    return [tMin, tMax];
  }

  public update(notes: SongNote[], mode: PlayMode, playheadSec: number, dtSec: number): [number, number] {
    const [tMin, tMax] = this.computeTarget(notes, mode, playheadSec);
    this.targetMin = tMin;
    this.targetMax = tMax;

    const rate = Math.min(1, dtSec * 3.8);
    this.curMin += (this.targetMin - this.curMin) * rate;
    this.curMax += (this.targetMax - this.curMax) * rate;

    return [
      Math.max(FULL_PIANO_MIN, Math.round(this.curMin)),
      Math.min(FULL_PIANO_MAX, Math.round(this.curMax)),
    ];
  }

  private computeTarget(notes: SongNote[], mode: PlayMode, playheadSec: number): [number, number] {
    if (!this.autoMode) {
      const whites = ZOOM_STEPS[this.zoomIdx];
      if (whites >= 52) return [FULL_PIANO_MIN, FULL_PIANO_MAX];
      if (mode === 'free' || notes.length === 0) {
        return expandMidiRange(55, 72, whites);
      }
      return computeVisibleRange(notes, whites);
    }

    // Auto Dynamic Mode: smoothly adapts to the notes coming up in the next 6 seconds
    if (mode === 'free' || notes.length === 0) {
      return expandMidiRange(48, 84, 24);
    }
    return computeDynamicWindowRange(notes, playheadSec, 6.2, 16);
  }
}
