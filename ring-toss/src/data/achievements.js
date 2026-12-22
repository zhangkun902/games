export const ACHIEVEMENTS = [
  {
    id: 'first_catch',
    name: '开门见喜',
    icon: '🎯',
    desc: '首次在老街地摊成功套中任意奖品',
    rewardCoins: 40,
    check: (stats) => stats.totalCatches >= 1
  },
  {
    id: 'swish_master',
    name: '百步穿杨',
    icon: '✨',
    desc: '累计打出 5 次零擦碰「空心入套」',
    rewardCoins: 80,
    check: (stats) => stats.totalSwishes >= 5
  },
  {
    id: 'combo_king',
    name: '连中五元',
    icon: '🔥',
    desc: '单局达成 5 连中及以上',
    rewardCoins: 90,
    check: (stats) => stats.maxCombo >= 5
  },
  {
    id: 'double_hawk',
    name: '双喜临门',
    icon: '🦅',
    desc: '累计打出 2 次「完美抖腕 + 空心入套」绝佳好球',
    rewardCoins: 100,
    check: (stats) =>
      (stats.multiCatchCount || 0) >= 1 ||
      (stats.perfectSwishCount || 0) >= 2 ||
      (stats.totalSwishes || 0) >= 3
  },
  {
    id: 'fever_time',
    name: '鸿运当头',
    icon: '🏮',
    desc: '攒满热力触发「鸿运当头」双倍时刻',
    rewardCoins: 80,
    check: (stats) => stats.feverCount >= 1
  },
  {
    id: 'dragon_slayer',
    name: '镇摊捕龙手',
    icon: '🐉',
    desc: '成功抱走镇摊之宝「纯金祥龙」让老板敲锣送行',
    rewardCoins: 200,
    check: (stats) => Boolean(stats.bossDefeated)
  },
  {
    id: 'collector_pro',
    name: '满载而归',
    icon: '🏆',
    desc: '点亮至少 10 种老街地摊奖品图鉴',
    rewardCoins: 150,
    check: (stats) => Object.keys(stats.prizeCounts || {}).filter((k) => stats.prizeCounts[k] > 0).length >= 10
  },
  {
    id: 'star_champion',
    name: '老街套圈王',
    icon: '🌟',
    desc: '闯关模式累计摘得 20 颗金星',
    rewardCoins: 180,
    check: (stats) => (stats.totalStars || 0) >= 20
  }
];
