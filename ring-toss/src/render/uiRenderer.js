import {
  STAGE_BOUNDS,
  BOOTH_STEPS,
  BASE_RING_INNER_RADIUS,
  getBoothSurfaceHeight,
  getTargetBaseY,
  getStageProjectionMetrics,
  projectWorldToScreen,
  simulateTrajectory,
  computeReleaseQuality
} from '../core/physics.js';
import { PRIZE_LIST, ITEM_LIST } from '../data/prizes.js';
import {
  DIFFICULTY_LIST,
  getDifficultyConfig,
  getAimAssistVisibility,
  formatWindHudLabel
} from '../data/difficulties.js';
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

/**
 * 绘制中国古镇景区步行街暮色夜景：青砖黛瓦马头墙、飞檐翘角、暖光木格花窗与随风摆动的店铺布幌（自适应全视口宽度）
 */
export function drawNightMarketBackground(ctx, timeSec, effects, feverActive = false, wind = 0, viewWidth = 450) {
  const cx = viewWidth * 0.5;

  // 1. 暮色靛蓝夜空过渡至人间烟火暖琥珀街灯底色
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#162030');
  sky.addColorStop(0.26, feverActive ? '#3D1E1E' : '#26232B');
  sky.addColorStop(0.48, '#3B281D');
  sky.addColorStop(1, '#181A20');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewWidth, 800);

  // 2. 远景老街暖黄街灯烟火光晕
  const streetGlow = ctx.createRadialGradient(cx, 195, 16, cx, 195, Math.max(220, viewWidth * 0.52));
  streetGlow.addColorStop(0, feverActive ? 'rgba(242, 140, 60, 0.34)' : 'rgba(255, 198, 112, 0.25)');
  streetGlow.addColorStop(0.6, 'rgba(217, 92, 48, 0.10)');
  streetGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = streetGlow;
  ctx.fillRect(0, 20, viewWidth, 340);

  ctx.save();

  // 3. 左侧古镇商铺剪影（上移紧凑化，让出广阔套圈摊位视野）
  ctx.fillStyle = '#1B1D26';
  ctx.beginPath();
  ctx.moveTo(0, 84);
  ctx.lineTo(40, 84);
  ctx.lineTo(40, 96);
  ctx.lineTo(74, 96);
  ctx.lineTo(74, 110);
  ctx.quadraticCurveTo(106, 108, 126, 98);
  ctx.lineTo(114, 116);
  ctx.lineTo(114, 204);
  ctx.lineTo(0, 204);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  [[16, 122], [52, 126]].forEach(([wx, wy]) => {
    ctx.fillStyle = 'rgba(255, 206, 120, 0.78)';
    ctx.fillRect(wx, wy, 22, 26);
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(wx, wy, 22, 26);
    ctx.beginPath();
    ctx.moveTo(wx + 11, wy);
    ctx.lineTo(wx + 11, wy + 26);
    ctx.moveTo(wx, wy + 13);
    ctx.lineTo(wx + 22, wy + 13);
    ctx.stroke();
  });

  // 右侧古镇商铺剪影（紧贴右视口边缘自适应）
  const rw = viewWidth;
  ctx.fillStyle = '#1B1D26';
  ctx.beginPath();
  ctx.moveTo(rw, 88);
  ctx.lineTo(rw - 52, 88);
  ctx.quadraticCurveTo(rw - 92, 104, rw - 126, 96);
  ctx.lineTo(rw - 114, 115);
  ctx.lineTo(rw - 114, 204);
  ctx.lineTo(rw, 204);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  [[rw - 92, 124], [rw - 52, 120]].forEach(([wx, wy]) => {
    ctx.fillStyle = 'rgba(255, 206, 120, 0.75)';
    ctx.fillRect(wx, wy, 22, 26);
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(wx, wy, 22, 26);
    ctx.beginPath();
    ctx.moveTo(wx + 11, wy);
    ctx.lineTo(wx + 11, wy + 26);
    ctx.moveTo(wx, wy + 13);
    ctx.lineTo(wx + 22, wy + 13);
    ctx.stroke();
  });

  // 街边两侧斜挑木杆与竖挂老字号布幌（下摆随实时巷风左右偏摆！）
  const bannerSway = Math.max(-14, Math.min(14, wind * 5.2 + Math.sin(timeSec * 2.8) * 1.4));
  const banners = [
    { x: 84, y: 118, text: '冰糖葫芦', bg: '#B8252A', leftSide: true },
    { x: rw - 84, y: 118, text: '桂花米糕', bg: '#2B5982', leftSide: false }
  ];
  banners.forEach((b) => {
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.leftSide ? b.x - 15 : b.x + 15, b.y);
    ctx.lineTo(b.x + (b.leftSide ? 9 : -9), b.y);
    ctx.stroke();

    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.moveTo(b.x - 8.5, b.y);
    ctx.lineTo(b.x + 8.5, b.y);
    ctx.lineTo(b.x + 8.5 + bannerSway, b.y + 46);
    ctx.lineTo(b.x + bannerSway, b.y + 41);
    ctx.lineTo(b.x - 8.5 + bannerSway, b.y + 46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFF6E5';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    for (let c = 0; c < b.text.length; c++) {
      const ratio = (c + 0.6) / b.text.length;
      ctx.fillText(b.text[c], b.x + bannerSway * ratio, b.y + 9 + c * 9);
    }
  });

  if (effects) {
    effects.renderBackdropLanterns(ctx, timeSec, viewWidth);
  }
  ctx.restore();
}

/**
 * 绘制横跨古街上空的喜庆大红圆灯笼与暖黄钨丝灯泡串（自适应全宽并上移避让大尺寸展台）
 */
export function drawMarketCanopyAndLights(ctx, timeSec, { wind = 0, topY = 66, viewWidth = 450 } = {}) {
  ctx.save();

  const poleGrad = ctx.createLinearGradient(10, 0, 22, 0);
  poleGrad.addColorStop(0, '#2B150C');
  poleGrad.addColorStop(0.5, '#63351F');
  poleGrad.addColorStop(1, '#210F08');
  ctx.fillStyle = poleGrad;
  ctx.fillRect(10, topY + 2, 9, 136);
  ctx.fillRect(viewWidth - 19, topY + 2, 9, 136);

  const cordSway = Math.sin(timeSec * 2.1) * 1.5 + wind * 1.8;
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(14, topY + 8);
  ctx.quadraticCurveTo(viewWidth * 0.5 + cordSway, topY + 32, viewWidth - 14, topY + 8);
  ctx.stroke();

  const totalNodes = 9;
  const spanW = viewWidth - 48;
  for (let i = 0; i < totalNodes; i++) {
    const u = (i + 0.5) / totalNodes;
    const bx = 24 + u * spanW + cordSway * Math.sin(u * Math.PI);
    const sag = 4 * u * (1 - u);
    const wireY = topY + 8 + sag * 24;
    const isRedLantern = i % 2 === 1;

    if (isRedLantern) {
      const flutter = Math.sin(timeSec * (4.2 + Math.abs(wind) * 1.8) + i * 1.3) * (1.2 + Math.abs(wind) * 1.1);
      const tasselDx = Math.max(-22, Math.min(22, wind * 8.2 + flutter));
      const bodyShiftX = tasselDx * 0.25;
      const lx = bx + bodyShiftX;
      const ly = wireY + 13;

      const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
      halo.addColorStop(0, 'rgba(255, 160, 72, 0.36)');
      halo.addColorStop(1, 'rgba(217, 56, 41, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(lx, ly, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#2B150C';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(bx, wireY);
      ctx.lineTo(lx, ly - 10);
      ctx.stroke();

      const lanG = ctx.createRadialGradient(lx - 3, ly - 2, 2, lx, ly, 13.5);
      lanG.addColorStop(0, '#FFE082');
      lanG.addColorStop(0.38, '#E63329');
      lanG.addColorStop(1, '#8C1414');
      ctx.fillStyle = lanG;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 12.8, 10.5, bodyShiftX * 0.02, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(110, 14, 14, 0.48)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 6.0, 10.2, bodyShiftX * 0.02, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#F2B84B';
      ctx.fillRect(lx - 5, ly - 11.4, 10, 2.4);
      ctx.fillRect(lx - 5, ly + 9.2, 10, 2.4);

      const tx0 = lx;
      const ty0 = ly + 11.6;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.6;
      [-2.0, 0, 2.0].forEach((spread, sIdx) => {
        ctx.beginPath();
        ctx.moveTo(tx0 + spread * 0.4, ty0);
        ctx.quadraticCurveTo(
          tx0 + tasselDx * 0.55,
          ty0 + 9,
          tx0 + tasselDx + spread + (sIdx - 1) * 0.5,
          ty0 + 18 - Math.abs(tasselDx) * 0.16
        );
        ctx.stroke();
      });
    } else {
      const flicker = 0.93 + 0.07 * Math.sin(timeSec * 5 + i * 1.9);
      const halo = ctx.createRadialGradient(bx, wireY + 5, 1, bx, wireY + 5, 21 * flicker);
      halo.addColorStop(0, 'rgba(255, 230, 150, 0.38)');
      halo.addColorStop(1, 'rgba(255, 180, 70, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, wireY + 5, 21 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#231F20';
      ctx.fillRect(bx - 1.8, wireY - 1, 3.6, 3.4);
      ctx.fillStyle = '#FFF6D6';
      ctx.beginPath();
      ctx.ellipse(bx, wireY + 5.5, 3.2, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 绘制写实红泥实心砖块（用于压住地摊防滑毯四角与边缘防风卷边）
 */
function drawClayBrick(ctx, xWorld, yWorld, zWorld) {
  const p = projectWorldToScreen(xWorld, yWorld, zWorld);
  const s = p.scale;
  const bw = 20 * s;
  const bh = 7.5 * s;
  const depth = 5.5 * s;

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(p.x - bw * 0.52, p.y - depth * 0.2, bw * 1.08, bh + 2.5 * s);

  ctx.fillStyle = '#B84B31';
  ctx.beginPath();
  ctx.moveTo(p.x - bw * 0.48, p.y - bh - depth);
  ctx.lineTo(p.x + bw * 0.52, p.y - bh - depth);
  ctx.lineTo(p.x + bw * 0.48, p.y - bh);
  ctx.lineTo(p.x - bw * 0.52, p.y - bh);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8C331E';
  ctx.fillRect(p.x - bw * 0.52, p.y - bh, bw, bh);
  ctx.strokeStyle = 'rgba(54, 16, 8, 0.65)';
  ctx.lineWidth = 0.9 * s;
  ctx.strokeRect(p.x - bw * 0.52, p.y - bh, bw, bh);
  ctx.restore();
}

/**
 * 绘制中国景区古街青石板路面 + 红白蓝防潮油布底垫 + 红砖压边墨绿/红绸三层大视野套圈地摊
 */
export function drawPerspectiveStage(ctx, timeSec, { feverActive = false, hasConveyor = false, viewWidth = 450 } = {}) {
  const cx = viewWidth * 0.5;
  const widthFactor = viewWidth / 450;
  const matHalfW = Math.round(182 * Math.pow(widthFactor, 0.55));
  const tarpHalfW = matHalfW + 10;

  ctx.save();

  // 0. 全幅古街青石板铺装地面
  const alleyHorizonY = 190;
  const stoneGrad = ctx.createLinearGradient(0, alleyHorizonY, 0, 800);
  stoneGrad.addColorStop(0, '#262930');
  stoneGrad.addColorStop(0.45, '#20242B');
  stoneGrad.addColorStop(1, '#14171D');
  ctx.fillStyle = stoneGrad;
  ctx.fillRect(0, alleyHorizonY, viewWidth, 800 - alleyHorizonY);

  // 青石板透视纵横砖缝纹路
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.48)';
  ctx.lineWidth = 1.1;
  const slabRows = [210, 240, 278, 326, 386, 458, 544, 642, 742];
  slabRows.forEach((ry, rIdx) => {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(viewWidth, ry);
    ctx.stroke();

    const nextY = slabRows[rIdx + 1] || 800;
    const stagger = (rIdx % 2) * 34;
    for (let sx = -60 + stagger; sx <= viewWidth + 80; sx += 72) {
      const topX = cx + (sx - cx) * ((ry - 120) / 640);
      const botX = cx + (sx - cx) * ((nextY - 120) / 640);
      ctx.beginPath();
      ctx.moveTo(topX, ry);
      ctx.lineTo(botX, nextY);
      ctx.stroke();
    }
  });

  // 1. 底层铺地的经典「红白蓝三色编织防潮油布」露边
  const tarpFL = projectWorldToScreen(-tarpHalfW, -2, 0.13);
  const tarpFR = projectWorldToScreen(tarpHalfW, -2, 0.13);
  const tarpBL = projectWorldToScreen(-tarpHalfW, 0, 0.99);
  const tarpBR = projectWorldToScreen(tarpHalfW, 0, 0.99);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tarpBL.x, tarpBL.y);
  ctx.lineTo(tarpBR.x, tarpBR.y);
  ctx.lineTo(tarpFR.x, tarpFR.y);
  ctx.lineTo(tarpFL.x, tarpFL.y);
  ctx.closePath();
  ctx.clip();
  const stripeColors = ['#1D4E89', '#F2EFE9', '#B8252A'];
  const stripeCount = Math.ceil((tarpFR.x - tarpFL.x + 40) / 15);
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = stripeColors[i % 3];
    ctx.fillRect(tarpFL.x - 12 + i * 15, tarpBL.y - 12, 15, tarpFL.y - tarpBL.y + 24);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(15, 15, 18, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 2. 摊位后排折叠木架背板与手写风红黄招揽横幅
  const backBotL = projectWorldToScreen(-matHalfW, 36, 0.98);
  const backBotR = projectWorldToScreen(matHalfW, 36, 0.98);
  const backTopL = projectWorldToScreen(-matHalfW, 66, 0.98);
  const backTopR = projectWorldToScreen(matHalfW, 66, 0.98);

  ctx.fillStyle = '#7A161B';
  ctx.beginPath();
  ctx.moveTo(backTopL.x, backTopL.y);
  ctx.lineTo(backTopR.x, backTopR.y);
  ctx.lineTo(backBotR.x, backBotR.y);
  ctx.lineTo(backBotL.x, backBotL.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#F2B84B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#A61B20';
  roundRectPath(ctx, cx - 102, backTopL.y - 21, 204, 20, 4);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#FFE8A3';
  ctx.font = 'bold 11.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦ 老街民俗套圈摊 · 套中即拿走 ✦', cx, backTopL.y - 11);

  // 3. 从后往前绘制三层大尺寸地摊台面（后排红绸高桌 / 中排周转箱绿毡 / 前排平铺墨绿地毯）
  const tiersReversed = [...BOOTH_STEPS].reverse();
  const prevHeights = { 3: 18, 2: 0, 1: -5 };

  tiersReversed.forEach((step) => {
    const hTop = step.height;
    const hBot = prevHeights[step.tier];
    const farL = projectWorldToScreen(-matHalfW, hTop, step.zEnd);
    const farR = projectWorldToScreen(matHalfW, hTop, step.zEnd);
    const nearL = projectWorldToScreen(-matHalfW, hTop, step.zStart);
    const nearR = projectWorldToScreen(matHalfW, hTop, step.zStart);
    const riserBotL = projectWorldToScreen(-matHalfW, hBot, step.zStart);
    const riserBotR = projectWorldToScreen(matHalfW, hBot, step.zStart);

    const clothGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    if (step.tier === 3 || feverActive) {
      clothGrad.addColorStop(0, '#5E1116');
      clothGrad.addColorStop(0.4, '#8E1D24');
      clothGrad.addColorStop(1, '#73151B');
    } else {
      clothGrad.addColorStop(0, '#173628');
      clothGrad.addColorStop(0.35, '#234F3A');
      clothGrad.addColorStop(0.8, '#285942');
      clothGrad.addColorStop(1, '#1B3E2E');
    }
    ctx.fillStyle = clothGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    const warmPool = ctx.createRadialGradient(
      cx,
      (farL.y + nearL.y) * 0.5,
      8,
      cx,
      (farL.y + nearL.y) * 0.5,
      (nearR.x - nearL.x) * 0.48
    );
    warmPool.addColorStop(0, 'rgba(255, 214, 132, 0.14)');
    warmPool.addColorStop(1, 'rgba(255, 214, 132, 0)');
    ctx.fillStyle = warmPool;
    ctx.fill();

    if (hasConveyor) {
      const trackZ = step.tier === 3 ? 0.78 : step.tier === 2 ? 0.54 : 0.28;
      const tl = projectWorldToScreen(-158, hTop, trackZ);
      const tr = projectWorldToScreen(158, hTop, trackZ);
      ctx.strokeStyle = 'rgba(18, 14, 10, 0.72)';
      ctx.lineWidth = 4.6 * tl.scale;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(230, 190, 110, 0.55)';
      ctx.lineWidth = 1.4 * tl.scale;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -timeSec * 24;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const riserGrad = ctx.createLinearGradient(0, nearL.y, 0, riserBotL.y);
    if (step.tier === 3) {
      riserGrad.addColorStop(0, '#6E1218');
      riserGrad.addColorStop(1, '#3B080C');
    } else if (step.tier === 2) {
      riserGrad.addColorStop(0, '#6E4526');
      riserGrad.addColorStop(0.5, '#4F3019');
      riserGrad.addColorStop(1, '#29170B');
    } else {
      riserGrad.addColorStop(0, '#163325');
      riserGrad.addColorStop(1, '#0C1C14');
    }
    ctx.fillStyle = riserGrad;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(riserBotR.x, riserBotR.y);
    ctx.lineTo(riserBotL.x, riserBotL.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = step.tier === 3 ? '#F2B84B' : step.tier === 2 ? '#8C5A32' : 'rgba(235, 224, 190, 0.45)';
    ctx.lineWidth = step.tier === 1 ? 1.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.stroke();
  });

  // 4. 地垫四角与两侧压边的写实红泥砖头
  const brickSideX = matHalfW - 9;
  drawClayBrick(ctx, -brickSideX, 0, 0.37);
  drawClayBrick(ctx, brickSideX, 0, 0.37);
  drawClayBrick(ctx, -brickSideX, 0, 0.16);
  drawClayBrick(ctx, brickSideX, 0, 0.16);
  drawClayBrick(ctx, -Math.round(matHalfW * 0.58), 0, 0.145);
  drawClayBrick(ctx, Math.round(matHalfW * 0.58), 0, 0.145);

  // 5. 左前角古风红木描金招幌小木牌（「民俗套圈 · 套中带走」）
  const signX = Math.max(38, tarpFL.x + 24);
  const signY = Math.min(626, tarpFL.y - 16);
  ctx.save();
  ctx.translate(signX, signY);
  ctx.rotate(-0.05);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(-20, 14, 44, 6);
  const plaqueG = ctx.createLinearGradient(-21, -22, 21, 16);
  plaqueG.addColorStop(0, '#8C1D22');
  plaqueG.addColorStop(0.5, '#6B1317');
  plaqueG.addColorStop(1, '#420A0D');
  ctx.fillStyle = plaqueG;
  roundRectPath(ctx, -21, -22, 42, 38, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#F2B84B';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#FFE49E';
  ctx.font = 'bold 7.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🏮 民俗套圈', 0, -10);
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-14, -3);
  ctx.lineTo(14, -3);
  ctx.stroke();
  ctx.fillStyle = '#FFF6E5';
  ctx.font = 'bold 7px sans-serif';
  ctx.fillText('套中带走', 0, 7);
  ctx.restore();

  // 6. 青石板地面紧贴前沿贴着的黄黑警示「起投线」胶带（下移至 y=648 把空间留给摊位！）
  const lineY = 648;
  const lineH = 11;
  ctx.save();
  roundRectPath(ctx, 18, lineY, viewWidth - 36, lineH, 2.5);
  ctx.clip();
  ctx.fillStyle = '#F5CA44';
  ctx.fillRect(18, lineY, viewWidth - 36, lineH);
  ctx.fillStyle = '#241E1C';
  for (let sx = 6; sx < viewWidth; sx += 24) {
    ctx.beginPath();
    ctx.moveTo(sx, lineY + lineH);
    ctx.lineTo(sx + 11, lineY + lineH);
    ctx.lineTo(sx + 20, lineY);
    ctx.lineTo(sx + 9, lineY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(242, 184, 75, 0.5)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 18, lineY, viewWidth - 36, lineH, 2.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(28, 18, 12, 0.94)';
  roundRectPath(ctx, cx - 110, lineY - 1, 220, lineH + 2, 3.5);
  ctx.fill();
  ctx.fillStyle = '#FFE49E';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠ 起投线 · 脚尖勿越线 · 套中即拿走 ⚠', cx, lineY + lineH * 0.5);

  ctx.restore();
}

/**
 * 绘制右下角竹编套圈筐（自适应视口右边距，紧凑置于起投区右侧）
 */
export function drawBambooRingBasket(ctx, ringsLeft, skinId, timeSec, viewWidth = 450) {
  const cx = viewWidth - 54;
  const cy = 702;
  const rx = 35;
  const ry = 13.5;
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

  // 筐旁摆着地摊老板标志性的红白扩音小喇叭（大声公）
  ctx.save();
  ctx.translate(cx - 48, cy + 20);
  ctx.rotate(-0.22);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F8F9FA';
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(8, -9);
  ctx.lineTo(8, 5);
  ctx.lineTo(-7, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D93829';
  ctx.fillRect(-10, -3.5, 4, 6);
  ctx.beginPath();
  ctx.ellipse(8, -2, 2.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-5, 2, 3.2, 6);
  ctx.restore();

  // 筐身木质小铭牌
  ctx.fillStyle = 'rgba(26, 14, 8, 0.92)';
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
  const { state, store, viewport } = game;
  if (state.settlement) return;

  const vw = viewport ? viewport.width : 450;
  const centerX = vw * 0.5;
  const baseHandY = 696;
  const basketX = vw - 58;
  const anim = state.handAnim || { phase: 'ready', timer: 0 };
  const feverActive = state.feverTimer > 0;

  // 1. 刚出手后的「向前抖腕跟随 (Wrist Flick Follow-Through)」姿态
  if (anim.phase === 'follow_through') {
    const p = Math.min(1, anim.timer / 0.24);
    const flickLift = Math.sin(p * Math.PI * 0.85) * 26;
    const hx = (anim.releaseX || centerX) + (anim.flickDirX || 0) * 18 * p;
    const hy = (anim.releaseY || baseHandY) - flickLift;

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
  let hx = centerX + Math.sin(timeSec * 2.2) * 3.2;
  let hy = baseHandY + Math.cos(timeSec * 2.7) * 2.0;
  let heldPitch = -0.15;
  let heldRoll = 0.04;
  let ringScale = 1.0;

  if (anim.phase === 'reload') {
    // 从右侧竹编套圈筐平滑抽出一枚新圈回到起投位
    const p = Math.min(1, anim.timer / 0.28);
    const ease = 1 - Math.pow(1 - p, 3);
    hx = basketX + (centerX - basketX) * ease;
    hy = 704 + (baseHandY - 704) * ease - Math.sin(p * Math.PI) * 16;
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
  const innerR = BASE_RING_INNER_RADIUS * (giant ? 1.45 : 1);
  const rx = innerR * ringScale * 1.06;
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

  // 第 D 层：按当前难度分级显示「力度蓄力条 / 出手方向箭头 / 呼吸甜区环」
  if (state.aiming && state.aimParams && state.aimParams.valid) {
    const vis = getAimAssistVisibility(store.profile.difficulty, {
      laserSight: state.activeItemFlags.laser_sight,
      feverActive
    });
    const rq = computeReleaseQuality(state.chargeTimer);
    const power = state.aimParams.power || 0;
    const pose = game.getAimHandPose();

    ctx.save();

    // D1. 出手水平方向短箭头（简单与一般模式显示；困难模式彻底隐藏，仅开定风镜时微显）
    if (vis.showDirectionArrow) {
      const horizAngle = Math.atan2((state.aimParams.aimX - pose.worldX) * 0.56, 98);
      const arrowLen = 46 + power * 18;
      const startX = hx;
      const startY = hy - 14;
      const endX = startX + Math.sin(horizAngle) * arrowLen;
      const endY = startY - Math.cos(horizAngle) * arrowLen;

      ctx.strokeStyle = '#FFE49E';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // 箭头三角尖端
      ctx.save();
      ctx.translate(endX, endY);
      ctx.rotate(horizAngle);
      ctx.fillStyle = '#F2B84B';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(-5.5, 4);
      ctx.lineTo(5.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // D2. 竖向竹木刻度「蓄力力度条 (Power Gauge)」（三档难度均显示，作为盲狙核心远近凭据！）
    if (vis.showPowerBar) {
      const barX = hx > 125 ? hx - 68 : hx + 56;
      const barY = Math.max(682, Math.min(688, hy - 26));
      const barW = 11;
      const barH = 54;

      ctx.fillStyle = 'rgba(26, 16, 11, 0.92)';
      roundRectPath(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 6);
      ctx.fill();
      ctx.strokeStyle = '#D49B54';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const fillH = Math.max(4, Math.round(barH * power));
      const pGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
      pGrad.addColorStop(0, '#3D9970');
      pGrad.addColorStop(0.55, '#F2B84B');
      pGrad.addColorStop(1, '#D93829');
      ctx.fillStyle = pGrad;
      roundRectPath(ctx, barX, barY + barH - fillH, barW, fillH, 4);
      ctx.fill();

      // 前/中/后三排经验刻度横线（不给落点圈，靠力度刻度练手感）
      ctx.strokeStyle = 'rgba(255, 246, 229, 0.55)';
      ctx.lineWidth = 1;
      [0.33, 0.66].forEach((mark) => {
        const my = barY + barH * (1 - mark);
        ctx.beginPath();
        ctx.moveTo(barX, my);
        ctx.lineTo(barX + barW, my);
        ctx.stroke();
      });

      // 力度百分比小牌
      ctx.fillStyle = 'rgba(26, 16, 11, 0.9)';
      roundRectPath(ctx, barX - 20, barY - 20, 52, 15, 4);
      ctx.fill();
      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`力度 ${Math.round(power * 100)}%`, barX + 5.5, barY - 12.5);
    }

    // D3. 呼吸缩圈甜区提示（简单与一般模式显示；困难模式隐藏，凭纯手感盲按）
    if (vis.showSweetSpotRing) {
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 44, 21, heldRoll, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rq.isPerfect ? '#FFD43B' : '#FFF3D6';
      ctx.lineWidth = rq.isPerfect ? 3.0 : 1.8;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 44 * rq.ringFactor, 21 * rq.ringFactor, heldRoll, 0, Math.PI * 2);
      ctx.stroke();

      if (rq.isPerfect) {
        ctx.fillStyle = 'rgba(34, 18, 12, 0.9)';
        roundRectPath(ctx, hx - 64, hy + 24, 128, 17, 5);
        ctx.fill();
        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦ 绝佳抖腕时机! ✦', hx, hy + 32.5);
      }
    }

    ctx.restore();
  } else if (state.throwsCount === 0 && anim.phase === 'ready') {
    const diffCfg = getDifficultyConfig(store.profile.difficulty);
    ctx.save();
    ctx.fillStyle = 'rgba(32, 19, 13, 0.88)';
    roundRectPath(ctx, centerX - 160, 662, 320, 17, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 190, 0.95)';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const guideTxt = diffCfg.id === 'hard'
      ? '🏮 困难盲狙：观灯穗辨风 · 凭手腕朝向与力度条甩圈'
      : diffCfg.id === 'normal'
        ? '👆 一般模式：看方向箭头与力度条估远近 · 快甩或拉弓出手'
        : '👆 简单模式：按住套圈向前快甩或拖拽瞄准圈松手投掷';
    ctx.fillText(guideTxt, centerX, 670.5);
    ctx.restore();
  }
}

export class CanvasUIRenderer {
  constructor() {
    this.hitRegions = [];
    this.regionOffsetX = 0;
  }

  clearRegions() {
    this.hitRegions = [];
    this.regionOffsetX = 0;
  }

  addRegion(id, x, y, w, h, meta = {}) {
    this.hitRegions.push({ id, x: x + this.regionOffsetX, y, w, h, ...meta });
  }

  withCenteredPanel(ctx, viewWidth, fn) {
    const offsetX = Math.max(0, Math.round((viewWidth - 450) * 0.5));
    ctx.save();
    ctx.translate(offsetX, 0);
    const prev = this.regionOffsetX;
    this.regionOffsetX = prev + offsetX;
    try {
      fn(offsetX);
    } finally {
      this.regionOffsetX = prev;
      ctx.restore();
    }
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

  drawNeonButton(ctx, { id, x, y, w, h, label, sublabel = '', primary = false, accent = '#F2B84B', timeSec = 0 }) {
    const pulse = primary ? 1 + 0.015 * Math.sin(timeSec * 4.2) : 1;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.translate(-cx, -cy);

    if (primary) {
      const bg = ctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, '#D93829');
      bg.addColorStop(0.52, '#E8832A');
      bg.addColorStop(1, '#F2B84B');
      ctx.shadowColor = 'rgba(217, 56, 41, 0.45)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = bg;
      roundRectPath(ctx, x, y, w, h, 13);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#FFE8A3';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFDF7';
      ctx.font = '900 17.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = 'rgba(255, 248, 225, 0.92)';
        ctx.fillText(sublabel, cx, cy + 12);
      }
    } else {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
      roundRectPath(ctx, x, y, w, h, 12);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.fillStyle = '#FFF6E5';
      ctx.font = 'bold 14.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, sublabel ? cy - 7 : cy);
      if (sublabel) {
        ctx.fillStyle = accent;
        ctx.font = '10.5px sans-serif';
        ctx.fillText(sublabel, cx, cy + 11);
      }
    }
    ctx.restore();

    if (id) this.addRegion(id, x, y, w, h, { label });
  }

  drawTopStatusPills(ctx, store, audio, safeTop, showBack = false) {
    const y = safeTop + 6;

    if (showBack) {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
      roundRectPath(ctx, 14, y, 64, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('← 返回', 46, y + 17);
      this.addRegion('back_home', 14, y, 64, 34, { label: '返回' });
    } else {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
      roundRectPath(ctx, 14, y, 146, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFF6E5';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`👤 ${store.profile.nickname}`, 24, y + 17);
      this.addRegion('open_leaderboard', 14, y, 146, 34, { label: '排行榜' });
    }

    const pillX = showBack ? 88 : 168;
    ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
    roundRectPath(ctx, pillX, y, 110, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.48)';
    ctx.stroke();
    ctx.fillStyle = '#F2B84B';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${store.getTotalStars()}/30`, pillX + 55, y + 17);

    const coinX = pillX + 118;
    ctx.fillStyle = 'rgba(42, 25, 18, 0.90)';
    roundRectPath(ctx, coinX, y, 104, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.48)';
    ctx.stroke();
    ctx.fillStyle = '#F2B84B';
    ctx.fillText(`🪙 ${store.profile.coins}`, coinX + 52, y + 17);

    const muteX = 398;
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, muteX, y, 38, 34, 10);
    ctx.fill();
    ctx.strokeStyle = audio.muted ? 'rgba(217,56,41,0.65)' : 'rgba(242,184,75,0.5)';
    ctx.stroke();
    ctx.fillStyle = audio.muted ? '#FF8787' : '#FFE49E';
    ctx.font = '15px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', muteX + 19, y + 18);
    this.addRegion('toggle_mute', muteX, y, 38, 34, { label: '音效开关' });
  }

  renderHomeScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    const vw = viewport.width;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.45, vw);
    drawMarketCanopyAndLights(ctx, timeSec, { wind: 0.45, topY: viewport.safeArea.top + 108, viewWidth: vw });
    drawPerspectiveStage(ctx, timeSec, { feverActive: false, hasConveyor: false, viewWidth: vw });

    // 庙会总览页古街地摊陈列：大黄鸭、北冰洋橘子汽水、招财猫、大熊猫、飞天名酒、五爪纯金祥龙
    const demoTargets = [
      { prizeId: 'rubber_duck', x: -130, z: 0.50, bodyRadius: 21.5, height: 50, rarity: 'common', baseScore: 100, pedestalHeight: 0, pedestalMultiplier: 1 },
      { prizeId: 'neon_cola', x: 130, z: 0.50, bodyRadius: 18, height: 58, rarity: 'common', baseScore: 120, pedestalHeight: 0, pedestalMultiplier: 1 },
      { prizeId: 'lucky_cat', x: -68, z: 0.56, bodyRadius: 23, height: 55, rarity: 'rare', baseScore: 180, pedestalHeight: 8, pedestalMultiplier: 1 },
      { prizeId: 'astronaut', x: 0, z: 0.56, bodyRadius: 23, height: 60, rarity: 'rare', baseScore: 240, pedestalHeight: 8, pedestalMultiplier: 1 },
      { prizeId: 'golden_trophy', x: 68, z: 0.56, bodyRadius: 20.5, height: 65, rarity: 'legendary', baseScore: 460, pedestalHeight: 12, pedestalMultiplier: 2 },
      { prizeId: 'cyber_dragon', x: 0, z: 0.78, bodyRadius: 28.5, height: 85, rarity: 'mythic', isBoss: true, baseScore: 850, pedestalHeight: 12, pedestalMultiplier: 2 }
    ];

    const wrappedDemoRing = {
      x: -68,
      y: getBoothSurfaceHeight(0.56) + 9.5,
      z: 0.56,
      innerRadius: BASE_RING_INNER_RADIUS,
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

    // 空中抛物线飞旋竹藤套圈
    const arcPhase = (timeSec * 0.75) % 1;
    const demoZ = 0.24 + arcPhase * 0.34;
    const demoX = 68 * arcPhase;
    const demoY = 30 + Math.sin(arcPhase * Math.PI) * 58;
    const demoRing = {
      x: demoX,
      y: demoY,
      z: demoZ,
      vx: 70,
      innerRadius: BASE_RING_INNER_RADIUS,
      skinId: store.profile.equippedSkin,
      pitch: -0.24 + arcPhase * 0.40,
      roll: 0.10,
      spinPhase: timeSec * 12,
      state: 'flying',
      trail: []
    };
    drawRing25D(ctx, demoRing, timeSec);

    this.withCenteredPanel(ctx, vw, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, false);

      // 主标题区（古镇牌坊匾额喜庆国风）
      const titleY = viewport.safeArea.top + 74;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F2B84B';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText('人间烟火古街夜市 · 传统民俗套圈摊', 225, titleY - 26);

      ctx.shadowColor = 'rgba(217, 56, 41, 0.75)';
      ctx.shadowBlur = 18;
      const titleGrad = ctx.createLinearGradient(85, titleY - 18, 365, titleY + 22);
      titleGrad.addColorStop(0, '#FFF3BF');
      titleGrad.addColorStop(0.5, '#F2B84B');
      titleGrad.addColorStop(1, '#FF8763');
      ctx.fillStyle = titleGrad;
      ctx.font = '900 40px sans-serif';
      ctx.fillText('🏮 老街套圈王', 225, titleY + 7);
      ctx.shadowBlur = 0;

      ctx.fillStyle = 'rgba(255, 244, 224, 0.90)';
      ctx.font = '12px sans-serif';
      ctx.fillText('青石板红砖压毯 · 观灯穗辨风 · 手腕巧劲套好礼', 225, titleY + 33);
      ctx.restore();

      // 底部胡桃木描金操作面板
      ctx.save();
      ctx.fillStyle = 'rgba(30, 18, 13, 0.92)';
      roundRectPath(ctx, 18, 468, 414, 316, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // 醒目的「简单 / 一般 / 困难」三档瞄准难度切换栏
      const curDiff = getDifficultyConfig(store.profile.difficulty);
      DIFFICULTY_LIST.forEach((d, idx) => {
        const dx = 32 + idx * 130;
        const dy = 480;
        const dw = 124;
        const dh = 46;
        const active = d.id === curDiff.id;

        ctx.save();
        ctx.fillStyle = active ? d.badgeColor : 'rgba(52, 32, 23, 0.9)';
        roundRectPath(ctx, dx, dy, dw, dh, 10);
        ctx.fill();
        ctx.lineWidth = active ? 2 : 1.1;
        ctx.strokeStyle = active ? '#FFE8A3' : 'rgba(242, 184, 75, 0.28)';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = active ? '#FFFDF7' : '#FFE8C2';
        ctx.font = 'bold 13.5px sans-serif';
        ctx.fillText(`${d.name} · ${d.scoreMultiplier}x`, dx + dw * 0.5, dy + 16);

        ctx.font = '10px sans-serif';
        ctx.fillStyle = active ? 'rgba(255,255,245,0.92)' : 'rgba(235,210,175,0.72)';
        const modeHint = d.id === 'easy' ? '含轨迹与落点圈' : d.id === 'normal' ? '仅力度+方向箭头' : '纯力度盲狙冲榜';
        ctx.fillText(modeHint, dx + dw * 0.5, dy + 33);
        ctx.restore();

        this.addRegion(`set_diff_${d.id}`, dx, dy, dw, dh, { difficulty: d.id });
      });

      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`当前难度：${curDiff.detailDesc}`, 225, 540);

      const curLvl = store.profile.unlockedLevel;
      const lvlMeta = CAMPAIGN_LEVELS[curLvl - 1] || CAMPAIGN_LEVELS[0];
      const hasProgress = curLvl > 1 || Object.keys(store.profile.levelRecords || {}).length > 0;

      this.drawNeonButton(ctx, {
        id: 'start_campaign',
        x: 34,
        y: 553,
        w: 382,
        h: 56,
        label: `🎯 ${hasProgress ? '继续闯关' : '开始闯关'} · 第 ${curLvl} 摊`,
        sublabel: `${lvlMeta.name}（${lvlMeta.mechanicTag} · ${curDiff.name}模式）`,
        primary: true,
        timeSec
      });

      this.drawNeonButton(ctx, {
        id: 'start_endless',
        x: 34,
        y: 618,
        w: 382,
        h: 48,
        label: '🏮 庙会无尽夜市挑战',
        sublabel: `最高纪录 ${store.profile.endlessBestScore} 分 · 第 ${store.profile.endlessBestWave || 0} 波`,
        accent: '#E8832A',
        timeSec
      });

      const navButtons = [
        { id: 'open_levels', label: '🗺️ 选关', sub: `${curLvl}/10 解锁`, color: '#3D9970' },
        { id: 'open_leaderboard', label: '🏆 排行', sub: '三榜争霸', color: '#F2B84B' },
        { id: 'open_shop', label: '🧺 铺子', sub: '藤圈/法宝', color: '#D93829' },
        { id: 'open_codex', label: '📖 图鉴', sub: `${store.profile.unlockedAchievements.length}/8 荣誉`, color: '#E0A458' }
      ];

      navButtons.forEach((b, i) => {
        const bx = 34 + i * 97;
        this.drawNeonButton(ctx, {
          id: b.id,
          x: bx,
          y: 675,
          w: 91,
          h: 58,
          label: b.label,
          sublabel: b.sub,
          accent: b.color,
          timeSec
        });
      });

      ctx.fillStyle = 'rgba(240, 224, 198, 0.76)';
      ctx.font = '10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('按住套圈向上轻甩或后拉松手即可投出 · 祝君满载而归', 225, 760);
    });
  }

  renderLevelsScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    const curDiff = getDifficultyConfig(store.profile.difficulty);
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const headerY = viewport.safeArea.top + 58;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF6E5';
      ctx.font = '900 23px sans-serif';
      ctx.fillText('🏮 老街十关地摊地图', 225, headerY);

      ctx.fillStyle = curDiff.badgeColor;
      roundRectPath(ctx, 112, headerY + 11, 226, 24, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFE8A3';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FFFDF7';
      ctx.font = 'bold 11px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`出摊难度：${curDiff.fullName} (${curDiff.scoreMultiplier}x) ↻`, 225, headerY + 23);
      this.addRegion('cycle_difficulty', 112, headerY + 11, 226, 24, { label: '切换难度' });

      const startY = headerY + 46;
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
          ? (isBoss ? 'rgba(72, 22, 18, 0.94)' : 'rgba(42, 26, 19, 0.92)')
          : 'rgba(24, 18, 16, 0.76)';
        roundRectPath(ctx, x, y, cardW, cardH, 13);
        ctx.fill();
        ctx.lineWidth = unlocked ? 1.6 : 1;
        ctx.strokeStyle = !unlocked
          ? 'rgba(255,245,225,0.14)'
          : isBoss
            ? '#F2B84B'
            : rec.stars >= 3
              ? '#F2B84B'
              : '#3D9970';
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = unlocked ? (isBoss ? '#F2B84B' : '#8CE99A') : '#8A7E75';
        ctx.font = 'bold 11.5px sans-serif';
        ctx.fillText(`第 ${String(lvl.id).padStart(2, '0')} 摊 · ${lvl.mechanicTag}`, x + 12, y + 20);

        ctx.fillStyle = unlocked ? '#FFF6E5' : '#8A7E75';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(lvl.name, x + 12, y + 44);

        if (unlocked) {
          for (let s = 0; s < 3; s++) {
            ctx.fillStyle = s < rec.stars ? '#F2B84B' : 'rgba(255,245,225,0.18)';
            ctx.font = '16px sans-serif';
            ctx.fillText('★', x + 12 + s * 20, y + 70);
          }
          ctx.fillStyle = 'rgba(255, 240, 215, 0.82)';
          ctx.font = '11px sans-serif';
          ctx.fillText(rec.bestScore > 0 ? `最高 ${rec.bestScore} 分` : `及格 ${lvl.starThresholds[0]} 分`, x + 12, y + 94);

          ctx.fillStyle = isBoss ? '#D93829' : '#3D9970';
          roundRectPath(ctx, x + cardW - 58, y + cardH - 32, 46, 22, 7);
          ctx.fill();
          ctx.fillStyle = '#FFFDF7';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('出摊', x + cardW - 35, y + cardH - 17);

          this.addRegion(`play_level_${lvl.id}`, x, y, cardW, cardH, { levelId: lvl.id });
        } else {
          ctx.fillStyle = 'rgba(190, 175, 160, 0.58)';
          ctx.font = '12px sans-serif';
          ctx.fillText('🔒 通关上一摊解锁', x + 12, y + 78);
        }

        ctx.restore();
      });
    });
  }

  renderPlayingScene(ctx, game, timeSec) {
    const { state, store, effects, viewport } = game;
    const vw = viewport.width;
    const feverActive = state.feverTimer > 0;
    const hasConveyor = state.env.targets.some((t) => t.moveAmp > 0);
    const diffCfg = getDifficultyConfig(store.profile.difficulty);
    const effectiveWind = (state.activeItemFlags.laser_sight || feverActive)
      ? 0
      : state.env.wind * diffCfg.windMultiplier;

    drawNightMarketBackground(ctx, timeSec, effects, feverActive, effectiveWind, vw);
    drawMarketCanopyAndLights(ctx, timeSec, {
      wind: effectiveWind,
      topY: viewport.safeArea.top + 56,
      viewWidth: vw
    });
    drawPerspectiveStage(ctx, timeSec, { feverActive, hasConveyor, wind: effectiveWind, viewWidth: vw });
    effects.renderWindStreaks(ctx, effectiveWind);

    // 1. 按当前难度规则决定是否渲染抛物线轨迹与地面落点光环（一般与困难模式默认隐藏地面落点圈！）
    const vis = getAimAssistVisibility(diffCfg.id, {
      laserSight: state.activeItemFlags.laser_sight,
      feverActive
    });

    let preview = null;
    if (state.aiming && state.aimParams && state.aimParams.valid && (vis.showTrajectory || vis.showLandingReticle)) {
      const rq = computeReleaseQuality(state.chargeTimer);
      const handPose = game.getAimHandPose();
      preview = simulateTrajectory({
        aimX: state.aimParams.aimX,
        aimZ: state.aimParams.aimZ,
        startX: handPose.worldX,
        startY: handPose.worldY,
        wind: state.env.wind,
        difficulty: diffCfg.id,
        isPerfect: rq.isPerfect,
        giantRing: state.activeItemFlags.giant_ring,
        magnetRing: state.activeItemFlags.magnet_ring,
        laserSight: state.activeItemFlags.laser_sight,
        feverActive,
        skinId: store.profile.equippedSkin,
        targets: state.env.targets
      });

      if (vis.showLandingReticle) {
        const land = preview.landingScreen;
        const pf = getStageProjectionMetrics().projFactor;
        const ringRadiusPx = (BASE_RING_INNER_RADIUS * (state.activeItemFlags.giant_ring ? 1.45 : 1) * diffCfg.ringRadiusMultiplier) * land.scale * pf;
        ctx.save();
        ctx.strokeStyle = rq.isPerfect ? '#FFD43B' : '#8CE99A';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.ellipse(land.x, land.y, ringRadiusPx, ringRadiusPx * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 212, 59, 0.16)';
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. 严格三维穿套遮挡映射：
    // 仅当套圈物理上已真正从奖品顶口穿入（caughtTarget 或 enteredTarget）时，才分前后半环穿套绘制；
    // 侧面掠过、投短撞瓶身或高空飞越的套圈一律作为完整圆环按真实三维前后/高低关系绘制，彻底杜绝半环插进瓶肚的视觉穿模！
    const overlappingMap = new Map();
    const standaloneRings = [];

    for (const r of state.activeRings) {
      let hostTarget = null;
      if (r.caughtTarget && !r.caughtTarget.captured) {
        hostTarget = r.caughtTarget;
      } else if (r.state === 'flying' && r.enteredTarget && !r.enteredTarget.captured) {
        hostTarget = r.enteredTarget;
      }

      if (hostTarget) {
        if (!overlappingMap.has(hostTarget)) overlappingMap.set(hostTarget, []);
        overlappingMap.get(hostTarget).push(r);
      } else {
        standaloneRings.push(r);
      }
    }

    const renderQueue = [];
    for (const t of state.env.targets) {
      renderQueue.push({ kind: 'target', z: t.z, obj: t, rings: overlappingMap.get(t) || [] });
    }
    for (const r of standaloneRings) {
      let sortZ = r.z;
      if (r.state === 'flying') {
        for (const t of state.env.targets) {
          if (t.captured) continue;
          const topY = getTargetBaseY(t) + (t.height || 44);
          if (r.y >= topY && Math.abs(r.x - t.x) <= r.innerRadius + (t.bodyRadius || 18) && Math.abs(r.z - t.z) < 0.08) {
            sortZ = Math.min(sortZ, t.z - 0.002);
          }
        }
      }
      renderQueue.push({ kind: 'ring', z: sortZ, obj: r });
    }
    renderQueue.sort((a, b) => b.z - a.z);

    for (const item of renderQueue) {
      if (item.kind === 'target') {
        drawStageTarget(ctx, item.obj, timeSec, item.rings);
      } else {
        drawRing25D(ctx, item.obj, timeSec);
      }
    }

    // 3. 抛物线轨迹参考点（仅简单模式或定风镜辅助时显示）
    if (preview && vis.showTrajectory && vis.trajectoryRatio > 0) {
      const visibleCount = Math.ceil(preview.points.length * vis.trajectoryRatio);
      ctx.save();
      for (let i = 1; i < visibleCount; i++) {
        const pt = preview.points[i];
        const alpha = (1 - i / (visibleCount + 2)) * 0.80;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#FFE49E';
        ctx.beginPath();
        ctx.arc(pt.screen.x, pt.screen.y, Math.max(2.0, 4.2 * pt.screen.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. 起投线右下角竹编套圈筐 + 大声公喇叭 + 第一人称右手握圈/分级力度方向HUD
    drawBambooRingBasket(ctx, state.ringsLeft, store.profile.equippedSkin, timeSec, vw);
    drawFirstPersonHandAndRing(ctx, game, timeSec);

    // 5. 紧凑型局内顶部 HUD 信息栏（释放舞台上方视野）
    this.renderGameplayHUD(ctx, game, timeSec);

    // 6. 紧凑型底部三大主动法宝横条胶囊（释放起投区下方视野）
    this.renderActiveItemsBar(ctx, game);

    // 7. 结算弹窗遮罩
    if (state.settlement) {
      this.renderSettlementModal(ctx, game, timeSec);
    }
  }

  renderGameplayHUD(ctx, game, timeSec) {
    const { state, store, audio, viewport } = game;
    const vw = viewport.width;
    const topY = viewport.safeArea.top + 2;
    const rowH = 34;
    const feverActive = state.feverTimer > 0;
    const diffCfg = getDifficultyConfig(store.profile.difficulty);
    const vis = getAimAssistVisibility(diffCfg.id, {
      laserSight: state.activeItemFlags.laser_sight,
      feverActive
    });

    // 左上角庙会总览按钮
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, 8, topY, 54, rowH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FFE49E';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏠首页', 35, topY + rowH * 0.5);
    this.addRegion('exit_stage', 8, topY, 54, rowH, { label: '返回首页' });

    const muteX = vw - 40;
    const ringPillW = 92;
    const ringPillX = muteX - ringPillW - 5;
    const mainPillX = 67;
    const mainPillW = Math.max(150, ringPillX - mainPillX - 5);

    // 关卡/波次与总分主面板
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, mainPillX, topY, mainPillW, rowH, 10);
    ctx.fill();
    ctx.strokeStyle = feverActive ? '#D93829' : 'rgba(242, 184, 75, 0.48)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFE49E';
    ctx.font = 'bold 10.5px sans-serif';
    const stageTitle = state.mode === 'endless'
      ? `🏮 无尽夜市 · 第${state.wave}波`
      : `第${state.levelDef.id}摊 · ${state.levelDef.name}`;
    ctx.fillText(stageTitle, mainPillX + 10, topY + 11);

    ctx.fillStyle = '#F2B84B';
    ctx.font = '900 14.5px sans-serif';
    ctx.fillText(`${state.score} 分`, mainPillX + 10, topY + 25.5);

    if (state.mode === 'campaign') {
      const nextStar = state.levelDef.starThresholds.find((t) => state.score < t) || state.levelDef.starThresholds[2];
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 240, 215, 0.78)';
      ctx.font = '10px sans-serif';
      ctx.fillText(`目标 ${nextStar}`, mainPillX + mainPillW - 9, topY + 25.5);
    }

    // 剩余套圈与倒计时面板
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, ringPillX, topY, ringPillW, rowH, 10);
    ctx.fill();
    ctx.strokeStyle = state.ringsLeft <= 2 ? '#D93829' : 'rgba(242, 184, 75, 0.52)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.ringsLeft <= 2 ? '#FF8787' : '#FFE49E';
    ctx.font = 'bold 12.5px sans-serif';
    ctx.fillText(
      `⭕ × ${state.ringsLeft}`,
      ringPillX + ringPillW * 0.5,
      state.timeLeft !== null ? topY + 11.5 : topY + 17.5
    );

    if (state.timeLeft !== null) {
      const urgent = state.timeLeft <= 10;
      ctx.fillStyle = urgent ? '#FF6B6B' : '#8CE99A';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText(`⏱ ${Math.ceil(state.timeLeft)}s`, ringPillX + ringPillW * 0.5, topY + 25.5);
    }

    // 静音按钮
    ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
    roundRectPath(ctx, muteX, topY, 32, rowH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.45)';
    ctx.stroke();
    ctx.font = '14px sans-serif';
    ctx.fillText(audio.muted ? '🔇' : '🔊', muteX + 16, topY + 18);
    this.addRegion('toggle_mute', muteX, topY, 32, rowH, { label: '静音' });

    // 第二排紧凑状态与快捷导航条（由于首页直进摊位，玩家可一键切换难度、选关、无尽、排行、铺子）
    const barY = topY + rowH + 4;
    const barH = 22;
    const gap = 4;
    const innerW = vw - 16;

    const navW1 = Math.round(innerW * 0.105); // 选关
    const navW2 = Math.round(innerW * 0.105); // 无尽/闯关
    const navW3 = Math.round(innerW * 0.095); // 榜
    const navW4 = Math.round(innerW * 0.095); // 铺
    const navTotal = navW1 + navW2 + navW3 + navW4 + gap * 4;
    const statusAvail = innerW - navTotal;

    const feverW = Math.round((statusAvail - gap * 2) * 0.34);
    const windW = Math.round((statusAvail - gap * 2) * 0.31);
    const diffW = statusAvail - gap * 2 - feverW - windW;

    let curX = 8;

    // 1) 热力槽
    ctx.fillStyle = 'rgba(34, 20, 14, 0.90)';
    roundRectPath(ctx, curX, barY, feverW, barH, 7);
    ctx.fill();
    const feverRatio = feverActive ? (state.feverTimer / 10) : (state.feverGauge / 100);
    const fillW = Math.max(0, Math.min(feverW - 5, (feverW - 5) * feverRatio));
    if (fillW > 0) {
      const fg = ctx.createLinearGradient(curX + 2.5, barY, curX + feverW, barY);
      fg.addColorStop(0, '#D93829');
      fg.addColorStop(0.55, '#E8832A');
      fg.addColorStop(1, '#F2B84B');
      ctx.fillStyle = fg;
      roundRectPath(ctx, curX + 2.5, barY + 2.5, fillW, barH - 5, 5);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      feverActive ? `🏮2X ${state.feverTimer.toFixed(0)}s` : `🏮热力${Math.round(state.feverGauge)}%`,
      curX + feverW * 0.5,
      barY + barH * 0.5
    );
    curX += feverW + gap;

    // 2) 风向提示
    ctx.fillStyle = 'rgba(34, 20, 14, 0.90)';
    roundRectPath(ctx, curX, barY, windW, barH, 7);
    ctx.fill();
    const windLocked = Boolean(state.activeItemFlags.laser_sight || feverActive);
    const effWind = state.env.wind * diffCfg.windMultiplier;
    const windLabel = formatWindHudLabel(effWind, vis.windHudMode, windLocked);
    ctx.fillStyle = windLocked ? '#8CE99A' : (vis.windHudMode === 'natural' ? '#FFD43B' : '#FFE49E');
    ctx.font = 'bold 9.5px sans-serif';
    ctx.fillText(windLabel, curX + windW * 0.5, barY + barH * 0.5);
    curX += windW + gap;

    // 3) 难度一键切换胶囊
    ctx.fillStyle = diffCfg.badgeColor;
    roundRectPath(ctx, curX, barY, diffW, barH, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 163, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.fillText(`${diffCfg.name}${diffCfg.scoreMultiplier}x↻`, curX + diffW * 0.5, barY + barH * 0.5);
    this.addRegion('cycle_difficulty', curX, barY, diffW, barH, { label: '切换难度' });
    curX += diffW + gap;

    // 4) 顶栏快捷入口胶囊（选关 / 无尽 / 排行 / 铺子）
    const quickNavs = [
      { id: 'open_levels', w: navW1, label: '选关', stroke: 'rgba(61,153,112,0.75)' },
      {
        id: state.mode === 'endless' ? 'start_campaign' : 'start_endless',
        w: navW2,
        label: state.mode === 'endless' ? '闯关' : '无尽',
        stroke: 'rgba(232,131,42,0.75)'
      },
      { id: 'open_leaderboard', w: navW3, label: '排行', stroke: 'rgba(242,184,75,0.75)' },
      { id: 'open_shop', w: navW4, label: '铺子', stroke: 'rgba(217,56,41,0.75)' }
    ];
    quickNavs.forEach((qn) => {
      ctx.fillStyle = 'rgba(42, 25, 18, 0.92)';
      roundRectPath(ctx, curX, barY, qn.w, barH, 7);
      ctx.fill();
      ctx.strokeStyle = qn.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FFE8C2';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(qn.label, curX + qn.w * 0.5, barY + barH * 0.5);
      this.addRegion(qn.id, curX, barY, qn.w, barH, { label: qn.label });
      curX += qn.w + gap;
    });

    // 连中喜报印章（悬浮于右上角第二排下方，不遮挡按钮）
    if (state.combo >= 2) {
      const pulse = 1 + 0.05 * Math.sin(timeSec * 10);
      ctx.save();
      ctx.translate(vw - 36, barY + barH + 15);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#B82028';
      roundRectPath(ctx, -26, -11, 52, 22, 7);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#FFE8A3';
      ctx.font = '900 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🔥${state.combo}连中`, 0, 0);
      ctx.restore();
    }
  }

  renderActiveItemsBar(ctx, game) {
    const { state, store, viewport } = game;
    const vw = viewport.width;
    const y = 746;
    const cardH = 44;
    const gap = 8;
    const sidePad = 10;
    const helpBtnW = 48;
    const itemsAvailW = vw - sidePad * 2 - helpBtnW - gap * 3;
    const cardW = Math.floor(itemsAvailW / 3);

    ITEM_LIST.forEach((item, idx) => {
      const x = sidePad + idx * (cardW + gap);
      const count = store.profile.items[item.id] || 0;
      const active = Boolean(state.activeItemFlags[item.id]);

      ctx.save();
      ctx.fillStyle = active ? 'rgba(61, 153, 112, 0.30)' : 'rgba(36, 22, 15, 0.92)';
      roundRectPath(ctx, x, y, cardW, cardH, 10);
      ctx.fill();
      ctx.lineWidth = active ? 2.0 : 1.1;
      ctx.strokeStyle = active ? '#FFE8A3' : 'rgba(242, 184, 75, 0.28)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = item.color;
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText(`${item.icon} ${item.shortName}`, x + 8, y + 15);

      ctx.textAlign = 'right';
      ctx.fillStyle = count > 0 ? '#FFF6E5' : '#F2B84B';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(active ? '已启用' : (count > 0 ? `×${count}` : `🪙${item.cost}`), x + cardW - 8, y + 15);

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255, 240, 215, 0.76)';
      ctx.font = '9.5px sans-serif';
      const shortHint = item.id === 'giant_ring'
        ? '圈口+45% 稳套重奖'
        : item.id === 'magnet_ring'
          ? '巧劲牵引吸重奖'
          : '定风稳流 辅瞄准';
      ctx.fillText(shortHint, x + 8, y + 32);
      ctx.restore();

      if (!state.settlement) {
        this.addRegion(`use_item_${item.id}`, x, y, cardW, cardH, { itemId: item.id });
      }
    });

    // 右侧醒目的「? 法宝说明」提示按钮
    const helpX = sidePad + 3 * (cardW + gap);
    ctx.save();
    ctx.fillStyle = 'rgba(54, 31, 20, 0.95)';
    roundRectPath(ctx, helpX, y, helpBtnW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = '#F2B84B';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 13px sans-serif';
    ctx.fillText('? 说明', helpX + helpBtnW * 0.5, y + 15.5);
    ctx.fillStyle = 'rgba(255, 240, 215, 0.82)';
    ctx.font = '9.5px sans-serif';
    ctx.fillText('法宝详解', helpX + helpBtnW * 0.5, y + 32);
    ctx.restore();

    if (!state.settlement) {
      this.addRegion('open_item_help', helpX, y, helpBtnW, cardH, { label: '法宝说明' });
    }
  }

  renderSettlementModal(ctx, game, timeSec) {
    const { state, viewport } = game;
    const vw = viewport.width;
    const s = state.settlement;
    const diffCfg = getDifficultyConfig(s.difficulty || game.store.profile.difficulty);

    ctx.fillStyle = 'rgba(12, 8, 6, 0.82)';
    ctx.fillRect(0, 0, vw, 800);

    this.withCenteredPanel(ctx, vw, () => {
      ctx.save();
      ctx.fillStyle = '#2B1912';
      roundRectPath(ctx, 34, 170, 382, 438, 20);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = s.passed ? '#F2B84B' : '#D93829';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = s.passed ? '#FFE8A3' : '#FF8787';
      ctx.font = '900 27px sans-serif';
      const headline = state.mode === 'endless'
        ? '🏮 庙会夜市战报'
        : (s.passed ? '🎉 满载而归 · 过关!' : '💡 再练练手腕准能中');
      ctx.fillText(headline, 225, 216);

      if (state.mode === 'campaign') {
        for (let i = 0; i < 3; i++) {
          const lit = i < s.stars;
          ctx.font = '38px sans-serif';
          ctx.fillStyle = lit ? '#F2B84B' : 'rgba(255,245,225,0.16)';
          ctx.fillText('★', 165 + i * 60, 268);
        }
      } else {
        ctx.fillStyle = '#F2B84B';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`一路闯到第 ${state.wave} 波老街大摊`, 225, 266);
      }

      ctx.fillStyle = 'rgba(18, 10, 7, 0.65)';
      roundRectPath(ctx, 56, 298, 338, 164, 13);
      ctx.fill();

      const rows = state.mode === 'campaign'
        ? [
            ['挑战难度倍率', `${diffCfg.name}模式 (${diffCfg.scoreMultiplier}x)`],
            ['摊位套中得分', `${s.baseScore} 分`],
            ['余圈折算彩头', `+${s.ringBonus} 分`],
            ['最终总分 / 赏钱', `${s.finalScore} 分  (+🪙${s.coinsEarned})`]
          ]
        : [
            ['挑战难度倍率', `${diffCfg.name}模式 (${diffCfg.scoreMultiplier}x)`],
            ['本局最终总分', `${s.finalScore} 分`],
            ['最高连中纪录', `${state.bestSessionCombo} 连中`],
            ['本局入账铜钱', `+🪙 ${s.coinsEarned}`]
          ];

      rows.forEach(([k, v], idx) => {
        const ry = 324 + idx * 33;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255, 240, 215, 0.82)';
        ctx.font = '13px sans-serif';
        ctx.fillText(k, 76, ry);

        ctx.textAlign = 'right';
        ctx.fillStyle = idx === 0 ? '#8CE99A' : '#F2B84B';
        ctx.font = 'bold 13.5px sans-serif';
        ctx.fillText(v, 374, ry);
      });
      ctx.restore();

      this.drawNeonButton(ctx, {
        id: 'settlement_retry',
        x: 58,
        y: 482,
        w: 158,
        h: 48,
        label: '🔄 再套一局',
        accent: '#3D9970',
        timeSec
      });

      if (state.mode === 'campaign' && s.passed && state.levelDef.id < 10) {
        this.drawNeonButton(ctx, {
          id: 'settlement_next',
          x: 234,
          y: 482,
          w: 158,
          h: 48,
          label: '▶ 下一摊位',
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
          label: '🏆 查看街坊榜',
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
        label: '返回老街摊口',
        accent: 'rgba(242,184,75,0.45)',
        timeSec
      });
    });
  }

  renderLeaderboardScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState, adapter } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const topY = viewport.safeArea.top + 56;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF6E5';
      ctx.font = '900 23px sans-serif';
      ctx.fillText('🏆 老街套圈风云榜', 225, topY);

      const tabs = [
        { id: 'campaign', label: '闯关总分榜' },
        { id: 'endless', label: '无尽极限榜' },
        { id: 'stars', label: '十摊金星榜' }
      ];
      const activeTab = uiState.leaderboardTab || 'campaign';
      tabs.forEach((t, idx) => {
        const tx = 20 + idx * 138;
        const ty = topY + 22;
        const selected = activeTab === t.id;
        ctx.fillStyle = selected ? '#D93829' : 'rgba(42, 25, 18, 0.90)';
        roundRectPath(ctx, tx, ty, 132, 36, 10);
        ctx.fill();
        ctx.strokeStyle = selected ? '#FFE8A3' : 'rgba(242, 184, 75, 0.35)';
        ctx.lineWidth = selected ? 1.6 : 1;
        ctx.stroke();

        ctx.fillStyle = selected ? '#FFFDF7' : '#FFE8C2';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.label, tx + 66, ty + 18);
        this.addRegion(`lb_tab_${t.id}`, tx, ty, 132, 36, { tab: t.id });
      });

      const board = store.getLeaderboard(activeTab);
      const me = board.find((e) => e.isPlayer);

      const cardY = topY + 68;
      ctx.fillStyle = 'rgba(56, 30, 20, 0.94)';
      roundRectPath(ctx, 20, cardY, 410, 66, 14);
      ctx.fill();
      ctx.strokeStyle = '#F2B84B';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFE8A3';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`我的排名：第 ${me.rank} 名 · ${store.profile.nickname}`, 34, cardY + 23);

      const valUnit = activeTab === 'stars' ? `★ ${me.value} 星` : `${me.value} 分`;
      const promoTxt = me.promotion > 0 ? `  ↑ 晋升 ${me.promotion} 名!` : '  困难1.85x冲榜更快!';
      ctx.fillStyle = '#8CE99A';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText(`当前战绩：${valUnit}${promoTxt}`, 34, cardY + 46);

      this.drawNeonButton(ctx, {
        id: 'edit_nickname',
        x: 280,
        y: cardY + 14,
        w: 68,
        h: 38,
        label: '✎ 改名',
        accent: '#3D9970',
        timeSec
      });
      this.drawNeonButton(ctx, {
        id: 'cycle_nickname',
        x: 354,
        y: cardY + 14,
        w: 66,
        h: 38,
        label: '🎲 名号',
        accent: '#F2B84B',
        timeSec
      });

      const listStartY = cardY + 78;
      const rowH = 44;
      board.slice(0, 11).forEach((entry, i) => {
        const ry = listStartY + i * (rowH + 5);
        if (ry + rowH > 786) return;
        const entryDiff = getDifficultyConfig(entry.difficulty || 'normal');

        ctx.save();
        ctx.fillStyle = entry.isPlayer
          ? 'rgba(61, 153, 112, 0.28)'
          : i < 3
            ? 'rgba(62, 32, 22, 0.92)'
            : 'rgba(34, 21, 16, 0.86)';
        roundRectPath(ctx, 20, ry, 410, rowH, 10);
        ctx.fill();
        if (entry.isPlayer || i < 3) {
          ctx.strokeStyle = entry.isPlayer ? '#8CE99A' : (i === 0 ? '#FFD43B' : i === 1 ? '#E9ECEF' : '#E09F3E');
          ctx.lineWidth = entry.isPlayer ? 1.8 : 1.1;
          ctx.stroke();
        }

        ctx.textAlign = 'center';
        ctx.font = 'bold 14px sans-serif';
        const medal = entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`;
        ctx.fillStyle = entry.rank <= 3 ? '#FFD43B' : '#D8C8B8';
        ctx.fillText(medal, 44, ry + 22);

        ctx.textAlign = 'left';
        ctx.fillStyle = entry.isPlayer ? '#8CE99A' : '#FFF6E5';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(entry.nickname, 72, ry + 17);

        ctx.fillStyle = 'rgba(240, 222, 195, 0.68)';
        ctx.font = '10px sans-serif';
        ctx.fillText(entry.tag, 72, ry + 34);

        const sealX = 198;
        ctx.fillStyle = entryDiff.badgeColor;
        roundRectPath(ctx, sealX, ry + 13, 38, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#FFFDF7';
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(entryDiff.name, sealX + 19, ry + 22.5);

        if (entry.isPlayer && entry.promotion > 0) {
          ctx.fillStyle = '#FFD43B';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`↑+${entry.promotion}`, 244, ry + 23);
        }

        ctx.textAlign = 'right';
        ctx.fillStyle = '#F2B84B';
        ctx.font = '900 15px sans-serif';
        ctx.fillText(activeTab === 'stars' ? `★ ${entry.value}` : `${entry.value}`, 414, ry + 23);
        ctx.restore();
      });

      if (adapter && adapter.platform === 'wx') {
        adapter.postOpenDataMessage({ type: 'RENDER_FRIENDS', tab: activeTab });
      }
    });
  }

  renderShopScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const topY = viewport.safeArea.top + 56;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF6E5';
      ctx.font = '900 22px sans-serif';
      ctx.fillText('🧺 老街藤圈作坊 & 法宝铺', 225, topY);

      let curY = topY + 24;
      RING_SKINS.forEach((skin) => {
        const unlocked = store.profile.unlockedSkins.includes(skin.id);
        const equipped = store.profile.equippedSkin === skin.id;

        ctx.save();
        ctx.fillStyle = equipped ? 'rgba(61, 153, 112, 0.24)' : 'rgba(40, 24, 17, 0.90)';
        roundRectPath(ctx, 20, curY, 410, 74, 14);
        ctx.fill();
        ctx.strokeStyle = equipped ? '#8CE99A' : 'rgba(242, 184, 75, 0.24)';
        ctx.lineWidth = equipped ? 2 : 1;
        ctx.stroke();

        drawRingHalf(
          ctx,
          {
            innerRadius: 22,
            skinId: skin.id,
            pitch: 0.08,
            roll: Math.sin(timeSec * 2) * 0.14,
            spinPhase: timeSec * 4,
            state: 'ready'
          },
          'full',
          timeSec,
          { x: 58, y: curY + 37, scale: 0.95 }
        );

        ctx.textAlign = 'left';
        ctx.fillStyle = skin.outerColor;
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(skin.name, 98, curY + 25);

        ctx.fillStyle = 'rgba(255, 240, 215, 0.80)';
        ctx.font = '11px sans-serif';
        ctx.fillText(skin.desc.slice(0, 21), 98, curY + 48);

        const btnLabel = equipped
          ? '使用中'
          : unlocked
            ? '换上'
            : skin.minStars > 0 && store.getTotalStars() >= skin.minStars
              ? '免费领'
              : `🪙 ${skin.cost}`;

        this.drawNeonButton(ctx, {
          id: `skin_action_${skin.id}`,
          x: 326,
          y: curY + 18,
          w: 90,
          h: 38,
          label: btnLabel,
          primary: !equipped && unlocked,
          accent: equipped ? '#8CE99A' : '#F2B84B',
          timeSec
        });
        ctx.restore();

        curY += 84;
      });

      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('⚡ 地摊闯关法宝补货（点击购买 +1）', 22, curY + 14);

      this.drawNeonButton(ctx, {
        id: 'open_item_help',
        x: 336,
        y: curY - 2,
        w: 94,
        h: 24,
        label: '? 法宝说明',
        accent: '#F2B84B',
        timeSec
      });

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
          sublabel: `添置 +1 · 🪙${item.cost}`,
          accent: item.color,
          timeSec
        });
      });
    });
  }

  renderCodexScene(ctx, game, timeSec) {
    const { store, audio, effects, viewport, uiState } = game;
    drawNightMarketBackground(ctx, timeSec, effects, false, 0.2, viewport.width);

    this.withCenteredPanel(ctx, viewport.width, () => {
      this.drawTopStatusPills(ctx, store, audio, viewport.safeArea.top, true);

      const topY = viewport.safeArea.top + 54;
      const subTab = uiState.codexTab || 'prizes';

      const tabs = [
        { id: 'prizes', label: `📖 地摊好物图鉴 (${Object.keys(store.profile.prizeCounts).length}/${PRIZE_LIST.length})` },
        { id: 'achievements', label: `🏅 老街荣誉章 (${store.profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})` }
      ];
      tabs.forEach((t, i) => {
        const tx = 20 + i * 208;
        const selected = subTab === t.id;
        ctx.fillStyle = selected ? '#D93829' : 'rgba(42, 25, 18, 0.90)';
        roundRectPath(ctx, tx, topY, 202, 38, 11);
        ctx.fill();
        ctx.strokeStyle = selected ? '#FFE8A3' : 'rgba(242, 184, 75, 0.32)';
        ctx.stroke();
        ctx.fillStyle = selected ? '#FFFDF7' : '#FFE8C2';
        ctx.font = 'bold 12.5px sans-serif';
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
          ctx.fillStyle = isSelected ? 'rgba(61, 153, 112, 0.25)' : 'rgba(38, 23, 16, 0.88)';
          roundRectPath(ctx, x, y, cellW, cellH, 12);
          ctx.fill();
          ctx.strokeStyle = isSelected ? '#8CE99A' : (count > 0 ? 'rgba(242,184,75,0.52)' : 'rgba(255,245,225,0.14)');
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.stroke();

          ctx.globalAlpha = count > 0 || prize.isHazard ? 1 : 0.48;
          drawPrizeArtwork(ctx, prize.id, x + cellW * 0.5, y + 58, 0.78, timeSec, { static: count === 0 });
          ctx.globalAlpha = 1;

          ctx.textAlign = 'center';
          ctx.fillStyle = count > 0 ? '#FFF6E5' : '#A8988A';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(prize.name.replace('镇摊之宝·', ''), x + cellW * 0.5, y + 76);

          ctx.fillStyle = prize.isHazard ? '#FF8787' : '#F2B84B';
          ctx.font = '10px sans-serif';
          ctx.fillText(count > 0 ? `套中 ×${count}` : `${prize.rarityLabel}`, x + cellW * 0.5, y + 90);
          ctx.restore();

          this.addRegion(`select_prize_${prize.id}`, x, y, cellW, cellH, { prizeId: prize.id });
        });

        const detailY = 668;
        ctx.fillStyle = 'rgba(42, 25, 18, 0.95)';
        roundRectPath(ctx, 20, detailY, 410, 110, 14);
        ctx.fill();
        ctx.strokeStyle = '#F2B84B';
        ctx.stroke();

        drawPrizeArtwork(ctx, selectedPrize.id, 66, detailY + 78, 1.05, timeSec);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFE8A3';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`${selectedPrize.name} [${selectedPrize.rarityLabel}]`, 114, detailY + 28);
        ctx.fillStyle = '#8CE99A';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(
          `基础分值：${selectedPrize.baseScore > 0 ? '+' : ''}${selectedPrize.baseScore} 分 · 累计套中 ${store.profile.prizeCounts[selectedPrize.id] || 0} 次`,
          114,
          detailY + 50
        );
        ctx.fillStyle = '#FFF4E0';
        ctx.font = '11px sans-serif';
        ctx.fillText(selectedPrize.desc.slice(0, 25), 114, detailY + 72);
        if (selectedPrize.desc.length > 25) {
          ctx.fillText(selectedPrize.desc.slice(25), 114, detailY + 90);
        }
      } else {
        let ay = topY + 52;
        ACHIEVEMENTS.forEach((ach) => {
          const done = store.profile.unlockedAchievements.includes(ach.id);
          ctx.save();
          ctx.fillStyle = done ? 'rgba(61, 153, 112, 0.22)' : 'rgba(38, 23, 16, 0.88)';
          roundRectPath(ctx, 20, ay, 410, 68, 13);
          ctx.fill();
          ctx.strokeStyle = done ? '#F2B84B' : 'rgba(255,245,225,0.14)';
          ctx.stroke();

          ctx.font = '26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ach.icon, 54, ay + 36);

          ctx.textAlign = 'left';
          ctx.fillStyle = done ? '#FFE8A3' : '#FFF6E5';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText(ach.name, 86, ay + 24);

          ctx.fillStyle = 'rgba(255, 240, 215, 0.78)';
          ctx.font = '11px sans-serif';
          ctx.fillText(ach.desc, 86, ay + 46);

          ctx.textAlign = 'right';
          ctx.fillStyle = done ? '#8CE99A' : '#F2B84B';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(done ? '✓ 已达成' : `+🪙${ach.rewardCoins}`, 414, ay + 35);
          ctx.restore();

          ay += 76;
        });
      }
    });
  }

  /**
   * 绘制「📜 老街三大法宝详解」国风说明弹窗（支持局内与铺子随时查阅，拦截底层点击防止误投）
   */
  renderItemHelpModal(ctx, game, timeSec) {
    const { store, viewport } = game;
    const vw = viewport.width;

    // 覆盖底层所有区域，防止点击弹窗或遮罩时误触投圈或底层按钮
    this.clearRegions();
    this.addRegion('close_item_help', 0, 0, vw, 800, { label: '关闭遮罩' });

    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 4, 0.80)';
    ctx.fillRect(0, 0, vw, 800);
    ctx.restore();

    this.withCenteredPanel(ctx, vw, () => {
      const cardX = 22;
      const cardY = 128;
      const cardW = 406;
      const cardH = 544;

      // 拦截卡片内部空白点击，防止误关
      this.addRegion('noop_modal_card', cardX, cardY, cardW, cardH, { label: '法宝说明卡片' });

      ctx.save();
      const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      bgGrad.addColorStop(0, '#361E15');
      bgGrad.addColorStop(1, '#22130D');
      ctx.fillStyle = bgGrad;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#F2B84B';
      ctx.stroke();

      // 顶部标题与右上角关闭按钮
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFE8A3';
      ctx.font = '900 21px sans-serif';
      ctx.fillText('📜 老街三大法宝说明', 225, cardY + 32);

      ctx.fillStyle = 'rgba(255, 240, 215, 0.72)';
      ctx.font = '11px sans-serif';
      ctx.fillText('巧借老街法宝相助，高台名酒祥龙轻松入袋', 225, cardY + 54);

      ctx.fillStyle = 'rgba(72, 36, 24, 0.95)';
      roundRectPath(ctx, cardX + cardW - 42, cardY + 12, 30, 30, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 184, 75, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFE49E';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('✕', cardX + cardW - 27, cardY + 27);
      this.addRegion('close_item_help', cardX + cardW - 42, cardY + 12, 30, 30, { label: '关闭' });

      const detailSpecs = [
        {
          item: ITEM_LIST[0],
          lines: [
            '本投换用超大宽口竹藤圈（圈口内径扩大 +45%），',
            '容错率大幅提升，稳套高台大件名酒、祥龙与走马移动目标！'
          ]
        },
        {
          item: ITEM_LIST[1],
          lines: [
            '套圈飞出后半程自动向落点附近的高分重奖柔和牵引修正，',
            '并自动避开扎手仙人掌，专治移动走马展架与高台大奖！'
          ]
        },
        {
          item: ITEM_LIST[2],
          lines: [
            '本投完全免疫古巷横风吹偏，并按难度提供瞄准参考：',
            '简单显全轨迹与落点 · 一般显前段轨迹 · 困难显出手方向线。'
          ]
        }
      ];

      detailSpecs.forEach(({ item, lines }, idx) => {
        const iy = cardY + 76 + idx * 116;
        const count = store.profile.items[item.id] || 0;

        ctx.fillStyle = 'rgba(20, 11, 8, 0.68)';
        roundRectPath(ctx, cardX + 16, iy, cardW - 32, 104, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(242, 184, 75, 0.30)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // 左侧圆形徽章图标
        ctx.fillStyle = 'rgba(64, 36, 22, 0.95)';
        ctx.beginPath();
        ctx.arc(cardX + 46, iy + 32, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = item.color;
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(item.icon, cardX + 46, iy + 33);

        // 名称与库存/单价标签
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFE8A3';
        ctx.font = 'bold 14.5px sans-serif';
        ctx.fillText(`${item.name}（${item.shortName}）`, cardX + 74, iy + 25);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#8CE99A';
        ctx.font = 'bold 11.5px sans-serif';
        ctx.fillText(`持有 ×${count}  |  🪙${item.cost}/个`, cardX + cardW - 28, iy + 25);

        // 两行清晰机制说明
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255, 244, 224, 0.88)';
        ctx.font = '10.8px sans-serif';
        ctx.fillText(lines[0], cardX + 72, iy + 54);
        ctx.fillText(lines[1], cardX + 72, iy + 76);
      });

      // 底部使用窍门提示条
      const tipY = cardY + 428;
      ctx.fillStyle = 'rgba(61, 153, 112, 0.18)';
      roundRectPath(ctx, cardX + 16, tipY, cardW - 32, 46, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 233, 154, 0.40)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFE8C2';
      ctx.font = '10.5px sans-serif';
      ctx.fillText('💡 窍门：投圈前点击下方对应法宝即可在本投启用（再点可取消）；', 225, tipY + 15);
      ctx.fillText('库存为 0 时点击可直接用铜钱添置，套中红福袋也有机会免费获得！', 225, tipY + 32);
      ctx.restore();

      this.drawNeonButton(ctx, {
        id: 'close_item_help',
        x: cardX + 94,
        y: cardY + 486,
        w: 218,
        h: 44,
        label: '知道了 · 继续套圈',
        primary: true,
        timeSec
      });
    });
  }
}
