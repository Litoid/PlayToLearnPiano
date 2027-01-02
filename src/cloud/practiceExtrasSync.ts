// made by alienGraphs | Realtime Firestore sync controller for Favorites, Practice Setlist Queue, and Per-Song Practice Notes
import type { PracticeSetlistStore } from '../progress/practiceSetlist';
import type { SongNotesStore } from '../progress/songNotesStore';
import type { CloudSyncSnapshot } from '../types/cloud';
import {
  mergeSetlistWithCloud,
  mergeSongNotesWithCloud,
  parseSetlistFromCloud,
  parseSongNotesFromCloud,
  serializeSetlistForCloud,
  serializeSongNotesForCloud,
} from './cloudPracticeMerge';
import type { CloudSyncService } from './cloudSyncService';

// ===== PRACTICE EXTRAS CLOUD SYNC CONTROLLER =====
export class PracticeExtrasSyncController {
  private mergedUid: string | null = null;
  private applyingRemote = false;
  private lastSyncedSetlistJson = '';
  private lastSyncedNotesJson = '';
  private pushTimer: number | null = null;

  constructor(
    private sync: CloudSyncService,
    private setlists: PracticeSetlistStore,
    private songNotes: SongNotesStore
  ) {
    this.sync.subscribe((snap) => this.handleCloudSnapshot(snap));

    this.setlists.subscribe(() => {
      if (this.applyingRemote || !this.sync.isSignedIn()) return;
      this.schedulePush();
    });

    this.songNotes.subscribe(() => {
      if (this.applyingRemote || !this.sync.isSignedIn()) return;
      this.schedulePush();
    });
  }

  private handleCloudSnapshot(snap: CloudSyncSnapshot): void {
    if (!snap.user) {
      this.mergedUid = null;
      this.lastSyncedSetlistJson = '';
      this.lastSyncedNotesJson = '';
      if (this.pushTimer !== null) {
        window.clearTimeout(this.pushTimer);
        this.pushTimer = null;
      }
      return;
    }

    if (!snap.profile) return;

    const remoteSetlist = parseSetlistFromCloud(snap.profile.setlistJson);
    const remoteNotes = parseSongNotesFromCloud(snap.profile.songNotesJson);

    // First snapshot for this signed-in user: merge local + cloud cleanly
    if (this.mergedUid !== snap.user.uid) {
      this.mergedUid = snap.user.uid;
      const mergedSetlist = remoteSetlist
        ? mergeSetlistWithCloud(this.setlists.getData(), remoteSetlist)
        : this.setlists.getData();
      const mergedNotes = remoteNotes
        ? mergeSongNotesWithCloud(this.songNotes.getData(), remoteNotes)
        : this.songNotes.getData();

      const nextSetlistJson = serializeSetlistForCloud(mergedSetlist);
      const nextNotesJson = serializeSongNotesForCloud(mergedNotes);

      this.applyingRemote = true;
      try {
        this.setlists.replaceFromBackup(mergedSetlist);
        this.songNotes.replaceFromBackup(mergedNotes);
      } finally {
        this.applyingRemote = false;
      }

      this.lastSyncedSetlistJson = nextSetlistJson;
      this.lastSyncedNotesJson = nextNotesJson;

      const remoteSetlistStr = snap.profile.setlistJson ?? '';
      const remoteNotesStr = snap.profile.songNotesJson ?? '';
      if (nextSetlistJson !== remoteSetlistStr || nextNotesJson !== remoteNotesStr) {
        void this.sync.savePracticeExtras({
          setlistJson: nextSetlistJson,
          songNotesJson: nextNotesJson,
        });
      }
      return;
    }

    // Subsequent remote updates from another device
    const incomingSetlistStr = snap.profile.setlistJson ?? '';
    const incomingNotesStr = snap.profile.songNotesJson ?? '';

    this.applyingRemote = true;
    try {
      if (remoteSetlist && incomingSetlistStr && incomingSetlistStr !== this.lastSyncedSetlistJson) {
        this.lastSyncedSetlistJson = incomingSetlistStr;
        this.setlists.replaceFromBackup(remoteSetlist);
      }
      if (remoteNotes && incomingNotesStr && incomingNotesStr !== this.lastSyncedNotesJson) {
        this.lastSyncedNotesJson = incomingNotesStr;
        this.songNotes.replaceFromBackup(remoteNotes);
      }
    } finally {
      this.applyingRemote = false;
    }
  }

  private schedulePush(): void {
    if (this.pushTimer !== null) window.clearTimeout(this.pushTimer);
    this.pushTimer = window.setTimeout(() => {
      this.pushTimer = null;
      if (!this.sync.isSignedIn()) return;

      const nextSetlistJson = serializeSetlistForCloud(this.setlists.getData());
      const nextNotesJson = serializeSongNotesForCloud(this.songNotes.getData());
      const payload: { setlistJson?: string; songNotesJson?: string } = {};

      if (nextSetlistJson !== this.lastSyncedSetlistJson) {
        payload.setlistJson = nextSetlistJson;
        this.lastSyncedSetlistJson = nextSetlistJson;
      }
      if (nextNotesJson !== this.lastSyncedNotesJson) {
        payload.songNotesJson = nextNotesJson;
        this.lastSyncedNotesJson = nextNotesJson;
      }
      if (payload.setlistJson || payload.songNotesJson) {
        void this.sync.savePracticeExtras(payload);
      }
    }, 350);
  }
}
