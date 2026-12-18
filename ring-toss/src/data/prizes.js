export const PRIZE_CATALOG = {
  rubber_duck: {
    id: 'rubber_duck',
    name: '赛博小黄鸭',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 100,
    neckRadius: 11,
    bodyRadius: 18,
    height: 34,
    primaryColor: '#FFD60A',
    accentColor: '#00F5D4',
    desc: '戴着霓虹护目镜的夜市人气王小黄鸭，新手练习空心绝杀的最佳拍档。'
  },
  neon_cola: {
    id: 'neon_cola',
    name: '霓虹冰爽可乐',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 120,
    neckRadius: 10,
    bodyRadius: 15,
    height: 38,
    primaryColor: '#FF2A85',
    accentColor: '#00F5D4',
    desc: '罐身流淌电光青与洋红气泡的特调汽水，细长瓶身十分适合精准套取。'
  },
  lucky_cat: {
    id: 'lucky_cat',
    name: '流光招财猫',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 180,
    neckRadius: 12,
    bodyRadius: 20,
    height: 40,
    primaryColor: '#FFF3E2',
    accentColor: '#FFD166',
    desc: '不停挥爪招财的国潮机械福猫，胸前悬挂发光霓虹金币，套中额外喜庆。'
  },
  astronaut: {
    id: 'astronaut',
    name: '潮玩宇航员',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 240,
    neckRadius: 12,
    bodyRadius: 19,
    height: 44,
    primaryColor: '#E0FBFC',
    accentColor: '#9B5DE5',
    desc: '镀金反射面罩搭配等离子喷气背包的限定潮玩公仔。'
  },
  crystal_orb: {
    id: 'crystal_orb',
    name: '星云水晶球',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 260,
    neckRadius: 13,
    bodyRadius: 20,
    height: 40,
    primaryColor: '#72EFDD',
    accentColor: '#F72585',
    desc: '内部封存旋转赛博星云的通透水晶球，折射出梦幻极光。'
  },
  retro_handheld: {
    id: 'retro_handheld',
    name: '复古霓虹掌机',
    rarity: 'epic',
    rarityLabel: '史诗',
    baseScore: 320,
    neckRadius: 13,
    bodyRadius: 21,
    height: 44,
    primaryColor: '#7B2CBF',
    accentColor: '#00F5D4',
    desc: '点亮像素屏幕的透明紫限定掌机，资深街机玩家梦寐以求的藏品。'
  },
  cyber_lantern: {
    id: 'cyber_lantern',
    name: '国潮赛博花灯',
    rarity: 'epic',
    rarityLabel: '史诗',
    baseScore: 350,
    neckRadius: 12,
    bodyRadius: 21,
    height: 46,
    primaryColor: '#FF2A85',
    accentColor: '#FFD166',
    desc: '六角鎏金骨架配全息流苏的国潮宫灯，点亮整条赛博夜市街区。'
  },
  golden_trophy: {
    id: 'golden_trophy',
    name: '传奇黄金奖杯',
    rarity: 'legendary',
    rarityLabel: '传说',
    baseScore: 460,
    neckRadius: 13,
    bodyRadius: 22,
    height: 50,
    primaryColor: '#FFD166',
    accentColor: '#FFF3B0',
    desc: '专属聚光灯照耀的纯金冠军圣杯，高分冲星的必争目标。'
  },
  mystery_box: {
    id: 'mystery_box',
    name: '神秘霓虹盲盒',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 160,
    neckRadius: 13,
    bodyRadius: 20,
    height: 38,
    primaryColor: '#9B5DE5',
    accentColor: '#00F5D4',
    isSpecial: true,
    desc: '全息问号潮玩盲盒！套中后随机开出：+380 暴击大奖、+2 枚套圈或随机主动道具。'
  },
  hourglass: {
    id: 'hourglass',
    name: '极速加时沙漏',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 130,
    neckRadius: 11,
    bodyRadius: 17,
    height: 42,
    primaryColor: '#00BBF9',
    accentColor: '#FFD166',
    isSpecial: true,
    timeBonus: 8,
    desc: '流淌星砂的时空沙漏，限时关卡套中立即延长 +8 秒倒计时！'
  },
  energy_star: {
    id: 'energy_star',
    name: '狂热能量星',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 150,
    neckRadius: 11,
    bodyRadius: 18,
    height: 40,
    primaryColor: '#00F5D4',
    accentColor: '#FF2A85',
    isSpecial: true,
    feverBonus: 48,
    desc: '高能等离子星核，套中瞬间注入 +48% FEVER 狂热能量！'
  },
  bomb_peg: {
    id: 'bomb_peg',
    name: '高压电击炸弹桩',
    rarity: 'hazard',
    rarityLabel: '危险',
    baseScore: -120,
    neckRadius: 12,
    bodyRadius: 18,
    height: 36,
    primaryColor: '#FF3355',
    accentColor: '#FFE600',
    isHazard: true,
    desc: '缠绕高压电弧的危险警示桩！误套将扣除 120 分并中断当前连击。'
  },
  cyber_dragon: {
    id: 'cyber_dragon',
    name: '终极Boss·赛博神龙',
    rarity: 'mythic',
    rarityLabel: '神话Boss',
    baseScore: 850,
    neckRadius: 15,
    bodyRadius: 26,
    height: 62,
    primaryColor: '#FFD166',
    accentColor: '#00F5D4',
    isBoss: true,
    desc: '盘踞夜市之巅的国潮机甲神龙，口衔霓虹龙珠，突破护盾将其收服即可封神！'
  }
};

export const PRIZE_LIST = Object.values(PRIZE_CATALOG);

export const ACTIVE_ITEMS = {
  giant_ring: {
    id: 'giant_ring',
    name: '巨无霸大圈',
    shortName: '大圈',
    cost: 60,
    color: '#FFD166',
    icon: '◎',
    desc: '本回合套圈内径扩大 +45%，轻松触发一箭双雕'
  },
  magnet_ring: {
    id: 'magnet_ring',
    name: '磁力引力圈',
    shortName: '磁吸',
    cost: 75,
    color: '#FF2A85',
    icon: '🧲',
    desc: '落点自动磁吸附近最高分奖品，并智能避开炸弹桩'
  },
  laser_sight: {
    id: 'laser_sight',
    name: '定风激光镜',
    shortName: '定风',
    cost: 50,
    color: '#00F5D4',
    icon: '⌖',
    desc: '本回合完全免疫横风干扰，开启全段精准激光锁点'
  }
};

export const ITEM_LIST = Object.values(ACTIVE_ITEMS);
