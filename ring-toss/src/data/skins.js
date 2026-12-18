export const RING_SKINS = [
  {
    id: 'classic_gold',
    name: '原色实心藤圈',
    cost: 0,
    minStars: 0,
    outerColor: '#D9A048',
    innerColor: '#FFE4A0',
    glowColor: 'rgba(242, 184, 75, 0.55)',
    trailColors: ['#E9B44C', '#FFF1C9', '#C68428'],
    trailStyle: 'sparkle',
    desc: '老街套圈摊最经典的竹节缠胶实心藤圈，韧性十足、手感扎实。'
  },
  {
    id: 'cyber_arc',
    name: '街头亮红塑圈',
    cost: 200,
    minStars: 0,
    outerColor: '#E03131',
    innerColor: '#FF8787',
    glowColor: 'rgba(224, 49, 49, 0.6)',
    trailColors: ['#E03131', '#FF6B6B', '#FFE3E3'],
    trailStyle: 'electric',
    desc: '景区地摊最常见的朱红硬质塑料圈，色泽醒目、破风轻快。'
  },
  {
    id: 'flame_phoenix',
    name: '精铸黄铜吉环',
    cost: 380,
    minStars: 0,
    outerColor: '#E69F22',
    innerColor: '#FFF3BF',
    glowColor: 'rgba(230, 159, 34, 0.68)',
    trailColors: ['#E69F22', '#D9480F', '#FFD43B'],
    trailStyle: 'flame',
    desc: '沉甸甸的抛光黄铜圆环，飞行稳健，落台金声玉振。'
  },
  {
    id: 'aurora_ice',
    name: '温润翡翠玉环',
    cost: 520,
    minStars: 0,
    outerColor: '#2F9E66',
    innerColor: '#B2F2BB',
    glowColor: 'rgba(47, 158, 102, 0.65)',
    trailColors: ['#2F9E66', '#69DB7C', '#EBFBEE'],
    trailStyle: 'crystal',
    desc: '仿古镇玉器坊翠玉镯质感打造的通透碧绿套圈，温润典雅。'
  },
  {
    id: 'dark_matter',
    name: '紫檀鎏金御环',
    cost: 800,
    minStars: 18,
    outerColor: '#8C3B2B',
    innerColor: '#FFD166',
    glowColor: 'rgba(242, 184, 75, 0.78)',
    trailColors: ['#8C3B2B', '#D93829', '#FFD166'],
    trailStyle: 'vortex',
    desc: '小叶紫檀镶嵌足金丝线的镇街名环（18星或800铜钱解锁），宗师身份象征。'
  }
];

export function getSkinById(skinId) {
  return RING_SKINS.find((s) => s.id === skinId) || RING_SKINS[0];
}
