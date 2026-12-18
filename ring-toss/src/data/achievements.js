export const ACHIEVEMENTS = [
  {
    id: 'first_catch',
    name: '初试身手',
    icon: '🎯',
    desc: '首次在夜市成功套中任意奖品',
    rewardCoins: 40,
    check: (stats) => stats.totalCatches >= 1
  },
  {
    id: 'swish_master',
    name: '空心神射',
    icon: '✨',
    desc: '累计打出 5 次零擦碰「空心绝杀 (Swish)」',
    rewardCoins: 80,
    check: (stats) => stats.totalSwishes >= 5
  },
  {
    id: 'combo_king',
    name: '连击暴走',
    icon: '🔥',
    desc: '单局达成 5 连击及以上',
    rewardCoins: 90,
    check: (stats) => stats.maxCombo >= 5
  },
  {
    id: 'double_hawk',
    name: '一箭双雕',
    icon: '🦅',
    desc: '单枚套圈同时捕获 2 件及以上奖品',
    rewardCoins: 100,
    check: (stats) => stats.multiCatchCount >= 1
  },
  {
    id: 'fever_time',
    name: '夜市狂热',
    icon: '⚡',
    desc: '攒满能量触发 FEVER 狂热时刻',
    rewardCoins: 80,
    check: (stats) => stats.feverCount >= 1
  },
  {
    id: 'dragon_slayer',
    name: '神龙驯服者',
    icon: '🐉',
    desc: '成功收服终极 Boss「赛博神龙」',
    rewardCoins: 200,
    check: (stats) => Boolean(stats.bossDefeated)
  },
  {
    id: 'collector_pro',
    name: '全图鉴收藏家',
    icon: '🏆',
    desc: '点亮至少 10 种不同夜市奖品图鉴',
    rewardCoins: 150,
    check: (stats) => Object.keys(stats.prizeCounts || {}).filter((k) => stats.prizeCounts[k] > 0).length >= 10
  },
  {
    id: 'star_champion',
    name: '霓虹满星王',
    icon: '🌟',
    desc: '闯关模式累计摘得 20 颗星章',
    rewardCoins: 180,
    check: (stats) => (stats.totalStars || 0) >= 20
  }
];
