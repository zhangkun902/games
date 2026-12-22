import { createPlatformAdapter } from './platform/index.js';
import { NeonRingTossGame } from './game.js';

export function bootstrapNeonRingToss(options = {}) {
  const adapter = options.adapter || createPlatformAdapter(options);
  const game = new NeonRingTossGame(adapter);
  // 打开页面直接进入当前已解锁摊位握圈开玩，无需额外点击中间启动按钮
  if (options.autoStartStage !== false) {
    game.startCampaignLevel(game.store.profile.unlockedLevel || 1);
  }
  game.start();

  if (typeof globalThis !== 'undefined') {
    globalThis.__NEON_RING_TOSS__ = game;
  }
  return game;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  bootstrapNeonRingToss();
}
