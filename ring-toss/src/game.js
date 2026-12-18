import { SynthAudioEngine } from './audio/synthAudio.js';
import {
  projectWorldToScreen,
  computeReleaseQuality,
  screenAimToLaunchParams,
  createRingFlight,
  stepRingFlight,
  evaluateRingLanding,
  calculateCatchScore
} from './core/physics.js';
import { ITEM_LIST } from './data/prizes.js';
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
      selectedPrizeId: 'cyber_dragon'
    };

    this.timeSec = 0;
    this.lastFrameMs = null;
    this.rafId = null;
    this.running = false;
    this.viewport = this.adapter.getViewport();

    this.state = this.createEmptyPlayState();
    this.bindInput();
  }

  createEmptyPlayState() {
    const lvl = getLevelById(1);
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

  handlePointerDown(pt) {
    this.audio.unlock();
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
      this.state.aimParams = screenAimToLaunchParams(pt, pt);
    }
  }

  handlePointerMove(pt) {
    if (this.scene === 'playing' && this.state.aiming) {
      this.state.aimCurrent = pt;
      this.state.aimParams = screenAimToLaunchParams(this.state.aimStart, pt);
    }
  }

  handlePointerUp(pt) {
    if (this.scene !== 'playing' || !this.state.aiming) return;
    const params = screenAimToLaunchParams(this.state.aimStart, pt);
    this.state.aiming = false;
    if (params.valid && this.state.ringsLeft > 0 && !this.state.settlement) {
      this.launchRingWithParams(params);
    }
  }

  handleRegionAction(region) {
    const { id } = region;
    this.audio.playUiClick();

    if (id === 'toggle_mute') {
      const muted = this.audio.toggleMuted();
      this.store.profile.muted = muted;
      this.store.save();
      return;
    }

    if (id === 'back_home' || id === 'exit_stage') {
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

    if (id === 'cycle_nickname') {
      const next = this.store.cyclePresetNickname();
      this.effects.pushToast('已切换街机称号', `当前昵称：${next}`, '#FF2A85');
      return;
    }

    if (id === 'edit_nickname') {
      this.adapter.requestNickname(this.store.profile.nickname).then((val) => {
        if (val) {
          const updated = this.store.setNickname(val);
          this.effects.pushToast('昵称已更新', `选手：${updated}`, '#00F5D4');
        }
      });
      return;
    }

    if (id.startsWith('skin_action_')) {
      const skinId = id.replace('skin_action_', '');
      const res = this.store.buyOrEquipSkin(skinId);
      if (res.ok) {
        this.effects.pushToast(
          res.action === 'equipped' ? `已装备「${res.skin.name}」` : `🎉 解锁并装备「${res.skin.name}」!`,
          res.skin.desc,
          res.skin.outerColor
        );
      } else {
        this.effects.pushToast('无法解锁该皮肤', res.reason, '#FF5C77');
      }
      return;
    }

    if (id.startsWith('buy_item_')) {
      const itemId = id.replace('buy_item_', '');
      const res = this.store.buyItem(itemId);
      if (res.ok) {
        this.effects.pushToast('道具补给成功!', `当前持有 ×${res.count}`, '#00F5D4');
      } else {
        this.effects.pushToast('霓虹币不足', '去闯关或挑战无尽模式赢取更多霓虹币吧!', '#FF5C77');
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
          this.effects.pushToast('已即时购入并激活道具!', '', '#FFD166');
        } else {
          this.effects.pushToast('道具库存为 0 且霓虹币不足', '', '#FF5C77');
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

  launchRingWithParams(aimParams, forcePerfect = null) {
    const rq = computeReleaseQuality(this.state.chargeTimer);
    const isPerfect = forcePerfect !== null ? Boolean(forcePerfect) : rq.isPerfect;
    const feverActive = this.state.feverTimer > 0;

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
      wind: this.state.env.wind,
      isPerfect,
      giantRing: flags.giant_ring,
      magnetRing: flags.magnet_ring,
      laserSight: flags.laser_sight,
      feverActive,
      skinId: this.store.profile.equippedSkin
    });

    this.state.ringsLeft = Math.max(0, this.state.ringsLeft - 1);
    this.state.throwsCount += 1;
    this.state.activeRings.push(ring);
    this.audio.playToss(isPerfect);

    if (isPerfect) {
      const pad = projectWorldToScreen(0, 26, 0);
      this.effects.spawnSparks(pad.x, pad.y, '#FFD166', 14);
      this.effects.spawnFloatingText(pad.x, pad.y - 72, 'PERFECT! ×1.25', {
        color: '#FFD166',
        size: 15
      });
    }
    return ring;
  }

  /**
   * 便捷精确投掷接口（同时方便自动化实机测试直接验证空心命中/道具效果）
   */
  tossAtWorld(aimX, aimZ, { perfect = true } = {}) {
    if (this.scene !== 'playing' || this.state.ringsLeft <= 0 || this.state.settlement) return null;
    return this.launchRingWithParams({ valid: true, aimX, aimZ, power: 0.6 }, perfect);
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
      this.effects.spawnConfetti(225, 340, 38);
      this.effects.spawnFloatingText(225, 290, '⚡ FEVER 狂热时刻! ⚡', {
        color: '#FF2A85',
        size: 26,
        subtext: '10秒全场得分 2.0X + 激光精准锁点!'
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

  resolveRingLanding(ring) {
    const res = evaluateRingLanding(ring, this.state.env.targets);

    if (res.outcome === 'swish' || res.outcome === 'edge_catch') {
      const primary = res.hits[0].target;
      ring.x = primary.x;
      ring.z = primary.z;
      ring.y = primary.pedestalHeight || 0;
      ring.state = 'settling';
      ring.wobbleAmp = res.outcome === 'swish' ? 0.14 : 1.0;

      this.state.combo += 1;
      this.state.bestSessionCombo = Math.max(this.state.bestSessionCombo, this.state.combo);

      if (this.state.mode === 'endless' && this.state.combo > 0 && this.state.combo % 3 === 0) {
        this.state.ringsLeft += 1;
        this.effects.pushToast(`🔥 ${this.state.combo} 连击奖励!`, '额外获赠 +1 枚套圈!', '#00F5D4');
      }

      if (res.multiCatch) {
        this.state.score += 150;
        const mp = projectWorldToScreen(primary.x, (primary.pedestalHeight || 0) + 34, primary.z);
        this.effects.spawnConfetti(mp.x, mp.y, 34);
        this.effects.spawnShockwave(mp.x, mp.y, { color: '#FF2A85', maxRadius: 88, lineWidth: 5 });
        this.effects.spawnFloatingText(mp.x, mp.y - 36, '🦅 一箭双雕! +150', {
          color: '#FF2A85',
          size: 22
        });
      }

      for (const hit of res.hits) {
        const tgt = hit.target;
        const proj = projectWorldToScreen(tgt.x, (tgt.pedestalHeight || 0) + 20, tgt.z);

        // 能量护盾首次破盾判定
        if (tgt.shieldHp > 0) {
          tgt.shieldHp -= 1;
          this.state.score += 80;
          this.addFever(18);
          this.audio.playShieldBreak();
          this.adapter.vibrate('medium');
          this.effects.spawnShockwave(proj.x, proj.y, { color: '#00F5D4', maxRadius: 68 });
          this.effects.spawnSparks(proj.x, proj.y, '#00F5D4', 18);
          this.effects.spawnFloatingText(proj.x, proj.y - 16, '🛡 破盾! +80', {
            color: '#00F5D4',
            size: 19,
            subtext: '护盾已瓦解，再中即获大奖!'
          });
          continue;
        }

        // 捕获目标
        tgt.captured = true;
        const isSwish = hit.quality === 'swish';
        const pts = calculateCatchScore({
          baseScore: tgt.baseScore,
          pedestalMultiplier: tgt.pedestalMultiplier || 1,
          isSwish,
          isPerfect: ring.isPerfect,
          combo: this.state.combo,
          feverActive: this.state.feverTimer > 0,
          multiCatch: res.multiCatch
        });
        this.state.score += pts;

        // 奇遇特殊道具效果
        if (tgt.prizeId === 'mystery_box') {
          this.audio.playMysteryOpen();
          const roll = this.state.throwsCount % 3;
          if (roll === 0) {
            this.state.score += 380;
            this.effects.pushToast('🎁 盲盒暴击大奖!', '惊喜额外爆分 +380 分!', '#FFD166');
          } else if (roll === 1) {
            this.state.ringsLeft += 2;
            this.effects.pushToast('🎁 盲盒幸运补给!', '额外获赠 +2 枚套圈!', '#00F5D4');
          } else {
            const pick = ITEM_LIST[Math.floor(Math.random() * ITEM_LIST.length)];
            this.store.grantItem(pick.id, 1);
            this.effects.pushToast('🎁 盲盒开出神器!', `获得道具「${pick.name}」×1`, '#FF2A85');
          }
        } else if (tgt.prizeId === 'hourglass') {
          if (this.state.timeLeft !== null) {
            this.state.timeLeft += 8;
            this.effects.spawnFloatingText(proj.x, proj.y - 34, '⏱ 延时 +8s!', { color: '#00F5D4', size: 18 });
          } else {
            this.state.score += 120;
          }
        } else if (tgt.prizeId === 'cyber_dragon') {
          this.store.profile.coins += 120;
          this.effects.spawnConfetti(proj.x, proj.y, 55);
          this.effects.triggerShake(10, 0.36);
          this.effects.pushToast('🐉 终极神龙已收服!', '额外赏金 +🪙120 霓虹币!', '#FFD166');
        }

        const feverGain = (isSwish ? 35 : 22) + (ring.isPerfect ? 14 : 0) + (tgt.prizeId === 'energy_star' ? 48 : 0);
        this.addFever(feverGain);

        const tags = [];
        if (isSwish) tags.push('空心绝杀×1.5');
        if (ring.isPerfect) tags.push('完美出手');
        if (this.state.combo >= 2) tags.push(`${this.state.combo}连击`);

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
      return;
    }

    if (res.outcome === 'hazard') {
      const bomb = res.hits[0].target;
      const proj = projectWorldToScreen(bomb.x, 18, bomb.z);
      ring.state = 'bouncing';
      ring.vx = -65;
      ring.vy = 165;
      ring.vz = -0.2;

      this.state.combo = 0;
      this.state.score = Math.max(0, this.state.score - 120);
      this.audio.playBombShock();
      this.adapter.vibrate('heavy');
      this.effects.triggerShake(11, 0.34);
      this.effects.spawnShockwave(proj.x, proj.y, { color: '#FF3355', maxRadius: 78, lineWidth: 5 });
      this.effects.spawnSparks(proj.x, proj.y, '#FFE600', 22);
      this.effects.spawnFloatingText(proj.x, proj.y - 16, '⚡ 电击炸弹 -120', {
        color: '#FF3355',
        size: 21,
        subtext: '连击已中断!'
      });
      return;
    }

    if (res.outcome === 'rim_bounce') {
      const b = res.bouncedTarget;
      const proj = projectWorldToScreen(b.target.x, (b.target.pedestalHeight || 0) + 22, b.target.z);
      ring.state = 'bouncing';
      ring.vx = (b.dx >= 0 ? 1 : -1) * 95;
      ring.vy = 155;
      ring.vz = b.dzWorld >= 0 ? 0.16 : -0.22;

      this.state.combo = 0;
      this.audio.playRimBounce();
      this.adapter.vibrate('light');
      this.effects.spawnSparks(proj.x, proj.y, '#FFD166', 12);
      this.effects.spawnFloatingText(proj.x, proj.y - 14, '💥 擦筐弹开!', {
        color: '#FF9F1C',
        size: 16
      });
      return;
    }

    // 普通未命中落地
    ring.state = 'settling';
    ring.wobbleAmp = 0.22;
    this.state.combo = 0;
  }

  checkStageEndOrWaveRefresh(dt) {
    if (this.state.settlement) return;

    const nonHazardRemaining = this.state.env.targets.filter((t) => !t.isHazard && !t.captured);
    const anyRingFlying = this.state.activeRings.some((r) => r.state === 'flying');

    if (this.state.mode === 'endless') {
      if (nonHazardRemaining.length === 0 && !anyRingFlying) {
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

      if (this.state.ringsLeft === 0 && !anyRingFlying) {
        this.state.endSettleDelay += dt;
        if (this.state.endSettleDelay >= 0.35) {
          const { coinsEarned, newlyUnlocked } = this.store.recordEndlessRun({
            score: this.state.score,
            wave: this.state.wave
          });
          this.announceAchievements(newlyUnlocked);
          this.audio.playVictory(2);
          this.state.settlement = {
            passed: true,
            stars: 3,
            baseScore: this.state.score,
            ringBonus: 0,
            finalScore: this.state.score,
            coinsEarned
          };
        }
      }
      return;
    }

    // 闯关模式结束条件：全部奖品清空 / 倒计时归零 / 套圈耗尽
    const allCleared = nonHazardRemaining.length === 0;
    const timeExpired = this.state.timeLeft !== null && this.state.timeLeft <= 0;
    const outOfRings = this.state.ringsLeft === 0;

    if ((allCleared || timeExpired || outOfRings) && !anyRingFlying) {
      this.state.endSettleDelay += dt;
      if (this.state.endSettleDelay >= 0.32) {
        const result = evaluateLevelSettlement({
          levelDef: this.state.levelDef,
          score: this.state.score,
          ringsLeft: this.state.ringsLeft,
          allCleared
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
      if (!this.state.settlement) {
        updateStageEnvironment(this.state.env, dt);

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
            this.resolveRingLanding(ring);
          }
        }
        this.state.activeRings = this.state.activeRings.filter((r) => r.state !== 'done');

        this.checkStageEndOrWaveRefresh(dt);
      }

      this.effects.update(dt, this.state.env.wind);
    } else {
      this.effects.update(dt, 0);
    }
  }

  render() {
    const ctx = this.adapter.getContext();
    if (!ctx) return;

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
      combo: this.scene === 'playing' ? this.state.combo : 0
    });

    ctx.restore();
  }

  getInteractiveRegions() {
    return [...this.ui.hitRegions];
  }
}
