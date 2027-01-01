// made by alienGraphs | Compact icon-first landscape HUD, zoom/fullscreen controls, and launch/orientation guards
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
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleZoomMode: () => void;
  onToggleMic: () => void;
  onCalibrate: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenLegend: () => void;
  onToggleRecord: () => void;
  onClearRecording: () => void;
  onOpenEditor: () => void;
  onOpenProfile: () => void;
  onToggleStaff: () => void;
  onToggleMidi: () => void;
  onToggleEarTrainer: () => void;
  onToggleMetronome: () => void;
  onToggleSustain: () => void;
  onOpenWarmup?: () => void;
  onToggleBacking?: () => void;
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
          <div class="mascot-slot" id="mascotSlot" aria-hidden="true">${renderMascotSvg('idle', 30, false)}</div>
          <button class="icon-btn library-btn wide elastic" id="btnLibrary" title="Score Library" aria-label="Score Library">
            ${ICONS.library}
          </button>
          <button class="pill-btn warmup-btn elastic" id="btnWarmup" title="3-Minute Daily Warmup" aria-label="Daily Warmup">
            ${ICONS.flame}<span class="warmup-btn-lbl">Warmup</span>
          </button>
        </div>

        <span class="hud-sep" aria-hidden="true"></span>

        <div class="hud-group transport-group">
          <button class="icon-btn primary wide elastic" id="btnPlayPause" title="Play / Pause">${ICONS.play}</button>
          <button class="icon-btn elastic" id="btnRestart" title="Restart">${ICONS.restart}</button>
          <div class="seg-control" id="modeControl" role="group" aria-label="Game Mode">
            <button class="seg-btn active elastic" data-mode="wait">Wait</button>
            <button class="seg-btn elastic" data-mode="flow">Flow</button>
            <button class="seg-btn elastic" data-mode="free">Free</button>
          </div>
          <label class="speed-pill" id="speedControlWrap" title="Playback Speed">
            <span id="speedLabel">100%</span>
            <input type="range" id="speedSlider" min="25" max="125" step="5" value="100" />
          </label>
        </div>

        <div class="hud-group free-group hidden" id="freeControls">
          <button class="pill-btn rec-btn elastic" id="btnRecord">${ICONS.record}<span id="recLabel">Rec</span></button>
          <button class="pill-btn accent elastic" id="btnOpenEditor">${ICONS.edit}<span>Score (<b id="recCount">0</b>)</span></button>
          <button class="icon-btn sm elastic" id="btnClearRec" title="Clear Draft">${ICONS.trash}</button>
        </div>

        <span class="hud-sep" aria-hidden="true"></span>

        <div class="hud-group io-group">
          <div class="seg-control compact zoom-control" title="Keyboard Zoom (Auto / Full 88 Keys)">
            <button class="seg-btn elastic" id="btnZoomOut" aria-label="Zoom Out">−</button>
            <button class="seg-btn active elastic" id="btnZoomMode">Auto</button>
            <button class="seg-btn elastic" id="btnZoomIn" aria-label="Zoom In">+</button>
          </div>
          <span class="hud-sep" aria-hidden="true"></span>
          <button class="icon-btn elastic" id="btnStaffToggle" title="Toggle Grand Staff">${ICONS.staff}</button>
          <button class="icon-btn metro-btn elastic" id="btnMetronome" title="Metronome &amp; Piano Tone">${ICONS.metronome}<span class="metro-dot"></span></button>
          <button class="icon-btn elastic" id="btnMic" title="Toggle Phone Mic">${ICONS.micOff}</button>
          <button class="icon-btn elastic" id="btnMute" title="Toggle Synth Sound">${ICONS.volume}</button>
          <button class="icon-btn elastic" id="btnFullscreen" title="Fullscreen Mode">${ICONS.fullscreen}</button>
          <button class="icon-btn settings-btn elastic" id="btnProfile" title="Settings, Tools &amp; Profile" aria-label="Settings &amp; Profile">${ICONS.settings}</button>
        </div>
      </div>

      <div class="timeline-row" id="timelineSlotWrap">
        <div class="timeline-inner" id="timelineSlot"></div>
        <span class="hud-sep sm" aria-hidden="true"></span>
        <div class="timeline-right-controls" id="practiceControls">
          <div class="seg-control compact hand-control" id="handControl" title="Hands">
            <button class="seg-btn hand-l elastic" data-hand="L">L</button>
            <button class="seg-btn active elastic" data-hand="both">L+R</button>
            <button class="seg-btn hand-r elastic" data-hand="R">R</button>
          </div>
          <button class="pill-btn backing-btn elastic hidden" id="btnBackingToggle" title="Auto-play opposite hand" aria-pressed="true">
            <span class="backing-icon" aria-hidden="true">♪</span><span id="backingBtnLabel">Auto L</span>
          </button>
          <span class="hud-sep sm" aria-hidden="true"></span>
          <div class="seg-control compact diff-control" id="diffControl" title="Difficulty">
            <button class="seg-btn elastic" data-diff="easy">Easy</button>
            <button class="seg-btn active elastic" data-diff="medium">Med</button>
            <button class="seg-btn elastic" data-diff="hard">Hard</button>
          </div>
          <span class="hud-sep sm" aria-hidden="true"></span>
          <div class="stats-pill" id="statsPill">
            <span id="statScore">0</span>
            <span class="sep">•</span>
            <span id="statAcc">100%</span>
            <span class="sep">•</span>
            <span id="statStreak">🔥0</span>
          </div>
        </div>
      </div>

      <div class="status-banner hidden" id="statusBanner">
        <span id="statusBannerText"></span>
        <div class="banner-bar"><div class="banner-bar-fill" id="statusBannerFill"></div></div>
      </div>
    `;

    this.bindEvents();
  }

  public getTimelineSlot(): HTMLElement { return this.root.querySelector('#timelineSlot') as HTMLElement; }
  public setMascotMood(mood: MascotMood): void {
    const slot = this.root.querySelector('#mascotSlot');
    if (slot) slot.innerHTML = renderMascotSvg(mood, 30);
  }
  public setSongTitle(title: string): void {
    const btn = this.root.querySelector('#btnLibrary') as HTMLElement | null;
    if (btn) btn.title = `Score Library — ${title}`;
  }
  public setWarmupActive(active: boolean): void { this.root.querySelector('#btnWarmup')?.classList.toggle('warmup-on', active); }
  public setPlaying(playing: boolean): void {
    const btn = this.root.querySelector('#btnPlayPause');
    if (btn) btn.innerHTML = playing ? ICONS.pause : ICONS.play;
  }
  public setMode(mode: PlayMode): void {
    this.root.querySelectorAll('#modeControl [data-mode]').forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.mode === mode));
    this.root.querySelector('#practiceControls')?.classList.toggle('hidden', mode === 'free');
    this.root.querySelector('#freeControls')?.classList.toggle('hidden', mode !== 'free');
    this.root.querySelector('#timelineSlotWrap')?.classList.toggle('hidden', mode === 'free');
  }
  public setDifficulty(diff: Difficulty): void {
    this.root.querySelectorAll('#diffControl [data-diff]').forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.diff === diff));
  }
  public setHandFilter(hand: HandFilter): void {
    this.root.querySelectorAll('#handControl [data-hand]').forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.hand === hand));
  }

  public setBackingState(hand: HandFilter, enabled: boolean, available: boolean): void {
    const btn = this.root.querySelector('#btnBackingToggle') as HTMLButtonElement | null;
    const lbl = this.root.querySelector('#backingBtnLabel');
    if (!btn || !lbl) return;
    const solo = hand !== 'both';
    const opp = hand === 'R' ? 'L' : 'R';
    btn.classList.toggle('hidden', !solo);
    btn.classList.toggle('backing-on', solo && enabled && available);
    btn.disabled = solo && !available;
    btn.setAttribute('aria-pressed', String(enabled && available));
    lbl.textContent = available ? `Auto ${opp}` : `No ${opp}`;
    btn.title = available ? `Auto-play ${opp === 'L' ? 'Left' : 'Right'} Hand (${enabled ? 'ON' : 'OFF'})` : `No ${opp === 'L' ? 'Left' : 'Right'} Hand notes in this song`;
  }

  public setSpeed(speed: number): void {
    const pct = Math.round(speed * 100);
    const label = this.root.querySelector('#speedLabel');
    const slider = this.root.querySelector('#speedSlider') as HTMLInputElement | null;
    if (label) label.textContent = `${pct}%`;
    if (slider) slider.value = String(pct);
  }

  public setZoomLabel(label: string, isAuto: boolean): void {
    const btn = this.root.querySelector('#btnZoomMode');
    if (btn) {
      btn.textContent = label;
      btn.classList.toggle('active', isAuto);
    }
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

  public setStaffActive(active: boolean): void {
    const btn = this.root.querySelector('#btnStaffToggle');
    if (btn) btn.classList.toggle('staff-on', active);
  }

  public setEarTrainerActive(active: boolean): void {
    const btn = this.root.querySelector('#btnEarTrainer');
    if (btn) btn.classList.toggle('ear-on', active);
  }

  public setMetronomeState(active: boolean, pulse = false, accent = false): void {
    const btn = this.root.querySelector('#btnMetronome');
    if (!btn) return;
    btn.classList.toggle('metro-on', active);
    btn.classList.toggle('metro-pulse', pulse);
    btn.classList.toggle('metro-accent', pulse && accent);
  }

  public setMidiState(connected: boolean, devices: Array<{ id: string; name: string }>, selectedId: string): void {
    const btn = this.root.querySelector('#btnMidi') as HTMLElement | null;
    const lbl = this.root.querySelector('#midiChipLabel');
    if (!btn || !lbl) return;
    btn.classList.toggle('midi-on', connected);
    if (!connected) {
      lbl.textContent = 'MIDI';
      btn.title = 'Connect USB / Bluetooth MIDI Piano';
      return;
    }
    const chosen = selectedId === 'all' ? devices[0] : devices.find((d) => d.id === selectedId);
    const shortName = chosen ? chosen.name.slice(0, 12) : 'MIDI ON';
    lbl.textContent = devices.length > 0 ? shortName : 'MIDI ON';
    btn.title = devices.length > 0 ? `MIDI Connected: ${devices.map((d) => d.name).join(', ')}` : 'MIDI Listening (Plug in piano)';
  }

  public setMidiSustain(down: boolean): void {
    this.root.querySelector('#btnMidi')?.classList.toggle('sustain-on', down);
    const ped = this.root.querySelector('#btnSustain');
    if (ped) {
      ped.classList.toggle('sustain-on', down);
      ped.setAttribute('aria-pressed', String(down));
    }
  }

  public setProfileSignedIn(signedIn: boolean, displayName?: string): void {
    const btn = this.root.querySelector('#btnProfile') as HTMLElement | null;
    if (!btn) return;
    btn.classList.toggle('signed-in', signedIn);
    btn.title = signedIn && displayName ? `${displayName} (Cloud Synced)` : 'Profile & Cloud Sync';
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
    this.root.querySelector('#btnWarmup')?.addEventListener('click', () => this.callbacks.onOpenWarmup?.());
    this.root.querySelector('#btnBackingToggle')?.addEventListener('click', () => this.callbacks.onToggleBacking?.());
    this.root.querySelector('#btnZoomIn')?.addEventListener('click', () => this.callbacks.onZoomIn());
    this.root.querySelector('#btnZoomOut')?.addEventListener('click', () => this.callbacks.onZoomOut());
    this.root.querySelector('#btnZoomMode')?.addEventListener('click', () => this.callbacks.onToggleZoomMode());
    this.root.querySelector('#btnStaffToggle')?.addEventListener('click', () => this.callbacks.onToggleStaff());
    this.root.querySelector('#btnEarTrainer')?.addEventListener('click', () => this.callbacks.onToggleEarTrainer());
    this.root.querySelector('#btnMetronome')?.addEventListener('click', () => this.callbacks.onToggleMetronome());
    this.root.querySelector('#btnSustain')?.addEventListener('click', () => this.callbacks.onToggleSustain());
    this.root.querySelector('#btnMidi')?.addEventListener('click', () => this.callbacks.onToggleMidi());
    this.root.querySelector('#btnMic')?.addEventListener('click', () => this.callbacks.onToggleMic());
    this.root.querySelector('#btnCalibrate')?.addEventListener('click', () => this.callbacks.onCalibrate());
    this.root.querySelector('#btnMute')?.addEventListener('click', () => this.callbacks.onToggleMute());
    this.root.querySelector('#btnFullscreen')?.addEventListener('click', () => this.callbacks.onToggleFullscreen());
    this.root.querySelector('#btnLegend')?.addEventListener('click', () => this.callbacks.onOpenLegend());
    this.root.querySelector('#btnProfile')?.addEventListener('click', () => this.callbacks.onOpenProfile());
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
      <p><strong>Pianator: Play To Learn</strong> plays in fullscreen landscape so piano keys fit comfortably on your piano stand.</p>
      <button class="pill-btn primary elastic" id="guardOpenEditor">${ICONS.edit}<span>Open Score Editor (Portrait OK)</span></button>
    </div>
  `;
  el.querySelector('#guardOpenEditor')?.addEventListener('click', onOpenEditor);
  return el;
}

// ===== ONE-TAP LANDSCAPE FULLSCREEN + MIC LAUNCH GATE =====
export function buildLaunchGate(onEnableMicAndFullscreen: () => void, onTouchOnlyFullscreen: () => void): HTMLElement {
  const el = document.createElement('div');
  el.className = 'launch-gate';
  el.innerHTML = `
    <div class="launch-card">
      ${renderMascotSvg('happy', 52)}
      <div class="launch-copy">
        <h2>Ready to Play on Your Piano?</h2>
        <p>One tap enters <strong>Fullscreen</strong> (hides browser bar) and turns on your <strong>Piano Mic</strong>.</p>
      </div>
      <div class="launch-actions">
        <button class="pill-btn primary lg elastic" id="gateStartMic">${ICONS.mic}<span>Enable Mic &amp; Fullscreen</span></button>
        <button class="pill-btn elastic" id="gateTouchOnly">${ICONS.fullscreen}<span>Touch Keys Only</span></button>
      </div>
    </div>
  `;
  el.querySelector('#gateStartMic')?.addEventListener('click', onEnableMicAndFullscreen);
  el.querySelector('#gateTouchOnly')?.addEventListener('click', onTouchOnlyFullscreen);
  return el;
}
