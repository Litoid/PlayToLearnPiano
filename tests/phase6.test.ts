// made by alienGraphs | Phase 6 unit tests for Concert Hall Reverb, velocity dynamics, mastery stars, analytics, and JSON backup
import { describe, expect, it } from 'bun:test';
import {
  clampToneMix,
  computeVelocityCurve,
  DEFAULT_TONE_MIX,
  generateImpulseSamples,
} from '../src/audio/concertReverb';
import { PianoSynth } from '../src/audio/pianoSynth';
import {
  buildBackupJson,
  computeMasteryStars,
  computeSightSpeedTrend,
  computeWeakNotes,
  parseAndValidateBackupJson,
  PracticeAnalyticsStore,
} from '../src/progress/practiceAnalytics';
import { PracticeProgressStore } from '../src/progress/practiceProgress';

// ===== CONCERT HALL REVERB & VELOCITY DYNAMICS =====
describe('Concert Hall Reverb & Tone Mix', () => {
  it('generates decaying stereo impulse response samples with early reflections', () => {
    const { left, right } = generateImpulseSamples(44100, 1.5, 2.5);
    expect(left.length).toBe(Math.floor(44100 * 1.5));
    expect(right.length).toBe(left.length);

    let earlyEnergy = 0;
    let tailEnergy = 0;
    for (let i = 0; i < 4410; i++) earlyEnergy += left[i] * left[i];
    for (let i = left.length - 4410; i < left.length; i++) tailEnergy += left[i] * left[i];
    expect(earlyEnergy).toBeGreaterThan(0.05);
    expect(earlyEnergy).toBeGreaterThan(tailEnergy * 50);

    // Stereo channels should be decorrelated (not identical)
    let diff = 0;
    for (let i = 1000; i < 3000; i++) diff += Math.abs(left[i] - right[i]);
    expect(diff).toBeGreaterThan(1);
  });

  it('clamps tone mix controls safely within bounds', () => {
    const mix = clampToneMix({ reverbEnabled: false, reverbMix: 2.5, brightness: 0.1, volume: -4 }, DEFAULT_TONE_MIX);
    expect(mix.reverbEnabled).toBe(false);
    expect(mix.reverbMix).toBe(0.85);
    expect(mix.brightness).toBe(0.5);
    expect(mix.volume).toBe(0.1);
  });

  it('maps raw velocity through a monotonic musical dynamics curve', () => {
    const pp = computeVelocityCurve(0.15);
    const mf = computeVelocityCurve(0.55);
    const ff = computeVelocityCurve(1.0);
    expect(pp).toBeGreaterThanOrEqual(0.08);
    expect(mf).toBeGreaterThan(pp);
    expect(ff).toBeCloseTo(1.0, 2);
  });

  it('notifies sustain listeners and updates tone mix on PianoSynth', () => {
    const synth = new PianoSynth();
    const states: boolean[] = [];
    const unsub = synth.onSustainChange((down) => states.push(down));
    synth.setSustain(true);
    synth.setSustain(true);
    synth.setSustain(false);
    unsub();
    expect(states).toEqual([true, false]);

    const updated = synth.setToneMix({ reverbEnabled: true, reverbMix: 0.4, brightness: 1.25, volume: 0.9 });
    expect(updated.reverbMix).toBe(0.4);
    expect(updated.brightness).toBe(1.25);
    expect(updated.volume).toBe(0.9);
  });
});

// ===== SONG MASTERY STARS & PRACTICE ANALYTICS =====
describe('Song Mastery Stars & Weak-Note / Sight Trends', () => {
  it('awards 1-3 mastery stars based on accuracy and difficulty', () => {
    expect(computeMasteryStars(50, 'easy')).toBe(0);
    expect(computeMasteryStars(70, 'easy')).toBe(1);
    expect(computeMasteryStars(98, 'easy')).toBe(2);
    expect(computeMasteryStars(85, 'medium')).toBe(2);
    expect(computeMasteryStars(96, 'medium')).toBe(3);
    expect(computeMasteryStars(91, 'hard')).toBe(3);
  });

  it('ranks top weak notes by miss count and miss rate', () => {
    const weak = computeWeakNotes(
      {
        '60': { hits: 20, misses: 0 },
        '66': { hits: 4, misses: 6 },
        '70': { hits: 10, misses: 3 },
        '53': { hits: 1, misses: 6 },
      },
      3
    );
    expect(weak.length).toBe(3);
    expect(weak[0].noteName).toBe('F3');
    expect(weak[1].noteName).toBe('F#4');
    expect(weak[2].noteName).toBe('A#4');
  });

  it('computes sight-reading speed average, best, and improving delta', () => {
    const trend = computeSightSpeedTrend([
      { timestamp: '2026-12-28T00:00:00Z', responseMs: 1800, isTriad: false, correct: true },
      { timestamp: '2026-12-28T00:01:00Z', responseMs: 1600, isTriad: false, correct: true },
      { timestamp: '2026-12-28T00:02:00Z', responseMs: 1100, isTriad: false, correct: true },
      { timestamp: '2026-12-28T00:03:00Z', responseMs: 900, isTriad: true, correct: true },
      { timestamp: '2026-12-28T00:04:00Z', responseMs: 2500, isTriad: true, correct: false },
    ]);
    expect(trend.sampleCount).toBe(4);
    expect(trend.avgMs).toBe(1350);
    expect(trend.bestMs).toBe(900);
    expect(trend.deltaMs).toBe(-700);
  });
});

// ===== JSON BACKUP EXPORT & RESTORE =====
describe('JSON Backup Export & Restore', () => {
  it('exports and restores practice progress and analytics round-trip', () => {
    const progressA = new PracticeProgressStore();
    progressA.setDailyGoal(20);
    progressA.addMinutes(25, '2026-12-28');

    const analyticsA = new PracticeAnalyticsStore();
    analyticsA.recordSongCompletion('fur-elise', 'Fur Elise', 96, 4200, 'hard');
    analyticsA.recordNoteOutcome(66, false);
    analyticsA.recordSightSample(950, false, true);

    const json = buildBackupJson(progressA.getData(), analyticsA.getData());
    const parsed = parseAndValidateBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.progress.dailyGoalMinutes).toBe(20);
    expect(parsed.analytics.songMastery['fur-elise'].stars).toBe(3);

    const progressB = new PracticeProgressStore();
    const analyticsB = new PracticeAnalyticsStore();
    const restored = analyticsB.restoreBackup(json, progressB);
    expect(restored.ok).toBe(true);
    expect(progressB.getData().dailyGoalMinutes).toBe(20);
    expect(analyticsB.getData().songMastery['fur-elise'].bestAccuracy).toBe(96);
  });

  it('rejects invalid or unrecognized JSON backup payloads', () => {
    expect(parseAndValidateBackupJson('{not json').ok).toBe(false);
    expect(parseAndValidateBackupJson(JSON.stringify({ app: 'other', version: 1 })).ok).toBe(false);
  });
});
