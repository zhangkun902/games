import { ACHIEVEMENTS } from '../data/achievements.js';
import { ACTIVE_ITEMS } from '../data/prizes.js';
import { RING_SKINS } from '../data/skins.js';

export const STORAGE_KEY = 'neon_ring_toss_profile_v1';

export const PRESET_NICKNAMES = [
  '霓虹神射手',
  '夜市套圈王',
  '赛博追风者',
  '空心绝杀客',
  '流金捕龙人',
  '银河小霸王'
];

export const ARCADE_RIVALS = [
  { id: 'npc_1', nickname: '阿凯·天台宗师', tag: '传奇摊主', campaign: 22600, endless: 9800, stars: 29 },
  { id: 'npc_2', nickname: '霓虹狐仙', tag: '空心女王', campaign: 18400, endless: 7600, stars: 26 },
  { id: 'npc_3', nickname: '零度电弧', tag: '赛博猎手', campaign: 14800, endless: 6100, stars: 22 },
  { id: 'npc_4', nickname: '星际浪客Leo', tag: '连击狂人', campaign: 11200, endless: 4650, stars: 18 },
  { id: 'npc_5', nickname: '像素小辣椒', tag: '盲盒欧皇', campaign: 8300, endless: 3400, stars: 14 },
  { id: 'npc_6', nickname: '夜猫子阿哲', tag: '街机常客', campaign: 5600, endless: 2350, stars: 10 },
  { id: 'npc_7', nickname: '可乐加冰', tag: '周末玩家', campaign: 3400, endless: 1580, stars: 7 },
  { id: 'npc_8', nickname: '招财小橘', tag: '萌新选手', campaign: 1850, endless: 960, stars: 4 },
  { id: 'npc_9', nickname: '糯米团子', tag: '夜市散步', campaign: 920, endless: 520, stars: 2 },
  { id: 'npc_10', nickname: '路人小王', tag: '初来乍到', campaign: 380, endless: 240, stars: 1 }
];

export function createDefaultProfile() {
  return {
    nickname: '霓虹神射手',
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

  recordCatch({ prizeId, isSwish = false, combo = 1, multiCatch = false }) {
    this.profile.totalCatches += 1;
    if (isSwish) this.profile.totalSwishes += 1;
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

  recordCampaignSettlement(levelId, { passed, stars, finalScore, coinsEarned }) {
    this.profile.coins += coinsEarned;
    const key = String(levelId);
    const prev = this.profile.levelRecords[key] || { bestScore: 0, stars: 0 };
    this.profile.levelRecords[key] = {
      bestScore: Math.max(prev.bestScore, finalScore),
      stars: Math.max(prev.stars, stars)
    };
    if (passed && levelId >= this.profile.unlockedLevel && levelId < 10) {
      this.profile.unlockedLevel = levelId + 1;
    }
    const newlyUnlocked = this.evaluateAchievements();
    this.syncCloudAndRanks();
    return newlyUnlocked;
  }

  recordEndlessRun({ score, wave }) {
    const coinsEarned = Math.max(15, Math.floor(score / 95) + wave * 12);
    this.profile.coins += coinsEarned;
    this.profile.endlessBestScore = Math.max(this.profile.endlessBestScore, score);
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
      return { ok: false, reason: '霓虹币不足' };
    }

    this.profile.coins -= skin.cost;
    this.profile.unlockedSkins.push(skinId);
    this.profile.equippedSkin = skinId;
    this.save();
    return { ok: true, action: 'purchased', skin };
  }

  buyItem(itemId) {
    const meta = ACTIVE_ITEMS[itemId];
    if (!meta) return { ok: false, reason: '未知道具' };
    if (this.profile.coins < meta.cost) {
      return { ok: false, reason: '霓虹币不足' };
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
      isPlayer: false,
      value: tab === 'endless' ? r.endless : tab === 'stars' ? r.stars : r.campaign,
      tieBreaker: r.campaign
    }));

    entries.push({
      id: 'player',
      nickname: this.profile.nickname,
      tag: '我的战绩',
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
