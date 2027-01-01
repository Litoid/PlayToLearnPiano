// made by alienGraphs | Interactive Treble + Bass Grand Staff sight-reading ribbon synced with playhead
import { getFingerStyle, midiToNoteName } from '../engine/musicTheory';
import type { ActiveNoteState, Hand } from '../types/piano';

// ===== DIATONIC STAFF MAPPING =====
const SEMITONE_TO_DIATONIC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6] as const;
const SEMITONE_IS_SHARP = [false, true, false, true, false, false, true, false, true, false, true, false] as const;

export interface StaffNotePosition {
  clef: 'treble' | 'bass';
  /** Diatonic steps above C4 (Middle C = 0). E4 = 2, F5 = 10; A3 = -2, G2 = -10. */
  diatonicFromC4: number;
  isSharp: boolean;
  /** Offset in half-spaces from the bottom line of the chosen clef (0 = bottom line, 8 = top line). */
  stepFromBottomLine: number;
}

export function midiToStaffPosition(midi: number, hand: Hand): StaffNotePosition {
  const octave = Math.floor(midi / 12) - 1;
  const semitone = ((midi % 12) + 12) % 12;
  const diatonicFromC4 = (octave - 4) * 7 + SEMITONE_TO_DIATONIC[semitone];
  const isSharp = SEMITONE_IS_SHARP[semitone];
  const clef: 'treble' | 'bass' = hand === 'L' ? (midi >= 65 ? 'treble' : 'bass') : (midi < 55 ? 'bass' : 'treble');
  // Treble bottom line = E4 (diatonic 2); Bass bottom line = G2 (diatonic -10)
  const bottomLineDiatonic = clef === 'treble' ? 2 : -10;
  return {
    clef,
    diatonicFromC4,
    isSharp,
    stepFromBottomLine: diatonicFromC4 - bottomLineDiatonic,
  };
}

// ===== RENDER INPUT =====
export interface GrandStaffFrame {
  playhead: number;
  isFrozenWaiting: boolean;
  noteStates: ActiveNoteState[];
  activeInputMidis: Set<number>;
  nowMs: number;
}

// ===== GRAND STAFF RIBBON RENDERER =====
export class GrandStaffRibbon {
  private shell: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 640;
  private height = 98;
  private visible = false;

  constructor(shell: HTMLElement, canvas: HTMLCanvasElement) {
    this.shell = shell;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for GrandStaffRibbon');
    this.ctx = ctx;
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    this.shell.classList.toggle('hidden', !show);
    if (show) this.resize();
  }

  public resize(): void {
    if (!this.visible) return;
    const rect = this.shell.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.round(rect.width);
    this.height = Math.round(rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public render(frame: GrandStaffFrame): void {
    if (!this.visible) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Background band
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c1222');
    bg.addColorStop(1, '#080c17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const stepPx = Math.max(3.2, Math.min(4.6, h / 25));
    const lineGap = stepPx * 2;
    const trebleBottomY = h * 0.42;
    const bassBottomY = h * 0.87;
    const clefAreaW = 50;
    const playheadX = Math.max(clefAreaW + 34, Math.round(w * 0.22));
    const pxPerSec = Math.max(92, Math.min(168, (w - playheadX - 18) / 4.2));

    this.drawStaveLines(ctx, w, clefAreaW, trebleBottomY, bassBottomY, lineGap);
    this.drawClefHeaders(ctx, trebleBottomY, bassBottomY, lineGap);
    this.drawPlayheadLine(ctx, playheadX, h, frame.isFrozenWaiting, frame.nowMs);

    // Filter visible notes in sliding time window
    const minSec = frame.playhead - (playheadX - clefAreaW) / pxPerSec - 0.15;
    const maxSec = frame.playhead + (w - playheadX) / pxPerSec + 0.25;
    const expectedLabels: string[] = [];

    for (const item of frame.noteStates) {
      const t = item.note.startTime;
      if (t < minSec || t > maxSec) continue;
      const x = playheadX + (t - frame.playhead) * pxPerSec;
      const pos = midiToStaffPosition(item.note.midi, item.note.hand);
      const bottomY = pos.clef === 'treble' ? trebleBottomY : bassBottomY;
      const y = bottomY - pos.stepFromBottomLine * stepPx;
      const style = getFingerStyle(item.note.hand, item.note.finger);
      const isCurrent = item.status === 'waiting' || (item.status === 'upcoming' && Math.abs(t - frame.playhead) <= 0.16);

      if (isCurrent) {
        expectedLabels.push(midiToNoteName(item.note.midi));
      }
      this.drawLedgerLines(ctx, x, pos.stepFromBottomLine, bottomY, stepPx);
      this.drawNoteHead(ctx, x, y, item, pos.isSharp, style.fill, style.border, style.text, isCurrent, frame.nowMs);
    }

    // Current expected note pill on top-right of ribbon for quick sight-reading confirmation
    if (expectedLabels.length > 0) {
      this.drawExpectedBadge(ctx, w, expectedLabels.slice(0, 3).join('  '), frame.isFrozenWaiting);
    }
  }

  // ===== STAFF GEOMETRY HELPERS =====
  private drawStaveLines(
    ctx: CanvasRenderingContext2D,
    w: number,
    leftX: number,
    trebleBottomY: number,
    bassBottomY: number,
    lineGap: number
  ): void {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const ty = Math.round(trebleBottomY - i * lineGap) + 0.5;
      const by = Math.round(bassBottomY - i * lineGap) + 0.5;
      ctx.beginPath();
      ctx.moveTo(12, ty);
      ctx.lineTo(w - 8, ty);
      ctx.moveTo(12, by);
      ctx.lineTo(w - 8, by);
      ctx.stroke();
    }
    // Left grand-staff brace bar
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, trebleBottomY - 4 * lineGap);
    ctx.lineTo(12, bassBottomY);
    ctx.stroke();

    // Subtle divider after clef symbols
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX, 6);
    ctx.lineTo(leftX, this.height - 6);
    ctx.stroke();
  }

  private drawClefHeaders(
    ctx: CanvasRenderingContext2D,
    trebleBottomY: number,
    bassBottomY: number,
    lineGap: number
  ): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Treble G-clef badge (Blue right-hand cue)
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `700 ${Math.round(lineGap * 3.1)}px Georgia, serif`;
    ctx.fillText('𝄞', 29, trebleBottomY - lineGap * 1.9);
    // Bass F-clef badge (Red left-hand cue)
    ctx.fillStyle = '#ff8a93';
    ctx.font = `700 ${Math.round(lineGap * 2.5)}px Georgia, serif`;
    ctx.fillText('𝄢', 29, bassBottomY - lineGap * 2.1);
  }

  private drawPlayheadLine(
    ctx: CanvasRenderingContext2D,
    x: number,
    h: number,
    frozen: boolean,
    nowMs: number
  ): void {
    const pulse = frozen ? 0.65 + 0.35 * Math.sin(nowMs / 160) : 0.85;
    ctx.save();
    ctx.strokeStyle = frozen ? `rgba(251, 191, 36, ${pulse})` : 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = frozen ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x, h - 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawLedgerLines(
    ctx: CanvasRenderingContext2D,
    x: number,
    stepFromBottom: number,
    bottomY: number,
    stepPx: number
  ): void {
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.lineWidth = 1.2;
    if (stepFromBottom <= -2) {
      for (let s = -2; s >= stepFromBottom; s -= 2) {
        const ly = bottomY - s * stepPx;
        ctx.beginPath();
        ctx.moveTo(x - 10, ly);
        ctx.lineTo(x + 10, ly);
        ctx.stroke();
      }
    } else if (stepFromBottom >= 10) {
      for (let s = 10; s <= stepFromBottom; s += 2) {
        const ly = bottomY - s * stepPx;
        ctx.beginPath();
        ctx.moveTo(x - 10, ly);
        ctx.lineTo(x + 10, ly);
        ctx.stroke();
      }
    }
  }

  private drawNoteHead(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    item: ActiveNoteState,
    isSharp: boolean,
    fill: string,
    border: string,
    textColor: string,
    isCurrent: boolean,
    nowMs: number
  ): void {
    ctx.save();
    if (item.status === 'hit') ctx.globalAlpha = 0.34;
    else if (item.status === 'missed') ctx.globalAlpha = 0.45;

    if (isCurrent) {
      const r = 10 + 2 * Math.sin(nowMs / 130);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = item.note.hand === 'L' ? 'rgba(255, 59, 78, 0.32)' : 'rgba(56, 189, 248, 0.32)';
      ctx.fill();
    }

    // Stem
    const stemUp = item.note.hand === 'R';
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + (stemUp ? 6.2 : -6.2), y);
    ctx.lineTo(x + (stemUp ? 6.2 : -6.2), y + (stemUp ? -16 : 16));
    ctx.stroke();

    // Accidental (#)
    if (isSharp) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('♯', x - 8, y + 0.5);
    }

    // Oval notehead
    ctx.beginPath();
    ctx.ellipse(x, y, 7.2, 5.4, -0.22, 0, Math.PI * 2);
    ctx.fillStyle = item.status === 'missed' ? '#f59e0b' : fill;
    ctx.fill();
    ctx.strokeStyle = isCurrent ? '#ffffff' : border;
    ctx.lineWidth = isCurrent ? 1.8 : 1.1;
    ctx.stroke();

    // Note letter (C-B) inside notehead (sharp symbol is already drawn to the left)
    const noteLetter = midiToNoteName(item.note.midi).charAt(0);
    ctx.fillStyle = item.status === 'missed' ? '#0b0e17' : textColor;
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(noteLetter, x, y + 0.5);
    ctx.restore();
  }

  private drawExpectedBadge(ctx: CanvasRenderingContext2D, w: number, text: string, frozen: boolean): void {
    ctx.save();
    ctx.font = '800 11px system-ui, sans-serif';
    const padX = 8;
    const tw = ctx.measureText(text).width;
    const bx = w - tw - padX * 2 - 8;
    const by = 6;
    ctx.fillStyle = frozen ? 'rgba(251, 191, 36, 0.2)' : 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = frozen ? '#fbbf24' : 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + padX * 2, 20, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = frozen ? '#fde68a' : '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + padX, by + 10.5);
    ctx.restore();
  }
}
