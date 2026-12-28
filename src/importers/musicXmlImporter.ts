// made by alienGraphs | Client-side MusicXML (.xml / .musicxml) parser with staff hand split and 1-5 fingering
import { assignHandsAndFingers, generateAutoSections, type RawImportedNote } from '../engine/handFingering';
import type { FingerNumber, Hand, SongTrack } from '../types/piano';

// ===== PITCH & KEY MAPS =====
const STEP_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FIFTHS_TO_MAJOR = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const FIFTHS_TO_MINOR = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];

function tagText(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'i');
  const m = xml.match(re);
  return m ? m[1].trim() : null;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

// ===== MUSICXML PARSER =====
export function parseMusicXml(xmlText: string, fileName = 'Imported MusicXML'): SongTrack {
  if (!xmlText.includes('<score-partwise') && !xmlText.includes('<measure')) {
    throw new Error('Invalid MusicXML file: expected score-partwise document with measures.');
  }

  const rawTitle = tagText(xmlText, 'work-title') || tagText(xmlText, 'movement-title');
  const rawComposer = tagText(xmlText, 'creator');
  const title = decodeXmlEntities(
    rawTitle || fileName.replace(/\.(xml|musicxml)$/i, '').trim() || 'Imported MusicXML'
  );
  const composer = decodeXmlEntities(rawComposer || 'Imported MusicXML');

  let divisions = 1;
  let bpm = 100;
  let keySignature = 'C Major';

  const tempoMatch = xmlText.match(/<sound[^>]*tempo="([0-9.]+)"/i);
  if (tempoMatch) {
    const parsed = Math.round(Number(tempoMatch[1]));
    if (Number.isFinite(parsed) && parsed >= 25 && parsed <= 260) bpm = parsed;
  }

  const fifthsStr = tagText(xmlText, 'fifths');
  const modeStr = tagText(xmlText, 'mode') || 'major';
  if (fifthsStr !== null) {
    const fifths = Math.max(-7, Math.min(7, parseInt(fifthsStr, 10) || 0));
    const idx = fifths + 7;
    keySignature =
      modeStr.toLowerCase() === 'minor'
        ? `${FIFTHS_TO_MINOR[idx]} Minor`
        : `${FIFTHS_TO_MAJOR[idx]} Major`;
  }

  const rawNotes: RawImportedNote[] = [];
  const measureRegex = /<measure\b[^>]*>([\s\S]*?)<\/measure>/gi;
  let cursorBeats = 0;

  let mMatch: RegExpExecArray | null;
  while ((mMatch = measureRegex.exec(xmlText)) !== null) {
    const measureBody = mMatch[1];
    const divStr = tagText(measureBody, 'divisions');
    if (divStr) {
      const parsedDiv = parseInt(divStr, 10);
      if (parsedDiv > 0) divisions = parsedDiv;
    }

    const measureStartBeats = cursorBeats;
    let maxMeasureBeats = cursorBeats;
    let lastNoteStartBeats = cursorBeats;

    const tokenRegex = /<(note|backup|forward)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tokenRegex.exec(measureBody)) !== null) {
      const kind = tMatch[1].toLowerCase();
      const body = tMatch[2];
      const durStr = tagText(body, 'duration');
      const durBeats = durStr ? Math.max(0, parseInt(durStr, 10) / divisions) : 0;

      if (kind === 'backup') {
        cursorBeats = Math.max(measureStartBeats, cursorBeats - durBeats);
        continue;
      }
      if (kind === 'forward') {
        cursorBeats += durBeats;
        maxMeasureBeats = Math.max(maxMeasureBeats, cursorBeats);
        continue;
      }

      const isRest = /<rest\b/i.test(body);
      const isGrace = /<grace\b/i.test(body);
      const isChord = /<chord\b/i.test(body);
      if (isGrace) continue;

      const noteStart = isChord ? lastNoteStartBeats : cursorBeats;
      if (!isChord) {
        lastNoteStartBeats = cursorBeats;
        cursorBeats += durBeats;
        maxMeasureBeats = Math.max(maxMeasureBeats, cursorBeats);
      }

      if (isRest) continue;

      const step = tagText(body, 'step')?.toUpperCase();
      const octaveStr = tagText(body, 'octave');
      if (!step || !(step in STEP_SEMITONES) || octaveStr === null) continue;

      const alter = parseInt(tagText(body, 'alter') || '0', 10) || 0;
      const octave = parseInt(octaveStr, 10);
      const midi = (octave + 1) * 12 + STEP_SEMITONES[step] + alter;

      const staffStr = tagText(body, 'staff');
      const handHint: Hand | undefined =
        staffStr === '1' ? 'R' : staffStr === '2' ? 'L' : undefined;

      const fingerStr = tagText(body, 'fingering');
      const fingerNum = fingerStr ? parseInt(fingerStr, 10) : NaN;
      const fingerHint: FingerNumber | undefined =
        fingerNum >= 1 && fingerNum <= 5 ? (fingerNum as FingerNumber) : undefined;

      const secPerBeat = 60 / bpm;
      rawNotes.push({
        midi,
        startTime: noteStart * secPerBeat,
        duration: Math.max(0.14, durBeats * secPerBeat * 0.92),
        handHint,
        fingerHint,
      });
    }

    cursorBeats = maxMeasureBeats;
  }

  if (rawNotes.length === 0) {
    throw new Error('No playable piano notes found in this MusicXML file.');
  }

  const id = `mxml_${Date.now().toString(36)}`;
  const notes = assignHandsAndFingers(rawNotes, id);

  return {
    id,
    title: title.slice(0, 120),
    composer: composer.slice(0, 100),
    category: 'My Recordings',
    bpm,
    keySignature,
    sections: generateAutoSections(notes, bpm),
    notes,
    isCustom: true,
  };
}
