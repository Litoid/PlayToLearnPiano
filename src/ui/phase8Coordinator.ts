// made by alienGraphs | Phase 8 coordinator for Backing-Hand accompaniment, Custom Practice Setlists, and Live Warmup/Mastery Summary
import '../styles/phase8.css';
import { BackingHandPlayer, extractBackingHandNotes, getOppositeHand } from '../audio/backingHandPlayer';
import type { PianoSynth } from '../audio/pianoSynth';
import type { SongCatalog } from '../data/songCatalog';
import { buildWarmupMasterySummary } from '../progress/nextStepRecommender';
import { PracticeSetlistStore, SETLIST_MAX_SONGS, SETLIST_MIN_SONGS } from '../progress/practiceSetlist';
import { WarmupStatsStore } from '../progress/warmupStats';
import type { SongScoreRecord } from '../types/cloud';
import type { Difficulty, HandFilter, SessionStats, SongTrack } from '../types/piano';
import type { AppOverlays } from './appOverlays';
import type { Phase5Coordinator } from './phase5Coordinator';
import type { Phase7Coordinator } from './phase7Coordinator';
import type { TopHud } from './topHud';

// ===== DEPENDENCIES =====
export interface Phase8Deps {
  stageShell: HTMLElement;
  catalog: SongCatalog;
  synth: PianoSynth;
  hud: TopHud;
  overlays: AppOverlays;
  phase5: Phase5Coordinator;
  phase7: Phase7Coordinator;
  getCloudScores: () => Map<string, SongScoreRecord>;
  getCurrentSong: () => SongTrack;
  onSelectSong: (song: SongTrack, autoStart?: boolean) => void;
  onOpenWarmup: () => void;
}

// ===== PHASE 8 COORDINATOR =====
export class Phase8Coordinator {
  public readonly backing = new BackingHandPlayer();
  public readonly setlists = new PracticeSetlistStore();
  public readonly warmupStats = new WarmupStatsStore();

  private deps: Phase8Deps;
  private currentHand: HandFilter = 'both';
  private setlistPillEl: HTMLElement;
  private setlistPromptEl: HTMLElement;
  private onShareCard: ((contextLabel?: string) => void) | null = null;

  constructor(deps: Phase8Deps) {
    this.deps = deps;

    this.setlistPillEl = document.createElement('div');
    this.setlistPillEl.className = 'setlist-active-pill hidden';
    this.setlistPillEl.id = 'setlistActivePill';
    deps.stageShell.appendChild(this.setlistPillEl);

    this.setlistPromptEl = document.createElement('div');
    this.setlistPromptEl.className = 'setlist-prompt-bar hidden';
    this.setlistPromptEl.id = 'setlistPromptBar';
    this.setlistPromptEl.setAttribute('role', 'region');
    this.setlistPromptEl.setAttribute('aria-label', 'Practice Setlist Queue');
    deps.stageShell.appendChild(this.setlistPromptEl);

    this.bindLibrarySetlist();
    this.bindWarmupAndProfile();
    this.bindBackupSync();
  }

  public bindShareCardHandler(handler: (contextLabel?: string) => void): void {
    this.onShareCard = handler;
  }

  public getBackingVisualState(): { activeMidis: Set<number>; notes: readonly import('../types/piano').SongNote[] } {
    if (this.currentHand === 'both') return { activeMidis: new Set(), notes: [] };
    return this.backing.getVisualState();
  }

  // ===== BACKING-HAND AUTO-ACCOMPANIMENT =====
  public onSongLoaded(song: SongTrack, difficulty: Difficulty, handFilter: HandFilter): void {
    this.currentHand = handFilter;
    const oppNotes = extractBackingHandNotes(song.notes, difficulty, handFilter);
    this.backing.loadNotes(oppNotes, this.deps.synth);
    this.syncBackingHud();
    this.hideSetlistPrompt();
    this.renderSetlistPill(song.id);
    this.refreshWarmupMasteryCard();
  }

  public toggleBacking(): void {
    if (this.currentHand === 'both') return;
    if (!this.backing.hasNotes()) {
      const opp = getOppositeHand(this.currentHand) === 'L' ? 'Left' : 'Right';
      this.deps.hud.showToast(`No ${opp} Hand accompaniment notes in this song.`, 2200);
      return;
    }
    const next = this.backing.toggle(this.deps.synth);
    const opp = getOppositeHand(this.currentHand) === 'L' ? 'Left' : 'Right';
    this.syncBackingHud();
    this.deps.hud.showToast(`Backing ${opp} Hand ${next ? 'ON' : 'OFF'}`, 1800);
  }

  public onPause(): void {
    this.backing.onPause(this.deps.synth);
  }

  public onReset(): void {
    this.backing.reset(this.deps.synth);
    this.hideSetlistPrompt();
  }

  public onSeek(sec: number): void {
    this.backing.syncSeek(sec, this.deps.synth);
  }

  public onFrameStep(playhead: number, speed: number, isPlaying: boolean, isFrozenWaiting: boolean): void {
    if (this.currentHand === 'both') return;
    this.backing.tick(playhead, speed, isPlaying, isFrozenWaiting, this.deps.synth);
  }

  private syncBackingHud(): void {
    this.deps.hud.setBackingState(this.currentHand, this.backing.isEnabled(), this.backing.hasNotes());
  }

  // ===== SETLIST COMPLETION & NEXT-SONG PROMPT =====
  public onSongFinished(song: SongTrack, stats: SessionStats): void {
    this.backing.onPause(this.deps.synth);
    this.refreshWarmupMasteryCard();

    const status = this.setlists.getRunStatus(song.id);
    if (!status) return;

    if (!status.isLast && status.nextSongId) {
      const nextSong = this.deps.catalog.getById(status.nextSongId);
      if (nextSong) {
        this.showNextSongPrompt(status.currentIndex + 1, status.total, stats.accuracy, nextSong);
        return;
      }
    }

    this.setlists.stopRun();
    this.renderSetlistPill(song.id);
    this.showSetlistCompletePrompt(status.total, stats.accuracy);
  }

  public hideSetlistPrompt(): void {
    this.setlistPromptEl.classList.add('hidden');
  }

  private showNextSongPrompt(doneNum: number, total: number, accuracy: number, nextSong: SongTrack): void {
    this.setlistPromptEl.classList.remove('hidden', 'complete');
    this.setlistPromptEl.innerHTML = `
      <div class="setlist-prompt-copy">
        <div class="setlist-prompt-title">Setlist ${doneNum}/${total} Done · ${accuracy}% Acc</div>
        <div class="setlist-prompt-sub">Up Next: <strong>${this.esc(nextSong.title)}</strong> (${this.esc(nextSong.composer)})</div>
      </div>
      <div class="setlist-prompt-actions">
        <button class="pill-btn primary sm elastic" data-sl-act="next">Next Song ▶</button>
        <button class="pill-btn sm elastic" data-sl-act="end">End Setlist</button>
      </div>
    `;
    this.setlistPromptEl.querySelector('[data-sl-act="next"]')?.addEventListener('click', () => {
      const nextId = this.setlists.advanceRun();
      this.hideSetlistPrompt();
      if (!nextId) return;
      const target = this.deps.catalog.getById(nextId);
      if (target) this.deps.onSelectSong(target, true);
    });
    this.setlistPromptEl.querySelector('[data-sl-act="end"]')?.addEventListener('click', () => {
      this.setlists.stopRun();
      this.hideSetlistPrompt();
      this.renderSetlistPill(this.deps.getCurrentSong().id);
    });
  }

  private showSetlistCompletePrompt(total: number, accuracy: number): void {
    this.setlistPromptEl.classList.remove('hidden');
    this.setlistPromptEl.classList.add('complete');
    this.setlistPromptEl.innerHTML = `
      <div class="setlist-prompt-copy">
        <div class="setlist-prompt-title">🏆 Practice Setlist Complete! (${total}/${total} Songs)</div>
        <div class="setlist-prompt-sub">Final song ${accuracy}% Acc — great session consistency!</div>
      </div>
      <div class="setlist-prompt-actions">
        <button class="pill-btn primary sm elastic" data-sl-act="share">📋 Share Card</button>
        <button class="pill-btn accent sm elastic" data-sl-act="replay">Replay Setlist</button>
        <button class="icon-btn sm elastic" data-sl-act="dismiss" aria-label="Dismiss">✕</button>
      </div>
    `;
    this.setlistPromptEl.querySelector('[data-sl-act="share"]')?.addEventListener('click', () => {
      this.onShareCard?.(`Completed ${total}/${total} Setlist (${accuracy}% final acc)`);
    });
    this.setlistPromptEl.querySelector('[data-sl-act="replay"]')?.addEventListener('click', () => {
      this.hideSetlistPrompt();
      this.startSetlist();
    });
    this.setlistPromptEl.querySelector('[data-sl-act="dismiss"]')?.addEventListener('click', () => this.hideSetlistPrompt());
  }

  private renderSetlistPill(currentSongId: string): void {
    const status = this.setlists.getRunStatus(currentSongId);
    if (!status) {
      this.setlistPillEl.classList.add('hidden');
      return;
    }
    const nextSong = status.nextSongId ? this.deps.catalog.getById(status.nextSongId) : null;
    const nextCopy = nextSong ? ` • Next: ${this.esc(nextSong.title)}` : ' • Final Song';
    this.setlistPillEl.classList.remove('hidden');
    this.setlistPillEl.innerHTML = `
      <span class="sl-pill-tag">Setlist ${status.currentIndex + 1}/${status.total}</span>
      <span class="sl-pill-next">${nextCopy}</span>
      <button class="sl-pill-exit elastic" data-sl-exit title="Exit Setlist" aria-label="Exit Setlist">✕</button>
    `;
    this.setlistPillEl.querySelector('[data-sl-exit]')?.addEventListener('click', () => {
      this.setlists.stopRun();
      this.hideSetlistPrompt();
      this.renderSetlistPill(currentSongId);
    });
  }

  // ===== LIBRARY FAVORITES & SETLIST BINDING =====
  private bindLibrarySetlist(): void {
    const lib = this.deps.overlays.libraryModal;
    this.setlists.subscribe((data) => {
      lib.setSetlistData(data);
      this.renderSetlistPill(this.deps.getCurrentSong().id);
    });
    lib.bindSetlistHandlers({
      onToggleFavorite: (songId) => {
        const added = this.setlists.toggleFavorite(songId);
        const song = this.deps.catalog.getById(songId);
        if (song) this.deps.hud.showToast(added ? `★ Starred "${song.title}"` : `Removed "${song.title}" from Favorites`, 1600);
      },
      onToggleQueue: (songId) => {
        const res = this.setlists.toggleSetlistSong(songId);
        if (res.full) {
          this.deps.hud.showToast(`Setlist full (max ${SETLIST_MAX_SONGS} songs). Remove one to swap.`, 2400);
          return;
        }
        const song = this.deps.catalog.getById(songId);
        if (song) this.deps.hud.showToast(res.queued ? `Added "${song.title}" to Practice Setlist` : `Removed "${song.title}" from Setlist`, 1600);
      },
      onMoveQueue: (songId, delta) => this.setlists.moveSetlistSong(songId, delta),
      onRemoveQueue: (songId) => this.setlists.removeFromSetlist(songId),
      onStartSetlist: () => this.startSetlist(),
      onAutoFillSetlist: () => {
        const filled = this.setlists.autoFillSetlist(this.deps.catalog.getAll(), SETLIST_MIN_SONGS);
        this.deps.hud.showToast(`Queued ${filled.length} songs in your Practice Setlist!`, 2000);
      },
      onClearSetlist: () => {
        this.setlists.clearSetlist();
        this.hideSetlistPrompt();
        this.deps.hud.showToast('Cleared Practice Setlist.', 1600);
      },
    });
  }

  private startSetlist(): void {
    const validIds = new Set(this.deps.catalog.getAll().map((s) => s.id));
    this.setlists.pruneMissingSongs(validIds);
    const firstId = this.setlists.startRun(validIds);
    if (!firstId) {
      this.deps.hud.showToast('Add 3–5 songs to your Practice Setlist first!', 2200);
      return;
    }
    const song = this.deps.catalog.getById(firstId);
    if (!song) return;
    const total = this.setlists.getActiveRun()?.songIds.length ?? 1;
    this.deps.onSelectSong(song, false);
    this.deps.hud.showToast(`Practice Setlist started (${total} songs) — Tap Play!`, 2600);
  }

  // ===== WARMUP STATS, PROFILE CARD & BACKUP SYNC =====
  private bindWarmupAndProfile(): void {
    this.deps.phase7.bindWarmupCompletionHandler((xp) => {
      const sum = this.warmupStats.recordCompletion(xp);
      this.refreshWarmupMasteryCard();
      return sum.totalXp;
    });
    this.warmupStats.subscribe(() => this.refreshWarmupMasteryCard());
    this.deps.phase5.analytics.subscribe(() => this.refreshWarmupMasteryCard());
    this.deps.overlays.profileModal.bindNextStepHandler((kind, songId) => {
      if (kind === 'warmup' || !songId) {
        this.deps.onOpenWarmup();
        return;
      }
      const target = this.deps.catalog.getById(songId);
      if (target) {
        this.deps.onSelectSong(target, false);
        this.deps.hud.showToast(`Loaded "${target.title}" — Tap Play!`, 2200);
      }
    });
    this.refreshWarmupMasteryCard();
  }

  public refreshWarmupMasteryCard(): void {
    const summary = buildWarmupMasterySummary({
      warmup: this.warmupStats.getSummary(),
      songs: this.deps.catalog.getAll(),
      masteryMap: this.deps.phase5.analytics.getData().songMastery,
      cloudScores: this.deps.getCloudScores(),
    });
    this.deps.overlays.profileModal.updateWarmupMastery(summary);
  }

  private getSongNotesForBackup: (() => import('../progress/songNotesStore').SongPracticeNotesMap) | null = null;
  private onSongNotesRestored: ((notes: import('../progress/songNotesStore').SongPracticeNotesMap) => void) | null = null;

  public bindSongNotesBackup(
    getNotes: () => import('../progress/songNotesStore').SongPracticeNotesMap,
    onRestored: (notes: import('../progress/songNotesStore').SongPracticeNotesMap) => void
  ): void {
    this.getSongNotesForBackup = getNotes;
    this.onSongNotesRestored = onRestored;
  }

  private bindBackupSync(): void {
    this.deps.phase5.bindBackupExtras(
      () => ({
        setlist: this.setlists.getData(),
        warmup: this.warmupStats.getData(),
        ...(this.getSongNotesForBackup ? { songNotes: this.getSongNotesForBackup() } : {}),
      }),
      (extras) => {
        if (extras.setlist) this.setlists.replaceFromBackup(extras.setlist);
        if (extras.warmup) this.warmupStats.replaceFromBackup(extras.warmup);
        if (extras.songNotes) this.onSongNotesRestored?.(extras.songNotes);
        this.refreshWarmupMasteryCard();
      }
    );
  }

  private esc(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
