// made by alienGraphs | Phase 4 unit tests for Web MIDI, daily streaks/badges, and Ear-Trainer
import { describe, expect, test } from 'bun:test';
import { parseMidiMessage, WebMidiInput } from '../src/audio/webMidiInput';
import {
  computeDailyStreak,
  evaluateUnlockedBadges,
  pruneDailyLog,
  shiftDateKey,
} from '../src/progress/practiceProgress';
import { EarTrainerEngine } from '../src/trainer/earTrainerEngine';

// ===== WEB MIDI PARSER & CONTROLLER =====
describe('Web MIDI Parser & CC64 Sustain', () => {
  test('parses Note On with velocity, velocity-0 Note Off, explicit Note Off, and CC64 sustain', () => {
    const on = parseMidiMessage(new Uint8Array([0x90, 60, 100]));
    expect(on.type).toBe('noteOn');
    if (on.type === 'noteOn') {
      expect(on.midi).toBe(60);
      expect(on.velocity).toBeCloseTo(100 / 127, 3);
    }

    const velZero = parseMidiMessage(new Uint8Array([0x90, 60, 0]));
    expect(velZero).toEqual({ type: 'noteOff', midi: 60, channel: 0 });

    const off = parseMidiMessage(new Uint8Array([0x82, 64, 64]));
    expect(off).toEqual({ type: 'noteOff', midi: 64, channel: 2 });

    const sustDown = parseMidiMessage(new Uint8Array([0xb0, 64, 127]));
    expect(sustDown).toEqual({ type: 'sustain', down: true, value: 127, channel: 0 });

    const sustUp = parseMidiMessage(new Uint8Array([0xb0, 64, 0]));
    expect(sustUp).toEqual({ type: 'sustain', down: false, value: 0, channel: 0 });

    // Out-of-piano-range note ignored
    expect(parseMidiMessage(new Uint8Array([0x90, 12, 90]))).toEqual({ type: 'other' });
  });

  test('tracks active MIDI keys and sustain pedal transitions in WebMidiInput', () => {
    const events: string[] = [];
    const midi = new WebMidiInput({
      onNoteOn: (m, v) => events.push(`on:${m}:${Math.round(v * 100)}`),
      onNoteOff: (m) => events.push(`off:${m}`),
      onSustainChange: (d) => events.push(`sust:${d ? '1' : '0'}`),
      onDevicesChanged: () => {},
    });

    midi.handleMidiMessage(new Uint8Array([0x90, 60, 127]));
    midi.handleMidiMessage(new Uint8Array([0xb0, 64, 127]));
    midi.handleMidiMessage(new Uint8Array([0x80, 60, 0]));
    midi.handleMidiMessage(new Uint8Array([0xb0, 64, 0]));

    expect(events).toEqual(['on:60:100', 'sust:1', 'off:60', 'sust:0']);
    expect(midi.getActiveMidis().size).toBe(0);
    expect(midi.isSustainDown()).toBe(false);
  });
});

// ===== DAILY PRACTICE STREAKS, GOALS & BADGES =====
describe('Daily Practice Streaks & Achievement Badges', () => {
  test('computes consecutive daily streaks, 28-day calendar, and prunes old entries', () => {
    const today = '2026-12-28';
    const log: Record<string, number> = {
      [shiftDateKey(today, -3)]: 20,
      [shiftDateKey(today, -2)]: 15,
      [shiftDateKey(today, -1)]: 18,
      [today]: 16,
      '2025-01-01': 30, // older than 60 days
    };

    const pruned = pruneDailyLog(log, today);
    expect(pruned['2025-01-01']).toBeUndefined();
    expect(pruned[today]).toBe(16);

    const summary = computeDailyStreak(pruned, 15, today);
    expect(summary.currentStreak).toBe(4);
    expect(summary.longestStreak).toBe(4);
    expect(summary.todayMinutes).toBe(16);
    expect(summary.goalMetToday).toBe(true);
    expect(summary.calendar.length).toBe(28);
    expect(summary.calendar[27].isToday).toBe(true);
    expect(summary.calendar[27].metGoal).toBe(true);
  });

  test('unlocks milestone badges deterministically without duplicates', () => {
    const first = evaluateUnlockedBadges([], {
      totalSessions: 1,
      bestNoteStreak: 55,
      bestAccuracy: 97,
      longestDailyStreak: 7,
      totalPracticeMinutes: 65,
      earTrainerSolved: 10,
      usedWebMidi: true,
    });
    expect(first.all).toContain('first_song');
    expect(first.all).toContain('streak_3');
    expect(first.all).toContain('streak_7');
    expect(first.all).toContain('practice_60');
    expect(first.all).toContain('accuracy_95');
    expect(first.all).toContain('combo_50');
    expect(first.all).toContain('midi_player');
    expect(first.all).toContain('ear_ace');

    const second = evaluateUnlockedBadges(first.all, {
      totalSessions: 2,
      bestNoteStreak: 55,
      bestAccuracy: 97,
      longestDailyStreak: 7,
      totalPracticeMinutes: 70,
      earTrainerSolved: 11,
      usedWebMidi: true,
    });
    expect(second.newlyUnlocked.length).toBe(0);
  });
});

// ===== INTERACTIVE EAR-TRAINER & SCALE/CHORD FLASH DRILL =====
describe('EarTrainerEngine (Note, Interval, Chord, Scale)', () => {
  test('evaluates single note echo with directional feedback', () => {
    const engine = new EarTrainerEngine(() => 0); // picks first item (C4 = 60)
    const ch = engine.setMode('note');
    expect(ch.targetMidis).toEqual([60]);

    const wrong = engine.evaluateInput(new Set([64]), [64]);
    expect(wrong.status).toBe('wrong');
    expect(wrong.feedback).toContain('lower');

    const right = engine.evaluateInput(new Set([60]), [60]);
    expect(right.status).toBe('correct');
    expect(engine.getStats().solved).toBe(1);
    expect(engine.getStats().streak).toBe(1);
  });

  test('evaluates chord flash drill across simultaneous or slightly arpeggiated notes', () => {
    const engine = new EarTrainerEngine(() => 0); // C Major triad [60, 64, 67]
    const ch = engine.setMode('chord');
    expect(ch.targetMidis).toEqual([60, 64, 67]);

    const p1 = engine.evaluateInput(new Set([60]), [60], 1000);
    expect(p1.status).toBe('progress');

    const p2 = engine.evaluateInput(new Set([60, 64]), [64], 1120);
    expect(p2.status).toBe('progress');

    const done = engine.evaluateInput(new Set([60, 64, 67]), [67], 1240);
    expect(done.status).toBe('correct');
    expect(engine.getStats().solved).toBe(1);
  });

  test('evaluates sequential scale flash drill note by note', () => {
    const engine = new EarTrainerEngine(() => 0); // C Major 5-finger [60, 62, 64, 65, 72? -> 67]
    const ch = engine.setMode('scale');
    expect(ch.targetMidis).toEqual([60, 62, 64, 65, 67]);

    for (let i = 0; i < ch.targetMidis.length - 1; i++) {
      const m = ch.targetMidis[i];
      const step = engine.evaluateInput(new Set([m]), [m]);
      expect(step.status).toBe('progress');
    }
    const last = ch.targetMidis[ch.targetMidis.length - 1];
    const finish = engine.evaluateInput(new Set([last]), [last]);
    expect(finish.status).toBe('correct');
  });
});
