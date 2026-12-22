import {
  projectWorldToScreen,
  getBoothSurfaceHeight,
  getTargetBaseY
} from '../core/physics.js';
import { STAGE_PRIZE_SCALE } from '../data/prizes.js';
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

export function drawPedestal(ctx, target, timeSec, alphaMultiplier = 1) {
  const stepY = getBoothSurfaceHeight(target.z);
  const baseY = getTargetBaseY(target);
  const baseProj = projectWorldToScreen(target.x, stepY, target.z);
  const topProj = projectWorldToScreen(target.x, baseY, target.z);
  const s = topProj.scale;
  const pf = topProj.projFactor || 1.30;
  const rx = (target.bodyRadius + 8) * s * pf;
  const ry = rx * 0.42;
  const isDouble = (target.pedestalMultiplier || 1) >= 2;
  const isDragon = Boolean(target.isBoss);
  const hasPillar = (target.pedestalHeight || 0) > 1;
  const isShadowDim = Boolean(target.isGhost && !target.ghostSolid);

  ctx.save();
  ctx.globalAlpha *= alphaMultiplier;

  // 皮影暗影态：在地毯上勾勒柔和暖金虚线剪影圈，提示当前处于不可套的皮影幻化态
  if (isShadowDim) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.65)';
    ctx.lineWidth = Math.max(1.2, 1.8 * s);
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(topProj.x, topProj.y, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 1. 地垫上的黄白美纹胶带摆位方框（中国景区地摊标志性细节！）
  if (!hasPillar) {
    const halfW = (target.bodyRadius + 10);
    const zSpan = 0.048;
    const fl = projectWorldToScreen(target.x - halfW, stepY, target.z - zSpan);
    const fr = projectWorldToScreen(target.x + halfW, stepY, target.z - zSpan);
    const bl = projectWorldToScreen(target.x - halfW, stepY, target.z + zSpan);
    const br = projectWorldToScreen(target.x + halfW, stepY, target.z + zSpan);

    ctx.strokeStyle = target.isHazard
      ? 'rgba(235, 86, 64, 0.65)'
      : isDouble
        ? 'rgba(255, 214, 102, 0.80)'
        : 'rgba(245, 236, 206, 0.46)';
    ctx.lineWidth = Math.max(1.2, 2.0 * s);
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(fr.x, fr.y);
    ctx.lineTo(fl.x, fl.y);
    ctx.closePath();
    ctx.stroke();

    if (isDouble) {
      ctx.fillStyle = 'rgba(217, 56, 41, 0.34)';
      ctx.fill();
    }
  }

  // 2. 贴合地垫的真实椭圆接触暗影 (Contact Shadow)
  const shadowRx = rx * (hasPillar ? 1.24 : 1.05);
  const shadowRy = ry * (hasPillar ? 1.24 : 1.05);
  const contactGrad = ctx.createRadialGradient(
    baseProj.x,
    baseProj.y + 2 * s,
    1,
    baseProj.x,
    baseProj.y + 2 * s,
    shadowRx
  );
  contactGrad.addColorStop(0, 'rgba(8, 5, 3, 0.64)');
  contactGrad.addColorStop(0.62, 'rgba(12, 8, 5, 0.30)');
  contactGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = contactGrad;
  ctx.beginPath();
  ctx.ellipse(baseProj.x, baseProj.y + 2 * s, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. 实体垫高木箱 / 披红绸双倍彩头木墩
  if (hasPillar) {
    const boxW = rx * 0.94;
    if (isDouble || isDragon) {
      // 披大红绸缎描金木墩
      const silkGrad = ctx.createLinearGradient(topProj.x - boxW, topProj.y, topProj.x + boxW, baseProj.y);
      silkGrad.addColorStop(0, '#6E121B');
      silkGrad.addColorStop(0.38, '#C92A2A');
      silkGrad.addColorStop(0.7, '#A61E22');
      silkGrad.addColorStop(1, '#520B12');
      ctx.fillStyle = silkGrad;
      ctx.beginPath();
      ctx.moveTo(topProj.x - boxW, topProj.y);
      ctx.lineTo(topProj.x + boxW, topProj.y);
      ctx.lineTo(baseProj.x + boxW * 1.04, baseProj.y);
      ctx.lineTo(baseProj.x - boxW * 1.04, baseProj.y);
      ctx.closePath();
      ctx.fill();

      // 金丝垂褶边
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      // 顶部红绸软垫面
      ctx.fillStyle = '#B82028';
      ctx.beginPath();
      ctx.ellipse(topProj.x, topProj.y, boxW, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFE49E';
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
    } else {
      // 老街原木周转垫箱（带木板横缝质感）
      const crateGrad = ctx.createLinearGradient(topProj.x - boxW, topProj.y, topProj.x + boxW, baseProj.y);
      crateGrad.addColorStop(0, '#5C3A21');
      crateGrad.addColorStop(0.35, '#9C6B43');
      crateGrad.addColorStop(0.75, '#7A4E2D');
      crateGrad.addColorStop(1, '#4A2C17');
      ctx.fillStyle = crateGrad;
      drawRoundedRect(
        ctx,
        topProj.x - boxW,
        topProj.y,
        boxW * 2,
        Math.max(4, baseProj.y - topProj.y),
        3 * s
      );
      ctx.fill();
      ctx.strokeStyle = '#3B2110';
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();

      // 木箱中缝条纹
      const midY = (topProj.y + baseProj.y) * 0.5;
      ctx.beginPath();
      ctx.moveTo(topProj.x - boxW + 2, midY);
      ctx.lineTo(topProj.x + boxW - 2, midY);
      ctx.stroke();

      // 木箱顶板面
      ctx.fillStyle = '#B07D52';
      ctx.beginPath();
      ctx.ellipse(topProj.x, topProj.y, boxW, ry * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6E4726';
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();
    }
  } else if (isDouble) {
    // 前排平铺红绸方垫
    ctx.fillStyle = '#A61E22';
    ctx.beginPath();
    ctx.ellipse(topProj.x, topProj.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
  }

  // 2X 红金彩头贴标
  if (isDouble) {
    ctx.fillStyle = '#7A1018';
    drawRoundedRect(ctx, topProj.x - 14 * s, topProj.y + 1.5 * s, 28 * s, 11.5 * s, 3 * s);
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFE8A3';
    ctx.font = `bold ${Math.max(8, Math.round(9 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('双倍', topProj.x, topProj.y + 7.5 * s);
  }

  ctx.restore();
  return topProj;
}

/**
 * 绘制 13 款中国古街景区国民级实物套圈奖品（全部稳立于地毯/木箱上）
 */
export function drawPrizeArtwork(ctx, prizeId, cx, cy, scale = 1, timeSec = 0, options = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 实物奖品紧贴地毯与木箱不漂浮
  ctx.fillStyle = 'rgba(6, 4, 2, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, -0.5, 13, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  switch (prizeId) {
    case 'rubber_duck': {
      // 国民憨萌大黄鸭玩偶（无科幻护目镜，还原圆润塑胶小黄鸭）
      const bodyG = ctx.createRadialGradient(-5, -13, 2, 0, -11, 19);
      bodyG.addColorStop(0, '#FFF580');
      bodyG.addColorStop(0.55, '#FFD41F');
      bodyG.addColorStop(1, '#D99B00');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, -10, 16.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 翘起的小鸭尾与侧翅纹
      ctx.strokeStyle = '#C88A00';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(2, -10, 7.5, 0.2, 2.2);
      ctx.stroke();
      // 圆脑袋
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.arc(0, -24.5, 11, 0, Math.PI * 2);
      ctx.fill();
      // 橘红扁鸭嘴
      ctx.fillStyle = '#FF6B1A';
      ctx.beginPath();
      ctx.ellipse(0, -21.5, 6.8, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // 圆溜溜黑眼睛与高光点
      ctx.fillStyle = '#1E1A18';
      ctx.beginPath();
      ctx.arc(-4.6, -26.5, 2.1, 0, Math.PI * 2);
      ctx.arc(4.6, -26.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-5.2, -27.2, 0.8, 0, Math.PI * 2);
      ctx.arc(4.0, -27.2, 0.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'neon_cola': {
      // 老街冰镇玻璃瓶橘子汽水（北冰洋风细长束颈玻璃瓶，套圈最具代表性目标！）
      // 瓶底与瓶身通透橙色汽水
      const sodaG = ctx.createLinearGradient(-9, -28, 9, -2);
      sodaG.addColorStop(0, '#FFA94D');
      sodaG.addColorStop(0.45, '#FF7A18');
      sodaG.addColorStop(1, '#D9480F');
      ctx.fillStyle = sodaG;
      // 下半粗瓶肚 + 渐变收窄细长瓶颈
      ctx.beginPath();
      ctx.moveTo(-8.5, -2);
      ctx.lineTo(-9, -19);
      ctx.quadraticCurveTo(-8.5, -26, -4.2, -31);
      ctx.lineTo(-3.8, -39);
      ctx.lineTo(3.8, -39);
      ctx.lineTo(4.2, -31);
      ctx.quadraticCurveTo(8.5, -26, 9, -19);
      ctx.lineTo(8.5, -2);
      ctx.closePath();
      ctx.fill();

      // 玻璃瓶外壁透亮轮廓与竖向高光条
      ctx.strokeStyle = 'rgba(255, 248, 230, 0.68)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5.5, -6);
      ctx.lineTo(-5.5, -21);
      ctx.stroke();

      // 经典红白汽水肚标贴纸
      ctx.fillStyle = '#FFF8EC';
      ctx.fillRect(-8.5, -17, 17, 8.5);
      ctx.fillStyle = '#D93829';
      ctx.fillRect(-8.5, -15, 17, 4.5);

      // 锯齿皇冠马口铁瓶盖
      ctx.fillStyle = '#F2B84B';
      drawRoundedRect(ctx, -4.8, -41.5, 9.6, 3.4, 1.4);
      ctx.fill();
      ctx.strokeStyle = '#9C640C';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      break;
    }

    case 'lucky_cat': {
      // 陶瓷招财金猫摆件（红坐垫 + 白瓷身 + 铜铃铛 + 招财金币）
      ctx.fillStyle = '#B82028';
      drawRoundedRect(ctx, -14, -4.5, 28, 4.5, 2);
      ctx.fill();
      // 白瓷猫身
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.ellipse(0, -14, 14.5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // 红内耳与圆猫头
      ctx.fillStyle = '#D93829';
      ctx.beginPath();
      ctx.moveTo(-11, -28);
      ctx.lineTo(-12.5, -39);
      ctx.lineTo(-3.5, -33);
      ctx.lineTo(3.5, -33);
      ctx.lineTo(12.5, -39);
      ctx.lineTo(11, -28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.arc(0, -26.5, 11.8, 0, Math.PI * 2);
      ctx.fill();
      // 摇手招财爪（小幅发条摆动）
      const wave = options.static ? 0 : Math.sin(timeSec * 5.2) * 2.2;
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.ellipse(-13.5, -22 + wave, 4.2, 7.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      // 红项圈与黄铜铃铛 + 金元宝牌
      ctx.fillStyle = '#D93829';
      drawRoundedRect(ctx, -10, -18, 20, 3.4, 1.7);
      ctx.fill();
      ctx.fillStyle = '#F2B84B';
      ctx.beginPath();
      ctx.ellipse(0, -10.5, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9C640C';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // 弯弯笑眼与红脸蛋
      ctx.strokeStyle = '#2B1D16';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-4.5, -27, 2.5, Math.PI, 0);
      ctx.moveTo(2, -27);
      ctx.arc(4.5, -27, 2.5, Math.PI, 0);
      ctx.stroke();
      break;
    }

    case 'astronaut': {
      // 国宝大熊猫毛绒公仔（黑白圆滚滚 + 怀抱翠绿鲜竹枝）
      // 黑色圆坐腿与黑肩臂
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(-10, -6, 6, 5, 0.2, 0, Math.PI * 2);
      ctx.ellipse(10, -6, 6, 5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // 白色圆肚皮身体
      ctx.fillStyle = '#F8F9FA';
      ctx.beginPath();
      ctx.ellipse(0, -14, 13.5, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // 黑色披肩与双臂
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(-11, -17, 5, 7.5, 0.35, 0, Math.PI * 2);
      ctx.ellipse(11, -17, 5, 7.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // 圆黑耳与大白脑袋
      ctx.beginPath();
      ctx.arc(-9.5, -39, 4.6, 0, Math.PI * 2);
      ctx.arc(9.5, -39, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -30, 12.2, 0, Math.PI * 2);
      ctx.fill();
      // 标志性八字黑眼圈与黑鼻头
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(-4.6, -30.5, 3.6, 2.7, -0.35, 0, Math.PI * 2);
      ctx.ellipse(4.6, -30.5, 3.6, 2.7, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-4.4, -31, 1.1, 0, Math.PI * 2);
      ctx.arc(4.4, -31, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222428';
      ctx.beginPath();
      ctx.ellipse(0, -26.8, 2.4, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 怀抱一枝嫩绿竹竿与竹叶
      ctx.strokeStyle = '#2F9E44';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(7, -23);
      ctx.stroke();
      ctx.fillStyle = '#40C057';
      ctx.beginPath();
      ctx.ellipse(9.5, -21, 4.5, 1.8, -0.4, 0, Math.PI * 2);
      ctx.ellipse(4.5, -24, 4.2, 1.7, -1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crystal_orb': {
      // 景德镇束颈青花瓷瓶（玉壶春瓶器型 + 白底青花缠枝纹）
      const porcG = ctx.createLinearGradient(-13, -38, 13, -2);
      porcG.addColorStop(0, '#FFFFFF');
      porcG.addColorStop(0.55, '#EEF4FA');
      porcG.addColorStop(1, '#CFDCEB');
      ctx.fillStyle = porcG;
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.quadraticCurveTo(-15.5, -13, -11, -24);
      ctx.quadraticCurveTo(-5.5, -31, -5.5, -38);
      ctx.lineTo(-7.5, -40.5);
      ctx.lineTo(7.5, -40.5);
      ctx.lineTo(5.5, -38);
      ctx.quadraticCurveTo(5.5, -31, 11, -24);
      ctx.quadraticCurveTo(15.5, -13, 8, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9BB2CC';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 钴蓝青花缠枝莲纹饰与颈部蕉叶纹
      ctx.strokeStyle = '#2352A0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -37);
      ctx.lineTo(6, -37);
      ctx.moveTo(-9.5, -22);
      ctx.quadraticCurveTo(0, -25, 9.5, -22);
      ctx.moveTo(-8, -6);
      ctx.quadraticCurveTo(0, -8, 8, -6);
      ctx.stroke();

      ctx.fillStyle = '#2352A0';
      ctx.beginPath();
      ctx.arc(0, -14.5, 4.2, 0, Math.PI * 2);
      ctx.arc(-6.5, -13.5, 2.3, 0, Math.PI * 2);
      ctx.arc(6.5, -13.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5F9FF';
      ctx.beginPath();
      ctx.arc(0, -14.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'retro_handheld': {
      // 童年经典黄壳红键俄罗斯方块掌上游戏机
      const caseG = ctx.createLinearGradient(-14, -42, 14, -2);
      caseG.addColorStop(0, '#FFD43B');
      caseG.addColorStop(0.6, '#F59F00');
      caseG.addColorStop(1, '#C97A00');
      ctx.fillStyle = caseG;
      drawRoundedRect(ctx, -14, -42, 28, 40, 4.5);
      ctx.fill();
      ctx.strokeStyle = '#8C5200';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 灰绿液晶屏幕框与方块像素
      ctx.fillStyle = '#343A40';
      drawRoundedRect(ctx, -11, -38.5, 22, 17.5, 2);
      ctx.fill();
      ctx.fillStyle = '#99B898';
      ctx.fillRect(-9, -36.5, 18, 13.5);
      ctx.fillStyle = '#2A363B';
      ctx.fillRect(-6, -33, 4, 4);
      ctx.fillRect(-2, -33, 4, 4);
      ctx.fillRect(-2, -29, 4, 4);
      ctx.fillRect(2, -27, 4, 4);

      // 经典红色方向键与大圆旋转键
      ctx.fillStyle = '#D93829';
      ctx.fillRect(-9.5, -13.5, 7, 2.4);
      ctx.fillRect(-7.2, -15.8, 2.4, 7);
      ctx.beginPath();
      ctx.arc(6.8, -12.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_lantern': {
      // 古镇非遗红木六角鎏金宫灯
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, -1);
      ctx.moveTo(-3.5, -10);
      ctx.lineTo(-4.5, -2);
      ctx.moveTo(3.5, -10);
      ctx.lineTo(4.5, -2);
      ctx.stroke();

      // 暖红绢纱灯肚
      const lanG = ctx.createRadialGradient(0, -25, 2, 0, -25, 16);
      lanG.addColorStop(0, '#FFF3BF');
      lanG.addColorStop(0.45, '#E03131');
      lanG.addColorStop(1, '#7A1216');
      ctx.fillStyle = lanG;
      ctx.beginPath();
      ctx.moveTo(-10, -37);
      ctx.lineTo(10, -37);
      ctx.lineTo(15, -25);
      ctx.lineTo(10, -12);
      ctx.lineTo(-10, -12);
      ctx.lineTo(-15, -25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5C2612';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 红木飞檐上下灯盖
      ctx.fillStyle = '#4A1D0E';
      ctx.beginPath();
      ctx.moveTo(-14, -37);
      ctx.lineTo(0, -43);
      ctx.lineTo(14, -37);
      ctx.closePath();
      ctx.fill();
      drawRoundedRect(ctx, -10, -13, 20, 3.5, 1.5);
      ctx.fill();
      break;
    }

    case 'golden_trophy': {
      // 典藏酱香白瓷名酒瓶（红胶帽 + 飘逸双红丝带 + 经典斜向红金酒标，中国套圈地摊头号硬通货！）
      const bottleG = ctx.createLinearGradient(-11, -34, 11, -2);
      bottleG.addColorStop(0, '#FFFFFF');
      bottleG.addColorStop(0.55, '#F8F4EA');
      bottleG.addColorStop(1, '#DED5C3');
      ctx.fillStyle = bottleG;
      drawRoundedRect(ctx, -10.5, -31, 21, 29, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#B8AE9C';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 乳白瓶肩与金色瓶脖箍
      ctx.fillStyle = '#F5F0E4';
      ctx.beginPath();
      ctx.ellipse(0, -31, 10.2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(-4.6, -39, 9.2, 6);

      // 大红封口胶帽与飘逸双红丝带
      ctx.fillStyle = '#D92121';
      drawRoundedRect(ctx, -5.2, -46.5, 10.4, 8.2, 2);
      ctx.fill();
      ctx.strokeStyle = '#D92121';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(4, -39);
      ctx.quadraticCurveTo(13, -34, 14, -22);
      ctx.moveTo(3, -38);
      ctx.quadraticCurveTo(9, -31, 10.5, -20);
      ctx.stroke();

      // 标志性斜向红金白名酒正标
      ctx.save();
      ctx.beginPath();
      drawRoundedRect(ctx, -10, -28, 20, 22, 2);
      ctx.clip();
      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(12, -25);
      ctx.stroke();
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -14);
      ctx.lineTo(12, -29);
      ctx.moveTo(-12, -6);
      ctx.lineTo(12, -21);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'mystery_box': {
      // 老街锦鲤大红织锦「福」字福袋盲盒
      const bagG = ctx.createRadialGradient(-4, -18, 2, 0, -15, 18);
      bagG.addColorStop(0, '#FF6B6B');
      bagG.addColorStop(0.45, '#D92525');
      bagG.addColorStop(1, '#8A0E12');
      ctx.fillStyle = bagG;
      // 饱满福袋袋肚
      ctx.beginPath();
      ctx.moveTo(-6, -28);
      ctx.quadraticCurveTo(-17, -20, -14, -5);
      ctx.quadraticCurveTo(0, 0, 14, -5);
      ctx.quadraticCurveTo(17, -20, 6, -28);
      ctx.closePath();
      ctx.fill();
      // 束口荷叶褶皱顶边
      ctx.beginPath();
      ctx.moveTo(-6, -28);
      ctx.lineTo(-10, -36);
      ctx.lineTo(-3, -34);
      ctx.lineTo(0, -37);
      ctx.lineTo(3, -34);
      ctx.lineTo(10, -36);
      ctx.lineTo(6, -28);
      ctx.closePath();
      ctx.fill();
      // 金绳系带
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, -28);
      ctx.lineTo(7, -28);
      ctx.stroke();
      // 菱形金底「福」字贴
      ctx.save();
      ctx.translate(0, -14);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(-6.5, -6.5, 13, 13);
      ctx.restore();
      ctx.fillStyle = '#8A0E12';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', 0, -13.5);
      break;
    }

    case 'hourglass': {
      // 古玩黄铜流沙计时漏
      ctx.fillStyle = '#C98A2B';
      drawRoundedRect(ctx, -11, -40, 22, 4, 1.8);
      ctx.fill();
      drawRoundedRect(ctx, -11, -5, 22, 4, 1.8);
      ctx.fill();
      // 两侧黄铜立柱
      ctx.strokeStyle = '#B07219';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8.5, -36);
      ctx.lineTo(-8.5, -5);
      ctx.moveTo(8.5, -36);
      ctx.lineTo(8.5, -5);
      ctx.stroke();
      // 玻璃沙漏胆与金色流沙
      const glassG = ctx.createLinearGradient(0, -36, 0, -5);
      glassG.addColorStop(0, '#FFF3D6');
      glassG.addColorStop(0.48, '#FFD166');
      glassG.addColorStop(1, '#E09F3E');
      ctx.fillStyle = glassG;
      ctx.beginPath();
      ctx.moveTo(-7, -36);
      ctx.lineTo(7, -36);
      ctx.lineTo(1.8, -20.5);
      ctx.lineTo(7, -5);
      ctx.lineTo(-7, -5);
      ctx.lineTo(-1.8, -20.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'energy_star': {
      // 喜庆大红金丝彩绸绣球
      ctx.strokeStyle = '#D93829';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 0);
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -22);
      const ballG = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
      ballG.addColorStop(0, '#FF8787');
      ballG.addColorStop(0.5, '#D92525');
      ballG.addColorStop(1, '#7A0D12');
      ctx.fillStyle = ballG;
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();
      // 金丝交叉绣球花瓣纹
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, 6, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFE8A3';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'bomb_peg': {
      // 摊主摆在重奖旁挡路的带刺仙人掌红陶盆栽！
      // 红陶土花盆
      const potG = ctx.createLinearGradient(-10, -14, 10, -1);
      potG.addColorStop(0, '#D97742');
      potG.addColorStop(0.6, '#B85627');
      potG.addColorStop(1, '#7D3514');
      ctx.fillStyle = potG;
      ctx.beginPath();
      ctx.moveTo(-11, -14);
      ctx.lineTo(11, -14);
      ctx.lineTo(8.5, -1);
      ctx.lineTo(-8.5, -1);
      ctx.closePath();
      ctx.fill();
      drawRoundedRect(ctx, -12.5, -17, 25, 4, 1.5);
      ctx.fill();

      // 翠绿带棱仙人掌球茎与侧掌耳
      const cacG = ctx.createLinearGradient(-8, -36, 8, -16);
      cacG.addColorStop(0, '#51CF66');
      cacG.addColorStop(0.55, '#2F9E44');
      cacG.addColorStop(1, '#1B6E2B');
      ctx.fillStyle = cacG;
      drawRoundedRect(ctx, -7.5, -36, 15, 20, 7.5);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-10, -26, 4.2, 6, -0.4, 0, Math.PI * 2);
      ctx.ellipse(10, -28, 4.2, 5.5, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // 尖锐白色小刺与顶端小红黄花
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 1.1;
      [[-8, -32], [8, -32], [-9, -23], [9, -23], [0, -34], [0, -25]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(sx - 2, sy - 1.5);
        ctx.lineTo(sx + 2, sy + 1.5);
        ctx.stroke();
      });
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(0, -37.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber_dragon': {
      // 镇摊之宝·中华传统五爪纯金祥龙瑞兽雕像（朱漆须弥座 + 祥云瑞气 + 锯齿背鳍金鳞盘龙 + 五爪擎珠 + 鹿角火鬃威严龙头）
      const shimmer = 0.5 + 0.5 * Math.sin(timeSec * 3.4);

      // 1. 背后瑞气金光背环
      const auraG = ctx.createRadialGradient(0, -34, 4, 0, -34, 27);
      auraG.addColorStop(0, `rgba(255, 232, 145, ${0.32 + shimmer * 0.12})`);
      auraG.addColorStop(0.65, 'rgba(242, 168, 59, 0.12)');
      auraG.addColorStop(1, 'rgba(242, 168, 59, 0)');
      ctx.fillStyle = auraG;
      ctx.beginPath();
      ctx.arc(0, -34, 27, 0, Math.PI * 2);
      ctx.fill();

      // 2. 朱漆描金祥云须弥宝座
      const pedGrad = ctx.createLinearGradient(-18, -9, 18, 0);
      pedGrad.addColorStop(0, '#540B10');
      pedGrad.addColorStop(0.5, '#9E1B22');
      pedGrad.addColorStop(1, '#47090D');
      ctx.fillStyle = pedGrad;
      drawRoundedRect(ctx, -18, -6.5, 36, 6.2, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#7D141B';
      drawRoundedRect(ctx, -14.5, -10, 29, 4.2, 2);
      ctx.fill();
      ctx.strokeStyle = '#FFE082';
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // 须弥座金莲瓣纹
      ctx.fillStyle = '#F2B84B';
      [-9, -3, 3, 9].forEach((lx) => {
        ctx.beginPath();
        ctx.ellipse(lx, -3.4, 2.1, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. 右侧扬起的赤金火焰分叉龙尾（彻底区别于秃尾细蛇）
      const tailG = ctx.createLinearGradient(11, -12, 23, -24);
      tailG.addColorStop(0, '#C92A2A');
      tailG.addColorStop(0.55, '#F59F00');
      tailG.addColorStop(1, '#FFF3BF');
      ctx.fillStyle = tailG;
      ctx.beginPath();
      ctx.moveTo(11, -13);
      ctx.quadraticCurveTo(20, -14, 22.5, -22.5);
      ctx.lineTo(17.5, -19.5);
      ctx.lineTo(19.5, -25.5);
      ctx.lineTo(14.5, -20.5);
      ctx.lineTo(14.0, -24.5);
      ctx.quadraticCurveTo(11.5, -18, 9.5, -14.5);
      ctx.closePath();
      ctx.fill();

      // 4. 张扬的赤金锯齿龙脊背鳍（沿外盘龙脊排列）
      ctx.fillStyle = '#D93829';
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 0.85;
      const dorsalSpines = [
        [-14.5, -14, -20.5, -16.5, -15.5, -19.5],
        [-16.0, -20, -22.2, -23.5, -15.0, -25.5],
        [12.5, -25, 19.2, -28.0, 13.5, -31.5],
        [13.0, -31.5, 19.5, -35.5, 11.5, -37.5],
        [8.2, -37.5, 13.8, -42.5, 5.8, -42.5]
      ];
      dorsalSpines.forEach(([x1, y1, tx, ty, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(tx, ty);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // 5. 粗壮立体盘龙金躯（外层深金立面 + 中层纯金肌理 + 内腹浅金甲片 + 鱼鳞纹）
      const bodyGrad = ctx.createLinearGradient(-18, -10, 16, -46);
      bodyGrad.addColorStop(0, '#9C5D0C');
      bodyGrad.addColorStop(0.32, '#E8A828');
      bodyGrad.addColorStop(0.68, '#FFD86B');
      bodyGrad.addColorStop(1, '#C98212');

      // 下盘粗壮龙身剪影（使用闭合渐变宽体路径，呈现前宽后敛的威武龙躯）
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-13.5, -9.5);
      ctx.bezierCurveTo(-21, -18, -18, -28, -3, -27.5);
      ctx.bezierCurveTo(10, -27, 16.5, -31, 13.5, -38.5);
      ctx.bezierCurveTo(11, -44, 4.5, -45, 3.5, -46.5);
      ctx.lineTo(-4.5, -46.5);
      ctx.bezierCurveTo(-4, -41.5, 4.5, -39.5, 5.2, -35.5);
      ctx.bezierCurveTo(6, -31.5, -4, -33.5, -10, -23.5);
      ctx.bezierCurveTo(-12.5, -19.5, -9.5, -14, -2, -12.5);
      ctx.quadraticCurveTo(6.5, -11, 12.5, -13.5);
      ctx.lineTo(11, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7A4406';
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // 龙腹金甲横纹与龙身弧形金鳞片
      ctx.strokeStyle = 'rgba(255, 248, 205, 0.82)';
      ctx.lineWidth = 1.1;
      [[-12.5, -17], [-11, -22], [-4, -25], [4, -27.5], [9.5, -32.5], [7.5, -38], [2, -42]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.7, -0.3, Math.PI * 0.85);
        ctx.stroke();
      });

      // 底座两侧立体祥云朵簇拥
      const drawCloud = (cx0, cy0, sc) => {
        ctx.save();
        ctx.translate(cx0, cy0);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#FFF3D1';
        ctx.strokeStyle = '#D99B26';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(-5, 0, 4.2, 0, Math.PI * 2);
        ctx.arc(0, -2.2, 5.0, 0, Math.PI * 2);
        ctx.arc(5.2, -0.2, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -2.2, 4.8, Math.PI * 0.95, Math.PI * 2.05);
        ctx.stroke();
        ctx.restore();
      };
      drawCloud(-13.5, -10.5, 0.82);
      drawCloud(11.5, -10.5, 0.78);

      // 6. 矫健龙臂与张开的「正统五爪」托举璀璨火龙珠！
      ctx.strokeStyle = '#EAA825';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10.5, -27.5);
      ctx.quadraticCurveTo(-15.5, -31.5, -9.5, -34.5);
      ctx.stroke();

      // 五趾金龙爪放射张开
      ctx.strokeStyle = '#FFF0B3';
      ctx.lineWidth = 1.35;
      [[-12.5, -37.5], [-10.2, -38.8], [-7.5, -38.2], [-6.2, -35.8], [-12.8, -34.0]].forEach(([tx, ty]) => {
        ctx.beginPath();
        ctx.moveTo(-9.2, -34.8);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      });

      // 璀璨火龙珠与赤金宝焰
      const pearlX = -5.2;
      const pearlY = -34.5;
      const pHalo = ctx.createRadialGradient(pearlX, pearlY, 1, pearlX, pearlY, 8.5);
      pHalo.addColorStop(0, '#FFFFFF');
      pHalo.addColorStop(0.42, '#FFE066');
      pHalo.addColorStop(0.75, '#FF6B35');
      pHalo.addColorStop(1, 'rgba(255, 107, 53, 0)');
      ctx.fillStyle = pHalo;
      ctx.beginPath();
      ctx.arc(pearlX, pearlY, 8.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFDF2';
      ctx.beginPath();
      ctx.arc(pearlX, pearlY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F59F00';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 7. 威严昂首正统中华龙头（分叉鹿角 + 赤金火焰龙鬃 + 宽阔龙吻如意鼻 + 威牙 + 飘逸长龙须）
      // 7a. 头顶一对分叉珊瑚金鹿角龙角（最高点严格对准 y = -61）
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // 左龙角主干与分叉
      ctx.moveTo(-4.5, -52.5);
      ctx.quadraticCurveTo(-9.5, -57, -11.5, -60.8);
      ctx.moveTo(-8.2, -56.5);
      ctx.lineTo(-4.8, -59.8);
      // 右龙角主干与分叉
      ctx.moveTo(4.5, -52.5);
      ctx.quadraticCurveTo(9.5, -57, 11.5, -60.8);
      ctx.moveTo(8.2, -56.5);
      ctx.lineTo(4.8, -59.8);
      ctx.stroke();

      ctx.strokeStyle = '#FFF3BF';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-5, -53);
      ctx.lineTo(-11, -60.4);
      ctx.moveTo(5, -53);
      ctx.lineTo(11, -60.4);
      ctx.stroke();

      // 7b. 脑后两侧怒张的赤红鎏金火焰龙鬃与龙耳
      ctx.fillStyle = '#C92A2A';
      ctx.beginPath();
      ctx.moveTo(-7, -51);
      ctx.lineTo(-16.5, -54.5);
      ctx.lineTo(-12.5, -48.5);
      ctx.lineTo(-17.5, -46.5);
      ctx.lineTo(-9.5, -44);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(7, -51);
      ctx.lineTo(16.5, -54.5);
      ctx.lineTo(12.5, -48.5);
      ctx.lineTo(17.5, -46.5);
      ctx.lineTo(9.5, -44);
      ctx.closePath();
      ctx.fill();

      // 7c. 饱满龙额、颧骨与立体金龙头颅
      const headG = ctx.createRadialGradient(-2, -50, 2, 0, -47, 13);
      headG.addColorStop(0, '#FFF6CC');
      headG.addColorStop(0.5, '#F5B82E');
      headG.addColorStop(1, '#B8720A');
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.moveTo(-8.5, -52);
      ctx.quadraticCurveTo(0, -56.5, 8.5, -52);
      ctx.lineTo(10.5, -45.5);
      ctx.quadraticCurveTo(7.5, -40.5, 0, -40.5);
      ctx.quadraticCurveTo(-7.5, -40.5, -10.5, -45.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7A4406';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 7d. 威口微张：朱红龙口、上下纯白龙牙与下颌金髯
      ctx.fillStyle = '#7A0E14';
      drawRoundedRect(ctx, -5.8, -44.8, 11.6, 4.6, 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-4.2, -44.6);
      ctx.lineTo(-3.1, -42.2);
      ctx.lineTo(-2.0, -44.6);
      ctx.moveTo(2.0, -44.6);
      ctx.lineTo(3.1, -42.2);
      ctx.lineTo(4.2, -44.6);
      ctx.fill();

      // 7e. 宽阔前突的立体龙吻与如意鼻头
      ctx.fillStyle = '#FFD452';
      drawRoundedRect(ctx, -6.8, -48.2, 13.6, 4.4, 2.2);
      ctx.fill();
      ctx.strokeStyle = '#9C5D0C';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // 如意鼻孔
      ctx.fillStyle = '#59120E';
      ctx.beginPath();
      ctx.arc(-2.6, -46.2, 1.0, 0, Math.PI * 2);
      ctx.arc(2.6, -46.2, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // 7f. 飞扬剑眉与炯炯有神的赤金威严龙目
      ctx.strokeStyle = '#D92525';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-8.8, -51.8);
      ctx.quadraticCurveTo(-5, -53.8, -2.0, -50.8);
      ctx.moveTo(8.8, -51.8);
      ctx.quadraticCurveTo(5, -53.8, 2.0, -50.8);
      ctx.stroke();

      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.ellipse(-4.6, -49.8, 2.3, 1.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(4.6, -49.8, 2.3, 1.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B81414';
      ctx.beginPath();
      ctx.arc(-4.4, -49.8, 1.15, 0, Math.PI * 2);
      ctx.arc(4.4, -49.8, 1.15, 0, Math.PI * 2);
      ctx.fill();

      // 7g. 两侧随风飘逸的修长纯金龙须
      const whiskerWave = Math.sin(timeSec * 3.8) * 1.6;
      ctx.strokeStyle = '#FFE484';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-6.2, -46.2);
      ctx.bezierCurveTo(-14, -47.5, -18, -42 + whiskerWave, -21.5, -44.5 + whiskerWave);
      ctx.moveTo(6.2, -46.2);
      ctx.bezierCurveTo(14, -47.5, 18, -42 - whiskerWave, 21.5, -44.5 - whiskerWave);
      ctx.stroke();
      break;
    }

    default: {
      ctx.fillStyle = '#F2B84B';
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
  const pf = sProj.projFactor || 1.24;
  const spread = 1 + Math.min(0.28, hAbove * 0.0018);
  const rx = (ring.innerRadius + 3.0) * sProj.scale * pf * spread;
  const ry = rx * 0.42;
  const ringAlpha = ring.alpha !== undefined ? ring.alpha : 1;
  const alpha = Math.max(0.06, 0.38 - hAbove * 0.0023) * ringAlpha;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(6, 2, 8, 0.92)';
  ctx.lineWidth = Math.max(3.6, (6.8 + hAbove * 0.035) * sProj.scale * pf);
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
  const pf = screenOverride ? (screenOverride.projFactor || 1.16) : (proj.projFactor || 1.24);
  const ringAlpha = ring.alpha !== undefined ? ring.alpha : 1;
  if (ringAlpha <= 0.01) return;

  const rx = screenOverride
    ? ring.innerRadius * s * pf
    : (ring.innerRadius + 3.0) * s * pf;
  const squash = ring.state === 'bouncing'
    ? Math.max(0.14, Math.abs(Math.cos(ring.pitch || 0)) * 0.44 + 0.06)
    : Math.max(0.18, Math.min(0.68, 0.43 + (ring.pitch || 0) * 0.34));
  const ry = rx * squash;
  const roll = ring.roll !== undefined
    ? ring.roll
    : (ring.vx || 0) * 0.0007;

  const tubeW = screenOverride
    ? Math.max(4.6, 8.2 * s)
    : Math.max(4.6, 6.8 * s * pf);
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

  const ghostAlpha = target.isGhost
    ? (target.ghostSolid ? (target.ghostAlpha !== undefined ? target.ghostAlpha : 0.95) : 0.24)
    : 1.0;

  const baseY = getTargetBaseY(target);
  const topProj = drawPedestal(ctx, target, timeSec, ghostAlpha);
  const s = topProj.scale;
  const pf = topProj.projFactor || 1.30;
  // 严格按各向同性投影因子与 STAGE_PRIZE_SCALE (1.28x) 换算绘制倍率，确保物理顶面 topY 与瓶盖顶端 1:1 像素重合！
  const artBaseScale = s * (pf / 0.92) * STAGE_PRIZE_SCALE;

  // 为正在穿套该奖品的套圈先绘制底座圆环投影与「后半环 (π..2π)」
  const sortedRings = overlappingRings.length > 1
    ? [...overlappingRings].sort((a, b) => a.y - b.y)
    : overlappingRings;

  for (const r of sortedRings) {
    drawRingShadow(ctx, r, baseY);
    drawRingHalf(ctx, r, 'back', timeSec);
  }

  ctx.save();

  // 镇摊重奖聚光暖灯柱
  if (target.rarity === 'legendary' || target.rarity === 'mythic' || target.isBoss) {
    const beamG = ctx.createLinearGradient(topProj.x, topProj.y - 155 * s, topProj.x, topProj.y);
    beamG.addColorStop(0, 'rgba(255, 209, 102, 0)');
    beamG.addColorStop(1, target.isBoss ? 'rgba(242, 184, 75, 0.24)' : 'rgba(255, 209, 102, 0.18)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(topProj.x - 15 * s, topProj.y - 155 * s);
    ctx.lineTo(topProj.x + 15 * s, topProj.y - 155 * s);
    ctx.lineTo(topProj.x + 38 * s, topProj.y);
    ctx.lineTo(topProj.x - 38 * s, topProj.y);
    ctx.closePath();
    ctx.fill();
  }

  // 皮影明暗走马灯统一透明度
  if (target.isGhost) {
    ctx.globalAlpha = ghostAlpha;
  }

  // 捕获入袋升空渐隐动画
  let liftY = 0;
  let extraScale = 1;
  if (target.captured) {
    const p = Math.min(1, target.captureAnim || 0);
    liftY = -46 * p * s;
    extraScale = 1 + 0.22 * Math.sin(p * Math.PI);
    ctx.globalAlpha *= (1 - p);
  }

  // 以奖品底部接触点为支点施加真实受击摇晃倾角 (hitTilt)
  ctx.save();
  ctx.translate(topProj.x, topProj.y + liftY);
  if (target.hitTilt) {
    ctx.rotate(target.hitTilt);
  }
  drawPrizeArtwork(ctx, target.prizeId, 0, 0, artBaseScale * extraScale, timeSec, {
    phase: target.phase || 0
  });
  ctx.restore();

  // 透明亚克力玻璃防尘保护罩
  if ((target.shieldHp || 0) > 0 && !target.captured) {
    const domeW = (target.bodyRadius + 5.5) * s * pf;
    const domeH = (target.height + 6) * s * pf;
    const domeGrad = ctx.createLinearGradient(topProj.x - domeW, topProj.y - domeH, topProj.x + domeW, topProj.y);
    domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    domeGrad.addColorStop(0.45, 'rgba(220, 242, 255, 0.14)');
    domeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.28)');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.moveTo(topProj.x - domeW, topProj.y);
    ctx.lineTo(topProj.x - domeW, topProj.y - domeH * 0.55);
    ctx.arc(topProj.x, topProj.y - domeH * 0.55, domeW, Math.PI, 0);
    ctx.lineTo(topProj.x + domeW, topProj.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 252, 240, 0.72)';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.arc(topProj.x, topProj.y - domeH * 0.55, domeW * 0.76, Math.PI * 1.12, Math.PI * 1.48);
    ctx.stroke();
  }

  ctx.restore();

  // 在奖品主体绘制完毕后，叠画正在穿套该奖品的套圈「前半环 (0..π)」
  for (const r of sortedRings) {
    drawRingHalf(ctx, r, 'front', timeSec);
  }

  // 地摊黄纸红字分值小贴签（皮影虚影态同步半透明）
  if (!target.captured) {
    ctx.save();
    ctx.globalAlpha = ghostAlpha;
    const labelY = topProj.y + 15 * s;
    const scoreVal = target.baseScore * (target.pedestalMultiplier || 1);
    const txt = target.isHazard ? `${scoreVal}` : `+${scoreVal}`;
    ctx.font = `bold ${Math.max(10, Math.round(12.2 * s))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = target.isHazard ? 'rgba(68, 18, 16, 0.9)' : 'rgba(250, 236, 198, 0.94)';
    drawRoundedRect(ctx, topProj.x - 21 * s, labelY - 7 * s, 42 * s, 14 * s, 3.2 * s);
    ctx.fill();
    ctx.strokeStyle = target.isHazard ? '#E03131' : '#B07D3C';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = target.isHazard ? '#FFD8D8' : (target.pedestalMultiplier > 1 ? '#B81D1D' : '#4A2511');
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
