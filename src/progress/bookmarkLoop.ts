// made by alienGraphs | Pure Bookmark-to-A/B-Loop range computation for 1-tap tricky measure drilling
import type { SongBookmark } from './songNotesStore';

// ===== TYPES & CONSTANTS =====
export interface BookmarkLoopRange {
  bookmarkId: string;
  label: string;
  startTime: number;
  endTime: number;
}

export const DEFAULT_BOOKMARK_LOOP_SPAN_SEC = 8;
const MIN_LOOP_DURATION_SEC = 1.5;

// ===== LOOP RANGE CALCULATOR =====
export function computeBookmarkLoopRange(
  bookmarks: readonly SongBookmark[],
  bookmarkId: string,
  songDurationSec: number,
  defaultSpanSec = DEFAULT_BOOKMARK_LOOP_SPAN_SEC
): BookmarkLoopRange | null {
  if (!bookmarks.length) return null;
  const sorted = [...bookmarks].sort((a, b) => a.timeSec - b.timeSec);
  const idx = sorted.findIndex((b) => b.id === bookmarkId);
  if (idx < 0) return null;

  const target = sorted[idx];
  const safeDuration = Math.max(MIN_LOOP_DURATION_SEC, Number.isFinite(songDurationSec) ? songDurationSec : 10);
  const span = Math.max(MIN_LOOP_DURATION_SEC, Number.isFinite(defaultSpanSec) ? defaultSpanSec : DEFAULT_BOOKMARK_LOOP_SPAN_SEC);

  const nextBm = sorted.slice(idx + 1).find((b) => b.timeSec > target.timeSec + 0.25);
  let startTime = Math.max(0, Math.min(safeDuration - MIN_LOOP_DURATION_SEC, target.timeSec));
  const desiredEnd = nextBm ? nextBm.timeSec : startTime + span;
  let endTime = Math.min(safeDuration, Math.max(startTime + MIN_LOOP_DURATION_SEC, desiredEnd));

  if (endTime - startTime < MIN_LOOP_DURATION_SEC) {
    startTime = Math.max(0, endTime - MIN_LOOP_DURATION_SEC);
  }

  return {
    bookmarkId: target.id,
    label: target.label,
    startTime: Math.round(startTime * 100) / 100,
    endTime: Math.round(endTime * 100) / 100,
  };
}
