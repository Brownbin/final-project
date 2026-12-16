# Stellafolk 题头与页面映射

题头已应用到大厅 `index.html`，视觉格式沿用 NASA 风格复刻：纯黑主导航、居中品牌、右侧工具区、深灰二级目录栏。

## 主导航与二级目录

| 主导航 | 目标路由 | 对应界面 | 二级目录 |
| --- | --- | --- | --- |
| Lobby | `#games` | 现有游戏大厅 | `Level Directory → #games`；`Daily Challenge → #daily-challenge`（未制作，空页）；`Events → #events`（未制作，空页） |
| Star Map | `#star-map` | 未制作，空页 | `Solar System Overview`、`Celestial Profiles`、`Modeling Center` 均预留空页 |
| News | `#news` | 未制作，空页 | `Daily Briefing → #news`、`Sky Calendar → #sky-calendar` 均预留空页 |
| Community | `#discussion` | 现有玩家社区 | `Q&A → #community/q-a`（空页）；`Discussions → #discussion`；`Site Feedback → #suggestions`；`Rules & Safety → #community/rules`（空页） |
| Compete | `#leaderboard` | 现有排行榜 | `Leaderboard → #leaderboard`；`Quick Match → #match`；`Friend PK → #pk`；`Online Players → #online` |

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
