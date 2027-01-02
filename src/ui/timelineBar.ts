// made by alienGraphs | Top scrubbable song timeline bar with section markers, measure bookmarks, and notes button
import type { SongBookmark } from '../progress/songNotesStore';
import type { SongNote, SongSection } from '../types/piano';

// ===== TIMELINE COMPONENT =====
export class TimelineBar {
  private container: HTMLElement;
  private fillEl: HTMLElement;
  private handleEl: HTMLElement;
  private sectionsEl: HTMLElement;
  private bookmarksEl: HTMLElement;
  private loopEl: HTMLElement;
  private timeEl: HTMLElement;
  private notesBtn: HTMLButtonElement;
  private duration = 10;
  private dragging = false;
  private onSeek: (targetSec: number) => void;
  private onToggleNotes: (() => void) | null = null;

  constructor(container: HTMLElement, onSeek: (targetSec: number) => void) {
    this.container = container;
    this.onSeek = onSeek;
    this.container.innerHTML = `
      <div class="timeline-track" role="slider" aria-label="Song Timeline">
        <div class="timeline-fill"></div>
        <div class="timeline-loop-band hidden"></div>
        <div class="timeline-sections"></div>
        <div class="timeline-bookmarks"></div>
        <div class="timeline-handle"></div>
      </div>
      <span class="timeline-clock">0:00 / 0:00</span>
      <button class="timeline-notes-btn elastic" type="button" data-act="toggle-song-notes" title="Practice Notes & Bookmarks" aria-label="Practice Notes and Bookmarks">
        <span class="tn-ic" aria-hidden="true">📝</span>
        <span class="tn-badge hidden"></span>
      </button>
    `;
    this.fillEl = container.querySelector('.timeline-fill') as HTMLElement;
    this.loopEl = container.querySelector('.timeline-loop-band') as HTMLElement;
    this.handleEl = container.querySelector('.timeline-handle') as HTMLElement;
    this.sectionsEl = container.querySelector('.timeline-sections') as HTMLElement;
    this.bookmarksEl = container.querySelector('.timeline-bookmarks') as HTMLElement;
    this.timeEl = container.querySelector('.timeline-clock') as HTMLElement;
    this.notesBtn = container.querySelector('[data-act="toggle-song-notes"]') as HTMLButtonElement;
    this.bindEvents();
  }

  public bindNotesButton(onToggle: () => void): void {
    this.onToggleNotes = onToggle;
  }

  public setNotesIndicator(hasNote: boolean, bookmarkCount: number, isOpen = false): void {
    const total = bookmarkCount + (hasNote ? 1 : 0);
    this.notesBtn.classList.toggle('has-items', total > 0);
    this.notesBtn.classList.toggle('active', isOpen);
    const badge = this.notesBtn.querySelector('.tn-badge') as HTMLElement | null;
    if (!badge) return;
    if (bookmarkCount > 0) {
      badge.textContent = String(bookmarkCount);
      badge.classList.remove('hidden');
    } else if (hasNote) {
      badge.textContent = '•';
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  public setBookmarks(bookmarks: SongBookmark[]): void {
    this.bookmarksEl.innerHTML = bookmarks
      .map((bm) => {
        const pct = Math.max(0.5, Math.min(99.5, (bm.timeSec / this.duration) * 100));
        const safeLabel = bm.label.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
        const title = `Jump to ${safeLabel} (${this.formatTime(bm.timeSec)})`;
        return `<button type="button" class="timeline-bookmark-pin" data-bm-sec="${bm.timeSec}" style="left:${pct.toFixed(2)}%" title="${title}" aria-label="${title}"></button>`;
      })
      .join('');
  }

  public configure(duration: number, sections: SongSection[], _notes: SongNote[]): void {
    this.duration = Math.max(1, duration);
    this.setLoopRange(null);
    this.sectionsEl.innerHTML = sections
      .map((sec) => {
        const pct = Math.max(0, Math.min(98, (sec.startTime / this.duration) * 100));
        return `<span class="timeline-marker" style="left:${pct.toFixed(1)}%"><i>${sec.label}</i></span>`;
      })
      .join('');
    this.update(0);
  }

  public setLoopRange(range: { startTime: number; endTime: number } | null): void {
    if (!range) {
      this.loopEl.classList.add('hidden');
      return;
    }
    const leftPct = Math.max(0, Math.min(100, (range.startTime / this.duration) * 100));
    const rightPct = Math.max(leftPct + 1, Math.min(100, (range.endTime / this.duration) * 100));
    this.loopEl.style.left = `${leftPct.toFixed(2)}%`;
    this.loopEl.style.width = `${(rightPct - leftPct).toFixed(2)}%`;
    this.loopEl.classList.remove('hidden');
  }

  public update(playheadSec: number): void {
    const clamped = Math.max(0, Math.min(this.duration, playheadSec));
    const pct = (clamped / this.duration) * 100;
    this.fillEl.style.width = `${pct.toFixed(2)}%`;
    this.handleEl.style.left = `${pct.toFixed(2)}%`;
    this.timeEl.textContent = `${this.formatTime(clamped)} / ${this.formatTime(this.duration)}`;
  }

  private formatTime(sec: number): string {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  private bindEvents(): void {
    const track = this.container.querySelector('.timeline-track') as HTMLElement;
    const seekFromPointer = (clientX: number): void => {
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      this.onSeek(ratio * this.duration);
    };

    this.bookmarksEl.addEventListener('pointerdown', (e) => {
      const pin = (e.target as HTMLElement).closest<HTMLElement>('.timeline-bookmark-pin');
      if (!pin) return;
      e.stopPropagation();
      const sec = Number(pin.dataset.bmSec);
      if (Number.isFinite(sec)) this.onSeek(sec);
    });

    this.notesBtn.addEventListener('click', () => this.onToggleNotes?.());

    track.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.timeline-bookmark-pin')) return;
      this.dragging = true;
      track.setPointerCapture(e.pointerId);
      seekFromPointer(e.clientX);
    });
    track.addEventListener('pointermove', (e) => {
      if (this.dragging) seekFromPointer(e.clientX);
    });
    track.addEventListener('pointerup', () => {
      this.dragging = false;
    });
    track.addEventListener('pointercancel', () => {
      this.dragging = false;
    });
  }
}
