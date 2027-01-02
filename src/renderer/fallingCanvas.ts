// made by alienGraphs | 60fps Synthesia-style falling-notes canvas with scale-safe multi-touch keyboard
import {
  buildKeyLayout,
  getFingerStyle,
  midiToShortName,
  type KeyGeometry,
} from '../engine/musicTheory';
import { drawPianoKeyboard, traceRoundRect } from './keyboardRenderer';
import { HitParticleSystem } from './particles';
import type { ActiveNoteState, PlayMode, SongNote } from '../types/piano';

// ===== RENDER CONTEXT STATE =====
export interface CanvasRenderFrame {
  mode: PlayMode;
  playhead: number;
  isFrozenWaiting: boolean;
  noteStates: ActiveNoteState[];
  minMidi: number;
  maxMidi: number;
  activeInputMidis: Set<number>;
  wrongMidis: Set<number>;
  backingActiveMidis?: Set<number>;
  backingNotes?: readonly SongNote[];
  freeTrails: Array<{ midi: number; startMs: number; endMs?: number }>;
  nowMs: number;
}

// ===== FALLING NOTES & KEYBOARD CANVAS =====
export class FallingPianoCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles = new HitParticleSystem();

  private width = 800;
  private height = 400;
  private keyHeight = 136;
  private hitLineY = 264;
  private lookaheadSec = 2.6;

  private keys: KeyGeometry[] = [];
  private keyByMidi = new Map<number, KeyGeometry>();
  private pointerToMidi = new Map<number, number>();

  private onKeyPress: (midi: number) => void;
  private onKeyRelease: (midi: number) => void;

  constructor(
    canvas: HTMLCanvasElement,
    onKeyPress: (midi: number) => void,
    onKeyRelease: (midi: number) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.onKeyPress = onKeyPress;
    this.onKeyRelease = onKeyRelease;
    this.bindPointerEvents();
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this.resize()).observe(this.canvas);
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width);
    this.height = Math.max(200, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.keyHeight = Math.max(62, Math.min(98, Math.round(this.height * 0.22)));
    this.hitLineY = this.height - this.keyHeight;
  }

  public triggerHitEffect(note: SongNote, label?: string): void {
    const key = this.keyByMidi.get(note.midi);
    if (!key) return;
    const cx = key.x + key.width * 0.5;
    const style = getFingerStyle(note.hand, note.finger);
    this.particles.emitBurst(cx, this.hitLineY, style.fillTop, 16);
    if (label) this.particles.emitLabel(cx, this.hitLineY - 14, label, style.border);
  }

  public triggerWrongEffect(midi: number): void {
    const key = this.keyByMidi.get(midi);
    if (!key) return;
    const cx = key.x + key.width * 0.5;
    this.particles.emitBurst(cx, this.hitLineY, '#f59e0b', 8);
    this.particles.emitLabel(cx, this.hitLineY - 14, 'WRONG', '#fbbf24');
  }

  public clearEffects(): void {
    this.particles.clear();
  }

  // ===== MAIN RENDER FRAME =====
  public render(frame: CanvasRenderFrame, dtSec: number): void {
    const ctx = this.ctx;
    this.keys = buildKeyLayout(frame.minMidi, frame.maxMidi, this.width);
    this.keyByMidi.clear();
    for (const k of this.keys) this.keyByMidi.set(k.midi, k);

    this.drawBackdrop(ctx);
    this.drawOctaveGuides(ctx);

    if (frame.mode === 'free') {
      this.drawFreeTrails(ctx, frame.freeTrails, frame.nowMs);
    } else {
      if (frame.backingNotes && frame.backingNotes.length > 0) {
        this.drawBackingGhostBars(ctx, frame.backingNotes, frame.playhead, frame.nowMs);
      }
      this.drawFallingNotes(ctx, frame);
    }

    this.drawHitLineMist(ctx, frame.isFrozenWaiting, frame.nowMs);
    this.particles.updateAndDraw(ctx, dtSec);
    drawPianoKeyboard(
      ctx,
      this.keys,
      this.hitLineY,
      this.keyHeight,
      frame.noteStates,
      frame.activeInputMidis,
      frame.wrongMidis,
      frame.backingActiveMidis,
      frame.nowMs
    );
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createLinearGradient(0, 0, 0, this.hitLineY);
    grad.addColorStop(0, '#070a12');
    grad.addColorStop(0.7, '#0d1323');
    grad.addColorStop(1, '#151e34');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawOctaveGuides(ctx: CanvasRenderingContext2D): void {
    for (const k of this.keys) {
      if (k.isBlack || k.midi % 12 !== 0) continue;
      const isMiddleC = k.midi === 60;
      ctx.save();
      ctx.strokeStyle = isMiddleC ? 'rgba(255, 255, 255, 0.36)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = isMiddleC ? 1.8 : 1;
      if (isMiddleC) ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(k.x, 0);
      ctx.lineTo(k.x, this.hitLineY);
      ctx.stroke();
      if (isMiddleC) {
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('C4 SPLIT', k.x, 14);
      }
      ctx.restore();
    }
  }

  private drawBackingGhostBars(
    ctx: CanvasRenderingContext2D,
    backingNotes: readonly SongNote[],
    playhead: number,
    nowMs: number
  ): void {
    const pxPerSec = this.hitLineY / this.lookaheadSec;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.011);

    for (const note of backingNotes) {
      const key = this.keyByMidi.get(note.midi);
      if (!key) continue;

      const timeUntilHit = note.startTime - playhead;
      const barBottomY = this.hitLineY - timeUntilHit * pxPerSec;
      const barHeight = Math.max(18, note.duration * pxPerSec);
      const barTopY = barBottomY - barHeight;
      if (barBottomY < -10 || barTopY > this.hitLineY + 6) continue;

      const pad = key.isBlack ? 2 : 3;
      const bx = key.x + pad;
      const bw = Math.max(5, key.width - pad * 2);
      const clippedTop = Math.max(-4, barTopY);
      const clippedBottom = Math.min(this.hitLineY, barBottomY);
      const drawH = clippedBottom - clippedTop;
      if (drawH <= 2) continue;

      const isSounding = timeUntilHit <= 0.02 && note.startTime + note.duration >= playhead;
      ctx.save();
      const ghostGrad = ctx.createLinearGradient(bx, clippedTop, bx, clippedBottom);
      ghostGrad.addColorStop(0, isSounding ? 'rgba(45, 212, 191, 0.28)' : 'rgba(16, 185, 129, 0.14)');
      ghostGrad.addColorStop(1, isSounding ? `rgba(34, 211, 238, ${(0.3 + pulse * 0.14).toFixed(2)})` : 'rgba(20, 184, 166, 0.22)');
      traceRoundRect(ctx, bx, clippedTop, bw, drawH, 5);
      ctx.fillStyle = ghostGrad;
      ctx.fill();
      ctx.lineWidth = isSounding ? 1.4 : 1;
      ctx.setLineDash(isSounding ? [] : [4, 3]);
      ctx.strokeStyle = isSounding ? 'rgba(94, 234, 212, 0.68)' : 'rgba(45, 212, 191, 0.36)';
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFallingNotes(ctx: CanvasRenderingContext2D, frame: CanvasRenderFrame): void {
    const pxPerSec = this.hitLineY / this.lookaheadSec;
    const pulse = 0.5 + 0.5 * Math.sin(frame.nowMs * 0.01);

    for (const item of frame.noteStates) {
      if (item.status === 'hit') continue;
      const key = this.keyByMidi.get(item.note.midi);
      if (!key) continue;

      const timeUntilHit = item.note.startTime - frame.playhead;
      const barBottomY = this.hitLineY - timeUntilHit * pxPerSec;
      const barHeight = Math.max(24, item.note.duration * pxPerSec);
      const barTopY = barBottomY - barHeight;
      if (barBottomY < -10 || barTopY > this.hitLineY + 12) continue;

      const style = getFingerStyle(item.note.hand, item.note.finger);
      const pad = key.isBlack ? 1 : 1.5;
      const bx = key.x + pad;
      const bw = Math.max(8, key.width - pad * 2);
      const clippedTop = Math.max(-6, barTopY);
      const clippedBottom = Math.min(this.hitLineY, barBottomY);
      const drawH = Math.max(14, clippedBottom - clippedTop);

      ctx.save();
      if (item.status === 'missed') ctx.globalAlpha = 0.35;
      if (item.status === 'waiting') {
        ctx.shadowColor = style.border;
        ctx.shadowBlur = 12 + pulse * 10;
      }

      const barGrad = ctx.createLinearGradient(bx, clippedTop, bx, clippedBottom);
      barGrad.addColorStop(0, style.fillTop);
      barGrad.addColorStop(1, style.fill);
      traceRoundRect(ctx, bx, clippedTop, bw, drawH, 6);
      ctx.fillStyle = barGrad;
      ctx.fill();
      ctx.lineWidth = item.status === 'waiting' ? 2.4 : 1.3;
      ctx.strokeStyle = item.status === 'waiting' ? '#ffffff' : style.border;
      ctx.stroke();

      const cx = bx + bw * 0.5;
      if (drawH >= 20 && bw >= 12) {
        const shortName = midiToShortName(item.note.midi);
        const letter = shortName.charAt(0);
        const accidental = shortName.length > 1 ? '♯' : '';
        const letterSize = Math.min(18, Math.max(11, Math.floor(bw * 0.64)));
        const cy = clippedBottom - Math.min(14, drawH * 0.5);

        ctx.fillStyle = style.text;
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${letterSize}px system-ui, sans-serif`;
        if (accidental) {
          ctx.textAlign = 'center';
          ctx.fillText(letter, cx - Math.max(2.5, letterSize * 0.16), cy);
          ctx.font = `800 ${Math.max(8, Math.round(letterSize * 0.58))}px system-ui, sans-serif`;
          ctx.fillText(accidental, cx + Math.max(4, letterSize * 0.34), cy - letterSize * 0.24);
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(letter, cx, cy);
        }
      }
      ctx.restore();
    }
  }

  private drawFreeTrails(
    ctx: CanvasRenderingContext2D,
    trails: Array<{ midi: number; startMs: number; endMs?: number }>,
    nowMs: number
  ): void {
    const pxPerSec = 115;
    for (const tr of trails) {
      const key = this.keyByMidi.get(tr.midi);
      if (!key) continue;
      const startAge = (nowMs - tr.startMs) / 1000;
      const endAge = tr.endMs ? (nowMs - tr.endMs) / 1000 : 0;
      const topY = this.hitLineY - startAge * pxPerSec;
      const botY = this.hitLineY - endAge * pxPerSec;
      if (botY < 0) continue;

      const style = getFingerStyle(tr.midi < 60 ? 'L' : 'R', 2);
      ctx.save();
      ctx.fillStyle = style.fillTop;
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1.4;
      traceRoundRect(ctx, key.x + 1.5, Math.max(0, topY), Math.max(7, key.width - 3), Math.max(12, botY - topY), 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawHitLineMist(ctx: CanvasRenderingContext2D, isFrozen: boolean, nowMs: number): void {
    const mist = ctx.createLinearGradient(0, this.hitLineY - 24, 0, this.hitLineY + 2);
    mist.addColorStop(0, 'rgba(56, 189, 248, 0)');
    mist.addColorStop(1, isFrozen ? 'rgba(251, 191, 36, 0.24)' : 'rgba(148, 163, 184, 0.16)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, this.hitLineY - 24, this.width, 26);

    ctx.strokeStyle = isFrozen
      ? `rgba(251, 191, 36, ${0.7 + 0.3 * Math.sin(nowMs * 0.01)})`
      : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, this.hitLineY);
    ctx.lineTo(this.width, this.hitLineY);
    ctx.stroke();
  }

  // ===== MULTI-TOUCH & POINTER PIANO INPUT =====
  private hitTestMidi(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * this.width;
    const y = ((clientY - rect.top) / rect.height) * this.height;
    if (y < this.hitLineY) return null;

    const blackH = this.keyHeight * 0.65;
    if (y <= this.hitLineY + blackH) {
      for (const k of this.keys) {
        if (k.isBlack && x >= k.x && x <= k.x + k.width) return k.midi;
      }
    }
    for (const k of this.keys) {
      if (!k.isBlack && x >= k.x && x <= k.x + k.width) return k.midi;
    }
    return null;
  }

  private hasOtherPointerOnMidi(midi: number, ignorePointerId: number): boolean {
    for (const [pid, m] of this.pointerToMidi.entries()) {
      if (pid !== ignorePointerId && m === midi) return true;
    }
    return false;
  }

  private bindPointerEvents(): void {
    this.canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => {
      const midi = this.hitTestMidi(e.clientX, e.clientY);
      if (midi === null) return;
      e.preventDefault();
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      const alreadyHeld = this.hasOtherPointerOnMidi(midi, e.pointerId);
      this.pointerToMidi.set(e.pointerId, midi);
      if (!alreadyHeld) this.onKeyPress(midi);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerToMidi.has(e.pointerId)) return;
      const prev = this.pointerToMidi.get(e.pointerId)!;
      const next = this.hitTestMidi(e.clientX, e.clientY);
      if (next !== prev) {
        this.pointerToMidi.delete(e.pointerId);
        if (!this.hasOtherPointerOnMidi(prev, e.pointerId)) this.onKeyRelease(prev);
        if (next !== null) {
          const alreadyHeld = this.hasOtherPointerOnMidi(next, e.pointerId);
          this.pointerToMidi.set(e.pointerId, next);
          if (!alreadyHeld) this.onKeyPress(next);
        }
      }
    });

    const endHandler = (e: PointerEvent): void => {
      const prev = this.pointerToMidi.get(e.pointerId);
      if (prev !== undefined) {
        this.pointerToMidi.delete(e.pointerId);
        if (!this.hasOtherPointerOnMidi(prev, e.pointerId)) this.onKeyRelease(prev);
      }
    };
    this.canvas.addEventListener('pointerup', endHandler);
    this.canvas.addEventListener('pointercancel', endHandler);
  }
}
