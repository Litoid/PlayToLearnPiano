// made by alienGraphs | Dedicated Grand Staff flash-card canvas renderer for Sight-Reading Quiz and Chord Drills
import { midiToStaffPosition } from './grandStaffRibbon';
import type { StaffClef } from '../trainer/sightAndProgressionEngine';

// ===== RENDER INPUT =====
export interface SightFlashStaffInput {
  targetMidis: number[];
  clef: StaffClef;
  matchedMidis?: number[];
  highlightAllGood?: boolean;
}

// ===== GRAND STAFF FLASH CARD RENDERER =====
export function renderSightFlashStaff(canvas: HTMLCanvasElement, input: SightFlashStaffInput): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const w = Math.max(220, Math.round(rect.width || 280));
  const h = Math.max(108, Math.round(rect.height || 116));
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Card background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(1, '#080d1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const stepPx = Math.max(3.6, Math.min(4.6, h / 27));
  const lineGap = stepPx * 2;
  const trebleBottomY = h * 0.42;
  const bassBottomY = h * 0.87;
  const leftPad = 16;
  const rightPad = w - 16;
  const noteX = Math.round(w * 0.56);

  // Five-line Treble & Bass staves
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const ty = Math.round(trebleBottomY - i * lineGap) + 0.5;
    const by = Math.round(bassBottomY - i * lineGap) + 0.5;
    ctx.beginPath();
    ctx.moveTo(leftPad, ty);
    ctx.lineTo(rightPad, ty);
    ctx.moveTo(leftPad, by);
    ctx.lineTo(rightPad, by);
    ctx.stroke();
  }

  // Grand staff brace bar & right barline
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftPad, trebleBottomY - 4 * lineGap);
  ctx.lineTo(leftPad, bassBottomY);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.beginPath();
  ctx.moveTo(rightPad, trebleBottomY - 4 * lineGap);
  ctx.lineTo(rightPad, bassBottomY);
  ctx.stroke();

  // Clef symbols (highlight active clef subtly)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = input.clef === 'treble' ? '#7dd3fc' : 'rgba(125, 211, 252, 0.35)';
  ctx.font = `700 ${Math.round(lineGap * 3.1)}px Georgia, serif`;
  ctx.fillText('𝄞', leftPad + 18, trebleBottomY - lineGap * 1.9);

  ctx.fillStyle = input.clef === 'bass' ? '#ff8a93' : 'rgba(255, 138, 147, 0.35)';
  ctx.font = `700 ${Math.round(lineGap * 2.5)}px Georgia, serif`;
  ctx.fillText('𝄢', leftPad + 18, bassBottomY - lineGap * 2.1);

  // Compute staff positions for target notes
  const hand = input.clef === 'treble' ? 'R' : 'L';
  const matchedSet = new Set(input.matchedMidis ?? []);
  const sorted = [...input.targetMidis].sort((a, b) => a - b);

  // Draw ledger lines and noteheads
  for (let idx = 0; idx < sorted.length; idx++) {
    const midi = sorted[idx];
    const pos = midiToStaffPosition(midi, hand);
    const forcedBottomY = input.clef === 'treble' ? trebleBottomY : bassBottomY;
    const bottomDiatonic = input.clef === 'treble' ? 2 : -10;
    const stepFromBottom = pos.diatonicFromC4 - bottomDiatonic;
    const y = forcedBottomY - stepFromBottom * stepPx;

    // Offset seconds slightly if adjacent diatonic step
    const prevMidi = idx > 0 ? sorted[idx - 1] : null;
    const prevStep = prevMidi !== null ? midiToStaffPosition(prevMidi, hand).diatonicFromC4 - bottomDiatonic : null;
    const x = prevStep !== null && Math.abs(stepFromBottom - prevStep) <= 1 ? noteX + 12 : noteX;

    drawFlashLedgerLines(ctx, x, stepFromBottom, forcedBottomY, stepPx);

    const isMatched = Boolean(input.highlightAllGood) || matchedSet.has(midi);
    const fill = isMatched ? '#34d399' : input.clef === 'treble' ? '#38bdf8' : '#ff5c6c';
    const stroke = isMatched ? '#a7f3d0' : '#ffffff';

    if (pos.isSharp) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('♯', x - 10, y + 0.5);
    }

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, 8.2, 5.8, -0.22, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Stem for single note or stacked triad
  if (sorted.length > 0) {
    const bottomDiatonic = input.clef === 'treble' ? 2 : -10;
    const forcedBottomY = input.clef === 'treble' ? trebleBottomY : bassBottomY;
    const steps = sorted.map((m) => midiToStaffPosition(m, hand).diatonicFromC4 - bottomDiatonic);
    const minStep = Math.min(...steps);
    const maxStep = Math.max(...steps);
    const stemUp = (minStep + maxStep) / 2 < 4;
    const yLow = forcedBottomY - minStep * stepPx;
    const yHigh = forcedBottomY - maxStep * stepPx;

    ctx.strokeStyle = input.highlightAllGood ? '#a7f3d0' : '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (stemUp) {
      ctx.moveTo(noteX + 7.2, yLow);
      ctx.lineTo(noteX + 7.2, yHigh - 22);
    } else {
      ctx.moveTo(noteX - 7.2, yHigh);
      ctx.lineTo(noteX - 7.2, yLow + 22);
    }
    ctx.stroke();
  }
}

function drawFlashLedgerLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  stepFromBottom: number,
  bottomY: number,
  stepPx: number
): void {
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 1.25;
  if (stepFromBottom <= -2) {
    for (let s = -2; s >= stepFromBottom; s -= 2) {
      const ly = bottomY - s * stepPx;
      ctx.beginPath();
      ctx.moveTo(x - 13, ly);
      ctx.lineTo(x + 13, ly);
      ctx.stroke();
    }
  } else if (stepFromBottom >= 10) {
    for (let s = 10; s <= stepFromBottom; s += 2) {
      const ly = bottomY - s * stepPx;
      ctx.beginPath();
      ctx.moveTo(x - 13, ly);
      ctx.lineTo(x + 13, ly);
      ctx.stroke();
    }
  }
}
