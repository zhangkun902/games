import { PRIZE_CATALOG } from './prizes.js';
import { getDifficultyConfig } from './difficulties.js';

export const REMAINING_RING_BONUS = 60;

export const CAMPAIGN_LEVELS = [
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

export function getLevelById(levelId) {
  return CAMPAIGN_LEVELS.find((l) => l.id === Number(levelId)) || CAMPAIGN_LEVELS[0];
}

let targetUidSeq = 1;

export function instantiateTarget(spec, idx = 0) {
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

export function instantiateLevelTargets(levelDef) {
  return levelDef.targets.map((spec, idx) => instantiateTarget(spec, idx));
}

/**
 * 生成无尽街机模式波次（随波次递增移动速度、护盾、幻影与神龙 Boss 波）
 */
export function generateEndlessWave(wave = 1) {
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
export function updateStageEnvironment(env, dt, difficultyId = null) {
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
export function evaluateLevelSettlement({ levelDef, score, ringsLeft, allCleared = false, difficulty = 'easy' }) {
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
