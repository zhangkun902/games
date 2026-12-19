import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from './webAdapter.js';

export function createWxAdapter(wxApi = globalThis.wx) {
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
