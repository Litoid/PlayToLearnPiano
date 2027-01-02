// made by alienGraphs | Phase 5/6 coordinator for Metronome, Count-In, Tone/Reverb popover, Sustain, and Practice Analytics
import { MetronomeEngine } from '../audio/metronomeEngine';
import { VOICE_PRESETS, type PianoSynth, type PianoVoicePreset } from '../audio/pianoSynth';
import type { TempoRampSnapshot } from '../coach/tempoRampTrainer';
import { PracticeAnalyticsStore, type ProgressBackupExtras } from '../progress/practiceAnalytics';
import { toLocalDateKey, type PracticeProgressStore } from '../progress/practiceProgress';
import type { Difficulty, SessionStats, SongTrack } from '../types/piano';
import type { AppOverlays } from './appOverlays';
import { renderTempoRampPopoverBlock } from './tempoRampPopoverBlock';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase5Deps {
  root: HTMLElement;
  stageShell: HTMLElement;
  synth: PianoSynth;
  hud: TopHud;
  overlays: AppOverlays;
  progress: PracticeProgressStore;
  getSongBpm: () => number;
  getSpeed: () => number;
  onCountInComplete: () => void;
}

// ===== PHASE 5/6 COORDINATOR =====
export class Phase5Coordinator {
  public readonly metronome = new MetronomeEngine();
  public readonly analytics = new PracticeAnalyticsStore();
  private deps: Phase5Deps;
  private popover: HTMLElement;
  private countInOverlay: HTMLElement;
  private pulseTimer: number | null = null;
  private getBackupExtras: (() => ProgressBackupExtras) | null = null;
  private onBackupExtrasRestored: ((extras: ProgressBackupExtras) => void) | null = null;
  private getTempoRamp: (() => TempoRampSnapshot) | null = null;
  private onToggleTempoRamp: (() => void) | null = null;

  constructor(deps: Phase5Deps) {
    this.deps = deps;

    this.popover = document.createElement('div');
    this.popover.className = 'metro-popover hidden';
    this.popover.addEventListener('click', (e) => e.stopPropagation());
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

    this.deps.synth.onSustainChange((down) => {
      this.deps.hud.setMidiSustain(down);
      if (!this.popover.classList.contains('hidden')) this.renderPopover();
    });

    this.analytics.subscribe((data) => deps.overlays.profileModal.updateAnalytics(data));
    deps.overlays.profileModal.bindAnalyticsHandlers({
      onExportBackup: () => this.downloadBackupJson(),
      onImportBackup: (raw) => this.importBackupJson(raw),
    });

    this.syncHudButton(false);
    this.renderPopover();
  }

  public bindBackupExtras(
    getExtras: () => ProgressBackupExtras,
    onRestored: (extras: ProgressBackupExtras) => void
  ): void {
    this.getBackupExtras = getExtras;
    this.onBackupExtrasRestored = onRestored;
  }

  public bindTempoRampProvider(getSnapshot: () => TempoRampSnapshot, onToggle: () => void): void {
    this.getTempoRamp = getSnapshot;
    this.onToggleTempoRamp = onToggle;
    if (!this.popover.classList.contains('hidden')) this.renderPopover();
  }

  public refreshPopover(): void {
    if (!this.popover.classList.contains('hidden')) this.renderPopover();
  }

  // ===== ANALYTICS & BACKUP HELPERS =====
  public recordSongMastery(song: SongTrack, stats: SessionStats, difficulty: Difficulty): void {
    const rec = this.analytics.recordSongCompletion(song.id, song.title, stats.accuracy, stats.score, difficulty);
    if (rec.stars > 0) {
      this.deps.hud.showToast(`${song.title}: ${'★'.repeat(rec.stars)} Mastery (${stats.accuracy}%)`, 2800);
    }
  }

  private downloadBackupJson(): void {
    const json = this.analytics.exportBackup(this.deps.progress, this.getBackupExtras?.());
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pianator-progress-${toLocalDateKey()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.deps.hud.showToast('Exported practice progress, setlists & warmup JSON backup!', 2400);
  }

  private importBackupJson(raw: string): void {
    const res = this.analytics.restoreBackup(raw, this.deps.progress, (extras) => this.onBackupExtrasRestored?.(extras));
    if (!res.ok) {
      this.deps.hud.showToast(`Restore failed: ${res.error}`, 3400);
      return;
    }
    this.deps.hud.showToast(`Restored backup (${res.songCount} mastered songs & setlists)!`, 2800);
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
    const mix = this.deps.synth.getToneMix();
    const sustainOn = this.deps.synth.isSustainDown();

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
      ${renderTempoRampPopoverBlock(this.getTempoRamp?.() ?? null)}
      <div class="metro-voice-block">
        <div class="metro-label">
          <span>Acoustic Piano Voice</span>
          <small>Velocity dynamics &amp; hammer transient</small>
        </div>
        <div class="seg-control metro-voice-seg">${presetBtns}</div>
      </div>
      <div class="metro-voice-block">
        <div class="metro-row">
          <div class="metro-label">
            <span>Concert Hall Reverb</span>
            <small>Stereo IR hall ambience</small>
          </div>
          <button class="pill-btn sm elastic ${mix.reverbEnabled ? 'primary' : ''}" data-metro-act="toggle-reverb">
            ${mix.reverbEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <label class="tone-slider-row ${mix.reverbEnabled ? '' : 'dim'}">
          <span>Hall Mix</span>
          <input type="range" min="0" max="85" step="5" value="${Math.round(mix.reverbMix * 100)}" data-tone-slider="reverbMix" ${mix.reverbEnabled ? '' : 'disabled'} />
          <b id="toneValReverb">${Math.round(mix.reverbMix * 100)}%</b>
        </label>
        <label class="tone-slider-row">
          <span>Brightness</span>
          <input type="range" min="50" max="150" step="5" value="${Math.round(mix.brightness * 100)}" data-tone-slider="brightness" />
          <b id="toneValBright">${Math.round(mix.brightness * 100)}%</b>
        </label>
        <label class="tone-slider-row">
          <span>Volume</span>
          <input type="range" min="10" max="100" step="5" value="${Math.round(mix.volume * 100)}" data-tone-slider="volume" />
          <b id="toneValVol">${Math.round(mix.volume * 100)}%</b>
        </label>
      </div>
      <div class="metro-row metro-sustain-row">
        <div class="metro-label">
          <span>Sustain Pedal</span>
          <small>Hold Shift, MIDI CC64, or tap</small>
        </div>
        <button class="pill-btn sm elastic ${sustainOn ? 'accent' : ''}" data-metro-act="toggle-sustain">
          ${sustainOn ? 'HELD' : 'OFF'}
        </button>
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

    this.popover.querySelector('[data-metro-act="toggle-ramp"]')?.addEventListener('click', () => {
      this.onToggleTempoRamp?.();
      this.renderPopover();
    });

    this.popover.querySelector('[data-metro-act="toggle-reverb"]')?.addEventListener('click', () => {
      const next = !this.deps.synth.getToneMix().reverbEnabled;
      this.deps.synth.setToneMix({ reverbEnabled: next });
      this.renderPopover();
    });

    this.popover.querySelector('[data-metro-act="toggle-sustain"]')?.addEventListener('click', () => {
      this.deps.synth.setSustain(!this.deps.synth.isSustainDown());
    });

    this.popover.querySelectorAll<HTMLInputElement>('[data-tone-slider]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.toneSlider as 'reverbMix' | 'brightness' | 'volume';
        const pct = Number(input.value);
        this.deps.synth.setToneMix({ [key]: pct / 100 });
        const lblId = key === 'reverbMix' ? '#toneValReverb' : key === 'brightness' ? '#toneValBright' : '#toneValVol';
        const lbl = this.popover.querySelector(lblId);
        if (lbl) lbl.textContent = `${pct}%`;
      });
    });

    this.popover.querySelectorAll<HTMLElement>('[data-voice-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.voicePreset as PianoVoicePreset;
        this.deps.synth.setVoicePreset(preset);
        [60, 64, 67].forEach((m, idx) => {
          window.setTimeout(() => this.deps.synth.noteOn(m, 0.72, 0.55), idx * 75);
        });
        this.renderPopover();
        this.deps.hud.showToast(`Piano Voice: ${VOICE_PRESETS[preset].label}`, 1800);
      });
    });
  }
}
