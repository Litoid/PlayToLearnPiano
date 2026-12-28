// made by alienGraphs | Zero-dependency client-side Standard MIDI (.mid) parser with auto hand split and fingering
import { assignHandsAndFingers, generateAutoSections, type RawImportedNote } from '../engine/handFingering';
import type { Hand, SongTrack } from '../types/piano';

// ===== MIDI CONSTANTS =====
const MAJOR_KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR_KEYS = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];

interface TempoEvent {
  tick: number;
  usPerBeat: number;
}

interface RawTickNote {
  midi: number;
  startTick: number;
  endTick: number;
  trackIdx: number;
}

// ===== BINARY READER =====
class MidiReader {
  private view: DataView;
  public pos = 0;

  constructor(buf: ArrayBuffer) {
    this.view = new DataView(buf);
  }

  public get length(): number {
    return this.view.byteLength;
  }

  public readU8(): number {
    return this.view.getUint8(this.pos++);
  }

  public readU16(): number {
    const val = this.view.getUint16(this.pos, false);
    this.pos += 2;
    return val;
  }

  public readU32(): number {
    const val = this.view.getUint32(this.pos, false);
    this.pos += 4;
    return val;
  }

  public readAscii(len: number): string {
    let out = '';
    for (let i = 0; i < len && this.pos < this.length; i++) {
      out += String.fromCharCode(this.readU8());
    }
    return out;
  }

  public readVlq(): number {
    let value = 0;
    for (let i = 0; i < 4 && this.pos < this.length; i++) {
      const b = this.readU8();
      value = (value << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return value;
  }
}

// ===== TICK TO SECOND CONVERTER =====
function ticksToSeconds(tick: number, tpq: number, tempos: TempoEvent[]): number {
  let sec = 0;
  let prevTick = 0;
  let usPerBeat = 500000; // default 120 BPM

  for (const ev of tempos) {
    if (ev.tick >= tick) break;
    sec += ((ev.tick - prevTick) / tpq) * (usPerBeat / 1_000_000);
    prevTick = ev.tick;
    usPerBeat = ev.usPerBeat;
  }
  sec += ((tick - prevTick) / tpq) * (usPerBeat / 1_000_000);
  return sec;
}

// ===== MAIN MIDI PARSER =====
export function parseMidiFile(buffer: ArrayBuffer, fileName = 'Imported MIDI'): SongTrack {
  const reader = new MidiReader(buffer);
  if (reader.length < 14 || reader.readAscii(4) !== 'MThd') {
    throw new Error('Invalid MIDI file: missing MThd header.');
  }

  const headerLen = reader.readU32();
  const format = reader.readU16();
  const trackCount = reader.readU16();
  const division = reader.readU16();
  if (headerLen > 6) reader.pos += headerLen - 6;
  if ((division & 0x8000) !== 0) {
    throw new Error('SMPTE timecode MIDI files are not supported.');
  }
  const tpq = Math.max(1, division);

  const tempos: TempoEvent[] = [];
  const rawNotes: RawTickNote[] = [];
  let keySignature = 'C Major';
  let discoveredTitle = '';

  for (let t = 0; t < trackCount && reader.pos + 8 <= reader.length; t++) {
    const chunkId = reader.readAscii(4);
    const chunkLen = reader.readU32();
    const chunkEnd = Math.min(reader.length, reader.pos + chunkLen);

    if (chunkId !== 'MTrk') {
      reader.pos = chunkEnd;
      continue;
    }

    let absTick = 0;
    let runningStatus = 0;
    const active = new Map<string, { midi: number; startTick: number }>();

    while (reader.pos < chunkEnd) {
      absTick += reader.readVlq();
      if (reader.pos >= chunkEnd) break;

      let status = reader.readU8();
      if (status < 0x80) {
        reader.pos--;
        status = runningStatus;
      } else if (status < 0xf0) {
        runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = reader.readU8();
        const metaLen = reader.readVlq();
        const metaEnd = Math.min(chunkEnd, reader.pos + metaLen);
        if (metaType === 0x51 && metaLen === 3) {
          const us = (reader.readU8() << 16) | (reader.readU8() << 8) | reader.readU8();
          if (us > 0) tempos.push({ tick: absTick, usPerBeat: us });
        } else if (metaType === 0x59 && metaLen === 2) {
          const sfRaw = reader.readU8();
          const sf = sfRaw > 127 ? sfRaw - 256 : sfRaw;
          const mi = reader.readU8();
          const idx = Math.max(0, Math.min(14, sf + 7));
          keySignature = mi === 1 ? `${MINOR_KEYS[idx]} Minor` : `${MAJOR_KEYS[idx]} Major`;
        } else if (metaType === 0x03 && !discoveredTitle && metaLen > 0) {
          const txt = reader.readAscii(metaLen).trim();
          if (txt.length >= 2) discoveredTitle = txt;
        }
        reader.pos = metaEnd;
      } else if (status === 0xf0 || status === 0xf7) {
        const syxLen = reader.readVlq();
        reader.pos = Math.min(chunkEnd, reader.pos + syxLen);
      } else {
        const cmd = status & 0xf0;
        const ch = status & 0x0f;
        if (cmd === 0x90 || cmd === 0x80) {
          const midi = reader.readU8();
          const vel = reader.readU8();
          const key = `${ch}:${midi}`;
          const isOn = cmd === 0x90 && vel > 0;
          if (ch !== 9) {
            // Skip GM percussion channel 10 (0-indexed 9)
            if (isOn) {
              if (active.has(key)) {
                const prev = active.get(key)!;
                rawNotes.push({ midi: prev.midi, startTick: prev.startTick, endTick: absTick, trackIdx: t });
              }
              active.set(key, { midi, startTick: absTick });
            } else if (active.has(key)) {
              const prev = active.get(key)!;
              rawNotes.push({ midi: prev.midi, startTick: prev.startTick, endTick: Math.max(prev.startTick + 1, absTick), trackIdx: t });
              active.delete(key);
            }
          }
        } else if (cmd === 0xc0 || cmd === 0xd0) {
          reader.pos += 1;
        } else {
          reader.pos += 2;
        }
      }
    }

    for (const prev of active.values()) {
      rawNotes.push({ midi: prev.midi, startTick: prev.startTick, endTick: prev.startTick + tpq, trackIdx: t });
    }
    reader.pos = chunkEnd;
  }

  if (rawNotes.length === 0) {
    throw new Error('No playable piano notes found in this MIDI file.');
  }

  tempos.sort((a, b) => a.tick - b.tick);
  const firstBpm = tempos.length > 0 ? Math.round(60_000_000 / tempos[0].usPerBeat) : 120;
  const bpm = Math.max(40, Math.min(240, firstBpm));

  // If Format 1 has 2 distinct note tracks (e.g. Right Hand & Left Hand), use average pitch to assign hand hints
  const trackMidis = new Map<number, number[]>();
  for (const n of rawNotes) {
    const arr = trackMidis.get(n.trackIdx) ?? [];
    arr.push(n.midi);
    trackMidis.set(n.trackIdx, arr);
  }
  const trackHandMap = new Map<number, Hand>();
  if (format === 1 && trackMidis.size === 2) {
    const entries = [...trackMidis.entries()].map(([idx, arr]) => ({
      idx,
      avg: arr.reduce((a, b) => a + b, 0) / arr.length,
    }));
    entries.sort((a, b) => a.avg - b.avg);
    if (entries[1].avg - entries[0].avg >= 5) {
      trackHandMap.set(entries[0].idx, 'L');
      trackHandMap.set(entries[1].idx, 'R');
    }
  }

  const imported: RawImportedNote[] = rawNotes.map((n) => {
    const startSec = ticksToSeconds(n.startTick, tpq, tempos);
    const endSec = ticksToSeconds(n.endTick, tpq, tempos);
    return {
      midi: n.midi,
      startTime: startSec,
      duration: Math.max(0.14, endSec - startSec),
      handHint: trackHandMap.get(n.trackIdx),
    };
  });

  const cleanName = fileName.replace(/\.(mid|midi)$/i, '').trim() || discoveredTitle || 'Imported MIDI';
  const id = `midi_${Date.now().toString(36)}`;
  const notes = assignHandsAndFingers(imported, id);

  return {
    id,
    title: cleanName.slice(0, 120),
    composer: 'Imported MIDI',
    category: 'My Recordings',
    bpm,
    keySignature,
    sections: generateAutoSections(notes, bpm),
    notes,
    isCustom: true,
  };
}
