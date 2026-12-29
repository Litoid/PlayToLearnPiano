// made by alienGraphs | Floating Practice Trainer panel (Ear-Trainer, Sight-Reading Flash Quiz & Chord Progressions)
import { ICONS } from '../assets/mascot';
import { renderSightFlashStaff } from '../renderer/sightFlashStaff';
import type { EarChallenge, EarTrainerStats } from '../trainer/earTrainerEngine';
import type {
  ChordProgressionChallenge,
  ProgressionStats,
  SightCard,
  SightCardKind,
  SightQuizStats,
  TrainerMode,
} from '../trainer/sightAndProgressionEngine';

// ===== CALLBACKS & STATE =====
export interface EarTrainerPanelCallbacks {
  onModeChange: (mode: TrainerMode) => void;
  onSightKindChange?: (kind: SightCardKind) => void;
  onReplay: () => void;
  onNext: () => void;
  onClose: () => void;
}

export interface TrainerViewState {
  mode: TrainerMode;
  earChallenge: EarChallenge | null;
  earStats: EarTrainerStats;
  sightCard: SightCard | null;
  sightKind: SightCardKind;
  sightMatchedMidis: number[];
  sightStats: SightQuizStats;
  progression: ChordProgressionChallenge | null;
  progressionStats: ProgressionStats;
}

// ===== PRACTICE TRAINER PANEL =====
export class EarTrainerPanel {
  private el: HTMLElement;
  private cb: EarTrainerPanelCallbacks;
  private visible = false;
  private showHint = false;
  private feedbackText = 'Tap Replay or play your piano to echo!';
  private feedbackTone: 'neutral' | 'good' | 'bad' = 'neutral';
  private state: TrainerViewState = {
    mode: 'note',
    earChallenge: null,
    earStats: { solved: 0, attempts: 0, streak: 0, bestStreak: 0, accuracy: 100 },
    sightCard: null,
    sightKind: 'mixed',
    sightMatchedMidis: [],
    sightStats: {
      solved: 0,
      attempts: 0,
      streak: 0,
      bestStreak: 0,
      accuracy: 100,
      lastResponseMs: null,
      avgResponseMs: null,
      bestResponseMs: null,
    },
    progression: null,
    progressionStats: { completed: 0, chordsSolved: 0, attempts: 0, streak: 0, accuracy: 100 },
  };

  constructor(stageShell: HTMLElement, callbacks: EarTrainerPanelCallbacks) {
    this.cb = callbacks;
    this.el = document.createElement('section');
    this.el.className = 'ear-panel hidden';
    this.el.setAttribute('aria-label', 'Ear-Trainer, Sight-Reading Quiz & Chord Progressions');
    stageShell.appendChild(this.el);
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public getMode(): TrainerMode {
    return this.state.mode;
  }

  public open(view: Partial<TrainerViewState>, feedback = 'Listen and echo via MIDI, Mic, or Touch keys!'): void {
    this.visible = true;
    this.showHint = false;
    this.state = { ...this.state, ...view };
    this.feedbackText = feedback;
    this.feedbackTone = 'neutral';
    this.el.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.visible = false;
    this.el.classList.add('hidden');
  }

  public updateView(view: Partial<TrainerViewState>, feedback?: string, tone: 'neutral' | 'good' | 'bad' = 'neutral'): void {
    this.state = { ...this.state, ...view };
    if (feedback !== undefined) {
      this.feedbackText = feedback;
      this.feedbackTone = tone;
    }
    if (this.visible) this.render();
  }

  public resetHint(): void {
    this.showHint = false;
  }

  public setFeedback(text: string, tone: 'neutral' | 'good' | 'bad', view?: Partial<TrainerViewState>): void {
    if (view) this.state = { ...this.state, ...view };
    this.feedbackText = text;
    this.feedbackTone = tone;
    if (this.visible) this.render();
  }

  // ===== RENDERING =====
  private render(): void {
    const { mode } = this.state;
    const modes: Array<{ id: TrainerMode; label: string }> = [
      { id: 'note', label: 'Note' },
      { id: 'interval', label: 'Interval' },
      { id: 'chord', label: 'Chord' },
      { id: 'scale', label: 'Scale' },
      { id: 'sight', label: 'Sight' },
      { id: 'progression', label: 'Prog' },
    ];

    const modeBtns = modes
      .map((m) => `<button class="seg-btn elastic ${mode === m.id ? 'active' : ''}" data-ear-mode="${m.id}">${m.label}</button>`)
      .join('');

    const statsHtml = this.buildStatsSummary();
    const bodyHtml =
      mode === 'sight'
        ? this.buildSightBody()
        : mode === 'progression'
          ? this.buildProgressionBody()
          : this.buildEarBody();

    this.el.innerHTML = `
      <div class="ear-top">
        <div class="ear-title-row">
          <span class="ear-badge">${ICONS.ear}<span>Trainer</span></span>
          <div class="seg-control compact">${modeBtns}</div>
          <span class="ear-stats">${statsHtml}</span>
          <button class="icon-btn sm elastic" data-ear="close" aria-label="Close Trainer">${ICONS.close}</button>
        </div>
        ${bodyHtml}
      </div>
    `;

    this.bindEvents();
    this.drawStaffIfPresent();
  }

  private buildStatsSummary(): string {
    if (this.state.mode === 'sight') {
      const s = this.state.sightStats;
      const avg = s.avgResponseMs ? `${(s.avgResponseMs / 1000).toFixed(1)}s` : '—';
      return `⚡${avg} • ✓${s.solved} • ${s.accuracy}%`;
    }
    if (this.state.mode === 'progression') {
      const p = this.state.progressionStats;
      return `✓${p.completed} prog • 🔥${p.streak} • ${p.accuracy}%`;
    }
    const e = this.state.earStats;
    return `✓${e.solved} • 🔥${e.streak} • ${e.accuracy}%`;
  }

  private buildEarBody(): string {
    const ch = this.state.earChallenge;
    if (!ch) return '';
    const dots = ch.sequential
      ? `<div class="ear-steps">${ch.targetMidis
          .map((_, idx) => `<span class="ear-dot ${idx < ch.stepIndex ? 'done' : idx === ch.stepIndex ? 'cur' : ''}"></span>`)
          .join('')}</div>`
      : '';
    return `
      <div class="ear-prompt-row">
        <div class="ear-copy">
          <div class="ear-prompt">${ch.promptLabel}</div>
          <div class="ear-feedback ${this.feedbackTone}">${this.feedbackText}</div>
          ${this.showHint ? `<div class="ear-hint">Hint: ${ch.hintText}</div>` : ''}
          ${dots}
        </div>
        <div class="ear-actions">
          <button class="pill-btn primary sm elastic" data-ear="replay">${ICONS.volume}<span>Replay</span></button>
          <button class="pill-btn sm elastic" data-ear="hint">${this.showHint ? 'Hide' : 'Hint'}</button>
          <button class="pill-btn accent sm elastic" data-ear="next">Next →</button>
        </div>
      </div>
    `;
  }

  private buildSightBody(): string {
    const card = this.state.sightCard;
    if (!card) return '';
    const kinds: Array<{ id: SightCardKind; label: string }> = [
      { id: 'mixed', label: 'Mix' },
      { id: 'notes', label: 'Notes' },
      { id: 'triads', label: 'Triads' },
    ];
    const kindBtns = kinds
      .map(
        (k) =>
          `<button class="seg-btn elastic ${this.state.sightKind === k.id ? 'active' : ''}" data-sight-kind="${k.id}">${k.label}</button>`
      )
      .join('');
    const bestStr = this.state.sightStats.bestResponseMs
      ? `Best ${(this.state.sightStats.bestResponseMs / 1000).toFixed(2)}s`
      : 'Play via MIDI, Mic or Touch';

    return `
      <div class="sight-layout">
        <div class="sight-staff-wrap">
          <canvas id="sightFlashCanvas" class="sight-flash-canvas"></canvas>
        </div>
        <div class="sight-meta">
          <div class="sight-head-row">
            <span class="ear-prompt">${card.label}</span>
            <div class="seg-control compact">${kindBtns}</div>
          </div>
          <div class="ear-feedback ${this.feedbackTone}">${this.feedbackText}</div>
          <div class="sight-speed-line">${bestStr}</div>
          ${this.showHint ? `<div class="ear-hint">Hint: ${card.hintText}</div>` : ''}
          <div class="ear-actions">
            <button class="pill-btn sm elastic" data-ear="replay">${ICONS.volume}<span>Hear</span></button>
            <button class="pill-btn sm elastic" data-ear="hint">${this.showHint ? 'Hide' : 'Hint'}</button>
            <button class="pill-btn accent sm elastic" data-ear="next">Skip →</button>
          </div>
        </div>
      </div>
    `;
  }

  private buildProgressionBody(): string {
    const prog = this.state.progression;
    if (!prog) return '';
    const pills = prog.steps
      .map((s, idx) => {
        const cls = idx < prog.stepIndex ? 'done' : idx === prog.stepIndex ? 'cur' : '';
        return `<span class="prog-pill ${cls}"><b>${s.roman}</b> ${s.symbol}</span>`;
      })
      .join('<span class="prog-arrow">→</span>');

    const cur = prog.steps[Math.min(prog.stepIndex, prog.steps.length - 1)];
    return `
      <div class="sight-layout">
        <div class="sight-staff-wrap">
          <canvas id="sightFlashCanvas" class="sight-flash-canvas"></canvas>
        </div>
        <div class="sight-meta">
          <div class="ear-prompt">${prog.name} <span class="prog-key-tag">${prog.keyLabel}</span></div>
          <div class="prog-pills-row">${pills}</div>
          <div class="ear-feedback ${this.feedbackTone}">${this.feedbackText}</div>
          ${this.showHint && cur ? `<div class="ear-hint">Play ${cur.symbol} tones (any octave/inversion)</div>` : ''}
          <div class="ear-actions">
            <button class="pill-btn primary sm elastic" data-ear="replay">${ICONS.volume}<span>Demo</span></button>
            <button class="pill-btn sm elastic" data-ear="hint">${this.showHint ? 'Hide' : 'Hint'}</button>
            <button class="pill-btn accent sm elastic" data-ear="next">Next →</button>
          </div>
        </div>
      </div>
    `;
  }

  private drawStaffIfPresent(): void {
    const canvas = this.el.querySelector('#sightFlashCanvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    if (this.state.mode === 'sight' && this.state.sightCard) {
      renderSightFlashStaff(canvas, {
        targetMidis: this.state.sightCard.targetMidis,
        clef: this.state.sightCard.clef,
        matchedMidis: this.state.sightMatchedMidis,
        highlightAllGood: this.feedbackTone === 'good' && this.feedbackText.includes('!'),
      });
    } else if (this.state.mode === 'progression' && this.state.progression) {
      const prog = this.state.progression;
      const cur = prog.steps[Math.min(prog.stepIndex, prog.steps.length - 1)];
      if (cur) {
        renderSightFlashStaff(canvas, {
          targetMidis: cur.targetMidis,
          clef: cur.targetMidis[0] < 55 ? 'bass' : 'treble',
          highlightAllGood: this.feedbackTone === 'good' && prog.stepIndex >= prog.steps.length,
        });
      }
    }
  }

  private bindEvents(): void {
    this.el.querySelectorAll<HTMLElement>('[data-ear-mode]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onModeChange(btn.dataset.earMode as TrainerMode));
    });
    this.el.querySelectorAll<HTMLElement>('[data-sight-kind]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSightKindChange?.(btn.dataset.sightKind as SightCardKind));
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
