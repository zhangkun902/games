# Games — 休闲街机小游戏仓库

当前收录精品原创 Web / 微信小游戏双端项目：

## 🏮 《老街套圈王》— 中国古街景区实景 3D 物理套圈

位于 [`./ring-toss/`](./ring-toss/) 目录，完整游戏设计文档与微信迁移指南见 [`./ring-toss/DESIGN.md`](./ring-toss/DESIGN.md)。

### 核心特性
- **中国古街景区地摊烟火实景**：青砖黛瓦马头墙与亮灯花窗、「冰糖葫芦 / 桂花米糕」随风布幌、横跨街面的大红圆灯笼流苏与暖黄钨丝串灯、青石板路面铺墨绿毛毡与红白蓝三色防潮油布边角、6块红泥砖压边、「扫码套圈 10元15圈」小立牌、竹编箩筐与红白大声公扩音器。
- **简单 / 一般 / 困难 三档科学难度机制**：
  - **简单模式（1.0x）**：显示力度条 + 方向箭头 + 抛物线 + 地面落点提示圈，宽口易中；
  - **一般模式（1.35x，默认）**：隐藏落点准星与轨迹！仅显示「力度蓄力条 + 出手方向短箭头」，凭肉眼透视估远近；
  - **困难模式（1.85x，冲榜印章）**：仅显示纯「力度条」（无方向箭头、无落点圈），靠观察头顶大红灯笼金色流苏偏摆「观灯穗辨风」+ 窄口高弹物理硬核盲狙。
- **第一人称握圈甩腕与 3D 穿套遮挡**：支持向前快速甩腕（Flick）与拉弓双操控、手腕前甩跟随与竹筐抽圈上膛、前后半环分离穿套遮挡（挂脖悬念晃动 → 顺滑落底套稳）及台面多次衰减弹跳物理音效。
- **国民级奖品、十摊闯关与多维风云榜**：收录大黄鸭、北冰洋风橘子汽水、招财猫、抱竹大熊猫、景德镇青花瓷、俄罗斯方块掌机、飞天名酒瓶、锦鲤红福袋、挡路仙人掌与镇摊纯金祥龙；支持 10 大关卡、无尽庙会挑战、5 款传统材质套圈与带难度印章的三栏排行榜。
- **微信小游戏无缝迁移**：100% 纯 Canvas 2D 渲染 + 独立 `platform` 适配层，内置一键构建脚本生成完整微信小游戏包与开放数据域好友排行榜。

### 快速运行与验证

```bash
# 1. 启动本地/局域网常驻 HTTP 服务（支持本机与同一 Wi-Fi 手机浏览器/微信扫码试玩）
cd ring-toss && npm start
# 本机访问 http://127.0.0.1:8765/ring-toss/
# 手机访问 http://<本机局域网IP>:8765/ring-toss/

# 2. 运行自动化单元测试
cd ring-toss && npm test

# 3. 构建纯静态 Web 生产发布目录 dist/
cd ring-toss && npm run build:web

# 4. 一键导出微信小游戏工程至 ring-toss/wx-minigame/
cd ring-toss && npm run build:wx
```

### 线上部署指南

1. **GitHub Pages 自动部署（内置 `.github/workflows/deploy-pages.yml`）**：
   - 仓库已内置标准 GitHub Pages Actions 工作流与 `.nojekyll` 配置。
   - 在 GitHub 仓库页面进入 **Settings → Pages → Build and deployment**，将 **Source** 选择为 **GitHub Actions**（注：若账号为 GitHub Free 计划，GitHub 要求仓库为 Public 或升级 GitHub Pro/Team 后方可启用私有仓 Pages）。开启后每次推送至 `main` 分支（或在 Actions 页手动点击 `Run workflow`）即自动发布至 `https://<owner>.github.io/<repo>/ring-toss/`。
2. **任意静态服务器 / 云托管一键发布（`dist/`）**：
   - 运行 `cd ring-toss && npm run build:web` 生成零开发脚本残留的纯静态产物目录 `./dist/`，可直接上传或指向 Nginx、阿里云 OSS、腾讯云 COS、Vercel、Cloudflare Pages 等任意静态托管服务。
3. **微信小游戏导入与提审发布（`ring-toss/wx-minigame/`）**：
   - 运行 `cd ring-toss && npm run build:wx` 更新无 DOM 依赖包，打开 **微信开发者工具 → 小游戏 → 导入项目**，目录选择 `ring-toss/wx-minigame/`，填入正式小程序/小游戏 `AppID` 即可真机预览与上传提审。