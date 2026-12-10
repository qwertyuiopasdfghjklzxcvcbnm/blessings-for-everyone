# 增加一种祝福

1. 在 `src/` 新建功能目录，例如 `birthday/`，保留语义化标题、可见表单标签和手机布局。
2. 在 `src/catalog.js` 增加条目：

```js
{
  id: 'birthday',
  name: '生日祝福',
  label: '生日',
  description: '写下祝福，制作一份生日礼物。',
  path: './birthday/',
  number: '03'
}
```

3. 在 `scripts/build.mjs` 中构建该功能的入口，并输出到 `dist/birthday/index.html`。
4. 所有资源本地托管，不重新引入海外 CDN、远程字体和外链默认照片。
5. 下载功能复用 `src/shared/download.js` 的 `safeJSON` / `configTag` / `saveHTML`。用户文字用 `textContent` 呈现，不拼成 HTML。
6. 增加导航、手机布局、下载重新打开及不同访问者隔离测试，再运行 `npm run build && npm test`。

主页导航和祝福数量从登记表生成；如需更换首页展示预览，也请同步更新预览素材，避免展示不存在的功能。
