// made by alienGraphs | Coordinator integrating Grand Staff ribbon, PracticeCoach, CoachBar, and A-B loop playback
import { PracticeCoach, type WeakSectionReport } from '../coach/practiceCoach';
import type { PianoGameSession, SessionStepResult } from '../engine/gameSession';
import { GrandStaffRibbon } from '../renderer/grandStaffRibbon';
import type { SongNote, SongTrack } from '../types/piano';
import { CoachBar } from './coachBar';
import type { TimelineBar } from './timelineBar';
import type { TopHud } from './topHud';

// ===== STORAGE KEY =====
const STAFF_PREF_KEY = 'pianator_staff_visible_v1';

export interface Phase3Deps {
  staffShell: HTMLElement;
  staffCanvas: HTMLCanvasElement;
  stageShell: HTMLElement;
  session: PianoGameSession;
  hud: TopHud;
  timeline: TimelineBar;
  onSetSpeed: (speed: number) => void;
  onResizeCanvas: () => void;
  onReplaySong: () => void;
}

// ===== PHASE 3 COORDINATOR =====
export class Phase3Coordinator {
  public staff: GrandStaffRibbon;
  public coach = new PracticeCoach();
  private coachBar: CoachBar;
  private deps: Phase3Deps;

  constructor(deps: Phase3Deps) {
    this.deps = deps;
    this.staff = new GrandStaffRibbon(deps.staffShell, deps.staffCanvas);
    this.coachBar = new CoachBar(deps.stageShell, {
      onStartWeakDrill: (section) => this.startWeakDrill(section),
      onExitLoop: () => this.exitLoop(),
      onReplay: () => deps.onReplaySong(),
    });

    const saved = this.loadStaffPref();
    this.staff.setVisible(saved);
    deps.hud.setStaffActive(saved);
  }

  public toggleStaff(): void {
    const next = !this.staff.isVisible();
    this.staff.setVisible(next);
    this.deps.hud.setStaffActive(next);
    this.saveStaffPref(next);
    this.deps.onResizeCanvas();
  }

  public onSongLoaded(song: SongTrack, adaptedNotes: SongNote[], duration: number): void {
    this.coach.configure(song, adaptedNotes, duration);
    this.coachBar.hide();
    this.deps.timeline.setLoopRange(null);
  }

  public onRestartSong(): void {
    if (!this.coach.getLoopState().active) {
      this.coach.resetTracking();
      this.coachBar.hide();
    } else {
      const loop = this.coach.getLoopState();
      this.deps.session.resetRangeForLoop(loop.startTime, loop.endTime);
    }
  }

  public onModeChanged(isFree: boolean): void {
    if (isFree) {
      this.exitLoop();
      this.coachBar.hide();
    }
  }

  public onFrameStep(step: SessionStepResult, activeInput: Set<number>, nowMs: number): void {
    const { session, hud } = this.deps;
    if (session.mode !== 'free') {
      this.coach.recordStep(session.playhead, step);
      const outcome = this.coach.checkLoopBoundary(session.playhead);
      if (outcome) {
        const loop = this.coach.getLoopState();
        this.deps.onSetSpeed(outcome.nextSpeed);
        session.resetRangeForLoop(loop.startTime, loop.endTime);
        this.coachBar.showActiveLoop(loop);
        hud.showToast(outcome.message, 2800);
        hud.setMascotMood(outcome.advanced || outcome.mastered ? 'happy' : 'listening');
      }
    }

    this.staff.render({
      playhead: session.playhead,
      isFrozenWaiting: session.isFrozenWaiting,
      noteStates: session.noteStates,
      activeInputMidis: activeInput,
      nowMs,
    });
  }

  public onSongFinished(): void {
    if (this.coach.getLoopState().active) return;
    const weak = this.coach.getWeakestSection();
    this.coachBar.showPostSong(this.deps.session.stats, weak);
  }

  public resize(): void {
    this.staff.resize();
  }

  public startCustomLoop(label: string, startTime: number, endTime: number): void {
    this.startWeakDrill({
      label,
      startTime,
      endTime,
      misses: 0,
      wrongKeys: 0,
      avgHesitationMs: 0,
      accuracy: 100,
      struggleScore: 0,
    });
  }

  private startWeakDrill(section: WeakSectionReport): void {
    const loop = this.coach.startLoop(section);
    const startSpeed = loop.stages[loop.stageIndex];
    this.deps.onSetSpeed(startSpeed);
    this.deps.session.resetRangeForLoop(loop.startTime, loop.endTime);
    this.deps.session.isPlaying = true;
    this.deps.hud.setPlaying(true);
    this.deps.hud.setMascotMood('listening');
    this.deps.timeline.setLoopRange({ startTime: loop.startTime, endTime: loop.endTime });
    this.coachBar.showActiveLoop(loop);
    this.deps.hud.showToast(`Drilling "${loop.sectionLabel}" at ${Math.round(startSpeed * 100)}% tempo!`, 2600);
  }

  private exitLoop(): void {
    if (!this.coach.getLoopState().active) return;
    this.coach.stopLoop();
    this.deps.timeline.setLoopRange(null);
    this.coachBar.hide();
    this.deps.onSetSpeed(1.0);
    this.deps.hud.showToast('Exited A-B loop · Tempo restored to 100%', 2000);
  }

  private loadStaffPref(): boolean {
    try {
      return localStorage.getItem(STAFF_PREF_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveStaffPref(val: boolean): void {
    try {
      localStorage.setItem(STAFF_PREF_KEY, val ? '1' : '0');
    } catch {
      // Ignore storage quota errors
    }
  }
}
