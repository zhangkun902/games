export const RING_SKINS = [
  {
    id: 'classic_gold',
    name: '经典流金',
    cost: 0,
    minStars: 0,
    outerColor: '#FFD166',
    innerColor: '#FFF3B0',
    glowColor: 'rgba(255, 209, 102, 0.85)',
    trailColors: ['#FFD166', '#FFF3B0', '#FF9F1C'],
    trailStyle: 'sparkle',
    desc: '夜市经典鎏金套圈，散发温暖流光与星尘拖尾。'
  },
  {
    id: 'cyber_arc',
    name: '赛博电弧',
    cost: 200,
    minStars: 0,
    outerColor: '#00F5D4',
    innerColor: '#90F1EF',
    glowColor: 'rgba(0, 245, 212, 0.9)',
    trailColors: ['#00F5D4', '#00BBF9', '#FFFFFF'],
    trailStyle: 'electric',
    desc: '高频霓虹青脉冲环，飞行时跃动细密闪电粒子。'
  },
  {
    id: 'flame_phoenix',
    name: '烈焰凤凰',
    cost: 380,
    minStars: 0,
    outerColor: '#FF2A85',
    innerColor: '#FFD166',
    glowColor: 'rgba(255, 42, 133, 0.9)',
    trailColors: ['#FF2A85', '#FF6B35', '#FFD166'],
    trailStyle: 'flame',
    desc: '赤金交织的凤凰火环，划破夜空留下炽热火羽轨迹。'
  },
  {
    id: 'aurora_ice',
    name: '极光冰晶',
    cost: 520,
    minStars: 0,
    outerColor: '#72EFDD',
    innerColor: '#C77DFF',
    glowColor: 'rgba(114, 239, 221, 0.9)',
    trailColors: ['#72EFDD', '#C77DFF', '#E0FBFC'],
    trailStyle: 'crystal',
    desc: '极地寒冰与紫罗兰极光凝结而成，绽放六角冰晶微光。'
  },
  {
    id: 'dark_matter',
    name: '暗物质引力',
    cost: 800,
    minStars: 18,
    outerColor: '#9B5DE5',
    innerColor: '#FFD166',
    glowColor: 'rgba(155, 93, 229, 0.95)',
    trailColors: ['#9B5DE5', '#F72585', '#FFD166'],
    trailStyle: 'vortex',
    desc: '传说级暗紫黑洞金边神环（18星或800币解锁），自带深空引力漩涡残影。'
  }
];

export function getSkinById(skinId) {
  return RING_SKINS.find((s) => s.id === skinId) || RING_SKINS[0];
}
