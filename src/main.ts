// made by alienGraphs | Pianator Play To Learn main application controller and 60fps loop
import './styles/main.css';
import './styles/overlays.css';
import './styles/modals.css';
import './styles/profile.css';
import './styles/phase3.css';
import './styles/phase4.css';
import './styles/phase5.css';
import './styles/phase6.css';
import './styles/phase7.css';
import './styles/phase11.css';

import { AcousticMicDetector, type MicLiveTelemetry } from './audio/micDetector';
import { PianoSynth } from './audio/pianoSynth';
import { AppCloudController } from './cloud/appCloudController';
import { PracticeExtrasSyncController } from './cloud/practiceExtrasSync';
import { SongCatalog } from './data/songCatalog';
import { adaptSongNotes } from './engine/difficultyAdapter';
import { FreeModeRecorder } from './engine/freeRecorder';
import { FreeTrailBridge } from './engine/freeTrailBridge';
import { PianoGameSession } from './engine/gameSession';
import { ensureNativeMicPermission, lockPlayLandscape, setPracticeKeepAwake, unlockOrientationForEditor } from './native/capacitorBridge';
import { registerOfflineServiceWorker } from './pwa/swRegistration';
import { FallingPianoCanvas } from './renderer/fallingCanvas';
import { mountAppOverlays, type AppOverlays } from './ui/appOverlays';
import { bindDesktopKeyboard } from './ui/keyboardShortcuts';
import { Phase3Coordinator } from './ui/phase3Coordinator';
import { Phase4Coordinator } from './ui/phase4Coordinator';
import { Phase5Coordinator } from './ui/phase5Coordinator';
import { Phase7Coordinator } from './ui/phase7Coordinator';
import { Phase8Coordinator } from './ui/phase8Coordinator';
import { Phase9Coordinator } from './ui/phase9Coordinator';
import { Phase10Coordinator } from './ui/phase10Coordinator';
import { TimelineBar } from './ui/timelineBar';
import { TopHud } from './ui/topHud';
import { enterFullscreenLandscape, KeyboardCamera, toggleFullscreenLandscape } from './ui/viewportCamera';
import type { AppView, Difficulty, HandFilter, PlayMode, SongNote, SongTrack } from './types/piano';

// ===== APPLICATION CONTROLLER =====
class PianatorApp {
  private catalog = new SongCatalog();
  private synth = new PianoSynth();
  private recorder = new FreeModeRecorder();
  private freeBridge = new FreeTrailBridge(this.recorder);
  private camera = new KeyboardCamera();
  private session = new PianoGameSession([], 'wait', 1.0);
  private mic: AcousticMicDetector;
  private cloud: AppCloudController;
  private hud: TopHud;
  private timeline: TimelineBar;
  private canvasView: FallingPianoCanvas;
  private phase3: Phase3Coordinator;
  private phase4: Phase4Coordinator;
  private phase5: Phase5Coordinator;
  private phase7: Phase7Coordinator;
  private phase8: Phase8Coordinator;
  private phase9: Phase9Coordinator;
  private phase10: Phase10Coordinator;
  private overlays: AppOverlays;
  private playShell: HTMLElement;
  private currentSong: SongTrack;
  private adaptedNotes: SongNote[] = [];
  private difficulty: Difficulty = 'medium';
  private handFilter: HandFilter = 'both';
  private view: AppView = 'play';
  private visibleRange: [number, number] = [48, 84];
  private launchGateDismissed = false;
  private touchOnlyPreferred = false;
  private manualMidis = new Set<number>();
  private micMidis = new Set<number>();
  private pendingTriggers: number[] = [];
  private lastFrameMs = performance.now();

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="play-shell" id="playShell">
        <header class="hud-shell" id="hudShell"></header>
        <section class="staff-ribbon-shell hidden" id="staffShell" aria-label="Grand Staff Sight-Reading"><canvas id="grandStaffCanvas"></canvas></section>
        <main class="stage-shell" id="stageShell"><canvas id="pianoCanvas"></canvas></main>
      </div>
      <div class="editor-overlay hidden" id="editorShell"></div>
    `;
    this.playShell = root.querySelector('#playShell') as HTMLElement;
    const q = <T extends HTMLElement>(s: string): T => root.querySelector(s) as T;
    this.currentSong = this.catalog.getAll()[0];
    this.hud = new TopHud(q('#hudShell'), {
      onTogglePlay: () => void this.togglePlay(), onRestart: () => this.restartSong(),
      onOpenLibrary: () => this.overlays.libraryModal.open(this.currentSong.id),
      onModeChange: (m) => this.setMode(m), onDifficultyChange: (d) => this.setDifficulty(d),
      onHandChange: (h) => this.setHandFilter(h), onSpeedChange: (s) => this.setSpeed(s),
      onZoomIn: () => this.applyZoom('in'), onZoomOut: () => this.applyZoom('out'),
      onToggleZoomMode: () => this.applyZoom('toggle'), onToggleStaff: () => this.phase3.toggleStaff(),
      onToggleMidi: () => void this.phase4.toggleMidiPopover(), onToggleEarTrainer: () => this.phase4.toggleEarTrainer(),
      onToggleMetronome: () => this.phase5.togglePopover(), onToggleSustain: () => this.synth.setSustain(!this.synth.isSustainDown()),
      onOpenWarmup: () => this.phase7.toggleWarmup(), onToggleBacking: () => this.phase8.toggleBacking(),
      onToggleMic: () => void this.toggleMic(), onCalibrate: () => void this.openCalibration(),
      onToggleMute: () => this.toggleMute(), onToggleFullscreen: () => void this.handleFullscreenToggle(),
      onOpenLegend: () => this.overlays.legendModal.open(), onOpenProfile: () => { this.phase8.refreshWarmupMasteryCard(); this.overlays.profileModal.open(); },
      onToggleRecord: () => this.toggleFreeRecording(), onClearRecording: () => this.clearFreeRecording(),
      onOpenEditor: () => this.openScoreEditor(),
    });
    this.timeline = new TimelineBar(this.hud.getTimelineSlot(), (sec) => { this.session.seek(sec); this.phase8.onSeek(sec); this.timeline.update(this.session.playhead); });
    this.canvasView = new FallingPianoCanvas(q<HTMLCanvasElement>('#pianoCanvas'), (m) => this.handleManualPress(m), (m) => this.handleManualRelease(m));
    this.phase3 = new Phase3Coordinator({
      staffShell: q('#staffShell'), staffCanvas: q<HTMLCanvasElement>('#grandStaffCanvas'), stageShell: q('#stageShell'),
      session: this.session, hud: this.hud, timeline: this.timeline,
      onSetSpeed: (s) => this.setSpeed(s), onResizeCanvas: () => this.resizeCanvases(), onReplaySong: () => this.restartSong(),
    });
    this.overlays = mountAppOverlays(root, q('#editorShell'), {
      catalog: this.catalog, recorder: this.recorder, synth: this.synth,
      onSelectSong: (song) => { if (this.session.mode === 'free') this.setMode('wait'); this.loadSong(song); },
      onEditCustom: (song) => this.openScoreEditor(song),
      onDeleteCustom: (id) => { this.catalog.deleteCustomTrack(id); void this.cloud.deleteTrackFromCloud(id); },
      onImportTrack: (track) => {
        this.catalog.saveCustomTrack(track); if (this.session.mode === 'free') this.setMode('wait'); this.loadSong(track);
        this.hud.showToast(`Imported "${track.title}" (${track.notes.length} notes)!`, 3200);
        if (this.cloud.sync.isSignedIn()) void this.cloud.saveTrackToCloud(track);
      },
      onStartCal: () => this.mic.startCalibration(),
      onResetCal: () => { this.mic.resetCalibration(); if (this.cloud.sync.isSignedIn()) void this.cloud.syncCurrentCalibration(false); },
      onSensitivity: (v) => this.mic.setSensitivity(v),
      onCloseCal: () => { this.mic.cancelCalibration(); if (this.cloud.sync.isSignedIn()) void this.cloud.syncCurrentCalibration(false); },
      onEditorBack: () => this.setView('play'),
      onEditorSaveAndPlay: (track) => { this.catalog.saveCustomTrack(track); this.setView('play'); this.setMode('wait'); this.loadSong(track); void this.cloud.saveTrackToCloud(track); },
      onLaunchGate: (enableMic) => void this.acceptLaunchGate(enableMic), onPortraitOpenEditor: () => this.openScoreEditor(),
      onProfileSignIn: () => this.cloud.signIn(), onProfileSignOut: () => this.cloud.signOut(), onProfileSyncCalibration: () => this.cloud.syncCurrentCalibration(true),
    });
    this.mic = new AcousticMicDetector({
      onNotesChanged: (active, trig, tel) => this.handleMicUpdate(active, trig, tel),
      onCalibrationUpdate: (cal) => { this.overlays.calibrationModal.updateCalibration(cal); this.hud.showCalibration(cal); if (cal.phase === 'done' && this.cloud.sync.isSignedIn()) void this.cloud.syncCurrentCalibration(false); },
      onError: (msg) => { this.hud.setMicActive(false); this.hud.showToast(msg, 3600); },
    });
    this.cloud = new AppCloudController(this.catalog, this.mic, this.hud, this.overlays);
    this.phase4 = new Phase4Coordinator({
      root, stageShell: q('#stageShell'), synth: this.synth, hud: this.hud, overlays: this.overlays, cloud: this.cloud,
      onMidiNoteOn: (m, v) => this.handleMidiPress(m, v), onMidiNoteOff: (m) => this.handleMidiRelease(m),
      onPauseSong: () => this.pausePlayback(),
      onSightQuizResult: (ms, triad, ok, midis) => { this.phase5.analytics.recordSightSample(ms, triad, ok); for (const m of midis) this.phase5.analytics.recordNoteOutcome(m, ok); },
    });
    this.phase5 = new Phase5Coordinator({
      root, stageShell: q('#stageShell'), synth: this.synth, hud: this.hud, overlays: this.overlays, progress: this.phase4.progress,
      getSongBpm: () => this.currentSong.bpm, getSpeed: () => this.session.speed, onCountInComplete: () => this.beginActivePlayback(),
    });
    this.phase7 = new Phase7Coordinator({
      stageShell: q('#stageShell'), synth: this.synth, hud: this.hud, overlays: this.overlays, progress: this.phase4.progress,
      analytics: this.phase5.analytics, getKeySignature: () => this.currentSong.keySignature, onPauseSong: () => this.pausePlayback(),
    });
    this.phase8 = new Phase8Coordinator({
      stageShell: q('#stageShell'), catalog: this.catalog, synth: this.synth, hud: this.hud, overlays: this.overlays,
      phase5: this.phase5, phase7: this.phase7, getCloudScores: () => this.cloud.sync.getSnapshot().scores,
      getCurrentSong: () => this.currentSong, onOpenWarmup: () => this.phase7.toggleWarmup(),
      onSelectSong: (song, autoStart) => { if (this.session.mode === 'free') this.setMode('wait'); this.loadSong(song); if (autoStart) void this.togglePlay(); },
    });
    this.phase9 = new Phase9Coordinator({
      stageShell: q('#stageShell'), catalog: this.catalog, synth: this.synth, hud: this.hud, overlays: this.overlays,
      phase4: this.phase4, phase5: this.phase5, phase8: this.phase8, getCurrentSong: () => this.currentSong,
      getSpeed: () => this.session.speed, onSetSpeed: (s) => this.setSpeed(s), onReplaySong: () => this.restartSong(),
    });
    this.phase10 = new Phase10Coordinator({
      stageShell: q('#stageShell'), catalog: this.catalog, cloud: this.cloud, hud: this.hud, timeline: this.timeline,
      overlays: this.overlays, phase8: this.phase8, phase9: this.phase9, getCurrentSong: () => this.currentSong,
      getPlayhead: () => this.session.playhead, getDuration: () => this.session.duration,
      onSeek: (sec) => { this.session.seek(sec); this.phase8.onSeek(sec); this.timeline.update(this.session.playhead); },
      onLoopBookmark: (label, startSec, endSec) => {
        if (this.session.mode === 'free') this.setMode('wait');
        this.phase3.startCustomLoop(label, startSec, endSec);
        this.phase8.onSeek(startSec);
      },
    });
    new PracticeExtrasSyncController(this.cloud.sync, this.phase8.setlists, this.phase10.songNotes);
    this.overlays.profileModal.bindQuickTools({
      onZoomIn: () => this.applyZoom('in'), onZoomOut: () => this.applyZoom('out'), onToggleZoomMode: () => this.applyZoom('toggle'),
      getZoomLabel: () => this.camera.getLabel(), onToggleEarTrainer: () => this.phase4.toggleEarTrainer(),
      onToggleSustain: () => this.synth.setSustain(!this.synth.isSustainDown()), isSustainOn: () => this.synth.isSustainDown(),
      onToggleMidi: () => void this.phase4.toggleMidiPopover(), isMidiOn: () => this.phase4.midi.isConnected(),
      onCalibrate: () => void this.openCalibration(), onOpenLegend: () => this.overlays.legendModal.open(),
    });
    this.overlays.calibrationModal.bindTunerHandlers({ onVolumeThreshold: (g) => this.mic.setVolumeThreshold(g), onApplyTuning: (c) => this.mic.setCentsOffset(c) });

    this.loadSong(this.currentSong);
    this.bindGlobalListeners();
    this.updateOrientationGuard();
    this.resizeCanvases();
    requestAnimationFrame(this.frameLoop);
  }

  // ===== LAUNCH GATE, FULLSCREEN & CALIBRATION =====
  private async acceptLaunchGate(enableMic: boolean): Promise<void> {
    this.launchGateDismissed = true; this.touchOnlyPreferred = !enableMic;
    this.overlays.launchGate.classList.add('hidden');
    if (enableMic && (await this.ensureMicActive())) this.hud.showToast('Piano Mic ON! Tap Play or Calibrate next to your piano.');
    await enterFullscreenLandscape();
    this.resizeCanvases();
  }
  private async ensureMicActive(): Promise<boolean> {
    if (this.mic.isRunning()) return true;
    const perm = await ensureNativeMicPermission();
    if (!perm.granted) { this.hud.setMicActive(false); if (perm.message) this.hud.showToast(perm.message, 3800); return false; }
    const ok = await this.mic.start();
    this.hud.setMicActive(ok);
    if (ok) this.hud.setMascotMood('listening');
    return ok;
  }
  private async handleFullscreenToggle(): Promise<void> { await toggleFullscreenLandscape(); window.setTimeout(() => this.resizeCanvases(), 120); }
  private async openCalibration(): Promise<void> {
    if (!(await this.ensureMicActive())) return;
    this.pausePlayback(); void setPracticeKeepAwake(true); this.overlays.calibrationModal.open(true);
  }
  private resizeCanvases(): void { this.canvasView.resize(); this.phase3.resize(); }

  // ===== SONG, MODE & PLAYBACK CONTROLS =====
  private loadSong(song: SongTrack): void {
    this.phase5.cancelCountIn();
    this.currentSong = song;
    this.adaptedNotes = adaptSongNotes(song.notes, this.difficulty, this.handFilter);
    this.session.loadNotes(this.adaptedNotes);
    this.session.isPlaying = false;
    this.visibleRange = this.camera.snapToSong(this.adaptedNotes, this.session.mode);
    this.hud.setSongTitle(song.title); this.phase7.setSongTitle(song.title, song.composer);
    this.phase7.setPlayingState(false); this.hud.setPlaying(false);
    this.hud.setZoomLabel(this.camera.getLabel(), this.camera.autoMode);
    this.hud.updateStats(this.session.stats);
    this.timeline.configure(this.session.duration, song.sections, this.adaptedNotes);
    this.phase3.onSongLoaded(song, this.adaptedNotes, this.session.duration);
    this.phase5.onTempoChanged(); this.phase8.onSongLoaded(song, this.difficulty, this.handFilter);
    this.phase9.onSongLoaded(song); this.phase10.onSongLoaded(song);
    this.canvasView.clearEffects();
  }
  private applyZoom(kind: 'in' | 'out' | 'toggle'): void {
    if (kind === 'in') this.camera.zoomIn(); else if (kind === 'out') this.camera.zoomOut(); else this.camera.toggleAutoOrFull();
    this.hud.setZoomLabel(this.camera.getLabel(), this.camera.autoMode);
  }
  private beginActivePlayback(): void {
    this.session.isPlaying = true; this.hud.setPlaying(true); this.phase7.setPlayingState(true); this.hud.setMascotMood('listening'); void setPracticeKeepAwake(true);
  }
  private pausePlayback(): void {
    this.phase5.cancelCountIn(); this.phase8.onPause(); this.session.isPlaying = false; this.hud.setPlaying(false); this.phase7.setPlayingState(false); this.hud.setMascotMood('idle'); void setPracticeKeepAwake(false);
  }
  private async togglePlay(): Promise<void> {
    if (this.session.mode === 'free') return this.toggleFreeRecording();
    if (this.session.isPlaying || this.phase5.isCountingIn()) return this.pausePlayback();
    if (!this.touchOnlyPreferred) await this.ensureMicActive();
    if (this.phase5.startPlaybackWithOptionalCountIn(this.session.playhead <= 0.05)) {
      this.hud.setPlaying(true); this.phase7.setPlayingState(true); this.hud.setMascotMood('listening'); void setPracticeKeepAwake(true); return;
    }
    this.beginActivePlayback();
  }
  private restartSong(): void {
    this.phase5.cancelCountIn(); this.session.reset(); this.phase3.onRestartSong(); this.phase8.onReset(); this.phase9.hideRampBanner();
    this.hud.updateStats(this.session.stats); this.timeline.update(this.session.playhead); this.canvasView.clearEffects();
    if (this.phase5.startPlaybackWithOptionalCountIn(true)) { this.hud.setPlaying(true); void setPracticeKeepAwake(true); return; }
    this.beginActivePlayback();
  }
  private setMode(mode: PlayMode): void {
    this.phase5.cancelCountIn(); this.session.mode = mode; this.hud.setMode(mode); this.phase3.onModeChanged(mode === 'free');
    if (mode === 'free') {
      this.session.isPlaying = false; this.hud.setPlaying(false); this.visibleRange = this.camera.snapToSong([], 'free');
      this.hud.setFreeRecordingState(this.recorder.isRecording, this.recorder.notes.length);
      this.hud.showToast('Free Mode: Play your piano and hit Rec to capture a score!');
    } else {
      if (this.recorder.isRecording) this.recorder.stopRecording(performance.now());
      this.loadSong(this.currentSong);
    }
  }
  private setDifficulty(diff: Difficulty): void { this.difficulty = diff; this.hud.setDifficulty(diff); this.loadSong(this.currentSong); }
  private setHandFilter(hand: HandFilter): void { this.handFilter = hand; this.hud.setHandFilter(hand); this.loadSong(this.currentSong); }
  private setSpeed(speed: number): void { this.session.speed = speed; this.hud.setSpeed(speed); this.phase5.onTempoChanged(); this.phase9.onSpeedChanged(speed); }
  private toggleMute(): void { const next = !this.synth.isMuted(); this.synth.setMuted(next); this.hud.setMuted(next); }
  private async toggleMic(): Promise<void> {
    if (this.mic.isRunning()) { this.mic.stop(); this.touchOnlyPreferred = true; this.hud.setMicActive(false); this.hud.setMascotMood('idle'); }
    else { this.touchOnlyPreferred = false; if (await this.ensureMicActive()) this.hud.showToast('Phone Mic ON! Tap Calibrate next to your piano.'); }
  }

  // ===== FREE MODE & SCORE EDITOR =====
  private toggleFreeRecording(): void {
    const now = performance.now();
    if (this.recorder.isRecording) {
      this.recorder.stopRecording(now); this.hud.setFreeRecordingState(false, this.recorder.notes.length);
      this.hud.showToast(`Captured ${this.recorder.notes.length} notes! Tap Score to edit.`); void setPracticeKeepAwake(false);
    } else {
      this.recorder.startRecording(now); this.hud.setFreeRecordingState(true, this.recorder.notes.length);
      this.hud.setMascotMood('listening'); void setPracticeKeepAwake(true);
    }
  }
  private clearFreeRecording(): void { this.freeBridge.clear(); this.hud.setFreeRecordingState(false, 0); }
  private openScoreEditor(existingTrack?: SongTrack): void {
    if (this.recorder.isRecording) { this.recorder.stopRecording(performance.now()); this.hud.setFreeRecordingState(false, this.recorder.notes.length); }
    this.pausePlayback(); this.setView('editor'); this.overlays.editorView.open(existingTrack);
  }
  private setView(nextView: AppView): void {
    this.view = nextView; this.playShell.classList.toggle('hidden', nextView === 'editor');
    if (nextView === 'editor') void unlockOrientationForEditor(); else void lockPlayLandscape();
    this.updateOrientationGuard();
    if (nextView === 'play') requestAnimationFrame(() => this.resizeCanvases());
  }

  // ===== INPUT & VIEWPORT HANDLERS =====
  private syncFreeInput(midi: number, isDown: boolean): void {
    if (this.session.mode !== 'free') return;
    const cnt = isDown ? this.freeBridge.onNoteStart(midi, performance.now()) : this.freeBridge.onNoteEnd(midi, performance.now());
    this.hud.setFreeRecordingState(this.recorder.isRecording, cnt);
  }
  private handleManualPress(midi: number): void {
    if (this.manualMidis.has(midi)) return;
    this.manualMidis.add(midi); this.pendingTriggers.push(midi); this.synth.noteOn(midi, 0.8); this.syncFreeInput(midi, true);
  }
  private handleManualRelease(midi: number): void { this.manualMidis.delete(midi); this.synth.noteOff(midi); this.syncFreeInput(midi, false); }
  private handleMidiPress(midi: number, velocity: number): void { this.pendingTriggers.push(midi); this.synth.noteOn(midi, velocity); this.syncFreeInput(midi, true); }
  private handleMidiRelease(midi: number): void { this.synth.noteOff(midi); this.syncFreeInput(midi, false); }
  private handleMicUpdate(active: Set<number>, newlyTriggered: number[], tel: MicLiveTelemetry): void {
    this.overlays.calibrationModal.updateTelemetry(tel);
    const prev = this.micMidis; this.micMidis = active;
    for (const m of newlyTriggered) { this.pendingTriggers.push(m); this.syncFreeInput(m, true); }
    for (const m of prev) if (!active.has(m)) this.syncFreeInput(m, false);
  }
  private updateOrientationGuard(): void {
    const isPortraitPhone = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    const shouldBlock = this.view === 'play' && isPortraitPhone;
    this.overlays.portraitGuard.classList.toggle('hidden', !shouldBlock);
    this.overlays.launchGate.classList.toggle('hidden', shouldBlock || this.launchGateDismissed || this.view === 'editor');
  }
  private bindGlobalListeners(): void {
    const onViewport = (): void => { this.updateOrientationGuard(); if (this.view === 'play') { this.resizeCanvases(); window.setTimeout(() => this.resizeCanvases(), 180); } };
    window.addEventListener('resize', onViewport); document.addEventListener('fullscreenchange', onViewport);
    bindDesktopKeyboard({ isEnabled: () => this.view === 'play', onTogglePlay: () => void this.togglePlay(), onPress: (m) => this.handleManualPress(m), onRelease: (m) => this.handleManualRelease(m), onSustainChange: (d) => this.synth.setSustain(d) });
  }

  // ===== 60FPS MAIN LOOP =====
  private frameLoop = (nowMs: number): void => {
    const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    if (this.view === 'play') {
      const activeInput = new Set<number>([...this.manualMidis, ...this.micMidis, ...this.phase4.getMidiActiveMidis()]);
      const triggers = this.pendingTriggers.splice(0, this.pendingTriggers.length);
      this.phase5.onFrameStep(dtSec, this.session.isPlaying, this.session.isFrozenWaiting);
      const step = this.session.tick(dtSec, activeInput, triggers, nowMs);
      this.phase8.onFrameStep(this.session.playhead, this.session.speed, this.session.isPlaying, this.session.isFrozenWaiting);
      this.visibleRange = this.camera.update(this.adaptedNotes, this.session.mode, this.session.playhead, dtSec);
      const expectedMidis = step.waitingForNotes.map((n) => n.midi);
      this.mic.setDetectionHints(expectedMidis, expectedMidis.length > 1 || this.session.mode === 'free' || this.phase7.isWarmupOpen());
      for (const hit of step.matchedNotes) { this.canvasView.triggerHitEffect(hit, this.session.stats.lastJudgment?.toUpperCase()); this.hud.setMascotMood('happy'); this.phase5.analytics.recordNoteOutcome(hit.midi, true); }
      for (const wrong of step.wrongMidis) { this.canvasView.triggerWrongEffect(wrong); this.hud.setMascotMood('oops'); this.phase5.analytics.recordNoteOutcome(wrong, false); }
      this.phase3.onFrameStep(step, activeInput, nowMs);
      this.phase4.onFrameStep(dtSec, this.session.isPlaying || this.recorder.isRecording, activeInput, triggers, nowMs);
      this.phase7.onFrameStep(dtSec, activeInput, triggers, nowMs);
      if (step.finished && this.session.isPlaying) {
        this.pausePlayback(); this.hud.setMascotMood('happy'); this.phase3.onSongFinished();
        this.phase4.onSongFinished(this.session.stats); this.phase5.recordSongMastery(this.currentSong, this.session.stats, this.difficulty);
        this.phase8.onSongFinished(this.currentSong, this.session.stats); this.phase9.onSongFinished(this.currentSong, this.session.stats);
        void this.cloud.recordCompletedSong(this.currentSong, this.session.stats, this.difficulty);
      }
      this.hud.updateStats(this.session.stats); this.timeline.update(this.session.playhead);
      const hideBars = this.phase4.shouldHideFallingBars() || this.phase7.isWarmupOpen();
      const backingVis = hideBars ? { activeMidis: new Set<number>(), notes: [] } : this.phase8.getBackingVisualState();
      this.canvasView.render({
        mode: this.session.mode, playhead: this.session.playhead, isFrozenWaiting: this.session.isFrozenWaiting,
        noteStates: hideBars ? [] : this.session.noteStates, minMidi: this.visibleRange[0], maxMidi: this.visibleRange[1],
        activeInputMidis: activeInput, wrongMidis: this.session.getActiveWrongKeys(nowMs),
        backingActiveMidis: backingVis.activeMidis, backingNotes: backingVis.notes, freeTrails: this.freeBridge.trails, nowMs,
      }, dtSec);
    }
    requestAnimationFrame(this.frameLoop);
  };
}

// ===== BOOTSTRAP =====
registerOfflineServiceWorker();
const appRoot = document.getElementById('app');
if (appRoot) new PianatorApp(appRoot);
