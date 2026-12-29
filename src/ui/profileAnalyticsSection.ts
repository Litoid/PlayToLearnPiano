// made by alienGraphs | Profile modal renderer for Song Mastery stars, Weak-Note & Sight-Reading trends, and JSON Backup/Restore
import {
  computeSightSpeedTrend,
  computeWeakNotes,
  type PracticeAnalyticsData,
  type SightSpeedTrend,
} from '../progress/practiceAnalytics';

// ===== HELPERS =====
function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
}

function renderStars(stars: number): string {
  return [1, 2, 3]
    .map((n) => `<span class="mastery-star ${n <= stars ? 'lit' : ''}" aria-hidden="true">★</span>`)
    .join('');
}

function renderSpeedSparkline(trend: SightSpeedTrend): string {
  const pts = trend.recentMs;
  if (pts.length < 2) return '';
  const w = 132;
  const h = 32;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(150, max - min);
  const coords = pts
    .map((val, idx) => {
      const x = Math.round((idx / (pts.length - 1)) * (w - 8) + 4);
      const y = Math.round(h - 4 - ((val - min) / span) * (h - 8));
      return `${x},${y}`;
    })
    .join(' ');
  return `
    <svg class="sight-sparkline" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-label="Sight-reading speed trend">
      <polyline fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords}" />
    </svg>
  `;
}

// ===== ANALYTICS SECTION RENDERER =====
export function renderProfileAnalyticsSection(analytics: PracticeAnalyticsData | null): string {
  if (!analytics) return '';

  const masteryList = Object.values(analytics.songMastery).sort(
    (a, b) => b.stars - a.stars || b.bestAccuracy - a.bestAccuracy || b.plays - a.plays
  );
  const totalStars = masteryList.reduce((acc, r) => acc + r.stars, 0);
  const maxPossibleStars = masteryList.length * 3;
  const weakNotes = computeWeakNotes(analytics.noteStats, 6);
  const trend = computeSightSpeedTrend(analytics.sightSpeedSamples);

  const masteryRows =
    masteryList.length === 0
      ? `<div class="empty-state">Complete any song in Wait or Flow mode to earn 1–3 Mastery Stars!</div>`
      : masteryList
          .slice(0, 12)
          .map(
            (r) => `
          <div class="mastery-row">
            <div class="mastery-info">
              <div class="song-title">${escapeHtml(r.songTitle)}</div>
              <div class="song-sub">${r.plays} plays • Best ${r.bestAccuracy}% • <span class="diff-chip diff-${r.bestDifficulty}">${r.bestDifficulty.toUpperCase()}</span></div>
            </div>
            <div class="mastery-stars" aria-label="${r.stars} of 3 stars">${renderStars(r.stars)}</div>
          </div>`
          )
          .join('');

  const weakHtml =
    weakNotes.length === 0
      ? `<div class="analytics-muted">No weak notes logged yet — keep playing Wait/Flow or Sight Quiz!</div>`
      : `<div class="weak-notes-row">${weakNotes
          .map(
            (w) =>
              `<span class="weak-note-chip" title="${w.misses} misses / ${w.hits} hits"><b>${w.noteName}</b> ${w.missRate}% miss (${w.misses})</span>`
          )
          .join('')}</div>`;

  const deltaCopy =
    trend.deltaMs === null
      ? ''
      : trend.deltaMs < 0
        ? `<span class="trend-pill good">⚡ ${Math.abs(trend.deltaMs)}ms faster</span>`
        : trend.deltaMs > 0
          ? `<span class="trend-pill warn">+${trend.deltaMs}ms slower</span>`
          : `<span class="trend-pill">Steady pace</span>`;

  const sightHtml =
    trend.sampleCount === 0
      ? `<div class="analytics-muted">Solve cards in the Sight-Reading Flash Quiz to chart response speed.</div>`
      : `
        <div class="sight-trend-row">
          <div class="sight-trend-stats">
            <span>Avg <b>${((trend.avgMs ?? 0) / 1000).toFixed(2)}s</b></span>
            <span>Best <b>${((trend.bestMs ?? 0) / 1000).toFixed(2)}s</b></span>
            ${deltaCopy}
          </div>
          ${renderSpeedSparkline(trend)}
        </div>`;

  return `
    <div class="analytics-panel">
      <div class="analytics-head-row">
        <div class="profile-section-title">Song Mastery (${totalStars}${maxPossibleStars > 0 ? ` / ${maxPossibleStars}` : ''} ★)</div>
        <span class="analytics-sub">${masteryList.length} songs</span>
      </div>
      <div class="mastery-list">${masteryRows}</div>

      <div class="analytics-split">
        <div class="analytics-card">
          <div class="profile-section-title">Weak Notes to Drill</div>
          ${weakHtml}
        </div>
        <div class="analytics-card">
          <div class="profile-section-title">Sight-Reading Speed Trend</div>
          ${sightHtml}
        </div>
      </div>

      <div class="backup-bar">
        <div>
          <strong>Local Progress Backup</strong>
          <div class="profile-sub">Export or restore streaks, mastery stars &amp; analytics as JSON</div>
        </div>
        <div class="backup-actions">
          <button class="pill-btn sm elastic" data-act="export-backup">Export JSON</button>
          <button class="pill-btn sm accent elastic" data-act="import-backup">Restore JSON</button>
          <input type="file" accept=".json,application/json" class="hidden" id="backupFileInput" />
        </div>
      </div>
    </div>
  `;
}
