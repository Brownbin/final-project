# 穿越土星环

从 Stellafolk 大厅进入，或直接打开 [正式入口](https://stellafolk.pages.dev/ring-transit/)。

- **单机**：闯过陨石带、敌机和主舰。登录后通关可上用时榜；只展示前十，同一玩家保留最快成绩。服务端记录活动用时，但客户端关卡不等于完整防作弊。
- **PK**：直径 2.8 公里的球形战场，708 个物体，包括 K–C17 废弃矿站。建房分享六位码，两人点准备。本机飞船先响应输入，服务端确认碰撞、扣血和胜负。默认电影画质；链接加 `quality=balanced` 可用均衡档，加 `stats=1` 显示帧率、往返延迟与连接方式。
- **控制**：W/S 抬头和低头，A/D 左右转向，空格推进，J 开火。

## 开发入口

运行根目录的 `node server/server.mjs`，打开 `http://127.0.0.1:4175/ring-transit/`。本地 Node 房间只用 HTTP 回退，不会与正式站混用。要测正式站使用的 WebSocket，参见 [Cloudflare 本地验证](../cloudflare/LOCAL-VERIFICATION.md)。

- `duel-core.mjs`：地图、碰撞、命中和输入确认规则，客户端、Node 和 Worker 共用。
- `duel-client.mjs`、`duel-net.mjs`、`duel-reconcile.mjs`：对战画面、网络状态、输入重放。
- `duel-server.mjs`：本机 HTTP 房间；生产联机由 [Cloudflare Worker](../cloudflare/flight-duel.mjs) 提供。
- `flight-scene.mjs`、`flight-core.mjs`、`flight-visual.mjs`：单机飞行及共享矿站美术。
- `vendor/`：项目使用的 Three.js 和 MIT 许可文本。

`scripts/stage-flight-assets.mjs` 控制哪些前端资源进入公网构建，不会打包本机服务器或数据库。
