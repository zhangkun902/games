export class EffectsManager {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.toasts = [];
    this.shakeTime = 0;
    this.shakeDuration = 0.001;
    this.shakeIntensity = 0;

    // 远景动态漂浮赛博灯笼与光斑
    this.lanterns = Array.from({ length: 9 }, (_, i) => ({
      x: 35 + i * 48 + (i % 2) * 14,
      y: 95 + (i % 3) * 48,
      size: 8 + (i % 3) * 4,
      speedY: 4 + (i % 4) * 2,
      phase: i * 1.1,
      color: i % 3 === 0 ? '#FF2A85' : i % 3 === 1 ? '#FFD166' : '#00F5D4'
    }));

    // 动态风线粒子
    this.windStreaks = Array.from({ length: 14 }, (_, i) => ({
      x: (i * 67) % 450,
      y: 250 + (i * 29) % 340,
      len: 22 + (i % 4) * 12,
      alpha: 0.16 + (i % 3) * 0.08
    }));
  }

  triggerShake(intensity = 6, duration = 0.24) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(0.05, duration);
    this.shakeTime = duration;
  }

  pushToast(title, subtitle = '', color = '#00F5D4') {
    this.toasts.push({
      title,
      subtitle,
      color,
      elapsed: 0,
      duration: 2.1
    });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  clearGameplayEffects() {
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }

  spawnFloatingText(x, y, text, { color = '#FFD166', size = 20, subtext = '' } = {}) {
    this.floatingTexts.push({
      x,
      y,
      text,
      subtext,
      color,
      size,
      vy: -58,
      elapsed: 0,
      duration: 1.05
    });
  }

  spawnShockwave(x, y, { color = '#FFD166', maxRadius = 68, duration = 0.48, lineWidth = 4 } = {}) {
    this.shockwaves.push({
      x,
      y,
      color,
      maxRadius,
      duration,
      lineWidth,
      elapsed: 0
    });
  }

  spawnConfetti(x, y, count = 28) {
    const palette = ['#00F5D4', '#FF2A85', '#FFD166', '#9B5DE5', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 75 + Math.random() * 175;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 70,
        gravity: 280,
        size: 3.5 + Math.random() * 4.5,
        color: palette[i % palette.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        shape: i % 2 === 0 ? 'rect' : 'circle',
        elapsed: 0,
        duration: 0.65 + Math.random() * 0.45
      });
    }
  }

  spawnSparks(x, y, color = '#FFD166', count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * Math.random();
      const speed = 55 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
        vy: Math.sin(angle) * speed - 20,
        gravity: 340,
        size: 2.2 + Math.random() * 2.5,
        color,
        rotation: 0,
        vRot: 0,
        shape: 'circle',
        elapsed: 0,
        duration: 0.35 + Math.random() * 0.25
      });
    }
  }

  update(dt, wind = 0) {
    // 屏幕震动衰减
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    // 远景灯笼漂浮
    for (const l of this.lanterns) {
      l.y -= l.speedY * dt;
      if (l.y < 55) l.y = 265;
    }

    // 风线粒子流动
    if (Math.abs(wind) > 0.08) {
      for (const s of this.windStreaks) {
        s.x += wind * 95 * dt;
        if (s.x > 465) s.x = -25;
        if (s.x < -25) s.x = 465;
      }
    }

    // 冲击波更新
    this.shockwaves = this.shockwaves.filter((sw) => {
      sw.elapsed += dt;
      return sw.elapsed < sw.duration;
    });

    // 粒子更新
    this.particles = this.particles.filter((p) => {
      p.elapsed += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      return p.elapsed < p.duration;
    });

    // 飘字更新
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.elapsed += dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      return ft.elapsed < ft.duration;
    });

    // 横幅队列推进：每次仅优雅展示队首 1 条通知，避免多条堆叠遮挡主界面
    if (this.toasts.length > 0) {
      this.toasts[0].elapsed += dt;
      if (this.toasts[0].elapsed >= this.toasts[0].duration) {
        this.toasts.shift();
      }
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeIntensity <= 0) {
      return { x: 0, y: 0 };
    }
    const factor = this.shakeTime / this.shakeDuration;
    const amp = this.shakeIntensity * factor;
    return {
      x: (Math.random() * 2 - 1) * amp,
      y: (Math.random() * 2 - 1) * amp
    };
  }

  renderBackdropLanterns(ctx, timeSec) {
    ctx.save();
    for (const l of this.lanterns) {
      const sway = Math.sin(timeSec * 1.6 + l.phase) * 8;
      const lx = l.x + sway;
      const ly = l.y;
      const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, l.size * 2.4);
      g.addColorStop(0, l.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      ctx.arc(lx, ly, l.size * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.72;
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.ellipse(lx, ly, l.size * 0.85, l.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderWindStreaks(ctx, wind) {
    if (Math.abs(wind) <= 0.08) return;
    ctx.save();
    ctx.strokeStyle = wind > 0 ? '#00F5D4' : '#FF2A85';
    ctx.lineCap = 'round';
    for (const s of this.windStreaks) {
      ctx.globalAlpha = s.alpha * Math.min(1, Math.abs(wind) / 1.4);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len * Math.sign(wind), s.y - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderForegroundEffects(ctx, timeSec, { feverActive = false, combo = 0 } = {}) {
    // 1. 连击火焰/狂热全屏律动边框
    if (feverActive || combo >= 3) {
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * (feverActive ? 10 : 5));
      ctx.strokeStyle = feverActive
        ? `rgba(255, 42, 133, ${0.35 + 0.35 * pulse})`
        : `rgba(255, 209, 102, ${0.2 + 0.2 * pulse})`;
      ctx.lineWidth = feverActive ? 10 : 5;
      ctx.strokeRect(2, 2, 446, 796);

      if (feverActive) {
        ctx.strokeStyle = `rgba(0, 245, 212, ${0.3 + 0.3 * (1 - pulse)})`;
        ctx.lineWidth = 4;
        ctx.strokeRect(7, 7, 436, 786);
      }
      ctx.restore();
    }

    // 2. 冲击波
    for (const sw of this.shockwaves) {
      const p = sw.elapsed / sw.duration;
      const r = sw.maxRadius * (0.2 + 0.8 * p);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * (1 - p * 0.6);
      ctx.beginPath();
      ctx.ellipse(sw.x, sw.y, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 彩带与火星粒子
    for (const pt of this.particles) {
      const p = pt.elapsed / pt.duration;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotation);
      ctx.fillStyle = pt.color;
      if (pt.shape === 'rect') {
        ctx.fillRect(-pt.size * 0.6, -pt.size * 0.35, pt.size * 1.2, pt.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. 暴击飘字
    for (const ft of this.floatingTexts) {
      const p = ft.elapsed / ft.duration;
      const scale = p < 0.18 ? 0.7 + (p / 0.18) * 0.45 : 1.15 - (p - 0.18) * 0.2;
      ctx.save();
      ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${ft.size}px sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(9, 8, 24, 0.9)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      if (ft.subtext) {
        ctx.font = 'bold 12px sans-serif';
        ctx.strokeText(ft.subtext, 0, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(ft.subtext, 0, 20);
      }
      ctx.restore();
    }

    // 5. Toast 徽章通知（置于串灯与摊位牌匾之间的夜空区，不遮挡雨棚与HUD）
    if (this.toasts.length > 0) {
      const t = this.toasts[0];
      const p = t.elapsed / t.duration;
      const alpha = p < 0.12 ? p / 0.12 : p > 0.84 ? (1 - p) / 0.16 : 1;
      const ty = 158;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = 'rgba(16, 14, 42, 0.92)';
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(75, ty, 300, 40, 12);
      } else {
        ctx.rect(75, ty, 300, 40);
      }
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.font = 'bold 12.5px sans-serif';
      ctx.fillText(t.title, 225, ty + (t.subtitle ? 15 : 21));
      if (t.subtitle) {
        ctx.fillStyle = '#E6EAFF';
        ctx.font = '10.5px sans-serif';
        ctx.fillText(t.subtitle, 225, ty + 31);
      }
      ctx.restore();
    }
  }
}
