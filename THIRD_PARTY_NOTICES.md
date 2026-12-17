# 第三方素材与依赖

本项目的 MIT 许可不取代下列上游许可。生产脚本保留依赖自身的版权注释。

## 手势识别

- MediaPipe Tasks Vision `0.10.0`：Apache-2.0。
- 源码与许可：https://github.com/google-ai-edge/mediapipe
- 许可原文：`assets/LICENSE-mediapipe.txt`。
- 模型来源：https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- JavaScript / WASM 从固定版本的 `@mediapipe/tasks-vision` npm 包取得，不在运行时访问 Google。

## 环境光贴图

- `potsdamer_platz_1k.hdr`：Potsdamer Platz，作者 Greg Zaal，Poly Haven / 原 HDRI Haven，CC0。
- 素材页面：https://polyhaven.com/a/potsdamer_platz
- 许可说明：https://polyhaven.com/license
- 本项目文件取自 drei-assets 提交 `456060a26bbeb8fdf79326f224b6d99b8bcce736`，没有将 Poly Haven 网站界面、缩略图或标志作为本项目素材。

## JavaScript 依赖

- React、React DOM、Three.js、React Three Fiber、drei、postprocessing、react-three-postprocessing、fflate 等保留各自上游许可。
- 精确版本与依赖链记录在 `package-lock.json`。
- esbuild、Playwright 为构建和测试工具，不是服务端照片存储服务。

## 项目图片与字体

- `assets/previews/tree.png` 是本项目无照片状态的真实场景截图，不含用户上传图片。
- 不包含访问者私人照片、聊天文件或私有原始备份。署名库按用户要求恢复原模板预置署名，均可编辑或删除；祝福文案中的个人昵称统一替换为收件人占位符。
- 首页及制作器使用设备本地字体，不加载 Google Fonts；Host Grotesk / JetBrains Mono 仅为 CSS 首选字体名，不分发这两个字体。新接入的原版模板自带字体保留为本地模板素材，详见下节。

## Awesome-Love-Code 原版模板

- 上游：[sun0225SUN/Awesome-Love-Code](https://github.com/sun0225SUN/Awesome-Love-Code)，固定提交 `1de3abc7aac35bcfaceadc0ee8cac3d194846be0`。
- 原项目总许可：MIT，Copyright (c) 2022 小孙同学。许可原文、上游 README、34 套 Web 页面、上游预览图及逐文件 SHA-256 清单保留在 `vendor/awesome-love-code/`。构建会校验原始文件，兼容修复不回写这些文件。
- 这里只把 **Web/001–034** 集成为可运行网页；Python、MatLab、C/C++、Vbs、C# 程序没有伪装成浏览器页面。
- 模板中的示例姓名、文案、相册和音乐属于上游示例，不是访问者数据，也不是本项目用户的私人照片。模板标题和可见文字可在本地替换。上游 README 中的 032 / 034 等单项作者说明继续保留。
- 模板自带 jQuery、Three.js、GSAP、Swiper、TypeIt、字体及其他脚本，各自原始版权注释保留；其各自许可，以及图片、音乐和模型的权利说明，不被本项目 MIT 取代。
- 补取资源的 URL、成功 / 失败记录和 SHA-256 在 `assets/love-deps/SOURCES.json`。补取包括固定版本 jQuery、Vue、Zepto、WOW、jquery.countdown、原版鼠标特效脚本和原版 3D 心形 OBJ 模型。模型来源 `https://assets.codepen.io/127738/heart_2.obj`，只做本地内嵌，不重绘模型。
- 旧统计 / 推广脚本在运行入口停用，旧 Google Fonts 请求移除；失效外链音乐不替换成另一首歌。上游缺失的装饰字体 / 背景使用原有底色和系统字体回退。015 的 404 火花贴图改为本地光点，017 失效封面采用该模板已有风景图，025 的原版头像已重试补取并迁到本地；这些兼容变更在下载包的 `INTEGRATION.txt` 中注明。
- 新增模板库界面使用上游真实预览图，不把这些预览图称为本项目制作或新的原创作品。

## 拾光圣诞 · 手势粒子树（027）

原作：[Iris-change/shiguang-christmas-tree](https://github.com/Iris-change/shiguang-christmas-tree/tree/971f7b0112e8d4a0bf1e6cf2d9a35cb3014bbf72)。经原作者同意接入，保留原版网页及交互，适配站内编辑、触控、同源资源与单文件导出。原作及所含依赖的权利归各自作者所有，不适用本站自有代码的许可。
