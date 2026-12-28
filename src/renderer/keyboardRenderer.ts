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
  wrongMidis: Set<number>
): void {
  const waitingMap = new Map<number, SongNote>();
  for (const s of noteStates) {
    if (s.status === 'waiting') waitingMap.set(s.note.midi, s.note);
  }

  for (const k of keys) {
    if (!k.isBlack) drawKey(ctx, k, hitLineY, keyHeight, activeInputMidis, wrongMidis, waitingMap.get(k.midi));
  }
  for (const k of keys) {
    if (k.isBlack) drawKey(ctx, k, hitLineY, keyHeight, activeInputMidis, wrongMidis, waitingMap.get(k.midi));
  }
}

function drawKey(
  ctx: CanvasRenderingContext2D,
  k: KeyGeometry,
  y: number,
  keyHeight: number,
  activeInput: Set<number>,
  wrongMidis: Set<number>,
  waitingNote?: SongNote
): void {
  const h = k.isBlack ? keyHeight * 0.62 : keyHeight;
  const isPressed = activeInput.has(k.midi);
  const isWrong = wrongMidis.has(k.midi);

  ctx.save();
  let fill = k.isBlack ? '#121622' : '#f8fafc';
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
  ctx.lineWidth = 1;
  ctx.strokeStyle = k.isBlack ? '#05070d' : '#94a3b8';
  ctx.stroke();

  const cx = k.x + k.width * 0.5;
  if (!k.isBlack) {
    const showLabel = k.width >= 15 || k.midi % 12 === 0;
    if (showLabel) {
      const oct = Math.floor(k.midi / 12) - 1;
      const txt = k.midi % 12 === 0 ? `C${oct}` : k.label;
      ctx.fillStyle = isPressed || waitingNote || isWrong ? '#ffffff' : k.midi === 60 ? '#0284c7' : '#0f172a';
      ctx.font = `800 ${Math.min(13, Math.max(8, Math.floor(k.width * 0.44)))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(txt, cx, y + h - 6);
    }
  }

  if (waitingNote) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.min(12, Math.max(9, Math.floor(k.width * 0.55)))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(String(waitingNote.finger), cx, y + 5);
  }
  ctx.restore();
}
