// made by alienGraphs | Compact icon-first Settings, Tools, Cloud Sync, streaks, mastery analytics, and JSON backup modal
import { ICONS, renderMascotSvg } from '../assets/mascot';
import { getStandaloneBrowserUrl } from '../cloud/firebaseClient';
import type { WarmupMasterySummary } from '../progress/nextStepRecommender';
import type { PracticeAnalyticsData } from '../progress/practiceAnalytics';
import type { PracticeProgressData, StreakSummary } from '../progress/practiceProgress';
import type { CloudSyncSnapshot } from '../types/cloud';
import { renderProfileAnalyticsSection } from './profileAnalyticsSection';
import { renderProfileProgressSection } from './profileProgressSection';
import { renderWarmupMasteryCard } from './profileWarmupCard';

// ===== QUICK TOOLS HANDLERS =====
export interface SettingsQuickTools {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleZoomMode: () => void;
  getZoomLabel: () => string;
  onToggleEarTrainer: () => void;
  onToggleSustain: () => void;
  isSustainOn: () => boolean;
  onToggleMidi: () => void;
  isMidiOn: () => boolean;
  onCalibrate: () => void;
  onOpenLegend: () => void;
}

// ===== PROFILE & SETTINGS MODAL =====
export class ProfileModal {
  private overlay: HTMLElement;
  private snapshot: CloudSyncSnapshot | null = null;
  private progress: PracticeProgressData | null = null;
  private streakSummary: StreakSummary | null = null;
  private analytics: PracticeAnalyticsData | null = null;
  private warmupMastery: WarmupMasterySummary | null = null;
  private isOpen = false;
  private onSignIn: () => Promise<void>;
  private onSignOut: () => Promise<void>;
  private onSyncCalibration: () => Promise<void>;
  private onSetDailyGoal: ((mins: number) => void) | null = null;
  private onExportBackup: (() => void) | null = null;
  private onImportBackup: ((rawJson: string) => void) | null = null;
  private onNextStepAction: ((kind: string, songId?: string) => void) | null = null;
  private onSharePracticeCard: (() => void) | null = null;
  private onExportSetlistRecordings: (() => void) | null = null;
  private onImportSetlistRecordings: ((rawJson: string) => void) | null = null;
  private quickTools: SettingsQuickTools | null = null;

  constructor(
    root: HTMLElement,
    handlers: {
      onSignIn: () => Promise<void>;
      onSignOut: () => Promise<void>;
      onSyncCalibration: () => Promise<void>;
    }
  ) {
    this.onSignIn = handlers.onSignIn;
    this.onSignOut = handlers.onSignOut;
    this.onSyncCalibration = handlers.onSyncCalibration;

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-backdrop hidden';
    root.appendChild(this.overlay);
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
  }

  public bindQuickTools(tools: SettingsQuickTools): void {
    this.quickTools = tools;
  }

  public bindProgressHandler(onSetDailyGoal: (mins: number) => void): void {
    this.onSetDailyGoal = onSetDailyGoal;
  }

  public bindAnalyticsHandlers(handlers: { onExportBackup: () => void; onImportBackup: (rawJson: string) => void }): void {
    this.onExportBackup = handlers.onExportBackup;
    this.onImportBackup = handlers.onImportBackup;
  }

  public bindNextStepHandler(handler: (kind: string, songId?: string) => void): void {
    this.onNextStepAction = handler;
  }

  public bindShareHandlers(handlers: { onSharePracticeCard: () => void; onExportSetlistRecordings: () => void }): void {
    this.onSharePracticeCard = handlers.onSharePracticeCard;
    this.onExportSetlistRecordings = handlers.onExportSetlistRecordings;
  }

  public bindSetlistImportHandler(handler: (rawJson: string) => void): void {
    this.onImportSetlistRecordings = handler;
  }

  public updateWarmupMastery(summary: WarmupMasterySummary): void {
    this.warmupMastery = summary;
    if (this.isOpen) this.render();
  }

  public updateProgress(data: PracticeProgressData, summary: StreakSummary): void {
    this.progress = data;
    this.streakSummary = summary;
    if (this.isOpen) this.render();
  }

  public updateAnalytics(data: PracticeAnalyticsData): void {
    this.analytics = data;
    if (this.isOpen) this.render();
  }

  public updateSnapshot(snap: CloudSyncSnapshot): void {
    this.snapshot = snap;
    if (this.isOpen) this.render();
  }

  public open(): void {
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
  }

  private renderQuickToolsBar(): string {
    if (!this.quickTools) return '';
    const sustainOn = this.quickTools.isSustainOn();
    const midiOn = this.quickTools.isMidiOn();
    return `
      <div class="settings-tools-grid" role="group" aria-label="Piano Tools">
        <button class="tool-tile elastic" data-tool="ear">${ICONS.ear}<span>Trainer</span></button>
        <button class="tool-tile elastic ${sustainOn ? 'on' : ''}" data-tool="sustain">${ICONS.pedal}<span>Sustain</span></button>
        <button class="tool-tile elastic ${midiOn ? 'on' : ''}" data-tool="midi">${ICONS.midi}<span>MIDI</span></button>
        <button class="tool-tile elastic" data-tool="calibrate">${ICONS.tune}<span>Calibrate</span></button>
        <button class="tool-tile elastic" data-tool="legend">${ICONS.info}<span>Colors</span></button>
      </div>
    `;
  }

  private render(): void {
    const snap = this.snapshot;
    const user = snap?.user ?? null;
    const profile = snap?.profile ?? null;
    const scores = snap ? [...snap.scores.values()].sort((a, b) => b.bestScore - a.bestScore) : [];
    const standaloneUrl = getStandaloneBrowserUrl();
    const warmupCardHtml = renderWarmupMasteryCard(this.warmupMastery);
    const progressHtml = renderProfileProgressSection(this.progress, this.streakSummary);
    const analyticsHtml = renderProfileAnalyticsSection(this.analytics);

    const authStrip = !user
      ? `
        <div class="auth-compact-bar">
          <div class="auth-compact-info">${ICONS.user}<span>Cloud Sync</span></div>
          <div class="auth-compact-actions">
            ${
              snap?.needsExternalBrowserSignIn
                ? `<a class="pill-btn sm accent elastic" href="${this.escapeHtml(standaloneUrl)}" target="_blank" rel="noopener noreferrer">Browser</a>`
                : ''
            }
            <button class="pill-btn sm primary elastic" data-act="signin">Google Sign-In</button>
          </div>
        </div>
        ${snap?.lastError ? `<div class="profile-alert" role="alert">${this.escapeHtml(snap.lastError)}</div>` : ''}`
      : `
        <div class="profile-user-bar compact">
          <div class="profile-identity">
            ${user.photoURL ? `<img class="profile-avatar" src="${this.escapeHtml(user.photoURL)}" alt="" />` : `<div class="profile-avatar-fallback">${ICONS.user}</div>`}
            <div>
              <div class="profile-name">${this.escapeHtml(user.displayName)}</div>
              <div class="profile-sub">${snap?.syncStatus === 'synced' ? 'Synced' : 'Syncing...'} • ${profile?.totalSessions ?? 0} sessions • ${profile?.avgAccuracy ?? 100}%</div>
            </div>
          </div>
          <div class="auth-compact-actions">
            <button class="icon-btn sm elastic" data-act="sync-cal" title="Save Calibration to Cloud">${ICONS.tune}</button>
            <button class="pill-btn sm elastic" data-act="signout">Sign Out</button>
          </div>
        </div>
        ${snap?.lastError ? `<div class="profile-alert" role="alert">${this.escapeHtml(snap.lastError)}</div>` : ''}`;

    this.overlay.innerHTML = `
      <div class="modal-card profile-modal">
        <div class="modal-header">
          <div class="brand-inline">${renderMascotSvg(user ? 'happy' : 'idle', 26, false)}<h2>Settings &amp; Profile</h2></div>
          <button class="icon-btn elastic" data-act="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="profile-body">
          ${this.renderQuickToolsBar()}
          ${warmupCardHtml}
          ${authStrip}
          ${progressHtml}
          ${analyticsHtml}
          ${
            user && scores.length > 0
              ? `
            <div class="profile-section-title">Cloud High Scores</div>
            <div class="score-history-list">
              ${scores
                .slice(0, 8)
                .map(
                  (s) => `
                <div class="score-row">
                  <div>
                    <div class="song-title">${this.escapeHtml(s.songTitle)}</div>
                    <div class="song-sub">${s.playCount} plays • 🔥${s.bestStreak}</div>
                  </div>
                  <div class="score-badges">
                    <span class="score-chip">${s.bestScore}</span>
                    <span class="acc-chip">${s.bestAccuracy}%</span>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
              : ''
          }
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.overlay.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="signin"]')?.addEventListener('click', () => void this.onSignIn());
    this.overlay.querySelector('[data-act="signout"]')?.addEventListener('click', () => void this.onSignOut());
    this.overlay.querySelector('[data-act="sync-cal"]')?.addEventListener('click', () => void this.onSyncCalibration());
    const nextBtn = this.overlay.querySelector<HTMLElement>('[data-act="recommended-next"]');
    nextBtn?.addEventListener('click', () => {
      const kind = nextBtn.dataset.nextKind || 'warmup';
      const songId = nextBtn.dataset.nextSong || undefined;
      this.close();
      this.onNextStepAction?.(kind, songId);
    });
    this.overlay.querySelectorAll<HTMLElement>('[data-goal]').forEach((btn) => {
      btn.addEventListener('click', () => this.onSetDailyGoal?.(Number(btn.dataset.goal)));
    });
    this.overlay.querySelector('[data-act="export-backup"]')?.addEventListener('click', () => this.onExportBackup?.());
    this.overlay.querySelector('[data-act="share-practice-card"]')?.addEventListener('click', () => this.onSharePracticeCard?.());
    this.overlay.querySelector('[data-act="export-setlist-json"]')?.addEventListener('click', () => this.onExportSetlistRecordings?.());
    const setlistInput = this.overlay.querySelector('#setlistImportFileInput') as HTMLInputElement | null;
    this.overlay.querySelector('[data-act="import-setlist-json"]')?.addEventListener('click', () => setlistInput?.click());
    setlistInput?.addEventListener('change', () => {
      const file = setlistInput.files?.[0];
      if (!file) return;
      void file.text().then((txt) => this.onImportSetlistRecordings?.(txt));
      setlistInput.value = '';
    });
    const fileInput = this.overlay.querySelector('#backupFileInput') as HTMLInputElement | null;
    this.overlay.querySelector('[data-act="import-backup"]')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      void file.text().then((txt) => this.onImportBackup?.(txt));
      fileInput.value = '';
    });

    if (this.quickTools) {
      const t = this.quickTools;
      this.overlay.querySelector('[data-tool="zoom-in"]')?.addEventListener('click', () => { t.onZoomIn(); this.render(); });
      this.overlay.querySelector('[data-tool="zoom-out"]')?.addEventListener('click', () => { t.onZoomOut(); this.render(); });
      this.overlay.querySelector('[data-tool="zoom-mode"]')?.addEventListener('click', () => { t.onToggleZoomMode(); this.render(); });
      this.overlay.querySelector('[data-tool="ear"]')?.addEventListener('click', () => { this.close(); t.onToggleEarTrainer(); });
      this.overlay.querySelector('[data-tool="sustain"]')?.addEventListener('click', () => { t.onToggleSustain(); this.render(); });
      this.overlay.querySelector('[data-tool="midi"]')?.addEventListener('click', () => { this.close(); t.onToggleMidi(); });
      this.overlay.querySelector('[data-tool="calibrate"]')?.addEventListener('click', () => { this.close(); t.onCalibrate(); });
      this.overlay.querySelector('[data-tool="legend"]')?.addEventListener('click', () => { this.close(); t.onOpenLegend(); });
    }
  }

  private escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
