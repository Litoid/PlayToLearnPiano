// made by alienGraphs | Compact icon-first landscape HUD, Free Mode bar, and portrait orientation guard
import { ICONS, renderMascotSvg } from '../assets/mascot';
import type {
  CalibrationState,
  Difficulty,
  HandFilter,
  MascotMood,
  PlayMode,
  SessionStats,
} from '../types/piano';

// ===== HUD ACTION CALLBACKS =====
export interface HudCallbacks {
  onTogglePlay: () => void;
  onRestart: () => void;
  onOpenLibrary: () => void;
  onModeChange: (mode: PlayMode) => void;
  onDifficultyChange: (diff: Difficulty) => void;
  onHandChange: (hand: HandFilter) => void;
  onSpeedChange: (speed: number) => void;
  onToggleMic: () => void;
  onCalibrate: () => void;
  onToggleMute: () => void;
  onOpenLegend: () => void;
  onToggleRecord: () => void;
  onClearRecording: () => void;
  onOpenEditor: () => void;
}

// ===== TOP HUD CONTROLLER =====
export class TopHud {
  private root: HTMLElement;
  private callbacks: HudCallbacks;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.mount();
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="hud-row">
        <div class="hud-group brand-group">
          <div class="mascot-slot" id="mascotSlot">${renderMascotSvg('idle', 32)}</div>
          <button class="song-chip elastic" id="btnLibrary" title="Choose Song">
            <span class="btn-ic">${ICONS.library}</span>
            <span class="song-chip-text" id="songTitleLabel">Loading...</span>
          </button>
        </div>

        <div class="hud-group transport-group">
          <button class="icon-btn primary elastic" id="btnPlayPause" title="Play / Pause">${ICONS.play}</button>
          <button class="icon-btn elastic" id="btnRestart" title="Restart">${ICONS.restart}</button>
          <div class="seg-control" id="modeControl" role="group" aria-label="Game Mode">
            <button class="seg-btn active elastic" data-mode="wait">Wait</button>
            <button class="seg-btn elastic" data-mode="flow">Flow</button>
            <button class="seg-btn elastic" data-mode="free">Free</button>
          </div>
        </div>

        <div class="hud-group practice-group" id="practiceControls">
          <div class="seg-control compact" id="diffControl" title="Difficulty">
            <button class="seg-btn elastic" data-diff="easy">E</button>
            <button class="seg-btn active elastic" data-diff="medium">M</button>
            <button class="seg-btn elastic" data-diff="hard">H</button>
          </div>
          <div class="seg-control compact" id="handControl" title="Hands">
            <button class="seg-btn hand-l elastic" data-hand="L">L</button>
            <button class="seg-btn active elastic" data-hand="both">L+R</button>
            <button class="seg-btn hand-r elastic" data-hand="R">R</button>
          </div>
          <label class="speed-pill" title="Playback Speed">
            <span id="speedLabel">100%</span>
            <input type="range" id="speedSlider" min="25" max="125" step="5" value="100" />
          </label>
        </div>

        <div class="hud-group free-group hidden" id="freeControls">
          <button class="pill-btn rec-btn elastic" id="btnRecord">${ICONS.record}<span id="recLabel">Rec</span></button>
          <button class="pill-btn accent elastic" id="btnOpenEditor">${ICONS.edit}<span>Score (<b id="recCount">0</b>)</span></button>
          <button class="icon-btn sm elastic" id="btnClearRec" title="Clear Draft">${ICONS.trash}</button>
        </div>

        <div class="hud-group io-group">
          <div class="stats-pill" id="statsPill">
            <span id="statScore">0</span>
            <span class="sep">•</span>
            <span id="statAcc">100%</span>
            <span class="sep">•</span>
            <span id="statStreak">🔥0</span>
          </div>
          <button class="icon-btn elastic" id="btnMic" title="Toggle Phone Mic">${ICONS.micOff}</button>
          <button class="icon-btn elastic" id="btnCalibrate" title="Calibrate Piano Mic">${ICONS.tune}</button>
          <button class="icon-btn elastic" id="btnMute" title="Toggle Synth Sound">${ICONS.volume}</button>
          <button class="icon-btn elastic" id="btnLegend" title="Finger Color Guide">${ICONS.info}</button>
        </div>
      </div>

      <div class="timeline-row" id="timelineSlot"></div>

      <div class="status-banner hidden" id="statusBanner">
        <span id="statusBannerText"></span>
        <div class="banner-bar"><div class="banner-bar-fill" id="statusBannerFill"></div></div>
      </div>
    `;

    this.bindEvents();
  }

  public getTimelineSlot(): HTMLElement {
    return this.root.querySelector('#timelineSlot') as HTMLElement;
  }

  public setMascotMood(mood: MascotMood): void {
    const slot = this.root.querySelector('#mascotSlot');
    if (slot) slot.innerHTML = renderMascotSvg(mood, 32);
  }

  public setSongTitle(title: string): void {
    const el = this.root.querySelector('#songTitleLabel');
    if (el) el.textContent = title;
  }

  public setPlaying(playing: boolean): void {
    const btn = this.root.querySelector('#btnPlayPause');
    if (btn) btn.innerHTML = playing ? ICONS.pause : ICONS.play;
  }

  public setMode(mode: PlayMode): void {
    this.root.querySelectorAll('#modeControl [data-mode]').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.mode === mode);
    });
    const practice = this.root.querySelector('#practiceControls');
    const free = this.root.querySelector('#freeControls');
    const timeline = this.root.querySelector('#timelineSlot');
    const stats = this.root.querySelector('#statsPill');
    practice?.classList.toggle('hidden', mode === 'free');
    free?.classList.toggle('hidden', mode !== 'free');
    timeline?.classList.toggle('hidden', mode === 'free');
    stats?.classList.toggle('hidden', mode === 'free');
  }

  public setDifficulty(diff: Difficulty): void {
    this.root.querySelectorAll('#diffControl [data-diff]').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.diff === diff);
    });
  }

  public setHandFilter(hand: HandFilter): void {
    this.root.querySelectorAll('#handControl [data-hand]').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.hand === hand);
    });
  }

  public setSpeed(speed: number): void {
    const pct = Math.round(speed * 100);
    const label = this.root.querySelector('#speedLabel');
    const slider = this.root.querySelector('#speedSlider') as HTMLInputElement | null;
    if (label) label.textContent = `${pct}%`;
    if (slider) slider.value = String(pct);
  }

  public setMicActive(active: boolean): void {
    const btn = this.root.querySelector('#btnMic');
    if (btn) {
      btn.innerHTML = active ? ICONS.mic : ICONS.micOff;
      btn.classList.toggle('mic-on', active);
    }
  }

  public setMuted(muted: boolean): void {
    const btn = this.root.querySelector('#btnMute');
    if (btn) btn.innerHTML = muted ? ICONS.volumeOff : ICONS.volume;
  }

  public setFreeRecordingState(recording: boolean, count: number): void {
    const btn = this.root.querySelector('#btnRecord');
    const lbl = this.root.querySelector('#recLabel');
    const cnt = this.root.querySelector('#recCount');
    btn?.classList.toggle('recording', recording);
    if (lbl) lbl.textContent = recording ? 'Stop' : 'Rec';
    if (cnt) cnt.textContent = String(count);
  }

  public updateStats(stats: SessionStats): void {
    const sc = this.root.querySelector('#statScore');
    const ac = this.root.querySelector('#statAcc');
    const st = this.root.querySelector('#statStreak');
    if (sc) sc.textContent = String(stats.score);
    if (ac) ac.textContent = `${stats.accuracy}%`;
    if (st) st.textContent = `🔥${stats.streak}`;
  }

  public showCalibration(cal: CalibrationState): void {
    const banner = this.root.querySelector('#statusBanner') as HTMLElement;
    const text = this.root.querySelector('#statusBannerText') as HTMLElement;
    const fill = this.root.querySelector('#statusBannerFill') as HTMLElement;
    banner.classList.remove('hidden');
    text.textContent = cal.message;
    fill.style.width = `${Math.round(cal.progress * 100)}%`;
    if (cal.phase === 'done') {
      window.setTimeout(() => banner.classList.add('hidden'), 2600);
    }
  }

  public showToast(msg: string, ms = 2600): void {
    const banner = this.root.querySelector('#statusBanner') as HTMLElement;
    const text = this.root.querySelector('#statusBannerText') as HTMLElement;
    const fill = this.root.querySelector('#statusBannerFill') as HTMLElement;
    banner.classList.remove('hidden');
    text.textContent = msg;
    fill.style.width = '100%';
    window.setTimeout(() => banner.classList.add('hidden'), ms);
  }

  private bindEvents(): void {
    this.root.querySelector('#btnPlayPause')?.addEventListener('click', () => this.callbacks.onTogglePlay());
    this.root.querySelector('#btnRestart')?.addEventListener('click', () => this.callbacks.onRestart());
    this.root.querySelector('#btnLibrary')?.addEventListener('click', () => this.callbacks.onOpenLibrary());
    this.root.querySelector('#btnMic')?.addEventListener('click', () => this.callbacks.onToggleMic());
    this.root.querySelector('#btnCalibrate')?.addEventListener('click', () => this.callbacks.onCalibrate());
    this.root.querySelector('#btnMute')?.addEventListener('click', () => this.callbacks.onToggleMute());
    this.root.querySelector('#btnLegend')?.addEventListener('click', () => this.callbacks.onOpenLegend());
    this.root.querySelector('#btnRecord')?.addEventListener('click', () => this.callbacks.onToggleRecord());
    this.root.querySelector('#btnClearRec')?.addEventListener('click', () => this.callbacks.onClearRecording());
    this.root.querySelector('#btnOpenEditor')?.addEventListener('click', () => this.callbacks.onOpenEditor());

    this.root.querySelectorAll('#modeControl [data-mode]').forEach((b) => {
      b.addEventListener('click', () => this.callbacks.onModeChange((b as HTMLElement).dataset.mode as PlayMode));
    });
    this.root.querySelectorAll('#diffControl [data-diff]').forEach((b) => {
      b.addEventListener('click', () => this.callbacks.onDifficultyChange((b as HTMLElement).dataset.diff as Difficulty));
    });
    this.root.querySelectorAll('#handControl [data-hand]').forEach((b) => {
      b.addEventListener('click', () => this.callbacks.onHandChange((b as HTMLElement).dataset.hand as HandFilter));
    });
    const slider = this.root.querySelector('#speedSlider') as HTMLInputElement | null;
    slider?.addEventListener('input', () => {
      this.callbacks.onSpeedChange(Number(slider.value) / 100);
    });
  }
}

// ===== PORTRAIT ORIENTATION GUARD =====
export function buildPortraitGuard(onOpenEditor: () => void): HTMLElement {
  const el = document.createElement('div');
  el.className = 'portrait-guard hidden';
  el.innerHTML = `
    <div class="guard-card">
      ${renderMascotSvg('idle', 68)}
      <div class="guard-icon">${ICONS.rotate}</div>
      <h2>Rotate to Landscape</h2>
      <p><strong>Pianator: Play To Learn</strong> plays in landscape so piano keys fit comfortably next to your upright piano.</p>
      <button class="pill-btn primary elastic" id="guardOpenEditor">${ICONS.edit}<span>Open Score Editor (Portrait OK)</span></button>
    </div>
  `;
  el.querySelector('#guardOpenEditor')?.addEventListener('click', onOpenEditor);
  return el;
}
