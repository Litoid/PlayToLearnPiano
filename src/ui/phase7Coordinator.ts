// made by alienGraphs | Phase 7 coordinator for Stage Song Title overlay, Live Chord HUD Ribbon, Daily Warmup, and Library Mastery sync
import '../styles/phase7Modals.css';
import type { PianoSynth } from '../audio/pianoSynth';
import { detectLiveChord } from '../engine/chordDetector';
import { computeWeakNotes, type PracticeAnalyticsStore } from '../progress/practiceAnalytics';
import type { PracticeProgressStore } from '../progress/practiceProgress';
import { DailyWarmupEngine, type WarmupSnapshot } from '../trainer/dailyWarmupEngine';
import type { AppOverlays } from './appOverlays';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase7Deps {
  stageShell: HTMLElement;
  synth: PianoSynth;
  hud: TopHud;
  overlays: AppOverlays;
  progress: PracticeProgressStore;
  analytics: PracticeAnalyticsStore;
  getKeySignature: () => string;
  onPauseSong: () => void;
}

const WARMUP_XP_KEY = 'pianator_warmup_xp_v1';

// ===== PHASE 7 COORDINATOR =====
export class Phase7Coordinator {
  public readonly warmup = new DailyWarmupEngine();
  private deps: Phase7Deps;
  private stageTitleEl: HTMLElement;
  private chordRibbonEl: HTMLElement;
  private warmupPanelEl: HTMLElement;
  private lastChordHtml = '';
  private lastChordSeenMs = 0;
  private demoTimers: number[] = [];

  constructor(deps: Phase7Deps) {
    this.deps = deps;

    // Top-left stage song title overlay (bright on pause, fades gently while playing)
    this.stageTitleEl = document.createElement('div');
    this.stageTitleEl.className = 'stage-song-title';
    this.stageTitleEl.id = 'stageSongTitle';
    deps.stageShell.appendChild(this.stageTitleEl);

    // Compact Live Chord-Name & Scale-Degree HUD Ribbon above the keyboard
    this.chordRibbonEl = document.createElement('div');
    this.chordRibbonEl.className = 'chord-hud-ribbon hidden';
    this.chordRibbonEl.id = 'chordHudRibbon';
    this.chordRibbonEl.setAttribute('aria-live', 'polite');
    deps.stageShell.appendChild(this.chordRibbonEl);

    // Guided 3-Minute Daily Practice Warmup panel
    this.warmupPanelEl = document.createElement('div');
    this.warmupPanelEl.className = 'warmup-panel hidden';
    this.warmupPanelEl.id = 'dailyWarmupPanel';
    deps.stageShell.appendChild(this.warmupPanelEl);

    // Sync local analytics mastery into Song Library modal cards
    deps.analytics.subscribe((data) => {
      deps.overlays.libraryModal.setMastery(data.songMastery);
    });
  }

  // ===== STAGE SONG TITLE OVERLAY =====
  public setSongTitle(title: string, composer?: string): void {
    const sub = composer ? `<span class="stage-song-sub">${this.escapeHtml(composer)}</span>` : '';
    this.stageTitleEl.innerHTML = `<span class="stage-song-name">${this.escapeHtml(title)}</span>${sub}`;
  }

  public setPlayingState(playing: boolean): void {
    this.stageTitleEl.classList.toggle('is-playing', playing);
  }

  // ===== DAILY WARMUP CONTROLS =====
  public isWarmupOpen(): boolean {
    return this.warmup.isActive();
  }

  public toggleWarmup(): void {
    if (this.warmup.isActive()) {
      this.closeWarmup();
      return;
    }
    this.deps.onPauseSong();
    const weak = computeWeakNotes(this.deps.analytics.getData().noteStats, 6);
    const snap = this.warmup.start(weak);
    this.deps.hud.setWarmupActive(true);
    this.warmupPanelEl.classList.remove('hidden');
    this.renderWarmup(snap);
    this.playWarmupDemo();
  }

  public closeWarmup(): void {
    this.clearDemoTimers();
    this.warmup.stop();
    this.deps.hud.setWarmupActive(false);
    this.warmupPanelEl.classList.add('hidden');
  }

  private playWarmupDemo(): void {
    this.clearDemoTimers();
    const midis = this.warmup.getCurrentDemoMidis();
    const snap = this.warmup.getSnapshot();
    if (snap.stepId === 'cadence') {
      for (const m of midis) this.deps.synth.noteOn(m, 0.68, 0.85);
      return;
    }
    midis.forEach((m, idx) => {
      const t = window.setTimeout(() => this.deps.synth.noteOn(m, 0.72, 0.42), idx * 210);
      this.demoTimers.push(t);
    });
  }

  private clearDemoTimers(): void {
    for (const id of this.demoTimers) window.clearTimeout(id);
    this.demoTimers = [];
  }

  // ===== FRAME UPDATE (CHORD HUD + WARMUP INPUT) =====
  public onFrameStep(dtSec: number, activeInput: Set<number>, triggers: number[], nowMs: number): void {
    this.updateChordRibbon(activeInput, nowMs);

    if (!this.warmup.isActive()) return;
    this.warmup.tick(dtSec);

    if (triggers.length === 0) return;
    const res = this.warmup.evaluateInput(activeInput, triggers);
    if (res.progressed || res.snapshot.feedbackTone === 'bad') {
      this.renderWarmup(res.snapshot);
    }
    if (res.completed) {
      this.awardWarmupCredit(res.snapshot);
    } else if (res.stepAdvanced) {
      this.deps.hud.setMascotMood('happy');
      window.setTimeout(() => {
        if (this.warmup.isActive()) this.playWarmupDemo();
      }, 320);
    }
  }

  private updateChordRibbon(activeInput: Set<number>, nowMs: number): void {
    const reading = detectLiveChord(activeInput, this.deps.getKeySignature());
    if (reading) {
      this.lastChordSeenMs = nowMs;
      const degreeTag = reading.scaleDegree
        ? `<span class="chord-degree-pill">${this.escapeHtml(reading.scaleDegree)}</span>`
        : '';
      const html = `
        <span class="chord-name">${this.escapeHtml(reading.label)}</span>
        <span class="chord-notes">(${this.escapeHtml(reading.notesLabel)})</span>
        ${degreeTag}
      `;
      if (html !== this.lastChordHtml) {
        this.lastChordHtml = html;
        this.chordRibbonEl.innerHTML = html;
      }
      this.chordRibbonEl.classList.remove('hidden', 'fading');
      return;
    }

    if (this.lastChordSeenMs > 0) {
      const age = nowMs - this.lastChordSeenMs;
      if (age > 950) {
        this.chordRibbonEl.classList.add('hidden');
        this.lastChordSeenMs = 0;
      } else if (age > 550) {
        this.chordRibbonEl.classList.add('fading');
      }
    }
  }

  private onWarmupCompleted: ((xpReward: number) => number) | null = null;

  public bindWarmupCompletionHandler(fn: (xpReward: number) => number): void {
    this.onWarmupCompleted = fn;
  }

  private awardWarmupCredit(snap: WarmupSnapshot): void {
    this.deps.progress.addMinutes(snap.minutesReward);
    const totalXp = this.onWarmupCompleted ? this.onWarmupCompleted(snap.xpReward) : this.addWarmupXp(snap.xpReward);
    this.deps.hud.setMascotMood('happy');
    this.deps.hud.showToast(
      `Daily Warmup Done! +${snap.xpReward} XP (Total ${totalXp} XP) & +${snap.minutesReward}m streak credit!`,
      3800
    );
  }

  private addWarmupXp(delta: number): number {
    try {
      const prev = Number(localStorage.getItem(WARMUP_XP_KEY) || '0') || 0;
      const next = prev + delta;
      localStorage.setItem(WARMUP_XP_KEY, String(next));
      return next;
    } catch {
      return delta;
    }
  }

  // ===== WARMUP PANEL RENDERER =====
  private renderWarmup(snap: WarmupSnapshot): void {
    const stepLabels = ['1. 5-Finger Scale', '2. Weak-Note Flash', '3. I–V–vi–IV'];
    const pills = stepLabels
      .map((lbl, idx) => {
        const cls = snap.completed || idx < snap.stepIndex ? 'done' : idx === snap.stepIndex ? 'active' : '';
        return `<span class="warmup-pill ${cls}">${lbl}</span>`;
      })
      .join('');

    const targets = snap.targetLabels
      .map((lbl, idx) => {
        const cls = snap.completed || idx < snap.subProgress ? 'hit' : idx === snap.currentTargetIndex ? 'current' : '';
        return `<span class="warmup-target ${cls}">${this.escapeHtml(lbl)}</span>`;
      })
      .join('');

    this.warmupPanelEl.innerHTML = `
      <div class="warmup-head">
        <div class="warmup-title-wrap">
          <strong>3-Min Daily Warmup</strong>
          <div class="warmup-pills">${pills}</div>
        </div>
        <div class="warmup-head-actions">
          ${!snap.completed ? `<button class="pill-btn sm elastic" data-w-act="demo">Hear</button>` : ''}
          ${!snap.completed ? `<button class="pill-btn sm elastic" data-w-act="skip">Skip</button>` : ''}
          <button class="icon-btn sm elastic" data-w-act="close" aria-label="Close">✕</button>
        </div>
      </div>
      <div class="warmup-body">
        <div class="warmup-instruction">${this.escapeHtml(snap.instruction)}</div>
        <div class="warmup-targets">${targets}</div>
        <div class="warmup-feedback ${snap.feedbackTone}">${this.escapeHtml(snap.feedback)}</div>
        ${
          snap.completed
            ? `<div class="warmup-done-row">
                <span class="warmup-reward-tag">+${snap.xpReward} XP • +${snap.minutesReward}m Streak</span>
                <button class="pill-btn primary sm elastic" data-w-act="close">Start Practicing</button>
              </div>`
            : ''
        }
      </div>
    `;

    this.warmupPanelEl.querySelectorAll('[data-w-act="close"]').forEach((b) =>
      b.addEventListener('click', () => this.closeWarmup())
    );
    this.warmupPanelEl.querySelector('[data-w-act="demo"]')?.addEventListener('click', () => this.playWarmupDemo());
    this.warmupPanelEl.querySelector('[data-w-act="skip"]')?.addEventListener('click', () => {
      const res = this.warmup.skipStep();
      this.renderWarmup(res.snapshot);
      if (res.completed) this.awardWarmupCredit(res.snapshot);
      else this.playWarmupDemo();
    });
  }

  private escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
