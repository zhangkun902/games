export const DEFAULT_DIFFICULTY = 'normal';

export const DIFFICULTY_CONFIGS = {
  easy: {
    id: 'easy',
    name: '简单',
    fullName: '简单 · 景区体验',
    shortDesc: '显示抛物线与落点圈 · 大圈口易套中',
    detailDesc: '显示力度+方向+轨迹落点 · 圈口1.08x · 积分1.0x',
    badgeColor: '#3D9970',
    badgeTextColor: '#FFFDF7',
    ringRadiusMultiplier: 1.08,
    catchMarginBonus: 2.2,
    rimBounceRestitution: 0.36,
    windMultiplier: 0.6,
    gustVariance: 0,
    scoreMultiplier: 1.0,
    coinMultiplier: 1.0,
    showPowerBar: true,
    showDirectionArrow: true,
    showTrajectory: true,
    showLandingReticle: true,
    showSweetSpotRing: true,
    windHudMode: 'exact'
  },
  normal: {
    id: 'normal',
    name: '一般',
    fullName: '一般 · 老街熟手',
    shortDesc: '仅显示力度与方向 · 无落点准星 · 1.35x积分',
    detailDesc: '仅显示力度条+方向箭头 · 凭眼力估远近 · 积分1.35x',
    badgeColor: '#D9822B',
    badgeTextColor: '#FFFDF7',
    ringRadiusMultiplier: 1.0,
    catchMarginBonus: 0,
    rimBounceRestitution: 0.44,
    windMultiplier: 1.0,
    gustVariance: 0.08,
    scoreMultiplier: 1.35,
    coinMultiplier: 1.3,
    showPowerBar: true,
    showDirectionArrow: true,
    showTrajectory: false,
    showLandingReticle: false,
    showSweetSpotRing: true,
    windHudMode: 'grade'
  },
  hard: {
    id: 'hard',
    name: '困难',
    fullName: '困难 · 摊主克星',
    shortDesc: '仅显示纯力度条 · 观灯穗辨风 · 1.85x高倍冲榜',
    detailDesc: '仅显示力度(无方向/无落点) · 窄圈高弹 · 积分1.85x',
    badgeColor: '#C82829',
    badgeTextColor: '#FFFDF7',
    ringRadiusMultiplier: 0.90,
    catchMarginBonus: -1.8,
    rimBounceRestitution: 0.58,
    windMultiplier: 1.25,
    gustVariance: 0.22,
    scoreMultiplier: 1.85,
    coinMultiplier: 1.7,
    showPowerBar: true,
    showDirectionArrow: false,
    showTrajectory: false,
    showLandingReticle: false,
    showSweetSpotRing: false,
    windHudMode: 'natural'
  }
};

export const DIFFICULTY_LIST = [
  DIFFICULTY_CONFIGS.easy,
  DIFFICULTY_CONFIGS.normal,
  DIFFICULTY_CONFIGS.hard
];

export function getDifficultyConfig(difficultyId) {
  return DIFFICULTY_CONFIGS[difficultyId] || DIFFICULTY_CONFIGS[DEFAULT_DIFFICULTY];
}

export function getNextDifficultyId(currentId) {
  const order = ['easy', 'normal', 'hard'];
  const idx = order.indexOf(currentId);
  return order[(idx + 1) % order.length];
}

/**
 * 计算当前难度及主动道具状态下的瞄准辅助可见性规则：
 * - easy：力度 + 方向 + 轨迹 + 地面落点圈
 * - normal：仅力度 + 方向（无轨迹、无落点圈；开定风镜时临时给前段参考虚线）
 * - hard：仅纯力度条（无方向、无轨迹、无落点圈；开定风镜时临时给方向短箭头）
 */
export function getAimAssistVisibility(difficultyId, { laserSight = false, feverActive = false } = {}) {
  const cfg = getDifficultyConfig(difficultyId);
  const assisted = Boolean(laserSight || feverActive);

  if (cfg.id === 'easy') {
    return {
      showPowerBar: true,
      showDirectionArrow: true,
      showTrajectory: true,
      trajectoryRatio: assisted ? 1.0 : 0.72,
      showLandingReticle: true,
      showSweetSpotRing: true,
      windHudMode: cfg.windHudMode
    };
  }

  if (cfg.id === 'normal') {
    return {
      showPowerBar: true,
      showDirectionArrow: true,
      showTrajectory: assisted,
      trajectoryRatio: assisted ? 0.45 : 0,
      showLandingReticle: false,
      showSweetSpotRing: true,
      windHudMode: cfg.windHudMode
    };
  }

  // hard
  return {
    showPowerBar: true,
    showDirectionArrow: assisted,
    showTrajectory: false,
    trajectoryRatio: 0,
    showLandingReticle: false,
    showSweetSpotRing: false,
    windHudMode: cfg.windHudMode
  };
}

export function formatWindHudLabel(wind, windHudMode = 'grade', windLocked = false) {
  if (windLocked) {
    return '🧭 定风稳流中';
  }
  if (windHudMode === 'natural') {
    return '🏮 观灯穗辨风';
  }
  const abs = Math.abs(wind || 0);
  if (abs < 0.08) {
    return '🍃 无风平稳';
  }
  const arrow = wind > 0 ? '→' : '←';
  if (windHudMode === 'exact') {
    return `🍃 横风 ${arrow} ${abs.toFixed(1)}`;
  }
  const grade = abs < 0.75 ? '微风' : abs < 1.55 ? '和风' : '劲风';
  return `🍃 巷风 ${arrow} ${grade}`;
}
