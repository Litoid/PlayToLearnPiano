// made by alienGraphs | Phase 4/5 coordinator for Web MIDI, streaks/badges, Ear-Trainer, Sight-Reading Quiz & Chord Drills
import type { PianoSynth } from '../audio/pianoSynth';
import { WebMidiInput, type MidiDeviceInfo } from '../audio/webMidiInput';
import type { AppCloudController } from '../cloud/appCloudController';
import { PracticeProgressStore, type BadgeDefinition } from '../progress/practiceProgress';
import { EarTrainerEngine, type EarChallenge, type EarDrillMode } from '../trainer/earTrainerEngine';
import {
  ChordProgressionEngine,
  SightReadingQuizEngine,
  type SightCardKind,
  type TrainerMode,
} from '../trainer/sightAndProgressionEngine';
import type { SessionStats } from '../types/piano';
import type { AppOverlays } from './appOverlays';
import { EarTrainerPanel, type TrainerViewState } from './earTrainerPanel';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase4Deps {
  root: HTMLElement;
  stageShell: HTMLElement;
  synth: PianoSynth;
  hud: TopHud;
  overlays: AppOverlays;
  cloud: AppCloudController;
  onMidiNoteOn: (midi: number, velocity: number) => void;
  onMidiNoteOff: (midi: number) => void;
  onPauseSong: () => void;
  onSightQuizResult?: (responseMs: number, isTriad: boolean, correct: boolean, targetMidis: number[]) => void;
}

// ===== PHASE 4/5 TRAINER & MIDI COORDINATOR =====
export class Phase4Coordinator {
  public readonly midi: WebMidiInput;
  public readonly progress = new PracticeProgressStore();
  public readonly earEngine = new EarTrainerEngine();
  public readonly sightEngine = new SightReadingQuizEngine();
  public readonly progEngine = new ChordProgressionEngine();
  private earPanel: EarTrainerPanel;
  private midiPopover: HTMLElement;
  private deps: Phase4Deps;
  private trainerMode: TrainerMode = 'note';
  private earPlayTimers: number[] = [];
  private earNextTimer: number | null = null;
  private mergedProfileUid: string | null = null;

  constructor(deps: Phase4Deps) {
    this.deps = deps;

    this.midi = new WebMidiInput({
      onNoteOn: (midi, vel) => {
        deps.onMidiNoteOn(midi, vel);
        this.announceNewBadges(this.progress.markWebMidiUsed());
      },
      onNoteOff: (midi) => deps.onMidiNoteOff(midi),
      onSustainChange: (down) => {
        deps.synth.setSustain(down);
        deps.hud.setMidiSustain(down);
      },
      onDevicesChanged: (devices, selectedId, connected) => {
        deps.hud.setMidiState(connected, devices, selectedId);
        this.renderMidiPopover(devices, selectedId, connected);
      },
    });

    this.midiPopover = document.createElement('div');
    this.midiPopover.className = 'midi-popover hidden';
    deps.root.appendChild(this.midiPopover);
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && !this.midiPopover.contains(target) && !target.closest('#btnMidi')) {
        this.midiPopover.classList.add('hidden');
      }
    });

    this.earPanel = new EarTrainerPanel(deps.stageShell, {
      onModeChange: (mode) => this.switchTrainerMode(mode),
      onSightKindChange: (kind) => this.switchSightKind(kind),
      onReplay: () => this.playCurrentTrainerAudio(),
      onNext: () => this.advanceTrainerChallenge(),
      onClose: () => this.closeEarTrainer(),
    });

    deps.overlays.profileModal.bindProgressHandler((mins) => {
      this.progress.setDailyGoal(mins);
      void this.syncProgressToCloud();
      deps.hud.showToast(`Daily practice goal set to ${mins} min/day!`, 2200);
    });

    this.progress.subscribe((data, summary) => {
      deps.overlays.profileModal.updateProgress(data, summary);
    });

    deps.cloud.sync.subscribe((snap) => {
      if (snap.user && snap.profile && this.mergedProfileUid !== snap.user.uid) {
        this.mergedProfileUid = snap.user.uid;
        this.progress.mergeFromCloudProfile(snap.profile);
        const badges = this.progress.syncBadges({
          totalSessions: snap.profile.totalSessions,
          bestNoteStreak: snap.profile.bestStreak,
          bestAccuracy: snap.profile.avgAccuracy,
        });
        this.announceNewBadges(badges);
        void this.syncProgressToCloud();
      } else if (!snap.user) {
        this.mergedProfileUid = null;
      }
    });
  }

  // ===== WEB MIDI CONTROLS =====
  public async toggleMidiPopover(): Promise<void> {
    if (!this.midi.isConnected()) {
      const res = await this.midi.connect();
      if (!res.ok) {
        this.deps.hud.showToast(res.error || 'Web MIDI unavailable.', 3600);
        return;
      }
      const count = res.devices.length;
      this.deps.hud.showToast(
        count > 0 ? `MIDI Ready: ${res.devices[0].name}` : 'Web MIDI ON — plug in a USB or Bluetooth piano!',
        3000
      );
      if (count > 1) this.midiPopover.classList.remove('hidden');
      return;
    }
    this.midiPopover.classList.toggle('hidden');
  }

  public getMidiActiveMidis(): Set<number> {
    return this.midi.getActiveMidis();
  }

  private renderMidiPopover(devices: MidiDeviceInfo[], selectedId: string, connected: boolean): void {
    const items = [
      `<button class="midi-opt ${selectedId === 'all' ? 'active' : ''}" data-midi-id="all">All MIDI Inputs (${devices.length})</button>`,
      ...devices.map(
        (d) =>
          `<button class="midi-opt ${selectedId === d.id ? 'active' : ''}" data-midi-id="${this.escapeHtml(d.id)}">${this.escapeHtml(d.name)}</button>`
      ),
    ].join('');

    this.midiPopover.innerHTML = `
      <div class="midi-pop-head">
        <strong>USB / Bluetooth MIDI</strong>
        <span class="midi-status-tag ${connected ? 'on' : ''}">${connected ? 'Active' : 'Off'}</span>
      </div>
      <div class="midi-pop-list">${items}</div>
      <div class="midi-pop-foot">
        <span>Velocity &amp; Sustain (CC64) supported</span>
        <button class="pill-btn sm" data-midi-act="disconnect">Disconnect</button>
      </div>
    `;

    this.midiPopover.querySelectorAll<HTMLElement>('[data-midi-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.midi.selectDevice(btn.dataset.midiId || 'all');
        this.midiPopover.classList.add('hidden');
      });
    });
    this.midiPopover.querySelector('[data-midi-act="disconnect"]')?.addEventListener('click', () => {
      this.midi.disconnect();
      this.midiPopover.classList.add('hidden');
      this.deps.hud.showToast('Web MIDI disconnected.', 2000);
    });
  }

  // ===== TRAINER (EAR + SIGHT-READING + CHORD PROGRESSIONS) =====
  public isEarTrainerOpen(): boolean { return this.earPanel.isVisible(); }
  public shouldHideFallingBars(): boolean { return this.earPanel.isVisible() && (this.trainerMode === 'sight' || this.trainerMode === 'progression'); }

  public toggleEarTrainer(): void {
    if (this.earPanel.isVisible()) return this.closeEarTrainer();
    this.deps.onPauseSong();
    this.ensureCurrentChallenge();
    this.earPanel.open(this.buildViewState(), this.defaultPromptFeedback());
    this.deps.hud.setEarTrainerActive(true);
    if (this.trainerMode !== 'sight') this.playCurrentTrainerAudio();
  }

  public closeEarTrainer(): void {
    this.clearEarTimers();
    this.earPanel.close();
    this.deps.hud.setEarTrainerActive(false);
  }

  private ensureCurrentChallenge(): void {
    if (this.trainerMode === 'sight' && !this.sightEngine.getCard()) this.sightEngine.nextCard(performance.now());
    else if (this.trainerMode === 'progression' && !this.progEngine.getChallenge()) this.progEngine.nextChallenge();
    else if (this.trainerMode !== 'sight' && this.trainerMode !== 'progression' && !this.earEngine.getChallenge()) this.earEngine.nextChallenge();
  }

  private switchTrainerMode(mode: TrainerMode): void {
    this.clearEarTimers();
    this.trainerMode = mode;
    this.earPanel.resetHint();
    if (mode === 'sight') this.sightEngine.nextCard(performance.now());
    else if (mode === 'progression') this.progEngine.nextChallenge();
    else this.earEngine.setMode(mode as EarDrillMode);
    this.earPanel.updateView(this.buildViewState(), this.defaultPromptFeedback(), 'neutral');
    if (mode !== 'sight') this.playCurrentTrainerAudio();
  }

  private switchSightKind(kind: SightCardKind): void {
    this.clearEarTimers();
    this.sightEngine.setKind(kind, performance.now());
    this.earPanel.resetHint();
    this.earPanel.updateView(this.buildViewState(), 'Read the staff and play!', 'neutral');
  }

  private advanceTrainerChallenge(): void {
    this.clearEarTimers();
    this.earPanel.resetHint();
    if (this.trainerMode === 'sight') this.sightEngine.nextCard(performance.now());
    else if (this.trainerMode === 'progression') this.progEngine.nextChallenge();
    else this.earEngine.nextChallenge();
    this.earPanel.updateView(this.buildViewState(), this.defaultPromptFeedback(), 'neutral');
    if (this.trainerMode !== 'sight') this.playCurrentTrainerAudio();
  }

  private defaultPromptFeedback(): string {
    if (this.trainerMode === 'sight') return 'Read the Grand Staff note/triad and play it!';
    if (this.trainerMode === 'progression') return 'Play each highlighted chord in the progression!';
    if (this.trainerMode === 'scale') return 'Play the scale notes in order!';
    return 'Listen & echo via MIDI, Mic, or Touch keys!';
  }

  private playCurrentTrainerAudio(): void {
    this.clearEarTimers();
    if (this.trainerMode === 'sight') {
      const card = this.sightEngine.getCard();
      if (card) for (const m of card.targetMidis) this.deps.synth.noteOn(m, 0.72, 0.9);
      return;
    }
    if (this.trainerMode === 'progression') {
      const prog = this.progEngine.getChallenge();
      if (!prog) return;
      prog.steps.forEach((step, idx) => {
        const t = window.setTimeout(() => {
          for (const m of step.targetMidis) this.deps.synth.noteOn(m, 0.65, 0.65);
        }, idx * 620);
        this.earPlayTimers.push(t);
      });
      return;
    }
    const ch = this.earEngine.getChallenge();
    if (ch) this.playEarChallengeAudio(ch);
  }

  private playEarChallengeAudio(ch: EarChallenge): void {
    if (ch.mode === 'chord') {
      for (const midi of ch.targetMidis) this.deps.synth.noteOn(midi, 0.72, 1.1);
      return;
    }
    const stepMs = ch.mode === 'scale' ? 280 : 480;
    ch.targetMidis.forEach((midi, idx) => {
      const t = window.setTimeout(() => this.deps.synth.noteOn(midi, 0.78, 0.65), idx * stepMs);
      this.earPlayTimers.push(t);
    });
  }

  private clearEarTimers(): void {
    for (const id of this.earPlayTimers) window.clearTimeout(id);
    this.earPlayTimers = [];
    if (this.earNextTimer !== null) {
      window.clearTimeout(this.earNextTimer);
      this.earNextTimer = null;
    }
  }

  private buildViewState(): TrainerViewState {
    return {
      mode: this.trainerMode,
      earChallenge: this.earEngine.getChallenge(),
      earStats: this.earEngine.getStats(),
      sightCard: this.sightEngine.getCard(),
      sightKind: this.sightEngine.getKind(),
      sightMatchedMidis: this.sightEngine.getMatchedMidis(),
      sightStats: this.sightEngine.getStats(),
      progression: this.progEngine.getChallenge(),
      progressionStats: this.progEngine.getStats(),
    };
  }

  // ===== FRAME LOOP & PROGRESS HOOKS =====
  public onFrameStep(dtSec: number, isActivePractice: boolean, activeInput: Set<number>, triggers: number[], nowMs: number): void {
    if (isActivePractice || this.earPanel.isVisible()) {
      const minuteLogged = this.progress.recordPracticeSeconds(dtSec);
      if (minuteLogged) {
        this.announceNewBadges(this.progress.syncBadges(this.getExternalBadgeMetrics()));
        void this.syncProgressToCloud();
      }
    }

    if (!this.earPanel.isVisible() || triggers.length === 0) return;

    if (this.trainerMode === 'sight') {
      const card = this.sightEngine.getCard();
      const res = this.sightEngine.evaluateInput(activeInput, triggers, nowMs);
      if (res.status === 'correct') {
        if (card && res.responseMs) this.deps.onSightQuizResult?.(res.responseMs, card.isTriad, true, card.targetMidis);
        this.earPanel.setFeedback(res.feedback, 'good', { ...this.buildViewState(), sightMatchedMidis: res.matchedMidis });
        this.onTrainerSolved(950);
      } else if (res.status === 'progress') {
        this.earPanel.setFeedback(res.feedback, 'good', { ...this.buildViewState(), sightMatchedMidis: res.matchedMidis });
      } else if (res.status === 'wrong') {
        if (card) this.deps.onSightQuizResult?.(Math.max(100, nowMs - card.shownAtMs), card.isTriad, false, card.targetMidis);
        this.earPanel.setFeedback(res.feedback, 'bad', this.buildViewState());
        this.deps.hud.setMascotMood('oops');
      }
      return;
    }

    if (this.trainerMode === 'progression') {
      const res = this.progEngine.evaluateInput(activeInput, triggers, nowMs);
      if (res.status === 'correct') {
        this.earPanel.setFeedback(res.feedback, 'good', this.buildViewState());
        this.onTrainerSolved(1250);
      } else if (res.status === 'chord_done' || res.status === 'progress') {
        this.earPanel.setFeedback(res.feedback, 'good', this.buildViewState());
        if (res.status === 'chord_done') this.deps.hud.setMascotMood('happy');
      } else if (res.status === 'wrong') {
        this.earPanel.setFeedback(res.feedback, 'bad', this.buildViewState());
        this.deps.hud.setMascotMood('oops');
      }
      return;
    }

    const res = this.earEngine.evaluateInput(activeInput, triggers, nowMs);
    if (res.status === 'correct') {
      this.earPanel.setFeedback(res.feedback, 'good', this.buildViewState());
      this.onTrainerSolved(1100);
    } else if (res.status === 'progress') {
      this.earPanel.setFeedback(res.feedback, 'good', this.buildViewState());
    } else if (res.status === 'wrong') {
      this.earPanel.setFeedback(res.feedback, 'bad', this.buildViewState());
      this.deps.hud.setMascotMood('oops');
    }
  }

  private onTrainerSolved(nextDelayMs: number): void {
    this.deps.hud.setMascotMood('happy');
    this.announceNewBadges(this.progress.recordEarTrainerSolve());
    void this.syncProgressToCloud();
    this.earNextTimer = window.setTimeout(() => this.advanceTrainerChallenge(), nextDelayMs);
  }

  public onSongFinished(stats: SessionStats): void {
    if (this.progress.getSummary().todayMinutes === 0) this.progress.addMinutes(1);
    const snap = this.deps.cloud.sync.getSnapshot();
    const badges = this.progress.syncBadges({
      totalSessions: (snap.profile?.totalSessions ?? 0) + 1,
      bestNoteStreak: Math.max(snap.profile?.bestStreak ?? 0, stats.maxStreak),
      bestAccuracy: Math.max(snap.profile?.avgAccuracy ?? 0, stats.accuracy),
    });
    this.announceNewBadges(badges);
    void this.syncProgressToCloud();
  }

  private getExternalBadgeMetrics(): { totalSessions: number; bestNoteStreak: number; bestAccuracy: number } {
    const profile = this.deps.cloud.sync.getSnapshot().profile;
    return {
      totalSessions: profile?.totalSessions ?? 0,
      bestNoteStreak: profile?.bestStreak ?? 0,
      bestAccuracy: profile?.avgAccuracy ?? 0,
    };
  }

  private announceNewBadges(badges: BadgeDefinition[]): void {
    if (badges.length === 0) return;
    const first = badges[0];
    this.deps.hud.setMascotMood('happy');
    this.deps.hud.showToast(`Badge Unlocked: ${first.icon} ${first.title} — ${first.description}`, 3600);
  }

  private async syncProgressToCloud(): Promise<void> {
    if (!this.deps.cloud.sync.isSignedIn()) return;
    await this.deps.cloud.sync.saveProgressFields(this.progress.toCloudFields());
  }

  private escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
