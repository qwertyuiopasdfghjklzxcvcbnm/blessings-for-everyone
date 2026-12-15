# 圣诞树模板（本地）

首页第一项 /xmas/，点击卡片预览成品，再试用模板。所有圣诞模板直接导出单个 HTML，无需解压或静态服务器。原创照片树及 002、005、006、007、008 支持左侧多选初始照片，保存在单文件中。我的版本默认 0 张；原版保留演示照片。除原创树之外，模板内部临时选择的文件不会自动写入下载，请使用左侧按钮。001、004 无照片展示区。摄像头及自动播放取决于浏览器支持和权限。

- 仓库、版本、分类和预览图：src/xmas/templates.json。003 保留给当前不可取得的 irfanihbro/pixel-christmas-tree-decorator。
- vendor/xmas/ 是本地只读上游副本，不随本仓库提交。新检出在 npm ci 后先执行 node scripts/restore-xmas.mjs，再 npm run build。已下载的原件不需要再次联网。构建检查版本和未提交改动。
- node tests/xmas.mjs 检查真实编辑器、HTML 下载和断网打开；node tests/xmas.mjs --previews 用浏览器重新采集卡片截图。可设置 CHROME_PATH。
- 在线预览使用本地依赖和相对 URL；scripts/standalone-xmas.mjs 把资源和许可嵌入 standalone.html。002 使用静态照片清单；005 无摄像头时直接展示相册；006 使用本地 HDR、字体与 004 的铃儿响叮当代替失效音轨；008 按原库实际照片数加载。额外资源在 assets/xmas-deps（GSAP dist、Tailwind 3.4.17、html2canvas 1.4.1、Inter 字体）。
- 原作权利归各作者，项目 MIT 不覆盖第三方素材。001、004、008 原仓库带 MIT，002 带 GPL；005、006、007 未见根目录 LICENSE。发布前需确认再分发许可及照片、音乐、字体等权利。
