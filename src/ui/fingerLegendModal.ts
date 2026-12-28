// made by alienGraphs | Finger color gradient legend and acoustic upright piano guide modal
import { ICONS, renderMascotSvg } from '../assets/mascot';
import { getAllFingerLegend } from '../engine/musicTheory';

// ===== LEGEND MODAL =====
export class FingerLegendModal {
  private overlay: HTMLElement;

  constructor(root: HTMLElement) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-backdrop hidden';
    root.appendChild(this.overlay);
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.render();
  }

  public open(): void {
    this.overlay.classList.remove('hidden');
  }

  public close(): void {
    this.overlay.classList.add('hidden');
  }

  private render(): void {
    const items = getAllFingerLegend();
    const left = items.filter((i) => i.hand === 'L');
    const right = items.filter((i) => i.hand === 'R');

    const renderSwatches = (list: typeof left): string =>
      list
        .map(
          (i) => `
        <div class="swatch-card" style="background:${i.style.fill};border-color:${i.style.border};color:${i.style.text};">
          <strong>${i.finger}</strong>
          <span>${i.style.label.slice(3)}</span>
        </div>`
        )
        .join('');

    this.overlay.innerHTML = `
      <div class="modal-card legend-modal">
        <div class="modal-header">
          <div class="brand-inline">${renderMascotSvg('happy', 32)}<h2>Finger Guide &amp; Piano Tips</h2></div>
          <button class="icon-btn elastic" data-action="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="legend-section">
          <h3>Left Hand — Red Gradient (1 Brightest → 5 Darkest)</h3>
          <div class="swatch-row">${renderSwatches(left)}</div>
        </div>
        <div class="legend-section">
          <h3>Right Hand — Blue Gradient (1 Brightest → 5 Darkest)</h3>
          <div class="swatch-row">${renderSwatches(right)}</div>
        </div>
        <div class="legend-tips">
          <p><strong>Acoustic Upright Piano Setup:</strong> Place your phone in <em>landscape</em> on the music ledge, tap the <strong>Mic</strong> icon, then tap <strong>Calibrate</strong> and strike <strong>Middle C (C4)</strong> once.</p>
          <p><strong>Desktop / Touch Testing:</strong> Tap piano keys directly on screen or use keys <code>A S D F G H J K</code> (with <code>W E T Y U</code> sharps).</p>
        </div>
      </div>
    `;
    this.overlay.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close());
  }
}
