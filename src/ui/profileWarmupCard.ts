// made by alienGraphs | Compact Live Warmup & Mastery Summary Card renderer for Settings & Profile modal
import type { WarmupMasterySummary } from '../progress/nextStepRecommender';

// ===== HELPERS =====
function esc(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
}

// ===== WARMUP & MASTERY SUMMARY CARD =====
export function renderWarmupMasteryCard(summary: WarmupMasterySummary | null): string {
  if (!summary) return '';
  const { warmup, masteredSongs, totalSongs, totalStars, recommendation } = summary;
  const statusPill = warmup.doneToday
    ? `<span class="wm-status done">✓ Done Today</span>`
    : `<span class="wm-status ready">Ready Today</span>`;
  const todayXpTag = warmup.todayXp > 0 ? `<small>+${warmup.todayXp} today</small>` : '<small>+50 XP waiting</small>';
  const recKindCls =
    recommendation.kind === 'warmup'
      ? 'rec-warmup'
      : recommendation.kind === 'weakest_song'
        ? 'rec-weak'
        : 'rec-classic';

  return `
    <section class="warmup-mastery-card" aria-label="Live Warmup and Mastery Summary">
      <div class="wm-kpi-row">
        <div class="wm-kpi">
          <span class="wm-kpi-lbl">Warmup XP</span>
          <strong class="wm-kpi-val xp">⚡ ${warmup.totalXp} XP</strong>
          ${todayXpTag}
        </div>
        <div class="wm-kpi">
          <span class="wm-kpi-lbl">Warmup Streak</span>
          <strong class="wm-kpi-val streak">🔥 ${warmup.currentStreak}d</strong>
          ${statusPill}
        </div>
        <div class="wm-kpi">
          <span class="wm-kpi-lbl">3★ Mastery</span>
          <strong class="wm-kpi-val stars">★ ${masteredSongs}/${totalSongs}</strong>
          <small>${totalStars} total ★</small>
        </div>
      </div>

      <div class="wm-next-step ${recKindCls}">
        <div class="wm-next-copy">
          <div class="wm-next-head">
            <span class="wm-next-kicker">Recommended Next Step</span>
            <span class="wm-next-badge">${esc(recommendation.badge)}</span>
          </div>
          <div class="wm-next-title">${esc(recommendation.title)}</div>
          <div class="wm-next-sub">${esc(recommendation.subtitle)}</div>
        </div>
        <button
          class="pill-btn primary sm elastic wm-next-cta"
          data-act="recommended-next"
          data-next-kind="${recommendation.kind}"
          data-next-song="${esc(recommendation.songId ?? '')}"
        >
          ${esc(recommendation.ctaLabel)}
        </button>
      </div>

      <div class="wm-share-row">
        <span class="wm-share-hint">Share progress or back up setlists</span>
        <div class="wm-share-actions">
          <button class="pill-btn sm primary elastic" data-act="share-practice-card">📋 Copy / Share Practice Card</button>
          <button class="pill-btn sm elastic" data-act="export-setlist-json">⬇ Setlists &amp; Recordings JSON</button>
          <button class="pill-btn sm accent elastic" data-act="import-setlist-json">⬆ Import Setlists &amp; Recordings</button>
          <input type="file" accept=".json,application/json" class="hidden" id="setlistImportFileInput" />
        </div>
      </div>
    </section>
  `;
}
