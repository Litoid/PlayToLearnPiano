// made by alienGraphs | Interactive upright piano mic calibration and live pitch tester modal
import { ICONS, renderMascotSvg } from '../assets/mascot';
import { midiToNoteName } from '../engine/musicTheory';
import type { MicLiveTelemetry } from '../audio/micDetector';
import type { CalibrationState } from '../types/piano';

// ===== CALIBRATION MODAL =====
export class CalibrationModal {
  private overlay: HTMLElement;
  private isOpen = false;
  private onStartCal: () => void;
  private onResetCal: () => void;
  private onSensitivity: (val: number) => void;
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

  private mount(): void {
    this.overlay.innerHTML = `
      <div class="modal-card cal-modal">
        <div class="modal-header">
          <div class="brand-inline">${renderMascotSvg('listening', 30)}<h2>Acoustic Piano Calibration</h2></div>
          <button class="icon-btn elastic" data-act="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="cal-body">
          <div class="cal-status" id="calStatusText">Tap <strong>Start Calibration</strong>, stay quiet 1s, then strike <strong>Middle C (C4)</strong> on your piano.</div>
          <div class="banner-bar"><div class="banner-bar-fill" id="calProgFill"></div></div>

          <div class="cal-live-box">
            <div class="cal-heard-note" id="calHeardNote">--</div>
            <div class="cal-heard-sub">
              <div id="calHeardFreq">Play any key to test live detection</div>
              <div class="meter-track"><div class="meter-fill" id="calRmsFill"></div></div>
            </div>
          </div>

          <label class="cal-sens-row">
            <span>Mic Sensitivity (<b id="calSensVal">100%</b>)</span>
            <input type="range" id="calSensSlider" min="50" max="200" step="10" value="100" />
          </label>

          <div class="cal-actions">
            <button class="pill-btn primary elastic" data-act="start">${ICONS.tune}<span>Start Calibration</span></button>
            <button class="pill-btn elastic" data-act="reset">Reset 440Hz</button>
            <button class="pill-btn accent elastic" data-act="done">${ICONS.check}<span>Done</span></button>
          </div>
        </div>
      </div>
    `;

    this.overlay.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="done"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="start"]')?.addEventListener('click', () => this.onStartCal());
    this.overlay.querySelector('[data-act="reset"]')?.addEventListener('click', () => this.onResetCal());

    const slider = this.overlay.querySelector('#calSensSlider') as HTMLInputElement | null;
    const sensVal = this.overlay.querySelector('#calSensVal');
    slider?.addEventListener('input', () => {
      const pct = Number(slider.value);
      if (sensVal) sensVal.textContent = `${pct}%`;
      this.onSensitivity(pct / 100);
    });
  }

  public open(autoStart = false): void {
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    if (autoStart) this.onStartCal();
  }

  public close(): void {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.onClose();
  }

  public setSensitivityValue(val: number): void {
    const pct = Math.max(50, Math.min(200, Math.round(val * 100)));
    const slider = this.overlay.querySelector('#calSensSlider') as HTMLInputElement | null;
    const sensVal = this.overlay.querySelector('#calSensVal');
    if (slider) slider.value = String(pct);
    if (sensVal) sensVal.textContent = `${pct}%`;
  }

  public updateCalibration(state: CalibrationState): void {
    const status = this.overlay.querySelector('#calStatusText');
    const fill = this.overlay.querySelector('#calProgFill') as HTMLElement | null;
    if (status) status.textContent = state.message;
    if (fill) fill.style.width = `${Math.round(state.progress * 100)}%`;
  }

  public updateTelemetry(t: MicLiveTelemetry): void {
    if (!this.isOpen) return;
    const noteEl = this.overlay.querySelector('#calHeardNote');
    const freqEl = this.overlay.querySelector('#calHeardFreq');
    const rmsFill = this.overlay.querySelector('#calRmsFill') as HTMLElement | null;

    const meterPct = Math.min(100, Math.round(t.rms * 700));
    if (rmsFill) rmsFill.style.width = `${meterPct}%`;

    if (t.heardPitch) {
      if (noteEl) noteEl.textContent = midiToNoteName(t.heardPitch.midi);
      if (freqEl) {
        const cents = Math.round(t.heardPitch.centsError);
        freqEl.textContent = `${t.heardPitch.freq.toFixed(1)} Hz (${cents >= 0 ? '+' : ''}${cents} cents)`;
      }
    } else {
      if (noteEl) noteEl.textContent = '--';
      if (freqEl) freqEl.textContent = `Listening... (room floor ${(t.noiseFloorRms * 1000).toFixed(0)})`;
    }
  }
}
