import { createPlatformAdapter } from './platform/index.js';
import { NeonRingTossGame } from './game.js';

export function bootstrapNeonRingToss(options = {}) {
  const adapter = options.adapter || createPlatformAdapter(options);
  const game = new NeonRingTossGame(adapter);
  game.start();

  if (typeof globalThis !== 'undefined') {
    globalThis.__NEON_RING_TOSS__ = game;
  }
  return game;
}

bootstrapNeonRingToss();
