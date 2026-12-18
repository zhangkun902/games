export const STAGE_BOUNDS = {
  minX: -176,
  maxX: 176,
  minZ: 0.14,
  maxZ: 0.96,
  zWorldSpan: 340
};

export const BASE_RING_INNER_RADIUS = 28;
export const GIANT_RING_SCALE = 1.45;
export const GRAVITY = 560;
export const WIND_ACCEL_FACTOR = 52;

/**
 * 将 2.5D 世界坐标 (x, y, z) 透视投影至 450x800 逻辑画布坐标
 */
export function projectWorldToScreen(x, y = 0, z = 0) {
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
export function computeReleaseQuality(chargeTimer) {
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
export function screenAimToLaunchParams(startPt, currentPt) {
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
export function createRingFlight({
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
export function simulateTrajectory(flightParams, steps = 18) {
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
export function applyMagnetPull(ring, targets, dt) {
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
export function stepRingFlight(ring, dt, targets = []) {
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
export function evaluateRingLanding(ring, targets) {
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

export function getComboMultiplier(combo) {
  if (combo <= 1) return 1.0;
  return Math.min(2.5, Number((1 + (combo - 1) * 0.25).toFixed(2)));
}

/**
 * 计算单件奖品命中得分
 */
export function calculateCatchScore({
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
