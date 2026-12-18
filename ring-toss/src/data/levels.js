import { PRIZE_CATALOG } from './prizes.js';

export const REMAINING_RING_BONUS = 60;

export const CAMPAIGN_LEVELS = [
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
export function updateStageEnvironment(env, dt) {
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
      const cycle = ((env.elapsed + t.ghostOffset) % t.ghostPeriod) / t.ghostPeriod;
      // 65% 时间处于实体可捕获态，35% 时间处于虚化态
      t.ghostSolid = cycle < 0.65;
    }
  }
}

/**
 * 结算闯关星级、剩余套圈加分与霓虹币收益
 */
export function evaluateLevelSettlement({ levelDef, score, ringsLeft, allCleared = false }) {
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
