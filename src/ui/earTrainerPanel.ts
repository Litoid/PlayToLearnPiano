// made by alienGraphs | Compact floating Ear-Trainer & Scale/Chord Flash Drill UI panel
import { ICONS } from '../assets/mascot';
import type { EarChallenge, EarDrillMode, EarTrainerStats } from '../trainer/earTrainerEngine';

// ===== CALLBACKS =====
export interface EarTrainerPanelCallbacks {
  onModeChange: (mode: EarDrillMode) => void;
  onReplay: () => void;
  onNext: () => void;
  onClose: () => void;
}

// ===== EAR TRAINER PANEL =====
export class EarTrainerPanel {
  private el: HTMLElement;
  private cb: EarTrainerPanelCallbacks;
  private visible = false;
  private showHint = false;
  private feedbackText = 'Tap Replay or play your piano to echo!';
  private feedbackTone: 'neutral' | 'good' | 'bad' = 'neutral';
  private challenge: EarChallenge | null = null;
  private stats: EarTrainerStats = { solved: 0, attempts: 0, streak: 0, bestStreak: 0, accuracy: 100 };

  constructor(stageShell: HTMLElement, callbacks: EarTrainerPanelCallbacks) {
    this.cb = callbacks;
    this.el = document.createElement('section');
    this.el.className = 'ear-panel hidden';
    this.el.setAttribute('aria-label', 'Ear-Trainer & Scale Flash Drill');
    stageShell.appendChild(this.el);
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public open(challenge: EarChallenge, stats: EarTrainerStats): void {
    this.visible = true;
    this.showHint = false;
    this.challenge = challenge;
    this.stats = stats;
    this.feedbackText = 'Listen and echo via MIDI, Mic, or Touch keys!';
    this.feedbackTone = 'neutral';
    this.el.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.visible = false;
    this.el.classList.add('hidden');
  }

  public updateChallenge(challenge: EarChallenge, stats: EarTrainerStats): void {
    this.challenge = challenge;
    this.stats = stats;
    this.showHint = false;
    this.feedbackText = challenge.mode === 'scale' ? 'Play the scale notes in order!' : 'Listen & echo on your piano!';
    this.feedbackTone = 'neutral';
    if (this.visible) this.render();
  }

  public setFeedback(text: string, tone: 'neutral' | 'good' | 'bad', stats: EarTrainerStats): void {
    this.feedbackText = text;
    this.feedbackTone = tone;
    this.stats = stats;
    if (this.visible) this.render();
  }

  private render(): void {
    const ch = this.challenge;
    if (!ch) return;
    const modes: Array<{ id: EarDrillMode; label: string }> = [
      { id: 'note', label: 'Note' },
      { id: 'interval', label: 'Interval' },
      { id: 'chord', label: 'Chord' },
      { id: 'scale', label: 'Scale' },
    ];

    const modeBtns = modes
      .map(
        (m) =>
          `<button class="seg-btn elastic ${ch.mode === m.id ? 'active' : ''}" data-ear-mode="${m.id}">${m.label}</button>`
      )
      .join('');

    const progressDots = ch.sequential
      ? `<div class="ear-steps">${ch.targetMidis
          .map((_, idx) => `<span class="ear-dot ${idx < ch.stepIndex ? 'done' : idx === ch.stepIndex ? 'cur' : ''}"></span>`)
          .join('')}</div>`
      : '';

    this.el.innerHTML = `
      <div class="ear-top">
        <div class="ear-title-row">
          <span class="ear-badge">${ICONS.ear}<span>Ear-Trainer</span></span>
          <div class="seg-control compact">${modeBtns}</div>
          <span class="ear-stats">✓${this.stats.solved} • 🔥${this.stats.streak} • ${this.stats.accuracy}%</span>
          <button class="icon-btn sm elastic" data-ear="close" aria-label="Close Ear-Trainer">${ICONS.close}</button>
        </div>
        <div class="ear-prompt-row">
          <div class="ear-copy">
            <div class="ear-prompt">${ch.promptLabel}</div>
            <div class="ear-feedback ${this.feedbackTone}">${this.feedbackText}</div>
            ${this.showHint ? `<div class="ear-hint">Hint: ${ch.hintText}</div>` : ''}
            ${progressDots}
          </div>
          <div class="ear-actions">
            <button class="pill-btn primary sm elastic" data-ear="replay">${ICONS.volume}<span>Replay</span></button>
            <button class="pill-btn sm elastic" data-ear="hint">${this.showHint ? 'Hide Hint' : 'Hint'}</button>
            <button class="pill-btn accent sm elastic" data-ear="next">Next →</button>
          </div>
        </div>
      </div>
    `;

    this.el.querySelectorAll<HTMLElement>('[data-ear-mode]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onModeChange(btn.dataset.earMode as EarDrillMode));
    });
    this.el.querySelector('[data-ear="replay"]')?.addEventListener('click', () => this.cb.onReplay());
    this.el.querySelector('[data-ear="next"]')?.addEventListener('click', () => this.cb.onNext());
    this.el.querySelector('[data-ear="close"]')?.addEventListener('click', () => this.cb.onClose());
    this.el.querySelector('[data-ear="hint"]')?.addEventListener('click', () => {
      this.showHint = !this.showHint;
      this.render();
    });
  }
}
