// made by alienGraphs | Cloud sync coordinator connecting CloudSyncService with HUD, catalog, calibration, and modals
import type { AcousticMicDetector } from '../audio/micDetector';
import { CloudSyncService } from './cloudSyncService';
import type { SongCatalog } from '../data/songCatalog';
import type { Difficulty, SessionStats, SongTrack } from '../types/piano';
import type { AppOverlays } from '../ui/appOverlays';
import type { TopHud } from '../ui/topHud';

// ===== APP CLOUD CONTROLLER =====
export class AppCloudController {
  public readonly sync = new CloudSyncService();
  private appliedProfileCal = false;

  constructor(
    private catalog: SongCatalog,
    private mic: AcousticMicDetector,
    private hud: TopHud,
    private overlays: AppOverlays
  ) {
    this.sync.subscribe((snap) => {
      this.hud.setProfileSignedIn(Boolean(snap.user), snap.user?.displayName);
      this.overlays.profileModal.updateSnapshot(snap);
      this.overlays.libraryModal.setScores(snap.scores);

      if (snap.user) {
        this.catalog.replaceCustomTracks(snap.customTracks);
        if (snap.profile && !this.appliedProfileCal) {
          this.appliedProfileCal = true;
          this.mic.applyCalibration({
            centsOffset: snap.profile.calibrationCentsOffset,
            sensitivity: snap.profile.calibrationSensitivity,
            noiseFloorRms: snap.profile.calibrationNoiseFloor,
          });
          this.overlays.calibrationModal.setSensitivityValue(snap.profile.calibrationSensitivity);
        }
      } else {
        this.appliedProfileCal = false;
      }
    });
  }

  public async signIn(): Promise<void> {
    const ok = await this.sync.signIn();
    if (ok) this.hud.showToast('Signed in with Google! Profile & scores syncing.', 2800);
  }

  public async signOut(): Promise<void> {
    await this.sync.signOut();
    this.hud.showToast('Signed out. Local practice still works anytime.', 2400);
  }

  public async syncCurrentCalibration(promptSignIn = true): Promise<void> {
    const cal = this.mic.getCalibrationValues();
    const ok = await this.sync.saveCalibration(cal, promptSignIn);
    if (ok) this.hud.showToast('Piano calibration synced to your profile!', 2400);
  }

  public async saveTrackToCloud(track: SongTrack): Promise<void> {
    const wasSignedIn = this.sync.isSignedIn();
    const ok = await this.sync.saveCustomTrack(track, true);
    if (ok) {
      this.hud.showToast(
        wasSignedIn
          ? `Synced "${track.title}" to your cloud library!`
          : `Signed in & synced "${track.title}" to cloud!`,
        3000
      );
    } else if (!this.sync.isSignedIn()) {
      this.hud.showToast(`Saved "${track.title}" locally. Sign in anytime to cloud-sync.`, 3200);
    }
  }

  public async deleteTrackFromCloud(trackId: string): Promise<void> {
    if (this.sync.isSignedIn()) {
      await this.sync.deleteCustomTrack(trackId);
    }
  }

  public async recordCompletedSong(
    song: SongTrack,
    stats: SessionStats,
    difficulty: Difficulty
  ): Promise<void> {
    if (this.sync.isSignedIn()) {
      const ok = await this.sync.saveSessionResult(song, stats, difficulty, false);
      if (ok) {
        this.hud.showToast(
          `Song Complete! Score ${stats.score} • ${stats.accuracy}% • Synced to Profile`,
          4200
        );
        return;
      }
    }
    this.hud.showToast(
      `Song Complete! Score ${stats.score} • Accuracy ${stats.accuracy}% • Streak ${stats.maxStreak}`,
      4500
    );
  }
}
