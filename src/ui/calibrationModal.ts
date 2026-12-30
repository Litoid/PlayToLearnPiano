// made by alienGraphs | Guitar-tuner style 8-key Octave-4 piano calibration & live volume gate threshold modal
import { ICONS, renderMascotSvg } from '../assets/mascot';
import type { MicLiveTelemetry } from '../audio/micDetector';
import { evaluateTargetKeyTuning } from '../audio/pitchMath';
import { midiToNoteName } from '../engine/musicTheory';
import type { CalibrationState } from '../types/piano';

// ===== OCTAVE-4 TUNER KEYS =====
const OCTAVE4_KEYS = [
  { midi: 60, label: 'C4' },
  { midi: 62, label: 'D4' },
  { midi: 64, label: 'E4' },
  { midi: 65, label: 'F4' },
  { midi: 67, label: 'G4' },
  { midi: 69, label: 'A4' },
  { midi: 71, label: 'B4' },
  { midi: 72, label: 'C5' },
] as const;

const METER_MAX_RMS = 0.16;

// ===== CALIBRATION MODAL =====
export class CalibrationModal {
  private overlay: HTMLElement;
  private isOpen = false;
  private selectedMidi = 60;
  private gateRms = 0.032;
  private pendingSamples: number[] = [];
  private calibratedKeys = new Map<number, number>();

  private onStartCal: () => void;
  private onResetCal: () => void;
  private onSensitivity: (val: number) => void;
  private onVolumeThreshold: ((rmsGate: number) => void) | null = null;
  private onApplyTuning: ((cents: number) => void) | null = null;
  private onClose: () => void;

  constructor(
    root: HTMLElement,
    handlers: {
      onStartCal: () => void;
      onResetCal: () => void;
      onSensitivity: (val: number) => void;
      onClose: () => void;
    }
  ) {
    this.onStartCal = handlers.onStartCal;
    this.onResetCal = handlers.onResetCal;
    this.onSensitivity = handlers.onSensitivity;
    this.onClose = handlers.onClose;

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-backdrop hidden';
    root.appendChild(this.overlay);
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.mount();
  }

  public bindTunerHandlers(handlers: {
    onVolumeThreshold: (rmsGate: number) => void;
    onApplyTuning: (cents: number) => void;
  }): void {
    this.onVolumeThreshold = handlers.onVolumeThreshold;
    this.onApplyTuning = handlers.onApplyTuning;
  }

  private mount(): void {
    const keyBtns = OCTAVE4_KEYS.map(
      (k) => `
        <button class="tuner-key elastic ${k.midi === this.selectedMidi ? 'active' : ''}" data-tuner-midi="${k.midi}">
          <span class="tuner-key-lbl">${k.label}</span>
          <span class="tuner-key-badge" data-tuner-badge="${k.midi}">—</span>
        </button>`
    ).join('');

    this.overlay.innerHTML = `
      <div class="modal-card cal-modal tuner-modal">
        <div class="modal-header">
          <div class="brand-inline">${renderMascotSvg('listening', 26, false)}<h2>Piano Tuner &amp; Mic Gate</h2></div>
          <button class="icon-btn elastic" data-act="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="cal-body">
          <div class="cal-status" id="calStatusText">1) Adjust <strong>Mic Volume Gate</strong> above room silence. 2) Tap any key below and play it on your piano!</div>

          <div class="tuner-meter-card">
            <div class="tuner-meter-head">
              <span>Mic Volume Gate (<b id="calGateVal">32</b>)</span>
              <span class="gate-state-pill" id="calGateState">Quiet (Ignored)</span>
            </div>
            <div class="meter-track gate-track">
              <div class="meter-fill" id="calRmsFill"></div>
              <div class="meter-gate-line" id="calGateLine" style="left:20%"></div>
            </div>
            <input type="range" id="calGateSlider" min="8" max="150" step="2" value="32" />
          </div>

          <div class="cal-live-box tuner-gauge-box">
            <div class="cal-heard-note" id="calHeardNote">--</div>
            <div class="cal-heard-sub">
              <div id="calHeardFreq">Target: <strong>C4</strong> — strike C4 on your piano</div>
              <div class="tuner-gauge">
                <span>−50¢</span>
                <div class="tuner-rail">
                  <div class="tuner-center-zone"></div>
                  <div class="tuner-needle" id="calTunerNeedle" style="left:50%"></div>
                </div>
                <span>+50¢</span>
              </div>
            </div>
          </div>

          <div class="tuner-piano-row" role="group" aria-label="Octave 4 Calibration Piano">
            ${keyBtns}
          </div>

          <div class="cal-actions">
            <button class="pill-btn accent elastic" data-act="start">${ICONS.tune}<span>Auto-Set Quiet Gate</span></button>
            <button class="pill-btn elastic" data-act="reset">Reset</button>
            <button class="pill-btn primary elastic" data-act="done">${ICONS.check}<span>Done</span></button>
          </div>
        </div>
      </div>
    `;

    this.overlay.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="done"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="start"]')?.addEventListener('click', () => this.onStartCal());
    this.overlay.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
      this.calibratedKeys.clear();
      this.pendingSamples = [];
      this.setGateSlider(0.032);
      this.refreshKeyButtons();
      this.onResetCal();
    });

    const gateSlider = this.overlay.querySelector('#calGateSlider') as HTMLInputElement | null;
    gateSlider?.addEventListener('input', () => {
      const rms = Number(gateSlider.value) / 1000;
      this.setGateSlider(rms);
      this.onVolumeThreshold?.(rms);
    });

    this.overlay.querySelectorAll<HTMLElement>('[data-tuner-midi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedMidi = Number(btn.dataset.tunerMidi);
        this.pendingSamples = [];
        this.refreshKeyButtons();
        const freqEl = this.overlay.querySelector('#calHeardFreq');
        if (freqEl) freqEl.innerHTML = `Target: <strong>${midiToNoteName(this.selectedMidi)}</strong> — play it on your piano`;
      });
    });
  }

  private setGateSlider(rms: number): void {
    this.gateRms = Math.max(0.008, Math.min(0.15, rms));
    const val = Math.round(this.gateRms * 1000);
    const slider = this.overlay.querySelector('#calGateSlider') as HTMLInputElement | null;
    const lbl = this.overlay.querySelector('#calGateVal');
    const line = this.overlay.querySelector('#calGateLine') as HTMLElement | null;
    if (slider) slider.value = String(val);
    if (lbl) lbl.textContent = String(val);
    if (line) line.style.left = `${Math.min(100, Math.round((this.gateRms / METER_MAX_RMS) * 100))}%`;
  }

  private refreshKeyButtons(): void {
    this.overlay.querySelectorAll<HTMLElement>('[data-tuner-midi]').forEach((btn) => {
      const midi = Number(btn.dataset.tunerMidi);
      const locked = this.calibratedKeys.has(midi);
      btn.classList.toggle('active', midi === this.selectedMidi);
      btn.classList.toggle('tuned', locked);
      const badge = btn.querySelector(`[data-tuner-badge="${midi}"]`);
      if (badge) {
        const c = this.calibratedKeys.get(midi);
        badge.textContent = locked && c !== undefined ? `${c >= 0 ? '+' : ''}${Math.round(c)}¢` : '—';
      }
    });
  }

  public open(_autoStart = false): void {
    this.isOpen = true;
    this.pendingSamples = [];
    this.overlay.classList.remove('hidden');
    this.refreshKeyButtons();
  }

  public close(): void {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.onClose();
  }

  public setSensitivityValue(val: number): void {
    this.onSensitivity(val);
  }

  public updateCalibration(state: CalibrationState): void {
    const status = this.overlay.querySelector('#calStatusText');
    if (status) status.textContent = state.message;
    if (state.noiseFloorRms >= 0.008) {
      this.setGateSlider(state.noiseFloorRms);
    }
  }

  public updateTelemetry(t: MicLiveTelemetry): void {
    if (!this.isOpen) return;
    const noteEl = this.overlay.querySelector('#calHeardNote');
    const freqEl = this.overlay.querySelector('#calHeardFreq');
    const rmsFill = this.overlay.querySelector('#calRmsFill') as HTMLElement | null;
    const gateState = this.overlay.querySelector('#calGateState');
    const needle = this.overlay.querySelector('#calTunerNeedle') as HTMLElement | null;

    const meterPct = Math.min(100, Math.round((t.rms / METER_MAX_RMS) * 100));
    const aboveGate = t.rms >= t.noiseFloorRms;
    if (rmsFill) {
      rmsFill.style.width = `${meterPct}%`;
      rmsFill.classList.toggle('above-gate', aboveGate);
    }
    if (gateState) {
      gateState.textContent = aboveGate ? 'Piano Heard!' : 'Quiet (Ignored)';
      gateState.classList.toggle('live', aboveGate);
    }

    if (!t.heardPitch || !aboveGate) {
      if (noteEl) noteEl.textContent = '--';
      if (needle) needle.style.left = '50%';
      return;
    }

    if (noteEl) noteEl.textContent = midiToNoteName(t.heardPitch.midi);
    const check = evaluateTargetKeyTuning(t.heardPitch.freq, this.selectedMidi);
    const centsForNeedle = check && check.matched ? check.centsOffset : t.heardPitch.centsError;
    const clampedCents = Math.max(-50, Math.min(50, centsForNeedle));
    if (needle) {
      needle.style.left = `${50 + clampedCents}%`;
      needle.classList.toggle('in-tune', Math.abs(clampedCents) <= 12);
    }

    if (check && check.matched) {
      this.pendingSamples.push(check.centsOffset);
      if (freqEl) {
        freqEl.textContent = `Tuning ${midiToNoteName(this.selectedMidi)}: ${check.centsOffset >= 0 ? '+' : ''}${Math.round(check.centsOffset)}¢ (${this.pendingSamples.length}/3)`;
      }
      if (this.pendingSamples.length >= 3) {
        const sorted = [...this.pendingSamples].sort((a, b) => a - b);
        const keyMedian = sorted[Math.floor(sorted.length / 2)];
        this.calibratedKeys.set(this.selectedMidi, keyMedian);
        this.pendingSamples = [];

        const allVals = [...this.calibratedKeys.values()].sort((a, b) => a - b);
        const globalOffset = allVals[Math.floor(allVals.length / 2)];
        this.onApplyTuning?.(globalOffset);

        const nextKey = OCTAVE4_KEYS.find((k) => !this.calibratedKeys.has(k.midi));
        if (nextKey) this.selectedMidi = nextKey.midi;
        this.refreshKeyButtons();

        const status = this.overlay.querySelector('#calStatusText');
        if (status) {
          status.textContent = `Calibrated ${this.calibratedKeys.size}/8 keys • Piano offset: ${globalOffset >= 0 ? '+' : ''}${Math.round(globalOffset)}¢`;
        }
      }
    } else if (freqEl) {
      freqEl.textContent = `Heard ${midiToNoteName(t.heardPitch.midi)} (${Math.round(t.heardPitch.freq)} Hz) — play ${midiToNoteName(this.selectedMidi)}`;
    }
  }
}
