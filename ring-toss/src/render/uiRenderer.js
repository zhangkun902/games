import {
  STAGE_BOUNDS,
  BOOTH_STEPS,
  getBoothSurfaceHeight,
  getTargetBaseY,
  projectWorldToScreen,
  simulateTrajectory,
  computeReleaseQuality
} from '../core/physics.js';
import { PRIZE_LIST, ITEM_LIST } from '../data/prizes.js';
import { RING_SKINS, getSkinById } from '../data/skins.js';
import { CAMPAIGN_LEVELS } from '../data/levels.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { drawPrizeArtwork, drawStageTarget, drawRing25D, drawRingHalf } from './prizeRenderer.js';

function roundRectPath(ctx, x, y, w, h, r = 12) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawNightMarketBackground(ctx, timeSec, effects, feverActive = false) {
  // 1. 午夜蓝紫渐变底色
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#090818');
  sky.addColorStop(0.42, feverActive ? '#26103C' : '#161233');
  sky.addColorStop(1, '#0B091E');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 450, 800);

  // 2. 霓虹天际光晕
  const glowLeft = ctx.createRadialGradient(85, 220, 10, 85, 220, 190);
  glowLeft.addColorStop(0, 'rgba(255, 42, 133, 0.22)');
  glowLeft.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 40, 300, 360);

  const glowRight = ctx.createRadialGradient(365, 230, 10, 365, 230, 190);
  glowRight.addColorStop(0, 'rgba(0, 245, 212, 0.20)');
  glowRight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowRight;
  ctx.fillRect(150, 40, 300, 360);

  // 3. 远景国潮牌坊剪影与霓虹灯牌
  ctx.save();
  ctx.fillStyle = 'rgba(14, 12, 34, 0.85)';
  ctx.fillRect(0, 235, 450, 62);
  // 飞檐屋顶剪影
  ctx.beginPath();
  ctx.moveTo(28, 238);
  ctx.quadraticCurveTo(95, 214, 158, 238);
  ctx.moveTo(292, 238);
  ctx.quadraticCurveTo(355, 214, 422, 238);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 远景漂浮灯笼
  if (effects) {
    effects.renderBackdropLanterns(ctx, timeSec);
  }
  ctx.restore();
}

/**
 * 绘制夜市摊位顶部红金雨棚布帘与随风轻摆的暖黄钨丝串灯
 */
export function drawMarketCanopyAndLights(ctx, timeSec, { wind = 0, topY = 98 } = {}) {
  ctx.save();

  // 左右两侧摊位木质立柱
  const poleGradL = ctx.createLinearGradient(14, 0, 28, 0);
  poleGradL.addColorStop(0, '#2B130B');
  poleGradL.addColorStop(0.5, '#6B3720');
  poleGradL.addColorStop(1, '#240E08');
  ctx.fillStyle = poleGradL;
  ctx.fillRect(16, topY + 10, 11, 185);
  ctx.fillRect(423, topY + 10, 11, 185);

  // 悬挂暖黄钨丝串灯电线（微风轻摆）
  const sway = Math.sin(timeSec * 2.2) * 2.5 + wind * 2.6;
  ctx.strokeStyle = 'rgba(28, 22, 24, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(20, topY + 26);
  ctx.quadraticCurveTo(225 + sway * 1.5, topY + 58, 430, topY + 26);
  ctx.stroke();

  // 9 盏暖黄玻璃钨丝灯泡与柔和暖光晕
  const bulbCount = 9;
  for (let i = 0; i < bulbCount; i++) {
    const u = (i + 0.5) / bulbCount;
    const bx = 26 + u * 398 + sway * Math.sin(u * Math.PI);
    const sag = 4 * u * (1 - u);
    const by = topY + 26 + sag * 30;
    const flicker = 0.92 + 0.08 * Math.sin(timeSec * 5.5 + i * 1.7);

    // 暖光晕
    const halo = ctx.createRadialGradient(bx, by + 6, 1, bx, by + 6, 28 * flicker);
    halo.addColorStop(0, 'rgba(255, 224, 140, 0.42)');
    halo.addColorStop(0.45, 'rgba(255, 176, 68, 0.16)');
    halo.addColorStop(1, 'rgba(255, 150, 40, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bx, by + 6, 28 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // 灯头黑座与玻璃灯泡
    ctx.fillStyle = '#231F20';
    ctx.fillRect(bx - 2.2, by - 1, 4.4, 4);
    ctx.fillStyle = '#FFF5CC';
    ctx.beginPath();
    ctx.ellipse(bx, by + 6.5, 3.8, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 顶部国潮夜市红金波浪雨棚布帘
  const awningH = 24;
  const awningGrad = ctx.createLinearGradient(0, topY, 0, topY + awningH + 8);
  awningGrad.addColorStop(0, '#590A1B');
  awningGrad.addColorStop(0.55, '#9E1430');
  awningGrad.addColorStop(1, '#6E0C20');
  ctx.fillStyle = awningGrad;

  const scallops = 9;
  const segW = 426 / scallops;
  ctx.beginPath();
  ctx.moveTo(12, topY);
  ctx.lineTo(438, topY);
  ctx.lineTo(438, topY + awningH);
  for (let i = scallops - 1; i >= 0; i--) {
    const sx1 = 12 + (i + 1) * segW;
    const sx0 = 12 + i * segW;
    ctx.quadraticCurveTo((sx0 + sx1) * 0.5, topY + awningH + 9, sx0, topY + awningH);
  }
  ctx.closePath();
  ctx.fill();

  // 金色流苏滚边
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 左右垂挂金色宫灯穗子
  [24, 426].forEach((tx, idx) => {
    const tSway = sway * 0.8 + Math.sin(timeSec * 3 + idx) * 1.5;
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, topY + awningH + 2);
    ctx.lineTo(tx + tSway, topY + awningH + 20);
    ctx.stroke();
    ctx.fillStyle = '#FF2A85';
    ctx.beginPath();
    ctx.arc(tx + tSway * 0.4, topY + awningH + 8, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

/**
 * 绘制立体三层阶梯式红毯木质套圈摊位 + 左右木护栏 + 红白警戒起投线
 */
export function drawPerspectiveStage(ctx, timeSec, { feverActive = false, hasConveyor = false, wind = 0 } = {}) {
  ctx.save();

  // 0. 摊位前方夜市石板地面与红白警戒「套圈起投线」地贴
  const frontGroundTop = projectWorldToScreen(0, -16, 0.14).y;
  const pavementGrad = ctx.createLinearGradient(0, frontGroundTop - 6, 0, 800);
  pavementGrad.addColorStop(0, '#141126');
  pavementGrad.addColorStop(0.35, '#0E0C1D');
  pavementGrad.addColorStop(1, '#070612');
  ctx.fillStyle = pavementGrad;
  ctx.fillRect(0, frontGroundTop - 4, 450, 800 - frontGroundTop + 8);

  // 红白斜纹警戒起投线地贴
  const lineY = 602;
  const lineH = 13;
  ctx.save();
  roundRectPath(ctx, 26, lineY, 398, lineH, 3);
  ctx.clip();
  ctx.fillStyle = '#F4ECD8';
  ctx.fillRect(26, lineY, 398, lineH);
  ctx.fillStyle = '#C81D35';
  for (let sx = 10; sx < 440; sx += 26) {
    ctx.beginPath();
    ctx.moveTo(sx, lineY + lineH);
    ctx.lineTo(sx + 13, lineY + lineH);
    ctx.lineTo(sx + 22, lineY);
    ctx.lineTo(sx + 9, lineY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 26, lineY, 398, lineH, 3);
  ctx.stroke();

  // 起投线中央黑金喷漆提示牌
  ctx.fillStyle = 'rgba(15, 11, 24, 0.92)';
  roundRectPath(ctx, 134, lineY - 1, 182, lineH + 2, 4);
  ctx.fill();
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠ 套圈起投线 · 请在红线外投掷 ⚠', 225, lineY + lineH * 0.5);

  // 1. 摊位后方实木背板与国潮霓虹灯箱招牌
  const backBotL = projectWorldToScreen(-188, 36, 0.98);
  const backBotR = projectWorldToScreen(188, 36, 0.98);
  const backTopL = projectWorldToScreen(-188, 68, 0.98);
  const backTopR = projectWorldToScreen(188, 68, 0.98);

  const backWood = ctx.createLinearGradient(0, backTopL.y, 0, backBotL.y);
  backWood.addColorStop(0, '#4F2817');
  backWood.addColorStop(1, '#261008');
  ctx.fillStyle = backWood;
  ctx.beginPath();
  ctx.moveTo(backTopL.x, backTopL.y);
  ctx.lineTo(backTopR.x, backTopR.y);
  ctx.lineTo(backBotR.x, backBotR.y);
  ctx.lineTo(backBotL.x, backBotL.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#D49B54';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 背板上方霓虹灯箱牌匾
  ctx.fillStyle = 'rgba(22, 10, 28, 0.94)';
  roundRectPath(ctx, 134, backTopL.y - 24, 182, 22, 6);
  ctx.fill();
  ctx.strokeStyle = feverActive ? '#00F5D4' : '#FFD166';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 11.5px sans-serif';
  ctx.fillText('✦ 老街赛博夜市 · 幸运套圈摊 ✦', 225, backTopL.y - 13);

  // 2. 从后往前依次绘制三层实体阶梯（红绒摊布顶面 + 阶梯木质立面 + 黄铜包边条）
  const tiersReversed = [...BOOTH_STEPS].reverse();
  const prevHeights = { 3: 18, 2: 0, 1: -18 };

  tiersReversed.forEach((step) => {
    const hTop = step.height;
    const hBot = prevHeights[step.tier];
    const farL = projectWorldToScreen(-185, hTop, step.zEnd);
    const farR = projectWorldToScreen(185, hTop, step.zEnd);
    const nearL = projectWorldToScreen(-185, hTop, step.zStart);
    const nearR = projectWorldToScreen(185, hTop, step.zStart);
    const riserBotL = projectWorldToScreen(-185, hBot, step.zStart);
    const riserBotR = projectWorldToScreen(185, hBot, step.zStart);

    // 2a. 红绒摊布水平阶梯台面
    const clothGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    if (feverActive) {
      clothGrad.addColorStop(0, '#590D2E');
      clothGrad.addColorStop(0.35, '#9E1946');
      clothGrad.addColorStop(1, '#7A1134');
    } else {
      // 后沿折角暗影 -> 中部暖光红绒 -> 前沿微亮
      clothGrad.addColorStop(0, '#470A18');
      clothGrad.addColorStop(0.24, '#7D152B');
      clothGrad.addColorStop(0.75, '#8E1B33');
      clothGrad.addColorStop(1, '#6E1124');
    }
    ctx.fillStyle = clothGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    // 暖黄串灯投射在红绒布上的柔和光斑
    const warmPool = ctx.createRadialGradient(
      225,
      (farL.y + nearL.y) * 0.5,
      6,
      225,
      (farL.y + nearL.y) * 0.5,
      (nearR.x - nearL.x) * 0.46
    );
    warmPool.addColorStop(0, 'rgba(255, 214, 130, 0.13)');
    warmPool.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = warmPool;
    ctx.fill();

    // 细腻绒布经纬暗纹
    ctx.strokeStyle = 'rgba(255, 220, 190, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = -150; gx <= 150; gx += 50) {
      const p0 = projectWorldToScreen(gx, hTop, step.zEnd);
      const p1 = projectWorldToScreen(gx, hTop, step.zStart);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // 若本关含移动目标，在阶梯中央绘制嵌入式黄铜导轨滑槽
    if (hasConveyor) {
      const trackZ = step.tier === 3 ? 0.78 : step.tier === 2 ? 0.54 : 0.28;
      const tl = projectWorldToScreen(-156, hTop, trackZ);
      const tr = projectWorldToScreen(156, hTop, trackZ);
      ctx.strokeStyle = 'rgba(20, 6, 10, 0.75)';
      ctx.lineWidth = 4.2 * tl.scale;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(233, 196, 106, 0.55)';
      ctx.lineWidth = 1.4 * tl.scale;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -timeSec * 26;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2b. 阶梯前缘垂直木质立面（前挡板 / 台阶踢脚板）
    const riserGrad = ctx.createLinearGradient(0, nearL.y, 0, riserBotL.y);
    if (step.tier === 1) {
      // 最前缘厚实红木挡板
      riserGrad.addColorStop(0, '#5E301B');
      riserGrad.addColorStop(0.45, '#3E1D0E');
      riserGrad.addColorStop(1, '#1F0D06');
    } else {
      riserGrad.addColorStop(0, '#3D0916');
      riserGrad.addColorStop(0.4, '#472114');
      riserGrad.addColorStop(1, '#1D0A06');
    }
    ctx.fillStyle = riserGrad;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(riserBotR.x, riserBotR.y);
    ctx.lineTo(riserBotL.x, riserBotL.y);
    ctx.closePath();
    ctx.fill();

    // 阶梯前唇鎏金防滑压边条
    ctx.strokeStyle = step.tier === 1 ? '#FFD166' : 'rgba(233, 196, 106, 0.82)';
    ctx.lineWidth = step.tier === 1 ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.stroke();

    // 最前缘挡板底部国潮赛博霓虹青装饰灯带（兼顾真实木摊与赛博酷炫感）
    if (step.tier === 1) {
      ctx.shadowColor = feverActive ? '#FF2A85' : '#00F5D4';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = feverActive ? '#FF2A85' : '#00F5D4';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(riserBotL.x + 2, riserBotL.y - 1);
      ctx.lineTo(riserBotR.x - 2, riserBotR.y - 1);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  });

  // 3. 左右两侧厚实立体木质侧帮护栏（沿三层阶梯拾级而下）
  [-1, 1].forEach((side) => {
    const innerX = side * 185;
    const outerX = side * 198;
    const profile = [
      { z: 0.98, yTop: 50, yBot: 36 },
      { z: 0.67, yTop: 48, yBot: 18 },
      { z: 0.41, yTop: 30, yBot: 0 },
      { z: 0.14, yTop: 12, yBot: -18 }
    ];

    // 护栏内侧立面阴影墙
    ctx.fillStyle = '#381B0F';
    ctx.beginPath();
    profile.forEach((p, idx) => {
      const pt = projectWorldToScreen(innerX, p.yTop, p.z);
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    for (let idx = profile.length - 1; idx >= 0; idx--) {
      const p = profile[idx];
      const pt = projectWorldToScreen(innerX, p.yBot, p.z);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.fill();

    // 护栏顶面斜木扶手
    const railGrad = ctx.createLinearGradient(0, 270, 0, 585);
    railGrad.addColorStop(0, '#6E3B22');
    railGrad.addColorStop(0.5, '#8F5233');
    railGrad.addColorStop(1, '#5C311B');
    ctx.fillStyle = railGrad;
    ctx.beginPath();
    profile.forEach((p, idx) => {
      const pt = projectWorldToScreen(innerX, p.yTop, p.z);
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    for (let idx = profile.length - 1; idx >= 0; idx--) {
      const p = profile[idx];
      const pt = projectWorldToScreen(outerX, p.yTop, p.z);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#D49B54';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 侧护栏前端木堵头封口
    const frontInTop = projectWorldToScreen(innerX, 12, 0.14);
    const frontOutTop = projectWorldToScreen(outerX, 12, 0.14);
    const frontOutBot = projectWorldToScreen(outerX, -18, 0.14);
    const frontInBot = projectWorldToScreen(innerX, -18, 0.14);
    ctx.fillStyle = '#4A2413';
    ctx.beginPath();
    ctx.moveTo(frontInTop.x, frontInTop.y);
    ctx.lineTo(frontOutTop.x, frontOutTop.y);
    ctx.lineTo(frontOutBot.x, frontOutBot.y);
    ctx.lineTo(frontInBot.x, frontInBot.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  ctx.restore();
}

/**
 * 绘制右下角竹编套圈筐（根据剩余套圈数实时叠放筐内备用圈）
 */
export function drawBambooRingBasket(ctx, ringsLeft, skinId, timeSec) {
  const cx = 390;
  const cy = 674;
  const rx = 38;
  const ry = 15;
  const spareCount = Math.max(0, ringsLeft - 1);
  const visibleStack = Math.min(9, spareCount);

  ctx.save();

  // 地面暗影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24, rx * 1.06, ry * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();

  // 竹筐后半口内部深色筐底
  ctx.fillStyle = '#3B210E';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 筐口后沿编织圈
  ctx.strokeStyle = '#A86E3B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // 筐内实时叠放的备用套圈（随 ringsLeft 减少逐个见底）
  for (let i = 0; i < visibleStack; i++) {
    const offsetX = ((i % 3) - 1) * 4.2;
    const offsetY = 6 - i * 2.4;
    const tilt = ((i % 2 === 0 ? 1 : -1) * 0.14) + (i % 3) * 0.04;
    drawRingHalf(
      ctx,
      {
        innerRadius: 21,
        skinId,
        pitch: 0.05,
        roll: tilt,
        spinPhase: i * 0.8,
        state: 'ready'
      },
      'full',
      timeSec,
      { x: cx + offsetX, y: cy + offsetY, scale: 0.72 }
    );
  }

  // 竹编筐前半外壁（遮挡筐内套圈下半截，形成真实装筐体积）
  const basketGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + 28);
  basketGrad.addColorStop(0, '#8A5426');
  basketGrad.addColorStop(0.35, '#D49A64');
  basketGrad.addColorStop(0.7, '#B87B44');
  basketGrad.addColorStop(1, '#6E3F19');
  ctx.fillStyle = basketGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx * 0.82, cy + 24);
  ctx.quadraticCurveTo(cx, cy + 34, cx + rx * 0.82, cy + 24);
  ctx.closePath();
  ctx.fill();

  // 竹篾斜向编织纹理线
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(72, 36, 10, 0.42)';
  ctx.lineWidth = 1.4;
  for (let wx = cx - 44; wx <= cx + 44; wx += 9) {
    ctx.beginPath();
    ctx.moveTo(wx, cy - 2);
    ctx.lineTo(wx + 14, cy + 32);
    ctx.moveTo(wx + 14, cy - 2);
    ctx.lineTo(wx, cy + 32);
    ctx.stroke();
  }
  ctx.restore();

  // 竹筐前唇加厚编织包边
  ctx.strokeStyle = '#E8B882';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#6E3F19';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 筐身木质小铭牌
  ctx.fillStyle = 'rgba(26, 14, 8, 0.9)';
  roundRectPath(ctx, cx - 24, cy + 12, 48, 15, 4);
  ctx.fill();
  ctx.strokeStyle = '#E8B882';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`竹筐 ×${spareCount}`, cx, cy + 19.5);

  ctx.restore();
}

/**
 * 绘制第一人称右手握圈、跟手拉动瞄准、向前抖腕出手与从竹筐抽圈上膛动画
 */
export function drawFirstPersonHandAndRing(ctx, game, timeSec) {
  const { state, store } = game;
  if (state.settlement) return;

  const anim = state.handAnim || { phase: 'ready', timer: 0 };
  const feverActive = state.feverTimer > 0;

  // 1. 刚出手后的「向前抖腕跟随 (Wrist Flick Follow-Through)」姿态
  if (anim.phase === 'follow_through') {
    const p = Math.min(1, anim.timer / 0.24);
    const flickLift = Math.sin(p * Math.PI * 0.85) * 26;
    const hx = (anim.releaseX || 225) + (anim.flickDirX || 0) * 18 * p;
    const hy = (anim.releaseY || 656) - flickLift;

    ctx.save();
    ctx.translate(hx + 28, hy + 18);
    ctx.rotate(-0.18 + (anim.flickDirX || 0) * 0.22);

    // 小臂与国潮霓虹护腕
    const armG = ctx.createLinearGradient(-16, 10, 22, 75);
    armG.addColorStop(0, '#F0BE9A');
    armG.addColorStop(1, '#C5875E');
    ctx.fillStyle = armG;
    roundRectPath(ctx, -12, 16, 30, 68, 12);
    ctx.fill();

    // 舒展前甩的手掌与张开的食指/中指/拇指（表现套圈刚从指尖旋出）
    ctx.fillStyle = '#E6AF88';
    ctx.beginPath();
    ctx.ellipse(2, 6, 17, 19, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 前伸张开的手指
    const fingerAngles = [-0.42, -0.16, 0.08, 0.28];
    fingerAngles.forEach((fa, idx) => {
      ctx.save();
      ctx.translate(-6 + idx * 6.5, -8);
      ctx.rotate(fa);
      ctx.fillStyle = idx === 0 ? '#F2C3A0' : '#E2A880';
      roundRectPath(ctx, -4, -22, 8, 24, 4);
      ctx.fill();
      ctx.restore();
    });

    // 护腕袖口
    ctx.fillStyle = '#1B1638';
    roundRectPath(ctx, -15, 42, 36, 18, 6);
    ctx.fill();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (state.ringsLeft <= 0) return;

  // 2. 计算当前手中套圈与右手的实时屏幕坐标及三维倾角
  let hx = 225 + Math.sin(timeSec * 2.2) * 3.2;
  let hy = 656 + Math.cos(timeSec * 2.7) * 2.0;
  let heldPitch = -0.15;
  let heldRoll = 0.04;
  let ringScale = 1.0;

  if (anim.phase === 'reload') {
    // 从右侧竹编套圈筐平滑抽出一枚新圈回到起投位
    const p = Math.min(1, anim.timer / 0.28);
    const ease = 1 - Math.pow(1 - p, 3);
    hx = 382 + (225 - 382) * ease;
    hy = 670 + (656 - 670) * ease - Math.sin(p * Math.PI) * 18;
    heldRoll = (1 - ease) * 0.36;
    heldPitch = -0.10 - 0.05 * ease;
    ringScale = 0.76 + 0.24 * ease;
  } else if (state.aiming && state.aimStart && state.aimCurrent) {
    const pose = game.getAimHandPose();
    hx = pose.screenX;
    hy = pose.screenY;
    heldPitch = pose.pitch;
    heldRoll = pose.roll;
  }

  const giant = Boolean(state.activeItemFlags.giant_ring);
  const innerR = 28 * (giant ? 1.45 : 1);
  const rx = innerR * ringScale * 1.08;
  const gripX = hx + rx * 0.78;
  const gripY = hy + 10;

  // 第 A 层：绘制托在套圈下方的右手手腕、手掌与后三根托指
  ctx.save();
  ctx.translate(gripX, gripY);
  ctx.rotate(heldRoll * 0.65 - 0.12);

  // 小臂延伸至屏幕底边
  const armGrad = ctx.createLinearGradient(-14, 14, 24, 95);
  armGrad.addColorStop(0, '#F1C19E');
  armGrad.addColorStop(0.6, '#DC9D72');
  armGrad.addColorStop(1, '#B3724A');
  ctx.fillStyle = armGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 14);
  ctx.lineTo(22, 12);
  ctx.lineTo(36, 110);
  ctx.lineTo(-2, 110);
  ctx.closePath();
  ctx.fill();

  // 国潮赛博夜市编织护腕
  ctx.fillStyle = '#1D163B';
  roundRectPath(ctx, -12, 36, 38, 18, 6);
  ctx.fill();
  ctx.strokeStyle = feverActive ? '#FF2A85' : '#FFD166';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 掌心与托在环底的弯曲手指（食指、中指、无名指）
  ctx.fillStyle = '#E0A176';
  ctx.beginPath();
  ctx.ellipse(4, 6, 17, 16, -0.2, 0, Math.PI * 2);
  ctx.fill();

  [-10, -4, 2].forEach((fy, idx) => {
    ctx.fillStyle = idx === 0 ? '#CE8C61' : '#C27F55';
    roundRectPath(ctx, -20 + idx * 2, fy - 6, 20, 8.5, 4);
    ctx.fill();
  });
  ctx.restore();

  // 第 B 层：绘制捏在手中的 3D 管体套圈
  const launchRing = {
    x: 0,
    y: 26,
    z: 0,
    vx: 0,
    innerRadius: innerR,
    skinId: store.profile.equippedSkin,
    magnetRing: state.activeItemFlags.magnet_ring,
    feverActive,
    pitch: heldPitch,
    roll: heldRoll,
    spinPhase: 0.35,
    state: 'ready',
    trail: []
  };
  drawRing25D(ctx, launchRing, timeSec, { x: hx, y: hy, scale: ringScale });

  // 第 C 层：叠画扣在套圈前上缘的大拇指与指甲高光（形成真实前后夹持遮挡！）
  ctx.save();
  ctx.translate(gripX, gripY);
  ctx.rotate(heldRoll * 0.65 - 0.12);

  const thumbGrad = ctx.createLinearGradient(-22, -10, 6, 6);
  thumbGrad.addColorStop(0, '#FAD1B2');
  thumbGrad.addColorStop(0.65, '#E9AE85');
  thumbGrad.addColorStop(1, '#C98960');
  ctx.fillStyle = thumbGrad;
  ctx.strokeStyle = 'rgba(130, 72, 40, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-8, -3, 14, 6.2, -0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 拇指指甲微光
  ctx.fillStyle = 'rgba(255, 242, 232, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-16.5, -5.2, 3.8, 2.7, -0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 第 D 层：蓄力时环绕手部套圈的「完美出手」呼吸缩圈判定提示与操作引导
  if (state.aiming) {
    const rq = computeReleaseQuality(state.chargeTimer);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.50)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 40, 20, heldRoll, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rq.isPerfect ? '#FFD166' : '#00F5D4';
    ctx.lineWidth = rq.isPerfect ? 3.2 : 2.0;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 40 * rq.ringFactor, 20 * rq.ringFactor, heldRoll, 0, Math.PI * 2);
    ctx.stroke();

    if (rq.isPerfect) {
      ctx.fillStyle = 'rgba(15, 11, 24, 0.85)';
      roundRectPath(ctx, hx - 68, hy + 24, 136, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.font = '900 11.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦ PERFECT 完美甜区! ✦', hx, hy + 33);
    }
    ctx.restore();
  } else if (state.throwsCount === 0 && anim.phase === 'ready') {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 11, 24, 0.82)';
    roundRectPath(ctx, 44, 619, 304, 18, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 190, 0.94)';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👆 按住套圈向前快甩出手，或拖拽瞄准松手投掷', 196, 628);
    ctx.restore();
  }
}

export class CanvasUIRenderer {
  constructor() {
    this.hitRegions = [];
  }

  clearRegions() {
    this.hitRegions = [];
  }

  addRegion(id, x, y, w, h, meta = {}) {
    this.hitRegions.push({ id, x, y, w, h, ...meta });
  }

  findRegionAt(x, y) {
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  drawNeonButton(ctx, { id, x, y, w, h, label, sublabel = '', primary = false, accent = '#00F5D4', timeSec = 0 }) {
    const pulse = primary ? 1 + 0.018 * Math.sin(timeSec * 4.5) : 1;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.translate(-cx, -cy);

    if (primary) {
      const bg = ctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, '#00F5D4');
      bg.addColorStop(0.55, '#FFD166');
      bg.addColorStop(1, '#FF2A85');
      ctx.shadowColor = 'rgba(0, 245, 212, 0.55)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = bg;
      roundRectPath(ctx, x, y, w, h, 14);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#090818';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = 'rgba(9, 8, 24, 0.8)';
        ctx.fillText(sublabel, cx, cy + 12);
      }
    } else {
      ctx.fillStyle = 'rgba(22, 18, 54, 0.86)';
      roundRectPath(ctx, x, y, w, h, 14);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.fillStyle = '#F8F9FF';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.fillStyle = accent;
        ctx.font = '11px sans-serif';
        ctx.fillText(sublabel, cx, cy + 11);
      }
    }
    ctx.restore();

    if (id) this.addRegion(id, x, y, w, h, { label });
  }

  drawTopStatusPills(ctx, store, audio, safeTop, showBack = false) {
    const y = safeTop + 6;

    if (showBack) {
      ctx.fillStyle = 'rgba(22, 18, 54, 0.9)';
      roundRectPath(ctx, 14, y, 64, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#00F5D4';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('← 返回', 46, y + 17);
      this.addRegion('back_home', 14, y, 64, 34, { label: '返回' });
    } else {
      // 玩家昵称药丸（点击可直接打开排行榜或改名）
      ctx.fillStyle = 'rgba(22, 18, 54, 0.88)';
      roundRectPath(ctx, 14, y, 146, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#E8ECFF';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`👤 ${store.profile.nickname}`, 24, y + 17);
      this.addRegion('open_leaderboard', 14, y, 146, 34, { label: '排行榜' });
    }

    // 总星数与霓虹币药丸
    const pillX = showBack ? 88 : 168;
    ctx.fillStyle = 'rgba(22, 18, 54, 0.88)';
    roundRectPath(ctx, pillX, y, 110, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${store.getTotalStars()}/30`, pillX + 55, y + 17);

    const coinX = pillX + 118;
    ctx.fillStyle = 'rgba(22, 18, 54, 0.88)';
    roundRectPath(ctx, coinX, y, 104, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.fillText(`🪙 ${store.profile.coins}`, coinX + 52, y + 17);

    // 静音开关（微信端避让右上角胶囊区域：放于左侧或次右位置）
    const muteX = 398;
    ctx.fillStyle = 'rgba(22, 18, 54, 0.9)';
    roundRectPath(ctx, muteX, y, 38, 34, 10);
    ctx.fill();
    ctx.strokeStyle = audio.muted ? 'rgba(255,92,119,0.6)' : 'rgba(0,245,212,0.5)';
    ctx.stroke();
    ctx.fillStyle = audio.muted ? '#FF5C77' : '#00F5D4';
    ctx.font = '15px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', muteX + 19, y + 18);
    this.addRegion('toggle_mute', muteX, y, 38, 34, { label: '音效开关' });
  }

  renderHomeScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    drawMarketCanopyAndLights(ctx, timeSec, { wind: 0.25, topY: viewport.safeArea.top + 132 });
    drawPerspectiveStage(ctx, timeSec, { feverActive: false, hasConveyor: true });

    // 首页三层阶梯摊位实景陈列：招财猫已套中演示 3D 前后遮挡，小黄鸭/奖杯/神龙稳立红毯
    const demoTargets = [
      { prizeId: 'rubber_duck', x: -72, z: 0.27, bodyRadius: 18, height: 34, rarity: 'common', baseScore: 100, pedestalHeight: 0, pedestalMultiplier: 1 },
      { prizeId: 'neon_cola', x: 74, z: 0.27, bodyRadius: 15, height: 38, rarity: 'common', baseScore: 120, pedestalHeight: 0, pedestalMultiplier: 1 },
      { prizeId: 'lucky_cat', x: -96, z: 0.50, bodyRadius: 20, height: 40, rarity: 'rare', baseScore: 180, pedestalHeight: 8, pedestalMultiplier: 1 },
      { prizeId: 'cyber_dragon', x: 0, z: 0.76, bodyRadius: 26, height: 62, rarity: 'mythic', isBoss: true, baseScore: 850, pedestalHeight: 18, pedestalMultiplier: 2 },
      { prizeId: 'golden_trophy', x: 96, z: 0.50, bodyRadius: 22, height: 50, rarity: 'legendary', baseScore: 460, pedestalHeight: 12, pedestalMultiplier: 2 }
    ];

    const wrappedDemoRing = {
      x: -96,
      y: getBoothSurfaceHeight(0.50) + 9.5,
      z: 0.50,
      innerRadius: 28,
      skinId: 'classic_gold',
      pitch: 0.04,
      roll: -0.06,
      spinPhase: 0.8,
      state: 'resting_caught'
    };

    for (const dt of demoTargets.sort((a, b) => b.z - a.z)) {
      const ringsOnThis = dt.prizeId === 'lucky_cat' ? [wrappedDemoRing] : [];
      drawStageTarget(ctx, dt, timeSec, ringsOnThis);
    }

    // 空中抛物线飞旋演示套圈
    const arcPhase = (timeSec * 0.78) % 1;
    const demoZ = 0.12 + arcPhase * 0.42;
    const demoX = 96 * arcPhase;
    const demoY = 28 + Math.sin(arcPhase * Math.PI) * 68;
    const demoRing = {
      x: demoX,
      y: demoY,
      z: demoZ,
      vx: 75,
      innerRadius: 28,
      skinId: store.profile.equippedSkin,
      pitch: -0.24 + arcPhase * 0.42,
      roll: 0.12,
      spinPhase: timeSec * 12,
      state: 'flying',
      trail: []
    };
    drawRing25D(ctx, demoRing, timeSec);

    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, false);

    // 主标题区
    const titleY = viewport.safeArea.top + 82;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText('AUTHENTIC NIGHT MARKET · 3D PHYSICS ARCADE', 225, titleY - 28);

    ctx.shadowColor = '#FF2A85';
    ctx.shadowBlur = 22;
    const titleGrad = ctx.createLinearGradient(85, titleY - 18, 365, titleY + 24);
    titleGrad.addColorStop(0, '#00F5D4');
    titleGrad.addColorStop(0.48, '#FFFFFF');
    titleGrad.addColorStop(0.75, '#FFD166');
    titleGrad.addColorStop(1, '#FF2A85');
    ctx.fillStyle = titleGrad;
    ctx.font = '900 41px sans-serif';
    ctx.fillText('霓虹套圈王', 225, titleY + 8);
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(242, 238, 255, 0.88)';
    ctx.font = '12.5px sans-serif';
    ctx.fillText('真实阶梯红毯摊 · 抖腕甩圈 · 挂脖落套 · 多维争霸榜', 225, titleY + 37);
    ctx.restore();

    // 底部玻璃拟态操作面板
    ctx.save();
    ctx.fillStyle = 'rgba(12, 10, 32, 0.84)';
    roundRectPath(ctx, 20, 500, 410, 276, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    const curLvl = store.profile.unlockedLevel;
    const lvlMeta = CAMPAIGN_LEVELS[curLvl - 1] || CAMPAIGN_LEVELS[0];

    this.drawNeonButton(ctx, {
      id: 'start_campaign',
      x: 38,
      y: 518,
      w: 374,
      h: 62,
      label: `🎯 立即闯关 · 第 ${curLvl} 关`,
      sublabel: `${lvlMeta.name}（${lvlMeta.mechanicTag}）`,
      primary: true,
      timeSec
    });

    this.drawNeonButton(ctx, {
      id: 'start_endless',
      x: 38,
      y: 590,
      w: 374,
      h: 52,
      label: '♾️ 无尽街机挑战',
      sublabel: `最高纪录 ${store.profile.endlessBestScore} 分 · 第 ${store.profile.endlessBestWave || 0} 波`,
      accent: '#FF2A85',
      timeSec
    });

    const navButtons = [
      { id: 'open_levels', label: '🗺️ 选关', sub: `${curLvl}/10 解锁`, color: '#00F5D4' },
      { id: 'open_leaderboard', label: '🏆 排行', sub: '三榜争霸', color: '#FFD166' },
      { id: 'open_shop', label: '💍 商店', sub: '皮肤/道具', color: '#FF2A85' },
      { id: 'open_codex', label: '📖 图鉴', sub: `${store.profile.unlockedAchievements.length}/8 成就`, color: '#9B5DE5' }
    ];

    navButtons.forEach((b, i) => {
      const bx = 38 + i * 95;
      this.drawNeonButton(ctx, {
        id: b.id,
        x: bx,
        y: 654,
        w: 89,
        h: 62,
        label: b.label,
        sublabel: b.sub,
        accent: b.color,
        timeSec
      });
    });

    // 底部操作微提示
    ctx.fillStyle = 'rgba(200, 210, 255, 0.65)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('支持触屏与鼠标拖拽 · 微信小游戏零改造无缝运行', 225, 748);
  }

  renderLevelsScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const headerY = viewport.safeArea.top + 62;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 24px sans-serif';
    ctx.fillText('夜市十关擂台地图', 225, headerY);
    ctx.fillStyle = '#00F5D4';
    ctx.font = '12px sans-serif';
    ctx.fillText('通关解锁后续擂台 · 剩余套圈额外结算 +60分/圈', 225, headerY + 22);

    const startY = headerY + 44;
    const cardW = 196;
    const cardH = 112;

    CAMPAIGN_LEVELS.forEach((lvl, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 22 + col * (cardW + 14);
      const y = startY + row * (cardH + 12);
      const unlocked = lvl.id <= store.profile.unlockedLevel;
      const rec = store.profile.levelRecords[String(lvl.id)] || { stars: 0, bestScore: 0 };
      const isBoss = lvl.id === 10;

      ctx.save();
      ctx.fillStyle = unlocked
        ? (isBoss ? 'rgba(48, 18, 58, 0.92)' : 'rgba(20, 18, 52, 0.9)')
        : 'rgba(14, 13, 30, 0.72)';
      roundRectPath(ctx, x, y, cardW, cardH, 14);
      ctx.fill();
      ctx.lineWidth = unlocked ? 1.6 : 1;
      ctx.strokeStyle = !unlocked
        ? 'rgba(255,255,255,0.14)'
        : isBoss
          ? '#FFD166'
          : rec.stars >= 3
            ? '#FFD166'
            : '#00F5D4';
      ctx.stroke();

      // 关卡号与标题
      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? (isBoss ? '#FFD166' : '#00F5D4') : '#6C7293';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`STAGE ${String(lvl.id).padStart(2, '0')} · ${lvl.mechanicTag}`, x + 12, y + 20);

      ctx.fillStyle = unlocked ? '#FFFFFF' : '#7E84A3';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(lvl.name, x + 12, y + 44);

      if (unlocked) {
        // 星级展示
        for (let s = 0; s < 3; s++) {
          ctx.fillStyle = s < rec.stars ? '#FFD166' : 'rgba(255,255,255,0.18)';
          ctx.font = '16px sans-serif';
          ctx.fillText('★', x + 12 + s * 20, y + 70);
        }
        ctx.fillStyle = 'rgba(220, 228, 255, 0.8)';
        ctx.font = '11px sans-serif';
        ctx.fillText(rec.bestScore > 0 ? `最高 ${rec.bestScore} 分` : `目标 ${lvl.starThresholds[0]} 分`, x + 12, y + 94);

        // 开玩小按钮标签
        ctx.fillStyle = isBoss ? '#FFD166' : '#00F5D4';
        roundRectPath(ctx, x + cardW - 58, y + cardH - 32, 46, 22, 7);
        ctx.fill();
        ctx.fillStyle = '#090818';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('挑战', x + cardW - 35, y + cardH - 17);

        this.addRegion(`play_level_${lvl.id}`, x, y, cardW, cardH, { levelId: lvl.id });
      } else {
        ctx.fillStyle = 'rgba(160, 170, 210, 0.55)';
        ctx.font = '12px sans-serif';
        ctx.fillText('🔒 通关前一关解锁', x + 12, y + 78);
      }

      ctx.restore();
    });
  }

  renderPlayingScene(ctx, game, timeSec) {
    const { state, store, effects, viewport } = game;
    const feverActive = state.feverTimer > 0;
    const hasConveyor = state.env.targets.some((t) => t.moveAmp > 0);

    drawNightMarketBackground(ctx, timeSec, effects, feverActive);
    drawMarketCanopyAndLights(ctx, timeSec, {
      wind: state.env.wind,
      topY: viewport.safeArea.top + 82
    });
    drawPerspectiveStage(ctx, timeSec, { feverActive, hasConveyor, wind: state.env.wind });
    effects.renderWindStreaks(ctx, state.env.wind);

    // 1. 瞄准抛物线预览光点与阶梯台面/底座落点光环（从当前手部持圈位置自然射出）
    let preview = null;
    if (state.aiming && state.aimParams && state.aimParams.valid) {
      const rq = computeReleaseQuality(state.chargeTimer);
      const handPose = game.getAimHandPose();
      preview = simulateTrajectory({
        aimX: state.aimParams.aimX,
        aimZ: state.aimParams.aimZ,
        startX: handPose.worldX,
        startY: handPose.worldY,
        wind: state.env.wind,
        isPerfect: rq.isPerfect,
        giantRing: state.activeItemFlags.giant_ring,
        magnetRing: state.activeItemFlags.magnet_ring,
        laserSight: state.activeItemFlags.laser_sight,
        feverActive,
        skinId: store.profile.equippedSkin,
        targets: state.env.targets
      });

      const fullLock = Boolean(state.activeItemFlags.laser_sight || feverActive);
      const land = preview.landingScreen;
      const ringRadiusPx = (28 * (state.activeItemFlags.giant_ring ? 1.45 : 1)) * land.scale * 1.08;

      // 贴合阶梯红毯或高台底座顶面的落点瞄准光环
      ctx.save();
      ctx.strokeStyle = rq.isPerfect ? '#FFD166' : (fullLock ? '#00F5D4' : '#FFE599');
      ctx.lineWidth = fullLock ? 2.6 : 1.9;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.ellipse(land.x, land.y, ringRadiusPx, ringRadiusPx * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = rq.isPerfect ? 'rgba(255,209,102,0.20)' : 'rgba(0,245,212,0.14)';
      ctx.fill();
      ctx.restore();
    }

    // 2. 建立「套圈-奖品」三维穿套归属映射（实现后半环在奖品后、前半环在奖品前的真实闭环遮挡）
    const overlappingMap = new Map();
    const standaloneRings = [];

    for (const r of state.activeRings) {
      let hostTarget = null;
      if (r.caughtTarget && !r.caughtTarget.captured) {
        hostTarget = r.caughtTarget;
      } else if (r.state === 'flying') {
        for (const t of state.env.targets) {
          if (t.captured) continue;
          const baseY = getTargetBaseY(t);
          const topY = baseY + (t.height || 38) + 10;
          const dist = Math.hypot(r.x - t.x, (r.z - t.z) * STAGE_BOUNDS.zWorldSpan);
          if (dist <= r.innerRadius + (t.bodyRadius || 18) * 0.72 && r.y >= baseY - 6 && r.y <= topY) {
            hostTarget = t;
            break;
          }
        }
      }

      if (hostTarget) {
        if (!overlappingMap.has(hostTarget)) overlappingMap.set(hostTarget, []);
        overlappingMap.get(hostTarget).push(r);
      } else {
        standaloneRings.push(r);
      }
    }

    // 按纵深 z 从远到近排序绘制所有奖品（含穿套中的前后半环）与独立飞行/弹跳套圈
    const renderQueue = [];
    for (const t of state.env.targets) {
      renderQueue.push({ kind: 'target', z: t.z, obj: t, rings: overlappingMap.get(t) || [] });
    }
    for (const r of standaloneRings) {
      renderQueue.push({ kind: 'ring', z: r.z, obj: r });
    }
    renderQueue.sort((a, b) => b.z - a.z);

    for (const item of renderQueue) {
      if (item.kind === 'target') {
        drawStageTarget(ctx, item.obj, timeSec, item.rings);
      } else {
        drawRing25D(ctx, item.obj, timeSec);
      }
    }

    // 3. 抛物线空中流光轨迹点
    if (preview) {
      const fullLock = Boolean(state.activeItemFlags.laser_sight || feverActive);
      const visibleCount = fullLock ? preview.points.length : Math.ceil(preview.points.length * 0.75);
      ctx.save();
      for (let i = 1; i < visibleCount; i++) {
        const pt = preview.points[i];
        const alpha = fullLock ? 0.85 : (1 - i / (visibleCount + 2)) * 0.82;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fullLock ? '#00F5D4' : '#FFE599';
        ctx.beginPath();
        ctx.arc(pt.screen.x, pt.screen.y, Math.max(2.0, 4.4 * pt.screen.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. 起投线右下角竹编套圈筐 + 第一人称右手握圈/跟手蓄力/抖腕出手/抽圈上膛
    drawBambooRingBasket(ctx, state.ringsLeft, store.profile.equippedSkin, timeSec);
    drawFirstPersonHandAndRing(ctx, game, timeSec);

    // 5. 局内顶部 HUD 信息栏
    this.renderGameplayHUD(ctx, game, timeSec);

    // 6. 底部三大主动道具栏
    this.renderActiveItemsBar(ctx, game);

    // 7. 结算弹窗遮罩（若本局已结束）
    if (state.settlement) {
      this.renderSettlementModal(ctx, game, timeSec);
    }
  }

  renderGameplayHUD(ctx, game, timeSec) {
    const { state, audio, viewport } = game;
    const topY = viewport.safeArea.top + 6;
    const feverActive = state.feverTimer > 0;

    // 返回按钮
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 12, topY, 42, 36, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,245,212,0.5)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('←', 33, topY + 18);
    this.addRegion('exit_stage', 12, topY, 42, 36, { label: '退出关卡' });

    // 关卡/波次与总分主面板
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 60, topY, 212, 42, 12);
    ctx.fill();
    ctx.strokeStyle = feverActive ? '#FF2A85' : 'rgba(0,245,212,0.4)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 11px sans-serif';
    const stageTitle = state.mode === 'endless'
      ? `♾️ 无尽模式 · 第 ${state.wave} 波`
      : `第 ${state.levelDef.id} 关 · ${state.levelDef.name}`;
    ctx.fillText(stageTitle, 72, topY + 13);

    ctx.fillStyle = '#FFD166';
    ctx.font = '900 17px sans-serif';
    ctx.fillText(`${state.score} 分`, 72, topY + 31);

    if (state.mode === 'campaign') {
      const nextStar = state.levelDef.starThresholds.find((t) => state.score < t) || state.levelDef.starThresholds[2];
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(225,232,255,0.75)';
      ctx.font = '10px sans-serif';
      ctx.fillText(`目标 ${nextStar}`, 262, topY + 31);
    }

    // 剩余套圈与倒计时面板
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 278, topY, 116, 42, 12);
    ctx.fill();
    ctx.strokeStyle = state.ringsLeft <= 2 ? '#FF3355' : 'rgba(255,209,102,0.5)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.ringsLeft <= 2 ? '#FF5C77' : '#FFD166';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`⭕ × ${state.ringsLeft}`, 336, state.timeLeft !== null ? topY + 14 : topY + 21);

    if (state.timeLeft !== null) {
      const urgent = state.timeLeft <= 10;
      ctx.fillStyle = urgent ? '#FF3355' : '#00F5D4';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`⏱ ${Math.ceil(state.timeLeft)}s`, 336, topY + 31);
    }

    // 静音按钮
    ctx.fillStyle = 'rgba(18, 15, 44, 0.88)';
    roundRectPath(ctx, 400, topY, 38, 36, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,245,212,0.4)';
    ctx.stroke();
    ctx.font = '15px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', 419, topY + 19);
    this.addRegion('toggle_mute', 400, topY, 38, 36, { label: '静音' });

    // 第二排状态条：FEVER 狂热能量槽 + 动态风速仪 + 连击火焰胶囊
    const barY = topY + 50;
    ctx.fillStyle = 'rgba(15, 13, 38, 0.86)';
    roundRectPath(ctx, 12, barY, 206, 26, 9);
    ctx.fill();

    const feverRatio = feverActive ? (state.feverTimer / 10) : (state.feverGauge / 100);
    const fillW = Math.max(0, Math.min(200, 200 * feverRatio));
    if (fillW > 0) {
      const fg = ctx.createLinearGradient(15, barY, 215, barY);
      fg.addColorStop(0, '#00F5D4');
      fg.addColorStop(0.5, '#FF2A85');
      fg.addColorStop(1, '#FFD166');
      ctx.fillStyle = fg;
      roundRectPath(ctx, 15, barY + 3, fillW, 20, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      feverActive ? `⚡ FEVER 狂热 2.0X (${state.feverTimer.toFixed(1)}s)` : `⚡ 狂热能量 ${Math.round(state.feverGauge)}%`,
      115,
      barY + 13
    );

    // 风向风速仪 HUD
    ctx.fillStyle = 'rgba(15, 13, 38, 0.86)';
    roundRectPath(ctx, 226, barY, 118, 26, 9);
    ctx.fill();
    const windVal = state.env.wind;
    const windLocked = state.activeItemFlags.laser_sight || feverActive;
    ctx.fillStyle = windLocked ? '#00F5D4' : (Math.abs(windVal) < 0.08 ? '#B8C2E0' : '#FFD166');
    ctx.font = 'bold 11px sans-serif';
    const windLabel = windLocked
      ? '⌖ 定风锁点中'
      : Math.abs(windVal) < 0.08
        ? '🌬 无风平稳'
        : `🌬 横风 ${windVal > 0 ? '→' : '←'} ${Math.abs(windVal).toFixed(1)}`;
    ctx.fillText(windLabel, 285, barY + 13);

    // 连击胶囊
    if (state.combo >= 2) {
      const pulse = 1 + 0.06 * Math.sin(timeSec * 10);
      ctx.save();
      ctx.translate(396, barY + 13);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(255, 42, 133, 0.92)';
      roundRectPath(ctx, -44, -13, 88, 26, 9);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.font = '900 11px sans-serif';
      ctx.fillText(`🔥 ${state.combo}连击`, 0, 0);
      ctx.restore();
    }
  }

  renderActiveItemsBar(ctx, game) {
    const { state, store } = game;
    const y = 720;
    const cardW = 132;
    const cardH = 62;

    ITEM_LIST.forEach((item, idx) => {
      const x = 14 + idx * (cardW + 13);
      const count = store.profile.items[item.id] || 0;
      const active = Boolean(state.activeItemFlags[item.id]);

      ctx.save();
      ctx.fillStyle = active ? 'rgba(0, 245, 212, 0.22)' : 'rgba(16, 14, 42, 0.9)';
      roundRectPath(ctx, x, y, cardW, cardH, 12);
      ctx.fill();
      ctx.lineWidth = active ? 2.2 : 1.2;
      ctx.strokeStyle = active ? item.color : 'rgba(255, 255, 255, 0.18)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = item.color;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${item.icon} ${item.shortName}`, x + 10, y + 20);

      ctx.textAlign = 'right';
      ctx.fillStyle = count > 0 ? '#FFFFFF' : '#FFD166';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(active ? '已激活' : (count > 0 ? `×${count}` : `🪙${item.cost}`), x + cardW - 10, y + 20);

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(210, 220, 255, 0.72)';
      ctx.font = '10px sans-serif';
      const shortHint = item.id === 'giant_ring'
        ? '内径+45% 双雕利器'
        : item.id === 'magnet_ring'
          ? '自动磁吸高分大奖'
          : '免疫横风 激光锁点';
      ctx.fillText(shortHint, x + 10, y + 44);
      ctx.restore();

      if (!state.settlement) {
        this.addRegion(`use_item_${item.id}`, x, y, cardW, cardH, { itemId: item.id });
      }
    });
  }

  renderSettlementModal(ctx, game, timeSec) {
    const { state } = game;
    const s = state.settlement;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 5, 18, 0.80)';
    ctx.fillRect(0, 0, 450, 800);

    ctx.fillStyle = '#151236';
    roundRectPath(ctx, 34, 175, 382, 430, 22);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = s.passed ? '#FFD166' : '#FF2A85';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = s.passed ? '#FFD166' : '#FF5C77';
    ctx.font = '900 28px sans-serif';
    const headline = state.mode === 'endless'
      ? '无尽街机战报'
      : (s.passed ? '🎉 恭喜闯关成功!' : '💡 差一点就过关啦');
    ctx.fillText(headline, 225, 222);

    if (state.mode === 'campaign') {
      for (let i = 0; i < 3; i++) {
        const lit = i < s.stars;
        ctx.font = '38px sans-serif';
        ctx.fillStyle = lit ? '#FFD166' : 'rgba(255,255,255,0.16)';
        ctx.fillText('★', 165 + i * 60, 275);
      }
    } else {
      ctx.fillStyle = '#00F5D4';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`成功挺进第 ${state.wave} 波夜市挑战`, 225, 272);
    }

    // 战绩明细框
    ctx.fillStyle = 'rgba(9, 8, 24, 0.65)';
    roundRectPath(ctx, 58, 308, 334, 152, 14);
    ctx.fill();

    const rows = state.mode === 'campaign'
      ? [
          ['局内套圈得分', `${s.baseScore} 分`],
          ['剩余套圈奖励', `+${s.ringBonus} 分`],
          ['最终结算总分', `${s.finalScore} 分`],
          ['本局获得霓虹币', `+🪙 ${s.coinsEarned}`]
        ]
      : [
          ['本局最终总分', `${s.finalScore} 分`],
          ['闯过最高波次', `第 ${state.wave} 波`],
          ['本局最高连击', `${state.bestSessionCombo} 连击`],
          ['本局获得霓虹币', `+🪙 ${s.coinsEarned}`]
        ];

    rows.forEach(([k, v], idx) => {
      const ry = 334 + idx * 32;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(220, 228, 255, 0.8)';
      ctx.font = '13px sans-serif';
      ctx.fillText(k, 78, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = idx === 2 ? '#00F5D4' : '#FFD166';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(v, 372, ry);
    });
    ctx.restore();

    // 底部操作按钮
    this.drawNeonButton(ctx, {
      id: 'settlement_retry',
      x: 58,
      y: 482,
      w: 158,
      h: 48,
      label: '🔄 再战一局',
      accent: '#00F5D4',
      timeSec
    });

    if (state.mode === 'campaign' && s.passed && state.levelDef.id < 10) {
      this.drawNeonButton(ctx, {
        id: 'settlement_next',
        x: 234,
        y: 482,
        w: 158,
        h: 48,
        label: '▶ 下一关',
        primary: true,
        timeSec
      });
    } else {
      this.drawNeonButton(ctx, {
        id: 'open_leaderboard',
        x: 234,
        y: 482,
        w: 158,
        h: 48,
        label: '🏆 查看排名',
        primary: true,
        timeSec
      });
    }

    this.drawNeonButton(ctx, {
      id: 'back_home',
      x: 58,
      y: 542,
      w: 334,
      h: 42,
      label: '返回霓虹大厅',
      accent: 'rgba(255,255,255,0.35)',
      timeSec
    });
  }

  renderLeaderboardScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState, adapter } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const topY = viewport.safeArea.top + 56;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 23px sans-serif';
    ctx.fillText('🏆 赛博夜市风云排行榜', 225, topY);

    // 三栏切换 Tab
    const tabs = [
      { id: 'campaign', label: '闯关总分榜' },
      { id: 'endless', label: '无尽极限榜' },
      { id: 'stars', label: '全关星级榜' }
    ];
    const activeTab = uiState.leaderboardTab || 'campaign';
    tabs.forEach((t, idx) => {
      const tx = 20 + idx * 138;
      const ty = topY + 22;
      const selected = activeTab === t.id;
      ctx.fillStyle = selected ? '#00F5D4' : 'rgba(22, 18, 54, 0.88)';
      roundRectPath(ctx, tx, ty, 132, 36, 10);
      ctx.fill();
      if (!selected) {
        ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
        ctx.stroke();
      }
      ctx.fillStyle = selected ? '#090818' : '#E0E6FF';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, tx + 66, ty + 18);
      this.addRegion(`lb_tab_${t.id}`, tx, ty, 132, 36, { tab: t.id });
    });

    const board = store.getLeaderboard(activeTab);
    const me = board.find((e) => e.isPlayer);

    // 玩家个人名片与自定义改名区
    const cardY = topY + 68;
    ctx.fillStyle = 'rgba(30, 22, 72, 0.94)';
    roundRectPath(ctx, 20, cardY, 410, 66, 14);
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`我的排名：第 ${me.rank} 名 · ${store.profile.nickname}`, 34, cardY + 23);

    const valUnit = activeTab === 'stars' ? `★ ${me.value} 星` : `${me.value} 分`;
    const promoTxt = me.promotion > 0 ? `  ↑ 晋升 ${me.promotion} 名!` : '  冲击更高名次!';
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`当前成绩：${valUnit}${promoTxt}`, 34, cardY + 46);

    // 改名与随机称号按钮
    this.drawNeonButton(ctx, {
      id: 'edit_nickname',
      x: 280,
      y: cardY + 14,
      w: 68,
      h: 38,
      label: '✎ 改名',
      accent: '#00F5D4',
      timeSec
    });
    this.drawNeonButton(ctx, {
      id: 'cycle_nickname',
      x: 354,
      y: cardY + 14,
      w: 66,
      h: 38,
      label: '🎲 称号',
      accent: '#FF2A85',
      timeSec
    });

    // 榜单列表（展示前 11 名完整街机竞争席位）
    const listStartY = cardY + 78;
    const rowH = 44;
    board.slice(0, 11).forEach((entry, i) => {
      const ry = listStartY + i * (rowH + 5);
      if (ry + rowH > 786) return;

      ctx.save();
      ctx.fillStyle = entry.isPlayer
        ? 'rgba(0, 245, 212, 0.20)'
        : i < 3
          ? 'rgba(38, 28, 76, 0.88)'
          : 'rgba(16, 14, 40, 0.82)';
      roundRectPath(ctx, 20, ry, 410, rowH, 10);
      ctx.fill();
      if (entry.isPlayer || i < 3) {
        ctx.strokeStyle = entry.isPlayer ? '#00F5D4' : (i === 0 ? '#FFD166' : i === 1 ? '#E0FBFC' : '#FF9F1C');
        ctx.lineWidth = entry.isPlayer ? 1.8 : 1.1;
        ctx.stroke();
      }

      // 名次徽标
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px sans-serif';
      const medal = entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`;
      ctx.fillStyle = entry.rank <= 3 ? '#FFD166' : '#B8C2E0';
      ctx.fillText(medal, 46, ry + 22);

      // 选手名称与头衔
      ctx.textAlign = 'left';
      ctx.fillStyle = entry.isPlayer ? '#00F5D4' : '#FFFFFF';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(entry.nickname, 74, ry + 18);

      ctx.fillStyle = 'rgba(200, 210, 255, 0.65)';
      ctx.font = '10px sans-serif';
      ctx.fillText(entry.tag, 74, ry + 34);

      if (entry.isPlayer && entry.promotion > 0) {
        ctx.fillStyle = '#FFD166';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(`↑+${entry.promotion}`, 215, ry + 23);
      }

      // 分数/星级
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFD166';
      ctx.font = '900 15px sans-serif';
      ctx.fillText(activeTab === 'stars' ? `★ ${entry.value}` : `${entry.value}`, 414, ry + 23);
      ctx.restore();
    });

    // 若运行于微信小游戏环境且存在开放数据域画布，同步状态提示
    if (adapter && adapter.platform === 'wx') {
      adapter.postOpenDataMessage({ type: 'RENDER_FRIENDS', tab: activeTab });
    }
  }

  renderShopScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const topY = viewport.safeArea.top + 56;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px sans-serif';
    ctx.fillText('💍 霓虹套圈工坊 & 道具店', 225, topY);

    // 5 款套圈皮肤卡片列表
    let curY = topY + 24;
    RING_SKINS.forEach((skin) => {
      const unlocked = store.profile.unlockedSkins.includes(skin.id);
      const equipped = store.profile.equippedSkin === skin.id;

      ctx.save();
      ctx.fillStyle = equipped ? 'rgba(0, 245, 212, 0.16)' : 'rgba(18, 15, 44, 0.88)';
      roundRectPath(ctx, 20, curY, 410, 74, 14);
      ctx.fill();
      ctx.strokeStyle = equipped ? '#00F5D4' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = equipped ? 2 : 1;
      ctx.stroke();

      // 左侧实时动态光环预览
      ctx.shadowColor = skin.glowColor;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = skin.outerColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(58, curY + 37, 24, 13, Math.sin(timeSec * 2) * 0.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = 'left';
      ctx.fillStyle = skin.outerColor;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(skin.name, 98, curY + 25);

      ctx.fillStyle = 'rgba(220, 228, 255, 0.78)';
      ctx.font = '11px sans-serif';
      ctx.fillText(skin.desc.slice(0, 21), 98, curY + 48);

      const btnLabel = equipped
        ? '已装备'
        : unlocked
          ? '装备'
          : skin.minStars > 0 && store.getTotalStars() >= skin.minStars
            ? '免费领取'
            : `🪙 ${skin.cost}`;

      this.drawNeonButton(ctx, {
        id: `skin_action_${skin.id}`,
        x: 326,
        y: curY + 18,
        w: 90,
        h: 38,
        label: btnLabel,
        primary: !equipped && unlocked,
        accent: equipped ? '#00F5D4' : '#FFD166',
        timeSec
      });
      ctx.restore();

      curY += 84;
    });

    // 底部三大主动道具快捷补货区
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⚡ 局内主动道具补给（点击购买 +1）', 22, curY + 14);

    const itemY = curY + 28;
    ITEM_LIST.forEach((item, idx) => {
      const ix = 20 + idx * 139;
      const count = store.profile.items[item.id] || 0;
      this.drawNeonButton(ctx, {
        id: `buy_item_${item.id}`,
        x: ix,
        y: itemY,
        w: 132,
        h: 66,
        label: `${item.icon} ${item.shortName} (×${count})`,
        sublabel: `购买 +1 · 🪙${item.cost}`,
        accent: item.color,
        timeSec
      });
    });
  }

  renderCodexScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false);
    this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

    const topY = viewport.safeArea.top + 54;
    const subTab = uiState.codexTab || 'prizes';

    // 双栏切换：奖品图鉴 / 成就徽章
    const tabs = [
      { id: 'prizes', label: `📖 奖品图鉴 (${Object.keys(store.profile.prizeCounts).length}/${PRIZE_LIST.length})` },
      { id: 'achievements', label: `🏅 成就徽章 (${store.profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})` }
    ];
    tabs.forEach((t, i) => {
      const tx = 20 + i * 208;
      const selected = subTab === t.id;
      ctx.fillStyle = selected ? '#00F5D4' : 'rgba(22, 18, 54, 0.88)';
      roundRectPath(ctx, tx, topY, 202, 38, 11);
      ctx.fill();
      ctx.fillStyle = selected ? '#090818' : '#E0E6FF';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, tx + 101, topY + 19);
      this.addRegion(`codex_tab_${t.id}`, tx, topY, 202, 38, { tab: t.id });
    });

    if (subTab === 'prizes') {
      const selectedPrize = PRIZE_LIST.find((p) => p.id === uiState.selectedPrizeId) || PRIZE_LIST[0];
      const gridY = topY + 52;
      const cellW = 96;
      const cellH = 98;

      PRIZE_LIST.forEach((prize, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const x = 20 + col * (cellW + 8.5);
        const y = gridY + row * (cellH + 8);
        const count = store.profile.prizeCounts[prize.id] || 0;
        const isSelected = selectedPrize.id === prize.id;

        ctx.save();
        ctx.fillStyle = isSelected ? 'rgba(0, 245, 212, 0.18)' : 'rgba(18, 15, 44, 0.86)';
        roundRectPath(ctx, x, y, cellW, cellH, 12);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#00F5D4' : (count > 0 ? 'rgba(255,209,102,0.45)' : 'rgba(255,255,255,0.12)');
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.stroke();

        ctx.globalAlpha = count > 0 || prize.isHazard ? 1 : 0.42;
        drawPrizeArtwork(ctx, prize.id, x + cellW * 0.5, y + 58, 0.78, timeSec, { static: count === 0 });
        ctx.globalAlpha = 1;

        ctx.textAlign = 'center';
        ctx.fillStyle = count > 0 ? '#FFFFFF' : '#8E96B8';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(prize.name.replace('终极Boss·', ''), x + cellW * 0.5, y + 76);

        ctx.fillStyle = prize.isHazard ? '#FF5C77' : '#FFD166';
        ctx.font = '10px sans-serif';
        ctx.fillText(count > 0 ? `捕获 ×${count}` : `${prize.rarityLabel}`, x + cellW * 0.5, y + 90);
        ctx.restore();

        this.addRegion(`select_prize_${prize.id}`, x, y, cellW, cellH, { prizeId: prize.id });
      });

      // 底部选中奖品详情卡
      const detailY = 668;
      ctx.fillStyle = 'rgba(22, 18, 56, 0.94)';
      roundRectPath(ctx, 20, detailY, 410, 110, 14);
      ctx.fill();
      ctx.strokeStyle = '#00F5D4';
      ctx.stroke();

      drawPrizeArtwork(ctx, selectedPrize.id, 66, detailY + 78, 1.05, timeSec);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFD166';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${selectedPrize.name} [${selectedPrize.rarityLabel}]`, 114, detailY + 28);
      ctx.fillStyle = '#00F5D4';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(
        `基础分值：${selectedPrize.baseScore > 0 ? '+' : ''}${selectedPrize.baseScore} 分 · 已捕获 ${store.profile.prizeCounts[selectedPrize.id] || 0} 次`,
        114,
        detailY + 50
      );
      ctx.fillStyle = '#E0E6FF';
      ctx.font = '11px sans-serif';
      ctx.fillText(selectedPrize.desc.slice(0, 26), 114, detailY + 72);
      if (selectedPrize.desc.length > 26) {
        ctx.fillText(selectedPrize.desc.slice(26), 114, detailY + 90);
      }
    } else {
      // 8 枚成就徽章列表
      let ay = topY + 52;
      ACHIEVEMENTS.forEach((ach) => {
        const done = store.profile.unlockedAchievements.includes(ach.id);
        ctx.save();
        ctx.fillStyle = done ? 'rgba(0, 245, 212, 0.15)' : 'rgba(18, 15, 44, 0.85)';
        roundRectPath(ctx, 20, ay, 410, 68, 13);
        ctx.fill();
        ctx.strokeStyle = done ? '#FFD166' : 'rgba(255,255,255,0.14)';
        ctx.stroke();

        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ach.icon, 54, ay + 36);

        ctx.textAlign = 'left';
        ctx.fillStyle = done ? '#FFD166' : '#FFFFFF';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(ach.name, 86, ay + 24);

        ctx.fillStyle = 'rgba(220, 228, 255, 0.78)';
        ctx.font = '11px sans-serif';
        ctx.fillText(ach.desc, 86, ay + 46);

        ctx.textAlign = 'right';
        ctx.fillStyle = done ? '#00F5D4' : '#FFD166';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(done ? '✓ 已达成' : `+🪙${ach.rewardCoins}`, 414, ay + 35);
        ctx.restore();

        ay += 76;
      });
    }
  }
}
