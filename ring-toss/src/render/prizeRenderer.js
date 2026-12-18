import {
  projectWorldToScreen,
  getBoothSurfaceHeight,
  getTargetBaseY
} from '../core/physics.js';
import { getSkinById } from '../data/skins.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawPedestal(ctx, target, timeSec) {
  const stepY = getBoothSurfaceHeight(target.z);
  const baseY = getTargetBaseY(target);
  const baseProj = projectWorldToScreen(target.x, stepY, target.z);
  const topProj = projectWorldToScreen(target.x, baseY, target.z);
  const s = topProj.scale;
  const rx = (target.bodyRadius + 9) * s;
  const ry = rx * 0.42;
  const isDouble = (target.pedestalMultiplier || 1) >= 2;
  const isBoss = Boolean(target.isBoss);
  const hasPillar = (target.pedestalHeight || 0) > 1;

  ctx.save();

  // 1. 贴合红毯台面的真实椭圆接触暗影 (Contact Shadow)
  const shadowRx = rx * (hasPillar ? 1.28 : 1.12);
  const shadowRy = ry * (hasPillar ? 1.28 : 1.12);
  const contactGrad = ctx.createRadialGradient(
    baseProj.x,
    baseProj.y + 2 * s,
    1,
    baseProj.x,
    baseProj.y + 2 * s,
    shadowRx
  );
  contactGrad.addColorStop(0, 'rgba(8, 2, 6, 0.65)');
  contactGrad.addColorStop(0.62, 'rgba(12, 4, 8, 0.34)');
  contactGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = contactGrad;
  ctx.beginPath();
  ctx.ellipse(baseProj.x, baseProj.y + 2 * s, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // 稀有或危险底座微光点缀
  if (target.isHazard || isDouble || isBoss) {
    const glowGrad = ctx.createRadialGradient(baseProj.x, baseProj.y + 1, 2, baseProj.x, baseProj.y + 1, rx * 1.38);
    if (target.isHazard) {
      glowGrad.addColorStop(0, 'rgba(255, 51, 85, 0.34)');
    } else {
      glowGrad.addColorStop(0, 'rgba(255, 209, 102, 0.36)');
    }
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.ellipse(baseProj.x, baseProj.y + 1, rx * 1.35, ry * 1.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 实体木质/鎏金圆柱底座（高低错落展台）
  if (hasPillar) {
    const pillarGrad = ctx.createLinearGradient(topProj.x - rx, topProj.y, topProj.x + rx, baseProj.y);
    if (isDouble) {
      pillarGrad.addColorStop(0, '#5C3D06');
      pillarGrad.addColorStop(0.35, '#F4C95D');
      pillarGrad.addColorStop(0.65, '#C98A24');
      pillarGrad.addColorStop(1, '#4A2F04');
    } else {
      // 红木漆面立柱质感
      pillarGrad.addColorStop(0, '#2B1410');
      pillarGrad.addColorStop(0.35, '#6E3826');
      pillarGrad.addColorStop(0.7, '#4A2218');
      pillarGrad.addColorStop(1, '#220E0B');
    }
    ctx.fillStyle = pillarGrad;
    ctx.beginPath();
    ctx.moveTo(topProj.x - rx * 0.88, topProj.y);
    ctx.lineTo(topProj.x + rx * 0.88, topProj.y);
    ctx.lineTo(baseProj.x + rx * 0.92, baseProj.y);
    ctx.lineTo(baseProj.x - rx * 0.92, baseProj.y);
    ctx.closePath();
    ctx.fill();

    // 底部铜包边圆弧
    ctx.beginPath();
    ctx.ellipse(baseProj.x, baseProj.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI);
    ctx.strokeStyle = isDouble ? '#FFE599' : '#D49B54';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
  }

  // 3. 奖品托盘顶面（稳固承托实物奖品）
  ctx.beginPath();
  ctx.ellipse(topProj.x, topProj.y, rx * 0.90, ry * 0.90, 0, 0, Math.PI * 2);
  const topGrad = ctx.createRadialGradient(topProj.x - rx * 0.2, topProj.y - ry * 0.2, 1, topProj.x, topProj.y, rx);
  if (target.isHazard) {
    topGrad.addColorStop(0, '#591122');
    topGrad.addColorStop(1, '#2B0812');
  } else if (isDouble) {
    topGrad.addColorStop(0, '#FFF3B0');
    topGrad.addColorStop(0.55, '#FFD166');
    topGrad.addColorStop(1, '#9E6800');
  } else if (hasPillar) {
    topGrad.addColorStop(0, '#7C422D');
    topGrad.addColorStop(1, '#3B1B12');
  } else {
    // 平放于红毯上的精致乌木小底座垫片
    topGrad.addColorStop(0, '#3D1E24');
    topGrad.addColorStop(1, '#210D12');
  }
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.lineWidth = (isDouble ? 2.0 : 1.3) * s;
  ctx.strokeStyle = target.isHazard
    ? '#FF3355'
    : isDouble
      ? '#FFF3B0'
      : `rgba(233, 196, 106, ${0.55 + 0.2 * Math.sin(timeSec * 2.5 + target.x)})`;
  ctx.stroke();

  // 2X 流金铭牌
  if (isDouble) {
    ctx.fillStyle = '#1B0E06';
    drawRoundedRect(ctx, topProj.x - 13 * s, topProj.y + 2 * s, 26 * s, 12 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.font = `bold ${Math.max(8, Math.round(9.5 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2X', topProj.x, topProj.y + 8.5 * s);
  }

  ctx.restore();
  return topProj;
}

/**
 * 绘制单个奖品的立体矢量造型（实物奖品稳立于底座，仅能量星保留悬浮脉动）
 */
export function drawPrizeArtwork(ctx, prizeId, cx, cy, scale = 1, timeSec = 0, options = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 仅悬浮能量星体微浮，所有实物摆件稳稳立于台面/托盘
  const isFloatingCore = prizeId === 'energy_star';
  const bob = options.static || !isFloatingCore
    ? 0
    : Math.sin(timeSec * 3.2 + (options.phase || 0)) * 2.4;

  // 奖品底部贴合托盘的细微接触暗影
  ctx.fillStyle = 'rgba(6, 2, 5, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, -1, 13, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);

  switch (prizeId) {
    case 'rubber_duck': {
      // 身体
      const bodyG = ctx.createRadialGradient(-5, -14, 3, 0, -12, 20);
      bodyG.addColorStop(0, '#FFF78A');
      bodyG.addColorStop(0.55, '#FFD60A');
      bodyG.addColorStop(1, '#D49B00');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, -10, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // 头部
      ctx.beginPath();
      ctx.arc(0, -25, 11.5, 0, Math.PI * 2);
      ctx.fill();
      // 鸭嘴
      ctx.fillStyle = '#FF6B35';
      ctx.beginPath();
      ctx.ellipse(0, -22, 6.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // 赛博霓虹护目镜
      ctx.fillStyle = '#090818';
      drawRoundedRect(ctx, -10, -30, 20, 6.5, 3);
      ctx.fill();
      ctx.fillStyle = '#00F5D4';
      drawRoundedRect(ctx, -8.5, -28.8, 17, 4, 2);
      ctx.fill();
      break;
    }

    case 'neon_cola': {
      const canG = ctx.createLinearGradient(-11, -36, 11, -2);
      canG.addColorStop(0, '#FF2A85');
      canG.addColorStop(0.5, '#FF65A3');
      canG.addColorStop(1, '#9E0B4B');
      ctx.fillStyle = canG;
      drawRoundedRect(ctx, -11, -36, 22, 34, 5);
      ctx.fill();
      // 顶部银盖
      ctx.fillStyle = '#E0FBFC';
      ctx.beginPath();
      ctx.ellipse(0, -36, 10, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 霓虹闪电腰带
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-9, -16);
      ctx.lineTo(0, -23);
      ctx.lineTo(0, -17);
      ctx.lineTo(9, -24);
      ctx.stroke();
      break;
    }

    case 'lucky_cat': {
      // 猫身
      ctx.fillStyle = '#FFF8EE';
      ctx.beginPath();
      ctx.ellipse(0, -13, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // 猫头与双耳
      ctx.beginPath();
      ctx.moveTo(-11, -28);
      ctx.lineTo(-13, -39);
      ctx.lineTo(-4, -33);
      ctx.lineTo(4, -33);
      ctx.lineTo(13, -39);
      ctx.lineTo(11, -28);
      ctx.closePath();
      ctx.fillStyle = '#FF2A85';
      ctx.fill();
      ctx.fillStyle = '#FFF8EE';
      ctx.beginPath();
      ctx.arc(0, -26, 12, 0, Math.PI * 2);
      ctx.fill();
      // 挥动招财爪
      const wave = Math.sin(timeSec * 6) * 3;
      ctx.fillStyle = '#FFF8EE';
      ctx.beginPath();
      ctx.ellipse(-14, -22 + wave, 4.5, 7.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // 金项圈与金币
      ctx.fillStyle = '#FF2A85';
      drawRoundedRect(ctx, -10, -17, 20, 3.5, 2);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.ellipse(0, -10, 6, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 笑眼
      ctx.strokeStyle = '#1E1B3A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-4.5, -27, 2.5, Math.PI, 0);
      ctx.moveTo(2, -27);
      ctx.arc(4.5, -27, 2.5, Math.PI, 0);
      ctx.stroke();
      break;
    }

    case 'astronaut': {
      // 喷气背包光焰
      ctx.fillStyle = 'rgba(0, 245, 212, 0.7)';
      ctx.beginPath();
      ctx.ellipse(-10, -4, 4, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(10, -4, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // 宇航服身体
      ctx.fillStyle = '#E6F4F8';
      drawRoundedRect(ctx, -12, -22, 24, 20, 7);
      ctx.fill();
      ctx.fillStyle = '#9B5DE5';
      drawRoundedRect(ctx, -7, -17, 14, 8, 3);
      ctx.fill();
      // 头盔与镀金面罩
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -31, 13, 0, Math.PI * 2);
      ctx.fill();
      const visorG = ctx.createLinearGradient(-9, -37, 9, -25);
      visorG.addColorStop(0, '#FFD166');
      visorG.addColorStop(0.5, '#FF7B00');
      visorG.addColorStop(1, '#5A189A');
      ctx.fillStyle = visorG;
      drawRoundedRect(ctx, -9.5, -36.5, 19, 11, 5.5);
      ctx.fill();
      break;
    }

    case 'crystal_orb': {
      // 底座
      ctx.fillStyle = '#3C096C';
      drawRoundedRect(ctx, -12, -8, 24, 8, 3);
      ctx.fill();
      // 球体
      const orbG = ctx.createRadialGradient(-5, -26, 2, 0, -22, 16);
      orbG.addColorStop(0, '#FFFFFF');
      orbG.addColorStop(0.35, '#72EFDD');
      orbG.addColorStop(0.75, '#7B2CBF');
      orbG.addColorStop(1, '#240046');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(0, -22, 15.5, 0, Math.PI * 2);
      ctx.fill();
      // 内部旋转星芒
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(timeSec * 1.8);
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 7.5 : 2.8;
        const a = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'retro_handheld': {
      const caseG = ctx.createLinearGradient(-14, -42, 14, -2);
      caseG.addColorStop(0, '#9D4EDD');
      caseG.addColorStop(1, '#3C096C');
      ctx.fillStyle = caseG;
      drawRoundedRect(ctx, -14, -42, 28, 40, 5);
      ctx.fill();
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 发光屏幕
      ctx.fillStyle = '#090818';
      drawRoundedRect(ctx, -10.5, -38, 21, 16, 2.5);
      ctx.fill();
      ctx.fillStyle = '#00F5D4';
      ctx.fillRect(-7, -33, 5, 5);
      ctx.fillStyle = '#FF2A85';
      ctx.fillRect(1, -30, 6, 4);
      // 十字键与 AB 键
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(-9, -15, 6, 2);
      ctx.fillRect(-7, -17, 2, 6);
      ctx.fillStyle = '#FF2A85';
      ctx.beginPath();
      ctx.arc(5, -14, 2.2, 0, Math.PI * 2);
      ctx.arc(9, -16, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_lantern': {
      // 流苏
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 2);
      ctx.moveTo(-4, -10);
      ctx.lineTo(-5, 0);
      ctx.moveTo(4, -10);
      ctx.lineTo(5, 0);
      ctx.stroke();
      // 灯笼主体
      const lanG = ctx.createRadialGradient(0, -25, 2, 0, -25, 17);
      lanG.addColorStop(0, '#FFF3B0');
      lanG.addColorStop(0.45, '#FF2A85');
      lanG.addColorStop(1, '#7A003C');
      ctx.fillStyle = lanG;
      ctx.beginPath();
      ctx.ellipse(0, -25, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // 金色上下盖
      ctx.fillStyle = '#FFD166';
      drawRoundedRect(ctx, -8, -41, 16, 4, 1.5);
      ctx.fill();
      drawRoundedRect(ctx, -8, -13, 16, 4, 1.5);
      ctx.fill();
      break;
    }

    case 'golden_trophy': {
      const goldG = ctx.createLinearGradient(-14, -46, 14, -4);
      goldG.addColorStop(0, '#FFF8D6');
      goldG.addColorStop(0.45, '#FFD166');
      goldG.addColorStop(1, '#B67B00');
      // 双耳把手
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-11, -33, 6, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11, -33, 6, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // 杯身与底座
      ctx.fillStyle = goldG;
      ctx.beginPath();
      ctx.moveTo(-13, -44);
      ctx.lineTo(13, -44);
      ctx.quadraticCurveTo(11, -20, 0, -18);
      ctx.quadraticCurveTo(-11, -20, -13, -44);
      ctx.fill();
      ctx.fillRect(-3.5, -19, 7, 11);
      drawRoundedRect(ctx, -11, -9, 22, 7, 2.5);
      ctx.fill();
      // 皇冠星徽
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -34, 3.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mystery_box': {
      const boxG = ctx.createLinearGradient(-15, -34, 15, -2);
      boxG.addColorStop(0, '#9B5DE5');
      boxG.addColorStop(0.5, '#F72585');
      boxG.addColorStop(1, '#3A0CA3');
      ctx.fillStyle = boxG;
      drawRoundedRect(ctx, -15, -34, 30, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, -18);
      break;
    }

    case 'hourglass': {
      ctx.fillStyle = '#FFD166';
      drawRoundedRect(ctx, -11, -40, 22, 4, 2);
      ctx.fill();
      drawRoundedRect(ctx, -11, -5, 22, 4, 2);
      ctx.fill();
      const glassG = ctx.createLinearGradient(0, -36, 0, -5);
      glassG.addColorStop(0, '#00F5D4');
      glassG.addColorStop(0.5, '#FFFFFF');
      glassG.addColorStop(1, '#00BBF9');
      ctx.fillStyle = glassG;
      ctx.beginPath();
      ctx.moveTo(-9, -36);
      ctx.lineTo(9, -36);
      ctx.lineTo(2, -20.5);
      ctx.lineTo(9, -5);
      ctx.lineTo(-9, -5);
      ctx.lineTo(-2, -20.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'energy_star': {
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(Math.sin(timeSec * 3) * 0.2);
      const starG = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      starG.addColorStop(0, '#FFFFFF');
      starG.addColorStop(0.45, '#00F5D4');
      starG.addColorStop(1, '#FF2A85');
      ctx.fillStyle = starG;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 17 : 7.5;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'bomb_peg': {
      // 警示柱
      ctx.fillStyle = '#2B0914';
      drawRoundedRect(ctx, -11, -32, 22, 29, 5);
      ctx.fill();
      ctx.strokeStyle = '#FF3355';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 电击球顶
      const spark = 1 + 0.15 * Math.sin(timeSec * 16);
      ctx.fillStyle = '#FFE600';
      ctx.beginPath();
      ctx.arc(0, -34, 6.5 * spark, 0, Math.PI * 2);
      ctx.fill();
      // 闪电危险符号
      ctx.fillStyle = '#FFE600';
      ctx.beginPath();
      ctx.moveTo(2, -26);
      ctx.lineTo(-5, -16);
      ctx.lineTo(0, -16);
      ctx.lineTo(-2, -7);
      ctx.lineTo(5, -18);
      ctx.lineTo(0, -18);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'cyber_dragon': {
      // 盘龙神环光轮
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -32, 22, 0, Math.PI * 2);
      ctx.stroke();

      // 盘曲金青龙躯
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.bezierCurveTo(-22, -22, 18, -22, 12, -36);
      ctx.bezierCurveTo(8, -46, -8, -46, 0, -52);
      ctx.stroke();

      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 龙头与金角
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -48, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FF2A85';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-5, -55);
      ctx.lineTo(-11, -64);
      ctx.moveTo(5, -55);
      ctx.lineTo(11, -64);
      ctx.stroke();

      // 龙眸与悬浮龙珠
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.arc(-3.5, -49, 2, 0, Math.PI * 2);
      ctx.arc(3.5, -49, 2, 0, Math.PI * 2);
      ctx.fill();

      const pearlGlow = ctx.createRadialGradient(0, -36, 1, 0, -36, 7);
      pearlGlow.addColorStop(0, '#FFFFFF');
      pearlGlow.addColorStop(0.5, '#00F5D4');
      pearlGlow.addColorStop(1, '#FF2A85');
      ctx.fillStyle = pearlGlow;
      ctx.beginPath();
      ctx.arc(0, -36, 5.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default: {
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.arc(0, -18, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 绘制套圈在阶梯台面或底座上的真实中空圆环投影（随离地高度实时虚化与扩散）
 */
export function drawRingShadow(ctx, ring, customFloorY = null) {
  const floorY = customFloorY !== null ? customFloorY : getBoothSurfaceHeight(ring.z);
  const hAbove = Math.max(0, ring.y - floorY);
  if (ring.y < floorY - 4) return;

  const sProj = projectWorldToScreen(ring.x, floorY, ring.z);
  const spread = 1 + Math.min(0.28, hAbove * 0.0018);
  const rx = ring.innerRadius * sProj.scale * 1.08 * spread;
  const ry = rx * 0.42;
  const ringAlpha = ring.alpha !== undefined ? ring.alpha : 1;
  const alpha = Math.max(0.06, 0.38 - hAbove * 0.0023) * ringAlpha;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(6, 2, 8, 0.92)';
  ctx.lineWidth = Math.max(3.2, (7.4 + hAbove * 0.04) * sProj.scale);
  ctx.beginPath();
  ctx.ellipse(sProj.x, sProj.y + 1.5, rx, ry, (ring.roll || 0) * 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制 3D 管状套圈的指定部分：
 * part = 'full'（完整环） | 'back'（后半环 π..2π，位于奖品后方） | 'front'（前半环 0..π，位于奖品前方）
 */
export function drawRingHalf(ctx, ring, part = 'full', timeSec = 0, screenOverride = null) {
  const skin = getSkinById(ring.skinId);
  const proj = screenOverride || projectWorldToScreen(ring.x, ring.y, ring.z);
  const s = proj.scale;
  const ringAlpha = ring.alpha !== undefined ? ring.alpha : 1;
  if (ringAlpha <= 0.01) return;

  const rx = ring.innerRadius * s * 1.08;
  const squash = ring.state === 'bouncing'
    ? Math.max(0.14, Math.abs(Math.cos(ring.pitch || 0)) * 0.44 + 0.06)
    : Math.max(0.18, Math.min(0.68, 0.43 + (ring.pitch || 0) * 0.34));
  const ry = rx * squash;
  const roll = ring.roll !== undefined
    ? ring.roll
    : (ring.vx || 0) * 0.0007;

  const tubeW = Math.max(4.4, 8.2 * s);
  const isBambooGold = skin.id === 'classic_gold';

  let startA = 0;
  let endA = Math.PI * 2;
  if (part === 'back') {
    startA = Math.PI - 0.035;
    endA = Math.PI * 2 + 0.035;
  } else if (part === 'front') {
    startA = -0.035;
    endA = Math.PI + 0.035;
  }

  ctx.save();
  ctx.globalAlpha = ringAlpha;
  ctx.translate(proj.x, proj.y);
  ctx.rotate(roll);
  ctx.lineCap = 'butt';

  // 1. 管体下缘立体暗部厚度层（赋予圆环真实 3D 管壁体积）
  ctx.strokeStyle = isBambooGold ? '#6B3D0C' : 'rgba(10, 8, 28, 0.85)';
  ctx.lineWidth = tubeW + 1.6 * s;
  ctx.beginPath();
  ctx.ellipse(0, 1.9 * s, rx, ry, 0, startA, endA);
  ctx.stroke();

  // 2. 管体主材质圆柱渐变层（默认温润竹藤鎏金 / 炫彩亚克力电弧）
  if (!isBambooGold || ring.feverActive) {
    ctx.shadowColor = skin.glowColor;
    ctx.shadowBlur = ring.feverActive ? 16 : 9;
  }
  const grad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  if (isBambooGold) {
    grad.addColorStop(0, '#C88A2B');
    grad.addColorStop(0.28, '#F5CA69');
    grad.addColorStop(0.55, '#FFE8A3');
    grad.addColorStop(0.82, '#D99B38');
    grad.addColorStop(1, '#A66A18');
  } else {
    grad.addColorStop(0, skin.outerColor);
    grad.addColorStop(0.5, skin.innerColor);
    grad.addColorStop(1, skin.outerColor);
  }
  ctx.strokeStyle = grad;
  ctx.lineWidth = tubeW;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startA, endA);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 3. 陀螺自转纹理节（竹藤绑带竹节 / 霓虹能量流光段，随 spinPhase 真实旋转）
  const spin = ring.spinPhase || 0;
  ctx.lineWidth = Math.max(2.4, tubeW * 0.76);
  ctx.strokeStyle = isBambooGold ? 'rgba(112, 58, 12, 0.62)' : 'rgba(255, 255, 255, 0.68)';
  for (let k = 0; k < 6; k++) {
    let a = (spin + (k * Math.PI) / 3) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    if (part === 'back' && (a < Math.PI + 0.09 || a > Math.PI * 2 - 0.09)) continue;
    if (part === 'front' && (a < 0.09 || a > Math.PI - 0.09)) continue;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, a - 0.065, a + 0.065);
    ctx.stroke();
  }

  // 4. 管壁上脊高光反射线
  ctx.strokeStyle = isBambooGold ? 'rgba(255, 250, 224, 0.78)' : 'rgba(255, 255, 255, 0.76)';
  ctx.lineWidth = Math.max(1.1, 1.9 * s);
  ctx.beginPath();
  ctx.ellipse(0, -1.2 * s, rx * 0.99, ry * 0.97, 0, startA, endA);
  ctx.stroke();

  // 磁吸或狂热辅助脉冲外环
  if ((ring.magnetRing || ring.feverActive) && part !== 'back') {
    ctx.globalAlpha = ringAlpha * (0.42 + 0.22 * Math.sin(timeSec * 12));
    ctx.strokeStyle = ring.magnetRing ? '#FF2A85' : '#00F5D4';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.18, ry * 1.18, 0, startA, endA);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export function drawStageTarget(ctx, target, timeSec, overlappingRings = []) {
  if (target.captured && target.captureAnim >= 1) return;

  const baseY = getTargetBaseY(target);
  const topProj = drawPedestal(ctx, target, timeSec);
  const s = topProj.scale;

  // 为正在穿套该奖品的套圈先绘制底座圆环投影与「后半环 (π..2π)」
  const sortedRings = overlappingRings.length > 1
    ? [...overlappingRings].sort((a, b) => a.y - b.y)
    : overlappingRings;

  for (const r of sortedRings) {
    drawRingShadow(ctx, r, baseY);
    drawRingHalf(ctx, r, 'back', timeSec);
  }

  ctx.save();

  // 传说/史诗/Boss 稀有聚光灯柱
  if (target.rarity === 'legendary' || target.rarity === 'mythic' || target.isBoss) {
    const beamG = ctx.createLinearGradient(topProj.x, topProj.y - 125 * s, topProj.x, topProj.y);
    beamG.addColorStop(0, 'rgba(255, 209, 102, 0)');
    beamG.addColorStop(1, target.isBoss ? 'rgba(0, 245, 212, 0.20)' : 'rgba(255, 209, 102, 0.18)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(topProj.x - 10 * s, topProj.y - 125 * s);
    ctx.lineTo(topProj.x + 10 * s, topProj.y - 125 * s);
    ctx.lineTo(topProj.x + 26 * s, topProj.y);
    ctx.lineTo(topProj.x - 26 * s, topProj.y);
    ctx.closePath();
    ctx.fill();
  }

  // 全息闪烁幻影透明度处理
  if (target.isGhost) {
    ctx.globalAlpha = target.ghostSolid ? 0.94 : 0.24;
  }

  // 捕获入袋升空渐隐动画
  let liftY = 0;
  let extraScale = 1;
  if (target.captured) {
    const p = Math.min(1, target.captureAnim || 0);
    liftY = -36 * p * s;
    extraScale = 1 + 0.22 * Math.sin(p * Math.PI);
    ctx.globalAlpha *= (1 - p);
  }

  // 以奖品底部接触点为支点施加真实受击摇晃倾角 (hitTilt)
  ctx.save();
  ctx.translate(topProj.x, topProj.y + liftY);
  if (target.hitTilt) {
    ctx.rotate(target.hitTilt);
  }
  drawPrizeArtwork(ctx, target.prizeId, 0, 0, s * extraScale, timeSec, {
    phase: target.phase || 0
  });
  ctx.restore();

  // 能量护盾穹顶
  if ((target.shieldHp || 0) > 0 && !target.captured) {
    const shR = (target.bodyRadius + 9) * s;
    const shCy = topProj.y - (target.height * 0.48) * s;
    const shGrad = ctx.createRadialGradient(topProj.x - shR * 0.25, shCy - shR * 0.25, 2, topProj.x, shCy, shR);
    shGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    shGrad.addColorStop(0.65, 'rgba(0, 245, 212, 0.22)');
    shGrad.addColorStop(1, 'rgba(0, 187, 249, 0.62)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(topProj.x, shCy, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00F5D4';
    ctx.lineWidth = 2 * s;
    ctx.setLineDash([5 * s, 3 * s]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();

  // 在奖品主体绘制完毕后，叠画正在穿套该奖品的套圈「前半环 (0..π)」，形成真实闭环套入遮挡！
  for (const r of sortedRings) {
    drawRingHalf(ctx, r, 'front', timeSec);
  }

  // 夜市木牌风格分值签（贴合底座前缘）
  if (!target.captured) {
    ctx.save();
    const labelY = topProj.y + 11.5 * s;
    const scoreVal = target.baseScore * (target.pedestalMultiplier || 1);
    const txt = target.isHazard ? `${scoreVal}` : `+${scoreVal}`;
    ctx.font = `bold ${Math.max(8.5, Math.round(10 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(20, 10, 16, 0.86)';
    drawRoundedRect(ctx, topProj.x - 18 * s, labelY - 6 * s, 36 * s, 12 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = target.isHazard ? 'rgba(255,92,119,0.5)' : 'rgba(233,196,106,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = target.isHazard ? '#FF5C77' : (target.pedestalMultiplier > 1 ? '#FFD166' : '#FFE8B3');
    ctx.fillText(txt, topProj.x, labelY);
    ctx.restore();
  }
}

/**
 * 绘制独立飞行中、弹跳平躺或待发射的 3D 管状套圈与流光残影
 */
export function drawRing25D(ctx, ring, timeSec, screenOverride = null) {
  const skin = getSkinById(ring.skinId);

  // 1. 仅在空中高速飞行阶段绘制柔和气流轨迹残影
  if (ring.state === 'flying' && ring.trail && ring.trail.length > 1) {
    for (let i = 0; i < ring.trail.length; i++) {
      const pt = ring.trail[i];
      const ratio = (i + 1) / ring.trail.length;
      const color = skin.trailColors[i % skin.trailColors.length];
      ctx.save();
      ctx.globalAlpha = ratio * 0.24;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, 3.2 * pt.scale * ratio);
      ctx.beginPath();
      ctx.ellipse(
        pt.x,
        pt.y,
        ring.innerRadius * pt.scale * (0.72 + 0.28 * ratio),
        ring.innerRadius * pt.scale * 0.40 * (0.72 + 0.28 * ratio),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. 绘制贴合阶梯台面的中空圆环投影
  if (!screenOverride && ring.state !== 'ready') {
    drawRingShadow(ctx, ring);
  }

  // 3. 绘制完整 3D 圆环管体
  drawRingHalf(ctx, ring, 'full', timeSec, screenOverride);
}
