export const PRIZE_CATALOG = {
  rubber_duck: {
    id: 'rubber_duck',
    name: '大黄鸭玩偶',
    rarity: 'common',
    rarityLabel: '常见',
    baseScore: 100,
    neckRadius: 11,
    bodyRadius: 17,
    height: 39,
    primaryColor: '#FFD60A',
    accentColor: '#FF7B00',
    desc: '景区地摊前排人手一只的憨萌捏捏叫大黄鸭，圆脑袋十分好套。'
  },
  neon_cola: {
    id: 'neon_cola',
    name: '冰镇橘子汽水',
    rarity: 'common',
    rarityLabel: '常见',
    baseScore: 120,
    neckRadius: 8.5,
    bodyRadius: 14,
    height: 45,
    primaryColor: '#FF7A18',
    accentColor: '#FFF3D6',
    desc: '老北京胡同经典玻璃瓶橘子汽水，皇冠铁盖细长瓶颈，最地道的套圈目标！'
  },
  lucky_cat: {
    id: 'lucky_cat',
    name: '陶瓷招财金猫',
    rarity: 'rare',
    rarityLabel: '精品',
    baseScore: 180,
    neckRadius: 12,
    bodyRadius: 18,
    height: 43,
    primaryColor: '#FFF8EE',
    accentColor: '#D93829',
    desc: '景德镇白瓷烧制的摇手招财福猫，系红绳铜铃铛，喜庆讨彩头。'
  },
  astronaut: {
    id: 'astronaut',
    name: '国宝大熊猫公仔',
    rarity: 'rare',
    rarityLabel: '精品',
    baseScore: 240,
    neckRadius: 12,
    bodyRadius: 18,
    height: 47,
    primaryColor: '#F8F9FA',
    accentColor: '#3D9970',
    desc: '怀抱嫩绿鲜竹叶的圆滚滚毛绒大熊猫玩偶，古镇景区最抢手的人气王。'
  },
  crystal_orb: {
    id: 'crystal_orb',
    name: '景德镇青花瓷瓶',
    rarity: 'rare',
    rarityLabel: '精品',
    baseScore: 260,
    neckRadius: 10.5,
    bodyRadius: 17,
    height: 44,
    primaryColor: '#F4F8FF',
    accentColor: '#2B59C3',
    desc: '白釉泛青、手绘缠枝莲纹的束颈青花小赏瓶，圈落瓶颈清脆悦耳。'
  },
  retro_handheld: {
    id: 'retro_handheld',
    name: '怀旧掌上游戏机',
    rarity: 'epic',
    rarityLabel: '珍品',
    baseScore: 320,
    neckRadius: 13,
    bodyRadius: 19,
    height: 46,
    primaryColor: '#F2B84B',
    accentColor: '#D93829',
    desc: '童年记忆里的黄壳红键俄罗斯方块掌机，摆在中后排木箱上的紧俏货。'
  },
  cyber_lantern: {
    id: 'cyber_lantern',
    name: '古镇非遗宫灯',
    rarity: 'epic',
    rarityLabel: '珍品',
    baseScore: 350,
    neckRadius: 12,
    bodyRadius: 19,
    height: 47,
    primaryColor: '#D93829',
    accentColor: '#F2B84B',
    desc: '红木六角雕花骨架配描金红绸流苏的手工宫灯，古街夜游头号彩头。'
  },
  golden_trophy: {
    id: 'golden_trophy',
    name: '典藏酱香名酒瓶',
    rarity: 'legendary',
    rarityLabel: '重奖',
    baseScore: 460,
    neckRadius: 9.5,
    bodyRadius: 16,
    height: 51,
    primaryColor: '#FFFDF7',
    accentColor: '#D93829',
    desc: '栓着飘逸红丝带的乳白瓷瓶典藏名酒，每个套圈摊后排最受大爷们盯防的硬通货！'
  },
  mystery_box: {
    id: 'mystery_box',
    name: '老街锦鲤红福袋',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 160,
    neckRadius: 12.5,
    bodyRadius: 18,
    height: 40,
    primaryColor: '#D93829',
    accentColor: '#F2B84B',
    isSpecial: true,
    desc: '金绳束口的大红织锦「福」字盲袋！套中随机开出：+380 彩头分、+2 枚套圈或随机道具。'
  },
  hourglass: {
    id: 'hourglass',
    name: '黄铜计时沙漏',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 130,
    neckRadius: 11,
    bodyRadius: 16,
    height: 44,
    primaryColor: '#E0A458',
    accentColor: '#FFF3D6',
    isSpecial: true,
    timeBonus: 8,
    desc: '古玩摊淘来的精铸黄铜流沙漏，限时关卡套中立即延长 +8 秒宝贵时间！'
  },
  energy_star: {
    id: 'energy_star',
    name: '喜庆大红绣球',
    rarity: 'special',
    rarityLabel: '奇遇',
    baseScore: 150,
    neckRadius: 11.5,
    bodyRadius: 16.5,
    height: 40,
    primaryColor: '#E03131',
    accentColor: '#FFD166',
    isSpecial: true,
    feverBonus: 48,
    desc: '金丝彩绸扎制的大红喜庆绣球，套中瞬间注入 +48%「鸿运当头」双倍热力！'
  },
  bomb_peg: {
    id: 'bomb_peg',
    name: '扎手仙人掌盆栽',
    rarity: 'hazard',
    rarityLabel: '挡圈坑',
    baseScore: -120,
    neckRadius: 11.5,
    bodyRadius: 16.5,
    height: 44,
    primaryColor: '#3D9970',
    accentColor: '#C96A40',
    isHazard: true,
    desc: '摊主专门摆在名酒旁挡路的带刺仙人掌瓦盆！误套不仅弹飞套圈，还倒扣120分断连击！'
  },
  cyber_dragon: {
    id: 'cyber_dragon',
    name: '镇摊之宝·纯金祥龙',
    rarity: 'mythic',
    rarityLabel: '镇摊王',
    baseScore: 850,
    neckRadius: 14,
    bodyRadius: 22.5,
    height: 68,
    primaryColor: '#F2B84B',
    accentColor: '#D93829',
    isBoss: true,
    desc: '端坐正中红绸高台、口衔夜明珠的足金盘龙瑞兽摆件，套中它摊主当场敲锣送行！'
  }
};

export const PRIZE_LIST = Object.values(PRIZE_CATALOG);

export const ACTIVE_ITEMS = {
  giant_ring: {
    id: 'giant_ring',
    name: '特大号竹藤圈',
    shortName: '大藤圈',
    cost: 60,
    color: '#F2B84B',
    icon: '◎',
    desc: '本回合换用特大号宽口藤圈（内径+45%），极易双喜临门'
  },
  magnet_ring: {
    id: 'magnet_ring',
    name: '老街吸铁巧圈',
    shortName: '吸铁圈',
    cost: 75,
    color: '#D93829',
    icon: '🧲',
    desc: '暗藏巧劲自动朝落点旁高价值重奖偏转，并避开仙人掌'
  },
  laser_sight: {
    id: 'laser_sight',
    name: '定风瞄准罗盘',
    shortName: '定风镜',
    cost: 50,
    color: '#3D9970',
    icon: '⌖',
    desc: '本回合完全免疫巷风吹偏，并按当前难度提供瞄准辅助线'
  }
};

export const ITEM_LIST = Object.values(ACTIVE_ITEMS);
