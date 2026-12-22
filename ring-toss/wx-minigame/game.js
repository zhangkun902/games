/**
 * 《老街套圈王》小游戏运行包
 */
(function () {
  'use strict';
  const LOGICAL_WIDTH = 450;
  const LOGICAL_HEIGHT = 800;

// ---- [platform/wxAdapter.js] ----
function createWxAdapter(wxApi = globalThis.wx) {
  const sys = wxApi.getSystemInfoSync ? wxApi.getSystemInfoSync() : {
    windowWidth: 375,
    windowHeight: 667,
    pixelRatio: 2,
    safeArea: { top: 24, bottom: 655 }
  };
  const dpr = Math.min(sys.pixelRatio || 2, 3);
  const winW = sys.windowWidth || 375;
  const winH = sys.windowHeight || 667;
  const clampedRatio = Math.max(LOGICAL_WIDTH / LOGICAL_HEIGHT, Math.min(0.76, winW / winH));
  const logicalWidth = Math.round(LOGICAL_HEIGHT * clampedRatio);

  const canvas = wxApi.createCanvas();
  canvas.width = Math.round(logicalWidth * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);

  // 计算顶部胶囊按钮安全区高度并映射至 800 逻辑高度
  let safeTopPx = sys.safeArea ? sys.safeArea.top : 24;
  if (typeof wxApi.getMenuButtonBoundingClientRect === 'function') {
    try {
      const menuRect = wxApi.getMenuButtonBoundingClientRect();
      if (menuRect && menuRect.bottom) {
        safeTopPx = Math.max(safeTopPx, menuRect.bottom + 6);
      }
    } catch {}
  }
  const safeTopLogical = Math.round((safeTopPx / winH) * LOGICAL_HEIGHT);
  const safeBottomPx = sys.safeArea ? Math.max(0, winH - sys.safeArea.bottom) : 0;
  const safeBottomLogical = Math.round((safeBottomPx / winH) * LOGICAL_HEIGHT);

  const listeners = { down: [], move: [], up: [], resize: [] };

  function toLogical(touch) {
    return {
      x: Math.max(0, Math.min(logicalWidth, (touch.clientX / winW) * logicalWidth)),
      y: Math.max(0, Math.min(LOGICAL_HEIGHT, (touch.clientY / winH) * LOGICAL_HEIGHT))
    };
  }

  if (typeof wxApi.onTouchStart === 'function') {
    wxApi.onTouchStart((res) => {
      const t = res.changedTouches && res.changedTouches[0];
      if (!t) return;
      const pt = toLogical(t);
      for (const fn of listeners.down) fn(pt, res);
    });
    wxApi.onTouchMove((res) => {
      const t = res.changedTouches && res.changedTouches[0];
      if (!t) return;
      const pt = toLogical(t);
      for (const fn of listeners.move) fn(pt, res);
    });
    const handleEnd = (res) => {
      const t = res.changedTouches && res.changedTouches[0];
      if (!t) return;
      const pt = toLogical(t);
      for (const fn of listeners.up) fn(pt, res);
    };
    wxApi.onTouchEnd(handleEnd);
    if (typeof wxApi.onTouchCancel === 'function') {
      wxApi.onTouchCancel(handleEnd);
    }
  }

  const openDataContext = typeof wxApi.getOpenDataContext === 'function'
    ? wxApi.getOpenDataContext()
    : null;

  if (openDataContext && openDataContext.canvas) {
    openDataContext.canvas.width = Math.round(380 * dpr);
    openDataContext.canvas.height = Math.round(440 * dpr);
  }

  return {
    platform: 'wx',
    getCanvas() {
      return canvas;
    },
    getContext() {
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return ctx;
    },
    getViewport() {
      return {
        width: logicalWidth,
        height: LOGICAL_HEIGHT,
        dpr,
        safeArea: {
          top: Math.max(16, Math.min(88, safeTopLogical)),
          bottom: Math.max(8, Math.min(44, safeBottomLogical)),
          left: 0,
          right: 0
        }
      };
    },
    onPointerDown(fn) { listeners.down.push(fn); },
    onPointerMove(fn) { listeners.move.push(fn); },
    onPointerUp(fn) { listeners.up.push(fn); },
    onResize(fn) { listeners.resize.push(fn); },
    emitPointer(type, pt) {
      const list = listeners[type];
      if (list) {
        for (const fn of list) fn(pt);
      }
    },
    getStorage(key, fallback = null) {
      try {
        const val = wxApi.getStorageSync(key);
        if (val === '' || val === undefined || val === null) return fallback;
        return typeof val === 'string' ? JSON.parse(val) : val;
      } catch {
        return fallback;
      }
    },
    setStorage(key, value) {
      try {
        wxApi.setStorageSync(key, JSON.stringify(value));
      } catch {}
    },
    vibrate(type = 'light') {
      try {
        if (typeof wxApi.vibrateShort === 'function') {
          wxApi.vibrateShort({ type: type === 'heavy' ? 'heavy' : type === 'medium' ? 'medium' : 'light' });
        }
      } catch {}
    },
    requestNickname(currentName) {
      if (typeof wxApi.showKeyboard !== 'function') {
        return Promise.resolve(currentName);
      }
      return new Promise((resolve) => {
        const onConfirm = (res) => {
          cleanup();
          const v = (res && res.value ? res.value : '').trim();
          resolve(v || currentName);
        };
        const onComplete = () => {
          cleanup();
          resolve(null);
        };
        const cleanup = () => {
          if (wxApi.offKeyboardConfirm) wxApi.offKeyboardConfirm(onConfirm);
          if (wxApi.offKeyboardComplete) wxApi.offKeyboardComplete(onComplete);
        };
        if (wxApi.onKeyboardConfirm) wxApi.onKeyboardConfirm(onConfirm);
        if (wxApi.onKeyboardComplete) wxApi.onKeyboardComplete(onComplete);
        wxApi.showKeyboard({
          defaultValue: currentName || '',
          maxLength: 12,
          multiple: false,
          confirmHold: false,
          confirmType: 'done'
        });
      });
    },
    submitCloudScore({ campaignScore = 0, endlessScore = 0, totalStars = 0 } = {}) {
      try {
        if (typeof wxApi.setUserCloudStorage === 'function') {
          wxApi.setUserCloudStorage({
            KVDataList: [
              { key: 'campaign_score', value: String(campaignScore) },
              { key: 'endless_score', value: String(endlessScore) },
              { key: 'total_stars', value: String(totalStars) }
            ]
          });
        }
        if (openDataContext && typeof openDataContext.postMessage === 'function') {
          openDataContext.postMessage({
            type: 'UPDATE_SCORE',
            campaignScore,
            endlessScore,
            totalStars
          });
        }
      } catch {}
    },
    getOpenDataCanvas() {
      return openDataContext ? openDataContext.canvas : null;
    },
    postOpenDataMessage(msg) {
      try {
        if (openDataContext && typeof openDataContext.postMessage === 'function') {
          openDataContext.postMessage(msg);
        }
      } catch {}
    },
    requestFrame(cb) {
      if (typeof requestAnimationFrame === 'function') {
        return requestAnimationFrame(cb);
      }
      return setTimeout(() => cb(Date.now()), 16);
    },
    cancelFrame(id) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(id);
      } else {
        clearTimeout(id);
      }
    },
    now() {
      return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    }
  };
}

// ---- [audio/synthAudio.js] ----
const PENTATONIC_BASS = [110, 130.81, 146.83, 164.81, 196.0, 164.81, 146.83, 130.81];
const PENTATONIC_ARP = [440, 523.25, 587.33, 659.25, 783.99, 880, 659.25, 587.33];
class SynthAudioEngine {
  constructor({ muted = false } = {}) {
    this.muted = Boolean(muted);
    this.ctx = null;
    this.bgmStep = 0;
    this.bgmTimer = 0;
    this.lastChargePulseAt = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    try {
      if (typeof globalThis.AudioContext === 'function') {
        this.ctx = new globalThis.AudioContext();
      } else if (typeof globalThis.webkitAudioContext === 'function') {
        this.ctx = new globalThis.webkitAudioContext();
      } else if (typeof globalThis.wx !== 'undefined' && typeof globalThis.wx.createWebAudioContext === 'function') {
        this.ctx = globalThis.wx.createWebAudioContext();
      }
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  unlock() {
    this.ensureContext();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMuted() {
    this.muted = !this.muted;
    if (!this.muted) this.ensureContext();
    return this.muted;
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.14, gain = 0.12, delay = 0 } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), start + duration);
      }
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(gain, start + Math.min(0.015, duration * 0.25));
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {}
  }

  playUiClick() {
    this.playTone({ freq: 680, endFreq: 960, type: 'triangle', duration: 0.06, gain: 0.08 });
  }

  playChargePulse(powerRatio, inSweetSpot) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.currentTime - this.lastChargePulseAt < 0.11) return;
    this.lastChargePulseAt = ctx.currentTime;
    const base = 260 + powerRatio * 280 + (inSweetSpot ? 120 : 0);
    this.playTone({
      freq: base,
      endFreq: base * 1.08,
      type: inSweetSpot ? 'triangle' : 'sine',
      duration: 0.06,
      gain: inSweetSpot ? 0.07 : 0.04
    });
  }

  playToss(isPerfect = false, isFlick = false) {
    // 抖腕破空呼啸 + 竹藤离手轻响
    this.playTone({
      freq: isFlick ? 250 : 210,
      endFreq: isFlick ? 720 : 620,
      type: 'sine',
      duration: 0.17,
      gain: 0.11
    });
    this.playTone({ freq: 520, endFreq: 280, type: 'triangle', duration: 0.045, gain: 0.06 });
    if (isPerfect) {
      this.playTone({ freq: 880, endFreq: 1320, type: 'triangle', duration: 0.18, gain: 0.11, delay: 0.04 });
      this.playTone({ freq: 1320, endFreq: 1760, type: 'sine', duration: 0.22, gain: 0.09, delay: 0.10 });
    }
  }

  playTableBounce(intensity = 0.8) {
    const amp = Math.max(0.15, Math.min(1, intensity));
    // 木台低频闷响 + 竹藤圈清脆拍击声
    this.playTone({ freq: 175, endFreq: 62, type: 'triangle', duration: 0.075, gain: 0.11 * amp });
    this.playTone({ freq: 1120, endFreq: 420, type: 'triangle', duration: 0.038, gain: 0.065 * amp, delay: 0.005 });
  }

  playTableSettle() {
    // 套圈平躺落定时的细密竹圈滚颤连响
    [0, 0.055, 0.10, 0.135].forEach((d, idx) => {
      const decay = 1 - idx * 0.22;
      this.playTone({
        freq: 760 + idx * 70,
        endFreq: 340,
        type: 'triangle',
        duration: 0.03,
        gain: 0.042 * decay,
        delay: d
      });
    });
  }

  playNeckHang() {
    // 套圈挂住奖品脖颈摇晃的清脆双连磕碰声
    this.playTone({ freq: 980, endFreq: 480, type: 'triangle', duration: 0.05, gain: 0.085 });
    this.playTone({ freq: 840, endFreq: 430, type: 'triangle', duration: 0.05, gain: 0.065, delay: 0.09 });
    this.playTone({ freq: 760, endFreq: 390, type: 'triangle', duration: 0.045, gain: 0.05, delay: 0.19 });
  }

  playSlideSettle() {
    // 套圈顺滑套到底座时的扎实落底木击声
    this.playTone({ freq: 240, endFreq: 95, type: 'triangle', duration: 0.08, gain: 0.095 });
    this.playTone({ freq: 920, endFreq: 540, type: 'sine', duration: 0.05, gain: 0.075, delay: 0.01 });
  }

  playSwish(combo = 1) {
    const scaleBoost = Math.min(1.45, 1 + (combo - 1) * 0.06);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone({
        freq: n * scaleBoost,
        type: idx < 3 ? 'triangle' : 'sine',
        duration: 0.22,
        gain: 0.11,
        delay: idx * 0.045
      });
    });
  }

  playCatch(combo = 1, isMulti = false) {
    const scaleBoost = Math.min(1.4, 1 + (combo - 1) * 0.06);
    const notes = isMulti ? [440, 554.37, 659.25, 880, 1108.7] : [440, 554.37, 659.25];
    notes.forEach((n, idx) => {
      this.playTone({
        freq: n * scaleBoost,
        type: 'triangle',
        duration: 0.17,
        gain: 0.1,
        delay: idx * 0.048
      });
    });
  }

  playRimBounce() {
    this.playTone({ freq: 920, endFreq: 310, type: 'square', duration: 0.11, gain: 0.06 });
    this.playTone({ freq: 610, endFreq: 240, type: 'triangle', duration: 0.14, gain: 0.07, delay: 0.05 });
  }

  playShieldBreak() {
    this.playTone({ freq: 1240, endFreq: 420, type: 'sawtooth', duration: 0.16, gain: 0.07 });
    this.playTone({ freq: 740, endFreq: 980, type: 'triangle', duration: 0.18, gain: 0.09, delay: 0.05 });
  }

  playBombShock() {
    this.playTone({ freq: 180, endFreq: 48, type: 'sawtooth', duration: 0.34, gain: 0.14 });
    this.playTone({ freq: 420, endFreq: 130, type: 'square', duration: 0.22, gain: 0.08, delay: 0.04 });
  }

  playMysteryOpen() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => {
      this.playTone({ freq: n, type: 'sine', duration: 0.15, gain: 0.09, delay: i * 0.04 });
    });
  }

  playFeverTrigger() {
    const notes = [329.63, 440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.playTone({ freq: n, type: 'sawtooth', duration: 0.2, gain: 0.07, delay: i * 0.04 });
    });
  }

  playVictory(stars = 3) {
    const fanfare = stars >= 3
      ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5]
      : [440, 554.37, 659.25, 880];
    fanfare.forEach((n, i) => {
      this.playTone({
        freq: n,
        type: 'triangle',
        duration: i === fanfare.length - 1 ? 0.38 : 0.15,
        gain: 0.11,
        delay: i * 0.085
      });
    });
  }

  playGameOver() {
    [392, 349.23, 311.13, 261.63].forEach((n, i) => {
      this.playTone({ freq: n, type: 'sine', duration: 0.22, gain: 0.09, delay: i * 0.1 });
    });
  }

  tickBgm(dt, { active = false, fever = false } = {}) {
    if (this.muted || !active || !this.ctx || this.ctx.state !== 'running') return;
    const stepInterval = fever ? 0.19 : 0.25;
    this.bgmTimer += dt;
    if (this.bgmTimer < stepInterval) return;
    this.bgmTimer %= stepInterval;

    const idx = this.bgmStep % PENTATONIC_BASS.length;
    if (this.bgmStep % 2 === 0) {
      this.playTone({
        freq: PENTATONIC_BASS[idx] * (fever ? 1.122 : 1),
        type: 'triangle',
        duration: 0.18,
        gain: 0.032
      });
    }
    this.playTone({
      freq: PENTATONIC_ARP[(this.bgmStep * 3) % PENTATONIC_ARP.length] * (fever ? 1.122 : 1),
      type: 'sine',
      duration: 0.11,
      gain: fever ? 0.032 : 0.02
    });
    this.bgmStep += 1;
  }
}

// ---- [data/difficulties.js] ----
const DEFAULT_DIFFICULTY = 'normal';
const DIFFICULTY_CONFIGS = {
  easy: {
    id: 'easy',
    name: '简单',
    fullName: '简单 · 景区体验',
    shortDesc: '显示抛物线与落点圈 · 大圈口易套中',
    detailDesc: '显示力度+方向+轨迹落点 · 圈口1.08x · 积分1.0x',
    badgeColor: '#3D9970',
    badgeTextColor: '#FFFDF7',
    ringRadiusMultiplier: 1.08,
    catchMarginBonus: 2.2,
    rimBounceRestitution: 0.36,
    windMultiplier: 0.6,
    gustVariance: 0,
    scoreMultiplier: 1.0,
    coinMultiplier: 1.0,
    showPowerBar: true,
    showDirectionArrow: true,
    showTrajectory: true,
    showLandingReticle: true,
    showSweetSpotRing: true,
    windHudMode: 'exact'
  },
  normal: {
    id: 'normal',
    name: '一般',
    fullName: '一般 · 老街熟手',
    shortDesc: '仅显示力度与方向 · 无落点准星 · 1.35x积分',
    detailDesc: '仅显示力度条+方向箭头 · 凭眼力估远近 · 积分1.35x',
    badgeColor: '#D9822B',
    badgeTextColor: '#FFFDF7',
    ringRadiusMultiplier: 1.0,
    catchMarginBonus: 0,
    rimBounceRestitution: 0.44,
    windMultiplier: 1.0,
    gustVariance: 0.08,
    scoreMultiplier: 1.35,
    coinMultiplier: 1.3,
    showPowerBar: true,
    showDirectionArrow: true,
    showTrajectory: false,
    showLandingReticle: false,
    showSweetSpotRing: true,
    windHudMode: 'grade'
  },
  hard: {
    id: 'hard',
    name: '困难',
    fullName: '困难 · 摊主克星',
    shortDesc: '仅显示纯力度条 · 观灯穗辨风 · 1.85x高倍冲榜',
    detailDesc: '仅显示力度(无方向/无落点) · 窄圈高弹 · 积分1.85x',
    badgeColor: '#C82829',
    badgeTextColor: '#FFFDF7',
    ringRadiusMultiplier: 0.90,
    catchMarginBonus: -1.8,
    rimBounceRestitution: 0.58,
    windMultiplier: 1.25,
    gustVariance: 0.22,
    scoreMultiplier: 1.85,
    coinMultiplier: 1.7,
    showPowerBar: true,
    showDirectionArrow: false,
    showTrajectory: false,
    showLandingReticle: false,
    showSweetSpotRing: false,
    windHudMode: 'natural'
  }
};
const DIFFICULTY_LIST = [
  DIFFICULTY_CONFIGS.easy,
  DIFFICULTY_CONFIGS.normal,
  DIFFICULTY_CONFIGS.hard
];
function getDifficultyConfig(difficultyId) {
  return DIFFICULTY_CONFIGS[difficultyId] || DIFFICULTY_CONFIGS[DEFAULT_DIFFICULTY];
}
function getNextDifficultyId(currentId) {
  const order = ['easy', 'normal', 'hard'];
  const idx = order.indexOf(currentId);
  return order[(idx + 1) % order.length];
}

/**
 * 计算当前难度及主动道具状态下的瞄准辅助可见性规则：
 * - easy：力度 + 方向 + 轨迹 + 地面落点圈
 * - normal：仅力度 + 方向（无轨迹、无落点圈；开定风镜时临时给前段参考虚线）
 * - hard：仅纯力度条（无方向、无轨迹、无落点圈；开定风镜时临时给方向短箭头）
 */
function getAimAssistVisibility(difficultyId, { laserSight = false, feverActive = false } = {}) {
  const cfg = getDifficultyConfig(difficultyId);
  const assisted = Boolean(laserSight || feverActive);

  if (cfg.id === 'easy') {
    return {
      showPowerBar: true,
      showDirectionArrow: true,
      showTrajectory: true,
      trajectoryRatio: assisted ? 1.0 : 0.72,
      showLandingReticle: true,
      showSweetSpotRing: true,
      windHudMode: cfg.windHudMode
    };
  }

  if (cfg.id === 'normal') {
    return {
      showPowerBar: true,
      showDirectionArrow: true,
      showTrajectory: assisted,
      trajectoryRatio: assisted ? 0.45 : 0,
      showLandingReticle: false,
      showSweetSpotRing: true,
      windHudMode: cfg.windHudMode
    };
  }

  // hard
  return {
    showPowerBar: true,
    showDirectionArrow: assisted,
    showTrajectory: false,
    trajectoryRatio: 0,
    showLandingReticle: false,
    showSweetSpotRing: false,
    windHudMode: cfg.windHudMode
  };
}
function formatWindHudLabel(wind, windHudMode = 'grade', windLocked = false) {
  if (windLocked) {
    return '🧭 定风稳流中';
  }
  if (windHudMode === 'natural') {
    return '🏮 观灯穗辨风';
  }
  const abs = Math.abs(wind || 0);
  if (abs < 0.08) {
    return '🍃 无风平稳';
  }
  const arrow = wind > 0 ? '→' : '←';
  if (windHudMode === 'exact') {
    return `🍃 横风 ${arrow} ${abs.toFixed(1)}`;
  }
  const grade = abs < 0.75 ? '微风' : abs < 1.55 ? '和风' : '劲风';
  return `🍃 巷风 ${arrow} ${grade}`;
}

// ---- [data/prizes.js] ----
// 展台实物与物理碰撞统一放大系数（保持视觉绘制顶高与三维碰撞高度 1:1 像素级重合）
const STAGE_PRIZE_SCALE = 1.28;
const PRIZE_CATALOG = {
  rubber_duck: {
    id: 'rubber_duck',
    name: '大黄鸭玩偶',
    rarity: 'common',
    rarityLabel: '常见',
    baseScore: 100,
    neckRadius: 13.5,
    bodyRadius: 21.5,
    height: 50,
    primaryColor: '#FFD60A',
    accentColor: '#FF7B00',
    desc: '景区地摊前排人手一只的憨萌捏捏叫大黄鸭，圆脑袋十分好套。'
  },
  neon_cola: {
    id: 'neon_cola',
    name: '冰镇橘子汽水',
    rarity: 'common',
    rarityLabel: '常见',
    baseScore: 120,
    neckRadius: 8.8,
    bodyRadius: 18.0,
    height: 58,
    primaryColor: '#FF7A18',
    accentColor: '#FFF3D6',
    desc: '老北京胡同经典玻璃瓶橘子汽水，皇冠铁盖细长瓶颈，最地道的套圈目标！'
  },
  lucky_cat: {
    id: 'lucky_cat',
    name: '陶瓷招财金猫',
    rarity: 'rare',
    rarityLabel: '精品',
    baseScore: 180,
    neckRadius: 15.0,
    bodyRadius: 23.0,
    height: 55,
    primaryColor: '#FFF8EE',
    accentColor: '#D93829',
    desc: '景德镇白瓷烧制的摇手招财福猫，系红绳铜铃铛，喜庆讨彩头。'
  },
  astronaut: {
    id: 'astronaut',
    name: '国宝大熊猫公仔',
    rarity: 'rare',
    rarityLabel: '精品',
    baseScore: 240,
    neckRadius: 15.0,
    bodyRadius: 23.0,
    height: 60,
    primaryColor: '#F8F9FA',
    accentColor: '#3D9970',
    desc: '怀抱嫩绿鲜竹叶的圆滚滚毛绒大熊猫玩偶，古镇景区最抢手的人气王。'
  },
  crystal_orb: {
    id: 'crystal_orb',
    name: '景德镇青花瓷瓶',
    rarity: 'rare',
    rarityLabel: '精品',
    baseScore: 260,
    neckRadius: 13.0,
    bodyRadius: 21.5,
    height: 56,
    primaryColor: '#F4F8FF',
    accentColor: '#2B59C3',
    desc: '白釉泛青、手绘缠枝莲纹的束颈青花小赏瓶，圈落瓶颈清脆悦耳。'
  },
  retro_handheld: {
    id: 'retro_handheld',
    name: '怀旧掌上游戏机',
    rarity: 'epic',
    rarityLabel: '珍品',
    baseScore: 320,
    neckRadius: 16.0,
    bodyRadius: 24.0,
    height: 59,
    primaryColor: '#F2B84B',
    accentColor: '#D93829',
    desc: '童年记忆里的黄壳红键俄罗斯方块掌机，摆在中后排木箱上的紧俏货。'
  },
  cyber_lantern: {
    id: 'cyber_lantern',
    name: '古镇非遗宫灯',
    rarity: 'epic',
    rarityLabel: '珍品',
    baseScore: 350,
    neckRadius: 15.0,
    bodyRadius: 24.0,
    height: 60,
    primaryColor: '#D93829',
    accentColor: '#F2B84B',
    desc: '红木六角雕花骨架配描金红绸流苏的手工宫灯，古街夜游头号彩头。'
  },
  golden_trophy: {
    id: 'golden_trophy',
    name: '典藏酱香名酒瓶',
    rarity: 'legendary',
    rarityLabel: '重奖',
    baseScore: 460,
    neckRadius: 11.8,
    bodyRadius: 20.5,
    height: 65,
    primaryColor: '#FFFDF7',
    accentColor: '#D93829',
    desc: '栓着飘逸红丝带的乳白瓷瓶典藏名酒，每个套圈摊后排最受大爷们盯防的硬通货！'
  },
  mystery_box: {
    id: 'mystery_box',
    name: '老街锦鲤红福袋',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 160,
    neckRadius: 15.5,
    bodyRadius: 23.0,
    height: 51,
    primaryColor: '#D93829',
    accentColor: '#F2B84B',
    isSpecial: true,
    desc: '金绳束口的大红织锦「福」字盲袋！套中随机开出：+380 彩头分、+2 枚套圈或随机法宝。'
  },
  hourglass: {
    id: 'hourglass',
    name: '黄铜计时沙漏',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 130,
    neckRadius: 13.8,
    bodyRadius: 20.5,
    height: 56,
    primaryColor: '#E0A458',
    accentColor: '#FFF3D6',
    isSpecial: true,
    timeBonus: 8,
    desc: '古玩摊淘来的精铸黄铜流沙漏，限时关卡套中立即延长 +8 秒宝贵时间！'
  },
  energy_star: {
    id: 'energy_star',
    name: '喜庆大红绣球',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 150,
    neckRadius: 14.5,
    bodyRadius: 21.0,
    height: 51,
    primaryColor: '#E03131',
    accentColor: '#FFD166',
    isSpecial: true,
    feverBonus: 48,
    desc: '金丝彩绸扎制的大红喜庆绣球，套中瞬间注入 +48%「鸿运当头」双倍热力！'
  },
  bomb_peg: {
    id: 'bomb_peg',
    name: '扎手仙人掌盆栽',
    rarity: 'hazard',
    rarityLabel: '挡圈坑',
    baseScore: -120,
    neckRadius: 14.5,
    bodyRadius: 21.0,
    height: 56,
    primaryColor: '#3D9970',
    accentColor: '#C96A40',
    isHazard: true,
    desc: '摊主专门摆在名酒旁挡路的带刺仙人掌瓦盆！误套不仅弹飞套圈，还倒扣120分断连击！'
  },
  cyber_dragon: {
    id: 'cyber_dragon',
    name: '镇摊之宝·纯金祥龙',
    rarity: 'mythic',
    rarityLabel: '镇摊瑞兽',
    baseScore: 850,
    neckRadius: 17.5,
    bodyRadius: 28.5,
    height: 85,
    primaryColor: '#F2B84B',
    accentColor: '#D93829',
    isBoss: true,
    desc: '端坐朱漆祥云宝座、五爪擎珠的足金盘龙瑞兽雕像，套中它摊主当场敲锣送行！'
  }
};
const PRIZE_LIST = Object.values(PRIZE_CATALOG);
const ACTIVE_ITEMS = {
  giant_ring: {
    id: 'giant_ring',
    name: '特大号竹藤圈',
    shortName: '大藤圈',
    cost: 60,
    color: '#F2B84B',
    icon: '◎',
    desc: '本投换用超大宽口藤圈（圈口内径扩大 +45%），容错极高，稳套大件重奖与移动目标！'
  },
  magnet_ring: {
    id: 'magnet_ring',
    name: '老街吸铁巧圈',
    shortName: '吸铁圈',
    cost: 75,
    color: '#D93829',
    icon: '🧲',
    desc: '套圈飞出后半程自动向落点附近的高分重奖柔和牵引修正，并自动避开扎手仙人掌。'
  },
  laser_sight: {
    id: 'laser_sight',
    name: '定风瞄准罗盘',
    shortName: '定风镜',
    cost: 50,
    color: '#3D9970',
    icon: '⌖',
    desc: '本投完全免疫古巷横风吹偏，并按难度提供辅助线（简单显示全轨迹与落点、一般显示前段轨迹、困难显示方向线）。'
  }
};
const ITEM_LIST = Object.values(ACTIVE_ITEMS);

// ---- [data/skins.js] ----
const RING_SKINS = [
  {
    id: 'classic_gold',
    name: '原色实心藤圈',
    cost: 0,
    minStars: 0,
    outerColor: '#D9A048',
    innerColor: '#FFE4A0',
    glowColor: 'rgba(242, 184, 75, 0.55)',
    trailColors: ['#E9B44C', '#FFF1C9', '#C68428'],
    trailStyle: 'sparkle',
    desc: '老街套圈摊最经典的竹节缠胶实心藤圈，韧性十足、手感扎实。'
  },
  {
    id: 'cyber_arc',
    name: '街头亮红塑圈',
    cost: 200,
    minStars: 0,
    outerColor: '#E03131',
    innerColor: '#FF8787',
    glowColor: 'rgba(224, 49, 49, 0.6)',
    trailColors: ['#E03131', '#FF6B6B', '#FFE3E3'],
    trailStyle: 'electric',
    desc: '景区地摊最常见的朱红硬质塑料圈，色泽醒目、破风轻快。'
  },
  {
    id: 'flame_phoenix',
    name: '精铸黄铜吉环',
    cost: 380,
    minStars: 0,
    outerColor: '#E69F22',
    innerColor: '#FFF3BF',
    glowColor: 'rgba(230, 159, 34, 0.68)',
    trailColors: ['#E69F22', '#D9480F', '#FFD43B'],
    trailStyle: 'flame',
    desc: '沉甸甸的抛光黄铜圆环，飞行稳健，落台金声玉振。'
  },
  {
    id: 'aurora_ice',
    name: '温润翡翠玉环',
    cost: 520,
    minStars: 0,
    outerColor: '#2F9E66',
    innerColor: '#B2F2BB',
    glowColor: 'rgba(47, 158, 102, 0.65)',
    trailColors: ['#2F9E66', '#69DB7C', '#EBFBEE'],
    trailStyle: 'crystal',
    desc: '仿古镇玉器坊翠玉镯质感打造的通透碧绿套圈，温润典雅。'
  },
  {
    id: 'dark_matter',
    name: '紫檀鎏金御环',
    cost: 800,
    minStars: 18,
    outerColor: '#8C3B2B',
    innerColor: '#FFD166',
    glowColor: 'rgba(242, 184, 75, 0.78)',
    trailColors: ['#8C3B2B', '#D93829', '#FFD166'],
    trailStyle: 'vortex',
    desc: '小叶紫檀镶嵌足金丝线的镇街名环（18星或800铜钱解锁），宗师身份象征。'
  }
];
function getSkinById(skinId) {
  return RING_SKINS.find((s) => s.id === skinId) || RING_SKINS[0];
}

// ---- [data/achievements.js] ----
const ACHIEVEMENTS = [
  {
    id: 'first_catch',
    name: '开门见喜',
    icon: '🎯',
    desc: '首次在老街地摊成功套中任意奖品',
    rewardCoins: 40,
    check: (stats) => stats.totalCatches >= 1
  },
  {
    id: 'swish_master',
    name: '百步穿杨',
    icon: '✨',
    desc: '累计打出 5 次零擦碰「空心入套」',
    rewardCoins: 80,
    check: (stats) => stats.totalSwishes >= 5
  },
  {
    id: 'combo_king',
    name: '连中五元',
    icon: '🔥',
    desc: '单局达成 5 连中及以上',
    rewardCoins: 90,
    check: (stats) => stats.maxCombo >= 5
  },
  {
    id: 'double_hawk',
    name: '双喜临门',
    icon: '🦅',
    desc: '累计打出 2 次「完美抖腕 + 空心入套」绝佳好球',
    rewardCoins: 100,
    check: (stats) =>
      (stats.multiCatchCount || 0) >= 1 ||
      (stats.perfectSwishCount || 0) >= 2 ||
      (stats.totalSwishes || 0) >= 3
  },
  {
    id: 'fever_time',
    name: '鸿运当头',
    icon: '🏮',
    desc: '攒满热力触发「鸿运当头」双倍时刻',
    rewardCoins: 80,
    check: (stats) => stats.feverCount >= 1
  },
  {
    id: 'dragon_slayer',
    name: '镇摊捕龙手',
    icon: '🐉',
    desc: '成功抱走镇摊之宝「纯金祥龙」让老板敲锣送行',
    rewardCoins: 200,
    check: (stats) => Boolean(stats.bossDefeated)
  },
  {
    id: 'collector_pro',
    name: '满载而归',
    icon: '🏆',
    desc: '点亮至少 10 种老街地摊奖品图鉴',
    rewardCoins: 150,
    check: (stats) => Object.keys(stats.prizeCounts || {}).filter((k) => stats.prizeCounts[k] > 0).length >= 10
  },
  {
    id: 'star_champion',
    name: '老街套圈王',
    icon: '🌟',
    desc: '闯关模式累计摘得 20 颗金星',
    rewardCoins: 180,
    check: (stats) => (stats.totalStars || 0) >= 20
  }
];

// ---- [core/physics.js] ----
const STAGE_BOUNDS = {
  minX: -176,
  maxX: 176,
  minZ: 0.14,
  maxZ: 0.96,
  zWorldSpan: 340
};

// 三层实体阶梯式红毯摊位定义（由近及远逐级抬升）
const BOOTH_STEPS = [
  { tier: 1, zStart: 0.14, zEnd: 0.41, height: 0 },
  { tier: 2, zStart: 0.41, zEnd: 0.67, height: 18 },
  { tier: 3, zStart: 0.67, zEnd: 0.98, height: 36 }
];
const BASE_RING_INNER_RADIUS = 34.0;
const RING_TUBE_WIDTH = 6.5;
const GIANT_RING_SCALE = 1.45;
const GRAVITY = 1280;
const WIND_ACCEL_FACTOR = 56;

/**
 * 获取给定纵深 z 处的阶梯摊位台面高度
 */
function getBoothSurfaceHeight(z) {
  if (z >= 0.67) return 36;
  if (z >= 0.41) return 18;
  if (z >= 0.14) return 0;
  return -14;
}

/**
 * 获取奖品立于阶梯台面及专属底座之上的底部基准高度
 */
function getTargetBaseY(target) {
  return getBoothSurfaceHeight(target.z) + (target.pedestalHeight || 0);
}

/**
 * 计算奖品在局部高度 localH = y - baseY 处的分段旋转体轮廓半径：
 * - localH < 0（若有垫高木箱/红绸底座）：返回底座外径，防止套圈穿透垫箱侧面
 * - 0 ~ 0.48H：瓶肚/机身最大半径 bodyR
 * - 0.48H ~ 0.72H：瓶肩平滑收窄过渡段（bodyR -> neckR）
 * - 0.72H ~ 1.0H：细瓶颈至瓶盖顶口（顶端微收至 0.88 * neckR）
 */
function getPrizeProfileRadius(target, localH) {
  const H = target.height || 44;
  const neckR = target.neckRadius || 11.5;
  const bodyR = target.bodyRadius || 17.5;
  const pedH = target.pedestalHeight || 0;

  if (localH < 0) {
    if (pedH > 1 && localH >= -(pedH + 2)) {
      return bodyR + 8;
    }
    return 0;
  }
  if (localH > H) {
    return 0;
  }
  if (localH < 0.48 * H) {
    return bodyR;
  }
  if (localH < 0.72 * H) {
    const u = (localH - 0.48 * H) / (0.24 * H);
    const smooth = u * u * (3 - 2 * u);
    return bodyR + (neckR - bodyR) * smooth;
  }
  if (localH <= 0.90 * H) {
    return neckR;
  }
  const topU = (localH - 0.90 * H) / (0.10 * H);
  return neckR * (1 - 0.12 * topU);
}

/**
 * 计算瞄准落点处的阶梯台面/高台木箱顶面高度（移除会导致瓶前/瓶心突变的高度特判，保持抛物线自然连续）
 */
function getAimHeights(aimX, aimZ, targets = []) {
  let groundY = getBoothSurfaceHeight(aimZ);
  if (!targets || targets.length === 0) return { groundY, passY: groundY };

  for (const t of targets) {
    if (t.captured || t.pendingCatch) continue;
    if ((t.pedestalHeight || 0) <= 1) continue;
    const dx = aimX - t.x;
    const dzWorld = (aimZ - t.z) * STAGE_BOUNDS.zWorldSpan;
    const dist = Math.hypot(dx, dzWorld);
    const bodyR = t.bodyRadius || 18;
    if (dist <= bodyR + 12) {
      groundY = Math.max(groundY, getTargetBaseY(t));
    }
  }
  return { groundY, passY: groundY };
}
function getElevationAtAim(aimX, aimZ, targets = []) {
  return getAimHeights(aimX, aimZ, targets).groundY;
}

/**
 * 判定套圈是否仍处于飞行或挂脖/滑落/待入袋结算过程中（防止最后一圈提前弹结算窗）
 */
function isRingPendingCatch(ring) {
  return (
    ring.state === 'flying' ||
    ring.state === 'neck_hang' ||
    ring.state === 'sliding_down' ||
    ring.state === 'resting_caught'
  );
}

let currentStageViewWidth = 450;
function setStageViewWidth(width) {
  currentStageViewWidth = Math.max(450, Math.min(640, Number(width) || 450));
  return currentStageViewWidth;
}
function getStageProjectionMetrics(customViewWidth = null) {
  const viewWidth = customViewWidth !== null ? customViewWidth : currentStageViewWidth;
  const widthFactor = viewWidth / 450;
  // 保持 X/Y 各向同性放大倍率，使宽屏下奖品与套圈不拉伸变形且防穿模几何 100% 像素级重合
  const camZoom = 1 + Math.max(0, widthFactor - 1) * 0.24;
  const projFactor = 1.30 * camZoom;
  return {
    viewWidth,
    widthFactor,
    camZoom,
    projFactor
  };
}

/**
 * 将 2.5D/3D 世界坐标 (x, y, z) 近景广角透视投影至逻辑画布坐标
 */
function projectWorldToScreen(x, y = 0, z = 0, customViewWidth = null) {
  const { viewWidth, projFactor } = getStageProjectionMetrics(customViewWidth);
  const clampedZ = Math.max(-0.08, Math.min(1.18, z));
  const scale = 1 / (1 + Math.max(0, clampedZ) * 0.74);
  const floorY = -474 + 1227 * scale;
  const screenX = viewWidth * 0.5 + x * scale * projFactor;
  const screenY = floorY - y * scale * projFactor;
  return {
    x: screenX,
    y: screenY,
    floorY,
    scale,
    projFactor,
    viewWidth
  };
}

/**
 * 将近景发射平面 (z = 0) 上的屏幕坐标精确逆投影回世界坐标 (worldX, worldY)
 */
function screenToWorldAtNearPlane(screenX, screenY, customViewWidth = null) {
  const { viewWidth, projFactor } = getStageProjectionMetrics(customViewWidth);
  const worldX = (screenX - viewWidth * 0.5) / projFactor;
  const worldY = Math.max(8, (753 - screenY) / projFactor);
  return { worldX, worldY };
}

/**
 * 根据蓄力相位 [0..1) 判定是否处于完美出手 (Perfect Release) 呼吸甜区
 */
function computeReleaseQuality(chargeTimer) {
  // 1.3s 一个呼吸周期，缩圈半径系数从 1.65 收缩至 0.75
  const cycle = (chargeTimer % 1.3) / 1.3;
  const ringFactor = 1.65 - cycle * 0.9;
  const delta = Math.abs(ringFactor - 1.0);
  const isPerfect = delta <= 0.13;
  const isGreat = !isPerfect && delta <= 0.24;
  return {
    cycle,
    ringFactor,
    isPerfect,
    isGreat,
    windDamping: isPerfect ? 0.65 : 1.0,
    scoreMultiplier: isPerfect ? 1.25 : 1.0
  };
}

/**
 * 将玩家在发射区的拖拽向量转换为世界瞄准落点与初速度参数
 * 同时自然兼容「向上推射瞄准」与「向下拉弓弹射」两种直觉手势
 */
function screenAimToLaunchParams(startPt, currentPt) {
  const dx = currentPt.x - startPt.x;
  const dy = currentPt.y - startPt.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 14) {
    return { valid: false, power: 0, aimX: 0, aimZ: 0.25, mode: 'drag' };
  }

  let power;
  let aimX;
  if (dy <= 0) {
    // 向上推向展台瞄准
    power = Math.max(0.12, Math.min(1.0, (-dy) / 235));
    aimX = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, dx * 1.35));
  } else {
    // 向下弹弓拉动瞄准
    power = Math.max(0.12, Math.min(1.0, dy / 170));
    aimX = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, -dx * 1.5));
  }

  const aimZ = STAGE_BOUNDS.minZ + power * (STAGE_BOUNDS.maxZ - STAGE_BOUNDS.minZ);
  return {
    valid: true,
    power,
    aimX,
    aimZ,
    mode: dy <= 0 ? 'push' : 'slingshot'
  };
}

/**
 * 识别真实套圈「向前快速甩腕 (Flick / Swipe Toss)」手势：
 * 采样最近 ~80ms 内的指针移动速度向量，若存在显著向上甩动速度，则按真实甩腕力度与偏角发射
 */
function computeFlickLaunchParams(pointerHistory = [], startPt = null, endPt = null) {
  if (!Array.isArray(pointerHistory) || pointerHistory.length < 2) {
    return null;
  }
  const latest = pointerHistory[pointerHistory.length - 1];
  // 选取 25ms~95ms 前的采样点计算瞬时甩腕速度
  let anchor = pointerHistory[0];
  for (let i = pointerHistory.length - 2; i >= 0; i--) {
    const dtMs = latest.t - pointerHistory[i].t;
    anchor = pointerHistory[i];
    if (dtMs >= 35 && dtMs <= 105) break;
  }

  const dtSec = Math.max(0.012, (latest.t - anchor.t) / 1000);
  if (dtSec > 0.22) return null;

  const vxPx = (latest.x - anchor.x) / dtSec;
  const vyPx = (latest.y - anchor.y) / dtSec;
  const totalDy = startPt && endPt ? endPt.y - startPt.y : latest.y - anchor.y;

  // 必须为明显向上快速滑动甩出（向上速度 > 360px/s 且整体位移向上）
  if (vyPx > -360 || totalDy > -16) {
    return null;
  }

  const upSpeed = -vyPx;
  const speedNorm = Math.max(0, Math.min(1, (upSpeed - 360) / 1280));
  const dragPower = startPt && endPt ? Math.min(1, Math.max(0, -totalDy / 245)) : speedNorm;
  // 综合瞬时甩速与滑动行程，使轻抖近排、猛甩后排都跟手顺滑
  const power = Math.max(0.14, Math.min(1.0, speedNorm * 0.68 + dragPower * 0.42));
  const aimZ = STAGE_BOUNDS.minZ + power * (STAGE_BOUNDS.maxZ - STAGE_BOUNDS.minZ);

  const lateralFromVel = (vxPx / Math.max(380, upSpeed)) * (145 + power * 75);
  const lateralFromPos = startPt && endPt ? (endPt.x - startPt.x) * 0.65 : 0;
  const aimX = Math.max(
    STAGE_BOUNDS.minX,
    Math.min(STAGE_BOUNDS.maxX, lateralFromVel * 0.65 + lateralFromPos * 0.55)
  );

  return {
    valid: true,
    power,
    aimX,
    aimZ,
    flickSpeed: upSpeed,
    mode: 'flick'
  };
}

/**
 * 轻质套圈空气阻力水平推进曲线：
 * 出手初段迅捷，中后段受空气阻力显著减速，末端接近垂直正上方落入瓶口（而非斜切瓶肚！）
 */
function easeAirDragProgress(u) {
  const clamped = Math.max(0, Math.min(1, u));
  return 1 - Math.pow(1 - clamped, 2.25);
}

/**
 * 根据目标世界坐标 (aimX, aimZ) 构造 3D 套圈飞行动力学与姿态状态
 */
function createRingFlight({
  aimX,
  aimZ,
  aimY = null,
  startX = 0,
  startY = 26,
  startZ = 0,
  wind = 0,
  difficulty = 'normal',
  isPerfect = false,
  giantRing = false,
  magnetRing = false,
  laserSight = false,
  feverActive = false,
  skinId = 'classic_gold',
  targets = []
}) {
  const diffCfg = getDifficultyConfig(difficulty);
  const clampedZ = Math.max(STAGE_BOUNDS.minZ, Math.min(STAGE_BOUNDS.maxZ, aimZ));
  const clampedX = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, aimX));
  const aimHeights = getAimHeights(clampedX, clampedZ, targets);
  const landingY = aimY !== null ? aimY : aimHeights.groundY;
  const duration = 0.62 + clampedZ * 0.36;

  // 自然高抛初速度：配合末端风阻减速，对准瓶心时从瓶顶正上方垂落，投短时真实落在瓶前或撞击瓶壁
  const vy = (landingY - startY + 0.5 * GRAVITY * duration * duration) / duration;
  const vz = (clampedZ - startZ) / duration;
  const vx = (clampedX - startX) / duration;

  const ignoreWind = Boolean(laserSight || feverActive);
  const windScale = ignoreWind ? 0 : (isPerfect ? 0.65 : 1.0) * diffCfg.windMultiplier;
  const ax = wind * WIND_ACCEL_FACTOR * windScale;

  const initialRoll = Math.max(-0.28, Math.min(0.28, (clampedX - startX) * 0.0014));
  const innerRadius = BASE_RING_INNER_RADIUS * (giantRing ? GIANT_RING_SCALE : 1) * diffCfg.ringRadiusMultiplier;

  return {
    startX,
    startY,
    startZ,
    targetAimX: clampedX,
    targetAimZ: clampedZ,
    landingY,
    magnetOffsetX: 0,
    magnetOffsetZ: 0,
    x: startX,
    y: startY,
    z: startZ,
    vx,
    vy,
    vyCurrent: vy,
    vz,
    ax,
    elapsed: 0,
    duration,
    difficulty: diffCfg.id,
    innerRadius,
    tubeWidth: RING_TUBE_WIDTH,
    outerRadius: innerRadius + RING_TUBE_WIDTH,
    catchMarginBonus: diffCfg.catchMarginBonus,
    rimBounceRestitution: diffCfg.rimBounceRestitution,
    isPerfect: Boolean(isPerfect),
    giantRing: Boolean(giantRing),
    magnetRing: Boolean(magnetRing),
    laserSight: Boolean(laserSight),
    feverActive: Boolean(feverActive),
    skinId,
    pitch: -0.34,
    roll: initialRoll,
    pitchVel: 0,
    rollVel: 0,
    spinPhase: 0,
    spinSpeed: isPerfect ? 15.5 : 11.5,
    bounceCount: 0,
    restTimer: 0,
    alpha: 1,
    // 严格记录「真正从瓶顶正上方净空穿入」的目标，未穿顶绝不允许判中或半环穿模渲染
    enteredTarget: null,
    enteredTargets: [],
    enteredEntries: [],
    nudgedUids: [],
    caughtTarget: null,
    pendingOutcome: null,
    slideStartY: 0,
    slideTargetY: 0,
    hangDir: 1,
    state: 'flying', // 'flying' | 'neck_hang' | 'sliding_down' | 'resting_caught' | 'bouncing' | 'resting_miss' | 'done'
    wobbleTime: 0,
    wobbleAmp: 0,
    trail: []
  };
}

/**
 * 预测抛物线轨迹点，用于渲染动态瞄准光点与阶梯台面落点光环
 */
function simulateTrajectory(flightParams, steps = 18) {
  const ring = createRingFlight(flightParams);
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = ring.duration * u;
    const prog = easeAirDragProgress(u);
    const x = ring.startX + (ring.targetAimX - ring.startX) * prog + 0.5 * ring.ax * t * t;
    const z = ring.startZ + (ring.targetAimZ - ring.startZ) * prog;
    const surfaceFloor = getBoothSurfaceHeight(z);
    const y = Math.max(surfaceFloor, ring.startY + ring.vy * t - 0.5 * GRAVITY * t * t);
    points.push({ x, y, z, ratio: u, screen: projectWorldToScreen(x, y, z) });
  }
  const last = points[points.length - 1];
  return {
    points,
    landingWorld: { x: last.x, y: ring.landingY, z: last.z },
    landingScreen: projectWorldToScreen(last.x, ring.landingY, last.z)
  };
}

/**
 * 磁力引力圈在飞行后半段自动向附近高价值非炸弹奖品牵引
 */
function applyMagnetPull(ring, targets, dt) {
  if (!ring.magnetRing || ring.state !== 'flying') return;
  const progress = ring.elapsed / ring.duration;
  if (progress < 0.42) return;

  const predX = ring.targetAimX + ring.magnetOffsetX + 0.5 * ring.ax * ring.duration * ring.duration;
  const predZ = ring.targetAimZ + ring.magnetOffsetZ;

  let bestTarget = null;
  let bestWeight = -Infinity;

  for (const t of targets) {
    if (t.captured || t.pendingCatch || t.isHazard) continue;
    if (t.isGhost && !t.ghostSolid) continue;
    const dist = Math.hypot(predX - t.x, (predZ - t.z) * STAGE_BOUNDS.zWorldSpan);
    if (dist <= 95) {
      const weight = (t.baseScore * (t.pedestalMultiplier || 1)) - dist * 1.4;
      if (weight > bestWeight) {
        bestWeight = weight;
        bestTarget = t;
      }
    }
  }

  if (bestTarget) {
    const pullStrength = 4.8 * dt;
    ring.magnetOffsetX += (bestTarget.x - predX) * pullStrength;
    ring.magnetOffsetZ += (bestTarget.z - predZ) * pullStrength;
    ring.landingY = getTargetBaseY(bestTarget);
  }
}

/**
 * 将已合法从瓶顶套入的套圈圆心约束在奖品当前高度的轮廓外壁之内（防止套圈内壁切进宽瓶肚）
 */
function constrainRingAroundTarget(ring, target, yVal) {
  if (!target) return;
  const baseY = getTargetBaseY(target);
  const localH = Math.max(0, yVal - baseY);
  const profileR = getPrizeProfileRadius(target, localH);
  const maxOffset = Math.max(0.8, ring.innerRadius - profileR - 1.0);
  const dx = ring.x - target.x;
  const dzWorld = (ring.z - target.z) * STAGE_BOUNDS.zWorldSpan;
  const dist = Math.hypot(dx, dzWorld);
  if (dist > maxOffset && dist > 0.001) {
    const ratio = maxOffset / dist;
    ring.x = target.x + dx * ratio;
    ring.z = target.z + (dzWorld * ratio) / STAGE_BOUNDS.zWorldSpan;
  }
}

/**
 * 当宽口套圈（尤其是大藤圈）围绕主目标下落或擦过相邻奖品时，
 * 仅让被外缘碰到的相邻奖品发生真实物理受击微晃，绝不将其误判为套中消失！
 */
function nudgeGrazedTargetOnce(ring, otherTarget, refX = null) {
  if (!ring || !otherTarget || otherTarget.captured || otherTarget.pendingCatch) return;
  if (otherTarget.isGhost && !otherTarget.ghostSolid) return;
  if (!Array.isArray(ring.nudgedUids)) ring.nudgedUids = [];
  const uid = otherTarget.uid || otherTarget.prizeId;
  if (ring.nudgedUids.includes(uid)) return;
  ring.nudgedUids.push(uid);
  const rx = refX !== null ? refX : ring.x;
  otherTarget.hitTiltVel = (rx >= otherTarget.x ? -1 : 1) * 3.8;
}

function nudgeNearbyTargetsOnDescent(ring, targets) {
  if (!ring || !ring.enteredTarget && !ring.caughtTarget) return;
  if (!Array.isArray(targets) || targets.length === 0) return;
  const host = ring.caughtTarget || ring.enteredTarget;
  const R_out = ring.outerRadius || (ring.innerRadius + (ring.tubeWidth || RING_TUBE_WIDTH));

  for (const other of targets) {
    if (!other || other === host || other.captured || other.pendingCatch) continue;
    if (other.isGhost && !other.ghostSolid) continue;
    const baseY = getTargetBaseY(other);
    const topY = baseY + (other.height || 55);
    if (ring.y > topY + 2 || ring.y < baseY - 6) continue;
    const localH = Math.max(0, Math.min(other.height || 55, ring.y - baseY));
    const profileR = Math.max(other.neckRadius || 12, getPrizeProfileRadius(other, localH));
    const dist = Math.hypot(ring.x - other.x, (ring.z - other.z) * STAGE_BOUNDS.zWorldSpan);
    if (dist <= R_out + profileR) {
      nudgeGrazedTargetOnce(ring, other, ring.x);
    }
  }
}

/**
 * 严格「一圈一物」物理铁律：一枚刚性套圈落底只能套住最靠近圆心的唯一 1 件奖品！
 * 其余仅被宽圈边缘擦碰到的相邻奖品只触发受击微晃，绝不连带消失。
 */
function filterValidMultiCatchHits(ring, sortedHits) {
  if (!Array.isArray(sortedHits) || sortedHits.length === 0) {
    return [];
  }
  const primary = sortedHits[0];
  for (let i = 1; i < sortedHits.length; i++) {
    const grazed = sortedHits[i].target;
    if (grazed) {
      if (grazed.ghostLocked && !grazed.pendingCatch) {
        grazed.ghostLocked = false;
      }
      nudgeGrazedTargetOnce(ring, grazed, ring ? ring.x : primary.target.x);
    }
  }
  return [primary];
}

/**
 * 将已合法穿顶的候选目标整理为最终单目标命中判定结果
 */
function buildEnteredCollisionOutcome(ring, enteredEntries) {
  const hazards = enteredEntries.filter((c) => c.target.isHazard);
  const nonHazards = enteredEntries.filter((c) => !c.target.isHazard);

  if (nonHazards.length > 0) {
    nonHazards.sort((a, b) => a.dist - b.dist);
    const singleHit = filterValidMultiCatchHits(ring, nonHazards);
    return {
      outcome: singleHit[0].quality === 'swish' ? 'swish' : 'edge_catch',
      hits: singleHit,
      multiCatch: false,
      bouncedTarget: null
    };
  }

  return {
    outcome: 'hazard',
    hits: [hazards[0]],
    multiCatch: false,
    bouncedTarget: null
  };
}

/**
 * 单步推进套圈 3D 飞行（含每帧 6 子步连续扫掠防穿模碰撞检测）、挂脖摇晃、顺滑落底及台面多次弹跳
 */
function stepRingFlight(ring, dt, targets = []) {
  if (ring.state === 'flying') {
    if (!Array.isArray(ring.enteredTargets)) ring.enteredTargets = [];
    if (!Array.isArray(ring.enteredEntries)) ring.enteredEntries = [];

    const frameStartX = ring.x;
    const frameStartZ = ring.z;
    const prevElapsed = ring.elapsed;

    applyMagnetPull(ring, targets, dt);

    const SUBSTEPS = 6;
    const subDt = dt / SUBSTEPS;
    const R_in = ring.innerRadius;
    const R_out = ring.outerRadius || (R_in + (ring.tubeWidth || RING_TUBE_WIDTH));
    const marginBonus = ring.catchMarginBonus || 0;

    let pX = ring.x;
    let pY = ring.y;
    let pZ = ring.z;

    for (let step = 1; step <= SUBSTEPS; step++) {
      const t = prevElapsed + subDt * step;
      ring.elapsed = t;
      const u = Math.min(1.35, t / ring.duration);
      const prog = u <= 1 ? easeAirDragProgress(u) : 1 + (u - 1) * 0.16;

      let curX;
      let curZ;
      if (ring.enteredTarget) {
        // 一旦套圈已从首个目标顶口合法穿入，脱离跨排自由抛物线，沿该目标颈部自然垂落（彻底防止大藤圈继续向前跨排误套第二件！）
        curX = pX + (ring.entryVx || 0) * subDt;
        curZ = pZ + (ring.entryVz || 0) * subDt;
      } else {
        curX = ring.startX + (ring.targetAimX - ring.startX) * prog + ring.magnetOffsetX * Math.min(1, u) + 0.5 * ring.ax * t * t;
        curZ = ring.startZ + (ring.targetAimZ - ring.startZ) * prog + ring.magnetOffsetZ * Math.min(1, u);
      }
      let curY = ring.startY + ring.vy * t - 0.5 * GRAVITY * t * t;
      const vySub = ring.vy - GRAVITY * t;
      ring.vyCurrent = vySub;

      if (targets.length > 0) {
        for (const tgt of targets) {
          if (tgt.captured || tgt.pendingCatch) continue;
          if (tgt.isGhost && !tgt.ghostSolid) continue;

          const baseY = getTargetBaseY(tgt);
          const realH = tgt.height || 55;
          const topY = baseY + realH;
          const neckR = tgt.neckRadius || 14;
          const bodyR = tgt.bodyRadius || 21;
          const alreadyEntered = ring.enteredTargets.includes(tgt);

          // 1. 严格顶面穿越判定：仅当套圈下降段从 topY 正上方穿过瓶顶平面时，才可能进入套入通道！
          if (!alreadyEntered && vySub < 0 && pY >= topY && curY < topY) {
            const frac = (pY - topY) / Math.max(0.0001, pY - curY);
            const ix = pX + (curX - pX) * frac;
            const iz = pZ + (curZ - pZ) * frac;
            const topDist = Math.hypot(ix - tgt.x, (iz - tgt.z) * STAGE_BOUNDS.zWorldSpan);
            const topR = getPrizeProfileRadius(tgt, realH);

            // 1a. 防尘保护罩拦截弹开
            if (tgt.shieldHp > 0 && topDist <= R_out + topR) {
              if (ring.enteredEntries.length > 0) continue;
              ring.x = ix;
              ring.y = topY + 1.2;
              ring.z = iz;
              return {
                landed: true,
                collision3D: {
                  outcome: 'swish',
                  hits: [{ target: tgt, quality: 'swish', dist: topDist }],
                  multiCatch: false,
                  bouncedTarget: null,
                  shieldImpact: true
                }
              };
            }

            const swishMaxDist = Math.max(5.0, (R_in - neckR) * 0.48 + marginBonus * 0.25);
            const edgeMaxDist = Math.max(swishMaxDist + 2.5, R_in - topR + 1.2 + marginBonus * 0.35);

            // 1b. 瓶口净空穿入（严格限制单圈仅套入最正中的唯一 1 个目标；被大圈外沿擦碰到的邻近奖品仅触发摇晃！）
            if (topDist <= edgeMaxDist && R_in >= bodyR * 0.90) {
              if (ring.enteredTarget) {
                nudgeGrazedTargetOnce(ring, tgt, ix);
                continue;
              }
              // 若旁边存在一个更靠近套圈圆心的未套取目标（比如稍矮一截的正中目标），不让高个邻物抢套，仅对其施加擦碰微晃
              let hasCloserTarget = false;
              for (const other of targets) {
                if (!other || other === tgt || other.captured || other.pendingCatch || other.isHazard) continue;
                if (other.isGhost && !other.ghostSolid) continue;
                const otherBaseY = getTargetBaseY(other);
                if (curY < otherBaseY - 4) continue;
                const otherDist = Math.hypot(ix - other.x, (iz - other.z) * STAGE_BOUNDS.zWorldSpan);
                if (otherDist + 6 < topDist) {
                  hasCloserTarget = true;
                  break;
                }
              }
              if (hasCloserTarget) {
                nudgeGrazedTargetOnce(ring, tgt, ix);
                continue;
              }

              ring.entryVx = ((curX - pX) / Math.max(0.0001, subDt)) * 0.18;
              ring.entryVz = ((curZ - pZ) / Math.max(0.0001, subDt)) * 0.18;
              const quality = topDist <= swishMaxDist ? 'swish' : 'edge_catch';
              if (tgt.isGhost) {
                tgt.ghostLocked = true;
                tgt.ghostSolid = true;
              }
              ring.enteredTargets = [tgt];
              ring.enteredTarget = tgt;
              ring.enteredEntries = [{ target: tgt, quality, dist: topDist }];
              continue;
            }

            // 1c. 实体管壁砸在瓶盖顶口上：若尚未套入主目标则磕开反弹；若已套入主目标则仅让邻物受击微晃
            if (topDist <= R_out + topR) {
              if (ring.enteredTarget) {
                nudgeGrazedTargetOnce(ring, tgt, ix);
                continue;
              }
              ring.x = ix;
              ring.y = topY + 1.2;
              ring.z = iz;
              return {
                landed: true,
                collision3D: {
                  outcome: 'rim_bounce',
                  hits: [],
                  multiCatch: false,
                  bouncedTarget: {
                    target: tgt,
                    dx: ix - tgt.x,
                    dzWorld: (iz - tgt.z) * STAGE_BOUNDS.zWorldSpan,
                    dist: topDist,
                    hitCrown: true
                  }
                }
              };
            }
          }

          // 2. 瓶身/瓶肩/木箱侧壁刚体阻挡（上升段与下降段全程生效！未从瓶顶穿入绝不允许进入外壁之内！）
          if (!ring.enteredTargets.includes(tgt) && curY < topY && ring.enteredEntries.length === 0) {
            const localH = curY - baseY;
            const profileR = getPrizeProfileRadius(tgt, localH);
            if (profileR > 0) {
              const blockDist = R_out + profileR;
              const dx = curX - tgt.x;
              const dzWorld = (curZ - tgt.z) * STAGE_BOUNDS.zWorldSpan;
              const currDist = Math.hypot(dx, dzWorld);

              if (currDist <= blockDist) {
                const safeDist = blockDist + 1.5;
                let ux = 0;
                let uz = -1;
                if (currDist > 0.001) {
                  ux = dx / currDist;
                  uz = dzWorld / currDist;
                }
                ring.x = tgt.x + ux * safeDist;
                ring.z = tgt.z + (uz * safeDist) / STAGE_BOUNDS.zWorldSpan;
                ring.y = curY;
                ring.vx = (ring.x - frameStartX) / Math.max(0.001, subDt * step);
                ring.vz = (ring.z - frameStartZ) / Math.max(0.001, subDt * step);

                return {
                  landed: true,
                  collision3D: {
                    outcome: 'rim_bounce',
                    hits: [],
                    multiCatch: false,
                    bouncedTarget: {
                      target: tgt,
                      dx: ux * safeDist,
                      dzWorld: uz * safeDist,
                      dist: safeDist,
                      blockDist,
                      hitSide: true
                    }
                  }
                };
              }
            }
          }
        }
      }

      // 3. 对已合法从瓶顶穿入的套圈，施加瓶颈/瓶肚内壁防穿模引导，擦碰邻物仅摇晃，到达脖颈高度时进入挂脖/滑落阶段
      if (ring.enteredEntries.length > 0) {
        ring.x = curX;
        ring.y = curY;
        ring.z = curZ;
        constrainRingAroundTarget(ring, ring.enteredTarget, curY);
        curX = ring.x;
        curZ = ring.z;
        nudgeNearbyTargetsOnDescent(ring, targets);
        const primary = ring.enteredTarget;
        const primaryBaseY = getTargetBaseY(primary);
        const primaryH = primary.height || 55;
        const neckTriggerY = primaryBaseY + Math.min(26, primaryH * 0.46);
        if (vySub < 0 && curY <= neckTriggerY) {
          ring.y = neckTriggerY;
          return {
            landed: true,
            collision3D: buildEnteredCollisionOutcome(ring, ring.enteredEntries)
          };
        }
      }

      // 4. 触碰阶梯台面：若未曾从任何奖品顶部穿入，彻底关闭底面盲判漏洞，直接判为落空弹跳(miss)！
      const floorY = getBoothSurfaceHeight(curZ);
      if (curY <= floorY && vySub <= 0) {
        ring.x = curX;
        ring.y = floorY;
        ring.z = curZ;
        if (ring.enteredEntries.length > 0) {
          return {
            landed: true,
            collision3D: buildEnteredCollisionOutcome(ring, ring.enteredEntries)
          };
        }
        return {
          landed: true,
          collision3D: {
            outcome: 'miss',
            hits: [],
            multiCatch: false,
            bouncedTarget: null
          }
        };
      }

      pX = curX;
      pY = curY;
      pZ = curZ;
    }

    ring.x = pX;
    ring.y = pY;
    ring.z = pZ;
    ring.vx = (ring.x - frameStartX) / Math.max(0.001, dt);
    ring.vz = (ring.z - frameStartZ) / Math.max(0.001, dt);

    ring.spinPhase += ring.spinSpeed * dt;
    ring.pitch = Math.max(-0.36, Math.min(0.24, -ring.vyCurrent * 0.00048));
    ring.roll = Math.max(-0.30, Math.min(0.30, ring.vx * 0.00075));

    const proj = projectWorldToScreen(ring.x, Math.max(getBoothSurfaceHeight(ring.z), ring.y), ring.z);
    ring.trail.push({ x: proj.x, y: proj.y, scale: proj.scale, life: 1.0 });
    if (ring.trail.length > 14) ring.trail.shift();

    return { landed: false };
  }

  // 挂脖悬念摇晃阶段 -> 随后重力滑落套底（全程施加内壁防穿模约束）
  if (ring.state === 'neck_hang') {
    ring.wobbleTime += dt;
    ring.spinPhase += 3.2 * dt;
    if (ring.caughtTarget) {
      const baseY = getTargetBaseY(ring.caughtTarget);
      const neckH = Math.min(24, (ring.caughtTarget.height || 44) * 0.56);
      ring.y = baseY + neckH - ring.wobbleTime * 8;
      ring.x = ring.caughtTarget.x + ring.hangDir * 4.2 * Math.cos(ring.wobbleTime * 22) * Math.max(0.3, 1 - ring.wobbleTime);
      ring.z = ring.caughtTarget.z;
      constrainRingAroundTarget(ring, ring.caughtTarget, ring.y);
      nudgeNearbyTargetsOnDescent(ring, targets);
      ring.roll = ring.hangDir * (0.36 * Math.cos(ring.wobbleTime * 24) * (1 - ring.wobbleTime * 1.4) + 0.14);
      ring.pitch = 0.13 * Math.sin(ring.wobbleTime * 20);
    }
    if (ring.wobbleTime >= 0.34) {
      ring.state = 'sliding_down';
      ring.wobbleTime = 0;
      ring.slideStartY = ring.y;
      ring.slideTargetY = ring.caughtTarget ? getTargetBaseY(ring.caughtTarget) + 1.5 : getBoothSurfaceHeight(ring.z);
    }
    return { landed: false };
  }

  // 沿奖品机身顺滑套落到底座（全程约束内孔包裹在瓶肚外壁之外）
  if (ring.state === 'sliding_down') {
    ring.wobbleTime += dt;
    ring.spinPhase += 5.5 * dt;
    const slideDuration = 0.20;
    const p = Math.min(1, ring.wobbleTime / slideDuration);
    const eased = p * p;
    if (ring.caughtTarget) {
      ring.x += (ring.caughtTarget.x - ring.x) * Math.min(1, dt * 18);
      ring.z += (ring.caughtTarget.z - ring.z) * Math.min(1, dt * 18);
      ring.slideTargetY = getTargetBaseY(ring.caughtTarget) + 1.5;
    }
    ring.y = ring.slideStartY + (ring.slideTargetY - ring.slideStartY) * eased;
    if (ring.caughtTarget) {
      constrainRingAroundTarget(ring, ring.caughtTarget, ring.y);
      nudgeNearbyTargetsOnDescent(ring, targets);
    }
    ring.roll *= (1 - Math.min(1, dt * 10));
    ring.pitch *= (1 - Math.min(1, dt * 10));

    if (p >= 1) {
      ring.y = ring.slideTargetY;
      ring.state = 'resting_caught';
      ring.wobbleTime = 0;
      ring.wobbleAmp = 0.32;
      return { landed: false, settledOnBase: true };
    }
    return { landed: false };
  }

  // 套稳在奖品底座微颤展示后，触发入袋得分结算
  if (ring.state === 'resting_caught') {
    ring.wobbleTime += dt;
    ring.wobbleAmp = Math.max(0, ring.wobbleAmp - dt * 1.4);
    if (ring.caughtTarget) {
      ring.x = ring.caughtTarget.x;
      ring.z = ring.caughtTarget.z;
      ring.y = getTargetBaseY(ring.caughtTarget) + 1.2 + Math.abs(Math.sin(ring.wobbleTime * 34)) * 2.4 * ring.wobbleAmp;
      constrainRingAroundTarget(ring, ring.caughtTarget, ring.y);
    }
    ring.roll = Math.sin(ring.wobbleTime * 30) * 0.12 * ring.wobbleAmp;
    ring.pitch = Math.cos(ring.wobbleTime * 26) * 0.08 * ring.wobbleAmp;

    if (ring.wobbleTime >= 0.28) {
      ring.state = 'done';
      return { landed: false, readyToFinalizeCatch: true };
    }
    return { landed: false };
  }

  // 台面/侧护栏三维多次衰减弹跳 + 红绒摊布摩擦减速
  if (ring.state === 'bouncing') {
    const prevZ = ring.z;
    ring.wobbleTime += dt;
    ring.vyCurrent -= GRAVITY * dt;
    ring.x += ring.vx * dt;
    ring.z += ring.vz * dt;
    ring.y += ring.vyCurrent * dt;

    ring.pitch += ring.pitchVel * dt;
    ring.roll += ring.rollVel * dt;
    ring.spinPhase += ring.spinSpeed * 0.5 * dt;

    // 左右木质侧帮护栏反弹
    if (ring.x < -178) {
      ring.x = -178;
      ring.vx = Math.abs(ring.vx) * 0.48;
      ring.rollVel = -ring.rollVel * 0.6;
    } else if (ring.x > 178) {
      ring.x = 178;
      ring.vx = -Math.abs(ring.vx) * 0.48;
      ring.rollVel = -ring.rollVel * 0.6;
    }

    // 后木挡板与前缘边界反弹
    if (ring.z > 0.95) {
      ring.z = 0.95;
      ring.vz = -Math.abs(ring.vz) * 0.45;
    } else if (ring.z < 0.06) {
      ring.z = 0.06;
      ring.vz = Math.abs(ring.vz) * 0.3;
    }

    // 阶梯立面台阶阻挡反弹
    if (prevZ < 0.41 && ring.z >= 0.41 && ring.y < 16) {
      ring.z = 0.405;
      ring.vz = -Math.abs(ring.vz) * 0.42;
    } else if (prevZ < 0.67 && ring.z >= 0.67 && ring.y < 34) {
      ring.z = 0.665;
      ring.vz = -Math.abs(ring.vz) * 0.42;
    }

    // 弹跳过程中碰到其他奖品瓶身/木箱外壁同样刚体推开，杜绝二次弹跳穿模
    const R_out = ring.outerRadius || (ring.innerRadius + RING_TUBE_WIDTH);
    for (const tgt of targets) {
      if (tgt.captured || tgt.pendingCatch) continue;
      const baseY = getTargetBaseY(tgt);
      const topY = baseY + (tgt.height || 44);
      if (ring.y < topY) {
        const profileR = getPrizeProfileRadius(tgt, ring.y - baseY);
        if (profileR > 0) {
          const blockDist = R_out + profileR;
          const dx = ring.x - tgt.x;
          const dzW = (ring.z - tgt.z) * STAGE_BOUNDS.zWorldSpan;
          const dist = Math.hypot(dx, dzW);
          if (dist < blockDist && dist > 0.001) {
            const ux = dx / dist;
            const uz = dzW / dist;
            ring.x = tgt.x + ux * (blockDist + 1.2);
            ring.z = tgt.z + (uz * (blockDist + 1.2)) / STAGE_BOUNDS.zWorldSpan;
            ring.vx = ux * Math.max(40, Math.abs(ring.vx) * 0.55);
            ring.vz = (uz * 45) / STAGE_BOUNDS.zWorldSpan;
          }
        }
      }
    }

    const floorY = getBoothSurfaceHeight(ring.z);
    if (ring.y <= floorY) {
      ring.y = floorY;
      const impactSpeed = Math.abs(ring.vyCurrent);
      const restitution = ring.rimBounceRestitution || 0.42;
      const maxBounces = restitution > 0.5 ? 4 : 3;
      if (impactSpeed > 48 && ring.bounceCount < maxBounces) {
        ring.bounceCount += 1;
        ring.vyCurrent = impactSpeed * restitution;
        // 地摊毛毡摩擦系数衰减水平滑速
        ring.vx *= 0.62;
        ring.vz *= 0.58;
        ring.pitchVel *= 0.52;
        ring.rollVel *= 0.55;
        ring.pitch *= 0.55;
        return {
          landed: false,
          tableBounce: true,
          bounceIntensity: Math.min(1, impactSpeed / 240)
        };
      }

      // 弹跳能量耗尽，进入台面摩擦滑停平躺状态
      ring.vyCurrent = 0;
      ring.state = 'resting_miss';
      ring.restTimer = 0;
      ring.wobbleAmp = 0.24;
      return { landed: false, tableSettle: true };
    }

    return { landed: false };
  }

  // 落空套圈平躺于红毯台面，微颤滑停保留约 0.95s 后渐隐回收
  if (ring.state === 'resting_miss') {
    ring.restTimer += dt;
    ring.x = Math.max(-176, Math.min(176, ring.x + ring.vx * dt));
    ring.z = Math.max(0.08, Math.min(0.95, ring.z + ring.vz * dt));
    const friction = Math.pow(0.04, dt);
    ring.vx *= friction;
    ring.vz *= friction;
    ring.y = getBoothSurfaceHeight(ring.z);

    ring.wobbleAmp = Math.max(0, ring.wobbleAmp - dt * 0.95);
    ring.pitch = Math.sin(ring.restTimer * 32) * 0.14 * ring.wobbleAmp;
    ring.roll = Math.cos(ring.restTimer * 28) * 0.16 * ring.wobbleAmp;

    if (ring.restTimer > 0.70) {
      ring.alpha = Math.max(0, 1 - (ring.restTimer - 0.70) / 0.28);
    }
    if (ring.restTimer >= 0.98) {
      ring.state = 'done';
    }
    return { landed: false };
  }

  // 兼容旧状态保护
  if (ring.state === 'settling') {
    ring.wobbleTime += dt;
    if (ring.wobbleTime >= 0.36) ring.state = 'done';
  }

  return { landed: false };
}

/**
 * 判定套圈与展台目标的平面几何碰撞关系
 * 支持：空心绝杀 (swish)、挂脖晃动捕获 (edge_catch)、磕筐物理弹开 (rim_bounce)、一箭双雕 (multiCatch)
 */
function evaluateRingLanding(ring, targets) {
  const caught = [];
  let closestRimBounce = null;
  let minBounceDist = Infinity;

  for (const target of targets) {
    if (target.captured || target.pendingCatch) continue;
    if (target.isGhost && !target.ghostSolid) continue;

    const dx = ring.x - target.x;
    const dzWorld = (ring.z - target.z) * STAGE_BOUNDS.zWorldSpan;
    const dist = Math.hypot(dx, dzWorld);

    const neckR = target.neckRadius || 11.5;
    const bodyR = target.bodyRadius || 17.5;
    const R_out = ring.outerRadius || (ring.innerRadius + RING_TUBE_WIDTH);
    const marginBonus = ring.catchMarginBonus || 0;
    const swishMargin = Math.max(5.0, (ring.innerRadius - neckR) * 0.48 + marginBonus * 0.25);
    const catchMargin = Math.max(swishMargin + 2.5, ring.innerRadius - neckR + marginBonus * 0.4);
    const bounceMargin = R_out + bodyR * 0.65;

    if (dist <= swishMargin) {
      caught.push({ target, quality: 'swish', dist });
    } else if (dist <= catchMargin) {
      caught.push({ target, quality: 'edge_catch', dist });
    } else if (dist <= bounceMargin && dist < minBounceDist) {
      minBounceDist = dist;
      closestRimBounce = { target, dx, dzWorld, dist };
    }
  }

  if (caught.length > 0) {
    const hazards = caught.filter((c) => c.target.isHazard);
    const nonHazards = caught.filter((c) => !c.target.isHazard);

    if (nonHazards.length > 0) {
      nonHazards.sort((a, b) => a.dist - b.dist);
      const singleHit = filterValidMultiCatchHits(ring, nonHazards);
      return {
        outcome: singleHit[0].quality === 'swish' ? 'swish' : 'edge_catch',
        hits: singleHit,
        multiCatch: false,
        bouncedTarget: null
      };
    }

    return {
      outcome: 'hazard',
      hits: [hazards[0]],
      multiCatch: false,
      bouncedTarget: null
    };
  }

  if (closestRimBounce) {
    return {
      outcome: 'rim_bounce',
      hits: [],
      multiCatch: false,
      bouncedTarget: closestRimBounce
    };
  }

  return {
    outcome: 'miss',
    hits: [],
    multiCatch: false,
    bouncedTarget: null
  };
}
function getComboMultiplier(combo) {
  if (combo <= 1) return 1.0;
  return Math.min(2.5, Number((1 + (combo - 1) * 0.25).toFixed(2)));
}

/**
 * 计算单件奖品命中得分（支持三档难度积分倍率：简单 1.0x / 一般 1.35x / 困难 1.85x）
 */
function calculateCatchScore({
  baseScore,
  pedestalMultiplier = 1,
  isSwish = false,
  isPerfect = false,
  combo = 1,
  feverActive = false,
  multiCatch = false,
  difficulty = null,
  difficultyMultiplier = 1.0
}) {
  if (baseScore < 0) return baseScore;
  const swishMult = isSwish ? 1.5 : 1.0;
  const perfectMult = isPerfect ? 1.25 : 1.0;
  const comboMult = getComboMultiplier(combo);
  const feverMult = feverActive ? 2.0 : 1.0;
  const multiMult = multiCatch ? 1.25 : 1.0;
  const diffMult = difficulty ? getDifficultyConfig(difficulty).scoreMultiplier : difficultyMultiplier;

  return Math.round(
    baseScore * pedestalMultiplier * swishMult * perfectMult * comboMult * feverMult * multiMult * diffMult
  );
}

// ---- [data/levels.js] ----
const REMAINING_RING_BONUS = 60;
const CAMPAIGN_LEVELS = [
  {
    id: 1,
    name: '古街初试手',
    subtitle: '青石板头排地摊 · 熟悉甩腕力度与套瓶手感',
    mechanicTag: '景区入门',
    rings: 10,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [420, 760, 1120],
    coinReward: 55,
    targets: [
      { prizeId: 'rubber_duck', x: -108, z: 0.28 },
      { prizeId: 'neon_cola', x: 0, z: 0.28 },
      { prizeId: 'rubber_duck', x: 108, z: 0.28 },
      { prizeId: 'lucky_cat', x: -72, z: 0.54 },
      { prizeId: 'lucky_cat', x: 72, z: 0.54 },
      { prizeId: 'astronaut', x: 0, z: 0.78 }
    ]
  },
  {
    id: 2,
    name: '木箱高低摊',
    subtitle: '周转箱垫高错落摆位 · 考验高抛过顶眼力',
    mechanicTag: '木箱垫高',
    rings: 10,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [560, 960, 1380],
    coinReward: 65,
    targets: [
      { prizeId: 'neon_cola', x: -116, z: 0.28, pedestalHeight: 16 },
      { prizeId: 'rubber_duck', x: 0, z: 0.26, pedestalHeight: 0 },
      { prizeId: 'neon_cola', x: 116, z: 0.28, pedestalHeight: 16 },
      { prizeId: 'crystal_orb', x: -80, z: 0.54, pedestalHeight: 24 },
      { prizeId: 'lucky_cat', x: 80, z: 0.54, pedestalHeight: 12 },
      { prizeId: 'astronaut', x: -56, z: 0.78, pedestalHeight: 28 },
      { prizeId: 'crystal_orb', x: 56, z: 0.78, pedestalHeight: 28 }
    ]
  },
  {
    id: 3,
    name: '红绸双倍台',
    subtitle: '瞄准披红绸 2X 彩头木座，一圈顶两圈高分',
    mechanicTag: '红绸双倍',
    rings: 10,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [780, 1320, 1880],
    coinReward: 75,
    targets: [
      { prizeId: 'rubber_duck', x: -112, z: 0.28 },
      { prizeId: 'lucky_cat', x: 0, z: 0.28, pedestalMultiplier: 2, pedestalHeight: 12 },
      { prizeId: 'rubber_duck', x: 112, z: 0.28 },
      { prizeId: 'astronaut', x: -92, z: 0.54, pedestalHeight: 18 },
      { prizeId: 'energy_star', x: 0, z: 0.52 },
      { prizeId: 'crystal_orb', x: 92, z: 0.54, pedestalHeight: 18 },
      { prizeId: 'retro_handheld', x: 0, z: 0.80, pedestalMultiplier: 2, pedestalHeight: 24 }
    ]
  },
  {
    id: 4,
    name: '流水走马摊',
    subtitle: '电动滑轨走马展架 + 喜庆锦鲤红福袋登场',
    mechanicTag: '移动滑轨',
    rings: 11,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [920, 1480, 2080],
    coinReward: 85,
    targets: [
      { prizeId: 'neon_cola', x: -92, z: 0.28, moveAmp: 40, moveSpeed: 1.5, movePhase: 0 },
      { prizeId: 'neon_cola', x: 92, z: 0.28, moveAmp: 40, moveSpeed: 1.5, movePhase: Math.PI },
      { prizeId: 'mystery_box', x: -72, z: 0.54, moveAmp: 50, moveSpeed: 1.9, movePhase: 0.6 },
      { prizeId: 'lucky_cat', x: 72, z: 0.54, moveAmp: 50, moveSpeed: 1.9, movePhase: 3.7 },
      { prizeId: 'retro_handheld', x: -62, z: 0.80, pedestalHeight: 20, moveAmp: 34, moveSpeed: 1.4, movePhase: 1.2 },
      { prizeId: 'cyber_lantern', x: 62, z: 0.80, pedestalMultiplier: 2, pedestalHeight: 20, moveAmp: 34, moveSpeed: 1.4, movePhase: 4.3 }
    ]
  },
  {
    id: 5,
    name: '巷口晚风起',
    subtitle: '穿堂晚风吹拂灯笼穗，看准风势提前迎风修正',
    mechanicTag: '古巷穿堂风',
    rings: 11,
    timeLimit: null,
    windRange: [-1.7, 1.7],
    starThresholds: [1020, 1650, 2320],
    coinReward: 95,
    targets: [
      { prizeId: 'lucky_cat', x: -106, z: 0.28 },
      { prizeId: 'energy_star', x: 0, z: 0.28 },
      { prizeId: 'lucky_cat', x: 106, z: 0.28 },
      { prizeId: 'crystal_orb', x: -90, z: 0.54, pedestalHeight: 16 },
      { prizeId: 'mystery_box', x: 0, z: 0.54, pedestalMultiplier: 2, pedestalHeight: 14 },
      { prizeId: 'astronaut', x: 90, z: 0.54, pedestalHeight: 16 },
      { prizeId: 'cyber_lantern', x: -58, z: 0.80, pedestalHeight: 24 },
      { prizeId: 'golden_trophy', x: 58, z: 0.80, pedestalHeight: 24 }
    ]
  },
  {
    id: 6,
    name: '仙人掌挡路',
    subtitle: '小心老板摆的扎手仙人掌盆栽！绕开刺盆巧夺名酒福袋',
    mechanicTag: '防坑仙人掌',
    rings: 12,
    timeLimit: null,
    windRange: [-1.2, 1.2],
    starThresholds: [1120, 1820, 2560],
    coinReward: 105,
    targets: [
      { prizeId: 'mystery_box', x: -112, z: 0.28 },
      { prizeId: 'bomb_peg', x: -38, z: 0.30 },
      { prizeId: 'bomb_peg', x: 38, z: 0.30 },
      { prizeId: 'mystery_box', x: 112, z: 0.28 },
      { prizeId: 'retro_handheld', x: -94, z: 0.55, pedestalMultiplier: 2, moveAmp: 30, moveSpeed: 1.7, movePhase: 0 },
      { prizeId: 'bomb_peg', x: 0, z: 0.55, moveAmp: 34, moveSpeed: 2.1, movePhase: 1.5 },
      { prizeId: 'cyber_lantern', x: 94, z: 0.55, pedestalMultiplier: 2, moveAmp: 30, moveSpeed: 1.7, movePhase: 3.1 },
      { prizeId: 'golden_trophy', x: 0, z: 0.82, pedestalMultiplier: 2, pedestalHeight: 24 }
    ]
  },
  {
    id: 7,
    name: '防尘罩名酒',
    subtitle: '重奖加盖透明防尘罩！首圈震开罩盖，二圈稳套瓶身',
    mechanicTag: '双次破罩',
    rings: 12,
    timeLimit: null,
    windRange: [-1.5, 1.5],
    starThresholds: [1280, 2060, 2880],
    coinReward: 120,
    targets: [
      { prizeId: 'energy_star', x: -106, z: 0.28 },
      { prizeId: 'lucky_cat', x: 0, z: 0.28, pedestalMultiplier: 2 },
      { prizeId: 'mystery_box', x: 106, z: 0.28 },
      { prizeId: 'cyber_lantern', x: -86, z: 0.54, shieldHp: 1, pedestalHeight: 16 },
      { prizeId: 'bomb_peg', x: 0, z: 0.52 },
      { prizeId: 'retro_handheld', x: 86, z: 0.54, shieldHp: 1, pedestalHeight: 16 },
      { prizeId: 'golden_trophy', x: 0, z: 0.80, shieldHp: 1, pedestalMultiplier: 2, pedestalHeight: 24 }
    ]
  },
  {
    id: 8,
    name: '庙会六十秒',
    subtitle: '60 秒限时抢套！套中黄铜沙漏立即加时 +8 秒',
    mechanicTag: '60秒抢套',
    rings: 14,
    timeLimit: 60,
    windRange: [-1.6, 1.6],
    starThresholds: [1420, 2280, 3180],
    coinReward: 135,
    targets: [
      { prizeId: 'hourglass', x: -108, z: 0.28, moveAmp: 24, moveSpeed: 2.0, movePhase: 0 },
      { prizeId: 'astronaut', x: 0, z: 0.28, pedestalMultiplier: 2 },
      { prizeId: 'hourglass', x: 108, z: 0.28, moveAmp: 24, moveSpeed: 2.0, movePhase: 3.1 },
      { prizeId: 'retro_handheld', x: -88, z: 0.54, moveAmp: 40, moveSpeed: 2.2, movePhase: 0.8 },
      { prizeId: 'energy_star', x: 0, z: 0.54 },
      { prizeId: 'cyber_lantern', x: 88, z: 0.54, moveAmp: 40, moveSpeed: 2.2, movePhase: 3.9 },
      { prizeId: 'golden_trophy', x: -58, z: 0.80, pedestalMultiplier: 2, pedestalHeight: 22 },
      { prizeId: 'golden_trophy', x: 58, z: 0.80, pedestalHeight: 22 }
    ]
  },
  {
    id: 9,
    name: '皮影走马阵',
    subtitle: '走马灯影明暗交替，预判出手时机抓准实体亮相瞬间',
    mechanicTag: '明暗走马灯',
    rings: 13,
    timeLimit: null,
    windRange: [-2.1, 2.1],
    starThresholds: [1580, 2520, 3480],
    coinReward: 150,
    targets: [
      { prizeId: 'mystery_box', x: -106, z: 0.28, isGhost: true, ghostPeriod: 3.2, ghostOffset: 0 },
      { prizeId: 'energy_star', x: 0, z: 0.28 },
      { prizeId: 'mystery_box', x: 106, z: 0.28, isGhost: true, ghostPeriod: 3.2, ghostOffset: 1.6 },
      { prizeId: 'cyber_lantern', x: -88, z: 0.54, isGhost: true, ghostPeriod: 3.6, ghostOffset: 0.5, pedestalMultiplier: 2 },
      { prizeId: 'bomb_peg', x: 0, z: 0.54 },
      { prizeId: 'retro_handheld', x: 88, z: 0.54, isGhost: true, ghostPeriod: 3.6, ghostOffset: 2.3, pedestalMultiplier: 2 },
      { prizeId: 'golden_trophy', x: -58, z: 0.80, shieldHp: 1, pedestalHeight: 24 },
      { prizeId: 'golden_trophy', x: 58, z: 0.80, isGhost: true, ghostPeriod: 4.0, ghostOffset: 1.0, pedestalMultiplier: 2, pedestalHeight: 24 }
    ]
  },
  {
    id: 10,
    name: '决战纯金祥龙',
    subtitle: '压轴镇摊瑞兽登场！破开防尘罩绕过仙人掌，抱走五爪金龙',
    mechanicTag: '镇摊瑞兽',
    rings: 15,
    timeLimit: 75,
    windRange: [-2.5, 2.5],
    starThresholds: [1950, 3150, 4450],
    coinReward: 220,
    targets: [
      { prizeId: 'energy_star', x: -112, z: 0.28 },
      { prizeId: 'hourglass', x: 0, z: 0.28 },
      { prizeId: 'mystery_box', x: 112, z: 0.28 },
      { prizeId: 'bomb_peg', x: -86, z: 0.52, moveAmp: 42, moveSpeed: 2.3, movePhase: 0 },
      { prizeId: 'golden_trophy', x: 0, z: 0.52, pedestalMultiplier: 2, pedestalHeight: 16, moveAmp: 46, moveSpeed: 1.8, movePhase: 1.6 },
      { prizeId: 'bomb_peg', x: 86, z: 0.52, moveAmp: 42, moveSpeed: 2.3, movePhase: 3.14 },
      { prizeId: 'cyber_lantern', x: -122, z: 0.76, pedestalMultiplier: 2, pedestalHeight: 16 },
      { prizeId: 'cyber_dragon', x: 0, z: 0.77, shieldHp: 1, pedestalMultiplier: 2, pedestalHeight: 14, moveAmp: 42, moveSpeed: 1.55, movePhase: 0.1 },
      { prizeId: 'cyber_lantern', x: 122, z: 0.76, pedestalMultiplier: 2, pedestalHeight: 16 }
    ]
  }
];
function getLevelById(levelId) {
  return CAMPAIGN_LEVELS.find((l) => l.id === Number(levelId)) || CAMPAIGN_LEVELS[0];
}

let targetUidSeq = 1;
function instantiateTarget(spec, idx = 0) {
  const meta = PRIZE_CATALOG[spec.prizeId] || PRIZE_CATALOG.rubber_duck;
  return {
    uid: `tgt_${targetUidSeq++}`,
    prizeId: meta.id,
    name: meta.name,
    rarity: meta.rarity,
    baseScore: meta.baseScore,
    neckRadius: meta.neckRadius,
    bodyRadius: meta.bodyRadius,
    height: meta.height,
    isHazard: Boolean(meta.isHazard),
    isSpecial: Boolean(meta.isSpecial),
    isBoss: Boolean(meta.isBoss),
    originX: spec.x || 0,
    originZ: spec.z || 0.5,
    x: spec.x || 0,
    z: spec.z || 0.5,
    pedestalHeight: spec.pedestalHeight || 0,
    pedestalMultiplier: spec.pedestalMultiplier || 1,
    moveAmp: spec.moveAmp || 0,
    moveSpeed: spec.moveSpeed || 0,
    movePhase: spec.movePhase || 0,
    shieldHp: spec.shieldHp || 0,
    maxShieldHp: spec.shieldHp || 0,
    isGhost: Boolean(spec.isGhost),
    ghostPeriod: spec.ghostPeriod || 3.4,
    ghostOffset: spec.ghostOffset || 0,
    ghostSolid: true,
    ghostLocked: false,
    ghostAlpha: 1.0,
    phase: idx * 0.7,
    hitTilt: 0,
    hitTiltVel: 0,
    pendingCatch: false,
    captured: false,
    captureAnim: 0
  };
}
function instantiateLevelTargets(levelDef) {
  return levelDef.targets.map((spec, idx) => instantiateTarget(spec, idx));
}

/**
 * 生成无尽街机模式波次（随波次递增移动速度、护盾、幻影与神龙 Boss 波）
 */
function generateEndlessWave(wave = 1) {
  const isBossWave = wave % 5 === 0;
  const moveSpeed = Math.min(2.6, 1.1 + wave * 0.14);
  const specs = [];

  // 前排补给与基础奖品
  const frontPool = ['rubber_duck', 'neon_cola', 'lucky_cat', 'mystery_box', 'energy_star'];
  specs.push({
    prizeId: frontPool[wave % frontPool.length],
    x: -108,
    z: 0.28,
    moveAmp: wave >= 3 ? 24 : 0,
    moveSpeed
  });
  specs.push({
    prizeId: wave % 2 === 0 ? 'mystery_box' : 'energy_star',
    x: 0,
    z: 0.28,
    pedestalMultiplier: wave >= 2 ? 2 : 1
  });
  specs.push({
    prizeId: frontPool[(wave + 2) % frontPool.length],
    x: 108,
    z: 0.28,
    moveAmp: wave >= 3 ? 24 : 0,
    moveSpeed,
    movePhase: Math.PI
  });

  // 中排进阶挑战
  const midPool = ['astronaut', 'crystal_orb', 'retro_handheld', 'cyber_lantern'];
  specs.push({
    prizeId: midPool[wave % midPool.length],
    x: -88,
    z: 0.54,
    pedestalHeight: 16,
    moveAmp: wave >= 2 ? 38 : 0,
    moveSpeed,
    shieldHp: wave >= 4 && wave % 2 === 0 ? 1 : 0
  });
  if (wave >= 3) {
    specs.push({
      prizeId: 'bomb_peg',
      x: 0,
      z: 0.53,
      moveAmp: wave >= 5 ? 32 : 0,
      moveSpeed: moveSpeed * 1.1,
      movePhase: 1.5
    });
  }
  specs.push({
    prizeId: midPool[(wave + 1) % midPool.length],
    x: 88,
    z: 0.54,
    pedestalHeight: 16,
    pedestalMultiplier: wave >= 3 ? 2 : 1,
    moveAmp: wave >= 2 ? 38 : 0,
    moveSpeed,
    movePhase: 2.8,
    isGhost: wave >= 6,
    ghostPeriod: 3.4
  });

  // 后排高分核心
  if (isBossWave) {
    specs.push({
      prizeId: 'cyber_dragon',
      x: 0,
      z: 0.77,
      shieldHp: 1,
      pedestalMultiplier: 2,
      pedestalHeight: 14,
      moveAmp: 44,
      moveSpeed: 1.65
    });
  } else {
    specs.push({
      prizeId: 'golden_trophy',
      x: -58,
      z: 0.80,
      pedestalHeight: 22,
      pedestalMultiplier: wave >= 4 ? 2 : 1,
      shieldHp: wave >= 5 ? 1 : 0
    });
    specs.push({
      prizeId: wave >= 2 ? 'cyber_lantern' : 'astronaut',
      x: 58,
      z: 0.80,
      pedestalHeight: 22,
      isGhost: wave >= 4 && wave % 2 === 1,
      ghostPeriod: 3.6
    });
  }

  const maxWind = wave <= 1 ? 0 : Math.min(2.6, 0.7 + wave * 0.22);
  return {
    wave,
    isBossWave,
    windRange: [-maxWind, maxWind],
    bonusRings: isBossWave ? 5 : 3,
    targets: specs.map((s, i) => instantiateTarget(s, i))
  };
}

/**
 * 每帧推进展台移动传送带、闪烁幻影相位与阵风变化（支持难度风力倍率与微阵风波动）
 */
function updateStageEnvironment(env, dt, difficultyId = null) {
  env.elapsed += dt;
  const diff = difficultyId ? getDifficultyConfig(difficultyId) : null;
  const windScale = diff ? diff.windMultiplier : 1.0;
  const gustAmp = diff ? diff.gustVariance : 0;

  // 动态阵风平滑过渡（基础风速由关卡产生，实际吹偏倍率在物理层随当前难度即时缩放）
  if (env.windRange && (env.windRange[0] !== 0 || env.windRange[1] !== 0)) {
    env.windChangeTimer -= dt;
    if (env.windChangeTimer <= 0) {
      env.windChangeTimer = 4.0 + Math.random() * 2.4;
      const [minW, maxW] = env.windRange;
      env.targetWind = Number((minW + Math.random() * (maxW - minW)).toFixed(2));
    }
    const gust = gustAmp > 0 ? Math.sin(env.elapsed * 2.7) * gustAmp : 0;
    env.wind += ((env.targetWind + gust) - env.wind) * Math.min(1, dt * 1.6);
  } else {
    env.wind = 0;
  }

  // 更新每个展台目标位置、虚实状态与受击阻尼摇晃回正
  for (const t of env.targets) {
    if (t.hitTilt !== 0 || t.hitTiltVel !== 0) {
      const springK = 155;
      const damping = 8.2;
      t.hitTiltVel += (-springK * t.hitTilt - damping * t.hitTiltVel) * dt;
      t.hitTilt = Math.max(-0.48, Math.min(0.48, t.hitTilt + t.hitTiltVel * dt));
      if (Math.abs(t.hitTilt) < 0.002 && Math.abs(t.hitTiltVel) < 0.01) {
        t.hitTilt = 0;
        t.hitTiltVel = 0;
      }
    }

    if (t.captured) {
      t.captureAnim = Math.min(1, (t.captureAnim || 0) + dt * 2.6);
      continue;
    }
    if (t.moveAmp > 0 && t.moveSpeed > 0) {
      t.x = t.originX + Math.sin(env.elapsed * t.moveSpeed + t.movePhase) * t.moveAmp;
    }
    if (t.isGhost) {
      // 一旦套圈已穿顶锁定或进入挂脖/滑落捕获阶段，强制锁定为实体态，防止圈挂在半空时奖品突变为虚影！
      if (t.pendingCatch || t.ghostLocked) {
        t.ghostSolid = true;
        t.ghostAlpha = 1.0;
      } else {
        const cycle = ((env.elapsed + t.ghostOffset) % t.ghostPeriod) / t.ghostPeriod;
        // 65% 时间处于实体可捕获态，35% 时间处于皮影虚化态，并在切换边缘提供柔和呼吸过渡
        t.ghostSolid = cycle < 0.65;
        if (cycle < 0.56) {
          t.ghostAlpha = 0.96;
        } else if (cycle < 0.65) {
          const fadeOut = (cycle - 0.56) / 0.09;
          t.ghostAlpha = 0.96 - fadeOut * 0.34;
        } else if (cycle < 0.93) {
          t.ghostAlpha = 0.25;
        } else {
          const fadeIn = (cycle - 0.93) / 0.07;
          t.ghostAlpha = 0.25 + fadeIn * 0.45;
        }
      }
    }
  }
}

/**
 * 结算闯关星级、剩余套圈加分与铜钱赏金收益（支持难度赏金倍率）
 */
function evaluateLevelSettlement({ levelDef, score, ringsLeft, allCleared = false, difficulty = 'easy' }) {
  const diffCfg = getDifficultyConfig(difficulty);
  const [s1, s2, s3] = levelDef.starThresholds;
  const passedBase = score >= s1 || allCleared;
  const ringBonus = passedBase ? Math.max(0, Math.round(ringsLeft * REMAINING_RING_BONUS * diffCfg.scoreMultiplier)) : 0;
  const finalScore = score + ringBonus;

  let stars = 0;
  if (finalScore >= s3) stars = 3;
  else if (finalScore >= s2) stars = 2;
  else if (passedBase || finalScore >= s1) stars = 1;

  const rawCoins = stars > 0
    ? levelDef.coinReward * (0.65 + stars * 0.25) + Math.floor(finalScore / 180)
    : Math.max(10, Math.floor(score / 120));
  const coinsEarned = Math.round(rawCoins * diffCfg.coinMultiplier);

  return {
    passed: stars >= 1,
    stars,
    baseScore: score,
    ringBonus,
    finalScore,
    coinsEarned,
    difficulty: diffCfg.id
  };
}

// ---- [state/storage.js] ----
const STORAGE_KEY = 'neon_ring_toss_profile_v1';
const PRESET_NICKNAMES = [
  '老街神射手',
  '庙会套圈王',
  '胡同甩腕客',
  '摊主发愁人',
  '景区捕龙手',
  '百步穿杨客'
];
const ARCADE_RIVALS = [
  { id: 'npc_1', nickname: '胡同大爷老张', tag: '摊主克星', difficulty: 'hard', campaign: 22600, endless: 9800, stars: 29 },
  { id: 'npc_2', nickname: '景区百发百中姐', tag: '盲狙宗师', difficulty: 'hard', campaign: 18400, endless: 7600, stars: 26 },
  { id: 'npc_3', nickname: '古镇甩圈王阿强', tag: '空心绝活', difficulty: 'hard', campaign: 14800, endless: 6100, stars: 22 },
  { id: 'npc_4', nickname: '庙会追风小李', tag: '听风辨位', difficulty: 'normal', campaign: 11200, endless: 4650, stars: 18 },
  { id: 'npc_5', nickname: '糖葫芦小妹', tag: '福袋欧皇', difficulty: 'normal', campaign: 8300, endless: 3400, stars: 14 },
  { id: 'npc_6', nickname: '夜市常客阿哲', tag: '老街熟手', difficulty: 'normal', campaign: 5600, endless: 2350, stars: 10 },
  { id: 'npc_7', nickname: '北冰洋汽水控', tag: '周末逛街', difficulty: 'normal', campaign: 3400, endless: 1580, stars: 7 },
  { id: 'npc_8', nickname: '招财小橘', tag: '景区打卡', difficulty: 'easy', campaign: 1850, endless: 960, stars: 4 },
  { id: 'npc_9', nickname: '桂花糕团子', tag: '饭后消食', difficulty: 'easy', campaign: 920, endless: 520, stars: 2 },
  { id: 'npc_10', nickname: '路人小王', tag: '初来乍到', difficulty: 'easy', campaign: 380, endless: 240, stars: 1 }
];
function createDefaultProfile() {
  return {
    nickname: '老街神射手',
    difficulty: DEFAULT_DIFFICULTY,
    bestDifficulty: DEFAULT_DIFFICULTY,
    endlessBestDifficulty: DEFAULT_DIFFICULTY,
    muted: false,
    coins: 220,
    unlockedLevel: 1,
    equippedSkin: 'classic_gold',
    unlockedSkins: ['classic_gold'],
    items: {
      giant_ring: 2,
      magnet_ring: 2,
      laser_sight: 2
    },
    levelRecords: {},
    endlessBestScore: 0,
    endlessBestWave: 0,
    prizeCounts: {},
    totalCatches: 0,
    totalSwishes: 0,
    perfectSwishCount: 0,
    maxCombo: 0,
    multiCatchCount: 0,
    feverCount: 0,
    bossDefeated: false,
    unlockedAchievements: [],
    lastRanks: {
      campaign: 11,
      endless: 11,
      stars: 11
    },
    rankPromotions: {
      campaign: 0,
      endless: 0,
      stars: 0
    }
  };
}
class GameProfileStore {
  constructor(adapter) {
    this.adapter = adapter;
    const saved = adapter ? adapter.getStorage(STORAGE_KEY, null) : null;
    this.profile = {
      ...createDefaultProfile(),
      ...(saved || {}),
      items: {
        ...createDefaultProfile().items,
        ...(saved && saved.items ? saved.items : {})
      },
      lastRanks: {
        ...createDefaultProfile().lastRanks,
        ...(saved && saved.lastRanks ? saved.lastRanks : {})
      },
      rankPromotions: {
        ...createDefaultProfile().rankPromotions,
        ...(saved && saved.rankPromotions ? saved.rankPromotions : {})
      }
    };
  }

  save() {
    if (this.adapter) {
      this.adapter.setStorage(STORAGE_KEY, this.profile);
    }
  }

  getCampaignTotalScore() {
    return Object.values(this.profile.levelRecords).reduce(
      (sum, r) => sum + (r && r.bestScore ? r.bestScore : 0),
      0
    );
  }

  getTotalStars() {
    return Object.values(this.profile.levelRecords).reduce(
      (sum, r) => sum + (r && r.stars ? r.stars : 0),
      0
    );
  }

  syncCloudAndRanks() {
    const tabs = ['campaign', 'endless', 'stars'];
    for (const tab of tabs) {
      const board = this.getLeaderboard(tab);
      const playerEntry = board.find((e) => e.isPlayer);
      if (playerEntry) {
        const prev = this.profile.lastRanks[tab] || 11;
        if (playerEntry.rank < prev) {
          this.profile.rankPromotions[tab] = prev - playerEntry.rank;
        }
        this.profile.lastRanks[tab] = playerEntry.rank;
      }
    }
    if (this.adapter && typeof this.adapter.submitCloudScore === 'function') {
      this.adapter.submitCloudScore({
        campaignScore: this.getCampaignTotalScore(),
        endlessScore: this.profile.endlessBestScore,
        totalStars: this.getTotalStars()
      });
    }
    this.save();
  }

  setDifficulty(difficultyId) {
    if (!DIFFICULTY_CONFIGS[difficultyId]) return this.profile.difficulty;
    this.profile.difficulty = difficultyId;
    this.save();
    return this.profile.difficulty;
  }

  cycleDifficulty() {
    const next = getNextDifficultyId(this.profile.difficulty);
    return this.setDifficulty(next);
  }

  getDifficultyConfig() {
    return getDifficultyConfig(this.profile.difficulty);
  }

  setNickname(name) {
    const trimmed = String(name || '').trim().slice(0, 12);
    if (!trimmed) return this.profile.nickname;
    this.profile.nickname = trimmed;
    this.save();
    return this.profile.nickname;
  }

  cyclePresetNickname() {
    const idx = PRESET_NICKNAMES.indexOf(this.profile.nickname);
    const next = PRESET_NICKNAMES[(idx + 1) % PRESET_NICKNAMES.length];
    return this.setNickname(next);
  }

  recordCatch({ prizeId, isSwish = false, isPerfect = false, combo = 1, multiCatch = false }) {
    this.profile.totalCatches += 1;
    if (isSwish) this.profile.totalSwishes += 1;
    if (isSwish && isPerfect) {
      this.profile.perfectSwishCount = (this.profile.perfectSwishCount || 0) + 1;
    }
    if (combo > this.profile.maxCombo) this.profile.maxCombo = combo;
    if (multiCatch) this.profile.multiCatchCount += 1;
    if (prizeId === 'cyber_dragon') this.profile.bossDefeated = true;
    this.profile.prizeCounts[prizeId] = (this.profile.prizeCounts[prizeId] || 0) + 1;
    const newlyUnlocked = this.evaluateAchievements();
    this.save();
    return newlyUnlocked;
  }

  recordFever() {
    this.profile.feverCount += 1;
    const newlyUnlocked = this.evaluateAchievements();
    this.save();
    return newlyUnlocked;
  }

  recordCampaignSettlement(levelId, { passed, stars, finalScore, coinsEarned, difficulty = null }) {
    const diffId = difficulty || this.profile.difficulty || DEFAULT_DIFFICULTY;
    this.profile.coins += coinsEarned;
    const key = String(levelId);
    const prev = this.profile.levelRecords[key] || { bestScore: 0, stars: 0, difficulty: diffId };
    const isNewBest = finalScore >= prev.bestScore;
    this.profile.levelRecords[key] = {
      bestScore: Math.max(prev.bestScore, finalScore),
      stars: Math.max(prev.stars, stars),
      difficulty: isNewBest ? diffId : (prev.difficulty || diffId)
    };
    const rankOrder = { easy: 1, normal: 2, hard: 3 };
    if (passed && (rankOrder[diffId] || 1) >= (rankOrder[this.profile.bestDifficulty] || 1)) {
      this.profile.bestDifficulty = diffId;
    }
    if (passed && levelId >= this.profile.unlockedLevel && levelId < 10) {
      this.profile.unlockedLevel = levelId + 1;
    }
    const newlyUnlocked = this.evaluateAchievements();
    this.syncCloudAndRanks();
    return newlyUnlocked;
  }

  recordEndlessRun({ score, wave, difficulty = null }) {
    const diffCfg = getDifficultyConfig(difficulty || this.profile.difficulty);
    const coinsEarned = Math.round(Math.max(15, Math.floor(score / 95) + wave * 12) * diffCfg.coinMultiplier);
    this.profile.coins += coinsEarned;
    if (score >= this.profile.endlessBestScore) {
      this.profile.endlessBestScore = score;
      this.profile.endlessBestDifficulty = diffCfg.id;
    }
    this.profile.endlessBestWave = Math.max(this.profile.endlessBestWave, wave);
    const newlyUnlocked = this.evaluateAchievements();
    this.syncCloudAndRanks();
    return { coinsEarned, newlyUnlocked };
  }

  evaluateAchievements() {
    const snapshot = {
      ...this.profile,
      totalStars: this.getTotalStars()
    };
    const newlyUnlocked = [];
    for (const ach of ACHIEVEMENTS) {
      if (!this.profile.unlockedAchievements.includes(ach.id) && ach.check(snapshot)) {
        this.profile.unlockedAchievements.push(ach.id);
        this.profile.coins += ach.rewardCoins;
        newlyUnlocked.push(ach);
      }
    }
    // 满 18 星自动免费解锁暗物质皮肤
    if (snapshot.totalStars >= 18 && !this.profile.unlockedSkins.includes('dark_matter')) {
      this.profile.unlockedSkins.push('dark_matter');
    }
    return newlyUnlocked;
  }

  buyOrEquipSkin(skinId) {
    const skin = RING_SKINS.find((s) => s.id === skinId);
    if (!skin) return { ok: false, reason: '未知皮肤' };

    if (this.profile.unlockedSkins.includes(skinId)) {
      this.profile.equippedSkin = skinId;
      this.save();
      return { ok: true, action: 'equipped', skin };
    }

    if (skin.minStars > 0 && this.getTotalStars() >= skin.minStars) {
      this.profile.unlockedSkins.push(skinId);
      this.profile.equippedSkin = skinId;
      this.save();
      return { ok: true, action: 'unlocked_by_stars', skin };
    }

    if (this.profile.coins < skin.cost) {
      return { ok: false, reason: '铜钱不足' };
    }

    this.profile.coins -= skin.cost;
    this.profile.unlockedSkins.push(skinId);
    this.profile.equippedSkin = skinId;
    this.save();
    return { ok: true, action: 'purchased', skin };
  }

  buyItem(itemId) {
    const meta = ACTIVE_ITEMS[itemId];
    if (!meta) return { ok: false, reason: '未知法宝' };
    if (this.profile.coins < meta.cost) {
      return { ok: false, reason: '铜钱不足' };
    }
    this.profile.coins -= meta.cost;
    this.profile.items[itemId] = (this.profile.items[itemId] || 0) + 1;
    this.save();
    return { ok: true, count: this.profile.items[itemId] };
  }

  consumeItem(itemId) {
    const cur = this.profile.items[itemId] || 0;
    if (cur <= 0) return false;
    this.profile.items[itemId] = cur - 1;
    this.save();
    return true;
  }

  grantItem(itemId, amount = 1) {
    this.profile.items[itemId] = (this.profile.items[itemId] || 0) + amount;
    this.save();
  }

  getLeaderboard(tab = 'campaign') {
    const campaignScore = this.getCampaignTotalScore();
    const totalStars = this.getTotalStars();
    const endlessScore = this.profile.endlessBestScore;

    const entries = ARCADE_RIVALS.map((r) => ({
      id: r.id,
      nickname: r.nickname,
      tag: r.tag,
      difficulty: r.difficulty || 'normal',
      isPlayer: false,
      value: tab === 'endless' ? r.endless : tab === 'stars' ? r.stars : r.campaign,
      tieBreaker: r.campaign
    }));

    const playerDiff = tab === 'endless'
      ? (this.profile.endlessBestDifficulty || this.profile.difficulty || DEFAULT_DIFFICULTY)
      : (this.profile.bestDifficulty || this.profile.difficulty || DEFAULT_DIFFICULTY);

    entries.push({
      id: 'player',
      nickname: this.profile.nickname,
      tag: '我的战绩',
      difficulty: playerDiff,
      isPlayer: true,
      value: tab === 'endless' ? endlessScore : tab === 'stars' ? totalStars : campaignScore,
      tieBreaker: campaignScore,
      promotion: this.profile.rankPromotions[tab] || 0
    });

    entries.sort((a, b) => {
      if (b.value !== a.value) return b.value - a.value;
      if (b.tieBreaker !== a.tieBreaker) return b.tieBreaker - a.tieBreaker;
      return a.isPlayer ? -1 : 1;
    });

    return entries.map((item, idx) => ({
      ...item,
      rank: idx + 1
    }));
  }
}

// ---- [render/effects.js] ----
class EffectsManager {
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

// ---- [render/prizeRenderer.js] ----
function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
function drawPedestal(ctx, target, timeSec, alphaMultiplier = 1) {
  const stepY = getBoothSurfaceHeight(target.z);
  const baseY = getTargetBaseY(target);
  const baseProj = projectWorldToScreen(target.x, stepY, target.z);
  const topProj = projectWorldToScreen(target.x, baseY, target.z);
  const s = topProj.scale;
  const pf = topProj.projFactor || 1.30;
  const rx = (target.bodyRadius + 8) * s * pf;
  const ry = rx * 0.42;
  const isDouble = (target.pedestalMultiplier || 1) >= 2;
  const isDragon = Boolean(target.isBoss);
  const hasPillar = (target.pedestalHeight || 0) > 1;
  const isShadowDim = Boolean(target.isGhost && !target.ghostSolid);

  ctx.save();
  ctx.globalAlpha *= alphaMultiplier;

  // 皮影暗影态：在地毯上勾勒柔和暖金虚线剪影圈，提示当前处于不可套的皮影幻化态
  if (isShadowDim) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.65)';
    ctx.lineWidth = Math.max(1.2, 1.8 * s);
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(topProj.x, topProj.y, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 1. 地垫上的黄白美纹胶带摆位方框（中国景区地摊标志性细节！）
  if (!hasPillar) {
    const halfW = (target.bodyRadius + 10);
    const zSpan = 0.048;
    const fl = projectWorldToScreen(target.x - halfW, stepY, target.z - zSpan);
    const fr = projectWorldToScreen(target.x + halfW, stepY, target.z - zSpan);
    const bl = projectWorldToScreen(target.x - halfW, stepY, target.z + zSpan);
    const br = projectWorldToScreen(target.x + halfW, stepY, target.z + zSpan);

    ctx.strokeStyle = target.isHazard
      ? 'rgba(235, 86, 64, 0.65)'
      : isDouble
        ? 'rgba(255, 214, 102, 0.80)'
        : 'rgba(245, 236, 206, 0.46)';
    ctx.lineWidth = Math.max(1.2, 2.0 * s);
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(fr.x, fr.y);
    ctx.lineTo(fl.x, fl.y);
    ctx.closePath();
    ctx.stroke();

    if (isDouble) {
      ctx.fillStyle = 'rgba(217, 56, 41, 0.34)';
      ctx.fill();
    }
  }

  // 2. 贴合地垫的真实椭圆接触暗影 (Contact Shadow)
  const shadowRx = rx * (hasPillar ? 1.24 : 1.05);
  const shadowRy = ry * (hasPillar ? 1.24 : 1.05);
  const contactGrad = ctx.createRadialGradient(
    baseProj.x,
    baseProj.y + 2 * s,
    1,
    baseProj.x,
    baseProj.y + 2 * s,
    shadowRx
  );
  contactGrad.addColorStop(0, 'rgba(8, 5, 3, 0.64)');
  contactGrad.addColorStop(0.62, 'rgba(12, 8, 5, 0.30)');
  contactGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = contactGrad;
  ctx.beginPath();
  ctx.ellipse(baseProj.x, baseProj.y + 2 * s, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. 实体垫高木箱 / 披红绸双倍彩头木墩
  if (hasPillar) {
    const boxW = rx * 0.94;
    if (isDouble || isDragon) {
      // 披大红绸缎描金木墩
      const silkGrad = ctx.createLinearGradient(topProj.x - boxW, topProj.y, topProj.x + boxW, baseProj.y);
      silkGrad.addColorStop(0, '#6E121B');
      silkGrad.addColorStop(0.38, '#C92A2A');
      silkGrad.addColorStop(0.7, '#A61E22');
      silkGrad.addColorStop(1, '#520B12');
      ctx.fillStyle = silkGrad;
      ctx.beginPath();
      ctx.moveTo(topProj.x - boxW, topProj.y);
      ctx.lineTo(topProj.x + boxW, topProj.y);
      ctx.lineTo(baseProj.x + boxW * 1.04, baseProj.y);
      ctx.lineTo(baseProj.x - boxW * 1.04, baseProj.y);
      ctx.closePath();
      ctx.fill();

      // 金丝垂褶边
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      // 顶部红绸软垫面
      ctx.fillStyle = '#B82028';
      ctx.beginPath();
      ctx.ellipse(topProj.x, topProj.y, boxW, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFE49E';
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
    } else {
      // 老街原木周转垫箱（带木板横缝质感）
      const crateGrad = ctx.createLinearGradient(topProj.x - boxW, topProj.y, topProj.x + boxW, baseProj.y);
      crateGrad.addColorStop(0, '#5C3A21');
      crateGrad.addColorStop(0.35, '#9C6B43');
      crateGrad.addColorStop(0.75, '#7A4E2D');
      crateGrad.addColorStop(1, '#4A2C17');
      ctx.fillStyle = crateGrad;
      drawRoundedRect(
        ctx,
        topProj.x - boxW,
        topProj.y,
        boxW * 2,
        Math.max(4, baseProj.y - topProj.y),
        3 * s
      );
      ctx.fill();
      ctx.strokeStyle = '#3B2110';
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();

      // 木箱中缝条纹
      const midY = (topProj.y + baseProj.y) * 0.5;
      ctx.beginPath();
      ctx.moveTo(topProj.x - boxW + 2, midY);
      ctx.lineTo(topProj.x + boxW - 2, midY);
      ctx.stroke();

      // 木箱顶板面
      ctx.fillStyle = '#B07D52';
      ctx.beginPath();
      ctx.ellipse(topProj.x, topProj.y, boxW, ry * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6E4726';
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();
    }
  } else if (isDouble) {
    // 前排平铺红绸方垫
    ctx.fillStyle = '#A61E22';
    ctx.beginPath();
    ctx.ellipse(topProj.x, topProj.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
  }

  // 2X 红金彩头贴标
  if (isDouble) {
    ctx.fillStyle = '#7A1018';
    drawRoundedRect(ctx, topProj.x - 14 * s, topProj.y + 1.5 * s, 28 * s, 11.5 * s, 3 * s);
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFE8A3';
    ctx.font = `bold ${Math.max(8, Math.round(9 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('双倍', topProj.x, topProj.y + 7.5 * s);
  }

  ctx.restore();
  return topProj;
}

/**
 * 绘制 13 款中国古街景区国民级实物套圈奖品（全部稳立于地毯/木箱上）
 */
function drawPrizeArtwork(ctx, prizeId, cx, cy, scale = 1, timeSec = 0, options = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 实物奖品紧贴地毯与木箱不漂浮
  ctx.fillStyle = 'rgba(6, 4, 2, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, -0.5, 13, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  switch (prizeId) {
    case 'rubber_duck': {
      // 国民憨萌大黄鸭玩偶（无科幻护目镜，还原圆润塑胶小黄鸭）
      const bodyG = ctx.createRadialGradient(-5, -13, 2, 0, -11, 19);
      bodyG.addColorStop(0, '#FFF580');
      bodyG.addColorStop(0.55, '#FFD41F');
      bodyG.addColorStop(1, '#D99B00');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, -10, 16.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 翘起的小鸭尾与侧翅纹
      ctx.strokeStyle = '#C88A00';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(2, -10, 7.5, 0.2, 2.2);
      ctx.stroke();
      // 圆脑袋
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.arc(0, -24.5, 11, 0, Math.PI * 2);
      ctx.fill();
      // 橘红扁鸭嘴
      ctx.fillStyle = '#FF6B1A';
      ctx.beginPath();
      ctx.ellipse(0, -21.5, 6.8, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // 圆溜溜黑眼睛与高光点
      ctx.fillStyle = '#1E1A18';
      ctx.beginPath();
      ctx.arc(-4.6, -26.5, 2.1, 0, Math.PI * 2);
      ctx.arc(4.6, -26.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-5.2, -27.2, 0.8, 0, Math.PI * 2);
      ctx.arc(4.0, -27.2, 0.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'neon_cola': {
      // 老街冰镇玻璃瓶橘子汽水（北冰洋风细长束颈玻璃瓶，套圈最具代表性目标！）
      // 瓶底与瓶身通透橙色汽水
      const sodaG = ctx.createLinearGradient(-9, -28, 9, -2);
      sodaG.addColorStop(0, '#FFA94D');
      sodaG.addColorStop(0.45, '#FF7A18');
      sodaG.addColorStop(1, '#D9480F');
      ctx.fillStyle = sodaG;
      // 下半粗瓶肚 + 渐变收窄细长瓶颈
      ctx.beginPath();
      ctx.moveTo(-8.5, -2);
      ctx.lineTo(-9, -19);
      ctx.quadraticCurveTo(-8.5, -26, -4.2, -31);
      ctx.lineTo(-3.8, -39);
      ctx.lineTo(3.8, -39);
      ctx.lineTo(4.2, -31);
      ctx.quadraticCurveTo(8.5, -26, 9, -19);
      ctx.lineTo(8.5, -2);
      ctx.closePath();
      ctx.fill();

      // 玻璃瓶外壁透亮轮廓与竖向高光条
      ctx.strokeStyle = 'rgba(255, 248, 230, 0.68)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5.5, -6);
      ctx.lineTo(-5.5, -21);
      ctx.stroke();

      // 经典红白汽水肚标贴纸
      ctx.fillStyle = '#FFF8EC';
      ctx.fillRect(-8.5, -17, 17, 8.5);
      ctx.fillStyle = '#D93829';
      ctx.fillRect(-8.5, -15, 17, 4.5);

      // 锯齿皇冠马口铁瓶盖
      ctx.fillStyle = '#F2B84B';
      drawRoundedRect(ctx, -4.8, -41.5, 9.6, 3.4, 1.4);
      ctx.fill();
      ctx.strokeStyle = '#9C640C';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      break;
    }

    case 'lucky_cat': {
      // 陶瓷招财金猫摆件（红坐垫 + 白瓷身 + 铜铃铛 + 招财金币）
      ctx.fillStyle = '#B82028';
      drawRoundedRect(ctx, -14, -4.5, 28, 4.5, 2);
      ctx.fill();
      // 白瓷猫身
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.ellipse(0, -14, 14.5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // 红内耳与圆猫头
      ctx.fillStyle = '#D93829';
      ctx.beginPath();
      ctx.moveTo(-11, -28);
      ctx.lineTo(-12.5, -39);
      ctx.lineTo(-3.5, -33);
      ctx.lineTo(3.5, -33);
      ctx.lineTo(12.5, -39);
      ctx.lineTo(11, -28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.arc(0, -26.5, 11.8, 0, Math.PI * 2);
      ctx.fill();
      // 摇手招财爪（小幅发条摆动）
      const wave = options.static ? 0 : Math.sin(timeSec * 5.2) * 2.2;
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.ellipse(-13.5, -22 + wave, 4.2, 7.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      // 红项圈与黄铜铃铛 + 金元宝牌
      ctx.fillStyle = '#D93829';
      drawRoundedRect(ctx, -10, -18, 20, 3.4, 1.7);
      ctx.fill();
      ctx.fillStyle = '#F2B84B';
      ctx.beginPath();
      ctx.ellipse(0, -10.5, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9C640C';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // 弯弯笑眼与红脸蛋
      ctx.strokeStyle = '#2B1D16';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-4.5, -27, 2.5, Math.PI, 0);
      ctx.moveTo(2, -27);
      ctx.arc(4.5, -27, 2.5, Math.PI, 0);
      ctx.stroke();
      break;
    }

    case 'astronaut': {
      // 国宝大熊猫毛绒公仔（黑白圆滚滚 + 怀抱翠绿鲜竹枝）
      // 黑色圆坐腿与黑肩臂
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(-10, -6, 6, 5, 0.2, 0, Math.PI * 2);
      ctx.ellipse(10, -6, 6, 5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // 白色圆肚皮身体
      ctx.fillStyle = '#F8F9FA';
      ctx.beginPath();
      ctx.ellipse(0, -14, 13.5, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 黑色披肩与双臂
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(-11, -17, 5, 7.5, 0.35, 0, Math.PI * 2);
      ctx.ellipse(11, -17, 5, 7.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // 圆黑耳与大白脑袋
      ctx.beginPath();
      ctx.arc(-9.5, -39, 4.6, 0, Math.PI * 2);
      ctx.arc(9.5, -39, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -30, 12.2, 0, Math.PI * 2);
      ctx.fill();
      // 标志性八字黑眼圈与黑鼻头
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(-4.6, -30.5, 3.6, 2.7, -0.35, 0, Math.PI * 2);
      ctx.ellipse(4.6, -30.5, 3.6, 2.7, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-4.4, -31, 1.1, 0, Math.PI * 2);
      ctx.arc(4.4, -31, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(0, -26.8, 2.4, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 怀抱一枝嫩绿竹竿与竹叶
      ctx.strokeStyle = '#2F9E44';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(7, -23);
      ctx.stroke();
      ctx.fillStyle = '#40C057';
      ctx.beginPath();
      ctx.ellipse(9.5, -21, 4.5, 1.8, -0.4, 0, Math.PI * 2);
      ctx.ellipse(4.5, -24, 4.2, 1.7, -1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crystal_orb': {
      // 景德镇束颈青花瓷瓶（玉壶春瓶器型 + 白底青花缠枝纹）
      const porcG = ctx.createLinearGradient(-13, -38, 13, -2);
      porcG.addColorStop(0, '#FFFFFF');
      porcG.addColorStop(0.55, '#EEF4FA');
      porcG.addColorStop(1, '#CFDCEB');
      ctx.fillStyle = porcG;
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.quadraticCurveTo(-15.5, -13, -11, -24);
      ctx.quadraticCurveTo(-5.5, -31, -5.5, -38);
      ctx.lineTo(-7.5, -40.5);
      ctx.lineTo(7.5, -40.5);
      ctx.lineTo(5.5, -38);
      ctx.quadraticCurveTo(5.5, -31, 11, -24);
      ctx.quadraticCurveTo(15.5, -13, 8, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9BB2CC';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 钴蓝青花缠枝莲纹饰与颈部蕉叶纹
      ctx.strokeStyle = '#2352A0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -37);
      ctx.lineTo(6, -37);
      ctx.moveTo(-9.5, -22);
      ctx.quadraticCurveTo(0, -25, 9.5, -22);
      ctx.moveTo(-8, -6);
      ctx.quadraticCurveTo(0, -8, 8, -6);
      ctx.stroke();

      ctx.fillStyle = '#2352A0';
      ctx.beginPath();
      ctx.arc(0, -14.5, 4.2, 0, Math.PI * 2);
      ctx.arc(-6.5, -13.5, 2.3, 0, Math.PI * 2);
      ctx.arc(6.5, -13.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5F9FF';
      ctx.beginPath();
      ctx.arc(0, -14.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'retro_handheld': {
      // 童年经典黄壳红键俄罗斯方块掌上游戏机
      const caseG = ctx.createLinearGradient(-14, -42, 14, -2);
      caseG.addColorStop(0, '#FFD43B');
      caseG.addColorStop(0.6, '#F59F00');
      caseG.addColorStop(1, '#C97A00');
      ctx.fillStyle = caseG;
      drawRoundedRect(ctx, -14, -42, 28, 40, 4.5);
      ctx.fill();
      ctx.strokeStyle = '#8C5200';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 灰绿液晶屏幕框与方块像素
      ctx.fillStyle = '#343A40';
      drawRoundedRect(ctx, -11, -38.5, 22, 17.5, 2);
      ctx.fill();
      ctx.fillStyle = '#99B898';
      ctx.fillRect(-9, -36.5, 18, 13.5);
      ctx.fillStyle = '#2A363B';
      ctx.fillRect(-6, -33, 4, 4);
      ctx.fillRect(-2, -33, 4, 4);
      ctx.fillRect(-2, -29, 4, 4);
      ctx.fillRect(2, -27, 4, 4);

      // 经典红色方向键与大圆旋转键
      ctx.fillStyle = '#D93829';
      ctx.fillRect(-9.5, -13.5, 7, 2.4);
      ctx.fillRect(-7.2, -15.8, 2.4, 7);
      ctx.beginPath();
      ctx.arc(6.8, -12.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_lantern': {
      // 古镇非遗红木六角鎏金宫灯
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, -1);
      ctx.moveTo(-3.5, -10);
      ctx.lineTo(-4.5, -2);
      ctx.moveTo(3.5, -10);
      ctx.lineTo(4.5, -2);
      ctx.stroke();

      // 暖红绢纱灯肚
      const lanG = ctx.createRadialGradient(0, -25, 2, 0, -25, 16);
      lanG.addColorStop(0, '#FFF3BF');
      lanG.addColorStop(0.45, '#E03131');
      lanG.addColorStop(1, '#7A1216');
      ctx.fillStyle = lanG;
      ctx.beginPath();
      ctx.moveTo(-10, -37);
      ctx.lineTo(10, -37);
      ctx.lineTo(15, -25);
      ctx.lineTo(10, -12);
      ctx.lineTo(-10, -12);
      ctx.lineTo(-15, -25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5C2612';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 红木飞檐上下灯盖
      ctx.fillStyle = '#4A1D0E';
      ctx.beginPath();
      ctx.moveTo(-14, -37);
      ctx.lineTo(0, -43);
      ctx.lineTo(14, -37);
      ctx.closePath();
      ctx.fill();
      drawRoundedRect(ctx, -10, -13, 20, 3.5, 1.5);
      ctx.fill();
      break;
    }

    case 'golden_trophy': {
      // 典藏酱香白瓷名酒瓶（红胶帽 + 飘逸双红丝带 + 经典斜向红金酒标，中国套圈地摊头号硬通货！）
      const bottleG = ctx.createLinearGradient(-11, -34, 11, -2);
      bottleG.addColorStop(0, '#FFFFFF');
      bottleG.addColorStop(0.55, '#F8F4EA');
      bottleG.addColorStop(1, '#DED5C3');
      ctx.fillStyle = bottleG;
      drawRoundedRect(ctx, -10.5, -31, 21, 29, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#B8AE9C';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 乳白瓶肩与金色瓶脖箍
      ctx.fillStyle = '#F5F0E4';
      ctx.beginPath();
      ctx.ellipse(0, -31, 10.2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(-4.6, -39, 9.2, 6);

      // 大红封口胶帽与飘逸双红丝带
      ctx.fillStyle = '#D92121';
      drawRoundedRect(ctx, -5.2, -46.5, 10.4, 8.2, 2);
      ctx.fill();
      ctx.strokeStyle = '#D92121';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(4, -39);
      ctx.quadraticCurveTo(13, -34, 14, -22);
      ctx.moveTo(3, -38);
      ctx.quadraticCurveTo(9, -31, 10.5, -20);
      ctx.stroke();

      // 标志性斜向红金白名酒正标
      ctx.save();
      ctx.beginPath();
      drawRoundedRect(ctx, -10, -28, 20, 22, 2);
      ctx.clip();
      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(12, -25);
      ctx.stroke();
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -14);
      ctx.lineTo(12, -29);
      ctx.moveTo(-12, -6);
      ctx.lineTo(12, -21);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'mystery_box': {
      // 老街锦鲤大红织锦「福」字福袋盲盒
      const bagG = ctx.createRadialGradient(-4, -18, 2, 0, -15, 18);
      bagG.addColorStop(0, '#FF6B6B');
      bagG.addColorStop(0.45, '#D92525');
      bagG.addColorStop(1, '#8A0E12');
      ctx.fillStyle = bagG;
      // 饱满福袋袋肚
      ctx.beginPath();
      ctx.moveTo(-6, -28);
      ctx.quadraticCurveTo(-17, -20, -14, -5);
      ctx.quadraticCurveTo(0, 0, 14, -5);
      ctx.quadraticCurveTo(17, -20, 6, -28);
      ctx.closePath();
      ctx.fill();
      // 束口荷叶褶皱顶边
      ctx.beginPath();
      ctx.moveTo(-6, -28);
      ctx.lineTo(-10, -36);
      ctx.lineTo(-3, -34);
      ctx.lineTo(0, -37);
      ctx.lineTo(3, -34);
      ctx.lineTo(10, -36);
      ctx.lineTo(6, -28);
      ctx.closePath();
      ctx.fill();
      // 金绳系带
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, -28);
      ctx.lineTo(7, -28);
      ctx.stroke();
      // 菱形金底「福」字贴
      ctx.save();
      ctx.translate(0, -14);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(-6.5, -6.5, 13, 13);
      ctx.restore();
      ctx.fillStyle = '#8A0E12';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', 0, -13.5);
      break;
    }

    case 'hourglass': {
      // 古玩黄铜流沙计时漏
      ctx.fillStyle = '#C98A2B';
      drawRoundedRect(ctx, -11, -40, 22, 4, 1.8);
      ctx.fill();
      drawRoundedRect(ctx, -11, -5, 22, 4, 1.8);
      ctx.fill();
      // 两侧黄铜立柱
      ctx.strokeStyle = '#B07219';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8.5, -36);
      ctx.lineTo(-8.5, -5);
      ctx.moveTo(8.5, -36);
      ctx.lineTo(8.5, -5);
      ctx.stroke();
      // 玻璃沙漏胆与金色流沙
      const glassG = ctx.createLinearGradient(0, -36, 0, -5);
      glassG.addColorStop(0, '#FFF3D6');
      glassG.addColorStop(0.48, '#FFD166');
      glassG.addColorStop(1, '#E09F3E');
      ctx.fillStyle = glassG;
      ctx.beginPath();
      ctx.moveTo(-7, -36);
      ctx.lineTo(7, -36);
      ctx.lineTo(1.8, -20.5);
      ctx.lineTo(7, -5);
      ctx.lineTo(-7, -5);
      ctx.lineTo(-1.8, -20.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'energy_star': {
      // 喜庆大红金丝彩绸绣球
      ctx.strokeStyle = '#D93829';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 0);
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -22);
      const ballG = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
      ballG.addColorStop(0, '#FF8787');
      ballG.addColorStop(0.5, '#D92525');
      ballG.addColorStop(1, '#7A0D12');
      ctx.fillStyle = ballG;
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();
      // 金丝交叉绣球花瓣纹
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, 6, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFE8A3';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'bomb_peg': {
      // 摊主摆在重奖旁挡路的带刺仙人掌红陶盆栽！
      // 红陶土花盆
      const potG = ctx.createLinearGradient(-10, -14, 10, -1);
      potG.addColorStop(0, '#D97742');
      potG.addColorStop(0.6, '#B85627');
      potG.addColorStop(1, '#7D3514');
      ctx.fillStyle = potG;
      ctx.beginPath();
      ctx.moveTo(-11, -14);
      ctx.lineTo(11, -14);
      ctx.lineTo(8.5, -1);
      ctx.lineTo(-8.5, -1);
      ctx.closePath();
      ctx.fill();
      drawRoundedRect(ctx, -12.5, -17, 25, 4, 1.5);
      ctx.fill();

      // 翠绿带棱仙人掌球茎与侧掌耳
      const cacG = ctx.createLinearGradient(-8, -36, 8, -16);
      cacG.addColorStop(0, '#51CF66');
      cacG.addColorStop(0.55, '#2F9E44');
      cacG.addColorStop(1, '#1B6E2B');
      ctx.fillStyle = cacG;
      drawRoundedRect(ctx, -7.5, -36, 15, 20, 7.5);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-10, -26, 4.2, 6, -0.4, 0, Math.PI * 2);
      ctx.ellipse(10, -28, 4.2, 5.5, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // 尖锐白色小刺与顶端小红黄花
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 1.1;
      [[-8, -32], [8, -32], [-9, -23], [9, -23], [0, -34], [0, -25]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(sx - 2, sy - 1.5);
        ctx.lineTo(sx + 2, sy + 1.5);
        ctx.stroke();
      });
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(0, -37.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_dragon': {
      // 镇摊之宝·中华传统五爪纯金祥龙瑞兽雕像（朱漆须弥座 + 祥云瑞气 + 锯齿背鳍金鳞盘龙 + 五爪擎珠 + 鹿角火鬃威严龙头）
      const shimmer = 0.5 + 0.5 * Math.sin(timeSec * 3.4);

      // 1. 背后瑞气金光背环
      const auraG = ctx.createRadialGradient(0, -34, 4, 0, -34, 27);
      auraG.addColorStop(0, `rgba(255, 232, 145, ${0.32 + shimmer * 0.12})`);
      auraG.addColorStop(0.65, 'rgba(242, 168, 59, 0.12)');
      auraG.addColorStop(1, 'rgba(242, 168, 59, 0)');
      ctx.fillStyle = auraG;
      ctx.beginPath();
      ctx.arc(0, -34, 27, 0, Math.PI * 2);
      ctx.fill();

      // 2. 朱漆描金祥云须弥宝座
      const pedGrad = ctx.createLinearGradient(-18, -9, 18, 0);
      pedGrad.addColorStop(0, '#540B10');
      pedGrad.addColorStop(0.5, '#9E1B22');
      pedGrad.addColorStop(1, '#47090D');
      ctx.fillStyle = pedGrad;
      drawRoundedRect(ctx, -18, -6.5, 36, 6.2, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#7D141B';
      drawRoundedRect(ctx, -14.5, -10, 29, 4.2, 2);
      ctx.fill();
      ctx.strokeStyle = '#FFE082';
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // 须弥座金莲瓣纹
      ctx.fillStyle = '#F2B84B';
      [-9, -3, 3, 9].forEach((lx) => {
        ctx.beginPath();
        ctx.ellipse(lx, -3.4, 2.1, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. 右侧扬起的赤金火焰分叉龙尾（彻底区别于秃尾细蛇）
      const tailG = ctx.createLinearGradient(11, -12, 23, -24);
      tailG.addColorStop(0, '#C92A2A');
      tailG.addColorStop(0.55, '#F59F00');
      tailG.addColorStop(1, '#FFF3BF');
      ctx.fillStyle = tailG;
      ctx.beginPath();
      ctx.moveTo(11, -13);
      ctx.quadraticCurveTo(20, -14, 22.5, -22.5);
      ctx.lineTo(17.5, -19.5);
      ctx.lineTo(19.5, -25.5);
      ctx.lineTo(14.5, -20.5);
      ctx.lineTo(14.0, -24.5);
      ctx.quadraticCurveTo(11.5, -18, 9.5, -14.5);
      ctx.closePath();
      ctx.fill();

      // 4. 张扬的赤金锯齿龙脊背鳍（沿外盘龙脊排列）
      ctx.fillStyle = '#D93829';
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 0.85;
      const dorsalSpines = [
        [-14.5, -14, -20.5, -16.5, -15.5, -19.5],
        [-16.0, -20, -22.2, -23.5, -15.0, -25.5],
        [12.5, -25, 19.2, -28.0, 13.5, -31.5],
        [13.0, -31.5, 19.5, -35.5, 11.5, -37.5],
        [8.2, -37.5, 13.8, -42.5, 5.8, -42.5]
      ];
      dorsalSpines.forEach(([x1, y1, tx, ty, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(tx, ty);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // 5. 粗壮立体盘龙金躯（外层深金立面 + 中层纯金肌理 + 内腹浅金甲片 + 鱼鳞纹）
      const bodyGrad = ctx.createLinearGradient(-18, -10, 16, -46);
      bodyGrad.addColorStop(0, '#9C5D0C');
      bodyGrad.addColorStop(0.32, '#E8A828');
      bodyGrad.addColorStop(0.68, '#FFD86B');
      bodyGrad.addColorStop(1, '#C98212');

      // 下盘粗壮龙身剪影（使用闭合渐变宽体路径，呈现前宽后敛的威武龙躯）
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-13.5, -9.5);
      ctx.bezierCurveTo(-21, -18, -18, -28, -3, -27.5);
      ctx.bezierCurveTo(10, -27, 16.5, -31, 13.5, -38.5);
      ctx.bezierCurveTo(11, -44, 4.5, -45, 3.5, -46.5);
      ctx.lineTo(-4.5, -46.5);
      ctx.bezierCurveTo(-4, -41.5, 4.5, -39.5, 5.2, -35.5);
      ctx.bezierCurveTo(6, -31.5, -4, -33.5, -10, -23.5);
      ctx.bezierCurveTo(-12.5, -19.5, -9.5, -14, -2, -12.5);
      ctx.quadraticCurveTo(6.5, -11, 12.5, -13.5);
      ctx.lineTo(11, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7A4406';
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // 龙腹金甲横纹与龙身弧形金鳞片
      ctx.strokeStyle = 'rgba(255, 248, 205, 0.82)';
      ctx.lineWidth = 1.1;
      [[-12.5, -17], [-11, -22], [-4, -25], [4, -27.5], [9.5, -32.5], [7.5, -38], [2, -42]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.7, -0.3, Math.PI * 0.85);
        ctx.stroke();
      });

      // 底座两侧立体祥云朵簇拥
      const drawCloud = (cx0, cy0, sc) => {
        ctx.save();
        ctx.translate(cx0, cy0);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#FFF3D1';
        ctx.strokeStyle = '#D99B26';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(-5, 0, 4.2, 0, Math.PI * 2);
        ctx.arc(0, -2.2, 5.0, 0, Math.PI * 2);
        ctx.arc(5.2, -0.2, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -2.2, 4.8, Math.PI * 0.95, Math.PI * 2.05);
        ctx.stroke();
        ctx.restore();
      };
      drawCloud(-13.5, -10.5, 0.82);
      drawCloud(11.5, -10.5, 0.78);

      // 6. 矫健龙臂与张开的「正统五爪」托举璀璨火龙珠！
      ctx.strokeStyle = '#EAA825';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10.5, -27.5);
      ctx.quadraticCurveTo(-15.5, -31.5, -9.5, -34.5);
      ctx.stroke();

      // 五趾金龙爪放射张开
      ctx.strokeStyle = '#FFF0B3';
      ctx.lineWidth = 1.35;
      [[-12.5, -37.5], [-10.2, -38.8], [-7.5, -38.2], [-6.2, -35.8], [-12.8, -34.0]].forEach(([tx, ty]) => {
        ctx.beginPath();
        ctx.moveTo(-9.2, -34.8);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      });

      // 璀璨火龙珠与赤金宝焰
      const pearlX = -5.2;
      const pearlY = -34.5;
      const pHalo = ctx.createRadialGradient(pearlX, pearlY, 1, pearlX, pearlY, 8.5);
      pHalo.addColorStop(0, '#FFFFFF');
      pHalo.addColorStop(0.42, '#FFE066');
      pHalo.addColorStop(0.75, '#FF6B35');
      pHalo.addColorStop(1, 'rgba(255, 107, 53, 0)');
      ctx.fillStyle = pHalo;
      ctx.beginPath();
      ctx.arc(pearlX, pearlY, 8.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFDF2';
      ctx.beginPath();
      ctx.arc(pearlX, pearlY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F59F00';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 7. 威严昂首正统中华龙头（分叉鹿角 + 赤金火焰龙鬃 + 宽阔龙吻如意鼻 + 威牙 + 飘逸长龙须）
      // 7a. 头顶一对分叉珊瑚金鹿角龙角（最高点严格对准 y = -61）
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // 左龙角主干与分叉
      ctx.moveTo(-4.5, -52.5);
      ctx.quadraticCurveTo(-9.5, -57, -11.5, -60.8);
      ctx.moveTo(-8.2, -56.5);
      ctx.lineTo(-4.8, -59.8);
      // 右龙角主干与分叉
      ctx.moveTo(4.5, -52.5);
      ctx.quadraticCurveTo(9.5, -57, 11.5, -60.8);
      ctx.moveTo(8.2, -56.5);
      ctx.lineTo(4.8, -59.8);
      ctx.stroke();

      ctx.strokeStyle = '#FFF3BF';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-5, -53);
      ctx.lineTo(-11, -60.4);
      ctx.moveTo(5, -53);
      ctx.lineTo(11, -60.4);
      ctx.stroke();

      // 7b. 脑后两侧怒张的赤红鎏金火焰龙鬃与龙耳
      ctx.fillStyle = '#C92A2A';
      ctx.beginPath();
      ctx.moveTo(-7, -51);
      ctx.lineTo(-16.5, -54.5);
      ctx.lineTo(-12.5, -48.5);
      ctx.lineTo(-17.5, -46.5);
      ctx.lineTo(-9.5, -44);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(7, -51);
      ctx.lineTo(16.5, -54.5);
      ctx.lineTo(12.5, -48.5);
      ctx.lineTo(17.5, -46.5);
      ctx.lineTo(9.5, -44);
      ctx.closePath();
      ctx.fill();

      // 7c. 饱满龙额、颧骨与立体金龙头颅
      const headG = ctx.createRadialGradient(-2, -50, 2, 0, -47, 13);
      headG.addColorStop(0, '#FFF6CC');
      headG.addColorStop(0.5, '#F5B82E');
      headG.addColorStop(1, '#B8720A');
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.moveTo(-8.5, -52);
      ctx.quadraticCurveTo(0, -56.5, 8.5, -52);
      ctx.lineTo(10.5, -45.5);
      ctx.quadraticCurveTo(7.5, -40.5, 0, -40.5);
      ctx.quadraticCurveTo(-7.5, -40.5, -10.5, -45.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7A4406';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 7d. 威口微张：朱红龙口、上下纯白龙牙与下颌金髯
      ctx.fillStyle = '#7A0E14';
      drawRoundedRect(ctx, -5.8, -44.8, 11.6, 4.6, 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-4.2, -44.6);
      ctx.lineTo(-3.1, -42.2);
      ctx.lineTo(-2.0, -44.6);
      ctx.moveTo(2.0, -44.6);
      ctx.lineTo(3.1, -42.2);
      ctx.lineTo(4.2, -44.6);
      ctx.fill();

      // 7e. 宽阔前突的立体龙吻与如意鼻头
      ctx.fillStyle = '#FFD452';
      drawRoundedRect(ctx, -6.8, -48.2, 13.6, 4.4, 2.2);
      ctx.fill();
      ctx.strokeStyle = '#9C5D0C';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // 如意鼻孔
      ctx.fillStyle = '#59120E';
      ctx.beginPath();
      ctx.arc(-2.6, -46.2, 1.0, 0, Math.PI * 2);
      ctx.arc(2.6, -46.2, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // 7f. 飞扬剑眉与炯炯有神的赤金威严龙目
      ctx.strokeStyle = '#D92525';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-8.8, -51.8);
      ctx.quadraticCurveTo(-5, -53.8, -2.0, -50.8);
      ctx.moveTo(8.8, -51.8);
      ctx.quadraticCurveTo(5, -53.8, 2.0, -50.8);
      ctx.stroke();

      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.ellipse(-4.6, -49.8, 2.3, 1.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(4.6, -49.8, 2.3, 1.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B81414';
      ctx.beginPath();
      ctx.arc(-4.4, -49.8, 1.15, 0, Math.PI * 2);
      ctx.arc(4.4, -49.8, 1.15, 0, Math.PI * 2);
      ctx.fill();

      // 7g. 两侧随风飘逸的修长纯金龙须
      const whiskerWave = Math.sin(timeSec * 3.8) * 1.6;
      ctx.strokeStyle = '#FFE484';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-6.2, -46.2);
      ctx.bezierCurveTo(-14, -47.5, -18, -42 + whiskerWave, -21.5, -44.5 + whiskerWave);
      ctx.moveTo(6.2, -46.2);
      ctx.bezierCurveTo(14, -47.5, 18, -42 - whiskerWave, 21.5, -44.5 - whiskerWave);
      ctx.stroke();
      break;
    }

    default: {
      ctx.fillStyle = '#F2B84B';
      ctx.beginPath();
      ctx.arc(0, -18, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 绘制套圈在阶梯台面或底座上的真实中空圆环投影（随离地高度实时虚化与扩散）
 */
function drawRingShadow(ctx, ring, customFloorY = null) {
  const floorY = customFloorY !== null ? customFloorY : getBoothSurfaceHeight(ring.z);
  const hAbove = Math.max(0, ring.y - floorY);
  if (ring.y < floorY - 4) return;

  const sProj = projectWorldToScreen(ring.x, floorY, ring.z);
  const pf = sProj.projFactor || 1.24;
  const spread = 1 + Math.min(0.28, hAbove * 0.0018);
  const rx = (ring.innerRadius + 3.0) * sProj.scale * pf * spread;
  const ry = rx * 0.42;
  const ringAlpha = ring.alpha !== undefined ? ring.alpha : 1;
  const alpha = Math.max(0.06, 0.38 - hAbove * 0.0023) * ringAlpha;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(6, 2, 8, 0.92)';
  ctx.lineWidth = Math.max(3.6, (6.8 + hAbove * 0.035) * sProj.scale * pf);
  ctx.beginPath();
  ctx.ellipse(sProj.x, sProj.y + 1.5, rx, ry, (ring.roll || 0) * 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制 3D 管状套圈的指定部分：
 * part = 'full'（完整环） | 'back'（后半环 π..2π，位于奖品后方） | 'front'（前半环 0..π，位于奖品前方）
 */
function drawRingHalf(ctx, ring, part = 'full', timeSec = 0, screenOverride = null) {
  const skin = getSkinById(ring.skinId);
  const proj = screenOverride || projectWorldToScreen(ring.x, ring.y, ring.z);
  const s = proj.scale;
  const pf = screenOverride ? (screenOverride.projFactor || 1.16) : (proj.projFactor || 1.24);
  const ringAlpha = ring.alpha !== undefined ? ring.alpha : 1;
  if (ringAlpha <= 0.01) return;

  const rx = screenOverride
    ? ring.innerRadius * s * pf
    : (ring.innerRadius + 3.0) * s * pf;
  const squash = ring.state === 'bouncing'
    ? Math.max(0.14, Math.abs(Math.cos(ring.pitch || 0)) * 0.44 + 0.06)
    : Math.max(0.18, Math.min(0.68, 0.43 + (ring.pitch || 0) * 0.34));
  const ry = rx * squash;
  const roll = ring.roll !== undefined
    ? ring.roll
    : (ring.vx || 0) * 0.0007;

  const tubeW = screenOverride
    ? Math.max(4.6, 8.2 * s)
    : Math.max(4.6, 6.8 * s * pf);
  const isBambooGold = skin.id === 'classic_gold';

  let startA = 0;
  let endA = Math.PI * 2;
  if (part === 'back') {
    startA = Math.PI - 0.035;
    endA = Math.PI * 2 + 0.035;
  } else if (part === 'front') {
    startA = -0.035;
    endA = Math.PI + 0.035;
  }

  ctx.save();
  ctx.globalAlpha = ringAlpha;
  ctx.translate(proj.x, proj.y);
  ctx.rotate(roll);
  ctx.lineCap = 'butt';

  // 1. 管体下缘立体暗部厚度层（赋予圆环真实 3D 管壁体积）
  ctx.strokeStyle = isBambooGold ? '#6B3D0C' : 'rgba(10, 8, 28, 0.85)';
  ctx.lineWidth = tubeW + 1.6 * s;
  ctx.beginPath();
  ctx.ellipse(0, 1.9 * s, rx, ry, 0, startA, endA);
  ctx.stroke();

  // 2. 管体主材质圆柱渐变层（默认温润竹藤鎏金 / 炫彩亚克力电弧）
  if (!isBambooGold || ring.feverActive) {
    ctx.shadowColor = skin.glowColor;
    ctx.shadowBlur = ring.feverActive ? 16 : 9;
  }
  const grad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  if (isBambooGold) {
    grad.addColorStop(0, '#C88A2B');
    grad.addColorStop(0.28, '#F5CA69');
    grad.addColorStop(0.55, '#FFE8A3');
    grad.addColorStop(0.82, '#D99B38');
    grad.addColorStop(1, '#A66A18');
  } else {
    grad.addColorStop(0, skin.outerColor);
    grad.addColorStop(0.5, skin.innerColor);
    grad.addColorStop(1, skin.outerColor);
  }
  ctx.strokeStyle = grad;
  ctx.lineWidth = tubeW;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startA, endA);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 3. 陀螺自转纹理节（竹藤绑带竹节 / 霓虹能量流光段，随 spinPhase 真实旋转）
  const spin = ring.spinPhase || 0;
  ctx.lineWidth = Math.max(2.4, tubeW * 0.76);
  ctx.strokeStyle = isBambooGold ? 'rgba(112, 58, 12, 0.62)' : 'rgba(255, 255, 255, 0.68)';
  for (let k = 0; k < 6; k++) {
    let a = (spin + (k * Math.PI) / 3) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    if (part === 'back' && (a < Math.PI + 0.09 || a > Math.PI * 2 - 0.09)) continue;
    if (part === 'front' && (a < 0.09 || a > Math.PI - 0.09)) continue;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, a - 0.065, a + 0.065);
    ctx.stroke();
  }

  // 4. 管壁上脊高光反射线
  ctx.strokeStyle = isBambooGold ? 'rgba(255, 250, 224, 0.78)' : 'rgba(255, 255, 255, 0.76)';
  ctx.lineWidth = Math.max(1.1, 1.9 * s);
  ctx.beginPath();
  ctx.ellipse(0, -1.2 * s, rx * 0.99, ry * 0.97, 0, startA, endA);
  ctx.stroke();

  // 磁吸或狂热辅助脉冲外环
  if ((ring.magnetRing || ring.feverActive) && part !== 'back') {
    ctx.globalAlpha = ringAlpha * (0.42 + 0.22 * Math.sin(timeSec * 12));
    ctx.strokeStyle = ring.magnetRing ? '#FF2A85' : '#00F5D4';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.18, ry * 1.18, 0, startA, endA);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}
function drawStageTarget(ctx, target, timeSec, overlappingRings = []) {
  if (target.captured && target.captureAnim >= 1) return;

  const ghostAlpha = target.isGhost
    ? (target.ghostSolid ? (target.ghostAlpha !== undefined ? target.ghostAlpha : 0.95) : 0.24)
    : 1.0;

  const baseY = getTargetBaseY(target);
  const topProj = drawPedestal(ctx, target, timeSec, ghostAlpha);
  const s = topProj.scale;
  const pf = topProj.projFactor || 1.30;
  // 严格按各向同性投影因子与 STAGE_PRIZE_SCALE (1.28x) 换算绘制倍率，确保物理顶面 topY 与瓶盖顶端 1:1 像素重合！
  const artBaseScale = s * (pf / 0.92) * STAGE_PRIZE_SCALE;

  // 为正在穿套该奖品的套圈先绘制底座圆环投影与「后半环 (π..2π)」
  const sortedRings = overlappingRings.length > 1
    ? [...overlappingRings].sort((a, b) => a.y - b.y)
    : overlappingRings;

  for (const r of sortedRings) {
    drawRingShadow(ctx, r, baseY);
    drawRingHalf(ctx, r, 'back', timeSec);
  }

  ctx.save();

  // 镇摊重奖聚光暖灯柱
  if (target.rarity === 'legendary' || target.rarity === 'mythic' || target.isBoss) {
    const beamG = ctx.createLinearGradient(topProj.x, topProj.y - 155 * s, topProj.x, topProj.y);
    beamG.addColorStop(0, 'rgba(255, 209, 102, 0)');
    beamG.addColorStop(1, target.isBoss ? 'rgba(242, 184, 75, 0.24)' : 'rgba(255, 209, 102, 0.18)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(topProj.x - 15 * s, topProj.y - 155 * s);
    ctx.lineTo(topProj.x + 15 * s, topProj.y - 155 * s);
    ctx.lineTo(topProj.x + 38 * s, topProj.y);
    ctx.lineTo(topProj.x - 38 * s, topProj.y);
    ctx.closePath();
    ctx.fill();
  }

  // 皮影明暗走马灯统一透明度
  if (target.isGhost) {
    ctx.globalAlpha = ghostAlpha;
  }

  // 捕获入袋升空渐隐动画
  let liftY = 0;
  let extraScale = 1;
  if (target.captured) {
    const p = Math.min(1, target.captureAnim || 0);
    liftY = -46 * p * s;
    extraScale = 1 + 0.22 * Math.sin(p * Math.PI);
    ctx.globalAlpha *= (1 - p);
  }

  // 以奖品底部接触点为支点施加真实受击摇晃倾角 (hitTilt)
  ctx.save();
  ctx.translate(topProj.x, topProj.y + liftY);
  if (target.hitTilt) {
    ctx.rotate(target.hitTilt);
  }
  drawPrizeArtwork(ctx, target.prizeId, 0, 0, artBaseScale * extraScale, timeSec, {
    phase: target.phase || 0
  });
  ctx.restore();

  // 透明亚克力玻璃防尘保护罩
  if ((target.shieldHp || 0) > 0 && !target.captured) {
    const domeW = (target.bodyRadius + 5.5) * s * pf;
    const domeH = (target.height + 6) * s * pf;
    const domeGrad = ctx.createLinearGradient(topProj.x - domeW, topProj.y - domeH, topProj.x + domeW, topProj.y);
    domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    domeGrad.addColorStop(0.45, 'rgba(220, 242, 255, 0.14)');
    domeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.28)');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.moveTo(topProj.x - domeW, topProj.y);
    ctx.lineTo(topProj.x - domeW, topProj.y - domeH * 0.55);
    ctx.arc(topProj.x, topProj.y - domeH * 0.55, domeW, Math.PI, 0);
    ctx.lineTo(topProj.x + domeW, topProj.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 252, 240, 0.72)';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.arc(topProj.x, topProj.y - domeH * 0.55, domeW * 0.76, Math.PI * 1.12, Math.PI * 1.48);
    ctx.stroke();
  }

  ctx.restore();

  // 在奖品主体绘制完毕后，叠画正在穿套该奖品的套圈「前半环 (0..π)」
  for (const r of sortedRings) {
    drawRingHalf(ctx, r, 'front', timeSec);
  }

  // 地摊黄纸红字分值小贴签（皮影虚影态同步半透明）
  if (!target.captured) {
    ctx.save();
    ctx.globalAlpha = ghostAlpha;
    const labelY = topProj.y + 15 * s;
    const scoreVal = target.baseScore * (target.pedestalMultiplier || 1);
    const txt = target.isHazard ? `${scoreVal}` : `+${scoreVal}`;
    ctx.font = `bold ${Math.max(10, Math.round(12.2 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = target.isHazard ? 'rgba(68, 18, 16, 0.9)' : 'rgba(250, 236, 198, 0.94)';
    drawRoundedRect(ctx, topProj.x - 21 * s, labelY - 7 * s, 42 * s, 14 * s, 3.2 * s);
    ctx.fill();
    ctx.strokeStyle = target.isHazard ? '#E03131' : '#B07D3C';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = target.isHazard ? '#FFD8D8' : (target.pedestalMultiplier > 1 ? '#B81D1D' : '#4A2511');
    ctx.fillText(txt, topProj.x, labelY);
    ctx.restore();
  }
}

/**
 * 绘制独立飞行中、弹跳平躺或待发射的 3D 管状套圈与流光残影
 */
function drawRing25D(ctx, ring, timeSec, screenOverride = null) {
  const skin = getSkinById(ring.skinId);

  // 1. 仅在空中高速飞行阶段绘制柔和气流轨迹残影
  if (ring.state === 'flying' && ring.trail && ring.trail.length > 1) {
    for (let i = 0; i < ring.trail.length; i++) {
      const pt = ring.trail[i];
      const ratio = (i + 1) / ring.trail.length;
      const color = skin.trailColors[i % skin.trailColors.length];
      ctx.save();
      ctx.globalAlpha = ratio * 0.24;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, 3.2 * pt.scale * ratio);
      ctx.beginPath();
      ctx.ellipse(
        pt.x,
        pt.y,
        ring.innerRadius * pt.scale * (0.72 + 0.28 * ratio),
        ring.innerRadius * pt.scale * 0.40 * (0.72 + 0.28 * ratio),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. 绘制贴合阶梯台面的中空圆环投影
  if (!screenOverride && ring.state !== 'ready') {
    drawRingShadow(ctx, ring);
  }

  // 3. 绘制完整 3D 圆环管体
  drawRingHalf(ctx, ring, 'full', timeSec, screenOverride);
}

// ---- [render/uiRenderer.js] ----
function roundRectPath(ctx, x, y, w, h, r = 12) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 绘制中国古镇景区步行街暮色夜景：青砖黛瓦马头墙、飞檐翘角、暖光木格花窗与随风摆动的店铺布幌（自适应全视口宽度）
 */
function drawNightMarketBackground(ctx, timeSec, effects, feverActive = false, wind = 0, viewWidth = 450) {
  const cx = viewWidth * 0.5;

  // 1. 暮色靛蓝夜空过渡至人间烟火暖琥珀街灯底色
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#162030');
  sky.addColorStop(0.26, feverActive ? '#3D1E1E' : '#26232B');
  sky.addColorStop(0.48, '#3B281D');
  sky.addColorStop(1, '#181A20');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewWidth, 800);

  // 2. 远景老街暖黄街灯烟火光晕
  const streetGlow = ctx.createRadialGradient(cx, 195, 16, cx, 195, Math.max(220, viewWidth * 0.52));
  streetGlow.addColorStop(0, feverActive ? 'rgba(242, 140, 60, 0.34)' : 'rgba(255, 198, 112, 0.25)');
  streetGlow.addColorStop(0.6, 'rgba(217, 92, 48, 0.10)');
  streetGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = streetGlow;
  ctx.fillRect(0, 20, viewWidth, 340);

  ctx.save();

  // 3. 左侧古镇商铺剪影（上移紧凑化，让出广阔套圈摊位视野）
  ctx.fillStyle = '#1B1D26';
  ctx.beginPath();
  ctx.moveTo(0, 84);
  ctx.lineTo(40, 84);
  ctx.lineTo(40, 96);
  ctx.lineTo(74, 96);
  ctx.lineTo(74, 110);
  ctx.quadraticCurveTo(106, 108, 126, 98);
  ctx.lineTo(114, 116);
  ctx.lineTo(114, 204);
  ctx.lineTo(0, 204);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  [[16, 122], [52, 126]].forEach(([wx, wy]) => {
    ctx.fillStyle = 'rgba(255, 206, 120, 0.78)';
    ctx.fillRect(wx, wy, 22, 26);
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(wx, wy, 22, 26);
    ctx.beginPath();
    ctx.moveTo(wx + 11, wy);
    ctx.lineTo(wx + 11, wy + 26);
    ctx.moveTo(wx, wy + 13);
    ctx.lineTo(wx + 22, wy + 13);
    ctx.stroke();
  });

  // 右侧古镇商铺剪影（紧贴右视口边缘自适应）
  const rw = viewWidth;
  ctx.fillStyle = '#1B1D26';
  ctx.beginPath();
  ctx.moveTo(rw, 88);
  ctx.lineTo(rw - 52, 88);
  ctx.quadraticCurveTo(rw - 92, 104, rw - 126, 96);
  ctx.lineTo(rw - 114, 115);
  ctx.lineTo(rw - 114, 204);
  ctx.lineTo(rw, 204);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  [[rw - 92, 124], [rw - 52, 120]].forEach(([wx, wy]) => {
    ctx.fillStyle = 'rgba(255, 206, 120, 0.75)';
    ctx.fillRect(wx, wy, 22, 26);
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(wx, wy, 22, 26);
    ctx.beginPath();
    ctx.moveTo(wx + 11, wy);
    ctx.lineTo(wx + 11, wy + 26);
    ctx.moveTo(wx, wy + 13);
    ctx.lineTo(wx + 22, wy + 13);
    ctx.stroke();
  });

  // 街边两侧斜挑木杆与竖挂老字号布幌（下摆随实时巷风左右偏摆！）
  const bannerSway = Math.max(-14, Math.min(14, wind * 5.2 + Math.sin(timeSec * 2.8) * 1.4));
  const banners = [
    { x: 84, y: 118, text: '冰糖葫芦', bg: '#B8252A', leftSide: true },
    { x: rw - 84, y: 118, text: '桂花米糕', bg: '#2B5982', leftSide: false }
  ];
  banners.forEach((b) => {
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.leftSide ? b.x - 15 : b.x + 15, b.y);
    ctx.lineTo(b.x + (b.leftSide ? 9 : -9), b.y);
    ctx.stroke();

    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.moveTo(b.x - 8.5, b.y);
    ctx.lineTo(b.x + 8.5, b.y);
    ctx.lineTo(b.x + 8.5 + bannerSway, b.y + 46);
    ctx.lineTo(b.x + bannerSway, b.y + 41);
    ctx.lineTo(b.x - 8.5 + bannerSway, b.y + 46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFF6E5';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    for (let c = 0; c < b.text.length; c++) {
      const ratio = (c + 0.6) / b.text.length;
      ctx.fillText(b.text[c], b.x + bannerSway * ratio, b.y + 9 + c * 9);
    }
  });

  if (effects) {
    effects.renderBackdropLanterns(ctx, timeSec, viewWidth);
  }
  ctx.restore();
}

/**
 * 绘制横跨古街上空的喜庆大红圆灯笼与暖黄钨丝灯泡串（自适应全宽并上移避让大尺寸展台）
 */
function drawMarketCanopyAndLights(ctx, timeSec, { wind = 0, topY = 66, viewWidth = 450 } = {}) {
  ctx.save();

  const poleGrad = ctx.createLinearGradient(10, 0, 22, 0);
  poleGrad.addColorStop(0, '#2B150C');
  poleGrad.addColorStop(0.5, '#63351F');
  poleGrad.addColorStop(1, '#210F08');
  ctx.fillStyle = poleGrad;
  ctx.fillRect(10, topY + 2, 9, 136);
  ctx.fillRect(viewWidth - 19, topY + 2, 9, 136);

  const cordSway = Math.sin(timeSec * 2.1) * 1.5 + wind * 1.8;
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(14, topY + 8);
  ctx.quadraticCurveTo(viewWidth * 0.5 + cordSway, topY + 32, viewWidth - 14, topY + 8);
  ctx.stroke();

  const totalNodes = 9;
  const spanW = viewWidth - 48;
  for (let i = 0; i < totalNodes; i++) {
    const u = (i + 0.5) / totalNodes;
    const bx = 24 + u * spanW + cordSway * Math.sin(u * Math.PI);
    const sag = 4 * u * (1 - u);
    const wireY = topY + 8 + sag * 24;
    const isRedLantern = i % 2 === 1;

    if (isRedLantern) {
      const flutter = Math.sin(timeSec * (4.2 + Math.abs(wind) * 1.8) + i * 1.3) * (1.2 + Math.abs(wind) * 1.1);
      const tasselDx = Math.max(-22, Math.min(22, wind * 8.2 + flutter));
      const bodyShiftX = tasselDx * 0.25;
      const lx = bx + bodyShiftX;
      const ly = wireY + 13;

      const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
      halo.addColorStop(0, 'rgba(255, 160, 72, 0.36)');
      halo.addColorStop(1, 'rgba(217, 56, 41, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(lx, ly, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#2B150C';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(bx, wireY);
      ctx.lineTo(lx, ly - 10);
      ctx.stroke();

      const lanG = ctx.createRadialGradient(lx - 3, ly - 2, 2, lx, ly, 13.5);
      lanG.addColorStop(0, '#FFE082');
      lanG.addColorStop(0.38, '#E63329');
      lanG.addColorStop(1, '#8C1414');
      ctx.fillStyle = lanG;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 12.8, 10.5, bodyShiftX * 0.02, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(110, 14, 14, 0.48)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 6.0, 10.2, bodyShiftX * 0.02, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(lx - 5, ly - 11.4, 10, 2.4);
      ctx.fillRect(lx - 5, ly + 9.2, 10, 2.4);

      const tx0 = lx;
      const ty0 = ly + 11.6;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.6;
      [-2.0, 0, 2.0].forEach((spread, sIdx) => {
        ctx.beginPath();
        ctx.moveTo(tx0 + spread * 0.4, ty0);
        ctx.quadraticCurveTo(
          tx0 + tasselDx * 0.55,
          ty0 + 9,
          tx0 + tasselDx + spread + (sIdx - 1) * 0.5,
          ty0 + 18 - Math.abs(tasselDx) * 0.16
        );
        ctx.stroke();
      });
    } else {
      const flicker = 0.93 + 0.07 * Math.sin(timeSec * 5 + i * 1.9);
      const halo = ctx.createRadialGradient(bx, wireY + 5, 1, bx, wireY + 5, 21 * flicker);
      halo.addColorStop(0, 'rgba(255, 230, 150, 0.38)');
      halo.addColorStop(1, 'rgba(255, 180, 70, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, wireY + 5, 21 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#231F20';
      ctx.fillRect(bx - 1.8, wireY - 1, 3.6, 3.4);
      ctx.fillStyle = '#FFF6D6';
      ctx.beginPath();
      ctx.ellipse(bx, wireY + 5.5, 3.2, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 绘制写实红泥实心砖块（用于压住地摊防滑毯四角与边缘防风卷边）
 */
function drawClayBrick(ctx, xWorld, yWorld, zWorld) {
  const p = projectWorldToScreen(xWorld, yWorld, zWorld);
  const s = p.scale;
  const bw = 20 * s;
  const bh = 7.5 * s;
  const depth = 5.5 * s;

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(p.x - bw * 0.52, p.y - depth * 0.2, bw * 1.08, bh + 2.5 * s);

  ctx.fillStyle = '#B84B31';
  ctx.beginPath();
  ctx.moveTo(p.x - bw * 0.48, p.y - bh - depth);
  ctx.lineTo(p.x + bw * 0.52, p.y - bh - depth);
  ctx.lineTo(p.x + bw * 0.48, p.y - bh);
  ctx.lineTo(p.x - bw * 0.52, p.y - bh);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8C331E';
  ctx.fillRect(p.x - bw * 0.52, p.y - bh, bw, bh);
  ctx.strokeStyle = 'rgba(54, 16, 8, 0.65)';
  ctx.lineWidth = 0.9 * s;
  ctx.strokeRect(p.x - bw * 0.52, p.y - bh, bw, bh);
  ctx.restore();
}

/**
 * 绘制中国景区古街青石板路面 + 红白蓝防潮油布底垫 + 红砖压边墨绿/红绸三层大视野套圈地摊
 */
function drawPerspectiveStage(ctx, timeSec, { feverActive = false, hasConveyor = false, viewWidth = 450 } = {}) {
  const cx = viewWidth * 0.5;
  const widthFactor = viewWidth / 450;
  const matHalfW = Math.round(182 * Math.pow(widthFactor, 0.55));
  const tarpHalfW = matHalfW + 10;

  ctx.save();

  // 0. 全幅古街青石板铺装地面
  const alleyHorizonY = 190;
  const stoneGrad = ctx.createLinearGradient(0, alleyHorizonY, 0, 800);
  stoneGrad.addColorStop(0, '#262930');
  stoneGrad.addColorStop(0.45, '#20242B');
  stoneGrad.addColorStop(1, '#14171D');
  ctx.fillStyle = stoneGrad;
  ctx.fillRect(0, alleyHorizonY, viewWidth, 800 - alleyHorizonY);

  // 青石板透视纵横砖缝纹路
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.48)';
  ctx.lineWidth = 1.1;
  const slabRows = [210, 240, 278, 326, 386, 458, 544, 642, 742];
  slabRows.forEach((ry, rIdx) => {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(viewWidth, ry);
    ctx.stroke();

    const nextY = slabRows[rIdx + 1] || 800;
    const stagger = (rIdx % 2) * 34;
    for (let sx = -60 + stagger; sx <= viewWidth + 80; sx += 72) {
      const topX = cx + (sx - cx) * ((ry - 120) / 640);
      const botX = cx + (sx - cx) * ((nextY - 120) / 640);
      ctx.beginPath();
      ctx.moveTo(topX, ry);
      ctx.lineTo(botX, nextY);
      ctx.stroke();
    }
  });

  // 1. 底层铺地的经典「红白蓝三色编织防潮油布」露边
  const tarpFL = projectWorldToScreen(-tarpHalfW, -2, 0.13);
  const tarpFR = projectWorldToScreen(tarpHalfW, -2, 0.13);
  const tarpBL = projectWorldToScreen(-tarpHalfW, 0, 0.99);
  const tarpBR = projectWorldToScreen(tarpHalfW, 0, 0.99);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tarpBL.x, tarpBL.y);
  ctx.lineTo(tarpBR.x, tarpBR.y);
  ctx.lineTo(tarpFR.x, tarpFR.y);
  ctx.lineTo(tarpFL.x, tarpFL.y);
  ctx.closePath();
  ctx.clip();
  const stripeColors = ['#1D4E89', '#F2EFE9', '#B8252A'];
  const stripeCount = Math.ceil((tarpFR.x - tarpFL.x + 40) / 15);
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = stripeColors[i % 3];
    ctx.fillRect(tarpFL.x - 12 + i * 15, tarpBL.y - 12, 15, tarpFL.y - tarpBL.y + 24);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(15, 15, 18, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 2. 摊位后排折叠木架背板与手写风红黄招揽横幅
  const backBotL = projectWorldToScreen(-matHalfW, 36, 0.98);
  const backBotR = projectWorldToScreen(matHalfW, 36, 0.98);
  const backTopL = projectWorldToScreen(-matHalfW, 66, 0.98);
  const backTopR = projectWorldToScreen(matHalfW, 66, 0.98);

  ctx.fillStyle = '#7A161B';
  ctx.beginPath();
  ctx.moveTo(backTopL.x, backTopL.y);
  ctx.lineTo(backTopR.x, backTopR.y);
  ctx.lineTo(backBotR.x, backBotR.y);
  ctx.lineTo(backBotL.x, backBotL.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#F2B84B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#A61B20';
  roundRectPath(ctx, cx - 102, backTopL.y - 21, 204, 20, 4);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#FFE8A3';
  ctx.font = 'bold 11.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦ 老街民俗套圈摊 · 套中即拿走 ✦', cx, backTopL.y - 11);

  // 3. 从后往前绘制三层大尺寸地摊台面（后排红绸高桌 / 中排周转箱绿毡 / 前排平铺墨绿地毯）
  const tiersReversed = [...BOOTH_STEPS].reverse();
  const prevHeights = { 3: 18, 2: 0, 1: -5 };

  tiersReversed.forEach((step) => {
    const hTop = step.height;
    const hBot = prevHeights[step.tier];
    const farL = projectWorldToScreen(-matHalfW, hTop, step.zEnd);
    const farR = projectWorldToScreen(matHalfW, hTop, step.zEnd);
    const nearL = projectWorldToScreen(-matHalfW, hTop, step.zStart);
    const nearR = projectWorldToScreen(matHalfW, hTop, step.zStart);
    const riserBotL = projectWorldToScreen(-matHalfW, hBot, step.zStart);
    const riserBotR = projectWorldToScreen(matHalfW, hBot, step.zStart);

    const clothGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    if (step.tier === 3 || feverActive) {
      clothGrad.addColorStop(0, '#5E1116');
      clothGrad.addColorStop(0.4, '#8E1D24');
      clothGrad.addColorStop(1, '#73151B');
    } else {
      clothGrad.addColorStop(0, '#173628');
      clothGrad.addColorStop(0.35, '#234F3A');
      clothGrad.addColorStop(0.8, '#285942');
      clothGrad.addColorStop(1, '#1B3E2E');
    }
    ctx.fillStyle = clothGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    const warmPool = ctx.createRadialGradient(
      cx,
      (farL.y + nearL.y) * 0.5,
      8,
      cx,
      (farL.y + nearL.y) * 0.5,
      (nearR.x - nearL.x) * 0.48
    );
    warmPool.addColorStop(0, 'rgba(255, 214, 132, 0.14)');
    warmPool.addColorStop(1, 'rgba(255, 214, 132, 0)');
    ctx.fillStyle = warmPool;
    ctx.fill();

    if (hasConveyor) {
      const trackZ = step.tier === 3 ? 0.78 : step.tier === 2 ? 0.54 : 0.28;
      const tl = projectWorldToScreen(-158, hTop, trackZ);
      const tr = projectWorldToScreen(158, hTop, trackZ);
      ctx.strokeStyle = 'rgba(18, 14, 10, 0.72)';
      ctx.lineWidth = 4.6 * tl.scale;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(230, 190, 110, 0.55)';
      ctx.lineWidth = 1.4 * tl.scale;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -timeSec * 24;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const riserGrad = ctx.createLinearGradient(0, nearL.y, 0, riserBotL.y);
    if (step.tier === 3) {
      riserGrad.addColorStop(0, '#6E1218');
      riserGrad.addColorStop(1, '#3B080C');
    } else if (step.tier === 2) {
      riserGrad.addColorStop(0, '#6E4526');
      riserGrad.addColorStop(0.5, '#4F3019');
      riserGrad.addColorStop(1, '#29170B');
    } else {
      riserGrad.addColorStop(0, '#163325');
      riserGrad.addColorStop(1, '#0C1C14');
    }
    ctx.fillStyle = riserGrad;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(riserBotR.x, riserBotR.y);
    ctx.lineTo(riserBotL.x, riserBotL.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = step.tier === 3 ? '#F2B84B' : step.tier === 2 ? '#8C5A32' : 'rgba(235, 224, 190, 0.45)';
    ctx.lineWidth = step.tier === 1 ? 1.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.stroke();
  });

  // 4. 地垫四角与两侧压边的写实红泥砖头
  const brickSideX = matHalfW - 9;
  drawClayBrick(ctx, -brickSideX, 0, 0.37);
  drawClayBrick(ctx, brickSideX, 0, 0.37);
  drawClayBrick(ctx, -brickSideX, 0, 0.16);
  drawClayBrick(ctx, brickSideX, 0, 0.16);
  drawClayBrick(ctx, -Math.round(matHalfW * 0.58), 0, 0.145);
  drawClayBrick(ctx, Math.round(matHalfW * 0.58), 0, 0.145);

  // 5. 左前角古风红木描金招幌小木牌（「民俗套圈 · 套中带走」）
  const signX = Math.max(38, tarpFL.x + 24);
  const signY = Math.min(626, tarpFL.y - 16);
  ctx.save();
  ctx.translate(signX, signY);
  ctx.rotate(-0.05);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(-20, 14, 44, 6);
  const plaqueG = ctx.createLinearGradient(-21, -22, 21, 16);
  plaqueG.addColorStop(0, '#8C1D22');
  plaqueG.addColorStop(0.5, '#6B1317');
  plaqueG.addColorStop(1, '#420A0D');
  ctx.fillStyle = plaqueG;
  roundRectPath(ctx, -21, -22, 42, 38, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#F2B84B';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#FFE49E';
  ctx.font = 'bold 7.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🏮 民俗套圈', 0, -10);
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-14, -3);
  ctx.lineTo(14, -3);
  ctx.stroke();
  ctx.fillStyle = '#FFF6E5';
  ctx.font = 'bold 7px sans-serif';
  ctx.fillText('套中带走', 0, 7);
  ctx.restore();

  // 6. 青石板地面紧贴前沿贴着的黄黑警示「起投线」胶带（下移至 y=648 把空间留给摊位！）
  const lineY = 648;
  const lineH = 11;
  ctx.save();
  roundRectPath(ctx, 18, lineY, viewWidth - 36, lineH, 2.5);
  ctx.clip();
  ctx.fillStyle = '#F5CA44';
  ctx.fillRect(18, lineY, viewWidth - 36, lineH);
  ctx.fillStyle = '#241E1C';
  for (let sx = 6; sx < viewWidth; sx += 24) {
    ctx.beginPath();
    ctx.moveTo(sx, lineY + lineH);
    ctx.lineTo(sx + 11, lineY + lineH);
    ctx.lineTo(sx + 20, lineY);
    ctx.lineTo(sx + 9, lineY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.5)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 18, lineY, viewWidth - 36, lineH, 2.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(28, 18, 12, 0.94)';
  roundRectPath(ctx, cx - 110, lineY - 1, 220, lineH + 2, 3.5);
  ctx.fill();
  ctx.fillStyle = '#FFE49E';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠ 起投线 · 脚尖勿越线 · 套中即拿走 ⚠', cx, lineY + lineH * 0.5);

  ctx.restore();
}

/**
 * 绘制右下角竹编套圈筐（自适应视口右边距，紧凑置于起投区右侧）
 */
function drawBambooRingBasket(ctx, ringsLeft, skinId, timeSec, viewWidth = 450) {
  const cx = viewWidth - 54;
  const cy = 702;
  const rx = 35;
  const ry = 13.5;
  const spareCount = Math.max(0, ringsLeft - 1);
  const visibleStack = Math.min(9, spareCount);

  ctx.save();

  // 地面暗影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24, rx * 1.06, ry * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();

  // 竹筐后半口内部深色筐底
  ctx.fillStyle = '#3B210E';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 筐口后沿编织圈
  ctx.strokeStyle = '#A86E3B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // 筐内实时叠放的备用套圈（随 ringsLeft 减少逐个见底）
  for (let i = 0; i < visibleStack; i++) {
    const offsetX = ((i % 3) - 1) * 4.2;
    const offsetY = 6 - i * 2.4;
    const tilt = ((i % 2 === 0 ? 1 : -1) * 0.14) + (i % 3) * 0.04;
    drawRingHalf(
      ctx,
      {
        innerRadius: 21,
        skinId,
        pitch: 0.05,
        roll: tilt,
        spinPhase: i * 0.8,
        state: 'ready'
      },
      'full',
      timeSec,
      { x: cx + offsetX, y: cy + offsetY, scale: 0.72 }
    );
  }

  // 竹编筐前半外壁（遮挡筐内套圈下半截，形成真实装筐体积）
  const basketGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + 28);
  basketGrad.addColorStop(0, '#8A5426');
  basketGrad.addColorStop(0.35, '#D49A64');
  basketGrad.addColorStop(0.7, '#B87B44');
  basketGrad.addColorStop(1, '#6E3F19');
  ctx.fillStyle = basketGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx * 0.82, cy + 24);
  ctx.quadraticCurveTo(cx, cy + 34, cx + rx * 0.82, cy + 24);
  ctx.closePath();
  ctx.fill();

  // 竹篾斜向编织纹理线
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(72, 36, 10, 0.42)';
  ctx.lineWidth = 1.4;
  for (let wx = cx - 44; wx <= cx + 44; wx += 9) {
    ctx.beginPath();
    ctx.moveTo(wx, cy - 2);
    ctx.lineTo(wx + 14, cy + 32);
    ctx.moveTo(wx + 14, cy - 2);
    ctx.lineTo(wx, cy + 32);
    ctx.stroke();
  }
  ctx.restore();

  // 竹筐前唇加厚编织包边
  ctx.strokeStyle = '#E8B882';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#6E3F19';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 筐旁摆着地摊老板标志性的红白扩音小喇叭（大声公）
  ctx.save();
  ctx.translate(cx - 48, cy + 20);
  ctx.rotate(-0.22);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F8F9FA';
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(8, -9);
  ctx.lineTo(8, 5);
  ctx.lineTo(-7, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D93829';
  ctx.fillRect(-10, -3.5, 4, 6);
  ctx.beginPath();
  ctx.ellipse(8, -2, 2.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-5, 2, 3.2, 6);
  ctx.restore();

  // 筐身木质小铭牌
  ctx.fillStyle = 'rgba(26, 14, 8, 0.92)';
  roundRectPath(ctx, cx - 24, cy + 12, 48, 15, 4);
  ctx.fill();
  ctx.strokeStyle = '#E8B882';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`竹筐 ×${spareCount}`, cx, cy + 19.5);

  ctx.restore();
}

/**
 * 绘制第一人称右手握圈、跟手拉动瞄准、向前抖腕出手与从竹筐抽圈上膛动画
 */
function drawFirstPersonHandAndRing(ctx, game, timeSec) {
  const { state, store, viewport } = game;
  if (state.settlement) return;

  const vw = viewport ? viewport.width : 450;
  const centerX = vw * 0.5;
  const baseHandY = 696;
  const basketX = vw - 58;
  const anim = state.handAnim || { phase: 'ready', timer: 0 };
  const feverActive = state.feverTimer > 0;

  // 1. 刚出手后的「向前抖腕跟随 (Wrist Flick Follow-Through)」姿态
  if (anim.phase === 'follow_through') {
    const p = Math.min(1, anim.timer / 0.24);
    const flickLift = Math.sin(p * Math.PI * 0.85) * 26;
    const hx = (anim.releaseX || centerX) + (anim.flickDirX || 0) * 18 * p;
    const hy = (anim.releaseY || baseHandY) - flickLift;

    ctx.save();
    ctx.translate(hx + 28, hy + 18);
    ctx.rotate(-0.18 + (anim.flickDirX || 0) * 0.22);

    // 小臂与国潮霓虹护腕
    const armG = ctx.createLinearGradient(-16, 10, 22, 75);
    armG.addColorStop(0, '#F0BE9A');
    armG.addColorStop(1, '#C5875E');
    ctx.fillStyle = armG;
    roundRectPath(ctx, -12, 16, 30, 68, 12);
    ctx.fill();

    // 舒展前甩的手掌与张开的食指/中指/拇指（表现套圈刚从指尖旋出）
    ctx.fillStyle = '#E6AF88';
    ctx.beginPath();
    ctx.ellipse(2, 6, 17, 19, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 前伸张开的手指
    const fingerAngles = [-0.42, -0.16, 0.08, 0.28];
    fingerAngles.forEach((fa, idx) => {
      ctx.save();
      ctx.translate(-6 + idx * 6.5, -8);
      ctx.rotate(fa);
      ctx.fillStyle = idx === 0 ? '#F2C3A0' : '#E2A880';
      roundRectPath(ctx, -4, -22, 8, 24, 4);
      ctx.fill();
      ctx.restore();
    });

    // 护腕袖口
    ctx.fillStyle = '#1B1638';
    roundRectPath(ctx, -15, 42, 36, 18, 6);
    ctx.fill();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (state.ringsLeft <= 0) return;

  // 2. 计算当前手中套圈与右手的实时屏幕坐标及三维倾角
  let hx = centerX + Math.sin(timeSec * 2.2) * 3.2;
  let hy = baseHandY + Math.cos(timeSec * 2.7) * 2.0;
  let heldPitch = -0.15;
  let heldRoll = 0.04;
  let ringScale = 1.0;

  if (anim.phase === 'reload') {
    // 从右侧竹编套圈筐平滑抽出一枚新圈回到起投位
    const p = Math.min(1, anim.timer / 0.28);
    const ease = 1 - Math.pow(1 - p, 3);
    hx = basketX + (centerX - basketX) * ease;
    hy = 704 + (baseHandY - 704) * ease - Math.sin(p * Math.PI) * 16;
    heldRoll = (1 - ease) * 0.36;
    heldPitch = -0.10 - 0.05 * ease;
    ringScale = 0.76 + 0.24 * ease;
  } else if (state.aiming && state.aimStart && state.aimCurrent) {
    const pose = game.getAimHandPose();
    hx = pose.screenX;
    hy = pose.screenY;
    heldPitch = pose.pitch;
    heldRoll = pose.roll;
  }

  const giant = Boolean(state.activeItemFlags.giant_ring);
  const innerR = BASE_RING_INNER_RADIUS * (giant ? 1.45 : 1);
  const rx = innerR * ringScale * 1.06;
  const gripX = hx + rx * 0.78;
  const gripY = hy + 10;

  // 第 A 层：绘制托在套圈下方的右手手腕、手掌与后三根托指
  ctx.save();
  ctx.translate(gripX, gripY);
  ctx.rotate(heldRoll * 0.65 - 0.12);

  // 小臂延伸至屏幕底边
  const armGrad = ctx.createLinearGradient(-14, 14, 24, 95);
  armGrad.addColorStop(0, '#F1C19E');
  armGrad.addColorStop(0.6, '#DC9D72');
  armGrad.addColorStop(1, '#B3724A');
  ctx.fillStyle = armGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 14);
  ctx.lineTo(22, 12);
  ctx.lineTo(36, 110);
  ctx.lineTo(-2, 110);
  ctx.closePath();
  ctx.fill();

  // 国潮赛博夜市编织护腕
  ctx.fillStyle = '#1D163B';
  roundRectPath(ctx, -12, 36, 38, 18, 6);
  ctx.fill();
  ctx.strokeStyle = feverActive ? '#FF2A85' : '#FFD166';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 掌心与托在环底的弯曲手指（食指、中指、无名指）
  ctx.fillStyle = '#E0A176';
  ctx.beginPath();
  ctx.ellipse(4, 6, 17, 16, -0.2, 0, Math.PI * 2);
  ctx.fill();

  [-10, -4, 2].forEach((fy, idx) => {
    ctx.fillStyle = idx === 0 ? '#CE8C61' : '#C27F55';
    roundRectPath(ctx, -20 + idx * 2, fy - 6, 20, 8.5, 4);
    ctx.fill();
  });
  ctx.restore();

  // 第 B 层：绘制捏在手中的 3D 管体套圈
  const launchRing = {
    x: 0,
    y: 26,
    z: 0,
    vx: 0,
    innerRadius: innerR,
    skinId: store.profile.equippedSkin,
    magnetRing: state.activeItemFlags.magnet_ring,
    feverActive,
    pitch: heldPitch,
    roll: heldRoll,
    spinPhase: 0.35,
    state: 'ready',
    trail: []
  };
  drawRing25D(ctx, launchRing, timeSec, { x: hx, y: hy, scale: ringScale });

  // 第 C 层：叠画扣在套圈前上缘的大拇指与指甲高光（形成真实前后夹持遮挡！）
  ctx.save();
  ctx.translate(gripX, gripY);
  ctx.rotate(heldRoll * 0.65 - 0.12);

  const thumbGrad = ctx.createLinearGradient(-22, -10, 6, 6);
  thumbGrad.addColorStop(0, '#FAD1B2');
  thumbGrad.addColorStop(0.65, '#E9AE85');
  thumbGrad.addColorStop(1, '#C98960');
  ctx.fillStyle = thumbGrad;
  ctx.strokeStyle = 'rgba(130, 72, 40, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-8, -3, 14, 6.2, -0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 拇指指甲微光
  ctx.fillStyle = 'rgba(255, 242, 232, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-16.5, -5.2, 3.8, 2.7, -0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 第 D 层：按当前难度分级显示「力度蓄力条 / 出手方向箭头 / 呼吸甜区环」
  if (state.aiming && state.aimParams && state.aimParams.valid) {
    const vis = getAimAssistVisibility(store.profile.difficulty, {
      laserSight: state.activeItemFlags.laser_sight,
      feverActive
    });
    const rq = computeReleaseQuality(state.chargeTimer);
    const power = state.aimParams.power || 0;
    const pose = game.getAimHandPose();

    ctx.save();

    // D1. 出手水平方向短箭头（简单与一般模式显示；困难模式彻底隐藏，仅开定风镜时微显）
    if (vis.showDirectionArrow) {
      const horizAngle = Math.atan2((state.aimParams.aimX - pose.worldX) * 0.56, 98);
      const arrowLen = 46 + power * 18;
      const startX = hx;
      const startY = hy - 14;
      const endX = startX + Math.sin(horizAngle) * arrowLen;
      const endY = startY - Math.cos(horizAngle) * arrowLen;

      ctx.strokeStyle = '#FFE49E';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // 箭头三角尖端
      ctx.save();
      ctx.translate(endX, endY);
      ctx.rotate(horizAngle);
      ctx.fillStyle = '#F2B84B';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(-5.5, 4);
      ctx.lineTo(5.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // D2. 竖向竹木刻度「蓄力力度条 (Power Gauge)」（三档难度均显示，作为盲狙核心远近凭据！）
    if (vis.showPowerBar) {
      const barX = hx > 125 ? hx - 68 : hx + 56;
      const barY = Math.max(682, Math.min(688, hy - 26));
      const barW = 11;
      const barH = 54;

      ctx.fillStyle = 'rgba(26, 16, 11, 0.92)';
      roundRectPath(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 6);
      ctx.fill();
      ctx.strokeStyle = '#D49B54';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const fillH = Math.max(4, Math.round(barH * power));
      const pGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
      pGrad.addColorStop(0, '#3D9970');
      pGrad.addColorStop(0.55, '#F2B84B');
      pGrad.addColorStop(1, '#D93829');
      ctx.fillStyle = pGrad;
      roundRectPath(ctx, barX, barY + barH - fillH, barW, fillH, 4);
      ctx.fill();

      // 前/中/后三排经验刻度横线（不给落点圈，靠力度刻度练手感）
      ctx.strokeStyle = 'rgba(255, 246, 229, 0.55)';
      ctx.lineWidth = 1;
      [0.33, 0.66].forEach((mark) => {
        const my = barY + barH * (1 - mark);
        ctx.beginPath();
        ctx.moveTo(barX, my);
        ctx.lineTo(barX + barW, my);
        ctx.stroke();
      });

      // 力度百分比小牌
      ctx.fillStyle = 'rgba(26, 16, 11, 0.9)';
      roundRectPath(ctx, barX - 20, barY - 20, 52, 15, 4);
      ctx.fill();
      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`力度 ${Math.round(power * 100)}%`, barX + 5.5, barY - 12.5);
    }

    // D3. 呼吸缩圈甜区提示（简单与一般模式显示；困难模式隐藏，凭纯手感盲按）
    if (vis.showSweetSpotRing) {
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 44, 21, heldRoll, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rq.isPerfect ? '#FFD43B' : '#FFF3D6';
      ctx.lineWidth = rq.isPerfect ? 3.0 : 1.8;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 44 * rq.ringFactor, 21 * rq.ringFactor, heldRoll, 0, Math.PI * 2);
      ctx.stroke();

      if (rq.isPerfect) {
        ctx.fillStyle = 'rgba(34, 18, 12, 0.9)';
        roundRectPath(ctx, hx - 64, hy + 24, 128, 17, 5);
        ctx.fill();
        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦ 绝佳抖腕时机! ✦', hx, hy + 32.5);
      }
    }

    ctx.restore();
  } else if (state.throwsCount === 0 && anim.phase === 'ready') {
    const diffCfg = getDifficultyConfig(store.profile.difficulty);
    ctx.save();
    ctx.fillStyle = 'rgba(32, 19, 13, 0.88)';
    roundRectPath(ctx, centerX - 160, 662, 320, 17, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 190, 0.95)';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const guideTxt = diffCfg.id === 'hard'
      ? '🏮 困难盲狙：观灯穗辨风 · 凭手腕朝向与力度条甩圈'
      : diffCfg.id === 'normal'
        ? '👆 一般模式：看方向箭头与力度条估远近 · 快甩或拉弓出手'
        : '👆 简单模式：按住套圈向前快甩或拖拽瞄准圈松手投掷';
    ctx.fillText(guideTxt, centerX, 670.5);
    ctx.restore();
  }
}
class CanvasUIRenderer {
  constructor() {
    this.hitRegions = [];
    this.regionOffsetX = 0;
  }

  clearRegions() {
    this.hitRegions = [];
    this.regionOffsetX = 0;
  }

  addRegion(id, x, y, w, h, meta = {}) {
    this.hitRegions.push({ id, x: x + this.regionOffsetX, y, w, h, ...meta });
  }

  withCenteredPanel(ctx, viewWidth, fn) {
    const offsetX = Math.max(0, Math.round((viewWidth - 450) * 0.5));
    ctx.save();
    ctx.translate(offsetX, 0);
    const prev = this.regionOffsetX;
    this.regionOffsetX = prev + offsetX;
    try {
      fn(offsetX);
    } finally {
      this.regionOffsetX = prev;
      ctx.restore();
    }
  }

  findRegionAt(x, y) {
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  drawNeonButton(ctx, { id, x, y, w, h, label, sublabel = '', primary = false, accent = '#F2B84B', timeSec = 0 }) {
    const pulse = primary ? 1 + 0.015 * Math.sin(timeSec * 4.2) : 1;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.translate(-cx, -cy);

    if (primary) {
      const bg = ctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, '#D93829');
      bg.addColorStop(0.52, '#E8832A');
      bg.addColorStop(1, '#F2B84B');
      ctx.shadowColor = 'rgba(217, 56, 41, 0.45)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = bg;
      roundRectPath(ctx, x, y, w, h, 13);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#FFE8A3';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFDF7';
      ctx.font = '900 17.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = 'rgba(255, 248, 225, 0.92)';
        ctx.fillText(sublabel, cx, cy + 12);
      }
    } else {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
      roundRectPath(ctx, x, y, w, h, 12);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.fillStyle = '#FFF6E5';
      ctx.font = 'bold 14.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.fillStyle = accent;
        ctx.font = '10.5px sans-serif';
        ctx.fillText(sublabel, cx, cy + 11);
      }
    }
    ctx.restore();

    if (id) this.addRegion(id, x, y, w, h, { label });
  }

  drawTopStatusPills(ctx, store, audio, safeTop, showBack = false) {
    const y = safeTop + 6;

    if (showBack) {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
      roundRectPath(ctx, 14, y, 64, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('← 返回', 46, y + 17);
      this.addRegion('back_home', 14, y, 64, 34, { label: '返回' });
    } else {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
      roundRectPath(ctx, 14, y, 146, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFF6E5';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`👤 ${store.profile.nickname}`, 24, y + 17);
      this.addRegion('open_leaderboard', 14, y, 146, 34, { label: '排行榜' });
    }

    const pillX = showBack ? 88 : 168;
    ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
    roundRectPath(ctx, pillX, y, 110, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.48)';
    ctx.stroke();
    ctx.fillStyle = '#F2B84B';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${store.getTotalStars()}/30`, pillX + 55, y + 17);

    const coinX = pillX + 118;
    ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
    roundRectPath(ctx, coinX, y, 104, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.48)';
    ctx.stroke();
    ctx.fillStyle = '#F2B84B';
    ctx.fillText(`🪙 ${store.profile.coins}`, coinX + 52, y + 17);

    const muteX = 398;
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, muteX, y, 38, 34, 10);
    ctx.fill();
    ctx.strokeStyle = audio.muted ? 'rgba(217,56,41,0.65)' : 'rgba(242,184,75,0.5)';
    ctx.stroke();
    ctx.fillStyle = audio.muted ? '#FF8787' : '#FFE49E';
    ctx.font = '15px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', muteX + 19, y + 18);
    this.addRegion('toggle_mute', muteX, y, 38, 34, { label: '音效开关' });
  }

  renderHomeScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    const vw = viewport.width;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.45, vw);
    drawMarketCanopyAndLights(ctx, timeSec, { wind: 0.45, topY: viewport.safeArea.top + 108, viewWidth: vw });
    drawPerspectiveStage(ctx, timeSec, { feverActive: false, hasConveyor: false, viewWidth: vw });

    // 庙会总览页古街地摊陈列：大黄鸭、北冰洋橘子汽水、招财猫、大熊猫、飞天名酒、五爪纯金祥龙
    const demoTargets = [
      { prizeId: 'rubber_duck', x: -130, z: 0.50, bodyRadius: 21.5, height: 50, rarity: 'common', baseScore: 100, pedestalHeight: 0, pedestalMultiplier: 1 },
      { prizeId: 'neon_cola', x: 130, z: 0.50, bodyRadius: 18, height: 58, rarity: 'common', baseScore: 120, pedestalHeight: 0, pedestalMultiplier: 1 },
      { prizeId: 'lucky_cat', x: -68, z: 0.56, bodyRadius: 23, height: 55, rarity: 'rare', baseScore: 180, pedestalHeight: 8, pedestalMultiplier: 1 },
      { prizeId: 'astronaut', x: 0, z: 0.56, bodyRadius: 23, height: 60, rarity: 'rare', baseScore: 240, pedestalHeight: 8, pedestalMultiplier: 1 },
      { prizeId: 'golden_trophy', x: 68, z: 0.56, bodyRadius: 20.5, height: 65, rarity: 'legendary', baseScore: 460, pedestalHeight: 12, pedestalMultiplier: 2 },
      { prizeId: 'cyber_dragon', x: 0, z: 0.78, bodyRadius: 28.5, height: 85, rarity: 'mythic', isBoss: true, baseScore: 850, pedestalHeight: 12, pedestalMultiplier: 2 }
    ];

    const wrappedDemoRing = {
      x: -68,
      y: getBoothSurfaceHeight(0.56) + 9.5,
      z: 0.56,
      innerRadius: BASE_RING_INNER_RADIUS,
      skinId: 'classic_gold',
      pitch: 0.04,
      roll: -0.06,
      spinPhase: 0.8,
      state: 'resting_caught'
    };

    for (const dt of demoTargets.sort((a, b) => b.z - a.z)) {
      const ringsOnThis = dt.prizeId === 'lucky_cat' ? [wrappedDemoRing] : [];
      drawStageTarget(ctx, dt, timeSec, ringsOnThis);
    }

    // 空中抛物线飞旋竹藤套圈
    const arcPhase = (timeSec * 0.75) % 1;
    const demoZ = 0.24 + arcPhase * 0.34;
    const demoX = 68 * arcPhase;
    const demoY = 30 + Math.sin(arcPhase * Math.PI) * 58;
    const demoRing = {
      x: demoX,
      y: demoY,
      z: demoZ,
      vx: 70,
      innerRadius: BASE_RING_INNER_RADIUS,
      skinId: store.profile.equippedSkin,
      pitch: -0.24 + arcPhase * 0.40,
      roll: 0.10,
      spinPhase: timeSec * 12,
      state: 'flying',
      trail: []
    };
    drawRing25D(ctx, demoRing, timeSec);

    this.withCenteredPanel(ctx, vw, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, false);

      // 主标题区（古镇牌坊匾额喜庆国风）
      const titleY = viewport.safeArea.top + 74;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F2B84B';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText('人间烟火古街夜市 · 传统民俗套圈摊', 225, titleY - 26);

      ctx.shadowColor = 'rgba(217, 56, 41, 0.75)';
      ctx.shadowBlur = 18;
      const titleGrad = ctx.createLinearGradient(85, titleY - 18, 365, titleY + 22);
      titleGrad.addColorStop(0, '#FFF3BF');
      titleGrad.addColorStop(0.5, '#F2B84B');
      titleGrad.addColorStop(1, '#FF8763');
      ctx.fillStyle = titleGrad;
      ctx.font = '900 40px sans-serif';
      ctx.fillText('🏮 老街套圈王', 225, titleY + 7);
      ctx.shadowBlur = 0;

      ctx.fillStyle = 'rgba(255, 244, 224, 0.90)';
      ctx.font = '12px sans-serif';
      ctx.fillText('青石板红砖压毯 · 观灯穗辨风 · 手腕巧劲套好礼', 225, titleY + 33);
      ctx.restore();

      // 底部胡桃木描金操作面板
      ctx.save();
      ctx.fillStyle = 'rgba(30, 18, 13, 0.92)';
      roundRectPath(ctx, 18, 468, 414, 316, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // 醒目的「简单 / 一般 / 困难」三档瞄准难度切换栏
      const curDiff = getDifficultyConfig(store.profile.difficulty);
      DIFFICULTY_LIST.forEach((d, idx) => {
        const dx = 32 + idx * 130;
        const dy = 480;
        const dw = 124;
        const dh = 46;
        const active = d.id === curDiff.id;

        ctx.save();
        ctx.fillStyle = active ? d.badgeColor : 'rgba(52, 32, 23, 0.9)';
        roundRectPath(ctx, dx, dy, dw, dh, 10);
        ctx.fill();
        ctx.lineWidth = active ? 2 : 1.1;
        ctx.strokeStyle = active ? '#FFE8A3' : 'rgba(242, 184, 75, 0.28)';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = active ? '#FFFDF7' : '#FFE8C2';
        ctx.font = 'bold 13.5px sans-serif';
        ctx.fillText(`${d.name} · ${d.scoreMultiplier}x`, dx + dw * 0.5, dy + 16);

        ctx.font = '10px sans-serif';
        ctx.fillStyle = active ? 'rgba(255,255,245,0.92)' : 'rgba(235,210,175,0.72)';
        const modeHint = d.id === 'easy' ? '含轨迹与落点圈' : d.id === 'normal' ? '仅力度+方向箭头' : '纯力度盲狙冲榜';
        ctx.fillText(modeHint, dx + dw * 0.5, dy + 33);
        ctx.restore();

        this.addRegion(`set_diff_${d.id}`, dx, dy, dw, dh, { difficulty: d.id });
      });

      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`当前难度：${curDiff.detailDesc}`, 225, 540);

      const curLvl = store.profile.unlockedLevel;
      const lvlMeta = CAMPAIGN_LEVELS[curLvl - 1] || CAMPAIGN_LEVELS[0];
      const hasProgress = curLvl > 1 || Object.keys(store.profile.levelRecords || {}).length > 0;

      this.drawNeonButton(ctx, {
        id: 'start_campaign',
        x: 34,
        y: 553,
        w: 382,
        h: 56,
        label: `🎯 ${hasProgress ? '继续闯关' : '开始闯关'} · 第 ${curLvl} 摊`,
        sublabel: `${lvlMeta.name}（${lvlMeta.mechanicTag} · ${curDiff.name}模式）`,
        primary: true,
        timeSec
      });

      this.drawNeonButton(ctx, {
        id: 'start_endless',
        x: 34,
        y: 618,
        w: 382,
        h: 48,
        label: '🏮 庙会无尽夜市挑战',
        sublabel: `最高纪录 ${store.profile.endlessBestScore} 分 · 第 ${store.profile.endlessBestWave || 0} 波`,
        accent: '#E8832A',
        timeSec
      });

      const navButtons = [
        { id: 'open_levels', label: '🗺️ 选关', sub: `${curLvl}/10 解锁`, color: '#3D9970' },
        { id: 'open_leaderboard', label: '🏆 排行', sub: '三榜争霸', color: '#F2B84B' },
        { id: 'open_shop', label: '🧺 铺子', sub: '藤圈/法宝', color: '#D93829' },
        { id: 'open_codex', label: '📖 图鉴', sub: `${store.profile.unlockedAchievements.length}/8 荣誉`, color: '#E0A458' }
      ];

      navButtons.forEach((b, i) => {
        const bx = 34 + i * 97;
        this.drawNeonButton(ctx, {
          id: b.id,
          x: bx,
          y: 675,
          w: 91,
          h: 58,
          label: b.label,
          sublabel: b.sub,
          accent: b.color,
          timeSec
        });
      });

      ctx.fillStyle = 'rgba(240, 224, 198, 0.76)';
      ctx.font = '10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('按住套圈向上轻甩或后拉松手即可投出 · 祝君满载而归', 225, 760);
    });
  }

  renderLevelsScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    const curDiff = getDifficultyConfig(store.profile.difficulty);
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const headerY = viewport.safeArea.top + 58;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF6E5';
      ctx.font = '900 23px sans-serif';
      ctx.fillText('🏮 老街十关地摊地图', 225, headerY);

      ctx.fillStyle = curDiff.badgeColor;
      roundRectPath(ctx, 112, headerY + 11, 226, 24, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFE8A3';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.font = 'bold 11px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`出摊难度：${curDiff.fullName} (${curDiff.scoreMultiplier}x) ↻`, 225, headerY + 23);
      this.addRegion('cycle_difficulty', 112, headerY + 11, 226, 24, { label: '切换难度' });

      const startY = headerY + 46;
      const cardW = 196;
      const cardH = 112;

      CAMPAIGN_LEVELS.forEach((lvl, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 22 + col * (cardW + 14);
        const y = startY + row * (cardH + 12);
        const unlocked = lvl.id <= store.profile.unlockedLevel;
        const rec = store.profile.levelRecords[String(lvl.id)] || { stars: 0, bestScore: 0 };
        const isBoss = lvl.id === 10;

        ctx.save();
        ctx.fillStyle = unlocked
          ? (isBoss ? 'rgba(72, 22, 18, 0.94)' : 'rgba(42, 26, 19, 0.92)')
          : 'rgba(24, 18, 16, 0.76)';
        roundRectPath(ctx, x, y, cardW, cardH, 13);
        ctx.fill();
        ctx.lineWidth = unlocked ? 1.6 : 1;
        ctx.strokeStyle = !unlocked
          ? 'rgba(255,245,225,0.14)'
          : isBoss
            ? '#F2B84B'
            : rec.stars >= 3
              ? '#F2B84B'
              : '#3D9970';
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = unlocked ? (isBoss ? '#F2B84B' : '#8CE99A') : '#8A7E75';
        ctx.font = 'bold 11.5px sans-serif';
        ctx.fillText(`第 ${String(lvl.id).padStart(2, '0')} 摊 · ${lvl.mechanicTag}`, x + 12, y + 20);

        ctx.fillStyle = unlocked ? '#FFF6E5' : '#8A7E75';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(lvl.name, x + 12, y + 44);

        if (unlocked) {
          for (let s = 0; s < 3; s++) {
            ctx.fillStyle = s < rec.stars ? '#F2B84B' : 'rgba(255,245,225,0.18)';
            ctx.font = '16px sans-serif';
            ctx.fillText('★', x + 12 + s * 20, y + 70);
          }
          ctx.fillStyle = 'rgba(255, 240, 215, 0.82)';
          ctx.font = '11px sans-serif';
          ctx.fillText(rec.bestScore > 0 ? `最高 ${rec.bestScore} 分` : `及格 ${lvl.starThresholds[0]} 分`, x + 12, y + 94);

          ctx.fillStyle = isBoss ? '#D93829' : '#3D9970';
          roundRectPath(ctx, x + cardW - 58, y + cardH - 32, 46, 22, 7);
          ctx.fill();
          ctx.fillStyle = '#FFFDF7';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('出摊', x + cardW - 35, y + cardH - 17);

          this.addRegion(`play_level_${lvl.id}`, x, y, cardW, cardH, { levelId: lvl.id });
        } else {
          ctx.fillStyle = 'rgba(190, 175, 160, 0.58)';
          ctx.font = '12px sans-serif';
          ctx.fillText('🔒 通关上一摊解锁', x + 12, y + 78);
        }

        ctx.restore();
      });
    });
  }

  renderPlayingScene(ctx, game, timeSec) {
    const { state, store, effects, viewport } = game;
    const vw = viewport.width;
    const feverActive = state.feverTimer > 0;
    const hasConveyor = state.env.targets.some((t) => t.moveAmp > 0);
    const diffCfg = getDifficultyConfig(store.profile.difficulty);
    const effectiveWind = (state.activeItemFlags.laser_sight || feverActive)
      ? 0
      : state.env.wind * diffCfg.windMultiplier;

    drawNightMarketBackground(ctx, timeSec, effects, feverActive, effectiveWind, vw);
    drawMarketCanopyAndLights(ctx, timeSec, {
      wind: effectiveWind,
      topY: viewport.safeArea.top + 56,
      viewWidth: vw
    });
    drawPerspectiveStage(ctx, timeSec, { feverActive, hasConveyor, wind: effectiveWind, viewWidth: vw });
    effects.renderWindStreaks(ctx, effectiveWind);

    // 1. 按当前难度规则决定是否渲染抛物线轨迹与地面落点光环（一般与困难模式默认隐藏地面落点圈！）
    const vis = getAimAssistVisibility(diffCfg.id, {
      laserSight: state.activeItemFlags.laser_sight,
      feverActive
    });

    let preview = null;
    if (state.aiming && state.aimParams && state.aimParams.valid && (vis.showTrajectory || vis.showLandingReticle)) {
      const rq = computeReleaseQuality(state.chargeTimer);
      const handPose = game.getAimHandPose();
      preview = simulateTrajectory({
        aimX: state.aimParams.aimX,
        aimZ: state.aimParams.aimZ,
        startX: handPose.worldX,
        startY: handPose.worldY,
        wind: state.env.wind,
        difficulty: diffCfg.id,
        isPerfect: rq.isPerfect,
        giantRing: state.activeItemFlags.giant_ring,
        magnetRing: state.activeItemFlags.magnet_ring,
        laserSight: state.activeItemFlags.laser_sight,
        feverActive,
        skinId: store.profile.equippedSkin,
        targets: state.env.targets
      });

      if (vis.showLandingReticle) {
        const land = preview.landingScreen;
        const pf = getStageProjectionMetrics().projFactor;
        const ringRadiusPx = (BASE_RING_INNER_RADIUS * (state.activeItemFlags.giant_ring ? 1.45 : 1) * diffCfg.ringRadiusMultiplier) * land.scale * pf;
        ctx.save();
        ctx.strokeStyle = rq.isPerfect ? '#FFD43B' : '#8CE99A';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.ellipse(land.x, land.y, ringRadiusPx, ringRadiusPx * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 212, 59, 0.16)';
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. 严格三维穿套遮挡映射：
    // 仅当套圈物理上已真正从奖品顶口穿入（caughtTarget 或 enteredTarget）时，才分前后半环穿套绘制；
    // 侧面掠过、投短撞瓶身或高空飞越的套圈一律作为完整圆环按真实三维前后/高低关系绘制，彻底杜绝半环插进瓶肚的视觉穿模！
    const overlappingMap = new Map();
    const standaloneRings = [];

    for (const r of state.activeRings) {
      let hostTarget = null;
      if (r.caughtTarget && !r.caughtTarget.captured) {
        hostTarget = r.caughtTarget;
      } else if (r.state === 'flying' && r.enteredTarget && !r.enteredTarget.captured) {
        hostTarget = r.enteredTarget;
      }

      if (hostTarget) {
        if (!overlappingMap.has(hostTarget)) overlappingMap.set(hostTarget, []);
        overlappingMap.get(hostTarget).push(r);
      } else {
        standaloneRings.push(r);
      }
    }

    const renderQueue = [];
    for (const t of state.env.targets) {
      renderQueue.push({ kind: 'target', z: t.z, obj: t, rings: overlappingMap.get(t) || [] });
    }
    for (const r of standaloneRings) {
      let sortZ = r.z;
      if (r.state === 'flying') {
        for (const t of state.env.targets) {
          if (t.captured) continue;
          const topY = getTargetBaseY(t) + (t.height || 44);
          if (r.y >= topY && Math.abs(r.x - t.x) <= r.innerRadius + (t.bodyRadius || 18) && Math.abs(r.z - t.z) < 0.08) {
            sortZ = Math.min(sortZ, t.z - 0.002);
          }
        }
      }
      renderQueue.push({ kind: 'ring', z: sortZ, obj: r });
    }
    renderQueue.sort((a, b) => b.z - a.z);

    for (const item of renderQueue) {
      if (item.kind === 'target') {
        drawStageTarget(ctx, item.obj, timeSec, item.rings);
      } else {
        drawRing25D(ctx, item.obj, timeSec);
      }
    }

    // 3. 抛物线轨迹参考点（仅简单模式或定风镜辅助时显示）
    if (preview && vis.showTrajectory && vis.trajectoryRatio > 0) {
      const visibleCount = Math.ceil(preview.points.length * vis.trajectoryRatio);
      ctx.save();
      for (let i = 1; i < visibleCount; i++) {
        const pt = preview.points[i];
        const alpha = (1 - i / (visibleCount + 2)) * 0.80;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#FFE49E';
        ctx.beginPath();
        ctx.arc(pt.screen.x, pt.screen.y, Math.max(2.0, 4.2 * pt.screen.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. 起投线右下角竹编套圈筐 + 大声公喇叭 + 第一人称右手握圈/分级力度方向HUD
    drawBambooRingBasket(ctx, state.ringsLeft, store.profile.equippedSkin, timeSec, vw);
    drawFirstPersonHandAndRing(ctx, game, timeSec);

    // 5. 紧凑型局内顶部 HUD 信息栏（释放舞台上方视野）
    this.renderGameplayHUD(ctx, game, timeSec);

    // 6. 紧凑型底部三大主动法宝横条胶囊（释放起投区下方视野）
    this.renderActiveItemsBar(ctx, game);

    // 7. 结算弹窗遮罩
    if (state.settlement) {
      this.renderSettlementModal(ctx, game, timeSec);
    }
  }

  renderGameplayHUD(ctx, game, timeSec) {
    const { state, store, audio, viewport } = game;
    const vw = viewport.width;
    const topY = viewport.safeArea.top + 2;
    const rowH = 34;
    const feverActive = state.feverTimer > 0;
    const diffCfg = getDifficultyConfig(store.profile.difficulty);
    const vis = getAimAssistVisibility(diffCfg.id, {
      laserSight: state.activeItemFlags.laser_sight,
      feverActive
    });

    // 左上角庙会总览按钮
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, 8, topY, 54, rowH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FFE49E';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏠首页', 35, topY + rowH * 0.5);
    this.addRegion('exit_stage', 8, topY, 54, rowH, { label: '返回首页' });

    const muteX = vw - 40;
    const ringPillW = 92;
    const ringPillX = muteX - ringPillW - 5;
    const mainPillX = 67;
    const mainPillW = Math.max(150, ringPillX - mainPillX - 5);

    // 关卡/波次与总分主面板
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, mainPillX, topY, mainPillW, rowH, 10);
    ctx.fill();
    ctx.strokeStyle = feverActive ? '#D93829' : 'rgba(242, 184, 75, 0.48)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFE49E';
    ctx.font = 'bold 10.5px sans-serif';
    const stageTitle = state.mode === 'endless'
      ? `🏮 无尽夜市 · 第${state.wave}波`
      : `第${state.levelDef.id}摊 · ${state.levelDef.name}`;
    ctx.fillText(stageTitle, mainPillX + 10, topY + 11);

    ctx.fillStyle = '#F2B84B';
    ctx.font = '900 14.5px sans-serif';
    ctx.fillText(`${state.score} 分`, mainPillX + 10, topY + 25.5);

    if (state.mode === 'campaign') {
      const nextStar = state.levelDef.starThresholds.find((t) => state.score < t) || state.levelDef.starThresholds[2];
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 240, 215, 0.78)';
      ctx.font = '10px sans-serif';
      ctx.fillText(`目标 ${nextStar}`, mainPillX + mainPillW - 9, topY + 25.5);
    }

    // 剩余套圈与倒计时面板
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, ringPillX, topY, ringPillW, rowH, 10);
    ctx.fill();
    ctx.strokeStyle = state.ringsLeft <= 2 ? '#D93829' : 'rgba(242, 184, 75, 0.52)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.ringsLeft <= 2 ? '#FF8787' : '#FFE49E';
    ctx.font = 'bold 12.5px sans-serif';
    ctx.fillText(
      `⭕ × ${state.ringsLeft}`,
      ringPillX + ringPillW * 0.5,
      state.timeLeft !== null ? topY + 11.5 : topY + 17.5
    );

    if (state.timeLeft !== null) {
      const urgent = state.timeLeft <= 10;
      ctx.fillStyle = urgent ? '#FF6B6B' : '#8CE99A';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText(`⏱ ${Math.ceil(state.timeLeft)}s`, ringPillX + ringPillW * 0.5, topY + 25.5);
    }

    // 静音按钮
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, muteX, topY, 32, rowH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.45)';
    ctx.stroke();
    ctx.font = '14px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', muteX + 16, topY + 18);
    this.addRegion('toggle_mute', muteX, topY, 32, rowH, { label: '静音' });

    // 第二排紧凑状态与快捷导航条（由于首页直进摊位，玩家可一键切换难度、选关、无尽、排行、铺子）
    const barY = topY + rowH + 4;
    const barH = 22;
    const gap = 4;
    const innerW = vw - 16;

    const navW1 = Math.round(innerW * 0.105); // 选关
    const navW2 = Math.round(innerW * 0.105); // 无尽/闯关
    const navW3 = Math.round(innerW * 0.095); // 榜
    const navW4 = Math.round(innerW * 0.095); // 铺
    const navTotal = navW1 + navW2 + navW3 + navW4 + gap * 4;
    const statusAvail = innerW - navTotal;

    const feverW = Math.round((statusAvail - gap * 2) * 0.34);
    const windW = Math.round((statusAvail - gap * 2) * 0.31);
    const diffW = statusAvail - gap * 2 - feverW - windW;

    let curX = 8;

    // 1) 热力槽
    ctx.fillStyle = 'rgba(34, 20, 14, 0.90)';
    roundRectPath(ctx, curX, barY, feverW, barH, 7);
    ctx.fill();
    const feverRatio = feverActive ? (state.feverTimer / 10) : (state.feverGauge / 100);
    const fillW = Math.max(0, Math.min(feverW - 5, (feverW - 5) * feverRatio));
    if (fillW > 0) {
      const fg = ctx.createLinearGradient(curX + 2.5, barY, curX + feverW, barY);
      fg.addColorStop(0, '#D93829');
      fg.addColorStop(0.55, '#E8832A');
      fg.addColorStop(1, '#F2B84B');
      ctx.fillStyle = fg;
      roundRectPath(ctx, curX + 2.5, barY + 2.5, fillW, barH - 5, 5);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      feverActive ? `🏮2X ${state.feverTimer.toFixed(0)}s` : `🏮热力${Math.round(state.feverGauge)}%`,
      curX + feverW * 0.5,
      barY + barH * 0.5
    );
    curX += feverW + gap;

    // 2) 风向提示
    ctx.fillStyle = 'rgba(34, 20, 14, 0.90)';
    roundRectPath(ctx, curX, barY, windW, barH, 7);
    ctx.fill();
    const windLocked = Boolean(state.activeItemFlags.laser_sight || feverActive);
    const effWind = state.env.wind * diffCfg.windMultiplier;
    const windLabel = formatWindHudLabel(effWind, vis.windHudMode, windLocked);
    ctx.fillStyle = windLocked ? '#8CE99A' : (vis.windHudMode === 'natural' ? '#FFD43B' : '#FFE49E');
    ctx.font = 'bold 9.5px sans-serif';
    ctx.fillText(windLabel, curX + windW * 0.5, barY + barH * 0.5);
    curX += windW + gap;

    // 3) 难度一键切换胶囊
    ctx.fillStyle = diffCfg.badgeColor;
    roundRectPath(ctx, curX, barY, diffW, barH, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 163, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.fillText(`${diffCfg.name}${diffCfg.scoreMultiplier}x↻`, curX + diffW * 0.5, barY + barH * 0.5);
    this.addRegion('cycle_difficulty', curX, barY, diffW, barH, { label: '切换难度' });
    curX += diffW + gap;

    // 4) 顶栏快捷入口胶囊（选关 / 无尽 / 排行 / 铺子）
    const quickNavs = [
      { id: 'open_levels', w: navW1, label: '选关', stroke: 'rgba(61,153,112,0.75)' },
      {
        id: state.mode === 'endless' ? 'start_campaign' : 'start_endless',
        w: navW2,
        label: state.mode === 'endless' ? '闯关' : '无尽',
        stroke: 'rgba(232,131,42,0.75)'
      },
      { id: 'open_leaderboard', w: navW3, label: '排行', stroke: 'rgba(242,184,75,0.75)' },
      { id: 'open_shop', w: navW4, label: '铺子', stroke: 'rgba(217,56,41,0.75)' }
    ];
    quickNavs.forEach((qn) => {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
      roundRectPath(ctx, curX, barY, qn.w, barH, 7);
      ctx.fill();
      ctx.strokeStyle = qn.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FFE8C2';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(qn.label, curX + qn.w * 0.5, barY + barH * 0.5);
      this.addRegion(qn.id, curX, barY, qn.w, barH, { label: qn.label });
      curX += qn.w + gap;
    });

    // 连中喜报印章（悬浮于右上角第二排下方，不遮挡按钮）
    if (state.combo >= 2) {
      const pulse = 1 + 0.05 * Math.sin(timeSec * 10);
      ctx.save();
      ctx.translate(vw - 36, barY + barH + 15);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#B82028';
      roundRectPath(ctx, -26, -11, 52, 22, 7);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#FFE8A3';
      ctx.font = '900 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🔥${state.combo}连中`, 0, 0);
      ctx.restore();
    }
  }

  renderActiveItemsBar(ctx, game) {
    const { state, store, viewport } = game;
    const vw = viewport.width;
    const y = 746;
    const cardH = 44;
    const gap = 8;
    const sidePad = 10;
    const helpBtnW = 48;
    const itemsAvailW = vw - sidePad * 2 - helpBtnW - gap * 3;
    const cardW = Math.floor(itemsAvailW / 3);

    ITEM_LIST.forEach((item, idx) => {
      const x = sidePad + idx * (cardW + gap);
      const count = store.profile.items[item.id] || 0;
      const active = Boolean(state.activeItemFlags[item.id]);

      ctx.save();
      ctx.fillStyle = active ? 'rgba(61, 153, 112, 0.30)' : 'rgba(36, 22, 15, 0.92)';
      roundRectPath(ctx, x, y, cardW, cardH, 10);
      ctx.fill();
      ctx.lineWidth = active ? 2.0 : 1.1;
      ctx.strokeStyle = active ? '#FFE8A3' : 'rgba(242, 184, 75, 0.28)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = item.color;
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText(`${item.icon} ${item.shortName}`, x + 8, y + 15);

      ctx.textAlign = 'right';
      ctx.fillStyle = count > 0 ? '#FFF6E5' : '#F2B84B';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(active ? '已启用' : (count > 0 ? `×${count}` : `🪙${item.cost}`), x + cardW - 8, y + 15);

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255, 240, 215, 0.76)';
      ctx.font = '9.5px sans-serif';
      const shortHint = item.id === 'giant_ring'
        ? '圈口+45% 稳套重奖'
        : item.id === 'magnet_ring'
          ? '巧劲牵引吸重奖'
          : '定风稳流 辅瞄准';
      ctx.fillText(shortHint, x + 8, y + 32);
      ctx.restore();

      if (!state.settlement) {
        this.addRegion(`use_item_${item.id}`, x, y, cardW, cardH, { itemId: item.id });
      }
    });

    // 右侧醒目的「? 法宝说明」提示按钮
    const helpX = sidePad + 3 * (cardW + gap);
    ctx.save();
    ctx.fillStyle = 'rgba(54, 31, 20, 0.95)';
    roundRectPath(ctx, helpX, y, helpBtnW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 13px sans-serif';
    ctx.fillText('? 说明', helpX + helpBtnW * 0.5, y + 15.5);
    ctx.fillStyle = 'rgba(255, 240, 215, 0.82)';
    ctx.font = '9.5px sans-serif';
    ctx.fillText('法宝详解', helpX + helpBtnW * 0.5, y + 32);
    ctx.restore();

    if (!state.settlement) {
      this.addRegion('open_item_help', helpX, y, helpBtnW, cardH, { label: '法宝说明' });
    }
  }

  renderSettlementModal(ctx, game, timeSec) {
    const { state, viewport } = game;
    const vw = viewport.width;
    const s = state.settlement;
    const diffCfg = getDifficultyConfig(s.difficulty || game.store.profile.difficulty);

    ctx.fillStyle = 'rgba(12, 8, 6, 0.82)';
    ctx.fillRect(0, 0, vw, 800);

    this.withCenteredPanel(ctx, vw, () => {
      ctx.save();
      ctx.fillStyle = '#2B1912';
      roundRectPath(ctx, 34, 170, 382, 438, 20);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = s.passed ? '#F2B84B' : '#D93829';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = s.passed ? '#FFE8A3' : '#FF8787';
      ctx.font = '900 27px sans-serif';
      const headline = state.mode === 'endless'
        ? '🏮 庙会夜市战报'
        : (s.passed ? '🎉 满载而归 · 过关!' : '💡 再练练手腕准能中');
      ctx.fillText(headline, 225, 216);

      if (state.mode === 'campaign') {
        for (let i = 0; i < 3; i++) {
          const lit = i < s.stars;
          ctx.font = '38px sans-serif';
          ctx.fillStyle = lit ? '#F2B84B' : 'rgba(255,245,225,0.16)';
          ctx.fillText('★', 165 + i * 60, 268);
        }
      } else {
        ctx.fillStyle = '#F2B84B';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`一路闯到第 ${state.wave} 波老街大摊`, 225, 266);
      }

      ctx.fillStyle = 'rgba(18, 10, 7, 0.65)';
      roundRectPath(ctx, 56, 298, 338, 164, 13);
      ctx.fill();

      const rows = state.mode === 'campaign'
        ? [
            ['挑战难度倍率', `${diffCfg.name}模式 (${diffCfg.scoreMultiplier}x)`],
            ['摊位套中得分', `${s.baseScore} 分`],
            ['余圈折算彩头', `+${s.ringBonus} 分`],
            ['最终总分 / 赏钱', `${s.finalScore} 分  (+🪙${s.coinsEarned})`]
          ]
        : [
            ['挑战难度倍率', `${diffCfg.name}模式 (${diffCfg.scoreMultiplier}x)`],
            ['本局最终总分', `${s.finalScore} 分`],
            ['最高连中纪录', `${state.bestSessionCombo} 连中`],
            ['本局入账铜钱', `+🪙 ${s.coinsEarned}`]
          ];

      rows.forEach(([k, v], idx) => {
        const ry = 324 + idx * 33;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255, 240, 215, 0.82)';
        ctx.font = '13px sans-serif';
        ctx.fillText(k, 76, ry);

        ctx.textAlign = 'right';
        ctx.fillStyle = idx === 0 ? '#8CE99A' : '#F2B84B';
        ctx.font = 'bold 13.5px sans-serif';
        ctx.fillText(v, 374, ry);
      });
      ctx.restore();

      this.drawNeonButton(ctx, {
        id: 'settlement_retry',
        x: 58,
        y: 482,
        w: 158,
        h: 48,
        label: '🔄 再套一局',
        accent: '#3D9970',
        timeSec
      });

      if (state.mode === 'campaign' && s.passed && state.levelDef.id < 10) {
        this.drawNeonButton(ctx, {
          id: 'settlement_next',
          x: 234,
          y: 482,
          w: 158,
          h: 48,
          label: '▶ 下一摊位',
          primary: true,
          timeSec
        });
      } else {
        this.drawNeonButton(ctx, {
          id: 'open_leaderboard',
          x: 234,
          y: 482,
          w: 158,
          h: 48,
          label: '🏆 查看街坊榜',
          primary: true,
          timeSec
        });
      }

      this.drawNeonButton(ctx, {
        id: 'back_home',
        x: 58,
        y: 542,
        w: 334,
        h: 42,
        label: '返回老街摊口',
        accent: 'rgba(242,184,75,0.45)',
        timeSec
      });
    });
  }

  renderLeaderboardScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState, adapter } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const topY = viewport.safeArea.top + 56;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF6E5';
      ctx.font = '900 23px sans-serif';
      ctx.fillText('🏆 老街套圈风云榜', 225, topY);

      const tabs = [
        { id: 'campaign', label: '闯关总分榜' },
        { id: 'endless', label: '无尽极限榜' },
        { id: 'stars', label: '十摊金星榜' }
      ];
      const activeTab = uiState.leaderboardTab || 'campaign';
      tabs.forEach((t, idx) => {
        const tx = 20 + idx * 138;
        const ty = topY + 22;
        const selected = activeTab === t.id;
        ctx.fillStyle = selected ? '#D93829' : 'rgba(42, 25, 18, 0.90)';
        roundRectPath(ctx, tx, ty, 132, 36, 10);
        ctx.fill();
        ctx.strokeStyle = selected ? '#FFE8A3' : 'rgba(242, 184, 75, 0.35)';
        ctx.lineWidth = selected ? 1.6 : 1;
        ctx.stroke();

        ctx.fillStyle = selected ? '#FFFDF7' : '#FFE8C2';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.label, tx + 66, ty + 18);
        this.addRegion(`lb_tab_${t.id}`, tx, ty, 132, 36, { tab: t.id });
      });

      const board = store.getLeaderboard(activeTab);
      const me = board.find((e) => e.isPlayer);

      const cardY = topY + 68;
      ctx.fillStyle = 'rgba(56, 30, 20, 0.94)';
      roundRectPath(ctx, 20, cardY, 410, 66, 14);
      ctx.fill();
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFE8A3';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`我的排名：第 ${me.rank} 名 · ${store.profile.nickname}`, 34, cardY + 23);

      const valUnit = activeTab === 'stars' ? `★ ${me.value} 星` : `${me.value} 分`;
      const promoTxt = me.promotion > 0 ? `  ↑ 晋升 ${me.promotion} 名!` : '  困难1.85x冲榜更快!';
      ctx.fillStyle = '#8CE99A';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText(`当前战绩：${valUnit}${promoTxt}`, 34, cardY + 46);

      this.drawNeonButton(ctx, {
        id: 'edit_nickname',
        x: 280,
        y: cardY + 14,
        w: 68,
        h: 38,
        label: '✎ 改名',
        accent: '#3D9970',
        timeSec
      });
      this.drawNeonButton(ctx, {
        id: 'cycle_nickname',
        x: 354,
        y: cardY + 14,
        w: 66,
        h: 38,
        label: '🎲 名号',
        accent: '#F2B84B',
        timeSec
      });

      const listStartY = cardY + 78;
      const rowH = 44;
      board.slice(0, 11).forEach((entry, i) => {
        const ry = listStartY + i * (rowH + 5);
        if (ry + rowH > 786) return;
        const entryDiff = getDifficultyConfig(entry.difficulty || 'normal');

        ctx.save();
        ctx.fillStyle = entry.isPlayer
          ? 'rgba(61, 153, 112, 0.28)'
          : i < 3
            ? 'rgba(62, 32, 22, 0.92)'
            : 'rgba(34, 21, 16, 0.86)';
        roundRectPath(ctx, 20, ry, 410, rowH, 10);
        ctx.fill();
        if (entry.isPlayer || i < 3) {
          ctx.strokeStyle = entry.isPlayer ? '#8CE99A' : (i === 0 ? '#FFD43B' : i === 1 ? '#E9ECEF' : '#E09F3E');
          ctx.lineWidth = entry.isPlayer ? 1.8 : 1.1;
          ctx.stroke();
        }

        ctx.textAlign = 'center';
        ctx.font = 'bold 14px sans-serif';
        const medal = entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`;
        ctx.fillStyle = entry.rank <= 3 ? '#FFD43B' : '#D8C8B8';
        ctx.fillText(medal, 44, ry + 22);

        ctx.textAlign = 'left';
        ctx.fillStyle = entry.isPlayer ? '#8CE99A' : '#FFF6E5';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(entry.nickname, 72, ry + 17);

        ctx.fillStyle = 'rgba(240, 222, 195, 0.68)';
        ctx.font = '10px sans-serif';
        ctx.fillText(entry.tag, 72, ry + 34);

        const sealX = 198;
        ctx.fillStyle = entryDiff.badgeColor;
        roundRectPath(ctx, sealX, ry + 13, 38, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#FFFDF7';
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(entryDiff.name, sealX + 19, ry + 22.5);

        if (entry.isPlayer && entry.promotion > 0) {
          ctx.fillStyle = '#FFD43B';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`↑+${entry.promotion}`, 244, ry + 23);
        }

        ctx.textAlign = 'right';
        ctx.fillStyle = '#F2B84B';
        ctx.font = '900 15px sans-serif';
        ctx.fillText(activeTab === 'stars' ? `★ ${entry.value}` : `${entry.value}`, 414, ry + 23);
        ctx.restore();
      });

      if (adapter && adapter.platform === 'wx') {
        adapter.postOpenDataMessage({ type: 'RENDER_FRIENDS', tab: activeTab });
      }
    });
  }

  renderShopScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const topY = viewport.safeArea.top + 56;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF6E5';
      ctx.font = '900 22px sans-serif';
      ctx.fillText('🧺 老街藤圈作坊 & 法宝铺', 225, topY);

      let curY = topY + 24;
      RING_SKINS.forEach((skin) => {
        const unlocked = store.profile.unlockedSkins.includes(skin.id);
        const equipped = store.profile.equippedSkin === skin.id;

        ctx.save();
        ctx.fillStyle = equipped ? 'rgba(61, 153, 112, 0.24)' : 'rgba(40, 24, 17, 0.90)';
        roundRectPath(ctx, 20, curY, 410, 74, 14);
        ctx.fill();
        ctx.strokeStyle = equipped ? '#8CE99A' : 'rgba(242, 184, 75, 0.24)';
        ctx.lineWidth = equipped ? 2 : 1;
        ctx.stroke();

        drawRingHalf(
          ctx,
          {
            innerRadius: 22,
            skinId: skin.id,
            pitch: 0.08,
            roll: Math.sin(timeSec * 2) * 0.14,
            spinPhase: timeSec * 4,
            state: 'ready'
          },
          'full',
          timeSec,
          { x: 58, y: curY + 37, scale: 0.95 }
        );

        ctx.textAlign = 'left';
        ctx.fillStyle = skin.outerColor;
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(skin.name, 98, curY + 25);

        ctx.fillStyle = 'rgba(255, 240, 215, 0.80)';
        ctx.font = '11px sans-serif';
        ctx.fillText(skin.desc.slice(0, 21), 98, curY + 48);

        const btnLabel = equipped
          ? '使用中'
          : unlocked
            ? '换上'
            : skin.minStars > 0 && store.getTotalStars() >= skin.minStars
              ? '免费领'
              : `🪙 ${skin.cost}`;

        this.drawNeonButton(ctx, {
          id: `skin_action_${skin.id}`,
          x: 326,
          y: curY + 18,
          w: 90,
          h: 38,
          label: btnLabel,
          primary: !equipped && unlocked,
          accent: equipped ? '#8CE99A' : '#F2B84B',
          timeSec
        });
        ctx.restore();

        curY += 84;
      });

      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('⚡ 地摊闯关法宝补货（点击购买 +1）', 22, curY + 14);

      this.drawNeonButton(ctx, {
        id: 'open_item_help',
        x: 336,
        y: curY - 2,
        w: 94,
        h: 24,
        label: '? 法宝说明',
        accent: '#F2B84B',
        timeSec
      });

      const itemY = curY + 28;
      ITEM_LIST.forEach((item, idx) => {
        const ix = 20 + idx * 139;
        const count = store.profile.items[item.id] || 0;
        this.drawNeonButton(ctx, {
          id: `buy_item_${item.id}`,
          x: ix,
          y: itemY,
          w: 132,
          h: 66,
          label: `${item.icon} ${item.shortName} (×${count})`,
          sublabel: `添置 +1 · 🪙${item.cost}`,
          accent: item.color,
          timeSec
        });
      });
    });
  }

  renderCodexScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const topY = viewport.safeArea.top + 54;
      const subTab = uiState.codexTab || 'prizes';

      const tabs = [
        { id: 'prizes', label: `📖 地摊好物图鉴 (${Object.keys(store.profile.prizeCounts).length}/${PRIZE_LIST.length})` },
        { id: 'achievements', label: `🏅 老街荣誉章 (${store.profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})` }
      ];
      tabs.forEach((t, i) => {
        const tx = 20 + i * 208;
        const selected = subTab === t.id;
        ctx.fillStyle = selected ? '#D93829' : 'rgba(42, 25, 18, 0.90)';
        roundRectPath(ctx, tx, topY, 202, 38, 11);
        ctx.fill();
        ctx.strokeStyle = selected ? '#FFE8A3' : 'rgba(242, 184, 75, 0.32)';
        ctx.stroke();
        ctx.fillStyle = selected ? '#FFFDF7' : '#FFE8C2';
        ctx.font = 'bold 12.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.label, tx + 101, topY + 19);
        this.addRegion(`codex_tab_${t.id}`, tx, topY, 202, 38, { tab: t.id });
      });

      if (subTab === 'prizes') {
        const selectedPrize = PRIZE_LIST.find((p) => p.id === uiState.selectedPrizeId) || PRIZE_LIST[0];
        const gridY = topY + 52;
        const cellW = 96;
        const cellH = 98;

        PRIZE_LIST.forEach((prize, idx) => {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          const x = 20 + col * (cellW + 8.5);
          const y = gridY + row * (cellH + 8);
          const count = store.profile.prizeCounts[prize.id] || 0;
          const isSelected = selectedPrize.id === prize.id;

          ctx.save();
          ctx.fillStyle = isSelected ? 'rgba(61, 153, 112, 0.25)' : 'rgba(38, 23, 16, 0.88)';
          roundRectPath(ctx, x, y, cellW, cellH, 12);
          ctx.fill();
          ctx.strokeStyle = isSelected ? '#8CE99A' : (count > 0 ? 'rgba(242,184,75,0.52)' : 'rgba(255,245,225,0.14)');
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.stroke();

          ctx.globalAlpha = count > 0 || prize.isHazard ? 1 : 0.48;
          drawPrizeArtwork(ctx, prize.id, x + cellW * 0.5, y + 58, 0.78, timeSec, { static: count === 0 });
          ctx.globalAlpha = 1;

          ctx.textAlign = 'center';
          ctx.fillStyle = count > 0 ? '#FFF6E5' : '#A8988A';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(prize.name.replace('镇摊之宝·', ''), x + cellW * 0.5, y + 76);

          ctx.fillStyle = prize.isHazard ? '#FF8787' : '#F2B84B';
          ctx.font = '10px sans-serif';
          ctx.fillText(count > 0 ? `套中 ×${count}` : `${prize.rarityLabel}`, x + cellW * 0.5, y + 90);
          ctx.restore();

          this.addRegion(`select_prize_${prize.id}`, x, y, cellW, cellH, { prizeId: prize.id });
        });

        const detailY = 668;
        ctx.fillStyle = 'rgba(42, 25, 18, 0.95)';
        roundRectPath(ctx, 20, detailY, 410, 110, 14);
        ctx.fill();
        ctx.strokeStyle = '#F2B84B';
        ctx.stroke();

        drawPrizeArtwork(ctx, selectedPrize.id, 66, detailY + 78, 1.05, timeSec);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFE8A3';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`${selectedPrize.name} [${selectedPrize.rarityLabel}]`, 114, detailY + 28);
        ctx.fillStyle = '#8CE99A';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(
          `基础分值：${selectedPrize.baseScore > 0 ? '+' : ''}${selectedPrize.baseScore} 分 · 累计套中 ${store.profile.prizeCounts[selectedPrize.id] || 0} 次`,
          114,
          detailY + 50
        );
        ctx.fillStyle = '#FFF4E0';
        ctx.font = '11px sans-serif';
        ctx.fillText(selectedPrize.desc.slice(0, 25), 114, detailY + 72);
        if (selectedPrize.desc.length > 25) {
          ctx.fillText(selectedPrize.desc.slice(25), 114, detailY + 90);
        }
      } else {
        let ay = topY + 52;
        ACHIEVEMENTS.forEach((ach) => {
          const done = store.profile.unlockedAchievements.includes(ach.id);
          ctx.save();
          ctx.fillStyle = done ? 'rgba(61, 153, 112, 0.22)' : 'rgba(38, 23, 16, 0.88)';
          roundRectPath(ctx, 20, ay, 410, 68, 13);
          ctx.fill();
          ctx.strokeStyle = done ? '#F2B84B' : 'rgba(255,245,225,0.14)';
          ctx.stroke();

          ctx.font = '26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ach.icon, 54, ay + 36);

          ctx.textAlign = 'left';
          ctx.fillStyle = done ? '#FFE8A3' : '#FFF6E5';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText(ach.name, 86, ay + 24);

          ctx.fillStyle = 'rgba(255, 240, 215, 0.78)';
          ctx.font = '11px sans-serif';
          ctx.fillText(ach.desc, 86, ay + 46);

          ctx.textAlign = 'right';
          ctx.fillStyle = done ? '#8CE99A' : '#F2B84B';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(done ? '✓ 已达成' : `+🪙${ach.rewardCoins}`, 414, ay + 35);
          ctx.restore();

          ay += 76;
        });
      }
    });
  }

  /**
   * 绘制「📜 老街三大法宝详解」国风说明弹窗（支持局内与铺子随时查阅，拦截底层点击防止误投）
   */
  renderItemHelpModal(ctx, game, timeSec) {
    const { store, viewport } = game;
    const vw = viewport.width;

    // 覆盖底层所有区域，防止点击弹窗或遮罩时误触投圈或底层按钮
    this.clearRegions();
    this.addRegion('close_item_help', 0, 0, vw, 800, { label: '关闭遮罩' });

    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 4, 0.80)';
    ctx.fillRect(0, 0, vw, 800);
    ctx.restore();

    this.withCenteredPanel(ctx, vw, () => {
      const cardX = 22;
      const cardY = 128;
      const cardW = 406;
      const cardH = 544;

      // 拦截卡片内部空白点击，防止误关
      this.addRegion('noop_modal_card', cardX, cardY, cardW, cardH, { label: '法宝说明卡片' });

      ctx.save();
      const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      bgGrad.addColorStop(0, '#361E15');
      bgGrad.addColorStop(1, '#22130D');
      ctx.fillStyle = bgGrad;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#F2B84B';
      ctx.stroke();

      // 顶部标题与右上角关闭按钮
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFE8A3';
      ctx.font = '900 21px sans-serif';
      ctx.fillText('📜 老街三大法宝说明', 225, cardY + 32);

      ctx.fillStyle = 'rgba(255, 240, 215, 0.72)';
      ctx.font = '11px sans-serif';
      ctx.fillText('巧借老街法宝相助，高台名酒祥龙轻松入袋', 225, cardY + 54);

      ctx.fillStyle = 'rgba(72, 36, 24, 0.95)';
      roundRectPath(ctx, cardX + cardW - 42, cardY + 12, 30, 30, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('✕', cardX + cardW - 27, cardY + 27);
      this.addRegion('close_item_help', cardX + cardW - 42, cardY + 12, 30, 30, { label: '关闭' });

      const detailSpecs = [
        {
          item: ITEM_LIST[0],
          lines: [
            '本投换用超大宽口竹藤圈（圈口内径扩大 +45%），',
            '容错率大幅提升，稳套高台大件名酒、祥龙与走马移动目标！'
          ]
        },
        {
          item: ITEM_LIST[1],
          lines: [
            '套圈飞出后半程自动向落点附近的高分重奖柔和牵引修正，',
            '并自动避开扎手仙人掌，专治移动走马展架与高台大奖！'
          ]
        },
        {
          item: ITEM_LIST[2],
          lines: [
            '本投完全免疫古巷横风吹偏，并按难度提供瞄准参考：',
            '简单显全轨迹与落点 · 一般显前段轨迹 · 困难显出手方向线。'
          ]
        }
      ];

      detailSpecs.forEach(({ item, lines }, idx) => {
        const iy = cardY + 76 + idx * 116;
        const count = store.profile.items[item.id] || 0;

        ctx.fillStyle = 'rgba(20, 11, 8, 0.68)';
        roundRectPath(ctx, cardX + 16, iy, cardW - 32, 104, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(242, 184, 75, 0.30)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // 左侧圆形徽章图标
        ctx.fillStyle = 'rgba(64, 36, 22, 0.95)';
        ctx.beginPath();
        ctx.arc(cardX + 46, iy + 32, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = item.color;
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(item.icon, cardX + 46, iy + 33);

        // 名称与库存/单价标签
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFE8A3';
        ctx.font = 'bold 14.5px sans-serif';
        ctx.fillText(`${item.name}（${item.shortName}）`, cardX + 74, iy + 25);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#8CE99A';
        ctx.font = 'bold 11.5px sans-serif';
        ctx.fillText(`持有 ×${count}  |  🪙${item.cost}/个`, cardX + cardW - 28, iy + 25);

        // 两行清晰机制说明
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255, 244, 224, 0.88)';
        ctx.font = '10.8px sans-serif';
        ctx.fillText(lines[0], cardX + 72, iy + 54);
        ctx.fillText(lines[1], cardX + 72, iy + 76);
      });

      // 底部使用窍门提示条
      const tipY = cardY + 428;
      ctx.fillStyle = 'rgba(61, 153, 112, 0.18)';
      roundRectPath(ctx, cardX + 16, tipY, cardW - 32, 46, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 233, 154, 0.40)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFE8C2';
      ctx.font = '10.5px sans-serif';
      ctx.fillText('💡 窍门：投圈前点击下方对应法宝即可在本投启用（再点可取消）；', 225, tipY + 15);
      ctx.fillText('库存为 0 时点击可直接用铜钱添置，套中红福袋也有机会免费获得！', 225, tipY + 32);
      ctx.restore();

      this.drawNeonButton(ctx, {
        id: 'close_item_help',
        x: cardX + 94,
        y: cardY + 486,
        w: 218,
        h: 44,
        label: '知道了 · 继续套圈',
        primary: true,
        timeSec
      });
    });
  }
}

// ---- [game.js] ----
class NeonRingTossGame {
  constructor(adapter) {
    this.adapter = adapter;
    this.store = new GameProfileStore(adapter);
    this.audio = new SynthAudioEngine({ muted: this.store.profile.muted });
    this.effects = new EffectsManager();
    this.ui = new CanvasUIRenderer();

    this.scene = 'home'; // 'home' | 'levels' | 'playing' | 'leaderboard' | 'shop' | 'codex'
    this.uiState = {
      leaderboardTab: 'campaign',
      codexTab: 'prizes',
      selectedPrizeId: 'cyber_dragon',
      showItemHelp: false
    };

    this.timeSec = 0;
    this.lastFrameMs = null;
    this.rafId = null;
    this.running = false;
    this.viewport = this.adapter.getViewport();
    setStageViewWidth(this.viewport.width);

    this.state = this.createEmptyPlayState();
    this.bindInput();
  }

  createEmptyPlayState() {
    const lvl = getLevelById(1);
    const cx = this.viewport ? this.viewport.width * 0.5 : 225;
    return {
      mode: 'campaign',
      levelDef: lvl,
      wave: 1,
      score: 0,
      ringsLeft: lvl.rings,
      timeLeft: null,
      combo: 0,
      bestSessionCombo: 0,
      feverGauge: 0,
      feverTimer: 0,
      throwsCount: 0,
      aiming: false,
      aimStart: null,
      aimCurrent: null,
      aimParams: null,
      pointerHistory: [],
      handAnim: {
        phase: 'ready', // 'ready' | 'follow_through' | 'reload'
        timer: 0,
        releaseX: cx,
        releaseY: 696,
        flickDirX: 0
      },
      chargeTimer: 0,
      activeItemFlags: {
        giant_ring: false,
        magnet_ring: false,
        laser_sight: false
      },
      activeRings: [],
      endSettleDelay: 0,
      settlement: null,
      env: {
        elapsed: 0,
        wind: 0,
        targetWind: 0,
        windChangeTimer: 1,
        windRange: [0, 0],
        targets: []
      }
    };
  }

  bindInput() {
    this.adapter.onPointerDown((pt) => this.handlePointerDown(pt));
    this.adapter.onPointerMove((pt) => this.handlePointerMove(pt));
    this.adapter.onPointerUp((pt) => this.handlePointerUp(pt));
    this.adapter.onResize(() => {
      this.viewport = this.adapter.getViewport();
      setStageViewWidth(this.viewport.width);
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (nowMs) => {
      if (!this.running) return;
      if (this.lastFrameMs === null) this.lastFrameMs = nowMs;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;
      this.update(dt);
      this.render();
      this.rafId = this.adapter.requestFrame(loop);
    };
    this.rafId = this.adapter.requestFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      this.adapter.cancelFrame(this.rafId);
      this.rafId = null;
    }
  }

  startCampaignLevel(levelId) {
    const lvl = getLevelById(levelId);
    this.ui.clearRegions();
    this.scene = 'playing';
    this.state = {
      ...this.createEmptyPlayState(),
      mode: 'campaign',
      levelDef: lvl,
      ringsLeft: lvl.rings,
      timeLeft: lvl.timeLimit,
      env: {
        elapsed: 0,
        wind: 0,
        targetWind: lvl.windRange[1] * 0.6,
        windChangeTimer: 3.2,
        windRange: [...lvl.windRange],
        targets: instantiateLevelTargets(lvl)
      }
    };
    this.effects.pushToast(`第 ${lvl.id} 关：${lvl.name}`, lvl.subtitle, '#00F5D4');
  }

  startEndlessMode() {
    const wave1 = generateEndlessWave(1);
    this.ui.clearRegions();
    this.scene = 'playing';
    this.state = {
      ...this.createEmptyPlayState(),
      mode: 'endless',
      wave: 1,
      ringsLeft: 10,
      timeLeft: null,
      env: {
        elapsed: 0,
        wind: 0,
        targetWind: 0,
        windChangeTimer: 3.5,
        windRange: [...wave1.windRange],
        targets: wave1.targets
      }
    };
    this.effects.pushToast('♾️ 无尽街机挑战开启', '清空奖品晋级下一波 · 每3连击奖+1圈!', '#FF2A85');
  }

  recordPointerSample(pt) {
    const rawNow = typeof this.adapter.now === 'function' ? this.adapter.now() : 0;
    const nowMs = rawNow > 0 ? rawNow : this.timeSec * 1000;
    this.state.pointerHistory.push({ x: pt.x, y: pt.y, t: nowMs });
    const cutoff = nowMs - 140;
    while (this.state.pointerHistory.length > 2 && this.state.pointerHistory[0].t < cutoff) {
      this.state.pointerHistory.shift();
    }
  }

  /**
   * 计算瞄准期间第一人称右手与持圈的跟手坐标及三维倾角
   */
  getAimHandPose() {
    const vw = this.viewport ? this.viewport.width : 450;
    const centerX = vw * 0.5;
    const baseY = 696;

    if (!this.state.aiming || !this.state.aimStart || !this.state.aimCurrent) {
      const near = screenToWorldAtNearPlane(centerX, baseY, vw);
      return {
        screenX: centerX,
        screenY: baseY,
        worldX: near.worldX,
        worldY: near.worldY,
        pitch: -0.15,
        roll: 0.04
      };
    }

    const dx = this.state.aimCurrent.x - this.state.aimStart.x;
    const dy = this.state.aimCurrent.y - this.state.aimStart.y;
    const power = this.state.aimParams && this.state.aimParams.valid ? this.state.aimParams.power : 0;
    const maxOffX = Math.round(vw * 0.25);

    let offsetX;
    let offsetY;
    let roll;
    let pitch;

    if (dy <= 0) {
      offsetX = Math.max(-maxOffX, Math.min(maxOffX, dx * 0.52));
      offsetY = Math.max(-42, Math.min(10, dy * 0.24));
      roll = Math.max(-0.26, Math.min(0.26, dx * 0.0024));
      pitch = -0.18 - power * 0.22;
    } else {
      offsetX = Math.max(-maxOffX, Math.min(maxOffX, dx * 0.44));
      offsetY = Math.max(0, Math.min(30, dy * 0.26));
      roll = Math.max(-0.26, Math.min(0.26, -dx * 0.0024));
      pitch = -0.20 - power * 0.24;
    }

    const screenX = centerX + offsetX;
    const screenY = baseY + offsetY;
    const near = screenToWorldAtNearPlane(screenX, screenY, vw);

    return {
      screenX,
      screenY,
      worldX: near.worldX,
      worldY: near.worldY,
      pitch,
      roll
    };
  }

  handlePointerDown(pt) {
    this.audio.unlock();

    // 法宝说明弹窗打开时优先响应弹窗区域，严禁穿透到底层误触发拉弓投圈
    if (this.uiState.showItemHelp) {
      const modalHit = this.ui.findRegionAt(pt.x, pt.y);
      if (modalHit) {
        this.handleRegionAction(modalHit);
      } else {
        this.uiState.showItemHelp = false;
      }
      return;
    }

    const hit = this.ui.findRegionAt(pt.x, pt.y);
    if (hit) {
      this.handleRegionAction(hit);
      return;
    }

    if (this.scene === 'playing' && !this.state.settlement && this.state.ringsLeft > 0) {
      this.state.aiming = true;
      this.state.aimStart = pt;
      this.state.aimCurrent = pt;
      this.state.chargeTimer = 0;
      this.state.pointerHistory = [];
      this.recordPointerSample(pt);
      this.state.handAnim.phase = 'ready';
      this.state.handAnim.timer = 0;
      this.state.aimParams = screenAimToLaunchParams(pt, pt);
    }
  }

  handlePointerMove(pt) {
    if (this.scene === 'playing' && this.state.aiming) {
      this.state.aimCurrent = pt;
      this.recordPointerSample(pt);
      const flickPreview = computeFlickLaunchParams(this.state.pointerHistory, this.state.aimStart, pt);
      this.state.aimParams = flickPreview || screenAimToLaunchParams(this.state.aimStart, pt);
    }
  }

  handlePointerUp(pt) {
    if (this.scene !== 'playing' || !this.state.aiming) return;
    this.state.aimCurrent = pt;
    this.recordPointerSample(pt);

    // 优先检测是否触发了拟真「向前快甩 (Flick)」手势，否则回退为拖拽/拉弓瞄准参数
    const flickParams = computeFlickLaunchParams(this.state.pointerHistory, this.state.aimStart, pt);
    const params = flickParams || screenAimToLaunchParams(this.state.aimStart, pt);
    const releasePose = this.getAimHandPose();

    this.state.aiming = false;
    this.state.pointerHistory = [];
    if (params.valid && this.state.ringsLeft > 0 && !this.state.settlement) {
      this.launchRingWithParams(params, null, releasePose);
    }
  }

  handleRegionAction(region) {
    const { id } = region;

    if (id === 'noop_modal_card') {
      return;
    }

    this.audio.playUiClick();

    if (id === 'open_item_help') {
      this.state.aiming = false;
      this.uiState.showItemHelp = true;
      return;
    }

    if (id === 'close_item_help') {
      this.uiState.showItemHelp = false;
      return;
    }

    if (id === 'toggle_mute') {
      const muted = this.audio.toggleMuted();
      this.store.profile.muted = muted;
      this.store.save();
      return;
    }

    if (id === 'back_home' || id === 'exit_stage') {
      this.uiState.showItemHelp = false;
      this.effects.clearGameplayEffects();
      this.scene = 'home';
      return;
    }

    if (id === 'start_campaign') {
      this.startCampaignLevel(this.store.profile.unlockedLevel);
      return;
    }

    if (id === 'start_endless') {
      this.startEndlessMode();
      return;
    }

    if (id === 'open_levels') {
      this.effects.clearGameplayEffects();
      this.scene = 'levels';
      return;
    }

    if (id === 'open_leaderboard') {
      this.effects.clearGameplayEffects();
      this.scene = 'leaderboard';
      return;
    }

    if (id === 'open_shop') {
      this.effects.clearGameplayEffects();
      this.scene = 'shop';
      return;
    }

    if (id === 'open_codex') {
      this.effects.clearGameplayEffects();
      this.scene = 'codex';
      return;
    }

    if (id.startsWith('play_level_')) {
      this.startCampaignLevel(region.levelId);
      return;
    }

    if (id.startsWith('lb_tab_')) {
      this.uiState.leaderboardTab = region.tab;
      return;
    }

    if (id.startsWith('set_diff_')) {
      const diffId = id.replace('set_diff_', '');
      this.store.setDifficulty(diffId);
      const cfg = getDifficultyConfig(diffId);
      this.effects.pushToast(`已切换难度：${cfg.fullName}`, cfg.detailDesc, cfg.badgeColor);
      return;
    }

    if (id === 'cycle_difficulty') {
      const nextId = this.store.cycleDifficulty();
      const cfg = getDifficultyConfig(nextId);
      this.effects.pushToast(`当前难度：${cfg.fullName}`, cfg.detailDesc, cfg.badgeColor);
      return;
    }

    if (id === 'cycle_nickname') {
      const next = this.store.cyclePresetNickname();
      this.effects.pushToast('已切换老街称号', `当前昵称：${next}`, '#F2B84B');
      return;
    }

    if (id === 'edit_nickname') {
      this.adapter.requestNickname(this.store.profile.nickname).then((val) => {
        if (val) {
          const updated = this.store.setNickname(val);
          this.effects.pushToast('昵称已更新', `选手：${updated}`, '#3D9970');
        }
      });
      return;
    }

    if (id.startsWith('skin_action_')) {
      const skinId = id.replace('skin_action_', '');
      const res = this.store.buyOrEquipSkin(skinId);
      if (res.ok) {
        this.effects.pushToast(
          res.action === 'equipped' ? `已换上「${res.skin.name}」` : `🎉 解锁并换上「${res.skin.name}」!`,
          res.skin.desc,
          res.skin.outerColor
        );
      } else {
        this.effects.pushToast('暂时无法解锁该套圈', res.reason, '#D93829');
      }
      return;
    }

    if (id.startsWith('buy_item_')) {
      const itemId = id.replace('buy_item_', '');
      const res = this.store.buyItem(itemId);
      if (res.ok) {
        this.effects.pushToast('地摊法宝补货成功!', `当前持有 ×${res.count}`, '#3D9970');
      } else {
        this.effects.pushToast('铜钱不足', '多套几局闯关或无尽夜市攒点铜钱吧!', '#D93829');
      }
      return;
    }

    if (id.startsWith('use_item_')) {
      const itemId = region.itemId;
      if (this.state.activeItemFlags[itemId]) {
        this.state.activeItemFlags[itemId] = false;
        return;
      }
      const have = this.store.profile.items[itemId] || 0;
      if (have > 0) {
        this.state.activeItemFlags[itemId] = true;
      } else {
        const bought = this.store.buyItem(itemId);
        if (bought.ok) {
          this.state.activeItemFlags[itemId] = true;
          this.effects.pushToast('已用铜钱添置并启用该法宝!', '', '#FFD166');
        } else {
          this.effects.pushToast('法宝已用完且铜钱不足', '', '#FF5C77');
        }
      }
      return;
    }

    if (id.startsWith('codex_tab_')) {
      this.uiState.codexTab = region.tab;
      return;
    }

    if (id.startsWith('select_prize_')) {
      this.uiState.selectedPrizeId = region.prizeId;
      return;
    }

    if (id === 'settlement_retry') {
      if (this.state.mode === 'endless') {
        this.startEndlessMode();
      } else {
        this.startCampaignLevel(this.state.levelDef.id);
      }
      return;
    }

    if (id === 'settlement_next') {
      const nextId = Math.min(10, this.state.levelDef.id + 1);
      this.startCampaignLevel(nextId);
    }
  }

  launchRingWithParams(aimParams, forcePerfect = null, releasePose = null) {
    const rq = computeReleaseQuality(this.state.chargeTimer);
    const isFlick = aimParams.mode === 'flick';
    const isPerfect = forcePerfect !== null ? Boolean(forcePerfect) : rq.isPerfect;
    const feverActive = this.state.feverTimer > 0;
    const vw = this.viewport ? this.viewport.width : 450;
    const defaultNear = screenToWorldAtNearPlane(vw * 0.5, 696, vw);
    const pose = releasePose || {
      screenX: vw * 0.5,
      screenY: 696,
      worldX: defaultNear.worldX,
      worldY: defaultNear.worldY
    };

    // 扣除已激活的主动道具库存
    const flags = { ...this.state.activeItemFlags };
    for (const key of Object.keys(flags)) {
      if (flags[key]) {
        const ok = this.store.consumeItem(key);
        if (!ok) flags[key] = false;
      }
      this.state.activeItemFlags[key] = false;
    }

    const ring = createRingFlight({
      aimX: aimParams.aimX,
      aimZ: aimParams.aimZ,
      startX: pose.worldX,
      startY: pose.worldY,
      wind: this.state.env.wind,
      difficulty: this.store.profile.difficulty,
      isPerfect,
      giantRing: flags.giant_ring,
      magnetRing: flags.magnet_ring,
      laserSight: flags.laser_sight,
      feverActive,
      skinId: this.store.profile.equippedSkin,
      targets: this.state.env.targets
    });

    this.state.ringsLeft = Math.max(0, this.state.ringsLeft - 1);
    this.state.throwsCount += 1;
    this.state.activeRings.push(ring);

    // 触发第一人称抖腕前甩跟随动画 -> 随后从竹筐抽圈上膛
    this.state.handAnim = {
      phase: 'follow_through',
      timer: 0,
      releaseX: pose.screenX,
      releaseY: pose.screenY,
      flickDirX: Math.max(-1, Math.min(1, (aimParams.aimX - pose.worldX) / 145))
    };

    this.audio.playToss(isPerfect, isFlick);

    if (isPerfect) {
      this.effects.spawnSparks(pose.screenX, pose.screenY - 8, '#FFD166', 14);
      this.effects.spawnFloatingText(pose.screenX, pose.screenY - 56, 'PERFECT! ×1.25', {
        color: '#FFD166',
        size: 15
      });
    }
    return ring;
  }

  /**
   * 便捷精确投掷接口（同时方便自动化实机测试直接验证空心套入/道具效果）
   */
  tossAtWorld(aimX, aimZ, { perfect = true } = {}) {
    if (this.scene !== 'playing' || this.state.ringsLeft <= 0 || this.state.settlement) return null;
    return this.launchRingWithParams({ valid: true, aimX, aimZ, power: 0.6, mode: 'push' }, perfect);
  }

  addFever(amount) {
    if (this.state.feverTimer > 0) return;
    this.state.feverGauge = Math.min(100, this.state.feverGauge + amount);
    if (this.state.feverGauge >= 100) {
      this.state.feverGauge = 0;
      this.state.feverTimer = 10.0;
      this.audio.playFeverTrigger();
      this.adapter.vibrate('heavy');
      this.effects.triggerShake(8, 0.3);
      const cx = this.viewport ? this.viewport.width * 0.5 : 225;
      this.effects.spawnConfetti(cx, 340, 38);
      this.effects.spawnFloatingText(cx, 290, '🏮 鸿运当头 · 双倍! 🏮', {
        color: '#F2B84B',
        size: 25,
        subtext: '10秒全场得分 2.0X + 定风稳流!'
      });
      const unlocked = this.store.recordFever();
      this.announceAchievements(unlocked);
    }
  }

  announceAchievements(list) {
    for (const ach of list || []) {
      this.effects.pushToast(`🏅 解锁成就：${ach.name}`, `奖励 +🪙${ach.rewardCoins} · ${ach.desc}`, '#FFD166');
    }
  }

  /**
   * 赋予套圈三维反弹初速度与翻滚角速度（用于磕顶弹飞、撞壁反弹、护盾弹开或落空弹跳）
   */
  startRingBounce(ring, { dx = 0, dzWorld = 0, vyBoost = 180 } = {}) {
    ring.state = 'bouncing';
    ring.enteredTarget = null;
    ring.enteredTargets = [];
    ring.enteredEntries = [];
    ring.caughtTarget = null;
    ring.wobbleTime = 0;
    const norm = Math.hypot(dx, dzWorld) || 1;
    const nx = dx / norm;
    const nz = dzWorld / norm;
    ring.vx = nx * (95 + Math.random() * 35);
    ring.vz = (nz * 72) / 340;
    ring.vyCurrent = vyBoost;
    ring.pitchVel = (nz >= 0 ? 1 : -1) * (6.5 + Math.random() * 3);
    ring.rollVel = (nx >= 0 ? 1 : -1) * (7.5 + Math.random() * 3);
  }

  /**
   * 套圈接触目标顶冠/脖颈或阶梯台面时的即时物理响应：
   * - 命中无护盾目标：先进入挂脖摇晃(neck_hang)或沿机身滑落(sliding_down) -> 落底微颤(resting_caught) -> 再入袋得分！
   * - 命中护盾目标：当场击碎护盾并真实物理弹开落向台面！
   * - 磕顶/撞壁/落空：真实赋予三维法线反弹并在阶梯红毯上多次衰减弹跳与摩擦滑行！
   */
  resolveRingLanding(ring, collision3D = null) {
    const res = collision3D || evaluateRingLanding(ring, this.state.env.targets);

    if (res.outcome === 'swish' || res.outcome === 'edge_catch') {
      // 检查是否撞击在能量护盾穹顶上
      const unshieldedHits = [];
      let brokeAnyShield = false;

      for (const hit of res.hits) {
        const tgt = hit.target;
        const baseY = getTargetBaseY(tgt);
        const proj = projectWorldToScreen(tgt.x, baseY + 22, tgt.z);

        if (tgt.shieldHp > 0) {
          brokeAnyShield = true;
          tgt.shieldHp -= 1;
          tgt.hitTiltVel = (ring.x >= tgt.x ? -1 : 1) * 4.2;
          this.state.score += 80;
          this.addFever(18);
          this.audio.playShieldBreak();
          this.adapter.vibrate('medium');
          this.effects.spawnShockwave(proj.x, proj.y, { color: '#00F5D4', maxRadius: 68 });
          this.effects.spawnSparks(proj.x, proj.y, '#00F5D4', 18);
          this.effects.spawnFloatingText(proj.x, proj.y - 16, '🛡 破盾! +80', {
            color: '#00F5D4',
            size: 19,
            subtext: '护盾已瓦解，再中即套取大奖!'
          });
        } else {
          unshieldedHits.push(hit);
        }
      }

      if (unshieldedHits.length === 0 && brokeAnyShield) {
        for (const hit of res.hits) {
          if (hit.target.isGhost) hit.target.ghostLocked = false;
        }
        this.state.combo += 1;
        this.state.bestSessionCombo = Math.max(this.state.bestSessionCombo, this.state.combo);
        const firstTgt = res.hits[0].target;
        this.startRingBounce(ring, {
          dx: (ring.x - firstTgt.x) || 18,
          dzWorld: -28,
          vyBoost: 175
        });
        return;
      }

      // 严格「一圈一物」兜底锁定：单枚套圈只捕获最正中的唯一 1 件奖品，绝不连带消除旁边的奖品！
      const verifiedHits = filterValidMultiCatchHits(ring, unshieldedHits).slice(0, 1);
      const primary = verifiedHits[0].target;
      primary.pendingCatch = true;
      if (primary.isGhost) {
        primary.ghostLocked = true;
        primary.ghostSolid = true;
      }
      primary.hitTiltVel = (ring.x >= primary.x ? -1 : 1) * (res.outcome === 'swish' ? 2.0 : 4.8);

      ring.caughtTarget = primary;
      ring.pendingOutcome = {
        outcome: verifiedHits[0].quality || res.outcome,
        hits: verifiedHits,
        multiCatch: false
      };

      const baseY = getTargetBaseY(primary);
      const neckH = Math.min(22, (primary.height || 38) * 0.56);

      if (res.outcome === 'edge_catch') {
        // 挂脖悬念摇晃后再滑落套底
        ring.state = 'neck_hang';
        ring.wobbleTime = 0;
        ring.hangDir = ring.x >= primary.x ? 1 : -1;
        ring.y = Math.max(ring.y, baseY + neckH);
        this.audio.playNeckHang();
        this.adapter.vibrate('light');
        const np = projectWorldToScreen(primary.x, baseY + neckH, primary.z);
        this.effects.spawnSparks(np.x, np.y, '#FFE599', 8);
      } else {
        // 空心入套：顺滑穿过奖品顶部直落底座
        ring.state = 'sliding_down';
        ring.wobbleTime = 0;
        ring.slideStartY = Math.max(ring.y, baseY + neckH);
        ring.slideTargetY = baseY + 1.5;
      }
      return;
    }

    if (res.outcome === 'hazard') {
      const bomb = res.hits[0].target;
      const baseY = getTargetBaseY(bomb);
      const proj = projectWorldToScreen(bomb.x, baseY + 18, bomb.z);
      bomb.hitTiltVel = (ring.x >= bomb.x ? -1 : 1) * 6.5;
      this.startRingBounce(ring, {
        dx: (ring.x - bomb.x) || -24,
        dzWorld: -36,
        vyBoost: 235
      });

      this.state.combo = 0;
      this.state.score = Math.max(0, this.state.score - 120);
      this.audio.playBombShock();
      this.adapter.vibrate('heavy');
      this.effects.triggerShake(11, 0.34);
      this.effects.spawnShockwave(proj.x, proj.y, { color: '#D93829', maxRadius: 74, lineWidth: 4.5 });
      this.effects.spawnSparks(proj.x, proj.y, '#3D9970', 18);
      this.effects.spawnFloatingText(proj.x, proj.y - 16, '🌵 仙人掌扎手 -120', {
        color: '#FF6B6B',
        size: 20,
        subtext: '连中已中断!'
      });
      return;
    }

    if (res.outcome === 'rim_bounce') {
      const b = res.bouncedTarget;
      const baseY = getTargetBaseY(b.target);
      const proj = projectWorldToScreen(b.target.x, baseY + 22, b.target.z);
      b.target.hitTiltVel = (b.dx >= 0 ? -1 : 1) * 5.4;
      this.startRingBounce(ring, {
        dx: b.dx || 20,
        dzWorld: b.dzWorld || -18,
        vyBoost: b.hitSide ? 118 : 195
      });

      this.state.combo = 0;
      this.audio.playRimBounce();
      this.adapter.vibrate('light');
      this.effects.spawnSparks(proj.x, proj.y, '#FFD166', 10);
      return;
    }

    // 落空接触红毯阶梯台面：触发真实多次衰减弹跳与绒布摩擦滑停
    this.state.combo = 0;
    const floorY = getBoothSurfaceHeight(ring.z);
    ring.y = floorY;
    ring.state = 'bouncing';
    ring.bounceCount = 1;
    const impactSpeed = Math.abs(ring.vyCurrent || 210);
    ring.vyCurrent = Math.min(185, impactSpeed * 0.42);
    ring.vx *= 0.58;
    ring.vz *= 0.52;
    ring.pitchVel = (Math.random() - 0.5) * 7.5;
    ring.rollVel = (Math.random() - 0.5) * 8.5;
    this.audio.playTableBounce(Math.min(1, impactSpeed / 250));
  }

  /**
   * 套圈沿奖品滑落到底座并套稳约 0.5s 后，执行流光入袋与加分结算
   */
  finalizeRingCatch(ring) {
    const res = ring.pendingOutcome;
    if (!res || !res.hits || res.hits.length === 0) return;

    const hit = res.hits[0];
    const tgt = hit.target;
    this.state.combo += 1;
    this.state.bestSessionCombo = Math.max(this.state.bestSessionCombo, this.state.combo);

    if (this.state.mode === 'endless' && this.state.combo > 0 && this.state.combo % 3 === 0) {
      this.state.ringsLeft += 1;
      this.effects.pushToast(`🔥 ${this.state.combo} 连击奖励!`, '额外获赠 +1 枚套圈!', '#00F5D4');
    }

    tgt.pendingCatch = false;
    if (!tgt.captured) {
      tgt.captured = true;

      const baseY = getTargetBaseY(tgt);
      const proj = projectWorldToScreen(tgt.x, baseY + 20, tgt.z);
      const isSwish = hit.quality === 'swish';

      const diffCfg = getDifficultyConfig(ring.difficulty || this.store.profile.difficulty);
      const pts = calculateCatchScore({
        baseScore: tgt.baseScore,
        pedestalMultiplier: tgt.pedestalMultiplier || 1,
        isSwish,
        isPerfect: ring.isPerfect,
        combo: this.state.combo,
        feverActive: this.state.feverTimer > 0,
        multiCatch: false,
        difficulty: diffCfg.id
      });
      this.state.score += pts;

      // 奇遇特殊道具效果
      if (tgt.prizeId === 'mystery_box') {
        this.audio.playMysteryOpen();
        const roll = this.state.throwsCount % 3;
        if (roll === 0) {
          this.state.score += 380;
          this.effects.pushToast('🧧 锦鲤福袋爆彩!', '喜获吉祥彩头 +380 分!', '#F2B84B');
        } else if (roll === 1) {
          this.state.ringsLeft += 2;
          this.effects.pushToast('🧧 福袋老板送圈!', '额外获赠 +2 枚套圈!', '#3D9970');
        } else {
          const pick = ITEM_LIST[Math.floor(Math.random() * ITEM_LIST.length)];
          this.store.grantItem(pick.id, 1);
          this.effects.pushToast('🧧 福袋摸出法宝!', `获得「${pick.name}」×1`, '#D93829');
        }
      } else if (tgt.prizeId === 'hourglass') {
        if (this.state.timeLeft !== null) {
          this.state.timeLeft += 8;
          this.effects.spawnFloatingText(proj.x, proj.y - 34, '⏱ 加时 +8s!', { color: '#F2B84B', size: 18 });
        } else {
          this.state.score += 120;
        }
      } else if (tgt.prizeId === 'cyber_dragon') {
        this.store.profile.coins += 120;
        this.effects.spawnConfetti(proj.x, proj.y, 55);
        this.effects.triggerShake(10, 0.36);
        this.effects.pushToast('🐉 抱走镇摊纯金祥龙!', '老板敲锣送喜 · 赏钱 +120!', '#F2B84B');
      }

      const feverGain = (isSwish ? 35 : 22) + (ring.isPerfect ? 14 : 0) + (tgt.prizeId === 'energy_star' ? 48 : 0);
      this.addFever(feverGain);

      const tags = [];
      if (isSwish) tags.push('空心入套×1.5');
      if (ring.isPerfect) tags.push('完美抖腕');
      if (diffCfg.scoreMultiplier > 1) tags.push(`${diffCfg.name}×${diffCfg.scoreMultiplier}`);
      if (this.state.combo >= 2) tags.push(`${this.state.combo}连中`);

      if (isSwish) {
        this.audio.playSwish(this.state.combo);
        this.adapter.vibrate('medium');
        this.effects.triggerShake(5, 0.18);
        this.effects.spawnShockwave(proj.x, proj.y, { color: '#FFD166', maxRadius: 76, lineWidth: 4.5 });
        this.effects.spawnConfetti(proj.x, proj.y, 24);
      } else {
        this.audio.playCatch(this.state.combo, res.multiCatch);
        this.adapter.vibrate('light');
        this.effects.spawnShockwave(proj.x, proj.y, { color: '#00F5D4', maxRadius: 56, lineWidth: 3 });
        this.effects.spawnSparks(proj.x, proj.y, '#00F5D4', 12);
      }

      this.effects.spawnFloatingText(proj.x, proj.y - 14, `+${pts}`, {
        color: isSwish ? '#FFD166' : '#00F5D4',
        size: isSwish ? 24 : 20,
        subtext: tags.join(' · ')
      });

      const newlyUnlocked = this.store.recordCatch({
        prizeId: tgt.prizeId,
        isSwish,
        isPerfect: ring.isPerfect,
        combo: this.state.combo,
        multiCatch: false
      });
      this.announceAchievements(newlyUnlocked);
    }
  }

  checkStageEndOrWaveRefresh(dt) {
    if (this.state.settlement) return;

    const nonHazardRemaining = this.state.env.targets.filter((t) => !t.isHazard && !t.captured);
    // 包含飞行中以及正在挂脖摇晃、顺滑落底即将得分的套圈，杜绝最后一圈挂脖时提前弹结算窗！
    const anyRingPending = this.state.activeRings.some((r) => isRingPendingCatch(r));

    if (this.state.mode === 'endless') {
      if (nonHazardRemaining.length === 0 && !anyRingPending) {
        this.state.wave += 1;
        const nextWave = generateEndlessWave(this.state.wave);
        this.state.ringsLeft += nextWave.bonusRings;
        this.state.env.targets = nextWave.targets;
        this.state.env.windRange = [...nextWave.windRange];
        this.effects.spawnConfetti(225, 360, 32);
        this.effects.pushToast(
          `🌊 晋级第 ${this.state.wave} 波${nextWave.isBossWave ? ' · 神龙降临!' : '!'}`,
          `清台奖励 +${nextWave.bonusRings} 枚套圈!`,
          '#FFD166'
        );
        return;
      }

      if (this.state.ringsLeft === 0 && !anyRingPending) {
        this.state.endSettleDelay += dt;
        if (this.state.endSettleDelay >= 0.52) {
          const { coinsEarned, newlyUnlocked } = this.store.recordEndlessRun({
            score: this.state.score,
            wave: this.state.wave,
            difficulty: this.store.profile.difficulty
          });
          this.announceAchievements(newlyUnlocked);
          this.audio.playVictory(2);
          this.state.settlement = {
            passed: true,
            stars: 3,
            baseScore: this.state.score,
            ringBonus: 0,
            finalScore: this.state.score,
            coinsEarned,
            difficulty: this.store.profile.difficulty
          };
        }
      }
      return;
    }

    // 闯关模式结束条件：全部奖品清空 / 倒计时归零 / 套圈耗尽（且无待结算套圈）
    const allCleared = nonHazardRemaining.length === 0;
    const timeExpired = this.state.timeLeft !== null && this.state.timeLeft <= 0;
    const outOfRings = this.state.ringsLeft === 0;

    if ((allCleared || timeExpired || outOfRings) && !anyRingPending) {
      this.state.endSettleDelay += dt;
      const waitThreshold = allCleared ? 0.34 : 0.55;
      if (this.state.endSettleDelay >= waitThreshold) {
        const result = evaluateLevelSettlement({
          levelDef: this.state.levelDef,
          score: this.state.score,
          ringsLeft: this.state.ringsLeft,
          allCleared,
          difficulty: this.store.profile.difficulty
        });
        const newlyUnlocked = this.store.recordCampaignSettlement(this.state.levelDef.id, result);
        this.announceAchievements(newlyUnlocked);
        if (result.passed) {
          this.audio.playVictory(result.stars);
          this.effects.spawnConfetti(225, 280, 42);
        } else {
          this.audio.playGameOver();
        }
        this.state.settlement = result;
      }
    }
  }

  update(dt) {
    this.timeSec += dt;
    const feverActive = this.scene === 'playing' && this.state.feverTimer > 0;

    this.audio.tickBgm(dt, {
      active: this.scene === 'playing' && !this.state.settlement,
      fever: feverActive
    });

    if (this.scene === 'playing') {
      const diffCfg = getDifficultyConfig(this.store.profile.difficulty);
      if (!this.state.settlement) {
        updateStageEnvironment(this.state.env, dt, diffCfg.id);

        // 更新第一人称手部抖腕出手与竹筐抽圈上膛状态机
        if (this.state.handAnim.phase === 'follow_through') {
          this.state.handAnim.timer += dt;
          if (this.state.handAnim.timer >= 0.24) {
            this.state.handAnim.phase = this.state.ringsLeft > 0 ? 'reload' : 'ready';
            this.state.handAnim.timer = 0;
          }
        } else if (this.state.handAnim.phase === 'reload') {
          this.state.handAnim.timer += dt;
          if (this.state.handAnim.timer >= 0.28) {
            this.state.handAnim.phase = 'ready';
            this.state.handAnim.timer = 0;
          }
        }

        if (this.state.aiming) {
          this.state.chargeTimer += dt;
          if (this.state.aimParams && this.state.aimParams.valid) {
            const rq = computeReleaseQuality(this.state.chargeTimer);
            this.audio.playChargePulse(this.state.aimParams.power, rq.isPerfect);
          }
        }

        if (this.state.feverTimer > 0) {
          this.state.feverTimer = Math.max(0, this.state.feverTimer - dt);
        }

        if (this.state.timeLeft !== null && this.state.timeLeft > 0) {
          this.state.timeLeft = Math.max(0, this.state.timeLeft - dt);
        }

        for (const ring of this.state.activeRings) {
          const stepRes = stepRingFlight(ring, dt, this.state.env.targets);
          if (stepRes.landed) {
            this.resolveRingLanding(ring, stepRes.collision3D || null);
          } else if (stepRes.settledOnBase) {
            this.audio.playSlideSettle();
            if (ring.caughtTarget) {
              ring.caughtTarget.hitTiltVel += (Math.random() > 0.5 ? 1 : -1) * 1.5;
            }
          } else if (stepRes.readyToFinalizeCatch) {
            this.finalizeRingCatch(ring);
          } else if (stepRes.tableBounce) {
            this.audio.playTableBounce(stepRes.bounceIntensity);
          } else if (stepRes.tableSettle) {
            this.audio.playTableSettle();
          }
        }
        this.state.activeRings = this.state.activeRings.filter((r) => r.state !== 'done');

        this.checkStageEndOrWaveRefresh(dt);
      }

      this.effects.update(dt, this.state.env.wind * diffCfg.windMultiplier, this.viewport.width);
    } else {
      this.effects.update(dt, 0, this.viewport.width);
    }
  }

  render() {
    const ctx = this.adapter.getContext();
    if (!ctx) return;

    this.viewport = this.adapter.getViewport();
    setStageViewWidth(this.viewport.width);
    this.ui.clearRegions();
    const shake = this.effects.getShakeOffset();

    ctx.save();
    if (shake.x !== 0 || shake.y !== 0) {
      ctx.translate(shake.x, shake.y);
    }

    switch (this.scene) {
      case 'home':
        this.ui.renderHomeScene(ctx, this, this.timeSec);
        break;
      case 'levels':
        this.ui.renderLevelsScene(ctx, this, this.timeSec);
        break;
      case 'playing':
        this.ui.renderPlayingScene(ctx, this, this.timeSec);
        break;
      case 'leaderboard':
        this.ui.renderLeaderboardScene(ctx, this, this.timeSec);
        break;
      case 'shop':
        this.ui.renderShopScene(ctx, this, this.timeSec);
        break;
      case 'codex':
        this.ui.renderCodexScene(ctx, this, this.timeSec);
        break;
      default:
        this.ui.renderHomeScene(ctx, this, this.timeSec);
    }

    this.effects.renderForegroundEffects(ctx, this.timeSec, {
      feverActive: this.scene === 'playing' && this.state.feverTimer > 0,
      combo: this.scene === 'playing' ? this.state.combo : 0,
      viewWidth: this.viewport.width
    });

    if (this.uiState.showItemHelp) {
      this.ui.renderItemHelpModal(ctx, this, this.timeSec);
    }

    ctx.restore();
  }

  getInteractiveRegions() {
    return [...this.ui.hitRegions];
  }
}


  if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') {
    const adapter = createWxAdapter(wx);
    const game = new NeonRingTossGame(adapter);
    game.start();
    globalThis.__NEON_RING_TOSS_WX__ = game;
  }
})();
