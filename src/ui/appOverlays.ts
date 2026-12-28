// made by alienGraphs | Modal and overlay factory for Pianator main shell
import type { PianoSynth } from '../audio/pianoSynth';
import type { SongCatalog } from '../data/songCatalog';
import type { FreeModeRecorder } from '../engine/freeRecorder';
import type { SongTrack } from '../types/piano';
import { CalibrationModal } from './calibrationModal';
import { FingerLegendModal } from './fingerLegendModal';
import { ProfileModal } from './profileModal';
import { ScoreEditorView } from './scoreEditor';
import { SongLibraryModal } from './songLibraryModal';
import { buildLaunchGate, buildPortraitGuard } from './topHud';

// ===== OVERLAY BUNDLE =====
export interface AppOverlays {
  libraryModal: SongLibraryModal;
  legendModal: FingerLegendModal;
  calibrationModal: CalibrationModal;
  profileModal: ProfileModal;
  editorView: ScoreEditorView;
  launchGate: HTMLElement;
  portraitGuard: HTMLElement;
}

export function mountAppOverlays(
  root: HTMLElement,
  editorShell: HTMLElement,
  deps: {
    catalog: SongCatalog;
    recorder: FreeModeRecorder;
    synth: PianoSynth;
    onSelectSong: (song: SongTrack) => void;
    onEditCustom: (song: SongTrack) => void;
    onDeleteCustom: (id: string) => void;
    onImportTrack: (song: SongTrack) => void;
    onStartCal: () => void;
    onResetCal: () => void;
    onSensitivity: (v: number) => void;
    onCloseCal: () => void;
    onEditorBack: () => void;
    onEditorSaveAndPlay: (track: SongTrack) => void;
    onLaunchGate: (enableMic: boolean) => void;
    onPortraitOpenEditor: () => void;
    onProfileSignIn: () => Promise<void>;
    onProfileSignOut: () => Promise<void>;
    onProfileSyncCalibration: () => Promise<void>;
  }
): AppOverlays {
  const libraryModal = new SongLibraryModal(root, deps.catalog, {
    onSelect: deps.onSelectSong,
    onEditCustom: deps.onEditCustom,
    onDeleteCustom: deps.onDeleteCustom,
    onImportTrack: deps.onImportTrack,
  });

  const legendModal = new FingerLegendModal(root);

  const calibrationModal = new CalibrationModal(root, {
    onStartCal: deps.onStartCal,
    onResetCal: deps.onResetCal,
    onSensitivity: deps.onSensitivity,
    onClose: deps.onCloseCal,
  });

  const profileModal = new ProfileModal(root, {
    onSignIn: deps.onProfileSignIn,
    onSignOut: deps.onProfileSignOut,
    onSyncCalibration: deps.onProfileSyncCalibration,
  });

  const editorView = new ScoreEditorView(editorShell, deps.recorder, deps.synth, {
    onBack: deps.onEditorBack,
    onSaveAndPlay: deps.onEditorSaveAndPlay,
  });

  const launchGate = buildLaunchGate(
    () => deps.onLaunchGate(true),
    () => deps.onLaunchGate(false)
  );
  const portraitGuard = buildPortraitGuard(deps.onPortraitOpenEditor);
  root.append(launchGate, portraitGuard);

  return {
    libraryModal,
    legendModal,
    calibrationModal,
    profileModal,
    editorView,
    launchGate,
    portraitGuard,
  };
}
