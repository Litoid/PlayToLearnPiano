// made by alienGraphs | Pure cloud merge and size-bounded JSON serialization for setlists, favorites, and per-song practice notes
import { sanitizeSetlistData, SETLIST_MAX_SONGS, type PracticeSetlistData } from '../progress/practiceSetlist';
import {
  MAX_BOOKMARKS_PER_SONG,
  MAX_SONGS_WITH_NOTES,
  sanitizeSongNotesMap,
  type SongBookmark,
  type SongPracticeNotesEntry,
  type SongPracticeNotesMap,
} from '../progress/songNotesStore';

// ===== CLOUD PAYLOAD LIMITS =====
export const CLOUD_SETLIST_MAX_CHARS = 8000;
export const CLOUD_SONG_NOTES_MAX_CHARS = 60000;

// ===== SETLIST & FAVORITES MERGE + SERIALIZATION =====
export function mergeSetlistWithCloud(local: PracticeSetlistData, cloud: PracticeSetlistData): PracticeSetlistData {
  const cleanLocal = sanitizeSetlistData(local);
  const cleanCloud = sanitizeSetlistData(cloud);

  const favSet = new Set<string>(cleanLocal.favorites);
  for (const id of cleanCloud.favorites) {
    if (favSet.size >= 200) break;
    favSet.add(id);
  }

  const combinedQueue = [...cleanLocal.setlist, ...cleanCloud.setlist];
  const mergedQueue: string[] = [];
  for (const id of combinedQueue) {
    if (mergedQueue.length >= SETLIST_MAX_SONGS) break;
    if (!mergedQueue.includes(id)) mergedQueue.push(id);
  }

  return { favorites: [...favSet], setlist: mergedQueue };
}

export function parseSetlistFromCloud(raw: unknown): PracticeSetlistData | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return sanitizeSetlistData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function serializeSetlistForCloud(data: PracticeSetlistData, maxChars = CLOUD_SETLIST_MAX_CHARS): string {
  const clean = sanitizeSetlistData(data);
  const favorites = [...clean.favorites];
  const setlist = [...clean.setlist];

  let json = JSON.stringify({ favorites, setlist });
  while (json.length > maxChars && favorites.length > 0) {
    favorites.pop();
    json = JSON.stringify({ favorites, setlist });
  }
  return json.length <= maxChars ? json : '{"favorites":[],"setlist":[]}';
}

// ===== PER-SONG NOTES & BOOKMARKS MERGE + SERIALIZATION =====
function mergeBookmarkLists(localBms: SongBookmark[], cloudBms: SongBookmark[]): SongBookmark[] {
  const byId = new Map<string, SongBookmark>();
  for (const bm of [...localBms, ...cloudBms]) {
    if (!byId.has(bm.id)) byId.set(bm.id, bm);
  }

  const sorted = [...byId.values()].sort((a, b) => a.timeSec - b.timeSec);
  const deduped: SongBookmark[] = [];
  for (const bm of sorted) {
    if (deduped.length >= MAX_BOOKMARKS_PER_SONG) break;
    const isNearDup = deduped.some(
      (existing) => Math.abs(existing.timeSec - bm.timeSec) < 0.25 && existing.label.toLowerCase() === bm.label.toLowerCase()
    );
    if (!isNearDup) deduped.push(bm);
  }
  return deduped;
}

function pickNewerTimestamp(a: string, b: string): string {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isFinite(ta) && Number.isFinite(tb)) return tb > ta ? b : a;
  if (Number.isFinite(tb)) return b;
  if (Number.isFinite(ta)) return a;
  return new Date().toISOString();
}

export function mergeSongNotesWithCloud(local: SongPracticeNotesMap, cloud: SongPracticeNotesMap): SongPracticeNotesMap {
  const cleanLocal = sanitizeSongNotesMap(local);
  const cleanCloud = sanitizeSongNotesMap(cloud);
  const allSongIds = new Set([...Object.keys(cleanLocal), ...Object.keys(cleanCloud)]);
  const merged: SongPracticeNotesMap = {};

  for (const songId of allSongIds) {
    if (Object.keys(merged).length >= MAX_SONGS_WITH_NOTES) break;
    const l = cleanLocal[songId];
    const c = cleanCloud[songId];
    if (l && !c) {
      merged[songId] = l;
      continue;
    }
    if (c && !l) {
      merged[songId] = c;
      continue;
    }
    if (!l || !c) continue;

    const tl = Date.parse(l.updatedAt);
    const tc = Date.parse(c.updatedAt);
    const cloudIsNewer = Number.isFinite(tc) && (!Number.isFinite(tl) || tc > tl);
    const note = !l.note ? c.note : !c.note ? l.note : cloudIsNewer ? c.note : l.note;
    const bookmarks = mergeBookmarkLists(l.bookmarks, c.bookmarks);

    if (!note && bookmarks.length === 0) continue;
    merged[songId] = {
      note,
      bookmarks,
      updatedAt: pickNewerTimestamp(l.updatedAt, c.updatedAt),
    };
  }

  return sanitizeSongNotesMap(merged);
}

export function parseSongNotesFromCloud(raw: unknown): SongPracticeNotesMap | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return sanitizeSongNotesMap(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function serializeSongNotesForCloud(notes: SongPracticeNotesMap, maxChars = CLOUD_SONG_NOTES_MAX_CHARS): string {
  const clean = sanitizeSongNotesMap(notes);
  let json = JSON.stringify(clean);
  if (json.length <= maxChars) return json;

  // Keep most recently updated songs first when trimming to fit Firestore field cap
  const entries = Object.entries(clean).sort(
    (a, b) => (Date.parse(b[1].updatedAt) || 0) - (Date.parse(a[1].updatedAt) || 0)
  );
  const trimmed: Record<string, SongPracticeNotesEntry> = {};
  for (const [songId, entry] of entries) {
    trimmed[songId] = entry;
    const candidate = JSON.stringify(trimmed);
    if (candidate.length > maxChars) {
      delete trimmed[songId];
      break;
    }
  }
  return JSON.stringify(trimmed);
}
