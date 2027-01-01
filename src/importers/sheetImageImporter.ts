// made by alienGraphs | Client-side sheet-music image (PNG/JPG/WebP) staff & notehead scanner into playable SongTrack
import { assignAutoFingers } from '../engine/difficultyAdapter';
import type { Hand, SongNote, SongTrack } from '../types/piano';

// ===== DIATONIC PITCH MAPPING =====
// Treble bottom line = E4 (64); diatonic steps up/down in C major
const TREBLE_SCALE = [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81]; // A3..A5 (index 4 = E4 bottom line)
const BASS_SCALE = [36, 38, 40, 41, 43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60]; // C2..C4 (index 4 = G2 bottom line)

interface DetectedStaff {
  linesY: number[]; // 5 sorted Y coordinates (top line -> bottom line)
  lineGap: number;
  clef: 'treble' | 'bass';
}

// ===== PURE GRAYSCALE STAFF & NOTEHEAD SCANNER =====
export function extractNotesFromGrayscaleGrid(
  luma: Uint8Array,
  width: number,
  height: number,
  title: string
): SongTrack {
  // Adaptive dark threshold from image brightness
  let sum = 0;
  for (let i = 0; i < luma.length; i++) sum += luma[i];
  const mean = sum / Math.max(1, luma.length);
  const darkThresh = Math.max(60, Math.min(185, mean * 0.72));

  // 1) Horizontal projection to locate staff lines (rows with >= 28% dark pixels)
  const rowDark = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    let dark = 0;
    const off = y * width;
    for (let x = 0; x < width; x++) {
      if (luma[off + x] < darkThresh) dark++;
    }
    rowDark[y] = dark / Math.max(1, width);
  }

  const candidateLines: number[] = [];
  for (let y = 2; y < height - 2; y++) {
    if (rowDark[y] >= 0.24 && rowDark[y] >= rowDark[y - 1] && rowDark[y] >= rowDark[y + 1]) {
      if (candidateLines.length === 0 || y - candidateLines[candidateLines.length - 1] >= 4) {
        candidateLines.push(y);
      }
    }
  }

  // Group sets of 5 evenly-spaced staff lines
  const staves: DetectedStaff[] = [];
  for (let i = 0; i + 4 < candidateLines.length; ) {
    const group = candidateLines.slice(i, i + 5);
    const gaps = [group[1] - group[0], group[2] - group[1], group[3] - group[2], group[4] - group[3]];
    const avgGap = gaps.reduce((a, b) => a + b, 0) / 4;
    const uniform = avgGap >= 4 && avgGap <= 40 && gaps.every((g) => Math.abs(g - avgGap) <= Math.max(3, avgGap * 0.45));
    if (uniform) {
      staves.push({ linesY: group, lineGap: avgGap, clef: staves.length % 2 === 0 ? 'treble' : 'bass' });
      i += 5;
    } else {
      i += 1;
    }
  }

  // Fallback synthetic single treble staff if image is cropped or low-contrast
  if (staves.length === 0) {
    const gap = Math.max(8, Math.round(height * 0.04));
    const top = Math.round(height * 0.35);
    staves.push({
      linesY: [top, top + gap, top + gap * 2, top + gap * 3, top + gap * 4],
      lineGap: gap,
      clef: 'treble',
    });
  }

  // 2) Scan each staff left-to-right for dark notehead clusters
  const rawNotes: SongNote[] = [];
  const bpm = 100;
  const secPerBeat = 60 / bpm;
  let globalBeat = 0;
  let noteIdx = 1;

  for (const staff of staves) {
    const topY = Math.max(2, Math.round(staff.linesY[0] - staff.lineGap * 2));
    const botY = Math.min(height - 3, Math.round(staff.linesY[4] + staff.lineGap * 2));
    const rx = Math.max(3, Math.round(staff.lineGap * 0.45));
    const ry = Math.max(2, Math.round(staff.lineGap * 0.36));
    const startX = Math.round(width * 0.08);
    const endX = Math.round(width * 0.96);
    const stepX = Math.max(3, Math.round(staff.lineGap * 0.5));

    let lastHitX = -999;
    const minNoteSpacingX = Math.max(8, Math.round(staff.lineGap * 1.4));

    for (let x = startX; x < endX; x += stepX) {
      if (x - lastHitX < minNoteSpacingX) continue;
      let bestY = -1;
      let bestFill = 0;

      for (let y = topY; y <= botY; y += 2) {
        let darkCount = 0;
        let total = 0;
        for (let dy = -ry; dy <= ry; dy++) {
          const py = y + dy;
          if (py < 0 || py >= height) continue;
          const rowOff = py * width;
          for (let dx = -rx; dx <= rx; dx++) {
            const px = x + dx;
            if (px < 0 || px >= width) continue;
            total++;
            if (luma[rowOff + px] < darkThresh) darkCount++;
          }
        }
        const ratio = darkCount / Math.max(1, total);
        if (ratio > 0.56 && ratio > bestFill) {
          bestFill = ratio;
          bestY = y;
        }
      }

      if (bestY >= 0) {
        lastHitX = x;
        const bottomLineY = staff.linesY[4];
        const halfStep = staff.lineGap * 0.5;
        const stepsFromBottom = Math.round((bottomLineY - bestY) / Math.max(1, halfStep));
        const scale = staff.clef === 'treble' ? TREBLE_SCALE : BASS_SCALE;
        const scaleIdx = Math.max(0, Math.min(scale.length - 1, 4 + stepsFromBottom));
        const midi = scale[scaleIdx];
        const hand: Hand = staff.clef === 'bass' || midi < 60 ? 'L' : 'R';

        rawNotes.push({
          id: `img_${noteIdx++}`,
          midi,
          startTime: Math.round(globalBeat * secPerBeat * 1000) / 1000,
          duration: Math.round(secPerBeat * 0.9 * 1000) / 1000,
          hand,
          finger: 1,
        });
        globalBeat += 1;
        if (rawNotes.length >= 120) break;
      }
    }
    if (rawNotes.length >= 120) break;
  }

  if (rawNotes.length === 0) {
    throw new Error('Could not detect clear staff noteheads in this image. Try a sharper white-background sheet image or a .mid/.xml file.');
  }

  const fingered = assignAutoFingers(rawNotes);
  const cleanTitle = title.replace(/\.(png|jpe?g|webp)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Scanned Sheet Score';

  return {
    id: `img_${Date.now()}`,
    title: cleanTitle,
    composer: 'Imported Sheet Image',
    category: 'My Recordings',
    bpm,
    keySignature: 'C Major',
    sections: [{ label: 'Page 1', startTime: 0 }],
    notes: fingered,
    isCustom: true,
  };
}

// ===== BROWSER FILE LOADER =====
export async function parseSheetImageFile(file: File): Promise<SongTrack> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = url;
    });

    const maxW = 900;
    const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    const w = Math.max(64, Math.round(img.naturalWidth * scale));
    const h = Math.max(64, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable for sheet image scanning.');
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h).data;
    const luma = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
      luma[i] = Math.round(imgData[p] * 0.299 + imgData[p + 1] * 0.587 + imgData[p + 2] * 0.114);
    }

    return extractNotesFromGrayscaleGrid(luma, w, h, file.name);
  } finally {
    URL.revokeObjectURL(url);
  }
}
