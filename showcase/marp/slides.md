---
marp: true
theme: mission
size: 16:9
paginate: true
footer: 'STELLAFOLK / MISSION FILE / 2026'
---

<!-- _class: cover -->
<!-- _paginate: false -->
<!-- _footer: '' -->

<div class="cover-copy">
<p class="kicker">厦门大学 · 计算思维导论 · 双人期末项目</p>
<h1>STELLAFOLK</h1>
<p class="cover-subtitle">INTERSTELLAR ARCADE / MISSION FILE 2026</p>
<p class="cover-lead">Stellafolk 是一个运行在浏览器中的星际游戏社区。项目从欢迎页开始，依次连接账号注册、星球伙伴抽取、游戏大厅、实时竞技、天文探索与社区交流，并通过本机与云端两套运行环境支持课程演示和公网访问。</p>
</div>
<div class="cover-orbit"><img src="../../assets/companion-avatars/saturn.png" alt=""></div>

---

<div class="kicker">ARCHIVE 01 / OVERVIEW</div>

# 一条连续的用户路径与可持续保存的身份

<div class="two-col overview-route">
<div>

网站围绕一个连续的用户身份组织内容：用户完成注册或登录后抽取并选定星球伙伴，所选角色会成为头像与大厅形象，随后进入五款小游戏、好友约战、随机匹配、星图与观星等模块。所有主要行为都会进入同一套数据体系，包括成绩、排行榜、好友、消息、通知、帖子与成就，使一次访问能够沉淀为长期档案。

</div>
<div class="route-list">
<div><span>ENTRY</span><p>欢迎页、账号系统与伙伴抽取流程</p></div>
<div><span>COMPANION</span><p>八大星球角色、语音与持续身份</p></div>
<div><span>LOBBY</span><p>个人大厅、五款小游戏与互动演示</p></div>
<div><span>THROUGH THE RINGS</span><p>三维单机任务与实时双人竞技</p></div>
<div><span>EXPLORATION</span><p>三维太阳系星图与实时观星</p></div>
<div><span>SYSTEMS</span><p>社区、竞技、个人档案与社交关系</p></div>
</div>
</div>

---

<div class="kicker">ARCHIVE 02 / ENTRY</div>

# 进入、身份与伙伴抽取

<div class="two-col entry-slide">
<div class="image-plate"><img src="../assets/screens/welcome.webp" alt="欢迎页"><p>FIG. 01 / WELCOME GATE</p></div>
<div>

<div class="text-block"><h3>欢迎页与音乐</h3><p>欢迎页采用深空背景、动态土星和爵士配乐建立第一印象，音乐在进入后自动尝试播放，圆环控制重播，右侧按钮控制暂停与继续；顶部英文快讯与简介在不同屏幕尺寸下保持统一排版。</p></div>

<div class="text-block"><h3>伙伴抽取流程</h3><p>注册完成后的抽取流程由音乐渐隐、黑色蒙版、逐字文字、光标闪烁和敲击音效构成，字符在关键语句处停顿并逐渐放慢，最终显示带有流动边缘光效的圆形按钮；点击后会随机获得一颗星球，再决定保留或切换。</p></div>

</div>
</div>

---

<div class="kicker">ARCHIVE 02 / IDENTITY</div>

# 账号系统与用户身份

<div class="two-col">

<div>

<h3>注册、登录与返回用户</h3>
<p>注册与登录页面使用真实后端校验，昵称在数据库中保持唯一，注册密码要求六至一百二十八位，登录失败会返回明确提示并引导新用户前往注册。老用户登录后会看到上次选择的伙伴，并可决定是否更换后进入大厅。</p>

</div>

<div class="rule-left">

<h3>密码与会话安全</h3>
<p>线上版本使用带随机盐的 PBKDF2-HMAC-SHA-256 迭代派生密码，本机版本使用 scrypt 和常量时间比较；浏览器只保存随机会话令牌，数据库中的会话记录同样只保存令牌哈希，修改密码后旧会话失效。</p>

<div class="plain-diagram">
<span>BROWSER</span><i></i><span>PAGES FUNCTIONS</span><i></i><span>D1 / SQLITE</span>
</div>

</div>
</div>

---

<div class="kicker">ARCHIVE 03 / COMPANIONS</div>

# 行星角色、语音与持续身份

<div class="companion-slide">
<div class="planet-stage"><span class="orbit orbit-a"></span><span class="orbit orbit-b"></span><span class="orbit orbit-c"></span><img src="../../assets/companion-avatars/mars.png" alt="Mars"></div>
<div>

<p class="role">THE LITTLE ENGINEER / MARS</p>
<h3 class="large-name">MARS</h3>
<p>系统为八颗行星分别建立角色身份、专属动作和三条英文问候语，总计二十四个语音文件可由用户逐条试听。交互支持点击反馈、横向拖拽、随机切换与查看进度，最终选择会写入账号并作为头像、大厅形象与社交身份持续出现。</p>
<blockquote>“All aboard! Let's build something awesome.”</blockquote>

</div>
</div>

---

<div class="kicker">ARCHIVE 03 / SEQUENCE</div>

# 伙伴抽取流程

<div class="draw-slide">
<p class="draw-copy">Click the button,<br>to randomly draw<br>your own planet<br>companion.</p>
<div class="draw-planet"><span class="orbit orbit-a"></span><span class="orbit orbit-b"></span><span class="orbit orbit-c"></span><img src="../../assets/companion-avatars/mars.png" alt=""></div>
</div>
<p class="draw-note">文字逐字出现并带有光标闪烁与键盘敲击音效，在关键语句处停顿并逐渐放慢；点击具有流动边缘光效的圆形按钮后，画面转入黑场并随机揭示一颗星球。</p>

---

<div class="kicker">ARCHIVE 04 / LOBBY</div>

# 游戏大厅与个人化入口

<img class="wide-shot" src="../assets/screens/lobby-hero.webp" alt="游戏大厅">
<p class="caption">FIG. 02 / LOBBY OVERVIEW</p>
<p class="wide-note">大厅集中展示当前伙伴、在线人数、五款小游戏、好友 PK、随机匹配以及主打游戏入口，并保留近期最佳成绩与统一导航。五款小游戏共享开始、暂停、重开、结算和成绩提交流程，同时支持键盘、鼠标与触屏操作。</p>

---

<div class="kicker">ARCHIVE 04 / FIVE GAMES</div>

# 五款小游戏

<div class="game-rows">
<div><strong>STARPORT TAP</strong><p>限时三十秒，从最底下一排开始依次点击星友头像，命中得分，误触扣除时间，并支持 D、F、J、K 四个键位。</p><span>D / F / J / K</span></div>
<div><strong>NEBULA MERGE</strong><p>相同等级的星球头像碰撞后合成更高等级，玩家选择落点投放并控制堆叠高度，超过警戒线后结束本局。</p><span>← → / SPACE</span></div>
<div><strong>STARWING FLIGHT</strong><p>通过点击或空格控制星翼上升，在连续出现的星环之间保持节奏，碰撞障碍或边界后结束。</p><span>CLICK / SPACE</span></div>
<div><strong>STELLAR 2048</strong><p>使用方向键或滑动手势移动数字方块，相同数字合并生成新方块，并记录本局得分和最高方块。</p><span>ARROWS / SWIPE</span></div>
<div><strong>ORBIT AIM</strong><p>支持静态定位与移动追点、四档靶子大小以及三十秒或六十秒训练，并统计命中率、平均用时、连击与误击。</p><span>MOUSE / TOUCH</span></div>
</div>

---

<div class="kicker">ARCHIVE 05 / THROUGH THE RINGS</div>

# 三维单机任务

<img class="cinema-shot" src="../assets/screens/rings-banner.webp" alt="Through the Rings">
<div class="two-col bottom-copy">
<div><p>单机任务使用 Three.js 构建三维驾驶舱，玩家通过 W、S、A、D、空格和 J 控制俯仰、转向、推进与开火，穿越陨石带、敌机和主舰后提交完成用时。</p></div>
<div class="rule-left"><p>排行榜只保留同一玩家的最快成绩，并提供电影画质与均衡画质两档，以适配不同设备性能。</p><p class="keys">W / S · A / D · SPACE · J</p></div>
</div>

---

<div class="kicker">ARCHIVE 05 / REAL-TIME DUEL</div>

# 双人实时竞技

<div class="duel-copy">

双人模式通过六位房间码建立独立对局，双方完成准备后进入直径二点八公里、包含七百零八个物体的球形战场。客户端负责即时输入与本地预测，Cloudflare Worker 与 Durable Objects 维护房间状态并确认碰撞、扣血和胜负，浏览器、本机 Node 服务与 Worker 共用同一套规则模块以保持行为一致。

</div>

<div class="network-line">
<div><span>CLIENT INPUT</span><p>操作采样</p></div>
<div><span>LOCAL PREDICTION</span><p>即时反馈</p></div>
<div><span>WEBSOCKET</span><p>实时同步</p></div>
<div><span>DURABLE OBJECT</span><p>房间权威</p></div>
<div><span>STATE RECONCILE</span><p>状态校正</p></div>
</div>

---

<div class="kicker">ARCHIVE 06 / STAR MAP</div>

# 三维太阳系星图

<div class="media-split">
<div class="image-plate"><img src="../assets/screens/starmap.webp" alt="三维太阳系星图"><p>FIG. 03 / SOLAR SYSTEM VIEW</p></div>
<div>

<p>星图以全屏三维场景呈现太阳、八大行星、轨道线和小行星带，支持旋转、缩放、触屏手势以及点击行星后自动飞行到目标。右侧资料区展示天体类型、直径、公转周期、距离与轴倾角等数据，底部保留全部星体索引，并在 WebGL 无法启用时提供完整的文本降级页面。</p>

</div>
</div>

---

<div class="kicker">ARCHIVE 07 / NIGHT SKY</div>

# 实时观星与可见夜空

<img class="wide-shot sky-shot" src="../assets/screens/nightsky.webp" alt="实时观星">
<p class="caption">FIG. 04 / LIVE SKY OBSERVATORY</p>
<p class="wide-note">实时观星根据所选城市与当前时间计算太阳、月球、行星和亮星的地平方位及高度，使用 Astronomy Engine 与 HYG 亮星子集绘制可交互夜空。界面会区分地平线以上和以下天体，展示方位高度、月相、昼夜色彩和当前可见对象，并提供时间模拟、城市切换、拖拽、方向键与缩放控制。</p>

---

<div class="kicker">ARCHIVE 08 / SIGNAL</div>

# NASA 资讯与天文日历

<div class="two-col news-slide">
<div class="image-plate"><img src="../assets/screens/nasa-nebula.jpg" alt="NASA 星云"><p>NASA SOURCE / IMAGE ARTICLE</p></div>
<div>

<p>Daily Briefing 自动请求 NASA 最新五条内容，以标题、图片、摘要、日期、阅读时间和原文链接组成列表，并通过本地缓存与离线快照应对网络异常。</p>

<div class="news-lines">
<div><span>NASA’S HUBBLE CATCHES AN EXPLODING STAR</span><small>Article · 2 min read</small></div>
<div><span>AQUA SATELLITE EYES PUNJAB FIRES</span><small>Article · 6 min read</small></div>
<div><span>CONTRACTOR TO CIVIL SERVANT</span><small>Article · 3 min read</small></div>
</div>

<p class="small">Sky Calendar 按月展示天文事件，提供日期详情、未来七天列表、本地时区信息和 `.ics` 文件导出，所有 NASA 内容均保留来源链接。</p>

</div>
</div>

---

<div class="kicker">ARCHIVE 09 / SYSTEMS</div>

# 社区、竞技与个人档案

<div class="systems-list">
<div><strong>COMMUNITY</strong><p>Community 包含 Q&A、Discussions、Site Feedback 与 Rules &amp; Safety 四个板块，支持发帖、回复、点赞、登录校验和后台管理，并将首次发帖与建议获赞纳入成就体系。</p></div>
<div><strong>COMPETE</strong><p>Compete 提供五款小游戏的独立排行榜、好友 PK、Quick Match 公共队列、在线人数和比赛历史，不同竞技模式使用独立房间体系，使配对码、队列和结果互不干扰。</p></div>
<div><strong>PROFILE &amp; SOCIAL</strong><p>个人中心整合头像、昵称、密码、称号、成就、比赛历史、好友申请、备注、私信与通知，所选星球会同步出现在导航头像、好友列表、排行榜和大厅中，消息与通知图标实时显示未读数量。</p></div>
</div>

---

<div class="kicker">ARCHIVE 10 / ARCHITECTURE</div>

# 系统架构与数据安全

<div class="architecture">
<div><span>CLIENT</span><p>HTML / CSS / ES Modules</p><p>Canvas / WebGL / Three.js</p><p>Keyboard / Touch / Audio</p></div>
<div class="connector"><i></i></div>
<div><span>EDGE / SERVER</span><p>Cloudflare Pages Functions</p><p>Flight Worker / Durable Objects</p><p>Node.js Local Server</p></div>
<div class="connector"><i></i></div>
<div><span>DATA / EXTERNAL</span><p>Cloudflare D1 / SQLite</p><p>NASA RSS / Offline Snapshot</p><p>Astronomy Engine / HYG</p></div>
</div>

<div class="two-col arch-notes">
<div><h3>双运行环境</h3><p>项目采用原生 HTML、CSS 与 JavaScript ES Modules 组织前端，并按功能拆分模块。本机环境使用 Node.js 与 SQLite 提供完整演示，线上环境使用 Cloudflare Pages、Functions、D1、Worker 与 Durable Objects 支持公网访问和实时对战。</p></div>
<div><h3>数据安全与可用性</h3><p>账号系统在后端完成输入校验、密码慢哈希、令牌哈希存储和会话过期管理。访客会话、登录拦截、后台权限和外部数据降级机制共同保证公开环境下核心流程的可用性。</p></div>
</div>

---

<div class="kicker">ARCHIVE 11 / EVIDENCE</div>

# 工程验证与项目文档

<div class="two-col evidence-slide">
<div>

<p class="lead-p">项目建立了覆盖游戏逻辑、社区接口、好友匹配、实时对战、排行榜、观星计算与数据库迁移的自动化测试，共包含四十三项用例，并完成 Cloudflare 本地集成、浏览器交互与移动端布局检查。</p>

</div>
<div class="rule-left">

<div class="evidence-line"><span>VERIFICATION</span><p>自动化测试、Cloudflare 本地集成、实时对战流程与移动端检查。</p></div>
<div class="evidence-line"><span>ACCESSIBILITY</span><p>语义化结构、ARIA 标签、键盘操作、触屏适配与减少动态效果支持。</p></div>
<div class="evidence-line"><span>DOCUMENTATION</span><p>README、部署说明、本地验证指引、测试脚本与团队协作文档。</p></div>

</div>
</div>

---

<!-- _class: closing -->
<!-- _paginate: false -->
<!-- _footer: '' -->

<div class="kicker">MISSION FILE / COMPLETE</div>

# STELLAFOLK

Stellafolk 通过统一的视觉系统、完整的账号与社交数据、可交互的星球伙伴、三维飞行对战、实时天文计算和稳定的工程验证，形成了一个可以在浏览器中持续访问的星际游戏社区。

<div class="closing-links"><span>stellafolk.pages.dev</span><span>github.com/Brownbin/final-project</span><span>厦门大学 · 计算思维导论 · 2026</span></div>


