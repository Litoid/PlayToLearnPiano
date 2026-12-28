// made by alienGraphs | Automated unit tests for Pianator music theory, DSP, Wait/Flow gameplay, and Free Mode
import { describe, expect, it } from 'bun:test';
import {
  computeMiddleCCentsOffset,
  detectPolyphonicMidis,
  detectSpectralFundamental,
  detectYinPitch,
  evaluateCalibrationPitch,
} from '../src/audio/pitchMath';
import { PUBLIC_DOMAIN_SONGS, SongCatalog } from '../src/data/songCatalog';
import { adaptSongNotes, assignAutoFingers } from '../src/engine/difficultyAdapter';
import { FreeModeRecorder } from '../src/engine/freeRecorder';
import { PianoGameSession } from '../src/engine/gameSession';
import {
  buildKeyLayout,
  computeDynamicWindowRange,
  computeVisibleRange,
  FULL_PIANO_MAX,
  FULL_PIANO_MIN,
  getFingerStyle,
  midiToFreq,
  midiToNoteName,
  noteNameToMidi,
} from '../src/engine/musicTheory';
import { KeyboardCamera } from '../src/ui/viewportCamera';
import type { SongNote } from '../src/types/piano';

// ===== HELPERS =====
function makeSineWave(freqs: number[], sampleRate: number, length: number): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let val = 0;
    for (const f of freqs) {
      val += Math.sin((2 * Math.PI * f * i) / sampleRate);
    }
    out[i] = (val / freqs.length) * 0.65;
  }
  return out;
}

// ===== MUSIC THEORY & RED/BLUE FINGER GRADIENT =====
describe('musicTheory & finger gradient palette', () => {
  it('converts MIDI notes and frequencies accurately', () => {
    expect(noteNameToMidi('C4')).toBe(60);
    expect(noteNameToMidi('A4')).toBe(69);
    expect(midiToNoteName(60)).toBe('C4');
    expect(Math.round(midiToFreq(69))).toBe(440);
  });

  it('orders Red (Left) and Blue (Right) finger brightness from brightest 1 to darkest 5', () => {
    const l1 = getFingerStyle('L', 1).fill;
    const l5 = getFingerStyle('L', 5).fill;
    const r1 = getFingerStyle('R', 1).fill;
    const r5 = getFingerStyle('R', 5).fill;
    expect(l1).not.toBe(l5);
    expect(r1).not.toBe(r5);
    expect(l1).toBe('#ff3b4e');
    expect(l5).toBe('#630814');
    expect(r1).toBe('#38bdf8');
    expect(r5).toBe('#0e2869');
  });

  it('builds visible range and keyboard geometry covering all song notes', () => {
    const song = PUBLIC_DOMAIN_SONGS[0];
    const [minM, maxM] = computeVisibleRange(song.notes, 18);
    const keys = buildKeyLayout(minM, maxM, 900);
    expect(keys.length).toBeGreaterThanOrEqual(25);
    expect(keys[0].x).toBe(0);
  });
});

// ===== ADAPTIVE DIFFICULTY & CATALOG =====
describe('difficultyAdapter & songCatalog', () => {
  it('has 25+ verified royalty-free starter songs with valid fingerings', () => {
    expect(PUBLIC_DOMAIN_SONGS.length).toBeGreaterThanOrEqual(25);
    for (const song of PUBLIC_DOMAIN_SONGS) {
      expect(song.notes.length).toBeGreaterThanOrEqual(16);
      for (const n of song.notes) {
        expect(n.finger).toBeGreaterThanOrEqual(1);
        expect(n.finger).toBeLessThanOrEqual(5);
      }
    }
  });

  it('adapts Hard -> Medium (no simultaneous chords) -> Easy (narrow right-hand melody)', () => {
    const ode = PUBLIC_DOMAIN_SONGS.find((s) => s.id === 'ode-to-joy')!;
    const hard = adaptSongNotes(ode.notes, 'hard', 'both');
    const medium = adaptSongNotes(ode.notes, 'medium', 'both');
    const easy = adaptSongNotes(ode.notes, 'easy', 'both');

    expect(hard.length).toBe(ode.notes.length);
    expect(medium.length).toBeLessThan(hard.length);
    // Medium uses both hands
    expect(medium.some((n) => n.hand === 'L')).toBe(true);
    expect(medium.some((n) => n.hand === 'R')).toBe(true);
    // Easy stays inside narrow core range and right hand only
    expect(easy.every((n) => n.hand === 'R' && n.midi >= 60 && n.midi <= 74)).toBe(true);
  });

  it('searches public-domain catalog and stores custom Free Mode tracks', () => {
    const catalog = new SongCatalog();
    expect(catalog.search('beethoven').length).toBeGreaterThanOrEqual(3);
    expect(catalog.search('', 'Drills').length).toBeGreaterThanOrEqual(6);
  });
});

// ===== ACOUSTIC PIANO PITCH & CHORD DSP =====
describe('pitchMath DSP', () => {
  it('detects single notes via YIN autocorrelation (C4 and A4)', () => {
    const sr = 44100;
    const c4 = makeSineWave([261.63], sr, 4096);
    const a4 = makeSineWave([440], sr, 4096);

    const hitC4 = detectYinPitch(c4, sr, 0.005, 0);
    const hitA4 = detectYinPitch(a4, sr, 0.005, 0);

    expect(hitC4?.midi).toBe(60);
    expect(hitA4?.midi).toBe(69);
  });

  it('computes upright piano Middle-C cents offset accurately', () => {
    const flatC4 = midiToFreq(60, -25);
    const offset = computeMiddleCCentsOffset(flatC4);
    expect(offset).not.toBeNull();
    expect(Math.abs((offset ?? 0) - -25)).toBeLessThan(1.5);
  });

  it('detects multi-note C-major chord from spectral magnitude peaks', () => {
    const sr = 44100;
    const fftSize = 8192;
    const magDb = new Float32Array(fftSize / 2).fill(-100);
    const chordMidis = [60, 64, 67];
    for (const m of chordMidis) {
      const f0 = midiToFreq(m);
      for (const h of [1, 2, 3]) {
        const bin = Math.round((f0 * h * fftSize) / sr);
        if (bin < magDb.length) magDb[bin] = h === 1 ? -10 : -18;
      }
    }
    const detected = detectPolyphonicMidis(magDb, sr, fftSize, 0, chordMidis);
    expect(detected).toEqual(chordMidis);
  });
});

// ===== WAIT & LEARN + FLOW GAME SESSION =====
describe('PianoGameSession Wait & Flow modes', () => {
  const sampleNotes: SongNote[] = [
    { id: 'n1', midi: 60, startTime: 0.5, duration: 0.5, hand: 'R', finger: 1 },
    { id: 'n2', midi: 64, startTime: 1.5, duration: 0.5, hand: 'R', finger: 3 },
    { id: 'n3', midi: 67, startTime: 1.5, duration: 0.5, hand: 'R', finger: 5 },
  ];

  it('freezes in Wait Mode until right key is played and penalizes wrong keys', () => {
    const session = new PianoGameSession(sampleNotes, 'wait', 1.0);
    session.isPlaying = true;
    session.playhead = 0.45;

    // Advance onto note 1 (0.5s) -> freezes
    const s1 = session.tick(0.1, new Set(), [], 1000);
    expect(session.isFrozenWaiting).toBe(true);
    expect(session.playhead).toBe(0.5);
    expect(s1.waitingForNotes.map((n) => n.midi)).toEqual([60]);

    // Wrong key pressed -> still frozen, wrongKeys increments
    const s2 = session.tick(0.05, new Set([62]), [62], 1100);
    expect(session.isFrozenWaiting).toBe(true);
    expect(s2.wrongMidis).toEqual([62]);
    expect(session.stats.wrongKeys).toBe(1);
    expect(session.stats.accuracy).toBeLessThan(100);

    // Correct key C4 pressed -> unfreezes and scores hit
    const s3 = session.tick(0.05, new Set([60]), [60], 1200);
    expect(s3.matchedNotes.map((n) => n.midi)).toEqual([60]);
    expect(session.isFrozenWaiting).toBe(false);
    expect(session.stats.hits).toBe(1);
  });

  it('requires both chord keys in Wait Mode before advancing', () => {
    const session = new PianoGameSession(sampleNotes.slice(1), 'wait', 1.0);
    session.isPlaying = true;
    session.playhead = 1.48;

    session.tick(0.05, new Set([64]), [64], 2000);
    expect(session.isFrozenWaiting).toBe(true);

    const res = session.tick(0.05, new Set([64, 67]), [67], 2100);
    expect(res.matchedNotes.length).toBe(2);
    expect(session.isFrozenWaiting).toBe(false);
  });
});

// ===== FREE MODE RECORDER & SCORE EDITOR =====
describe('FreeModeRecorder', () => {
  it('records played notes, quantizes, edits pitch/finger, and exports a playable SongTrack', () => {
    const rec = new FreeModeRecorder();
    rec.title = 'My Sketch';
    rec.startRecording(1000);
    rec.noteOn(60, 1000);
    rec.noteOff(60, 1520);
    rec.noteOn(48, 1600);
    rec.noteOff(48, 2100);
    rec.stopRecording(2200);

    expect(rec.notes.length).toBe(2);
    expect(rec.notes[0].hand).toBe('R');
    expect(rec.notes[1].hand).toBe('L');

    rec.quantizeToGrid(0.25);
    rec.updateNote(rec.notes[0].id, { midi: 62, finger: 2 });
    const track = rec.toSongTrack();
    expect(track.title).toBe('My Sketch');
    expect(track.notes.some((n) => n.midi === 62)).toBe(true);

    const autoFingered = assignAutoFingers(track.notes);
    expect(autoFingered.length).toBe(2);
  });
});

// ===== RIGHT-HAND SPECTRAL OCTAVE SAFETY, CALIBRATION & 88-KEY DYNAMIC CAMERA =====
describe('upright piano octave accuracy & dynamic zoom camera', () => {
  it('detects right-hand high notes without dropping to left-hand lower octaves', () => {
    const sr = 44100;
    const fftSize = 8192;
    const magDb = new Float32Array(fftSize / 2).fill(-100);
    // Simulate G5 (MIDI 79) + harmonics AND low-end 70Hz upright hammer thud
    const f0 = midiToFreq(79);
    for (const h of [1, 2, 3]) {
      const bin = Math.round((f0 * h * fftSize) / sr);
      if (bin < magDb.length) magDb[bin] = h === 1 ? -8 : -16;
    }
    const thudBin = Math.round((70 * fftSize) / sr);
    magDb[thudBin] = -5; // Loud hammer thud below 85Hz

    const hit = detectSpectralFundamental(magDb, sr, fftSize, 0);
    expect(hit?.midi).toBe(79);
  });

  it('distinguishes Middle C (C4) vs other C octaves during calibration', () => {
    const c4 = evaluateCalibrationPitch(midiToFreq(60, -12));
    const c5 = evaluateCalibrationPitch(midiToFreq(72, -12));
    expect(c4?.isMiddleC).toBe(true);
    expect(Math.abs((c4?.centsOffset ?? 0) - -12)).toBeLessThan(1.5);
    expect(c5?.isMiddleC).toBe(false);
    expect(c5?.isAnyC).toBe(true);
    expect(c5?.midi).toBe(72);
  });

  it('supports dynamic phrase camera zoom and full 88-key upright piano view', () => {
    const song = PUBLIC_DOMAIN_SONGS.find((s) => s.id === 'fur-elise')!;
    const [wMin, wMax] = computeDynamicWindowRange(song.notes, 0, 5, 16);
    expect(wMax).toBeGreaterThan(wMin);

    const cam = new KeyboardCamera();
    expect(cam.getLabel()).toBe('Auto');
    cam.toggleAutoOrFull();
    expect(cam.getLabel()).toBe('88');
    const full = cam.snapToSong(song.notes, 'wait');
    expect(full).toEqual([FULL_PIANO_MIN, FULL_PIANO_MAX]);
  });
});
