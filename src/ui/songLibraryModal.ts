// made by alienGraphs | Searchable public-domain song library and custom recordings drawer
import { ICONS } from '../assets/mascot';
import type { SongCatalog } from '../data/songCatalog';
import type { SongCategory, SongTrack } from '../types/piano';

// ===== SONG LIBRARY MODAL =====
export class SongLibraryModal {
  private overlay: HTMLElement;
  private catalog: SongCatalog;
  private currentSongId = '';
  private query = '';
  private category: SongCategory | 'All' = 'All';

  private onSelect: (song: SongTrack) => void;
  private onEditCustom: (song: SongTrack) => void;
  private onDeleteCustom: (id: string) => void;

  constructor(
    root: HTMLElement,
    catalog: SongCatalog,
    handlers: {
      onSelect: (song: SongTrack) => void;
      onEditCustom: (song: SongTrack) => void;
      onDeleteCustom: (id: string) => void;
    }
  ) {
    this.catalog = catalog;
    this.onSelect = handlers.onSelect;
    this.onEditCustom = handlers.onEditCustom;
    this.onDeleteCustom = handlers.onDeleteCustom;

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-backdrop hidden';
    root.appendChild(this.overlay);
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
  }

  public open(currentSongId: string): void {
    this.currentSongId = currentSongId;
    this.overlay.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.overlay.classList.add('hidden');
  }

  private render(): void {
    const categories: Array<SongCategory | 'All'> = ['All', 'Classical', 'Folk', 'Drills', 'My Recordings'];
    const songs = this.catalog.search(this.query, this.category);

    this.overlay.innerHTML = `
      <div class="modal-card library-modal">
        <div class="modal-header">
          <h2>Score Library</h2>
          <button class="icon-btn elastic" data-action="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="library-filters">
          <input
            type="search"
            class="search-input"
            placeholder="Search songs, composers, keys..."
            value="${this.escapeHtml(this.query)}"
          />
          <div class="chip-row">
            ${categories
              .map(
                (cat) =>
                  `<button class="chip-btn elastic ${this.category === cat ? 'active' : ''}" data-cat="${cat}">${cat}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="song-list">
          ${
            songs.length === 0
              ? `<div class="empty-state">No scores match "${this.escapeHtml(this.query)}". Try Free Mode to record your own!</div>`
              : songs
                  .map(
                    (s) => `
              <div class="song-row ${s.id === this.currentSongId ? 'selected' : ''}" data-song-id="${s.id}">
                <div class="song-meta">
                  <div class="song-title">${this.escapeHtml(s.title)}</div>
                  <div class="song-sub">${this.escapeHtml(s.composer)} • ${s.keySignature} • ${s.bpm} BPM • ${s.notes.length} notes</div>
                </div>
                <div class="song-actions">
                  ${
                    s.isCustom
                      ? `<button class="icon-btn sm elastic" data-edit="${s.id}" title="Edit Score">${ICONS.edit}</button>
                         <button class="icon-btn sm danger elastic" data-del="${s.id}" title="Delete">${ICONS.trash}</button>`
                      : ''
                  }
                  <button class="pill-btn primary elastic" data-play="${s.id}">Play</button>
                </div>
              </div>`
                  )
                  .join('')
          }
        </div>
      </div>
    `;

    this.overlay.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close());
    const searchInput = this.overlay.querySelector('.search-input') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      this.query = searchInput.value;
      this.render();
      const restored = this.overlay.querySelector('.search-input') as HTMLInputElement | null;
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    this.overlay.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.category = (btn as HTMLElement).dataset.cat as SongCategory | 'All';
        this.render();
      });
    });

    this.overlay.querySelectorAll('[data-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.play!;
        const song = this.catalog.getById(id);
        if (song) {
          this.onSelect(song);
          this.close();
        }
      });
    });

    this.overlay.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.edit!;
        const song = this.catalog.getById(id);
        if (song) {
          this.onEditCustom(song);
          this.close();
        }
      });
    });

    this.overlay.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.del!;
        this.onDeleteCustom(id);
        this.render();
      });
    });
  }

  private escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
