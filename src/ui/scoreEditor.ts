// made by alienGraphs | Portrait & landscape Score Editor for Free Mode recordings and compositions
import { ICONS, renderMascotSvg } from '../assets/mascot';
import type { PianoSynth } from '../audio/pianoSynth';
import type { FreeModeRecorder } from '../engine/freeRecorder';
import { getFingerStyle, midiToNoteName } from '../engine/musicTheory';
import type { FingerNumber, Hand, SongTrack } from '../types/piano';

// ===== SCORE EDITOR VIEW =====
export class ScoreEditorView {
  private container: HTMLElement;
  private recorder: FreeModeRecorder;
  private synth: PianoSynth;
  private selectedNoteId: string | null = null;
  private editingTrackId: string | undefined = undefined;
  private previewTimers: number[] = [];
  private isPreviewing = false;

  private onBack: () => void;
  private onSaveAndPlay: (track: SongTrack) => void;

  constructor(
    container: HTMLElement,
    recorder: FreeModeRecorder,
    synth: PianoSynth,
    handlers: {
      onBack: () => void;
      onSaveAndPlay: (track: SongTrack) => void;
    }
  ) {
    this.container = container;
    this.recorder = recorder;
    this.synth = synth;
    this.onBack = handlers.onBack;
    this.onSaveAndPlay = handlers.onSaveAndPlay;
  }

  public open(existingTrack?: SongTrack): void {
    this.stopPreview();
    if (existingTrack) {
      this.editingTrackId = existingTrack.id;
      this.recorder.title = existingTrack.title;
      this.recorder.bpm = existingTrack.bpm;
      this.recorder.notes = existingTrack.notes.map((n) => ({ ...n }));
    } else {
      this.editingTrackId = undefined;
    }
    this.selectedNoteId = this.recorder.notes[0]?.id ?? null;
    this.container.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.stopPreview();
    this.container.classList.add('hidden');
  }

  private stopPreview(): void {
    this.previewTimers.forEach((id) => window.clearTimeout(id));
    this.previewTimers = [];
    this.synth.stopAll();
    this.isPreviewing = false;
  }

  private togglePreview(): void {
    if (this.isPreviewing) {
      this.stopPreview();
      this.render();
      return;
    }
    if (this.recorder.notes.length === 0) return;
    this.isPreviewing = true;
    this.render();

    const maxEnd = Math.max(...this.recorder.notes.map((n) => n.startTime + n.duration));
    for (const note of this.recorder.notes) {
      const id = window.setTimeout(() => {
        this.synth.noteOn(note.midi, 0.78, Math.max(0.22, note.duration));
      }, Math.max(0, note.startTime * 1000));
      this.previewTimers.push(id);
    }
    const endTimer = window.setTimeout(() => {
      this.isPreviewing = false;
      this.render();
    }, (maxEnd + 0.4) * 1000);
    this.previewTimers.push(endTimer);
  }

  // ===== RENDER EDITOR UI =====
  public render(): void {
    const notes = this.recorder.notes;
    const selected = notes.find((n) => n.id === this.selectedNoteId) ?? null;

    this.container.innerHTML = `
      <div class="editor-shell">
        <header class="editor-topbar">
          <div class="editor-brand">
            <button class="icon-btn elastic" data-act="back" aria-label="Back to Piano">${ICONS.back}</button>
            ${renderMascotSvg('idle', 30)}
            <input class="editor-title-input" value="${this.escapeHtml(this.recorder.title)}" placeholder="Score title..." />
          </div>
          <div class="editor-top-actions">
            <label class="bpm-pill">BPM <input type="number" min="40" max="200" value="${this.recorder.bpm}" class="bpm-input" /></label>
            <button class="pill-btn elastic" data-act="quantize">Quantize</button>
            <button class="pill-btn elastic" data-act="add">${ICONS.plus}<span>Note</span></button>
            <button class="pill-btn accent elastic" data-act="preview">${this.isPreviewing ? ICONS.pause : ICONS.play}<span>${this.isPreviewing ? 'Stop' : 'Listen'}</span></button>
            <button class="pill-btn primary elastic" data-act="save">${ICONS.check}<span>Save & Play</span></button>
          </div>
        </header>

        <div class="editor-body">
          <section class="editor-sheet">
            <div class="editor-sheet-hint">
              Portrait &amp; Landscape ready • Tap any recorded note to adjust pitch, timing, hand (Red L / Blue R), or finger (1–5).
            </div>
            ${
              notes.length === 0
                ? `<div class="empty-state">No notes recorded yet. Tap <strong>+ Note</strong> or go back to <strong>Free Mode</strong> and play your piano!</div>`
                : `<div class="editor-note-grid">
                    ${notes
                      .map((n, idx) => {
                        const style = getFingerStyle(n.hand, n.finger);
                        const isSel = n.id === this.selectedNoteId;
                        return `
                          <button
                            class="editor-note-card elastic ${isSel ? 'selected' : ''}"
                            data-note-id="${n.id}"
                            style="--note-fill:${style.fill};--note-border:${style.border};--note-text:${style.text};"
                          >
                            <span class="note-idx">#${idx + 1}</span>
                            <strong class="note-pitch">${midiToNoteName(n.midi)}</strong>
                            <span class="note-finger">${n.hand}${n.finger}</span>
                            <span class="note-time">${n.startTime.toFixed(2)}s • ${n.duration.toFixed(2)}s</span>
                          </button>
                        `;
                      })
                      .join('')}
                   </div>`
            }
          </section>

          <aside class="editor-inspector">
            ${
              selected
                ? this.renderInspector(selected)
                : `<div class="empty-state">Select a note to edit its pitch, timing, hand, and finger number.</div>`
            }
          </aside>
        </div>
      </div>
    `;

    this.bindEditorEvents();
  }

  private renderInspector(note: { id: string; midi: number; startTime: number; duration: number; hand: Hand; finger: FingerNumber }): string {
    const fingers: FingerNumber[] = [1, 2, 3, 4, 5];
    return `
      <h3>Edit Note — ${midiToNoteName(note.midi)}</h3>
      <div class="inspector-group">
        <span class="ins-label">Pitch</span>
        <div class="ins-row">
          <button class="pill-btn elastic" data-pitch="-12">-Oct</button>
          <button class="pill-btn elastic" data-pitch="-1">-1</button>
          <button class="pill-btn accent elastic" data-act="audition">${midiToNoteName(note.midi)}</button>
          <button class="pill-btn elastic" data-pitch="1">+1</button>
          <button class="pill-btn elastic" data-pitch="12">+Oct</button>
        </div>
      </div>
      <div class="inspector-group">
        <span class="ins-label">Start Time (sec) &amp; Duration</span>
        <div class="ins-row">
          <button class="pill-btn elastic" data-start="-0.1">-0.1s</button>
          <span class="ins-val">${note.startTime.toFixed(2)}s</span>
          <button class="pill-btn elastic" data-start="0.1">+0.1s</button>
        </div>
        <div class="ins-row">
          ${[0.25, 0.5, 1.0, 1.5]
            .map(
              (d) =>
                `<button class="chip-btn elastic ${Math.abs(note.duration - d) < 0.06 ? 'active' : ''}" data-dur="${d}">${d}s</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="inspector-group">
        <span class="ins-label">Hand (Red L / Blue R)</span>
        <div class="ins-row">
          <button class="chip-btn elastic ${note.hand === 'L' ? 'active red' : ''}" data-hand="L">Left (Red)</button>
          <button class="chip-btn elastic ${note.hand === 'R' ? 'active blue' : ''}" data-hand="R">Right (Blue)</button>
        </div>
      </div>
      <div class="inspector-group">
        <span class="ins-label">Finger (1 Thumb → 5 Pinky)</span>
        <div class="ins-row">
          ${fingers
            .map((f) => {
              const st = getFingerStyle(note.hand, f);
              return `<button class="finger-pick elastic ${note.finger === f ? 'active' : ''}" data-finger="${f}" style="background:${st.fill};border-color:${st.border};color:${st.text};">${f}</button>`;
            })
            .join('')}
        </div>
      </div>
      <button class="pill-btn danger elastic full-w" data-act="delete">${ICONS.trash}<span>Delete Note</span></button>
    `;
  }

  private bindEditorEvents(): void {
    this.container.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      this.close();
      this.onBack();
    });

    const titleInput = this.container.querySelector('.editor-title-input') as HTMLInputElement | null;
    titleInput?.addEventListener('input', () => {
      this.recorder.title = titleInput.value;
    });

    const bpmInput = this.container.querySelector('.bpm-input') as HTMLInputElement | null;
    bpmInput?.addEventListener('change', () => {
      this.recorder.bpm = Math.max(40, Math.min(200, Number(bpmInput.value) || 100));
    });

    this.container.querySelector('[data-act="quantize"]')?.addEventListener('click', () => {
      this.recorder.quantizeToGrid(0.25);
      this.render();
    });

    this.container.querySelector('[data-act="add"]')?.addEventListener('click', () => {
      const added = this.recorder.addManualNote(60, 'R');
      this.selectedNoteId = added.id;
      this.synth.noteOn(added.midi, 0.75, 0.35);
      this.render();
    });

    this.container.querySelector('[data-act="preview"]')?.addEventListener('click', () => {
      this.togglePreview();
    });

    this.container.querySelector('[data-act="save"]')?.addEventListener('click', () => {
      this.stopPreview();
      const track = this.recorder.toSongTrack(this.editingTrackId);
      this.close();
      this.onSaveAndPlay(track);
    });

    this.container.querySelectorAll('[data-note-id]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedNoteId = (el as HTMLElement).dataset.noteId ?? null;
        const found = this.recorder.notes.find((n) => n.id === this.selectedNoteId);
        if (found) this.synth.noteOn(found.midi, 0.72, 0.3);
        this.render();
      });
    });

    if (!this.selectedNoteId) return;
    const sel = this.recorder.notes.find((n) => n.id === this.selectedNoteId);
    if (!sel) return;

    this.container.querySelector('[data-act="audition"]')?.addEventListener('click', () => {
      this.synth.noteOn(sel.midi, 0.8, 0.45);
    });

    this.container.querySelectorAll('[data-pitch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number((btn as HTMLElement).dataset.pitch);
        this.recorder.updateNote(sel.id, { midi: sel.midi + delta });
        const updated = this.recorder.notes.find((n) => n.id === sel.id);
        if (updated) this.synth.noteOn(updated.midi, 0.75, 0.32);
        this.render();
      });
    });

    this.container.querySelectorAll('[data-start]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number((btn as HTMLElement).dataset.start);
        this.recorder.updateNote(sel.id, { startTime: sel.startTime + delta });
        this.render();
      });
    });

    this.container.querySelectorAll('[data-dur]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dur = Number((btn as HTMLElement).dataset.dur);
        this.recorder.updateNote(sel.id, { duration: dur });
        this.render();
      });
    });

    this.container.querySelectorAll('[data-hand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.recorder.updateNote(sel.id, { hand: (btn as HTMLElement).dataset.hand as Hand });
        this.render();
      });
    });

    this.container.querySelectorAll('[data-finger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.recorder.updateNote(sel.id, { finger: Number((btn as HTMLElement).dataset.finger) as FingerNumber });
        this.render();
      });
    });

    this.container.querySelector('[data-act="delete"]')?.addEventListener('click', () => {
      this.recorder.deleteNote(sel.id);
      this.selectedNoteId = this.recorder.notes[0]?.id ?? null;
      this.render();
    });
  }

  private escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
