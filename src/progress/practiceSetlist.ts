// made by alienGraphs | Song favorites and custom 3-5 song Practice Setlist queue with local persistence and active run tracker
import type { SongTrack } from '../types/piano';

// ===== TYPES & CONSTANTS =====
export const SETLIST_MIN_SONGS = 3;
export const SETLIST_MAX_SONGS = 5;

export interface PracticeSetlistData {
  favorites: string[];
  setlist: string[];
}

export interface SetlistRunState {
  songIds: string[];
  currentIndex: number;
}

export interface SetlistRunStatus {
  currentIndex: number;
  total: number;
  currentSongId: string;
  nextSongId: string | null;
  isLast: boolean;
  songIds: string[];
}

const STORAGE_KEY = 'pianator_setlist_v1';

// ===== PURE SANITIZER =====
export function sanitizeSetlistData(raw: unknown): PracticeSetlistData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { favorites: [], setlist: [] };
  }
  const obj = raw as Partial<PracticeSetlistData>;
  const favSet = new Set<string>();
  if (Array.isArray(obj.favorites)) {
    for (const id of obj.favorites) {
      if (typeof id === 'string' && id.trim().length > 0 && favSet.size < 200) {
        favSet.add(id.trim().slice(0, 120));
      }
    }
  }
  const queueSet = new Set<string>();
  if (Array.isArray(obj.setlist)) {
    for (const id of obj.setlist) {
      if (typeof id === 'string' && id.trim().length > 0 && queueSet.size < SETLIST_MAX_SONGS) {
        queueSet.add(id.trim().slice(0, 120));
      }
    }
  }
  return { favorites: [...favSet], setlist: [...queueSet] };
}

// ===== PRACTICE SETLIST & FAVORITES STORE =====
export class PracticeSetlistStore {
  private data: PracticeSetlistData;
  private activeRun: SetlistRunState | null = null;
  private listeners = new Set<(data: PracticeSetlistData, run: SetlistRunState | null) => void>();

  constructor() {
    this.data = this.loadLocal();
  }

  public getData(): PracticeSetlistData {
    return { favorites: [...this.data.favorites], setlist: [...this.data.setlist] };
  }

  public getFavoriteSet(): Set<string> {
    return new Set(this.data.favorites);
  }

  public isFavorite(songId: string): boolean {
    return this.data.favorites.includes(songId);
  }

  public getSetlistIndex(songId: string): number {
    return this.data.setlist.indexOf(songId);
  }

  public subscribe(fn: (data: PracticeSetlistData, run: SetlistRunState | null) => void): () => void {
    this.listeners.add(fn);
    fn(this.getData(), this.getActiveRun());
    return () => this.listeners.delete(fn);
  }

  // ===== FAVORITES MUTATIONS =====
  public toggleFavorite(songId: string): boolean {
    const idx = this.data.favorites.indexOf(songId);
    let nextState = false;
    if (idx >= 0) {
      this.data.favorites.splice(idx, 1);
      nextState = false;
    } else {
      this.data.favorites.push(songId);
      nextState = true;
    }
    this.saveLocal();
    this.emit();
    return nextState;
  }

  // ===== SETLIST QUEUE MUTATIONS (3-5 SONGS) =====
  public addToSetlist(songId: string): { ok: boolean; reason?: 'duplicate' | 'full' } {
    if (this.data.setlist.includes(songId)) return { ok: false, reason: 'duplicate' };
    if (this.data.setlist.length >= SETLIST_MAX_SONGS) return { ok: false, reason: 'full' };
    this.data.setlist.push(songId);
    this.saveLocal();
    this.emit();
    return { ok: true };
  }

  public removeFromSetlist(songId: string): void {
    const idx = this.data.setlist.indexOf(songId);
    if (idx < 0) return;
    this.data.setlist.splice(idx, 1);
    this.saveLocal();
    this.emit();
  }

  public toggleSetlistSong(songId: string): { queued: boolean; full?: boolean } {
    if (this.data.setlist.includes(songId)) {
      this.removeFromSetlist(songId);
      return { queued: false };
    }
    const res = this.addToSetlist(songId);
    return res.ok ? { queued: true } : { queued: false, full: res.reason === 'full' };
  }

  public moveSetlistSong(songId: string, delta: -1 | 1): void {
    const idx = this.data.setlist.indexOf(songId);
    if (idx < 0) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= this.data.setlist.length) return;
    const copy = [...this.data.setlist];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    this.data.setlist = copy;
    this.saveLocal();
    this.emit();
  }

  public clearSetlist(): void {
    this.data.setlist = [];
    this.activeRun = null;
    this.saveLocal();
    this.emit();
  }

  public autoFillSetlist(availableSongs: SongTrack[], targetCount = SETLIST_MIN_SONGS): string[] {
    const desired = Math.max(SETLIST_MIN_SONGS, Math.min(SETLIST_MAX_SONGS, targetCount));
    const current = new Set(this.data.setlist);
    // Prioritize starred favorites first, then remaining catalog tracks
    const orderedCandidates = [
      ...availableSongs.filter((s) => this.data.favorites.includes(s.id)),
      ...availableSongs.filter((s) => !this.data.favorites.includes(s.id)),
    ];
    for (const song of orderedCandidates) {
      if (this.data.setlist.length >= desired) break;
      if (current.has(song.id)) continue;
      this.data.setlist.push(song.id);
      current.add(song.id);
    }
    this.saveLocal();
    this.emit();
    return [...this.data.setlist];
  }

  public pruneMissingSongs(validIds: Set<string>): void {
    const prevFav = this.data.favorites.length;
    const prevSet = this.data.setlist.length;
    this.data.favorites = this.data.favorites.filter((id) => validIds.has(id));
    this.data.setlist = this.data.setlist.filter((id) => validIds.has(id));
    if (this.data.favorites.length !== prevFav || this.data.setlist.length !== prevSet) {
      this.saveLocal();
      this.emit();
    }
  }

  // ===== ACTIVE SETLIST RUN TRACKING =====
  public getActiveRun(): SetlistRunState | null {
    return this.activeRun ? { songIds: [...this.activeRun.songIds], currentIndex: this.activeRun.currentIndex } : null;
  }

  public startRun(validSongIds?: Set<string>): string | null {
    const queue = validSongIds
      ? this.data.setlist.filter((id) => validSongIds.has(id))
      : [...this.data.setlist];
    if (queue.length === 0) return null;
    this.activeRun = { songIds: queue, currentIndex: 0 };
    this.emit();
    return queue[0];
  }

  public stopRun(): void {
    if (!this.activeRun) return;
    this.activeRun = null;
    this.emit();
  }

  public getRunStatus(currentSongId: string): SetlistRunStatus | null {
    if (!this.activeRun) return null;
    const { songIds, currentIndex } = this.activeRun;
    if (songIds[currentIndex] !== currentSongId) return null;
    const nextSongId = currentIndex + 1 < songIds.length ? songIds[currentIndex + 1] : null;
    return {
      currentIndex,
      total: songIds.length,
      currentSongId,
      nextSongId,
      isLast: nextSongId === null,
      songIds: [...songIds],
    };
  }

  public advanceRun(): string | null {
    if (!this.activeRun) return null;
    const nextIdx = this.activeRun.currentIndex + 1;
    if (nextIdx >= this.activeRun.songIds.length) {
      this.activeRun = null;
      this.emit();
      return null;
    }
    this.activeRun.currentIndex = nextIdx;
    const nextId = this.activeRun.songIds[nextIdx];
    this.emit();
    return nextId;
  }

  // ===== BACKUP & STORAGE =====
  public replaceFromBackup(raw: PracticeSetlistData): void {
    this.data = sanitizeSetlistData(raw);
    this.activeRun = null;
    this.saveLocal();
    this.emit();
  }

  public mergeFromImport(incoming: PracticeSetlistData): { addedFavorites: number; setlistCount: number } {
    const cleanInc = sanitizeSetlistData(incoming);
    const favSet = new Set(this.data.favorites);
    let addedFavorites = 0;
    for (const id of cleanInc.favorites) {
      if (!favSet.has(id) && favSet.size < 200) {
        favSet.add(id);
        addedFavorites++;
      }
    }
    const ordered = cleanInc.setlist.length > 0 ? [...cleanInc.setlist, ...this.data.setlist] : [...this.data.setlist];
    const nextQueue: string[] = [];
    for (const id of ordered) {
      if (nextQueue.length >= SETLIST_MAX_SONGS) break;
      if (!nextQueue.includes(id)) nextQueue.push(id);
    }
    this.data = { favorites: [...favSet], setlist: nextQueue };
    this.saveLocal();
    this.emit();
    return { addedFavorites, setlistCount: nextQueue.length };
  }

  private emit(): void {
    const snap = this.getData();
    const run = this.getActiveRun();
    for (const fn of this.listeners) fn(snap, run);
  }

  private loadLocal(): PracticeSetlistData {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return { favorites: [], setlist: [] };
      return sanitizeSetlistData(JSON.parse(raw));
    } catch {
      return { favorites: [], setlist: [] };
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
