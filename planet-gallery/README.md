# 八大行星 · 3D 互动预览

八颗行星两行四列同屏。拖动任一角色可旋转，轻点角色可播放专属动作，点放大按钮可查看细节。

## 试玩

1. 在仓库目录切到 `main`，执行 `git pull --ff-only`。
2. 用 Chrome 或 Edge 双击打开 `planet-gallery/Planet-Gallery.html`。这个文件自带模型，不用联网或登录。
3. 如果想用本机地址，Windows 可双击同目录的 `Start.cmd`。有 Python 3.8 或更新版本时，它会启动只监听本机的服务，优先使用 `http://127.0.0.1:8737/`；端口被占用时按窗口里的实际地址打开。没有 Python 时直接打开离线网页。关闭启动窗口就会停止服务。

这是独立模型预览入口；其中八颗行星的 GLB 模型及头像同时用于 Stellafolk 正式网站。独立预览不依赖账号系统。浏览器需要支持 WebGL。

## 在 Blender 里复用模型

`models/` 里的 8 个 GLB 与同屏网页使用的模型一致，每个都有待机动作和一个专属动作。Blender 中用「文件 → 导入 → glTF 2.0」选对应的文件。

| 行星 | 文件 | 专属动画 |
| --- | --- | --- |
| 水星 | `mercury.glb` | `Rush` |
| 金星 | `venus.glb` | `Wink` |
| 地球 | `earth.glb` | `Feast` |
| 火星 | `mars.glb` | `Repair` |
| 木星 | `jupiter.glb` | `Pop` |
| 土星 | `saturn.glb` | `Strum` |
| 天王星 | `uranus.glb` | `Magic` |
| 海王星 | `neptune.glb` | `Discover` |

网页自带这些模型的副本，因此单独修改 `models/` 不会自动修改离线预览。

## 编辑原始工程

- `blender/` 有八份 Blender 工程，可直接打开并编辑模型和动作。生成时使用 Blender 4.3.2。
- `source/model.mjs` 是程序化建模源码；在此目录运行 `node source/model.mjs` 会重新生成并覆盖 `models/*.glb`。用 `blender -b -P source/blend.py` 会从 GLB 重建并覆盖 Blender 工程。手工改过的文件先另存。
- 改模型后可在此目录运行 `python -m http.server 8740 --bind 127.0.0.1`，打开 [开发预览](http://127.0.0.1:8740/dev-preview.html) 逐个看最新模型。它与上面的八星同屏离线版是两个入口；后者是发布时的快照。
- 网页预览依赖的 Three.js 本地模块及其 MIT 许可见 `vendor/`。
