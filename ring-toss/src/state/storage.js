import { ACHIEVEMENTS } from '../data/achievements.js';
import { ACTIVE_ITEMS } from '../data/prizes.js';
import { RING_SKINS } from '../data/skins.js';
import { DEFAULT_DIFFICULTY, DIFFICULTY_CONFIGS, getDifficultyConfig, getNextDifficultyId } from '../data/difficulties.js';

export const STORAGE_KEY = 'neon_ring_toss_profile_v1';

export const PRESET_NICKNAMES = [
  '老街神射手',
  '庙会套圈王',
  '胡同甩腕客',
  '摊主发愁人',
  '景区捕龙手',
  '百步穿杨客'
];

export const ARCADE_RIVALS = [
  { id: 'npc_1', nickname: '胡同大爷老张', tag: '摊主克星', difficulty: 'hard', campaign: 22600, endless: 9800, stars: 29 },
  { id: 'npc_2', nickname: '景区百发百中姐', tag: '盲狙宗师', difficulty: 'hard', campaign: 18400, endless: 7600, stars: 26 },
  { id: 'npc_3', nickname: '古镇甩圈王阿强', tag: '空心绝活', difficulty: 'hard', campaign: 14800, endless: 6100, stars: 22 },
  { id: 'npc_4', nickname: '庙会追风小李', tag: '听风辨位', difficulty: 'normal', campaign: 11200, endless: 4650, stars: 18 },
  { id: 'npc_5', nickname: '糖葫芦小妹', tag: '福袋欧皇', difficulty: 'normal', campaign: 8300, endless: 3400, stars: 14 },
  { id: 'npc_6', nickname: '夜市常客阿哲', tag: '老街熟手', difficulty: 'normal', campaign: 5600, endless: 2350, stars: 10 },
  { id: 'npc_7', nickname: '北冰洋汽水控', tag: '周末逛街', difficulty: 'normal', campaign: 3400, endless: 1580, stars: 7 },
  { id: 'npc_8', nickname: '招财小橘', tag: '景区打卡', difficulty: 'easy', campaign: 1850, endless: 960, stars: 4 },
  { id: 'npc_9', nickname: '桂花糕团子', tag: '饭后消食', difficulty: 'easy', campaign: 920, endless: 520, stars: 2 },
  { id: 'npc_10', nickname: '路人小王', tag: '初来乍到', difficulty: 'easy', campaign: 380, endless: 240, stars: 1 }
];

export function createDefaultProfile() {
  return {
    nickname: '老街神射手',
    difficulty: DEFAULT_DIFFICULTY,
    bestDifficulty: DEFAULT_DIFFICULTY,
    endlessBestDifficulty: DEFAULT_DIFFICULTY,
    muted: false,
    coins: 220,
    unlockedLevel: 1,
    equippedSkin: 'classic_gold',
    unlockedSkins: ['classic_gold'],
    items: {
      giant_ring: 2,
      magnet_ring: 2,
      laser_sight: 2
    },
    levelRecords: {},
    endlessBestScore: 0,
    endlessBestWave: 0,
    prizeCounts: {},
    totalCatches: 0,
    totalSwishes: 0,
    perfectSwishCount: 0,
    maxCombo: 0,
    multiCatchCount: 0,
    feverCount: 0,
    bossDefeated: false,
    unlockedAchievements: [],
    lastRanks: {
      campaign: 11,
      endless: 11,
      stars: 11
    },
    rankPromotions: {
      campaign: 0,
      endless: 0,
      stars: 0
    }
  };
}

export class GameProfileStore {
  constructor(adapter) {
    this.adapter = adapter;
    const saved = adapter ? adapter.getStorage(STORAGE_KEY, null) : null;
    this.profile = {
      ...createDefaultProfile(),
      ...(saved || {}),
      items: {
        ...createDefaultProfile().items,
        ...(saved && saved.items ? saved.items : {})
      },
      lastRanks: {
        ...createDefaultProfile().lastRanks,
        ...(saved && saved.lastRanks ? saved.lastRanks : {})
      },
      rankPromotions: {
        ...createDefaultProfile().rankPromotions,
        ...(saved && saved.rankPromotions ? saved.rankPromotions : {})
      }
    };
  }

  save() {
    if (this.adapter) {
      this.adapter.setStorage(STORAGE_KEY, this.profile);
    }
  }

  getCampaignTotalScore() {
    return Object.values(this.profile.levelRecords).reduce(
      (sum, r) => sum + (r && r.bestScore ? r.bestScore : 0),
      0
    );
  }

  getTotalStars() {
    return Object.values(this.profile.levelRecords).reduce(
      (sum, r) => sum + (r && r.stars ? r.stars : 0),
      0
    );
  }

  syncCloudAndRanks() {
    const tabs = ['campaign', 'endless', 'stars'];
    for (const tab of tabs) {
      const board = this.getLeaderboard(tab);
      const playerEntry = board.find((e) => e.isPlayer);
      if (playerEntry) {
        const prev = this.profile.lastRanks[tab] || 11;
        if (playerEntry.rank < prev) {
          this.profile.rankPromotions[tab] = prev - playerEntry.rank;
        }
        this.profile.lastRanks[tab] = playerEntry.rank;
      }
    }
    if (this.adapter && typeof this.adapter.submitCloudScore === 'function') {
      this.adapter.submitCloudScore({
        campaignScore: this.getCampaignTotalScore(),
        endlessScore: this.profile.endlessBestScore,
        totalStars: this.getTotalStars()
      });
    }
    this.save();
  }

  setDifficulty(difficultyId) {
    if (!DIFFICULTY_CONFIGS[difficultyId]) return this.profile.difficulty;
    this.profile.difficulty = difficultyId;
    this.save();
    return this.profile.difficulty;
  }

  cycleDifficulty() {
    const next = getNextDifficultyId(this.profile.difficulty);
    return this.setDifficulty(next);
  }

  getDifficultyConfig() {
    return getDifficultyConfig(this.profile.difficulty);
  }

  setNickname(name) {
    const trimmed = String(name || '').trim().slice(0, 12);
    if (!trimmed) return this.profile.nickname;
    this.profile.nickname = trimmed;
    this.save();
    return this.profile.nickname;
  }

  cyclePresetNickname() {
    const idx = PRESET_NICKNAMES.indexOf(this.profile.nickname);
    const next = PRESET_NICKNAMES[(idx + 1) % PRESET_NICKNAMES.length];
    return this.setNickname(next);
  }

  recordCatch({ prizeId, isSwish = false, isPerfect = false, combo = 1, multiCatch = false }) {
    this.profile.totalCatches += 1;
    if (isSwish) this.profile.totalSwishes += 1;
    if (isSwish && isPerfect) {
      this.profile.perfectSwishCount = (this.profile.perfectSwishCount || 0) + 1;
    }
    if (combo > this.profile.maxCombo) this.profile.maxCombo = combo;
    if (multiCatch) this.profile.multiCatchCount += 1;
    if (prizeId === 'cyber_dragon') this.profile.bossDefeated = true;
    this.profile.prizeCounts[prizeId] = (this.profile.prizeCounts[prizeId] || 0) + 1;
    const newlyUnlocked = this.evaluateAchievements();
    this.save();
    return newlyUnlocked;
  }

  recordFever() {
    this.profile.feverCount += 1;
    const newlyUnlocked = this.evaluateAchievements();
    this.save();
    return newlyUnlocked;
  }

  recordCampaignSettlement(levelId, { passed, stars, finalScore, coinsEarned, difficulty = null }) {
    const diffId = difficulty || this.profile.difficulty || DEFAULT_DIFFICULTY;
    this.profile.coins += coinsEarned;
    const key = String(levelId);
    const prev = this.profile.levelRecords[key] || { bestScore: 0, stars: 0, difficulty: diffId };
    const isNewBest = finalScore >= prev.bestScore;
    this.profile.levelRecords[key] = {
      bestScore: Math.max(prev.bestScore, finalScore),
      stars: Math.max(prev.stars, stars),
      difficulty: isNewBest ? diffId : (prev.difficulty || diffId)
    };
    const rankOrder = { easy: 1, normal: 2, hard: 3 };
    if (passed && (rankOrder[diffId] || 1) >= (rankOrder[this.profile.bestDifficulty] || 1)) {
      this.profile.bestDifficulty = diffId;
    }
    if (passed && levelId >= this.profile.unlockedLevel && levelId < 10) {
      this.profile.unlockedLevel = levelId + 1;
    }
    const newlyUnlocked = this.evaluateAchievements();
    this.syncCloudAndRanks();
    return newlyUnlocked;
  }

  recordEndlessRun({ score, wave, difficulty = null }) {
    const diffCfg = getDifficultyConfig(difficulty || this.profile.difficulty);
    const coinsEarned = Math.round(Math.max(15, Math.floor(score / 95) + wave * 12) * diffCfg.coinMultiplier);
    this.profile.coins += coinsEarned;
    if (score >= this.profile.endlessBestScore) {
      this.profile.endlessBestScore = score;
      this.profile.endlessBestDifficulty = diffCfg.id;
    }
    this.profile.endlessBestWave = Math.max(this.profile.endlessBestWave, wave);
    const newlyUnlocked = this.evaluateAchievements();
    this.syncCloudAndRanks();
    return { coinsEarned, newlyUnlocked };
  }

  evaluateAchievements() {
    const snapshot = {
      ...this.profile,
      totalStars: this.getTotalStars()
    };
    const newlyUnlocked = [];
    for (const ach of ACHIEVEMENTS) {
      if (!this.profile.unlockedAchievements.includes(ach.id) && ach.check(snapshot)) {
        this.profile.unlockedAchievements.push(ach.id);
        this.profile.coins += ach.rewardCoins;
        newlyUnlocked.push(ach);
      }
    }
    // 满 18 星自动免费解锁暗物质皮肤
    if (snapshot.totalStars >= 18 && !this.profile.unlockedSkins.includes('dark_matter')) {
      this.profile.unlockedSkins.push('dark_matter');
    }
    return newlyUnlocked;
  }

  buyOrEquipSkin(skinId) {
    const skin = RING_SKINS.find((s) => s.id === skinId);
    if (!skin) return { ok: false, reason: '未知皮肤' };

    if (this.profile.unlockedSkins.includes(skinId)) {
      this.profile.equippedSkin = skinId;
      this.save();
      return { ok: true, action: 'equipped', skin };
    }

    if (skin.minStars > 0 && this.getTotalStars() >= skin.minStars) {
      this.profile.unlockedSkins.push(skinId);
      this.profile.equippedSkin = skinId;
      this.save();
      return { ok: true, action: 'unlocked_by_stars', skin };
    }

    if (this.profile.coins < skin.cost) {
      return { ok: false, reason: '铜钱不足' };
    }

    this.profile.coins -= skin.cost;
    this.profile.unlockedSkins.push(skinId);
    this.profile.equippedSkin = skinId;
    this.save();
    return { ok: true, action: 'purchased', skin };
  }

  buyItem(itemId) {
    const meta = ACTIVE_ITEMS[itemId];
    if (!meta) return { ok: false, reason: '未知法宝' };
    if (this.profile.coins < meta.cost) {
      return { ok: false, reason: '铜钱不足' };
    }
    this.profile.coins -= meta.cost;
    this.profile.items[itemId] = (this.profile.items[itemId] || 0) + 1;
    this.save();
    return { ok: true, count: this.profile.items[itemId] };
  }

  consumeItem(itemId) {
    const cur = this.profile.items[itemId] || 0;
    if (cur <= 0) return false;
    this.profile.items[itemId] = cur - 1;
    this.save();
    return true;
  }

  grantItem(itemId, amount = 1) {
    this.profile.items[itemId] = (this.profile.items[itemId] || 0) + amount;
    this.save();
  }

  getLeaderboard(tab = 'campaign') {
    const campaignScore = this.getCampaignTotalScore();
    const totalStars = this.getTotalStars();
    const endlessScore = this.profile.endlessBestScore;

    const entries = ARCADE_RIVALS.map((r) => ({
      id: r.id,
      nickname: r.nickname,
      tag: r.tag,
      difficulty: r.difficulty || 'normal',
      isPlayer: false,
      value: tab === 'endless' ? r.endless : tab === 'stars' ? r.stars : r.campaign,
      tieBreaker: r.campaign
    }));

    const playerDiff = tab === 'endless'
      ? (this.profile.endlessBestDifficulty || this.profile.difficulty || DEFAULT_DIFFICULTY)
      : (this.profile.bestDifficulty || this.profile.difficulty || DEFAULT_DIFFICULTY);

    entries.push({
      id: 'player',
      nickname: this.profile.nickname,
      tag: '我的战绩',
      difficulty: playerDiff,
      isPlayer: true,
      value: tab === 'endless' ? endlessScore : tab === 'stars' ? totalStars : campaignScore,
      tieBreaker: campaignScore,
      promotion: this.profile.rankPromotions[tab] || 0
    });

    entries.sort((a, b) => {
      if (b.value !== a.value) return b.value - a.value;
      if (b.tieBreaker !== a.tieBreaker) return b.tieBreaker - a.tieBreaker;
      return a.isPlayer ? -1 : 1;
    });

    return entries.map((item, idx) => ({
      ...item,
      rank: idx + 1
    }));
  }
}
