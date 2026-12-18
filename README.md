# 一份心意

**把想说的话，做成一份礼物。**

给朋友的是回忆，给家人的是惦记，给恋人的是告白

这是一个可以扩展的祝福网页集合，不只用来表白。把合照挂上圣诞树、写一份跳出来的祝福，或者用表白模板说出喜欢。做好后，可以按模板下载为单文件 HTML 或 ZIP。

[打开网站](https://43.143.19.148/) · [圣诞祝福](https://43.143.19.148/xmas/) · [弹窗式祝福](https://43.143.19.148/popup/) · [表白模板](https://43.143.19.148/love/)

[模板来源与致谢](#模板来源与致谢) · [本地运行](#本地运行)

![一份心意主页：圣诞祝福、弹窗式祝福、表白模板](docs/home.png)

## 现在可以做什么

### 表白模板 / Awesome Love Code

「愿天下有情人终成眷属」是表白专区的寄语。

- “表白模板”收录上游 **34 套原版 Web 页面**，可以按名称、编号和风格筛选。
- 保留原版动画和布局；提供原版 / 我的版本切换、可交互的等比预览和展开预览。
- 修改浏览器标题，添加、删除、编辑文字替换规则，也可从原版页面选取一段文案。替换覆盖 DOM 和 Canvas 文字，不改图片里的字。
- 下载的是包含素材、子页面、定制配置、来源和许可的 **ZIP**，不是套着制作器的页面。解压打开 `index.html`，或将整个文件夹部署到静态服务器。
- 原版副本保存在 `vendor/awesome-love-code/`；本地兼容修复与定制层分开维护。上游缺失的在线音乐 / 装饰素材与具体兼容处理见 [模板集成说明](docs/love-templates.md)。

### 圣诞祝福

- 26 个模板，按上传照片、更换背景图、可用手势、可换配色、可切换形态筛选。同一模板只收录一次。
- **027 · 拾光圣诞**：从成品页进入“试用此模板”，添加最多 21 张照片，选择松绿暖金、冰雪星蓝、樱花粉金或鎏金星夜。可设置初始形态（圣诞树、星光云、圣诞花环、爱心）、亮度、光晕、闪烁和文字。单文件 HTML 支持鼠标与触摸操作；摄像头手势仅在网站版提供（HTTPS 或 localhost）。
- 分类依据见 [模板清单](src/xmas/templates.json) 的 `features`；定制字段由 [编辑器配置](src/xmas/template-options.js) 定义。

#### 原创照片圣诞树

- 保留粒子圣诞树、星云散开、照片放大、手势控制和实时摄像头预览。
- 默认照片 **0 张**，不带任何个人照片。
- 批量添加自己的照片，顺序保留；支持清空、触屏按钮和拖动旋转。
- 点击“照片”或场景里的照片进入查看模式，页面左右箭头循环切换；支持方向键，双击 / 手机双击照片可放大和还原。
- 放大后，照片右上角外侧的 `×` 会删除当前照片（不是关闭）；删除后再下载，成品中不会保留被删照片。删至最后一张会自动退出查看。
- 下载专属圣诞树：照片、程序、贴图、AI 模型与 WASM 一并打包到单个 HTML。
- 下载文件是按原模板展示的成品：保留原有标题、操作说明、上传照片和手势互动，不带网站制作器的下载、清空、计数或返回导航。需要重新制作并下载时，请使用网站制作页。

### 弹窗式祝福

- 使用干净的深色背景，保留彩色弹窗、拖动与关闭交互，不再显示重复伪代码。
- 自定义浏览器标签页标题、`To` 收件人、`——` 署名及祝福语。
- `To` 显示在每个祝福小弹窗的左上角，署名仍在弹窗右下方。
- 恢复原模板全部 **404 条祝福语**、**20 种弹窗配色**；原模板的 60 项署名去重为 **49 个预置署名**，均可添加、删除、修改或恢复。
- 原模板文案中的个人昵称改为 `{recipient}` 占位符，播放时自动换成收件人；重复祝福保留原有权重，不再删减为几条默认文案。
- 署名和祝福语支持多行；可调整弹窗速度、实时预览。完整预览在当前页的弹层打开，不依赖新窗口或浏览器弹窗权限。
- 下载单文件 HTML，包含全部自定义内容，可离线播放、暂停和清空。
- 限制同时存在的弹窗数量，避免长时间播放无限堆积。

## 模板来源与致谢

感谢以下作者公开分享作品。这里的模板名称是站内展示名，原始设计、动画与代码来自对应项目。我们在原作基础上做了中文界面、手机适配、内容编辑与下载等改动，具体功能因模板而异。喜欢某个模板，可以直接去原作者的 GitHub 点一颗 Star。

| 站内模板 | 作者与原仓库 |
| --- | --- |
| 表白 001–034 · 全部 34 套 | 小孙同学 · [sun0225SUN/Awesome-Love-Code](https://github.com/sun0225SUN/Awesome-Love-Code) |
| 圣诞 001 · 雪松与彩灯 | [christmastreej/christmastreej.github.io](https://github.com/christmastreej/christmastreej.github.io) |
| 圣诞 002 · 极光爱心 | [timotechnology/christmas-tree](https://github.com/timotechnology/christmas-tree) |
| 圣诞 004 · 流光绘树 | [krishnachoudhary1969/Merry-Christmas](https://github.com/krishnachoudhary1969/Merry-Christmas) |
| 圣诞 005 · 旋转相册 | [MuQY1818/MerryChristmas](https://github.com/MuQY1818/MerryChristmas) |
| 圣诞 007 · 圣诞情书 | [kunkun-778/digital-christmas-tree](https://github.com/kunkun-778/digital-christmas-tree) |
| 圣诞 008 · 金色星河 | [lecrix/my-christmas](https://github.com/lecrix/my-christmas) |
| 圣诞 027 · 拾光圣诞（原作者同意非商用转载） | [Iris-change/shiguang-christmas-tree](https://github.com/Iris-change/shiguang-christmas-tree) |

也感谢歪斯 Wise 的 [WiseWong6/Christmas_tree](https://github.com/WiseWong6/Christmas_tree)，此前收录的「拍立得礼盒」（006）来自该项目，现已不再单独展示。

圣诞 009–026 来自第三方 H5 页面，感谢原作者的创作。每一项的来源见[圣诞模板清单](src/xmas/templates.json)中的 `source` 字段。未确认这些页面的 GitHub 仓库或开源许可，因此不将它们列为开源项目。

本仓库的 MIT 许可不覆盖第三方作品。各模板及照片、音乐、字体等素材的使用条件以各自的授权为准。具体版本与改动见[表白模板说明](docs/love-templates.md)、[圣诞模板说明](docs/xmas-templates.md)和[第三方声明](THIRD_PARTY_NOTICES.md)。

## 本地运行

需要 Node.js 22+：

```bash
npm ci
# 首次构建：按锁定版本补齐 6 个独立的圣诞模板仓库，已有副本只校验，不覆盖
npm run restore:xmas
npm run build
npm run dev
```

打开终端打印的本地地址，默认是 `http://127.0.0.1:4173/`。

整个网站是 **纯静态文件**，部署内容在 `dist/`，不需要账号系统、数据库或照片上传接口。

### 浏览器与手机

- 推荐使用更新的 Chrome、Edge、Safari 或手机系统浏览器。
- 手机已做响应式布局与触屏支持；设备模拟测试不等于手机真机验收。
- 手机摄像头需要 HTTPS 和摄像头权限；普通公网 / 局域网 HTTP 地址不满足摄像头要求。触屏功能不依赖摄像头。
- 微信或文件管理器的附件预览不保证执行 HTML 脚本。手机推荐通过浏览器打开部署的 HTTPS 网站。
- WebGL 是圣诞树的运行要求；性能取决于设备。下载的圣诞树约 18 MiB，加上照片后的体积会增加。

## 照片与隐私

“上传照片”只是浏览器读取本机选择的文件。照片会缩放到最长边 512 像素，并作为 JPEG 写入下载文件；它不是原图备份。

没有照片或祝福文字上传接口，没有登录，也不启用分析 SDK 或运行时海外 CDN。模板素材、脚本和已有字体均本地提供，不调用第三方字体服务。不同访问者之间不共享照片，也不把照片保存在浏览器持久存储中。

下载的 HTML **本身包含你选择的照片和文字**。把这个文件分享给谁，对方就能查看里面的内容。仓库不会包含访问者生成的文件、私人照片、原始备份、凭据或测试下载物。

## 开发

```text
src/catalog.js              首页导航登记表
src/home/                  主页
src/shared/                统一样式、下载与安全序列化
src/christmas/             圣诞树场景、交互、本地模型与离线导出
src/popup/                 弹窗编辑器、预览与离线运行代码
src/love/                  原版模板目录、文案定制与 ZIP 导出
vendor/awesome-love-code/  上游原版副本、预览图、许可与完整性清单
scripts/build-love.mjs     模板兼容副本和离线 ZIP 构建
assets/                    手势模型、HDR 环境贴图、无照片的页面预览
scripts/build.mjs          网站与单文件导出模板构建
scripts/serve.mjs          本地静态预览服务器
tests/e2e.mjs              浏览器端到端验收
docs/                      扩展和部署说明
```

### 增加更多祝福页面

在 `src/catalog.js` 登记名称、描述和相对路径；实现对应的页面，再在构建脚本输出该目录。详见 [新增页面说明](docs/extending.md)。

### 验证

```bash
npx playwright install chromium
npm test
node tests/popup.mjs
npm run test:photos
npm run test:love
```

Windows 可通过 `CHROME_PATH` 指定已有的 Chromium。测试会拦截站点以外的联网请求，覆盖初始 0 照片、上传和下载、访问者隔离、下载文件离线重新打开、成品不嵌套制作器、弹窗字段修改、HTML 文本转义、摄像头测试视频流、手机尺寸及导航。

测试产生的截图、下载文件和结果在 `verification/`，不进入 Git。GitHub Actions 会构建、执行浏览器测试，并提供 `website-dist` 部署包；不会自动发布公网网站。

## 部署

运行 `npm run build`，把 `dist/` 完整复制到静态服务器即可。不能只传首页：圣诞树的模型、WASM 和 `standalone.html` 下载模板也必须上传。

详见 [静态部署说明](docs/deployment.md)。仓库提供可自行部署的静态源码；自建站点的服务器、域名和证书需自行配置。

## 开源许可

本项目代码使用 [MIT](LICENSE)。第三方依赖、手势模型、HDR 素材各自保留上游许可，详见 [第三方说明](THIRD_PARTY_NOTICES.md)。页面由用户提供的圣诞树和弹窗 HTML 整理、去除个人默认内容后开发，不把原始聊天文件或私有目录放进仓库。
