// made by alienGraphs | Piano keyboard rendering helper supporting zoomed and full 88-key upright layouts
import { getFingerStyle, type KeyGeometry } from '../engine/musicTheory';
import type { ActiveNoteState, SongNote } from '../types/piano';

// ===== ROUNDED RECT HELPER =====
export function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// ===== KEYBOARD DRAWER =====
export function drawPianoKeyboard(
  ctx: CanvasRenderingContext2D,
  keys: KeyGeometry[],
  hitLineY: number,
  keyHeight: number,
  noteStates: ActiveNoteState[],
  activeInputMidis: Set<number>,
  wrongMidis: Set<number>,
  backingActiveMidis?: Set<number>,
  nowMs = 0
): void {
  const waitingMap = new Map<number, SongNote>();
  for (const s of noteStates) {
    if (s.status === 'waiting') waitingMap.set(s.note.midi, s.note);
  }
  const backingSet = backingActiveMidis ?? EMPTY_MIDI_SET;

  for (const k of keys) {
    if (!k.isBlack) drawKey(ctx, k, hitLineY, keyHeight, activeInputMidis, wrongMidis, backingSet, nowMs, waitingMap.get(k.midi));
  }
  for (const k of keys) {
    if (k.isBlack) drawKey(ctx, k, hitLineY, keyHeight, activeInputMidis, wrongMidis, backingSet, nowMs, waitingMap.get(k.midi));
  }
}

const EMPTY_MIDI_SET = new Set<number>();

function drawKey(
  ctx: CanvasRenderingContext2D,
  k: KeyGeometry,
  y: number,
  keyHeight: number,
  activeInput: Set<number>,
  wrongMidis: Set<number>,
  backingMidis: Set<number>,
  nowMs: number,
  waitingNote?: SongNote
): void {
  const h = k.isBlack ? keyHeight * 0.65 : keyHeight;
  const isPressed = activeInput.has(k.midi);
  const isWrong = wrongMidis.has(k.midi);
  const isBacking = backingMidis.has(k.midi) && !isPressed && !isWrong && !waitingNote;
  const backingPulse = isBacking ? 0.5 + 0.5 * Math.sin(nowMs * 0.011) : 0;

  ctx.save();
  let fill = k.isBlack ? '#121622' : '#f8fafc';
  if (isBacking) {
    fill = k.isBlack ? '#115e59' : '#ccfbf1';
    ctx.shadowColor = `rgba(20, 184, 166, ${(0.42 + backingPulse * 0.26).toFixed(2)})`;
    ctx.shadowBlur = 9 + backingPulse * 5;
  }
  if (waitingNote) {
    const style = getFingerStyle(waitingNote.hand, waitingNote.finger);
    fill = style.fill;
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 12;
  }
  if (isPressed) {
    const style = waitingNote
      ? getFingerStyle(waitingNote.hand, waitingNote.finger)
      : getFingerStyle(k.midi < 60 ? 'L' : 'R', 1);
    fill = style.fillTop;
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 16;
  }
  if (isWrong) {
    fill = '#f59e0b';
    ctx.shadowColor = 'rgba(245, 158, 11, 0.85)';
    ctx.shadowBlur = 16;
  }

  traceRoundRect(ctx, k.x + 0.5, y, Math.max(4, k.width - 1), h - 1, k.isBlack ? 4 : 5);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = isBacking ? 1.5 : 1;
  ctx.strokeStyle = isBacking ? 'rgba(45, 212, 191, 0.82)' : k.isBlack ? '#05070d' : '#94a3b8';
  ctx.stroke();

  if (isBacking) {
    ctx.shadowBlur = 0;
    const dotR = Math.min(3.4, Math.max(1.8, k.width * 0.16));
    ctx.fillStyle = `rgba(16, 185, 129, ${(0.65 + backingPulse * 0.3).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(k.x + k.width * 0.5, y + Math.min(12, h * 0.2), dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = k.x + k.width * 0.5;
  if (!k.isBlack) {
    const showLabel = k.width >= 15 || k.midi % 12 === 0;
    if (showLabel) {
      const oct = Math.floor(k.midi / 12) - 1;
      const txt = k.midi % 12 === 0 ? `C${oct}` : k.label;
      ctx.fillStyle =
        isPressed || waitingNote || isWrong
          ? '#ffffff'
          : isBacking
            ? '#0f766e'
            : k.midi === 60
              ? '#0284c7'
              : '#0f172a';
      ctx.font = `800 ${Math.min(13, Math.max(8, Math.floor(k.width * 0.44)))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(txt, cx, y + h - 6);
    }
  }
  ctx.restore();
}
