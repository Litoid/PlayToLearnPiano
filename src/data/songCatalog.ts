// made by alienGraphs | Searchable 30+ public-domain song catalog plus cloud-synced custom recordings store
import { CLASSICAL_ETUDES } from './classicalEtudes';
import { CLASSICAL_MASTERPIECES } from './classicalMasterpieces';
import { CLASSICAL_SONGS } from './classicalSongs';
import { FOLK_AND_DRILLS } from './folkAndDrills';
import { FOLK_CLASSICS } from './folkClassics';
import { TECHNIQUE_DRILLS } from './techniqueDrills';
import { VIDEO_GAME_SONGS } from './videoGameSongs';
import type { SongCategory, SongTrack } from '../types/piano';

// ===== BUILT-IN PUBLIC-DOMAIN CATALOG (44 PIECES) =====
export const PUBLIC_DOMAIN_SONGS: SongTrack[] = [
  ...FOLK_AND_DRILLS.slice(0, 1), // Twinkle first for instant beginner accessibility
  ...VIDEO_GAME_SONGS,
  ...CLASSICAL_SONGS,
  ...CLASSICAL_MASTERPIECES,
  ...CLASSICAL_ETUDES,
  ...FOLK_AND_DRILLS.slice(1),
  ...FOLK_CLASSICS,
  ...TECHNIQUE_DRILLS,
];

// ===== CATALOG MANAGER =====
export class SongCatalog {
  private customTracks: SongTrack[] = [];

  public getAll(): SongTrack[] {
    return [...this.customTracks, ...PUBLIC_DOMAIN_SONGS];
  }

  public getById(id: string): SongTrack | undefined {
    return this.getAll().find((s) => s.id === id);
  }

  public replaceCustomTracks(tracks: SongTrack[]): void {
    const merged = new Map<string, SongTrack>();
    for (const t of tracks) merged.set(t.id, { ...t, isCustom: true });
    for (const local of this.customTracks) {
      if (!merged.has(local.id)) merged.set(local.id, local);
    }
    this.customTracks = [...merged.values()];
  }

  public saveCustomTrack(track: SongTrack): void {
    const item = { ...track, isCustom: true };
    const idx = this.customTracks.findIndex((t) => t.id === item.id);
    if (idx >= 0) this.customTracks[idx] = item;
    else this.customTracks.unshift(item);
  }

  public deleteCustomTrack(id: string): void {
    this.customTracks = this.customTracks.filter((t) => t.id !== id);
  }

  public search(query: string, category: SongCategory | 'All' = 'All'): SongTrack[] {
    const q = query.trim().toLowerCase();
    return this.getAll().filter((song) => {
      if (category !== 'All' && song.category !== category) return false;
      if (!q) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        song.composer.toLowerCase().includes(q) ||
        song.keySignature.toLowerCase().includes(q) ||
        song.category.toLowerCase().includes(q)
      );
    });
  }
}
