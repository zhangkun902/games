export const LOGICAL_WIDTH = 450;
export const LOGICAL_HEIGHT = 800;

export function createWebAdapter(options = {}) {
  const memoryStore = new Map();
  const canvas =
    options.canvas ||
    (typeof document !== 'undefined'
      ? document.getElementById('game-canvas') || document.createElement('canvas')
      : null);

  let dpr = 1;
  let logicalWidth = LOGICAL_WIDTH;
  let cssWidth = LOGICAL_WIDTH;
  let cssHeight = LOGICAL_HEIGHT;
  const listeners = {
    down: [],
    move: [],
    up: [],
    resize: []
  };

  function updateCanvasMetrics() {
    if (!canvas || typeof window === 'undefined') return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    const vw = window.innerWidth || LOGICAL_WIDTH;
    const vh = window.innerHeight || LOGICAL_HEIGHT;
    const pad = vw < 760 ? 0 : 6;
    const availW = Math.max(240, vw - pad * 2);
    const availH = Math.max(360, vh - pad * 2);
    const rawRatio = availW / availH;
    const minRatio = LOGICAL_WIDTH / LOGICAL_HEIGHT; // 0.5625
    const maxRatio = vw < 760 ? 0.78 : 0.75;
    const targetRatio = Math.max(minRatio, Math.min(maxRatio, rawRatio));

    if (rawRatio > targetRatio) {
      cssHeight = availH;
      cssWidth = Math.round(cssHeight * targetRatio);
    } else if (rawRatio < minRatio) {
      cssWidth = availW;
      cssHeight = Math.round(cssWidth / minRatio);
    } else {
      // 在 0.5625 ~ 0.78 黄金比例区间内 100% 零黑边铺满整个视口！
      cssWidth = availW;
      cssHeight = availH;
    }

    logicalWidth = Math.max(LOGICAL_WIDTH, Math.round(LOGICAL_HEIGHT * (cssWidth / cssHeight)));
    canvas.width = Math.round(logicalWidth * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    for (const fn of listeners.resize) {
      fn({ width: logicalWidth, height: LOGICAL_HEIGHT, dpr, cssWidth, cssHeight });
    }
  }

  function toLogicalPoint(clientX, clientY) {
    if (!canvas || !canvas.getBoundingClientRect) {
      return { x: clientX, y: clientY };
    }
    const rect = canvas.getBoundingClientRect();
    const rx = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
    const ry = rect.height > 0 ? (clientY - rect.top) / rect.height : 0;
    return {
      x: Math.max(0, Math.min(logicalWidth, rx * logicalWidth)),
      y: Math.max(0, Math.min(LOGICAL_HEIGHT, ry * LOGICAL_HEIGHT))
    };
  }

  if (canvas && typeof window !== 'undefined') {
    updateCanvasMetrics();
    window.addEventListener('resize', updateCanvasMetrics);

    let activePointerId = null;
    if ('PointerEvent' in window) {
      canvas.addEventListener('pointerdown', (e) => {
        if (activePointerId !== null && activePointerId !== e.pointerId) return;
        activePointerId = e.pointerId;
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(e.pointerId); } catch {}
        }
        const pt = toLogicalPoint(e.clientX, e.clientY);
        for (const fn of listeners.down) fn(pt, e);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        const pt = toLogicalPoint(e.clientX, e.clientY);
        for (const fn of listeners.move) fn(pt, e);
      });
      const endPointer = (e) => {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        activePointerId = null;
        const pt = toLogicalPoint(e.clientX, e.clientY);
        for (const fn of listeners.up) fn(pt, e);
      };
      canvas.addEventListener('pointerup', endPointer);
      canvas.addEventListener('pointercancel', endPointer);
    } else {
      canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        if (!t) return;
        const pt = toLogicalPoint(t.clientX, t.clientY);
        for (const fn of listeners.down) fn(pt, e);
      }, { passive: false });
      canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        if (!t) return;
        const pt = toLogicalPoint(t.clientX, t.clientY);
        for (const fn of listeners.move) fn(pt, e);
      }, { passive: false });
      canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        if (!t) return;
        const pt = toLogicalPoint(t.clientX, t.clientY);
        for (const fn of listeners.up) fn(pt, e);
      }, { passive: false });
      canvas.addEventListener('mousedown', (e) => {
        const pt = toLogicalPoint(e.clientX, e.clientY);
        for (const fn of listeners.down) fn(pt, e);
      });
      window.addEventListener('mousemove', (e) => {
        const pt = toLogicalPoint(e.clientX, e.clientY);
        for (const fn of listeners.move) fn(pt, e);
      });
      window.addEventListener('mouseup', (e) => {
        const pt = toLogicalPoint(e.clientX, e.clientY);
        for (const fn of listeners.up) fn(pt, e);
      });
    }
  }

  return {
    platform: 'web',
    getCanvas() {
      return canvas;
    },
    getContext() {
      const ctx = canvas ? canvas.getContext('2d') : null;
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return ctx;
    },
    getViewport() {
      return {
        width: logicalWidth,
        height: LOGICAL_HEIGHT,
        dpr,
        safeArea: { top: 8, bottom: 8, left: 0, right: 0 }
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
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(key);
          return raw !== null ? JSON.parse(raw) : fallback;
        }
      } catch {}
      return memoryStore.has(key) ? memoryStore.get(key) : fallback;
    },
    setStorage(key, value) {
      memoryStore.set(key, value);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(key, JSON.stringify(value));
        }
      } catch {}
    },
    vibrate(type = 'light') {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          const pattern = type === 'heavy' ? [25, 18, 25] : type === 'medium' ? 16 : 8;
          navigator.vibrate(pattern);
        }
      } catch {}
    },
    requestNickname(currentName) {
      if (typeof document === 'undefined') {
        return Promise.resolve(currentName);
      }
      return new Promise((resolve) => {
        const mask = document.createElement('div');
        mask.style.cssText =
          'position:fixed;inset:0;background:rgba(6,5,18,0.76);display:flex;align-items:center;justify-content:center;z-index:9999;backdrop-filter:blur(6px);';
        const box = document.createElement('div');
        box.style.cssText =
          'width:min(320px,88vw);background:#151232;border:1px solid #00f5d4;border-radius:16px;padding:20px;color:#fff;box-shadow:0 16px 48px rgba(0,0,0,0.65);font-family:sans-serif;';
        box.innerHTML = `
          <div style="font-size:16px;font-weight:700;margin-bottom:12px;color:#00f5d4;">修改街机选手昵称</div>
          <input id="neon-nick-input" maxlength="12" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(0,245,212,0.5);background:#090818;color:#fff;font-size:15px;outline:none;margin-bottom:14px;" />
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button id="neon-nick-cancel" style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#ccc;cursor:pointer;">取消</button>
            <button id="neon-nick-ok" style="padding:8px 16px;border-radius:8px;border:none;background:linear-gradient(90deg,#00f5d4,#ffd166);color:#090818;font-weight:700;cursor:pointer;">保存</button>
          </div>
        `;
        mask.appendChild(box);
        document.body.appendChild(mask);
        const input = box.querySelector('#neon-nick-input');
        input.value = currentName || '';
        setTimeout(() => input.focus(), 20);

        const cleanup = (val) => {
          mask.remove();
          resolve(val);
        };
        box.querySelector('#neon-nick-cancel').onclick = () => cleanup(null);
        box.querySelector('#neon-nick-ok').onclick = () => cleanup(input.value.trim() || currentName);
        input.onkeydown = (e) => {
          if (e.key === 'Enter') cleanup(input.value.trim() || currentName);
          if (e.key === 'Escape') cleanup(null);
        };
      });
    },
    submitCloudScore(payload) {
      this.setStorage('neon_ring_toss_cloud_mirror', payload);
    },
    getOpenDataCanvas() {
      return null;
    },
    postOpenDataMessage() {},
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
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
  };
}
