// made by alienGraphs | Profile modal renderer for daily practice goals, 28-day streak calendar, and badges
import {
  BADGE_CATALOG,
  GOAL_PRESETS,
  type PracticeProgressData,
  type StreakSummary,
} from '../progress/practiceProgress';

// ===== PROGRESS SECTION RENDERER =====
export function renderProfileProgressSection(progress: PracticeProgressData | null, summary: StreakSummary | null): string {
  if (!progress || !summary) return '';
  const pct = Math.min(100, Math.round((summary.todayMinutes / Math.max(1, progress.dailyGoalMinutes)) * 100));
  const unlockedSet = new Set(progress.unlockedBadges);

  const goalButtons = GOAL_PRESETS.map(
    (m) => `<button class="goal-chip elastic ${progress.dailyGoalMinutes === m ? 'active' : ''}" data-goal="${m}">${m}m</button>`
  ).join('');

  const calCells = summary.calendar
    .map((day) => {
      const cls = day.metGoal ? 'met' : day.minutes > 0 ? 'partial' : 'empty';
      const todayCls = day.isToday ? ' today' : '';
      const title = `${day.dateKey}: ${day.minutes} min${day.metGoal ? ' (Goal met!)' : ''}`;
      return `<div class="streak-cell ${cls}${todayCls}" title="${title}"><span>${day.dayNumber}</span></div>`;
    })
    .join('');

  const badgesHtml = BADGE_CATALOG.map((b) => {
    const unlocked = unlockedSet.has(b.id);
    return `
      <div class="badge-tile ${unlocked ? 'unlocked' : 'locked'}" title="${b.description}">
        <span class="badge-icon">${b.icon}</span>
        <span class="badge-name">${b.title}</span>
      </div>`;
  }).join('');

  return `
    <div class="progress-panel">
      <div class="progress-goal-head">
        <div>
          <div class="profile-section-title">Daily Goal &amp; Streak</div>
          <div class="progress-goal-copy">
            <strong>${summary.todayMinutes} / ${progress.dailyGoalMinutes} min</strong> today
            • <strong>🔥 ${summary.currentStreak}d</strong> streak (best ${progress.longestDailyStreak}d)
          </div>
        </div>
        <div class="goal-presets" role="group" aria-label="Daily Practice Goal">${goalButtons}</div>
      </div>

      <div class="goal-meter" aria-label="Daily goal progress ${pct}%">
        <div class="goal-meter-fill ${summary.goalMetToday ? 'complete' : ''}" style="width:${pct}%"></div>
      </div>

      <div class="streak-calendar-wrap">
        <div class="streak-cal-label">Last 28 Days • ${progress.totalPracticeMinutes} total min • ${progress.earTrainerSolved} ear drills</div>
        <div class="streak-calendar-grid">${calCells}</div>
      </div>

      <div class="profile-section-title">Achievement Badges (${progress.unlockedBadges.length}/${BADGE_CATALOG.length})</div>
      <div class="badges-grid">${badgesHtml}</div>
    </div>
  `;
}
