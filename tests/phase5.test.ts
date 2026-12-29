// made by alienGraphs | Phase 5 unit tests for Metronome/Count-In, Grand Tone presets, Sight-Reading Quiz & Chord Progressions
import { describe, expect, test } from 'bun:test';
import { MetronomeEngine } from '../src/audio/metronomeEngine';
import { PianoSynth, VOICE_PRESETS } from '../src/audio/pianoSynth';
import { ChordProgressionEngine, SightReadingQuizEngine } from '../src/trainer/sightAndProgressionEngine';

// ===== METRONOME & 4-BEAT COUNT-IN =====
describe('MetronomeEngine & 4-Beat Count-In', () => {
  test('computes BPM-synced intervals and runs 4-beat accented count-in', () => {
    const metro = new MetronomeEngine();
    metro.setEnabled(true);
    expect(metro.setTempo(120, 1.0)).toBe(120);
    expect(metro.getBeatIntervalSec()).toBeCloseTo(0.5, 4);

    const b1 = metro.startCountIn(120, 1.0);
    expect(b1.click).toBe(true);
    expect(b1.accent).toBe(true);
    expect(b1.countInBeat).toBe(1);
    expect(metro.isCountingIn()).toBe(true);

    const b2 = metro.tick(0.5, false, false, 120, 1.0);
    expect(b2.click).toBe(true);
    expect(b2.accent).toBe(false);
    expect(b2.countInBeat).toBe(2);

    const b3 = metro.tick(0.5, false, false, 120, 1.0);
    expect(b3.countInBeat).toBe(3);

    const b4 = metro.tick(0.5, false, false, 120, 1.0);
    expect(b4.countInBeat).toBe(4);
    expect(b4.countInFinished).toBe(false);

    const done = metro.tick(0.5, false, false, 120, 1.0);
    expect(done.countInFinished).toBe(true);
    expect(done.accent).toBe(true);
    expect(metro.isCountingIn()).toBe(false);
  });

  test('fires accented downbeats every 4 beats and pauses while frozen in Wait mode', () => {
    const metro = new MetronomeEngine();
    metro.setEnabled(true);

    const first = metro.tick(0.016, true, false, 120, 1.0);
    expect(first.click).toBe(true);
    expect(first.accent).toBe(true);
    expect(first.beatInBar).toBe(1);

    // Frozen waiting should not click
    const frozen = metro.tick(0.6, true, true, 120, 1.0);
    expect(frozen.click).toBe(false);

    // Resume playback: beats 2, 3, 4, then accented beat 1
    expect(metro.tick(0.5, true, false, 120, 1.0).beatInBar).toBe(2);
    expect(metro.tick(0.5, true, false, 120, 1.0).beatInBar).toBe(3);
    expect(metro.tick(0.5, true, false, 120, 1.0).beatInBar).toBe(4);
    const bar2Beat1 = metro.tick(0.5, true, false, 120, 1.0);
    expect(bar2Beat1.beatInBar).toBe(1);
    expect(bar2Beat1.accent).toBe(true);
  });
});

// ===== ACOUSTIC GRAND TONE PRESETS =====
describe('PianoSynth Voice Presets', () => {
  test('provides Grand, Upright, and Electric Piano presets with harmonic & hammer specs', () => {
    expect(VOICE_PRESETS.grand.harmonics.length).toBeGreaterThanOrEqual(4);
    expect(VOICE_PRESETS.grand.hammerGain).toBeGreaterThan(0);
    expect(VOICE_PRESETS.upright.label).toBe('Upright');
    expect(VOICE_PRESETS.electric.tineGain).toBeGreaterThan(0);

    const synth = new PianoSynth();
    expect(synth.getVoicePreset()).toBe('grand');
    synth.setVoicePreset('electric');
    expect(synth.getVoicePreset()).toBe('electric');
    synth.setVoicePreset('upright');
    expect(synth.getVoicePreset()).toBe('upright');
  });
});

// ===== GRAND STAFF SIGHT-READING FLASH QUIZ =====
describe('SightReadingQuizEngine', () => {
  test('scores single-note sight-reading accuracy and response speed', () => {
    const quiz = new SightReadingQuizEngine(() => 0); // picks treble C4 (60)
    const card = quiz.setKind('notes', 1000);
    expect(card.isTriad).toBe(false);
    expect(card.clef).toBe('treble');
    expect(card.targetMidis).toEqual([60]);

    const wrong = quiz.evaluateInput(new Set([65]), [65], 1400);
    expect(wrong.status).toBe('wrong');
    expect(wrong.feedback).toContain('lower');

    const hit = quiz.evaluateInput(new Set([60]), [60], 1850);
    expect(hit.status).toBe('correct');
    expect(hit.responseMs).toBe(850);
    expect(hit.speedRating).toBe('Lightning');
    expect(quiz.getStats().solved).toBe(1);
    expect(quiz.getStats().avgResponseMs).toBe(850);
    expect(quiz.getStats().accuracy).toBe(50);
  });

  test('evaluates triad sight-reading flash card across rolled notes', () => {
    const quiz = new SightReadingQuizEngine(() => 0); // picks treble C Major [60, 64, 67]
    const card = quiz.setKind('triads', 2000);
    expect(card.isTriad).toBe(true);
    expect(card.targetMidis).toEqual([60, 64, 67]);

    expect(quiz.evaluateInput(new Set([60]), [60], 2300).status).toBe('progress');
    expect(quiz.evaluateInput(new Set([60, 64]), [64], 2450).status).toBe('progress');
    const done = quiz.evaluateInput(new Set([60, 64, 67]), [67], 2600);
    expect(done.status).toBe('correct');
    expect(done.responseMs).toBe(600);
  });
});

// ===== CHORD PROGRESSION TRAINER =====
describe('ChordProgressionEngine (I-V-vi-IV & ii-V-I)', () => {
  test('walks through I-V-vi-IV accepting inversions/octaves and completes progression', () => {
    const engine = new ChordProgressionEngine();
    const prog = engine.nextChallenge();
    expect(prog.name).toContain('I – V – vi – IV');
    expect(prog.steps.length).toBe(4);

    // Step 1: C Major in 1st inversion (E4-G4-C5 = 64, 67, 72)
    const s1 = engine.evaluateInput(new Set([64, 67, 72]), [64, 67, 72], 1000);
    expect(s1.status).toBe('chord_done');

    // Step 2: G Major (55, 59, 62)
    const s2 = engine.evaluateInput(new Set([55, 59, 62]), [55, 59, 62], 1500);
    expect(s2.status).toBe('chord_done');

    // Step 3: A Minor (57, 60, 64)
    const s3 = engine.evaluateInput(new Set([57, 60, 64]), [57, 60, 64], 2000);
    expect(s3.status).toBe('chord_done');

    // Step 4: F Major (53, 57, 60) -> progression complete
    const s4 = engine.evaluateInput(new Set([53, 57, 60]), [53, 57, 60], 2500);
    expect(s4.status).toBe('correct');
    expect(engine.getStats().completed).toBe(1);
    expect(engine.getStats().chordsSolved).toBe(4);
  });

  test('includes ii-V-I jazz/classical cadence in progression rotation', () => {
    const engine = new ChordProgressionEngine();
    const names = [1, 2, 3, 4].map(() => engine.nextChallenge().name);
    expect(names.some((n) => n.includes('ii – V – I'))).toBe(true);
  });
});
