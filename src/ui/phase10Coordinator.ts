// made by alienGraphs | Phase 10 coordinator for Setlist/Recordings Quick-Import, Stage Tempo-Ramp Mini-Pill, and Per-Song Practice Notes & Bookmarks
import '../styles/phase10.css';
import type { AppCloudController } from '../cloud/appCloudController';
import type { TempoRampSnapshot } from '../coach/tempoRampTrainer';
import type { SongCatalog } from '../data/songCatalog';
import { computeBookmarkLoopRange } from '../progress/bookmarkLoop';
import { parseAndValidateSetlistRecordingsBundle } from '../progress/setlistImport';
import {
  formatBookmarkTime,
  MAX_BOOKMARKS_PER_SONG,
  MAX_NOTE_CHARS,
  SongNotesStore,
} from '../progress/songNotesStore';
import type { SongTrack } from '../types/piano';
import type { AppOverlays } from './appOverlays';
import type { Phase8Coordinator } from './phase8Coordinator';
import type { Phase9Coordinator } from './phase9Coordinator';
import type { TimelineBar } from './timelineBar';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase10Deps {
  stageShell: HTMLElement;
  catalog: SongCatalog;
  cloud: AppCloudController;
  hud: TopHud;
  timeline: TimelineBar;
  overlays: AppOverlays;
  phase8: Phase8Coordinator;
  phase9: Phase9Coordinator;
  getCurrentSong: () => SongTrack;
  getPlayhead: () => number;
  getDuration: () => number;
  onSeek: (targetSec: number) => void;
  onLoopBookmark: (label: string, startSec: number, endSec: number) => void;
}

// ===== PURE FORMATTERS =====
export function formatRampMiniPillLabel(snap: TempoRampSnapshot): string {
  const pct = Math.round(snap.currentSpeed * 100);
  const stepNum = Math.min(snap.steps.length, snap.stepIndex + 1);
  return `Ramp ${pct}% (${stepNum}/${snap.steps.length})`;
}

// ===== PHASE 10 COORDINATOR =====
export class Phase10Coordinator {
  public readonly songNotes = new SongNotesStore();
  private deps: Phase10Deps;
  private rampPillEl: HTMLElement;
  private notesPopoverEl: HTMLElement;
  private notesOpen = false;
  private saveTimer: number | null = null;

  constructor(deps: Phase10Deps) {
    this.deps = deps;

    this.rampPillEl = document.createElement('div');
    this.rampPillEl.className = 'tempo-ramp-mini-pill hidden';
    this.rampPillEl.id = 'tempoRampMiniPill';
    this.rampPillEl.setAttribute('role', 'status');
    this.rampPillEl.setAttribute('aria-live', 'polite');
    deps.stageShell.appendChild(this.rampPillEl);

    this.notesPopoverEl = document.createElement('section');
    this.notesPopoverEl.className = 'song-notes-popover hidden';
    this.notesPopoverEl.id = 'songNotesPopover';
    this.notesPopoverEl.setAttribute('aria-label', 'Per-Song Practice Notes and Bookmarks');
    deps.stageShell.appendChild(this.notesPopoverEl);

    deps.overlays.profileModal.bindSetlistImportHandler((raw) => this.handleImportSetlistRecordings(raw));
    deps.phase9.subscribeRamp((snap) => this.renderRampMiniPill(snap));
    deps.timeline.bindNotesButton(() => this.toggleNotesPopover());

    deps.phase8.bindSongNotesBackup(
      () => this.songNotes.getData(),
      (restored) => {
        this.songNotes.replaceFromBackup(restored);
        this.syncTimelineForCurrentSong();
      }
    );

    this.songNotes.subscribe(() => {
      this.syncTimelineForCurrentSong();
      if (this.notesOpen) this.renderNotesPopover();
    });
  }

  // ===== LIFECYCLE =====
  public onSongLoaded(_song: SongTrack): void {
    this.syncTimelineForCurrentSong();
    if (this.notesOpen) this.renderNotesPopover();
  }

  // ===== 1. SETLIST & RECORDINGS JSON QUICK-IMPORT =====
  public handleImportSetlistRecordings(rawJson: string): void {
    const parsed = parseAndValidateSetlistRecordingsBundle(rawJson);
    if (!parsed.ok) {
      this.deps.hud.showToast(`Import failed: ${parsed.error}`, 3400);
      return;
    }

    const { favorites, setlist, customRecordings } = parsed.bundle;
    const signedIn = this.deps.cloud.sync.isSignedIn();
    let addedRecs = 0;
    let updatedRecs = 0;

    for (const track of customRecordings) {
      if (this.deps.catalog.getById(track.id)) updatedRecs++;
      else addedRecs++;
      this.deps.catalog.saveCustomTrack(track);
      if (signedIn) void this.deps.cloud.saveTrackToCloud(track);
    }

    const mergeStats = this.deps.phase8.setlists.mergeFromImport({ favorites, setlist });
    this.deps.phase8.refreshWarmupMasteryCard();

    const parts: string[] = [];
    const totalRecs = addedRecs + updatedRecs;
    if (totalRecs > 0) parts.push(`${totalRecs} recording${totalRecs === 1 ? '' : 's'}`);
    if (mergeStats.addedFavorites > 0) parts.push(`+${mergeStats.addedFavorites} favorite${mergeStats.addedFavorites === 1 ? '' : 's'}`);
    if (setlist.length > 0) parts.push(`${mergeStats.setlistCount} setlist song${mergeStats.setlistCount === 1 ? '' : 's'}`);

    const summary = parts.length > 0 ? parts.join(', ') : 'bundle (already up to date)';
    const cloudTag = signedIn && totalRecs > 0 ? ' • Synced to cloud' : '';
    this.deps.hud.showToast(`Imported ${summary}${cloudTag}!`, 3200);
  }

  // ===== 2. COMPACT STAGE TEMPO-RAMP MINI-PILL =====
  private renderRampMiniPill(snap: TempoRampSnapshot): void {
    if (!snap.enabled) {
      this.rampPillEl.classList.add('hidden');
      this.rampPillEl.classList.remove('conquered');
      return;
    }

    this.rampPillEl.classList.remove('hidden');
    this.rampPillEl.classList.toggle('conquered', snap.conquered);
    const icon = snap.conquered ? '🏆' : '🚀';
    const label = formatRampMiniPillLabel(snap);

    this.rampPillEl.innerHTML = `
      <span class="ramp-pill-ic" aria-hidden="true">${icon}</span>
      <span class="ramp-pill-txt">${label}</span>
      <button type="button" class="ramp-pill-act elastic" data-ramp-pill="reset" title="Reset Ramp to 60%" aria-label="Reset Tempo Ramp to 60%">↺</button>
      <button type="button" class="ramp-pill-act off elastic" data-ramp-pill="off" title="Turn Tempo Ramp Off" aria-label="Turn Tempo Ramp Off">✕</button>
    `;

    this.rampPillEl.querySelector('[data-ramp-pill="reset"]')?.addEventListener('click', () => {
      this.deps.phase9.resetTempoRamp();
    });
    this.rampPillEl.querySelector('[data-ramp-pill="off"]')?.addEventListener('click', () => {
      this.deps.phase9.disableTempoRamp();
    });
  }

  // ===== 3. PER-SONG PRACTICE NOTES & MEASURE BOOKMARKS =====
  public toggleNotesPopover(): void {
    this.notesOpen = !this.notesOpen;
    this.notesPopoverEl.classList.toggle('hidden', !this.notesOpen);
    if (this.notesOpen) this.renderNotesPopover();
    this.syncTimelineForCurrentSong();
  }

  public closeNotesPopover(): void {
    if (!this.notesOpen) return;
    this.notesOpen = false;
    this.notesPopoverEl.classList.add('hidden');
    this.syncTimelineForCurrentSong();
  }

  private syncTimelineForCurrentSong(): void {
    const song = this.deps.getCurrentSong();
    const entry = this.songNotes.getForSong(song.id);
    this.deps.timeline.setBookmarks(entry.bookmarks);
    this.deps.timeline.setNotesIndicator(entry.note.length > 0, entry.bookmarks.length, this.notesOpen);
  }

  private renderNotesPopover(): void {
    const song = this.deps.getCurrentSong();
    const entry = this.songNotes.getForSong(song.id);
    const curSec = this.deps.getPlayhead();
    const curClock = formatBookmarkTime(curSec);

    const signedIn = this.deps.cloud.sync.isSignedIn();
    const songDur = this.deps.getDuration();

    const bookmarksHtml =
      entry.bookmarks.length === 0
        ? `<div class="sn-empty">No bookmarks yet — tap <b>+ Bookmark</b> at any tricky bar to jump or loop later.</div>`
        : entry.bookmarks
            .map((bm) => {
              const range = computeBookmarkLoopRange(entry.bookmarks, bm.id, songDur);
              const loopHint = range
                ? `Loop ${formatBookmarkTime(range.startTime)}–${formatBookmarkTime(range.endTime)}`
                : 'Loop bookmark';
              return `
            <div class="sn-bm-row">
              <button type="button" class="sn-bm-jump elastic" data-bm-jump="${bm.timeSec}" data-bm-label="${this.esc(bm.label)}">
                <span class="sn-bm-time">🔖 ${formatBookmarkTime(bm.timeSec)}</span>
                <span class="sn-bm-label">${this.esc(bm.label)}</span>
              </button>
              <button type="button" class="sn-bm-loop elastic" data-bm-loop="${this.esc(bm.id)}" title="${loopHint}" aria-label="Loop ${this.esc(bm.label)}">🔁 Loop</button>
              <button type="button" class="sn-bm-del elastic" data-bm-del="${this.esc(bm.id)}" title="Remove bookmark" aria-label="Remove bookmark">✕</button>
            </div>`;
            })
            .join('');

    const savedHint = signedIn
      ? entry.note
        ? 'Synced to cloud ☁️'
        : 'Auto-saves & syncs to cloud ☁️'
      : entry.note
        ? 'Saved locally'
        : 'Auto-saves & included in JSON backup';

    this.notesPopoverEl.innerHTML = `
      <div class="sn-head">
        <div class="sn-title-wrap">
          <span class="sn-kicker">Practice Notes &amp; Bookmarks</span>
          <strong class="sn-song-name">${this.esc(song.title)}</strong>
        </div>
        <button type="button" class="icon-btn sm elastic" data-sn-act="close" aria-label="Close">✕</button>
      </div>

      <label class="sn-field-label" for="songPracticeNoteInput">Quick Practice Tip</label>
      <textarea
        id="songPracticeNoteInput"
        class="sn-textarea"
        rows="2"
        maxlength="${MAX_NOTE_CHARS}"
        placeholder="e.g. Watch LH thumb crossing in bar 8, keep wrist relaxed..."
      >${this.esc(entry.note)}</textarea>
      <div class="sn-note-meta">
        <span class="sn-saved-hint" id="snSavedHint">${savedHint}</span>
        <span class="sn-char-count">${entry.note.length}/${MAX_NOTE_CHARS}</span>
      </div>

      <div class="sn-bm-head">
        <span class="sn-field-label">Measure / Spot Bookmarks (${entry.bookmarks.length}/${MAX_BOOKMARKS_PER_SONG})</span>
      </div>
      <div class="sn-bm-add-row">
        <input
          type="text"
          id="snBookmarkLabelInput"
          class="sn-bm-input"
          maxlength="48"
          placeholder="Label (optional, e.g. Tricky bar 12)"
        />
        <button type="button" class="pill-btn sm primary elastic" data-sn-act="add-bm">+ ${curClock}</button>
      </div>
      <div class="sn-bm-list">${bookmarksHtml}</div>
    `;

    this.bindNotesPopoverEvents(song.id);
  }

  private bindNotesPopoverEvents(songId: string): void {
    this.notesPopoverEl.querySelector('[data-sn-act="close"]')?.addEventListener('click', () => this.closeNotesPopover());

    const textarea = this.notesPopoverEl.querySelector('#songPracticeNoteInput') as HTMLTextAreaElement | null;
    const hintEl = this.notesPopoverEl.querySelector('#snSavedHint') as HTMLElement | null;
    const countEl = this.notesPopoverEl.querySelector('.sn-char-count') as HTMLElement | null;

    textarea?.addEventListener('input', () => {
      if (countEl) countEl.textContent = `${textarea.value.length}/${MAX_NOTE_CHARS}`;
      if (hintEl) hintEl.textContent = 'Saving...';
      if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
      this.saveTimer = window.setTimeout(() => {
        this.songNotes.setNote(songId, textarea.value);
        if (hintEl) hintEl.textContent = this.deps.cloud.sync.isSignedIn() ? 'Synced to cloud ☁️' : 'Saved ✓';
      }, 260);
    });

    const labelInput = this.notesPopoverEl.querySelector('#snBookmarkLabelInput') as HTMLInputElement | null;
    const addBookmark = (): void => {
      const sec = this.deps.getPlayhead();
      const res = this.songNotes.addBookmark(songId, sec, labelInput?.value);
      if (!res.ok) {
        this.deps.hud.showToast(`Max ${MAX_BOOKMARKS_PER_SONG} bookmarks per song reached.`, 2200);
        return;
      }
      this.deps.hud.showToast(`Bookmarked "${res.bookmark.label}" at ${formatBookmarkTime(res.bookmark.timeSec)}`, 1800);
    };

    this.notesPopoverEl.querySelector('[data-sn-act="add-bm"]')?.addEventListener('click', addBookmark);
    labelInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addBookmark();
      }
    });

    this.notesPopoverEl.querySelectorAll<HTMLElement>('[data-bm-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = Number(btn.dataset.bmJump);
        const label = btn.dataset.bmLabel || 'Bookmark';
        if (!Number.isFinite(sec)) return;
        this.deps.onSeek(sec);
        this.deps.hud.showToast(`Jumped to "${label}" (${formatBookmarkTime(sec)})`, 1600);
      });
    });

    this.notesPopoverEl.querySelectorAll<HTMLElement>('[data-bm-loop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.bmLoop;
        if (!id) return;
        const entry = this.songNotes.getForSong(songId);
        const range = computeBookmarkLoopRange(entry.bookmarks, id, this.deps.getDuration());
        if (!range) return;
        this.deps.onLoopBookmark(range.label, range.startTime, range.endTime);
        this.closeNotesPopover();
      });
    });

    this.notesPopoverEl.querySelectorAll<HTMLElement>('[data-bm-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.bmDel;
        if (id) this.songNotes.removeBookmark(songId, id);
      });
    });
  }

  private esc(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
