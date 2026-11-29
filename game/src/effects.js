// Ember & Tide: Shrine Clash — juice.
// One job: hit sparks, damage numbers, shockwave rings, floating banners and
// the screen shake that sells every hit.

import { VIEW_H, VIEW_W } from './config.js';

export class Effects {
  constructor() {
    this.sparks = [];
    this.rings = [];
    this.numbers = [];
    this.shake = 0;
    this.flash = 0;
    this.banner = null; // { text, sub, color, until }
    this.slowmo = 1;
  }

  burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (120 + Math.random() * 320) * (power || 1);
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 80,
        life: 0.35 + Math.random() * 0.25,
        max: 0.6,
        size: 2 + Math.random() * 4,
        color,
      });
    }
  }

  ring(x, y, color) {
    this.rings.push({ x, y, r: 10, life: 0.4, max: 0.4, color });
  }

  damageNumber(x, y, text, color) {
    this.numbers.push({ x, y, text, color, life: 0.9, max: 0.9 });
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  addFlash(amount) {
    this.flash = Math.min(0.6, this.flash + amount);
  }

  showBanner(text, sub, color, seconds) {
    this.banner = { text, sub: sub || '', color: color || '#ffd23d', until: seconds };
  }

  update(dt) {
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 900 * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const r of this.rings) {
      r.r += 520 * dt;
      r.life -= dt;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const n of this.numbers) {
      n.y -= 90 * dt;
      n.life -= dt;
    }
    this.numbers = this.numbers.filter((n) => n.life > 0);
    this.shake = Math.max(0, this.shake - dt * 42);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.banner) {
      this.banner.until -= dt;
      if (this.banner.until <= 0) this.banner = null;
    }
  }

  applyShake(ctx) {
    if (this.shake > 0.2) {
      const dx = (Math.random() * 2 - 1) * this.shake;
      const dy = (Math.random() * 2 - 1) * this.shake * 0.7;
      ctx.translate(dx, dy);
    }
  }

  draw(ctx) {
    for (const r of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life / r.max) * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const s of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      ctx.restore();
    }
    for (const n of this.numbers) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (n.life / n.max) * 1.6);
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10, 5, 20, 0.9)';
      ctx.strokeText(n.text, n.x, n.y);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y);
      ctx.restore();
    }
    if (this.flash > 0) {
      ctx.save();
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }
  }
}
