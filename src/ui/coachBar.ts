// made by alienGraphs | Compact floating Smart Practice Coach post-song and A-B loop control bar
import { ICONS } from '../assets/mascot';
import type { LoopDrillState, WeakSectionReport } from '../coach/practiceCoach';
import type { SessionStats } from '../types/piano';

// ===== CALLBACKS =====
export interface CoachBarCallbacks {
  onStartWeakDrill: (section: WeakSectionReport) => void;
  onExitLoop: () => void;
  onReplay: () => void;
}

// ===== COACH BAR COMPONENT =====
export class CoachBar {
  private el: HTMLElement;
  private callbacks: CoachBarCallbacks;
  private currentWeak: WeakSectionReport | null = null;

  constructor(parent: HTMLElement, callbacks: CoachBarCallbacks) {
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'coach-bar hidden';
    this.el.setAttribute('role', 'region');
    this.el.setAttribute('aria-label', 'Smart Practice Coach');
    parent.appendChild(this.el);
  }

  public hide(): void {
    this.el.classList.add('hidden');
    this.el.classList.remove('drill-active');
    this.currentWeak = null;
  }

  public showPostSong(stats: SessionStats, weak: WeakSectionReport | null): void {
    this.currentWeak = weak;
    this.el.classList.remove('hidden', 'drill-active');

    if (weak) {
      const waitStr = weak.avgHesitationMs > 0 ? ` · ${weak.avgHesitationMs}ms wait` : '';
      const errCount = weak.misses + weak.wrongKeys;
      const errStr = errCount > 0 ? `${errCount} miss${errCount === 1 ? '' : 'es'}` : 'slowest spot';
      this.el.innerHTML = `
        <div class="coach-copy">
          <div class="coach-title">Song Done · ${stats.accuracy}% Acc · Hotspot: ${this.esc(weak.label)}</div>
          <div class="coach-sub">${errStr}${waitStr} — Drill A-B loop at 75% → 90% → 100%</div>
        </div>
        <div class="coach-actions">
          <button class="pill-btn amber elastic" id="btnCoachDrill">${ICONS.loop}<span>Practice Weakest Section</span></button>
          <button class="icon-btn sm elastic" id="btnCoachReplay" title="Replay Song">${ICONS.restart}</button>
          <button class="icon-btn sm elastic" id="btnCoachClose" title="Dismiss">${ICONS.close}</button>
        </div>
      `;
      this.el.querySelector('#btnCoachDrill')?.addEventListener('click', () => {
        if (this.currentWeak) this.callbacks.onStartWeakDrill(this.currentWeak);
      });
    } else {
      this.el.innerHTML = `
        <div class="coach-copy">
          <div class="coach-title">Clean Run! ${stats.accuracy}% Acc · 🔥${stats.maxStreak} Streak</div>
          <div class="coach-sub">No weak spots detected — try Hard difficulty or faster tempo!</div>
        </div>
        <div class="coach-actions">
          <button class="pill-btn sm accent elastic" id="btnCoachReplay">${ICONS.restart}<span>Replay</span></button>
          <button class="icon-btn sm elastic" id="btnCoachClose" title="Dismiss">${ICONS.close}</button>
        </div>
      `;
    }

    this.el.querySelector('#btnCoachReplay')?.addEventListener('click', () => {
      this.hide();
      this.callbacks.onReplay();
    });
    this.el.querySelector('#btnCoachClose')?.addEventListener('click', () => this.hide());
  }

  public showActiveLoop(loop: Readonly<LoopDrillState>): void {
    this.el.classList.remove('hidden');
    this.el.classList.add('drill-active');
    const stagesHtml = loop.stages
      .map((s, idx) => {
        const cls = idx < loop.stageIndex ? 'done' : idx === loop.stageIndex ? 'active' : '';
        return `<span class="coach-stage ${cls}">${Math.round(s * 100)}%</span>`;
      })
      .join('');

    this.el.innerHTML = `
      <div class="coach-copy">
        <div class="coach-title">A-B Loop: ${this.esc(loop.sectionLabel)}</div>
        <div class="coach-stages">${stagesHtml}</div>
      </div>
      <div class="coach-actions">
        <button class="pill-btn sm danger elastic" id="btnCoachExitLoop">${ICONS.close}<span>Exit Loop</span></button>
      </div>
    `;
    this.el.querySelector('#btnCoachExitLoop')?.addEventListener('click', () => {
      this.hide();
      this.callbacks.onExitLoop();
    });
  }

  private esc(raw: string): string {
    return raw.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  }
}
