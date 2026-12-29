// made by alienGraphs | Top scrubbable song timeline bar with section markers and note minimap
import type { SongNote, SongSection } from '../types/piano';

// ===== TIMELINE COMPONENT =====
export class TimelineBar {
  private container: HTMLElement;
  private fillEl: HTMLElement;
  private handleEl: HTMLElement;
  private sectionsEl: HTMLElement;
  private loopEl: HTMLElement;
  private timeEl: HTMLElement;
  private duration = 10;
  private dragging = false;
  private onSeek: (targetSec: number) => void;

  constructor(container: HTMLElement, onSeek: (targetSec: number) => void) {
    this.container = container;
    this.onSeek = onSeek;
    this.container.innerHTML = `
      <div class="timeline-track" role="slider" aria-label="Song Timeline">
        <div class="timeline-fill"></div>
        <div class="timeline-loop-band hidden"></div>
        <div class="timeline-sections"></div>
        <div class="timeline-handle"></div>
      </div>
      <span class="timeline-clock">0:00 / 0:00</span>
    `;
    this.fillEl = container.querySelector('.timeline-fill') as HTMLElement;
    this.loopEl = container.querySelector('.timeline-loop-band') as HTMLElement;
    this.handleEl = container.querySelector('.timeline-handle') as HTMLElement;
    this.sectionsEl = container.querySelector('.timeline-sections') as HTMLElement;
    this.timeEl = container.querySelector('.timeline-clock') as HTMLElement;
    this.bindEvents();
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

    track.addEventListener('pointerdown', (e) => {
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
