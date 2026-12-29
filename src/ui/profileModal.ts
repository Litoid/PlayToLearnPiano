// made by alienGraphs | User profile, Google Sign-In, streaks, badges, mastery analytics, backup/restore, and calibration sync modal
import { ICONS, renderMascotSvg } from '../assets/mascot';
import { getStandaloneBrowserUrl } from '../cloud/firebaseClient';
import type { PracticeAnalyticsData } from '../progress/practiceAnalytics';
import type { PracticeProgressData, StreakSummary } from '../progress/practiceProgress';
import type { CloudSyncSnapshot } from '../types/cloud';
import { renderProfileAnalyticsSection } from './profileAnalyticsSection';
import { renderProfileProgressSection } from './profileProgressSection';

// ===== PROFILE MODAL =====
export class ProfileModal {
  private overlay: HTMLElement;
  private snapshot: CloudSyncSnapshot | null = null;
  private progress: PracticeProgressData | null = null;
  private streakSummary: StreakSummary | null = null;
  private analytics: PracticeAnalyticsData | null = null;
  private isOpen = false;
  private onSignIn: () => Promise<void>;
  private onSignOut: () => Promise<void>;
  private onSyncCalibration: () => Promise<void>;
  private onSetDailyGoal: ((mins: number) => void) | null = null;
  private onExportBackup: (() => void) | null = null;
  private onImportBackup: ((rawJson: string) => void) | null = null;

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

  public bindProgressHandler(onSetDailyGoal: (mins: number) => void): void {
    this.onSetDailyGoal = onSetDailyGoal;
  }

  public bindAnalyticsHandlers(handlers: { onExportBackup: () => void; onImportBackup: (rawJson: string) => void }): void {
    this.onExportBackup = handlers.onExportBackup;
    this.onImportBackup = handlers.onImportBackup;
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

  private render(): void {
    const snap = this.snapshot;
    const user = snap?.user ?? null;
    const profile = snap?.profile ?? null;
    const scores = snap ? [...snap.scores.values()].sort((a, b) => b.bestScore - a.bestScore) : [];
    const standaloneUrl = getStandaloneBrowserUrl();
    const progressHtml = renderProfileProgressSection(this.progress, this.streakSummary);
    const analyticsHtml = renderProfileAnalyticsSection(this.analytics);

    this.overlay.innerHTML = `
      <div class="modal-card profile-modal">
        <div class="modal-header">
          <div class="brand-inline">${renderMascotSvg(user ? 'happy' : 'idle', 30)}<h2>Pianist Profile &amp; Analytics</h2></div>
          <button class="icon-btn elastic" data-act="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="profile-body">
          ${
            !user
              ? `
            <div class="auth-hero">
              <p>Play any song right away without logging in. Sign in with Google to sync your daily streaks, badges, high scores, calibration, and custom tracks across devices.</p>
              <button class="pill-btn primary lg elastic" data-act="signin">${ICONS.user}<span>Sign in with Google</span></button>
              ${
                snap?.needsExternalBrowserSignIn
                  ? `<a class="pill-btn accent elastic" href="${this.escapeHtml(standaloneUrl)}" target="_blank" rel="noopener noreferrer">Open in Browser to Sign In</a>`
                  : ''
              }
              ${snap?.lastError ? `<div class="profile-alert" role="alert">${this.escapeHtml(snap.lastError)}</div>` : ''}
            </div>
            ${progressHtml}
            ${analyticsHtml}`
              : `
            <div class="profile-user-bar">
              <div class="profile-identity">
                ${user.photoURL ? `<img class="profile-avatar" src="${this.escapeHtml(user.photoURL)}" alt="" />` : `<div class="profile-avatar-fallback">${ICONS.user}</div>`}
                <div>
                  <div class="profile-name">${this.escapeHtml(user.displayName)}</div>
                  <div class="profile-sub">${this.escapeHtml(user.email)} • ${snap?.syncStatus === 'synced' ? 'Cloud Synced' : 'Syncing...'}</div>
                </div>
              </div>
              <button class="pill-btn elastic" data-act="signout">Sign Out</button>
            </div>

            <div class="profile-kpi-grid">
              <div class="kpi-card"><span class="kpi-val">${profile?.totalSessions ?? 0}</span><span class="kpi-lbl">Sessions</span></div>
              <div class="kpi-card"><span class="kpi-val">${profile?.avgAccuracy ?? 100}%</span><span class="kpi-lbl">Avg Acc</span></div>
              <div class="kpi-card"><span class="kpi-val">🔥${profile?.bestStreak ?? 0}</span><span class="kpi-lbl">Best Combo</span></div>
              <div class="kpi-card"><span class="kpi-val">${snap?.customTracks.length ?? 0}</span><span class="kpi-lbl">Saved Tracks</span></div>
            </div>

            ${progressHtml}
            ${analyticsHtml}

            <div class="profile-cal-bar">
              <div>
                <strong>Upright Piano Calibration</strong>
                <div class="profile-sub">
                  Offset: ${(profile?.calibrationCentsOffset ?? 0) >= 0 ? '+' : ''}${profile?.calibrationCentsOffset ?? 0} cents •
                  Sensitivity: ${Math.round((profile?.calibrationSensitivity ?? 1) * 100)}%
                </div>
              </div>
              <button class="pill-btn accent elastic" data-act="sync-cal">${ICONS.tune}<span>Save Current</span></button>
            </div>

            <div class="profile-section-title">High Scores &amp; Accuracy History</div>
            <div class="score-history-list">
              ${
                scores.length === 0
                  ? `<div class="empty-state">Finish a song in Wait or Flow mode to record your first high score!</div>`
                  : scores
                      .map(
                        (s) => `
                  <div class="score-row">
                    <div>
                      <div class="song-title">${this.escapeHtml(s.songTitle)}</div>
                      <div class="song-sub">${s.playCount} plays • Best Streak 🔥${s.bestStreak} • Recent: ${s.history.slice(0, 4).map((h) => `${h.accuracy}%`).join(' → ')}</div>
                    </div>
                    <div class="score-badges">
                      <span class="score-chip">${s.bestScore} pts</span>
                      <span class="acc-chip">${s.bestAccuracy}%</span>
                    </div>
                  </div>`
                      )
                      .join('')
              }
            </div>
            ${snap?.lastError ? `<div class="profile-alert" role="alert">${this.escapeHtml(snap.lastError)}</div>` : ''}
          `
          }
        </div>
      </div>
    `;

    this.overlay.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="signin"]')?.addEventListener('click', () => void this.onSignIn());
    this.overlay.querySelector('[data-act="signout"]')?.addEventListener('click', () => void this.onSignOut());
    this.overlay.querySelector('[data-act="sync-cal"]')?.addEventListener('click', () => void this.onSyncCalibration());
    this.overlay.querySelectorAll<HTMLElement>('[data-goal]').forEach((btn) => {
      btn.addEventListener('click', () => this.onSetDailyGoal?.(Number(btn.dataset.goal)));
    });
    this.overlay.querySelector('[data-act="export-backup"]')?.addEventListener('click', () => this.onExportBackup?.());
    const fileInput = this.overlay.querySelector('#backupFileInput') as HTMLInputElement | null;
    this.overlay.querySelector('[data-act="import-backup"]')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      void file.text().then((txt) => this.onImportBackup?.(txt));
      fileInput.value = '';
    });
  }

  private escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
