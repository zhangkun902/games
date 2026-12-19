export class EffectsManager {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.toasts = [];
    this.shakeTime = 0;
    this.shakeDuration = 0.001;
    this.shakeIntensity = 0;

    // 远景老街暖黄灯火与桂花飘絮微光
    this.lanterns = Array.from({ length: 8 }, (_, i) => ({
      x: 42 + i * 52 + (i % 2) * 10,
      y: 110 + (i % 3) * 42,
      size: 4 + (i % 3) * 2.5,
      speedY: 3.2 + (i % 3) * 1.4,
      phase: i * 1.1,
      color: i % 3 === 0 ? '#FFD88A' : i % 3 === 1 ? '#FFB86C' : '#F26444'
    }));

    // 随巷风飘拂的暖光柳叶/桂花风絮
    this.windStreaks = Array.from({ length: 12 }, (_, i) => ({
      x: (i * 67) % 450,
      y: 230 + (i * 31) % 330,
      len: 16 + (i % 4) * 10,
      alpha: 0.15 + (i % 3) * 0.07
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
    const palette = ['#D93829', '#F2B84B', '#FFE8A3', '#3D9970', '#FF9248'];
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

  update(dt, wind = 0, viewWidth = 450) {
    // 屏幕震动衰减
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    // 远景灯笼漂浮
    for (const l of this.lanterns) {
      l.y -= l.speedY * dt;
      if (l.y < 48) l.y = 225;
    }

    // 风线粒子流动
    if (Math.abs(wind) > 0.08) {
      for (const s of this.windStreaks) {
        s.x += wind * 95 * dt;
        if (s.x > viewWidth + 20) s.x = -25;
        if (s.x < -25) s.x = viewWidth + 20;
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

  renderBackdropLanterns(ctx, timeSec, viewWidth = 450) {
    const scaleX = viewWidth / 450;
    ctx.save();
    for (const l of this.lanterns) {
      const sway = Math.sin(timeSec * 1.6 + l.phase) * 8;
      const lx = l.x * scaleX + sway;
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
    ctx.strokeStyle = 'rgba(255, 232, 182, 0.85)';
    ctx.lineCap = 'round';
    for (const s of this.windStreaks) {
      ctx.globalAlpha = s.alpha * Math.min(1, Math.abs(wind) / 1.5);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len * Math.sign(wind), s.y + 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderForegroundEffects(ctx, timeSec, { feverActive = false, combo = 0, viewWidth = 450 } = {}) {
    // 1. 连中喜庆金边 / 鸿运当头红金灯火边框
    if (feverActive || combo >= 3) {
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * (feverActive ? 9 : 4.5));
      ctx.strokeStyle = feverActive
        ? `rgba(217, 56, 41, ${0.38 + 0.34 * pulse})`
        : `rgba(242, 184, 75, ${0.22 + 0.2 * pulse})`;
      ctx.lineWidth = feverActive ? 9 : 4.5;
      ctx.strokeRect(2, 2, viewWidth - 4, 796);

      if (feverActive) {
        ctx.strokeStyle = `rgba(242, 184, 75, ${0.35 + 0.3 * (1 - pulse)})`;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(7, 7, viewWidth - 14, 786);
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

    // 5. Toast 徽章通知（水平居中于夜空区，不遮挡顶栏与地摊）
    if (this.toasts.length > 0) {
      const t = this.toasts[0];
      const p = t.elapsed / t.duration;
      const alpha = p < 0.12 ? p / 0.12 : p > 0.84 ? (1 - p) / 0.16 : 1;
      const cx = viewWidth * 0.5;
      const ty = 118;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = 'rgba(38, 22, 16, 0.94)';
      ctx.strokeStyle = t.color || '#F2B84B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(cx - 155, ty, 310, 38, 10);
      } else {
        ctx.rect(cx - 155, ty, 310, 38);
      }
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = t.color || '#F2B84B';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(t.title, cx, ty + (t.subtitle ? 14 : 20));
      if (t.subtitle) {
        ctx.fillStyle = '#FFF4E0';
        ctx.font = '10px sans-serif';
        ctx.fillText(t.subtitle, cx, ty + 29);
      }
      ctx.restore();
    }
  }
}
