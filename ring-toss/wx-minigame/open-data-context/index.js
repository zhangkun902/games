/**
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
