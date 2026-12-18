import { createWebAdapter, LOGICAL_WIDTH, LOGICAL_HEIGHT } from './webAdapter.js';
import { createWxAdapter } from './wxAdapter.js';

export { LOGICAL_WIDTH, LOGICAL_HEIGHT, createWebAdapter, createWxAdapter };

export function createPlatformAdapter(options = {}) {
  if (typeof globalThis.wx !== 'undefined' && typeof globalThis.wx.createCanvas === 'function') {
    return createWxAdapter(globalThis.wx);
  }
  return createWebAdapter(options);
}

export function createMemoryAdapter() {
  const store = new Map();
  const listeners = { down: [], move: [], up: [], resize: [] };
  let clock = 0;

  return {
    platform: 'memory',
    getCanvas() { return null; },
    getContext() { return null; },
    getViewport() {
      return {
        width: LOGICAL_WIDTH,
        height: LOGICAL_HEIGHT,
        dpr: 1,
        safeArea: { top: 12, bottom: 10, left: 0, right: 0 }
      };
    },
    onPointerDown(fn) { listeners.down.push(fn); },
    onPointerMove(fn) { listeners.move.push(fn); },
    onPointerUp(fn) { listeners.up.push(fn); },
    onResize(fn) { listeners.resize.push(fn); },
    emitPointer(type, pt) {
      for (const fn of listeners[type] || []) fn(pt);
    },
    getStorage(key, fallback = null) {
      return store.has(key) ? JSON.parse(JSON.stringify(store.get(key))) : fallback;
    },
    setStorage(key, val) {
      store.set(key, JSON.parse(JSON.stringify(val)));
    },
    vibrate() {},
    requestNickname(name) { return Promise.resolve(name); },
    submitCloudScore(payload) { store.set('__cloud__', payload); },
    getOpenDataCanvas() { return null; },
    postOpenDataMessage() {},
    requestFrame() { return 1; },
    cancelFrame() {},
    advanceClock(ms) { clock += ms; },
    now() { return clock; }
  };
}
