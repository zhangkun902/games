import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  STAGE_BOUNDS,
  getBoothSurfaceHeight,
  getTargetBaseY,
  getPrizeProfileRadius,
  getStageProjectionMetrics,
  setStageViewWidth,
  screenToWorldAtNearPlane,
  isRingPendingCatch,
  projectWorldToScreen,
  computeReleaseQuality,
  screenAimToLaunchParams,
  computeFlickLaunchParams,
  createRingFlight,
  simulateTrajectory,
  stepRingFlight,
  evaluateRingLanding,
  getComboMultiplier,
  calculateCatchScore
} from '../src/core/physics.js';
import { PRIZE_LIST, ACTIVE_ITEMS } from '../src/data/prizes.js';
import {
  DEFAULT_DIFFICULTY,
  getDifficultyConfig,
  getAimAssistVisibility,
  formatWindHudLabel
} from '../src/data/difficulties.js';
import { RING_SKINS } from '../src/data/skins.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import {
  CAMPAIGN_LEVELS,
  instantiateLevelTargets,
  generateEndlessWave,
  evaluateLevelSettlement
} from '../src/data/levels.js';
import { createMemoryAdapter } from '../src/platform/index.js';
import { GameProfileStore } from '../src/state/storage.js';
import { NeonRingTossGame } from '../src/game.js';
import { bootstrapNeonRingToss } from '../src/main.js';
import { buildWeChatMiniGame } from '../scripts/build-wx.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('2.5D perspective projection scales monotonically with depth and height', () => {
  setStageViewWidth(450);
  const near = projectWorldToScreen(0, 0, 0.2);
  const far = projectWorldToScreen(0, 0, 0.8);
  assert.ok(near.scale > far.scale, 'near scale should be larger than far scale');
  assert.ok(near.y > far.y, 'near floor should be lower on canvas than far floor');

  const elevated = projectWorldToScreen(0, 30, 0.5);
  const ground = projectWorldToScreen(0, 0, 0.5);
  assert.ok(elevated.y < ground.y, 'elevated object should project higher on screen');

  // Verify close-up 3D camera gives an expansive vertical booth span (> 400px)
  const frontMat = projectWorldToScreen(0, 0, 0.14);
  const backTierTop = projectWorldToScreen(0, 36, 0.98);
  const verticalSpan = frontMat.y - backTierTop.y;
  assert.ok(verticalSpan > 410, `expected close-up booth vertical span > 410px, got ${verticalSpan.toFixed(1)}`);

  // Verify responsive wide stage projection (e.g. 560x800 wide panel) and exact near-plane inverse
  setStageViewWidth(560);
  const wideCenter = projectWorldToScreen(0, 0, 0.5);
  assert.equal(wideCenter.x, 280);
  const inv = screenToWorldAtNearPlane(310, 696, 560);
  const reproj = projectWorldToScreen(inv.worldX, inv.worldY, 0);
  assert.ok(Math.abs(reproj.x - 310) < 0.01 && Math.abs(reproj.y - 696) < 0.01);
  assert.ok(getStageProjectionMetrics().projFactor > 1.24);
  setStageViewWidth(450);
});

test('Parabolic trajectory, crosswind drift, Laser Sight immunity, and Perfect Release', () => {
  const noWind = simulateTrajectory({ aimX: 40, aimZ: 0.54, wind: 0 });
  assert.ok(Math.abs(noWind.landingWorld.x - 40) < 0.01);
  assert.ok(Math.abs(noWind.landingWorld.z - 0.54) < 0.01);

  const windy = simulateTrajectory({ aimX: 40, aimZ: 0.54, wind: 2.0, laserSight: false });
  assert.ok(windy.landingWorld.x > 50, 'positive crosswind should push ring to the right');

  const laserProtected = simulateTrajectory({ aimX: 40, aimZ: 0.54, wind: 2.0, laserSight: true });
  assert.ok(Math.abs(laserProtected.landingWorld.x - 40) < 0.01, 'laser sight should neutralize wind');

  // Sweet-spot Perfect Release check (ringFactor == 1.0 when cycle == 0.65 / 0.9)
  const sweetTime = (0.65 / 0.9) * 1.3;
  const rq = computeReleaseQuality(sweetTime);
  assert.equal(rq.isPerfect, true);
  assert.equal(rq.scoreMultiplier, 1.25);

  // Upward push aim & downward slingshot aim both produce valid launch params
  const pushUp = screenAimToLaunchParams({ x: 225, y: 680 }, { x: 265, y: 520 });
  const pullDown = screenAimToLaunchParams({ x: 225, y: 600 }, { x: 185, y: 710 });
  assert.equal(pushUp.valid, true);
  assert.equal(pullDown.valid, true);
  assert.ok(pushUp.aimX > 0 && pullDown.aimX > 0);
});

test('Collision detection covers Swish, Edge Catch, Rim Bounce, Hazard, and Giant Ring single-target exclusivity', () => {
  const lvlTargets = instantiateLevelTargets({
    targets: [
      { prizeId: 'lucky_cat', x: 0, z: 0.5 },
      { prizeId: 'rubber_duck', x: 32, z: 0.5 },
      { prizeId: 'bomb_peg', x: -100, z: 0.5 }
    ]
  });

  // 1. Hollow Swish
  const swishRing = createRingFlight({ aimX: 0, aimZ: 0.5 });
  swishRing.x = 2;
  swishRing.z = 0.5;
  const swishRes = evaluateRingLanding(swishRing, lvlTargets);
  assert.equal(swishRes.outcome, 'swish');
  assert.equal(swishRes.hits.length, 1);

  // 2. Edge Wobble Catch
  const edgeRing = createRingFlight({ aimX: 0, aimZ: 0.5 });
  edgeRing.x = 14;
  edgeRing.z = 0.5;
  const edgeRes = evaluateRingLanding(edgeRing, lvlTargets);
  assert.equal(edgeRes.outcome, 'edge_catch');

  // 3. Rim Physical Bounce
  const bounceRing = createRingFlight({ aimX: 0, aimZ: 0.5 });
  const singleTarget = [lvlTargets[0]];
  bounceRing.x = 32;
  bounceRing.z = 0.5;
  const bounceRes = evaluateRingLanding(bounceRing, singleTarget);
  assert.equal(bounceRes.outcome, 'rim_bounce');
  assert.ok(bounceRes.bouncedTarget);

  // 4. Giant Ring between two tightly adjacent prizes strictly catches ONLY the closest 1 prize and merely nudges the neighbor!
  const giantRing = createRingFlight({ aimX: 12, aimZ: 0.5, giantRing: true, difficulty: 'easy' });
  giantRing.x = 12;
  giantRing.z = 0.5;
  const giantRes = evaluateRingLanding(giantRing, lvlTargets);
  assert.equal(giantRes.multiCatch, false, 'single rigid ring must never claim multiCatch');
  assert.equal(giantRes.hits.length, 1, 'Giant Ring must strictly catch at most 1 prize');
  assert.equal(giantRes.hits[0].target, lvlTargets[0]);
  assert.ok(Math.abs(lvlTargets[1].hitTiltVel) > 0, 'grazed neighbor prize should wobble without being caught');

  // 5. Bomb Peg Hazard
  const bombRing = createRingFlight({ aimX: -100, aimZ: 0.5 });
  bombRing.x = -100;
  bombRing.z = 0.5;
  const bombRes = evaluateRingLanding(bombRing, lvlTargets);
  assert.equal(bombRes.outcome, 'hazard');
});

test('Combo, Swish, Perfect, Pedestal 2X, and FEVER scoring formula', () => {
  assert.equal(getComboMultiplier(1), 1.0);
  assert.equal(getComboMultiplier(3), 1.5);
  assert.equal(getComboMultiplier(10), 2.5);

  const score = calculateCatchScore({
    baseScore: 200,
    pedestalMultiplier: 2,
    isSwish: true,
    isPerfect: true,
    combo: 3,
    feverActive: true,
    multiCatch: false
  });
  // 200 * 2 (pedestal) * 1.5 (swish) * 1.25 (perfect) * 1.5 (combo3) * 2.0 (fever) = 2250
  assert.equal(score, 2250);
});

test('10 Campaign levels, 13 prizes, 5 skins, 8 achievements, and Boss shield mechanics', () => {
  assert.equal(CAMPAIGN_LEVELS.length, 10);
  assert.ok(PRIZE_LIST.length >= 13);
  assert.equal(RING_SKINS.length, 5);
  assert.equal(ACHIEVEMENTS.length, 8);
  assert.equal(Object.keys(ACTIVE_ITEMS).length, 3);

  // Level 8 is 60s timed, Level 10 features Cyber Dragon Boss with shield
  assert.equal(CAMPAIGN_LEVELS[7].timeLimit, 60);
  const bossSpec = CAMPAIGN_LEVELS[9].targets.find((t) => t.prizeId === 'cyber_dragon');
  assert.ok(bossSpec);
  assert.equal(bossSpec.shieldHp, 1);

  // Verify 2-hit shield break -> capture in live NeonRingTossGame simulation
  const adapter = createMemoryAdapter();
  const game = new NeonRingTossGame(adapter);
  game.startCampaignLevel(7);
  const trophy = game.state.env.targets.find((t) => t.prizeId === 'golden_trophy');
  assert.equal(trophy.shieldHp, 1);

  // Disable wind for deterministic hit test
  game.state.env.wind = 0;
  game.state.env.windRange = [0, 0];

  // First hit breaks shield and bounces off dome
  const r1 = game.tossAtWorld(trophy.x, trophy.z, { perfect: true });
  while (r1.state === 'flying') {
    game.update(0.02);
  }
  assert.equal(trophy.shieldHp, 0);
  assert.equal(trophy.captured, false);
  assert.equal(r1.state, 'bouncing', 'ring should physically bounce off the shattered shield dome');

  // Second hit slides down over the trophy and settles on base before finalizing capture
  const r2 = game.tossAtWorld(trophy.x, trophy.z, { perfect: true });
  while (r2.state === 'flying') {
    game.update(0.02);
  }
  assert.equal(r2.state, 'sliding_down', 'swished ring should enter sliding_down state over the prize');
  assert.equal(trophy.captured, false, 'prize should stay visible while ring slides down');

  while (isRingPendingCatch(r2)) {
    game.update(0.02);
  }
  assert.equal(trophy.captured, true);
  assert.ok(game.state.score > 500);

  // Endless wave 5 spawns Boss wave
  const wave5 = generateEndlessWave(5);
  assert.equal(wave5.isBossWave, true);
  assert.ok(wave5.targets.some((t) => t.prizeId === 'cyber_dragon'));
});

test('3D stepped booth, neck-hang suspense, multi-bounce table slide, Flick gesture, and last-ring settlement guard', () => {
  // 1. Stepped 3-tier heights
  assert.equal(getBoothSurfaceHeight(0.28), 0);
  assert.equal(getBoothSurfaceHeight(0.54), 18);
  assert.equal(getBoothSurfaceHeight(0.78), 36);

  // 2. Fast upward Flick gesture recognition
  const flick = computeFlickLaunchParams(
    [
      { x: 225, y: 675, t: 100 },
      { x: 238, y: 632, t: 140 },
      { x: 252, y: 575, t: 180 }
    ],
    { x: 225, y: 675 },
    { x: 252, y: 575 }
  );
  assert.ok(flick && flick.valid);
  assert.equal(flick.mode, 'flick');
  assert.ok(flick.power > 0.35);
  assert.ok(flick.aimX > 0);

  // 3. Last-ring neck_hang -> sliding_down -> resting_caught must NOT prematurely open settlement modal
  const adapter = createMemoryAdapter();
  const game = new NeonRingTossGame(adapter);
  game.startCampaignLevel(1);
  game.state.ringsLeft = 1;
  const duck = game.state.env.targets[0];

  // Aim slightly off-center to trigger Edge Catch (neck_hang) + hand follow-through
  const edgeRing = game.tossAtWorld(duck.x + 12, duck.z, { perfect: false });
  assert.equal(game.state.ringsLeft, 0);
  assert.equal(game.state.handAnim.phase, 'follow_through');

  while (edgeRing.state === 'flying') {
    game.update(0.02);
  }
  assert.equal(edgeRing.state, 'neck_hang');
  assert.ok(Math.abs(duck.hitTiltVel) > 0 || Math.abs(duck.hitTilt) > 0, 'target should physically wobble when hit');
  assert.equal(game.state.settlement, null, 'settlement modal must NOT trigger while last ring hangs on neck');

  // Advance into sliding_down, still no premature settlement
  while (edgeRing.state === 'neck_hang') {
    game.update(0.02);
  }
  assert.equal(edgeRing.state, 'sliding_down');
  assert.equal(game.state.settlement, null, 'settlement modal must wait until sliding & base rest complete');

  // Finish resting_caught -> score awarded
  while (isRingPendingCatch(edgeRing)) {
    game.update(0.02);
  }
  assert.equal(duck.captured, true);
  assert.ok(game.state.score >= 100);

  // 4. Missed throw performs multi-bounce decay on wooden booth step and slides to resting_miss
  const game2 = new NeonRingTossGame(createMemoryAdapter());
  game2.startCampaignLevel(1);
  // Aim into empty space between targets on Tier 2
  const missRing = game2.tossAtWorld(0, 0.54, { perfect: false });
  while (missRing.state === 'flying') {
    game2.update(0.02);
  }
  assert.equal(missRing.state, 'bouncing');
  while (missRing.state === 'bouncing') {
    game2.update(0.02);
  }
  assert.ok(missRing.bounceCount >= 2, 'missed ring should bounce multiple times on the wooden booth');
  assert.equal(missRing.state, 'resting_miss');
});

test('Easy / Normal / Hard 3-difficulty aim visibility, ring physics scaling, wind scaling, and 1.0x/1.35x/1.85x score multipliers', () => {
  assert.equal(DEFAULT_DIFFICULTY, 'normal');

  // 1. Aiming aid visibility contract across 3 difficulties
  const easyVis = getAimAssistVisibility('easy');
  assert.equal(easyVis.showPowerBar, true);
  assert.equal(easyVis.showDirectionArrow, true);
  assert.equal(easyVis.showTrajectory, true);
  assert.equal(easyVis.showLandingReticle, true);
  assert.equal(easyVis.showSweetSpotRing, true);

  const normalVis = getAimAssistVisibility('normal');
  assert.equal(normalVis.showPowerBar, true);
  assert.equal(normalVis.showDirectionArrow, true);
  assert.equal(normalVis.showTrajectory, false, 'normal mode must hide trajectory dots by default');
  assert.equal(normalVis.showLandingReticle, false, 'normal mode must hide ground landing circle');

  const hardVis = getAimAssistVisibility('hard');
  assert.equal(hardVis.showPowerBar, true);
  assert.equal(hardVis.showDirectionArrow, false, 'hard mode must hide direction arrow by default');
  assert.equal(hardVis.showTrajectory, false);
  assert.equal(hardVis.showLandingReticle, false);
  assert.equal(hardVis.showSweetSpotRing, false);
  assert.ok(formatWindHudLabel(1.8, hardVis.windHudMode, false).includes('观灯穗辨风'));

  // Laser sight active item adapts reasonably without giving ground circle in Normal/Hard
  const normalLaser = getAimAssistVisibility('normal', { laserSight: true });
  assert.equal(normalLaser.showTrajectory, true);
  assert.equal(normalLaser.showLandingReticle, false);
  const hardLaser = getAimAssistVisibility('hard', { laserSight: true });
  assert.equal(hardLaser.showDirectionArrow, true);
  assert.equal(hardLaser.showLandingReticle, false);

  // 2. Ring inner radius, restitution, and wind drift scaling
  const ringEasy = createRingFlight({ aimX: 0, aimZ: 0.6, wind: 1.6, difficulty: 'easy' });
  const ringNormal = createRingFlight({ aimX: 0, aimZ: 0.6, wind: 1.6, difficulty: 'normal' });
  const ringHard = createRingFlight({ aimX: 0, aimZ: 0.6, wind: 1.6, difficulty: 'hard' });

  assert.ok(ringEasy.innerRadius > ringNormal.innerRadius && ringNormal.innerRadius > ringHard.innerRadius);
  assert.ok(ringHard.rimBounceRestitution > ringNormal.rimBounceRestitution);
  assert.ok(ringEasy.ax < ringNormal.ax && ringNormal.ax < ringHard.ax);

  // 3. Score multipliers: 1.0x / 1.35x / 1.85x
  const sEasy = calculateCatchScore({ baseScore: 200, difficulty: 'easy' });
  const sNormal = calculateCatchScore({ baseScore: 200, difficulty: 'normal' });
  const sHard = calculateCatchScore({ baseScore: 200, difficulty: 'hard' });
  assert.equal(sEasy, 200);
  assert.equal(sNormal, 270);
  assert.equal(sHard, 370);

  // 4. Difficulty persistence & leaderboard difficulty badge
  const adapter = createMemoryAdapter();
  const store = new GameProfileStore(adapter);
  assert.equal(store.profile.difficulty, 'normal');
  store.setDifficulty('hard');
  assert.equal(getDifficultyConfig(store.profile.difficulty).scoreMultiplier, 1.85);
  store.recordCampaignSettlement(1, { passed: true, stars: 3, finalScore: 2400, coinsEarned: 120, difficulty: 'hard' });
  const reloaded = new GameProfileStore(adapter);
  assert.equal(reloaded.profile.difficulty, 'hard');
  const me = reloaded.getLeaderboard('campaign').find((e) => e.isPlayer);
  assert.equal(me.difficulty, 'hard');
});

test('Anti-clipping 3D swept collision: bottle body side-wall bounce, bottle cap rim bounce, and top-only entry', () => {
  const [sodaBottle] = instantiateLevelTargets({
    targets: [{ prizeId: 'neon_cola', x: 0, z: 0.28 }]
  });
  const baseY = getTargetBaseY(sodaBottle);
  const topY = baseY + sodaBottle.height;

  // 1a. Short throw (z=0.142, dist≈46.9) clears narrow bottle cap (42.5) then hits wider glass belly (49.0) at y < topY
  const shortRing = createRingFlight({ aimX: 0, aimZ: 0.142, targets: [sodaBottle] });
  let shortStep = null;
  while (shortRing.state === 'flying') {
    const res = stepRingFlight(shortRing, 0.016, [sodaBottle]);
    if (res.landed) {
      shortStep = res;
      break;
    }
  }
  assert.ok(shortStep && shortStep.collision3D);
  assert.equal(shortStep.collision3D.outcome, 'rim_bounce', 'short throw hitting bottle front belly must bounce, never catch');
  assert.equal(shortStep.collision3D.bouncedTarget.hitSide, true);
  assert.equal(shortRing.enteredTarget, null);
  const shortProfileR = getPrizeProfileRadius(sodaBottle, shortRing.y - baseY);
  const shortDist = Math.hypot(shortRing.x - sodaBottle.x, (shortRing.z - sodaBottle.z) * STAGE_BOUNDS.zWorldSpan);
  assert.ok(
    shortDist >= shortRing.outerRadius + shortProfileR,
    `side-wall pushback must prevent any clipping into bottle belly (${shortDist} >= ${shortRing.outerRadius + shortProfileR})`
  );

  // 1b. Low-arc throw aimed directly at bottle center (x=0, z=0.28) whose vy is too low to clear topY
  const lowFlatRing = createRingFlight({ aimX: 0, aimZ: 0.28, startY: 16, targets: [sodaBottle] });
  lowFlatRing.vy = 180; // peaks around y ≈ 29 < topY (45), flying straight into middle of bottle body
  let lowStep = null;
  while (lowFlatRing.state === 'flying') {
    const res = stepRingFlight(lowFlatRing, 0.016, [sodaBottle]);
    if (res.landed) {
      lowStep = res;
      break;
    }
  }
  assert.ok(lowStep && lowStep.collision3D);
  assert.equal(lowStep.collision3D.outcome, 'rim_bounce', 'low throw hitting bottle middle body must bounce, never catch');
  assert.equal(lowStep.collision3D.bouncedTarget.hitSide, true);
  const lowProfileR = getPrizeProfileRadius(sodaBottle, lowFlatRing.y - baseY);
  const lowDist = Math.hypot(lowFlatRing.x - sodaBottle.x, (lowFlatRing.z - sodaBottle.z) * STAGE_BOUNDS.zWorldSpan);
  assert.ok(lowDist >= lowFlatRing.outerRadius + lowProfileR, 'low throw must be pushed outside bottle wall');

  // 2. Ring tube hitting the bottle cap from above (hitCrown: true)
  const capHitRing = createRingFlight({ aimX: 29, aimZ: 0.28, targets: [sodaBottle] });
  let capStep = null;
  while (capHitRing.state === 'flying') {
    const res = stepRingFlight(capHitRing, 0.016, [sodaBottle]);
    if (res.landed) {
      capStep = res;
      break;
    }
  }
  assert.ok(capStep && capStep.collision3D);
  assert.equal(capStep.collision3D.outcome, 'rim_bounce', 'ring tube hitting bottle cap must bounce off');
  assert.equal(capStep.collision3D.bouncedTarget.hitCrown, true);
  assert.ok(capHitRing.y >= topY, 'crown bounce should occur right atop bottle cap');

  // 3. Proper high-arc toss aimed at bottle center enters strictly from above topY and captures cleanly
  const adapter = createMemoryAdapter();
  const game = new NeonRingTossGame(adapter);
  game.startCampaignLevel(1);
  const liveBottle = game.state.env.targets.find((t) => t.prizeId === 'neon_cola');
  const goodRing = game.tossAtWorld(liveBottle.x, liveBottle.z, { perfect: true });
  let maxFlightY = 0;
  while (isRingPendingCatch(goodRing)) {
    game.update(0.016);
    if (goodRing.y > maxFlightY) maxFlightY = goodRing.y;
    if (goodRing.enteredTarget === liveBottle || goodRing.caughtTarget === liveBottle) {
      const localH = Math.max(0, goodRing.y - getTargetBaseY(liveBottle));
      const profR = getPrizeProfileRadius(liveBottle, localH);
      const centerOffset = Math.hypot(goodRing.x - liveBottle.x, (goodRing.z - liveBottle.z) * STAGE_BOUNDS.zWorldSpan);
      assert.ok(
        centerOffset <= goodRing.innerRadius - profR,
        `sliding ring inner hole must wrap outside bottle contour without clipping (${centerOffset} <= ${goodRing.innerRadius - profR})`
      );
    }
  }
  assert.ok(maxFlightY > getTargetBaseY(liveBottle) + liveBottle.height, 'high-arc throw must clear bottle top');
  assert.equal(liveBottle.captured, true);
});

test('Leaderboard sorting, rank promotion tracking, nickname persistence, and level unlock', () => {
  const adapter = createMemoryAdapter();
  const store = new GameProfileStore(adapter);

  assert.equal(store.getLeaderboard('campaign').length, 11);
  assert.equal(store.getLeaderboard('campaign').find((e) => e.isPlayer).rank, 11);

  const lvl1 = CAMPAIGN_LEVELS[0];
  const settlement = evaluateLevelSettlement({
    levelDef: lvl1,
    score: 1200,
    ringsLeft: 4,
    allCleared: true
  });
  assert.equal(settlement.stars, 3);
  assert.equal(settlement.ringBonus, 240);

  store.recordCampaignSettlement(1, settlement);
  assert.equal(store.profile.unlockedLevel, 2);

  const boardAfter = store.getLeaderboard('campaign');
  const playerRow = boardAfter.find((e) => e.isPlayer);
  assert.ok(playerRow.rank < 11, 'player should climb past initial rivals');
  assert.ok(playerRow.promotion > 0, 'rank promotion delta should be recorded');

  store.setNickname('赛博套圈宗师');
  const reloaded = new GameProfileStore(adapter);
  assert.equal(reloaded.profile.nickname, '赛博套圈宗师');
  assert.equal(reloaded.getTotalStars(), 3);
});

test('WeChat Mini Game build-wx export has zero DOM references and boots in mocked wx runtime', () => {
  const buildInfo = buildWeChatMiniGame();
  assert.ok(fs.existsSync(path.join(buildInfo.outDir, 'game.js')));
  assert.ok(fs.existsSync(path.join(buildInfo.outDir, 'game.json')));
  assert.ok(fs.existsSync(path.join(buildInfo.outDir, 'project.config.json')));
  assert.ok(fs.existsSync(path.join(buildInfo.outDir, 'open-data-context', 'index.js')));

  const bundleCode = fs.readFileSync(buildInfo.bundlePath, 'utf8');
  assert.equal(/document\./.test(bundleCode), false, 'wx bundle must not touch document DOM');

  // Create minimal 2D canvas context mock and run bundle inside Node VM
  const noop = () => {};
  const gradMock = { addColorStop: noop };
  const ctxMock = new Proxy(
    {
      createLinearGradient: () => gradMock,
      createRadialGradient: () => gradMock,
      measureText: () => ({ width: 40 })
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return noop;
      },
      set(target, prop, val) {
        target[prop] = val;
        return true;
      }
    }
  );

  let rafCallback = null;
  const wxStorage = new Map();
  const wxMock = {
    getSystemInfoSync: () => ({
      windowWidth: 390,
      windowHeight: 844,
      pixelRatio: 3,
      safeArea: { top: 47, bottom: 810 }
    }),
    getMenuButtonBoundingClientRect: () => ({ top: 48, bottom: 80, left: 290, right: 378 }),
    createCanvas: () => ({
      width: 450,
      height: 800,
      getContext: () => ctxMock
    }),
    getOpenDataContext: () => ({
      canvas: { width: 380, height: 440 },
      postMessage: noop
    }),
    onTouchStart: noop,
    onTouchMove: noop,
    onTouchEnd: noop,
    onTouchCancel: noop,
    getStorageSync: (k) => wxStorage.get(k) || '',
    setStorageSync: (k, v) => wxStorage.set(k, v),
    setUserCloudStorage: noop,
    vibrateShort: noop
  };

  const sandbox = {
    wx: wxMock,
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Map,
    Set,
    Promise,
    requestAnimationFrame: (cb) => {
      rafCallback = cb;
      return 1;
    },
    cancelAnimationFrame: noop,
    setTimeout,
    clearTimeout
  };
  sandbox.globalThis = sandbox;

  vm.runInNewContext(bundleCode, sandbox);
  assert.ok(sandbox.__NEON_RING_TOSS_WX__, 'WeChat game instance should initialize');
  assert.ok(rafCallback, 'Main loop should schedule animation frame');

  // Step a couple frames across scenes to verify zero runtime exceptions in wx mode
  assert.equal(sandbox.__NEON_RING_TOSS_WX__.scene, 'home', 'wx boot should show the Canvas home screen by default');
  rafCallback(16);
  sandbox.__NEON_RING_TOSS_WX__.startCampaignLevel(10);
  rafCallback(32);
  sandbox.__NEON_RING_TOSS_WX__.scene = 'leaderboard';
  rafCallback(48);
  sandbox.__NEON_RING_TOSS_WX__.stop();
});

test('Regression suite: Giant Ring single-target accuracy, Ghost lock-on, silent rim bounce, Item Help modal, and direct boot', () => {
  // 1. Giant Ring thrown at one prize while another prize sits right beside it (dx=44, Easy mode 1.08x * 1.45x):
  //    MUST strictly capture ONLY 1 target, while the grazed neighbor wobbles and NEVER disappears!
  const game = new NeonRingTossGame(createMemoryAdapter());
  game.store.setDifficulty('easy');
  game.startCampaignLevel(1);
  game.state.env.targets = instantiateLevelTargets({
    targets: [
      { prizeId: 'lucky_cat', x: 0, z: 0.50 },
      { prizeId: 'rubber_duck', x: 44, z: 0.50 },
      { prizeId: 'astronaut', x: 0, z: 0.78 }
    ]
  });
  const [catTarget, neighborDuck] = game.state.env.targets;
  game.state.activeItemFlags.giant_ring = true;
  const giantThrow = game.tossAtWorld(catTarget.x + 10, catTarget.z, { perfect: true });
  let sawNeighborWobble = false;
  while (isRingPendingCatch(giantThrow)) {
    game.update(0.016);
    if (Math.abs(neighborDuck.hitTiltVel) > 0 || Math.abs(neighborDuck.hitTilt) > 0) {
      sawNeighborWobble = true;
    }
  }
  const capturedList = game.state.env.targets.filter((t) => t.captured);
  assert.equal(capturedList.length, 1, 'Giant Ring must capture strictly 1 prize');
  assert.equal(catTarget.captured, true);
  assert.equal(neighborDuck.captured, false, 'grazed neighbor prize must NEVER disappear');
  assert.equal(sawNeighborWobble, true, 'grazed neighbor prize should physically wobble when brushed by giant ring');
  assert.equal(game.store.profile.multiCatchCount, 0);

  // 2. Shadow-puppet (isGhost) target stays 100% solid once ring enters its top, even across ghostPeriod vanish phase
  const ghostGame = new NeonRingTossGame(createMemoryAdapter());
  ghostGame.startCampaignLevel(9);
  ghostGame.state.env.wind = 0;
  ghostGame.state.env.windRange = [0, 0];
  const ghostBag = ghostGame.state.env.targets.find((t) => t.isGhost && !t.shieldHp);
  // Position elapsed right before 0.65 vanish threshold so ring enters while solid, then time crosses >0.65 during neck_hang/slide
  ghostBag.ghostOffset = 0;
  ghostBag.ghostPeriod = 3.2;
  ghostGame.state.env.elapsed = 3.2 * 0.44; // enters at ~0.61 (<0.65 solid), then hangs/slides across 0.65..0.87 shadow window!
  ghostGame.update(0.016);
  assert.equal(ghostBag.ghostSolid, true);

  const ghostRing = ghostGame.tossAtWorld(ghostBag.x + 10, ghostBag.z, { perfect: false });
  let enteredSeen = false;
  while (isRingPendingCatch(ghostRing)) {
    ghostGame.update(0.016);
    if (ghostRing.enteredTarget === ghostBag || ghostRing.caughtTarget === ghostBag) {
      enteredSeen = true;
      assert.equal(ghostBag.ghostSolid, true, 'ghost target must stay locked solid throughout hang & slide');
    }
  }
  assert.equal(enteredSeen, true);
  assert.equal(ghostBag.captured, true);

  // 3. Rim bounce spawns ZERO floating text ("撞瓶身弹开" / "磕瓶口弹开" removed)
  const bounceGame = new NeonRingTossGame(createMemoryAdapter());
  bounceGame.startCampaignLevel(1);
  const bottle = bounceGame.state.env.targets.find((t) => t.prizeId === 'neon_cola');
  const bounceRing = bounceGame.tossAtWorld(bottle.x + 29, bottle.z, { perfect: false });
  while (bounceRing.state === 'flying') {
    bounceGame.update(0.016);
  }
  assert.equal(bounceRing.state, 'bouncing');
  assert.equal(
    bounceGame.effects.floatingTexts.length,
    0,
    'rim bounce must not spawn any floating bounce text'
  );

  // 4. Item Help (? 说明) modal opens, blocks accidental ring throws underneath, and closes cleanly
  const modalGame = new NeonRingTossGame(createMemoryAdapter());
  modalGame.startCampaignLevel(1);
  const ringsBefore = modalGame.state.ringsLeft;
  modalGame.handleRegionAction({ id: 'open_item_help' });
  assert.equal(modalGame.uiState.showItemHelp, true);

  // Attempt pointer drag/throw while modal is open -> must NOT aim or consume ring
  modalGame.handlePointerDown({ x: 225, y: 696, timestamp: 100 });
  modalGame.handlePointerMove({ x: 225, y: 500, timestamp: 140 });
  modalGame.handlePointerUp({ x: 225, y: 500, timestamp: 180 });
  assert.equal(modalGame.state.ringsLeft, ringsBefore, 'modal must block accidental ring throws');
  assert.equal(modalGame.state.aiming, false);

  // Reopen & close via close_item_help action
  modalGame.handleRegionAction({ id: 'open_item_help' });
  assert.equal(modalGame.uiState.showItemHelp, true);
  modalGame.handleRegionAction({ id: 'close_item_help' });
  assert.equal(modalGame.uiState.showItemHelp, false);

  // 5. Default boot presents the Canvas home screen directly & root index.html mounts the game canvas with zero intermediate landing card
  const booted = bootstrapNeonRingToss({ adapter: createMemoryAdapter() });
  assert.equal(booted.scene, 'home', 'opening the game should present the Canvas home screen as homepage');
  booted.stop();

  const rootHtml = fs.readFileSync(path.resolve(rootDir, '..', 'index.html'), 'utf8');
  assert.ok(rootHtml.includes('id="game-canvas"') && rootHtml.includes('./ring-toss/src/main.js'), 'root index.html should directly render the game canvas');
  assert.equal(rootHtml.includes('立即出摊'), false, 'root index.html must not contain old HTML landing card');
});

