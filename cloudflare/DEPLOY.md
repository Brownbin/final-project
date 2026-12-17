# 本地预览、测试站和正式站

- **正式站**：[Stellafolk](https://stellafolk.pages.dev/)，Pages 项目为 `stellafolk`。它通过 `FLIGHT_PK` 服务绑定连接现有的 PK Worker。网站的账号、榜单与每日挑战用现有 `DB` 绑定。旧 `afterclass-arcade` 是另一个项目，不是本项目的发布目标。
- **日常开发**：用 [仓库 README](../README.md) 里的 Node 命令。需验证 Pages、D1、正式版 WebSocket 或联机 Worker 时，按 [本地验证指引](LOCAL-VERIFICATION.md) 使用独立测试数据。仓库里四份 Wrangler 配置都属于本机预览用的占位配置，不直接发布。
- **公网测试**：要跨真实网络验收，使用独立 Pages 项目、独立 D1 与测试 Worker 的服务绑定。两台电脑可分别连 Wi-Fi 和手机热点，开临时房测完整对局。不要用正式账号或向正式榜单录入测试成绩。
- **正式发布**：由项目维护者从已测试源码构建，核对现有 Pages 项目、分支、`DB` 与 `FLIGHT_PK` 目标后上传。若改动飞船网络协议或地图，前端和联机 Worker 使用同一版本的 `duel-core.mjs`；客户端与 Worker 都要验证，不能只上传网页。只改页面或飞船联机时，不重置或重建数据库。
- **数据库**：全新测试库才运行 `schema.sql`，随后按需要执行每日挑战、飞船榜单迁移文件。已存在的正式库只执行明确需要并经过验证的增量迁移；不要重新初始化。
- **凭据**：生产配置保存在维护者本机，带真实资源 ID 的配置、密码、令牌、数据库与构建产物不进入 GitHub。推送 `main` 不会触发正式发布。

参考：[Cloudflare Pages 直接上传](https://developers.cloudflare.com/pages/get-started/direct-upload/)、[Pages Functions 配置](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)。
