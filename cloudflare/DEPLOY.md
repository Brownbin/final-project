# 本地预览、测试站和正式站

仓库里的 `wrangler.jsonc` 用于本地开发，仅带本地测试用的占位数据库 ID。请保留 `--local`，不要用它直接发布正式站。第一次预览时按仓库 README 初始化 SQLite 或本地 D1；每个人自己的账号、成绩和测试数据不会上传。

要部署自己的测试站，使用自己的 Cloudflare 账号、新 Pages 项目和新 D1 数据库。另建被 Git 忽略的 `wrangler.preview.local.jsonc`，在里面填该测试项目名、`DB` 绑定及你自己测试数据库的 ID。只对**新建的空测试库**初始化 `cloudflare/schema.sql`。不要复用正式站的数据库。

正式站由有权限的组员部署。合并 `main` 后，请先用本地预览验证改动并运行测试，再沿用原 Pages 项目的生产配置，保留正式 `DB` 绑定；仅改网页不需要重建或初始化数据库。在部署前核对目标项目、分支和数据库；部署后访问正式首页、用登录和榜单页面确认服务可用。生产配置保存在本机，不要提交 `wrangler.production.*`、令牌、密码或数据库文件。

- [Cloudflare Pages 直接上传](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Pages Functions 的 Wrangler 配置](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)
