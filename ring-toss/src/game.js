import { SynthAudioEngine } from './audio/synthAudio.js';
import {
  setStageViewWidth,
  screenToWorldAtNearPlane,
  getBoothSurfaceHeight,
  getTargetBaseY,
  filterValidMultiCatchHits,
  isRingPendingCatch,
  projectWorldToScreen,
  computeReleaseQuality,
  screenAimToLaunchParams,
  computeFlickLaunchParams,
  createRingFlight,
  stepRingFlight,
  evaluateRingLanding,
  calculateCatchScore
} from './core/physics.js';
import { ITEM_LIST } from './data/prizes.js';
import { getDifficultyConfig } from './data/difficulties.js';
import {
  getLevelById,
  instantiateLevelTargets,
  generateEndlessWave,
  updateStageEnvironment,
  evaluateLevelSettlement
} from './data/levels.js';
import { GameProfileStore } from './state/storage.js';
import { EffectsManager } from './render/effects.js';
import { CanvasUIRenderer } from './render/uiRenderer.js';

export class NeonRingTossGame {
  constructor(adapter) {
    this.adapter = adapter;
    this.store = new GameProfileStore(adapter);
    this.audio = new SynthAudioEngine({ muted: this.store.profile.muted });
    this.effects = new EffectsManager();
    this.ui = new CanvasUIRenderer();

    this.scene = 'home'; // 'home' | 'levels' | 'playing' | 'leaderboard' | 'shop' | 'codex'
    this.uiState = {
      leaderboardTab: 'campaign',
      codexTab: 'prizes',
      selectedPrizeId: 'cyber_dragon',
      showItemHelp: false
    };

    this.timeSec = 0;
    this.lastFrameMs = null;
    this.rafId = null;
    this.running = false;
    this.viewport = this.adapter.getViewport();
    setStageViewWidth(this.viewport.width);

    this.state = this.createEmptyPlayState();
    this.bindInput();
  }

  createEmptyPlayState() {
    const lvl = getLevelById(1);
    const cx = this.viewport ? this.viewport.width * 0.5 : 225;
    return {
      mode: 'campaign',
      levelDef: lvl,
      wave: 1,
      score: 0,
      ringsLeft: lvl.rings,
      timeLeft: null,
      combo: 0,
      bestSessionCombo: 0,
      feverGauge: 0,
      feverTimer: 0,
      throwsCount: 0,
      aiming: false,
      aimStart: null,
      aimCurrent: null,
      aimParams: null,
      pointerHistory: [],
      handAnim: {
        phase: 'ready', // 'ready' | 'follow_through' | 'reload'
        timer: 0,
        releaseX: cx,
        releaseY: 696,
        flickDirX: 0
      },
      chargeTimer: 0,
      activeItemFlags: {
        giant_ring: false,
        magnet_ring: false,
        laser_sight: false
      },
      activeRings: [],
      endSettleDelay: 0,
      settlement: null,
      env: {
        elapsed: 0,
        wind: 0,
        targetWind: 0,
        windChangeTimer: 1,
        windRange: [0, 0],
        targets: []
      }
    };
  }

  bindInput() {
    this.adapter.onPointerDown((pt) => this.handlePointerDown(pt));
    this.adapter.onPointerMove((pt) => this.handlePointerMove(pt));
    this.adapter.onPointerUp((pt) => this.handlePointerUp(pt));
    this.adapter.onResize(() => {
      this.viewport = this.adapter.getViewport();
      setStageViewWidth(this.viewport.width);
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (nowMs) => {
      if (!this.running) return;
      if (this.lastFrameMs === null) this.lastFrameMs = nowMs;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;
      this.update(dt);
      this.render();
      this.rafId = this.adapter.requestFrame(loop);
    };
    this.rafId = this.adapter.requestFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      this.adapter.cancelFrame(this.rafId);
      this.rafId = null;
    }
  }

  startCampaignLevel(levelId) {
    const lvl = getLevelById(levelId);
    this.ui.clearRegions();
    this.scene = 'playing';
    this.state = {
      ...this.createEmptyPlayState(),
      mode: 'campaign',
      levelDef: lvl,
      ringsLeft: lvl.rings,
      timeLeft: lvl.timeLimit,
      env: {
        elapsed: 0,
        wind: 0,
        targetWind: lvl.windRange[1] * 0.6,
        windChangeTimer: 3.2,
        windRange: [...lvl.windRange],
        targets: instantiateLevelTargets(lvl)
      }
    };
    this.effects.pushToast(`第 ${lvl.id} 关：${lvl.name}`, lvl.subtitle, '#00F5D4');
  }

  startEndlessMode() {
    const wave1 = generateEndlessWave(1);
    this.ui.clearRegions();
    this.scene = 'playing';
    this.state = {
      ...this.createEmptyPlayState(),
      mode: 'endless',
      wave: 1,
      ringsLeft: 10,
      timeLeft: null,
      env: {
        elapsed: 0,
        wind: 0,
        targetWind: 0,
        windChangeTimer: 3.5,
        windRange: [...wave1.windRange],
        targets: wave1.targets
      }
    };
    this.effects.pushToast('♾️ 无尽街机挑战开启', '清空奖品晋级下一波 · 每3连击奖+1圈!', '#FF2A85');
  }

  recordPointerSample(pt) {
    const rawNow = typeof this.adapter.now === 'function' ? this.adapter.now() : 0;
    const nowMs = rawNow > 0 ? rawNow : this.timeSec * 1000;
    this.state.pointerHistory.push({ x: pt.x, y: pt.y, t: nowMs });
    const cutoff = nowMs - 140;
    while (this.state.pointerHistory.length > 2 && this.state.pointerHistory[0].t < cutoff) {
      this.state.pointerHistory.shift();
    }
  }

  /**
   * 计算瞄准期间第一人称右手与持圈的跟手坐标及三维倾角
   */
  getAimHandPose() {
    const vw = this.viewport ? this.viewport.width : 450;
    const centerX = vw * 0.5;
    const baseY = 696;

    if (!this.state.aiming || !this.state.aimStart || !this.state.aimCurrent) {
      const near = screenToWorldAtNearPlane(centerX, baseY, vw);
      return {
        screenX: centerX,
        screenY: baseY,
        worldX: near.worldX,
        worldY: near.worldY,
        pitch: -0.15,
        roll: 0.04
      };
    }

    const dx = this.state.aimCurrent.x - this.state.aimStart.x;
    const dy = this.state.aimCurrent.y - this.state.aimStart.y;
    const power = this.state.aimParams && this.state.aimParams.valid ? this.state.aimParams.power : 0;
    const maxOffX = Math.round(vw * 0.25);

    let offsetX;
    let offsetY;
    let roll;
    let pitch;

    if (dy <= 0) {
      offsetX = Math.max(-maxOffX, Math.min(maxOffX, dx * 0.52));
      offsetY = Math.max(-42, Math.min(10, dy * 0.24));
      roll = Math.max(-0.26, Math.min(0.26, dx * 0.0024));
      pitch = -0.18 - power * 0.22;
    } else {
      offsetX = Math.max(-maxOffX, Math.min(maxOffX, dx * 0.44));
      offsetY = Math.max(0, Math.min(30, dy * 0.26));
      roll = Math.max(-0.26, Math.min(0.26, -dx * 0.0024));
      pitch = -0.20 - power * 0.24;
    }

    const screenX = centerX + offsetX;
    const screenY = baseY + offsetY;
    const near = screenToWorldAtNearPlane(screenX, screenY, vw);

    return {
      screenX,
      screenY,
      worldX: near.worldX,
      worldY: near.worldY,
      pitch,
      roll
    };
  }

  handlePointerDown(pt) {
    this.audio.unlock();

    // 法宝说明弹窗打开时优先响应弹窗区域，严禁穿透到底层误触发拉弓投圈
    if (this.uiState.showItemHelp) {
      const modalHit = this.ui.findRegionAt(pt.x, pt.y);
      if (modalHit) {
        this.handleRegionAction(modalHit);
      } else {
        this.uiState.showItemHelp = false;
      }
      return;
    }

    const hit = this.ui.findRegionAt(pt.x, pt.y);
    if (hit) {
      this.handleRegionAction(hit);
      return;
    }

    if (this.scene === 'playing' && !this.state.settlement && this.state.ringsLeft > 0) {
      this.state.aiming = true;
      this.state.aimStart = pt;
      this.state.aimCurrent = pt;
      this.state.chargeTimer = 0;
      this.state.pointerHistory = [];
      this.recordPointerSample(pt);
      this.state.handAnim.phase = 'ready';
      this.state.handAnim.timer = 0;
      this.state.aimParams = screenAimToLaunchParams(pt, pt);
    }
  }

  handlePointerMove(pt) {
    if (this.scene === 'playing' && this.state.aiming) {
      this.state.aimCurrent = pt;
      this.recordPointerSample(pt);
      const flickPreview = computeFlickLaunchParams(this.state.pointerHistory, this.state.aimStart, pt);
      this.state.aimParams = flickPreview || screenAimToLaunchParams(this.state.aimStart, pt);
    }
  }

  handlePointerUp(pt) {
    if (this.scene !== 'playing' || !this.state.aiming) return;
    this.state.aimCurrent = pt;
    this.recordPointerSample(pt);

    // 优先检测是否触发了拟真「向前快甩 (Flick)」手势，否则回退为拖拽/拉弓瞄准参数
    const flickParams = computeFlickLaunchParams(this.state.pointerHistory, this.state.aimStart, pt);
    const params = flickParams || screenAimToLaunchParams(this.state.aimStart, pt);
    const releasePose = this.getAimHandPose();

    this.state.aiming = false;
    this.state.pointerHistory = [];
    if (params.valid && this.state.ringsLeft > 0 && !this.state.settlement) {
      this.launchRingWithParams(params, null, releasePose);
    }
  }

  handleRegionAction(region) {
    const { id } = region;

    if (id === 'noop_modal_card') {
      return;
    }

    this.audio.playUiClick();

    if (id === 'open_item_help') {
      this.state.aiming = false;
      this.uiState.showItemHelp = true;
      return;
    }

    if (id === 'close_item_help') {
      this.uiState.showItemHelp = false;
      return;
    }

    if (id === 'toggle_mute') {
      const muted = this.audio.toggleMuted();
      this.store.profile.muted = muted;
      this.store.save();
      return;
    }

    if (id === 'back_home' || id === 'exit_stage') {
      this.uiState.showItemHelp = false;
      this.effects.clearGameplayEffects();
      this.scene = 'home';
      return;
    }

    if (id === 'start_campaign') {
      this.startCampaignLevel(this.store.profile.unlockedLevel);
      return;
    }

    if (id === 'start_endless') {
      this.startEndlessMode();
      return;
    }

    if (id === 'open_levels') {
      this.effects.clearGameplayEffects();
      this.scene = 'levels';
      return;
    }

    if (id === 'open_leaderboard') {
      this.effects.clearGameplayEffects();
      this.scene = 'leaderboard';
      return;
    }

    if (id === 'open_shop') {
      this.effects.clearGameplayEffects();
      this.scene = 'shop';
      return;
    }

    if (id === 'open_codex') {
      this.effects.clearGameplayEffects();
      this.scene = 'codex';
      return;
    }

    if (id.startsWith('play_level_')) {
      this.startCampaignLevel(region.levelId);
      return;
    }

    if (id.startsWith('lb_tab_')) {
      this.uiState.leaderboardTab = region.tab;
      return;
    }

    if (id.startsWith('set_diff_')) {
      const diffId = id.replace('set_diff_', '');
      this.store.setDifficulty(diffId);
      const cfg = getDifficultyConfig(diffId);
      this.effects.pushToast(`已切换难度：${cfg.fullName}`, cfg.detailDesc, cfg.badgeColor);
      return;
    }

    if (id === 'cycle_difficulty') {
      const nextId = this.store.cycleDifficulty();
      const cfg = getDifficultyConfig(nextId);
      this.effects.pushToast(`当前难度：${cfg.fullName}`, cfg.detailDesc, cfg.badgeColor);
      return;
    }

    if (id === 'cycle_nickname') {
      const next = this.store.cyclePresetNickname();
      this.effects.pushToast('已切换老街称号', `当前昵称：${next}`, '#F2B84B');
      return;
    }

    if (id === 'edit_nickname') {
      this.adapter.requestNickname(this.store.profile.nickname).then((val) => {
        if (val) {
          const updated = this.store.setNickname(val);
          this.effects.pushToast('昵称已更新', `选手：${updated}`, '#3D9970');
        }
      });
      return;
    }

    if (id.startsWith('skin_action_')) {
      const skinId = id.replace('skin_action_', '');
      const res = this.store.buyOrEquipSkin(skinId);
      if (res.ok) {
        this.effects.pushToast(
          res.action === 'equipped' ? `已换上「${res.skin.name}」` : `🎉 解锁并换上「${res.skin.name}」!`,
          res.skin.desc,
          res.skin.outerColor
        );
      } else {
        this.effects.pushToast('暂时无法解锁该套圈', res.reason, '#D93829');
      }
      return;
    }

    if (id.startsWith('buy_item_')) {
      const itemId = id.replace('buy_item_', '');
      const res = this.store.buyItem(itemId);
      if (res.ok) {
        this.effects.pushToast('地摊法宝补货成功!', `当前持有 ×${res.count}`, '#3D9970');
      } else {
        this.effects.pushToast('铜钱不足', '多套几局闯关或无尽夜市攒点铜钱吧!', '#D93829');
      }
      return;
    }

    if (id.startsWith('use_item_')) {
      const itemId = region.itemId;
      if (this.state.activeItemFlags[itemId]) {
        this.state.activeItemFlags[itemId] = false;
        return;
      }
      const have = this.store.profile.items[itemId] || 0;
      if (have > 0) {
        this.state.activeItemFlags[itemId] = true;
      } else {
        const bought = this.store.buyItem(itemId);
        if (bought.ok) {
          this.state.activeItemFlags[itemId] = true;
          this.effects.pushToast('已用铜钱添置并启用该法宝!', '', '#FFD166');
        } else {
          this.effects.pushToast('法宝已用完且铜钱不足', '', '#FF5C77');
        }
      }
      return;
    }

    if (id.startsWith('codex_tab_')) {
      this.uiState.codexTab = region.tab;
      return;
    }

    if (id.startsWith('select_prize_')) {
      this.uiState.selectedPrizeId = region.prizeId;
      return;
    }

    if (id === 'settlement_retry') {
      if (this.state.mode === 'endless') {
        this.startEndlessMode();
      } else {
        this.startCampaignLevel(this.state.levelDef.id);
      }
      return;
    }

    if (id === 'settlement_next') {
      const nextId = Math.min(10, this.state.levelDef.id + 1);
      this.startCampaignLevel(nextId);
    }
  }

  launchRingWithParams(aimParams, forcePerfect = null, releasePose = null) {
    const rq = computeReleaseQuality(this.state.chargeTimer);
    const isFlick = aimParams.mode === 'flick';
    const isPerfect = forcePerfect !== null ? Boolean(forcePerfect) : rq.isPerfect;
    const feverActive = this.state.feverTimer > 0;
    const vw = this.viewport ? this.viewport.width : 450;
    const defaultNear = screenToWorldAtNearPlane(vw * 0.5, 696, vw);
    const pose = releasePose || {
      screenX: vw * 0.5,
      screenY: 696,
      worldX: defaultNear.worldX,
      worldY: defaultNear.worldY
    };

    // 扣除已激活的主动道具库存
    const flags = { ...this.state.activeItemFlags };
    for (const key of Object.keys(flags)) {
      if (flags[key]) {
        const ok = this.store.consumeItem(key);
        if (!ok) flags[key] = false;
      }
      this.state.activeItemFlags[key] = false;
    }

    const ring = createRingFlight({
      aimX: aimParams.aimX,
      aimZ: aimParams.aimZ,
      startX: pose.worldX,
      startY: pose.worldY,
      wind: this.state.env.wind,
      difficulty: this.store.profile.difficulty,
      isPerfect,
      giantRing: flags.giant_ring,
      magnetRing: flags.magnet_ring,
      laserSight: flags.laser_sight,
      feverActive,
      skinId: this.store.profile.equippedSkin,
      targets: this.state.env.targets
    });

    this.state.ringsLeft = Math.max(0, this.state.ringsLeft - 1);
    this.state.throwsCount += 1;
    this.state.activeRings.push(ring);

    // 触发第一人称抖腕前甩跟随动画 -> 随后从竹筐抽圈上膛
    this.state.handAnim = {
      phase: 'follow_through',
      timer: 0,
      releaseX: pose.screenX,
      releaseY: pose.screenY,
      flickDirX: Math.max(-1, Math.min(1, (aimParams.aimX - pose.worldX) / 145))
    };

    this.audio.playToss(isPerfect, isFlick);

    if (isPerfect) {
      this.effects.spawnSparks(pose.screenX, pose.screenY - 8, '#FFD166', 14);
      this.effects.spawnFloatingText(pose.screenX, pose.screenY - 56, 'PERFECT! ×1.25', {
        color: '#FFD166',
        size: 15
      });
    }
    return ring;
  }

  /**
   * 便捷精确投掷接口（同时方便自动化实机测试直接验证空心套入/道具效果）
   */
  tossAtWorld(aimX, aimZ, { perfect = true } = {}) {
    if (this.scene !== 'playing' || this.state.ringsLeft <= 0 || this.state.settlement) return null;
    return this.launchRingWithParams({ valid: true, aimX, aimZ, power: 0.6, mode: 'push' }, perfect);
  }

  addFever(amount) {
    if (this.state.feverTimer > 0) return;
    this.state.feverGauge = Math.min(100, this.state.feverGauge + amount);
    if (this.state.feverGauge >= 100) {
      this.state.feverGauge = 0;
      this.state.feverTimer = 10.0;
      this.audio.playFeverTrigger();
      this.adapter.vibrate('heavy');
      this.effects.triggerShake(8, 0.3);
      const cx = this.viewport ? this.viewport.width * 0.5 : 225;
      this.effects.spawnConfetti(cx, 340, 38);
      this.effects.spawnFloatingText(cx, 290, '🏮 鸿运当头 · 双倍! 🏮', {
        color: '#F2B84B',
        size: 25,
        subtext: '10秒全场得分 2.0X + 定风稳流!'
      });
      const unlocked = this.store.recordFever();
      this.announceAchievements(unlocked);
    }
  }

  announceAchievements(list) {
    for (const ach of list || []) {
      this.effects.pushToast(`🏅 解锁成就：${ach.name}`, `奖励 +🪙${ach.rewardCoins} · ${ach.desc}`, '#FFD166');
    }
  }

  /**
   * 赋予套圈三维反弹初速度与翻滚角速度（用于磕顶弹飞、撞壁反弹、护盾弹开或落空弹跳）
   */
  startRingBounce(ring, { dx = 0, dzWorld = 0, vyBoost = 180 } = {}) {
    ring.state = 'bouncing';
    ring.enteredTarget = null;
    ring.enteredTargets = [];
    ring.enteredEntries = [];
    ring.caughtTarget = null;
    ring.wobbleTime = 0;
    const norm = Math.hypot(dx, dzWorld) || 1;
    const nx = dx / norm;
    const nz = dzWorld / norm;
    ring.vx = nx * (95 + Math.random() * 35);
    ring.vz = (nz * 72) / 340;
    ring.vyCurrent = vyBoost;
    ring.pitchVel = (nz >= 0 ? 1 : -1) * (6.5 + Math.random() * 3);
    ring.rollVel = (nx >= 0 ? 1 : -1) * (7.5 + Math.random() * 3);
  }

  /**
   * 套圈接触目标顶冠/脖颈或阶梯台面时的即时物理响应：
   * - 命中无护盾目标：先进入挂脖摇晃(neck_hang)或沿机身滑落(sliding_down) -> 落底微颤(resting_caught) -> 再入袋得分！
   * - 命中护盾目标：当场击碎护盾并真实物理弹开落向台面！
   * - 磕顶/撞壁/落空：真实赋予三维法线反弹并在阶梯红毯上多次衰减弹跳与摩擦滑行！
   */
  resolveRingLanding(ring, collision3D = null) {
    const res = collision3D || evaluateRingLanding(ring, this.state.env.targets);

    if (res.outcome === 'swish' || res.outcome === 'edge_catch') {
      // 检查是否撞击在能量护盾穹顶上
      const unshieldedHits = [];
      let brokeAnyShield = false;

      for (const hit of res.hits) {
        const tgt = hit.target;
        const baseY = getTargetBaseY(tgt);
        const proj = projectWorldToScreen(tgt.x, baseY + 22, tgt.z);

        if (tgt.shieldHp > 0) {
          brokeAnyShield = true;
          tgt.shieldHp -= 1;
          tgt.hitTiltVel = (ring.x >= tgt.x ? -1 : 1) * 4.2;
          this.state.score += 80;
          this.addFever(18);
          this.audio.playShieldBreak();
          this.adapter.vibrate('medium');
          this.effects.spawnShockwave(proj.x, proj.y, { color: '#00F5D4', maxRadius: 68 });
          this.effects.spawnSparks(proj.x, proj.y, '#00F5D4', 18);
          this.effects.spawnFloatingText(proj.x, proj.y - 16, '🛡 破盾! +80', {
            color: '#00F5D4',
            size: 19,
            subtext: '护盾已瓦解，再中即套取大奖!'
          });
        } else {
          unshieldedHits.push(hit);
        }
      }

      if (unshieldedHits.length === 0 && brokeAnyShield) {
        for (const hit of res.hits) {
          if (hit.target.isGhost) hit.target.ghostLocked = false;
        }
        this.state.combo += 1;
        this.state.bestSessionCombo = Math.max(this.state.bestSessionCombo, this.state.combo);
        const firstTgt = res.hits[0].target;
        this.startRingBounce(ring, {
          dx: (ring.x - firstTgt.x) || 18,
          dzWorld: -28,
          vyBoost: 175
        });
        return;
      }

      // 二次刚性圆环双套几何复核，确保常规单奖品绝不误判为双套
      const verifiedHits = filterValidMultiCatchHits(ring, unshieldedHits);
      const primary = verifiedHits[0].target;
      for (const h of verifiedHits) {
        h.target.pendingCatch = true;
        if (h.target.isGhost) {
          h.target.ghostLocked = true;
          h.target.ghostSolid = true;
        }
        h.target.hitTiltVel = (ring.x >= h.target.x ? -1 : 1) * (res.outcome === 'swish' ? 2.0 : 4.8);
      }

      ring.caughtTarget = primary;
      ring.pendingOutcome = {
        outcome: res.outcome,
        hits: verifiedHits,
        multiCatch: verifiedHits.length >= 2
      };

      const baseY = getTargetBaseY(primary);
      const neckH = Math.min(22, (primary.height || 38) * 0.56);

      if (res.outcome === 'edge_catch') {
        // 挂脖悬念摇晃后再滑落套底
        ring.state = 'neck_hang';
        ring.wobbleTime = 0;
        ring.hangDir = ring.x >= primary.x ? 1 : -1;
        ring.y = Math.max(ring.y, baseY + neckH);
        this.audio.playNeckHang();
        this.adapter.vibrate('light');
        const np = projectWorldToScreen(primary.x, baseY + neckH, primary.z);
        this.effects.spawnSparks(np.x, np.y, '#FFE599', 8);
      } else {
        // 空心入套：顺滑穿过奖品顶部直落底座
        ring.state = 'sliding_down';
        ring.wobbleTime = 0;
        ring.slideStartY = Math.max(ring.y, baseY + neckH);
        ring.slideTargetY = baseY + 1.5;
      }
      return;
    }

    if (res.outcome === 'hazard') {
      const bomb = res.hits[0].target;
      const baseY = getTargetBaseY(bomb);
      const proj = projectWorldToScreen(bomb.x, baseY + 18, bomb.z);
      bomb.hitTiltVel = (ring.x >= bomb.x ? -1 : 1) * 6.5;
      this.startRingBounce(ring, {
        dx: (ring.x - bomb.x) || -24,
        dzWorld: -36,
        vyBoost: 235
      });

      this.state.combo = 0;
      this.state.score = Math.max(0, this.state.score - 120);
      this.audio.playBombShock();
      this.adapter.vibrate('heavy');
      this.effects.triggerShake(11, 0.34);
      this.effects.spawnShockwave(proj.x, proj.y, { color: '#D93829', maxRadius: 74, lineWidth: 4.5 });
      this.effects.spawnSparks(proj.x, proj.y, '#3D9970', 18);
      this.effects.spawnFloatingText(proj.x, proj.y - 16, '🌵 仙人掌扎手 -120', {
        color: '#FF6B6B',
        size: 20,
        subtext: '连中已中断!'
      });
      return;
    }

    if (res.outcome === 'rim_bounce') {
      const b = res.bouncedTarget;
      const baseY = getTargetBaseY(b.target);
      const proj = projectWorldToScreen(b.target.x, baseY + 22, b.target.z);
      b.target.hitTiltVel = (b.dx >= 0 ? -1 : 1) * 5.4;
      this.startRingBounce(ring, {
        dx: b.dx || 20,
        dzWorld: b.dzWorld || -18,
        vyBoost: b.hitSide ? 118 : 195
      });

      this.state.combo = 0;
      this.audio.playRimBounce();
      this.adapter.vibrate('light');
      this.effects.spawnSparks(proj.x, proj.y, '#FFD166', 10);
      return;
    }

    // 落空接触红毯阶梯台面：触发真实多次衰减弹跳与绒布摩擦滑停
    this.state.combo = 0;
    const floorY = getBoothSurfaceHeight(ring.z);
    ring.y = floorY;
    ring.state = 'bouncing';
    ring.bounceCount = 1;
    const impactSpeed = Math.abs(ring.vyCurrent || 210);
    ring.vyCurrent = Math.min(185, impactSpeed * 0.42);
    ring.vx *= 0.58;
    ring.vz *= 0.52;
    ring.pitchVel = (Math.random() - 0.5) * 7.5;
    ring.rollVel = (Math.random() - 0.5) * 8.5;
    this.audio.playTableBounce(Math.min(1, impactSpeed / 250));
  }

  /**
   * 套圈沿奖品滑落到底座并套稳约 0.5s 后，执行流光入袋与加分结算
   */
  finalizeRingCatch(ring) {
    const res = ring.pendingOutcome;
    if (!res || !res.hits || res.hits.length === 0) return;

    const primary = res.hits[0].target;
    this.state.combo += 1;
    this.state.bestSessionCombo = Math.max(this.state.bestSessionCombo, this.state.combo);

    if (this.state.mode === 'endless' && this.state.combo > 0 && this.state.combo % 3 === 0) {
      this.state.ringsLeft += 1;
      this.effects.pushToast(`🔥 ${this.state.combo} 连击奖励!`, '额外获赠 +1 枚套圈!', '#00F5D4');
    }

    if (res.multiCatch) {
      this.state.score += 150;
      const mp = projectWorldToScreen(primary.x, getTargetBaseY(primary) + 34, primary.z);
      this.effects.spawnConfetti(mp.x, mp.y, 34);
      this.effects.spawnShockwave(mp.x, mp.y, { color: '#FF2A85', maxRadius: 88, lineWidth: 5 });
      this.effects.spawnFloatingText(mp.x, mp.y - 36, '🦅 一箭双雕! +150', {
        color: '#FF2A85',
        size: 22
      });
    }

    for (const hit of res.hits) {
      const tgt = hit.target;
      tgt.pendingCatch = false;
      if (tgt.captured) continue;
      tgt.captured = true;

      const baseY = getTargetBaseY(tgt);
      const proj = projectWorldToScreen(tgt.x, baseY + 20, tgt.z);
      const isSwish = hit.quality === 'swish';

      const diffCfg = getDifficultyConfig(ring.difficulty || this.store.profile.difficulty);
      const pts = calculateCatchScore({
        baseScore: tgt.baseScore,
        pedestalMultiplier: tgt.pedestalMultiplier || 1,
        isSwish,
        isPerfect: ring.isPerfect,
        combo: this.state.combo,
        feverActive: this.state.feverTimer > 0,
        multiCatch: res.multiCatch,
        difficulty: diffCfg.id
      });
      this.state.score += pts;

      // 奇遇特殊道具效果
      if (tgt.prizeId === 'mystery_box') {
        this.audio.playMysteryOpen();
        const roll = this.state.throwsCount % 3;
        if (roll === 0) {
          this.state.score += 380;
          this.effects.pushToast('🧧 锦鲤福袋爆彩!', '喜获吉祥彩头 +380 分!', '#F2B84B');
        } else if (roll === 1) {
          this.state.ringsLeft += 2;
          this.effects.pushToast('🧧 福袋老板送圈!', '额外获赠 +2 枚套圈!', '#3D9970');
        } else {
          const pick = ITEM_LIST[Math.floor(Math.random() * ITEM_LIST.length)];
          this.store.grantItem(pick.id, 1);
          this.effects.pushToast('🧧 福袋摸出法宝!', `获得「${pick.name}」×1`, '#D93829');
        }
      } else if (tgt.prizeId === 'hourglass') {
        if (this.state.timeLeft !== null) {
          this.state.timeLeft += 8;
          this.effects.spawnFloatingText(proj.x, proj.y - 34, '⏱ 加时 +8s!', { color: '#F2B84B', size: 18 });
        } else {
          this.state.score += 120;
        }
      } else if (tgt.prizeId === 'cyber_dragon') {
        this.store.profile.coins += 120;
        this.effects.spawnConfetti(proj.x, proj.y, 55);
        this.effects.triggerShake(10, 0.36);
        this.effects.pushToast('🐉 抱走镇摊纯金祥龙!', '老板敲锣送喜 · 赏钱 +120!', '#F2B84B');
      }

      const feverGain = (isSwish ? 35 : 22) + (ring.isPerfect ? 14 : 0) + (tgt.prizeId === 'energy_star' ? 48 : 0);
      this.addFever(feverGain);

      const tags = [];
      if (isSwish) tags.push('空心入套×1.5');
      if (ring.isPerfect) tags.push('完美抖腕');
      if (diffCfg.scoreMultiplier > 1) tags.push(`${diffCfg.name}×${diffCfg.scoreMultiplier}`);
      if (this.state.combo >= 2) tags.push(`${this.state.combo}连中`);

      if (isSwish) {
        this.audio.playSwish(this.state.combo);
        this.adapter.vibrate('medium');
        this.effects.triggerShake(5, 0.18);
        this.effects.spawnShockwave(proj.x, proj.y, { color: '#FFD166', maxRadius: 76, lineWidth: 4.5 });
        this.effects.spawnConfetti(proj.x, proj.y, 24);
      } else {
        this.audio.playCatch(this.state.combo, res.multiCatch);
        this.adapter.vibrate('light');
        this.effects.spawnShockwave(proj.x, proj.y, { color: '#00F5D4', maxRadius: 56, lineWidth: 3 });
        this.effects.spawnSparks(proj.x, proj.y, '#00F5D4', 12);
      }

      this.effects.spawnFloatingText(proj.x, proj.y - 14, `+${pts}`, {
        color: isSwish ? '#FFD166' : '#00F5D4',
        size: isSwish ? 24 : 20,
        subtext: tags.join(' · ')
      });

      const newlyUnlocked = this.store.recordCatch({
        prizeId: tgt.prizeId,
        isSwish,
        combo: this.state.combo,
        multiCatch: res.multiCatch
      });
      this.announceAchievements(newlyUnlocked);
    }
  }

  checkStageEndOrWaveRefresh(dt) {
    if (this.state.settlement) return;

    const nonHazardRemaining = this.state.env.targets.filter((t) => !t.isHazard && !t.captured);
    // 包含飞行中以及正在挂脖摇晃、顺滑落底即将得分的套圈，杜绝最后一圈挂脖时提前弹结算窗！
    const anyRingPending = this.state.activeRings.some((r) => isRingPendingCatch(r));

    if (this.state.mode === 'endless') {
      if (nonHazardRemaining.length === 0 && !anyRingPending) {
        this.state.wave += 1;
        const nextWave = generateEndlessWave(this.state.wave);
        this.state.ringsLeft += nextWave.bonusRings;
        this.state.env.targets = nextWave.targets;
        this.state.env.windRange = [...nextWave.windRange];
        this.effects.spawnConfetti(225, 360, 32);
        this.effects.pushToast(
          `🌊 晋级第 ${this.state.wave} 波${nextWave.isBossWave ? ' · 神龙降临!' : '!'}`,
          `清台奖励 +${nextWave.bonusRings} 枚套圈!`,
          '#FFD166'
        );
        return;
      }

      if (this.state.ringsLeft === 0 && !anyRingPending) {
        this.state.endSettleDelay += dt;
        if (this.state.endSettleDelay >= 0.52) {
          const { coinsEarned, newlyUnlocked } = this.store.recordEndlessRun({
            score: this.state.score,
            wave: this.state.wave,
            difficulty: this.store.profile.difficulty
          });
          this.announceAchievements(newlyUnlocked);
          this.audio.playVictory(2);
          this.state.settlement = {
            passed: true,
            stars: 3,
            baseScore: this.state.score,
            ringBonus: 0,
            finalScore: this.state.score,
            coinsEarned,
            difficulty: this.store.profile.difficulty
          };
        }
      }
      return;
    }

    // 闯关模式结束条件：全部奖品清空 / 倒计时归零 / 套圈耗尽（且无待结算套圈）
    const allCleared = nonHazardRemaining.length === 0;
    const timeExpired = this.state.timeLeft !== null && this.state.timeLeft <= 0;
    const outOfRings = this.state.ringsLeft === 0;

    if ((allCleared || timeExpired || outOfRings) && !anyRingPending) {
      this.state.endSettleDelay += dt;
      const waitThreshold = allCleared ? 0.34 : 0.55;
      if (this.state.endSettleDelay >= waitThreshold) {
        const result = evaluateLevelSettlement({
          levelDef: this.state.levelDef,
          score: this.state.score,
          ringsLeft: this.state.ringsLeft,
          allCleared,
          difficulty: this.store.profile.difficulty
        });
        const newlyUnlocked = this.store.recordCampaignSettlement(this.state.levelDef.id, result);
        this.announceAchievements(newlyUnlocked);
        if (result.passed) {
          this.audio.playVictory(result.stars);
          this.effects.spawnConfetti(225, 280, 42);
        } else {
          this.audio.playGameOver();
        }
        this.state.settlement = result;
      }
    }
  }

  update(dt) {
    this.timeSec += dt;
    const feverActive = this.scene === 'playing' && this.state.feverTimer > 0;

    this.audio.tickBgm(dt, {
      active: this.scene === 'playing' && !this.state.settlement,
      fever: feverActive
    });

    if (this.scene === 'playing') {
      const diffCfg = getDifficultyConfig(this.store.profile.difficulty);
      if (!this.state.settlement) {
        updateStageEnvironment(this.state.env, dt, diffCfg.id);

        // 更新第一人称手部抖腕出手与竹筐抽圈上膛状态机
        if (this.state.handAnim.phase === 'follow_through') {
          this.state.handAnim.timer += dt;
          if (this.state.handAnim.timer >= 0.24) {
            this.state.handAnim.phase = this.state.ringsLeft > 0 ? 'reload' : 'ready';
            this.state.handAnim.timer = 0;
          }
        } else if (this.state.handAnim.phase === 'reload') {
          this.state.handAnim.timer += dt;
          if (this.state.handAnim.timer >= 0.28) {
            this.state.handAnim.phase = 'ready';
            this.state.handAnim.timer = 0;
          }
        }

        if (this.state.aiming) {
          this.state.chargeTimer += dt;
          if (this.state.aimParams && this.state.aimParams.valid) {
            const rq = computeReleaseQuality(this.state.chargeTimer);
            this.audio.playChargePulse(this.state.aimParams.power, rq.isPerfect);
          }
        }

        if (this.state.feverTimer > 0) {
          this.state.feverTimer = Math.max(0, this.state.feverTimer - dt);
        }

        if (this.state.timeLeft !== null && this.state.timeLeft > 0) {
          this.state.timeLeft = Math.max(0, this.state.timeLeft - dt);
        }

        for (const ring of this.state.activeRings) {
          const stepRes = stepRingFlight(ring, dt, this.state.env.targets);
          if (stepRes.landed) {
            this.resolveRingLanding(ring, stepRes.collision3D || null);
          } else if (stepRes.settledOnBase) {
            this.audio.playSlideSettle();
            if (ring.caughtTarget) {
              ring.caughtTarget.hitTiltVel += (Math.random() > 0.5 ? 1 : -1) * 1.5;
            }
          } else if (stepRes.readyToFinalizeCatch) {
            this.finalizeRingCatch(ring);
          } else if (stepRes.tableBounce) {
            this.audio.playTableBounce(stepRes.bounceIntensity);
          } else if (stepRes.tableSettle) {
            this.audio.playTableSettle();
          }
        }
        this.state.activeRings = this.state.activeRings.filter((r) => r.state !== 'done');

        this.checkStageEndOrWaveRefresh(dt);
      }

      this.effects.update(dt, this.state.env.wind * diffCfg.windMultiplier, this.viewport.width);
    } else {
      this.effects.update(dt, 0, this.viewport.width);
    }
  }

  render() {
    const ctx = this.adapter.getContext();
    if (!ctx) return;

    this.viewport = this.adapter.getViewport();
    setStageViewWidth(this.viewport.width);
    this.ui.clearRegions();
    const shake = this.effects.getShakeOffset();

    ctx.save();
    if (shake.x !== 0 || shake.y !== 0) {
      ctx.translate(shake.x, shake.y);
    }

    switch (this.scene) {
      case 'home':
        this.ui.renderHomeScene(ctx, this, this.timeSec);
        break;
      case 'levels':
        this.ui.renderLevelsScene(ctx, this, this.timeSec);
        break;
      case 'playing':
        this.ui.renderPlayingScene(ctx, this, this.timeSec);
        break;
      case 'leaderboard':
        this.ui.renderLeaderboardScene(ctx, this, this.timeSec);
        break;
      case 'shop':
        this.ui.renderShopScene(ctx, this, this.timeSec);
        break;
      case 'codex':
        this.ui.renderCodexScene(ctx, this, this.timeSec);
        break;
      default:
        this.ui.renderHomeScene(ctx, this, this.timeSec);
    }

    this.effects.renderForegroundEffects(ctx, this.timeSec, {
      feverActive: this.scene === 'playing' && this.state.feverTimer > 0,
      combo: this.scene === 'playing' ? this.state.combo : 0,
      viewWidth: this.viewport.width
    });

    if (this.uiState.showItemHelp) {
      this.ui.renderItemHelpModal(ctx, this, this.timeSec);
    }

    ctx.restore();
  }

  getInteractiveRegions() {
    return [...this.ui.hitRegions];
  }
}
