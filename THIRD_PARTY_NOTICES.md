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
- 不包含私人照片、聊天文件或原始备份。署名库按用户要求恢复原模板预置署名，均可编辑或删除；祝福文案中的个人昵称统一替换为收件人占位符。
- 界面使用设备本地字体，不再加载 Google Fonts。Host Grotesk / JetBrains Mono 仅为 CSS 首选字体名；未安装时使用系统字体，本仓库不分发字体文件。
