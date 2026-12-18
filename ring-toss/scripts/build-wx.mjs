#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const outDir = path.join(rootDir, 'wx-minigame');
const openDataDir = path.join(outDir, 'open-data-context');

const MODULE_ORDER = [
  'platform/wxAdapter.js',
  'audio/synthAudio.js',
  'data/difficulties.js',
  'data/prizes.js',
  'data/skins.js',
  'data/achievements.js',
  'core/physics.js',
  'data/levels.js',
  'state/storage.js',
  'render/effects.js',
  'render/prizeRenderer.js',
  'render/uiRenderer.js',
  'game.js'
];

function stripEsmSyntax(source, relPath) {
  let code = source;
  // 移除多行与单行 import 语句
  code = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // 移除纯重导出语句 export { ... }
  code = code.replace(/^\s*export\s*\{[^}]*\}\s*(?:from\s*['"][^'"]+['"])?;?\s*$/gm, '');
  // 将 export const / function / class 转为普通声明
  code = code.replace(/^\s*export\s+(const|let|var|function|class)\s+/gm, '$1 ');
  return `// ---- [${relPath}] ----\n${code.trim()}\n`;
}

export function buildWeChatMiniGame() {
  fs.mkdirSync(openDataDir, { recursive: true });

  const chunks = [
    `/**`,
    ` * 《霓虹套圈王 (Neon Ring Toss)》— 微信小游戏无 DOM 纯 Canvas 2D 构建产物`,
    ` * 由 scripts/build-wx.mjs 自动打包生成`,
    ` */`,
    `(function () {`,
    `  'use strict';`,
    `  const LOGICAL_WIDTH = 450;`,
    `  const LOGICAL_HEIGHT = 800;\n`
  ];

  for (const rel of MODULE_ORDER) {
    const abs = path.join(srcDir, rel);
    const raw = fs.readFileSync(abs, 'utf8');
    chunks.push(stripEsmSyntax(raw, rel));
  }

  chunks.push(`
  // 启动微信小游戏主循环
  if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') {
    const adapter = createWxAdapter(wx);
    const game = new NeonRingTossGame(adapter);
    game.start();
    globalThis.__NEON_RING_TOSS_WX__ = game;
  }
})();
`);

  const bundlePath = path.join(outDir, 'game.js');
  fs.writeFileSync(bundlePath, chunks.join('\n'), 'utf8');

  // 生成标准 game.json
  const gameJson = {
    deviceOrientation: 'portrait',
    showStatusBar: false,
    openDataContext: 'open-data-context',
    networkTimeout: {
      request: 10000,
      connectSocket: 10000,
      uploadFile: 10000,
      downloadFile: 10000
    }
  };
  fs.writeFileSync(path.join(outDir, 'game.json'), JSON.stringify(gameJson, null, 2) + '\n', 'utf8');

  // 生成标准微信开发者工具 project.config.json
  const projectConfig = {
    description: '霓虹套圈王 (Neon Ring Toss) 微信小游戏工程',
    setting: {
      urlCheck: false,
      es6: true,
      enhance: true,
      minified: true,
      newFeature: true
    },
    compileType: 'game',
    libVersion: '3.3.4',
    appid: 'touristappid',
    projectname: 'neon-ring-toss-wx',
    condition: {}
  };
  fs.writeFileSync(
    path.join(outDir, 'project.config.json'),
    JSON.stringify(projectConfig, null, 2) + '\n',
    'utf8'
  );

  // 生成开放数据域好友排行榜渲染子域 open-data-context/index.js
  const openDataCode = `/**
 * 《霓虹套圈王》微信开放数据域 — 好友同玩排行榜渲染器
 */
const sharedCanvas = wx.getSharedCanvas();
const ctx = sharedCanvas.getContext('2d');

let currentTab = 'campaign';
let friendList = [];

const KEY_MAP = {
  campaign: 'campaign_score',
  endless: 'endless_score',
  stars: 'total_stars'
};

function parseKvValue(kvList, targetKey) {
  if (!Array.isArray(kvList)) return 0;
  const found = kvList.find((item) => item.key === targetKey);
  return found ? Number(found.value) || 0 : 0;
}

function drawFriendList() {
  const w = sharedCanvas.width || 380;
  const h = sharedCanvas.height || 440;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(14, 12, 36, 0.94)';
  ctx.fillRect(0, 0, w, h);

  const keyName = KEY_MAP[currentTab] || 'campaign_score';
  const sorted = [...friendList]
    .map((u) => ({
      nickname: u.nickname || '微信好友',
      value: parseKvValue(u.KVDataList, keyName)
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  if (sorted.length === 0) {
    ctx.fillStyle = '#00F5D4';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('暂无好友战绩 · 快邀请好友比拼套圈吧!', w * 0.5, h * 0.5);
    return;
  }

  sorted.forEach((row, idx) => {
    const y = 16 + idx * 50;
    ctx.fillStyle = idx < 3 ? 'rgba(38, 28, 76, 0.9)' : 'rgba(22, 18, 52, 0.8)';
    ctx.fillRect(12, y, w - 24, 42);

    ctx.textAlign = 'left';
    ctx.fillStyle = idx === 0 ? '#FFD166' : '#00F5D4';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('#' + (idx + 1) + '  ' + row.nickname, 26, y + 26);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFD166';
    ctx.fillText(currentTab === 'stars' ? ('★ ' + row.value) : (row.value + ' 分'), w - 26, y + 26);
  });
}

function fetchFriends() {
  const key = KEY_MAP[currentTab] || 'campaign_score';
  wx.getFriendCloudStorage({
    keyList: ['campaign_score', 'endless_score', 'total_stars'],
    success(res) {
      friendList = (res && res.data) || [];
      drawFriendList();
    },
    fail() {
      drawFriendList();
    }
  });
}

wx.onMessage((msg) => {
  if (!msg || !msg.type) return;
  if (msg.type === 'RENDER_FRIENDS') {
    currentTab = msg.tab || 'campaign';
    fetchFriends();
  } else if (msg.type === 'UPDATE_SCORE') {
    fetchFriends();
  }
});
`;

  fs.writeFileSync(path.join(openDataDir, 'index.js'), openDataCode, 'utf8');

  return {
    outDir,
    bundlePath,
    bundleBytes: fs.statSync(bundlePath).size
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildWeChatMiniGame();
  console.log(`[build-wx] Exported WeChat Mini Game to ${result.outDir} (${result.bundleBytes} bytes)`);
}
