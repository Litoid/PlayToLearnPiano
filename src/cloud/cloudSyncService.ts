// made by alienGraphs | Firestore profile, score history, calibration, and custom track cloud sync service
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  buildCalibrationProfile,
  buildCustomTrackPayload,
  buildScorePayload,
  createDefaultProfile,
  decodeCustomTrackDoc,
  decodeScoreDoc,
  sanitizeDocId,
  toAuthSummary,
} from './cloudMappers';
import {
  auth,
  db,
  handleFirestoreError,
  isEmbeddedIframe,
  OperationType,
  signInWithGooglePopup,
  signOutGoogle,
} from './firebaseClient';
import type {
  AuthUserSummary,
  CalibrationSettings,
  CloudSyncSnapshot,
  SongScoreRecord,
  UserProfileData,
} from '../types/cloud';
import type { Difficulty, SessionStats, SongTrack } from '../types/piano';

// ===== CLOUD SYNC SERVICE =====
export class CloudSyncService {
  private state: CloudSyncSnapshot = {
    user: null,
    profile: null,
    scores: new Map<string, SongScoreRecord>(),
    customTracks: [],
    syncStatus: 'signed_out',
    lastError: null,
    needsExternalBrowserSignIn: isEmbeddedIframe(),
  };

  private listeners = new Set<(snap: CloudSyncSnapshot) => void>();
  private unsubProfile: Unsubscribe | null = null;
  private unsubScores: Unsubscribe | null = null;
  private unsubTracks: Unsubscribe | null = null;
  private unsubAuth: Unsubscribe | null = null;

  constructor() {
    this.unsubAuth = onAuthStateChanged(auth, (user) => {
      this.detachFirestoreListeners();
      if (!user) {
        this.state = {
          user: null,
          profile: null,
          scores: new Map(),
          customTracks: [],
          syncStatus: 'signed_out',
          lastError: null,
          needsExternalBrowserSignIn: isEmbeddedIframe(),
        };
        this.emit();
        return;
      }

      const summary = toAuthSummary(user);
      this.state = {
        ...this.state,
        user: summary,
        syncStatus: 'syncing',
        lastError: null,
        needsExternalBrowserSignIn: false,
      };
      this.emit();
      this.attachFirestoreListeners(summary);
    });
  }

  public subscribe(listener: (snap: CloudSyncSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  public getSnapshot(): CloudSyncSnapshot {
    return this.state;
  }

  public isSignedIn(): boolean {
    return Boolean(auth.currentUser);
  }

  public async signIn(): Promise<boolean> {
    const res = await signInWithGooglePopup();
    if (!res.user) {
      this.state = {
        ...this.state,
        syncStatus: res.errorMessage ? 'error' : this.state.syncStatus,
        lastError: res.errorMessage,
        needsExternalBrowserSignIn: res.needsExternalBrowser,
      };
      this.emit();
      return false;
    }
    return true;
  }

  public async signOut(): Promise<void> {
    this.detachFirestoreListeners();
    await signOutGoogle();
  }

  public async ensureSignedIn(): Promise<boolean> {
    if (auth.currentUser) return true;
    return this.signIn();
  }

  // ===== REALTIME SUBSCRIPTIONS =====
  private attachFirestoreListeners(user: AuthUserSummary): void {
    const profilePath = `users/${user.uid}`;
    this.unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          this.state = { ...this.state, profile: snap.data() as UserProfileData, syncStatus: 'synced', lastError: null };
        } else {
          const initial = createDefaultProfile(user);
          this.state = { ...this.state, profile: initial, syncStatus: 'synced', lastError: null };
          void this.writeProfile(initial);
        }
        this.emit();
      },
      (err) => this.recordError(err, OperationType.GET, profilePath)
    );

    const scoresQuery = query(collection(db, 'scores'), where('ownerId', '==', user.uid));
    this.unsubScores = onSnapshot(
      scoresQuery,
      (snap) => {
        const next = new Map<string, SongScoreRecord>();
        snap.forEach((d) => {
          const rec = decodeScoreDoc(user.uid, d.id, d.data() as Record<string, unknown>);
          next.set(rec.songId, rec);
        });
        this.state = { ...this.state, scores: next, syncStatus: 'synced' };
        this.emit();
      },
      (err) => this.recordError(err, OperationType.LIST, 'scores')
    );

    const tracksQuery = query(collection(db, 'customTracks'), where('ownerId', '==', user.uid));
    this.unsubTracks = onSnapshot(
      tracksQuery,
      (snap) => {
        const tracks: SongTrack[] = [];
        snap.forEach((d) => {
          const decoded = decodeCustomTrackDoc(d.id, d.data() as Record<string, unknown>);
          if (decoded) tracks.push(decoded);
        });
        this.state = { ...this.state, customTracks: tracks, syncStatus: 'synced' };
        this.emit();
      },
      (err) => this.recordError(err, OperationType.LIST, 'customTracks')
    );
  }

  private detachFirestoreListeners(): void {
    this.unsubProfile?.();
    this.unsubScores?.();
    this.unsubTracks?.();
    this.unsubProfile = null;
    this.unsubScores = null;
    this.unsubTracks = null;
  }

  // ===== CLOUD WRITES =====
  public async saveCalibration(cal: CalibrationSettings, promptSignIn = true): Promise<boolean> {
    if (promptSignIn && !(await this.ensureSignedIn())) return false;
    const u = auth.currentUser;
    if (!u) return false;

    const base = this.state.profile ?? createDefaultProfile(toAuthSummary(u));
    return this.writeProfile(buildCalibrationProfile(base, u.uid, cal));
  }

  public async saveSessionResult(
    song: SongTrack,
    stats: SessionStats,
    difficulty: Difficulty,
    promptSignIn = false
  ): Promise<boolean> {
    if (promptSignIn && !(await this.ensureSignedIn())) return false;
    const u = auth.currentUser;
    if (!u) return false;

    const existing = this.state.scores.get(song.id);
    const { docId, payload, entry, now } = buildScorePayload(u.uid, song, stats, difficulty, existing);
    try {
      await setDoc(doc(db, 'scores', docId), payload);
    } catch (err) {
      this.recordError(err, OperationType.WRITE, `scores/${docId}`);
      return false;
    }

    const base = this.state.profile ?? createDefaultProfile(toAuthSummary(u));
    const totalSessions = base.totalSessions + 1;
    const avgAccuracy = Math.max(0, Math.min(100, Math.round((base.avgAccuracy * base.totalSessions + entry.accuracy) / totalSessions)));
    return this.writeProfile({
      ...base,
      uid: u.uid,
      totalSessions,
      bestStreak: Math.max(base.bestStreak, entry.streak),
      totalHits: base.totalHits + Math.max(0, Math.round(stats.hits)),
      avgAccuracy,
      updatedAt: now,
    });
  }

  public async saveCustomTrack(track: SongTrack, promptSignIn = true): Promise<boolean> {
    if (promptSignIn && !(await this.ensureSignedIn())) return false;
    const u = auth.currentUser;
    if (!u || track.notes.length === 0) return false;

    const { docId, payload } = buildCustomTrackPayload(u.uid, track);
    try {
      await setDoc(doc(db, 'customTracks', docId), payload);
      return true;
    } catch (err) {
      this.recordError(err, OperationType.WRITE, `customTracks/${docId}`);
      return false;
    }
  }

  public async deleteCustomTrack(trackId: string): Promise<boolean> {
    const u = auth.currentUser;
    if (!u) return false;
    const docId = `${u.uid}_${sanitizeDocId(trackId)}`;
    try {
      await deleteDoc(doc(db, 'customTracks', docId));
      return true;
    } catch (err) {
      this.recordError(err, OperationType.DELETE, `customTracks/${docId}`);
      return false;
    }
  }

  public async saveProgressFields(
    fields: Pick<
      UserProfileData,
      | 'dailyGoalMinutes'
      | 'currentDailyStreak'
      | 'longestDailyStreak'
      | 'totalPracticeMinutes'
      | 'earTrainerSolved'
      | 'dailyLogJson'
      | 'badgesJson'
    >
  ): Promise<boolean> {
    const u = auth.currentUser;
    if (!u) return false;
    const base = this.state.profile ?? createDefaultProfile(toAuthSummary(u));
    return this.writeProfile({
      ...base,
      uid: u.uid,
      dailyGoalMinutes: Math.max(5, Math.min(120, Math.round(fields.dailyGoalMinutes ?? 15))),
      currentDailyStreak: Math.max(0, Math.min(10000, Math.round(fields.currentDailyStreak ?? 0))),
      longestDailyStreak: Math.max(0, Math.min(10000, Math.round(fields.longestDailyStreak ?? 0))),
      totalPracticeMinutes: Math.max(0, Math.min(1000000, Math.round(fields.totalPracticeMinutes ?? 0))),
      earTrainerSolved: Math.max(0, Math.min(1000000, Math.round(fields.earTrainerSolved ?? 0))),
      dailyLogJson: String(fields.dailyLogJson ?? '{}').slice(0, 4000),
      badgesJson: String(fields.badgesJson ?? '[]').slice(0, 2000),
      updatedAt: new Date().toISOString(),
    });
  }

  public async savePracticeExtras(fields: { setlistJson?: string; songNotesJson?: string }): Promise<boolean> {
    const u = auth.currentUser;
    if (!u) return false;
    const base = this.state.profile ?? createDefaultProfile(toAuthSummary(u));
    const next: UserProfileData = {
      ...base,
      uid: u.uid,
      updatedAt: new Date().toISOString(),
    };
    if (typeof fields.setlistJson === 'string' && fields.setlistJson.length >= 2 && fields.setlistJson.length <= 8000) {
      next.setlistJson = fields.setlistJson;
    }
    if (typeof fields.songNotesJson === 'string' && fields.songNotesJson.length >= 2 && fields.songNotesJson.length <= 60000) {
      next.songNotesJson = fields.songNotesJson;
    }
    return this.writeProfile(next);
  }

  private async writeProfile(profile: UserProfileData): Promise<boolean> {
    try {
      await setDoc(doc(db, 'users', profile.uid), profile, { merge: true });
      return true;
    } catch (err) {
      this.recordError(err, OperationType.WRITE, `users/${profile.uid}`);
      return false;
    }
  }

  private recordError(err: unknown, op: OperationType, path: string): void {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      this.state = {
        ...this.state,
        syncStatus: 'error',
        lastError: wrapped instanceof Error ? wrapped.message : String(wrapped),
      };
      this.emit();
    }
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.state);
  }

  public dispose(): void {
    this.detachFirestoreListeners();
    this.unsubAuth?.();
  }
}
