import { getDifficultyConfig } from '../data/difficulties.js';

export const STAGE_BOUNDS = {
  minX: -176,
  maxX: 176,
  minZ: 0.14,
  maxZ: 0.96,
  zWorldSpan: 340
};

// 三层实体阶梯式红毯摊位定义（由近及远逐级抬升）
export const BOOTH_STEPS = [
  { tier: 1, zStart: 0.14, zEnd: 0.41, height: 0 },
  { tier: 2, zStart: 0.41, zEnd: 0.67, height: 18 },
  { tier: 3, zStart: 0.67, zEnd: 0.98, height: 36 }
];

export const BASE_RING_INNER_RADIUS = 28;
export const GIANT_RING_SCALE = 1.45;
export const GRAVITY = 940;
export const WIND_ACCEL_FACTOR = 56;

/**
 * 获取给定纵深 z 处的阶梯摊位台面高度
 */
export function getBoothSurfaceHeight(z) {
  if (z >= 0.67) return 36;
  if (z >= 0.41) return 18;
  if (z >= 0.14) return 0;
  return -14;
}

/**
 * 获取奖品立于阶梯台面及专属底座之上的底部基准高度
 */
export function getTargetBaseY(target) {
  return getBoothSurfaceHeight(target.z) + (target.pedestalHeight || 0);
}

/**
 * 计算瞄准落点处的局部高度：
 * - groundY：准星光环贴合的台面/底座高度
 * - passY：抛物线在 u=1 时穿过的三维高度（若对准奖品则瞄准其颈冠入口高度，确保高台高奖品也能顺畅空心穿顶）
 */
export function getAimHeights(aimX, aimZ, targets = []) {
  let groundY = getBoothSurfaceHeight(aimZ);
  let passY = groundY;
  if (!targets || targets.length === 0) return { groundY, passY };

  for (const t of targets) {
    if (t.captured || t.pendingCatch) continue;
    const dx = aimX - t.x;
    const dzWorld = (aimZ - t.z) * STAGE_BOUNDS.zWorldSpan;
    const dist = Math.hypot(dx, dzWorld);
    const bodyR = t.bodyRadius || 18;
    if (dist <= bodyR + 22) {
      const baseY = getTargetBaseY(t);
      groundY = Math.max(groundY, baseY);
      const neckPass = baseY + Math.min(20, (t.height || 36) * 0.42);
      passY = Math.max(passY, neckPass);
    }
  }
  return { groundY, passY };
}

export function getElevationAtAim(aimX, aimZ, targets = []) {
  return getAimHeights(aimX, aimZ, targets).groundY;
}

/**
 * 判定套圈是否仍处于飞行或挂脖/滑落/待入袋结算过程中（防止最后一圈提前弹结算窗）
 */
export function isRingPendingCatch(ring) {
  return (
    ring.state === 'flying' ||
    ring.state === 'neck_hang' ||
    ring.state === 'sliding_down' ||
    ring.state === 'resting_caught'
  );
}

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
    return { valid: false, power: 0, aimX: 0, aimZ: 0.25, mode: 'drag' };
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
    aimZ,
    mode: dy <= 0 ? 'push' : 'slingshot'
  };
}

/**
 * 识别真实套圈「向前快速甩腕 (Flick / Swipe Toss)」手势：
 * 采样最近 ~80ms 内的指针移动速度向量，若存在显著向上甩动速度，则按真实甩腕力度与偏角发射
 */
export function computeFlickLaunchParams(pointerHistory = [], startPt = null, endPt = null) {
  if (!Array.isArray(pointerHistory) || pointerHistory.length < 2) {
    return null;
  }
  const latest = pointerHistory[pointerHistory.length - 1];
  // 选取 25ms~95ms 前的采样点计算瞬时甩腕速度
  let anchor = pointerHistory[0];
  for (let i = pointerHistory.length - 2; i >= 0; i--) {
    const dtMs = latest.t - pointerHistory[i].t;
    anchor = pointerHistory[i];
    if (dtMs >= 35 && dtMs <= 105) break;
  }

  const dtSec = Math.max(0.012, (latest.t - anchor.t) / 1000);
  if (dtSec > 0.22) return null;

  const vxPx = (latest.x - anchor.x) / dtSec;
  const vyPx = (latest.y - anchor.y) / dtSec;
  const totalDy = startPt && endPt ? endPt.y - startPt.y : latest.y - anchor.y;

  // 必须为明显向上快速滑动甩出（向上速度 > 360px/s 且整体位移向上）
  if (vyPx > -360 || totalDy > -16) {
    return null;
  }

  const upSpeed = -vyPx;
  const speedNorm = Math.max(0, Math.min(1, (upSpeed - 360) / 1280));
  const dragPower = startPt && endPt ? Math.min(1, Math.max(0, -totalDy / 245)) : speedNorm;
  // 综合瞬时甩速与滑动行程，使轻抖近排、猛甩后排都跟手顺滑
  const power = Math.max(0.14, Math.min(1.0, speedNorm * 0.68 + dragPower * 0.42));
  const aimZ = STAGE_BOUNDS.minZ + power * (STAGE_BOUNDS.maxZ - STAGE_BOUNDS.minZ);

  const lateralFromVel = (vxPx / Math.max(380, upSpeed)) * (145 + power * 75);
  const lateralFromPos = startPt && endPt ? (endPt.x - startPt.x) * 0.65 : 0;
  const aimX = Math.max(
    STAGE_BOUNDS.minX,
    Math.min(STAGE_BOUNDS.maxX, lateralFromVel * 0.65 + lateralFromPos * 0.55)
  );

  return {
    valid: true,
    power,
    aimX,
    aimZ,
    flickSpeed: upSpeed,
    mode: 'flick'
  };
}

/**
 * 空气阻力水平推进曲线：出手瞬间迅猛（斜率 1.36），接近落点时受风阻减速（斜率 0.64）自然垂落套入
 */
function easeAirDragProgress(u) {
  const clamped = Math.max(0, Math.min(1, u));
  return clamped * (1.36 - 0.36 * clamped);
}

/**
 * 根据目标世界坐标 (aimX, aimZ) 构造 3D 套圈飞行动力学与姿态状态
 */
export function createRingFlight({
  aimX,
  aimZ,
  aimY = null,
  startX = 0,
  startY = 26,
  startZ = 0,
  wind = 0,
  difficulty = 'normal',
  isPerfect = false,
  giantRing = false,
  magnetRing = false,
  laserSight = false,
  feverActive = false,
  skinId = 'classic_gold',
  targets = []
}) {
  const diffCfg = getDifficultyConfig(difficulty);
  const clampedZ = Math.max(STAGE_BOUNDS.minZ, Math.min(STAGE_BOUNDS.maxZ, aimZ));
  const clampedX = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, aimX));
  const aimHeights = getAimHeights(clampedX, clampedZ, targets);
  const landingY = aimY !== null ? aimY : aimHeights.groundY;
  const passY = aimY !== null ? aimY : aimHeights.passY;
  const duration = 0.58 + clampedZ * 0.34;

  // 垂直高抛初速度：确保飞越三层阶梯及高台奖品顶部后精准穿过颈冠入口
  const vy = (passY - startY + 0.5 * GRAVITY * duration * duration) / duration;
  const vz = (clampedZ - startZ) / duration;
  const vx = (clampedX - startX) / duration;

  const ignoreWind = Boolean(laserSight || feverActive);
  const windScale = ignoreWind ? 0 : (isPerfect ? 0.65 : 1.0) * diffCfg.windMultiplier;
  const ax = wind * WIND_ACCEL_FACTOR * windScale;

  const initialRoll = Math.max(-0.28, Math.min(0.28, (clampedX - startX) * 0.0014));

  return {
    startX,
    startY,
    startZ,
    targetAimX: clampedX,
    targetAimZ: clampedZ,
    landingY,
    magnetOffsetX: 0,
    magnetOffsetZ: 0,
    x: startX,
    y: startY,
    z: startZ,
    vx,
    vy,
    vyCurrent: vy,
    vz,
    ax,
    elapsed: 0,
    duration,
    difficulty: diffCfg.id,
    innerRadius: BASE_RING_INNER_RADIUS * (giantRing ? GIANT_RING_SCALE : 1) * diffCfg.ringRadiusMultiplier,
    catchMarginBonus: diffCfg.catchMarginBonus,
    rimBounceRestitution: diffCfg.rimBounceRestitution,
    isPerfect: Boolean(isPerfect),
    giantRing: Boolean(giantRing),
    magnetRing: Boolean(magnetRing),
    laserSight: Boolean(laserSight),
    feverActive: Boolean(feverActive),
    skinId,
    // 3D 空气动力学姿态：仰俯角 pitch、侧倾角 roll、水平飞盘自转相位 spinPhase
    pitch: -0.32,
    roll: initialRoll,
    pitchVel: 0,
    rollVel: 0,
    spinPhase: 0,
    spinSpeed: isPerfect ? 15.5 : 11.5,
    bounceCount: 0,
    restTimer: 0,
    alpha: 1,
    caughtTarget: null,
    pendingOutcome: null,
    slideStartY: 0,
    slideTargetY: 0,
    hangDir: 1,
    state: 'flying', // 'flying' | 'neck_hang' | 'sliding_down' | 'resting_caught' | 'bouncing' | 'resting_miss' | 'done'
    wobbleTime: 0,
    wobbleAmp: 0,
    trail: []
  };
}

/**
 * 预测抛物线轨迹点，用于渲染动态瞄准光点与阶梯台面落点光环
 */
export function simulateTrajectory(flightParams, steps = 18) {
  const ring = createRingFlight(flightParams);
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = ring.duration * u;
    const prog = easeAirDragProgress(u);
    const x = ring.startX + (ring.targetAimX - ring.startX) * prog + 0.5 * ring.ax * t * t;
    const z = ring.startZ + (ring.targetAimZ - ring.startZ) * prog;
    const surfaceFloor = getBoothSurfaceHeight(z);
    const y = Math.max(surfaceFloor, ring.startY + ring.vy * t - 0.5 * GRAVITY * t * t);
    points.push({ x, y, z, ratio: u, screen: projectWorldToScreen(x, y, z) });
  }
  const last = points[points.length - 1];
  return {
    points,
    landingWorld: { x: last.x, y: ring.landingY, z: last.z },
    landingScreen: projectWorldToScreen(last.x, ring.landingY, last.z)
  };
}

/**
 * 磁力引力圈在飞行后半段自动向附近高价值非炸弹奖品牵引
 */
export function applyMagnetPull(ring, targets, dt) {
  if (!ring.magnetRing || ring.state !== 'flying') return;
  const progress = ring.elapsed / ring.duration;
  if (progress < 0.42) return;

  const predX = ring.targetAimX + ring.magnetOffsetX + 0.5 * ring.ax * ring.duration * ring.duration;
  const predZ = ring.targetAimZ + ring.magnetOffsetZ;

  let bestTarget = null;
  let bestWeight = -Infinity;

  for (const t of targets) {
    if (t.captured || t.pendingCatch || t.isHazard) continue;
    if (t.isGhost && !t.ghostSolid) continue;
    const dist = Math.hypot(predX - t.x, (predZ - t.z) * STAGE_BOUNDS.zWorldSpan);
    if (dist <= 95) {
      const weight = (t.baseScore * (t.pedestalMultiplier || 1)) - dist * 1.4;
      if (weight > bestWeight) {
        bestWeight = weight;
        bestTarget = t;
      }
    }
  }

  if (bestTarget) {
    const pullStrength = 4.8 * dt;
    ring.magnetOffsetX += (bestTarget.x - predX) * pullStrength;
    ring.magnetOffsetZ += (bestTarget.z - predZ) * pullStrength;
    ring.landingY = getTargetBaseY(bestTarget);
  }
}

/**
 * 单步推进套圈 3D 飞行、高度碰撞、挂脖摇晃、顺滑落底及台面多次弹跳物理状态
 */
export function stepRingFlight(ring, dt, targets = []) {
  if (ring.state === 'flying') {
    const prevX = ring.x;
    const prevY = ring.y;
    const prevZ = ring.z;

    applyMagnetPull(ring, targets, dt);
    ring.elapsed += dt;
    const t = ring.elapsed;
    const u = Math.min(1.25, t / ring.duration);
    const prog = u <= 1
      ? easeAirDragProgress(u)
      : 1 + (u - 1) * 0.64;

    ring.x = ring.startX + (ring.targetAimX - ring.startX) * prog + ring.magnetOffsetX * Math.min(1, u) + 0.5 * ring.ax * t * t;
    ring.z = ring.startZ + (ring.targetAimZ - ring.startZ) * prog + ring.magnetOffsetZ * Math.min(1, u);
    ring.y = ring.startY + ring.vy * t - 0.5 * GRAVITY * t * t;

    ring.vx = (ring.x - prevX) / Math.max(0.001, dt);
    ring.vz = (ring.z - prevZ) / Math.max(0.001, dt);
    ring.vyCurrent = ring.vy - GRAVITY * t;

    // 空气动力学姿态：出手微仰 -> 最高点平飞 -> 下落微前倾，并保持飞盘陀螺自转
    ring.spinPhase += ring.spinSpeed * dt;
    ring.pitch = Math.max(-0.36, Math.min(0.24, -ring.vyCurrent * 0.00055));
    ring.roll = Math.max(-0.30, Math.min(0.30, ring.vx * 0.00075));

    const proj = projectWorldToScreen(ring.x, Math.max(getBoothSurfaceHeight(ring.z), ring.y), ring.z);
    ring.trail.push({ x: proj.x, y: proj.y, scale: proj.scale, life: 1.0 });
    if (ring.trail.length > 14) ring.trail.shift();

    // 下落段进行三维高度碰撞检测（顶冠磕碰 / 侧壁撞击 / 穿颈入套）
    if (ring.vyCurrent < 0 && targets.length > 0) {
      for (const tgt of targets) {
        if (tgt.captured || tgt.pendingCatch) continue;
        if (tgt.isGhost && !tgt.ghostSolid) continue;

        const baseY = getTargetBaseY(tgt);
        const prizeH = tgt.height || 38;
        const crownY = baseY + prizeH * 0.72;
        const neckY = baseY + Math.min(15, prizeH * 0.34);
        const neckR = tgt.neckRadius || 12;
        const bodyR = tgt.bodyRadius || 19;
        const marginBonus = ring.catchMarginBonus || 0;
        const catchMargin = Math.max(9.5, ring.innerRadius - neckR * 0.32 + marginBonus);
        const bounceMargin = ring.innerRadius + bodyR * 0.48;

        // A. 飞得过低直接撞击奖品侧壁或高台立柱
        if (prevY < crownY - 10 && ring.y < crownY - 10 && ring.y >= baseY - 14) {
          const prevDist = Math.hypot(prevX - tgt.x, (prevZ - tgt.z) * STAGE_BOUNDS.zWorldSpan);
          const currDist = Math.hypot(ring.x - tgt.x, (ring.z - tgt.z) * STAGE_BOUNDS.zWorldSpan);
          const sideWallR = ring.innerRadius * 0.78 + bodyR * 0.72;
          if (prevDist > sideWallR && currDist <= sideWallR) {
            return {
              landed: true,
              collision3D: {
                outcome: 'rim_bounce',
                hits: [],
                multiCatch: false,
                bouncedTarget: {
                  target: tgt,
                  dx: ring.x - tgt.x,
                  dzWorld: (ring.z - tgt.z) * STAGE_BOUNDS.zWorldSpan,
                  dist: currDist,
                  hitSide: true
                }
              }
            };
          }
        }

        // B. 从上方穿越奖品顶冠平面：检查护盾弹开或磕顶弹飞
        if (prevY >= crownY && ring.y < crownY) {
          const frac = (prevY - crownY) / Math.max(0.001, prevY - ring.y);
          const ix = prevX + (ring.x - prevX) * frac;
          const iz = prevZ + (ring.z - prevZ) * frac;
          const crownDist = Math.hypot(ix - tgt.x, (iz - tgt.z) * STAGE_BOUNDS.zWorldSpan);

          if (tgt.shieldHp > 0 && crownDist <= catchMargin + 5) {
            ring.x = ix;
            ring.y = crownY;
            ring.z = iz;
            return {
              landed: true,
              collision3D: {
                outcome: 'swish',
                hits: [{ target: tgt, quality: 'swish', dist: crownDist }],
                multiCatch: false,
                bouncedTarget: null,
                shieldImpact: true
              }
            };
          }

          if (crownDist > catchMargin + 2.5 && crownDist <= bounceMargin) {
            ring.x = ix;
            ring.y = crownY;
            ring.z = iz;
            return {
              landed: true,
              collision3D: {
                outcome: 'rim_bounce',
                hits: [],
                multiCatch: false,
                bouncedTarget: {
                  target: tgt,
                  dx: ix - tgt.x,
                  dzWorld: (iz - tgt.z) * STAGE_BOUNDS.zWorldSpan,
                  dist: crownDist,
                  hitCrown: true
                }
              }
            };
          }
        }

        // C. 顺畅穿过顶冠到达奖品脖颈平面：判定空心套入 / 挂脖晃动 / 炸弹触发
        if (prevY >= neckY && ring.y < neckY) {
          const frac = (prevY - neckY) / Math.max(0.001, prevY - ring.y);
          const ix = prevX + (ring.x - prevX) * frac;
          const iz = prevZ + (ring.z - prevZ) * frac;
          const neckDist = Math.hypot(ix - tgt.x, (iz - tgt.z) * STAGE_BOUNDS.zWorldSpan);

          if (neckDist <= bounceMargin) {
            ring.x = ix;
            ring.y = neckY;
            ring.z = iz;
            return { landed: true };
          }
        }
      }
    }

    // 接触阶梯台面（未命中任何奖品或自由落地）
    const floorY = getBoothSurfaceHeight(ring.z);
    if (ring.y <= floorY && ring.vyCurrent <= 0) {
      ring.y = floorY;
      return { landed: true };
    }
    return { landed: false };
  }

  // 挂脖悬念摇晃阶段 -> 随后重力滑落套底
  if (ring.state === 'neck_hang') {
    ring.wobbleTime += dt;
    ring.spinPhase += 3.2 * dt;
    if (ring.caughtTarget) {
      ring.x = ring.caughtTarget.x + ring.hangDir * 4.5 * Math.cos(ring.wobbleTime * 22) * Math.max(0.3, 1 - ring.wobbleTime);
      ring.z = ring.caughtTarget.z;
      const baseY = getTargetBaseY(ring.caughtTarget);
      const neckH = Math.min(22, (ring.caughtTarget.height || 38) * 0.56);
      ring.y = baseY + neckH - ring.wobbleTime * 8;
      ring.roll = ring.hangDir * (0.38 * Math.cos(ring.wobbleTime * 24) * (1 - ring.wobbleTime * 1.4) + 0.16);
      ring.pitch = 0.14 * Math.sin(ring.wobbleTime * 20);
    }
    if (ring.wobbleTime >= 0.34) {
      ring.state = 'sliding_down';
      ring.wobbleTime = 0;
      ring.slideStartY = ring.y;
      ring.slideTargetY = ring.caughtTarget ? getTargetBaseY(ring.caughtTarget) + 1.5 : getBoothSurfaceHeight(ring.z);
    }
    return { landed: false };
  }

  // 沿奖品机身顺滑套落到底座
  if (ring.state === 'sliding_down') {
    ring.wobbleTime += dt;
    ring.spinPhase += 5.5 * dt;
    const slideDuration = 0.20;
    const p = Math.min(1, ring.wobbleTime / slideDuration);
    const eased = p * p; // 重力加速落底
    if (ring.caughtTarget) {
      ring.x += (ring.caughtTarget.x - ring.x) * Math.min(1, dt * 18);
      ring.z += (ring.caughtTarget.z - ring.z) * Math.min(1, dt * 18);
      ring.slideTargetY = getTargetBaseY(ring.caughtTarget) + 1.5;
    }
    ring.y = ring.slideStartY + (ring.slideTargetY - ring.slideStartY) * eased;
    ring.roll *= (1 - Math.min(1, dt * 10));
    ring.pitch *= (1 - Math.min(1, dt * 10));

    if (p >= 1) {
      ring.y = ring.slideTargetY;
      ring.state = 'resting_caught';
      ring.wobbleTime = 0;
      ring.wobbleAmp = 0.32;
      return { landed: false, settledOnBase: true };
    }
    return { landed: false };
  }

  // 套稳在奖品底座微颤展示后，触发入袋得分结算
  if (ring.state === 'resting_caught') {
    ring.wobbleTime += dt;
    ring.wobbleAmp = Math.max(0, ring.wobbleAmp - dt * 1.4);
    if (ring.caughtTarget) {
      ring.x = ring.caughtTarget.x;
      ring.z = ring.caughtTarget.z;
      ring.y = getTargetBaseY(ring.caughtTarget) + 1.2 + Math.abs(Math.sin(ring.wobbleTime * 34)) * 2.4 * ring.wobbleAmp;
    }
    ring.roll = Math.sin(ring.wobbleTime * 30) * 0.12 * ring.wobbleAmp;
    ring.pitch = Math.cos(ring.wobbleTime * 26) * 0.08 * ring.wobbleAmp;

    if (ring.wobbleTime >= 0.28) {
      ring.state = 'done';
      return { landed: false, readyToFinalizeCatch: true };
    }
    return { landed: false };
  }

  // 台面/侧护栏三维多次衰减弹跳 + 红绒摊布摩擦减速
  if (ring.state === 'bouncing') {
    const prevZ = ring.z;
    ring.wobbleTime += dt;
    ring.vyCurrent -= GRAVITY * dt;
    ring.x += ring.vx * dt;
    ring.z += ring.vz * dt;
    ring.y += ring.vyCurrent * dt;

    ring.pitch += ring.pitchVel * dt;
    ring.roll += ring.rollVel * dt;
    ring.spinPhase += ring.spinSpeed * 0.5 * dt;

    // 左右木质侧帮护栏反弹
    if (ring.x < -178) {
      ring.x = -178;
      ring.vx = Math.abs(ring.vx) * 0.48;
      ring.rollVel = -ring.rollVel * 0.6;
    } else if (ring.x > 178) {
      ring.x = 178;
      ring.vx = -Math.abs(ring.vx) * 0.48;
      ring.rollVel = -ring.rollVel * 0.6;
    }

    // 后木挡板与前缘边界反弹
    if (ring.z > 0.95) {
      ring.z = 0.95;
      ring.vz = -Math.abs(ring.vz) * 0.45;
    } else if (ring.z < 0.06) {
      ring.z = 0.06;
      ring.vz = Math.abs(ring.vz) * 0.3;
    }

    // 阶梯立面台阶阻挡反弹
    if (prevZ < 0.41 && ring.z >= 0.41 && ring.y < 16) {
      ring.z = 0.405;
      ring.vz = -Math.abs(ring.vz) * 0.42;
    } else if (prevZ < 0.67 && ring.z >= 0.67 && ring.y < 34) {
      ring.z = 0.665;
      ring.vz = -Math.abs(ring.vz) * 0.42;
    }

    const floorY = getBoothSurfaceHeight(ring.z);
    if (ring.y <= floorY) {
      ring.y = floorY;
      const impactSpeed = Math.abs(ring.vyCurrent);
      const restitution = ring.rimBounceRestitution || 0.42;
      const maxBounces = restitution > 0.5 ? 4 : 3;
      if (impactSpeed > 48 && ring.bounceCount < maxBounces) {
        ring.bounceCount += 1;
        ring.vyCurrent = impactSpeed * restitution;
        // 地摊毛毡摩擦系数衰减水平滑速
        ring.vx *= 0.62;
        ring.vz *= 0.58;
        ring.pitchVel *= 0.52;
        ring.rollVel *= 0.55;
        ring.pitch *= 0.55;
        return {
          landed: false,
          tableBounce: true,
          bounceIntensity: Math.min(1, impactSpeed / 240)
        };
      }

      // 弹跳能量耗尽，进入台面摩擦滑停平躺状态
      ring.vyCurrent = 0;
      ring.state = 'resting_miss';
      ring.restTimer = 0;
      ring.wobbleAmp = 0.24;
      return { landed: false, tableSettle: true };
    }

    return { landed: false };
  }

  // 落空套圈平躺于红毯台面，微颤滑停保留约 0.95s 后渐隐回收
  if (ring.state === 'resting_miss') {
    ring.restTimer += dt;
    ring.x = Math.max(-176, Math.min(176, ring.x + ring.vx * dt));
    ring.z = Math.max(0.08, Math.min(0.95, ring.z + ring.vz * dt));
    const friction = Math.pow(0.04, dt);
    ring.vx *= friction;
    ring.vz *= friction;
    ring.y = getBoothSurfaceHeight(ring.z);

    ring.wobbleAmp = Math.max(0, ring.wobbleAmp - dt * 0.95);
    ring.pitch = Math.sin(ring.restTimer * 32) * 0.14 * ring.wobbleAmp;
    ring.roll = Math.cos(ring.restTimer * 28) * 0.16 * ring.wobbleAmp;

    if (ring.restTimer > 0.70) {
      ring.alpha = Math.max(0, 1 - (ring.restTimer - 0.70) / 0.28);
    }
    if (ring.restTimer >= 0.98) {
      ring.state = 'done';
    }
    return { landed: false };
  }

  // 兼容旧状态保护
  if (ring.state === 'settling') {
    ring.wobbleTime += dt;
    if (ring.wobbleTime >= 0.36) ring.state = 'done';
  }

  return { landed: false };
}

/**
 * 判定套圈与展台目标的平面几何碰撞关系
 * 支持：空心绝杀 (swish)、挂脖晃动捕获 (edge_catch)、磕筐物理弹开 (rim_bounce)、一箭双雕 (multiCatch)
 */
export function evaluateRingLanding(ring, targets) {
  const caught = [];
  let closestRimBounce = null;
  let minBounceDist = Infinity;

  for (const target of targets) {
    if (target.captured || target.pendingCatch) continue;
    if (target.isGhost && !target.ghostSolid) continue;

    const dx = ring.x - target.x;
    const dzWorld = (ring.z - target.z) * STAGE_BOUNDS.zWorldSpan;
    const dist = Math.hypot(dx, dzWorld);

    const neckR = target.neckRadius || 12;
    const bodyR = target.bodyRadius || 19;
    const marginBonus = ring.catchMarginBonus || 0;
    const swishMargin = Math.max(5.5, (ring.innerRadius - neckR) * 0.5 + marginBonus * 0.35);
    const catchMargin = Math.max(swishMargin + 3.5, ring.innerRadius - neckR * 0.32 + marginBonus);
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
 * 计算单件奖品命中得分（支持三档难度积分倍率：简单 1.0x / 一般 1.35x / 困难 1.85x）
 */
export function calculateCatchScore({
  baseScore,
  pedestalMultiplier = 1,
  isSwish = false,
  isPerfect = false,
  combo = 1,
  feverActive = false,
  multiCatch = false,
  difficulty = null,
  difficultyMultiplier = 1.0
}) {
  if (baseScore < 0) return baseScore;
  const swishMult = isSwish ? 1.5 : 1.0;
  const perfectMult = isPerfect ? 1.25 : 1.0;
  const comboMult = getComboMultiplier(combo);
  const feverMult = feverActive ? 2.0 : 1.0;
  const multiMult = multiCatch ? 1.25 : 1.0;
  const diffMult = difficulty ? getDifficultyConfig(difficulty).scoreMultiplier : difficultyMultiplier;

  return Math.round(
    baseScore * pedestalMultiplier * swishMult * perfectMult * comboMult * feverMult * multiMult * diffMult
  );
}
