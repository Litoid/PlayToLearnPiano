// made by alienGraphs | Phase 2 unit tests for 25+ catalog, MIDI importer, MusicXML importer, and auto fingering
import { describe, expect, test } from 'bun:test';
import { PUBLIC_DOMAIN_SONGS, SongCatalog } from '../src/data/songCatalog';
import { assignHandsAndFingers } from '../src/engine/handFingering';
import { parseMidiFile } from '../src/importers/midiImporter';
import { parseMusicXml } from '../src/importers/musicXmlImporter';

// ===== HELPER: SYNTHESIZE VALID STANDARD MIDI BINARY =====
function buildSimpleMidiBuffer(notes: Array<{ midi: number; deltaTicks: number; durTicks: number }>): ArrayBuffer {
  const trackBytes: number[] = [];
  // Tempo meta event: 120 BPM (500000 us/beat = 0x07A120)
  trackBytes.push(0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20);
  // Key signature meta event: G Major (1 sharp, major)
  trackBytes.push(0x00, 0xff, 0x59, 0x02, 0x01, 0x00);

  for (const n of notes) {
    trackBytes.push(n.deltaTicks & 0x7f, 0x90, n.midi, 0x64);
    trackBytes.push(n.durTicks & 0x7f, 0x80, n.midi, 0x00);
  }
  // End of track
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const totalLen = 14 + 8 + trackBytes.length;
  const buf = new ArrayBuffer(totalLen);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  // MThd header: format 0, 1 track, 96 tpq
  bytes.set([0x4d, 0x54, 0x68, 0x64], 0);
  view.setUint32(4, 6, false);
  view.setUint16(8, 0, false);
  view.setUint16(10, 1, false);
  view.setUint16(12, 96, false);

  // MTrk chunk
  bytes.set([0x4d, 0x54, 0x72, 0x6b], 14);
  view.setUint32(18, trackBytes.length, false);
  bytes.set(trackBytes, 22);
  return buf;
}

// ===== EXPANDED PUBLIC-DOMAIN CATALOG TESTS =====
describe('Expanded Public-Domain Piano Catalog', () => {
  test('contains at least 25 verified public-domain pieces across Classical, Folk, and Drills', () => {
    expect(PUBLIC_DOMAIN_SONGS.length).toBeGreaterThanOrEqual(25);
    const categories = new Set(PUBLIC_DOMAIN_SONGS.map((s) => s.category));
    expect(categories.has('Classical')).toBe(true);
    expect(categories.has('Folk')).toBe(true);
    expect(categories.has('Drills')).toBe(true);
  });

  test('every song has unique id, valid MIDI range 21-108, and verified 1-5 fingerings', () => {
    const ids = new Set<string>();
    for (const song of PUBLIC_DOMAIN_SONGS) {
      expect(ids.has(song.id)).toBe(false);
      ids.add(song.id);
      expect(song.notes.length).toBeGreaterThan(8);
      for (const n of song.notes) {
        expect(n.midi).toBeGreaterThanOrEqual(21);
        expect(n.midi).toBeLessThanOrEqual(108);
        expect(n.hand === 'L' || n.hand === 'R').toBe(true);
        expect(n.finger).toBeGreaterThanOrEqual(1);
        expect(n.finger).toBeLessThanOrEqual(5);
        expect(n.duration).toBeGreaterThan(0);
      }
    }
  });

  test('SongCatalog search and cloud custom track merge work cleanly', () => {
    const catalog = new SongCatalog();
    expect(catalog.search('Bach').length).toBeGreaterThanOrEqual(2);
    expect(catalog.search('', 'Drills').length).toBeGreaterThanOrEqual(6);
    catalog.replaceCustomTracks([
      {
        id: 'cloud_1',
        title: 'Cloud Etude',
        composer: 'You',
        category: 'My Recordings',
        bpm: 90,
        keySignature: 'C Major',
        sections: [{ label: 'Intro', startTime: 0 }],
        notes: [{ id: 'n1', midi: 60, startTime: 0, duration: 0.5, hand: 'R', finger: 1 }],
        isCustom: true,
      },
    ]);
    expect(catalog.getById('cloud_1')?.title).toBe('Cloud Etude');
  });
});

// ===== HAND SPLIT & FINGERING ENGINE TESTS =====
describe('Automatic Hand Split & 1-5 Fingering', () => {
  test('splits notes around Middle C and assigns ergonomic chord fingerings', () => {
    const notes = assignHandsAndFingers(
      [
        { midi: 48, startTime: 0, duration: 1 }, // C3 -> L
        { midi: 55, startTime: 0, duration: 1 }, // G3 -> L
        { midi: 60, startTime: 0, duration: 1 }, // C4 -> R
        { midi: 64, startTime: 0, duration: 1 }, // E4 -> R
        { midi: 67, startTime: 0, duration: 1 }, // G4 -> R
      ],
      'test'
    );
    const left = notes.filter((n) => n.hand === 'L');
    const right = notes.filter((n) => n.hand === 'R');
    expect(left.length).toBe(2);
    expect(right.length).toBe(3);
    expect(right.map((n) => n.finger)).toEqual([1, 3, 5]);
  });
});

// ===== MIDI IMPORTER TESTS =====
describe('Client-Side Standard MIDI (.mid) Importer', () => {
  test('parses binary .mid file with tempo, key signature, hand split, and 1-5 fingerings', () => {
    const midiBuf = buildSimpleMidiBuffer([
      { midi: 48, deltaTicks: 0, durTicks: 96 }, // C3 (L)
      { midi: 60, deltaTicks: 0, durTicks: 96 }, // C4 (R)
      { midi: 64, deltaTicks: 0, durTicks: 96 }, // E4 (R)
      { midi: 67, deltaTicks: 0, durTicks: 96 }, // G4 (R)
    ]);
    const track = parseMidiFile(midiBuf, 'Test_Piece.mid');
    expect(track.title).toBe('Test_Piece');
    expect(track.bpm).toBe(120);
    expect(track.keySignature).toBe('G Major');
    expect(track.notes.length).toBe(4);
    expect(track.notes[0].hand).toBe('L');
    expect(track.notes[1].hand).toBe('R');
    for (const n of track.notes) {
      expect(n.finger).toBeGreaterThanOrEqual(1);
      expect(n.finger).toBeLessThanOrEqual(5);
    }
  });
});

// ===== MUSICXML IMPORTER TESTS =====
describe('Client-Side MusicXML (.xml / .musicxml) Importer', () => {
  test('parses MusicXML with staff L/R split, chords, backup, and explicit fingerings', () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <work><work-title>Mini Prelude</work-title></work>
  <identification><creator type="composer">J. S. Test</creator></identification>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>0</fifths><mode>major</mode></key>
      </attributes>
      <direction><sound tempo="96"/></direction>
      <note>
        <pitch><step>C</step><octave>4</octave></pitch>
        <duration>2</duration>
        <staff>1</staff>
        <notations><technical><fingering>1</fingering></technical></notations>
      </note>
      <note>
        <chord/>
        <pitch><step>E</step><octave>4</octave></pitch>
        <duration>2</duration>
        <staff>1</staff>
        <notations><technical><fingering>3</fingering></technical></notations>
      </note>
      <backup><duration>2</duration></backup>
      <note>
        <pitch><step>C</step><octave>3</octave></pitch>
        <duration>4</duration>
        <staff>2</staff>
      </note>
    </measure>
  </part>
</score-partwise>`;

    const track = parseMusicXml(sampleXml, 'mini.musicxml');
    expect(track.title).toBe('Mini Prelude');
    expect(track.composer).toBe('J. S. Test');
    expect(track.bpm).toBe(96);
    expect(track.keySignature).toBe('C Major');
    expect(track.notes.length).toBe(3);

    const c3 = track.notes.find((n) => n.midi === 48);
    const c4 = track.notes.find((n) => n.midi === 60);
    const e4 = track.notes.find((n) => n.midi === 64);
    expect(c3?.hand).toBe('L');
    expect(c4?.hand).toBe('R');
    expect(c4?.finger).toBe(1);
    expect(e4?.finger).toBe(3);
    expect(c4?.startTime).toBe(e4?.startTime);
  });
});
