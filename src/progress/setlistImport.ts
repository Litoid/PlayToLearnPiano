// made by alienGraphs | Validator and merger for pianator-setlist-recordings JSON quick-import bundles
import type { FingerNumber, Hand, SongCategory, SongNote, SongSection, SongTrack } from '../types/piano';
import { sanitizeSetlistData, SETLIST_MAX_SONGS, type PracticeSetlistData } from './practiceSetlist';

// ===== TYPES =====
export interface ValidatedSetlistRecordingsBundle {
  schemaVersion: number;
  kind: 'pianator-setlist-recordings';
  exportedAt: string;
  favorites: string[];
  setlist: string[];
  customRecordings: SongTrack[];
}

export type SetlistRecordingsImportResult =
  | { ok: true; bundle: ValidatedSetlistRecordingsBundle }
  | { ok: false; error: string };

export interface SetlistMergeStats {
  merged: PracticeSetlistData;
  addedFavorites: number;
  setlistCount: number;
}

const VALID_CATEGORIES = new Set<SongCategory>(['Classical', 'Folk', 'Video Games', 'Drills', 'My Recordings']);
const MAX_CUSTOM_RECORDINGS = 100;
const MAX_NOTES_PER_TRACK = 4000;

// ===== SONG TRACK SANITIZER =====
function sanitizeNote(raw: unknown, idx: number): SongNote | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const n = raw as Partial<SongNote>;
  const midi = Math.round(Number(n.midi));
  if (!Number.isInteger(midi) || midi < 21 || midi > 108) return null;

  const startTime = Number(n.startTime);
  const duration = Number(n.duration);
  if (!Number.isFinite(startTime) || startTime < 0 || !Number.isFinite(duration) || duration <= 0) return null;

  const hand: Hand = n.hand === 'L' ? 'L' : 'R';
  const rawFinger = Math.round(Number(n.finger));
  const finger = (rawFinger >= 1 && rawFinger <= 5 ? rawFinger : 1) as FingerNumber;
  const id = typeof n.id === 'string' && n.id.trim() ? n.id.trim().slice(0, 80) : `imp-n-${idx}`;

  return {
    id,
    midi,
    startTime: Math.round(startTime * 1000) / 1000,
    duration: Math.max(0.05, Math.min(30, Math.round(duration * 1000) / 1000)),
    hand,
    finger,
  };
}

function sanitizeSections(raw: unknown): SongSection[] {
  if (!Array.isArray(raw)) return [{ label: 'A', startTime: 0 }];
  const out: SongSection[] = [];
  for (const item of raw.slice(0, 32)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const s = item as Partial<SongSection>;
    const startTime = Number(s.startTime);
    if (!Number.isFinite(startTime) || startTime < 0) continue;
    const label = typeof s.label === 'string' && s.label.trim() ? s.label.trim().slice(0, 24) : `S${out.length + 1}`;
    out.push({ label, startTime: Math.round(startTime * 1000) / 1000 });
  }
  return out.length > 0 ? out : [{ label: 'A', startTime: 0 }];
}

function sanitizeCustomTrack(raw: unknown, idx: number): SongTrack | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const t = raw as Partial<SongTrack>;
  const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 120) : '';
  const title = typeof t.title === 'string' && t.title.trim() ? t.title.trim().slice(0, 90) : '';
  if (!id || !title || !Array.isArray(t.notes)) return null;

  const notes: SongNote[] = [];
  for (let i = 0; i < Math.min(t.notes.length, MAX_NOTES_PER_TRACK); i++) {
    const clean = sanitizeNote(t.notes[i], i);
    if (clean) notes.push(clean);
  }
  if (notes.length === 0) return null;

  const rawCategory = typeof t.category === 'string' ? (t.category as SongCategory) : 'My Recordings';
  const category: SongCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'My Recordings';
  const bpm = Math.max(30, Math.min(240, Math.round(Number(t.bpm) || 100)));
  const composer = typeof t.composer === 'string' && t.composer.trim() ? t.composer.trim().slice(0, 64) : 'Custom';
  const keySignature =
    typeof t.keySignature === 'string' && t.keySignature.trim() ? t.keySignature.trim().slice(0, 24) : 'C Major';

  return {
    id: id || `custom-import-${idx}`,
    title,
    composer,
    category,
    bpm,
    keySignature,
    sections: sanitizeSections(t.sections),
    notes,
    isCustom: true,
  };
}

// ===== BUNDLE PARSER & VALIDATOR =====
export function parseAndValidateSetlistRecordingsBundle(rawJson: string): SetlistRecordingsImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Import file must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.kind !== 'pianator-setlist-recordings') {
    return {
      ok: false,
      error: 'Unrecognized file format (expected kind "pianator-setlist-recordings").',
    };
  }

  const schemaVersion = Number(obj.schemaVersion);
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return { ok: false, error: 'Unsupported or missing schemaVersion.' };
  }

  const cleanSetlist = sanitizeSetlistData({ favorites: obj.favorites, setlist: obj.setlist });
  const seenIds = new Set<string>();
  const customRecordings: SongTrack[] = [];

  if (Array.isArray(obj.customRecordings)) {
    for (let i = 0; i < Math.min(obj.customRecordings.length, MAX_CUSTOM_RECORDINGS); i++) {
      const track = sanitizeCustomTrack(obj.customRecordings[i], i);
      if (track && !seenIds.has(track.id)) {
        seenIds.add(track.id);
        customRecordings.push(track);
      }
    }
  }

  const exportedAt = typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString();
  return {
    ok: true,
    bundle: {
      schemaVersion,
      kind: 'pianator-setlist-recordings',
      exportedAt,
      favorites: cleanSetlist.favorites,
      setlist: cleanSetlist.setlist,
      customRecordings,
    },
  };
}

// ===== SETLIST & FAVORITES MERGER =====
export function mergeSetlistAndFavorites(
  current: PracticeSetlistData,
  incoming: PracticeSetlistData
): SetlistMergeStats {
  const cleanCur = sanitizeSetlistData(current);
  const cleanInc = sanitizeSetlistData(incoming);

  const favSet = new Set<string>(cleanCur.favorites);
  let addedFavorites = 0;
  for (const id of cleanInc.favorites) {
    if (!favSet.has(id) && favSet.size < 200) {
      favSet.add(id);
      addedFavorites++;
    }
  }

  const nextSetlist: string[] = [];
  const seenQueue = new Set<string>();
  const orderedSource = cleanInc.setlist.length > 0 ? [...cleanInc.setlist, ...cleanCur.setlist] : [...cleanCur.setlist];
  for (const id of orderedSource) {
    if (nextSetlist.length >= SETLIST_MAX_SONGS) break;
    if (seenQueue.has(id)) continue;
    seenQueue.add(id);
    nextSetlist.push(id);
  }

  return {
    merged: { favorites: [...favSet], setlist: nextSetlist },
    addedFavorites,
    setlistCount: nextSetlist.length,
  };
}
