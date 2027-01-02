// made by alienGraphs | Per-song Practice Notes and Measure/Timestamp Bookmarks store with localStorage & JSON backup support

// ===== TYPES & CONSTANTS =====
export interface SongBookmark {
  id: string;
  timeSec: number;
  label: string;
}

export interface SongPracticeNotesEntry {
  note: string;
  bookmarks: SongBookmark[];
  updatedAt: string;
}

export type SongPracticeNotesMap = Record<string, SongPracticeNotesEntry>;

const STORAGE_KEY = 'pianator_song_notes_v1';
export const MAX_NOTE_CHARS = 400;
export const MAX_BOOKMARKS_PER_SONG = 16;
export const MAX_SONGS_WITH_NOTES = 200;

// ===== HELPERS & SANITIZER =====
export function formatBookmarkTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

export function sanitizeSongNotesMap(raw: unknown): SongPracticeNotesMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: SongPracticeNotesMap = {};
  let count = 0;

  for (const [songId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_SONGS_WITH_NOTES) break;
    const cleanSongId = songId.trim().slice(0, 120);
    if (!cleanSongId || !val || typeof val !== 'object' || Array.isArray(val)) continue;

    const entry = val as Partial<SongPracticeNotesEntry>;
    const note = typeof entry.note === 'string' ? entry.note.trim().slice(0, MAX_NOTE_CHARS) : '';
    const bookmarks: SongBookmark[] = [];
    const seenIds = new Set<string>();

    if (Array.isArray(entry.bookmarks)) {
      for (let i = 0; i < entry.bookmarks.length && bookmarks.length < MAX_BOOKMARKS_PER_SONG; i++) {
        const bm = entry.bookmarks[i] as Partial<SongBookmark> | null;
        if (!bm || typeof bm !== 'object') continue;
        const timeSec = Number(bm.timeSec);
        if (!Number.isFinite(timeSec) || timeSec < 0) continue;
        const roundedSec = Math.round(timeSec * 100) / 100;
        const id =
          typeof bm.id === 'string' && bm.id.trim() ? bm.id.trim().slice(0, 64) : `bm-${cleanSongId}-${i}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        const label =
          typeof bm.label === 'string' && bm.label.trim()
            ? bm.label.trim().slice(0, 48)
            : `Spot ${formatBookmarkTime(roundedSec)}`;
        bookmarks.push({ id, timeSec: roundedSec, label });
      }
    }

    bookmarks.sort((a, b) => a.timeSec - b.timeSec);
    if (!note && bookmarks.length === 0) continue;

    out[cleanSongId] = {
      note,
      bookmarks,
      updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
    };
    count++;
  }

  return out;
}

// ===== SONG PRACTICE NOTES & BOOKMARKS STORE =====
export class SongNotesStore {
  private data: SongPracticeNotesMap;
  private listeners = new Set<(data: SongPracticeNotesMap) => void>();

  constructor() {
    this.data = this.loadLocal();
  }

  public getData(): SongPracticeNotesMap {
    return sanitizeSongNotesMap(this.data);
  }

  public getForSong(songId: string): SongPracticeNotesEntry {
    const existing = this.data[songId];
    if (!existing) {
      return { note: '', bookmarks: [], updatedAt: '' };
    }
    return {
      note: existing.note,
      bookmarks: existing.bookmarks.map((b) => ({ ...b })),
      updatedAt: existing.updatedAt,
    };
  }

  public subscribe(fn: (data: SongPracticeNotesMap) => void): () => void {
    this.listeners.add(fn);
    fn(this.getData());
    return () => this.listeners.delete(fn);
  }

  public setNote(songId: string, rawNote: string): SongPracticeNotesEntry {
    const cleanId = songId.trim().slice(0, 120);
    const note = rawNote.trim().slice(0, MAX_NOTE_CHARS);
    const prev = this.data[cleanId];
    const bookmarks = prev ? [...prev.bookmarks] : [];

    if (!note && bookmarks.length === 0) {
      delete this.data[cleanId];
    } else {
      this.data[cleanId] = { note, bookmarks, updatedAt: new Date().toISOString() };
    }
    this.saveLocal();
    this.emit();
    return this.getForSong(cleanId);
  }

  public addBookmark(songId: string, timeSec: number, rawLabel?: string): { ok: true; bookmark: SongBookmark } | { ok: false; reason: 'full' } {
    const cleanId = songId.trim().slice(0, 120);
    const prev = this.data[cleanId] ?? { note: '', bookmarks: [], updatedAt: '' };
    if (prev.bookmarks.length >= MAX_BOOKMARKS_PER_SONG) {
      return { ok: false, reason: 'full' };
    }

    const clampedSec = Math.max(0, Math.round((Number.isFinite(timeSec) ? timeSec : 0) * 100) / 100);
    const label =
      rawLabel && rawLabel.trim() ? rawLabel.trim().slice(0, 48) : `Spot ${formatBookmarkTime(clampedSec)}`;
    const bookmark: SongBookmark = {
      id: `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timeSec: clampedSec,
      label,
    };

    const nextBookmarks = [...prev.bookmarks, bookmark].sort((a, b) => a.timeSec - b.timeSec);
    this.data[cleanId] = {
      note: prev.note,
      bookmarks: nextBookmarks,
      updatedAt: new Date().toISOString(),
    };
    this.saveLocal();
    this.emit();
    return { ok: true, bookmark };
  }

  public removeBookmark(songId: string, bookmarkId: string): void {
    const prev = this.data[songId];
    if (!prev) return;
    const nextBookmarks = prev.bookmarks.filter((b) => b.id !== bookmarkId);
    if (nextBookmarks.length === prev.bookmarks.length) return;
    if (!prev.note && nextBookmarks.length === 0) {
      delete this.data[songId];
    } else {
      this.data[songId] = { note: prev.note, bookmarks: nextBookmarks, updatedAt: new Date().toISOString() };
    }
    this.saveLocal();
    this.emit();
  }

  public replaceFromBackup(raw: SongPracticeNotesMap): void {
    this.data = sanitizeSongNotesMap(raw);
    this.saveLocal();
    this.emit();
  }

  private emit(): void {
    const snap = this.getData();
    for (const fn of this.listeners) fn(snap);
  }

  private loadLocal(): SongPracticeNotesMap {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return {};
      return sanitizeSongNotesMap(JSON.parse(raw));
    } catch {
      return {};
    }
  }

  private saveLocal(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch {
      // Ignore storage quota errors
    }
  }
}
