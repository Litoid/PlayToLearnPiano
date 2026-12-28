// made by alienGraphs | 60fps glowing hit-line sparks and floating judgment effects

// ===== PARTICLE TYPES =====
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

// ===== PARTICLE SYSTEM =====
export class HitParticleSystem {
  private sparks: Spark[] = [];
  private texts: FloatingText[] = [];

  public emitBurst(x: number, y: number, color: string, count = 14): void {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const speed = 60 + Math.random() * 170;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 14,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.8 + Math.random() * 2.8,
        color,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.28,
      });
    }
  }

  public emitLabel(x: number, y: number, text: string, color: string): void {
    this.texts.push({ x, y, text, color, life: 0, maxLife: 0.65 });
  }

  public clear(): void {
    this.sparks = [];
    this.texts = [];
  }

  public updateAndDraw(ctx: CanvasRenderingContext2D, dtSec: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dtSec;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
      s.vy += 260 * dtSec;
      const alpha = Math.max(0, 1 - s.life / s.maxLife);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life += dtSec;
      if (t.life >= t.maxLife) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y -= 42 * dtSec;
      const alpha = Math.max(0, 1 - t.life / t.maxLife);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
