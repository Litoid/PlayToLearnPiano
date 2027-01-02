// made by alienGraphs | Tempo Ramp popover section renderer for Metronome & Piano Tone menu
import { TEMPO_RAMP_CLEAN_ACCURACY, type TempoRampSnapshot } from '../coach/tempoRampTrainer';

// ===== TEMPO RAMP POPOVER BLOCK =====
export function renderTempoRampPopoverBlock(snap: TempoRampSnapshot | null): string {
  if (!snap) return '';
  const stepPills = snap.steps
    .map((spd, idx) => {
      const pct = Math.round(spd * 100);
      const cls = !snap.enabled
        ? ''
        : snap.conquered || idx < snap.stepIndex
          ? 'done'
          : idx === snap.stepIndex
            ? 'active'
            : '';
      return `<span class="ramp-step-pill ${cls}">${pct}%</span>`;
    })
    .join('<span class="ramp-arrow" aria-hidden="true">→</span>');

  const statusText = !snap.enabled
    ? `Auto-steps up after each ≥${TEMPO_RAMP_CLEAN_ACCURACY}% clean run`
    : snap.conquered
      ? '🏆 100% Speed Conquered! Tap to reset ramp'
      : `Current target: ${Math.round(snap.currentSpeed * 100)}% (need ≥${TEMPO_RAMP_CLEAN_ACCURACY}% acc)`;

  return `
    <div class="metro-voice-block ramp-pop-block ${snap.enabled ? 'is-on' : ''}">
      <div class="metro-row">
        <div class="metro-label">
          <span>Tempo Ramp Trainer</span>
          <small>${statusText}</small>
        </div>
        <button class="pill-btn sm elastic ${snap.enabled ? 'accent' : ''}" data-metro-act="toggle-ramp">
          ${snap.enabled ? (snap.conquered ? 'DONE' : 'ON') : 'OFF'}
        </button>
      </div>
      <div class="ramp-steps-track" aria-label="Tempo Ramp Steps">${stepPills}</div>
    </div>
  `;
}
