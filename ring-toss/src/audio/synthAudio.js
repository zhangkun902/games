const PENTATONIC_BASS = [110, 130.81, 146.83, 164.81, 196.0, 164.81, 146.83, 130.81];
const PENTATONIC_ARP = [440, 523.25, 587.33, 659.25, 783.99, 880, 659.25, 587.33];

export class SynthAudioEngine {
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
