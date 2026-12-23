# Stellafolk 星际游戏厅

厦门大学「计算思维导论」双人期末项目。正式站：[stellafolk.pages.dev](https://stellafolk.pages.dev/)。

从土星入场页进入游戏大厅，可注册登录、选择并互动八大行星伙伴。主打游戏「穿越土星环」支持单机任务、通关用时前十名榜和双人配对码 PK。大厅另有五款小游戏、好友 PK、在线名单、每日挑战、太阳系星图和实时观星。好友 PK 和飞船 PK 是不同的房间，配对码不通用。

**快速入口：** [正式试玩](https://stellafolk.pages.dev/) · [飞船游戏](https://stellafolk.pages.dev/ring-transit/) · [独立展示档案](showcase/README.md) · [素材与许可记录](ASSETS.md)

## 项目创意与开发成果

我们希望把太空探索、天文知识与课间游戏融入同一个浏览器体验，而不是把几款小游戏简单放在一起。

| 核心特色 | 我们的设计与实现 |
| --- | --- |
| **沉浸式星际入口** | 以土星和星环为视觉中心，设计动态入场镜头、注册登录流程和八颗可交互的行星伙伴；每颗行星有独立的造型、动画和语音。 |
| **穿越土星环** | 设计与开发三维飞行场景、飞船模型、陨石与冰带、废弃空间站及单机关卡，扩展双人房间对战和单机通关用时榜。 |
| **跨设备实时竞技** | 使用六位配对码建立私人对局，分离画面渲染与网络同步，通过本地输入预测、远端位置平滑和服务端状态确认减少联机等待与画面跳变。 |
| **天文互动** | 将可拖拽的三维太阳系、星体资料与根据观测地点和时间计算的实时夜空整合进网站，使玩家可以探索而不仅仅是游戏。 |
| **统一的星际游戏大厅** | 重构大厅视觉与行星主题素材，在基础小游戏上扩展每日挑战、账号、成绩排行、好友对战与在线状态。 |
| **可持续维护的技术结构** | 建立本机 Node.js / SQLite 与公网 Cloudflare Pages / D1 / Worker 的独立环境，并保留模型源文件、可复用模块和自动化测试。 |

项目使用中的设计与开发过程保留在 [Git 提交记录](https://github.com/Brownbin/final-project/commits/main/) 中。

## 来源与致谢

游戏厅部分基础代码来自 [AuR3L1US07/sweetfrog](https://github.com/AuR3L1US07/sweetfrog)，已获得原作者同意使用；上述主题设计、3D 飞船、行星伙伴及天文互动等为本项目的新增和改进工作。原作者归属及相关许可保留，素材出处见 [ASSETS.md](ASSETS.md)。

## 在自己的电脑上运行

需要 **Git 和 Node.js 24 或更新版本**。首次下载：

```powershell
git clone https://github.com/Brownbin/final-project.git
cd final-project
node server/server.mjs
```

- [本机大厅](http://127.0.0.1:4175/?enter=1#games) · [飞船模式选择](http://127.0.0.1:4175/ring-transit/) · [本机飞船 PK](http://127.0.0.1:4175/ring-transit/?mode=pk&stats=1)
- 账号和成绩存在自己电脑的 SQLite 文件中，不需要队友的数据库、账号或令牌。改前端后刷新；改服务端后用 Ctrl+C 停止旧服务再重新运行。
- 单机和配对流程可在本机试。用普通窗口和无痕窗口分别建房、加入。Node 本机版本的飞船 PK 走 HTTP 回退；要验证正式站使用的 WebSocket，请看 [Cloudflare 本地验证](cloudflare/LOCAL-VERIFICATION.md)。
- `127.0.0.1` 只在运行服务的电脑上有效。不同网络的两台电脑要用同一个公网 HTTPS 链接。

## 目录导航

| 内容 | 位置 |
| --- | --- |
| 土星入场、账号入口、行星伙伴 | `index.html`、`welcome.html`、`auth.html`、`assets/landing/` |
| 大厅、小游戏及好友匹配 | `app.js`、`core.js`、`pk.js`、`match.js`，配套 CSS 与脚本 |
| 飞船单机、双人 PK、客户端同步与图形素材 | [`ring-transit/`](ring-transit/README.md) |
| 首页和小游戏素材、八大行星原始素材 | `assets/`、[`planet-gallery/`](planet-gallery/README.md) |
| 星图、观星和每日挑战 | `star-map*.js`、`night-sky*.js`、`daily-challenge*.js` |
| 本机后端、Pages API 与飞船房间 Worker | `server/`、`functions/`、`cloudflare/` |
| 构建与测试 | `scripts/`、`tests/` |
| 独立项目展示网页与 Marp 演示源文件（不属于正式站构建） | [showcase/](showcase/README.md) |
| 作业材料和不参与构建的参考原型 | `docs/`、[`docs/references/`](docs/references/README.md) |

## 架构与数据边界

- 前端使用 HTML、CSS、JavaScript；3D 场景由 Three.js 渲染。浏览器处理操作和画面，服务端维护账号、成绩及联机对局结果。
- 本机使用 Node.js 与 SQLite；正式版使用 Cloudflare Pages、Functions、D1 和独立飞船联机 Worker。二者的运行数据相互隔离。
- `assets/` 和 `planet-gallery/models/` 已纳入构建，外部早期预览文件夹不需要下载。保留 Blender 工程便于后续修改行星素材。
- `showcase/` 是独立展示资料，并不是 20×20 PechaKucha 最终提交视频，也不会自动部署到主站。

## 验证与协作

完整测试包含 Wrangler 本机用例；按 `package.json` 指定的 pnpm 版本安装锁定依赖。仅运行 Node 本机网站不需要配置 Cloudflare 账号。

```powershell
pnpm install --frozen-lockfile
node --test tests/*.test.*
node scripts/build-pages.mjs
```

- Cloudflare 本地预览还需要 `pnpm install --frozen-lockfile`，具体见 [Cloudflare 本地验证](cloudflare/LOCAL-VERIFICATION.md)。请用相应适配器和临时库，不要把本机占位配置部署到正式站。
- 已经克隆仓库的组员，确认工作区没有未提交改动后，先 `git switch main`、`git pull --ff-only`，再开自己的功能分支。提交前用 `git status` 核对，只提交源码、素材、测试和文档。通过 Pull Request 讨论和合并。
- **推送 GitHub 不会自动更新正式站。** 正式 Pages 和飞船联机 Worker 由维护者单独部署，详见 [部署说明](cloudflare/DEPLOY.md)。不要提交 `node_modules`、`dist`、本机数据库、个人密钥或令牌。
