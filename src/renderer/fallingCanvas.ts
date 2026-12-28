// made by alienGraphs | 60fps Synthesia-style falling-notes canvas and interactive labeled piano keyboard
import {
  buildKeyLayout,
  getFingerStyle,
  midiToShortName,
  type KeyGeometry,
} from '../engine/musicTheory';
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
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width);
    this.height = Math.max(200, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.keyHeight = Math.max(94, Math.min(156, Math.round(this.height * 0.36)));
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
      this.drawFallingNotes(ctx, frame);
    }

    this.drawHitLineMist(ctx, frame.isFrozenWaiting, frame.nowMs);
    this.particles.updateAndDraw(ctx, dtSec);
    this.drawKeyboard(ctx, frame);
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
      if (k.isBlack) continue;
      if (k.midi % 12 === 0) {
        const isMiddleC = k.midi === 60;
        ctx.save();
        ctx.strokeStyle = isMiddleC ? 'rgba(255, 255, 255, 0.34)' : 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = isMiddleC ? 1.8 : 1;
        if (isMiddleC) ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(k.x, 0);
        ctx.lineTo(k.x, this.hitLineY);
        ctx.stroke();
        if (isMiddleC) {
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('C4 SPLIT', k.x, 14);
        }
        ctx.restore();
      }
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
      const pad = key.isBlack ? 1 : 2;
      const bx = key.x + pad;
      const bw = Math.max(10, key.width - pad * 2);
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

      this.roundRect(ctx, bx, clippedTop, bw, drawH, 7);
      ctx.fillStyle = barGrad;
      ctx.fill();

      ctx.lineWidth = item.status === 'waiting' ? 2.4 : 1.35;
      ctx.strokeStyle = item.status === 'waiting' ? '#ffffff' : style.border;
      ctx.stroke();

      // Finger number (1-5) + note label inside bar
      const cx = bx + bw * 0.5;
      if (drawH >= 24 && bw >= 16) {
        ctx.fillStyle = style.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.min(15, Math.max(11, Math.floor(bw * 0.55)))}px system-ui, sans-serif`;
        ctx.fillText(String(item.note.finger), cx, clippedBottom - 12);

        if (drawH >= 42) {
          ctx.globalAlpha = 0.88;
          ctx.font = `700 ${Math.min(11, Math.max(9, Math.floor(bw * 0.4)))}px system-ui, sans-serif`;
          ctx.fillText(midiToShortName(item.note.midi), cx, clippedBottom - 27);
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

      const hand = tr.midi < 60 ? 'L' : 'R';
      const style = getFingerStyle(hand, 2);
      ctx.save();
      ctx.fillStyle = style.fillTop;
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1.4;
      this.roundRect(ctx, key.x + 2, Math.max(0, topY), Math.max(8, key.width - 4), Math.max(12, botY - topY), 6);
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

  // ===== INTERACTIVE LABELED PIANO KEYBOARD =====
  private drawKeyboard(ctx: CanvasRenderingContext2D, frame: CanvasRenderFrame): void {
    const waitingMap = new Map<number, SongNote>();
    for (const s of frame.noteStates) {
      if (s.status === 'waiting') waitingMap.set(s.note.midi, s.note);
    }

    const whiteKeys = this.keys.filter((k) => !k.isBlack);
    const blackKeys = this.keys.filter((k) => k.isBlack);

    for (const k of whiteKeys) {
      this.drawSingleKey(ctx, k, frame.activeInputMidis, frame.wrongMidis, waitingMap.get(k.midi));
    }
    for (const k of blackKeys) {
      this.drawSingleKey(ctx, k, frame.activeInputMidis, frame.wrongMidis, waitingMap.get(k.midi));
    }
  }

  private drawSingleKey(
    ctx: CanvasRenderingContext2D,
    k: KeyGeometry,
    activeInput: Set<number>,
    wrongMidis: Set<number>,
    waitingNote?: SongNote
  ): void {
    const y = this.hitLineY;
    const h = k.isBlack ? this.keyHeight * 0.62 : this.keyHeight;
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

    this.roundRect(ctx, k.x + 0.5, y, Math.max(4, k.width - 1), h - 1, k.isBlack ? 4 : 5);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = k.isBlack ? '#05070d' : '#94a3b8';
    ctx.stroke();

    // Crisp note label & waiting finger badge
    const cx = k.x + k.width * 0.5;
    if (!k.isBlack) {
      ctx.fillStyle = isPressed || waitingNote || isWrong ? '#ffffff' : k.midi === 60 ? '#0284c7' : '#0f172a';
      ctx.font = `800 ${Math.min(14, Math.max(9, Math.floor(k.width * 0.42)))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(k.midi === 60 ? 'C4' : k.label, cx, y + h - 7);
    }

    if (waitingNote) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(String(waitingNote.finger), cx, y + 6);
    }
    ctx.restore();
  }

  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  // ===== MULTI-TOUCH & POINTER PIANO INPUT =====
  private hitTestMidi(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (y < this.hitLineY) return null;

    const blackH = this.keyHeight * 0.62;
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

  private bindPointerEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      const midi = this.hitTestMidi(e.clientX, e.clientY);
      if (midi === null) return;
      this.canvas.setPointerCapture(e.pointerId);
      this.pointerToMidi.set(e.pointerId, midi);
      this.onKeyPress(midi);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerToMidi.has(e.pointerId)) return;
      const prev = this.pointerToMidi.get(e.pointerId)!;
      const next = this.hitTestMidi(e.clientX, e.clientY);
      if (next !== prev) {
        this.onKeyRelease(prev);
        if (next !== null) {
          this.pointerToMidi.set(e.pointerId, next);
          this.onKeyPress(next);
        } else {
          this.pointerToMidi.delete(e.pointerId);
        }
      }
    });

    const endHandler = (e: PointerEvent): void => {
      const prev = this.pointerToMidi.get(e.pointerId);
      if (prev !== undefined) {
        this.pointerToMidi.delete(e.pointerId);
        this.onKeyRelease(prev);
      }
    };
    this.canvas.addEventListener('pointerup', endHandler);
    this.canvas.addEventListener('pointercancel', endHandler);
  }
}
