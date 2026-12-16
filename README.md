# Stellafolk 星际游戏厅

计算思维导论期末项目。当前仓库用于组内开发。共有五款小游戏：星港速点、星云合成、星翼穿梭、星海 2048 和星际定位练习；站点还包含账号、榜单、好友房间和快速匹配。

项目基于 [AuR3L1US07/sweetfrog](https://github.com/AuR3L1US07/sweetfrog) 改编，已向原作者确认本项目可以使用其代码。上游署名和字体许可保留；素材见 [ASSETS.md](ASSETS.md)。

## Stellafolk 入场与账号入口

启动本地服务后，从首页点击开启音乐，再点 **Find your place in the sky!**。
土星镜头停稳后，会在同一画面上显示 **Sign up / Log in**。选中后进入原有注册或登录表单；
注册成功进入行星伙伴引导，登录成功进入游戏大厅。本地测试请使用临时账号。

入口图层在 index.html、welcome.html，土星场景在 assets/landing/saturn-cinematic.js；
原有账号菜单、表单和行星伙伴引导在 auth.html。独立实验原型只保留在本地，不参与构建。

## 八大行星 3D 预览

八颗同屏，可独立旋转和触发专属动作。请看[本地试玩说明](planet-gallery/README.md)，也可双击仓库里的 `planet-gallery/Planet-Gallery.html`。

## 在自己的电脑上修改、预览

先安装 **Git 和 Node.js 24 或更新版本**。在 VS Code 的终端运行：

```powershell
git clone https://github.com/Brownbin/final-project.git
cd final-project
git switch -c feat/my-change
node server/server.mjs
```

打开 [http://127.0.0.1:4175/](http://127.0.0.1:4175/)。这一步不需要 pnpm、Cloudflare 账号或队友的数据库。改 HTML、CSS 或前端 JS 后刷新网页；改 `server/server.mjs` 后按 `Ctrl+C` 停止服务，再重新运行。这个模式能试玩游戏和验证本地账号、榜单，不支持 Cloudflare 版的好友 PK 或快速匹配。

如果已经克隆这个仓库，先在没有未提交改动时执行 `git switch main` 和 `git pull --ff-only`，再新建自己的分支。

## 在本地测试完整功能

要测试好友 PK、快速匹配或 Cloudflare 后端，使用本地 Pages/D1。先安装 `package.json` 指定的 pnpm（11.19.0），然后运行：

```powershell
pnpm install --frozen-lockfile
pnpm run build:pages
pnpm exec wrangler d1 execute afterclass-arcade-local --local --persist-to .wrangler/z --file cloudflare/schema.sql
pnpm exec wrangler pages dev dist --persist-to .wrangler/z --port 8788
```

打开 [http://127.0.0.1:8788/](http://127.0.0.1:8788/)。首次运行需要初始化本地数据库，后续只需启动预览。页面修改后重新构建 `dist/`，不要直接改 `dist/`。在 Windows 若本地 D1 因路径过长启动失败，可以把仓库克隆到一个短路径，例如 `E:\arcade`。

## 改哪里

| 想改什么 | 文件 |
| --- | --- |
| 首页封面 | `welcome.html`、`assets/landing/` |
| 大厅布局、颜色、素材 | `index.html`、`styles.css`、`theme.css`、`assets/` |
| 单人玩法、计分 | `app.js`、`core.js`；定位练习在 `aim.js`、`aim-core.js` |
| 好友房间和匹配 | `pk.js`、`pk-core.js`、`match.js` |
| 账号、榜单和社区 | `community.js`、`cloudflare/api.js`；本地简版在 `server/server.mjs` |

## 提交改动

改完先运行 `node --test tests/*.test.*`。涉及 Cloudflare 后端时再跑 `pnpm run test:cloudflare`。用 `git status` 检查，只暂存你改过的源码和素材，再提交并推送分支：

```powershell
git add -- styles.css  # 示例：替换成你改过的文件
git commit -m "描述这次改动"
git push -u origin feat/my-change
```

在 GitHub 开 Pull Request，另一位组员确认后合入 `main`。目前 [正式站](https://afterclass-arcade.pages.dev/) 由 Wrangler 直接上传，**推送 GitHub 不会自动上线**。部署注意事项见 [Cloudflare 部署说明](cloudflare/DEPLOY.md)。不要提交本地数据库、构建产物、账号密码或 API Token。
