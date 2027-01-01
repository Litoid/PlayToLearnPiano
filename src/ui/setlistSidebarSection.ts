// made by alienGraphs | Song Library sidebar renderer for custom 3-5 song Practice Setlist queue
import { SETLIST_MAX_SONGS, SETLIST_MIN_SONGS } from '../progress/practiceSetlist';
import type { SongTrack } from '../types/piano';

// ===== HELPERS =====
function esc(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
}

// ===== PRACTICE SETLIST SIDEBAR CARD =====
export function renderSetlistSidebarCard(
  setlistIds: string[],
  resolveSong: (id: string) => SongTrack | undefined
): string {
  const songs = setlistIds
    .map((id) => resolveSong(id))
    .filter((s): s is SongTrack => Boolean(s));
  const count = songs.length;
  const isIdeal = count >= SETLIST_MIN_SONGS && count <= SETLIST_MAX_SONGS;
  const statusBadge = isIdeal
    ? `<span class="setlist-status ready">${count}/${SETLIST_MAX_SONGS} Ready</span>`
    : `<span class="setlist-status">${count}/${SETLIST_MAX_SONGS} (${SETLIST_MIN_SONGS}–${SETLIST_MAX_SONGS})</span>`;

  const listHtml =
    count === 0
      ? `<div class="setlist-empty">Tap <b>+</b> on 3–5 songs to build a back-to-back Practice Setlist.</div>`
      : `<div class="setlist-queue-list">
          ${songs
            .map(
              (s, idx) => `
            <div class="setlist-queue-item">
              <span class="setlist-num">${idx + 1}</span>
              <span class="setlist-item-title" title="${esc(s.title)}">${esc(s.title)}</span>
              <div class="setlist-item-btns">
                ${
                  idx > 0
                    ? `<button class="setlist-mini-btn elastic" data-setlist-up="${s.id}" title="Move Up" aria-label="Move ${esc(s.title)} up">↑</button>`
                    : ''
                }
                ${
                  idx < count - 1
                    ? `<button class="setlist-mini-btn elastic" data-setlist-down="${s.id}" title="Move Down" aria-label="Move ${esc(s.title)} down">↓</button>`
                    : ''
                }
                <button class="setlist-mini-btn danger elastic" data-setlist-rm="${s.id}" title="Remove" aria-label="Remove ${esc(s.title)}">×</button>
              </div>
            </div>`
            )
            .join('')}
        </div>`;

  return `
    <div class="setlist-sidebar-card" aria-label="Practice Setlist">
      <div class="setlist-card-head">
        <strong>Practice Setlist</strong>
        ${statusBadge}
      </div>
      ${listHtml}
      <div class="setlist-card-actions">
        ${
          count > 0
            ? `<button class="pill-btn primary sm elastic" data-action="start-setlist">▶ Start (${count})</button>`
            : ''
        }
        ${
          count < SETLIST_MIN_SONGS
            ? `<button class="pill-btn sm accent elastic" data-action="autofill-setlist" title="Auto-fill 3 songs from favorites & catalog">⚡ Fill ${SETLIST_MIN_SONGS}</button>`
            : ''
        }
        ${
          count > 0
            ? `<button class="pill-btn sm elastic" data-action="clear-setlist" title="Clear Setlist">Clear</button>`
            : ''
        }
      </div>
    </div>
  `;
}
