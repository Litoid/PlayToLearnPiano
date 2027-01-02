// made by alienGraphs | Searchable song library with 1-3 mastery stars, smart filters, full-row click, and MIDI/XML import
import { ICONS } from '../assets/mascot';
import type { SongCatalog } from '../data/songCatalog';
import { parseMidiFile } from '../importers/midiImporter';
import { parseMusicXml } from '../importers/musicXmlImporter';
import { parseSheetImageFile } from '../importers/sheetImageImporter';
import {
  filterSongsByMastery,
  pickWeakestSong,
  renderStarPips,
  resolveSongMastery,
  type MasteryFilter,
} from '../progress/libraryFilter';
import type { SongMasteryRecord } from '../progress/practiceAnalytics';
import type { PracticeSetlistData } from '../progress/practiceSetlist';
import { renderAccuracyTrendBadge, resolveSongAccuracyTrend } from '../progress/songAccuracyTrend';
import type { SongScoreRecord } from '../types/cloud';
import type { SongCategory, SongTrack } from '../types/piano';
import { renderSetlistSidebarCard } from './setlistSidebarSection';

// ===== MASTERY FILTER OPTIONS =====
const MASTERY_FILTERS: Array<{ id: MasteryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: '★ Favs' },
  { id: 'unplayed', label: 'Unplayed' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'mastered', label: '3★ Mastered' },
];

export interface LibrarySetlistHandlers {
  onToggleFavorite: (songId: string) => void;
  onToggleQueue: (songId: string) => void;
  onMoveQueue: (songId: string, delta: -1 | 1) => void;
  onRemoveQueue: (songId: string) => void;
  onStartSetlist: () => void;
  onAutoFillSetlist: () => void;
  onClearSetlist: () => void;
}

// ===== SONG LIBRARY MODAL =====
export class SongLibraryModal {
  private overlay: HTMLElement;
  private catalog: SongCatalog;
  private currentSongId = '';
  private query = '';
  private category: SongCategory | 'All' = 'All';
  private masteryFilter: MasteryFilter = 'all';
  private scores = new Map<string, SongScoreRecord>();
  private masteryMap: Record<string, SongMasteryRecord> = {};
  private setlistData: PracticeSetlistData = { favorites: [], setlist: [] };
  private setlistHandlers: LibrarySetlistHandlers | null = null;
  private importError: string | null = null;

  private onSelect: (song: SongTrack) => void;
  private onEditCustom: (song: SongTrack) => void;
  private onDeleteCustom: (id: string) => void;
  private onImportTrack: (song: SongTrack) => void;

  constructor(
    root: HTMLElement,
    catalog: SongCatalog,
    handlers: {
      onSelect: (song: SongTrack) => void;
      onEditCustom: (song: SongTrack) => void;
      onDeleteCustom: (id: string) => void;
      onImportTrack: (song: SongTrack) => void;
    }
  ) {
    this.catalog = catalog;
    this.onSelect = handlers.onSelect;
    this.onEditCustom = handlers.onEditCustom;
    this.onDeleteCustom = handlers.onDeleteCustom;
    this.onImportTrack = handlers.onImportTrack;

    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-backdrop hidden';
    root.appendChild(this.overlay);
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
  }

  public bindSetlistHandlers(handlers: LibrarySetlistHandlers): void {
    this.setlistHandlers = handlers;
  }

  public setSetlistData(data: PracticeSetlistData): void {
    this.setlistData = data;
    if (!this.overlay.classList.contains('hidden')) this.render();
  }

  public setScores(scores: Map<string, SongScoreRecord>): void {
    this.scores = scores;
    if (!this.overlay.classList.contains('hidden')) this.render();
  }

  public setMastery(masteryMap: Record<string, SongMasteryRecord>): void {
    this.masteryMap = masteryMap;
    if (!this.overlay.classList.contains('hidden')) this.render();
  }

  public open(currentSongId: string): void {
    this.currentSongId = currentSongId;
    this.importError = null;
    this.overlay.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.overlay.classList.add('hidden');
  }

  private async handleFileSelected(file: File): Promise<void> {
    this.importError = null;
    try {
      const lower = file.name.toLowerCase();
      let track: SongTrack;
      if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
        const buf = await file.arrayBuffer();
        track = parseMidiFile(buf, file.name);
      } else if (lower.endsWith('.xml') || lower.endsWith('.musicxml')) {
        const txt = await file.text();
        track = parseMusicXml(txt, file.name);
      } else if (/\.(png|jpe?g|webp)$/.test(lower) || file.type.startsWith('image/')) {
        track = await parseSheetImageFile(file);
      } else {
        throw new Error('Choose a .mid, .xml, .musicxml, or sheet image (.png/.jpg/.webp).');
      }
      this.onImportTrack(track);
      this.close();
    } catch (err) {
      this.importError = err instanceof Error ? err.message : 'Could not import score file.';
      this.render();
    }
  }

  private selectSongById(id: string): void {
    const song = this.catalog.getById(id);
    if (!song) return;
    this.onSelect(song);
    this.close();
  }

  // ===== RENDER =====
  private render(): void {
    const categories: Array<SongCategory | 'All'> = ['All', 'Video Games', 'Classical', 'Folk', 'Drills', 'My Recordings'];
    const allSongs = this.catalog.getAll();
    const favSet = new Set(this.setlistData.favorites);
    const categoryMatches = this.catalog.search(this.query, this.category);
    const songs = filterSongsByMastery(categoryMatches, this.masteryFilter, this.masteryMap, this.scores, favSet);
    const weakest = pickWeakestSong(allSongs, this.masteryMap, this.scores);
    const setlistHtml = renderSetlistSidebarCard(this.setlistData.setlist, (id) => this.catalog.getById(id));

    this.overlay.innerHTML = `
      <div class="modal-card library-modal">
        <div class="modal-header">
          <h2>Score Library (${songs.length})</h2>
          <button class="icon-btn elastic" data-action="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="library-body">
          <aside class="library-sidebar">
            <input
              type="search"
              class="search-input"
              placeholder="Search 44+ songs..."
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
            <div class="chip-row mastery-chip-row" role="group" aria-label="Mastery Filter">
              ${MASTERY_FILTERS.map(
                (f) =>
                  `<button class="chip-btn mastery-chip elastic ${this.masteryFilter === f.id ? 'active' : ''}" data-mastery="${f.id}">${f.label}</button>`
              ).join('')}
            </div>
            <div class="library-sidebar-actions">
              ${
                weakest
                  ? `<button class="pill-btn weakest-btn elastic" data-action="weakest" title="Practice ${this.escapeHtml(weakest.title)}">
                      <span>⚡ Weakest</span>
                    </button>`
                  : ''
              }
              <label class="pill-btn accent elastic" title="Import MIDI, MusicXML, or Sheet Image (PNG/JPG)">
                ${ICONS.upload}<span>Import</span>
                <input type="file" id="scoreImportInput" accept=".mid,.midi,.xml,.musicxml,.png,.jpg,.jpeg,.webp,image/*" style="display:none" />
              </label>
            </div>
            ${setlistHtml}
            ${this.importError ? `<div class="profile-alert" role="alert">${this.escapeHtml(this.importError)}</div>` : ''}
          </aside>
          <div class="song-list">
            ${
              songs.length === 0
                ? `<div class="empty-state">No scores match this filter. Try switching filter pills, starring favorites, or importing a .mid/.xml file!</div>`
                : songs
                    .map((s) => {
                      const m = resolveSongMastery(s.id, this.masteryMap, this.scores);
                      const trend = m.played ? resolveSongAccuracyTrend(s.id, this.masteryMap, this.scores) : null;
                      const trendBadge = renderAccuracyTrendBadge(trend);
                      const isFav = favSet.has(s.id);
                      const queueIdx = this.setlistData.setlist.indexOf(s.id);
                      const accBadge =
                        m.bestAccuracy !== null
                          ? `<span class="song-best-badge">${m.bestAccuracy}%</span>`
                          : '<span class="song-unplayed-tag">New</span>';
                      return `
                <div class="song-row clickable ${s.id === this.currentSongId ? 'selected' : ''}" data-song-id="${s.id}" role="button" tabindex="0">
                  <div class="song-meta">
                    <div class="song-title-line">
                      <span class="song-title">${this.escapeHtml(s.title)}</span>
                      ${renderStarPips(m.stars)}
                      ${accBadge}
                      ${trendBadge}
                    </div>
                    <div class="song-sub">${this.escapeHtml(s.composer)} • ${s.keySignature} • ${s.bpm} BPM • ${s.notes.length} notes</div>
                  </div>
                  <div class="song-actions">
                    <button class="icon-btn sm fav-btn elastic ${isFav ? 'active' : ''}" data-fav="${s.id}" title="${isFav ? 'Remove Favorite' : 'Star Favorite'}" aria-label="${isFav ? 'Unstar' : 'Star'} ${this.escapeHtml(s.title)}">${isFav ? '★' : '☆'}</button>
                    <button class="icon-btn sm queue-btn elastic ${queueIdx >= 0 ? 'queued' : ''}" data-queue="${s.id}" title="${queueIdx >= 0 ? `In Setlist (#${queueIdx + 1}) — click to remove` : 'Add to Practice Setlist'}" aria-label="Queue ${this.escapeHtml(s.title)}">${queueIdx >= 0 ? `#${queueIdx + 1}` : '+'}</button>
                    ${
                      s.isCustom
                        ? `<button class="icon-btn sm elastic" data-edit="${s.id}" title="Edit Score">${ICONS.edit}</button>
                           <button class="icon-btn sm danger elastic" data-del="${s.id}" title="Delete">${ICONS.trash}</button>`
                        : ''
                    }
                    <button class="pill-btn primary elastic" data-play="${s.id}">Play</button>
                  </div>
                </div>`;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>
    `;

    this.bindEvents(weakest);
  }

  private bindEvents(weakest: SongTrack | null): void {
    this.overlay.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-action="weakest"]')?.addEventListener('click', () => {
      if (weakest) this.selectSongById(weakest.id);
    });
    this.overlay.querySelector('[data-action="start-setlist"]')?.addEventListener('click', () => {
      this.setlistHandlers?.onStartSetlist();
      this.close();
    });
    this.overlay.querySelector('[data-action="autofill-setlist"]')?.addEventListener('click', () => this.setlistHandlers?.onAutoFillSetlist());
    this.overlay.querySelector('[data-action="clear-setlist"]')?.addEventListener('click', () => this.setlistHandlers?.onClearSetlist());

    this.overlay.querySelectorAll<HTMLElement>('[data-setlist-up]').forEach((b) =>
      b.addEventListener('click', () => this.setlistHandlers?.onMoveQueue(b.dataset.setlistUp!, -1))
    );
    this.overlay.querySelectorAll<HTMLElement>('[data-setlist-down]').forEach((b) =>
      b.addEventListener('click', () => this.setlistHandlers?.onMoveQueue(b.dataset.setlistDown!, 1))
    );
    this.overlay.querySelectorAll<HTMLElement>('[data-setlist-rm]').forEach((b) =>
      b.addEventListener('click', () => this.setlistHandlers?.onRemoveQueue(b.dataset.setlistRm!))
    );

    const fileInput = this.overlay.querySelector('#scoreImportInput') as HTMLInputElement | null;
    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (f) void this.handleFileSelected(f);
    });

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

    this.overlay.querySelectorAll('[data-mastery]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.masteryFilter = (btn as HTMLElement).dataset.mastery as MasteryFilter;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLElement>('.song-row[data-song-id]').forEach((row) => {
      const id = row.dataset.songId!;
      row.addEventListener('click', (e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-edit],[data-del],[data-fav],[data-queue]')) return;
        this.selectSongById(id);
      });
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.selectSongById(id);
        }
      });
    });

    this.overlay.querySelectorAll<HTMLElement>('[data-fav]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setlistHandlers?.onToggleFavorite(btn.dataset.fav!);
      });
    });

    this.overlay.querySelectorAll<HTMLElement>('[data-queue]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setlistHandlers?.onToggleQueue(btn.dataset.queue!);
      });
    });

    this.overlay.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = (btn as HTMLElement).dataset.edit!;
        const song = this.catalog.getById(id);
        if (song) {
          this.onEditCustom(song);
          this.close();
        }
      });
    });

    this.overlay.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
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
