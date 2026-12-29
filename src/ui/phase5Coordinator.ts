// made by alienGraphs | Phase 5 coordinator for BPM-synced Metronome, 4-beat Count-In overlay, and Voice Preset popover
import { MetronomeEngine } from '../audio/metronomeEngine';
import { VOICE_PRESETS, type PianoSynth, type PianoVoicePreset } from '../audio/pianoSynth';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase5Deps {
  root: HTMLElement;
  stageShell: HTMLElement;
  synth: PianoSynth;
  hud: TopHud;
  getSongBpm: () => number;
  getSpeed: () => number;
  onCountInComplete: () => void;
}

// ===== PHASE 5 COORDINATOR =====
export class Phase5Coordinator {
  public readonly metronome = new MetronomeEngine();
  private deps: Phase5Deps;
  private popover: HTMLElement;
  private countInOverlay: HTMLElement;
  private pulseTimer: number | null = null;

  constructor(deps: Phase5Deps) {
    this.deps = deps;

    this.popover = document.createElement('div');
    this.popover.className = 'metro-popover hidden';
    deps.root.appendChild(this.popover);

    this.countInOverlay = document.createElement('div');
    this.countInOverlay.className = 'countin-overlay hidden';
    this.countInOverlay.setAttribute('aria-live', 'polite');
    deps.stageShell.appendChild(this.countInOverlay);

    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && !this.popover.contains(target) && !target.closest('#btnMetronome')) {
        this.popover.classList.add('hidden');
      }
    });

    this.syncHudButton(false);
    this.renderPopover();
  }

  // ===== POPOVER TOGGLE =====
  public togglePopover(): void {
    this.renderPopover();
    this.popover.classList.toggle('hidden');
  }

  public closePopover(): void {
    this.popover.classList.add('hidden');
  }

  // ===== COUNT-IN ORCHESTRATION =====
  public isCountingIn(): boolean {
    return this.metronome.isCountingIn();
  }

  public startPlaybackWithOptionalCountIn(shouldCountIn: boolean): boolean {
    if (!shouldCountIn || !this.metronome.isCountInEnabled()) {
      this.cancelCountIn();
      this.metronome.resetPlaybackPhase();
      return false;
    }
    const ev = this.metronome.startCountIn(this.deps.getSongBpm(), this.deps.getSpeed());
    this.deps.synth.playMetronomeClick(ev.accent);
    this.showCountInBeat(ev.countInBeat ?? 1);
    this.syncHudButton(true);
    return true;
  }

  public cancelCountIn(): void {
    if (!this.metronome.isCountingIn()) return;
    this.metronome.cancelCountIn();
    this.countInOverlay.classList.add('hidden');
    this.syncHudButton(false);
  }

  public onTempoChanged(): void {
    this.metronome.setTempo(this.deps.getSongBpm(), this.deps.getSpeed());
    if (!this.popover.classList.contains('hidden')) {
      this.renderPopover();
    }
  }

  // ===== FRAME TICK =====
  public onFrameStep(dtSec: number, isPlaying: boolean, isFrozenWaiting: boolean): void {
    const ev = this.metronome.tick(
      dtSec,
      isPlaying,
      isFrozenWaiting,
      this.deps.getSongBpm(),
      this.deps.getSpeed()
    );

    if (ev.click) {
      this.deps.synth.playMetronomeClick(ev.accent);
      this.flashBeatPulse(ev.accent);
    }

    if (ev.countInBeat !== null && ev.click) {
      this.showCountInBeat(ev.countInBeat);
    }

    if (ev.countInFinished) {
      this.countInOverlay.classList.add('hidden');
      this.syncHudButton(false);
      this.deps.onCountInComplete();
    }
  }

  // ===== UI HELPERS =====
  private showCountInBeat(beat: number): void {
    const bpm = this.metronome.getSnapshot().effectiveBpm;
    this.countInOverlay.innerHTML = `
      <div class="countin-badge ${beat === 1 ? 'accent' : ''}">
        <span class="countin-num">${beat}</span>
        <span class="countin-sub">Count-In • ${bpm} BPM</span>
      </div>
    `;
    this.countInOverlay.classList.remove('hidden');
  }

  private flashBeatPulse(accent: boolean): void {
    this.syncHudButton(true, accent);
    if (this.pulseTimer !== null) window.clearTimeout(this.pulseTimer);
    this.pulseTimer = window.setTimeout(() => {
      this.syncHudButton(false);
      this.pulseTimer = null;
    }, 110);
  }

  private syncHudButton(pulse: boolean, accent = false): void {
    this.deps.hud.setMetronomeState(
      this.metronome.isEnabled() || this.metronome.isCountingIn(),
      pulse,
      accent
    );
  }

  private renderPopover(): void {
    const snap = this.metronome.getSnapshot();
    const bpm = this.metronome.setTempo(this.deps.getSongBpm(), this.deps.getSpeed());
    const activePreset = this.deps.synth.getVoicePreset();

    const presetBtns = (['grand', 'upright', 'electric'] as PianoVoicePreset[])
      .map((id) => {
        const spec = VOICE_PRESETS[id];
        return `<button class="seg-btn elastic ${activePreset === id ? 'active' : ''}" data-voice-preset="${id}">${spec.label}</button>`;
      })
      .join('');

    this.popover.innerHTML = `
      <div class="metro-pop-head">
        <strong>Metronome &amp; Piano Tone</strong>
        <span class="metro-bpm-tag">${bpm} BPM</span>
      </div>
      <div class="metro-row">
        <div class="metro-label">
          <span>Metronome Click</span>
          <small>Accented beat 1 • synced to speed</small>
        </div>
        <button class="pill-btn sm elastic ${snap.enabled ? 'primary' : ''}" data-metro-act="toggle-metro">
          ${snap.enabled ? 'ON' : 'OFF'}
        </button>
      </div>
      <div class="metro-row">
        <div class="metro-label">
          <span>4-Beat Count-In</span>
          <small>1-2-3-4 lead-in before Play</small>
        </div>
        <button class="pill-btn sm elastic ${snap.countInEnabled ? 'primary' : ''}" data-metro-act="toggle-countin">
          ${snap.countInEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
      <div class="metro-voice-block">
        <div class="metro-label">
          <span>Acoustic Piano Voice</span>
          <small>Hammer transient &amp; harmonics</small>
        </div>
        <div class="seg-control metro-voice-seg">${presetBtns}</div>
      </div>
    `;

    this.popover.querySelector('[data-metro-act="toggle-metro"]')?.addEventListener('click', () => {
      const next = !this.metronome.isEnabled();
      this.metronome.setEnabled(next);
      if (next) this.deps.synth.playMetronomeClick(true);
      this.syncHudButton(false);
      this.renderPopover();
    });

    this.popover.querySelector('[data-metro-act="toggle-countin"]')?.addEventListener('click', () => {
      this.metronome.setCountInEnabled(!this.metronome.isCountInEnabled());
      this.renderPopover();
    });

    this.popover.querySelectorAll<HTMLElement>('[data-voice-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.voicePreset as PianoVoicePreset;
        this.deps.synth.setVoicePreset(preset);
        // Play a brief C Major preview arpeggio so the user hears the tone immediately
        [60, 64, 67].forEach((m, idx) => {
          window.setTimeout(() => this.deps.synth.noteOn(m, 0.72, 0.55), idx * 75);
        });
        this.renderPopover();
        this.deps.hud.showToast(`Piano Voice: ${VOICE_PRESETS[preset].label}`, 1800);
      });
    });
  }
}
