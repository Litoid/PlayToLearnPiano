// made by alienGraphs | Searchable public-domain song catalog plus Free Mode recordings store
import { CLASSICAL_SONGS } from './classicalSongs';
import { FOLK_AND_DRILLS } from './folkAndDrills';
import type { SongCategory, SongTrack } from '../types/piano';

// ===== BUILT-IN PUBLIC-DOMAIN CATALOG =====
export const PUBLIC_DOMAIN_SONGS: SongTrack[] = [
  ...FOLK_AND_DRILLS.slice(0, 1), // Twinkle first for instant beginner accessibility
  ...CLASSICAL_SONGS,
  ...FOLK_AND_DRILLS.slice(1),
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

  public saveCustomTrack(track: SongTrack): void {
    const idx = this.customTracks.findIndex((t) => t.id === track.id);
    if (idx >= 0) this.customTracks[idx] = track;
    else this.customTracks.unshift(track);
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
