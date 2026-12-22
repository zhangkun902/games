import { createPlatformAdapter } from './platform/index.js';
import { NeonRingTossGame } from './game.js';

export function bootstrapNeonRingToss(options = {}) {
  const adapter = options.adapter || createPlatformAdapter(options);
  const game = new NeonRingTossGame(adapter);
  // 默认呈现《老街套圈王》Canvas 首页主界面；仅在显式要求 autoStartStage === true 时直进关卡
  if (options.autoStartStage === true) {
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
