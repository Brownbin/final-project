# NASA 顶栏 + 二级目录栏复刻

这个目录是从你截图里的 NASA DevTools DOM 中整理出的**精简可复用版本**，只复刻两部分：

1. 黑色主导航题头：`Explore`、搜索框、居中 NASA Logo、`News & Events`、`Multimedia`、`NASA+ LIVE`
2. 下方深灰色多媒体目录栏：`Images`、`NASA+`、`Podcasts`、`e-Books`、`Games and Interactives`、`Mobile & Desktop Apps`、`More`

## 文件

| 文件 | 用途 |
| --- | --- |
| `index.html` | 完整组件结构 + 空内容占位，可直接打开预览 |
| `styles.css` | 全部布局、配色、响应式和下拉菜单样式 |
| `script.js` | Explore 大菜单、右侧下拉菜单、More、移动端搜索与目录展开 |
| `assets/nasa-logo.svg` | 本地 NASA Logo（下载自 NASA 官网公开资源） |
| `assets/PublicSans-*.woff2` | 页面使用的 Public Sans 字体 |

本地预览：<http://127.0.0.1:4190/nasa-header-replica/index.html>

## 截图里哪些代码真正有用

| NASA 原 DOM 片段 | 是否保留 | 在这里的对应实现 |
| --- | --- | --- |
| `.usa-nav-container.grid-container.grid-container-extrawide.grid-row` | **保留思路** | `.nasa-header__inner`：三列网格，左侧 5、Logo 中列 2、右侧导航 5 |
| `.hds-explore-nav-trigger` + `#global-navigation-trigger` | **保留** | `.nasa-explore-trigger`，`aria-controls="global-navigation"` |
| `form.hds-search` + `.hds-search-input` | **保留** | `.nasa-search` + `.nasa-search__input` |
| `a#header-logo.usa-logo > img` | **保留** | `.nasa-logo` |
| `nav.usa-nav[aria-label="Primary navigation"]` | **保留** | `.nasa-primary-nav` |
| `#global-navigation.usa-nav__submenu.usa-megamenu` | **保留交互，简化内容** | `.nasa-mega-menu` |
| `.wp-block-nasa-blocks-secondary-navigation` | **保留组件含义** | `.nasa-directory` |
| `.hds-secondary-navigation-wrapper` / `.hds-secondary-nav-track` | **保留** | `.nasa-directory__track` + `#hds-secondary-nav-track` |
| `.hds-secondary-navigation-menu-items` | **合并简化** | 直接由 `.nasa-directory__track > nav > ul` 承担 |
| `.hds-secondary-nav-mobile-button` | **保留** | `.nasa-directory__mobile-toggle` |
| `ul.usa-nav__primary.usa-accordion.flex-justify-center` | **保留语义** | `.nasa-directory__list` |
| `.wp-block-*`、`.hds-module*`、`.alignfull` | **删除** | WordPress/Gutenberg 外层噪声，与视觉复刻无关 |
| `grid-col-*`、`padding-*`、`desktop:*` 等工具类 | **删除** | 改用组件自己的 CSS Grid / 媒体查询，避免依赖整套 NASA CSS |
| 内联 `style="float:none!important"`、`style="width:60px"` | **删除** | 改写到 `styles.css` |
| `.hds-search-panel-mobile` 的整段原结构 | **简化** | 改成一个轻量移动端搜索抽屉，保留搜索按钮和输入框 |
| 空 `id=""`、重复的 WordPress 包装层 | **删除** | 无功能作用 |

## 关键复刻参数

- 主导航高度：`88px`，纯黑背景
- 搜索框：宽度 `200px`、高度 `44px`、深色底、灰边框
- 顶部三栏：左 `5fr` / Logo `2fr` / 右导航 `5fr`
- Logo：居中放置，视觉尺寸约 `44 × 44px`
- 二级目录栏：总高度约 `54px`（含上下边框），背景 `#17171b`
- 二级目录文字：`14px / 600`，每个链接左右内边距 `12px`，因此相邻文字间距约 `24px`
- 右侧 `NASA+` 后面的 `LIVE`：红色细边框 + 红色文字，不使用实心红底
- 下拉菜单统一为黑底、细灰边框，并通过 `aria-expanded` / `hidden` 控制显隐

## 已实现交互

- 点击 `Explore` 展开全宽大菜单；再次点击或按 `Esc` 关闭
- 点击 `News & Events`、`Multimedia`、目录里的 `More` 展开下拉菜单
- 同一时间只打开一个菜单；点击外部自动关闭
- 搜索框保留 `<form role="search">` 语义，提交行为在 `script.js` 中留了替换位置
- 小于 `920px` 时：
  - 主导航切换为搜索按钮 + 居中的 Logo + 汉堡菜单
  - 目录栏切换为 `Multimedia` 折叠按钮
- 支持键盘焦点样式、`aria-expanded`、`aria-controls`、`hidden`

## 如何搬进现有页面

1. 复制 `index.html` 中两条注释之间的：
   - `NASA HEADER`：`<header class="nasa-site-header">...</header>`
   - `NASA SECONDARY`：`<section class="nasa-directory">...</section>`
2. 复制 `styles.css` 中同名分区。
3. 复制 `script.js`。
4. 把 `href="#"` 替换成你的真实链接；搜索表单改成你的搜索地址。
5. 如果不使用 NASA 品牌，请替换 `assets/nasa-logo.svg` 和文字品牌。

> 说明：NASA Logo 下载自 NASA 官网公开资源，仅用于界面学习与复刻；NASA 标识的使用受 NASA 官方品牌规范约束，正式上线到其他品牌时请替换为自己的 Logo。
