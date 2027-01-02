// made by alienGraphs | Phase 9 coordinator for Progressive Tempo Trainer, Shareable Practice Card, and Setlist/Recordings Export
import '../styles/phase9.css';
import type { PianoSynth } from '../audio/pianoSynth';
import { TempoRampTrainer, type TempoRampRunOutcome } from '../coach/tempoRampTrainer';
import type { SongCatalog } from '../data/songCatalog';
import { toLocalDateKey } from '../progress/practiceProgress';
import {
  buildPracticeSummaryText,
  buildSetlistAndRecordingsExport,
  shareOrCopyPracticeCard,
  triggerJsonDownload,
} from '../progress/practiceShare';
import type { SessionStats, SongTrack } from '../types/piano';
import type { AppOverlays } from './appOverlays';
import type { Phase4Coordinator } from './phase4Coordinator';
import type { Phase5Coordinator } from './phase5Coordinator';
import type { Phase8Coordinator } from './phase8Coordinator';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase9Deps {
  stageShell: HTMLElement;
  catalog: SongCatalog;
  synth: PianoSynth;
  hud: TopHud;
  overlays: AppOverlays;
  phase4: Phase4Coordinator;
  phase5: Phase5Coordinator;
  phase8: Phase8Coordinator;
  getCurrentSong: () => SongTrack;
  getSpeed: () => number;
  onSetSpeed: (speed: number) => void;
  onReplaySong: () => void;
}

// ===== PHASE 9 COORDINATOR =====
export class Phase9Coordinator {
  public readonly tempoRamp = new TempoRampTrainer();
  private deps: Phase9Deps;
  private rampBannerEl: HTMLElement;
  private rampListeners = new Set<(snap: ReturnType<TempoRampTrainer['getSnapshot']>) => void>();

  constructor(deps: Phase9Deps) {
    this.deps = deps;

    this.rampBannerEl = document.createElement('div');
    this.rampBannerEl.className = 'tempo-ramp-banner hidden';
    this.rampBannerEl.id = 'tempoRampBanner';
    this.rampBannerEl.setAttribute('role', 'status');
    this.rampBannerEl.setAttribute('aria-live', 'polite');
    deps.stageShell.appendChild(this.rampBannerEl);

    deps.phase5.bindTempoRampProvider(
      () => this.tempoRamp.getSnapshot(),
      () => this.toggleTempoRamp()
    );

    deps.overlays.profileModal.bindShareHandlers({
      onSharePracticeCard: () => void this.handleShareCard(),
      onExportSetlistRecordings: () => this.handleExportSetlistRecordings(),
    });

    deps.phase8.bindShareCardHandler((ctx) => void this.handleShareCard(ctx));
  }

  public subscribeRamp(fn: (snap: ReturnType<TempoRampTrainer['getSnapshot']>) => void): () => void {
    this.rampListeners.add(fn);
    fn(this.tempoRamp.getSnapshot());
    return () => this.rampListeners.delete(fn);
  }

  private emitRamp(): void {
    const snap = this.tempoRamp.getSnapshot();
    for (const fn of this.rampListeners) fn(snap);
  }

  // ===== TEMPO RAMP LIFECYCLE =====
  public toggleTempoRamp(): void {
    const song = this.deps.getCurrentSong();
    const snap = this.tempoRamp.getSnapshot();
    if (snap.enabled && snap.conquered) {
      this.resetTempoRamp();
      return;
    }

    const next = this.tempoRamp.toggle(song.id);
    this.hideRampBanner();
    if (next.enabled) {
      this.deps.onSetSpeed(next.currentSpeed);
      this.deps.hud.showToast('Tempo Ramp ON: 60% → 75% → 90% → 100% on ≥90% clean runs!', 2800);
    } else {
      this.deps.hud.showToast('Tempo Ramp OFF', 1600);
    }
    this.deps.phase5.refreshPopover();
    this.emitRamp();
  }

  public resetTempoRamp(): void {
    const song = this.deps.getCurrentSong();
    const next = this.tempoRamp.resetProgress(song.id);
    this.deps.onSetSpeed(next.currentSpeed);
    this.hideRampBanner();
    this.deps.phase5.refreshPopover();
    this.emitRamp();
    this.deps.hud.showToast('Tempo Ramp reset to 60%! Clean runs (>=90%) step up automatically.', 2400);
  }

  public disableTempoRamp(): void {
    if (!this.tempoRamp.isEnabled()) return;
    this.tempoRamp.setEnabled(false);
    this.hideRampBanner();
    this.deps.phase5.refreshPopover();
    this.emitRamp();
    this.deps.hud.showToast('Tempo Ramp OFF', 1600);
  }

  public onSongLoaded(song: SongTrack): void {
    this.hideRampBanner();
    const resetSpeed = this.tempoRamp.onSongChanged(song.id);
    if (resetSpeed !== null) {
      this.deps.onSetSpeed(resetSpeed);
      this.deps.phase5.refreshPopover();
    }
    this.emitRamp();
  }

  public onSpeedChanged(speed: number): void {
    this.tempoRamp.syncExternalSpeed(speed);
    this.deps.phase5.refreshPopover();
    this.emitRamp();
  }

  public onSongFinished(song: SongTrack, stats: SessionStats): void {
    const outcome = this.tempoRamp.recordRun(stats.accuracy);
    if (!outcome.active) return;

    this.deps.phase5.refreshPopover();
    this.emitRamp();
    if (outcome.steppedUp) {
      this.deps.onSetSpeed(outcome.nextSpeed);
      this.playCelebrationArpeggio(false);
      this.showRampOutcomeBanner(song, outcome);
      return;
    }

    if (outcome.conquered) {
      this.playCelebrationArpeggio(true);
      this.showRampOutcomeBanner(song, outcome);
      return;
    }

    const pct = Math.round(outcome.nextSpeed * 100);
    this.deps.hud.showToast(`Tempo Ramp: ${outcome.accuracy}% acc — reach 90% at ${pct}% to advance!`, 2600);
  }

  public hideRampBanner(): void {
    this.rampBannerEl.classList.add('hidden');
  }

  // ===== TEMPO RAMP BANNER =====
  private showRampOutcomeBanner(song: SongTrack, outcome: TempoRampRunOutcome): void {
    const prevPct = Math.round(outcome.previousSpeed * 100);
    const nextPct = Math.round(outcome.nextSpeed * 100);
    this.rampBannerEl.classList.remove('hidden', 'conquered');

    if (outcome.conquered) {
      this.rampBannerEl.classList.add('conquered');
      this.rampBannerEl.innerHTML = `
        <div class="ramp-banner-copy">
          <div class="ramp-banner-title">🏆 100% Speed Conquered!</div>
          <div class="ramp-banner-sub">${this.esc(song.title)} mastered at full speed (${outcome.accuracy}% Acc)</div>
        </div>
        <div class="ramp-banner-actions">
          <button class="pill-btn primary sm elastic" data-ramp-act="share">📋 Share</button>
          <button class="pill-btn sm elastic" data-ramp-act="replay">Replay 100%</button>
          <button class="icon-btn sm elastic" data-ramp-act="dismiss" aria-label="Dismiss">✕</button>
        </div>
      `;
    } else {
      this.rampBannerEl.innerHTML = `
        <div class="ramp-banner-copy">
          <div class="ramp-banner-title">🚀 Tempo Ramp: ${prevPct}% → ${nextPct}%</div>
          <div class="ramp-banner-sub">Clean run (${outcome.accuracy}% Acc)! Next target ready at ${nextPct}%.</div>
        </div>
        <div class="ramp-banner-actions">
          <button class="pill-btn accent sm elastic" data-ramp-act="replay">Play ${nextPct}% ▶</button>
          <button class="icon-btn sm elastic" data-ramp-act="dismiss" aria-label="Dismiss">✕</button>
        </div>
      `;
    }

    this.rampBannerEl.querySelector('[data-ramp-act="replay"]')?.addEventListener('click', () => {
      this.hideRampBanner();
      this.deps.onReplaySong();
    });
    this.rampBannerEl.querySelector('[data-ramp-act="share"]')?.addEventListener('click', () => {
      void this.handleShareCard(`Conquered 100% Tempo Ramp on "${song.title}" (${outcome.accuracy}% Acc)`);
    });
    this.rampBannerEl.querySelector('[data-ramp-act="dismiss"]')?.addEventListener('click', () => this.hideRampBanner());
  }

  private playCelebrationArpeggio(conquered: boolean): void {
    const notes = conquered ? [60, 64, 67, 72, 76] : [60, 64, 67, 72];
    notes.forEach((midi, idx) => {
      window.setTimeout(() => this.deps.synth.noteOn(midi, 0.72, 0.55), idx * 70);
    });
  }

  // ===== SHAREABLE PRACTICE CARD & SETLIST EXPORT =====
  public async handleShareCard(highlightNote?: string): Promise<void> {
    const song = this.deps.getCurrentSong();
    const rampSnap = this.tempoRamp.getSnapshot();
    const text = buildPracticeSummaryText({
      streak: this.deps.phase4.progress.getSummary(),
      warmup: this.deps.phase8.warmupStats.getSummary(),
      analytics: this.deps.phase5.analytics.getData(),
      setlist: this.deps.phase8.setlists.getData(),
      totalCatalogSongs: this.deps.catalog.getAll().length,
      currentSongTitle: song.title,
      currentSpeed: this.deps.getSpeed(),
      tempoRampConquered: rampSnap.enabled && rampSnap.conquered,
      highlightNote,
    });

    const res = await shareOrCopyPracticeCard(text);
    if (res.method === 'share') {
      this.deps.hud.showToast('Shared Practice Card!', 2000);
    } else if (res.ok) {
      this.deps.hud.showToast('Copied Practice Summary Card to clipboard!', 2400);
    } else if (res.method !== 'cancelled') {
      this.deps.hud.showToast('Could not access clipboard on this device.', 2400);
    }
  }

  public handleExportSetlistRecordings(): void {
    const setlistData = this.deps.phase8.setlists.getData();
    const allSongs = this.deps.catalog.getAll();
    const customCount = allSongs.filter((s) => Boolean(s.isCustom)).length;
    const json = buildSetlistAndRecordingsExport(setlistData, allSongs);
    triggerJsonDownload(`pianator-setlist-recordings-${toLocalDateKey()}.json`, json);
    this.deps.hud.showToast(
      `Exported ${setlistData.setlist.length} setlist songs & ${customCount} custom recordings!`,
      2600
    );
  }

  private esc(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
