# Stellafolk 题头与页面映射

题头已应用到大厅 `index.html`，视觉格式沿用 NASA 风格复刻：纯黑主导航、居中品牌、右侧工具区、深灰二级目录栏。

## 主导航与二级目录

| 主导航 | 目标路由 | 对应界面 | 二级目录 |
| --- | --- | --- | --- |
| Lobby | `#games` | 现有游戏大厅 | `Level Directory → #games`；`Daily Challenge → #daily-challenge`（未制作，空页）；`Events → #events`（未制作，空页） |
| Star Map | `#star-map` | 未制作，空页 | `Solar System Overview`、`Celestial Profiles`、`Modeling Center` 均预留空页 |
| News | `#news` | 现有 Daily Briefing（NASA Recently Published 排版，自动抓取最新 5 条） | `Daily Briefing → #news`；`Sky Calendar → #sky-calendar`（天象日历 + 观测指南） |
| Community | `#discussion` | Community 四项页面已完成 | `Q&A → #community/q-a`；`Discussions → #discussion`；`Site Feedback → #suggestions`；`Rules & Safety → #community/rules` |
| Compete | `#leaderboard` | 四项已完成并统一为白色悬浮面板风格 | `Leaderboard → #leaderboard`；`Quick Match → #match`；`Friend PK → #pk`；`Online Players → #online` |

## 右侧工具区

| 工具 | 目标路由 | 状态 |
| --- | --- | --- |
| Search | `#search` | 搜索界面未制作，提交搜索后进入空页占位 |
| 全局声音开关 | `#sound-toggle` | 保留原有全局音效开关 |
| Notifications | `#notifications` | 对应现有消息通知页，并显示未读角标 |
| Messages | `#friends` | 对应现有好友与私信页，并显示待处理角标 |
| 头像菜单 | 点击头像展开 | 登录后显示 |

## 头像菜单

| 菜单项 | 目标 | 状态 |
| --- | --- | --- |
| My Journey | `#journey` | 独立页面未制作，空页占位 |
| Profile | `#profile` | 对应现有个人信息管理页 |
| Settings | `#settings` | 独立设置页未制作，空页占位 |
| Admin | `./admin.html` | 仅管理员显示，对应现有后台 |
| Log Out | 现有退出逻辑 | 调用 `sweetfrog:logout` 完成退出 |

## 空页占位规则

当前未制作的路由统一显示 `#route-placeholder`：保留星空背景和完整题头/目录栏，正文区域为空。对应实现位于 `navigation.js` 的 `resolveRoute()` 和 `syncPlaceholder()`。

## Daily Briefing 数据

- 页面位于 `#news`，采用 NASA Recently Published 列表排版，放在星空背景上的白色悬浮面板中。
- `daily-briefing.js` 每次打开页面都会请求 NASA 公开 RSS：`https://www.nasa.gov/feed/`，取最新 5 条。
- 结果缓存到浏览器 `localStorage`，网络不可用时使用内置的 5 条安全快照，不会出现空白页。

## Sky Calendar 数据

- 页面位于 `#sky-calendar`，包含月历、选中日期事件、Next 7 Days 时间线和站内事件详情弹窗。
- 月相、超级月亮、分至点与行星冲日/大距由 `Astronomy Engine` 本地计算。
- 流星雨与日月食日期采用 NASA Science、NASA/GSFC 公布的数据。
- 详情提供观测方式、可见地区、器材建议、安全提醒、云量替代方案，并支持下载 `.ics` 日历文件。
- 时间自动换算为访问者本地时区；全部详情在站内展示，不依赖跳转 NASA 外链。

## Community 页面

- `Q&A`：快捷回答 + 社区提问列表 + 登录后提问与回复，问题通过现有 `/api/topics` 存储并用 `[[QA]]` 标记与普通讨论区分。
- `Discussions`：通用讨论列表、发帖、详情和回复。
- `Site Feedback`：建议列表、点赞、发布建议和详情。
- `Rules & Safety`：社区规则、隐私与未成年人保护、举报/申诉及内容来源说明。

## Compete 页面

- `Leaderboard`、`Quick Match`、`Friend PK`、`Online Players` 均使用与 Daily Briefing、Sky Calendar、Community 一致的 87% 白色悬浮面板、NASA 风格黑蓝排版与星空背景。
- 已移除 Compete 页面上方多余的“返回游戏大厅”面包屑。
