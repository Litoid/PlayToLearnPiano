// made by alienGraphs | Phase 4 coordinator for Web MIDI, daily streaks/badges, and Ear-Trainer drills
import type { PianoSynth } from '../audio/pianoSynth';
import { WebMidiInput, type MidiDeviceInfo } from '../audio/webMidiInput';
import type { AppCloudController } from '../cloud/appCloudController';
import { PracticeProgressStore, type BadgeDefinition } from '../progress/practiceProgress';
import { EarTrainerEngine, type EarChallenge, type EarDrillMode } from '../trainer/earTrainerEngine';
import type { SessionStats } from '../types/piano';
import type { AppOverlays } from './appOverlays';
import { EarTrainerPanel } from './earTrainerPanel';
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
}

// ===== PHASE 4 COORDINATOR =====
export class Phase4Coordinator {
  public readonly midi: WebMidiInput;
  public readonly progress = new PracticeProgressStore();
  public readonly earEngine = new EarTrainerEngine();
  private earPanel: EarTrainerPanel;
  private midiPopover: HTMLElement;
  private deps: Phase4Deps;
  private earPlayTimers: number[] = [];
  private earNextTimer: number | null = null;
  private mergedProfileUid: string | null = null;

  constructor(deps: Phase4Deps) {
    this.deps = deps;

    this.midi = new WebMidiInput({
      onNoteOn: (midi, vel) => {
        deps.onMidiNoteOn(midi, vel);
        const badges = this.progress.markWebMidiUsed();
        this.announceNewBadges(badges);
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
      if (!target) return;
      if (!this.midiPopover.contains(target) && !target.closest('#btnMidi')) {
        this.midiPopover.classList.add('hidden');
      }
    });

    this.earPanel = new EarTrainerPanel(deps.stageShell, {
      onModeChange: (mode) => this.switchEarMode(mode),
      onReplay: () => this.playCurrentChallenge(),
      onNext: () => this.advanceEarChallenge(),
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

  // ===== EAR-TRAINER CONTROLS =====
  public isEarTrainerOpen(): boolean {
    return this.earPanel.isVisible();
  }

  public toggleEarTrainer(): void {
    if (this.earPanel.isVisible()) {
      this.closeEarTrainer();
      return;
    }
    this.deps.onPauseSong();
    const challenge = this.earEngine.getChallenge() ?? this.earEngine.nextChallenge();
    this.earPanel.open(challenge, this.earEngine.getStats());
    this.deps.hud.setEarTrainerActive(true);
    this.playChallengeAudio(challenge);
  }

  public closeEarTrainer(): void {
    this.clearEarTimers();
    this.earPanel.close();
    this.deps.hud.setEarTrainerActive(false);
  }

  private switchEarMode(mode: EarDrillMode): void {
    this.clearEarTimers();
    const challenge = this.earEngine.setMode(mode);
    this.earPanel.updateChallenge(challenge, this.earEngine.getStats());
    this.playChallengeAudio(challenge);
  }

  private advanceEarChallenge(): void {
    this.clearEarTimers();
    const challenge = this.earEngine.nextChallenge();
    this.earPanel.updateChallenge(challenge, this.earEngine.getStats());
    this.playChallengeAudio(challenge);
  }

  private playCurrentChallenge(): void {
    const ch = this.earEngine.getChallenge();
    if (ch) this.playChallengeAudio(ch);
  }

  private playChallengeAudio(ch: EarChallenge): void {
    this.clearEarTimers();
    if (ch.mode === 'chord') {
      for (const midi of ch.targetMidis) {
        this.deps.synth.noteOn(midi, 0.72, 1.1);
      }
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

  // ===== FRAME LOOP & PROGRESS HOOKS =====
  public onFrameStep(dtSec: number, isActivePractice: boolean, activeInput: Set<number>, triggers: number[], nowMs: number): void {
    if (isActivePractice || this.earPanel.isVisible()) {
      const minuteLogged = this.progress.recordPracticeSeconds(dtSec);
      if (minuteLogged) {
        const badges = this.progress.syncBadges(this.getExternalBadgeMetrics());
        this.announceNewBadges(badges);
        void this.syncProgressToCloud();
      }
    }

    if (this.earPanel.isVisible() && triggers.length > 0) {
      const res = this.earEngine.evaluateInput(activeInput, triggers, nowMs);
      if (res.status === 'correct') {
        this.earPanel.setFeedback(res.feedback, 'good', this.earEngine.getStats());
        this.deps.hud.setMascotMood('happy');
        const badges = this.progress.recordEarTrainerSolve();
        this.announceNewBadges(badges);
        void this.syncProgressToCloud();
        this.earNextTimer = window.setTimeout(() => this.advanceEarChallenge(), 1100);
      } else if (res.status === 'progress') {
        this.earPanel.setFeedback(res.feedback, 'good', this.earEngine.getStats());
      } else if (res.status === 'wrong') {
        this.earPanel.setFeedback(res.feedback, 'bad', this.earEngine.getStats());
        this.deps.hud.setMascotMood('oops');
      }
    }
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
