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

export const BASE_RING_INNER_RADIUS = 34.0;
export const RING_TUBE_WIDTH = 6.5;
export const GIANT_RING_SCALE = 1.45;
export const GRAVITY = 1280;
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
 * 计算奖品在局部高度 localH = y - baseY 处的分段旋转体轮廓半径：
 * - localH < 0（若有垫高木箱/红绸底座）：返回底座外径，防止套圈穿透垫箱侧面
 * - 0 ~ 0.48H：瓶肚/机身最大半径 bodyR
 * - 0.48H ~ 0.72H：瓶肩平滑收窄过渡段（bodyR -> neckR）
 * - 0.72H ~ 1.0H：细瓶颈至瓶盖顶口（顶端微收至 0.88 * neckR）
 */
export function getPrizeProfileRadius(target, localH) {
  const H = target.height || 44;
  const neckR = target.neckRadius || 11.5;
  const bodyR = target.bodyRadius || 17.5;
  const pedH = target.pedestalHeight || 0;

  if (localH < 0) {
    if (pedH > 1 && localH >= -(pedH + 2)) {
      return bodyR + 8;
    }
    return 0;
  }
  if (localH > H) {
    return 0;
  }
  if (localH < 0.48 * H) {
    return bodyR;
  }
  if (localH < 0.72 * H) {
    const u = (localH - 0.48 * H) / (0.24 * H);
    const smooth = u * u * (3 - 2 * u);
    return bodyR + (neckR - bodyR) * smooth;
  }
  if (localH <= 0.90 * H) {
    return neckR;
  }
  const topU = (localH - 0.90 * H) / (0.10 * H);
  return neckR * (1 - 0.12 * topU);
}

/**
 * 计算瞄准落点处的阶梯台面/高台木箱顶面高度（移除会导致瓶前/瓶心突变的高度特判，保持抛物线自然连续）
 */
export function getAimHeights(aimX, aimZ, targets = []) {
  let groundY = getBoothSurfaceHeight(aimZ);
  if (!targets || targets.length === 0) return { groundY, passY: groundY };

  for (const t of targets) {
    if (t.captured || t.pendingCatch) continue;
    if ((t.pedestalHeight || 0) <= 1) continue;
    const dx = aimX - t.x;
    const dzWorld = (aimZ - t.z) * STAGE_BOUNDS.zWorldSpan;
    const dist = Math.hypot(dx, dzWorld);
    const bodyR = t.bodyRadius || 18;
    if (dist <= bodyR + 12) {
      groundY = Math.max(groundY, getTargetBaseY(t));
    }
  }
  return { groundY, passY: groundY };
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

let currentStageViewWidth = 450;

export function setStageViewWidth(width) {
  currentStageViewWidth = Math.max(450, Math.min(640, Number(width) || 450));
  return currentStageViewWidth;
}

export function getStageProjectionMetrics(customViewWidth = null) {
  const viewWidth = customViewWidth !== null ? customViewWidth : currentStageViewWidth;
  const widthFactor = viewWidth / 450;
  // 保持 X/Y 各向同性放大倍率，使宽屏下奖品与套圈不拉伸变形且防穿模几何 100% 像素级重合
  const camZoom = 1 + Math.max(0, widthFactor - 1) * 0.24;
  const projFactor = 1.30 * camZoom;
  return {
    viewWidth,
    widthFactor,
    camZoom,
    projFactor
  };
}

/**
 * 将 2.5D/3D 世界坐标 (x, y, z) 近景广角透视投影至逻辑画布坐标
 */
export function projectWorldToScreen(x, y = 0, z = 0, customViewWidth = null) {
  const { viewWidth, projFactor } = getStageProjectionMetrics(customViewWidth);
  const clampedZ = Math.max(-0.08, Math.min(1.18, z));
  const scale = 1 / (1 + Math.max(0, clampedZ) * 0.74);
  const floorY = -474 + 1227 * scale;
  const screenX = viewWidth * 0.5 + x * scale * projFactor;
  const screenY = floorY - y * scale * projFactor;
  return {
    x: screenX,
    y: screenY,
    floorY,
    scale,
    projFactor,
    viewWidth
  };
}

/**
 * 将近景发射平面 (z = 0) 上的屏幕坐标精确逆投影回世界坐标 (worldX, worldY)
 */
export function screenToWorldAtNearPlane(screenX, screenY, customViewWidth = null) {
  const { viewWidth, projFactor } = getStageProjectionMetrics(customViewWidth);
  const worldX = (screenX - viewWidth * 0.5) / projFactor;
  const worldY = Math.max(8, (753 - screenY) / projFactor);
  return { worldX, worldY };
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
 * 轻质套圈空气阻力水平推进曲线：
 * 出手初段迅捷，中后段受空气阻力显著减速，末端接近垂直正上方落入瓶口（而非斜切瓶肚！）
 */
function easeAirDragProgress(u) {
  const clamped = Math.max(0, Math.min(1, u));
  return 1 - Math.pow(1 - clamped, 2.25);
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
  const duration = 0.62 + clampedZ * 0.36;

  // 自然高抛初速度：配合末端风阻减速，对准瓶心时从瓶顶正上方垂落，投短时真实落在瓶前或撞击瓶壁
  const vy = (landingY - startY + 0.5 * GRAVITY * duration * duration) / duration;
  const vz = (clampedZ - startZ) / duration;
  const vx = (clampedX - startX) / duration;

  const ignoreWind = Boolean(laserSight || feverActive);
  const windScale = ignoreWind ? 0 : (isPerfect ? 0.65 : 1.0) * diffCfg.windMultiplier;
  const ax = wind * WIND_ACCEL_FACTOR * windScale;

  const initialRoll = Math.max(-0.28, Math.min(0.28, (clampedX - startX) * 0.0014));
  const innerRadius = BASE_RING_INNER_RADIUS * (giantRing ? GIANT_RING_SCALE : 1) * diffCfg.ringRadiusMultiplier;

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
    innerRadius,
    tubeWidth: RING_TUBE_WIDTH,
    outerRadius: innerRadius + RING_TUBE_WIDTH,
    catchMarginBonus: diffCfg.catchMarginBonus,
    rimBounceRestitution: diffCfg.rimBounceRestitution,
    isPerfect: Boolean(isPerfect),
    giantRing: Boolean(giantRing),
    magnetRing: Boolean(magnetRing),
    laserSight: Boolean(laserSight),
    feverActive: Boolean(feverActive),
    skinId,
    pitch: -0.34,
    roll: initialRoll,
    pitchVel: 0,
    rollVel: 0,
    spinPhase: 0,
    spinSpeed: isPerfect ? 15.5 : 11.5,
    bounceCount: 0,
    restTimer: 0,
    alpha: 1,
    // 严格记录「真正从瓶顶正上方净空穿入」的目标，未穿顶绝不允许判中或半环穿模渲染
    enteredTarget: null,
    enteredTargets: [],
    enteredEntries: [],
    nudgedUids: [],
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
 * 将已合法从瓶顶套入的套圈圆心约束在奖品当前高度的轮廓外壁之内（防止套圈内壁切进宽瓶肚）
 */
function constrainRingAroundTarget(ring, target, yVal) {
  if (!target) return;
  const baseY = getTargetBaseY(target);
  const localH = Math.max(0, yVal - baseY);
  const profileR = getPrizeProfileRadius(target, localH);
  const maxOffset = Math.max(0.8, ring.innerRadius - profileR - 1.0);
  const dx = ring.x - target.x;
  const dzWorld = (ring.z - target.z) * STAGE_BOUNDS.zWorldSpan;
  const dist = Math.hypot(dx, dzWorld);
  if (dist > maxOffset && dist > 0.001) {
    const ratio = maxOffset / dist;
    ring.x = target.x + dx * ratio;
    ring.z = target.z + (dzWorld * ratio) / STAGE_BOUNDS.zWorldSpan;
  }
}

/**
 * 当宽口套圈（尤其是大藤圈）围绕主目标下落或擦过相邻奖品时，
 * 仅让被外缘碰到的相邻奖品发生真实物理受击微晃，绝不将其误判为套中消失！
 */
function nudgeGrazedTargetOnce(ring, otherTarget, refX = null) {
  if (!ring || !otherTarget || otherTarget.captured || otherTarget.pendingCatch) return;
  if (otherTarget.isGhost && !otherTarget.ghostSolid) return;
  if (!Array.isArray(ring.nudgedUids)) ring.nudgedUids = [];
  const uid = otherTarget.uid || otherTarget.prizeId;
  if (ring.nudgedUids.includes(uid)) return;
  ring.nudgedUids.push(uid);
  const rx = refX !== null ? refX : ring.x;
  otherTarget.hitTiltVel = (rx >= otherTarget.x ? -1 : 1) * 3.8;
}

function nudgeNearbyTargetsOnDescent(ring, targets) {
  if (!ring || !ring.enteredTarget && !ring.caughtTarget) return;
  if (!Array.isArray(targets) || targets.length === 0) return;
  const host = ring.caughtTarget || ring.enteredTarget;
  const R_out = ring.outerRadius || (ring.innerRadius + (ring.tubeWidth || RING_TUBE_WIDTH));

  for (const other of targets) {
    if (!other || other === host || other.captured || other.pendingCatch) continue;
    if (other.isGhost && !other.ghostSolid) continue;
    const baseY = getTargetBaseY(other);
    const topY = baseY + (other.height || 55);
    if (ring.y > topY + 2 || ring.y < baseY - 6) continue;
    const localH = Math.max(0, Math.min(other.height || 55, ring.y - baseY));
    const profileR = Math.max(other.neckRadius || 12, getPrizeProfileRadius(other, localH));
    const dist = Math.hypot(ring.x - other.x, (ring.z - other.z) * STAGE_BOUNDS.zWorldSpan);
    if (dist <= R_out + profileR) {
      nudgeGrazedTargetOnce(ring, other, ring.x);
    }
  }
}

/**
 * 严格「一圈一物」物理铁律：一枚刚性套圈落底只能套住最靠近圆心的唯一 1 件奖品！
 * 其余仅被宽圈边缘擦碰到的相邻奖品只触发受击微晃，绝不连带消失。
 */
export function filterValidMultiCatchHits(ring, sortedHits) {
  if (!Array.isArray(sortedHits) || sortedHits.length === 0) {
    return [];
  }
  const primary = sortedHits[0];
  for (let i = 1; i < sortedHits.length; i++) {
    const grazed = sortedHits[i].target;
    if (grazed) {
      if (grazed.ghostLocked && !grazed.pendingCatch) {
        grazed.ghostLocked = false;
      }
      nudgeGrazedTargetOnce(ring, grazed, ring ? ring.x : primary.target.x);
    }
  }
  return [primary];
}

/**
 * 将已合法穿顶的候选目标整理为最终单目标命中判定结果
 */
function buildEnteredCollisionOutcome(ring, enteredEntries) {
  const hazards = enteredEntries.filter((c) => c.target.isHazard);
  const nonHazards = enteredEntries.filter((c) => !c.target.isHazard);

  if (nonHazards.length > 0) {
    nonHazards.sort((a, b) => a.dist - b.dist);
    const singleHit = filterValidMultiCatchHits(ring, nonHazards);
    return {
      outcome: singleHit[0].quality === 'swish' ? 'swish' : 'edge_catch',
      hits: singleHit,
      multiCatch: false,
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

/**
 * 单步推进套圈 3D 飞行（含每帧 6 子步连续扫掠防穿模碰撞检测）、挂脖摇晃、顺滑落底及台面多次弹跳
 */
export function stepRingFlight(ring, dt, targets = []) {
  if (ring.state === 'flying') {
    if (!Array.isArray(ring.enteredTargets)) ring.enteredTargets = [];
    if (!Array.isArray(ring.enteredEntries)) ring.enteredEntries = [];

    const frameStartX = ring.x;
    const frameStartZ = ring.z;
    const prevElapsed = ring.elapsed;

    applyMagnetPull(ring, targets, dt);

    const SUBSTEPS = 6;
    const subDt = dt / SUBSTEPS;
    const R_in = ring.innerRadius;
    const R_out = ring.outerRadius || (R_in + (ring.tubeWidth || RING_TUBE_WIDTH));
    const marginBonus = ring.catchMarginBonus || 0;

    let pX = ring.x;
    let pY = ring.y;
    let pZ = ring.z;

    for (let step = 1; step <= SUBSTEPS; step++) {
      const t = prevElapsed + subDt * step;
      ring.elapsed = t;
      const u = Math.min(1.35, t / ring.duration);
      const prog = u <= 1 ? easeAirDragProgress(u) : 1 + (u - 1) * 0.16;

      let curX;
      let curZ;
      if (ring.enteredTarget) {
        // 一旦套圈已从首个目标顶口合法穿入，脱离跨排自由抛物线，沿该目标颈部自然垂落（彻底防止大藤圈继续向前跨排误套第二件！）
        curX = pX + (ring.entryVx || 0) * subDt;
        curZ = pZ + (ring.entryVz || 0) * subDt;
      } else {
        curX = ring.startX + (ring.targetAimX - ring.startX) * prog + ring.magnetOffsetX * Math.min(1, u) + 0.5 * ring.ax * t * t;
        curZ = ring.startZ + (ring.targetAimZ - ring.startZ) * prog + ring.magnetOffsetZ * Math.min(1, u);
      }
      let curY = ring.startY + ring.vy * t - 0.5 * GRAVITY * t * t;
      const vySub = ring.vy - GRAVITY * t;
      ring.vyCurrent = vySub;

      if (targets.length > 0) {
        for (const tgt of targets) {
          if (tgt.captured || tgt.pendingCatch) continue;
          if (tgt.isGhost && !tgt.ghostSolid) continue;

          const baseY = getTargetBaseY(tgt);
          const realH = tgt.height || 55;
          const topY = baseY + realH;
          const neckR = tgt.neckRadius || 14;
          const bodyR = tgt.bodyRadius || 21;
          const alreadyEntered = ring.enteredTargets.includes(tgt);

          // 1. 严格顶面穿越判定：仅当套圈下降段从 topY 正上方穿过瓶顶平面时，才可能进入套入通道！
          if (!alreadyEntered && vySub < 0 && pY >= topY && curY < topY) {
            const frac = (pY - topY) / Math.max(0.0001, pY - curY);
            const ix = pX + (curX - pX) * frac;
            const iz = pZ + (curZ - pZ) * frac;
            const topDist = Math.hypot(ix - tgt.x, (iz - tgt.z) * STAGE_BOUNDS.zWorldSpan);
            const topR = getPrizeProfileRadius(tgt, realH);

            // 1a. 防尘保护罩拦截弹开
            if (tgt.shieldHp > 0 && topDist <= R_out + topR) {
              if (ring.enteredEntries.length > 0) continue;
              ring.x = ix;
              ring.y = topY + 1.2;
              ring.z = iz;
              return {
                landed: true,
                collision3D: {
                  outcome: 'swish',
                  hits: [{ target: tgt, quality: 'swish', dist: topDist }],
                  multiCatch: false,
                  bouncedTarget: null,
                  shieldImpact: true
                }
              };
            }

            const swishMaxDist = Math.max(5.0, (R_in - neckR) * 0.48 + marginBonus * 0.25);
            const edgeMaxDist = Math.max(swishMaxDist + 2.5, R_in - topR + 1.2 + marginBonus * 0.35);

            // 1b. 瓶口净空穿入（严格限制单圈仅套入最正中的唯一 1 个目标；被大圈外沿擦碰到的邻近奖品仅触发摇晃！）
            if (topDist <= edgeMaxDist && R_in >= bodyR * 0.90) {
              if (ring.enteredTarget) {
                nudgeGrazedTargetOnce(ring, tgt, ix);
                continue;
              }
              // 若旁边存在一个更靠近套圈圆心的未套取目标（比如稍矮一截的正中目标），不让高个邻物抢套，仅对其施加擦碰微晃
              let hasCloserTarget = false;
              for (const other of targets) {
                if (!other || other === tgt || other.captured || other.pendingCatch || other.isHazard) continue;
                if (other.isGhost && !other.ghostSolid) continue;
                const otherBaseY = getTargetBaseY(other);
                if (curY < otherBaseY - 4) continue;
                const otherDist = Math.hypot(ix - other.x, (iz - other.z) * STAGE_BOUNDS.zWorldSpan);
                if (otherDist + 6 < topDist) {
                  hasCloserTarget = true;
                  break;
                }
              }
              if (hasCloserTarget) {
                nudgeGrazedTargetOnce(ring, tgt, ix);
                continue;
              }

              ring.entryVx = ((curX - pX) / Math.max(0.0001, subDt)) * 0.18;
              ring.entryVz = ((curZ - pZ) / Math.max(0.0001, subDt)) * 0.18;
              const quality = topDist <= swishMaxDist ? 'swish' : 'edge_catch';
              if (tgt.isGhost) {
                tgt.ghostLocked = true;
                tgt.ghostSolid = true;
              }
              ring.enteredTargets = [tgt];
              ring.enteredTarget = tgt;
              ring.enteredEntries = [{ target: tgt, quality, dist: topDist }];
              continue;
            }

            // 1c. 实体管壁砸在瓶盖顶口上：若尚未套入主目标则磕开反弹；若已套入主目标则仅让邻物受击微晃
            if (topDist <= R_out + topR) {
              if (ring.enteredTarget) {
                nudgeGrazedTargetOnce(ring, tgt, ix);
                continue;
              }
              ring.x = ix;
              ring.y = topY + 1.2;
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
                    dist: topDist,
                    hitCrown: true
                  }
                }
              };
            }
          }

          // 2. 瓶身/瓶肩/木箱侧壁刚体阻挡（上升段与下降段全程生效！未从瓶顶穿入绝不允许进入外壁之内！）
          if (!ring.enteredTargets.includes(tgt) && curY < topY && ring.enteredEntries.length === 0) {
            const localH = curY - baseY;
            const profileR = getPrizeProfileRadius(tgt, localH);
            if (profileR > 0) {
              const blockDist = R_out + profileR;
              const dx = curX - tgt.x;
              const dzWorld = (curZ - tgt.z) * STAGE_BOUNDS.zWorldSpan;
              const currDist = Math.hypot(dx, dzWorld);

              if (currDist <= blockDist) {
                const safeDist = blockDist + 1.5;
                let ux = 0;
                let uz = -1;
                if (currDist > 0.001) {
                  ux = dx / currDist;
                  uz = dzWorld / currDist;
                }
                ring.x = tgt.x + ux * safeDist;
                ring.z = tgt.z + (uz * safeDist) / STAGE_BOUNDS.zWorldSpan;
                ring.y = curY;
                ring.vx = (ring.x - frameStartX) / Math.max(0.001, subDt * step);
                ring.vz = (ring.z - frameStartZ) / Math.max(0.001, subDt * step);

                return {
                  landed: true,
                  collision3D: {
                    outcome: 'rim_bounce',
                    hits: [],
                    multiCatch: false,
                    bouncedTarget: {
                      target: tgt,
                      dx: ux * safeDist,
                      dzWorld: uz * safeDist,
                      dist: safeDist,
                      blockDist,
                      hitSide: true
                    }
                  }
                };
              }
            }
          }
        }
      }

      // 3. 对已合法从瓶顶穿入的套圈，施加瓶颈/瓶肚内壁防穿模引导，擦碰邻物仅摇晃，到达脖颈高度时进入挂脖/滑落阶段
      if (ring.enteredEntries.length > 0) {
        ring.x = curX;
        ring.y = curY;
        ring.z = curZ;
        constrainRingAroundTarget(ring, ring.enteredTarget, curY);
        curX = ring.x;
        curZ = ring.z;
        nudgeNearbyTargetsOnDescent(ring, targets);
        const primary = ring.enteredTarget;
        const primaryBaseY = getTargetBaseY(primary);
        const primaryH = primary.height || 55;
        const neckTriggerY = primaryBaseY + Math.min(26, primaryH * 0.46);
        if (vySub < 0 && curY <= neckTriggerY) {
          ring.y = neckTriggerY;
          return {
            landed: true,
            collision3D: buildEnteredCollisionOutcome(ring, ring.enteredEntries)
          };
        }
      }

      // 4. 触碰阶梯台面：若未曾从任何奖品顶部穿入，彻底关闭底面盲判漏洞，直接判为落空弹跳(miss)！
      const floorY = getBoothSurfaceHeight(curZ);
      if (curY <= floorY && vySub <= 0) {
        ring.x = curX;
        ring.y = floorY;
        ring.z = curZ;
        if (ring.enteredEntries.length > 0) {
          return {
            landed: true,
            collision3D: buildEnteredCollisionOutcome(ring, ring.enteredEntries)
          };
        }
        return {
          landed: true,
          collision3D: {
            outcome: 'miss',
            hits: [],
            multiCatch: false,
            bouncedTarget: null
          }
        };
      }

      pX = curX;
      pY = curY;
      pZ = curZ;
    }

    ring.x = pX;
    ring.y = pY;
    ring.z = pZ;
    ring.vx = (ring.x - frameStartX) / Math.max(0.001, dt);
    ring.vz = (ring.z - frameStartZ) / Math.max(0.001, dt);

    ring.spinPhase += ring.spinSpeed * dt;
    ring.pitch = Math.max(-0.36, Math.min(0.24, -ring.vyCurrent * 0.00048));
    ring.roll = Math.max(-0.30, Math.min(0.30, ring.vx * 0.00075));

    const proj = projectWorldToScreen(ring.x, Math.max(getBoothSurfaceHeight(ring.z), ring.y), ring.z);
    ring.trail.push({ x: proj.x, y: proj.y, scale: proj.scale, life: 1.0 });
    if (ring.trail.length > 14) ring.trail.shift();

    return { landed: false };
  }

  // 挂脖悬念摇晃阶段 -> 随后重力滑落套底（全程施加内壁防穿模约束）
  if (ring.state === 'neck_hang') {
    ring.wobbleTime += dt;
    ring.spinPhase += 3.2 * dt;
    if (ring.caughtTarget) {
      const baseY = getTargetBaseY(ring.caughtTarget);
      const neckH = Math.min(24, (ring.caughtTarget.height || 44) * 0.56);
      ring.y = baseY + neckH - ring.wobbleTime * 8;
      ring.x = ring.caughtTarget.x + ring.hangDir * 4.2 * Math.cos(ring.wobbleTime * 22) * Math.max(0.3, 1 - ring.wobbleTime);
      ring.z = ring.caughtTarget.z;
      constrainRingAroundTarget(ring, ring.caughtTarget, ring.y);
      nudgeNearbyTargetsOnDescent(ring, targets);
      ring.roll = ring.hangDir * (0.36 * Math.cos(ring.wobbleTime * 24) * (1 - ring.wobbleTime * 1.4) + 0.14);
      ring.pitch = 0.13 * Math.sin(ring.wobbleTime * 20);
    }
    if (ring.wobbleTime >= 0.34) {
      ring.state = 'sliding_down';
      ring.wobbleTime = 0;
      ring.slideStartY = ring.y;
      ring.slideTargetY = ring.caughtTarget ? getTargetBaseY(ring.caughtTarget) + 1.5 : getBoothSurfaceHeight(ring.z);
    }
    return { landed: false };
  }

  // 沿奖品机身顺滑套落到底座（全程约束内孔包裹在瓶肚外壁之外）
  if (ring.state === 'sliding_down') {
    ring.wobbleTime += dt;
    ring.spinPhase += 5.5 * dt;
    const slideDuration = 0.20;
    const p = Math.min(1, ring.wobbleTime / slideDuration);
    const eased = p * p;
    if (ring.caughtTarget) {
      ring.x += (ring.caughtTarget.x - ring.x) * Math.min(1, dt * 18);
      ring.z += (ring.caughtTarget.z - ring.z) * Math.min(1, dt * 18);
      ring.slideTargetY = getTargetBaseY(ring.caughtTarget) + 1.5;
    }
    ring.y = ring.slideStartY + (ring.slideTargetY - ring.slideStartY) * eased;
    if (ring.caughtTarget) {
      constrainRingAroundTarget(ring, ring.caughtTarget, ring.y);
      nudgeNearbyTargetsOnDescent(ring, targets);
    }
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
      constrainRingAroundTarget(ring, ring.caughtTarget, ring.y);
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

    // 弹跳过程中碰到其他奖品瓶身/木箱外壁同样刚体推开，杜绝二次弹跳穿模
    const R_out = ring.outerRadius || (ring.innerRadius + RING_TUBE_WIDTH);
    for (const tgt of targets) {
      if (tgt.captured || tgt.pendingCatch) continue;
      const baseY = getTargetBaseY(tgt);
      const topY = baseY + (tgt.height || 44);
      if (ring.y < topY) {
        const profileR = getPrizeProfileRadius(tgt, ring.y - baseY);
        if (profileR > 0) {
          const blockDist = R_out + profileR;
          const dx = ring.x - tgt.x;
          const dzW = (ring.z - tgt.z) * STAGE_BOUNDS.zWorldSpan;
          const dist = Math.hypot(dx, dzW);
          if (dist < blockDist && dist > 0.001) {
            const ux = dx / dist;
            const uz = dzW / dist;
            ring.x = tgt.x + ux * (blockDist + 1.2);
            ring.z = tgt.z + (uz * (blockDist + 1.2)) / STAGE_BOUNDS.zWorldSpan;
            ring.vx = ux * Math.max(40, Math.abs(ring.vx) * 0.55);
            ring.vz = (uz * 45) / STAGE_BOUNDS.zWorldSpan;
          }
        }
      }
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

    const neckR = target.neckRadius || 11.5;
    const bodyR = target.bodyRadius || 17.5;
    const R_out = ring.outerRadius || (ring.innerRadius + RING_TUBE_WIDTH);
    const marginBonus = ring.catchMarginBonus || 0;
    const swishMargin = Math.max(5.0, (ring.innerRadius - neckR) * 0.48 + marginBonus * 0.25);
    const catchMargin = Math.max(swishMargin + 2.5, ring.innerRadius - neckR + marginBonus * 0.4);
    const bounceMargin = R_out + bodyR * 0.65;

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
      const singleHit = filterValidMultiCatchHits(ring, nonHazards);
      return {
        outcome: singleHit[0].quality === 'swish' ? 'swish' : 'edge_catch',
        hits: singleHit,
        multiCatch: false,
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
