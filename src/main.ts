// made by alienGraphs | Pianator Play To Learn main application entry and 60fps loop
import './styles/main.css';
import './styles/overlays.css';
import './styles/modals.css';

import { AcousticMicDetector } from './audio/micDetector';
import { PianoSynth } from './audio/pianoSynth';
import { SongCatalog } from './data/songCatalog';
import { adaptSongNotes } from './engine/difficultyAdapter';
import { FreeModeRecorder } from './engine/freeRecorder';
import { PianoGameSession } from './engine/gameSession';
import { computeVisibleRange } from './engine/musicTheory';
import { FallingPianoCanvas } from './renderer/fallingCanvas';
import { FingerLegendModal } from './ui/fingerLegendModal';
import { bindDesktopKeyboard } from './ui/keyboardShortcuts';
import { ScoreEditorView } from './ui/scoreEditor';
import { SongLibraryModal } from './ui/songLibraryModal';
import { TimelineBar } from './ui/timelineBar';
import { buildPortraitGuard, TopHud } from './ui/topHud';
import type { AppView, Difficulty, HandFilter, PlayMode, SongTrack } from './types/piano';

// ===== APPLICATION CONTROLLER =====
class PianatorApp {
  private catalog = new SongCatalog();
  private synth = new PianoSynth();
  private recorder = new FreeModeRecorder();
  private session: PianoGameSession;
  private mic: AcousticMicDetector;

  private hud: TopHud;
  private timeline: TimelineBar;
  private canvasView: FallingPianoCanvas;
  private libraryModal: SongLibraryModal;
  private legendModal: FingerLegendModal;
  private editorView: ScoreEditorView;
  private portraitGuard: HTMLElement;
  private playShell: HTMLElement;

  private currentSong: SongTrack;
  private difficulty: Difficulty = 'medium';
  private handFilter: HandFilter = 'both';
  private view: AppView = 'play';
  private visibleRange: [number, number] = [48, 84];

  private manualMidis = new Set<number>();
  private micMidis = new Set<number>();
  private pendingTriggers: number[] = [];
  private freeTrails: Array<{ midi: number; startMs: number; endMs?: number }> = [];
  private lastFrameMs = performance.now();

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="play-shell" id="playShell">
        <header class="hud-shell" id="hudShell"></header>
        <main class="stage-shell">
          <canvas id="pianoCanvas"></canvas>
        </main>
      </div>
      <div class="editor-overlay hidden" id="editorShell"></div>
    `;

    this.playShell = root.querySelector('#playShell') as HTMLElement;
    const hudShell = root.querySelector('#hudShell') as HTMLElement;
    const editorShell = root.querySelector('#editorShell') as HTMLElement;
    const canvas = root.querySelector('#pianoCanvas') as HTMLCanvasElement;

    this.currentSong = this.catalog.getAll()[0];
    this.session = new PianoGameSession([], 'wait', 1.0);

    this.hud = new TopHud(hudShell, {
      onTogglePlay: () => this.togglePlay(),
      onRestart: () => this.restartSong(),
      onOpenLibrary: () => this.libraryModal.open(this.currentSong.id),
      onModeChange: (m) => this.setMode(m),
      onDifficultyChange: (d) => this.setDifficulty(d),
      onHandChange: (h) => this.setHandFilter(h),
      onSpeedChange: (s) => this.setSpeed(s),
      onToggleMic: () => this.toggleMic(),
      onCalibrate: () => this.mic.startCalibration(),
      onToggleMute: () => this.toggleMute(),
      onOpenLegend: () => this.legendModal.open(),
      onToggleRecord: () => this.toggleFreeRecording(),
      onClearRecording: () => this.clearFreeRecording(),
      onOpenEditor: () => this.openScoreEditor(),
    });

    this.timeline = new TimelineBar(this.hud.getTimelineSlot(), (targetSec) => {
      this.session.seek(targetSec);
      this.timeline.update(this.session.playhead);
    });

    this.canvasView = new FallingPianoCanvas(
      canvas,
      (midi) => this.handleManualPress(midi),
      (midi) => this.handleManualRelease(midi)
    );

    this.libraryModal = new SongLibraryModal(root, this.catalog, {
      onSelect: (song) => {
        if (this.session.mode === 'free') this.setMode('wait');
        this.loadSong(song);
      },
      onEditCustom: (song) => this.openScoreEditor(song),
      onDeleteCustom: (id) => this.catalog.deleteCustomTrack(id),
    });

    this.legendModal = new FingerLegendModal(root);

    this.editorView = new ScoreEditorView(editorShell, this.recorder, this.synth, {
      onBack: () => this.setView('play'),
      onSaveAndPlay: (track) => {
        this.catalog.saveCustomTrack(track);
        this.setView('play');
        this.setMode('wait');
        this.loadSong(track);
        this.hud.showToast(`Saved "${track.title}"! Ready to practice.`);
      },
    });

    this.portraitGuard = buildPortraitGuard(() => this.openScoreEditor());
    root.appendChild(this.portraitGuard);

    this.mic = new AcousticMicDetector({
      onNotesChanged: (active, newlyTriggered) => this.handleMicUpdate(active, newlyTriggered),
      onCalibrationUpdate: (cal) => this.hud.showCalibration(cal),
      onError: (msg) => {
        this.hud.setMicActive(false);
        this.hud.showToast(msg, 3600);
      },
    });

    this.loadSong(this.currentSong);
    this.bindGlobalListeners();
    this.updateOrientationGuard();
    this.canvasView.resize();
    requestAnimationFrame(this.frameLoop);
  }

  // ===== SONG & MODE CONTROLS =====
  private loadSong(song: SongTrack): void {
    this.currentSong = song;
    const adapted = adaptSongNotes(song.notes, this.difficulty, this.handFilter);
    this.session.loadNotes(adapted);
    this.session.isPlaying = false;
    this.visibleRange =
      this.session.mode === 'free' ? [48, 84] : computeVisibleRange(adapted, 18);
    this.hud.setSongTitle(song.title);
    this.hud.setPlaying(false);
    this.hud.updateStats(this.session.stats);
    this.timeline.configure(this.session.duration, song.sections, adapted);
    this.canvasView.clearEffects();
  }

  private togglePlay(): void {
    if (this.session.mode === 'free') {
      this.toggleFreeRecording();
      return;
    }
    this.session.isPlaying = !this.session.isPlaying;
    this.hud.setPlaying(this.session.isPlaying);
    this.hud.setMascotMood(this.session.isPlaying ? 'listening' : 'idle');
  }

  private restartSong(): void {
    this.session.reset();
    this.session.isPlaying = true;
    this.hud.setPlaying(true);
    this.hud.updateStats(this.session.stats);
    this.timeline.update(0);
    this.canvasView.clearEffects();
  }

  private setMode(mode: PlayMode): void {
    this.session.mode = mode;
    this.hud.setMode(mode);
    if (mode === 'free') {
      this.session.isPlaying = false;
      this.hud.setPlaying(false);
      this.visibleRange = [48, 84];
      this.hud.setFreeRecordingState(this.recorder.isRecording, this.recorder.notes.length);
      this.hud.showToast('Free Mode: Play your piano and hit Rec to capture a score!');
    } else {
      if (this.recorder.isRecording) {
        this.recorder.stopRecording(performance.now());
      }
      this.loadSong(this.currentSong);
    }
  }

  private setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.hud.setDifficulty(diff);
    this.loadSong(this.currentSong);
  }

  private setHandFilter(hand: HandFilter): void {
    this.handFilter = hand;
    this.hud.setHandFilter(hand);
    this.loadSong(this.currentSong);
  }

  private setSpeed(speed: number): void {
    this.session.speed = speed;
    this.hud.setSpeed(speed);
  }

  private async toggleMic(): Promise<void> {
    if (this.mic.isRunning()) {
      this.mic.stop();
      this.hud.setMicActive(false);
      this.hud.setMascotMood('idle');
    } else {
      const ok = await this.mic.start();
      this.hud.setMicActive(ok);
      if (ok) {
        this.hud.setMascotMood('listening');
        this.hud.showToast('Phone Mic ON! Tap Calibrate next to your upright piano.');
      }
    }
  }

  private toggleMute(): void {
    const next = !this.synth.isMuted();
    this.synth.setMuted(next);
    this.hud.setMuted(next);
  }

  // ===== FREE MODE & SCORE EDITOR =====
  private toggleFreeRecording(): void {
    const now = performance.now();
    if (this.recorder.isRecording) {
      this.recorder.stopRecording(now);
      this.hud.setFreeRecordingState(false, this.recorder.notes.length);
      this.hud.showToast(`Captured ${this.recorder.notes.length} notes! Tap Score to edit.`);
    } else {
      this.recorder.startRecording(now);
      this.hud.setFreeRecordingState(true, this.recorder.notes.length);
      this.hud.setMascotMood('listening');
    }
  }

  private clearFreeRecording(): void {
    this.recorder.clear();
    this.freeTrails = [];
    this.hud.setFreeRecordingState(false, 0);
  }

  private openScoreEditor(existingTrack?: SongTrack): void {
    if (this.recorder.isRecording) {
      this.recorder.stopRecording(performance.now());
      this.hud.setFreeRecordingState(false, this.recorder.notes.length);
    }
    this.session.isPlaying = false;
    this.hud.setPlaying(false);
    this.setView('editor');
    this.editorView.open(existingTrack);
  }

  private setView(nextView: AppView): void {
    this.view = nextView;
    this.playShell.classList.toggle('hidden', nextView === 'editor');
    this.updateOrientationGuard();
    if (nextView === 'play') {
      requestAnimationFrame(() => this.canvasView.resize());
    }
  }

  // ===== INPUT HANDLERS (TOUCH, KEYBOARD & MIC) =====
  private handleManualPress(midi: number): void {
    if (this.manualMidis.has(midi)) return;
    this.manualMidis.add(midi);
    this.pendingTriggers.push(midi);
    this.synth.noteOn(midi, 0.8);
    this.recordFreeEventOn(midi);
  }

  private handleManualRelease(midi: number): void {
    this.manualMidis.delete(midi);
    this.synth.noteOff(midi);
    this.recordFreeEventOff(midi);
  }

  private handleMicUpdate(active: Set<number>, newlyTriggered: number[]): void {
    const prev = this.micMidis;
    this.micMidis = active;
    for (const m of newlyTriggered) {
      this.pendingTriggers.push(m);
      this.recordFreeEventOn(m);
    }
    for (const m of prev) {
      if (!active.has(m)) this.recordFreeEventOff(m);
    }
  }

  private recordFreeEventOn(midi: number): void {
    if (this.session.mode !== 'free') return;
    const now = performance.now();
    this.freeTrails.push({ midi, startMs: now });
    if (this.freeTrails.length > 64) this.freeTrails.shift();
    if (this.recorder.isRecording) {
      this.recorder.noteOn(midi, now);
      this.hud.setFreeRecordingState(true, this.recorder.notes.length + 1);
    }
  }

  private recordFreeEventOff(midi: number): void {
    if (this.session.mode !== 'free') return;
    const now = performance.now();
    for (let i = this.freeTrails.length - 1; i >= 0; i--) {
      if (this.freeTrails[i].midi === midi && !this.freeTrails[i].endMs) {
        this.freeTrails[i].endMs = now;
        break;
      }
    }
    if (this.recorder.isRecording) {
      this.recorder.noteOff(midi, now);
      this.hud.setFreeRecordingState(true, this.recorder.notes.length);
    }
  }

  // ===== ORIENTATION & GLOBAL LISTENERS =====
  private updateOrientationGuard(): void {
    const isPortraitPhone = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    const shouldBlock = this.view === 'play' && isPortraitPhone;
    this.portraitGuard.classList.toggle('hidden', !shouldBlock);
  }

  private bindGlobalListeners(): void {
    window.addEventListener('resize', () => {
      this.updateOrientationGuard();
      if (this.view === 'play') this.canvasView.resize();
    });

    bindDesktopKeyboard({
      isEnabled: () => this.view === 'play',
      onTogglePlay: () => this.togglePlay(),
      onPress: (midi) => this.handleManualPress(midi),
      onRelease: (midi) => this.handleManualRelease(midi),
    });
  }

  // ===== 60FPS MAIN LOOP =====
  private frameLoop = (nowMs: number): void => {
    const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.view === 'play') {
      const activeInput = new Set<number>([...this.manualMidis, ...this.micMidis]);
      const triggers = this.pendingTriggers.splice(0, this.pendingTriggers.length);
      const step = this.session.tick(dtSec, activeInput, triggers, nowMs);

      const expectedMidis = step.waitingForNotes.map((n) => n.midi);
      this.mic.setDetectionHints(expectedMidis, this.difficulty === 'hard' || expectedMidis.length > 1);

      for (const hit of step.matchedNotes) {
        this.canvasView.triggerHitEffect(hit, this.session.stats.lastJudgment?.toUpperCase());
        this.hud.setMascotMood('happy');
      }
      for (const wrong of step.wrongMidis) {
        this.canvasView.triggerWrongEffect(wrong);
        this.hud.setMascotMood('oops');
      }

      if (step.finished && this.session.isPlaying) {
        this.session.isPlaying = false;
        this.hud.setPlaying(false);
        this.hud.setMascotMood('happy');
        const st = this.session.stats;
        this.hud.showToast(`Song Complete! Score ${st.score} • Accuracy ${st.accuracy}% • Streak ${st.maxStreak}`, 4500);
      }

      this.hud.updateStats(this.session.stats);
      this.timeline.update(this.session.playhead);
      this.canvasView.render({
        mode: this.session.mode,
        playhead: this.session.playhead,
        isFrozenWaiting: this.session.isFrozenWaiting,
        noteStates: this.session.noteStates,
        minMidi: this.visibleRange[0],
        maxMidi: this.visibleRange[1],
        activeInputMidis: activeInput,
        wrongMidis: this.session.getActiveWrongKeys(nowMs),
        freeTrails: this.freeTrails,
        nowMs,
      }, dtSec);
    }
    requestAnimationFrame(this.frameLoop);
  };
}

// ===== BOOTSTRAP =====
const appRoot = document.getElementById('app');
if (appRoot) new PianatorApp(appRoot);
