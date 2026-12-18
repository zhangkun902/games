/**
 * 《霓虹套圈王 (Neon Ring Toss)》— 微信小游戏无 DOM 纯 Canvas 2D 构建产物
 * 由 scripts/build-wx.mjs 自动打包生成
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

  const canvas = wxApi.createCanvas();
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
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
      x: Math.max(0, Math.min(LOGICAL_WIDTH, (touch.clientX / winW) * LOGICAL_WIDTH)),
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
        width: LOGICAL_WIDTH,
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

  playToss(isPerfect = false) {
    this.playTone({ freq: 210, endFreq: 620, type: 'sine', duration: 0.19, gain: 0.11 });
    if (isPerfect) {
      this.playTone({ freq: 880, endFreq: 1320, type: 'triangle', duration: 0.18, gain: 0.11, delay: 0.04 });
      this.playTone({ freq: 1320, endFreq: 1760, type: 'sine', duration: 0.22, gain: 0.09, delay: 0.10 });
    }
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

// ---- [data/prizes.js] ----
const PRIZE_CATALOG = {
  rubber_duck: {
    id: 'rubber_duck',
    name: '赛博小黄鸭',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 100,
    neckRadius: 11,
    bodyRadius: 18,
    height: 34,
    primaryColor: '#FFD60A',
    accentColor: '#00F5D4',
    desc: '戴着霓虹护目镜的夜市人气王小黄鸭，新手练习空心绝杀的最佳拍档。'
  },
  neon_cola: {
    id: 'neon_cola',
    name: '霓虹冰爽可乐',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 120,
    neckRadius: 10,
    bodyRadius: 15,
    height: 38,
    primaryColor: '#FF2A85',
    accentColor: '#00F5D4',
    desc: '罐身流淌电光青与洋红气泡的特调汽水，细长瓶身十分适合精准套取。'
  },
  lucky_cat: {
    id: 'lucky_cat',
    name: '流光招财猫',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 180,
    neckRadius: 12,
    bodyRadius: 20,
    height: 40,
    primaryColor: '#FFF3E2',
    accentColor: '#FFD166',
    desc: '不停挥爪招财的国潮机械福猫，胸前悬挂发光霓虹金币，套中额外喜庆。'
  },
  astronaut: {
    id: 'astronaut',
    name: '潮玩宇航员',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 240,
    neckRadius: 12,
    bodyRadius: 19,
    height: 44,
    primaryColor: '#E0FBFC',
    accentColor: '#9B5DE5',
    desc: '镀金反射面罩搭配等离子喷气背包的限定潮玩公仔。'
  },
  crystal_orb: {
    id: 'crystal_orb',
    name: '星云水晶球',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 260,
    neckRadius: 13,
    bodyRadius: 20,
    height: 40,
    primaryColor: '#72EFDD',
    accentColor: '#F72585',
    desc: '内部封存旋转赛博星云的通透水晶球，折射出梦幻极光。'
  },
  retro_handheld: {
    id: 'retro_handheld',
    name: '复古霓虹掌机',
    rarity: 'epic',
    rarityLabel: '史诗',
    baseScore: 320,
    neckRadius: 13,
    bodyRadius: 21,
    height: 44,
    primaryColor: '#7B2CBF',
    accentColor: '#00F5D4',
    desc: '点亮像素屏幕的透明紫限定掌机，资深街机玩家梦寐以求的藏品。'
  },
  cyber_lantern: {
    id: 'cyber_lantern',
    name: '国潮赛博花灯',
    rarity: 'epic',
    rarityLabel: '史诗',
    baseScore: 350,
    neckRadius: 12,
    bodyRadius: 21,
    height: 46,
    primaryColor: '#FF2A85',
    accentColor: '#FFD166',
    desc: '六角鎏金骨架配全息流苏的国潮宫灯，点亮整条赛博夜市街区。'
  },
  golden_trophy: {
    id: 'golden_trophy',
    name: '传奇黄金奖杯',
    rarity: 'legendary',
    rarityLabel: '传说',
    baseScore: 460,
    neckRadius: 13,
    bodyRadius: 22,
    height: 50,
    primaryColor: '#FFD166',
    accentColor: '#FFF3B0',
    desc: '专属聚光灯照耀的纯金冠军圣杯，高分冲星的必争目标。'
  },
  mystery_box: {
    id: 'mystery_box',
    name: '神秘霓虹盲盒',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 160,
    neckRadius: 13,
    bodyRadius: 20,
    height: 38,
    primaryColor: '#9B5DE5',
    accentColor: '#00F5D4',
    isSpecial: true,
    desc: '全息问号潮玩盲盒！套中后随机开出：+380 暴击大奖、+2 枚套圈或随机主动道具。'
  },
  hourglass: {
    id: 'hourglass',
    name: '极速加时沙漏',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 130,
    neckRadius: 11,
    bodyRadius: 17,
    height: 42,
    primaryColor: '#00BBF9',
    accentColor: '#FFD166',
    isSpecial: true,
    timeBonus: 8,
    desc: '流淌星砂的时空沙漏，限时关卡套中立即延长 +8 秒倒计时！'
  },
  energy_star: {
    id: 'energy_star',
    name: '狂热能量星',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 150,
    neckRadius: 11,
    bodyRadius: 18,
    height: 40,
    primaryColor: '#00F5D4',
    accentColor: '#FF2A85',
    isSpecial: true,
    feverBonus: 48,
    desc: '高能等离子星核，套中瞬间注入 +48% FEVER 狂热能量！'
  },
  bomb_peg: {
    id: 'bomb_peg',
    name: '高压电击炸弹桩',
    rarity: 'hazard',
    rarityLabel: '危险',
    baseScore: -120,
    neckRadius: 12,
    bodyRadius: 18,
    height: 36,
    primaryColor: '#FF3355',
    accentColor: '#FFE600',
    isHazard: true,
    desc: '缠绕高压电弧的危险警示桩！误套将扣除 120 分并中断当前连击。'
  },
  cyber_dragon: {
    id: 'cyber_dragon',
    name: '终极Boss·赛博神龙',
    rarity: 'mythic',
    rarityLabel: '神话Boss',
    baseScore: 850,
    neckRadius: 15,
    bodyRadius: 26,
    height: 62,
    primaryColor: '#FFD166',
    accentColor: '#00F5D4',
    isBoss: true,
    desc: '盘踞夜市之巅的国潮机甲神龙，口衔霓虹龙珠，突破护盾将其收服即可封神！'
  }
};
const PRIZE_LIST = Object.values(PRIZE_CATALOG);
const ACTIVE_ITEMS = {
  giant_ring: {
    id: 'giant_ring',
    name: '巨无霸大圈',
    shortName: '大圈',
    cost: 60,
    color: '#FFD166',
    icon: '◎',
    desc: '本回合套圈内径扩大 +45%，轻松触发一箭双雕'
  },
  magnet_ring: {
    id: 'magnet_ring',
    name: '磁力引力圈',
    shortName: '磁吸',
    cost: 75,
    color: '#FF2A85',
    icon: '🧲',
    desc: '落点自动磁吸附近最高分奖品，并智能避开炸弹桩'
  },
  laser_sight: {
    id: 'laser_sight',
    name: '定风激光镜',
    shortName: '定风',
    cost: 50,
    color: '#00F5D4',
    icon: '⌖',
    desc: '本回合完全免疫横风干扰，开启全段精准激光锁点'
  }
};
const ITEM_LIST = Object.values(ACTIVE_ITEMS);

// ---- [data/skins.js] ----
const RING_SKINS = [
  {
    id: 'classic_gold',
    name: '经典流金',
    cost: 0,
    minStars: 0,
    outerColor: '#FFD166',
    innerColor: '#FFF3B0',
    glowColor: 'rgba(255, 209, 102, 0.85)',
    trailColors: ['#FFD166', '#FFF3B0', '#FF9F1C'],
    trailStyle: 'sparkle',
    desc: '夜市经典鎏金套圈，散发温暖流光与星尘拖尾。'
  },
  {
    id: 'cyber_arc',
    name: '赛博电弧',
    cost: 200,
    minStars: 0,
    outerColor: '#00F5D4',
    innerColor: '#90F1EF',
    glowColor: 'rgba(0, 245, 212, 0.9)',
    trailColors: ['#00F5D4', '#00BBF9', '#FFFFFF'],
    trailStyle: 'electric',
    desc: '高频霓虹青脉冲环，飞行时跃动细密闪电粒子。'
  },
  {
    id: 'flame_phoenix',
    name: '烈焰凤凰',
    cost: 380,
    minStars: 0,
    outerColor: '#FF2A85',
    innerColor: '#FFD166',
    glowColor: 'rgba(255, 42, 133, 0.9)',
    trailColors: ['#FF2A85', '#FF6B35', '#FFD166'],
    trailStyle: 'flame',
    desc: '赤金交织的凤凰火环，划破夜空留下炽热火羽轨迹。'
  },
  {
    id: 'aurora_ice',
    name: '极光冰晶',
    cost: 520,
    minStars: 0,
    outerColor: '#72EFDD',
    innerColor: '#C77DFF',
    glowColor: 'rgba(114, 239, 221, 0.9)',
    trailColors: ['#72EFDD', '#C77DFF', '#E0FBFC'],
    trailStyle: 'crystal',
    desc: '极地寒冰与紫罗兰极光凝结而成，绽放六角冰晶微光。'
  },
  {
    id: 'dark_matter',
    name: '暗物质引力',
    cost: 800,
    minStars: 18,
    outerColor: '#9B5DE5',
    innerColor: '#FFD166',
    glowColor: 'rgba(155, 93, 229, 0.95)',
    trailColors: ['#9B5DE5', '#F72585', '#FFD166'],
    trailStyle: 'vortex',
    desc: '传说级暗紫黑洞金边神环（18星或800币解锁），自带深空引力漩涡残影。'
  }
];
function getSkinById(skinId) {
  return RING_SKINS.find((s) => s.id === skinId) || RING_SKINS[0];
}

// ---- [data/achievements.js] ----
const ACHIEVEMENTS = [
  {
    id: 'first_catch',
    name: '初试身手',
    icon: '🎯',
    desc: '首次在夜市成功套中任意奖品',
    rewardCoins: 40,
    check: (stats) => stats.totalCatches >= 1
  },
  {
    id: 'swish_master',
    name: '空心神射',
    icon: '✨',
    desc: '累计打出 5 次零擦碰「空心绝杀 (Swish)」',
    rewardCoins: 80,
    check: (stats) => stats.totalSwishes >= 5
  },
  {
    id: 'combo_king',
    name: '连击暴走',
    icon: '🔥',
    desc: '单局达成 5 连击及以上',
    rewardCoins: 90,
    check: (stats) => stats.maxCombo >= 5
  },
  {
    id: 'double_hawk',
    name: '一箭双雕',
    icon: '🦅',
    desc: '单枚套圈同时捕获 2 件及以上奖品',
    rewardCoins: 100,
    check: (stats) => stats.multiCatchCount >= 1
  },
  {
    id: 'fever_time',
    name: '夜市狂热',
    icon: '⚡',
    desc: '攒满能量触发 FEVER 狂热时刻',
    rewardCoins: 80,
    check: (stats) => stats.feverCount >= 1
  },
  {
    id: 'dragon_slayer',
    name: '神龙驯服者',
    icon: '🐉',
    desc: '成功收服终极 Boss「赛博神龙」',
    rewardCoins: 200,
    check: (stats) => Boolean(stats.bossDefeated)
  },
  {
    id: 'collector_pro',
    name: '全图鉴收藏家',
    icon: '🏆',
    desc: '点亮至少 10 种不同夜市奖品图鉴',
    rewardCoins: 150,
    check: (stats) => Object.keys(stats.prizeCounts || {}).filter((k) => stats.prizeCounts[k] > 0).length >= 10
  },
  {
    id: 'star_champion',
    name: '霓虹满星王',
    icon: '🌟',
    desc: '闯关模式累计摘得 20 颗星章',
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
const BASE_RING_INNER_RADIUS = 28;
const GIANT_RING_SCALE = 1.45;
const GRAVITY = 560;
const WIND_ACCEL_FACTOR = 52;

/**
 * 将 2.5D 世界坐标 (x, y, z) 透视投影至 450x800 逻辑画布坐标
 */
function projectWorldToScreen(x, y = 0, z = 0) {
  const clampedZ = Math.max(-0.08, Math.min(1.18, z));
  const scale = 1 / (1 + Math.max(0, clampedZ) * 1.22);
  const floorY = -37 + 715 * scale;
  const screenX = 225 + x * scale * 1.08;
  const screenY = floorY - y * scale * 0.92;
  return {
    x: screenX,
    y: screenY,
    floorY,
    scale
  };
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
    return { valid: false, power: 0, aimX: 0, aimZ: 0.25 };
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
    aimZ
  };
}

/**
 * 根据目标世界坐标 (aimX, aimZ) 构造套圈飞行动力学状态
 */
function createRingFlight({
  aimX,
  aimZ,
  wind = 0,
  isPerfect = false,
  giantRing = false,
  magnetRing = false,
  laserSight = false,
  feverActive = false,
  skinId = 'classic_gold'
}) {
  const clampedZ = Math.max(STAGE_BOUNDS.minZ, Math.min(STAGE_BOUNDS.maxZ, aimZ));
  const clampedX = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, aimX));
  const duration = 0.54 + clampedZ * 0.34;
  const startY = 18;
  // 落点基准高度 y = 0
  const vy = (0.5 * GRAVITY * duration * duration - startY) / duration;
  const vz = clampedZ / duration;
  const vx = clampedX / duration;

  const ignoreWind = Boolean(laserSight || feverActive);
  const windScale = ignoreWind ? 0 : (isPerfect ? 0.65 : 1.0);
  const ax = wind * WIND_ACCEL_FACTOR * windScale;

  return {
    x: 0,
    y: startY,
    z: 0,
    vx,
    vy,
    vz,
    ax,
    elapsed: 0,
    duration,
    innerRadius: BASE_RING_INNER_RADIUS * (giantRing ? GIANT_RING_SCALE : 1),
    isPerfect: Boolean(isPerfect),
    giantRing: Boolean(giantRing),
    magnetRing: Boolean(magnetRing),
    laserSight: Boolean(laserSight),
    feverActive: Boolean(feverActive),
    skinId,
    state: 'flying', // 'flying' | 'settling' | 'bouncing' | 'done'
    wobbleTime: 0,
    wobbleAmp: 0,
    trail: []
  };
}

/**
 * 预测抛物线轨迹点，用于渲染动态瞄准光点与地面落点光环
 */
function simulateTrajectory(flightParams, steps = 18) {
  const ring = createRingFlight(flightParams);
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const t = ring.duration * ratio;
    const x = ring.vx * t + 0.5 * ring.ax * t * t;
    const y = Math.max(0, 18 + ring.vy * t - 0.5 * GRAVITY * t * t);
    const z = ring.vz * t;
    points.push({ x, y, z, ratio, screen: projectWorldToScreen(x, y, z) });
  }
  const last = points[points.length - 1];
  return {
    points,
    landingWorld: { x: last.x, y: 0, z: last.z },
    landingScreen: projectWorldToScreen(last.x, 0, last.z)
  };
}

/**
 * 磁力引力圈在飞行后半段自动向附近高价值非炸弹奖品牵引
 */
function applyMagnetPull(ring, targets, dt) {
  if (!ring.magnetRing || ring.state !== 'flying') return;
  const progress = ring.elapsed / ring.duration;
  if (progress < 0.45) return;

  const remTime = Math.max(0.02, ring.duration - ring.elapsed);
  const predX = ring.x + ring.vx * remTime + 0.5 * ring.ax * remTime * remTime;
  const predZ = ring.z + ring.vz * remTime;

  let bestTarget = null;
  let bestWeight = -Infinity;

  for (const t of targets) {
    if (t.captured || t.isHazard) continue;
    if (t.isGhost && !t.ghostSolid) continue;
    const dist = Math.hypot(predX - t.x, (predZ - t.z) * STAGE_BOUNDS.zWorldSpan);
    if (dist <= 92) {
      const weight = (t.baseScore * (t.pedestalMultiplier || 1)) - dist * 1.4;
      if (weight > bestWeight) {
        bestWeight = weight;
        bestTarget = t;
      }
    }
  }

  if (bestTarget) {
    const pullStrength = 4.6 * dt;
    ring.x += (bestTarget.x - predX) * pullStrength;
    ring.z += (bestTarget.z - predZ) * pullStrength;
  }
}

/**
 * 单步推进套圈飞行物理状态
 */
function stepRingFlight(ring, dt, targets = []) {
  if (ring.state === 'flying') {
    applyMagnetPull(ring, targets, dt);
    ring.elapsed += dt;
    const t = Math.min(ring.elapsed, ring.duration);
    ring.vx += ring.ax * dt;
    ring.x += ring.vx * dt;
    ring.z += ring.vz * dt;
    ring.y = 18 + ring.vy * t - 0.5 * GRAVITY * t * t;

    const proj = projectWorldToScreen(ring.x, Math.max(0, ring.y), ring.z);
    ring.trail.push({ x: proj.x, y: proj.y, scale: proj.scale, life: 1.0 });
    if (ring.trail.length > 16) ring.trail.shift();

    if (ring.elapsed >= ring.duration || ring.y <= 0) {
      ring.y = 0;
      return { landed: true };
    }
    return { landed: false };
  }

  if (ring.state === 'settling') {
    ring.wobbleTime += dt;
    ring.wobbleAmp = Math.max(0, ring.wobbleAmp - dt * 2.6);
    if (ring.wobbleTime >= 0.36) {
      ring.state = 'done';
    }
    return { landed: false };
  }

  if (ring.state === 'bouncing') {
    ring.wobbleTime += dt;
    ring.x += ring.vx * dt;
    ring.z += ring.vz * dt;
    ring.vy -= GRAVITY * 0.85 * dt;
    ring.y = Math.max(0, ring.y + ring.vy * dt);
    if (ring.wobbleTime >= 0.42) {
      ring.state = 'done';
    }
    return { landed: false };
  }

  return { landed: false };
}

/**
 * 判定套圈落地瞬间与展台所有目标的几何碰撞关系
 * 支持：空心绝杀 (swish)、擦边晃动捕获 (edge_catch)、擦筐物理弹开 (rim_bounce)、一箭双雕 (multiCatch)
 */
function evaluateRingLanding(ring, targets) {
  const caught = [];
  let closestRimBounce = null;
  let minBounceDist = Infinity;

  for (const target of targets) {
    if (target.captured) continue;
    if (target.isGhost && !target.ghostSolid) continue;

    const dx = ring.x - target.x;
    const dzWorld = (ring.z - target.z) * STAGE_BOUNDS.zWorldSpan;
    const dist = Math.hypot(dx, dzWorld);

    const neckR = target.neckRadius || 12;
    const bodyR = target.bodyRadius || 19;
    const swishMargin = Math.max(6.5, (ring.innerRadius - neckR) * 0.5);
    const catchMargin = Math.max(swishMargin + 4, ring.innerRadius - neckR * 0.32);
    const bounceMargin = ring.innerRadius + bodyR * 0.45;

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
    // 若同时套中炸弹与普通奖品，以最近的目标优先；非炸弹支持一箭双雕
    const hazards = caught.filter((c) => c.target.isHazard);
    const nonHazards = caught.filter((c) => !c.target.isHazard);

    if (nonHazards.length > 0) {
      nonHazards.sort((a, b) => a.dist - b.dist);
      const anySwish = nonHazards.some((c) => c.quality === 'swish');
      return {
        outcome: anySwish ? 'swish' : 'edge_catch',
        hits: nonHazards,
        multiCatch: nonHazards.length >= 2,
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
 * 计算单件奖品命中得分
 */
function calculateCatchScore({
  baseScore,
  pedestalMultiplier = 1,
  isSwish = false,
  isPerfect = false,
  combo = 1,
  feverActive = false,
  multiCatch = false
}) {
  if (baseScore < 0) return baseScore;
  const swishMult = isSwish ? 1.5 : 1.0;
  const perfectMult = isPerfect ? 1.25 : 1.0;
  const comboMult = getComboMultiplier(combo);
  const feverMult = feverActive ? 2.0 : 1.0;
  const multiMult = multiCatch ? 1.25 : 1.0;

  return Math.round(baseScore * pedestalMultiplier * swishMult * perfectMult * comboMult * feverMult * multiMult);
}

// ---- [data/levels.js] ----
const REMAINING_RING_BONUS = 60;
const CAMPAIGN_LEVELS = [
  {
    id: 1,
    name: '夜市初体验',
    subtitle: '静态三排展台 · 熟悉抛物线与完美出手',
    mechanicTag: '新手引导',
    rings: 10,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [420, 760, 1120],
    coinReward: 55,
    targets: [
      { prizeId: 'rubber_duck', x: -95, z: 0.28 },
      { prizeId: 'neon_cola', x: 0, z: 0.28 },
      { prizeId: 'rubber_duck', x: 95, z: 0.28 },
      { prizeId: 'lucky_cat', x: -62, z: 0.54 },
      { prizeId: 'lucky_cat', x: 62, z: 0.54 },
      { prizeId: 'astronaut', x: 0, z: 0.78 }
    ]
  },
  {
    id: 2,
    name: '高低错落台',
    subtitle: '阶梯起伏底座 · 精准把控高抛落点',
    mechanicTag: '高低底座',
    rings: 10,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [560, 960, 1380],
    coinReward: 65,
    targets: [
      { prizeId: 'neon_cola', x: -110, z: 0.28, pedestalHeight: 16 },
      { prizeId: 'rubber_duck', x: 0, z: 0.26, pedestalHeight: 0 },
      { prizeId: 'neon_cola', x: 110, z: 0.28, pedestalHeight: 16 },
      { prizeId: 'crystal_orb', x: -72, z: 0.54, pedestalHeight: 24 },
      { prizeId: 'lucky_cat', x: 72, z: 0.54, pedestalHeight: 12 },
      { prizeId: 'astronaut', x: -45, z: 0.78, pedestalHeight: 30 },
      { prizeId: 'crystal_orb', x: 45, z: 0.78, pedestalHeight: 30 }
    ]
  },
  {
    id: 3,
    name: '流金双倍夜',
    subtitle: '瞄准 2X 流金加分底座，冲击暴击高分',
    mechanicTag: '2X流金台',
    rings: 10,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [780, 1320, 1880],
    coinReward: 75,
    targets: [
      { prizeId: 'rubber_duck', x: -105, z: 0.28 },
      { prizeId: 'lucky_cat', x: 0, z: 0.28, pedestalMultiplier: 2, pedestalHeight: 12 },
      { prizeId: 'rubber_duck', x: 105, z: 0.28 },
      { prizeId: 'astronaut', x: -82, z: 0.54, pedestalHeight: 18 },
      { prizeId: 'energy_star', x: 0, z: 0.52 },
      { prizeId: 'crystal_orb', x: 82, z: 0.54, pedestalHeight: 18 },
      { prizeId: 'retro_handheld', x: 0, z: 0.80, pedestalMultiplier: 2, pedestalHeight: 26 }
    ]
  },
  {
    id: 4,
    name: '霓虹传送带',
    subtitle: '水平往返移动展台 + 神秘全息盲盒登场',
    mechanicTag: '移动传送带',
    rings: 11,
    timeLimit: null,
    windRange: [0, 0],
    starThresholds: [920, 1480, 2080],
    coinReward: 85,
    targets: [
      { prizeId: 'neon_cola', x: -85, z: 0.28, moveAmp: 42, moveSpeed: 1.5, movePhase: 0 },
      { prizeId: 'neon_cola', x: 85, z: 0.28, moveAmp: 42, moveSpeed: 1.5, movePhase: Math.PI },
      { prizeId: 'mystery_box', x: -65, z: 0.54, moveAmp: 55, moveSpeed: 1.9, movePhase: 0.6 },
      { prizeId: 'lucky_cat', x: 65, z: 0.54, moveAmp: 55, moveSpeed: 1.9, movePhase: 3.7 },
      { prizeId: 'retro_handheld', x: -55, z: 0.80, pedestalHeight: 20, moveAmp: 36, moveSpeed: 1.4, movePhase: 1.2 },
      { prizeId: 'cyber_lantern', x: 55, z: 0.80, pedestalMultiplier: 2, pedestalHeight: 20, moveAmp: 36, moveSpeed: 1.4, movePhase: 4.3 }
    ]
  },
  {
    id: 5,
    name: '夜风微拂',
    subtitle: '动态横风拂过街区，观察风速仪提前修正落点',
    mechanicTag: '动态横风',
    rings: 11,
    timeLimit: null,
    windRange: [-1.7, 1.7],
    starThresholds: [1020, 1650, 2320],
    coinReward: 95,
    targets: [
      { prizeId: 'lucky_cat', x: -95, z: 0.28 },
      { prizeId: 'energy_star', x: 0, z: 0.28 },
      { prizeId: 'lucky_cat', x: 95, z: 0.28 },
      { prizeId: 'crystal_orb', x: -80, z: 0.54, pedestalHeight: 16 },
      { prizeId: 'mystery_box', x: 0, z: 0.54, pedestalMultiplier: 2, pedestalHeight: 14 },
      { prizeId: 'astronaut', x: 80, z: 0.54, pedestalHeight: 16 },
      { prizeId: 'cyber_lantern', x: -50, z: 0.80, pedestalHeight: 24 },
      { prizeId: 'golden_trophy', x: 50, z: 0.80, pedestalHeight: 24 }
    ]
  },
  {
    id: 6,
    name: '雷区盲盒阵',
    subtitle: '小心高压电击炸弹桩！在危险缝隙中夺取盲盒大奖',
    mechanicTag: '炸弹陷阱',
    rings: 12,
    timeLimit: null,
    windRange: [-1.2, 1.2],
    starThresholds: [1120, 1820, 2560],
    coinReward: 105,
    targets: [
      { prizeId: 'mystery_box', x: -100, z: 0.28 },
      { prizeId: 'bomb_peg', x: -32, z: 0.30 },
      { prizeId: 'bomb_peg', x: 32, z: 0.30 },
      { prizeId: 'mystery_box', x: 100, z: 0.28 },
      { prizeId: 'retro_handheld', x: -85, z: 0.55, pedestalMultiplier: 2, moveAmp: 34, moveSpeed: 1.7, movePhase: 0 },
      { prizeId: 'bomb_peg', x: 0, z: 0.55, moveAmp: 40, moveSpeed: 2.1, movePhase: 1.5 },
      { prizeId: 'cyber_lantern', x: 85, z: 0.55, pedestalMultiplier: 2, moveAmp: 34, moveSpeed: 1.7, movePhase: 3.1 },
      { prizeId: 'golden_trophy', x: 0, z: 0.82, pedestalMultiplier: 2, pedestalHeight: 26 }
    ]
  },
  {
    id: 7,
    name: '护盾黄金杯',
    subtitle: '能量护盾加持！首次套中破盾，二次命中收入囊中',
    mechanicTag: '能量护盾',
    rings: 12,
    timeLimit: null,
    windRange: [-1.5, 1.5],
    starThresholds: [1280, 2060, 2880],
    coinReward: 120,
    targets: [
      { prizeId: 'energy_star', x: -95, z: 0.28 },
      { prizeId: 'lucky_cat', x: 0, z: 0.28, pedestalMultiplier: 2 },
      { prizeId: 'mystery_box', x: 95, z: 0.28 },
      { prizeId: 'cyber_lantern', x: -75, z: 0.54, shieldHp: 1, pedestalHeight: 16 },
      { prizeId: 'bomb_peg', x: 0, z: 0.52 },
      { prizeId: 'retro_handheld', x: 75, z: 0.54, shieldHp: 1, pedestalHeight: 16 },
      { prizeId: 'golden_trophy', x: 0, z: 0.80, shieldHp: 1, pedestalMultiplier: 2, pedestalHeight: 28 }
    ]
  },
  {
    id: 8,
    name: '极速六十秒',
    subtitle: '60 秒限时狂飙！套中极速沙漏延长 +8 秒宝贵时间',
    mechanicTag: '60秒限时',
    rings: 14,
    timeLimit: 60,
    windRange: [-1.6, 1.6],
    starThresholds: [1420, 2280, 3180],
    coinReward: 135,
    targets: [
      { prizeId: 'hourglass', x: -100, z: 0.28, moveAmp: 28, moveSpeed: 2.0, movePhase: 0 },
      { prizeId: 'astronaut', x: 0, z: 0.28, pedestalMultiplier: 2 },
      { prizeId: 'hourglass', x: 100, z: 0.28, moveAmp: 28, moveSpeed: 2.0, movePhase: 3.1 },
      { prizeId: 'retro_handheld', x: -80, z: 0.54, moveAmp: 46, moveSpeed: 2.2, movePhase: 0.8 },
      { prizeId: 'energy_star', x: 0, z: 0.54 },
      { prizeId: 'cyber_lantern', x: 80, z: 0.54, moveAmp: 46, moveSpeed: 2.2, movePhase: 3.9 },
      { prizeId: 'golden_trophy', x: -52, z: 0.80, pedestalMultiplier: 2, pedestalHeight: 22 },
      { prizeId: 'golden_trophy', x: 52, z: 0.80, pedestalHeight: 22 }
    ]
  },
  {
    id: 9,
    name: '幻影迷阵',
    subtitle: '全息投影周期虚实闪烁，预判飞行时间抓准实体瞬间',
    mechanicTag: '闪烁幻影',
    rings: 13,
    timeLimit: null,
    windRange: [-2.1, 2.1],
    starThresholds: [1580, 2520, 3480],
    coinReward: 150,
    targets: [
      { prizeId: 'mystery_box', x: -95, z: 0.28, isGhost: true, ghostPeriod: 3.2, ghostOffset: 0 },
      { prizeId: 'energy_star', x: 0, z: 0.28 },
      { prizeId: 'mystery_box', x: 95, z: 0.28, isGhost: true, ghostPeriod: 3.2, ghostOffset: 1.6 },
      { prizeId: 'cyber_lantern', x: -78, z: 0.54, isGhost: true, ghostPeriod: 3.6, ghostOffset: 0.5, pedestalMultiplier: 2 },
      { prizeId: 'bomb_peg', x: 0, z: 0.54 },
      { prizeId: 'retro_handheld', x: 78, z: 0.54, isGhost: true, ghostPeriod: 3.6, ghostOffset: 2.3, pedestalMultiplier: 2 },
      { prizeId: 'golden_trophy', x: -48, z: 0.80, shieldHp: 1, pedestalHeight: 24 },
      { prizeId: 'golden_trophy', x: 48, z: 0.80, isGhost: true, ghostPeriod: 4.0, ghostOffset: 1.0, pedestalMultiplier: 2, pedestalHeight: 24 }
    ]
  },
  {
    id: 10,
    name: '决战赛博神龙',
    subtitle: '终极 Boss 降临！突破能量护盾与守卫阵列，收服赛博神龙',
    mechanicTag: '终极BOSS',
    rings: 15,
    timeLimit: 75,
    windRange: [-2.5, 2.5],
    starThresholds: [1950, 3150, 4450],
    coinReward: 220,
    targets: [
      { prizeId: 'energy_star', x: -108, z: 0.28 },
      { prizeId: 'hourglass', x: 0, z: 0.28 },
      { prizeId: 'mystery_box', x: 108, z: 0.28 },
      { prizeId: 'bomb_peg', x: -78, z: 0.52, moveAmp: 48, moveSpeed: 2.3, movePhase: 0 },
      { prizeId: 'golden_trophy', x: 0, z: 0.52, pedestalMultiplier: 2, pedestalHeight: 18, moveAmp: 54, moveSpeed: 1.8, movePhase: 1.6 },
      { prizeId: 'bomb_peg', x: 78, z: 0.52, moveAmp: 48, moveSpeed: 2.3, movePhase: 3.14 },
      { prizeId: 'cyber_lantern', x: -102, z: 0.76, pedestalMultiplier: 2, pedestalHeight: 22 },
      { prizeId: 'cyber_dragon', x: 0, z: 0.78, shieldHp: 1, pedestalMultiplier: 2, pedestalHeight: 30, moveAmp: 62, moveSpeed: 1.55, movePhase: 0.4 },
      { prizeId: 'cyber_lantern', x: 102, z: 0.76, pedestalMultiplier: 2, pedestalHeight: 22 }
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
    phase: idx * 0.7,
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
    x: -98,
    z: 0.28,
    moveAmp: wave >= 3 ? 26 : 0,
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
    x: 98,
    z: 0.28,
    moveAmp: wave >= 3 ? 26 : 0,
    moveSpeed,
    movePhase: Math.PI
  });

  // 中排进阶挑战
  const midPool = ['astronaut', 'crystal_orb', 'retro_handheld', 'cyber_lantern'];
  specs.push({
    prizeId: midPool[wave % midPool.length],
    x: -76,
    z: 0.54,
    pedestalHeight: 16,
    moveAmp: wave >= 2 ? 42 : 0,
    moveSpeed,
    shieldHp: wave >= 4 && wave % 2 === 0 ? 1 : 0
  });
  if (wave >= 3) {
    specs.push({
      prizeId: 'bomb_peg',
      x: 0,
      z: 0.53,
      moveAmp: wave >= 5 ? 36 : 0,
      moveSpeed: moveSpeed * 1.1,
      movePhase: 1.5
    });
  }
  specs.push({
    prizeId: midPool[(wave + 1) % midPool.length],
    x: 76,
    z: 0.54,
    pedestalHeight: 16,
    pedestalMultiplier: wave >= 3 ? 2 : 1,
    moveAmp: wave >= 2 ? 42 : 0,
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
      z: 0.79,
      shieldHp: 1,
      pedestalMultiplier: 2,
      pedestalHeight: 28,
      moveAmp: 58,
      moveSpeed: 1.65
    });
  } else {
    specs.push({
      prizeId: 'golden_trophy',
      x: -48,
      z: 0.80,
      pedestalHeight: 24,
      pedestalMultiplier: wave >= 4 ? 2 : 1,
      shieldHp: wave >= 5 ? 1 : 0
    });
    specs.push({
      prizeId: wave >= 2 ? 'cyber_lantern' : 'astronaut',
      x: 48,
      z: 0.80,
      pedestalHeight: 24,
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
 * 每帧推进展台移动传送带、闪烁幻影相位与阵风变化
 */
function updateStageEnvironment(env, dt) {
  env.elapsed += dt;

  // 动态阵风平滑过渡
  if (env.windRange && (env.windRange[0] !== 0 || env.windRange[1] !== 0)) {
    env.windChangeTimer -= dt;
    if (env.windChangeTimer <= 0) {
      env.windChangeTimer = 4.2 + Math.random() * 2.5;
      const [minW, maxW] = env.windRange;
      env.targetWind = Number((minW + Math.random() * (maxW - minW)).toFixed(2));
    }
    env.wind += (env.targetWind - env.wind) * Math.min(1, dt * 1.6);
  } else {
    env.wind = 0;
  }

  // 更新每个展台目标位置与虚实状态
  for (const t of env.targets) {
    if (t.captured) {
      t.captureAnim = Math.min(1, (t.captureAnim || 0) + dt * 2.6);
      continue;
    }
    if (t.moveAmp > 0 && t.moveSpeed > 0) {
      t.x = t.originX + Math.sin(env.elapsed * t.moveSpeed + t.movePhase) * t.moveAmp;
    }
    if (t.isGhost) {
      const cycle = ((env.elapsed + t.ghostOffset) % t.ghostPeriod) / t.ghostPeriod;
      // 65% 时间处于实体可捕获态，35% 时间处于虚化态
      t.ghostSolid = cycle < 0.65;
    }
  }
}

/**
 * 结算闯关星级、剩余套圈加分与霓虹币收益
 */
function evaluateLevelSettlement({ levelDef, score, ringsLeft, allCleared = false }) {
  const [s1, s2, s3] = levelDef.starThresholds;
  const passedBase = score >= s1 || allCleared;
  const ringBonus = passedBase ? Math.max(0, ringsLeft) * REMAINING_RING_BONUS : 0;
  const finalScore = score + ringBonus;

  let stars = 0;
  if (finalScore >= s3) stars = 3;
  else if (finalScore >= s2) stars = 2;
  else if (passedBase || finalScore >= s1) stars = 1;

  const coinsEarned = stars > 0
    ? Math.round(levelDef.coinReward * (0.65 + stars * 0.25) + Math.floor(finalScore / 180))
    : Math.max(10, Math.floor(score / 120));

  return {
    passed: stars >= 1,
    stars,
    baseScore: score,
    ringBonus,
    finalScore,
    coinsEarned
  };
}

// ---- [state/storage.js] ----
const STORAGE_KEY = 'neon_ring_toss_profile_v1';
const PRESET_NICKNAMES = [
  '霓虹神射手',
  '夜市套圈王',
  '赛博追风者',
  '空心绝杀客',
  '流金捕龙人',
  '银河小霸王'
];
const ARCADE_RIVALS = [
  { id: 'npc_1', nickname: '阿凯·天台宗师', tag: '传奇摊主', campaign: 22600, endless: 9800, stars: 29 },
  { id: 'npc_2', nickname: '霓虹狐仙', tag: '空心女王', campaign: 18400, endless: 7600, stars: 26 },
  { id: 'npc_3', nickname: '零度电弧', tag: '赛博猎手', campaign: 14800, endless: 6100, stars: 22 },
  { id: 'npc_4', nickname: '星际浪客Leo', tag: '连击狂人', campaign: 11200, endless: 4650, stars: 18 },
  { id: 'npc_5', nickname: '像素小辣椒', tag: '盲盒欧皇', campaign: 8300, endless: 3400, stars: 14 },
  { id: 'npc_6', nickname: '夜猫子阿哲', tag: '街机常客', campaign: 5600, endless: 2350, stars: 10 },
  { id: 'npc_7', nickname: '可乐加冰', tag: '周末玩家', campaign: 3400, endless: 1580, stars: 7 },
  { id: 'npc_8', nickname: '招财小橘', tag: '萌新选手', campaign: 1850, endless: 960, stars: 4 },
  { id: 'npc_9', nickname: '糯米团子', tag: '夜市散步', campaign: 920, endless: 520, stars: 2 },
  { id: 'npc_10', nickname: '路人小王', tag: '初来乍到', campaign: 380, endless: 240, stars: 1 }
];
function createDefaultProfile() {
  return {
    nickname: '霓虹神射手',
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

  recordCatch({ prizeId, isSwish = false, combo = 1, multiCatch = false }) {
    this.profile.totalCatches += 1;
    if (isSwish) this.profile.totalSwishes += 1;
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

  recordCampaignSettlement(levelId, { passed, stars, finalScore, coinsEarned }) {
    this.profile.coins += coinsEarned;
    const key = String(levelId);
    const prev = this.profile.levelRecords[key] || { bestScore: 0, stars: 0 };
    this.profile.levelRecords[key] = {
      bestScore: Math.max(prev.bestScore, finalScore),
      stars: Math.max(prev.stars, stars)
    };
    if (passed && levelId >= this.profile.unlockedLevel && levelId < 10) {
      this.profile.unlockedLevel = levelId + 1;
    }
    const newlyUnlocked = this.evaluateAchievements();
    this.syncCloudAndRanks();
    return newlyUnlocked;
  }

  recordEndlessRun({ score, wave }) {
    const coinsEarned = Math.max(15, Math.floor(score / 95) + wave * 12);
    this.profile.coins += coinsEarned;
    this.profile.endlessBestScore = Math.max(this.profile.endlessBestScore, score);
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
      return { ok: false, reason: '霓虹币不足' };
    }

    this.profile.coins -= skin.cost;
    this.profile.unlockedSkins.push(skinId);
    this.profile.equippedSkin = skinId;
    this.save();
    return { ok: true, action: 'purchased', skin };
  }

  buyItem(itemId) {
    const meta = ACTIVE_ITEMS[itemId];
    if (!meta) return { ok: false, reason: '未知道具' };
    if (this.profile.coins < meta.cost) {
      return { ok: false, reason: '霓虹币不足' };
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
      isPlayer: false,
      value: tab === 'endless' ? r.endless : tab === 'stars' ? r.stars : r.campaign,
      tieBreaker: r.campaign
    }));

    entries.push({
      id: 'player',
      nickname: this.profile.nickname,
      tag: '我的战绩',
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

    // 5. Toast 徽章通知（单条紧凑轮播）
    if (this.toasts.length > 0) {
      const t = this.toasts[0];
      const p = t.elapsed / t.duration;
      const alpha = p < 0.12 ? p / 0.12 : p > 0.84 ? (1 - p) / 0.16 : 1;
      const ty = 92;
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
function drawPedestal(ctx, target, timeSec) {
  const baseProj = projectWorldToScreen(target.x, 0, target.z);
  const topProj = projectWorldToScreen(target.x, target.pedestalHeight || 0, target.z);
  const s = baseProj.scale;
  const rx = (target.bodyRadius + 10) * s;
  const ry = rx * 0.42;
  const isDouble = (target.pedestalMultiplier || 1) >= 2;
  const isBoss = Boolean(target.isBoss);

  ctx.save();

  // 展台底部投影光晕
  const glowGrad = ctx.createRadialGradient(baseProj.x, baseProj.y + 2, 2, baseProj.x, baseProj.y + 2, rx * 1.45);
  if (target.isHazard) {
    glowGrad.addColorStop(0, 'rgba(255, 51, 85, 0.42)');
  } else if (isDouble || isBoss) {
    glowGrad.addColorStop(0, 'rgba(255, 209, 102, 0.52)');
  } else {
    glowGrad.addColorStop(0, 'rgba(0, 245, 212, 0.30)');
  }
  glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.ellipse(baseProj.x, baseProj.y + 3, rx * 1.4, ry * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 立柱侧面（高低错落底座）
  if ((target.pedestalHeight || 0) > 1) {
    const pillarGrad = ctx.createLinearGradient(topProj.x - rx, topProj.y, topProj.x + rx, baseProj.y);
    if (isDouble) {
      pillarGrad.addColorStop(0, '#704B00');
      pillarGrad.addColorStop(0.5, '#FFD166');
      pillarGrad.addColorStop(1, '#583A00');
    } else {
      pillarGrad.addColorStop(0, '#1B1942');
      pillarGrad.addColorStop(0.5, '#2E2A6E');
      pillarGrad.addColorStop(1, '#141233');
    }
    ctx.fillStyle = pillarGrad;
    ctx.beginPath();
    ctx.moveTo(topProj.x - rx * 0.88, topProj.y);
    ctx.lineTo(topProj.x + rx * 0.88, topProj.y);
    ctx.lineTo(baseProj.x + rx * 0.92, baseProj.y);
    ctx.lineTo(baseProj.x - rx * 0.92, baseProj.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isDouble ? 'rgba(255,209,102,0.75)' : 'rgba(0,245,212,0.45)';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
  }

  // 底座顶面椭圆盘
  ctx.beginPath();
  ctx.ellipse(topProj.x, topProj.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
  const topGrad = ctx.createRadialGradient(topProj.x - rx * 0.2, topProj.y - ry * 0.2, 1, topProj.x, topProj.y, rx);
  if (target.isHazard) {
    topGrad.addColorStop(0, '#591122');
    topGrad.addColorStop(1, '#2B0812');
  } else if (isDouble) {
    topGrad.addColorStop(0, '#FFF3B0');
    topGrad.addColorStop(0.55, '#FFD166');
    topGrad.addColorStop(1, '#B67B00');
  } else {
    topGrad.addColorStop(0, '#2A2768');
    topGrad.addColorStop(1, '#16143A');
  }
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.lineWidth = (isDouble ? 2.2 : 1.5) * s;
  ctx.strokeStyle = target.isHazard
    ? '#FF3355'
    : isDouble
      ? '#FFF3B0'
      : `rgba(0, 245, 212, ${0.55 + 0.25 * Math.sin(timeSec * 3 + target.x)})`;
  ctx.stroke();

  // 2x 流金角标
  if (isDouble) {
    ctx.fillStyle = '#090818';
    drawRoundedRect(ctx, topProj.x - 14 * s, topProj.y + 4 * s, 28 * s, 14 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.font = `bold ${Math.max(9, Math.round(10 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2X', topProj.x, topProj.y + 11 * s);
  }

  ctx.restore();
  return topProj;
}

/**
 * 绘制单个奖品的立体矢量造型（可用于展台实机渲染，也可用于图鉴展示）
 */
function drawPrizeArtwork(ctx, prizeId, cx, cy, scale = 1, timeSec = 0, options = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const bob = options.static ? 0 : Math.sin(timeSec * 3.2 + (options.phase || 0)) * 2.2;
  ctx.translate(0, bob);

  switch (prizeId) {
    case 'rubber_duck': {
      // 身体
      const bodyG = ctx.createRadialGradient(-5, -14, 3, 0, -12, 20);
      bodyG.addColorStop(0, '#FFF78A');
      bodyG.addColorStop(0.55, '#FFD60A');
      bodyG.addColorStop(1, '#D49B00');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, -10, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // 头部
      ctx.beginPath();
      ctx.arc(0, -25, 11.5, 0, Math.PI * 2);
      ctx.fill();
      // 鸭嘴
      ctx.fillStyle = '#FF6B35';
      ctx.beginPath();
      ctx.ellipse(0, -22, 6.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // 赛博霓虹护目镜
      ctx.fillStyle = '#090818';
      drawRoundedRect(ctx, -10, -30, 20, 6.5, 3);
      ctx.fill();
      ctx.fillStyle = '#00F5D4';
      drawRoundedRect(ctx, -8.5, -28.8, 17, 4, 2);
      ctx.fill();
      break;
    }

    case 'neon_cola': {
      const canG = ctx.createLinearGradient(-11, -36, 11, -2);
      canG.addColorStop(0, '#FF2A85');
      canG.addColorStop(0.5, '#FF65A3');
      canG.addColorStop(1, '#9E0B4B');
      ctx.fillStyle = canG;
      drawRoundedRect(ctx, -11, -36, 22, 34, 5);
      ctx.fill();
      // 顶部银盖
      ctx.fillStyle = '#E0FBFC';
      ctx.beginPath();
      ctx.ellipse(0, -36, 10, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 霓虹闪电腰带
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-9, -16);
      ctx.lineTo(0, -23);
      ctx.lineTo(0, -17);
      ctx.lineTo(9, -24);
      ctx.stroke();
      break;
    }

    case 'lucky_cat': {
      // 猫身
      ctx.fillStyle = '#FFF8EE';
      ctx.beginPath();
      ctx.ellipse(0, -13, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // 猫头与双耳
      ctx.beginPath();
      ctx.moveTo(-11, -28);
      ctx.lineTo(-13, -39);
      ctx.lineTo(-4, -33);
      ctx.lineTo(4, -33);
      ctx.lineTo(13, -39);
      ctx.lineTo(11, -28);
      ctx.closePath();
      ctx.fillStyle = '#FF2A85';
      ctx.fill();
      ctx.fillStyle = '#FFF8EE';
      ctx.beginPath();
      ctx.arc(0, -26, 12, 0, Math.PI * 2);
      ctx.fill();
      // 挥动招财爪
      const wave = Math.sin(timeSec * 6) * 3;
      ctx.fillStyle = '#FFF8EE';
      ctx.beginPath();
      ctx.ellipse(-14, -22 + wave, 4.5, 7.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // 金项圈与金币
      ctx.fillStyle = '#FF2A85';
      drawRoundedRect(ctx, -10, -17, 20, 3.5, 2);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.ellipse(0, -10, 6, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 笑眼
      ctx.strokeStyle = '#1E1B3A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-4.5, -27, 2.5, Math.PI, 0);
      ctx.moveTo(2, -27);
      ctx.arc(4.5, -27, 2.5, Math.PI, 0);
      ctx.stroke();
      break;
    }

    case 'astronaut': {
      // 喷气背包光焰
      ctx.fillStyle = 'rgba(0, 245, 212, 0.7)';
      ctx.beginPath();
      ctx.ellipse(-10, -4, 4, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(10, -4, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // 宇航服身体
      ctx.fillStyle = '#E6F4F8';
      drawRoundedRect(ctx, -12, -22, 24, 20, 7);
      ctx.fill();
      ctx.fillStyle = '#9B5DE5';
      drawRoundedRect(ctx, -7, -17, 14, 8, 3);
      ctx.fill();
      // 头盔与镀金面罩
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -31, 13, 0, Math.PI * 2);
      ctx.fill();
      const visorG = ctx.createLinearGradient(-9, -37, 9, -25);
      visorG.addColorStop(0, '#FFD166');
      visorG.addColorStop(0.5, '#FF7B00');
      visorG.addColorStop(1, '#5A189A');
      ctx.fillStyle = visorG;
      drawRoundedRect(ctx, -9.5, -36.5, 19, 11, 5.5);
      ctx.fill();
      break;
    }

    case 'crystal_orb': {
      // 底座
      ctx.fillStyle = '#3C096C';
      drawRoundedRect(ctx, -12, -8, 24, 8, 3);
      ctx.fill();
      // 球体
      const orbG = ctx.createRadialGradient(-5, -26, 2, 0, -22, 16);
      orbG.addColorStop(0, '#FFFFFF');
      orbG.addColorStop(0.35, '#72EFDD');
      orbG.addColorStop(0.75, '#7B2CBF');
      orbG.addColorStop(1, '#240046');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(0, -22, 15.5, 0, Math.PI * 2);
      ctx.fill();
      // 内部旋转星芒
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(timeSec * 1.8);
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 7.5 : 2.8;
        const a = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'retro_handheld': {
      const caseG = ctx.createLinearGradient(-14, -42, 14, -2);
      caseG.addColorStop(0, '#9D4EDD');
      caseG.addColorStop(1, '#3C096C');
      ctx.fillStyle = caseG;
      drawRoundedRect(ctx, -14, -42, 28, 40, 5);
      ctx.fill();
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 发光屏幕
      ctx.fillStyle = '#090818';
      drawRoundedRect(ctx, -10.5, -38, 21, 16, 2.5);
      ctx.fill();
      ctx.fillStyle = '#00F5D4';
      ctx.fillRect(-7, -33, 5, 5);
      ctx.fillStyle = '#FF2A85';
      ctx.fillRect(1, -30, 6, 4);
      // 十字键与 AB 键
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(-9, -15, 6, 2);
      ctx.fillRect(-7, -17, 2, 6);
      ctx.fillStyle = '#FF2A85';
      ctx.beginPath();
      ctx.arc(5, -14, 2.2, 0, Math.PI * 2);
      ctx.arc(9, -16, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_lantern': {
      // 流苏
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 2);
      ctx.moveTo(-4, -10);
      ctx.lineTo(-5, 0);
      ctx.moveTo(4, -10);
      ctx.lineTo(5, 0);
      ctx.stroke();
      // 灯笼主体
      const lanG = ctx.createRadialGradient(0, -25, 2, 0, -25, 17);
      lanG.addColorStop(0, '#FFF3B0');
      lanG.addColorStop(0.45, '#FF2A85');
      lanG.addColorStop(1, '#7A003C');
      ctx.fillStyle = lanG;
      ctx.beginPath();
      ctx.ellipse(0, -25, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // 金色上下盖
      ctx.fillStyle = '#FFD166';
      drawRoundedRect(ctx, -8, -41, 16, 4, 1.5);
      ctx.fill();
      drawRoundedRect(ctx, -8, -13, 16, 4, 1.5);
      ctx.fill();
      break;
    }

    case 'golden_trophy': {
      const goldG = ctx.createLinearGradient(-14, -46, 14, -4);
      goldG.addColorStop(0, '#FFF8D6');
      goldG.addColorStop(0.45, '#FFD166');
      goldG.addColorStop(1, '#B67B00');
      // 双耳把手
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-11, -33, 6, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11, -33, 6, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // 杯身与底座
      ctx.fillStyle = goldG;
      ctx.beginPath();
      ctx.moveTo(-13, -44);
      ctx.lineTo(13, -44);
      ctx.quadraticCurveTo(11, -20, 0, -18);
      ctx.quadraticCurveTo(-11, -20, -13, -44);
      ctx.fill();
      ctx.fillRect(-3.5, -19, 7, 11);
      drawRoundedRect(ctx, -11, -9, 22, 7, 2.5);
      ctx.fill();
      // 皇冠星徽
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -34, 3.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mystery_box': {
      const boxG = ctx.createLinearGradient(-15, -34, 15, -2);
      boxG.addColorStop(0, '#9B5DE5');
      boxG.addColorStop(0.5, '#F72585');
      boxG.addColorStop(1, '#3A0CA3');
      ctx.fillStyle = boxG;
      drawRoundedRect(ctx, -15, -34, 30, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, -18);
      break;
    }

    case 'hourglass': {
      ctx.fillStyle = '#FFD166';
      drawRoundedRect(ctx, -11, -40, 22, 4, 2);
      ctx.fill();
      drawRoundedRect(ctx, -11, -5, 22, 4, 2);
      ctx.fill();
      const glassG = ctx.createLinearGradient(0, -36, 0, -5);
      glassG.addColorStop(0, '#00F5D4');
      glassG.addColorStop(0.5, '#FFFFFF');
      glassG.addColorStop(1, '#00BBF9');
      ctx.fillStyle = glassG;
      ctx.beginPath();
      ctx.moveTo(-9, -36);
      ctx.lineTo(9, -36);
      ctx.lineTo(2, -20.5);
      ctx.lineTo(9, -5);
      ctx.lineTo(-9, -5);
      ctx.lineTo(-2, -20.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'energy_star': {
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(Math.sin(timeSec * 3) * 0.2);
      const starG = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      starG.addColorStop(0, '#FFFFFF');
      starG.addColorStop(0.45, '#00F5D4');
      starG.addColorStop(1, '#FF2A85');
      ctx.fillStyle = starG;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 17 : 7.5;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'bomb_peg': {
      // 警示柱
      ctx.fillStyle = '#2B0914';
      drawRoundedRect(ctx, -11, -32, 22, 29, 5);
      ctx.fill();
      ctx.strokeStyle = '#FF3355';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 电击球顶
      const spark = 1 + 0.15 * Math.sin(timeSec * 16);
      ctx.fillStyle = '#FFE600';
      ctx.beginPath();
      ctx.arc(0, -34, 6.5 * spark, 0, Math.PI * 2);
      ctx.fill();
      // 闪电危险符号
      ctx.fillStyle = '#FFE600';
      ctx.beginPath();
      ctx.moveTo(2, -26);
      ctx.lineTo(-5, -16);
      ctx.lineTo(0, -16);
      ctx.lineTo(-2, -7);
      ctx.lineTo(5, -18);
      ctx.lineTo(0, -18);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'cyber_dragon': {
      // 盘龙神环光轮
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -32, 22, 0, Math.PI * 2);
      ctx.stroke();

      // 盘曲金青龙躯
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.bezierCurveTo(-22, -22, 18, -22, 12, -36);
      ctx.bezierCurveTo(8, -46, -8, -46, 0, -52);
      ctx.stroke();

      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 龙头与金角
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -48, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FF2A85';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-5, -55);
      ctx.lineTo(-11, -64);
      ctx.moveTo(5, -55);
      ctx.lineTo(11, -64);
      ctx.stroke();

      // 龙眸与悬浮龙珠
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.arc(-3.5, -49, 2, 0, Math.PI * 2);
      ctx.arc(3.5, -49, 2, 0, Math.PI * 2);
      ctx.fill();

      const pearlGlow = ctx.createRadialGradient(0, -36, 1, 0, -36, 7);
      pearlGlow.addColorStop(0, '#FFFFFF');
      pearlGlow.addColorStop(0.5, '#00F5D4');
      pearlGlow.addColorStop(1, '#FF2A85');
      ctx.fillStyle = pearlGlow;
      ctx.beginPath();
      ctx.arc(0, -36, 5.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default: {
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.arc(0, -18, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
function drawStageTarget(ctx, target, timeSec) {
  if (target.captured && target.captureAnim >= 1) return;

  const topProj = drawPedestal(ctx, target, timeSec);
  const s = topProj.scale;

  ctx.save();

  // 传说/史诗/Boss 稀有聚光灯柱
  if (target.rarity === 'legendary' || target.rarity === 'mythic' || target.isBoss) {
    const beamG = ctx.createLinearGradient(topProj.x, topProj.y - 130 * s, topProj.x, topProj.y);
    beamG.addColorStop(0, 'rgba(255, 209, 102, 0)');
    beamG.addColorStop(1, target.isBoss ? 'rgba(0, 245, 212, 0.24)' : 'rgba(255, 209, 102, 0.20)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(topProj.x - 10 * s, topProj.y - 130 * s);
    ctx.lineTo(topProj.x + 10 * s, topProj.y - 130 * s);
    ctx.lineTo(topProj.x + 26 * s, topProj.y);
    ctx.lineTo(topProj.x - 26 * s, topProj.y);
    ctx.closePath();
    ctx.fill();
  }

  // 全息闪烁幻影透明度处理
  if (target.isGhost) {
    ctx.globalAlpha = target.ghostSolid ? 0.94 : 0.24;
  }

  // 捕获升空渐隐动画
  let liftY = 0;
  let extraScale = 1;
  if (target.captured) {
    const p = Math.min(1, target.captureAnim || 0);
    liftY = -36 * p * s;
    extraScale = 1 + 0.22 * Math.sin(p * Math.PI);
    ctx.globalAlpha *= (1 - p);
  }

  drawPrizeArtwork(ctx, target.prizeId, topProj.x, topProj.y + liftY, s * extraScale, timeSec, {
    phase: target.phase || 0
  });

  // 能量护盾穹顶
  if ((target.shieldHp || 0) > 0 && !target.captured) {
    const shR = (target.bodyRadius + 9) * s;
    const shCy = topProj.y - (target.height * 0.48) * s;
    const shGrad = ctx.createRadialGradient(topProj.x - shR * 0.25, shCy - shR * 0.25, 2, topProj.x, shCy, shR);
    shGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    shGrad.addColorStop(0.65, 'rgba(0, 245, 212, 0.22)');
    shGrad.addColorStop(1, 'rgba(0, 187, 249, 0.62)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(topProj.x, shCy, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 2 * s;
    ctx.setLineDash([5 * s, 3 * s]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 分值小胶囊标签（清晰展示目标收益）
  if (!target.captured) {
    const labelY = topProj.y + 13 * s;
    const scoreVal = target.baseScore * (target.pedestalMultiplier || 1);
    const txt = target.isHazard ? `${scoreVal}` : `+${scoreVal}`;
    ctx.font = `bold ${Math.max(9, Math.round(10.5 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(9, 8, 24, 0.78)';
    drawRoundedRect(ctx, topProj.x - 19 * s, labelY - 6.5 * s, 38 * s, 13 * s, 5 * s);
    ctx.fill();
    ctx.fillStyle = target.isHazard ? '#FF5C77' : (target.pedestalMultiplier > 1 ? '#FFD166' : '#B8FFF5');
    ctx.fillText(txt, topProj.x, labelY);
  }

  ctx.restore();
}

/**
 * 绘制飞行中或待发射的 2.5D 透视套圈与专属皮肤拖尾
 */
function drawRing25D(ctx, ring, timeSec) {
  const skin = getSkinById(ring.skinId);

  // 1. 绘制飞行流光拖尾
  if (ring.trail && ring.trail.length > 1) {
    for (let i = 0; i < ring.trail.length; i++) {
      const pt = ring.trail[i];
      const ratio = (i + 1) / ring.trail.length;
      const color = skin.trailColors[i % skin.trailColors.length];
      ctx.save();
      ctx.globalAlpha = ratio * 0.42;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, 4.5 * pt.scale * ratio);
      ctx.beginPath();
      ctx.ellipse(
        pt.x,
        pt.y,
        ring.innerRadius * pt.scale * (0.7 + 0.3 * ratio),
        ring.innerRadius * pt.scale * 0.42 * (0.7 + 0.3 * ratio),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. 绘制套圈主体
  const proj = projectWorldToScreen(ring.x, ring.y, ring.z);
  const rx = ring.innerRadius * proj.scale * 1.08;
  const ry = rx * 0.44;
  const tilt = ring.state === 'settling'
    ? Math.sin(ring.wobbleTime * 28) * 0.22 * ring.wobbleAmp
    : ring.state === 'bouncing'
      ? ring.wobbleTime * 7
      : (ring.vx || 0) * 0.0008;

  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(tilt);

  // 地面投影暗影
  if (ring.y > 2) {
    const shadowOffsetY = (proj.floorY - proj.y);
    ctx.save();
    ctx.rotate(-tilt);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, shadowOffsetY, rx * 0.9, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 外发光
  ctx.shadowColor = skin.glowColor;
  ctx.shadowBlur = ring.feverActive ? 22 : 14;

  // 环体渐变描边
  const grad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  grad.addColorStop(0, skin.outerColor);
  grad.addColorStop(0.5, skin.innerColor);
  grad.addColorStop(1, skin.outerColor);

  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(4, 7.2 * proj.scale);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 高光内芯线
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = Math.max(1.2, 2.0 * proj.scale);
  ctx.beginPath();
  ctx.ellipse(0, -0.8 * proj.scale, rx * 0.98, ry * 0.96, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 磁吸或狂热光环脉冲
  if (ring.magnetRing || ring.feverActive) {
    ctx.globalAlpha = 0.45 + 0.25 * Math.sin(timeSec * 12);
    ctx.strokeStyle = ring.magnetRing ? '#FF2A85' : '#00F5D4';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.2, ry * 1.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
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
function drawNightMarketBackground(ctx, timeSec, effects, feverActive = false) {
  // 1. 午夜蓝紫渐变底色
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#090818');
  sky.addColorStop(0.42, feverActive ? '#26103C' : '#161233');
  sky.addColorStop(1, '#0B091E');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 450, 800);

  // 2. 霓虹天际光晕
  const glowLeft = ctx.createRadialGradient(85, 220, 10, 85, 220, 190);
  glowLeft.addColorStop(0, 'rgba(255, 42, 133, 0.22)');
  glowLeft.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 40, 300, 360);

  const glowRight = ctx.createRadialGradient(365, 230, 10, 365, 230, 190);
  glowRight.addColorStop(0, 'rgba(0, 245, 212, 0.20)');
  glowRight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowRight;
  ctx.fillRect(150, 40, 300, 360);

  // 3. 远景国潮牌坊剪影与霓虹灯牌
  ctx.save();
  ctx.fillStyle = 'rgba(14, 12, 34, 0.85)';
  ctx.fillRect(0, 235, 450, 62);
  // 飞檐屋顶剪影
  ctx.beginPath();
  ctx.moveTo(28, 238);
  ctx.quadraticCurveTo(95, 214, 158, 238);
  ctx.moveTo(292, 238);
  ctx.quadraticCurveTo(355, 214, 422, 238);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 远景漂浮灯笼
  if (effects) {
    effects.renderBackdropLanterns(ctx, timeSec);
  }
  ctx.restore();
}
function drawPerspectiveStage(ctx, timeSec, { feverActive = false, hasConveyor = false } = {}) {
  const nearL = projectWorldToScreen(-185, 0, 0.08);
  const nearR = projectWorldToScreen(185, 0, 0.08);
  const farL = projectWorldToScreen(-185, 0, 0.98);
  const farR = projectWorldToScreen(185, 0, 0.98);

  ctx.save();

  // 展台台面梯形主体
  const deckGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
  deckGrad.addColorStop(0, feverActive ? '#2A134B' : '#19153E');
  deckGrad.addColorStop(0.6, '#120F2E');
  deckGrad.addColorStop(1, '#0A081C');

  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(farL.x, farL.y);
  ctx.lineTo(farR.x, farR.y);
  ctx.lineTo(nearR.x, nearR.y);
  ctx.lineTo(nearL.x, nearL.y);
  ctx.closePath();
  ctx.fill();

  // 发光透视纵向网格线
  ctx.strokeStyle = feverActive ? 'rgba(255, 42, 133, 0.28)' : 'rgba(0, 245, 212, 0.18)';
  ctx.lineWidth = 1;
  for (let gx = -180; gx <= 180; gx += 45) {
    const pNear = projectWorldToScreen(gx, 0, 0.08);
    const pFar = projectWorldToScreen(gx, 0, 0.98);
    ctx.beginPath();
    ctx.moveTo(pFar.x, pFar.y);
    ctx.lineTo(pNear.x, pNear.y);
    ctx.stroke();
  }

  // 发光透视横向网格线（含传送带流光提示）
  const zSteps = [0.14, 0.28, 0.41, 0.54, 0.67, 0.80, 0.94];
  zSteps.forEach((zVal) => {
    const pl = projectWorldToScreen(-185, 0, zVal);
    const pr = projectWorldToScreen(185, 0, zVal);
    const isRow = zVal === 0.28 || zVal === 0.54 || zVal === 0.80;
    ctx.strokeStyle = isRow
      ? 'rgba(255, 209, 102, 0.30)'
      : 'rgba(0, 245, 212, 0.13)';
    ctx.lineWidth = isRow ? 1.5 : 1;
    if (hasConveyor && isRow) {
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -timeSec * 28;
    } else {
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.moveTo(pl.x, pl.y);
    ctx.lineTo(pr.x, pr.y);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // 展台左右霓虹护栏灯带
  ctx.shadowColor = '#00F5D4';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#00F5D4';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(nearL.x, nearL.y);
  ctx.lineTo(farL.x, farL.y);
  ctx.lineTo(farR.x, farR.y);
  ctx.lineTo(nearR.x, nearR.y);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 展台后方霓虹招牌拱门 "夜 市 套 圈 王"
  ctx.fillStyle = 'rgba(18, 14, 44, 0.92)';
  roundRectPath(ctx, 132, farL.y - 34, 186, 26, 8);
  ctx.fill();
  ctx.strokeStyle = '#FF2A85';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦ 国潮赛博夜市 · 套圈擂台 ✦', 225, farL.y - 21);

  ctx.restore();
}
class CanvasUIRenderer {
  constructor() {
    this.hitRegions = [];
  }

  clearRegions() {
    this.hitRegions = [];
  }

  addRegion(id, x, y, w, h, meta = {}) {
    this.hitRegions.push({ id, x, y, w, h, ...meta });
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

  drawNeonButton(ctx, { id, x, y, w, h, label, sublabel = '', primary = false, accent = '#00F5D4', timeSec = 0 }) {
    const pulse = primary ? 1 + 0.018 * Math.sin(timeSec * 4.5) : 1;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.translate(-cx, -cy);

    if (primary) {
      const bg = ctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, '#00F5D4');
      bg.addColorStop(0.55, '#FFD166');
      bg.addColorStop(1, '#FF2A85');
      ctx.shadowColor = 'rgba(0, 245, 212, 0.55)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = bg;
      roundRectPath(ctx, x, y, w, h, 14);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#090818';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = 'rgba(9, 8, 24, 0.8)';
        ctx.fillText(sublabel, cx, cy + 12);
      }
    } else {
      ctx.fillStyle = 'rgba(22, 18, 54, 0.86)';
      roundRectPath(ctx, x, y, w, h, 14);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.fillStyle = '#F8F9FF';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.fillStyle = accent;
        ctx.font = '11px sans-serif';
        ctx.fillText(sublabel, cx, cy + 11);
      }
    }
    ctx.restore();

    if (id) this.addRegion(id, x, y, w, h, { label });
  }

  drawTopStatusPills(ctx, store, audio, safeTop, showBack = false) {
    const y = safeTop + 6;

    if (showBack) {
      ctx.fillStyle = 'rgba(22, 18, 54, 0.9)';
      roundRectPath(ctx, 14, y, 64, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#00F5D4';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('← 返回', 46, y + 17);
      this.addRegion('back_home', 14, y, 64, 34, { label: '返回' });
    } else {
      // 玩家昵称药丸（点击可直接打开排行榜或改名）
      ctx.fillStyle = 'rgba(22, 18, 54, 0.88)';
      roundRectPath(ctx, 14, y, 146, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#E8ECFF';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`👤 ${store.profile.nickname}`, 24, y + 17);
      this.addRegion('open_leaderboard', 14, y, 146, 34, { label: '排行榜' });
    }

    // 总星数与霓虹币药丸
    const pillX = showBack ? 88 : 168;
    ctx.fillStyle = 'rgba(22, 18, 54, 0.88)';
    roundRectPath(ctx, pillX, y, 110, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${store.getTotalStars()}/30`, pillX + 55, y + 17);

    const coinX = pillX + 118;
    ctx.fillStyle = 'rgba(22, 18, 54, 0.88)';
    roundRectPath(ctx, coinX, y, 104, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.fillText(`🪙 ${store.profile.coins}`, coinX + 52, y + 17);

    // 静音开关（微信端避让右上角胶囊区域：放于左侧或次右位置）
    const muteX = 398;
    ctx.fillStyle = 'rgba(22, 18, 54, 0.9)';
    roundRectPath(ctx, muteX, y, 38, 34, 10);
    ctx.fill();
    ctx.strokeStyle = audio.muted ? 'rgba(255,92,119,0.6)' : 'rgba(0,245,212,0.5)';
    ctx.stroke();
    ctx.fillStyle = audio.muted ? '#FF5C77' : '#00F5D4';
    ctx.font = '15px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', muteX + 19, y + 18);
    this.addRegion('toggle_mute', muteX, y, 38, 34, { label: '音效开关' });
  }

  renderHomeScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    drawPerspectiveStage(ctx, timeSec, { feverActive: false, hasConveyor: true });

    // 首页展台动态陈列三尊招牌大奖与环绕飞行套圈
    const demoTargets = [
      { prizeId: 'lucky_cat', x: -95, z: 0.48, bodyRadius: 20, height: 40, rarity: 'rare', baseScore: 180, pedestalHeight: 10, pedestalMultiplier: 1 },
      { prizeId: 'cyber_dragon', x: 0, z: 0.68, bodyRadius: 26, height: 62, rarity: 'mythic', isBoss: true, baseScore: 850, pedestalHeight: 24, pedestalMultiplier: 2 },
      { prizeId: 'golden_trophy', x: 95, z: 0.48, bodyRadius: 22, height: 50, rarity: 'legendary', baseScore: 460, pedestalHeight: 14, pedestalMultiplier: 2 }
    ];
    for (const dt of demoTargets.sort((a, b) => b.z - a.z)) {
      drawStageTarget(ctx, dt, timeSec);
    }

    // 环绕展示流光套圈
    const demoRing = {
      x: Math.sin(timeSec * 2.1) * 95,
      y: 34 + Math.abs(Math.cos(timeSec * 2.1)) * 28,
      z: 0.34 + 0.18 * Math.sin(timeSec * 1.4),
      vx: Math.cos(timeSec * 2.1) * 120,
      innerRadius: 28,
      skinId: store.profile.equippedSkin,
      state: 'flying',
      trail: []
    };
    drawRing25D(ctx, demoRing, timeSec);

    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, false);

    // 主标题区
    const titleY = viewport.safeArea.top + 88;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CYBER NIGHT MARKET · 2.5D ARCADE', 225, titleY - 28);

    ctx.shadowColor = '#FF2A85';
    ctx.shadowBlur = 22;
    const titleGrad = ctx.createLinearGradient(85, titleY - 18, 365, titleY + 24);
    titleGrad.addColorStop(0, '#00F5D4');
    titleGrad.addColorStop(0.48, '#FFFFFF');
    titleGrad.addColorStop(0.75, '#FFD166');
    titleGrad.addColorStop(1, '#FF2A85');
    ctx.fillStyle = titleGrad;
    ctx.font = '900 42px sans-serif';
    ctx.fillText('霓虹套圈王', 225, titleY + 10);
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(235, 240, 255, 0.85)';
    ctx.font = '13px sans-serif';
    ctx.fillText('10 大机关闯关 · 空心绝杀 · 狂热双倍 · 多维争霸榜', 225, titleY + 42);
    ctx.restore();

    // 底部玻璃拟态操作面板
    ctx.save();
    ctx.fillStyle = 'rgba(12, 10, 32, 0.84)';
    roundRectPath(ctx, 20, 500, 410, 276, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    const curLvl = store.profile.unlockedLevel;
    const lvlMeta = CAMPAIGN_LEVELS[curLvl - 1] || CAMPAIGN_LEVELS[0];

    this.drawNeonButton(ctx, {
      id: 'start_campaign',
      x: 38,
      y: 518,
      w: 374,
      h: 62,
      label: `🎯 立即闯关 · 第 ${curLvl} 关`,
      sublabel: `${lvlMeta.name}（${lvlMeta.mechanicTag}）`,
      primary: true,
      timeSec
    });

    this.drawNeonButton(ctx, {
      id: 'start_endless',
      x: 38,
      y: 590,
      w: 374,
      h: 52,
      label: '♾️ 无尽街机挑战',
      sublabel: `最高纪录 ${store.profile.endlessBestScore} 分 · 第 ${store.profile.endlessBestWave || 0} 波`,
      accent: '#FF2A85',
      timeSec
    });

    const navButtons = [
      { id: 'open_levels', label: '🗺️ 选关', sub: `${curLvl}/10 解锁`, color: '#00F5D4' },
      { id: 'open_leaderboard', label: '🏆 排行', sub: '三榜争霸', color: '#FFD166' },
      { id: 'open_shop', label: '💍 商店', sub: '皮肤/道具', color: '#FF2A85' },
      { id: 'open_codex', label: '📖 图鉴', sub: `${store.profile.unlockedAchievements.length}/8 成就`, color: '#9B5DE5' }
    ];

    navButtons.forEach((b, i) => {
      const bx = 38 + i * 95;
      this.drawNeonButton(ctx, {
        id: b.id,
        x: bx,
        y: 654,
        w: 89,
        h: 62,
        label: b.label,
        sublabel: b.sub,
        accent: b.color,
        timeSec
      });
    });

    // 底部操作微提示
    ctx.fillStyle = 'rgba(200, 210, 255, 0.65)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('支持触屏与鼠标拖拽 · 微信小游戏零改造无缝运行', 225, 748);
  }

  renderLevelsScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const headerY = viewport.safeArea.top + 62;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 24px sans-serif';
    ctx.fillText('夜市十关擂台地图', 225, headerY);
    ctx.fillStyle = '#00F5D4';
    ctx.font = '12px sans-serif';
    ctx.fillText('通关解锁后续擂台 · 剩余套圈额外结算 +60分/圈', 225, headerY + 22);

    const startY = headerY + 44;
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
        ? (isBoss ? 'rgba(48, 18, 58, 0.92)' : 'rgba(20, 18, 52, 0.9)')
        : 'rgba(14, 13, 30, 0.72)';
      roundRectPath(ctx, x, y, cardW, cardH, 14);
      ctx.fill();
      ctx.lineWidth = unlocked ? 1.6 : 1;
      ctx.strokeStyle = !unlocked
        ? 'rgba(255,255,255,0.14)'
        : isBoss
          ? '#FFD166'
          : rec.stars >= 3
            ? '#FFD166'
            : '#00F5D4';
      ctx.stroke();

      // 关卡号与标题
      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? (isBoss ? '#FFD166' : '#00F5D4') : '#6C7293';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`STAGE ${String(lvl.id).padStart(2, '0')} · ${lvl.mechanicTag}`, x + 12, y + 20);

      ctx.fillStyle = unlocked ? '#FFFFFF' : '#7E84A3';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(lvl.name, x + 12, y + 44);

      if (unlocked) {
        // 星级展示
        for (let s = 0; s < 3; s++) {
          ctx.fillStyle = s < rec.stars ? '#FFD166' : 'rgba(255,255,255,0.18)';
          ctx.font = '16px sans-serif';
          ctx.fillText('★', x + 12 + s * 20, y + 70);
        }
        ctx.fillStyle = 'rgba(220, 228, 255, 0.8)';
        ctx.font = '11px sans-serif';
        ctx.fillText(rec.bestScore > 0 ? `最高 ${rec.bestScore} 分` : `目标 ${lvl.starThresholds[0]} 分`, x + 12, y + 94);

        // 开玩小按钮标签
        ctx.fillStyle = isBoss ? '#FFD166' : '#00F5D4';
        roundRectPath(ctx, x + cardW - 58, y + cardH - 32, 46, 22, 7);
        ctx.fill();
        ctx.fillStyle = '#090818';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('挑战', x + cardW - 35, y + cardH - 17);

        this.addRegion(`play_level_${lvl.id}`, x, y, cardW, cardH, { levelId: lvl.id });
      } else {
        ctx.fillStyle = 'rgba(160, 170, 210, 0.55)';
        ctx.font = '12px sans-serif';
        ctx.fillText('🔒 通关前一关解锁', x + 12, y + 78);
      }

      ctx.restore();
    });
  }

  renderPlayingScene(ctx, game, timeSec) {
    const { state, store, audio, effects, viewport } = game;
    const feverActive = state.feverTimer > 0;
    const hasConveyor = state.env.targets.some((t) => t.moveAmp > 0);

    drawNightMarketBackground(ctx, timeSec, effects, feverActive);
    drawPerspectiveStage(ctx, timeSec, { feverActive, hasConveyor });
    effects.renderWindStreaks(ctx, state.env.wind);

    // 1. 瞄准抛物线预览光点与地面落点光环（在奖品之前绘制地面光环更真实）
    let preview = null;
    if (state.aiming && state.aimParams && state.aimParams.valid) {
      const rq = computeReleaseQuality(state.chargeTimer);
      preview = simulateTrajectory({
        aimX: state.aimParams.aimX,
        aimZ: state.aimParams.aimZ,
        wind: state.env.wind,
        isPerfect: rq.isPerfect,
        giantRing: state.activeItemFlags.giant_ring,
        magnetRing: state.activeItemFlags.magnet_ring,
        laserSight: state.activeItemFlags.laser_sight,
        feverActive,
        skinId: store.profile.equippedSkin
      });

      const fullLock = Boolean(state.activeItemFlags.laser_sight || feverActive);
      const land = preview.landingScreen;
      const ringRadiusPx = (28 * (state.activeItemFlags.giant_ring ? 1.45 : 1)) * land.scale * 1.08;

      // 地面落点光环
      ctx.save();
      ctx.strokeStyle = rq.isPerfect ? '#FFD166' : (fullLock ? '#00F5D4' : '#FF2A85');
      ctx.lineWidth = fullLock ? 2.8 : 2.0;
      ctx.beginPath();
      ctx.ellipse(land.x, land.y, ringRadiusPx, ringRadiusPx * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = rq.isPerfect ? 'rgba(255,209,102,0.18)' : 'rgba(0,245,212,0.14)';
      ctx.fill();
      ctx.restore();
    }

    // 2. 按纵深 z 从远到近排序绘制所有奖品与飞行套圈
    const renderQueue = [];
    for (const t of state.env.targets) {
      renderQueue.push({ kind: 'target', z: t.z, obj: t });
    }
    for (const r of state.activeRings) {
      renderQueue.push({ kind: 'ring', z: r.z, obj: r });
    }
    renderQueue.sort((a, b) => b.z - a.z);

    for (const item of renderQueue) {
      if (item.kind === 'target') {
        drawStageTarget(ctx, item.obj, timeSec);
      } else {
        drawRing25D(ctx, item.obj, timeSec);
      }
    }

    // 3. 抛物线空中流光轨迹点
    if (preview) {
      const fullLock = Boolean(state.activeItemFlags.laser_sight || feverActive);
      const visibleCount = fullLock ? preview.points.length : Math.ceil(preview.points.length * 0.72);
      ctx.save();
      for (let i = 1; i < visibleCount; i++) {
        const pt = preview.points[i];
        const alpha = fullLock ? 0.85 : (1 - i / (visibleCount + 2)) * 0.82;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fullLock ? '#00F5D4' : '#FFD166';
        ctx.beginPath();
        ctx.arc(pt.screen.x, pt.screen.y, Math.max(2.2, 4.8 * pt.screen.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. 发射台待发套圈与「完美出手」呼吸缩圈判定环
    if (state.ringsLeft > 0 && !state.settlement) {
      const launchRing = {
        x: 0,
        y: 18,
        z: 0,
        vx: 0,
        innerRadius: 28 * (state.activeItemFlags.giant_ring ? 1.45 : 1),
        skinId: store.profile.equippedSkin,
        magnetRing: state.activeItemFlags.magnet_ring,
        feverActive,
        state: 'ready',
        trail: []
      };
      drawRing25D(ctx, launchRing, timeSec);

      const padProj = projectWorldToScreen(0, 18, 0);
      if (state.aiming) {
        const rq = computeReleaseQuality(state.chargeTimer);
        ctx.save();
        // 基准甜区金环
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(padProj.x, padProj.y, 38, 0, Math.PI * 2);
        ctx.stroke();

        // 动态呼吸收缩环
        ctx.strokeStyle = rq.isPerfect ? '#FFD166' : '#00F5D4';
        ctx.lineWidth = rq.isPerfect ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.arc(padProj.x, padProj.y, 38 * rq.ringFactor, 0, Math.PI * 2);
        ctx.stroke();

        if (rq.isPerfect) {
          ctx.fillStyle = '#FFD166';
          ctx.font = '900 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✦ PERFECT 完美甜区! ✦', padProj.x, padProj.y - 50);
        }
        ctx.restore();
      } else if (state.throwsCount === 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(235, 240, 255, 0.85)';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👆 按住套圈向上推射或向下拉弓瞄准 · 缩圈重合松手触发 PERFECT', 225, 704);
        ctx.restore();
      }
    }

    // 5. 局内顶部 HUD 信息栏
    this.renderGameplayHUD(ctx, game, timeSec);

    // 6. 底部三大主动道具栏
    this.renderActiveItemsBar(ctx, game);

    // 7. 结算弹窗遮罩（若本局已结束）
    if (state.settlement) {
      this.renderSettlementModal(ctx, game, timeSec);
    }
  }

  renderGameplayHUD(ctx, game, timeSec) {
    const { state, audio, viewport } = game;
    const topY = viewport.safeArea.top + 6;
    const feverActive = state.feverTimer > 0;

    // 返回按钮
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 12, topY, 42, 36, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,245,212,0.5)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('←', 33, topY + 18);
    this.addRegion('exit_stage', 12, topY, 42, 36, { label: '退出关卡' });

    // 关卡/波次与总分主面板
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 60, topY, 212, 42, 12);
    ctx.fill();
    ctx.strokeStyle = feverActive ? '#FF2A85' : 'rgba(0,245,212,0.4)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 11px sans-serif';
    const stageTitle = state.mode === 'endless'
      ? `♾️ 无尽模式 · 第 ${state.wave} 波`
      : `第 ${state.levelDef.id} 关 · ${state.levelDef.name}`;
    ctx.fillText(stageTitle, 72, topY + 13);

    ctx.fillStyle = '#FFD166';
    ctx.font = '900 17px sans-serif';
    ctx.fillText(`${state.score} 分`, 72, topY + 31);

    if (state.mode === 'campaign') {
      const nextStar = state.levelDef.starThresholds.find((t) => state.score < t) || state.levelDef.starThresholds[2];
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(225,232,255,0.75)';
      ctx.font = '10px sans-serif';
      ctx.fillText(`目标 ${nextStar}`, 262, topY + 31);
    }

    // 剩余套圈与倒计时面板
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 278, topY, 116, 42, 12);
    ctx.fill();
    ctx.strokeStyle = state.ringsLeft <= 2 ? '#FF3355' : 'rgba(255,209,102,0.5)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.ringsLeft <= 2 ? '#FF5C77' : '#FFD166';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`⭕ × ${state.ringsLeft}`, 336, state.timeLeft !== null ? topY + 14 : topY + 21);

    if (state.timeLeft !== null) {
      const urgent = state.timeLeft <= 10;
      ctx.fillStyle = urgent ? '#FF3355' : '#00F5D4';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`⏱ ${Math.ceil(state.timeLeft)}s`, 336, topY + 31);
    }

    // 静音按钮
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 400, topY, 38, 36, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,245,212,0.4)';
    ctx.stroke();
    ctx.font = '15px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', 419, topY + 19);
    this.addRegion('toggle_mute', 400, topY, 38, 36, { label: '静音' });

    // 第二排状态条：FEVER 狂热能量槽 + 动态风速仪 + 连击火焰胶囊
    const barY = topY + 50;
    ctx.fillStyle = 'rgba(15, 13, 38, 0.86)';
    roundRectPath(ctx, 12, barY, 206, 26, 9);
    ctx.fill();

    const feverRatio = feverActive ? (state.feverTimer / 10) : (state.feverGauge / 100);
    const fillW = Math.max(0, Math.min(200, 200 * feverRatio));
    if (fillW > 0) {
      const fg = ctx.createLinearGradient(15, barY, 215, barY);
      fg.addColorStop(0, '#00F5D4');
      fg.addColorStop(0.5, '#FF2A85');
      fg.addColorStop(1, '#FFD166');
      ctx.fillStyle = fg;
      roundRectPath(ctx, 15, barY + 3, fillW, 20, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      feverActive ? `⚡ FEVER 狂热 2.0X (${state.feverTimer.toFixed(1)}s)` : `⚡ 狂热能量 ${Math.round(state.feverGauge)}%`,
      115,
      barY + 13
    );

    // 风向风速仪 HUD
    ctx.fillStyle = 'rgba(15, 13, 38, 0.86)';
    roundRectPath(ctx, 226, barY, 118, 26, 9);
    ctx.fill();
    const windVal = state.env.wind;
    const windLocked = state.activeItemFlags.laser_sight || feverActive;
    ctx.fillStyle = windLocked ? '#00F5D4' : (Math.abs(windVal) < 0.08 ? '#B8C2E0' : '#FFD166');
    ctx.font = 'bold 11px sans-serif';
    const windLabel = windLocked
      ? '⌖ 定风锁点中'
      : Math.abs(windVal) < 0.08
        ? '🌬 无风平稳'
        : `🌬 横风 ${windVal > 0 ? '→' : '←'} ${Math.abs(windVal).toFixed(1)}`;
    ctx.fillText(windLabel, 285, barY + 13);

    // 连击胶囊
    if (state.combo >= 2) {
      const pulse = 1 + 0.06 * Math.sin(timeSec * 10);
      ctx.save();
      ctx.translate(396, barY + 13);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(255, 42, 133, 0.92)';
      roundRectPath(ctx, -44, -13, 88, 26, 9);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.font = '900 11px sans-serif';
      ctx.fillText(`🔥 ${state.combo}连击`, 0, 0);
      ctx.restore();
    }
  }

  renderActiveItemsBar(ctx, game) {
    const { state, store } = game;
    const y = 720;
    const cardW = 132;
    const cardH = 62;

    ITEM_LIST.forEach((item, idx) => {
      const x = 14 + idx * (cardW + 13);
      const count = store.profile.items[item.id] || 0;
      const active = Boolean(state.activeItemFlags[item.id]);

      ctx.save();
      ctx.fillStyle = active ? 'rgba(0, 245, 212, 0.22)' : 'rgba(16, 14, 42, 0.9)';
      roundRectPath(ctx, x, y, cardW, cardH, 12);
      ctx.fill();
      ctx.lineWidth = active ? 2.2 : 1.2;
      ctx.strokeStyle = active ? item.color : 'rgba(255, 255, 255, 0.18)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = item.color;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${item.icon} ${item.shortName}`, x + 10, y + 20);

      ctx.textAlign = 'right';
      ctx.fillStyle = count > 0 ? '#FFFFFF' : '#FFD166';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(active ? '已激活' : (count > 0 ? `×${count}` : `🪙${item.cost}`), x + cardW - 10, y + 20);

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(210, 220, 255, 0.72)';
      ctx.font = '10px sans-serif';
      const shortHint = item.id === 'giant_ring'
        ? '内径+45% 双雕利器'
        : item.id === 'magnet_ring'
          ? '自动磁吸高分大奖'
          : '免疫横风 激光锁点';
      ctx.fillText(shortHint, x + 10, y + 44);
      ctx.restore();

      if (!state.settlement) {
        this.addRegion(`use_item_${item.id}`, x, y, cardW, cardH, { itemId: item.id });
      }
    });
  }

  renderSettlementModal(ctx, game, timeSec) {
    const { state } = game;
    const s = state.settlement;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 5, 18, 0.80)';
    ctx.fillRect(0, 0, 450, 800);

    ctx.fillStyle = '#151236';
    roundRectPath(ctx, 34, 175, 382, 430, 22);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = s.passed ? '#FFD166' : '#FF2A85';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = s.passed ? '#FFD166' : '#FF5C77';
    ctx.font = '900 28px sans-serif';
    const headline = state.mode === 'endless'
      ? '无尽街机战报'
      : (s.passed ? '🎉 恭喜闯关成功!' : '💡 差一点就过关啦');
    ctx.fillText(headline, 225, 222);

    if (state.mode === 'campaign') {
      for (let i = 0; i < 3; i++) {
        const lit = i < s.stars;
        ctx.font = '38px sans-serif';
        ctx.fillStyle = lit ? '#FFD166' : 'rgba(255,255,255,0.16)';
        ctx.fillText('★', 165 + i * 60, 275);
      }
    } else {
      ctx.fillStyle = '#00F5D4';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`成功挺进第 ${state.wave} 波夜市挑战`, 225, 272);
    }

    // 战绩明细框
    ctx.fillStyle = 'rgba(9, 8, 24, 0.65)';
    roundRectPath(ctx, 58, 308, 334, 152, 14);
    ctx.fill();

    const rows = state.mode === 'campaign'
      ? [
          ['局内套圈得分', `${s.baseScore} 分`],
          ['剩余套圈奖励', `+${s.ringBonus} 分`],
          ['最终结算总分', `${s.finalScore} 分`],
          ['本局获得霓虹币', `+🪙 ${s.coinsEarned}`]
        ]
      : [
          ['本局最终总分', `${s.finalScore} 分`],
          ['闯过最高波次', `第 ${state.wave} 波`],
          ['本局最高连击', `${state.bestSessionCombo} 连击`],
          ['本局获得霓虹币', `+🪙 ${s.coinsEarned}`]
        ];

    rows.forEach(([k, v], idx) => {
      const ry = 334 + idx * 32;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(220, 228, 255, 0.8)';
      ctx.font = '13px sans-serif';
      ctx.fillText(k, 78, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = idx === 2 ? '#00F5D4' : '#FFD166';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(v, 372, ry);
    });
    ctx.restore();

    // 底部操作按钮
    this.drawNeonButton(ctx, {
      id: 'settlement_retry',
      x: 58,
      y: 482,
      w: 158,
      h: 48,
      label: '🔄 再战一局',
      accent: '#00F5D4',
      timeSec
    });

    if (state.mode === 'campaign' && s.passed && state.levelDef.id < 10) {
      this.drawNeonButton(ctx, {
        id: 'settlement_next',
        x: 234,
        y: 482,
        w: 158,
        h: 48,
        label: '▶ 下一关',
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
        label: '🏆 查看排名',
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
      label: '返回霓虹大厅',
      accent: 'rgba(255,255,255,0.35)',
      timeSec
    });
  }

  renderLeaderboardScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState, adapter } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const topY = viewport.safeArea.top + 56;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 23px sans-serif';
    ctx.fillText('🏆 赛博夜市风云排行榜', 225, topY);

    // 三栏切换 Tab
    const tabs = [
      { id: 'campaign', label: '闯关总分榜' },
      { id: 'endless', label: '无尽极限榜' },
      { id: 'stars', label: '全关星级榜' }
    ];
    const activeTab = uiState.leaderboardTab || 'campaign';
    tabs.forEach((t, idx) => {
      const tx = 20 + idx * 138;
      const ty = topY + 22;
      const selected = activeTab === t.id;
      ctx.fillStyle = selected ? '#00F5D4' : 'rgba(22, 18, 54, 0.88)';
      roundRectPath(ctx, tx, ty, 132, 36, 10);
      ctx.fill();
      if (!selected) {
        ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
        ctx.stroke();
      }
      ctx.fillStyle = selected ? '#090818' : '#E0E6FF';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, tx + 66, ty + 18);
      this.addRegion(`lb_tab_${t.id}`, tx, ty, 132, 36, { tab: t.id });
    });

    const board = store.getLeaderboard(activeTab);
    const me = board.find((e) => e.isPlayer);

    // 玩家个人名片与自定义改名区
    const cardY = topY + 68;
    ctx.fillStyle = 'rgba(30, 22, 72, 0.94)';
    roundRectPath(ctx, 20, cardY, 410, 66, 14);
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`我的排名：第 ${me.rank} 名 · ${store.profile.nickname}`, 34, cardY + 23);

    const valUnit = activeTab === 'stars' ? `★ ${me.value} 星` : `${me.value} 分`;
    const promoTxt = me.promotion > 0 ? `  ↑ 晋升 ${me.promotion} 名!` : '  冲击更高名次!';
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`当前成绩：${valUnit}${promoTxt}`, 34, cardY + 46);

    // 改名与随机称号按钮
    this.drawNeonButton(ctx, {
      id: 'edit_nickname',
      x: 280,
      y: cardY + 14,
      w: 68,
      h: 38,
      label: '✎ 改名',
      accent: '#00F5D4',
      timeSec
    });
    this.drawNeonButton(ctx, {
      id: 'cycle_nickname',
      x: 354,
      y: cardY + 14,
      w: 66,
      h: 38,
      label: '🎲 称号',
      accent: '#FF2A85',
      timeSec
    });

    // 榜单列表（展示前 11 名完整街机竞争席位）
    const listStartY = cardY + 78;
    const rowH = 44;
    board.slice(0, 11).forEach((entry, i) => {
      const ry = listStartY + i * (rowH + 5);
      if (ry + rowH > 786) return;

      ctx.save();
      ctx.fillStyle = entry.isPlayer
        ? 'rgba(0, 245, 212, 0.20)'
        : i < 3
          ? 'rgba(38, 28, 76, 0.88)'
          : 'rgba(16, 14, 40, 0.82)';
      roundRectPath(ctx, 20, ry, 410, rowH, 10);
      ctx.fill();
      if (entry.isPlayer || i < 3) {
        ctx.strokeStyle = entry.isPlayer ? '#00F5D4' : (i === 0 ? '#FFD166' : i === 1 ? '#E0FBFC' : '#FF9F1C');
        ctx.lineWidth = entry.isPlayer ? 1.8 : 1.1;
        ctx.stroke();
      }

      // 名次徽标
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px sans-serif';
      const medal = entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`;
      ctx.fillStyle = entry.rank <= 3 ? '#FFD166' : '#B8C2E0';
      ctx.fillText(medal, 46, ry + 22);

      // 选手名称与头衔
      ctx.textAlign = 'left';
      ctx.fillStyle = entry.isPlayer ? '#00F5D4' : '#FFFFFF';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(entry.nickname, 74, ry + 18);

      ctx.fillStyle = 'rgba(200, 210, 255, 0.65)';
      ctx.font = '10px sans-serif';
      ctx.fillText(entry.tag, 74, ry + 34);

      if (entry.isPlayer && entry.promotion > 0) {
        ctx.fillStyle = '#FFD166';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(`↑+${entry.promotion}`, 215, ry + 23);
      }

      // 分数/星级
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFD166';
      ctx.font = '900 15px sans-serif';
      ctx.fillText(activeTab === 'stars' ? `★ ${entry.value}` : `${entry.value}`, 414, ry + 23);
      ctx.restore();
    });

    // 若运行于微信小游戏环境且存在开放数据域画布，同步状态提示
    if (adapter && adapter.platform === 'wx') {
      adapter.postOpenDataMessage({ type: 'RENDER_FRIENDS', tab: activeTab });
    }
  }

  renderShopScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const topY = viewport.safeArea.top + 56;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px sans-serif';
    ctx.fillText('💍 霓虹套圈工坊 & 道具店', 225, topY);

    // 5 款套圈皮肤卡片列表
    let curY = topY + 24;
    RING_SKINS.forEach((skin) => {
      const unlocked = store.profile.unlockedSkins.includes(skin.id);
      const equipped = store.profile.equippedSkin === skin.id;

      ctx.save();
      ctx.fillStyle = equipped ? 'rgba(0, 245, 212, 0.16)' : 'rgba(18, 15, 44, 0.88)';
      roundRectPath(ctx, 20, curY, 410, 74, 14);
      ctx.fill();
      ctx.strokeStyle = equipped ? '#00F5D4' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = equipped ? 2 : 1;
      ctx.stroke();

      // 左侧实时动态光环预览
      ctx.shadowColor = skin.glowColor;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = skin.outerColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(58, curY + 37, 24, 13, Math.sin(timeSec * 2) * 0.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = 'left';
      ctx.fillStyle = skin.outerColor;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(skin.name, 98, curY + 25);

      ctx.fillStyle = 'rgba(220, 228, 255, 0.78)';
      ctx.font = '11px sans-serif';
      ctx.fillText(skin.desc.slice(0, 21), 98, curY + 48);

      const btnLabel = equipped
        ? '已装备'
        : unlocked
          ? '装备'
          : skin.minStars > 0 && store.getTotalStars() >= skin.minStars
            ? '免费领取'
            : `🪙 ${skin.cost}`;

      this.drawNeonButton(ctx, {
        id: `skin_action_${skin.id}`,
        x: 326,
        y: curY + 18,
        w: 90,
        h: 38,
        label: btnLabel,
        primary: !equipped && unlocked,
        accent: equipped ? '#00F5D4' : '#FFD166',
        timeSec
      });
      ctx.restore();

      curY += 84;
    });

    // 底部三大主动道具快捷补货区
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⚡ 局内主动道具补给（点击购买 +1）', 22, curY + 14);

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
        sublabel: `购买 +1 · 🪙${item.cost}`,
        accent: item.color,
        timeSec
      });
    });
  }

  renderCodexScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const topY = viewport.safeArea.top + 54;
    const subTab = uiState.codexTab || 'prizes';

    // 双栏切换：奖品图鉴 / 成就徽章
    const tabs = [
      { id: 'prizes', label: `📖 奖品图鉴 (${Object.keys(store.profile.prizeCounts).length}/${PRIZE_LIST.length})` },
      { id: 'achievements', label: `🏅 成就徽章 (${store.profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})` }
    ];
    tabs.forEach((t, i) => {
      const tx = 20 + i * 208;
      const selected = subTab === t.id;
      ctx.fillStyle = selected ? '#00F5D4' : 'rgba(22, 18, 54, 0.88)';
      roundRectPath(ctx, tx, topY, 202, 38, 11);
      ctx.fill();
      ctx.fillStyle = selected ? '#090818' : '#E0E6FF';
      ctx.font = 'bold 13px sans-serif';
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
        ctx.fillStyle = isSelected ? 'rgba(0, 245, 212, 0.18)' : 'rgba(18, 15, 44, 0.86)';
        roundRectPath(ctx, x, y, cellW, cellH, 12);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#00F5D4' : (count > 0 ? 'rgba(255,209,102,0.45)' : 'rgba(255,255,255,0.12)');
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.stroke();

        ctx.globalAlpha = count > 0 || prize.isHazard ? 1 : 0.42;
        drawPrizeArtwork(ctx, prize.id, x + cellW * 0.5, y + 58, 0.78, timeSec, { static: count === 0 });
        ctx.globalAlpha = 1;

        ctx.textAlign = 'center';
        ctx.fillStyle = count > 0 ? '#FFFFFF' : '#8E96B8';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(prize.name.replace('终极Boss·', ''), x + cellW * 0.5, y + 76);

        ctx.fillStyle = prize.isHazard ? '#FF5C77' : '#FFD166';
        ctx.font = '10px sans-serif';
        ctx.fillText(count > 0 ? `捕获 ×${count}` : `${prize.rarityLabel}`, x + cellW * 0.5, y + 90);
        ctx.restore();

        this.addRegion(`select_prize_${prize.id}`, x, y, cellW, cellH, { prizeId: prize.id });
      });

      // 底部选中奖品详情卡
      const detailY = 668;
      ctx.fillStyle = 'rgba(22, 18, 56, 0.94)';
      roundRectPath(ctx, 20, detailY, 410, 110, 14);
      ctx.fill();
      ctx.strokeStyle = '#00F5D4';
      ctx.stroke();

      drawPrizeArtwork(ctx, selectedPrize.id, 66, detailY + 78, 1.05, timeSec);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFD166';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${selectedPrize.name} [${selectedPrize.rarityLabel}]`, 114, detailY + 28);
      ctx.fillStyle = '#00F5D4';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(
        `基础分值：${selectedPrize.baseScore > 0 ? '+' : ''}${selectedPrize.baseScore} 分 · 已捕获 ${store.profile.prizeCounts[selectedPrize.id] || 0} 次`,
        114,
        detailY + 50
      );
      ctx.fillStyle = '#E0E6FF';
      ctx.font = '11px sans-serif';
      ctx.fillText(selectedPrize.desc.slice(0, 26), 114, detailY + 72);
      if (selectedPrize.desc.length > 26) {
        ctx.fillText(selectedPrize.desc.slice(26), 114, detailY + 90);
      }
    } else {
      // 8 枚成就徽章列表
      let ay = topY + 52;
      ACHIEVEMENTS.forEach((ach) => {
        const done = store.profile.unlockedAchievements.includes(ach.id);
        ctx.save();
        ctx.fillStyle = done ? 'rgba(0, 245, 212, 0.15)' : 'rgba(18, 15, 44, 0.85)';
        roundRectPath(ctx, 20, ay, 410, 68, 13);
        ctx.fill();
        ctx.strokeStyle = done ? '#FFD166' : 'rgba(255,255,255,0.14)';
        ctx.stroke();

        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ach.icon, 54, ay + 36);

        ctx.textAlign = 'left';
        ctx.fillStyle = done ? '#FFD166' : '#FFFFFF';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(ach.name, 86, ay + 24);

        ctx.fillStyle = 'rgba(220, 228, 255, 0.78)';
        ctx.font = '11px sans-serif';
        ctx.fillText(ach.desc, 86, ay + 46);

        ctx.textAlign = 'right';
        ctx.fillStyle = done ? '#00F5D4' : '#FFD166';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(done ? '✓ 已达成' : `+🪙${ach.rewardCoins}`, 414, ay + 35);
        ctx.restore();

        ay += 76;
      });
    }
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
      selectedPrizeId: 'cyber_dragon'
    };

    this.timeSec = 0;
    this.lastFrameMs = null;
    this.rafId = null;
    this.running = false;
    this.viewport = this.adapter.getViewport();

    this.state = this.createEmptyPlayState();
    this.bindInput();
  }

  createEmptyPlayState() {
    const lvl = getLevelById(1);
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

  handlePointerDown(pt) {
    this.audio.unlock();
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
      this.state.aimParams = screenAimToLaunchParams(pt, pt);
    }
  }

  handlePointerMove(pt) {
    if (this.scene === 'playing' && this.state.aiming) {
      this.state.aimCurrent = pt;
      this.state.aimParams = screenAimToLaunchParams(this.state.aimStart, pt);
    }
  }

  handlePointerUp(pt) {
    if (this.scene !== 'playing' || !this.state.aiming) return;
    const params = screenAimToLaunchParams(this.state.aimStart, pt);
    this.state.aiming = false;
    if (params.valid && this.state.ringsLeft > 0 && !this.state.settlement) {
      this.launchRingWithParams(params);
    }
  }

  handleRegionAction(region) {
    const { id } = region;
    this.audio.playUiClick();

    if (id === 'toggle_mute') {
      const muted = this.audio.toggleMuted();
      this.store.profile.muted = muted;
      this.store.save();
      return;
    }

    if (id === 'back_home' || id === 'exit_stage') {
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

    if (id === 'cycle_nickname') {
      const next = this.store.cyclePresetNickname();
      this.effects.pushToast('已切换街机称号', `当前昵称：${next}`, '#FF2A85');
      return;
    }

    if (id === 'edit_nickname') {
      this.adapter.requestNickname(this.store.profile.nickname).then((val) => {
        if (val) {
          const updated = this.store.setNickname(val);
          this.effects.pushToast('昵称已更新', `选手：${updated}`, '#00F5D4');
        }
      });
      return;
    }

    if (id.startsWith('skin_action_')) {
      const skinId = id.replace('skin_action_', '');
      const res = this.store.buyOrEquipSkin(skinId);
      if (res.ok) {
        this.effects.pushToast(
          res.action === 'equipped' ? `已装备「${res.skin.name}」` : `🎉 解锁并装备「${res.skin.name}」!`,
          res.skin.desc,
          res.skin.outerColor
        );
      } else {
        this.effects.pushToast('无法解锁该皮肤', res.reason, '#FF5C77');
      }
      return;
    }

    if (id.startsWith('buy_item_')) {
      const itemId = id.replace('buy_item_', '');
      const res = this.store.buyItem(itemId);
      if (res.ok) {
        this.effects.pushToast('道具补给成功!', `当前持有 ×${res.count}`, '#00F5D4');
      } else {
        this.effects.pushToast('霓虹币不足', '去闯关或挑战无尽模式赢取更多霓虹币吧!', '#FF5C77');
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
          this.effects.pushToast('已即时购入并激活道具!', '', '#FFD166');
        } else {
          this.effects.pushToast('道具库存为 0 且霓虹币不足', '', '#FF5C77');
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

  launchRingWithParams(aimParams, forcePerfect = null) {
    const rq = computeReleaseQuality(this.state.chargeTimer);
    const isPerfect = forcePerfect !== null ? Boolean(forcePerfect) : rq.isPerfect;
    const feverActive = this.state.feverTimer > 0;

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
      wind: this.state.env.wind,
      isPerfect,
      giantRing: flags.giant_ring,
      magnetRing: flags.magnet_ring,
      laserSight: flags.laser_sight,
      feverActive,
      skinId: this.store.profile.equippedSkin
    });

    this.state.ringsLeft = Math.max(0, this.state.ringsLeft - 1);
    this.state.throwsCount += 1;
    this.state.activeRings.push(ring);
    this.audio.playToss(isPerfect);

    if (isPerfect) {
      const pad = projectWorldToScreen(0, 26, 0);
      this.effects.spawnSparks(pad.x, pad.y, '#FFD166', 14);
      this.effects.spawnFloatingText(pad.x, pad.y - 72, 'PERFECT! ×1.25', {
        color: '#FFD166',
        size: 15
      });
    }
    return ring;
  }

  /**
   * 便捷精确投掷接口（同时方便自动化实机测试直接验证空心命中/道具效果）
   */
  tossAtWorld(aimX, aimZ, { perfect = true } = {}) {
    if (this.scene !== 'playing' || this.state.ringsLeft <= 0 || this.state.settlement) return null;
    return this.launchRingWithParams({ valid: true, aimX, aimZ, power: 0.6 }, perfect);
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
      this.effects.spawnConfetti(225, 340, 38);
      this.effects.spawnFloatingText(225, 290, '⚡ FEVER 狂热时刻! ⚡', {
        color: '#FF2A85',
        size: 26,
        subtext: '10秒全场得分 2.0X + 激光精准锁点!'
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

  resolveRingLanding(ring) {
    const res = evaluateRingLanding(ring, this.state.env.targets);

    if (res.outcome === 'swish' || res.outcome === 'edge_catch') {
      const primary = res.hits[0].target;
      ring.x = primary.x;
      ring.z = primary.z;
      ring.y = primary.pedestalHeight || 0;
      ring.state = 'settling';
      ring.wobbleAmp = res.outcome === 'swish' ? 0.14 : 1.0;

      this.state.combo += 1;
      this.state.bestSessionCombo = Math.max(this.state.bestSessionCombo, this.state.combo);

      if (this.state.mode === 'endless' && this.state.combo > 0 && this.state.combo % 3 === 0) {
        this.state.ringsLeft += 1;
        this.effects.pushToast(`🔥 ${this.state.combo} 连击奖励!`, '额外获赠 +1 枚套圈!', '#00F5D4');
      }

      if (res.multiCatch) {
        this.state.score += 150;
        const mp = projectWorldToScreen(primary.x, (primary.pedestalHeight || 0) + 34, primary.z);
        this.effects.spawnConfetti(mp.x, mp.y, 34);
        this.effects.spawnShockwave(mp.x, mp.y, { color: '#FF2A85', maxRadius: 88, lineWidth: 5 });
        this.effects.spawnFloatingText(mp.x, mp.y - 36, '🦅 一箭双雕! +150', {
          color: '#FF2A85',
          size: 22
        });
      }

      for (const hit of res.hits) {
        const tgt = hit.target;
        const proj = projectWorldToScreen(tgt.x, (tgt.pedestalHeight || 0) + 20, tgt.z);

        // 能量护盾首次破盾判定
        if (tgt.shieldHp > 0) {
          tgt.shieldHp -= 1;
          this.state.score += 80;
          this.addFever(18);
          this.audio.playShieldBreak();
          this.adapter.vibrate('medium');
          this.effects.spawnShockwave(proj.x, proj.y, { color: '#00F5D4', maxRadius: 68 });
          this.effects.spawnSparks(proj.x, proj.y, '#00F5D4', 18);
          this.effects.spawnFloatingText(proj.x, proj.y - 16, '🛡 破盾! +80', {
            color: '#00F5D4',
            size: 19,
            subtext: '护盾已瓦解，再中即获大奖!'
          });
          continue;
        }

        // 捕获目标
        tgt.captured = true;
        const isSwish = hit.quality === 'swish';
        const pts = calculateCatchScore({
          baseScore: tgt.baseScore,
          pedestalMultiplier: tgt.pedestalMultiplier || 1,
          isSwish,
          isPerfect: ring.isPerfect,
          combo: this.state.combo,
          feverActive: this.state.feverTimer > 0,
          multiCatch: res.multiCatch
        });
        this.state.score += pts;

        // 奇遇特殊道具效果
        if (tgt.prizeId === 'mystery_box') {
          this.audio.playMysteryOpen();
          const roll = this.state.throwsCount % 3;
          if (roll === 0) {
            this.state.score += 380;
            this.effects.pushToast('🎁 盲盒暴击大奖!', '惊喜额外爆分 +380 分!', '#FFD166');
          } else if (roll === 1) {
            this.state.ringsLeft += 2;
            this.effects.pushToast('🎁 盲盒幸运补给!', '额外获赠 +2 枚套圈!', '#00F5D4');
          } else {
            const pick = ITEM_LIST[Math.floor(Math.random() * ITEM_LIST.length)];
            this.store.grantItem(pick.id, 1);
            this.effects.pushToast('🎁 盲盒开出神器!', `获得道具「${pick.name}」×1`, '#FF2A85');
          }
        } else if (tgt.prizeId === 'hourglass') {
          if (this.state.timeLeft !== null) {
            this.state.timeLeft += 8;
            this.effects.spawnFloatingText(proj.x, proj.y - 34, '⏱ 延时 +8s!', { color: '#00F5D4', size: 18 });
          } else {
            this.state.score += 120;
          }
        } else if (tgt.prizeId === 'cyber_dragon') {
          this.store.profile.coins += 120;
          this.effects.spawnConfetti(proj.x, proj.y, 55);
          this.effects.triggerShake(10, 0.36);
          this.effects.pushToast('🐉 终极神龙已收服!', '额外赏金 +🪙120 霓虹币!', '#FFD166');
        }

        const feverGain = (isSwish ? 35 : 22) + (ring.isPerfect ? 14 : 0) + (tgt.prizeId === 'energy_star' ? 48 : 0);
        this.addFever(feverGain);

        const tags = [];
        if (isSwish) tags.push('空心绝杀×1.5');
        if (ring.isPerfect) tags.push('完美出手');
        if (this.state.combo >= 2) tags.push(`${this.state.combo}连击`);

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
          combo: this.state.combo,
          multiCatch: res.multiCatch
        });
        this.announceAchievements(newlyUnlocked);
      }
      return;
    }

    if (res.outcome === 'hazard') {
      const bomb = res.hits[0].target;
      const proj = projectWorldToScreen(bomb.x, 18, bomb.z);
      ring.state = 'bouncing';
      ring.vx = -65;
      ring.vy = 165;
      ring.vz = -0.2;

      this.state.combo = 0;
      this.state.score = Math.max(0, this.state.score - 120);
      this.audio.playBombShock();
      this.adapter.vibrate('heavy');
      this.effects.triggerShake(11, 0.34);
      this.effects.spawnShockwave(proj.x, proj.y, { color: '#FF3355', maxRadius: 78, lineWidth: 5 });
      this.effects.spawnSparks(proj.x, proj.y, '#FFE600', 22);
      this.effects.spawnFloatingText(proj.x, proj.y - 16, '⚡ 电击炸弹 -120', {
        color: '#FF3355',
        size: 21,
        subtext: '连击已中断!'
      });
      return;
    }

    if (res.outcome === 'rim_bounce') {
      const b = res.bouncedTarget;
      const proj = projectWorldToScreen(b.target.x, (b.target.pedestalHeight || 0) + 22, b.target.z);
      ring.state = 'bouncing';
      ring.vx = (b.dx >= 0 ? 1 : -1) * 95;
      ring.vy = 155;
      ring.vz = b.dzWorld >= 0 ? 0.16 : -0.22;

      this.state.combo = 0;
      this.audio.playRimBounce();
      this.adapter.vibrate('light');
      this.effects.spawnSparks(proj.x, proj.y, '#FFD166', 12);
      this.effects.spawnFloatingText(proj.x, proj.y - 14, '💥 擦筐弹开!', {
        color: '#FF9F1C',
        size: 16
      });
      return;
    }

    // 普通未命中落地
    ring.state = 'settling';
    ring.wobbleAmp = 0.22;
    this.state.combo = 0;
  }

  checkStageEndOrWaveRefresh(dt) {
    if (this.state.settlement) return;

    const nonHazardRemaining = this.state.env.targets.filter((t) => !t.isHazard && !t.captured);
    const anyRingFlying = this.state.activeRings.some((r) => r.state === 'flying');

    if (this.state.mode === 'endless') {
      if (nonHazardRemaining.length === 0 && !anyRingFlying) {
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

      if (this.state.ringsLeft === 0 && !anyRingFlying) {
        this.state.endSettleDelay += dt;
        if (this.state.endSettleDelay >= 0.35) {
          const { coinsEarned, newlyUnlocked } = this.store.recordEndlessRun({
            score: this.state.score,
            wave: this.state.wave
          });
          this.announceAchievements(newlyUnlocked);
          this.audio.playVictory(2);
          this.state.settlement = {
            passed: true,
            stars: 3,
            baseScore: this.state.score,
            ringBonus: 0,
            finalScore: this.state.score,
            coinsEarned
          };
        }
      }
      return;
    }

    // 闯关模式结束条件：全部奖品清空 / 倒计时归零 / 套圈耗尽
    const allCleared = nonHazardRemaining.length === 0;
    const timeExpired = this.state.timeLeft !== null && this.state.timeLeft <= 0;
    const outOfRings = this.state.ringsLeft === 0;

    if ((allCleared || timeExpired || outOfRings) && !anyRingFlying) {
      this.state.endSettleDelay += dt;
      if (this.state.endSettleDelay >= 0.32) {
        const result = evaluateLevelSettlement({
          levelDef: this.state.levelDef,
          score: this.state.score,
          ringsLeft: this.state.ringsLeft,
          allCleared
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
      if (!this.state.settlement) {
        updateStageEnvironment(this.state.env, dt);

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
            this.resolveRingLanding(ring);
          }
        }
        this.state.activeRings = this.state.activeRings.filter((r) => r.state !== 'done');

        this.checkStageEndOrWaveRefresh(dt);
      }

      this.effects.update(dt, this.state.env.wind);
    } else {
      this.effects.update(dt, 0);
    }
  }

  render() {
    const ctx = this.adapter.getContext();
    if (!ctx) return;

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
      combo: this.scene === 'playing' ? this.state.combo : 0
    });

    ctx.restore();
  }

  getInteractiveRegions() {
    return [...this.ui.hitRegions];
  }
}


  // 启动微信小游戏主循环
  if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') {
    const adapter = createWxAdapter(wx);
    const game = new NeonRingTossGame(adapter);
    game.start();
    globalThis.__NEON_RING_TOSS_WX__ = game;
  }
})();
